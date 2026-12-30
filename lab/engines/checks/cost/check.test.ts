import { expect, test } from 'vitest'
import { surprise, type Engine } from '../../base/engine'
import type { Thing } from '../../base/thing'
import furniture from '../../furniture/engine'
import { Finds } from '../shape'
import check, { SLOW, weighed } from './check'

/** the first that stands on the floor (what hangs on a wall is held by it, however high) */
const SEED = Array.from({ length: 50 }, (_, k) => k + 1).find((k) => !furniture.make(surprise(furniture, k).values, surprise(furniture, k).seed).marks?.some((m) => m.kind === 'wall'))!
const found = (more: Partial<Engine<Thing>>) => {
  const finds = new Finds(check.kinds)
  weighed(finds, { ...furniture, ...more } as Engine<Thing>, SEED)
  return finds.list()
}

test('a chair is light and whole; over its ceiling, in the air, or not made at all, it is said', () => {
  const made: unknown[] = []
  expect(found({ make: (v, seed) => (made.push(v, seed), furniture.make(v, seed)) })).toEqual([])
  // (it is the very one that `show` opens: the panel's own throw of that number)
  const r = surprise(furniture, SEED)
  expect(made).toEqual([r.values, r.seed])
  const [heavy] = found({ most: 10 })
  expect([heavy.kind, heavy.what, heavy.show]).toEqual(['heavy', furniture.title, { tab: 'thing', id: furniture.id, seed: SEED }])
  const up = (t: Thing): Thing => {
    for (const p of Object.values(t.parts)) for (let k = 1; k < p.shape.p.length; k += 3) p.shape.p[k] += 1
    return t
  }
  expect(found({ make: (v, seed) => up(furniture.make(v, seed)) }).map((f) => f.kind)).toEqual(['loose'])
  expect(found({ make: () => { throw new Error('no') } }).map((f) => [f.kind, f.raw])).toEqual([['fails', 'no']]) // prettier-ignore
})

test('what is on the screen is slow only when the page says it stayed so', () => {
  const now = (slow: boolean) => check.now!({ screen: { what: 'עולם חי', tris: 1000, draws: 9, fps: SLOW - 10, slow } }, { cards: new Map() })
  expect(now(false)).toEqual([])
  expect(now(true)[0]).toMatchObject({ kind: 'slow', what: 'עולם חי' })
})
