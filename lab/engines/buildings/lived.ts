import type { Shape, V3 } from '../../../src/lib/sculpt'
import type { Dice } from '../base/dice'
import type { Values } from '../base/rows'
import { later } from '../base/wear'
import { unit } from '../nature/kit'
import { bring } from './guest'
import type { Built, Cut, House } from './house'
import { bird, cat, FEATHERS, FURS } from './life'
import { as, at, bar, dark, face, mix, plate, stick, turned, whole, WHITE, type Frame, type P2 } from './mesh'
import { falls, IRON, laid, txt, yes } from './raise'
import { washLine } from './yard-home'
import { box3, hoop } from './yard-kit'
import { hang } from './yard-town'

// Somebody lives here: a bird on the ridge, a cat on the sill, a number and a wreath on the door, the washing out, a
// pipe down from the gutter, plaster that was mended. All of it is laid on a building that already stands.

const away = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const inches = (c: Cut) => ({ mid: (c.o.u0 + c.o.u1) / 2, w: c.o.u1 - c.o.u0 })

export class Life {
  put
  look
  /** what is already on each wall */
  used: { b: Built; w: number; r: [number, number, number, number] }[] = []
  constructor(
    public h: House,
    public d: Dice,
    public m: number,
  ) {
    this.put = h.put
    this.look = h.look
  }
  body = () => this.h.list.filter((b) => b.id !== 'dormer' && !b.air)
  frame = (b: Built, w: number, v: number) => (b.jetty && v > b.base + b.fh ? b.upperSides : b.sides)[w].f
  skin = (b: Built, v: number) => (this.h.kindOf(b, v > b.base + b.fh ? 1 : 0) === 'logs' ? b.skin + 0.01 : 0)
  /** Is this bit of a wall free: no opening near it, no other wing before it, nothing hung there yet? */
  free(b: Built, w: number, u0: number, u1: number, v0: number, v1: number, by = 0.12): boolean {
    const side = b.sides[w]
    if (u0 < -side.half + 0.06 || u1 > side.half - 0.06 || v1 > b.top - 0.06 || v0 < b.foot + 0.02) return false
    const wing = this.h.wl.shutters === 'none' ? 0.13 : 0.6
    if (b.cuts.some((c) => c.side === w && c.o.u0 - (c.o.kind === 'win' ? wing : 0.3) < u1 + by && c.o.u1 + (c.o.kind === 'win' ? wing : 0.3) > u0 - by && c.o.v0 - 0.32 < v1 && c.o.v1 + 0.24 > v0))
      return false
    if (this.used.some((q) => q.b === b && q.w === w && q.r[0] < u1 + by && q.r[1] > u0 - by && q.r[2] < v1 + by && q.r[3] > v0 - by)) return false
    // (a roof of its own, a porch or a neighbour over it)
    const f = this.frame(b, w, v0)
    for (const u of [u0, u1]) for (const v of [v0, v1]) if (this.h.solids.some((s) => [0, 1, 2].every((k) => Math.abs(at(f, u, v, 0.15)[k] - s.at[k]) < s.half[k] + 0.05))) return false // prettier-ignore
    return !this.h.covered(b, side, u0, u1, v0, v1)
  }
  take = (b: Built, w: number, u0: number, u1: number, v0: number, v1: number) => void this.used.push({ b, w, r: [u0, u1, v0, v1] })
  windows = (ok: (c: Cut, b: Built) => boolean) => this.body().flatMap((b) => (b.n || b.taper ? [] : b.cuts.filter((c) => c.o.kind === 'win' && ok(c, b)).map((c) => ({ b, c }))))
  door() {
    for (const b of this.body()) for (const c of b.cuts) if (c.o.kind === 'door' && !b.n && !c.door) return { b, c, f: b.sides[c.side].f }
    return null
  }

  /** On the ridge, or on a chimney: a bird or two. */
  birds(): boolean {
    const l = this.body().flatMap((b) =>
      b.n || b.roof.cover === 'glass' ? [] : b.shape.ridges.filter((r) => away(r[0], r[1]) > 0.8 && !r.every((p) => this.h.inside(b, p[0], p[1] + b.shape.spec.thick, p[2]))).map((r) => ({ b, r })),
    )
    const { d, h } = this
    if (!l.length) return false
    const { b, r } = d.pick(l)
    const n = d.pick([1, 2, 2, 3])
    const t0 = d.in(0.12, 0.6)
    const long = Math.hypot(r[1][0] - r[0][0], r[1][2] - r[0][2])
    const c = d.pick(FEATHERS)
    const lift = { tile: 0.12, thatch: 0.14, metal: 0.07, turf: -0.01 }[b.roof.cover as 'tile'] ?? 0.09
    let done = false
    for (let k = 0; k < n; k++) {
      const t = t0 + (k * d.in(0.24, 0.4)) / Math.max(1, long)
      if (t > 0.95) break
      const p = [0, 1, 2].map((j) => r[0][j] + (r[1][j] - r[0][j]) * t) as V3
      if (h.taken.some((q) => Math.hypot(q.x - p[0], q.z - p[2]) < q.r + 0.25) || h.inside(b, p[0], p[1] + 0.2, p[2])) continue
      bird(as(this.put, 'trim', 'none'), [p[0], p[1] + b.shape.spec.thick + lift, p[2]], d() * 6.3, c, 1.35, false)
      done = true
    }
    return done
  }
  /** A cat on a sill at the front. */
  cat(): boolean {
    const front = this.windows((c) => c.side === 0 && c.o.u1 - c.o.u0 > 0.55 && c.o.v0 > 0.6)
    const list = front.filter(({ c }) => c.o.floor === 0).concat(front)
    if (!list.length) return false
    const boxes = this.h.wl.box && this.h.rich > 1
    const { b, c } = list[0]
    if (boxes || this.h.wl.round === 'none' || this.h.rich < 1) return false
    const f = this.frame(b, c.side, c.o.v0)
    const u = c.o.u0 + inches(c).w * this.d.pick([0.3, 0.7])
    cat(as(this.put, 'trim', 'none'), at(f, u, c.o.v0 - 0.004, this.skin(b, c.o.v0)), Math.atan2(f.n[0], f.n[2]) + this.d.in(-0.6, 0.6), this.d.pick(FURS), 0.95, false)
    return true
  }
  /** A weather vane on an end of the ridge or on the tip of a tower. */
  vane(): boolean {
    const { h, d, look } = this
    const s = as(this.put, 'trim', 'iron')
    let p: V3 | null = null
    const tip = this.body().find((b) => b.n && b.shape.spec.kind === 'cone')
    if (tip) p = [tip.x, tip.shape.top + tip.shape.spec.thick, tip.z]
    else {
      const l = this.body().filter((b) => b.shape.ridges.length && b.roof.cover !== 'glass')
      if (!l.length) return false
      const b = l.reduce((q, o) => (o.shape.top > q.shape.top ? o : q))
      const r = b.shape.ridges[0]
      const t = this.m > 0 ? 0.9 : 0.1
      p = [0, 1, 2].map((j) => r[0][j] + (r[1][j] - r[0][j]) * t) as V3
      p[1] += b.shape.spec.thick - (b.roof.cover === 'turf' ? 0.09 : 0)
      if (h.taken.some((q) => Math.hypot(q.x - p![0], q.z - p![2]) < q.r + 0.3) || h.inside(b, p[0], p[1] + 0.2, p[2])) return false
    }
    const y = p[1]
    stick(s, [p[0], y - 0.4, p[2]], [p[0], y + 1.12, p[2]], 0.018, IRON)
    for (const [x, z] of [[1, 0], [0, 1]]) stick(s, [p[0] - x * 0.24, y + 0.42, p[2] - z * 0.24], [p[0] + x * 0.24, y + 0.42, p[2] + z * 0.24], 0.012, IRON) // prettier-ignore
    const a = d.in(-0.7, 0.7)
    const f: Frame = { o: [p[0], y, p[2]], u: [Math.cos(a), 0, -Math.sin(a)], n: [Math.sin(a), 0, Math.cos(a)] }
    const flat = (pts: P2[], c: V3) => plate(s, f, pts, -0.012, 0.012, c)
    flat([[-0.36, 0.68], [0.36, 0.68], [0.36, 0.71], [-0.36, 0.71]], IRON) // prettier-ignore
    flat([[0.34, 0.62], [0.5, 0.695], [0.34, 0.77]], IRON) // prettier-ignore
    flat([[-0.48, 0.61], [-0.34, 0.68], [-0.34, 0.71], [-0.48, 0.78]], IRON) // prettier-ignore
    // a cock, or a fish by the sea: gilded
    const c: V3 = mix([0.62, 0.42, 0.1], look.accent, 0.15)
    if (d.yes(0.7)) {
      flat([[-0.13, 0.98], [-0.06, 0.85], [0.08, 0.85], [0.15, 0.97], [0.09, 1.03], [-0.02, 0.96]], c) // prettier-ignore
      flat([[0.07, 0.98], [0.15, 0.96], [0.19, 1.1], [0.15, 1.15], [0.09, 1.12]], c) // prettier-ignore
      flat([[0.17, 1.06], [0.25, 1.08], [0.18, 1.11]], [0.7, 0.35, 0.05]) // prettier-ignore
      flat([[0.08, 1.11], [0.16, 1.13], [0.13, 1.2], [0.06, 1.18]], [0.6, 0.06, 0.03]) // prettier-ignore
      flat([[-0.08, 0.95], [-0.11, 0.9], [-0.26, 1.0], [-0.27, 1.14], [-0.17, 1.13]], dark(c, 0.8)) // prettier-ignore
      flat([[-0.02, 0.7], [0.03, 0.7], [0.03, 0.87], [-0.02, 0.87]], c) // prettier-ignore
    } else {
      flat([[-0.2, 0.9], [0, 0.82], [0.2, 0.86], [0.28, 0.92], [0.2, 0.99], [0, 1.03]], c) // prettier-ignore
      flat([[-0.16, 0.91], [-0.33, 0.8], [-0.29, 0.92], [-0.33, 1.04]], dark(c, 0.8)) // prettier-ignore
      flat([[-0.02, 0.7], [0.03, 0.7], [0.03, 0.85], [-0.02, 0.85]], c) // prettier-ignore
    }
    return true
  }
  /** Its number: a small plate by the door. */
  number(): boolean {
    const q = this.door()
    if (!q) return false
    const { b, c, f } = q
    const n = String(whole(this.d, 1, 39))
    const wide = 0.13 + n.length * 0.1
    // (a lamp hangs to the right of the door: there it goes lower)
    for (const s of [-1, 1]) {
      const v = Math.min(c.o.v1 - 0.05, c.o.v0 + 1.62) - (s > 0 ? 0.5 : 0)
      const u = s < 0 ? c.o.u0 - 0.3 - wide / 2 : c.o.u1 + 0.3 + wide / 2
      if (Math.abs(u) + wide / 2 > b.sides[c.side].half - 0.04) continue
      if (b.cuts.some((o) => o !== c && o.side === c.side && o.o.u0 - 0.12 < u + wide / 2 && o.o.u1 + 0.12 > u - wide / 2 && o.o.v0 < v + 0.2)) continue
      if (this.h.covered(b, b.sides[c.side], u - wide / 2, u + wide / 2, v, v + 0.2)) continue
      const e = this.skin(b, v)
      const s2 = this.put.trim
      const back = this.look.door
      bar(s2, f, u - wide / 2 - 0.02, u + wide / 2 + 0.02, v - 0.02, v + 0.22, 0, e + 0.02, WHITE, 'k')
      bar(s2, f, u - wide / 2, u + wide / 2, v, v + 0.2, e + 0.01, e + 0.027, back, 'k')
      const ink: V3 = Math.max(...back) > 0.55 ? [0.04, 0.05, 0.08] : [0.88, 0.85, 0.76]
      // (seven strokes a figure, as a clock's)
      const S: Record<string, string> = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' }
      n.split('').forEach((g, k) => {
        const x = u + (k - (n.length - 1) / 2) * 0.1
        const [w, t, m] = [0.028, 0.009, v + 0.1]
        const at7: Record<string, [number, number, number, number]> = { a: [-w - t, w + t, m + 0.056, m + 0.074], g: [-w, w, m - 0.009, m + 0.009], d: [-w - t, w + t, m - 0.074, m - 0.056], f: [-w - t, -w + t, m, m + 0.065], b: [w - t, w + t, m, m + 0.065], e: [-w - t, -w + t, m - 0.065, m], c: [w - t, w + t, m - 0.065, m] } // prettier-ignore
        for (const j of S[g]) bar(s2, f, x + at7[j][0], x + at7[j][1], at7[j][2], at7[j][3], e + 0.02, e + 0.0285, ink, 'klrtb')
      })
      return true
    }
    return false
  }
  /** A wreath on the door. */
  wreath(): boolean {
    const q = this.door()
    if (!q || ['barn', 'glass', 'bay', 'roll'].includes(q.b.door?.kind ?? 'glass')) return false
    const { c, f } = q
    const s = as(this.put, 'trim', 'leaf')
    const two = q.b.door!.kind === 'double'
    const u = inches(c).mid + (two ? inches(c).w * 0.25 * this.m : 0)
    const v = c.o.v0 + 1.45
    const e = -c.o.deep + 0.105
    const green: V3 = mix([0.05, 0.13, 0.03], [0.2, 0.3, 0.07], this.d())
    hoop(s, at(f, u, v, e), 0.15, 0.045, green, f.n, 9, 4)
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3
      const p = at(f, u + Math.sin(a) * 0.15, v + Math.cos(a) * 0.15, e + 0.035)
      turned(s, p[0], p[2], [[0, p[1] - 0.03], [0.028, p[1]], [0, p[1] + 0.03]], 4, k % 2 ? this.look.flower : [0.6, 0.05, 0.03]) // prettier-ignore
    }
    for (const m of [-1, 1]) plate(s, f, m > 0 ? [[u, v - 0.17], [u + 0.09, v - 0.22], [u + 0.09, v - 0.11]] : [[u, v - 0.17], [u - 0.09, v - 0.11], [u - 0.09, v - 0.22]], e - 0.02, e + 0.05, [0.6, 0.06, 0.04]) // prettier-ignore
    return true
  }
  /** A window thrown open: its two leaves out, a curtain blown over the sill. */
  open(): boolean {
    const l = this.windows(
      (c, b) => c.o.arch < 0.01 && c.room > c.o.u1 - c.o.u0 + 0.4 && (c.side === 0 || c.o.floor > 0) && !this.h.covered(b, b.sides[c.side], c.o.u0 - 0.4, c.o.u1 + 0.4, c.o.v0, c.o.v1),
    )
    if (!l.length) return false
    const { b, c } = this.d.pick(l)
    const { u0, u1, v0, v1 } = c.o
    const f = this.frame(b, c.side, v0)
    const e = this.skin(b, v0) - 0.002
    const w = (u1 - u0) / 2 - 0.01
    const c1 = this.h.wl.frame
    for (const m of [-1, 1]) {
      // (hinged at the side, turned well over a right angle)
      const a = this.d.in(1.75, 2.35)
      const o = at(f, m < 0 ? u0 : u1, 0, e)
      const dir = [0, 1, 2].map((k) => f.u[k] * -m * Math.cos(a) + f.n[k] * Math.sin(a)) as V3
      const g: Frame = m < 0 ? { o, u: dir, n: [-dir[2], 0, dir[0]] } : { o, u: [-dir[0], 0, -dir[2]], n: [dir[2], 0, -dir[0]] }
      const [p, q] = m < 0 ? [0, w] : [-w, 0]
      plate(this.put.trim, g, [[p, v0 + 0.02], [q, v0 + 0.02], [q, v1 - 0.02], [p, v1 - 0.02]], -0.018, 0.018, c1) // prettier-ignore
      for (const [x, y] of [
        [v0 + 0.09, (v0 + v1) / 2 - 0.02],
        [(v0 + v1) / 2 + 0.02, v1 - 0.09],
      ])
        // (through the sash: in a crooked house a pane laid on it would stand off it)
        plate(this.put.glass, g, [[p + 0.06, x], [q - 0.06, x], [q - 0.06, y], [p + 0.06, y]], -0.022, 0.022, [0.2, 0.21, 0.2]) // prettier-ignore
    }
    const pale = mix(WHITE, this.look.flower, 0.12)
    const top = (u: number, out: number, y: number) => at(f, u, y, out)
    const D = -c.o.deep + 0.0024
    for (const m of [-1, 1]) {
      const u = m < 0 ? u0 + 0.03 : u1 - 0.03
      const x = (t: number) => u - m * t * (u1 - u0) * 0.42
      const rows: [number, number, number][] = [[v1 - 0.02, D, 1], [v0 + (v1 - v0) * 0.55, D + 0.05, 0.85], [v0 + 0.06, this.skin(b, v0) + 0.1, 0.7], [v0 - 0.2, this.skin(b, v0) + 0.2, 0.8]] // prettier-ignore
      for (let k = 0; k < 3; k++)
        for (const i of [0, 1]) {
          const q = (r: number, t: number) => top(x((t / 2) * rows[r][2]), rows[r][1] + (t === 1 ? 0.05 : 0), rows[r][0] + (r === 3 ? t * 0.03 : 0))
          face(as(this.put, 'leaf', 'cloth'), [q(k + 1, i), q(k + 1, i + 1), q(k, i + 1), q(k, i)], dark(pale, i ? 0.82 : 1), 0)
        }
    }
    return true
  }
  /** Flowers hanging on a bracket at both sides of the door. */
  baskets(): boolean {
    const q = this.door()
    if (!q) return false
    const { b, c, f } = q
    let done = false
    for (const s of [-1, 1]) {
      const u = s < 0 ? c.o.u0 - 0.42 : c.o.u1 + 0.42
      const v = Math.min(c.o.v1 + 0.12, b.top - 0.25)
      if (!this.free(b, c.side, u - 0.15, u + 0.15, v - 0.7, v + 0.02, 0)) continue
      const e = this.skin(b, v)
      stick(as(this.put, 'trim', 'iron'), at(f, u, v, -0.02), at(f, u, v + 0.03, e + 0.36), 0.014, IRON)
      stick(as(this.put, 'trim', 'iron'), at(f, u, v - 0.22, e - 0.03), at(f, u, v, e + 0.2), 0.01, IRON)
      bring(this.h, at(f, u, v + 0.015, e + 0.31), 0, (y) => hang(y, [0, 0, 0], 1.05), { fine: 0.35 })
      this.take(b, c.side, u - 0.2, u + 0.2, v - 0.7, v + 0.05)
      done = true
    }
    return done
  }
  /** Washing on a line between two arms, under a window above or along a side wall. */
  washing(): boolean {
    const { d } = this
    for (const b of this.body()) {
      if (b.n || b.taper) continue
      for (const w of d.yes() ? [1, 3, 2] : [3, 1, 2]) {
        const side = b.sides[w]
        const half = Math.min(1.25, side.half - 0.3)
        if (half < 0.7) continue
        for (const v of b.floors > 1 ? [b.base + b.fh + 0.55, b.base + 1.95] : [b.base + 1.95]) {
          const u = Math.max(-side.half + half + 0.2, Math.min(side.half - half - 0.2, d.in(-0.6, 0.6)))
          if (v > b.top - 0.1 || this.h.covered(b, side, u - half, u + half, v - 1, v)) continue
          const f = this.frame(b, w, v)
          const blocked = this.h.solids.some((s) =>
            [-half, 0, half].some(
              (x) => Math.abs(at(f, u + x, 0, 0.5)[0] - s.at[0]) < s.half[0] + 0.3 && Math.abs(at(f, u + x, 0, 0.5)[2] - s.at[2]) < s.half[2] + 0.3 && s.at[1] + s.half[1] > v - 0.9,
            ),
          )
          if (blocked || [-half, half].some((x) => b.cuts.some((c) => c.side === w && c.o.u0 - 0.1 < u + x && c.o.u1 + 0.1 > u + x && c.o.v0 - 0.1 < v + 0.05 && c.o.v1 > v - 0.4))) continue
          const e = this.skin(b, v)
          const out = e + 0.55
          for (const x of [-half, half]) {
            stick(as(this.put, 'trim', 'wood'), at(f, u + x, v, -0.02), at(f, u + x, v, out + 0.05), 0.02, this.look.wood)
            stick(as(this.put, 'trim', 'wood'), at(f, u + x, v - 0.36, e - 0.03), at(f, u + x, v - 0.01, e + 0.34), 0.014, this.look.wood)
          }
          bring(this.h, [0, 0, 0], 0, (y) => washLine(y, at(f, u - half, v, out), at(f, u + half, v, out), 0.05, 0.9), { fine: 0.4 })
          return true
        }
      }
    }
    return false
  }
  /** The widest slope to lay something on: from its eaves, along and up. */
  slope(min: number, front: boolean) {
    let best: { b: Built; o: V3; u: V3; v: V3; n: V3; long: number; high: number } | null = null
    for (const b of this.body()) {
      if (b.n || ['thatch', 'turf', 'glass'].includes(b.roof.cover)) continue
      for (const p of b.shape.faces) {
        if (p.length < 4) continue
        const u = unit([p[1][0] - p[0][0], 0, p[1][2] - p[0][2]])
        const long = Math.hypot(p[1][0] - p[0][0], p[1][2] - p[0][2])
        const v0: V3 = [p[3][0] - p[0][0], p[3][1] - p[0][1], p[3][2] - p[0][2]]
        const along = v0[0] * u[0] + v0[2] * u[2]
        const w: V3 = [v0[0] - u[0] * along, v0[1], v0[2] - u[2] * along]
        const high = Math.hypot(...w)
        const v = unit(w)
        const n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
        // (only slopes: a flat top has no ladder on it)
        if (v[1] < 0.12 || long < min || high < 1.4) continue
        const good = long * high * (front && n[2] > 0.2 ? 2 : 1)
        if (!best || good > best.long * best.high * (front && best.n[2] > 0.2 ? 2 : 1)) best = { b, o: p[0], u, v, n: n[1] > 0 ? n : (n.map((x) => -x) as V3), long, high }
      }
    }
    return best
  }
  /** Is this bit of a slope free: no chimney, dormer or wing over it? */
  bare(q: NonNullable<ReturnType<Life['slope']>>, u0: number, u1: number, v0: number, v1: number) {
    for (let i = 0; i <= 4; i++)
      for (let j = 0; j <= 4; j++) {
        const [a, c] = [u0 + ((u1 - u0) * i) / 4, v0 + ((v1 - v0) * j) / 4]
        const p = [0, 1, 2].map((k) => q.o[k] + q.u[k] * a + q.v[k] * c + q.n[k] * 0.25) as V3
        if (this.h.taken.some((t) => Math.hypot(t.x - p[0], t.z - p[2]) < t.r + 0.3)) return false
        // (a side that narrows upward has no roof under its corners)
        if (Math.abs(q.b.shape.high(p[0] - q.n[0] * 0.25, p[2] - q.n[2] * 0.25, true) - q.o[1] - q.v[1] * c) > 0.2) return false
        if (this.h.list.some((o) => o !== q.b && p[1] - 0.3 < o.shape.high(p[0], p[2], true) + 0.4 && p[1] > o.foot - 0.5)) return false
      }
    return true
  }
  /** A ladder lying on the roof, hooked over its ridge. */
  ladder(): boolean {
    const q = this.slope(2.2, true)
    if (!q || q.b.shape.spec.kind === 'gambrel' || q.b.shape.spec.kind === 'mansard' || q.v[1] < 0.35) return false
    const s = as(this.put, 'trim', 'wood')
    const up = q.b.shape.spec.thick + ({ metal: 0.042, boards: 0.042, tile: 0.09 }[q.b.roof.cover as 'tile'] ?? 0.068)
    const p = (a: number, c: number, e = 0): V3 => [0, 1, 2].map((k) => q.o[k] + q.u[k] * a + q.v[k] * c + q.n[k] * (up + e)) as V3
    for (const t of [0.72, 0.3, 0.5, 0.85, 0.15]) {
      const a = q.long * (this.m > 0 ? t : 1 - t)
      if (a < 0.5 || a > q.long - 0.5 || !this.bare(q, a - 0.3, a + 0.3, 0.2, q.high)) continue
      const c = mix(this.look.wood, [0.5, 0.33, 0.17], 0.4)
      for (const m of [-0.19, 0.19]) stick(s, p(a + m, 0.25, -0.042), p(a + m, q.high + 0.02, -0.042), 0.038, c)
      const n = Math.floor((q.high - 0.4) / 0.38)
      for (let k = 0; k < n; k++) stick(s, p(a - 0.19, 0.45 + k * 0.38, -0.032), p(a + 0.19, 0.45 + k * 0.38, -0.032), 0.02, dark(c, 1.15), false)
      return true
    }
    return false
  }
  /** Panels that drink the sun, on a slope or stood on a flat roof. */
  sun(): boolean {
    const s = as(this.put, 'trim', 'glass')
    const [deep, rim]: V3[] = [[0.018, 0.035, 0.09], [0.5, 0.52, 0.55]] // prettier-ignore
    const panel = (o: V3, u: V3, v: V3, n: V3, w: number, l: number, stood = false) => {
      box3(s, o, u, v, n, [0, w], [0, l], [stood ? -0.06 : -0.19, 0], rim, 0)
      const q = (a: number, c: number, e: number) => [0, 1, 2].map((k) => o[k] + u[k] * a + v[k] * c + n[k] * e) as V3
      const pts = [q(0.03, 0.03, 0.002), q(w - 0.03, 0.03, 0.002), q(w - 0.03, l - 0.03, 0.002), q(0.03, l - 0.03, 0.002)]
      face(s, pts, [deep, deep, mix(deep, [0.1, 0.2, 0.4], 0.5), mix(deep, [0.1, 0.2, 0.4], 0.3)], 0)
      for (const t of [0.34, 0.67]) box3(s, q(0, l * t, 0), u, v, n, [0.03, w - 0.03], [-0.008, 0.008], [-0.01, 0.006], rim, 0, 'k')
      box3(s, q(w / 2, 0, 0), u, v, n, [-0.008, 0.008], [0.03, l - 0.03], [-0.01, 0.006], rim, 0, 'k')
    }
    const flat = this.body().find((b) => !b.n && ['flat', 'parapet'].includes(b.shape.spec.kind) && b.hw > 1.6)
    if (flat) {
      const y = flat.top + (flat.shape.spec.kind === 'flat' ? flat.shape.spec.thick : 0)
      const n = Math.min(4, Math.floor((flat.hw * 2 - 1.2) / 1.05))
      let some = false
      for (let k = 0; k < n; k++) {
        const x = flat.x + (k - n / 2) * 1.05
        const z = flat.z + 0.35
        if (this.h.taken.some((t) => Math.hypot(t.x - x - 0.5, t.z - z + 0.5) < t.r + 0.8) || this.h.inside(flat, x + 0.5, y + 0.3, z - 0.5)) continue
        panel([x, y + 0.16, z], [1, 0, 0], [0, 0.5, -0.866], [0, 0.866, 0.5], 1, 1.5, true)
        for (const e of [0.12, 0.88]) {
          stick(s, [x + e, y - 0.02, z - 1.24], [x + e, y + 0.82, z - 1.24], 0.025, rim)
          stick(s, [x + e, y - 0.02, z - 0.08], [x + e, y + 0.17, z - 0.08], 0.025, rim)
        }
        some = true
      }
      return some
    }
    const q = this.slope(2.4, true)
    if (!q || q.v[1] > 0.86) return false
    const up = q.b.shape.spec.thick + 0.13
    const l = Math.min(1.6, q.high - 0.7)
    const most = Math.min(4, Math.floor((q.long - 0.6) / 1.03))
    for (let n = most; n > 0; n--)
      for (const t of [0.5, 0.35, 0.65, 0.22, 0.78]) {
        const a = Math.max(0.3, Math.min(q.long - 0.3 - n * 1.03, q.long * t - (n * 1.03) / 2))
        const c = q.high - l - 0.35
        if (!this.bare(q, a, a + n * 1.03, c, c + l)) continue
        for (let k = 0; k < n; k++) panel([0, 1, 2].map((j) => q.o[j] + q.u[j] * (a + k * 1.03) + q.v[j] * c + q.n[j] * up) as V3, q.u, q.v, q.n, 1, l)
        return true
      }
    return false
  }
  /** A dish on a high wall. */
  dish(): boolean {
    const s = this.put.trim
    const iron = as(this.put, 'trim', 'iron')
    for (const b of this.body()) {
      if (b.n || b.taper) continue
      for (const w of [this.m > 0 ? 1 : 3, 0, 2]) for (const e of [1, -1]) {
        const u = e * (b.sides[w].half - 0.45)
        const v = b.top - 0.75
        if (v < 1.9 || !this.free(b, w, u - 0.3, u + 0.3, v - 0.35, v + 0.4)) continue
        const f = this.frame(b, w, v)
        const o = at(f, u, v, this.skin(b, v) + 0.34)
        stick(iron, at(f, u, v - 0.05, -0.03), o, 0.022, IRON)
        const n = unit([f.n[0] + f.u[0] * 0.4, 0.45, f.n[2] + f.u[2] * 0.4])
        const x = unit([n[2], 0, -n[0]])
        const y: V3 = [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]]
        const p = (r: number, k: number, d: number) => [0, 1, 2].map((j) => o[j] + (x[j] * Math.cos((k * Math.PI) / 5) + y[j] * Math.sin((k * Math.PI) / 5)) * r + n[j] * d) as V3
        const [front, back]: V3[] = [[0.72, 0.72, 0.7], [0.5, 0.5, 0.5]] // prettier-ignore
        for (let k = 0; k < 10; k++) {
          face(s, [p(0, 0, 0.02), p(0.2, k, 0.05), p(0.2, k + 1, 0.05)], front, 0)
          face(s, [p(0.2, k, 0.05), p(0.33, k, 0.13), p(0.33, k + 1, 0.13), p(0.2, k + 1, 0.05)], dark(front, 1.06), 0)
          face(s, [p(0.33, k, 0.13), p(0, 0, -0.01), p(0.33, k + 1, 0.13)], back, 0)
        }
        stick(iron, p(0.31, 7, 0.115), p(0, 0, 0.3), 0.01, IRON)
        turned(s, p(0, 0, 0.3)[0], p(0, 0, 0.3)[2], [[0.035, p(0, 0, 0.3)[1] - 0.04], [0.035, p(0, 0, 0.3)[1] + 0.04]], 6, back, { foot: true, top: true }) // prettier-ignore
        this.take(b, w, u - 0.35, u + 0.35, v - 0.4, v + 0.4)
        return true
      } // prettier-ignore
    }
    return false
  }
  /** Pipes down from the eaves, at the corners. */
  pipes(): boolean {
    let n = 0
    const c = mix(this.look.trim, IRON, 0.25)
    for (const b of this.body()) {
      if (b.n || b.taper || b.foot > 0.1 || n > 1 || ['thatch', 'turf', 'glass'].includes(b.roof.cover)) continue
      const { kind, turn, over, slope } = b.shape.spec
      for (const w of [0, this.m > 0 ? 1 : 3, 2]) {
        // (water comes off the walls the roof falls to)
        if (['gable', 'half', 'gambrel', 'shed'].includes(kind) && (w + turn) % 2 === 1) continue
        if (kind === 'shed' && w !== turn % 4) continue
        const e = -this.m
        const f = b.sides[w].f
        const u = e * (b.sides[w].half - 0.16)
        const pal = ['parapet', 'steps'].includes(kind)
        const drop = pal || kind === 'flat' ? 0.04 : Math.min(0.5, over * slope)
        const y = b.top - drop
        const far = pal ? 0.1 : Math.max(0.1, over - 0.02)
        if (b.cuts.some((q) => q.side === w && q.o.u0 - 0.14 < u + 0.06 && q.o.u1 + 0.14 > u - 0.06) || [b.top - 0.3, 0.9].some((v) => this.h.covered(b, b.sides[w], u - 0.06, u + 0.06, 0.1, v)))
          continue
        const d = this.skin(b, 0) + 0.075
        const s = as(this.put, 'trim', 'iron')
        const low = Math.max(0.3, y - 0.32)
        const step = b.jetty && b.floors > 1 ? b.jetty : 0
        if (step) continue
        if (far > d + 0.08) stick(s, at(f, u, y + 0.04, far), at(f, u, low, d), 0.042, c)
        stick(s, at(f, u, far > d + 0.08 ? low + 0.03 : y, d), at(f, u, 0.12, d), 0.042, c)
        stick(s, at(f, u, 0.15, d - 0.02), at(f, u, 0.05, d + 0.2), 0.042, c)
        for (const v of [0.9, (low + 0.9) / 2, low - 0.12]) bar(s, f, u - 0.065, u + 0.065, v, v + 0.05, -0.02, d + 0.055, dark(c, 0.8))
        this.take(b, w, u - 0.1, u + 0.1, 0, b.top)
        n++
        break
      }
    }
    return n > 0
  }
  /** Where the plaster fell and the bricks look out, or where it was mended in another tone. */
  patches(): boolean {
    const { d, h } = this
    let n = 0
    for (let k = 0; k < 26 && n < 3; k++) {
      const b = d.pick(this.body())
      if (!b || b.n || b.taper) continue
      const w = whole(d, 0, 3)
      const v = d.in(0.5, b.top - 0.5)
      const kind = h.kindOf(b, v > b.base + b.fh ? 1 : 0)
      if (!['plaster', 'clay'].includes(kind)) continue
      const [a, c] = [d.in(0.28, 0.6), d.in(0.2, 0.42)]
      // (not over the line where the upper floor steps out, or is of something else)
      if ((b.jetty || b.from === 1) && v - c < b.base + b.fh + 0.1 && v + c > b.base + b.fh - 0.3) continue
      const u = d.in(-1, 1) * (b.sides[w].half - a - 0.1)
      if (!this.free(b, w, u - a, u + a, v - c, v + c)) continue
      const f = this.frame(b, w, v)
      const col = v > b.base + b.fh && b.from === 1 ? b.upper : b.wall
      const pts = (g: number): P2[] => Array.from({ length: 8 }, (_, i) => {
        const t = (i / 8) * Math.PI * 2 + 0.3
        const r = g * (0.8 + 0.2 * Math.abs(Math.sin(i * 2.7 + u * 9)))
        return [u + Math.cos(t) * a * r, v + Math.sin(t) * c * r]
      }) // prettier-ignore
      const s = as(this.put, 'trim', 'plaster')
      if (d.yes(0.55)) {
        plate(s, f, pts(1), -0.01, 0.007, dark(col, 0.72), 'k')
        plate(as(this.put, 'trim', 'brick'), f, pts(0.88), -0.01, 0.011, mix(this.look.stone, [0.42, 0.22, 0.13], 0.6), 'k')
        const brick: V3 = [0.5, 0.2, 0.11]
        for (let r = -1; r <= 1; r++)
          for (const x of r % 2 ? [-0.24, 0.02] : [-0.36, -0.11, 0.14]) {
            const [p, y] = [u + x, v + r * 0.1]
            if (Math.abs(p + 0.11 - u) > a * 0.62 || Math.abs(r * 0.1) + 0.05 > c * 0.62) continue
            bar(as(this.put, 'trim', 'brick'), f, p, p + 0.22, y - 0.04, y + 0.04, 0, 0.02, dark(brick, d.in(0.8, 1.25)), 'k')
          }
      } else plate(s, f, pts(1), -0.01, 0.009, mix(col, d.yes() ? WHITE : [0.3, 0.26, 0.2], 0.16), 'k')
      this.take(b, w, u - a, u + a, v - c, v + c)
      n++
    }
    return n > 0
  }
  /** Small striped awnings over the windows of the front. */
  awnings(): boolean {
    const l = this.windows((c, b) => c.side === 0 && c.o.arch < 0.01 && b.top - c.o.v1 > 0.2 && !this.h.covered(b, b.sides[0], c.o.u0 - 0.1, c.o.u1 + 0.1, c.o.v1 - 0.4, c.o.v1 + 0.2)).slice(0, 5)
    if (!l.length) return false
    const [c1, c2] = [this.look.accent, mix(this.look.trim, WHITE, 0.5)]
    for (const { b, c } of l) {
      const f = this.frame(b, 0, c.o.v0)
      const e = this.skin(b, c.o.v0)
      const [a, z, y] = [c.o.u0 - 0.1, c.o.u1 + 0.1, c.o.v1 + 0.12]
      const [lo, out] = [y - 0.36, e + 0.5]
      const n = 4
      const s = as(this.put, 'leaf', 'cloth')
      for (let k = 0; k < n; k++) {
        const [p, q] = [a + ((z - a) * k) / n, a + ((z - a) * (k + 1)) / n]
        const col = k % 2 ? c2 : c1
        face(s, [at(f, p, lo, out), at(f, q, lo, out), at(f, q, y, e - 0.01), at(f, p, y, e - 0.01)], col, 0)
        face(s, [at(f, p, lo, out), at(f, (p + q) / 2, lo - 0.13, out + 0.005), at(f, q, lo, out)], dark(col, 0.92), 0)
      }
      face(s, [at(f, a, lo, out), at(f, a, y, e - 0.01), at(f, a, lo, e - 0.01)], dark(c1, 0.85), 0)
      face(s, [at(f, z, lo, out), at(f, z, lo, e - 0.01), at(f, z, y, e - 0.01)], dark(c2, 0.85), 0)
    }
    return true
  }
  /** Left alone, plaster falls off its walls and what they are built of looks out: a flat face just over the wall. */
  falling() {
    const d = this.d.of('falling')
    const s = this.put.stone.i.length ? this.put.stone : this.put.trim
    const l = later(s)
    const body = this.body()
    if (!body.length) return
    for (let k = 0, n = 0; k < 24 && n < 4; k++) {
      const b = d.pick(body)
      const [w, a, c] = [whole(d, 0, 3), d.in(0.3, 0.75), d.in(0.22, 0.5)]
      const [x, y, at0, brick] = [d.in(-1, 1), d(), d.in(0.15, 0.9), d.in(0.8, 1.2)]
      if (b.n || b.taper) continue
      const v = b.foot + c + 0.1 + y * Math.max(0, b.top - b.foot - c * 2 - 0.2)
      if (!['plaster', 'clay', 'timber'].includes(this.h.kindOf(b, v > b.base + b.fh ? 1 : 0))) continue
      if ((b.jetty || b.from === 1) && v - c < b.base + b.fh + 0.1 && v + c > b.base + b.fh - 0.3) continue
      const u = x * (b.sides[w].half - a - 0.1)
      if (!this.free(b, w, u - a, u + a, v - c, v + c, 0.02)) continue
      const pts = Array.from({ length: 9 }, (_, i): P2 => {
        const [t, r] = [(i / 9) * Math.PI * 2, 0.82 + 0.18 * Math.abs(Math.sin(i * 2.3 + x * 9))]
        return [u + Math.cos(t) * a * r, v + Math.sin(t) * c * r]
      })
      const from = l.shape.count
      face(l.shape, pts.map((p) => at(this.frame(b, w, v), p[0], p[1], 0.002)), dark(mix(this.look.stone, [0.42, 0.18, 0.1], 0.72), brick), 1) // prettier-ignore
      l.comes.push({ from, to: l.shape.count, at: at0, spare: true })
      this.take(b, w, u - a, u + a, v - c, v + c)
      n++
    }
  }
  /** Nobody is coming back: panes are broken, boards are nailed over more windows and at the last over the
   *  door, and a shutter that fell stands on the ground against the wall. (raise.ts: shutters that hang, the first boards.) */
  closing() {
    const d = this.d.of('closing')
    const s = as(this.put, 'trim', 'wood')
    const l = later(s.i.length ? s : this.put.trim)
    const grey = mix(this.look.wood, [0.5, 0.42, 0.32], 0.45)
    const come = (at0: number, draw: (s: Shape) => void) => {
      const from = l.shape.count
      draw(l.shape)
      if (l.shape.count > from) l.comes.push({ from, to: l.shape.count, at: at0, spare: true })
    }
    /** a plank from one place on a wall to another */
    const plank = (f: Frame, [a, b]: P2, [c, e]: P2, half: number, skin: number, dim: number) =>
      come(dim, (q) => {
        const n = Math.hypot(c - a, e - b)
        const [x, y] = [(-(e - b) / n) * half, ((c - a) / n) * half]
        plate(q, f, [[a - x, b - y], [c - x, e - y], [c + x, e + y], [a + x, b + y]], -0.006, skin, dark(grey, 0.75 + 0.5 * ((a * 7.3 + b * 3.1) % 1) ** 2)) // prettier-ignore
      })
    const all = this.windows((c, b) => c.room > 0.42 && !this.h.covered(b, b.sides[c.side], c.o.u0, c.o.u1, c.o.v0, c.o.v1))
      .map((q) => ({ ...q, late: d() + (q.c.side === 0 ? 0 : 0.6), at: d.in(0.3, 0.9), how: d(), lean: d.in(0.1, 0.3) * (d.yes() ? 1 : -1), jag: d() }))
      .sort((a, b) => a.late - b.late)
      .slice(0, 7)
    for (const { b, c, at: when, how, lean, jag } of all) {
      const { o } = c
      const f = this.frame(b, c.side, o.v0)
      const [w, h] = [(o.u1 - o.u0) / 2, o.v1 - o.arch - o.v0]
      const [mu, mv] = [(o.u0 + o.u1) / 2, o.v0 + h / 2]
      if (how < 0.62) {
        // (what is left of the glass stands in the frame: splinters pointing in, pale before the dark of the room)
        const g = later(this.put.glass)
        const from = g.shape.count
        const deep = this.h.far ? this.skin(b, o.v0) + 0.042 : -o.deep + 0.002
        const P = (x: number, y: number) => at(f, mu + x * w * 0.93, mv + y * h * 0.46, deep)
        const [n, m, up] = [0.3 + 0.5 * jag, lean > 0 ? 1 : -1, (jag * 7) % 1 > 0.5 ? 1 : -1]
        for (const [p, q, r] of [
          [[-1, -1], [0.25, -1], [-0.45, -0.25 - 0.3 * n]],
          [[1, -1], [1, 0.1 + 0.4 * n], [0.2, -0.45]],
          [[1, 1], [-0.1 - 0.4 * n, 1], [0.55, 0.3]],
        ].slice(jag * 13 % 1 > 0.6 ? 1 : 0) as P2[][]) face(g.shape, (m * up > 0 ? [p, q, r] : [p, r, q]).map((e) => P(e[0] * m, e[1] * up)), dark([0.42, 0.47, 0.46], 0.8 + 0.4 * jag), 0) // prettier-ignore
        g.comes.push({ from, to: g.shape.count, at: when, spare: true, step: 'boards' })
      } else {
        const skin = this.h.kindOf(b, o.floor > 0 ? 1 : 0) === 'logs' ? b.skin : 0
        const y = mv + h * (jag - 0.5) * 0.3
        plank(f, [mu - w - 0.17, y - w * lean], [mu + w + 0.17, y + w * lean], 0.09, skin + 0.088, when)
      }
    }
    const door = this.door()
    if (door && door.c.o.arch < 0.01) {
      const { o } = door.c
      const h = o.v1 - o.v0
      const skin = this.h.kindOf(door.b, 0) === 'logs' ? door.b.skin : 0
      const wide = 0.2
      plank(door.f, [o.u0 - wide, o.v0 + h * 0.36], [o.u1 + wide, o.v0 + h * 0.66], 0.095, skin + 0.1, 0.9)
      plank(door.f, [o.u0 - wide, o.v0 + h * 0.72], [o.u1 + wide, o.v0 + h * 0.52], 0.095, skin + 0.13, 0.95)
    }
    // the shutter that came off
    const one = this.h.wl.shutters === 'none' ? undefined : all.find((q) => q.c.side === 0 && q.c.o.floor === 0)
    if (!one || one.b.foot > 0.05) return
    const { o } = one.c
    const [half, tall, u] = [Math.min(0.32, (o.u1 - o.u0) / 4), Math.min(1.2, (o.v1 - o.v0) * 0.95), (o.u0 + o.u1) / 2 + one.lean * 2]
    const f = one.b.sides[0].f
    if (this.h.covered(one.b, one.b.sides[0], u - half, u + half, 0.1, tall)) return
    come(0.7, (q) => {
      // (its foot stands on the ground and its head touches the wall: it is held by both)
      const wall = this.skin(one.b, o.v0) - 0.004
      const col = dark(this.look.accent, 0.8)
      const P = (m: number, y: number, e: number) => at(f, u + m * half, y ? tall * 0.94 : 0, (y ? wall : 0.36) + e)
      const [a, b, c, e] = [P(-1, 0, 0.035), P(1, 0, 0.035), P(1, 1, 0.035), P(-1, 1, 0.035)]
      const [i, j, k, n] = [P(-1, 0, 0), P(1, 0, 0), P(1, 1, 0), P(-1, 1, 0)]
      for (const pts of [[a, b, c, e], [j, i, n, k], [b, j, k, c], [i, a, e, n], [e, c, k, n], [i, j, b, a]]) face(q, pts, col, 0.3) // prettier-ignore
    })
  }
}

/** From which neglect each sign of life is gone: whoever fed the cat went first. (The birds stay.) */
const GOES: Partial<Record<string, number>> = { cat: 0.12, washing: 0.15, wreath: 0.2, open: 0.3, baskets: 0.35, awnings: 0.55 }
/** What comes with neglect is bent, moved and put in the middle with the house it comes to. */
function follow(h: House) {
  const [lean, thing] = [h.lean.bind(h), h.thing.bind(h)]
  const all = () => Object.values(h.put).map(later)
  const turns = () => all().flatMap((l) => l.falls.flatMap((f) => f.turns ?? []))
  h.lean = (...a) => {
    const [put, marks] = [h.put, h.marks]
    const list = turns()
    h.put = { ...put, ...Object.fromEntries(all().map((l, k) => [`later-${k}`, l.shape])) }
    h.marks = [...marks, ...list.map((t) => ({ kind: 'top' as const, at: t.about }))]
    lean(...a)
    list.forEach((t, k) => (t.about = h.marks[marks.length + k].at))
    h.put = put
    h.marks = marks
  }
  h.thing = (...a) => {
    const [t, [x, z]] = thing(...a)
    for (const l of all()) {
      l.built = true
      l.shape.warp((p, q, r) => [p - x, q, r - z])
    }
    for (const q of turns()) q.about = [q.about[0] - x, q.about[1], q.about[2] - z]
    return [t, [x, z]]
  }
}

/** What a building shows of those who live in it: `much` 0 to 1. */
export function live(h: House, v: Values, much: number, d: Dice, m: number) {
  const q = new Life(h, d, m)
  const kind = txt(v, 'kind')
  follow(h)
  signs(h, v, much, d, q, kind)
  q.falling()
  q.closing()
}
function signs(h: House, v: Values, much: number, d: Dice, q: Life, kind: string) {
  // (panels and a dish are of today: asked for by a setting of their own)
  if (yes(v, 'sun')) {
    q.sun()
    if (d.yes(0.6)) q.dish()
  }
  if (much < 0.08) return
  const tale = ['shroom', 'stump', 'hut', 'castle', 'float', 'aframe'].includes(kind)
  const public2 = ['works', 'fire', 'station', 'school', 'hall', 'barn'].includes(kind)
  const all: [keyof Life & ('birds' | 'cat' | 'vane' | 'number' | 'wreath' | 'open' | 'baskets' | 'washing' | 'ladder' | 'pipes' | 'patches' | 'awnings'), number][] = [
    ['birds', 3], ['vane', kind === 'barn' ? 3 : kind === 'castle' ? 0 : 1], ['pipes', tale ? 0 : 2.4], ['patches', tale ? 0 : 1.6], ['ladder', tale || public2 ? 0 : 1.1],
    ['number', tale || public2 ? 0 : 2.6], ['cat', public2 ? 0.5 : 2.2], ['wreath', public2 ? 0 : 1.6], ['open', public2 ? 0.4 : 2.4], ['baskets', public2 ? 0.5 : 1.8], ['washing', tale || public2 || kind === 'shop' || kind === 'cafe' ? 0 : 1.8],
    ['awnings', tale || public2 || h.wall === 'logs' || yes(v, 'boxes') || txt(v, 'shutters') !== 'none' ? 0 : 1.2],
  ] // prettier-ignore
  let left = Math.round((1.5 + much * 6.5) * (1 - h.thrift * 0.16))
  // (a round house has room for little else: not a vane on every one)
  const vane = d.yes(0.28)
  const pool = all.filter(([k, w]) => w > 0 && (k !== 'vane' || vane))
  while (left > 0 && pool.length) {
    const [what] = d.pick(pool, pool.map(([, w]) => w)) // prettier-ignore
    pool.splice(pool.findIndex(([k]) => k === what), 1) // prettier-ignore
    let some = false
    const bits = laid(h, () => (some = q[what]()))
    // (whoever moves in again brings their own; an open window is put right with the rest of the house)
    if (GOES[what]) falls(bits, { gone: GOES[what], ...(what === 'open' ? {} : { step: 'plant' }) })
    if (some) left--
  }
}
