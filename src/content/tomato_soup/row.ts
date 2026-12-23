import type { GoodRow } from '../types'

// The soup pot's first: the beds' tomatoes thickened with the mill's flour and milk, eight minutes. (With the dairy's
// butter in it the simulated player never made it: the dairy is busy, and its butter is asked for as it is.)
export const row: GoodRow = {
  kind: 'good',
  name: 'tomato soup',
  plural: 'tomato soups',
  machine: 'soups',
  needs: { tomato: 8, flour: 1, milk: 2 },
  seconds: 8 * 60,
  price: 100,
  maxAsk: 1,
  level: 36,
  colour: '#d8432a',
  weight: 1268,
}
