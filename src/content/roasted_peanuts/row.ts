import type { GoodRow } from '../types'

// Peanuts in their shells, five minutes over the embers.
export const row: GoodRow = {
  kind: 'good',
  name: 'cone of peanuts',
  plural: 'cones of peanuts',
  machine: 'roaster',
  needs: { peanut: 4 },
  seconds: 5 * 60,
  price: 81,
  maxAsk: 2,
  level: 16,
  colour: '#c98f4c',
  weight: 2680,
}
