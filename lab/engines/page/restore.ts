import * as THREE from 'three'
import type { Step } from '../base/keep'
import { done, needs, next, type Deed, type Need, type Part } from '../base/restore'
import { stepsOf } from '../base/wear'
import type { Place } from '../place/engine'
import { keep, NEW, type Kept } from '../place/keep'
import type { PlaceStage } from '../place/stage'
import type { Things } from './things'
import type { Item } from './field'
import { chip, el, row } from './ui'

// The place tab's own panel for putting a place right in steps: what is shown of base/restore.ts. A tap on a step does one
// deed of it: the camera goes near, the place is made anew a little at a time behind it, a puff rises where the work is and
// the place stands put right under it. "Do all" plays every deed through. Before and after: a picture of the place as it
// was left, taken once from where the camera stands, under a line one drags over the living place (so nothing is drawn
// twice a frame; turning the camera puts the picture away).

/** What each step is called, what it takes away, and what is said once it is done. */
const WORDS: Record<Step, [string, string, string]> = {
  clear: ['לנכש', 'עשבים ומטפסים', 'רואים שביל'],
  wash: ['לשטוף', 'אבק, טחב ונזילות', 'מבריק'],
  roof: ['לתקן גג', 'רעפים ומרזבים', 'שיירד גשם'],
  boards: ['לחזק', 'קרשים ותריסים', 'לא חורק'],
  paint: ['לצבוע', 'קילופים וחלודה', 'צבע טרי'],
  plant: ['להחזיר חיים', 'עציצים ווילונות', 'מישהו גר כאן'],
}
/** A small picture each, drawn as the page draws its own (24 px, a line). */
const ICONS: Record<Step, string> = {
  clear: 'M12 21v-8M12 13c0-4-3-6-7-6 0 4 3 6 7 6ZM12 16c0-3 2.5-5 6-5 0 3-2.5 5-6 5Z',
  wash: 'M12 3.5c3.5 4.2 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2-5.8 5.5-10ZM9.5 14a2.5 2.5 0 0 0 2.5 2.5',
  roof: 'M3 12 12 4l9 8M6 10v9h12v-9M15 6.5V4h2v4.3',
  boards: 'M14 4l6 6-2.5 2.5-6-6ZM12.5 8.5 4 17l3 3 8.5-8.5M17 7l1.5-1.5',
  paint: 'M5 4h12v5H5ZM17 6.5h3V12h-8v3M10.5 15h3v5.5h-3Z',
  plant: 'M7 14h10l-1.2 6.5H8.2ZM12 14V8M12 9c0-2.5-1.8-4-4.5-4 0 2.5 1.8 4 4.5 4ZM12 11c0-2 1.5-3.5 4-3.5 0 2-1.5 3.5-4 3.5Z',
}
/** The puff of each step: its colours, how high it starts and how it rises (m, m/s). */
const PUFFS: Record<Step, { colours: string[]; low: number; high: number; up: number }> = {
  clear: { colours: ['#b7d477', '#e3efb0', '#fff6cf'], low: 0.1, high: 1.1, up: 1.6 },
  wash: { colours: ['#ffffff', '#dff4fb', '#bfe6f5'], low: 0.3, high: 3.4, up: 0.7 },
  roof: { colours: ['#fff0e0', '#ffd9bd', '#ffffff'], low: 2.8, high: 5.6, up: 0.9 },
  boards: { colours: ['#ffe9bd', '#f6d79a', '#fff8e6'], low: 0.4, high: 3, up: 0.8 },
  paint: { colours: ['#ffffff', '#fff3d6', '#ffe1ea'], low: 0.4, high: 3.4, up: 0.5 },
  plant: { colours: ['#a9dc74', '#ffb3c4', '#ffe27a'], low: 0.2, high: 2, up: 1.1 },
}
const DOTS = 64
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const frame = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()))
const svg = (d: string) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  s.setAttribute('viewBox', '0 0 24 24')
  s.setAttribute('aria-hidden', 'true')
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  p.setAttribute('d', d)
  s.append(p)
  return s
}
const ease = (k: number) => k * k * (3 - 2 * k)
/** A soft round dot, for every puff. */
let dot: THREE.Texture | null = null
const soft = () => {
  if (dot) return dot
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const fill = g.createRadialGradient(32, 32, 2, 32, 32, 31)
  fill.addColorStop(0, '#ffff')
  fill.addColorStop(0.5, '#fffa')
  fill.addColorStop(1, '#fff0')
  g.fillStyle = fill
  g.fillRect(0, 0, 64, 64)
  return (dot = new THREE.CanvasTexture(c))
}
type Puff = { mesh: THREE.Points; speed: Float32Array; age: number; life: number }

/** What a place's things are to its mending: where each stands, which steps it has, how much of the place it is. */
export function partsOf(plan: Place): Part[] {
  return (plan.fresh ?? plan.items).map((i) => {
    const n = i.spots.length || 1
    const at: [number, number] = [i.spots.reduce((s, q) => s + q.at[0], 0) / n, i.spots.reduce((s, q) => s + q.at[1], 0) / n]
    const tris = Object.values(i.thing.parts).reduce((s, p) => s + p.shape.i.length / 3, 0)
    return { at, steps: stepsOf(i.thing), weight: tris * n, home: i.what === 'house' }
  })
}

export class Restore {
  private place: PlaceStage | null = null
  private parts: Part[] = []
  /** the place as it stood before anything was done here */
  private first: Place | null = null
  private past: Kept[] = []
  private future: Kept[] = []
  private busy = false
  /** all of it is being played through */
  private playing = false
  private puffs: Puff[] = []
  private flight: { t: number; dur: number; from: [THREE.Vector3, THREE.Vector3]; to: [THREE.Vector3, THREE.Vector3]; ok: () => void } | null = null
  private readonly box = el('div', { className: 'fixes' })
  private readonly rows = new Map<Step, { b: HTMLButtonElement; text: HTMLElement; bar: HTMLElement; more: HTMLElement }>()
  private readonly go = el('button', { type: 'button', className: 'fixall', onclick: () => (this.playing ? (this.playing = false) : void this.play()) })
  private readonly both = chip('לפני ואחרי', false, () => this.compare(!this.comparing))
  private readonly foot = row(this.go, this.both)
  private readonly said = el('p', { className: 'note fixed' })
  private readonly was = el('canvas', { className: 'was', hidden: true })
  private readonly cut = el('div', { className: 'cut', hidden: true, tabIndex: 0 })
  private comparing = false
  private share = 0.5
  private size = ''
  constructor(
    readonly s: Things,
    /** what the canvas stands in */
    readonly stage: HTMLElement,
    /** the page's undo and redo have something else to say */
    readonly tools: () => void,
    /** the last deed is done, or taken back: the place is another word now */
    readonly whole: () => void,
  ) {
    this.said.setAttribute('role', 'status')
    this.cut.setAttribute('role', 'slider')
    this.cut.setAttribute('aria-label', 'לפני ואחרי')
    this.cut.append(el('i'), el('b', { textContent: 'לפני' }), el('b', { textContent: 'אחרי' }))
    s.canvas.after(this.was, this.cut)
    // (the picture is of one view: from anywhere else it would lie)
    s.orbit.addEventListener('start', () => this.compare(false))
    const drag = (e: PointerEvent) => {
      const r = this.stage.getBoundingClientRect()
      this.slide((e.clientX - r.left) / r.width)
    }
    this.cut.onpointerdown = (e) => {
      this.cut.setPointerCapture(e.pointerId)
      this.cut.onpointermove = drag
    }
    this.cut.onpointerup = this.cut.onpointercancel = () => (this.cut.onpointermove = null)
    this.cut.onkeydown = (e) => {
      const by = e.key === 'ArrowLeft' ? -0.05 : e.key === 'ArrowRight' ? 0.05 : 0
      if (!by) return
      e.preventDefault()
      this.slide(this.share + by)
    }
  }
  /** Another place stands (or none): what was done to the last one is forgotten with it. */
  take(place: PlaceStage | null) {
    this.compare(false)
    this.place = place
    this.parts = place ? partsOf(place.plan) : []
    this.first = place?.plan ?? null
    this.past = []
    this.future = []
    this.playing = false
    for (const p of this.puffs) this.lose(p)
    this.puffs = []
    this.land()
    this.draw()
    this.tools()
  }
  private get kept(): Kept {
    return this.place?.plan.kept ?? { all: NEW }
  }
  /** A deed is under way, or all of them are being played. */
  get working() {
    return this.busy || this.playing
  }
  /** There is a place here to put right. */
  get holds() {
    return !!this.place
  }
  get back() {
    return this.past.length > 0 && !this.working
  }
  get ahead() {
    return this.future.length > 0 && !this.working
  }
  /** Every step it has is done, by deeds done here. */
  get restored() {
    return this.past.length > 0 && this.needs().every((n) => !n.deeds)
  }
  private needs(): Need[] {
    return this.place ? needs(this.kept, this.parts) : []
  }

  // ── the panel ──
  /** The panel's part: its rows. The same elements each time, so a bar moves and a row keeps the finger. */
  panel(): Item[] {
    this.draw()
    return [this.box]
  }
  private draw(did?: Step) {
    const all = this.needs().filter((n) => n.any)
    const open = all.filter((n) => n.deeds)
    const kids: HTMLElement[] = []
    if (!this.place || (!open.length && !this.past.length)) {
      this.said.textContent = this.place ? 'אין מה לשפץ כאן, הכול שמור. בחרו „מוזנח” או „נטוש” ונתחיל.' : ''
      this.box.replaceChildren(this.said)
      return
    }
    for (const n of all) {
      let r = this.rows.get(n.step)
      if (!r) {
        const [text, bar, more] = [el('small'), el('i'), el('em')]
        const b = el('button', { type: 'button', className: 'fix', onclick: () => void (this.playing || this.deed(n.step)) }, el('span', { className: 'fi' }, svg(ICONS[n.step]), more), el('span', { className: 'fn' }, el('b', { textContent: WORDS[n.step][0] }), text), el('span', { className: 'fb' }, bar)) // prettier-ignore
        this.rows.set(n.step, (r = { b, text, bar, more }))
      }
      const [, what, good] = WORDS[n.step]
      r.text.textContent = n.deeds ? what : good
      // (how many taps are left of it, where more than one)
      r.more.textContent = n.deeds > 1 ? String(n.deeds) : ''
      r.bar.style.width = `${Math.round((1 - n.left) * 100)}%`
      r.b.classList.toggle('ok', !n.deeds)
      r.b.setAttribute('aria-disabled', String(!n.deeds || this.working))
      r.b.setAttribute('aria-label', `${WORDS[n.step][0]}, ${n.deeds ? `${what}: נשאר ${Math.round(n.left * 100)}%, ${n.deeds === 1 ? 'עוד פעם אחת' : `עוד ${n.deeds} פעמים`}` : `נעשה: ${good}`}`)
      if (did === n.step && !still()) {
        r.b.classList.remove('did')
        void r.b.offsetWidth
        r.b.classList.add('did')
      }
      kids.push(r.b)
    }
    // (the same two buttons all along: one that is replaced takes the focus and the finger's press with it)
    const { go, both } = this
    go.textContent = this.playing ? 'לעצור' : open.length ? 'לשפץ הכול' : 'כמו חדש'
    go.disabled = !open.length || (this.busy && !this.playing)
    both.setAttribute('aria-pressed', String(this.comparing))
    both.disabled = !this.past.length || this.working
    this.said.textContent = open.length ? '' : 'כמו חדש. אפשר להזמין אורחים.'
    const now = [...kids, this.foot, this.said]
    if (now.length !== this.box.children.length || now.some((k, i) => k !== this.box.children[i])) this.box.replaceChildren(...now)
  }

  // ── the deeds ──
  /** One deed of a step (or of the first step with something left). False: there was none, or one is being done. */
  async deed(step?: Step, quick = false): Promise<boolean> {
    const place = this.place
    if (this.busy || !place) return false
    const k = this.kept
    const d = next(k, this.parts, [this.s.orbit.target.x, this.s.orbit.target.z], step)
    if (!d) return false
    this.busy = true
    this.compare(false)
    this.draw()
    this.tools()
    try {
      if (!(await this.stand(done(k, this.parts, d), d, quick))) return false
      this.past.push(k)
      this.future = []
      return true
    } finally {
      this.busy = false
      if (place === this.place) this.draw(d.step)
      this.tools()
      if (place === this.place && this.restored && !this.playing) this.whole()
    }
  }
  /** All the deeds, one after another, until none is left or somebody stops it. True: all of it is done. */
  async play(): Promise<boolean> {
    if (this.busy || this.playing) return false
    this.playing = true
    const place = this.place
    while (this.playing && place === this.place && (await this.deed(undefined, true))) await frame()
    const all = this.playing && place === this.place && this.restored
    this.playing = false
    if (place !== this.place) return false
    // (and back to where all of it is seen)
    if (all && !still()) await this.fly(null, 0.7)
    else if (all) this.s.framed()
    this.draw()
    this.tools()
    if (all) this.whole()
    return all
  }
  /** The last deed taken back, or done again. */
  async undo() {
    await this.step(this.past, this.future)
  }
  async redo() {
    await this.step(this.future, this.past)
  }
  private async step(from: Kept[], to: Kept[]) {
    const k = from[from.length - 1]
    if (this.working || !k || !this.place) return
    this.busy = true
    this.compare(false)
    this.tools()
    const was = this.kept
    try {
      if (!(await this.stand(k, null, true))) return
      from.pop()
      to.push(was)
    } finally {
      this.busy = false
      this.draw()
      this.tools()
    }
  }
  /** The place kept so: made a few things a frame, then swapped in, under a puff where a deed was done. False: the place
   *  went meanwhile. */
  private async stand(to: Kept, d: Deed | null, quick: boolean): Promise<boolean> {
    const place = this.place!
    const here = () => place === this.place && !place.gone
    const calm = still()
    const there = d && !calm ? this.fly(d, quick ? 0.4 : 0.6) : null
    const g = keep(place.plan, to, place.seed)
    let plan: Place | null = null
    const cost = { made: 0, longest: 0, stood: 0 }
    while (!plan) {
      const t0 = performance.now()
      while (performance.now() - t0 < 7) {
        const q = g.next()
        if (q.done) {
          plan = q.value
          break
        }
      }
      cost.made += performance.now() - t0
      cost.longest = Math.max(cost.longest, performance.now() - t0)
      await frame()
      if (!here()) return false
    }
    await there
    if (!here()) return false
    if (d && !calm) {
      const p = this.puff(d, quick ? 0.7 : 1)
      // (the place changes under the puff at its thickest)
      while (p.age < p.life * 0.3 && here()) await frame()
      if (!here()) return false
    }
    const [up, t0] = [place.standing(plan), performance.now()]
    for (;;) {
      const t1 = performance.now()
      let over = false
      while (!over && performance.now() - t1 < 10) over = !!up.next().done
      if (over) break
      await frame()
      if (!here()) return false
    }
    cost.stood = performance.now() - t0
    this.cost = cost
    // (a step's last deed: back to where all of it is seen, done)
    if (d?.last && !quick && !calm) await this.fly(null, 0.7)
    return here()
  }
  /** what the last change took, in ms: making it (in all, and the longest go between two frames) and standing it */
  cost = { made: 0, longest: 0, stood: 0 }

  // ── what is seen of a deed ──
  /** The camera goes near a deed's place, as it looks now (null: back to all of it). */
  private fly(d: Deed | null, dur: number): Promise<void> {
    const { cam, orbit } = this.s
    const from: [THREE.Vector3, THREE.Vector3] = [orbit.target.clone(), cam.position.clone()]
    // (where all of it is seen from; then the camera is put back, to fly there)
    this.s.held.forget()
    this.s.framed()
    let to: [THREE.Vector3, THREE.Vector3] = [orbit.target.clone(), cam.position.clone()]
    orbit.target.copy(from[0])
    cam.position.copy(from[1])
    if (d) {
      const way = cam.position.clone().sub(orbit.target)
      // (as far as shows a house and what stands by it, on a screen of this shape: `Things.look` has the same)
      const round = 2 * (d.r + 6)
      const aspect = this.s.canvas.clientWidth / Math.max(1, this.s.canvas.clientHeight)
      const all = Math.max(5 + round * 0.12, (round * 0.53) / aspect) / Math.tan((cam.fov * Math.PI) / 360) + round * 0.35
      // (never further than all of it is seen from: a deed over the whole place would send the camera away)
      const far = Math.min(orbit.maxDistance, to[0].distanceTo(to[1]), Math.max(orbit.minDistance, all))
      const target = new THREE.Vector3(d.at[0], 1.8, d.at[1])
      to = [target, target.clone().addScaledVector(way.normalize(), far)]
    }
    this.land()
    orbit.enabled = false
    return new Promise((ok) => (this.flight = { t: 0, dur, from, to, ok }))
  }
  /** A flight ends where it is. */
  private land() {
    const f = this.flight
    this.flight = null
    this.s.orbit.enabled = true
    f?.ok()
  }
  private puff(d: Deed, life: number): Puff {
    const look = PUFFS[d.step]
    const [at, colour, speed] = [new Float32Array(DOTS * 3), new Float32Array(DOTS * 3), new Float32Array(DOTS * 3)]
    const wide = Math.min(7, d.r * 0.6 + 4)
    const c = new THREE.Color()
    // (where each dot is: a turn of the golden angle a dot, so they never bunch and no dice are thrown)
    for (let k = 0; k < DOTS; k++) {
      const [a, r, u] = [k * 2.39996, wide * Math.sqrt((k + 0.5) / DOTS), ((k * 7) % DOTS) / DOTS]
      at.set([d.at[0] + Math.cos(a) * r, look.low + (look.high - look.low) * u, d.at[1] + Math.sin(a) * r], k * 3)
      speed.set([Math.cos(a) * 0.5, look.up * (0.5 + u), Math.sin(a) * 0.5], k * 3)
      c.set(look.colours[k % look.colours.length]).toArray(colour, k * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(at, 3))
    g.setAttribute('color', new THREE.BufferAttribute(colour, 3))
    const mesh = new THREE.Points(g, new THREE.PointsMaterial({ map: soft(), size: 1.2, vertexColors: true, transparent: true, opacity: 0, depthWrite: false }))
    mesh.frustumCulled = false
    mesh.renderOrder = 5
    this.s.scene.add(mesh)
    const p = { mesh, speed, age: 0, life }
    this.puffs.push(p)
    return p
  }
  private lose(p: Puff) {
    this.s.scene.remove(p.mesh)
    p.mesh.geometry.dispose()
    ;(p.mesh.material as THREE.Material).dispose()
  }
  /** Each frame: the camera on its way, the puffs. */
  tick(dt: number) {
    const f = this.flight
    if (f) {
      f.t = Math.min(1, f.t + dt / f.dur)
      const k = ease(f.t)
      this.s.orbit.target.lerpVectors(f.from[0], f.to[0], k)
      this.s.cam.position.lerpVectors(f.from[1], f.to[1], k)
      if (f.t >= 1) this.land()
    }
    for (const p of this.puffs) {
      p.age += dt
      const k = Math.min(1, p.age / p.life)
      const at = p.mesh.geometry.getAttribute('position') as THREE.BufferAttribute
      const a = at.array as Float32Array
      // (they slow as they rise)
      for (let i = 0; i < a.length; i++) a[i] += p.speed[i] * dt * (1 - k * 0.7)
      at.needsUpdate = true
      const m = p.mesh.material as THREE.PointsMaterial
      m.opacity = Math.min(1, k / 0.2) * (1 - k) ** 1.1
      m.size = 2.2 + 3.4 * k
    }
    const gone = this.puffs.filter((p) => p.age >= p.life)
    if (gone.length) {
      for (const p of gone) this.lose(p)
      this.puffs = this.puffs.filter((p) => p.age < p.life)
    }
    // (another size of screen: the picture is of the old one)
    const size = `${this.s.wide} ${this.s.high}`
    if (size !== this.size && this.comparing) this.compare(false)
    this.size = size
  }

  // ── before and after ──
  /** The place as it was left, as a picture from where the camera stands, under a line to drag. It costs making what stands
   *  twice, once: no frame draws two places. */
  compare(on: boolean) {
    const place = this.place
    if (!on || !place || !this.first || this.busy) {
      if (!this.comparing) return
      this.comparing = false
      this.was.hidden = this.cut.hidden = true
      this.stage.classList.remove('comparing')
      this.draw()
      return
    }
    const { r, scene, cam, canvas } = this.s
    const now = place.plan
    place.stand(this.first)
    r.render(scene, cam)
    this.was.width = canvas.width
    this.was.height = canvas.height
    this.was.getContext('2d')!.drawImage(canvas, 0, 0)
    place.stand(now)
    this.comparing = true
    this.was.hidden = this.cut.hidden = false
    this.stage.classList.add('comparing')
    this.slide(0.5)
    this.draw()
  }
  /** The line at this share of the width from the left: what was is on its right (where a Hebrew reader begins). */
  private slide(x: number) {
    this.share = Math.min(0.96, Math.max(0.04, x))
    const pc = `${(this.share * 100).toFixed(1)}%`
    this.was.style.clipPath = `inset(0 0 0 ${pc})`
    this.cut.style.left = pc
    this.cut.setAttribute('aria-valuenow', String(Math.round(this.share * 100)))
  }
}
