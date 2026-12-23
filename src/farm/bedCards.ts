import { clock } from '../lib/time'
import { BEDS, cropById, type CropId } from './data'
import { bedSpot, bedStage, eventSpeed, farm } from './state'

// The cards over the beds near you (./BedCards.tsx draws them in the world): what grows in each, how long it still
// takes, and how far it has come. Only the beds you are near, the nearest first, a few at most: the farm stays a farm,
// not a wall of signs. Times are real seconds, as every time shown is (divided by the day's speed: the harvest festival
// halves them).

/** How near a bed's middle you are for its card to show (m): the beds round where you stand. */
export const CARD_NEAR = 7
/** The most cards at once, the nearest. */
export const CARD_MOST = 8

/** A card's face in pixels of its canvas: its size (the ring's square on the left), where its words start and how wide
 *  they may be, and how big they are written: the crop's name, what it says under it, and the least either is shrunk to.
 *  On the screen a pixel of it is SCREEN_SHARE of the short side over `h`: on a phone 360 wide the least is 13 px. */
export const CARD_FACE = { w: 440, h: 176, left: 168, room: 254, name: 46, words: 60, least: 44 } as const
/** How tall a card stands on the screen, as a share of the screen's short side (it grows as the camera draws away). */
export const SCREEN_SHARE = 0.148

export type CardStage = 'growing' | 'thirsty' | 'ripe'

export interface BedCard {
  /** the bed (BEDS) */
  i: number
  crop: CropId
  stage: CardStage
  /** real seconds until it is ripe (0 ripe; while thirsty, what it will still take once watered) */
  left: number
  /** how far it has grown, 0 to 1 */
  share: number
  /** its name, as a title: "Lettuce" */
  name: string
  /** what the card says under it: the time left, *Ready!* or *Water me* */
  words: string
  /** where it stands (the bed's middle) */
  x: number
  z: number
  /** metres from you */
  d: number
}

/** The crops whose one piece has a longer name than the plant on the bed. */
const PLANT: Partial<Record<CropId, string>> = { wheat: 'Wheat', corn: 'Corn', cotton: 'Cotton', pepper: 'Pepper', lavender: 'Lavender' }

const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** The card of bed `i` as it is now (null: nothing grows in it). */
export function cardOf(i: number, from: { x: number; z: number }): BedCard | null {
  const stage = bedStage(i)
  if (stage !== 'growing' && stage !== 'thirsty' && stage !== 'ripe') return null
  const b = farm.beds[i]
  const crop = cropById(b.crop!)
  const at = bedSpot(i)
  const left = stage === 'ripe' ? 0 : Math.max(0, (crop.growSeconds - b.growth) / eventSpeed('crops'))
  const share = Math.min(1, Math.max(0, b.growth / crop.growSeconds))
  const words = stage === 'ripe' ? 'Ready!' : stage === 'thirsty' ? 'Water me' : clock(left)
  return { i, crop: crop.id, stage, left, share, name: PLANT[crop.id] ?? title(crop.name), words, x: at.x, z: at.z, d: Math.hypot(at.x - from.x, at.z - from.z) }
}

/** The cards to show from where you stand: the beds with something in them within CARD_NEAR, the nearest first, at
 *  most CARD_MOST. */
export function bedCards(from: { x: number; z: number }): BedCard[] {
  const out: BedCard[] = []
  for (let i = 0; i < BEDS.length; i++) {
    const at = bedSpot(i)
    if (Math.hypot(at.x - from.x, at.z - from.z) > CARD_NEAR) continue
    const card = cardOf(i, from)
    if (card) out.push(card)
  }
  return out.sort((a, b) => a.d - b.d || a.i - b.i).slice(0, CARD_MOST)
}

/** A card's box on the screen (pixels: its middle, its size). */
export interface ScreenBox {
  x: number
  y: number
  w: number
  h: number
}

/** How far up the screen (pixels) each card is lifted so that none covers another: the boxes come nearest first, the
 *  nearest keeps its place, and each one after it is raised until it clears every card already placed (by `gap`). On a
 *  screen y grows downwards: a lift is taken off a box's y. A card that would have to be raised past `top` (the band
 *  the dashboard and the compass stand in) has no place: null, it is not shown while that is so. */
export function liftApart(boxes: readonly ScreenBox[], gap = 6, top = -Infinity): (number | null)[] {
  const placed: ScreenBox[] = []
  return boxes.map((b) => {
    let y = b.y
    // raised over whatever it meets, and looked at again from there (a card it is raised into raises it further)
    for (let tries = 0; tries <= placed.length; tries++) {
      const hit = placed.find((q) => Math.abs(q.x - b.x) < (q.w + b.w) / 2 + gap && Math.abs(q.y - y) < (q.h + b.h) / 2 + gap)
      if (!hit) break
      y = hit.y - (hit.h + b.h) / 2 - gap
    }
    if (y < b.y && y - b.h / 2 < top) return null
    placed.push({ ...b, y })
    return b.y - y
  })
}

/** How many times its own size a card is drawn, to stand `share` of the screen's short side tall wherever the camera
 *  is (`perM`: the screen's pixels a metre at the card): smaller than itself up close (where it would fill the
 *  screen), bigger far off, between 0.3 and 2.4 times. `tall`: its own height (m). */
export const cardScale = (tall: number, perM: number, shortSide: number, share: number) => Math.min(2.4, Math.max(0.3, (share * shortSide) / (tall * perM)))
