import type { Shape, V3 } from '../../../src/lib/sculpt'
import { dice, type Dice } from '../base/dice'
import type { Mark } from '../base/thing'
import { marksAt, type Bench } from './bench'
import type { Ask } from './kinds'
import { ajarOf, kindOf, piece } from './engine'
import type { Design } from './looks'
import { postsOf, type Hole, type WallId } from './shell'

// Where things stand in a room. A piece is made first and measured, then given a place: against a wall, over or beside
// another piece, or free on the floor; it is put down only where nothing is in its way, no door or window is blocked, and
// one can still walk from the door up to everything there is.

/** The two walls that stand whole, the two that are cut away, and where a corner is cut out of the room the two that go
 *  round it: `back2` looks forward, `right2` to the left. */
export type WallName = 'back' | 'right' | 'left' | 'front' | 'back2' | 'right2'
/** A wall's plane, the middle and half of its length; `x`: it runs along x. */
type Face = { at: number; mid: number; half: number; x: boolean }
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
  /** what it is made of, taken into the room at the end */
  bench?: Bench
  stands?: boolean
}
export type Box = { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }
export type Way = {
  gap?: number
  group?: string
  soft?: boolean
  out?: number
  near?: number
  /** may stand before a window this much over its sill */ over?: number
  /** hangs before a window, as a curtain does */ across?: boolean
  /** only whether it would fit */ dry?: boolean
  /** may go this far back behind the wall's plane (into a niche) */ deep?: number
  /** in a niche: the ways into it are not kept free of it */ within?: boolean
}

const GAP = 0.022
/** What a dry try gives back where it would fit. */
const NOTHING: Item = { kind: '', x: 0, y: 0, z: 0, turn: 0, x0: 0, x1: 0, z0: 0, z1: 0, y0: 0, y1: 0, group: '', marks: [], tris: 0 }
/** What sits on the floor all along: no rug goes under it. */
const HEAVY = new Set(['fireplace', 'bookcase', 'wardrobe', 'counter', 'fridge', 'bath', 'stove', 'cabinet', 'goods', 'till', 'cafebar', 'island', 'tallclock', 'rug', 'basin', 'toilet'])
/** Flat and of one piece: it can hang on a post of the wall. */
const BOARDS = new Set(['menu', 'mirror', 'eyechart', 'blackboard', 'clock'])
export class Layout {
  items: Item[] = []
  /** what may never be stood on: before the door (first) and before a niche */
  keep: (Box & { of?: 'niche' | 'dance' | 'change'; /** the middle of what one changes behind, and which way it opens */ at?: [x: number, z: number, turn: number] })[] = []
  holes: Record<WallName, Hole[]> = { back: [], right: [], left: [], front: [], back2: [], right2: [] }
  faces: Record<WallName, Face>
  /** the walls that stand whole */
  walls: WallName[] = ['back', 'right']
  /** the corner that is not the room's */
  cut?: { x0: number; z1: number }
  /** floors that lie higher than the rest */
  steps: (Omit<Box, 'y0' | 'y1'> & { h: number })[] = []
  /** the ceiling where it slopes: how high over the floor at an x */
  roof?: (x: number) => number
  /** what the walls are made of: what hangs on them keeps clear of their posts, or hangs on the posts */
  walled: WallId = 'plain'
  /** what is laid in the room besides its pieces (a lamp's wire) */
  private more: ((b: Bench) => void)[] = []
  tris = 0
  /** what the room is, and what its pictures and what hangs on its walls may be of, the next first */
  room = ''
  arts: string[] = []
  trinkets: string[] = []
  /** what did not fit (for the curious, and the tests) */
  left: string[] = []
  /** half the body that must pass from the door to every piece. Over the usual one the whole walls count too: a room that
   *  people live in (../life/rooms.ts), whose ground has a larger body and coarser squares than this */
  body = 0.19
  private n = 0
  constructor(
    readonly D: Design,
    readonly seed: number,
    readonly hx: number,
    readonly hz: number,
    /** the floor's top, the walls' height over it */
    readonly fy: number,
    readonly high: number,
    readonly most: number,
    /** how fine its pieces are made */
    readonly fine: number,
    /** the pieces made so far, for every arrangement of this room */
    readonly made: Map<string, Bench>,
  ) {
    this.faces = {
      back: { at: -hz, mid: 0, half: hx, x: true },
      front: { at: hz, mid: 0, half: hx, x: true },
      right: { at: hx, mid: 0, half: hz, x: false },
      left: { at: -hx, mid: 0, half: hz, x: false },
      back2: { at: -hz, mid: 0, half: 0, x: true },
      right2: { at: hx, mid: 0, half: 0, x: false },
    }
  }
  /** Takes the far right corner out of the room. */
  notch(x0: number, z1: number) {
    const { hx, hz } = this
    this.cut = { x0, z1 }
    this.walls = ['back', 'right', 'right2', 'back2']
    Object.assign(this.faces, {
      back: { at: -hz, mid: (x0 - hx) / 2, half: (x0 + hx) / 2, x: true },
      right: { at: hx, mid: (z1 + hz) / 2, half: (hz - z1) / 2, x: false },
      back2: { at: z1, mid: (x0 + hx) / 2, half: (hx - x0) / 2, x: true },
      right2: { at: x0, mid: (z1 - hz) / 2, half: (z1 + hz) / 2, x: false },
    })
  }
  /** A piece of the set, on the bench. The same words make the same piece: chairs of one table are one. */
  make(kind: string, a: Partial<Ask> = {}, name = kind) {
    const key = `${name} ${kind} ${JSON.stringify(a)}`
    let p = this.made.get(key)
    if (!p) this.made.set(key, (p = piece(kindOf(kind), this.D, { inRoom: true, ...a }, dice(this.seed).of(`${name} ${kind}`)() * 1e6, this.fine)))
    return p
  }
  /** Half of what a piece not made yet will surely cover, by its measures alone, and its height: where even that finds no
   *  place, the piece is not made at all. */
  private about(kind: string, a: Partial<Ask>, name: string): { w: number; d: number; h: number } | null {
    if (this.made.has(`${name} ${kind} ${JSON.stringify(a)}`)) return null
    const k = kindOf(kind)
    const s = kind === 'plant' || kind === 'urn' ? 0.5 : kind === 'curtains' ? 0.98 : 0.82
    return { w: ((a.w ?? k.w[1]) / 2) * s, d: ((a.d ?? k.d[1]) / 2) * s, h: (a.h ?? k.h[1]) * 0.85 }
  }
  /** How long a wall is, half of it. */
  half(w: WallName) {
    return this.faces[w].half
  }
  static turnOf: Record<WallName, number> = { back: 0, back2: 0, right: -Math.PI / 2, right2: -Math.PI / 2, left: Math.PI / 2, front: Math.PI }
  /** A place along a wall (u: along x or z, as it runs; out: off it) as x and z. */
  spot(w: WallName, u: number, out: number): [number, number] {
    const { at, x } = this.faces[w]
    const n = Layout.turnOf[w]
    return x ? [u, at + Math.cos(n) * out] : [at + Math.sin(n) * out, u]
  }
  /** How high one may hang on a wall. */
  highOf(w: WallName) {
    return w === 'right' && this.roof ? this.roof(this.hx) : this.high
  }
  /** How high the floor is under a place; none, where that is half on a step. */
  under(q: { x0: number; x1: number; z0: number; z1: number }): number | null {
    const e = 0.004
    for (const s of this.steps) {
      if (q.x0 > s.x0 - e && q.x1 < s.x1 + e && q.z0 > s.z0 - e && q.z1 < s.z1 + e) return s.h
      if (q.x0 < s.x1 && q.x1 > s.x0 && q.z0 < s.z1 && q.z1 > s.z0) return null
    }
    return 0
  }
  private static boxes = new WeakMap<Bench, Map<number, Box>>()
  static extent(p: Bench, turn: number): Box {
    let known = Layout.boxes.get(p)
    if (!known) Layout.boxes.set(p, (known = new Map()))
    let o = known.get(turn)
    if (!o) known.set(turn, (o = Layout.measure(p, turn)))
    return o
  }
  private static measure(p: Bench, turn: number): Box {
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
    if (q.x0 < -this.hx - out + e || q.x1 > this.hx - e || q.z0 < -this.hz + e - (o.deep ?? 0) || q.z1 > this.hz + out - e) return false
    if (this.cut && q.x1 > this.cut.x0 - e && q.z0 < this.cut.z1 + e) return false
    if (this.roof && q.y1 > this.fy + this.roof(q.x1) - 0.03) return false
    const gap = o.gap ?? 0.03
    const hit = (p: Box, g: number) => q.x0 < p.x1 + g && q.x1 > p.x0 - g && q.z0 < p.z1 + g && q.z1 > p.z0 - g && q.y0 < p.y1 && q.y1 > p.y0
    for (const p of this.items) if (p.kind !== 'rug' && !(o.group && p.group === o.group) && hit(p, gap)) return false
    if (!o.soft) for (const k of this.keep) if (!(o.within && k.of) && hit(k, 0)) return false
    return true
  }
  /** Does it hide a window or a door in the wall behind it? */
  hides(w: WallName, u0: number, u1: number, y0: number, y1: number, over = 0.06, side = 0.09) {
    return this.holes[w].some((h) => u1 > h.x0 - side && u0 < h.x1 + side && y1 > h.y0 + (h.door ? -1 : over) && y0 < h.y1 + 0.08)
  }
  /** The post behind that stretch of a wall: its middle, and how far out it comes. */
  private post(w: WallName, u0: number, u1: number, y1: number): { x: number; out: number } | null {
    const { half, mid } = this.faces[w]
    const p = postsOf(this.walled, mid - half, mid + half, this.fy, this.fy + this.highOf(w), this.holes[w])
    const q = p?.at.filter((i) => u1 > i.x - p.w - 0.01 && u0 < i.x + p.w + 0.01 && y1 > i.y0).sort((a, b) => Math.abs(a.x - (u0 + u1) / 2) - Math.abs(b.x - (u0 + u1) / 2))[0]
    return p && q ? { x: q.x, out: p.out } : null
  }
  /** One can walk from the door to every piece that stands on the floor. */
  walkable(more?: Box): boolean {
    const c = 0.15
    const r = this.body
    const [m, n] = [Math.floor((2 * this.hx) / c), Math.floor((2 * this.hz) / c)]
    const grid = new Uint8Array(m * n)
    const stand: Box[] = this.items.filter((i) => !i.soft)
    if (more) stand.push(more)
    const cell = (x: number, h: number) => Math.floor((x + h) / c)
    const { cut } = this
    if (cut) for (let i = Math.max(0, cell(cut.x0 - r, this.hx)); i < m; i++) for (let j = 0; j <= Math.min(n - 1, cell(cut.z1 + r, this.hz)); j++) grid[j * m + i] = 1 // prettier-ignore
    if (r > 0.19) {
      // (nobody walks with a shoulder in the back wall or the right one)
      const [deep, wide] = [cell(-this.hz + r, this.hz), cell(this.hx - r, this.hx)]
      for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) if (j <= deep || i >= wide) grid[j * m + i] = 1
    }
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
      const i = k % m
      const go = (q: number) => {
        if (grid[q]) return
        grid[q] = 2
        todo.push(q)
      }
      if (i + 1 < m) go(k + 1)
      if (i > 0) go(k - 1)
      if (k + m < m * n) go(k + m)
      if (k >= m) go(k - m)
    }
    const near = r + c * 1.6
    return stand.every((p) => {
      if (p.y0 > this.fy + 0.6 || p.z1 < -this.hz + 0.1) return true
      for (let i = Math.max(0, cell(p.x0 - near, this.hx)); i <= Math.min(m - 1, cell(p.x1 + near, this.hx)); i++)
        for (let j = Math.max(0, cell(p.z0 - near, this.hz)); j <= Math.min(n - 1, cell(p.z1 + near, this.hz)); j++) if (grid[j * m + i] === 2) return true
      return false
    })
  }
  /** Put down for good. */
  set(kind: string, p: Bench, x: number, y: number, z: number, turn: number, o: Way & { wall?: WallName; ground?: boolean } = {}): Item {
    const e = Layout.extent(p, turn)
    const tris = p.tris()
    const stands = o.ground !== false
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
      marks: marksAt(p.marks, [x, stands ? y - 0.0008 : y, z], turn),
      tris,
      bench: p,
      stands,
    }
    this.items.push(item)
    this.tris += tris
    return item
  }
  /** All of it into the room. (What stands on the floor stands a hair in it.) */
  build(b: Bench, ajar?: { item: number; opens: number }, walls?: Partial<Record<WallName, Bench>>) {
    // (`ajar`: that piece is made with that door of it apart, and what is behind it: doors.ts)
    // (`walls`: what hangs on a wall goes with that wall, where walls are things of their own)
    for (const [k, i] of this.items.entries())
      if (i.bench) ((!i.stands && i.wall && walls?.[i.wall]) || b).take(ajar?.item === k ? ajarOf(i.bench, ajar.opens) : i.bench, [i.x, i.stands ? i.y - 0.0008 : i.y, i.z], i.turn, i.stands, i.marks)
    for (const m of this.more) m(b)
  }
  also(make: (b: Bench) => void) {
    this.more.push(make)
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
    const g = this.about(kind, a, name)
    if (g) {
      const [c, n] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))]
      const [u, v] = [Math.max(g.w * c, g.d * n) * 0.8, Math.max(g.d * c, g.w * n) * 0.8]
      if (!this.free({ x0: x - u, x1: x + u, z0: z - v, z1: z + v, y0: this.fy + 0.05, y1: this.fy + g.h }, { ...o, out: 0.1 })) return this.miss(kind, 'taken')
    }
    const p = this.make(kind, a, name)
    return this.put(kind, p, x, z, turn, o)
  }
  put(kind: string, p: Bench, x: number, z: number, turn: number, o: Way & { wall?: WallName } = {}): Item | null {
    if (this.dear(p)) return this.miss(kind, 'dear')
    const q = this.boxAt(p, x, z, turn)
    if (!q || !this.free(q, o)) return this.miss(kind, 'taken')
    if (!o.soft && !this.walkable(q)) return this.miss(kind, 'in the way')
    return this.set(kind, p, x, q.fy, z, turn, o)
  }
  /** What it would cover there, on the floor as high as it is there. */
  private boxAt(p: Bench, x: number, z: number, turn: number) {
    const e = Layout.extent(p, turn)
    const s = { x0: x + e.x0, x1: x + e.x1, z0: z + e.z0, z1: z + e.z1 }
    const up = this.under(s)
    if (up === null) return null
    const fy = this.fy + up
    return { ...s, y0: fy + e.y0, y1: fy + e.y1, fy }
  }
  /** Its back to a wall, as near as can be to `want` (0 to 1 along it, from the left as one faces it). */
  wall(kind: string, w: WallName, want: number, a: Partial<Ask> = {}, o: Way = {}, name = kind): Item | null {
    const { half: h, mid: from } = this.faces[w]
    const g = this.about(kind, a, name)
    if (g) {
      const r = h - g.w - 0.03
      const goal = (want - 0.5) * 2 * h * (w === 'left' || w === 'front' ? -1 : 1)
      let ok = false
      for (let u = -r; u <= r + 0.045 && !ok; u += 0.09) {
        if (o.near !== undefined && Math.abs(u - goal) > o.near + 0.5) continue
        if (this.hides(w, from + u - g.w, from + u + g.w, this.fy, this.fy + g.h, o.over)) continue
        const [x, z] = this.spot(w, from + u, g.d + 0.03)
        const [p, q] = this.faces[w].x ? [g.w, g.d] : [g.d, g.w]
        ok = this.free({ x0: x - p, x1: x + p, z0: z - q, z1: z + q, y0: this.fy + 0.05, y1: this.fy + g.h }, { ...o, out: 0.1 })
      }
      if (!ok) return this.miss(kind, 'no wall')
    }
    const p = this.make(kind, a, name)
    if (this.dear(p)) return this.miss(kind, 'dear')
    const e = Layout.extent(p, 0)
    const hw = (e.x1 - e.x0) / 2
    // (its own middle need not be the middle of what it covers; the walls that look back run the other way)
    const mid = ((e.x0 + e.x1) / 2) * (w === 'left' || w === 'front' ? -1 : 1)
    const reach = h - hw - 0.03
    if (reach < 0) return this.miss(kind, 'wide')
    const goal = Math.max(-reach, Math.min(reach, (want - 0.5) * 2 * h * (w === 'left' || w === 'front' ? -1 : 1)))
    const turn = Layout.turnOf[w]
    for (let k = 0; k < 80; k++) {
      const u = goal + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.09
      if (Math.abs(u) > reach + 1e-6) continue
      if (o.near !== undefined && Math.abs(u - goal) > o.near) break
      const a = from + u
      if (this.hides(w, a - hw, a + hw, this.fy + e.y0, this.fy + e.y1, o.over)) continue
      const [x, z] = this.spot(w, a - mid, -e.z0 + GAP)
      const q = this.boxAt(p, x, z, turn)
      if (!q || !this.free(q, o) || !this.walkable(q)) continue
      return this.set(kind, p, x, q.fy, z, turn, { ...o, wall: w })
    }
    return this.miss(kind, 'no wall')
  }
  /** On a wall: its foot `y` over the floor, its middle near `u` (x or z, as the wall runs). */
  hang(kind: string, w: WallName, u: number, y: number, a: Partial<Ask> = {}, o: Way = {}, name = kind): Item | null {
    // (no two pictures of one room are of the same thing)
    const own = kind === 'picture' ? this.arts : kind === 'hanging' ? this.trinkets : undefined
    if (own && !a.art) a = { ...a, of: this.room, art: a.extra ? undefined : own[0] }
    const i = this.nail(kind, w, u, y, a, o, name)
    if (i && own) own.push(own.shift()!)
    return i
  }
  private nail(kind: string, w: WallName, u: number, y: number, a: Partial<Ask>, o: Way, name: string): Item | null {
    const { half: h, mid } = this.faces[w]
    const g = this.about(kind, a, name)
    if (g) {
      if (y + g.h > this.highOf(w)) return this.miss(kind, 'high')
      let ok = false
      const near = o.near ?? 0.5
      for (let s = -near; s <= near + 0.03 && !ok; s += 0.08) {
        const at = u + s
        if (at - g.w < mid - h || at + g.w > mid + h) continue
        if (!o.across && this.hides(w, at - g.w, at + g.w, this.fy + y, this.fy + y + g.h, 0)) continue
        const [x, z] = this.spot(w, at, 0.03)
        const [p, q] = this.faces[w].x ? [g.w, 0.015] : [0.015, g.w]
        ok = this.free({ x0: x - p, x1: x + p, z0: z - q, z1: z + q, y0: this.fy + y, y1: this.fy + y + g.h }, { ...o, gap: o.gap ?? 0.04, soft: true })
      }
      if (!ok) return this.miss(kind, 'no place on the wall')
    }
    const p = this.make(kind, a, name)
    if (this.dear(p)) return this.miss(kind, 'dear')
    const e = Layout.extent(p, 0)
    const turn = Layout.turnOf[w]
    const t = Layout.extent(p, turn)
    if (y + e.y1 > this.highOf(w) - 0.05) return this.miss(kind, 'high')
    // (first where no post is behind it)
    for (const on of [false, true])
      for (let k = 0; k < 40; k++) {
        const at = u + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.08
        if (Math.abs(at - u) > (o.near ?? 0.5)) break
        if (at + e.x0 < mid - h + 0.05 || at + e.x1 > mid + h - 0.05) continue
        if (!o.across && this.hides(w, at + e.x0, at + e.x1, this.fy + y + e.y0, this.fy + y + e.y1, 0)) continue
        const over = o.across ? null : this.post(w, at + e.x0, at + e.x1, this.fy + y + e.y1)
        if (!on && over) continue
        // (a deep thing is cut round the post; a flat board hangs on it, if it is behind its middle; the rest stay off it)
        const flat = e.z1 - e.z0 < 0.07 && kind !== 'lights'
        if (flat && over && !(BOARDS.has(kind) && Math.abs(over.x - at) < (e.x1 - e.x0) * 0.32)) continue
        const out = flat && over ? over.out : 0
        // (its back a hair in the plaster, or in the post)
        const [x, z] = this.spot(w, at, out - e.z0 - 0.0015)
        const q = { x0: x + t.x0, x1: x + t.x1, z0: z + t.z0, z1: z + t.z1, y0: this.fy + y + t.y0 - 0.05, y1: this.fy + y + t.y1 + 0.03 }
        if (!this.free({ ...q, ...(this.faces[w].x ? { z0: q.z0 + 0.006 } : { x1: q.x1 - 0.006 }) }, { ...o, gap: o.gap ?? 0.04, soft: true })) continue
        return o.dry ? NOTHING : this.set(kind, p, x, this.fy + y, z, turn, { ...o, wall: w, soft: true, ground: false })
      }
    return this.miss(kind, 'no place on the wall')
  }
  /** Over a piece that stands by a wall. */
  over(i: Item | null, kind: string, a: Partial<Ask> = {}, y?: number, o: Way = {}, name = kind) {
    if (!i?.wall) return null
    const u = this.faces[i.wall].x ? (i.x0 + i.x1) / 2 : (i.z0 + i.z1) / 2
    return this.hang(kind, i.wall, u, Math.max(y ?? 0, i.y1 - this.fy + 0.16), a, o, name)
  }
  /** The free stretches of a wall between two heights (off it by `deep`), widest first. */
  gaps(w: WallName, y0: number, y1: number, deep = 0.3): [number, number][] {
    const { at, mid, half: h, x } = this.faces[w]
    if (y1 > this.highOf(w)) return []
    let l: [number, number][] = [[mid - h + 0.06, mid + h - 0.06]]
    const cut = (p: number, q: number) => (l = l.flatMap(([u, v]): [number, number][] => (q <= u || p >= v ? [[u, v]] : ([[u, p], [q, v]] as [number, number][]).filter(([m, n]) => n - m > 0.1)))) // prettier-ignore
    for (const q of this.holes[w]) if (q.y0 < this.fy + y1 && q.y1 > this.fy + y0) cut(q.x0 - 0.16, q.x1 + 0.16)
    for (const i of this.items) {
      if (i.y0 > this.fy + y1 || i.y1 < this.fy + y0) continue
      if (x && i.z0 < at + deep && i.z1 > at) cut(i.x0 - 0.05, i.x1 + 0.05)
      if (!x && i.x1 > at - deep && i.x0 < at) cut(i.z0 - 0.05, i.z1 + 0.05)
    }
    return l.sort((p, q) => q[1] - q[0] - (p[1] - p[0]))
  }
  /** A rug, as big as fits there; it goes under what stands on it, never under what is by the wall. */
  rug(x: number, z: number, w: number, d: number, turn = 0, name = 'rug') {
    const quarter = Math.abs(Math.sin(turn)) > 0.99
    for (const k of [1, 0.9, 0.8, 0.7, 0.6, 0.5]) {
      // (by its measures alone first: it is made only where it fits)
      const [u, v] = (quarter ? [d, w] : [w, d]).map((n) => (n * k * 0.96) / 2)
      const g = { x0: x - u, x1: x + u, z0: z - v, z1: z + v }
      if (!turn || quarter)
        if (Math.abs(x) + u > this.hx || Math.abs(z) + v > this.hz || this.under(g) === null || this.items.some((i) => HEAVY.has(i.kind) && g.x0 < i.x1 && g.x1 > i.x0 && g.z0 < i.z1 && g.z1 > i.z0))
          continue
      const p = this.make('rug', { w: w * k, d: d * k }, name)
      if (this.dear(p)) return this.miss('rug', 'dear')
      const e = Layout.extent(p, turn)
      const q = { x0: x + e.x0, x1: x + e.x1, z0: z + e.z0, z1: z + e.z1 }
      if (q.x0 < -this.hx + 0.05 || q.x1 > this.hx - 0.05 || q.z0 < -this.hz + 0.05 || q.z1 > this.hz - 0.05) continue
      const up = this.under(q)
      if (up === null || (this.cut && q.x1 > this.cut.x0 - 0.05 && q.z0 < this.cut.z1 + 0.05)) continue
      if (this.items.some((i) => HEAVY.has(i.kind) && q.x0 < i.x1 && q.x1 > i.x0 && q.z0 < i.z1 && q.z1 > i.z0)) continue
      return this.set('rug', p, x, this.fy + up - 0.0005, z, turn, { soft: true, ground: false })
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
    const along = !!i.wall && this.faces[i.wall].x
    if (i.wall && this.hides(i.wall, along ? x + e.x0 : z + e.z0, along ? x + e.x1 : z + e.z1, this.fy, this.fy + e.y1, o.over)) return this.miss(kind, 'window')
    return this.put(kind, p, x, z, i.turn, { ...o, gap: Math.min(0.03, gap - 0.01), wall: i.wall })
  }
  /** On a seat or a bed, where one would sit: nobody sits there then. (`dx`, `dz`: off that place, in the piece's own turn.) */
  on(i: Item | null, kind: string, a: Partial<Ask> = {}, dx = 0, dz = 0, turn = 0, name = kind): Item | null {
    const k = i ? i.marks.findIndex((m) => m.kind === 'sit' || m.kind === 'lie') : -1
    if (!i || k < 0) return null
    const p = this.make(kind, a, name)
    if (this.dear(p)) return this.miss(kind, 'dear')
    const m = i.marks[k]
    const [c, n] = [Math.cos(i.turn), Math.sin(i.turn)]
    if (m.kind === 'sit') i.marks.splice(k, 1)
    return this.set(kind, p, m.at[0] + dx * c + dz * n, m.at[1] - 0.012, m.at[2] - dx * n + dz * c, turn, { group: i.group, soft: true, ground: false })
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
