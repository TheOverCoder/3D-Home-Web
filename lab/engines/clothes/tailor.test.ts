import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { Store } from '../../people/engine/assemble'
import { middle } from '../../people/engine/kit'
import { overFile, partFile } from '../../people/engine/making'
import { PARTS } from '../../people/engine/parts'
import { ready } from '../../people/sdf'
import { usual } from '../base/rows'
import engine from './engine'
import { sew, type Order, type Parcel } from './bench'
import { Tailor } from './tailor'

// The tailor whose Worker falls, dies without a word or finds no network: a garment comes, or a reason does.

class Fake {
  static last: Fake
  onmessage: ((e: { data: Parcel | 'here' }) => void) | null = null
  onerror: ((e: { preventDefault: () => void }) => void) | null = null
  dead = false
  constructor() {
    Fake.last = this
  }
  postMessage(o: Order) {
    if (this.dead) return
    const breathe = () => (this.onmessage?.({ data: 'here' }), new Promise<void>((go) => setTimeout(go, 0)))
    void sew(o, (p) => !this.dead && this.onmessage?.({ data: p }), breathe)
  }
  terminate() {
    this.dead = true
  }
}
const files = new Map<string, ArrayBuffer>()
beforeAll(async () => {
  await ready
  const s = middle()
  for (const id of ['body', 'head', 'tee-in']) {
    const p = PARTS.find((q) => q.id === id)!
    files.set(id, partFile(id, p.slot, p.make(s), s, 4).slice().buffer as ArrayBuffer)
  }
})
afterEach(() => (vi.unstubAllGlobals(), vi.useRealTimers()))
let net = true
const shop = () => {
  net = true
  vi.stubGlobal('Worker', Fake)
  const cards = PARTS.filter((p) => files.has(p.id))
  return new Tailor(
    new Store(cards, (f) =>
      net ? Promise.resolve(f.endsWith('.over.bin') ? (overFile('none', []).slice().buffer as ArrayBuffer) : files.get(f.split('.')[0])!) : Promise.reject(new Error('Failed to fetch')),
    ),
    'x',
  )
}
const trousers = { values: { ...usual(engine.rows), kind: 'trousers' } }
describe('the tailor', () => {
  it('sews on the page what a fallen worker left, and knows afterwards what it had sewn', async () => {
    const t = shop()
    const c = await t.make(trousers, {})
    expect(c?.id).toBe('made-bottom')
    Fake.last.onerror!({ preventDefault: () => {} })
    // (with another garment: the bench of the page, a fresh one, has never seen the first)
    vi.resetModules()
    await expect(t.fit({ bottom: { id: 'made-bottom' }, top: { id: 'tee-in' } })).resolves.toBeUndefined()
    await expect(t.make({ values: { ...usual(engine.rows), kind: 'top' } }, { bottom: { id: 'made-bottom' } })).resolves.toMatchObject({ id: 'made-top' })
    await expect(t.fit({ bottom: { id: 'made-bottom' }, top: { id: 'made-top' } })).resolves.toBeUndefined()
  }, 30_000)
  it('sews one garment while another that is worn with it was ordered and is not sewn yet', async () => {
    const t = shop()
    // (a hat whose order was dropped for this one)
    await expect(t.make(trousers, { hat: { id: 'made-hat' }, bottom: { id: 'made-bottom' } })).resolves.toMatchObject({ id: 'made-bottom' })
    await expect(t.make({ values: { ...usual(engine.rows), kind: 'top' } }, { bottom: { id: 'made-bottom' }, top: { id: 'made-top' } })).resolves.toMatchObject({ id: 'made-top' })
  }, 30_000)
  it('does not wait for ever for one that died without a word', async () => {
    const t = shop()
    Fake.last.dead = true
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const made = t.make(trousers, {})
    // (once it is asked)
    while (!vi.getTimerCount()) await new Promise((go) => setTimeout(go, 5))
    vi.advanceTimersByTime(20_000)
    expect((await made)?.id).toBe('made-bottom')
  }, 30_000)
  it('says that the network is gone', async () => {
    const t = shop()
    net = false
    await expect(t.make(trousers, {})).rejects.toThrow('Failed to fetch')
  }, 30_000)
})
