import type { DecorationRow } from '../types'

// The yard's proudest piece: a round stone fountain of two bowls, its water still.
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Stone fountain',
  set: 'yard',
  price: 400,
  level: 40,
  paint: 'stone',
  feet: { hx: 0.98, hz: 0.98 },
  body: { post: [0.6, 0.92] },
  weight: 650,
}
