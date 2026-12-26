import { Bone, Matrix4, Skeleton, Vector3 } from 'three'
import { BONES } from '../bones'
import { smooth, type V3 } from '../sdf'

// What hangs from a person swings: long hair, tails and plaits, a skirt's hem, a coat's tails. Round the neck and round
// the hips stand eight strands each; the tip of a strand lags behind the place its corner is carried to and swings back,
// and the shader adds a corner's share of the two strands beside it (draw.ts: aW). One draw stays one draw.

/** strands in a ring */
const RING = 8
const STEP = 1 / 120
type Kind = 'hair' | 'cloth'
type Strand = {
  /** the corner whose way it follows, as sculpted, and its bones */
  at: Vector3
  root: Vector3
  bones: [number, number][]
  /** where it hangs from: a bone of its own */
  from: number
  kind: Kind
  /** the ring's own middle */
  mid: number
  long: number
  /** how far it may go */
  most: number
  home: Vector3
  last: Vector3
  off: Vector3
  v: Vector3
}
const LEGS = (['L', 'R'] as const).map((s) => (['thigh', 'knee', 'ankle'] as const).map((b) => BONES.indexOf(`${b}${s}`)))
const ringOf = (a: number) => ((a / (Math.PI * 2)) * RING + RING) % RING

/** The strands of one person, made as their mesh is. */
export class Sway {
  private strands: (Strand | null)[] = []
  private left = 0
  private fresh = true
  /** wind (metres a second each second, the world's) */
  wind = new Vector3()
  /** how much of the swing is seen (0: none) */
  much = 1
  readonly bones: Bone[] = []
  constructor(
    /** a corner's share: how much of the strand before it and after it, and which */
    readonly share: Uint8Array,
  ) {}
  /** Tells of what hangs. `at`: corners; `P`, `BI`, `BW`: the whole mesh. */
  add(kind: Kind, at: number[], P: Float32Array, BI: Uint8Array, BW: Uint8Array, axis: V3, loose: (x: number, y: number, z: number) => number) {
    const S = this.share
    const first = this.strands.length
    const low: { y: number; v: number; top: number }[] = Array.from({ length: RING }, () => ({ y: Infinity, v: -1, top: -Infinity }))
    const free: [number, number][] = []
    for (const v of at) {
      const w = loose(P[v * 3], P[v * 3 + 1], P[v * 3 + 2])
      if (w <= 0) continue
      free.push([v, w])
      const l = low[Math.round(ringOf(Math.atan2(P[v * 3] - axis[0], P[v * 3 + 2] - axis[2]))) % RING]
      const y = P[v * 3 + 1]
      if (y < l.y) [l.y, l.v] = [y, v]
      if (y > l.top) l.top = y
    }
    // (a bun sits; only what is long enough hangs)
    const hangs = low.map((l) => l.v >= 0 && l.top - l.y > (kind === 'hair' ? 0.07 : 0.05))
    if (!hangs.some(Boolean)) return
    for (const [j, l] of low.entries()) {
      if (!hangs[j]) {
        this.strands.push(null)
        continue
      }
      const v = l.v
      const p = new Vector3(P[v * 3], P[v * 3 + 1], P[v * 3 + 2])
      const long = l.top - l.y
      this.strands.push({
        at: p,
        root: new Vector3(p.x, l.top, p.z),
        bones: [0, 1, 2, 3].map((a): [number, number] => [BI[v * 4 + a], BW[v * 4 + a] / 255]).filter((q) => q[1] > 0),
        from: BONES.indexOf(kind === 'hair' ? 'head' : 'hips'),
        kind,
        mid: axis[2],
        long,
        most: Math.min(kind === 'hair' ? 0.075 : 0.06, long * 0.32),
        home: new Vector3(),
        last: new Vector3(),
        off: new Vector3(),
        v: new Vector3(),
      })
    }
    for (const [v, w] of free) {
      const a = ringOf(Math.atan2(P[v * 3] - axis[0], P[v * 3 + 2] - axis[2]))
      const i = Math.floor(a) % RING
      const j = (i + 1) % RING
      const t = a - Math.floor(a)
      // (as a rod held at its top: the further down the more, and more than that)
      const by = (k: number) => {
        if (!hangs[k]) return 0
        const l = low[k]
        const d = Math.max(0, Math.min(1, (l.top - P[v * 3 + 1]) / (l.top - l.y)))
        return d * (0.35 + 0.65 * d) * w * 255
      }
      S[v * 4] = Math.round(by(i) * (hangs[j] ? 1 - t : 1))
      S[v * 4 + 1] = Math.round(by(j) * (hangs[i] ? t : 1))
      S[v * 4 + 2] = BONES.length + first + i
      S[v * 4 + 3] = BONES.length + first + j
    }
  }
  /** The bones the shader reads the strands from: they carry only a way to go, no turn. */
  bonesNow(): Bone[] {
    for (const _ of this.strands) {
      const b = new Bone()
      b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false
      b.matrixWorld.makeScale(0, 0, 0)
      this.bones.push(b)
    }
    return this.bones
  }
  get some() {
    return this.bones.length > 0
  }
  /** Still, where it was sculpted (after a jump to another place). */
  reset() {
    this.fresh = true
  }
  private readonly m = new Matrix4()
  private readonly n = new Matrix4()
  private readonly t = new Vector3()
  private readonly q = new Vector3()
  private readonly w = new Vector3()
  private readonly legs = [new Vector3(), new Vector3(), new Vector3()]
  /** A leg under the cloth pushes it out: the hem goes round whatever leg stands behind it. */
  private clear(r: Strand, s: Skeleton, off: Vector3, mid: Matrix4, size: number) {
    const { q, legs } = this
    const inside = this.n.copy(mid).invert()
    const tip = this.t.copy(r.home).add(off).applyMatrix4(inside)
    // (as the hips are turned; the way this strand looks)
    const [dx, dz] = [r.at.x, r.at.z - r.mid]
    const l = Math.hypot(dx, dz) || 1
    const [ux, uz] = [dx / l, dz / l]
    const own = tip.x * ux + (tip.z - r.mid) * uz
    let push = 0
    for (const leg of LEGS) {
      for (const [k, b] of leg.entries()) legs[k].setFromMatrixPosition(s.bones[b].matrixWorld).applyMatrix4(inside)
      // where the leg is at the hem's height, and further up (the cloth there goes out only by its own share)
      for (const up of [0, 0.08, 0.16, 0.24]) {
        const d = 1 - up / r.long
        if (d < 0.35) break
        const y = tip.y + up
        const k = y > legs[1].y ? 0 : 1
        if (y < legs[2].y - 0.05) continue
        const [a, b] = [legs[k], legs[k + 1]]
        const t = Math.max(0, Math.min(1, (a.y - y) / Math.max(1e-4, a.y - b.y)))
        q.copy(a).lerp(b, t)
        q.z -= r.mid
        const side = Math.abs(q.x * uz - q.z * ux)
        const need = q.x * ux + q.z * uz + (k ? 0.08 : 0.088) - (own - ((own - 0.14) * up) / r.long)
        push = Math.max(push, (need * smooth(0.3, 0.16, side)) / (d * (0.35 + 0.65 * d)))
      }
    }
    if (push <= 0) return
    q.set(ux * push, 0, uz * push).transformDirection(mid)
    off.addScaledVector(q, push * size)
  }
  /** One frame, after the pose and its matrices. `seated` 0 to 1: a skirt then lies on the legs. */
  step(s: Skeleton, dt: number, seated = 0) {
    if (!this.some) return
    const { m, q, w } = this
    const steps = Math.floor((this.left = Math.min(0.08, this.left + Math.max(0, dt))) / STEP)
    this.left -= steps * STEP
    const size = s.bones[0].matrixWorld.getMaxScaleOnAxis()
    for (const [j, r] of this.strands.entries()) {
      if (!r) continue
      r.last.copy(r.home)
      r.home.set(0, 0, 0)
      for (const [b, k] of r.bones) r.home.addScaledVector(q.copy(r.at).applyMatrix4(m.multiplyMatrices(s.bones[b].matrixWorld, s.boneInverses[b])), k)
      const top = w.copy(r.root).applyMatrix4(m.multiplyMatrices(s.bones[r.from].matrixWorld, s.boneInverses[r.from]))
      // hair falls towards the ground when the head bends, half way (it is held by the rest of it)
      const pull = new Vector3()
      if (r.kind === 'hair') {
        pull.copy(top).sub(r.home)
        const long = pull.length()
        pull.set(top.x, top.y - long, top.z).sub(r.home)
        const up = s.bones[0].matrixWorld.elements[5] / size
        pull.multiplyScalar(0.45 * smooth(0.5, 0.9, up))
      }
      const jump = q.copy(r.home).sub(r.last)
      if (this.fresh || jump.length() > 0.5) {
        r.off.copy(pull)
        r.v.set(0, 0, 0)
        jump.set(0, 0, 0)
      }
      const most = r.most * size * (r.kind === 'cloth' ? 1 - 0.85 * seated : 1)
      // (hair swings as long as it is, cloth stops sooner)
      const own = Math.min(260, (9.8 / Math.max(0.05, r.long * size)) * (r.kind === 'hair' ? 1.5 : 6))
      const drag = 2 * Math.sqrt(own) * (r.kind === 'hair' ? 0.24 : 0.42)
      // the way into the body: there it may hardly go
      const mid = m.multiplyMatrices(s.bones[r.from].matrixWorld, s.boneInverses[r.from])
      const inward = w
        .set(0, r.at.y, r.kind === 'hair' ? -0.02 : 0)
        .applyMatrix4(mid)
        .sub(r.home)
      inward.y *= 0.3
      inward.normalize()
      for (let k = 0; k < steps; k++) {
        r.off.addScaledVector(jump, -1 / steps)
        r.v.x += (own * (pull.x - r.off.x) - drag * r.v.x + this.wind.x) * STEP
        r.v.y += (own * (pull.y - r.off.y) - drag * r.v.y + this.wind.y) * STEP
        r.v.z += (own * (pull.z - r.off.z) - drag * r.v.z + this.wind.z) * STEP
        r.off.addScaledVector(r.v, STEP)
        const into = r.off.dot(inward) - most * 0.12
        if (into > 0) {
          r.off.addScaledVector(inward, -into)
          const vi = r.v.dot(inward)
          if (vi > 0) r.v.addScaledVector(inward, -vi)
        }
        const far = r.off.length()
        if (far > most) {
          r.off.multiplyScalar(most / far)
          r.v.multiplyScalar(0.9)
        }
      }
      if (!steps) r.home.copy(r.last)
      w.copy(r.off)
      if (r.kind === 'cloth' && seated < 0.5) this.clear(r, s, w, mid, size)
      const e = this.bones[j].matrixWorld.elements
      e[12] = w.x * this.much
      e[13] = w.y * this.much
      e[14] = w.z * this.much
    }
    this.fresh = false
  }
}
