import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { strike, type Pose } from '../draw'
import { build, discard } from '../../engines/base/thing'
import type { Held } from '../../engines/tools/engine'
import { armsFor, Holding } from '../engine/hold'
import { Alive } from '../engine/alive'
import type { Person } from '../engine/assemble'
import { MOODS } from '../engine/recipe'

// Where the person stands: the game's own light and tones, a camera a finger turns, and the person's movement.

THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  'vec3 CustomToneMapping( vec3 color ) { color = AgXToneMapping( color ); vec3 s = pow( max( color, vec3( 0.0 ) ), vec3( 1.0 / 2.2 ) ); float l = dot( s, vec3( 0.2126, 0.7152, 0.0722 ) ); s = mix( vec3( l ), s, 1.3 ); s = ( s - 0.5 ) * 1.14 + 0.5; s = clamp( s, 0.0, 1.0 ); return pow( s, vec3( 2.2 ) ); }',
)
export type Act = 'stand' | 'walk' | 'wave' | 'talk' | 'sit'
export class Stage {
  act: Act = 'stand'
  mood = 'calm'
  near = false
  fps = 0
  person: Person | null = null
  /** a skirt: shorter steps */
  skirt = false
  private alive: Alive | null = null
  private r: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private cam = new THREE.PerspectiveCamera(24, 1, 0.05, 60)
  private orbit: OrbitControls
  private pose: Pose = {}
  still = matchMedia('(prefers-reduced-motion: reduce)').matches
  constructor(readonly canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    const r = this.r
    r.toneMapping = THREE.CustomToneMapping
    r.toneMappingExposure = 1.12
    r.shadowMap.enabled = true
    r.shadowMap.type = THREE.PCFShadowMap
    const s = this.scene
    s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture
    s.environmentIntensity = 0.35
    s.add(new THREE.HemisphereLight(0xeaf2ff, 0xa88a66, 1.5))
    const sun = new THREE.DirectionalLight(0xfff0dc, 3.1)
    sun.position.set(-1.6, 3.2, 2.6)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -1.2, right: 1.2, top: 2.1, bottom: -1.2, near: 0.1, far: 10 })
    sun.shadow.normalBias = 0.01
    sun.shadow.bias = -0.0004
    sun.shadow.radius = 3
    const rim = new THREE.DirectionalLight(0xcfe4ff, 0.9)
    rim.position.set(2, 2.2, -2.5)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.24 }))
    floor.receiveShadow = true
    s.add(sun, rim, floor)
    this.orbit = new OrbitControls(this.cam, canvas)
    this.orbit.enablePan = false
    this.orbit.enableDamping = true
    this.orbit.maxPolarAngle = 1.62
    this.orbit.minPolarAngle = 0.5
    let frames = 0
    let since = performance.now()
    r.setAnimationLoop((ms) => {
      this.draw(ms / 1000)
      frames++
      if (performance.now() - since > 1000) {
        this.fps = Math.round((frames * 1000) / (performance.now() - since))
        frames = 0
        since = performance.now()
      }
    })
  }
  put(p: Person, skirt: boolean) {
    const was = this.person
    if (was) {
      this.scene.remove(was.root)
      was.mesh.geometry.dispose()
      was.mesh.skeleton.dispose()
    }
    this.person = p
    this.skirt = skirt
    this.alive = new Alive(p.face)
    this.scene.add(p.root)
    this.carry(this.held)
    if (!was) this.frame(false)
    else {
      // (another height: the eye stays on the same place of them)
      const y = this.lookY()
      this.cam.position.y += y - this.orbit.target.y
      this.orbit.target.y = y
    }
  }
  private swung = 0
  private held: Held | null = null
  private holding: Holding | null = null
  /** What is in their hand from now on (null: nothing). */
  carry(h: Held | null) {
    if (this.holding) {
      this.holding.drop()
      discard(this.holding.built)
      this.holding = null
    }
    this.held = h
    if (h && this.person) this.holding = new Holding(this.person, h, build(h))
  }
  private lookY() {
    const p = this.person!
    return (this.near ? p.info.joints.head[1] + 0.055 : 0.84) * p.info.tall
  }
  frame(near: boolean) {
    this.near = near
    if (!this.person) return
    const w = this.canvas.clientWidth / this.canvas.clientHeight
    const tall = this.person.info.tall
    const [high, wide] = near ? [0.47 * (0.4 + 0.6 * tall), 0.42] : [2.34 * Math.max(tall, 0.8), 1.2]
    const t = Math.tan((this.cam.fov * Math.PI) / 360)
    const far = Math.max(high / 2 / t, wide / 2 / t / w)
    const y = this.lookY()
    const side = near ? 0.2 : 0.28
    this.orbit.minDistance = 0.55
    this.orbit.maxDistance = Math.max(far * 1.3, 6)
    this.orbit.target.set(0, y, 0)
    this.cam.position.set(Math.sin(side) * far, y + far * 0.04, Math.cos(side) * far)
    this.orbit.update()
  }
  /** The camera on one place (for the parts' pictures): from which side, at what height, how much of it. */
  look(side: number, y: number, high: number, x = 0) {
    const far = high / 2 / Math.tan((this.cam.fov * Math.PI) / 360)
    this.orbit.minDistance = 0.1
    this.orbit.target.set(x, y, 0)
    this.cam.position.set(x + Math.sin(side) * far, y + far * 0.08, Math.cos(side) * far)
    this.orbit.update()
  }
  private draw(now: number) {
    const [w, h] = [this.canvas.clientWidth, this.canvas.clientHeight]
    if (!w || !h) return
    const d = Math.min(devicePixelRatio, 2)
    if (this.canvas.width !== Math.round(w * d) || this.canvas.height !== Math.round(h * d)) {
      this.r.setPixelRatio(d)
      this.r.setSize(w, h, false)
      this.cam.aspect = w / h
      this.cam.updateProjectionMatrix()
      this.frame(this.near)
    }
    const t = this.still ? 0.6 : now
    if (this.person) {
      const p = poseAt(this.act, t, this.skirt)
      const calm = !this.pose.armL
      this.pose = calm ? p : glide(this.pose, p, this.act === 'walk' ? 0.35 : 0.16)
      const q = { ...this.pose }
      for (const a of ['armL', 'armR'] as const) {
        const v = q[a]!
        // (arms that hang, hang clear of what is worn)
        const down = Math.max(0, 1 - Math.abs(v[0]) / 0.7)
        q[a] = [v[0], Math.max(v[1], this.person.clear * down), v[2]]
      }
      if (this.held) Object.assign(q, armsFor(this.held))
      strike(this.person, q)
      this.person.root.updateWorldMatrix(true, true)
      this.holding?.step()
      this.person.seat(((q.thighL?.[0] ?? 0) + (q.thighR?.[0] ?? 0)) / 2.6)
      const dt = Math.min(0.1, Math.max(0, now - this.swung))
      this.swung = now
      if (!this.still) this.person.sway.step(this.person.mesh.skeleton, dt, Math.min(1, (q.thighL?.[0] ?? 0) / 1.4))
      if (this.still) this.person.face.set(MOODS[this.mood])
      else this.alive?.step(now, MOODS[this.mood], this.act === 'talk')
    }
    this.orbit.update()
    this.r.render(this.scene, this.cam)
  }
}
/** from one pose towards another */
function glide(a: Pose, b: Pose, k: number): Pose {
  const out: Record<string, unknown> = {}
  for (const n of new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Pose>) {
    const [x, y] = [a[n], b[n]]
    if (Array.isArray(x) || Array.isArray(y)) out[n] = [0, 1, 2].map((i) => ((x as number[])?.[i] ?? 0) + (((y as number[])?.[i] ?? 0) - ((x as number[])?.[i] ?? 0)) * k)
    else out[n] = ((x as number) ?? 0) + (((y as number) ?? 0) - ((x as number) ?? 0)) * k
  }
  return out as Pose
}
export function poseAt(kind: Act, t: number, skirt?: boolean): Pose {
  const b = Math.sin(t * 1.7)
  const calm: Pose = {
    armL: [0.05, 0.13 + 0.01 * b, 0],
    armR: [-0.02, 0.12 + 0.01 * b, 0],
    elbowL: 0.3,
    elbowR: 0.26,
    thighL: [0.05, 0.05],
    thighR: [-0.03, 0.04],
    kneeL: 0.09,
    kneeR: 0.02,
    hips: [0, 0.05, 0.015],
    chest: [-0.012 * b, -0.04, -0.015],
    head: [0.02 + 0.015 * b, 0.1 * Math.sin(t * 0.5), 0.03],
  }
  if (kind === 'walk') {
    const s = Math.sin(t * 5.2)
    const c = Math.cos(t * 5.2)
    const big = skirt ? 0.32 : 0.48
    return {
      thighL: [big * s, 0.02],
      thighR: [-big * s, 0.02],
      kneeL: 0.12 + 0.62 * Math.max(0, c) ** 1.4,
      kneeR: 0.12 + 0.62 * Math.max(0, -c) ** 1.4,
      ankleL: 0.1 * -s,
      ankleR: 0.1 * s,
      armL: [-0.42 * s, 0.1, 0],
      armR: [0.42 * s, 0.1, 0],
      elbowL: 0.42 + 0.18 * -s,
      elbowR: 0.42 + 0.18 * s,
      hips: [0.02, -0.07 * s, 0.025 * c],
      chest: [0.03, 0.12 * s, -0.02 * c],
      head: [0, -0.04 * s, 0],
      rise: -0.012 + 0.014 * Math.abs(c),
    }
  }
  if (kind === 'wave') return { ...calm, armR: [0.5, 1.0, 0], elbowR: 1.75, wristR: [0.35 * Math.sin(t * 7), 0], fingersR: 0, head: [0, 0.06, 0.08], spine: [0, 0, 0.03] }
  if (kind === 'talk') {
    const s = Math.sin(t * 2.6)
    return {
      ...calm,
      armL: [0.5 + 0.12 * s, 0.12, 0.5],
      elbowL: 1.35 + 0.2 * s,
      armR: [0.35 - 0.1 * s, 0.1, 0.4],
      elbowR: 1.2 - 0.25 * Math.sin(t * 2.1),
      head: [0.05 * Math.sin(t * 3.1), 0.1 * Math.sin(t * 0.9), 0.04],
    }
  }
  if (kind === 'sit')
    return {
      armL: [0.5, 0.08, 0],
      armR: [0.5, 0.08, 0],
      elbowL: 0.75,
      elbowR: 0.75,
      thighL: [1.45, 0.08],
      thighR: [1.45, 0.08],
      kneeL: 1.45,
      kneeR: 1.45,
      chest: [0.03 - 0.012 * b, 0, 0],
      head: [0.02, 0.12 * Math.sin(t * 0.6), 0],
      rise: -0.42,
    }
  return calm
}
