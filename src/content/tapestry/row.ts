import type { GoodRow } from '../types'

// The loom's finest: the farm itself in cloth and wool, dyed with blueberries, woven in minutes while you are there (the
// quilt and the blanket take hours, for the night; so would cotton, eight hours in its bed).
export const row: GoodRow = {
  kind: 'good',
  name: 'tapestry',
  plural: 'tapestries',
  machine: 'loom',
  needs: { cloth: 6, wool: 2, blueberry: 4 },
  seconds: 4 * 60,
  price: 160,
  maxAsk: 1,
  level: 49,
  colour: '#d8a53a',
  weight: 784,
}
