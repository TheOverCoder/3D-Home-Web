import { expect, test } from 'vitest'
import { FACE, VIEW, viewFor } from './fitting'

test('a view is of the same place on a child and on a tall person as on the model', () => {
  const head = 1.5
  const on = (tall: number, at: number) => viewFor(VIEW.glasses!, tall, at)
  // (the model: as it was told)
  expect(viewFor(VIEW.glasses!, 1.74, head)).toEqual([0.3, 1.62, expect.closeTo(0.32, 5), 0])
  // what is on the head is as far over the head's joint on anybody, and a child's head fills as much of the picture
  expect(on(1.2, 1.0)[1]).toBeCloseTo(1.12)
  expect(on(1.2, 1.0)[2]).toBeGreaterThan(0.32 * 0.75)
  expect(viewFor(FACE, 2, 1.75)[1]).toBeCloseTo(1.85)
  // the rest goes by how tall they are
  expect(viewFor(VIEW.shoes!, 0.87, 0.7)[1]).toBeCloseTo(0.05)
})
