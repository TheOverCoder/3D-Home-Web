import type { GoodRow } from '../types'

// What the beds give at their best, corn and tomato, on the same dough and milk: twelve minutes.
export const row: GoodRow = {
  kind: 'good',
  name: 'harvest pizza',
  plural: 'harvest pizzas',
  machine: 'pizzas',
  needs: { flour: 2, yeast: 1, milk: 4, corn: 4, tomato: 6 },
  seconds: 12 * 60,
  price: 246,
  maxAsk: 1,
  level: 48,
  colour: '#d8432a',
  weight: 2330,
}
