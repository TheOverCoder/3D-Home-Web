import { Color } from 'three'
import { fbm3, noise3, Shape, smoothstep, type V3 } from '../../../src/lib/sculpt'
import { dice, type Dice } from '../base/dice'
import { surprise } from '../base/engine'
import { leftOf } from '../base/keep'
import { thingTris, type Thing } from '../base/thing'
import { wear } from '../base/wear'
import { at, facing, type Frame } from '../buildings/mesh'
import { sprig } from '../nature/crown'
import nature, { grow } from '../nature/engine'
import { clamp, cross, deep, hex, leafMaterial, shades, thinMaterial, unit } from '../nature/kit'
import { bare } from './cover'
import { markAt, type Item, type Place, type Spot } from './engine'
import { stateOf } from './keep'

// What takes a place over once nobody looks after it, in the order it really comes: weeds at the walls' feet, along the fences
// and round what stands; grass in the gutters; ivy up the walls, round the windows and never over a door; then brambles and
// a young tree. All that will ever grow is worked out once, each bit with the neglect from which it is there. So more neglect is
// only ever more of it, what is there stays where it is, and what is pulled up is what would come back. (The grass of the ground
// itself, and what comes through the paths, is cover.ts.)

/** The most of it, against the triangles of all that stands. */
export const MOST_GROWN = 0.12
/** Of that: the climbers, the weeds, the gutters; the rest is brambles and young trees. */
const SHARE = { climb: 0.5, weeds: 0.24, eaves: 0.07 }

// ───────────────────────────── a thing seen from its sides ─────────────────────────────

const [NONE, WALL, ROOF, TRIM, GLASS, SOFT] = [0, 1, 2, 3, 4, 5]
/** What one sees of a thing from one side: how far out it comes at each small square, and what is there. */
type Side = { f: Frame; u0: number; cell: number; nu: number; nv: number; far: Float32Array; is: Uint8Array }
/** What a part is to whatever climbs: a house's walls and roof, its trim, its panes; of all else what is hard. */
function kindOf(name: string, is: string | undefined, house: boolean): number {
  if (['leaf', 'cloth', 'food', 'none', 'earth', 'thatch'].includes(is ?? 'none') && !house) return SOFT
  if (!house) return is === 'glass' ? GLASS : WALL
  const part = name.split('-')[0]
  if (part === 'wall' || part === 'upper' || part === 'stone' || name === 'trim-plaster' || name === 'trim-brick') return WALL
  return part === 'roof' ? ROOF : part === 'glass' ? GLASS : part === 'leaf' || is === 'leaf' || is === 'cloth' ? SOFT : TRIM
}
/** From the front, the right, the back and the left. */
function sidesOf(t: Thing, cell: number, house: boolean): Side[] {
  const [w, h, e] = t.size
  return [0, 1, 2, 3].map((k) => {
    const f = facing(0, 0, (k * Math.PI) / 2)
    const half = (k % 2 ? e : w) + cell
    const [nu, nv] = [Math.ceil((half * 2) / cell), Math.ceil((h + cell) / cell)]
    const s: Side = { f, u0: -half, cell, nu, nv, far: new Float32Array(nu * nv).fill(-Infinity), is: new Uint8Array(nu * nv) }
    for (const [name, q] of Object.entries(t.parts)) {
      const kind = kindOf(name, q.is, house)
      const { p, i } = q.shape
      for (let n = 0; n < i.length; n += 3) {
        const [a, b, c] = [i[n] * 3, i[n + 1] * 3, i[n + 2] * 3]
        const U = (j: number) => p[j] * f.u[0] + p[j + 2] * f.u[2]
        const D = (j: number) => p[j] * f.n[0] + p[j + 2] * f.n[2]
        const [ua, ub, uc, va, vb, vc] = [U(a), U(b), U(c), p[a + 1], p[b + 1], p[c + 1]]
        const area = (ub - ua) * (vc - va) - (uc - ua) * (vb - va)
        // (what looks away is behind something)
        if (area < 1e-7) continue
        const [da, db, dc] = [D(a), D(b), D(c)]
        const x1 = Math.min(nu - 1, Math.floor((Math.max(ua, ub, uc) - s.u0) / cell))
        const y1 = Math.min(nv - 1, Math.floor(Math.max(va, vb, vc) / cell))
        for (let y = Math.max(0, Math.floor(Math.min(va, vb, vc) / cell)); y <= y1; y++)
          for (let x = Math.max(0, Math.floor((Math.min(ua, ub, uc) - s.u0) / cell)); x <= x1; x++) {
            const [u, v] = [s.u0 + (x + 0.5) * cell, (y + 0.5) * cell]
            const wb = ((u - ua) * (vc - va) - (uc - ua) * (v - va)) / area
            const wc = ((ub - ua) * (v - va) - (u - ua) * (vb - va)) / area
            if (wb < 0 || wc < 0 || wb + wc > 1) continue
            const out = da + (db - da) * wb + (dc - da) * wc
            if (out > s.far[y * nu + x]) [s.far[y * nu + x], s.is[y * nu + x]] = [out, kind]
          }
      }
    }
    return s
  })
}

// ───────────────────────────── what climbs ─────────────────────────────

/** Leaves of a climber in the order they come: `from[k]` is the neglect the k-th triangle is there from. */
type Climber = { shape: Shape; from: Float32Array }
type Greens = ReturnType<typeof shades>
type Vine = { one: Greens; two: Greens; mixed: number; bloom?: Greens; blooms?: number }
type Bit = { cost: number; draw: (s: Shape) => void; tris: number }

/** All that could climb one side: from its feet up, round what is not wall, each bit with how far it is to it. `step`: how far
 *  its shoots go at a time. */
function climbing(s: Side, step: number, house: boolean, d: Dice, shut: (u: number, v: number) => boolean, vine: Vine, feet: number, seed: number): Bit[] {
  const [w, h] = [Math.floor((s.nu * s.cell) / step), Math.floor((s.nv * s.cell) / step) + 1]
  const n = w * h
  const [U, V, D] = [new Float32Array(n), new Float32Array(n), new Float32Array(n).fill(-Infinity)]
  const hard = new Float32Array(n)
  const near = Math.max(1, Math.round((step * 0.45) / s.cell))
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i
      U[k] = s.u0 + (i + 0.5 + d.in(-0.28, 0.28)) * step
      V[k] = j ? (j + d.in(-0.28, 0.28)) * step : 0.015
      if (shut(U[k], V[k])) continue
      // the wall round that place, and how much of it is something else
      const [x, y] = [Math.floor((U[k] - s.u0) / s.cell), Math.floor(V[k] / s.cell)]
      let [all, good, glass, soft, far] = [0, 0, 0, 0, -Infinity]
      const from = Math.max(0, y - near)
      for (let q = from; q <= from + near * 2; q++)
        for (let p = x - near; p <= x + near; p++) {
          all++
          if (p < 0 || p >= s.nu || q >= s.nv) continue
          const c = q * s.nu + p
          if (s.is[c] === GLASS) glass++
          else if (s.is[c] === SOFT) soft++
          else if (s.is[c] !== NONE) {
            good++
            far = Math.max(far, s.far[c])
          }
        }
      if (good < all * (house ? 0.45 : 0.3) || soft > all * 0.4) continue
      D[k] = far
      hard[k] = 0.55 + 1.5 * fbm3(U[k] * 0.8, V[k] * 0.55, seed, seed + 3, 2) + (glass / all) * 14
    }
  // its feet: where there is wall down to the ground
  const cost = new Float32Array(n).fill(Infinity)
  const heap: number[] = []
  const ground = Array.from({ length: w }, (_, i) => i).filter((i) => D[i] > -Infinity && D[w + i] > -Infinity)
  if (!ground.length) return []
  for (let k = 0; k < feet; k++) {
    const i = d.pick(ground)
    const late = k ? d.in(0.5, 3) : 0
    if (late < cost[i]) {
      cost[i] = late
      heap.push(i)
    }
  }
  // (the nearest first: a hundred places or so, so a plain list does)
  const done = new Uint8Array(n)
  while (heap.length) {
    let b = 0
    for (let k = 1; k < heap.length; k++) if (cost[heap[k]] < cost[heap[b]]) b = k
    const k = heap[b]
    heap[b] = heap[heap.length - 1]
    heap.pop()
    if (done[k]) continue
    done[k] = 1
    const [i, j] = [k % w, Math.floor(k / w)]
    for (const [x, y, c] of [[0, 1, 0.8], [1, 0, 1.25], [-1, 0, 1.25], [0, -1, 1.7], [1, 1, 1.35], [-1, 1, 1.35]]) {
      if (i + x < 0 || i + x >= w || j + y < 0 || j + y >= h) continue
      const q = k + x + y * w
      const off = Math.abs(D[q] - D[k])
      if (done[q] || !(off < step * 1.6)) continue
      const to = cost[k] + step * c * hard[q] + off * 1.5
      if (to < cost[q]) {
        cost[q] = to
        heap.push(q)
      }
    } // prettier-ignore
  }
  const out: Bit[] = []
  const lift = (k: number) => (house ? 0.03 + 0.09 * noise3(U[k] * 2.1, V[k] * 2.1, 4, seed) : 0.03)
  const P = (k: number): V3 => at(s.f, U[k], V[k], D[k] + lift(k))
  const colour = (k: number, g: number) => {
    const hue = clamp(vine.mixed * 2 * fbm3(U[k] * 0.5, V[k] * 0.5, 9, seed, 2) - 0.3 + 0.3 * vine.mixed)
    const [a, b] = [deep(vine.one, clamp(g)), deep(vine.two, clamp(g))]
    return [0, 1, 2].map((q) => a[q] + (b[q] - a[q]) * hue) as V3
  }
  const known = new Map<number, number>()
  for (let j = 0; j + 1 < h; j++)
    for (let i = 0; i + 1 < w; i++) {
      const k = j * w + i
      const four = [k, k + 1, k + w + 1, k + w]
      // (a dark bed of leaves behind the ones that stand out: no wall is seen between them)
      if (house)
        for (const t of (i + j) % 2 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) {
          const c = t.map((q) => four[q])
          const last = Math.max(...c.map((q) => cost[q]))
          if (last < Infinity && Math.max(...c.map((q) => D[q])) - Math.min(...c.map((q) => D[q])) < step * 1.6)
            out.push({
              cost: last + step * 0.5,
              tris: 1,
              draw: (o) => {
                const v = c.map((q) => known.get(q) ?? (known.set(q, o.vertex(...P(q), colour(q, 0.14 + 0.3 * noise3(U[q] * 1.7, V[q] * 1.7, 2, seed)), 0)), known.get(q)!))
                o.tri(v[0], v[1], v[2])
              },
            })
        } // prettier-ignore
      if (!(cost[k] < Infinity)) continue
      const many = house ? 1 : 2
      for (let q = 0; q < many; q++) {
        const [a, r, big, g, flower] = [d.in(-1.25, 1.25), d.in(0.35, 0.8), step * d.in(1.05, 1.6), 0.4 + 0.42 * d() + 0.1 * smoothstep(0, 4, V[k]), d()]
        const [x, y] = [d.in(-0.4, 0.4) * step, d.in(-0.3, 0.4) * step]
        const plain = house ? flower > 0.72 : flower > 0.5
        out.push({
          cost: cost[k] + step * (0.1 + 0.5 * q),
          tris: plain ? 2 : 6,
          draw: (o) => {
            const p = at(s.f, U[k] + x, Math.max(0.03, V[k] + y), D[k] + lift(k) * 0.7)
            // (up and to its side, its tip out from the wall)
            const t = unit([0, 1, 2].map((e) => s.f.u[e] * Math.sin(a) + (e === 1 ? Math.cos(a) * 0.8 - 0.25 : 0) + s.f.n[e] * r) as V3)
            const b = unit(cross(s.f.n, t))
            const pale = vine.bloom && flower < (vine.blooms ?? 0)
            sprig(o, p, t, b, cross(t, b), { kind: 'oval', long: big, hang: 0.3, out: 0.6 }, big, (e) => (pale ? deep(vine.bloom!, 0.35 + 0.5 * e) : colour(k, g - 0.12 + 0.3 * e)), 0.35, plain)
          },
        })
      }
    }
  return out
}
/** They come in this order, as far as `long` at the most. */
function climber(bits: Bit[], long: number, from: number): Climber {
  const list = bits.filter((b) => b.cost <= long).sort((a, b) => a.cost - b.cost)
  const shape = new Shape()
  const when: number[] = []
  for (const b of list) {
    b.draw(shape)
    for (let k = 0; k < b.tris; k++) when.push(from + (1 - from) * (b.cost / long) ** 0.85)
  }
  return { shape, from: Float32Array.from(when) }
}
/** As much of a shape as is there now: its first triangles, and their corners only. */
function some(c: Climber, now: number): Shape | null {
  let n = 0
  while (n < c.from.length && c.from[n] <= now) n++
  if (!n) return null
  const [s, o] = [c.shape, new Shape()]
  const to = new Int32Array(s.count).fill(-1)
  for (let k = 0; k < n * 3; k++) {
    const v = s.i[k]
    if (to[v] < 0) to[v] = o.vertex(s.p[v * 3], s.p[v * 3 + 1], s.p[v * 3 + 2], [s.c[v * 3], s.c[v * 3 + 1], s.c[v * 3 + 2]], 0)
    o.i.push(to[v])
  }
  return o
}

// ───────────────────────────── what will grow ─────────────────────────────

/** Whose neglect it grows by: a thing's place in `items`, or the ground's (−1). */
type Sprout = Spot & { own: number; from: number }
type Growing = { sorts: { item: Item; spots: Sprout[] }[]; climbs: (Climber & { own: number; item: Item })[] }

/** Where rain is rare. */
const DRY = new Set(['south', 'island', 'sea', 'desert'])
/** Weeds: a style of nature's, how fine, how often, how big. */
type Weed = [style: string, fine: number, odds: number, from: number, to: number]
const WEEDS: Weed[] = [['meadow', 0.3, 1, 0.55, 0.95], ['tuft', 0.3, 1.2, 0.9, 1.4], ['bracken', 0.3, 0.7, 0.8, 1.2], ['thistles', 0.3, 1, 0.7, 1.05], ['buttercups', 0.3, 0.6, 1, 1.5]] // prettier-ignore
const PARCHED: Weed[] = [['dry', 0.3, 1.6, 0.6, 1], ['tuft', 0.3, 0.8, 0.8, 1.2], ['thistles', 0.3, 1.2, 0.7, 1.05], ['poppies', 0.3, 0.6, 0.9, 1.2]] // prettier-ignore

const VINES: Record<'ivy' | 'creeper' | 'dry' | 'island', Vine> = {
  ivy: { one: shades(hex('#4a7a3a'), 0.4), two: shades(hex('#86a848'), 0.5), mixed: 0.5 },
  // (one that turns red before its time)
  creeper: { one: shades(hex('#6d8a3c'), 0.4), two: shades(hex('#b5502f'), 0.5), mixed: 0.85 },
  dry: { one: shades(hex('#5f7f3c'), 0.4), two: shades(hex('#a5a352'), 0.5), mixed: 0.55 },
  island: { one: shades(hex('#5c8444'), 0.4), two: shades(hex('#8aa352'), 0.5), mixed: 0.4, bloom: shades(hex('#c8387e'), 0.5), blooms: 0.4 },
}
const made = new Map<string, Thing>()
/** One of nature's, as it is for whoever looks from across the place. */
function plant(style: string, seed: number, fine: number, set: Record<string, unknown> = {}): { recipe: Item['recipe']; thing: Thing } {
  const r = surprise(nature, seed, { style })
  const recipe = { ...r, values: nature.settle!({ ...r.values, ...set } as typeof r.values) }
  const key = `${style} ${seed} ${fine} ${JSON.stringify(set)}`
  let thing = made.get(key)
  if (!thing) {
    if (made.size > 60) made.clear()
    made.set(key, (thing = grow(recipe.values, r.seed, fine)))
  }
  return { recipe, thing }
}
/** Tall grass, broad enough to be seen from across the place: a dark foot, and blades that lean out of it. */
function tall(c: string, tip: string, seed: number): { recipe: Item['recipe']; thing: Thing } {
  const s = new Shape()
  const d = dice(seed).of('tall')
  const [low, high] = [new Color(c), new Color(tip)]
  for (let k = 0; k < 9; k++) {
    const [a, r, h] = [k * 2.4 + d.in(-0.4, 0.4), 0.1 * Math.sqrt(k / 9), d.in(0.17, 0.3) * (1 - 0.025 * k)]
    const [x, z, lean, half, t] = [Math.sin(a), Math.cos(a), d.in(0.05, 0.15), d.in(0.015, 0.024), d.in(0.85, 1.12)]
    const foot = [low.r * 0.5, low.g * 0.52, low.b * 0.5] as V3
    s.tri(
      s.vertex(x * r - z * half, 0, z * r + x * half, foot, 0),
      s.vertex(x * r + z * half, 0, z * r - x * half, foot, 0),
      s.vertex(x * (r + lean), h, z * (r + lean), [high.r * t, high.g * t, high.b * t], 0),
    )
  }
  const recipe = { ...surprise(nature, seed, { style: 'tuft' }), seed }
  return {
    recipe,
    thing: { parts: { blade: { is: 'leaf', shape: s, material: thinMaterial(false), soft: { centre: [0, -60, 0], radii: [60, 60, 60], k: 0.9 } } }, size: [0.25, 0.3, 0.25], sway: { blade: 0.05 } },
  }
}

const cache = new WeakMap<readonly Item[], { seed: number; all: Growing }>()
/** All that will ever grow here. */
function* planned(plan: Place, seed: number): Generator<void, Growing> {
  const fresh = plan.fresh ?? plan.items
  const was = cache.get(fresh)
  if (was?.seed === seed) return was.all
  const g = plan.ground!
  const d = dice(seed).of('grown')
  const dry = DRY.has(plan.theme.id)
  const room = plan.tris * MOST_GROWN
  /** (the water, the rim and the paths, whatever stands there) */
  const open = bare({ ...plan, items: [] }, g)
  const all = bare({ ...plan, items: fresh }, g)
  const doors = fresh.flatMap((i) =>
    i.recipe.engine === 'buildings' || i.recipe.engine === 'lines'
      ? i.spots.flatMap((s) => (i.thing.marks ?? []).filter((m) => m.kind === 'door').map((m) => ({ at: markAt(s, m), yaw: s.yaw + (m.turn ?? 0), half: (m.room?.[0] ?? 0.5) + 0.2 })))
      : [],
  )
  /** the way in and out of a door, and where someone stands */
  const used = (x: number, z: number, r = 0) =>
    doors.some((q) => {
      const [a, b] = [x - q.at[0], z - q.at[2]]
      const [u, v] = [a * Math.cos(q.yaw) - b * Math.sin(q.yaw), a * Math.sin(q.yaw) + b * Math.cos(q.yaw)]
      return Math.abs(u) < q.half + r && v > -1.6 && v < 1.1 + r
    }) || plan.people.some((w) => [w.at, ...(w.way ?? [])].some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.4 + r))
  const boxes = fresh.flatMap((i, own) => (SOFTS.has(i.what) ? [] : i.spots.flatMap((s) => (i.thing.solids ?? []).filter((q) => q.at[1] - q.half[1] < 0.5).map((q) => ({ own, s, q })))))
  const inside = (x: number, z: number, but: number) =>
    boxes.some(({ own, s, q }) => {
      if (own === but) return false
      const [k, a, b] = [s.scale ?? 1, x - s.at[0], z - s.at[1]]
      const [u, v] = [(a * Math.cos(s.yaw) - b * Math.sin(s.yaw)) / k, (a * Math.sin(s.yaw) + b * Math.cos(s.yaw)) / k]
      return Math.abs(u - q.at[0]) < q.half[0] + 0.05 && Math.abs(v - q.at[2]) < q.half[2] + 0.05
    })

  // ── each thing from its sides: where its feet are, its eaves, and what may climb it ──
  const feet: { x: number; z: number; own: number; good: number }[] = []
  const eaves: { x: number; y: number; z: number; own: number; good: number }[] = []
  const walls: { own: number; bits: Bit[]; long: number; from: number }[] = []
  const homes = fresh.flatMap((i, own) => (i.what === 'house' ? [own] : []))
  // (one house is nearly swallowed, the others have a side of it or less: all alike is a pattern, not a place)
  const first = d.of('first').pick(homes.length ? homes : [-1])
  for (const [own, i] of fresh.entries()) {
    const house = i.what === 'house'
    if (!house && !['yard', 'fence', 'seat', 'thing'].includes(i.what)) continue
    const q = d.of(`thing ${own}`)
    // (what falls off it some day holds nothing up)
    const t = house ? i.thing : wear(i.thing, 0, 1, i.recipe.seed)
    const cell = house ? 0.13 : 0.05
    const sides = sidesOf(t, cell, house)
    for (const [k, s] of sides.entries()) {
      const step = house ? 0.32 : 0.24
      for (let u = s.u0 + step / 2; u < -s.u0; u += step) {
        const x = Math.floor((u + q.in(-0.4, 0.4) * step - s.u0) / cell)
        if (x < 0 || x >= s.nu) continue
        let far = -Infinity
        for (let y = 0; y * cell < 0.4; y++) if (s.is[y * s.nu + x] !== SOFT) far = Math.max(far, s.far[y * s.nu + x])
        const good = q()
        if (far > 0)
          for (const p of i.spots) {
            const [a, , b] = markAt(p, { kind: 'top', at: at(s.f, s.u0 + (x + 0.5) * cell, 0, far + q.in(0.03, 0.16)) })
            if (open(a, b).hard > 0.1 && !used(a, b, 0.12) && !inside(a, b, own))
              feet.push({ x: a, z: b, own, good: good + (Math.hypot(a - g.mid[0], b - g.mid[1]) > Math.hypot(p.at[0] - g.mid[0], p.at[1] - g.mid[1]) + 0.3 && house ? 0.45 : 0) })
          }
        // (the lowest edge of a roof over it, if it is low enough for a seed to come by)
        if (!house) continue
        for (let y = Math.ceil(1.9 / cell); y < s.nv; y++) {
          const c = y * s.nu + x
          if (s.is[c] !== ROOF && !(s.is[c] === TRIM && s.is[c + s.nu] === ROOF)) continue
          while (y + 1 < s.nv && s.far[(y + 1) * s.nu + x] > s.far[c] - 0.06) y++
          const [a, b, e] = markAt(i.spots[0], { kind: 'top', at: at(s.f, s.u0 + (x + 0.5) * cell, (y + 0.4) * cell, s.far[c] - 0.09) })
          eaves.push({ x: a, y: b, z: e, own, good: good * (0.4 + b * 0.16) })
          break
        }
      }
      const vine = VINES[dry ? (plan.theme.id === 'island' ? 'island' : 'dry') : own === first || !q.of('vine').yes(0.25) ? 'ivy' : 'creeper']
      if (house) {
        const shut = (u: number, v: number) =>
          (t.marks ?? []).some(
            (m) => m.kind === 'door' && v < 2.75 && Math.abs(u - m.at[0] * s.f.u[0] - m.at[2] * s.f.u[2]) < (m.room?.[0] ?? 0.55) + 0.35 && m.at[0] * s.f.n[0] + m.at[2] * s.f.n[2] > 0.2,
          )
        const much = own === first ? [1, 0.75, 0.25, 0.75][k] : q.yes([0.75, 0.45, 0.1, 0.45][k]) ? q.in(0.3, 0.62) : 0
        if (much)
          walls.push({ own, bits: climbing(s, 0.4, true, q.of(`climb ${k}`), shut, vine, own === first ? 4 : 2, seed + own * 7 + k), long: much * 13, from: own === first ? 0.2 : q.in(0.26, 0.42) })
      } else if (q.yes(i.what === 'fence' ? 0.85 : k ? 0.3 : 0.5))
        walls.push({ own, bits: climbing(s, 0.2, false, q.of(`climb ${k}`), () => false, vine, i.what === 'fence' ? 4 : 2, seed + own * 7 + k), long: q.in(1, 2.4), from: q.in(0.25, 0.5) })
    }
    yield
  }
  const sorts: Growing['sorts'] = []
  const sort = (what: string, p: ReturnType<typeof plant>) => {
    const item: Item = { what, ...p, spots: [] }
    const s = { item, spots: [] as Sprout[], tris: thingTris(p.thing) }
    sorts.push(s)
    return s
  }

  // ── climbers, as far as all of them together may go ──
  const each = (w: (typeof walls)[number]) => (fresh[w.own].what === 'house' ? 1 : fresh[w.own].spots.length)
  const costs = walls.flatMap((w) => w.bits.map((b) => [b.cost / w.long, b.tris * each(w)])).sort((a, b) => a[0] - b[0])
  let [less, sum] = [1, 0]
  for (const [c, n] of costs) {
    if (c > 1) break
    if ((sum += n) > room * SHARE.climb) {
      less = c
      break
    }
  }
  const climbs = walls.flatMap((w) => {
    const c = climber(w.bits, w.long * less, w.from)
    if (!c.from.length) return []
    const i = fresh[w.own]
    return [{ ...c, own: w.own, item: { what: 'climber', recipe: i.recipe, thing: { parts: {}, size: i.thing.size }, spots: i.spots } }]
  })
  yield

  // ── weeds at the feet of what stands, thick here and thin there ──
  const w = d.of('weeds')
  const kinds = (dry ? PARCHED : WEEDS).map((k) => ({ k, s: sort('weed', plant(k[0], 5 + (Math.abs(seed) % 3), k[1])) }))
  const grass = (
    dry
      ? [
          ['#6d7a3a', '#a9a552'],
          ['#8a8444', '#c9b56e'],
        ]
      : [
          ['#4c7a32', '#86a848'],
          ['#587c36', '#b0b258'],
        ]
  ).map(([c, tip], k) => sort('weed', tall(c, tip, k)))
  const list = feet.map((f) => ({ ...f, good: f.good * 0.75 + 0.5 * (1 - smoothstep(0.3, 0.65, fbm3(f.x * 0.7, 3, f.z * 0.7, seed + 71, 2))) })).sort((a, b) => a.good - b.good)
  let left = room * SHARE.weeds
  const grown: { s: Sprout; to: Sprout[] }[] = []
  for (const f of list) {
    const some = w.yes(0.16) ? w.pick(kinds, kinds.map((e) => e.k[2])) : null // prettier-ignore
    const s = some ? some.s : w.pick(grass)
    const [a, b] = some ? some.k.slice(3) as [number, number] : [1.3, 2.4] // prettier-ignore
    if (left < s.tris) break
    left -= s.tris
    grown.push({ to: s.spots, s: { at: [f.x, f.z], yaw: w.in(0, 6.28), scale: w.in(a, b), own: f.own, from: 0 } })
  }
  grown.forEach((o, k) => {
    o.s.from = 0.08 + 0.87 * ((k + 1) / grown.length) ** 0.9
    o.to.push(o.s)
  })

  // ── grass in the gutters and on the edges of low roofs ──
  eaves.sort((a, b) => a.good - b.good)
  const up = Math.min(eaves.length, Math.floor((room * SHARE.eaves) / grass[0].tris))
  for (let k = 0; k < up; k++) {
    const e = eaves[k]
    w.pick(grass).spots.push({ at: [e.x, e.z], y: e.y, yaw: w.in(0, 6.28), scale: w.in(0.9, 1.7), own: e.own, from: 0.35 + 0.6 * ((k + 1) / up) })
  }

  // ── brambles, and a young tree or two: by a wall, in the open, never where one goes ──
  left = room * (1 - SHARE.climb - SHARE.weeds - SHARE.eaves)
  const b = d.of('brambles')
  const tree = sort('young tree', plant(b.pick(plan.theme.trees.filter((q) => !['cypress', 'winter', 'joshua', 'baobab'].includes(q))), 3 + (Math.abs(seed) % 5), 0.3, { life: 'sapling' }))
  const thorn = sort('bramble', plant(dry ? 'oleander' : 'wild-bush', 2 + (Math.abs(seed) % 4), 0.3))
  const stand = (o: typeof tree, from: number, r: number, scale: number, wall: number) => {
    if (left < o.tris) return
    let [best, least]: [[number, number] | null, number] = [null, Infinity]
    for (let k = 0; k < 90; k++) {
      const [a, far] = [b.in(0, 6.283), Math.sqrt(b()) * (g.r - r - 0.3)]
      const [x, z] = [g.mid[0] + Math.sin(a) * far, g.mid[1] + Math.cos(a) * far]
      const s = all(x, z)
      if (s.hard < r * 1.05 || s.path < r * 0.8 || used(x, z, r)) continue
      if (sorts.some((q) => (q === tree || q === thorn) && q.spots.some((e) => Math.hypot(e.at[0] - x, e.at[1] - z) < r + 1.2))) continue
      // (as near a wall as `wall` says, and where it is seen)
      const cost = Math.abs(s.hard - wall) + Math.max(0, -z) * 0.12 + b() * 0.8
      if (cost < least) [best, least] = [[x, z], cost]
    }
    if (!best) return
    left -= o.tris
    o.spots.push({ at: best, yaw: b.in(0, 6.28), scale, own: -1, from })
  }
  stand(thorn, 0.45, 0.6, b.in(0.95, 1.2), 0.5)
  stand(tree, 0.55, 0.7, b.in(0.95, 1.2), 0.9)
  stand(thorn, 0.62, 0.6, b.in(1, 1.35), 0.5)
  for (let k = 0; k < 8; k++) stand(k === 2 ? tree : thorn, 0.7 + 0.03 * k, 0.6, b.in(0.8, 1.3), k % 2 ? 2.5 : 0.5)

  const out: Growing = { sorts: sorts.filter((s) => s.spots.length), climbs }
  cache.set(fresh, { seed, all: out })
  return out
}
const SOFTS = new Set(['bush', 'flower', 'low', 'plant', 'pads', 'tree'])

/** What has grown over a place as it is kept now (`plan.kept`). It is scenery: nobody bumps into it, sits on it or works at it, and
 *  it is not in `plan.items`. It is made a thing at a time, so that a page may rest between two. */
export function* overgrown(plan: Place, seed: number): Generator<void, Item[]> {
  const { kept } = plan
  if (!plan.ground || !kept) return []
  const wild = (own: number) => leftOf((own < 0 ? kept.all : stateOf(kept, own)).left, 'clear')
  if (![-1, ...plan.items.keys()].some((n) => wild(n) > 0)) return []
  const g = yield* planned(plan, seed)
  const out: Item[] = []
  for (const { item, spots } of g.sorts) {
    // (each is small as it comes, and grows)
    const now = spots.filter((s) => wild(s.own) >= s.from).map(({ own, from, ...s }): Spot => ({ ...s, scale: (s.scale ?? 1) * (0.55 + 0.45 * smoothstep(0, 0.3, wild(own) - from)) }))
    if (now.length) out.push({ ...item, spots: now })
  }
  for (const c of g.climbs) {
    const shape = some(c, wild(c.own))
    if (shape) out.push({ ...c.item, thing: { ...c.item.thing, parts: { leaves: { is: 'leaf', shape, material: leafMaterial(true) } }, sway: { leaves: 0.02 } } })
    yield
  }
  return out
}
