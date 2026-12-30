import type { Engine } from '../base/engine'
import type { Thing } from '../base/thing'
import { dice } from '../base/dice'
import type { Row as BaseRow, Style, Values } from '../base/rows'
import { Bench } from './bench'
import { made } from './form'
import { spanAt, type Ask, type Kind, type Row } from './kinds'
import { design, lookOf, LOOKS, type Design, type MetalId } from './looks'
import { SEATS } from './seats'
import { BEDS } from './beds'
import { STORES } from './stores'
import { WET } from './wet'
import { LIGHTS } from './lights'
import { REST } from './rest'
import { HUNG_KINDS } from './hung'
import { SMOKE } from './smoke'
import { SHOP } from './shop'
import { WORK } from './work'
import { LIFE } from './life'
import { TABLES } from './tables'
import { marksOf } from './acts'

export const KINDS: Kind[] = [...SEATS, ...TABLES, ...BEDS, ...STORES, ...WET, ...LIGHTS, ...REST, ...HUNG_KINDS, ...SHOP, ...WORK, ...LIFE, ...SMOKE]
export const kindOf = (id: unknown) => KINDS.find((k) => k.id === id) ?? KINDS[0]

const MOST = 3000
/** How fine a piece is made for a room. */
export const ROOM = 0.7
/** how each piece was made, to make it again with one of its doors apart */
const AGAIN = new WeakMap<Bench, (leaf: number) => Bench>()
/** The same piece with one of its doors or drawers made apart (its `leaf`), and what is behind that one made too. */
export const ajarOf = (b: Bench, leaf: number): Bench => AGAIN.get(b)?.(leaf) ?? b
/** One piece of a set, by its measures: what the engine and the rooms both call. */
export function piece(kind: Kind, D: Design, a: Partial<Ask>, seed: number, fine = 1): Bench {
  const d = dice(seed)
  const go = (q: number, more: Partial<Ask> = {}, S = D, ajar = -1) =>
    made(q, () => {
      const b = new Bench(d.of('piece'), D.wood.c, q)
      b.ajar = ajar
      kind.make(b, S, { w: kind.w[1], d: kind.d[1], h: kind.h[1], seats: 2, sleeps: 2, n: 3, corner: false, dressed: true, cosy: true, extra: false, ...a, ...more })
      if (ajar < 0) AGAIN.set(b, (leaf) => go(q, more, S, leaf))
      return b
    })
  // (a big rich one is made of rounder things with fewer sides; if it is still too much, with less on it)
  let b = go(fine)
  const low = Math.min(fine, ROOM)
  if (b.tris() > MOST && fine > ROOM) b = go(low)
  if (b.tris() > MOST) b = go(low, { dressed: false, cosy: false })
  if (b.tris() > MOST)
    b = go(low, { dressed: false, cosy: false, extra: false, corner: false }, { ...D, door: 'flat', handle: 'groove', buttons: false, back: D.back === 'buttoned' ? 'soft' : D.back })
  return b
}

/** The details a hand may choose, each with "as the look has it" first. */
export const DETAILS: { key: Row & keyof Design; label: string; options: [string, string][] }[] = [
  { key: 'legs', label: 'רגליים', options: [['square', 'מרובעות'], ['round', 'עגולות'], ['turned', 'חרוטות'], ['tapered', 'מתחדדות'], ['splayed', 'נטויות'], ['hairpin', 'סיכה'], ['sled', 'מסגרת'], ['cabriole', 'מגולפות'], ['pedestal', 'רגל אחת'], ['trestle', 'חמורים'], ['panel', 'לוחות'], ['bun', 'כדורים'], ['plinth', 'בסיס סגור']] },
  { key: 'back', label: 'משענת', options: [['slats', 'פסים'], ['spindles', 'מוטות'], ['ladder', 'סולם'], ['panel', 'לוח'], ['cane', 'קש קלוע'], ['cross', 'איקס'], ['vase', 'מגולפת'], ['hoop', 'קשת'], ['soft', 'מרופדת'], ['buttoned', 'כפתורים'], ['shell', 'צדף']] },
  { key: 'arms', label: 'ידיות', options: [['square', 'ישרות'], ['round', 'עגולות'], ['scroll', 'מגולגלות'], ['wood', 'עץ'], ['wing', 'כנפיים']] },
  { key: 'seat', label: 'מושב', options: [['wood', 'עץ'], ['woven', 'קלוע'], ['cushion', 'מרופד']] },
  { key: 'top', label: 'משטח', options: [['planks', 'קרשים'], ['plain', 'ישר'], ['soft', 'פינות עגולות'], ['round', 'עגול'], ['oval', 'סגלגל'], ['live', 'עץ טבעי']] },
  { key: 'edge', label: 'שוליים', options: [['square', 'ישרים'], ['bevel', 'קטומים'], ['round', 'עגולים'], ['ogee', 'מסולסלים']] },
  { key: 'door', label: 'דלתות', options: [['flat', 'חלקות'], ['framed', 'ממוסגרות'], ['planks', 'קרשים'], ['louvre', 'תריס'], ['glass', 'זכוכית'], ['lattice', 'סורג'], ['cane', 'קש קלוע'], ['fluted', 'חריצים']] },
  { key: 'handle', label: 'ידיות פתיחה', options: [['knob', 'כפתור'], ['bar', 'מוט'], ['cup', 'קערית'], ['ring', 'טבעת'], ['groove', 'חריץ']] },
  { key: 'crest', label: 'קו עליון', options: [['flat', 'ישר'], ['arch', 'קשת'], ['swoop', 'גל'], ['scallop', 'שלוש קשתות'], ['crown', 'כתר'], ['step', 'מדרגות'], ['round', 'פינות עגולות']] },
  { key: 'shade', label: 'אהיל', options: [['cone', 'חרוט'], ['drum', 'תוף'], ['dome', 'כיפה'], ['globe', 'כדור'], ['cage', 'כלוב'], ['paper', 'נייר'], ['bell', 'פעמון'], ['basket', 'סלסלה']] },
  { key: 'pattern', label: 'דוגמת הבד', options: [['plain', 'חלק'], ['stripes', 'פסים'], ['checks', 'משבצות'], ['dots', 'נקודות']] },
] // prettier-ignore
export const AUTO: [string, string] = ['auto', 'לפי הסגנון']
export const WOODS = ['#e3c79c', '#d2a566', '#b98a56', '#9a6a3e', '#c29562', '#8a5530', '#7d5230', '#6e3a24', '#4e3427', '#b5a58e']
export const PAINTS = ['#f2ede2', '#a9c7b4', '#8fb0bd', '#4a8cb0', '#5f8078', '#f0d9a0', '#e9d3d4', '#c25b46', '#34509a', '#3f4c54']
export const CLOTHS = ['#ece2d0', '#8fa3a3', '#5d7f8c', '#2f7f80', '#6f7f4a', '#c98a3a', '#c4552d', '#a8493a', '#d98f94', '#7d2b30', '#34496a', '#6a3f86', '#f0b93c', '#5a5f60']

const has = (r: Row) => (v: Values) => kindOf(v.kind).rows.includes(r)
const own = (r: Row) => (v: Values) => v.own === true && has(r)(v)
const rows: BaseRow[] = [
  { key: 'kind', label: 'מה', group: 'מה', kind: 'choice', options: KINDS.map((k) => [k.id, k.label]), usual: 'chair' },
  { key: 'look', label: 'סגנון', group: 'מה', kind: 'choice', options: LOOKS.map((l) => [l.id, l.label]), usual: 'rustic' },
  { key: 'wide', label: 'רוחב', group: 'גודל', kind: 'range', min: 0, max: 1, usual: 0.5, as: '%' },
  { key: 'deep', label: 'עומק', group: 'גודל', kind: 'range', min: 0, max: 1, usual: 0.5, as: '%', when: (v) => kindOf(v.kind).d[0] < kindOf(v.kind).d[2] },
  { key: 'tall', label: 'גובה', group: 'גודל', kind: 'range', min: 0, max: 1, usual: 0.5, as: '%', when: (v) => kindOf(v.kind).h[0] < kindOf(v.kind).h[2] },
  { key: 'seats', label: 'מקומות', group: 'גודל', kind: 'range', min: 2, max: 4, step: 1, usual: 3, as: 'n', when: has('seats') },
  { key: 'corner', label: 'פינתית', group: 'גודל', kind: 'toggle', usual: false, odds: 0.25, when: has('corner') },
  { key: 'sleeps', label: 'לכמה אנשים', group: 'גודל', kind: 'range', min: 1, max: 2, step: 1, usual: 2, as: 'n', when: has('sleeps') },
  { key: 'n', label: 'מגירות ומדפים', group: 'גודל', kind: 'range', min: 1, max: 5, step: 1, usual: 3, as: 'n', when: has('n') },
  ...DETAILS.map((r): BaseRow => ({
    key: r.key,
    label: r.label,
    group: 'צורה',
    kind: 'choice',
    options: [AUTO, ...r.options],
    usual: 'auto',
    when: r.key === 'crest' ? (v) => has('back')(v) || has('door')(v) : has(r.key),
  })),
  { key: 'extra', label: 'גרסה מיוחדת', group: 'צורה', kind: 'toggle', usual: false, odds: 0.35, when: has('extra') },
  { key: 'dressed', label: 'חפצים עליו', group: 'עוד', kind: 'toggle', usual: true, odds: 0.75, when: has('dressed') },
  { key: 'cosy', label: 'כריות ושמיכה', group: 'עוד', kind: 'toggle', usual: true, odds: 0.6, when: has('cosy') },
  { key: 'fine', label: 'פירוט', group: 'עוד', kind: 'range', min: 0.3, max: 1, usual: 1, as: '%', still: true },
  { key: 'plan', label: 'צירוף צבעים', group: 'צבע', kind: 'range', min: 1, max: 6, step: 1, usual: 1, as: 'n' },
  { key: 'finish', label: 'גימור', group: 'צבע', kind: 'choice', options: [AUTO, ['wood', 'עץ'], ['paint', 'צבוע']], usual: 'auto', when: has('paint') },
  {
    key: 'stuff',
    label: 'ריפוד',
    group: 'צבע',
    kind: 'choice',
    options: [AUTO, ['cloth', 'בד'], ['leather', 'עור']],
    usual: 'auto',
    when: (v) => has('cloth')(v) && ['seats'].includes(kindOf(v.kind).group),
  },
  {
    key: 'metal',
    label: 'מתכת',
    group: 'צבע',
    kind: 'choice',
    options: [AUTO, ['iron', 'ברזל'], ['brass', 'פליז'], ['steel', 'פלדה'], ['copper', 'נחושת'], ['gold', 'זהב']],
    usual: 'auto',
    when: has('metal'),
  },
  { key: 'own', label: 'צבעים משלי', group: 'צבע', kind: 'toggle', usual: false, still: true },
  { key: 'wood', label: 'עץ', group: 'צבע', kind: 'colour', from: WOODS, usual: WOODS[3], still: true, when: own('wood') },
  { key: 'paint', label: 'צבע', group: 'צבע', kind: 'colour', from: PAINTS, usual: PAINTS[1], still: true, when: own('paint') },
  { key: 'worn', label: 'שחיקה', group: 'צבע', kind: 'range', min: 0, max: 1, usual: 0.2, as: '%', still: true, when: own('paint') },
  { key: 'cloth', label: 'בד', group: 'צבע', kind: 'colour', from: CLOTHS, usual: CLOTHS[2], still: true, when: own('cloth') },
  { key: 'second', label: 'בד שני', group: 'צבע', kind: 'colour', from: CLOTHS, usual: CLOTHS[0], still: true, when: own('cloth') },
]
/** The set a row of values asks for: the same for a piece and for a whole room. */
export function setOf(v: Values, seed: number): Design {
  const look = lookOf(v.look)
  const details = Object.fromEntries(DETAILS.map((r) => [r.key, v[r.key] as string | undefined]))
  const mine = v.own === true
  return design(
    {
      look,
      plan: (v.plan as number) - 1,
      ...details,
      paint:
        v.finish === 'wood'
          ? null
          : v.finish === 'paint'
            ? mine
              ? (v.paint as string)
              : look.plans[((v.plan as number) - 1) % look.plans.length].paint
            : mine && v.finish === undefined
              ? (v.paint as string)
              : undefined,
      leather: v.stuff === 'leather' ? true : v.stuff === 'cloth' ? false : undefined,
      metal: v.metal === 'auto' ? undefined : (v.metal as MetalId | undefined),
      ...(mine ? { wood: v.wood as string, cloth: v.cloth as string, second: v.second as string, worn: v.worn as number } : {}),
    },
    dice(seed).of('set'),
  )
}
const engine: Engine<Thing> = {
  id: 'furniture',
  title: 'רהיטים',
  v: 1,
  most: MOST,
  rows,
  styles: LOOKS.map((l): Style => ({
    id: l.id,
    label: l.label,
    set: {
      look: l.id,
      kind: { any: KINDS.map((k) => k.id), odds: KINDS.map((k) => k.weight ?? 1) },
      wide: { from: 0, to: 1 },
      deep: { from: 0, to: 1 },
      tall: { from: 0, to: 1 },
      seats: { from: 2, to: 4 },
      sleeps: { any: [1, 2] },
      n: { from: 2, to: 5 },
      plan: { any: l.plans.map((_, k) => k + 1) },
      // (left to the look: its own dice draw each detail from what suits it, and changing the look changes them)
      ...Object.fromEntries([...DETAILS.map((r) => r.key), 'finish', 'stuff', 'metal'].map((k) => [k, 'auto'])),
    },
  })),
  settle: (v) => ({ ...v, plan: Math.min(v.plan as number, lookOf(v.look).plans.length) }),
  make: (v, seed) => {
    const k = kindOf(v.kind)
    const a: Partial<Ask> = { w: spanAt(k.w, v.wide as number), d: spanAt(k.d, v.deep as number), h: spanAt(k.h, v.tall as number) }
    for (const r of ['seats', 'sleeps', 'n', 'corner', 'dressed', 'cosy', 'extra'] as const) if (k.rows.includes(r)) Object.assign(a, { [r]: v[r] })
    const b = piece(k, setOf(v, seed), a, seed, (v.fine as number | undefined) ?? 1)
    b.marks = marksOf(k.id, b, dice(seed).of('acts'))
    return b.done()
  },
}
export default engine
