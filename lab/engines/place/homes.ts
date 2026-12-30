import * as THREE from 'three'
import { build, type Thing } from '../base/thing'
import { furnish } from '../furniture/room'
import { FY, inRoom, within, type RoomIn } from '../life/rooms'
import { sculptGlow } from '../../../src/lib/sculpt'
import type { Place } from './engine'
import type { PlaceStage } from './stage'

// The homes of a place that have a room (../life/rooms.ts), for the eye: one of them is open at a time. Its house is not
// drawn and its room is, where the house stood; a wall that stands between the camera and the room is left out. A room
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
/** A room's thing as it is lit so. `wall`: what glows in a wall is the picture of day in its windows, which must not shine
 *  at night: it is as any painted thing there, in the night's own light. */
export function lamplit(t: Thing, wall: boolean): Thing {
  const parts = Object.fromEntries(
    Object.entries(t.parts).map(([k, p]) => {
      const { glow, ...plain } = p.material ?? {}
      return [k, { ...p, material: glow ? (wall ? plain : p.material) : { ...plain, glow: LAMPLIT } }]
    }),
  )
  return { ...t, parts }
}
type Shown = { lit: THREE.MeshStandardMaterial[]; root: THREE.Group; walls: { mesh: THREE.Object3D; wall: 'back' | 'right' }[]; tris: number }
export class Homes {
  /** the house (its name in the world) whose home is open; null: none */
  open: string | null = null
  private readonly made = new Map<string, Shown>()
  /** the plan as the stage has it with the open house left out, and the whole one it came from */
  private stood: Place | null = null
  private whole: Place
  constructor(
    readonly stage: PlaceStage,
    readonly rooms: readonly RoomIn[],
  ) {
    this.whole = stage.plan
  }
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
  /** Opens one home (its house's name) and shuts the one that was open; null: all are shut. The place is stood anew without
   *  that house a little each frame (`step`), and the room is there when it is done; `now`: all of it at once. */
  show(house: string | null, now = false) {
    if (house !== null && !this.rooms.some((r) => r.house === house)) house = null
    if (house === this.wants && this.stage.plan === this.stood) return
    // (the place was stood anew meanwhile, kept otherwise: that is the whole one now)
    if (this.stood && this.stage.plan !== this.stood) this.whole = this.stage.plan
    this.wants = house
    const items = this.whole.items.flatMap((i, a) => {
      const spots = i.spots.filter((_, b) => `${i.what}${a}.${b}` !== house)
      return spots.length === i.spots.length ? [i] : spots.length ? [{ ...i, spots }] : []
    })
    const plan = house ? { ...this.whole, items } : this.whole
    this.job = this.swap(plan, house)
    if (now) while (this.job) this.work(Infinity)
  }
  /** the house that is asked for, and the standing of the place without it, as far as it has come */
  private wants: string | null = null
  private job: Generator<void, void> | null = null
  private *swap(plan: Place, house: string | null): Generator<void, void> {
    if (plan !== this.stage.plan) yield* this.stage.standing(plan)
    this.stood = plan
    for (const s of this.made.values()) s.root.visible = false
    this.open = house
    const r = this.rooms.find((q) => q.house === house)
    if (r) this.room(r).root.visible = true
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
    const body = build(lamplit(m.b.done(6, false), false))
    root.add(body.root)
    s = { lit: [], root, walls: [], tris: body.tris }
    for (const [wall, b] of Object.entries(m.walls ?? {})) {
      const w = build(lamplit(b.done(6, false), true))
      root.add(w.root)
      s.tris += w.tris
      if (wall === 'back' || wall === 'right') s.walls.push({ mesh: w.root, wall })
    }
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
    else if (this.stood && this.stage.plan !== this.stood && !this.job) this.show(this.wants)
    this.work(6)
    const r = this.rooms.find((q) => q.house === this.open)
    const s = r && this.made.get(r.house)
    if (!r || !s) return
    // (the warmth of its lamps, as far as the place's lamps are lit)
    for (const mat of s.lit) mat.emissive.copy(WARM).multiplyScalar(Math.min(1, sculptGlow()))
    const [x, z] = within(r, cam.position.x, cam.position.z)
    for (const w of s.walls) w.mesh.visible = w.wall === 'back' ? z > -r.half[1] : x < r.half[0]
  }
  drop() {
    for (const s of this.made.values()) {
      s.root.removeFromParent()
      s.root.traverse((m) => (m as THREE.Mesh).geometry?.dispose())
    }
    this.made.clear()
  }
}
