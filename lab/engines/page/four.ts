import * as THREE from 'three'
import type { Keeps } from '../../people/creator/held'
import type { Stage } from '../../people/creator/stage'
import { Alive } from '../../people/engine/alive'
import type { Person } from '../../people/engine/assemble'
import { InHands } from '../../people/engine/hands'
import { MOODS } from '../../people/engine/recipe'
import type { Values } from '../base/rows'
import motion, { ACTS, FACES, type Mover, type Rest } from '../motion/engine'
import { seatFor, type Refs } from '../motion/needs'
import { pieceBefore, type Stood } from '../motion/stood'
import { build, discard, type Built } from '../base/thing'

// The picture itself: what the eye follows (all of them, a hand, the face), and four side by side, each in a quarter of the
// same canvas, all on one clock and seen from one side.

export type Near = 'all' | 'hand' | 'face'
/** What one of the four sits on (none: they do not sit), as the stage has it for the one alone. */
class Under {
  readonly root = new THREE.Group()
  private built: Built | null = null
  private at: readonly [number, number, number] = [0, 0, 0]
  /** what the act is done at (a sink, a screen), before them */
  private piece: Stood | null = null
  constructor(into: THREE.Object3D, how: Values, refs: Refs, mover: Mover) {
    into.add(this.root)
    const act = ACTS.get(how.act as string)
    this.piece = pieceBefore(act, mover, refs)
    if (this.piece) into.add(this.piece.root)
    if (act?.on || (how.rest !== 'chair' && act?.rest !== 'chair')) return
    const { thing, at } = seatFor(act, ACTS.get('sit')!, refs)
    this.at = at
    this.built = build(thing)
    this.root.add(this.built.root)
    this.root.position.x = -at[0]
  }
  /** (each has their own quarter of the picture, with what is theirs) */
  show(on: boolean) {
    this.root.visible = on
    if (this.piece) this.piece.root.visible = on
  }
  get high() {
    return this.at[1]
  }
  /** before each step of theirs: the door they open */
  tick() {
    this.piece?.tick()
  }
  step(m: Mover) {
    this.root.position.z = -m.sitBack() - this.at[2]
  }
  drop() {
    this.root.removeFromParent()
    if (this.built) discard(this.built)
    this.piece?.root.removeFromParent()
    this.piece?.drop()
  }
}
/** one of the four */
export type One = { person: Person; how: Values; seed: number; age: number; refs: Refs; said: string }
type Stand = One & { mover: Mover; hands: InHands; under: Under; alive: Alive }

const HEAD_UP = 0.055
/** Under the four, a strip for the buttons (pixels, as `#fourth` in index.html has it). */
const STRIP = 66
/** Where the eye goes on somebody (the world's place), after their pose. */
function placeOf(p: Person, m: Mover, near: Near): THREE.Vector3 {
  const v = new THREE.Vector3()
  if (near === 'face') return p.bones.head.getWorldPosition(v).add(new THREE.Vector3(0, HEAD_UP * p.info.tall, 0))
  // (both hands on one thing: between them)
  const both = ACTS.get(m.act?.id ?? '')?.holds?.[0]?.hand === 'both'
  p.bones[both ? 'fingersL' : (`fingers${m.holdsIn}` as const)].getWorldPosition(v)
  return both ? v.lerp(p.bones.fingersR.getWorldPosition(new THREE.Vector3()), 0.5) : v
}
export class Eye {
  near: Near = 'all'
  four: Stand[] = []
  private size = ''
  constructor(readonly stage: Stage) {}
  go(near: Near, keeps: Keeps = near === this.near ? 'all' : 'side') {
    this.near = near
    const { stage } = this
    if (near !== 'hand') {
      // (the buttons lie under the feet: a little room for them)
      return stage.frame(near === 'face', near === 'all' && !this.four.length ? 0.1 : 0, keeps)
    }
    stage.near = true
    if (stage.person) stage.look(0.55, 1, 0.5, 0, keeps)
  }
  /** Four of them in the place of the one (none: the one again). */
  put(list: One[]) {
    const { scene } = this.stage
    for (const { person, hands, under } of this.four) {
      hands.drop()
      under.drop()
      scene.remove(person.root)
      person.mesh.geometry.dispose()
      person.mesh.skeleton.dispose()
    }
    this.four = list.map((o) => {
      scene.add(o.person.root)
      return { ...o, ...this.begin(o), alive: new Alive(o.person.face) }
    })
    this.go('all')
    this.show()
  }
  /** Everyone from the act's beginning, and on to this moment of it. */
  again(to = 0) {
    for (const o of this.four) {
      o.hands.drop()
      o.under.drop()
      Object.assign(o, this.begin(o))
      for (let t = 0; t < to - 1e-6; t += 1 / 60) {
        o.under.tick()
        o.mover.step(o.person, t, Math.min(1 / 60, to - t))
      }
    }
  }
  private begin({ person, how, seed, age, refs }: One) {
    const mover = motion.make(how, seed)
    mover.meet(person)
    mover.ground = 'stays'
    const under = new Under(this.stage.scene, how, refs, mover)
    mover.rest(how.rest as Rest, under.high)
    const hands = new InHands(person, mover)
    hands.ask(how.act as string, seed, null, { refs, age })
    return { mover, hands, under }
  }
  private show() {
    // (the one steps aside, with what stands behind them)
    const on = !!this.four.length
    if (this.stage.person) this.stage.person.root.visible = !on
    this.stage.behind(!on)
  }
  /** After the one's own pose. True: the four were drawn. */
  step(dt: number): boolean {
    const { stage, near, four } = this
    const { r, cam, orbit, person } = stage
    const size = `${r.domElement.width} ${r.domElement.height}`
    if (size !== this.size) {
      this.size = size
      this.go(near)
    }
    if (!four.length) {
      if (person && near !== 'all') this.follow(placeOf(person, stage.mover, near))
      return false
    }
    this.show()
    const at = stage.clock?.at ?? 0
    for (const o of four) {
      const { person: p, mover } = o
      o.under.tick()
      mover.step(p, at, dt)
      p.root.updateWorldMatrix(true, true)
      o.under.step(mover)
      o.hands.step(dt)
      p.sway.step(p.mesh.skeleton, dt)
      const mood = mover.act?.mood ?? 'calm'
      o.alive.step(at, MOODS[mood] ?? FACES[mood] ?? MOODS.calm, !!mover.act?.talks)
    }
    const [w, h] = [r.domElement.clientWidth / 2, (r.domElement.clientHeight - STRIP) / 2]
    const from = cam.position.clone().sub(orbit.target)
    const was = cam.position.clone()
    const { aspect } = cam
    cam.aspect = w / h
    cam.updateProjectionMatrix()
    r.clear()
    r.setScissorTest(true)
    for (const [k, o] of four.entries()) {
      for (const q of four) {
        q.person.root.visible = q === o
        q.under.show(q === o)
      }
      const to = near === 'all' ? orbit.target : placeOf(o.person, o.mover, near)
      cam.position.copy(to).add(from)
      // (right to left, as it is read; a canvas counts from below)
      const [x, y] = [k % 2 ? 0 : w, STRIP + (k < 2 ? h : 0)]
      r.setViewport(x, y, w, h)
      r.setScissor(x, y, w, h)
      r.render(stage.scene, cam)
    }
    r.setScissorTest(false)
    r.setViewport(0, 0, w * 2, r.domElement.clientHeight)
    cam.aspect = aspect
    cam.updateProjectionMatrix()
    cam.position.copy(was)
    return true
  }
  /** The eye goes after what moves, a little behind it, and keeps its own side and distance. */
  private follow(to: THREE.Vector3) {
    const { cam, orbit } = this.stage
    const by = to.sub(orbit.target)
    if (by.length() < 0.3) by.multiplyScalar(0.2)
    cam.position.add(by)
    orbit.target.add(by)
    cam.updateMatrixWorld()
  }
}
