import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { light, reach, tone } from '../base/light'
import { build, discard, type Built, type Thing } from '../base/thing'
import { Held } from '../../people/creator/held'

// Where a house, a tree or a chair stands to be looked at: a finger turns it, two bring it nearer.

export class Things {
  fps = 0
  built: Built | null = null
  thing: Thing | null = null
  readonly scene = new THREE.Scene()
  readonly cam = new THREE.PerspectiveCamera(26, 1, 0.05, 900)
  readonly orbit: OrbitControls
  /** the camera as a hand left it */
  readonly held: Held
  readonly r: THREE.WebGLRenderer
  /** more to do each frame (the place's people) */
  step: ((s: number, dt: number) => void) | null = null
  /** the picture in two, one beside the other or (`over`) one over the other: `half` is told before each is drawn */
  halves: { over: boolean; half: (k: 0 | 1) => void } | null = null
  readonly sun: THREE.DirectionalLight
  readonly hemi: THREE.HemisphereLight
  /** the light as it is for one thing by itself */
  private readonly usual: () => void
  private spin = 0
  private fine = 2
  private was = 0
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches
  constructor(readonly canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    tone(this.r)
    this.sun = light(this.scene, this.r, 6)
    this.hemi = this.scene.children.find((c) => (c as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight
    const [sun, hemi, room] = [this.sun.clone(), this.hemi.clone(), this.scene.environmentIntensity]
    this.usual = () => {
      this.sun.color.copy(sun.color)
      this.sun.intensity = sun.intensity
      this.sun.position.copy(sun.position)
      this.hemi.copy(hemi)
      this.scene.environmentIntensity = room
      this.scene.getObjectByName('floor')!.visible = true
      this.orbit.enablePan = false
    }
    this.orbit = new OrbitControls(this.cam, canvas)
    this.orbit.enablePan = false
    this.orbit.enableDamping = true
    this.orbit.maxPolarAngle = 1.55
    this.orbit.minPolarAngle = 0.05
    this.held = new Held(this.orbit, this.cam)
    this.orbit.autoRotateSpeed = 1.1
    canvas.addEventListener('pointerdown', () => (this.spin = 0))
    let frames = 0
    let since = performance.now()
    this.r.setAnimationLoop((ms) => {
      this.draw(ms / 1000)
      frames++
      if (performance.now() - since > 1000) {
        this.fps = Math.round((frames * 1000) / (performance.now() - since))
        frames = 0
        since = performance.now()
        // (a phone that cannot keep up draws fewer points, a little at a time)
        if (this.step && !document.hidden && this.fps < 26 && this.fine > 1) this.fine = Math.max(1, this.fine - 0.25)
      }
    })
  }
  /** Another thing in its place. `anew`: the camera goes round to see all of it. */
  put(t: Thing, anew: boolean) {
    const b = build(t)
    this.lift()
    if (this.built) {
      this.scene.remove(this.built.root)
      discard(this.built)
    }
    this.built = b
    this.thing = t
    this.scene.add(b.root)
    if (anew) this.frame()
  }
  private laid: THREE.Mesh | null = null
  /** One thing more with it, of a make of its own (cloth). It goes when the thing does. */
  lay(m: THREE.Mesh) {
    this.laid = m
    this.scene.add(m)
  }
  private lift() {
    if (!this.laid) return
    this.scene.remove(this.laid)
    this.laid.geometry.dispose()
    this.laid = null
  }
  clear() {
    this.lift()
    // (another tab: another thing altogether)
    this.held.forget()
    this.usual()
    this.step = this.halves = null
    if (!this.built) return
    this.scene.remove(this.built.root)
    discard(this.built)
    this.built = this.thing = null
  }
  /** shows all of what stands here again (another size of screen) */
  framed: () => void = () => this.frame()
  /** from which side it is seen first; null: it turns by itself too */
  from: number | null = null
  frame(side = this.from ?? 0.6) {
    if (!this.built) return
    const box = new THREE.Box3().setFromObject(this.built.root)
    const size = box.getSize(new THREE.Vector3())
    this.look(box.getCenter(new THREE.Vector3()), size, side)
    this.spin = this.still || this.from !== null || this.held.on ? 0 : 1
  }
  look(mid: THREE.Vector3, size: THREE.Vector3, side = 0.6, up = 0.32) {
    const aspect = this.aspect(this.canvas.clientWidth, Math.max(1, this.canvas.clientHeight))
    const round = Math.hypot(size.x, size.z)
    const t = Math.tan((this.cam.fov * Math.PI) / 360)
    const far = Math.max(size.y * 0.62 + round * 0.12, (round * 0.53) / aspect) / t + round * 0.35
    this.orbit.minDistance = Math.max(0.25, round * 0.35)
    this.orbit.maxDistance = far * 2.2
    this.cam.near = Math.max(0.03, far / 200)
    this.cam.far = far * 8 + 50
    this.cam.updateProjectionMatrix()
    this.held.frame(() => {
      this.orbit.target.copy(mid)
      this.cam.position.set(mid.x + Math.sin(side) * Math.cos(up) * far, mid.y + Math.sin(up) * far, mid.z + Math.cos(side) * Math.cos(up) * far)
    })
    reach(this.sun, Math.max(2.4, Math.max(round, size.y) * 1.5))
  }
  /** of the picture, or of one half of it */
  private aspect(w: number, h: number) {
    return this.halves ? (this.halves.over ? (2 * w) / h : w / (2 * h)) : w / h
  }
  private readonly early: [THREE.Object3D, () => void][] = []
  /** Readies something for the stage while what is on it goes on: the card learns how it is drawn, and draws it once where
   *  nobody sees (a program is only whole, and a shape only sent, when it is first drawn). */
  async ready(root: THREE.Object3D) {
    await this.r.compileAsync(root, this.cam, this.scene)
    await new Promise<void>((ok) => this.early.push([root, ok]))
  }
  private unseen() {
    const next = this.early.shift()
    if (!next) return
    const [root, ok] = next
    // (one point of the picture, and the frame itself is drawn over it at once)
    this.r.setScissorTest(true)
    this.r.setScissor(0, 0, 1, 1)
    this.scene.add(root)
    this.r.render(this.scene, this.cam)
    this.scene.remove(root)
    this.r.setScissorTest(false)
    ok()
  }
  private size = ''
  /** the canvas on the page (its own pixels), as last drawn */
  wide = 1
  high = 1
  private draw(now: number) {
    const [w, h] = [this.canvas.clientWidth, this.canvas.clientHeight]
    if (!w || !h) return
    const d = Math.min(devicePixelRatio, this.fine)
    const size = `${w} ${h} ${d} ${this.halves?.over}`
    if (size !== this.size) {
      this.size = size
      this.wide = w
      this.high = h
      this.r.setPixelRatio(d)
      this.r.setSize(w, h, false)
      if (this.cam.aspect !== this.aspect(w, h)) {
        this.cam.aspect = this.aspect(w, h)
        this.cam.updateProjectionMatrix()
        this.framed()
      }
    }
    this.step?.(now, Math.min(0.1, now - this.was))
    this.was = now
    this.orbit.autoRotate = this.spin > 0 && !this.step
    this.orbit.update()
    this.unseen()
    if (!this.halves) return this.r.render(this.scene, this.cam)
    const { over, half } = this.halves
    this.r.setScissorTest(true)
    for (const k of [0, 1] as const) {
      // (the first is above, or on the right: where it is read first)
      const at: [number, number, number, number] = over ? [0, k ? 0 : h / 2, w, h / 2] : [k ? 0 : w / 2, 0, w / 2, h]
      this.r.setViewport(...at)
      this.r.setScissor(...at)
      half(k)
      this.r.render(this.scene, this.cam)
    }
    this.r.setScissorTest(false)
    this.r.setViewport(0, 0, w, h)
  }
}
