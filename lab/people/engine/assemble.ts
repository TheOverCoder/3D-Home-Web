import { Bone, BufferAttribute, BufferGeometry, Group, Matrix4, Skeleton, SkinnedMesh, Vector3 } from 'three'
import { BONES, PARENT, type Bone as BoneName } from '../bones'
import { bytesOf } from '../../engines/cloth/bytes'
import { material, SLEEVE, type Drawn } from '../draw'
import { hex, KIND, type Kind } from '../piece'
import { smooth, type V3 } from '../sdf'
import { EYE, FEATURES, featuresAt, LID, MOUTH, MOVES, movesAt, type Feature, type Move } from './faceFields'
import { readOver, readPart, type Over, type PartData, type PieceInfo } from './file'
import { follow, type Slot } from './kit'
import { shapeFrom, type Cloth, type Marks, type Recipe, type Teeth } from './recipe'
import { goesOver, wound, type Card } from './rules'
import { wantPrint } from '../../engines/cloth/shader'
import { PRINT_NAMES, type PrintName } from '../../engines/cloth/prints'
import { Sway } from './sway'
import { amounts, baseBody, bend, FIELDS, fieldsAt, jointsOf, type Shape } from './shape'

// A person from a recipe, in the browser: the parts are fetched once, bent to the person's shape, what is covered is left
// out, and all of it becomes one mesh with one material: one draw a person, whatever they wear. The face's movements are
// written into that same mesh, only where they reach.

const H = baseBody.b.head
const HEAD = baseBody.headAt

/** A part as it was read, and what follows from it alone: how each corner follows a shape and a face. */
export type Part = PartData & {
  card: Card
  over: Over
  fields?: Float32Array
  features?: Float32Array
  /** which of them move anything of it */
  felt?: number[]
  moves?: { at: Uint32Array; by: Float32Array }
  /** corners in the same place share a number: for the light across a seam */
  weld?: Uint32Array
  bits?: { v: number[]; c: V3 }[]
}
type Fetch = (path: string) => Promise<ArrayBuffer>

export class Store {
  parts = new Map<string, Promise<Part>>()
  constructor(
    readonly cards: Card[],
    readonly get: Fetch,
  ) {}
  card(id: string): Card {
    const c = this.cards.find((q) => q.id === id)
    if (!c) throw new Error(`no part ${id}`)
    return c
  }
  /** A garment made just now (making.ts): it is worn as any other is. */
  add(card: Card, part: ArrayBuffer, over: Over = {}) {
    this.drop(card.id)
    this.cards.push(card)
    this.parts.set(card.id, Promise.resolve({ ...readPart(part), card, over }))
  }
  /** What a part of the catalogue does to one that was made just now. */
  async covers(id: string, on: Over) {
    Object.assign((await this.part(id)).over, on)
  }
  drop(id: string) {
    const k = this.cards.findIndex((c) => c.id === id)
    if (k >= 0) this.cards.splice(k, 1)
    this.parts.delete(id)
  }
  part(id: string): Promise<Part> {
    let p = this.parts.get(id)
    if (!p) {
      const card = this.card(id)
      const covers = this.cards.some((c) => c !== card && goesOver(card, c))
      p = Promise.all([this.get(`${id}.bin`), covers ? this.get(`${id}.over.bin`) : null]).then(([a, b]) => ({ ...readPart(a), card, over: b ? readOver(b) : {} }))
      p.catch(() => this.parts.delete(id))
      this.parts.set(id, p)
    }
    return p
  }
}

const K = FIELDS.length * 3
const KF = FEATURES.length * 3
function weldOf(p: Float32Array): Uint32Array {
  const seen = new Map<string, number>()
  const out = new Uint32Array(p.length / 3)
  for (let k = 0; k < out.length; k++) {
    const key = `${Math.round(p[k * 3] * 2e4)},${Math.round(p[k * 3 + 1] * 2e4)},${Math.round(p[k * 3 + 2] * 2e4)}`
    const at = seen.get(key)
    if (at === undefined) seen.set(key, (out[k] = k))
    else out[k] = at
  }
  return out
}
const pieceOf = (q: PartData, v: number): PieceInfo => q.info.pieces.find((w) => v >= w.v0 && v < w.v1)!
/** Works out how a part's corners follow (once; it stays with the part). */
function learn(q: Part) {
  if (q.fields) return
  const n = q.info.count
  q.weld = weldOf(q.p)
  q.fields = new Float32Array(n * K)
  const isHead = q.info.pieces.some((w) => w.way.of)
  if (isHead) q.features = new Float32Array(n * KF)
  const beard = q.card.slot === 'beard'
  q.bits = []
  for (const w of q.info.pieces) {
    const how = follow(w.way)
    for (let v = w.v0; v < w.v1; v++) fieldsAt(q.p[v * 3], q.p[v * 3 + 1], q.p[v * 3 + 2], how, q.fields, v * K)
    if (w.way.of && q.features)
      for (let v = w.v0; v < w.v1; v++) featuresAt((q.p[v * 3] - HEAD[0]) / H, (q.p[v * 3 + 1] - HEAD[1]) / H, (q.p[v * 3 + 2] - HEAD[2]) / H, beard ? 'beard' : w.way.of, q.features, v * KF)
    if (w.way.whole) {
      // things that move whole: found by what their triangles join
      const up = new Map<number, number>()
      const root = (a: number): number => {
        let r = a
        while (up.get(r)! !== r) r = up.get(r)!
        up.set(a, r)
        return r
      }
      for (let v = w.v0; v < w.v1; v++) up.set(q.weld[v], q.weld[v])
      for (let k = 0; k < q.i.length; k += 3)
        if (q.i[k] >= w.v0 && q.i[k] < w.v1) {
          const a = root(q.weld[q.i[k]])
          up.set(root(q.weld[q.i[k + 1]]), a)
          up.set(root(q.weld[q.i[k + 2]]), a)
        }
      const all = new Map<number, number[]>()
      for (let v = w.v0; v < w.v1; v++) {
        const r = root(q.weld[v])
        const l = all.get(r)
        if (l) l.push(v)
        else all.set(r, [v])
      }
      for (const v of all.values()) {
        const c: V3 = [0, 0, 0]
        for (const k of v) for (let a = 0; a < 3; a++) c[a] += q.p[k * 3 + a] / v.length
        q.bits.push({ v, c })
      }
    }
  }
}
/** Which corners a movement of the face reaches, and by how much (MOVES × 3 a corner). */
function learnMoves(q: Part) {
  if (q.moves) return
  const at: number[] = []
  const by: number[] = []
  const one = new Float32Array(MOVES.length * 3)
  for (const w of q.info.pieces) {
    if (w.way.of !== 'skin' && w.way.of !== 'lash' && w.way.of !== 'brow' && w.way.of !== 'teeth') continue
    for (let v = w.v0; v < w.v1; v++) {
      const z = (q.p[v * 3 + 2] - HEAD[2]) / H
      if (z < 0) continue
      movesAt((q.p[v * 3] - HEAD[0]) / H, (q.p[v * 3 + 1] - HEAD[1]) / H, z, w.way.of, one)
      if (!one.some((d) => Math.abs(d) > 2e-5)) continue
      at.push(v)
      by.push(...one)
    }
  }
  q.moves = { at: Uint32Array.from(at), by: Float32Array.from(by) }
}
/** The triangles' own normals, gathered at each corner. */
function normalsOf(p: Float32Array, i: ArrayLike<number>, weld: Uint32Array, out: Float32Array) {
  out.fill(0)
  for (let k = 0; k < i.length; k += 3) {
    const [a, b, c] = [i[k] * 3, i[k + 1] * 3, i[k + 2] * 3]
    const [ux, uy, uz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]]
    const [vx, vy, vz] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    for (const v of [i[k], i[k + 1], i[k + 2]]) {
      const w = weld[v] * 3
      out[w] += x
      out[w + 1] += y
      out[w + 2] += z
    }
  }
  for (let v = 0; v < weld.length; v++) {
    const w = weld[v] * 3
    if (w === v * 3) {
      const l = Math.hypot(out[w], out[w + 1], out[w + 2]) || 1
      out[w] /= l
      out[w + 1] /= l
      out[w + 2] /= l
    }
  }
  for (let v = 0; v < weld.length; v++) {
    const w = weld[v] * 3
    if (w !== v * 3) {
      out[v * 3] = out[w]
      out[v * 3 + 1] = out[w + 1]
      out[v * 3 + 2] = out[w + 2]
    }
  }
}

const reaches = (g: Float32Array, i: number) => {
  for (let k = i * 3; k < g.length; k += KF) if (g[k] || g[k + 1] || g[k + 2]) return true
  return false
}
const place = new Float32Array(K * 4)
/** A part in a person's shape: its corners' places and normals. */
function shaped(q: Part, r: Recipe, shape: Shape, press: Press | null, hidden: Uint8Array, thick = 0, hood = false): { p: Float32Array; n: Float32Array } {
  learn(q)
  const k = amounts(shape)
  const n = q.info.count
  const p = new Float32Array(n * 3)
  bend(q.p, q.fields!, k, p)
  const hs = H * (1 + k[0])
  if (q.features) {
    const g = q.features
    // (only the features that reach this part at all)
    for (const i of (q.felt ??= FEATURES.map((_f, j) => j).filter((j) => reaches(g, j)))) {
      const v = (r.face[FEATURES[i]] ?? 0) * hs
      if (v)
        for (let c = 0, j = i * 3; c < n * 3; c += 3, j += KF) {
          p[c] += g[j] * v
          p[c + 1] += g[j + 1] * v
          p[c + 2] += g[j + 2] * v
        }
    }
  }
  // what is worn over all gives a little more room to a belly and hips than what is under it
  const room = q.card.slot === 'over' ? Math.min(0.026, 0.02 * shape.belly + 0.05 * Math.max(0, shape.hip - 1) + 0.03 * Math.max(0, shape.waist - 1)) : 0
  const given = (x: number, y: number, z: number) => {
    const w = room * smooth(1.22, 1.04, y)
    const l = Math.hypot(x, z) || 1
    return [(x / l) * w * 0.6, (z / l) * w]
  }
  if (room)
    for (let c = 0; c < n; c++) {
      if (q.bi[c * 4] >= 5 && q.bi[c * 4] <= 12) continue
      const [dx, dz] = given(q.p[c * 3], q.p[c * 3 + 1], q.p[c * 3 + 2])
      p[c * 3] += dx
      p[c * 3 + 2] += dz
    }
  // (a strap goes over a jacket as over a shirt: as much further out as the jacket is thick)
  if (thick && q.card.slot === 'neck')
    // (a scarf over a coat: further out all round the neck)
    for (let c = 0; c < n; c++) {
      const [x, z] = [q.p[c * 3], q.p[c * 3 + 2] + 0.014]
      const l = Math.hypot(x, z) || 1
      p[c * 3] += (x / l) * thick
      p[c * 3 + 2] += (z / l) * thick
    }
  else if (thick)
    for (const w of q.info.pieces) {
      const straps = w.name === 'strap' || w.name === 'straps'
      const behind = q.card.id === 'backpack'
      for (let c = w.v0; c < w.v1; c++) {
        if (straps) for (let a = 0; a < 3; a++) p[c * 3 + a] += q.n[c * 3 + a] * thick
        else if (behind) p[c * 3 + 2] -= thick
        else p[c * 3] += thick
      }
    }
  if (q.card.slot === 'hair' && r.comb) combed(p, r.comb, hs, k)
  if (press && q.card.slot === 'hair') pressed(p, press, hs, k)
  if (hood && q.card.slot === 'hair')
    // (long hair falls outside a hood that lies on the back: further out behind it, and round its roll at the sides)
    for (let c = 0; c < n; c++) {
      const [x, y, z] = [q.p[c * 3], q.p[c * 3 + 1], q.p[c * 3 + 2]]
      if (y > 1.58 || z > 0.07) continue
      const low = smooth(1.575, 1.475, y)
      const behind = smooth(-0.02, -0.085, z) * low
      p[c * 3 + 2] -= 0.056 * behind * smooth(0.17, 0.1, Math.abs(x))
      p[c * 3] += Math.sign(x) * 0.026 * smooth(0.03, 0.08, Math.abs(x)) * low * smooth(0.07, 0.02, z)
    }
  // (a corner that is covered but holds a triangle that is not: it goes in under what covers it, so no edge is torn)
  // (a collar's leaves stand out from the cloth: they go in further)
  const under = (name: string) => (q.card.slot === 'bottom' ? 0.016 : name === 'collar' ? 0.02 : 0.009)
  if (!q.info.pieces.some((w) => w.way.whole))
    for (const w of q.info.pieces) {
      const by = under(w.name)
      for (let c = w.v0; c < w.v1; c++) if (!hidden[c]) for (let a = 0; a < 3; a++) p[c * 3 + a] -= q.n[c * 3 + a] * by
    }
  const old = new Float32Array(n * 3)
  const now = new Float32Array(n * 3)
  normalsOf(q.p, q.i, q.weld!, old)
  normalsOf(p, q.i, q.weld!, now)
  const out = new Float32Array(n * 3)
  for (let c = 0; c < n * 3; c += 3) {
    const [x, y, z] = [q.n[c] + now[c] - old[c], q.n[c + 1] + now[c + 1] - old[c + 1], q.n[c + 2] + now[c + 2] - old[c + 2]]
    const l = Math.hypot(x, y, z) || 1
    out[c] = x / l
    out[c + 1] = y / l
    out[c + 2] = z / l
  }
  for (const b of q.bits!) {
    // whole things: where their middle goes, turned as the cloth under them turns
    const how = follow(pieceOf(q, b.v[0]).way)
    const e = 0.004
    const spots = [b.c, [b.c[0] + e, b.c[1], b.c[2]], [b.c[0], b.c[1] + e, b.c[2]]] as V3[]
    const to = spots.map((s, j) => {
      fieldsAt(s[0], s[1], s[2], how, place, j * K)
      const t = [...s] as V3
      for (let f = 0; f < k.length; f++) if (k[f]) for (let a = 0; a < 3; a++) t[a] += place[j * K + f * 3 + a] * k[f]
      if (room && !(q.bi[b.v[0] * 4] >= 5 && q.bi[b.v[0] * 4] <= 12)) {
        const [dx, dz] = given(s[0], s[1], s[2])
        t[0] += dx
        t[2] += dz
      }
      return t
    })
    const X = new Vector3(...to[1]).sub(new Vector3(...to[0])).normalize()
    const Y = new Vector3(...to[2]).sub(new Vector3(...to[0]))
    Y.addScaledVector(X, -Y.dot(X)).normalize()
    const Z = new Vector3().crossVectors(X, Y)
    for (const v of b.v) {
      const d = [q.p[v * 3] - b.c[0], q.p[v * 3 + 1] - b.c[1], q.p[v * 3 + 2] - b.c[2]]
      const m = [q.n[v * 3], q.n[v * 3 + 1], q.n[v * 3 + 2]]
      for (const [a, key] of (['x', 'y', 'z'] as const).entries()) {
        p[v * 3 + a] = to[0][a] + X[key] * d[0] + Y[key] * d[1] + Z[key] * d[2]
        out[v * 3 + a] = X[key] * m[0] + Y[key] * m[1] + Z[key] * m[2]
      }
    }
  }
  return { p, n: out }
}
/** Hair goes in under a hat: over the hat's edge it is no wider than the hat. In the head's space. */
type Press = { y: number; fw: number; side: number; w: number; d: number; z: number }
export const PRESS: Record<string, Press> = {
  'felt-hat': { y: 0.062, fw: 0, side: 0, w: 0.088, d: 0.106, z: -0.012 },
  'straw-hat': { y: 0.062, fw: 0, side: 0, w: 0.088, d: 0.106, z: -0.012 },
  cap: { y: 0.052, fw: -0.05, side: 0, w: 0.092, d: 0.107, z: -0.012 },
  beanie: { y: 0.036, fw: 0.13, side: 0, w: 0.093, d: 0.108, z: -0.012 },
  beret: { y: 0.082, fw: -0.12, side: -0.2, w: 0.09, d: 0.105, z: -0.018 },
}
/** Where the head's middle has gone in a shape (it grows from the chin). */
function headIn(k: Float32Array): V3 {
  const one = new Float32Array(K)
  fieldsAt(HEAD[0], HEAD[1], HEAD[2], { head: true }, one)
  const c: V3 = [HEAD[0], HEAD[1], HEAD[2]]
  for (let f = 0; f < k.length; f++) for (let a = 0; a < 3; a++) c[a] += one[f * 3 + a] * k[f]
  return c
}
/** Hair longer or shorter than it was made (what hangs under the ears), and fuller or flatter (how far it is off the skull). */
function combed(p: Float32Array, o: { long?: number; full?: number }, hs: number, k: Float32Array) {
  const [long, full] = [o.long ?? 0, o.full ?? 0]
  if (!long && !full) return
  const c = headIn(k)
  const by = long * (long > 0 ? 0.32 : 0.45)
  for (let v = 0; v < p.length; v += 3) {
    let [x, y, z] = [(p[v] - c[0]) / hs, (p[v + 1] - c[1]) / hs, (p[v + 2] - c[2]) / hs]
    if (full) {
      // (from the skull out; hair far down on the shoulders lies as it lies)
      const [dy, dz] = [y - 0.03, z + 0.012]
      const l = Math.hypot(x / 0.079, dy / 0.087, dz / 0.095)
      const out = Math.max(0, l - 1.04) * full * (full > 0 ? 0.42 : 0.34) * smooth(-0.16, -0.05, y)
      const s = 1 + out / l
      x *= s
      y = 0.03 + dy * s
      z = -0.012 + dz * s
    }
    const under = -0.03 - y
    if (under > 0) y -= under * by * smooth(0, 0.05, under)
    p[v] = c[0] + x * hs
    p[v + 1] = c[1] + y * hs
    p[v + 2] = c[2] + z * hs
  }
}
function pressed(p: Float32Array, o: Press, hs: number, k: Float32Array) {
  const c = headIn(k)
  for (let v = 0; v < p.length; v += 3) {
    const [x, y, z] = [(p[v] - c[0]) / hs, (p[v + 1] - c[1]) / hs, (p[v + 2] - c[2]) / hs]
    const up = y - (o.y + o.fw * z + o.side * x)
    const w = smooth(-0.03, 0.002, up)
    if (w <= 0) continue
    const rho = Math.hypot(x / o.w, (z - o.z) / o.d)
    if (rho <= 1) continue
    const s = 1 + (1 / rho - 1) * w
    p[v] = c[0] + x * s * hs
    p[v + 2] = c[2] + (o.z + (z - o.z) * s) * hs
  }
}

export type Person = Drawn & {
  recipe: Recipe
  face: Face
  tris: number
  corners: number
  /** how far out the arms must hang to clear what is worn (radians): a pose adds it */
  clear: number
  /** how far they are into sitting (0 to 1): a skirt or a coat's tail comes to lie along the thighs */
  seat: (k: number) => void
  /** what hangs swings: `sway.step(person.mesh.skeleton, seconds)` after each pose */
  sway: Sway
}
const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
const ORDER: Slot[] = [
  'head',
  'eyes',
  'brows',
  'lashes',
  'beard',
  'hair',
  'hat',
  'glasses',
  'ears',
  'pierce',
  'body',
  'nails',
  'socks',
  'top',
  'bottom',
  'shoes',
  'neck',
  'over',
  'hands',
  'wrist',
  'jewel',
  'back',
]

/** The ids a recipe draws. */
export function idsOf(r: Recipe): { slot: Slot; id: string; colors: (string | null)[]; kind?: string; cloth?: Cloth }[] {
  const out: ReturnType<typeof idsOf> = []
  for (const slot of ORDER) {
    const w = r.parts[slot]
    if (w) out.push({ slot, id: w.id, colors: w.colors ?? [], kind: w.kind, cloth: w.cloth })
  }
  return out
}
/** A skin as it is seen: a tan makes a light one golden, and a dark one hardly darker. */
function tanned(r: Recipe): V3 {
  const c = hex(r.skin.base)
  const k = (r.skin.tan ?? 0) * smooth(0.06, 0.5, c[1])
  return [c[0] * (1 - 0.3 * k), c[1] * (1 - 0.52 * k), c[2] * (1 - 0.66 * k)]
}
function paletteOf(slot: Slot, card: Card, r: Recipe, colors: (string | null)[]): V3[] {
  const c = (k: number) => hex(colors[k] ?? card.colors[k] ?? card.colors[0] ?? '#808080')
  if (slot === 'head' || slot === 'body' || card.tags?.includes('shirtless')) {
    const base = tanned(r)
    const lips = hex(r.skin.lips)
    const blush = hex(r.skin.blush)
    const mixIn = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
    return [base, mixIn(base, lips, 0.35 + 0.65 * r.skin.paint), mixIn(base, blush, 0.75 * r.skin.red)]
  }
  if (slot === 'eyes') return [hex(r.eye), c(1), c(2)]
  if (slot === 'hair' || slot === 'beard') {
    const base = hex(colors[0] ?? r.hair)
    const tips = r.tips && slot === 'hair' ? hex(r.tips) : (base.map((v) => Math.min(1, v * 1.35 + 0.004)) as V3)
    return [base, tips, c(2)]
  }
  if (slot === 'brows') {
    // (a little nearer to the skin than the hair is)
    const [a, b] = [hex(colors[0] ?? r.hair), hex(r.skin.base)]
    return [a.map((v, k) => v * 0.72 * 0.82 + b[k] * 0.18) as V3, c(1), c(2)]
  }
  return [c(0), c(1), c(2)]
}

const at127 = (v: number) => byte(128 + v * 1270)
/** two numbers of 0 to 1 in one byte */
const two = (a = 0, b = 0) => Math.round(Math.max(0, Math.min(1, a)) * 15) * 16 + Math.round(Math.max(0, Math.min(1, b)) * 15)
type Bytes = [number[], number[], number[]]
/** What is on a face, as the shader takes it (draw.ts): freckles, the spot, pimples and the eyes' line; the lids' colour, how
 *  much of it and the moles; the scar, and the patches with the number their places come from. */
function marksOf(m: Marks): Bytes {
  const s = m.scar
  const turn = s ? Math.round((((s.turn % Math.PI) + Math.PI) % Math.PI) * (32 / Math.PI)) % 32 : 0
  const patch = m.vitiligo ? 1 + Math.round(Math.min(1, m.vitiligo) * 6) : m.birthmark ? 7 + Math.max(1, Math.min(8, Math.round(m.birthmark))) : 0
  return [
    [byte((m.freckles ?? 0) * 255), m.spot ? at127(m.spot[0]) : 0, m.spot ? at127(m.spot[1]) : 0, two(m.pimples, m.liner)],
    [...hex(m.lids?.color ?? '#000000').map((v) => byte(Math.sqrt(v) * 255)), two(m.lids?.much, m.moles)],
    [s ? at127(s.at[0]) : 0, s ? at127(s.at[1]) : 0, s ? turn * 8 + Math.max(1, Math.min(7, Math.round(s.long / 0.005))) : 0, patch * 16 + ((m.seed ?? 0) & 15)],
  ]
}
/** The body's own: the drawings on the left arm, the right one and the chest; the hair's colour and how much; patches, the
 *  shoulders' freckles, how sharp a bare trunk's muscles are (0: not a bare one) and the number. */
function skinOf(r: Recipe, bare: boolean): Bytes {
  const m = r.skin
  const ink = (n?: string) => {
    if (n === 'sleeve') return 200
    const k = n ? PRINT_NAMES.indexOf(n as PrintName) : -1
    if (k >= 0) wantPrint(n as PrintName)
    return k + 1
  }
  if (m.ink?.left === 'sleeve' || m.ink?.right === 'sleeve') for (const n of SLEEVE) wantPrint(n)
  const { cut } = shapeFrom(r.shape)
  return [
    [ink(m.ink?.left), ink(m.ink?.right), bare ? ink(m.ink?.chest) : 0, 0],
    [...hex(r.hair).map((v) => byte(Math.sqrt(v) * 255)), byte((m.fur ?? 0) * 255)],
    [byte((m.vitiligo ?? 0) * 255), byte((m.freckles ?? 0) * 255), bare ? 1 + byte(Math.max(0, cut) * 200) : 0, (m.seed ?? 0) & 15],
  ]
}
/** Teeth as the shader takes them (250: this is what they are). */
const teethOf = (t: Teeth = {}): Bytes => [
  [byte((t.gap ?? 0) * 255), { braces: 1, gold: 2, missing: 3 }[t.with!] ?? 0, 250, byte((t.white ?? 0.35) * 255)],
  [0, 0, 0, 0],
  [0, 0, 0, 0],
]

/** Makes the person a recipe tells of. */
export async function assemble(store: Store, r: Recipe): Promise<Person> {
  const list = idsOf(r)
  const parts = await Promise.all(list.map((q) => store.part(q.id)))
  const shape = shapeFrom(r.shape)
  const hat = r.parts.hat ? (store.card(r.parts.hat.id).press ?? PRESS[r.parts.hat.id]) : null
  // ── how many corners and triangles there will be: what is covered is left out ──
  const keep = parts.map((q) => {
    const n = q.info.count
    const light = new Uint8Array(n).fill(15)
    for (const o of parts) {
      if (o === q || !goesOver(o.card, q.card)) continue
      const v = o.over[q.info.id]
      if (v) for (let k = 0; k < n; k++) light[k] = v[k] && light[k] ? Math.max(1, Math.round((light[k] * v[k]) / 15)) : 0
    }
    const to = new Int32Array(n).fill(-1)
    const tri: number[] = []
    let count = 0
    for (let k = 0; k < q.i.length; k += 3) {
      const [a, b, c] = [q.i[k], q.i[k + 1], q.i[k + 2]]
      if (!light[a] && !light[b] && !light[c]) continue
      for (const v of [a, b, c]) {
        if (to[v] < 0) to[v] = count++
        tri.push(to[v])
      }
    }
    return { light, to, tri, count }
  })
  const total = keep.reduce((s, q) => s + q.count, 0)
  const P = new Float32Array(total * 3)
  const N = new Float32Array(total * 3)
  const A = new Uint8Array(total * 4)
  const B = new Uint8Array(total * 4)
  const U = new Int16Array(total * 3)
  const S = new Int16Array(total * 4)
  const T = new Uint8Array(total * 4)
  const C = new Uint8Array(total * 4)
  const E = new Uint8Array(total * 4)
  const BI = new Uint8Array(total * 4)
  const BW = new Uint8Array(total * 4)
  const I = new (total > 65535 ? Uint32Array : Uint16Array)(keep.reduce((s, q) => s + q.tri.length, 0))
  const face = new Face(r)
  /** how much further out than over a shirt a strap, a scarf lies */
  const cards = parts.map((q) => q.card)
  const over = cards.some((c) => c.slot === 'over')
  const hooded = cards.some((c) => c.tags?.includes('hood') && c.slot !== 'hat')
  const bulk = cards.find((c) => c.slot === 'top')?.bulk ?? 1
  const off = (c: Card) => (c.slot === 'back' ? (over ? 0.016 : 0) : wound(c) ? (bulk - 1) * 0.004 + (over && !c.tuck ? 0.014 : 0) : 0)
  let [v0, i0] = [0, 0]
  const joints = jointsOf(shape)
  // (where the hands hang: from the wrist's height down to the finger tips')
  const arm = Math.hypot(joints.wristL[0] - joints.armL[0], joints.wristL[1] - joints.armL[1])
  const [yHi, yLo] = [joints.armL[1] - arm * 0.9, joints.armL[1] - arm - 0.17]
  let widest = 0
  const hung: number[] = []
  const hungAt: number[] = []
  const legs: number[] = []
  const locks: number[] = []
  for (const [j, q] of parts.entries()) {
    const { light, to, tri, count } = keep[j]
    const { p, n } = shaped(q, r, shape, hat ?? null, light, off(q.card), hooded)
    if (q.card.slot === 'bottom' || q.card.slot === 'top' || q.card.slot === 'over')
      for (let v = 0; v < to.length; v++)
        if (to[v] >= 0 && q.bi[v * 4] < 5 && p[v * 3 + 1] < yHi && p[v * 3 + 1] > yLo) widest = Math.max(widest, Math.abs(p[v * 3]))
        else if (to[v] >= 0 && q.bi[v * 4] > 12 && p[v * 3 + 1] < yHi && p[v * 3 + 1] > yLo) widest = Math.max(widest, Math.abs(p[v * 3]))
    const pal = paletteOf(list[j].slot, q.card, r, list[j].colors)
    const kind = list[j].kind && q.card.cloth ? KIND[list[j].kind as Kind] : -1
    const skin = q.card.slot === 'head'
    // (a body's skin is told where on it each place is too: metres, on the middle body)
    const bare = !!q.card.tags?.includes('shirtless')
    const flesh = bare || q.card.slot === 'body'
    const sewn = skin || flesh ? null : bytesOf(q.card.slot === 'nails' ? { shine: 1 } : list[j].cloth)
    const cloth = sewn ? [sewn.aT, sewn.aC, sewn.aE] : skin ? marksOf(r.skin) : skinOf(r, bare)
    const bite = teethOf(r.teeth)
    const { tired = 0, contour = 0 } = skin ? r.skin : {}
    const white = q.card.slot === 'hair' ? (r.streak ?? 0) : 0
    const other = q.card.slot === 'eyes' && r.eye2 ? hex(r.eye2) : null
    const print = sewn && q.card.cloth ? sewn.add : 0
    const base = q.info.pieces.length ? q.kind[q.info.pieces[0].v0] : 0
    const stub = q.card.slot === 'head' ? (r.skin.stubble ?? 0) : 0
    const hairC = hex(r.hair)
    // (white stubble on a dark skin is a few points of light, no mask)
    const pale = Math.max(0, hairC[1] - hex(r.skin.base)[1])
    const teeth = q.info.pieces.find((w) => w.way.of === 'teeth')
    for (let v = 0; v < to.length; v++) {
      const t = to[v]
      if (t < 0) continue
      const o = v0 + t
      let grow = 0
      if (stub) {
        const [x, y, z] = [(q.p[v * 3] - HEAD[0]) / H, (q.p[v * 3 + 1] - HEAD[1]) / H, (q.p[v * 3 + 2] - HEAD[2]) / H]
        const ax = Math.abs(x)
        const low = smooth(-0.022 - 0.35 * Math.max(0, ax - 0.03), -0.045, y) * smooth(-0.012, 0.012, z) * smooth(-0.135, -0.105, y)
        const lip = Math.exp(-((x / 0.026) ** 2) - ((y + 0.047) / 0.0055) ** 2) * smooth(0.05, 0.07, z)
        grow = (stub * 0.42 * Math.max(low, lip)) / (1 + 9 * pale)
      }
      const isTooth = !!teeth && v >= teeth.v0 && v < teeth.v1
      // ── paint and shade that a face's corners are near enough to each other for ──
      let [shade, light1] = [0, 0]
      if (skin && (tired || contour) && !isTooth) {
        const [x, y, z] = [(q.p[v * 3] - HEAD[0]) / H, (q.p[v * 3 + 1] - HEAD[1]) / H, (q.p[v * 3 + 2] - HEAD[2]) / H]
        const ax = Math.abs(x)
        const spot = (cx: number, cy: number, w: number, h: number) => (z > 0 ? Math.exp(-(((ax - cx) / w) ** 2) - ((y - cy) / h) ** 2) : 0)
        shade = 0.5 * tired * spot(0.0295, -0.0195, 0.0165, 0.0068) + contour * (0.26 * spot(0.05, -0.047, 0.02, 0.0085) + 0.16 * spot(0.03, -0.09, 0.028, 0.009))
        light1 = contour * 0.3 * Math.max(spot(0.043, -0.021, 0.0165, 0.0075), spot(0, -0.012, 0.0042, 0.02))
      }
      let pale1 = 0
      if (white) {
        const [x, y, z] = [(q.p[v * 3] - HEAD[0]) / H, (q.p[v * 3 + 1] - HEAD[1]) / H, (q.p[v * 3 + 2] - HEAD[2]) / H]
        pale1 = white * smooth(0.013, 0.006, Math.abs(x - 0.021 - 0.12 * Math.max(0, 0.05 - y))) * smooth(-0.02, 0.02, z) * smooth(-0.03, 0.0, y)
      }
      for (let a = 0; a < 3; a++) {
        P[o * 3 + a] = p[v * 3 + a]
        N[o * 3 + a] = n[v * 3 + a]
        let c1 = (q.c[v * 3] * pal[0][a] + q.c[v * 3 + 1] * pal[1][a] + q.c[v * 3 + 2] * pal[2][a]) / 255
        let c2 = (q.c2[v * 3] * pal[0][a] + q.c2[v * 3 + 1] * pal[1][a] + q.c2[v * 3 + 2] * pal[2][a]) / 255
        if (isTooth) c1 = [0.8, 0.77, 0.7][a]
        if (other && q.p[v * 3] < 0) c1 = other[a]
        if (grow) c1 += (hairC[a] * 0.8 - c1) * grow
        if (shade) c1 *= 1 - shade * [0.75, 1.05, 0.95][a]
        if (light1) c1 += (Math.min(1, c1 * 1.25 + 0.04) - c1) * light1
        if (pale1) {
          c1 += ([0.78, 0.74, 0.66][a] - c1) * pale1
          c2 += ([0.82, 0.78, 0.7][a] - c2) * pale1
        }
        A[o * 4 + a] = byte(Math.sqrt(c1) * 255)
        B[o * 4 + a] = byte(Math.sqrt(c2) * 255)
      }
      A[o * 4 + 3] = byte((q.ao[v] * (light[v] || 4)) / 15)
      B[o * 4 + 3] = q.m[v]
      U[o * 3] = q.uv[v * 2]
      U[o * 3 + 1] = q.uv[v * 2 + 1]
      // (another pattern: only on the part's own cloth, not on its leather or its buttons)
      U[o * 3 + 2] = q.kind[v] === base ? (kind >= 0 ? kind : q.kind[v]) + print : q.kind[v]
      for (let a = 0; a < 4; a++) {
        // (a face: where on it this is, for its freckles)
        S[o * 4 + a] = skin ? (a === 3 ? 16000 : Math.round(((q.p[v * 3 + a] - HEAD[a]) / H) * 16000)) : flesh ? Math.round((a === 3 ? 1.5 : q.p[v * 3 + a]) * 16000) : q.seam[v * 4 + a]
        T[o * 4 + a] = isTooth ? bite[0][a] : cloth[0][a]
        C[o * 4 + a] = cloth[1][a]
        E[o * 4 + a] = cloth[2][a]
        BI[o * 4 + a] = q.bi[v * 4 + a]
        BW[o * 4 + a] = q.bw[v * 4 + a]
      }
    }
    if (q.card.slot === 'body' || q.card.slot === 'bottom')
      for (const w of q.info.pieces)
        if (!w.way.hang) for (let v = w.v0; v < w.v1; v++) if (q.p[v * 3 + 1] < 0.95 && (q.bi[v * 4] < 5 || q.bi[v * 4] > 12)) legs.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2])
    for (const w of q.info.pieces)
      if (w.way.hang)
        for (let v = w.v0; v < w.v1; v++)
          if (to[v] >= 0 && q.p[v * 3 + 1] < 1.02) {
            hung.push(v0 + to[v])
            hungAt.push(q.p[v * 3], q.p[v * 3 + 1], q.p[v * 3 + 2])
          }
    if (q.card.slot === 'hair') for (const t of to) if (t >= 0) locks.push(v0 + t)
    for (let k = 0; k < tri.length; k++) I[i0 + k] = tri[k] + v0
    if (q.card.slot === 'head' || q.card.slot === 'lashes' || q.card.slot === 'brows' || q.card.slot === 'beard' || q.card.slot === 'pierce') {
      learnMoves(q)
      face.add(q, to, v0, (1 + amounts(shape)[0]) * H)
    }
    if (q.card.slot === 'eyes') face.eyes = { from: v0, uv: U.slice(v0 * 3, (v0 + count) * 3) }
    v0 += count
    i0 += tri.length
  }
  // ── what swings ──
  const sway = new Sway(new Uint8Array(total * 4))
  const hs = H * (1 + amounts(shape)[0])
  const hc = headIn(amounts(shape))
  sway.add('hair', locks, P, BI, BW, [hc[0], hc[1], hc[2] - 0.02 * hs], (x, y, z) => {
    const [a, b, c] = [(x - hc[0]) / hs, (y - hc[1]) / hs, (z - hc[2]) / hs]
    return Math.max(smooth(-0.07, -0.11, b), smooth(1.25, 1.5, Math.hypot(a / 0.105, b / 0.15, c / 0.115)))
  })
  sway.add('cloth', hung, P, BI, BW, [0, 0, joints.hips[2]], (_x, y) => smooth(joints.hips[1] + 0.02, joints.hips[1] - 0.1, y))
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(P, 3))
  g.setAttribute('normal', new BufferAttribute(N, 3))
  g.setAttribute('aA', new BufferAttribute(A, 4, true))
  g.setAttribute('aB', new BufferAttribute(B, 4, true))
  g.setAttribute('aUv', new BufferAttribute(U, 3))
  g.setAttribute('aS', new BufferAttribute(S, 4))
  g.setAttribute('aT', new BufferAttribute(T, 4))
  g.setAttribute('aC', new BufferAttribute(C, 4, true))
  g.setAttribute('aE', new BufferAttribute(E, 4, true))
  g.setAttribute('aW', new BufferAttribute(sway.share, 4))
  g.setAttribute('skinIndex', new BufferAttribute(BI, 4))
  g.setAttribute('skinWeight', new BufferAttribute(BW, 4, true))
  g.setIndex(new BufferAttribute(I, 1))
  // ── the skeleton in the same shape ──
  const bones = {} as Record<BoneName, Bone>
  for (const b of BONES) {
    const bone = new Bone()
    bone.name = b
    bones[b] = bone
    const at = new Vector3(...joints[b])
    const up = PARENT[b]
    if (up) {
      at.sub(new Vector3(...joints[up]))
      bones[up].add(bone)
    }
    bone.position.copy(at)
  }
  const mesh = new SkinnedMesh(g, material())
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = true
  mesh.add(bones.hips)
  mesh.updateMatrixWorld(true)
  const own = BONES.map((b) => bones[b])
  mesh.bind(new Skeleton([...own, ...sway.bonesNow()], [...own.map((b) => b.matrixWorld.clone().invert()), ...sway.bones.map(() => new Matrix4())]), new Matrix4())
  const root = new Group()
  root.add(mesh)
  mesh.scale.setScalar(shape.tall)
  face.start(g)
  const info = {
    name: r.name ?? '',
    count: total,
    tris: I.length / 3,
    parts: {},
    tall: shape.tall,
    joints,
    lo: [0, 0, 0] as V3,
    size: [1, 1, 1] as V3,
    headAt: HEAD,
    head: H * (1 + amounts(shape)[0]),
  }
  const clear = Math.max(0, Math.asin(Math.min(0.9, (widest + 0.034 - joints.armL[0]) / (arm + 0.06))))
  return { root, mesh, bones, info, recipe: r, face, tris: I.length / 3, corners: total, clear, seat: seatOf(g, hung, hungAt, legs), sway }
}
/** What hangs is moved by the hips behind and the legs in front; seated, by the thighs and the shins all round, and it
 *  settles on the legs that are really under it (`legs`: every corner of them, x y z). */
function seatOf(g: BufferGeometry, at: number[], p: number[], legs: number[]): (k: number) => void {
  if (!at.length) return () => {}
  const [bi, bw, pos] = ['skinIndex', 'skinWeight', 'position'].map((n) => g.getAttribute(n) as BufferAttribute)
  const [I, W, P] = [bi.array as Uint8Array, bw.array as Uint8Array, pos.array as Float32Array]
  const up = at.map((v) => [0, 1, 2, 3].map((a): [number, number] => [I[v * 4 + a], W[v * 4 + a] / 255]))
  const from = at.flatMap((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]])
  let down: [number, number][][] | null = null
  let lain: Float32Array | null = null
  let now = 0
  return (to) => {
    const k = Math.round(Math.max(0, Math.min(1, to)) * 32) / 32
    if (k === now) return
    now = k
    down ??= at.map((_, j) => baseBody.move(p[j * 3], p[j * 3 + 1], p[j * 3 + 2], { skirt: 1, seat: true }))
    lain ??= lieOn(from, legs)
    const w = new Map<number, number>()
    for (const [j, v] of at.entries()) {
      const flat = k * smooth(0.95, 0.78, p[j * 3 + 1])
      for (const a of [0, 2]) P[v * 3 + a] = from[j * 3 + a] + (lain[j * 3 + a] - from[j * 3 + a]) * flat
      w.clear()
      for (const [b, s] of up[j]) w.set(b, (w.get(b) ?? 0) + s * (1 - k))
      for (const [b, s] of down[j]) w.set(b, (w.get(b) ?? 0) + s * k)
      const four = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4)
      const sum = four.reduce((s, q) => s + q[1], 0) || 1
      let left = 255
      for (let a = 3; a >= 0; a--) {
        const s = a ? Math.round(((four[a]?.[1] ?? 0) / sum) * 255) : left
        left -= s
        I[v * 4 + a] = four[a]?.[0] ?? 0
        W[v * 4 + a] = s
      }
    }
    bi.needsUpdate = bw.needsUpdate = pos.needsUpdate = true
  }
}
/** Cloth drawn in to the legs under it: as wide as they are, and close to them in front and behind. */
export function lieOn(cloth: number[], legs: number[]): Float32Array {
  const [NX, NY, DX, DY, GAP] = [17, 28, 0.02, 0.035, 0.018]
  const cell = (x: number, y: number) => [Math.min(NX - 1, Math.abs(x) / DX), Math.max(0, Math.min(NY - 1, y / DY))]
  const wide = (a: number[]) => {
    const w = new Float32Array(NY)
    for (let k = 0; k < a.length; k += 3) {
      const j = Math.round(cell(a[k], a[k + 1])[1])
      w[j] = Math.max(w[j], Math.abs(a[k]))
    }
    return w
  }
  // (between two rows, so nothing jumps)
  const row = (w: Float32Array, y: number) => {
    const v = cell(0, y)[1]
    const j = Math.min(NY - 2, Math.floor(v))
    return w[j] + (w[j + 1] - w[j]) * (v - j)
  }
  const [outer, own] = [wide(legs), wide(cloth)]
  // (as wide as the widest of the rows beside it: a knee's own narrowness does not pull it in)
  const side = outer.map((_, j) => Math.max(...outer.subarray(Math.max(0, j - 1), j + 3)))
  const out = Float32Array.from(cloth)
  let hem = 1
  for (let k = 0; k < out.length; k += 3) {
    // (a fold's hollow comes out to the side as well)
    const [w, to] = [row(own, out[k + 1]), row(side, out[k + 1]) + GAP]
    if (w > to) out[k] = Math.sign(out[k]) * to * Math.min(1, (Math.abs(out[k]) / w) * 1.18)
    hem = Math.min(hem, out[k + 1])
  }
  const reach = (a: ArrayLike<number>, way: number) => {
    const m = new Float32Array(NX * NY)
    for (let k = 0; k < a.length; k += 3) {
      const [i, j] = cell(a[k], a[k + 1]).map(Math.round)
      m[j * NX + i] = Math.max(m[j * NX + i], a[k + 2] * way)
    }
    return m
  }
  // (a short hem closes between the thighs; a long one spans them)
  const short = smooth(0.4, 0.5, hem)
  for (const way of [1, -1]) {
    const [under, over] = [reach(legs, way), reach(out, way)]
    const get = (m: Float32Array, i: number, j: number) => m[Math.max(0, Math.min(NY - 1, j)) * NX + Math.max(0, Math.min(NX - 1, i))]
    const most = (m: Float32Array, i: number, j: number, side: number) => {
      let v = 0
      for (let b = -1; b <= 1; b++) for (let a = -side; a <= side; a++) v = Math.max(v, get(m, i + a, j + b))
      return v
    }
    const lie = new Float32Array(NX * NY)
    const top = new Float32Array(NX * NY)
    for (let j = 0; j < NY; j++) {
      const full = Math.max(...under.subarray(j * NX, j * NX + NX))
      for (let i = 0; i < NX; i++) {
        const inner = Math.max(most(under, i, j, 0), full * (way > 0 ? 0.6 : 0.2))
        const wideOn = Math.max(most(under, i, j, 1), full * 0.7)
        lie[j * NX + i] = i * DX < 0.045 ? inner * short + wideOn * (1 - short) : wideOn
        top[j * NX + i] = most(over, i, j, 1)
      }
    }
    for (let k = 0; k < out.length; k += 3) {
      if (cloth[k + 2] * way <= 0) continue
      const [u, v] = cell(out[k], out[k + 1])
      const [i, j] = [Math.min(NX - 2, Math.floor(u)), Math.min(NY - 2, Math.floor(v))]
      const [e, t] = [u - i, v - j]
      const at = (m: Float32Array) => (get(m, i, j) * (1 - e) + get(m, i + 1, j) * e) * (1 - t) + (get(m, i, j + 1) * (1 - e) + get(m, i + 1, j + 1) * e) * t
      // (what lies under another layer stays under it)
      out[k + 2] = way * (at(lie) + GAP - Math.min(0.006, Math.max(0, at(top) - out[k + 2] * way) * 0.4))
    }
  }
  return out
}

/** A face that moves: the wanted movements are written into the mesh, only where they reach. */
export class Face {
  private at: number[] = []
  private by: number[] = []
  private from: Float32Array | null = null
  private n0: Float32Array | null = null
  private tri: number[] = []
  private near: number[] = []
  private old: Float32Array | null = null
  private range: [number, number] = [0, 0]
  private g: BufferGeometry | null = null
  private last = ''
  eyes: { from: number; uv: Int16Array } | null = null
  constructor(readonly r: Recipe) {}
  add(q: Part, to: Int32Array, v0: number, size: number) {
    const m = q.moves!
    const f = this.r.face
    // (an eye made larger shuts over a longer way; a wider mouth smiles wider)
    const eye = 1 + (f.eyeSize ?? 0)
    const n = MOVES.length * 3
    for (let k = 0; k < m.at.length; k++) {
      const v = m.at[k]
      if (to[v] < 0) continue
      this.at.push(v0 + to[v])
      const x = Math.abs((q.p[v * 3] - HEAD[0]) / H)
      const y = (q.p[v * 3 + 1] - HEAD[1]) / H
      const s = Math.hypot(x - EYE[0], y) < LID.w * 1.7 ? eye : 1
      for (let j = 0; j < n; j++) this.by.push(m.by[k * n + j] * size * (j >= 3 && j < 15 ? s : 1))
    }
  }
  start(g: BufferGeometry) {
    this.g = g
    const P = g.attributes.position.array as Float32Array
    const N = g.attributes.normal.array as Float32Array
    this.from = new Float32Array(this.at.length * 3)
    this.n0 = new Float32Array(this.at.length * 3)
    const slot = new Map<number, number>()
    for (const [k, v] of this.at.entries()) {
      slot.set(v, k)
      for (let a = 0; a < 3; a++) {
        this.from[k * 3 + a] = P[v * 3 + a]
        this.n0[k * 3 + a] = N[v * 3 + a]
      }
    }
    const I = g.index!.array
    const weld = new Map<string, number>()
    this.near = this.at.map((_v, k) => {
      const key = [0, 1, 2].map((a) => Math.round(this.from![k * 3 + a] * 2e4)).join()
      const w = weld.get(key)
      if (w === undefined) weld.set(key, k)
      return w ?? k
    })
    for (let k = 0; k < I.length; k += 3) {
      const t = [slot.get(I[k]), slot.get(I[k + 1]), slot.get(I[k + 2])]
      if (t.every((v) => v !== undefined)) this.tri.push(...(t as number[]))
    }
    this.old = this.normals(this.from)
    this.range = this.at.length ? [Math.min(...this.at), Math.max(...this.at) + 1] : [0, 0]
    this.set({})
  }
  private normals(p: Float32Array): Float32Array {
    const out = new Float32Array(p.length)
    normalsOf(p, this.tri, Uint32Array.from(this.near), out)
    return out
  }
  /** Each movement from 0 to 1 (over the face at rest, which is its recipe's). */
  set(want: Partial<Record<Move, number>>) {
    const rest = this.r.rest ?? {}
    // (eyes made narrower or wider: their lids start from there, and still shut)
    const lids = -(this.r.face.eyeOpen ?? 0)
    const w = MOVES.map((m) => {
      let v = (want[m] ?? 0) + (rest[m] ?? 0)
      if (m === 'blinkL' || m === 'blinkR') v = lids + v * (1 - lids)
      return m === 'shut' ? 1.07 : m === 'arcL' || m === 'arcR' ? 0 : Math.max(-0.3, Math.min(1, v))
    })
    // (a lid goes round the ball: half way it is further out than the straight way)
    for (const [b, a] of [
      ['blinkL', 'arcL'],
      ['blinkR', 'arcR'],
    ] as const) {
      const t = w[MOVES.indexOf(b)]
      w[MOVES.indexOf(a)] = 4 * t * (1 - t) * (t > 0 ? 1 : 0)
    }
    const key = w.map((v) => v.toFixed(3)).join()
    if (key === this.last || !this.g || !this.from) return
    this.last = key
    const P = this.g.attributes.position.array as Float32Array
    const N = this.g.attributes.normal.array as Float32Array
    const n = MOVES.length
    const live = w.map((v, i) => [i, v] as const).filter((q) => q[1])
    const p = this.from.slice()
    for (let k = 0; k < this.at.length; k++) for (const [i, v] of live) for (let a = 0; a < 3; a++) p[k * 3 + a] += this.by[k * n * 3 + i * 3 + a] * v
    const now = this.normals(p)
    for (let k = 0; k < this.at.length; k++) {
      const v = this.at[k] * 3
      const m = [0, 1, 2].map((a) => this.n0![k * 3 + a] + now[k * 3 + a] - this.old![k * 3 + a])
      const l = Math.hypot(m[0], m[1], m[2]) || 1
      for (let a = 0; a < 3; a++) {
        P[v + a] = p[k * 3 + a]
        N[v + a] = m[a] / l
      }
    }
    for (const q of [this.g.attributes.position, this.g.attributes.normal] as BufferAttribute[]) {
      q.clearUpdateRanges()
      q.addUpdateRange(this.range[0] * 3, (this.range[1] - this.range[0]) * 3)
      q.needsUpdate = true
    }
  }
  /** Where the eyes look: sideways and up, in balls' radii (0.35 is far). */
  look(x: number, y: number) {
    if (!this.g || !this.eyes) return
    const a = this.g.attributes.aUv as BufferAttribute
    const U = a.array as Int16Array
    const { from, uv } = this.eyes
    for (let k = 0; k < uv.length; k += 3) {
      U[from * 3 + k] = uv[k] - Math.round(x * 4000)
      U[from * 3 + k + 1] = uv[k + 1] - Math.round(y * 4000)
    }
    a.clearUpdateRanges()
    a.addUpdateRange(from * 3, uv.length)
    a.needsUpdate = true
  }
}
export { MOUTH, type Feature }
