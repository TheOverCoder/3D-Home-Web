import * as THREE from 'three'
import { build, type Thing } from '../base/thing'
import { furnish } from '../furniture/room'
import { Folds } from './changing'
import { FY, inRoom, T, within, type RoomIn } from '../life/rooms'
import { sculptGlow } from '../../../src/lib/sculpt'
import type { Place } from './engine'
import { still, type PlaceStage } from './stage'

// The homes of a place that have a room (../life/rooms.ts), for the eye: one of them is open at a time. Its house is not
// drawn and its room is, where the house stood (those houses stand apart from the rest of the place, `PlaceStage.apart`, in
// one piece of their own, so that one of them is taken away and put back in a moment); a wall that stands between the camera and the room is left out. A room
// is built only when its home is first opened.

/** how high over the ground an open room's floor is */
export const LIFT = 0.02
const CASTER = new THREE.Raycaster()
const ray = (cam: THREE.Camera, x: number, y: number) => (CASTER.setFromCamera(new THREE.Vector2(x, y), cam), CASTER.ray)
/** An open room in the evening is lit by its own lamps. No light is added for it (a phone pays for every light on every
 *  thing in the place): its things glow their own colours so much, as a lamp's glass does at the place's level for lamps
 *  (`setSculptGlow`: 0 by day, when all is as it was), and a little warmth is laid over them. It costs no draw and no
 *  light; a few materials more are compiled the first time a home is opened. */
const LAMPLIT = 0.62
const WARM = new THREE.Color(0.022, 0.011, 0.002)
/** A room's thing as it is lit so. `room`: it is a wall, and this says what of it is in the room. What glows in a wall is a
 *  lamp on it, which stays lit, or the picture of day in its windows, which must not shine at night: that lies in the wall
 *  and behind it, and is as any painted thing there, in the night's own light. */
export function lamplit(t: Thing, room?: (x: number, y: number, z: number) => boolean): Thing {
  const parts = Object.fromEntries(
    Object.entries(t.parts).flatMap(([k, p]) => {
      const { glow, ...plain } = p.material ?? {}
      if (!glow) return [[k, { ...p, material: { ...plain, glow: LAMPLIT } }]]
      if (!room) return [[k, p]]
      // (a triangle with a corner in the wall is the window's)
      const [lamp, day] = [p.shape.clone(), p.shape.clone()]
      const at = (v: number) => room(p.shape.p[v * 3], p.shape.p[v * 3 + 1], p.shape.p[v * 3 + 2])
      lamp.i = []
      day.i = []
      for (let n = 0; n < p.shape.i.length; n += 3) {
        const tri = p.shape.i.slice(n, n + 3)
        ;(tri.every(at) ? lamp : day).i.push(...tri)
      }
      return [...(day.i.length ? [[k, { ...p, shape: day, material: plain }]] : []), ...(lamp.i.length ? [[`${k} lamp`, { ...p, shape: lamp }]] : [])]
    }),
  )
  return { ...t, parts }
}
type Shown = { lit: THREE.MeshStandardMaterial[]; root: THREE.Group; walls: { mesh: THREE.Object3D; wall: 'back' | 'right' }[]; tris: number; folds?: Folds }
export class Homes {
  /** the house (its name in the world) whose home is open; null: none */
  open: string | null = null
  private readonly made = new Map<string, Shown>()
  constructor(
    readonly stage: PlaceStage,
    readonly rooms: readonly RoomIn[],
  ) {}
  /** The home a point of the ground is in. */
  at = (x: number, z: number) => this.rooms.find((r) => inRoom(r, x, z))
  /** The home whose room a ray from the eye goes through, the nearest (a press on its house). */
  hit(ray: THREE.Ray): RoomIn | undefined {
    let best: [number, RoomIn] | undefined
    const box = new THREE.Box3()
    const at = new THREE.Vector3()
    for (const r of this.rooms) {
      // (the ray in the room's own metres: a box that stands straight there)
      const [ox, oz] = within(r, ray.origin.x, ray.origin.z)
      const [dx, dz] = within(r, ray.origin.x + ray.direction.x, ray.origin.z + ray.direction.z)
      const local = new THREE.Ray(new THREE.Vector3(ox, ray.origin.y, oz), new THREE.Vector3(dx - ox, ray.direction.y, dz - oz))
      box.min.set(-r.half[0], 0, -r.half[1])
      box.max.set(r.half[0], 2.4, r.half[1])
      if (!local.intersectBox(box, at)) continue
      const far = at.distanceTo(local.origin)
      if (!best || far < best[0]) best = [far, r]
    }
    return best?.[1]
  }
  /** Opens one home (its house's name) and shuts the one that was open; null: all are shut. Only the houses that have a room
   *  are stood again, without the open one: a moment's work, where the whole place took many frames. */
  show(house: string | null) {
    if (house !== null && !this.rooms.some((r) => r.house === house)) house = null
    if (house === this.wants) return
    this.wants = house
    if (this.stood) this.houses()
  }
  /** the houses stand apart, as the place is now: a home opens at once */
  get ready() {
    return !!this.stood && !this.job
  }
  /** the house that is asked for */
  private wants: string | null = null
  /** the place as the stage stood it without the houses that have a room, and those houses as they stand here */
  private stood: Place | null = null
  private shut_: THREE.Group | null = null
  private job: Generator<void, void> | null = null
  private *apart(): Generator<void, void> {
    this.stage.apart = new Set(this.rooms.map((r) => r.house))
    const plan = this.stage.plan
    yield* this.stage.standing(plan)
    this.stood = this.stage.plan
    this.houses()
  }
  /** The houses that have a room, all but the open one, as the place has them now; and the open one's room. */
  private houses() {
    const plan = this.stage.plan
    const items = plan.items.flatMap((i, a) => {
      const spots = i.spots.filter((_, b) => this.stage.apart.has(`${i.what}${a}.${b}`) && `${i.what}${a}.${b}` !== this.wants)
      return spots.length ? [{ ...i, spots }] : []
    })
    this.lose()
    this.shut_ = still(items)
    this.shut_.name = 'houses'
    this.stage.root.add(this.shut_)
    for (const s of this.made.values()) s.root.visible = false
    this.open = this.wants
    const r = this.rooms.find((q) => q.house === this.open)
    if (r) this.room(r).root.visible = true
  }
  private lose() {
    this.shut_?.removeFromParent()
    this.shut_?.traverse((m) => (m as THREE.Mesh).geometry?.dispose())
    this.shut_ = null
  }
  private work(ms: number) {
    const t0 = performance.now()
    while (this.job && performance.now() - t0 < ms) if (this.job.next().done) this.job = null
  }
  private room(r: RoomIn): Shown {
    let s = this.made.get(r.house)
    if (s) return s
    const m = furnish(r.values, r.seed, undefined, r.ask)
    const root = new THREE.Group()
    const body = build(lamplit(m.b.done(6, false)))
    root.add(body.root)
    s = { lit: [], root, walls: [], tris: body.tris }
    for (const [wall, b] of Object.entries(m.walls ?? {})) {
      // (a hair inside the wall's face: what hangs on it, not what is in it)
      const w = build(lamplit(b.done(6, false), wall === 'back' ? (_x, _y, z) => z > -m.hz + 0.004 : (x) => x < m.hx - 0.004))
      root.add(w.root)
      s.tris += w.tris
      if (wall === 'back' || wall === 'right') s.walls.push({ mesh: w.root, wall })
    }
    const fold = m.L.keep.find((q) => q.of === 'change')?.at
    if (fold) root.add((s.folds = new Folds(m.D, r.seed, fold, FY)).root)
    // (its floor a finger over the ground, so that the two do not flicker)
    root.position.set(r.at[0], LIFT - FY, r.at[1])
    root.rotation.y = r.yaw
    root.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (mat?.defines?.SCULPT_GLOW !== undefined && !s!.lit.includes(mat)) s!.lit.push(mat)
    })
    this.stage.root.add(root)
    this.made.set(r.house, s)
    return s
  }
  /** The home a place of the picture (-1 to 1 across and up) is on. */
  under = (cam: THREE.Camera, x: number, y: number) => this.hit(ray(cam, x, y))
  /** A press on the picture (-1 to 1 across and up): the home it is on opens, or shuts if it was the open one; false: on none. */
  press(cam: THREE.Camera, x: number, y: number): boolean {
    const r = this.hit(ray(cam, x, y))
    if (r?.house === this.wants) this.shut()
    else if (r) this.show(r.house)
    return !!r
  }
  /** The open home is shut by hand: it stays shut though whoever is gone with is in it, until they have left it. */
  shut() {
    this.left = this.wants
    this.show(null)
  }
  private left: string | null = null
  /** What shuts the folding screen of the open home; none: it has no such screen. */
  get folds(): Folds | undefined {
    return this.open ? this.made.get(this.open)?.folds : undefined
  }
  /** How much the open room adds to what is drawn. */
  get tris() {
    return this.open ? (this.made.get(this.open)?.tris ?? 0) : 0
  }
  /** Every frame: the home of whoever is gone with (where they stand; null: nobody) opens; a wall of the open room that
   *  stands before the camera is not drawn. */
  step(cam: THREE.Camera, with_: { x: number; z: number } | null) {
    const inside = with_ && this.at(with_.x, with_.z)
    if (inside?.house !== this.left) this.left = null
    if (inside && inside.house !== this.wants && !this.left) this.show(inside.house)
    // (the first time, and when the place was stood anew meanwhile, kept otherwise: its houses are stood again as they are now)
    if (!this.job && !this.stood) this.job = this.apart()
    else if (!this.job && this.stage.plan !== this.stood) {
      this.stood = this.stage.plan
      this.houses()
    }
    this.work(6)
    const r = this.rooms.find((q) => q.house === this.open)
    const s = r && this.made.get(r.house)
    // (it does not rain or snow into a room, though its roof is not drawn: nothing falls over it at all, or what falls on
    // the roof would be seen before the room from above)
    if (this.stage.weather) this.stage.weather.dry = r && s ? { at: r.at, yaw: r.yaw, half: [r.half[0] + T, r.half[1] + T], top: 99 } : null
    if (!r || !s) return
    // (the warmth of its lamps, as far as the place's lamps are lit)
    for (const mat of s.lit) mat.emissive.copy(WARM).multiplyScalar(Math.min(1, sculptGlow()))
    const [x, z] = within(r, cam.position.x, cam.position.z)
    for (const w of s.walls) w.mesh.visible = w.wall === 'back' ? z > -r.half[1] : x < r.half[0]
  }
  drop() {
    this.lose()
    for (const s of this.made.values()) {
      s.root.removeFromParent()
      s.root.traverse((m) => (m as THREE.Mesh).geometry?.dispose())
    }
    this.made.clear()
  }
}
