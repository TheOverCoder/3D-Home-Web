import type { GoodRow } from '../types'

// The potatoes' own dish: baked whole in the oven, split and filled with cream, eight minutes.
export const row: GoodRow = {
  kind: 'good',
  name: 'baked potato',
  plural: 'baked potatoes',
  machine: 'oven',
  needs: { potato: 3, milk: 1 },
  seconds: 8 * 60,
  price: 110,
  maxAsk: 1,
  level: 13,
  cake: { top: '#f7ecd0', dots: '#5f9a45' },
  colour: '#b5803f',
  weight: 2860,
}
