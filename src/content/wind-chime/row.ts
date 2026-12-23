import type { DecorationRow } from '../types'

export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Wind chime',
  set: 'yard',
  price: 380,
  level: 45,
  paint: 'wood', // (its roof)
  feet: { hx: 0.45, hz: 0.4 },
  body: { box: [0.4, 1.3, 0.14] },
  weight: 574,
}
