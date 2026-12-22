import type { Spot } from '../data/maps'
import type { PersonId } from '../data/people'
import { COTTAGE } from './here'

// The village: six cottages round a paved square with a well in its middle, each the home of one of its people. Its
// place is the world's (metres; the scene's are these less its origin): ./worlds.ts keeps the ground clear for it.

export interface CottageSpot {
  /** its number: they open in this order (the `village` ladder) */
  k: number
  who: PersonId
  x: number
  z: number
  /** the way its door faces: the square's middle */
  turn: number
  /** which of the plasters its walls have */
  tint: 0 | 1 | 2
  /** before its door: where you knock, and where you come out (looking at the square) */
  door: { x: number; z: number }
  out: Spot
}

/** How far the cottages stand from the square's middle, and half their size (across, deep). */
const RADIUS = 15
export const COTTAGE_HALF = { x: 2.7, z: 2.2 } as const
/** Round the square, the south left open for the way in; the first two face you as you come. */
const ANGLES = [155, -155, 105, -105, 55, -55]
const WHO = ['yosef', 'esther', 'shimon', 'carmela', 'amnon', 'naomi'] as const

export const COTTAGES: readonly CottageSpot[] = ANGLES.map((deg, k) => {
  const a = (deg * Math.PI) / 180
  const x = Math.sin(a) * RADIUS
  const z = Math.cos(a) * RADIUS
  const front = { x: -Math.sin(a), z: -Math.cos(a) }
  const at = (d: number) => ({ x: x + front.x * (COTTAGE_HALF.z + d), z: z + front.z * (COTTAGE_HALF.z + d) })
  return { k, who: WHO[k], x, z, turn: Math.atan2(front.x, front.z), tint: (k % 3) as 0 | 1 | 2, door: at(0.1), out: { ...at(1.5), heading: Math.atan2(-front.x, -front.z) } }
})

/** What else stands round the square (the decoration's models), and the board by the way in. */
export const SQUARE = {
  well: { x: 0, z: 0 },
  lamps: [40, 130, -130, -40].map((d) => ({ x: Math.sin((d * Math.PI) / 180) * 8.4, z: Math.cos((d * Math.PI) / 180) * 8.4 })),
  benches: [80, -80].map((d) => {
    const a = (d * Math.PI) / 180
    return { x: Math.sin(a) * 6.2, z: Math.cos(a) * 6.2, heading: a + Math.PI }
  }),
  trees: [180, 130, -130, 80, -80, 32, -32].map((d) => ({ x: Math.sin((d * Math.PI) / 180) * 19.5, z: Math.cos((d * Math.PI) / 180) * 19.5 })),
  board: { x: 2.6, z: 16.5, turn: 0.35 },
} as const

/** In the room behind every door (scene metres): its middle, where you come in, the door you go out by, the chair. */
export const ROOM = (() => {
  const x = (COTTAGE.minX + COTTAGE.maxX) / 2
  const z = (COTTAGE.minZ + COTTAGE.maxZ) / 2
  return { x, z, in: { x, z: z + 1.55, heading: 0 } as Spot, door: { x, z: COTTAGE.maxZ }, chair: { x, z: z - 1.35 }, seat: 0.46, table: { x, z: z - 0.5, hx: 0.65, hz: 0.4 } }
})()
