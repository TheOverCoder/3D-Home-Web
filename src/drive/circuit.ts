import { along, loopOf, wrap, type Loop, type OnLoop, type Pt } from './path'

// The track: one closed road on flat ground, the same for the race and for the tractor's deliveries (src/drive/Track.tsx
// draws it and puts its colliders in; ./run.ts keeps a run's gates and laps on it). The start straight runs through the
// map's middle along +x, under the sun's shadow box (src/data/sunBox.ts), where the gantry stands.

/** The road's middle, point by point, in the way it is driven (metres; the last joins the first). */
const POINTS: readonly Pt[] = [
  [-64, 0],
  [0, 0],
  [64, 0],
  [96, 16],
  [108, 48],
  [94, 78],
  [62, 90],
  [32, 78],
  [8, 56],
  [-22, 50],
  [-44, 72],
  [-70, 92],
  [-100, 80],
  [-110, 48],
  [-96, 16],
]

export const CIRCUIT: Loop = loopOf(POINTS)

/** The road: its width, and how far past its edge the grass still drives like road (the kerb). */
export const ROAD = { width: 10, kerb: 1 } as const

/** The ground: a square this far each way from its middle, invisible walls a little inside its edge. */
export const GROUND = { x: 0, z: 46, half: 150, wall: 146 } as const

/** How far along the loop the start line is (the map's middle), and where a vehicle stands on the grid: its nose a few
 *  metres short of the line. */
export const LINE = 64
export const GRID: OnLoop = along(CIRCUIT, LINE - 6)

/** The gates a lap goes through, in order, as distances along the loop: the last is the line itself. A lap counts only
 *  with every gate passed in turn, so the grass inside the loop is no way round. */
export const GATES: readonly number[] = Array.from({ length: 8 }, (_, k) => wrap(CIRCUIT, LINE + ((k + 1) * CIRCUIT.length) / 8))

/** A delivery's bales: stacks of hay left on the road, one side then the other, for the tractor to go round. Each
 *  where it stands and the way the road runs there; `BALE` is a stack's half size (its box in the physics world). */
export const BALE = { half: 0.7, height: 1.05 } as const
/** (`s`: how far along the loop it stands; `off`: how far to the right of the road's middle). None within a
 *  tractor's length of a gate: ROAD puts the tractor back on the road's middle at the last gate it passed
 *  (./run.ts, backOnRoad), and the third stack stood where it was put. */
export const BALES: readonly (OnLoop & { s: number; off: number })[] = (
  [
    [86, 2.6],
    [150, -2.4],
    [226, 1.2],
    [286, -2.8],
    [352, 2.6],
    [416, -1.0],
    [470, 2.4],
    [528, -2.6],
  ] as const
).map(([d, off]) => {
  const s = wrap(CIRCUIT, LINE + d)
  const p = along(CIRCUIT, s)
  // (the right of a way along `heading` is (−cos, sin))
  return { x: p.x - Math.cos(p.heading) * off, z: p.z + Math.sin(p.heading) * off, heading: p.heading, s, off }
})
