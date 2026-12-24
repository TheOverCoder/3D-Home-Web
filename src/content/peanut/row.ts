import type { CropRow } from '../types'

// A quick crop of the middle game (five minutes): for the nut roaster and the snack maker.
export const row: CropRow = {
  kind: 'crop',
  name: 'peanut',
  plural: 'peanuts',
  seedCost: 6,
  growSeconds: 300,
  yield: 4,
  price: 7,
  season: 'autumn',
  bed: { cols: 3, rows: 2, dx: 0.5, dz: 0.38 },
  level: 15,
  colour: '#d9ab66',
  weight: 2844,
}
