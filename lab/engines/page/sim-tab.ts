import * as THREE from 'three'
import { creator, lodge } from '../../people/creator/app'
import { stitching, type Person } from '../../people/engine/assemble'
import { Cutter } from '../../people/engine/cut'
import { person, type Wish } from '../../people/engine/people'
import type { Bone } from '../../people/bones'
import { DAY } from '../../../src/life/rows'
import { TAGS, type Tag } from '../../../src/life/tags'
import { BODY, KINDS } from '../checks/acts/check'
import { cardsIn, type Lived } from '../checks/lived'
import type { Show, Step, Values } from '../checks/shape'
import { ACTS, loadClips } from '../motion/engine'
import type { Act } from '../motion/act'
import { kilosOf } from '../motion/load'
import type { Mover } from '../motion/mover'
import { Falls } from '../sim/falls'
import * as S from '../sim/acts'
import * as W from '../sim/world'
import { Clock, hidden, refsFor } from './doing'
import { player } from './film'
import { boardOf } from './board'
import { act, choice, head, many, range, toggle, type Item } from './field'
import { resets } from './reset'
import { settingField } from './setting'
import { $, chip, copy, el, h, keep, kept, row } from './ui'

// The tab "סימולטור": acts, on whom, how, and a press. Each is judged on the very body that then does it on the stage, stopped
// at its bad moment with a ring round the place, and at the end there is a report with a picture of each. Its second half asks
// the living world: do they do it by themselves, when, and if not, why. The rules are ../sim; here is what is seen.

const { stage } = creator
const BUILD = document.documentElement.dataset.build
const breath = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()))
const say = (text: string, className = 'note') => el('p', { className, textContent: text })
/** so long the show stands still at a bad moment (seconds) */
const HOLD = 1.1
/** back from here on is to the beginning of the same one (seconds) */
const SOON = 1.5
/** a picture's height in the report, in points */
const HIGH = 360

type Done = { judged?: S.Judged; pic?: string; /** why nobody was seen */ gone?: string }
type Report = { s: S.Setup; me?: Wish; tasks: S.Task[]; done: Done[]; at: number; cut: boolean }
/** what is kept of it for the next time: the people are made again from their numbers */
type Kept = { s: S.Setup; me?: Wish; judged: (S.Judged | null)[]; at: number; cut: boolean; build?: string }
type View = 'set' | 'run' | 'report' | 'one' | 'live' | 'days'

let view: View = 'set'
let mode: 'acts' | 'world' = 'acts'
let s: S.Setup = S.USUAL
let v: Values = W.worldOf(null)
let report: Report | null = null
let days: { v: Values; q: Lived; asked: string[]; strips: W.Strip[] } | null = null
let none = ''
/** which of the report is open */
let one = 0
let here = false
let ready = false
/** `skip`: pass over this one; `back`: and go back, to its beginning or to the one before */
type Run = { n: number; stop: boolean; skip: boolean; back?: boolean; step?: Step }
let run: Run | null = null
let cutter: Cutter | null = null
let visit: (to: Show) => void = () => {}
const clock = new Clock()

const store = () => (keep('sim:set', s), keep('sim:world', v), keep('sim:mode', mode))
/** The simulator opened by another tab, on this act. */
export function simulate(a: Act) {
  s = S.setupOf({ ...kept<object>('sim:set'), acts: [a.id] })
  mode = 'acts'
  view = 'set'
  store()
}

// ── the stage: who stands there, what they do, and the mark on them ──
/** who is on the stage now (a report's task may ask for them again) */
let stands = ''
async function made(who: S.Sim): Promise<Person> {
  cutter ??= new Cutter(await creator.ready(), 'cut.js')
  const r = await cutter.make(person(who.name, who.w))
  const g = stitching(r.cut, r.recipe)
  for (;;) {
    const from = performance.now()
    while (performance.now() - from < 8) {
      const q = g.next()
      if (q.done) return q.value
    }
    await breath()
  }
}
const letGo = (p: Person) => {
  p.mesh.geometry.dispose()
  p.mesh.skeleton.dispose()
}
/** They come onto the stage; false: they did not, and it is said why. */
async function stand(who: S.Sim, go: () => boolean, coming?: Promise<Person>): Promise<string> {
  if (stands === who.id && stage.person) return ''
  try {
    if (who.id === 'me') {
      await creator.wait()
      if (!stage.person) return creator.why() || 'הדמות לא נטענה'
    } else {
      const p = await (coming ?? made(who))
      if (!go()) return (letGo(p), 'נעצר')
      stage.put(p, who.w.figure.age)
    }
    stands = who.id
    stage.frame(false)
    return ''
  } catch (x) {
    console.error(x)
    return x instanceof Error ? x.message : String(x)
  }
}
/** What they do, from its beginning or on to a moment, just as it was judged: the same body, ways, things and seat. */
function play(t: S.Task, to = 0) {
  const shut = hidden(t.act)
  stage.leave()
  const { does, give, falls } = t.with
  const { age } = t.who.w.figure
  // (without the others: each of these would begin them again)
  stage.given = {}
  stage.move(S.howFor(t.who.w, shut ? null : does, t.over), t.who.seed)
  stage.carry(give.own ?? null)
  // (a thing of their own is not one of the act's: nothing chosen for the act goes before it)
  stage.swap(give.own ? {} : refsFor(does, give.refs ?? {}), age, {
    bare: give.bare,
    heft: give.heft,
    long: give.long,
    ...(falls && { among: (p: Person, mover: Mover) => new Falls(p, mover, kilosOf(t.who.w.figure), falls, p.mesh).show() }),
  })
  $('stage').classList.toggle('shut', shut)
  again(to)
}
function again(to = 0) {
  clock.again()
  clock.at = to
  stage.again(to, 0)
}
const wrongOf = (j?: S.Judged) => j?.measures.filter((m) => !m.ok).sort((a, b) => a.t - b.t) ?? []
/** where on the body to look, now */
let marks: readonly string[] = []
const at = new THREE.Vector3()
function spots(): { x: number; y: number; r: number }[] {
  const p = stage.person
  if (!p) return []
  const { cam, canvas } = stage
  return marks.flatMap((b) => {
    const bone = p.bones[b as Bone]
    if (!bone) return []
    bone.getWorldPosition(at)
    const r = ((0.1 * p.info.tall) / at.distanceTo(cam.position)) * (canvas.clientHeight / 2 / Math.tan((cam.fov * Math.PI) / 360))
    at.project(cam)
    return [{ x: ((at.x + 1) / 2) * canvas.clientWidth, y: ((1 - at.y) / 2) * canvas.clientHeight, r: Math.max(14, r) }]
  })
}
const rings = el('div', { id: 'rings' })
rings.setAttribute('aria-hidden', 'true')
let due: ((url: string | undefined) => void) | null = null
/** After each pose: the picture, a photograph when one waits, and the rings. */
function drawn() {
  stage.r.render(stage.scene, stage.cam)
  const l = marks.length ? spots() : []
  if (due) {
    due(photo(l))
    due = null
  }
  while (rings.children.length < l.length) rings.append(el('i'))
  for (const [k, e] of [...rings.children].entries()) {
    const q = l[k]
    ;(e as HTMLElement).hidden = !q
    if (q) (e as HTMLElement).style.cssText = `width:${q.r * 2}px;height:${q.r * 2}px;transform:translate(${q.x - q.r}px,${q.y - q.r}px)`
  }
  bar()
  return true
}
/** What is on the stage this moment, small, with its rings. */
function photo(l: readonly { x: number; y: number; r: number }[]): string | undefined {
  const { canvas } = stage
  // (without what lies under the caption: nobody stands there)
  const top = stage.under
  const high = canvas.clientHeight - top
  const k = HIGH / high
  const wide = Math.min(canvas.clientWidth, high * 0.75)
  const c = el('canvas', { width: Math.round(wide * k), height: HIGH })
  const g = c.getContext('2d')
  if (!g || !canvas.clientHeight) return undefined
  const left = (canvas.clientWidth - wide) / 2
  g.fillStyle = '#a9d0c4'
  g.fillRect(0, 0, c.width, c.height)
  const d = canvas.width / canvas.clientWidth
  g.drawImage(canvas, left * d, top * d, wide * d, high * d, 0, 0, c.width, c.height)
  g.strokeStyle = '#c94d27'
  g.lineWidth = 4
  for (const q of l) {
    g.beginPath()
    g.arc((q.x - left) * k, (q.y - top) * k, q.r * k, 0, 7)
    g.stroke()
  }
  return c.toDataURL('image/webp', 0.8)
}
const snap = () => new Promise<string | undefined>((ok) => (due = ok))

// ── the bar over the picture: what is shown, and its time with the bad moments on it ──
const over = el('div', { id: 'simbar', hidden: true })
let shown = false
function caption(t: S.Task, says: string) {
  shown = true
  over.replaceChildren(
    el('b', { textContent: S.nameOf(t) }),
    el('small', { textContent: [t.who.name, says].filter(Boolean).join(' · ') }),
    ...(t.with.says ? [el('small', { className: 'with', textContent: t.with.says })] : []),
  )
  over.hidden = false
  room()
}
/** Whoever is seen stands between the caption and the player, never behind them. */
function room() {
  const high = over.hidden || !here ? 0 : over.offsetTop + over.offsetHeight + 4
  const low = $('film').hidden || !here ? 0 : $('film').offsetHeight + 16
  if (stage.under === high && stage.below === low) return
  stage.under = high
  stage.below = low
  stage.frame(false)
}
/** What fell on them falls again once all of it was seen. */
function bar() {
  const t = view === 'one' ? report?.tasks[one] : undefined
  if (t?.with.falls && !clock.stopped && clock.at > S.longOf(t)) again()
}
/** The player: in a run it goes from one to the next, in a report from one that was judged to another. */
const film = () => {
  const k = view === 'run' ? (run?.n ?? -1) : view === 'one' ? one : -1
  const t = report?.tasks[k]
  const on = !!t && !hidden(t.act) && (view === 'one' || (s.watch && !!stage.person))
  $('film').hidden = !on
  if (on) {
    const near = (by: 1 | -1) => {
      for (let q = k + by; q >= 0 && q < report!.tasks.length; q += by) if (report!.done[q].judged) return () => void openOne(q)
      return null
    }
    $('film').replaceChildren(
      ...player({
        clock,
        long: S.longOf(t),
        to: (at) => stage.again(at, 0),
        after: film,
        marks: wrongOf(report!.done[k].judged).map((m) => m.t),
        prev: view === 'one' ? near(-1) : () => run && (run.skip = run.back = true),
        next: view === 'one' ? near(1) : () => run && (run.skip = true),
      }),
    )
  }
  room()
}

// ── the run ──
/** Until this moment of theirs has come, or somebody passes over it. */
async function until(t: number, go: () => boolean) {
  while (go() && !run?.skip && clock.at < t) await breath()
}
async function start() {
  if (run || !s.acts.length) return
  const mine: Run = (run = { n: 0, stop: false, skip: false })
  const go = () => here && run === mine && !mine.stop
  clock.stopped = false
  clock.rate = 1
  view = 'run'
  show(true)
  await Promise.all([creator.ready(), loadClips('library.bin').catch(() => {})])
  await creator.wait()
  const set = s
  const people = S.peopleIn(set, cardsIn(creator.cards()), creator.get)
  const tasks = S.tasksOf(set, people)
  const now: Report = (report = { s: set, ...(set.who === 'me' && { me: structuredClone(creator.get()) }), tasks, done: tasks.map(() => ({})), at: Date.now(), cut: false })
  // (whoever comes next is cut while this one is seen)
  const coming: { next?: { id: string; p: Promise<Person> } } = {}
  const ahead = (k: number) => {
    const who = set.watch ? people[k] : undefined
    if (!who || who.id === 'me' || coming.next?.id === who.id) return
    const p = made(who)
    p.catch(() => {})
    coming.next = { id: who.id, p }
  }
  ahead(0)
  let came = ''
  let gone = ''
  for (let k = 0; k < tasks.length; k++) {
    if (!go()) break
    const t = tasks[k]
    mine.n = k
    if (t.not) continue
    goes()
    await breath()
    const d = now.done[k]
    d.judged ??= S.judge(t)
    if (set.watch) {
      if (came !== t.who.id) {
        came = t.who.id
        gone = await stand(t.who, go, coming.next?.id === came ? coming.next.p : undefined)
        if (coming.next?.id === came) coming.next = undefined
        ahead(people.indexOf(t.who) + 1)
      }
      if (!go()) break
      if (gone) d.gone = gone
      else await perform(t, d, `${k + 1} מתוך ${tasks.length}`, go)
      // (as in any player: back is to its own beginning, and from there to the one before)
      if (mine.back) {
        mine.back = false
        let to = clock.at > SOON ? k : k - 1
        while (to > 0 && tasks[to].not) to--
        k = Math.max(0, to) - 1
      }
    }
    goes()
    await breath()
  }
  void coming.next?.p.then(letGo, () => {})
  now.cut = !go()
  run = null
  marks = []
  if (now.done.some((d) => d.judged)) {
    keep('sim:last', { s: now.s, me: now.me, judged: now.done.map((d) => d.judged ?? null), at: now.at, cut: now.cut, ...(BUILD && { build: BUILD }) } satisfies Kept)
    view = 'report'
  } else view = 'set'
  if (here) show(true)
}
/** One of them does it, whole; at the first bad moment it stands still, with the place ringed and photographed. */
async function perform(t: S.Task, d: Done, says: string, go: () => boolean) {
  const mine = run!
  mine.skip = false
  caption(t, says)
  play(t)
  film()
  if (hidden(t.act)) return
  const [bad] = wrongOf(d.judged)
  const long = S.longOf(t)
  // (what went well is photographed where its hand meets something, or in its middle)
  await until(bad ? Math.min(bad.t, long) : t.with.falls ? 1 : (t.act.meets?.[0]?.u ?? 0.45) * (t.with.give.long ?? t.with.does.long), go)
  if (!go()) return
  if (mine.skip) {
    // (passed over: still, its picture is taken at that moment)
    if (bad) play(t, bad.t)
  }
  marks = bad?.bones ?? []
  // (whoever paused it goes on when they say so, and not when the show does)
  const paused = clock.stopped
  if (bad) clock.stopped = true
  if (!d.pic || !mine.back) d.pic = await snap()
  if (bad && !mine.skip && !paused) {
    film()
    const from = performance.now()
    while (go() && !mine.skip && clock.stopped && performance.now() - from < HOLD * 1000) await breath()
  }
  if (bad && !paused) clock.stopped = false
  film()
  await until(Math.min(long, clock.at + 0.05), go)
  marks = []
  await until(long, go)
}
/** What a report shows of one of its own, on the stage: to its worst moment, and there it stops. */
let turn = 0
async function openOne(k: number, m?: S.Measure) {
  one = k
  view = 'one'
  marks = []
  const mine = ++turn
  const go = () => here && mine === turn && view === 'one'
  show(true)
  const t = report!.tasks[k]
  const j = report!.done[k].judged
  caption(t, '')
  $('sewing').hidden = stands === t.who.id
  $('sewing').textContent = 'מביא את הדמות…'
  const gone = await stand(t.who, go)
  $('sewing').hidden = true
  $('sewing').textContent = 'תופר…'
  if (!go()) return
  if (gone) return void (over.querySelector('small')!.textContent = `הדמות לא נטענה: ${gone}`)
  const bad = m ?? wrongOf(j)[0]
  clock.rate = 1
  clock.stopped = !!bad
  play(t, bad?.t ?? 0)
  marks = bad?.bones ?? []
  film()
}

// ── the living world ──
async function liveOn() {
  if (run) return
  const mine = (run = { n: 0, stop: false, skip: false, step: { done: 0, says: 'מתחיל' } as Step })
  const go = () => here && run === mine && !mine.stop
  view = 'live'
  none = ''
  show(true)
  await creator.ready()
  const g = W.lived(v, cardsIn(creator.cards()))
  let q: Lived | null = null
  try {
    for (let end = false; !end && go();) {
      const from = performance.now()
      while (performance.now() - from < 30) {
        const r = g.next()
        if (r.done) {
          q = r.value
          end = true
          break
        }
        mine.step = r.value
      }
      goes()
      await breath()
    }
    if (go() && !q) none = 'אף אחד לא יכול לגור במקום הזה, גם לא בבאים אחריו. נסו מספר אחר.'
  } catch (x) {
    console.error(x)
    none = `הריצה נפלה: ${x instanceof Error ? x.message : String(x)}`
  }
  run = null
  if (q) {
    const asked = [...s.acts]
    days = { v, q, asked, strips: W.stripsOf(q, asked) }
  }
  view = q ? 'days' : 'set'
  if (here) show(true)
}

// ── what is under the stage ──
const into = () => $('panel')
let was = ''
/** the days of the living world have no picture over them */
const flat = () => $('e-people').classList.toggle('flat', view === 'live' || view === 'days' || (view === 'set' && mode === 'world'))
function show(top = false) {
  const y = scrollY
  flat()
  const lines = view === was ? [...into().querySelectorAll('.line')].map((l) => l.scrollLeft) : []
  into().replaceChildren(...VIEWS[view]())
  for (const [k, l] of [...into().querySelectorAll('.line')].entries()) l.scrollLeft = lines[k] ?? 0
  scrollTo({ top: top || view !== was ? 0 : y })
  was = view
  over.hidden = !shown || (view !== 'run' && view !== 'one')
  $('dice').hidden = $('zoom').hidden = true
  if (view !== 'one') marks = []
  film()
  goes()
}
const step = (to: View) => {
  view = to
  turn++
  show(true)
}
const set = (to: Partial<S.Setup>) => {
  s = S.setupOf({ ...s, ...to })
  store()
  show()
}
/** these of the setup, as they usually are */
const back = (what: string, keys: (keyof S.Setup)[]) =>
  resets(what, () => set(Object.fromEntries(keys.map((k) => [k, S.USUAL[k]]))), keys.every((k) => JSON.stringify(s[k]) === JSON.stringify(S.USUAL[k]))) // prettier-ignore
const plural = (n: number, a: string, b: string) => (n === 1 ? a : `${n} ${b}`)

const random = () => {
  const [all, l] = [[...ACTS.keys()], new Set<string>()]
  while (l.size < 5) l.add(all[Math.floor(Math.random() * all.length)])
  set({ acts: [...l] })
}
/** The acts to choose from, by their tags. */
function picker(): Item[] {
  const all = [...ACTS.values()]
  const kinds = (TAGS as readonly Tag[])
    .map((t) => ({ id: t.id, label: `${t.emoji} ${t.id === 'all' ? 'כולם' : t.label}`, ids: new Set(all.filter((a) => a.tags?.includes(t.id as never)).map((a) => a.id)) }))
    .filter((k) => k.ids.size)
  return [
    many(
      'פעולות',
      s.acts,
      all.map((a) => ({ id: a.id, label: a.label })),
      (acts) => set({ acts }),
      { most: S.MOST.acts, kinds },
    ),
    act('חמש אקראיות', random),
    back('הפעולות שנבחרו', ['acts']),
    // (what was chosen, each to be taken off by a press)
    ...(s.acts.length ? [row(...s.acts.map((id) => off(ACTS.get(id)!)))] : []),
  ]
}
const off = (a: Act) =>
  Object.assign(
    chip(`${a.label} ✕`, true, () => set({ acts: s.acts.filter((q) => q !== a.id) })),
    { ariaLabel: `להוריד: ${a.label}` },
  )
const MODES = [
  ['acts', 'פעולות'],
  ['world', 'עולם חי'],
] as const
export const simBoard = () =>
  boardOf({
    tab: 'sim',
    parts: () => MODES,
    part: {
      get: () => mode,
      set: (p) => {
        mode = p as typeof mode
        store()
        if (here) flat()
      },
    },
    items: (p) => (p === 'world' ? setWorld() : setActs()),
  })
const sets = (): Node[] => {
  const b = simBoard()
  b.show()
  return [b.root]
}
const VIEWS: Record<View, () => Node[]> = {
  set: () => sets(),
  run: () => [el('div', { id: 'goes' }), el('div', { id: 'grid' })],
  report: () => (report ? told(report) : sets()),
  one: () => oneOf(report!, one),
  live: () => [h('חיים שם את הימים'), say('כל אחד בוחר לבד מה לעשות, רבע שעה אחרי רבע שעה.'), el('div', { id: 'goes' })],
  days: () => (days ? daysOf(days) : sets()),
}
function setActs(): Item[] {
  const people = s.who === 'bodies' ? 4 : s.who === 'me' ? 1 : s.people
  const ways = s.acts.reduce((n, id) => n + S.waysOf(ACTS.get(id)!, s).length, 0)
  const n = ways * people
  return [
    say('בוחרים פעולות ומי עושה אותן. כל אחת נמדדת על הגוף של מי שעושה אותה, ורואים אותה כאן למעלה. בסוף יוצא דוח.'),
    // (one press and there is something to see, with nothing chosen too)
    act(n ? `להריץ: ${plural(n, 'הדגמה אחת', 'הדגמות')}` : 'להריץ חמש אקראיות', () => (s.acts.length || random(), void start()), { id: 'run', main: true, off: !n && !!s.acts.length }),
    ...(report ? [act(`הדוח האחרון · ${when(report.at)}`, () => step('report'), { id: 'last' })] : []),
    head('מה עושים'),
    ...picker(),
    head('מי עושה'),
    choice('מי', s.who, S.PEOPLE, (who) => set({ who: who as S.Setup['who'] })),
    ...(s.who === 'random'
      ? [
          range('כמה אנשים', s.people, [1, S.MOST.people], String, (n, live) => live || set({ people: n }), { step: 1, usual: S.USUAL.people }),
          range('מאדם מספר', s.from, [1, 9_999_999], String, (from) => set({ from }), { step: 1 }),
          act('אנשים אחרים', () => set({ from: 1 + Math.floor(Math.random() * 1e6) })),
        ]
      : [say(s.who === 'bodies' ? `${Object.values(BODY).join(', ')}: מה שעובד על ארבעתם עובד כמעט על כולם.` : 'מי שמופיע בלשונית „דמויות”, כמו שהוא עכשיו.')]),
    back('מי עושה', ['who', 'people', 'from']),
    head('איך'),
    choice('חפצים', s.things ? 'with' : 'bare', [['with', 'עם חפץ'], ['bare', 'בלי חפץ']], (id) => set({ things: id === 'with' }), { prefers: 'buttons' }), // prettier-ignore
    say(s.things ? 'כל אחד מקבל חפץ אחר שמתאים לפעולה. מה שכבד מדי לא עולה, ומי שאין לו מה להחזיק משהו נופל עליו.' : 'רק תנועת הגוף, בידיים ריקות.'),
    ...(s.things ? [act('חפצים אחרים', () => set({ luck: 1 + Math.floor(Math.random() * 1e6) }))] : []),
    toggle('גם בישיבה', s.chair, (chair) => set({ chair })),
    toggle('גם בהליכה', s.walk, (walk) => set({ walk })),
    toggle('להראות כל הדגמה', s.watch, (watch) => set({ watch })),
    ...(s.watch ? [] : [say('רק תוצאות, מהר.')]),
    back('איך עושים', ['things', 'luck', 'chair', 'walk', 'watch']),
  ]
}
function setWorld(): Item[] {
  const put = (id: string) => (to: number | string) => {
    v = W.worldOf({ ...v, [id]: to })
    store()
    show()
  }
  return [
    say('לא אומרים להם מה לעשות. בוחרים מקום וימים, הם חיים אותם לבד, ורואים מתי ואיפה כל פעולה קרתה. אם לא קרתה, כתוב למה.'),
    act('להריץ', () => void liveOn(), { id: 'run', main: true }),
    ...(none ? [say(none, 'verdict')] : []),
    ...(days ? [act('התוצאה האחרונה', () => step('days'), { id: 'last' })] : []),
    head('איפה ומתי'),
    ...W.SETTINGS.map((q) => settingField({ ...q, label: q.id === 'from' ? 'מקום מספר' : q.id === 'days' ? 'כמה ימים' : q.label }, v[q.id], put(q.id))),
    resets('איפה ומתי', () => ((v = W.worldOf(null)), store(), show()), JSON.stringify(v) === JSON.stringify(W.worldOf(null))),
    head('אילו פעולות מחפשים'),
    say('אפשר גם בלי: אז רואים רק את היום של כל אחד.'),
    ...picker(),
  ]
}

// ── while it runs ──
function goes() {
  const box = into().querySelector('#goes')
  if (!box || !run) return
  const now = view === 'run' ? report : null
  const total = now?.tasks.length ?? 0
  const share = view === 'run' ? (total ? run.n / total : 0) : (run.step?.done ?? 0)
  if (!box.firstChild)
    box.append(
      el('div', { className: 'goes', role: 'progressbar' }, el('i')),
      el('p', { className: 'note' }),
      row(chip(view === 'run' ? 'לסיים כאן ולראות דוח' : 'לעצור', false, () => run && (run.stop = true))),
    )
  box.querySelector('i')!.style.width = `${Math.round(share * 100)}%`
  const bad = now?.done.filter((d) => d.judged && !d.judged.ok).length ?? 0
  box.querySelector('p')!.textContent =
    view === 'run' ? (total ? `${run.n + 1} מתוך ${total}${bad ? ` · נמצאו בעיות ב־${bad}` : ''}` : 'מכין את האנשים…') : `${Math.round(share * 100)}% · ${run.step?.says ?? ''}`
  const grid = into().querySelector('#grid')
  if (grid && now) grid.replaceChildren(table(now, false))
}
/** Acts by people: what went well and what did not. */
function table(r: Report, open: boolean): Node {
  const people = [...new Set(r.tasks.map((t) => t.who))]
  const rows = [...new Set(r.tasks.map((t) => S.nameOf(t)))]
  const cell = (name: string, who: S.Sim) => {
    const k = r.tasks.findIndex((t) => t.who === who && S.nameOf(t) === name)
    const [t, d] = [r.tasks[k], r.done[k]]
    const [sign, word] = !t || t.not ? ['–', t?.not ?? ''] : !d.judged ? ['·', 'עוד לא'] : d.judged.ok ? ['✓', 'תקין'] : ['✗', 'יש בעיה']
    const b = el('button', { type: 'button', className: { '✓': 'yes', '✗': 'no' }[sign] ?? '', textContent: sign, disabled: !open || !d?.judged, onclick: () => void openOne(k) })
    b.setAttribute('aria-label', `${name}, ${who.name}: ${word}`)
    return el('td', {}, b)
  }
  return el(
    'div',
    { className: 'wide-table' },
    el(
      'table',
      { className: 'sheet cells' },
      el('tr', {}, el('th'), ...people.map((p) => el('th', { textContent: p.name }))),
      ...rows.map((name) => el('tr', {}, el('td', { textContent: name }), ...people.map((p) => cell(name, p)))),
    ),
  )
}
const when = (t: number) => new Date(t).toLocaleString('he', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })

// ── the report ──
const numbers = (m: S.Measure) => `${m.v} ${m.unit}, מותר עד ${m.limit}`
function told(r: Report): Node[] {
  const did = r.done.filter((d) => d.judged)
  const bad = r.done.flatMap((d, k) => (d.judged && !d.judged.ok ? [k] : []))
  const lost = r.done.filter((d) => d.gone)
  const note = say('')
  const box = el('textarea', {
    readOnly: true,
    rows: 5,
    value: S.textOf(
      r.s,
      r.tasks.map((task, k) => ({ task, judged: r.done[k].judged })),
      BUILD,
    ),
  })
  box.setAttribute('aria-label', 'הדוח כטקסט')
  return [
    say(bad.length ? `יש בעיה ב־${bad.length} מתוך ${did.length}` : `הכול תקין: ${plural(did.length, 'הדגמה אחת', 'הדגמות')}`, bad.length ? 'verdict' : 'verdict fine'),
    say(`${when(r.at)}.${r.cut ? ' נעצר באמצע, וזה מה שנבדק עד אז.' : ''} לחיצה על סימן מראה את ההדגמה עם כל המספרים שלה.`),
    ...(lost.length ? [say(`${plural(lost.length, 'הדגמה אחת נמדדה', 'הדגמות נמדדו')} בלי שרואים אותן, כי הדמות לא נטענה: ${lost[0].gone}`)] : []),
    row(
      chip('להריץ שוב', false, () => ((s = r.s), store(), void start())),
      chip('לשנות', false, () => step('set')),
    ),
    table(r, true),
    ...(bad.length ? [h('מה נמצא')] : []),
    ...bad.map((k) => found(r, k)),
    ...(did.length > bad.length && r.done.some((d) => d.pic && d.judged?.ok) ? [h('מה שעבר')] : []),
    el(
      'div',
      { className: 'shots' },
      ...r.done.flatMap((d, k) =>
        d.pic && d.judged?.ok
          ? [
              el(
                'button',
                { type: 'button', onclick: () => void openOne(k) },
                el('img', { alt: '', src: d.pic }),
                el('b', { textContent: S.nameOf(r.tasks[k]) }),
                el('small', { textContent: `✓ ${r.tasks[k].who.name}` }),
              ),
            ]
          : [],
      ),
    ),
    h('להעביר הלאה'),
    row(chip('העתקת הדוח', false, () => copy(box, note))),
    note,
    box,
  ]
}
function found(r: Report, k: number): Node {
  const [t, d] = [r.tasks[k], r.done[k]]
  const wrong = wrongOf(d.judged)
  const kinds = [...new Set(d.judged!.wrong.map((f) => f.kind))]
  return el(
    'div',
    { className: 'shot' },
    ...(d.pic ? [el('img', { alt: '', src: d.pic })] : []),
    el(
      'div',
      {},
      el('b', { textContent: S.nameOf(t) }),
      el('small', { textContent: t.who.name }),
      ...kinds.map((kind) => {
        const m = wrong.find((q) => q.kind === kind)
        return el('p', { textContent: `✗ ${KINDS[kind].label}${m ? `: ${numbers(m)}` : ''}` })
      }),
      chip('להראות לי', false, () => void openOne(k)),
    ),
  )
}
/** One of it: who, and every number that was measured beside how much there may be. */
function oneOf(r: Report, k: number): Node[] {
  const [t, d] = [r.tasks[k], r.done[k]]
  const l = d.judged?.measures ?? []
  const shutDoor = hidden(t.act)
  const next = r.tasks.findIndex((_, q) => q > k && r.done[q].judged)
  return [
    row(
      chip('‹ הדוח', false, () => step('report')),
      ...(next > 0 ? [chip('הבאה ›', false, () => void openOne(next))] : []),
    ),
    say(d.judged?.ok ? 'תקין' : 'יש בעיה', d.judged?.ok ? 'verdict fine' : 'verdict'),
    ...(d.judged?.wrong.length ? [say([...new Set(d.judged.wrong.map((f) => KINDS[f.kind].says))].join('. '))] : []),
    ...(shutDoor ? [say('מאחורי דלת סגורה: נמדד, ולא מראים.')] : []),
    h('מה נמדד'),
    say('הפס הוא כמה יש מתוך כמה שמותר. לחיצה עוצרת ברגע הכי גרוע.'),
    ...l.map((m) => {
      const full = Math.min(1, m.v / (m.limit || 0.1))
      const fill = el('i')
      fill.style.width = `${Math.round(full * 100)}%`
      const b = el(
        'button',
        { type: 'button', className: m.ok ? 'gauge' : 'gauge bad', onclick: () => void openOne(k, m) },
        el('b', { textContent: `${m.ok ? '✓' : '✗'} ${m.label}` }),
        el('small', { textContent: numbers(m) }),
        el('span', {}, fill),
      )
      return b
    }),
    ...(d.judged?.wrong.length ? [h('במילים של המנוע'), ...d.judged.wrong.map((f) => Object.assign(say(f.raw), { dir: 'ltr' }))] : []),
  ]
}

// ── the days that were lived ──
const KIND = [
  ['hit', 'מה שחיפשתי'],
  ['do', 'עושים משהו אחר'],
  ['walk', 'הולכים'],
  ['in', 'בפנים'],
  ['sleep', 'ישנים'],
] as const
function daysOf({ v: by, q, asked, strips }: NonNullable<typeof days>): Node[] {
  const hits = W.hitsOf(strips)
  const came = asked.filter((a) => hits.some((x) => x.act === a))
  const said = el('div', { className: 'said', role: 'status' }, say('לחיצה על קטע ביום אומרת מה קרה שם.'))
  const open = (t: number, who: string) => chip('להראות לי בעולם החי', false, () => visit(W.openAt(by, q, t + 1, who)))
  const tell = (x: W.Strip, b: W.Block) =>
    said.replaceChildren(
      say(`${x.name}, יום ${x.day + 1}, ${W.clock(b.from)}–${W.clock(b.to)}`, 'verdict'),
      say([b.kind === 'sleep' ? 'ישנים' : b.why, b.where].filter(Boolean).join(' · ')),
      row(open(b.t, x.who)),
    )
  const strip = (x: W.Strip) => {
    // (a block may be two points wide: a finger goes along the whole day, and the one under it is told)
    const lane = el('div', { className: 'lane' })
    const mark = el('u')
    const press = (e: PointerEvent) => {
      if (e.type === 'pointermove' && !e.buttons) return
      const r = lane.getBoundingClientRect()
      const t = Math.min(0.9999, Math.max(0, (r.right - e.clientX) / r.width)) * DAY
      // (what was asked about is found by a finger near it)
      const b = x.blocks.find((q) => q.hit && Math.abs((q.from + q.to) / 2 - t) < Math.max((q.to - q.from) / 2, DAY / 45)) ?? x.blocks.find((q) => q.from <= t && t < q.to)
      if (!b) return
      for (const q of into().querySelectorAll<HTMLElement>('.lane u')) q.hidden = q !== mark
      mark.style.insetInlineStart = `${(b.from / DAY) * 100}%`
      mark.style.width = `${((b.to - b.from) / DAY) * 100}%`
      tell(x, b)
    }
    lane.onpointerdown = lane.onpointermove = press
    for (const b of x.blocks) {
      const e = b.hit ? el('button', { type: 'button', onclick: () => tell(x, b) }) : el('i')
      e.className = b.hit ? 'hit' : b.kind
      if (b.hit) e.setAttribute('aria-label', `${x.name} ${W.clock(b.from)} ${b.why}`)
      e.style.insetInlineStart = `${(b.from / DAY) * 100}%`
      e.style.width = `${((b.to - b.from) / DAY) * 100}%`
      lane.append(e)
    }
    mark.hidden = true
    lane.append(mark)
    return el('div', { className: 'strip' }, el('small', { textContent: `${x.name}${x.age === undefined ? '' : `, ${Math.round(x.age)}`}${q.days > 1 ? ` · יום ${x.day + 1}` : ''}` }), lane)
  }
  const note = say('')
  const box = el('textarea', { readOnly: true, rows: 5, value: W.textOf(by, q, asked, strips, BUILD) })
  box.setAttribute('aria-label', 'הדוח כטקסט')
  const kinds = KIND.filter(([k]) => k !== 'hit' || hits.length)
  return [
    say(
      asked.length ? (came.length ? `קרו ${came.length} מתוך ${asked.length}` : 'אף אחת לא קרתה') : `${plural(q.days, 'יום אחד', 'ימים')} של ${q.world.people.length} אנשים`,
      came.length || !asked.length ? 'verdict fine' : 'verdict',
    ),
    say(`מקום ${q.n}, ${plural(q.days, 'יום אחד', 'ימים')}, ${q.world.people.length} אנשים.`),
    row(
      chip('להריץ שוב', false, () => void liveOn()),
      chip('לשנות', false, () => step('set')),
      chip('מקום אחר', false, () => {
        v = W.worldOf({ ...v, from: (Number(q.n) % 9_999_999) + 1 })
        store()
        void liveOn()
      }),
    ),
    ...(asked.length ? [h('מה שחיפשתי')] : []),
    ...asked.map((a) => {
      const l = hits.filter((x) => x.act === a)
      const secs = l.reduce((n, x) => n + x.secs, 0)
      const first = l[0]
      return el(
        'div',
        { className: 'find' },
        el(
          'p',
          {},
          `${l.length ? '✓' : '✗'} ${W.labelOf(a)}`,
          el('small', {
            textContent: l.length
              ? `${plural(l.length, 'פעם אחת', 'פעמים')}, ${W.minutes(secs)} דקות · ${[...new Set(l.map((x) => x.name))].join(', ')} · לראשונה יום ${Math.floor(first.t / DAY) + 1}, ${W.clock(first.t % DAY)}${first.where ? `, ${first.where}` : ''}`
              : W.whyNot(q, a),
          }),
        ),
        ...(first ? [chip('להראות לי', false, () => visit(W.openAt(by, q, first.t + 1, first.who)))] : []),
      )
    }),
    h('היום של כל אחד'),
    el('div', { className: 'key' }, ...kinds.map(([k, t]) => el('span', {}, el('i', { className: k }), t))),
    said,
    el('div', { className: 'hours', ariaHidden: 'true' }, ...[0, 6, 12, 18, 24].map((n) => el('span', { textContent: String(n) }))),
    ...strips.map(strip),
    h('להעביר הלאה'),
    row(chip('העתקת הדוח', false, () => copy(box, note))),
    note,
    box,
  ]
}

// ── coming and going ──
/** The report of the last time, as it was: its people are made again from their numbers. */
function last(): Report | null {
  const k = kept<Kept>('sim:last')
  if (!k?.judged) return null
  try {
    const set = S.setupOf(k.s)
    const tasks = S.tasksOf(
      set,
      S.peopleIn(set, cardsIn(creator.cards()), () => k.me ?? creator.get()),
    )
    return tasks.length === k.judged.length ? { s: set, me: k.me, tasks, done: k.judged.map((j) => (j ? { judged: j } : {})), at: k.at, cut: k.cut } : null
  } catch {
    return null
  }
}
/** `go`: opens what is shown elsewhere (the living world). */
export function simTab(go: (to: Show) => void) {
  here = true
  visit = go
  $('e-people').classList.add('doing', 'sim')
  if (!rings.parentNode) $('stage').append(rings, over)
  if (!ready) {
    ready = true
    s = S.setupOf(kept('sim:set'))
    v = W.worldOf(kept('sim:world'))
    mode = kept<typeof mode>('sim:mode') === 'world' ? 'world' : 'acts'
  }
  if (view === 'run' || view === 'live' || view === 'one') view = view === 'one' ? 'report' : 'set'
  shown = false
  stands = ''
  stage.clock = clock
  clock.again()
  clock.stopped = false
  stage.drawn = drawn
  lodge({ show: () => show(), surprise() {}, undo() {}, redo() {}, back: false, ahead: false })
  void creator.ready().then(() => {
    if (!here || report) return
    report = last()
    if (report && view === 'set') show()
  })
}
export function leaveSim() {
  here = false
  turn++
  if (run) run.stop = true
  run = null
  cutter?.drop()
  cutter = null
  marks = []
  rings.replaceChildren()
  over.hidden = true
  stage.clock = null
  stage.drawn = null
  $('stage').classList.remove('shut')
  $('sewing').hidden = true
  $('film').hidden = true
  $('dice').hidden = $('zoom').hidden = false
  $('e-people').classList.remove('doing', 'sim', 'flat')
  // (the one of the people's tabs comes back, as they were)
  const me = creator.get()
  stage.move(S.howFor(me, null, 'stand'), me.who?.seed ?? me.moves?.seed ?? 1)
  stage.swap({}, me.figure.age)
  stage.under = stage.below = 0
  stage.carry(me.hold ?? null)
  if (stands && stands !== 'me') void creator.wait().then(() => stage.frame(false))
  stands = ''
}
export const simState = () => ({ view, run: !!run, report, days, clock, one: view === 'one' && report ? { t: report.tasks[one], judged: report.done[one].judged } : null })
