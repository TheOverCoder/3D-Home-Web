import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { settled } from '../../engines/base/engine'
import { fitAll, usual, type Values } from '../../engines/base/rows'
import { build, discard, type Built } from '../../engines/base/thing'
import furniture from '../../engines/furniture/engine'
import motion, { ACTS, FACES, inHand, mannerOf, type Mover, type Rest } from '../../engines/motion/engine'
import { toolOf } from '../../engines/tools/engine'
import { Holding } from '../engine/hold'
import { Alive } from '../engine/alive'
import type { Person } from '../engine/assemble'
import { MOODS } from '../engine/recipe'

// Where the person stands: the game's own light and tones, a camera a finger turns, and the person's movement.

THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  'vec3 CustomToneMapping( vec3 color ) { color = AgXToneMapping( color ); vec3 s = pow( max( color, vec3( 0.0 ) ), vec3( 1.0 / 2.2 ) ); float l = dot( s, vec3( 0.2126, 0.7152, 0.0722 ) ); s = mix( vec3( l ), s, 1.3 ); s = ( s - 0.5 ) * 1.14 + 0.5; s = clamp( s, 0.0, 1.0 ); return pow( s, vec3( 2.2 ) ); }',
)
/** What a tool is worked with: the act for it; over a walk or a seat, the one that only carries it. */
export function actFor(what: string, going: boolean): string | null {
  const all = [...ACTS.values()].filter((a) => a.holds?.some((h) => h.what === what))
  const over = all.find((a) => a.upper)
  return ((going ? over : null) ?? all.find((a) => !a.upper) ?? over)?.id ?? null
}
export const HOW: Values = settled(motion, fitAll(motion.rows, { ...usual(motion.rows), act: 'none', rest: 'stand', speed: 0 }))
export class Stage {
  /** how they move and what they do: the motion engine's values */
  how: Values = HOW
  mood = 'calm'
  near = false
  fps = 0
  person: Person | null = null
  private mover: Mover = motion.make(HOW, 1)
  private chair: Built | null = null
  private alive: Alive | null = null
  private r: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private cam = new THREE.PerspectiveCamera(24, 1, 0.05, 60)
  private orbit: OrbitControls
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
  /** Moves another way from now on; whoever is there goes over to it. */
  move(v: Values, seed = 1) {
    const was = this.how
    this.how = v
    const m = this.mover
    Object.assign(m.manner, mannerOf(v))
    m.go(v.speed as number, (v.turn as number) * 0.9)
    if (was.act !== v.act || was.rest !== v.rest || was.arms !== v.arms || was.left !== v.left || seed !== this.seed) {
      this.seed = seed
      m.rest(v.rest as Rest, this.seatOf(v))
      m.do(v.act === 'none' ? (['behind', 'hips', 'pockets'].find((a) => a === v.arms) ?? null) : (v.act as string), { left: v.left as boolean, again: true })
    }
    this.carry(this.own)
  }
  private seed = 1
  private seat = 0
  /** A chair stands behind whoever sits, as high as it is. */
  private seatOf(v: Values) {
    const sits = v.rest === 'chair' || ACTS.get(v.act as string)?.rest === 'chair'
    if (sits && !this.chair) {
      const t = furniture.make(settled(furniture, fitAll(furniture.rows, { ...usual(furniture.rows), kind: 'chair' })), 7)
      this.chair = build(t)
      const sit = t.marks?.find((q) => q.kind === 'sit')
      this.seat = sit?.at[1] ?? 0.45
      this.back = sit?.at[2] ?? 0
      this.scene.add(this.chair.root)
    } else if (!sits && this.chair) {
      this.scene.remove(this.chair.root)
      discard(this.chair)
      this.chair = null
    }
    return this.chair ? this.seat : 0
  }
  private back = 0
  put(p: Person) {
    const was = this.person
    if (was) {
      this.scene.remove(was.root)
      was.mesh.geometry.dispose()
      was.mesh.skeleton.dispose()
    }
    this.person = p
    this.alive = new Alive(p.face)
    this.scene.add(p.root)
    this.carry(this.own)
    if (!was) this.frame(false)
    else {
      // (another height: the eye stays on the same place of them)
      const y = this.lookY()
      this.cam.position.y += y - this.orbit.target.y
      this.orbit.target.y = y
    }
  }
  private swung = 0
  private own: { what: string; seed: number } | null = null
  private what = ''
  private holding: Holding | null = null
  /** What they have of their own from now on (null: nothing). What they do now may ask for another meanwhile. */
  carry(own: { what: string; seed: number } | null) {
    this.own = own
    if (this.holding) {
      this.holding.drop()
      discard(this.holding.built)
      this.holding = null
    }
    const asks = ACTS.get(this.how.act as string)?.holds?.map((h) => h.what) ?? []
    this.what = asks.length ? (own && asks.includes(own.what) ? own.what : asks[0]) : ''
    if (!this.what || !this.person) {
      this.mover.has(null)
      return
    }
    const held = toolOf(this.what, own?.what === this.what ? own.seed : this.seed)
    this.holding = new Holding(this.person, held, build(held))
    this.mover.has(held, this.what)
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
    if (this.person) {
      const p = this.person
      const dt = this.still ? 0 : Math.min(0.1, Math.max(0, now - this.swung))
      this.swung = now
      this.mover.ground = 'stays'
      this.mover.step(p, this.still ? 0.6 : now, dt)
      if (this.chair) this.chair.root.position.z = -this.mover.sitBack() - this.back
      p.root.updateWorldMatrix(true, true)
      if (this.holding) {
        this.holding.step()
        inHand(this.holding, this.mover, this.what)
      }
      const act = this.mover.act
      if (!this.still) p.sway.step(p.mesh.skeleton, dt, this.mover.posture === 'chair' ? 1 : 0)
      const mood = this.mood === 'calm' ? (MOODS[act?.mood ?? 'calm'] ?? FACES[act?.mood ?? ''] ?? MOODS.calm) : MOODS[this.mood]
      if (this.still) p.face.set(mood)
      else this.alive?.step(now, mood, !!act?.talks)
    }
    this.orbit.update()
    this.r.render(this.scene, this.cam)
  }
}
