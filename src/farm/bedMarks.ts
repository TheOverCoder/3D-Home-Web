import { clock } from '../lib/time'
import { easeOut } from '../models/kit/growers'
import { BED, BEDS, cropById, type CropId } from './data'
import { bedSpot, bedStage, eventSpeed, farm } from './state'

// What floats over a bed with something in it (./BedMarks.tsx draws it, a solid thing in the world): the crop itself
// once it is ripe, a drop of water while it is dry — both seen across the garden, smaller the further off, as any thing is, and gone past it —
// and, over the beds near you, the crop inside a ring that fills as it grows. The words under it (the time left, *Ready!*,
// *Water me*; the crop's name on the bed you are at) are written only where they can be read: near you, and never one
// over another. Times are real seconds, as every time shown is (divided by the day's speed: the harvest festival halves
// them).

/** How near a bed's middle you are for its ring and its words to show (m): the beds round where you stand. */
export const MARK_NEAR = 7
/** How far off the ripe and the dry are still marked (m): from MARK_FAR.whole on a mark shrinks, and at MARK_FAR.gone,
 *  where it would be a few pixels nobody can tell a carrot from a drop in, there is none (the compass still says it). */
export const MARK_FAR = { whole: 21, gone: 27 } as const
export const farShare = (d: number) => Math.min(1, Math.max(0, (MARK_FAR.gone - d) / (MARK_FAR.gone - MARK_FAR.whole)))
/** The most marks with words at once, the nearest. */
export const WORDS_MOST = 8

/** A mark's own size in the world (m across): a ripe crop, the crop in its ring, the ring, the drop. */
export const MARK = { ripe: 0.36, growing: 0.2, ring: 0.38, drop: 0.3 } as const

/** The most the ring is across on the screen (px of the page, before Settings → Interface size): at arm's length it stays
 *  as big as it is from a step or two off, instead of covering the bed. */
export const MARK_MOST_PX = 92

/** The highest a mark floats when you are `d` m from its bed, your eyes at `eye`: over a tall crop (sugarcane, corn) it
 *  comes down to where you see it as you walk up, and goes back over the plants as you walk off. */
export const ceiling = (eye: number, d: number) => eye - 0.15 + Math.max(0, d - 1.2) * 0.45

/** The words' size on the screen (px of the page, before Settings → Interface size): written as big as 11 cm is where
 *  they stand, but never too small to read and never bigger than a title. */
export const WORDS_PX = { least: 13.5, most: 19, metres: 0.11 } as const
export const wordsPx = (perM: number, ui = 1) => Math.min(WORDS_PX.most * ui, Math.max(WORDS_PX.least * ui, WORDS_PX.metres * perM))

/** How high each crop's plants stand over the soil once grown (m): held to the plants by bedMarks.test.ts. */
export const TOP: Record<CropId, number> = {
  lettuce: 0.12,
  carrot: 0.16,
  strawberry: 0.09,
  tomato: 0.96,
  corn: 1.53,
  pumpkin: 0.26,
  wheat: 0.86,
  sunflower: 1.6,
  potato: 0.15,
  cucumber: 0.2,
  cotton: 0.79,
  sugarcane: 2.1,
  pepper: 0.59,
  melon: 0.22,
  peanut: 0.43,
  lavender: 0.55,
}
/** The height its plants stand at when grown `share` of the way (never under what they are: they shoot up early,
 *  and the tomatoes' stakes stand from the start). */
export const plantTop = (crop: CropId, share: number) => TOP[crop] * (crop === 'tomato' ? 1 : 0.5 + 0.5 * easeOut(share))
/** Room under a mark for its words, over the plants (m). */
const UNDER = 0.27
/** How high over the ground the middle of a bed's mark floats: just over its plants, the words between them. */
export const markHeight = (crop: CropId, share: number) => BED.h + plantTop(crop, share) + UNDER + MARK.ring / 2

export type MarkStage = 'growing' | 'thirsty' | 'ripe'

export interface BedMark {
  /** the bed (BEDS) */
  i: number
  crop: CropId
  stage: MarkStage
  /** real seconds until it is ripe (0 ripe; while thirsty, what it will still take once watered) */
  left: number
  /** how far it has grown, 0 to 1 */
  share: number
  /** its name, as a title: "Lettuce" */
  name: string
  /** what is written under it: the time left, *Ready!* or *Water me* */
  words: string
  /** where it stands: the bed's middle, over its plants */
  x: number
  y: number
  z: number
  /** metres from you, over the ground */
  d: number
}

/** The crops whose one piece has a longer name than the plant on the bed. */
const PLANT: Partial<Record<CropId, string>> = { wheat: 'Wheat', corn: 'Corn', cotton: 'Cotton', pepper: 'Pepper', lavender: 'Lavender' }

const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** The mark of bed `i` as it is now (null: nothing grows in it). */
export function markOf(i: number, from: { x: number; z: number }): BedMark | null {
  const stage = bedStage(i)
  if (stage !== 'growing' && stage !== 'thirsty' && stage !== 'ripe') return null
  const b = farm.beds[i]
  const crop = cropById(b.crop!)
  const at = bedSpot(i)
  const left = stage === 'ripe' ? 0 : Math.max(0, (crop.growSeconds - b.growth) / eventSpeed('crops'))
  const share = Math.min(1, Math.max(0, b.growth / crop.growSeconds))
  const words = stage === 'ripe' ? 'Ready!' : stage === 'thirsty' ? 'Water me' : clock(left)
  return {
    i,
    crop: crop.id,
    stage,
    left,
    share,
    name: PLANT[crop.id] ?? title(crop.name),
    words,
    x: at.x,
    y: markHeight(crop.id, share),
    z: at.z,
    d: Math.hypot(at.x - from.x, at.z - from.z),
  }
}

/** The marks to show from where you stand, the nearest first: every ripe or dry bed's up to MARK_FAR, and the
 *  growing ones' within MARK_NEAR. */
export function bedMarks(from: { x: number; z: number }): BedMark[] {
  const out: BedMark[] = []
  for (let i = 0; i < BEDS.length; i++) {
    const mark = markOf(i, from)
    if (mark && mark.d <= (mark.stage === 'growing' ? MARK_NEAR : MARK_FAR.gone)) out.push(mark)
  }
  return out.sort((a, b) => a.d - b.d || a.i - b.i)
}

/** A box on the screen (pixels: its middle, its size). */
export interface ScreenBox {
  x: number
  y: number
  w: number
  h: number
}

const meet = (a: ScreenBox, b: ScreenBox, gap: number) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + gap

/** Which marks have room for their words on the screen, given nearest first (`body`: the mark itself; `words`: its words,
 *  null: it has none): the nearest are written, and one further off only where its words clear the nearer marks, their
 *  words and the band the dashboard stands in (down to `top`). A mark never moves for it: it stays over its own bed. */
export function roomForWords(marks: readonly { body: ScreenBox; words: ScreenBox | null }[], gap = 3, top = -Infinity): boolean[] {
  const taken: ScreenBox[] = []
  return marks.map(({ body, words }) => {
    const room = !!words && words.y - words.h / 2 >= top && !taken.some((t) => meet(t, words, gap))
    if (room) taken.push(words)
    taken.push(body)
    return room
  })
}
