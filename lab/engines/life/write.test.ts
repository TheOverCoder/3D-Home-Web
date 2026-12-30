import { expect, test } from 'vitest'
import { dice, type Dice } from '../base/dice'
import { fromBox, ground, inRing } from '../../../src/life/ground'
import { arrives, hiddenAt, moveAt, whereAt, within } from '../../../src/life/read'
import { DAY, HOUR, byId, type Box, type Move, type Offer, type P, type Rows, type Scene, type Site, type Sort, type State, type Stir, type World } from '../../../src/life/rows'
import { changed, faults } from '../../../src/life/rules'
import { WORLD } from './sample'
import { begin, stir, wishAt, write } from '../../../src/life/write'
import { digestOf } from '../../../src/life/digest.check'

// The writer in worlds nobody made by hand: houses, benches, a stall, a pond and things to do thrown at random, and four to
// eight people. Every day written in them must hold: by what is measured here, and by the judge's rules (rules.ts).
// WIDE=1: a hundred worlds of three days.

const WIDE = !!process.env.WIDE
const WORLDS = WIDE ? 100 : 10
const DAYS = WIDE ? 3 : 1

const more: readonly Offer[] = [
  { id: 'sweep', act: 'sweep', by: ['step', 'wall'], need: 'work', gives: 0.35, secs: [20, 45], sign: { hand: 'broom' }, why: 'מטאטא', dry: true },
  { id: 'smell', act: 'smell', by: ['pots', 'flowers'], need: 'fun', gives: 0.3, secs: [15, 25], sign: { picture: 'flower' }, why: 'מריח' },
  { id: 'phone', act: 'phone-call', by: ['step', 'lamp', 'tree'], need: 'talk', gives: 0.4, secs: [20, 45], sign: { hand: 'phone' }, why: 'מדבר בטלפון', who: 'grown' },
  { id: 'wave', act: 'wave-big', by: ['lamp', 'grass'], need: 'talk', gives: 0.25, secs: [15, 20], sign: { picture: 'talk' }, why: 'מנופף' },
  { id: 'draw', act: 'write', by: ['seat', 'tree'], need: 'fun', gives: 0.6, secs: [25, 55], sign: { picture: 'chalk' }, why: 'מצייר', who: 'kid', dry: true },
  { id: 'sack', act: 'carry-sack', by: ['crates'], need: 'work', gives: 0.3, secs: [15, 25], sign: { picture: 'basket' }, why: 'לוקח שק', leaves: 'sack' },
  { id: 'knead', act: 'knead', by: ['stall', 'home'], need: 'work', gives: 0.5, secs: [20, 40], sign: { picture: 'bread' }, why: 'לש', takes: 'sack' },
  { id: 'clouds', act: 'hands-behind', by: ['tree', 'grass'], need: 'rest', gives: 0.4, secs: [25, 55], sign: { picture: 'think' }, why: 'מסתכל בעננים', dry: true },
]
const scenes: readonly Scene[] = [
  {
    id: 'bench',
    roles: [{ act: 'sit-talk' }, { act: 'listen-chin' }],
    by: ['seat'],
    apart: 0.8,
    face: 'one',
    need: 'talk',
    gives: 0.8,
    secs: [25, 60],
    sign: { picture: 'talk' },
    why: 'מדברים על הספסל',
    odds: 1,
  },
  {
    id: 'trio',
    roles: [{ act: 'talk' }, { act: 'listen' }, { act: 'laugh' }],
    by: ['square'],
    apart: 1.1,
    face: 'each',
    need: 'talk',
    gives: 0.7,
    secs: [15, 40],
    sign: { picture: 'laugh' },
    why: 'צוחקים יחד',
    odds: 1,
  },
  {
    id: 'hug',
    roles: [
      { act: 'hug-child', who: 'grown' },
      { act: 'hug-up', who: 'kid' },
    ],
    by: ['square'],
    apart: 0.4,
    face: 'each',
    need: 'talk',
    gives: 0.5,
    secs: [6, 10],
    sign: { picture: 'heart' },
    why: 'חיבוק',
    odds: 0.5,
  },
  {
    id: 'buy',
    roles: [{ act: 'give', life: 'baker' }, { act: 'receive' }],
    by: ['counter', 'stall'],
    apart: 0.9,
    face: 'each',
    need: 'food',
    gives: 0.4,
    secs: [8, 15],
    sign: { picture: 'bread' },
    why: 'קונים לחם',
    odds: 1.4,
  },
]
const rows: Rows = { ...WORLD.rows, offers: [...WORLD.rows.offers, ...more], scenes: [...WORLD.rows.scenes, ...scenes] }
/** a wish on the first day, in its own time */
const wishing: Rows = { ...rows, events: rows.events.map((e) => ({ ...e, odds: 1 })) }

const turn = ([x, z]: P, yaw: number, at: P): P => [at[0] + x * Math.cos(yaw) + z * Math.sin(yaw), at[1] - x * Math.sin(yaw) + z * Math.cos(yaw)]
/** A place at random: whatever has no room is not put down, and a site that cannot be come to is not there. */
function some(n: number, r: Rows = rows): World {
  const d = dice(n).of('world')
  const size = d.in(12, 17)
  const boxes: Box[] = []
  const pond: P[] | null = d.yes(0.6) ? Array.from({ length: 16 }, (_, k): P => [-7 + Math.cos((k / 8) * Math.PI) * 2.4, 6 + Math.sin((k / 8) * Math.PI) * 1.9]) : null
  const sites: Site[] = []
  const put = (id: string, half: P, room: number, spots: { sort: Sort; foot: P; yaw: number; many?: number; seat?: number }[], e: Dice): boolean => {
    for (let k = 0; k < 40; k++) {
      const [a, m] = [e.in(0, 6.283), e.in(0, size - 1.5)]
      const b: Box = { at: [Math.sin(a) * m, Math.cos(a) * m], half, yaw: e.in(0, 6.283) }
      const long = Math.hypot(...half) + room
      if (m + long > size - 0.5 || boxes.some((o) => Math.hypot(o.at[0] - b.at[0], o.at[1] - b.at[1]) < long + Math.hypot(...o.half)) || pond?.some((q) => fromBox(b, ...q) < room)) continue
      if (half[0]) boxes.push(b)
      for (const [j, s] of spots.entries())
        sites.push({ id: `${id}:${j}`, sort: s.sort, thing: id, foot: turn(s.foot, b.yaw, b.at), yaw: b.yaw + s.yaw, at: b.at, many: s.many ?? 1, ...(s.seat ? { seat: s.seat } : {}) })
      return true
    }
    return false
  }
  const count = d.of('people').pick([4, 5, 6, 7, 8])
  for (let k = 0; k < 4; k++) put(`house${k}`, [d.in(1.5, 2.5), 1.5], 0.6, [{ sort: 'home', foot: [0, 2], yaw: Math.PI, many: 9 }, { sort: 'step', foot: [0.9, 2.1], yaw: 0 }], d) // prettier-ignore
  for (let k = 0; k < 3; k++) put(`bench${k}`, [0.9, 0.3], 0.7, [-0.55, 0, 0.55].slice(k % 2).map((x) => ({ sort: 'seat' as const, foot: [x, 0.62] as P, yaw: 0, seat: 0.45 })), d) // prettier-ignore
  put('stall', [1.1, 0.5], 1, [{ sort: 'stall', foot: [0, 1.1], yaw: Math.PI }, { sort: 'counter', foot: [0, -1.1], yaw: 0 }], d) // prettier-ignore
  put('hives', [0.6, 0.3], 0.8, [{ sort: 'hives', foot: [0, 0.75], yaw: Math.PI }], d)
  for (const [sort, much] of [['pots', 3], ['tree', 3], ['crates', 2], ['lamp', 2], ['bed', 1], ['flowers', 2]] as const) for (let k = 0; k < much; k++) put(`${sort}${k}`, [0.25, 0.25], 0.7, [{ sort, foot: [0, 0.65], yaw: Math.PI }], d) // prettier-ignore
  for (let k = 0; k < 2; k++) put(`square${k}`, [0, 0], 1.6, [{ sort: 'square', foot: [0, 0], yaw: 0, many: 4 }], d)
  for (let k = 0; k < 3; k++) put(`grass${k}`, [0, 0], 0.7, [{ sort: 'grass', foot: [0, 0], yaw: 0 }], d)
  sites.push({ id: 'road', sort: 'road', thing: 'path', foot: [0, size - 0.6], yaw: 0, at: [0, size], many: 9 })
  if (pond) sites.push({ id: 'pond', sort: 'pond', thing: 'pond', foot: [-4.2, 6], yaw: -Math.PI / 2, at: [-4.6, 6], many: 1 })
  const land = ground({ boxes, pond, mid: [0, 0], r: size })
  const hard = (p: P) => boxes.some((b) => fromBox(b, ...p) < 0.2) || !!(pond && inRing(pond, ...p))
  const good = sites.filter(
    (s, k) => land.free(s.foot) && !hard(s.foot) && !sites.slice(0, k).some((o) => (o.thing !== s.thing || !s.seat) && Math.hypot(o.foot[0] - s.foot[0], o.foot[1] - s.foot[1]) < 0.7),
  )
  const homes = good.filter((s) => s.sort === 'home')
  if (!homes.length) return some(n + 1000, r)
  const people = Array.from({ length: count }, (_, k) => {
    const p = WORLD.people[k % 5]
    return { ...p, id: k < 5 ? p.id : `${p.id}2`, walk: d.in(0.9, 1.3), home: homes[k % homes.length].id }
  })
  return { n, mid: [0, 0], r: size, boxes, pond, sites: good, people, rows: r }
}

/** Looked at every tenth of a second, by nothing but where they are: through one another, in a box, in the water. */
function looks(w: World, s: State, late: readonly { t: number; box: Box }[] = []): string[] {
  const out = new Set<string>()
  const near = (id: string, t: number, p: P) => {
    const l = s.lists[id]
    const k = moveAt(l, t)
    return [l[k], l[k - 1]].filter((m) => m && Math.hypot(m.at[0] - p[0], m.at[1] - p[1]) < 0.8)
  }
  // (from when on all of it is still there)
  const from = Math.max(...Object.values(s.lists).map((l) => (l[0].from ? l[1].from : 0)))
  for (let t = from; t < s.until; t += 0.1) {
    const seen = w.people.filter((p) => !hiddenAt(s.lists[p.id], t)).map((p) => ({ id: p.id, p: whereAt(s.lists[p.id], t) }))
    for (const [k, a] of seen.entries()) {
      const seat = near(a.id, t, a.p).some((m) => m.seat !== undefined)
      const all = [...w.boxes, ...late.filter((b) => t > b.t + 10).map((b) => b.box)]
      if (!seat && all.some((b) => fromBox(b, ...a.p) < 0.14)) out.add(`${a.id} in a wall at ${t.toFixed(0)}`)
      if (w.pond && inRing(w.pond, ...a.p)) out.add(`${a.id} in the water at ${t.toFixed(0)}`)
      for (const b of seen.slice(k + 1)) {
        if (Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) >= 0.44) continue
        const [x, y] = [near(a.id, t, a.p), near(b.id, t, b.p)]
        if (!x.some((m) => y.some((o) => (m.scene && m.scene === o.scene && m.since === o.since) || (m.seat && o.seat && byId(w.sites, m.site)!.thing === byId(w.sites, o.site)!.thing))))
          out.add(`${a.id} through ${b.id} at ${t.toFixed(0)}`)
      }
    }
  }
  return [...out]
}
const held = (w: World, s: State, stirs: readonly Stir[] = []) => [
  ...faults(w, s, { stirs }).map((f) => `${f.rule}: ${f.who}: ${f.what}`),
  ...looks(
    w,
    s,
    stirs.filter((q) => q.kind === 'block'),
  ),
]
const worlds = Array.from({ length: WORLDS }, (_, k) => some(k + 1))
const days = worlds.map((w) => write(w, begin(w), DAYS * DAY))

/** the last day that is written: what was long before it is let go */
const LAST = (DAYS - 1) * DAY
/** The moments to try something at: by day, each world its own. */
const moment = (w: World, k = 0) => LAST + 7.5 * HOUR + dice(w.n).of(`moment ${k}`)() * 11 * HOUR
const whole = (w: World) => days[worlds.indexOf(w)]
/** That it came, that nothing before it changed, and that all holds. */
function after(w: World, was: State, what: Stir): State {
  const soon = stir(w, was, what)
  expect(soon, `world ${w.n}: ${what.kind} came to nothing`).not.toBe(was)
  expect(soon.until).toBeGreaterThan(what.t)
  const now = write(w, soon, was.until)
  expect([...changed(was, now, what.t).map((f) => f.what), ...held(w, now, [what])], `world ${w.n}, ${what.kind} at ${what.t.toFixed(1)}`).toEqual([])
  return now
}

test('every day holds: nobody through anybody, a wall or water; no hole; no spot over what it holds', () => {
  expect(worlds.flatMap((w, k) => held(w, days[k]).map((f) => `world ${w.n}: ${f}`))).toEqual([])
})
test('one call of a day and many calls, through text and back, write the same', () => {
  for (const [k, w] of worlds.slice(0, 6).entries()) {
    let s = begin(w)
    for (let h = 1; h <= DAYS * 24; h++) s = write(w, JSON.parse(JSON.stringify(s)), h === 7 ? 6.13 * HOUR : h * HOUR)
    expect(s).toEqual(days[k])
  }
})
test('what is given is not touched, and what is written already is not written again', () => {
  const w = worlds[0]
  const s = write(w, begin(w), 9 * HOUR)
  const was = JSON.stringify(s)
  write(w, s, DAY)
  stir(w, s, { kind: 'rain', t: 8 * HOUR, to: 10 * HOUR })
  expect(JSON.stringify(s)).toBe(was)
  expect(write(w, s, 8 * HOUR)).toBe(s)
})
test('at three at night everyone is asleep at home, the second night too', () => {
  for (const w of worlds.slice(0, 5)) {
    const s = write(w, begin(w), DAY + 4 * HOUR)
    for (const t of [3 * HOUR, DAY + 3 * HOUR])
      for (const p of w.people) {
        const m = s.lists[p.id][moveAt(s.lists[p.id], t)]
        expect([m.offer, m.site, hiddenAt(s.lists[p.id], t)], `world ${w.n}, ${p.id}`).toEqual(['sleep', p.home, true])
      }
  }
})
test('a day is full: six different things each, and something together', () => {
  // (the sample rows are few, and three meals come first: many worlds may have a day of five here and there. The game's own
  // rows are held to more in rows.test.ts)
  const thin: string[] = []
  for (const [k, w] of worlds.entries())
    for (const p of w.people) {
      const l = days[k].lists[p.id].filter((m) => m.from >= LAST)
      const what = new Set(l.flatMap((m) => (['sleep', 'food'].includes((byId(w.rows.offers, m.offer) ?? byId(w.rows.scenes, m.scene))?.need ?? 'sleep') ? [] : (m.offer ?? m.scene!))))
      expect(what.size, `world ${w.n}, ${p.id}: ${[...what].join()}`).toBeGreaterThanOrEqual(5)
      if (what.size < 6) thin.push(`world ${w.n}, ${p.id}: ${[...what].join()}`)
    }
  expect(thin.length, thin.join('\n')).toBeLessThanOrEqual(Math.floor(worlds.length * worlds[0].people.length * 0.02))
  for (const [k, w] of worlds.entries())
    expect(
      Object.values(days[k].lists).some((l) => l.some((m) => m.scene)),
      `world ${w.n}`,
    ).toBe(true)
})

test('stopped, they stand, answer eight seconds at most, and go on with their day', () => {
  let crossed = 0
  for (const [k, w] of worlds.entries()) {
    const was = whole(w)
    const seen = (t: number) => w.people.filter((p) => !hiddenAt(was.lists[p.id], t))
    const at = (id: string, t: number) => whereAt(was.lists[id], t)
    const walks = (id: string, t: number) => arrives(was.lists[id][moveAt(was.lists[id], t)]) > t
    // someone on their way; and one who stops right where another is about to pass
    const tries: { t: number; id: string }[] = []
    const some = moment(w, k)
    const one = seen(some).find((p) => walks(p.id, some)) ?? seen(some)[0]
    if (one) tries.push({ t: some, id: one.id })
    for (let t = LAST + 7 * HOUR; t < LAST + 20 * HOUR && tries.length < 3; t += 2)
      for (const p of seen(t).filter((q) => walks(q.id, t)))
        if (seen(t).some((q) => q !== p && walks(q.id, t) && [2, 2.5, 3, 3.5, 4].some((u) => Math.hypot(at(q.id, t + u)[0] - at(p.id, t)[0], at(q.id, t + u)[1] - at(p.id, t)[1]) < 0.3)))
          tries.push({ t, id: p.id })
    crossed += tries.length - 1
    for (const { t, id } of tries.slice(0, 2 + (k % 2))) {
      const here = at(id, t)
      const l = after(w, was, { kind: 'stop', t, who: id, secs: 20, by: [here[0] + 1, here[1] + 1] }).lists[id]
      const m = l[moveAt(l, t + 2)]
      expect(whereAt(l, t + 2)).toEqual(here)
      expect(m.yaw).toBeCloseTo(Math.PI / 4)
      expect(m.to - t).toBeGreaterThan(1)
      // (eight seconds, and then as soon as there is a way)
      expect(l[l.indexOf(m) + 1].from - t).toBeLessThan(30)
    }
  }
  expect(crossed).toBeGreaterThan(WORLDS / 4)
})
test('in the rain nobody is at what needs dry weather, and after it they come out', () => {
  let [wet, back] = [0, 0]
  for (const w of worlds) {
    const was = whole(w)
    const t = moment(w)
    const to = t + 2.4 * HOUR
    const s = after(w, was, { kind: 'rain', t, to })
    const at = (l: State['lists'][string], u: number) => l[moveAt(l, u)]
    const dry = (l: State['lists'][string], u: number) => !!byId(w.rows.offers, at(l, u).offer)?.dry && u >= arrives(at(l, u))
    for (const { id } of w.people) {
      const l = s.lists[id]
      for (let u = t + 2; u < to; u += 1) expect(dry(l, u), `world ${w.n}, ${id}, ${(u / HOUR).toFixed(2)}`).toBe(false)
      if (!dry(was.lists[id], t)) continue
      wet++
      // (in, or by a wall, while it rains)
      expect(at(l, to - 1).hides || ['step', 'wall', 'stall'].includes(byId(w.sites, at(l, to - 1).site)!.sort)).toBe(true)
      if ([10, 20, 30, 40].some((u) => !hiddenAt(l, to + u))) back++
    }
  }
  expect(wet).toBeGreaterThan(WORLDS / 4)
  expect(back / wet).toBeGreaterThan(0.6)
})
test('a box put down in a way: it is gone round', () => {
  let tried = 0
  for (const [k, w] of worlds.entries()) {
    const was = whole(w)
    // (in the middle of a way that someone is to walk; not on a doorstep, where it would shut people in)
    const on = (q: Move): Box => ({ at: within(q, (q.from + arrives(q)) / 2), half: [0.5, 0.4], yaw: 0.4 })
    const m = Object.values(was.lists).flat().find((q) => q.way && q.from > moment(w, k) && arrives(q) - q.from > 6 && w.sites.every((o) => fromBox(on(q), ...o.foot) > 0.4)) // prettier-ignore
    if (!m) continue
    tried++
    after(w, was, { kind: 'block', t: m.from + 1, box: on(m) })
  }
  expect(tried).toBeGreaterThan(WORLDS / 2)
})
test('a wish is asked for, given, and its scene comes; passed over, it closes with the day', () => {
  let scenes = 0
  for (const { n } of worlds) {
    const w = some(n, wishing)
    let s = begin(w)
    for (let h = 13; h <= 18 && !s.wish; h++) s = write(w, s, h * HOUR)
    if (!s.wish) continue
    const { who, from } = s.wish
    const far = write(w, s, DAY + HOUR)
    expect(far.wish).toBe(null)
    expect([from - 1, from, DAY - 1, DAY].map((t) => wishAt(far, t))).toEqual([null, s.wish, s.wish, null])
    expect(stir(w, s, { kind: 'give', t: s.until, who, good: 'milk' }).wish).toEqual(s.wish)
    // (every other time in the very moment it is asked, with the rain)
    const give: Stir = { kind: 'give', t: from + (n % 2) * 60, who, good: 'flour' }
    const now = after(w, write(w, s, DAY), give)
    expect(now.wish).toBe(null)
    const wet = stir(w, now, { kind: 'rain', t: give.t, to: give.t + 100 })
    expect([wet.wish, wishAt(wet, give.t)]).toEqual([null, null])
    expect(held(w, wet, [give, { kind: 'rain', t: give.t, to: give.t + 100 }])).toEqual([])
    expect(now.notes.some((q) => q.did === 'give' && q.who === who)).toBe(true)
    if (now.lists[who].some((m) => m.scene === 'share' && m.from >= give.t)) scenes++
    else expect(w.sites.filter((q) => q.sort === 'seat').length, `world ${n}: thanked, and nothing came of it`).toBeLessThan(2)
  }
  expect(scenes).toBeGreaterThan(WORLDS / 3)
})
test('one after another, whatever comes; and how far ahead it was written changes nothing', () => {
  for (const w of worlds.slice(0, WIDE ? 100 : 6)) {
    const d = dice(w.n).of('all')
    let [ahead, near] = [write(w, begin(w), DAY), begin(w)]
    const stirs: Stir[] = []
    for (let t = 6 * HOUR; t < 21 * HOUR; t += d.in(10, 150)) {
      const p = d.pick(w.people)
      const at = whereAt(ahead.lists[p.id], t)
      const what: Stir = d.pick([
        { kind: 'stop', t, who: p.id, secs: d.in(1, 8), by: [at[0], at[1] + 1] },
        { kind: 'rain', t, to: t + d.in(20, 120) },
        { kind: 'block', t, box: { at: [at[0] + d.in(-3, 3), at[1] + d.in(-3, 3)], half: [d.in(0.1, 0.5), d.in(0.1, 0.5)], yaw: d.in(0, 3) } },
      ] as const)
      // (a box on a doorstep shuts people in or out: not what is asked here)
      if (what.kind === 'block' && w.sites.some((s) => fromBox(what.box, ...s.foot) < 1)) continue
      const was = ahead
      ahead = write(w, stir(w, ahead, what), DAY)
      near = stir(w, JSON.parse(JSON.stringify(near)), what)
      stirs.push(what)
      expect(changed(was, ahead, t)).toEqual([])
    }
    expect(write(w, near, DAY)).toEqual(ahead)
    expect(held(w, ahead, stirs), `world ${w.n}`).toEqual([])
  }
})
test('taken back, and nothing came of it: the same day again', () => {
  for (const w of worlds.slice(0, 6)) {
    const was = whole(w)
    const t = moment(w)
    const own = { ...was, until: t }
    // (somebody who is not seen: nothing is changed, and what was written past `until` is not written a second time)
    const who = w.people.find((p) => hiddenAt(was.lists[p.id], t))?.id ?? 'nobody'
    const none = stir(w, own, { kind: 'stop', t, who, secs: 5, by: [0, 0] })
    expect(write(w, none, was.until)).toEqual(write(w, own, was.until))
    const now = write(w, none, was.until)
    expect([now.lists, now.notes]).toEqual([was.lists, was.notes])
  }
})
test('a wish that was given is open again when the day is taken back before it', () => {
  let tried = 0
  for (const { n } of worlds) {
    const w = some(n, wishing)
    const was = write(w, begin(w), DAY)
    const from = was.notes.find((q) => byId(w.rows.events, q.did)?.asks)?.t
    const wish = from === undefined ? null : wishAt(was, from)
    if (!from || !wish) continue
    tried++
    const given = write(w, stir(w, was, { kind: 'give', t: from + 60, who: wish.who, good: byId(w.rows.events, wish.event)!.asks!.good }), DAY)
    expect([wishAt(given, from + 30), wishAt(given, from + 61)]).toEqual([wish, null])
    const back = stir(w, given, { kind: 'rain', t: from + 30, to: from + 80 })
    expect([wishAt(back, from + 61), back.notes.some((q) => q.did === 'give')]).toEqual([wish, false])
  }
  expect(tried).toBeGreaterThan(WORLDS / 3)
})
test('what is long over is let go: a state does not grow with the days, and they are the same days', () => {
  for (const w of worlds.slice(0, WIDE ? 10 : 2)) {
    let s = begin(w)
    const long: number[] = []
    for (let d = 1; d <= 7; d++) {
      s = write(w, JSON.parse(JSON.stringify(s)), d * DAY)
      long.push(JSON.stringify(s).length)
      expect(faults(w, s), `world ${w.n}, day ${d}`).toEqual([])
    }
    expect(long[6]).toBeLessThan(long[2] * 1.4)
    for (const l of Object.values(s.lists)) expect([l[0].from <= 5 * DAY, l[0].to >= 4.5 * DAY]).toEqual([true, true])
    expect(write(w, begin(w), 7 * DAY)).toEqual(s)
    // (stopped in the morning of the last day; and before what is kept: nothing)
    const t = 6 * DAY + 8 * HOUR
    const p = w.people.find((q) => !hiddenAt(s.lists[q.id], t))
    if (p) after(w, s, { kind: 'stop', t, who: p.id, secs: 5, by: [0, 0] })
    expect(stir(w, s, { kind: 'rain', t: DAY, to: 2 * DAY })).toBe(s)
  }
})

/** Taken from the writer before there were tags; anew only when the towns or rows of this file change, never for the writer. */
const BEFORE = 2069671461
test('people without tags get the very days they had before tags were, also where the rows have them', () => {
  // (what the towns above have not: a thing that two carry, and things that are let go and looked after)
  const bench: Scene = { ...scenes[0], id: 'bench-move', roles: [{ act: 'end-back' }, { act: 'end-front' }], by: ['tree', 'lamp', 'square', 'grass'], apart: 1.4, need: 'work', haul: { what: 'bench', kg: 40, to: ['tree', 'lamp', 'square', 'grass'] } } // prettier-ignore
  const cares = (o: Offer): Offer => (o.need === 'work' ? { ...o, care: 0.4 } : o)
  const all: Rows = { ...wishing, offers: wishing.offers.map(cares), scenes: [...wishing.scenes, bench] }
  const lived = (r: Rows) =>
    digestOf(
      ...[21, 22, 23, 24, 25, 26, 27, 28].map((n) => {
        const w: World = { ...some(n, r), left: { pots0: 0.6 } }
        const s = write(w, begin(w), DAY)
        return write(w, stir(w, s, { kind: 'rain', t: 15 * HOUR, to: 16 * HOUR }), 1.5 * DAY)
      }),
    )
  expect(lived(all)).toBe(BEFORE)
  const tagged = <T extends Offer | Scene>(l: readonly T[]) => l.map((o) => ({ ...o, tags: ['garden', 'friends'] }))
  expect(lived({ ...all, offers: tagged(all.offers), scenes: tagged(all.scenes) })).toBe(BEFORE)
})
