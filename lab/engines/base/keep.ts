// How a thing is kept, in plain numbers: what ages (wear.ts), what mends (restore.ts), what takes over (place/neglect.ts) and
// who looks after it (life/care.ts) all speak of it so. No three.js: the rules' files read it too.

/** What one does to put a place right, in this order. Each takes back its own part of the neglect. */
export const STEPS = ['clear', 'wash', 'roof', 'boards', 'paint', 'plant'] as const
/** `clear`: what grew where it should not; `wash`: dirt, streaks, moss, dust; `roof`: tiles, gutters; `boards`: boards, panes,
 *  shutters, cracks; `paint`: paint and rust; `plant`: the pots, beds and signs of life that went. */
export type Step = (typeof STEPS)[number]
/** How much of it is left undone (0: looked after, to 1): all alike, or by step (what is not named is 0). */
export type Left = number | Readonly<Partial<Record<Step, number>>>
/** `years` (0 to 1) stay; `left` is what work takes back. */
export type State = { years: number; left: Left }

export const leftOf = (l: Left, s: Step): number => (typeof l === 'number' ? l : (l[s] ?? 0))
/** All of it as one number: the mean of the six. */
export const mean = (l: Left): number => (typeof l === 'number' ? l : STEPS.reduce((n, s) => n + (l[s] ?? 0), 0) / STEPS.length)
export const sameState = (a: State, b: State): boolean => a.years === b.years && STEPS.every((s) => leftOf(a.left, s) === leftOf(b.left, s))
