// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from 'vitest'

type Saved = { at: number; text: string }
/** A page opened anew over a store: what it wrote, and what the store says. */
async function page(store: Record<string, Saved>) {
  vi.resetModules()
  const { follow, onBrought } = await import('./cloud')
  const { keep, kept } = await import('./ui')
  let next: (s: { docs: { id: string; data: () => Saved }[]; metadata: { fromCache: boolean } }) => void = () => {}
  const brought: string[] = []
  onBrought((k) => brought.push(k))
  const set = vi.fn(async (_id: string, _d: Saved) => {})
  follow({ onSnapshot: (f) => (next = f), doc: (id) => ({ set: async (d) => (set(id, d), void (store[id] = d)) }) }, 10)
  const answers = (fromCache = false) => next({ docs: Object.entries(store).map(([id, d]) => ({ id, data: () => d })), metadata: { fromCache } })
  return { keep, kept, set, brought, answers }
}
beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ now: 1000 })
})

it('writes what lasts once the store has answered, a burst of it once, and nothing on opening', async () => {
  const store = {}
  const p = await page(store)
  p.keep('ui:look', { v: 1 })
  p.keep('room:now', 'x')
  await vi.advanceTimersByTimeAsync(50)
  p.answers(true)
  await vi.advanceTimersByTimeAsync(50)
  expect(p.set).not.toHaveBeenCalled()
  p.answers()
  p.keep('ui:look', { v: 2 })
  p.keep('ui:look', { v: 3 })
  await vi.advanceTimersByTimeAsync(50)
  expect(p.set.mock.calls).toEqual([['ui:look', { at: expect.any(Number), text: '{"v":3}' }]])
  const again = await page(store)
  again.answers()
  await vi.advanceTimersByTimeAsync(50)
  expect(again.set).not.toHaveBeenCalled()
})
it('brings back what an earlier visit kept, though something was changed before the store answered', async () => {
  const p = await page({ 'room:mine': { at: 5, text: '[{"name":"סלון"}]' }, 'room:now': { at: 9, text: '1' }, 'ui:look': { at: 9, text: '{ not' } })
  p.keep('room:mine', [])
  p.answers()
  expect([p.kept('room:mine'), p.brought]).toEqual([[{ name: 'סלון' }], ['room:mine']])
})
it('of the browser and the store the newest is kept', async () => {
  const store = {}
  const p = await page(store)
  p.answers()
  p.keep('ui:look', 'mine')
  await vi.advanceTimersByTimeAsync(50)
  // another device wrote later, and one long ago
  Object.assign(store, { 'ui:look': { at: 9000, text: '"theirs"' } })
  p.answers()
  expect(p.kept('ui:look')).toBe('theirs')
  Object.assign(store, { 'ui:look': { at: 1, text: '"old"' } })
  p.answers()
  expect(p.kept('ui:look')).toBe('theirs')
})
