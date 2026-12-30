import * as THREE from 'three'
import { fbm3, sculptMaterial, smoothstep, Shape, type V3 } from '../../../src/lib/sculpt'
import { partGeometry } from '../../../src/models/structures'
import { dice } from '../base/dice'
import { thinMaterial } from '../nature/kit'
import { blades, pebble } from '../nature/land'
import { edgeOf, type Ground, type Place } from './engine'

// What covers a place's ground close by: tufts of its own grass, thick in patches and at a path's edge, and a few small
// stones. Each kind is one draw; nothing grows on a path, a bed, water, a paved square or under what stands, as long as
// somebody weeds: where nobody does the grass is high, and comes through the paths and the beds.

const off = (x: number, z: number, line: readonly [number, number][]) => {
  let near = Infinity
  for (let i = 1; i < line.length; i++) {
    const [[a, b], [c, d]] = [line[i - 1], line[i]]
    const [u, v] = [c - a, d - b]
    const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)))
    near = Math.min(near, Math.hypot(x - a - u * t, z - b - v * t))
  }
  return near
}
/** How far a place on the ground is from all that is not grass (metres; under 0: on it), from a path's edge, and from what
 *  nothing ever grows through (what stands, water, the rim). */
export function bare(plan: Place, g: Ground): (x: number, z: number) => { clear: number; path: number; hard: number } {
  // (a tree's crown is not on the ground, and grass may touch a plant)
  const solid = plan.items.flatMap((i) =>
    i.recipe.engine === 'nature'
      ? []
      : i.spots.filter((s) => (s.y ?? 0) < 0.3).map((s) => ({ x: s.at[0], z: s.at[1], w: i.thing.size[0] * (s.scale ?? 1), d: i.thing.size[2] * (s.scale ?? 1), yaw: s.yaw })),
  )
  const box = (x: number, z: number, b: { x: number; z: number; w: number; d: number; yaw: number }) => {
    const [u, v] = [x - b.x, z - b.z]
    const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)]
    return Math.max(Math.abs(u * c - v * s) - b.w, Math.abs(u * s + v * c) - b.d)
  }
  return (x, z) => {
    let path = Infinity
    for (const p of g.paths) path = Math.min(path, off(x, z, p.line) - p.wide / 2)
    let hard = g.r - Math.hypot(x - g.mid[0], z - g.mid[1]) - 0.15
    let clear = path
    if (g.square) clear = Math.min(clear, Math.hypot(x, z) - g.square)
    for (const b of g.beds) clear = Math.min(clear, box(x, z, { x: b.at[0], z: b.at[1], w: b.half[0], d: b.half[1], yaw: b.yaw }))
    if (g.water) {
      const [u, v] = [x - g.water.at[0], z - g.water.at[1]]
      const [c, s] = [Math.cos(g.water.yaw), Math.sin(g.water.yaw)]
      const [e, f] = [(u * c - v * s) / g.water.r[0], (u * s + v * c) / g.water.r[1]]
      hard = Math.min(hard, (Math.hypot(e, f) / edgeOf(Math.atan2(f, e), g.water.bends) - 1) * Math.min(...g.water.r) - 0.1)
    }
    if (hard > -0.05 && (g.wild || clear > -0.05)) for (const b of solid) hard = Math.min(hard, box(x, z, b))
    return { clear: Math.min(clear, hard), path, hard }
  }
}
type One = { x: number; z: number; turn: number; size: number; c: V3; one: Shape }
/** All of a kind as one mesh, each in its own colour. */
function mesh(list: readonly One[], grass: boolean): THREE.Mesh {
  const all = new Shape()
  for (const o of list) {
    const { one } = o
    const [c, s] = [Math.cos(o.turn) * o.size, Math.sin(o.turn) * o.size]
    const first = all.count
    for (let i = 0; i < one.count; i++) {
      const [x, y, z] = [one.p[i * 3], one.p[i * 3 + 1], one.p[i * 3 + 2]]
      all.vertex(o.x + x * c + z * s, y * o.size - 0.005, o.z - x * s + z * c, [o.c[0] * one.c[i * 3], o.c[1] * one.c[i * 3 + 1], o.c[2] * one.c[i * 3 + 2]], 0)
    }
    for (const i of one.i) all.i.push(first + i)
  }
  // (all of it lit as the ground is: blades lit each by itself are a flicker)
  const soft = { centre: [0, -60, 0] as V3, radii: [60, 60, 60] as V3, k: 0.9 }
  const material = grass ? thinMaterial(false) : { roughness: 0.9 }
  const m = new THREE.Mesh(partGeometry({ shape: all, material, ...(grass ? { soft } : {}) }), sculptMaterial(material))
  m.receiveShadow = true
  return m
}
/** Leaves lying round one place, each two triangles folded along its middle: `n` of them, `long`, their middles `far` from it and
 *  their tips `up`; `lie`: any way they fell, and not all from that place. White-ish: coloured by whoever sets them. */
function rosette(n: number, long: number, wide: number, far: number, up: number, lie: boolean): Shape {
  const s = new Shape()
  const d = dice(9).of(lie ? 'fallen' : 'weed')
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + d.in(-0.3, 0.3)
    const t = lie ? d.in(0, 6.283) : a
    const l = long * d.in(0.75, 1.15)
    const m = lie ? far * Math.sqrt((k + 0.5) / n) : far + l / 2
    const [x, z, u, v] = [Math.sin(a) * m, Math.cos(a) * m, Math.sin(t), Math.cos(t)]
    const at = (p: number, q: number, y: number, light: number) => s.vertex(x + u * p * l + v * q * wide, y, z + v * p * l - u * q * wide, [light, light, light], 0)
    const y = lie ? 0.022 + 0.006 * k : 0.02
    const [foot, tip] = [at(-0.5, 0, y, lie ? 1 : 0.6), at(0.5, 0, y + up * d.in(0.4, 1), 1.12)]
    const [one, two] = [at(0.05, 0.5, y + 0.02 + up * 0.55, 0.88), at(0.05, -0.5, y + 0.02 + up * 0.55, 1.08)]
    s.tri(foot, one, tip)
    s.tri(foot, tip, two)
  }
  return s
}
/** The most tufts and leaves neglect adds (some ten triangles each). */
const WILD = 620
const WILD_SAND = 800
/** Leaves of last autumn, by a wall. */
const FALLEN = ['#c9822f', '#b5562c', '#d9a640', '#8f5a34', '#a8733a']
/** Sand has little grass and more stones. */
const sandyOf = (g: Ground) => {
  const c = new THREE.Color(g.a)
  return c.r > c.g * 1.03
}
/** The meshes of it, `most` tufts in all; sown a strip at a time, so that it may be sown anew while it is looked at. */
export function* sown(plan: Place, g: Ground, seed: number, most = 1500): Generator<void, THREE.Mesh[]> {
  const d = dice(seed).of('cover')
  const w = d.of('wild')
  const [dry, green] = ['#b3a566', sandyOf(g) ? '#4c6c2c' : '#5f7d38'].map((c) => new THREE.Color(c))
  const wild = smoothstep(0.1, 1, g.wild ?? 0)
  const at = bare(plan, g)
  const [a, b, path] = [g.a, g.b, g.path].map((c) => new THREE.Color(c))
  const sandy = sandyOf(g)
  const step = Math.sqrt((Math.PI * g.r * g.r) / most) * (sandy ? 1.5 : 0.86)
  const [blade, stone, weed, leaves] = [blades(), pebble(), rosette(6, 0.19, 0.075, 0.015, 0.11, false), rosette(5, 0.14, 0.09, 0.32, 0.02, true)]
  const tufts: One[] = []
  const stones: One[] = []
  const put = (to: One[], x: number, z: number, size: number, c: THREE.Color) => {
    const k = d.in(0.88, 1.14)
    to.push({ x, z, turn: d() * 6.283, size, c: [c.r * k, c.g * k, c.b * k], one: to === tufts ? blade : stone })
  }
  /** what comes where nobody weeds: from which neglect, how much it is wanted, and the tuft it stands instead of */
  const wilds: { from: number; one: One; grows: number; instead?: One }[] = []
  for (let u = -g.r; u < g.r; u += step) {
    yield
    for (let v = -g.r; v < g.r; v += step) {
      const [x, z] = [g.mid[0] + u + d() * step, g.mid[1] + v + d() * step]
      const s = at(x, z)
      const had = tufts.length
      if (s.clear < 0.05) {
        if (s.path < -0.1 && s.path > -0.4 && d.yes(0.05)) put(stones, x, z, d.in(0.25, 0.6), path)
      } else {
        const thick = smoothstep(0.34, 0.6, fbm3(x * 0.3, 5, z * 0.3, seed + 31, 2))
        const verge = 1 - smoothstep(0.1, 0.7, s.clear)
        if (d.yes(0.16 + 0.75 * thick + 0.4 * verge)) put(tufts, x, z, d.in(0.55, 1.05) * (1 + 0.3 * thick), a.clone().lerp(b, d()))
        else if (d.yes((sandy ? 0.16 : 0.03) + 0.08 * verge)) put(stones, x, z, d.in(0.3, 1) ** 1.6 + 0.15, path)
      }
      if (!wild) continue
      // Where nobody weeds, higher grass in its place, and through a path's joints and over an old bed. Each place asks the dice the
      // same whatever the neglect: more of it is only ever more.
      const rank = smoothstep(0.42, 0.62, fbm3(x * 0.45, 9, z * 0.45, seed + 57, 2))
      const hard = s.clear < 0.05
      for (let k = 0; k < (sandy ? 5 : 3); k++) {
        const [odds, dx, dz, turn, big, flat, c1, c2, c3] = Array.from({ length: 9 }, () => w())
        // (thick where it is rank, creeping in from a path's edges, a few everywhere)
        const edge = hard ? smoothstep(-0.5, 0.05, s.clear) * 0.35 : 0
        const much = (hard ? 0.03 + 0.95 * rank + edge : k ? 0.4 * rank + (sandy ? 0.1 : 0) : 0.35 + 0.55 * rank) * (k ? 0.8 : 1)
        if (odds >= much) continue
        const far = step * (sandy ? 0.9 : 1.2)
        const [px, pz] = k ? [x + (dx - 0.5) * far, z + (dz - 0.5) * far] : [x, z]
        if (s.hard < (k ? far * 0.7 : 0) + 0.05) continue
        const low = flat < (hard ? 0.5 : 0.25)
        const c = a.clone().lerp(b, c1).lerp(green, (sandy ? 0.78 : 0.5) + (sandy ? 0.22 : 0.3) * c2).lerp(dry, c3 ** 2 * (low ? 0.15 : 0.6)) // prettier-ignore
        const one = { x: px, z: pz, turn: turn * 6.283, size: (0.7 + 0.5 * big) * (low ? 1.1 : 1.25) * (sandy ? 1.2 : 1), c: [c.r, c.g, c.b] as V3, one: low ? weed : blade }
        wilds.push({ from: odds / much, one, grows: hard ? 0.6 * rank : 0.9 * rank, instead: k || tufts.length === had ? undefined : tufts[had] })
      }
      // (leaves of last autumn, blown together where a wall stops them)
      const [odds, turn, tone, big] = [w(), w(), w(), w()]
      const rim = g.r - Math.hypot(x - g.mid[0], z - g.mid[1])
      const much = 0.55 * smoothstep(0.35, 0.55, fbm3(x * 0.5, 2, z * 0.5, seed + 91, 2))
      if (s.hard > 0.12 && s.hard < 0.75 && rim > 0.9 && odds < much) {
        const c = new THREE.Color(FALLEN[Math.floor(tone * FALLEN.length)])
        wilds.push({ from: odds / much, one: { x, z, turn: turn * 6.283, size: 0.9 + 0.6 * big, c: [c.r, c.g, c.b], one: leaves }, grows: 0 })
      }
    }
  }
  // (no more of it than a phone can bear: what would come last never does)
  wilds.sort((p, q) => p.from - q.from)
  const gone = new Set<One>()
  const share = wild * Math.min(wilds.length, sandy ? WILD_SAND : WILD)
  wilds.slice(0, Math.round(share)).forEach(({ one, grows, instead }) => {
    if (instead) gone.add(instead)
    tufts.push({ ...one, size: one.size * (1 + grows * wild) })
  })
  if (gone.size) tufts.splice(0, tufts.length, ...tufts.filter((t) => !gone.has(t)))
  yield
  return [tufts, stones].flatMap((list) => (list.length ? [mesh(list, list === tufts)] : []))
}
/** The same in one go. */
export function covered(plan: Place, g: Ground, seed: number): THREE.Mesh[] {
  const all = sown(plan, g, seed)
  for (;;) {
    const r = all.next()
    if (r.done) return r.value
  }
}
