import type { CropRow } from '../types'

// A long crop (four hours): for while you are away, one soak of its seeds lasts its whole growing.
export const row: CropRow = {
  kind: 'crop',
  name: 'melon',
  plural: 'melons',
  after: 'potato',
  seedCost: 15,
  growSeconds: 4 * 3600,
  yield: 2,
  price: 58,
  water: 1,
  season: 'summer',
  bed: { cols: 2, rows: 1, dx: 0.78, dz: 0 },
  level: 9,
  colour: '#fff1bd',
  weight: 1204,
}
