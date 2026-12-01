// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'

// What a test may set on a page (./debug.ts): only on a `?debug` page, so a player's page changes nothing. The address
// is read once, as the module loads: each case loads it afresh at its own address.

const at = async (search: string) => {
  window.history.replaceState(null, '', `/${search}`)
  vi.resetModules()
  return import('./debug')
}
const w = window as unknown as Record<string, unknown>

afterEach(() => {
  delete w.__homeDice
  window.history.replaceState(null, '', '/')
  vi.resetModules()
})

describe('what a test put on the page before it started (debugPreset)', () => {
  it('is read on a ?debug page, and on no other', async () => {
    const dice = () => 0
    w.__homeDice = dice
    expect((await at('?debug&quality=low')).debugPreset('__homeDice')).toBe(dice)
    expect((await at('?quality=low')).debugPreset('__homeDice')).toBeUndefined()
    expect((await at('')).debugPreset('__homeDice')).toBeUndefined()
  })

  it("the farm's dice from the page's start (23-market: a time away rolls as the page opens): a ?debug page only", async () => {
    w.__homeDice = () => 0.25
    await at('?debug')
    const core = await import('../farm/state/core')
    core.switchesByPage()
    expect([core.random(), core.random()]).toEqual([0.25, 0.25])
    core.setRandom(null)
    // a player's page: the device's dice, whatever is on the page
    await at('')
    const played = await import('../farm/state/core')
    played.switchesByPage()
    expect(new Set(Array.from({ length: 20 }, () => played.random())).size).toBeGreaterThan(1)
  })
})
