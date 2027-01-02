import { Bone, Vector3, type Matrix4, type Skeleton } from 'three'
import { BONES, type Bone as BoneName } from '../bones'
import { smooth, type V3 } from '../sdf'
import { G } from '../../physics/formulas'
import { much, on } from '../../physics/switch'
import { Skin, type Id } from './skin'

// Long hair, tails and plaits. Round the head hang strands, each a chain of a few points from where the hair leaves the head
// down to its tip: a point goes on when the head stops (its inertia), falls back under what it hangs from (its weight) and into
// the shape it grew in (it is stiff: short hair stands, long hair hangs), is held by the air, and stays as far from the one over
// it as it grew. The head, the neck and the shoulders are solid, as round as they are drawn (skin.ts). Where a strand went is one bone, and the shader bends every corner of the hair by the two strands beside it (draw.ts: aW), by
// how far down it is: the roots hardly, the tips all the way. One draw stays one draw.

/** strands in a ring, and points down each */
const RING = 32
const DOWN = 3
const STEP = 1 / 120
/** the longest time between two pictures that is gone through (seconds): what the head went in a longer one the hair goes with it */
const LONGEST = 0.25
/** the shortest that hangs (metres): a bun sits */
const SHORT = 0.035
/** how much slower than freely it swings: hairs rub on each other, and the air between them goes along with the head */
const DRAG = 0.5
/** how hard a wind of a metre a second pulls it along, metres a second each second (as the single hairs': strands.ts) */
const PULLS = 1.1
const PULL = new Vector3()
const ALONG = 0.8
/** how much of what its neighbours do a strand does too, in a step */
const TOGETHER = 0.01
/** and how hard it is held by where they are, against what brings it home */
const HELD = 0.7
/** how fast a hair fixed at one end swings by its stiffness alone: 3.516·√(E·I/λ)/L² each second (E·I = 8e-9 N·m², λ = 6.5e-6 kg/m) */
const BENDS = 3.516 * Math.sqrt(8e-9 / 6.5e-6)
/** the fastest it swings (each second, squared): the roots */
const MOST = 5000
/** how much thicker and thinner the strands are */
const THICK = 0.25

const B = (n: BoneName) => BONES.indexOf(n)
/** what is solid under it, and how round where nobody is drawn */
const SOLID: Partial<Record<Id, number>> = { head: 0.082, neck: 0.045, chest: 0.085, armL: 0.038, armR: 0.038 }
/** what is nearer than this to the head's line has no side; a break in the hair from which it is another's (metres) */
export const WITHIN = 0.065
const BREAK = 0.025
/** nearer than this to the skin no hair goes (metres) */
const OVER = 0.003
/** and where it lies on what it did not grow on, its middle is so far from it */
const LIES = 0.006

type Strand = {
  /** each point as it was sculpted (the first: where it hangs from), the bones it goes with, how far down it is */
  at: Vector3[]
  bones: [number, number][][]
  down: number[]
  /** where each was told to be in the last frame and in this, and where it is and was */
  from: Vector3[]
  to: Vector3[]
  /** how fast it was told to go at the end of the last frame, and of this (metres a second) */
  was: Vector3[]
  goes: Vector3[]
  x: Vector3[]
  v: Vector3[]
  /** how near to each solid a point may come: as near as it was sculpted, and as thick as it is there */
  near: number[]
  thick: number[]
  /** how fast it swings (each second, squared), how much that is held back, and how much of it is its weight (0 to 1) */
  own: number
  rub: number
  hangs: number
}
const ringOf = (a: number) => ((a / (Math.PI * 2)) * RING + RING) % RING
const [Q, P0, F, F0, M, DROP] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()]

export class Locks {
  readonly bones: Bone[] = []
  private readonly strands: (Strand | null)[]
  private left = 0
  private t = 0
  fresh = true
  private constructor(
    strands: (Strand | null)[],
    private readonly skin: Skin,
    /** the limbs of it that hair meets */
    private readonly solid: readonly number[],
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
    body: Skin | null,
  ): Locks | null {
    const free: [v: number, w: number, a: number][] = []
    const all: number[][] = Array.from({ length: RING }, () => [])
    for (const v of at) {
      const w = loose(P[v * 3], P[v * 3 + 1], P[v * 3 + 2])
      if (w <= 0) continue
      const a = ringOf(Math.atan2(P[v * 3] - axis[0], P[v * 3 + 2] - axis[2]))
      // (what closes the hair from within, by the neck, is of no strand: it has no side of its own, and stays by the neck)
      const out = Math.hypot(P[v * 3] - axis[0], P[v * 3 + 2] - axis[2]) / size
      free.push([v, w * smooth(WITHIN / 2, WITHIN, out), a])
      if (out > WITHIN) all[Math.round(a) % RING].push(v)
    }
    // (a strand is what hangs on from its top without a break: a fringe ends over the eyes, though there is hair again on the chest)
    const own = all.map((l) => {
      l.sort((a, b) => P[b * 3 + 1] - P[a * 3 + 1])
      const end = l.findIndex((v, i) => i > 0 && P[l[i - 1] * 3 + 1] - P[v * 3 + 1] > BREAK * size)
      return end < 0 ? l : l.slice(0, end)
    })
    const ends = own.map((l) => l.reduce(([lo, hi], v) => [Math.min(lo, P[v * 3 + 1]), Math.max(hi, P[v * 3 + 1])], [Infinity, -Infinity]))
    const hangs = ends.map(([lo, hi]) => hi - lo > SHORT * size)
    if (!hangs.some(Boolean)) return null
    const skin = body ?? Skin.plain(joints, SOLID)
    const solid = skin.limbs.flatMap((o, k) => (o.id in SOLID ? [k] : []))
    skin.still()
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
      // (the hair of each height that is nearest to the head's middle: it may not go in where the strand's own middle may)
      const thick = points.map((p, k) => {
        const at = l.filter((v) => Math.abs(P[v * 3 + 1] - p.y) < (hi - lo) / (DOWN * 2)).map((v) => Math.hypot(P[v * 3] - axis[0], P[v * 3 + 2] - axis[2])).sort((a, b) => a - b) // prettier-ignore
        return (OVER + (at.length && k ? Math.min(0.03, Math.max(0, Math.hypot(p.x - axis[0], p.z - axis[2]) - at[Math.floor(at.length * 0.05)])) : 0)) * size
      })
      return {
        at: points,
        bones,
        down,
        from: made(),
        to: made(),
        was: made(),
        goes: made(),
        x: made(),
        v: made(),
        own: 0,
        rub: 0,
        hangs: 0,
        thick,
        near: points.flatMap((p, k) => solid.map((s) => Math.min(thick[k], skin.offOne(s, p)))),
      }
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
    return new Locks(strands, skin, solid)
  }
  /** One frame, after the pose and its matrices. `skin`: a bone's way from where it was sculpted. `wind`: metres a second. */
  step(s: Skeleton, dt: number, wind: Vector3, skin: (b: number) => Matrix4) {
    const all = this.left + Math.max(0, dt)
    const gone = Math.max(0, 1 - LONGEST / (all || 1))
    const steps = Math.floor((this.left = Math.min(LONGEST, all)) / STEP)
    this.left -= steps * STEP
    if (!steps && !this.fresh) return
    this.t += steps * STEP
    const size = s.bones[0].matrixWorld.getMaxScaleOnAxis()
    const [falls, keeps, air, hard, whole, solid] = [much('gravity'), much('inertia'), much('air'), much('stiff'), on('length'), on('contact')]
    const blows = wind.lengthSq() > 0 ? much('wind') : 0
    const head = skin(B('head'))
    // hair falls towards the ground when the head bends (not of one who lies): as far as its weight is more than its stiffness
    const e = head.elements
    DROP.set(e[4], e[5], e[6]).normalize()
    DROP.y -= 1
    DROP.multiplyScalar(smooth(0.5, 0.9, s.bones[0].matrixWorld.elements[5] / size) * size)
    const { skin: body, solid: limbs } = this
    body.place(s.bones)
    for (const [j, r] of this.strands.entries()) {
      if (!r) continue
      const long = Math.max(0.03, r.down[DOWN] * size)
      // (each of its own thickness, so no two swing as one: a strand twice as thick is twice as fast)
      const bends = ((BENDS * (1 + THICK * Math.sin(j * 2.4))) / (long * long)) ** 2 * hard
      const hangs = (1.5 * G * falls) / long
      r.own = Math.min(MOST, bends + hangs)
      r.rub = DRAG * (air * Math.sqrt((1.5 * G) / long) + Math.sqrt(Math.min(MOST, bends)))
      r.hangs = hangs / (bends + hangs || 1)
      for (let k = 0; k <= DOWN; k++) {
        r.from[k].copy(r.to[k])
        r.to[k].copy(DROP).multiplyScalar(r.down[k] * r.hangs)
        for (const [b, w] of r.bones[k]) r.to[k].addScaledVector(Q.copy(r.at[k]).applyMatrix4(skin(b)), w)
      }
      if (this.fresh || r.to[0].distanceTo(r.from[0]) > 0.5)
        for (let k = 0; k <= DOWN; k++) {
          r.from[k].copy(r.to[k])
          r.x[k].copy(r.to[k])
          r.v[k].set(0, 0, 0)
          r.goes[k].set(0, 0, 0)
        }
      // (never the same way in less time: that would be a blow)
      else if (gone)
        for (let k = 0; k <= DOWN; k++) {
          Q.copy(r.to[k]).sub(r.from[k]).multiplyScalar(gone)
          r.from[k].add(Q)
          r.x[k].add(Q)
        }
      for (let k = 0; k <= DOWN; k++) {
        r.was[k].copy(r.goes[k])
        if (steps) r.goes[k].copy(r.to[k]).sub(r.from[k]).divideScalar(steps * STEP) // prettier-ignore
      }
    }
    // where a point is told to be on the way between two frames: a head does not change its speed at once (Hermite)
    const told = (out: Vector3, r: Strand, k: number, u: number) => {
      const [b, t] = [u * u * (3 - 2 * u), steps * STEP]
      return out.copy(r.from[k]).lerp(r.to[k], b).addScaledVector(r.was[k], u * (1 - u) ** 2 * t).addScaledVector(r.goes[k], u * u * (u - 1) * t) // prettier-ignore
    }
    // (a wind so fast pulls by its square)
    const force = PULLS * wind.lengthSq()
    PULL.copy(wind).multiplyScalar(PULLS * wind.length())
    const stays = keeps ** (STEP * 60)
    for (let n = 1; n <= steps; n++) {
      const u = n / steps
      for (const [j, r] of this.strands.entries()) {
        if (!r) continue
        // (what the air between the hairs goes along with)
        M.copy(r.to[0])
          .sub(r.from[0])
          .multiplyScalar(ALONG / (steps * STEP))
        told(r.x[0], r, 0, u)
        for (let k = 1; k <= DOWN; k++) {
          const [x, v] = [r.x[k], r.v[k]]
          told(F, r, k, u)
          if (!keeps) {
            // (nothing stays behind: it goes as it is told)
            x.addScaledVector(r.to[k], 1 / steps).addScaledVector(r.from[k], -1 / steps)
          }
          v.multiplyScalar(stays)
          F.sub(x).multiplyScalar(r.own)
          F.addScaledVector(keeps ? Q.copy(v).sub(M) : v, -r.rub)
          if (blows) {
            // (a gust goes round the head: no two sides have the same, and the tips stand out to it)
            const about = Math.sin((j / RING) * Math.PI * 2)
            const [a, b] = [this.t * 7.3 + about * 2.6, this.t * 11.7 + about * 4.7 + j * 0.4]
            const g = blows * (0.35 + (0.65 * k) / DOWN) * (0.8 + 0.3 * Math.sin(a) + 0.25 * Math.sin(b))
            F.addScaledVector(PULL, g)
            F.add(Q.set(-PULL.z, 0.35 * force * Math.sin(a * 0.7 + k), PULL.x).multiplyScalar(0.3 * g * Math.sin(b * 0.6)))
          }
          // (hairs lie against hairs: a strand is held by the two beside it, and they go on together)
          const [l, m] = [this.strands[(j + RING - 1) % RING], this.strands[(j + 1) % RING]]
          for (const o of [l, m])
            if (o) {
              v.addScaledVector(Q.copy(o.v[k]).sub(v), TOGETHER / 2)
              F.addScaledVector(Q.copy(o.x[k]).sub(o.to[k]).sub(x).add(r.to[k]), HELD * Math.min(r.own, o.own))
            }
          v.addScaledVector(F, STEP)
          P0.copy(x)
          x.addScaledVector(v, STEP)
          // (where it grew it may be as near as it grew, elsewhere no nearer than it is thick)
          // (the body stands where it is at the frame's end: a point that is on its way is put as far on, and not struck by it)
          if (solid) {
            told(F0, r, k, u)
            const away = smooth(0.01, 0.04, F0.distanceTo(x) / size)
            F0.sub(r.to[k])
            x.sub(F0)
            for (let q = 0; q < limbs.length; q++) {
              const near = r.near[k * limbs.length + q]
              const least = (near + Math.max(0, Math.min(r.thick[k], LIES) - near) * away) * size
              const into = least - body.offOne(limbs[q], x, 0.01)
              if (into > 0) x.addScaledVector(body.out, into)
            }
            x.add(F0)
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
        const [a, b, c] = [1, 2, 3].map((k) => r.x[k].getComponent(t) - r.to[k].getComponent(t) + DROP.getComponent(t) * r.down[k] * r.hangs)
        const [p, q] = [4.5 * (a - c / 3), 4.5 * (b - (2 * c) / 3)]
        o[t] = (p + q) / 2
        o[4 + t] = 1.5 * (p - q)
        o[12 + t] = c
      }
    }
    this.fresh = false
    this.size = size
  }
  private size = 1
  /** For a test: how far each tip is from where it was told to be, the longest any strand is of what it grew to, and the deepest
   *  any is in the head or the body, more than it was sculpted (metres). */
  look() {
    const { size, solid, skin } = this
    const all = this.strands.flatMap((r) => r ?? [])
    const tips = all.map((r) => r.x[DOWN].clone().sub(r.to[DOWN]))
    const long = Math.max(...all.map((r) => r.x.slice(1).reduce((s, p, k) => s + p.distanceTo(r.x[k]), 0) / (r.down[DOWN] * size)))
    const deep = Math.max(0, ...all.flatMap((r) => r.x.slice(1).flatMap((p, k) => solid.map((c, q) => r.near[(k + 1) * solid.length + q] * size - skin.offOne(c, p)))))
    return { tips, long, deep }
  }
}
