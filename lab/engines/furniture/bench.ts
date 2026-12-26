import { mixRgb, rgb, Shape, type SculptMaterialOptions, type V3 } from '../../../src/lib/sculpt'
import type { Structure } from '../../../src/models/structures'
import type { Dice } from '../base/dice'
import type { Mark, Thing } from '../base/thing'

// The bench a piece is put together on: every part goes on it with its finish (which wood, which cloth), and it comes off
// as a `Thing` of a few draws, one a material.
//
// Wood is drawn with the kit's boards for its grain: along the piece on what lies (`wood`), up it on what stands (`post`).
// Paint is on the same two, without the grain. Its joints take the wood's own colour, so no seam shows.

export type Slot = 'wood' | 'post' | 'soft' | 'hard' | 'metal' | 'glow'
export type Stuff = 'wood' | 'paint' | 'cloth' | 'leather' | 'metal' | 'stone' | 'glaze' | 'glass' | 'glow'
export type Finish = {
  is: Stuff
  c: V3
  /** the second colour: a cloth's stripes, piping, the wood under worn paint */
  c2?: V3
  /** the cord sewn into a cushion's seams */
  pipe?: V3
  /** how much of the paint has gone from the edges (0 to 1) */
  worn?: number
}
export const hex = (h: string | number): V3 => rgb(typeof h === 'number' ? h : parseInt(h.slice(1), 16))
export const lit = (c: V3, k: number): V3 => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)]
export const mixed = mixRgb
const WHITE: V3 = [1, 1, 1]

export type PutOptions = {
  /** wood that stands: its grain goes up */
  up?: boolean
  /** lighter or darker than its finish */
  tone?: number
  at?: V3
  turn?: V3
  scale?: V3 | number
  /** a colour of its own, whatever the finish is */
  color?: V3
  /** the taken-off edges as the rest (they are lighter otherwise) */
  plain?: boolean
  /** darker by place, where the light does not reach (the back of a shelf) */
  shade?: (x: number, y: number, z: number) => number
}
const spot = (x: number, y: number, z: number) => {
  const k = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return k - Math.floor(k)
}

/** The floor's own dark comes up a hand's width on what stands on it. */
export function grounded(b: Bench) {
  for (const [k, q] of Object.entries(b.s) as [Slot, Shape][]) if (k !== 'glow') q.shade((_x, y) => 1 - 0.22 * Math.exp(-Math.max(0, y) / 0.07))
}

export class Bench {
  s: Partial<Record<Slot, Shape>> = {}
  marks: Mark[] = []
  solids: { at: V3; half: V3 }[] = []
  constructor(
    readonly d: Dice,
    /** the wood's own colour, for its grain's seams */
    readonly grain: V3,
    /** 1: made to be looked at; 0: one of many in a room (fewer sides on what is round) */
    readonly fine = 1,
  ) {}
  /** sides for something round: this many near, fewer in a room */
  seg(n: number) {
    return this.fine ? n : Math.max(5, Math.round(n * 0.75))
  }
  /** Another bench by this one, for a part made apart. */
  side(name: string) {
    return new Bench(this.d.of(name), this.grain, this.fine)
  }
  slot(f: Finish, up?: boolean): Slot {
    if (f.is === 'wood' || f.is === 'paint') return up ? 'post' : 'wood'
    if (f.is === 'cloth') return 'soft'
    if (f.is === 'metal') return 'metal'
    if (f.is === 'glow') return 'glow'
    return 'hard'
  }
  put(s: Shape, f: Finish, o: PutOptions = {}): this {
    if (!s.count) return this
    if (o.at || o.turn || o.scale) s.place(o.at, o.turn, o.scale)
    // every board is a little of its own tone
    const own = f.is === 'wood' ? 1 + (this.d() - 0.5) * 0.14 : f.is === 'paint' ? 1 + (this.d() - 0.5) * 0.03 : 1
    const c = lit(o.color ?? f.c, (o.tone ?? 1) * own)
    const c2 = f.c2 ?? c
    const wooden = f.is === 'wood' || f.is === 'paint'
    const soft = f.is === 'cloth' || f.is === 'leather'
    const seam = f.pipe ?? lit(c, 0.78)
    const edge = f.is === 'wood' ? mixed(lit(c, 1.18), WHITE, 0.05) : f.is === 'metal' ? lit(c, 1.3) : mixed(c, WHITE, 0.22)
    const marked = soft && s.m.some((m) => m > 0)
    for (let k = 0; k < s.count; k++) {
      const e = s.t[k]
      let v = c
      if (e > 0 && !o.plain) {
        v = mixed(c, edge, e)
        if (f.worn && f.c2 && wooden && spot(s.p[k * 3], s.p[k * 3 + 1], s.p[k * 3 + 2]) < f.worn) v = c2
      }
      let w = soft && !marked ? seam : c2
      // (a cloth's seam: its piping, or the shadow of the stitches; one layer with its stripes, crisp between them)
      if (soft) {
        v = c
        if (e > 0 && !o.plain) {
          w = seam
          s.m[k] = 1
        }
      }
      for (let j = 0; j < 3; j++) {
        s.c[k * 3 + j] = v[j]
        s.c2[k * 3 + j] = w[j]
      }
      s.t[k] = 0
      s.s[k] = f.is === 'wood' ? 1 : f.is === 'paint' ? 0 : 1
    }
    if (o.shade) s.shade(o.shade)
    const slot = this.slot(f, o.up)
    ;(this.s[slot] ??= new Shape()).add(s)
    return this
  }
  /** A shape painted by whoever made it. */
  own(s: Shape, slot: Slot, grain = 0): this {
    for (let k = 0; k < s.count; k++) {
      s.t[k] = 0
      if (slot === 'wood' || slot === 'post') s.s[k] = grain
    }
    ;(this.s[slot] ??= new Shape()).add(s)
    return this
  }
  mark(kind: Mark['kind'], at: V3, more: Partial<Mark> = {}): this {
    this.marks.push({ kind, at, ...more })
    return this
  }
  solid(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): this {
    this.solids.push({ at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], half: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2] })
    return this
  }
  /** Everything made elsewhere, put here: turned about y, moved. */
  take(o: Bench, at: V3 = [0, 0, 0], turn = 0): this {
    const [c, n] = [Math.cos(turn), Math.sin(turn)]
    const go = ([x, y, z]: V3): V3 => [at[0] + x * c + z * n, at[1] + y, at[2] - x * n + z * c]
    for (const [k, s] of Object.entries(o.s) as [Slot, Shape][]) {
      for (let i = 0; i < s.p.length; i += 3) {
        const [x, y, z] = go([s.p[i], s.p[i + 1], s.p[i + 2]])
        s.p[i] = x
        s.p[i + 1] = y
        s.p[i + 2] = z
      }
      ;(this.s[k] ??= new Shape()).add(s)
    }
    for (const m of o.marks) this.marks.push({ ...m, at: go(m.at), turn: (m.turn ?? 0) + turn })
    const [ac, an] = [Math.abs(c), Math.abs(n)]
    for (const q of o.solids) this.solids.push({ at: go(q.at), half: [q.half[0] * ac + q.half[2] * an, q.half[1], q.half[0] * an + q.half[2] * ac] })
    return this
  }
  box(): { min: V3; max: V3 } {
    const min: V3 = [Infinity, Infinity, Infinity]
    const max: V3 = [-Infinity, -Infinity, -Infinity]
    for (const s of Object.values(this.s))
      for (let k = 0; k < s.p.length; k += 3)
        for (let j = 0; j < 3; j++) {
          min[j] = Math.min(min[j], s.p[k + j])
          max[j] = Math.max(max[j], s.p[k + j])
        }
    return { min, max }
  }
  tris() {
    return Object.values(this.s).reduce((n, s) => n + s.i.length / 3, 0)
  }
  /** Off the bench: at most `most` materials (metal goes in with glaze, what lies with what stands). */
  done(most = 4, ground = true): Thing {
    const s = this.s
    const fold: [Slot, Slot][] = [['metal', 'hard'], ['wood', 'post'], ['hard', 'post']] // prettier-ignore
    for (const [from, to] of fold) {
      if (Object.keys(s).length <= most) break
      const f = s[from]
      if (!f) continue
      if (!s[to]) {
        if (from === 'metal') continue
        if (from === 'wood') continue
      }
      if (from !== 'wood') f.surface(0)
      ;(s[to] ??= new Shape()).add(f)
      delete s[from]
    }
    const { min, max } = this.box()
    if (ground) grounded(this)
    const parts: Structure = {}
    for (const k of Object.keys(LOOKS) as Slot[]) if (s[k]?.count) parts[k] = { shape: s[k]!, material: material(k, this.grain) }
    return { parts, size: [(max[0] - min[0]) / 2, max[1], (max[2] - min[2]) / 2], solids: this.solids, marks: this.marks }
  }
}

const LOOKS: Record<Slot, SculptMaterialOptions> = {
  wood: { roughness: 0.62 },
  post: { roughness: 0.62 },
  soft: { roughness: 0.95, detail: { scale: 330, bump: 0.0007, shade: 0.2 } },
  hard: { roughness: 0.3 },
  metal: { roughness: 0.36, metalness: 0.75 },
  glow: { roughness: 0.75, glow: 1.5 },
}
export function material(k: Slot, grain: V3): SculptMaterialOptions {
  if (k !== 'wood' && k !== 'post') return LOOKS[k]
  const j = lit(grain, 0.82).map((v) => Math.round(v * 500) / 500) as V3
  return { ...LOOKS[k], surface: { kind: 'boards', size: 1.15, joint: j, tone: 0.55, bump: 0.3, turn: k === 'post' } }
}
