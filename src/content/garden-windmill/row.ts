import type { DecorationRow } from '../types'

// A windmill as high as a door, for the look of it.
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Garden windmill',
  set: 'yard',
  price: 360,
  level: 26,
  paint: 'cap',
  feet: { hx: 0.62, hz: 0.62 },
  body: { post: [0.95, 0.42] },
  weight: 484,
}
