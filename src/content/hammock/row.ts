import type { DecorationRow } from '../types'

// A striped hammock between two posts of its own.
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Hammock',
  set: 'yard',
  price: 320,
  level: 38,
  feet: { hx: 1.36, hz: 0.5 },
  body: { box: [1.28, 0.5, 0.42] },
  weight: 696,
}
