import { Bone, Vector3, type Matrix4, type Skeleton } from 'three'
import { BONES, type Bone as BoneName } from '../bones'
import { smooth, type V3 } from '../sdf'
import { G } from '../../physics/formulas'
import { much, on } from '../../physics/switch'

// Long hair, tails and plaits. Round the head hang strands, each a chain of a few points from where the hair leaves the head
// down to its tip: a point goes on when the head stops (its inertia), falls back under what it hangs from (its weight), is
// held by the air, and stays as far from the one over it as it grew. The head, the neck and the shoulders are solid. Where a
// strand went is one bone, and the shader bends every corner of the hair by the two strands beside it (draw.ts: aW), by
// how far down it is: the roots hardly, the tips all the way. One draw stays one draw.

/** strands in a ring, and points down each */
const RING = 12
const DOWN = 3
const STEP = 1 / 120
/** the shortest that hangs (metres): a bun sits */
const SHORT = 0.05
/** how much slower than freely it swings: hairs rub on each other, and the air between them goes along with the head */
const DRAG = 0.5
const ALONG = 0.8
/** how much of what its neighbours do a strand does too, in a step */
const TOGETHER = 0.012

const B = (n: BoneName) => BONES.indexOf(n)
/** what is solid under it, and how round (a middle body's metres): the head by itself */
const SOLID = [[B('neck'), B('head'), 0.045], [B('spine'), B('neck'), 0.085], [B('armL'), B('armR'), 0.045], [B('armL'), B('elbowL'), 0.038], [B('armR'), B('elbowR'), 0.038]] as const // prettier-ignore
const SKULL = 0.082
const MANY = SOLID.length + 1

type Strand = {
  /** each point as it was sculpted (the first: where it hangs from), the bones it goes with, how far down it is */
  at: Vector3[]
  bones: [number, number][][]
  down: number[]
  /** where each was told to be in the last frame and in this, and where it is and was */
  from: Vector3[]
  to: Vector3[]
  x: Vector3[]
  v: Vector3[]
  /** how near to each solid a point may come: as near as it was sculpted */
  near: number[]
}
const ringOf = (a: number) => ((a / (Math.PI * 2)) * RING + RING) % RING
const [Q, P0, W, F, M, DROP] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()]

export class Locks {
  readonly bones: Bone[] = []
  private readonly strands: (Strand | null)[]
  private left = 0
  private t = 0
  fresh = true
  private constructor(
    strands: (Strand | null)[],
    private readonly mid: Vector3,
    private readonly size: number,
  ) {
    this.strands = strands
    for (const _ of strands) {
      const b = new Bone()
      b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false
      b.matrixWorld.makeScale(0, 0, 0)
      this.bones.push(b)
    }
  }
  /** Tells of what hangs. `at`: corners; `P`, `BI`, `BW`: the whole mesh; `loose`: how free a corner is; `share`: which two
   *  strands move it and how much, written here (the first is bone `first`). Null: none of it is long enough. */
  static of(
    at: number[],
    P: Float32Array,
    BI: Uint8Array,
    BW: Uint8Array,
    axis: V3,
    loose: (x: number, y: number, z: number) => number,
    share: Uint8Array,
    first: number,
    joints: Record<BoneName, readonly number[]>,
    /** a head against the middle one */
    size: number,
  ): Locks | null {
    const free: [v: number, w: number, a: number][] = []
    const own: number[][] = Array.from({ length: RING }, () => [])
    for (const v of at) {
      const w = loose(P[v * 3], P[v * 3 + 1], P[v * 3 + 2])
      if (w <= 0) continue
      const a = ringOf(Math.atan2(P[v * 3] - axis[0], P[v * 3 + 2] - axis[2]))
      free.push([v, w, a])
      own[Math.round(a) % RING].push(v)
    }
    const ends = own.map((l) => l.reduce(([lo, hi], v) => [Math.min(lo, P[v * 3 + 1]), Math.max(hi, P[v * 3 + 1])], [Infinity, -Infinity]))
    const hangs = ends.map(([lo, hi]) => hi - lo > SHORT * size)
    if (!hangs.some(Boolean)) return null
    const mid = new Vector3(...axis)
    const rest = solidsAt((b) => Q.fromArray(joints[BONES[b]] as number[]), mid, size)
    const strands = own.map((l, j): Strand | null => {
      if (!hangs[j]) return null
      const [lo, hi] = ends[j]
      const [points, bones]: [Vector3[], [number, number][][]] = [[], []]
      for (let k = 0; k <= DOWN; k++) {
        const y = hi - ((hi - lo) * k) / DOWN
        // (the middle of the hair that is so far down, and the bones of the corner nearest to it)
        const by = l.map((v) => Math.abs(P[v * 3 + 1] - y))
        const best = Math.min(...by)
        const some = l.filter((_, i) => by[i] < best + (hi - lo) / (DOWN * 4))
        const p = new Vector3()
        for (const v of some) p.add(Q.fromArray(P, v * 3))
        points.push(p.divideScalar(some.length).setY(y))
        const v = some.reduce((a, b) => (Q.fromArray(P, a * 3).distanceToSquared(p) < P0.fromArray(P, b * 3).distanceToSquared(p) ? a : b))
        bones.push([0, 1, 2, 3].map((a): [number, number] => [BI[v * 4 + a], BW[v * 4 + a] / 255]).filter((q) => q[1] > 0))
      }
      const down = points.map((_, k) => points.slice(1, k + 1).reduce((s, p, i) => s + p.distanceTo(points[i]), 0))
      const made = () => points.map(() => new Vector3())
      return { at: points, bones, down, from: made(), to: made(), x: made(), v: made(), near: points.flatMap((p) => rest.map((s) => Math.min(0.006 * size, outOf(p, s)))) }
    })
    for (const [v, w, a] of free) {
      const i = Math.floor(a) % RING
      const j = (i + 1) % RING
      const t = hangs[i] && hangs[j] ? a - Math.floor(a) : hangs[j] ? 1 : 0
      const by = (k: number) => (hangs[k] ? Math.max(0, Math.min(1, (ends[k][1] - P[v * 3 + 1]) / (ends[k][1] - ends[k][0]))) * w * 255 : 0)
      share[v * 4] = Math.round(by(i) * (1 - t))
      share[v * 4 + 1] = Math.round(by(j) * t)
      share[v * 4 + 2] = first + i
      share[v * 4 + 3] = first + j
    }
    return new Locks(strands, mid, size)
  }
  /** One frame, after the pose and its matrices. `skin`: a bone's way from where it was sculpted. `wind`: metres a second, each second. */
  step(s: Skeleton, dt: number, wind: Vector3, skin: (b: number) => Matrix4) {
    const steps = Math.floor((this.left = Math.min(0.08, this.left + Math.max(0, dt))) / STEP)
    this.left -= steps * STEP
    if (!steps && !this.fresh) return
    this.t += steps * STEP
    const size = s.bones[0].matrixWorld.getMaxScaleOnAxis()
    const [falls, keeps, air, whole, solid] = [much('gravity'), much('inertia'), much('air'), on('length'), on('contact')]
    const blows = wind.lengthSq() > 0 ? much('wind') : 0
    const head = skin(B('head'))
    // hair falls towards the ground when the head bends, half way (it is held by the rest of it); not of one who lies
    const e = head.elements
    DROP.set(e[4], e[5], e[6]).normalize()
    DROP.y -= 1
    DROP.multiplyScalar(0.45 * smooth(0.5, 0.9, s.bones[0].matrixWorld.elements[5] / size) * size)
    const solids = solidsAt((b) => Q.setFromMatrixPosition(s.bones[b].matrixWorld), W.copy(this.mid).applyMatrix4(head), this.size * size)
    for (const r of this.strands) {
      if (!r) continue
      for (let k = 0; k <= DOWN; k++) {
        r.from[k].copy(r.to[k])
        r.to[k].copy(DROP).multiplyScalar(r.down[k])
        for (const [b, w] of r.bones[k]) r.to[k].addScaledVector(Q.copy(r.at[k]).applyMatrix4(skin(b)), w)
      }
      if (this.fresh || r.to[0].distanceTo(r.from[0]) > 0.5)
        for (let k = 0; k <= DOWN; k++) {
          r.from[k].copy(r.to[k])
          r.x[k].copy(r.to[k])
          r.v[k].set(0, 0, 0)
        }
    }
    const force = wind.length()
    const stays = keeps ** (STEP * 60)
    for (let n = 1; n <= steps; n++) {
      const u = n / steps
      for (const [j, r] of this.strands.entries()) {
        if (!r) continue
        // (what the air between the hairs goes along with)
        M.copy(r.to[0])
          .sub(r.from[0])
          .multiplyScalar(ALONG / (steps * STEP))
        r.x[0].copy(r.from[0]).lerp(r.to[0], u)
        for (let k = 1; k <= DOWN; k++) {
          const [x, v] = [r.x[k], r.v[k]]
          const long = r.down[k] * size
          // (it swings as long as it is)
          const own = Math.min(260, (1.5 * G * falls) / Math.max(0.05, long))
          F.copy(r.from[k]).lerp(r.to[k], u)
          if (!keeps) {
            // (nothing stays behind: it goes as it is told)
            x.addScaledVector(r.to[k], 1 / steps).addScaledVector(r.from[k], -1 / steps)
          }
          v.multiplyScalar(stays)
          F.sub(x).multiplyScalar(own)
          if (air) F.addScaledVector(Q.copy(v).sub(M), -DRAG * air * Math.sqrt((1.5 * G) / Math.max(0.05, long)))
          if (blows) {
            // (no gust is the same on two of them, and the tips stand out to it)
            const [a, b] = [this.t * 7.3 + j * 2.1, this.t * 11.7 + j * 4.7]
            const g = blows * (0.35 + (0.65 * k) / DOWN) * (0.8 + 0.3 * Math.sin(a) + 0.25 * Math.sin(b))
            F.addScaledVector(wind, g)
            F.add(Q.set(-wind.z, 0.35 * force * Math.sin(a * 0.7 + k), wind.x).multiplyScalar(0.3 * g * Math.sin(b * 0.6 + j)))
          }
          const near = this.beside(j, k)
          if (near) v.addScaledVector(Q.copy(near).sub(v), TOGETHER)
          v.addScaledVector(F, STEP)
          P0.copy(x)
          x.addScaledVector(v, STEP)
          for (const [q, c] of solid ? solids.entries() : []) {
            const into = r.near[k * MANY + q] * size - outOf(x, c)
            if (into > 0) x.addScaledVector(OUT, into)
          }
          if (whole) {
            // (from the one over it as far as it grew: the lower one goes)
            const far = (r.down[k] - r.down[k - 1]) * size
            const d = Q.copy(x)
              .sub(r.x[k - 1])
              .length()
            if (d > far) x.copy(r.x[k - 1]).addScaledVector(Q, far / d)
          }
          v.copy(x).sub(P0).divideScalar(STEP)
        }
      }
    }
    for (const [j, r] of this.strands.entries()) {
      if (!r) continue
      // the way of each point from where it was told to be; between them one smooth bend: o3·s + s(1−s)·(A + B(1−2s))
      const o = this.bones[j].matrixWorld.elements
      for (let t = 0; t < 3; t++) {
        const [a, b, c] = [1, 2, 3].map((k) => r.x[k].getComponent(t) - r.to[k].getComponent(t) + DROP.getComponent(t) * r.down[k])
        const [p, q] = [4.5 * (a - c / 3), 4.5 * (b - (2 * c) / 3)]
        o[t] = (p + q) / 2
        o[4 + t] = 1.5 * (p - q)
        o[12 + t] = c
      }
    }
    this.fresh = false
    this.seen = { solids, size }
  }
  private seen: { solids: Solid[]; size: number } | null = null
  /** For a test: how far each tip is from where it was told to be, the longest any strand is of what it grew to, and the deepest
   *  any is in the head or the body, more than it was sculpted (metres). */
  look() {
    const { solids, size } = this.seen ?? { solids: [], size: 1 }
    const all = this.strands.flatMap((r) => r ?? [])
    const tips = all.map((r) => r.x[DOWN].clone().sub(r.to[DOWN]))
    const long = Math.max(...all.map((r) => r.x.slice(1).reduce((s, p, k) => s + p.distanceTo(r.x[k]), 0) / (r.down[DOWN] * size)))
    const deep = Math.max(0, ...all.flatMap((r) => r.x.slice(1).flatMap((p, k) => solids.map((c, q) => r.near[(k + 1) * MANY + q] * size - outOf(p, c)))))
    return { tips, long, deep }
  }
  /** How the strands beside it go, at the same height. */
  private beside(j: number, k: number): Vector3 | null {
    const [a, b] = [this.strands[(j + RING - 1) % RING], this.strands[(j + 1) % RING]]
    if (!a || !b) return (a ?? b)?.v[k] ?? null
    return W.copy(a.v[k]).add(b.v[k]).multiplyScalar(0.5)
  }
}

type Solid = { a: Vector3; d: Vector3; k: number; r: number }
const OUT = new Vector3()
function solidsAt(at: (b: number) => Vector3, mid: Vector3, size: number): Solid[] {
  const out: Solid[] = [{ a: mid.clone(), d: new Vector3(), k: 0, r: SKULL * size }]
  for (const [p, q, r] of SOLID) {
    const a = at(p).clone()
    const d = at(q).clone().sub(a)
    out.push({ a, d, k: 1 / Math.max(1e-9, d.lengthSq()), r: r * size })
  }
  return out
}
/** how far a place is from its skin (`OUT`: the way out of it) */
function outOf(x: Vector3, c: Solid): number {
  OUT.copy(x).sub(c.a)
  OUT.addScaledVector(c.d, -Math.min(1, Math.max(0, OUT.dot(c.d) * c.k)))
  const l = OUT.length() || 1e-6
  OUT.divideScalar(l)
  return l - c.r
}
