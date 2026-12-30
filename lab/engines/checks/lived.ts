import { faults, type Fault } from '../../../src/life/rules'
import { DAY, HOUR, type Move, type State, type World } from '../../../src/life/rows'
import { begin, write } from '../../../src/life/write'
import type { Card } from '../../people/engine/rules'
import { ALL } from '../life/events'
import { PEOPLE } from '../life/lives'
import { worldIn } from '../life/of-place'
import { roomsOf, type RoomIn } from '../life/rooms'
import { folk } from '../life/who'
import { town } from '../page/joins'
import { moment, type By, type Cards, type Setting, type Show, type Step, type Values } from './shape'

// Places with days lived in them, for every check that looks at what people do: made just as the page's living world makes
// them, so that each find can be opened there.

/** The seasons, by a month of each. */
export const SEASONS = [['4', 'אביב'], ['7', 'קיץ'], ['10', 'סתיו'], ['1', 'חורף']] as const // prettier-ignore
/** So many live in a place: the neighbours are five, and so are the others. */
const FOLK = 5
export const PLACES = [
  { id: 'places', label: 'כמה מקומות', kind: 'number', min: 1, max: 500, usual: 4, deep: 50 },
  { id: 'days', label: 'כמה ימים בכל מקום', kind: 'number', min: 1, max: 14, usual: 2, deep: 3 },
  { id: 'from', label: 'ממקום מספר', kind: 'number', min: 1, max: 9_999_999, usual: 1 },
  { id: 'who', label: 'מי גר שם', kind: 'choice', options: [['folk', 'אנשים אקראיים'], ['home', 'חמשת השכנים']], usual: 'folk' },
  { id: 'month', label: 'עונה', kind: 'choice', options: SEASONS, usual: '4' },
] as const satisfies readonly Setting[] // prettier-ignore

export type Lived = {
  n: number
  world: World
  rooms: readonly RoomIn[]
  days: number
  /** every move of all the days, by person (a state lets go of what is long over) */
  lists: Readonly<Record<string, readonly Move[]>>
  /** what the judge (src/life/rules.ts) said of each day, each once */
  faults: readonly Fault[]
}
/** The parts as every check has them: those of the engine, with none that were sewn on the page. */
export const cardsIn = (all: ReadonlyMap<string, Card>): Cards => new Map([...all].filter(([id]) => !id.startsWith('made-')))
/** Who lives in a place of this number. */
export const peopleOf = (n: number, random: boolean, cards: Cards) => (random ? folk(cards, n, FOLK) : { people: PEOPLE, looks: null })

/** All the days of a world that is made. */
export function* live(n: number, world: World, days: number): Generator<number, Lived> {
  const lists: Record<string, Move[]> = Object.fromEntries(world.people.map((p) => [p.id, []]))
  const told = new Map<string, Fault>()
  let s: State = begin(world)
  for (let day = 1; day <= days; day++) {
    // (an hour past the last midnight, so that what began before it has its end)
    const to = day * DAY + (day === days ? HOUR : 0)
    while (s.until < to) {
      s = write(world, s, Math.min(to, s.until + HOUR))
      yield (s.until / (days * DAY + HOUR)) * 0.9
    }
    for (const [id, l] of Object.entries(lists)) {
      const now = s.lists[id]
      const k = l.findIndex((m) => m.from >= now[0].from)
      if (k >= 0) l.length = k
      l.push(...now)
    }
    for (const f of faults(world, s)) {
      const key = `${f.rule} ${f.who} ${f.t.toFixed(1)}`
      if (!told.has(key)) told.set(key, f)
    }
    yield (day / days) * 0.95
  }
  for (const l of Object.values(lists)) while (l.length && l[l.length - 1].from >= days * DAY) l.pop()
  return { n, world, rooms: roomsOf(world), days, lists, faults: [...told.values()].filter((f) => f.t < days * DAY) }
}

/** The last places that were lived in: another check over the same ones need not wait for them again. */
const had = new Map<string, Lived>()
const MOST = 12
/** The places a run asks for, one after another, with what each step says; a number in which they cannot live is passed over
 *  (`skipped`), as the page does. */
export function* places(v: Values, { cards }: By): Generator<Step & { place?: Lived; skipped?: string }, void> {
  const [count, days, from, month] = [Number(v.places), Number(v.days), Number(v.from), Number(v.month)]
  let made = 0
  // (so many tries for each at the most: where nobody can live anywhere the run ends, and says so)
  for (let n = from; made < count && n < from + count * 12; n++) {
    const says = `מקום ${n}`
    const key = [n, days, month, v.who].join()
    let q = had.get(key)
    if (!q) {
      const g = town(n)
      let plan = g.next()
      while (!plan.done) {
        yield { done: made / count, says }
        plan = g.next()
      }
      const w = worldIn(n, plan.value, ALL, peopleOf(n, v.who === 'folk', cards).people, true)
      let read = w.next()
      while (!read.done) {
        yield { done: (made + 0.1) / count, says }
        read = w.next()
      }
      if (!read.value.world) {
        yield { done: made / count, says, skipped: read.value.why }
        continue
      }
      const l = live(n, { ...read.value.world, month }, days)
      let day = l.next()
      while (!day.done) {
        yield { done: (made + 0.1 + 0.9 * day.value) / count, says }
        day = l.next()
      }
      q = day.value
      had.set(key, q)
      if (had.size > MOST) had.delete(had.keys().next().value!)
    }
    made++
    yield { done: made / count, says, place: q }
  }
}
/** Opens a place in the living world, at a moment and beside somebody. */
export const showAt = (v: Values, n: number, t: number, who?: string): Show => ({ tab: 'life', n, month: Number(v.month), folk: v.who === 'folk', t, ...(who && { who }) })
/** Where and when, said: "מקום 12, יום 1, 14:30, משה". */
export const said = (q: Lived, t: number, who?: string) => [`מקום ${q.n}`, moment(t), ...(who ? [q.world.people.find((p) => p.id === who)?.name ?? who] : [])].join(', ')
