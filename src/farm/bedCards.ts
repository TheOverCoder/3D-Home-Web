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
  return { i, crop: crop.id, stage, left, share, name: title(crop.name), words, x: at.x, z: at.z, d: Math.hypot(at.x - from.x, at.z - from.z) }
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
