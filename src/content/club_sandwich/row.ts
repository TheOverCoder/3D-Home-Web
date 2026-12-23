import type { GoodRow } from '../types'

// The sandwich bar's second: the oven's corn bread and the salad bar's egg salad with tomato, three slices high. Five minutes, of
// quick makings all the way down (the egg sandwich waits an hour for its loaf).
export const row: GoodRow = {
  kind: 'good',
  name: 'club sandwich',
  plural: 'club sandwiches',
  machine: 'sandwiches',
  needs: { corn_bread: 1, egg_salad: 1, tomato: 3 },
  seconds: 5 * 60,
  price: 374,
  maxAsk: 1,
  level: 37,
  colour: '#f0a63a',
  weight: 1928,
}
