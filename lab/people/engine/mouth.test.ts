import { expect, it } from 'vitest'
import { BITE, FACE_Z, FEATURES, featuresAt, isInner, LOW_BITE, MOUTH, MOVES, movesAt, TONGUE, type Feature, type Move } from './faceFields'
import { LIMIT } from './recipe'

// What is in a mouth goes with the mouth: these read the fields alone, with no head baked.

const feature = (f: Feature, x: number, y: number, z: number, part: Parameters<typeof featuresAt>[3]) => {
  const out = new Float32Array(FEATURES.length * 3)
  featuresAt(x, y, z, part, out)
  return Array.from(out.slice(FEATURES.indexOf(f) * 3, FEATURES.indexOf(f) * 3 + 3))
}
const move = (m: Move, x: number, y: number, z: number, part: Parameters<typeof movesAt>[3]) => {
  const out = new Float32Array(MOVES.length * 3)
  movesAt(x, y, z, part, out)
  return Array.from(out.slice(MOVES.indexOf(m) * 3, MOVES.indexOf(m) * 3 + 3))
}
const INNER = ['teeth', 'jaw', 'tongue'] as const

it('a mouth made wider has wider teeth and a wider tongue: none of them stays as it was', () => {
  for (const part of INNER) {
    expect(isInner(part)).toBe(true)
    for (const x of [0.008, 0.016, 0.024]) {
      const lip = feature('lipsWide', x, MOUTH.y, FACE_Z, 'skin')[0]
      expect(lip).toBeGreaterThan(0.3 * x)
      expect(feature('lipsWide', x, MOUTH.y - 0.004, FACE_Z - 0.01, part)[0]).toBeCloseTo(lip, 3)
    }
  }
})
it('what only the lips are made of moves nothing behind them', () => {
  for (const part of INNER) for (const f of ['lipsFull', 'lipTop', 'lipLow', 'noseWide', 'cheek'] as const) expect(feature(f, 0.01, MOUTH.y, FACE_Z - 0.01, part)).toEqual([0, 0, 0])
})
it('the upper teeth stay with the skull, the lower ones and the tongue go down with the jaw', () => {
  const at = (p: (typeof INNER)[number]) => move('open', 0.005, MOUTH.y, FACE_Z - 0.01, p)[1]
  expect(at('teeth')).toBe(0)
  expect(at('jaw')).toBeLessThan(-0.01)
  expect(at('tongue')).toBeLessThan(-0.01)
  // and apart, closed: the lower row is under the upper one
  expect(LOW_BITE.edge).toBeLessThan(BITE.edge)
})
it('with the lips together everything is further in than they are, the longest tongue too', () => {
  for (const part of INNER) expect(move('shut', 0.005, MOUTH.y, FACE_Z - 0.01, part)[2]).toBeLessThan(-0.005)
  const tip = FACE_Z + TONGUE.tip
  const long = feature('tongueLong', 0, MOUTH.y + TONGUE.y, tip, 'tongue')[2] * LIMIT.tongueLong[1]
  expect(tip + long + move('shut', 0, MOUTH.y + TONGUE.y, tip, 'tongue')[2]).toBeLessThan(FACE_Z)
})
it('a tongue put out goes past the lips and over the lower one', () => {
  const tip = FACE_Z + TONGUE.tip
  const [, up, out] = move('tongue', 0, MOUTH.y + TONGUE.y, tip, 'tongue')
  expect(tip + out).toBeGreaterThan(FACE_Z + 0.012)
  expect(up).toBeGreaterThan(0.005)
  // (its root stays in the throat)
  expect(Math.abs(move('tongue', 0, MOUTH.y + TONGUE.y, tip - TONGUE.long * 2, 'tongue')[2])).toBeLessThan(0.001)
})
