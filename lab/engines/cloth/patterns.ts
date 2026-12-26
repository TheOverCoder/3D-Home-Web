import { hex, KIND, type Kind } from '../../people/piece'
import { CHARTS, charted, type ChartName } from './charts'
import { covers, drawn, MOTIFS, SIDE, type Motif, type MotifName } from './motifs'
import { drawingOf, PRINT_NAMES } from './prints'

// Every cloth there is: a row each. A row says how its colours lie (bands, drawings in rows, a chart of stitches, patches
// of chance) and how it is made (its weave or its knit). The shader (shader.ts) knows only these few ways: a new cloth is
// a row here and a number in KIND. The rows, the bands and the drawings reach it as two small pictures made in the page.

/** How the cloth itself is made: what is seen of it from near, and how it takes light. */
export const SURFACES = [
  'weave', 'twill', 'knit', 'rib', 'cable', 'cord', 'waffle', 'quilt', 'velvet', 'satin', 'denim', 'fleece', 'linen', 'moss', 'sequin', 'pucker', 'pleat', 'canvas', 'puffer', 'cross',
] as const // prettier-ignore
export type Surface = (typeof SURFACES)[number]

/** Where a cloth belongs. */
export type Tag = 'work' | 'formal' | 'party' | 'sleep' | 'sport' | 'winter' | 'summer' | 'folk' | 'old' | 'kids' | 'fantasy' | 'beach' | 'city' | 'country' | 'soft'
type Band = {
  /** the bands of one repeat, a letter and a width: g the ground, a b c the three colours. '/' at its end: there and back */
  bands: string
  /** across: like rows on a page; up: down the garment; check: both; the others go aslant */
  way: 'across' | 'up' | 'check' | 'chevron' | 'herring' | 'slant'
}
type Lattice = {
  of: MotifName | readonly MotifName[]
  /** of its place, how much a drawing fills */
  size: number
  turn?: 'none' | 'flip' | 'any' | 'quarter' | 'lean'
  rows?: 'square' | 'brick' | 'loose'
  /** how many places stay empty */
  skip?: number
  /** a small one in the gaps */
  and?: MotifName
  andSize?: number
}
type Chance = { chance: 'camo' | 'water' | 'tie' | 'marble' | 'cow' | 'flecks'; grain?: number }
export type Cloth = {
  he: string
  /** 0 plain, 1 quiet, 2 bold, 3 rare: a person wears one bold one at most */
  loud: 0 | 1 | 2 | 3
  /** how many colours it shows, with its ground */
  uses: 1 | 2 | 3 | 4
  tags: readonly Tag[]
  surface?: Surface
  /** one repeat of it (metres). A whole number of 0.0625/n goes round every garment */
  every?: number
  /** its fourth colour, when no thread is named: a leaf's green, or a darker second */
  fourth?: 'leaf' | 'dark'
  /** how high the drawings stand (mm): sewn, not printed */
  raised?: number
  /** the sizes that suit it (Cloth.scale) */
  sizes?: readonly number[]
  look?:
    | Band
    | Lattice
    | Chance
    | { tile: MotifName; /** thin lines: how much is given back to them from afar */ bold?: number }
    | { chart: ChartName; as: 'knit' | 'woven' | 'cross' }
    | { patches: readonly Kind[] }
}
const P = 0.0625
const FULL = [1, 0.667] as const
const flowers = (he: string, look: Lattice, tags: readonly Tag[], loud: Cloth['loud'] = 2, more: Partial<Cloth> = {}): Cloth => ({
  he,
  loud,
  uses: 4,
  tags,
  every: P,
  fourth: 'leaf',
  sizes: [1, 0.667, 2],
  look,
  ...more,
})

/** The cloths by the name in KIND. The first of them stay as they are in baked files: their numbers never change. */
export const CLOTHS = {
  // ── plain: the cloth alone ──
  cloth: { he: 'חלק', loud: 0, uses: 1, tags: ['work', 'summer', 'sleep', 'kids'] },
  denim: { he: 'ג׳ינס', loud: 0, uses: 1, tags: ['work', 'country', 'city'], surface: 'denim' },
  knit: { he: 'סריג', loud: 0, uses: 1, tags: ['winter', 'soft'], surface: 'knit' },
  cord: { he: 'קורדרוי', loud: 0, uses: 1, tags: ['winter', 'old', 'country'], surface: 'cord' },
  twill: { he: 'טוויל', loud: 0, uses: 1, tags: ['work', 'formal', 'city'], surface: 'twill' },
  linen: { he: 'פשתן', loud: 0, uses: 1, tags: ['summer', 'beach', 'country', 'folk'], surface: 'linen' },
  satin: { he: 'משי', loud: 0, uses: 1, tags: ['party', 'formal', 'fantasy', 'sleep'], surface: 'satin' },
  velvet: { he: 'קטיפה', loud: 0, uses: 1, tags: ['party', 'formal', 'fantasy', 'old'], surface: 'velvet' },
  rib: { he: 'סריג פסים', loud: 0, uses: 1, tags: ['winter', 'soft', 'city'], surface: 'rib' },
  cable: { he: 'סריג צמות', loud: 0, uses: 1, tags: ['winter', 'soft', 'country'], surface: 'cable' },
  moss: { he: 'סריג גרגירים', loud: 0, uses: 1, tags: ['winter', 'soft'], surface: 'moss' },
  waffle: { he: 'ופל', loud: 0, uses: 1, tags: ['sleep', 'soft', 'work'], surface: 'waffle' },
  quilted: { he: 'מרופד במעוינים', loud: 0, uses: 1, tags: ['winter', 'country'], surface: 'quilt' },
  puffer: { he: 'מרופד בפסים', loud: 0, uses: 1, tags: ['winter', 'sport'], surface: 'puffer' },
  fleece: { he: 'פליז', loud: 0, uses: 1, tags: ['winter', 'sport', 'soft', 'sleep'], surface: 'fleece' },
  canvas: { he: 'קנבס', loud: 0, uses: 1, tags: ['work', 'country'], surface: 'canvas' },
  pleated: { he: 'קפלים דקים', loud: 0, uses: 1, tags: ['party', 'formal', 'city'], surface: 'pleat' },
  tweed: { he: 'טוויד', loud: 1, uses: 3, tags: ['winter', 'old', 'country', 'formal'], surface: 'twill', every: P / 20, look: { chance: 'flecks' } },
  sequins: { he: 'פאייטים', loud: 3, uses: 1, tags: ['party', 'fantasy'], surface: 'sequin' },
  // ── bands ──
  stripes: { he: 'פסים', loud: 1, uses: 2, tags: ['summer', 'kids', 'city', 'beach'], every: 0.042, sizes: [1, 0.6, 1.5], look: { bands: 'g58 a42', way: 'across' } },
  breton: { he: 'פסי מלחים', loud: 1, uses: 2, tags: ['summer', 'beach', 'city'], every: P / 2, sizes: [1, 0.75], look: { bands: 'g11 a5', way: 'across' } },
  bandsWide: { he: 'פסים רחבים', loud: 2, uses: 2, tags: ['sport', 'kids', 'beach', 'city'], every: P * 2, sizes: [1, 1.5], look: { bands: 'g1 a1', way: 'across' } },
  retro: { he: 'פסי רטרו', loud: 2, uses: 4, tags: ['old', 'city', 'kids'], every: P * 4, look: { bands: 'g40 a10 g3 b10 g3 c10 g3 b4 g40', way: 'across' } },
  serape: { he: 'פסים צבעוניים', loud: 2, uses: 4, tags: ['folk', 'beach', 'summer'], every: P * 3, look: { bands: 'a9 g2 b5 g2 c7 b2 g5 a2 g2 c3 g2 b9 g3 a4 c2 g6', way: 'across' } },
  upright: { he: 'פסים לאורך', loud: 1, uses: 2, tags: ['formal', 'city', 'old'], every: P / 2, sizes: [1, 0.5], look: { bands: 'g3 a1', way: 'up' } },
  candy: { he: 'פסי סוכרייה', loud: 1, uses: 2, tags: ['summer', 'kids', 'beach', 'sleep'], every: P / 4, sizes: [1, 2], look: { bands: 'g1 a1', way: 'up' }, surface: 'pucker' },
  ticking: { he: 'פסי מזרן', loud: 1, uses: 2, tags: ['work', 'country', 'old', 'sleep'], every: P / 2, look: { bands: 'g12 a4 g2 a1 g2 a1 g2', way: 'up' }, surface: 'twill' },
  pinstripe: { he: 'פסי חליפה', loud: 1, uses: 2, tags: ['formal', 'city', 'old'], every: P / 3, look: { bands: 'g30 a2', way: 'up' }, surface: 'twill' },
  deck: { he: 'פסי כיסא נוח', loud: 2, uses: 3, tags: ['beach', 'summer', 'party'], every: P * 2, look: { bands: 'g20 a8 b3 a8 g20 b5', way: 'up' }, surface: 'canvas' },
  gingham: { he: 'משבצות פיקניק', loud: 1, uses: 2, tags: ['country', 'summer', 'kids', 'folk', 'old'], every: P / 2, sizes: [1, 2, 0.5], look: { bands: 'g1 a1', way: 'check' } },
  plaid: { he: 'משבצות', loud: 2, uses: 3, tags: ['work', 'country', 'winter'], every: P * 2, sizes: [1, 0.5], look: { bands: 'a14 g3 b1 g3 a14 g29/', way: 'check' }, surface: 'twill' },
  tartan: {
    he: 'טרטן',
    loud: 2,
    uses: 4,
    tags: ['winter', 'old', 'country', 'formal'],
    every: P * 2,
    sizes: [1, 0.667, 2],
    look: { bands: 'g18 c2 g4 a12 b1 a3 b1 a12 g4 c2 g9/', way: 'check' },
    surface: 'twill',
  },
  tartanDark: { he: 'טרטן כהה', loud: 1, uses: 4, tags: ['winter', 'formal', 'old', 'city'], every: P * 2, look: { bands: 'c12 g4 c2 g4 c12 a14 b1 a14/', way: 'check' }, surface: 'twill' },
  tattersall: { he: 'משבצות דקות', loud: 1, uses: 3, tags: ['formal', 'country', 'old', 'work'], every: P / 2, look: { bands: 'g14 a2 g14 b2', way: 'check' } },
  windowpane: { he: 'משבצות חלון', loud: 1, uses: 2, tags: ['formal', 'city', 'old'], every: P, sizes: [1, 0.667], look: { bands: 'g30 a2', way: 'check' }, surface: 'twill' },
  madras: { he: 'משבצות קיץ', loud: 2, uses: 4, tags: ['summer', 'beach', 'kids'], every: P * 2, look: { bands: 'g9 a7 b2 g5 c9 g2 a2 b10 g3 c3 a5 g7', way: 'check' } },
  chevron: { he: 'זיגזג', loud: 2, uses: 2, tags: ['city', 'kids', 'old', 'party'], every: P / 2, sizes: [1, 2], look: { bands: 'g1 a1', way: 'chevron' } },
  missoni: { he: 'גלים צבעוניים', loud: 2, uses: 4, tags: ['old', 'party', 'beach', 'folk'], every: P * 2, surface: 'knit', look: { bands: 'g6 a5 b3 g3 c5 a2 g5 b5 c2', way: 'chevron' } },
  herringbone: { he: 'אידרה', loud: 1, uses: 2, tags: ['formal', 'old', 'winter', 'city'], every: P / 8, sizes: [1, 2], look: { bands: 'g1 a1', way: 'herring' } },
  slant: { he: 'פסים אלכסוניים', loud: 1, uses: 3, tags: ['formal', 'city', 'party'], every: P, sizes: [1, 0.667], look: { bands: 'g20 a8 g2 b2', way: 'slant' }, surface: 'satin' },
  // ── what goes on without an end ──
  hound: { he: 'פפיטה', loud: 2, uses: 2, tags: ['formal', 'city', 'old', 'winter'], every: P * 4, sizes: [1, 0.5], look: { chart: 'hound', as: 'woven' } },
  glen: { he: 'משבצות נסיך', loud: 1, uses: 2, tags: ['formal', 'city', 'old', 'winter'], every: P * 2, sizes: [1, 0.667], look: { chart: 'glen', as: 'woven' } },
  checker: { he: 'לוח שחמט', loud: 2, uses: 2, tags: ['city', 'kids', 'party', 'sport'], every: P, sizes: [1, 0.667], look: { tile: 'check' } },
  argyle: { he: 'מעוינים עם קווים', loud: 2, uses: 3, tags: ['old', 'winter', 'formal', 'sport'], every: P, sizes: [1, 2], surface: 'knit', look: { tile: 'argyle' } },
  harlequin: { he: 'מעוינים', loud: 2, uses: 2, tags: ['party', 'fantasy', 'kids'], every: P, sizes: [1, 2], look: { tile: 'diamond' } },
  scales: { he: 'גלי ים', loud: 1, uses: 2, tags: ['party', 'folk', 'fantasy', 'beach'], every: P, look: { tile: 'fan', bold: 0.02 } },
  damask: { he: 'דמשק', loud: 1, uses: 2, tags: ['formal', 'party', 'fantasy', 'old'], every: P * 2, sizes: [1, 0.667], surface: 'satin', look: { tile: 'damask' } },
  trellis: { he: 'סבכה', loud: 1, uses: 3, tags: ['city', 'folk', 'old'], every: P, sizes: [1, 0.667], look: { tile: 'trellis' } },
  meander: { he: 'מפתח יווני', loud: 2, uses: 2, tags: ['fantasy', 'party'], every: P / 1, sizes: [1, 0.667], look: { tile: 'key' } },
  lace: { he: 'תחרה', loud: 1, uses: 2, tags: ['party', 'formal', 'old', 'fantasy', 'summer'], every: P, raised: 0.5, look: { tile: 'lace', bold: 0.045 } },
  eyelet: { he: 'רקמת חורים', loud: 1, uses: 2, tags: ['summer', 'country', 'folk', 'kids', 'sleep'], every: P / 2, raised: 0.4, look: { tile: 'eyelet' } },
  zebra: { he: 'זברה', loud: 3, uses: 2, tags: ['party', 'city', 'fantasy'], every: P * 2, look: { tile: 'zebra' } },
  // ── dots and signs ──
  dots: { he: 'נקודות', loud: 1, uses: 2, tags: ['summer', 'kids', 'party', 'old'], every: P / 2, sizes: [1, 2], look: { of: 'dot', size: 0.5, rows: 'brick' } },
  pinDots: { he: 'נקודות קטנות', loud: 1, uses: 2, tags: ['formal', 'city', 'old', 'summer'], every: P / 4, look: { of: 'dot', size: 0.32, rows: 'brick' } },
  confetti: {
    he: 'קונפטי',
    loud: 2,
    uses: 4,
    tags: ['party', 'kids', 'summer'],
    every: P / 2,
    fourth: 'dark',
    look: { of: ['dot', 'spot', 'shard4', 'dash'], size: 0.5, turn: 'any', rows: 'loose', skip: 0.1 },
  },
  rings: { he: 'טבעות', loud: 2, uses: 3, tags: ['old', 'city', 'party'], every: P, sizes: [1, 0.667], look: { of: 'ring', size: 1, rows: 'square', and: 'dot', andSize: 0.3 } },
  triangles: { he: 'משולשים', loud: 1, uses: 2, tags: ['kids', 'city', 'summer'], every: P / 2, look: { of: 'triangle', size: 0.62, rows: 'brick' } },
  plus: { he: 'צלבים קטנים', loud: 1, uses: 2, tags: ['city', 'sleep', 'work'], every: P / 2, look: { of: 'plus', size: 0.55, rows: 'brick' } },
  stars: {
    he: 'כוכבים',
    loud: 1,
    uses: 3,
    tags: ['kids', 'sleep', 'party', 'fantasy'],
    every: P,
    sizes: [1, 0.667],
    look: { of: ['star', 'spark', 'star'], size: 0.5, turn: 'lean', rows: 'loose', and: 'dot', andSize: 0.1 },
  },
  hearts: { he: 'לבבות', loud: 1, uses: 2, tags: ['kids', 'party', 'sleep'], every: P / 2, sizes: [1, 2], look: { of: 'heart', size: 0.6, rows: 'brick' } },
  moons: {
    he: 'ירח וכוכבים',
    loud: 2,
    uses: 3,
    tags: ['sleep', 'kids', 'fantasy'],
    every: P,
    look: { of: ['moon', 'spark', 'star'], size: 0.66, turn: 'lean', rows: 'loose', and: 'dot', andSize: 0.1 },
  },
  snow: { he: 'פתיתי שלג', loud: 1, uses: 2, tags: ['winter', 'sleep', 'kids'], every: P, look: { of: ['snow', 'snowSmall'], size: 0.72, rows: 'loose', and: 'dot', andSize: 0.12 } },
  leopard: {
    he: 'מנומר',
    loud: 3,
    uses: 3,
    tags: ['city', 'party'],
    every: P / 2,
    sizes: [1, 1.5],
    look: { of: ['rosette1', 'rosette2', 'spot', 'rosette3'], size: 0.8, turn: 'any', rows: 'loose', and: 'spot', andSize: 0.34 },
  },
  terrazzo: {
    he: 'טרצו',
    loud: 2,
    uses: 4,
    tags: ['city', 'party', 'summer'],
    every: P,
    fourth: 'dark',
    look: { of: ['shard1', 'shard2', 'shard3', 'shard4'], size: 0.92, turn: 'quarter', and: 'shard4', andSize: 0.34 },
  },
  // ── flowers and leaves ──
  flowers: flowers('פרחים', { of: ['daisy', 'blossom', 'daisyTurned'], size: 0.68, turn: 'any', rows: 'loose', and: 'leavesTurned', andSize: 0.36 }, ['summer', 'country', 'beach', 'party']),
  daisies: flowers('חרציות', { of: 'daisy', size: 0.66, turn: 'any', rows: 'brick', and: 'dot', andSize: 0.1 }, ['summer', 'country', 'kids'], 1, { uses: 3 }),
  roses: flowers('ורדים', { of: 'rose', size: 0.86, turn: 'lean', rows: 'square', and: 'ditsy', andSize: 0.4 }, ['old', 'country', 'party', 'summer'], 2, { every: P, sizes: [1, 2] }),
  tulips: flowers('צבעונים', { of: 'tulip', size: 0.88, turn: 'flip', rows: 'brick' }, ['country', 'folk', 'summer', 'kids']),
  blossom: flowers('פריחת דובדבן', { of: 'blossom', size: 0.62, turn: 'any', rows: 'loose', skip: 0.12, and: 'dot', andSize: 0.12 }, ['party', 'formal', 'summer'], 1, { uses: 3 }),
  ditsy: flowers('פרחים קטנטנים', { of: 'ditsy', size: 0.92, turn: 'any', rows: 'square' }, ['old', 'country', 'summer', 'folk'], 1, { every: P / 2, sizes: [1, 1.5] }),
  sprigs: flowers('ענפי לבנדר', { of: 'sprig', size: 0.86, turn: 'lean', rows: 'brick' }, ['country', 'sleep', 'old', 'summer'], 1, { every: P, uses: 4, sizes: [0.667, 1] }),
  sunflowers: flowers('חמניות', { of: 'sunflower', size: 0.84, turn: 'any', rows: 'loose', and: 'leaves', andSize: 0.42 }, ['country', 'summer', 'beach'], 2, { sizes: [1, 2] }),
  hibiscus: flowers('היביסקוס', { of: 'hibiscus', size: 0.94, turn: 'any', rows: 'square', and: 'fern', andSize: 0.5 }, ['beach', 'summer'], 2, { every: P * 2, sizes: [1, 0.5] }),
  leaves: flowers('עלים', { of: ['leaves', 'leavesTurned'], size: 0.94, turn: 'any', rows: 'square' }, ['country', 'city', 'summer'], 1, { uses: 2, sizes: [1, 2] }),
  ferns: flowers('שרכים', { of: 'fern', size: 0.98, turn: 'any', rows: 'square', and: 'dot', andSize: 0.08 }, ['fantasy', 'country', 'summer'], 1, { uses: 2, sizes: [1, 2] }),
  monstera: flowers('עלי מונסטרה', { of: ['monstera', 'monstera', 'fern'], size: 0.92, turn: 'any', rows: 'square', and: 'leaves', andSize: 0.42 }, ['beach', 'summer', 'city'], 2, {
    every: P * 2,
    uses: 3,
    sizes: [1, 0.5],
  }),
  wheat: flowers('שיבולים', { of: 'wheat', size: 0.92, turn: 'lean', rows: 'brick' }, ['country', 'folk', 'work'], 1, { uses: 3 }),
  paisley: flowers('פייזלי', { of: 'paisley', size: 0.92, turn: 'any', rows: 'square', and: 'dot', andSize: 0.1 }, ['old', 'folk', 'formal', 'party'], 2, { fourth: 'dark', sizes: [1, 0.667, 2] }),
  // ── small pictures ──
  lemons: flowers('לימונים', { of: ['lemon', 'lemon', 'lemonCut'], size: 0.84, turn: 'any', rows: 'loose' }, ['summer', 'beach', 'kids']),
  cherries: flowers('דובדבנים', { of: 'cherries', size: 0.78, turn: 'lean', rows: 'brick' }, ['summer', 'old', 'kids']),
  strawberries: flowers('תותים', { of: 'strawberry', size: 0.86, turn: 'lean', rows: 'brick' }, ['summer', 'kids', 'country', 'sleep']),
  carrots: flowers('גזרים', { of: 'carrot', size: 0.86, turn: 'lean', rows: 'brick' }, ['country', 'kids', 'work'], 2, { uses: 3 }),
  mushrooms: flowers('פטריות', { of: 'mushroom', size: 0.78, turn: 'lean', rows: 'brick' }, ['fantasy', 'kids', 'country']),
  birds: flowers('ציפורים', { of: 'bird', size: 0.9, turn: 'flip', rows: 'brick' }, ['country', 'folk', 'old', 'kids'], 2, { sizes: [1, 2] }),
  fish: flowers('דגים', { of: 'fish', size: 0.72, turn: 'flip', rows: 'brick' }, ['beach', 'summer', 'kids'], 2, { uses: 3 }),
  cats: flowers('חתולים', { of: 'cat', size: 0.82, turn: 'flip', rows: 'brick' }, ['kids', 'sleep', 'city'], 2, { uses: 3 }),
  hens: flowers('תרנגולות', { of: 'hen', size: 0.86, turn: 'flip', rows: 'brick' }, ['country', 'work', 'kids']),
  butterflies: flowers('פרפרים', { of: 'butterfly', size: 0.76, turn: 'any', rows: 'loose' }, ['summer', 'kids', 'party'], 2, { uses: 3 }),
  bees: flowers('דבורים', { of: 'bee', size: 0.72, turn: 'lean', rows: 'brick' }, ['country', 'kids', 'summer'], 2, { fourth: 'dark' }),
  boats: flowers('סירות', { of: 'boat', size: 0.82, turn: 'flip', rows: 'brick' }, ['beach', 'summer', 'kids'], 2, { fourth: 'dark' }),
  sheep: flowers('כבשים', { of: 'sheep', size: 0.86, turn: 'flip', rows: 'brick' }, ['sleep', 'kids', 'country']),
  ginger: flowers('אנשי זנגוויל', { of: ['ginger', 'heart', 'ginger'], size: 0.8, turn: 'lean', rows: 'brick' }, ['winter', 'kids', 'party'], 2, { uses: 3, raised: 0.4 }),
  // ── stitch by stitch ──
  fairisle: { he: 'סריג צפוני', loud: 2, uses: 4, tags: ['winter', 'folk', 'old', 'soft'], every: P * 4, surface: 'knit', fourth: 'dark', look: { chart: 'fairisle', as: 'knit' } },
  nordic: { he: 'סריג כוכבי צפון', loud: 2, uses: 3, tags: ['winter', 'folk', 'sport'], every: P * 4, surface: 'knit', look: { chart: 'roses', as: 'knit' } },
  lice: { he: 'סריג נקודות', loud: 1, uses: 2, tags: ['winter', 'folk', 'country', 'soft'], every: P * 4, surface: 'knit', look: { chart: 'lice', as: 'knit' } },
  deer: { he: 'סריג איילים', loud: 2, uses: 3, tags: ['winter', 'party', 'kids'], every: P * 4, surface: 'knit', look: { chart: 'deer', as: 'knit' } },
  heartKnit: { he: 'סריג לבבות', loud: 2, uses: 3, tags: ['winter', 'kids', 'soft'], every: P * 4, surface: 'knit', look: { chart: 'hearts', as: 'knit' } },
  folk: { he: 'רקמה עממית', loud: 2, uses: 4, tags: ['folk', 'fantasy', 'party'], every: P * 4, surface: 'cross', fourth: 'leaf', look: { chart: 'folk', as: 'cross' } },
  kilim: { he: 'קילים', loud: 2, uses: 4, tags: ['folk', 'winter', 'beach'], every: P * 4, sizes: [1, 0.75], fourth: 'dark', look: { chart: 'kilim', as: 'woven' }, surface: 'canvas' },
  // ── patches of chance ──
  camo: { he: 'הסוואה', loud: 2, uses: 4, tags: ['work', 'sport', 'city'], every: 0.5, fourth: 'dark', surface: 'twill', look: { chance: 'camo', grain: 10 } },
  water: { he: 'צבעי מים', loud: 2, uses: 4, tags: ['party', 'summer', 'fantasy'], every: 0.5, look: { chance: 'water', grain: 7 } },
  tieDye: { he: 'צביעת קשירה', loud: 2, uses: 4, tags: ['beach', 'summer', 'kids', 'old'], every: 0.5, look: { chance: 'tie', grain: 10 } },
  marble: { he: 'שיש', loud: 1, uses: 2, tags: ['party', 'city', 'fantasy'], every: 0.5, surface: 'satin', look: { chance: 'marble', grain: 6 } },
  cow: { he: 'כתמי פרה', loud: 3, uses: 2, tags: ['country', 'kids', 'party'], every: 0.5, look: { chance: 'cow', grain: 8 } },
  patchwork: {
    he: 'טלאים',
    loud: 2,
    uses: 4,
    tags: ['folk', 'old', 'country', 'fantasy', 'kids'],
    every: P * 2,
    fourth: 'dark',
    sizes: FULL,
    look: { patches: ['gingham', 'ditsy', 'dots', 'tattersall', 'cloth', 'daisies', 'candy', 'hearts'] },
  },
} as const satisfies Partial<Record<Kind, Cloth>>
export type ClothKind = keyof typeof CLOTHS
export const CLOTH_KINDS = Object.keys(CLOTHS) as ClothKind[]
export const clothOf = (k: string | undefined): Cloth | undefined => (k && Object.hasOwn(CLOTHS, k) ? CLOTHS[k as ClothKind] : undefined)

// ── what is sewn along an edge ──
export type Edge = {
  he: string
  of?: MotifName
  chart?: ChartName
  /** a chart's rows: from, how many (from its lowest) */ rows?: [number, number]
  /** how high it stands on the cloth (metres), and how wide one of it is */ high: number
  wide: number
  /** a line of thread under and over it */ lines?: 0 | 1 | 2
  /** a strip of the third colour behind it */ strip?: boolean
  raised?: number
  from?: number
}
/** By STITCHES' name (draw.ts). */
export const EDGES = {
  vine: { he: 'גפן פרחים', of: 'vine', high: P * 0.8, wide: P },
  vineSmall: { he: 'גפן קטנה', of: 'vine', high: P * 0.42, wide: P / 2 },
  garland: { he: 'זר עלים', of: 'garland', high: P * 0.4, wide: P / 2 },
  tulipRow: { he: 'שורת צבעונים', of: 'tulips', high: P * 0.72, wide: P, lines: 1 },
  heartRow: { he: 'שורת לבבות', of: 'hearts', high: P * 0.6, wide: P, lines: 2 },
  rickrack: { he: 'סרט גלי', of: 'wavy', high: P * 0.4, wide: P / 1, raised: 0.6 },
  laceEdge: { he: 'שולי תחרה', of: 'scallop', high: P * 0.5, wide: P / 2, raised: 0.7 },
  keyEdge: { he: 'מפתח יווני בשוליים', of: 'key', high: P * 0.5, wide: P / 2 },
  ribbon: { he: 'סרט', high: P * 0.36, wide: P, strip: true, lines: 2 },
  ribbonFlowers: { he: 'סרט פרחים', of: 'vine', high: P * 0.6, wide: P, strip: true, lines: 2 },
  crossRow: { he: 'שורת איקסים ולבבות', chart: 'folk', rows: [0, 14], high: P * 0.875, wide: P * 4, lines: 0 },
  potRow: { he: 'שורת עציצים', chart: 'folk', rows: [49, 15], high: P * 0.94, wide: P * 4, lines: 0 },
  birdRow: { he: 'שורת ציפורים', chart: 'folk', rows: [16, 14], high: P * 0.875, wide: P * 4, lines: 0 },
} as const satisfies Record<string, Edge>
export type EdgeName = keyof typeof EDGES
/** the edges' rows in the picture, and the number of the first of them as a stitch */
export const EDGE_ROW = 160
export const EDGE_FROM = 32
/** Added to a border's number: it goes along all the sides of a sheet (thing.ts), not one hem. */
export const ALL_ROUND = 16

// ── the two pictures ──
const WAYS = ['across', 'up', 'check', 'chevron', 'herring', 'slant'] as const
const TURNS = ['none', 'flip', 'any', 'quarter', 'lean'] as const
const ROWS = ['square', 'brick', 'loose'] as const
const CHANCES = ['camo', 'water', 'tie', 'marble', 'cow', 'flecks'] as const
export const STEPS = 128
export const WIDE = STEPS + 5
export const HIGH = 192
/** where the prints' own colours stand: four places each */
export const PRINT_ROW = 188
export const PRINTS_A_ROW = 32
const motifAt = (n: MotifName) => Object.keys(MOTIFS).indexOf(n)
const chartAt = (n: ChartName) => Object.keys(MOTIFS).length + Object.keys(CHARTS).indexOf(n)

/** The bands of one repeat, each of its steps a letter: g, a, b or c. */
export function steps(bands: string): string {
  const back = bands.endsWith('/')
  let l = bands.replace('/', '').trim().split(/\s+/).map((b) => [b[0], Number(b.slice(1))] as [string, number]) // prettier-ignore
  if (back) l = [...l, ...l.slice(1, -1).reverse()]
  const all = l.reduce((s, b) => s + b[1], 0)
  let out = ''
  let sum = 0
  for (const [c, n] of l) {
    sum += n
    out += c.repeat(Math.max(0, Math.round((sum / all) * STEPS) - out.length))
  }
  return out
}
/** How much thin lines cover, from the drawing itself: they fall between the places of its picture. */
function thin(m: Motif) {
  const N = 160
  let s = 0
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) s += Math.max(0, Math.min(1, m.main!((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) * N + 0.5))
  return s / N ** 2
}
export type Pictures = { rows: Float32Array<ArrayBuffer>; motifs: Uint8Array<ArrayBuffer>; layers: number }
let made: Pictures | null = null
/** The rows (a number a place: WIDE × HIGH × 4) and the drawings (SIDE × SIDE × layers × 4). Made once, in a moment. */
export function pictures(): Pictures {
  if (made) return made
  const names = Object.keys(MOTIFS) as MotifName[]
  const charts = Object.keys(CHARTS) as ChartName[]
  const size = SIDE * SIDE * 4
  const motifs = new Uint8Array(size * (names.length + charts.length))
  const share = new Map<MotifName, [number, number, number]>()
  for (const [k, n] of names.entries()) {
    drawn(MOTIFS[n], motifs, k * size)
    share.set(n, covers(motifs, k * size))
  }
  for (const [k, n] of charts.entries()) charted(CHARTS[n], motifs, (names.length + k) * size)
  const rows = new Float32Array(WIDE * HIGH * 4)
  const put = (row: number, col: number, ...v: number[]) => rows.set(v, (row * WIDE + col) * 4)
  for (const [k, c] of Object.entries(CLOTHS) as [ClothKind, Cloth][]) {
    const row = KIND[k]
    const l = c.look
    const surface = SURFACES.indexOf(c.surface ?? 'weave')
    const fourth = c.fourth === 'leaf' ? 1 : c.fourth === 'dark' ? 2 : 0
    let family = 0
    let [one, two]: number[][] = [[], []]
    let mean = [0, 0, 0]
    if (l && 'bands' in l) {
      family = 1
      one = [WAYS.indexOf(l.way)]
      const sum = [0, 0, 0]
      const s = steps(l.bands)
      for (let i = 0; i <= STEPS; i++) {
        put(row, 4 + i, ...sum)
        const a = 'abc'.indexOf(s[i])
        if (a >= 0) sum[a] += 1 / STEPS
      }
      mean = sum
    } else if (l && 'tile' in l) {
      family = 2
      one = [motifAt(l.tile), l.bold ?? 0]
      mean = l.bold ? [thin(MOTIFS[l.tile]), 0, 0] : share.get(l.tile)!
    } else if (l && 'chart' in l) {
      family = 3
      one = [chartAt(l.chart), ['knit', 'woven', 'cross'].indexOf(l.as)]
    } else if (l && 'of' in l) {
      family = 4
      const of = typeof l.of === 'string' ? [l.of] : [...l.of]
      // (up to four drawings, wherever each of them lies)
      two = [0, 1, 2, 3].map((i) => motifAt(of[i % of.length]))
      one = [
        of.length === 3 ? 3 : of.length,
        l.size,
        TURNS.indexOf(l.turn ?? 'none') + 8 * ROWS.indexOf(l.rows ?? 'square') + 64 * Math.round((l.skip ?? 0) * 100),
        l.and ? motifAt(l.and) + Math.min(0.99, l.andSize ?? 0.2) : -1,
      ]
      for (const n of of) for (let a = 0; a < 3; a++) mean[a] += (share.get(n)![a] / of.length) * l.size ** 2 * (1 - (l.skip ?? 0))
      if (l.and) for (let a = 0; a < 3; a++) mean[a] += share.get(l.and)![a] * (l.andSize ?? 0.2) ** 2
    } else if (l && 'chance' in l) {
      family = 5
      one = [CHANCES.indexOf(l.chance), l.grain ?? 1]
      mean = l.chance === 'flecks' ? [0.18, 0.04, 0] : [0.3, 0.2, 0.1]
    } else if (l && 'patches' in l) {
      family = 6
      ;[one, two] = [l.patches.slice(0, 4), l.patches.slice(4, 8)].map((q) => q.map((n) => KIND[n]))
    }
    put(row, 0, family, c.every ?? P, surface, fourth)
    put(row, 1, ...one)
    put(row, 2, ...two)
    put(row, 3, ...mean, (c.raised ?? 0) / 1000)
  }
  for (const [k, e] of (Object.values(EDGES) as Edge[]).entries()) {
    const row = EDGE_ROW + k
    const layer = e.of ? motifAt(e.of) : e.chart ? chartAt(e.chart) : -1
    put(row, 0, layer, e.high, e.wide, e.chart ? 1 : 0)
    put(row, 1, e.lines ?? 0, e.strip ? 1 : 0, (e.raised ?? 0.3) / 1000, e.from ?? 0.004)
    put(row, 2, (e.rows?.[0] ?? 0) / 64, (e.rows?.[1] ?? 64) / 64)
    put(row, 3, ...(e.of ? share.get(e.of)! : [0, 0, 0]))
  }
  for (const [k, n] of PRINT_NAMES.entries()) {
    const q = drawingOf(n)
    for (const [i, c] of q.own.entries()) put(PRINT_ROW + Math.floor(k / PRINTS_A_ROW), (k % PRINTS_A_ROW) * 4 + i, ...hex(c), i ? 0 : q.round ? 1 : q.patch ? 2 : 0)
  }
  made = { rows, motifs, layers: names.length + charts.length }
  return made
}
