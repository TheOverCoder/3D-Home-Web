import { chanceOf, changed, TURNS } from '../../../../src/life/self'
import type { Sheet } from '../../../../src/life/who'
import type { Wish } from '../../../people/engine/people'
import { fitOf } from '../../cloth/ease'
import { ofOther } from '../../cloth/outfit'
import { sheetIn, someone } from '../../life/who'
import { Finds, type Cards, type Check, type Kind, type Table } from '../shape'

// Many random people, one by one: whether as many of them are as they should be by the engine's own tables, nobody goes
// without clothes, and no two are the same.

const KINDS = {
  share: { label: 'לא לפי המספרים שנקבעו', weight: 3, says: 'יותר מדי או פחות מדי, הרבה מעבר למה שמקרה יכול להסביר', counts: 'people' },
  child: { label: 'ילד שהשתנה', weight: 3, says: 'רק מבוגרים יכולים להיות אחרים ממה שנולדו', counts: 'people' },
  bare: { label: 'חסר בגד', weight: 3, says: 'בלי חולצה או בלי מכנסיים, ושום בגד אחר לא מכסה', counts: 'people' },
  alike: { label: 'שניים אותו דבר', weight: 2, says: 'אותו שיער, אותם בגדים ואותם צבעים בדיוק', counts: 'people' },
} as const satisfies Record<string, Kind>
/** So many times the usual spread from what it should be is no chance (one in sixteen thousand). */
const FAR = 4
/** Of fewer than so many nothing is said. */
const LEAST = 100

export type One = { seed: number; w: Wish; s: Sheet }
const grown = (q: One) => q.s.body.age >= TURNS.from
const wears = (q: One, slot: 'top' | 'bottom', cards: Cards) => (q.w.parts[slot] ? cards.get(q.w.parts[slot].id) : undefined)
const covered = (q: One, slot: 'top' | 'bottom', cards: Cards) => {
  const c = wears(q, slot, cards)
  if (!c) return Object.values(q.w.parts).some((p) => cards.get(p!.id)?.instead?.includes(slot))
  return c.id !== 'bare-torso' || (grown(q) && !q.s.body.she)
}

/** A share with a number it should have: of whom, whether one is of it, and how likely each was to be. */
type Share = { what: string; of: (q: One) => boolean; is: (q: One) => boolean; should: (q: One) => number }
export const sharesOf = (cards: Cards): Share[] => {
  const tight = (q: One) => {
    const c = wears(q, 'top', cards)
    return !!c && fitOf(c) === 'tight'
  }
  const wish = (q: One) => q.s.taste.tight
  return [
    { what: 'נולדו נשים והם גברים', of: grown, is: (q) => changed(q.s.self) && q.s.self.is === 'man', should: () => TURNS.toMan },
    { what: 'נולדו גברים והן נשים', of: grown, is: (q) => changed(q.s.self) && q.s.self.is === 'woman', should: () => TURNS.toWoman },
    { what: 'השתנו עד הסוף, מכל מי שהשתנה', of: (q) => changed(q.s.self), is: (q) => !!q.s.self.full, should: () => TURNS.full },
    { what: 'חולצה צמודה, כולם', of: () => true, is: tight, should: wish },
    { what: 'חולצה צמודה, שריריים', of: (q) => q.s.body.muscle > 0.7, is: tight, should: wish },
    { what: 'חולצה צמודה, כבדים', of: (q) => q.s.body.weight > 0.7, is: tight, should: wish },
    // (their own number goes about the table's: that it does not drift from it)
    { what: 'אוהבים צמוד, מול הטבלה', of: () => true, is: (q) => q.s.taste.tight > chanceOf('tight', q.s.body, q.s.self), should: () => 0.5 },
  ]
}
const pc = (v: number) => `${Math.round(v * 100)}%`

export class Crowd {
  readonly finds = new Finds(KINDS)
  private readonly all: One[] = []
  private readonly looks = new Map<string, number>()
  constructor(private readonly cards: Cards) {}
  add(q: One) {
    this.all.push(q)
    const show = { tab: 'people', seed: q.seed } as const
    const first = `אדם ${q.seed}`
    if (!grown(q) && changed(q.s.self)) this.finds.add('child', 'מתחת לגיל 18', first, show)
    if (!covered(q, 'top', this.cards)) this.finds.add('bare', 'חולצה', first, show)
    if (!covered(q, 'bottom', this.cards)) this.finds.add('bare', 'מכנסיים או חצאית', first, show)
    const worn = Object.entries(q.w.parts)
      .map(([slot, p]) => `${slot} ${p!.id} ${p!.colors?.join()}`)
      .toSorted((a, b) => (a < b ? -1 : 1))
    const look = JSON.stringify([q.w.skin, q.w.hair, worn])
    const twin = this.looks.get(look)
    if (twin !== undefined) this.finds.add('alike', 'נראים זהים', `אדם ${twin} ואדם ${q.seed}`, show)
    else this.looks.set(look, q.seed)
  }
  report() {
    const rows = sharesOf(this.cards).map((s) => {
      const of = this.all.filter(s.of)
      const n = of.filter(s.is).length
      const should = of.reduce((m, q) => m + s.should(q), 0)
      const spread = Math.sqrt(of.reduce((m, q) => m + s.should(q) * (1 - s.should(q)), 0))
      const sure = of.length >= LEAST
      if (sure && Math.abs(n - should) > FAR * spread) {
        const one = of.find(s.is)
        this.finds.add(
          'share',
          s.what,
          one ? `אדם ${one.seed}` : '',
          one && { tab: 'people', seed: one.seed },
          Math.max(1, n),
          `${pc(n / of.length)} מתוך ${of.length}, צריך ${pc(should / of.length)}`,
        )
      }
      return [s.what, of.length, sure ? pc(n / of.length) : 'מעט מדי', of.length ? pc(should / of.length) : '']
    })
    const tables: Table[] = [
      { title: 'כמה יש, וכמה צריך', head: ['מה', 'מתוך', 'יש', 'צריך'], rows },
      this.spread('גילים', (q) => Math.floor(q.s.body.age / 10), (k) => (k ? `${k * 10}–${k * 10 + 9}` : 'עד 9')),
      this.spread('משקל', (q) => (q.s.body.weight < -0.3 ? 0 : q.s.body.weight <= 0.3 ? 1 : q.s.body.weight <= 0.7 ? 2 : 3), (k) => ['רזים', 'רגילים', 'מלאים', 'כבדים'][k]),
      this.spread('כוח', (q) => q.s.strength, (k) => `כוח ${k}`),
      this.spread('בגד של המין השני', (q) => (Object.values(q.w.parts).some((p) => ofOther(this.cards.get(p!.id)!, q.s.self.is)) ? 1 : 0), (k) => ['אין', 'אחד לפחות'][k]),
    ] // prettier-ignore
    return { sum: `${this.all.length} אנשים אקראיים, ${this.all.filter(grown).length} מהם מגיל 18`, tables, finds: this.finds.list() }
  }
  private spread(title: string, of: (q: One) => number, name: (k: number) => string): Table {
    const n = new Map<number, number>()
    for (const q of this.all) n.set(of(q), (n.get(of(q)) ?? 0) + 1)
    return { title, head: ['מה', 'אנשים', 'חלק'], rows: [...n].sort((a, b) => a[0] - b[0]).map(([k, v]) => [name(k), v, pc(v / this.all.length)]) }
  }
}

const check: Check = {
  id: 'people',
  title: 'אנשים אקראיים',
  says: 'עושים מאות אנשים, ובודקים שהחלקים יוצאים כמו שנקבע, שכולם לבושים, ושאין שניים אותו דבר.',
  kinds: KINDS,
  settings: [
    { id: 'people', label: 'כמה אנשים', kind: 'number', min: 10, max: 20_000, usual: 400, deep: 5000 },
    { id: 'from', label: 'מאדם מספר', kind: 'number', min: 1, max: 9_999_999, usual: 1 },
  ],
  *run(v, { cards }) {
    const crowd = new Crowd(cards)
    const [n, from] = [Number(v.people), Number(v.from)]
    for (let k = 0; k < n; k++) {
      const w = someone(cards, from + k)
      crowd.add({ seed: from + k, w, s: sheetIn(w) })
      yield { done: (k + 1) / n, says: `אדם ${from + k}`, ...(k % 50 === 49 && { finds: crowd.finds.list() }) }
    }
    return crowd.report()
  },
  now({ person }, { cards }) {
    const crowd = new Crowd(cards)
    if (person) crowd.add(person)
    return crowd.finds.list()
  },
}
export default check
