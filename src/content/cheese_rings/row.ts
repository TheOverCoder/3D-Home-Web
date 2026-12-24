import type { GoodRow } from '../types'

// The third plate of the snack maker, a ring, and milk for the cheese on it (as much as a cheese takes, but not the dairy's
// hour, as in the pizzas).
export const row: GoodRow = {
  kind: 'good',
  name: 'cheese ring',
  plural: 'cheese rings',
  machine: 'snacks',
  needs: { cornmeal: 4, milk: 4 },
  seconds: 8 * 60,
  price: 112,
  maxAsk: 1,
  level: 24,
  colour: '#f39a1f',
  weight: 2136,
}
