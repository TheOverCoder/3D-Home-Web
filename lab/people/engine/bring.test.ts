import { afterEach, describe, expect, it, vi } from 'vitest'
import { Answers } from './answers'
import { bring, WAITS } from './bring'

const file = new Uint8Array([1, 2, 3]).buffer
const ok = () => ({ ok: true, status: 200, arrayBuffer: () => Promise.resolve(file) }) as Response
describe('a file over a poor network', () => {
  const net = (...said: (() => Response)[]) => {
    const waited: number[] = []
    let k = 0
    const get = (() => Promise.resolve().then(() => said[Math.min(k++, said.length - 1)]())) as unknown as typeof fetch
    return { waited, tries: () => k, go: () => bring('p/x.bin', get, (ms) => (waited.push(ms), Promise.resolve())) }
  }
  const gone = (): Response => {
    throw new TypeError('Failed to fetch')
  }
  it('is asked for again, a little later each time', async () => {
    const n = net(gone, gone, ok)
    expect(await n.go()).toBe(file)
    expect(n.waited).toEqual(WAITS.slice(0, 2))
  })
  it('says which file did not come, and why', async () => {
    const n = net(gone)
    await expect(n.go()).rejects.toThrow('p/x.bin: Failed to fetch')
    expect(n.tries()).toBe(WAITS.length + 1)
  })
  it('that is not there is not asked for twice', async () => {
    const n = net(() => ({ ok: false, status: 404 }) as Response)
    await expect(n.go()).rejects.toThrow('p/x.bin: 404')
    expect(n.tries()).toBe(1)
  })
})
describe('a worker that owes an answer', () => {
  afterEach(() => vi.useRealTimers())
  it('is taken for gone only when it is silent for long', () => {
    vi.useFakeTimers()
    const gone = vi.fn()
    const a = new Answers(gone, 5)
    a.asked()
    vi.advanceTimersByTime(4000)
    a.heard()
    vi.advanceTimersByTime(4000)
    expect(gone).not.toHaveBeenCalled()
    a.stop()
    vi.advanceTimersByTime(60_000)
    expect(gone).not.toHaveBeenCalled()
    a.asked()
    vi.advanceTimersByTime(60_000)
    expect(gone).toHaveBeenCalledTimes(1)
  })
})
