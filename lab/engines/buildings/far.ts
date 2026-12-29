import { Shape, type V3 } from '../../../src/lib/sculpt'
import type { Thing } from '../base/thing'
import type { DoorLook, WindowLook, Yard } from './dress'
import { LEAF_DARK, LEAF_LIGHT, outline } from './dress'
import type { Matter } from '../../../src/lib/sculpt/matter'
import { as, at, dark, drawnAs, face, mix, type Frame, type P2 } from './mesh'
import type { Open } from './walls'

// A building as it is seen from far off (40 m and more, where a finger's breadth on a wall is less than a dot of the
// screen): the same walls, roofs and colours, its windows and doors flat on the wall, its tiles in long strips, and
// without what is thinner than such a dot.

const flat = (y: Yard, part: 'trim' | 'glass' | 'stone', f: Frame, pts: P2[], d: number, c: V3 | V3[], is?: Matter) => face(is ? as(y.put, part, is) : y.put[part], pts.map(([u, v]) => at(f, u, v, d)), c, 0) // prettier-ignore
const box = (u0: number, u1: number, v0: number, v1: number): P2[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] // prettier-ignore

export function farWindow(y: Yard, f: Frame, o: Open, q: WindowLook, skin: number, room: number, front: boolean) {
  const { look } = y
  const d = skin + 0.02
  const arch = { ...o, seg: 2 }
  const w = o.u1 - o.u0
  const round = o.arch > 0.01
  const stony = q.round === 'stone'
  const side = stony ? 0.13 : q.round === 'boards' ? 0.09 : 0
  if (q.round === 'lintel' && !round) flat(y, 'trim', f, box(o.u0 - 0.15, o.u1 + 0.15, o.v1, o.v1 + 0.16), d + 0.02, look.wood, 'wood')
  if (q.round !== 'none') flat(y, stony ? 'stone' : 'trim', f, box(o.u0 - side - 0.05, o.u1 + side + 0.05, o.v0 - 0.08, o.v0), d + 0.03, stony ? look.stone : q.round === 'boards' ? q.frame : dark(look.stone, 1.05), stony || q.round === 'boards' ? undefined : 'stone') // prettier-ignore
  if (side) flat(y, stony ? 'stone' : 'trim', f, round ? outline(arch, side, 0) : box(o.u0 - side, o.u1 + side, o.v0, o.v1 + side), d, stony ? look.stone : q.frame)
  // the pane, in the shade of its hole; some of its bars' colour in it, its curtains at both sides
  flat(y, 'trim', f, outline(arch), d + 0.01, dark(q.frame, 0.72))
  const rim = Math.min(0.05, w * 0.08)
  const [u0, u1, v0, v1] = [o.u0 + rim, o.u1 - rim, o.v0 + rim * 0.6, o.v1 - rim * 1.3]
  const bars = y.rich > 0 ? Math.min(0.12, (q.up / w + q.across / (o.v1 - o.v0)) * 0.03) : 0
  const pts = outline({ ...arch, u0, u1, v0, v1, arch: round ? o.arch - rim * 0.5 : 0 })
  const tone = (v: number) => mix(mix([0.2, 0.125, 0.05], [0.17, 0.165, 0.135], (v - o.v0) / (o.v1 - o.v0)), q.frame, bars)
  flat(y, 'glass', f, pts, d + 0.02, pts.map((p) => tone(p[1]))) // prettier-ignore
  if (q.cloth && y.rich > 0) {
    const c = dark(q.cloth, 0.86)
    const top = v1 - (round ? o.arch * 0.3 : 0)
    flat(y, 'glass', f, [[u0, v0], [u0 + w * 0.14, v0], [u0 + w * 0.36, top], [u0, v1 - o.arch]], d + 0.03, c, 'cloth') // prettier-ignore
    flat(y, 'glass', f, [[u1 - w * 0.14, v0], [u1, v0], [u1, v1 - o.arch], [u1 - w * 0.36, top]], d + 0.03, c, 'cloth') // prettier-ignore
  }
  // (one bar each way stands for all of them)
  if (y.rich > 0) {
    const [m, n] = [(u0 + u1) / 2, (v0 + v1 - o.arch) / 2]
    if (q.up % 2) flat(y, 'trim', f, box(m - 0.016, m + 0.016, v0, v1), d + 0.04, q.frame)
    if (q.across % 2) flat(y, 'trim', f, box(u0, u1, n - 0.016, n + 0.016), d + 0.04, q.frame)
  }
  const lw = Math.max(0, Math.min(w / 2, (room - side * 2) / 2 - 0.06))
  if (q.shutters !== 'none' && lw > 0.16 && y.rich > 0)
    for (const m of [-1, 1]) flat(y, 'trim', f, m < 0 ? box(o.u0 - side - lw, o.u0 - side, o.v0, o.v1 - o.arch * 0.35) : box(o.u1 + side, o.u1 + side + lw, o.v0, o.v1 - o.arch * 0.35), skin + 0.04, look.accent) // prettier-ignore
  if (q.box && front && y.rich > 1) {
    const [a, b, v] = [o.u0 - w * 0.06, o.u1 + w * 0.06, o.v0 - 0.08]
    flat(y, 'trim', f, box(a, b, v - 0.17, v), skin + 0.2, look.wood, 'wood')
    flat(y, 'trim', f, box(a, b, v, v + 0.13), skin + 0.18, mix(LEAF_DARK, LEAF_LIGHT, 0.5), 'leaf')
    flat(y, 'trim', f, box(a, b, v + 0.12, v + 0.2), skin + 0.18, mix(look.flower, LEAF_LIGHT, 0.35), 'leaf')
  }
}

export function farDoor(y: Yard, f: Frame, o: Open, q: DoorLook, skin: number) {
  const { look } = y
  const d = skin + 0.02
  const arch = { ...o, seg: 2 }
  const round = o.arch > 0.01
  const stony = q.round === 'stone' || (q.round === 'sill' && round)
  if (stony || q.round === 'boards') flat(y, stony ? 'stone' : 'trim', f, outline(arch, stony ? 0.18 : 0.13, 0), d, stony ? look.stone : q.frame)
  else if (!round) flat(y, 'trim', f, box(o.u0 - 0.18, o.u1 + 0.18, o.v1, o.v1 + 0.18), d + 0.02, look.wood, 'wood')
  const c = look.door
  const top = o.v1 - o.arch * 0.55
  const [w, h] = [o.u1 - o.u0, top - o.v0]
  const at0 = (u: number, v: number): P2 => [o.u0 + w * u, o.v0 + h * v]
  const patch = (part: 'trim' | 'glass', a: number, b: number, p: number, r: number, e: number, k: V3, is?: Matter) => flat(y, part, f, [at0(a, p), at0(b, p), at0(b, r), at0(a, r)], d + e, k, is) // prettier-ignore
  // (in the shade of its hole at its head)
  const pts = outline(arch)
  flat(y, 'trim', f, pts, d + 0.01, pts.map((p) => dark(c, p[1] > o.v1 - 0.3 - o.arch ? 0.8 : 0.95))) // prettier-ignore
  const GLOW: V3 = [0.2, 0.14, 0.07]
  if (q.kind === 'double') patch('trim', 0.48, 0.52, 0, 1, 0.02, dark(c, 0.6))
  if (q.kind === 'glass') patch('glass', 0.16, 0.84, 0.42, 0.93, 0.02, GLOW)
  else if (q.kind === 'bay')
    for (const m of [0, 0.5]) {
      patch('trim', m + 0.03, m + 0.47, 0.53, 0.96, 0.02, look.trim)
      patch('glass', m + 0.06, m + 0.44, 0.57, 0.92, 0.03, GLOW)
    }
  else if (q.kind === 'roll') patch('glass', 0.05, 0.95, 0.6, 0.67, 0.02, GLOW)
  else if (q.kind === 'planks') for (const v of [0.2, 0.78]) patch('trim', 0.02, 0.75, v - 0.018, v + 0.018, 0.02, [0.05, 0.05, 0.055], 'iron')
  else if (q.kind === 'barn')
    for (const m of [0, 0.5]) {
      const [a, b, g] = [m + 0.02, m + 0.48, 0.11 / w]
      for (const v of [0.03, 0.47, 0.93]) patch('trim', a, b, v, v + 0.045, 0.02, look.trim)
      for (const u of [a, b - g]) patch('trim', u, u + g, 0.03, 0.97, 0.02, look.trim)
      for (const [p, r] of [[0.075, 0.47], [0.515, 0.93]]) flat(y, 'trim', f, m ? [at0(b - g * 1.6, p), at0(b, p), at0(a + g * 1.6, r), at0(a, r)] : [at0(a, p), at0(a + g * 1.6, p), at0(b, r), at0(b - g * 1.6, r)], d + 0.02, look.trim) // prettier-ignore
    }
}

/** A thing as it is seen from far off: `fine` 0.3 is 40 m and more. */
export function fromAfar(t: Thing, fine: number, dot = 0.01): Thing {
  // (what is drawn as one is looked at as one: a piece may be of two matters)
  const drawn: Record<string, string[]> = {}
  for (const k of Object.keys(t.parts)) (drawn[drawnAs(k)] ??= []).push(k)
  const far: Record<string, Shape> = {}
  for (const names of Object.values(drawn)) {
    const list = names.map((k) => t.parts[k].shape)
    simpler(list, dot / Math.max(0.3, fine)).forEach((s, n) => (far[names[n]] = s))
  }
  const parts: Thing['parts'] = {}
  for (const [k, p] of Object.entries(t.parts)) if (far[k].i.length) parts[k] = { ...p, shape: far[k] }
  return { ...t, parts }
}

/** A shape as it is seen from where `dot` metres are as wide as a dot of the screen. Each piece by itself: one smaller than
 *  two dots goes, a thin long one (a post, a pipe, a bar) is a three-sided stick, a board's edges thinner than a dot go,
 *  and a small one with many faces (a pot, a flower, a bird) keeps the corners that stand furthest out. Shapes drawn as one
 *  are given together, for a piece may be of two of them; each gets its own back. */
export function simpler(list: Shape[], dot: number): Shape[] {
  const outs = list.map(() => new Shape())
  let out = outs[0]
  const s = new Shape()
  const of = list.flatMap((q, n) => (s.add(q), Array<number>(q.i.length / 3).fill(n)))
  const { p, i } = s
  const P = (k: number): V3 => [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]]
  const add = (k: number) => {
    const v = out.vertex(...P(k), [s.c[k * 3], s.c[k * 3 + 1], s.c[k * 3 + 2]], 0)
    out.s[v] = s.s[k]
    return v
  }
  // the pieces: what shares a corner
  const place = new Map<string, number>()
  const root: number[] = []
  const id: number[] = []
  const top = (k: number): number => (root[k] === k ? k : (root[k] = top(root[k])))
  for (let k = 0; k < p.length / 3; k++) {
    const key = `${Math.round(p[k * 3] * 2e3)},${Math.round(p[k * 3 + 1] * 2e3)},${Math.round(p[k * 3 + 2] * 2e3)}`
    let n = place.get(key)
    if (n === undefined) place.set(key, (n = root.push(root.length) - 1))
    id.push(n)
  }
  for (let k = 0; k < i.length; k += 3) for (const m of [1, 2]) root[top(id[i[k + m]])] = top(id[i[k]])
  const pieces = new Map<number, number[]>()
  for (let k = 0; k < i.length; k += 3) {
    const r = top(id[i[k]])
    if (!pieces.has(r)) pieces.set(r, [])
    pieces.get(r)!.push(k)
  }
  for (const tris of pieces.values()) {
    out = outs[of[tris[0] / 3]]
    const all = [...new Set(tris.flatMap((k) => [i[k], i[k + 1], i[k + 2]]))]
    const lo = [0, 1, 2].map((a) => all.reduce((m, k) => Math.min(m, p[k * 3 + a]), 1e9))
    const hi = [0, 1, 2].map((a) => all.reduce((m, k) => Math.max(m, p[k * 3 + a]), -1e9))
    const size = lo.map((v, a) => hi[a] - v)
    const big = Math.max(...size)
    const keep = () => {
      const was = new Map<number, number>()
      const get = (k: number) => was.get(k) ?? (was.set(k, add(k)), was.get(k)!)
      const thin: number[] = []
      let [all, less] = [0, 0]
      for (const k of tris) {
        out = outs[of[k / 3]]
        const [a, b, c] = [i[k], i[k + 1], i[k + 2]]
        const [x, y, z] = [away(P(a), P(b)), away(P(b), P(c)), away(P(c), P(a))]
        const area = areaOf(P(a), P(b), P(c))
        all += area
        if (tris.length > 2 && (2 * area) / Math.max(x, y, z, 1e-9) < dot) {
          less += area
          thin.push(k)
        } else out.tri(get(a), get(b), get(c))
      }
      // (a thing made all of thin faces, like a wheel's rim, stays whole)
      if (less > all * 0.45)
        for (const k of thin) {
          out = outs[of[k / 3]]
          out.tri(get(i[k]), get(i[k + 1]), get(i[k + 2]))
        }
    }
    if (tris.length < 3) {
      if (big > dot) keep()
      continue
    }
    if (big < dot * 3) continue
    // a stick? its two ends are the corners furthest apart
    const first = P(all[0])
    const a = P(all.reduce((m, k) => (away(P(k), first) > away(P(m), first) ? k : m), all[0]))
    const far = all.reduce((m, k) => (away(P(k), a) > away(P(m), a) ? k : m), all[0])
    const b = P(far)
    const long = away(a, b)
    const u = [0, 1, 2].map((n) => (b[n] - a[n]) / long) as V3
    let r = 0
    for (const k of all) {
      const q = P(k)
      const t = (q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1] + (q[2] - a[2]) * u[2]
      r = Math.max(r, away(q, [a[0] + u[0] * t, a[1] + u[1] * t, a[2] + u[2] * t]))
    }
    if (tris.length > 6 && r < 0.1 && long > r * 6) {
      const half = r * 0.5
      if (half < dot * 0.25 || half * long < dot * dot * 12) continue
      const side: V3 = Math.abs(u[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]
      const n = unit(cross(u, side))
      const m = cross(n, u)
      const near = all.reduce((q, k) => (away(P(k), a) < away(P(q), a) ? k : q), all[0])
      const ring = [a, b].map((o, e) =>
        [0, 1, 2].map((k) => {
          const [c, z] = [Math.cos((k * Math.PI * 2) / 3 + 0.5) * half * 1.25, Math.sin((k * Math.PI * 2) / 3 + 0.5) * half * 1.25]
          const from = e ? far : near
          const v = out.vertex(o[0] + n[0] * c + m[0] * z, o[1] + n[1] * c + m[1] * z, o[2] + n[2] * c + m[2] * z, [s.c[from * 3], s.c[from * 3 + 1], s.c[from * 3 + 2]], 0)
          out.s[v] = s.s[from]
          return v
        }),
      )
      for (let k = 0; k < 3; k++) {
        const j = (k + 1) % 3
        out.tri(ring[0][k], ring[1][k], ring[1][j])
        out.tri(ring[0][k], ring[1][j], ring[0][j])
      }
      continue
    }
    const cell = Math.max(dot * 2, big / 3.6)
    if (tris.length <= 8 || big > 0.85) {
      keep()
      continue
    }
    const mid: V3 = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]
    const best = new Map<string, number>()
    const box = (k: number) => [0, 1, 2].map((n) => Math.round((p[k * 3 + n] - mid[n]) / cell)).join()
    for (const k of all) {
      const was = best.get(box(k))
      if (was === undefined || away(P(k), mid) > away(P(was), mid)) best.set(box(k), k)
    }
    const seen = new Set<string>()
    const next: [number, number[]][] = []
    let [was, now] = [0, 0]
    for (const k of tris) {
      was += areaOf(P(i[k]), P(i[k + 1]), P(i[k + 2]))
      const t = [0, 1, 2].map((n) => best.get(box(i[k + n]))!)
      const key = [...t].sort((x, y) => x - y).join()
      if (t[0] === t[1] || t[1] === t[2] || t[2] === t[0] || seen.has(key)) continue
      seen.add(key)
      now += areaOf(P(t[0]), P(t[1]), P(t[2]))
      next.push([k, t])
    }
    // (what would fall in on itself, like a ring of thin pipe, stays)
    if (now < was * 0.8) {
      keep()
      continue
    }
    for (const [k, t] of next) {
      // (each face its own corners: its colour is its own)
      const v = t.map((n, m) => {
        const q = out.vertex(...P(n), [s.c[i[k + m] * 3], s.c[i[k + m] * 3 + 1], s.c[i[k + m] * 3 + 2]], 0)
        out.s[q] = s.s[i[k + m]]
        return q
      })
      out.tri(v[0], v[1], v[2])
    }
  }
  return outs
}
const away = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const areaOf = (a: V3, b: V3, c: V3) => Math.hypot(...cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]])) / 2
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
