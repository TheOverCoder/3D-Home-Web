import { ALL } from './events'

// Rows to try a home's room with, for the tests and the pictures of rooms only: the brain's own rows for these sorts are
// another's work (offers.ts), and this file goes when they are there.

/** What is done in a room until the brain's own rows come (offers.ts): a seat before a television, a stove, a bed, a basin. */
export const ROWS = {
  ...ALL,
  offers: [
    ...ALL.offers,
    { id: 'tv-try', act: 'sit-back', by: ['tv'], need: 'fun', gives: 0.6, secs: [40, 110], sign: { picture: 'look' }, why: 'טלוויזיה', roof: true },
    { id: 'tv-rest-try', act: 'sit-back', by: ['tv'], need: 'rest', gives: 0.6, secs: [40, 110], sign: { picture: 'look' }, why: 'טלוויזיה', roof: true },
    { id: 'cook-try', act: 'stir', by: ['stove'], need: 'food', gives: 0.9, secs: [30, 55], sign: { picture: 'food' }, why: 'בישול', who: 'grown', roof: true },
    { id: 'nap-try', act: 'sleep-side', by: ['bedin'], need: 'rest', gives: 0.6, secs: [30, 70], sign: { picture: 'sleep' }, why: 'תנומה', roof: true },
    { id: 'wash-try', act: 'wash', by: ['basin'], need: 'work', gives: 0.2, secs: [10, 20], sign: { picture: 'water' }, why: 'ידיים', roof: true },
    { id: 'toilet-try', act: 'hips', by: ['toilet'], need: 'rest', gives: 0.3, secs: [20, 40], sign: { picture: 'think' }, why: 'שירותים', roof: true },
  ],
} as typeof ALL
