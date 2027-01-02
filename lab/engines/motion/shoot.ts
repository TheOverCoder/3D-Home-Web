import * as THREE from 'three'
import { assemble, Store } from '../../people/engine/assemble'
import { anyone } from '../../people/engine/dress'
import { forHand, Holding } from '../../people/engine/hold'
import { MOODS } from '../../people/engine/recipe'
import { person, WISHES, type Figure, type Wish } from '../../people/engine/people'
import type { Card } from '../../people/engine/rules'
import { usual } from '../base/rows'
import { light, tone } from '../base/light'
import { surprise } from '../base/engine'
import { build } from '../base/thing'
import { toolOf } from '../tools/engine'
import { readClips } from './clips'
import engine, { ACTS, actOf, carryOf, waysFor, waysIn } from './engine'
import type { Character } from '../../../src/life/temper'
import { FACES, type Rest } from './act'
import { backOf } from './figure'
import { inHand, sideOf } from './hands'
import { pieceFor, seatFor } from './needs'
import type { Mover } from './mover'
import { Swung } from './open'
import { pair, type Together, type What } from './pair'
import { TOUCHES, type Touch } from './touches'
import { liftOf, liftSecs, strongIn } from './load'
import { smooth } from './math'
import { apartFor, Shared } from './two'
import { paceWith, shareOf } from '../../../src/life/load'

// Strips of movement with whole, dressed people: each row one person, its moments side by side. Taken by
// `node lab/engines/shoot/people.mjs <baked> job.json out.png lab/engines/motion/shoot.ts` (the baked folder with a copy of
// clips/library.bin in it).

type Row = {
  who?: string
  seed?: number
  wish?: Partial<Omit<Wish, 'parts'>> & { figure?: Partial<Figure>; parts?: Record<string, unknown> }
  /** a style of the engine, and changes over it */ style?: string
  set?: Record<string, unknown>
  /** a character, with ways that suit it (the act in their way of it, unless `same`) */ is?: Character
  same?: boolean
  act?: string
  left?: boolean
  speed?: number
  turn?: number
  rest?: Rest
  seat?: number
  /** the real seat and piece the act needs (./needs.ts), not a box */ real?: true
  /** the first moment, how far apart they are (seconds) */ from?: number
  every?: number
  /** from which side (radians: 0 the front, +: their left), how high, how much of the picture they are */ view?: number
  high?: number
  /** from above (radians) */ over?: number
  zoom?: number
  /** close, on the hand that has it or on the mouth (`zoom` 8 when none is said) */ near?: 'hand' | 'mouth'
  /** the first picture is when their act is so far through its round (0 to 1), after `from` */ u?: number
  /** what comes when: `{ at, act }`, `{ at, speed }`, `{ at, rest }`, `{ at, look, nod }` */ then?: {
    at: number
    look?: [number, number, number] | null
    nod?: true
    act?: string | null
    /** it takes so long, exactly */ long?: number
    speed?: number
    turn?: number
    rest?: Rest
    seat?: number
  }[]
  look?: [number, number, number]
  reach?: [number, number, number]
  note?: string
  /** any tool, over whatever they do: carried as people do, unless the act has it */ tool?: string
  /** the look of the tools */ look2?: number
  /** two together: what, and who the other one is */ pair?: What
  other?: { who?: string; seed?: number; wish?: Row['wish']; style?: string }
  /** ground that goes up and down by so much (metres) */ hills?: number
  /** so many different people, all in one wide picture, a moment of the same act */ crowd?: number
  apart?: number
  /** two carry one thing by its ends (./two.ts), the first backwards: what, as heavy for them as `heft`, from when to when it is lifted and put down */
  two?: { what: string; heft?: number; lift: [number, number]; down?: [number, number] }
  /** what they have is as heavy for them as it is for this figure (./load.ts); a lift is then as long as that asks */ weigh?: boolean
}
type Person = Awaited<ReturnType<typeof assemble>>
type Thing = { h: Holding; what: string; act: string }
type Player = { d: Person; age: number; mv: Mover; things: Thing[]; /** before each step: the door they open */ door?: () => void }
let store: Store
let cards: Map<string, Card>
const hill = (by: number) => (x: number, z: number) => by * (Math.sin(x * 1.9 + 0.4) * 0.5 + Math.sin(z * 1.4 + x * 0.6) * 0.5)

async function player(s: THREE.Scene, q: Row, seed: number): Promise<Player> {
  const was: Wish = structuredClone(q.seed !== undefined ? anyone(cards, q.seed) : WISHES[q.who ?? 'farmer'])
  const parts = { ...was.parts, ...q.wish?.parts } as Record<string, unknown>
  for (const [a, v] of Object.entries(parts)) if (!v) delete parts[a]
  const d = await assemble(store, person('x', { ...was, ...q.wish, figure: { ...was.figure, ...q.wish?.figure }, parts } as Wish))
  s.add(d.root)
  const ways = q.is ? waysFor(seed, was.figure, q.is) : undefined
  const base = { ...(q.style ? surprise(engine, seed, { style: q.style }).values : { ...usual(engine.rows), age: was.figure.age }), ...(ways ? waysIn(ways) : {}) }
  const mv = engine.make({ ...base, act: 'none', rest: 'stand', speed: 0, ...(q.set as object) }, seed)
  mv.meet(d)
  const piece = q.real && ACTS.has(q.act ?? '') ? pieceFor(ACTS.get(q.act!)!) : null
  let door: Player['door']
  if (piece) {
    mv.before(piece.rim, piece.front)
    const { root } = build(piece.thing)
    const act = ACTS.get(q.act!)!
    // (a wall to lean on is behind them: ../../people/engine/hands.ts)
    const behind = act.needs!.fam === 'wall' && !!act.needs!.place
    root.position.z = behind ? -backOf(mv.figure) * mv.figure.tall - piece.thing.size[2] : piece.front + piece.back
    root.rotation.y = behind ? 0 : Math.PI
    s.add(root)
    if (piece.leaf) {
      const swung = new Swung(mv, piece.leaf.handle)
      const leaf = build(piece.leaf.door).root
      root.position.set(swung.at.x, 0, swung.at.z)
      root.rotation.y = swung.at.turn
      root.add(leaf)
      door = () => {
        swung.tick()
        leaf.position.set(...swung.leaf.at)
        leaf.rotation.y = swung.leaf.turn
      }
    }
  }
  const sits = q.real && !ACTS.get(q.act ?? '')?.on && (q.rest ?? ACTS.get(q.act ?? '')?.rest) === 'chair' ? seatFor(ACTS.get(q.act ?? ''), ACTS.get('sit')!) : null
  if (sits) {
    const { root } = build(sits.thing)
    root.position.set(-sits.at[0], 0, -mv.sitBack() - sits.at[2])
    s.add(root)
    mv.rest('chair', sits.at[1])
  } else if (q.rest) mv.rest(q.rest, q.seat)
  const id = (q.act && (q.same ? q.act : actOf(q.act, ways, was.figure.age))) ?? (q.tool ? carryOf(q.tool) : undefined)
  if (id) mv.do(id, { left: q.left, again: true })
  if (q.speed) mv.go(q.speed, q.turn ?? 0)
  if (q.look) mv.look(q.look)
  if (q.reach) mv.reach('R', q.reach)
  if (q.hills) mv.floor = hill(q.hills)
  const things: Thing[] = []
  if (id) hold(d, mv, id, things, q)
  if (q.weigh && q.tool) mv.heft = shareOf(toolOf(q.tool, q.look2 ?? 3).kg, strongIn({ ...was.figure, ...q.wish?.figure }))
  return { d, age: { ...was.figure, ...q.wish?.figure }.age, mv, things, door }
}
/** What an act has in the hands, or the tool that was asked for in its place. */
function hold(d: Person, mv: Mover, id: string, things: Thing[], q: Row) {
  const act = ACTS.get(id)
  for (const [i, a] of (act?.holds ?? []).entries()) {
    const what = i === 0 && q.tool ? q.tool : a.what
    const held = forHand(toolOf(what, q.look2 ?? 3), d.info.tall as number)
    if (i === 0) mv.has(a.hand === 'mouth' ? null : held, what)
    things.push({ h: new Holding(d, held, build(held), sideOf(mv, a, i)), what, act: id })
  }
}
/** A stool, or a plain box, under whoever sits on something. */
function seat(s: THREE.Scene, p: Player, q: Row) {
  const { d, mv } = p
  const act = ACTS.get(q.act ?? '')
  if (act?.on) {
    const t = build(forHand(toolOf(act.on, 1), d.info.tall as number)).root
    const size = new THREE.Box3().setFromObject(t)
    t.scale.y = (act.seat ?? 0.3) / size.max.y
    t.position.set(0, 0, -mv.sitBack())
    s.add(t)
  } else if (!q.real && (q.rest === 'chair' || act?.rest === 'chair')) {
    const f = mv.figure
    const y = q.seat || act?.seat || (f.legs[0][1] + f.ankle - 0.08 * f.k) * f.tall
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.44, y, 0.4), new THREE.MeshStandardMaterial({ color: '#a9794c', roughness: 0.8 }))
    box.position.set(0, y / 2, -mv.sitBack() - 0.02)
    box.castShadow = box.receiveShadow = true
    s.add(box)
  }
}
/** What two hold, what they sit on, and the table between them with what lies on it. */
function setting(s: THREE.Scene, cast: Player[], two: Together, touch: Touch, q: Row) {
  for (const [i, p] of cast.entries()) {
    hold(p.d, p.mv, touch.acts[i], p.things, { ...q, tool: undefined })
    const lip = p.things.find((t) => t.h.side === 'mouth')?.h
    const end = lip?.held.burns
    if (lip && end) {
      lip.step()
      p.d.root.updateWorldMatrix(true, true)
      p.mv.lights = p.d.bones.head.worldToLocal(lip.group.localToWorld(new THREE.Vector3(...end))).toArray() as [number, number, number]
    }
  }
  if (!touch.seat) return
  const box = (w: number, y0: number, y1: number, d: number, x: number, z: number, yaw = 0, c = '#a9794c') => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, y1 - y0, d), new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }))
    m.position.set(x, (y0 + y1) / 2, z)
    m.rotation.y = yaw
    m.castShadow = m.receiveShadow = true
    s.add(m)
  }
  // (one height for both, as a bench has)
  const high = 0.44
  for (const { mv } of cast) {
    mv.rest('chair', high)
    const { x, z, yaw } = mv.place
    const by = mv.sitBack() + 0.02
    box(touch.as === 'side' ? 0.7 : 0.42, 0, high, 0.4, x - Math.sin(yaw) * by, z - Math.cos(yaw) * by, yaw)
  }
  if (touch.as !== 'front') return
  box(0.78, two.table - 0.03, two.table, 0.62, 0, 0, 0, '#8d6a48')
  box(0.08, 0, two.table - 0.03, 0.08, 0, 0, 0, '#8d6a48')
  if (!touch.prop) return
  const { root } = build(toolOf(touch.prop, 1))
  root.position.set(0, two.table, 0)
  s.add(root)
}
function dress(p: Player) {
  const { d, mv, things } = p
  d.face.set(MOODS[mv.act?.mood ?? ''] ?? FACES[mv.act?.mood ?? ''] ?? {})
  if (mv.aims) d.face.look(...mv.eyes)
  for (const t of things) {
    t.h.group.visible = mv.act?.id === t.act
    t.h.step()
    if (mv.act?.id === t.act) inHand(t.h, mv, t.what)
  }
}
/** Where the closed hand is, or the mouth. */
function nearOf({ d, mv }: Player, what: 'hand' | 'mouth') {
  if (what === 'mouth') return d.bones.head.localToWorld(new THREE.Vector3(...mv.figure.lips))
  return d.bones[`fingers${mv.holdsIn}`].getWorldPosition(new THREE.Vector3())
}
;(window as unknown as { shoot: unknown }).shoot = async (o: { W: number; H: number; n: number; rows: (Row | null)[]; /** a sheet of single pictures, `n` in a line */ cells?: boolean }) => {
  const file = async (p: string) => (await fetch(`/bin/${p}`)).arrayBuffer()
  store ??= new Store(JSON.parse(new TextDecoder().decode(await file('parts.json'))) as Card[], file)
  readClips(await file('library.bin'))
  cards = new Map(store.cards.map((c) => [c.id, c]))
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  r.setSize(o.W, o.H)
  document.body.replaceChildren(r.domElement)
  r.setScissorTest(true)
  tone(r)
  const h = o.H / (o.cells ? Math.ceil(o.rows.length / o.n) : o.rows.length)
  const notes: string[] = []
  for (const [j, q] of o.rows.entries()) {
    // (a place of the sheet with nothing in it)
    if (!q) continue
    const n = q.crowd || o.cells ? 1 : o.n
    const w = o.W / (o.cells ? o.n : n)
    const [col, line] = o.cells ? [j % o.n, Math.floor(j / o.n)] : [0, j]
    const s = new THREE.Scene()
    s.background = new THREE.Color('#b9c7cf')
    const sun = light(s, r)
    const way = sun.position.clone()
    if (q.hills) {
      const g = new THREE.PlaneGeometry(8, 8, 90, 90).rotateX(-Math.PI / 2)
      const at = g.getAttribute('position') as THREE.BufferAttribute
      const up = hill(q.hills)
      for (let i = 0; i < at.count; i++) at.setY(i, up(at.getX(i), at.getZ(i)))
      g.computeVertexNormals()
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#8fa36c', roughness: 1 }))
      m.receiveShadow = true
      s.add(m)
    } else {
      const grid = new THREE.GridHelper(40, 80, 0x7a8a90, 0x9fb0b6)
      grid.position.y = 0.001
      s.add(grid)
    }
    const cast: Player[] = []
    const gap = q.apart ?? 0.95
    for (let i = 0; i < (q.crowd ?? 1); i++) {
      const p = await player(s, q.crowd ? { ...q, seed: (q.seed ?? 0) + i } : q, j + 1 + i * 7)
      if (q.crowd) p.mv.put((i - (q.crowd - 1) / 2) * gap, 0, 0)
      cast.push(p)
    }
    let two: Together | null = null
    if (q.pair) {
      cast.push(await player(s, { who: 'rancher', ...q.other } as Row, j + 20))
      const [a, b] = cast
      if (q.speed) a.mv.go(q.speed, q.turn ?? 0)
      two = pair({ mover: a.mv, person: a.d }, { mover: b.mv, person: b.d }, q.pair, { x: 0, z: 0, yaw: 0 }, 0.115, { side: q.left ? -1 : 1, ages: [a.age, b.age] })
      const touch = (TOUCHES as Record<string, Touch>)[q.pair]
      if (touch) setting(s, cast, two, touch, q)
    }
    let shared: Shared | null = null
    if (q.two) {
      cast.push(await player(s, { who: 'rancher', ...q.other } as Row, j + 20))
      shared = new Shared(q.two.what, q.look2 ?? 3, s)
      const far = apartFor(shared.held.ends ?? 1) / 2
      cast[0].mv.put(0, far, Math.PI)
      cast[1].mv.put(0, -far, 0)
      for (const p of cast) p.mv.heft = q.two.heft ?? 0
    }
    // (what is given: a loaf)
    const gift = q.pair === 'give' ? build(toolOf('bread', 1)).root : null
    if (gift) s.add(gift)
    if (!q.crowd && !q.pair) seat(s, cast[0], q)
    const c = new THREE.PerspectiveCamera(20, w / h, 0.05, 60)
    const [from, every] = [q.from ?? 1.5, q.every ?? 0.15]
    let shot = 0
    let off = Infinity
    let [start, through] = [from, -1]
    for (let i = 0; shot < n; i++) {
      const t = i / 60
      for (const e of q.then ?? [])
        if (Math.abs(t - e.at) < 1 / 120)
          for (const { d, mv, things } of cast) {
            if (e.act !== undefined) {
              if (e.act && q.weigh && liftOf(ACTS.get(carryOf(q.tool ?? ''))) === e.act) {
                // (as long as it is heavy for them, and then off with it at the pace it leaves them)
                mv.join(ACTS.get(e.act)!, liftSecs(mv.heft))
                off = e.at + liftSecs(mv.heft)
              } else if (e.long) mv.join(ACTS.get(e.act ?? '') ?? null, e.long)
              else mv.do(e.act)
              if (e.act) hold(d, mv, e.act, things, ACTS.get(e.act)?.group === 'carry' ? q : { ...q, tool: undefined })
            }
            if (e.speed !== undefined) mv.go(shared && mv === cast[0].mv ? -e.speed : e.speed, e.turn ?? 0)
            if (e.rest) mv.rest(e.rest, e.seat)
            if (e.look !== undefined) mv.look(e.look, true)
            if (e.nod) mv.nod()
          }
      if (t >= off) {
        off = Infinity
        const { d, mv, things } = cast[0]
        mv.do(carryOf(q.tool!))
        hold(d, mv, carryOf(q.tool!), things, q)
        mv.go(1.2 * paceWith(mv.heft))
      }
      if (two) two.step(t, 1 / 60)
      if (shared && q.two) {
        const [u, d] = [q.two.lift, q.two.down ?? [1e9, 1e9 + 1]]
        const on = t > u[0] - 2.4 && t < d[1]
        shared.step({ mover: cast[0].mv }, { mover: cast[1].mv }, smooth(u[0], u[1], t) - smooth(d[0], d[1], t), [on, on])
      }
      for (const { d, mv, door } of cast) {
        door?.()
        if (!two) mv.step(d, t, 1 / 60)
        d.root.updateWorldMatrix(true, true)
        d.sway?.step(d.mesh.skeleton, 1 / 60)
      }
      if (t < start + shot * every - 1e-6) continue
      // (on past the round's end, to that place in the next)
      if (!shot && q.u !== undefined && start === from) {
        const was = through
        through = cast[0].mv.through
        if (was < 0 || !(was < q.u && through >= q.u) || through - was > 0.5) continue
        start = t
      }
      for (const p of cast) dress(p)
      if (gift && two) gift.position.set(...two.meet)
      const eye = q.near && nearOf(cast[0], q.near)
      const { x, z, yaw } = q.crowd || two ? { x: 0, z: 0, yaw: 0 } : cast[0].mv.place
      const [cx, cz] = eye ? [eye.x, eye.z] : two || shared ? [(cast[0].mv.place.x + cast[1].mv.place.x) / 2, (cast[0].mv.place.z + cast[1].mv.place.z) / 2] : [x, z]
      const a = (q.view ?? (two ? 1.45 : 0.7)) + (q.speed || q.then || shared ? 0 : yaw)
      const zoom = q.zoom ?? (q.near ? 8 : 1)
      const high = eye?.y ?? q.high ?? (q.crowd ? 0.86 : 0.92 * Math.max(...cast.map((p) => p.d.info.tall as number)))
      const far = q.crowd ? ((q.crowd * gap) / (w / h) / 2 / Math.tan((10 * Math.PI) / 180) + 0.6) / zoom : (6.4 * Math.max(1, (0.75 * h) / w)) / zoom
      const [out, up] = q.over === undefined ? [far, 0.18 * far] : [far * Math.cos(q.over), far * Math.sin(q.over)]
      c.position.set(cx + Math.sin(a) * out, high + up, cz + Math.cos(a) * out)
      c.lookAt(cx, high, cz)
      sun.position.copy(way).add(new THREE.Vector3(cx, 0, cz))
      sun.target.position.set(cx, 0, cz)
      const [px, py] = [(col + shot) * w, o.H - (line + 1) * h]
      r.setViewport(px, py, w, h)
      r.setScissor(px, py, w, h)
      r.render(s, c)
      shot++
    }
    const e = document.createElement('div')
    const name = q.note ?? (q.tool ? `${q.tool} ${q.act ?? ''}` : (q.pair ?? q.act ?? q.style ?? ''))
    e.textContent = name
    e.style.cssText = `position:absolute;left:${col * w + 6}px;top:${line * h + 4}px;font:12px sans-serif;color:#234`
    document.body.append(e)
    notes.push(`${name} ${cast[0].d.tris}t`)
  }
  return notes.join(' | ')
}
