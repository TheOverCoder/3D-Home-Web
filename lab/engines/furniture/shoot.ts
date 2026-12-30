import * as THREE from 'three'
import { assemble, Store } from '../../people/engine/assemble'
import { InHands, Opening } from '../../people/engine/hands'
import { person, WISHES, type Figure, type Wish } from '../../people/engine/people'
import type { Card } from '../../people/engine/rules'
import { surprise } from '../base/engine'
import { light, reach, tone } from '../base/light'
import { usual } from '../base/rows'
import { build, thingTris, type Mark } from '../base/thing'
import { readClips } from '../motion/clips'
import motion, { ACTS, carryOf, workOf } from '../motion/engine'
import type { Mover } from '../motion/mover'
import place from '../place/engine'
import { PlaceStage } from '../place/stage'
import { ajar } from './doors'
import furniture, { kindOf } from './engine'

// Pictures of hands at work, with whole, dressed people: a hand close on what it holds, and someone who opens a door or a
// drawer of a piece of furniture, moment by moment. Taken by
// `node lab/engines/shoot/people.mjs <baked> job.json out.png lab/engines/furniture/shoot.ts` (the baked folder with a copy
// of motion/clips/library.bin in it).

type Row = {
  who?: string
  figure?: Partial<Figure>
  note?: string
  /** a hand close on a tool: which, what they do with it (none: what one does with it; `carry`: they only carry it), from
   *  where it is seen (radians round the hand, 0 straight from outside the body; how high over the hand, of `far`) and how
   *  far (metres) */
  hand?: string
  act?: string
  carry?: boolean
  views?: [number, number][]
  far?: number
  at?: number
  /** someone opens a piece: its kind and look, the seed, and which moments: a step of the round (motion/open.ts) and how
   *  many seconds into it */
  open?: string
  look?: string
  seed?: number
  drawer?: boolean
  moments?: [string, number][]
  view?: number
  high?: number
  zoom?: number
  /** a whole room of the place engine (its seed, values over its dice) where someone opens something: so many seconds
   *  apart, seen from the room's middle (`side`: round from there, radians) */
  place?: number
  set?: Record<string, unknown>
  every?: number
  side?: number
}
type Person = Awaited<ReturnType<typeof assemble>>
let store: Store
async function someone(s: THREE.Scene, q: Row, seed: number): Promise<{ d: Person; mv: Mover; hands: InHands }> {
  const was: Wish = structuredClone(WISHES[q.who ?? 'teacher'])
  const d = await assemble(store, person('x', { ...was, figure: { ...was.figure, ...q.figure } } as Wish))
  s.add(d.root)
  const mv = motion.make({ ...usual(motion.rows), age: Math.min(85, q.figure?.age ?? was.figure.age), act: 'none', rest: 'stand', speed: 0 }, seed)
  mv.meet(d)
  return { d, mv, hands: new InHands(d, mv) }
}
;(window as unknown as { shoot: unknown }).shoot = async (o: { W: number; H: number; n: number; rows: Row[] }) => {
  const file = async (p: string) => (await fetch(`/bin/${p}`)).arrayBuffer()
  store ??= new Store(JSON.parse(new TextDecoder().decode(await file('parts.json'))) as Card[], file)
  readClips(await file('library.bin'))
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  r.setSize(o.W, o.H)
  document.body.replaceChildren(r.domElement)
  r.setScissorTest(true)
  tone(r)
  const [w, h] = [o.W / o.n, o.H / o.rows.length]
  const notes: string[] = []
  const c = new THREE.PerspectiveCamera(20, w / h, 0.02, 60)
  const to = new THREE.Vector3()
  for (const [j, q] of o.rows.entries()) {
    const s = new THREE.Scene()
    s.background = new THREE.Color('#b9c7cf')
    const sun = light(s, r)
    const grid = new THREE.GridHelper(40, 80, 0x7a8a90, 0x9fb0b6)
    grid.position.y = 0.001
    s.add(grid)
    if (q.place !== undefined) {
      const one = surprise(place, q.place, { style: 'inside' })
      const plan = place.make({ ...one.values, ...q.set } as typeof one.values, one.seed)
      s.getObjectByName('floor')?.removeFromParent()
      grid.removeFromParent()
      reach(sun, 8)
      const g = new PlaceStage(plan, { scene: s, cam: c, sun, hemi: s.children.find((e) => (e as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight }, one.seed)
      s.background = new THREE.Color(g.sky()[0])
      await g.people(store, undefined, false)
      const who = plan.people.find((p) => p.opens)
      const at = who?.opens?.handle.at ?? [0, 1, 0]
      // (from the room's middle, a little to one side: the one at the door and what is behind it)
      const a = Math.atan2(-at[0], -at[2]) + (q.side ?? 0.5)
      const far = (q.far ?? 3.4) / (q.zoom ?? 1)
      c.fov = 34
      c.updateProjectionMatrix()
      c.position.set(at[0] + Math.sin(a) * far, (q.high ?? 1.5) + 0.1, at[2] + Math.cos(a) * far)
      c.lookAt(at[0], q.high ?? 1.0, at[2])
      let f = 0
      for (let k = 0; k < o.n; k++) {
        for (const end = f + (q.every ?? 1.4) * 30; f < end; f++) g.step(f / 30, 1 / 30)
        const [px, py] = [k * w, o.H - (j + 1) * h]
        r.setViewport(px, py, w, h)
        r.setScissor(px, py, w, h)
        r.info.reset()
        r.render(s, c)
      }
      c.fov = 20
      c.updateProjectionMatrix()
      notes.push(`place ${q.place}: ${who ? `${who.opens!.of} is opened` : 'nobody opens anything'}, ${plan.people.length} people, ${r.info.render.calls} draws`)
      g.drop()
      continue
    }
    const { d, mv, hands } = await someone(s, q, j + 1)
    const shot = (k: number) => {
      const [px, py] = [k * w, o.H - (j + 1) * h]
      r.setViewport(px, py, w, h)
      r.setScissor(px, py, w, h)
      r.render(s, c)
    }
    const frame = (t: number) => {
      mv.step(d, t, 1 / 60)
      d.root.updateWorldMatrix(true, true)
      d.sway?.step(d.mesh.skeleton, 1 / 60)
      hands.step()
    }
    let name = q.note ?? ''
    if (q.hand) {
      const id = q.act ?? (q.carry ? null : workOf(q.hand)) ?? carryOf(q.hand)
      mv.do(id, { again: true })
      hands.ask(id, 3, { what: q.hand, seed: 3 })
      const what = ACTS.get(id)?.holds?.[0]?.what
      for (let i = 0; i <= (q.at ?? 1.2) * 60; i++) frame(i / 60)
      const wrist = d.bones[`wrist${mv.holdsIn}`] as unknown as THREE.Object3D
      // (the hand's middle: a little down the hand from the wrist)
      to.set(0, -0.05, 0).applyMatrix4(wrist.matrixWorld)
      // (seen from outside the body: round from where the hand is, as they stand)
      const out = Math.atan2(to.x - mv.place.x, to.z - mv.place.z)
      for (const [k, [a, up]] of (
        q.views ?? [
          [-0.7, 0.15],
          [0.7, 0.15],
          [0, 1.1],
        ]
      ).entries()) {
        const far = q.far ?? 0.55
        c.position.set(to.x + Math.sin(a + out) * far, to.y + up * far, to.z + Math.cos(a + out) * far)
        c.lookAt(to)
        shot(k)
      }
      name ||= `${what ?? q.hand}: ${id}`
    } else if (q.open) {
      // the first of these with a door (or a drawer) to open, the handiest of its handles
      let made = null
      let v = surprise(furniture, 1).values
      for (let seed = q.seed ?? 5; !made && seed < (q.seed ?? 5) + 60; seed++) {
        v = { ...surprise(furniture, seed, { style: q.look ?? 'rustic' }).values, kind: q.open, wide: 0.5, deep: 0.5, tall: 0.5 }
        const up = kindOf(q.open).hang ?? 0
        const all = (furniture.make(v, seed).marks ?? []).filter((m) => m.kind === 'handle' && m.moves && (q.drawer === undefined || q.drawer === 'slide' in m.moves))
        const m = all.sort((p, e) => Math.abs(p.at[1] + up - 0.95) - Math.abs(e.at[1] + up - 0.95))[0]
        made = m ? ajar(v, seed, m.opens) : null
      }
      if (!made) throw new Error(`no ${q.open} to open`)
      const up = kindOf(q.open).hang ?? 0
      const lift = (p: [number, number, number]): [number, number, number] => [p[0], p[1] + up, p[2]]
      const piece = new THREE.Group()
      piece.position.y = up
      piece.add(build(made.body).root)
      s.add(piece)
      const m = made.handle
      const handle: Mark = { ...m, at: lift(m.at), inside: m.inside && lift(m.inside), moves: m.moves && 'hinge' in m.moves ? { ...m.moves, hinge: lift(m.moves.hinge) } : m.moves }
      const act = 'hips'
      mv.do(act, { again: true })
      const opening = new Opening(d, mv, hands, { handle, door: made.door, of: q.open }, piece, 3, act)
      const op = opening.opener!
      const moments = q.moments ?? [['reach', 0.7], ['pull', 0.6], ['in', 0.75], ['back', 0.6], ['push', 0.5]] // prettier-ignore
      let [k, since, was] = [0, 0, op.step as string]
      for (let i = 0; k < moments.length && i < 60 * 40; i++) {
        opening.step(1 / 60)
        frame(i / 60)
        since = op.step === was ? since + 1 / 60 : 0
        was = op.step
        if (op.step !== moments[k][0] || since < moments[k][1]) continue
        const a = (q.view ?? 2.2) + (handle.turn ?? 0)
        const far = 7.4 / (q.zoom ?? 1)
        const [mx, mz, high] = [(op.at.x + handle.at[0]) / 2, (op.at.z + handle.at[2]) / 2, q.high ?? 0.95]
        c.position.set(mx + Math.sin(a) * far, high + 0.2 * far, mz + Math.cos(a) * far)
        c.lookAt(mx, high, mz)
        sun.target.position.set(mx, 0, mz)
        shot(k++)
      }
      name ||= `${q.open} ${v.look}: ${op.can ? 'opens' : 'cannot reach'} ${thingTris(made.body)}+${thingTris(made.door)}t ${k}/${moments.length}`
    }
    const e = document.createElement('div')
    e.textContent = name
    e.style.cssText = `position:absolute;left:6px;top:${j * h + 4}px;font:12px sans-serif;color:#234`
    document.body.append(e)
    notes.push(name)
  }
  return notes.join(' | ')
}
