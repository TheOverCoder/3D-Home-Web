import type { GoodRow } from '../types'

// The salad bar's quick treat of the late game: a use for the orange tree and the raspberry bush. Three minutes, and none of the
// lemon juice or honey that a farm of level 31 is always short of, so it is worth making in play (npm run sim, SIM_LATE).
export const row: GoodRow = {
  kind: 'good',
  name: 'fruit salad',
  plural: 'fruit salads',
  machine: 'salads',
  needs: { strawberry: 6, raspberry: 4, orange: 2 },
  seconds: 3 * 60,
  price: 77,
  maxAsk: 1,
  level: 31,
  colour: '#f0503a',
  weight: 2172,
}
