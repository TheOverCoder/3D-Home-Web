import * as THREE from 'three'
import { assemble, type Person, type Store } from '../../people/engine/assemble'
import { InHands } from '../../people/engine/hands'
import { person, WISHES, type Wish } from '../../people/engine/people'
import { BODIES } from '../../physics/doll'
import { PHYS } from '../../physics/matters'
import type { Bench } from '../../physics/scenes/bench'
import type { Body as Who, Part, People, PeopleScene } from '../../physics/scenes/body'
import type { Place } from '../../physics/scenes/place'
import type { Run, Scene } from '../../physics/scenes/shape'
import { without, type LawId } from '../../physics/switch'
import type { Body } from '../../physics/world'
import { box, cuboid } from '../../../src/models/boxes'
import { ellipsoid, lathe, Shape, type V3 } from '../../../src/lib/sculpt'
import type { Matter } from '../../../src/lib/sculpt/matter'
import { dice } from '../base/dice'
import { usual } from '../base/rows'
import { build, discard, type Built, type Thing } from '../base/thing'
import motion from '../motion/engine'
import { toolOf } from '../tools/engine'

// One showing of a scene of physics, drawn: what the scene moves (lab/physics/scenes) is given a look here, and nothing in the
// look changes what happens. Two of them run side by side, each with its own laws switched off.

export type AnyScene = Scene<Run> | PeopleScene
export const castOf = (s: AnyScene): readonly Part[] => ('cast' in s ? s.cast : s.id === 'person' ? [STANDS] : [])
/** whom the cup falls on */
const STANDS: Part = { body: 'slim', says: 'plain', how: {} }

const C = (id: string, ...colors: string[]) => (colors.length ? { id, colors } : { id })
/** how each of a cast is dressed, by what the scene says of them */
const DRESS: Record<string, Wish['parts']> = {
  skirt: { hair: C('bob'), top: C('tee-in', '#f4ecdc', '#c8473f', '#f4ecdc'), bottom: C('skirt-knee', '#3f6f8f', '#3f6f8f', '#2c5068'), shoes: C('flats', '#5a3a40', '#2a1c1e') },
  hair: { hair: C('long'), top: C('tee-in', '#c8473f', '#f4ecdc', '#c8473f'), bottom: C('jeans', '#2f3f5c', '#b98a4a', '#5a3820'), shoes: C('trainers', '#3a4a5a', '#f3efe6', '#f3efe6') },
  plain: { hair: C('bob'), top: C('tee-in', '#f4ecdc', '#3f6f8f', '#f4ecdc'), bottom: C('jeans', '#2f3f5c', '#b98a4a', '#5a3820'), shoes: C('trainers', '#3a4a5a', '#f3efe6', '#f3efe6') },
}
/** Someone for a part of a scene: the build that it was measured on, dressed. */
export function dressed(store: Store, p: Part): Promise<Person> {
  const like = p.body === 'child' ? WISHES.girl : WISHES.dancer
  const wish: Wish = {
    ...like,
    moves: undefined,
    touches: undefined,
    figure: { ...like.figure, ...BODIES[p.body] },
    parts: { ...DRESS[p.says], ...(p.body === 'child' && { hair: C('bob') }) },
  } as Wish
  return assemble(store, person(`law ${p.body} ${p.says}`, wish))
}

const COLOUR: Record<string, V3> = {
  stone: [0.2, 0.2, 0.19],
  iron: [0.1, 0.12, 0.15],
  wood: [0.3, 0.15, 0.06],
  plate: [0.5, 0.2, 0.1],
  cushion: [0.35, 0.05, 0.05],
  cotton: [0.5, 0.36, 0.2],
  skin: [0.6, 0.4, 0.3],
  paper: [0.93, 0.93, 0.9],
}
const one = (shape: Shape, is: Matter): Thing => ({ parts: { all: { shape, is } }, size: [1, 1, 1] })
/** what the tools' engine makes; the rest is made here, as big as the scene says */
const TOOLS = ['spoon', 'sack', 'ball']
/** how deep a plain thing goes into the picture (metres): the scene itself is flat */
const deepOf = (b: Body) => (b.held ? 0.24 : Math.min(b.w, 0.2))
function looked(b: Body, as: string | undefined): Thing {
  const is = PHYS[b.is].like
  if (as === 'spike')
    return one(
      // prettier-ignore
      lathe([[0, -b.h], [b.w * 0.5, -b.h * 0.2], [b.w, b.h * 0.2], [b.w, b.h], [0, b.h]]).fill(COLOUR.iron),
      is,
    )
  if (as === 'feather') {
    const s = new Shape()
    s.add(cuboid(box(-b.w, b.w, -0.001, 0.001, -0.012, 0.012), { color: COLOUR.paper }))
    return one(s, is)
  }
  if (as === 'jug') {
    const [w, h] = [b.w, b.h]
    // prettier-ignore
    const wall: [number, number][] = [[0, -h], [w * 0.62, -h], [w * 0.95, -h * 0.35], [w, 0], [w * 0.8, h * 0.45], [w * 0.5, h * 0.7], [w * 0.62, h], [w * 0.5, h * 0.98], [w * 0.4, h * 0.7], [0, h * 0.5]]
    return one(lathe(wall, { seg: 20 }).fill(COLOUR.plate), is)
  }
  if (as && TOOLS.includes(as)) return toolOf(as, 3)
  if (b.round) return one(ellipsoid(b.w, b.h, b.w, 16, 10).fill(COLOUR[b.is]), is)
  const [w, h, d] = [b.w, b.h, deepOf(b)]
  return one(cuboid(box(-w, w, -h, h, -d, d), { color: COLOUR[b.is] }), is)
}
/** What is left of a thing that broke: pieces that fly a little and lie where they came to. */
class Bits {
  readonly root = new THREE.Group()
  private t = 0
  private readonly all: { m: THREE.Object3D; v: THREE.Vector3; spin: number }[] = []
  private readonly built: Built
  constructor(
    b: Body,
    private readonly floor: number,
  ) {
    const r = dice(4).of(b.id)
    const s = Math.min(b.w, b.h, 0.06)
    const d = Math.min(deepOf(b), 0.1)
    this.built = build(one(cuboid(box(-s * 0.5, s * 0.5, -s * 0.12, s * 0.12, -Math.min(d, s) * 0.5, Math.min(d, s) * 0.5), { color: COLOUR[b.is] }), PHYS[b.is].like))
    const n = Math.min(16, Math.max(8, Math.round((b.w * b.h) / (s * s))))
    for (let k = 0; k < n; k++) {
      const m = this.built.root.clone()
      m.position.set(b.x + r.in(-b.w, b.w) * 0.8, Math.max(floor + 0.01, b.y + r.in(-b.h, b.h) * 0.6), r.in(-d, d) * 0.6)
      m.rotation.set(r.in(-0.4, 0.4), r.in(0, 6), r.in(-0.4, 0.4))
      m.scale.setScalar(r.in(0.6, 1.4))
      this.all.push({ m, v: new THREE.Vector3(r.in(-0.5, 0.5), r.in(0.2, 0.9), r.in(-0.4, 0.4)), spin: r.in(-6, 6) })
      this.root.add(m)
    }
  }
  step(dt: number) {
    this.t += dt
    for (const { m, v, spin } of this.all) {
      if (v.lengthSq() === 0) continue
      v.y -= 9.81 * dt
      m.position.addScaledVector(v, dt)
      m.rotation.x += spin * dt
      if (m.position.y > this.floor + 0.006 || v.y > 0) continue
      m.position.y = this.floor + 0.006
      m.rotation.x = m.rotation.z = 0
      v.set(0, 0, 0)
    }
  }
  drop() {
    discard(this.built)
  }
}

export class Showing {
  readonly root = new THREE.Group()
  run!: Run
  /** how far it has gone */
  t = 0
  private after: (dt: number) => void = () => {}
  private drops: (() => void)[] = []
  constructor(
    readonly scene: AnyScene,
    readonly off: ReadonlySet<LawId>,
    /** whom it happens to */
    readonly cast: readonly Person[],
  ) {
    without(off, () => this.begin())
  }
  /** how wet all is now: told to the materials before this one is drawn */
  get wet() {
    return 'wet' in this.run ? ((this.run as Place).wet?.() ?? 0) : 0
  }
  step(dt: number) {
    this.t += dt
    without(this.off, () => {
      this.run.step(dt)
      this.after(dt)
    })
  }
  private begin() {
    const { scene } = this
    if ('cast' in scene) return this.played(scene)
    this.run = scene.make()
    if ('world' in this.run) this.bench(this.run as Bench)
    else this.root.add((this.run as Place).root)
  }
  /** Plain things: each its look, moved as the world moves it. */
  private bench({ world, looks }: Bench) {
    const bits = new Map<Body, Bits>()
    const shown = world.bodies.flatMap((b) => {
      if (looks[b.id] === '') return []
      if (looks[b.id] === 'person') {
        const p = this.cast[0]
        const mover = motion.make({ ...usual(motion.rows), act: 'none', rest: 'stand', speed: 0 }, 3)
        mover.meet(p)
        mover.step(p, 0, 0)
        p.root.position.set(-0.07 * p.info.tall, 0, 0)
        this.root.add(p.root)
        return []
      }
      const built = build(looked(b, looks[b.id]))
      this.drops.push(() => discard(built))
      const at = new THREE.Group()
      // (a tool is made round its handle, and for a hand: here it is as big as the scene says, round its middle)
      const all = new THREE.Box3().setFromObject(built.root)
      const size = all.getSize(new THREE.Vector3())
      const k = TOOLS.includes(looks[b.id]) ? Math.min((2 * b.h) / size.y, (2.6 * b.w) / Math.max(size.x, size.z)) : 1
      built.root.scale.setScalar(k)
      const mid = all.getCenter(new THREE.Vector3()).multiplyScalar(k)
      built.root.position.set(-mid.x, -b.h - all.min.y * k, -mid.z)
      at.add(built.root)
      this.root.add(at)
      return [{ b, at }]
    })
    const floorOf = (b: Body) => Math.max(-0.3, ...world.bodies.filter((q) => q.held && q !== b && Math.abs(q.x - b.x) < q.w && q.y + q.h <= b.y + b.h).map((q) => q.y + q.h))
    this.after = (dt) => {
      for (const { b, at } of shown) {
        at.position.set(b.x, b.y, 0)
        at.visible = !b.broken
        if (!b.broken) continue
        let q = bits.get(b)
        if (!q) {
          bits.set(b, (q = new Bits(b, floorOf(b))))
          this.root.add(q.root)
          this.drops.push(() => q!.drop())
        }
        q.step(dt)
      }
    }
    this.after(0)
  }
  /** People: the scene's own movement and cloth, on someone dressed. */
  private played(scene: PeopleScene) {
    const bodies = this.cast.map((p): Who => ({ who: p as unknown as Who['who'], root: p.root, skeleton: p.mesh.skeleton, sway: p.sway }))
    const run: People = scene.make(bodies)
    this.run = run
    const hands = run.actors.map((a, k) => {
      const h = new InHands(this.cast[k], a.mover)
      if (a.part.how.act) h.ask(a.part.how.act, 3, null, { age: BODIES[a.part.body].age })
      this.drops.push(() => h.drop())
      return h
    })
    const stool = build(one(cuboid(box(-0.2, 0.2, -1, 0, -0.17, 0.17), { color: COLOUR.wood }), 'wood'))
    this.drops.push(() => discard(stool))
    for (const [k, p] of this.cast.entries()) {
      // (two who are shown together stand apart: nothing of theirs is measured across)
      const side = new THREE.Group()
      side.position.x = (k - (this.cast.length - 1) / 2) * 0.85
      side.add(p.root)
      this.root.add(side)
    }
    this.root.add(stool.root)
    const at = new THREE.Vector3()
    this.after = () => {
      for (const h of hands) h.step()
      const [a] = run.actors
      const { tall } = a.who.info
      stool.root.visible = a.part.how.rest === 'chair' || (scene.id === 'skirt' && this.t > 0.4)
      if (stool.root.visible) {
        ;(a.who.bones.thighL as unknown as THREE.Object3D).getWorldPosition(at)
        stool.root.position.set(a.root.position.x, at.y - 0.105 * tall, -a.mover.sitBack() - 0.02)
      }
      const [rod] = run.rods
      if (rod) {
        // (the hand is where the scene's hand is: its palm down, its fingers along the leg)
        const mid = [0, 1, 2].map((t) => (rod.a[t] + rod.b[t]) / 2 + rod.out[t]) as V3
        const s = mid[0] > a.root.position.x ? 0 : 1
        a.mover.meets[s] = { at: mid, w: Math.min(1, Math.max(0, (this.t - 1) / 0.3)), palm: [0, -1, 0], fi: 0.12, tip: 0.5 }
      }
    }
    this.after(0)
  }
  drop() {
    for (const f of this.drops) f()
    for (const p of this.cast) p.root.removeFromParent()
    this.root.removeFromParent()
  }
}
