import type { GoodRow } from '../types'

// The pizza oven's first: a dough of flour and the yeast shelf's jar, tomato, and milk for the cheese that melts on it (as
// much milk as a cheese of the dairy's takes, but not the hour: with that hour in it nobody made it in play).
export const row: GoodRow = {
  kind: 'good',
  name: 'cheese pizza',
  plural: 'cheese pizzas',
  machine: 'pizzas',
  needs: { flour: 2, yeast: 1, milk: 4, tomato: 4 },
  seconds: 10 * 60,
  price: 208,
  maxAsk: 1,
  level: 44,
  colour: '#f2b93c',
  weight: 1336,
}
