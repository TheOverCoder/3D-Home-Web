import type { DecorationRow } from '../types'

// A bamboo torch for the evening: a flame that wavers, over a pool of its light.
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Garden torch',
  after: 'festoon',
  set: 'lights',
  price: 140,
  level: 11,
  feet: { hx: 0.2, hz: 0.2 },
  body: { post: [0.75, 0.06] },
  light: { y: 1.6, intensity: 10, distance: 7, weight: 0.7, colour: 0xff9a45, flicker: 0.22, pool: 1.6 },
  weight: 512,
}
