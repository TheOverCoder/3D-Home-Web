import { CHECKS } from '../checks'
import { settled, type By, type Check, type Report, type Step, type Values } from '../checks/shape'

// The checks' tab without its page: a run in slices, and what the link says.

/** A run a little at a time, so that the page goes on: `rest` is awaited between two slices, `go` false ends it (null). The
 *  report is the terminal's own for the same settings: only when it is worked out differs. */
export async function sliced(c: Check, v: Values, by: By, o: { step: (s: Step) => void; rest: () => Promise<unknown>; go: () => boolean; now?: () => number; ms?: number }): Promise<Report | null> {
  const { now = () => performance.now(), ms = 40 } = o
  const g = c.run(v, by)
  let found: Step['finds']
  for (;;) {
    const t0 = now()
    let last: Step | null = null
    do {
      const r = g.next()
      if (r.done) return r.value
      last = r.value
      found = last.finds ?? found
    } while (now() - t0 < ms)
    o.step({ ...last, ...(found && { finds: found }) })
    await o.rest()
    if (!o.go()) return null
  }
}

/** All that is open, in one list. */
export const BUGS = '#checks/bugs'
/** `#checks/places?places=4&who=home`: which check, and its settings. */
export const linkOf = (c: Check, v: Values) => {
  const said = c.settings.filter((s) => v[s.id] !== s.usual).map((s) => `${s.id}=${encodeURIComponent(v[s.id])}`)
  return `#checks/${c.id}${said.length ? `?${said.join('&')}` : ''}`
}
export function readLink(hash: string): { check: Check; asked: Record<string, string> | null } | null {
  const [, id, said] = /^#checks\/([\w-]+)(?:\?(.*))?$/.exec(hash) ?? []
  const check = CHECKS.find((c) => c.id === id)
  return check ? { check, asked: said ? Object.fromEntries(new URLSearchParams(said)) : null } : null
}
export const fromLink = (hash: string) => {
  const l = readLink(hash)
  return l && { check: l.check, values: l.asked && settled(l.check, l.asked) }
}
