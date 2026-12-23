import type { DecorationRow } from '../types'

// Naomi the herbalist’s: a spiral wall of field stones with herbs up it. It comes with the last of their wishes (src/farm/village/naomi.ts).
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Herb spiral',
  set: 'plants',
  given: true,
  price: 900,
  level: 1,
  feet: { hx: 0.8, hz: 0.8 },
  body: { post: [0.45, 0.75] },
  weight: 592,
}
