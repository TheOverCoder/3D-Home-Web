// A Worker that dies without a word (a phone takes its memory back, and nobody is told): while something is asked of it, it is
// heard from now and then, or it is taken for gone.

/** so many seconds without a sound, while it owes an answer, are its end */
const LONG = 15
export class Answers {
  private quiet = 0
  private timer: ReturnType<typeof setInterval> | null = null
  constructor(
    private readonly gone: () => void,
    private readonly long = LONG,
  ) {}
  /** Something was asked. (Whole seconds are counted, not the clock: a page that slept meanwhile has not waited.) */
  asked() {
    this.quiet = 0
    this.timer ??= setInterval(() => {
      if (++this.quiet < this.long) return
      this.stop()
      this.gone()
    }, 1000)
  }
  heard() {
    this.quiet = 0
  }
  /** Nothing is owed any more. */
  stop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }
}
