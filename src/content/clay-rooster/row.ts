import type { DecorationRow } from '../types'

// Yosef the potter’s: the first big one out of the big kiln. It comes with the last of their wishes (src/farm/village/yosef.ts).
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Clay rooster',
  set: 'yard',
  given: true,
  price: 900,
  level: 1,
  feet: { hx: 0.24, hz: 0.49 },
  body: { box: [0.2, 0.5, 0.35] },
  weight: 598,
}
