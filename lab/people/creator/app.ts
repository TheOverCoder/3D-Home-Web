import { assemble, Store, type Person } from '../engine/assemble'
import { bring as fromNet } from '../engine/bring'
import { dressed, anyone, CLOTHES, EYES, HAIRS, LIDS, read, SKINS, SPOTS, wear, type Locks } from '../engine/dress'
import { FEATURE_NAMES, TONGUE_NAMES, type Feature } from '../engine/faceFields'
import type { Slot } from '../engine/kit'
import { diceOf, INKS, POLISH, quirksBy, rootsOf, type Quirks } from '../engine/looks'
import { frameAt, HERS, HIS, isGrown, isWoman, TOUCHES, touchesFor } from '../engine/touches'
import { drawingOf, type PrintName } from '../../engines/cloth/prints'
import { faceIn, FORMS, heights, MOST, person, tintOf, WISHES, type Figure, type Tweak, type Wish } from '../engine/people'
import { LIMIT, type Marks, type Teeth, type Worn } from '../engine/recipe'
import type { Card } from '../engine/rules'
import { Board } from '../../engines/page/board'
import { act, choice, colour, head, isField, range, toggle, type Field, type Item, type Kind, type Option } from '../../engines/page/field'
import { resets } from '../../engines/page/reset'
import { saving } from '../../engines/page/saving'
import { $, el, keep as keepAs, kept as keptAs } from '../../engines/page/ui'
import type { Row } from '../../engines/base/rows'
import tools3d, { TOOL_NAMES } from '../../engines/tools/engine'
import { OCCASIONS, outfit } from '../../engines/cloth/outfit'
import { HAIR_KINDS } from '../engine/hairs'
import { fitAll, type Values } from '../../engines/base/rows'
import { settled } from '../../engines/base/engine'
import clothes, { specOf } from '../../engines/clothes/engine'
import { Tailor } from '../../engines/clothes/tailor'
import { actOf, charactersAt, loadClips, WAY_KINDS, waysIn, WAYS_OF, waysFor, type Rest, type WayKind, type What } from '../../engines/motion/engine'
import { actFor } from '../engine/hands'
import { offered, otherFor, suit } from './meet'
import { Fitting, FACE, viewOf, WHOLE, type View } from './fitting'
import { through } from './held'
import { HOW, Stage, type Close } from './stage'

// The creator: a person is a few words (`Wish`), every control changes them, and the person is made again from them.

/** A garment that was sewn for them and is in no catalogue: the clothes engine's values. */
export type Sewn = { values: Values; style?: string }
type Me = Wish & { name: string; made?: Partial<Record<Slot, Sewn>> }
const stage = new Stage($<HTMLCanvasElement>('view'))
stage.held.tell = (on) => ($('eye').hidden = !on)
$('eye').onclick = () => stage.held.usual()
through($('stage'), stage.canvas)
let cards = new Map<string, Card>()
let store: Store
let tailor: Tailor
let stock: (s: Store) => void
const stocked = new Promise<Store>((ok) => (stock = ok))
let me: Me = structuredClone(WISHES.farmer)
/** what one person has and another may not: so that nothing of theirs stays on whoever comes after */
const NOTHING: Partial<Me> = {
  who: undefined,
  eye2: undefined,
  white: undefined,
  teeth: undefined,
  touches: undefined,
  marks: undefined,
  face: undefined,
  rest: undefined,
  lips: undefined,
  comb: undefined,
  stubble: undefined,
  tips: undefined,
  moves: undefined,
}
let tab = 'who'
let slot: Slot = 'top'
const lock: Locks = {}

// ── how they move ──
/** what they were asked to do (the motion engine's values), done in this person's own way */
let does: Values = {}
const howOf = (who: Wish, v: Values): Values => {
  const age = Math.max(5, Math.min(85, who.figure.age))
  return { ...HOW, age, ...waysIn(who.moves), ...v, act: v.act ? actOf(v.act as string, who.moves, age, v.rest as Rest) : 'none' }
}
const same = (a: Values, b: Values) => JSON.stringify(a) === JSON.stringify(b)
const move = (v: Values) => {
  does = v
  stage.move(howOf(me, v))
}
/** Someone else, or the same one changed: they go on with it in their own way (a movement made by hand stays as it is). */
function turned(to: () => void) {
  const theirs = same(stage.how, howOf(me, does))
  to()
  if (theirs) move(does)
}

// ── what was, for undo ──
const past: string[] = []
let future: string[] = []
let held = ''
/** Changes the person. `live`: while a finger still moves (one step to undo for the whole of it). */
function change(next: Partial<Me>, live = false) {
  if (!held) held = JSON.stringify(me)
  turned(() => (me = { ...me, ...next }))
  if (!live) settle()
  void make()
}
function settle() {
  if (held && held !== JSON.stringify(me)) {
    past.push(held)
    if (past.length > 60) past.shift()
    future = []
  }
  held = ''
  keep('now', me)
  tools()
}
/** Another engine's panel on this same person (clothes, cloth, movement): it has the dice and the undo meanwhile. */
export type Guest = { show: () => void; surprise: () => void; undo: () => void; redo: () => void; back: boolean; ahead: boolean }
let guest: Guest | null = null
export function lodge(g: Guest | null) {
  guest = g
  // (what they wear and how they move is seen on all of them, unless a hand put the camera where it is)
  if (g && !stage.held.on) zoom(false)
  tools()
  show()
}
export const tools = () => {
  $<HTMLButtonElement>('undo').disabled = !(guest ? guest.back : past.length)
  $<HTMLButtonElement>('redo').disabled = !(guest ? guest.ahead : future.length)
}
function back(from: string[], to: string[]) {
  const s = from.pop()
  if (!s) return
  to.push(JSON.stringify(me))
  turned(() => (me = JSON.parse(s) as Me))
  keep('now', me)
  tools()
  void make()
  show()
}
$('undo').onclick = () => (guest ? guest.undo() : back(past, future))
$('redo').onclick = () => (guest ? guest.redo() : back(future, past))

const keep = (k: string, v: unknown) => keepAs(`people:${k}`, v)
const kept = <T>(k: string) => keptAs<T>(`people:${k}`)

// ── the person, made again: one at a time, the newest wins ──
let busy = false
let again = false
/** why whoever stands there is not all that was asked for; empty: they are */
let why = ''
/** What went wrong is said over the picture, with what the engine itself said of it (it can be copied from there). */
function failed(text: string, x?: unknown) {
  why = x === undefined ? '' : x instanceof Error ? x.message : typeof x === 'string' ? x : JSON.stringify(x)
  $('wait').hidden = $('sewing').hidden = true
  $('fail').hidden = !text
  $('fail-says').textContent = text
  $('fail-why').textContent = why
}
/** Their recipe. (A hat sewn just now tells by itself whether it is open at the top: only a closed one presses hair.) */
const whole = (who: Me) => person(who.name, who, who.parts.hat?.id === 'made-hat' && store.has('made-hat') ? !store.card('made-hat').press : undefined)
async function make() {
  if (busy) {
    again = true
    return
  }
  busy = true
  try {
    // (a tab that opens with the page asks before the parts are here)
    await stocked
    do {
      again = false
      let who = me
      let torn: unknown
      try {
        if (!(await sewn(who))) {
          again = true
          continue
        }
      } catch (x) {
        // (a garment that cannot be sewn does not take the person with it: they wear a plain one meanwhile)
        console.error(x)
        torn = x
        who = { ...who, parts: plainly(who.parts), made: undefined }
      }
      const p = await assemble(store, whole(who))
      const did = stage.doing
      // (made another who may not do what the two did, younger or with a wide hat: the other one goes, and so does its button)
      if (did && other && !suit(did, who, other.who)) stage.leave()
      stage.put(p, who.figure.age)
      if (did && !stage.doing) show()
      hand()
      if (torn === undefined) failed('')
      else failed('הבגד לא נתפר, ובינתיים יש במקומו בגד פשוט.', torn)
      $('name').textContent = me.name || 'דמות חדשה'
    } while (again)
  } catch (e) {
    console.error(e)
    failed('הדמות לא נטענה.', e)
  }
  busy = false
}
/** The same clothes, with a plain one of the catalogue in the place of each that was sewn. */
function plainly(parts: Me['parts']): Me['parts'] {
  const out = { ...parts }
  for (const [s, p] of Object.entries(parts) as [Slot, { id: string }][]) {
    if (!p.id.startsWith('made-')) continue
    const plain = PLAIN.parts[s]
    if (plain) out[s] = plain
    else delete out[s]
  }
  return out
}
/** The clothes that were made for them, sewn if they are not yet, and how all they wear goes together. False: they were
 *  changed meanwhile. */
const ready = new Map<string, string>()
async function sewn(who: Me): Promise<boolean> {
  let some = false
  for (const s of CLOTHES) {
    const id = who.parts[s]?.id
    const o = who.made?.[s]
    if (!id?.startsWith('made-') || !o) continue
    some = true
    const key = JSON.stringify(o)
    if (ready.get(id) === key) continue
    ready.delete(id)
    $('sewing').hidden = false
    const card = await tailor
      .make(o, who.parts, (c) => {
        // (a quick one first, so that there is something to see)
        // (without what else is ordered and not sewn yet)
        const parts = Object.fromEntries(Object.entries({ ...who.parts, [s]: { ...who.parts[s]!, id: c.id } }).filter(([, w]) => w && store.has(w.id)))
        if (me === who) void assemble(store, whole({ ...who, parts })).then((p) => me === who && stage.put(p), () => {}) // prettier-ignore
      })
      .finally(() => ($('sewing').hidden = true))
    if (!card) return false
    cards.set(card.id, card)
    ready.set(id, key)
  }
  if (some) await tailor.fit(who.parts)
  return true
}
/** A garment by its values, as a card the rules know. */
function cardOf(o: Sewn): Card {
  const { make: _, ...card } = specOf(settled(clothes, fitAll(clothes.rows, o.values)), { style: o.style })
  card.id = `made-${card.slot}`
  cards.set(card.id, card)
  return card
}
/** A person from a text, with what was sewn for them. */
function open(text: string): (Wish & { name?: string; made?: Me['made'] }) | null {
  const made: Me['made'] = {}
  try {
    const o = (JSON.parse(text) as { made?: Record<string, Sewn> }).made
    for (const q of Object.values(o ?? {})) {
      if (!q?.values || typeof q.values !== 'object') continue
      const values = settled(clothes, fitAll(clothes.rows, q.values))
      const style = typeof q.style === 'string' ? q.style.slice(0, 24) : undefined
      made[cardOf({ values, style }).slot] = { values, style }
    }
  } catch {
    return null
  }
  const w = read(cards, text)
  return w && { ...w, made }
}
let inHand = ''
/** what they hold, made only when it is another */
function hand() {
  const key = me.hold && TOOL_NAMES.includes(me.hold.what) ? `${me.hold.what} ${me.hold.seed}` : ''
  if (key === inHand) return
  inHand = key
  stage.carry(key ? me.hold! : null)
}
$('again').onclick = () => {
  failed('')
  $('wait').hidden = !!stage.person
  void (store ? make() : start())
}
$('fail-copy').onclick = () => {
  const text = `${$('fail-says').textContent} ${why} · ${document.documentElement.dataset.build ?? ''} · ${navigator.userAgent}`
  navigator.clipboard?.writeText(text).then(
    () => ($('fail-copy').textContent = 'הועתק'),
    () => ($('fail-why').textContent = text),
  )
}

// ── controls ──
const panel = $('panel')
const COLORS = [
  '#f4efe4',
  '#e0a63a',
  '#d9734e',
  '#c8473f',
  '#8c3548',
  '#d98c86',
  '#a78db5',
  '#5b4a72',
  '#3f86a8',
  '#2f4a6a',
  '#47678c',
  '#2f7f7b',
  '#6f8f4e',
  '#3f5a40',
  '#c9ab7c',
  '#8a5a34',
  '#4a2e1e',
  '#2a2a2e',
]
const much = (v: number) => `${Math.round(v * 100)}`
const percent = (v: number) => (Math.abs(v) < 0.005 ? '0' : `${v > 0 ? '+' : ''}${Math.round(v * 100)}`)
/** What a field does: the person is changed so, and once the finger let go all is looked at again. */
const by =
  <V>(of: (v: V) => Partial<Me>) =>
  (v: V, live = false) => {
    change(of(v), live)
    if (!live) show()
  }
/** a range, a colour, a yes or no and a choice that change the person */
const slide = (label: string, v: number, ends: readonly [number, number], text: (v: number) => string, of: (v: number) => Partial<Me>, usual?: number) => range(label, v, ends, text, by(of), { usual })
const paint = (label: string, v: string | null | undefined, from: readonly string[], of: (c: string) => Partial<Me>) => colour(label, v, from, by(of))
const yes = (label: string, v: boolean, of: (v: boolean) => Partial<Me>) => toggle(label, v, by(of))
const note = (text: string) => el('p', { className: 'note', textContent: text })
/** what has no picture of its own */
const BARE: string[] = ['head', 'body', 'eyes']
/** A part's picture, or a person's, on the one sheet of them (build.mjs lays it: ten in a row, the parts and then the people). */
function pic(id: string, who = false) {
  const parts = [...cards.values()].filter((c) => !BARE.includes(c.slot) && !c.id.startsWith('made-'))
  const people = Object.keys(WISHES)
  const k = who ? parts.length + people.indexOf(id) : parts.findIndex((c) => c.id === id)
  const rows = Math.ceil((parts.length + people.length) / 10)
  const box = el('span', { className: 'pic' })
  box.style.backgroundSize = `1000% ${rows * 100}%`
  box.style.backgroundPosition = `${((k % 10) / 9) * 100}% ${(Math.floor(k / 10) / (rows - 1)) * 100}%`
  return box
}
// ── whoever is here models what a gallery offers ──
const fitting = new Fitting(stage, () => store, 'cut.js')
/** A picture of this person, dressed by `to`; the catalogue's own stands in its place until it is drawn. */
function modelled(to: (w: Me) => Me, view: View, box = el('span', { className: 'pic posed' }), how?: Values) {
  const who = to(me)
  return fitting.into(box, JSON.stringify({ ...who, name: '', moves: undefined, hold: undefined }), () => whole(who), view, how)
}
/** As they are now, doing this. */
export const posed = (how: Values, face = false) => modelled((w) => w, face ? FACE : WHOLE, undefined, { ...howOf(me, how), age: howOf(me, {}).age })
/** What lies over a thing is off while it is modelled, or there would be nothing to see of it. */
const OVER: Partial<Record<Slot, readonly Slot[]>> = {
  top: ['over', 'neck', 'back'],
  bottom: ['over'],
  neck: ['over'],
  jewel: ['over', 'neck'],
  socks: ['shoes'],
  hair: ['hat'],
  ears: ['hat'],
  brows: ['hat'],
  lashes: ['glasses'],
}
const inIt =
  (s: Slot, id: string | null) =>
  (w: Me): Me => {
    const plain = !w.parts.top || w.parts.top.id === 'bare-torso'
    const parts = { ...w.parts }
    for (const o of OVER[s] ?? []) if (!(o === 'over' && plain && s !== 'top')) delete parts[o]
    // (socks are seen under shorts, a thing on the ears under short hair)
    const on = wear(cards, s === 'socks' ? wear(cards, parts, 'bottom', { id: 'shorts' }) : s === 'ears' && parts.hair ? { ...parts, hair: { id: 'crop' } } : parts, s, id ? { id } : null)
    const mine = w.parts[s]
    if (on[s] && mine?.id === id) on[s] = mine
    return { ...w, parts: on }
  }
const hers = () => isGrown(me.figure) && isWoman(me.figure)
const his = () => isGrown(me.figure) && !isWoman(me.figure)
/** Who may go without a shirt. */
const bare = () => his() && !me.figure.went
/** The parts of a slot, by their pictures; `none`: what it is called to go without. */
function part(label: string, s: Slot, none: string | null, more: { only?: string[]; kinds?: readonly Kind[]; why?: string } = {}): Item {
  const now = me.parts[s]?.id
  const options: Option[] = none ? [{ id: '', label: none, pic: () => modelled(inIt(s, null), viewOf(s, '')) }] : []
  for (const c of cards.values()) {
    if (c.slot !== s || (more.only && !more.only.includes(c.id))) continue
    // (what was sewn for them is no part of the catalogue: it is there while it is worn)
    if (c.id.startsWith('made-')) {
      if (now === c.id) options.push({ id: c.id, label: c.name })
      continue
    }
    // (what is a grown woman's or a grown man's is offered to them alone)
    if ((HERS.includes(c.id) && !hers()) || (HIS.includes(c.id) && !bare())) continue
    options.push({ id: c.id, label: c.name, pic: () => modelled(inIt(s, c.id), viewOf(s, c.id), pic(c.id)) })
  }
  return choice(label, now ?? (none ? '' : null), options, (id) => dress(s, id ? { id } : null), { id: `slot-${s}`, kinds: more.kinds, why: more.why })
}
function dress(s: Slot, w: Worn | null) {
  const was = me.parts
  const parts = wear(cards, was, s, w)
  // (the same colours stay on what was only changed for another cut)
  if (w && was[s]?.colors && s !== 'hair') parts[s] = { ...w, colors: was[s]!.colors!.slice(0, cards.get(w.id)!.colors.length) }
  if (w && SLOTS.some(([k]) => k === s)) slot = s
  change({ parts })
  if (w) {
    const off = CLOTHES.filter((k) => k !== s && was[k] && !parts[k]).map((k) => cards.get(was[k]!.id)!.name)
    const other = CLOTHES.filter((k) => k !== s && was[k] && parts[k] && parts[k]!.id !== was[k]!.id).map((k) => cards.get(parts[k]!.id)!.name)
    hint = [off.length ? `ירד: ${off.join(', ')}` : '', other.length ? `הוחלף ל: ${other.join(', ')}` : ''].filter(Boolean).join(' · ')
  }
  show()
  hint = ''
}
let hint = ''
function colorsOf(s: Slot): Item[] {
  const w = me.parts[s]
  const c = w && cards.get(w.id)
  if (!c || HIS.includes(c.id)) return []
  const n = Math.min(3, c.colors.length)
  return [
    ...Array.from({ length: n }, (_, k) =>
      paint(n > 1 ? ['צבע ראשי', 'צבע שני', 'צבע הפרטים'][k] : 'צבע', w.colors?.[k] ?? c.colors[k], COLORS, (v) => ({
        parts: { ...me.parts, [s]: { ...me.parts[s]!, colors: [0, 1, 2].slice(0, n).map((q) => (q === k ? v : (me.parts[s]?.colors?.[q] ?? null))) } },
      })),
    ),
    act('בד וצבע לכל חלק', () => creator.toCloth(s)),
  ]
}

// ── what is on a skin, in a mouth, and drawn on an arm ──
type Much = 'freckles' | 'moles' | 'pimples' | 'tired' | 'vitiligo' | 'fur'
const mark = (name: string, k: Much) =>
  slide(name, me.marks?.[k] ?? 0, [0, 1], much, (v) => ({ marks: { ...me.marks, ...(k === 'vitiligo' ? { birthmark: undefined } : {}), [k]: v || undefined } }), 0)
const marks = (m: Marks): Partial<Me> => ({ marks: { ...me.marks, ...m } })
/** One of what the dice give, thrown until they give it. */
function quirk<T>(of: (q: Quirks) => T | undefined | null): T | undefined {
  for (let k = 0; k < 400; k++) {
    const d = diceOf((Math.random() * 2 ** 31) | 0)
    const v = of(quirksBy(d, rootsOf(d), { woman: isWoman(me.figure), age: me.figure.age, depth: 2 }))
    if (v) return v
  }
}
/** One feature of the face, slid between its ends. */
const feature = ([f, n]: readonly [Feature, string]): Field => {
  const base = faceIn(me.figure)[f] ?? 0
  const [a, b] = LIMIT[f]
  const text = (v: number) => (TONGUE_NAMES.some(([t]) => t === f) ? percent(v / (v < 0 ? -a : b)) : percent((v - (a + b) / 2) / ((b - a) / 2)))
  return slide(n, Math.max(a, Math.min(b, base + (me.face?.[f] ?? 0))), [a, b], text, (v) => ({ face: { ...me.face, [f]: v - (faceIn(me.figure)[f] ?? 0) } }), base) // prettier-ignore
}
/** Which part of the face each heading is about; what has none is seen on the whole of it. */
const CLOSE_TO: Record<string, Close> = { עיניים: 'eyes', גבות: 'brows', אף: 'nose', פה: 'mouth', שיניים: 'mouth', אוזניים: 'ears' }
/** what a mouth does for what is in it to be seen */
const TEETH = { smileL: 0.75, smileR: 0.75, open: 0.45, broad: 0.55 }
const TONGUE = { open: 0.9, broad: 0.2, tongue: 1 }
/** One part of the face from near, or the whole of it. The camera stays free (Stage.closeUp). */
function lookAt(at: Close | undefined, show: Stage['show'] = null) {
  if (at) stage.closeUp(at)
  else if (stage.close) zoom(true)
  stage.show = show
}
/** Controls that bring what they change near as one of them is touched, wherever they stand (one may be pinned in another part). */
const near = (items: Item[], at: Close | undefined, show: Stage['show'] = null): Item[] =>
  items.map((i) => {
    if (!isField(i) || i.kind === 'act') return i
    const set = i.set as (...a: unknown[]) => void
    return {
      ...i,
      set: (...a: unknown[]) => {
        lookAt(at, show)
        set(...a)
      },
    } as Item
  })
function bite(): Item[] {
  const set = (t: Teeth): Partial<Me> => ({ teeth: { ...me.teeth, ...t } })
  const kinds: [string, string][] = [['', 'רגילות'], ['braces', 'גשר'], ['gold', 'שן זהב'], ['missing', 'שן חסרה']] // prettier-ignore
  return [
    head('שיניים'),
    ...near(
      [
        choice(
          'סוג השיניים',
          me.teeth?.with ?? '',
          kinds,
          by((k) => set({ with: (k || undefined) as Teeth['with'] })),
        ),
        slide('רווח בין הקדמיות', me.teeth?.gap ?? 0, [0, 1], much, (v) => set({ gap: v }), 0),
        slide('לובן', me.teeth?.white ?? 0.35, [0, 1], much, (v) => set({ white: v }), 0.35),
      ],
      'mouth',
      TEETH,
    ),
    ...near([slide('שפתיים פתוחות', me.rest?.open ?? 0, [0, 0.45], much, (v) => ({ rest: { ...me.rest, open: v, broad: v * 1.2 } }), 0)], 'mouth'),
    ...near(TONGUE_NAMES.map(feature), 'mouth', TONGUE),
  ]
}
/** a skin with nothing on it (its tan, its hair and its drawings are other parts') */
const CLEAR = { freckles: undefined, moles: undefined, pimples: undefined, tired: undefined, vitiligo: undefined, scar: undefined, birthmark: undefined, spot: undefined, lids: undefined }
let where: 'left' | 'right' | 'chest' = 'left'
function ink(): Item[] {
  if (where === 'chest' && !his()) where = 'left'
  const at: [string, string][] = [['left', 'יד שמאל'], ['right', 'יד ימין'], ...(his() ? [['chest', 'חזה'] as [string, string]] : [])] // prettier-ignore
  return [
    head('קעקועים'),
    choice('איפה', where, at, (k) => {
      where = k as typeof where
      zoom(false)
      show()
    }),
    choice(
      'ציור',
      me.marks?.ink?.[where] ?? '',
      [['', 'בלי'], ...(where === 'chest' ? [] : [['sleeve', 'שרוול מלא'] as const]), ...INKS.map((n) => [n, drawingOf(n as PrintName).he] as const)],
      by((n) => marks({ ink: { ...me.marks?.ink, [where]: n || undefined } })),
    ),
  ]
}

const SLOTS: [Slot, string, string | null][] = [
  ['top', 'למעלה', null],
  ['bottom', 'למטה', null],
  ['over', 'מעל', 'בלי'],
  ['shoes', 'נעליים', 'יחף'],
  ['socks', 'גרביים', 'בלי'],
  ['hat', 'כובע', 'בלי'],
  ['neck', 'צוואר', 'בלי'],
  ['glasses', 'משקפיים', 'בלי'],
  ['ears', 'עגילים', 'בלי'],
  ['hands', 'כפפות', 'בלי'],
  ['wrist', 'פרק היד', 'בלי'],
  ['jewel', 'שרשרת', 'בלי'],
  ['back', 'תיק', 'בלי'],
]
/** what the clothes engine sews */
const SEWN: Slot[] = ['top', 'bottom', 'over', 'neck', 'socks', 'hat', 'shoes']
const TWEAK: [Tweak, string][] = [
  ['shoulder', 'כתפיים'],
  ['bust', 'חזה'],
  ['waist', 'מותניים'],
  ['belly', 'בטן'],
  ['hip', 'ירכיים'],
  ['legs', 'אורך רגליים'],
  ['arms', 'אורך ידיים'],
  ['limb', 'עובי גפיים'],
  ['neck', 'עובי צוואר'],
  ['hands', 'כפות ידיים'],
  ['feet', 'כפות רגליים'],
]
const MOVES: [string, Values][] = [
  ['עומד', {}],
  ['הולך', { speed: 1.2 }],
  ['רץ', { speed: 3.2, energy: 0.8 }],
  ['מנופף', { act: 'wave' }],
  ['מדבר', { act: 'explain' }],
  ['רוקד', { act: 'groove' }],
  ['יושב', { rest: 'chair' }],
]
const MOOD: [string, string][] = Object.entries({ calm: 'רגוע', happy: 'שמח', laugh: 'צוחק', sad: 'עצוב', surprise: 'מופתע', angry: 'כועס', think: 'חושב' })
/** the occasion they were dressed for last */
let occasion: string | null = null
const VIEWS: Record<string, () => Item[]> = {
  who: () => {
    const mine = kept<Me[]>('mine') ?? []
    const text = (t: string, name: (w: { name?: string }) => string) => {
      const w = open(t)
      if (w) change({ ...NOTHING, ...w, name: name(w) })
      return !!w
    }
    return [
      choice(
        'להתחיל מדמות',
        Object.entries(WISHES).find(([, w]) => w.name === me.name)?.[0],
        Object.entries(WISHES).map(([k, w]) => ({ id: k, label: w.name, pic: () => pic(k, true) })),
        by((k) => ({ ...NOTHING, ...structuredClone(WISHES[k]) })),
      ),
      head('מה לשמור כשמפתיעים'),
      toggle('לשמור את הפנים', !!lock.face, (v) => ((lock.face = v), show())),
      toggle('לשמור את הבגדים', !!lock.clothes, (v) => ((lock.clothes = v), show())),
      ...saving(
        {
          list: () => mine,
          name: me.name,
          typed: (name) => {
            me = { ...me, name }
            $('name').textContent = me.name || 'דמות חדשה'
            keep('now', me)
          },
          save: () => keep('mine', [...mine.filter((q) => q.name !== me.name), me].slice(-40)),
          open: (k) => text(JSON.stringify(mine[k]), () => mine[k].name),
          drop: (k) => keep('mine', mine.filter((_, q) => q !== k)), // prettier-ignore
          text: () => JSON.stringify(me),
          load: (t) => text(t, (w) => w.name ?? 'דמות'),
          not: 'זה לא טקסט של דמות.',
          again: show,
        },
        { mine: 'הדמויות שלי', text: 'להעביר דמות כטקסט' },
      ),
    ]
  },
  body: () => {
    const f = me.figure
    const set = (v: Partial<Figure>): Partial<Me> => ({ figure: { ...me.figure, ...v } })
    const [lo, , hi] = heights(f.age, frameAt(f, 'bones'))
    const at = Math.max(0, Math.min(1, (f.height - lo) / (hi - lo)))
    /** as tall for what they are now as they were for what they had been */
    const tall = (age: number, frame: number) => {
      const [a, , b] = heights(age, frame)
      return a + (b - a) * at
    }
    return [
      range('גיל', f.age, [7, 80], (v) => String(Math.round(v)), by((v: number) => set({ age: v, height: tall(v, frameAt({ ...me.figure, age: v }, 'bones')) })), { step: 1 }), // prettier-ignore
      slide('גובה', Math.max(lo, Math.min(hi, f.height)), [lo, hi], (v) => `${v.toFixed(2)} מ׳`, (v) => set({ height: v })), // prettier-ignore
      // (of whoever changed every part went its own way: how far is set in the behaviour tab)
      ...(f.went ? [] : [slide('אישה · גבר', f.frame, [0, 1], (v) => `${Math.round(v * 100)}%`, (v) => set({ frame: v, height: tall(me.figure.age, v) }))]), // prettier-ignore
      slide('משקל', f.weight, [-1, isGrown(f) ? MOST.weight : 1], percent, (v) => set({ weight: v }), 0),
      slide('שרירים', f.muscle, [-1, isGrown(f) ? MOST.muscle : 1], percent, (v) => set({ muscle: v }), 0),
      ...(his() ? [slide('חיטוב', f.cut ?? 0, [0, 1], much, (v) => set({ cut: v }), 0)] : []),
      ...(bare()
        ? [
            toggle('בלי חולצה', me.parts.top?.id === 'bare-torso', (on) => {
              if (!on) return dress('top', { id: 'tee-in' })
              const { over: _o, neck: _n, ...parts } = me.parts
              me = { ...me, parts }
              dress('top', { id: 'bare-torso' })
            }),
          ]
        : []),
      slide('גודל הראש', f.head ?? 1, [0.94, 1.06], (v) => percent(v - 1), (v) => set({ head: v }), 1), // prettier-ignore
      paint('גוון עור', me.skin, SKINS, (c) => ({ skin: c, lips: me.lips && me.lips !== tintOf(me.skin).lips ? me.lips : undefined })),
      head('פרופורציות'),
      ...(isGrown(f)
        ? [
            choice(
              'מבנה גוף',
              FORMS.find((q) => (q.who === 'woman') === isWoman(f) && Object.entries(q.by).every(([k, v]) => (f.by?.[k as Tweak] ?? 0) === v))?.id,
              FORMS.filter((q) => (q.who === 'woman') === isWoman(f)).map((q) => ({ id: q.id, label: q.he })),
              by((id: string) => set({ by: { ...me.figure.by, ...FORMS.find((q) => q.id === id)!.by } })),
            ),
          ]
        : []),
      ...TWEAK.filter(([k]) => k !== 'bust' || (isGrown(f) && frameAt(f, 'chest') < 0.6)).map(([k, t]) =>
        slide(t, f.by?.[k] ?? 0, [-1, 1], percent, (v) => set({ by: { ...me.figure.by, [k]: v } }), 0),
      ),
      note('הבגדים מתאימים את עצמם לכל גוף, לבד.'),
    ]
  },
  face: () => {
    const lips = tintOf(me.skin).lips
    /** what stands with a feature, besides its shape */
    const beside: Record<string, () => { before?: Item[]; after?: Item[] }> = {
      עיניים: () => ({
        before: [
          paint('צבע עיניים', me.eye, EYES, (c) => ({ eye: c })),
          yes('עין אחת בצבע אחר', !!me.eye2, (on) => ({ eye2: on ? EYES.find((c) => c !== me.eye) : undefined })),
          ...(me.eye2 ? [paint('צבע העין השנייה', me.eye2, EYES, (c) => ({ eye2: c }))] : []),
        ],
        after: [part('ריסים', 'lashes', null)],
      }),
      גבות: () => ({ after: [part('סוג הגבות', 'brows', null)] }),
      פה: () => ({
        after: [
          ...near(
            [
              slide('חיוך קבוע', me.rest?.smileL ?? 0.32, [0, 0.7], much, (v) => ({ rest: { ...me.rest, smileL: v, smileR: v * 0.85 } }), 0.32),
              slide('עוצמת צבע השפתיים', me.paint ?? 0.3, [0, hers() ? 1 : 0.45], much, (v) => ({ paint: v }), 0.3),
              ...(hers() ? [paint('צבע השפתיים', me.lips ?? lips, ['#c23a45', '#b03a45', '#8c3548', '#d9727a', '#c96f4a', lips], (c) => ({ lips: c, paint: Math.max(0.6, me.paint ?? 0) }))] : []),
            ],
            'mouth',
          ),
          ...bite(),
        ],
      }),
    }
    const spots = SPOTS.flatMap((s, k) => [s, [-s[0], s[1]] as [number, number]].slice(0, k < 3 ? 2 : 1))
    const { scar, lids } = me.marks ?? {}
    return [
      ...FEATURE_NAMES.flatMap(([t, l]) => {
        const more = beside[t]?.() ?? {}
        return [
          head(t),
          ...near([...(more.before ?? []), ...l.map(feature)], CLOSE_TO[t]),
          ...(more.after ?? []),
          resets('כל צורת הפנים', () => by(() => ({ face: {} }))(0), !Object.keys(me.face ?? {}).length),
        ]
      }),
      ...near(
        [
          head('על העור'),
          slide('סומק', me.red ?? 0.5, [0, 1], much, (v) => ({ red: v }), 0.5),
          mark('נמשים', 'freckles'),
          mark('שומות', 'moles'),
          mark('פצעונים', 'pimples'),
          mark('צל מתחת לעיניים', 'tired'),
          mark('ויטיליגו', 'vitiligo'),
          yes('צלקת', !!scar, (on) => marks(on ? { scar: quirk((q) => q.marks.scar), seed: (Math.random() * 16) | 0 } : { scar: null })),
          ...(scar
            ? [
                act('צלקת במקום אקראי אחר', () => by(() => marks({ scar: quirk((q) => q.marks.scar), seed: (Math.random() * 16) | 0 }))(0)),
                slide('אורך הצלקת', scar.long, [0.006, 0.035], (v) => `${Math.round(v * 1000)} mm`, (v) => marks({ scar: { ...me.marks!.scar!, long: v } })), // prettier-ignore
              ]
            : []),
          choice(
            'כתם לידה',
            String(me.marks?.birthmark ?? 0),
            Array.from({ length: 9 }, (_, k) => [String(k), k ? String(k) : 'בלי'] as const),
            by((k) => marks({ birthmark: +k || undefined, vitiligo: undefined })),
          ),
          choice(
            'נקודת חן',
            me.marks?.spot ? String(me.marks.spot) : '',
            [['', 'בלי'], ...spots.map((s, k) => [String(s), String(k + 1)] as const)],
            by((id) => marks({ spot: spots.find((s) => String(s) === id) ?? null })),
          ),
          ...(hers() ? [paint('צבע על העפעפיים', lids?.color, LIDS, (c) => marks({ lids: { color: c, much: me.marks?.lids?.much || 0.6 } }))] : []),
          ...(hers() && lids ? [slide('כמה על העפעפיים', lids.much, [0, 1], much, (v) => marks({ lids: { ...me.marks!.lids!, much: v } }))] : []),
          resets(
            'מה שעל העור',
            () => by(() => ({ red: undefined, marks: { ...me.marks, ...CLEAR } }))(0),
            me.red === undefined && !Object.keys(CLEAR).some((k) => me.marks?.[k as keyof typeof CLEAR]),
          ),
        ],
        undefined,
      ),
    ]
  },
  hair: () => [
    part('תספורת', 'hair', 'קירח', { kinds: [{ id: '*', label: 'הכול', ids: { has: () => true } }, ...HAIR_KINDS.map(([t, ids]) => ({ id: t, label: t, ids: new Set(ids) }))] }),
    paint('צבע השיער', me.hair, [...HAIRS.map((q) => q[0]), '#c2527a', '#3f7fa8'], (c) => ({ hair: c, tips: HAIRS.find((q) => q[0] === c)?.[1] })),
    paint('צבע הקצוות', me.tips, HAIRS.map((q) => q[1]), (c) => ({ tips: c })), // prettier-ignore
    slide('אורך', me.comb?.long ?? 0, [-1, 1], percent, (v) => ({ comb: { ...me.comb, long: v } }), 0),
    slide('נפח', me.comb?.full ?? 0, [-1, 1], percent, (v) => ({ comb: { ...me.comb, full: v } }), 0),
    slide('שערות לבנות', me.white ?? 0, [0, 1], percent, (v) => ({ white: v || undefined }), 0),
    part('זקן', 'beard', 'בלי'),
    slide('זיפים', me.stubble ?? 0, [0, 1], much, (v) => ({ stubble: v }), 0),
  ],
  clothes: () => {
    // (a dress takes the place of trousers: say so)
    const over = !me.parts.bottom ? Object.values(me.parts).find((w) => w && cards.get(w.id)?.instead?.includes('bottom')) : null
    const why = over ? `עכשיו לובשים ${cards.get(over.id)!.name}. בחירה כאן תחליף אותה.` : undefined
    const made = me.made?.[slot] && me.parts[slot]?.id.startsWith('made-')
    return [
      choice(
        'להתלבש לכבוד',
        occasion,
        OCCASIONS.map((o) => [o.id, o.label] as const),
        (id) => {
          occasion = id
          const o = outfit(cards, (Math.random() * 2 ** 31) | 0, { figure: me.figure, skin: me.skin, hair: me.hair, style: id as (typeof OCCASIONS)[number]['id'], was: me.parts, recent: [me.parts] })
          by(() => ({ parts: dressed(cards, o) }))(0)
        },
      ),
      ...(hint ? [note(hint)] : []),
      head('מה לובשים'),
      ...SLOTS.map(([s, t, none]) => part(t, s, none, { why: s === 'bottom' ? why : undefined })),
      head('הבגד עצמו'),
      choice('איזה בגד', slot, SLOTS.map(([s, t]) => [s, t] as const), (s) => ((slot = s as Slot), show())), // prettier-ignore
      ...(SEWN.includes(slot)
        ? [act(made ? 'לשנות את התפירה' : slot === 'hat' ? 'לתפור כובע חדש' : slot === 'shoes' ? 'לתפור נעליים חדשות' : 'לתפור בגד חדש', () => creator.toClothes(slot), { id: 'sew' })]
        : []),
      ...colorsOf(slot),
    ]
  },
  extra: () => {
    const f = me.figure
    if (!isGrown(f)) return [note(`תוספות הן למבוגרים בלבד. הדמות הזאת בת ${Math.round(f.age)}.`)]
    const she = isWoman(f)
    const { nails } = me.parts
    return [
      note(`${she ? 'התוספות של נשים' : 'התוספות של גברים'}: מעל הטבעי, ורק למי שבוחרים. בקוביות רק לחלק מהאנשים יש.`),
      ...touchesFor(f).map((k) => slide(TOUCHES[k].he, me.touches?.[k] ?? 0, [0, 1], much, (v) => ({ touches: { ...me.touches, [k]: v || undefined } }), 0)),
      resets('התוספות', () => by(() => ({ touches: undefined }))(0), !me.touches || !Object.values(me.touches).some(Boolean)),
      ...(she
        ? [
            part('ריסים', 'lashes', null),
            part('ציפורניים', 'nails', null, { only: HERS }),
            ...(nails && nails.id !== 'nails-bare'
              ? [
                  paint('לק', nails.colors?.[0] ?? cards.get(nails.id)!.colors[0], POLISH, (c) => ({
                    parts: { ...me.parts, nails: { id: me.parts.nails!.id, colors: me.parts.nails!.id === 'nails-french' ? [c, null] : [c, c] } },
                  })),
                  act('ציפורניים טבעיות', () => {
                    const { nails: _, ...parts } = me.parts
                    by(() => ({ parts }))(0)
                  }),
                ]
              : []),
          ]
        : [mark('שיער גוף', 'fur')]),
      part('פירסינג', 'pierce', 'בלי'),
      ...ink(),
    ]
  },
  move: () => [
    choice(
      'תנועה',
      stage.doing ? null : MOVES.find(([, v]) => same(stage.how, howOf(me, v)))?.[0],
      MOVES.map(([t]) => [t, t] as const),
      (t) => {
        stage.leave()
        move(MOVES.find(([q]) => q === t)![1])
        show()
      },
    ),
    act('כל התנועות…', () => creator.toMotion()),
    choice('מצב רוח', stage.mood, MOOD, (k) => {
      stage.mood = k
      if (!stage.near) zoom(true)
      show()
    }),
    choice('ביד', me.hold?.what ?? '', [['', 'כלום'], ...TOOL_ROW.options], (k) => take(k || null)),
    choice('עם עוד מישהו', stage.doing ?? '', [['', 'לבד'], ...offered(me)], (k) => {
      if (k) return void meet(k as What)
      stage.leave()
      show()
    }),
    ...(stage.doing ? [act('מישהו אחר', () => void meet(stage.doing!, true))] : []),
    head('הסגנון שלהם'),
    act('סגנון אקראי', () => by(() => ({ moves: waysFor((Math.random() * 2 ** 31) | 0, me.figure) }))(0)),
    resets('סגנון התנועה', () => by(() => ({ moves: undefined }))(0), !WAY_KINDS.some((k) => me.moves?.[k] && me.moves[k] !== 'plain') && !me.moves?.seed && !me.moves?.temper),
    choice(
      'אופי',
      me.moves?.temper === undefined ? '' : typeof me.moves.temper === 'string' ? me.moves.temper : null,
      [['', 'כמו כולם'], ...charactersAt(me.figure.age).map(([id, c]) => [id, c.he] as const)],
      // (their ways are such as suit it; without one, they are as anyone's)
      by((id) => ({ moves: id ? waysFor((Math.random() * 2 ** 31) | 0, me.figure, id as Parameters<typeof waysFor>[2]) : { ...me.moves, temper: undefined } })),
    ),
    ...WAYS.map(([k, t, v]) =>
      choice(
        t,
        me.moves?.[k] ?? 'plain',
        Object.entries(WAYS_OF[k]).map(([id, w]) => [id, w.he] as const),
        (id) => {
          stage.leave()
          move(v)
          by(() => ({ moves: { ...me.moves, [k]: id } }))(0)
        },
      ),
    ),
    el('p', { className: 'note', id: 'say' }),
  ],
}
/** Each kind of way, and what shows it. */
const WAYS: [WayKind, string, Values][] = [
  ['walk', 'הולכים', { speed: 1.2 }],
  ['run', 'רצים', { speed: 3.2 }],
  ['stand', 'עומדים', {}],
  ['sit', 'יושבים על כיסא', { rest: 'chair' }],
  ['floor', 'יושבים על הרצפה', { rest: 'floor' }],
  ['hand', 'עושים דברים', { act: 'explain' }],
]
/** The other one of two: out of the dice, and the same one until another is asked for. */
let other: { person: Person; how: Values; who: Wish } | null = null
let others = 0
async function meet(what: What, another = false) {
  if (!other || another || !stage.doing || !suit(what, me, other.who)) {
    const wish = otherFor(cards, what, me, (Math.random() * 1e9) | 0)
    if (!wish) return
    const n = ++others
    const p = await assemble(store, person('other', wish))
    if (n !== others) return
    other = { person: p, how: howOf(wish, {}), who: wish }
  }
  stage.with(other.person, other.how, what, ['bread', 'flowers', 'apple', 'book'][others % 4], others)
  show()
}
const TOOL_ROW = tools3d.rows[0] as Extract<Row, { kind: 'choice' }>
const take = (what: string | null) => {
  change({ hold: what ? { what, seed: (Math.random() * 1e6) | 0 } : undefined })
  // (what they took, they use)
  stage.leave()
  const v = stage.how
  stage.move({ ...v, act: (what && actFor(what, (v.speed as number) > 0 || v.rest !== 'stand')) || 'none' })
  show()
}
const TABS: [string, string][] = [
  ['who', 'דמות'],
  ['body', 'גוף'],
  ['face', 'פנים'],
  ['hair', 'שיער'],
  ['extra', 'תוספות'],
  ['clothes', 'בגדים'],
  ['move', 'תנועה'],
]
const board = new Board({
  tab: 'people',
  parts: () => TABS,
  part: {
    get: () => tab,
    set: (k) => {
      tab = k
      zoom(k === 'face' || k === 'hair' || k === 'extra')
    },
  },
  items: (k) => VIEWS[k](),
  // (a part of the face is looked at from near as soon as it is opened; the whole of it where a heading is about no one part)
  opened: (k, under) => k === 'face' && lookAt(CLOSE_TO[under ?? ''], under === 'שיניים' ? TEETH : null),
})
function show() {
  if (guest) {
    guest.show()
    return
  }
  if (panel.firstChild !== board.root || panel.childNodes.length > 1) panel.replaceChildren(board.root)
  board.show()
}
function zoom(near: boolean) {
  stage.show = null
  if (stage.near !== near || stage.close) stage.frame(near)
  $('zoom').textContent = near ? 'גוף מלא' : 'פנים'
}
$('zoom').onclick = () => zoom(!stage.near)
$('dice').onclick = () => {
  if (guest) {
    guest.surprise()
    return
  }
  change({ ...(lock.face ? {} : NOTHING), ...anyone(cards, (Math.random() * 2 ** 31) | 0, me, lock), name: lock.face ? me.name : 'דמות חדשה', made: lock.clothes ? me.made : undefined })
  show()
}
setInterval(() => {
  const p = stage.person
  const say = document.getElementById('say')
  if (p && say) say.textContent = `${Math.round(p.tris / 100) / 10} אלף משולשים · ציור אחד · ${stage.fps} תמונות בשנייה`
}, 1000)

async function start() {
  try {
    const list = JSON.parse(new TextDecoder().decode(await fromNet('p/parts.json'))) as Card[]
    cards = new Map(list.map((c) => [c.id, c]))
    // (a part's file holds what it covers too: asked for twice, brought once)
    const files = new Map<string, Promise<ArrayBuffer>>()
    store = new Store(list, async (p) => {
      const id = p.split('.')[0]
      const file = files.get(id) ?? fromNet(`p/${id}.bin`)
      files.set(id, file)
      const done = () => void files.delete(id)
      file.then(done, done)
      const all = await file
      const cut = 4 + new DataView(all).getUint32(0, true)
      return p.endsWith('.over.bin') ? all.slice(cut) : all.slice(4, cut)
    })
    stock(store)
    tailor = new Tailor(store, 'tailor.js')
    void loadClips('library.bin').catch(() => {})
    const last = kept<Me>('now')
    const w = last && open(JSON.stringify(last))
    if (w) me = { ...w, name: last.name }
    move({})
    tools()
    show()
    await make()
  } catch (e) {
    console.error(e)
    failed('הדמות לא נטענה.', e)
  }
}
void start()
// ── for the pictures of the parts (build.mjs), and for a check ──
const wait = async () => {
  await make()
  while (busy) await new Promise((ok) => setTimeout(ok, 5))
}
const PLAIN: Me = {
  name: 'plain',
  figure: { height: 1.74, age: 28, frame: 0.45, weight: 0, muscle: 0 },
  skin: '#e3b592',
  eye: '#6b4423',
  hair: '#6b4128',
  tips: '#96643c',
  parts: {
    top: { id: 'tee-in', colors: ['#cfd8d0', '#cfd8d0', '#bcc7be'] },
    bottom: { id: 'slim', colors: ['#aab8b0', '#aab8b0', '#93a39a'] },
    shoes: { id: 'trainers', colors: ['#cfd8d0', '#e6ece6', '#e6ece6'] },
    hair: { id: 'crop' },
  },
}
export const creator = {
  BARE,
  board,
  stage,
  get: () => me,
  set: (w: Me) => change(w),
  cards: () => cards,
  store: () => store,
  /** the store of parts, when it is there */
  ready: () => stocked,
  anyone: (seed: number) => anyone(cards, seed),
  /** Somebody else, in the place of whoever is there. */
  meet: (w: Wish & { name?: string }) => change({ ...NOTHING, name: 'דמות חדשה', ...w, made: undefined }),
  people: () => Object.keys(WISHES),
  wait,
  /** why whoever stands there is not what was asked for; empty: they are */
  why: () => why,
  /** opens the cloth engine on a garment (the page gives it) */
  toCloth: (_s: Slot) => {},
  /** opens the clothes engine on a kind of garment, and the motion engine (the page gives them) */
  toClothes: (_s: Slot) => {},
  toMotion: () => {},
  /** Puts on a garment of the clothes engine. `live`: a finger still moves. */
  sew(o: Sewn) {
    const card = cardOf(o)
    const parts = wear(cards, me.parts, card.slot, { id: card.id })
    change({ parts, made: { ...me.made, [card.slot]: o } })
    return card
  },
  async pose(part: { id: string; slot: Slot }) {
    me = { ...PLAIN, parts: wear(cards, PLAIN.parts, part.slot, { id: part.id }) }
    if (part.slot === 'beard' || HIS.includes(part.id)) me.figure = { ...me.figure, frame: 1 }
    if (part.slot === 'socks') {
      // (socks are seen under shorts, with no shoes on)
      me.parts.bottom = { id: 'shorts', colors: ['#cfd8d0', '#cfd8d0', '#bcc7be'] }
      delete me.parts.shoes
    }
    if (['hat', 'glasses', 'ears'].includes(part.slot) && me.parts.hair) me.parts.hair = { id: 'crop' }
    await wait()
    const [side, y, high, x] = viewOf(part.slot, part.id)
    stage.look(side, y, high, x)
  },
  async portrait(who: string) {
    me = structuredClone(WISHES[who])
    await wait()
    const t = stage.person!.info
    stage.look(0.3, (t.joints.head[1] + 0.03) * t.tall, 0.62 * (0.4 + 0.6 * t.tall))
  },
}
;(window as unknown as { creator: unknown }).creator = creator
