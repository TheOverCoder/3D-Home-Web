import { AREA_TAGS } from '../../../src/life/areas'
import { CHARACTERS } from '../../../src/life/temper'
import { TAGS } from '../../../src/life/tags'
import type { AnyEngine, Recipe } from '../base/engine'
import type { Value } from '../base/rows'
import { CHECKS } from '../checks'
import { ALL } from '../life/events'
import { GROUPS, type Act } from '../motion/act'
import { ACTS } from '../motion/acts'
import motion from '../motion/engine'
import { FAMILIES } from '../motion/needs'
import { HEFT } from '../tools/heft'

// What the "i" shows: everything the engines' own rows and recipes say of a thing, read out of them as they are. Nothing is
// written here of any one act, piece or person: a row that is added tomorrow is in it, with whoever speaks of it. A field with
// no Hebrew name in WORDS is shown by its own name.

/** One row of a table, by its id: an act, a tag, a kind of furniture, a garment. */
export type Entry = { kind: string; id: string; label: string; row: unknown }
/** A field of something, said. `to`: what it says is a row of its own, and may be opened. */
export type Line = { name: string; text?: string; /** a page that it leads to */ href?: string; to?: Entry; /** the law whose formula it is */ sum?: string; kids?: Line[] }
/** Something on the screen: its name, and whatever holds it. */
export type Subject = { title: string; id?: string; body: unknown; /** rows it is made of, the ones to open first */ rows?: readonly (readonly [table: string, id: string])[] }

const WORDS: Readonly<Record<string, string>> = {
  id: 'id', label: 'שם', title: 'שם', name: 'שם', seed: 'מספר', style: 'סגנון', engine: 'מנוע', values: 'הגדרות', kind: 'סוג', group: 'קבוצה', tags: 'תגיות', emoji: 'סמל', means: 'מה זה', colour: 'צבע', colors: 'צבעים',
  from: 'מגיל', act: 'פעולה', by: 'ליד מה', in: 'באילו חדרים', need: 'איזה צורך', gives: 'כמה עוזר לצורך', secs: 'כמה זמן (שניות)', sign: 'סימן מעל הראש', why: 'במילים', who: 'מי', life: 'סוג חיים', roles: 'תפקידים',
  long: 'אורך (שניות)', loop: 'חוזר על עצמו', upper: 'רק פלג גוף עליון', rest: 'תנוחה', holds: 'מה מחזיקים', hand: 'יד', what: 'מה', needs: 'מה צריך', mood: 'מצב רוח', next: 'מה בא אחרי', clip: 'תנועה מוקלטת', meets: 'רגעי מגע', watches: 'על מה מסתכלים', talks: 'מדברים',
  odds: 'כמה נפוץ', hours: 'שעות', months: 'חודשים', every: 'כל כמה שעות', only: 'רק למי שאוהב', leads: 'מוביל אל', apart: 'מרחק ביניהם (מטר)', face: 'לאן פונים', couple: 'רק לזוג', kg: 'משקל (ק״ג)', traits: 'תכונות', friends: 'חברים', likes: 'אוהבים', home: 'בית', age: 'גיל', walk: 'מהירות הליכה',
  figure: 'גוף', height: 'גובה (מטר)', weight: 'משקל (‎-1 עד 1)', muscle: 'שריר', frame: 'מבנה (0 אישה, 1 גבר)', parts: 'חלקים ובגדים', skin: 'גוון עור', eyes: 'עיניים', hair: 'שיער', moves: 'דרך תנועה', temper: 'אופי', body: 'גוף', self: 'זהות', taste: 'טעם', strength: 'חוזק (1 עד 10)', build: 'מבנה', tall: 'גובה', character: 'אופי',
  size: 'גודל (מטר)', tris: 'משולשים', draws: 'ציורים', marks: 'נקודות שימוש', solids: 'גופים שנתקעים בהם', at: 'איפה', yaw: 'סיבוב', turn: 'סיבוב', settings: 'הגדרות', kinds: 'סוגים', slot: 'איפה לובשים', covers: 'מכסה', items: 'חפצים', people: 'אנשים', words: 'מילים', rooms: 'חדרים', spots: 'מקומות',
  base: 'תנוחת בסיס', play: 'איך זה נעשה', vary: 'כמה משתנה', hits: 'רגע המגע', stays: 'נשארים במקום', seat: 'גובה המושב', lifts: 'מה מרימים', on: 'על מה', into: 'לתוך', instead: 'במקום', nextAt: 'מתי הבא', lit: 'דולק', flies: 'עף', opens: 'פותח', own: 'שורה משלה',
  roof: 'תחת גג', care: 'טיפול', dry: 'רק כשיבש', wet: 'רק כשרטוב', leaves: 'עלים', takes: 'כמה לוקח', here: 'כאן', clearOf: 'רחוק מ', bare: 'בלי בגד עליון', lines: 'משפטים', haul: 'סוחבים', told: 'במילים', when: 'מתי', brings: 'מביא', asks: 'שואל', harms: 'פוגע ב', he: 'שם', of: 'מאיזה סוג', carried: 'רק ביד', keeps: 'כל אחד עם שלו', among: 'חלק מ', says: 'הסבר', run: 'איך רץ',
  cloth: 'אפשר לשנות דוגמה', tuck: 'תחוב פנימה', bulk: 'עובי', slim: 'צמוד', press: 'איפה השיער נכנס', fam: 'משפחה', red: 'אדום', eye: 'עין', tips: 'קצוות', thing: 'חפץ', sort: 'סוג', rows: 'הגדרות', styles: 'סגנונות', v: 'גרסה', most: 'הכי הרבה משולשים', bones: 'עצמות', call: 'קורא ל', is: 'זהות', born: 'נולדו', watch: 'לראות', over: 'תנוחה', acts: 'פעולות', chair: 'גובה כיסא',
  top: 'חולצה', bottom: 'מכנסיים או חצאית', shoes: 'נעליים', hat: 'כובע', beard: 'זקן', glasses: 'משקפיים', socks: 'גרביים', neck: 'צוואר', brows: 'גבות', head: 'ראש', jewel: 'תכשיט', wrist: 'פרק יד', hands: 'ידיים', back: 'גב', offer: 'מה עושים', scene: 'סצנה', site: 'נקודה', because: 'למה בחרו', way: 'הדרך', to: 'עד', does: 'מה עושה', steps: 'שלבים', within: 'תוך כמה שעות', recipe: 'מתכון', heft: 'משקל ועובי', thick: 'עובי (מ״מ)', things: 'מה צריך במקום', loose: 'גמישות (שעות)', blocks: 'שעות היום', weigh: 'מה מעדיפים', line: 'במשפט', set: 'הגדרה',
} // prettier-ignore
export const wordOf = (key: string) => WORDS[key] ?? key

// ── the tables: every row of every one, by its id ──
type Table = [kind: string, rows: () => Iterable<readonly [id: string, label: string, row: unknown]>]
const rowsOf = (l: readonly { id: string; label?: string; why?: string; told?: string; because?: string; title?: string }[]) => () =>
  l.map((r) => [r.id, r.label ?? r.title ?? r.why ?? r.told ?? r.because ?? r.id, r] as const)
const RESTS = motion.rows.find((r) => r.key === 'rest')
/** An act as its table holds it: its group and how one is, by their names. */
export const actRow = (a: Act) => ({ ...a, group: GROUPS[a.group], rest: (RESTS?.kind === 'choice' && RESTS.options.find(([id]) => id === a.rest)?.[1]) || a.rest })
/** the tables that whoever shows something may name */
export const OF = { act: 'פעולה', tag: 'תגית', offer: 'בחירה בעולם החי', scene: 'סצנה', law: 'חוק פיזיקה', life: 'סוג חיים', trait: 'תכונה', part: 'חלק של דמות' } as const
const TABLES: readonly Table[] = [
  [OF.act, () => [...ACTS.values()].map((a) => [a.id, a.label, actRow(a)] as const)],
  [OF.tag, rowsOf(TAGS)],
  ['מילה של חדר', rowsOf(AREA_TAGS)],
  [OF.offer, rowsOf(ALL.offers)],
  [OF.scene, rowsOf(ALL.scenes)],
  [OF.life, rowsOf(ALL.lives)],
  [OF.trait, rowsOf(ALL.traits)],
  ['אירוע', rowsOf(ALL.events)],
  ['מטרה', rowsOf(ALL.goals ?? [])],
  ['אופי', () => Object.entries(CHARACTERS).map(([id, c]) => [id, c.he, c] as const)],
  ['משפחת חפצים', () => Object.entries(FAMILIES).map(([id, f]) => [id, f.label, f] as const)],
  ['בדיקה', rowsOf(CHECKS)],
]
const ENGINE = 'מנוע'
const styleOf = (e: AnyEngine) => `סגנון של ${e.title}`
export const choiceOf = (e: { title: string }, label: string) => `${e.title}, ${label}`
/** What an engine offers by an id of its own: its looks, and every choice of its rows. */
const ofEngine = (e: AnyEngine): Entry[] => [
  { kind: ENGINE, id: e.id, label: e.title, row: { v: e.v, most: e.most, rows: e.rows.map((r) => r.label), styles: e.styles.map((s) => s.id) } },
  ...e.styles.map((s) => ({ kind: styleOf(e), id: s.id, label: s.label, row: s })),
  ...(e === (motion as unknown) ? [] : e.rows).flatMap((r) =>
    r.kind === 'choice'
      ? r.options.map(([id, label]) => {
          const h = e.id === 'tools' ? HEFT[id] : undefined
          return { kind: choiceOf(e, r.label), id, label, row: { id, label, engine: e.id, set: r.key, group: r.group, ...(h && { heft: { kg: h[0], thick: h[1] } }) } }
        })
      : [],
  ),
]

/** Fields whose words are their own, though a row somewhere has the same id. */
const OWN = new Set(['', ':', 'id', 'label', 'need', 'kind', 'slot', 'set', 'group'])
/** What a recipe says of a row of its engine, by that row's own name for it. */
export class Ref {
  constructor(
    /** the table it is a row of */
    readonly kind: string,
    readonly id: string,
    readonly label: string,
  ) {}
}

/** Words that lead to a page of their own (a line of the code). */
export class Link {
  constructor(
    readonly label: string,
    readonly href: string,
  ) {}
}

/** Everything by its id, and who speaks of it. Made once, when it is first asked for. */
export class Book {
  readonly all: Entry[]
  private readonly by = new Map<string, Entry[]>()
  private readonly uses = new Map<Entry, { of: Entry; as: string }[]>()
  private readonly fields = new Map<string, string>()
  constructor(engines: readonly AnyEngine[], more: readonly Entry[] = []) {
    this.all = [...TABLES.flatMap(([kind, rows]) => [...rows()].map(([id, label, row]): Entry => ({ kind, id, label, row }))), ...engines.flatMap(ofEngine), ...more]
    for (const e of this.all) this.by.set(e.id, [...(this.by.get(e.id) ?? []), e])
    const all = this.all.map((e) => [e, [...words(e.row)]] as const)
    // (which table a field speaks of is counted, not written down: an act's "tags" says tags, a garment's its own words)
    const says = new Map<string, Set<string>>()
    for (const [e, l] of all)
      for (const [said, as] of l) if (!OWN.has(as)) for (const key of [`${e.kind}/${as}`, as]) says.set(key, (says.get(key) ?? new Set()).add(said)) // prettier-ignore
    for (const [key, ids] of says) {
      const n = new Map<string, number>()
      for (const id of ids) for (const kind of new Set(this.get(id).map((e) => e.kind))) n.set(kind, (n.get(kind) ?? 0) + 1)
      const [best] = [...n].sort((a, b) => b[1] - a[1] || Number(key.startsWith(`${b[0]}/`)) - Number(key.startsWith(`${a[0]}/`)))
      if (best && best[1] / ids.size >= 0.8) this.fields.set(key, best[0])
    }
    for (const [e, l] of all)
      for (const [said, as] of l) {
        const to = this.ref(as, said, e.kind)
        if (!to || to === e) continue
        const u = this.uses.get(to) ?? []
        if (!u.some((q) => q.of === e)) u.push({ of: e, as })
        this.uses.set(to, u)
      }
  }
  get = (id: string): readonly Entry[] => this.by.get(id) ?? []
  has = (id: string) => this.by.has(id)
  /** Which rows speak of this id, and in which of their fields. */
  usedBy = (e: Entry) => this.uses.get(e) ?? []
  find(text: string, most = 40): Entry[] {
    const t = text.trim().toLowerCase()
    if (!t) return []
    const rank = (e: Entry) => (e.id === t || e.label === t ? 0 : e.id.startsWith(t) || e.label.startsWith(t) ? 1 : 2)
    return this.all.filter((e) => e.id.toLowerCase().includes(t) || e.label.toLowerCase().includes(t)).sort((a, b) => rank(a) - rank(b)).slice(0, most) // prettier-ignore
  }
  row = (kind: string, id: string) => this.get(id).find((e) => e.kind === kind)
  /** What this field says is a row of a table: the table that nearly all that this field ever says is in. */
  private ref(field: string, id: string, from?: string): Entry | undefined {
    const kind = this.fields.get(from ? `${from}/${field}` : field)
    return kind ? this.row(kind, id) : undefined
  }
  /** `from`: the table that it is a row of */
  lines = (body: unknown, from?: string) => linesOf(body, (field, said) => (said instanceof Ref ? this.row(said.kind, said.id) : this.ref(field, said, from)))
}
/** A law's formula: its text, and the sticker of it (sticker.ts). */
export class Sum {
  constructor(
    readonly law: string,
    readonly text: string,
  ) {}
}
/** Every word a row says, with the field it says it in; a key that is an id (what a trait weighs) is one too. */
function* words(x: unknown, as = '', deep = 0): Generator<[said: string, as: string]> {
  if (typeof x === 'string') yield [x, as]
  if (!x || typeof x !== 'object' || deep > 5 || !isPlain(x)) return
  for (const [k, v] of Object.entries(x)) {
    const list = Array.isArray(x)
    // (what a field is keyed by is another thing than what it says)
    if (!list && deep) yield [k, `${as}:`]
    yield* words(v, list ? as : k, deep + 1)
  }
}
const isPlain = (x: object) => Array.isArray(x) || [Object.prototype, null].includes(Object.getPrototypeOf(x) as never)

// ── any value, in lines ──
const MANY = 30
const num = (n: number) => (Number.isFinite(n) ? String(Math.round(n * 1000) / 1000) : '∞')
/** Something short, in one line; null: it has too much in it. */
function short(v: unknown): string | null {
  if (typeof v === 'number') return num(v)
  if (typeof v === 'boolean') return v ? 'כן' : 'לא'
  if (typeof v === 'string') return v
  if (Array.isArray(v) && v.length <= 6 && v.every((q) => typeof q === 'number')) return v.map((q) => num(q as number)).join(' · ')
  return null
}
type Known = (field: string, said: string | Ref) => Entry | undefined
/** `field`: what a list is a list of. */
export function linesOf(x: unknown, known: Known = () => undefined, deep = 0, field = ''): Line[] {
  if (!x || typeof x !== 'object') return []
  const all = x instanceof Map ? [...x.entries()].map(([k, v]) => [String(k), v] as const) : Object.entries(x)
  const list = Array.isArray(x)
  const out: Line[] = []
  for (const [k, v] of all.slice(0, MANY)) {
    if (v === undefined || v === null || typeof v === 'function') continue
    const name = list ? '' : wordOf(k)
    const text = short(v)
    if (v instanceof Link) out.push({ name, text: v.label, href: v.href })
    else if (v instanceof Sum) out.push({ name, text: v.text, sum: v.law })
    else if (v instanceof Ref) out.push({ name, text: v.label, to: known(k, v) })
    else if (text !== null) {
      const own = list ? field : k
      const to = typeof v === 'string' ? known(own, v) : list ? undefined : known(`${field}:`, k)
      // (a list with an id for its key: "care: 0.3" reads by the tag's own name)
      if (to && typeof v !== 'string') out.push({ name: to.label, text, to })
      else out.push({ name, text: to?.label ?? text, ...(to && { to }) })
    } else if (ArrayBuffer.isView(v)) out.push({ name, text: `${(v as unknown as ArrayLike<number>).length} מספרים` })
    else if (!(v instanceof Map) && !isPlain(v)) continue
    else {
      const kids = deep < 6 ? linesOf(v, known, deep + 1, list ? field : k) : []
      if (!kids.length) continue
      const said = Array.isArray(v) || v instanceof Map ? `${v instanceof Map ? v.size : v.length}` : ''
      // (a list of words is one line for each)
      out.push({ name: name || titleOf(v) || `${out.length + 1}`, ...(said && { text: said }), kids })
    }
  }
  if (all.length > MANY) out.push({ name: '', text: `ועוד ${all.length - MANY}` })
  return out
}
const titleOf = (v: unknown) => {
  const o = v as Record<string, unknown>
  return ['label', 'title', 'name', 'why', 'id', 'what', 'kind', 'act'].map((k) => o[k]).find((q) => typeof q === 'string') as string | undefined
}

/** A recipe as whoever set it reads it: each of its rows by its own name, and what was chosen by its own. */
export function recipeOf(e: AnyEngine, r: Recipe): Record<string, unknown> {
  const said = (v: Value, k: string) => {
    const row = e.rows.find((q) => q.key === k)
    return row?.kind === 'choice'
      ? new Ref(choiceOf(e, row.label), String(v), row.options.find(([id]) => id === v)?.[1] ?? String(v))
      : row?.kind === 'range' && row.as === '%'
        ? `${Math.round((v as number) * 100)}%`
        : v
  }
  const live = e.rows.filter((q) => !q.when || q.when(r.values))
  return {
    engine: new Ref(ENGINE, e.id, e.title),
    seed: r.seed,
    ...(r.style && { style: new Ref(styleOf(e), r.style, e.styles.find((s) => s.id === r.style)?.label ?? r.style) }),
    values: Object.fromEntries(live.map((q) => [q.label, said(r.values[q.key], q.key)])),
  }
}
/** All of it as text, for whoever it is sent to. */
export function textOf(title: string, lines: readonly Line[], deep = 0): string {
  const pad = '  '.repeat(deep)
  return [...(deep ? [] : [title]), ...lines.map((l) => `${pad}${[l.name, l.text].filter(Boolean).join(': ')}${l.kids ? `\n${textOf('', l.kids, deep + 1)}` : ''}`)].join('\n')
}
