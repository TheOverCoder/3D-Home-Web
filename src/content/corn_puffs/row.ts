import type { GoodRow } from '../types'

// The snack maker's first: cornmeal heated, pressed and puffed out of a round mouth into light balls, nothing added.
export const row: GoodRow = {
  kind: 'good',
  name: 'corn puff',
  plural: 'corn puffs',
  machine: 'snacks',
  needs: { cornmeal: 3 },
  seconds: 5 * 60,
  price: 77,
  maxAsk: 2,
  level: 15,
  colour: '#f5cf52',
  weight: 1576,
}
