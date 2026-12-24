import type { DecorationRow } from '../types'

// Three jars of warm light on a crooked post, for the paths at night.
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Jar lights',
  set: 'lights',
  price: 250,
  level: 29,
  light: { y: 1.3, intensity: 10, distance: 7, weight: 0.7, colour: 0xffd28a, pool: 1.7 },
  feet: { hx: 0.36, hz: 0.3 },
  body: { post: [0.85, 0.07] },
  weight: 570,
}
