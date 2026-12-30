import { expect, test } from 'vitest'
import { dice } from '../base/dice'
import { apart, surprise, type Engine } from '../base/engine'
import { fitAll, type Values } from '../base/rows'
import type { Thing } from '../base/thing'
import buildings from '../buildings/engine'
import { lines } from '../buildings/line'
import { KINDS, yard } from '../buildings/yard'
import furniture from '../furniture/engine'
import { room } from '../furniture/room'
import { LIVES } from '../life/lives'
import { worldOf } from '../life/of-place'
import { OFFERS } from '../life/offers'
import { WORLD } from '../life/sample'
import { SCENES } from '../life/scenes'
import nature from '../nature/engine'
import place, { apart as clear, MOST, type Item, type Place } from './engine'
import { THEMES } from './themes'
import { MEANS, suits, wealthy } from './wealth'

// Who lives there shows on what they have, and nothing else changes: what stands stands as well, and its people live as well.

const ENDS = ['poor', 'rich'] as const
const ENGINES: [engine: Engine<Thing>, whats: string[]][] = [
  [buildings, ['house']],
  [yard, ['yard']],
  [lines, ['fence']],
  [nature, ['tree', 'bush', 'flower', 'low', 'plant', 'stone', 'shore', 'pads']],
  [furniture, ['seat', 'chair', 'thing']],
  [room, ['room']],
]
const drawn = (e: Engine<Thing>, n: number) => Array.from({ length: n }, (_, k) => surprise(e, k * 97 + 3))

test('at usual a thing is what it was, the same object', () => {
  expect(MEANS[0][0]).toBe('usual')
  for (const [e, whats] of ENGINES) for (const r of drawn(e, 4)) for (const w of whats) expect(wealthy(e.id, w, r.values, 'usual', r.seed)).toBe(r.values)
  for (const k of Object.keys(KINDS)) expect(suits(k, 'usual', dice(1))).toBe(true)
})
test('what is chosen is within the rows, goes together, and is the same each time', () => {
  for (const [e, whats] of ENGINES)
    for (const r of drawn(e, 60))
      for (const w of whats)
        for (const m of ENDS) {
          const v = wealthy(e.id, w, r.values, m, r.seed)
          expect(fitAll(e.rows, v), `${e.id} ${m}`).toEqual(v)
          expect(wealthy(e.id, w, r.values, m, r.seed)).toEqual(v)
        }
})
test('a kind the place asked for stays: a house, a stall, hives, a board, what one sits on, which room', () => {
  for (const [e, w] of [
    [buildings, 'house'],
    [yard, 'yard'],
    [furniture, 'seat'],
    [furniture, 'chair'],
  ] as const)
    // prettier-ignore
    for (const r of drawn(e, 120))
      for (const m of ENDS)
        if (w === 'house' || w === 'yard' || !['urn', 'plant', 'crates', 'basket', 'trunk'].includes(r.values.kind as string))
          expect(wealthy(e.id, w, r.values, m, r.seed).kind, `${w} ${m}`).toBe(r.values.kind)
  for (const r of drawn(room, 40)) for (const m of ENDS) expect(wealthy('room', 'room', r.values, m, r.seed)).toMatchObject({ room: r.values.room, view: r.values.view, season: r.values.season })
  // (and a place is the same place: its plan, its water, how many live there)
  for (let k = 0; k < 40; k++) {
    const { values, seed } = surprise(place, k)
    for (const m of ENDS)
      for (const key of ['where', 'plan', 'houses', 'people', 'walk', 'water', 'hour', 'life', 'years', 'neglect', 'means'])
        expect(wealthy('place', 'place', values, m, seed)[key], key).toBe(values[key])
  }
})
/** How far the poor one is from the rich, over many. */
const mean = (e: Engine<Thing>, what: string, from: (k: number) => Values) => {
  const n = 80
  return Array.from({ length: n }, (_, k) => apart(e.rows, wealthy(e.id, what, from(k), 'poor', k), wealthy(e.id, what, from(k), 'rich', k))).reduce((a, b) => a + b, 0) / n
}
test('the poor and the rich are told apart by what they have', () => {
  expect(mean(buildings, 'house', (k) => surprise(buildings, k).values)).toBeGreaterThan(0.35)
  expect(mean(yard, 'yard', (k) => surprise(yard, k).values)).toBeGreaterThan(0.3)
  expect(mean(room, 'room', (k) => surprise(room, k).values)).toBeGreaterThan(0.45)
  expect(mean(lines, 'fence', (k) => surprise(lines, k, { style: 'farm' }).values)).toBeGreaterThan(0.35)
})
test('a village of a look keeps it: straw is not laid in the south, nor a stone house built of boards', () => {
  for (const [style, key, any] of [
    ['south', 'cover', ['tile']],
    ['desert', 'wall', ['clay']],
    ['logs', 'wall', ['logs']],
    ['island', 'roof', ['flat', 'dome']],
  ] as const)
    // prettier-ignore
    for (let k = 0; k < 30; k++) {
      const r = surprise(buildings, k, { style })
      if (r.values.kind !== 'house') continue
      for (const m of ENDS) expect(any, `${style} ${m}`).toContain(wealthy('buildings', 'house', r.values, m, r.seed)[key])
    }
})
test('not all of a place is alike: some of what stands about is as anybody has it', () => {
  const same = drawn(yard, 400).filter((r) => wealthy('yard', 'yard', r.values, 'rich', r.seed) === r.values).length
  expect(same).toBeGreaterThan(30)
  expect(same).toBeLessThan(90)
})

// ───────────────────────────── whole places ─────────────────────────────

const box = (i: Item, s = i.spots[0], k = s.scale ?? 1) => ({ at: s.at, yaw: s.yaw, half: [i.thing.size[0] * k, i.thing.size[2] * k] as [number, number] })
const SOFT = ['bush', 'flower', 'low', 'plant', 'pads']
const STONES = ['stone', 'shore']
/** All that stands in something else there, or lost what it had. */
function wrong(p: Place): string[] {
  const out: string[] = []
  const hard = p.items
    .filter((i) => !SOFT.includes(i.what))
    .flatMap((i, a) =>
      i.spots.flatMap((s, b) =>
        (i.thing.solids ?? []).map((q) => {
          const [k, y, c, e] = [s.scale ?? 1, s.y ?? 0, Math.cos(s.yaw), Math.sin(s.yaw)]
          const [x, z] = [q.at[0] * k, q.at[2] * k]
          const at: [number, number] = [s.at[0] + x * c + z * e, s.at[1] - x * e + z * c]
          return { at, yaw: s.yaw, half: [q.half[0] * k, q.half[2] * k] as [number, number], id: `${a}.${b}`, i, low: y + (q.at[1] - q.half[1]) * k, high: y + (q.at[1] + q.half[1]) * k }
        }),
      ),
    )
  for (const [k, a] of hard.entries())
    for (const b of hard.slice(k + 1))
      if (a.id !== b.id && !(STONES.includes(a.i.what) && STONES.includes(b.i.what)) && a.low < b.high - 0.04 && b.low < a.high - 0.04 && !clear(a, b, -0.04))
        out.push(`${a.i.what} ${a.i.recipe.values.kind} in ${b.i.what} ${b.i.recipe.values.kind}`)
  const big = p.items.filter((i) => i.what === 'house' || (i.what === 'yard' && i.recipe.values.kind !== 'arch'))
  for (const [k, a] of big.entries()) for (const b of big.slice(k + 1)) if (!clear(box(a), box(b), -0.15)) out.push(`${a.recipe.values.kind} in ${b.recipe.values.kind}`)
  for (const w of p.people) if (!w.rest) for (const h of big) if (h.what === 'house' && !clear(box(h), { at: w.at, yaw: 0, half: [0.05, 0.05] }, 0)) out.push(`someone in a ${h.recipe.values.kind}`)
  if (p.tris > MOST * 1.15) out.push(`${p.tris} triangles`)
  // (one goes into what one lives in)
  for (const h of big)
    if (h.what === 'house' && ['house', 'shop', 'row', 'cafe'].includes(h.recipe.values.kind as string) && !h.thing.marks?.some((m) => m.kind === 'door'))
      out.push(`a ${h.recipe.values.kind} with no door`)
  const kinds = p.items.filter((i) => i.what === 'yard' && !(p.mended ?? []).length).map((i) => i.recipe.values.kind)
  if (new Set(kinds).size !== kinds.length) out.push(`two of a kind: ${kinds.join(' ')}`)
  return out
}
/** Places a kind of place and a purse; `WIDE=8` for more. */
const EACH = Number(process.env.WIDE ?? 2)
for (const means of ENDS)
  test(
    `${means}: every kind of place stands well`,
    () => {
      const bad: string[] = []
      let most = 0
      for (const t of THEMES)
        for (let k = 1; k <= EACH; k++) {
          const r = surprise(place, k * 71, { style: t.id })
          const p = place.make({ ...r.values, means }, r.seed)
          bad.push(...wrong(p).map((q) => `${t.id} ${k * 71}: ${q}`))
          most = Math.max(most, p.tris)
        }
      if (process.env.WIDE) console.log(`${means}: ${EACH * THEMES.length} places, the most ${most} triangles`)
      expect(bad).toEqual([])
    },
    20_000 + EACH * 30_000,
  )
for (const means of ENDS)
  test(`${means}: twelve towns are places to live in`, () => {
    const rows = { ...WORLD.rows, offers: OFFERS, scenes: SCENES, lives: LIVES }
    const bad: string[] = []
    for (let k = 0; k < 12; k++) {
      const r = surprise(place, 11 + k * 37, { style: 'town' })
      const p = place.make({ ...r.values, means, life: true }, r.seed)
      const w = worldOf(k, p, rows, WORLD.people)
      if (!w.world) bad.push(`${k}: ${w.why}`)
      else if (w.world.sites.length < 15) bad.push(`${k}: ${w.world.sites.length} spots`)
      bad.push(...wrong(p).map((q) => `${k}: ${q}`))
    }
    expect(bad).toEqual([])
  }, 90_000)
