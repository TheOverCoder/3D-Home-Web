import { Quaternion, Vector3, type Object3D } from 'three'
import type { Bone as BoneName } from '../../people/bones'
import { much, on } from '../../physics/switch'
import type { Mannequin } from './figure'

// Someone who was hit gives: a body is weights that hang on springs. The trunk turns over the hips, the head over the neck,
// a shoulder goes down, the knees give: each by what was pushed into it, its own weight, and how stiff living muscles hold
// it. A tenth of a second later the startle comes by itself, as in everyone: the shoulders go up, the head ducks away, the
// elbows close. It is added over whatever the body was doing, and goes as it came.

/** each part: what of the whole weight it is, how far its middle is from where it turns (of the height), how fast it swings by
 *  itself (radians a second) and how much of a swing it loses (1: none is left) */
const TRUNK = { kg: 0.58, arm: 0.27, swing: 9, rub: 0.55 }
const HEAD = { kg: 0.08, arm: 0.1, swing: 14, rub: 0.55 }
const GIRDLE = { kg: 0.09, swing: 15, rub: 0.6 }
const KNEES = { swing: 9, rub: 0.8 }
/** the most each goes (radians, metres) */
const MOST = { trunk: 0.5, head: 0.55, girdle: 0.035, knees: 0.16 }
/** the startle: how long until it comes, comes up, stays and goes (seconds), and the push (newtons a second) that brings all of it */
const LATE = 0.1
const [UP, STAYS, GOES] = [0.07, 0.25, 0.7]
const ALL = 12

const [A, B, C] = [new Vector3(), new Vector3(), new Vector3()]
const [Q, R] = [new Quaternion(), new Quaternion()]
type Spring = { x: Vector3; v: Vector3 }
const spring = (): Spring => ({ x: new Vector3(), v: new Vector3() })
const soft = (x: number, most: number) => most * Math.tanh(x / most)

export class Recoil {
  private readonly trunk = spring()
  private readonly head = spring()
  private readonly girdle = [0, 0]
  private readonly sinks = [0, 0]
  private knees = 0
  private low = 0
  /** how long since the last hit that startles, how much of one it is, and from which side it came (1: their left) */
  private since = 99
  private fright = 0
  private from = 0
  /** what was pushed into them since the last frame, from which side, and the force they are used to by now (newtons) */
  private got = 0
  private side = 0
  private used = 0
  private raised: [Object3D, number][] = []
  constructor(
    private readonly who: Mannequin,
    private readonly kg: number,
  ) {}
  private at(b: BoneName, into: Vector3) {
    return into.setFromMatrixPosition((this.who.bones[b] as unknown as Object3D).matrixWorld)
  }
  /** So much was pushed into them (newtons a second), there: through the trunk, or through the head. */
  hit(part: 'trunk' | 'head' | 'legs', at: Vector3, push: Vector3) {
    if (!on('recoil')) return
    const { kg } = this
    const tall = this.who.info.tall * 1.62
    const turn = (s: Spring, over: BoneName, own: typeof TRUNK) => s.v.add(A.crossVectors(B.copy(at).sub(this.at(over, C)), push).divideScalar(1.3 * own.kg * kg * (own.arm * tall) ** 2))
    if (part === 'head') {
      turn(this.head, 'neck', HEAD)
      // (what the neck holds goes on to the trunk)
      turn(this.trunk, 'hips', TRUNK)
    } else if (part === 'trunk') {
      turn(this.trunk, 'hips', TRUNK)
      const s = this.at('armL', A).distanceToSquared(at) < this.at('armR', B).distanceToSquared(at) ? 0 : 1
      this.sinks[s] -= push.y / (GIRDLE.kg * kg)
    }
    this.low -= push.y / kg
    this.got += push.length()
    const side = A.set(1, 0, 0).transformDirection(this.who.root!.matrixWorld)
    this.side = Math.max(-1, Math.min(1, B.copy(at).sub(this.at('neck', C)).dot(side) / (0.08 * tall)))
  }
  /** One frame, after the movement gave the bones their places; the whole body's matrices are right again when it ends. */
  step(dt: number) {
    const root = this.who.root!
    // (the movement turns the bones anew in every frame; what is moved here is put back here)
    for (const [o, y] of this.raised) o.position.y = y
    this.raised = []
    root.updateMatrixWorld(true)
    if (!on('recoil')) return
    const n = Math.max(1, Math.ceil(dt * 240))
    const h = dt / n
    for (let k = 0; k < n; k++) {
      for (const [s, o] of [
        [this.trunk, TRUNK],
        [this.head, HEAD],
      ] as const) {
        // prettier-ignore
        s.v.addScaledVector(s.x, -o.swing * o.swing * h).multiplyScalar(1 / (1 + 2 * o.rub * o.swing * h))
        s.x.addScaledVector(s.v, h)
      }
      // (the head stays behind when the trunk is thrown)
      this.head.v.addScaledVector(this.trunk.v, -0.5 * h * TRUNK.swing)
      for (const s of [0, 1]) {
        this.sinks[s] = (this.sinks[s] - GIRDLE.swing ** 2 * this.girdle[s] * h) / (1 + 2 * GIRDLE.rub * GIRDLE.swing * h)
        this.girdle[s] += this.sinks[s] * h
      }
      this.low = (this.low - KNEES.swing ** 2 * this.knees * h) / (1 + 2 * KNEES.rub * KNEES.swing * h)
      this.knees += this.low * h
    }
    this.since += dt
    // (what comes at once startles; what lies there already, and presses as it did, does not)
    const hard = Math.min(1, Math.sqrt(Math.max(0, this.got - this.used * dt) / ALL))
    if (dt) this.used += (this.got / dt - this.used) * Math.min(1, dt / 0.15)
    this.got = 0
    if (hard > 0.2 && (this.since > 1 || hard > this.fright * 1.2)) [this.since, this.fright, this.from] = [0, hard, this.side]
    const s = much('recoil')
    const t = this.since - LATE
    const f = this.fright * Math.min(1, s) * (t < 0 ? 0 : t < UP ? t / UP : t < UP + STAYS ? 1 : Math.max(0, 1 - (t - UP - STAYS) / GOES)) ** 1.5
    if (f < 1e-4 && this.trunk.x.lengthSq() + this.head.x.lengthSq() < 1e-9 && Math.abs(this.knees) + Math.abs(this.girdle[0]) + Math.abs(this.girdle[1]) < 1e-5) return
    const side = new Vector3(1, 0, 0).transformDirection(root.matrixWorld)
    const ahead = new Vector3(0, 0, 1).transformDirection(root.matrixWorld)
    const size = this.who.info.tall
    this.bend(Math.max(0, soft(this.knees * s, MOST.knees) + 0.02 * f) * size, side)
    for (const b of ['spine', 'chest'] as const) this.turn(b, A.set(soft(this.trunk.x.x * s, MOST.trunk), soft(this.trunk.x.y * s, MOST.trunk), soft(this.trunk.x.z * s, MOST.trunk)).multiplyScalar(0.5).addScaledVector(side, 0.06 * f)) // prettier-ignore
    this.turn('neck', A.set(soft(this.head.x.x * s, MOST.head), soft(this.head.x.y * s, MOST.head), soft(this.head.x.z * s, MOST.head)).addScaledVector(side, 0.16 * f).addScaledVector(ahead, 0.3 * f * this.from)) // prettier-ignore
    for (const [k, q] of (['L', 'R'] as const).entries()) {
      const arm = this.who.bones[`arm${q}`] as unknown as Object3D
      this.raised.push([arm, arm.position.y])
      arm.position.y += 0.022 * f - soft(this.girdle[k] * s, MOST.girdle)
      arm.updateMatrixWorld(true)
      this.turn(`elbow${q}`, A.copy(side).multiplyScalar(-0.95 * f))
    }
  }
  /** So much round an axis of the world, over how the bone is turned. */
  private turn(b: BoneName, a: Vector3) {
    const angle = a.length()
    if (angle < 1e-5) return
    const o = this.who.bones[b] as unknown as Object3D
    o.parent!.getWorldQuaternion(Q)
    R.setFromAxisAngle(a.divideScalar(angle), angle)
    o.quaternion.premultiply(Q.clone().invert().multiply(R).multiply(Q))
    o.updateMatrixWorld(true)
  }
  /** The hips that much lower over feet that stay: both knees bend for it. */
  private bend(low: number, side: Vector3) {
    if (low < 1e-4) return
    const hips = this.who.bones.hips as unknown as Object3D
    for (const q of ['L', 'R'] as const) {
      const leg = this.at(`thigh${q}`, A).distanceTo(this.at(`knee${q}`, B)) + this.at(`knee${q}`, B).distanceTo(this.at(`ankle${q}`, C))
      const a = Math.acos(Math.max(0.5, 1 - low / leg))
      this.turn(`thigh${q}`, A.copy(side).multiplyScalar(-a))
      this.turn(`knee${q}`, A.copy(side).multiplyScalar(2 * a))
      this.turn(`ankle${q}`, A.copy(side).multiplyScalar(-a))
    }
    this.raised.push([hips, hips.position.y])
    hips.position.y -= low / this.who.info.tall
    hips.updateMatrixWorld(true)
  }
  /** To measure: how far down a shoulder went (metres), how far the trunk and the head turned (radians), how far the knees gave (metres) and how startled they are. */
  look() {
    return {
      shoulder: soft(Math.max(...this.girdle), MOST.girdle),
      trunk: this.trunk.x.length(),
      head: this.head.x.length(),
      knees: this.knees,
      fright: this.since < LATE + UP + STAYS + GOES ? this.fright : 0,
    }
  }
}
