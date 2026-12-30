import type { Dresses } from '../life/dresses'
import type { Need } from '../cloth/closet'
import { said } from '../life/tell'
import type { Because } from '../../../src/life/wears'
import { el } from './ui'

// Someone's closet on their card: a small picture of each outfit under the occasion it is for, which is on now and why. A
// tap puts one on; what is on may be praised, and is worn more often after.

const NAMES: Record<Need, string> = { plain: 'יום־יום', work: 'עבודה', sport: 'ספורט', out: 'יציאה', cold: 'מעיל', sleep: 'שינה', robe: 'חלוק' }
const WHY: Record<Because, string> = {
  plain: '{לבוש|לבושה} ליום רגיל',
  work: '{לבוש|לבושה} לעבודה',
  sport: '{יוצא|יוצאת} לספורט',
  party: '{יוצא|יוצאת} למסיבה',
  cold: 'קר בחוץ, אז מעיל',
  rain: 'יורד גשם, אז מעיל',
  sleep: 'בבגדי שינה',
  lazy: 'יום עצלן: פיג׳מה עד הצהריים',
  bath: 'אחרי המקלחת, בחלוק',
}
type Now = NonNullable<ReturnType<Dresses['now']>>
const NS = 'http://www.w3.org/2000/svg'
/** An outfit as two pieces in its own colours: what is above (long, when it is one thing), and what is below. */
function picture(p: Now['closet']['outfits'][number]['parts'], long: boolean) {
  const s = document.createElementNS(NS, 'svg')
  s.setAttribute('viewBox', '0 0 24 24')
  s.setAttribute('aria-hidden', 'true')
  const put = (d: string, c?: string | null) => {
    const e = document.createElementNS(NS, 'path')
    e.setAttribute('d', d)
    e.setAttribute('fill', c || '#c9b99a')
    s.append(e)
  }
  if (p.bottom && !long) put('M8 12h8l1 10h-4l-1-7-1 7H7z', p.bottom.colors?.[0])
  put(long ? 'M9 2l3 2 3-2 5 4-2 4-2-1 2 12H6l2-12-2 1-2-4z' : 'M9 2l3 2 3-2 5 4-2 4-2-1v5H8V9l-2 1-2-4z', (p.over ?? p.top)?.colors?.[0])
  return s
}
/** Their closet, for the card. */
export function closetOn({ closet, on, wear, mine, liked }: Now, she: boolean, to: { wear: (outfit: number) => void; praise: () => void }): HTMLElement {
  const list = closet.outfits.map((o, k) => {
    const name = NAMES[o.for]
    const b = el('button', { type: 'button', onclick: () => to.wear(k) }, picture(o.parts, o.for === 'robe' || !o.parts.bottom), name)
    b.setAttribute('aria-pressed', String(k === on))
    b.setAttribute('aria-label', `ללבוש: ${name}`)
    return b
  })
  const nice = el('button', { type: 'button', className: 'nice', textContent: liked ? '♥' : '♡', onclick: to.praise })
  nice.setAttribute('aria-label', 'איזה יופי של בגד!')
  nice.setAttribute('aria-pressed', String(liked))
  return el('div', { className: 'closet' }, el('p', {}, mine ? said('בחרת {לו|לה} את זה', she) : said(WHY[wear.because], she), nice), el('div', { className: 'wears' }, ...list))
}
/** What of it is written on the card: when this changes, it is written again. */
export const closetKey = (now: Now | null) => (now ? [now.on, now.wear.because, now.mine, now.liked].join() : '')
