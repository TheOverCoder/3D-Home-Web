// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LAMPS, PICKUPS, type Vec3 } from '../data/layout'
import { farm, resetFarm } from '../farm/state'
import { registerInteractable } from '../lib/interaction'
import { useHome } from '../store'
import { movePieceTo, putAway, turnPiece } from './actions'
import { HOSTED, footprint, onHost, type HomeLayout, type HomePiece } from './layout'

// What decorating does to the house with what goes along (src/home/actions.ts): a thing to pick up that stands on a piece
// (the notebook on the desk, the gift on the bed) goes where the piece goes, turned with it, and comes down to the floor
// when the piece is put away; a lamp HOSTED by a piece follows it (src/home/layout.ts, onHost: what src/scene/Lamps.tsx
// draws). Only a move that fits happens, and then only what stood on the piece moves.

const piece = (id: string) => farm.home.pieces.find((p) => p.id === id)!
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x))
const items = () => useHome.getState().items
const posOf = (id: string) => items()[id].pos
const lamp = (id: string) => LAMPS.find((l) => l.id === id)!
/** Where a lamp HOSTED by a piece stands now (null: its piece is put away). */
const lampAt = (id: string) => onHost(farm.home, HOSTED[id], lamp(id).position[0], lamp(id).position[2])
const middle = (p: HomePiece) => {
  const r = footprint(p)
  return [(r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2] as const
}
/** Whether a point on the floor plan is on a piece's top (within its footprint). */
const onTop = (p: HomePiece, x: number, z: number) => {
  const r = footprint(p)
  return x >= r.minX - 1e-9 && x <= r.maxX + 1e-9 && z >= r.minZ - 1e-9 && z <= r.maxZ + 1e-9
}

let unregister: (() => void) | null = null

beforeEach(() => {
  localStorage.clear()
  resetFarm()
  useHome.setState({ items: Object.fromEntries(PICKUPS.map((p) => [p.id, { pos: p.position, rev: 0 }])), carrying: null })
})

afterEach(() => {
  unregister?.()
  unregister = null
})

describe('a piece moved or turned, and what stands on it', () => {
  it('moved, the notebook on the desk and the desk’s lamp go along by as much', () => {
    expect(movePieceTo('desk', { x: -3.0, z: -5.45, rot: 0 })).toEqual({ ok: true })
    expect(piece('desk')).toMatchObject({ x: -3.0, z: -5.45, rot: 0 })
    // half a metre east, a hair up so it lies on the top again
    const [x, y, z] = posOf('item-book')
    expect([x, y, z]).toEqual([expect.closeTo(-2.4), expect.closeTo(0.83), expect.closeTo(-5.2)])
    expect(items()['item-book'].rev).toBe(1)
    const [lx, lz] = lampAt('lamp-desk')!
    expect([lx, lz]).toEqual([expect.closeTo(-3.8), expect.closeTo(-5.35)])
  })

  it('turned about, what stands on it turns with it: the far corner of the desk’s top is the near one', () => {
    // the desk from the studio's north wall to the middle of the room, turned half round: the notebook 60 cm east and
    // 25 cm south of its middle is now as far west and north of it
    expect(movePieceTo('desk', { x: -3.5, z: -2.5, rot: 2 })).toEqual({ ok: true })
    const [x, , z] = posOf('item-book')
    expect([x, z]).toEqual([expect.closeTo(-3.5 - 0.6), expect.closeTo(-2.5 - 0.25)])
    const [lx, lz] = lampAt('lamp-desk')!
    expect([lx, lz]).toEqual([expect.closeTo(-3.5 + 0.8), expect.closeTo(-2.5 - 0.1)])
  })

  it('every pickup and lamp HOSTED by a piece goes where it goes, and stays on its top', () => {
    const to: Record<string, [number, number, number]> = { desk: [-3.5, -2.5, 1], bed: [4.0, 3.0, 0], nightstand: [2.5, 5.6, 0], 'floor-lamp': [-1.5, 1.5, 0] }
    const hosts = new Set(Object.values(HOSTED))
    expect([...hosts].sort()).toEqual(Object.keys(to).sort())
    const pickups = new Set(PICKUPS.map((p) => p.id))
    for (const [host, [x, z, rot]] of Object.entries(to)) {
      const before = piece(host)
      const [bx, bz] = middle(before)
      expect(movePieceTo(host, { x, z, rot }), host).toEqual({ ok: true })
      const after = piece(host)
      const [ax, az] = middle(after)
      for (const [id, h] of Object.entries(HOSTED)) {
        if (h !== host) continue
        const was = pickups.has(id) ? PICKUPS.find((p) => p.id === id)!.position : lamp(id).position
        const [nx, nz] = pickups.has(id) ? [posOf(id)[0], posOf(id)[2]] : lampAt(id)!
        // on its piece's top as before, as far from its middle
        expect(onTop(after, nx, nz), `${id} on the ${host}`).toBe(true)
        expect(Math.hypot(nx - ax, nz - az), id).toBeCloseTo(Math.hypot(was[0] - bx, was[2] - bz))
        expect(Math.hypot(nx - was[0], nz - was[2]), `${id} moved`).toBeGreaterThan(0.1)
      }
    }
  })

  it('what is not on it stays: the gift on the bed, the mug on the island, a notebook on the floor under it, one in your hands', () => {
    const before = clone(items())
    // the notebook put down on the floor under the desk: not on it
    useHome.getState().placeItem('item-book', [-2.9, 0.1, -5.2])
    movePieceTo('desk', { x: -3.0, z: -5.45, rot: 0 })
    expect(posOf('item-book')).toEqual([-2.9, 0.1, -5.2])
    expect(items()['item-gift']).toEqual(before['item-gift'])
    expect(items()['item-mug']).toEqual(before['item-mug'])
    // the gift carried in your hands while its bed moves
    useHome.setState({ carrying: 'item-gift' })
    expect(movePieceTo('bed', { x: 4.0, z: 3.0, rot: 0 })).toEqual({ ok: true })
    expect(items()['item-gift']).toEqual(before['item-gift'])
  })

  it('goes by where a pickup is now (its interactable’s point), before where it was put down', () => {
    // the notebook's saved place is out on the floor of the hall, but it is on the desk now
    useHome.getState().placeItem('item-book', [0, 0.1, 0])
    unregister = registerInteractable({ id: 'item-book', label: 'Pick up the notebook', position: { x: -2.9, y: 0.82, z: -5.2 }, radius: 1, run: () => {} })
    movePieceTo('desk', { x: -3.0, z: -5.45, rot: 0 })
    const [x, y, z] = posOf('item-book')
    expect([x, y, z]).toEqual([expect.closeTo(-2.4), expect.closeTo(0.83), expect.closeTo(-5.2)])
  })

  it('a move that does not fit moves nothing, and nothing goes along', () => {
    const home: HomeLayout = clone(farm.home)
    const before = clone(items())
    // onto the bookshelf
    expect(movePieceTo('desk', { x: -6.5, z: -3, rot: 1 }).ok).toBe(false)
    expect(movePieceTo('counter', { x: 3.3, z: -4, rot: 0 })).toEqual({ ok: false, reason: 'Built in' })
    expect(movePieceTo('ghost', { x: 0, z: 0, rot: 0 })).toEqual({ ok: false, reason: 'Not in the house' })
    expect(farm.home).toEqual(home)
    expect(items()).toEqual(before)
  })

  it('a turn is a quarter turn where it stands, either way; one that does not fit turns nothing', () => {
    expect(turnPiece('pouf')).toEqual({ ok: true })
    expect(piece('pouf')).toMatchObject({ x: -4.95, z: 3.35, rot: 1 })
    expect(turnPiece('pouf', -1)).toEqual({ ok: true })
    expect(turnPiece('pouf', -1)).toEqual({ ok: true })
    expect(piece('pouf').rot).toBe(3)
    // the bed turned where it stands would lie on the nightstand: neither it nor the gift on it moves
    const home = clone(farm.home)
    const gift = clone(items()['item-gift'])
    expect(turnPiece('bed')).toEqual({ ok: false, reason: 'On the nightstand' })
    expect(farm.home).toEqual(home)
    expect(items()['item-gift']).toEqual(gift)
    expect(turnPiece('ghost')).toEqual({ ok: false, reason: 'Not in the house' })
  })

  it('turned where it stands, what is on it stays on its top, as far from its middle', () => {
    movePieceTo('desk', { x: -3.5, z: -2.5, rot: 0 })
    const [bx, , bz] = posOf('item-book')
    expect(turnPiece('desk')).toEqual({ ok: true })
    const [x, , z] = posOf('item-book')
    expect(onTop(piece('desk'), x, z)).toBe(true)
    expect(Math.hypot(x + 3.5, z + 2.5)).toBeCloseTo(Math.hypot(bx + 3.5, bz + 2.5))
    expect(Math.hypot(x - bx, z - bz)).toBeGreaterThan(0.1)
  })
})

describe('a piece put away', () => {
  it('goes into storage; what stood on it comes down to the floor where it was, and its lamp goes with it', () => {
    const before = clone(items())
    expect(putAway('desk')).toBe(true)
    expect(farm.home.pieces.some((p) => p.id === 'desk')).toBe(false)
    expect(farm.home.stored).toEqual(['desk'])
    const was = PICKUPS.find((p) => p.id === 'item-book')!.position
    expect(posOf('item-book')).toEqual([was[0], 0.15, was[2]] as Vec3)
    expect(lampAt('lamp-desk')).toBeNull()
    expect(items()['item-gift']).toEqual(before['item-gift'])
    expect(items()['item-mug']).toEqual(before['item-mug'])
  })

  it('what is built in, a screen, and what is not there are never put away; nothing moves', () => {
    const home = clone(farm.home)
    const before = clone(items())
    for (const id of ['counter', 'island', 'screen-office', 'ghost']) expect(putAway(id), id).toBe(false)
    expect(farm.home).toEqual(home)
    expect(items()).toEqual(before)
  })
})
