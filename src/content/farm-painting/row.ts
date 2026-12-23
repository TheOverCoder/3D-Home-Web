import type { DecorationRow } from '../types'

// Carmela the painter’s: your farm in a gold frame, on its easel. It comes with the last of their wishes (src/farm/village/carmela.ts).
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Farm painting',
  set: 'yard',
  given: true,
  price: 900,
  level: 1,
  feet: { hx: 0.64, hz: 0.43 },
  body: { box: [0.5, 0.95, 0.25] },
  weight: 372,
}
