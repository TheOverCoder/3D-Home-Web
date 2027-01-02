import { expect, it } from 'vitest'
import { blowOf, blownOf, columnOf, fallsAt, FLAT, G, keptInAir, limitOf, partsOf, sheetKeeps, sinks, slides, stiffOf, together } from './formulas'

// Each formula against what the book gives for a case that can be worked out by hand, or against the same thing reckoned in
// very small steps from the forces alone.

it('in the air: a fall ends at the speed the book gives', () => {
  const [kg, area] = [0.005, 0.01]
  let v = 0
  for (let t = 0; t < 20; t += 1 / 120) v = (v + G / 120) * keptInAir(kg, area, v, 1 / 120)
  expect(v).toBeCloseTo(fallsAt(kg, area), 1)
})
it('a sheet hung in a wind leans till tan = ½·ρ·C·v² / (weight of a square metre): light cloth far, heavy cloth little', () => {
  for (const [heavy, wind] of [
    [0.09, 1],
    [0.15, 2],
    [0.35, 2],
    [0.35, 4],
  ] as const) {
    // prettier-ignore
    const long = 0.5
    let [a, w] = [0, 0]
    const h = 1 / 240
    // (a stiff sheet on a line: what goes through its face is the wind's part across it less its own way)
    for (let t = 0; t < 30; t += h) {
      const through = wind * Math.cos(a) - w * long * 0.5
      const gone = through * (1 - sheetKeeps(heavy, Math.hypot(wind, w * long * 0.5), h))
      w = (w + ((gone - G * Math.sin(a) * h) * 1.5) / long) * 0.99
      a += w * h
    }
    expect(Math.tan(a) / ((0.5 * 1.2 * FLAT * wind * wind) / (heavy * G))).toBeCloseTo(1, 1)
  }
})
it('a wet sheet, twice as heavy, falls flat √2 times as fast', () => {
  const end = (heavy: number) => {
    let v = 0
    for (let t = 0; t < 20; t += 1 / 240) v = (v + G / 240) * sheetKeeps(heavy, v, 1 / 240)
    return v
  }
  expect(end(0.15)).toBeCloseTo(fallsAt(0.15, 1, FLAT), 1)
  expect(end(0.3) / end(0.15)).toBeCloseTo(Math.SQRT2, 1)
})
it('a thing that lands on a spring presses as hard as the same fall in tiny steps', () => {
  for (const [kg, speed, stiff] of [
    [0.35, 4, 20000],
    [20, 3, 9000],
    [1, 0, 5000],
  ] as const) {
    // (m·a = m·g − k·x, from the first touch until it turns)
    let [x, v, most] = [0, speed, 0]
    const h = 1e-6
    do {
      v += (G - (stiff * x) / kg) * h
      x += v * h
      most = Math.max(most, stiff * x)
    } while (v > 0)
    expect(blowOf(kg, speed, stiff, kg) / most).toBeCloseTo(1, 2)
  }
})
it('laid down it sinks by Hooke, and two soft things in a row are softer than each', () => {
  expect(sinks(20, 10000)).toBeCloseTo(0.0196, 4)
  expect(stiffOf(10000, 10000)).toBe(5000)
  expect(stiffOf(1e9, 300)).toBeCloseTo(300, 2)
})
it('a cushion gives by its size: twice as thick twice as much, and as another engine has it', () => {
  // (k = E·A / L when all of it is pressed)
  expect(columnOf(2e4, 0.04, 0.04, 0.2)).toBeCloseTo((2e4 * 0.04) / 0.2, 6)
  expect(columnOf(2e4, 0.04, 0.04, 0.4)).toBeCloseTo(2000, 6)
  // (MuJoCo 4.2.0, a block of 70 x 20 x 56 cm, 20 kPa, its solid in 8 x 5 x 7 places: how far so many newtons on so much of it
  // press it in, metres. Pressed far it gives more than Hooke says, by the tenth; that is left out here)
  for (const [area, N, sunk] of [
    [0.392, 100, 0.00261],
    [0.392, 400, 0.01113],
    [0.056, 50, 0.0044],
    [0.056, 150, 0.01477],
  ])
    expect(N / columnOf(2e4, area, 0.392, 0.2) / sunk, `${N} N on ${area} m²`).toSatisfy((q: number) => Math.abs(q - 1) < 0.12)
})
it('a ball full of air is as hard as its air', () => {
  // (a cap so deep of a ball of 11 cm is so wide: F = p·π·a², a² = 2Rx − x²)
  const x = 0.002
  expect(blownOf(0.11, 8e4) * x).toBeCloseTo(8e4 * Math.PI * (2 * 0.11 * x - x * x), -1)
})
it('two that meet move by their weight: the light one most', () => {
  expect(together(1, 1)).toBe(0.5)
  expect(together(1, 1e9)).toBeCloseTo(1, 6)
})
it('it slides as far as its speed squared over twice the grip', () => {
  expect(slides(1, 0.4)).toBeCloseTo(0.127, 3)
  expect(slides(2, 0.4) / slides(1, 0.4)).toBeCloseTo(4, 6)
})
it('a harder matter holds more, and fast things are stepped finer', () => {
  for (let h = 1; h < 9; h++) expect(limitOf(h + 1)).toBeGreaterThan(limitOf(h))
  expect([partsOf(0.001, 0.02), partsOf(0.05, 0.02), partsOf(9, 0.02)]).toEqual([1, 3, 8])
})
