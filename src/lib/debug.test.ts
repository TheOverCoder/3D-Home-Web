// @vitest-environment happy-dom
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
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

describe("the debug handle's names", () => {
  it('each is set from one place in the code: a second would replace the first (the bed cards once took `cards`, the card queue’s)', () => {
    // (the repository's root: Vitest runs there; a happy-dom page's own address is not a file's)
    const root = process.cwd()
    const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'src'], { cwd: root, encoding: 'utf8' })
      .split('\n')
      .filter((p) => /\.tsx?$/.test(p) && !/\.test\.tsx?$/.test(p))
    const where = new Map<string, string[]>()
    for (const p of files) for (const m of readFileSync(join(root, p), 'utf8').matchAll(/debugSet\('([^']+)'/g)) where.set(m[1], [...(where.get(m[1]) ?? []), p])
    expect(where.size).toBeGreaterThan(10)
    expect([...where].filter(([, at]) => at.length > 1)).toEqual([])
  })
})
