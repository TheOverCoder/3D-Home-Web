import { moveAt } from '../../life/read'
import { LifeClock } from './clock'
import type { Told, Written } from './live'
import { worldOf } from './places'

// The days of a place that lives by the brain (./places.ts), written off the page's own thread (./live.ts tells it the farm's time, it answers with the
// lists): a way through a park is found on a fine grid, and a piece of a day took tens of milliseconds on a phone.

const page = globalThis as unknown as { postMessage(a: Written): void; onmessage: ((e: MessageEvent<Told>) => void) | null }
let clock: LifeClock | null = null
let sent = ''
page.onmessage = ({ data }) => {
  if (data.place) clock = new LifeClock(worldOf(data.place), data.seed)
  if (!clock) return
  clock.settle(data.now, data.wet)
  // (only what is new is sent)
  const key = `${clock.begun} ${clock.until}`
  if (key === sent) return
  sent = key
  // (and of each list only from the move before the present one: the page reads no further back)
  const t = data.now - clock.origin
  const lists = Object.fromEntries(Object.entries(clock.lists).map(([id, l]) => [id, l.slice(Math.max(0, moveAt(l, t) - 1))]))
  page.postMessage({ at: data.now, origin: clock.origin, until: clock.until, lists })
}
