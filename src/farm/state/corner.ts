import { farmSound } from '../../audio/sound'
import { CORNER_EACH, CORNER_WHOLE } from '../../data/corner'
import { cornerStep, sanitizeCorner } from '../corner'
import { bump, farm, save, toast } from './core'

// The old corner of the park (src/data/corner.ts, src/farm/corner.ts): one press of the action button beside it
// (src/farm/Corner.tsx) is one of its fifteen. Nothing is spent and nothing is paid.

declare module './core' {
  interface FarmData {
    /** the old corner of the park: how many presses it has had (src/farm/corner.ts) */
    corner: number
  }
}

export const cornerFresh = () => 0
export const savedCorner = sanitizeCorner

/** Whether the corner is finished: its benches are for sitting on from here on (`CORNER_SEATS`). */
export const cornerDone = () => farm.corner >= CORNER_WHOLE

/** One press at the old corner: its next bit is done, for good; the step's own line as it ends. False once it is all
 *  done. */
export function tendCorner(): boolean {
  const now = cornerStep(farm.corner)
  if (!now) return false
  farm.corner++
  farmSound(now.step.sound)
  if (now.done === CORNER_EACH - 1) {
    farmSound(cornerDone() ? 'surprise' : 'chime')
    toast(now.step.done, now.step.art)
  }
  bump()
  save()
  return true
}
