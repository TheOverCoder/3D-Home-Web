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
import { inRoom, placed, type RoomIn } from '../life/rooms'
import { ALL as ROWS } from '../life/events'
import { loadClips } from '../motion/engine'
import { doorsOf } from '../place/doors'
import place from '../place/engine'
import { Homes } from '../place/homes'
import { PlaceStage } from '../place/stage'
import { arrives, read } from '../../../src/life/read'
import { DAY, HOUR, type Move } from '../../../src/life/rows'
import { begin, write } from '../../../src/life/write'

// Pictures of homes with rooms, with the people's real bodies in the middle of their written day:
// `node lab/engines/shoot/people.mjs <baked> job.json out.png lab/engines/shoot/homes.ts`, job: { W, H, n, cols?, shots }.
// A shot: `two` (two in one room), `door` (one in the doorway of a closed home), `tv` (one before the television),
// `cut` (an open home from its cut side); `hour` lights it otherwise (22: night), `far`, `up` and `side` move the camera,
// `house` asks for one home, `k` for a later moment, `offer` for somebody who does that (a row's name) in a `cut`; `rain`
// and `winter`: it rains, or snows; `near`: the camera looks at them, not at the room's middle. The job's `style` is the place's kind (a town otherwise).

type Shot = {
  what: 'two' | 'door' | 'tv' | 'cut'
  hour?: number
  far?: number
  up?: number
  side?: number
  k?: number
  house?: string
  offer?: string
  rain?: boolean
  winter?: boolean
  near?: boolean
}
const TOWN = { life: true, houses: 5, people: 0, hour: 'day', square: true, years: 0, neglect: 0 }
;(window as unknown as { shoot: unknown }).shoot = async (o: { W: number; H: number; n: number; style?: string; cols?: number; shots: Shot[] }) => {
  const file = async (p: string) => (await fetch(`/bin/${p}`)).arrayBuffer()
  await loadClips('/bin/library.bin').catch(() => {})
  const store = new Store(JSON.parse(new TextDecoder().decode(await file('parts.json'))) as Card[], file)
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  r.setSize(o.W, o.H)
  document.body.replaceChildren(r.domElement)
  r.setScissorTest(true)
  tone(r)
  const n = o.n
  const plan = place.make(settled(place, { ...surprise(place, n, { style: o.style ?? 'town' }).values, ...TOWN, where: o.style ?? 'town' }), n)
  const got = worldOf(n, plan, ROWS, PEOPLE, true)
  if (!got.world) return got.why
  const { world, rooms = [] } = got
  const days = write(world, begin(world), 3 * DAY)
  const roomAt = (x: number, z: number) => rooms.find((q) => inRoom(q, x, z))
  const lists = world.people.map((p) => ({ id: p.id, l: days.lists[p.id] }))
  /** The k-th moment of the days (a second apart) that a shot is of, and the room it is in. */
  const find = (s: Shot): { t: number; room: RoomIn; who: string } | null => {
    let left = s.k ?? 0
    const at = (t: number, room: RoomIn, who: string) => ((s.house && s.house !== room.house) || left-- ? null : { t, room, who })
    /** Who sits or stands in a room at a moment, and in which. */
    const inside = (t: number) =>
      lists.flatMap(({ id, l }) => {
        const h = read(l, t)
        const q = !h.hidden && !h.walks && roomAt(h.x, h.z)
        return q ? [{ id, q }] : []
      })
    if (s.what === 'two')
      for (let t = 6 * HOUR; t < 3 * DAY; t += 2) {
        // (two who have been in one room for a while: they are in the middle of what they do there)
        const [now, was] = [inside(t), inside(t - 20)]
        const two = now.find((a) => now.some((b) => b !== a && b.q === a.q && was.some((c) => c.id === a.id && c.q === a.q) && was.some((c) => c.id === b.id && c.q === a.q)))
        const hit = two && at(t, two.q, two.id)
        if (hit) return hit
        if (two) t += 600
      }
    const moves = lists.flatMap(({ id, l }) => l.map((m): [string, Move] => [id, m]))
    for (const [id, m] of moves) {
      const room = rooms.find((q) => m.site === q.home || m.site?.startsWith(`${q.house}:in:`))
      if (!room) continue
      if (s.what === 'door' && m.way && m.site === room.home) {
        // (the moment of the walk they are nearest the middle of the doorway)
        let best = [9, 0]
        for (let t = m.from; t < arrives(m); t += 0.05) {
          const h = read(days.lists[id], t)
          const far = Math.hypot(h.x - room.door[0], h.z - room.door[1])
          if (far < best[0]) best = [far, t]
        }
        const hit = best[0] < 0.3 && at(best[1] - 0.25, room, id)
        if (hit) return hit
      }
      if (s.what === 'tv' && m.offer?.startsWith('tv') && m.to - arrives(m) > 12) {
        const hit = at(arrives(m) + 9, room, id)
        if (hit) return hit
      }
      if (s.what === 'cut' && m.site?.includes(':in:') && m.to - arrives(m) > 12 && (!s.offer || s.offer === m.offer)) {
        const hit = at(arrives(m) + 9, room, id)
        if (hit) return hit
      }
    }
    return null
  }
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
  const cols = o.cols ?? o.shots.length
  const [w, h] = [o.W / cols, o.H / Math.ceil(o.shots.length / cols)]
  c.aspect = w / h
  c.updateProjectionMatrix()
  const notes = [`town ${n}: ${rooms.length} rooms (${rooms.map((q) => q.kind).join(', ')})`]
  for (const [k, shot] of o.shots.entries()) {
    const m = find(shot)
    if (!m) {
      notes.push(`${k} ${shot.what}: no such moment in three days`)
      continue
    }
    // (as on the page: the houses that have a room stand apart first, a little each frame)
    while (!homes.ready) homes.step(c, null)
    const want = shot.what === 'door' ? null : m.room.house
    const settle = (house: string | null) => {
      for (let f = 0; f < 5000 && homes.open !== house; f++) homes.step(c, null)
    }
    homes.show(want)
    settle(want)
    // (shut and opened again, its room made already: what a press costs)
    const t0 = performance.now()
    if (want) homes.show(null)
    settle(null)
    homes.show(want)
    settle(want)
    const swapped = performance.now() - t0
    play.open = homes.open
    const hour = shot.hour ?? (m.t % DAY) / HOUR
    g.drive = (t, dt) => play.step(t, dt)
    // (three seconds of theirs up to the moment, so that they are in the middle of it)
    for (let f = 90; f >= 0; f--) {
      g.hourIs(hour)
      g.step(m.t - f / 30, 1 / 30)
    }
    const { x, z } = g.guests.get(m.who)!.p.root.position
    const tv = shot.what === 'tv' && m.room.tv
    // (a doorway from before its door; a room from its cut corner, or straight on its open front)
    const [hx, hz] = m.room.half
    const far = shot.far ?? (shot.what === 'door' ? 7 : shot.what === 'cut' ? 15 : 9)
    const up = shot.up ?? (shot.what === 'door' ? 0.22 : 0.5)
    const side = shot.side ?? (shot.what === 'door' ? Math.PI + 0.5 : -0.55)
    const aim = shot.near ? [x, z] : shot.what === 'cut' || shot.what === 'two' ? m.room.at : shot.what === 'door' ? m.room.door : [x, z]
    const eye = placed(m.room, Math.sin(side) * Math.cos(up) * far, Math.cos(side) * Math.cos(up) * far)
    c.position.set(eye[0] - m.room.at[0] + aim[0], Math.sin(up) * far + 0.9, eye[1] - m.room.at[1] + aim[1])
    c.lookAt(aim[0], 0.9, aim[1])
    // (before a television: from behind their shoulder, the screen before them)
    if (tv) {
      const [dx, dz] = [x - tv[0], z - tv[2]]
      const k = (shot.far ?? 3.2) / Math.hypot(dx, dz)
      c.position.set(x + dx * k - dz * k * 0.45, 0.9 + (shot.far ?? 3.2) * Math.sin(up), z + dz * k + dx * k * 0.45)
      c.lookAt((x + tv[0]) / 2, 0.8, (z + tv[2]) / 2)
    }
    homes.step(c, null)
    g.weather.season = shot.winter ? 'winter' : 'spring'
    g.weather.rain = shot.rain ? 1 : 0
    g.step(m.t, 0, true)
    // (what falls is not drawn in a still: here it is, all of it at once)
    g.weather.calm = false
    g.weather.step(Infinity, c.position, c.getWorldDirection(new THREE.Vector3()))
    s.background = new THREE.Color(g.sky()[0])
    const [px, py] = [(k % cols) * w, o.H - (Math.floor(k / cols) + 1) * h]
    r.setViewport(px, py, w, h)
    r.setScissor(px, py, w, h)
    r.info.reset()
    r.render(s, c)
    const about = lists.flatMap(({ id, l }) => {
      const here = read(l, m.t)
      return !here.hidden && roomAt(here.x, here.z) === m.room ? [`${id} ${here.move.offer ?? here.move.scene ?? 'walks'}${play.drawn(id) ? '' : ' (not drawn)'}`] : []
    })
    notes.push(`${k} ${shot.what}: ${m.room.kind} ${(hx * 2).toFixed(1)}×${(hz * 2).toFixed(1)} m of ${m.room.house}, day ${Math.floor(m.t / DAY)} ${((m.t % DAY) / HOUR).toFixed(2)} h, lit as ${hour.toFixed(1)} h; in it: ${about.join(', ')}; ${r.info.render.triangles} triangles, ${r.info.render.calls} draws, the room ${homes.tris}, shut and open again in ${swapped.toFixed(0)} ms`) // prettier-ignore
  }
  g.drop()
  return notes.join('\n')
}
