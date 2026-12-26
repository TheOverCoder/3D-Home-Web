import * as THREE from 'three'
import { assemble, Store } from '../../people/engine/assemble'
import { anyone } from '../../people/engine/dress'
import { Holding } from '../../people/engine/hold'
import { MOODS } from '../../people/engine/recipe'
import { person, WISHES, type Figure, type Wish } from '../../people/engine/people'
import type { Card } from '../../people/engine/rules'
import { usual } from '../base/rows'
import { light, tone } from '../base/light'
import { surprise } from '../base/engine'
import { build } from '../base/thing'
import { toolOf } from '../tools/engine'
import { readClips } from './clips'
import engine, { ACTS } from './engine'
import { FACES, type Rest } from './act'
import { measure } from './figure'
import { inHand } from './hands'

// Strips of movement with whole, dressed people: each row one person, its moments side by side. Taken by
// `node lab/engines/shoot/people.mjs <baked> job.json out.png lab/engines/motion/shoot.ts` (the baked folder with a copy of
// clips/library.bin in it).

type Row = {
  who?: string
  seed?: number
  wish?: Partial<Omit<Wish, 'parts'>> & { figure?: Partial<Figure>; parts?: Record<string, unknown> }
  /** a style of the engine, and changes over it */ style?: string
  set?: Record<string, unknown>
  act?: string
  left?: boolean
  speed?: number
  turn?: number
  rest?: Rest
  seat?: number
  /** the first moment, how far apart they are (seconds) */ from?: number
  every?: number
  /** from which side (radians: 0 the front, +: their left), how high, how much of the picture they are */ view?: number
  high?: number
  zoom?: number
  /** what comes when: `{ at, act }`, `{ at, speed }`, `{ at, rest }` */ then?: { at: number; act?: string | null; speed?: number; turn?: number; rest?: Rest; seat?: number }[]
  look?: [number, number, number]
  reach?: [number, number, number]
  note?: string
}
let store: Store
;(window as unknown as { shoot: unknown }).shoot = async (o: { W: number; H: number; n: number; rows: Row[] }) => {
  const file = async (p: string) => (await fetch(`/bin/${p}`)).arrayBuffer()
  store ??= new Store(JSON.parse(new TextDecoder().decode(await file('parts.json'))) as Card[], file)
  readClips(await file('library.bin'))
  const cards = new Map(store.cards.map((c) => [c.id, c]))
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  r.setSize(o.W, o.H)
  document.body.replaceChildren(r.domElement)
  r.setScissorTest(true)
  tone(r)
  const [w, h] = [o.W / o.n, o.H / o.rows.length]
  const notes: string[] = []
  for (const [j, q] of o.rows.entries()) {
    const s = new THREE.Scene()
    s.background = new THREE.Color('#b9c7cf')
    const sun = light(s, r)
    const way = sun.position.clone()
    const grid = new THREE.GridHelper(40, 80, 0x7a8a90, 0x9fb0b6)
    grid.position.y = 0.001
    s.add(grid)
    const was: Wish = structuredClone(q.seed !== undefined ? anyone(cards, q.seed) : WISHES[q.who ?? 'farmer'])
    const parts = { ...was.parts, ...q.wish?.parts } as Record<string, unknown>
    for (const [a, v] of Object.entries(parts)) if (!v) delete parts[a]
    const d = await assemble(store, person('x', { ...was, ...q.wish, figure: { ...was.figure, ...q.wish?.figure }, parts } as Wish))
    s.add(d.root)
    const base = q.style ? surprise(engine, j + 1, { style: q.style }).values : { ...usual(engine.rows), age: was.figure.age }
    const mv = engine.make({ ...base, act: 'none', rest: 'stand', speed: 0, ...(q.set as object) }, j + 1)
    if (q.rest) mv.rest(q.rest, q.seat)
    if (q.act) mv.do(q.act, { left: q.left, again: true })
    if (q.speed) mv.go(q.speed, q.turn ?? 0)
    if (q.look) mv.look(q.look)
    if (q.reach) mv.reach('R', q.reach)
    const body = measure(d)
    // what they hold, as large as they can manage
    const hold = ACTS.get(q.act ?? '')?.holds?.[0]
    const size = Math.min(1.15, Math.max(0.82, d.info.tall * body.k))
    let held: Holding | null = null
    if (hold) {
      const t = toolOf(hold.what, 3)
      const b = build(t)
      b.root.scale.setScalar(size)
      const at = <G extends { at: readonly [number, number, number] }>(g: G) => ({ ...g, at: g.at.map((x) => x * size) as [number, number, number] })
      const own = { ...t, grip: at(t.grip), second: t.second && !hold.one ? at(t.second) : undefined, both: t.both && t.both * size }
      mv.has(own, hold.what)
      held = new Holding(d, own, b, (hold.hand === 'L') !== !!q.left ? 'L' : 'R')
    }
    const seat = q.seat ?? ACTS.get(q.act ?? '')?.seat
    if (q.rest === 'chair' || ACTS.get(q.act ?? '')?.rest === 'chair') {
      const y = seat || (body.legs[0][1] + body.ankle - 0.08 * body.k) * body.tall
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.44, y, 0.4), new THREE.MeshStandardMaterial({ color: '#a9794c', roughness: 0.8 }))
      box.position.set(0, y / 2, -mv.sitBack() - 0.02)
      box.castShadow = box.receiveShadow = true
      s.add(box)
    }
    const c = new THREE.PerspectiveCamera(20, w / h, 0.05, 60)
    const [from, every] = [q.from ?? 1.5, q.every ?? 0.15]
    let shot = 0
    for (let i = 0; shot < o.n; i++) {
      const t = i / 60
      for (const e of q.then ?? [])
        if (Math.abs(t - e.at) < 1 / 120) {
          if (e.act !== undefined) mv.do(e.act)
          if (e.speed !== undefined) mv.go(e.speed, e.turn ?? 0)
          if (e.rest) mv.rest(e.rest, e.seat)
        }
      mv.step(d, t, 1 / 60)
      if (t < from + shot * every - 1e-6) continue
      d.face.set(MOODS[mv.act?.mood ?? ''] ?? FACES[mv.act?.mood ?? ''] ?? {})
      if (held && hold) {
        held.step()
        inHand(held, mv, hold.what)
      }
      const { x, z } = mv.place
      const a = (q.view ?? 0.7) + (q.speed || q.then ? 0 : mv.place.yaw)
      const zoom = q.zoom ?? 1
      const high = q.high ?? 0.92 * (d.info.tall as number)
      const far = (6.4 * Math.max(1, (0.75 * h) / w)) / zoom
      c.position.set(x + Math.sin(a) * far, high + 0.18 * far, z + Math.cos(a) * far)
      c.lookAt(x, high, z)
      sun.position.copy(way).add(new THREE.Vector3(x, 0, z))
      sun.target.position.set(x, 0, z)
      const [px, py] = [shot * w, o.H - (j + 1) * h]
      r.setViewport(px, py, w, h)
      r.setScissor(px, py, w, h)
      r.render(s, c)
      shot++
    }
    const e = document.createElement('div')
    e.textContent = q.note ?? q.act ?? q.style ?? ''
    e.style.cssText = `position:absolute;left:6px;top:${j * h + 4}px;font:12px sans-serif;color:#234`
    document.body.append(e)
    notes.push(`${q.note ?? q.act ?? q.style} ${d.tris}t`)
  }
  return notes.join(' | ')
}
