import { Quaternion, Vector3 } from 'three'
import { dice } from '../base/dice'
import { GRIPS, type Act, type Ctx, type Grips, type Hold, type Rest } from './act'

import { toolSize, type Grip, type Mouth, type Solid as Box } from '../tools/kit'
import { ACTS } from './acts'
import { Apart, type Solid } from './apart'
import { clipOf, playClip } from './clips'
import { ARM, B, LEG, measure, N, type Figure, type Mannequin, type Side, type V3 } from './figure'
import { paceOf, PLAIN, second, step0, walk, type Manner, type Pace, type Step } from './gait'
import { arr, clamp, closing, type Arr, drift, frac, mix, qExp, qLog, qMul, qMulInv, qUnit, smooth, TAU, wrap, vTurn } from './math'
import { blank, copyPose, IN, mirror, play, RESTING, type Pose } from './pose'
import { GROUND, over, resting } from './rests'
import { closed, intoOf, strung, toLips, type Eats } from './hands'
import { Solver } from './solve'
import { SITS, STANDS, type Hand, type Hold as Held, type Ways } from './ways'
import { beaten, beatOf, curled, hands as handsOf, room, type Beat } from './temper'
import type { Doing } from '../../../src/life/temper'
import { laden, leans, marks } from './load'

// Someone who moves. It is told what to do in a few words (go, do, look, reach) and poses a person each frame: it finds
// the pose of the moment, glides into it from wherever they were, keeps their feet where they stand, and gives back what
// others need: how far they went, where they look, when a foot comes down and when the tool hits.

/** How the person and the ground go together: `leads`, it moves the person's root; `follows`, someone else moves it (the
 *  game) and the feet keep up; `stays`, on the spot, as over a moving belt. */
export type Ground = 'leads' | 'follows' | 'stays'
/** what is worked at, with a rest now and then */
const WORKS = new Set<string>(['field', 'craft', 'home', 'animals'])
const SIDES = ['L', 'R'] as const
const WAYS = Object.keys(PLAIN) as (keyof Manner)[]
/** A place on another person for a hand: the thumb's side or the palm looks so; the fingers' curl; the elbow lifted out. */
export type Meet = { at: V3; w: number; tip?: number; thumb?: V3; palm?: V3; fi?: number; sw?: number }
type Foot = Step & {
  /** where in the world it stands */ lx: number
  lz: number
  lyaw: number
  /** in the air: how far from its own path it still is */ ox: number
  oz: number
  oyaw: number
  held: boolean
  /** a small step to a better place: under way, how far, how long, from where */ on: boolean
  t: number
  long: number
  x0: number
  z0: number
  yaw0: number
  y0: number
  p0: number
  knee: number
  /** how it was last shown: raised, rolled */ sy: number
  sp: number
  /** its leg did not get to it (it goes on its way sooner) */ stuck: boolean
  /** walking, it left its place before its time */ gone: boolean
  /** how long it is in the air (0 to 1: a leg gives way little by little) */ free: number
  /** a step waits in the air for the hips (seconds) */ waits: number
}
const foot0 = (): Foot => ({
  ...step0(),
  lx: 0,
  lz: 0,
  lyaw: 0,
  ox: 0,
  oz: 0,
  oyaw: 0,
  held: false,
  on: false,
  t: 0,
  long: 0.3,
  x0: 0,
  z0: 0,
  yaw0: 0,
  y0: 0,
  p0: 0,
  knee: 0,
  sy: 0,
  sp: 0,
  stuck: false,
  gone: false,
  free: 0,
  waits: 0,
})
/** the bones that glide (the legs follow the feet) */
const GLIDE = Array.from({ length: N }, (_, i) => i).filter((b) => b < B.thighL)
/** the arms and the ankles, and the fastest they turn (radians a second: a hard blow is about 20) */
const QUICK = [...ARM[0], ...ARM[1], LEG[0][2], LEG[1][2]]
const FAST = 26
const THIGHS = new Set<number>([LEG[0][0], LEG[0][1], LEG[1][0], LEG[1][1]])
const LEGS = new Set<number>([...LEG[0], ...LEG[1]])
const ALL = [...QUICK, LEG[0][0], LEG[0][1], LEG[1][0], LEG[1][1]]
/** sitting or lying on the ground itself: down to it and up from it with the knees up and the feet where they stand */
const ON_GROUND = new Set<Rest>(['floor', 'lie'])
/** a turn of this much in one frame is no movement */
const LEAP = 0.4
/** how far one stands from what is worked at (metres, to its front) */
export const FRONT = 0.34
/** as far as the neck turns after the eyes: about 60 degrees */
const NECK = 1.05
const [AT, ON, TURN] = [new Vector3(), new Vector3(), new Quaternion()]
const L4 = arr(8)
const F3 = arr(24)
const PUSH = arr(3)
const REACH = arr(5)
const ARMS = (Object.keys(RESTING) as (keyof Pose)[]).filter((c) => /^[LRT]/.test(c))
type Arms = 'L' | 'R' | 'both' | 'none'

export class Mover {
  readonly manner: Manner
  /** the same when they run (none: as they walk) */
  running: Manner | null = null
  /** how they stand, sit and do things (./ways.ts) */
  ways: Ways = {}
  /** their way of doing things, whatever they do, and what their temper adds to it (./temper.ts) */
  hand: Hand | undefined
  how: Doing | undefined
  leant = 0
  private pulse: Beat | null = null
  /** the same as it is shown: it comes to what it is told little by little */
  private readonly way: Manner
  ground: Ground = 'leads'
  /** where they are (metres, the world's), and which way they face */
  place = { x: 0, y: 0, z: 0, yaw: 0 }
  /** how far they went in the last step, and the turn */
  travel = { x: 0, z: 0, yaw: 0 }
  /** the speed of now (metres a second) */
  speed = 0
  /** the floor's height at a place of the world */
  floor: ((x: number, z: number) => number) | null = null
  /** where the eyes look: aside and up, as `Face.look` takes it */
  eyes: [number, number] = [0, 0]
  /** in the one frame in which the tool meets something */
  hit = false
  /** in the frame a foot comes down: −1 the left, 1 the right */
  footfall = 0
  /** how far a thing that hangs from the hand is tipped forward (a can that pours, a cup at the lips) */
  tilt = 0
  /** what they carry asks so much of all they have (./load.ts, a share: 0 nothing to speak of, 1 all of it) */
  heft = 0
  /** how much of that the body shows now (0 to 1) */
  private borne = 0
  /** what they do now, and how they rest */
  act: Act | null = null
  posture: Rest = 'stand'
  walking = false
  body!: Solver
  private apart!: Apart
  figure!: Figure

  private who: Mannequin | null = null
  private readonly own: number[]
  private readonly k: number
  private readonly rolls
  private wish = { v: 0, turn: 0, side: 0 }
  private v = 0
  private vs = 0
  private turn = 0
  private phase = 0
  private pace: Pace = { v: 0, run: 0, cycle: 1, duty: 0.62 }
  private t = 0
  private round = 0
  /** the round an act began in, and how long they still rest between two rounds */
  private from = 0
  private pause = 0
  /** how much of that they are in: they look up from it */
  private breath = 0
  /** the edge of what they stand before (metres): how high, how far in front of their feet. A basin's, until told */
  private edge = [0.86, FRONT]
  /** exactly as written, with no habits of their own: two who do one thing together (./pair.ts) */
  alike = false
  private long = 1
  private seat = 0
  private feet = [foot0(), foot0()]
  private want = [step0(), step0()]
  private a = blank()
  private p = blank()
  private left = false
  private again = false
  /** so long what is done again and again takes, where it was said */
  private lasts?: number
  private next: { act: Act | null; left: boolean; at?: number; long?: number } | null = null
  private grips: Grips | null = null
  // the glide: how far the shown pose still is from the wanted one, and how fast that closes
  private off = arr(N * 3 + 3)
  private vel = arr(N * 3 + 3)
  private was = arr(N * 4 + 3)
  private now = arr(N * 4 + 3)
  /** how far each turned in the last frame */
  private quick = arr(GLIDE.length)
  /** every bone as last shown */
  private last = arr(N * 4)
  /** what was wanted, before the glide */
  private was2 = arr(N * 4)
  private spin = arr(N * 3 + 3)
  private glide = 0
  private fall = 0
  private rise = 0
  private fresh = true
  private mode = ''
  private changed = false
  /** on the way to lying down or up from it: how long they still sit */
  private via = 0
  private by: Rest | 'gather' = 'gather'
  private waits = 0
  private leapt = false
  private jumped = new Uint8Array(N)
  /** how much a hand lacked to be where it is wanted */
  private short = [0, 0]
  /** how much higher the hips are than asked, for a foot to pass under them */
  private eased = 0
  /** how far behind their place they sit on the ground (legs' lengths): whoever is put there sitting sits at it */
  private back = GROUND
  private shownAs: Rest = 'stand'
  /** On their feet: whoever gets up walks when they are up. */
  private get up() {
    return this.fresh || this.walking || this.figure.hip + this.body.hip[1] > 0.8 * this.figure.hip
  }
  private low = 0
  /** how the feet are shown: raised, rolled */
  private shown = arr(4)
  /** how many acts were begun */
  private begun = 0
  private sway = 0
  private aim: V3 | null = null
  /** they lift the head to it from what they do */
  private lifted = false
  /** where the eyes were sent last, and how long the head still waits before it goes after them */
  private sent: [number, number] = [0, 0]
  private late = 0
  /** where the head goes: aside, up, and how much it leaves what the act has it do */
  private readonly goal = [0, 0, 0]
  /** how far a nod is (0 to 1; over: 1) */
  private nods = 1
  private glance: [number, number] = [0, 0]
  private glanceAt = 1.5
  /** the eyes aside and up; the head the same, and how much it is lifted from the act */
  private gaze = [0, 0, 0, 0, 0]
  /** Where each hand meets another person, in the world; how much of that is on. Set before every step (./pair.ts). */
  readonly meets: [Meet | null, Meet | null] = [null, null]
  private hands = [0, 1].map(() => ({ at: [0, 0, 0] as V3, w: 0, to: 0, tip: 1, thick: 0, along: null as V3 | null }))
  /** how thick what they hold is where the fist closes (metres) */
  private thick = 0
  /** it is between their fingers */
  private pinches = false

  constructor(
    manner: Partial<Manner> = {},
    readonly seed = 1,
  ) {
    this.manner = { ...PLAIN, ...manner }
    this.way = { ...this.manner }
    const d = dice(seed).of('own')
    this.own = Array.from({ length: 12 }, () => d())
    this.k = Math.floor(d() * 1e6)
    this.rolls = dice(seed).of('time')
    this.glanceAt = 0.6 + d() * 3
  }

  // ── what they are told ──

  /** Walk or run: metres a second, a turn (radians a second, + to the left), a step aside (metres a second, + left). */
  go(speed: number, turn = 0, side = 0) {
    this.wish.v = speed
    this.wish.turn = turn
    this.wish.side = side
  }
  /** Do something (an act's id), or nothing in particular. What may go over a walk or a seat does. */
  do(
    id: string | null,
    how: {
      /** the other hand first */ left?: boolean
      /** what ends begins again */ again?: boolean
      /** where in its round it begins (0 to 1); by itself what goes round and round begins anywhere, so ten people are never in step */ at?: number
      /** in so many seconds: what is heavy is lifted as long as it takes; by itself as its row and they have it */ long?: number
    } = {},
  ) {
    let act = id ? ACTS.get(id) : null
    this.alike = false
    if (id && !act) throw new Error(`no act ${id}`)
    if (act?.clip && act.instead && !clipOf(act.clip)) act = ACTS.get(act.instead)
    this.next = { act: act ?? null, left: how.left ?? this.lefty(act ?? null), at: how.at, long: how.long }
    this.lasts = how.long
    this.again = how.again ?? false
  }
  /** One thing that two do together (./pair.ts): an act of its own, in so many seconds, from its beginning. */
  join(act: Act | null, long = 1, left = false) {
    this.next = { act, left, at: 0, long }
    this.again = false
    this.alike = !!act
  }
  /** How far a hand is from where the act wants it (metres): 0 while it wants it nowhere, or is on the way there. */
  miss(s: 0 | 1) {
    const p = this.p
    if (this.glide > 0 || (s ? p.Rw : p.Lw) < 0.999 || (s ? p.Rk : p.Lk) > 0 || (s ? p.Rtip : p.Ltip) !== 1) return 0
    this.body.place(p, s, 24)
    const [x, y, z] = this.body.probe(24)
    const q = this.body.palm
    // (what was moved out of the body with what it holds is where it should be)
    const m = this.apart.move[s]
    return Math.hypot(x + m[0] - q[s * 3], y + m[1] - q[s * 3 + 1], z + m[2] - q[s * 3 + 2]) * this.figure.tall
  }
  /** Does a hand lie on a thigh now? */
  lies(s: 0 | 1) {
    return (s ? this.p.Rs : this.p.Ls) === IN.thigh
  }
  /** How far from the lips the act wants what they have to be now (metres); null: it is not at the mouth. */
  sips(): number | null {
    const { p, holdsIn: h } = this
    const k = p[`${h}k`]
    if (!this.act || this.glide > 0 || p[`${h}w`] < 0.999 || (k < 1 && p[`${h}s`] !== IN.lips) || (k > 0 && p[`${h}s2`] !== IN.lips)) return null
    const far = (['x', 'y', 'z'] as const).map((c) => mix(p[`${h}${c}`], p[`${h}${c}2`], k))
    return Math.hypot(...far) * this.figure.head * this.figure.tall
  }
  /** Whom they pose, before the first step: their size is known from now on. */
  meet(person: Mannequin) {
    if (person === this.who) return
    this.who = person
    this.figure = measure(person)
    this.body = new Solver(this.figure)
    this.body.toLips = this.lips
    this.apart = new Apart(this.body)
    this.fresh = true
  }
  /** Sit, kneel, lie or stand; a seat's height in metres (none: one that fits them). The feet stay where they are and the
   *  hips go back to the seat: a chair stands `sitBack()` behind. */
  rest(r: Rest, seat = 0) {
    this.posture = r
    this.seat = seat
  }
  /** Another seat under them, so high (metres), while they do what they do. */
  reseat(seat: number) {
    this.seat = seat
  }
  /** The piece they stand before, by its edge: how high it is and how far in front of their feet (metres). What they do at it
   *  goes there, a child's hands as a grown man's (none: a basin's). */
  before(rim = 0.86, front = FRONT) {
    this.edge = [rim, front]
  }
  /** How high the piece is that they go to, when it is there (metres), and where it stands in their own room. */
  tall: number | null = null
  /** the end of what is in their lips, from the head's joint in its axes: where a flame goes */
  lights: V3 | null = null
  /** how far over the hand the flame is of what they hold upright (metres; ./touches.ts) */
  flame = 0.05
  standsAt(): V3 | null {
    const at = this.act?.needs?.place
    if (!at) return null
    const { k, tall } = this.figure
    return [at[0] * k * tall * (this.holdsIn === 'L' ? 1 : -1), this.tall ?? at[1] * k * tall, at[2] * k * tall]
  }
  /** Seconds they were moved for, ever: what goes on by itself round them goes on as they do. */
  lived = 0
  /** How far behind their feet's middle they sit down (metres). */
  sitBack() {
    return this.figure ? this.figure.legs[0][0] * 0.95 * this.figure.tall : 0.4
  }
  /** The thing they really hold (a `Held` of ../tools): the hands go by its own grips. */
  has(held: { grip: Grip; second?: Grip; both?: number; solid?: Box; thick?: number; mouth?: Mouth; hangs?: boolean; burns?: V3; flame?: V3 } | null, what?: string) {
    this.eats = held?.mouth || held?.flame ? held : null
    if (held?.flame) this.flame = held.flame[1] - held.grip.at[1]
    this.thick = held?.thick ?? 0
    this.pinches = !!held?.grip.pinch
    this.thing = held?.solid && held.second ? held : null
    this.ctx.grip = held?.grip.at[1] ?? 0.15
    const usual = what ? GRIPS[what] : undefined
    if (!held) this.grips = null
    else if (held.both) this.grips = { ...(usual ?? { end: 0.1, thumb: 1 }), apart: held.both }
    else {
      // (a tool stands on its working end, y 0, or that is its top: as its usual grips have it)
      const up = usual && usual.thumb === 1 && held.grip.along[1] > 0
      const other = held.second && (held.second.at[1] - held.grip.at[1]) * (up ? 1 : -1)
      const more = usual && other && usual.other ? other / usual.other : 1
      this.grips = { end: up ? usual.end * more : held.grip.at[1], other, thumb: usual?.thumb ?? -1 }
    }
  }
  /** Look at a place of the world (null: about them, as people do); `lift`: the head comes up to it from whatever they do. */
  look(at: V3 | null, lift = false) {
    this.aim = at
    this.lifted = !!at && lift
  }
  /** Do the eyes stay on something: what they were told to look at, or what they do is to watch? */
  get aims() {
    return !!this.sees
  }
  /** The place the eyes stay on, in the world: what they were told to look at, or what they watch (a screen across the room,
   *  until one is told); null: they look about. */
  get sees(): V3 | null {
    if (this.aim || !this.watching) return this.aim
    const { x, y, z, yaw } = this.place
    return [x + Math.sin(yaw) * 2.4, y + 0.9, z + Math.cos(yaw) * 2.4]
  }
  private get watching() {
    const w = this.act?.watches
    return !!w && this.through >= w[0] && this.through <= w[1]
  }
  /** A small nod, over whatever they do. */
  nod() {
    this.nods = 0
  }
  /** A hand to a place of the world (`tip` 0 the wrist, 1 the closed hand's middle, 2 the finger tips); null lets it go.
   *  `thick`: it closes there round something so thick (metres: a door's handle), and `along` is the way that lies: the
   *  thumb's side of the hand lies along it. To a low place the knees bend. */
  reach(hand: 'L' | 'R', at: V3 | null, tip = 1, thick = 0, along: V3 | null = null) {
    const h = this.hands[hand === 'L' ? 0 : 1]
    h.to = at ? 1 : 0
    if (at) [h.at, h.tip, h.thick, h.along] = [at, tip, thick, along]
  }
  /** They are already as they were told: nothing of it comes little by little. */
  settled() {
    Object.assign(this.way, this.manner)
  }
  /** The ground under them went so far on (metres of the world): the feet step after it. */
  slip(x: number, z: number) {
    this.place.x += x
    this.place.z += z
  }
  /** Straight to a place, with no step on the way. */
  put(x: number, z: number, yaw: number, y = 0) {
    Object.assign(this.place, { x, y, z, yaw })
    this.fresh = true
  }
  /** How far through its round the act is (0 to 1). */
  get through() {
    return this.act ? this.warp(this.act.loop ? this.round - Math.floor(this.round) : Math.min(1, this.round)) : 0
  }
  /** Everyone has their own rhythm: some are quick to begin and slow to come back, some the other way. */
  private warp(u: number) {
    const a = this.act!
    if (a.group === 'together' || a.clip || a.group === 'dance') return u
    const by = this.alike ? 0 : 0.16 * (this.own[7] - 0.5) + (this.hand?.warp ?? 0)
    const v = u + by * Math.sin(u * TAU)
    return this.pulse && this.how && !this.alike ? beaten(v, this.pulse, this.how.snap) : v
  }
  /** How much the walk's own cycle is on (0 to 1 from one left heel to the next). */
  get beat() {
    return this.phase - Math.floor(this.phase)
  }

  // ── every frame ──

  step(person: Mannequin, seconds: number, dt: number) {
    this.meet(person)
    dt = clamp(dt, 0, 0.1)
    this.lived += dt
    const soon = this.fresh ? 1 : closing(0.13, dt)
    const run = this.running && this.walking ? this.pace.run : 0
    // (under a load nobody goes as they do with empty hands)
    this.borne += (marks(this.heft) - this.borne) * (this.fresh ? 1 : closing(0.45, dt))
    const own = laden(this.manner, this.borne)
    for (const c of WAYS) this.way[c] += ((run ? mix(own[c], this.running![c], run) : own[c]) - this.way[c]) * soon
    this.advance(person, dt)
    // to bed and out of it one goes through sitting: until then it is as if that was all that was asked
    const [act, posture] = [this.act, this.posture]
    if (this.via > 0) {
      this.act = null
      this.posture = this.by as Rest
    }
    this.pose(seconds, dt)
    if (this.fresh) {
      // (what is measured from the knees needs knees: once more, now that there are some)
      for (let i = 0; i < 2; i++) {
        this.settle(dt)
        this.pose(seconds, 0)
      }
    }
    this.settle(dt)
    this.smoothly(dt)
    this.solid(dt)
    this.fresh = false
    this.act = act
    this.posture = posture
    this.body.write(person)
    person.sway?.lend?.(this.lends())
    if (person.sway) person.sway.on = this.walking ? null : this.posture === 'chair' ? 'chair' : this.posture === 'lie' ? 'lie' : null
    if (this.ground === 'leads' && person.root) {
      person.root.position.set(this.place.x, this.place.y, this.place.z)
      person.root.rotation.y = this.place.yaw
    }
  }

  private thing: { grip: Grip; second?: Grip; solid?: Box } | null = null
  /** what they have, when it goes to a mouth */
  private eats: Eats | null = null
  private lips = (s: Side, g: Arr, at: number, to: Arr, o: number, burns = false) => {
    if (!this.eats || (this.holdsIn === 'L' ? 0 : 1) !== s) return
    const h = B.head * 4
    vTurn(L4, 0, this.body.g, h, 0, 0, 1)
    toLips(this.eats, s ? 'R' : 'L', this.figure, this.who?.recipe?.shape?.hands ?? 1, TURN.fromArray(g, at), this.tilt, Math.atan2(L4[0], L4[2]), AT, burns).toArray(to, o)
  }
  private solidNow: Solid = { at: arr(3), q: arr(4), half: [0, 0, 0] }
  /** Where the round body of what they hold is, by the two hands (as ./hands.ts puts it). */
  private box = (): Solid => {
    const { thing, body, solidNow: o, figure } = this
    const main = this.holdsIn === 'L' ? 0 : 3
    const { palm } = body
    strung(AT.fromArray(palm, main), ON.fromArray(palm, 3 - main), thing!, TURN)
    const { at, half } = thing!.solid!
    const g = thing!.grip.at
    const k = 1 / figure.tall
    ON.set(at[0] - g[0], at[1] - g[1], at[2] - g[2])
      .multiplyScalar(k)
      .applyQuaternion(TURN)
      .add(AT)
      .toArray(o.at)
    TURN.toArray(o.q)
    o.half = [half[0] * k, half[1] * k, half[2] * k]
    return o
  }
  /** The arms out of all that is solid: the last thing, whatever they were told. */
  private solid(dt: number) {
    const { p, act, body } = this
    const clip = !!act?.clip && !!clipOf(act.clip)
    const h = act?.holds?.[0]
    // (two hands on one thing stay on it)
    const both = !!h && !clip && (p.Ttw > 0.5 || (h.hand === 'both' && !h.one))
    this.apart.holds = this.thing && h && !h.one && p.Ttw > 0.5 ? this.box : null
    this.apart.step(dt, this.fresh, both, p.Ttt > 0.3, [!clip && body.held[0] > 0.5, !clip && body.held[1] > 0.5])
    this.givesWay(dt, both)
  }
  /** Where a hand is held off by the cloth under it: it is on that cloth, and not in it. */
  private readonly yields = [arr(3), arr(3)]
  /** What the cloth is told of each hand: how far it was moved for it, and whether it may lie there (it has nothing to do). */
  private lends() {
    const [sn, cs] = [Math.sin(this.place.yaw), Math.cos(this.place.yaw)]
    const { tall } = this.figure
    return this.yields.map(([x, h, z]) => ({ by: [(x * cs + z * sn) * tall, h * tall, (z * cs - x * sn) * tall] as V3, free: !this.thing && !this.act?.clip && !this.walking }))
  }
  private givesWay(dt: number, both: boolean) {
    const { body, yields: y, place, figure: f } = this
    const gives = this.fresh ? null : this.who?.sway?.gives
    const [sn, cs] = [Math.sin(place.yaw), Math.cos(place.yaw)]
    let any = false
    for (const s of [0, 1] as const) {
      const [x, h, z] = gives?.[s] ?? [0, 0, 0]
      // (what it was held off before is in where it stands now: this is what was still missing)
      const keep = gives ? Math.exp(-dt / 0.4) : 0
      for (const [t, v] of [x * cs - z * sn, h, x * sn + z * cs].entries()) y[s][t] = y[s][t] * keep + (v / f.tall) * 0.6
      const l = Math.hypot(y[s][0], y[s][1], y[s][2])
      if (l > 0.12) for (let t = 0; t < 3; t++) y[s][t] *= 0.12 / l
    }
    // (two hands on one thing go as one)
    const more = both ? (Math.hypot(...y[0]) > Math.hypot(...y[1]) ? y[0] : y[1]) : null
    for (const s of [0, 1] as const) {
      const [x, h, z] = more ?? y[s]
      if (Math.abs(x) + Math.abs(h) + Math.abs(z) < 1e-4) continue
      body.nudge(s, x, h, z)
      any = true
    }
    if (any) body.palms()
  }
  /** No arm and no foot turns faster than one can: where two ways to reach a place meet, it goes over from one to the
   *  other in a few frames. */
  private smoothly(dt: number) {
    const { body, last } = this
    const c = body.c
    let cut = false
    if (!this.fresh && dt > 0)
      for (const b of ALL) {
        // (a leg that stands goes as the body does)
        if (THIGHS.has(b) && !this.feet[b === LEG[0][0] || b === LEG[0][1] ? 0 : 1].free) continue
        const i = b * 4
        qMulInv(L4, 0, c, i, last, i)
        qLog(L4, 4, L4, 0)
        const far = Math.hypot(L4[4], L4[5], L4[6])
        const most = FAST * dt
        if (far <= most) continue
        if (LEGS.has(b)) cut = true
        const by = most / far
        qExp(L4, 0, L4[4] * by, L4[5] * by, L4[6] * by)
        qMul(c, i, L4, 0, last, i)
        qUnit(c, i)
      }
    // (a leg held back so has its foot lower or nearer than it was sent: out of the ground with it)
    if (cut || this.feet[0].stuck || this.feet[1].stuck) {
      body.stand()
      body.unbury(0)
      body.unbury(1)
    }
    last.set(c)
  }
  /** The ground covered, and the time of the walk and of the act. */
  private advance(person: Mannequin, dt: number) {
    // (whoever is in the air comes down first: a jump cannot be left in its middle)
    const [l, r] = this.feet
    const flies = !this.fresh && !this.walking && !l.held && !r.held && Math.min(l.sy, r.sy) > 0.05 && this.waits < 0.9
    this.waits = this.next && flies ? this.waits + dt : 0
    if (this.next && !flies) {
      const n = this.next
      this.next = null
      this.start(n.act, n.left, n.at, n.long)
    }
    const { place, travel, wish, way: m } = this
    if (this.ground === 'follows' && person.root) {
      const r = person.root
      const { x, z } = r.position
      const yaw = r.rotation.y
      travel.x = this.fresh ? 0 : x - place.x
      travel.z = this.fresh ? 0 : z - place.z
      travel.yaw = this.fresh ? 0 : wrap(yaw - place.yaw)
      place.x = x
      place.y = r.position.y
      place.z = z
      place.yaw = yaw
      if (dt > 0) {
        const [s, c] = [Math.sin(yaw), Math.cos(yaw)]
        const k = closing(0.05, dt)
        this.v += ((travel.x * s + travel.z * c) / dt - this.v) * k
        this.vs += ((travel.x * c - travel.z * s) / dt - this.vs) * k
        this.turn += (travel.yaw / dt - this.turn) * k
      }
    } else {
      // speed comes and goes as a body's does: sooner lost than found; whoever sits or digs stays
      const still = !this.up || this.posture !== 'stand' || (!!this.act && !this.act.upper)
      const v = still ? 0 : wish.v
      const rate = (Math.abs(v) > Math.abs(this.v) ? 2.4 : 3.2) * mix(0.6, 1.4, m.pace / 2) * dt
      this.v += clamp(v - this.v, -rate, rate)
      this.vs += clamp((still ? 0 : wish.side) - this.vs, -rate, rate)
      this.turn += ((still ? 0 : wish.turn) - this.turn) * closing(0.09, dt)
      const mid = place.yaw + (this.turn * dt) / 2
      travel.x = (Math.sin(mid) * this.v + Math.cos(mid) * this.vs) * dt
      travel.z = (Math.cos(mid) * this.v - Math.sin(mid) * this.vs) * dt
      travel.yaw = this.turn * dt
      place.x += travel.x
      place.z += travel.z
      place.yaw += travel.yaw
      if (this.floor) place.y = this.fresh ? this.floor(place.x, place.z) : place.y + (this.floor(place.x, place.z) - place.y) * closing(0.06, dt)
    }
    this.speed = Math.hypot(this.v, this.vs)
    const wants = this.ground === 'follows' ? this.speed > 0.12 : Math.hypot(wish.v, wish.side) > 0.02
    const free = this.up && this.posture === 'stand' && (!this.act || !!this.act.upper)
    const on = free && (this.walking ? wants || this.speed > 0.16 : wants && this.speed > 0.01)
    paceOf(this.figure, m, this.v || this.speed, this.pace)
    this.footfall = 0
    if (on) {
      // (the foot that bears less goes first)
      if (!this.walking) this.phase = this.pace.duty + (this.bears > 0 ? 0.5 : 0)
      const p0 = this.phase
      this.phase += dt / this.pace.cycle
      if (Math.floor(this.phase) > Math.floor(p0)) this.footfall = -1
      else {
        const by = second(m, this.pace.run)
        if (Math.floor(this.phase + by) > Math.floor(p0 + by)) this.footfall = 1
      }
    }
    this.walking = on
    this.hit = false
    if (this.posture !== this.shownAs && !this.fresh && (ON_GROUND.has(this.posture) || ON_GROUND.has(this.shownAs))) {
      // (whoever was put sitting on the ground gets up from there: their place is now where their feet will stand)
      if (this.back !== GROUND && !ON_GROUND.has(this.posture) && this.ground === 'leads') this.shift()
      if (!ON_GROUND.has(this.shownAs)) this.back = GROUND
      this.via = (ON_GROUND.has(this.posture) && ON_GROUND.has(this.shownAs) ? 0.5 : 0.8) / clamp(m.pace, 0.7, 1.4)
      this.by = 'gather'
    }
    if (this.fresh) this.back = ON_GROUND.has(this.posture) ? 0 : GROUND
    this.shownAs = this.posture
    this.via = Math.max(0, this.via - dt)
    const a = this.act
    if (!a || this.via > 0) return
    const u0 = this.round
    this.t += dt
    this.pause = Math.max(0, this.pause - dt)
    this.breath += ((this.pause > 0.3 ? 1 : 0) - this.breath) * closing(0.16, dt)
    // (now and then whoever works stops for a breath)
    const still = this.pause > 0 ? 0.06 + 0.94 * smooth(0.25, 0, this.pause) : 1
    this.round += (dt / this.long) * (this.alike ? 1 : (1 + 0.07 * drift(this.t * 0.4, this.k + 3)) * still)
    if (a.loop && WORKS.has(a.group) && Math.floor(this.round) > Math.floor(u0) && !this.alike) {
      const every = Math.max(2, Math.round((5 + Math.floor(this.own[8] * 7)) / clamp(1 + (this.how?.rest ?? 0), 0.2, 3)))
      if ((Math.floor(this.round) + this.k) % every === 0) this.pause = mix(0.6, 1.4, this.own[9]) / clamp(m.pace, 0.7, 1.4)
    }
    if (a.hits) {
      const [w0, w1] = [Math.floor(u0) + this.warp(u0 - Math.floor(u0)), Math.floor(this.round) + this.warp(this.round - Math.floor(this.round))]
      for (const h of a.hits) if (Math.floor(w1 - h) > Math.floor(w0 - h) && (a.loop || this.round < 1 + h)) this.hit = true
    }
    if (!a.loop && this.round >= 1 && this.again && !a.next) {
      // (a moment between two of them)
      if (this.round >= 1.25) this.start(a, this.left, undefined, this.lasts)
    } else if (!a.loop && this.round >= 1) this.start(a.next ? (ACTS.get(a.next) ?? null) : null, this.left, a.nextAt)
  }
  private shift() {
    const by = (GROUND - this.back) * this.figure.leg
    this.back = GROUND
    this.place.x += Math.sin(this.place.yaw) * by * this.figure.tall
    this.place.z += Math.cos(this.place.yaw) * by * this.figure.tall
    this.now[N * 4 + 2] -= by
  }
  /** + the left leg bears them, − the right (a standing person's weight goes from one to the other) */
  private bears = 0
  /** The side they do it on when no one says: one in nine works with the left hand; what needs no hand in particular
   *  (one on the hip, a scratch) is on either. */
  private lefty(a: Act | null) {
    // (whoever kneels has the left knee up)
    if (!a || a.group === 'together' || a.rest === 'kneel') return false
    const free = (a.group === 'stand' || a.group === 'feel' || a.group === 'rest') && !a.holds
    return free ? frac(this.own[6] * 7 + this.begun * 0.618) < 0.42 : this.own[6] < 0.11
  }
  private start(a: Act | null, left: boolean, at?: number, long?: number) {
    // (no one sits with their legs apart in a skirt)
    if (a?.clip && a.rest === 'floor' && this.figure.skirt > 0.33) a = ACTS.get('floor') ?? a
    const was = this.act
    this.begun++
    this.act = a
    this.left = left
    this.t = this.round = 0
    this.pause = this.breath = 0
    if (a?.loop && a.group !== 'together') this.round = frac(this.own[5] + this.begun * 0.37)
    if (a && at !== undefined) this.round = at
    this.from = Math.floor(this.round)
    const own = a && a.group !== 'dance' ? (this.hand?.pace ?? 1) : 1
    this.long = long ? long : a ? a.long / (this.way.pace * mix(0.9, 1.1, this.own[0]) * own) : 1
    this.pulse = a && this.how && !a.clip && a.group !== 'dance' && a.group !== 'together' ? beatOf(a, this.long, { ...this.ctx, f: this.figure, m: this.way, own: this.own }) : null
    // (a jump or a dance begins standing: up first)
    const { hip, leg } = this.figure
    if (a?.clip && a.rest === 'stand' && !this.fresh && hip + this.body.hip[1] < 0.72 * leg) {
      this.via = 0.6
      this.by = 'stand'
    }
    if (a && !a.upper) this.posture = a.rest
    // (what had its own way to be, a kneeling man's hammer, leaves him kneeling only while he hammers)
    else if (!a && was && !was.upper && !was.stays) this.posture = 'stand'
  }
  /** The hand that has what they do it with. */
  get holdsIn(): 'L' | 'R' {
    const h = this.act?.holds?.[0]
    return h && h.hand !== 'both' && this.main(h) === 0 ? 'L' : 'R'
  }
  private main(h: Hold): Side {
    return (h.hand === 'L') !== this.left ? 0 : 1
  }
  /** Which arms an act has: left, right. */
  has2(arms: Arms, s: Side) {
    return arms === 'both' || (arms !== 'none' && (arms === 'L') === ((s === 0) !== this.left))
  }

  /** The pose wanted now, made into turns. */
  private ctx: Ctx = { t: 0, u: 0, n: 0, feet: this.want, walks: false, f: null as unknown as Figure, m: null as unknown as Manner, own: [], grip: 0.15, rim: 0, front: 0, pinches: false }
  private pose(seconds: number, dt: number) {
    const { a, p, figure: f, way: m, body, act, ctx } = this
    const clip = act?.clip ? clipOf(act.clip) : null
    const whole = !!act && !act.upper
    const posture: Rest = this.walking ? 'stand' : this.posture
    Object.assign(ctx, {
      t: this.t,
      u: this.through,
      n: Math.floor(this.round) - this.from,
      pinches: this.pinches,
      f,
      m,
      own: this.own,
      walks: this.walking,
      rim: this.edge[0] / f.k / f.tall,
      front: this.edge[1] / f.k / f.tall,
    })
    // another way to stand, another act: the shown pose glides to it
    const stance: Held | undefined = this.walking || whole ? undefined : posture === 'stand' ? STANDS[this.ways.stand ?? ''] : posture === 'chair' ? SITS[this.ways.sit ?? ''] : undefined
    const hand: Hand | undefined = act && !this.alike ? this.hand : undefined
    this.lifts = !!stance?.lifts
    const mode = `${this.walking ? 'walk' : posture}/${stance?.he ?? ''}/${posture === 'floor' ? (this.ways.floor ?? '') : ''}/${act?.id ?? ''}/${this.left}/${clip ? 1 : 0}/${this.begun}`
    const changed = (this.changed = mode !== this.mode)
    this.mode = mode

    copyPose(p, RESTING)
    // (a clip has its own way to sit)
    if (!this.walking && !(whole && (clip || posture === 'stand')))
      this.bears = resting(posture, p, f, m, this.seat || (act?.seat ?? 0) * f.k * f.tall, seconds, this.k, this.back, stance, this.ways.floor)
    if (stance) this.bears = over(p, stance, this.bears, this.own[4] < 0.5, act?.upper?.arms ?? 'none', this.figure.skirt)
    if (this.walking) walk(f, m, this.pace, this.phase, this.v / f.tall, this.vs / f.tall, this.turn, p, this.want[0], this.want[1])
    if (act) {
      copyPose(a, act.base)
      const more = clamp(m.size, 0.5, 1.6) * (this.alike ? 1 : mix(0.86, 1.14, this.own[1]) * (hand?.size ?? 1)) * (1 + (act.vary ?? 0.1) * drift(this.round * 0.9, this.k + 5))
      if (act.moves) play(act.moves, this.through, this.long, a, act.base, more)
      act.play?.(a, ctx)
      if (this.how && this.pulse && !this.alike) {
        const stands = !this.walking && posture === 'stand' && act.rest === 'stand'
        this.frees = handsOf(a, act, this.how, this.pulse, this.through, this.t, { walks: this.walking, stands: stands && !stance?.as }) && stands
      }
      if (!this.alike) this.habits(a, act)
      if (hand) this.handles(a, act, hand)
      if (this.breath > 0.001 && act.rest === 'stand') {
        a.bx -= 0.1 * this.breath
        a.nx -= 0.3 * this.breath
        a.ny += (this.own[3] < 0.5 ? -0.4 : 0.4) * this.breath
      }
      if (a.Ttw > 0) {
        // (before a big belly a tool is held farther out)
        const { rings } = this.figure
        const out = Math.max(0, Math.max(rings[4], rings[7], rings[10], rings[13]) - 0.135)
        a.Tgz += out
        a.Taz += out * 0.5
      }
      if (this.left) mirror(a)
      this.merge(a, act, whole, clip ? 'stand' : posture)
      if (this.borne > 0.005) leans(p, act, this.borne, this.holdsIn === 'L' ? -1 : 1)
    }
    if (this.how && !act) curled(p, this.how)
    const calm = whole ? 0.5 : 1
    // (bent low, or as it was recorded, there is no room for all of a temper's own bend)
    const bend = this.how && whole ? calm * room(a, act) : calm
    // (a temper leans as it goes: standing, most of it is left out)
    const lean = m.lean - (this.walking ? 0 : 0.7 * this.leant)
    if (!this.walking) {
      if (posture === 'stand') p.hy -= (m.crouch * calm) / f.k
      this.stands(p)
    }
    // how this person holds themselves, over whatever they do
    const breath = Math.sin((seconds * TAU) / mix(4.4, 2.6, this.walking ? this.pace.run : 0) + this.own[2] * 9)
    p.bx += -0.011 * breath * m.breath
    p.nx += 0.008 * breath * m.breath
    p.nz += m.tilt + 0.025 * drift(seconds * 0.23, this.k + 11)
    const out = (this.walking ? 0 : m.armOut * 0.8) + 0.006 * breath
    p.Lout += out * (1 - p.Lw)
    p.Rout += out * (1 - p.Rw)
    this.looks(p, seconds, dt, whole)
    if (act?.holds) {
      this.wide(p, act.holds[0])
      this.tool(p, act.holds[0])
    }
    this.tilt = p.Ttl
    const tray = this.standsAt()?.map((v) => v / this.figure.tall) ?? this.lights ?? [f.lips[0], f.lips[1] - 0.01, f.lips[2] + 0.07]
    for (let i = 0; i < 3; i++) body.tray[i] = tray[i]
    body.trayOnHead = !act?.needs?.place
    this.reaches(p, dt)
    p.hy -= this.low / f.k
    p.hx -= this.sway * 0.02
    p.bx += this.rise * 0.55
    p.nx -= this.rise * 0.25
    if (clip) playClip(clip, this.through, body, f, p, this.want, this.left, lean * bend, m.bow * bend, whole, ON_GROUND.has(posture) && act?.id !== 'press' ? this.back : -1)
    else {
      body.trunk(p, lean * bend, m.bow * bend)
      if (posture !== 'lie' && !this.walking) this.stretch(p, lean * bend, m.bow * bend, posture === 'stand')
      // (on the way down to a seat hands go to where the thighs will be, not to where they are)
      if (posture !== 'stand' && this.glide > 0) for (const s of [0, 1] as const) body.legTo(s, this.want[s].x, this.want[s].y, this.want[s].z, this.want[s].p, this.want[s].yaw, this.want[s].kn)
      const s = this.holdsIn
      for (const h of SIDES) (this.eats && h === s ? intoOf(this.eats, h, f, AT) : AT.set(0, 0, 1)).toArray(body.into, h === 'L' ? 0 : 3)
      body.arms(p)
      // (not in a hug: arms that go round someone would draw the back down and down)
      // (how a hand is turned takes of its reach: what it was short of, the back gives from the next moment on)
      for (const s of [0, 1] as const) {
        const far = (s ? p.Rw : p.Lw) > 0.99 && !this.walking && p.Ttw < 0.5 && this.glide === 0 && !(this.meets[s] && this.alike) ? body.short(p, s) : 0
        this.short[s] = clamp(this.short[s] + (far > 0.004 ? far * 0.35 : -this.short[s] * 0.04), 0, 0.2)
      }
    }
    this.gliding(changed, dt, act?.into)
    body.clear()
  }
  /** What is only theirs in everything they do: how they stand to it, where the hands go, how the head is held. */
  private habits(a: Pose, act: Act) {
    const o = this.own
    const [p, q, r, s] = [o[1] - 0.5, o[8] - 0.5, o[9] - 0.5, o[10] - 0.5]
    // (what is held quite still differs only in how it is held: so it differs more)
    const much = act.upper ? 1.8 : 1
    a.bx += 0.09 * p * much
    a.by += 0.12 * q * much
    a.bz += 0.06 * r * much
    a.nx += 0.14 * s * much
    a.nz += 0.14 * q * much
    a.ny += 0.1 * r * much
    if (!act.steps && !act.upper && act.rest === 'stand') {
      a.FLz += 0.09 * q
      a.FRz -= 0.09 * q
      a.FLx += 0.05 * o[11]
      a.FRx += 0.05 * o[11]
      a.FLt += 0.2 * r
      a.FRt += 0.2 * s
      a.hy -= 0.03 * o[11]
    }
    if (act.rest === 'chair' && !act.steps) {
      // (feet drawn in or far out, knees together or not; hands farther along the thighs or back)
      const far = 0.07 * (o[4] - o[0])
      a.FLz += 0.1 * q + 0.07 * r + far
      a.FRz += 0.1 * q - 0.07 * r + far
      a.FLx += 0.05 * o[11]
      a.FRx += 0.05 * o[11]
      a.bx += 0.16 * p
      if (a.Ls === IN.thigh) a.Ly += 0.2 * s + 0.1 * (o[4] - 0.5)
      if (a.Rs === IN.thigh) a.Ry += 0.2 * r + 0.1 * (o[0] - 0.5)
      a.Lwt += 0.3 * r
      a.Rwt += 0.3 * s
    }
    // (both hands go together: what they hold or press stays between them)
    const [x, y, z] = [0.05 * s, 0.05 * r * much, 0.05 * p * much]
    for (const h of SIDES) {
      const k = h === 'L' ? 1 : -1
      for (const [sp, cx, cy, cz] of [
        [`${h}s`, `${h}x`, `${h}y`, `${h}z`],
        [`${h}s2`, `${h}x2`, `${h}y2`, `${h}z2`],
      ] as const) {
        const from = a[sp]
        if (from !== IN.chest && from !== IN.room) continue
        a[cx] += x * k
        a[cy] += from === IN.room ? 0 : y
        a[cz] += z
      }
      a[`${h}sw`] += 0.16 * o[h === 'L' ? 3 : 4]
      a[`${h}fw`] += 0.08 * p
      a[`${h}out`] += 0.07 * o[11]
      a[`${h}el`] = Math.max(0, a[`${h}el`] + 0.14 * r)
    }
    a.Tgx += x * 0.6
    a.Tax += x * 1.4
    a.Tgz += z * 0.6
    a.Taz += z * 1.2
  }
  /** The way they have of doing things, over any of them (./ways.ts, HANDS). */
  private handles(a: Pose, act: Act, h: Hand) {
    const whole = !act.upper
    const deep = this.how ? room(a, act) : 1
    const own = (act.group === 'dance' || !!act.clip ? 0.4 : 1) * deep
    const k = h.key as Partial<Pose> | undefined
    if (k) {
      for (const c of ['bx', 'by', 'bz', 'nx', 'nz'] as const) a[c] += (k[c] ?? 0) * own
      if (!this.walking && act.rest === 'stand') {
        a.pz += (k.pz ?? 0) * own
        a.px += (k.px ?? 0) * own
        // (feet that have steps of their own keep to them)
        if (whole && !act.steps) for (const c of ['hy', 'FLx', 'FRx', 'FLz', 'FRz'] as const) a[c] += (k[c] ?? 0) * deep
      }
    }
    if (h.bob && !this.walking && act.rest === 'stand' && !act.steps) a.hy -= h.bob * (0.5 - 0.5 * Math.cos(TAU * 2 * (act.long > 2.5 ? this.t / 1.4 : this.round)))
    if (h.round && act.group !== 'talk') a.ny += h.round * Math.tanh(2.5 * drift(this.t * 0.35, this.k + 21)) * (whole ? 0.7 : 1)
    if (h.free && act.upper?.arms === 'R' && !this.walking && this.posture === 'stand' && !STANDS[this.ways.stand ?? '']?.as) {
      const b = ACTS.get(h.free)!.base
      for (const c of ARMS) if (c[0] === 'L') a[c] = b[c]
      this.frees = true
    }
  }
  private frees = false
  /** An act's pose over how they rest: all of it, or the trunk, the head and the arms it asks for. */
  private merge(a: Pose, act: Act, whole: boolean, posture: Rest) {
    const p = this.p
    if (whole && posture === 'stand') return copyPose(p, a)
    const back = this.walking ? (act.upper?.back ?? 1) : 1
    // (over a seat, the seat's own places stay and the act's are over them)
    if (!this.walking) {
      p.hx += a.hx
      p.hy += a.hy
      p.hz += a.hz
      p.px += a.px
      p.py += a.py
      p.pz += a.pz
      p.FLx += a.FLx
      p.FLz += a.FLz
      p.FLy += a.FLy
      p.FLp += a.FLp
      p.FLt += a.FLt - RESTING.FLt
      p.FLkn += a.FLkn
      p.FRx += a.FRx
      p.FRz += a.FRz
      p.FRy += a.FRy
      p.FRp += a.FRp
      p.FRt += a.FRt - RESTING.FRt
      p.FRkn += a.FRkn
    }
    p.bx += a.bx * back
    p.by += a.by * back
    p.bz += a.bz * back
    p.nx += a.nx
    p.ny += a.ny
    p.nz += a.nz
    const arms = whole ? 'both' : act.upper!.arms
    const L = this.has2(arms, 0) || this.frees
    const R = this.has2(arms, 1) || this.frees
    this.frees = false
    for (let i = 0; i < ARMS.length; i++) {
      const c = ARMS[i]
      if (c[0] === 'T' || (c[0] === 'L' ? L : R)) p[c] = a[c]
    }
  }
  /** What the arms do not reach, the back bends to, and the knees. */
  private stretch(p: Pose, lean: number, bow: number, knees: boolean) {
    const { body } = this
    const f = this.figure
    // (a tool's own length reaches: over it one bends only a little)
    const tool = p.Ttw > 0.5
    let left = tool ? 0.3 : 0.75
    for (let round = 0; round < 3; round++) {
      let bend = 0
      let down = 0
      for (const s of [0, 1] as const) {
        const from = s ? p.Rs : p.Ls
        const w = s ? p.Rw : p.Lw
        if (w < 0.01 || (from !== IN.room && from !== IN.spot && from !== IN.tray && !(knees && from === IN.thigh))) continue
        if (from === IN.thigh && this.glide > 0) continue
        const lack = (body.beyond(p, s, REACH) + this.short[s]) * w
        if (lack <= 0) continue
        const a = Math.max(0, REACH[2] * REACH[3] - REACH[1] * REACH[4])
        // (knees bend for what is low; at a table the back does it)
        const low = knees && !tool ? 1 - smooth(0.25, 0.75, (body.p[ARM[s][0] * 3 + 1] + REACH[1] * f.arm) / f.hip) : 0
        const b = Math.max(0, -REACH[1]) * 0.7 * low
        const q = a * a + b * b + 0.03
        bend = Math.max(bend, (lack * a) / q)
        down = Math.max(down, (lack * b) / q)
      }
      bend = Math.min(bend, left)
      if (bend < 0.003 && down < 0.003) return
      left -= bend
      p.px += bend * 0.42
      p.bx += bend * 0.58
      p.nx -= bend * 0.4
      p.hy -= Math.min(0.2, down) / f.k
      // (the hips go back as the head goes forward)
      p.hz -= bend * (knees ? 0.16 : 0)
      body.trunk(p, lean, bow)
    }
  }
  private lifts = false
  /** The feet that a standing or a sitting pose wants. */
  private stands(p: Pose) {
    const f = this.figure
    const near = f.hipX * 1.06 * mix(1, this.way.width, 0.7)
    const toes = (this.way.toes - 0.12) * 0.6
    for (let s = 0; s < 2; s++) {
      const w = this.want[s]
      const sd = s ? -1 : 1
      w.x = sd * (near + (s ? p.FRx : p.FLx) * f.k)
      w.z = (s ? p.FRz : p.FLz) * f.k
      w.y = (s ? p.FRy : p.FLy) * f.k
      w.p = s ? p.FRp : p.FLp
      w.yaw = sd * ((s ? p.FRt : p.FLt) + toes)
      w.kn = s ? p.FRkn : p.FLkn
      w.down = w.y < 0.004 || !(this.act?.steps || this.lifts)
      w.air = 0
    }
  }
  /** The head and the eyes: to what they were told to look at, or about them now and then. */
  private looks(p: Pose, seconds: number, dt: number, busy: boolean) {
    const { gaze, place, figure: f, way: m } = this
    let yaw: number
    let up: number
    let much = 1
    const [aim, watching] = [this.sees, this.watching]
    if (aim) {
      const [s, c] = [Math.sin(place.yaw), Math.cos(place.yaw)]
      const [dx, dz] = [aim[0] - place.x, aim[2] - place.z]
      const [x, z] = [dx * c - dz * s, dx * s + dz * c]
      const eye = (this.body.p[B.head * 3 + 1] + 0.08 * f.head) * f.tall
      yaw = Math.atan2(x, z)
      // (what is right behind them they do not break their neck for)
      yaw = clamp(yaw, -1.9, 1.9) * (1 - 0.7 * smooth(2.2, 2.9, Math.abs(yaw)))
      up = clamp(Math.atan2(aim[1] - place.y - eye, Math.hypot(x, z)), -0.9, 0.7)
    } else {
      if (seconds > this.glanceAt || this.glanceAt - seconds > 12) {
        const d = this.rolls
        const home = d() < 0.5
        const far = m.restless * (busy ? 0.3 : 1)
        this.glance[0] = home ? 0 : d.bell() * 1.1 * far
        this.glance[1] = home ? 0 : (d.bell() * 0.24 - 0.05) * far
        this.glanceAt = seconds + (home ? 1.6 + d() * 3 : 0.9 + d() * 1.8) / mix(0.7, 1.3, clamp(m.restless))
      }
      yaw = this.glance[0]
      up = this.glance[1]
      much = 0.75
    }
    // (the eyes jump; the head sets off a moment later, and leaves them a part of the way)
    const { sent, goal, turning } = this
    if (Math.hypot(yaw - sent[0], up - sent[1]) > 0.2) this.late = mix(0.08, 0.17, this.own[2])
    sent[0] = yaw
    sent[1] = up
    this.late -= dt
    if (this.fresh || this.late <= 0) {
      goal[0] = yaw * much
      goal[1] = up * much
      goal[2] = this.lifted || watching ? 1 : 0
    }
    const e = this.fresh ? 1 : closing(0.02, dt)
    gaze[0] += (yaw - gaze[0]) * e
    gaze[1] += (up - gaze[1]) * e
    // the head: a spring with no overshoot, so it starts as softly as it stops
    const w = 11 * clamp(m.pace, 0.6, 1.4)
    const q = Math.exp(-w * dt)
    for (let i = 0; i < 3; i++) {
      if (this.fresh) {
        gaze[2 + i] = goal[i]
        turning[i] = 0
        continue
      }
      const x = gaze[2 + i] - goal[i]
      const j = turning[i] + x * w
      gaze[2 + i] += (x + j * dt) * q - x
      turning[i] = (turning[i] - j * w * dt) * q
    }
    const lift = gaze[4]
    // (who watches nods and shakes the head as the act has it, and the eyes go the other way)
    const [nod, shake] = this.act?.watches ? [this.a.nx * lift, this.a.ny * lift] : [0, 0]
    if (lift > 0.001) {
      // (what the trunk is turned and bent by, the neck takes back)
      const most = this.act?.watches ? 1 : 0.8
      p.nx = mix(p.nx, clamp(-most * (p.px + p.bx), -0.8, 0.3), lift) + nod
      p.ny = mix(p.ny, clamp(-most * (p.py + p.by), -0.6, 0.6), lift) + shake
      p.nz *= 1 - 0.6 * lift
    }
    // (the neck turns a third of a circle to both sides together; for more the shoulders come along)
    const back = Math.sign(gaze[2]) * Math.min(0.45, Math.max(0, Math.abs(gaze[2]) - 0.55) * 0.55)
    const neck = clamp((gaze[2] - back) * 0.85, -NECK, NECK)
    p.by += back
    p.ny = clamp(p.ny + neck, -1.3, 1.3)
    p.nx -= gaze[3] * 0.75
    if (this.nods < 1) {
      this.nods = Math.min(1, this.nods + dt / 0.95)
      const [a, b] = [clamp(this.nods / 0.55), clamp((this.nods - 0.5) / 0.5)]
      p.nx += 0.27 * Math.sin(Math.PI * a) ** 2 + 0.13 * Math.sin(Math.PI * b) ** 2
    }
    this.eyes[0] = clamp(gaze[0] - back - neck - shake, -0.5, 0.5)
    this.eyes[1] = clamp(gaze[1] - gaze[3] * 0.8 + nod, -0.3, 0.3)
  }
  private turning = arr(3)
  private spots(s: Side, x: number, y: number, z: number, much: number, tip: number) {
    const { spot } = this.body
    const p = this.p
    spot[s * 3] = x
    spot[s * 3 + 1] = y
    spot[s * 3 + 2] = z
    if (s === 0) {
      p.Ls = IN.spot
      p.Lx = p.Ly = p.Lz = p.Lk = 0
      p.Lw = much
      p.Ltip = tip
    } else {
      p.Rs = IN.spot
      p.Rx = p.Ry = p.Rz = p.Rk = 0
      p.Rw = much
      p.Rtip = tip
    }
  }
  private thumb(s: Side, x: number, y: number, z: number, much: number) {
    const p = this.p
    if (s === 0) {
      p.Ldk = 1
      p.Ldx = x
      p.Ldy = y
      p.Ldz = z
      p.Ldw = much
    } else {
      p.Rdk = 1
      p.Rdx = x
      p.Rdy = y
      p.Rdz = z
      p.Rdw = much
    }
  }
  /** Hands to a tool: where it is held and where its working end goes make its line, and the hands are on that line. */
  private tool(p: Pose, h: Hold) {
    const on = p.Ttw
    if (on <= 0.001) return
    const { figure: f } = this
    const k = f.k
    const g = this.grips ?? GRIPS[h.what]
    if (!g) return
    const main = this.main(h)
    // (a tool is as large as it is, whoever has it; the usual ones are made to a person's size)
    const size = this.grips ? 1 / f.tall : toolSize(f.tall) / f.tall
    if (p.Tts > 0.5) {
      // (told from between the shoulders: into the room)
      this.fromChest(p, 'g')
      this.fromChest(p, 'a')
    }
    let gx = p.Tgx * k
    let gy = p.Tgy * k
    let gz = p.Tgz * k
    if (g.apart) {
      // something between two hands: its middle, and how it is turned (aim: from the middle, forward)
      const yaw = Math.atan2(p.Tax - p.Tgx, p.Taz - p.Tgz || 1e-6)
      const half = (g.apart * (this.grips ? 1 : toolSize(f.tall))) / f.tall / 2
      const [c, s] = [Math.cos(yaw), Math.sin(yaw)]
      this.spots(0, gx + c * half, gy, gz - s * half, on, 1)
      this.spots(1, gx - c * half, gy, gz + s * half, on, 1)
      return
    }
    const long = g.end * size
    let dx = p.Tax * k - gx
    let dy = p.Tay * k - gy
    let dz = p.Taz * k - gz
    const l0 = Math.hypot(dx, dy, dz) || 1
    if (p.Ttt > 0) {
      // the working end is down on something: the hand stays where it is easy, and the end lands as far as the handle goes
      const down = Math.min(-dy, long * 0.985)
      const flat = Math.hypot(dx, dz) || 1e-6
      const far = Math.sqrt(Math.max(0, long * long - down * down))
      gy = mix(gy, p.Tay * k + down, p.Ttt)
      dx = mix(dx / l0, ((dx / flat) * far) / long, p.Ttt)
      dz = mix(dz / l0, ((dz / flat) * far) / long, p.Ttt)
      dy = mix(dy / l0, -down / long, p.Ttt)
    }
    const l = Math.hypot(dx, dy, dz) || 1
    dx /= l
    dy /= l
    dz /= l
    const o = (1 - main) as Side
    let far = (g.other ?? 0) * size
    // it goes where both arms can: off the body, and near enough. (The other hand slides up the handle as far as its arm
    // asks: a handle is a line, not two marks.) By where the shoulders were a moment ago.
    for (let round = 0; round < 3; round++) {
      for (const s of g.other === undefined ? ([main] as const) : ([main, o] as const)) {
        const t = s === main ? 0 : far
        if (this.body.off(s, gx + dx * t, gy + dy * t, gz + dz * t, 0.045, PUSH)) {
          gx += PUSH[0]
          gy += PUSH[1]
          gz += PUSH[2]
        }
        const at = ARM[s][0] * 3
        const sh = this.body.p
        const can = f.arm + 0.06 * f.hand
        const [ex, ey, ez] = [sh[at] - gx, sh[at + 1] - gy, sh[at + 2] - gz]
        if (s !== main && far > 0) {
          const along = ex * dx + ey * dy + ez * dz
          const off2 = ex * ex + ey * ey + ez * ez - along * along
          far = clamp(along + Math.sqrt(Math.max(0, can * can - off2)), 0.13 * size, g.other! * size)
        }
        const q = s === main ? 0 : far
        const [wx, wy, wz] = [ex - dx * q, ey - dy * q, ez - dz * q]
        const d = Math.hypot(wx, wy, wz)
        if (d > can) {
          const by = 1 - can / d
          gx += wx * by
          gy += wy * by
          gz += wz * by
        }
      }
      // (wherever that took it, what is down on the ground stays on it, and nothing goes deeper than it was sent)
      const tip = gy + dy * long
      const deep = p.Tay * k
      const to = p.Ttt > 0 ? mix(tip, deep, p.Ttt) : Math.max(tip, Math.min(0, deep))
      if (Math.abs(to - tip) > 1e-4) {
        dy = clamp((to - gy) / long, -0.985, 0.985)
        const flat = Math.hypot(dx, dz) || 1e-6
        const by = Math.sqrt(1 - dy * dy) / flat
        dx *= by
        dz *= by
      }
    }
    this.spots(main, gx, gy, gz, on, 1)
    // (a spade's top is held across: the thumb looks to the other side)
    if (g.thumb) this.thumb(main, dx * g.thumb, dy * g.thumb, dz * g.thumb, on)
    else {
      const q = Math.hypot(dx, dz) || 1
      const sd = main ? 1 : -1
      this.thumb(main, (sd * dz) / q, 0, (-sd * dx) / q, on)
    }
    if (g.other === undefined) return
    this.spots(o, gx + dx * far, gy + dy * far, gz + dz * far, on, 1)
    const th = g.thumb || -1
    this.thumb(o, dx * th, dy * th, dz * th, on)
    if (!this.thing || h.one) return
    // (over strings the palm looks at them, and the arm comes round from the front: as ./hands.ts turns a guitar)
    const k2 = dz + 0.12 * dy
    this.thumb(o, dx * k2, dy * k2 - 0.12, dz * k2 - 1, on)
    p[o ? 'Rdk' : 'Ldk'] = 2
  }
  private fromChest(p: Pose, w: 'g' | 'a') {
    const { g, p: at } = this.body
    const { k } = this.figure
    vTurn(PUSH, 0, g, B.chest * 4, p[`T${w}x`] * k, p[`T${w}y`] * k, p[`T${w}z`] * k)
    const [l, r] = [ARM[0][0] * 3, ARM[1][0] * 3]
    p[`T${w}x`] = (PUSH[0] + (at[l] + at[r]) / 2) / k
    p[`T${w}y`] = (PUSH[1] + (at[l + 1] + at[r + 1]) / 2) / k
    p[`T${w}z`] = (PUSH[2] + (at[l + 2] + at[r + 2]) / 2) / k
  }
  /** Something carried before the chest: the hands are as far apart as it is wide. */
  private wide(p: Pose, h: Hold) {
    const g = this.grips ?? GRIPS[h.what]
    // (a steering wheel's hands go round it by themselves)
    if (h.hand !== 'both' || !g?.apart || p.Ttw > 0.5 || h.what === 'wheel') return
    const { figure: f } = this
    const apart = g.apart * (h.near ?? 1)
    const at = this.body.p
    const [l, r] = [ARM[0][0] * 3, ARM[1][0] * 3]
    const between = Math.hypot(at[l] - at[r], at[l + 1] - at[r + 1], at[l + 2] - at[r + 2])
    const x = ((apart * (this.grips ? 1 : toolSize(f.tall))) / f.tall - between) / 2 / f.arm
    // (the same where it is taken from the ground: as far apart, their middle where it was; on the way each end by its own)
    const half = (apart * (this.grips ? 1 : toolSize(f.tall))) / f.tall / 2 / f.k
    for (const n of ['', '2'] as const) {
      const [ls, rs, lx, rx] = [`Ls${n}`, `Rs${n}`, `Lx${n}`, `Rx${n}`] as const
      const mid = (p[lx] - p[rx]) / 2
      if (p[ls] === IN.room && p[rs] === IN.room) [p[lx], p[rx]] = [half + mid, half - mid]
      if (p[ls] === IN.chest) p[lx] = x
      if (p[rs] === IN.chest) p[rx] = x
    }
  }
  /** A hand sent to a place of the world. */
  private reaches(p: Pose, dt: number) {
    const { place, figure: f } = this
    for (const s of [0, 1] as const) {
      const h = this.hands[s]
      h.w = this.fresh ? h.to : clamp(h.w + ((h.to ? 1 : -1) * dt) / 0.45)
      if (h.w <= 0) continue
      const [dx, dz] = [h.at[0] - place.x, h.at[2] - place.z]
      const [sn, cs] = [Math.sin(place.yaw), Math.cos(place.yaw)]
      const e = h.w * h.w * (3 - 2 * h.w)
      this.spots(s, (dx * cs - dz * sn) / f.tall, (h.at[1] - place.y) / f.tall, (dx * sn + dz * cs) / f.tall, e, h.tip)
      // (to what is lower than a hanging hand comes the knees bend: the back alone does not get there)
      // (as low as that asks, and no lower when the act or the other hand has them down already)
      const low = -(clamp((f.shoulder - f.arm * 0.9 - (h.at[1] - place.y) / f.tall) / (0.4 * f.leg)) * 0.4 * f.leg) / f.k
      if (low < p.hy) p.hy = mix(p.hy, low, e)
      if (s) p.Rdw = 0
      else p.Ldw = 0
      // (round a handle the thumb's side lies along it)
      if (h.along) this.thumb(s, h.along[0] * cs - h.along[2] * sn, h.along[1], h.along[0] * sn + h.along[2] * cs, e * 0.5)
    }
    closed(p, this.body, this.who, this.thick, this.hands, this.pinches && this.act?.holds ? (this.holdsIn === 'L' ? 0 : 1) : null)
    // (a partner's hand, or their back: ./pair.ts)
    for (const s of [0, 1] as const) {
      const h = this.meets[s]
      if (!h || h.w <= 0.001) continue
      const [sn, cs] = [Math.sin(place.yaw), Math.cos(place.yaw)]
      const [dx, dz] = [h.at[0] - place.x, h.at[2] - place.z]
      this.spots(s, (dx * cs - dz * sn) / f.tall, (h.at[1] - place.y) / f.tall, (dx * sn + dz * cs) / f.tall, clamp(h.w), h.tip ?? 1)
      const d = h.thumb ?? h.palm
      if (d) this.thumb(s, d[0] * cs - d[2] * sn, d[1], d[0] * sn + d[2] * cs, clamp(h.w))
      if (d && !h.thumb) p[s ? 'Rdk' : 'Ldk'] = 2
      if (h.fi !== undefined) p[s ? 'Rfi' : 'Lfi'] = mix(p[s ? 'Rfi' : 'Lfi'], h.fi, clamp(h.w))
      if (h.sw !== undefined) p[s ? 'Rsw' : 'Lsw'] = mix(p[s ? 'Rsw' : 'Lsw'], h.sw, clamp(h.w))
    }
  }

  /** From the pose that was shown to the one wanted: what lies between them fades, with the speed it had. */
  private gliding(changed: boolean, dt: number, into?: number) {
    const { body, off, vel, now, was, spin, was2 } = this
    const { c, hip } = body
    const H = N * 3
    if (this.fresh) {
      off.fill(0)
      vel.fill(0)
      spin.fill(0)
      this.glide = this.rise = 0
      was2.set(c)
    } else {
      // (what would jump, a reach that goes round the other way, glides too)
      let leap = false
      if (!changed && dt > 0)
        for (let i = 0; i < GLIDE.length; i++) {
          const b = GLIDE[i] * 4
          const far = 2 * Math.acos(Math.min(1, Math.abs(c[b] * was2[b] + c[b + 1] * was2[b + 1] + c[b + 2] * was2[b + 2] + c[b + 3] * was2[b + 3])))
          // (a hard blow is as quick, but it comes to it by degrees)
          if (far > LEAP && far > 2.2 * this.quick[i] + 0.1) {
            leap = true
            // (an arm glides as one; the rest goes on as it was going)
            const arm = ARM.find((l) => (l as readonly number[]).includes(GLIDE[i])) ?? [GLIDE[i]]
            for (const b of arm) this.jumped[b] = 1
          }
          this.quick[i] = far
        }
      was2.set(c)
      if (leap) {
        this.leapt = this.leapt || this.glide === 0
        for (let b = 0; b < N; b++) {
          if (!this.jumped[b]) continue
          qMulInv(L4, 0, now, b * 4, c, b * 4)
          qLog(off, b * 3, L4, 0)
          vel[b * 3] = vel[b * 3 + 1] = vel[b * 3 + 2] = 0
          this.jumped[b] = 0
        }
        this.glide = Math.max(this.glide, 0.3)
      } else if (changed) {
        this.leapt = false
        let far = 0
        for (let i = 0; i < GLIDE.length; i++) {
          const b = GLIDE[i]
          qMulInv(L4, 0, now, b * 4, c, b * 4)
          qLog(off, b * 3, L4, 0)
          far = Math.max(far, Math.hypot(off[b * 3], off[b * 3 + 1], off[b * 3 + 2]))
        }
        for (let i = 0; i < 3; i++) off[H + i] = now[N * 4 + i] - hip[i]
        this.fall = Math.hypot(off[H], off[H + 1], off[H + 2])
        vel.set(spin)
        this.glide = ((into ?? 0.45 + 0.16 * far) + Math.min(1.2, this.fall * 2.2)) / clamp(mix(1, this.way.pace, 0.7), 0.6, 1.5)
      }
      let up = 0
      if (this.glide > 0 && dt > 0) {
        // (a spring that comes to rest without going past)
        const w = 6.2 / this.glide
        const e = Math.exp(-w * dt)
        let most = 0
        for (let i = 0; i < off.length; i++) {
          const j = vel[i] + off[i] * w
          off[i] = (off[i] + j * dt) * e
          vel[i] = (vel[i] - j * w * dt) * e
          most = Math.max(most, Math.abs(off[i]))
        }
        // getting up and down: the trunk goes forward over the feet on the way
        const left = this.fall > 0.12 ? Math.min(1, Math.hypot(off[H], off[H + 1], off[H + 2]) / this.fall) : 0
        up = 4 * left * (1 - left) * smooth(0.12, 0.35, this.fall) * (this.posture === 'lie' ? 0 : 1)
        if (most < 1e-4) this.glide = 0
      }
      this.rise += (up - this.rise) * closing(0.05, dt)
      if (this.glide > 0) {
        for (let i = 0; i < GLIDE.length; i++) {
          const b = GLIDE[i]
          qExp(L4, 0, off[b * 3], off[b * 3 + 1], off[b * 3 + 2])
          qMul(c, b * 4, L4, 0, c, b * 4)
          qUnit(c, b * 4)
        }
        for (let i = 0; i < 3; i++) hip[i] += off[H + i]
        body.stand()
        body.hang()
        // (an arm that goes round the other way does it about its hand: that stays on what it does)
        if (this.leapt && !(this.act?.clip && clipOf(this.act.clip))) for (const s of [0, 1] as const) if ((s ? this.p.Rw : this.p.Lw) > 0.99) body.back(this.p, s)
      }
    }
    // what is shown now, and how fast it turns
    if (dt > 0 && !this.fresh) {
      was.set(now)
      for (let i = 0; i < GLIDE.length; i++) {
        const b = GLIDE[i]
        qMulInv(L4, 0, c, b * 4, was, b * 4)
        qLog(spin, b * 3, L4, 0)
        for (let q = 0; q < 3; q++) spin[b * 3 + q] = clamp(spin[b * 3 + q] / dt, -9, 9)
      }
      for (let i = 0; i < 3; i++) spin[H + i] = clamp((hip[i] - was[N * 4 + i]) / dt, -1.5, 1.5)
    }
    now.set(c)
    for (let i = 0; i < 3; i++) now[N * 4 + i] = hip[i]
  }

  // ── the feet ──

  private sn = 0
  private cs = 1
  // (in the world: metres; in the person's room: the body's own)
  private wx = (x: number, z: number) => this.place.x + (x * this.cs + z * this.sn) * this.figure.tall
  private wz = (x: number, z: number) => this.place.z + (z * this.cs - x * this.sn) * this.figure.tall
  private rx = (x: number, z: number) => ((x - this.place.x) * this.cs - (z - this.place.z) * this.sn) / this.figure.tall
  private rz = (x: number, z: number) => ((x - this.place.x) * this.sn + (z - this.place.z) * this.cs) / this.figure.tall
  /** It stands here, and here it stays. */
  private plant(o: Foot, x: number, z: number, yaw: number) {
    o.lx = this.wx(x, z)
    o.lz = this.wz(x, z)
    o.lyaw = this.place.yaw + yaw
  }
  /** A small step from where it is to where it should be. */
  private lift(o: Foot) {
    o.on = true
    o.waits = 0
    o.t = 0
    o.long = 0.32 / clamp(mix(1, this.way.pace, 0.6), 0.7, 1.4)
    o.x0 = this.wx(o.x, o.z)
    o.z0 = this.wz(o.x, o.z)
    o.yaw0 = this.place.yaw + o.yaw
    o.y = o.y0 = o.sy
    o.p = o.p0 = o.sp
  }
  /** A foot's place, or the nearest to it that the leg gets to from where the hips are on their way. */
  private within(s: number, w: Step): readonly [number, number] {
    const { body, figure: f } = this
    if (this.glide === 0) return [w.x, w.z]
    const t = LEG[s][0]
    body.at(t)
    const [x, z] = [body.p[t * 3], body.p[t * 3 + 2]]
    const most = Math.sqrt(Math.max(0.01, (0.98 * f.leg + f.heel) ** 2 - body.p[t * 3 + 1] ** 2))
    const d = Math.hypot(w.x - x, w.z - z)
    return d <= most ? [w.x, w.z] : [x + ((w.x - x) * most) / d, z + ((w.z - z) * most) / d]
  }
  /** The feet to the floor, and the legs to the feet. */
  private settle(dt: number) {
    const { feet, want, body, place, figure: f, way: m } = this
    this.sn = Math.sin(place.yaw)
    this.cs = Math.cos(place.yaw)
    let sway = 0
    const low = !this.walking && f.hip + body.hip[1] < 0.52 * f.leg
    const rests = low || (this.posture === 'chair' && this.glide < 0.5)
    for (let s = 0; s < 2; s++) {
      const o = feet[s]
      const w = want[s]
      const other = feet[1 - s]
      if (this.fresh) {
        Object.assign(o, w, { held: w.down, on: false, ox: 0, oz: 0, oyaw: 0, y0: 0, p0: 0, knee: w.kn })
        this.plant(o, w.x, w.z, w.yaw)
        continue
      }
      o.air = w.air
      if (this.walking && o.held && w.down && !o.gone) {
        // (left too far behind to stand even on its toe)
        const [x, z] = [this.rx(o.lx, o.lz), this.rz(o.lx, o.lz)]
        body.ankle(x, 0, z, 1, o.yaw, 18, F3)
        o.gone = z < 0 && body.need(s as Side, F3, 18) > 0.02
      }
      if (!w.down || !this.walking) o.gone = false
      // (the body is still up from a jump: a foot is not down before it can get there)
      let above = false
      if (!this.walking && !o.held && w.down && body.hip[1] > 0.02) {
        body.ankle(w.x, w.y, w.z, w.p, w.yaw, 18, F3)
        above = body.need(s as Side, F3, 18) > 0.012
      }
      if (w.down && !o.gone && !above) {
        if (!o.held) {
          o.held = true
          // (one that is still high up, as from a hop, has a step's way down)
          if (o.y < 0.03 ? this.walking || this.act?.steps || this.lifts : this.walking && o.y < 0.08) {
            this.plant(o, o.x, o.z, o.yaw)
            // (put down from higher than a step ends: it comes down in a few frames)
            o.y0 = o.sy - w.y
            o.p0 = o.sp - w.p
          } else this.lift(o)
        }
        // (sent elsewhere in the middle of a step: a new step, from where it is)
        else if (o.on && this.changed) this.lift(o)
        // (it goes on from how it stood)
        else if (this.changed) o.p0 = o.sp - w.p
        if (o.on) {
          // (a leg that cannot fold so far yet waits in the air for the hips to be on their way)
          if (o.stuck && o.t > 0.55 && o.waits < 0.9 && this.glide > 0) o.waits += dt
          else o.t += dt / o.long
          const q = Math.min(1, o.t)
          // (up first, then along, and down where it goes: it does not brush the floor)
          const e = smooth(0.1, 0.92, q)
          const [x0, z0] = [this.rx(o.x0, o.z0), this.rz(o.x0, o.z0)]
          const far = Math.hypot(w.x - x0, w.z - z0)
          o.x = mix(x0, w.x, e)
          o.z = mix(z0, w.z, e)
          o.yaw = mix(wrap(o.yaw0 - place.yaw), w.yaw + this.turn * o.long * 0.9, e)
          const arc = Math.sin(Math.PI * q) ** 2
          o.y = mix(o.y0, w.y, e) + arc * (0.02 + 0.1 * Math.min(0.5, far)) * (this.walking ? m.lift : Math.max(0.8, m.lift))
          // (heels that lay on the ground come off it before they go anywhere)
          if (o.p0 < -0.4) o.y += 0.05 * smooth(0, 0.12, q) * (1 - smooth(0.5, 1, q))
          o.p = mix(o.p0, w.p, e) + 0.35 * Math.sin(Math.PI * Math.min(1, q * 1.6)) * (1 - q) * Math.min(1, far * 6)
          sway += (s ? 1 : -1) * Math.sin(Math.PI * q)
          if (q >= 1) {
            o.on = false
            this.plant(o, o.x, o.z, o.yaw)
            // (what is left of how it was before the step is over)
            o.y0 = o.p0 = 0
          }
        } else {
          o.x = this.rx(o.lx, o.lz)
          o.z = this.rz(o.lx, o.lz)
          o.yaw = wrap(o.lyaw - place.yaw)
          const far = Math.hypot(o.x - w.x, o.z - w.z)
          const off = !this.walking && (far > 0.03 || Math.abs(wrap(o.yaw - w.yaw)) > 0.3)
          const k = closing(0.05, dt)
          o.y0 -= o.y0 * k
          o.p0 -= o.p0 * k
          // (it lies as it will where it will: a foot that waits for its step stands flat)
          const there = off ? 1 - smooth(0.05, 0.25, far) : 1
          o.y = this.walking ? w.y + o.y0 : o.y + (w.y * there - o.y) * k
          o.p = this.walking ? w.p + o.p0 : o.p + (w.p - o.p) * k * there
          if (off) {
            const [x, z] = this.within(s, w)
            // (whoever sits has both feet free: the second goes soon after the first)
            if (o.stuck || (rests && (!other.on || other.t > 0.35) && !(this.via > 0 && far < 0.2))) this.lift(o)
            else if (!other.on && other.held && Math.hypot(x - w.x, z - w.z) < 0.04) this.lift(o)
          }
        }
      } else {
        if (o.held || this.changed) {
          // it leaves from where it stood, and is in its own path again before it lands
          o.held = o.on = false
          o.ox = o.x - w.x
          o.oz = o.z - w.z
          o.oyaw = wrap(o.yaw - w.yaw)
          o.y0 = o.sy - w.y
          o.p0 = o.sp - w.p
          o.t = 0
        }
        o.t += dt
        let q = 1
        if (w.air > 0) q = 1 - smooth(0, 0.92, w.air)
        else {
          // (up first, then over to its own path)
          const k = 1 - closing(0.05, dt) * Math.min(1, o.t / 0.1)
          o.ox *= k
          o.oz *= k
          o.oyaw *= k
          o.y0 *= k
          o.p0 *= k
        }
        o.x = w.x + o.ox * q
        o.z = w.z + o.oz * q
        o.yaw = w.yaw + o.oyaw * q
        o.y = Math.max(0, w.y + o.y0 * q)
        const off = Math.min(0.05, 0.4 * Math.hypot(o.ox, o.oz)) * (w.air > 0 ? Math.min(1, 8 * w.air) * q : 1) * Math.min(1, o.t / 0.05)
        o.y += off * Math.max(0, 1 - o.y / 0.05)
        o.p = w.p + o.p0 * q
      }
      o.knee += (w.kn - o.knee) * closing(0.07, dt)
    }
    this.sway += ((this.walking ? 0 : clamp(sway, -1, 1)) - this.sway) * closing(0.06, dt)

    // the hips as high as both legs allow
    const seated = !this.walking && (this.posture === 'chair' || this.posture === 'saddle')
    let need = -1
    // (a foot that steps under low hips has no room there: they rise a little to let it by, as anyone's do)
    let up = 0
    if (!seated && !this.walking)
      for (const s of [0, 1] as const) {
        const o = feet[s]
        if (!o.held || (!o.on && this.glide === 0)) continue
        body.ankle(o.x, o.y, o.z, o.p, o.yaw, 18, F3)
        up = Math.max(up, Math.min(0.3, body.tight(s, F3, 18)))
      }
    this.eased += (up - this.eased) * closing(up > this.eased ? 0.035 : 0.09, dt)
    if (this.eased > 0.001) body.lower(-this.eased)
    for (const s of [0, 1] as const) {
      const o = feet[s]
      let y = o.y
      let p = o.p
      let over = 0
      let slope = 0
      if (this.floor) {
        const [x, z] = [this.wx(o.x, o.z), this.wz(o.x, o.z)]
        over = (this.floor(x, z) - place.y) / f.tall
        y += over
        if (o.held && !o.on) {
          // (the sole lies along the slope)
          const [ux, uz] = [Math.sin(place.yaw + o.yaw) * 0.09 * f.tall, Math.cos(place.yaw + o.yaw) * 0.09 * f.tall]
          slope = Math.atan2(this.floor(x + ux, z + uz) - this.floor(x - ux, z - uz), 0.18 * f.tall)
          if (Math.abs(slope) > 0.6 || Math.abs(p) > 0.4) slope = 0
          p -= slope
        }
      }
      body.over[s] = over
      body.ankle(o.x, y, o.z, p, o.yaw, 18, F3)
      let lack = body.need(s, F3, 18)
      if (o.held && !o.on && p > -0.05) {
        // a foot left behind rises on its toe before the hips have to come down: the less, the less it is behind
        const most = 1 - smooth(-0.04, 0.1, o.z - body.hip[2])
        for (let i = 0; i < 5 && lack > 1e-4 && p < most; i++) {
          p = Math.min(most, p + (lack / (f.toe + 0.02)) * 1.15)
          body.ankle(o.x, y, o.z, p, o.yaw, 18, F3)
          lack = body.need(s, F3, 18)
        }
      }
      if (seated)
        // a seat too high: the feet hang
        for (let i = 0; i < 6 && lack > 0; i++) {
          y += lack * 1.02
          p = Math.min(0.5, p + lack * 1.5)
          body.ankle(o.x, y, o.z, p, o.yaw, 18, F3)
          lack = body.need(s, F3, 18)
        }
      if (!seated && o.held && !o.on && dt > 0 && !this.fresh && !this.walking) {
        // (a heel comes up and down in its time, whatever the hips do)
        const was = this.shown[s * 2 + 1]
        const to = clamp(p, was - 7 * dt, was + 12 * dt)
        if (to !== p && to > -0.05 && was > -0.05) {
          p = to
          body.ankle(o.x, y, o.z, p, o.yaw, 18, F3)
          lack = body.need(s, F3, 18)
        }
      }
      this.shown[s * 2] = y
      this.shown[s * 2 + 1] = p
      o.sy = y - over
      o.sp = p + slope
      // (a foot in the air asks for the hips only as it comes down)
      if (lack > 0) lack *= o.on ? smooth(0.55, 1, o.t) : o.held ? 1 : smooth(0.55, 1, want[s].air)
      if (!seated) need = Math.max(need, lack)
    }
    if (need > 0) {
      body.lower(need)
      this.low += need
    } else this.low += (Math.max(0, this.low + need) - this.low) * closing(0.07, dt)
    for (const s of [0, 1] as const) {
      const o = feet[s]
      o.free = o.held && !o.on ? 0 : Math.min(1, o.free + dt / 0.1)
      o.stuck = body.legTo(s, o.x, this.shown[s * 2], o.z, this.shown[s * 2 + 1], o.yaw, o.knee, o.free * (1 - smooth(0.7, 1, o.on ? o.t : want[s].air)))
    }
  }
  /** Where a foot is, in the world: its sole's place, whether it bears, how far it is rolled (for tests and dust). */
  foot(s: Side) {
    const o = this.feet[s]
    return {
      x: this.wx(o.x, o.z),
      z: this.wz(o.x, o.z),
      yaw: this.place.yaw + o.yaw,
      down: o.held && !o.on && !(o.stuck && this.glide > 0) && this.shown[s * 2] - this.body.over[s] < 0.004,
      y: this.shown[s * 2],
      p: this.shown[s * 2 + 1],
    }
  }
}
