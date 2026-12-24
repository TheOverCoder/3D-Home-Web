import type { DecorationRow } from '../types'

// A little pond of the farm's own, with the frog that came with it.
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Lily pond',
  set: 'plants',
  price: 340,
  level: 25,
  feet: { hx: 1.05, hz: 0.9 },
  body: { post: [0.12, 0.8] },
  weight: 1371,
}
