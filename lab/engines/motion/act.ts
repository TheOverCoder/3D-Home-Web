import type { TagId } from '../../../src/life/tags'
import type { Dice } from '../base/dice'
import type { Figure } from './figure'
import type { Manner } from './gait'
import { keyed, posed, type Key, type Moves, type Pose } from './pose'

// What an action is: a row with its keys (or a small function), what it holds, and what it may be done over.

/** How the body rests while it is done. */
export type Rest = 'stand' | 'chair' | 'floor' | 'lie' | 'kneel' | 'squat' | 'saddle'
/** Something in the hands: its name as `../tools` has it (TOOL_NAMES), and whose hand has its grip. The hands of a pose are where its grips
 *  are: `GRIPS` knows them, or the thing itself, given to the mover (`has`). */
export type Hold = {
  what: string
  /** (`mouth`: in the lips, while the hands do something else; the last of `holds`, for the first is the hand's) */ hand: 'L' | 'R' | 'both' | 'mouth'
  /** a tool for two hands, in one (over the shoulder) */ one?: true
  /** carried by two hands that are nearer than it is wide: so much of its width (from under it) */ near?: number
  /** it is in the hand only from here on (0 to 1): what is picked */ from?: number
  /** and only until here: what is put down */ to?: number
  /** it stays where it stands, whatever they do to it: what is too heavy */ stays?: true
  /** what may take its place, where that is not the usual family of such a thing (./needs.ts) */ fam?: string
}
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
  net: { end: 0.93, other: -0.28, thumb: 1 },
  trowel: { end: 0.245, thumb: 1 },
  shears: { end: 0.18, thumb: 1 },
  cane: { end: 0.87, thumb: 0 },
  guitar: { end: 0.62, other: 0.402, thumb: 1 },
  teaspoon: { end: 0.13, thumb: 1 },
  saw: { end: 0.55, thumb: 0 },
  barrow: { end: 1, thumb: 1, apart: 0.53 },
  wheel: { end: 0.1, thumb: 1, apart: 0.36 },
  reins: { end: 0.1, thumb: 1, apart: 0.23 },
  tray: { end: 0.1, thumb: 1, apart: 0.444 },
  pin: { end: 0.1, thumb: 1, apart: 0.365 },
  dough: { end: 0.1, thumb: 1, apart: 0.17 },
  camera: { end: 0.1, thumb: 1, apart: 0.135 },
}
export type Ctx = {
  /** seconds into it, how far through its round (0 to 1), which round it is */ t: number
  u: number
  n: number
  /** where the feet are to be (left, right; x to the left, in the person's own metres), and whether they walk */
  feet: readonly { x: number; y: number; z: number }[]
  walks: boolean
  f: Figure
  m: Manner
  /** numbers of this person's own (0 to 1), always the same for them */ own: readonly number[]
  /** how high over its own foot the thing they have is held (metres): where the hands are while it stands on the ground */ grip: number
  /** of the piece they stand before (`Mover.before`): how high its edge is and how far in front of their feet, as `room` places are */ rim: number
  front: number
  /** the thing is between two fingers, not in the fist */ pinches: boolean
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
  /** what comes after it, when it ends, and where in its round that begins (none: anywhere) */
  next?: string
  nextAt?: number
  /** how high the seat is that goes with it (the middle body's metres); none: any */
  seat?: number
  /** a recorded clip instead of keys. `instead`: what is done until the clips have been read, or by one who keeps to a thing
   *  that this is not done with (./needs.ts, `suits`) */
  instead?: string
  clip?: string
  /** how much one round differs from the next (0.1) */
  vary?: number
  /** seconds into it from any other movement */
  into?: number
  /** pairs: how far the other one stands (metres) */
  apart?: number
  /** a tool they sit on, and one that they throw: how high over the hands it is through a round (metres) */
  on?: string
  lifts?: (u: number) => number
  /** it is in nobody's hands (a ball on foot and knee): where its middle is through a round, in the room, in own metres. `r`:
   *  how high that is over its foot when it lies on the ground (own metres too) */
  flies?: (u: number, f: Figure, r: number) => readonly [number, number, number]
  /** a piece one goes to: its family (./needs.ts), and what one does at it (`behind` a door that shuts: nobody is shown
   *  there). What is in the hands and what one sits on are said above. `far`: they are so far from its front (metres;
   *  none: at arm's length) */
  needs?: {
    fam: string
    at: 'sit' | 'stand' | 'behind'
    far?: number
    /** where it stands by one who does it anywhere: out on the main hand's side, how high it is until it is there, forward
     *  (the middle body's metres) */ place?: readonly [number, number, number]
  }
  /** what is smoked burns only from here to here (0 to 1): it was not lit yet, it was put out */
  lit?: readonly [number, number]
  /** they open and shut the first door of that piece: by how far through its round it is, how far open the door is (0 to 1)
   *  and whether the hand has its handle, or is on its way to it (./open.ts, `Swung`) */
  opens?: (u: number) => { k: number; hand: boolean }
  /** when (0 to 1 of its round) a hand is really at something, the empty one itself or by what it has: measured there on
   *  every body (../packs/pack.test.ts). `thing`: what the other hand has; `piece`: the piece it `needs` */
  meets?: readonly { u: number; hand: 'L' | 'R'; what: 'mouth' | 'ear' | 'neck' | 'thing' | 'piece' }[]
  /** from when to when (0 to 1) the eyes stay on one thing, whatever the body does: a television. It is where the mover was
   *  told to look, or straight before them */
  watches?: readonly [number, number]
  /** it is meant to be nearly without movement */
  still?: true
  /** nobody younger does it, whatever it needs (18) */
  from?: number
  /** what it is about (src/life/tags.ts), two or more where it is truly about both. None: a plain way to stand or carry
   *  (`PLAIN`, tagged.test.ts) */
  tags?: readonly TagId[]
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
/** What a row of an act says beside its name and its time. */
export type Row = Partial<Omit<Act, 'id' | 'label' | 'group' | 'base' | 'moves' | 'long'>> & { base?: Key; keys?: (readonly [number, Key])[] }
export const act = (id: string, label: string, group: Group, long: number, o: Row): Act => {
  const { base, keys, ...rest } = o
  const loop = o.loop ?? true
  return { loop, rest: 'stand', ...rest, id, label, group, long, base: posed(base ?? {}), moves: keys ? keyed(keys, loop) : undefined }
}
export type { Dice }
/** Faces for the moods of acts that the people's own list (lab/people/engine/recipe.ts, MOODS) has not. */
export const FACES: Record<string, Record<string, number>> = {
  tired: { blinkL: 0.42, blinkR: 0.42, browIn: 0.35, frown: 0.15 },
  // (round something thin: a straw)
  lips: { round: 0.75, press: 0.35 },
  sleep: { blinkL: 1, blinkR: 1, smileL: 0.12, smileR: 0.12 },
}
