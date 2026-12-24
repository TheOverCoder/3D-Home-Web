import type { DecorationRow } from '../types'

// A small painted house on a post, and the one who lives in it.
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Bird house',
  set: 'yard',
  price: 180,
  level: 19,
  paint: 'house',
  feet: { hx: 0.3, hz: 0.3 },
  body: { post: [0.85, 0.08] },
  weight: 506,
}
