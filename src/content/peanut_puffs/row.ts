import type { GoodRow } from '../types'

// Curved sticks of puffed cornmeal with peanuts in them: the same mouth, another plate.
export const row: GoodRow = {
  kind: 'good',
  name: 'peanut puff',
  plural: 'peanut puffs',
  machine: 'snacks',
  needs: { cornmeal: 3, peanut: 3 },
  seconds: 6 * 60,
  price: 102,
  maxAsk: 1,
  level: 16,
  colour: '#dfa65a',
  weight: 2016,
}
