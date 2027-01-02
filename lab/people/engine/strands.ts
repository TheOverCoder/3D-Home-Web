import { Matrix4, Quaternion, Vector3, type Skeleton } from 'three'
import { BONES } from '../bones'
import { mix, smooth, type V3 } from '../sdf'
import { bendOf, HAIR, twistOf, weighs, type Strand } from '../../physics/strand'
import { wetHair } from '../../physics/water'
import { G } from '../../physics/formulas'
import { much, on } from '../../physics/switch'
import { among, N, pileAt, strand, type Grown } from './grow'
import { Moving, Solid } from './solid'

// Hair of single hairs as it hangs and swings: the guides of grow.ts, each a hair by the book (physics/strand.ts), one step a frame;
// what is drawn (tress.ts) goes with them.

/** how much of its swing a lock loses a second, and how hard the air drags at it (ours: one hair alone is dragged some twenty times
 *  more, but in a lock it is behind the others) */
const [RUB, AIR] = [2.2, 1.1]
/** how near to what it lies on a drawn hair comes */
export const CLOSE = 0.0012
/** the two guides of a hair say by so much otherwise where it is, and it begins to go with the nearer alone; and so much: wholly (a lock parts) */
export const PART = [0.012, 0.04] as const
/** slower than this (metres a second) it hardly moves */
const CALM = 0.06

const STILL = new Quaternion()
const [A, B, Q, H] = [new Vector3(), new Vector3(), new Quaternion(), new Quaternion()]
/** A head of hair that hangs and swings: where each guide is now, as the drawing takes it (`go`: for each point of a guide the
 *  turn from how it was made, and the way, and the face of what it lies by there: the way out of it, and how far on it is). */
export class Hairs {
  readonly go: Float32Array<ArrayBuffer>
  fresh = true
  /** 0 dry, 1 soaked (whoever stands them in the rain says: place/weather.ts) */
  wet = 0
  private was = 0
  private left = 0
  private t = 0
  private list: Strand[] = []
  private readonly solids: { bone: number; go: Moving }[]
  constructor(readonly grown: Grown) {
    this.go = new Float32Array((grown.rows.length / 3) * grown.k * 12)
    this.faces = new Float64Array(grown.long.length * (N + 1) * 4)
    this.turns = new Float64Array(grown.long.length * (N + 1) * 4)
    this.solids = grown.solids.map((s) => ({ bone: BONES.indexOf(s.bone), go: new Moving(Solid.from(s.raw)) }))
  }
  private size = 1
  private built = 0
  private readonly near = new Float64Array(6)
  private ask(x: number, y: number, z: number, o: Float64Array) {
    let least = 9
    for (const s of this.solids) {
      if (s.go.beyond(x, y, z)) continue
      const d = s.go.off(x, y, z, this.near)
      if (d >= least) continue
      least = d
      o.set(this.near)
    }
    return least
  }
  private readonly solid = (x: number, y: number, z: number, o: Float64Array, i: number) => {
    let least = this.ask(x, y, z, o)
    if (least === 9) return 9
    o[6] = among(y, this.y, this.size)
    this.faces.set([o[0], o[1], o[2], o[0] * x + o[1] * y + o[2] * z - least], (this.guide * (N + 1) + i) * 4)
    // (a hair is a line and not its points: where the middle of a piece is in something, both its ends are, by as much)
    const { mids } = this
    const q = this.list[this.guide]
    if (i === 1) mids.fill(9)
    if (i < q.n && i > 1 && least < q.l) {
      const [e, k] = [3 * i, 7 * (i + 1)]
      mids[k] = this.ask((x + q.x[e + 3]) / 2, (y + q.x[e + 4]) / 2, (z + q.x[e + 5]) / 2, this.mid6)
      mids.set(this.mid6, k + 1)
    }
    for (const k of [7 * i, 7 * (i + 1)])
      if (mids[k] < least) {
        least = mids[k]
        for (let t = 0; t < 6; t++) o[t] = mids[k + 1 + t]
      }
    return least - Math.max(pileAt(i, y, this.y, this.size, 1), this.thick * Math.min(1, i / 2)) * 0.9
  }
  /** of the guide that asks: how far the middle before each point is from what it is by, the way out there and how that goes */
  private readonly mids = new Float64Array(7 * (N + 2)).fill(9)
  private readonly mid6 = new Float64Array(6)
  private y = 0
  /** of the guide that asks */
  private thick = 0
  private guide = 0
  /** what each point of each guide was by when it asked last: the drawn hairs beside it lie on that too */
  private readonly faces: Float64Array
  private readonly mid = new Vector3()
  /** How far a place of the world is from the head. */
  away = (x: number, y: number, z: number) => Math.hypot(x - this.mid.x, y - this.mid.y, z - this.mid.z)
  private readonly m = new Matrix4()
  private place(s: Skeleton, still: boolean) {
    for (const q of this.solids) q.go.place(this.m.multiplyMatrices(s.bones[q.bone].matrixWorld, s.boneInverses[q.bone]), still)
    const b = BONES.indexOf('head')
    this.m.multiplyMatrices(s.bones[b].matrixWorld, s.boneInverses[b])
    this.size = this.m.getMaxScaleOnAxis()
    H.setFromRotationMatrix(this.m2.extractRotation(this.m))
    this.y = this.mid.fromArray(this.grown.mid).applyMatrix4(this.m).y
  }
  private readonly m2 = new Matrix4()
  /** Somebody is drawn who was not stepped: as it was made, with the head. */
  follow(s: Skeleton) {
    if (this.fresh) this.put(s)
  }
  private put(s: Skeleton) {
    this.place(s, true)
    const { guides, from, long, curl, pieces, thick } = this.grown
    const b = this.size
    // (a taller one has longer hair)
    if (Math.abs(this.built - b) > 1e-4) [this.built, this.list, this.was] = [b, Array.from(long, (l, g) => strand(pieces[g], l * b, curl && !thick[g] ? [curl[0] * b, curl[1] * b] : null, 0)), 0]
    for (const [g, q] of this.list.entries()) {
      const pts = Array.from({ length: q.n + 1 }, (_, i) => A.fromArray(guides, (g * (N + 1) + i) * 3).applyMatrix4(this.m).toArray() as V3) // prettier-ignore
      q.root.set(pts[0])
      q.from.set(A.fromArray(from, g * 3).applyMatrix4(this.m).toArray()) // prettier-ignore
      q.put((i) => pts[i])
    }
    this.fresh = false
    this.faces.fill(0)
    this.tell()
    // (until it is stepped it goes with the head)
    this.fresh = true
  }
  /** One frame, after the pose and its matrices. `wind`: metres a second, each second. */
  step(s: Skeleton, dt: number, wind: Vector3) {
    if (this.fresh) this.put(s)
    const h = Math.min(0.25, this.left + Math.max(0, dt))
    // (while all but breathes, every second frame is enough)
    if (h < 1 / 240 || (h < 1 / 35 && this.calm && !wind.lengthSq() && !this.fresh && this.stays(s))) {
      this.left = h
      return
    }
    this.left = 0
    this.t += h
    this.place(s, this.fresh)
    this.fresh = false
    const [falls, keeps, air, hard, solid] = [much('gravity'), much('inertia'), much('air'), much('stiff'), on('contact')]
    const blows = much('wind') * wind.length()
    const wet = on('wet') ? this.wet : 0
    if (Math.abs(wet - this.was) > 0.02 || (wet === 0) !== (this.was === 0)) {
      const w = wetHair(HAIR, (this.was = wet))
      for (const q of this.list) [q.EI, q.GJ, q.kg] = [bendOf(w), twistOf(w), weighs(w)]
    }
    const ei = bendOf(wetHair(HAIR, this.was)) * hard
    const { guides, from, thick } = this.grown
    for (const [g, q] of this.list.entries()) {
      A.fromArray(guides, g * (N + 1) * 3).applyMatrix4(this.m)
      B.fromArray(from, g * 3).applyMatrix4(this.m)
      // (the head jumped to another place: the hair is there with it)
      if (Math.hypot(A.x - q.root[0], A.y - q.root[1], A.z - q.root[2]) > 0.5) {
        this.put(s)
        this.fresh = false
        return
      }
      q.root.set([A.x, A.y, A.z])
      q.from.set([B.x, B.y, B.z])
      q.EI = ei
      q.keeps = on('length')
      q.g = G * falls
      q.rub = RUB
      q.air = AIR * air
      if (keeps < 1) for (let i = 0; i < q.v.length; i++) q.v[i] *= keeps
      const gust = blows && q.air ? blows * (0.85 + 0.25 * Math.sin(this.t * 5.1 + g * 0.7) + 0.15 * Math.sin(this.t * 11.3 + g * 1.9)) : 0
      for (let a = 0; a < 3; a++) q.wind[a] = gust ? (wind.getComponent(a) / wind.length()) * gust : 0
      ;[this.thick, this.guide] = [thick[g] * this.size, g]
      q.step(h, solid ? this.solid : undefined)
    }
    this.calm = this.list.every((q) => q.v.every((v) => Math.abs(v) < CALM))
    this.tell()
  }
  private calm = false
  /** The head has not moved by half a millimetre since the last step. */
  private stays(s: Skeleton) {
    const b = BONES.indexOf('head')
    const [a, e] = [this.m2.multiplyMatrices(s.bones[b].matrixWorld, s.boneInverses[b]).elements, this.m.elements]
    for (let k = 0; k < 16; k++) if (Math.abs(a[k] - e[k]) > (k < 12 ? 0.003 : 0.002)) return false
    return true
  }
  /** What the drawing needs: at each point of each row, how it turned and where to. */
  private tell() {
    const { k: K, guides, rows, thick } = this.grown
    const turns = this.turns
    for (const [g, q] of this.list.entries())
      // how each point turned, by the way through it; between two points, between their turns
      for (let i = 0; i <= q.n; i++) {
        const [j0, j1, t] = [Math.max(0, i - 1), Math.min(q.n, i + 1), (g * (N + 1) + i) * 4]
        const [r0, r1] = [(g * (N + 1) + j0) * 3, (g * (N + 1) + j1) * 3]
        A.set(guides[r1] - guides[r0], guides[r1 + 1] - guides[r0 + 1], guides[r1 + 2] - guides[r0 + 2]).normalize().applyQuaternion(H) // prettier-ignore
        B.set(q.x[3 * j1] - q.x[3 * j0], q.x[3 * j1 + 1] - q.x[3 * j0 + 1], q.x[3 * j1 + 2] - q.x[3 * j0 + 2]).normalize()
        Q.setFromUnitVectors(A, B)
        // (on the head a loose hair's neighbours are where the head has them; only further down do they turn about it)
        if (!thick[g]) Q.slerp(STILL, 1 - smooth(0.05, 0.2, (i * q.l) / this.size))
        Q.multiply(H)
        const sign = i && Q.x * turns[t - 4] + Q.y * turns[t - 3] + Q.z * turns[t - 2] + Q.w * turns[t - 1] < 0 ? -1 : 1
        ;[turns[t], turns[t + 1], turns[t + 2], turns[t + 3]] = [Q.x * sign, Q.y * sign, Q.z * sign, Q.w * sign]
      }
    for (let r = 0; r < rows.length / 3; r++) {
      const [g, from, to] = [rows[r * 3], rows[r * 3 + 1], rows[r * 3 + 2]]
      const q = g < 0 ? null : this.list[g]
      for (let k = 0; k < K; k++) {
        const at = (r * 3 * K + k) * 4
        const off = at + K * 4
        if (q) {
          const u = mix(from, to, k / (K - 1)) * q.n
          const i = Math.min(q.n - 1, Math.floor(u))
          const [o, t, f] = [(g * (N + 1) + i) * 3, (g * (N + 1) + i) * 4, u - i]
          Q.set(mix(turns[t], turns[t + 4], f), mix(turns[t + 1], turns[t + 5], f), mix(turns[t + 2], turns[t + 6], f), mix(turns[t + 3], turns[t + 7], f)).normalize() // prettier-ignore
          A.set(mix(guides[o], guides[o + 3], f), mix(guides[o + 1], guides[o + 4], f), mix(guides[o + 2], guides[o + 5], f)).applyQuaternion(Q).multiplyScalar(this.size) // prettier-ignore
          for (let a = 0; a < 3; a++) this.go[off + a] = mix(q.x[3 * i + a], q.x[3 * i + 3 + a], f) - A.getComponent(a)
          // (between two points the face turns from the one's to the other's, where both are by something)
          const [f0, f1, e] = [(g * (N + 1) + i) * 4, (g * (N + 1) + i + 1) * 4, off + K * 4]
          const F = this.faces
          const by = !i || !(F[f0] || F[f0 + 1] || F[f0 + 2]) ? 1 : !(F[f1] || F[f1 + 1] || F[f1 + 2]) ? 0 : f
          for (let a = 0; a < 4; a++) this.go[e + a] = mix(F[f0 + a], F[f1 + a], by)
          const size = Math.hypot(this.go[e], this.go[e + 1], this.go[e + 2])
          for (let a = 0; a < 4; a++) this.go[e + a] /= size > 0.3 ? size : 1
        } else {
          // (short hair, and what is gathered on the head, goes as the head goes)
          Q.copy(H)
          for (let a = 0; a < 3; a++) this.go[off + a] = this.m.elements[12 + a]
        }
        this.go[at] = Q.x
        this.go[at + 1] = Q.y
        this.go[at + 2] = Q.z
        this.go[at + 3] = Q.w
        this.go[off + 3] = this.size
      }
    }
    this.told++
  }
  private readonly turns: Float64Array
  /** counts what was told: the drawing sends it on when it changed */
  told = 0
  /** Where a drawn hair's point is now (the world's), for a test. */
  point(i: number, k: number): V3 {
    const { at, of, k: K } = this.grown
    const o = (i * K + k) * 4
    const p: V3 = [0, 0, 0]
    const [a, b] = [of[i * 3], of[i * 3 + 1]].map((g): V3 => {
      const q = (g * 3 * K + k) * 4
      A.fromArray(at, o).applyQuaternion(Q.fromArray(this.go, q)).multiplyScalar(this.size) // prettier-ignore
      return [A.x + this.go[q + K * 4], A.y + this.go[q + K * 4 + 1], A.z + this.go[q + K * 4 + 2]]
    })
    // (as the drawing does)
    const z = of[i * 3 + 2]
    const w = mix(z, z < 0.5 ? 0 : 1, smooth(PART[0], PART[1], Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])))
    for (let t = 0; t < 3; t++) p[t] = mix(a[t], b[t], w)
    const out: V3 = [0, 0, 0]
    for (const [g, much] of [
      [of[i * 3], 1 - w],
      [of[i * 3 + 1], w],
    ]) {
      const f = (g * 3 * K + 2 * K + k) * 4
      const [u, v, n, far] = this.go.subarray(f, f + 4)
      const more = Math.max(0, far + CLOSE - (u * p[0] + v * p[1] + n * p[2])) * smooth(0.04, 0.15, k / (K - 1)) * much
      if (u || v || n) for (const [t, c] of [u, v, n].entries()) out[t] += c * more
    }
    for (let t = 0; t < 3; t++) p[t] += out[t]
    return p
  }
  /** How deep a place of the world is in the person (metres; under 0: out of them). */
  deep(p: V3) {
    return -Math.min(...this.solids.map((s) => s.go.off(p[0], p[1], p[2], this.near)))
  }
  /** For a test: how far each tip is from where it would be were it stiff, the longest any guide is of what it is, the deepest it is in the body. */
  look() {
    const { guides } = this.grown
    const tips = this.list.map((q, g) => A.fromArray(guides, (g * (N + 1) + q.n) * 3).applyMatrix4(this.m).negate().add(B.fromArray(q.x, q.n * 3)).clone()) // prettier-ignore
    let [long, deep] = [0, 0]
    for (const q of this.list)
      for (let i = 0; i < q.n; i++) {
        long = Math.max(long, Math.hypot(q.x[3 * i + 3] - q.x[3 * i], q.x[3 * i + 4] - q.x[3 * i + 1], q.x[3 * i + 5] - q.x[3 * i + 2]) / q.l)
        deep = Math.max(deep, this.deep([q.x[3 * i + 3], q.x[3 * i + 4], q.x[3 * i + 5]]))
      }
    return { tips, long, deep }
  }
}
