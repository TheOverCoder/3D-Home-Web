import type { Matter as Kind } from '../../src/lib/sculpt/matter'

// What a matter is for the laws. `stiff`: how hard it is pressed in by a hand's breadth, in newtons a metre, as known of each
// (an egg's shell 50 N a millimetre, a cushion 100 N a centimetre). `holds`: 1 to 9, how much it takes before it breaks. `grip`:
// what a thing on it holds by. `like`: its row in the game's one table of matters (src/lib/sculpt/matter.ts); once the laws
// are approved these columns move there.
export type Matter = { name: string; stiff: number; holds: number; grip: number; like: Kind }
export const PHYS = {
  stone: { name: 'אבן', stiff: 5e7, holds: 8, grip: 0.6, like: 'stone' },
  iron: { name: 'ברזל', stiff: 1e8, holds: 9, grip: 0.3, like: 'iron' },
  wood: { name: 'עץ', stiff: 5e6, holds: 6, grip: 0.45, like: 'wood' },
  plate: { name: 'חרס', stiff: 3e7, holds: 4, grip: 0.4, like: 'glaze' },
  cushion: { name: 'כרית', stiff: 1e4, holds: 2, grip: 0.7, like: 'cloth' },
  cotton: { name: 'כותנה', stiff: 5e4, holds: 2, grip: 0.5, like: 'cloth' },
  skin: { name: 'גוף', stiff: 4e4, holds: 3, grip: 0.5, like: 'leather' },
  paper: { name: 'נוצה', stiff: 2e3, holds: 1, grip: 0.4, like: 'paper' },
} satisfies Record<string, Matter>
export type MatterId = keyof typeof PHYS
