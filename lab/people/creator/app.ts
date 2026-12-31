import { assemble, Store, type Person } from '../engine/assemble'
import { bring as fromNet } from '../engine/bring'
import { dressed, anyone, CLOTHES, EYES, HAIRS, LIDS, read, SKINS, SPOTS, wear, type Locks } from '../engine/dress'
import { FEATURE_NAMES } from '../engine/faceFields'
import type { Slot } from '../engine/kit'
import { diceOf, INKS, POLISH, quirksBy, rootsOf, type Quirks } from '../engine/looks'
import { frameAt, HERS, HIS, isGrown, isWoman, TOUCHES, touchesFor } from '../engine/touches'
import { drawingOf, type PrintName } from '../../engines/cloth/prints'
import { faceIn, heights, MOST, person, tintOf, WISHES, type Figure, type Tweak, type Wish } from '../engine/people'
import { LIMIT, type Marks, type Teeth, type Worn } from '../engine/recipe'
import type { Card } from '../engine/rules'
import { $, chip, copy, dots as anyDots, el, h, keep as keepAs, kept as keptAs, row, slider as anySlider } from '../../engines/page/ui'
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
import { HOW, Stage } from './stage'

// The creator: a person is a few words (`Wish`), every control changes them, and the person is made again from them.

/** A garment that was sewn for them and is in no catalogue: the clothes engine's values. */
export type Sewn = { values: Values; style?: string }
type Me = Wish & { name: string; made?: Partial<Record<Slot, Sewn>> }
const stage = new Stage($<HTMLCanvasElement>('view'))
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
  streak: undefined,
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
const act = (v: Values) => {
  does = v
  stage.move(howOf(me, v))
}
/** Someone else, or the same one changed: they go on with it in their own way (a movement made by hand stays as it is). */
function turned(to: () => void) {
  const theirs = same(stage.how, howOf(me, does))
  to()
  if (theirs) act(does)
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
  $('tabs').hidden = !!g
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
const slider = (name: string, v: number, ends: [number, number], text: (v: number) => string, go: (v: number) => void) => anySlider(name, v, ends, text, go, settle)
const dots = (list: string[], now: string | null | undefined, name: string, go: (c: string, live: boolean) => void) =>
  anyDots(
    list,
    now,
    name,
    (c, live) => {
      go(c, live)
      if (!live) show()
    },
    () => {
      settle()
      show()
    },
  )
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
const hers = () => isGrown(me.figure) && isWoman(me.figure)
const his = () => isGrown(me.figure) && !isWoman(me.figure)
/** Who may go without a shirt. */
const bare = () => his() && !me.figure.went
/** the pictures of a slot's parts */
let drawer = ''
function pics(s: Slot, none: string | null, only?: string[]) {
  const box = el('div', { className: 'pics' })
  const now = me.parts[s]?.id
  if (none) {
    const b = chip(none, !now, () => dress(s, null))
    b.className = 'none'
    box.append(b)
  }
  for (const c of cards.values()) {
    if (c.slot !== s || c.id.startsWith('made-') || (only && !only.includes(c.id))) continue
    // (what is a grown woman's or a grown man's is offered to them alone)
    if ((HERS.includes(c.id) && !hers()) || (HIS.includes(c.id) && !bare())) continue
    const b = chip('', now === c.id, () => dress(s, { id: c.id }))
    b.append(pic(c.id), c.name)
    box.append(b)
  }
  return box
}
function dress(s: Slot, w: Worn | null) {
  const was = me.parts
  const parts = wear(cards, was, s, w)
  // (the same colours stay on what was only changed for another cut)
  if (w && was[s]?.colors && s !== 'hair') parts[s] = { ...w, colors: was[s]!.colors!.slice(0, cards.get(w.id)!.colors.length) }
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
function colorsOf(s: Slot) {
  const w = me.parts[s]
  const c = w && cards.get(w.id)
  if (!c || HIS.includes(c.id)) return []
  const out: Node[] = []
  const n = Math.min(3, c.colors.length)
  for (let k = 0; k < n; k++) {
    out.push(
      h(n > 1 ? ['צבע ראשי', 'צבע שני', 'צבע הפרטים'][k] : 'צבע'),
      dots(COLORS, w.colors?.[k] ?? c.colors[k], 'צבע', (v, live) => {
        const colors = [0, 1, 2].slice(0, n).map((q) => (q === k ? v : (me.parts[s]?.colors?.[q] ?? null)))
        change({ parts: { ...me.parts, [s]: { ...me.parts[s]!, colors } } }, live)
      }),
    )
  }
  if (c.cloth) out.push(h('בד'), row(chip(`לבחור בד ודוגמה ל${c.name}`, false, () => creator.toCloth(s))))
  return out
}

// ── what is on a skin, in a mouth, and drawn on an arm ──
type Much = 'freckles' | 'moles' | 'pimples' | 'tired' | 'vitiligo' | 'fur'
const mark = (name: string, k: Much) =>
  slider(name, me.marks?.[k] ?? 0, [0, 1], much, (v) => change({ marks: { ...me.marks, ...(k === 'vitiligo' ? { birthmark: undefined } : {}), [k]: v || undefined } }, true))
const marked = (m: Marks) => {
  change({ marks: { ...me.marks, ...m } })
  show()
}
/** One of what the dice give, thrown until they give it. */
function quirk<T>(of: (q: Quirks) => T | undefined | null): T | undefined {
  for (let k = 0; k < 400; k++) {
    const d = diceOf((Math.random() * 2 ** 31) | 0)
    const v = of(quirksBy(d, rootsOf(d), { woman: isWoman(me.figure), age: me.figure.age, depth: 2 }))
    if (v) return v
  }
}
function bite(): Node[] {
  const set = (t: Teeth, live = false) => change({ teeth: { ...me.teeth, ...t } }, live)
  const kinds: [Teeth['with'], string][] = [[undefined, 'רגילות'], ['braces', 'גשר'], ['gold', 'שן זהב'], ['missing', 'שן חסרה']] // prettier-ignore
  return [
    h('שיניים'),
    row(
      ...kinds.map(([k, t]) =>
        chip(t, me.teeth?.with === k, () => {
          set({ with: k })
          // (they are seen in a laugh)
          stage.mood = k ? 'laugh' : 'calm'
          show()
        }),
      ),
    ),
    slider('רווח בין הקדמיות', me.teeth?.gap ?? 0, [0, 1], much, (v) => set({ gap: v }, true)),
    slider('לובן', me.teeth?.white ?? 0.35, [0, 1], much, (v) => set({ white: v }, true)),
    slider('שפתיים פתוחות', me.rest?.open ?? 0, [0, 0.45], much, (v) => change({ rest: { ...me.rest, open: v, broad: v * 1.2 } }, true)),
  ]
}
let where: 'left' | 'right' | 'chest' = 'left'
function ink(): Node[] {
  if (where === 'chest' && !his()) where = 'left'
  const set = (n: string | undefined) => marked({ ink: { ...me.marks?.ink, [where]: n } })
  const now = me.marks?.ink?.[where]
  const at: [typeof where, string][] = [['left', 'יד שמאל'], ['right', 'יד ימין'], ...(his() ? [['chest', 'חזה'] as [typeof where, string]] : [])] // prettier-ignore
  return [
    h('קעקועים'),
    row(
      ...at.map(([k, t]) =>
        chip(t, where === k, () => {
          where = k
          zoom(false)
          show()
        }),
      ),
    ),
    row(
      chip('בלי', !now, () => set(undefined)),
      ...(where === 'chest' ? [] : [chip('שרוול מלא', now === 'sleeve', () => set('sleeve'))]),
      ...INKS.map((n) => chip(drawingOf(n as PrintName).he, now === n, () => set(n))),
    ),
  ]
}
const spot = (s: [number, number] | null) => {
  change({ marks: { ...me.marks, spot: s } })
  show()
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
const TWEAK: [Tweak, string][] = [
  ['shoulder', 'כתפיים'],
  ['bust', 'חזה'],
  ['belly', 'בטן'],
  ['hip', 'ירכיים'],
  ['legs', 'אורך רגליים'],
  ['arms', 'אורך ידיים'],
  ['limb', 'עובי גפיים'],
  ['neck', 'עובי צוואר'],
  ['hands', 'כפות ידיים'],
  ['feet', 'כפות רגליים'],
]
const VIEWS: Record<string, () => Node[]> = {
  who: () => {
    const mine = kept<Me[]>('mine') ?? []
    const name = el('input', { type: 'text', value: me.name, maxLength: 24, id: 'called' })
    name.setAttribute('aria-label', 'שם הדמות')
    name.oninput = () => {
      me = { ...me, name: name.value }
      $('name').textContent = me.name || 'דמות חדשה'
      keep('now', me)
    }
    const box = el('textarea', { id: 'text', placeholder: '{ … }' })
    box.setAttribute('aria-label', 'טקסט של דמות')
    const note = el('p', { className: 'note' })
    note.setAttribute('aria-live', 'polite')
    const people = el('div', { className: 'pics' })
    for (const [k, w] of Object.entries(WISHES)) {
      const b = chip('', me.name === w.name, () => {
        change({ ...NOTHING, ...structuredClone(w) })
        show()
      })
      b.append(pic(k, true), w.name)
      people.append(b)
    }
    return [
      h('להתחיל מדמות'),
      people,
      h('מה לשמור כשמפתיעים'),
      row(
        chip('את הפנים', !!lock.face, () => {
          lock.face = !lock.face
          show()
        }),
        chip('את הבגדים', !!lock.clothes, () => {
          lock.clothes = !lock.clothes
          show()
        }),
      ),
      h('הדמויות שלי'),
      name,
      row(
        chip('לשמור', false, () => {
          keep('mine', [...mine.filter((q) => q.name !== me.name), me].slice(-40))
          show()
        }),
        ...mine.map((q, i) =>
          el(
            'span',
            { className: 'saved' },
            chip(q.name || `דמות ${i + 1}`, false, () => {
              const w = open(JSON.stringify(q))
              if (w) change({ ...NOTHING, ...w, name: q.name })
              show()
            }),
            Object.assign(
              chip('×', false, () => {
                keep(
                  'mine',
                  mine.filter((_, k) => k !== i),
                )
                show()
              }),
              { ariaLabel: `למחוק את ${q.name}` },
            ),
          ),
        ),
      ),
      h('להעביר דמות כטקסט'),
      box,
      row(
        chip('להעתיק את הדמות', false, () => {
          box.value = JSON.stringify(me)
          copy(box, note)
        }),
        chip('לטעון מהטקסט', false, () => {
          const w = open(box.value)
          if (!w) {
            note.textContent = 'זה לא טקסט של דמות.'
            return
          }
          change({ ...NOTHING, ...w, name: w.name ?? 'דמות' })
          show()
        }),
      ),
      note,
    ]
  },
  body: () => {
    const f = me.figure
    const set = (v: Partial<Figure>) => change({ figure: { ...me.figure, ...v } }, true)
    const [lo, , hi] = heights(f.age, frameAt(f, 'bones'))
    const tall = slider(
      'גובה',
      Math.max(lo, Math.min(hi, f.height)),
      [lo, hi],
      (v) => `${v.toFixed(2)} m`,
      (v) => set({ height: v }),
    )
    const at = (f.height - lo) / (hi - lo)
    return [
      slider(
        'גיל',
        f.age,
        [7, 80],
        (v) => String(Math.round(v)),
        (v) => {
          // (as tall for the new age as they were for the old)
          const [a, , b] = heights(v, frameAt({ ...me.figure, age: v }, 'bones'))
          set({ age: v, height: a + (b - a) * Math.max(0, Math.min(1, at)) })
        },
      ),
      tall,
      // (of whoever changed every part went its own way: how far is set in the behaviour tab)
      ...(f.went
        ? []
        : [
            slider(
              'אישה · גבר',
              f.frame,
              [0, 1],
              (v) => `${Math.round(v * 100)}%`,
              (v) => {
                const [a, , b] = heights(me.figure.age, v)
                set({ frame: v, height: a + (b - a) * Math.max(0, Math.min(1, at)) })
              },
            ),
          ]),
      slider('משקל', f.weight, [-1, isGrown(f) ? MOST.weight : 1], percent, (v) => set({ weight: v })),
      slider('שרירים', f.muscle, [-1, isGrown(f) ? MOST.muscle : 1], percent, (v) => set({ muscle: v })),
      ...(his()
        ? [
            slider('חיטוב', f.cut ?? 0, [0, 1], much, (v) => set({ cut: v })),
            ...(bare()
              ? [
                  row(
                    chip('בלי חולצה', me.parts.top?.id === 'bare-torso', () => {
                      if (me.parts.top?.id === 'bare-torso') return dress('top', { id: 'tee-in' })
                      const { over: _o, neck: _n, ...parts } = me.parts
                      me = { ...me, parts }
                      dress('top', { id: 'bare-torso' })
                    }),
                  ),
                ]
              : []),
          ]
        : []),
      slider(
        'גודל הראש',
        f.head ?? 1,
        [0.94, 1.06],
        (v) => percent(v - 1),
        (v) => set({ head: v }),
      ),
      h('פרופורציות'),
      ...TWEAK.filter(([k]) => k !== 'bust' || (isGrown(f) && frameAt(f, 'chest') < 0.6)).map(([k, t]) => slider(t, f.by?.[k] ?? 0, [-1, 1], percent, (v) => set({ by: { ...me.figure.by, [k]: v } }))),
      el('p', { className: 'note', textContent: 'הבגדים מתאימים את עצמם לכל גוף, לבד.' }),
      h('גוון עור'),
      dots(SKINS, me.skin, 'גוון עור', (c, live) => {
        const lips = me.lips && me.lips !== tintOf(me.skin).lips ? me.lips : undefined
        change({ skin: c, lips }, live)
      }),
    ]
  },
  face: () => {
    const own = faceIn(me.figure)
    const rest = me.rest?.smileL ?? 0.32
    return [
      h('צבע עיניים'),
      dots(EYES, me.eye, 'צבע עיניים', (c, live) => change({ eye: c }, live)),
      row(
        chip(me.eye2 ? 'שתי עיניים באותו צבע' : 'עין אחת בצבע אחר', !!me.eye2, () => {
          change({ eye2: me.eye2 ? undefined : EYES.find((c) => c !== me.eye) })
          show()
        }),
      ),
      ...(me.eye2 ? [dots(EYES, me.eye2, 'צבע העין השנייה', (c, live) => change({ eye2: c }, live))] : []),
      ...FEATURE_NAMES.flatMap(([t, l]) => [
        h(t),
        ...l.map(([f, n]) => {
          const base = own[f] ?? 0
          const [a, b] = LIMIT[f]
          const half = (b - a) / 2
          return slider(
            n,
            Math.max(a, Math.min(b, base + (me.face?.[f] ?? 0))),
            [a, b],
            (v) => percent((v - (a + b) / 2) / half),
            (v) => change({ face: { ...me.face, [f]: v - (faceIn(me.figure)[f] ?? 0) } }, true),
          )
        }),
        ...(t === 'פה'
          ? [
              slider(
                'חיוך קבוע',
                rest,
                [0, 0.7],
                (v) => `${Math.round(v * 100)}`,
                (v) => change({ rest: { ...me.rest, smileL: v, smileR: v * 0.85 } }, true),
              ),
              slider(
                'צבע השפתיים',
                me.paint ?? 0.3,
                [0, hers() ? 1 : 0.45],
                (v) => `${Math.round(v * 100)}`,
                (v) => change({ paint: v }, true),
              ),
              ...(hers()
                ? [
                    dots(['#c23a45', '#b03a45', '#8c3548', '#d9727a', '#c96f4a', tintOf(me.skin).lips], me.lips ?? tintOf(me.skin).lips, 'שפתיים', (c, live) =>
                      change({ lips: c, paint: Math.max(0.6, me.paint ?? 0) }, live),
                    ),
                  ]
                : []),
              ...bite(),
            ]
          : []),
        ...(t === 'גבות' ? [pics('brows', null)] : []),
        ...(t === 'עיניים' ? [pics('lashes', null)] : []),
      ]),
      slider(
        'סומק',
        me.red ?? 0.5,
        [0, 1],
        (v) => `${Math.round(v * 100)}`,
        (v) => change({ red: v }, true),
      ),
      h('על העור'),
      mark('נמשים', 'freckles'),
      mark('שומות', 'moles'),
      mark('פצעונים', 'pimples'),
      mark('צל מתחת לעיניים', 'tired'),
      mark('ויטיליגו', 'vitiligo'),
      h('צלקת'),
      row(
        chip('בלי', !me.marks?.scar, () => marked({ scar: null })),
        chip('במקום אקראי', !!me.marks?.scar, () => marked({ scar: quirk((q) => q.marks.scar), seed: (Math.random() * 16) | 0 })),
      ),
      ...(me.marks?.scar
        ? [
            slider(
              'אורך',
              me.marks.scar.long,
              [0.006, 0.035],
              (v) => `${Math.round(v * 1000)} mm`,
              (v) => change({ marks: { ...me.marks, scar: { ...me.marks!.scar!, long: v } } }, true),
            ),
          ]
        : []),
      h('כתם לידה'),
      row(...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => chip(k ? String(k) : 'בלי', (me.marks?.birthmark ?? 0) === k, () => marked({ birthmark: k || undefined, vitiligo: undefined })))),
      h('נקודת חן'),
      row(
        chip('בלי', !me.marks?.spot, () => spot(null)),
        ...SPOTS.flatMap((s, k) => [s, [-s[0], s[1]] as [number, number]].slice(0, k < 3 ? 2 : 1)).map((s, k) => chip(String(k + 1), String(me.marks?.spot) === String(s), () => spot(s))),
      ),
      ...(hers()
        ? [h('צבע על העפעפיים'), dots(LIDS, me.marks?.lids?.color ?? null, 'עפעפיים', (c, live) => change({ marks: { ...me.marks, lids: { color: c, much: me.marks?.lids?.much || 0.6 } } }, live))]
        : []),
      ...(hers() && me.marks?.lids
        ? [
            slider(
              'כמה',
              me.marks.lids.much,
              [0, 1],
              (v) => `${Math.round(v * 100)}`,
              (v) => change({ marks: { ...me.marks, lids: { ...me.marks!.lids!, much: v } } }, true),
            ),
          ]
        : []),
      row(
        chip('לאפס את הפנים', false, () => {
          change({ face: {} })
          show()
        }),
      ),
    ]
  },
  hair: () => [
    row(
      ...[['הכול', []] as [string, string[]], ...HAIR_KINDS].map(([t]) =>
        chip(t, (drawer || 'הכול') === t, () => {
          drawer = t === 'הכול' ? '' : t
          show()
        }),
      ),
    ),
    pics('hair', 'קירח', HAIR_KINDS.find(([t]) => t === drawer)?.[1]),
    h('צבע'),
    dots([...HAIRS.map((q) => q[0]), '#c2527a', '#3f7fa8'], me.hair, 'שיער', (c, live) => change({ hair: c, tips: HAIRS.find((q) => q[0] === c)?.[1] }, live)),
    h('קצוות'),
    dots(
      HAIRS.map((q) => q[1]),
      me.tips ?? null,
      'קצוות',
      (c, live) => change({ tips: c }, live),
    ),
    slider('אורך', me.comb?.long ?? 0, [-1, 1], percent, (v) => change({ comb: { ...me.comb, long: v } }, true)),
    slider('נפח', me.comb?.full ?? 0, [-1, 1], percent, (v) => change({ comb: { ...me.comb, full: v } }, true)),
    row(
      chip('קווצה לבנה', !!me.streak, () => {
        change({ streak: me.streak ? undefined : 1 })
        show()
      }),
    ),
    h('זקן'),
    pics('beard', 'בלי'),
    slider(
      'זיפים',
      me.stubble ?? 0,
      [0, 1],
      (v) => `${Math.round(v * 100)}`,
      (v) => change({ stubble: v }, true),
    ),
  ],
  clothes: () => {
    const line = el('div', { className: 'row line' })
    for (const [s, t] of SLOTS)
      line.append(
        chip(t, slot === s, () => {
          slot = s
          show()
        }),
      )
    const [, , none] = SLOTS.find((q) => q[0] === slot)!
    // (a dress takes the place of trousers: say so)
    const by = slot === 'bottom' && !me.parts.bottom ? Object.values(me.parts).find((w) => w && cards.get(w.id)?.instead?.includes('bottom')) : null
    return [
      h('להתלבש לכבוד'),
      el(
        'div',
        { className: 'row line' },
        ...OCCASIONS.map((o) =>
          chip(o.label, false, () => {
            change({ parts: dressed(cards, outfit(cards, (Math.random() * 2 ** 31) | 0, { figure: me.figure, skin: me.skin, hair: me.hair, style: o.id, was: me.parts, recent: [me.parts] })) })
            show()
          }),
        ),
      ),
      line,
      ...(hint ? [el('p', { className: 'note', textContent: hint })] : []),
      ...(by ? [el('p', { className: 'note', textContent: `עכשיו לובשים ${cards.get(by.id)!.name}. בחירה כאן תחליף אותה.` })] : []),
      ...(['top', 'bottom', 'over', 'neck', 'socks', 'hat', 'shoes'].includes(slot)
        ? [
            row(
              chip(
                me.made?.[slot] && me.parts[slot]?.id.startsWith('made-') ? 'לשנות את התפירה' : slot === 'hat' ? 'לתפור כובע חדש' : slot === 'shoes' ? 'לתפור נעליים חדשות' : 'לתפור בגד חדש',
                false,
                () => creator.toClothes(slot),
              ),
            ),
          ]
        : []),
      pics(slot, none),
      ...colorsOf(slot),
    ]
  },
  extra: () => {
    const f = me.figure
    if (!isGrown(f)) return [el('p', { className: 'note', textContent: `תוספות הן למבוגרים בלבד. הדמות הזאת בת ${Math.round(f.age)}.` })]
    const she = isWoman(f)
    return [
      el('p', { className: 'note', textContent: `${she ? 'התוספות של נשים' : 'התוספות של גברים'}: מעל הטבעי, ורק למי שבוחרים. בקוביות רק לחלק מהאנשים יש.` }),
      ...touchesFor(f).map((k) => slider(TOUCHES[k].he, me.touches?.[k] ?? 0, [0, 1], much, (v) => change({ touches: { ...me.touches, [k]: v || undefined } }, true))),
      row(
        chip('הכול טבעי', !me.touches || !Object.values(me.touches).some(Boolean), () => {
          change({ touches: undefined })
          show()
        }),
      ),
      ...(she
        ? [
            h('ריסים'),
            pics('lashes', null),
            h('ציפורניים'),
            pics('nails', null, HERS),
            ...(me.parts.nails && me.parts.nails.id !== 'nails-bare'
              ? [
                  dots(POLISH, me.parts.nails.colors?.[0] ?? cards.get(me.parts.nails.id)!.colors[0], 'לק', (c, live) =>
                    change({ parts: { ...me.parts, nails: { id: me.parts.nails!.id, colors: me.parts.nails!.id === 'nails-french' ? [c, null] : [c, c] } } }, live),
                  ),
                  row(
                    chip('ציפורניים טבעיות', false, () => {
                      const { nails: _, ...parts } = me.parts
                      change({ parts })
                      show()
                    }),
                  ),
                ]
              : []),
          ]
        : [mark('שיער גוף', 'fur')]),
      h('פירסינג'),
      pics('pierce', 'בלי'),
      ...ink(),
    ]
  },
  move: () => [
    h('תנועה'),
    row(
      ...(
        [
          ['עומד', {}],
          ['הולך', { speed: 1.2 }],
          ['רץ', { speed: 3.2, energy: 0.8 }],
          ['מנופף', { act: 'wave' }],
          ['מדבר', { act: 'explain' }],
          ['רוקד', { act: 'groove' }],
          ['יושב', { rest: 'chair' }],
        ] as [string, Values][]
      ).map(([t, v]) => {
        return chip(t, !stage.doing && same(stage.how, howOf(me, v)), () => {
          stage.leave()
          act(v)
          show()
        })
      }),
      chip('כל התנועות…', false, () => creator.toMotion()),
    ),
    h('הסגנון שלהם'),
    row(
      chip('סגנון אקראי', false, () => {
        const seed = (Math.random() * 2 ** 31) | 0
        change({ moves: waysFor(seed, me.figure) })
        show()
      }),
      chip('הכול רגיל', !WAY_KINDS.some((k) => me.moves?.[k] && me.moves[k] !== 'plain') && !me.moves?.seed && !me.moves?.temper, () => {
        change({ moves: undefined })
        show()
      }),
    ),
    el('p', { className: 'note', textContent: 'אופי' }),
    el(
      'div',
      { className: 'row line' },
      ...charactersAt(me.figure.age).map(([id, c]) =>
        chip(c.he, me.moves?.temper === id, () => {
          // (their ways are such as suit it; pressed again, they are as anyone's)
          change({ moves: me.moves?.temper === id ? { ...me.moves, temper: undefined } : waysFor((Math.random() * 2 ** 31) | 0, me.figure, id) })
          show()
        }),
      ),
    ),
    ...WAYS.flatMap(([k, t, v]) => [
      el('p', { className: 'note', textContent: t }),
      el(
        'div',
        { className: 'row line' },
        ...Object.entries(WAYS_OF[k]).map(([id, w]) =>
          chip(w.he, (me.moves?.[k] ?? 'plain') === id, () => {
            stage.leave()
            act(v)
            change({ moves: { ...me.moves, [k]: id } })
            show()
          }),
        ),
      ),
    ]),
    h('עם עוד מישהו'),
    row(
      chip('לבד', !stage.doing, () => {
        stage.leave()
        show()
      }),
      ...offered(me).map(([k, t]) => chip(t, stage.doing === k, () => void meet(k))),
      ...(stage.doing ? [chip('מישהו אחר', false, () => void meet(stage.doing!, true))] : []),
    ),
    h('ביד'),
    row(
      chip('כלום', !me.hold, () => take(null)),
      ...TOOL_ROW.options.map(([k, t]) => chip(t, me.hold?.what === k, () => take(k))),
    ),
    h('מצב רוח'),
    row(
      ...Object.entries({ calm: 'רגוע', happy: 'שמח', laugh: 'צוחק', sad: 'עצוב', surprise: 'מופתע', angry: 'כועס', think: 'חושב' }).map(([k, t]) =>
        chip(t, stage.mood === k, () => {
          stage.mood = k
          if (!stage.near) zoom(true)
          show()
        }),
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
for (const [k, t] of TABS) {
  const b = el('button', { type: 'button', textContent: t, id: `tab-${k}` })
  b.setAttribute('role', 'tab')
  b.onclick = () => {
    tab = k
    zoom(k === 'face' || k === 'hair' || k === 'extra')
    show()
    if (innerWidth < 900) scrollTo({ top: 0 })
  }
  $('tabs').append(b)
}
let shown = ''
function show() {
  if (guest) {
    guest.show()
    return
  }
  for (const [k] of TABS) $(`tab-${k}`).setAttribute('aria-selected', String(k === tab))
  const y = scrollY
  // (what was pushed aside stays so; a tab just opened shows what is chosen)
  const lines = shown === tab ? [...panel.querySelectorAll('.line')].map((l) => l.scrollLeft) : []
  shown = tab
  panel.replaceChildren(...VIEWS[tab]())
  for (const [k, l] of panel.querySelectorAll('.line').entries()) {
    const on = l.querySelector<HTMLElement>('[aria-pressed=true]')
    if (lines[k] !== undefined) l.scrollLeft = lines[k]
    else if (on) l.scrollLeft = on.offsetLeft - (l.clientWidth - on.offsetWidth) / 2
  }
  scrollTo({ top: y })
}
function zoom(near: boolean) {
  if (stage.near !== near) stage.frame(near)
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
    act({})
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
  async pose(part: { id: string; slot: Slot }, view: [number, number, number]) {
    me = { ...PLAIN, parts: wear(cards, PLAIN.parts, part.slot, { id: part.id }) }
    if (part.slot === 'beard' || HIS.includes(part.id)) me.figure = { ...me.figure, frame: 1 }
    if (part.slot === 'socks') {
      // (socks are seen under shorts, with no shoes on)
      me.parts.bottom = { id: 'shorts', colors: ['#cfd8d0', '#cfd8d0', '#bcc7be'] }
      delete me.parts.shoes
    }
    if (['hat', 'glasses', 'ears'].includes(part.slot) && me.parts.hair) me.parts.hair = { id: 'crop' }
    await wait()
    stage.look(...view)
  },
  async portrait(who: string) {
    me = structuredClone(WISHES[who])
    await wait()
    const t = stage.person!.info
    stage.look(0.3, (t.joints.head[1] + 0.03) * t.tall, 0.62 * (0.4 + 0.6 * t.tall))
  },
}
;(window as unknown as { creator: unknown }).creator = creator
