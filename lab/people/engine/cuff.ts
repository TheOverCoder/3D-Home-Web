import { Bone, Matrix4, Vector3, type Skeleton } from 'three'
import { BONES, type Bone as BoneName } from '../bones'
import type { V3 } from '../sdf'
import { on } from '../../physics/switch'

// A trouser's leg and a sleeve are wider than what is in them, and the room falls to one side: on a raised thigh the cloth
// lies on top and hangs free below, on a hanging arm it stands clear all round. Each open end is one way to go, down and
// across the limb, as far as there is room there; its corners go with it, the nearer to the hem the more (the shader's
// `aW`, as hair does).

const SPOTS = 8
const STEP = 1 / 120
/** how far up from its hem a tube gives */
const UP = 0.2
/** what is left between cloth and skin */
const SKIN = 0.002
const CHAINS: [BoneName, BoneName, BoneName][] = (['L', 'R'] as const).flatMap((s): [BoneName, BoneName, BoneName][] => [
  [`thigh${s}`, `knee${s}`, `ankle${s}`],
  [`arm${s}`, `elbow${s}`, `wrist${s}`],
])
const no = (b: BoneName) => BONES.indexOf(b)

export type Tube = {
  /** the corners of one part, in the whole mesh */
  at: number[]
  /** round the legs, or round the arms (a jacket's hem goes with the thighs and is no leg of its own) */
  of: 'legs' | 'arms'
}
type Cuff = {
  /** the limb's own bone, its way as sculpted, and two ways across it */
  bone: number
  way: Vector3
  side: Vector3
  front: Vector3
  /** the room on each side */
  room: number[]
  off: Vector3
  v: Vector3
  last: Vector3
  mid: Vector3
}
const quarter = (a: number[], q: number) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))]

export class Cuffs {
  readonly bones: Bone[] = []
  private readonly list: Cuff[] = []
  private left = 0
  private fresh = true
  private readonly m = new Matrix4()
  private readonly u = new Vector3()
  private readonly to = new Vector3()
  private readonly q = new Vector3()

  /** `skin`: every corner of the body (x y z), covered or not; `first`: which bone the first of these is. */
  constructor(tubes: Tube[], skin: ArrayLike<number>, joints: Record<BoneName, V3>, P: Float32Array, BI: Uint8Array, BW: Uint8Array, share: Uint8Array, first: number) {
    for (const [a, b, c] of CHAINS) {
      const [A, B, C] = [a, b, c].map((n) => new Vector3(...joints[n]))
      const [l1, l2] = [A.distanceTo(B), B.distanceTo(C)]
      const [w1, w2] = [B.clone().sub(A).divideScalar(l1), C.clone().sub(B).divideScalar(l2)]
      const p = new Vector3()
      /** how far along the limb a place is, and its way from the limb's middle (`p`) */
      const along = (x: number, y: number, z: number) => {
        p.set(x, y, z).sub(B)
        const second = p.dot(w2) > 0 && p.dot(w1) > 0
        const w = second ? w2 : w1
        const s = p.dot(w)
        p.addScaledVector(w, -s)
        return l1 + s
      }
      const leg = a.startsWith('thigh')
      const [b1, b2] = [no(a), no(b)]
      for (const { at, of } of tubes) {
        if ((of === 'legs') !== leg) continue
        const mine: [number, number][] = []
        for (const v of at) {
          let w = 0
          for (let k = 0; k < 4; k++) if (BI[v * 4 + k] === b1 || BI[v * 4 + k] === b2) w += BW[v * 4 + k]
          if (w > 140) mine.push([v, along(P[v * 3], P[v * 3 + 1], P[v * 3 + 2])])
        }
        if (mine.length < 24) continue
        const hem = mine.reduce((s, q) => Math.max(s, q[1]), 0)
        // (a tube that is hardly there: a sleeveless top's edge)
        if (hem < (leg ? 0.16 : 0.1)) continue
        const lower = hem > l1 * 1.06
        const way = lower ? w2 : w1
        const side = new Vector3(0, 0, 1).cross(way).normalize()
        const front = new Vector3().crossVectors(way, side)
        const spot = () => ((Math.round((Math.atan2(p.dot(front), p.dot(side)) / (Math.PI * 2)) * SPOTS) % SPOTS) + SPOTS) % SPOTS
        const near = (list: number[][], x: number, y: number, z: number, s = along(x, y, z)) => {
          if (Math.abs(s - hem + 0.02) < 0.035 && p.length() < 0.2) list[spot()].push(p.length())
        }
        const cloth: number[][] = Array.from({ length: SPOTS }, () => [])
        const limb: number[][] = Array.from({ length: SPOTS }, () => [])
        for (const [v] of mine) near(cloth, P[v * 3], P[v * 3 + 1], P[v * 3 + 2])
        for (let v = 0; v < skin.length; v += 3) near(limb, skin[v], skin[v + 1], skin[v + 2])
        const mean = (l: number[][], q: number) => {
          const all = l.flat()
          return all.length ? quarter(all, q) : 0
        }
        const [r, s] = [mean(cloth, 0.3), mean(limb, 0.7)]
        if (!r || !s) continue
        const room = cloth.map((l, k) => Math.max(0, Math.min(0.05, (l.length ? quarter([...l], 0.2) : r) - (limb[k].length ? quarter([...limb[k]], 0.85) : s) - SKIN)))
        if (Math.max(...room) < 0.004) continue
        const up = Math.min(UP, hem * 0.8)
        for (const [v, s] of mine) {
          const k = Math.max(0, 1 - (hem - s) / up)
          const w = Math.round(255 * Math.pow(k, 1.2))
          if (!w || share[v * 4] || share[v * 4 + 1]) continue
          share[v * 4] = w
          share[v * 4 + 2] = share[v * 4 + 3] = first + this.list.length
        }
        const m = new Bone()
        m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false
        m.matrixWorld.makeScale(0, 0, 0)
        this.bones.push(m)
        this.list.push({ bone: lower ? b2 : b1, way: way.clone(), side, front, room, off: new Vector3(), v: new Vector3(), last: new Vector3(), mid: (lower ? C : B).clone() })
      }
    }
  }
  reset() {
    this.fresh = true
  }
  /** One frame, after the pose and its matrices. */
  step(s: Skeleton, dt: number, near = true) {
    const { m, u, to, q } = this
    const steps = Math.floor((this.left = Math.min(0.08, this.left + Math.max(0, dt))) / STEP)
    this.left -= steps * STEP
    const [falls, keeps, soft, air, ends] = [on('gravity'), on('inertia'), on('soft') ? 260 : 0, on('air') ? 22 : 0, on('length')]
    for (const [j, c] of this.list.entries()) {
      m.multiplyMatrices(s.bones[c.bone].matrixWorld, s.boneInverses[c.bone])
      const e = m.elements
      const size = Math.hypot(e[0], e[1], e[2]) || 1
      u.copy(c.way).transformDirection(m)
      // the ground's pull, across the limb
      to.set(u.y * u.x, u.y * u.y - 1, u.y * u.z)
      const slope = to.length()
      if (!falls) to.set(0, 0, 0)
      else if (slope > 1e-3) {
        // (what stops it is the side it leaves: how much room is there)
        const [a, b] = [-to.dot(q.copy(c.side).transformDirection(m)), -to.dot(q.copy(c.front).transformDirection(m))]
        const w = ((Math.atan2(b, a) / (Math.PI * 2)) * SPOTS + SPOTS) % SPOTS
        const k = Math.floor(w) % SPOTS
        const room = c.room[k] + (c.room[(k + 1) % SPOTS] - c.room[k]) * (w - Math.floor(w))
        to.multiplyScalar(room * size)
      }
      q.copy(c.mid).applyMatrix4(m)
      const jump = u.copy(q).sub(c.last)
      c.last.copy(q)
      if (this.fresh || !near || jump.length() > 0.3) {
        c.off.copy(to)
        c.v.set(0, 0, 0)
      } else {
        // (it stays a little behind the limb, never further than there is room)
        const most = Math.max(...c.room) * size
        for (let k = 0; k < steps; k++) {
          if (keeps) c.off.addScaledVector(jump, -0.25 / steps)
          else c.v.set(0, 0, 0)
          c.v.addScaledVector(q.copy(to).sub(c.off), soft * STEP).multiplyScalar(1 - air * STEP)
          c.off.addScaledVector(c.v, STEP)
          const l = c.off.length()
          if (l > most && ends) c.off.multiplyScalar(most / l)
        }
      }
      const o = this.bones[j].matrixWorld.elements
      o[12] = c.off.x
      o[13] = c.off.y
      o[14] = c.off.z
    }
    this.fresh = false
  }
}
