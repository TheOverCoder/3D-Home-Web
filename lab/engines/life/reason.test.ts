import { expect, test } from 'vitest'
import { DAY, byId, type Move, type Need } from '../../../src/life/rows'
import { TAGS } from '../../../src/life/tags'
import { begin, write } from '../../../src/life/write'
import { townOf } from './people.hunt'
import { line, reason } from './tell'

// Whatever somebody does has a reason, a true one, in words that are whole for him and for her.

const whole = (text: string | null, of: string) => {
  expect(text, of).toMatch(/^(כי|כדי) [א-ת][^{}[\]|@#]*[א-ת]$/)
  expect(text, of).not.toMatch(/undefined|null| {2}/)
}
test('every act of random people says why, and it is so', () => {
  const by = new Map<string, number>()
  const said = new Set<string>()
  for (const n of [1, 2, 4, 7]) {
    const w = townOf(n, 'town', 6)
    if (typeof w === 'string') throw new Error(w)
    const s = write(w, begin(w), 2 * DAY)
    for (const p of w.people)
      for (const m of s.lists[p.id]) {
        if (!m.offer && !m.scene) continue
        const row = (byId(w.rows.offers, m.offer) ?? byId(w.rows.scenes, m.scene))!
        const why = m.because!
        by.set(why.by, (by.get(why.by) ?? 0) + 1)
        if (why.by === 'tag') expect([p.tags![why.of!] > 0, row.tags!.includes(why.of!)], `${p.id}: ${row.id}`).toEqual([true, true])
        if (why.by === 'need' || why.by === 'hours') expect(why.of, row.id).toBe(row.need)
        // (a habit goes by a clock too, and is theirs because they like it; and what everybody's leads to is everybody's, and the wait for it)
        const led = row.by.includes('wait') || w.rows.offers.some((o) => o.every && !o.only && o.leads?.offer === row.id)
        expect(why.by === 'everyone', row.id).toBe(('every' in row && !!row.every && !row.only) || led)
        // (what happened, and to somebody that day: nobody was given anything here)
        if (why.by === 'event') expect(s.notes.some((o) => o.did === why.of && o.t <= m.from) && !byId(w.rows.events, why.of)!.asks, row.id).toBe(true)
        whole(reason(m, p, w, s), row.id)
        said.add(line(m, p, w, s))
      }
  }
  if (process.env.WIDE) console.log(by, '\n' + [...said].filter((_, k) => k % 23 === 0).join('\n'))
  // (what they like is the most common of all, as it is of what they do)
  for (const q of ['tag', 'need', 'hours', 'everyone', 'event']) expect(by.get(q) ?? 0, q).toBeGreaterThan(0)
}, 60_000)

test('each reason there is has its words, and who has no tags is told as before, but what they do for a purpose', () => {
  const w = townOf(1)
  if (typeof w === 'string') throw new Error(w)
  const move = (because?: Move['because']): Move => ({ from: 0, to: 1, at: [0, 0], yaw: 0, why: 'קריאה', offer: 'read', because })
  for (const she of [undefined, true] as const) {
    const p = { ...w.people[0], she }
    for (const t of TAGS) if (t.on !== 'act') whole(reason(move({ by: 'tag', of: t.id }), p, w), t.id)
    for (const need of ['sleep', 'food', 'rest', 'fun', 'talk', 'work'] satisfies Need[]) for (const by of ['need', 'hours'] as const) whole(reason(move({ by, of: need }), p, w), need)
    for (const by of ['care', 'rare', 'rain', 'goal', 'event', 'everyone'] as const) whole(reason(move({ by }), p, w), by)
    for (const e of w.rows.events) whole(reason(move({ by: 'event', of: e.id }), p, w), e.id)
    for (const of of ['toilet', 'wash']) whole(reason(move({ by: 'everyone', of }), p, w), of)
  }
  const s = write(w, begin(w), DAY)
  for (const p of w.people) for (const m of s.lists[p.id]) expect([m.because, reason(m, p, w, s)]).toEqual([undefined, m.goal ? w.rows.goals?.find((g) => g.id === m.goal!.id)?.because : null])
})
