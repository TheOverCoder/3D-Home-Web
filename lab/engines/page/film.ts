import { RATES, type Clock } from './doing'
import { el } from './ui'

// The buttons of an act's own time, over the picture: a picture back, stop and go on, a picture on, how fast.

const ICON = {
  play: '<path d="M8 5v14l11-7z"/>',
  stop: '<path d="M8 5v14M16 5v14"/>',
  back: '<path d="M6 5v14M10 12l8-6v12z"/>',
  on: '<path d="M18 5v14M14 12L6 6v12z"/>',
}
export const icon = (k: keyof typeof ICON) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`
const RATE = ['×1', '×½', '×¼']
/** `long`: of the act's round. `to`: plays it again up to a moment. `after`: something was pressed. (A film's buttons go from
 *  left to right in every language: their box is `dir=ltr` in the page's styles.) */
export function filmBar(clock: Clock, long: number, to: (t: number) => void, after: () => void): Node[] {
  const tool = (name: string, inside: string, go: () => void) => {
    const b = el('button', { type: 'button', innerHTML: inside, onclick: () => (go(), after()) })
    b.setAttribute('aria-label', name)
    return b
  }
  const n = Math.max(0, RATES.indexOf(clock.rate as (typeof RATES)[number]))
  return [
    tool('תמונה אחת אחורה', icon('back'), () => to(clock.before(long))),
    Object.assign(
      tool(clock.stopped ? 'להמשיך' : 'לעצור', icon(clock.stopped ? 'play' : 'stop'), () => (clock.stopped = !clock.stopped)),
      { className: 'now' },
    ),
    tool('תמונה אחת קדימה', icon('on'), () => clock.on()),
    tool(`מהירות ${RATE[n]}`, RATE[n], () => (clock.rate = RATES[(n + 1) % RATES.length])),
  ]
}
