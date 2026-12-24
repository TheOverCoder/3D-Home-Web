import type { DecorationRow } from '../types'

// An old barrow that retired into a flower bed.
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Flower barrow',
  set: 'plants',
  price: 240,
  level: 18,
  paint: 'wood',
  feet: { hx: 0.42, hz: 0.85 },
  body: { box: [0.32, 0.4, 0.6] },
  weight: 716,
}
