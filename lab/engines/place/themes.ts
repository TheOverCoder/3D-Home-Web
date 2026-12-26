import type { Values } from '../base/rows'

// What each kind of place is made of: which looks of the other engines go together there, what its ground is, and what
// people do in it. A new place is a row here.

export type Doing = {
  act: string
  /** what it is done beside: a bed of earth, animals' straw, wood, the water, a wall; none: anywhere open */
  by?: 'bed' | 'wood' | 'water' | 'wall' | 'easel'
  /** how often (1 as the others) */
  odds?: number
  /** only children, only grown ones */
  who?: 'kid' | 'grown'
}
export type Theme = {
  id: string
  label: string
  /** looks of the buildings, and of what stands along lines */
  houses: string[]
  /** kinds of building that belong, over what the look gives: the first is the main one */
  kinds?: string[]
  lines: string[]
  paths: ('paved' | 'gravel' | 'stones' | 'walk' | 'earth')[]
  trees: string[]
  bushes: string[]
  flowers: string[]
  low: string[]
  stones: string[]
  /** furniture that stands outside: its look, and which */
  look: string[]
  seats: string[]
  things: string[]
  /** the ground: its two colours, and a path's */
  ground: [string, string]
  path: string
  sky: [string, string]
  /** occasion they are dressed for (lab/engines/cloth/outfit.ts) */
  dress: string[]
  doing: Doing[]
  /** what the settings start from when this is what was drawn */
  set: Partial<Record<string, Values[string] | { from: number; to: number } | { any: readonly (string | number | boolean)[] }>>
}
const from = (a: number, b: number) => ({ from: a, to: b })
const TALK: Doing[] = [{ act: 'wave' }, { act: 'think' }, { act: 'fold', who: 'grown' }, { act: 'hips' }, { act: 'stretch', odds: 0.5 }, { act: 'carry-flowers', odds: 0.6 }]
const KIDS: Doing[] = [
  { act: 'jump', who: 'kid', odds: 2 },
  { act: 'silly', who: 'kid' },
  { act: 'cheer', who: 'kid' },
  { act: 'hop', who: 'kid' },
  { act: 'balance', who: 'kid' },
]
const YARD: Doing[] = [
  { act: 'hoe', by: 'bed', odds: 2, who: 'grown' },
  { act: 'water', by: 'bed', odds: 2 },
  { act: 'rake', by: 'bed' },
  { act: 'dig', by: 'bed', who: 'grown' },
  { act: 'plant', by: 'bed' },
  { act: 'pick-low', by: 'bed' },
  { act: 'sweep', by: 'wall' },
  { act: 'carry' },
  { act: 'carry-crate', who: 'grown' },
]
const MOUTH = ['round-stone', 'rock-group', 'pebbles', 'boulder']
export const THEMES: readonly Theme[] = [
  {
    id: 'farm', label: 'חצר של חווה', houses: ['farm', 'mills'], kinds: ['house', 'barn', 'silo', 'shed', 'green', 'dove', 'mill'], lines: ['farm'], paths: ['earth', 'gravel'],
    trees: ['oak', 'apple', 'poplar', 'sycamore', 'cherry'], bushes: ['round-bush', 'wild-bush', 'blueberry', 'lavender-bush'], flowers: ['sunflowers', 'daisies', 'poppies'], low: ['tuft', 'meadow', 'wheat', 'dry'], stones: MOUTH,
    look: ['rustic'], seats: ['bench', 'stool'], things: ['crates', 'trunk', 'basket'], ground: ['#86a552', '#a3b765'], path: '#c9a878', sky: ['#a9cfe0', '#e8efdc'],
    dress: ['work', 'garden', 'harvest'], doing: [...YARD, { act: 'hay', by: 'wood', who: 'grown' }, { act: 'feed' }, { act: 'chop', by: 'wood', who: 'grown' }, ...KIDS], set: { houses: from(2, 4), trees: from(0.4, 0.8), people: from(3, 6), beds: true, water: { any: [false, false, true] } },
  },
  {
    id: 'south', label: 'כפר ים תיכוני', houses: ['south'], lines: ['south'], paths: ['paved', 'gravel'],
    trees: ['olive', 'cypress', 'umbrella', 'orange', 'almond', 'sycamore'], bushes: ['oleander', 'rosemary', 'lavender-bush'], flowers: ['anemones', 'poppies', 'irises'], low: ['dry', 'tuft'], stones: ['boulder', 'slabs', 'rock-group'],
    look: ['mediterranean', 'rustic'], seats: ['round', 'bench'], things: ['urn', 'crates', 'plant', 'menu'], ground: ['#b6b06a', '#cdbd80'], path: '#dcc8a0', sky: ['#9fcfe8', '#f4ead2'],
    dress: ['city', 'market', 'work'], doing: [{ act: 'pick-high', by: 'wood' }, { act: 'sweep', by: 'wall' }, { act: 'carry' }, ...TALK, ...KIDS], set: { houses: from(3, 5), trees: from(0.4, 0.8), people: from(3, 6) },
  },
  {
    id: 'island', label: 'אי לבן', houses: ['island'], lines: ['sea', 'south'], paths: ['paved'],
    trees: ['olive', 'cypress', 'date', 'bougain'], bushes: ['oleander', 'rosemary', 'box-ball'], flowers: ['irises', 'roses'], low: ['dry', 'tuft'], stones: ['slabs', 'boulder'],
    look: ['mediterranean', 'scandi'], seats: ['round', 'bench'], things: ['urn', 'plant', 'menu'], ground: ['#d8cba4', '#c6bd8e'], path: '#f0e8d8', sky: ['#7fc4ea', '#eef6f6'],
    dress: ['beach', 'summer', 'market'], doing: [{ act: 'paint', by: 'easel' }, { act: 'sweep', by: 'wall' }, ...TALK, ...KIDS], set: { houses: from(3, 5), trees: from(0.2, 0.5), people: from(2, 5) },
  },
  {
    id: 'cottage', label: 'בקתה וגינת פרחים', houses: ['cottage', 'france'], kinds: ['house', 'shed', 'green', 'pav'], lines: ['cottage', 'garden'], paths: ['stones', 'gravel', 'paved'],
    trees: ['cherry', 'apple', 'birch', 'willow', 'judas'], bushes: ['rose-bush', 'hydrangea', 'box-ball', 'lavender-bush', 'topiary'], flowers: ['roses', 'tulips', 'daisies', 'lupins', 'alliums', 'bluebells', 'irises'], low: ['lawn', 'tuft'], stones: ['round-stone', 'pebbles'],
    look: ['cottage'], seats: ['round', 'bench', 'rocker'], things: ['plant', 'basket', 'easel'], ground: ['#7fb050', '#93bd5e'], path: '#d3c4a4', sky: ['#b4d6e6', '#f0f0e0'],
    dress: ['work', 'garden', 'market'], doing: [...YARD, { act: 'paint', by: 'easel', odds: 2 }, ...TALK, ...KIDS], set: { houses: from(1, 2), trees: from(0.4, 0.8), people: from(2, 5), beds: true, flowers: from(0.6, 1), water: { any: [true, false] } },
  },
  {
    id: 'tale', label: 'יער האגדות', houses: ['tale'], lines: ['tale', 'woods'], paths: ['stones', 'earth'],
    trees: ['fairy', 'giant', 'fairy', 'willow', 'jacaranda'], bushes: ['round-bush', 'blueberry', 'hydrangea'], flowers: ['bluebells', 'lupins', 'alliums'], low: ['fern', 'forest-caps', 'tuft', 'giant-caps', 'flyagaric'], stones: ['crystals', 'mossy-log', 'round-stone', 'standing-stone'],
    look: ['cottage', 'play'], seats: ['stool', 'bench'], things: ['trunk', 'basket'], ground: ['#5f9458', '#74a562'], path: '#c2ad88', sky: ['#a6c4e2', '#f0dff0'],
    dress: ['fantasy', 'party', 'wedding'], doing: [{ act: 'carry-light', odds: 2 }, { act: 'groove' }, { act: 'show' }, { act: 'stir' }, ...TALK, ...KIDS], set: { houses: from(1, 3), trees: from(0.7, 1), people: from(2, 5), hour: { any: ['day', 'dusk', 'dusk'] }, water: { any: [true, false] } },
  },
  {
    id: 'alps', label: 'כפר בהרים', houses: ['alps', 'logs'], lines: ['woods', 'farm'], paths: ['gravel', 'walk'],
    trees: ['spruce', 'spruce', 'birch', 'cedar', 'spruce'], bushes: ['juniper', 'blueberry', 'wild-bush'], flowers: ['bluebells', 'daisies', 'irises'], low: ['meadow', 'fern', 'tuft'], stones: ['boulder', 'rock-group', 'cliff', 'mossy-log'],
    look: ['rustic', 'classic'], seats: ['bench'], things: ['crates', 'basket'], ground: ['#6fa056', '#85b064'], path: '#bfae90', sky: ['#9cc6e4', '#eaf2f4'],
    dress: ['winter', 'work', 'folk'], doing: [{ act: 'chop', by: 'wood', odds: 2, who: 'grown' }, { act: 'saw', by: 'wood', who: 'grown' }, { act: 'carry-sack', who: 'grown' }, { act: 'cold', odds: 0.4 }, ...TALK, ...KIDS], set: { houses: from(2, 4), trees: from(0.6, 1), people: from(2, 5) },
  },
  {
    id: 'town', label: 'כיכר בעיר', houses: ['street', 'canal', 'beams', 'france'], lines: ['town'], paths: ['paved'],
    trees: ['maple', 'cherry', 'sycamore', 'birch'], bushes: ['box-ball', 'topiary', 'hydrangea'], flowers: ['tulips', 'daisies', 'roses'], low: ['lawn'], stones: ['round-stone'],
    look: ['classic', 'scandi', 'modern', 'deco'], seats: ['round', 'bench', 'round'], things: ['menu', 'plant', 'crates', 'urn'], ground: ['#cdbfa6', '#d9ccb4'], path: '#b9a98e', sky: ['#a8c8dc', '#f2eadc'],
    dress: ['city', 'sunday', 'party', 'school', 'market'], doing: [{ act: 'groove' }, { act: 'show' }, { act: 'read', odds: 1.4 }, { act: 'carry-umbrella', odds: 0.4 }, ...TALK, ...KIDS], set: { houses: from(3, 5), trees: from(0.2, 0.45), people: from(4, 7), square: true, beds: false },
  },
  {
    id: 'sea', label: 'על שפת הים', houses: ['sea'], lines: ['sea', 'pond'], paths: ['walk', 'earth'],
    trees: ['coconut', 'fanpalm', 'coconut', 'date'], bushes: ['wild-bush', 'juniper'], flowers: ['daisies'], low: ['pampas', 'dry', 'agave', 'reeds'], stones: ['round-stone', 'boulder', 'pebbles'],
    look: ['bamboo', 'scandi'], seats: ['round', 'bench', 'pouf'], things: ['crates', 'basket', 'trunk'], ground: ['#ecd9a8', '#e2cb93'], path: '#c9a979', sky: ['#78c6ec', '#f2f4e4'],
    dress: ['beach', 'summer', 'sport'], doing: [{ act: 'fish', by: 'water', odds: 3 }, { act: 'cast', by: 'water' }, { act: 'jacks' }, { act: 'throw' }, ...TALK, ...KIDS], set: { houses: from(1, 3), trees: from(0.3, 0.6), people: from(3, 6), water: true },
  },
  {
    id: 'desert', label: 'נווה מדבר', houses: ['desert'], lines: ['desert'], paths: ['earth', 'stones'],
    trees: ['date', 'date', 'acacia', 'joshua', 'yucca', 'baobab'], bushes: ['saguaro', 'organ', 'sabra', 'agave'], flowers: ['barrel', 'aloe'], low: ['dry', 'leek', 'aloe'], stones: ['slabs', 'boulder', 'cairn', 'rock-group'],
    look: ['mediterranean', 'bamboo'], seats: ['cushions', 'stool', 'bench'], things: ['urn', 'basket', 'crates'], ground: ['#e0b478', '#d3a168'], path: '#ecca96', sky: ['#8fc6e0', '#fbe6c4'],
    dress: ['folk', 'work'], doing: [{ act: 'carry-head' }, { act: 'carry-sack', who: 'grown' }, { act: 'shade', odds: 2 }, ...TALK, ...KIDS], set: { houses: from(2, 4), trees: from(0.3, 0.6), people: from(2, 5), water: { any: [true, true, false] } },
  },
  {
    id: 'north', label: 'כפר דייגים צפוני', houses: ['north'], lines: ['pond', 'cottage'], paths: ['gravel', 'walk'],
    trees: ['spruce', 'birch', 'birch', 'winter'], bushes: ['juniper', 'blueberry', 'red-bush'], flowers: ['lupins', 'daisies'], low: ['meadow', 'tuft', 'cattails'], stones: ['slabs', 'round-stone', 'boulder'],
    look: ['scandi'], seats: ['bench', 'round'], things: ['crates', 'basket'], ground: ['#84a266', '#9cb076'], path: '#c4b79c', sky: ['#a4bccc', '#e8ecec'],
    dress: ['winter', 'work', 'rain'], doing: [{ act: 'fish', by: 'water', odds: 3 }, { act: 'carry-bucket' }, { act: 'saw', by: 'wood', who: 'grown' }, ...TALK, ...KIDS], set: { houses: from(3, 5), trees: from(0.4, 0.7), people: from(2, 5), water: true },
  },
  {
    id: 'garden', label: 'גן עם בריכה', houses: ['garden'], kinds: ['pav', 'green'], lines: ['garden', 'pond'], paths: ['gravel', 'stones'],
    trees: ['willow', 'cherry', 'maple', 'bonsai', 'jacaranda'], bushes: ['topiary', 'box-ball', 'hydrangea', 'rose-bush'], flowers: ['irises', 'lilies', 'tulips', 'alliums'], low: ['lawn', 'bamboo', 'fern', 'fountain'], stones: ['round-stone', 'standing-stone', 'pebbles'],
    look: ['japanese', 'cottage'], seats: ['bench', 'stool'], things: ['urn', 'plant', 'easel'], ground: ['#79ac54', '#8cb962'], path: '#ddd0b4', sky: ['#b2d6e0', '#f4f0e2'],
    dress: ['sunday', 'garden', 'wedding', 'summer'], doing: [{ act: 'paint', by: 'easel', odds: 2 }, { act: 'meditate', odds: 1.2, who: 'grown' }, { act: 'water', by: 'bed' }, { act: 'read' }, ...TALK, ...KIDS], set: { houses: from(1, 2), trees: from(0.5, 0.9), people: from(2, 5), water: true, flowers: from(0.6, 1) },
  },
  {
    id: 'today', label: 'שכונה של היום', houses: ['today'], lines: ['garden', 'cottage'], paths: ['paved', 'gravel'],
    trees: ['birch', 'maple', 'jacaranda', 'olive', 'cherry'], bushes: ['box-ball', 'lavender-bush', 'rosemary'], flowers: ['daisies', 'alliums', 'tulips'], low: ['lawn', 'pampas', 'fountain'], stones: ['round-stone', 'slabs'],
    look: ['modern', 'scandi', 'industrial'], seats: ['bench', 'round', 'pouf'], things: ['plant', 'urn'], ground: ['#86b45c', '#97bf68'], path: '#d2cec4', sky: ['#a2cce6', '#f0f2ec'],
    dress: ['city', 'sport', 'school', 'summer'], doing: [{ act: 'jacks' }, { act: 'water', by: 'bed' }, { act: 'groove' }, ...TALK, ...KIDS], set: { houses: from(2, 3), trees: from(0.3, 0.6), people: from(3, 6), beds: { any: [true, false] } },
  },
] // prettier-ignore
export const themeOf = (id: unknown) => THEMES.find((t) => t.id === id) ?? THEMES[0]
