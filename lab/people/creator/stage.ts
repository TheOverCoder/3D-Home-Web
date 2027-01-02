import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { settled, type Recipe } from '../../engines/base/engine'
import { fitAll, usual, type Values } from '../../engines/base/rows'
import { build, discard, type Built } from '../../engines/base/thing'
import motion, { ACTS, FACES, pair, tell, type Mover, type Rest, type Together, type What } from '../../engines/motion/engine'
import { toolOf } from '../../engines/tools/engine'
import { seatFor, type Refs } from '../../engines/motion/needs'
import { pieceBefore, type Stood } from '../../engines/motion/stood'
import { mayTouch } from '../../engines/motion/touches'
import { InHands, type Own } from '../engine/hands'
import { Alive } from '../engine/alive'
import { Held, type Keeps } from './held'
import type { Person } from '../engine/assemble'
import { MOUTH, type Move } from '../engine/faceFields'
import { MOODS } from '../engine/recipe'

// Where the person stands: the game's own light and tones, a camera a finger turns, and the person's movement.

/** What goes on round somebody while they do what they do, by the laws of things (../../engines/sim/falls.ts). */
export type Among = { root: THREE.Group; step: (dt: number) => void; drop: () => void }

THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  'vec3 CustomToneMapping( vec3 color ) { color = AgXToneMapping( color ); vec3 s = pow( max( color, vec3( 0.0 ) ), vec3( 1.0 / 2.2 ) ); float l = dot( s, vec3( 0.2126, 0.7152, 0.0722 ) ); s = mix( vec3( l ), s, 1.3 ); s = ( s - 0.5 ) * 1.14 + 0.5; s = clamp( s, 0.0, 1.0 ); return pow( s, vec3( 2.2 ) ); }',
)
/** The parts of a face that are looked at from near: where each is in the head's own space, from which side it is seen best,
 *  and how much is seen round it (of the head's own size). */
const CLOSE = {
  mouth: { x: 0, y: MOUTH.y, side: 0.16, high: 0.105 },
  eyes: { x: 0, y: 0, side: 0.16, high: 0.15 },
  brows: { x: 0, y: 0.016, side: 0.16, high: 0.15 },
  nose: { x: 0, y: -0.022, side: 0.55, high: 0.11 },
  ears: { x: 0.07, y: -0.01, side: 1.2, high: 0.12 },
} as const
export type Close = keyof typeof CLOSE
export const HOW: Values = settled(motion, fitAll(motion.rows, { ...usual(motion.rows), act: 'none', rest: 'stand', speed: 0 }))
export class Stage {
  /** how they move and what they do: the motion engine's values */
  how: Values = HOW
  mood = 'calm'
  /** the face's movements while one part of it is looked at: a mouth opens for its teeth. Over any mood */
  show: Partial<Record<Move, number>> | null = null
  near = false
  /** the part of the face that is looked at from near */
  close: Close | null = null
  fps = 0
  person: Person | null = null
  mover: Mover = motion.make(HOW, 1)
  private chair: Built | null = null
  /** what the act is done at (a sink, a screen), before them */
  private piece: Stood | null = null
  private alive: Alive | null = null
  readonly r: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly cam = new THREE.PerspectiveCamera(24, 1, 0.05, 60)
  readonly orbit: OrbitControls
  /** the camera as a hand left it */
  readonly held: Held
  still = matchMedia('(prefers-reduced-motion: reduce)').matches
  /** a time of their own (slower, or stopped); none: the world's */
  clock: { at: number; take(real: number): number } | null = null
  /** after each pose, before the picture: whoever looks on follows a hand here. True: the picture was drawn there */
  drawn: ((dt: number) => boolean) | null = null
  /** after the picture: a mark over it (./pick.ts) */
  after: ((dt: number) => void) | null = null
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
    this.orbit.minPolarAngle = 0.05
    this.held = new Held(this.orbit, this.cam)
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
    // (while there are two, what one does alone waits)
    if (this.two) return
    const m = this.mover
    tell(m, v)
    m.go(v.speed as number, (v.turn as number) * 0.9)
    if (was.act !== v.act || was.rest !== v.rest || was.arms !== v.arms || was.left !== v.left || seed !== this.seed) {
      this.seed = seed
      m.rest(v.rest as Rest, this.seatOf(v))
      m.do(v.act === 'none' ? (['behind', 'hips', 'pockets'].find((a) => a === v.arms) ?? null) : (v.act as string), { left: (v.left as boolean) || undefined, again: true })
      this.carry(this.own)
    }
  }
  /** What they do now, again from its beginning, and on to this moment of it (seconds): nobody moves backwards. `at`: where in
   *  its round it begins (0 to 1), as the judge of the acts plays it; none: where this one would. */
  again(to = 0, at?: number) {
    this.mover = motion.make(this.how, this.seed)
    if (this.person) this.mover.meet(this.person)
    this.mover.rest(this.how.rest as Rest, this.seatOf(this.how))
    this.mover.heft = this.given.heft ?? 0
    if (at !== undefined && this.how.act !== 'none') this.mover.do(this.how.act as string, { left: false, at, again: true, long: this.given.long })
    this.hands?.drop()
    this.hands = null
    this.carry(this.own)
    this.alone()
    this.mover.ground = this.given.among ? 'leads' : 'stays'
    if (this.given.among && this.person) {
      this.mover.step(this.person, 0, 0)
      this.person.root.updateMatrixWorld(true)
      this.round = this.given.among(this.person, this.mover)
      this.scene.add(this.round.root)
    }
    for (let t = 0; this.person && t < to - 1e-6; t += 1 / 60) {
      this.piece?.tick()
      this.mover.step(this.person, t, Math.min(1 / 60, to - t))
      this.round?.step(Math.min(1 / 60, to - t))
    }
  }
  /** Nothing goes on round them any more, and they stand where they stood. */
  private alone() {
    if (!this.round) return
    this.round.drop()
    this.round = null
    this.person?.root.position.set(0, 0, 0)
    this.person?.root.rotation.set(0, 0, 0)
  }
  private seed = 1
  /** A seat stands behind whoever sits, the one chosen for what they do, as high as it is (who sits on a thing of the
   *  act's own, as one who milks, has it with what they hold: ../engine/hands.ts). */
  private seatOf(v: Values) {
    const act = ACTS.get(v.act as string)
    const sits = !act?.on && (v.rest === 'chair' || act?.rest === 'chair')
    const to = sits ? seatFor(act, ACTS.get('sit')!, this.refs) : null
    // (and what they stand before: the hands go to its edge, the eyes to its screen)
    if (this.piece) {
      this.scene.remove(this.piece.root)
      this.piece.drop()
    }
    this.piece = pieceBefore(act, this.mover, this.refs)
    if (this.piece) this.scene.add(this.piece.root)
    const is = to ? JSON.stringify(to.recipe) : ''
    if (is !== this.sat) {
      this.sat = is
      if (this.chair) {
        this.scene.remove(this.chair.root)
        discard(this.chair)
      }
      this.chair = to && build(to.thing)
      if (to && this.chair) {
        this.at = to.at
        this.chair.root.position.x = -to.at[0]
        this.scene.add(this.chair.root)
      }
    }
    return to ? to.at[1] : 0
  }
  /** what the seat is made from, and where on it one sits */
  private sat = ''
  private at: readonly [number, number, number] = [0, 0, 0]
  private refs: Refs = {}
  /** With what it is done, beside the things of its families: nothing in the hands (`bare`), how heavy it is for them and how
   *  long it takes them, and what goes on round them (`among`: made again each time the act begins again). */
  given: { bare?: boolean; heft?: number; long?: number; among?: (p: Person, m: Mover) => Among } = {}
  private round: Among | null = null
  private age = 0
  /** The things chosen for what they do (../../engines/motion/needs.ts), and how old they are: asked while an act goes on,
   *  the thing in the hand or under them is another one and the act does not begin again. */
  swap(refs: Refs, age = this.age, given: Stage['given'] = {}) {
    this.refs = refs
    this.age = age
    this.given = given
    if (!given.among) this.alone()
    this.mover.heft = given.heft ?? 0
    if (this.two) return
    this.mover.reseat(this.seatOf(this.how))
    this.carry(this.own)
  }
  /** What stands behind them, seen or not. */
  behind(on: boolean) {
    if (this.chair) this.chair.root.visible = on
    if (this.piece) this.piece.root.visible = on
  }
  /** `age`: theirs, who is there now (another one of the same age, when it is not said) */
  put(p: Person, age = this.ages[0]) {
    this.ages[0] = age
    const was = this.person
    const stood = was ? this.eyeY() : 0
    if (was) {
      this.scene.remove(was.root)
      was.mesh.geometry.dispose()
      was.mesh.skeleton.dispose()
    }
    this.person = p
    this.alive = new Alive(p.face)
    this.scene.add(p.root)
    this.begin()
    this.carry(this.own)
    if (!was) this.frame(false)
    else {
      // (another height: the eye stays on the same place of them)
      this.held.lift(this.eyeY() - stood)
    }
  }
  private swung = 0
  private own: Own | Recipe | null = null
  private hands: InHands | null = null
  /** What they have of their own from now on (null: nothing). What they do now may ask for another meanwhile. */
  carry(own: Own | Recipe | null) {
    this.own = own
    if (this.hands && this.hands.person !== this.person) {
      this.hands.drop()
      this.hands = null
    }
    if (!this.person) return
    this.hands ??= new InHands(this.person, this.mover)
    this.hands.ask(this.two ? null : (this.how.act as string), this.seed, own, { refs: this.refs, age: this.age, bare: this.given.bare })
  }

  /** what the two do, whoever else is there, and the one thing itself */
  doing: What | null = null
  private guest: { person: Person; mover: Mover; alive: Alive } | null = null
  private two: Together | null = null
  private wait = 0
  /** how old the two are: what is for the grown stops when one of them is not */
  private readonly ages: [number | undefined, number | undefined] = [undefined, undefined]
  private gift: { built: Built; mid: THREE.Vector3; half: number } | null = null
  /** Someone else comes, and the two do one thing, over and over. */
  with(guest: Person, how: Values, what: What, gift = 'bread', seed = 1) {
    if (this.guest?.person !== guest) {
      this.leave()
      this.guest = { person: guest, mover: motion.make(how, seed), alive: new Alive(guest.face) }
      this.scene.add(guest.root)
    }
    this.ages[1] = how.age as number
    if (!mayTouch(what, this.ages)) return this.leave()
    this.doing = what
    this.seatOf(HOW)
    this.mover.rest('stand', 0)
    this.drop()
    if (what === 'give') {
      const built = build(toolOf(gift, seed))
      const box = new THREE.Box3().setFromObject(built.root)
      this.gift = { built, mid: box.getCenter(new THREE.Vector3()), half: (box.max.x - box.min.x) / 2 }
      this.scene.add(built.root)
    }
    this.begin()
    this.carry(this.own)
    this.frame(this.near)
  }
  private begin() {
    const { person, guest, doing } = this
    if (!person || !guest || !doing) return
    if (!mayTouch(doing, this.ages)) return this.leave()
    this.wait = 0
    this.two = pair({ mover: this.mover, person }, guest, doing, { x: 0, z: 0, yaw: Math.PI / 2 }, this.gift?.half, { ages: this.ages })
    // (hand in hand they come towards us)
    if (doing === 'walk') {
      this.two = pair({ mover: this.mover, person }, guest, doing, { x: -0.3, z: 0, yaw: 0 })
      this.mover.go(1)
    } else this.mover.go(0)
  }
  /** Where one of the two is: before the camera, though they walk on and on. */
  private stands(p: Person, m: Mover) {
    const { x, z } = this.mover.place
    const walks = this.doing === 'walk'
    p.root.position.set(m.place.x - (walks ? x + 0.3 : 0), 0, m.place.z - (walks ? z : 0))
    p.root.rotation.y = m.place.yaw
  }
  /** What is given is where the hands have it. */
  private present() {
    if (!this.gift || !this.two || this.two.done) return
    const [x, y, z] = this.two.meet
    this.gift.built.root.position.set(x, y, z).sub(this.gift.mid)
  }
  private drop() {
    if (!this.gift) return
    this.scene.remove(this.gift.built.root)
    discard(this.gift.built)
    this.gift = null
  }
  /** The other one goes, and the first is alone again. */
  leave() {
    this.drop()
    if (!this.guest) return
    const { person } = this.guest
    this.scene.remove(person.root)
    person.mesh.geometry.dispose()
    person.mesh.skeleton.dispose()
    this.guest = null
    this.doing = null
    this.two = null
    this.mover.join(null)
    this.mover.meets[0] = this.mover.meets[1] = null
    this.mover.look(null)
    this.mover.put(0, 0, 0)
    this.person?.root.position.set(0, 0, 0)
    this.person?.root.rotation.set(0, 0, 0)
    this.move(this.how, -1)
    this.frame(this.near)
  }
  /** how high what is looked at stands on whoever is here: a part of the face, or what each framing looks at */
  private eyeY() {
    const { joints, head, tall } = this.person!.info
    return this.close ? (joints.head[1] + CLOSE[this.close].y * head) * tall : this.lookY()
  }
  private lookY() {
    const p = this.person!
    return (this.near ? p.info.joints.head[1] + 0.055 : 0.84) * p.info.tall
  }
  /** points at the picture's top that something lies over: the person stands under them */
  under = 0
  /** and at its bottom */
  below = 0
  /** `low`: how much lower than by itself (metres). Where a hand put the camera stays (./held.ts); asked to come near or to
   *  go back, only its side does. */
  frame(near: boolean, low = 0, keeps: Keeps = near === this.near ? 'all' : 'side') {
    this.near = near
    this.close = null
    if (!this.person) return
    const w = this.canvas.clientWidth / this.canvas.clientHeight
    const tall = this.person.info.tall
    const [high, wide] = near ? [0.47 * (0.4 + 0.6 * tall), 0.42] : [2.34 * Math.max(tall, 0.8, this.guest?.person.info.tall ?? 0), this.guest ? 1.75 : 1.2]
    const t = Math.tan((this.cam.fov * Math.PI) / 360)
    const over = Math.min(0.4, this.under / this.canvas.clientHeight || 0)
    const foot = Math.min(0.4, this.below / this.canvas.clientHeight || 0)
    const far = Math.max(high / 2 / t / (1 - over - foot), wide / 2 / t / w)
    const y = this.lookY() + (over - foot) * far * t - low
    const side = near ? 0.2 : 0.28
    this.orbit.minDistance = 0.4
    this.orbit.maxDistance = Math.max(far * 1.6, 6)
    this.held.frame(() => {
      this.orbit.target.set(0, y, 0)
      this.cam.position.set(Math.sin(side) * far, y + far * 0.04, Math.cos(side) * far)
    }, keeps)
  }
  /** One part of the face from near, until another is asked for or the picture is framed again. It looks there once, and then
   *  the camera is the hand's: whatever is set meanwhile leaves it where it is. */
  closeUp(at: Close) {
    if (at === this.close || !this.person) return
    const { x, y, side, high } = CLOSE[at]
    const { bones, info } = this.person
    this.person.root.updateWorldMatrix(true, true)
    const [lx, ly, lz] = this.mover.figure.lips
    const mid = bones.head.localToWorld(new THREE.Vector3(lx + x * info.head, ly + (y - MOUTH.y) * info.head, lz - 0.02))
    const [w, h] = [this.canvas.clientWidth, this.canvas.clientHeight]
    const t = Math.tan((this.cam.fov * Math.PI) / 360)
    const [over, foot] = [this.under, this.below].map((v) => Math.min(0.4, v / h || 0))
    const size = high * info.head * info.tall
    const far = Math.max(size / 2 / t / (1 - over - foot), (size * 1.1) / 2 / t / (w / h))
    // (a hand that turned to the back of the head looks at no mouth from there)
    const before = this.cam.position.z - this.orbit.target.z > 0.35 * this.cam.position.distanceTo(this.orbit.target)
    this.near = true
    this.close = at
    this.orbit.minDistance = 0.1
    this.held.frame(
      () => {
        this.orbit.target.set(mid.x, mid.y + (over - foot) * far * t, mid.z)
        this.cam.position.set(mid.x + Math.sin(side) * far, this.orbit.target.y + far * 0.05, mid.z + Math.cos(side) * far)
      },
      before && at !== 'ears' ? 'side' : 'none',
    )
  }
  /** The camera on one place (for the parts' pictures): from which side, at what height, how much of it. */
  look(side: number, y: number, high: number, x = 0, keeps: Keeps = 'none') {
    const far = high / 2 / Math.tan((this.cam.fov * Math.PI) / 360)
    this.orbit.minDistance = 0.1
    this.held.frame(() => {
      this.orbit.target.set(x, y, 0)
      this.cam.position.set(x + Math.sin(side) * far, y + far * 0.08, Math.cos(side) * far)
    }, keeps)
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
    let dt = 0
    if (this.person) {
      const p = this.person
      const gone = Math.max(0, now - this.swung)
      const real = Math.min(0.1, gone)
      this.swung = now
      // (with a clock of their own a hand moves them, also where the device asks for less motion)
      const still = this.still && !this.clock
      dt = this.clock ? this.clock.take(real) : still ? 0 : real
      if (this.clock) now = this.clock.at
      this.mover.ground = this.round ? 'leads' : 'stays'
      if (this.two && this.guest) {
        this.guest.mover.ground = 'stays'
        this.two.step(still ? 0.6 : now, dt)
        // (what is done once is done again after a breath)
        if (this.two.done && (this.wait += dt) > 1.4) this.begin()
        this.stands(p, this.mover)
        this.stands(this.guest.person, this.guest.mover)
        this.present()
        this.guest.person.root.updateWorldMatrix(true, true)
        if (!still) this.guest.person.sway.step(this.guest.person.mesh.skeleton, this.clock ? dt : gone)
        const g = this.guest.mover.act
        this.guest.alive.step(now, this.mood === 'calm' ? (MOODS[g?.mood ?? 'happy'] ?? FACES[g?.mood ?? ''] ?? MOODS.happy) : MOODS[this.mood], false)
      } else {
        this.piece?.tick()
        this.mover.step(p, still ? 0.6 : now, dt)
        this.round?.step(dt)
      }
      if (this.chair) this.chair.root.position.z = -this.mover.sitBack() - this.at[2]
      p.root.updateWorldMatrix(true, true)
      this.hands?.step(still ? 0 : dt)
      const act = this.mover.act
      // (what hangs is told how long it truly was)
      if (!still) p.sway.step(p.mesh.skeleton, this.clock ? dt : gone)
      const mood = this.show ?? (this.mood === 'calm' ? (MOODS[act?.mood ?? 'calm'] ?? FACES[act?.mood ?? ''] ?? MOODS.calm) : MOODS[this.mood])
      if (still) p.face.set(mood)
      else this.alive?.step(now, mood, !!act?.talks)
    }
    this.orbit.update()
    if (!this.drawn?.(dt)) this.r.render(this.scene, this.cam)
    this.after?.(dt)
  }
  /** The same picture once more, over something else that was drawn on the canvas meanwhile. */
  redraw() {
    const { shadowMap } = this.r
    shadowMap.autoUpdate = false
    if (!this.drawn?.(0)) this.r.render(this.scene, this.cam)
    shadowMap.autoUpdate = true
  }
}
