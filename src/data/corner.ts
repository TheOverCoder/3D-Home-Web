import type { FarmSound } from '../audio/farmSounds'
import type { Verb } from '../lib/interaction'
import type { ArtId } from '../ui/art'
import { BENCH_HALF } from './stroll'

// The old corner of the brook's park (src/data/stroll.ts): a small place under the oak at the park's south-east bend,
// left to the weeds, that the player brings back a press at a time (the rules: src/farm/corner.ts, state/corner.ts; its
// look at every press: src/models/corner.ts; drawn by src/farm/Corner.tsx). Where everything in it stands, and what
// each press does. It stands on the park's own grass: off the paths, the strollers' ways and the chests' ground, and no
// farm can buy it (corner.test.ts holds that).

export interface CornerSpot {
  x: number
  z: number
  /** which way it faces (0 south, +z; as people's headings) */
  heading: number
}

/** Its middle: the round of old flagstones, and how far they reach. */
export const CORNER = { x: -38.05, z: 37.75, r: 1.15 } as const

/** The two benches: the one by the fence looks over the path to the pond, the one by the oak across the stones to it. */
export const CORNER_BENCHES: readonly CornerSpot[] = [
  { x: -38.55, z: 39.05, heading: Math.PI },
  { x: -36.45, z: 36.95, heading: -1.9 },
]
/** The planters, either side of the bench by the fence, and a planter's half size. */
export const CORNER_PLANTERS: readonly CornerSpot[] = [
  { x: -37.2, z: 39.2, heading: Math.PI },
  { x: -39.92, z: 39.2, heading: Math.PI },
]
export const PLANTER_HALF = { long: 0.48, deep: 0.23 } as const
/** The fence's two-metre sections (half of one, along it): two along the south, one along the street's side. */
export const CORNER_FENCE: readonly CornerSpot[] = [
  { x: -38.55, z: 39.7, heading: Math.PI },
  { x: -36.55, z: 39.7, heading: Math.PI },
  { x: -35.55, z: 38.7, heading: Math.PI / 2 },
]
export const FENCE_HALF = { long: 1, deep: 0.06 } as const
/** The lantern on its crook: its foot (it hangs 0.22 m along its own x). */
export const CORNER_LANTERN: CornerSpot = { x: -39.95, z: 38.35, heading: -0.5 }

/** Where someone sits here once the corner is finished: two places a bench, each a place and the way they look (as
 *  `STROLL_BENCHES` and `seatOf`, src/farm/strollers.ts: a little forward on the seat). */
export const CORNER_SEATS: readonly (CornerSpot & { id: string })[] = CORNER_BENCHES.flatMap((b, k) =>
  [-0.34, 0.34].map((along, side) => ({
    id: `corner-${k}-${side}`,
    x: b.x + Math.cos(b.heading) * along + Math.sin(b.heading) * 0.05,
    z: b.z - Math.sin(b.heading) * along + Math.cos(b.heading) * 0.05,
    heading: b.heading,
  })),
)

/** A tuft of weeds: where, how big, which press of the first step pulls it (0 to 2). */
export const CORNER_WEEDS: readonly { x: number; z: number; size: number; press: 0 | 1 | 2 }[] = [
  // on the path's side
  { x: -38.75, z: 37.05, size: 1.15, press: 0 },
  { x: -38.2, z: 36.95, size: 0.85, press: 0 },
  { x: -37.6, z: 36.75, size: 1.0, press: 0 },
  { x: -39.15, z: 37.55, size: 0.95, press: 0 },
  { x: -38.55, z: 37.65, size: 0.8, press: 0 },
  { x: -37.85, z: 37.35, size: 0.95, press: 0 },
  // round the benches and the planters
  { x: -39.25, z: 38.75, size: 1.2, press: 1 },
  { x: -38.7, z: 38.45, size: 0.95, press: 1 },
  { x: -37.95, z: 38.7, size: 1.1, press: 1 },
  { x: -37.35, z: 38.75, size: 0.85, press: 1 },
  { x: -38.05, z: 38.1, size: 0.75, press: 1 },
  { x: -40.05, z: 38.75, size: 1.0, press: 1 },
  // by the oak and along the fence
  { x: -37.1, z: 36.6, size: 1.0, press: 2 },
  { x: -36.95, z: 37.5, size: 0.9, press: 2 },
  { x: -37.3, z: 38.0, size: 0.8, press: 2 },
  { x: -36.35, z: 37.5, size: 1.05, press: 2 },
  { x: -35.9, z: 37.35, size: 0.9, press: 2 },
  { x: -36.3, z: 39.35, size: 1.2, press: 2 },
  { x: -35.85, z: 38.95, size: 1.05, press: 2 },
]

/** The flowers the last press sets: along the fence and round the oak's foot (`hue`: which of the model's colours). */
export const CORNER_FLOWERS: readonly { x: number; z: number; size: number; hue: number }[] = [
  { x: -36.5, z: 39.35, size: 1.31, hue: 0 },
  { x: -36.1, z: 39.3, size: 1.12, hue: 1 },
  { x: -35.85, z: 38.95, size: 1.31, hue: 2 },
  { x: -35.85, z: 38.5, size: 1.12, hue: 0 },
  { x: -36.75, z: 38.75, size: 1.06, hue: 2 },
  { x: -36.85, z: 38.2, size: 1.25, hue: 1 },
  { x: -36.6, z: 37.8, size: 1.06, hue: 0 },
  { x: -35.95, z: 37.8, size: 1.19, hue: 2 },
  { x: -39.7, z: 38.75, size: 1.12, hue: 1 },
  { x: -40.2, z: 38.65, size: 1.0, hue: 0 },
]

/** One of the five steps: what the button says and shows, what a press sounds like, what it raises where (x, z of each
 *  of its presses: a puff there), and the line at its end. */
export interface CornerStep {
  id: 'clear' | 'wash' | 'mend' | 'paint' | 'plant'
  label: string
  word: string
  verb: Verb
  art: ArtId
  sound: FarmSound
  puff: 'dust' | 'water'
  at: readonly (readonly [number, number])[]
  /** the toast when the step is done, and its picture */
  done: string
}

const [fenceBench, oakBench] = CORNER_BENCHES
const [plantA, plantB] = CORNER_PLANTERS

export const CORNER_STEPS: readonly CornerStep[] = [
  {
    id: 'clear',
    label: 'Clear the weeds',
    word: 'Clear',
    verb: 'pick',
    art: 'fallen-leaf',
    sound: 'harvest',
    puff: 'dust',
    at: [
      [-38.4, 37.2],
      [-38.6, 38.6],
      [-36.7, 37.6],
    ],
    done: 'Look, there are stones under here!',
  },
  {
    id: 'wash',
    label: 'Wash the old corner',
    word: 'Wash',
    verb: 'water',
    art: 'bucket',
    sound: 'water',
    puff: 'water',
    at: [
      [CORNER.x, CORNER.z],
      [oakBench.x, oakBench.z],
      [-37.5, 39.5],
    ],
    done: 'Clean again. The rain did half of it.',
  },
  {
    id: 'mend',
    label: 'Mend what is broken',
    word: 'Mend',
    verb: 'make',
    art: 'hammer',
    sound: 'build',
    puff: 'dust',
    at: [
      [fenceBench.x, fenceBench.z],
      [oakBench.x, oakBench.z],
      [-37.5, 39.6],
    ],
    done: 'Everything stands straight again.',
  },
  {
    id: 'paint',
    label: 'Paint the old corner',
    word: 'Paint',
    verb: 'make',
    art: 'artist-palette',
    sound: 'shelf',
    puff: 'dust',
    at: [
      [-37.5, 39.6],
      [fenceBench.x, fenceBench.z],
      [plantA.x, plantA.z],
    ],
    done: 'Fresh paint. It smells like a new day.',
  },
  {
    id: 'plant',
    label: 'Plant flowers here',
    word: 'Plant',
    verb: 'plant',
    art: 'seedling',
    sound: 'plant',
    puff: 'dust',
    at: [
      [plantA.x, plantA.z],
      [plantB.x, plantB.z],
      [-36.2, 38.9],
    ],
    done: 'The old corner is lovely again. Well done!',
  },
]
/** Presses a step, and in all. */
export const CORNER_EACH = 3
export const CORNER_WHOLE = CORNER_STEPS.length * CORNER_EACH

/** What has a body there, whatever the corner's state (a box each: half its length and depth, how high). */
export const CORNER_SOLIDS: readonly (CornerSpot & { long: number; deep: number; high: number })[] = [
  ...CORNER_BENCHES.map((b) => ({ ...b, ...BENCH_HALF, high: 0.5 })),
  ...CORNER_PLANTERS.map((p) => ({ ...p, ...PLANTER_HALF, high: 0.45 })),
  ...CORNER_FENCE.map((f) => ({ ...f, ...FENCE_HALF, high: 1 })),
  { ...CORNER_LANTERN, long: 0.05, deep: 0.05, high: 1.1 },
]

/** How far a point is from the nearest body of the corner (0 inside one). */
export function cornerGap(x: number, z: number): number {
  return Math.min(
    ...CORNER_SOLIDS.map((b) => {
      const c = Math.cos(b.heading)
      const s = Math.sin(b.heading)
      const along = (x - b.x) * c - (z - b.z) * s
      const deep = (x - b.x) * s + (z - b.z) * c
      return Math.hypot(Math.max(0, Math.abs(along) - b.long), Math.max(0, Math.abs(deep) - b.deep))
    }),
  )
}
