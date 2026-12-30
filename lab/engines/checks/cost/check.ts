import { surprise, type Engine } from '../../base/engine'
import { thingTris, type Thing } from '../../base/thing'
import { wrong } from '../../base/trial'
import buildings from '../../buildings/engine'
import { lines } from '../../buildings/line'
import { yard } from '../../buildings/yard'
import furniture from '../../furniture/engine'
import { room } from '../../furniture/room'
import nature from '../../nature/engine'
import { land } from '../../nature/land'
import { town } from '../../page/joins'
import { MOST } from '../../place/engine'
import toolbox from '../../tools/engine'
import { Finds, type Check, type Kind } from '../shape'

// What things weigh on the screen, and whether they are whole: random ones of every engine, each held to its engine's own
// ceiling (`Engine.most`), and whole places to theirs. What is on the screen now is held to how fast it is drawn.

const KINDS = {
  fails: { label: 'לא נעשה', weight: 3, says: 'המנוע נפל, ושום דבר לא נוצר' },
  heavy: { label: 'כבד מדי', weight: 3, says: 'יותר משולשים ממה שהמנוע מרשה לעצמו' },
  loose: { label: 'לא שלם', weight: 3, says: 'חלק באוויר, חור, או חלק שלא מחובר לכלום' },
  slow: { label: 'המסך איטי', weight: 2, says: 'פחות מ־26 תמונות בשנייה, כבר כמה שניות', counts: 'nothing' },
} as const satisfies Record<string, Kind>
/** Slower than this a hand feels it: the page itself draws fewer points from here (page/things.ts). */
export const SLOW = 26
/** A place may be a little over its ceiling: as its own test has it (place/engine.test.ts). */
const PLACE = Math.round(MOST * 1.15)

/** What may have more triangles than this is not gone over for holes and loose pieces (a piece of land took four seconds): it is made
 *  of trees and stones, and each of those is, by its own engine. */
const GONE_OVER = 40_000
/** The engines of things, as the page has them (page/main.ts): a new one is a word here. */
const ENGINES: readonly Engine<Thing>[] = [buildings, yard, lines, nature, land, room, furniture, toolbox]

/** One of an engine, by the number the page would throw it from: what is wrong with it, and its triangles. */
export function weighed(finds: Finds, e: Engine<Thing>, seed: number): number {
  const show = { tab: 'thing', id: e.id, seed } as const
  const say = (kind: 'fails' | 'heavy' | 'loose', raw: string, note?: string) => finds.add(kind, e.title, `מספר ${seed}`, show, 1, note, raw)
  try {
    // (the recipe has a number of its own, as the page's panel makes it)
    const r = surprise(e, seed)
    const t = e.make(r.values, r.seed)
    const n = thingTris(t)
    if (n > e.most) say('heavy', `${n} of ${e.most}`, `${n.toLocaleString('en')} משולשים, מותר ${e.most.toLocaleString('en')}`)
    const l = !n ? ['nothing'] : e.most > GONE_OVER ? [] : wrong(e.id, t, Infinity)
    if (l.length) say('loose', l.slice(0, 3).join('; '))
    return n
  } catch (x) {
    say('fails', x instanceof Error ? x.message : String(x))
    return 0
  }
}

const check: Check = {
  id: 'cost',
  title: 'משקל ושלמות',
  says: 'עושים דברים אקראיים מכל מנוע, ובודקים שהם לא כבדים מדי לטלפון, ששום חלק לא באוויר ושאין חורים.',
  kinds: KINDS,
  settings: [
    { id: 'things', label: 'כמה מכל מנוע', kind: 'number', min: 1, max: 500, usual: 2, deep: 60 },
    { id: 'places', label: 'כמה מקומות שלמים', kind: 'number', min: 0, max: 100, usual: 1, deep: 20 },
    { id: 'from', label: 'ממספר', kind: 'number', min: 1, max: 9_999_999, usual: 1 },
  ],
  *run(v) {
    const finds = new Finds(KINDS)
    const [each, places, from] = [Number(v.things), Number(v.places), Number(v.from)]
    const all = ENGINES.length * each + places * 8
    const row = (title: string, l: number[], most: number) =>
      [title, l.length, Math.round(l.reduce((s, n) => s + n, 0) / l.length), Math.max(...l), most].map((q) => (typeof q === 'number' ? q.toLocaleString('en') : q))
    const rows: string[][] = []
    let done = 0
    for (const e of ENGINES) {
      const l: number[] = []
      for (let k = 0; k < each; k++) {
        l.push(weighed(finds, e, from + k))
        yield { done: ++done / all, says: e.title, finds: finds.list() }
      }
      rows.push(row(e.title, l, e.most))
    }
    const l: number[] = []
    for (let k = 0; k < places; k++, done += 8) {
      const n = from + k
      const g = town(n)
      let p = g.next()
      while (!p.done) {
        yield { done: done / all, says: `מקום ${n}` }
        p = g.next()
      }
      l.push(p.value.tris)
      if (p.value.tris > PLACE)
        finds.add('heavy', 'מקום שלם', `מקום ${n}`, { tab: 'life', n, month: 4, folk: false, t: 600 }, 1, `${p.value.tris.toLocaleString('en')} משולשים, מותר ${PLACE.toLocaleString('en')}`)
    }
    if (l.length) rows.push(row('מקום שלם', l, PLACE))
    return { sum: `${ENGINES.length * each} דברים ו־${places} מקומות`, tables: [{ title: 'משולשים', head: ['מנוע', 'נעשו', 'בממוצע', 'הכי כבד', 'מותר'], rows }], finds: finds.list() }
  },
  now({ screen }) {
    const finds = new Finds(KINDS)
    if (screen?.slow) finds.add('slow', screen.what, `${screen.tris.toLocaleString('en')} משולשים, ${screen.draws} ציורים`, undefined, 1, `${screen.fps} תמונות בשנייה`)
    return finds.list()
  },
}
export default check
