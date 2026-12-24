// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { LAMPS, ROOMS, roomAt, type RoomId } from '../data/layout'
import { farm, moveOpening, movePiece, resetFarm } from '../farm/state'
import { takeFx } from '../fx/fx'
import { BODY, playerState } from '../lib/playerState'
import { useHome } from '../store'
import { PIECES, type PieceType } from './catalogue'
import {
  buyFurniture,
  dragOpening,
  dragPiece,
  dropPiece,
  editHere,
  floorRoomInView,
  keepPlayerClear,
  movable,
  nudgeOpening,
  openEdit,
  openingOf,
  paintRoomInView,
  placeFromStorage,
  putAwayPicked,
  shiftOpening,
  startDecorating,
  stopDecorating,
  storable,
  toggleOpening,
  turnPicked,
  undo,
  useDecorate,
} from './decorate'
import { HOSTED, canPlacePiece, findFreeSpot, footprint, onHost, pieceRoom, type HomeLayout } from './layout'
import { openingById, openingRange, runById, sanitizeShell, shellSolids } from './shell'

// Decorating the house (src/home/decorate.ts), without a browser: what is picked and dragged, what the card says, and
// what a drop, a turn, a put-away, a placing, a purchase, paint, a floor or an opening does to the farm's save. A piece
// only ever lands where it fits (never through a wall or another piece, nor where the kitchen's door shuts and swings);
// blocking the way is a word in amber, never a refusal; it is all free and every step can be undone, exactly; and as
// decorating ends you step out of whatever now stands where you are. The browser specs (15-decorate, 31-house-edit)
// drive the same functions with a mouse.

const piece = (id: string) => farm.home.pieces.find((p) => p.id === id)
const clone = (home: HomeLayout): HomeLayout => JSON.parse(JSON.stringify(home))
const deco = () => useDecorate.getState()
/** The dust puffs asked for since the last look (src/fx: what the particles would draw). */
const dust = () => takeFx().filter((r) => r.kind === 'dust')

/** Stands pieces of a kind in a room, at the free spot nearest its middle each time, until the room is full. */
function fill(room: RoomId, type: PieceType) {
  for (let n = 0; n < 100; n++) {
    const spot = findFreeSpot(farm.home, type, room, `${type}-${farm.home.next}`)
    if (!spot) return
    farm.home = { ...farm.home, pieces: [...farm.home.pieces, spot], next: farm.home.next + 1 }
  }
  throw new Error('the room never filled up')
}

/** Puts the player at a point of the house (the body's middle on the floor plan). */
const standAt = (x: number, z: number, y = 1) => {
  Object.assign(playerState.position, { x, y, z })
  playerState.moveTo = null
}

beforeEach(() => {
  localStorage.clear()
  resetFarm()
  useDecorate.setState({ picked: null, drag: null, note: null, warn: false, room: 'living', tab: 'things', undo: [] })
  useHome.setState({ map: 'home', outdoors: false, decorating: false, editing: false })
  standAt(-3.5, 2)
  takeFx()
})

describe('what is picked, and what the card says', () => {
  it('picking clears the last word; a word is a refusal unless it is said as a warning; the room in view changes', () => {
    deco().setNote('Blocks the way to the studio', true)
    expect(deco()).toMatchObject({ note: 'Blocks the way to the studio', warn: true })
    deco().pick('pouf')
    expect(deco()).toMatchObject({ picked: 'pouf', note: null, warn: false })
    deco().setNote('On the sofa')
    expect(deco()).toMatchObject({ note: 'On the sofa', warn: false })
    deco().setRoom('kitchen')
    expect(deco().room).toBe('kitchen')
    const drag = { id: 'pouf', at: piece('pouf')!, fit: { ok: true } }
    deco().setDrag(drag)
    expect(deco().drag).toBe(drag)
    deco().setDrag(null)
    expect(deco().drag).toBeNull()
  })

  it('an opening is picked by its id after `opening:`; every one slides, what is built in and what is not there do not', () => {
    expect(openingOf('opening:livingOffice')).toBe('livingOffice')
    expect([openingOf('pouf'), openingOf(null), openingOf(undefined), openingOf('')]).toEqual([null, null, null, null])
    expect(movable('opening:livingOffice')).toBe(true)
    expect(movable('opening:garden-door')).toBe(true)
    expect(movable('opening:no-such-door')).toBe(false)
    expect(movable('pouf')).toBe(true)
    expect(movable('screen-living')).toBe(true)
    // the kitchen is built in
    for (const id of ['counter', 'fridge', 'island']) expect(movable(id), id).toBe(false)
    expect(movable('ghost')).toBe(false)
    // a screen moves but is never put away, nor is what is built in
    expect(storable('pouf')).toBe(true)
    for (const id of ['screen-living', 'counter', 'ghost']) expect(storable(id), id).toBe(false)
  })
})

describe('moving a piece', () => {
  it('dragged onto another piece it is red with why; let go, it goes back and nothing is remembered', () => {
    const before = clone(farm.home)
    dragPiece('pouf', -3.5, 2.5)
    expect(deco().drag).toMatchObject({ id: 'pouf', at: { x: -3.5, z: 2.5 }, fit: { ok: false, reason: 'On the sofa' } })
    expect(dropPiece()).toEqual({ ok: false, reason: 'On the sofa' })
    expect(farm.home).toEqual(before)
    expect(deco()).toMatchObject({ drag: null, note: 'On the sofa — it went back', warn: false, undo: [] })
    expect(dust()).toEqual([])
  })

  it('nothing lands through a wall, where the kitchen’s door shuts and swings, or (on a wall) over a window', () => {
    const before = clone(farm.home)
    const tries: [string, number, number, string][] = [
      ['pouf', 10, 0, 'Through the wall'],
      // in the kitchen's doorway, where its door shuts, and in the bedroom, where it swings open
      ['pouf', 3.5, 0, "In the door's way"],
      ['pouf', 3.0, 0.8, "In the door's way"],
      // a picture slides along the living room's west wall onto its window
      ['picture-living-wide', -6.9, 1.9, 'On the window'],
    ]
    for (const [id, x, z, reason] of tries) {
      dragPiece(id, x, z)
      expect(deco().drag?.fit, `${id} at ${x}, ${z}`).toEqual({ ok: false, reason })
      expect(dropPiece()).toEqual({ ok: false, reason })
      expect(deco().note).toBe(`${reason} — it went back`)
      expect(farm.home).toEqual(before)
    }
    expect(deco().undo).toEqual([])
  })

  it('what hangs on a wall is dragged along the walls: it snaps flush to the nearest one, facing into the room', () => {
    // near the bedroom's north wall: on its face (8 cm out from the wall's middle), facing south into the bedroom
    dragPiece('picture-bedroom', 2, 0.2)
    expect(deco().drag).toMatchObject({ at: { x: 2, z: 0.08, rot: 0 }, fit: { ok: true } })
    expect(dropPiece()).toEqual({ ok: true })
    expect(piece('picture-bedroom')).toMatchObject({ x: 2, z: 0.08, rot: 0 })
    expect(pieceRoom(piece('picture-bedroom')!)).toBe('bedroom')
    // near its east wall, on the screen there: it stays where it is
    dragPiece('picture-bedroom', 6.6, 2.4)
    expect(deco().drag).toMatchObject({ at: { x: 6.92, z: 2.4, rot: 3 }, fit: { ok: false, reason: 'On the screen' } })
    expect(dropPiece()).toEqual({ ok: false, reason: 'On the screen' })
    expect(piece('picture-bedroom')).toMatchObject({ x: 2, z: 0.08, rot: 0 })
  })

  it('dragged to a free spot it is green, lands there with a puff of dust, and undo puts it back exactly', () => {
    const before = clone(farm.home)
    dragPiece('pouf', -1.5, 1.5)
    expect(deco().drag).toMatchObject({ id: 'pouf', at: { x: -1.5, z: 1.5 }, fit: { ok: true } })
    expect(dropPiece()).toEqual({ ok: true })
    expect(piece('pouf')).toMatchObject({ x: -1.5, z: 1.5, rot: 0 })
    // only the pouf moved
    expect(farm.home.pieces.filter((p) => p.id !== 'pouf')).toEqual(before.pieces.filter((p) => p.id !== 'pouf'))
    expect(deco()).toMatchObject({ drag: null, note: null, warn: false })
    expect(deco().undo).toHaveLength(1)
    // the puff rises from the edge of its footprint, round its middle
    const [puff, ...more] = dust()
    expect(more).toEqual([])
    expect(puff).toMatchObject({ x: -1.5, z: 1.5 })
    expect(puff.half!.x).toBeCloseTo(PIECES.pouf.size[0] / 2)
    expect(puff.half!.z).toBeCloseTo(PIECES.pouf.size[2] / 2)
    expect(undo()).toBe(true)
    expect(farm.home).toEqual(before)
    expect(deco().undo).toEqual([])
  })

  it('blocking the way is a word in amber, never a refusal: the standing lamp goes into a doorway, and its light with it', () => {
    dragPiece('floor-lamp', -3.5, 0)
    expect(deco().drag?.fit).toEqual({ ok: true, warn: 'Blocks the way to the studio' })
    expect(dropPiece()).toEqual({ ok: true, warn: 'Blocks the way to the studio' })
    expect(piece('floor-lamp')).toMatchObject({ x: -3.5, z: 0 })
    expect(deco()).toMatchObject({ note: 'Blocks the way to the studio', warn: true })
    // the lamp's light is HOSTED by its piece: it stands where the lamp stands now
    const light = LAMPS.find((l) => l.id === 'lamp-floor')!
    expect(onHost(farm.home, HOSTED['lamp-floor'], light.position[0], light.position[2])).toEqual([-3.5, 0])
    // the next pick clears the word
    deco().pick('floor-lamp')
    expect(deco()).toMatchObject({ note: null, warn: false })
  })

  it('a drag to the same spot on the grid asks nothing new; one elsewhere does; an unknown piece is no drag', () => {
    dragPiece('pouf', -1.5, 1.5)
    const first = deco().drag
    dragPiece('pouf', -1.45, 1.55)
    expect(deco().drag).toBe(first)
    dragPiece('pouf', -1.0, 1.5)
    expect(deco().drag).not.toBe(first)
    expect(deco().drag?.at).toMatchObject({ x: -1, z: 1.5 })
    deco().setDrag(null)
    dragPiece('ghost', -1.5, 1.5)
    expect(deco().drag).toBeNull()
  })

  it('a drop with nothing dragged, or where the piece already is, changes nothing and remembers nothing', () => {
    const before = clone(farm.home)
    expect(dropPiece()).toBeNull()
    deco().setDrag({ id: 'pouf', at: piece('pouf')!, fit: { ok: true } })
    expect(dropPiece()).toEqual({ ok: true })
    expect(farm.home).toEqual(before)
    expect(deco().undo).toEqual([])
  })

  it('a drop checks the house as it is then: green while dragged, taken meanwhile, it goes back and nothing is remembered', () => {
    dragPiece('pouf', -1.5, 1.5)
    expect(deco().drag?.fit.ok).toBe(true)
    // the armchair is moved there before the pouf is let go
    expect(movePiece('armchair', { x: -1.5, z: 1.5, rot: 1 }).ok).toBe(true)
    const before = clone(farm.home)
    expect(dropPiece()).toMatchObject({ ok: false, reason: 'On the armchair' })
    expect(farm.home).toEqual(before)
    expect(deco()).toMatchObject({ note: 'On the armchair — it went back', undo: [] })
  })
})

describe('turning and putting away', () => {
  it('the picked piece turns a quarter turn where it stands, and undo turns it back', () => {
    expect(turnPicked()).toBeNull()
    const before = clone(farm.home)
    deco().pick('pouf')
    expect(turnPicked()).toEqual({ ok: true })
    expect(piece('pouf')!.rot).toBe(1)
    expect(turnPicked(-1)).toEqual({ ok: true })
    expect(turnPicked(-1)).toEqual({ ok: true })
    expect(piece('pouf')!.rot).toBe(3)
    expect(deco().undo).toHaveLength(3)
    for (let k = 0; k < 3; k++) undo()
    expect(farm.home).toEqual(before)
  })

  it('what hangs faces out of its wall, what is built in stays, and an opening is not turned', () => {
    const before = clone(farm.home)
    for (const id of ['mirror', 'screen-living', 'counter', 'opening:livingOffice', 'ghost']) {
      deco().pick(id)
      expect(turnPicked(), id).toBeNull()
    }
    expect(farm.home).toEqual(before)
    expect(deco().undo).toEqual([])
  })

  it('a turn that does not fit says why and is not remembered', () => {
    const before = clone(farm.home)
    // the bookshelf along the studio's west wall, turned, would go through it
    deco().pick('bookshelf')
    expect(turnPicked()).toEqual({ ok: false, reason: 'Through the wall' })
    expect(deco()).toMatchObject({ note: 'Through the wall', warn: false, undo: [] })
    expect(farm.home).toEqual(before)
  })

  it('the picked piece is put away into storage, unpicked, and undo stands it where it stood', () => {
    expect(putAwayPicked()).toBe(false)
    const before = clone(farm.home)
    deco().pick('pouf')
    expect(putAwayPicked()).toBe(true)
    expect(piece('pouf')).toBeUndefined()
    expect(farm.home.stored).toEqual(['pouf'])
    expect(deco()).toMatchObject({ picked: null, note: null })
    undo()
    expect(farm.home).toEqual(before)
  })

  it('a screen and what is built in are never put away', () => {
    const before = clone(farm.home)
    for (const id of ['screen-living', 'counter']) {
      deco().pick(id)
      expect(putAwayPicked(), id).toBe(false)
    }
    expect(farm.home).toEqual(before)
    expect(deco().undo).toEqual([])
  })
})

describe('storage and the shop', () => {
  it('a piece from storage stands at a free spot in the room in view, picked; undo takes it back to storage and unpicks it', () => {
    deco().pick('pouf')
    putAwayPicked()
    takeFx()
    const stored = clone(farm.home)
    deco().setRoom('kitchen')
    expect(placeFromStorage('pouf')).toBe(true)
    const id = deco().picked!
    expect(id).toMatch(/^pouf-\d+$/)
    const placed = piece(id)!
    expect(pieceRoom(placed)).toBe('kitchen')
    // where it fits, and blocks nothing
    expect(canPlacePiece(farm.home, placed)).toEqual({ ok: true })
    expect(farm.home.stored).toEqual([])
    expect(dust()).toMatchObject([{ x: placed.x, z: placed.z }])
    undo()
    expect(farm.home).toEqual(stored)
    expect(deco().picked).toBeNull()
  })

  it('with none in storage, no room for it, or the room full, nothing stands and nothing is remembered', () => {
    const before = clone(farm.home)
    expect(placeFromStorage('stool')).toBe(false)
    expect(deco().note).toBe('None in storage')
    // the bedroom's rug does not fit in the living room (rugs never lie on each other)
    farm.home = { ...farm.home, stored: ['rug-bedroom'] }
    expect(placeFromStorage('rug-bedroom')).toBe(false)
    expect(deco().note).toBe('No room for the grey rug in the living room')
    expect(farm.home.stored).toEqual(['rug-bedroom'])
    farm.home = before
    fill('living', 'accent-chair')
    farm.home = { ...farm.home, stored: ['accent-chair'] }
    expect(placeFromStorage('accent-chair')).toBe(false)
    expect(deco().note).toBe('This room is full')
    expect(farm.home.stored).toEqual(['accent-chair'])
    expect(deco().undo).toEqual([])
  })

  it('a piece bought stands in the room in view, picked; undo takes it back to the shop, coins and all', () => {
    farm.coins = 500
    const before = clone(farm.home)
    expect(buyFurniture('stool')).toBe(true)
    expect(farm.coins).toBe(500 - PIECES.stool.price)
    const id = deco().picked!
    expect(id).toMatch(/^stool-\d+$/)
    expect(pieceRoom(piece(id)!)).toBe('living')
    expect(farm.home.stored).toEqual([])
    // two steps: back into storage, then back to the shop with its coins
    undo()
    expect(farm.home.stored).toEqual(['stool'])
    expect(farm.coins).toBe(500 - PIECES.stool.price)
    undo()
    expect(farm.coins).toBe(500)
    expect(farm.home).toEqual(before)
  })

  it('a piece not afforded is not bought, and nothing is remembered', () => {
    farm.coins = PIECES.sofa.price - 1
    const before = clone(farm.home)
    expect(buyFurniture('sofa')).toBe(false)
    expect(farm.coins).toBe(PIECES.sofa.price - 1)
    expect(farm.home).toEqual(before)
    expect(deco().undo).toEqual([])
  })

  it('bought for a full room it waits in storage, with a word; undo gives the coins back', () => {
    fill('living', 'accent-chair')
    farm.coins = 500
    const before = clone(farm.home)
    expect(buyFurniture('accent-chair')).toBe(true)
    expect(farm.home.stored).toEqual(['accent-chair'])
    expect(farm.home.pieces).toEqual(before.pieces)
    expect(deco().note).toBe('Bought — it is in storage: this room is full')
    expect(deco().undo).toHaveLength(1)
    undo()
    expect(farm.coins).toBe(500)
    expect(farm.home).toEqual(before)
  })
})

describe('paint, floors and the openings', () => {
  it('paint changes only the room in view’s side, for free; the same paint again or an unknown one is no step; undo goes back', () => {
    const coins = farm.coins
    const before = clone(farm.home)
    expect(paintRoomInView('sage')).toBe(true)
    expect(farm.home).toEqual({ ...before, shell: { ...before.shell, paint: { ...before.shell.paint, living: 'sage' } } })
    expect(paintRoomInView('sage')).toBe(false)
    expect(paintRoomInView('no-such-paint')).toBe(false)
    expect(deco().undo).toHaveLength(1)
    expect(farm.coins).toBe(coins)
    undo()
    expect(farm.home).toEqual(before)
    // back to as built
    paintRoomInView('sage')
    expect(paintRoomInView(null)).toBe(true)
    expect(farm.home.shell.paint.living).toBeNull()
  })

  it('a floor is laid in the room in view only, with dust over it; the same floor or an unknown one is no step; undo goes back', () => {
    const before = clone(farm.home)
    deco().setRoom('bedroom')
    expect(floorRoomInView('limestone')).toBe(true)
    expect(farm.home).toEqual({ ...before, shell: { ...before.shell, floors: { ...before.shell.floors, bedroom: 'limestone' } } })
    const b = ROOMS.bedroom.bounds
    expect(dust()).toMatchObject([{ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 }])
    expect(floorRoomInView('limestone')).toBe(false)
    expect(floorRoomInView('lava')).toBe(false)
    expect(deco().undo).toHaveLength(1)
    undo()
    expect(farm.home).toEqual(before)
  })

  it('a doorway slides along its own wall: where it fits it goes (undo brings it back), where it does not it stays, with why', () => {
    const before = clone(farm.home)
    expect(shiftOpening('livingOffice', { run: 'mid-w', centre: -4.6, closed: false })).toEqual({ ok: true })
    expect(farm.home).toEqual({ ...before, shell: { ...before.shell, openings: { ...before.shell.openings, livingOffice: { run: 'mid-w', centre: -4.6, closed: false } } } })
    // plaster dust where it is now, along the wall at z = 0
    expect(dust()).toMatchObject([{ x: -4.6, z: 0 }])
    undo()
    expect(farm.home).toEqual(before)
    // over the light switch, or on another wall: it stays where it is
    expect(shiftOpening('livingOffice', { run: 'mid-w', centre: -2.3, closed: false })).toEqual({ ok: false, reason: 'The light switch is in the way' })
    expect(deco().note).toBe('The light switch is in the way — it went back')
    expect(shiftOpening('livingOffice', { run: 'mid-e', centre: 3.5, closed: false })).toEqual({ ok: false, reason: 'Not on that wall' })
    expect(farm.home).toEqual(before)
    expect(deco().undo).toEqual([])
  })

  it('a dragged doorway stays on its wall wherever the finger goes; a window goes round its room’s corner, never over another', () => {
    const [lo, hi] = openingRange('livingOffice', runById('mid-w')!)
    for (const [x, z] of [
      [4, 3],
      [-5, 0.2],
      [-20, -20],
      [6, -5],
    ]) {
      deco().setDrag(null)
      dragOpening('livingOffice', x, z)
      const open = deco().drag?.open
      expect(open?.run, `${x}, ${z}`).toBe('mid-w')
      expect(open!.centre).toBeGreaterThanOrEqual(lo - 1e-9)
      expect(open!.centre).toBeLessThanOrEqual(hi + 1e-9)
    }
    // the kitchen's north window onto its east wall
    expect(openingById('win-kitchen-north')!.runs.sort()).toEqual(['e-kitchen', 'n-kitchen'])
    dragOpening('win-kitchen-north', 6.9, -3)
    expect(deco().drag).toMatchObject({ id: 'opening:win-kitchen-north', open: { run: 'e-kitchen', centre: -3 }, fit: { ok: false, reason: 'On the window' } })
    const before = clone(farm.home)
    expect(dropPiece()).toEqual({ ok: false, reason: 'On the window' })
    expect(deco().note).toBe('On the window — it went back')
    expect(farm.home).toEqual(before)
    // where the fridge stands too near it: it stays
    dragOpening('win-kitchen-north', 6.9, -4.8)
    expect(deco().drag?.fit).toEqual({ ok: false, reason: 'The fridge is in the way' })
    dragOpening('win-kitchen-north', 6.9, -4.4)
    expect(deco().drag).toMatchObject({ open: { run: 'e-kitchen', centre: -4.4, closed: false }, fit: { ok: true } })
    expect(dropPiece()).toEqual({ ok: true })
    expect(farm.home.shell.openings['win-kitchen-north']).toEqual({ run: 'e-kitchen', centre: -4.4, closed: false })
    undo()
    expect(farm.home).toEqual(before)
    // an unknown opening is no drag; a drop where it already is changes nothing
    deco().setDrag(null)
    dragOpening('no-such-door', 0, 0)
    expect(deco().drag).toBeNull()
    deco().setDrag({ id: 'opening:livingOffice', open: farm.home.shell.openings.livingOffice, fit: { ok: true } })
    expect(dropPiece()).toEqual({ ok: true })
    expect(deco().undo).toEqual([])
  })

  it('a doorway closes (it becomes wall) and opens again; the garden door never closes; one with a piece in it stays open', () => {
    const before = clone(farm.home)
    expect(toggleOpening('livingOffice')).toEqual({ ok: true })
    expect(farm.home.shell.openings.livingOffice).toEqual({ ...before.shell.openings.livingOffice, closed: true })
    expect(toggleOpening('livingOffice')).toEqual({ ok: true })
    expect(farm.home).toEqual(before)
    expect(deco().undo).toHaveLength(2)
    expect(toggleOpening('garden-door')).toBeNull()
    expect(toggleOpening('no-such-door')).toBeNull()
    expect(farm.home).toEqual(before)
    // the pouf stands in the doorway: it cannot close there
    expect(movePiece('pouf', { x: -3.5, z: 0, rot: 0 }).ok).toBe(true)
    const withPouf = clone(farm.home)
    expect(toggleOpening('livingOffice')).toEqual({ ok: false, reason: 'The pouf is in the way' })
    expect(deco().note).toBe('The pouf is in the way')
    expect(farm.home).toEqual(withPouf)
    expect(deco().undo).toHaveLength(2)
  })

  it('closing the studio’s last doorway shuts it away: it closes all the same, with a word in amber', () => {
    toggleOpening('livingOffice')
    expect(toggleOpening('officeKitchen')).toEqual({ ok: true, warn: 'Shuts the way to the studio' })
    expect(farm.home.shell.openings.officeKitchen.closed).toBe(true)
    expect(deco()).toMatchObject({ note: 'Shuts the way to the studio', warn: true })
  })

  it('an opening is held to the millimetre, as its save holds it: the house loaded is the house left', () => {
    // (the random player's, seed 51051: a hair off the grid, which moved as the save was read)
    expect(moveOpening('officeKitchen', { run: 'mid-n', centre: -0.9999990000000001, closed: false }).ok).toBe(true)
    expect(farm.home.shell.openings.officeKitchen.centre).toBe(-1)
    expect(sanitizeShell(JSON.parse(JSON.stringify(farm.home.shell)))).toEqual(farm.home.shell)
  })

  it('the card’s arrows slide a doorway a step to the nearest place that fits, never onto the light switch', () => {
    expect(nudgeOpening('livingOffice', -1)).toEqual({ ok: true })
    expect(farm.home.shell.openings.livingOffice.centre).toBe(-3.6)
    expect(nudgeOpening('livingOffice', 1)).toEqual({ ok: true })
    expect(nudgeOpening('livingOffice', 1)).toEqual({ ok: true })
    expect(nudgeOpening('livingOffice', 1)).toEqual({ ok: true })
    expect(farm.home.shell.openings.livingOffice.centre).toBe(-3.3)
    // towards the switch at x = −2.35 nothing fits within a metre and a half: it stays, and says why
    const before = clone(farm.home)
    expect(nudgeOpening('livingOffice', 1)).toEqual({ ok: false, reason: 'The light switch is in the way' })
    expect(deco().note).toBe('The light switch is in the way')
    expect(farm.home).toEqual(before)
    expect(deco().undo).toHaveLength(4)
    expect(nudgeOpening('no-such-door', 1)).toBeNull()
  })
})

describe('undo', () => {
  it('with nothing done it does nothing', () => {
    const before = clone(farm.home)
    expect(undo()).toBe(false)
    expect(farm.home).toEqual(before)
  })

  it('keeps the last thirty steps of a visit, each the house exactly as it was', () => {
    const after: HomeLayout[] = [clone(farm.home)]
    for (let k = 1; k <= 35; k++) {
      expect(paintRoomInView(k % 2 ? 'sage' : 'butter')).toBe(true)
      after.push(clone(farm.home))
    }
    expect(deco().undo).toHaveLength(30)
    for (let k = 34; k >= 5; k--) {
      expect(undo()).toBe(true)
      expect(farm.home).toEqual(after[k])
    }
    // the first five steps are gone: it stops at the fifth
    expect(undo()).toBe(false)
    expect(farm.home.shell.paint.living).toBe('sage')
  })

  it('clears what was dragged and the word; a picked opening stays picked', () => {
    toggleOpening('livingOffice')
    deco().pick('opening:livingOffice')
    dragOpening('livingOffice', -5, 0)
    deco().setNote('Shuts the way', true)
    undo()
    expect(deco()).toMatchObject({ picked: 'opening:livingOffice', drag: null, note: null, warn: false })
    expect(farm.home.shell.openings.livingOffice.closed).toBe(false)
  })
})

describe('the edit mode for where you are', () => {
  it('on the farm the farm’s; in the house’s rooms decorating; none in its garden', () => {
    expect(editHere({ map: 'farm', outdoors: true })).toBe('farm')
    expect(editHere({ map: 'farm', outdoors: false })).toBe('farm')
    expect(editHere({ map: null, outdoors: false })).toBe('farm')
    expect(editHere({ map: 'home', outdoors: false })).toBe('house')
    expect(editHere({ map: 'home', outdoors: true })).toBeNull()

    useHome.setState({ map: 'home', outdoors: true })
    openEdit()
    expect(useHome.getState()).toMatchObject({ editing: false, decorating: false })
    useHome.setState({ map: 'farm', outdoors: true })
    openEdit()
    expect(useHome.getState()).toMatchObject({ editing: true, decorating: false })
    useHome.setState({ map: 'home', outdoors: false, editing: false })
    standAt(4, 3)
    openEdit()
    expect(useHome.getState()).toMatchObject({ editing: false, decorating: true })
    expect(deco().room).toBe('bedroom')
  })

  it('decorating opens over the room you stand in (the living room outside every room), with nothing left from the last visit', () => {
    useDecorate.setState({ picked: 'pouf', note: 'On the sofa', warn: true, tab: 'walls', undo: [{ home: farm.home }] })
    standAt(-3.5, -3)
    startDecorating()
    expect(deco()).toMatchObject({ room: 'office', picked: null, drag: null, note: null, warn: false, tab: 'things', undo: [] })
    expect(useHome.getState().decorating).toBe(true)
    standAt(20, 20)
    startDecorating()
    expect(deco().room).toBe('living')
  })

  it('leaving forgets the visit’s undo and what was picked; what was done stays', () => {
    startDecorating()
    paintRoomInView('sage')
    deco().pick('pouf')
    stopDecorating()
    expect(useHome.getState().decorating).toBe(false)
    expect(deco()).toMatchObject({ picked: null, drag: null, undo: [] })
    expect(farm.home.shell.paint.living).toBe('sage')
  })
})

describe('stepping clear as decorating ends', () => {
  /** Whether the body (its radius) stands clear of every wall down to the floor and every piece standing on it. */
  const clearAt = (x: number, z: number) => {
    const r = BODY.radius
    const walls = shellSolids(farm.home.shell).filter((b) => b[1] < 0.5)
    const inWall = walls.some((b) => x > b[0] - r && x < b[3] + r && z > b[2] - r && z < b[5] + r)
    const inPiece = farm.home.pieces.some((p) => {
      if (PIECES[p.type].layer !== 'floor') return false
      const f = footprint(p)
      return x > f.minX - r && x < f.maxX + r && z > f.minZ - r && z < f.maxZ + r
    })
    return !inWall && !inPiece
  }

  it('standing in a doorway that is closed while decorating, you step out of the new wall, beside it, as it ends', () => {
    // (tests/e2e/31-house-edit: the same in the game, walked)
    standAt(-3.5, 0, 1.4)
    startDecorating()
    expect(toggleOpening('livingOffice')).toEqual({ ok: true })
    stopDecorating()
    const to = playerState.moveTo!
    expect(to).not.toBeNull()
    // clear of the wall's thickness (its faces at ±0.08) by the body's radius, on one side or the other
    expect(Math.abs(to.z)).toBeGreaterThanOrEqual(0.08 + BODY.radius)
    expect(clearAt(to.x, to.z)).toBe(true)
    // the nearest free floor beside it, in one of the two rooms it joined, a little up so the body drops onto it
    expect(Math.hypot(to.x + 3.5, to.z)).toBeLessThanOrEqual(1)
    expect(['living', 'office']).toContain(roomAt(to.x, to.z))
    expect(to.y).toBeCloseTo(1.6)
  })

  it('standing in a doorway left open, or against a wall but not in it, you stay where you are', () => {
    standAt(-3.5, 0)
    startDecorating()
    paintRoomInView('sage')
    stopDecorating()
    expect(playerState.moveTo).toBeNull()
    // 30 cm from the middle of the wall between the living room and the studio: its face is 22 cm away
    standAt(-5, 0.3)
    keepPlayerClear()
    expect(playerState.moveTo).toBeNull()
  })

  it('standing where a piece was put down, you step out beside it', () => {
    standAt(-1.5, 1.5)
    startDecorating()
    dragPiece('pouf', -1.5, 1.5)
    expect(dropPiece()).toEqual({ ok: true })
    stopDecorating()
    const to = playerState.moveTo!
    expect(to).not.toBeNull()
    expect(clearAt(to.x, to.z)).toBe(true)
    expect(Math.hypot(to.x + 1.5, to.z - 1.5)).toBeLessThanOrEqual(1.5)
    expect(roomAt(to.x, to.z)).toBe('living')
  })
})
