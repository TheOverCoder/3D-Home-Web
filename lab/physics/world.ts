import { PHYS, type MatterId } from './matters'
import { blowOf, G, keptInAir, limitOf, partsOf, stiffOf } from './formulas'
import { on } from './switch'

// A few plain things under the laws alone: round ones and boxes, seen from the side. Nothing here knows what a cup is or
// that it may break: a thing is its matter, its weight and its size. Each law is one place in the step, in the order they
// need one another: weight and air give a speed, the speed a way, the way a meeting, the meeting a push, a slip and a blow.

export type Thing = {
  id: string
  is: MatterId
  kg: number
  /** half its width and height; a round one has one radius */
  w: number
  h: number
  round?: true
  x: number
  y: number
  vx?: number
  vy?: number
  /** how much of it touches what it meets, square centimetres */
  touch?: number
  /** how much of it the air meets, square metres, and how well (a feather more than a ball) */
  face?: number
  /** it is moved and not pushed: the ground, a tray */
  held?: true
  /** the ground itself: it is chipped, and never in two */
  earth?: true
}
export type Body = Required<Omit<Thing, 'round' | 'held' | 'earth'>> & {
  round: boolean
  held: boolean
  earth: boolean
  broken: boolean
  /** the most it was pressed, newtons, and newtons on a square centimetre */
  force: number
  press: number
  /** how deep it lies in what is under it now */
  deep: number
  /** who it touched in the last step */
  met: Set<string>
  /** where it was before this step */
  px: number
  py: number
}
const STEP = 1 / 120
/** without the law of softness all is as hard as this; without the law of pressure all touch with this much */
const [HARD, PALM] = [1e8, 10]
/** how much of its swing a soft touch takes: 1, and it never swings back */
const DULL = 0.7

export class World {
  readonly bodies: Body[]
  wind = 0
  time = 0
  private left = 0
  constructor(things: readonly Thing[]) {
    this.bodies = things.map((t) => ({
      vx: 0,
      vy: 0,
      touch: t.held ? Infinity : PALM,
      face: t.w * t.h * 4,
      ...t,
      round: !!t.round,
      held: !!t.held,
      earth: !!t.earth,
      broken: false,
      force: 0,
      press: 0,
      deep: 0,
      met: new Set<string>(),
      px: t.x,
      py: t.y,
    }))
  }
  of(id: string) {
    return this.bodies.find((b) => b.id === id)!
  }
  /** On by so many seconds; `each` before every step: what a hand moves. */
  run(dt: number, each?: (w: World) => void) {
    this.left += dt
    for (; this.left > 1e-9; this.left -= STEP) {
      each?.(this)
      // (what is fast goes in more steps: never further in one than the thinnest thing there)
      let [way, thin] = [0, 1]
      for (const b of this.bodies) {
        way = Math.max(way, Math.hypot(b.vx, b.vy) * STEP)
        thin = Math.min(thin, b.w, b.h)
      }
      const n = on('steps') ? partsOf(way, thin, 64) : 1
      for (let k = 0; k < n; k++) this.step(STEP / n)
      this.time += STEP
    }
  }
  private step(h: number) {
    const g = on('gravity') ? G : 0
    const keeps = on('inertia')
    const air = on('air')
    const wind = this.wind && on('wind') ? this.wind : 0
    for (const b of this.bodies) {
      b.px = b.x
      b.py = b.y
      // (what broke is pieces now: it lies where that was)
      if (b.broken) continue
      if (!b.held) {
        if (!keeps) b.vx = b.vy = 0
        b.vy -= g * h
        if (air) {
          const k = keptInAir(b.kg, b.face, Math.hypot(b.vx - wind, b.vy), h)
          b.vx = wind + (b.vx - wind) * k
          b.vy *= k
        }
      }
      b.x += b.vx * h
      b.y += b.vy * h
      b.deep = 0
    }
    if (on('contact'))
      for (let i = 0; i < this.bodies.length; i++)
        for (let j = i + 1; j < this.bodies.length; j++) {
          const [a, b] = [this.bodies[i], this.bodies[j]]
          if (!(a.held && b.held) && !a.broken && !b.broken) this.meet(a, b, h)
        }
    for (const b of this.bodies)
      if (!b.held && !b.broken) {
        b.vx = (b.x - b.px) / h
        b.vy = (b.y - b.py) / h
      }
  }
  private meet(a: Body, b: Body, h: number) {
    const q = between(a, b)
    if (!q) {
      a.met.delete(b.id)
      b.met.delete(a.id)
      return
    }
    const [nx, ny, deep] = q
    const [A, B] = [PHYS[a.is], PHYS[b.is]]
    const stiff = on('soft') ? stiffOf(A.stiff, B.stiff) : HARD
    // (read before they stop one another: after that there is no speed left to break anything)
    if (!a.met.has(b.id)) {
      const speed = Math.max(0, (b.vx - a.vx) * nx + (b.vy - a.vy) * ny)
      this.blow(a, b, speed, stiff)
      a.met.add(b.id)
      b.met.add(a.id)
      if (a.broken || b.broken) return
    }
    // who goes out of whose way: the light one
    const share = on('share') || a.held || b.held
    const wa = a.held ? 0 : share ? 1 / a.kg : 1
    const wb = b.held ? 0 : share ? 1 / b.kg : 1
    // (a soft thing gives, and takes the swing out of it: nothing here bounces yet)
    const give = on('soft') ? 1 / (stiff * h * h) : 0
    const dull = give && (2 * DULL) / (Math.sqrt(stiff * (wa + wb)) * h)
    const back = (a.x - a.px - b.x + b.px) * nx + (a.y - a.py - b.y + b.py) * ny
    const s = Math.max(0, (deep - dull * back) / ((1 + dull) * (wa + wb) + give))
    a.x += nx * s * wa
    a.y += ny * s * wa
    b.x -= nx * s * wb
    b.y -= ny * s * wb
    a.deep = Math.max(a.deep, deep - s * (wa + wb))
    b.deep = Math.max(b.deep, deep - s * (wa + wb))
    // and it is carried along by what it lies on, as far as it is pressed to it
    if (!on('grip')) return
    const mu = Math.min(A.grip, B.grip)
    const [tx, ty] = [-ny, nx]
    const slip = (a.x - a.px - (b.x - b.px)) * tx + (a.y - a.py - (b.y - b.py)) * ty
    const t = Math.max(-mu * s, Math.min(mu * s, slip / (wa + wb)))
    a.x -= tx * t * wa
    a.y -= ty * t * wa
    b.x += tx * t * wb
    b.y += ty * t * wb
  }
  /** How hard two press each other as they meet, and who does not hold. */
  private blow(a: Body, b: Body, speed: number, stiff: number) {
    const kg = a.held ? b.kg : b.held ? a.kg : on('share') ? 1 / (1 / a.kg + 1 / b.kg) : Math.max(a.kg, b.kg)
    const over = a.y > b.y ? a : b
    const force = blowOf(on('blow') ? kg : 0, speed, stiff, on('gravity') && !over.held ? over.kg : 0)
    const press = force / (on('pressure') ? Math.min(a.touch, b.touch) : PALM)
    for (const c of [a, b]) {
      c.force = Math.max(c.force, force)
      c.press = Math.max(c.press, press)
    }
    if (!on('strength')) return
    // (the weaker goes first, and with that the blow is spent)
    const weak = PHYS[a.is].holds <= PHYS[b.is].holds ? a : b
    if (!weak.earth && press > limitOf(PHYS[weak.is].holds)) weak.broken = true
  }
}
/** The way out of `b` for `a`, and how far it is; null: they are apart. */
function between(a: Body, b: Body): [number, number, number] | null {
  const [dx, dy] = [a.x - b.x, a.y - b.y]
  if (a.round && b.round) {
    const l = Math.hypot(dx, dy) || 1e-9
    const d = a.w + b.w - l
    return d > 0 ? [dx / l, dy / l, d] : null
  }
  if (b.round) {
    const q = between(b, a)
    return q && [-q[0], -q[1], q[2]]
  }
  if (a.round) {
    const [cx, cy] = [Math.max(-b.w, Math.min(b.w, dx)), Math.max(-b.h, Math.min(b.h, dy))]
    const l = Math.hypot(dx - cx, dy - cy)
    if (l > 1e-9) return l < a.w ? [(dx - cx) / l, (dy - cy) / l, a.w - l] : null
  }
  const ox = a.w + b.w - Math.abs(dx)
  const oy = a.h + b.h - Math.abs(dy)
  if (ox <= 0 || oy <= 0) return null
  return oy <= ox ? [0, Math.sign(dy) || 1, oy] : [Math.sign(dx) || 1, 0, ox]
}
