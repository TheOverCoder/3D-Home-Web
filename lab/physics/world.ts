import { Euler, Quaternion, Vector3 } from 'three'
import { backOf, blowOf, blownOf, floats, G, keptInAir, limitOf, partsOf, ringsOf, stiffOf, WATER } from './formulas'
import { gripOf, PHYS, pressOf, type MatterId } from './matters'
import { near, nearOf, PLACES, shared, type Near } from './near'
import { much, on } from './switch'

// Plain things under the laws alone: balls, boxes, drums and rods that fall, turn, hit, roll, lean on each other, hang and
// float. Nothing here knows what a jug is or that it may break: a thing is its matter, its weight and its shape.
//
// One sum holds them all together, in every step (Gauss, 1829: the least constraint). First each goes as it would by itself:
// its speed, its weight, water and air. Then, of all the ways they may go, they take the one nearest to that,
//   the least of  Σ ½·m·|v − v by itself|²,
// where no two go into one another (d + h·u ≥ 0, near.ts), no rope grows longer, and what rubs holds by no more than it is
// pressed (μ·N). It is Newton's law, written once for all of them and not touch by touch. What holds two apart is one push in
// one place, as much on the one as on the other: so what moves and what turns is kept by itself. It is found by going round all
// touches and ropes, each giving what is still missing, until nothing is (Gauss and Seidel).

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
  /** the same in square metres, if it was told (else it lies on its whole side) */
  lies: number
  /** how hard the air in it is (a rubber ball full of air), newtons a metre */
  blown: number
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
  /** how round its skin is all over (a ball, a rod) */
  round: number
  /** its own three sides, as it is turned now */
  ax: Vector3
  ay: Vector3
  az: Vector3
  /** how it went at the end of the last step, how fast any place of it goes at most, and how far that came to by now */
  was: Vector3
  wasTurn: Vector3
  fast: number
  gone: number
}
/** A rope: from a place of the world, or of `to`, to a place of `id` (its own, from its middle), and no longer than `long`. */
export type Tie = { id: string; on: V3; to?: string; from: V3; long: number }
/** nobody: what a rope of the world hangs from */
const NONE = { at: new Vector3(), q: new Quaternion(), v: new Vector3(), w: new Vector3(), was: new Vector3(), wasTurn: new Vector3(), kg: 1, held: true, broken: false } as unknown as Body
/** One way in which two may not go (or not by themselves): along n, at a place of each. */
class Line {
  readonly n = new Vector3()
  private readonly ra = new Vector3()
  private readonly rb = new Vector3()
  private readonly ta = new Vector3()
  private readonly tb = new Vector3()
  private a: Body = NONE
  private b: Body = NONE
  private ma = 0
  private mb = 0
  /** how much speed a push of one gives along it, and how much was pushed (newtons a second) */
  k = 0
  j = 0
  /** `ra`, `rb`: the place from the middle of each; `kga`, `kgb`: what each weighs in this. */
  set(a: Body, b: Body, ra: Vector3, rb: Vector3, n: Vector3, kga: number, kgb: number) {
    this.a = a
    this.b = b
    this.n.copy(n)
    this.ra.crossVectors(ra, n)
    this.rb.crossVectors(rb, n)
    this.ma = a.held ? 0 : 1 / kga
    this.mb = b.held ? 0 : 1 / kgb
    eased(a, this.ra, a.kg * this.ma, this.ta)
    eased(b, this.rb, b.kg * this.mb, this.tb)
    this.k = this.ma + this.mb + this.ra.dot(this.ta) + this.rb.dot(this.tb)
  }
  /** how fast b goes from a along it */
  speed() {
    const { a, b, n, ra, rb } = this
    return (b.v.x - a.v.x) * n.x + (b.v.y - a.v.y) * n.y + (b.v.z - a.v.z) * n.z + b.w.x * rb.x + b.w.y * rb.y + b.w.z * rb.z - a.w.x * ra.x - a.w.y * ra.y - a.w.z * ra.z
  }
  /** the same, as it was at the end of the last step */
  before() {
    const { a, b, n, ra, rb } = this
    return b.was.dot(n) - a.was.dot(n) + b.wasTurn.dot(rb) - a.wasTurn.dot(ra)
  }
  /** So much of a push on b, and as much the other way on a. */
  give(j: number) {
    const { a, b, n } = this
    if (this.mb) {
      b.v.addScaledVector(n, j * this.mb)
      b.w.addScaledVector(this.tb, j)
    }
    if (!this.ma) return
    a.v.addScaledVector(n, -j * this.ma)
    a.w.addScaledVector(this.ta, -j)
  }
  /** In all so much is pushed along it. The answer: how much speed that changed. */
  to(j: number) {
    const d = j - this.j
    if (!d) return 0
    this.j = j
    this.give(d)
    return Math.abs(d) * this.k
  }
  /** Out of one another by so far, with no speed from it. */
  move(s: number) {
    const { a, b, n } = this
    if (this.mb) {
      b.at.addScaledVector(n, s * this.mb)
      turned(b, t[10].copy(this.tb).multiplyScalar(s))
    }
    if (!this.ma) return
    a.at.addScaledVector(n, -s * this.ma)
    turned(a, t[10].copy(this.ta).multiplyScalar(-s))
  }
}
/** One place where two touch: apart, and along with one another. */
type Row = {
  /** from the middle of each */ ra: Vector3
  rb: Vector3
  out: Line
  one: Line
  two: Line
  /** how far apart (metres; less than nothing: in one another), and how fast they came together in this step */ d: number
  came: number
  /** of what was pushed, what it gave back */ back: number
  slides: boolean
}
const rowOf = (): Row => ({ ra: new Vector3(), rb: new Vector3(), out: new Line(), one: new Line(), two: new Line(), d: 0, came: 0, back: 0, slides: false })
/** Two things, and all there is between them. */
type Two = {
  a: Body
  b: Body
  near: Near
  /** the way of a moment ago */ from: Vector3 | null
  t1: Vector3
  t2: Vector3
  rows: Row[]
  many: number
  /** how far apart they were when that was last asked, and how far both had gone by then */ room: number
  gone: number
  /** newtons a metre, if they give (else 0), and what of their swing that takes; in each place of `many` */ stiff: number
  dull: number
  hard: number
  returns: number
  /** how it holds: what slides, and what lies still */ grip: number
  stick: number
}
type Cord = { tie: Tie; b: Body; o: Body; lines: Line[]; left: number[]; pin: boolean }

const STEP = 1 / 120
/** each step in so many: a thing that lies is felt again before it sinks */
const FINE = 4
/** how long it is along n, and how much room it takes (metres, cubic metres): the one over the other is its side that way */
const longOf = (b: Body, n: Vector3) => (b.form === 'ball' ? 2 * b.size.x : 2 * (Math.abs(n.dot(b.ax)) * b.size.x + Math.abs(n.dot(b.ay)) * b.size.y + Math.abs(n.dot(b.az)) * b.size.z))
/** without the law of softness all is as hard as this; without the law of pressure all touch with this much */
const [HARD, PALM] = [1e8, 10]
/** a law of touch that is half as strong lets in half of this (metres) */
export const LETS = 0.04
/** softer than this (swings a step) it is a spring; harder, it stops at once and bounces */
const SPRING = 0.3
/** two that went no further than this over one another (metres) still touch where they did */
const SAME = 0.001
/** what goes along faster than this (metres a second) slides already, and is held by less than what lies still */
const SLIDES = 0.002
/** round after round, until no push changes a speed by this (metres a second), and no more rounds than so many */
const STILL = 1e-4
const ROUNDS = 60
/** how much of it that two are in one another all the same, and hard, goes out of it in a step, and how deep is nothing (metres) */
const EASES = 0.3
const NOTHING = 1e-4
const t = Array.from({ length: 12 }, () => new Vector3())
const [Q, Q1] = [new Quaternion(), new Quaternion()]
const Y = new Vector3(0, 1, 0)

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
  /** every two that may meet */
  private twos: Two[] = []
  private known = 0
  private readonly rows: [Two, Row][] = []
  private cords: Cord[] = []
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
      lies: (o.touch ?? 0) / 1e4,
      blown: o.hollow && form === 'ball' && o.is === 'rubber' ? blownOf(a) : 0,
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
      round: form === 'ball' || form === 'rod' ? a : 0,
      ax: new Vector3(),
      ay: new Vector3(),
      az: new Vector3(),
      was: new Vector3(...(o.v ?? [0, 0, 0])),
      wasTurn: new Vector3(...(o.spin ?? [0, 0, 0])),
      fast: 0,
      gone: 0,
    }
    sides(body)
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
      // (what is fast goes in more steps: no place of it, and not its middle alone, goes further in one than the thinnest thing there)
      let [way, thin] = [0, 1]
      for (const b of this.bodies) {
        if (b.broken) continue
        way = Math.max(way, (b.v.length() + (b.form === 'ball' ? 0 : b.w.length() * b.reach)) * STEP)
        if (!b.of) thin = Math.min(thin, b.size.x, b.size.y, b.size.z)
      }
      const n = on('steps') ? Math.max(FINE, partsOf(way, thin, 64)) : 1
      for (let k = 0; k < n; k++) this.step(STEP / n)
      this.pushes.length = 0
      this.time += STEP
    }
  }
  private step(h: number) {
    const g = on('gravity') ? G * much('gravity') : 0
    // (what goes on goes on as it was: less of it, if it is asked, and never more)
    const keeps = on('inertia') ? Math.min(1, much('inertia')) ** (h * 60) : 0
    const thick = on('air') ? much('air') : 0
    const wind = this.wind && on('wind') ? this.wind * much('wind') : 0
    const turns = on('turn')
    const whirls = turns && on('whirl')
    const wet = this.water && on('float') ? much('float') : 0
    // how each goes by itself
    for (const b of this.bodies) {
      b.was.copy(b.v)
      b.wasTurn.copy(b.w)
    }
    for (const [b, at, force] of this.pushes) if (!b.broken) this.shove(b, t[0].copy(at).applyQuaternion(b.q), t[1].copy(force).multiplyScalar(h))
    for (const b of this.bodies) {
      b.deep = 0
      // (what broke is its pieces now: it lies where that was)
      if (b.broken) continue
      if (!b.held) {
        b.v.multiplyScalar(keeps)
        b.w.multiplyScalar(turns ? keeps : 0)
        b.v.y -= g * h
        if (thick) {
          const k = keptInAir(b.kg, b.face * thick, Math.hypot(b.v.x - wind, b.v.y, b.v.z), h)
          b.v.set(wind + (b.v.x - wind) * k, b.v.y * k, b.v.z * k)
        }
        if (wet) this.swim(b, g * wet, h)
      }
      b.fast = b.v.length() + b.w.length() * b.reach
    }
    // what holds them
    this.rows.length = 0
    if (on('contact')) this.meet(h)
    const cords = this.ties.length && on('length') ? this.pulled() : []
    for (const c of cords) for (const l of c.lines) l.give(l.j)
    for (const [, r] of this.rows) {
      r.out.give(r.out.j)
      r.one.give(r.one.j)
      r.two.give(r.two.j)
    }
    const all = this.rows.length
    for (let n = 0, most = 1; n < ROUNDS && most > STILL && (all || cords.length); n++) {
      most = 0
      for (const c of cords)
        for (let i = 0; i < c.lines.length; i++) {
          const [l, left] = [c.lines[i], c.left[i]]
          // (a pin lets go neither way; a rope only lets come nearer. What is too long already comes back by and by)
          const want = l.j - (l.speed() + (c.pin || left < 0 ? 0.2 * left : left) / h) / l.k
          most = Math.max(most, l.to(c.pin ? want : Math.max(0, want)))
        }
      for (let i = 0; i < all; i++) {
        const [p, r] = this.rows[n & 1 ? all - 1 - i : i]
        most = Math.max(most, this.apart(p, r, h), this.along(p, r))
      }
    }
    // (what is hard does not give: it goes back at once, and as fast as its matter returns)
    for (let n = 0; n < 6; n++)
      for (const [p, r] of this.rows) {
        if (p.stiff || !r.out.j || r.came < 2 * g * h + 1e-3) continue
        const j = Math.max(-r.back, (p.returns * r.came - r.out.speed()) / r.out.k)
        r.out.give(j)
        r.back += j
      }
    for (const [p, r] of this.rows) {
      const j = r.out.j + r.back
      if (!j) continue
      if (p.a.held) this.feels(p.a, r.ra, p.near.n, -j)
      if (p.b.held) this.feels(p.b, r.rb, p.near.n, j)
    }
    // and so they go
    for (const [, r] of this.rows) r.d += r.out.speed() * h
    for (const b of this.bodies) {
      if (b.broken) continue
      b.gone += (b.v.length() + b.w.length() * b.reach) * h
      b.at.addScaledVector(b.v, h)
      // (what goes on by itself is how much it turns, and not how fast: as it turns over, its spin goes to another of its sides)
      if (whirls && !b.held && b.form !== 'ball') {
        const much = t[1].copy(b.w).applyQuaternion(Q.copy(b.q).invert()).divide(b.ease).applyQuaternion(b.q)
        const mid = Q1.copy(b.q)
        spin(mid, t[0].copy(b.w).multiplyScalar(h / 2))
        turned(b, t[0].copy(much).applyQuaternion(Q.copy(mid).invert()).multiply(b.ease).applyQuaternion(mid).multiplyScalar(h)) // prettier-ignore
        b.w.copy(much).applyQuaternion(Q.copy(b.q).invert()).multiply(b.ease).applyQuaternion(b.q)
      } else turned(b, t[0].copy(b.w).multiplyScalar(h))
    }
    for (const [p, r] of this.rows) {
      if (p.stiff || r.d > -NOTHING) continue
      const s = (EASES * (-r.d - NOTHING)) / r.out.k
      r.out.move(s)
      r.d += s * r.out.k
    }
  }
  /** Who touches whom now, or may within this step, and where (`rows`). */
  private meet(h: number) {
    for (; this.known < this.bodies.length; this.known++)
      for (let i = 0; i < this.known; i++) {
        const [a, b] = [this.bodies[i], this.bodies[this.known]]
        if ((a.held && b.held) || (a.of && a.of === b.of)) continue
        this.twos.push({ a, b, near: nearOf(), from: null, t1: new Vector3(), t2: new Vector3(), rows: [], many: 0, room: 0, gone: -9, stiff: 0, dull: 0, hard: 0, returns: 0, grip: 0, stick: 0 }) // prettier-ignore
      }
    const lets = LETS * (1 - Math.min(1, much('contact')))
    for (const p of this.twos) {
      const { a, b } = p
      if (a.broken || b.broken) continue
      // (where two are is asked again only when one of them went on: what lies still is known)
      const went = a.gone + b.gone - p.gone
      const go = (a.fast + b.fast) * h + SAME
      if (p.many ? went > SAME : p.room + lets - went < go) this.find(p, go, lets)
      if (!p.many) continue
      let first = p.rows[0]
      let deep = 0
      for (let k = 0; k < p.many; k++) {
        const r = p.rows[k]
        r.came = -r.out.speed()
        r.back = 0
        r.slides = Math.hypot(r.one.before(), r.two.before()) > SLIDES
        if (r.d - r.came * h < first.d - first.came * h) first = r
        deep = Math.max(deep, -r.d)
      }
      if (first.d > 0 && first.d > first.came * h) {
        a.met.delete(b.id)
        b.met.delete(a.id)
      } else {
        const fresh = !a.met.has(b.id)
        a.met.set(b.id, deep)
        b.met.set(a.id, deep)
        a.deep = Math.max(a.deep, deep)
        b.deep = Math.max(b.deep, deep)
        // (read before they stop one another: after that there is no speed left to break anything)
        if (fresh) this.blow(a, b, Math.max(0, first.came), p.hard, t[8].copy(p.near.n).negate())
        if (a.broken || b.broken) continue
      }
      for (let k = 0; k < p.many; k++) this.rows.push([p, p.rows[k]])
    }
    // (who broke just now holds nobody any more)
    for (let k = this.rows.length; k--;) if (this.rows[k][0].a.broken || this.rows[k][0].b.broken) this.rows.splice(k, 1)
  }
  /** Where two touch, asked anew. */
  private find(p: Two, go: number, lets: number) {
    const { a, b, near: q, t1, t2 } = p
    p.gone = a.gone + b.gone
    p.room = a.at.distanceTo(b.at) - a.reach - b.reach
    if (p.room + lets < go) {
      near(a, b, p.from, q)
      p.room = q.d
    }
    if (p.room + lets >= go) {
      p.many = 0
      p.from = null
      a.met.delete(b.id)
      b.met.delete(a.id)
      return
    }
    const n = (p.from ??= new Vector3()).copy(q.n)
    t1.set(Math.abs(n.x) < 0.6 ? 1 : 0, Math.abs(n.x) < 0.6 ? 0 : 1, 0).cross(n).normalize() // prettier-ignore
    t2.crossVectors(n, t1)
    shared(a, b, q, t1, t2)
    const [A, B] = [PHYS[a.is], PHYS[b.is]]
    const [ka, kb] = [this.kg(a, b), this.kg(b, a)]
    const s = on('soft') ? much('soft') : 0
    const [la, lb] = [longOf(a, n), longOf(b, n)]
    const [fa, fb] = [roomOf(a) / la, roomOf(b) / lb]
    const area = Math.min(a.lies || fa, b.lies || fb)
    const [sa, sb] = [a.blown || pressOf(a.is, area, fa, la), b.blown || pressOf(b.is, area, fb, lb)]
    p.hard = s ? Math.min(HARD, stiffOf(sa, sb) / s) : HARD
    const light = (a.held ? 0 : 1 / ka) + (b.held ? 0 : 1 / kb)
    p.returns = on('bounce') ? Math.min(0.95, backOf(A.back, B.back, sa, sb) * much('bounce')) : 0
    const soft = (Math.sqrt(p.hard * light) * STEP) / FINE < SPRING
    p.stiff = soft ? p.hard / PLACES.n : 0
    p.dull = soft ? (2 * ringsOf(p.returns) * Math.sqrt(p.hard / light)) / PLACES.n : 0
    const drags = on('grip') ? much('grip') : 0
    const [slides, lies] = gripOf(a.is, b.is)
    p.grip = slides * drags
    p.stick = on('start') ? p.grip + (lies * drags - p.grip) * much('start') : p.grip
    // (what held them a moment ago holds them still: it is a good first guess)
    const was = p.rows.slice(0, p.many).map((r) => ({ ra: r.ra.clone(), rb: r.rb.clone(), j: r.out.j, t: r.one.n.clone().multiplyScalar(r.one.j).addScaledVector(r.two.n, r.two.j) }))
    p.many = PLACES.n
    for (let k = 0; k < p.many; k++) {
      const r = (p.rows[k] ??= rowOf())
      r.d = PLACES.d[k] + lets
      r.ra.subVectors(PLACES.at[k], a.at)
      r.rb.subVectors(PLACES.at[k], b.at)
      r.out.set(a, b, r.ra, r.rb, n, ka, kb)
      // (it is held all over what it lies on, and not at its corners alone)
      const on1 = t[6].subVectors(PLACES.at[k], PLACES.mid).multiplyScalar(PLACES.spread).add(PLACES.mid)
      const [fa, fb] = [t[7].subVectors(on1, a.at), t[8].subVectors(on1, b.at)]
      r.one.set(a, b, fa, fb, t1, ka, kb)
      r.two.set(a, b, fa, fb, t2, ka, kb)
      const i = was.findIndex((o) => Math.min(o.ra.distanceTo(r.ra), o.rb.distanceTo(r.rb)) < 0.02)
      const old = i < 0 ? null : was.splice(i, 1)[0]
      r.out.j = old ? old.j : 0
      r.one.j = old ? old.t.dot(t1) : 0
      r.two.j = old ? old.t.dot(t2) : 0
    }
  }
  /** The ropes, as they hang now. */
  private pulled() {
    if (this.cords.length !== this.ties.length)
      this.cords = this.ties.map((tie) => {
        const pin = tie.long < 1e-9
        return { tie, b: this.of(tie.id), o: tie.to ? this.of(tie.to) : NONE, pin, lines: Array.from({ length: pin ? 3 : 1 }, () => new Line()), left: [0, 0, 0] }
      })
    const whole = this.cords.filter((c) => !c.b.broken && !c.o.broken)
    for (const { tie, b, o, lines, left, pin } of whole) {
      const rb = t[4].set(...tie.on).applyQuaternion(b.q)
      const ro = t[5].set(...tie.from).applyQuaternion(o.q)
      const d = t[6].copy(ro).add(o.at).sub(rb).sub(b.at)
      const long = d.length()
      for (const [k, l] of lines.entries()) {
        const n = pin ? t[7].set(+(k === 0), +(k === 1), +(k === 2)) : long > 1e-9 ? t[7].copy(d).divideScalar(long) : t[7].copy(Y)
        left[k] = pin ? -d.dot(n) : tie.long - long
        l.set(o, b, ro, rb, n, o.kg, b.kg)
      }
    }
    return whole
  }
  /** who goes out of whose way: the light one */
  private kg(a: Body, b: Body) {
    return on('share') || a.held || b.held ? a.kg : 1
  }
  /** So much of a push at `r` from its middle. */
  private shove(b: Body, r: Vector3, p: Vector3) {
    if (b.held) return
    b.v.addScaledVector(p, 1 / b.kg)
    b.w.add(eased(b, t[10].crossVectors(r, p), 1, t[11]))
  }
  /** Out of one another: how much speed that changed. */
  private apart(p: Two, { out, d }: Row, h: number) {
    const u = out.speed()
    if (!p.stiff) return out.to(Math.max(0, out.j - (u + Math.max(0, d) / h) / out.k))
    // (what gives is a spring, and its push is what it takes up over the step, for the way it went: nothing is made and nothing is lost)
    const [u0, { k }, { stiff, dull }] = [u - out.j * out.k, out, p]
    if (d < 0) {
      const all = (stiff * h) / 2 + dull
      const j = (-h * (stiff * d + all * u0)) / (1 + h * k * all)
      if (j <= 0) return out.to(0)
      if (d + h * (u0 + j * k) <= 0) return out.to(j)
    }
    const f = (j: number) => {
      const u1 = u0 + j * k
      const [x0, x1] = [Math.min(0, d), Math.min(0, d + h * u1)]
      const way = h * u1
      const force = Math.abs(way) > 1e-9 ? ((-stiff / 2) * (x1 * x1 - x0 * x0)) / way : -stiff * x0
      return Math.max(0, h * (force - (x0 + x1 < 0 ? dull * u1 : 0))) - j
    }
    let [lo, hi] = [0, f(0)]
    if (hi <= 0) return out.to(0)
    for (let n = 0; n < 30 && hi - lo > 1e-12 + 1e-7 * hi; n++) {
      const m = (lo + hi) / 2
      if (f(m) > 0) lo = m
      else hi = m
    }
    return out.to((lo + hi) / 2)
  }
  /** Along with one another: every place holds by what is pressed on it, and by no more (Coulomb). */
  private along(p: Two, { out, one, two, slides }: Row) {
    const most = (slides ? p.grip : p.stick) * out.j
    if (!most && !one.j && !two.j) return 0
    const [x, y] = [one.j - one.speed() / one.k, two.j - two.speed() / two.k]
    const l = Math.hypot(x, y)
    const s = l > most ? most / l : 1
    return Math.max(one.to(x * s), two.to(y * s))
  }
  /** who is held feels what was pushed into it */
  private feels(o: Body, r: Vector3, n: Vector3, j: number) {
    o.push.addScaledVector(n, j)
    o.pushAt.addVectors(o.at, r)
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
      this.shove(b, r, t[1].set(0, floats(all * wet, g) * h, 0))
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
      sides(p)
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
/** turned by `a` (round it, as much as it is long) */
function spin(q: Quaternion, a: Vector3) {
  const l = a.length()
  const k = l > 1e-9 ? Math.sin(l / 2) / l : 0.5
  q.premultiply(Q.set(a.x * k, a.y * k, a.z * k, Math.cos(l / 2))).normalize()
}
function sides(b: Body) {
  b.ax.set(1, 0, 0).applyQuaternion(b.q)
  b.ay.set(0, 1, 0).applyQuaternion(b.q)
  b.az.set(0, 0, 1).applyQuaternion(b.q)
}
function turned(b: Body, a: Vector3) {
  if (!(a.x || a.y || a.z)) return
  spin(b.q, a)
  sides(b)
}
/** How fast it turns from a push that turns it by `l` (the world's), `k` times over. */
function eased(b: Body, l: Vector3, k: number, out: Vector3) {
  if (b.held || !on('turn')) return out.set(0, 0, 0)
  const [x, y, z] = [l.dot(b.ax) * b.ease.x * k, l.dot(b.ay) * b.ease.y * k, l.dot(b.az) * b.ease.z * k]
  return out.set(0, 0, 0).addScaledVector(b.ax, x).addScaledVector(b.ay, y).addScaledVector(b.az, z)
}
/** How far a place is out of a thing (its own sides; less than nothing: in it), and which way is out. */
export function outOf(b: Body, l: Vector3, n: Vector3): number {
  const { x, y, z } = b.size
  if (b.form === 'ball' || b.form === 'rod') {
    const high = b.form === 'rod' ? Math.max(-(y - x), Math.min(y - x, l.y)) : 0
    n.set(l.x, l.y - high, l.z)
    const d = n.length()
    if (d > 1e-9) n.divideScalar(d)
    else n.set(0, 1, 0)
    return d - x
  }
  const q = t[9]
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
