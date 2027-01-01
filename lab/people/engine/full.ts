import { BufferAttribute, Matrix4, Vector3, type BufferGeometry, type Mesh, type Object3D } from 'three'
import type { Bone as BoneName } from '../bones'
import { G } from '../../physics/formulas'
import { much, on } from '../../physics/switch'
import { PALM, ROUND, TIP } from './cage'
import { Skin } from './skin'

// A full sack in two hands is not a stone, and it is not a liquid either. What is in it gives: pressed here it goes there, and
// there is as much of it as before (`volume`). The cloth round it bends and does not stretch (`length`). It is carried where
// the hands are under it, hangs down between them and round them, and stays behind when they go (its weight, its inertia).
// Hands, arms, belly and legs are solid: it lies on them (`contact`). A few points round it do all of it, and its picture is
// bent by them.

/** points across, up and deep */
const [NX, NY, NZ] = [3, 4, 3]
const N = NX * NY * NZ
const STEP = 1 / 120
/** how the grain holds its shape: newtons a metre on each kilo (it hangs `G / GIVES` metres where nothing holds it), and how
 *  much of a swing it keeps (1: none, grain rubs on grain) */
const GIVES = 120
const RUBS = 0.3
/** as far from a hand as this it gives half as much (metres), and how much harder it is on the hand itself */
const NEAR = 0.11
const HARD = 9
/** how often the cloth and the filling are settled in a step; how much longer a seam gets, and how short it folds */
const TIMES = 8
const [LONGER, FOLDS] = [1.03, 0.6]
/** how far round a hand its dent goes (metres) */
const DENT = 0.045
/** (its own corners are so far apart: a hand between four of them is under all four) */
const ROUND_IT = 0.02

const id = (i: number, j: number, l: number) => i + NX * (j + NY * l)
/** the cloth: every two points beside each other, and across each square of it */
const SEAMS: [number, number][] = []
/** the filling: each box between eight points, as five pieces of four corners */
const BITS: [number, number, number, number][] = []
for (let l = 0; l < NZ; l++)
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      const [x, y, z] = [i + 1 < NX, j + 1 < NY, l + 1 < NZ]
      const k = id(i, j, l)
      if (x) SEAMS.push([k, id(i + 1, j, l)])
      if (y) SEAMS.push([k, id(i, j + 1, l)])
      if (z) SEAMS.push([k, id(i, j, l + 1)])
      if (x && y) SEAMS.push([k, id(i + 1, j + 1, l)], [id(i + 1, j, l), id(i, j + 1, l)])
      if (z && y) SEAMS.push([k, id(i, j + 1, l + 1)], [id(i, j, l + 1), id(i, j + 1, l)])
      if (x && z) SEAMS.push([k, id(i + 1, j, l + 1)], [id(i, j, l + 1), id(i + 1, j, l)])
      if (!x || !y || !z) continue
      const at = (a: number, b: number, c: number) => id(i + a, j + b, l + c)
      // (turned about in every other box, so that two that touch share their sides)
      const o = (i + j + l) % 2
      const c = (a: number, b: number, d: number) => at(o ? 1 - a : a, b, d)
      for (const q of [[c(0, 0, 0), c(1, 0, 0), c(0, 1, 0), c(0, 0, 1)], [c(1, 1, 0), c(1, 0, 0), c(0, 1, 0), c(1, 1, 1)], [c(1, 0, 1), c(1, 0, 0), c(0, 0, 1), c(1, 1, 1)], [c(0, 1, 1), c(0, 1, 0), c(0, 0, 1), c(1, 1, 1)], [c(1, 0, 0), c(0, 1, 0), c(0, 0, 1), c(1, 1, 1)]] as const) BITS.push([...q]) // prettier-ignore
    }
const [E1, E2, E3] = [new Vector3(), new Vector3(), new Vector3()]
const GO = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]
/** six times the room in a piece; `GO`: which way each corner adds to it */
function room(x: readonly Vector3[], [a, b, c, d]: readonly number[]): number {
  E1.copy(x[b]).sub(x[a])
  E2.copy(x[c]).sub(x[a])
  E3.copy(x[d]).sub(x[a])
  GO[1].crossVectors(E2, E3)
  GO[2].crossVectors(E3, E1)
  GO[3].crossVectors(E1, E2)
  GO[0].copy(GO[1]).add(GO[2]).add(GO[3]).negate()
  return E1.dot(GO[1])
}

type Plate = { at: Vector3; long: Vector3; wide: Vector3; out: Vector3; half: number; width: number; thick: number }
const plate = (): Plate => ({ at: new Vector3(), long: new Vector3(), wide: new Vector3(), out: new Vector3(), half: 0, width: 0, thick: 0 })
const [P, Q, D, V, P0] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()]

/** The two flat pieces of an open hand, palm and fingers, in the world: their middles, the way the palm looks. */
export function platesOf(bones: Record<BoneName, Object3D>, joints: Record<BoneName, readonly number[]>, size: number, into = Array.from({ length: 4 }, plate)): Plate[] {
  for (const [s, side] of (['L', 'R'] as const).entries()) {
    const [w, f] = [bones[`wrist${side}`].matrixWorld, bones[`fingers${side}`].matrixWorld]
    const [a, b] = [joints[`wrist${side}`], joints[`fingers${side}`]]
    const hand = (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / PALM) * size
    const [from, mid] = [P.setFromMatrixPosition(w), Q.setFromMatrixPosition(f)]
    const tip = D.set(TIP[0] * (s ? -1 : 1), TIP[1], 0)
      .transformDirection(f)
      .multiplyScalar(Math.hypot(...TIP) * hand)
      .add(mid)
    for (const [k, [p, q, m]] of (
      [
        [from, mid, w],
        [mid, tip, f],
      ] as const
    ).entries()) {
      const o = into[s * 2 + k]
      o.at.copy(p).add(q).multiplyScalar(0.5)
      o.long.copy(q).sub(p)
      o.half = o.long.length() / 2
      o.long.normalize()
      o.wide.setFromMatrixColumn(m, 2).normalize()
      // (the palm looks to the other side in each hand)
      o.out.crossVectors(o.long, o.wide).multiplyScalar(s ? -1 : 1)
      o.thick = ROUND[k + 1][0] * hand
      o.width = (ROUND[k + 1][1] + ROUND[k + 1][0]) * hand
    }
  }
  return into
}

export class Full {
  /** each point as it was made (the thing's own metres), where it was told to be, where it is, its speed */
  private readonly rest: Vector3[] = []
  private readonly to: Vector3[] = []
  private readonly x: Vector3[] = []
  private readonly v: Vector3[] = []
  private readonly last = new Matrix4()
  private readonly meshes: { g: BufferGeometry; p: Float32Array; w: Float32Array }[]
  /** how long each seam is, how much room each piece has (six times it), as made */
  private readonly long: number[]
  private readonly holds: number[]
  private readonly skin: Skin
  /** where each was told to be in the last frame */
  private readonly was: Vector3[] = []
  private left = 0
  private fresh = true
  readonly plates = Array.from({ length: 4 }, plate)
  constructor(
    root: Object3D,
    private readonly who: { bones: Record<BoneName, Object3D>; info: { joints: Record<BoneName, readonly number[]>; tall: number }; sway?: { skin?: Skin | null } | null },
  ) {
    const [lo, hi] = [new Vector3(9, 9, 9), new Vector3(-9, -9, -9)]
    const all = (root.children as Mesh[]).map((m) => m.geometry)
    for (const g of all) {
      g.computeBoundingBox()
      lo.min(g.boundingBox!.min)
      hi.max(g.boundingBox!.max)
    }
    for (let k = 0; k < N; k++) {
      const [i, j, l] = [k % NX, Math.floor(k / NX) % NY, Math.floor(k / (NX * NY))]
      this.rest.push(new Vector3(i / (NX - 1), j / (NY - 1), l / (NZ - 1)).multiply(P.copy(hi).sub(lo)).add(lo))
      this.to.push(new Vector3())
      this.x.push(new Vector3())
      this.v.push(new Vector3())
      this.was.push(new Vector3())
    }
    this.long = SEAMS.map(([a, b]) => this.rest[a].distanceTo(this.rest[b]))
    this.holds = BITS.map((q) => room(this.rest, q))
    this.skin = who.sway?.skin ?? Skin.plain(who.info.joints)
    // (how much each corner goes with each point: as a curve goes with what it is drawn by, so that no edge shows)
    const curve = (t: number, n: number, i: number) => [[(1 - t) ** 2, 2 * t * (1 - t), t * t], [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3]][n - 3][i] // prettier-ignore
    this.meshes = all.map((g) => {
      const p = (g.getAttribute('position').array as Float32Array).slice()
      const w = new Float32Array((p.length / 3) * N)
      for (let v = 0; v < p.length / 3; v++) {
        const [a, b, c] = [0, 1, 2].map((t) => (p[v * 3 + t] - lo.getComponent(t)) / (hi.getComponent(t) - lo.getComponent(t) || 1))
        for (let k = 0; k < N; k++) w[v * N + k] = curve(a, NX, k % NX) * curve(b, NY, Math.floor(k / NX) % NY) * curve(c, NZ, Math.floor(k / (NX * NY)))
      }
      return { g, p, w }
    })
  }
  reset() {
    this.fresh = true
  }
  /** One frame, after the thing was put in the hands. `frame`: its own way to the world. */
  step(frame: Matrix4, dt: number) {
    const steps = Math.floor((this.left = Math.min(0.08, this.left + Math.max(0, dt))) / STEP)
    this.left -= steps * STEP
    const { rest, to, x, v, plates, who, last } = this
    const size = who.info.tall
    platesOf(who.bones, who.info.joints, size, plates)
    const [falls, keeps, gives, solid, whole, full] = [much('gravity'), much('inertia'), much('soft'), on('contact'), on('length'), on('volume')]
    const soft = gives > 0
    const stays = Math.min(1, keeps) ** (STEP * 60)
    const jumps = this.fresh || P.setFromMatrixPosition(frame).distanceTo(Q.setFromMatrixPosition(last)) > 0.4
    const own = HOLDS
    for (let k = 0; k < N; k++) {
      this.was[k].copy(rest[k]).applyMatrix4(jumps ? frame : last)
      to[k].copy(rest[k]).applyMatrix4(frame)
      // (what is on a hand is held by it, however soft the rest; what is away from both only by the grain between)
      let held = 0
      for (let s = 0; s < 4; s += 2) held = Math.max(held, Math.exp(-to[k].distanceToSquared(plates[s].at) / (NEAR * NEAR * 1.44)))
      own[k] = GIVES * (1 / (gives || 1) + HARD * held)
      if (!jumps && soft) continue
      x[k].copy(to[k])
      v[k].set(0, 0, 0)
    }
    last.copy(frame)
    this.fresh = false
    if (solid) {
      this.skin.place(who.bones)
      const mid = P0.copy(x[id(1, 1, 1)])
      this.skin.near(mid, 0.05 + Math.max(...x.map((q) => q.distanceTo(mid))), MEETS)
    }
    if (soft) {
      const size6 = this.size(frame) ** 3
      const many = jumps ? 60 : steps
      for (let n = 1; n <= many; n++) {
        for (let k = 0; k < N; k++) {
          const way = D.copy(to[k]).sub(this.was[k])
          this.from[k].copy(x[k])
          const rub = 2 * RUBS * Math.sqrt(own[k])
          Q.copy(this.was[k])
            .addScaledVector(way, jumps ? 1 : n / many)
            .sub(x[k])
            .multiplyScalar(own[k])
          Q.y -= G * falls
          if (!keeps || jumps) {
            if (!jumps) x[k].addScaledVector(way, 1 / many)
            // (nothing goes on by itself: it is where its weight and its spring agree)
            x[k].addScaledVector(Q, 0.25 / own[k])
            continue
          }
          v[k].multiplyScalar(stays).addScaledVector(Q, STEP)
          v[k].addScaledVector(Q.copy(v[k]).addScaledVector(way, -1 / (many * STEP)), -rub * STEP)
          x[k].addScaledVector(v[k], STEP)
        }
        this.settle(size6, whole, full, solid)
        for (let k = 0; k < N; k++) {
          if (keeps && !jumps) v[k].copy(x[k]).sub(this.from[k]).divideScalar(STEP)
        }
      }
    }
    this.draw(frame, solid)
  }
  private readonly from = Array.from({ length: N }, () => new Vector3())
  private size(frame: Matrix4) {
    return frame.getMaxScaleOnAxis()
  }
  /** What the points owe one another, and whoever holds them. */
  private settle(size3: number, whole: boolean, full: boolean, solid: boolean) {
    const { x, long, holds, plates, skin } = this
    const size = Math.cbrt(size3)
    for (let t = 0; t < TIMES; t++) {
      if (whole)
        for (const [e, [a, b]] of SEAMS.entries()) {
          const l = D.copy(x[b]).sub(x[a]).length()
          const far = Math.min(long[e] * size * LONGER, Math.max(long[e] * size * FOLDS, l))
          if (far === l || l < 1e-6) continue
          D.multiplyScalar((0.5 * (l - far)) / l)
          x[a].add(D)
          x[b].sub(D)
        }
      // C = V − V₀, and each corner goes the way that adds to the room: Δx = −C·∇C / Σ|∇C|²
      if (full)
        for (const [e, q] of BITS.entries()) {
          const c = room(x, q) - holds[e] * size3
          const sum = GO[0].lengthSq() + GO[1].lengthSq() + GO[2].lengthSq() + GO[3].lengthSq()
          if (sum < 1e-12) continue
          for (let k = 0; k < 4; k++) x[q[k]].addScaledVector(GO[k], -c / sum)
        }
      if (!solid) continue
      // (who holds it is asked now and then: it goes little in one settling)
      const asks = t % 4 === 3
      for (const p of x) {
        const d = asks ? skin.off(p, BODY, 0) : 0
        if (d < 0) p.addScaledVector(skin.out, -d)
        for (const h of plates) {
          Q.copy(p).sub(h.at)
          const high = Q.dot(h.out)
          if (high > h.thick || high < -0.1 || Math.abs(Q.dot(h.long)) > h.half + ROUND_IT || Math.abs(Q.dot(h.wide)) > h.width + ROUND_IT) continue
          p.addScaledVector(h.out, h.thick - high)
        }
      }
    }
  }
  /** The picture, bent as the points went. */
  private draw(frame: Matrix4, solid: boolean) {
    const back = M.copy(frame).invert()
    const { rest, x } = this
    // (each point's way from where it was made, in the thing's own room)
    for (let k = 0; k < N; k++) WAY[k].copy(x[k]).applyMatrix4(back).sub(rest[k])
    const { plates } = this
    for (const { g, p, w } of this.meshes) {
      const at = g.getAttribute('position') as BufferAttribute
      const o = at.array as Float32Array
      for (let i = 0, n = 0; i < p.length; i += 3, n += N) {
        let [a, b, c] = [p[i], p[i + 1], p[i + 2]]
        for (let k = 0; k < N; k++) {
          const q = w[n + k]
          a += WAY[k].x * q
          b += WAY[k].y * q
          c += WAY[k].z * q
        }
        if (solid) {
          P.set(a, b, c).applyMatrix4(frame)
          let moved = false
          for (let n = 0; n < 8; n++) {
            const h = plates[n & 3]
            Q.copy(P).sub(h.at)
            const high = Q.dot(h.out)
            if (high > h.thick || high < -0.16) continue
            const far = Math.hypot(Math.max(0, Math.abs(Q.dot(h.long)) - h.half - ROUND_IT), Math.max(0, Math.abs(Q.dot(h.wide)) - h.width - ROUND_IT))
            // (on the hand it lies on its skin; away from it it goes down round it, little by little)
            const least = h.thick - (far * far) / (DENT * 0.7)
            if (far > DENT * 1.6 || high >= least) continue
            P.addScaledVector(h.out, least - high)
            moved = true
          }
          // (and of the arms and the body it goes out, wherever it met them)
          const d = this.skin.off(P, undefined, 0)
          if (d < 0) {
            P.addScaledVector(this.skin.out, -d)
            moved = true
          }
          if (moved) {
            P.applyMatrix4(back)
            ;[a, b, c] = [P.x, P.y, P.z]
          }
        }
        o[i] = a
        o[i + 1] = b
        o[i + 2] = c
      }
      at.needsUpdate = true
      g.computeVertexNormals()
    }
  }
  /** To measure: how far its middle hangs under where it was made, and how far its top is from there. */
  moved() {
    const { x, to } = this
    const mid = 1 + NX * NY
    const over = mid + NX * (NY - 1)
    return { hangs: to[mid].y - x[mid].y, top: x[over].clone().sub(to[over]) }
  }
  /** To measure: how much room there is in it against what it was made with, and the most any seam of it is stretched. */
  kept(frame: Matrix4) {
    const size = this.size(frame)
    const all = (x: readonly Vector3[]) => BITS.reduce((s, q) => s + Math.max(0, Math.sign(room(this.rest, q)) * room(x, q)), 0)
    return { room: all(this.x) / (all(this.rest) * size ** 3), long: Math.max(...SEAMS.map(([a, b], e) => this.x[a].distanceTo(this.x[b]) / (this.long[e] * size))) }
  }
  /** To measure: how deep its picture is in whoever holds it (metres). */
  into(frame: Matrix4) {
    this.skin.place(this.who.bones)
    let deep = 0
    for (const { g } of this.meshes) {
      const p = g.getAttribute('position') as BufferAttribute
      for (let k = 0; k < p.count; k++) deep = Math.max(deep, -this.skin.off(P0.fromBufferAttribute(p, k).applyMatrix4(frame), MEETS))
    }
    return deep
  }
  /** To measure: how deep a hand is in it as it is drawn (metres; 0: on it, or off it). From the skin of the palm the way it
   *  looks: who is inside goes out of it an odd number of times, and the way back is as deep as it is in. */
  look(frame: Matrix4) {
    const back = M.copy(frame).invert()
    let deep = 0
    for (const h of this.plates)
      for (const a of [-0.8, 0, 0.8])
        for (const b of [-0.8, 0, 0.8]) {
          P.copy(h.at).addScaledVector(h.long, a * h.half).addScaledVector(h.wide, b * (h.width - h.thick)).addScaledVector(h.out, h.thick).applyMatrix4(back) // prettier-ignore
          Q.copy(h.out).transformDirection(back)
          let [ways, out] = [0, 9]
          for (const { g } of this.meshes) {
            const [p, i] = [g.getAttribute('position'), g.index]
            for (let k = 0; k < (i ? i.count : p.count); k += 3) {
              const t = through(p as BufferAttribute, i ? [i.getX(k), i.getX(k + 1), i.getX(k + 2)] : [k, k + 1, k + 2])
              if (t === null) continue
              if (t > 0) ways++
              else out = Math.min(out, -t)
            }
          }
          if (ways % 2 && out < 9) deep = Math.max(deep, out)
        }
    return { deep: deep * this.who.info.tall }
  }
}
const CORNERS = [new Vector3(), new Vector3(), new Vector3()]
/** how far along `Q` from `P` a triangle is (null: beside the way) */
function through(p: BufferAttribute, at: number[]): number | null {
  const [a, b, c] = CORNERS.map((v, k) => v.fromBufferAttribute(p, at[k]))
  b.sub(a)
  c.sub(a)
  const n = D.crossVectors(Q, c)
  const det = b.dot(n)
  if (Math.abs(det) < 1e-12) return null
  const o = V.copy(P).sub(a)
  const u = o.dot(n) / det
  if (u < 0 || u > 1) return null
  const q = o.cross(b)
  const v = Q.dot(q) / det
  return v < 0 || u + v > 1 ? null : c.dot(q) / det
}
const M = new Matrix4()
const WAY = Array.from({ length: N }, () => new Vector3())
const HOLDS = new Float32Array(N)
/** what of a body a sack in the arms meets */
const BODY = (b: string) => b === 'belly' || b === 'hips' || b === 'chest' || b.startsWith('thigh')
const MEETS = (b: string) => BODY(b) || b.startsWith('fore') || b.startsWith('arm')
