import type { GoodRow } from '../types'

// The loom's own fleece and cloth into a scarf: three minutes, short enough to be made while you play.
export const row: GoodRow = {
  kind: 'good',
  name: 'knitted scarf',
  plural: 'knitted scarves',
  after: 'blanket',
  machine: 'loom',
  needs: { wool: 2, cloth: 3 },
  seconds: 3 * 60,
  price: 98,
  maxAsk: 2,
  level: 39,
  colour: '#c8344c',
  weight: 2068,
}
