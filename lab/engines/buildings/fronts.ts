import type { V3 } from '../../../src/lib/sculpt'
import { flowerBox, rail, type RailLook } from './dress'
import type { Built, House } from './house'
import { as, at, bar, dark, mix, plate, stick, turned, type Frame, type P2 } from './mesh'
import { bargeboard, coverFace, coverLook, ridgeCap, roofOf, slab, type Cover } from './roof'

// What stands before a building's front or on its roof: porches and verandas, balconies, dormers, a shop's sign, a stepped
// gable, a dome. Each is worked out from the wall it belongs to.

/** Which quarter turn looks the way a wall does. */
const turnOf = (f: Frame) => (f.n[2] > 0.5 ? 0 : f.n[0] > 0.5 ? 1 : f.n[2] < -0.5 ? 2 : 3)

export type PorchPlan = { u0: number; u1: number; depth: number; /** the roof's height at the wall */ y: number; gable: boolean; posts: boolean; deck: number }
/** The roof of a porch, told to the building first: no window is let into the wall behind it. */
export function porchRoof(h: House, b: Built, wall: number, p: PorchPlan, cover: Cover, color: V3, main: Built): Built {
  const f = b.sides[wall].f
  const t = turnOf(f)
  const wide = (p.u1 - p.u0) / 2
  const mid = (p.u0 + p.u1) / 2
  const slope = cover === 'thatch' || cover === 'tile' ? 0.42 : 0.34
  // (a gable runs back under the building's own roof as far as it takes to be inside it)
  const up = p.gable ? wide * 0.8 : 0
  const back = p.gable ? 0.3 + Math.max(0, (p.y + up - main.top) / Math.max(0.2, main.roof.slope)) : 0.02
  const c = at(f, mid, 0, (p.depth - back) / 2)
  const eave = p.gable ? p.y : p.y - p.depth * slope
  const A = p.gable ? (p.depth + back) / 2 : wide
  const B = p.gable ? wide : (p.depth + back) / 2
  const across = t % 2 === 1
  const v: Built = {
    ...b,
    id: 'porch',
    x: c[0],
    z: c[2],
    hw: across ? (p.depth + back) / 2 : wide,
    hd: across ? wide : (p.depth + back) / 2,
    foot: eave - 0.05,
    top: eave,
    cuts: [],
    open: 'none',
    door: undefined,
    n: 0,
    roof: { kind: p.gable ? 'gable' : 'shed', turn: p.gable ? t + 1 : t, slope: p.gable ? 0.8 : slope, over: 0.16, ends: p.gable ? [0.2, 0] : [0.14, 0.14], cover, color },
    shape: roofOf({ kind: p.gable ? 'gable' : 'shed', turn: p.gable ? t + 1 : t, slope: p.gable ? 0.8 : slope, over: 0.16, ends: p.gable ? [0.2, 0] : [0.14, 0.14], x: c[0], z: c[2], A, B, eave, thick: cover === 'thatch' ? 0.2 : 0.09 }), // prettier-ignore
    air: true,
  }
  h.list.push(v)
  return v
}
/** The porch itself: its floor, its posts and rails, and the roof over it. */
export function porch(h: House, b: Built, wall: number, roof: Built, p: PorchPlan, kind: RailLook, doorU: number, doorHalf: number, foot = 0) {
  const f = b.sides[wall].f
  const { put, look } = h
  const s = put.trim
  const t = roof.shape.spec.thick
  const q = coverLook(roof.roof.cover, roof.roof.color, 0.85)
  const plain = ['metal', 'boards', 'turf', 'glass'].includes(roof.roof.cover)
  slab(put.roof, roof.shape.faces, t, dark(mix(look.trim, look.wood, 0.4), 0.8), look.trim, plain ? q.color : dark(q.color, 0.5), plain ? 1 : 0)
  const gone = (v: V3) => h.inside(roof, v[0], v[1], v[2])
  for (const g of roof.shape.faces) coverFace(put.roof, g, t, q, h.d.of('porch tiles'), gone)
  for (const l of roof.shape.ridges) ridgeCap(put.roof, l[0], l[1], t + 0.02, q)
  if (roof.roof.cover !== 'thatch')
    for (const e of roof.shape.rakes) if ((e.end === -1 ? roof.shape.spec.ends[0] : roof.shape.spec.ends[1]) > 0.02) bargeboard(s, e, roof.shape.spec.turn, t, 0.11, look.trim, 0, look.trim)
  const eave = roof.top
  const line = p.depth - 0.1
  const [a, z] = [p.u0 + 0.1, p.u1 - 0.1]
  const c = look.trim
  if (p.gable) {
    // the gable's own boards, behind its edge
    const w = (p.u1 - p.u0) / 2
    const m = (p.u0 + p.u1) / 2
    plate(s, f, [[m - w, eave], [m + w, eave], [m, eave + w * 0.8]], line - 0.03, line + 0.03, mix(look.trim, look.upper, 0.6)) // prettier-ignore
    bar(s, f, m - w, m + w, eave - 0.14, eave + 0.03, line - 0.06, line + 0.06, c)
    for (const u of [a, z]) bar(s, f, u - 0.05, u + 0.05, eave - 0.14, eave + 0.01, 0, line, c)
  } else bar(s, f, p.u0 + 0.02, p.u1 - 0.02, eave - 0.1, eave + 0.07, line - 0.06, line + 0.05, c)
  if (!p.posts) {
    // held by brackets from the wall
    for (const u of [a, z]) {
      bar(as(put, 'trim', 'wood'), f, u - 0.04, u + 0.04, eave - 0.75, eave - 0.05, 0, 0.08, look.wood, 'k')
      stick(as(put, 'trim', 'wood'), at(f, u, eave - 0.68, 0.04), at(f, u, eave - 0.06, line - 0.02), 0.04, look.wood)
    }
    return
  }
  if (p.deck > 0.05) {
    bar(foot ? as(put, 'trim', 'wood') : put.stone, f, p.u0, p.u1, foot, p.deck - 0.05, 0, p.depth - 0.04, foot ? look.wood : dark(look.stone, 0.92), foot ? '' : 'b', foot ? 0 : 0.8)
    bar(as(put, 'trim', 'wood'), f, p.u0 - 0.04, p.u1 + 0.04, p.deck - 0.05, p.deck - 0.012, 0, p.depth + 0.02, mix(look.wood, look.trim, 0.2), 'k')
  }
  const y0 = p.deck > 0.05 ? p.deck - 0.02 : 0
  const n = Math.max(2, Math.round((z - a) / 2) + 1)
  let us = Array.from({ length: n }, (_, k) => a + ((z - a) * k) / (n - 1))
  us = us.filter((u, i) => i === 0 || i === n - 1 || Math.abs(u - doorU) > doorHalf + 0.2)
  // (a wide porch keeps two posts by its door)
  if (z - a > 4 && us.length < 4) us.push(...[doorU - doorHalf - 0.35, doorU + doorHalf + 0.35].filter((u) => u > a + 0.6 && u < z - 0.6))
  us.sort((i, j) => i - j)
  for (const u of us) {
    bar(s, f, u - 0.06, u + 0.06, y0, eave - 0.05, line - 0.06, line + 0.06, c, 'b')
    bar(s, f, u - 0.09, u + 0.09, y0, y0 + 0.16, line - 0.09, line + 0.09, c, 'b')
    bar(s, f, u - 0.085, u + 0.085, eave - 0.24, eave - 0.09, line - 0.085, line + 0.085, c)
    for (const m of [-1, 1]) if (u + m * 0.4 > a - 0.05 && u + m * 0.4 < z + 0.05) stick(s, at(f, u + m * 0.02, eave - 0.52, line), at(f, u + m * 0.42, eave - 0.06, line), 0.028, c, false)
  }
  if (p.deck < 0.3 && !(p.deck > 0.05 && p.u1 - p.u0 > 3)) return
  for (let i = 0; i + 1 < us.length; i++) {
    if (us[i] < doorU + doorHalf && us[i + 1] > doorU - doorHalf) continue
    rail(s, at(f, us[i], y0, line), at(f, us[i + 1], y0, line), 0.85, kind, c)
  }
  for (const u of [a, z]) rail(s, at(f, u, y0, 0), at(f, u, y0, line), 0.85, kind, c)
}

/** A balcony on brackets, its floor at `y`. */
export function balcony(h: House, f: Frame, u: number, half: number, y: number, kind: RailLook, flowers: boolean, stony: boolean, jetty = 0) {
  const { put, look } = h
  const s = put.trim
  const out = 0.95 + jetty
  bar(stony ? put.stone : as(put, 'trim', 'wood'), f, u - half, u + half, y - 0.13, y, 0, out, stony ? look.stone : look.wood, '', stony ? 0.3 : 0)
  for (const m of [-0.75, 0.75]) {
    const x = u + half * m
    if (stony)
      plate(put.stone, { ...f, o: at(f, x, 0, 0), u: f.n, n: [-f.u[0], 0, -f.u[2]] }, [[0, y - 0.6], [0.7, y - 0.13], [0, y - 0.13]], -0.08, 0.08, dark(look.stone, 0.95), '', 0.3) // prettier-ignore
    else {
      stick(as(put, 'trim', 'wood'), at(f, x, y - 0.75, 0.02), at(f, x, y - 0.12, out * 0.8), 0.05, look.wood)
      bar(as(put, 'trim', 'wood'), f, x - 0.05, x + 0.05, y - 0.8, y - 0.12, 0, 0.07, look.wood)
    }
  }
  const c = stony ? [0.03, 0.03, 0.035] as V3 : look.trim // prettier-ignore
  const e = out - 0.05
  const thin = stony ? 0.022 : 0.035
  const bars = stony ? as(put, 'trim', 'iron') : s
  for (const x of [u - half + 0.05, u + half - 0.05]) {
    if (!stony) bar(s, f, x - 0.05, x + 0.05, y - 0.02, y + 1, e - 0.05, e + 0.05, c, 'b')
    rail(bars, at(f, x, y - 0.01, 0), at(f, x, y - 0.01, e), 0.9, kind, c, thin)
  }
  rail(bars, at(f, u - half + 0.05, y - 0.01, e), at(f, u + half - 0.05, y - 0.01, e), 0.9, kind, c, thin)
  if (flowers) flowerBox(h, { ...f, o: at(f, 0, 0, e) }, u, half * 0.7, y + 0.9, 0, true)
}

/** Windows standing in a roof's slopes, each with a little roof of its own. */
export function dormers(h: House, b: Built, n: number, cover: Cover, color: V3) {
  const spec = b.shape.spec
  const sides = spec.turn % 2 ? [spec.turn % 4, (spec.turn + 2) % 4] : [0]
  for (const w of sides) {
    const wall = b.upperSides[w]
    const f = wall.f
    const steep = spec.kind === 'mansard' || spec.kind === 'gambrel'
    const inset = steep ? 0.12 : 0.42
    const run = wall.half * 2 - (spec.kind === 'hip' ? spec.B * 1.1 : spec.kind === 'half' ? spec.B * 0.5 : 0.7)
    const count = Math.min(n, Math.floor(run / 1.75))
    for (let k = 0; k < count; k++) {
      const u = -run / 2 + (run * (k + 0.5)) / count
      const p = at(f, u, 0, -inset)
      const yf = b.shape.high(p[0], p[2])
      const half = 0.6
      const tall = steep ? 1.3 : 1.15
      const slope = 0.75
      const crest = yf + tall + half * slope
      if (crest > b.shape.top - 0.12) continue
      let back = inset
      while (back < 6 && b.shape.high(...flatAt(f, u, -back)) < crest + 0.12) back += 0.1
      if (back >= 6) continue
      if (h.covered(b, { ...wall, f: { ...f, o: at(f, 0, 0, -inset) } }, u - half, u + half, yf, yf + tall)) continue
      const c = at(f, u, 0, -(inset + back) / 2)
      const long = (back - inset) / 2
      const across = w % 2 === 1
      const v = h.add({
        id: 'dormer', x: c[0], z: c[2], hw: across ? long : half, hd: across ? half : long, n: 0, foot: yf - 0.35, base: yf, floors: 1, fh: tall, less: 0,
        wall: b.from ? b.upper : b.wall, upper: b.upper, from: b.from ? -1 : 0, jetty: 0, taper: 0, open: 'none',
        roof: { kind: 'gable', turn: (w + 1) % 4, slope, over: 0.14, ends: [0.16, 0], cover, color, thick: cover === 'thatch' ? 0.18 : 0.08 },
      }) // prettier-ignore
      v.grain = 0.8
      v.cuts.push({ side: w, room: 0.3, o: { kind: 'win', u0: -0.36, u1: 0.36, v0: yf + 0.24, v1: yf + tall - 0.14, deep: 0.1, arch: 0, floor: 0 } })
    }
  }
}
const flatAt = (f: Frame, u: number, d: number): [number, number] => [f.o[0] + f.u[0] * u + f.n[0] * d, f.o[2] + f.u[2] * u + f.n[2] * d]

/** A gable that goes up in steps past its roof. */
export function steppedGables(h: House, b: Built) {
  const { B, slope, turn } = b.shape.spec
  const rise = B * slope
  const n = Math.max(3, Math.round(rise / 0.62))
  const part = h.partOf(b, b.floors - 1)
  const c = part === 'upper' ? b.upper : b.wall
  for (const m of [1, 3]) {
    const f = b.upperSides[(turn + m) % 4].f
    if (h.inside(b, ...at(f, 0, b.top + 0.5, 0.1))) continue
    for (let k = 0; k <= n; k++) {
      const y0 = k ? b.top + (rise * k) / n + 0.12 : b.top - 0.02
      const y1 = b.top + (rise * (k + 1)) / n + 0.12
      const half = Math.max(0.24, B * (1 - k / n) + 0.1)
      bar(h.put[part], f, -half, half, y0, y1, -0.22, 0.05, c, k ? 'b' : '', 1)
      const next = k === n ? 0 : Math.max(0.24, B * (1 - (k + 1) / n) + 0.1)
      if (k === n) bar(h.put.stone, f, -half - 0.04, half + 0.04, y1 - 0.01, y1 + 0.08, -0.26, 0.09, h.look.stone, '', 0.2)
      else for (const s of [-1, 1]) bar(h.put.stone, f, s < 0 ? -half - 0.04 : next, s < 0 ? -next : half + 0.04, y1 - 0.01, y1 + 0.07, -0.26, 0.09, h.look.stone, '', 0.2)
    }
  }
}

/** A dome on a drum. */
export function dome(h: House, x: number, z: number, y: number, r: number, c: V3, n = 14, tall = 0.86) {
  const p: P2[] = [[r * 1.06, y - 0.05], [r * 1.06, y + 0.16], [r, y + 0.2]] // prettier-ignore
  for (let k = 1; k < 6; k++) p.push([r * Math.cos((k / 6) * Math.PI * 0.5) ** 0.92, y + 0.2 + r * tall * Math.sin((k / 6) * Math.PI * 0.5)])
  p.push([0, y + 0.2 + r * tall])
  turned(h.put.roof, x, z, p, n, (i) => dark(c, i < 2 ? 0.92 : 0.95 + i * 0.012), { foot: true, surf: ['tile', 'slate'].includes(h.cover) ? 1 : 0.12 })
  const top = y + 0.2 + r * tall
  turned(h.put.trim, x, z, [[0.05, top - 0.04], [0.03, top + 0.14], [0.085, top + 0.21], [0.03, top + 0.3], [0, top + 0.44]], 6, h.look.accent, { foot: true }) // prettier-ignore
}

/** A sign over a shop's front, and one that hangs by its corner: a picture, never a word. */
export function signs(h: House, f: Frame, u: number, half: number, v: number, hang: number | null) {
  const { put, look } = h
  const s = put.trim
  if (half > 0.5) {
    bar(s, f, u - half, u + half, v, v + 0.46, 0, 0.06, look.accent)
    bar(s, f, u - half - 0.05, u + half + 0.05, v + 0.42, v + 0.5, 0, 0.12, look.trim)
    bar(s, f, u - half - 0.05, u + half + 0.05, v - 0.05, v + 0.03, 0, 0.1, look.trim)
    // three round marks, as a shop's crest
    for (const k of [-1, 0, 1]) disc(h, f, u + k * 0.34, v + 0.225, k ? 0.085 : 0.13, 0.06, 0.085, k ? look.trim : look.flower)
  }
  if (hang !== null) {
    const y = v + 0.2
    bar(as(put, 'trim', 'iron'), f, hang - 0.025, hang + 0.025, y, y + 0.05, 0, 0.85, [0.03, 0.03, 0.035])
    stick(as(put, 'trim', 'iron'), at(f, hang, y - 0.3, 0.01), at(f, hang, y, 0.36), 0.014, [0.03, 0.03, 0.035])
    const g: Frame = { ...f, o: at(f, hang, 0, 0.5), u: f.n, n: [-f.u[0], 0, -f.u[2]] }
    for (const m of [-0.2, 0.2]) bar(as(put, 'trim', 'iron'), g, m - 0.01, m + 0.01, y - 0.09, y + 0.01, -0.01, 0.01, [0.03, 0.03, 0.035])
    plate(s, g, [[-0.28, y - 0.5], [0, y - 0.62], [0.28, y - 0.5], [0.28, y - 0.08], [-0.28, y - 0.08]], -0.025, 0.025, look.accent) // prettier-ignore
    for (const m of [1, -1]) disc(h, m > 0 ? g : { ...g, u: [-g.u[0], 0, -g.u[2]], n: [-g.n[0], 0, -g.n[2]] }, 0, y - 0.31, 0.14, 0.025, 0.045, look.flower)
  }
}
export function disc(h: House, f: Frame, u: number, v: number, r: number, d0: number, d1: number, c: V3, skip = 'k') {
  const n = 9
  const p = Array.from({ length: n }, (_, k): P2 => [u + Math.cos((k / n) * Math.PI * 2) * r, v + Math.sin((k / n) * Math.PI * 2) * r])
  plate(h.put.trim, f, p, d0, d1, c, skip)
}
