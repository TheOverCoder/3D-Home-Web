import { ALL } from './events'

// A stand-in for the television's rows, for the tests and the pictures of rooms only: the real ones are pack tv's
// (../packs/tv/rows.ts). When that pack is joined this file goes, and `ROWS` here is `ALL`.

export const ROWS = {
  ...ALL,
  offers: [
    ...ALL.offers,
    { id: 'tv-try', act: 'sit-back', by: ['tv'], need: 'fun', gives: 0.6, secs: [40, 110], sign: { picture: 'look' }, why: 'טלוויזיה', roof: true },
    { id: 'tv-rest-try', act: 'sit-back', by: ['tv'], need: 'rest', gives: 0.6, secs: [40, 110], sign: { picture: 'look' }, why: 'טלוויזיה', roof: true },
  ],
} as typeof ALL
