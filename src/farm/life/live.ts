import type { Move } from '../../life/rows'
import { LifeClock } from './clock'
import { worldOf, type PlaceSpec } from './places'

// The days of a place that lives by the brain (the strollers' park, the farm with its visiting neighbours:
// ./places.ts) as the page has them: written in a worker (./clockWorker.ts) so that no frame pays for it, and on
// the page itself where there is none, or where the picture must be there at once (`now`: where the game is tested).

/** What the page tells the worker, and what it answers. */
/** (`place`: told once, with the first) */
export type Told = { place: PlaceSpec | null; now: number; wet: boolean; seed: number }
/** (`at`: the time it was asked for) */
export type Written = { at: number; origin: number; until: number; lists: Readonly<Record<string, readonly Move[]>> }
/** The hour jumped by more than this (seconds): what was written for the hour before is not shown. */
const JUMPED = 30

/** How often the worker is told the time (seconds): it writes well ahead of it. */
const TELLS = 0.5

export class LiveDays {
  private worker: Worker | null = null
  private own: LifeClock | null = null
  private got: Written = { at: 0, origin: 0, until: -Infinity, lists: {} }
  private now = -Infinity
  private told = -Infinity
  /** `here`: written on the page, all at once */
  constructor(
    private readonly spec: PlaceSpec,
    private readonly seed: number,
    here = false,
  ) {
    if (!here && typeof Worker !== 'undefined') {
      try {
        const w = new Worker(new URL('./clockWorker.ts', import.meta.url), { type: 'module' })
        w.onmessage = (e: MessageEvent<Written>) => {
          if (Math.abs(e.data.at - this.now) < JUMPED) this.got = e.data
        }
        w.onerror = (e) => {
          console.warn('[life] written on the page from now on:', e.message)
          w.terminate()
          this.worker = null
          this.own = new LifeClock(worldOf(this.spec), this.seed)
        }
        this.worker = w
        return
      } catch (e) {
        console.warn('[life] no worker', e)
      }
    }
    this.own = new LifeClock(worldOf(spec), seed)
    this.settles = here
  }
  private settles = false
  private sent = false

  /** The farm's time now (seconds from a midnight) and whether it rains. `real`: the page's own seconds. */
  tell(now: number, wet: boolean, real: number) {
    if (now < this.now - 1 || now > this.now + JUMPED) {
      this.got = { ...this.got, until: -Infinity }
      this.told = -Infinity
    }
    this.now = now
    if (this.own) {
      if (this.settles) this.own.settle(now, wet)
      else this.own.step(now, wet)
      this.got = { at: now, origin: this.own.origin, until: this.own.until, lists: this.own.lists }
    } else if (Math.abs(real - this.told) >= TELLS) {
      this.told = real
      this.worker?.postMessage({ place: this.sent ? null : this.spec, now, wet, seed: this.seed } satisfies Told)
      this.sent = true
    }
  }
  /** Everyone's moves and the farm's second they are counted from; null until the days are written past `now`. */
  days(now: number): Written | null {
    return this.got.until >= now && now >= this.got.origin ? this.got : null
  }
  /** How many seconds ahead of `now` the days are written. */
  ahead(now: number) {
    return this.got.until - now
  }
  end() {
    this.worker?.terminate()
    this.worker = null
  }
}
