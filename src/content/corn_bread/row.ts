import type { GoodRow } from '../types'

// The bed's corn, raised by the yeast shelf's jar, into the oven: five minutes, for while you are there (a late cake
// takes most of an hour, for the night). No butter in it: the dairy's every pat is asked for already.
export const row: GoodRow = {
  kind: 'good',
  name: 'corn bread',
  plural: 'corn breads',
  machine: 'oven',
  needs: { corn: 4, yeast: 1, egg: 2, milk: 1 },
  seconds: 5 * 60,
  price: 185,
  maxAsk: 1,
  level: 34,
  cake: { top: '#eba52f', dots: '#fff0a8' },
  colour: '#f0b33a',
  weight: 1312,
}
