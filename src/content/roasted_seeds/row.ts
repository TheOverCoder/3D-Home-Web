import type { GoodRow } from '../types'

// The nut roaster's first, for the sunflowers of an hour that nothing was made of: eight minutes over the embers.
export const row: GoodRow = {
  kind: 'good',
  name: 'cone of seeds',
  plural: 'cones of seeds',
  machine: 'roaster',
  needs: { sunflower: 2 },
  seconds: 8 * 60,
  price: 132,
  maxAsk: 1,
  level: 14,
  colour: '#4a4038',
  weight: 2520,
}
