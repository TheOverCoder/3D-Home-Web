import { RATES, type Clock } from './doing'
import { el } from './ui'

// The player: the one bar that everything with a time of its own has over its picture. Its line goes with the time and a finger
// may take it anywhere; under it play and pause, a picture on or back, the one before and the one after where there are some,
// and how fast.

const ICON = {
  play: '<path d="M8 5v14l11-7z"/>',
  pause: '<path d="M7 5h3.4v14H7zM13.6 5H17v14h-3.4z"/>',
  prev: '<path d="M6 5h2.4v14H6zM20 5v14L9 12z"/>',
  next: '<path d="M15.6 5H18v14h-2.4zM4 5v14l11-7z"/>',
  back: '<path d="M15 5l-7 7 7 7 1.7-1.7L11.4 12l5.3-5.3z"/>',
  on: '<path d="M9 5l7 7-7 7-1.7-1.7 5.3-5.3-5.3-5.3z"/>',
}
export const icon = (k: keyof typeof ICON) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`
const RATE = ['×1', '×½', '×¼']
export type Player = {
  clock: Clock
  /** of the act's round (seconds) */ long: number
  /** plays it again up to a moment */ to: (t: number) => void
  /** something was pressed */ after: () => void
  /** moments to be seen on the line (seconds) */ marks?: readonly number[]
  /** the one before and the one after; `null`: there is none */ prev?: (() => void) | null
  next?: (() => void) | null
}
/** (A player goes from left to right in every language: its box is `dir=ltr` in the page's styles.) */
export function player({ clock, long, to, after, marks = [], prev, next }: Player): Node[] {
  const tool = (name: string, inside: string, go: (() => void) | null, className = '') => {
    const b = el('button', { type: 'button', className, innerHTML: inside, disabled: !go, onclick: () => (go?.(), after()) })
    b.setAttribute('aria-label', name)
    return b
  }
  const n = Math.max(0, RATES.indexOf(clock.rate as (typeof RATES)[number]))
  const line = el('input', { type: 'range', min: '0', max: String(long), step: '0.01', value: '0' })
  line.setAttribute('aria-label', 'איפה בתנועה')
  // (while a finger has it the time stands, and goes on as it was)
  let was: boolean | null = null
  let want: number | null = null
  line.oninput = () => {
    was ??= clock.stopped
    clock.stopped = true
    want = Number(line.value)
  }
  line.onchange = () => {
    if (was !== null) clock.stopped = was
    was = null
  }
  const go = () => {
    if (!line.isConnected) return
    if (want !== null) {
      clock.again()
      clock.at = want
      to(want)
      want = null
    } else if (was === null) line.value = String(clock.at % long)
    line.style.setProperty('--full', `${(Number(line.value) / long) * 100}%`)
    requestAnimationFrame(go)
  }
  requestAnimationFrame(go)
  const time = el('div', { className: 'line-of-time' }, line)
  for (const t of marks) {
    const e = el('em')
    e.style.left = `${Math.min(100, (t / long) * 100)}%`
    time.append(e)
  }
  return [
    time,
    el(
      'div',
      { className: 'keys' },
      ...(prev === undefined ? [] : [tool('הקודמת', icon('prev'), prev)]),
      tool('תמונה אחת אחורה', icon('back'), () => to(clock.before(long))),
      tool(clock.stopped ? 'להמשיך' : 'להשהות', icon(clock.stopped ? 'play' : 'pause'), () => (clock.stopped = !clock.stopped), 'now'),
      tool('תמונה אחת קדימה', icon('on'), () => clock.on()),
      ...(next === undefined ? [] : [tool('הבאה', icon('next'), next)]),
      tool(`מהירות ${RATE[n]}`, RATE[n], () => (clock.rate = RATES[(n + 1) % RATES.length]), 'rate'),
    ),
  ]
}
