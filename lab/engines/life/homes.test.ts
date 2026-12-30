import { readFileSync } from 'node:fs'
import { beforeAll, expect, test } from 'vitest'
import { InHands } from '../../people/engine/hands'
import type { Person as Made } from '../../people/engine/assemble'
import { shapeOf } from '../../people/engine/people'
import { settled, surprise } from '../base/engine'
import motion, { readClips, waysIn } from '../motion/engine'
import { mannequin } from '../motion/figure'
import { doorsOf } from '../place/doors'
import place from '../place/engine'
import { arrives, read } from '../../../src/life/read'
import { DAY } from '../../../src/life/rows'
import { begin, write } from '../../../src/life/write'
import { ALL } from './events'
import { PEOPLE } from './lives'
import { LOOKS } from './look'
import { worldOf } from './of-place'
import { Play, type Body } from './play'
import { ajarFor, inRoom, roomsOf, stepUp } from './rooms'

// A home with a room, as it is played: its front door opens for whoever crosses the doorway and shuts behind them, and
// whoever is in a home that is not open to the eye is not drawn.

beforeAll(() => {
  const f = readFileSync(new URL('../motion/clips/library.bin', import.meta.url))
  readClips(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer)
})
/** Someone as PlaceStage.cast makes them, without what is seen of them (as in play.test.ts). */
function bones(id: string, seed: number): Body {
  const { figure, moves, parts } = LOOKS[id]
  const p = mannequin(shapeOf(figure), 0.14, parts as Record<string, { id: string }>)
  const values = { ...surprise(motion, seed, { style: 'easy' }).values, ...waysIn(moves), age: figure.age, act: 'none', rest: 'stand', speed: 0, turn: 0, limp: 'no' }
  const mover = motion.make(values, seed)
  return { p, mover, moves, values, hands: new InHands(p as unknown as Made, mover) }
}
const TOWN = { where: 'town', life: true, houses: 5, people: 0, hour: 'day', square: true, years: 0, neglect: 0 }

test('the leaf is open while somebody is in the doorway and shut behind them; in a closed home they are not drawn, in the open one they are', { timeout: 300_000 }, () => {
  const plan = place.make(settled(place, { ...surprise(place, 1, { style: 'town' }).values, ...TOWN }), 1)
  const got = worldOf(1, plan, ALL, PEOPLE, true)
  if (!got.world) throw new Error(got.why)
  const world = got.world
  const rooms = roomsOf(world)
  expect(rooms).toEqual(got.rooms)
  const s = write(world, begin(world), DAY)
  // (somebody who walks home in the day, from the yard and not from the room itself, to a home that has a room)
  const [who, r, at] = world.people.flatMap(({ id }) => {
    const l = s.lists[id]
    const m = l.find((q, k) => k > 0 && q.way && rooms.some((o) => o.home === q.site && !inRoom(o, ...q.way![0])) && !read(l, q.from + 0.5).hidden)
    return m ? [[id, rooms.find((o) => o.home === m.site)!, arrives(m)] as const] : []
  })[0]
  const sill = doorsOf(plan).get(r.home)?.sill ?? 0
  for (const open of [null, r.house]) {
    const body = bones(who, 3)
    const play = new Play(world, new Map([[who, body]]))
    play.rooms = rooms
    play.open = open
    play.leaves = doorsOf(plan)
    const leaf: number[] = []
    play.opens = (door, o) => void (door === r.home && leaf.push(o))
    play.show(s)
    let [most, inside, drawnIn, high] = [0, 0, 0, 0]
    for (let t = at - 9; t < at + 0.4; t += 1 / 30) {
      play.step(t, 1 / 30)
      const { x, y, z } = body.p.root!.position
      const near = Math.hypot(x - r.door[0], z - r.door[1])
      if (near < 0.3) most = Math.max(most, leaf.at(-1) ?? 0)
      high = Math.max(high, y)
      if (!inRoom(r, x, z) || read(s.lists[who], t).hidden) continue
      inside++
      if (play.drawn(who)) drawnIn++
    }
    expect(inside, 'they walk in the room').toBeGreaterThan(10)
    // (home is behind the inner door, or over the cut edge: they go on to it, seen in the open home, and are gone there)
    const spot = world.sites.find((o) => o.id === r.home)!
    let [went, last] = [0, 9]
    for (let t = at + 0.4; t < at + 4; t += 1 / 30) {
      play.step(t, 1 / 30)
      if (play.between(who) === null) continue
      went++
      expect(play.drawn(who), 'on the way out of sight').toBe(!!open)
      last = Math.hypot(body.p.root!.position.x - spot.at[0], body.p.root!.position.z - spot.at[1])
    }
    expect(went).toBeGreaterThan(3)
    expect(last, 'gone where the spot says').toBeLessThan(0.12)
    expect(play.drawn(who)).toBe(false)
    if (open) {
      // (the room is seen: no leaf of the house is there to open, and they are drawn all the way)
      expect(leaf.filter((o) => o > 0)).toEqual([])
      expect(drawnIn).toBe(inside)
    } else {
      expect(most, 'the leaf in the doorway').toBeGreaterThan(0.9)
      expect(leaf.at(-1), 'shut behind them').toBe(0)
      expect(drawnIn).toBe(0)
      if (sill > 0.05) expect(high, 'up the steps').toBeGreaterThan(sill * 0.9)
    }
  }
  // (the rules of it, bare)
  expect(ajarFor(r, [])).toBe(0)
  expect(ajarFor(r, [r.door])).toBe(1)
  expect(ajarFor(r, [[r.door[0] + 1.3, r.door[1]]])).toBe(0)
  expect(stepUp(r, 0.4, ...r.at)).toBe(0)
})
