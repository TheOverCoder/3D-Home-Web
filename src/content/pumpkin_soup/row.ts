import type { GoodRow } from '../types'

// Pumpkins with a splash of the juicer's juice, served in the shell: ten minutes.
export const row: GoodRow = {
  kind: 'good',
  name: 'pumpkin soup',
  plural: 'pumpkin soups',
  machine: 'soups',
  needs: { pumpkin: 4, juice: 1, milk: 2 },
  seconds: 10 * 60,
  price: 218,
  maxAsk: 1,
  level: 42,
  colour: '#f08a24',
  weight: 1388,
}
