import * as THREE from 'three'
import { creator } from '../../people/creator/app'
import { dice } from '../base/dice'
import { began, caresOf, things } from '../../../src/life/care'
import { arrives, moveAt, read } from '../../../src/life/read'
import { judging } from '../../../src/life/rules'
import { byId, DAY, HOUR, PICTURES, type Move, type Person, type Picture, type State, type World } from '../../../src/life/rows'
import { B } from '../motion/figure'
import type { Place } from '../place/engine'
import { doorsOf } from '../place/doors'
import { Cutter } from '../../people/engine/cut'
import { Dresses } from '../life/dresses'
import { closetKey, closetOn } from './closet'
import { Homes } from '../place/homes'
import { keep as keepAs } from '../place/keep'
import { PlaceStage, type Actor } from '../place/stage'
import { found, sameKept, tended, undone } from '../place/tended'
import { seasonOf } from '../place/weather'
import { cardsIn, peopleOf } from '../checks/lived'
import type { Now, Show } from '../checks/shape'
import { begin, line, livesIn, LOOKS, Play, roomsOf, stir, tell, town, wishAt, write } from './joins'
import { clearSide, faces, dayOf, digits, hourOf, ICONS, pictureOf, sayAt, sift, signAt, touched, words, type Face, type Spot } from './signs'
import type { Things } from './things'
import { $, chip, el, h, keep, kept, row } from './ui'

// The tab of the world that runs by itself: five neighbours live a day that is written ahead (../life/write.ts) and played
// (../life/play.ts). Here are its clock, whom one follows, what is seen over heads, and what a tap brings.

const PACES = [1, 4, 20]
/** the hour a world opens at: everyone is out */
const MORNING = 8
/** so much of the day is written at a time: a quarter of an hour, so that no frame waits for it */
const STEP = HOUR / 4
/** from so far someone is followed, in metres */
const AWAY = 13
/** the camera is someone among them only this low (metres): from above nobody meets its eye */
const EYE = 3.5
/** how long a rain is that one asks for */
const RAIN = 1.5 * HOUR
/** the seasons, by a month of each */
const SEASONS: readonly [number, string][] = [[4, 'אביב'], [7, 'קיץ'], [10, 'סתיו'], [1, 'חורף']] // prettier-ignore
/** so many numbers are tried for one in which all five can live */
const TRIES = 12

/** how old a left town is (0 to 1): that stays, however well it is looked after */
const YEARS = 0.35

const icon = (p: Picture | null) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  s.setAttribute('viewBox', '0 0 24 24')
  s.setAttribute('aria-hidden', 'true')
  s.append(document.createElementNS('http://www.w3.org/2000/svg', 'use'))
  draw(s, p)
  return s
}
const draw = (s: SVGElement, p: Picture | null) => {
  if (s.dataset.p === (p ?? '')) return
  s.dataset.p = p ?? ''
  s.style.visibility = p ? '' : 'hidden'
  if (p) s.firstElementChild!.setAttribute('href', `#p-${p}`)
}
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>'
const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5v14M15.5 5v14" stroke-width="4"/></svg>'
/** (Safari has no idle time to give: a little later is as good) */
const idle = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 150 }) : setTimeout(f, 40))
const breath = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()))

/** How high the middle of a head is now (they may sit). */
const highOf = (a: Actor) => a.mover.body.p[B.head * 3 + 1] * a.mover.figure.tall

/** One of the five, as the page has them. */
type One = {
  p: Person
  a: Actor | null
  chip: HTMLButtonElement
  pic: SVGElement
  /** over their head */
  sign: HTMLElement
  over: SVGElement
  say: HTMLElement
  spot: Spot
  /** what is over them now, looked up a few times a second */
  picture: Picture | null
  line: string | null
  here: boolean
}

export type Visit = Extract<Show, { tab: 'life' }>

export class Life {
  n = kept<number>('life:n') ?? 1
  t = MORNING * HOUR
  pace = 1
  plays = true
  world: World | null = null
  state: State | null = null
  stage: PlaceStage | null = null
  followed: string | null = null
  private month = kept<number>('life:month') ?? new Date().getMonth() + 1
  /** whether the place was left by all before they came, and they mend it as the days go */
  /** a moment that another tab asks to be shown (checks-tab.ts): its place is made as it was there, and opens at it. What is
   *  chosen here stays as it was, and comes back with the next world */
  visit: Visit | null = null
  /** the number that was asked for last, though it may still be in the making */
  private wants = this.n
  private left = kept<boolean>('life:left') ?? false
  /** how it is kept as it is drawn now, when that was last asked (the farm's hour, the page's own seconds), and whether it is being made again */
  private mended = { hour: -1, at: 0, busy: false }
  /** the rains there were, for how wet it is */
  private rains: { t: number; to: number }[] = []
  private play: Play | null = null
  /** who wears what, and who makes the bodies for it */
  private dresses: Dresses | null = null
  private cutter: Cutter | null = null
  /** the homes that have a room, one of them open at a time */
  private homes: Homes | null = null
  private ones: One[] = []
  private spots: Spot[] = []
  private card: string | null = null
  /** a moment that is asked for and not written yet */
  private goal: number | null = null
  /** what belongs to a world that has gone is let go by this */
  private turn = 0
  private open = false
  private writing = false
  private still = false
  private s!: Things
  private readonly ui: ReturnType<Life['controls']>
  private told = ''
  private looked = 0
  private painted = ''

  constructor(
    /** the place's stage, for whoever counts and drops it */
    readonly stands: (s: PlaceStage | null) => void,
    readonly busy: (on: boolean) => void,
  ) {
    this.ui = this.controls()
  }

  // ── coming and going ──

  enter(s: Things) {
    this.s = s
    this.open = true
    $('e-things').classList.add('life')
    $('panel2').replaceChildren(this.ui.panel)
    $('stage2').append(this.ui.signs, this.ui.card, this.ui.shut)
    s.canvas.addEventListener('pointerdown', this.down)
    s.canvas.addEventListener('pointerup', this.up)
    document.addEventListener('visibilitychange', this.ahead)
    // (whoever asked for less motion begins it by themselves, and the camera jumps)
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (this.still) this.plays = false
    this.buttons()
    void this.make(this.visit?.n ?? this.n, this.visit)
    this.visit = null
  }
  leave() {
    this.open = false
    this.drop()
    $('e-things').classList.remove('life')
    this.ui.signs.remove()
    this.ui.card.remove()
    this.ui.shut.remove()
    $('stage2').style.removeProperty('--halo')
    this.s.canvas.removeEventListener('pointerdown', this.down)
    this.s.canvas.removeEventListener('pointerup', this.up)
    document.removeEventListener('visibilitychange', this.ahead)
  }
  private drop() {
    this.turn++
    this.homes?.drop()
    this.homes = null
    this.dresses?.drop()
    this.cutter?.drop()
    this.dresses = this.cutter = null
    this.stage?.drop()
    this.stage = this.world = this.state = this.play = null
    this.stands(null)
    this.ones = []
    this.spots = []
    this.goal = null
    this.asked = null
    this.rains = []
    this.stirs = 0
    this.mended = { hour: -1, at: 0, busy: false }
    this.gliding = false
    this.followed = null
    this.card = null
    this.told = this.painted = ''
    this.ui.signs.replaceChildren()
    this.ui.people.replaceChildren()
    this.ui.day.replaceChildren()
    this.show(null)
  }
  /** Another world: its place, who lives in it, and their day. */
  async make(n: number, visit: Visit | null = null) {
    this.drop()
    this.wants = n
    const mine = this.turn
    const gone = () => mine !== this.turn || !this.open
    this.busy(true)
    this.ui.note.textContent = visit ? `מתוך הבדיקות: מקום ${n}, יום ${dayOf(visit.t) + 1}` : ''
    $('fail2').hidden = true
    const month = visit?.month ?? this.month
    try {
      const others = visit?.folk ? peopleOf(n, true, cardsIn(creator.cards())) : null
      let plan: Place | null = null
      let world: World | string = ''
      for (let k = 0; k < TRIES && typeof world === 'string'; k++) {
        if (k) n++
        plan = await this.slowly(town(n), gone)
        const who = plan && (await this.slowly(livesIn(n, plan, month, true, others?.people), gone))
        if (who === null) return
        world = who
      }
      if (!plan || typeof world === 'string') throw new Error(world as string)
      this.n = n
      if (!visit) keep('life:n', n)
      this.ui.number.value = String(n)
      if (this.left && !visit) {
        world = { ...world, left: found(things(world), n) }
        plan = await this.slowly(keepAs(plan, tended(plan, began(world), YEARS), n), gone)
        if (!plan) return
      }
      const s = this.s
      s.scene.getObjectByName('floor')!.visible = false
      const stage = (this.stage = new PlaceStage(plan, { scene: s.scene, cam: s.cam, sun: s.sun, hemi: s.hemi }, n))
      this.stands(stage)
      stage.weather.season = seasonOf(month)
      s.orbit.enablePan = true
      s.framed = () => this.whole()
      this.whole()
      this.world = world
      this.t = visit?.t ?? MORNING * HOUR
      this.state = begin(world)
      this.dawn()
      stage.calm = this.still
      s.step = (t, dt) => stage.step(t, dt)
      // (the clock stands until they are all there; the place may be looked at meanwhile)
      const store = await creator.ready()
      if (gone()) return
      const guests = world.people.map((p, k) => ({ id: p.id, wish: (others?.looks ?? LOOKS)[p.id], seed: dice(n).of('ways').of(k)() * 1e9 }))
      while (this.state && this.state.until < this.t + HOUR) {
        const t0 = performance.now()
        while (this.state.until < this.t + HOUR && performance.now() - t0 < 14) this.writeOn()
        await breath()
        if (gone()) return
      }
      await stage.cast(store, guests, breath)
      if (gone()) return
      this.play = new Play(world, stage.guests)
      const doors = doorsOf(plan)
      this.play.leaves = doors
      this.play.opens = (id, open) => {
        const q = doors.get(id)
        if (q) stage.opens(id, q, open)
      }
      this.homes = new Homes(stage, (this.play.rooms = roomsOf(world)))
      this.play.show(this.state)
      const [play, cutter] = [this.play, (this.cutter = new Cutter(store, 'cut.js'))]
      this.dresses = new Dresses(world, LOOKS, creator.cards(), { make: (r) => cutter.make(r), redress: (id, to) => stage.redress(id, to), seen: (id) => play.drawn(id) })
      this.dresses.rain = (t) => this.rains.some((q) => q.t <= t && t < q.to)
      this.people()
      stage.drive = this.frame
      // (it opens near someone: from far off five people are five dots)
      const out = this.ones.filter((o) => !read(this.state!.lists[o.p.id], this.t).hidden)
      const first = out.find((o) => read(this.state!.lists[o.p.id], this.t).move.scene) ?? out[0]
      if (visit?.who) this.follow(visit.who)
      else if (first) this.follow(first.p.id, false)
      this.ahead()
    } catch (x) {
      // (one that was left in its middle has nothing to say)
      if (gone()) return
      console.error(x)
      $('fail2').hidden = false
    }
    this.busy(false)
  }
  /** What takes long, a little of it each frame, so that the page goes on; null: this world has gone meanwhile. */
  private async slowly<T>(g: Generator<unknown, T>, gone: () => boolean, ms = 14): Promise<T | null> {
    for (;;) {
      const t0 = performance.now()
      while (performance.now() - t0 < ms) {
        const q = g.next()
        if (q.done) return q.value
      }
      await breath()
      if (gone()) return null
    }
  }

  // ── the day ──

  /** Writes on in idle moments, a little at a time: to the end of this day and a little into the next. */
  private readonly ahead = () => {
    if (this.writing || document.hidden || !this.state || this.written()) return
    this.writing = true
    const mine = this.turn
    idle(() => {
      this.writing = false
      const t0 = performance.now()
      while (mine === this.turn && this.state && !this.written() && performance.now() - t0 < 8) this.writeOn()
      this.ahead()
    })
  }
  /** A town that was left, as its people have put it right by now: looked at once an hour of theirs, and made again a thing at
   *  a time, only what has changed. */
  private async tend() {
    const { mended, world, state, stage } = this
    if (!world?.left || !state || !stage) return
    const [hour, now] = [Math.floor(this.t / HOUR), performance.now()]
    if (mended.busy || hour === mended.hour || now - mended.at < 4000) return
    Object.assign(mended, { hour, at: now })
    const cares = caresOf(world, state, hour * HOUR)
    this.ui.state.textContent = `${Math.round((1 - undone(cares)) * 100)}% מהעיירה מסודר`
    const kept = tended(stage.plan, cares, YEARS)
    if (sameKept(stage.plan.kept, kept)) return
    mended.busy = true
    const mine = this.turn
    const gone = () => mine !== this.turn || !this.open
    try {
      const plan = await this.slowly(keepAs(stage.plan, kept, this.n), gone, 6)
      if (plan) await this.slowly(stage.standing(plan), gone, 6)
    } catch (x) {
      // (the town stays as it was; an hour later it is tried again)
      console.error(x)
    }
    mended.busy = false
  }
  /** The days that were written so far, for the checks that are always on; null where a hand had a part in them (a rain that was
   *  called, a wish given, a place left by all): the judge would have to be told of it. */
  lived(): { key: string; now: () => Generator<void, Now> } | null {
    const { world, state, n } = this
    if (!world || !state || !this.play || world.left || this.stirs) return null
    const day = dayOf(state.until)
    return {
      key: `life ${this.n} ${world.month} ${day}`,
      *now() {
        return {
          place: { n, world, rooms: roomsOf(world), days: day, lists: state.lists, faults: yield* judging(world, state) },
          show: (n, t, who) => ({ tab: 'life', n, month: world.month!, folk: !world.people.every((p) => LOOKS[p.id]), t, ...(who && { who }) }),
        }
      },
    }
  }
  private written = () => this.state!.until >= (dayOf(this.t) + 1) * DAY + 2 * HOUR
  private writeOn() {
    this.state = write(this.world!, this.state!, this.state!.until + STEP)
    this.play?.show(this.state)
  }
  /** Straight to a moment. */
  to(t: number) {
    this.goal = Math.max(0, t)
    this.asked = null
  }
  private readonly frame = (_: number, dt: number) => {
    if (!this.state || !this.play) return
    let by = this.plays ? dt * this.pace : 0
    if (this.goal !== null) {
      // (a day that is not written that far is written first, some of it each frame)
      const t0 = performance.now()
      while (this.goal >= this.state.until && performance.now() - t0 < 24) this.writeOn()
      if (this.goal < this.state.until) {
        this.t = this.goal
        this.jumped = true
        this.goal = null
        this.looked = 0
      }
      by = 0
    } else if (by) {
      const day = dayOf(this.t)
      this.t = Math.min(this.t + by, this.state.until - 0.01)
      if (dayOf(this.t) !== day || this.t + HOUR > this.state.until) this.ahead()
    }
    this.stage!.quick = this.pace > 4
    this.stage!.weather.rain = this.raining() ? 1 : 0
    this.stage!.hourIs(hourOf(this.t))
    // (whoever looks on is the one they notice, at the pace of life)
    const eye = this.s.cam.position
    this.play.player = this.pace === 1 && eye.y < EYE ? eye.toArray(this.eye) : null
    this.dresses?.step(this.state.lists, this.t, this.plays ? this.pace : 1)
    this.play.step(this.t, dt)
    // (the home of whoever is gone with opens; nobody is seen in the others)
    const gone = this.ones.find((o) => o.p.id === this.followed)?.a?.p.root.position
    this.homes?.step(this.s.cam, gone ?? null)
    this.play.open = this.homes?.open ?? null
    this.folds()
    this.ui.shut.hidden = !this.play.open
    this.camera(dt)
    this.looked -= dt
    if (this.looked <= 0) {
      this.looked = 0.2
      void this.tend()
      this.dawn()
      this.look()
    }
    this.over()
  }
  /** The folding screen of the open home, by whoever changes behind it. */
  private folds() {
    const folds = this.homes?.folds
    if (!folds) return
    const home = this.homes!.open
    for (const o of this.ones) {
      const q = this.now(o.p.id)?.site?.startsWith(`${home}:`) && this.dresses?.behind(o.p.id, this.state!.lists, this.t)
      if (q) return folds.at(q.u, o.a?.mover.figure.tall, q.was, q.now)
    }
    folds.at(null)
  }
  private readonly eye: [number, number, number] = [0, 0, 0]
  private readonly raining = () => this.rains.some((q) => q.t <= this.t && this.t < q.to)
  /** Clouds come over; it rains for an hour and a half, and then it is over by itself. */
  private pours() {
    if (!this.state || this.raining()) return
    const one = { t: this.t, to: this.t + RAIN }
    this.rains.push(one)
    this.change({ kind: 'rain', ...one })
    this.plays = true
    this.buttons()
  }
  /** The light and the sky of the hour. */
  private dawn() {
    const stage = this.stage!
    stage.hourIs(hourOf(this.t))
    const sky = stage.sky()[0]
    if (sky === this.painted) return
    this.painted = sky
    const s = $('stage2').style
    s.setProperty('--sky', sky)
    // (the pale glow behind a place is the day's)
    const c = new THREE.Color(sky)
    s.setProperty('--halo', `rgb(255 255 255 / ${Math.min(0.6, 0.05 + (c.r + c.g + c.b) * 0.3).toFixed(2)})`)
  }

  // ── the people, over their heads and in the panel ──

  private people() {
    this.ones = this.world!.people.map((p) => {
      const [pic, over] = [icon(null), icon(null)]
      const say = el('span', { className: 'say', hidden: true })
      const sign = el('div', { className: 'sign', hidden: true }, say, over)
      const b = chip('', false, () => this.follow(this.followed === p.id ? null : p.id))
      b.className = 'who'
      b.append(pic, p.name)
      const spot: Spot = { x: 0, y: 0, w: 0, h: 0, rank: 0, on: false }
      return { p, a: this.stage!.guests.get(p.id) ?? null, chip: b, pic, sign, over, say, spot, picture: null, line: null, here: false }
    })
    this.spots = this.ones.map((o) => o.spot)
    this.ui.people.replaceChildren(...this.ones.map((o) => o.chip))
    this.ui.signs.replaceChildren(...this.ones.map((o) => o.sign))
    this.looked = 0
  }
  /** The wish that is open now, when it is this one's. */
  private wishOf(who: string) {
    const w = wishAt(this.state!, this.t)
    return w?.who === who ? byId(this.world!.rows.events, w.event)?.asks : undefined
  }
  /** What everyone does now, a few times a second: which picture, which words, the clock. */
  private look() {
    const { world, state, t } = this
    for (const o of this.ones) {
      const l = state!.lists[o.p.id]
      const here = read(l, t)
      const m = here.move
      const followed = this.followed === o.p.id
      const wish = this.wishOf(o.p.id)
      const sign = signAt(l, t, this.pace, followed)
      o.here = !here.hidden && (this.play?.drawn(o.p.id) ?? true)
      o.line = here.hidden ? null : (sayAt(world!.n, o.p.id, m, byId(world!.rows.scenes, m.scene), t, this.pace) ?? sign?.line ?? null)
      o.picture = here.hidden || o.line ? null : wish ? 'gift' : pictureOf(sign)
      if (o.line !== null && o.say.textContent !== o.line) o.say.textContent = o.line
      o.say.hidden = !o.line
      o.over.style.display = o.picture ? '' : 'none'
      o.sign.classList.toggle('wish', !!wish && !o.line)
      if (o.picture) draw(o.over, o.picture)
      draw(o.pic, wish ? 'gift' : (pictureOf(m.sign) ?? 'look'))
      o.chip.classList.toggle('in', here.hidden)
    }
    this.ui.hour.textContent = digits(t)
    this.ui.rain.setAttribute('aria-pressed', String(this.raining()))
    this.ui.words.textContent = `${words(t)}${dayOf(t) ? ` · יום ${dayOf(t) + 1}` : ''}`
    if (!this.sliding) this.ui.time.value = String(Math.floor(hourOf(t) * 60))
    // (what happened within the last hour)
    const news = state!.notes.findLast((q) => q.t <= t && q.t > t - HOUR && byId(world!.rows.events, q.did))
    this.ui.note.textContent = news?.why ?? ''
    this.fill()
    this.tale()
  }
  private sliding = false
  private readonly head = new THREE.Vector3()
  private readonly faces: Face[] = []
  /** Puts what is over heads where the heads are, every frame. Nothing is measured on the page and nothing made. */
  private over() {
    const { cam, wide, high } = this.s
    // (nothing said by one may lie over another's face)
    for (const [k, o] of this.ones.entries()) {
      const f = (this.faces[k] ??= { x: 0, y: 0, r: 0 })
      f.x = -999
      if (!o.a || !o.here) continue
      const at = o.a.p.root.position
      const v = this.head.set(at.x, at.y + highOf(o.a), at.z)
      const far = v.distanceTo(cam.position)
      v.project(cam)
      if (v.z > 1) continue
      ;[f.x, f.y] = [((v.x + 1) / 2) * wide, ((1 - v.y) / 2) * high]
      f.r = ((0.14 / far) * high) / (2 * Math.tan((cam.fov * Math.PI) / 360))
    }
    for (const o of this.ones) {
      const { spot, a } = o
      spot.rank = 0
      if (!a || !o.here || !(o.line || o.picture)) continue
      const at = a.p.root.position
      const v = this.head.set(at.x, at.y + highOf(a) + 0.42, at.z)
      const far = v.distanceTo(cam.position)
      v.project(cam)
      if (v.z > 1 || Math.abs(v.x) > 1 || v.y > 1.05 || v.y < -1) continue
      spot.x = ((v.x + 1) / 2) * wide
      spot.y = ((1 - v.y) / 2) * high
      ;[spot.w, spot.h] = o.line ? [Math.min(190, 24 + o.line.length * 7.5), 30 + 20 * Math.floor((o.line.length * 7.5) / 166)] : [40, 46]
      // (a bubble stays whole at the picture's edge)
      spot.x = Math.min(wide - spot.w / 2 - 6, Math.max(spot.w / 2 + 6, spot.x))
      spot.rank = (o.p.id === this.followed || o.p.id === this.card ? 1000 : o.line ? 500 : 100) + 50 / far
    }
    sift(this.spots, this.s.orbit.getDistance() > 40 ? 3 : 5, this.faces)
    for (const o of this.ones) {
      const { spot } = o
      if (o.sign.hidden === spot.on) o.sign.hidden = !spot.on
      if (spot.on) o.sign.style.transform = `translate(${spot.x.toFixed(1)}px,${spot.y.toFixed(1)}px) translate(-50%,-100%)`
    }
  }
  /** The day of whoever is chosen, in words. */
  private tale() {
    const who = this.followed ?? this.card ?? this.ones[0].p.id
    const day = dayOf(this.t)
    const whole = this.state!.until >= (day + 1) * DAY
    // (written again only when it is another day, another person, or something was done to it)
    const key = `${who} ${day} ${whole} ${this.stirs}`
    // (the old words stay until the new ones are written)
    if (key === this.told || (!whole && this.told.startsWith(`${who} ${day} `))) return
    this.told = key
    const p = byId(this.world!.people, who)!
    this.ui.whose.textContent = `היום של ${p.name}`
    this.ui.day.replaceChildren(...(whole ? tell(this.world!, this.state!, who, day).map((q) => el('li', { textContent: q })) : [el('li', { textContent: 'עוד נכתב…' })]))
  }
  private stirs = 0

  // ── a tap ──

  private held: { x: number; y: number; at: number } | null = null
  private readonly down = (e: PointerEvent) => {
    this.held = e.isPrimary ? { x: e.offsetX, y: e.offsetY, at: e.timeStamp } : null
    this.gliding = false
    this.turned = true
  }
  private readonly up = (e: PointerEvent) => {
    const q = this.held
    this.held = null
    if (q && Math.hypot(e.offsetX - q.x, e.offsetY - q.y) < 9 && e.timeStamp - q.at < 500) this.tap(e.offsetX, e.offsetY)
  }
  private tap(x: number, y: number) {
    const { cam, wide, high } = this.s
    const near = this.ones.map((o) => {
      if (!o.a || !o.here) return { x: -999, y: -999, tall: 0 }
      const at = o.a.p.root.position
      const feet = this.head.set(at.x, at.y, at.z).project(cam).y
      const v = this.head.set(at.x, at.y + highOf(o.a) * 0.6, at.z).project(cam)
      return { x: ((v.x + 1) / 2) * wide, y: ((1 - v.y) / 2) * high, tall: ((v.y - feet) / 1.2) * high }
    })
    let k = touched(near, x, y)
    // (on a home that has a room the press is the home's, unless it is on somebody's body: not only near them)
    const home = this.homes?.under(cam, (x / wide) * 2 - 1, 1 - (y / high) * 2)
    if (k >= 0 && home && Math.hypot(near[k].x - x, near[k].y - y) > Math.max(12, near[k].tall * 0.4)) k = -1
    // (the picture over a head is theirs too)
    if (k < 0) k = this.ones.findIndex(({ spot: q }) => q.on && Math.abs(q.x - x) < q.w / 2 + 4 && y < q.y + 4 && y > q.y - q.h - 4)
    if (k < 0 && this.homes?.press(cam, (x / wide) * 2 - 1, 1 - (y / high) * 2)) return
    if (k < 0) this.show(null)
    else this.meet(this.ones[k].p.id)
  }
  /** The player speaks to someone: they stop, turn and answer, and the day is written on from there. */
  meet(who: string) {
    const m = this.now(who)
    const eye = this.s.cam.position
    if (m && !(m.why === this.asked?.why && this.t < m.to) && this.t - (this.asked?.t ?? -99) > 2) {
      this.change({ kind: 'stop', t: this.t, who, secs: 7, by: [eye.x, eye.z] })
      this.asked = { t: this.t, why: this.now(who)?.why ?? '' }
    }
    // (an answer is heard at the pace of life)
    this.pace = 1
    this.plays = true
    this.buttons()
    this.show(who)
  }
  private asked: { t: number; why: string } | null = null
  private now(who: string): Move | undefined {
    const l = this.state?.lists[who]
    return l?.[moveAt(l, this.t)]
  }
  private change(what: Parameters<typeof stir>[2]) {
    if (!this.state || !this.world) return
    // (what was written after this moment is thrown away: it is written on here a little, and the rest in idle moments)
    this.state = stir(this.world, { ...this.state, until: Math.min(this.state.until, this.t) }, what)
    while (this.state.until <= this.t + HOUR / 2) this.writeOn()
    this.play?.show(this.state)
    this.stirs++
    this.looked = 0
    this.ahead()
  }
  private readonly called = (life: string) => this.world!.people.find((p) => p.life === life)
  /** Who is asked for is spoken to, wherever they are. */
  private call(life: string) {
    const p = this.called(life)
    if (!p) return
    this.follow(p.id)
    this.meet(p.id)
  }
  private give(who: string) {
    const asks = this.wishOf(who)
    if (!asks) return
    this.change({ kind: 'give', t: this.t, who, good: asks.good })
    this.pace = 1
    this.plays = true
    this.buttons()
    this.follow(who)
  }

  // ── the card ──

  /** The small card of one of them; null: none. */
  private show(who: string | null) {
    this.card = who
    this.ui.card.hidden = !who
    this.wrote = ''
    if (who) this.fill()
  }
  /** What is pressed in their closet. */
  private readonly closets = (who: string) => ({
    wear: (outfit: number) => this.dresses?.wear(who, outfit, this.state!.lists, this.t),
    praise: () => {
      this.dresses?.praise(who)
      this.fill()
    },
  })
  private wrote = ''
  private fill() {
    const o = this.ones.find((q) => q.p.id === this.card)
    if (!o) return
    const rows = this.world!.rows
    const m = this.now(o.p.id)!
    const wish = this.wishOf(o.p.id)
    const goes = m.way && this.t < arrives(m)
    // (what happened to them today is told beside what they do, not in the middle of an answer or a wish)
    const now = line(m, o.p, this.world!, !wish && (m.offer || m.scene) ? this.state! : undefined, this.t)
    const closet = this.dresses?.now(o.p.id, this.state!.lists, this.t) ?? null
    const key = [now, goes, !!wish, this.followed === o.p.id, closetKey(closet)].join('|')
    if (key === this.wrote) return
    this.wrote = key
    const is = [byId(rows.lives, o.p.life)?.label, ...o.p.traits.map((q) => byId(rows.traits, q)?.label)].filter(Boolean)
    const pic = icon(pictureOf(m.sign) ?? 'look')
    const close = chip('×', false, () => this.show(null))
    close.className = 'close'
    close.setAttribute('aria-label', 'לסגור')
    this.ui.card.replaceChildren(
      el('div', { className: 'top' }, pic, el('div', {}, el('b', { textContent: o.p.name }), el('span', { textContent: is.join(' · ') })), close),
      el('p', { textContent: `${goes ? 'עוד בדרך. ' : ''}${now}` }),
      ...(closet ? [closetOn(closet, !!o.p.she, this.closets(o.p.id))] : []),
      ...(wish ? [el('p', { className: 'said', textContent: `„${wish.words}”` })] : []),
      row(
        chip(this.followed === o.p.id ? 'להפסיק ללוות' : 'ללוות', this.followed === o.p.id, () => this.follow(this.followed === o.p.id ? null : o.p.id)),
        ...(wish
          ? [Object.assign(wish.call ? chip(`לקרוא: ${this.called(wish.call)?.name ?? ''}`, false, () => this.call(wish.call!)) : chip('לתת', false, () => this.give(o.p.id)), { className: 'hot' })]
          : []),
      ),
    )
  }

  // ── the camera ──

  private gliding = false
  /** a finger turned it: it stays on that side */
  private turned = false
  private side = 0
  private tilt = 0
  private away = 0
  private readonly aim = new THREE.Vector3()
  private readonly step = new THREE.Vector3()
  private readonly ball = new THREE.Spherical()
  /** All of the place, at once (a new one, another size of screen). */
  private whole() {
    const g = this.stage?.plan.ground
    if (!g) return
    this.s.look(new THREE.Vector3(g.mid[0], 1, g.mid[1]), new THREE.Vector3(g.r * 0.92, 3, g.r * 0.92), 0.16, 0.7)
    this.s.orbit.minDistance = 3
    const { orbit, cam } = this.s
    this.home = { at: orbit.target.clone(), far: orbit.getDistance() }
    this.ball.setFromVector3(this.step.copy(cam.position).sub(orbit.target))
    if (this.followed) this.follow(this.followed)
  }
  private home = { at: new THREE.Vector3(), far: 30 }
  /** The camera goes with someone, softly; null: back to see all of it. */
  follow(who: string | null, card = true) {
    const was = this.followed
    this.followed = who
    for (const o of this.ones) o.chip.setAttribute('aria-pressed', String(o.p.id === who))
    if (who || was) this.gliding = true
    this.turned = false
    const o = this.s.orbit
    this.side = o.getAzimuthalAngle()
    this.stood = ''
    if (who) [this.tilt, this.away] = [1.12, AWAY]
    else [this.tilt, this.away, this.side] = [Math.PI / 2 - 0.7, this.home.far, 0.16]
    if (who && card) this.show(who)
    this.looked = 0
  }
  private stood = ''
  private jumped = false
  private camera(dt: number) {
    const { orbit, cam } = this.s
    if (!this.followed && !this.gliding) return
    const o = this.ones.find((q) => q.p.id === this.followed)
    if (o?.a) {
      const l = this.state!.lists[o.p.id]
      const m = l[moveAt(l, this.t)]
      const at = o.here ? o.a.p.root.position : null
      // (a little under their middle: the card lies over the foot of the picture)
      this.aim.set(at?.x ?? m.at[0], this.card ? -0.15 : 0.8, at?.z ?? m.at[1])
      // (where they go now a house may stand before them: another side then, if no finger chose one)
      const spot = `${m.from}`
      if (spot !== this.stood) {
        this.stood = spot
        if (!this.turned) {
          const [side, far] = clearSide(this.world!.boxes, m.at, Math.sin(this.tilt) * AWAY, faces(m, this.side))
          this.side = side
          this.away = Math.max(4, far / Math.sin(this.tilt))
          this.gliding = true
        }
      }
    } else this.aim.copy(this.home.at)
    // (after a leap in time they are elsewhere: it is there at once, and does not fly through the houses between)
    const leapt = !!o && this.jumped && this.aim.distanceTo(orbit.target) > 5
    this.jumped = false
    const k = this.still || leapt ? 1 : 1 - Math.exp(-dt * (2.5 + this.pace * 0.3))
    this.step.copy(this.aim).sub(orbit.target).multiplyScalar(k)
    orbit.target.add(this.step)
    cam.position.add(this.step)
    if (!this.gliding) return
    const b = this.ball.setFromVector3(this.step.copy(cam.position).sub(orbit.target))
    let turn = this.side - b.theta
    turn = Math.atan2(Math.sin(turn), Math.cos(turn))
    b.theta += turn * k
    b.phi += (this.tilt - b.phi) * k
    b.radius += (this.away - b.radius) * k
    cam.position.copy(orbit.target).add(this.step.setFromSpherical(b))
    if (Math.abs(turn) < 0.01 && Math.abs(this.away - b.radius) < 0.05 && this.aim.distanceTo(orbit.target) < 0.1) this.gliding = false
  }

  // ── the controls ──

  private controls() {
    const time = el('input', { type: 'range', min: '0', max: '1439', step: '5', value: String(MORNING * 60) })
    time.setAttribute('aria-label', 'השעה')
    time.oninput = () => {
      this.sliding = true
      this.to(dayOf(this.goal ?? this.t) * DAY + (+time.value / 60) * HOUR)
    }
    time.onchange = () => (this.sliding = false)
    const go = el('button', { type: 'button', className: 'go', onclick: () => ((this.plays = !this.plays), this.buttons()) })
    const paces = PACES.map((p) => {
      const b = chip(`×${p}`, false, () => ((this.pace = p), (this.plays = true), this.buttons()))
      b.setAttribute('aria-label', `קצב ×${p}`)
      return b
    })
    const hour = el('b', { className: 'hour' })
    const said = el('span')
    const people = el('div', { className: 'five' })
    const note = el('p', { className: 'note', role: 'status' })
    const [whose, day] = [h(''), el('ul', { className: 'told' })]
    const number = el('input', { type: 'text', inputMode: 'numeric', maxLength: 7, value: String(this.n) })
    number.setAttribute('aria-label', 'מספר העולם')
    number.onchange = () => {
      const n = Math.floor(+number.value)
      if (n > 0 && n !== this.n) void this.make(n)
      else number.value = String(this.n)
    }
    const other = chip('עולם אחר', false, () => void this.make(1 + Math.floor(Math.random() * 99999)))
    const rain = chip('גשם', false, () => this.pours())
    const leave = chip('עיירה עזובה', false, () => this.leaves())
    const state = el('p', { className: 'note', hidden: true })
    const seasons = SEASONS.map(([m, name]) => chip(name, false, () => this.turns(m)))
    const sprite = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    sprite.setAttribute('class', 'sprite')
    sprite.setAttribute('aria-hidden', 'true')
    sprite.innerHTML = PICTURES.map((p) => `<symbol id="p-${p}" viewBox="0 0 24 24">${ICONS[p]}</symbol>`).join('')
    const panel = el(
      'div',
      { className: 'live' },
      sprite,
      el('div', { className: 'clock' }, go, el('div', {}, hour, said), el('div', { className: 'paces' }, ...paces)),
      el('div', { className: 'round' }, time),
      people,
      note,
      whose,
      day,
      h('מזג אוויר'),
      row(rain, ...seasons),
      h('העולם'),
      el('div', { className: 'row world' }, el('label', {}, 'מספר', number), other, leave),
      state,
    )
    const card = el('div', { id: 'card', hidden: true })
    // (an open home is shut by a press on it, and by this, which is always in the same place)
    const shut = Object.assign(
      chip('לסגור את הבית', false, () => this.homes?.shut()),
      { id: 'shut', hidden: true },
    )
    return { panel, card, shut, signs: el('div', { id: 'signs', ariaHidden: 'true' }), time, go, paces, hour, words: said, people, note, whose, day, number, rain, seasons, leave, state }
  }
  /** Another season: the same place and people, and other days. */
  private turns(month: number) {
    if (seasonOf(month) === seasonOf(this.month)) return
    this.month = month
    keep('life:month', month)
    this.buttons()
    void this.make(this.wants)
  }
  /** The same town after nobody lived in it for years, or as new again. */
  private leaves() {
    this.left = !this.left
    keep('life:left', this.left)
    this.buttons()
    void this.make(this.wants)
  }
  private buttons() {
    this.ui.leave.setAttribute('aria-pressed', String(this.left))
    this.ui.state.hidden = !this.left
    for (const [k, b] of this.ui.seasons.entries()) b.setAttribute('aria-pressed', String(seasonOf(SEASONS[k][0]) === seasonOf(this.month)))
    this.ui.go.innerHTML = this.plays ? PAUSE : PLAY
    this.ui.go.setAttribute('aria-label', this.plays ? 'לעצור' : 'להמשיך')
    for (const [k, b] of this.ui.paces.entries()) b.setAttribute('aria-pressed', String(PACES[k] === this.pace))
  }
}
