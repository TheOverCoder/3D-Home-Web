// Work that may wait: a step at a time, in the time a frame leaves over, and none of it while the page is hidden or a hand
// moves something.

/** Nothing was touched for so long (ms). */
const REST = 1000
/** a step is not begun with less than this left of the frame (ms) */
const LEFT = 5
/** … and a page that has no time left gives so much, so often (ms). */
const LEAST = { work: 3, every: 250 }
let touched = -Infinity
/** a finger or a button is down (a slow page may hear of its moves only once in a while) */
let held = false
if (typeof document !== 'undefined')
  for (const what of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel', 'scroll', 'input', 'keydown'])
    document.addEventListener(
      what,
      (e) => {
        const was = held
        if (e instanceof PointerEvent) held = e.type !== 'pointercancel' && e.buttons > 0
        // (a mouse that only passes over the page moves nothing)
        if (e.type !== 'pointermove' || held || was) touched = performance.now()
      },
      { capture: true, passive: true },
    )
const isQuiet = () => !document.hidden && !held && performance.now() - touched > REST

/** (Safari has no idle time to give: a few milliseconds a little later) */
const idle = () =>
  new Promise<() => number>((ok) => {
    const start = (left: () => number) => {
      const until = performance.now() + LEAST.work + LEFT
      ok(() => Math.max(left(), until - performance.now()))
    }
    if ('requestIdleCallback' in window) requestIdleCallback((d) => start(() => d.timeRemaining()), { timeout: LEAST.every })
    else setTimeout(() => start(() => 0), 40)
  })

/** When there is time for a piece of work that cannot be cut up. False: `go` said no meanwhile. */
export async function spare(go: () => boolean): Promise<boolean> {
  do {
    await idle()
    if (!go()) return false
  } while (!isQuiet())
  return true
}

/** Goes through it to its end. Null: `go` said no in its middle. */
export async function quietly<R>(g: Generator<void, R>, go: () => boolean, by: { idle: () => Promise<() => number>; quiet: () => boolean } = { idle, quiet: isQuiet }): Promise<R | null> {
  for (;;) {
    const left = await by.idle()
    if (!go()) return null
    if (!by.quiet()) continue
    do {
      const q = g.next()
      if (q.done) return q.value
    } while (left() > LEFT)
  }
}
