import type { DecorationRow } from '../types'

// Sunday lunch, laid out on the lawn.
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Picnic table',
  set: 'yard',
  price: 260,
  level: 21,
  paint: 'wood',
  feet: { hx: 0.95, hz: 0.85 },
  body: { box: [0.85, 0.4, 0.75] },
  weight: 766,
}
