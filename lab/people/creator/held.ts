import * as THREE from 'three'
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js'

// The camera as a hand left it. Whatever frames the picture again (another thing, another screen, the next act) asks here, and
// where a hand put the camera stays: its side, its height, how near it is and how far it was moved along. Only a press that
// asks for the usual look (`usual`) takes it back.

/** what is kept of a hand's place: all of it, only the side (the press asked to come nearer), or nothing */
export type Keeps = 'all' | 'side' | 'none'
export class Held {
  /** a hand moved it */
  on = false
  /** told when that changes */
  tell: ((on: boolean) => void) | null = null
  /** the last framing by itself, before the hand's part was added */
  readonly mid = new THREE.Vector3()
  far = 1
  private readonly from = new THREE.Vector3()
  private readonly way = new THREE.Vector3()
  constructor(
    private readonly orbit: OrbitControls,
    private readonly cam: THREE.Camera,
  ) {
    let down = false
    orbit.addEventListener('start', () => (down = true))
    orbit.addEventListener('end', () => (down = false))
    orbit.addEventListener('change', () => down && this.set(true))
  }
  private last: (() => void) | null = null
  private set(on: boolean) {
    if (on === this.on) return
    this.on = on
    this.tell?.(on)
  }
  /** `place` puts the camera where it should be by itself; what a hand did is then done to it again. */
  frame(place: () => void, keeps: Keeps = 'all') {
    const { orbit, cam, from, way } = this
    if (keeps === 'none') this.set(false)
    way.copy(cam.position).sub(orbit.target)
    const near = way.length() / this.far
    from.copy(orbit.target).sub(this.mid)
    place()
    this.last = place
    this.mid.copy(orbit.target)
    this.far = cam.position.distanceTo(orbit.target)
    if (this.on) {
      if (keeps === 'all') orbit.target.add(from)
      cam.position.copy(orbit.target).addScaledVector(way.normalize(), this.far * (keeps === 'all' ? near : 1))
    }
    orbit.update()
  }
  /** The usual look again, for a press that asks for it. */
  usual() {
    if (this.last) this.frame(this.last, 'none')
  }
  /** What is looked at stands higher or lower now. */
  lift(y: number) {
    this.mid.y += y
    this.orbit.target.y += y
    this.cam.position.y += y
  }
  /** As if no hand was ever there: for what is another thing altogether. */
  forget() {
    this.set(false)
  }
}
/** What lies over the picture (a button, a name) is no hole in it: a finger that begins on it and goes on turns the camera, and
 *  then it was no press. What is dragged itself (`own`) keeps the finger. */
export function through(stage: HTMLElement, canvas: HTMLCanvasElement, own = 'input, .cut, #card') {
  let from: { id: number; x: number; y: number } | null = null
  stage.addEventListener('pointerdown', (e) => {
    const t = e.target as Element
    from = t === canvas || t.closest(own) ? null : { id: e.pointerId, x: e.clientX, y: e.clientY }
  })
  stage.addEventListener('pointermove', (e) => {
    if (!from || e.pointerId !== from.id || Math.hypot(e.clientX - from.x, e.clientY - from.y) < 9) return
    from = null
    canvas.dispatchEvent(new PointerEvent('pointerdown', e))
  })
  for (const over of ['pointerup', 'pointercancel']) stage.addEventListener(over, () => (from = null))
}
