import type { CropRow } from '../types'

// A long crop (six hours): for a night or a day away, one soak of its seeds lasts its whole growing.
export const row: CropRow = {
  kind: 'crop',
  name: 'lavender bunch',
  plural: 'lavender bunches',
  seedCost: 18,
  growSeconds: 6 * 3600,
  yield: 3,
  price: 47,
  water: 1,
  season: 'summer',
  bed: { cols: 5, rows: 2, dx: 0.33, dz: 0.4 },
  level: 47,
  colour: '#8d6cc0',
  weight: 2243,
}
