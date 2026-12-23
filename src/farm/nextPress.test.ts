// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { registerInteractable } from '../lib/interaction'
import { playerState } from '../lib/playerState'
import { useWalk } from '../lib/route/walking'
import { useHome } from '../store'
import { iconUrl } from './icons'
import { awayPress, collectPress, nextPress } from './nextPress'
import type { NextItem } from './nextUp'
import { resetFarm } from './state'

// The button beside "Next" (src/farm/nextPress.ts): it says where it goes, and goes there.

const item = (go?: NextItem['go']): NextItem => ({ pic: { art: 'sun' }, words: 'Something', go, minutes: 1 })
/** Something ready to take on the farm, `d` metres off. */
const ready = (id: string, good: string, d: number, more: object = {}) =>
  registerInteractable({ id, position: { x: d, y: 0, z: 0 }, radius: 1, label: '', run: () => {}, ready: () => ({ item: good, count: 2, ...more }) } as unknown as Parameters<
    typeof registerInteractable
  >[0])

let offs: (() => void)[] = []
beforeEach(() => {
  localStorage.clear()
  resetFarm()
  playerState.position.x = playerState.position.z = 0
  useHome.setState({ phase: 'playing', map: 'farm', mapReady: true, panel: null })
})
afterEach(() => {
  offs.forEach((o) => o())
  offs = []
  useWalk.setState({ id: null, item: null })
  useHome.setState({ panel: null })
})

describe('where what is next is', () => {
  it('the board for a goal to claim, a walk for a place on this map, no button where there is none', () => {
    const board = nextPress(item('goals'))!
    expect(board.label).toBe('Open goals')
    board.run()
    expect(useHome.getState().panel).toEqual({ kind: 'goals' })
    // (the seller is on the farm's map: not registered here, no button)
    expect(nextPress(item({ id: 'farm-estate-agent' }))).toBeNull()
    expect(nextPress(item())).toBeNull()
    offs.push(ready('farm-estate-agent', 'egg', 12))
    expect(nextPress(item({ id: 'farm-estate-agent' }))).toMatchObject({ label: 'Go there' })
  })
})

describe('the welcome back’s button', () => {
  it('collects the nearest thing ready, by its own picture; never a store too full, nor what waits behind the gates', () => {
    expect(collectPress()).toBeNull()
    offs.push(ready('a-store', 'silo', 5, { alert: true }), ready('gate-nature', 'gates', 6, { name: 'Ripe in the wild country' }))
    expect(collectPress()).toBeNull()
    offs.push(ready('farm-dairy', 'milk', 30), ready('farm-coop', 'egg', 12))
    expect(collectPress()).toMatchObject({ label: 'Collect', pic: iconUrl('egg') })
  })

  it('a new farm’s step comes first, else what is ready, else what is next', () => {
    offs.push(ready('farm-office', 'egg', 12))
    const step = { id: 'step' as const, item: item({ id: 'farm-office' }) }
    expect(awayPress(step)?.label).toBe('Go there')
    expect(awayPress({ ...step, id: 'goal' })?.label).toBe('Collect')
    offs.forEach((o) => o())
    offs = []
    expect(awayPress({ id: 'claim', item: item('goals') })?.label).toBe('Open goals')
    expect(awayPress({ id: 'unlock', item: item() })).toBeNull()
    // in the house none of the farm is there: the drive to it
    useHome.setState({ map: 'home' })
    expect(awayPress({ id: 'unlock', item: item() })?.label).toBe('Drive to the farm')
  })
})
