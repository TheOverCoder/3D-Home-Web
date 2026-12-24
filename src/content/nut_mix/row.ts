import type { GoodRow } from '../types'

// The roaster's best: seeds, corn and peanuts together, glazed with the hive's honey.
export const row: GoodRow = {
  kind: 'good',
  name: 'nut mix',
  plural: 'nut mixes',
  machine: 'roaster',
  needs: { peanut: 4, sunflower: 1, corn: 2, honey: 1 },
  seconds: 12 * 60,
  price: 181,
  maxAsk: 1,
  level: 27,
  colour: '#d08b3c',
  weight: 2988,
}
