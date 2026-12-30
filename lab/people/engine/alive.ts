import type { Face } from './assemble'
import type { Move } from './faceFields'
import { MOUTHS } from './recipe'

// A face that lives: it blinks, looks about and talks, over whatever mood it is given. One for each person seen near.

const ease = (t: number) => t * t * (3 - 2 * t)
export class Alive {
  private blinkAt = 1.4
  private twice = false
  private look: [number, number] = [0, 0]
  private to: [number, number] = [0, 0]
  private lookAt = 2
  private mouth: Partial<Record<Move, number>> = {}
  private mouthAt = 0
  private now: Partial<Record<Move, number>> = {}
  private last = 0
  constructor(
    readonly face: Face,
    private rnd: () => number = Math.random,
  ) {}
  /** `t` seconds; the mood wanted; whether they talk; where the eyes are sent (`Face.look`'s; none: about them) */
  step(t: number, mood: Partial<Record<Move, number>>, talking: boolean, eyes?: readonly [number, number]) {
    const dt = Math.min(0.1, Math.max(0, t - this.last))
    if (t < this.last || t - this.last > 1) [this.blinkAt, this.lookAt, this.mouthAt] = [t + 1, t + 1.5, t]
    this.last = t
    // glances: a jump, then a rest
    if (t > this.lookAt) {
      const home = this.rnd() < 0.6
      this.to = home ? [0, 0] : [(this.rnd() - 0.5) * 0.52, (this.rnd() - 0.55) * 0.26]
      this.lookAt = t + (home ? 2 + this.rnd() * 3 : 0.8 + this.rnd() * 1.2)
    }
    if (eyes) {
      this.to = [Math.max(-0.35, Math.min(0.35, eyes[0])), eyes[1]]
      this.lookAt = t + 0.3
    }
    const k = 1 - Math.exp(-dt * 38)
    this.look = [this.look[0] + (this.to[0] - this.look[0]) * k, this.look[1] + (this.to[1] - this.look[1]) * k]
    // a blink: shut in 70 ms, held 30, open in 150
    const b = t - this.blinkAt
    let blink = 0
    if (b > 0) {
      blink = b < 0.07 ? ease(b / 0.07) : b < 0.1 ? 1 : b < 0.25 ? 1 - ease((b - 0.1) / 0.15) : 0
      if (b >= 0.25) {
        this.twice = !this.twice && this.rnd() < 0.13
        this.blinkAt = t + (this.twice ? 0.06 : (talking ? 1.1 : 1.8) + this.rnd() * (talking ? 2.6 : 3.6))
      }
    }
    if (talking) {
      if (t > this.mouthAt) {
        this.mouth = this.rnd() < 0.14 ? {} : MOUTHS[Math.floor(this.rnd() * MOUTHS.length)]
        this.mouthAt = t + 0.075 + this.rnd() * 0.09
      }
    } else this.mouth = {}
    // (the mood comes slowly, the mouth fast)
    const want: Partial<Record<Move, number>> = {}
    for (const m of new Set([...Object.keys(this.now), ...Object.keys(mood), ...Object.keys(this.mouth)]) as Set<Move>) {
      const quick = talking && (m === 'open' || m === 'round' || m === 'broad' || m === 'press')
      const aim = quick ? (this.mouth[m] ?? 0) : (mood[m] ?? 0)
      const v = this.now[m] ?? 0
      const n = v + (aim - v) * (1 - Math.exp(-dt * (quick ? 20 : 9)))
      want[m] = Math.abs(n) < 0.002 && !aim ? 0 : n
    }
    this.now = want
    const lid = Math.max(blink, 0) + Math.max(0, -this.look[1]) * 0.9
    const all = { ...want }
    if (lid > 0) for (const m of ['blinkL', 'blinkR'] as const) all[m] = Math.min(1, (all[m] ?? 0) * (1 - blink) + lid)
    this.face.set(all)
    this.face.look(...this.look)
  }
}
