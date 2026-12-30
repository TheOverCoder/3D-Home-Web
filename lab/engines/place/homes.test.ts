import * as THREE from 'three'
import { Shape } from '../../../src/lib/sculpt'
import { expect, test } from 'vitest'
import { settled, surprise } from '../base/engine'
import { furnish, room } from '../furniture/room'
import { ALL } from '../life/events'
import { PEOPLE } from '../life/lives'
import { worldOf } from '../life/of-place'
import { roomsOf, type RoomIn } from '../life/rooms'
import place from './engine'
import { Homes, lamplit } from './homes'
import type { PlaceStage } from './stage'

test('an open room by its own lamps: its things glow their own colours, and the day in its windows does not shine', () => {
  const v = room.settle!({ ...surprise(room, 4).values, room: 'living', shape: 'plain', entry: 'back', season: 'none' })
  const r = furnish(v, 4, undefined, { fit: [5, 4], home: true, apart: true })
  const [inside, wall] = [r.b.done(6, false), r.walls!.back!.done(6, false)]
  // (there is a window's picture in the wall, glowing as the furniture engine makes it: in the room's light it does not)
  const glows = (t: typeof wall) =>
    Object.values(t.parts)
      .filter((p) => p.material?.glow === 1.5)
      .reduce((n, p) => n + p.shape.i.length, 0)
  expect(glows(wall)).toBeGreaterThan(0)
  expect(glows(lamplit(wall, (_x, _y, z) => z > -r.hz + 0.004))).toBe(0)
  for (const p of Object.values(lamplit(inside).parts)) expect(p.material?.glow).toBeGreaterThan(0)
  // (a lamp on that wall, a hand out into the room, is lit all the same, and the window beside it is not)
  const lamp = new Shape().add(wall.parts.glow.shape.clone().place([0, 0, 0.1]))
  const both = lamplit({ ...wall, parts: { ...wall.parts, glow: { ...wall.parts.glow, shape: wall.parts.glow.shape.clone().add(lamp) } } }, (_x, _y, z) => z > -r.hz + 0.004)
  expect(both.parts['glow lamp'].material?.glow).toBe(1.5)
  expect(both.parts['glow lamp'].shape.i.length).toBe(lamp.i.length)
  expect(both.parts.glow.material?.glow).toBeUndefined()
  // (and nothing but the materials is another: the same shapes)
  expect(Object.values(lamplit(inside).parts).map((p) => p.shape)).toEqual(Object.values(inside.parts).map((p) => p.shape))
})

const town = () => {
  const n = 1
  const plan = place.make(settled(place, { ...surprise(place, n, { style: 'town' }).values, life: true, houses: 5, people: 0, hour: 'day', square: true, years: 0, neglect: 0, where: 'town' }), n)
  const got = worldOf(n, plan, ALL, PEOPLE, true)
  // (a stage that stands nothing: what is counted is how often it is asked to)
  const rooms = roomsOf(got.world!)
  // (a stage that stands nothing: what is counted is how often it is asked to)
  const stage = {
    plan,
    root: new THREE.Group(),
    apart: new Set<string>(),
    weather: { dry: null as { at: readonly [number, number]; top: number } | null },
    stood: 0,
    *standing(p: typeof plan) {
      yield
      stage.plan = p
      stage.stood++
    },
  }
  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 500)
  return { plan, rooms, stage, cam, homes: new Homes(stage as unknown as PlaceStage, rooms) }
}
/** the camera over a room, looking down on its middle: a press in the middle of the picture is on it */
const over = (cam: THREE.Camera, r: RoomIn) => {
  cam.position.set(r.at[0], 30, r.at[1] + 0.01)
  cam.lookAt(r.at[0], 0, r.at[1])
  cam.updateMatrixWorld()
}

test('a press on a house opens its home and a press on the open one shuts it; shut by hand it stays shut though the one gone with is in it', () => {
  const { rooms, cam, homes } = town()
  const [r] = rooms
  const inside = { x: r.at[0], z: r.at[1] }
  over(cam, r)
  expect(homes.press(cam, 0, 0)).toBe(true)
  homes.step(cam, null)
  expect(homes.open).toBe(r.house)
  expect(homes.press(cam, 0, 0)).toBe(true)
  homes.step(cam, null)
  expect(homes.open).toBe(null)
  // (whoever is gone with walks in: it opens by itself; shut, it stays so while they are in, and opens when they come again)
  homes.step(cam, inside)
  homes.step(cam, inside)
  expect(homes.open).toBe(r.house)
  homes.shut()
  for (let k = 0; k < 3; k++) homes.step(cam, inside)
  expect(homes.open).toBe(null)
  homes.step(cam, null)
  homes.step(cam, inside)
  homes.step(cam, inside)
  expect(homes.open).toBe(r.house)
})

test('a home opens and shuts without the place being stood again: only its house is taken away and put back', () => {
  const { rooms, cam, homes, stage } = town()
  /** how much stands of the houses that have a room */
  const drawn = () => {
    let n = 0
    stage.root.getObjectByName('houses')?.traverse((o) => (n += (o as THREE.Mesh).geometry?.getAttribute('position').count ?? 0))
    return n
  }
  while (!homes.ready) homes.step(cam, null)
  // (the stage stood the place once more, without the houses that have a room: they are named to it)
  expect(stage.stood).toBe(1)
  expect([...stage.apart].sort()).toEqual(rooms.map((r) => r.house).sort())
  const all = drawn()
  expect(all).toBeGreaterThan(0)
  homes.show(rooms[0].house)
  expect(homes.open).toBe(rooms[0].house)
  const less = drawn()
  expect(less).toBeLessThan(all)
  homes.show(rooms[1].house)
  expect(homes.open).toBe(rooms[1].house)
  // (and no rain falls into the open one: the weather is told its box)
  homes.step(cam, null)
  expect(stage.weather.dry?.at).toEqual(rooms[1].at)
  expect(stage.weather.dry?.top).toBeGreaterThan(2)
  homes.show(null)
  homes.step(cam, null)
  expect(stage.weather.dry).toBe(null)
  expect(drawn()).toBe(all)
  expect(stage.stood).toBe(1)
})
