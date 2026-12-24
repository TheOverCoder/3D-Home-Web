// @vitest-environment happy-dom
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { WALK_INS } from '../data/buildings'
import { DOOR, LAMPS } from '../data/layout'
import { defaultShell, doorwaysOf, hingedDoorOf } from '../home/shell'
import { BEDS, BED_BOX, BED_REACH } from '../farm/data'
import { bedBox, bedSpot, bedStage, bedsNear, resetFarm } from '../farm/state'
import { useHome, type Confirm, type Nearby, type Panel } from '../store'
import {
  aimPointOf,
  allInteractables,
  dropPosition,
  findActions,
  findFar,
  findNearest,
  findStatus,
  findTag,
  groundDistance,
  guideTo,
  holdOffer,
  inReach,
  interactable,
  keepOffer,
  KEPT_MS,
  PUT_DOWN,
  REACH_GRACE,
  registerInteractable,
  tagOf,
  triggerInteraction,
  useInteractable,
  type Idle,
  type InteractableDef,
  type Verb,
  type ViewRay,
} from './interaction'
import { look, stepTurn, stopTurn, turning } from './look'
import { playerState, type Point3 } from './playerState'
import { stopWalk, useWalk, walkTo } from './route/walking'
import { useStick } from './stick'

// The action button's engine (src/lib/interaction.ts; CLAUDE.md, "Farm actions"), on plain things registered as the
// scene registers them: what is offered (only what one press does here, within reach measured on the ground from the
// edge of a thing's footprint, the thing looked at first, every like thing once), what is a status instead, the tag on
// the thing looked at, what goes on the compass, and what a press does. No browser: a bed's reach, which
// tests/e2e/10-smart-farm holds in one, is held here in milliseconds.

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const off: (() => void)[] = []
/** The ids of the things pressed, in order. */
let pressed: string[] = []

/** Puts a thing on the map as the scene would: its id (its words too, unless given), where it stands on the ground, a
 *  reach of a metre, and a press that is counted. */
function put(id: string, x: number, z: number, more: Partial<InteractableDef> = {}): InteractableDef {
  const def: InteractableDef = { id, label: id, position: { x, y: 0, z }, radius: 1, run: () => pressed.push(id), ...more }
  off.push(registerInteractable(def))
  return def
}
const at = (x: number, z: number): Point3 => ({ x, y: 0, z })
const ids = (offers: Nearby[]) => offers.map((o) => o.id)
/** The view from (x, z) on the ground, along `yaw` (0 looks north, to −z; π south, to +z), level: things here stand on
 *  the ground too, so what is straight ahead is in the middle of the view. */
const view = (x: number, z: number, yaw: number): ViewRay => ({ origin: at(x, z), dir: { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) } })
const NORTH = 0
const SOUTH = Math.PI
/** First person looking up at the sky from (x, z): at nothing on the ground. */
const sky = (x: number, z: number): ViewRay => ({ origin: at(x, z), dir: { x: 0, y: 1, z: 0 } })

/** The game's own state as a new page has it: on the farm, nothing open, nothing carried, in first person. */
const quiet = () =>
  useHome.setState({
    map: null,
    view: 'first',
    panel: null,
    confirm: null,
    screen: null,
    settingsOpen: false,
    editing: false,
    decorating: false,
    nearby: null,
    actions: [],
    carrying: null,
    guide: null,
  })

beforeEach(() => {
  pressed = []
  quiet()
  look.yaw = SOUTH
  look.pitch = 0
  stopTurn()
  Object.assign(playerState.position, { x: 0, y: 0, z: 0 })
  Object.assign(playerState.facing, { x: 0, y: 0, z: 1 })
})
afterEach(() => {
  off.splice(0).forEach((f) => f())
  quiet()
  holdOffer(null)
})

describe('reach is measured on the ground (groundDistance, inReach)', () => {
  it('from a thing’s position, or from the nearest point of its footprint’s edge (inside it: none)', () => {
    expect(groundDistance(3, 4, { x: 0, z: 0 })).toBe(5)
    const box = { x: 2, z: 1 }
    // off its end, off its side, off a corner, and standing on it
    expect(groundDistance(3, 0, { x: 0, z: 0 }, box)).toBeCloseTo(1)
    expect(groundDistance(0, -1.5, { x: 0, z: 0 }, box)).toBeCloseTo(0.5)
    expect(groundDistance(5, 5, { x: 0, z: 0 }, box)).toBeCloseTo(5)
    expect(groundDistance(1, 0.5, { x: 0, z: 0 }, box)).toBe(0)
    // round where it stands, not round the world's middle
    expect(groundDistance(13, 10, { x: 10, z: 10 }, box)).toBeCloseTo(1)
  })

  it('a long thing is as near from its end as from its side: within its radius of the edge, less a margin asked for', () => {
    const long = put('long', 0, 0, { box: { x: 2, z: 0.5 } })
    expect(inReach(long, at(2.9, 0))).toBe(true)
    expect(inReach(long, at(3.1, 0))).toBe(false)
    expect(inReach(long, at(0, 1.4))).toBe(true)
    expect(inReach(long, at(0, -1.6))).toBe(false)
    // with 0.2 m to spare
    expect(inReach(long, at(2.9, 0), 0.2)).toBe(false)
    expect(inReach(long, at(2.7, 0), 0.2)).toBe(true)
  })

  it('never over the garden’s fence: a thing on the lane is out of reach from the garden however near, unless it says so', () => {
    // the lane runs outside the fence from z = 13
    const stall = put('stall', 3, 13.5, { radius: 2 })
    expect(inReach(stall, at(3, 12.5))).toBe(false)
    expect(inReach(stall, at(3, 14.5))).toBe(true)
    // the line at the gate is served over the fence: it is in reach from the garden as well (`spaces`)
    const line = put('line', -3, 13.5, { radius: 2, spaces: ['out'] })
    expect(inReach(line, at(-3, 12.5))).toBe(true)
  })
})

describe('what the button offers (findActions)', () => {
  it('only what is within reach of where you stand, measured from the edge of its footprint', () => {
    put('near', 0, 0)
    put('far', 5, 0)
    put('long', 0, 6, { box: { x: 3, z: 0.4 } })
    expect(ids(findActions(at(0.5, 0)))).toEqual(['near'])
    expect(ids(findActions(at(5.9, 0)))).toEqual(['far'])
    expect(ids(findActions(at(6.1, 0)))).toEqual([])
    // the long thing from off its far end: 3.9 m from its middle, 0.9 m from its edge
    expect(ids(findActions(at(3.9, 6)))).toEqual(['long'])
    expect(ids(findActions(at(4.1, 6)))).toEqual([])
  })

  it('nothing switched off, and nothing that only tells how long (a status: verb wait) — that one is findStatus’s', () => {
    put('off', 0, 0.2, { enabled: () => false, icon: { verb: 'pick' } })
    put('growing', 0, 0.3, { icon: { verb: 'wait', item: 'lettuce', seconds: 40 } })
    put('ripe', 0, 0.6, { icon: () => ({ verb: 'pick', item: 'carrot', count: 2 }) })
    expect(ids(findActions(at(0, 0)))).toEqual(['ripe'])
    expect(findStatus(at(0, 0))?.id).toBe('growing')
    // as many as asked for (three by default), and the first alone
    expect(findNearest(at(0, 0))?.id).toBe('ripe')
  })

  it('looking at nothing, what you came for first: something to take, then what needs looking after, then the rest, the nearer first among likes', () => {
    put('talk', 0, 0.1, { icon: { verb: 'talk' } })
    put('make', 0, 0.2, { icon: { verb: 'make', item: 'flour' } })
    put('water', 0, 0.6, { icon: { verb: 'water', item: 'lettuce' } })
    put('pick far', 0, 0.9, { icon: { verb: 'pick', item: 'egg' } })
    put('pick near', 0, -0.8, { icon: { verb: 'shear', item: 'wool' } })
    // (no picture: taken as something to take)
    put('bare', 0.95, 0)
    expect(ids(findActions(at(0, 0), sky(0, 0)))).toEqual(['pick near', 'pick far', 'bare'])
    expect(ids(findActions(at(0, 0), sky(0, 0), { max: 6 }))).toEqual(['pick near', 'pick far', 'bare', 'water', 'make', 'talk'])
    expect(findActions(at(0, 0), sky(0, 0)).every((o) => o.reach)).toBe(true)
    // third person: the nearest first (it is the one you stand at), then the rest the same way; none of them with a side
    // or marked as offered for its reach alone (nothing turns you in third person)
    expect(ids(findActions(at(0, 0)))).toEqual(['talk', 'pick near', 'pick far'])
    expect(findActions(at(0, 0))[1]).toEqual({ id: 'pick near', label: 'pick near', icon: { verb: 'shear', item: 'wool' } })
  })

  it('in first person the thing looked at comes first, whatever is readier or nearer; the rest are offered for their reach, each on its side', () => {
    put('door', 0, 0.9, { icon: { verb: 'door' } })
    put('nest', 0.8, 0, { icon: { verb: 'pick', item: 'egg' } })
    put('mill', 0, -0.5, { icon: { verb: 'make', item: 'flour' } })
    put('tap', -0.7, 0, { icon: { verb: 'water' } })
    look.yaw = SOUTH
    const offers = findActions(at(0, 0), view(0, 0, SOUTH))
    expect(offers.map((o) => [o.id, o.side, o.reach])).toEqual([
      ['door', 'ahead', undefined],
      ['nest', 'left', true],
      ['tap', 'right', true],
    ])
    expect(ids(findActions(at(0, 0), view(0, 0, SOUTH), { max: 4 }))).toEqual(['door', 'nest', 'tap', 'mill'])
    expect(findActions(at(0, 0), view(0, 0, SOUTH), { max: 4 })[3].side).toBe('back')
    // turned to the nest, the nest is looked at; the door is then only within reach
    look.yaw = -Math.PI / 2
    expect(findActions(at(0, 0), view(0, 0, -Math.PI / 2)).map((o) => [o.id, o.reach])).toEqual([
      ['nest', undefined],
      ['tap', true],
      ['mill', true],
    ])
  })

  it('looked at but out of its reach, a thing is not offered; of two in the middle of the view the more centred wins', () => {
    put('far ahead', 0, 3, { icon: { verb: 'pick' } })
    expect(findActions(at(0, 0), view(0, 0, SOUTH))).toEqual([])
    put('ahead', 0.05, 0.9, { icon: { verb: 'talk' } })
    put('aside', 0.4, 0.8, { icon: { verb: 'pick' } })
    const offers = findActions(at(0, 0), view(0, 0, SOUTH))
    expect(offers[0]).toMatchObject({ id: 'ahead', side: 'ahead' })
    expect(offers[0].reach).toBeUndefined()
    expect(offers[1]).toMatchObject({ id: 'aside', reach: true })
    // looking away from both (north): nothing in the cone, so the readier one within reach comes first
    expect(ids(findActions(at(0, 0), view(0, 0, NORTH)))).toEqual(['aside', 'ahead'])
  })

  it('one press that does the same for several things (every ripe bed in reach) is offered once; told by same(), else by its words and picture', () => {
    const both = () => 'beds:ripe:0,1'
    put('bed-0', 0, 0.3, { label: 'Harvest 2 beds', icon: { verb: 'pick', item: 'lettuce' }, same: both })
    put('bed-1', 0, -0.35, { label: 'Harvest 2 beds', icon: { verb: 'pick', item: 'lettuce' }, same: both })
    put('bed-2', 0.5, 0, { label: 'Harvest 2 beds', icon: { verb: 'pick', item: 'lettuce' }, same: () => 'beds:ripe:2,3' })
    expect(ids(findActions(at(0, 0)))).toEqual(['bed-0', 'bed-2'])
    // with no same(): two things with the same words and picture are one offer, a different picture another
    off.splice(0).forEach((f) => f())
    put('cow-a', 0, 0.3, { label: 'Milk', icon: { verb: 'pick', item: 'milk' } })
    put('cow-b', 0, 0.4, { label: 'Milk', icon: { verb: 'pick', item: 'milk' } })
    put('cow-c', 0, 0.5, { label: 'Milk', icon: { verb: 'pick', item: 'cheese' } })
    expect(ids(findActions(at(0, 0)))).toEqual(['cow-a', 'cow-c'])
    // the thing looked at counts as offered: a like thing in reach is not offered beside it
    expect(ids(findActions(at(0, 0), view(0, 0, SOUTH)))).toEqual(['cow-a', 'cow-c'])
  })

  it('carrying something (reach off), only the thing looked at: with nothing in view, nothing (E then puts it down)', () => {
    put('lamp', 0, 0.8, { icon: { verb: 'switch' } })
    put('nest', 0.8, 0, { icon: { verb: 'pick' } })
    expect(ids(findActions(at(0, 0), view(0, 0, SOUTH), { reach: false }))).toEqual(['lamp'])
    expect(ids(findActions(at(0, 0), view(0, 0, NORTH), { reach: false }))).toEqual([])
  })

  it('never into or out of a space of its own: the lane, a walk-in building’s room — not even looked at', () => {
    put('stall', 3, 13.4, { radius: 2, icon: { verb: 'sell' } })
    // from the garden, the fence between: neither in reach nor looked at
    expect(findActions(at(3, 12.6))).toEqual([])
    expect(findActions(at(3, 12.6), view(3, 12.6, SOUTH))).toEqual([])
    // the line at the gate says it is served from the garden too
    put('line', -3, 13.4, { radius: 2, spaces: ['out'], icon: { verb: 'sell' } })
    expect(ids(findActions(at(-3, 12.6)))).toEqual(['line'])
    expect(ids(findActions(at(-3, 12.6), view(-3, 12.6, SOUTH)))).toEqual(['line'])
    // the estate office's room from the lane outside its wall, and the market's office from its hall
    const estate = WALK_INS.find((w) => w.id === 'estate')!.rooms[0]
    put('desk', 3, estate.z0 + 0.3, { radius: 2, icon: { verb: 'talk' } })
    expect(findActions(at(3, estate.z0 - 0.4), view(3, estate.z0 - 0.4, SOUTH))).toEqual([])
    expect(ids(findActions(at(3, estate.z0 + 1)))).toEqual(['desk'])
    const [hall, office] = WALK_INS.find((w) => w.id === 'market')!.rooms
    put('safe', 9, office.z0 + 0.2, { radius: 2, icon: { verb: 'watch' } })
    expect(findActions(at(9, hall.z1 - 0.2), view(9, hall.z1 - 0.2, SOUTH))).toEqual([])
    expect(ids(findActions(at(9, office.z0 + 0.6)))).toEqual(['safe'])
  })

  it('in the house: by reach only in the room you are in, and indoors or out; looked at, across a doorway or out of a window', () => {
    useHome.setState({ map: 'home' })
    // a door in the office, from the living room beside it (the wall between them runs along z = 0)
    put('door', -3, -0.3, { icon: { verb: 'door' } })
    expect(findActions(at(-3, 0.3), sky(-3, 0.3))).toEqual([])
    expect(ids(findActions(at(-3, 0.3), view(-3, 0.3, NORTH)))).toEqual(['door'])
    expect(ids(findActions(at(-3, -0.6), sky(-3, -0.6)))).toEqual(['door'])
    // the garden door's outside (the house's south wall at z = 6), from the living room
    put('chair', -1.2, 6.4, { icon: { verb: 'talk' } })
    expect(findActions(at(-1.2, 5.7), sky(-1.2, 5.7))).toEqual([])
    expect(ids(findActions(at(-1.2, 5.7), view(-1.2, 5.7, SOUTH)))).toEqual(['chair'])
    // and a lamp indoors from the garden
    put('lamp', 2, 5.6, { icon: { verb: 'switch' } })
    expect(findActions(at(2, 6.5), sky(2, 6.5))).toEqual([])
    expect(ids(findActions(at(2, 5.2), sky(2, 5.2)))).toEqual(['lamp'])
    // on the farm map the same points are all outdoors: in reach of each other
    useHome.setState({ map: 'farm' })
    expect(ids(findActions(at(-3, 0.3), sky(-3, 0.3)))).toEqual(['door'])
    expect(ids(findActions(at(2, 6.5), sky(2, 6.5)))).toEqual(['lamp'])
  })

  it('in the house, third person (no view): nothing behind a wall, not even the nearest; the price tag neither', () => {
    useHome.setState({ map: 'home' })
    // the living room's floor lamp as src/scene/Lamps.tsx registers it, from the studio 1.3 m off through the wall
    // (ISSUES.md I1: it offered "Switch the light off")
    const lamp = LAMPS.find((l) => l.id === 'lamp-floor')!
    const [lx, ly, lz] = lamp.position
    put(lamp.id, lx, lz, { position: { x: lx, y: Math.min(ly, 1.1), z: lz }, aim: { x: lx, y: ly, z: lz }, radius: 1.4, icon: { verb: 'switch' } })
    expect(findActions(at(-6.3, -0.4))).toEqual([])
    // from its own room it is
    expect(ids(findActions(at(-6.3, 0.4)))).toEqual([lamp.id])
    // a price tag through the wall neither (third person takes the nearest within reach, in the same room)
    put('desk', -2, -0.5, { enabled: () => false, tag: () => ({ kind: 'price', label: 'Buy', price: 5, at: at(-2, -0.5), open: () => {} }) })
    expect(findTag(at(-2, 0.4))).toBeNull()
    expect(findTag(at(-2, -1))?.id).toBe('desk')
  })

  it('in the house, first person: a thing behind a wall is not the one you look at; through a doorway it is', () => {
    useHome.setState({ map: 'home' })
    // (ISSUES.md I4) the living room's floor lamp, looked at from the studio through the wall between them
    const lamp = LAMPS.find((l) => l.id === 'lamp-floor')!
    const [lx, ly, lz] = lamp.position
    put(lamp.id, lx, lz, { position: { x: lx, y: Math.min(ly, 1.1), z: lz }, aim: { x: lx, y: ly, z: lz }, radius: 1.4, icon: { verb: 'switch' } })
    const eye = (x: number, z: number): ViewRay => {
      const d = { x: lx - x, y: ly - 1.6, z: lz - z }
      const n = Math.hypot(d.x, d.y, d.z)
      return { origin: { x, y: 1.6, z }, dir: { x: d.x / n, y: d.y / n, z: d.z / n } }
    }
    expect(findActions(at(-6.3, -0.4), eye(-6.3, -0.4))).toEqual([])
    // from its own room, looked at: offered
    expect(ids(findActions(at(-6.3, 0.4), eye(-6.3, 0.4)))).toEqual([lamp.id])
    // a thing just past a doorway, looked at through it from the other room: offered; beside the doorway, through the
    // wall: not
    const way = doorwaysOf(defaultShell()).find((d) => d.axis === 'x' && d.at === 0)!
    const look = (x: number): ViewRay => ({ origin: { x, y: 1.6, z: -0.5 }, dir: { x: 0, y: -0.6 / Math.hypot(0.6, 1), z: 1 / Math.hypot(0.6, 1) } })
    put('stool', way.centre, 0.5, { aim: { x: way.centre, y: 1, z: 0.5 }, icon: { verb: 'pick' } })
    expect(ids(findActions(at(way.centre, -0.5), look(way.centre)))).toEqual(['stool'])
    const beside = way.centre + way.width / 2 + 0.6
    put('vase', beside, 0.5, { aim: { x: beside, y: 1, z: 0.5 }, icon: { verb: 'pick' } })
    expect(ids(findActions(at(beside, -0.5), look(beside)))).not.toContain('vase')
    // a price tag behind the wall neither
    put('desk', beside, 0.5, { enabled: () => false, tag: () => ({ kind: 'price', label: 'Buy', price: 5, at: at(beside, 0.5), open: () => {} }) })
    expect(findTag(at(beside, -0.5), look(beside))).toBeNull()
  })

  it("the kitchen's door is offered from both rooms its doorway joins, in first person and in third", () => {
    useHome.setState({ map: 'home' })
    // as src/scene/Door.tsx registers it: in the middle of its doorway (on the wall's line, the bedroom's side of it by
    // roomAt), in reach from either room (`spaces`)
    const door = hingedDoorOf(defaultShell())!
    expect(door.rooms).toEqual(['kitchen', 'bedroom'])
    const [hx, , hz] = door.hinge
    put(DOOR.id, hx + door.width / 2, hz, { aim: { x: hx + door.width / 2, y: 1.1, z: hz }, radius: 1.7, icon: { verb: 'door' }, spaces: [...door.rooms] })
    const x = hx + door.width / 2
    for (const z of [-0.6, 0.6]) {
      expect(ids(findActions(at(x, z))), `third person at z ${z}`).toEqual([DOOR.id])
      expect(ids(findActions(at(x, z), sky(x, z))), `first person, looking up, at z ${z}`).toEqual([DOOR.id])
      expect(ids(findActions(at(x, z), view(x, z, z < 0 ? SOUTH : NORTH))), `first person, looking at it, at z ${z}`).toEqual([DOOR.id])
    }
  })
})

describe('a bed’s reach (BED_REACH from its frame, BED_BOX)', () => {
  /** Bed `i` on the button as the garden registers it (src/farm/Garden.tsx): its frame, its reach, a dry bed's water. */
  const bed = (i: number) => put(`farm-bed-${i}`, bedSpot(i).x, bedSpot(i).z, { box: bedBox(i), radius: BED_REACH, label: 'Water the lettuces', icon: { verb: 'water', item: 'lettuce', count: 1 } })

  it('a bed is in reach 1.5 m from its frame, from its end as far as from its side, and just past that it is not', () => {
    resetFarm()
    const { x, z } = bedSpot(0)
    expect(bedBox(0)).toEqual(BED_BOX)
    bed(0)
    const west = x - BED_BOX.x
    // (the first bed's west end on a new farm: tests/e2e/10-smart-farm stood 1.3 m and 1.8 m off it)
    expect(west).toBeCloseTo(-3.7)
    expect(ids(findActions(at(west - 1.3, z)))).toEqual(['farm-bed-0'])
    expect(ids(findActions(at(west - 1.8, z)))).toEqual([])
    expect(ids(findActions(at(west - BED_REACH + 0.02, z)))).toEqual(['farm-bed-0'])
    expect(ids(findActions(at(west - BED_REACH - 0.02, z)))).toEqual([])
    // off its long side, and off a corner (1.45 m away on the diagonal), as far
    const south = z + BED_BOX.z
    expect(ids(findActions(at(x, south + BED_REACH - 0.02)))).toEqual(['farm-bed-0'])
    expect(ids(findActions(at(x, south + BED_REACH + 0.02)))).toEqual([])
    const d = 1.45 / Math.SQRT2
    expect(ids(findActions(at(west - d, south + d)))).toEqual(['farm-bed-0'])
    expect(ids(findActions(at(west - d - 0.05, south + d + 0.05)))).toEqual([])
  })

  it('every like bed one press does (bedsNear) is every bed the button has in reach from there: one measure', () => {
    resetFarm()
    const built = BEDS.map((_, i) => i).filter((i) => bedStage(i) === 'empty')
    expect(built.length).toBeGreaterThan(2)
    const defs = built.map(bed)
    let checked = 0
    // standing anywhere round the beds, in steps of a quarter metre
    const xs = built.map((i) => bedSpot(i).x)
    const zs = built.map((i) => bedSpot(i).z)
    for (let px = Math.min(...xs) - 3; px <= Math.max(...xs) + 3; px += 0.25) {
      for (let pz = Math.min(...zs) - 3; pz <= Math.max(...zs) + 3; pz += 0.25) {
        const inIt = built.filter((_, k) => inReach(defs[k], at(px, pz)))
        for (const i of inIt) {
          expect(
            bedsNear(i, 'empty', px, pz).sort((a, b) => a - b),
            `bed ${i} from (${px}, ${pz})`,
          ).toEqual(inIt)
          checked++
        }
      }
    }
    expect(checked).toBeGreaterThan(100)
  })
})

describe('what is on its way (findStatus)', () => {
  it('the nearest status within reach, the one looked at before it, with what it still needs as pictures', () => {
    put('oven', 0, 0.8, { icon: { verb: 'wait', item: 'lemon_cake', seconds: 30 }, needs: () => [{ item: 'egg', count: 2 }] })
    put('bed', 0.3, 0, { icon: { verb: 'wait', item: 'lettuce', seconds: 12 }, needs: () => [] })
    expect(findStatus(at(0, 0))).toEqual({ id: 'bed', label: 'bed', icon: { verb: 'wait', item: 'lettuce', seconds: 12 } })
    expect(findStatus(at(0, 0), view(0, 0, SOUTH))).toEqual({ id: 'oven', label: 'oven', icon: { verb: 'wait', item: 'lemon_cake', seconds: 30 }, needs: [{ item: 'egg', count: 2 }] })
  })

  it('none out of reach, switched off, over the fence, or for an action', () => {
    put('far', 0, 3, { icon: { verb: 'wait' } })
    put('off', 0, 0.2, { icon: { verb: 'wait' }, enabled: () => false })
    put('action', 0, 0.2, { icon: { verb: 'pick' } })
    put('lane', 0, 13.3, { icon: { verb: 'wait' } })
    expect(findStatus(at(0, 0))).toBeNull()
    expect(findStatus(at(0, 12.8))).toBeNull()
  })
})

describe('the tag on the thing looked at (findTag)', () => {
  const price = (label: string, n: number) => () => ({ kind: 'price' as const, label, price: n, at: at(0, 0), open: () => pressed.push(`open ${label}`) })

  it('the price tag of the thing looked at, even when it offers nothing on the button (a plot to build)', () => {
    put('plot', 0, 0.8, { enabled: () => false, tag: price('Build a bed', 30) })
    expect(findActions(at(0, 0), view(0, 0, SOUTH))).toEqual([])
    const found = findTag(at(0, 0), view(0, 0, SOUTH))
    expect(found?.id).toBe('plot')
    expect(found?.tag).toMatchObject({ kind: 'price', price: 30 })
    found!.tag.open()
    expect(pressed).toEqual(['open Build a bed'])
    expect(tagOf('plot')?.label).toBe('Build a bed')
    expect(tagOf('nothing here')).toBeNull()
  })

  it('none when the thing looked at carries none, even with a tagged thing beside it; none out of the view, of reach, or over the fence', () => {
    put('lamp', 0, 0.8, { tag: () => null })
    put('bed', 0.3, 0.7, { tag: price('Bed', 5) })
    expect(findTag(at(0, 0), view(0, 0, SOUTH))).toBeNull()
    // looking north: nothing in the view
    expect(findTag(at(0, 0), view(0, 0, NORTH))).toBeNull()
    off.splice(0).forEach((f) => f())
    put('field', 0, 2.5, { tag: price('Field', 500) })
    expect(findTag(at(0, 0), view(0, 0, SOUTH))).toBeNull()
    put('over the fence', 3, 13.4, { radius: 2, tag: price('Stall', 40) })
    expect(findTag(at(3, 12.6), view(3, 12.6, SOUTH))).toBeNull()
  })

  it('of two things back to back, the tag of the one you stand in front of — never the one behind it, however well it is aimed at', () => {
    // two places of a shelf island, seen from the north: the far one's aim point is the better centred
    let side: 'north' | 'south' = 'north'
    put('near face', 0, 0.6, { radius: 2, front: () => side === 'north', tag: price('Near', 1) })
    put('far face', 0, 1.0, { radius: 2, front: () => side === 'south', tag: price('Far', 2) })
    expect(findTag(at(0, 0), view(0, 0, SOUTH))?.id).toBe('near face')
    side = 'south'
    expect(findTag(at(0, 0), view(0, 0, SOUTH))?.id).toBe('far face')
  })

  it('a thing switched off with no tag is passed over; third person takes the nearest within reach', () => {
    put('off', 0, 0.2, { enabled: () => false })
    put('gear', 0.5, 0, { tag: () => ({ kind: 'gear', label: 'What this bed grows', at: at(0, 0), open: () => {} }) })
    put('price', 0, -0.9, { tag: price('Build', 30) })
    expect(findTag(at(0, 0))?.id).toBe('gear')
  })
})

describe('the compass (findFar)', () => {
  const ready = (item: string, count: number, alert?: boolean) => () => ({ item, count, ...(alert ? { alert } : {}) })

  it('what is ready and out of reach: one mark a good, counted together, pointing at the nearest, the nearest first', () => {
    put('cow-0', 10, 0, { radius: 2, ready: ready('milk', 3) })
    put('cow-1', 6, 0, { radius: 2, ready: ready('milk', 2) })
    put('nest', 0, 4, { radius: 2, ready: ready('egg', 6) })
    expect(findFar(at(0, 0))).toEqual([
      { id: 'nest', item: 'egg', count: 6, d: 4 },
      { id: 'cow-1', item: 'milk', count: 5, d: 6 },
    ])
  })

  it('not what is in reach (that is the button’s), switched off, not ready, or ready with none', () => {
    put('near', 1.5, 0, { radius: 2, ready: ready('lemon', 8) })
    put('off', 9, 0, { enabled: () => false, ready: ready('egg', 6) })
    put('growing', 8, 0, { ready: () => null })
    put('empty', 7, 0, { ready: ready('milk', 0) })
    put('no ready', 6, 0)
    expect(findFar(at(0, 0))).toEqual([])
    // walked away from the near one, it is on the compass again
    expect(findFar(at(-3, 0)).map((m) => m.id)).toEqual(['near'])
  })

  it('in reach by distance but over the fence, it is on the compass; a building that needs you is marked as such', () => {
    put('stall', 3, 13.4, { radius: 2, ready: ready('cloth', 2) })
    put('barn', 0, 3, { ready: ready('barn', 1, true) })
    expect(findFar(at(3, 12.6))).toEqual([
      { id: 'stall', item: 'cloth', count: 2, d: expect.closeTo(0.8) },
      { id: 'barn', item: 'barn', count: 1, d: expect.closeTo(Math.hypot(3, 9.6)), alert: true },
    ])
  })
})

describe('the compass with nothing ready (findFar, idle)', () => {
  const idle = (kind: Idle['kind'], item: string, name: string) => () => ({ kind, item, name })
  const marks = (x = 0, z = 0) => findFar(at(x, z), { idle: true })

  it('what could be started: the nearest of each kind, with its words and no count of its own, the nearest first', () => {
    put('bed-0', 9, 0, { idle: idle('water', 'dry-beds', 'Dry beds') })
    put('bed-1', 4, 0, { idle: idle('water', 'dry-beds', 'Dry beds') })
    put('mill', 6, 0, { idle: idle('work', 'work-mill', 'The mill can work') })
    put('loom', 0, 7, { idle: idle('work', 'work-loom', 'The loom can work') })
    put('office', 0, 3, { idle: () => null })
    expect(marks()).toEqual([
      { id: 'bed-1', item: 'dry-beds', count: 1, d: 4, name: 'Dry beds', idle: true },
      { id: 'mill', item: 'work-mill', count: 1, d: 6, name: 'The mill can work', idle: true },
    ])
    // only where it is asked for (the player's compass; never the welcome back's "Go there")
    expect(findFar(at(0, 0))).toEqual([])
  })

  it('never beside something ready to take, in reach or out of it; a place that only calls, or a store with no room (its goods are for making and sending), does not hold them back', () => {
    put('bed', 4, 0, { idle: idle('sow', 'empty-beds', 'Beds to sow') })
    expect(marks().map((m) => m.id)).toEqual(['bed'])
    let ready: { item: string; count: number; alert?: boolean; name?: string } | null = { item: 'egg', count: 6 }
    put('nest', 0, 0.5, { radius: 1, ready: () => ready })
    // (the nest is in reach: the button's, no mark of its own, yet something to take)
    expect(marks()).toEqual([])
    expect(marks(-5, 0).map((m) => m.id)).toEqual(['nest'])
    ready = { item: 'barn', count: 3, alert: true }
    expect(marks(-5, 0).map((m) => m.id)).toEqual(['nest', 'bed'])
    ready = { item: 'gates', count: 1, name: 'The caravan has a new challenge' }
    expect(marks(-5, 0).map((m) => m.id)).toEqual(['nest', 'bed'])
    ready = null
    expect(marks(-5, 0).map((m) => m.id)).toEqual(['bed'])
  })

  it('not one in reach (the button offers it) nor switched off; the one walked to keeps its mark past a nearer one', () => {
    put('near', 1, 0, { radius: 2, idle: idle('water', 'dry-beds', 'Dry beds') })
    put('off', 5, 0, { enabled: () => false, idle: idle('water', 'dry-beds', 'Dry beds') })
    expect(marks()).toEqual([])
    put('mill', 9, 0, { idle: idle('work', 'work-mill', 'The mill can work') })
    put('loom', 6, 0, { idle: idle('work', 'work-loom', 'The loom can work') })
    expect(marks().map((m) => m.id)).toEqual(['loom'])
    walkTo('mill')
    expect(marks().map((m) => m.id)).toEqual(['mill'])
    stopWalk('again')
    expect(marks().map((m) => m.id)).toEqual(['loom'])
  })
})

describe('pressing (triggerInteraction)', () => {
  /** What the game offers from (x, z), as the frame puts it on the button. */
  const offer = (x: number, z: number, v?: ViewRay) => useHome.getState().setActions(findActions(at(x, z), v))

  it('E presses the first offer; a touch screen’s smaller button presses its own', () => {
    put('nest', 0.5, 0, { icon: { verb: 'pick' } })
    put('mill', -0.6, 0, { icon: { verb: 'make' } })
    offer(0, 0)
    triggerInteraction()
    triggerInteraction('mill')
    expect(pressed).toEqual(['nest', 'mill'])
  })

  it('something offered for its reach turns you to it as it runs (first person), and stops walking on by itself and a walk to a mark', () => {
    put('nest', 0.8, 0, { icon: { verb: 'pick' } })
    playerState.eye.y = 1.6
    walkTo('nest')
    useStick.getState().setCruise(true)
    offer(0, 0, view(0, 0, SOUTH))
    expect(useHome.getState().nearby?.reach).toBe(true)
    triggerInteraction()
    expect(pressed).toEqual(['nest'])
    expect(useStick.getState().cruise).toBe(false)
    expect(useWalk.getState()).toMatchObject({ id: null, ended: 'used' })
    expect(turning()).toBe(true)
    for (let k = 0; k < 200 && turning(); k++) stepTurn(0.05)
    // facing +x: yaw −π/2
    expect(Math.atan2(Math.sin(look.yaw + Math.PI / 2), Math.cos(look.yaw + Math.PI / 2))).toBeCloseTo(0, 2)
  })

  it('the thing looked at does not turn you, nor does anything in third person', () => {
    put('door', 0, 0.8, { icon: { verb: 'door' } })
    put('nest', 0.8, 0, { icon: { verb: 'pick' } })
    offer(0, 0, view(0, 0, SOUTH))
    triggerInteraction()
    expect(turning()).toBe(false)
    useHome.setState({ view: 'third' })
    offer(0, 0, view(0, 0, NORTH))
    expect(useHome.getState().nearby).toMatchObject({ id: 'nest', reach: true })
    triggerInteraction()
    expect(pressed).toEqual(['door', 'nest'])
    expect(turning()).toBe(false)
  })

  it('nothing while a panel, a screen, the settings or an edit mode has your attention', () => {
    put('nest', 0.5, 0, { icon: { verb: 'pick' } })
    offer(0, 0)
    const queue: Panel = { kind: 'queue' }
    for (const busy of [{ panel: queue }, { screen: 'tv' }, { settingsOpen: true }, { editing: true }, { decorating: true }]) {
      useHome.setState({ panel: null, screen: null, settingsOpen: false, editing: false, decorating: false, ...busy })
      useHome.setState({ nearby: { id: 'nest', label: 'nest' } })
      triggerInteraction()
    }
    expect(pressed).toEqual([])
  })

  it('with a card asking first (a machine’s ingredients), a press only closes it: a second tap by mistake uses nothing up', () => {
    put('oven', 0.5, 0, { icon: { verb: 'make' } })
    offer(0, 0)
    useHome.getState().setConfirm({ id: 'oven' } as Confirm)
    triggerInteraction()
    expect(pressed).toEqual([])
    expect(useHome.getState().confirm).toBeNull()
    triggerInteraction()
    expect(pressed).toEqual(['oven'])
  })

  it('an offer gone stale (switched off, or gone) presses nothing: E then puts down what you carry, a touch button does not', () => {
    let on = true
    put('lamp', 0.5, 0, { icon: { verb: 'switch' }, enabled: () => on })
    offer(0, 0)
    on = false
    const item = Object.keys(useHome.getState().items)[0]
    useHome.setState({ carrying: item })
    triggerInteraction('lamp')
    expect(useHome.getState().carrying).toBe(item)
    const rev = useHome.getState().items[item].rev
    playerState.position.x = 2
    triggerInteraction()
    expect(pressed).toEqual([])
    expect(useHome.getState().carrying).toBeNull()
    expect(useHome.getState().items[item]).toEqual({ pos: dropPosition(), rev: rev + 1 })
    // an offer of something no longer there: the same
    useHome.setState({ carrying: item, nearby: { id: 'gone', label: 'gone' } })
    triggerInteraction()
    expect(useHome.getState().carrying).toBeNull()
  })
})

describe('a finger on the touch screen’s buttons (holdOffer, keepOffer)', () => {
  /** You stand at (x, 0) and the offers are worked out again, as the frame does on a touch screen: what the buttons show. */
  const step = (x: number, now = 0) => {
    playerState.position.x = x
    const { carrying, setActions } = useHome.getState()
    setActions(keepOffer(findActions(at(x, 0), undefined, { reach: !carrying }), at(x, 0), undefined, now))
    return ids(useHome.getState().actions)
  }
  const shown = (n = 0) => useHome.getState().actions[n]

  it('the big button does what the finger went down on, though another thing is nearer as it lifts', () => {
    put('nest', 0, 0, { icon: { verb: 'pick' } })
    put('shop', 1.5, 0, { icon: { verb: 'shop' } })
    expect(step(0.6)).toEqual(['nest', 'shop'])
    const down = shown()
    holdOffer(down)
    // walked on: the shop alone is in reach now; the button still shows the nest, and does it
    expect(step(1.4)).toEqual(['nest', 'shop'])
    holdOffer(null)
    triggerInteraction(down)
    expect(pressed).toEqual(['nest'])
    // (the finger up, the button moves on to what is here)
    expect(step(1.4, 1000)).toEqual(['nest', 'shop'])
    expect(step(1.4, 1000 + KEPT_MS)).toEqual(['shop'])
  })

  it('it lasts while the thing is a step out of reach at the most, on offer, and offers the same thing to do; then the press does nothing', () => {
    let on = true
    let verb: Verb = 'pick'
    put('nest', 0, 0, { icon: () => ({ verb }), enabled: () => on })
    put('shop', 2.9, 0, { icon: { verb: 'shop' } })
    step(0.5)
    const down = shown()
    holdOffer(down)
    expect(step(1 + REACH_GRACE - 0.05)).toEqual(['nest', 'shop'])
    // too far
    expect(step(1 + REACH_GRACE + 0.1)).toEqual(['shop'])
    triggerInteraction(down)
    // harvested meanwhile: a bed to sow now, which is not what was pressed
    playerState.position.x = 0.5
    verb = 'plant'
    expect(step(0.5)).toEqual(['nest'])
    triggerInteraction(down)
    verb = 'pick'
    on = false
    expect(step(0.5)).toEqual([])
    triggerInteraction(down)
    expect(pressed).toEqual([])
    on = true
    step(0.5)
    triggerInteraction(down)
    expect(pressed).toEqual(['nest'])
  })

  it('a smaller button keeps its place under the finger too', () => {
    put('nest', 0, 0, { icon: { verb: 'pick' } })
    put('mill', 0.4, 0, { icon: { verb: 'make' } })
    expect(step(0)).toEqual(['nest', 'mill'])
    holdOffer(shown(1), 1)
    put('cow', 0.1, 0, { icon: { verb: 'shear' } })
    put('hive', 0.2, 0, { icon: { verb: 'pick', item: 'honey' } })
    expect(step(0)).toEqual(['nest', 'mill', 'cow'])
  })

  it('what you have just walked away from stays a moment, so a tap on its way finds it; not once it is done, nor where the next one looks the same', () => {
    let on = true
    put('nest', 0, 0, { icon: { verb: 'pick', item: 'egg' }, enabled: () => on })
    step(0.9)
    expect(step(1.1, 1000)).toEqual(['nest'])
    expect(step(1.2, 1000 + KEPT_MS - 1)).toEqual(['nest'])
    triggerInteraction(shown())
    expect(pressed).toEqual(['nest'])
    expect(step(1.2, 1000 + KEPT_MS)).toEqual([])
    // back, and away again: a moment again
    step(0.9, 2000)
    expect(step(1.1, 2100)).toEqual(['nest'])
    on = false
    expect(step(1.1, 2110)).toEqual([])
    on = true
    // carried far off at once: nothing stays
    step(0.9, 3000)
    expect(step(9, 3010)).toEqual([])
    // another nest beside it: the button looks the same, and is that one's at once
    put('nest-2', 1.5, 0, { icon: { verb: 'pick', item: 'egg' } })
    step(0.4, 4000)
    expect(step(1.1, 4010)).toEqual(['nest-2'])
  })

  it('Put down puts down, whatever comes into view under the finger; and a thing pressed never puts down', () => {
    const item = Object.keys(useHome.getState().items)[0]
    put('shop', 1.5, 0, { icon: { verb: 'shop' } })
    useHome.setState({ carrying: item })
    expect(step(0)).toEqual([])
    const down = { id: PUT_DOWN, label: 'Put down' }
    holdOffer(down)
    // (the shop is offered now, but the button under the finger still says Put down)
    expect(step(1.5)).toEqual([])
    triggerInteraction(down)
    expect(useHome.getState().carrying).toBeNull()
    expect(step(1.5)).toEqual(['shop'])
    holdOffer(null)
    useHome.setState({ carrying: item })
    step(1.5)
    const shop = shown()
    step(9)
    triggerInteraction(shop)
    expect(useHome.getState().carrying).toBe(item)
    expect(pressed).toEqual([])
  })

  it('a card asking first is only closed by the press, as ever', () => {
    put('oven', 0.5, 0, { icon: { verb: 'make' } })
    step(0)
    useHome.getState().setConfirm({ id: 'oven' } as Confirm)
    triggerInteraction(shown())
    expect(pressed).toEqual([])
    expect(useHome.getState().confirm).toBeNull()
  })
})

describe('the registry', () => {
  it('a thing registered again under its id replaces the old one; the old one’s undo leaves the new one be', () => {
    const before = allInteractables().length
    const offA = registerInteractable({ id: 'x', label: 'old', position: at(0, 0), radius: 1, run: () => {} })
    const offB = registerInteractable({ id: 'x', label: 'new', position: at(0, 0), radius: 1, run: () => {} })
    expect(interactable('x')?.label).toBe('new')
    expect(allInteractables().length).toBe(before + 1)
    offA()
    expect(interactable('x')?.label).toBe('new')
    offB()
    expect(interactable('x')).toBeUndefined()
  })

  it('where the eye rests on a thing (its aim, else where it stands); a compass mark tapped turns you to it and marks it', () => {
    put('tree', 4, 0, { aim: { x: 4, y: 1.6, z: 0 } })
    put('bed', 0, 4)
    expect(aimPointOf('tree')).toEqual({ x: 4, y: 1.6, z: 0 })
    expect(aimPointOf('bed')).toEqual({ x: 0, y: 0, z: 4 })
    expect(aimPointOf('nothing')).toBeNull()
    guideTo('tree')
    expect(useHome.getState().guide?.id).toBe('tree')
    expect(turning()).toBe(true)
    guideTo('nothing')
    expect(useHome.getState().guide?.id).toBe('tree')
  })

  it('what you carry is put down 0.9 m ahead of you, a little above where you stand', () => {
    Object.assign(playerState.position, { x: 1, y: 0.5, z: 2 })
    Object.assign(playerState.facing, { x: 0, y: 0, z: -1 })
    expect(dropPosition()).toEqual([1, 0.7, expect.closeTo(1.1)])
  })
})

describe('a thing on the button for as long as its component is there (useInteractable)', () => {
  it('registered as it mounts, reading the latest words and state without registering again; moved, registered afresh; gone as it unmounts', () => {
    let words = 'Water the lettuces'
    let stage: 'dry' | 'growing' | 'ripe' = 'dry'
    let on = true
    function Bed({ x }: { x: number }) {
      useInteractable({
        id: 'hook-bed',
        label: () => words,
        icon: () => ({ verb: stage === 'dry' ? 'water' : stage === 'ripe' ? 'pick' : 'wait' }),
        hint: () => '1–9 seeds',
        position: [x, 0.5, 2],
        aim: [x, 0.4, 2],
        box: { x: 0.9, z: 0.5 },
        radius: 1.5,
        enabled: () => on,
        spaces: ['out', 'lane'],
        ready: () => (stage === 'ripe' ? { item: 'lettuce', count: 4 } : null),
        tag: () => null,
        same: () => `beds:${stage}`,
        run: () => pressed.push(words),
      })
      return null
    }
    function Mug() {
      useInteractable({ id: 'hook-mug', label: 'Pick up the mug', position: [9, 1, 9], radius: 1, run: () => {} })
      return null
    }
    const root = createRoot(document.createElement('div'))
    act(() => root.render(h('div', null, h(Bed, { x: 1 }), h(Mug))))
    const first = interactable('hook-bed')!
    expect(first.position).toEqual({ x: 1, y: 0.5, z: 2 })
    expect(first.aim).toEqual({ x: 1, y: 0.4, z: 2 })
    expect(first.box).toEqual({ x: 0.9, z: 0.5 })
    expect(first.spaces).toEqual(['out', 'lane'])
    expect(findActions(at(1, 3.4))).toEqual([{ id: 'hook-bed', label: 'Water the lettuces', icon: { verb: 'water' }, hint: '1–9 seeds' }])
    // what it says and does follows the farm, through the same entry
    words = 'Harvest 4 lettuces'
    stage = 'ripe'
    expect(findActions(at(1, 3.4))[0]).toMatchObject({ label: 'Harvest 4 lettuces', icon: { verb: 'pick' } })
    expect(findFar(at(1, 9)).map((m) => m.id)).toEqual(['hook-bed'])
    expect(tagOf('hook-bed')).toBeNull()
    stage = 'growing'
    expect(findActions(at(1, 3.4))).toEqual([])
    expect(findStatus(at(1, 3.4))?.id).toBe('hook-bed')
    on = false
    expect(findStatus(at(1, 3.4))).toBeNull()
    expect(interactable('hook-bed')).toBe(first)
    on = true
    stage = 'ripe'
    useHome.getState().setActions(findActions(at(1, 3.4)))
    triggerInteraction()
    expect(pressed).toEqual(['Harvest 4 lettuces'])
    // what it does not have, it does not offer: the mug has no icon, nothing ready, no tag
    const mug = interactable('hook-mug')!
    expect([mug.icon, mug.ready, mug.tag, mug.aim, mug.box, mug.spaces]).toEqual([undefined, undefined, undefined, undefined, undefined, undefined])
    expect(mug.enabled!()).toBe(true)
    expect(mug.needs!()).toBeNull()
    // moved: registered where it stands now
    act(() => root.render(h('div', null, h(Bed, { x: 4 }), h(Mug))))
    expect(interactable('hook-bed')).not.toBe(first)
    expect(interactable('hook-bed')!.position.x).toBe(4)
    act(() => root.unmount())
    expect(interactable('hook-bed')).toBeUndefined()
    expect(interactable('hook-mug')).toBeUndefined()
  })
})
