import type { DecorationRow } from '../types'

// The caravan's own big lantern: the desert's fifth piece, for a challenge finished whole (src/farm/wilds.ts, DESERT_PIECES).
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Brass lantern',
  set: 'lights',
  given: true,
  price: 800,
  level: 1,
  feet: { hx: 0.3, hz: 0.3 },
  body: { post: [0.5, 0.25] },
  light: { y: 0.55, intensity: 9, distance: 7, weight: 0.7, colour: 0xffb054, pool: 1.7 },
  weight: 400,
}
