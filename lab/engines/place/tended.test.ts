import { expect, test } from 'vitest'
import { began, cared, CARE, things } from '../../../src/life/care'
import { DAY } from '../../../src/life/rows'
import { begin, livesIn, town, write } from '../page/joins'
import { caresOf } from '../../../src/life/care'
import { keepNow, stateOf } from './keep'
import { found, sameKept, tended, undone } from './tended'

const all = <T>(g: Generator<unknown, T>): T => {
  for (;;) {
    const r = g.next()
    if (r.done) return r.value
  }
}
/** A town with its five, that was left. */
function left() {
  for (let n = 1; ; n++) {
    const plan = all(town(n))
    const w = all(livesIn(n, plan, 5))
    if (typeof w !== 'string') return { n, plan, world: { ...w, left: found(things(w), n) } }
  }
}
const { n, plan, world } = left()

test('found badly kept, every thing of it, and the same again', () => {
  const l = Object.values(world.left)
  expect(Math.min(...l)).toBeGreaterThanOrEqual(0.55)
  expect(Math.max(...l)).toBeLessThanOrEqual(0.9)
  expect(found(things(world), n)).toEqual(world.left)
})
test('its people mend it: in four days it is plainly better, no thing worse, and what was not touched is not made again', { timeout: 60_000 }, () => {
  const first = keepNow(plan, tended(plan, began(world), 0.35), n)
  let s = begin(world)
  const seen = [undone(began(world))]
  for (let d = 1; d <= 4; d++) {
    while (s.until < d * DAY) s = write(world, s, s.until + DAY / 8)
    seen.push(undone(caresOf(world, s, d * DAY)))
  }
  console.log(seen.map((v) => v.toFixed(2)).join(' '))
  for (let k = 1; k < seen.length; k++) expect(seen[k]).toBeLessThan(seen[k - 1])
  expect(seen[4]).toBeLessThan(seen[0] * 0.75)
  const kept = tended(first, caresOf(world, s, 4 * DAY), 0.35)
  expect(sameKept(first.kept, kept)).toBe(false)
  const now = keepNow(first, kept, n)
  for (const [k, i] of now.items.entries()) if (JSON.stringify(stateOf(first.kept!, k)) === JSON.stringify(stateOf(kept, k))) expect(i).toBe(first.items[k])
})
test('looked after by nobody it goes down again, as far as mild', () => {
  const s = begin(world)
  const well = Object.fromEntries(things(world).map((t) => [t, 0]))
  const later = cared(world, { lists: Object.fromEntries(world.people.map((p) => [p.id, []])), notes: [] } as unknown as typeof s, well, 0, 20 * DAY)
  expect(Math.max(...Object.values(later))).toBeLessThanOrEqual(CARE.mild + 1e-9)
})
