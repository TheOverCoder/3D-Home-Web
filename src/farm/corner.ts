import { CORNER_EACH, CORNER_STEPS, CORNER_WHOLE, type CornerStep } from '../data/corner'

// The old corner of the park as a rule: one whole number, how many presses it has had (0: as it was found; CORNER_WHOLE:
// finished, for good). Five steps of three presses (src/data/corner.ts), each only ever forwards. It costs nothing and
// pays nothing: no coins, no XP, no goods, so the farm's pace never knows of it.

/** The corner as saved: a whole number of presses, within what there are (none, for a farm from before it). */
export const sanitizeCorner = (raw: unknown): number => (typeof raw === 'number' && Number.isFinite(raw) ? Math.min(CORNER_WHOLE, Math.max(0, Math.floor(raw))) : 0)

/** The step the next press belongs to, and how many of its presses are done; null once the corner is finished. */
export function cornerStep(presses: number): { step: CornerStep; done: number } | null {
  const step = CORNER_STEPS[Math.floor(presses / CORNER_EACH)]
  return step ? { step, done: presses % CORNER_EACH } : null
}
