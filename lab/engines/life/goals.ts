import type { Goal } from '../../../src/life/rows'
import type { TagId } from '../../../src/life/tags'

// What is done for a purpose, in steps: a thing is fetched, used, and put back. Each step is an offer or a scene of its own
// (offers.ts, scenes.ts); what only fetches or puts back is never done but here. `because` is what a tap says, of anyone.

const goal = (g: Goal & { tags: readonly TagId[] }): Goal => g
/** fetched, used, put back */
const with_ = (tool: string, does: string): Goal['steps'] => [
  { part: 'fetch', does: `${tool}-fetch` },
  { part: 'do', does },
  { part: 'back', does: `${tool}-back` },
]
export const GOALS: readonly Goal[] = [
  goal({
    id: 'bread',
    because: 'כדי שיהיה לחם טרי בדוכן',
    tags: ['cook', 'work'],
    need: 'work',
    odds: 0.65,
    steps: [
      { part: 'fetch', does: 'flour' },
      { part: 'do', does: 'knead' },
      { part: 'do', does: 'sell' },
    ],
    within: 6,
  }),
  goal({ id: 'watering', because: 'כדי שהפרחים לא יתייבשו', tags: ['garden', 'nature'], need: 'work', odds: 0.65, steps: with_('can', 'water'), within: 5 }),
  goal({ id: 'raking', because: 'כדי שיהיה נעים ללכת ברחוב', tags: ['garden', 'clean'], need: 'work', odds: 0.65, steps: with_('rake', 'leaves'), within: 5 }),
  goal({ id: 'reading', because: 'כדי לקרוא בשקט בחוץ', tags: ['read', 'rest'], need: 'rest', odds: 0.65, steps: with_('book', 'read'), within: 5 }),
  goal({ id: 'mending', because: 'כדי שהגדר תעמוד ישר', tags: ['fix', 'work'], need: 'work', odds: 0.65, steps: with_('tools', 'fence-mend'), within: 5 }),
  goal({ id: 'treat', because: 'כדי לאכול משהו טוב ביחד', tags: ['food', 'friends'], need: 'talk', odds: 0.65, steps: with_('tray', 'share'), within: 5 }),
  // (the bench stays in the shade for whoever comes by, and whoever sees it there in the afternoon brings it home)
  goal({
    id: 'shade',
    because: 'כדי לשבת יחד בצל',
    tags: ['friends', 'rest'],
    need: 'talk',
    odds: 4,
    steps: [
      { part: 'fetch', does: 'bench-move' },
      { part: 'do', does: 'bench' },
    ],
    within: 4,
  }),
  goal({ id: 'home-bench', because: 'כדי שהספסל לא יירטב בלילה', tags: ['work', 'friends'], need: 'work', odds: 3, steps: [{ part: 'back', does: 'bench-back' }], within: 3 }),
]
