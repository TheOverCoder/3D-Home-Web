import { Bone, BufferAttribute, BufferGeometry, Group, Matrix4, SkinnedMesh, Vector3 } from 'three'
import { BONES, PARENT, type Bone as BoneName } from '../bones'
import { bytesOf } from '../../engines/cloth/bytes'
import { material, SLEEVE, type Drawn } from '../draw'
import { hex, KIND, type Kind } from '../piece'
import { skull } from '../head'
import { mix, smooth, type V3 } from '../sdf'
import { EYE, FEATURES, featuresAt, isInner, LID, MOUTH, MOVES, movesAt, type Feature, type Inner, type Move } from './faceFields'
import { readOver, readPart, type Over, type PartData, type PieceInfo } from './file'
import { follow, type Slot } from './kit'
import { shapeFrom, type Cloth, type Marks, type Recipe, type Teeth, type Worn } from './recipe'
import { hasOwn, zonesOf, type Zone } from './zones'
import { hairline } from '../hair'
import { WITHIN } from './locks'
import { CUTS } from './cuts'
import { grow, solidsOf, type Grown } from './grow'
import { Hairs } from './strands'
import { Tress } from './tress'
import { roomsOf } from './press'
import { Skin } from './skin'
import { goesOver, wound, type Card } from './rules'
import { wantPrint } from '../../engines/cloth/shader'
import { clothHeavy } from '../../physics/cloths'
import { PRINT_NAMES, type PrintName } from '../../engines/cloth/prints'
import type { Tube } from './cuff'
import { OPEN } from './people'
import { Dressed, Sway } from './sway'
import { amounts, appleShade, baseBody, bend, FIELDS, fieldsAt, jointsOf, type Shape } from './shape'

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
  has = (id: string) => this.cards.some((c) => c.id === id)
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
    if (w.way.of !== 'skin' && w.way.of !== 'lash' && w.way.of !== 'brow' && !isInner(w.way.of)) continue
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
/** How far out in front a belt is at its middle: `x` 0 lies between its corners, where a big belly bends away from them. */
function front(q: Part, p: Float32Array, w: { v0: number; v1: number }, y: number) {
  let z = -1
  for (let t = 0; t < q.i.length; t += 3) {
    if (q.i[t] < w.v0 || q.i[t] >= w.v1) continue
    for (let e = 0; e < 3; e++) {
      const [a, b] = [q.i[t + e] * 3, q.i[t + ((e + 1) % 3)] * 3]
      if (p[a] > 0 === p[b] > 0 || Math.abs((q.p[a + 1] + q.p[b + 1]) / 2 - y) > 0.03) continue
      z = Math.max(z, p[a + 2] + ((p[b + 2] - p[a + 2]) * p[a]) / (p[a] - p[b]))
    }
  }
  return z
}
/** A buckle lies on its belt as it was made to, however few corners the belt has there. */
function buckled(q: Part, p: Float32Array) {
  const two = q.info.pieces.filter((w) => w.name === 'belt')
  if (two.length < 2) return
  // (both are called a belt: the buckle is the one that does not go round)
  const wide = (w: { v0: number; v1: number }) => {
    let m = 0
    for (let c = w.v0 * 3; c < w.v1 * 3; c += 3) m = Math.max(m, Math.abs(q.p[c]))
    return m
  }
  const belt = two.find((w) => wide(w) > 0.08)
  const buckle = two.find((w) => wide(w) < 0.05)
  if (!buckle || !belt) return
  let [y, was, now] = [0, 0, 0]
  const n = buckle.v1 - buckle.v0
  for (let c = buckle.v0 * 3; c < buckle.v1 * 3; c += 3) {
    y += q.p[c + 1] / n
    was += q.p[c + 2] / n
    now += p[c + 2] / n
  }
  const [a, b] = [front(q, q.p, belt, y), front(q, p, belt, y)]
  if (a < 0 || b < 0) return
  const by = was - a - (now - b)
  if (Math.abs(by) < 0.04) for (let c = buckle.v0 * 3; c < buckle.v1 * 3; c += 3) p[c + 2] += by
}
/** Trousers on a bare trunk: their waist goes where the skin under it goes, and lies on it (nothing is tucked in there). */
function onSkin(q: Part, p: Float32Array, trunk: Part, k: ReturnType<typeof amounts>) {
  learn(trunk)
  const now = new Float32Array(trunk.info.count * 3)
  bend(trunk.p, trunk.fields!, k, now)
  const near: number[] = []
  for (let c = 0; c < now.length; c += 3) if (trunk.p[c + 1] < 1.13) near.push(c)
  for (let c = 0; c < q.info.count * 3; c += 3) {
    const [x, y, z] = [q.p[c], q.p[c + 1], q.p[c + 2]]
    const w = smooth(0.945, 1.0, y)
    if (!w) continue
    const to = [0, 0, 0]
    let sum = 0
    for (const t of near) {
      const g = Math.exp(-((trunk.p[t] - x) ** 2 + (trunk.p[t + 1] - y) ** 2 + (trunk.p[t + 2] - z) ** 2) / 0.0004)
      if (g < 1e-6) continue
      sum += g
      for (let a = 0; a < 3; a++) to[a] += (now[t + a] - trunk.p[t + a]) * g
    }
    if (!sum) continue
    const l = Math.hypot(x, z) || 1
    // (drawn in at its very edge only: lower down the skin would come through)
    const by = 0.0075 * smooth(1.008, 1.036, y)
    const into = [(-x / l) * by, 0, (-z / l) * by]
    for (let a = 0; a < 3; a++) p[c + a] += (q.p[c + a] + to[a] / sum + into[a] - p[c + a]) * w
  }
}
/** how finely a skirt's width is told: so many ways round, and a step of height (metres) up to the waist */
const [ROUND, STEP, ROWS_UP] = [48, 0.02, 54]
const turn = (x: number, z: number) => ((Math.atan2(x, z) / (Math.PI * 2) + 1) % 1) * ROUND
/** How far out (metres from the middle) cloth is, each way round and at each height; 0 where there is none. `all`: not only what hangs. */
function widthOf(q: Part, p: Float32Array, far: Float32Array, all = false) {
  for (const w of q.info.pieces) {
    if (!w.way.hang && !all) continue
    for (let t = 0; t < q.i.length; t += 3) {
      const v = [q.i[t], q.i[t + 1], q.i[t + 2]]
      if (v[0] < w.v0 || v[0] >= w.v1 || onArm(q, v[0])) continue
      // (its triangles are wider than a step: looked at all over, not at their corners alone)
      for (let a = 0; a <= 5; a++)
        for (let b = 0; a + b <= 5; b++) {
          const at = (k: number) => (p[v[0] * 3 + k] * a + p[v[1] * 3 + k] * b + p[v[2] * 3 + k] * (5 - a - b)) / 5
          const [x, y, z] = [at(0), at(1), at(2)]
          const row = Math.floor(y / STEP)
          if (row < 0 || row >= ROWS_UP) continue
          const k = row * ROUND + (Math.floor(turn(x, z)) % ROUND)
          far[k] = Math.max(far[k], Math.hypot(x, z))
        }
    }
  }
}
const onArm = (q: Part, c: number) => q.bi[c * 4] >= 5 && q.bi[c * 4] <= 12
/** Cloth lies on what is under it: how far a coat's tail must go out so that a wide skirt is in it and not through it (metres,
 *  away from the middle; a shirt that is worn out is wide there too), the same for its outer face and its inner one. Under the skirt's widest place it falls straight.
 *  Null: nothing hangs under it. `far`: the skirt's width. */
function liesOn(far: Float32Array, q: Part, p: Float32Array): ((x: number, y: number, z: number) => number) | null {
  if (!far.some((v) => v)) return null
  const under = far.slice()
  for (let k = (ROWS_UP - 1) * ROUND - 1; k >= 0; k--) under[k] = Math.max(under[k], under[k + ROUND])
  const own = new Float32Array(ROUND * ROWS_UP)
  widthOf(q, p, own, true)
  // (a coat is stiffer than a skirt: it goes over the folds, not into each)
  const near = (of: Float32Array, k: number, by: number) => {
    const row = k - (k % ROUND)
    return [-2, -1, 0, 1, 2].map((d) => of[row + ((k + d + ROUND) % ROUND)] - by * Math.abs(d))
  }
  const go = under.map((_v, k) => (own[k] ? Math.max(0, Math.max(...near(under, k, 0.002)) + 0.01 - own[k]) : 0))
  // (where it is open, and under its hem, as beside it)
  const out = go.map((v, k) => (own[k] ? v : Math.max(...near(go, k, 0), k >= ROUND ? go[k - ROUND] : 0, k + ROUND < go.length ? go[k + ROUND] : 0)))
  return (x, y, z) => {
    const [a, h] = [turn(x, z) - 0.5 + ROUND, Math.min(ROWS_UP - 1.001, Math.max(0, y / STEP - 0.5))]
    const [a0, h0] = [Math.floor(a), Math.floor(h)]
    const at = (da: number, dh: number) => out[(h0 + dh) * ROUND + ((a0 + da) % ROUND)]
    return mix(mix(at(0, 0), at(1, 0), a - a0), mix(at(0, 1), at(1, 1), a - a0), h - h0) * smooth(1.08, 0.99, y)
  }
}
function shaped(
  q: Part,
  r: Recipe,
  shape: Shape,
  press: Press | null,
  hidden: Uint8Array,
  thick = 0,
  hood = false,
  trunk?: Part,
  tucked = false,
  boot = 0,
  wide: Float32Array | null = null,
): { p: Float32Array; n: Float32Array } {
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
  if (trunk) onSkin(q, p, trunk, k)
  buckled(q, p)
  // (a bare trunk goes in under the trousers' waist)
  if (tucked) for (let c = 0; c < n * 3; c += 3) for (let a = 0; a < 3; a++) p[c + a] -= q.n[c + a] * 0.012 * smooth(1.035, 1.0, q.p[c + 1])
  // (what is in a boot is held to the leg, from a little over its edge down: a narrow trouser's folds do not come out through it)
  if (boot) for (let c = 0; c < n * 3; c += 3) for (let a = 0; a < 3; a++) p[c + a] -= q.n[c + a] * 0.0075 * smooth(boot + 0.03, boot - 0.012, q.p[c + 1])
  // what is worn over all gives a little more room to the waistband under it, to a belly and to hips
  const room =
    q.card.slot === 'over' || (q.card.slot === 'back' && thick > 0.013) ? Math.min(0.03, 0.008 + 0.02 * shape.belly + 0.05 * Math.max(0, shape.hip - 1) + 0.03 * Math.max(0, shape.waist - 1)) : 0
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
  const lies = wide && liesOn(wide, q, p)
  const laid = (t: Float32Array | V3, c: number) => {
    const [x, z] = [t[c], t[c + 2]]
    const by = lies!(x, t[c + 1], z) / (Math.hypot(x, z) || 1)
    t[c] += x * by
    t[c + 2] += z * by
  }
  if (lies) for (let c = 0; c < n; c++) if (!onArm(q, c)) laid(p, c * 3)
  // (a strap goes over a jacket as over a shirt: as much further out as the jacket is thick)
  if (thick && q.card.slot === 'hat')
    // (a hood's cape lies on the shoulders, over what is worn there)
    for (let c = 0; c < n * 3; c += 3) {
      const [x, y, z] = [q.p[c], Math.max(0, q.p[c + 1] - 1.33), q.p[c + 2] + 0.014]
      const by = (thick * smooth(1.5, 1.45, q.p[c + 1])) / (Math.hypot(x, y, z) || 1)
      for (const [a, d] of [x, y, z].entries()) p[c + a] += d * by
    }
  else if (thick && q.card.slot === 'neck')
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
        if (straps) {
          // (away from the trunk, and up on a shoulder: both edges of it alike)
          const [x, y, z] = [q.p[c * 3], Math.max(0, q.p[c * 3 + 1] - 1.33) * 1.6, q.p[c * 3 + 2] + 0.014]
          const l = Math.hypot(x, y, z) || 1
          for (const [a, d] of [x, y, z].entries()) p[c * 3 + a] += (d / l) * thick
        } else if (behind) p[c * 3 + 2] -= thick
        else {
          p[c * 3] += thick * 0.66
          p[c * 3 + 2] -= thick * 0.75
        }
      }
    }
  if (q.card.slot === 'hair' && r.comb) combed(p, r.comb, hs, k)
  if (press && q.card.slot === 'hair') pressed(p, press, hs, headIn(k))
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
  const soft = q.card.slot === 'bottom' || q.card.slot === 'top' || q.card.slot === 'socks'
  const under = (name: string) => (q.card.slot === 'bottom' ? 0.016 : name === 'collar' ? 0.02 : 0.009)
  // (what moves whole, a button or a buckle, has its own way below: a shirt's buttons stay on it, so it is not pressed)
  // (under the waist it is: there a dress lies in a jacket's hem as a skirt does. A bib's straps lie over the shirt:
  // pressed, they would go in under it, and the bib itself half as far)
  const buttoned = q.info.pieces.some((w) => w.way.whole)
  const pressedAt = (c: number, name: string) => {
    // (a strap with a coat over it goes in under the coat)
    if (!buttoned || (name === 'straps' && !hidden[c])) return 1
    const y = q.p[c * 3 + 1]
    return q.card.slot === 'bottom' ? (q.card.tags?.includes('bib') ? Math.max(name === 'bib' ? 0.5 : 0, smooth(1.06, 1.0, y)) : 1) : y > 0.98 && Math.abs(q.p[c * 3]) < 0.3 ? 0 : 1
  }
  for (const w of q.info.pieces)
    if (!w.way.whole) {
      const by = under(w.name)
      for (let c = w.v0; c < w.v1; c++) {
        // (what is seen close under another garment's edge is pressed in by it, the darker it lies there the more: else a
        // hem, a cuff or a lapel is torn by what is under it)
        // (a dress's skirt as a skirt; a trouser leg's end is dark by the shoe, and lies over it)
        const skirt = q.card.slot === 'bottom' || (q.card.slot === 'top' && buttoned && q.p[c * 3 + 1] < 0.98)
        const press = !hidden[c] ? 1 : soft && !(q.card.slot === 'bottom' && !boot && q.p[c * 3 + 1] < 0.3) ? (skirt ? 1 : 0.6) * smooth(13, 6, hidden[c]) : 0
        const much = press && (skirt ? Math.max(by, 0.016) : by) * press * pressedAt(c, w.name)
        if (!much) continue
        if (skirt && w.way.hang) {
          // (what hangs goes in to its middle, both its faces alike: along its own normal the inner one came out through the outer)
          const l = Math.hypot(q.p[c * 3], q.p[c * 3 + 2]) || 1
          for (const a of [0, 2]) p[c * 3 + a] -= (q.p[c * 3 + a] / l) * much
        } else for (let a = 0; a < 3; a++) p[c * 3 + a] -= q.n[c * 3 + a] * much
      }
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
      if (lies && !onArm(q, b.v[0])) laid(t, 0)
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
/** how far under the cloth over it a cloth lies, at least, and how far out through it it may have come (metres) */
const [UNDER, THROUGH] = [0.005, 0.03]
/** A shirt under a waistcoat is under it: what of it stands out through the other's cloth (a puffed sleeve at the shoulder) is
 *  pressed in under that, and what lies close under it is carried along by it, however the arm is raised. `inners`: corners of
 *  the one, each with how light it is there; `I`: the other's triangles. */
export function cling(P: Float32Array, N: Float32Array, BI: Uint8Array, BW: Uint8Array, inners: readonly (readonly [number, number])[], I: ArrayLike<number>) {
  const sum = new Float32Array(BONES.length)
  // (the triangles by place, each in every cell a corner that is so near may be in)
  const cells = new Map<number, number[]>()
  const cell = (x: number, y: number, z: number) => (Math.floor(x / 0.05) + 64) * 65536 + (Math.floor(y / 0.05) + 64) * 256 + Math.floor(z / 0.05) + 64
  for (let k = 0; k < I.length; k += 3) {
    const r = [0, 1, 2].map((a) => [0, 1, 2].map((j) => P[I[k + j] * 3 + a])).map((l) => [Math.min(...l) - THROUGH, Math.max(...l) + THROUGH])
    const seen = new Set<number>()
    for (let x = r[0][0]; x < r[0][1] + 0.05; x += 0.05) for (let y = r[1][0]; y < r[1][1] + 0.05; y += 0.05) for (let z = r[2][0]; z < r[2][1] + 0.05; z += 0.05) seen.add(cell(x, y, z))
    for (const c of seen) (cells.get(c) ?? cells.set(c, []).get(c)!).push(k)
  }
  const [u, w, d, m] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]
  const [v0, n] = [new Vector3(), new Vector3()]
  for (const [v, light] of inners) {
    v0.fromArray(P, v * 3)
    n.fromArray(N, v * 3)
    let [out, by, near] = [-Infinity, -1, 0.03 ** 2]
    for (const k of cells.get(cell(v0.x, v0.y, v0.z)) ?? []) {
      const [a, b, c] = [I[k], I[k + 1], I[k + 2]]
      if (light < 11)
        for (const o of [a, b, c]) {
          const far = (P[o * 3] - v0.x) ** 2 + (P[o * 3 + 1] - v0.y) ** 2 + (P[o * 3 + 2] - v0.z) ** 2
          if (far < near) [near, by] = [far, o]
        }
      // (where the line in from the corner goes through the other cloth from its outside)
      d.fromArray(P, a * 3)
      u.fromArray(P, b * 3).sub(d)
      w.fromArray(P, c * 3).sub(d)
      m.crossVectors(u, w)
      const face = m.dot(n)
      if (face < 0.3 * m.length()) continue
      d.sub(v0)
      const s = -d.dot(m) / face
      if (s < -UNDER || s > THROUGH || s < out) continue
      d.addScaledVector(n, s).negate()
      const e = m.lengthSq()
      const [p, q] = [d.clone().cross(w).dot(m) / e, u.clone().cross(d).dot(m) / e]
      if (p >= 0 && q >= 0 && p + q <= 1) out = s
    }
    if (out > -UNDER) for (let a = 0; a < 3; a++) P[v * 3 + a] -= N[v * 3 + a] * (out + UNDER)
    if (by < 0) continue
    const t = smooth(11, 5, light)
    sum.fill(0)
    for (let k = 0; k < 4; k++) {
      sum[BI[v * 4 + k]] += BW[v * 4 + k] * (1 - t)
      sum[BI[by * 4 + k]] += BW[by * 4 + k] * t
    }
    const most = [...sum.keys()].sort((a, b) => sum[b] - sum[a]).slice(0, 4)
    const all = most.reduce((s, b) => s + sum[b], 0)
    let left = 255
    for (let k = 3; k >= 0; k--) {
      BI[v * 4 + k] = sum[most[k]] ? most[k] : 0
      left -= BW[v * 4 + k] = k ? Math.round((sum[most[k]] / all) * 255) : left
    }
  }
}
/** (and how much the last of them is in it, 0 to 1) */
function pressed(p: Float32Array, o: Press, hs: number, c: V3) {
  let held = 0
  for (let v = 0; v < p.length; v += 3) {
    const [x, y, z] = [(p[v] - c[0]) / hs, (p[v + 1] - c[1]) / hs, (p[v + 2] - c[2]) / hs]
    const up = y - (o.y + o.fw * z + o.side * x)
    const w = (held = smooth(-0.03, 0.002, up))
    if (w <= 0) continue
    const rho = Math.hypot(x / o.w, (z - o.z) / o.d)
    if (rho <= 1) continue
    const s = 1 + (1 / rho - 1) * w
    p[v] = c[0] + x * s * hs
    p[v + 2] = c[2] + (o.z + (z - o.z) * s) * hs
  }
  return held
}

export type Person = Drawn & {
  recipe: Recipe
  face: Face
  tris: number
  corners: number
  /** what they wear in pieces that have a name, and which of them each corner is of */
  zones: readonly Zone[]
  zoneAt: Uint8Array
  /** how much of the index is drawn where the hair is of single hairs */
  bare: number
  /** how far out the arms must hang to clear what is worn (radians): a pose adds it */
  clear: number
  /** what hangs falls and swings: `sway.step(person.mesh.skeleton, seconds)` after each pose (`sway.on`: what they sit on) */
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
export function idsOf(r: Recipe): { slot: Slot; id: string; colors: (string | null)[]; kind?: string; cloth?: Cloth; pieces?: Worn['pieces'] }[] {
  const out: ReturnType<typeof idsOf> = []
  for (const slot of ORDER) {
    const w = r.parts[slot]
    if (w) out.push({ slot, id: w.id, colors: w.colors ?? [], kind: w.kind, cloth: w.cloth, pieces: w.pieces })
  }
  return out
}
const [ARM, LEG] = [BONES.indexOf('armL'), BONES.indexOf('thighL')]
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
/** What is in a mouth, as the shader takes it (`what`: 250 the upper teeth, 251 the lower ones, 252 the tongue). */
const teethOf = (t: Teeth = {}, what = 250): Bytes => [
  [byte((t.gap ?? 0) * 255), { braces: 1, gold: 2, missing: 3 }[t.with!] ?? 0, what, byte((t.white ?? 0.35) * 255)],
  [0, 0, 0, 0],
  [0, 0, 0, 0],
]

/** All of a person that takes long, as plain numbers: it may be worked out in a Worker and handed over (cut.worker.ts). */
export type Cut = {
  P: Float32Array<ArrayBuffer>
  N: Float32Array<ArrayBuffer>
  A: Uint8Array<ArrayBuffer>
  B: Uint8Array<ArrayBuffer>
  U: Int16Array<ArrayBuffer>
  S: Int16Array<ArrayBuffer>
  T: Uint8Array<ArrayBuffer>
  C: Uint8Array<ArrayBuffer>
  E: Uint8Array<ArrayBuffer>
  BI: Uint8Array<ArrayBuffer>
  BW: Uint8Array<ArrayBuffer>
  I: Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>
  /** the corners of what hangs, of the hair and of the open ends; the legs' and the body's own places */
  hung: number[]
  locks: number[]
  tubes: Tube[]
  legs: number[]
  limbs: number[]
  /** how much room is under each corner of cloth (press.ts) */
  G: Uint8Array<ArrayBuffer>
  widest: number
  face: FaceData
  /** which zone of what they wear a corner is of */
  Z: Uint8Array<ArrayBuffer>
  zones: Zone[]
  /** its hair of single hairs; the sculpted one is what comes after the first `bare` of the index */
  hairs: Grown | null
  bare: number
}
/** What hair does not lie on. */
const HAIRLESS = new Set<Slot>(['hair', 'hat', 'glasses', 'lashes', 'brows', 'eyes', 'beard', 'ears', 'pierce'])
/** What is of hair: how much of it is white goes with it. */
const HAIRS = new Set<Slot>(['hair', 'beard', 'brows', 'lashes'])
/** Makes the person a recipe tells of. */
export const assemble = async (store: Store, r: Recipe): Promise<Person> => stitch(await cut(store, r), r)
/** The first and long part of it: the parts bent to the shape and joined. */
export async function cut(store: Store, r: Recipe): Promise<Cut> {
  const list = idsOf(r)
  const parts = await Promise.all(list.map((q) => store.part(q.id)))
  const shape = shapeFrom(r.shape)
  // (hair of single hairs near by, and its sculpted self from afar: the scalp under it is seen)
  const style = r.parts.hair && CUTS[r.parts.hair.id]
  const hat = r.parts.hat ? (store.card(r.parts.hat.id).press ?? PRESS[r.parts.hat.id]) : null
  // ── how many corners and triangles there will be: what is covered is left out ──
  const keep = parts.map((q) => {
    const n = q.info.count
    const light = new Uint8Array(n).fill(15)
    for (const o of parts) {
      if (o === q || !goesOver(o.card, q.card) || (style && o.card.slot === 'hair')) continue
      const v = o.over[q.info.id]
      if (v) for (let k = 0; k < n; k++) light[k] = v[k] && light[k] ? Math.max(1, Math.round((light[k] * v[k]) / 15)) : 0
    }
    // (a corner that is seen with none about it seen is a slip of the light: it would stand out as a speck)
    if (light.includes(0)) {
      const weld = (q.weld ??= weldOf(q.p))
      const about = new Uint8Array(n)
      for (let k = 0; k < q.i.length; k += 3) for (let j = 0; j < 3; j++) if (light[q.i[k + ((j + 1) % 3)]] || light[q.i[k + ((j + 2) % 3)]]) about[weld[q.i[k + j]]] = 1
      for (let v = 0; v < n; v++) if (!about[weld[v]]) light[v] = 0
    }
    // (a bow at the waist goes whole under a hem that covers some of it, and a pocket's edge under one that covers most:
    // what is left of them hangs out as rags)
    if (q.card.slot === 'bottom')
      for (const w of q.info.pieces) {
        const most = w.name === 'tie' || w.name === 'cords' ? 0.15 : w.name === 'seams' ? 0.1 : 1
        const under = light.subarray(w.v0, w.v1)
        if (under.filter((v) => !v).length > under.length * most) under.fill(0)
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
  const Z = new Uint8Array(total)
  const zones: Zone[] = []
  const BI = new Uint8Array(total * 4)
  const BW = new Uint8Array(total * 4)
  const I = new (total > 65535 ? Uint32Array : Uint16Array)(keep.reduce((s, q) => s + q.tri.length, 0))
  const face = new Face(r)
  /** how much further out than over a shirt a strap, a scarf lies */
  const cards = parts.map((q) => q.card)
  const over = Math.max(0, ...cards.map((c) => (c.slot === 'over' ? (c.bulk ?? 1) : 0)))
  const hooded = cards.some((c) => c.tags?.includes('hood') && c.slot !== 'hat')
  const bulk = cards.find((c) => c.slot === 'top')?.bulk ?? 1
  const naked = parts.find((q) => q.card.tags?.includes('shirtless'))
  const caped = parts.find((q) => q.card.slot === 'hat' && q.info.pieces.some((w) => w.way.drape))?.card
  const off = (c: Card) =>
    c === caped
      ? 0.008 + (bulk - 1) * 0.006 + (over ? 0.012 : 0)
      : c.slot === 'back'
        ? (bulk - 1) * 0.005 + (over ? 0.008 + 0.006 * over : 0)
        : wound(c)
          ? (bulk - 1) * 0.004 + (over && !c.tuck ? 0.014 : 0)
          : 0
  // (how high a boot goes, for what is worn in it)
  const shod = parts.find((q) => q.card.slot === 'shoes')
  const boot = shod ? shod.info.lo[1] + shod.info.size[1] : 0
  const inBoot = (c: Card) => (boot > 0.13 && (c.slot === 'socks' || c.slot === 'bottom') && goesOver(shod!.card, c) ? boot : 0)
  let [v0, i0] = [0, 0]
  const joints = jointsOf(shape)
  // (where the hands hang: from the wrist's height down to the finger tips')
  const arm = Math.hypot(joints.wristL[0] - joints.armL[0], joints.wristL[1] - joints.armL[1])
  const [yHi, yLo] = [joints.armL[1] - arm * 0.9, joints.armL[1] - arm - 0.17]
  let widest = 0
  const hung: number[] = []
  // (under a skirt there are always shorts, of its own cloth, darker)
  const hangs = parts.findIndex((q) => q.info.pieces.some((w) => w.way.hang))
  const shorts = hangs < 0 ? null : paletteOf(list[hangs].slot, parts[hangs].card, r, list[hangs].colors)[0].map((v) => v * 0.35 + 0.01)
  const legs: number[] = []
  const locks: number[] = []
  let bare = 0
  let tress: [number, number] = [0, 0]
  const tubes: Tube[] = []
  const limbs: number[] = []
  let under: Skin | null = null
  const worn: [number, number][] = []
  const outer: number[] = []
  const inners: [number, number][] = []
  const lies = new Set<number>()
  // (what is over comes after what it lies on)
  const forms = new Map<number, ReturnType<typeof shaped>>()
  const formed = (j: number): ReturnType<typeof shaped> => {
    const was = forms.get(j)
    if (was) return was
    const q = parts[j]
    const wide = q.card.slot === 'over' ? new Float32Array(ROUND * ROWS_UP) : null
    if (wide)
      for (const [i, o] of parts.entries()) if ((o.card.slot === 'bottom' || o.card.slot === 'top') && goesOver(q.card, o.card)) widthOf(o, formed(i).p, wide, o.card.slot === 'top' && !o.card.tuck)
    const bottom = q.card.slot === 'bottom'
    const made = shaped(q, r, shape, hat ?? null, keep[j].light, off(q.card), hooded, bottom ? naked : undefined, q === naked && cards.some((c) => c.slot === 'bottom'), inBoot(q.card), wide)
    forms.set(j, made)
    return made
  }
  for (const [j, q] of parts.entries()) {
    const { light, to, tri, count } = keep[j]
    const { p, n } = formed(j)
    if (q.card.slot === 'bottom' || q.card.slot === 'top' || q.card.slot === 'over')
      for (let v = 0; v < to.length; v++)
        if (to[v] >= 0 && q.bi[v * 4] < 5 && p[v * 3 + 1] < yHi && p[v * 3 + 1] > yLo) widest = Math.max(widest, Math.abs(p[v * 3]))
        else if (to[v] >= 0 && q.bi[v * 4] > 12 && p[v * 3 + 1] < yHi && p[v * 3 + 1] > yLo) widest = Math.max(widest, Math.abs(p[v * 3]))
    const pals = paletteOf(list[j].slot, q.card, r, list[j].colors)
    const kinds = list[j].kind && q.card.cloth ? KIND[list[j].kind as Kind] : -1
    const skin = q.card.slot === 'head'
    // (a body's skin is told where on it each place is too: metres, on the middle body)
    const bare = !!q.card.tags?.includes('shirtless')
    const flesh = bare || q.card.slot === 'body'
    const sewn = skin || flesh ? null : bytesOf(q.card.slot === 'nails' ? { shine: 1 } : list[j].cloth)
    const cloths = sewn ? [sewn.aT, sewn.aC, sewn.aE] : skin ? marksOf(r.skin) : skinOf(r, bare)
    const bites = { teeth: teethOf(r.teeth), jaw: teethOf(r.teeth, 251), tongue: teethOf(r.teeth, 252) }
    const { tired = 0, contour = 0 } = skin ? r.skin : {}
    if (HAIRS.has(q.card.slot)) cloths[0] = [q.card.slot === 'lashes' ? 0 : byte((r.white ?? 0) * 255), 0, 0, 0]
    const scalp = style && skin ? hairline({ high: 0.002, ...style.line }) : null
    const other = q.card.slot === 'eyes' && r.eye2 ? hex(r.eye2) : null
    const prints = sewn && q.card.cloth ? sewn.add : 0
    // (a piece of it with a colour or a cloth of its own)
    const zone = zonesOf(q)
    const from = zones.push(...zone.zones) - zone.zones.length
    const owns = zone.zones.map((z) => {
      const o = sewn && list[j].pieces?.[z.name]
      if (!o || !hasOwn(o)) return null
      const b = bytesOf(o.cloth ?? list[j].cloth)
      const pal = [...pals]
      if (o.colors?.[0]) pal[z.main] = hex(o.colors[0])
      const plain = o.kind && o.kind in KIND ? KIND[o.kind as Kind] : -1
      return { pal, second: o.colors?.[1] ? hex(o.colors[1]) : null, kind: plain, base: z.kind, bytes: [b.aT, b.aC, b.aE], print: o.cloth ? b.add : prints }
    })
    let w = 0
    const base = q.info.pieces.length ? q.kind[q.info.pieces[0].v0] : 0
    const stub = q.card.slot === 'head' ? (r.skin.stubble ?? 0) : 0
    const hairC = hex(r.hair)
    // (white stubble on a dark skin is a few points of light, no mask)
    const pale = Math.max(0, hairC[1] - hex(r.skin.base)[1])
    const throat = shape.apple > 0 && q.info.pieces.find((w) => w.way.apple)
    for (let v = 0; v < to.length; v++) {
      const t = to[v]
      while (w < q.info.pieces.length - 1 && v >= q.info.pieces[w].v1) w++
      if (t < 0) continue
      const o = v0 + t
      Z[o] = from + zone.of[w]
      const own = owns[zone.of[w]]
      // (the inside of the mouth, which was sculpted in the third colour alone: no light comes there)
      const within = skin && !q.c[v * 3] && !q.c[v * 3 + 1]
      const pal = own ? own.pal : pals
      const cloth = own ? own.bytes : cloths
      const inner = isInner(q.info.pieces[w]?.way.of) ? (q.info.pieces[w].way.of as Inner) : null
      let grow = 0
      if (stub && !inner) {
        const [x, y, z] = [(q.p[v * 3] - HEAD[0]) / H, (q.p[v * 3 + 1] - HEAD[1]) / H, (q.p[v * 3 + 2] - HEAD[2]) / H]
        const ax = Math.abs(x)
        const low = smooth(-0.022 - 0.35 * Math.max(0, ax - 0.03), -0.045, y) * smooth(-0.012, 0.012, z) * smooth(-0.135, -0.105, y)
        const lip = Math.exp(-((x / 0.026) ** 2) - ((y + 0.047) / 0.0055) ** 2) * smooth(0.05, 0.07, z)
        grow = (stub * 0.42 * Math.max(low, lip)) / (1 + 9 * pale)
      }
      // ── paint and shade that a face's corners are near enough to each other for ──
      let [shade, light1] = [0, 0]
      if (skin && (tired || contour) && !inner) {
        const [x, y, z] = [(q.p[v * 3] - HEAD[0]) / H, (q.p[v * 3 + 1] - HEAD[1]) / H, (q.p[v * 3 + 2] - HEAD[2]) / H]
        const ax = Math.abs(x)
        const spot = (cx: number, cy: number, w: number, h: number) => (z > 0 ? Math.exp(-(((ax - cx) / w) ** 2) - ((y - cy) / h) ** 2) : 0)
        shade = 0.5 * tired * spot(0.0295, -0.0195, 0.0165, 0.0068) + contour * (0.26 * spot(0.05, -0.047, 0.02, 0.0085) + 0.16 * spot(0.03, -0.09, 0.028, 0.009))
        light1 = contour * 0.3 * Math.max(spot(0.043, -0.021, 0.0165, 0.0075), spot(0, -0.012, 0.0042, 0.02))
      }
      if (throat && v >= throat.v0 && v < throat.v1) {
        const [under, top] = appleShade(Math.abs(q.p[v * 3]), q.p[v * 3 + 1])
        shade = 0.36 * under * Math.min(1, shape.apple)
        light1 = 0.4 * top * Math.min(1, shape.apple)
      }
      let under = 0
      if (scalp && !inner) {
        // (the skin hair grows from is seen between the hairs in their shade)
        const [x, y, z] = [(q.p[v * 3] - HEAD[0]) / H, (q.p[v * 3 + 1] - HEAD[1]) / H, (q.p[v * 3 + 2] - HEAD[2]) / H]
        const on = skull(x, y, z)
        if (on < 0.012 && on > -0.01) under = smooth(-0.004, 0.006, y - scalp(x, z))
      }
      for (let a = 0; a < 3; a++) {
        P[o * 3 + a] = p[v * 3 + a]
        N[o * 3 + a] = n[v * 3 + a]
        let c1 = (q.c[v * 3] * pal[0][a] + q.c[v * 3 + 1] * pal[1][a] + q.c[v * 3 + 2] * pal[2][a]) / 255
        let c2 = (q.c2[v * 3] * pal[0][a] + q.c2[v * 3 + 1] * pal[1][a] + q.c2[v * 3 + 2] * pal[2][a]) / 255
        if (own?.second) c2 = own.second[a]
        if (shorts && q.card.slot === 'body' && Math.abs(q.p[v * 3]) < 0.24) c1 += (shorts[a] - c1) * smooth(0.785, 0.8, q.p[v * 3 + 1]) * smooth(1.05, 1.03, q.p[v * 3 + 1])
        if (inner) c1 = [0.8, 0.77, 0.7][a]
        if (other && q.p[v * 3] < 0) c1 = other[a]
        if (grow) c1 += (hairC[a] * 0.8 - c1) * grow
        if (shade) c1 *= 1 - shade * [0.75, 1.05, 0.95][a]
        if (light1) c1 += (Math.min(1, c1 * 1.25 + 0.04) - c1) * light1
        if (under) {
          const own = mix(hairC[a], 0.45, 0.8 * (r.white ?? 0)) * 0.5
          c1 += (own - c1) * under
          c2 += (own - c2) * under
        }
        A[o * 4 + a] = byte(Math.sqrt(c1) * 255)
        B[o * 4 + a] = byte(Math.sqrt(c2) * 255)
      }
      A[o * 4 + 3] = byte((q.ao[v] * (light[v] || 4)) / 15)
      B[o * 4 + 3] = q.m[v]
      U[o * 3] = q.uv[v * 2]
      U[o * 3 + 1] = q.uv[v * 2 + 1]
      // (another pattern: only on the part's own cloth, not on its leather or its buttons)
      const at = q.kind[v]
      if (own && own.kind >= 0 && at === own.base) U[o * 3 + 2] = own.kind + own.print
      else U[o * 3 + 2] = at === base ? (kinds >= 0 ? kinds : at) + (own ? own.print : prints) : at
      for (let a = 0; a < 4; a++) {
        // (a face: where on it this is, for its freckles)
        S[o * 4 + a] = skin
          ? a === 3
            ? within
              ? 6400
              : 16000 + Math.round(under * 3200)
            : Math.round(((q.p[v * 3 + a] - HEAD[a]) / H) * 16000)
          : flesh
            ? Math.round((a === 3 ? 1.5 : q.p[v * 3 + a]) * 16000)
            : q.seam[v * 4 + a]
        T[o * 4 + a] = inner ? bites[inner][0][a] : cloth[0][a]
        C[o * 4 + a] = cloth[1][a]
        E[o * 4 + a] = cloth[2][a]
        BI[o * 4 + a] = q.bi[v * 4 + a]
        BW[o * 4 + a] = q.bw[v * 4 + a]
      }
    }
    if (q.card.slot === 'body' || q.card.slot === 'bottom')
      for (const w of q.info.pieces)
        if (!w.way.hang) for (let v = w.v0; v < w.v1; v++) if (q.p[v * 3 + 1] < 0.95 && (q.bi[v * 4] < 5 || q.bi[v * 4] > 12)) legs.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2])
    // (a coat's sleeves come down as low as its tails: they are the arms')
    for (const w of q.info.pieces)
      if (w.way.hang)
        for (let v = w.v0; v < w.v1; v++) {
          let arm = 0
          for (let a = 0; a < 4; a++) if (q.bi[v * 4 + a] >= ARM && q.bi[v * 4 + a] < LEG) arm += q.bw[v * 4 + a]
          if (to[v] >= 0 && q.p[v * 3 + 1] < 1.12 && arm < 60) hung.push(v0 + to[v])
        }
    if (q.card.slot === 'hair') tress = [i0, i0 + tri.length]
    if (q.card.slot === 'hair') for (const t of to) if (t >= 0) locks.push(v0 + t)
    if (style && !HAIRLESS.has(q.card.slot)) for (const t of to) if (t >= 0) lies.add(v0 + t)
    if (q.card.slot === 'body') {
      limbs.push(...p)
      under = Skin.of(p, q.bi, q.bw, joints, new Uint8Array(to.length))
      under.still()
    }
    // (what is over another has a little less room: pressed, it still lies on it)
    if (q.card.slot === 'top' || q.card.slot === 'over' || q.card.slot === 'bottom')
      for (const w of q.info.pieces) if (!w.way.hang) for (let v = w.v0; v < w.v1; v++) if (to[v] >= 0) worn.push([v0 + to[v], q.card.slot === 'over' ? 0.006 : 0.002])
    if (q.card.slot === 'over') for (const t of tri) outer.push(v0 + t)
    // (its own cloth: a collar lies out over a lapel, a cuff stands out of a sleeve, a rolled neck out of anything)
    if (q.card.slot === 'top')
      for (const w of q.info.pieces)
        if (w.name === 'top') for (let v = w.v0; v < w.v1; v++) if (to[v] >= 0 && (q.p[v * 3 + 1] < 1.42 || Math.abs(q.p[v * 3]) > 0.085)) inners.push([v0 + to[v], light[v]])
    if (q.card.slot === 'bottom' || q.card.slot === 'top' || q.card.slot === 'over')
      tubes.push({ of: q.card.slot === 'bottom' ? 'legs' : 'arms', at: Array.from(to).flatMap((t) => (t >= 0 ? [v0 + t] : [])) })
    for (let k = 0; k < tri.length; k++) I[i0 + k] = tri[k] + v0
    if (q.card.slot === 'head' || q.card.slot === 'lashes' || q.card.slot === 'brows' || q.card.slot === 'beard' || q.card.slot === 'pierce') {
      learnMoves(q)
      face.add(q, to, v0, (1 + amounts(shape)[0]) * H)
    }
    if (q.card.slot === 'eyes') face.eyes = { from: v0, uv: U.slice(v0 * 3, (v0 + count) * 3) }
    v0 += count
    i0 += tri.length
  }
  if (outer.length) cling(P, N, BI, BW, inners, outer)
  let hairs: Grown | null = null
  const learnt = face.learn(P, N, I)
  if (style) {
    // (its sculpted self comes last, so that all but it can be drawn)
    const own = I.slice(tress[0], tress[1])
    I.copyWithin(tress[0], tress[1])
    bare = I.length - own.length
    I.set(own, bare)
    const size = H * (1 + amounts(shape)[0])
    const mid = headIn(amounts(shape))
    const open = OPEN.test(r.parts.hat?.id ?? '')
    const low = Math.max(style.low ?? 0, 0.1, ...(style.ties ?? []).map((t) => (t.as === 'tail' || t.as === 'plait' ? t.long - t.at[1] : 0)))
    const solids = solidsOf(P, N, I.subarray(0, bare), BI, BW, (v) => lies.has(v), mid[1] - (low * (1 + 0.32 * Math.max(0, r.comb?.long ?? 0)) + 0.05) * size)
    hairs = grow(style, solids, mid, size, 7, {
      tall: shape.tall,
      long: r.comb?.long,
      full: r.comb?.full,
      white: r.white,
      hat: hat
        ? (p) => {
            const q = Float32Array.from(p)
            const held = pressed(q, hat, size, mid)
            return { p: [q[0], q[1], q[2]], in: open ? 0 : held }
          }
        : undefined,
    })
    const worn = list.find((w) => w.slot === 'hair')!
    hairs.tie = paletteOf('hair', store.card(worn.id), r, worn.colors)[2]
  }
  const less = new Map(worn)
  const at = new Vector3()
  const G = under ? roomsOf([...less.keys()], (v) => Math.min(0.12, under!.off(at.fromArray(P, v * 3))) - less.get(v)!, BI, BW) : new Uint8Array(total * 4)
  return { P, N, A, B, U, S, T, C, E, BI, BW, I, hung, locks, tubes, legs, limbs, G, widest, face: learnt, Z, zones, bare, hairs }
}
/** The rest, always on the page (it is what is drawn): what swings, the mesh and its bones. */
export function stitch(c: Cut, r: Recipe): Person {
  const g = stitching(c, r)
  for (;;) {
    const q = g.next()
    if (q.done) return q.value
  }
}
/** The same a step at a time, so that whoever is made ahead holds no frame. */
export function* stitching({ P, N, A, B, U, S, T, C, E, BI, BW, I, hung, locks, tubes, legs, limbs, G, widest, face: learnt, Z, zones, bare, hairs }: Cut, r: Recipe): Generator<void, Person> {
  const shape = shapeFrom(r.shape)
  const joints = jointsOf(shape)
  const arm = Math.hypot(joints.wristL[0] - joints.armL[0], joints.wristL[1] - joints.armL[1])
  const total = P.length / 3
  const face = new Face(r, learnt)
  // (the prints of what they wear are pictures of the page's own: asked for here too, for a Worker's are not seen)
  for (const q of idsOf(r)) for (const c of [q.cloth, ...Object.values(q.pieces ?? {}).map((o) => o.cloth)]) bytesOf(c)
  skinOf(r, true)
  // ── what swings ──
  const sway = new Sway(new Uint8Array(total * 4))
  // (what it all lies on: the body as it is drawn, without what hangs)
  const loosely = new Uint8Array(total)
  for (const v of [...locks, ...hung]) loosely[v] = 1
  sway.skin = Skin.of(P, BI, BW, joints, loosely)
  const hs = H * (1 + amounts(shape)[0])
  const hc = headIn(amounts(shape))
  // how low the hair comes, so far round the head. Where it ends at the hair's own line it is cut short and lies on the head;
  // where it goes on past it, it hangs: a fringe from a little over the brow, the rest from the ears down
  const WAYS = 24
  const wayOf = (x: number, z: number) => (Math.atan2(x - hc[0], z - hc[2] + 0.012 * hs) / (Math.PI * 2) + 1) * WAYS
  const line = hairline()
  const low = new Float32Array(WAYS).fill(1)
  for (const v of locks) {
    if (Math.hypot(P[v * 3] - hc[0], P[v * 3 + 2] - hc[2] + 0.02 * hs) < WITHIN * hs) continue
    const k = Math.round(wayOf(P[v * 3], P[v * 3 + 2])) % WAYS
    low[k] = Math.min(low[k], (P[v * 3 + 1] - hc[1]) / hs)
  }
  const loose = (x: number, y: number, z: number) => {
    const [a, b, c] = [(x - hc[0]) / hs, (y - hc[1]) / hs, (z - hc[2]) / hs]
    const u = wayOf(x, z)
    const k = Math.floor(u)
    const end = low[k % WAYS] * (k + 1 - u) + low[(k + 1) % WAYS] * (u - k)
    const grows = line(a, c)
    const from = grows + 0.03 + Math.max(0, 0.02 - grows) * smooth(0.03, 0.06, grows - end)
    return Math.max(smooth(from, from - 0.05, b) * smooth(0.012, 0.025, grows - end), smooth(1.15, 1.45, Math.hypot(a / 0.105, b / 0.15, c / 0.115)))
  }
  sway.add(locks, P, BI, BW, [hc[0], hc[1], hc[2] - 0.02 * hs], loose, joints, hs / H)
  yield
  // (the middle of its corners: a coat's buttons weigh nothing here)
  const cloths = hung.map((v) => clothHeavy(U[v * 3 + 2])).sort((a, b) => a - b)
  sway.hang({ at: hung, legs, P, BI, BW, joints, heavy: cloths[cloths.length >> 1] })
  yield
  sway.ends(tubes, limbs, joints, P, BI, BW)
  sway.presses(G, joints, BI)
  yield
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
  g.setAttribute('aG', new BufferAttribute(G, 4))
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
  mesh.bind(new Dressed(sway, [...own, ...sway.bonesNow()], [...own.map((b) => b.matrixWorld.clone().invert()), ...sway.bones.map(() => new Matrix4())]), new Matrix4())
  const root = new Group()
  root.add(mesh)
  mesh.scale.setScalar(shape.tall)
  yield
  if (hairs) {
    sway.hairs = new Hairs(hairs)
    const pal = paletteOf('hair', { colors: [] } as unknown as Card, r, r.parts.hair!.colors ?? [])
    sway.tress = new Tress(sway.hairs, pal[0], pal[1], hairs.tie)
    root.add(sway.tress)
    g.setDrawRange(0, bare)
  }
  face.wear(g)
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
  return { root, mesh, bones, info, recipe: r, face, tris: hairs ? bare / 3 + sway.tress!.tris : I.length / 3, corners: total, clear, sway, zones, zoneAt: Z, bare }
}
/** What a face has to know to move: its corners, how far each movement takes them, how they lay and looked at rest, and
 *  their own triangles. */
export type FaceData = {
  at: Uint32Array<ArrayBuffer>
  by: Float32Array<ArrayBuffer>
  from: Float32Array<ArrayBuffer>
  n0: Float32Array<ArrayBuffer>
  tri: number[]
  near: Uint32Array<ArrayBuffer>
  old: Float32Array<ArrayBuffer>
  range: [number, number]
  eyes: { from: number; uv: Int16Array<ArrayBuffer> } | null
}
/** A face that moves: the wanted movements are written into the mesh, only where they reach. */
export class Face {
  private readonly at: number[] = []
  private readonly by: number[] = []
  private g: BufferGeometry | null = null
  private last = ''
  eyes: FaceData['eyes'] = null
  constructor(
    readonly r: Recipe,
    private d: FaceData | null = null,
  ) {
    if (d) this.eyes = d.eyes
  }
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
  /** Once all of it is in: how it lies at rest. */
  learn(P: Float32Array, N: Float32Array, I: ArrayLike<number>): FaceData {
    const at = Uint32Array.from(this.at)
    const from = new Float32Array(at.length * 3)
    const n0 = new Float32Array(at.length * 3)
    const slot = new Map<number, number>()
    for (const [k, v] of at.entries()) {
      slot.set(v, k)
      for (let a = 0; a < 3; a++) {
        from[k * 3 + a] = P[v * 3 + a]
        n0[k * 3 + a] = N[v * 3 + a]
      }
    }
    const weld = new Map<string, number>()
    const near = at.map((_v, k) => {
      const key = [0, 1, 2].map((a) => Math.round(from[k * 3 + a] * 2e4)).join()
      const w = weld.get(key)
      if (w === undefined) weld.set(key, k)
      return w ?? k
    })
    const tri: number[] = []
    for (let k = 0; k < I.length; k += 3) {
      const t = [slot.get(I[k]), slot.get(I[k + 1]), slot.get(I[k + 2])]
      if (t.every((v) => v !== undefined)) tri.push(...(t as number[]))
    }
    const old = new Float32Array(from.length)
    normalsOf(from, tri, near, old)
    return (this.d = { at, by: Float32Array.from(this.by), from, n0, tri, near, old, range: this.at.length ? [Math.min(...this.at), Math.max(...this.at) + 1] : [0, 0], eyes: this.eyes })
  }
  /** On this mesh from now on, at rest. */
  wear(g: BufferGeometry) {
    this.g = g
    this.set({})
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
    const d = this.d
    if (key === this.last || !this.g || !d) return
    this.last = key
    const P = this.g.attributes.position.array as Float32Array
    const N = this.g.attributes.normal.array as Float32Array
    const n = MOVES.length
    const live = w.map((v, i) => [i, v] as const).filter((q) => q[1])
    const p = d.from.slice()
    for (let k = 0; k < d.at.length; k++) for (const [i, v] of live) for (let a = 0; a < 3; a++) p[k * 3 + a] += d.by[k * n * 3 + i * 3 + a] * v
    const now = new Float32Array(p.length)
    normalsOf(p, d.tri, d.near, now)
    for (let k = 0; k < d.at.length; k++) {
      const v = d.at[k] * 3
      const m = [0, 1, 2].map((a) => d.n0[k * 3 + a] + now[k * 3 + a] - d.old[k * 3 + a])
      const l = Math.hypot(m[0], m[1], m[2]) || 1
      for (let a = 0; a < 3; a++) {
        P[v + a] = p[k * 3 + a]
        N[v + a] = m[a] / l
      }
    }
    for (const q of [this.g.attributes.position, this.g.attributes.normal] as BufferAttribute[]) {
      q.clearUpdateRanges()
      q.addUpdateRange(d.range[0] * 3, (d.range[1] - d.range[0]) * 3)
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
