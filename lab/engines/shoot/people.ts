import * as THREE from 'three'
import type { Bone as BoneName } from '../../people/bones'
import { strike, type Pose } from '../../people/draw'
import { assemble, Store } from '../../people/engine/assemble'
import { anyone } from '../../people/engine/dress'
import { person, WISHES, type Figure, type Wish } from '../../people/engine/people'
import type { Move } from '../../people/engine/faceFields'
import type { Card } from '../../people/engine/rules'
import { levels } from '../../people/engine/light'
import { Holding } from '../../people/engine/hold'
import { light, tone } from '../base/light'
import { build } from '../base/thing'
import { toolOf } from '../tools/engine'

// The page people's pictures are taken on (people.mjs).

export type Someone = {
  /** who: one of WISHES by name, a number for the dice, or the middle person */
  who?: string
  seed?: number
  /** changes over them: parts by slot (null: none), and anything else of a wish */
  wish?: Partial<Omit<Wish, 'parts'>> & { figure?: Partial<Figure>; parts?: Record<string, unknown> }
  pose?: Pose
  turn?: number
  mood?: Partial<Record<Move, number>>
  /** the camera on their face */
  face?: boolean
  /** the camera on one joint, from there (metres from it) */
  near?: { bone: BoneName; from: [number, number, number]; down?: number }
  note?: string
  /** a tool of lab/engines/tools in the hand (`right`: which) */
  hold?: string
  hand?: 'L' | 'R'
  /** swinging: walked for this long (seconds) in this many steps a second before the picture, `walk` its poses */
  swing?: number
  /** how wet their hair is (0 to 1) */
  wet?: number
  /** how light a version of them: 0 whole, to 3 (engine/light.ts) */
  light?: number
}
export type PeopleShot = {
  W: number
  H: number
  cols?: number
  people: Someone[]
  /** what the camera looks at, from where, and how wide it sees */ look?: [number, number, number]
  from?: [number, number, number]
  fov?: number
}
let store: Store
;(window as unknown as { shoot: unknown }).shoot = async (o: PeopleShot) => {
  const file = async (p: string) => (await fetch(`/bin/${p}`)).arrayBuffer()
  store ??= new Store(JSON.parse(new TextDecoder().decode(await file('parts.json'))) as Card[], file)
  const cards = new Map(store.cards.map((c) => [c.id, c]))
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  r.setSize(o.W, o.H)
  document.body.replaceChildren(r.domElement)
  r.setScissorTest(true)
  tone(r)
  const cols = o.cols ?? o.people.length
  const rows = Math.ceil(o.people.length / cols)
  const [w, h] = [o.W / cols, o.H / rows]
  const notes: string[] = []
  for (const [k, q] of o.people.entries()) {
    const s = new THREE.Scene()
    s.background = new THREE.Color('#b9c7cf')
    light(s, r)
    const was: Wish = structuredClone(q.seed !== undefined ? anyone(cards, q.seed) : WISHES[q.who ?? 'farmer'])
    const parts = { ...was.parts, ...q.wish?.parts } as Record<string, unknown>
    for (const [a, v] of Object.entries(parts)) if (!v) delete parts[a]
    const wish = { ...was, ...q.wish, figure: { ...was.figure, ...q.wish?.figure }, parts } as Wish
    const t = performance.now()
    const d = await assemble(store, person('x', wish))
    notes.push(`${d.tris}t ${(performance.now() - t).toFixed(0)}ms`)
    const p = { ...q.pose }
    for (const a of ['armL', 'armR'] as const) {
      const v = p[a] ?? [0, 0.1]
      p[a] = [v[0], Math.max(v[1], Math.abs(v[0]) < 0.6 ? d.clear : 0), v[2]]
    }
    strike(d, p)
    if (q.mood) d.face.set(q.mood)
    d.root.rotation.y = q.turn ?? 0
    s.add(d.root)
    if (q.hold) {
      const t = toolOf(q.hold, k + 1)
      new Holding(d, t, build(t), q.hand)
    }
    if (q.swing) {
      const at = (t: number) => {
        const a = Math.sin(t * 5.2)
        strike(d, { ...p, hips: [0.02, -0.12 * a, 0.03 * Math.cos(t * 5.2)], chest: [0.03, 0.2 * a, 0], thighL: [0.48 * a, 0.02], thighR: [-0.48 * a, 0.02], head: p.head })
        d.root.position.z = 0
        d.root.updateWorldMatrix(true, true)
      }
      if (d.sway.hairs) d.sway.hairs.wet = q.wet ?? 0
      const t0 = performance.now()
      for (let t = 0; t <= q.swing; t += 1 / 60) {
        at(t)
        d.sway.step(d.mesh.skeleton, 1 / 60)
      }
      notes.push(
        `swing ${((performance.now() - t0) / (q.swing * 60)).toFixed(3)}ms a frame; ${d.sway.bones.map((b) => Math.round(Math.hypot(b.matrixWorld.elements[12], b.matrixWorld.elements[13], b.matrixWorld.elements[14]) * 1000)).join(' ')}`,
      )
    }
    if (q.light !== undefined) {
      const t0 = performance.now()
      const l = await levels(d)
      l.set(q.light)
      notes.push(`${l.tris.join(',')} ${(performance.now() - t0).toFixed(0)}ms`)
    }
    const c = new THREE.PerspectiveCamera(o.fov ?? 24, w / h, 0.05, 50)
    if (q.face) {
      d.root.updateMatrixWorld(true)
      const size = (d.info.head / 1.18) * d.info.tall
      const at = new THREE.Vector3().setFromMatrixPosition(d.bones.head.matrixWorld).add(new THREE.Vector3(0, 0.06 * size, 0))
      c.position.copy(at).add(new THREE.Vector3(0, 0.02, 0.95 * size))
      c.lookAt(at)
    } else if (q.near) {
      d.root.updateMatrixWorld(true)
      const at = new THREE.Vector3().setFromMatrixPosition(d.bones[q.near.bone].matrixWorld).add(new THREE.Vector3(0, -(q.near.down ?? 0), 0))
      c.position.copy(at).add(new THREE.Vector3(...q.near.from))
      c.lookAt(at)
    } else {
      c.position.set(...(o.from ?? [0, 1.05, 5.2]))
      c.lookAt(new THREE.Vector3(...(o.look ?? [0, 0.9, 0])))
    }
    const [x, y] = [(k % cols) * w, o.H - (Math.floor(k / cols) + 1) * h]
    r.setViewport(x, y, w, h)
    r.setScissor(x, y, w, h)
    r.render(s, c)
    if (q.note) {
      const e = document.createElement('div')
      e.textContent = q.note
      e.style.cssText = `position:absolute;left:${x + 6}px;top:${Math.floor(k / cols) * h + 4}px;font:12px sans-serif;color:#234`
      document.body.append(e)
    }
  }
  return notes.join(' | ')
}
