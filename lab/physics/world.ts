import { Euler, Quaternion, Vector3 } from 'three'
import { backOf, blowOf, floats, G, keptInAir, limitOf, partsOf, ringsOf, stiffOf, WATER } from './formulas'
import { PHYS, type MatterId } from './matters'
import { much, on } from './switch'

// Plain things under the laws alone: balls, boxes, drums and rods that fall, turn, hit, roll, lean on each other, hang and
// float. Nothing here knows what a jug is or that it may break: a thing is its matter, its weight and its shape. Each law is
// one place in the step, in the order they need one another: weight, water and air give a speed, the speed a way, the way a
// meeting, the meeting a push, a slip, a turn, a bounce and a blow. Two things meet where some points of the one are in the
// other; what is done there is done to both, by how heavy each is there and how easily it turns.

export type V3 = readonly [number, number, number]
export type Form = 'box' | 'ball' | 'drum' | 'rod'
export type Thing = {
  id: string
  is: MatterId
  kg: number
  /** a box if it does not say. A drum and a rod stand up; a rod's ends are round */
  form?: Form
  /** half of each of its sides; a ball: its round; a drum and a rod: their round, and half as high */
  size: V3 | readonly [number, number] | readonly [number]
  at: V3
  /** how it is turned (round x, y and z) */
  turn?: V3
  v?: V3
  /** how it spins, radians a second */
  spin?: V3
  /** how much of it touches what it meets, square centimetres */
  touch?: number
  /** how much of it the air meets, square metres */
  face?: number
  /** its weight is in its skin (a ball full of air, a hoop) */
  hollow?: true
  /** it is moved and not pushed: the ground, a tray, someone's shoulder */
  held?: true
  /** the ground itself, or a cushion on it: it may be chipped, and is never in two */
  earth?: true
}
export type Body = {
  id: string
  is: MatterId
  kg: number
  form: Form
  /** half its sides, whatever its form */
  size: Vector3
  at: Vector3
  q: Quaternion
  v: Vector3
  w: Vector3
  touch: number
  face: number
  held: boolean
  earth: boolean
  broken: boolean
  /** of whom it is a piece */
  of: string | null
  /** the most it was pressed, newtons, and newtons on a square centimetre */
  force: number
  press: number
  /** how deep it lies in what is under it now */
  deep: number
  /** who it touches now, and how deep they are in one another (metres) */
  met: Map<string, number>
  /** what was pushed into it in all, newtons a second, and where the last of it came (for who is held, and feels it) */
  push: Vector3
  pushAt: Vector3
  /** how far from its middle it goes, and (1/kg·m²) how easily it turns round each of its own sides */
  reach: number
  ease: Vector3
  /** the points it is felt by, and how round each is */
  points: readonly Vector3[]
  round: number
  /** where it was before this step, and how it went */
  at0: Vector3
  q0: Quaternion
  v0: Vector3
  w0: Vector3
  /** how its spin goes over to another of its sides within this step */
  tumble: Vector3
  /** what many pushes at once come to */
  go: Vector3
  roll: Vector3
}
/** A rope: from a place of the world, or of `to`, to a place of `id` (its own, from its middle), and no longer than `long`. */
export type Tie = { id: string; on: V3; to?: string; from: V3; long: number }
type Touch = {
  a: Body
  b: Body
  n: Vector3
  /** the place, in each one's own sides */ pa: Vector3
  pb: Vector3
  many: number
  soft: boolean
  pressed: number
  slid: Vector3
  came: number
  /** how deep it is, and how much of that they never came (metres) */ deep: number
  over: number
  /** it holds, and does not slide */ keeps: boolean
}

/** all the places where two touch, as one */
type Middle = Touch & { first: number; flat: boolean }
const touch = (a: Body, b: Body): Touch => ({
  a,
  b,
  n: new Vector3(),
  pa: new Vector3(),
  pb: new Vector3(),
  many: 1,
  soft: false,
  pressed: 0,
  slid: new Vector3(),
  came: 0,
  deep: 0,
  over: 0,
  keeps: true,
})

const STEP = 1 / 120
/** each step in so many: a thing that lies is felt again before it sinks */
const FINE = 4
/** without the law of softness all is as hard as this; without the law of pressure all touch with this much */
const [HARD, PALM] = [1e8, 10]
/** a law of touch that is half as strong lets in half of this (metres) */
export const LETS = 0.04
/** softer than this (swings a step) it is a spring; harder, it stops at once and bounces */
const SPRING = 0.3
/** two sides that differ by less lie flat on one another; and a corner so near over an edge is still on it */
const FLAT = 0.002
const EDGE = 0.001
/** two that part faster than this (metres a second) without a bounce were thrown by the reckoning alone */
const THROWN = 0.05
/** and who are in one another without having come there go out of it so slowly (metres a second) */
const EASES = 0.1
/** how many places a whole side of it is felt by */
const WHOLE: Record<Form, number> = { box: 9, drum: 4, ball: 9, rod: 9 }
const [X, Y, Z] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)]
const t = Array.from({ length: 12 }, () => new Vector3())
const [Q, Q1] = [new Quaternion(), new Quaternion()]

/** where a box is felt: its corners, the middles of its edges and of its sides */
const BOX: Vector3[] = []
for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) BOX.push(new Vector3(x, y, z))

export class World {
  readonly bodies: Body[] = []
  readonly ties: Tie[]
  wind = 0
  /** the height of the water, from `from` to `to` */
  water: { high: number; from: number; to: number } | null = null
  time = 0
  /** every blow there was: who, when, how fast they came together (metres a second) and how hard it was (newtons) */
  readonly blows: { a: string; b: string; at: number; speed: number; force: number }[] = []
  /** told of each blow as it comes, before anything moves from it */
  heard: ((a: string, b: string) => void) | null = null
  private left = 0
  private touches: Touch[] = []
  private used = 0
  private readonly middles: Middle[] = []
  private pairs = 0
  constructor(things: readonly Thing[], ties: readonly Tie[] = []) {
    for (const one of things) this.add(one)
    this.ties = [...ties]
  }
  add(o: Thing): Body {
    const form = o.form ?? 'box'
    const [a, b = a, c = a] = o.size
    const size = form === 'ball' ? new Vector3(a, a, a) : form === 'box' ? new Vector3(a, b, c) : new Vector3(a, form === 'rod' ? b + a : b, a)
    const body: Body = {
      id: o.id,
      is: o.is,
      kg: o.kg,
      form,
      size,
      at: new Vector3(...o.at),
      q: new Quaternion().setFromEuler(new Euler(...(o.turn ?? [0, 0, 0]))),
      v: new Vector3(...(o.v ?? [0, 0, 0])),
      w: new Vector3(...(o.spin ?? [0, 0, 0])),
      touch: o.touch ?? (o.held ? Infinity : PALM),
      face: o.face ?? size.x * size.y * (form === 'box' ? 4 : Math.PI),
      held: !!o.held,
      earth: !!o.earth,
      broken: false,
      of: null,
      force: 0,
      press: 0,
      deep: 0,
      met: new Map(),
      push: new Vector3(),
      pushAt: new Vector3(),
      reach: form === 'ball' ? a : form === 'rod' ? size.y : size.length(),
      ease: easeOf(form, size, o.kg, !!o.hollow),
      points: pointsOf(form, size),
      round: form === 'ball' || form === 'rod' ? a : 0,
      at0: new Vector3(...o.at),
      q0: new Quaternion(),
      v0: new Vector3(),
      w0: new Vector3(),
      tumble: new Vector3(),
      go: new Vector3(),
      roll: new Vector3(),
    }
    this.bodies.push(body)
    return body
  }
  of(id: string) {
    return this.bodies.find((b) => b.id === id)!
  }
  /** What is held goes there within `dt` seconds, and takes along what lies on it. */
  lead(b: Body, at: Vector3, q: Quaternion, dt: number) {
    b.v.copy(at).sub(b.at).divideScalar(dt)
    Q.copy(b.q).invert().premultiply(q)
    if (Q.w < 0) Q.set(-Q.x, -Q.y, -Q.z, -Q.w)
    const s = Math.hypot(Q.x, Q.y, Q.z)
    b.w.set(Q.x, Q.y, Q.z).multiplyScalar(s > 1e-9 ? (2 * Math.atan2(s, Q.w)) / (s * dt) : 0)
  }
  /** Pushed by so many newtons until the next step, at a place of its own (from its middle): far from the middle it turns it. */
  push(b: Body, at: Vector3, force: Vector3) {
    this.pushes.push([b, at.clone(), force.clone()])
  }
  private readonly pushes: [Body, Vector3, Vector3][] = []
  /** On by so many seconds; `each` before every step: what a hand moves. */
  run(dt: number, each?: (w: World) => void) {
    this.left += dt
    for (; this.left > 1e-9; this.left -= STEP) {
      each?.(this)
      // (what is fast goes in more steps: never further in one than the thinnest thing there)
      let [way, thin] = [0, 1]
      for (const b of this.bodies) {
        if (b.broken) continue
        way = Math.max(way, b.v.length() * STEP)
        if (!b.of) thin = Math.min(thin, b.size.x, b.size.y, b.size.z)
      }
      const n = on('steps') ? Math.max(FINE, partsOf(way, thin, 64)) : 1
      for (let k = 0; k < n; k++) this.step(STEP / n)
      this.pushes.length = 0
      this.time += STEP
    }
  }
  /** how long this step is */
  private h = 0
  private step(h: number) {
    this.h = h
    const g = on('gravity') ? G * much('gravity') : 0
    // (what goes on goes on as it was: less of it, if it is asked, and never more)
    const keeps = on('inertia') ? Math.min(1, much('inertia')) ** (h * 60) : 0
    const thick = on('air') ? much('air') : 0
    const wind = this.wind && on('wind') ? this.wind * much('wind') : 0
    const turns = on('turn')
    const whirls = turns && on('whirl')
    const wet = this.water && on('float') ? much('float') : 0
    for (const [b, at, force] of this.pushes) if (!b.broken) this.shove(b, null, t[0].copy(at).applyQuaternion(b.q), t[1].copy(force).multiplyScalar(h), true)
    for (const b of this.bodies) {
      b.at0.copy(b.at)
      b.q0.copy(b.q)
      b.deep = 0
      // (what broke is its pieces now: it lies where that was)
      if (b.broken) continue
      if (!b.held) {
        b.v.multiplyScalar(keeps)
        b.w.multiplyScalar(turns ? keeps : 0)
        b.v.y -= g * h
        if (thick) {
          const k = keptInAir(
            b.kg,
            b.face * thick,
            t[0]
              .copy(b.v)
              .setX(b.v.x - wind)
              .length(),
            h,
          )
          b.v.set(wind + (b.v.x - wind) * k, b.v.y * k, b.v.z * k)
        }
        if (wet) this.swim(b, g * wet, h)
      }
      b.at.addScaledVector(b.v, h)
      // (what goes on by itself is how much it turns, and not how fast: as it turns over, its spin goes to another of its sides)
      if (whirls && !b.held && b.form !== 'ball') {
        const all = t[1].copy(b.w).applyQuaternion(Q.copy(b.q).invert()).divide(b.ease).applyQuaternion(b.q)
        const mid = Q1.copy(b.q)
        spin(mid, t[0].copy(b.w).multiplyScalar(h / 2))
        b.w.copy(all).applyQuaternion(Q.copy(mid).invert()).multiply(b.ease).applyQuaternion(mid)
        spin(b.q, t[0].copy(b.w).multiplyScalar(h))
        b.tumble.copy(all).applyQuaternion(Q.copy(b.q).invert()).multiply(b.ease).applyQuaternion(b.q).sub(b.w)
      } else {
        spin(b.q, t[0].copy(b.w).multiplyScalar(h))
        b.tumble.set(0, 0, 0)
      }
      b.v0.copy(b.v)
      b.w0.copy(b.w)
    }
    this.used = this.pairs = 0
    if (on('contact')) {
      const lets = LETS * (1 - Math.min(1, much('contact')))
      for (let i = 0; i < this.bodies.length; i++)
        for (let j = i + 1; j < this.bodies.length; j++) {
          const [a, b] = [this.bodies[i], this.bodies[j]]
          if ((a.held && b.held) || a.broken || b.broken || (a.of && a.of === b.of)) continue
          this.meet(a, b, lets)
        }
      const drags = on('grip') ? much('grip') : 0
      // (so many times over that what is held by less than it holds stands: with three it crept millimetres a second)
      for (let n = 0; n < 6; n++) {
        this.all((c) => this.part(c, h), !!n)
        if (drags) this.all((c) => this.drag(c, drags), !!n)
      }
    }
    if (this.ties.length && on('length')) for (const r of this.ties) this.holds(r)
    for (const b of this.bodies) {
      if (b.held || b.broken) continue
      b.v.copy(b.at).sub(b.at0).divideScalar(h)
      Q.copy(b.q0).invert().premultiply(b.q)
      // (by the very way it was turned, so that what spins by itself loses nothing in being read back)
      b.w
        .set(Q.x, Q.y, Q.z)
        .multiplyScalar(2 / (Q.w * h))
        .add(b.tumble)
    }
    for (let n = 0; n < 3; n++) this.all((c) => this.back(c, g * h, h), !!(n & 1))
  }
  /** Every two that touch: first as one, where the middle of it all is, and then each place by itself. (What lies flat is held
   *  by many places, and pushed at one after the other it would rock.) */
  private all(f: (c: Touch) => void, back: boolean) {
    for (let j = 0; j < this.pairs; j++) {
      const m = this.middles[back ? this.pairs - 1 - j : j]
      const end = m.first + m.many
      if (m.flat) {
        m.pressed = 0
        m.slid.set(0, 0, 0)
        for (let k = m.first; k < end; k++) {
          m.pressed += this.touches[k].pressed
          m.slid.add(this.touches[k].slid)
        }
        const [s, d] = [m.pressed, t[0].copy(m.slid)]
        f(m)
        d.subVectors(m.slid, d)
        for (let k = m.first; k < end; k++) {
          this.touches[k].pressed += (m.pressed - s) / m.many
          // (what is held by what it lies on is held where it is pressed)
          if (m.pressed) this.touches[k].slid.addScaledVector(d, this.touches[k].pressed / m.pressed)
        }
      }
      // (all at once, from where they stand now: one after the other the first would always win, and a straight blow would twist)
      this.flat = m.flat ? m : null
      this.each = m.many > 2 ? 2 / m.many : 1
      this.both = []
      for (let k = m.first; k < end; k++) f(this.touches[k])
      this.each = 1
      const all = this.both
      this.both = null
      for (const [b, v] of all) {
        if (v) {
          b.v.add(b.go)
          b.w.add(b.roll)
        } else {
          b.at.add(b.go)
          spin(b.q, b.roll)
        }
        b.go.set(0, 0, 0)
        b.roll.set(0, 0, 0)
      }
    }
  }
  /** how much of its own each of many does in one go, and whom they moved (and whether it was their speed) */
  private each = 1
  /** the whole side they are places of, where they are */
  private flat: Middle | null = null
  private both: [Body, boolean][] | null = null
  /** Do they touch, where, and how hard do they hit. */
  private meet(a: Body, b: Body, lets: number) {
    const from = this.used
    if (a.at.distanceToSquared(b.at) < (a.reach + b.reach) ** 2) {
      const [p, q] = [sideOf(a, b), sideOf(b, a)]
      if (p.deep > 0 && q.deep > 0) {
        // (the nearest way out of each other is out of one's side: points are felt there, and in both where they lie flat)
        if (p.deep < q.deep + FLAT) this.feel(a, b, p, false, lets)
        const one = this.used
        if (q.deep < p.deep + FLAT) this.feel(b, a, q, true, lets)
        // (a whole side that lies on the other is enough: a stray place of the other would only tip it)
        const [n, m] = [one - from, this.used - one]
        if (n && m && n >= WHOLE[a.form]) this.used = one
        else if (n && m >= WHOLE[b.form]) {
          for (let k = 0; k < m; k++) [this.touches[from + k], this.touches[one + k]] = [this.touches[one + k], this.touches[from + k]]
          this.used = from + m
        }
      }
    }
    const many = this.used - from
    if (!many) {
      a.met.delete(b.id)
      b.met.delete(a.id)
      return
    }
    const [A, B] = [PHYS[a.is], PHYS[b.is]]
    const s = on('soft') ? much('soft') : 0
    const stiff = s ? Math.min(HARD, stiffOf(A.stiff, B.stiff) / s) : HARD
    const light = (a.held ? 0 : 1 / this.kg(a, b)) + (b.held ? 0 : 1 / this.kg(b, a))
    const soft = (Math.sqrt(stiff * light) * STEP) / FINE < SPRING
    const [n, at] = [t[8].set(0, 0, 0), t[9].set(0, 0, 0)]
    const m = (this.middles[this.pairs++] ??= { ...touch(a, b), first: 0, flat: false })
    Object.assign(m, { a, b, first: from, soft, came: 0, many, over: 0 })
    m.pa.set(0, 0, 0)
    m.pb.set(0, 0, 0)
    const was = a.met.get(b.id) ?? 0
    const fresh = !a.met.has(b.id)
    let deep = 0
    for (let k = from; k < this.used; k++) {
      const c = this.touches[k]
      c.many = many
      c.soft = soft
      c.came = this.speed(c, true)
      // (two are no deeper in one another than they were, and than they came since: where the nearest side of a thing that turns
      // over is suddenly another, the rest was never pushed in, and would throw them)
      c.over = Math.max(0, c.deep - was - Math.max(0, c.came) * this.h - EASES * this.h)
      deep = Math.max(deep, c.deep - c.over)
      m.came += c.came / many
      m.over += c.over / many
      m.pa.addScaledVector(c.pa, 1 / many)
      m.pb.addScaledVector(c.pb, 1 / many)
      n.add(c.n)
      at.add(t[0].copy(c.pa).applyQuaternion(a.q).add(a.at))
    }
    m.flat = many > 1 && n.length() > 0.999 * many
    m.n.copy(n).divideScalar(many)
    // (read before they stop one another: after that there is no speed left to break anything)
    a.met.set(b.id, deep)
    b.met.set(a.id, deep)
    if (!fresh) return
    n.normalize()
    at.divideScalar(many)
    const speed = Math.max(0, t[0].copy(b.v).add(t[1].crossVectors(b.w, t[2].copy(at).sub(b.at))).sub(a.v).sub(t[1].crossVectors(a.w, t[2].copy(at).sub(a.at))).dot(n)) // prettier-ignore
    this.blow(a, b, speed, stiff, n)
    if (!a.broken && !b.broken) return
    this.used = from
    this.pairs--
  }
  /** The points of `a` that are in `b`, whose nearest side is `side`. */
  private feel(a: Body, b: Body, side: Side, flip: boolean, lets: number) {
    const back = Q.copy(b.q).invert()
    const points = a.form === 'drum' ? rimsOf(a, t[0].copy(side.n).applyQuaternion(b.q).negate().applyQuaternion(Q1.copy(a.q).invert())) : a.points
    for (const o of points) {
      const p = t[2].copy(o).applyQuaternion(a.q).add(a.at)
      const l = t[3].copy(p).sub(b.at).applyQuaternion(back)
      const n = t[4]
      const deep = a.round - outOf(b, l, n, a.round ? null : side.n) - lets
      if (deep <= 0) continue
      n.applyQuaternion(b.q)
      const c = (this.touches[this.used++] ??= touch(a, b))
      // (the place on each one's skin; they are kept in one order, whoever felt whom)
      p.addScaledVector(n, -a.round + lets)
      const [on1, on2] = flip ? [c.pb, c.pa] : [c.pa, c.pb]
      on1.copy(p).sub(a.at).applyQuaternion(Q1.copy(a.q).invert())
      on2.copy(p).addScaledVector(n, deep).sub(b.at).applyQuaternion(back)
      c.a = flip ? b : a
      c.b = flip ? a : b
      c.n.copy(n).multiplyScalar(flip ? -1 : 1)
      c.pressed = 0
      c.deep = deep
      c.slid.set(0, 0, 0)
    }
  }
  /** who goes out of whose way: the light one */
  private kg(a: Body, b: Body) {
    return on('share') || a.held || b.held ? a.kg : 1
  }
  /** How easily it goes `n` when it is pushed at `r` from its middle: as a whole, and by turning. */
  private gives(b: Body, o: Body | null, r: Vector3, n: Vector3) {
    if (b.held) return 0
    const kg = o ? this.kg(b, o) : b.kg
    if (!on('turn')) return 1 / kg
    const l = t[10].crossVectors(r, n).applyQuaternion(Q.copy(b.q).invert())
    return 1 / kg + (l.x * l.x * b.ease.x + l.y * l.y * b.ease.y + l.z * l.z * b.ease.z) * (b.kg / kg)
  }
  /** So much of a push at `r`: into its place (`v`: into its speed). */
  private shove(b: Body, o: Body | null, r: Vector3, p: Vector3, v = false) {
    if (b.held) return
    const kg = o ? this.kg(b, o) : b.kg
    const all = this.both
    if (all && !all.some((o) => o[0] === b)) all.push([b, v])
    ;(all ? b.go : v ? b.v : b.at).addScaledVector(p, 1 / kg)
    if (!on('turn')) return
    const l = t[10].crossVectors(r, p).applyQuaternion(Q.copy(b.q).invert()).multiply(b.ease).multiplyScalar(b.kg / kg).applyQuaternion(b.q) // prettier-ignore
    if (all) b.roll.add(l)
    else if (v) b.w.add(l)
    else spin(b.q, l)
  }
  /** Out of one another. */
  private part(c: Touch, h: number) {
    const { a, b, n } = c
    const ra = t[4].copy(c.pa).applyQuaternion(a.q)
    const rb = t[5].copy(c.pb).applyQuaternion(b.q)
    const apart = t[6].copy(rb).add(b.at).sub(ra).sub(a.at)
    const deep = apart.dot(n) - c.over
    const way = this.gives(a, b, ra, n) + this.gives(b, a, rb, n)
    // (a soft thing gives, and takes some of the swing out of it)
    let [give, dull] = [0, 0]
    if (c.soft) {
      const stiff = stiffOf(PHYS[a.is].stiff, PHYS[b.is].stiff) / much('soft')
      const light = (a.held ? 0 : 1 / this.kg(a, b)) + (b.held ? 0 : 1 / this.kg(b, a))
      const swing = Math.sqrt(stiff * light) * h
      give = ('first' in c ? 1 : c.many) / (stiff * h * h)
      dull = (2 * Math.max(0, ringsOf(this.returns(a, b)) - swing / 2)) / swing
    }
    const back = dull && -(deep + c.over - this.was(c).dot(n))
    const s = Math.max(-c.pressed, (this.each * (deep - give * c.pressed - dull * back)) / ((1 + dull) * way + give))
    c.pressed += s
    const rest = deep - s * way
    a.deep = Math.max(a.deep, rest)
    b.deep = Math.max(b.deep, rest)
    const p = t[7].copy(n).multiplyScalar(s)
    this.shove(a, b, ra, p)
    this.shove(b, a, rb, p.negate())
    this.feels(c, rb, t[8].copy(n).multiplyScalar(s / h))
  }
  /** Along with one another, as far as they are pressed. */
  private drag(c: Touch, drags: number) {
    if (!c.pressed && !c.slid.lengthSq()) return
    const { a, b, n } = c
    const [A, B] = [PHYS[a.is], PHYS[b.is]]
    const mu = Math.min(A.grip, B.grip) * drags
    const ra = t[4].copy(c.pa).applyQuaternion(a.q)
    const rb = t[5].copy(c.pb).applyQuaternion(b.q)
    const slip = t[6].copy(rb).add(b.at).sub(ra).sub(a.at).sub(this.was(c))
    slip.addScaledVector(n, -slip.dot(n))
    const far = slip.length()
    if (far < 1e-12) return
    const d = t[11].copy(slip).divideScalar(far)
    const want = t[8].copy(c.slid).addScaledVector(d, (this.each * far) / (this.gives(a, b, ra, d) + this.gives(b, a, rb, d)))
    // (what lies still holds by more than what slides already)
    // (what lies flat holds or slides as a whole: a corner that is pressed less does not let go by itself)
    const holds = on('start') ? mu + (Math.min(A.stick, B.stick) * drags - mu) * much('start') : mu
    const whole = 'first' in c ? null : this.flat
    const keeps = whole ? whole.keeps : want.length() <= holds * c.pressed
    c.keeps = keeps
    const most = (keeps ? holds : mu) * c.pressed
    if (want.length() > most) want.setLength(most)
    const p = t[7].copy(want).sub(c.slid)
    c.slid.copy(want)
    this.shove(a, b, ra, p)
    this.shove(b, a, rb, p.negate())
  }
  /** how far apart the same two places were before this step (t[9]) */
  private was(c: Touch) {
    return t[9].copy(c.pb).applyQuaternion(c.b.q0).add(c.b.at0).sub(t[10].copy(c.pa).applyQuaternion(c.a.q0)).sub(c.a.at0)
  }
  /** who is held feels what was pushed into it */
  private feels(c: Touch, r: Vector3, p: Vector3) {
    for (const [o, k] of [
      [c.a, 1],
      [c.b, -1],
    ] as const) {
      // prettier-ignore
      if (!o.held) continue
      o.push.addScaledVector(p, k)
      o.pushAt.copy(r).add(c.b.at)
    }
  }
  private returns(a: Body, b: Body) {
    return on('bounce') ? Math.min(0.95, backOf(PHYS[a.is].back, PHYS[b.is].back, PHYS[a.is].stiff, PHYS[b.is].stiff) * much('bounce')) : 0
  }
  /** how fast the two places come together, along the way out */
  private speed(c: Touch, before = false) {
    const { a, b } = c
    const ra = t[4].copy(c.pa).applyQuaternion(a.q)
    const rb = t[5].copy(c.pb).applyQuaternion(b.q)
    const va = t[6].crossVectors(before ? a.w0 : a.w, ra).add(before ? a.v0 : a.v)
    const vb = t[7].crossVectors(before ? b.w0 : b.w, rb).add(before ? b.v0 : b.v)
    return vb.sub(va).dot(c.n)
  }
  /** What is hard does not give: it stops, and goes back as fast as its matter returns. */
  private back(c: Touch, slow: number, h: number) {
    if (c.soft || !c.pressed) return
    const { a, b, n } = c
    const back = c.came > 2 * slow + 1e-3 ? this.returns(a, b) * c.came : 0
    const more = this.speed(c) + back
    const [ra, rb] = [t[4], t[5]]
    // (what was in it when they met is put out of it, and not thrown: of its own push it may take back, and no more)
    const s = Math.max(-c.pressed / h, more / (this.gives(a, b, ra, n) + this.gives(b, a, rb, n)))
    if (s < 1e-9 && more > -THROWN) return
    const p = t[7].copy(n).multiplyScalar(this.each * s)
    this.feels(c, rb, p)
    this.shove(a, b, ra, p, true)
    this.shove(b, a, rb, p.negate(), true)
  }
  /** A rope lets come nearer, and no further. */
  private holds(r: Tie) {
    const b = this.of(r.id)
    const o = r.to ? this.of(r.to) : null
    if (b.broken || o?.broken) return
    const rb = t[4].set(...r.on).applyQuaternion(b.q)
    const ro = t[5].set(...r.from)
    if (o) ro.applyQuaternion(o.q)
    const d = t[6].copy(ro).sub(rb).sub(b.at)
    if (o) d.add(o.at)
    const long = d.length()
    if (long <= r.long) return
    d.divideScalar(long)
    const p = t[7].copy(d).multiplyScalar((long - r.long) / (this.gives(b, null, rb, d) + (o ? this.gives(o, null, ro, d) : 0)))
    this.shove(b, null, rb, p)
    if (o) this.shove(o, null, ro, p.negate())
  }
  /** Water: each bit of it that is under pushes up as the water weighs that was there, and slows it. */
  private swim(b: Body, g: number, h: number) {
    const { high, from, to } = this.water!
    if (b.at.y - b.reach > high || b.at.x < from || b.at.x > to) return
    const all = roomOf(b)
    let under = 0
    for (const o of BITS) {
      const r = t[0].copy(o).multiply(b.size).applyQuaternion(b.q)
      const thick = b.size.y / 3
      const wet = Math.min(1, Math.max(0, (high - b.at.y - r.y) / (2 * thick) + 0.5)) / BITS.length
      if (!wet) continue
      under += wet
      this.shove(b, null, r, t[1].set(0, floats(all * wet, g) * h, 0), true)
    }
    const k = keptInAir(b.kg, (b.face * under * WATER) / 1.2, b.v.length(), h) / (1 + 5 * under * h)
    b.v.multiplyScalar(k)
    b.w.multiplyScalar(1 / (1 + 6 * under * h))
  }
  /** How hard two press each other as they meet, and who does not hold. */
  private blow(a: Body, b: Body, speed: number, stiff: number, n: Vector3) {
    const kg = a.held ? b.kg : b.held ? a.kg : on('share') ? 1 / (1 / a.kg + 1 / b.kg) : Math.max(a.kg, b.kg)
    const over = a.at.y > b.at.y ? a : b
    const force = blowOf(on('blow') ? kg : 0, speed, stiff, on('gravity') && !over.held ? over.kg * much('gravity') : 0)
    const press = force / (on('pressure') ? Math.min(a.touch, b.touch) : PALM)
    this.heard?.(a.id, b.id)
    this.blows.push({ a: a.id, b: b.id, at: this.time, speed, force })
    for (const c of [a, b]) {
      c.force = Math.max(c.force, force)
      c.press = Math.max(c.press, press)
    }
    if (!on('strength')) return
    // (the weaker goes first, and with that the blow is spent)
    const weak = b.earth || (!a.earth && PHYS[a.is].holds <= PHYS[b.is].holds) ? a : b
    if (weak.earth || weak.of || press <= limitOf(PHYS[weak.is].holds) * much('strength')) return
    weak.broken = true
    // (to fly apart costs, and it is paid out of the speed they met with: no more goes out than came in)
    const paid = this.pieces(weak, speed, (kg * speed * speed) / 2)
    const push = kg * (speed - Math.sqrt(Math.max(0, speed * speed - (2 * paid) / kg)))
    for (const [o, k] of [[a, 1], [b, -1]] as const) if (!o.held && o !== weak) o.v.addScaledVector(n, (k * push) / o.kg) // prettier-ignore
    if (!weak.held) for (const o of this.bodies) if (o.of === weak.id) o.v.addScaledVector(n, ((weak === a ? 1 : -1) * push) / weak.kg)
  }
  /** What was one is many: each goes on as it went there, and a little out. Together they weigh what it weighed, and go as it
   *  went; what they go out with (the answer, joules) is at most half of `has`. */
  private pieces(b: Body, speed: number, has: number) {
    const { x, y, z } = b.size
    const bits: [at: V3, size: V3, turn: number][] = []
    if (b.form === 'drum')
      for (let k = 0; k < 15; k++) {
        const a = ((k % 5) / 5) * Math.PI * 2 + Math.floor(k / 5) * 0.6
        bits.push([[Math.sin(a) * x * 0.85, ((Math.floor(k / 5) - 1) * y * 2) / 3, Math.cos(a) * x * 0.85], [x * 0.48, y * 0.27, Math.max(0.004, x * 0.07)], a])
      }
    else {
      const [i, j, l] = [x, y, z].map((s) => Math.max(1, Math.min(4, Math.round(s / Math.max(0.03, Math.min(x, y, z)) / 1.5))))
      for (let k = 0; k < i * j * l; k++) {
        const [p, q, r] = [k % i, Math.floor(k / i) % j, Math.floor(k / (i * j))]
        bits.push([[((2 * p + 1) / i - 1) * x, ((2 * q + 1) / j - 1) * y, ((2 * r + 1) / l - 1) * z], [(x / i) * 0.94, (y / j) * 0.94, (z / l) * 0.94], 0])
      }
    }
    const made: Body[] = []
    const all = new Vector3()
    for (const [k, [at, size, a]] of bits.entries()) {
      const p = this.add({ id: `${b.id} ${k}`, is: b.is, kg: b.kg / bits.length, size, at: [0, 0, 0], touch: 1 })
      p.of = b.id
      const r = t[0].set(...at).applyQuaternion(b.q)
      p.at.copy(b.at).add(r)
      p.q.copy(b.q).multiply(Q.setFromAxisAngle(Y, a))
      // (no two go alike: by their place alone, so that it is the same each time)
      const own = (n: number) => ((Math.sin((k + 1) * 78.233 * n) * 43758.5453) % 1) * speed
      p.v.copy(r).normalize().multiplyScalar(0.3 * speed).add(t[1].set(own(1), own(2) * 0.5, own(3)).multiplyScalar(0.25)) // prettier-ignore
      p.w.set(own(4), own(5), own(6)).multiplyScalar(6)
      all.addScaledVector(p.v, 1 / bits.length)
      made.push(p)
    }
    let out = 0
    for (const p of made) {
      const w = t[1].copy(p.w).applyQuaternion(Q.copy(p.q).invert())
      out += (p.kg * p.v.sub(all).lengthSq() + (w.x * w.x) / p.ease.x + (w.y * w.y) / p.ease.y + (w.z * w.z) / p.ease.z) / 2
    }
    const k = Math.sqrt(Math.min(1, has / 2 / Math.max(1e-9, out)))
    for (const p of made) {
      p.v
        .multiplyScalar(k)
        .add(b.v)
        .add(t[1].crossVectors(b.w, t[0].copy(p.at).sub(b.at)))
      p.w.multiplyScalar(k).add(b.w)
      // (it is made in the midst of a step: that is where it set out from)
      p.at0.copy(p.at).addScaledVector(p.v, -this.h)
      p.q0.copy(p.q)
      spin(p.q0, t[1].copy(p.w).multiplyScalar(-this.h))
    }
    return out * k * k
  }
  /** What is in it that moves, falls and turns, joules: nothing makes it grow by itself. */
  energy() {
    let e = 0
    for (const b of this.bodies) {
      if (b.held || b.broken) continue
      const w = t[0].copy(b.w).applyQuaternion(Q.copy(b.q).invert())
      e += b.kg * (G * b.at.y + b.v.lengthSq() / 2) + (w.x * w.x) / b.ease.x / 2 + (w.y * w.y) / b.ease.y / 2 + (w.z * w.z) / b.ease.z / 2
    }
    return e
  }
}
/** nine bits of a thing, for the water */
const BITS = [-2 / 3, 0, 2 / 3].flatMap((y) => [[-0.6, -0.6], [-0.6, 0.6], [0.6, -0.6], [0.6, 0.6]].map(([x, z]) => new Vector3(x, y, z))) // prettier-ignore
/** how much room it takes, cubic metres */
export const roomOf = (b: Body) => {
  const { x, y, z } = b.size
  return b.form === 'ball' ? (4 / 3) * Math.PI * x ** 3 : b.form === 'box' ? 8 * x * y * z : b.form === 'drum' ? 2 * Math.PI * x * x * y : Math.PI * x * x * (2 * (y - x) + (4 / 3) * x)
}
function easeOf(form: Form, { x, y, z }: Vector3, kg: number, hollow: boolean) {
  if (form === 'ball') return new Vector3().setScalar(1 / ((hollow ? 2 / 3 : 2 / 5) * kg * x * x))
  if (form === 'box') return new Vector3(3 / (kg * (y * y + z * z)), 3 / (kg * (x * x + z * z)), 3 / (kg * (x * x + y * y)))
  const round = (hollow ? 1 : 0.5) * kg * x * x
  const over = round / 2 + (kg * y * y) / 3
  return new Vector3(1 / over, 1 / round, 1 / over)
}
function pointsOf(form: Form, s: Vector3): Vector3[] {
  if (form === 'ball') return [new Vector3()]
  if (form === 'box') return BOX.map((p) => p.clone().multiply(s))
  if (form === 'rod') return [-1, -0.5, 0, 0.5, 1].map((k) => new Vector3(0, k * (s.y - s.x), 0))
  return []
}
/** turned by `a` (round it, as much as it is long) */
function spin(q: Quaternion, a: Vector3) {
  Q.set(a.x / 2, a.y / 2, a.z / 2, 0).multiply(q)
  q.set(q.x + Q.x, q.y + Q.y, q.z + Q.z, q.w + Q.w).normalize()
}
const RIMS = Array.from({ length: 8 }, () => new Vector3())
/** A drum is felt by its two rims: where each is deepest towards `to` (its own sides), and a quarter round either way. */
function rimsOf(a: Body, to: Vector3) {
  const r = Math.hypot(to.x, to.z)
  const [c, s] = r > 1e-3 * Math.abs(to.y) + 1e-9 ? [to.x / r, to.z / r] : [1, 0]
  for (const [k, p] of RIMS.entries()) {
    const [x, z] = [
      [c, s],
      [-s, c],
      [-c, -s],
      [s, -c],
    ][k & 3]
    p.set(x * a.size.x, k < 4 ? -a.size.y : a.size.y, z * a.size.x)
  }
  return RIMS
}
type Side = { n: Vector3; deep: number }
const SIDES: Side[] = [0, 1].map(() => ({ n: new Vector3(), deep: 0 }))
let turnOf = 0
/** how far `a` goes from its middle along `n` (the world's) */
function goes(a: Body, n: Vector3) {
  const l = t[10].copy(n).applyQuaternion(Q1.copy(a.q).invert())
  if (a.form === 'box') return Math.abs(l.x) * a.size.x + Math.abs(l.y) * a.size.y + Math.abs(l.z) * a.size.z
  if (a.form === 'drum') return Math.abs(l.y) * a.size.y + Math.hypot(l.x, l.z) * a.size.x
  return Math.abs(l.y) * (a.size.y - a.size.x) + a.size.x
}
/** The side of `b` that `a` is nearest to get out by (its own sides), and how far that is: less than nothing, they are apart. */
function sideOf(a: Body, b: Body): Side {
  const s = SIDES[(turnOf ^= 1)]
  const l = t[1].copy(a.at).sub(b.at).applyQuaternion(Q.copy(b.q).invert())
  s.deep = 9
  const ways = b.form === 'box' ? [X, Y, Z] : [t[2].set(l.x, 0, l.z), Y]
  for (const w of ways) {
    if (w !== X && w !== Y && w !== Z) {
      if (w.lengthSq() < 1e-12) continue
      w.normalize()
    }
    const at = l.dot(w)
    const half = b.form === 'box' ? b.size.dot(w) : w === Y ? b.size.y : b.size.x
    const deep = half + goes(a, t[3].copy(w).applyQuaternion(b.q)) - Math.abs(at)
    if (deep >= s.deep) continue
    s.deep = deep
    s.n.copy(w).multiplyScalar(at < 0 ? -1 : 1)
  }
  return s
}
/** How far a place is out of a thing (its own sides; less than nothing: in it), and which way is out: `by` that side, where
 *  it is known. */
export function outOf(b: Body, l: Vector3, n: Vector3, by: Vector3 | null): number {
  const { x, y, z } = b.size
  if (by && (b.form === 'box' || (b.form === 'drum' && by.y))) {
    const e = EDGE
    if (b.form === 'box' ? Math.abs(l.x) > x + e || Math.abs(l.y) > y + e || Math.abs(l.z) > z + e : Math.hypot(l.x, l.z) > x + e || Math.abs(l.y) > y + e) return 9
    n.copy(by)
    return l.dot(by) - Math.abs(by.x) * x - Math.abs(by.y) * y - Math.abs(by.z) * z
  }
  if (b.form === 'ball' || b.form === 'rod') {
    const high = b.form === 'rod' ? Math.max(-(y - x), Math.min(y - x, l.y)) : 0
    n.set(l.x, l.y - high, l.z)
    const d = n.length()
    if (d > 1e-9) n.divideScalar(d)
    else n.set(0, 1, 0)
    return d - x
  }
  const q = t[11]
  if (b.form === 'box') {
    q.set(Math.abs(l.x) - x, Math.abs(l.y) - y, Math.abs(l.z) - z)
    if (q.x <= 0 && q.y <= 0 && q.z <= 0) {
      // (the nearest side; of two as near, the upper)
      if (q.y >= q.x && q.y >= q.z) return (n.set(0, Math.sign(l.y) || 1, 0), q.y)
      if (q.x >= q.z) return (n.set(Math.sign(l.x) || 1, 0, 0), q.x)
      return (n.set(0, 0, Math.sign(l.z) || 1), q.z)
    }
    n.set(Math.max(0, q.x) * Math.sign(l.x), Math.max(0, q.y) * Math.sign(l.y), Math.max(0, q.z) * Math.sign(l.z))
    const d = n.length()
    n.divideScalar(d)
    return d
  }
  const r = Math.hypot(l.x, l.z)
  const [a, c] = [r - x, Math.abs(l.y) - y]
  const [nx, nz] = r > 1e-9 ? [l.x / r, l.z / r] : [1, 0]
  if (a <= 0 && c <= 0) return c >= a ? (n.set(0, Math.sign(l.y) || 1, 0), c) : (n.set(nx, 0, nz), a)
  const [p, o] = [Math.max(0, a), Math.max(0, c)]
  n.set(nx * p, o * Math.sign(l.y), nz * p)
  const d = n.length()
  n.divideScalar(d)
  return d
}
