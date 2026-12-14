// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { registerInteractable } from '../../lib/interaction'
import { useWalk } from '../../lib/route/walking'
import { useHome, type Panel } from '../../store'
import { art } from '../../ui/art'
import { MACHINES, PRODUCE, STORES, TOOLS, storeOf } from '../data'
import { machineArtUrl } from '../icons'
import { farm, resetFarm, unlockAll } from '../state'
import { GAME_WAYS, backWords } from './ways'

// "Where is it made" on this farm (./ways.ts; src/ui/GoodPic.tsx draws its bubble, ./go.ts picks its button): a remote
// owned opens the machine or the tool from afar, coming back to the panel the good was tapped in; else, on the farm,
// "Show me" closes the panel and walks you to where the good is made; else nothing. And what the farm keeps of it.

const BARN: Panel = { kind: 'store', store: 'barn' }
let off: (() => void)[] = []

/** A place of the farm registered as the scene registers it (its id, where it stands). */
function place(id: string, x: number, z: number) {
  off.push(registerInteractable({ id, label: id, position: { x, y: 1, z }, radius: 1.5, run: () => {} }))
}

beforeEach(() => {
  localStorage.clear()
  resetFarm()
  useHome.setState({ map: 'farm', panel: BARN })
  useWalk.setState({ id: null, item: null, seq: 0, ended: null })
  place('farm-mill', 4, -6)
  place('farm-cow-0', 9, -3)
  place('farm-bed-0', -3, 2)
})
afterEach(() => {
  for (const f of off) f()
  off = []
  unlockAll(true)
  useHome.setState({ map: null, panel: null })
})

describe('"Show me", on the farm', () => {
  it('closes the panel and walks you to where the good is made, as a compass mark tapped does', () => {
    const go = GAME_WAYS.go('flour')
    expect(go.kind).toBe('walk')
    if (go.kind !== 'walk') return
    go.run()
    expect(useHome.getState().panel).toBeNull()
    expect(useWalk.getState()).toMatchObject({ id: 'farm-mill', item: 'flour', seq: 1 })
    // tapped again on the way there: the walk goes on (not a new one, nor stopped)
    go.run()
    expect(useWalk.getState()).toMatchObject({ id: 'farm-mill', item: 'flour', seq: 1 })
    // milk: to a cow; a crop: to an empty bed
    const milk = GAME_WAYS.go('milk')
    if (milk.kind === 'walk') milk.run()
    expect(useWalk.getState()).toMatchObject({ id: 'farm-cow-0', item: 'milk' })
    expect(GAME_WAYS.go('lettuce').kind).toBe('walk')
  })

  it('nothing in the house, and nothing for a good made nowhere on this map', () => {
    useHome.setState({ map: 'home' })
    expect(GAME_WAYS.go('flour')).toEqual({ kind: 'none' })
    useHome.setState({ map: 'farm' })
    // a building material, with the contractor not at his window: nowhere to walk to
    expect(GAME_WAYS.go('brick')).toEqual({ kind: 'none' })
    // (cloth is made at the loom, which this farm's scene has not registered)
    expect(GAME_WAYS.go('cloth')).toEqual({ kind: 'none' })
  })
})

describe('a remote owned', () => {
  it("the machines' remote opens the machine that makes it, in words and its picture, back to the panel it was tapped in", () => {
    farm.ladders['machine-remote'] = 1
    const go = GAME_WAYS.go('flour')
    expect(go).toMatchObject({ kind: 'open', words: `Open the ${MACHINES.mill.name.toLowerCase()}` })
    if (go.kind !== 'open') return
    expect(go.pic).toBe(machineArtUrl('mill'))
    go.run()
    expect(useHome.getState().panel).toEqual({ kind: 'machine', id: 'mill', from: BARN })
    // in the house too
    useHome.setState({ map: 'home', panel: BARN })
    expect(GAME_WAYS.go('sugar').kind).toBe('open')
  })

  it("never opens the panel the good was tapped in: the mill's own flour walks you to the mill", () => {
    farm.ladders['machine-remote'] = 1
    useHome.setState({ panel: { kind: 'machine', id: 'mill' } })
    expect(GAME_WAYS.go('flour').kind).toBe('walk')
  })

  it('a machine not bought yet is opened by no remote', () => {
    unlockAll(false)
    farm.ladders['machine-remote'] = 1
    farm.machines.mill.owned = false
    expect(GAME_WAYS.go('flour').kind).not.toBe('open')
    farm.machines.mill.owned = true
    expect(GAME_WAYS.go('flour').kind).toBe('open')
  })

  it("the animals' remote opens the tool of the animals that give it, only a tool owned, and never from its own panel", () => {
    farm.ladders['animal-remote'] = 1
    expect(GAME_WAYS.go('milk').kind).toBe('walk')
    farm.ladders['cows-tool'] = 1
    const go = GAME_WAYS.go('milk')
    expect(go).toMatchObject({ kind: 'open', words: `Open the ${TOOLS.cows.name.toLowerCase()}`, pic: art(TOOLS.cows.art) })
    if (go.kind === 'open') go.run()
    expect(useHome.getState().panel).toEqual({ kind: 'tool', tool: 'cows', from: BARN })
    useHome.setState({ panel: { kind: 'tool', tool: 'cows' } })
    expect(GAME_WAYS.go('milk').kind).toBe('walk')
  })
})

describe('what the farm keeps of a good', () => {
  it("how many, and the building it is kept in, by its name in a sentence's case", () => {
    Object.assign(farm.inv, { egg: 7, wheat: 3, brick: 2 })
    expect(GAME_WAYS.kept('egg')).toEqual({ n: 7, store: 'barn' })
    expect(GAME_WAYS.kept('wheat')).toEqual({ n: 3, store: 'silo' })
    for (const p of PRODUCE) expect(GAME_WAYS.kept(p.id)).toEqual({ n: farm.inv[p.id], store: STORES[storeOf(p.id)].name.toLowerCase() })
  })
})

describe('the way back from a panel opened from afar', () => {
  it('names the panel it goes back to: the building, the machine, the tool, the line, the board, the welcome back; else Back', () => {
    expect(backWords({ kind: 'store', store: 'silo' })).toBe('Silo')
    expect(backWords(BARN)).toBe('Barn')
    expect(backWords({ kind: 'machine', id: 'oven' })).toBe(MACHINES.oven.name)
    expect(backWords({ kind: 'tool', tool: 'sheep' })).toBe(TOOLS.sheep.name)
    expect([backWords({ kind: 'queue' }), backWords({ kind: 'orders' }), backWords({ kind: 'away' }), backWords({ kind: 'shop' })]).toEqual(['Buyers', 'Orders', 'Away', 'Back'])
  })
})
