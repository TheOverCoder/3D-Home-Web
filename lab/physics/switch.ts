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
  'volume',
  'tight',
  'stiff',
  'contact',
  'grip',
  'start',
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
  'rest',
  'branch',
  'wet',
  'turn',
  'whirl',
  'bounce',
  'recoil',
  'balance',
  'float',
] as const
export type LawId = (typeof LAWS)[number]

/** how much of each law there is where it is not all there is in nature (1): 0, and it does not act; 2, twice as much */
export type Much = ReadonlyMap<LawId, number>
const ALL: Much = new Map()
let now = ALL
let asked: Set<LawId> | null = null
let scaled: Set<LawId> | null = null

/** Does this law act? Asked once a step and kept, not in the innermost loop. */
export function on(id: LawId): boolean {
  asked?.add(id)
  return now.get(id) !== 0
}
/** How strong it is now, against nature. Where this is asked the law can be made weaker and stronger, and not only put out. */
export function much(id: LawId): number {
  asked?.add(id)
  scaled?.add(id)
  return now.get(id) ?? 1
}
const none = (ids: Iterable<LawId>): Much => new Map([...ids].map((l) => [l, 0]))
/** From now on the laws are so, everywhere. */
export const setLaws = (m: Much) => {
  now = m.size ? new Map(m) : ALL
}
export const lawsNow = (): Much => now
/** From now on these do not act, everywhere. */
export const switchOff = (ids: Iterable<LawId>) => setLaws(none(ids))
export const switchedOff = (): ReadonlySet<LawId> => new Set([...now].flatMap(([l, v]) => (v ? [] : [l])))
/** The laws are so while `f` runs: two of the same thing side by side, each with its own. */
export function under<T>(m: Much, f: () => T): T {
  const was = now
  now = m
  try {
    return f()
  } finally {
    now = was
  }
}
/** These alone do not act while `f` runs. */
export const without = <T>(ids: Iterable<LawId>, f: () => T): T => under(none(ids), f)
/** Which laws were asked for while `f` ran, and which of them have a strength: what acts in a scene, told by the code itself. */
export function acting(into: Set<LawId>, f: () => void, strong: Set<LawId> | null = null) {
  const was = [asked, scaled]
  asked = into
  scaled = strong
  try {
    f()
  } finally {
    ;[asked, scaled] = was
  }
}
