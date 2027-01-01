import { Matrix4, Vector3 } from 'three'
import { Shape, type V3 } from '../../../src/lib/sculpt'
import { INSIDE, MATTERS, type Matter } from '../../../src/lib/sculpt/matter'
import { dice } from './dice'
import { leftOf, mean, STEPS, type Left, type Step } from './keep'
import type { Thing } from './thing'
import { on } from '../../physics/switch'

// How things age and are left, and are put right again. Two numbers: `years` fade and grey, and stay; `neglect` is dirt,
// moss, rust, cracks and pieces that hang or are gone, and work takes it back. (update-v1/WORLD-PLAN.md, section 9)
//
// How a thing comes apart. It is made of closed pieces: boards, slats, rungs, tiles. Each draws its numbers once: past one
// it leans, past a higher one it hangs, past a higher one it is gone. Every such step is a moment on one line from 0 to 1,
// gone through in order up to the thing's neglect, and each is tried before it is taken: what hung on the piece must still
// be held, or goes with it, or the piece stays. So a lower neglect is the same line cut shorter, and the way back is exact.
// Whoever makes a thing may say more of it as it is made (`later`): a tile and what closes its neighbours once it is gone,
// a shutter that swings on one hinge, a cat that leaves.
//
// What is left undone may differ by step (keep.ts): then every moment on the line belongs to one step (a tile to `roof`, a
// board to `boards`, a cat to `plant`) and is gone through only up to what is left of that step, each still tried as the
// thing stands then; and what the shader shows of a part (one byte) is mixed from the steps by what the part is made of.

export type Wear = {
  years: number
  neglect: number
  /** a room: neglect is dust there, no rain ran down it and no moss grew */
  inside?: true
  /** by part, two bytes a vertex: its piece's own neglect (a new board in an old fence has none) and its piece's own number;
   *  a part that is not here has the thing's */
  own?: Record<string, Uint8Array>
  /** by part, the neglect of all of it where its corners have none of their own (steps left unevenly: `shown`) */
  parts?: Record<string, number>
}

/** Turned about an axis through a point: from this neglect on, until its next one. */
export type Turn = { at: number; about: V3; axis: V3; by: number }
/** Vertices of a shape, from and up to. */
export type Bit = { shape: Shape; from: number; to: number }
export class Later {
  /** what comes with neglect, in the shape's own frame: whoever bends or moves the shape does the same to it */
  shape = new Shape()
  /** of the shape itself: these faces are there until that neglect (whoever says so closes what is left).
   *  `step`, here and below: which work puts it right; not said, it is told from the part (`stepOf`) */
  skins: { from: number; to: number; until: number; step?: Step }[] = []
  /** of `shape` above: there from one neglect until another. `spare`: left out where it would cost too much; `clean`: it
   *  shows no neglect of its own at any stage (the dark of a room behind a pane takes no dust) */
  comes: { from: number; to: number; at: number; until?: number; spare?: boolean; step?: Step; clean?: boolean }[] = []
  /** whole pieces that go or turn as one, whatever shapes they are in */
  falls: { bits: Bit[]; gone?: number; turns?: Turn[]; step?: Step }[] = []
  /** a building: of its pieces only those well outside its walls go by themselves */
  built = false
}
const told = new WeakMap<Shape, Later>()
/** What is said of a shape's later life. */
export function later(s: Shape): Later {
  let l = told.get(s)
  if (!l) told.set(s, (l = new Later()))
  return l
}

/** What may go by itself, by what it is made of: how thin (its least side) and how long at most (m), and how many of all
 *  such pieces lean, hang and are gone once all is left alone. What is not here stays: walls, trunks, food, cloth. */
const GOES: Partial<Record<Matter, { thin: number; long: number; leans: number; hangs: number; gone: number }>> = {
  wood: { thin: 0.1, long: 2.8, leans: 0.55, hangs: 0.38, gone: 0.24 },
  paint: { thin: 0.1, long: 2.8, leans: 0.55, hangs: 0.38, gone: 0.24 },
  iron: { thin: 0.06, long: 2.2, leans: 0.2, hangs: 0.09, gone: 0.05 },
  stone: { thin: 0.2, long: 0.6, leans: 0, hangs: 0, gone: 0.1 },
  brick: { thin: 0.12, long: 0.4, leans: 0, hangs: 0, gone: 0.1 },
  clay: { thin: 0.12, long: 0.6, leans: 0, hangs: 0, gone: 0.12 },
  glass: { thin: 0.03, long: 1, leans: 0, hangs: 0, gone: 0.25 },
}
/** Which work puts a part's pieces back, by the part's name and what it is made of: a roof's tiles and a chimney's pots are
 *  the roofer's, what grew or was hung out by somebody who lived there comes back with life, the rest is boards. */
export function stepOf(name: string, is: Matter | undefined): Step {
  if (name.startsWith('roof') || is === 'clay' || is === 'thatch') return 'roof'
  return is && LIFE.has(is) ? 'plant' : 'boards'
}
const LIFE = new Set<Matter>(['leaf', 'bark', 'cloth', 'food', 'earth', 'paper'])
/** What the shader shows of a matter is one neglect byte, and most of what it draws comes late (paint peels from a half on,
 *  rust later still), so the steps cannot each have a share of it. By matter, then: how neglected it looks with only that
 *  step left, all of it. The step that owns what is seen most (paint on painted wood, the roofer on a roof) keeps it nearly
 *  as it was; with that done, what is left is the faint end of the scale: dirt, a little moss. Found in pictures of one
 *  house with each step done alone and each left alone. A matter that is not here is washed and nothing else. */
const SHOWS: Partial<Record<Matter, Partial<Record<Step, number>>>> = {
  wood: { wash: 0.8, boards: 0.5 },
  paint: { paint: 0.8, wash: 0.45 },
  iron: { paint: 0.85, wash: 0.4 },
  plaster: { paint: 0.8, wash: 0.5, boards: 0.45 },
  stone: { wash: 0.85, boards: 0.5 },
  brick: { wash: 0.85, boards: 0.5 },
  clay: { roof: 0.8, wash: 0.55 },
  thatch: { roof: 0.8, wash: 0.55 },
  leaf: { plant: 0.8, wash: 0.4 },
  earth: { plant: 0.8, wash: 0.4 },
}
const ROOF: Partial<Record<Step, number>> = { roof: 0.85, wash: 0.5 }
const WASH: Partial<Record<Step, number>> = { wash: 1 }
/** The steps that change anything on a thing: what its parts show, and what its pieces go by (`clear` is never a thing's). */
export function stepsOf(t: Thing): Step[] {
  const all = new Set<Step>()
  for (const [name, p] of Object.entries(t.parts)) {
    for (const s of Object.keys(name.startsWith('roof') ? ROOF : ((p.is && SHOWS[p.is]) ?? (p.is && p.is !== 'none' ? WASH : {}))) as Step[]) all.add(s)
    const l = told.get(p.shape)
    if (GOES[p.is ?? 'none'] || l) all.add(stepOf(name, p.is))
    if (!l) continue
    if (p.is === 'glass' && l.skins.length + l.comes.length) all.add('plant')
    for (const x of [...l.skins, ...l.comes, ...l.falls]) if (x.step) all.add(x.step)
    for (const f of l.falls) if (!f.step && f.bits.some((b) => Object.values(t.parts).some((q) => q.shape === b.shape && q.is && LIFE.has(q.is)))) all.add('plant')
  }
  return STEPS.filter((s) => all.has(s))
}
/** How neglected a part looks, of what is left undone by step: as much as the worst of its steps alone makes it, and never
 *  less than the least that is left of any of them (so left alike it is that number, and all left it is 1). Each step done
 *  only takes back. */
export function shown(name: string, is: Matter | undefined, left: Left): number {
  if (typeof left === 'number') return left
  const row = name.startsWith('roof') ? ROOF : ((is && SHOWS[is]) ?? WASH)
  let [most, least] = [0, 1]
  for (const s of STEPS) {
    const share = row[s]
    if (share === undefined) continue
    const l = leftOf(left, s)
    most = Math.max(most, share * l)
    least = Math.min(least, l)
  }
  return Math.min(1, Math.max(most, least))
}

/** The most triangles neglect may add: two boards nailed over (the second only where as much has gone: what is beside a
 *  tile that goes needs a little too). */
export const SPARE = 24
/** The most triangles a thing of so many may have once it is left: what only might come (`spare`) never goes past `SPARE`,
 *  it is pushed out first; what must come so that nothing is left open (the sides of the tiles beside a hole, the dark
 *  behind a door) adds up to a little more on a big roof, a hundredth of the thing at most. */
export const ceiling = (made: number) => made + Math.max(SPARE, Math.ceil(made / 100))
/** What two pieces may be apart and still hold (the checks say 2.5 mm). */
const NEAR = 0.002
/** Nearer than this one may hold the other by the checks' word, though not by ours: it is looked at. */
const BY = 0.004

/** All the pieces of a thing (src/lib/sculpt/check.ts finds the same), and what holds what. */
export class Pieces {
  parts: [string, Thing['parts'][string]][]
  /** by part, the piece of each vertex */
  of: Int32Array[] = []
  /** by part, of each vertex the first one in its place */
  private first: Int32Array[] = []
  /** of each piece: its part, its triangles (from, in `tris`), its box */
  part: number[] = []
  start: number[] = []
  tris: Int32Array[] = []
  lo: number[] = []
  hi: number[] = []
  /** it stands on the ground, or on the wall it hangs on */
  stands: boolean[] = []
  /** it may move or go some day */
  loose: Uint8Array
  gone: Uint8Array
  falls: Later['falls'] = []
  /** of each corner, which fall it belongs to (from 1) */
  private marked = new Map<Shape, Int32Array>()
  private roots = new Map<Shape, Int32Array>()
  /** how each that moved lies now */
  turn = new Map<number, Matrix4>()
  private flat = new Map<number, Float64Array>()
  /** of two pieces: do they touch (its last bit), as they lay after so many moves */
  private met = new Map<number, number>()
  private moved = new Map<number, number>()
  private by = new Map<number, number[]>()
  private firm = new Map<number, boolean>()
  private open = new Map<number, number[][]>()
  /** what is worked out of the pieces as they were made, and is so for whoever asks of this thing again */
  private made = { flat: new Map<number, Float64Array>(), met: new Map<number, boolean>(), grids: new Map<number, number[][]>(), open: new Map<number, number[][]>() }
  /** the boxes as made (`lo` and `hi` follow a piece that turns) */
  private lo0: number[]
  private hi0: number[]
  /** `as`: the same thing's pieces, found before (`piecesOf`): they are not found again, and what was learnt of them as
   *  they were made is kept; what moved or went there is not. */
  constructor(t: Thing, as?: Pieces) {
    if (as) {
      ;({ parts: this.parts, of: this.of, first: this.first, part: this.part, start: this.start, tris: this.tris, stands: this.stands, falls: this.falls } = as)
      ;[this.marked, this.roots, this.made, this.lo0, this.hi0] = [as.marked, as.roots, as.made, as.lo0, as.hi0]
      ;[this.lo, this.hi] = [as.lo0.slice(), as.hi0.slice()]
    } else {
      this.parts = Object.entries(t.parts)
      const wall = t.marks?.some((m) => m.kind === 'wall')
      for (const [, q] of this.parts) for (const f of told.get(q.shape)?.falls ?? []) this.falls.push(f)
      this.falls.forEach((f, id) => {
        for (const b of f.bits) {
          let m = this.marked.get(b.shape)
          if (!m) this.marked.set(b.shape, (m = new Int32Array(b.shape.count)))
          m.fill(id + 1, b.from, b.to)
        }
      })
      for (const [k, [, p]] of this.parts.entries()) this.split(k, p.shape)
      for (let n = 0; n < this.part.length; n++) this.stands.push(this.lo[n * 3 + 1] < NEAR || (!!wall && this.lo[n * 3 + 2] < NEAR))
      ;[this.lo0, this.hi0] = [this.lo.slice(), this.hi.slice()]
    }
    this.loose = new Uint8Array(this.part.length)
    this.gone = new Uint8Array(this.part.length)
  }
  get count() {
    return this.part.length
  }
  /** The pieces that fall as one: all of a piece is told to fall, or it does not. */
  group(id: number): number[] {
    const all = new Set<number>()
    for (const [k, [, q]] of this.parts.entries()) {
      const mark = this.marked.get(q.shape)
      if (mark && this.falls[id].bits.some((b) => b.shape === q.shape)) for (let v = 0; v < mark.length; v++) if (mark[v] === id + 1 && this.of[k][v] >= 0) all.add(this.of[k][v])
    }
    return [...all].filter((n) => {
      const s = this.parts[this.part[n]][1].shape
      const mark = this.marked.get(s)!
      let root = this.roots.get(s)
      if (!root) this.roots.set(s, (root = faces(s)))
      return this.list(n).every((t) => mark[root[s.i[t]]] === id + 1)
    })
  }
  /** Connected bits: what shares a corner, or a corner's place (what falls apart from the rest is a piece of its own). */
  private split(k: number, s: Shape) {
    const n = s.count
    const mark = this.marked.get(s)
    const up = new Int32Array(n)
    for (let i = 0; i < n; i++) up[i] = i
    const top = (a: number) => {
      while (up[a] !== a) a = up[a] = up[up[a]]
      return a
    }
    let size = 16
    while (size < n * 2) size *= 2
    const table = new Int32Array(size).fill(-1)
    const at = new Int32Array(n * 3)
    for (let i = 0; i < n * 3; i++) at[i] = Math.round(Math.fround(s.p[i]) * 1e5)
    for (let i = 0; i < n; i++) {
      const [x, y, z] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]]
      let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0
      h = (h ^ (h >>> 15) ^ (mark?.[i] ?? 0)) & (size - 1)
      for (; ; h = (h + 1) & (size - 1)) {
        const j = table[h]
        if (j < 0) table[h] = i
        else if (at[j * 3] !== x || at[j * 3 + 1] !== y || at[j * 3 + 2] !== z || (mark && mark[j] !== mark[i])) continue
        else up[i] = j
        break
      }
    }
    this.first.push(up.slice())
    for (let i = 0; i < s.i.length; i += 3) {
      const a = top(s.i[i])
      up[top(s.i[i + 1])] = a
      up[top(s.i[i + 2])] = a
    }
    const of = new Int32Array(n).fill(-1)
    const first = this.part.length
    const id = new Int32Array(n).fill(-1)
    const many: number[] = []
    for (let i = 0; i < s.i.length; i += 3) {
      const a = top(s.i[i])
      if (id[a] < 0) {
        id[a] = this.part.length
        this.part.push(k)
        this.lo.push(Infinity, Infinity, Infinity)
        this.hi.push(-Infinity, -Infinity, -Infinity)
        many.push(0)
      }
      many[id[a] - first]++
    }
    let sum = 0
    for (const m of many) {
      this.start.push(sum)
      sum += m
    }
    const tris = new Int32Array(sum)
    const next = this.start.slice(first)
    for (let i = 0; i < s.i.length; i += 3) tris[next[id[top(s.i[i])] - first]++] = i
    for (let i = 0; i < n; i++) {
      const p = id[top(i)]
      of[i] = p
      if (p < 0) continue
      for (let j = 0; j < 3; j++) {
        const x = s.p[i * 3 + j]
        if (x < this.lo[p * 3 + j]) this.lo[p * 3 + j] = x
        if (x > this.hi[p * 3 + j]) this.hi[p * 3 + j] = x
      }
    }
    this.of.push(of)
    this.tris.push(tris)
  }
  /** The triangles of a piece, as places in its shape's list. */
  list(n: number): Int32Array {
    const [k, a] = [this.part[n], this.start[n]]
    return this.tris[k].subarray(a, this.part[n + 1] === k ? this.start[n + 1] : undefined)
  }
  /** Its triangles' corners as they are now, nine numbers each. */
  corners(n: number): Float64Array {
    const m = this.turn.get(n)
    const kept = m ? this.flat : this.made.flat
    let f = kept.get(n)
    if (f) return f
    const s = this.parts[this.part[n]][1].shape
    const list = this.list(n)
    f = new Float64Array(list.length * 9)
    for (let t = 0; t < list.length; t++) for (let c = 0; c < 3; c++) for (let j = 0; j < 3; j++) f[t * 9 + c * 3 + j] = s.p[s.i[list[t] + c] * 3 + j]
    if (m) for (let c = 0; c < f.length; c += 3) V.fromArray(f, c).applyMatrix4(m).toArray(f, c)
    kept.set(n, f)
    return f
  }
  span = (n: number, j: number) => this.hi[n * 3 + j] - this.lo[n * 3 + j]
  size = (n: number) => Math.max(this.span(n, 0), this.span(n, 1), this.span(n, 2))
  private beside(a: number, b: number) {
    for (let j = 0; j < 3; j++) if (this.lo[a * 3 + j] - BY > this.hi[b * 3 + j] || this.lo[b * 3 + j] - BY > this.hi[a * 3 + j]) return false
    return true
  }
  /** What may touch a piece, by their boxes: first what holds best. */
  around(n: number): number[] {
    let l = this.by.get(n)
    if (l) return l
    l = []
    for (let k = 0; k < this.part.length; k++) if (k !== n && this.beside(n, k)) l.push(k)
    const good = (k: number) => (this.stands[k] ? 200 : 0) + (this.loose[k] ? 0 : 100) + Math.min(90, this.size(k))
    l.sort((p, q) => good(q) - good(p))
    this.by.set(n, l)
    return l
  }
  /** Do two of them hold together: a corner of one on the other, or an edge of one through the other? */
  touch(a: number, b: number): boolean {
    const key = a < b ? a * this.part.length + b : b * this.part.length + a
    // (it holds until one of them moves)
    const now = (this.moved.get(a) ?? 0) + (this.moved.get(b) ?? 0)
    // (neither has ever moved: as they were made, which is known for good)
    if (!now) {
      let is = this.made.met.get(key)
      if (is === undefined) this.made.met.set(key, (is = this.beside(a, b) && meets(this.near(a, b), this.near(b, a))))
      return is
    }
    const was = this.met.get(key)
    if (was !== undefined && was >> 1 === now) return (was & 1) === 1
    const is = this.beside(a, b) && meets(this.near(a, b), this.near(b, a))
    this.met.set(key, now * 2 + (is ? 1 : 0))
    return is
  }
  /** Of a big piece: which of its triangles are in each of 8 × 8 × 8 boxes, so that not all are asked each time. */
  private boxes(a: number): number[][] {
    let g = this.made.grids.get(a)
    if (g) return g
    this.made.grids.set(a, (g = Array.from({ length: 512 }, () => [])))
    const { p, i } = this.parts[this.part[a]][1].shape
    for (const t of this.list(a)) {
      const [u, v, w] = [i[t] * 3, i[t + 1] * 3, i[t + 2] * 3]
      const c = (j: number) => [this.cell(a, j, Math.min(p[u + j], p[v + j], p[w + j])), this.cell(a, j, Math.max(p[u + j], p[v + j], p[w + j]))]
      const [[x0, x1], [y0, y1], [z0, z1]] = [c(0), c(1), c(2)]
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) g[x * 64 + y * 8 + z].push(t)
    }
    return g
  }
  private cell = (a: number, j: number, v: number) => Math.min(7, Math.max(0, Math.floor(((v - this.lo[a * 3 + j]) / (this.span(a, j) || 1)) * 8)))
  /** The triangles of a that may reach into b's box. */
  private some(a: number, b: number): Iterable<number> {
    const all = this.list(a)
    if (all.length < 80) return all
    const g = this.boxes(a)
    const c = (j: number) => [this.cell(a, j, this.lo[b * 3 + j] - NEAR), this.cell(a, j, this.hi[b * 3 + j] + NEAR)]
    const [[x0, x1], [y0, y1], [z0, z1]] = [c(0), c(1), c(2)]
    if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > 128) return all
    const out = new Set<number>()
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (const t of g[x * 64 + y * 8 + z]) out.add(t)
    return out
  }
  /** Those of a's triangles that reach into b's box. */
  private near(a: number, b: number): Tris {
    const [x0, y0, z0] = [this.lo[b * 3] - NEAR, this.lo[b * 3 + 1] - NEAR, this.lo[b * 3 + 2] - NEAR]
    const [x1, y1, z1] = [this.hi[b * 3] + NEAR, this.hi[b * 3 + 1] + NEAR, this.hi[b * 3 + 2] + NEAR]
    const off = (p: ArrayLike<number>, i: number, j: number, k: number) =>
      (p[i] > x1 && p[j] > x1 && p[k] > x1) || (p[i] < x0 && p[j] < x0 && p[k] < x0) || (p[i + 1] > y1 && p[j + 1] > y1 && p[k + 1] > y1) ||
      (p[i + 1] < y0 && p[j + 1] < y0 && p[k + 1] < y0) || (p[i + 2] > z1 && p[j + 2] > z1 && p[k + 2] > z1) || (p[i + 2] < z0 && p[j + 2] < z0 && p[k + 2] < z0) // prettier-ignore
    const out: number[] = []
    if (this.turn.has(a)) {
      const f = this.corners(a)
      for (let t = 0; t < f.length; t += 9) if (!off(f, t, t + 3, t + 6)) for (let k = 0; k < 9; k++) out.push(f[t + k])
      return out
    }
    const { p, i } = this.parts[this.part[a]][1].shape
    for (const t of this.some(a, b)) {
      const [u, v, w] = [i[t] * 3, i[t + 1] * 3, i[t + 2] * 3]
      if (!off(p, u, v, w)) out.push(p[u], p[u + 1], p[u + 2], p[v], p[v + 1], p[v + 2], p[w], p[w + 1], p[w + 2])
    }
    return out
  }
  /** Is it held from the ground by what never moves? */
  private isFirm(n: number): boolean {
    const was = this.firm.get(n)
    if (was !== undefined) return was
    const seen = new Set<number>()
    const go = (k: number): boolean => {
      if (this.loose[k]) return false
      const f = this.firm.get(k)
      if (f !== undefined) return f
      if (this.stands[k] || this.around(k).some((q) => !this.loose[q] && !seen.has(q) && (seen.add(q), this.touch(k, q)) && go(q))) {
        this.firm.set(k, true)
        return true
      }
      return false
    }
    seen.add(n)
    if (go(n)) return true
    this.firm.set(n, false)
    return false
  }
  /** Is it held from the ground by what is there now? */
  held(n: number, seen = new Set<number>()): boolean {
    if (!on('support')) return true
    if (this.stands[n] || this.isFirm(n) || this.rests(n)) return true
    seen.add(n)
    for (const q of this.around(n))
      if (!this.gone[q] && !seen.has(q) && this.touch(n, q) && this.held(q, seen)) {
        this.holder.set(n, q)
        return true
      }
    return false
  }
  /** of each that was held, the one that held it: as long as those are there and touch, it still is */
  private holder = new Map<number, number>()
  private rests(n: number): boolean {
    for (let k = 0; k < 40; k++) {
      if (this.stands[n] || this.firm.get(n)) return true
      const q = this.holder.get(n)
      if (q === undefined || this.gone[q] || !this.touch(n, q)) return false
      n = q
    }
    return false
  }
  /** What touches these now, and is none of them. */
  on(list: readonly number[]): number[] {
    const out = new Set<number>()
    for (const n of list) for (const q of this.around(n)) if (!this.gone[q] && !list.includes(q) && this.touch(n, q)) out.add(q)
    return [...out]
  }
  /** Is something beside these of which it cannot be told what holds it? Then they are left as they are. */
  vague = (list: readonly number[]) =>
    list.some((n) =>
      this.around(n).some((q) => {
        if (this.gone[q] || list.includes(q) || this.sure.get(q) === this.now) return false
        if (this.sure.get(q) === -1) return true
        const held = this.held(q)
        // (what is not held as it stands never will be; what is, until something changes)
        this.sure.set(q, held ? this.now : -1)
        return !held
      }),
    )
  private sure = new Map<number, number>()
  /** how many changes there were */
  now = 0
  /** Its open ends, a box each: where another piece must close it. */
  ends(n: number): number[][] {
    const m = this.turn.get(n)
    const kept = m ? this.open : this.made.open
    let l = kept.get(n)
    if (l) return l
    kept.set(n, (l = []))
    const s = this.parts[this.part[n]][1].shape
    const first = this.first[this.part[n]]
    const edges = new Set<number>()
    const M = s.count
    for (const t of this.list(n)) {
      const [a, b, c] = [first[s.i[t]], first[s.i[t + 1]], first[s.i[t + 2]]]
      if (a !== b && b !== c && c !== a) for (const e of [a * M + b, b * M + c, c * M + a]) edges.add(e)
    }
    const up = new Map<number, number>()
    // (a long rim is a long chain: each walk up it shortens it for the next)
    const top = (a: number): number => {
      let r = a
      for (let q = up.get(r); q !== undefined; q = up.get(r)) r = q
      for (let q = up.get(a); q !== undefined && q !== r; q = up.get(a)) {
        up.set(a, r)
        a = q
      }
      return r
    }
    const rim: number[] = []
    for (const e of edges) {
      const [a, b] = [Math.floor(e / M), e % M]
      if (edges.has(b * M + a)) continue
      rim.push(a, b)
      if (top(a) !== top(b)) up.set(top(a), top(b))
    }
    const boxes = new Map<number, number[]>()
    for (const a of rim) {
      let b = boxes.get(top(a))
      if (!b) boxes.set(top(a), (b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]))
      V.fromArray(s.p, a * 3)
      if (m) V.applyMatrix4(m)
      for (let j = 0; j < 3; j++) {
        b[j] = Math.min(b[j], V.getComponent(j))
        b[j + 3] = Math.max(b[j + 3], V.getComponent(j))
      }
    }
    l.push(...boxes.values())
    return l
  }
  /** Does it close an open end of another? */
  closes(n: number, q: number): boolean {
    return this.ends(q).some((b) => [0, 1, 2].every((j) => b[j] <= this.hi[n * 3 + j] + 0.003 && b[j + 3] >= this.lo[n * 3 + j] - 0.003))
  }
  /** Turns it (null: back as it was made). */
  put(n: number, m: Matrix4 | null) {
    if (m) this.turn.set(n, m)
    else this.turn.delete(n)
    this.flat.delete(n)
    this.open.delete(n)
    const f = this.corners(n)
    for (let j = 0; j < 3; j++) {
      let [a, b] = [Infinity, -Infinity]
      for (let c = j; c < f.length; c += 3) [a, b] = [Math.min(a, f[c]), Math.max(b, f[c])]
      this.lo[n * 3 + j] = a
      this.hi[n * 3 + j] = b
    }
    this.now++
    // (who is beside whom has changed)
    this.moved.set(n, (this.moved.get(n) ?? 0) + 1)
    this.by.delete(n)
    for (const [q, l] of this.by) {
      const k = l.indexOf(n)
      if (this.beside(n, q) === k >= 0) continue
      if (k < 0) l.push(n)
      else l.splice(k, 1)
    }
  }
  /** Its own directions: along it, across it, through it, and half its length. */
  frame(n: number): { u: Vector3; v: Vector3; w: Vector3; mid: Vector3; half: [number, number, number] } {
    const f = this.corners(n)
    let best = -1
    const [w, u] = [new Vector3(0, 0, 1), new Vector3(1, 0, 0)]
    const e = [new Vector3(), new Vector3(), new Vector3()]
    for (let t = 0; t < f.length; t += 9) {
      for (let c = 0; c < 3; c++) e[c].set(f[t + ((c + 1) % 3) * 3] - f[t + c * 3], f[t + ((c + 1) % 3) * 3 + 1] - f[t + c * 3 + 1], f[t + ((c + 1) % 3) * 3 + 2] - f[t + c * 3 + 2])
      V.crossVectors(e[0], e[1])
      const area = V.length()
      if (area <= best * 1.0001) continue
      best = area
      w.copy(V).divideScalar(area || 1)
      // (of its three sides the longest goes slantwise over a board, the next along it)
      u.copy(e.sort((p, q) => q.lengthSq() - p.lengthSq())[1]).normalize()
    }
    const v = new Vector3().crossVectors(w, u)
    const lo = [Infinity, Infinity, Infinity]
    const hi = [-Infinity, -Infinity, -Infinity]
    for (let c = 0; c < f.length; c += 3)
      [u, v, w].forEach((d, j) => {
        const k = f[c] * d.x + f[c + 1] * d.y + f[c + 2] * d.z
        lo[j] = Math.min(lo[j], k)
        hi[j] = Math.max(hi[j], k)
      })
    const mid = new Vector3()
    ;[u, v, w].forEach((d, j) => mid.addScaledVector(d, (lo[j] + hi[j]) / 2))
    const half = [0, 1, 2].map((j) => (hi[j] - lo[j]) / 2) as [number, number, number]
    return half[1] > half[0] ? { u: v, v: u.negate(), w, mid, half: [half[1], half[0], half[2]] } : { u, v, w, mid, half }
  }
}
const V = new Vector3()
const found = new WeakMap<Thing, [Pieces, string]>()
/** A thing's pieces as it was made. Finding them is most of the work, so they are found once a thing (as long as the thing
 *  is there) and whoever asks again gets them anew, with nothing moved or gone. The thing must not be changed in between. */
export function piecesOf(t: Thing): Pieces {
  const was = found.get(t)
  const key = sign(t)
  if (was?.[1] === key) return new Pieces(t, was[0])
  const p = new Pieces(t)
  found.set(t, [p, key])
  return new Pieces(t, p)
}
/** How much there is of a thing and of what is said of it: more of either, and its pieces are found again. */
const sign = (t: Thing) =>
  Object.entries(t.parts)
    .map(([k, p]) => {
      const l = told.get(p.shape)
      return `${k} ${p.shape.count} ${p.shape.i.length} ${l ? `${l.falls.length} ${l.skins.length} ${l.comes.length}` : ''}`
    })
    .join()

/** Triangles, nine numbers each. */
type Tris = ArrayLike<number>
/** Is a corner of one on a face of the other, or an edge of one through it? (Nine numbers a triangle.) */
function meets(a: Tris, b: Tris): boolean {
  // (their planes are worked out only once two of them come near)
  let pa: Float64Array | undefined
  let pb: Float64Array | undefined
  for (let t = 0; t < a.length; t += 9)
    for (let c = 0; c < b.length; c += 9) {
      if (apart(a, t, b, c, 0) || apart(a, t, b, c, 1) || apart(a, t, b, c, 2)) continue
      if (into((pa ??= planes(a)), a, t, b, c) || into((pb ??= planes(b)), b, c, a, t)) return true
    }
  return false
}
/** The plane of each triangle: its way out, and how far along that it lies. */
function planes(y: Tris): Float64Array {
  const out = new Float64Array((y.length / 9) * 4)
  for (let t = 0, q = 0; t < y.length; t += 9, q += 4) {
    const ex = y[t + 3] - y[t]
    const ey = y[t + 4] - y[t + 1]
    const ez = y[t + 5] - y[t + 2]
    const fx = y[t + 6] - y[t]
    const fy = y[t + 7] - y[t + 1]
    const fz = y[t + 8] - y[t + 2]
    const nx = ey * fz - ez * fy
    const ny = ez * fx - ex * fz
    const nz = ex * fy - ey * fx
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
    out[q] = nx / l
    out[q + 1] = ny / l
    out[q + 2] = nz / l
    out[q + 3] = (nx * y[t] + ny * y[t + 1] + nz * y[t + 2]) / l
  }
  return out
}
/** Are two triangles apart along one of the three ways? */
const apart = (a: Tris, t: number, b: Tris, c: number, j: number) =>
  Math.min(a[t + j], a[t + j + 3], a[t + j + 6]) - NEAR > Math.max(b[c + j], b[c + j + 3], b[c + j + 6]) ||
  Math.min(b[c + j], b[c + j + 3], b[c + j + 6]) - NEAR > Math.max(a[t + j], a[t + j + 3], a[t + j + 6])
/** Is a corner of the triangle at c on the one at t, or does one of its edges go through it? `p`: the planes of y. */
function into(p: Float64Array, y: Tris, t: number, x: Tris, c: number): boolean {
  const q = (t / 9) * 4
  const nx = p[q]
  const ny = p[q + 1]
  const nz = p[q + 2]
  const off = (k: number) => nx * x[k] + ny * x[k + 1] + nz * x[k + 2] - p[q + 3]
  for (let k = 0; k < 9; k += 3) {
    const o = c + ((k + 3) % 9)
    const d = off(c + k)
    const e = off(o)
    if (Math.abs(d) <= NEAR && over(y, t, nx, ny, nz, x[c + k] - nx * d, x[c + k + 1] - ny * d, x[c + k + 2] - nz * d, Math.sqrt(NEAR * NEAR - d * d))) return true
    if (d * e > 0 || d === e) continue
    const s = d / (d - e)
    if (over(y, t, nx, ny, nz, x[c + k] + (x[o] - x[c + k]) * s, x[c + k + 1] + (x[o + 1] - x[c + k + 1]) * s, x[c + k + 2] + (x[o + 2] - x[c + k + 2]) * s, 0)) return true
  }
  return false
}
/** Is a point of a triangle's plane inside it, or as near as `r` to one of its sides? */
function over(y: Tris, t: number, nx: number, ny: number, nz: number, px: number, py: number, pz: number, r: number): boolean {
  let inside = true
  let near = false
  for (let k = 0; k < 9; k += 3) {
    const i = t + k
    const j = t + ((k + 3) % 9)
    const dx = y[j] - y[i]
    const dy = y[j + 1] - y[i + 1]
    const dz = y[j + 2] - y[i + 2]
    const qx = px - y[i]
    const qy = py - y[i + 1]
    const qz = pz - y[i + 2]
    // (left of each side as seen from outside)
    if ((dy * qz - dz * qy) * nx + (dz * qx - dx * qz) * ny + (dx * qy - dy * qx) * nz < 0) inside = false
    if (!r || near) continue
    const s = Math.min(1, Math.max(0, (qx * dx + qy * dy + qz * dz) / (dx * dx + dy * dy + dz * dz || 1)))
    near = (qx - dx * s) ** 2 + (qy - dy * s) ** 2 + (qz - dz * s) ** 2 <= r * r
  }
  // (one with no width has no inside)
  return near || (inside && nx * nx + ny * ny + nz * nz > 0.5)
}

const turned = (t: Omit<Turn, 'at'>) =>
  new Matrix4()
    .makeTranslation(...t.about)
    .multiply(new Matrix4().makeRotationAxis(V.set(...t.axis).normalize(), t.by))
    .multiply(new Matrix4().makeTranslation(-t.about[0], -t.about[1], -t.about[2]))

/** What a thing is after some neglect: which of its pieces are gone or turned, which faces are there, how many triangles. */
class Undone {
  /** skins that are gone and what has come, by their place in their lists */
  skins = new Set<{ from: number; to: number; until: number }>()
  comes = new Map<number, Set<Later['comes'][number]>>()
  tris = 0
  private steps: { at: number; by: Step; go: () => void }[] = []
  /** the spare ones that are there, in the order they came */
  private spared: { c: Later['comes'][number]; n: number; here: Set<Later['comes'][number]> }[] = []
  private base
  /** of each piece, the work that puts it back */
  private by: Step[]
  /** how far along the line each step's moments are gone through, and the one that is being gone through now */
  private left: Left = 0
  private at = 0
  /** how high the thing is as made: nothing that leans ends up over it */
  private top = 0
  constructor(
    readonly t: Thing,
    readonly p: Pieces,
    seed: number,
  ) {
    for (const [, q] of p.parts) this.tris += q.shape.i.length / 3
    this.base = this.tris
    this.by = p.part.map((k) => stepOf(p.parts[k][0], p.parts[k][1].is))
    for (let n = 0; n < p.count; n++) this.top = Math.max(this.top, p.hi[n * 3 + 1])
    this.plan()
    this.alone(seed)
    this.steps.sort((a, b) => a.at - b.at)
  }
  /** Goes on along the line, each step's moments up to what is left of that step. */
  to(left: Left) {
    this.left = left
    for (const s of this.steps) {
      if (s.at > leftOf(left, s.by)) continue
      this.at = s.at
      s.go()
    }
    this.steps = []
  }
  private step = (at: number, by: Step, go: () => void) => void (at <= 1 && this.steps.push({ at, by, go }))

  /** What was said of it as it was made. */
  private plan() {
    const { p } = this
    for (const [k, [, q]] of p.parts.entries()) {
      const l = told.get(q.shape)
      if (!l) continue
      const [had, come] = [sums(q.shape), sums(l.shape)]
      // (a pane that goes dark is nobody at home: it is lit again when somebody is)
      const mine = q.is === 'glass' ? 'plant' : stepOf(p.parts[k][0], q.is)
      for (const s of l.skins)
        if (s.to > s.from)
          this.step(s.until, s.step ?? mine, () => {
            this.skins.add(s)
            this.tris -= had[s.to] - had[s.from]
          })
      const here = new Set<Later['comes'][number]>()
      this.comes.set(k, here)
      for (const c of l.comes) {
        const n = come[c.to] - come[c.from]
        if (c.until !== undefined && c.until <= c.at) continue
        this.step(c.at, c.step ?? mine, () => {
          if (c.spare && this.tris + n > this.base + SPARE / 2) return
          here.add(c)
          this.tris += n
          if (c.spare) this.spared.push({ c, n, here })
          // (what must come, a door's dark or a tile's sides, pushes out the last that only might, so it is never too much)
          else
            while (this.tris > this.base + SPARE && this.spared.length) {
              const last = this.spared.pop()!
              if (last.here.delete(last.c)) this.tris -= last.n
            }
        })
        if (c.until !== undefined) this.step(c.until, c.step ?? mine, () => void (here.delete(c) && (this.tris -= n)))
      }
    }
    for (const [id, f] of p.falls.entries()) {
      const list = p.group(id)
      if (!list.length) continue
      for (const n of list) p.loose[n] = 1
      // (a pot goes with what grows in it, a box with its flowers: whatever of it lived says so for all of it)
      const all = list.map((n) => this.by[n])
      const by = f.step ?? (['plant', 'roof'] as const).find((s) => all.includes(s)) ?? 'boards'
      for (const n of list) this.by[n] = by
      for (const s of f.turns ?? [])
        this.step(s.at, by, () => {
          if (p.gone[list[0]]) return
          const was = list.map((n) => p.turn.get(n) ?? null)
          // (what another step has put back on it must still be held once it has turned: flowers in a box that hangs)
          const on = typeof this.left === 'number' ? [] : p.on(list).filter((q) => p.held(q))
          for (const n of list) p.put(n, turned(s))
          // (never into the ground, and never off what it hangs on: whoever said so could not know every roof, and what
          // was told as one may be many that each hung by itself)
          const hangs = () => list.every((n) => p.held(n))
          if (list.some((n) => p.lo[n * 3 + 1] < 0) || on.some((q) => !p.held(q)) || !hangs()) list.forEach((n, k) => p.put(n, was[k]))
        })
      if (f.gone !== undefined) this.step(f.gone, by, () => this.drop(list, true))
    }
  }
  /** These go, and what hung only on them (little), or none of it. */
  private drop(from: number[], sure = false) {
    const { p } = this
    const list = from.filter((n) => !p.gone[n])
    if (!list.length || (!sure && p.vague(list))) return
    const on = p.on(list).filter((q) => p.held(q))
    for (const n of list) p.gone[n] = 1
    const fell = on.filter((q) => !p.held(q))
    const back = () => list.forEach((n) => (p.gone[n] = 0))
    for (let k = 0; k < fell.length; k++) {
      if (fell.length > 8 || p.size(fell[k]) > 0.9) return back()
      for (const q of p.on([fell[k]])) if (!fell.includes(q) && !p.held(q)) fell.push(q)
    }
    // (what another step has put back is not taken down by this one: then all of it stays)
    if (typeof this.left !== 'number' && fell.some((q) => leftOf(this.left, this.by[q]) < this.at)) return back()
    if (!sure && on.some((q) => !fell.includes(q) && list.some((n) => p.closes(n, q)))) return back()
    // (what goes with them may hold something of which it cannot be told what holds it, as they might: an arm that takes a
    // chair's back along by the checks' word and not by ours. Asked as all of it stands)
    if (!sure && fell.length) {
      back()
      if (p.vague(fell.filter((q) => !list.includes(q)))) return
      for (const n of list) p.gone[n] = 1
    }
    for (const n of fell) p.gone[n] = 1
    p.now++
    for (const n of [...list, ...fell]) this.tris -= p.list(n).length
  }

  /** What each piece does by itself. */
  private alone(seed: number) {
    const { p, t } = this
    const d = dice(seed).of('wear')
    const built = p.parts.some(([, q]) => told.get(q.shape)?.built)
    const walls = (t.solids ?? []).filter((s) => built && Math.min(s.half[0], s.half[2]) > 0.8)
    const seats = (t.marks ?? []).filter((m) => ['sit', 'lie', 'top', 'stand', 'light', 'hang'].includes(m.kind))
    for (let n = 0; n < p.count; n++) {
      // (its dice are thrown whatever it is, so that a rule changed for one matter leaves the rest as they were)
      const [much, way, far] = [d(), d(), d()]
      const [name, q] = p.parts[p.part[n]]
      const r = GOES[q.is ?? 'none']
      if (!r || p.loose[n] || p.stands[n] || t.sway?.[name] || (built && !name.startsWith('trim'))) continue
      const long = p.size(n)
      if (long > r.long || long < 0.12 || Math.min(p.span(n, 0), p.span(n, 1), p.span(n, 2)) > r.thin + 0.25) continue
      const [x, , z] = [0, 1, 2].map((j) => (p.lo[n * 3 + j] + p.hi[n * 3 + j]) / 2)
      if (walls.some((s) => Math.abs(x - s.at[0]) < s.half[0] + 0.3 && Math.abs(z - s.at[2]) < s.half[2] + 0.3)) continue
      // (never what one sits on, or what something stands on)
      if (seats.some((m) => m.at[1] > p.lo[n * 3 + 1] - 0.03 && m.at[1] < p.hi[n * 3 + 1] + 0.12 && Math.abs(m.at[0] - x) < p.span(n, 0) / 2 + (m.room?.[0] ?? 0.2) && Math.abs(m.at[2] - z) < p.span(n, 2) / 2 + (m.room?.[1] ?? 0.2))) continue // prettier-ignore
      p.loose[n] = 1
      const go = (share: number, f: () => void) => {
        // (nothing falls in the first weeks)
        if (much < share) this.step(0.12 + (0.88 * much) / share, this.by[n], f)
      }
      const side = way < 0.5 ? -1 : 1
      go(r.leans, () => this.lean(n, r.thin, side, 0.035 + 0.07 * far))
      go(r.hangs, () => this.lean(n, r.thin, side, 0.16 + 0.34 * far))
      go(r.gone, () => this.frame(n).half[2] * 2 <= r.thin && this.drop([n]))
    }
  }
  private frames = new Map<number, ReturnType<Pieces['frame']>>()
  /** A piece's own directions, as it was made. */
  private frame(n: number) {
    let f = this.frames.get(n)
    if (!f) this.frames.set(n, (f = this.p.frame(n)))
    return f
  }
  /** One of its nails gives: it turns in its own plane about what still holds it, its loose end down. */
  private lean(n: number, thin: number, side: number, by: number) {
    const { p } = this
    if (p.gone[n]) return
    const { u, w, mid, half } = this.frame(n)
    if (half[2] * 2 > thin || half[0] < half[1] * 1.5 || p.ends(n).length) return
    const was = p.turn.get(n) ?? null
    if (p.vague([n])) return
    const on = p.on([n])
    if (!on.length || on.some((q) => p.closes(n, q))) return
    // where along it the others hold it
    const along = on.map((q) => {
      const c = [0, 1, 2].map((j) => (Math.max(p.lo[n * 3 + j], p.lo[q * 3 + j]) + Math.min(p.hi[n * 3 + j], p.hi[q * 3 + j])) / 2)
      return Math.min(half[0], Math.max(-half[0], V.set(c[0], c[1], c[2]).sub(mid).dot(u)))
    })
    const lies = Math.abs(w.y) > 0.7
    for (const s of [side, -side]) {
      const k = s < 0 ? Math.min(...along) : Math.max(...along)
      const about = mid.clone().addScaledVector(u, k).toArray()
      // (which way round lets the end that is free go down)
      const free = V.copy(u).multiplyScalar(-Math.sign(k) || 1)
      const down = Math.abs(u.y) < 0.7 ? (new Vector3().crossVectors(w, free).y > 0 ? -1 : 1) : side
      for (const part of [1, 0.55, 0.3]) {
        p.put(n, turned({ about, axis: w.toArray(), by: by * part * down * (lies ? 0.35 : 1) }))
        // (its free end goes down: one that would stand up over the thing's own top stays as it is)
        if (p.lo[n * 3 + 1] > 0.002 && p.hi[n * 3 + 1] <= this.top + 0.03 && p.held(n) && on.every((q) => p.held(q))) return
      }
    }
    p.put(n, was)
  }

  /** The thing as it is now. */
  shapes(left: Left, seed: number): Thing {
    const { p, t } = this
    const parts: Thing['parts'] = {}
    const own: Record<string, Uint8Array> = {}
    const d = dice(seed).of('own')
    const nums = Array.from({ length: p.count }, () => d())
    let neglect = mean(left)
    const put = (to: Uint8Array, v: number, num: number) => {
      to[v * 2] = byte(neglect * (0.8 + 0.4 * num))
      to[v * 2 + 1] = byte(num)
    }
    for (const [k, [name, q]] of p.parts.entries()) {
      const s = q.shape
      const l = told.get(s)
      const dead = new Set([...this.skins].filter((x) => l?.skins.includes(x)))
      const more = l ? l.comes.filter((c) => this.comes.get(k)?.has(c)) : []
      const mine = (n: number) => n >= 0 && p.part[n] === k
      let same = !dead.size && !more.length
      for (let n = 0; same && n < p.count; n++) if (mine(n) && (p.gone[n] || p.turn.has(n))) same = false
      let to = s
      if (!same) {
        to = s.clone()
        if (p.turn.size)
          for (let v = 0; v < s.count; v++) {
            const m = p.turn.get(p.of[k][v])
            if (m)
              V.fromArray(s.p, v * 3)
                .applyMatrix4(m)
                .toArray(to.p, v * 3)
          }
        const bare = new Uint8Array(s.count)
        for (const x of dead) bare.fill(1, x.from, x.to)
        const first = l ? faces(s) : null
        to.i = []
        for (let i = 0; i < s.i.length; i += 3) if (!p.gone[p.of[k][s.i[i]]] && !(first && bare[first[s.i[i]]])) to.i.push(s.i[i], s.i[i + 1], s.i[i + 2])
        if (more.length) {
          const from = to.count
          const here = new Uint8Array(l!.shape.count)
          for (const c of more) here.fill(1, c.from, c.to)
          const its = faces(l!.shape)
          const all = l!.shape.i
          to.add(l!.shape)
          to.i.length -= all.length
          for (let i = 0; i < all.length; i += 3) if (here[its[all[i]]]) to.i.push(all[i] + from, all[i + 1] + from, all[i + 2] + from)
        }
        // (a part with nothing left of it is not there)
        if (!to.i.length) continue
      }
      parts[name] = same ? q : { ...q, shape: to }
      const bytes = (own[name] = new Uint8Array(to.count * 2))
      neglect = shown(name, q.is, left)
      for (let v = 0; v < to.count; v++) put(bytes, v, nums[p.of[k][v]] ?? 0.5)
      // (what came and is told to stay clean: its corners follow the shape's own)
      for (const c of more) if (c.clean) for (let v = s.count + c.from; v < s.count + c.to; v++) bytes[v * 2] = 0
    }
    return { ...t, parts, wear: { years: t.wear?.years ?? 0, neglect: mean(left), own } }
  }
}
/** How many triangles there are up to each vertex, a face's all counted at its first. */
function sums(s: Shape) {
  const first = faces(s)
  const sum = new Int32Array(s.count + 1)
  for (let i = 0; i < s.i.length; i += 3) sum[first[s.i[i]] + 1]++
  for (let v = 0; v < s.count; v++) sum[v + 1] += sum[v]
  return sum
}
/** Of each vertex, the first one of its face (what is cut in two later stays one face: crook.ts). */
function faces(s: Shape): Int32Array {
  const up = new Int32Array(s.count).map((_, i) => i)
  const top = (a: number) => {
    while (up[a] !== a) a = up[a] = up[up[a]]
    return a
  }
  for (let i = 0; i < s.i.length; i += 3) {
    let [a, b, c] = [top(s.i[i]), top(s.i[i + 1]), top(s.i[i + 2])]
    a = Math.min(a, b, c)
    up[b] = up[c] = up[top(s.i[i])] = a
  }
  for (let v = 0; v < up.length; v++) up[v] = top(v)
  return up
}

/** A thing after these years and this neglect: the same shape with pieces that lean, hang or are gone. The same numbers, the
 *  same thing; at 0 and 0 it is the thing itself. What it is given is not changed. */
export function wear(t: Thing, years: number, left: Left, seed: number): Thing {
  // (left alike all over is one number, and is what it always was. `clear` is the ground's and what grows there: no thing
  // changes by it)
  if (typeof left !== 'number' && STEPS.every((s) => s === 'clear' || leftOf(left, s) === leftOf(left, 'wash'))) left = leftOf(left, 'wash')
  const neglect = mean(left)
  if (!years && !neglect) return t
  // (what grows, or is all of cloth or earth, has nothing that comes off)
  if (!Object.values(t.parts).some((p) => GOES[p.is ?? 'none'] || told.has(p.shape))) {
    const parts = typeof left === 'number' ? null : Object.fromEntries(Object.entries(t.parts).map(([k, p]) => [k, shown(k, p.is, left)]))
    return { ...t, wear: { years, neglect, ...(parts ? { parts } : {}) } }
  }
  const u = new Undone(t, piecesOf(t), seed)
  u.to(left)
  const out = u.shapes(left, seed)
  return { ...out, wear: { ...out.wear!, years } }
}
const byte = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255)
/** A part's `worn`, as the shader reads it (material.ts): years, neglect, what it is made of, its piece's own number. */
export function wornOf(t: Thing, part: string, count: number, is: Matter | undefined): Uint8Array {
  const out = new Uint8Array(count * 4)
  const [y, n, m] = [byte(t.wear?.years ?? 0), byte(t.wear?.parts?.[part] ?? t.wear?.neglect ?? 0), MATTERS.indexOf(is ?? 'none') + (t.wear?.inside ? INSIDE : 0)]
  const own = t.wear?.own?.[part]
  for (let k = 0; k < count; k++) {
    out[k * 4] = y
    out[k * 4 + 1] = own ? own[k * 2] : n
    out[k * 4 + 2] = m
    out[k * 4 + 3] = own ? own[k * 2 + 1] : 0
  }
  return out
}
