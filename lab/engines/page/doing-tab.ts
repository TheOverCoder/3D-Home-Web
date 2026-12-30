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
import * as D from './doing'
import { Eye, type Near, type One } from './four'
import { Rounds } from './round'
import { $, chip, copy, el, h, keep, kept, row, slider } from './ui'

// The behaviour tab: whose sheet it is, the tags with their numbers, the acts of a tag, one act and the things it needs. The
// rules are ./doing.ts; here is only what is drawn and pressed. The person is the one of all the people's tabs.

const { stage } = creator
const clock = new D.Clock()
let d = D.start()
let refs: Refs = {}
let eye: Eye
let rounds: Rounds
/** which line of the sheet has its control open, and whether the likes are being changed */
let line: D.Line | null = null
let changing = false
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
const ICON = {
  play: '<path d="M8 5v14l11-7z"/>',
  stop: '<path d="M8 5v14M16 5v14"/>',
  back: '<path d="M6 5v14M10 12l8-6v12z"/>',
  on: '<path d="M18 5v14M14 12L6 6v12z"/>',
}
const icon = (k: keyof typeof ICON) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`
const RATE = ['×1', '×½', '×¼']
function film() {
  const a = playing()
  const on = d.view === 'act' || d.view === 'swap'
  $('film').hidden = !on || !a || D.hidden(a)
  $('dice').hidden = on
  $('near').hidden = $('film').hidden
  if (!on || !a) return
  const tool = (name: string, inside: string, go: () => void) => {
    const b = el('button', { type: 'button', innerHTML: inside, onclick: go })
    b.setAttribute('aria-label', name)
    return b
  }
  const n = D.RATES.indexOf(clock.rate as (typeof D.RATES)[number])
  // (a film's buttons go from left to right in every language)
  $('film').replaceChildren(
    tool('תמונה אחת אחורה', icon('back'), () => {
      const to = clock.before(a.long)
      stage.again(to)
      eye.again(to)
      film()
    }),
    Object.assign(
      tool(clock.stopped ? 'להמשיך' : 'לעצור', icon(clock.stopped ? 'play' : 'stop'), () => {
        clock.stopped = !clock.stopped
        film()
      }),
      { className: 'now' },
    ),
    tool('תמונה אחת קדימה', icon('on'), () => {
      clock.on()
      film()
    }),
    tool(`מהירות ${RATE[n]}`, RATE[n], () => {
      clock.rate = D.RATES[(n + 1) % D.RATES.length]
      film()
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
/** Draws the panel anew. `top`: another screen, read from its beginning. */
function show(top = false) {
  const s = sheet()
  const y = scrollY
  const key = `${d.view} ${d.tags.join()}`
  const old = key === was ? [...into().querySelectorAll('.line')].map((l) => l.scrollLeft) : []
  const bar = d.view === 'who' && above?.seed === s.seed ? [above.bar] : []
  into().replaceChildren(...bar, ...VIEWS[d.view](s))
  for (const [k, l] of [...into().querySelectorAll('.line')].entries()) l.scrollLeft = old[k] ?? 0
  scrollTo({ top: top || key !== was ? 0 : y })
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

const NAMES: Record<D.Base | 'character', [string, string]> = {
  self: ['🙂', 'גוף'],
  age: ['🎂', 'גיל'],
  height: ['📏', 'גובה'],
  strength: ['💪', 'כוח'],
  build: ['🧍', 'מבנה'],
  character: ['🎭', 'טיפוס'],
}
function valueOf(l: D.Base | 'character', s: Sheet): string {
  if (l === 'self') return `${D.selfWords(s.self, s.body.age)}${changed(s.self) ? ` · ${D.farWords(s.self)}` : ''}`
  if (l === 'age') return String(Math.round(s.body.age))
  if (l === 'height') return `${s.body.height.toFixed(2)} מ׳ · ${wordsOf(s).tall}`
  if (l === 'strength') return D.strongWords(s)
  if (l === 'build') return wordsOf(s).build
  return D.characterName(s.character)
}
function control(l: D.Line, s: Sheet): Node[] {
  const f = creator.get().figure
  const done = () => {
    after()
    all()
  }
  const percent = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}`
  const whole = (v: number) => String(Math.round(v))
  const of = (k: 'age' | 'height' | 'weight' | 'muscle', name: string, range: [number, number], said: (v: number) => string, step?: number) =>
    slider(name, f[k], range, said, (v) => set(D.setBody(hand(), { [k]: Math.round(v * 100) / 100 })), done, step)
  if (l === 'age') return [of('age', 'גיל', [7, 80], whole, 1)]
  if (l === 'height') {
    const [lo, , hi] = heights(f.age, frameAt(f, 'bones'))
    return [of('height', 'גובה', [lo, hi], (v) => v.toFixed(2), 0.01)]
  }
  if (l === 'self') return selfControl(s, done)
  if (l !== 'build' && l !== 'strength' && l !== 'character') return tasteControl(l, s, done)
  if (l === 'build') {
    const grown = f.age >= 18
    return [of('weight', 'משקל', [-1, grown ? MOST.weight : 1], percent), of('muscle', 'שרירים', [-1, grown ? MOST.muscle : 1], percent)]
  }
  if (l === 'strength') return [slider('כוח', s.strength, [1, 10], whole, (v) => set({ ...hand(), strength: Math.round(v) }), done, 1)]
  const kinds = [['', 'רגיל'], ...charactersAt(s.body.age).map(([id]) => [id, CHARACTERS[id].he])] as [Character | '', string][]
  return [row(...kinds.map(([id, t]) => chip(t, (s.character ?? '') === id, () => setAll({ ...hand(), character: id || null }))))]
}
/** Who they are; from 18, whether they changed, how far, and all the way. */
function selfControl({ self, body }: Sheet, done: () => void): Node[] {
  const to = (q: Parameters<typeof D.setSelf>[2]) => setAll(D.setSelf(hand(), sheet().self, q))
  const turns = changed(self)
  const kinds = (['woman', 'man'] as const).map((is) => chip(D.selfWords({ born: is, is }, body.age), self.is === is, () => to({ is })))
  if (body.age < GROWN) return [row(...kinds)]
  return [
    row(
      ...kinds,
      chip('טראנס', turns, () => to({ turns: !turns })),
    ),
    ...(!turns
      ? []
      : [
          ...(self.full
            ? []
            : [
                slider(
                  'כמה השתנה',
                  self.turned,
                  [...TURNS.some],
                  (v) => `${Math.round(v * 100)}%`,
                  (v) => set(D.setSelf(hand(), sheet().self, { turned: Math.round(v * 100) / 100 })),
                  () => (wearsWell(false), done()),
                  0.01,
                ),
              ]),
          row(chip('עד הסוף', !!self.full, () => to({ full: !self.full }))),
          said1(self.full ? 'השינוי מלא, ורואים שהושקע בו הרבה.' : 'כל חלק בגוף השתנה במידה אחרת, ומשהו נשאר כמו שהיה.'),
        ]),
  ]
}
/** One of the things of taste, set by hand. */
function tasteControl(l: D.Tasted, { taste }: Sheet, done: () => void): Node[] {
  const to = (v: object) => setAll({ ...hand(), taste: { ...hand().taste, ...v } })
  const share = (k: 'neat' | 'surprise', name: string) =>
    slider(name, taste[k], [0, 1], (v) => `${Math.round(v * 100)}%`, (v) => set({ ...hand(), taste: { ...hand().taste, [k]: Math.round(v * 100) / 100 } }), done) // prettier-ignore
  if (l === 'neat') return [share(l, 'כמה מסודר')]
  if (l === 'surprise') return [share(l, 'כמה מפתיע')]
  if (l === 'colour') return [row(...COLOURS.map((c) => chip(c.label, taste.colour.id === c.id, () => to({ colour: { ...taste.colour, id: c.id } }))))]
  if (l === 'style')
    return [row(chip('בלי', !taste.style, () => to({ style: null })), ...STYLES.map((id) => chip(D.styleName(id), taste.style?.id === id, () => to({ style: { id, often: taste.style?.often ?? 0.9 } }))))] // prettier-ignore
  return [
    row(
      chip('בלי', !taste.mark, () => to({ mark: null })),
      ...(Object.keys(D.MARK_NAMES) as (keyof typeof D.MARK_NAMES)[]).map((id) => chip(D.MARK_NAMES[id], taste.mark === id, () => to({ mark: id }))),
    ),
  ]
}
/** The way back of a line that a hand set. */
const freed = (l: D.Line) => (D.byHand(hand(), l) ? [row(chip('להחזיר לקובייה', false, () => setAll(D.free(hand(), l))))] : [])
/** Their taste, a chip each; the one that is pressed opens under them all. */
function tasteOf(s: Sheet): Node[] {
  const open = D.TASTES.find((l) => l === line)
  const chips = D.TASTES.map((l) => {
    const said = D.tasteWords(l, s) ?? { emoji: l === 'style' ? '👕' : '📍', text: l === 'style' ? 'בלי סגנון קבוע' : 'בלי פריט קבוע' }
    const b = el(
      'button',
      { type: 'button', className: 'tagged', onclick: () => ((line = open === l ? null : l), show()) },
      el('span', { textContent: said.emoji }),
      el('b', { textContent: said.text }),
    )
    if (D.byHand(hand(), l)) b.append(from('hand'))
    b.setAttribute('aria-expanded', String(open === l))
    return b
  })
  return [row(...chips), ...(open ? [el('div', { className: 'under' }, ...control(open, s), ...freed(open))] : [])]
}
/** A line of the sheet: pressed, its control opens under it. */
function lineOf(l: D.Base | 'character', s: Sheet): Node[] {
  const on = line === l
  const [emoji, name] = NAMES[l]
  const mine = D.byHand(hand(), l)
  const b = el(
    'button',
    { type: 'button', className: 'fact', onclick: () => ((line = on ? null : l), show()) },
    el('span', { textContent: emoji }),
    el('b', { textContent: name }),
    el('span', { textContent: valueOf(l, s) }),
    mine || l === 'character' ? from(mine ? 'hand' : 'dice') : el('small', { className: 'from', textContent: D.whyOf(l, s) }),
  )
  b.setAttribute('aria-expanded', String(on))
  if (!on) return [b]
  return [b, el('div', { className: 'under' }, ...control(l, s), ...freed(l))]
}
/** Every tag they may have, to give or to take off. */
function change(s: Sheet): Node[] {
  const has = new Set(s.likes.filter((l) => l.how > 0).map((l) => l.tag))
  return [
    said1('לוחצים כדי להוסיף או להוריד. מה שהורדתם לא יחזור לבד.'),
    row(
      ...D.likable(s.body.age).map((t) => {
        return chip(`${t.emoji} ${t.label}`, has.has(t.id), () => setAll(D.like(hand(), t.id, !has.has(t.id))))
      }),
    ),
    row(
      Object.assign(
        chip('סיימתי', false, () => ((changing = false), show())),
        { className: 'hot' },
      ),
      ...(D.mayOnly(s, hand()) ? [chip('רק מה שבחרתי', false, () => setAll(D.onlyMine(hand())))] : []),
    ),
  ]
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

const VIEWS: Record<D.View, (s: Sheet) => Node[]> = {
  who: (s) => {
    const { habits, hobbies, not } = D.likesOf(s)
    return [
      h('בסיס'),
      ...(changed(s.self) ? [row(chip('טראנס', line === 'self', () => ((line = line === 'self' ? null : 'self'), show())))] : []),
      ...D.BASE.flatMap((l) => lineOf(l, s)),
      h('אופי'),
      ...lineOf('character', s),
      ...tasteOf(s),
      ...(changing
        ? [h(s.body.she ? 'מה היא אוהבת' : 'מה הוא אוהב'), ...change(s)]
        : [
            ...(habits.length ? [h('הרגלים'), row(...habits.map(theirs))] : []),
            ...(hobbies.length ? [h('תחביבים'), row(...hobbies.map(theirs))] : []),
            ...(not.length ? [h(s.body.she ? 'פחות אוהבת' : 'פחות אוהב'), row(...not.map(theirs))] : []),
            row(chip('לשנות מה אוהבים', false, () => ((changing = true), show()))),
          ]),
      ...(D.anyHand(hand()) ? [said1('מה שקבעתם ביד נשאר גם בדמות הבאה.'), row(chip('לשחרר הכול לקובייה', false, () => setAll({})))] : []),
      ...dayView(s),
      h('כל הפעולות, לפי תיוג'),
      row(...D.chips(s).map((c) => tagged({ ...c.tag, label: D.nameOf(c.tag) }, c.count, () => step(D.open(d, c.tag.id))))),
      choices(),
    ]
  },
  list: (s) => {
    const acts = D.listOf(d.tags, s.body.age)
    const [first] = d.tags
    const others = D.chips(s, [first])
    const more = el('div', { className: 'row line' })
    more.append(...others.map((c) => tagged({ ...c.tag, label: D.nameOf(c.tag) }, c.count, () => step(D.narrow(d, c.tag.id)), { on: d.tags.includes(c.tag.id) })))
    return [top(D.tagsName(d.tags), D.many(acts.length)), ...(others.length ? [said1('רק מה שיש בו גם:'), more] : []), actList(acts, press, s)]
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
            h('ארבעה זה לצד זה'),
            row(
              chip('אחד', !four, () => (void quarters(null), show())),
              chip('ארבעה אנשים', four === 'people', () => void quarters('people').then(() => show())),
              ...(things.length ? [chip('ארבעה חפצים', four === 'things', () => void quarters('things').then(() => show()))] : []),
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
      if (!name) b.setAttribute('aria-label', `${D.thingName(r)}, מראה אחר`)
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
      el('div', { className: 'picks' }, ...all.map((r) => round(r, D.thingName(r)))),
      h(`עוד שישה: ${D.thingName(one)}`),
      el('div', { className: 'picks' }, ...D.sixMore(need.fam, more.kind, more.round).map((r) => round(r, ''))),
      row(chip('🎲 עוד שישה', false, () => ((more = { ...more, round: more.round + 1 }), show()))),
      h('לאן זה נכנס'),
      row(
        ...(
          [
            [false, `לכל הפעולות עם ${need.label}`],
            [true, 'רק לפעולה הזאת'],
          ] as const
        ).map(([k, t]) =>
          chip(t, alone === k, () => {
            before()
            alone = k
            refs = D.choose(refs, a, need, ref, k)
            after()
            show()
          }),
        ),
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
