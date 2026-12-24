import type { GoodRow } from '../types'

// The bed's corn off the cob and into the drum: a crunchy snack of four minutes.
export const row: GoodRow = {
  kind: 'good',
  name: 'cone of corn',
  plural: 'cones of corn',
  machine: 'roaster',
  needs: { corn: 4 },
  seconds: 4 * 60,
  price: 72,
  maxAsk: 2,
  level: 17,
  colour: '#e8a92a',
  weight: 2392,
}
