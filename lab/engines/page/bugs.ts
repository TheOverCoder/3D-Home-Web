import { CHECKS } from '../checks'
import { keyOf, settled, times, type Check, type Find, type Report, type Values, type Weight } from '../checks/shape'
import { linkOf } from './checks'

// What stays of the checks' runs, without the page: what is new since the same run before, what was said to be no bug, and
// all that is open as one list and one text.

/** What stays of a check's last run. `build`: which page it was run on. `since`: against the same run before it, if there was. */
export type Last = { at: number; /** seconds */ took?: number; values: Values; report: Report; build?: string; since?: Since }
type Short = Pick<Find, 'kind' | 'what'>
export type Since = { at: number; build?: string; fresh: readonly string[]; gone: readonly Short[]; same: number }
/** What a run is held to later: only what was found, and by which settings. */
export type Past = { at: number; build?: string; values: Values; finds: readonly Short[] }
/** So many runs are remembered of each check, each of other settings: only the same ask can be answered differently. */
const RUNS = 6
const alike = (c: Check, a: Values, b: Values) => c.settings.every((s) => a[s.id] === b[s.id])

/** A run that is over beside those before it: what is new, gone and the same, and what is remembered from now on. */
export function beside(c: Check, past: readonly Past[], l: Last): { last: Last; past: Past[] } {
  const finds = l.report.finds.map(({ kind, what }) => ({ kind, what }))
  const mine: Past = { at: l.at, values: l.values, finds, ...(l.build && { build: l.build }) }
  // (settings a check did not have then: as they usually are)
  const was = past.find((q) => alike(c, settled(c, q.values), l.values))
  const kept = [mine, ...past.filter((q) => q !== was)].slice(0, RUNS)
  if (!was) return { last: l, past: kept }
  const [before, now] = [new Set(was.finds.map(keyOf)), new Set(finds.map(keyOf))]
  const fresh = [...now].filter((k) => !before.has(k))
  const since: Since = { at: was.at, ...(was.build && { build: was.build }), fresh, gone: was.finds.filter((f) => !now.has(keyOf(f))), same: now.size - fresh.length }
  return { last: { ...l, since }, past: kept }
}

/** What somebody looked at and said is no bug, and why. It is known again by its check and its words. */
export type Not = { check: string; kind: string; what: string; why: string }
export const isNot = (nots: readonly Not[], c: Pick<Check, 'id'>, f: Short) => nots.some((n) => n.check === c.id && keyOf(n) === keyOf(f))
export const openIn = (nots: readonly Not[], c: Check, r: Report) => r.finds.filter((f) => c.kinds[f.kind] && !isNot(nots, c, f))
export type Bug = { check: Check; find: Find; fresh: boolean; weight: Weight }
/** All that is open in the last runs, the weightiest first and each check's together. */
export function bugsOf(last: (c: Check) => Last | null, nots: readonly Not[], checks: readonly Check[] = CHECKS): Bug[] {
  return checks
    .flatMap((c) => {
      const l = last(c)
      return l ? openIn(nots, c, l.report).map((f): Bug => ({ check: c, find: f, fresh: !!l.since?.fresh.includes(keyOf(f)), weight: c.kinds[f.kind].weight })) : []
    })
    .sort((a, b) => b.weight - a.weight)
}
export const WEIGHTS: readonly [Weight, string][] = [[3, 'טעויות'], [2, 'מוזר, כדאי להסתכל'], [1, 'טוב לדעת']] // prettier-ignore
export const saidOf = (c: Check, f: Find) => [times(c.kinds[f.kind], f.count), f.note, f.first].filter(Boolean)
/** The bugs as a text to hand on: of each check how to run it again and see them, and every find with its place and moment. */
export function textOf(bugs: readonly Bug[], last: (c: Check) => Last | null): string {
  const checks = [...new Set(bugs.map((b) => b.check))]
  return checks
    .map((c) => {
      const l = last(c)!
      const set = c.settings.filter((s) => l.values[s.id] !== s.usual).map((s) => ` --${s.id} ${l.values[s.id]}`) // prettier-ignore
      return [
        `# ${c.title}`,
        `node lab/engines/checks/run.mjs ${c.id}${set.join('')}`,
        [linkOf(c, l.values), ...(l.build ? [l.build] : [])].join(' · '),
        ...bugs.filter((b) => b.check === c).map((b) => `- [${b.weight}] ${c.kinds[b.find.kind].label}: ${[b.find.what, ...saidOf(c, b.find), b.find.raw].filter(Boolean).join(' · ')}`),
      ].join('\n')
    })
    .join('\n\n')
}
/** Counted without what is no bug: nothing wrong and nothing odd is all well. */
export const isBad = (c: Check, finds: readonly Find[]) => finds.some((f) => c.kinds[f.kind].weight > 1)
export function verdict(c: Check, finds: readonly Find[]): string {
  const n = (w: Weight) => finds.filter((f) => c.kinds[f.kind].weight === w).length
  return counted(n(3), n(2))
}
export function counted(wrong: number, odd: number): string {
  if (!wrong && !odd) return 'הכול תקין'
  return [...(wrong ? [wrong === 1 ? 'טעות אחת' : `${wrong} טעויות`] : []), ...(odd ? [odd === 1 ? 'דבר מוזר אחד' : `${odd} דברים מוזרים`] : [])].join(', ')
}
