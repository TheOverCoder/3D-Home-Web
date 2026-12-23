import type { DecorationRow } from '../types'

// (no body: you walk in and out between its posts, and one body cannot say six of them)
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Gazebo',
  set: 'yard',
  price: 400,
  level: 42,
  paint: 'wood',
  feet: { hx: 1.55, hz: 1.43 },
  weight: 898,
}
