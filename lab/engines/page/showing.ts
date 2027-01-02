import * as THREE from 'three'
import { assemble, type Person, type Store } from '../../people/engine/assemble'
import { person, WISHES, type Wish } from '../../people/engine/people'
import { BODIES } from '../../physics/doll'
import { PHYS } from '../../physics/matters'
import type { Bench } from '../../physics/scenes/bench'
import type { Body as Who, Part, People, PeopleScene } from '../../physics/scenes/body'
import type { Place } from '../../physics/scenes/place'
import type { Run, Scene } from '../../physics/scenes/shape'
import { under, type Much } from '../../physics/switch'
import type { Body, World } from '../../physics/world'
import { box, cuboid } from '../../../src/models/boxes'
import { ellipsoid, lathe, Shape, type V3 } from '../../../src/lib/sculpt'
import type { Matter } from '../../../src/lib/sculpt/matter'
import { build, discard, type Built, type Thing } from '../base/thing'
import { toolOf } from '../tools/engine'

// One showing of a scene of physics, drawn: what the scene moves (lab/physics/scenes) is given a look here, and nothing in the
// look changes what happens. Two of them run side by side, each with its own laws switched off.

export type AnyScene = Scene<Run> | PeopleScene
export const castOf = (s: AnyScene): readonly Part[] => ('cast' in s ? s.cast : [])

const C = (id: string, ...colors: string[]) => (colors.length ? { id, colors } : { id })
/** how each of a cast is dressed, by what the scene says of them */
const DRESS: Record<string, Wish['parts']> = {
  knit: { hair: C('bob'), top: C('tee-in', '#f4ecdc', '#3f6f8f', '#f4ecdc'), bottom: C('shorts', '#5b4a6e', '#8d7fa3', '#f3efe6'), shoes: C('trainers', '#3a4a5a', '#f3efe6', '#f3efe6') },
  plain: { hair: C('bob'), top: C('tee-in', '#f4ecdc', '#3f6f8f', '#f4ecdc'), bottom: C('jeans', '#2f3f5c', '#b98a4a', '#5a3820'), shoes: C('trainers', '#3a4a5a', '#f3efe6', '#f3efe6') },
}
/** `skirt-long`, `hair-bob`: that very part of the wardrobe, and the rest plain */
function dressOf(says: string): Wish['parts'] {
  const [id, kind] = says.split(' ')
  if (says.startsWith('skirt')) return { ...DRESS.plain, bottom: { ...C(id, '#3f6f8f', '#3f6f8f', '#2c5068'), ...(kind && { kind }) }, shoes: C('flats', '#5a3a40', '#2a1c1e') }
  if (says.startsWith('hair')) return { ...DRESS.plain, hair: C(says.slice(5)), top: C('tee-in', '#c8473f', '#f4ecdc', '#c8473f') }
  return DRESS[says]
}
/** Someone for a part of a scene: the build that it was measured on, dressed. */
export function dressed(store: Store, p: Part): Promise<Person> {
  const like = p.body === 'child' ? WISHES.girl : WISHES.dancer
  const wish: Wish = {
    ...like,
    moves: undefined,
    touches: undefined,
    figure: { ...like.figure, ...BODIES[p.body] },
    parts: { ...dressOf(p.says), ...(p.body === 'child' && { hair: C('bob') }) },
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
  rubber: [0.55, 0.06, 0.05],
  ice: [0.62, 0.78, 0.86],
  glass: [0.05, 0.16, 0.07],
}
const one = (shape: Shape, is: Matter): Thing => ({ parts: { all: { shape, is } }, size: [1, 1, 1] })
/** what the tools' engine makes; the rest is made here, as big as the scene says */
const TOOLS = ['spoon', 'sack', 'ball']
function looked(b: Body, as: string | undefined): Thing {
  const is = PHYS[b.is].like
  const { x: w, y: h, z: d } = b.size
  const color = COLOUR[b.is]
  if (as === 'spike')
    return one(
      // prettier-ignore
      lathe([[0, -h], [w * 0.5, -h * 0.2], [w, h * 0.2], [w, h], [0, h]]).fill(COLOUR.iron),
      is,
    )
  if (as === 'jug') {
    // prettier-ignore
    const wall: [number, number][] = [[0, -h], [w * 0.62, -h], [w * 0.95, -h * 0.35], [w, 0], [w * 0.8, h * 0.45], [w * 0.5, h * 0.7], [w * 0.62, h], [w * 0.5, h * 0.98], [w * 0.4, h * 0.7], [0, h * 0.5]]
    return one(lathe(wall, { seg: 20 }).fill(COLOUR.plate), is)
  }
  if (as === 'bottle') {
    // prettier-ignore
    const wall: [number, number][] = [[0, -h], [w * 0.94, -h], [w, -h * 0.9], [w, h * 0.35], [w * 0.4, h * 0.65], [w * 0.36, h * 0.94], [w * 0.46, h * 0.95], [w * 0.46, h], [0, h]]
    return one(lathe(wall, { seg: 18 }).fill(COLOUR.glass), is)
  }
  if (as === 'crate') {
    // (a box of boards: a frame round each of its sides, and the sides a little in)
    const s = new Shape()
    const [e, i] = [Math.min(w, h, d) * 0.22, Math.min(w, h, d) * 0.06]
    s.add(cuboid(box(-w + i, w - i, -h + i, h - i, -d + i, d - i), { color: [color[0] * 0.75, color[1] * 0.75, color[2] * 0.75] }))
    for (const a of [-1, 1])
      for (const c of [-1, 1]) {
        const at = (m: number, side: number) => (side < 0 ? [-m, -m + e] : [m - e, m]) as [number, number]
        s.add(cuboid(box(...at(w, a), -h, h, ...at(d, c)), { color }))
        s.add(cuboid(box(-w, w, ...at(h, a), ...at(d, c)), { color }))
        s.add(cuboid(box(...at(w, a), ...at(h, c), -d, d), { color }))
      }
    return one(s, is)
  }
  if (as && TOOLS.includes(as)) return toolOf(as, 3)
  if (b.form === 'ball') return one(ellipsoid(w, h, d, 18, 12).fill(color), is)
  if (b.form === 'drum') return one(lathe([[0, -h], [w, -h], [w, h], [0, h]], { seg: 20 }).fill(color), is) // prettier-ignore
  return one(cuboid(box(-w, w, -h, h, -d, d), { color }), is)
}
/** What is in a world, drawn: each thing its look, where the world has it; the pieces of what broke come as they are made. */
class Drawn {
  readonly root = new THREE.Group()
  private readonly shown = new Map<Body, THREE.Object3D | null>()
  private readonly built: Built[] = []
  constructor(
    private readonly world: World,
    private readonly looks: Record<string, string>,
  ) {
    this.ropes = this.tied()
    this.step()
  }
  step() {
    for (const b of this.world.bodies) {
      let o = this.shown.get(b)
      if (o === undefined) this.shown.set(b, (o = this.looks[b.id] === '' ? null : this.make(b)))
      if (!o) continue
      o.position.copy(b.at)
      o.quaternion.copy(b.q)
      o.visible = !b.broken
    }
    for (const r of this.ropes) r()
  }
  private make(b: Body) {
    const as = this.looks[b.id]
    const built = build(looked(b, as))
    this.built.push(built)
    const o = new THREE.Group()
    if (TOOLS.includes(as)) {
      // (a tool is made round its handle, and for a hand: here it is as big as the scene says, round its middle)
      // (and as it lies there: what the scene made long and low lies on its side)
      if (b.size.x > b.size.y) built.root.rotation.z = -Math.PI / 2
      const all = new THREE.Box3().setFromObject(built.root)
      const size = all.getSize(new THREE.Vector3())
      const k = Math.min((2 * b.size.y) / size.y, (2.6 * b.size.x) / Math.max(size.x, size.z))
      built.root.scale.setScalar(k)
      const mid = all.getCenter(new THREE.Vector3()).multiplyScalar(k)
      built.root.position.set(-mid.x, -b.size.y - all.min.y * k, -mid.z)
    }
    o.add(built.root)
    this.root.add(o)
    return o
  }
  /** the ropes */
  private readonly ropes: (() => void)[]
  private tied() {
    return this.world.ties
      .filter((r) => r.long > 0)
      .map((r) => {
        // prettier-ignore
        const rope = build(one(lathe([[0, -0.5], [0.005, -0.5], [0.005, 0.5], [0, 0.5]], { seg: 6 }).fill(COLOUR.cotton), 'cloth')) // prettier-ignore
        this.built.push(rope)
        this.root.add(rope.root)
        const [b, c] = [this.world.of(r.id), r.to ? this.world.of(r.to) : null]
        const [p, q] = [new THREE.Vector3(), new THREE.Vector3()]
        return () => {
          p.set(...r.on)
            .applyQuaternion(b.q)
            .add(b.at)
          q.set(...r.from)
          if (c) q.applyQuaternion(c.q).add(c.at)
          rope.root.position.copy(p).add(q).multiplyScalar(0.5)
          q.sub(p)
          rope.root.scale.set(1, q.length(), 1)
          rope.root.quaternion.setFromUnitVectors(UP, q.normalize())
        }
      })
  }
  drop() {
    for (const b of this.built) discard(b)
    this.root.removeFromParent()
  }
}
const UP = new THREE.Vector3(0, 1, 0)

export class Showing {
  readonly root = new THREE.Group()
  run!: Run
  /** how far it has gone */
  t = 0
  private after: (dt: number) => void = () => {}
  private drops: (() => void)[] = []
  constructor(
    readonly scene: AnyScene,
    /** how much there is of each law here */
    readonly laws: Much,
    /** whom it happens to */
    readonly cast: readonly Person[],
  ) {
    under(laws, () => this.begin())
  }
  /** how wet all is now: told to the materials before this one is drawn */
  get wet() {
    return 'wet' in this.run ? ((this.run as Place).wet?.() ?? 0) : 0
  }
  step(dt: number) {
    this.t += dt
    under(this.laws, () => {
      this.run.step(dt)
      this.after(dt)
    })
  }
  private begin() {
    const { scene } = this
    if ('cast' in scene) return this.played(scene)
    this.run = scene.make()
    if ('world' in this.run) {
      const drawn = this.bench(this.run as Bench)
      this.after = () => drawn.step()
    } else this.root.add((this.run as Place).root)
  }
  /** Plain things: each its look, moved as the world moves it. */
  private bench({ world, looks }: { world: World; looks: Record<string, string> }) {
    const drawn = new Drawn(world, looks)
    this.root.add(drawn.root)
    this.drops.push(() => drawn.drop())
    if (world.water) {
      const { high, from, to } = world.water
      const g = new THREE.BoxGeometry(to - from, high + 0.7, 0.6)
      const m = new THREE.MeshBasicMaterial({ color: 0x3f8fb0, transparent: true, opacity: 0.35, depthWrite: false })
      const w = new THREE.Mesh(g, m)
      w.position.set((from + to) / 2, (high - 0.7) / 2, 0)
      this.root.add(w)
      this.drops.push(() => (g.dispose(), m.dispose()))
    }
    return drawn
  }
  /** People: the scene's own movement and cloth, on someone dressed. */
  private played(scene: PeopleScene) {
    const bodies = this.cast.map((p): Who => ({ who: p as unknown as Who['who'], root: p.root, skeleton: p.mesh.skeleton, sway: p.sway, mesh: p.mesh }))
    const run: People = scene.make(bodies)
    this.run = run
    if (run.drop) this.drops.push(run.drop)
    for (const a of run.actors)
      if (a.carries)
        this.drops.push(() => {
          a.carries!.drop()
          discard(a.carries!.built)
        })
    const drawn = run.world && this.bench({ world: run.world, looks: run.looks! })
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
      drawn?.step()
      const [a] = run.actors
      const { tall } = a.who.info
      stool.root.visible = a.part.how.rest === 'chair' || ((scene.of ?? scene.id) === 'skirt' && this.t > 0.4)
      if (stool.root.visible) {
        ;(a.who.bones.thighL as unknown as THREE.Object3D).getWorldPosition(at)
        stool.root.position.set(a.root.position.x, at.y - 0.105 * tall, -a.mover.sitBack() - 0.02)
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
