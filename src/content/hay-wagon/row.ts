import type { DecorationRow } from '../types'

// The landmark of the late farm's yard: an old hay wagon, still loaded.
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Hay wagon',
  set: 'yard',
  price: 390,
  level: 35,
  paint: 'wagon',
  feet: { hx: 1.35, hz: 0.65 },
  body: { box: [1.0, 0.6, 0.55] },
  weight: 684,
}
