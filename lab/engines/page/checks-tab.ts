import { creator } from '../../people/creator/app'
import { CHECKS } from '../checks'
import { cardsIn } from '../checks/lived'
import { settled, times, type Check, type Find, type Report, type Show, type Step, type Table, type Values, type Weight } from '../checks/shape'
import { fromLink, linkOf, sliced } from './checks'
import { chip, el, h, keep, kept, row } from './ui'

// The tab "בדיקות": a list of the checks (../checks), each with its settings, a press that runs it, and what it found. The
// checks know nothing of this page, and it names none of them.

const WEIGHTS: readonly [Weight, string][] = [[3, 'טעויות'], [2, 'מוזר, כדאי להסתכל'], [1, 'טוב לדעת']] // prettier-ignore
/** so many finds of a weight are shown before "עוד" */
const FEW = 6
const breath = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()))
const p = (text: string, className = 'note') => el('p', { className, textContent: text })

/** What stays of a check's last run. */
type Last = { at: number; values: Values; report: Report }
type Running = { check: Check; stop: boolean; step: Step }

export class ChecksTab {
  private shown: Check | null = null
  private running: Running | null = null
  /** the run was stopped in its middle: what it had found so far */
  private cut: { id: string; step: Step } | null = null
  private isOpen = false

  constructor(
    private readonly box: HTMLElement,
    private readonly show: (s: Show) => void,
  ) {}
  open() {
    this.isOpen = true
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
  }

  // ── a run ──

  private values = (c: Check): Values => settled(c, kept<Values>(`checks:set:${c.id}`) ?? {})
  private last = (c: Check) => kept<Last>(`checks:last:${c.id}`)
  private async run(c: Check) {
    if (this.running) return
    const values = this.values(c)
    const mine: Running = (this.running = { check: c, stop: false, step: { done: 0, says: 'מתחיל' } })
    this.cut = null
    this.draw()
    await creator.ready()
    let report: Report | null = null
    let failed = ''
    try {
      report = await sliced(c, values, { cards: cardsIn(creator.cards()) }, { step: (s) => ((mine.step = s), this.goes()), rest: breath, go: () => !mine.stop })
    } catch (x) {
      console.error(x)
      failed = x instanceof Error ? x.message : String(x)
    }
    this.running = null
    if (report) keep(`checks:last:${c.id}`, { at: Date.now(), values, report } satisfies Last)
    else this.cut = { id: c.id, step: failed ? { ...mine.step, says: `הבדיקה נפלה: ${failed}` } : mine.step }
    if (this.isOpen) this.draw()
  }

  // ── what is seen ──

  private go(c: Check | null) {
    this.shown = c
    history.replaceState(null, '', c ? linkOf(c, this.values(c)) : '#checks')
    this.draw()
    scrollTo({ top: 0 })
  }
  private draw() {
    this.box.replaceChildren(...(this.shown ? this.one(this.shown) : this.list()))
    this.goes()
  }
  private list(): Node[] {
    return [
      el('h1', { textContent: 'בדיקות' }),
      p('לוחצים על בדיקה, מריצים, ורואים מה נמצא. בדיקה רק מסתכלת, ולא משנה כלום.'),
      ...CHECKS.map((c) => {
        const l = this.last(c)
        const b = el('button', { type: 'button', className: 'check', onclick: () => this.go(c) }, el('b', { textContent: c.title }), el('span', { textContent: c.says }))
        if (l) b.append(el('span', { className: bad(c, l.report) ? '' : 'fine', textContent: `${verdict(c, l.report)} · ${when(l.at)}` }))
        return b
      }),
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
      on
        ? el('div', { id: 'goes' })
        : row(
            Object.assign(
              chip('להריץ', false, () => void this.run(c)),
              { className: 'hot', disabled: !!this.running },
            ),
          ),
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
  /** The bar and what was found so far, as the run goes. */
  private goes() {
    const [bar, so] = [this.box.querySelector('#goes'), this.box.querySelector('#sofar')]
    const r = this.running
    if (!r || !bar || !so) return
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
    bar.querySelector('span')!.textContent = `${Math.round(done * 100)}% · ${says}`
    const key = JSON.stringify(finds?.map((f) => [f.what, f.count]) ?? [])
    if ((so as HTMLElement).dataset.key === key) return
    ;(so as HTMLElement).dataset.key = key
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
    return [p(verdict(c, r), bad(c, r) ? 'verdict' : 'verdict fine'), p(`${r.sum}. ${when(l.at)}.`), ...this.finds(c, r.finds), ...(r.tables.length ? [h('כל מה שנבדק')] : []), ...r.tables.map(sheet)]
  }
  /** By weight, and in a weight by what kind of trouble it is. */
  private finds(c: Check, finds: readonly Find[]): Node[] {
    return WEIGHTS.flatMap(([w, title]) => {
      const all = finds.filter((f) => c.kinds[f.kind]?.weight === w)
      if (!all.length) return []
      const kinds = [...new Set(all.map((f) => f.kind))]
      return [h(`${title} (${all.length})`), ...kinds.flatMap((k) => this.kind(c, all.filter((f) => f.kind === k)))] // prettier-ignore
    })
  }
  private kind(c: Check, all: readonly Find[]): Node[] {
    const { label, says } = c.kinds[all[0].kind]
    const box = el('div', {}, ...all.slice(0, FEW).map((f) => this.find(c, f)))
    if (all.length > FEW) {
      const more = chip(`עוד ${all.length - FEW}`, false, () => more.replaceWith(...all.slice(FEW).map((f) => this.find(c, f))))
      box.append(more)
    }
    return [el('h3', { textContent: label }), p(says), box]
  }
  private find(c: Check, f: Find) {
    const show = f.show
    const said = [times(c.kinds[f.kind], f.count), f.note, f.first].filter(Boolean).join(' · ')
    return el('div', { className: 'find' }, el('p', {}, f.what, el('small', { textContent: said })), ...(show ? [chip('להראות לי', false, () => this.show(show))] : []))
  }
}

/** What a report says in a word: nothing wrong and nothing odd is all well. */
const count = (c: Check, r: Report, w: Weight) => r.finds.filter((f) => c.kinds[f.kind]?.weight === w).length
const bad = (c: Check, r: Report) => count(c, r, 3) + count(c, r, 2) > 0
function verdict(c: Check, r: Report): string {
  const [wrong, odd] = [count(c, r, 3), count(c, r, 2)]
  if (!wrong && !odd) return 'הכול תקין'
  return [...(wrong ? [wrong === 1 ? 'טעות אחת' : `${wrong} טעויות`] : []), ...(odd ? [odd === 1 ? 'דבר מוזר אחד' : `${odd} דברים מוזרים`] : [])].join(', ')
}
const when = (at: number) => new Date(at).toLocaleString('he', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })
function sheet(t: Table): Node {
  const head = el('tr', {}, ...t.head.map((q) => el('th', { textContent: q })))
  const box = el('details', { className: 'mine' }, el('summary', {}, t.title, ...(t.note ? [el('small', { className: 'note', textContent: t.note })] : [])))
  if (t.rows.length) box.append(el('table', { className: 'sheet' }, head, ...t.rows.map((r) => el('tr', {}, ...r.map((q) => el('td', { textContent: String(q) }))))))
  if (t.more) box.append(p(`${t.more.title}: ${t.more.items.join(', ')}`))
  return box
}
