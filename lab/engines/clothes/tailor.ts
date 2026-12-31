import { Answers } from '../../people/engine/answers'
import type { Card } from '../../people/engine/rules'
import { goesOver } from '../../people/engine/rules'
import type { Store } from '../../people/engine/assemble'
import type { Recipe } from '../../people/engine/recipe'
import type { Slot } from '../../people/engine/kit'
import { settled } from '../base/engine'
import { fitAll, type Values } from '../base/rows'
import type { Order, Parcel } from './bench'
import engine, { specOf } from './engine'

// The page's side of the tailor: asks for a garment of the engine, and puts it into the store of parts, where it is worn as
// any other is. The sewing is done in a Worker; where none can start (an old phone, a page that forbids it), on the page.

type Worn = Recipe['parts']
type Job = { card: Card; draft?: (card: Card) => void; done: (card: Card | null) => void; fail: (why: Error) => void }

/** the number of the newest order, of every tailor there was: the bench on the page serves them all, and drops what is older */
let orders = 0

export class Tailor {
  private n = 0
  private jobs = new Map<number, Job>()
  private worker: Worker | null = null
  private here: Promise<typeof import('./bench')> | null = null
  /** which pairs were worked out already: the one over, and the one under */
  private known = new Set<string>()
  private mine = new Map<string, Slot>()
  private asked = new Map<number, Order>()
  /** of what each garment was sewn: whoever sews next may never have seen it */
  private made = new Map<string, Values>()
  private readonly answers = new Answers(() => this.fell())
  /** how long the last one took, from the asking (ms): the draft and the real one */
  took = { draft: 0, done: 0 }

  /** `worker`: where tailor.worker.ts is, bundled; none: it sews on the page */
  constructor(
    readonly store: Store,
    worker?: string | URL,
  ) {
    if (!worker || typeof Worker === 'undefined') return
    try {
      const w = new Worker(worker, { type: 'module' })
      w.onmessage = (e: MessageEvent<Parcel | 'here'>) => {
        this.answers.heard()
        if (e.data !== 'here') void this.take(e.data)
      }
      // (it could not be loaded, or fell: what was asked of it is done here)
      w.onerror = (e) => {
        e.preventDefault()
        this.fell()
      }
      this.worker = w
    } catch {
      this.worker = null
    }
  }

  private fell() {
    this.answers.stop()
    if (!this.worker) return
    this.worker.terminate()
    this.worker = null
    for (const o of this.asked.values()) this.sewHere(o)
  }
  /** Sews a garment and puts it in the store under `made-<slot>`. `worn`: what the person wears with it. The newest order
   *  wins: an older one still being sewn gives null. `draft` is called with a plain, quick one on the way. */
  async make(recipe: { values: Values; style?: string }, worn: Worn, draft?: (card: Card) => void): Promise<Card | null> {
    const values = settled(engine, fitAll(engine.rows, recipe.values))
    const { make: _, ...card } = specOf(values, { style: recipe.style })
    card.id = `made-${card.slot}`
    this.made.set(card.id, values)
    return this.order(card, worn, values, draft)
  }
  /** After other clothes were put on: works out how what was sewn here goes with them. */
  async fit(worn: Worn): Promise<void> {
    for (const [slot, w] of Object.entries(worn)) {
      const id = w?.id
      if (!id || !this.mine.has(id) || this.mine.get(id) !== slot) continue
      await this.order(this.store.card(id), worn)
    }
  }
  stop() {
    this.answers.stop()
    this.worker?.terminate()
    this.worker = null
    this.asked.clear()
    for (const j of this.jobs.values()) j.done(null)
    this.jobs.clear()
  }

  private async order(card: Card, worn: Worn, values?: Values, draft?: (card: Card) => void): Promise<Card | null> {
    const n = (this.n = ++orders)
    for (const [k, j] of this.jobs) {
      j.done(null)
      this.jobs.delete(k)
      this.asked.delete(k)
    }
    this.answers.stop()
    // (whoever wears it has a body and a head, told or not)
    const all: Worn = { head: { id: 'head' }, body: { id: 'body' }, ...worn }
    // (another garment that is ordered and not sewn yet is not in the store: how the two go together is worked out with it)
    const ids = [...new Set(Object.entries(all).flatMap(([slot, w]) => (w && slot !== card.slot && w.id !== card.id && this.store.has(w.id) ? [w.id] : [])))]
    const others = ids.map((id) => this.store.card(id))
    if (values) for (const k of this.known) if (k.split('>').includes(card.id)) this.known.delete(k)
    const inner = others.filter((c) => goesOver(card, c) && !this.known.has(`${card.id}>${c.id}`))
    const outer = others.filter((c) => goesOver(c, card) && !this.known.has(`${c.id}>${card.id}`))
    if (!values && !inner.length && !outer.length) return card
    const parts = await Promise.all(inner.map((c) => this.store.part(c.id)))
    if (n !== this.n) return null
    const o: Order = {
      n,
      id: card.id,
      slot: card.slot,
      values,
      draft: !!draft,
      inner: parts.map(({ info, p, n: way, bi }, k) => ({ id: inner[k].id, slot: inner[k].slot, part: { info, p, n: way, bi } })),
      outer: outer.map((c) => c.id),
      made: Object.fromEntries([card, ...outer].flatMap(({ id }) => (this.made.has(id) ? [[id, this.made.get(id)!]] : []))),
    }
    this.asked.set(n, o)
    const at = performance.now()
    return new Promise((done, fail) => {
      this.jobs.set(n, {
        card,
        draft: (c) => {
          this.took.draft = performance.now() - at
          draft?.(c)
        },
        done: (c) => {
          if (c) this.took.done = performance.now() - at
          done(c)
        },
        fail,
      })
      if (!this.worker) return this.sewHere(o)
      this.worker.postMessage(o)
      this.answers.asked()
    })
  }
  private sewHere(o: Order) {
    this.here ??= import('./bench')
    this.here
      .then((b) =>
        b.sew(
          o,
          (p) => void this.take(p),
          () => new Promise((go) => setTimeout(go, 0)),
        ),
      )
      .catch((x: unknown) => this.failed(o.n, x))
  }
  /** An order ends without its garment: whoever asked is told, and does not wait for ever. */
  private failed(n: number, why: unknown) {
    const j = this.jobs.get(n)
    this.jobs.delete(n)
    this.asked.delete(n)
    if (!this.jobs.size) this.answers.stop()
    j?.fail(why instanceof Error ? why : new Error(String(why)))
  }
  private take = (p: Parcel) => this.taken(p).catch((x: unknown) => this.failed(p.n, x))
  private async taken(p: Parcel) {
    const j = this.jobs.get(p.n)
    if (!j) return
    if (p.wrong) return this.failed(p.n, p.wrong)
    if (p.bytes) {
      this.store.add(j.card, p.bytes, p.over)
      this.mine.set(j.card.id, j.card.slot)
    } else if (p.over) await this.store.covers(p.id, p.over)
    for (const [id, on] of Object.entries(p.under ?? {})) await this.store.covers(id, on)
    if (!this.jobs.has(p.n)) return
    if (!p.done) {
      j.draft?.(j.card)
      return
    }
    const o = this.asked.get(p.n)
    for (const q of o?.inner ?? []) this.known.add(`${p.id}>${q.id}`)
    for (const q of o?.outer ?? []) this.known.add(`${q}>${p.id}`)
    this.jobs.delete(p.n)
    this.asked.delete(p.n)
    if (!this.jobs.size) this.answers.stop()
    j.done(j.card)
  }
}
