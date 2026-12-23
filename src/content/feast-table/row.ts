import type { DecorationRow } from '../types'

// Esther the cook’s: the table of the village’s feast, laid. It comes with the last of their wishes (src/farm/village/esther.ts).
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Feast table',
  set: 'yard',
  given: true,
  price: 900,
  level: 1,
  feet: { hx: 1.0, hz: 0.78 },
  body: { box: [0.95, 0.4, 0.7] },
  weight: 595,
}
