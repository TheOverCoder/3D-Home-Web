import type { Dice } from '../base/dice'
import type { Figure } from './figure'
import type { Manner } from './gait'
import { keyed, posed, type Key, type Moves, type Pose } from './pose'

// What an action is: a row with its keys (or a small function), what it holds, and what it may be done over.

/** How the body rests while it is done. */
export type Rest = 'stand' | 'chair' | 'floor' | 'lie' | 'kneel' | 'squat' | 'saddle'
/** Something in the hands: its name as `../tools` has it (TOOL_NAMES), and whose hand has its grip. The hands of a pose are where its grips
 *  are: `GRIPS` knows them, or the thing itself, given to the mover (`has`). */
export type Hold = { what: string; hand: 'L' | 'R' | 'both'; /** a tool for two hands, in one (over the shoulder) */ one?: true }
/** From where the main hand has a tool to its working end, and on that same way to the other hand (metres); which way the
 *  thumb looks: 1 to the working end, −1 away from it, 0 across (a spade's top). `apart`: two hands carry it. */
export type Grips = { end: number; other?: number; thumb: 1 | 0 | -1; apart?: number }
export const GRIPS: Record<string, Grips> = {
  hoe: { end: 0.874, other: 0.378, thumb: -1 },
  spade: { end: 1.038, other: 0.477, thumb: 0 },
  rake: { end: 0.99, other: 0.416, thumb: -1 },
  fork: { end: 1.034, other: 0.408, thumb: -1 },
  broom: { end: 1.03, other: 0.37, thumb: -1 },
  axe: { end: 0.475, other: 0.251, thumb: 1 },
  hammer: { end: 0.2, thumb: 1 },
  rod: { end: 1.55, other: -0.12, thumb: 1 },
  spoon: { end: 0.237, thumb: -1 },
  brush: { end: 0.08, thumb: 1 },
  pencil: { end: 0.049, thumb: 1 },
  paint: { end: 0.124, thumb: 1 },
  crate: { end: 0.1, thumb: 1, apart: 0.44 },
  sack: { end: 0.2, thumb: 1, apart: 0.35 },
  book: { end: 0.1, thumb: 1, apart: 0.217 },
  ball: { end: 0.1, thumb: 1, apart: 0.21 },
}
export type Ctx = {
  /** seconds into it, how far through its round (0 to 1), which round it is */ t: number
  u: number
  n: number
  f: Figure
  m: Manner
  /** numbers of this person's own (0 to 1), always the same for them */ own: readonly number[]
}
export type Act = {
  id: string
  /** Hebrew */
  label: string
  group: Group
  /** seconds of one round, at an even pace */
  long: number
  loop: boolean
  rest: Rest
  moves?: Moves
  base: Pose
  play?: (p: Pose, c: Ctx) => void
  /** only the trunk over the hips, the head and the arms (which): it goes over a walk, a seat, or standing */
  upper?: { arms: 'L' | 'R' | 'both' | 'none'; /** how much of its trunk is kept while walking */ back: number }
  /** what the feet do: they stay unless the action moves them */
  steps?: boolean
  holds?: Hold[]
  /** when (0 to 1) its tool meets something: a sound, chips, drops */
  hits?: number[]
  /** the face that goes with it (a name of MOODS), and whether they talk */
  mood?: string
  talks?: boolean
  /** the rest it brings stays when it ends (whoever sat down sits) */
  stays?: boolean
  /** what comes after it, when it ends */
  next?: string
  /** how high the seat is that goes with it (the middle body's metres); none: any */
  seat?: number
  /** a recorded clip instead of keys, and what is done until the clips have been read */
  instead?: string
  clip?: string
  /** how much one round differs from the next (0.1) */
  vary?: number
  /** seconds into it from any other movement */
  into?: number
  /** pairs: how far the other one stands (metres) */
  apart?: number
}
export type Group = 'stand' | 'talk' | 'feel' | 'sit' | 'rest' | 'dance' | 'home' | 'field' | 'craft' | 'animals' | 'carry' | 'together' | 'go'
export const GROUPS: Record<Group, string> = {
  stand: 'עומדים',
  talk: 'מדברים',
  feel: 'מרגישים',
  sit: 'יושבים',
  rest: 'נחים',
  dance: 'רוקדים',
  home: 'בבית',
  field: 'בשדה',
  craft: 'במלאכה',
  animals: 'עם החיות',
  carry: 'נושאים',
  together: 'ביחד',
  go: 'הולכים',
}
type Row = Partial<Omit<Act, 'id' | 'label' | 'group' | 'base' | 'moves' | 'long'>> & { base?: Key; keys?: (readonly [number, Key])[] }
export const act = (id: string, label: string, group: Group, long: number, o: Row): Act => {
  const { base, keys, ...rest } = o
  const loop = o.loop ?? true
  return { loop, rest: 'stand', ...rest, id, label, group, long, base: posed(base ?? {}), moves: keys ? keyed(keys, loop) : undefined }
}
export type { Dice }
/** Faces for the moods of acts that the people's own list (lab/people/engine/recipe.ts, MOODS) has not. */
export const FACES: Record<string, Record<string, number>> = {
  tired: { blinkL: 0.42, blinkR: 0.42, browIn: 0.35, frown: 0.15 },
  sleep: { blinkL: 1, blinkR: 1, smileL: 0.12, smileR: 0.12 },
}
