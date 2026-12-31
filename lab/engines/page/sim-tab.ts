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
import * as S from '../sim/acts'
import * as W from '../sim/world'
import { Clock, hidden, refsFor } from './doing'
import { filmBar } from './film'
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
let text = ''
let tag = ''
let here = false
let ready = false
let run: { n: number; stop: boolean; skip: boolean; step?: Step } | null = null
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
  stage.move(S.howFor(t.who.w, shut ? null : t.act, t.over), t.who.seed)
  stage.carry(null)
  stage.swap(refsFor(t.act, {}), t.who.w.figure.age)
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
  g.strokeStyle = '#d9572f'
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
let shown: { t: S.Task; j?: S.Judged; long: number; says: string } | null = null
function caption(t: S.Task, j: S.Judged | undefined, says: string) {
  const long = S.longOf(t.act)
  shown = { t, j, long, says }
  const time = el('span', { className: 'time' }, el('i'))
  for (const m of wrongOf(j)) {
    const e = el('em')
    e.style.insetInlineStart = `${Math.min(100, (m.t / long) * 100)}%`
    time.append(e)
  }
  over.replaceChildren(el('b', { textContent: S.nameOf(t) }), el('small', { textContent: [t.who.name, says].filter(Boolean).join(' · ') }), time)
  over.hidden = false
  room()
}
/** Whoever is seen stands under the caption, never behind it. */
function room() {
  const high = over.hidden || !here ? 0 : over.offsetTop + over.offsetHeight + 4
  if (stage.under === high) return
  stage.under = high
  stage.frame(false)
}
/** The time goes on. */
function bar() {
  const i = over.querySelector<HTMLElement>('.time i')
  if (shown && i) i.style.width = `${Math.min(100, ((clock.at % shown.long) / shown.long) * 100)}%`
}
const film = () => {
  const on = view === 'one' && !!report && !hidden(report.tasks[one].act)
  $('film').hidden = !on
  if (on) $('film').replaceChildren(...filmBar(clock, report!.tasks[one].act.long, (to) => stage.again(to, 0), film))
}

// ── the run ──
/** Until this moment of theirs has come, or somebody passes over it. */
async function until(t: number, go: () => boolean) {
  while (go() && !run?.skip && clock.at < t) await breath()
}
async function start() {
  if (run || !s.acts.length) return
  const mine = (run = { n: 0, stop: false, skip: false })
  const go = () => here && run === mine && !mine.stop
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
  for (const [k, t] of tasks.entries()) {
    if (!go()) break
    mine.n = k
    if (t.not) continue
    goes()
    await breath()
    const d = now.done[k]
    d.judged = S.judge(t)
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
  clock.stopped = false
  clock.rate = 1
  caption(t, d.judged, says)
  play(t)
  if (hidden(t.act)) return
  const [bad] = wrongOf(d.judged)
  const long = S.longOf(t.act)
  // (what went well is photographed where its hand meets something, or in its middle)
  await until(bad ? Math.min(bad.t, long) : (t.act.meets?.[0]?.u ?? 0.45) * t.act.long, go)
  if (!go()) return
  if (mine.skip) {
    // (passed over: still, its picture is taken at that moment)
    if (bad) play(t, bad.t)
  }
  marks = bad?.bones ?? []
  if (bad) clock.stopped = true
  d.pic = await snap()
  if (bad && !mine.skip) {
    const from = performance.now()
    while (go() && !mine.skip && performance.now() - from < HOLD * 1000) await breath()
  }
  marks = []
  clock.stopped = false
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
  caption(t, j, '')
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
function show(top = false) {
  const y = scrollY
  $('e-people').classList.toggle('flat', view === 'live' || view === 'days' || (view === 'set' && mode === 'world'))
  const lines = view === was ? [...into().querySelectorAll('.line')].map((l) => l.scrollLeft) : []
  into().replaceChildren(...VIEWS[view]())
  for (const [k, l] of [...into().querySelectorAll('.line')].entries()) l.scrollLeft = lines[k] ?? 0
  scrollTo({ top: top || view !== was ? 0 : y })
  was = view
  over.hidden = !shown || (view !== 'run' && view !== 'one')
  room()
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
const whole = (name: string, now: number | string, go: (v: string) => void) => {
  const i = el('input', { type: 'text', inputMode: 'numeric', value: String(now) })
  i.onchange = () => go(i.value)
  return el('label', {}, name, i)
}
const line = (...k: Node[]) => Object.assign(row(...k), { className: 'row line' })
const hot = (t: string, go: () => void, off = false) => Object.assign(chip(t, false, go), { className: 'hot wide', disabled: off })
const plural = (n: number, a: string, b: string) => (n === 1 ? a : `${n} ${b}`)

/** The acts to choose from: a search, the tags, and what they leave. */
function picker(): Node[] {
  const full = s.acts.length >= S.MOST.acts
  const list = el('div', { className: 'found' })
  const find = el('input', { type: 'text', placeholder: 'חיפוש: לשתות, מטאטא, ריקוד…', value: text })
  find.setAttribute('aria-label', 'חיפוש פעולה')
  const draw = () => {
    const { acts, tags } = S.found(text, tag)
    const l = tags.length && text ? [...new Set([...acts, ...tags.flatMap((t) => S.found('', t.id).acts)])] : acts
    const some = text || tag ? l : []
    const more = some.length - 40
    list.replaceChildren(
      ...some.slice(0, 40).map((a) => {
        const on = s.acts.includes(a.id)
        const b = chip(a.label, on, () => set({ acts: on ? s.acts.filter((q) => q !== a.id) : [...s.acts, a.id] }))
        b.disabled = !on && full
        return b
      }),
      ...(some.length ? [] : [say(text || tag ? 'אין פעולה כזאת.' : 'כותבים מילה, או בוחרים תגית.')]),
      ...(more > 0 ? [say(`ועוד ${more}. כדאי לחפש במילה.`)] : []),
    )
  }
  find.oninput = () => {
    text = find.value
    draw()
  }
  draw()
  const tagged = (TAGS as readonly Tag[]).filter((t) => S.found('', t.id).acts.length)
  return [
    ...(s.acts.length
      ? [
          row(
            ...s.acts.map((id) =>
              Object.assign(
                chip(`${ACTS.get(id)!.label} ✕`, true, () => set({ acts: s.acts.filter((q) => q !== id) })),
                { ariaLabel: `להוריד: ${ACTS.get(id)!.label}` },
              ),
            ),
          ),
        ]
      : [say('עוד לא נבחרה פעולה.')]),
    row(
      chip('🎲 חמש אקראיות', false, () => {
        const all = [...ACTS.keys()]
        const l = new Set<string>()
        while (l.size < 5) l.add(all[Math.floor(Math.random() * all.length)])
        set({ acts: [...l] })
      }),
      ...(s.acts.length ? [chip('לנקות', false, () => set({ acts: [] }))] : []),
    ),
    ...(full ? [say(`עד ${S.MOST.acts} פעולות בפעם אחת.`)] : []),
    find,
    line(
      ...tagged.map((t) =>
        chip(`${t.emoji} ${t.id === 'all' ? 'כולם' : t.label}`, tag === t.id, () => {
          tag = tag === t.id ? '' : t.id
          show()
        }),
      ),
    ),
    list,
  ]
}
const modes = () =>
  row(
    ...(
      [
        ['acts', 'לבדוק פעולות'],
        ['world', 'עולם חי'],
      ] as const
    ).map(([id, t]) =>
      chip(t, mode === id, () => {
        mode = id
        store()
        show(true)
      }),
    ),
  )
const VIEWS: Record<View, () => Node[]> = {
  set: () => (mode === 'acts' ? setActs() : setWorld()),
  run: () => [el('div', { id: 'goes' }), el('div', { id: 'grid' })],
  report: () => (report ? told(report) : setActs()),
  one: () => oneOf(report!, one),
  live: () => [h('חיים שם את הימים'), say('כל אחד בוחר לבד מה לעשות, רבע שעה אחרי רבע שעה.'), el('div', { id: 'goes' })],
  days: () => (days ? daysOf(days) : setWorld()),
}
function setActs(): Node[] {
  const people = s.who === 'bodies' ? 4 : s.who === 'me' ? 1 : s.people
  const ways = s.acts.reduce((n, id) => n + S.waysOf(ACTS.get(id)!, s).length, 0)
  const n = ways * people
  return [
    modes(),
    say('בוחרים פעולות ומי עושה אותן. כל אחת נמדדת על הגוף של מי שעושה אותה, ורואים אותה כאן למעלה. בסוף יוצא דוח.'),
    hot(n ? `להריץ: ${plural(n, 'הדגמה אחת', 'הדגמות')}` : 'להריץ', () => void start(), !n),
    ...(report ? [row(chip(`הדוח האחרון · ${when(report.at)}`, false, () => step('report')))] : []),
    h('מה עושים'),
    ...picker(),
    h('מי עושה'),
    row(...S.PEOPLE.map(([id, t]) => chip(t, s.who === id, () => set({ who: id })))),
    ...(s.who === 'random'
      ? [
          el(
            'div',
            { className: 'sets' },
            whole(`כמה אנשים (עד ${S.MOST.people})`, s.people, (q) => set({ people: q as never })),
            whole('מאדם מספר', s.from, (q) => set({ from: q as never })),
          ),
          row(chip('🎲 אנשים אחרים', false, () => set({ from: 1 + Math.floor(Math.random() * 1e6) }))),
        ]
      : [say(s.who === 'bodies' ? `${Object.values(BODY).join(', ')}: מה שעובד על ארבעתם עובד כמעט על כולם.` : 'מי שמופיע בלשונית „דמויות”, כמו שהוא עכשיו.')]),
    h('איך'),
    row(
      chip('גם בישיבה', s.chair, () => set({ chair: !s.chair })),
      chip('גם בהליכה', s.walk, () => set({ walk: !s.walk })),
    ),
    row(
      chip('להראות כל הדגמה', s.watch, () => set({ watch: true })),
      chip('רק תוצאות, מהר', !s.watch, () => set({ watch: false })),
    ),
  ]
}
function setWorld(): Node[] {
  const put = (id: string, to: string) => {
    v = W.worldOf({ ...v, [id]: to })
    store()
    show()
  }
  return [
    modes(),
    say('לא אומרים להם מה לעשות. בוחרים מקום וימים, הם חיים אותם לבד, ורואים מתי ואיפה כל פעולה קרתה. אם לא קרתה, כתוב למה.'),
    hot('להריץ', () => void liveOn()),
    ...(none ? [say(none, 'verdict')] : []),
    ...(days ? [row(chip('התוצאה האחרונה', false, () => step('days')))] : []),
    h('איפה ומתי'),
    el(
      'div',
      { className: 'sets' },
      ...W.SETTINGS.flatMap((q): Node[] =>
        q.kind === 'number'
          ? [whole(q.id === 'from' ? 'מקום מספר' : `${q.id === 'days' ? 'כמה ימים' : q.label} (עד ${q.max})`, v[q.id], (to) => put(q.id, to))]
          : [el('h3', { textContent: q.label }), row(...q.options.map(([id, t]) => chip(t, v[q.id] === id, () => put(q.id, id))))],
      ),
    ),
    h('אילו פעולות מחפשים'),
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
      row(
        ...(view === 'run' && s.watch ? [chip('לדלג לבאה', false, () => run && (run.skip = true))] : []),
        chip('לעצור', false, () => run && (run.stop = true)),
      ),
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
  shown = null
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
  stage.carry(me.hold ?? null)
  if (stands && stands !== 'me') void creator.wait().then(() => stage.frame(false))
  stands = ''
}
export const simState = () => ({ view, run: !!run, report, days, clock, one: view === 'one' && report ? { t: report.tasks[one], judged: report.done[one].judged } : null })
