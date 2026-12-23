import type { GoodRow } from '../types'

// The dairy's cheese and butter into the oven: forty minutes, a second making. A night's making: no queue of twelve brings
// more by the morning.
export const row: GoodRow = {
  kind: 'good',
  name: 'cheesecake',
  plural: 'cheesecakes',
  after: 'raspberry_jam',
  machine: 'oven',
  needs: { cheese: 1, butter: 1, egg: 2, sugar: 1 },
  seconds: 40 * 60,
  price: 404,
  maxAsk: 1,
  level: 32,
  cake: { top: '#fbf1dc', dots: '#d8213a' },
  colour: '#fff1bd',
  weight: 1532,
}
