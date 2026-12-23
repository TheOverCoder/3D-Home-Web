import type { GoodRow } from '../types'

// The wild country's mushrooms (two patches of them) with the dairy's butter: a reason to go through the gate.
export const row: GoodRow = {
  kind: 'good',
  name: 'mushroom soup',
  plural: 'mushroom soups',
  machine: 'soups',
  needs: { mushroom: 4, butter: 1, milk: 2 },
  seconds: 8 * 60,
  price: 218,
  maxAsk: 1,
  level: 38,
  colour: '#c9a87a',
  weight: 1460,
}
