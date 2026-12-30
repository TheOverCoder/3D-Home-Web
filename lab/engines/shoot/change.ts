import * as THREE from 'three'
import { Store } from '../../people/engine/assemble'
import type { Card } from '../../people/engine/rules'
import { settled, surprise } from '../base/engine'
import { dice } from '../base/dice'
import { light, reach, tone } from '../base/light'
import { LOOKS } from '../life/look'
import { PEOPLE } from '../life/lives'
import { worldOf } from '../life/of-place'
import { Play } from '../life/play'
import { inRoom } from '../life/rooms'
import { Cutter } from '../../people/engine/cut'
import { Dresses } from '../life/dresses'
import { ALL as ROWS } from '../life/events'
import { loadClips } from '../motion/engine'
import { doorsOf } from '../place/doors'
import place from '../place/engine'
import { Homes } from '../place/homes'
import { PlaceStage } from '../place/stage'
import { arrives, read } from '../../../src/life/read'
import { DAY, HOUR } from '../../../src/life/rows'
import { begin, write } from '../../../src/life/write'

// Pictures of who changes clothes in the day, with real bodies: `node lab/engines/shoot/people.mjs <baked> job.json out.png
// lab/engines/shoot/change.ts`, job: { W, H, n, who, cols, shots }. The first change behind the folding screen of the bedroom
// of town `n` by `who` is looked for (or `day`: that day of theirs, by its hours alone). A shot: `u` how far through it (0 to 1), or `hour` a moment of that day; `side` (radians
// round them), `up` and `far` move the camera.

type Shot = { u?: number; hour?: number; side?: number; up?: number; far?: number; tall?: number }
const TOWN = { life: true, houses: 5, people: 0, hour: 'day', square: true, years: 0, neglect: 0 }
;(window as unknown as { shoot: unknown }).shoot = async (o: { W: number; H: number; n: number; who: string; month?: number; day?: number; cols: number; shots: Shot[] }) => {
  const file = async (p: string) => (await fetch(`/bin/${p}`)).arrayBuffer()
  await loadClips('/bin/library.bin').catch(() => {})
  const store = new Store(JSON.parse(new TextDecoder().decode(await file('parts.json'))) as Card[], file)
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  r.setSize(o.W, o.H)
  document.body.replaceChildren(r.domElement)
  r.setScissorTest(true)
  tone(r)
  const n = o.n
  const plan = place.make(settled(place, { ...surprise(place, n, { style: 'town' }).values, ...TOWN, where: 'town' }), n)
  const got = worldOf(n, plan, ROWS, PEOPLE, true)
  if (!got.world) return got.why
  const { rooms = [] } = got
  const world = { ...got.world, month: o.month ?? 6 }
  const days = write(world, begin(world), Math.max(3, (o.day ?? 0) + 1) * DAY)
  const s = new THREE.Scene()
  const sun = light(s, r, 30)
  s.getObjectByName('floor')?.removeFromParent()
  const c = new THREE.PerspectiveCamera(30, 1, 0.3, 300)
  reach(sun, plan.ground!.r * 2)
  const g = new PlaceStage(plan, { scene: s, cam: c, sun, hemi: s.children.find((e) => (e as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight }, n)
  await g.cast(store, world.people.map((p, k) => ({ id: p.id, wish: LOOKS[p.id], seed: dice(n).of('ways').of(k)() * 1e9 }))) // prettier-ignore
  const play = new Play(world, g.guests)
  const doors = doorsOf(plan)
  play.leaves = doors
  play.rooms = rooms
  play.opens = (id, open) => {
    const q = doors.get(id)
    if (q) g.opens(id, q, open)
  }
  play.show(days)
  const homes = new Homes(g, rooms)
  const cards = new Map(store.cards.map((q) => [q.id, q]))
  const cutter = new Cutter(store)
  const dresses = new Dresses(world, LOOKS, cards, { make: (q) => cutter.make(q), redress: (id, to) => g.redress(id, to), seen: (id) => play.drawn(id) })
  const l = days.lists[o.who]
  const m = l.find((q) => q.act === 'change')
  const room = m && rooms.find((q) => m.site?.startsWith(`${q.house}:`))
  if (o.day === undefined && (!m || !room)) return `${o.who} never changes behind a screen there`
  const day = o.day === undefined ? Math.floor(m!.from / DAY) * DAY : o.day * DAY
  const notes = [`town ${n}: ${o.who}${m ? ` changes at ${((m.from - day) / HOUR).toFixed(2)}` : ''}`]
  /** The world at a moment: everyone in what they have on then. */
  const to = async (t: number) => {
    for (let k = 0; k < 4000; k++) {
      dresses.step(days.lists, t)
      if (dresses.settled) break
      await new Promise((ok) => setTimeout(ok, 4))
    }
    // (what is done behind the screen is played from its beginning, as on the page)
    for (let q = m && t > arrives(m) && t < m.to ? arrives(m) - 0.2 : t - 3; q < t; q += 0.05) play.step(q, 0.05)
    play.step(t, 0.05)
  }
  const [w, h] = [o.W / o.cols, o.H / Ceil(o)]
  c.aspect = w / h
  c.updateProjectionMatrix()
  while (!homes.ready) homes.step(c, null)
  const at = (u: number) => arrives(m!) + (m!.to - arrives(m!)) * u
  await to(o.day === undefined ? at(0.1) : day + (o.shots[0].hour ?? 9) * HOUR)
  for (const [k, shot] of o.shots.entries()) {
    const t = shot.u !== undefined ? at(shot.u) : day + shot.hour! * HOUR
    await to(t)
    const here = read(l, t)
    const mine = rooms.find((q) => inRoom(q, here.x, here.z))
    homes.show(mine?.house ?? null)
    for (let f = 0; f < 5000 && homes.open !== (mine?.house ?? null); f++) homes.step(c, null)
    play.open = homes.open
    await to(t)
    const q = dresses.behind(o.who, days.lists, t)
    homes.folds?.at(q?.u ?? null, g.guests.get(o.who)!.mover.figure.tall, q?.was, q?.now)
    g.hourIs((t - Math.floor(t / DAY) * DAY) / HOUR)
    const p = g.guests.get(o.who)!.p.root.position
    const [side, up, far, tall] = [here.yaw + (shot.side ?? 0.4), shot.up ?? 1.5, shot.far ?? 4.6, shot.tall ?? 0.95]
    c.position.set(p.x + Math.sin(side) * far, p.y + up, p.z + Math.cos(side) * far)
    c.lookAt(p.x, p.y + tall, p.z)
    c.updateMatrixWorld()
    homes.step(c, null)
    g.step(t, 0)
    s.background = new THREE.Color('#a9d0c4')
    r.setViewport((k % o.cols) * w, o.H - (Math.floor(k / o.cols) + 1) * h, w, h)
    r.setScissor((k % o.cols) * w, o.H - (Math.floor(k / o.cols) + 1) * h, w, h)
    r.render(s, c)
    const on = dresses.now(o.who, days.lists, t)!
    notes.push(`${k}: ${((t - day) / HOUR).toFixed(2)} ${here.hidden ? 'HIDDEN ' : ''}${here.move.offer ?? here.move.scene ?? ''} wears ${on.closet.outfits[on.on].for} because ${on.wear.because}`)
  }
  return notes.join('\n')
}
const Ceil = (o: { cols: number; shots: Shot[] }) => Math.ceil(o.shots.length / o.cols)
