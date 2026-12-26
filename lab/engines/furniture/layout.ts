import type { Shape, V3 } from '../../../src/lib/sculpt'
import { dice, type Dice } from '../base/dice'
import type { Mark } from '../base/thing'
import { grounded, type Bench } from './bench'
import type { Ask } from './kinds'
import { kindOf, piece } from './engine'
import type { Design } from './looks'
import type { Hole } from './shell'

// Where things stand in a room. A piece is made first and measured, then given a place: against a wall, over or beside
// another piece, or free on the floor; it is put down only where nothing is in its way, no door or window is blocked, and
// one can still walk from the door up to everything there is.

export type WallName = 'back' | 'right' | 'left' | 'front'
export type Item = {
  kind: string
  x: number
  z: number
  y: number
  turn: number
  /** what it covers, seen from above, and from where to where it is high */
  x0: number
  x1: number
  z0: number
  z1: number
  y0: number
  y1: number
  wall?: WallName
  /** who stands together (chairs under their table's top) */
  group: string
  /** lies on the floor (a rug), hangs, or stands on another piece: one walks by it */
  soft?: boolean
  marks: Mark[]
  tris: number
}
type Box = { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }
export type Way = {
  gap?: number
  group?: string
  soft?: boolean
  out?: number
  near?: number
  /** may stand before a window this much over its sill */ over?: number
  /** hangs before a window, as a curtain does */ across?: boolean
  /** only whether it would fit */ dry?: boolean
}

const GAP = 0.022
/** What a dry try gives back where it would fit. */
const NOTHING: Item = { kind: '', x: 0, y: 0, z: 0, turn: 0, x0: 0, x1: 0, z0: 0, z1: 0, y0: 0, y1: 0, group: '', marks: [], tris: 0 }
/** What sits on the floor all along: no rug goes under it. */
const HEAVY = new Set(['fireplace', 'bookcase', 'wardrobe', 'counter', 'fridge', 'bath', 'stove', 'cabinet', 'goods', 'till', 'cafebar', 'island', 'tallclock', 'rug', 'basin', 'toilet'])
export class Layout {
  items: Item[] = []
  /** what may never be stood on: before the door */
  keep: Box[] = []
  holes: Record<WallName, Hole[]> = { back: [], right: [], left: [], front: [] }
  tris = 0
  /** what did not fit (for the curious, and the tests) */
  left: string[] = []
  private n = 0
  constructor(
    readonly b: Bench,
    readonly D: Design,
    readonly seed: number,
    readonly hx: number,
    readonly hz: number,
    /** the floor's top, the walls' height over it */
    readonly fy: number,
    readonly high: number,
    readonly most: number,
  ) {}
  /** A piece of the set, on the bench. The same words make the same piece: chairs of one table are one. */
  make(kind: string, a: Partial<Ask> = {}, name = kind) {
    return piece(kindOf(kind), this.D, { inRoom: true, ...a }, dice(this.seed).of(`${name} ${kind}`)() * 1e6, 0)
  }
  /** How long a wall is, half of it. */
  half(w: WallName) {
    return w === 'back' || w === 'front' ? this.hx : this.hz
  }
  static turnOf: Record<WallName, number> = { back: 0, right: -Math.PI / 2, left: Math.PI / 2, front: Math.PI }
  /** A place along a wall (u: from its middle; out: off it) as x and z. */
  spot(w: WallName, u: number, out: number): [number, number] {
    if (w === 'back') return [u, -this.hz + out]
    if (w === 'right') return [this.hx - out, u]
    if (w === 'left') return [-this.hx + out, -u]
    return [-u, this.hz - out]
  }
  static extent(p: Bench, turn: number): Box {
    const [c, n] = [Math.cos(turn), Math.sin(turn)]
    const o: Box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, y0: Infinity, y1: -Infinity }
    for (const s of Object.values(p.s) as Shape[])
      for (let k = 0; k < s.p.length; k += 3) {
        const [x, y, z] = [s.p[k] * c + s.p[k + 2] * n, s.p[k + 1], -s.p[k] * n + s.p[k + 2] * c]
        if (x < o.x0) o.x0 = x
        if (x > o.x1) o.x1 = x
        if (z < o.z0) o.z0 = z
        if (z > o.z1) o.z1 = z
        if (y < o.y0) o.y0 = y
        if (y > o.y1) o.y1 = y
      }
    return o
  }
  /** Is this box free: in the room, off the others and off what is kept? */
  free(q: Box, o: Way = {}): boolean {
    const e = 0.004
    const out = o.out ?? 0
    if (q.x0 < -this.hx - out + e || q.x1 > this.hx - e || q.z0 < -this.hz + e || q.z1 > this.hz + out - e) return false
    const gap = o.gap ?? 0.03
    const hit = (p: Box, g: number) => q.x0 < p.x1 + g && q.x1 > p.x0 - g && q.z0 < p.z1 + g && q.z1 > p.z0 - g && q.y0 < p.y1 && q.y1 > p.y0
    for (const p of this.items) if (p.kind !== 'rug' && !(o.group && p.group === o.group) && hit(p, gap)) return false
    if (!o.soft) for (const k of this.keep) if (hit(k, 0)) return false
    return true
  }
  /** Does it hide a window or a door in the wall behind it? */
  hides(w: WallName, u0: number, u1: number, y0: number, y1: number, over = 0.06, side = 0.09) {
    return this.holes[w].some((h) => u1 > h.x0 - side && u0 < h.x1 + side && y1 > h.y0 + (h.door ? -1 : over) && y0 < h.y1 + 0.08)
  }
  /** One can walk from the door to every piece that stands on the floor. */
  walkable(more?: Box): boolean {
    const c = 0.14
    const r = 0.19
    const [m, n] = [Math.floor((2 * this.hx) / c), Math.floor((2 * this.hz) / c)]
    const grid = new Uint8Array(m * n)
    const stand: Box[] = this.items.filter((i) => !i.soft)
    if (more) stand.push(more)
    const cell = (x: number, h: number) => Math.floor((x + h) / c)
    for (const p of stand) {
      if (p.y0 > this.fy + 1.7) continue
      for (let i = Math.max(0, cell(p.x0 - r, this.hx)); i <= Math.min(m - 1, cell(p.x1 + r, this.hx)); i++)
        for (let j = Math.max(0, cell(p.z0 - r, this.hz)); j <= Math.min(n - 1, cell(p.z1 + r, this.hz)); j++) grid[j * m + i] = 1
    }
    const start = this.keep[0]
    const todo: number[] = []
    if (start)
      for (let i = Math.max(0, cell(start.x0, this.hx)); i <= Math.min(m - 1, cell(start.x1, this.hx)); i++)
        for (let j = Math.max(0, cell(start.z0, this.hz)); j <= Math.min(n - 1, cell(start.z1, this.hz)); j++)
          if (!grid[j * m + i]) {
            grid[j * m + i] = 2
            todo.push(j * m + i)
          }
    if (!todo.length) return false
    while (todo.length) {
      const k = todo.pop()!
      const [i, j] = [k % m, Math.floor(k / m)]
      for (const [p, q] of [
        [i + 1, j],
        [i - 1, j],
        [i, j + 1],
        [i, j - 1],
      ])
        // prettier-ignore
        if (p >= 0 && q >= 0 && p < m && q < n && !grid[q * m + p]) {
          (grid[q * m + p] = 2)
          todo.push(q * m + p)
        }
    }
    const near = r + c * 1.6
    return stand.every((p) => {
      if (p.y0 > this.fy + 0.6) return true
      for (let i = Math.max(0, cell(p.x0 - near, this.hx)); i <= Math.min(m - 1, cell(p.x1 + near, this.hx)); i++)
        for (let j = Math.max(0, cell(p.z0 - near, this.hz)); j <= Math.min(n - 1, cell(p.z1 + near, this.hz)); j++) if (grid[j * m + i] === 2) return true
      return false
    })
  }
  /** Put down for good. */
  set(kind: string, p: Bench, x: number, y: number, z: number, turn: number, o: Way & { wall?: WallName; ground?: boolean } = {}): Item {
    const e = Layout.extent(p, turn)
    const tris = p.tris()
    if (o.ground !== false) grounded(p)
    const from = this.b.marks.length
    // (what stands on the floor stands a hair in it)
    this.b.take(p, [x, o.ground === false ? y : y - 0.0008, z], turn)
    const item: Item = {
      kind,
      x,
      y,
      z,
      turn,
      x0: x + e.x0,
      x1: x + e.x1,
      z0: z + e.z0,
      z1: z + e.z1,
      y0: y + e.y0,
      y1: y + e.y1,
      wall: o.wall,
      group: o.group ?? `${kind} ${this.n++}`,
      soft: o.soft,
      marks: this.b.marks.slice(from),
      tris,
    }
    this.items.push(item)
    this.tris += tris
    return item
  }
  /** Too much for what is left of the budget? */
  dear(p: Bench) {
    return this.tris + p.tris() > this.most
  }
  miss(kind: string, why: string) {
    this.left.push(`${kind}: ${why}`)
    return null
  }
  /** Free on the floor, there and only there. */
  at(kind: string, x: number, z: number, turn: number, a: Partial<Ask> = {}, o: Way = {}, name = kind): Item | null {
    const p = this.make(kind, a, name)
    return this.put(kind, p, x, z, turn, o)
  }
  put(kind: string, p: Bench, x: number, z: number, turn: number, o: Way & { wall?: WallName } = {}): Item | null {
    if (this.dear(p)) return this.miss(kind, 'dear')
    const e = Layout.extent(p, turn)
    const q = { x0: x + e.x0, x1: x + e.x1, z0: z + e.z0, z1: z + e.z1, y0: this.fy + e.y0, y1: this.fy + e.y1 }
    if (!this.free(q, o)) return this.miss(kind, 'taken')
    if (!o.soft && !this.walkable(q)) return this.miss(kind, 'in the way')
    return this.set(kind, p, x, this.fy, z, turn, o)
  }
  /** Its back to a wall, as near as can be to `want` (0 to 1 along it, from the left as one faces it). */
  wall(kind: string, w: WallName, want: number, a: Partial<Ask> = {}, o: Way = {}, name = kind): Item | null {
    const p = this.make(kind, a, name)
    if (this.dear(p)) return this.miss(kind, 'dear')
    const e = Layout.extent(p, 0)
    const [h, hw] = [this.half(w), (e.x1 - e.x0) / 2]
    const mid = (e.x0 + e.x1) / 2
    const reach = h - hw - 0.03
    if (reach < 0) return this.miss(kind, 'wide')
    const goal = Math.max(-reach, Math.min(reach, (want - 0.5) * 2 * h))
    const turn = Layout.turnOf[w]
    const t = Layout.extent(p, turn)
    for (let k = 0; k < 80; k++) {
      const u = goal + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.09
      if (Math.abs(u) > reach + 1e-6) continue
      if (o.near !== undefined && Math.abs(u - goal) > o.near) break
      if (this.hides(w, u - hw, u + hw, this.fy + e.y0, this.fy + e.y1, o.over)) continue
      const [x, z] = this.spot(w, u - mid, -e.z0 + GAP)
      const q = { x0: x + t.x0, x1: x + t.x1, z0: z + t.z0, z1: z + t.z1, y0: this.fy + t.y0, y1: this.fy + t.y1 }
      if (!this.free(q, o) || !this.walkable(q)) continue
      return this.set(kind, p, x, this.fy, z, turn, { ...o, wall: w })
    }
    return this.miss(kind, 'no wall')
  }
  /** On a wall: its foot `y` over the floor, its middle near `u`. */
  hang(kind: string, w: WallName, u: number, y: number, a: Partial<Ask> = {}, o: Way = {}, name = kind): Item | null {
    const p = this.make(kind, a, name)
    if (this.dear(p)) return this.miss(kind, 'dear')
    const e = Layout.extent(p, 0)
    const turn = Layout.turnOf[w]
    const t = Layout.extent(p, turn)
    const h = this.half(w)
    if (y + e.y1 > this.high - 0.05) return this.miss(kind, 'high')
    for (let k = 0; k < 40; k++) {
      const at = u + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.08
      if (Math.abs(at - u) > (o.near ?? 0.5)) break
      if (at + e.x0 < -h + 0.05 || at + e.x1 > h - 0.05) continue
      if (!o.across && this.hides(w, at + e.x0, at + e.x1, this.fy + y + e.y0, this.fy + y + e.y1, 0)) continue
      // (its back a hair in the plaster)
      const [x, z] = this.spot(w, at, -e.z0 - 0.0015)
      const q = { x0: x + t.x0, x1: x + t.x1, z0: z + t.z0, z1: z + t.z1, y0: this.fy + y + t.y0 - 0.05, y1: this.fy + y + t.y1 + 0.03 }
      if (!this.free({ ...q, ...(w === 'back' ? { z0: q.z0 + 0.006 } : { x1: q.x1 - 0.006 }) }, { ...o, gap: o.gap ?? 0.04, soft: true })) continue
      return o.dry ? NOTHING : this.set(kind, p, x, this.fy + y, z, turn, { ...o, wall: w, soft: true, ground: false })
    }
    return this.miss(kind, 'no place on the wall')
  }
  /** Over a piece that stands by a wall. */
  over(i: Item | null, kind: string, a: Partial<Ask> = {}, y?: number, o: Way = {}, name = kind) {
    if (!i?.wall) return null
    const u = i.wall === 'back' ? (i.x0 + i.x1) / 2 : i.wall === 'right' ? (i.z0 + i.z1) / 2 : 0
    return this.hang(kind, i.wall, u, Math.max(y ?? 0, i.y1 - this.fy + 0.16), a, o, name)
  }
  /** The free stretches of a wall between two heights (off it by `deep`), widest first. */
  gaps(w: WallName, y0: number, y1: number, deep = 0.3): [number, number][] {
    const h = this.half(w)
    let l: [number, number][] = [[-h + 0.06, h - 0.06]]
    const cut = (p: number, q: number) => (l = l.flatMap(([u, v]): [number, number][] => (q <= u || p >= v ? [[u, v]] : ([[u, p], [q, v]] as [number, number][]).filter(([m, n]) => n - m > 0.1)))) // prettier-ignore
    for (const q of this.holes[w]) if (q.y0 < this.fy + y1 && q.y1 > this.fy + y0) cut(q.x0 - 0.16, q.x1 + 0.16)
    for (const i of this.items) {
      if (i.y0 > this.fy + y1 || i.y1 < this.fy + y0) continue
      if (w === 'back' && i.z0 < -this.hz + deep) cut(i.x0 - 0.05, i.x1 + 0.05)
      if (w === 'right' && i.x1 > this.hx - deep) cut(i.z0 - 0.05, i.z1 + 0.05)
    }
    return l.sort((p, q) => q[1] - q[0] - (p[1] - p[0]))
  }
  /** A rug, as big as fits there; it goes under what stands on it, never under what is by the wall. */
  rug(x: number, z: number, w: number, d: number, turn = 0, name = 'rug') {
    for (const k of [1, 0.9, 0.8, 0.7, 0.6, 0.5]) {
      const p = this.make('rug', { w: w * k, d: d * k }, name)
      if (this.dear(p)) return this.miss('rug', 'dear')
      const e = Layout.extent(p, turn)
      const q = { x0: x + e.x0, x1: x + e.x1, z0: z + e.z0, z1: z + e.z1 }
      if (q.x0 < -this.hx + 0.05 || q.x1 > this.hx - 0.05 || q.z0 < -this.hz + 0.05 || q.z1 > this.hz - 0.05) continue
      if (this.items.some((i) => HEAVY.has(i.kind) && q.x0 < i.x1 && q.x1 > i.x0 && q.z0 < i.z1 && q.z1 > i.z0)) continue
      return this.set('rug', p, x, this.fy - 0.0005, z, turn, { soft: true, ground: false })
    }
    return this.miss('rug', 'no room')
  }
  /** Next to a piece by a wall: on its left (−1) or its right (1), as one faces it. */
  beside(i: Item | null, side: number, kind: string, a: Partial<Ask> = {}, o: Way = {}, name = kind): Item | null {
    if (!i) return null
    const p = this.make(kind, a, name)
    const e = Layout.extent(p, i.turn)
    const gap = o.gap ?? 0.07
    let [x, z] = [i.x, i.z]
    const c = Math.round(Math.cos(i.turn))
    const n = Math.round(Math.sin(i.turn))
    // (its back in line with the other's)
    const [rx, rz] = [c * side, -n * side]
    if (rx) x = rx > 0 ? i.x1 + gap - e.x0 : i.x0 - gap - e.x1
    if (rz) z = rz > 0 ? i.z1 + gap - e.z0 : i.z0 - gap - e.z1
    if (c > 0) z = i.z0 - e.z0
    if (c < 0) z = i.z1 - e.z1
    if (n < 0) x = i.x1 - e.x1
    if (n > 0) x = i.x0 - e.x0
    if (i.wall && this.hides(i.wall, i.wall === 'back' ? x + e.x0 : z + e.z0, i.wall === 'back' ? x + e.x1 : z + e.z1, this.fy, this.fy + e.y1, o.over)) return this.miss(kind, 'window')
    return this.put(kind, p, x, z, i.turn, { ...o, gap: Math.min(0.03, gap - 0.01), wall: i.wall })
  }
  /** On a piece's top: at its `top` mark, moved along it. */
  top(i: Item | null, kind: string, a: Partial<Ask> = {}, along = 0, o: { high?: boolean; back?: number } = {}, name = kind): Item | null {
    const m = i?.marks.filter((q) => q.kind === 'top').sort((p, q) => (o.high === false ? p.at[1] - q.at[1] : q.at[1] - p.at[1]))[0]
    if (!i || !m) return null
    const p = this.make(kind, a, name)
    if (this.dear(p)) return this.miss(kind, 'dear')
    const e = Layout.extent(p, 0)
    const [rx, rz] = m.room ?? [0.1, 0.1]
    const [w, d] = [(e.x1 - e.x0) / 2, (e.z1 - e.z0) / 2]
    // (a shade may stand out over the edge a little: its foot does not)
    if (w * 0.6 > rx + 0.01 || d * 0.6 > rz + 0.01) return this.miss(kind, 'small top')
    const u = along * Math.max(0, rx - w)
    const v = -(o.back ?? 0.3) * Math.max(0, rz - d)
    const [c, n] = [Math.cos(i.turn), Math.sin(i.turn)]
    const at: V3 = [m.at[0] + u * c + v * n, m.at[1] - 0.0008, m.at[2] - u * n + v * c]
    return this.set(kind, p, at[0], at[1], at[2], i.turn, { group: i.group, soft: true, ground: false })
  }
}
export type { Dice }
