import type { BufferGeometry } from 'three'
import type { V3 } from '../../../src/lib/sculpt'
import { dice, type Dice } from '../base/dice'
import { surprise, type Engine, type Recipe } from '../base/engine'
import type { Row, Style, Values } from '../base/rows'
import { thingTris, type Mark, type Thing } from '../base/thing'
import buildings from '../buildings/engine'
import { lines } from '../buildings/line'
import { yard } from '../buildings/yard'
import furniture from '../furniture/engine'
import { clothsOf } from '../furniture/cloths'
import { ROOMS } from '../furniture/groups'
import { ajarRoom } from '../furniture/doors'
import { furnish, room } from '../furniture/room'
import { LIVED, THINGS, YARD } from '../life/sites'
import { ACTS } from '../motion/acts'
import type { What } from '../motion/pair'
import nature from '../nature/engine'
import { keep, type Kept } from './keep'
import { THEMES, themeOf, type Doing, type Theme } from './themes'
import { MEANS, suits, wealthy } from './wealth'

// A whole place out of one number: houses round a yard, what grows about them, paths, a pond, what stands outside, and
// people with something to do. All of it is made by the other engines; here is only where each stands and what goes with
// what. The plan is plain data (tested); stage.ts draws it.

export type Spot = { at: [number, number]; y?: number; yaw: number; scale?: number }
export type Item = { what: string; recipe: Recipe; thing: Thing; spots: Spot[]; /** a room's one door that someone opens, made apart (../furniture/doors.ts) */ door?: Thing }
export type Someone = Spot & {
  seed: number
  dress: string
  /** what they do; `rest` over a mark: they sit or lie there, `seat` high */
  act: string | null
  rest?: 'chair' | 'lie'
  seat?: number
  /** they go round these places */
  way?: [number, number][]
  kid?: boolean
  /** the door or drawer they open, by its handle's mark, and what it is a door of (../../people/engine/hands.ts `Opening`) */
  opens?: { handle: Mark; of: string; way?: number }
  /** who they stand with */
  with?: number
  /** what the two of them do together: all along (hand in hand, a dance), or now and then between their words */
  pair?: { with: number; what: What }
}
export type Ground = {
  /** how far it goes, round which place */
  r: number
  mid: [number, number]
  a: string
  b: string
  path: string
  /** paths: a line, how wide */
  paths: { line: [number, number][]; wide: number; kind: string }[]
  /** dug earth: middle, half sides, turn */
  beds: { at: [number, number]; half: [number, number]; yaw: number }[]
  water: { at: [number, number]; r: [number, number]; yaw: number; bends: [number, number, number] } | null
  /** a paved middle */
  square: number
  /** 0 to 1: how long nobody mowed or weeded (cover.ts); keep.ts says it */
  wild?: number
}
export type Place = {
  theme: Theme
  hour: string
  items: Item[]
  people: Someone[]
  ground: Ground | null
  tris: number
  /** what was added or moved so that people can live here (`life`) */
  mended?: string[]
  /** how it is kept, what it was made as before that (as new, its fittings on), and what has grown over it (keep.ts) */
  kept?: Kept
  fresh?: Item[]
  grown?: Item[]
  /** a room's woven rugs, drawn as people's cloths are */ woven?: BufferGeometry | null
}

/** How far a pond's edge is that way, against an even one (1). */
export const edgeOf = (a: number, b: readonly number[]) => 1 + 0.1 * Math.sin(2 * a + b[0]) + 0.07 * Math.sin(3 * a + b[1]) + 0.035 * Math.sin(5 * a + b[2])

const PLANS: [string, string][] = [
  ['yard', 'סביב חצר'],
  ['lane', 'לאורך שביל'],
  ['court', 'משלושה צדדים'],
  ['row', 'בשורה'],
]
const WHERE = [...THEMES.map((t): [string, string] => [t.id, t.label]), ['inside', 'בתוך הבית']] as [string, string][]
const out = (v: Values) => v.where !== 'inside'
export const ROWS: readonly Row[] = [
  { kind: 'choice', key: 'where', label: 'איזה מקום', group: 'המקום', options: WHERE, usual: 'farm' },
  { kind: 'choice', key: 'room', label: 'איזה חדר', group: 'המקום', options: [['any', 'הפתעה'], ...ROOMS.map((r): [string, string] => [r.id, r.label])], usual: 'any', when: (v) => !out(v) }, // prettier-ignore
  { kind: 'choice', key: 'hour', label: 'שעה', group: 'המקום', options: [['day', 'יום'], ['morning', 'בוקר'], ['dusk', 'ערב']], usual: 'day' }, // prettier-ignore
  { kind: 'choice', key: 'plan', label: 'איך זה מסודר', group: 'המקום', options: PLANS, usual: 'yard', when: (v) => out(v) && (v.houses as number) > 1 },
  { kind: 'range', key: 'houses', label: 'כמה בתים', group: 'המקום', min: 1, max: 5, step: 1, usual: 3, as: 'n', when: out },
  { kind: 'range', key: 'people', label: 'כמה אנשים', group: 'אנשים', min: 0, max: 7, step: 1, usual: 4, as: 'n' },
  { kind: 'toggle', key: 'walk', label: 'חלקם מטיילים', group: 'אנשים', usual: true, odds: 0.8, when: (v) => out(v) && (v.people as number) > 0 },
  { kind: 'range', key: 'trees', label: 'עצים ושיחים', group: 'טבע', min: 0, max: 1, usual: 0.6, as: '%', when: out },
  { kind: 'range', key: 'flowers', label: 'פרחים ועשב', group: 'טבע', min: 0, max: 1, usual: 0.6, as: '%', when: out },
  { kind: 'toggle', key: 'water', label: 'מים', group: 'טבע', usual: false, odds: 0.35, when: out },
  { kind: 'toggle', key: 'beds', label: 'ערוגות', group: 'טבע', usual: false, odds: 0.3, when: out },
  { kind: 'toggle', key: 'fence', label: 'גדר', group: 'מסביב', usual: true, odds: 0.75, when: out },
  { kind: 'toggle', key: 'square', label: 'רחבה מרוצפת', group: 'מסביב', usual: false, odds: 0.3, when: out },
  { kind: 'range', key: 'yard', label: 'דברים בחצר', group: 'מסביב', min: 0, max: 7, step: 1, usual: 4, as: 'n', when: out },
  { kind: 'range', key: 'seats', label: 'מקומות לשבת', group: 'מסביב', min: 0, max: 4, step: 1, usual: 2, as: 'n', when: out },
  { kind: 'range', key: 'years', label: 'שנים', group: 'מצב המקום', min: 0, max: 1, usual: 0, as: '%', still: true },
  { kind: 'range', key: 'neglect', label: 'הזנחה', group: 'מצב המקום', min: 0, max: 1, usual: 0, as: '%', still: true },
  { kind: 'choice', key: 'means', label: 'מי גר פה', group: 'מצב המקום', options: MEANS.map(([a, b]): [string, string] => [a, b]), usual: 'usual', still: true },
  // (never by the dice: it adds to a place, and what is there without it is made as ever)
  { kind: 'toggle', key: 'life', label: 'שכנים גרים בו', group: 'אנשים', usual: false, still: true, when: out },
]
export const STYLES: readonly Style[] = [
  ...THEMES.map((t): Style => ({
    id: t.id,
    label: t.label,
    set: {
      plan: { any: t.id === 'town' ? ['yard', 'court', 'court', 'row'] : ['yard', 'yard', 'lane', 'court', 'row'] },
      ...(t.set as Style['set']),
      where: t.id,
      seats: { any: [1, 2, 2, 3] },
      yard: (t.set.yard ?? { any: [2, 3, 4, 4, 5] }) as Style['set'][string],
      hour: (t.set.hour ?? { any: ['day', 'day', 'morning', 'dusk'] }) as Style['set'][string],
    },
  })),
  { id: 'inside', label: 'בתוך הבית', weight: 1.6, set: { where: 'inside', room: 'any', people: { from: 1, to: 3 }, hour: { any: ['day', 'dusk'] } } },
]

type Disc = { x: number; z: number; r: number }
const turned = (x: number, z: number, yaw: number): [number, number] => [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)]
/** A place of the thing, where it stands. */
export const markAt = (s: Spot, m: Mark): V3 => {
  const [x, z] = turned(m.at[0] * (s.scale ?? 1), m.at[2] * (s.scale ?? 1), s.yaw)
  return [s.at[0] + x, (s.y ?? 0) + m.at[1] * (s.scale ?? 1), s.at[1] + z]
}

/** How far a thing goes from its middle. */
const reach = (i: Item, s: Spot) => Math.hypot(i.thing.size[0], i.thing.size[2]) * 1.1 * (s.scale ?? 1)
/** What is made, one thing after another (whoever draws it may rest between two). */
class Yard {
  readonly items: Item[] = []
  readonly people: Someone[] = []
  readonly full: Disc[] = []
  readonly paths: Ground['paths'] = []
  /** of the shore: where something stands already */
  readonly wet: Disc[] = []
  /** kinds of yard things there already: two of one kind only where it is meant */
  readonly had = new Set<string>()
  tris = 0
  constructor(
    readonly d: Dice,
    readonly theme: Theme,
    /** how well off who lives there is (wealth.ts) */
    readonly means = 'usual',
  ) {}
  free(x: number, z: number, r: number, path = 0): boolean {
    for (const f of this.full) if (Math.hypot(f.x - x, f.z - z) < f.r + r) return false
    if (path) for (const p of this.paths) for (let k = 1; k < p.line.length; k++) if (off(x, z, p.line[k - 1], p.line[k]) < p.wide / 2 + path) return false
    return true
  }
  take(x: number, z: number, r: number) {
    this.full.push({ x, z, r })
  }
  /** A box on the ground as a few discs. */
  box(at: [number, number], half: [number, number], yaw: number, more = 0.25) {
    const [a, b] = half
    const r = Math.min(a, b)
    const n = Math.max(1, Math.round((Math.max(a, b) / r - 1) * 1.4) + 1)
    for (let k = 0; k < n; k++) {
      const t = n > 1 ? (k / (n - 1)) * 2 - 1 : 0
      const [x, z] = turned(a > b ? t * (a - r) : 0, a > b ? 0 : t * (b - r), yaw)
      this.take(at[0] + x, at[1] + z, r * (n > 1 ? 1.12 : 1) + more)
    }
  }
  make(what: string, e: Engine<Thing>, seed: number, style: string, set: Values = {}): Item {
    const r = surprise(e, seed, { style })
    const values = Object.keys(set).length ? e.settle!({ ...r.values, ...set }) : r.values
    const own = this.means === 'usual' ? values : wealthy(e.id, what, values, this.means, r.seed)
    return { what, recipe: { ...r, values: own }, thing: e.make(own, r.seed), spots: [] }
  }
  /** Something that stands outside, of a kind not there yet (`only`: one of these), in the colours of the houses. */
  outside(d: Dice, colours: unknown, only?: string[]): Item | null {
    for (let k = 0; k < 8; k++) {
      const q = d.of(k)
      const r = surprise(yard, q() * 1e9, { style: q.pick(this.theme.yard) })
      const kind = only ? q.pick(only) : (r.values.kind as string)
      if (this.had.has(kind) || (this.means !== 'usual' && !suits(kind, this.means, q.of('means')))) continue
      this.had.add(kind)
      return this.make('yard', yard, r.seed, r.style!, { kind, ...(typeof colours === 'string' && colours !== 'own' ? { palette: colours } : {}) })
    }
    return null
  }
  add(i: Item, s: Spot) {
    if (!i.spots.length) this.items.push(i)
    i.spots.push(s)
    this.tris += thingTris(i.thing)
  }
  /** Is it in something hard that stands there already (a trunk in a wall, a chair in a crate). */
  hits(i: Item, s: Spot): boolean {
    const own = hard(i, s)
    return (
      own.length > 0 &&
      this.items.some(
        (o) => !(STONES.has(o.what) && STONES.has(i.what)) && o.spots.some((q) => Math.hypot(q.at[0] - s.at[0], q.at[1] - s.at[1]) < reach(o, q) + reach(i, s) && through(own, hard(o, q))),
      )
    )
  }
}
/** From a place to a stretch of a line. */
function off(x: number, z: number, a: [number, number], b: [number, number]) {
  const [ex, ez] = [b[0] - a[0], b[1] - a[1]]
  const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1)))
  return Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t)
}
type Box = { at: [number, number]; half: [number, number]; yaw: number }
/** Whether two boxes on the ground stand clear of each other (some side of one has all of the other beyond it). */
export function apart(p: Box, q: Box, gap = -0.1): boolean {
  const sides = [p, q].map((b) => ({ x: [Math.cos(b.yaw), -Math.sin(b.yaw)], z: [Math.sin(b.yaw), Math.cos(b.yaw)], half: b.half }))
  const [dx, dz] = [p.at[0] - q.at[0], p.at[1] - q.at[1]]
  return sides.some((b) =>
    [b.x, b.z].some((w) => {
      const reach = sides.reduce((s, o) => s + Math.abs(o.x[0] * w[0] + o.x[1] * w[1]) * o.half[0] + Math.abs(o.z[0] * w[0] + o.z[1] * w[1]) * o.half[1], 0)
      return Math.abs(dx * w[0] + dz * w[1]) > reach + gap
    }),
  )
}
type Hard = Box & { from: number; to: number }
/** Of nature: it stands in anything, and lies on its like. */
const SOFT = new Set(['bush', 'flower', 'low', 'plant', 'pads'])
const STONES = new Set(['stone', 'shore'])
/** What is hard of a thing where it stands: how high it begins and ends too. */
function hard(i: Item, s: Spot): Hard[] {
  const k = s.scale ?? 1
  if (SOFT.has(i.what)) return []
  return (i.thing.solids ?? []).map((q) => {
    const [x, z] = turned(q.at[0] * k, q.at[2] * k, s.yaw)
    return { at: [s.at[0] + x, s.at[1] + z], half: [q.half[0] * k, q.half[2] * k], yaw: s.yaw, from: (s.y ?? 0) + (q.at[1] - q.half[1]) * k, to: (s.y ?? 0) + (q.at[1] + q.half[1]) * k }
  })
}
/** Whether something hard of the one is in something hard of the other. */
const through = (a: Hard[], b: Hard[]) => a.some((p) => b.some((q) => p.from < q.to - 0.03 && q.from < p.to - 0.03 && !apart(p, q, -0.03)))
/** the most triangles things may come to, without the people */
export const MOST = 230000

type Laid = { stand: Spot[]; /** the way they stand along, if there is one */ main?: [number, number][] }
const boxOf = (i: Item, s: Spot): Box => ({ at: s.at, yaw: s.yaw, half: [i.thing.size[0], i.thing.size[2]] })
const clear = (homes: Item[], stand: Spot[], gap = 0.5) => stand.every((p, k) => stand.slice(k + 1).every((q, j) => apart(boxOf(homes[k], p), boxOf(homes[k + 1 + j], q), gap)))
/** How houses stand together. The yard's middle, or a place on the way, is 0, 0; whoever looks is at +z. */
const PLAN: Record<string, (homes: Item[], h: Dice) => Laid> = {
  /** the main one at the back, the others on an arc beside it, all looking at the yard */
  yard(homes, h) {
    const wide = homes.map((i) => i.thing.size[0] + 0.9)
    // left and right in turn, from the middle outwards
    const order = homes.map((_, k) => (k % 2 ? 1 : -1) * Math.ceil(k / 2))
    let R = 5.6 + homes.length * 0.6
    const angles: number[] = []
    for (let round = 0; round < 40; round++) {
      angles.length = 0
      let [l, r] = [0, 0]
      for (const [k, w] of wide.entries()) {
        const a = Math.asin(Math.min(0.99, w / (R + homes[k].thing.size[2])))
        if (k === 0) [l, r] = [-a, a]
        else if (order[k] < 0) {
          angles[k] = l - a
          l -= 2 * a
        } else {
          angles[k] = r + a
          r += 2 * a
        }
        if (k === 0) angles[k] = 0
      }
      if (r - l < 3.5) break
      R *= 1.07
    }
    const turn0 = angles.length > 1 ? -(Math.max(...angles) + Math.min(...angles)) / 2 : h.in(-0.25, 0.25)
    const loose = homes.map(() => [h.in(0, 0.9), h.in(-0.05, 0.05)])
    let stand: Spot[] = []
    for (let round = 0; round < 12; round++) {
      stand = homes.map((i, k) => {
        const a = angles[k] + turn0 * 0.7
        const far = R + i.thing.size[2] + loose[k][0]
        const at: [number, number] = [Math.sin(a) * far, -Math.cos(a) * far]
        return { at, yaw: Math.atan2(-at[0], -at[1]) * 0.92 + loose[k][1] }
      })
      if (clear(homes, stand)) break
      R *= 1.06
    }
    return { stand }
  },
  /** on both sides of a winding way that comes from the front and goes on behind them */
  lane(homes, h) {
    const side0 = h.yes() ? 1 : -1
    const bend = h.in(1.1, 2) * (h.yes() ? 1 : -1)
    const phase = h.in(-0.6, 0.6)
    const stand: Spot[] = []
    // (each side goes back from where its last house ended)
    const back = [2.5 + h.in(0, 1), -1.5]
    const wave = (z: number) => bend * Math.sin(z * 0.24 + phase) - bend * Math.sin(phase)
    for (const [k, i] of homes.entries()) {
      const s = k % 2 ? 1 : 0
      const side = s ? -side0 : side0
      // turned to the way, and a little to whoever comes along it
      const yaw = -side * h.in(0.75, 1.1)
      const [a, b] = [i.thing.size[0], i.thing.size[2]]
      const long = Math.abs(Math.sin(yaw)) * a + Math.abs(Math.cos(yaw)) * b
      const deep = Math.abs(Math.cos(yaw)) * a + Math.abs(Math.sin(yaw)) * b
      let z = back[s] - long
      for (let tries = 0; tries < 30; tries++, z -= 0.6) {
        const near = Math.max(...[-1, -0.5, 0, 0.5, 1].map((e) => side * wave(z + e * long)))
        stand[k] = { at: [side * (near + deep + 1.7 + h.of(k)() * 0.8), z], yaw }
        if (clear(homes.slice(0, k + 1), stand)) break
      }
      back[s] = z - long - 0.8
    }
    const end = Math.min(...stand.map((q) => q.at[1]))
    const main = Array.from({ length: 17 }, (_, k): [number, number] => {
      const z = 7.5 + ((end - 1.5 - 7.5) * k) / 16
      return [wave(z), z]
    })
    return { stand, main }
  },
  /** one behind and the others at the two sides, square to each other */
  court(homes, h) {
    const [first, ...rest] = homes
    let R = 4.6
    let stand: Spot[] = []
    for (let round = 0; round < 40; round++) {
      stand = [{ at: [0, -R - first.thing.size[2]], yaw: h.of('turn').in(-0.04, 0.04) }]
      const next = [0, 1].map((e) => -R + 0.9 + 0.18 * (rest[e]?.thing.size[2] ?? 0))
      for (const [k, i] of rest.entries()) {
        const s = k % 2
        const side = s ? 1 : -1
        const z = next[s] + i.thing.size[0]
        next[s] = z + i.thing.size[0] + 1
        stand.push({ at: [side * (R + i.thing.size[2] + 0.4), z], yaw: -side * (Math.PI / 2 - 0.16) })
      }
      if (clear(homes, stand)) return { stand }
      R *= 1.05
      if (R > 11) break
    }
    return PLAN.yard(homes, h)
  },
  /** side by side behind a way that goes past them */
  row(homes, h) {
    const order = homes.map((_, k) => (k % 2 ? 1 : -1) * Math.ceil(k / 2)).map((o, k) => [o, k])
    order.sort((a, b) => a[0] - b[0])
    const stand: Spot[] = []
    const all = homes.reduce((s, i) => s + i.thing.size[0] * 2 + 1.1, 0)
    let x = -all / 2
    const curve = h.in(0.012, 0.03)
    for (const [, k] of order) {
      const a = homes[k].thing.size[0] + 0.55
      const at = x + a
      stand[k] = { at: [at, -2.3 - homes[k].thing.size[2] - h.of(k).in(0, 0.8) + at * at * curve], yaw: -at * curve * 1.6 }
      x += a * 2
    }
    for (let round = 0; round < 20 && !clear(homes, stand, 0.2); round++) for (const q of stand) q.at[0] *= 1.05
    const far = all / 2 + 1
    return { stand, main: Array.from({ length: 17 }, (_, k): [number, number] => [-far + (far * k) / 8, (-far + (far * k) / 8) ** 2 * curve * 0.9]) }
  },
}
/** A small circle that has all of these places in it. */
function around(points: [number, number][]): [[number, number], number] {
  const m: [number, number] = [0, 0]
  let step = 0.5
  // (towards the farthest, less and less)
  for (let k = 0; k < 200; k++, step *= 0.965) {
    let [best, far] = [points[0], -1]
    for (const p of points) if (Math.hypot(p[0] - m[0], p[1] - m[1]) > far) [best, far] = [p, Math.hypot(p[0] - m[0], p[1] - m[1])]
    m[0] += (best[0] - m[0]) * step * 0.3
    m[1] += (best[1] - m[1]) * step * 0.3
  }
  return [m, Math.max(...points.map((p) => Math.hypot(p[0] - m[0], p[1] - m[1])))]
}

export function* raise(v: Values, seed: number): Generator<Item, Place> {
  const fresh = yield* made(v, seed)
  const all = { years: (v.years as number) || 0, left: (v.neglect as number) || 0 }
  return yield* keep(fresh, { all }, seed)
}
/** The place as new. */
function* made(asked: Values, seed: number): Generator<Item, Place> {
  const v = (asked.means ?? 'usual') === 'usual' ? asked : wealthy('place', 'place', asked, asked.means as string, seed)
  const d = dice(seed)
  if (v.where === 'inside') return yield* inside(v, d)
  const t = themeOf(v.where)
  const y = new Yard(d, t, (v.means as string) ?? 'usual')
  const n = v.houses as number
  const mended: string[] = []

  // ── the houses, the biggest first ──
  const h = d.of('houses')
  const homes: Item[] = []
  const style = h.pick(t.houses)
  for (let k = 0; k < n; k++) {
    // (most of one village are of one look, and no two next to each other are the same kind twice)
    const kind = t.kinds && (k === 0 ? t.kinds[0] : h.pick(t.kinds.slice(1)))
    // (a guest: a cafe in the square, a school in the village)
    const guest = k === 1 && t.guest && h.of('guest').yes(0.55) ? h.of('guest').of('which').pick(t.guest) : null
    const own = h.yes(0.75) ? style : h.pick(t.houses)
    let i = y.make('house', buildings, h.of(k)() * 1e9, guest ?? (k === 0 && t.first ? t.first : own), kind && !guest ? { kind } : {})
    // (people who live here need a house one lives in)
    if (v.life && k === n - 1 && ![...homes, i].some((o) => LIVED.has(o.recipe.values.kind as string))) {
      i = y.make('house', buildings, h.of(k)() * 1e9, own, { kind: 'house' })
      mended.push('a house instead of what nobody lives in')
    }
    homes.push(i)
    yield i
  }
  homes.sort((a, b) => b.thing.size[1] * b.thing.size[0] - a.thing.size[1] * a.thing.size[0])
  const plan = n > 1 ? (v.plan as string) : 'yard'
  const { stand, main } = PLAN[plan]?.(homes, h) ?? PLAN.yard(homes, h)
  for (const [k, i] of homes.entries()) {
    y.add(i, stand[k])
    y.box(stand[k].at, [i.thing.size[0], i.thing.size[2]], stand[k].yaw, 0.35)
  }
  // the land: the smallest round piece that has them all and the yard before them
  const corners = homes.flatMap((i, k) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]): [number, number] => {
      const [x, z] = turned(a * i.thing.size[0], b * i.thing.size[2], stand[k].yaw)
      return [stand[k].at[0] + x, stand[k].at[1] + z]
    }),
  )
  const front = Math.max(4.2, Math.min(7, Math.max(...corners.map((c) => Math.abs(c[0]))) * 0.55))
  const [mid, round] = around([...corners, [0, front], [-3.5, front * 0.7], [3.5, front * 0.7], ...(main ?? [])])
  const edge = Math.max(7, round + 0.9)
  const land = (x: number, z: number, in_ = 0) => Math.hypot(x - mid[0], z - mid[1]) < edge - in_
  /** how big the yard is: things of it stand up to here from its middle, where it is free */
  const R = Math.min(edge * 0.8, main ? edge * 0.7 : Math.min(...stand.map((q, k) => Math.hypot(...q.at) - homes[k].thing.size[2])))
  // (nothing tall before a house's front)
  const before = (x: number, z: number, wide = 0.4) =>
    homes.some((i, k) => {
      const [dx, dz] = [x - stand[k].at[0], z - stand[k].at[1]]
      const [u, v2] = [dx * Math.cos(stand[k].yaw) - dz * Math.sin(stand[k].yaw), dx * Math.sin(stand[k].yaw) + dz * Math.cos(stand[k].yaw)]
      return v2 > 0 && Math.abs(u) < i.thing.size[0] + wide
    })

  // ── paths: from the yard's middle to every door, and out of the place in front ──
  const p = d.of('paths')
  const kind = p.pick(t.paths)
  const width = p.in(1.1, 1.6)
  const bent = (a: [number, number], b: [number, number], k: number): [number, number][] => {
    const m: [number, number] = [(a[0] + b[0]) / 2 + (b[1] - a[1]) * k, (a[1] + b[1]) / 2 - (b[0] - a[0]) * k]
    return Array.from({ length: 9 }, (_, i) => {
      const u = i / 8
      return [0, 1].map((c) => a[c] * (1 - u) ** 2 + 2 * m[c] * u * (1 - u) + b[c] * u * u) as [number, number]
    })
  }
  // (what stands in the very middle: a fountain, a well, a fire with logs round it)
  const c = d.of('heart')
  const colours = homes[0].recipe.values.palette
  const thing = !main && t.heart && (v.yard as number) > 0 && R > 3.6 && c.yes(t.hearts ?? 0.45) ? y.outside(c.of('what'), colours, t.heart) : null
  const heart = thing && homes.every((o, k) => apart({ at: [0, 0], yaw: 0, half: [thing.thing.size[0] + 0.6, thing.thing.size[2] + 0.6] }, boxOf(o, stand[k]), 0)) ? thing : null
  let core = 0
  if (heart) {
    yield heart
    core = Math.max(heart.thing.size[0], heart.thing.size[2])
    y.add(heart, { at: [0, 0], yaw: heart.thing.size[2] > heart.thing.size[0] * 1.3 ? c.in(0.5, 1.1) : c.in(-0.35, 0.35) })
    y.take(0, 0, core + 0.1)
  }
  const square = v.square || core ? Math.max(v.square && t.id === 'town' && !main ? R * 0.74 : p.in(2, 2.8), core ? core + p.in(0.7, 1.1) : 0) : 0
  if (main) y.paths.push({ line: main, wide: width * 1.2, kind })

  // ── water: a pond before the houses to one side ──
  /** (where people live, neither the pond nor its stones are at a door) */
  const atDoor = (x: number, z: number, r: number) => !!v.life && doorsOf(homes).some((q) => Math.hypot(q[0] - x, q[2] - z) < r)
  let water: Ground['water'] = null
  if (v.water) {
    const w = d.of('water')
    const r: [number, number] = [w.in(2.2, 3.4), w.in(1.6, 2.4)]
    for (let k = 0; k < 60 && !water; k++) {
      const at: [number, number] = [mid[0] + w.in(-0.8, 0.8) * edge, mid[1] + w.in(-0.1, 0.8) * edge]
      const less = k > 40 ? 0.75 : 1
      const big = r[0] * less
      if (at[1] < -1 || Math.hypot(...at) < big + square + 1.2 || !land(at[0], at[1], big + 0.7) || !y.free(at[0], at[1], big * 0.95 + 0.3, big * 0.9) || atDoor(at[0], at[1], big * 1.15 + 1.5))
        continue
      water = { at, r: [big, r[1] * less], yaw: w.in(-0.5, 0.5), bends: [w.in(0, 6.28), w.in(0, 6.28), w.in(0, 6.28)] }
      y.box(at, water.r, water.yaw, 0.3)
    }
  }
  /** the nearest place of the way, or the yard's middle */
  const from = (to: [number, number]): [number, number] => (main ? main.reduce((a, b) => (Math.hypot(b[0] - to[0], b[1] - to[1]) < Math.hypot(a[0] - to[0], a[1] - to[1]) ? b : a)) : [0, 0])
  for (const i of homes) {
    const door = i.thing.marks?.find((m) => m.kind === 'door' && m.at[1] < 0.6)
    const to = door ? markAt(i.spots[0], door) : null
    if (to) y.paths.push({ line: bent(from([to[0], to[2]]), [to[0], to[2]], p.in(-0.14, 0.14) * (main ? 0.5 : 1)), wide: width * (main ? 0.85 : 1), kind })
  }
  if (!main) {
    const away = water && water.at[1] > 0 ? -Math.sign(water.at[0]) * p.in(0.1, 0.45) : p.in(-0.4, 0.4)
    const out2 = mid[1] + Math.sqrt(Math.max(1, edge * edge - (Math.sin(away) * edge * 0.7 - mid[0]) ** 2)) + 0.6
    y.paths.push({ line: bent([0, 0], [Math.sin(away) * edge * 0.7, out2], p.in(-0.15, 0.15)), wide: width * 1.15, kind })
  }

  // ── beds of earth with what grows in them ──
  const beds: Ground['beds'] = []
  if (v.beds) {
    const b = d.of('beds')
    const plants = [0, 1, 2].map((k) => y.make('plant', nature, b.of(k)() * 1e9, b.of(k).pick([...t.flowers, ...t.flowers, 'sunflowers', 'wheat', 'lavender-bush'])))
    for (const q of plants) yield q
    let made = 0
    for (let k = 0; k < 40 && made < 3; k++) {
      const half: [number, number] = [b.in(1.1, 1.7), b.in(0.45, 0.7)]
      const [a, r] = [b.in(-2.3, 2.3), b.in(2.9, R * 0.95)]
      const at: [number, number] = [Math.sin(a) * r, Math.cos(a) * r]
      const yaw = b.pick([0, 0, Math.PI / 2, 0.5, -0.5])
      const far = Math.hypot(...half)
      // (a town's paved square is no garden)
      if (square > 3 && r < square + far * 0.7) continue
      if (!y.free(at[0], at[1], far + 0.25, far * 0.8) || !land(at[0], at[1], far + 0.8)) continue
      beds.push({ at, half, yaw })
      y.box(at, half, yaw, 0.2)
      const q = plants[made++ % plants.length]
      const step = Math.max(0.34, Math.max(q.thing.size[0], q.thing.size[2]) * 1.5)
      const [nx, nz] = [Math.max(1, Math.floor((half[0] * 2) / step)), Math.max(1, Math.floor((half[1] * 2) / step))]
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          const [x, z] = turned(((i + 0.5) / nx - 0.5) * half[0] * 1.8 + b.in(-0.05, 0.05), ((j + 0.5) / nz - 0.5) * half[1] * 1.7, yaw)
          if (thingTris(q.thing) * q.spots.length < 9000) y.add(q, { at: [at[0] + x, at[1] + z], y: 0.05, yaw: b.in(0, 6.28), scale: b.in(0.8, 1.05) })
        }
    }
  }

  // ── what stands outside: a well, a cart, a swing, a stall… each where such a thing stands ──
  const seats: { i: Item; spot: Spot; marks: Mark[] }[] = []
  /** (a seat of a chair's height: not a tree house's, not a cushion on the ground) */
  const sat = (i: Item, spot: Spot) => {
    const marks = i.thing.marks?.filter((m) => m.kind === 'sit' && m.at[1] > 0.25 && m.at[1] < 0.75) ?? []
    if (marks.length) seats.push({ i, spot, marks })
  }
  if (heart) sat(heart, heart.spots[0])
  const o = d.of('outside')
  // (as many on a big land as on a small one)
  const about = Math.round((v.yard as number) * Math.min(1.8, Math.max(1, (edge * edge) / 150)))
  for (let k = 0; k < about; k++) {
    const q = o.of(k)
    const i = y.outside(q, colours)
    if (!i) continue
    const spot = stand2(i, q)
    if (!spot) continue
    yield i
    y.add(i, spot)
    sat(i, spot)
  }
  /** Is it clear there of every house and of what stands outside already. */
  function sole(i: Item, at: [number, number], yaw: number, scale = 1): boolean {
    const b: Box = { at, yaw, half: [i.thing.size[0] * scale, i.thing.size[2] * scale] }
    return y.items.every((o) => (o.what !== 'house' && o.what !== 'yard') || o.spots.every((q) => apart(b, boxOf(o, q), 0.05)))
  }
  /** Where such a thing stands, and that it is taken there. */
  function stand2(i: Item, q: Dice): Spot | null {
    const kind = i.recipe.values.kind as string
    const [a, , b] = i.thing.size
    const tall = i.thing.size[1]
    const r = Math.max(a, b)
    const where = WHERE_OUT[kind] ?? 'open'
    if (where === 'shore') {
      if (!water) return null
      // from the shore behind, coming to whoever looks; a boat drawn up beside it
      const jetty = kind === 'jetty'
      const scale = Math.min(1, (water.r[1] * 0.85) / b)
      for (let n = 0; n < 20; n++) {
        const e = (jetty ? Math.PI : 0) + q.in(0.5, 1.5) * (jetty ? -1 : 1)
        const [ux, uz] = [Math.sin(e) * water.r[0], Math.cos(e) * water.r[1]]
        const l = Math.hypot(ux, uz)
        const far = l + (jetty ? 0.5 - b * scale : 0.45)
        const [x, z] = turned((ux / l) * far, (uz / l) * far, water.yaw)
        const at: [number, number] = [water.at[0] + x, water.at[1] + z]
        if (!land(at[0], at[1], r * 0.7) || y.wet.some((f) => Math.hypot(f.x - at[0], f.z - at[1]) < f.r + r)) continue
        if (!jetty && y.full.some((f) => Math.hypot(f.x - water!.at[0], f.z - water!.at[1]) > water!.r[0] && Math.hypot(f.x - at[0], f.z - at[1]) < f.r + r * 0.7)) continue
        const yaw = jetty ? Math.atan2(-x, -z) : Math.atan2(x, z) + Math.PI / 2 + q.in(-0.4, 0.4)
        if (!sole(i, at, yaw, scale)) continue
        y.wet.push({ x: at[0], z: at[1], r: r * scale })
        y.take(at[0], at[1], r * scale)
        return { at, yaw, scale }
      }
      return null
    }
    for (let n = 0; n < 40; n++) {
      if (where === 'wall') {
        // its back to a house's wall (its front's, beside the door, or a side one)
        const h2 = Math.floor(q() * homes.length)
        const [home, hs] = [homes[h2], stand[h2]]
        const side = q.pick([0, 0, 0, 1, -1])
        const along = side ? home.thing.size[2] : home.thing.size[0]
        if (a > along + 0.3) continue
        const x = q.in(-1, 1) * Math.max(0, along - a + 0.2)
        const door = home.thing.marks?.find((m) => m.kind === 'door')
        if (!side && door && Math.abs(x - door.at[0]) < 1 + a) continue
        const out = (side ? home.thing.size[0] : home.thing.size[2]) + b + 0.55
        const [ax, az] = side ? turned(side * out, x, hs.yaw) : turned(x, out, hs.yaw)
        const at: [number, number] = [hs.at[0] + ax, hs.at[1] + az]
        const yaw = hs.yaw + (side * Math.PI) / 2
        const less = Math.max(0.15, b - 0.2)
        const e = Math.max(0, a - b)
        if (![-1, 0, 1].every((m) => {
          const [mx, mz] = turned(m * e, 0, yaw)
          return y.free(at[0] + mx, at[1] + mz, less, less * 0.8) && land(at[0] + mx, at[1] + mz, 0.5)
        })) continue // prettier-ignore
        if (!sole(i, at, yaw)) continue
        y.box(at, [a, b], yaw, 0.1)
        return { at, yaw }
      }
      if (where === 'way' || where === 'gate') {
        const path = where === 'gate' ? y.paths[y.paths.length - 1] : q.pick(y.paths)
        if (where === 'gate' && main) return null
        const m = where === 'gate' ? 5 + (n % 3) : 2 + Math.floor(q() * (path.line.length - 4))
        const [p0, p1] = [path.line[m - 1], path.line[m + 1]]
        const yaw = Math.atan2(p1[0] - p0[0], p1[1] - p0[1])
        if (where === 'gate') {
          const at = path.line[m]
          if (!land(at[0], at[1], 1) || !y.free(at[0], at[1], a) || !sole(i, at, yaw)) continue
          for (const e of [-1, 1]) y.take(at[0] + Math.cos(yaw) * e * a, at[1] - Math.sin(yaw) * e * a, 0.35)
          return { at, yaw, scale: Math.max(1, (path.wide / 2 + 0.3) / a) }
        }
        const e = q.yes() ? 1 : -1
        const far = path.wide / 2 + r + 0.2
        const at: [number, number] = [path.line[m][0] + Math.cos(yaw) * e * far, path.line[m][1] - Math.sin(yaw) * e * far]
        if (!y.free(at[0], at[1], r + 0.05, r * 0.6) || !land(at[0], at[1], r + 0.3) || before(at[0], at[1], -0.6)) continue
        // (it looks at the way, and a little to whoever comes along it)
        const face = yaw - (e * Math.PI) / 2 + (Math.cos(yaw) > 0 ? 1 : -1) * e * q.in(0.2, 0.5)
        if (!sole(i, at, face)) continue
        y.take(at[0], at[1], r + 0.1)
        return { at, yaw: face }
      }
      // out in the yard: the big ones not before whoever looks
      const e = q.in(-Math.PI, Math.PI)
      const far = q.in(core + r * 0.8 + 0.6, edge - r - 0.4)
      const at: [number, number] = [Math.sin(e) * far, Math.cos(e) * far]
      if (!y.free(at[0], at[1], r + 0.3, r * 0.8 + 0.15) || !land(at[0], at[1], r + 0.4)) continue
      if (tall > 1.7 && at[1] > 1.5 && Math.abs(at[0]) < edge * 0.42) continue
      if (before(at[0], at[1], tall > 1.7 ? 0.2 : -0.8) && (tall > 1.7 || n < 25)) continue
      const yaw = Math.atan2(-at[0], -at[1]) * (Math.cos(e) > 0 ? 0.35 : 0.9) + q.in(-0.3, 0.3)
      if (!sole(i, at, yaw)) continue
      y.take(at[0], at[1], r + 0.2)
      return { at, yaw }
    }
    return null
  }

  // ── what one sits on, and what stands about ──
  const s = d.of('seats')
  for (let k = 0; k < (v.seats as number); k++) {
    const q = s.of(k)
    const what = q.pick(t.seats)
    const i = y.make('seat', furniture, q() * 1e9, q.pick(t.look), { kind: what, ...(what === 'round' ? { seats: 2 } : {}) })
    yield i
    const spot = place(y, q, i, [2.4, R * 0.85], 0.35)
    if (!spot || y.hits(i, spot)) continue
    y.add(i, spot)
    let marks = i.thing.marks?.filter((m) => m.kind === 'sit') ?? []
    if (what === 'round' && !marks.length) {
      // (a table by itself: two chairs of its look)
      const c = y.make('chair', furniture, q.of('chair')() * 1e9, i.recipe.style!, { kind: 'chair', plan: i.recipe.values.plan })
      yield c
      const far = i.thing.size[0] + c.thing.size[2] * 0.75
      for (const a of [q.in(0.3, 1), q.in(2.2, 3.4)]) {
        const at: [number, number] = [spot.at[0] + Math.sin(a) * far, spot.at[1] + Math.cos(a) * far]
        const cs = { at, yaw: a + Math.PI }
        if (y.hits(c, cs)) continue
        y.add(c, cs)
        y.take(at[0], at[1], 0.4)
        const m = c.thing.marks?.filter((o) => o.kind === 'sit') ?? []
        if (m.length) seats.push({ i: c, spot: cs, marks: m.slice(0, 1) })
      }
      marks = []
    }
    if (marks.length) seats.push({ i, spot, marks })
  }
  const g = d.of('things')
  for (let k = 0; k < 3; k++) {
    const q = g.of(k)
    const i = y.make('thing', furniture, q() * 1e9, q.pick(t.look), { kind: t.things[(k + Math.floor(g.of('from')() * t.things.length)) % t.things.length] })
    yield i
    // by a house's wall, its back to it
    const home = homes[k % homes.length]
    const hs = home.spots[0]
    const door = home.thing.marks?.find((m) => m.kind === 'door')
    for (let tries = 0; tries < 12; tries++) {
      const x = q.in(-1, 1) * (home.thing.size[0] - 0.4)
      if (door && Math.abs(x - door.at[0]) < 1 + i.thing.size[0]) continue
      const [ax, az] = turned(x, home.thing.size[2] + i.thing.size[2] + 0.45, hs.yaw)
      const at: [number, number] = [hs.at[0] + ax, hs.at[1] + az]
      if (!y.free(at[0], at[1], Math.min(0.25, i.thing.size[0]), i.thing.size[0] * 0.8) || y.hits(i, { at, yaw: hs.yaw })) continue
      y.add(i, { at, yaw: hs.yaw })
      y.take(at[0], at[1], Math.max(i.thing.size[0], i.thing.size[2]))
      break
    }
  }

  if (v.life) yield* dwell(y, d.of('life'), { homes, beds, water, colours, core, edge, mid, mended })

  // ── trees behind and beside, bushes nearer, small things along the paths and by the walls ──
  const w = d.of('wild')
  const many = v.trees as number
  const kinds = Math.round(2 + many * 3)
  for (let k = 0; k < kinds; k++) {
    const q = w.of(`tree ${k}`)
    const i = y.make('tree', nature, q() * 1e9, t.trees[(k + Math.floor(w.of('from')() * t.trees.length)) % t.trees.length])
    yield i
    const copies = Math.round(1 + many * 3.4)
    for (let c = 0; c < copies; c++) {
      if (y.tris + thingTris(i.thing) > MOST * 0.8) break
      const r = Math.min(3.2, Math.max(i.thing.size[0], i.thing.size[2]))
      for (let tries = 0; tries < 24; tries++) {
        // (in front only at the sides: whoever looks sees the yard)
        const a = Math.PI + q.bell() * 2.5
        const far = Math.sqrt(q()) * (edge - 0.9)
        const at: [number, number] = [mid[0] + Math.sin(a) * far, mid[1] + Math.cos(a) * far]
        if (Math.hypot(...at) < R * 0.62 || !y.free(at[0], at[1], r * 0.75, 0.6)) continue
        if (at[1] > 1.5 && Math.abs(at[0]) < edge * (main ? 0.38 : 0.55)) continue
        if (before(at[0], at[1], i.thing.size[1] > 2.6 ? r * 0.6 : 0)) continue
        const spot = { at, yaw: q.in(0, 6.28), scale: q.in(0.85, 1.12) }
        if (y.hits(i, spot)) continue
        y.add(i, spot)
        y.take(at[0], at[1], r * 0.62)
        break
      }
    }
  }
  /** Small things in groups: a few of one kind near each other, by a path, along a wall, or out on the grass. */
  const strew = function* (list: string[], label: string, sorts: number, usual: number, many2: [number, number], o: { gap: number; by: number; near?: number }): Generator<Item> {
    // (as many on a big land as on a small one)
    const groups = Math.round(usual * Math.min(2, Math.max(0.8, (edge * edge) / 130)))
    for (let k = 0; k < sorts; k++) {
      const q = w.of(`${label} ${k}`)
      const i = y.make(label, nature, q() * 1e9, list[(k + Math.floor(w.of(label)() * list.length)) % list.length])
      yield i
      const own = thingTris(i.thing)
      const r = Math.min(1.5, Math.max(i.thing.size[0], i.thing.size[2]))
      for (let c = 0; c < groups; c++) {
        let heart: [number, number] | null = null
        for (let tries = 0; tries < 16 && !heart; tries++) {
          let at: [number, number]
          const how = q()
          if (how < o.by) {
            // beside a path
            const path = q.pick(y.paths)
            const m = q.pick(path.line.slice(2, -1))
            const e = q.in(0, 6.28)
            at = [m[0] + Math.sin(e) * (path.wide / 2 + r + 0.25), m[1] + Math.cos(e) * (path.wide / 2 + r + 0.25)]
          } else if (how < o.by + (1 - o.by) * 0.45) {
            // along a house's wall
            const h2 = Math.floor(q() * homes.length)
            const t2 = homes[h2].thing.size
            const side = q.pick([0, 0, 1, -1])
            const [x, z] = side ? turned(side * (t2[0] + r + 0.1), q.in(-1, 1) * t2[2], stand[h2].yaw) : turned(q.in(-1, 1) * t2[0], t2[2] + r + 0.15, stand[h2].yaw)
            at = [stand[h2].at[0] + x, stand[h2].at[1] + z]
          } else {
            const a = q.in(0, 6.28)
            const far = Math.sqrt(q()) * (edge - 0.6)
            at = [mid[0] + Math.sin(a) * far, mid[1] + Math.cos(a) * far]
          }
          if (y.free(at[0], at[1], r * o.gap, r * 0.8) && land(at[0], at[1], r + 0.2) && Math.hypot(...at) > (o.near ?? 0) + square + r) heart = at
        }
        if (!heart) continue
        const n2 = Math.round(q.in(...many2))
        for (let j = 0; j < n2; j++) {
          if (y.tris + own > MOST || (own * i.spots.length > 26000 && i.spots.length > 2)) break
          const [a, far] = [q.in(0, 6.28), j ? r * q.in(1.4, 1.2 + n2 * 0.5) : 0]
          const at: [number, number] = [heart[0] + Math.sin(a) * far, heart[1] + Math.cos(a) * far]
          if (!y.free(at[0], at[1], r * o.gap, r * 0.7) || !land(at[0], at[1], r)) continue
          const spot = { at, yaw: q.in(0, 6.28), scale: Math.min(label === 'stone' ? 0.7 / r : 9, 1) * q.in(0.78, 1.15) }
          if (y.hits(i, spot)) continue
          y.add(i, spot)
          y.take(at[0], at[1], r * o.gap)
        }
      }
    }
  }
  const lush = v.flowers as number
  const crowdFirst = d.of('people')
  yield* strew(t.bushes, 'bush', Math.round(1 + many * 2), Math.round(2 + many * 3), [1, 2.4], { gap: 0.9, by: 0.15, near: 1.6 })
  yield* strew(t.stones, 'stone', 2, 2, [1, 2], { gap: 0.9, by: 0.1, near: 2.4 })
  // ── people come before the small things, which then grow round them ──
  crowd(v, y, crowdFirst, { R, beds, water, homes, seats, square, main, core })
  yield* strew(t.flowers, 'flower', Math.round(lush * 3), Math.round(2 + lush * 4), [3, 7], { gap: 0.8, by: 0.4 })
  yield* strew(t.low, 'low', Math.round(1 + lush * 2), Math.round(5 + lush * 9), [2, 5], { gap: 0.7, by: 0.2 })
  if (water) {
    // reeds and stones round it, lilies on it
    const q = d.of('shore')
    const rim = [y.make('shore', nature, q() * 1e9, q.pick(['reeds', 'cattails', 'papyrus', 'fern'])), y.make('shore', nature, q.of(1)() * 1e9, q.pick(['round-stone', 'pebbles', 'rock-group']))]
    for (const [k, i] of rim.entries()) {
      yield i
      for (let c = 0; c < 5; c++) {
        const a = q.in(0, 6.28)
        const r = 1.02 + (k ? 0.1 : 0)
        const [x, z] = turned(Math.cos(a) * water.r[0] * r * edgeOf(a, water.bends), Math.sin(a) * water.r[1] * r * edgeOf(a, water.bends), water.yaw)
        // (its front stays open)
        if (z > water.r[1] * 0.55 && k === 0) continue
        if (y.wet.some((f) => Math.hypot(f.x - water!.at[0] - x, f.z - water!.at[1] - z) < f.r * 0.8)) continue
        const spot: Spot = { at: [water.at[0] + x, water.at[1] + z], yaw: q.in(0, 6.28), scale: Math.min(1, 0.9 / Math.max(i.thing.size[0], i.thing.size[2])) * q.in(0.8, 1.1) }
        if (!y.hits(i, spot) && !atDoor(...spot.at, 1.5)) y.add(i, spot)
      }
    }
    if (t.id !== 'sea') {
      const i = y.make('pads', nature, q.of(2)() * 1e9, q.pick(['lilypads', 'lilypads', 'lotus']))
      yield i
      const k = Math.min(1, (water.r[1] * 0.75) / Math.max(i.thing.size[0], i.thing.size[2]))
      y.add(i, { at: [water.at[0] - water.r[0] * 0.3, water.at[1]], y: 0.015, yaw: q.in(0, 6), scale: k })
    }
  }
  if (v.fence) {
    // at the sides, between the houses and the front
    const q = d.of('fence')
    const i = y.make('fence', lines, q() * 1e9, q.pick(t.lines))
    const walls = ['picket', 'rails', 'ranch', 'wattle', 'rope', 'iron', 'dry', 'plaster', 'hedge']
    const fence = walls.includes(i.recipe.values.kind as string) ? i : y.make('fence', lines, q.of(1)() * 1e9, q.pick(t.lines), { kind: q.pick(walls.slice(0, 5)), long: 5 })
    yield fence
    const half = fence.thing.size[0]
    for (const side of [-1, 1])
      for (const k of [0, 1]) {
        const far = edge - 0.8
        const a = side * (1.75 - (k * (half * 2 + 0.05)) / far)
        const at: [number, number] = [mid[0] + Math.sin(a) * far, mid[1] + Math.cos(a) * far]
        if (y.full.some((f) => f.r > 1.4 && Math.hypot(f.x - at[0], f.z - at[1]) < f.r + half * 0.8)) continue
        if (y.paths.some((o) => o.line.some((m) => Math.hypot(m[0] - at[0], m[1] - at[1]) < half + 0.8))) continue
        // (stones that lie where it goes are cleared away; round all else it stops)
        const spot = { at, yaw: a }
        const line = hard(fence, spot)
        for (const o of y.items) if (STONES.has(o.what)) o.spots = o.spots.filter((e) => !through(line, hard(o, e)))
        if (!y.hits(fence, spot)) y.add(fence, spot)
      }
  }

  return {
    theme: t,
    hour: v.hour as string,
    items: y.items.filter((i) => i.spots.length),
    people: y.people,
    ...(v.life ? { mended } : {}),
    ground: { r: edge, mid, a: t.ground[0], b: t.ground[1], path: t.path, paths: y.paths, beds, water, square },
    tris: y.tris,
  }
}
const doorsOf = (homes: Item[]) => homes.flatMap((i) => (i.thing.marks ?? []).filter((m) => m.kind === 'door').map((m) => markAt(i.spots[0], m)))
type Yards = { homes: Item[]; beds: Ground['beds']; water: Ground['water']; colours: unknown; core: number; edge: number; mid: [number, number]; mended: string[] }
/** What people who live here cannot do without, where the place has not got it: where to sell, bees, something to read, a
 *  bench, and room to stand together and to play. Before the trees, which then grow round it. */
function* dwell(y: Yard, d: Dice, o: Yards): Generator<Item> {
  const doors = doorsOf(o.homes)
  for (const q of doors) y.take(q[0], q[2], 1.1)
  const taken = [
    ...y.items.flatMap((i) => i.spots.map((s) => (i.what === 'house' ? boxOf(i, s) : { ...boxOf(i, s), half: [i.thing.size[0] + 0.15, i.thing.size[2] + 0.15] as [number, number] }))),
    ...o.beds,
  ]
  if (o.water) taken.push({ at: o.water.at, yaw: o.water.yaw, half: [o.water.r[0] * 1.2 + 0.4, o.water.r[1] * 1.2 + 0.4] })
  /** The best free place for a box this big, looking at the middle; `good` says how good one is (less is better). */
  const room = (half: [number, number], air: number, way: number, good: (x: number, z: number) => number): Spot | null => {
    let best: Spot | null = null
    let least = Infinity
    for (let far = 0; far < o.edge; far += 0.45)
      for (let k = 0; k < 28; k++) {
        const a = (k / 28) * Math.PI * 2
        const at: [number, number] = [Math.sin(a) * far, Math.cos(a) * far]
        const cost = good(...at)
        if (cost >= least || Math.hypot(at[0] - o.mid[0], at[1] - o.mid[1]) > o.edge - Math.max(...half) - 0.6) continue
        const s = { at, yaw: Math.atan2(-at[0], -at[1]) }
        const b: Box = { ...s, half: [half[0] + air, half[1] + air] }
        if (doors.some((q) => Math.hypot(q[0] - at[0], q[2] - at[1]) < Math.max(...half) + 1) || taken.some((q) => !apart(b, q, 0))) continue
        if (way && y.paths.some((p) => p.line.some((m) => !apart({ ...s, half }, { at: m, yaw: 0, half: [p.wide / 2, p.wide / 2] }, 0)))) continue
        ;[best, least] = [s, cost]
      }
    return best
  }
  /** (one between two houses does not count: nobody comes to it) */
  const inOpen = (i: Item) =>
    i.spots.some((s) => {
      const [x, z] = turned(0, i.thing.size[2] + 0.9, s.yaw)
      const b: Box = { at: [s.at[0] + x, s.at[1] + z], half: [i.thing.size[0], 0.8], yaw: s.yaw }
      return o.homes.every((h) => apart(b, boxOf(h, h.spots[0]), 0))
    })
  const has = (sort: string) => y.items.some((i) => (i.what === 'yard' ? YARD : i.what === 'thing' ? THINGS : {})[i.recipe.values.kind as string]?.some((r) => r.sort === sort) && inOpen(i))
  const put = (i: Item, why: string): boolean => {
    const [a, tall, b] = i.thing.size
    // (what is tall not before whoever looks)
    const s =
      room([a, b], 0.7, 1, (x, z) => Math.abs(Math.hypot(x, z) - o.core - b - 2.6) + (tall > 1.4 && z > 1 && Math.abs(x) < o.edge * 0.4 ? 3 : 0)) ?? room([a, b], 0.4, 0, (x, z) => -Math.hypot(x, z))
    if (!s) return false
    y.add(i, s)
    y.box(s.at, [a, b], s.yaw, 0.3)
    taken.push({ ...boxOf(i, s), half: [a + 0.15, b + 0.15] })
    o.mended.push(`${why} was added`)
    return true
  }
  const kind = (k: string) =>
    y.make('yard', yard, d.of(k)() * 1e9, d.of(`${k} look`).pick(y.theme.yard), { kind: k, ...(typeof o.colours === 'string' && o.colours !== 'own' ? { palette: o.colours } : {}) })
  if (!has('stall')) {
    const i = kind('stall')
    yield i
    put(i, 'a stall')
  }
  if (!has('hives')) {
    const i = kind('hives')
    yield i
    put(i, 'hives')
  }
  // (room for a few together in the open, and for a child to play)
  const wide = (r: number) => {
    const s = room([r, r], 0.1, 0, (x, z) => Math.hypot(x, z))
    if (!s) return
    y.take(s.at[0], s.at[1], r)
    taken.push({ ...s, half: [r, r] })
  }
  wide(1.4)
  if (!has('board')) {
    const i = kind('board')
    yield i
    put(i, 'a notice board')
  }
  if (!y.items.some((i) => i.what === 'seat' && i.recipe.values.kind === 'bench')) {
    const i = y.make('seat', furniture, d.of('bench')() * 1e9, d.of('bench look').pick(y.theme.look), { kind: 'bench' })
    yield i
    put(i, 'a bench')
  }
  for (let k = 0; k < 3; k++) wide(0.9)
  // (where many come together: at the edge, its back to the outside, with room before its door for whoever waits, and at its
  // sides. Where there is no such room there is none)
  if (y.theme.privy && d.of('privy odds').yes(y.theme.privy)) {
    const i = kind('privy')
    yield i
    const [[a, , b], before] = [i.thing.size, 0.85]
    const half: [number, number] = [a + 0.75, b + before]
    const s = room(half, 0.05, 1, (x, z) => -Math.hypot(x, z) + (z > 1 && Math.abs(x) < o.edge * 0.4 ? 3 : 0))
    if (s) {
      const [x, z] = turned(0, -before, s.yaw)
      y.add(i, { at: [s.at[0] + x, s.at[1] + z], yaw: s.yaw })
      y.box(s.at, half, s.yaw, 0.1)
      taken.push({ ...s, half })
      o.mended.push('a booth was added')
    }
  }
  // (nothing grows where one stands at them)
  for (const i of y.items)
    if (['stall', 'hives', 'board', 'bench'].includes(i.recipe.values.kind as string))
      for (const s of i.spots)
        for (const e of i.recipe.values.kind === 'stall' ? [1, -1] : [1])
          for (const x of [-0.4, 0.4]) {
            const [dx, dz] = turned(x * i.thing.size[0], e * (i.thing.size[2] + 0.5), s.yaw)
            y.take(s.at[0] + dx, s.at[1] + dz, 0.55)
          }
}
/** Where each kind of thing stands outside: by a wall, beside a way, over it, at the water; the others anywhere open. */
export const WHERE_OUT: Record<string, 'wall' | 'way' | 'gate' | 'shore'> = {
  firewood: 'wall', barrow: 'wall', bikes: 'wall', hives: 'wall', compost: 'wall', trough: 'wall', dog: 'wall', oven: 'wall', planter: 'wall',
  mail: 'way', lamp: 'way', sign: 'way', board: 'way', bus: 'way', flag: 'way',
  arch: 'gate', boat: 'shore', jetty: 'shore',
} // prettier-ignore
/** A free place for a thing, its front to the yard's middle. */
function place(y: Yard, d: Dice, i: Item, ring: [number, number], path: number): Spot | null {
  const r = Math.max(i.thing.size[0], i.thing.size[2])
  for (let k = 0; k < 40; k++) {
    const a = d.in(-Math.PI, Math.PI)
    const far = d.in(...ring)
    const at: [number, number] = [Math.sin(a) * far, Math.cos(a) * far]
    if (!y.free(at[0], at[1], r + 0.55, r * 0.8 + path)) continue
    const yaw = Math.atan2(-at[0], -at[1]) * (Math.cos(a) > 0 ? 0.35 : 1) + d.in(-0.3, 0.3)
    y.take(at[0], at[1], r + 0.35)
    return { at, yaw }
  }
  return null
}

function crowd(
  v: Values,
  y: Yard,
  d: Dice,
  o: { R: number; beds: Ground['beds']; water: Ground['water']; homes: Item[]; seats: { i: Item; spot: Spot; marks: Mark[] }[]; square: number; main?: [number, number][]; core: number },
) {
  const t = y.theme
  const n = v.people as number
  const style = d.pick(t.dress)
  const one = (k: number, s: Omit<Someone, 'seed' | 'dress'>) => y.people.push({ seed: Math.floor(d.of(`who ${k}`)() * 1e9), dress: d.yes(0.7) ? style : d.pick(t.dress), ...s })
  const stands = (x: number, z: number, r = 0.42) => y.free(x, z, r)
  const seats = o.seats.flatMap((s) => s.marks.slice(0, 2).map((m) => ({ s, m })))
  const doing = t.doing.filter((q) => ACTS.has(q.act) && (!q.by || q.by === 'wood' || q.by === 'easel' || (q.by === 'bed' ? o.beds.length : q.by === 'water' ? o.water : true)))
  const done = new Set<string>()
  let walkers = 0
  /** One goes this way, or two hand in hand: a child and who minds it, or two of an age. */
  const stroll = (way: [number, number][], k: number, q: Dice) => {
    walkers++
    const yaw = Math.atan2(way[1][0] - way[0][0], way[1][1] - way[0][1])
    const side = (i: number): [number, number] => {
      const [a, b] = [way[i], way[(i + 1) % way.length]]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      return [a[0] + ((b[1] - a[1]) / l) * 0.6, a[1] - ((b[0] - a[0]) / l) * 0.6]
    }
    if (n - y.people.length >= 2 && q.yes(0.45) && way.every((_, i) => stands(...side(i), 0.35))) {
      const kid = q.yes(0.55)
      const first = y.people.length
      one(k, { at: way[0], yaw, act: null, way, kid: false, pair: { with: first + 1, what: 'walk' } })
      one(k + 50, { at: side(0), yaw, act: null, kid })
    } else one(k, { at: way[0], yaw, act: q.pick([null, null, 'carry', 'carry-flowers', 'wave', 'carry-crate']), way })
  }
  for (let k = 0; y.people.length < n && k < n * 4; k++) {
    const q = d.of(k)
    // someone sits
    if (seats.length && q.yes(0.4)) {
      const { s, m } = seats.splice(Math.floor(q() * seats.length), 1)[0]
      const at = markAt(s.spot, m)
      one(k, { at: [at[0], at[2]], yaw: s.spot.yaw + (m.turn ?? 0), act: q.pick(['sit', 'sit-back', 'sit-talk', 'read', 'drink', 'sit-crossed', 'eat']), rest: 'chair', seat: at[1] })
      continue
    }
    // two who talk
    if (n - y.people.length >= 2 && q.yes(0.3) && !done.has('talk')) {
      const at = open(y, q, [1.2, o.R * 0.7], 0.95)
      if (at) {
        done.add('talk')
        const a = q.in(0.3, 1.2) * (q.yes() ? 1 : -1)
        const [dx, dz] = [Math.cos(a) * 0.48, Math.sin(a) * 0.48]
        const first = y.people.length
        one(k, {
          at: [at[0] - dx, at[1] - dz],
          yaw: Math.atan2(dx, dz),
          act: q.pick(['talk', 'explain', 'laugh', 'count']),
          with: first + 1,
          pair: q.yes(0.7) ? { with: first + 1, what: q.pick<What>(['shake', 'five', 'give'], [1, 1, 0.8]) } : undefined,
        })
        one(k + 50, { at: [at[0] + dx, at[1] + dz], yaw: Math.atan2(-dx, -dz), act: q.pick(['listen', 'nod', 'laugh', 'shrug', 'surprise']), with: first })
        y.take(at[0], at[1], 0.95)
        continue
      }
    }
    // two who dance, where there is dancing
    if (n - y.people.length >= 2 && !done.has('pair-dance') && doing.some((e) => ['groove', 'dance', 'show'].includes(e.act)) && q.yes(0.3)) {
      const at = open(y, q, [1, o.R * 0.65], 1)
      if (at) {
        done.add('pair-dance')
        const first = y.people.length
        const kid = q.yes(0.3)
        one(k, { at: [at[0] - 0.3, at[1]], yaw: Math.PI / 2, act: 'groove', kid, pair: { with: first + 1, what: 'dance' } })
        one(k + 50, { at: [at[0] + 0.3, at[1]], yaw: -Math.PI / 2, act: 'groove', kid })
        y.take(at[0], at[1], 1)
        continue
      }
    }
    // someone goes about: along a path to a door, round the yard and back
    if (v.walk && walkers < 2 && q.yes(0.45)) {
      const turn = q.yes() ? 1 : -1
      const r = Math.max(q.in(1.5, 2.3), o.core + 0.9)
      if (o.main) {
        // there and back on the way, on its right hand
        const go = o.main.slice(2, -2)
        const at2 = (i: number, e: number): [number, number] => {
          const [a, b] = [go[Math.max(0, i - 1)], go[Math.min(go.length - 1, i + 1)]]
          const l = Math.hypot(b[0] - a[0], b[1] - a[1])
          return [go[i][0] + ((a[1] - b[1]) / l) * e, go[i][1] + ((b[0] - a[0]) / l) * e]
        }
        const way = [...go.map((_, i) => at2(i, 0.32)), ...go.map((_, i) => at2(go.length - 1 - i, -0.32))]
        const start = Math.floor(q() * way.length)
        stroll([...way.slice(start), ...way.slice(0, start)], k, q)
        continue
      }
      const way = Array.from({ length: 10 }, (_, i): [number, number] => {
        const a = turn * (i / 10) * Math.PI * 2 + walkers * 2.4
        // (as far out as is free there)
        let far = r
        while (far > o.core + 0.6 && !stands(Math.sin(a) * far, Math.cos(a) * far, 0.5)) far -= 0.25
        return [Math.sin(a) * far, Math.cos(a) * far]
      })
      if (way.every((m) => stands(m[0], m[1], 0.4))) {
        stroll(way, k, q)
        continue
      }
    }
    const job: Doing | undefined = doing.length ? q.pick(doing, doing.map((e) => (done.has(e.act) ? 0.03 : (e.odds ?? 1)))) : undefined // prettier-ignore
    if (!job) continue
    let at: [number, number] | null = null
    let yaw = 0
    if (job.by === 'bed') {
      // beside the bed's long side, looking at it
      const b = q.pick(o.beds)
      const side = q.yes(0.7) ? -1 : 1
      const [x, z] = turned(q.in(-0.7, 0.7) * b.half[0], side * (b.half[1] + 0.5), b.yaw)
      at = [b.at[0] + x, b.at[1] + z]
      yaw = b.yaw + (side > 0 ? Math.PI : 0)
      if (y.people.some((o2) => Math.hypot(o2.at[0] - at![0], o2.at[1] - at![1]) < 1)) at = null
    } else if (job.by === 'water' && o.water) {
      const a = Math.PI + q.in(-0.9, 0.9)
      const [x, z] = turned(Math.sin(a) * (o.water.r[0] + 0.45), Math.cos(a) * (o.water.r[1] + 0.45), o.water.yaw)
      at = [o.water.at[0] + x, o.water.at[1] + z]
      yaw = Math.atan2(-x, -z)
      if (y.wet.some((f) => Math.hypot(f.x - at![0], f.z - at![1]) < f.r + 0.4) || y.people.some((o2) => Math.hypot(o2.at[0] - at![0], o2.at[1] - at![1]) < 1.2)) at = null
    } else {
      at = open(y, q, [1.4, o.R * 0.72], 0.75)
      if (at) {
        yaw = q.in(-0.9, 0.9)
        y.take(at[0], at[1], 0.75)
      }
    }
    if (!at) continue
    done.add(job.act)
    one(k, { at, yaw, act: job.act, kid: job.who === 'kid' ? true : job.who === 'grown' ? false : undefined })
  }
}
function open(y: Yard, d: Dice, ring: [number, number], r: number): [number, number] | null {
  for (let k = 0; k < 40; k++) {
    // (more of them before the houses, where they are seen)
    const a = d.bell() * Math.PI
    const far = d.in(...ring)
    const at: [number, number] = [Math.sin(a) * far, Math.cos(a) * far]
    if (y.free(at[0], at[1], r)) return at
  }
  return null
}

/** Can it be done on a chair: a seated one, or one of the arms alone. */
const seated = (id: string) => {
  const a = ACTS.get(id)
  return !!a && (a.rest === 'chair' || !!a.upper)
}
/** What is done in the middle of a room, where nothing of it is at hand. */
export const IDLE: Record<string, string[]> = {
  kitchen: ['stir', 'taste', 'carry', 'wipe-table'],
  farm: ['stir', 'knead', 'carry'],
  living: ['sweep', 'show', 'groove', 'stretch'],
  bedroom: ['yawn', 'stretch', 'sweep'],
  study: ['think', 'read', 'hips'],
  child: ['jump', 'silly', 'cheer', 'hop'],
  playroom: ['jump', 'silly', 'cheer', 'hop', 'groove'],
  shop: ['wave', 'present', 'carry-crate'],
  cafe: ['wave', 'carry', 'present'],
  bakery: ['wave', 'carry', 'present'],
  bathroom: ['stretch', 'yawn'],
  dining: ['carry', 'present', 'wipe-table'],
  hall: ['wave', 'greet', 'carry'],
  laundry: ['fold', 'carry', 'sweep'],
  studio: ['think', 'paint', 'hips'],
  workshop: ['think', 'carry-crate', 'sweep'],
  classroom: ['explain', 'count', 'hips'],
  library: ['read', 'think', 'hips'],
  clinic: ['explain', 'nod', 'hips'],
  sunroom: ['stretch', 'read', 'water'],
}
export const WEARS: Record<string, string[]> = {
  bedroom: ['sleep', 'sleep', 'sleep', 'city'],
  bathroom: ['sleep', 'city'],
  classroom: ['school'],
  child: ['school', 'sleep', 'city'],
  playroom: ['school', 'city', 'summer'],
  workshop: ['work'],
  farm: ['work', 'work', 'city'],
  bakery: ['work', 'work', 'city'],
  cabin: ['work', 'winter'],
  sunroom: ['summer', 'city'],
}
/** how many of those in it are children (the others are of any age) */
export const KIDS: Record<string, number> = { classroom: 0.85, child: 0.75, playroom: 0.75, workshop: 0, clinic: 0.2, bakery: 0.1, shop: 0.1, cafe: 0.1, bar: 0 }
/** A room, and who is in it. */
function* inside(v: Values, d: Dice): Generator<Item, Place> {
  const t = THEMES[0]
  const y = new Yard(d, t, (v.means as string) ?? 'usual')
  const r = surprise(room as Engine<Thing>, Math.floor(d.of('room')() * 1e9))
  if (v.room !== 'any') r.values = room.settle!({ ...r.values, room: v.room })
  // (in the evening it is dark behind the windows too)
  if (v.hour === 'dusk' && r.values.view === 'auto') r.values = { ...r.values, view: 'night' }
  r.values = y.means === 'usual' ? r.values : wealthy('room', 'room', r.values, y.means, r.seed)
  const made = furnish(r.values, r.seed)
  const thing = made.b.done(6, false)
  const i: Item = { what: 'room', recipe: r, thing, spots: [] }
  yield i
  y.add(i, { at: [0, 0], yaw: 0 })
  for (const s of thing.solids ?? []) if (s.at[1] + s.half[1] > 0.25) y.box([s.at[0], s.at[2]], [s.half[0], s.half[2]], 0, 0)
  const q = d.of('people')
  const floor = 0.1
  // (a bathroom is one person's, on their feet)
  const alone = r.values.room === 'bathroom'
  const most = alone ? 1 : Math.max(1, Math.round((thing.size[0] * thing.size[2] * 4) / 5))
  const marks = (alone ? [] : (thing.marks ?? [])).filter((m) => m.kind === 'sit' && m.at[1] > 0.3 && m.at[1] < 0.75)
  const beds = (thing.marks ?? []).filter((m) => m.kind === 'lie')
  // (at the stove, the sink, a window, behind a counter: only what the motion engine knows how to do)
  const posts = (thing.marks ?? []).filter((m) => m.kind === 'stand' && (!m.act || ACTS.has(m.act)))
  const kind = r.values.room as string
  const [hx, hz] = [thing.size[0] - 0.6, thing.size[2] - 0.6]
  // (a class has somebody at its board)
  const board = kind === 'classroom' && (v.people as number) > 1 ? posts.findIndex((m) => m.act === 'explain') : -1
  if (board >= 0) {
    const m = posts.splice(board, 1)[0]
    y.take(m.at[0], m.at[2], 0.4)
    y.people.push({ seed: Math.floor(q.of('teacher')() * 1e9), kid: false, dress: 'city', at: [m.at[0], m.at[2]], y: floor, yaw: (m.turn ?? 0) + 2.6, act: 'explain' })
  }
  for (let k = 0; y.people.length < Math.min(most, v.people as number) && k < 20; k++) {
    const e = q.of(k)
    const seed = Math.floor(e.of('who')() * 1e9)
    const dress = e.pick(WEARS[kind] ?? ['city', 'city', 'sunday', 'work'])
    const kid = KIDS[kind] === undefined ? undefined : e.yes(KIDS[kind])
    if (beds.length && e.yes(0.4)) {
      const m = beds.splice(0, 1)[0]
      y.people.push({ seed, kid, dress: 'sleep', at: [m.at[0], m.at[2]], y: m.at[1], yaw: m.turn ?? 0, act: 'sleep', rest: 'lie' })
    } else if (marks.length && e.yes(0.6)) {
      const m = marks.splice(Math.floor(e() * marks.length), 1)[0]
      y.people.push({
        seed,
        kid,
        dress,
        at: [m.at[0], m.at[2]],
        y: floor,
        yaw: m.turn ?? 0,
        act: m.act && seated(m.act) && e.yes(0.75) ? m.act : e.pick(['sit', 'sit-back', 'sit-talk', 'read', 'drink', 'sit-crossed']),
        rest: 'chair',
        seat: m.at[1] - floor,
      })
    } else if (posts.length && e.yes(0.75)) {
      // (what can be opened is opened: one door a room, by the first on their feet)
      const [any, door] = [Math.floor(e() * posts.length), y.people.some((o) => o.opens) ? -1 : posts.findIndex((o) => o.opens !== undefined)]
      const m = posts.splice(door < 0 ? any : door, 1)[0]
      const at: [number, number] = [m.at[0], m.at[2]]
      if (y.people.some((o) => Math.hypot(o.at[0] - at[0], o.at[1] - at[1]) < 0.6)) continue
      y.take(at[0], at[1], 0.4)
      const apart = door < 0 ? null : ajarRoom(r.values, r.seed, { item: m.item!, opens: m.opens! })
      if (apart) [i.thing, i.door] = [apart.body, apart.door]
      y.people.push({ seed, kid, dress, at, y: floor, yaw: m.turn ?? 0, act: m.act ?? 'think', ...(apart && { opens: { handle: apart.handle, of: made.L.items[m.item!].kind, way: m.way } }) })
    } else {
      const at: [number, number] = [e.in(-hx, hx), e.in(-hz, hz)]
      if (!y.free(at[0], at[1], 0.34)) continue
      y.take(at[0], at[1], 0.4)
      y.people.push({ seed, kid, dress, at, y: floor, yaw: e.in(-1.2, 0.4), act: e.pick(IDLE[kind] ?? ['think', 'stretch', 'hips']) })
    }
  }
  return { theme: t, hour: v.hour as string, items: y.items, people: y.people, ground: null, tris: y.tris, woven: clothsOf(made, r.seed) }
}
const engine: Engine<Place> = {
  id: 'place',
  title: 'מקום שלם',
  v: 1,
  rows: ROWS,
  styles: STYLES,
  most: MOST,
  make(v, seed) {
    const g = raise(v, seed)
    for (;;) {
      const r = g.next()
      if (r.done) return r.value
    }
  },
}
export default engine
