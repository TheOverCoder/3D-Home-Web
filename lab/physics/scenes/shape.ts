import type { LawId } from '../switch'

// A scene is a proof: a few laws that act together, and what comes of it, measured. Each claim names the laws it cannot do
// without; scenes.test.ts switches each of them off and sees that claim fall, and the page lets a hand do the same.

export type Claim = {
  /** Hebrew: what must be seen */
  says: string
  ok: boolean
  /** what was measured */
  got: string
  /** the laws it cannot do without */
  needs: readonly LawId[]
}
/** One showing of a scene, with the laws as they are switched now. */
export type Run = {
  /** on by so many seconds */
  step: (dt: number) => void
  /** what was measured until now */
  claims: () => Claim[]
}
export type Scene<R extends Run = Run> = {
  id: string
  name: string
  /** the same in other conditions: the id of the first of them, and what is other in this one (a word or two) */
  of?: string
  kind?: string
  /** one line: what to look at */
  says: string
  /** how long it goes before it begins again */
  secs: number
  make: () => R
}
/** The whole of it, at the pace of a picture. */
export function played(s: Scene, fps = 60): Claim[] {
  const r = s.make()
  for (let k = 0; k < Math.round(s.secs * fps); k++) r.step(1 / fps)
  return r.claims()
}
export const cm = (m: number) => `${(m * 100).toFixed(Math.abs(m) < 0.1 ? 1 : 0)} ס״מ`
export const mps = (v: number) => `${v.toFixed(1)} מ׳ בשנייה`
