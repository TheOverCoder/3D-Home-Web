import type { Offer, Rows } from '../../life/rows'
import { AT_HOME } from '../life/rows'

// What a neighbour does on a visit to the farm (src/farm/people/dayWorld.ts lays the places out of the farm as it
// stands): rows for the living world's brain (src/life), as the strollers' are. Scenery only: nothing is taken, left,
// watered, fed or looked after — no row here has a `care`, a `takes` or a `leaves`, and the farm's stock never moves.
// All of it needs dry weather: when it rains they go home. Pure.

// prettier-ignore
const OFFERS: readonly Offer[] = [
  ...AT_HOME,
  { id: 'crops', act: 'crops', by: ['bed'], need: 'fun', gives: 0.5, secs: [18, 28], sign: { picture: 'leaf' }, why: 'מבט על מה שצומח בערוגה', dry: true },
  { id: 'pet', act: 'pet', by: ['animals'], need: 'fun', gives: 0.55, secs: [18, 28], sign: { picture: 'heart' }, why: 'יד מעל הגדר, אל החיות', dry: true },
  { id: 'sit', act: 'sit', by: ['seat'], need: 'rest', gives: 0.6, secs: [18, 30], sign: { picture: 'seat' }, why: 'מנוחה על הספסל', dry: true },
  { id: 'tend', act: 'tend', by: ['pots'], need: 'fun', gives: 0.45, secs: [14, 22], sign: { picture: 'flower' }, why: 'מבט מקרוב באדנית', dry: true },
  { id: 'post', act: 'post', by: ['board'], need: 'talk', gives: 1, secs: [12, 18], sign: { picture: 'letter' }, why: 'מבט בתיבת הדואר', dry: true },
  { id: 'about', act: 'look', by: ['grass'], need: 'rest', gives: 0.3, secs: [8, 14], sign: { picture: 'look' }, why: 'מבט סביב על החווה', dry: true },
]

export const DAY_ROWS: Rows = { offers: OFFERS, scenes: [], lives: [], traits: [], events: [] }
