import type { GoodRow } from '../types'

// The juicer's second bottle: a whole tree's oranges and a little sugar (no lemon juice in it: the cask and the buyers want all of that).
export const row: GoodRow = {
  kind: 'good',
  name: 'orange juice',
  plural: 'orange juices',
  machine: 'juicer',
  needs: { orange: 8, sugar: 2 },
  seconds: 3 * 60,
  price: 93,
  maxAsk: 2,
  level: 33,
  colour: '#f98412',
  weight: 1664,
}
