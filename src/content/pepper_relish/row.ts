import type { GoodRow } from '../types'

export const row: GoodRow = {
  kind: 'good',
  name: 'pepper relish',
  plural: 'pepper relishes',
  machine: 'pickler',
  needs: { pepper: 6, cucumber: 4, sugar: 2 },
  seconds: 7 * 60,
  price: 130,
  maxAsk: 1,
  level: 40,
  colour: '#e8452a',
  weight: 1872,
}
