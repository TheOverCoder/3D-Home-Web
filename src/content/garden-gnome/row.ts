import type { DecorationRow } from '../types'

// Keeps an eye on the beds while you are away.
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Garden gnome',
  set: 'yard',
  price: 220,
  level: 23,
  paint: 'hat',
  feet: { hx: 0.32, hz: 0.3 },
  body: { post: [0.45, 0.22] },
  weight: 870,
}
