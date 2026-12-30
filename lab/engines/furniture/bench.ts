import { mixRgb, rgb, Shape, type SculptMaterialOptions, type V3 } from '../../../src/lib/sculpt'
import type { Matter } from '../../../src/lib/sculpt/matter'
import type { Structure } from '../../../src/models/structures'
import type { Dice } from '../base/dice'
import type { Mark, Moves, Thing } from '../base/thing'

// The bench a piece is put together on: every part goes on it with its finish (which wood, which cloth), and it comes off
// as a `Thing` of a few draws, one a material.
//
// Wood is drawn with the kit's boards for its grain: along the piece on what lies (`wood`), up it on what stands (`post`).
// Paint is on the same two, without the grain. Its joints take the wood's own colour, so no seam shows.

export type Slot = 'wood' | 'post' | 'soft' | 'hard' | 'metal' | 'glow'
/** What is on the bench: a slot's look, and what that share of it is made of. */
type Heap = `${Slot}-${Matter}`
const slotOf = (k: Heap) => k.slice(0, k.indexOf('-')) as Slot
const matterOf = (k: Heap) => k.slice(k.indexOf('-') + 1) as Matter
export type Stuff = 'wood' | 'paint' | 'cloth' | 'leather' | 'metal' | 'stone' | 'glaze' | 'glass' | 'glow'
export type Finish = {
  is: Stuff
  /** what it is made of, where its look alone does not tell (a book's cover looks as glaze does) */
  of?: Matter
  c: V3
  /** the second colour: a cloth's stripes, piping, the wood under worn paint */
  c2?: V3
  /** the cord sewn into a cushion's seams */
  pipe?: V3
  /** how much of the paint has gone from the edges (0 to 1) */
  worn?: number
}
const MADE: Record<Stuff, Matter> = { wood: 'wood', paint: 'paint', cloth: 'cloth', leather: 'leather', metal: 'iron', stone: 'stone', glaze: 'glaze', glass: 'glass', glow: 'glass' }
export const madeOf = (f: Finish): Matter => f.of ?? MADE[f.is]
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
const dusk = (y: number) => (y > 0.5 ? 1 : 1 - 0.22 * Math.exp(-Math.max(0, y) / 0.07))

/** The material's grain lies along the room's own x on whatever faces up: on a piece turned to the side wall that is across
 *  its boards, so there it is let go to a breath, and only the boards themselves tell which way they run. */
function lieQuiet(s: Shape, to: number[], base: number) {
  const { p, i } = s
  const up = new Uint8Array(s.count)
  for (let t = 0; t < i.length; t += 3) {
    const [a, b, c] = [i[t] * 3, i[t + 1] * 3, i[t + 2] * 3]
    const [ux, uy, uz, vx, vy, vz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2], p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    const is = Math.abs(ny) > 0.9 * Math.hypot(nx, ny, nz) ? 1 : 2
    for (let j = 0; j < 3; j++) up[i[t + j]] |= is
  }
  for (let v = 0; v < up.length; v++) if (up[v] === 1) to[base + v] *= 0.12
}
/** Marks of something turned about y and moved. */
export const marksAt = (l: readonly Mark[], at: V3, turn: number): Mark[] => {
  const [c, n] = [Math.cos(turn), Math.sin(turn)]
  const way = (v: V3): V3 => [v[0] * c + v[2] * n, v[1], -v[0] * n + v[2] * c]
  const place = (v: V3): V3 => [at[0] + v[0] * c + v[2] * n, at[1] + v[1], at[2] - v[0] * n + v[2] * c]
  return l.map((m) => ({
    ...m,
    at: place(m.at),
    turn: (m.turn ?? 0) + turn,
    // (a handle goes with its door: the way it lies, its hinge or its slide, what is behind it)
    ...(m.along && { along: way(m.along) }),
    ...(m.inside && { inside: place(m.inside) }),
    ...(m.moves && { moves: 'hinge' in m.moves ? { ...m.moves, hinge: place(m.moves.hinge) } : { ...m.moves, slide: way(m.moves.slide) } }),
  }))
}
/** Where a hand takes a handle: its middle, the way it lies, how thick it is (0: a hold for the finger tips), and how far
 *  it runs each way from its middle. */
export type Hold = { at: V3; along: V3; thick: number; half?: number }

export class Bench {
  s: Partial<Record<Heap, Shape>> = {}
  marks: Mark[] = []
  solids: { at: V3; half: V3 }[] = []
  constructor(
    readonly d: Dice,
    /** the wood's own colour, for its grain's seams */
    readonly grain: V3,
    /** 1: made to be looked at; about 0.7: one of many in a room (fewer sides on what is round); 0.3: seen small */
    readonly level = 1,
  ) {}
  get fine() {
    return this.level > 0.85
  }
  /** Which of its doors and drawers is made apart from it (doors.ts; −1: none, it is shut and of one piece), and that one,
   *  shut, on a bench of its own. */
  ajar = -1
  leaf: Bench | null = null
  private fronts = 0
  /** A door or a drawer that opens: `door` makes it, shut, on the bench it is given and says where its handle is; `inside`
   *  makes what is behind it, which is there only when this one is made apart. Its handle is a mark. */
  opens(moves: Moves, door: (b: Bench) => Hold | null, inside?: (b: Bench) => V3 | void): this {
    const k = this.fronts++
    if (k !== this.ajar) {
      const h = door(this)
      return h ? this.mark('handle', h.at, { along: h.along, thick: h.thick, wide: h.half, moves, opens: k }) : this
    }
    // (on the piece's own dice, so that the rest of it is as it is shut; what is behind it has dice of its own)
    const h = door((this.leaf = new Bench(this.d, this.grain, this.level)))
    const q = this.side(`inside ${k}`)
    const at = inside?.(q)
    this.take(q)
    return h ? this.mark('handle', h.at, { along: h.along, thick: h.thick, wide: h.half, moves, opens: k, ...(at && { inside: at }) }) : this
  }
  /** sides for something round: this many near, fewer in a room, half as many far off */
  seg(n: number) {
    return this.fine ? n : Math.max(this.level > 0.5 ? 5 : 4, Math.round(n * (0.3 + 0.64 * this.level)))
  }
  /** Another bench by this one, for a part made apart. */
  side(name: string) {
    return new Bench(this.d.of(name), this.grain, this.level)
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
    const edged = mixed(c, edge, 1)
    for (let k = 0; k < s.count; k++) {
      const e = s.t[k]
      let v = c
      if (e > 0 && !o.plain) {
        v = e === 1 ? edged : mixed(c, edge, e)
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
    ;(this.s[`${this.slot(f, o.up)}-${madeOf(f)}`] ??= new Shape()).add(s)
    return this
  }
  /** A shape painted by whoever made it. */
  own(s: Shape, slot: Slot, is: Matter, grain = 0): this {
    for (let k = 0; k < s.count; k++) {
      s.t[k] = 0
      if (slot === 'wood' || slot === 'post') s.s[k] = grain
    }
    ;(this.s[`${slot}-${is}`] ??= new Shape()).add(s)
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
  /** Everything made elsewhere, put here: turned about y, moved. The other is left as it is, for the next one like it.
   *  `stands`: on the floor, so its foot is in the floor's own dark. */
  take(o: Bench, at: V3 = [0, 0, 0], turn = 0, stands = false, marks?: Mark[]): this {
    const [c, n] = [Math.cos(turn), Math.sin(turn)]
    const across = Math.abs(n) > 0.7
    for (const [key, s] of Object.entries(o.s) as [Heap, Shape][]) {
      const k = slotOf(key)
      const to = (this.s[key] ??= new Shape())
      const base = to.count
      const { p, i } = s
      const dark = stands && k !== 'glow'
      for (let v = 0; v < p.length; v += 3) {
        const [x, y, z] = [p[v], p[v + 1], p[v + 2]]
        to.p.push(at[0] + x * c + z * n, at[1] + y, at[2] - x * n + z * c)
        const q = dark ? dusk(y) : 1
        to.c.push(s.c[v] * q, s.c[v + 1] * q, s.c[v + 2] * q)
        to.c2.push(s.c2[v] * q, s.c2[v + 1] * q, s.c2[v + 2] * q)
      }
      for (const v of s.m) to.m.push(v)
      for (const v of s.t) to.t.push(v)
      for (const v of s.s) to.s.push(v)
      for (const v of i) to.i.push(v + base)
      if (across && (k === 'wood' || k === 'post')) lieQuiet(s, to.s, base)
    }
    this.marks.push(...(marks ?? marksAt(o.marks, at, turn)))
    if (o.leaf) (this.leaf ??= new Bench(this.d, this.grain, this.level)).take(o.leaf, at, turn, stands, [])
    const [ac, an] = [Math.abs(c), Math.abs(n)]
    for (const q of o.solids)
      this.solids.push({
        at: [at[0] + q.at[0] * c + q.at[2] * n, at[1] + q.at[1], at[2] - q.at[0] * n + q.at[2] * c],
        half: [q.half[0] * ac + q.half[2] * an, q.half[1], q.half[0] * an + q.half[2] * ac],
      })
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
  /** Down (or up) until its lowest point is at 0. */
  sink() {
    const y = this.box().min[1]
    for (const s of Object.values(this.s)) for (let k = 1; k < s.p.length; k += 3) s.p[k] -= y
  }
  tris() {
    return Object.values(this.s).reduce((n, s) => n + s.i.length / 3, 0)
  }
  /** Off the bench: at most `most` materials (metal goes in with glaze, what lies with what stands). */
  done(most = 4, ground = true): Thing {
    const s = this.s
    const heaps = (k: Slot) => (Object.keys(s) as Heap[]).filter((q) => slotOf(q) === k)
    const fold: [Slot, Slot][] = [['metal', 'hard'], ['wood', 'post'], ['hard', 'post']] // prettier-ignore
    for (const [from, to] of fold) {
      if (new Set((Object.keys(s) as Heap[]).map(slotOf)).size <= most) break
      if (from !== 'hard' && !heaps(to).length) continue
      for (const k of heaps(from)) {
        if (from !== 'wood') s[k]!.surface(0)
        ;(s[`${to}-${matterOf(k)}`] ??= new Shape()).add(s[k]!)
        delete s[k]
      }
    }
    const { min, max } = this.box()
    if (ground) for (const [k, q] of Object.entries(s) as [Heap, Shape][]) if (slotOf(k) !== 'glow') q.shade((_x, y) => dusk(y))
    const parts: Structure = {}
    // (one part a matter, all of a slot in one material; what most of it is made of has the slot's own name)
    for (const k of Object.keys(LOOKS) as Slot[])
      heaps(k)
        .filter((q) => s[q]!.count)
        .sort((p, q) => s[q]!.i.length - s[p]!.i.length)
        .forEach((q, n) => (parts[n ? q : k] = { shape: s[q]!, material: material(k, this.grain), is: matterOf(q) }))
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
