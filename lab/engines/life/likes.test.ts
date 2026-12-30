import { expect, test } from 'vitest'
import { arrives } from '../../../src/life/read'
import { DAY, byId, type Person, type World } from '../../../src/life/rows'
import { faults } from '../../../src/life/rules'
import { begin, write } from '../../../src/life/write'
import { townOf } from './people.hunt'

// What somebody likes, they do more: held by the days themselves, the same people of the same towns with likes and without.
// WIDE=<towns> for many towns.

const TOWNS = Number(process.env.WIDE) || 4
const DAYS = 2
const towns = Array.from({ length: TOWNS * 2 }, (_, k) => townOf(k + 1)).filter((w): w is World => typeof w !== 'string').slice(0, TOWNS) // prettier-ignore

type Spent = Map<string, number>
/** What a day's free time went to (all but sleep and meals), by row; and by tag. */
function spent(w: World, days: number): Record<string, { rows: Spent; tags: Spent; all: number }[]> {
  const s = write(w, begin(w), days * DAY)
  expect(faults(w, s), `town ${w.n}`).toEqual([])
  return Object.fromEntries(
    w.people.map((p) => [
      p.id,
      Array.from({ length: days }, (_, d) => {
        const out = { rows: new Map<string, number>(), tags: new Map<string, number>(), all: 0 }
        for (const m of s.lists[p.id]) {
          const row = byId(w.rows.offers, m.offer) ?? byId(w.rows.scenes, m.scene)
          const long = Math.min(m.to, (d + 1) * DAY) - Math.max(arrives(m), d * DAY)
          if (!row || long <= 0 || row.need === 'sleep' || (row.need === 'food' && row.gives >= 0.5)) continue
          out.all += long
          out.rows.set(row.id, (out.rows.get(row.id) ?? 0) + long)
          for (const q of row.tags ?? []) out.tags.set(q, (out.tags.get(q) ?? 0) + long)
        }
        return out
      }),
    ]),
  )
}
const share = (l: { rows: Spent; all: number }[], w: World, tags: readonly string[]) => {
  const of = (q: Spent) => [...q].reduce((n, [id, secs]) => n + ((byId(w.rows.offers, id) ?? byId(w.rows.scenes, id))!.tags?.some((t) => tags.includes(t)) ? secs : 0), 0)
  return l.reduce((n, q) => n + of(q.rows), 0) / l.reduce((n, q) => n + q.all, 0)
}
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length
/** The neighbours as anybody (no traits, no things they like), and each with likes of their own. */
const LIKES = [['garden', 'music', 'friends'], ['animals', 'read', 'dance'], ['nature', 'clean', 'art'], ['fix', 'friends', 'rest'], ['play', 'animals', 'art']] // prettier-ignore
const plain = (w: World): World => ({ ...w, people: w.people.map((p): Person => ({ ...p, traits: [], likes: [], age: p.kid ? 9 : 40 })) })
const liking = (w: World, tags: (k: number) => Person['tags']): World => ({ ...plain(w), people: plain(w).people.map((p, k): Person => ({ ...p, tags: tags(k) })) })
const base = towns.map((w) => spent(plain(w), DAYS))

test('what they like fills far more of their free time than it did without the liking; what they dislike less, and never is never', () => {
  const [before, after, foul, fair]: number[][] = [[], [], [], []]
  let days = 0
  let worst = 0
  for (const [n, w] of towns.entries()) {
    const liked = liking(w, (k) => ({ ...Object.fromEntries(LIKES[k].map((t) => [t, 1])), rest: LIKES[k].includes('rest') ? 1 : -0.5, work: -1 }))
    const now = spent(liked, DAYS)
    for (const [k, p] of w.people.entries()) {
      before.push(share(base[n][p.id], w, LIKES[k]))
      after.push(share(now[p.id], w, LIKES[k]))
      if (!LIKES[k].includes('rest')) {
        foul.push(share(now[p.id], w, ['rest']))
        fair.push(share(base[n][p.id], w, ['rest']))
      }
      for (const d of now[p.id]) {
        days++
        expect(d.tags.get('work') ?? 0, `town ${w.n}, ${p.id}`).toBe(0)
        worst = Math.max(worst, ...[...d.tags.values()].map((q) => q / d.all))
      }
    }
  }
  if (process.env.WIDE) console.log(`${TOWNS} towns, ${days} days: liked ${mean(before).toFixed(3)} -> ${mean(after).toFixed(3)}; rest disliked ${mean(fair).toFixed(3)} -> ${mean(foul).toFixed(3)}; most of a day at one tag ${worst.toFixed(2)}`)
  expect(mean(after) / mean(before)).toBeGreaterThan(1.8)
  expect(mean(foul)).toBeLessThan(mean(fair))
}, 60_000 + TOWNS * 5000) // prettier-ignore

test('two of one life in one town are told apart by what they like', () => {
  const two = [['garden', 'music', 'nature'], ['animals', 'read', 'clean']] // prettier-ignore
  let [right, all] = [0, 0]
  for (const w of towns) {
    const pair = liking(w, (k) => Object.fromEntries(two[k % 2].map((t) => [t, 1])))
    const of = spent({ ...pair, people: pair.people.map((p) => (p.kid ? p : { ...p, life: 'teacher' })) }, DAYS)
    for (const [k, p] of w.people.entries())
      if (!p.kid)
        for (const d of of[p.id]) {
          all++
          if (share([d], w, two[k % 2]) > share([d], w, two[1 - (k % 2)])) right++
        }
  }
  if (process.env.WIDE) console.log(`told apart: ${right} of ${all}`)
  expect(right / all).toBeGreaterThan(0.85)
}, 60_000 + TOWNS * 5000) // prettier-ignore

test('whoever had their fill of the one thing they love does something else for a while', () => {
  const days = towns.flatMap((w) => Object.values(spent(liking(w, () => ({ friends: 1 })), DAYS)).flat().map((d) => (d.tags.get('friends') ?? 0) / d.all)) // prettier-ignore
  if (process.env.WIDE) console.log(`days mostly with friends: ${days.filter((q) => q > 0.55).length} of ${days.length}, most ${Math.max(...days).toFixed(2)}`)
  // (without it: two days of three, up to the whole of one)
  expect(days.filter((q) => q > 0.55).length / days.length).toBeLessThan(0.5)
}, 60_000 + TOWNS * 5000) // prettier-ignore
