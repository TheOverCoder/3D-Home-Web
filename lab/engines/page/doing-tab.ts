import { creator, lodge, tools } from '../../people/creator/app'
import { HOW } from '../../people/creator/stage'
import { assemble } from '../../people/engine/assemble'
import { MOST, person, type Figure, type Wish } from '../../people/engine/people'
import { CHARACTERS, type Character } from '../../../src/life/temper'
import { oldEnough, tagOf } from '../../../src/life/tags'
import type { Recipe } from '../base/engine'
import { fitAll, type Values } from '../base/rows'
import { settled } from '../base/engine'
import motion, { ACTS, charactersAt, waysFor, waysIn } from '../motion/engine'
import type { Act } from '../motion/act'
import { kindIn, may, type Refs } from '../motion/needs'
import * as D from './doing'
import { Eye, type Near, type One } from './four'
import { Rounds } from './round'
import { bodyOf, give, handed, sheetOf, type Hand, type Sheet } from './seams'
import { $, chip, copy, el, h, keep, kept, row, slider } from './ui'

// The behaviour tab: whose sheet it is, the tags with their numbers, the acts of a tag, one act and the things it needs. The
// rules are ./doing.ts; here is only what is drawn and pressed. The person is the one of all the people's tabs.

const { stage } = creator
const clock = new D.Clock()
let d: D.Doing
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
const sheet = (): Sheet => sheetOf(d.seed, bodyOf(creator.get().figure), d.hand)
const age = () => creator.get().figure.age
/** The person as they are now has a number of their own: another one, another sheet. */
const numberOf = (w: Wish) => w.moves?.seed ?? 1
/** the body as it was thrown, before a hand touched it */
let thrown: Figure
function meet() {
  const me = creator.get()
  const n = numberOf(me)
  if (d && d.seed === n) return
  const was = kept<{ seed: number; hand: unknown; thrown: Figure }>('doing:who')
  const mine = was?.seed === n
  d = { ...(d ?? D.start(n)), seed: n, hand: mine ? D.readHand(was.hand) : {} }
  thrown = { ...me.figure, ...(mine && was.thrown) }
}

// ── what was, for undo ──
type Was = { me: ReturnType<typeof creator.get>; hand: Hand; seed: number; thrown: Figure; refs: Refs }
const now = (): string => JSON.stringify({ me: creator.get(), hand: d.hand, seed: d.seed, thrown, refs } satisfies Was)
const past: string[] = []
let future: string[] = []
let held = ''
/** Something is about to change (once for the whole of a finger's way). */
const before = () => void (held ||= now())
function after() {
  if (held && held !== now()) {
    past.push(held)
    if (past.length > 60) past.shift()
    future = []
  }
  held = ''
  keep('doing:who', { seed: d.seed, hand: d.hand, thrown })
  keep('doing:refs', refs)
  tools()
}
function go(from: string[], to: string[]) {
  const s = from.pop()
  if (!s) return
  to.push(now())
  const w = JSON.parse(s) as Was
  d = { ...d, hand: w.hand, seed: w.seed }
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
const playing = (): Act | undefined => (d.act ? ACTS.get(d.act) : undefined)
/** What they do now; `anew`: from its beginning. Behind a shut door nobody is shown. */
function play(anew: boolean) {
  const a = playing()
  const shut = !!a && D.hidden(a)
  stage.leave()
  stage.move(howOf(creator.get(), shut ? null : d.act), d.seed)
  give(stage, refs)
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
  d = D.settle(d, age())
  if (d.act !== was) quarters(null)
  play(anew || d.act !== was)
  show()
}
function press(a: Act) {
  if (!may(a, age())) return
  if (a.id !== d.act) quarters(null)
  d = { ...d, view: 'act', act: a.id, need: null }
  clock.stopped = stage.still
  play(true)
  show(true)
}
const DAY = () => (Math.random() * 2 ** 31) | 0
function surprise() {
  before()
  quarters(null)
  const { hand } = d
  creator.roll(DAY(), (f) => handed(hand, (thrown = f)))
  d = { ...d, seed: numberOf(creator.get()) }
  if (hand.character !== undefined) ways(hand.character)
  after()
  all()
}
const ways = (c: Character | null) => creator.set({ ...creator.get(), moves: { ...waysFor(d.seed, creator.get().figure, c ?? undefined), ...(!c && { temper: undefined }) } })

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
  const word = (w: Wish) => `${w.figure.frame < 0.5 ? 'בת' : 'בן'} ${Math.round(w.figure.age)}`
  if (what === 'people') {
    wishes.push({ w: me, refs, said: word(me) })
    // (whoever may not do it is not among them)
    for (let k = 1; wishes.length < 4 && k < 400; k++) {
      const w = creator.anyone((d.seed + k * 7919) | 0)
      if (may(a, w.figure.age)) wishes.push({ w, refs, said: word(w) })
    }
  } else for (const { r, said } of D.fourThings(a, refs)) wishes.push({ w: me, refs: r, said })
  const list: One[] = []
  for (const { w, refs, said } of wishes) {
    list.push({ person: await assemble(store, person('four', w)), how: howOf(w, a.id), seed: numberOf(w), refs, said })
    if (n !== asked) return
  }
  eye.put(list)
  clock.again()
  said()
}
/** What each of the four is, in its own corner. */
const said = () => $('fourth').replaceChildren(...(eye?.four ?? []).map((o) => el('span', { textContent: o.said })))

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
  into().replaceChildren(...VIEWS[d.view](s))
  for (const [k, l] of [...into().querySelectorAll('.line')].entries()) l.scrollLeft = old[k] ?? 0
  scrollTo({ top: top || key !== was ? 0 : y })
  was = key
  film()
}
const step = (next: D.Doing) => {
  d = next
  if (d.view === 'who' || d.view === 'list') quarters(null)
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

const NAMES: Record<D.Line, [string, string]> = { age: ['🎂', 'גיל'], height: ['📏', 'גובה'], strength: ['💪', 'חוזקה'], build: ['🧍', 'מבנה'], character: ['🎭', 'אופי'] }
function valueOf(l: D.Line, s: Sheet): string {
  if (l === 'age') return String(Math.round(s.body.age))
  if (l === 'height') return `${s.body.height.toFixed(2)} מ׳${s.tall ? ` · ${s.tall}` : ''}`
  if (l === 'strength') return D.strongWords(s)
  if (l === 'build') return s.build
  return D.characterName(s.character)
}
/** Something of the body, by hand: the person changes with it. */
function body(to: Partial<Figure>, hand: Hand) {
  before()
  d = { ...d, hand }
  creator.set({ ...creator.get(), figure: { ...creator.get().figure, ...to } })
}
function control(l: D.Line, s: Sheet): Node[] {
  const f = creator.get().figure
  const done = () => {
    after()
    all()
  }
  const percent = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}`
  if (l === 'age')
    return [
      slider(
        'גיל',
        f.age,
        [7, 80],
        (v) => String(Math.round(v)),
        (v) => {
          const hand = D.setBody(d.hand, { age: Math.round(v) })
          body(handed(hand, creator.get().figure), hand)
        },
        done,
        1,
      ),
    ]
  if (l === 'height') {
    const [lo, , hi] = s.body.heights
    return [
      slider(
        'גובה',
        f.height,
        [lo, hi],
        (v) => v.toFixed(2),
        (v) => body({ height: v }, D.setBody(d.hand, { height: v })),
        done,
        0.01,
      ),
    ]
  }
  if (l === 'build') {
    const grown = f.age >= 18
    return [
      slider('משקל', f.weight, [-1, grown ? MOST.weight : 1], percent, (v) => body({ weight: v }, D.setBody(d.hand, { weight: v })), done),
      slider('שרירים', f.muscle, [-1, grown ? MOST.muscle : 1], percent, (v) => body({ muscle: v }, D.setBody(d.hand, { muscle: v })), done),
    ]
  }
  if (l === 'strength')
    return [
      slider(
        'חוזקה',
        s.strength,
        [1, 10],
        (v) => String(Math.round(v)),
        (v) => {
          const hand = { ...d.hand, strength: Math.round(v) }
          body(handed(hand, creator.get().figure), hand)
        },
        done,
        1,
      ),
    ]
  return [
    row(
      ...([['', 'רגיל'], ...charactersAt(s.body.age).map(([id]) => [id, CHARACTERS[id].he])] as [Character | '', string][]).map(([id, t]) =>
        chip(t, (s.character ?? '') === id, () => {
          before()
          d = { ...d, hand: { ...d.hand, character: id || null } }
          ways(id || null)
          done()
        }),
      ),
    ),
  ]
}
/** A line of the sheet: pressed, its control opens under it. */
function lineOf(l: D.Line, s: Sheet): Node[] {
  const on = line === l
  const [emoji, name] = NAMES[l]
  const hand = D.byHand(d.hand, l)
  const b = el(
    'button',
    { type: 'button', className: 'fact', onclick: () => ((line = on ? null : l), show()) },
    el('span', { textContent: emoji }),
    el('b', { textContent: name }),
    el('span', { textContent: valueOf(l, s) }),
    from(hand ? 'hand' : D.LINE_FROM[l]),
  )
  b.setAttribute('aria-expanded', String(on))
  if (!on) return [b]
  return [
    b,
    el(
      'div',
      { className: 'under' },
      ...control(l, s),
      ...(hand
        ? [
            row(
              chip('להחזיר לקובייה', false, () => {
                before()
                // (the body as it was thrown, with what a hand still holds)
                const hand = D.free(d.hand, l)
                body({ ...thrown, ...handed(hand, thrown) }, hand)
                if (l === 'character') ways(sheet().character)
                after()
                all()
              }),
            ),
          ]
        : []),
    ),
  ]
}
/** Every tag they may have, to give or to take off. */
function change(s: Sheet): Node[] {
  const has = new Set(s.likes.filter((l) => l.how > 0).map((l) => l.tag))
  return [
    said1('לוחצים כדי להוסיף או להוריד. מה שהורדתם לא יחזור לבד.'),
    row(
      ...D.likable(s.body.age).map((t) => {
        const b = chip(`${t.emoji} ${t.label}`, has.has(t.id), () => {
          before()
          d = { ...d, hand: D.like(d.hand, t.id, !has.has(t.id)) }
          after()
          show()
        })
        return b
      }),
    ),
    row(
      Object.assign(
        chip('סיימתי', false, () => ((changing = false), show())),
        { className: 'hot' },
      ),
    ),
  ]
}
const theirs = (l: D.Like) => tagged(l.tag, l.count, () => step(D.open(d, l.tag.id)), { from: l.from })
const choices = () => {
  const n = Object.keys(refs).length
  const box = el('textarea', { placeholder: '{ … }', value: n ? D.refsText(refs) : '' })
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
/** A thing in its round picture. */
const picture = (r: Recipe) => el('span', { className: 'ring' }, rounds.of(r))

const VIEWS: Record<D.View, (s: Sheet) => Node[]> = {
  who: (s) => {
    const { habits, hobbies, not } = D.likesOf(s)
    return [
      h(s.body.she ? 'מי היא' : 'מי הוא'),
      ...(['age', 'height', 'strength', 'build', 'character'] as D.Line[]).flatMap((l) => lineOf(l, s)),
      ...(changing
        ? [h(s.body.she ? 'מה היא אוהבת' : 'מה הוא אוהב'), ...change(s)]
        : [
            ...(habits.length ? [h('הרגלים'), row(...habits.map(theirs))] : []),
            ...(hobbies.length ? [h('תחביבים'), row(...hobbies.map(theirs))] : []),
            ...(not.length ? [h(s.body.she ? 'פחות אוהבת' : 'פחות אוהב'), row(...not.map(theirs))] : []),
            row(chip('לשנות מה אוהבים', false, () => ((changing = true), show()))),
          ]),
      ...(D.anyHand(d.hand)
        ? [
            said1('מה שקבעתם ביד נשאר גם בדמות הבאה.'),
            row(
              chip('לשחרר הכול לקובייה', false, () => {
                before()
                body(thrown, {})
                ways(sheet().character)
                after()
                all()
              }),
            ),
          ]
        : []),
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
    const list = el('div', { className: 'acts' })
    for (const a of acts) {
      const can = D.chance(s, a)
      const need = D.thingsOf(a, refs)[0]
      const b = el(
        'button',
        { type: 'button', onclick: () => press(a) },
        el('span', { className: 'go', innerHTML: icon('play') }),
        el('b', { textContent: a.label }),
        el('span', { textContent: can.can ? '' : can.why }),
        ...(need ? [picture(need.ref)] : []),
      )
      if (!can.can) b.className = 'cannot'
      list.append(b)
    }
    return [top(D.tagsName(d.tags), D.many(acts.length)), ...(others.length ? [said1('רק מה שיש בו גם:'), more] : []), list]
  },
  act: (s) => {
    const a = playing()!
    const c = D.chance(s, a)
    const things = D.thingsOf(a, refs)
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
              chip('אחד', !four, () => (quarters(null), show())),
              chip('ארבעה אנשים', four === 'people', () => void quarters('people').then(() => show())),
              ...(things.length ? [chip('ארבעה חפצים', four === 'things', () => void quarters('things').then(() => show()))] : []),
            ),
          ]),
      choices(),
    ]
  },
  swap: () => {
    const a = playing()!
    const { need, ref } = D.thingsOf(a, refs).find((q) => q.need.key === d.need)!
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
        give(stage, refs)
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
export function doingTab() {
  $('e-people').classList.add('doing')
  if (!ready) {
    ready = true
    eye = new Eye(stage)
    rounds = new Rounds(stage)
    refs = D.readRefs(D.refsText(kept<Refs>('doing:refs') ?? {})) ?? {}
  }
  meet()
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
  play(true)
}
export function leaveDoing() {
  void quarters(null)
  stage.clock = null
  stage.drawn = null
  stage.move(howOf(creator.get(), null), d.seed)
  stage.carry(creator.get().hold ?? null)
  if (eye.near !== 'all') eye.go('all')
  $('stage').classList.remove('shut')
  $('film').hidden = $('near').hidden = true
  $('dice').hidden = false
  $('dice').lastChild!.textContent = 'הפתיעו אותי'
  $('e-people').classList.remove('doing')
}
