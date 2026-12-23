import type { GoodRow } from '../types'

// The same dough and milk under the wild country's mushrooms.
export const row: GoodRow = {
  kind: 'good',
  name: 'mushroom pizza',
  plural: 'mushroom pizzas',
  machine: 'pizzas',
  needs: { flour: 2, yeast: 1, milk: 4, mushroom: 4 },
  seconds: 10 * 60,
  price: 247,
  maxAsk: 1,
  level: 46,
  colour: '#e9d3a4',
  weight: 2020,
}
