import { STEPS, type Left, type Step } from './keep'

// A thing or a place put right in steps one sees: clear, wash, roof, boards, paint, plant.

/** What is left undone once these are done. */
export function after(left: Left, done: readonly Step[]): Left {
  return Object.fromEntries(STEPS.map((s) => [s, done.includes(s) ? 0 : typeof left === 'number' ? left : (left[s] ?? 0)]))
}
