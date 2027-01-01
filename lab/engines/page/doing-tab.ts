import { creator, lodge, tools } from '../../people/creator/app'
import { HOW } from '../../people/creator/stage'
import { assemble } from '../../people/engine/assemble'
import { heights, MOST, person, type Wish } from '../../people/engine/people'
import { frameAt, GROWN, isWoman } from '../../people/engine/touches'
import { changed, COLOURS, STYLES, TURNS } from '../../../src/life/self'
import { CHARACTERS, type Character } from '../../../src/life/temper'
import { oldEnough, tagOf } from '../../../src/life/tags'
import { wordsOf, type Hand, type Sheet } from '../../../src/life/who'
import { sheetIn, someone } from '../life/who'
import type { Recipe } from '../base/engine'
import { fitAll, type Values } from '../base/rows'
import { settled } from '../base/engine'
import motion, { ACTS, charactersAt, waysFor, waysIn } from '../motion/engine'
import type { Act } from '../motion/act'
import { kindIn, may, suits, type Refs } from '../motion/needs'
import { dayOf } from './day'
import { thingName } from '../motion/any'
import * as D from './doing'
import { icon, player } from './film'
import { Eye, type Near, type One } from './four'
import { Rounds } from './round'
import { boardOf } from './board'
import { act, choice, head, many, range, toggle, type Item } from './field'
import { resets } from './reset'
import { $, chip, copy, el, h, keep, kept, row } from './ui'

// The behaviour tab: whose sheet it is, the tags with their numbers, the acts of a tag, one act and the things it needs. The
// rules are ./doing.ts; here is only what is drawn and pressed. The person is the one of all the people's tabs.

const { stage } = creator
const clock = new D.Clock()
let d = D.start()
let refs: Refs = {}
let eye: Eye
let rounds: Rounds
/** which kind the six more are of, and which six; is a choice for this act alone */
let more = { kind: '', round: 0 }
let alone = false
let four: 'people' | 'things' | null = null

// ── who it is ──
const sheet = (): Sheet => sheetIn(creator.get())
const age = () => creator.get().figure.age
/** Their number: another one, another sheet. */
const numberOf = (w: Wish) => w.who?.seed ?? w.moves?.seed ?? 1
const hand = (): Hand => creator.get().who?.hand ?? {}
/** as they were before a hand touched them */
let thrown: D.Thrown
type Kept = { seed: number; thrown: D.Thrown; left: D.Thrown }
const pair = ({ figure, moves }: Wish): D.Thrown => ({ figure, moves })
function meet() {
  const me = creator.get()
  const was = kept<Kept>('doing:who')
  if (me.who && was?.seed === me.who.seed && was.thrown?.figure && was.left?.figure) {
    const m = D.met(me.who.hand, was.thrown, was.left, pair(me))
    thrown = m.thrown
    if (JSON.stringify(m.hand) !== JSON.stringify(me.who.hand)) creator.set({ ...me, who: { ...me.who, hand: m.hand } })
  } else thrown = pair(me)
}
/** What a hand sets, and they are so at once: the body, the ways and the sheet, always out of how they were thrown. */
function set(to: Hand) {
  before()
  const me = creator.get()
  const seed = numberOf(me)
  const figure = D.bodyBy(thrown, seed, to)
  const { temper: _, ...plain } = thrown.moves ?? {}
  const c = to.character
  const moves = c === undefined ? thrown.moves : c ? waysFor(thrown.moves?.seed ?? seed, figure, c) : plain
  creator.set({ ...me, figure, moves, who: { seed, hand: to } })
}
/** … and it is done: one step of undo, and all is drawn anew. Of another self they look another too: their hair, their clothes. */
function setAll(to: Hand) {
  const was = sheet().self
  set(to)
  const s = sheet().self
  if (s.is !== was.is || s.born !== was.born || s.full !== was.full) wearsWell(true)
  after()
  all()
}
/** What of their looks goes by who they are. */
function wearsWell(whole: boolean) {
  const me = creator.get()
  creator.set({ ...me, ...D.looksBy(me, someone(creator.cards(), numberOf(me), hand()), whole), ...(whole ? { made: undefined } : {}) })
}

// ── what was, for undo ──
type Was = { me: ReturnType<typeof creator.get>; thrown: D.Thrown; refs: Refs }
const now = (): string => JSON.stringify({ me: creator.get(), thrown, refs } satisfies Was)
const past: string[] = []
let future: string[] = []
let held = ''
/** Something is about to change (once for the whole of a finger's way). */
const before = () => void (held ||= now())
function store() {
  const me = creator.get()
  keep('doing:who', { seed: numberOf(me), thrown, left: pair(me) } satisfies Kept)
  keep('doing:refs', refs)
}
function after() {
  if (held && held !== now()) {
    past.push(held)
    if (past.length > 60) past.shift()
    future = []
  }
  held = ''
  store()
  tools()
}
function go(from: string[], to: string[]) {
  const s = from.pop()
  if (!s) return
  to.push(now())
  const w = JSON.parse(s) as Was
  refs = w.refs
  thrown = w.thrown
  creator.set(w.me)
  after()
  all()
}

// ── what is played ──
/** The act as this person does it, exactly the one that was pressed. */
function howOf(w: Wish, act: string | null): Values {
  const v = { ...HOW, age: Math.max(5, Math.min(85, w.figure.age)), ...waysIn(w.moves), act: act ?? 'none' }
  const a = act ? ACTS.get(act) : undefined
  return settled(motion, fitAll(motion.rows, { ...v, rest: a?.rest ?? 'stand' }))
}
/** Is it done with what they keep to, or what was chosen for them? */
const fitting = (a: Act) => suits(a, refs, numberOf(creator.get()))
const playing = (): Act | undefined => (d.act ? ACTS.get(d.act) : undefined)
/** What they do now; `anew`: from its beginning. Behind a shut door nobody is shown. */
function play(anew: boolean) {
  const a = playing()
  const shut = !!a && D.hidden(a)
  stage.leave()
  stage.move(howOf(creator.get(), shut ? null : d.act), numberOf(creator.get()))
  stage.carry(null)
  stage.swap(D.refsFor(playing(), refs, numberOf(creator.get())), age())
  $('stage').classList.toggle('shut', shut)
  if (anew) {
    clock.again()
    stage.again()
    eye.again()
  }
}
/** After any change of who it is or of what is open: nothing is left that this one may not do. */
function all(anew = false) {
  const was = d.act
  d = D.settle(d, age(), fitting)
  if (d.act !== was) void quarters(null)
  play(anew || d.act !== was)
  show()
}
function press(a: Act) {
  if (!may(a, age()) || !fitting(a)) return
  if (a.id !== d.act) void quarters(null)
  d = { ...d, view: 'act', act: a.id, need: null }
  clock.stopped = stage.still
  play(true)
  show(true)
}
/** Another person altogether; what a hand set is laid over them too. */
function surprise() {
  before()
  void quarters(null)
  const seed = (Math.random() * 2 ** 31) | 0
  thrown = { ...pair(someone(creator.cards(), seed)), dice: true }
  creator.meet(someone(creator.cards(), seed, hand()))
  after()
  all()
}

// ── four side by side ──
let asked = 0
/** Four of them do it: other people, or the same one with other things. Null: the one alone. */
async function quarters(what: typeof four) {
  const n = ++asked
  const a = playing()
  if (!what || !a || D.hidden(a)) {
    four = null
    eye?.put([])
    said()
    return
  }
  four = what
  show()
  const store = await creator.ready()
  const me = creator.get()
  const wishes: { w: Wish; refs: Refs; said: string }[] = []
  const word = (w: Wish) => `${isWoman(w.figure) ? 'בת' : 'בן'} ${Math.round(w.figure.age)}`
  if (what === 'people') {
    wishes.push({ w: me, refs, said: word(me) })
    // (whoever may not do it is not among them)
    for (let k = 1; wishes.length < 4 && k < 400; k++) {
      const w = creator.anyone((numberOf(me) + k * 7919) | 0)
      if (may(a, w.figure.age) && suits(a, refs, numberOf(w))) wishes.push({ w, refs, said: word(w) })
    }
  } else for (const { r, said } of D.fourThings(a, refs, numberOf(me))) wishes.push({ w: me, refs: r, said })
  const list: One[] = []
  for (const { w, refs, said } of wishes) {
    list.push({ person: await assemble(store, person('four', w)), how: howOf(w, a.id), seed: numberOf(w), age: w.figure.age, refs: D.refsFor(a, refs, numberOf(w)), said })
    if (n !== asked) return
  }
  eye.put(list)
  clock.again()
  said()
}
/** What each of the four is, in its own corner. */
const said = () => {
  $('stage').classList.toggle('four', !!eye?.four.length)
  $('fourth').replaceChildren(...(eye?.four ?? []).map((o) => el('span', { textContent: o.said })))
}

// ── what stands over the picture while an act is open ──
function film() {
  const a = playing()
  const on = d.view === 'act' || d.view === 'swap'
  $('film').hidden = !on || !a || D.hidden(a)
  $('dice').hidden = on
  $('near').hidden = $('film').hidden
  if (!on || !a) return
  $('film').replaceChildren(
    ...player({
      clock,
      long: a.long,
      to: (t) => {
        stage.again(t)
        eye.again(t)
      },
      after: film,
    }),
  )
  $('near').replaceChildren(
    ...(
      [
        ['all', 'גוף'],
        ['hand', 'יד'],
        ['face', 'פנים'],
      ] as [Near, string][]
    ).map(([k, t]) =>
      chip(t, eye.near === k, () => {
        eye.go(k)
        film()
      }),
    ),
  )
}

// ── what is under it ──
const into = () => $('panel')
let was = ''
/** the part of the sheet that is open */
let part = 'who'
const PARTS: [string, string][] = [
  ['who', 'מי זה'],
  ['likes', 'מה אוהבים'],
  ['day', 'היום'],
  ['acts', 'פעולות'],
]
/** somebody's own sheet */
export const doingBoard = () => boardOf({ tab: 'doing', parts: () => PARTS, part: { get: () => part, set: (p) => (part = p) }, items: (p) => SHEET[p](sheet()) })
/** Draws the panel anew. `top`: another screen, read from its beginning. */
function show(top = false) {
  const s = sheet()
  const key = `${d.view} ${d.tags.join()}`
  const bar = d.view === 'who' && above?.seed === s.seed ? [above.bar] : []
  const { view } = d
  const board = view === 'who' ? doingBoard() : boardOf({ tab: `doing-${view}`, items: () => VIEWS[view](sheet()) })
  const now = [...bar, board.root]
  if (now.length !== into().childNodes.length || now.some((n, k) => into().childNodes[k] !== n)) into().replaceChildren(...now)
  board.show()
  if (top || key !== was) scrollTo({ top: 0 })
  was = key
  film()
  // (it lies over their feet)
  if (bar.length) $('dice').hidden = true
}
const step = (next: D.Doing) => {
  d = next
  if (d.view === 'who' || d.view === 'list') void quarters(null)
  show()
}
const said1 = (text: string) => el('p', { className: 'note', textContent: text })
const from = (f: D.From) => el('small', { className: `from ${f}`, textContent: D.FROM[f] })
const num = (n: number) => el('i', { className: 'num', textContent: String(n) })
/** A tag to press: its emoji, its word, the number of its acts. */
function tagged(t: { id: string; label: string; emoji: string }, count: number, go: () => void, more: { on?: boolean; from?: D.From } = {}) {
  const b = el('button', { type: 'button', className: 'tagged', onclick: go }, el('span', { textContent: t.emoji }), el('b', { textContent: t.label }), num(count))
  // (its acts are still to come: it says so, and opens nothing)
  if (!count) {
    b.classList.add('none')
    b.setAttribute('aria-disabled', 'true')
    b.onclick = null
    b.append(el('small', { textContent: 'עוד אין פעולות' }))
  }
  if (more.from) b.append(from(more.from))
  if (more.on !== undefined) b.setAttribute('aria-pressed', String(more.on))
  return b
}
const top = (title: string, more = '') =>
  el(
    'div',
    { className: 'over' },
    chip('‹ חזרה', false, () => step(D.back(d))),
    el('h2', { textContent: title }),
    ...(more ? [el('span', { textContent: more })] : []),
  )

const percent = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}`
const hundred = (v: number) => Math.round(v * 100) / 100
/** What a line of the sheet says of itself, and the way back where a hand set it. */
const told = (l: D.Line, why: string) => ({ why, ...(D.byHand(hand(), l) && { free: () => setAll(D.free(hand(), l)) }) })
/** A number of the sheet: so while the finger moves, and once it let go it is done. */
const number = (label: string, v: number, ends: readonly [number, number], text: (v: number) => string, to: (v: number) => Hand, more: { why: string; free?: () => void; step?: number }) =>
  range(label, v, ends, text, (v, live) => (live ? set(to(v)) : setAll(to(v))), more)
/** Who they are; from 18, whether they changed, how far, and all the way. */
function selfOf(s: Sheet): Item[] {
  const { self, body } = s
  const turns = changed(self)
  const to = (q: Parameters<typeof D.setSelf>[2]) => D.setSelf(hand(), sheet().self, q)
  const kinds = (['woman', 'man'] as const).map((is) => [is, D.selfWords({ born: is, is }, body.age)] as const)
  const why = [D.selfWords(self, body.age), ...(turns ? [D.farWords(self)] : []), D.whyOf('self', s)].join(' · ')
  return [
    choice('גוף', self.is, kinds, (is) => setAll(to({ is: is as typeof self.is })), told('self', why)),
    ...(body.age < GROWN ? [] : [toggle('טראנס', turns, (on) => setAll(to({ turns: on })))]),
    ...(body.age < GROWN || !turns
      ? []
      : [
          ...(self.full
            ? []
            : [
                range(
                  'כמה השתנה',
                  self.turned,
                  TURNS.some,
                  (v) => `${Math.round(v * 100)}%`,
                  (v, live) => {
                    set(to({ turned: hundred(v) }))
                    if (live) return
                    wearsWell(false)
                    after()
                    all()
                  },
                  { step: 0.01 },
                ),
              ]),
          toggle('עד הסוף', !!self.full, (full) => setAll(to({ full }))),
          said1(self.full ? 'השינוי מלא, ורואים שהושקע בו הרבה.' : 'כל חלק בגוף השתנה במידה אחרת, ומשהו נשאר כמו שהיה.'),
        ]),
  ]
}
function bodyOf(s: Sheet): Item[] {
  const f = creator.get().figure
  const [lo, , hi] = heights(f.age, frameAt(f, 'bones'))
  const grown = f.age >= GROWN
  const by = (k: 'age' | 'height' | 'weight' | 'muscle') => (v: number) => D.setBody(hand(), { [k]: hundred(v) })
  const whole = (v: number) => String(Math.round(v))
  const build = told('build', `${wordsOf(s).build} · ${D.whyOf('build', s)}`)
  return [
    number('גיל', f.age, [7, 80], whole, by('age'), { ...told('age', D.whyOf('age', s)), step: 1 }),
    number('גובה', f.height, [lo, hi], (v) => `${v.toFixed(2)} מ׳`, by('height'), { ...told('height', `${wordsOf(s).tall} · ${D.whyOf('height', s)}`), step: 0.01 }),
    number('משקל', f.weight, [-1, grown ? MOST.weight : 1], percent, by('weight'), build),
    number('שרירים', f.muscle, [-1, grown ? MOST.muscle : 1], percent, by('muscle'), build),
    number('כוח', s.strength, [1, 10], whole, (v) => ({ ...hand(), strength: Math.round(v) }), { ...told('strength', `${D.strongWords(s)} · ${D.whyOf('strength', s)}`), step: 1 }),
  ]
}
/** Their character and their taste. */
function tasteOf(s: Sheet): Item[] {
  const { taste } = s
  const of = (v: object): Hand => ({ ...hand(), taste: { ...hand().taste, ...v } })
  const why = (l: D.Tasted) => told(l, D.tasteWords(l, s)?.text ?? (l === 'style' ? 'בלי סגנון קבוע' : 'בלי פריט קבוע'))
  const share = (k: 'neat' | 'surprise', name: string) => number(name, taste[k], [0, 1], (v) => `${Math.round(v * 100)}%`, (v) => of({ [k]: hundred(v) }), why(k)) // prettier-ignore
  const kinds = [['', 'רגיל'], ...charactersAt(s.body.age).map(([id]) => [id, CHARACTERS[id].he])] as [string, string][]
  return [
    choice('טיפוס', s.character ?? '', kinds, (id) => setAll({ ...hand(), character: (id || null) as Character | null }), told('character', D.characterName(s.character))),
    choice('צבע אהוב', taste.colour.id, COLOURS.map((c) => ({ id: c.id, label: c.label, tint: c.hex })), (id) => setAll(of({ colour: { ...taste.colour, id } })), why('colour')), // prettier-ignore
    choice('סגנון', taste.style?.id ?? '', [['', 'בלי'], ...STYLES.map((id) => [id, D.styleName(id)] as const)], (id) => setAll(of({ style: id ? { id, often: taste.style?.often ?? 0.9 } : null })), why('style')), // prettier-ignore
    choice('תמיד עם', taste.mark ?? '', [['', 'בלי'], ...Object.entries(D.MARK_NAMES)], (id) => setAll(of({ mark: id || null })), why('mark')),
    share('neat', 'כמה מסודר'),
    share('surprise', 'כמה מפתיע'),
  ]
}
/** What they like, all of it in one list, to give or to take off. */
function likes(s: Sheet): Item {
  const all = D.likable(s.body.age)
  const has = s.likes.filter((l) => l.how > 0 && all.some((t) => t.id === l.tag)).map((l) => l.tag as string)
  const go = (ids: string[]) => setAll(all.reduce((h, t) => (has.includes(t.id) === ids.includes(t.id) ? h : D.like(h, t.id, ids.includes(t.id))), hand()))
  return many(s.body.she ? 'מה היא אוהבת' : 'מה הוא אוהב', has, all.map((t) => ({ id: t.id, label: t.label, emoji: t.emoji })), go, { why: 'לוחצים כדי להוסיף או להוריד. מה שהורדתם לא יחזור לבד.' }) // prettier-ignore
}
const theirs = (l: D.Like) => tagged(l.tag, l.count, () => step(D.open(d, l.tag.id)), { from: l.from })
const choices = () => {
  const n = Object.keys(refs).length
  const box = el('textarea', { dir: 'ltr', placeholder: '{ … }', value: n ? D.refsText(refs) : '' })
  box.setAttribute('aria-label', 'הבחירות כטקסט')
  const note = said1('')
  note.setAttribute('aria-live', 'polite')
  return el(
    'details',
    { className: 'mine' },
    el('summary', {}, 'החפצים שבחרתי', num(n)),
    said1('נשמר בדפדפן הזה. אפשר להעתיק ולשלוח, או להדביק טקסט שקיבלתם.'),
    box,
    row(
      chip('להעתיק', false, () => copy(box, note)),
      chip('לטעון מהטקסט', false, () => {
        const got = D.readRefs(box.value)
        if (!got) return void (note.textContent = 'זה לא טקסט של בחירות.')
        before()
        refs = got
        after()
        all()
      }),
    ),
    note,
  )
}
// ── a day of theirs, in words ──
let day: { of: string; name: string; lines: string[] | null } | null = null
/** who it is that a day was written for: changed since, it is not theirs */
const whose = () => {
  const { figure, moves, who } = creator.get()
  return JSON.stringify([figure, moves, who])
}
async function write() {
  const of = whose()
  const mine: typeof day = { of, name: '', lines: null }
  day = mine
  show()
  const me = creator.get()
  const g = dayOf(creator.cards(), me, numberOf(me))
  for (;;) {
    // (a little of it each frame: the person goes on moving meanwhile)
    const until = performance.now() + 10
    while (performance.now() < until) {
      const r = g.next()
      if (!r.done) continue
      day = { of, name: r.value?.name ?? '', lines: r.value?.lines ?? [] }
      if (here && d.view === 'who') show()
      return
    }
    await new Promise(requestAnimationFrame)
    if (!here || day !== mine || whose() !== of) return void (day === mine && (day = null))
  }
}
function dayView(s: Sheet): Node[] {
  if (day?.of !== whose()) return [row(chip(s.body.she ? 'יום שלה' : 'יום שלו', false, () => void write()))]
  if (!day.lines) return [Object.assign(said1('כותבים את היום…'), { role: 'status' })]
  if (!day.lines.length) return [said1('לא נמצאה עיירה שמתאימה לדמות הזאת.')]
  return [h(`יום של ${day.name}`), el('ol', { className: 'day' }, ...day.lines.map((q) => el('li', { textContent: q })))]
}
/** A thing in its round picture. */
const picture = (r: Recipe) => el('span', { className: 'ring' }, rounds.of(r))

/** Acts to press, a line each: its name, why this one cannot do it, and the piece it needs in its circle. `s`: whose list it
 *  is; none: nobody is asked (the room tab's list of what is done in such a place: room-tab.ts). */
export function actList(acts: readonly Act[], go: (a: Act) => void, s?: Sheet): HTMLElement {
  rounds ??= new Rounds(stage)
  const list = el('div', { className: 'acts' })
  for (const a of acts) {
    const can = !s ? { can: true, why: '' } : fitting(a) ? D.chance(s, a) : { can: false, why: D.OTHER }
    const need = D.thingsOf(a, refs, s ? numberOf(creator.get()) : undefined)[0]
    const b = el(
      'button',
      { type: 'button', onclick: () => go(a) },
      el('span', { className: 'go', innerHTML: icon('play') }),
      el('b', { textContent: a.label }),
      el('span', { textContent: can.can ? '' : can.why }),
      ...(need ? [picture(need.ref)] : []),
    )
    if (!can.can) b.className = 'cannot'
    list.append(b)
  }
  return list
}
/** From another tab: this act is the one that plays once the behaviour tab is open (if whoever is there may do it). */
export const askFor = (a: Act) => void (d = { ...d, view: 'act', act: a.id, need: null })
/** Somebody comes, and the tab opens on their sheet with this above it, for as long as it is they who are there. */
let above: { seed: number; bar: Node } | null = null
export function askWho(w: Wish & { name: string }, bar: Node) {
  creator.meet(w)
  above = { seed: numberOf(w), bar }
  d = D.start()
  if (!here) return
  void quarters(null)
  meet()
  store()
  all(true)
  scrollTo({ top: 0 })
}
/** One round picture that waits is drawn: for a list that is shown while this tab's stage does not draw. */
export const drawRound = () => rounds?.step()

/** The parts of somebody's sheet. */
const SHEET: Record<string, (s: Sheet) => Item[]> = {
  who: (s) => [
    head('בסיס'),
    ...selfOf(s),
    ...bodyOf(s),
    head('אופי'),
    ...tasteOf(s),
    ...(D.anyHand(hand()) ? [resets('כל מה שקבעתם ביד', () => setAll({})), said1('מה שקבעתם ביד נשאר גם בדמות הבאה.')] : []),
  ],
  likes: (s) => {
    const { habits, hobbies, not } = D.likesOf(s)
    return [
      likes(s),
      ...(D.mayOnly(s, hand()) ? [act('רק מה שבחרתי', () => setAll(D.onlyMine(hand())))] : []),
      ...(habits.length ? [head('הרגלים'), row(...habits.map(theirs))] : []),
      ...(hobbies.length ? [head('תחביבים'), row(...hobbies.map(theirs))] : []),
      ...(not.length ? [head(s.body.she ? 'פחות אוהבת' : 'פחות אוהב'), row(...not.map(theirs))] : []),
    ]
  },
  day: dayView,
  acts: (s) => [head('כל הפעולות, לפי תיוג'), row(...D.chips(s).map((c) => tagged({ ...c.tag, label: D.nameOf(c.tag) }, c.count, () => step(D.open(d, c.tag.id))))), choices()],
}
const VIEWS: Record<Exclude<D.View, 'who'>, (s: Sheet) => Item[]> = {
  list: (s) => {
    const acts = D.listOf(d.tags, s.body.age)
    const [first] = d.tags
    const others = D.chips(s, [first])
    const also = d.tags[1] ?? ''
    const kinds = others.map((c) => ({ id: c.tag.id, label: D.nameOf(c.tag), emoji: c.tag.emoji, count: c.count, off: !c.count }))
    return [
      top(D.tagsName(d.tags), D.many(acts.length)),
      // (the same one again takes it off)
      ...(others.length ? [choice('רק מה שיש בו גם', also, [{ id: '', label: 'הכול' }, ...kinds], (id) => id !== also && step(D.narrow(d, id || also)))] : []),
      actList(acts, press, s),
    ]
  },
  act: (s) => {
    const a = playing()!
    const c = D.chance(s, a)
    const things = D.thingsOf(a, refs, numberOf(creator.get()))
    const shut = D.hidden(a)
    return [
      top(a.label),
      said1(D.about(a)),
      row(
        ...(a.tags ?? []).flatMap((id) => {
          const t = tagOf(id)
          return t && oldEnough(s.body, { tags: [id] }) ? [tagged({ ...t, label: D.nameOf(t) }, D.listOf([id], s.body.age).length, () => step(D.open(d, id)))] : []
        }),
      ),
      ...(shut ? [said1('הדלת סגורה: את זה לא מראים. אפשר לראות ולהחליף את החפץ.')] : []),
      ...things.map(({ need, ref, name, kept }) =>
        el(
          'div',
          { className: 'need' },
          picture(ref),
          el(
            'div',
            {},
            el('b', { textContent: `נדרש: ${need.label}` }),
            ...(name === need.label ? [] : [el('span', { textContent: name })]),
            el('small', { textContent: kept ? 'נשמר אצלכם' : 'כמו שהמנוע בחר' }),
          ),
          row(
            chip('להשאיר', kept, () => {
              before()
              refs = D.choose(refs, a, need, ref, false)
              after()
              show()
            }),
            chip('להחליף', false, () => {
              more = { kind: kindIn(ref), round: 0 }
              alone = false
              step({ ...d, view: 'swap', need: need.key })
            }),
          ),
        ),
      ),
      el('p', { className: 'chance' }, el('b', { textContent: `סיכוי לדמות הזאת: ${c.word}` }), ` · ${c.why}`),
      ...(shut
        ? []
        : [
            choice(
              'ארבעה זה לצד זה',
              four ?? '',
              [['', 'אחד'], ['people', 'ארבעה אנשים'], ...(things.length ? [['things', 'ארבעה חפצים'] as const] : [])],
              (id) => {
                const all = quarters((id || null) as typeof four)
                show()
                void all.then(() => show())
              },
              { prefers: 'buttons' },
            ),
          ]),
      choices(),
    ]
  },
  swap: () => {
    const a = playing()!
    const { need, ref } = D.thingsOf(a, refs, numberOf(creator.get())).find((q) => q.need.key === d.need)!
    const round = (r: Recipe, name: string) => {
      const b = el('button', { type: 'button', className: 'pick' }, picture(r), ...(name ? [name] : []))
      if (!name) b.setAttribute('aria-label', `${thingName(r)}, מראה אחר`)
      b.setAttribute('aria-pressed', String(D.sameThing(r, ref)))
      b.onclick = () => {
        before()
        refs = D.choose(refs, a, need, r, alone)
        after()
        more = { kind: kindIn(r), round: kindIn(r) === more.kind ? more.round : 0 }
        // (the act goes on, with another thing in it)
        stage.swap(D.refsFor(playing(), refs, numberOf(creator.get())), age())
        if (four) void quarters(four)
        show()
      }
      return b
    }
    const all = D.members(need.fam, ref)
    const one = all.find((r) => kindIn(r) === more.kind) ?? ref
    return [
      top(`מחליפים: ${need.label}`),
      el('div', { className: 'picks' }, ...all.map((r) => round(r, thingName(r)))),
      h(`עוד שישה: ${thingName(one)}`),
      el('div', { className: 'picks' }, ...D.sixMore(need.fam, more.kind, more.round).map((r) => round(r, ''))),
      row(chip('🎲 עוד שישה', false, () => ((more = { ...more, round: more.round + 1 }), show()))),
      choice(
        'לאן זה נכנס',
        alone ? 'one' : 'all',
        [
          ['all', `לכל הפעולות עם ${need.label}`],
          ['one', 'רק לפעולה הזאת'],
        ],
        (k) => {
          before()
          alone = k === 'one'
          refs = D.choose(refs, a, need, ref, alone)
          after()
          show()
        },
        { prefers: 'buttons' },
      ),
    ]
  },
}

let ready = false
let here = false
export function doingTab() {
  here = true
  $('e-people').classList.add('doing')
  if (!ready) {
    ready = true
    eye = new Eye(stage)
    rounds ??= new Rounds(stage)
    refs = D.readRefs(D.refsText(kept<Refs>('doing:refs') ?? {})) ?? {}
  }
  clock.again()
  clock.stopped = false
  stage.clock = clock
  stage.drawn = (dt) => {
    rounds.step()
    return eye.step(dt)
  }
  $('dice').lastChild!.textContent = 'דמות אקראית'
  lodge({
    show,
    surprise,
    undo: () => go(past, future),
    redo: () => go(future, past),
    get back() {
      return past.length > 0
    },
    get ahead() {
      return future.length > 0
    },
  })
  // (opened with the page, it waits for whoever was there last)
  void creator.ready().then(() => {
    if (!here) return
    meet()
    store()
    all(true)
  })
}
export function leaveDoing() {
  here = false
  void quarters(null)
  stage.clock = null
  stage.drawn = null
  stage.move(howOf(creator.get(), null), numberOf(creator.get()))
  stage.swap({})
  stage.carry(creator.get().hold ?? null)
  if (eye.near !== 'all') eye.go('all')
  $('stage').classList.remove('shut', 'four')
  $('film').hidden = $('near').hidden = true
  $('dice').hidden = false
  $('dice').lastChild!.textContent = 'הפתיעו אותי'
  $('e-people').classList.remove('doing')
}
