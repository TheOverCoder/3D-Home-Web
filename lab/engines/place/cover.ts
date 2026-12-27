import * as THREE from 'three'
import { fbm3, sculptMaterial, smoothstep, Shape, type V3 } from '../../../src/lib/sculpt'
import { partGeometry } from '../../../src/models/structures'
import { dice } from '../base/dice'
import { thinMaterial } from '../nature/kit'
import { blades, pebble } from '../nature/land'
import { edgeOf, type Ground, type Place } from './engine'

// What covers a place's ground close by: tufts of its own grass, thick in patches and at a path's edge, and a few small
// stones. Each kind is one draw; nothing grows on a path, a bed, water, a paved square or under what stands.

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
/** How far a place on the ground is from all that is not grass (metres; under 0: on it), and from a path's edge. */
export function bare(plan: Place, g: Ground): (x: number, z: number) => { clear: number; path: number } {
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
    let clear = Math.min(path, g.r - Math.hypot(x - g.mid[0], z - g.mid[1]) - 0.15)
    if (g.square) clear = Math.min(clear, Math.hypot(x, z) - g.square)
    for (const b of g.beds) clear = Math.min(clear, box(x, z, { x: b.at[0], z: b.at[1], w: b.half[0], d: b.half[1], yaw: b.yaw }))
    if (g.water) {
      const [u, v] = [x - g.water.at[0], z - g.water.at[1]]
      const [c, s] = [Math.cos(g.water.yaw), Math.sin(g.water.yaw)]
      const [e, f] = [(u * c - v * s) / g.water.r[0], (u * s + v * c) / g.water.r[1]]
      clear = Math.min(clear, (Math.hypot(e, f) / edgeOf(Math.atan2(f, e), g.water.bends) - 1) * Math.min(...g.water.r) - 0.1)
    }
    if (clear > -0.05) for (const b of solid) clear = Math.min(clear, box(x, z, b))
    return { clear, path }
  }
}
type One = { x: number; z: number; turn: number; size: number; c: V3 }
/** All of a kind as one mesh, each in its own colour. */
function mesh(list: readonly One[], one: Shape, grass: boolean): THREE.Mesh {
  const all = new Shape()
  for (const o of list) {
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
/** The meshes of it, `most` tufts in all. */
export function covered(plan: Place, g: Ground, seed: number, most = 1500): THREE.Mesh[] {
  const d = dice(seed).of('cover')
  const at = bare(plan, g)
  const [a, b, path] = [g.a, g.b, g.path].map((c) => new THREE.Color(c))
  // (sand has little grass and more stones)
  const sandy = a.r > a.g * 1.03
  const step = Math.sqrt((Math.PI * g.r * g.r) / most) * (sandy ? 1.5 : 0.86)
  const tufts: One[] = []
  const stones: One[] = []
  const put = (to: One[], x: number, z: number, size: number, c: THREE.Color) => {
    const k = d.in(0.88, 1.14)
    to.push({ x, z, turn: d() * 6.283, size, c: [c.r * k, c.g * k, c.b * k] })
  }
  for (let u = -g.r; u < g.r; u += step)
    for (let v = -g.r; v < g.r; v += step) {
      const [x, z] = [g.mid[0] + u + d() * step, g.mid[1] + v + d() * step]
      const s = at(x, z)
      if (s.clear < 0.05) {
        if (s.path < -0.1 && s.path > -0.4 && d.yes(0.05)) put(stones, x, z, d.in(0.25, 0.6), path)
        continue
      }
      const thick = smoothstep(0.34, 0.6, fbm3(x * 0.3, 5, z * 0.3, seed + 31, 2))
      const verge = 1 - smoothstep(0.1, 0.7, s.clear)
      if (d.yes(0.16 + 0.75 * thick + 0.4 * verge)) put(tufts, x, z, d.in(0.55, 1.05) * (1 + 0.3 * thick), a.clone().lerp(b, d()))
      else if (d.yes((sandy ? 0.16 : 0.03) + 0.08 * verge)) put(stones, x, z, d.in(0.3, 1) ** 1.6 + 0.15, path)
    }
  return [
    [tufts, blades()],
    [stones, pebble()],
  ].flatMap(([list, one]) => ((list as One[]).length ? [mesh(list as One[], one as Shape, list === tufts)] : []))
}
