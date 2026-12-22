import type { Spot } from './maps'
import type { StrollTree } from './stroll'
import type { WorldId } from '../wilds/worlds'

// The old gates (src/farm/Gates.tsx): a round stone plaza past the street's south end, off every meadow a farm can buy
// (gates.test.ts), with three weathered arches round its south half, each the way into a world of its own
// (src/wilds). The ground of it you walk on is the lot's row `gates` (./lot.ts). All of it
// outside the sun's box: soft shadows, and nothing of it in a view from inside the farm (the haze:
// src/farm/strollReach.ts).

/** The plaza's middle and the radius of its paving (src/models/gate.ts, `plaza`). */
export const PLAZA = { x: -30.5, z: 44.8, r: 5.6 } as const

/** An arch as it stands: 3.6 m wide, half a metre thick, its opening 1.9 m by 2.7. */
export const ARCH = { half: 1.8, deep: 0.3, opening: 0.95, up: 2.7 } as const

export interface GateSpot {
  x: number
  z: number
  /** the way the arch's front faces (radians about y, 0 along +z): towards the plaza's middle */
  turn: number
  /** where you stand when you come back through it, looking across the plaza (a look yaw) */
  arrive: Spot
}

const spot = (a: number): GateSpot => {
  const x = PLAZA.x - Math.sin(a) * 4.7
  const z = PLAZA.z + Math.cos(a) * 4.7
  const out = { x: Math.sin(a), z: -Math.cos(a) }
  return { x, z, turn: Math.atan2(out.x, out.z), arrive: { x: x + out.x * 1.7, z: z + out.z * 1.7, heading: Math.atan2(-out.x, -out.z) } }
}
/** Each world's arch: the wild country to the west, the village in the middle, the desert to the east. */
export const GATE_SPOTS: Record<WorldId, GateSpot> = { nature: spot(1.05), village: spot(0), desert: spot(-1.05) }

/** A wood behind the gates, past where anyone walks: the street ends in trees, not in the open. Drawn with the
 *  street's own (src/farm/Stroll.tsx), and in their weight. */
export const GATES_WOOD: readonly { x: number; z: number; kind: StrollTree; scale: number; turn: number }[] = [
  { x: -42.6, z: 47.6, kind: 'pine', scale: 0.95, turn: 1.1 },
  { x: -40.4, z: 52.6, kind: 'oak', scale: 1.05, turn: 3.1 },
  { x: -36.6, z: 55.6, kind: 'pine', scale: 1.1, turn: 0.3 },
  { x: -33.2, z: 54.2, kind: 'birch', scale: 1.05, turn: 2.2 },
  { x: -28.2, z: 55.8, kind: 'pine', scale: 1.15, turn: 4.9 },
  { x: -22.4, z: 52.8, kind: 'oak', scale: 1.0, turn: 5.4 },
  { x: -19.4, z: 47.8, kind: 'pine', scale: 1.0, turn: 2.7 },
]
