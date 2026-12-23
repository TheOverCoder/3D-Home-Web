// @vitest-environment happy-dom
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { reaction } from '../fx/react'
import { playerState } from '../lib/playerState'
import { canPlaceThing, placementOf, snap, thingDoor, thingRect, type Placement, type Thing } from './layout'
import { buyDecor, farm, freeDecorSpot, placeDecor, resetFarm } from './state'
import { dragTo, drop, keepPlayerClear, keyOf, moveThing, shownAt, shownPlacement, step, thingOf, turn, useEdit, usePlacement, useShownPlacement } from './edit'

// The edit mode's state (./edit.ts; src/farm/EditMode.tsx and the decor shop drive it): what is picked, where a thing
// being dragged is shown, and putting it down — only where it fits, else it goes back and says why; a thing put down
// over you moves you out of it, and settles into the ground with a bounce.

const HENS: Thing = { kind: 'place', id: 'hens' }

beforeEach(() => {
  localStorage.clear()
  resetFarm()
  useEdit.setState({ picked: null, drag: null, note: null })
  playerState.position = { x: 100, y: 1, z: 100 }
  playerState.moveTo = null
})
afterEach(() => {
  useEdit.setState({ picked: null, drag: null, note: null })
  playerState.moveTo = null
})

/** A spot near a thing where it fits now, other than where it stands (scanned on the half-metre grid). */
function freeSpotNear(t: Thing): Placement {
  const now = placementOf(farm.layout, t)!
  for (let r = 1; r < 30; r++)
    for (let dx = -r; dx <= r; dx++)
      for (const dz of [-r, r]) {
        const p = { x: snap(now.x + dx / 2), z: snap(now.z + dz / 2), rot: now.rot }
        if (canPlaceThing(farm.layout, t, p).ok) return p
      }
  throw new Error('no free spot')
}

describe('keys and picks', () => {
  it("a thing's key: a place's own id, a bed's and a piece's numbered; a pick's thing (none for a field)", () => {
    expect([keyOf(HENS), keyOf({ kind: 'bed', index: 3 }), keyOf({ kind: 'decor', id: 17 })]).toEqual(['hens', 'bed-3', 'decor-17'])
    expect(thingOf(null)).toBeNull()
    expect(thingOf({ kind: 'parcel', id: 'north' })).toBeNull()
    expect(thingOf({ kind: 'place', id: 'cows' })).toEqual({ kind: 'place', id: 'cows' })
    expect(thingOf({ kind: 'bed', index: 2 })).toEqual({ kind: 'bed', index: 2 })
    expect(thingOf({ kind: 'decor', id: 5 })).toEqual({ kind: 'decor', id: 5 })
  })

  it('a new pick clears the last word of why a move did not happen', () => {
    useEdit.getState().setNote('On a garden bed')
    useEdit.getState().pick({ kind: 'place', id: 'hens' })
    expect(useEdit.getState()).toMatchObject({ picked: { kind: 'place', id: 'hens' }, note: null })
  })
})

describe('dragging and dropping', () => {
  it('while dragged, a thing is shown where the finger is, on the half-metre grid, and the farm has not moved it', () => {
    const home = farm.layout.places.hens
    const to = freeSpotNear(HENS)
    const d = dragTo('hens', to.x + 0.2, to.z - 0.1)!
    expect(d).toMatchObject({ id: 'hens', thing: HENS, at: { x: to.x, z: to.z, rot: home.rot }, fit: { ok: true } })
    expect(shownPlacement('hens')).toEqual(d.at)
    expect(shownAt(HENS)).toEqual(d.at)
    expect(farm.layout.places.hens).toEqual(home)
    // another place is shown where it stands
    expect(shownPlacement('cows')).toEqual(farm.layout.places.cows)
  })

  it('let go where it fits: it goes there, settles with a bounce, and the drag is over', () => {
    const to = freeSpotNear(HENS)
    dragTo(HENS, to.x, to.z)
    expect(drop()).toMatchObject({ ok: true })
    expect(farm.layout.places.hens).toEqual(to)
    expect(useEdit.getState()).toMatchObject({ drag: null, note: null })
    expect(reaction('thing', 'hens')?.kind).toBe('settle')
    // with nothing dragged, nothing to drop
    expect(drop()).toBeNull()
  })

  it('let go where it does not fit: it goes back, and says why', () => {
    const home = farm.layout.places.hens
    const cows = farm.layout.places.cows
    const d = dragTo('hens', cows.x, cows.z)!
    expect(d.fit.ok).toBe(false)
    const fit = drop()!
    expect(fit.ok).toBe(false)
    expect(farm.layout.places.hens).toEqual(home)
    expect(useEdit.getState().note).toBe(fit.reason)
    expect(fit.reason).toBeTruthy()
  })

  it('a thing that is not on the farm cannot be dragged or turned', () => {
    expect(dragTo({ kind: 'decor', id: 9999 }, 0, 0)).toBeNull()
    expect(turn({ kind: 'decor', id: 9999 })).toEqual({ ok: false, reason: 'Not on the farm' })
  })

  it("each kind moves by the farm's own rule: a place, a built bed, a piece of decoration", () => {
    const bed = farm.beds.findIndex((b) => b.built)
    const bedTo = freeSpotNear({ kind: 'bed', index: bed })
    expect(moveThing({ kind: 'bed', index: bed }, bedTo).ok).toBe(true)
    expect(farm.layout.beds[bed]).toEqual(bedTo)
    farm.coins = 1000
    expect(buyDecor('lamp')).toBe(true)
    const lamp = placeDecor('lamp', freeDecorSpot('lamp', 0, 0)!).id!
    const lampTo = freeSpotNear({ kind: 'decor', id: lamp })
    expect(moveThing({ kind: 'decor', id: lamp }, lampTo).ok).toBe(true)
    expect(placementOf(farm.layout, { kind: 'decor', id: lamp })).toMatchObject({ x: lampTo.x, z: lampTo.z })
  })
})

describe('drawn by a component', () => {
  it('where a place is shown is drawn again as it is dragged and as it is put down; where it stands follows only the farm', () => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    const seen: { shown: Placement; stands: Placement }[] = []
    function Probe() {
      seen.push({ shown: useShownPlacement('hens'), stands: usePlacement('hens') })
      return null
    }
    const root = createRoot(document.createElement('div'))
    act(() => root.render(h(Probe)))
    const home = farm.layout.places.hens
    expect(seen.at(-1)).toEqual({ shown: home, stands: home })
    const to = freeSpotNear(HENS)
    act(() => void dragTo('hens', to.x, to.z))
    expect(seen.at(-1)).toEqual({ shown: to, stands: home })
    act(() => void drop())
    expect(seen.at(-1)).toEqual({ shown: to, stands: to })
    act(() => root.unmount())
  })
})

describe('turning', () => {
  it('a quarter turn where it stands, if it fits turned; else it stays and says why', () => {
    moveThing(HENS, freeSpotNear(HENS))
    let turned = 0
    for (let k = 0; k < 4; k++) {
      const before = farm.layout.places.hens
      const fit = turn('hens')
      if (fit.ok) {
        turned++
        expect(farm.layout.places.hens).toEqual({ x: before.x, z: before.z, rot: (before.rot + 1) % 4 })
        expect(useEdit.getState().note).toBeNull()
      } else {
        expect(farm.layout.places.hens).toEqual(before)
        expect(useEdit.getState().note).toBe(fit.reason)
      }
    }
    expect(turned).toBeGreaterThan(0)
  })
})

describe('keeping you clear', () => {
  it('a place put down over you sends you to its way in (or beside it); a path is walked on', () => {
    const to = freeSpotNear(HENS)
    moveThing(HENS, to)
    const r = thingRect(farm.layout, HENS, to)!
    playerState.position = { x: (r.minX + r.maxX) / 2, y: 1, z: (r.minZ + r.maxZ) / 2 }
    keepPlayerClear(HENS)
    const m = playerState.moveTo!
    expect(m).not.toBeNull()
    const door = thingDoor(farm.layout, HENS, to)
    if (door) expect([m.x, m.z]).toEqual([(door.minX + door.maxX) / 2, (door.minZ + door.maxZ) / 2])
    else expect(m.x < r.minX || m.x > r.maxX || m.z < r.minZ || m.z > r.maxZ).toBe(true)
    // standing well away from it: nothing moves you
    playerState.moveTo = null
    playerState.position = { x: r.maxX + 5, y: 1, z: r.maxZ + 5 }
    keepPlayerClear(HENS)
    expect(playerState.moveTo).toBeNull()
    // a path tile under your feet: you stay on it
    farm.coins = 1000
    expect(buyDecor('path')).toBe(true)
    const path = placeDecor('path', freeDecorSpot('path', 0, 0)!).id!
    const at = placementOf(farm.layout, { kind: 'decor', id: path })!
    playerState.position = { x: at.x, y: 1, z: at.z }
    keepPlayerClear({ kind: 'decor', id: path })
    expect(playerState.moveTo).toBeNull()
  })
})

describe('a step with the arrows', () => {
  /** A bench bought and put down near the middle of the farm. */
  const benchDown = (): Thing => {
    farm.coins = 1e6
    expect(buyDecor('bench')).toBe(true)
    return { kind: 'decor', id: placeDecor('bench', freeDecorSpot('bench', 0, 0)!).id! }
  }
  it('moves a thing half a metre, over what is in its way to the first free spot, and says when there is none', () => {
    const bench = benchDown()
    const was = placementOf(farm.layout, bench)!
    const ways = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const
    for (const [dx, dz] of ways) {
      moveThing(bench, was)
      useEdit.getState().setNote('old')
      const went = step(bench, dx, dz)
      const now = placementOf(farm.layout, bench)!
      if (!went.ok) {
        expect(now).toMatchObject({ x: was.x, z: was.z })
        expect(useEdit.getState().note).toBe('No free spot that way')
        continue
      }
      // on its own line, that way, the nearest that fits
      const far = (now.x - was.x) * dx + (now.z - was.z) * dz
      expect(far).toBeGreaterThanOrEqual(0.5)
      expect(dx ? now.z : now.x).toBe(dx ? was.z : was.x)
      expect(useEdit.getState().note).toBeNull()
      for (let d = 0.5; d < far; d += 0.5) expect(canPlaceThing(farm.layout, bench, { x: snap(was.x + dx * d), z: snap(was.z + dz * d), rot: was.rot }).ok).toBe(false)
    }
  })

  it('a thing with nowhere to go stays, and one not on the farm is refused', () => {
    // (the farm's edge, a step at a time)
    const bench = benchDown()
    let n = 0
    while (step(bench, 0, 1).ok) expect(++n).toBeLessThan(200)
    expect(useEdit.getState().note).toBe('No free spot that way')
    expect(step({ kind: 'decor', id: 987 }, 1, 0).ok).toBe(false)
  })
})
