/* eslint-disable @typescript-eslint/no-explicit-any */
import type { CDPSession, Page } from '@playwright/test'
import { countingTest as test, expect, onMap } from './helpers'
import { closeAll, openPanel, plenty, putBack, showsOver } from './39-panels'
import { PANEL_KINDS, type Panel } from '../../src/store'
import { WORLD_IDS } from '../../src/wilds/worlds'

// What a long visit leaves behind (nothing it should not): the same round made over and over on one page — the farm, the
// house, the track, the three worlds behind the old gates and the farm again, every kind of panel opened and closed on
// its map — and after each, with the page's garbage collected, what it still holds: three.js's geometries, textures and
// programs, the script's memory, the document's nodes and its listeners. The first rounds warm the page up (what is
// made once and kept); after them nothing may go on rising.
//
// On the drawing-free context (nullgl.js, as 05): what three.js holds is counted on the CPU, the same as on a real one
// (26 checks its counts), and a round takes seconds instead of minutes. `@full`: every night, never on a push.
// `SOAK_CYCLES=200` makes a long one (a night's), a line for each round in the log.

const CYCLES = Number(process.env.SOAK_CYCLES) || 5
/** The first rounds, not held to anything. */
const WARM = Math.min(3, Math.max(1, CYCLES - 2))
/** The most the script's memory may grow a round, over the rounds held. */
const HEAP_MB = 1
/** What may not go on rising. */
const COUNTS = ['geometries', 'textures', 'programs', 'nodes', 'listeners'] as const
/** Debts: what still rises, and the most it may a round (four arrivals on the farm). Every arrival builds the farm's
 *  models anew, and what the last one put on the graphics card is not let go of (ISSUES.md, I19): 772 geometries and 58
 *  textures a round on 24.12. They only go down; one paid leaves the list. */
const DEBTS: Partial<Record<(typeof COUNTS)[number], number>> = { geometries: 800, textures: 60 }
type Held = Record<(typeof COUNTS)[number] | 'heap', number>

/** What the page holds once its garbage is collected (`heap` in MB). */
async function held(page: Page, cdp: CDPSession): Promise<Held> {
  // (twice: what the first frees may hold the last of something else; a frame between, for what React lets go of late)
  for (let k = 0; k < 2; k++) {
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    await cdp.send('HeapProfiler.collectGarbage')
  }
  const { metrics } = await cdp.send('Performance.getMetrics')
  const metric = (name: string) => metrics.find((m) => m.name === name)!.value
  const gl = await page.evaluate(() => {
    const { memory, programs } = (window as any).__home.gl.info
    return { geometries: memory.geometries as number, textures: memory.textures as number, programs: programs.length as number }
  })
  return { ...gl, nodes: metric('Nodes'), listeners: metric('JSEventListeners'), heap: metric('JSHeapUsedSize') / 2 ** 20 }
}

/** On the farm, nothing open, the wilds let go. */
const onFarm = (page: Page) =>
  page.waitForFunction(
    () => {
      const h = (window as any).__home
      const s = h.useHome.getState()
      return s.map === 'farm' && s.mapReady && !s.curtain && !h.playerState.moveTo && !h.playerState.hold
    },
    null,
    { timeout: 180_000, polling: 100 },
  )

/** One round: every panel of the farm, the house and its own, the track, the three worlds, and home. */
async function round(page: Page) {
  const kinds = Object.keys(PANEL_KINDS) as Panel['kind'][]
  // (the wardrobe last: it alone opens in the house, on the way out)
  for (const kind of [...kinds.filter((k) => k !== 'wardrobe'), 'wardrobe'] as Panel['kind'][]) {
    await openPanel(page, kind)
    await putBack(page, kind)
    await closeAll(page)
  }
  await onMap(page, 'home')
  await onMap(page, 'track')
  await onMap(page, 'farm')
  // (through each gate as its card's button goes, and home again: 50-wilds)
  for (const world of WORLD_IDS) {
    await page.evaluate((w) => (window as any).__home.gates.enter(w), world)
    await page.waitForFunction(
      () => {
        const h = (window as any).__home
        const s = h.useHome.getState()
        return s.map === 'wilds' && s.mapReady && !s.curtain && !h.playerState.moveTo && !h.playerState.hold && h.wild?.state().inside === null
      },
      null,
      { timeout: 180_000, polling: 100 },
    )
    await page.evaluate(() => (window as any).__home.wild.leave())
    await onFarm(page)
  }
  await showsOver(page)
}

const line = (k: number, h: Held) => `round ${String(k).padStart(3)}: ${COUNTS.map((c) => `${c} ${h[c]}`).join(' · ')} · heap ${h.heap.toFixed(1)} MB`
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length

/** Why a count goes on rising over the rounds held (null: it does not): higher after each of them; or, over a long run
 *  (nine rounds held at least), half of one a round and more, the last third of them against the first. */
function rising(of: number[]): string | null {
  if (of.length > 2 && of.every((n, i) => i === 0 || n > of[i - 1])) return `up in every round: ${of.join(', ')}`
  const third = Math.floor((of.length - 1) / 3)
  if (third < 3) return null
  const rate = (mean(of.slice(-third)) - mean(of.slice(1, third + 1))) / (of.length - 1 - third)
  return rate >= 0.5 ? `up by ${rate.toFixed(1)} a round: ${of.join(', ')}` : null
}

test.describe('a long visit', { tag: '@full' }, () => {
  test(`${CYCLES} rounds of every map and every panel: nothing the page holds goes on rising`, async ({ game }) => {
    test.setTimeout(300_000 + CYCLES * 180_000)
    await game.ready('farm')
    const { page } = game
    await plenty(page)
    await showsOver(page)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Performance.enable')
    const seen: Held[] = []
    for (let k = 1; k <= CYCLES; k++) {
      const began = Date.now()
      await round(page)
      seen.push(await held(page, cdp))
      console.log(`${line(k, seen[k - 1])}${k <= WARM ? ' (warming up)' : ''} · ${Math.round((Date.now() - began) / 1000)} s`)
    }
    // (from the last round of the warm-up on)
    const kept = seen.slice(WARM - 1)
    for (const c of COUNTS) {
      const of = kept.map((h) => h[c])
      const debt = DEBTS[c]
      if (debt === undefined) expect.soft(rising(of), `${c} go on rising`).toBeNull()
      else {
        const rate = (of[of.length - 1] - of[0]) / (of.length - 1)
        expect.soft(rate, `${c}, a debt: no more than ${debt} a round: ${of.join(', ')}`).toBeLessThanOrEqual(debt)
        expect.soft(rising(of), `${c}, the debt is paid: take it off DEBTS (and ISSUES.md)`).not.toBeNull()
      }
    }
    const heap = (kept[kept.length - 1].heap - kept[0].heap) / (kept.length - 1)
    expect.soft(heap, `the script's memory grows by ${heap.toFixed(2)} MB a round: ${kept.map((h) => h.heap.toFixed(1)).join(', ')}`).toBeLessThanOrEqual(HEAP_MB)
    expect(game.errors, game.errors.join('\n')).toEqual([])
  })
})
