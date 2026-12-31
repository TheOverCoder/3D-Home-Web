import { BufferAttribute } from 'three'
import { Answers } from './answers'
import { cut, stitching, type Cut, type Person, type Store } from './assemble'
import type { Made, Order } from './cut.worker'
import { levelsOf, lights } from './light'
import type { Recipe } from './recipe'

// A whole person in other clothes, made while the page goes on: the long part in a Worker (cut.worker.ts), and only the mesh
// and its bones on the page, when it is put on. Where no Worker can start it is all done here, as it always was.

/** Somebody who is made and not yet on the page: some 1.3 MB, let go with it. */
export type Ready = { recipe: Recipe; cut: Cut; far: Awaited<ReturnType<typeof lights>> }
/** The mesh and its bones of one who is ready, a step at a time: `yield` is where a frame may pass. */
export function* dressing({ recipe, cut: c, far }: Ready): Generator<void, Dressed> {
  const p = yield* stitching(c, recipe)
  const l = levelsOf(
    p,
    far.map((i) => new BufferAttribute(i, 1)),
  )
  return { p, at: (distance) => l.at(distance) }
}
/** A person to be drawn; `at(distance)`: as light as it asks. */
export type Dressed = { p: Person; at: (distance: number) => void }
export class Cutter {
  private worker: Worker | null = null
  private readonly jobs = new Map<number, (m: Made) => void>()
  private n = 0
  private readonly answers = new Answers(() => this.drop())
  /** `worker`: where cut.worker.ts is, bundled; none: on the page */
  constructor(
    readonly store: Store,
    worker?: string,
  ) {
    if (!worker || typeof Worker === 'undefined') return
    try {
      this.worker = new Worker(worker, { type: 'module' })
      this.worker.onmessage = (e: MessageEvent<Made>) => {
        this.jobs.get(e.data.n)?.(e.data)
        this.jobs.delete(e.data.n)
        if (this.jobs.size) this.answers.heard()
        else this.answers.stop()
      }
      // (it could not be loaded, or fell: what was asked of it is done here)
      this.worker.onerror = (e) => {
        e.preventDefault()
        this.drop()
      }
      // (what the tailor sewed since is not known there: such a garment is cut here)
      this.worker.postMessage({ cards: store.cards } satisfies Order)
    } catch {
      this.worker = null
    }
  }
  async make(recipe: Recipe): Promise<Ready> {
    const m = this.worker && (await this.ask(recipe))
    if (m?.cut) return { recipe, cut: m.cut, far: m.far! }
    const c = await cut(this.store, recipe)
    return { recipe, cut: c, far: await lights(c) }
  }
  private ask(r: Recipe) {
    const n = this.n++
    return new Promise<Made>((done) => {
      this.jobs.set(n, done)
      this.worker!.postMessage({ n, r } satisfies Order)
      this.answers.asked()
    })
  }
  drop() {
    this.answers.stop()
    this.worker?.terminate()
    this.worker = null
    for (const [n, done] of this.jobs) done({ n, why: 'gone' })
    this.jobs.clear()
  }
}
