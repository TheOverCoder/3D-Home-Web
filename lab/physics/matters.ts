import type { Matter as Kind } from '../../src/lib/sculpt/matter'

// What a matter is for the laws. `stiff`: how hard it is pressed in by a hand's breadth, in newtons a metre, as known of each
// (an egg's shell 50 N a millimetre, a cushion 100 N a centimetre). `holds`: 1 to 9, how much it takes before it breaks. `grip`:
// what slides on it is held by, and `stick`, more than that, what lies on it still (of its weight: wood on wood 0.3 and 0.5, rubber
// 0.7 and 1, ice 0.03 and 0.1, metal on wood 0.3 and 0.5, as OpenStax University Physics 1, 6.2, has them; the others are ours). `back`: how much of its speed it gives back (a rubber ball on stone: about three quarters).
// `like`: its row in the game's one table of matters (src/lib/sculpt/matter.ts); once the laws are approved these columns
// move there.
export type Matter = { name: string; stiff: number; holds: number; grip: number; stick: number; back: number; like: Kind }
export const PHYS = {
  stone: { name: 'אבן', stiff: 5e7, holds: 8, grip: 0.6, stick: 0.72, back: 0.5, like: 'stone' },
  iron: { name: 'ברזל', stiff: 1e8, holds: 9, grip: 0.3, stick: 0.5, back: 0.6, like: 'iron' },
  wood: { name: 'עץ', stiff: 5e6, holds: 6, grip: 0.3, stick: 0.5, back: 0.4, like: 'wood' },
  plate: { name: 'חרס', stiff: 3e7, holds: 4, grip: 0.4, stick: 0.52, back: 0.3, like: 'glaze' },
  rubber: { name: 'גומי', stiff: 5e4, holds: 7, grip: 0.7, stick: 1, back: 0.78, like: 'rubber' },
  ice: { name: 'קרח', stiff: 2e7, holds: 5, grip: 0.03, stick: 0.1, back: 0.3, like: 'glaze' },
  cushion: { name: 'כרית', stiff: 1e4, holds: 2, grip: 0.7, stick: 0.84, back: 0.05, like: 'cloth' },
  cotton: { name: 'כותנה', stiff: 5e4, holds: 2, grip: 0.5, stick: 0.6, back: 0.1, like: 'cloth' },
  skin: { name: 'גוף', stiff: 4e4, holds: 3, grip: 0.5, stick: 0.6, back: 0.1, like: 'leather' },
  paper: { name: 'נוצה', stiff: 2e3, holds: 1, grip: 0.4, stick: 0.52, back: 0.1, like: 'paper' },
} satisfies Record<string, Matter>
export type MatterId = keyof typeof PHYS
