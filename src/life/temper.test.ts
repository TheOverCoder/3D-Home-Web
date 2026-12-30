import { expect, test } from 'vitest'
import { CHARACTERS, howOf, PLAIN_TEMPER, temperOf, type Temper } from './temper'

const all = Object.values(CHARACTERS).map((c): Temper => c.temper)

test('one’s own: the same for the same seed, others for others, never past the ends', () => {
  const warm = { temper: [-0.1, 0.35, -0.1, -0.5] as Temper }
  expect(temperOf([warm], 7)).toEqual(temperOf([warm], 7))
  expect(temperOf([warm], 8)).not.toEqual(temperOf([warm], 7))
  // (the traits lead: the dice only colour them)
  for (let s = 0; s < 200; s++) expect(temperOf([warm, warm], s)[3]).toBeLessThan(-0.5)
  for (const v of [...temperOf([warm, warm, warm, warm], 3), ...all.flat()]) expect(Math.abs(v)).toBeLessThanOrEqual(1)
})
test('nobody in particular adds nothing', () => {
  const how = howOf(PLAIN_TEMPER)
  expect([...Object.values(how.walk), ...Object.values(how.act)].filter((v) => v !== 0)).toEqual([])
})
test('every whole character is told from every other', () => {
  for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) expect(Math.hypot(...a.map((v, k) => v - b[k]))).toBeGreaterThan(0.7)
})
test('a fighter and a romantic do everything otherwise', () => {
  const [f, r] = [howOf(CHARACTERS.fighter.temper), howOf(CHARACTERS.romantic.temper)]
  expect(f.act.pace - r.act.pace).toBeGreaterThan(0.4)
  expect(r.act.reach - f.act.reach).toBeGreaterThan(0.25)
  expect(f.act.curl).toBeGreaterThan(0.4)
  expect(r.act.curl).toBeLessThan(0)
  expect(f.walk.lean! - r.walk.lean!).toBeGreaterThan(0.2)
})
