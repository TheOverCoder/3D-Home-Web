// Every law of physics has a switch. A law's own line in an engine asks `on('gravity')`: that call is its tag. The page and
// the tests find the tags in the code by themselves (tags.mjs), so where a law acts is never written down by hand, and
// what is switched off is off at that very line and nowhere else.

export const LAWS = [
  'gravity',
  'inertia',
  'air',
  'wind',
  'soft',
  'length',
  'contact',
  'grip',
  'share',
  'blow',
  'pressure',
  'strength',
  'surface',
  'first',
  'steps',
  'pace',
  'effort',
  'support',
  'branch',
  'wet',
] as const
export type LawId = (typeof LAWS)[number]

const NONE: ReadonlySet<LawId> = new Set()
let off = NONE
let asked: Set<LawId> | null = null

/** Does this law act? Asked once a step and kept, not in the innermost loop. */
export function on(id: LawId): boolean {
  asked?.add(id)
  return !off.has(id)
}
/** From now on these do not act, everywhere. */
export const switchOff = (ids: Iterable<LawId>) => {
  const s = new Set(ids)
  off = s.size ? s : NONE
}
export const switchedOff = (): ReadonlySet<LawId> => off
/** These alone are off while `f` runs: two of the same thing side by side, one with a law and one without it. */
export function without<T>(ids: ReadonlySet<LawId>, f: () => T): T {
  const was = off
  off = ids
  try {
    return f()
  } finally {
    off = was
  }
}
/** Which laws were asked for while `f` ran: what acts in a scene, told by the code itself. */
export function acting(into: Set<LawId>, f: () => void) {
  const was = asked
  asked = into
  try {
    f()
  } finally {
    asked = was
  }
}
