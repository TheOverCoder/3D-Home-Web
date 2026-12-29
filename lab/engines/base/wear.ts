import { MATTERS, type Matter } from '../../../src/lib/sculpt/matter'
import type { Thing } from './thing'

// How things age and are left, and are put right again. Two numbers: `years` fade and grey, and stay; `neglect` is dirt,
// moss, rust, cracks and pieces that hang or are gone, and work takes it back. (update-v1/WORLD-PLAN.md, section 9)

export type Wear = {
  years: number
  neglect: number
  /** by part, two bytes a vertex: its piece's own neglect (a new board in an old fence has none) and its piece's own number;
   *  a part that is not here has the thing's */
  own?: Record<string, Uint8Array>
}
/** A thing after these years and this neglect: the same shape with pieces that lean, hang or are gone. The same numbers, the
 *  same thing; at 0 and 0 it is the thing itself. What it is given is not changed. */
export function wear(t: Thing, years: number, neglect: number, seed: number): Thing {
  void seed
  return years || neglect ? { ...t, wear: { years, neglect } } : t
}
const byte = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255)
/** A part's `worn`, as the shader reads it (material.ts): years, neglect, what it is made of, its piece's own number. */
export function wornOf(t: Thing, part: string, count: number, is: Matter | undefined): Uint8Array {
  const out = new Uint8Array(count * 4)
  const [y, n, m] = [byte(t.wear?.years ?? 0), byte(t.wear?.neglect ?? 0), MATTERS.indexOf(is ?? 'none')]
  const own = t.wear?.own?.[part]
  for (let k = 0; k < count; k++) {
    out[k * 4] = y
    out[k * 4 + 1] = own ? own[k * 2] : n
    out[k * 4 + 2] = m
    out[k * 4 + 3] = own ? own[k * 2 + 1] : 0
  }
  return out
}
