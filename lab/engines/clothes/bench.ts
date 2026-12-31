import { ready } from '../../people/sdf'
import { readPart, type Over, type PartData } from '../../people/engine/file'
import { middle, type Slot, type Spec } from '../../people/engine/kit'
import { coverOf, partFile, type MadeOf } from '../../people/engine/making'
import { PARTS } from '../../people/engine/parts'
import { settled } from '../base/engine'
import { fitAll, type Values } from '../base/rows'
import engine, { specOf } from './engine'

// The tailor's bench: a garment's values in, its part out, and what it and the clothes worn with it hide of each other.
// It runs in a Worker (tailor.worker.ts); where none can start, on the page (tailor.ts).

/** what a cover asks of a part under it */
export type Seen = Pick<PartData, 'info' | 'p' | 'n' | 'bi'>
export type Order = {
  n: number
  id: string
  slot: Slot
  /** what to sew; without it only how it goes with others is worked out (it was sewn before) */
  values?: Values
  /** a quick, plain one first */
  draft?: boolean
  /** worn under it */
  inner: { id: string; slot: Slot; part: Seen }[]
  /** worn over it: of the catalogue by their ids, or sewn here before */
  outer: string[]
  /** of what each garment of its was sewn that this bench may never have seen (another one fell with all it knew) */
  made?: Record<string, Values>
}
export type Parcel = {
  n: number
  id: string
  /** the last one of this order */
  done: boolean
  bytes?: ArrayBuffer
  /** what it hides of those under it */
  over?: Over
  /** what those over it hide of it, by their ids */
  under?: Record<string, Over>
  ms: number
  wrong?: string
}

let self: ReturnType<typeof middle> | null = null
const body = () => (self ??= middle())
/** what was made, ready to cover others: a few of the catalogue's, and all that was sewn here */
const known = new Map<string, { slot: Slot; made: MadeOf; part?: PartData; mine?: boolean }>()
const covers = new Map<string, ReturnType<typeof coverOf>>()
function find(id: string, made?: Values) {
  let k = known.get(id)
  if (!k && made) {
    const spec = specFrom(made, id)
    known.set(id, (k = { slot: spec.slot, made: spec.make(body()), mine: true }))
  }
  if (!k) {
    const spec = PARTS.find((p) => p.id === id)
    if (!spec) return null
    const old = [...known].filter(([, q]) => !q.mine)
    if (old.length > 12) {
      for (const [q] of old.slice(0, 6)) {
        known.delete(q)
        covers.delete(q)
      }
    }
    known.set(id, (k = { slot: spec.slot, made: spec.make(body()) }))
  }
  return k
}
const coverer = (id: string, made?: Values) => {
  let c = covers.get(id)
  if (!c) {
    const k = find(id, made)
    if (!k) return null
    covers.set(id, (c = coverOf(k.slot, k.made)))
  }
  return c
}
export const specFrom = (values: Values, id: string): Spec => specOf(settled(engine, fitAll(engine.rows, values)), { id })

let newest = 0
/** Does an order, giving out each parcel as it is ready. A newer order stops it between two steps (`breathe` lets it in). */
export async function sew(o: Order, give: (p: Parcel) => void, breathe: () => Promise<void>) {
  newest = Math.max(newest, o.n)
  const t0 = performance.now()
  const ms = () => Math.round(performance.now() - t0)
  const stale = async () => {
    await breathe()
    return o.n < newest
  }
  try {
    await ready
    const s = body()
    if (o.values) {
      const spec = specFrom(o.values, o.id)
      known.set(o.id, { slot: spec.slot, made: spec.make(s), mine: true })
      covers.delete(o.id)
    }
    const mine = known.get(o.id) ?? (o.made?.[o.id] ? find(o.id, o.made[o.id]) : null)
    if (!mine) throw new Error(`${o.id} was not sewn here`)
    if (await stale()) return
    // (what is hidden under it does not change between the draft and the real one)
    const over: Over = {}
    for (const q of o.inner) {
      const v = coverer(o.id)?.(q.slot, q.part as PartData)
      if (v) over[q.id] = v
      if (await stale()) return
    }
    const under = async (part: PartData): Promise<Record<string, Over> | null> => {
      const out: Record<string, Over> = {}
      for (const id of o.outer) {
        const v = coverer(id, o.made?.[id])?.(mine.slot, part)
        if (v) out[id] = { [o.id]: v }
        if (await stale()) return null
      }
      return out
    }
    for (const coarse of o.values ? (o.draft ? [1.8, 1] : [1]) : mine.part ? [0] : [1]) {
      let bytes: ArrayBuffer | undefined
      if (coarse) {
        const b = partFile(o.id, mine.slot, mine.made, s, coarse)
        mine.part = readPart(b.slice().buffer as ArrayBuffer)
        bytes = b.buffer as ArrayBuffer
        if (await stale()) return
      }
      // (a neighbour over it that was never met takes a second or two to measure: the draft does not wait for that)
      const u = coarse > 1 && o.outer.some((id) => !covers.has(id)) ? {} : await under(mine.part!)
      if (!u) return
      give({ n: o.n, id: o.id, done: coarse <= 1, bytes, over, under: u, ms: ms() })
      if (await stale()) return
    }
  } catch (x) {
    give({ n: o.n, id: o.id, done: true, ms: ms(), wrong: x instanceof Error ? x.message : String(x) })
  }
}
/** Everything that is slow the first time, done before anyone asks. */
export async function warm() {
  await ready
  body()
}
