import { Shape, type V3 } from '../../../src/lib/sculpt'
import type { StructurePart } from '../../../src/models/structures'
import type { Thing } from './thing'
import { later, Pieces, type Bit } from './wear'

// Where parts meet: straps, hinges, corner irons and knees, found by itself in anything made of boards out of doors.
//
// A thing is taken as the closed pieces it is made of (wear.ts), and looked at for four meetings: a gate's rails at its post,
// a door's leaf in its hole, a shutter by its window, two boards at a box's corner; and a beam over a post, which gets a knee
// of wood and no iron. What is there already is never made twice. A fitting is laid only where the surface under it was felt
// and found whole and flat, so it is never in the air and never on glass. No nails and no screws: under a pixel from 6 m.
//
// Years after (wear.ts): iron on something that was told to hang or fall is told to go with it, as one, and boards held
// by iron stay where they are; a knee is a piece of wood like the rest.

/** The one iron there is out of doors (buildings/yard-kit.ts has the same; the test holds them together). */
const IRON: V3 = [0.028, 0.03, 0.034]
/** How far a strap stands out of what it lies on (m): enough for an edge of light and its shadow. */
const PROUD = 0.009
/** What doors and windows are made of. */
const JOINERY = new Set<string>(['wood', 'paint', 'iron', 'brass', 'glass'])
/** The furniture's varnished wood: its joints are hidden ones. */
const FINE = 0.7

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const off = (o: V3, ...by: [V3, number][]): V3 => by.reduce<V3>((p, [d, k]) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k], o)
const flip = (a: V3): V3 => [-a[0], -a[1], -a[2]]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const UP: V3 = [0, 1, 0]
/** Level, and one long. */
const level = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[2]) || 1
  return [a[0] / l, 0, a[2] / l]
}

/** A piece's own directions (along, across, through) and half its length along each. */
type Board = { n: number; u: V3; v: V3; w: V3; mid: V3; half: [number, number, number] }
/** What lies under a fitting: how far out at the least and the most from where it was asked, and the pieces. */
type Bed = { lo: number; hi: number; hosts: number[]; whole: boolean }

class Fit {
  readonly p: Pieces
  private readonly over: Shape[]
  readonly iron = new Shape()
  readonly wood = new Shape()
  /** the iron's pieces: where each is, and what it is on */
  readonly on: { from: number; to: number; hosts: number[] }[] = []
  constructor(readonly t: Thing) {
    // (of a building only its joinery is looked at: the rest, which is the most of it, may only not lie over what is laid)
    const all = Object.entries(t.parts)
    const over = all.filter(([k, q]) => !t.parts.wood && (/^(wall|upper|roof)$/.test(k) || !JOINERY.has(q.is!)))
    this.over = over.map(([, q]) => q.shape)
    // (but what is told to fall may be told of by them: a door's leaf, by the wall it is in)
    const only = (q: StructurePart): StructurePart => {
      const shape = new Shape()
      later(shape).falls = later(q.shape).falls
      return { ...q, shape }
    }
    this.p = new Pieces({ ...t, parts: Object.fromEntries(all.map((k) => (over.includes(k) ? [k[0], only(k[1])] : k))) })
    const { parts, of, falls } = this.p
    const told = new Map(parts.map(([, q], k) => [q.shape, { of: of[k], by: new Int32Array(q.shape.count).fill(-1) }]))
    falls.forEach((f, id) => f.bits.forEach((b) => told.get(b.shape)?.by.fill(id, b.from, b.to)))
    this.said = new Int32Array(this.p.count).fill(-3)
    for (const { of, by } of told.values()) for (let v = 0; v < of.length; v++) if (of[v] >= 0 && this.said[of[v]] === -3) this.said[of[v]] = by[v]
  }
  /** of each piece, the fall its first corner is told to go with (none: under 0) */
  private readonly said: Int32Array
  private groups = new Map<number, number[]>()
  /** The fall a piece goes with, all of it, as wear.ts has it (none: under 0). */
  private goes(n: number): number {
    const id = this.said[n]
    return id < 0 || this.group(id).includes(n) ? id : -2
  }
  /** All that goes with a fall. */
  private group(id: number): number[] {
    let l = this.groups.get(id)
    if (!l) this.groups.set(id, (l = this.p.group(id)))
    return l
  }
  readonly is = (n: number) => this.p.parts[this.p.part[n]][1].is
  /** boards and beams; a roof of shingles is none */
  readonly wooden = (n: number) => (this.is(n) === 'wood' || this.is(n) === 'paint') && !this.p.parts[this.p.part[n]][0].startsWith('roof')
  readonly metal = (n: number) => this.is(n) === 'iron' || this.is(n) === 'brass'
  private boards = new Map<number, Board>()
  board(n: number): Board {
    let b = this.boards.get(n)
    if (!b) {
      const f = this.p.frame(n)
      this.boards.set(n, (b = { n, u: f.u.toArray(), v: f.v.toArray(), w: f.w.toArray(), mid: f.mid.toArray(), half: f.half }))
    }
    return b
  }
  all(ok: (n: number) => boolean): number[] {
    return Array.from({ length: this.p.count }, (_, n) => n).filter(ok)
  }
  /** The pieces whose boxes reach into this one. */
  within(o: V3, r: V3): number[] {
    const { lo, hi } = this.p
    const out: number[] = []
    for (let n = 0, k = 0; n < this.p.count; n++, k += 3)
      if (lo[k] <= o[0] + r[0] && hi[k] >= o[0] - r[0] && lo[k + 1] <= o[1] + r[1] && hi[k + 1] >= o[1] - r[1] && lo[k + 2] <= o[2] + r[2] && hi[k + 2] >= o[2] - r[2]) out.push(n)
    return out
  }
  private covers?: Map<number, number[]>
  /** The corners of all that may not lie over a fitting, by every half metre of height they reach. */
  private cover(): Map<number, number[]> {
    if (this.covers) return this.covers
    const out = new Map<number, number[]>()
    for (const { p, i } of this.over)
      for (let t = 0; t < i.length; t += 3) {
        const [a, b, c] = [i[t] * 3, i[t + 1] * 3, i[t + 2] * 3]
        const top = Math.floor(Math.max(p[a + 1], p[b + 1], p[c + 1]) * 2)
        for (let y = Math.floor(Math.min(p[a + 1], p[b + 1], p[c + 1]) * 2); y <= top; y++) {
          let l = out.get(y)
          if (!l) out.set(y, (l = []))
          l.push(p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2])
        }
      }
    return (this.covers = out)
  }
  /** Feels the surface under a patch round `o` (half sides along u and v), from 12 cm out along n. null: it is not flat, not
   *  of wood, or its ends are in the air. `rough`: how uneven it may be. */
  bed(o: V3, u: V3, v: V3, n: V3, hu: number, hv: number, rough: number): Bed | null {
    const r = [0, 1, 2].map((j) => Math.abs(u[j]) * hu + Math.abs(v[j]) * hv + Math.abs(n[j]) * 0.12) as V3
    const [cu, cv] = [Math.max(2, Math.ceil(hu / 0.022)), 2]
    const many = (cu + 1) * (cv + 1)
    const top = new Float64Array(many).fill(-Infinity)
    const who = new Int32Array(many).fill(-1)
    const e = new Float64Array(9)
    const [x0, y0, z0, x1, y1, z1] = [o[0] - r[0], o[1] - r[1], o[2] - r[2], o[0] + r[0], o[1] + r[1], o[2] + r[2]]
    // what one triangle covers of it
    const feel = (f: ArrayLike<number>, t: number, q: number) => {
      // (most of a big piece is nowhere near)
      if ((f[t] > x1 && f[t + 3] > x1 && f[t + 6] > x1) || (f[t] < x0 && f[t + 3] < x0 && f[t + 6] < x0)) return
      if ((f[t + 1] > y1 && f[t + 4] > y1 && f[t + 7] > y1) || (f[t + 1] < y0 && f[t + 4] < y0 && f[t + 7] < y0)) return
      if ((f[t + 2] > z1 && f[t + 5] > z1 && f[t + 8] > z1) || (f[t + 2] < z0 && f[t + 5] < z0 && f[t + 8] < z0)) return
      // (each corner along u, v and n, from o)
      for (let i = 0; i < 9; i += 3) {
        const [x, y, z] = [f[t + i] - o[0], f[t + i + 1] - o[1], f[t + i + 2] - o[2]]
        e[i] = x * u[0] + y * u[1] + z * u[2]
        e[i + 1] = x * v[0] + y * v[1] + z * v[2]
        e[i + 2] = x * n[0] + y * n[1] + z * n[2]
      }
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = e
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
      if (Math.abs(area) < 1e-9) return
      for (let k = 0; k < many; k++) {
        const x = hu * 0.97 * ((2 * Math.floor(k / (cv + 1))) / cu - 1)
        const y = hv * 0.95 * ((2 * (k % (cv + 1))) / cv - 1)
        const i = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area
        const j = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area
        if (i < -1e-6 || j < -1e-6 || i + j > 1 + 1e-6) continue
        const d = az * i + bz * j + cz * (1 - i - j)
        if (d <= 0.12 && d > top[k]) [top[k], who[k]] = [d, q]
      }
    }
    for (const q of this.within(o, r)) {
      const f = this.p.corners(q)
      for (let t = 0; t < f.length; t += 9) feel(f, t, q)
    }
    let [lo, hi, air] = [Infinity, -Infinity, 0]
    for (let k = 0; k < many; k++) {
      const col = Math.floor(k / (cv + 1))
      if (top[k] < -0.06) {
        // (between two boards it goes over the gap; its ends are on something)
        if (col === 0 || col === cu) return null
        air++
        continue
      }
      if (!this.wooden(who[k])) return null
      lo = Math.min(lo, top[k])
      hi = Math.max(hi, top[k])
    }
    if (hi - lo > rough || air > many * 0.6) return null
    for (let y = Math.floor(y0 * 2); y <= Math.floor(y1 * 2); y++) {
      const c = this.cover().get(y) ?? []
      for (let t = 0; t < c.length; t += 9) feel(c, t, -2)
    }
    if (who.includes(-2)) return null
    return { lo, hi, hosts: [...new Set(who)].filter((q) => q >= 0), whole: !air }
  }
  /** One flat face, seen from the side its corners go round against the clock. */
  private face(s: Shape, pts: V3[], c: V3, surf = 0) {
    const k = pts.map((q) => {
      const i = s.vertex(...q, c, 0)
      s.s[i] = surf
      return i
    })
    for (let i = 2; i < k.length; i++) s.tri(k[0], k[i - 1], k[i])
  }
  /** What is made between two outlines of as many corners, the first one deeper. `open`: with no back (it is buried). */
  private between(s: Shape, back: V3[], front: V3[], c: V3, open: boolean, surf = 0) {
    this.face(s, front, [c[0] * 1.25, c[1] * 1.25, c[2] * 1.25], surf)
    if (!open) this.face(s, [...back].reverse(), c, surf)
    front.forEach((_, k) => {
      const j = (k + 1) % front.length
      this.face(s, [back[k], back[j], front[j], front[k]], c, surf)
    })
  }
  /** A strap from its hinge `long` along u, `half` its height there, narrower to its end: at the first of these places where
   *  it lies flat, or else where it lies best. */
  strap(spots: V3[], u: V3, n: V3, long: number, half: number, rough: number, c = IRON, end = 0.62) {
    const v = cross(n, u)
    let [o, b]: [V3, Bed | null] = [spots[0], null]
    for (const q of spots) {
      const one = this.bed(off(q, [u, long / 2]), u, v, n, long / 2, half, rough)
      if (one && (!b || one.hi - one.lo < b.hi - b.lo - 1e-4)) [o, b] = [q, one]
      if (b && b.hi - b.lo < 0.002) break
    }
    if (!b) return
    const at = (d: number): V3[] => [[0, -half], [long, -half * end], [long, half * end], [0, half]].map(([x, y]) => off(o, [u, x], [v, y], [n, d])) // prettier-ignore
    const from = this.iron.count
    this.between(this.iron, at(b.lo - 0.003), at(b.hi + PROUD), c, b.whole && b.hi - b.lo < 0.004)
    this.on.push({ from, to: this.iron.count, hosts: b.hosts })
  }
  /** An iron round a box's upright corner: `a` and `b` the ways out of its two faces, `o` on the edge, at its middle. */
  angle(o: V3, a: V3, b: V3, half: number, leg: number) {
    const [p, q] = [[a, b], [b, a]].map(([n, along]) => this.bed(off(o, [along, -leg / 2 - 0.004]), along, UP, n, leg / 2, half, 0.035)) // prettier-ignore
    if (!p || !q) return
    const [a0, a1, b0, b1] = [p.lo - 0.003, p.hi + PROUD, q.lo - 0.003, q.hi + PROUD]
    const open = p.whole && q.whole && p.hi - p.lo < 0.004 && q.hi - q.lo < 0.004
    const plan: [number, number][] = [[a1, b1], [a1, -leg], [a0, -leg], [a0, b0], [-leg, b0], [-leg, b1]] // prettier-ignore
    const ccw = cross(a, b)[1] > 0
    const ring = (y: number) => plan.map(([i, j]) => off(o, [a, i], [b, j], [UP, y]))
    const [low, top] = [ring(-half), ring(half)]
    const from = this.iron.count
    const c = IRON
    const quad = (i: number, j: number) =>
      this.face(this.iron, ccw ? [low[j], low[i], top[i], top[j]] : [low[i], low[j], top[j], top[i]], i === 5 || i === 0 ? [c[0] * 1.25, c[1] * 1.25, c[2] * 1.25] : c)
    // (its two backs are left out where they lie in the boards)
    for (const [i, j] of [[5, 0], [0, 1], [1, 2], [4, 5], ...(open ? [] : [[2, 3], [3, 4]])]) quad(i, j) // prettier-ignore
    for (const l of [[0, 1, 2, 3], [0, 3, 4, 5]]) for (const [r, up] of [[top, true], [low, false]] as const) this.face(this.iron, up !== ccw ? l.map((k) => r[k]) : l.map((k) => r[k]).reverse(), c) // prettier-ignore
    this.on.push({ from, to: this.iron.count, hosts: [...new Set([...p.hosts, ...q.hosts])] })
  }

  /** Gates: a rail that hangs by one end at a post, with uprights on it. */
  gates() {
    const { p } = this
    // (a gate has its pins, or a lantern by it: a fence of nothing but wood has none, and is long to look through)
    if (!p.parts.some(([, q]) => q.is === 'iron')) return
    const pins = this.all((n) => this.is(n) === 'iron' && p.size(n) > 0.08 && p.size(n) < 0.32)
    const rails = this.all((n) => {
      if (!this.wooden(n) || p.stands[n] || p.size(n) < 0.5) return false
      const { u, half } = this.board(n)
      return Math.abs(u[1]) < 0.05 && half[0] < 1.4 && half[1] < 0.07 && half[2] < 0.05
    })
    const found: { b: Board; hinge: V3; u: V3; key: string; y: number }[] = []
    for (const n of rails) {
      const b = this.board(n)
      const on = p.around(n).filter((q) => p.touch(n, q))
      const hang = on.filter((q) => this.wooden(q) && !p.stands[q] && p.span(q, 1) > 0.35 && Math.abs(this.board(q).u[1]) > 0.9)
      if (hang.length < 2) continue
      const ends = [-1, 1].map((m) => {
        const e = off(b.mid, [b.u, m * b.half[0]])
        const near = this.within(e, [0.09, 0.02, 0.09])
        const pin = pins.some((q) => Math.hypot((p.lo[q * 3] + p.hi[q * 3]) / 2 - e[0], (p.lo[q * 3 + 2] + p.hi[q * 3 + 2]) / 2 - e[2]) < 0.14 && Math.abs(p.lo[q * 3 + 1] - e[1]) < 0.3)
        return { e, u: level(m < 0 ? b.u : flip(b.u)), post: near.some((q) => p.stands[q] && p.span(q, 1) > 0.6), pin }
      })
      const by = ends.filter((e) => e.pin)
      const one = by.length === 1 ? by[0] : ends[0].post !== ends[1].post ? ends.find((e) => e.post)! : null
      if (one) found.push({ b, hinge: one.e, u: one.u, y: b.mid[1], key: `${Math.round(one.e[0] * 5)} ${Math.round(one.e[2] * 5)}` })
    }
    const c = this.colour(pins[0])
    for (const key of new Set(found.map((f) => f.key))) {
      const leaf = found.filter((f) => f.key === key).sort((a, b) => a.y - b.y)
      // (of five bars the lowest and the last but one: where the weight is)
      const two = leaf.length > 3 ? [leaf[0], leaf[leaf.length - 2]] : leaf.length > 1 ? [leaf[0], leaf[leaf.length - 1]] : leaf
      for (const { b, hinge, u } of two)
        for (const n of [cross(u, UP), cross(UP, u)])
          this.strap(
            [0.012, 0.05, 0.09].map((k) => off(hinge, [u, k])),
            u,
            n,
            Math.min(0.55, Math.max(0.26, b.half[0] * 0.8)),
            Math.min(0.027, b.half[1] * 0.7),
            0.034,
            c,
          )
    }
  }
  private colour(n: number | undefined): V3 {
    if (n === undefined) return IRON
    const s = this.p.parts[this.p.part[n]][1].shape
    const v = s.i[this.p.list(n)[0]]
    return [s.c[v * 3], s.c[v * 3 + 1], s.c[v * 3 + 2]]
  }
  /** Doors: a leaf with a handle on it. It hangs on the other side; with the handle about its middle it is two leaves. */
  doors() {
    const { p } = this
    const handles = this.all((n) => this.metal(n) && p.size(n) < 0.3 && p.span(n, 1) > 0.1)
    for (const h of handles)
      for (const n of p.around(h)) {
        if (!this.wooden(n) || p.span(n, 1) < 1.6 || p.span(n, 1) > 3.6) continue
        const b = this.board(n)
        const wide = Math.max(p.span(n, 0), p.span(n, 2))
        if (Math.abs(b.w[1]) > 0.1 || b.half[2] > 0.06 || b.half[2] < 0.012 || wide < 0.6 || !p.touch(h, n)) continue
        const middle = [0, 1, 2].map((j) => (p.lo[h * 3 + j] + p.hi[h * 3 + j]) / 2) as V3
        const out = level(dot(off(middle, [b.mid, -1]), b.w) < 0 ? flip(b.w) : b.w)
        const u = cross(UP, out)
        const half = Math.abs(dot(b.u, UP)) > 0.7 ? b.half[1] : b.half[0]
        const side = dot(off(middle, [b.mid, -1]), u)
        // (a handle in the very middle lifts it)
        if (Math.abs(side) < 0.04) break
        const on = p.around(n).filter((q) => q !== h && p.touch(n, q))
        if (on.some((q) => this.is(q) === 'iron' && p.size(q) > 0.3)) break
        const two = Math.abs(side) < 0.16
        const boards = on.filter((q) => this.wooden(q)).length
        const [foot, high] = [p.lo[n * 3 + 1], p.span(n, 1)]
        const face = off(b.mid, [out, b.half[2]])
        for (const m of two ? [-1, 1] : [side > 0 ? -1 : 1]) {
          const way = m > 0 ? flip(u) : u
          const long = half * (boards > 8 ? 0.72 : 0.5)
          for (const v of [
            [0.16, 0.2, 0.04, 0.12, 0.25],
            [0.84, 0.8, 0.96, 0.88, 0.75],
          ]) {
            const spots = v.slice(0, two ? 3 : 5).map((k) => off(face, [u, m * (half - 0.012)], [UP, foot + high * k - b.mid[1]]))
            if (two) this.strap(spots, way, out, long, 0.032, 0.045)
            else this.strap(spots, way, out, 0.05, 0.075, 0.004, IRON, 1)
          }
        }
        break
      }
  }
  /** Shutters: what was told to fall as one, a board by a pane. */
  shutters() {
    const { p } = this
    const panes = this.all((n) => this.is(n) === 'glass' && p.span(n, 1) > 0.3)
    if (!panes.length) return
    new Set(this.said).forEach((id) => {
      const leaf = id < 0 ? [] : this.group(id)
      if (!leaf.length || leaf.length > 9 || !leaf.every(this.wooden)) return
      const n = leaf.reduce((a, q) => (p.span(q, 1) > p.span(a, 1) + 0.01 ? q : a))
      const b = this.board(n)
      const [wide, high] = [Math.hypot(p.span(n, 0), p.span(n, 2)), p.span(n, 1)]
      if (Math.abs(b.w[1]) > 0.1 || wide < 0.17 || wide > 0.95 || high < 0.5 || high > 2.2) return
      const out = level(b.w)
      const u = cross(UP, out)
      let [near, side] = [1.6, 0]
      for (const g of panes) {
        const d = off([(p.lo[g * 3] + p.hi[g * 3]) / 2, (p.lo[g * 3 + 1] + p.hi[g * 3 + 1]) / 2, (p.lo[g * 3 + 2] + p.hi[g * 3 + 2]) / 2], [b.mid, -1])
        if (Math.abs(d[1]) < high * 0.4 && Math.hypot(...d) < near) [near, side] = [Math.hypot(...d), Math.sign(dot(d, u))]
      }
      if (!side) return
      const face = off(b.mid, [out, b.half[2]])
      for (const v of [[0.3, 0.12, 0.1], [0.7, 0.88, 0.9]]) this.strap(v.map((k) => off(face, [u, side * (wide / 2 - 0.004)], [UP, (k - 0.5) * high])), side > 0 ? flip(u) : u, out, wide * 0.66, 0.018, 0.012) // prettier-ignore
    })
  }
  /** Boxes of boards: two of them at a right angle, end to end. */
  corners() {
    const { p } = this
    const list = this.all((n) => this.wooden(n) && p.size(n) > 0.36 && p.size(n) < 2.8 && p.span(n, 1) > 0.07 && p.span(n, 1) < 0.62)
      .map((n) => this.board(n))
      .filter((b) => Math.abs(b.w[1]) < 0.05 && Math.abs(b.u[1]) < 0.05 && b.half[2] < 0.06 && b.half[1] > b.half[2] * 1.2)
    const found = new Map<string, { o: V3; a: V3; b: V3; y: [number, number][] }>()
    for (const [k, a] of list.entries())
      for (const b of list.slice(k + 1)) {
        if (Math.abs(dot(a.w, b.w)) > 0.08) continue
        const d = off(b.mid, [a.mid, -1])
        const [da, db] = [dot(d, a.w), -dot(d, b.w)]
        if (Math.abs(da) < 0.12 || Math.abs(db) < 0.12) continue
        const [oa, ob] = [level(da > 0 ? flip(a.w) : a.w), level(db > 0 ? flip(b.w) : b.w)]
        // (each ends where the other's face is)
        const [fa, fb] = [dot(a.mid, oa) + a.half[2], dot(b.mid, ob) + b.half[2]]
        if (Math.abs(dot(a.mid, ob) + a.half[0] - fb) > 0.045 || Math.abs(dot(b.mid, oa) + b.half[0] - fa) > 0.07) continue
        const [y0, y1] = [Math.max(a.mid[1] - a.half[1], b.mid[1] - b.half[1]), Math.min(a.mid[1] + a.half[1], b.mid[1] + b.half[1])]
        if (y1 - y0 < 0.06) continue
        // (one goes on a little past the other: the corner is there)
        const o: V3 = off([0, 0, 0], [oa, Math.max(fa, dot(b.mid, oa) + b.half[0])], [ob, Math.max(fb, dot(a.mid, ob) + a.half[0])])
        const key = `${Math.round(o[0] * 40)} ${Math.round(o[2] * 40)}`
        const was = found.get(key)
        if (was) was.y.push([y0, y1])
        else found.set(key, { o, a: oa, b: ob, y: [[y0, y1]] })
      }
    for (const { o, a, b, y } of found.values()) {
      const [y0, y1] = [Math.min(...y.map((q) => q[0])), Math.max(...y.map((q) => q[1]))]
      // (a post in the corner holds it already)
      const by = this.within([o[0] - (a[0] + b[0]) * 0.05, (y0 + y1) / 2, o[2] - (a[2] + b[2]) * 0.05], [0.04, 0.01, 0.04])
      if (by.some((n) => p.span(n, 1) > 0.2 && Math.abs(this.board(n).u[1]) > 0.8)) continue
      // (a band round it, or two on a high one)
      for (const y of y1 - y0 > 0.26 ? [0.2, 0.8] : [0.5]) this.angle([o[0], y0 + (y1 - y0) * y, o[2]], a, b, 0.024, 0.13)
    }
  }
  /** Beams on posts with nothing between them: a knee of wood on each side it goes on to. */
  knees() {
    const { p } = this
    const long = this.all((n) => this.wooden(n) && p.size(n) > 0.75).map((n) => this.board(n))
    const posts = long.filter((b) => Math.abs(b.u[1]) > 0.985 && b.half[0] > 0.55 && b.half[1] > 0.024 && b.half[1] < 0.1 && b.half[2] > 0.02 && p.lo[b.n * 3 + 1] < 0.7)
    const beams = long.filter((b) => Math.abs(b.u[1]) < 0.03 && b.half[1] > 0.022 && b.half[1] < 0.12 && b.half[2] > 0.022 && b.mid[1] > 1.1)
    for (const q of posts) {
      const [x, z, top] = [q.mid[0], q.mid[2], p.hi[q.n * 3 + 1]]
      for (const b of beams) {
        const under = p.lo[b.n * 3 + 1]
        if (under > top + 0.02 || under < top - 0.3) continue
        const d: V3 = [x - b.mid[0], 0, z - b.mid[2]]
        const u = level(b.u)
        if (Math.abs(dot(d, cross(UP, u))) > 0.045 || !p.touch(q.n, b.n)) continue
        const slant = (k: number) => Math.abs(this.board(k).u[1])
        if (
          p
            .around(q.n)
            .some(
              (k) =>
                k !== b.n &&
                this.wooden(k) &&
                p.lo[k * 3 + 1] < under - 0.08 &&
                this.board(k).half[1] < 0.08 &&
                p.size(k) < 1.3 &&
                p.size(k) > 0.15 &&
                slant(k) > 0.35 &&
                slant(k) < 0.94 &&
                p.touch(k, q.n),
            )
        )
          break
        const arm = Math.min(0.4, 0.17 * top)
        const r = Math.min(0.028, q.half[2] * 0.68)
        for (const way of [u, flip(u)]) {
          if (b.half[0] - dot(d, way) < arm + 0.35) continue
          const [from, to] = [off([x, under - arm, z], [way, q.half[2] * 0.4]), off([x, under + Math.min(0.03, b.half[2]), z], [way, arm])]
          if (this.free(from, to, r, [q.n, b.n])) this.stick(from, to, r, this.colour(q.n))
        }
      }
    }
  }
  /** Is there nothing in a stick's way but leaves? */
  private free(a: V3, b: V3, r: number, but: number[]): boolean {
    const d = off(b, [a, -1])
    const l = Math.hypot(...d)
    const side = level(cross(UP, d))
    const up = cross([d[0] / l, d[1] / l, d[2] / l], side)
    const near = this.within(off(a, [d, 0.5]), d.map((k) => Math.abs(k) / 2 + r) as V3).filter((q) => !but.includes(q) && this.is(q) !== 'leaf')
    for (const q of near) {
      const f = this.p.corners(q)
      for (const [i, j] of [
        [0, 0],
        [1.6, 1.6],
        [-1.6, 1.6],
        [1.6, -1.6],
        [-1.6, -1.6],
      ])
        // prettier-ignore
        for (let t = 0; t < f.length; t += 9) if (through(off(a, [side, i * r], [up, j * r]), d, f, t)) return false
    }
    return true
  }
  private stick(a: V3, b: V3, r: number, c: V3) {
    const d = off(b, [a, -1])
    const l = Math.hypot(...d)
    const side = level(cross(UP, d))
    const up = cross([d[0] / l, d[1] / l, d[2] / l], side)
    const ring = (o: V3) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([i, j]) => off(o, [side, i], [up, j])) // prettier-ignore
    this.between(this.wood, ring(a), ring(b), c, false, 0.6)
  }

  /** The thing with all of it on. */
  done(): Thing {
    const { t, p } = this
    if (!this.iron.count && !this.wood.count) return t
    const parts = { ...t.parts }
    const add = (name: string, like: StructurePart, shape: Shape, is: StructurePart['is']) => {
      const q: StructurePart = { shape, material: like.material, is }
      if (like.castShadow !== undefined) q.castShadow = like.castShadow
      if (like.receiveShadow !== undefined) q.receiveShadow = like.receiveShadow
      parts[name] = q
    }
    if (this.wood.count) add('wood-knees', t.parts.wood, this.wood, t.parts.wood.is)
    if (!this.iron.count) return { ...t, parts }
    // (in a material that is drawn already)
    const like = ['metal', 'trim', 'trim-iron', 'wood'].find((k) => t.parts[k])!
    add(`${like.split('-')[0]}-irons`, t.parts[like], this.iron, 'iron')
    const falls = later(this.iron).falls
    // iron and the boards under it are one, and those with the next iron on them
    const up = new Map<number, number>()
    const top = (n: number): number => {
      const q = up.get(n) ?? n
      return q === n ? n : top(q)
    }
    for (const { hosts } of this.on) for (const h of hosts) if (top(h) !== top(hosts[0])) up.set(top(h), top(hosts[0]))
    const under = [...new Set(this.on.flatMap((o) => o.hosts))]
    const firm = new Map<number, Bit[]>()
    const more = new Map<Fall, Bit[]>()
    for (const { from, to, hosts } of this.on) {
      const bit = { shape: this.iron, from, to }
      const ids = hosts.map((h) => this.goes(h))
      const id = ids.find((h) => h >= 0)
      if (id !== undefined) more.set(p.falls[id], [...(more.get(p.falls[id]) ?? []), bit])
      else if (ids.includes(-2)) falls.push({ bits: [bit] })
      else {
        const k = top(hosts[0])
        const l = firm.get(k)
        if (l) l.push(bit)
        else firm.set(k, [bit, ...under.filter((h) => top(h) === k).flatMap((h) => this.bits(h))])
      }
    }
    for (const bits of firm.values()) falls.push({ bits })
    return { ...t, parts: more.size ? told(parts, more) : parts }
  }
  /** Where a piece's corners are in its shape. */
  private bits(n: number): Bit[] {
    const k = this.p.part[n]
    const [of, shape] = [this.p.of[k], this.p.parts[k][1].shape]
    const out: Bit[] = []
    for (let v = 0; v < of.length; v++) {
      if (of[v] !== n) continue
      const last = out[out.length - 1]
      if (last?.to === v) last.to = v + 1
      else out.push({ shape, from: v, to: v + 1 })
    }
    return out
  }
}
type Fall = ReturnType<typeof later>['falls'][number]
/** The same parts, some of what falls taking more with it: said of shapes of their own, as the ones given are not changed (the
 *  numbers in them are the same lists). A strap told of apart from its shutter would hang on where that one is held back. */
function told(parts: Thing['parts'], more: Map<Fall, Bit[]>): Thing['parts'] {
  const now = new Map<Shape, Shape>()
  for (const q of Object.values(parts)) if (!now.has(q.shape)) now.set(q.shape, Object.assign(new Shape(), q.shape))
  for (const [was, s] of now) {
    const [l, m] = [later(was), later(s)]
    ;[m.built, m.shape, m.skins, m.comes] = [l.built, l.shape, l.skins, l.comes]
    m.falls = l.falls.map((f) => ({ ...f, bits: [...f.bits, ...(more.get(f) ?? [])].map((b) => ({ ...b, shape: now.get(b.shape) ?? b.shape })) }))
  }
  return Object.fromEntries(Object.entries(parts).map(([k, q]) => [k, { ...q, shape: now.get(q.shape)! }]))
}
/** Does the line from o along d (all of it) go through the triangle at t? */
function through(o: V3, d: V3, f: ArrayLike<number>, t: number): boolean {
  const a: V3 = [f[t], f[t + 1], f[t + 2]]
  const e: V3 = [f[t + 3] - a[0], f[t + 4] - a[1], f[t + 5] - a[2]]
  const g: V3 = [f[t + 6] - a[0], f[t + 7] - a[1], f[t + 8] - a[2]]
  const q = cross(d, g)
  const k = dot(e, q)
  if (Math.abs(k) < 1e-12) return false
  const s = off(o, [a, -1])
  const i = dot(s, q) / k
  const r = cross(s, e)
  const j = dot(d, r) / k
  const h = dot(g, r) / k
  return i >= 0 && j >= 0 && i + j <= 1 && h >= 0 && h <= 1
}

/** The parts a thing was given here. */
export const fittings = (t: Thing) => Object.keys(t.parts).filter((k) => /-(irons|knees)$/.test(k))
/** The thing with its fittings (one that has them already is itself). What it is given is not changed; one with nothing to fit is itself. */
export function fitted(t: Thing, _seed: number): Thing {
  if (fittings(t).length) return t
  const { wood, trim } = t.parts
  const building = !wood && !!trim && !!t.marks?.some((m) => m.kind === 'door')
  if (!building && (!wood || (wood.is !== 'wood' && wood.is !== 'paint') || (wood.material?.roughness ?? 1) < FINE)) return t
  const f = new Fit(t)
  if (building) {
    f.doors()
    f.shutters()
  } else {
    f.gates()
    f.corners()
    f.knees()
  }
  return f.done()
}
