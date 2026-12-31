import type { Setting } from '../checks/shape'
import { choice, range, type Field } from './field'

/** A setting of a check, out of its own row. */
export const settingField = (s: Setting, now: number | string, set: (to: number | string) => void): Field =>
  s.kind === 'number'
    ? range(s.label, Number(now), [s.min, s.max], String, (v, live) => live || set(v), { id: s.id, step: 1, usual: s.usual })
    : choice(s.label, String(now), s.options, set, { id: s.id })
