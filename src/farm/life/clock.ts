import { DAY, HOUR, type Move, type State, type Stir, type World } from '../../life/rows'
import { begin, stir, write } from '../../life/write'

// The clock of a place that lives by the brain (src/life): it is told the farm's time and whether it rains, and keeps the
// people's days written a little ahead of it, a small piece at a call. A day is written from its own midnight, when
// everyone is at home: so whenever the hour jumps (a night slept through, time away, another save) it just begins anew
// at the midnight before, and no day that was missed is played. Each farm day has dice of its own. Nothing here is
// saved, and it knows nothing of the farm but its hour. Pure: no clock of its own, no chance.

/** How far ahead of the present the days are kept written, and how much is written at a call (real seconds). */
export const AHEAD = 40
export const PIECE = 10
/** The hour's jump (seconds) from which the day is begun anew and not written on. */
const JUMP = 2 * HOUR
/** Before this hour of the night the day is written from the midnight before: whoever is still out came out then. */
const SMALL_HOURS = 3.5
/** Rain is told to the brain so far ahead at a time, and again when so little of that is left. */
const RAIN = 60
const RAIN_LEFT = 12

export class LifeClock {
  private w: World | null = null
  private s: State | null = null
  /** the farm's second at which the written days begin (a midnight), and the last one it was told */
  private from = 0
  private last = -Infinity
  private rainTo = -Infinity
  /** how often the days were begun anew, and the rain told since the last time (for whoever judges the days) */
  begun = 0
  told: Stir[] = []
  /** `world`: the place, its chances out of a number (the farm's day when it begins) */
  constructor(
    private readonly world: (n: number) => World,
    private readonly seed = 0,
  ) {}

  /** The place as it is written now (null before the first call), and all that is written. */
  get place(): World | null {
    return this.w
  }
  get state(): State | null {
    return this.s
  }
  /** Everyone's moves, by their names. */
  get lists(): Readonly<Record<string, readonly Move[]>> {
    return this.s?.lists ?? {}
  }
  /** The farm's second of the written days' first midnight: a move's times are counted from it. */
  get origin(): number {
    return this.from
  }
  /** Written up to this second of the farm. */
  get until(): number {
    return this.s ? this.from + this.s.until : -Infinity
  }

  /** One call: `now` is the farm's time in seconds from a midnight, `wet` whether it rains. Writes one piece at most;
   *  true once the days are written past the present (then everyone can be shown). */
  step(now: number, wet = false): boolean {
    if (!this.s || now < this.last - 1 || now > Math.max(this.last, this.until) + JUMP) this.begin(now)
    this.last = now
    const [w, t] = [this.w!, now - this.from]
    let s = this.s!
    if (s.until < t + AHEAD - PIECE || s.until < t) s = write(w, s, Math.min(t + AHEAD, s.until + PIECE))
    // (rain is told at the present, once what is written has come to it)
    if (wet && s.until >= t && this.rainTo < t + RAIN_LEFT) {
      this.rainTo = t + RAIN
      const rain: Stir = { kind: 'rain', t, to: this.rainTo }
      this.told.push(rain)
      s = write(w, stir(w, s, rain), t + AHEAD)
    }
    this.s = s
    return s.until >= t
  }
  /** Calls until the days are written past the present: for a test, and where the picture must be the same at once. */
  settle(now: number, wet = false) {
    while (!this.step(now, wet));
  }

  private begin(now: number) {
    const day = Math.floor(now / DAY)
    const first = now - day * DAY < SMALL_HOURS * HOUR ? day - 1 : day
    this.from = first * DAY
    this.w = this.world(this.seed + first)
    this.s = begin(this.w)
    this.rainTo = -Infinity
    this.told = []
    this.begun++
  }
}
