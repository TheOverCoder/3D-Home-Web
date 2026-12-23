import type { DecorationRow } from '../types'

// Amnon the fiddler’s: an old gramophone with flowers in its horn. It comes with the last of their wishes (src/farm/village/amnon.ts).
export const row: DecorationRow = {
  kind: 'decoration',
  name: 'Blooming gramophone',
  set: 'plants',
  given: true,
  price: 900,
  level: 1,
  feet: { hx: 0.38, hz: 0.43 },
  body: { box: [0.3, 0.7, 0.3] },
  weight: 600,
}
