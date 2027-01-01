import { Vector3 } from 'three'
import { much, on } from '../../physics/switch'
import { G } from '../../physics/formulas'

// Who stands is a pendulum the wrong way up: the weight over, the feet under. What is pushed into them moves the weight. As
// long as the place it is on its way to, X = x + v/√(g/L), is over the feet, the ankles bring it back; once it is out of them
// nothing but a step does, to where X will be by then. All of it is on the ground, in metres of the world.

/** how high the weight is (of the height of the body), and how far the feet hold to a side, ahead and behind (metres of a middle body) */
const HIGH = 0.56
const [SIDE, AHEAD, BEHIND] = [0.13, 0.14, 0.07]
/** a step: how long it takes (seconds), how far past X it goes, and how far it gets at the most (metres of a middle body) */
const TAKES = 0.3
const PAST = 0.04
const MOST = 0.45
const STEP = 1 / 240
const [D, X] = [new Vector3(), new Vector3()]

export class Balance {
  /** where the weight is from the middle of the feet, and how it goes */
  private readonly x = new Vector3()
  private readonly v = new Vector3()
  /** the step under way: all of it, and how much of its time is over */
  private readonly goes = new Vector3()
  private t = 1
  /** how many steps it took, and the furthest X was out of the feet (metres) */
  steps = 0
  out = 0
  constructor(
    private readonly kg: number,
    private readonly tall: number,
  ) {}
  private get high() {
    return HIGH * 1.72 * this.tall
  }
  /** So much was pushed into them (newtons a second), so far from over the middle of their feet. */
  hit(from: Vector3, push: Vector3) {
    if (!on('balance')) return
    const { v, kg, high } = this
    // (to a side it goes as it is pushed; down on one side, it turns them over the feet)
    v.x += (push.x - (push.y * from.x) / high) / kg
    v.z += (push.z - (push.y * from.z) / high) / kg
  }
  /** One frame. `yaw`: where they look. Gives how far the feet go in it. */
  step(dt: number, yaw: number, into: Vector3): Vector3 {
    into.set(0, 0, 0)
    const g = G * much('gravity')
    if (!g || !on('balance')) return into
    const w = Math.sqrt(g / this.high)
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)]
    const { x, v, tall } = this
    const n = Math.max(1, Math.ceil(dt / STEP))
    const h = dt / n
    for (let k = 0; k < n; k++) {
      X.copy(x).addScaledVector(v, 1 / w)
      // (the feet press where it brings it back, as far as they reach)
      const [a, b] = [X.x * c - X.z * s, X.x * s + X.z * c]
      const over = Math.hypot(a / SIDE, b / (b > 0 ? AHEAD : BEHIND)) / tall
      const far = X.length()
      this.out = Math.max(this.out, over > 1 ? far * (1 - 1 / over) : 0)
      if (over > 1 && this.t >= 1) {
        // where X will be when the foot is down, and a little past it
        const will = far / over + (far - far / over) * Math.exp(w * TAKES)
        this.goes.copy(X).multiplyScalar(Math.min(MOST * tall, will + PAST * tall - 0.5 * (far / over)) / far)
        this.t = 0
        this.steps++
      }
      D.copy(X).multiplyScalar(Math.min(1.8, 1 / Math.max(1e-6, over)))
      v.addScaledVector(D.sub(x), -w * w * h)
      x.addScaledVector(v, h)
      if (this.t < 1) {
        const was = this.t
        this.t = Math.min(1, was + h / TAKES)
        const part = this.t * this.t * (3 - 2 * this.t) - was * was * (3 - 2 * was)
        into.addScaledVector(this.goes, part)
        x.addScaledVector(this.goes, -part)
      }
    }
    return into
  }
  /** To measure: how far X is from over the feet now (metres). */
  get now() {
    return X.copy(this.x)
      .addScaledVector(this.v, 1 / 3.2)
      .length()
  }
}
