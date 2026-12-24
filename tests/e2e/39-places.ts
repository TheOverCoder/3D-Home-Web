import { PANEL_KINDS, type Panel } from '../../src/store'
import type { Check } from './readable'

// What 39-panels opens and measures, and which of its three parts each place is in. On its own, with nothing of
// Playwright, so a unit test holds that the parts cover every place once (src/panelPlaces.test.ts).

/** The two sheets that are no kind of panel (`PANEL_KINDS`): Settings, and the house's wall screens (every screen of
 *  `SCREENS`, every section of it: a new one is measured by being there). */
export const SHEETS = ['settings', 'house screen'] as const
/** The farm's edit mode and the house's decorating. */
export const MODES = ['edit mode', 'decorating'] as const

/** A place to measure: the top of the screen (at rest, and with a toast), a kind of panel, a mode, a sheet. */
export type Place = 'top' | Panel['kind'] | (typeof MODES)[number] | (typeof SHEETS)[number]

/** Every place there is: a new kind of panel is one by being in `PANEL_KINDS`. */
export const PLACES: readonly Place[] = ['top', ...(Object.keys(PANEL_KINDS) as Panel['kind'][]), ...MODES, ...SHEETS]

/** The spec's parts, a file each (39-panels-a, -b and -c), so that each runs on a shard of its own. */
export const PARTS = ['a', 'b', 'c'] as const
export type Part = (typeof PARTS)[number]
/** A part's places: dealt one by one in turn, so a new panel falls into a part by itself. */
export const placesOf = (part: Part): Place[] => PLACES.filter((_, i) => i % PARTS.length === PARTS.indexOf(part))

/** The place a row of the table was measured at (the top gives two rows). */
export const placeOf = (row: string): string => (row.startsWith('the top') ? 'top' : row)

/** Each place's findings today, the most of either size (a panel by its kind; the top at rest, and with a toast). */
export const DEBTS: Record<string, Partial<Record<Check, number>>> = {
  // (the sheet's ✕ and the plain rows' faded words were paid in v1's last step: a 48 px hit area on every round button of
  // the sheet, an owned row's picture faded and not its words, the baskets' names at 15 px; then the order board's and
  // the wardrobe's tabs, the order card's ✕, every panel's ✕, the coop's good and the machine's level grown to 48 px; the
  // buyers' moods in the line at 13 px, words now and no longer tiny. Then every hit area that had not grown: an ::after
  // is placed from inside its box's border, so a bordered one (the tanks, the wardrobe's tabs, the swatches) reached only
  // its own edge; the goods' pictures, the shop's dots, the order board's Put in and the compass's marks had none; the
  // decoration shop's tabs lost their top margin to the house's tabs' rule, and the sheet's body clipped them; the
  // machine's level and the tool's good were under the queue's well and the coop's roof)
  // two compass marks side by side on the strip: the one drawn over its neighbour covers that one's edge
  'the top at rest': { target: 1 },
  'the top with a toast': { target: 1 },
  queue: { words: 5 },
  shop: { words: 2 },
  daily: { words: 1 },
  goals: { words: 1, goodpic: 1 },
  level: { words: 3, goodpic: 1 },
  contractor: { goodpic: 6 },
  machine: { words: 1 },
  tool: { words: 9, goodpic: 1 },
  'machine-slot': { words: 1 },
  news: { words: 2 },
  // the edit mode's shop's button 44 px tall under a finger
  'edit mode': { target: 1 },
  // decorating: the rooms' tabs at 14 px, the same shop button
  decorating: { words: 4, target: 1 },
}
