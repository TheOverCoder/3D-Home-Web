import type { DecorationRow } from '../types'

// The trophy of level 50: a golden hen on a stone plinth, a golden egg before her.
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Golden hen',
  set: 'yard',
  price: 400,
  level: 50,
  feet: { hx: 0.52, hz: 0.52 },
  body: { box: [0.46, 0.75, 0.46] },
  weight: 680,
}
