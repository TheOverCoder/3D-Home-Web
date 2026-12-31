import { creator } from '../../people/creator/app'
import { CHECKS } from '../checks'
import { cardsIn } from '../checks/lived'
import { settled, type Check, type Find, type Now, type Show, type Step, type Table, type Values } from '../checks/shape'
import { beside, bugsOf, counted, isBad, isNot, openIn, saidOf, textOf, verdict, WEIGHTS, type Last, type Not, type Past } from './bugs'
import { barOf, BUGS, fromLink, linkOf, sliced } from './checks'
import { quietly } from './quiet'
import { loadClips } from '../motion/clips'
import type { Forty } from './forty-tab'
import { numberIn } from './forty'
import { chip, copy, el, h, keep, kept, row } from './ui'

// The tab "בדיקות": a list of the checks (../checks), each with its settings, a press that runs it, and what it found; all that
// is open in one list; and the small ones that look by themselves at whatever is on the screen. The checks know nothing of this
// page, and it names none of them.

/** so many finds of a kind are shown before "עוד" */
const FEW = 6
/** which page this is (lab/people/build.mjs says it) */
const BUILD = document.documentElement.dataset.build
const breath = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()))
const p = (text: string, className = 'note') => el('p', { className, textContent: text })
type Live = { check: Check; find: Find }
type Running = { check: Check; stop: boolean; step: Step }

export class ChecksTab {
  /** the bugs, the forty people, a check, or the list of them */
  private shown: Check | 'bugs' | 'forty' | null = null
  private running: Running | null = null
  /** the run was stopped in its middle: what it had found so far */
  private cut: { id: string; step: Step } | null = null
  private isOpen = false
  /** what the small checks found in what was looked at last */
  private live: Live[] = []
  private lookedAt = ''
  private looking = false

  constructor(
    private readonly box: HTMLElement,
    private readonly show: (s: Show) => void,
    /** a quiet mark on the tab, or none */
    private readonly mark: (on: boolean) => void,
    private readonly forty: Forty,
    /** to the simulator, where one chooses what is done and by whom */
    private readonly sim: () => void,
  ) {}
  open() {
    this.isOpen = true
    if (location.hash === BUGS) this.shown = 'bugs'
    const n = numberIn(location.hash)
    if (n !== null) this.shown = 'forty'
    if (n) this.forty.n = n
    const l = fromLink(location.hash)
    if (l) {
      this.shown = l.check
      if (l.values) keep(`checks:set:${l.check.id}`, l.values)
    }
    this.draw()
  }
  leave() {
    this.isOpen = false
    if (this.running) this.running.stop = true
    this.forty.leave()
  }

  // ── a run ──

  private values = (c: Check): Values => settled(c, kept<Values>(`checks:set:${c.id}`) ?? {})
  private last = (c: Check) => kept<Last>(`checks:last:${c.id}`)
  private nots = () => kept<Not[]>('checks:not') ?? []
  /** One check, or one after another: a stop stops them all. */
  private async run(...all: readonly Check[]) {
    for (const c of all) if (!this.running && !(await this.once(c))) return
  }
  private async once(c: Check): Promise<boolean> {
    const values = this.values(c)
    const mine: Running = (this.running = { check: c, stop: false, step: { done: 0, says: 'מתחיל' } })
    this.cut = null
    this.draw()
    await Promise.all([creator.ready(), loadClips('library.bin').catch(() => {})])
    const from = performance.now()
    let failed = ''
    const report = await sliced(c, values, { cards: cardsIn(creator.cards()) }, { step: (s) => ((mine.step = s), this.goes()), rest: breath, go: () => !mine.stop }).catch((x: unknown) => {
      console.error(x)
      failed = x instanceof Error ? x.message : String(x)
      return null
    })
    this.running = null
    if (report) {
      const { last, past } = beside(c, kept<Past[]>(`checks:past:${c.id}`) ?? [], {
        at: Date.now(),
        took: Math.round((performance.now() - from) / 1000),
        values,
        report,
        ...(BUILD && { build: BUILD }),
      })
      keep(`checks:last:${c.id}`, last)
      keep(`checks:past:${c.id}`, past)
    } else this.cut = { id: c.id, step: failed ? { ...mine.step, says: `הבדיקה נפלה: ${failed}` } : mine.step }
    if (this.isOpen) {
      this.draw()
      // (what came out is what is seen, wherever the page was)
      if (this.shown === c) this.box.querySelector('.verdict')?.scrollIntoView({ block: 'center' })
    }
    return !!report
  }

  // ── always on ──

  get always() {
    return kept<boolean>('checks:always') ?? true
  }
  /** The small checks over what is on the screen now, once for each thing that is shown (`key`): a step at a time, in moments
   *  when nothing is drawn and no hand moves anything (./quiet.ts). */
  look(key: string, now: () => Generator<void, Now | null>) {
    if (!this.always || this.running || this.looking || key === this.lookedAt) return
    this.lookedAt = key
    this.looking = true
    void quietly(this.small(now()), () => this.always && !this.running).then((live) => {
      this.looking = false
      // (let go in its middle: it is looked at again)
      if (!live) return void (this.lookedAt = '')
      this.live = live
      this.mark(live.length > 0)
    })
  }
  private *small(now: Generator<void, Now | null>): Generator<void, Live[]> {
    const what = yield* now
    // (with what was sewn here too: whoever stands there may wear it)
    const by = { cards: creator.cards() }
    const live: Live[] = []
    for (const c of what ? CHECKS : []) {
      yield
      live.push(...(c.now?.(what!, by) ?? []).filter((f) => c.kinds[f.kind].weight > 1 && !isNot(this.nots(), c, f)).map((find) => ({ check: c, find })))
    }
    return live
  }

  // ── what is seen ──

  private go(to: Check | 'bugs' | 'forty' | null) {
    this.shown = to
    history.replaceState(null, '', to === 'bugs' ? BUGS : to === 'forty' ? this.forty.hash : to ? linkOf(to, this.values(to)) : '#checks')
    this.draw()
    scrollTo({ top: 0 })
  }
  private draw() {
    if (this.shown === 'forty') {
      this.box.replaceChildren(row(chip('‹ כל הבדיקות', false, () => this.go(null))), this.forty.root)
      return this.forty.open()
    }
    this.forty.leave()
    this.box.replaceChildren(...(this.shown === 'bugs' ? this.bugs() : this.shown ? this.one(this.shown) : this.list()))
    this.goes()
  }
  private card(title: string, says: string, more: Node[], go: () => void) {
    return el('button', { type: 'button', className: 'check', onclick: go }, el('b', { textContent: title }), el('span', { textContent: says }), ...more)
  }
  private readonly hot = (text: string, ...all: readonly Check[]) =>
    Object.assign(
      chip(text, false, () => void this.run(...all)),
      { className: 'hot', disabled: !!this.running },
    )
  private list(): Node[] {
    const bugs = bugsOf(this.last, this.nots())
    const n = (w: number) => bugs.filter((b) => b.weight === w).length
    const ran = CHECKS.some((c) => this.last(c))
    const always = chip('תמיד פועל', this.always, () => {
      keep('checks:always', !this.always)
      this.live = []
      this.lookedAt = ''
      this.mark(false)
      this.draw()
    })
    return [
      el('h1', { textContent: 'בדיקות' }),
      p('לוחצים על בדיקה, מריצים, ורואים מה נמצא. בדיקה רק מסתכלת, ולא משנה כלום.'),
      this.running ? el('div', { id: 'goes' }) : row(this.hot('להריץ הכול', ...CHECKS)),
      this.card(
        'באגים',
        ran ? 'כל מה שפתוח מהריצות האחרונות, ברשימה אחת.' : 'אחרי הריצה הראשונה, כל מה שנמצא יהיה כאן ברשימה אחת.',
        ran ? [el('span', { className: n(3) + n(2) ? '' : 'fine', textContent: counted(n(3), n(2)) })] : [],
        () => this.go('bugs'),
      ),
      this.card('סימולטור', 'בוחרים פעולות ואנשים, רואים אותם עושים, ומקבלים דוח עם תמונות.', [], this.sim),
      this.card('40 אנשים לשיפוט', 'ארבעים דמויות אקראיות זו ליד זו. מסמנים מי טוב ומי לא, ומעתיקים.', [], () => this.go('forty')),
      h('הבדיקות'),
      ...CHECKS.map((c) => {
        const l = this.last(c)
        const open = l && openIn(this.nots(), c, l.report)
        return this.card(
          c.title,
          c.says,
          l && open ? [el('span', { className: isBad(c, open) ? '' : 'fine', textContent: `${isBad(c, open) ? '✗' : '✓'} ${verdict(c, open)} · ${when(l.at)}` })] : [],
          () => this.go(c),
        )
      }),
      h('מה שעל המסך עכשיו'),
      row(always),
      p('בדיקות קטנות שרצות לבד על מה שמוצג בלשוניות האחרות. כשמשהו לא בסדר, מופיעה נקודה ליד „בדיקות”.'),
      ...(this.always && this.live.length ? this.live.map((q) => this.find(q.check, q.find, { of: true, not: true })) : []),
    ]
  }
  private one(c: Check): Node[] {
    const on = this.running?.check === c
    const l = this.last(c)
    const cut = this.cut?.id === c.id ? this.cut.step : null
    return [
      row(chip('‹ כל הבדיקות', false, () => this.go(null))),
      el('h1', { textContent: c.title }),
      p(c.says),
      on ? el('div', { id: 'goes' }) : row(this.hot('להריץ', c)),
      this.sets(c),
      ...(on
        ? [el('div', { id: 'sofar' })]
        : cut
          ? [p(cut.says.startsWith('הבדיקה נפלה') ? cut.says : 'נעצר באמצע. זה מה שנמצא עד אז:', 'verdict'), ...this.finds(c, cut.finds ?? [])]
          : l
            ? this.report(c, l)
            : []),
    ]
  }
  private bugs(): Node[] {
    const nots = this.nots()
    const bugs = bugsOf(this.last, nots)
    const ran = CHECKS.filter((c) => this.last(c))
    const old = BUILD ? ran.filter((c) => this.last(c)!.build !== BUILD) : []
    const note = p('')
    const text = el('textarea', { readOnly: true, rows: 5, value: textOf(bugs, this.last) })
    text.setAttribute('aria-label', 'כל הבאגים כטקסט')
    return [
      row(chip('‹ כל הבדיקות', false, () => this.go(null))),
      el('h1', { textContent: 'באגים' }),
      p(ran.length ? `מתוך הריצה האחרונה של ${ran.map((c) => c.title).join(' · ')}.` : 'עוד לא הורצה אף בדיקה.'),
      ...(old.length ? [p(`רצו על גרסה קודמת של המנוע, כדאי להריץ שוב: ${old.map((c) => c.title).join(' · ')}.`)] : []),
      ...(ran.length && !bugs.length ? [p('הכול תקין', 'verdict fine')] : []),
      ...WEIGHTS.flatMap(([w, title]) => {
        const all = bugs.filter((b) => b.weight === w)
        return all.length ? [h(`${title} (${all.length})`), ...this.few(all.map((b) => () => this.find(b.check, b.find, { of: true, fresh: b.fresh, not: true })))] : []
      }),
      ...(bugs.length ? [h('להעביר הלאה'), p('הטקסט אומר מה נמצא, איפה, ואיך לראות כל דבר שוב.'), row(chip('העתקה', false, () => copy(text, note))), note, text] : []),
      ...(nots.length
        ? [
            el(
              'details',
              { className: 'mine' },
              el('summary', { textContent: `לא באג (${nots.length})` }),
              ...nots.map((q) => {
                const c = CHECKS.find((k) => k.id === q.check)
                const back = chip('להחזיר', false, () => (keep('checks:not', this.nots().filter((k) => k.check !== q.check || k.what !== q.what || k.kind !== q.kind)), this.again())) // prettier-ignore
                return el('div', { className: 'find' }, el('p', {}, q.what, el('small', { textContent: [c?.title, c?.kinds[q.kind]?.label, q.why].filter(Boolean).join(' · ') })), back)
              }),
            ),
          ]
        : []),
    ]
  }
  private again() {
    this.lookedAt = ''
    this.live = this.live.filter((q) => !isNot(this.nots(), q.check, q.find))
    this.mark(this.live.length > 0)
    const y = scrollY
    this.draw()
    scrollTo({ top: y })
  }
  /** The bar and what was found so far, as the run goes. */
  private goes() {
    const [bar, so] = [this.box.querySelector('#goes'), this.box.querySelector<HTMLElement>('#sofar')]
    const r = this.running
    if (!r || !bar) return
    const { done, says, finds } = r.step
    if (!bar.firstChild)
      bar.append(
        el('div', { className: 'goes', role: 'progressbar' }, el('i')),
        row(
          el('span', { className: 'note' }),
          chip('לעצור', false, () => (r.stop = true)),
        ),
      )
    bar.querySelector('i')!.style.width = `${Math.round(done * 100)}%`
    bar.querySelector('span')!.textContent = [...(this.shown ? [] : [r.check.title]), `${Math.round(done * 100)}%`, says].join(' · ')
    const key = JSON.stringify(finds?.map((f) => [f.what, f.count]) ?? [])
    if (!so || so.dataset.key === key) return
    so.dataset.key = key
    so.replaceChildren(...this.finds(r.check, finds ?? []))
  }
  private sets(c: Check) {
    const v = this.values(c)
    const set = (id: string, to: number | string) => {
      keep(`checks:set:${c.id}`, settled(c, { ...this.values(c), [id]: to }))
      history.replaceState(null, '', linkOf(c, this.values(c)))
    }
    const all = (deep: boolean) => {
      keep(`checks:set:${c.id}`, settled(c, {}, deep))
      this.go(c)
      this.box.querySelector('details')!.open = true
    }
    const box = el('details', { className: 'mine sets' }, el('summary', { textContent: 'הגדרות' }))
    box.append(
      row(
        chip('מהיר', false, () => all(false)),
        chip('מעמיק', false, () => all(true)),
      ),
    )
    for (const s of c.settings) {
      if (s.kind === 'number') {
        const i = el('input', { type: 'text', inputMode: 'numeric', value: String(v[s.id]) })
        i.onchange = () => {
          set(s.id, i.value)
          i.value = String(this.values(c)[s.id])
        }
        box.append(el('label', {}, s.label, i))
      } else {
        const chips = row(
          ...s.options.map(([id, label]) =>
            chip(label, v[s.id] === id, () => {
              set(s.id, id)
              for (const [k, b] of [...chips.children].entries()) b.setAttribute('aria-pressed', String(s.options[k][0] === id))
            }),
          ),
        )
        chips.className = 'row line'
        box.append(el('h3', { textContent: s.label }), chips)
      }
    }
    return box
  }
  private report(c: Check, l: Last): Node[] {
    const r = l.report
    const open = openIn(this.nots(), c, r)
    const not = r.finds.length - open.length
    const q = l.since
    const gone = q?.gone.filter((f) => c.kinds[f.kind]) ?? []
    return [
      p(`${isBad(c, open) ? '✗' : '✓'} ${verdict(c, open)}`, isBad(c, open) ? 'verdict' : 'verdict fine'),
      tiles(WEIGHTS.map(([w, title]) => [open.filter((f) => c.kinds[f.kind]?.weight === w).length, title, w === 1 ? '' : 'bad'])),
      p(`${r.sum}. ${when(l.at)}${l.took ? `, ${l.took} שניות` : ''}.${not ? ` ${not === 1 ? 'אחד סומן' : `${not} סומנו`} „לא באג”.` : ''}`),
      ...(q ? [p(`מול אותה בדיקה מ־${when(q.at)}: ${q.fresh.length || gone.length ? `${q.fresh.length} חדשים, ${gone.length} נעלמו, ${q.same} אותו דבר` : 'אין שום שינוי'}.`)] : []),
      ...this.finds(c, open, q?.fresh),
      ...(gone.length ? [el('details', { className: 'mine' }, el('summary', { textContent: `נעלמו מאז (${gone.length})` }), ...gone.map((f) => p(`${c.kinds[f.kind].label}: ${f.what}`)))] : []),
      ...(r.tables.length ? [h('כל מה שנבדק')] : []),
      ...r.tables.map((t, k) => sheet(t, k === 0)),
    ]
  }
  /** By weight, and in a weight by what kind of trouble it is. */
  private finds(c: Check, finds: readonly Find[], fresh: readonly string[] = []): Node[] {
    return WEIGHTS.flatMap(([w, title]) => {
      const all = finds.filter((f) => c.kinds[f.kind]?.weight === w)
      if (!all.length) return []
      return [
        h(`${title} (${all.length})`),
        ...[...new Set(all.map((f) => f.kind))].flatMap((k) => [
          el('h3', { textContent: c.kinds[k].label }),
          p(c.kinds[k].says),
          ...this.few(all.filter((f) => f.kind === k).map((f) => () => this.find(c, f, { fresh: fresh.includes(`${f.kind}: ${f.what}`) }))),
        ]),
      ]
    })
  }
  private few(all: readonly (() => Node)[]): Node[] {
    const box = el('div', {}, ...all.slice(0, FEW).map((f) => f()))
    const more = chip(`עוד ${all.length - FEW}`, false, () => more.replaceWith(...all.slice(FEW).map((f) => f())))
    if (all.length > FEW) box.append(more)
    return [box]
  }
  /** `of`: among others' finds, so it says its kind and its check; `not`: it may be said that it is no bug. */
  private find(c: Check, f: Find, o: { of?: boolean; fresh?: boolean; not?: boolean } = {}) {
    const show = f.show
    const kind = c.kinds[f.kind].label
    const said = el('small', { textContent: [...saidOf(c, f), ...(o.of ? [c.title] : [])].join(' · ') })
    const text = el('p', {}, ...(o.fresh ? [el('b', { className: 'new', textContent: 'חדש' }), ' '] : []), o.of ? `${kind}: ${f.what}` : f.what, said)
    const buttons = [...(show ? [chip('להראות לי', false, () => this.show(show))] : []), ...(o.not ? [chip('לא באג', false, () => ask())] : [])]
    const box = el('div', { className: buttons.length > 1 ? 'find two' : 'find' }, text, ...(buttons.length > 1 ? [row(...buttons)] : buttons))
    const ask = () => {
      const why = el('input', { type: 'text', placeholder: 'למה זה בסדר?' })
      why.setAttribute('aria-label', 'למה זה בסדר')
      const save = () => {
        if (!why.value.trim()) return why.focus()
        keep('checks:not', [...this.nots(), { check: c.id, kind: f.kind, what: f.what, why: why.value.trim() } satisfies Not])
        this.again()
      }
      why.onkeydown = (e) => e.key === 'Enter' && save()
      box.lastElementChild!.replaceWith(row(why, chip('לשמור', false, save), chip('ביטול', false, () => box.replaceWith(this.find(c, f, o))))) // prettier-ignore
      why.focus()
    }
    return box
  }
}

const when = (at: number) => new Date(at).toLocaleString('he', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })
/** How many of each, side by side: a trouble is red only where there is one. */
const tiles = (all: readonly (readonly [n: number, title: string, bad: string])[]) =>
  el(
    'div',
    { className: 'tiles' },
    ...all.map(([n, title, bad]) => el('div', { className: n && bad ? bad : '' }, el('b', { textContent: n.toLocaleString('he') }), el('span', { textContent: title }))),
  )
function sheet(t: Table, open: boolean): Node {
  const bar = barOf(t)
  const cell = (q: string | number, k: number) => {
    const td = el('td', { textContent: String(q) })
    if (bar?.col !== k) return td
    const i = el('i', { className: 'bar' })
    i.style.width = `${((q as number) / bar.most) * 100}%`
    td.append(i)
    return td
  }
  const head = el('tr', {}, ...t.head.map((q) => el('th', { textContent: q })))
  const box = el('details', { className: 'mine', open }, el('summary', {}, t.title, ...(t.note ? [el('small', { className: 'note', textContent: t.note })] : [])))
  if (t.rows.length) box.append(el('table', { className: 'sheet' }, head, ...t.rows.map((r) => el('tr', {}, ...r.map(cell)))))
  if (t.more) box.append(p(`${t.more.title}: ${t.more.items.join(', ')}`))
  return box
}
