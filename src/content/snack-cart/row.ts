import type { DecorationRow } from '../types'

// A fair's cart for the snacks the lane makes, puffs heaped behind its glass.
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Snack cart',
  set: 'yard',
  price: 290,
  level: 17,
  paint: 'cart',
  feet: { hx: 0.85, hz: 0.5 },
  body: { box: [0.62, 0.9, 0.36] },
  weight: 1400,
}
