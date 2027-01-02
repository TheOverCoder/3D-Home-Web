import type { Matter as Kind } from '../../src/lib/sculpt/matter'
import { columnOf } from './formulas'

// What a matter is for the laws. `young`: how hard the matter itself is, pascals, for what is soft all through: how far a thing of it
// gives is then by its size (formulas.ts, columnOf). A cushion: foam that 155 N press in by a quarter under a plate of 323 cm², as
// foam is sold by; rubber: 1 to 10 million in the tables; a packed sack: ours, of the order of loose grain. `stiff`: newtons a
// metre, for what gives by bending and not by being squeezed: a jug's wall (an egg's shell 50 N a millimetre), a chest's ribs, a
// feather. That is of a thing and not of a matter, and there is no short formula from the one to the other. `holds`: 1 to 9, how much it takes before it breaks. `grip`:
// what slides on it is held by, and `stick`, more than that, what lies on it still (of its weight: wood on wood 0.3 and 0.5, rubber
// 0.7 and 1, ice 0.03 and 0.1, metal on wood 0.3 and 0.5, as OpenStax University Physics 1, 6.2, has them; the others are ours). `back`: how much of its speed it gives back (a rubber ball on stone: about three quarters).
// `like`: its row in the game's one table of matters (src/lib/sculpt/matter.ts); once the laws are approved these columns
// move there.
export type Matter = { name: string; stiff?: number; young?: number; holds: number; grip: number; stick: number; back: number; like: Kind }
export const PHYS = {
  stone: { name: 'אבן', stiff: 5e7, holds: 8, grip: 0.6, stick: 0.72, back: 0.5, like: 'stone' },
  iron: { name: 'ברזל', stiff: 1e8, holds: 9, grip: 0.3, stick: 0.5, back: 0.6, like: 'iron' },
  wood: { name: 'עץ', stiff: 5e6, holds: 6, grip: 0.3, stick: 0.5, back: 0.4, like: 'wood' },
  plate: { name: 'חרס', stiff: 3e7, holds: 4, grip: 0.4, stick: 0.52, back: 0.3, like: 'glaze' },
  rubber: { name: 'גומי', young: 5e6, holds: 7, grip: 0.7, stick: 1, back: 0.78, like: 'rubber' },
  ice: { name: 'קרח', stiff: 2e7, holds: 5, grip: 0.03, stick: 0.1, back: 0.3, like: 'glaze' },
  cushion: { name: 'כרית', young: 2e4, holds: 2, grip: 0.7, stick: 0.84, back: 0.05, like: 'cloth' },
  cotton: { name: 'כותנה', young: 5e5, holds: 2, grip: 0.5, stick: 0.6, back: 0.1, like: 'cloth' },
  skin: { name: 'גוף', stiff: 4e4, holds: 3, grip: 0.5, stick: 0.6, back: 0.1, like: 'leather' },
  paper: { name: 'נוצה', stiff: 2e3, holds: 1, grip: 0.4, stick: 0.52, back: 0.1, like: 'paper' },
} satisfies Record<string, Matter>
export type MatterId = keyof typeof PHYS
/** How hard a thing of it is pressed in, newtons a metre: `area` of it is pressed, its whole side there is `face` (square metres), and
 *  it is so `long` that way. */
export function pressOf(is: MatterId, area: number, face: number, long: number): number {
  const { young, stiff = 1e8 }: Matter = PHYS[is]
  return young ? columnOf(young, area, face, long) : stiff
}
// Grip is of two and not of one: where the book has the pair, that is the number (OpenStax University Physics 1, table 6.1: what
// slides, what lies still). Where it has not, the lower of the two rows: it is ours, and near enough.
const PAIRS: Partial<Record<string, readonly [slides: number, lies: number]>> = {
  'wood wood': [0.3, 0.5],
  'iron wood': [0.3, 0.5],
  'iron iron': [0.3, 0.6],
  'rubber stone': [0.7, 1],
  'ice ice': [0.03, 0.1],
  'ice iron': [0.02, 0.04],
}
export function gripOf(a: MatterId, b: MatterId): readonly [slides: number, lies: number] {
  return PAIRS[a < b ? `${a} ${b}` : `${b} ${a}`] ?? [Math.min(PHYS[a].grip, PHYS[b].grip), Math.min(PHYS[a].stick, PHYS[b].stick)]
}
