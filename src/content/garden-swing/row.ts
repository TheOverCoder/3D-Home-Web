import type { DecorationRow } from '../types'

// Shimon the joiner’s: a swing seat for two under a shingled roof. It comes with the last of their wishes (src/farm/village/shimon.ts).
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Garden swing',
  set: 'yard',
  given: true,
  price: 900,
  level: 1,
  feet: { hx: 1.13, hz: 0.61 },
  body: { box: [1.0, 1.1, 0.5] },
  weight: 540,
}
