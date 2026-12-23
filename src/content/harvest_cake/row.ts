import type { GoodRow } from '../types'

// The farm's crowning cake and its dearest good: three of the oven's own strawberry cakes for its tiers, the kettle's cherry
// jam between them, the cask's vinegar to raise it. Three minutes, once its parts are there.
export const row: GoodRow = {
  kind: 'good',
  name: 'harvest cake',
  plural: 'harvest cakes',
  machine: 'oven',
  needs: { strawberry_cake: 3, cherry_jam: 1, vinegar: 1 },
  seconds: 3 * 60,
  price: 587,
  maxAsk: 1,
  level: 50,
  cake: { top: '#fff1d2', dots: '#e8a02c' },
  colour: '#f0b440',
  weight: 2349,
}
