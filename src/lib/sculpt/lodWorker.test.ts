import { SphereGeometry, TorusKnotGeometry, type BufferGeometry } from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Answer, Ask, Lod } from './lod'

// The lighter copies made in a worker (src/lib/sculpt/lodWorker.ts): the very copies the page makes itself, and the page
// makes them where the worker cannot. A worker here is a class that answers as the test says, a message later, with
// what it is given copied as a real one's is.

/** The module with nothing made yet, in a page whose workers do `reply` (undefined: the page has none). */
async function page(reply?: (ask: Ask) => Promise<Answer | null>) {
  vi.resetModules()
  const seen = { asks: 0, ended: 0 }
  class Fake {
    onmessage: ((e: { data: Answer }) => void) | null = null
    onerror: ((e: { message: string }) => void) | null = null
    postMessage(ask: Ask) {
      seen.asks++
      void reply!(structuredClone(ask)).then((a) => a && this.onmessage?.({ data: structuredClone(a) }))
    }
    terminate() {
      seen.ended++
    }
  }
  vi.stubGlobal('Worker', reply ? Fake : undefined)
  const lod = await import('./lod')
  await lod.lodReady()
  return { lod, seen }
}
const shapes = () => [new TorusKnotGeometry(0.3, 0.08, 120, 16), new SphereGeometry(0.4, 64, 32), new SphereGeometry(0.2, 3, 2)] as BufferGeometry[]
const what = (lods: Lod[]) => lods.map((c) => ({ triangles: c.triangles, error: c.error, index: Array.from(c.geometry.index!.array) }))

/** Both kinds of copies of every shape, asked for as the game asks. */
async function copies(lod: Awaited<ReturnType<typeof page>>['lod']) {
  const got: ReturnType<typeof what>[] = []
  shapes().forEach((g, i) => {
    lod.lodsLater(g, (l) => (got[i * 2] = what(l)))
    lod.sunLodsLater(g, (l) => (got[i * 2 + 1] = what(l)))
  })
  await lod.copiesMade()
  return got
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('copies made in a worker', () => {
  const answer = async (ask: Ask) => (await import('./lodWorker')).answer(ask)

  it('are the very ones the page makes, one asked for at a time; a shape too light is not sent', async () => {
    const onPage = await copies((await page()).lod)
    expect(onPage.map((c) => c.length > 0)).toEqual([true, true, true, true, false, false])
    let away = 0
    let most = 0
    const { lod, seen } = await page(async (ask) => {
      most = Math.max(most, ++away)
      const a = await answer(ask)
      away--
      return a
    })
    expect(await copies(lod)).toEqual(onPage)
    expect([seen.asks, most, seen.ended]).toEqual([4, 1, 0])
  })

  it('that fails: the page makes them all, and asks it no more', async () => {
    const said = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const onPage = await copies((await page()).lod)
    const { lod, seen } = await page(async (ask) => ({ id: ask.id, failed: 'no room' }))
    expect(await copies(lod)).toEqual(onPage)
    expect([seen.asks, seen.ended, said.mock.calls.length]).toEqual([1, 1, 1])
  })

  it('that never answers: the page waits a while, then makes them all', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const onPage = await copies((await page()).lod)
    const { lod, seen } = await page(async () => null)
    vi.useFakeTimers()
    const all = copies(lod)
    await vi.advanceTimersByTimeAsync(5000)
    expect([seen.asks, lod.copyTime.pending]).toEqual([1, 6])
    await vi.advanceTimersByTimeAsync(20_000)
    expect(await all).toEqual(onPage)
    expect([seen.asks, seen.ended]).toEqual([1, 1])
  })

  it('wanted now (a test’s page): made on the page, and the late answer let go of', async () => {
    let late: (() => void) | null = null
    const { lod, seen } = await page(async (ask) => {
      const a = await answer(ask)
      await new Promise<void>((r) => (late = r))
      return a
    })
    const got: number[] = []
    lod.lodsLater(shapes()[0], (l) => got.push(l.length))
    await vi.waitFor(() => expect(late).not.toBeNull())
    lod.makeCopiesNow()
    expect([got.length, lod.copyTime.pending, seen.asks]).toEqual([1, 0, 1])
    late!()
    await new Promise((r) => setTimeout(r, 20))
    expect(got.length).toBe(1)
  })
})
