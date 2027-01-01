import { Bone, Matrix4, Skeleton, Vector3 } from 'three'
import { BONES } from '../bones'
import { smooth, type V3 } from '../sdf'
import { Cage, type Hung } from './cage'
import { Cuffs, type Tube } from './cuff'
import { G } from '../../physics/formulas'
import { on } from '../../physics/switch'

// What hangs from a person swings. A skirt and a coat's tails fall by their own weight (cage.ts); long hair, tails and
// plaits are lighter work: round the neck stand eight strands; the tip of a strand lags behind the place its corner is carried to and swings back,
// and the shader adds a corner's share of the two strands beside it (draw.ts: aW). One draw stays one draw.

/** strands in a ring */
const RING = 8
const STEP = 1 / 120
const STILL = new Vector3()
type Strand = {
  /** the corner whose way it follows, as sculpted, and its bones */
  at: Vector3
  root: Vector3
  bones: [number, number][]
  /** where it hangs from: a bone of its own */
  from: number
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
  add(at: number[], P: Float32Array, BI: Uint8Array, BW: Uint8Array, axis: V3, loose: (x: number, y: number, z: number) => number) {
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
    const hangs = low.map((l) => l.v >= 0 && l.top - l.y > 0.07)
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
        from: BONES.indexOf('head'),
        mid: axis[2],
        long,
        most: Math.min(0.075, long * 0.32),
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
    if (this.cage) this.bones.push(...this.cage.bones)
    if (this.cuffs) this.bones.push(...this.cuffs.bones)
    return this.bones
  }
  get some() {
    return this.bones.length > 0
  }
  /** Still, where it was sculpted (after a jump to another place). */
  reset() {
    this.fresh = true
    this.cage?.reset()
    this.cuffs?.reset()
  }
  private readonly m = new Matrix4()
  private readonly q = new Vector3()
  private readonly w = new Vector3()
  /** What hangs from the hips (its corners' bones are written anew). */
  hang(h: Hung) {
    this.cage = Cage.of(h, BONES.length + this.strands.length)
  }
  /** The open ends of trousers and sleeves, a part each (after `hang`). */
  ends(tubes: Tube[], skin: ArrayLike<number>, joints: Hung['joints'], P: Float32Array, BI: Uint8Array, BW: Uint8Array) {
    this.cuffs = new Cuffs(tubes, skin, joints, P, BI, BW, this.share, BONES.length + this.strands.length + (this.cage?.bones.length ?? 0))
  }
  private cuffs: Cuffs | null = null
  /** the cloth that hangs from the hips, to be measured */
  cage: Cage | null = null
  /** How far what they wear held each of their hands off (the world's metres; left, right). */
  get gives(): Cage['off'] | null {
    return this.cage?.off ?? null
  }
  /** What they sit or lie on, besides the ground: a skirt lies there too. */
  set on(k: 'chair' | 'lie' | null) {
    if (this.cage) this.cage.on = k
  }
  /** Someone drew them without a step: cloth is where the body is all the same. */
  follow(s: Skeleton) {
    this.cage?.follow(s)
  }
  /** One frame, after the pose and its matrices. `near` false: seen from afar, cloth only lies where it should. */
  step(s: Skeleton, dt: number, near = true) {
    this.cage?.step(s, dt, near, this.wind.x, this.wind.y, this.wind.z)
    this.cuffs?.step(s, dt, near)
    if (!this.strands.length || !near) return
    const { m, q, w } = this
    const steps = Math.floor((this.left = Math.min(0.08, this.left + Math.max(0, dt))) / STEP)
    this.left -= steps * STEP
    const size = s.bones[0].matrixWorld.getMaxScaleOnAxis()
    const [falls, keeps, air, ends, solid] = [on('gravity'), on('inertia'), on('air'), on('length'), on('contact')]
    const wind = this.wind.lengthSq() && on('wind') ? this.wind : STILL
    for (const [j, r] of this.strands.entries()) {
      if (!r) continue
      r.last.copy(r.home)
      r.home.set(0, 0, 0)
      for (const [b, k] of r.bones) r.home.addScaledVector(q.copy(r.at).applyMatrix4(m.multiplyMatrices(s.bones[b].matrixWorld, s.boneInverses[b])), k)
      const top = w.copy(r.root).applyMatrix4(m.multiplyMatrices(s.bones[r.from].matrixWorld, s.boneInverses[r.from]))
      // hair falls towards the ground when the head bends, half way (it is held by the rest of it)
      const pull = new Vector3()
      pull.copy(top).sub(r.home)
      const long = pull.length()
      pull.set(top.x, top.y - long, top.z).sub(r.home)
      const up = s.bones[0].matrixWorld.elements[5] / size
      pull.multiplyScalar(0.45 * smooth(0.5, 0.9, up))
      const jump = q.copy(r.home).sub(r.last)
      if (this.fresh || jump.length() > 0.5) {
        r.off.copy(pull)
        r.v.set(0, 0, 0)
        jump.set(0, 0, 0)
      }
      const most = r.most * size
      // (it swings as long as it is)
      const own = falls ? Math.min(260, (G / Math.max(0.05, r.long * size)) * 1.5) : 0
      const drag = air ? 2 * Math.sqrt(own) * 0.24 : 0
      // the way into the body: there it may hardly go
      const mid = m.multiplyMatrices(s.bones[r.from].matrixWorld, s.boneInverses[r.from])
      const inward = w.set(0, r.at.y, -0.02).applyMatrix4(mid).sub(r.home)
      inward.y *= 0.3
      inward.normalize()
      for (let k = 0; k < steps; k++) {
        if (keeps) r.off.addScaledVector(jump, -1 / steps)
        else r.v.set(0, 0, 0)
        r.v.x += (own * (pull.x - r.off.x) - drag * r.v.x + wind.x) * STEP
        r.v.y += (own * (pull.y - r.off.y) - drag * r.v.y + wind.y) * STEP
        r.v.z += (own * (pull.z - r.off.z) - drag * r.v.z + wind.z) * STEP
        r.off.addScaledVector(r.v, STEP)
        const into = r.off.dot(inward) - most * 0.12
        if (into > 0 && solid) {
          r.off.addScaledVector(inward, -into)
          const vi = r.v.dot(inward)
          if (vi > 0) r.v.addScaledVector(inward, -vi)
        }
        const far = r.off.length()
        if (far > most && ends) {
          r.off.multiplyScalar(most / far)
          r.v.multiplyScalar(0.9)
        }
      }
      if (!steps) r.home.copy(r.last)
      w.copy(r.off)
      const e = this.bones[j].matrixWorld.elements
      e[12] = w.x * this.much
      e[13] = w.y * this.much
      e[14] = w.z * this.much
    }
    this.fresh = false
  }
}

/** A person's bones: what hangs is in its place whenever they are drawn, stepped or not. */
export class Dressed extends Skeleton {
  constructor(
    private readonly sway: Sway,
    bones: Bone[],
    inverses: Matrix4[],
  ) {
    super(bones, inverses)
  }
  override update() {
    this.sway?.follow(this)
    super.update()
  }
}
