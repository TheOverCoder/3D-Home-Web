import * as THREE from 'three'
import type { Values } from '../../engines/base/rows'
import { build, discard, type Built } from '../../engines/base/thing'
import { light } from '../../engines/base/light'
import motion, { ACTS, FACES, type Rest } from '../../engines/motion/engine'
import { seatFor } from '../../engines/motion/needs'
import { pieceBefore } from '../../engines/motion/stood'
import { stitching, type Person, type Store } from '../engine/assemble'
import { Cutter } from '../engine/cut'
import { InHands } from '../engine/hands'
import type { Slot } from '../engine/kit'
import { MOODS, type Recipe } from '../engine/recipe'
import { HOW, type Stage } from './stage'

// Who stands there models whatever a gallery offers: each picture in it is of them, in that garment, that hair or that movement,
// standing as the catalogue's model does. Drawn by the stage's own renderer, one at a time, and only what is seen of a list.

/** From which side, at what height, how much of it, how far aside (metres, on the catalogue's model). */
export type View = readonly [side: number, y: number, high: number, x?: number]
export const VIEW: Partial<Record<Slot, View>> = {
  top: [0.35, 1.2, 0.86],
  bottom: [0.35, 0.56, 1.24],
  over: [0.35, 1.06, 1.12],
  neck: [0.2, 1.32, 0.62],
  shoes: [0.75, 0.1, 0.42],
  socks: [0.6, 0.18, 0.5],
  hair: [0.55, 1.6, 0.58],
  beard: [0.35, 1.58, 0.36],
  hat: [0.4, 1.63, 0.56],
  glasses: [0.3, 1.62, 0.32],
  ears: [0.8, 1.57, 0.3],
  brows: [0, 1.645, 0.2],
  lashes: [0.15, 1.63, 0.2],
  nails: [0.9, 0.745, 0.2, 0.08],
  pierce: [0.3, 1.6, 0.26],
  hands: [0.9, 0.82, 0.4, 0.2],
  wrist: [0.9, 0.88, 0.34, 0.2],
  jewel: [0.2, 1.36, 0.42],
  back: [2.4, 1.15, 0.9],
}
// (small on an ear; a bib with the trousers)
const OWN: Record<string, View> = { dungarees: [0.35, 0.72, 1.5], pinafore: [0.35, 0.72, 1.5], 'ear-studs': [1.25, 1.57, 0.19, 0.16], 'hearing-aid': [1.25, 1.59, 0.19, 0.16] }
export const viewOf = (slot: Slot, id: string): View => OWN[id] ?? VIEW[slot] ?? WHOLE
/** all of them, as they do something; and only how they look */
export const WHOLE: View = [0.4, 0.84, 2.05]
export const FACE: View = [0.25, 1.6, 0.42]
/** the height the views are told at, and that of the head's joint there */
const [TALL, HEAD] = [1.74, 1.5]
/** The same view on somebody else: what is on the head goes by where the head is, the rest by how tall they are. A child's head
 *  is nearly as large as anyone's. */
export function viewFor([side, y, high, x = 0]: View, tall: number, head: number): [side: number, y: number, high: number, x: number] {
  const k = tall / TALL
  if (y < HEAD) return [side, y * k, high * k, x * k]
  return [side, head + (y - HEAD), high * (0.55 + 0.45 * k), x * (0.7 + 0.3 * k)]
}

/** points across a picture and down, and how many are kept */
const SIZE = [168, 192] as const
const KEPT = 160
type Order = { key: string; who: string; recipe: () => Recipe; view: View; how: Values; to: Set<HTMLElement> }
const breath = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()))

export class Fitting {
  private readonly scene = new THREE.Scene()
  private readonly cam = new THREE.PerspectiveCamera(24, SIZE[0] / SIZE[1], 0.05, 60)
  private cutter: Cutter | null = null
  /** the pictures, the last used last */
  private readonly done = new Map<string, HTMLCanvasElement>()
  private readonly due = new Map<string, Order>()
  /** whoever was made last, for the next picture of the same one in the same clothes */
  private model: { who: string; p: Person } | null = null
  private at = false
  private readonly seen: IntersectionObserver
  private readonly orders = new WeakMap<Element, Order>()
  constructor(
    readonly stage: Stage,
    readonly store: () => Store | undefined,
    /** where the Worker that makes people is */
    readonly worker?: string,
  ) {
    light(this.scene, stage.r).castShadow = false
    this.seen = new IntersectionObserver(
      (l) => {
        for (const e of l) {
          const o = this.orders.get(e.target)
          if (!o) continue
          if (!e.target.isConnected) this.seen.unobserve(e.target)
          if (e.isIntersecting) {
            const q = this.due.get(o.key) ?? o
            q.to.add(e.target as HTMLElement)
            this.due.set(o.key, q)
          } else this.due.get(o.key)?.to.delete(e.target as HTMLElement)
        }
        void this.go()
      },
      { rootMargin: '120px' },
    )
  }
  /** Puts a picture of them into `box` once it is seen. What is in the box meanwhile stays until then. `who`: all that the recipe
   *  comes from, as text; `how`: what they do there (none: they stand as the catalogue's model). */
  into(box: HTMLElement, who: string, recipe: () => Recipe, view: View, how: Values = HOW): HTMLElement {
    const key = `${view.join()} ${how === HOW ? '' : JSON.stringify(how)} ${who}`
    const was = this.done.get(key)
    if (was) {
      this.done.delete(key)
      this.done.set(key, was)
      put(box, was)
      return box
    }
    this.orders.set(box, { key, who, recipe, view, how, to: new Set() })
    this.seen.observe(box)
    return box
  }
  private next(): Order | undefined {
    for (const [key, o] of this.due) {
      for (const b of o.to) if (!b.isConnected) o.to.delete(b)
      if (o.to.size) return o
      this.due.delete(key)
    }
  }
  private async go() {
    const store = this.store()
    if (this.at || !store) return
    this.at = true
    // (a garment that is being sewn for them is in the store only in a moment: its picture waits for it, and was empty before)
    const later: Order[] = []
    try {
      for (let o = this.next(); o; o = this.next()) {
        this.due.delete(o.key)
        if (Object.values(o.recipe().parts).some((w) => w && !store.has(w.id))) {
          later.push(o)
          continue
        }
        try {
          const canvas = await this.make(o, store)
          this.done.set(o.key, canvas)
          if (this.done.size > KEPT) this.done.delete(this.done.keys().next().value!)
          for (const b of o.to) {
            this.seen.unobserve(b)
            put(b, canvas)
          }
        } catch (e) {
          // (the catalogue's picture stays)
          console.error(o.key, e)
        }
        await breath()
      }
    } finally {
      this.at = false
      this.forget()
      for (const o of later) if (!this.due.has(o.key)) this.due.set(o.key, o)
      if (later.length) setTimeout(() => void this.go(), 400)
    }
  }
  private forget() {
    if (!this.model) return
    this.model.p.mesh.geometry.dispose()
    this.model.p.mesh.skeleton.dispose()
    this.model = null
  }
  private async make(o: Order, store: Store) {
    if (this.model?.who !== o.who) {
      this.forget()
      this.cutter ??= new Cutter(store, this.worker)
      const r = await this.cutter.make(o.recipe())
      const g = stitching(r.cut, r.recipe)
      let from = performance.now()
      for (;;) {
        const q = g.next()
        if (q.done) {
          this.model = { who: o.who, p: q.value }
          break
        }
        if (performance.now() - from < 6) continue
        await breath()
        from = performance.now()
      }
      await breath()
    }
    return this.draw(this.model!.p, o)
  }
  private draw(p: Person, { how, view }: Order): HTMLCanvasElement {
    const act = ACTS.get(how.act as string)
    const mover = motion.make(how, 1)
    mover.meet(p)
    mover.ground = 'stays'
    const things: { built: Built; drop: () => void }[] = []
    const sits = !act?.on && (how.rest === 'chair' || act?.rest === 'chair')
    const seat = sits ? seatFor(act, ACTS.get('sit')!) : null
    const chair = seat && build(seat.thing)
    if (chair) things.push({ built: chair, drop: () => discard(chair) })
    const piece = pieceBefore(act, mover)
    if (piece) things.push({ built: piece, drop: () => piece.drop() })
    mover.rest(how.rest as Rest, seat?.at[1] ?? 0)
    if (act) mover.do(act.id, { left: false, at: 0.45, again: true })
    this.scene.add(p.root, ...things.map((t) => t.built.root))
    const hands = new InHands(p, mover)
    if (act) hands.ask(act.id, 1, null, { age: how.age as number })
    // (on into the middle of it, past the way there)
    for (let t = 0, n = how === HOW ? 1 : 75; t < n; t++) {
      piece?.tick()
      mover.step(p, how === HOW ? 0.6 : 0.6 + t / 60, how === HOW ? 0 : 1 / 60)
      if (n > 1) hands.step(1 / 60)
    }
    if (chair) chair.root.position.set(-seat!.at[0], 0, -mover.sitBack() - seat!.at[2])
    const mood = how.mood && how.mood !== 'calm' ? (how.mood as string) : (act?.mood ?? 'calm')
    p.face.set(MOODS[mood] ?? FACES[mood] ?? MOODS.calm)
    p.root.updateWorldMatrix(true, true)
    const tall = p.info.tall
    const [side, y, high, x] = viewFor(view, tall * BASE, p.info.joints.head[1] * tall)
    const { cam } = this
    const far = high / 2 / Math.tan((cam.fov * Math.PI) / 360)
    cam.position.set(x + Math.sin(side) * far, y + far * 0.08, Math.cos(side) * far)
    cam.lookAt(x, y, 0)
    const out = this.take()
    hands.drop()
    for (const t of things) {
      this.scene.remove(t.built.root)
      t.drop()
    }
    this.scene.remove(p.root)
    return out
  }
  /** What the camera sees, drawn in a corner of the stage's canvas and taken out of it before the stage draws over it. */
  private take(): HTMLCanvasElement {
    const { canvas, r: gl } = this.stage
    const d = gl.getPixelRatio()
    const k = Math.min(1, canvas.width / SIZE[0], canvas.height / SIZE[1])
    const [w, h] = SIZE.map((q) => Math.floor(q * k))
    gl.setViewport(0, 0, w / d, h / d)
    gl.setScissor(0, 0, w / d, h / d)
    gl.setScissorTest(true)
    gl.render(this.scene, this.cam)
    gl.setScissorTest(false)
    gl.setViewport(0, 0, canvas.width / d, canvas.height / d)
    const to = Object.assign(document.createElement('canvas'), { width: w, height: h })
    to.getContext('2d')!.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h)
    // (at once: where the stage's own turn is already over, this one stood in its corner until the next)
    this.stage.redraw()
    return to
  }
}
/** how tall a person of `tall` 1 is (metres) */
const BASE = 1.74
function put(box: HTMLElement, from: HTMLCanvasElement) {
  const c = Object.assign(document.createElement('canvas'), { width: from.width, height: from.height, className: 'worn' })
  c.getContext('2d')!.drawImage(from, 0, 0)
  box.querySelector('.worn')?.remove()
  box.append(c)
}
