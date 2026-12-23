import type { CropRow } from '../types'

// A quick crop of the late game (four minutes): for the pickling bench's relish, and a bed to look at.
export const row: CropRow = {
  kind: 'crop',
  name: 'sweet pepper',
  plural: 'sweet peppers',
  seedCost: 8,
  growSeconds: 240,
  yield: 4,
  price: 8,
  season: 'summer',
  bed: { cols: 3, rows: 2, dx: 0.5, dz: 0.38 },
  level: 36,
  colour: '#d92b22',
  weight: 1160,
}
