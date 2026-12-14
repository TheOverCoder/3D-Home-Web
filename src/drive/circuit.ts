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
