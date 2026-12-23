import type { DecorationRow } from '../types'

export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Weather vane',
  set: 'yard',
  price: 280,
  level: 41,
  paint: 'post',
  feet: { hx: 0.3, hz: 0.3 },
  body: { post: [0.8, 0.12] },
  weight: 678,
}
