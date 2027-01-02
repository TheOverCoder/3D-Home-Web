import type { Stitch } from '../../people/draw'
import type { Cloth } from '../../people/engine/recipe'
import type { Engine } from '../base/engine'
import type { Row, Style, Values } from '../base/rows'
import { apart, unlike } from './colour'
import { CLOTH_KINDS, clothOf, EDGES, type ClothKind } from './patterns'
import { drawingOf, MADE, PAINTS, PLACES, PLACE_NAMES, PRINT_NAMES, readPrint, seenOn, type Print, type PrintName } from './prints'
import type { Fabric } from './swatch'

// The cloth engine: what a cloth is, its colours, the size and lie of its pattern, how it is sewn, how worn it is. What it
// makes is a few words (Fabric), which a garment of the people engine wears as it is; swatch.ts hangs it to be looked at.

/** The threads by hand, by STITCHES' name (draw.ts); the sewn borders are EDGES (patterns.ts). */
export const THREADS: Record<string, string> = {
  none: 'בלי',
  run: 'תפר פשוט',
  double: 'תפר כפול',
  jeans: 'תפר ג׳ינס',
  saddle: 'תפר עבה',
  zigzag: 'זיגזג',
  blanket: 'תפר שמיכה',
  cross: 'איקסים',
  chain: 'שרשרת',
  feather: 'נוצה',
  fishbone: 'אידרת דג',
} satisfies Partial<Record<Stitch, string>>
const FAMILIES = [
  ['plain', 'חלק', 'cloth'],
  ['bands', 'פסים ומשבצות', 'stripes'],
  ['tiles', 'דוגמאות רצופות', 'hound'],
  ['signs', 'נקודות וצורות', 'dots'],
  ['flowers', 'פרחים ועלים', 'flowers'],
  ['pictures', 'ציורים קטנים', 'lemons'],
  ['knits', 'סריג ורקמה', 'fairisle'],
  ['blots', 'כתמים וטלאים', 'camo'],
] as const
// (the cloths stand in patterns.ts by families, each from the one named here on)
const kindsOf = (k: number) => CLOTH_KINDS.slice(CLOTH_KINDS.indexOf(FAMILIES[k][2]), k + 1 < FAMILIES.length ? CLOTH_KINDS.indexOf(FAMILIES[k + 1][2]) : undefined)
export const familyOf = (kind: ClothKind) => FAMILIES[FAMILIES.findIndex((_f, k) => kindsOf(k).includes(kind))][0]
const kindAt = (v: Values) => v[`kind-${v.family}`] as ClothKind
const uses = (v: Values) => clothOf(kindAt(v))!.uses
/** its print is in the cloth's own colours */
const inked = (v: Values) => v.print !== 'none' && ['second', 'third', 'thread', 'oneSecond', 'oneThird'].includes(v.printIn as string)
const edged = (v: Values) => Object.hasOwn(EDGES, v.stitch as string)

const GROUNDS = ['#f4ecda', '#e9dcc0', '#d8c4a0', '#f2dc94', '#f3b896', '#d98c86', '#a9cbe2', '#9ccab4', '#a78db5', '#e8b84a', '#c96f4a', '#b5402f', '#8c3548', '#6f8f4e', '#2f7f7b', '#47678c', '#2f4a5f', '#5a4a6e', '#7a5642', '#34363c'] // prettier-ignore
const MARKS = ['#b5483a', '#e0a63a', '#fff6e4', '#e8836a', '#ee9aa0', '#7fae6a', '#2f7f7b', '#6b9ac0', '#2f4a6f', '#7a5a96', '#6b3f28', '#2a2a32'] // prettier-ignore
const rows: Row[] = [
  { key: 'family', label: 'איזה בד', group: 'בד', kind: 'choice', options: FAMILIES.map(([id, he]) => [id, he]), usual: 'plain' },
  ...FAMILIES.map(
    ([id, , first], k): Row => ({
      key: `kind-${id}`,
      label: 'איזה סוג',
      group: 'בד',
      kind: 'choice',
      options: kindsOf(k).map((n) => [n, clothOf(n)!.he]),
      usual: first,
      when: (v) => v.family === id,
    }),
  ),
  { key: 'ground', label: 'הצבע הראשי', group: 'צבע', kind: 'colour', from: GROUNDS, usual: '#f4ecda' },
  { key: 'second', label: 'הדוגמה', group: 'צבע', kind: 'colour', from: MARKS, usual: '#b5483a', when: (v) => uses(v) > 1 || edged(v) || inked(v) },
  { key: 'third', label: 'צבע שלישי', group: 'צבע', kind: 'colour', from: MARKS, usual: '#e0a63a', when: (v) => uses(v) > 2 || edged(v) || inked(v) },
  { key: 'fourth', label: 'צבע רביעי', group: 'צבע', kind: 'colour', from: MARKS, usual: '#7fae6a', when: (v) => uses(v) > 3 },
  {
    key: 'size', label: 'גודל', group: 'דוגמה', kind: 'choice', options: [['small', 'קטנה'], ['usual', 'רגילה'], ['large', 'גדולה']], usual: 'usual',
    when: (v) => uses(v) > 1 && (clothOf(kindAt(v))!.sizes?.length ?? 0) > 1,
  },
  { key: 'lie', label: 'כיוון', group: 'דוגמה', kind: 'choice', options: [['0', 'ישר'], ['90', 'לרוחב'], ['45', 'באלכסון']], usual: '0', when: (v) => uses(v) > 1 },
  { key: 'stitch', label: 'תפר או רקמה', group: 'תפרים', kind: 'choice', options: [...Object.entries(THREADS), ...Object.entries(EDGES).map(([k, e]): [string, string] => [k, e.he])], usual: 'none' },
  { key: 'thread', label: 'החוט', group: 'תפרים', kind: 'colour', from: MARKS, usual: '#e0a63a', when: (v) => (v.stitch !== 'none' || inked(v)) && uses(v) < 4 },
  { key: 'print', label: 'ציור אחד', group: 'ציור', kind: 'choice', options: [['none', 'בלי'], ...PRINT_NAMES.map((n): [string, string] => [n, drawingOf(n).he])], usual: 'none' },
  { key: 'printAt', label: 'איפה', group: 'ציור', kind: 'choice', options: PLACE_NAMES.map((n) => [n, PLACES[n].he]), usual: 'chest', when: (v) => v.print !== 'none' },
  { key: 'printSize', label: 'גודל הציור', group: 'ציור', kind: 'choice', options: [['0', 'קטן'], ['1', 'רגיל'], ['2', 'גדול'], ['3', 'ענק']], usual: '1', when: (v) => v.print !== 'none' },
  { key: 'printAs', label: 'איך הוא עשוי', group: 'ציור', kind: 'choice', options: [['print', 'מודפס'], ['sewn', 'רקום'], ['patch', 'טלאי תפור'], ['knit', 'סרוג']], usual: 'print', when: (v) => v.print !== 'none' && !drawingOf(v.print as PrintName).patch },
  { key: 'printIn', label: 'הצבעים שלו', group: 'ציור', kind: 'choice', options: [['own', 'משלו'], ['second', 'צבע הדוגמה'], ['third', 'הצבע השלישי'], ['thread', 'צבע החוט'], ['light', 'הכול בהיר'], ['dark', 'הכול כהה'], ['oneSecond', 'הכול בצבע הדוגמה'], ['oneThird', 'הכול בצבע השלישי']], usual: 'own', when: (v) => v.print !== 'none' },
  { key: 'wear', label: 'דהוי ומשופשף', group: 'ברק ובלאי', kind: 'range', min: 0, max: 1, usual: 0, as: '%' },
  { key: 'shine', label: 'ברק', group: 'ברק ובלאי', kind: 'range', min: 0, max: 1, usual: 0, as: '%' },
] // prettier-ignore

const any = (...l: string[]) => ({ any: l })
const some = (l: string[], odds: number[]) => ({ any: l, odds })
const calm = { wear: 0, shine: 0, lie: '0', print: 'none' }
const of = (family: string, ...kinds: ClothKind[]) => ({ family, [`kind-${family}`]: any(...kinds) })
const styles: Style[] = [
  { id: 'farm', label: 'בד עבודה', set: { ...calm, ...of('plain', 'denim', 'canvas', 'twill', 'cord', 'linen'), ground: any('#47678c', '#2f4a5f', '#7a5642', '#6f8f4e', '#d8c4a0'), stitch: some(['jeans', 'double', 'run', 'saddle'], [3, 2, 1, 1]), thread: any('#e0a63a', '#fff6e4'), wear: { from: 0.2, to: 0.8 } } },
  { id: 'flannel', label: 'חולצת משבצות', set: { ...calm, ...of('bands', 'plaid', 'tartan', 'tartanDark', 'windowpane'), ground: any('#b5402f', '#2f4a5f', '#6f8f4e', '#e8b84a'), second: any('#2a2a32', '#fff6e4', '#2f4a6f'), third: any('#e0a63a', '#fff6e4'), fourth: any('#fff6e4', '#e8836a'), stitch: 'none', wear: { from: 0, to: 0.4 } } },
  { id: 'picnic', label: 'פיקניק', set: { ...calm, ...of('bands', 'gingham', 'candy', 'madras'), ground: any('#f4ecda', '#f2dc94'), second: any('#b5483a', '#6b9ac0', '#7fae6a', '#e8836a'), third: any('#e0a63a', '#7fae6a'), stitch: some(['none', 'rickrack', 'run'], [3, 1, 1]) } },
  { id: 'sailor', label: 'מלחים', set: { ...calm, ...of('bands', 'breton', 'stripes', 'deck'), ground: any('#f4ecda', '#a9cbe2', '#2f4a5f'), second: any('#2f4a6f', '#b5483a', '#fff6e4'), third: '#b5483a', stitch: 'none' } },
  { id: 'meadow', label: 'שדה פרחים', set: { ...calm, ...of('flowers', 'flowers', 'daisies', 'ditsy', 'sprigs', 'tulips', 'blossom', 'sunflowers', 'wheat'), ground: any('#f4ecda', '#f2dc94', '#a9cbe2', '#2f4a5f', '#6f8f4e'), second: any('#e8836a', '#b5483a', '#ee9aa0', '#fff6e4', '#7a5a96'), third: any('#e0a63a', '#fff6e4'), fourth: '#7fae6a', stitch: 'none' } },
  { id: 'garden', label: 'גן ורדים', set: { ...calm, ...of('flowers', 'roses', 'hibiscus', 'paisley', 'monstera'), ground: any('#34363c', '#8c3548', '#2f7f7b', '#f4ecda'), second: any('#e8836a', '#ee9aa0', '#b5483a'), third: any('#e0a63a', '#fff6e4'), fourth: any('#7fae6a', '#2f7f7b'), stitch: 'none', shine: { from: 0, to: 0.4 } } },
  { id: 'orchard', label: 'פירות וירקות', set: { ...calm, ...of('pictures', 'lemons', 'cherries', 'strawberries', 'carrots', 'mushrooms'), ground: any('#f4ecda', '#f3b896', '#a9cbe2', '#9ccab4', '#2f4a5f'), second: any('#b5483a', '#e0a63a', '#e8836a'), third: '#fff6e4', fourth: '#7fae6a', stitch: 'none' } },
  { id: 'yard', label: 'חיות החצר', set: { ...calm, ...of('pictures', 'hens', 'sheep', 'cats', 'birds', 'bees', 'butterflies', 'fish'), ground: any('#f2dc94', '#9ccab4', '#a9cbe2', '#d98c86', '#f4ecda'), second: any('#fff6e4', '#6b3f28', '#b5483a', '#2f4a6f'), third: any('#e0a63a', '#e8836a'), fourth: any('#6b3f28', '#7fae6a'), stitch: 'none' } },
  { id: 'north', label: 'סוודר צפוני', set: { ...calm, ...of('knits', 'fairisle', 'nordic', 'lice', 'deer', 'heartKnit'), ground: any('#2f4a5f', '#b5402f', '#7a5642', '#f4ecda', '#6f8f4e'), second: any('#fff6e4', '#b5483a', '#2f4a6f'), third: any('#e0a63a', '#e8836a'), fourth: any('#b5483a', '#7fae6a'), stitch: 'none' } },
  { id: 'wool', label: 'צמר חם', set: { ...calm, ...of('plain', 'knit', 'rib', 'cable', 'moss', 'fleece', 'tweed'), ground: any('#e9dcc0', '#c96f4a', '#a78db5', '#e8b84a', '#6f8f4e', '#8c3548'), second: any('#fff6e4', '#6b3f28'), third: '#e0a63a', stitch: some(['none', 'blanket'], [3, 1]) } },
  { id: 'suit', label: 'חליפה', set: { ...calm, ...of('bands', 'pinstripe', 'herringbone', 'tattersall', 'upright'), ground: any('#34363c', '#2f4a5f', '#7a5642', '#d8c4a0'), second: any('#fff6e4', '#6b9ac0', '#2a2a32'), third: '#b5483a', stitch: 'none' } },
  { id: 'ball', label: 'נשף', set: { ...calm, ...of('plain', 'satin', 'velvet', 'sequins', 'pleated'), ground: any('#8c3548', '#2f7f7b', '#5a4a6e', '#e8b84a', '#34363c', '#d98c86'), second: '#e0a63a', third: '#fff6e4', stitch: some(['none', 'laceEdge', 'keyEdge'], [4, 1, 1]), thread: any('#e0a63a', '#fff6e4'), shine: { from: 0.1, to: 0.7 } } },
  { id: 'dance', label: 'דיסקו', weight: 0.7, set: { ...calm, ...of('bands', 'retro', 'missoni', 'chevron', 'serape'), ground: any('#e8b84a', '#c96f4a', '#f4ecda', '#7a5642'), second: any('#b5483a', '#2f7f7b', '#6b3f28'), third: any('#fff6e4', '#e8836a'), fourth: any('#2f4a6f', '#6b3f28'), stitch: 'none' } },
  { id: 'village', label: 'רקמת כפר', set: { ...calm, family: 'plain', 'kind-plain': any('linen', 'cloth'), ground: any('#f4ecda', '#e9dcc0', '#2f4a5f', '#8c3548', '#34363c'), second: any('#7fae6a', '#2f7f7b'), third: '#e0a63a', stitch: any('vine', 'tulipRow', 'heartRow', 'potRow', 'birdRow', 'ribbonFlowers', 'crossRow', 'garland'), thread: any('#b5483a', '#e8836a') } },
  { id: 'embroidered', label: 'רקמה עשירה', weight: 0.7, set: { ...calm, ...of('knits', 'folk', 'kilim'), ground: any('#f4ecda', '#34363c', '#8c3548'), second: any('#b5483a', '#fff6e4'), third: '#e0a63a', fourth: any('#7fae6a', '#2f7f7b'), stitch: 'none' } },
  { id: 'night', label: 'לילה טוב', set: { ...calm, ...of('signs', 'moons', 'stars', 'hearts', 'pinDots', 'snow'), ground: any('#a9cbe2', '#5a4a6e', '#2f4a5f', '#d98c86', '#f4ecda'), second: any('#fff6e4', '#e0a63a', '#6b9ac0'), third: any('#e0a63a', '#ee9aa0'), stitch: some(['none', 'laceEdge'], [3, 1]) } },
  { id: 'tiles', label: 'גאומטרי', set: { ...calm, ...of('tiles', 'hound', 'checker', 'argyle', 'harlequin', 'scales', 'trellis', 'meander', 'glen'), ground: any('#f4ecda', '#e8b84a', '#9ccab4', '#c96f4a'), second: any('#2a2a32', '#2f4a6f', '#6b3f28', '#2f7f7b'), third: any('#b5483a', '#fff6e4'), stitch: 'none' } },
  { id: 'wild', label: 'פראי', weight: 0.5, set: { ...calm, family: any('blots', 'signs', 'tiles'), 'kind-blots': any('camo', 'cow', 'tieDye', 'water', 'marble'), 'kind-signs': 'leopard', 'kind-tiles': 'zebra', ground: any('#f4ecda', '#d8c4a0', '#e8b84a', '#6f8f4e'), second: any('#2a2a32', '#6b3f28', '#7a5a96'), third: any('#e0a63a', '#6b9ac0'), fourth: any('#6b3f28', '#ee9aa0'), stitch: 'none' } },
  { id: 'patches', label: 'טלאים', weight: 0.5, set: { ...calm, ...of('blots', 'patchwork'), ground: any('#f4ecda', '#e9dcc0', '#a9cbe2'), second: any('#b5483a', '#2f7f7b', '#2f4a6f'), third: any('#e0a63a', '#ee9aa0'), fourth: any('#6b3f28', '#7fae6a'), stitch: some(['none', 'blanket'], [1, 1]), thread: '#b5483a', wear: { from: 0, to: 0.4 } } },
  { id: 'picture', label: 'חולצה עם ציור', weight: 1.6, set: { ...calm, ...of('plain', 'cloth', 'cloth', 'linen', 'fleece'), ground: any('#f4ecda', '#f2dc94', '#a9cbe2', '#9ccab4', '#d98c86', '#a78db5', '#e8b84a', '#2f4a5f', '#6f8f4e'), stitch: 'none', print: any('hen', 'chick', 'sheep', 'cat', 'cow', 'bunny', 'duck', 'tractor', 'butterfly', 'bee', 'star', 'heart', 'sun', 'rainbow', 'moon', 'sunflower', 'strawberry', 'apple', 'boat', 'smile'), printAt: 'chest', printSize: some(['1', '2'], [1, 2]), printAs: some(['print', 'patch'], [4, 1]), printIn: 'own' } },
  { id: 'jumperPicture', label: 'סוודר עם חיה', weight: 0.7, set: { ...calm, ...of('plain', 'knit'), ground: any('#2f4a5f', '#b5402f', '#6f8f4e', '#e8b84a', '#8c3548', '#2f7f7b'), second: '#fff6e4', stitch: 'none', print: any('hen', 'sheep', 'bunny', 'duck', 'heart', 'star', 'zigzag', 'garden', 'bands'), printAt: 'chest', printSize: any('2', '3'), printAs: 'knit', printIn: 'own' } },
  { id: 'team', label: 'חולצת משחק', weight: 0.6, set: { ...calm, ...of('plain', 'cloth', 'twill'), ground: any('#b5402f', '#47678c', '#2f7f7b', '#6f8f4e', '#e8b84a', '#34363c'), stitch: 'none', print: any('seven', 'ten', 'star', 'bands', 'alef', 'bet', 'shin'), printAt: any('chest', 'back'), printSize: '2', printAs: 'print', printIn: 'own' } },
  { id: 'flowerSewn', label: 'פרח רקום', weight: 0.7, set: { ...calm, ...of('plain', 'linen', 'denim', 'cord', 'canvas'), ground: any('#f4ecda', '#e9dcc0', '#47678c', '#2f4a5f', '#8c3548', '#6f8f4e'), stitch: some(['none', 'run'], [2, 1]), print: any('rose', 'daisies', 'sprig', 'wreath', 'sunflower', 'garden'), printAt: some(['chest', 'heart', 'back', 'skirt', 'low', 'shin', 'neck'], [2, 2, 2, 2, 1, 2, 1]), printSize: any('1', '2'), printAs: 'sewn', printIn: 'own' } },
  { id: 'mended', label: 'טלאי תפור', weight: 0.6, set: { ...calm, ...of('plain', 'denim', 'canvas', 'twill', 'cord', 'knit'), ground: any('#47678c', '#2f4a5f', '#7a5642', '#6f8f4e', '#d8c4a0'), stitch: some(['jeans', 'run'], [2, 1]), thread: any('#e0a63a', '#fff6e4'), wear: { from: 0.3, to: 0.8 }, print: any('square', 'oval', 'heartPatch'), printAt: some(['knee', 'knees', 'elbows', 'pocket'], [3, 1, 2, 1]), printSize: any('1', '2'), printAs: 'patch', printIn: 'own' } },
] // prettier-ignore

const KNITTED = new Set(['knit', 'rib', 'cable', 'moss', 'cross'])
const printOf = (v: Values): Print | undefined => readPrint({ of: v.print, at: v.printAt, size: Number(v.printSize), as: v.printAs, in: v.printIn })
/** A garment's print in the engine's own rows. */
export const printValues = (p: Print | undefined): Values =>
  p ? { print: p.of, printAt: p.at, printSize: String(p.size ?? 1), printAs: p.as ?? MADE[0], printIn: p.in ?? PAINTS[0] } : { print: 'none' }
/** A pattern is always seen on its cloth, and a thread on what it is sewn to. */
function settle(v: Values): Values {
  const out = { ...v }
  const g = out.ground as string
  for (const k of ['second', 'third', 'fourth', 'thread']) {
    const c = out[k] as string
    if (unlike(c, g) < 0.14) out[k] = apart(c, g, k === 'second' ? 0.18 : 0.15)
  }
  // (the third stands on the second as often as on the cloth)
  if (unlike(out.third as string, out.second as string) < 0.09) {
    const t = apart(out.third as string, out.second as string, 0.12)
    if (unlike(t, g) >= 0.14) out.third = t
  }
  // (cloth of discs has no thread over it)
  if (kindAt(out) === 'sequins') out.stitch = 'none'
  // (a print is seen on it, and made as it can be)
  const p = printOf(out)
  if (p) Object.assign(out, printValues(seenOn(p, out.ground as string, KNITTED.has(clothOf(kindAt(out))!.surface ?? ''))))
  return out
}
const at = (sizes: readonly number[], how: string) => {
  const l = [...sizes].sort((a, b) => a - b)
  return how === 'small' ? l[0] : how === 'large' ? l[l.length - 1] : sizes[0]
}
const round = (v: number) => Math.round(v * 100) / 100
/** The cloth in the words a recipe keeps. */
function make(v: Values): Fabric {
  const kind = kindAt(v)
  const row = clothOf(kind)!
  const cloth: Cloth = {}
  if (row.uses > 1) {
    const s = at(row.sizes ?? [1], v.size as string)
    if (s !== 1) cloth.scale = s
    if (v.lie !== '0') cloth.turn = (Number(v.lie) * Math.PI) / 180
  }
  const print = printOf(v)
  if (print) cloth.print = print
  if (row.uses > 2 || edged(v) || inked(v)) cloth.third = v.third as string
  if (v.stitch !== 'none') cloth.stitch = v.stitch as string
  if (row.uses > 3) cloth.thread = v.fourth as string
  else if (v.stitch !== 'none' || inked(v)) cloth.thread = v.thread as string
  if ((v.wear as number) > 0.01) cloth.wear = round(v.wear as number)
  if ((v.shine as number) > 0.01) cloth.shine = round(v.shine as number)
  return { kind, colors: [v.ground as string, v.second as string], cloth }
}

/** Every name a garment's stitch may have. */
const STITCHED = new Set([...Object.keys(THREADS), ...Object.keys(EDGES)])
/** A recipe's words on a cloth, mended: junk is left out and every number kept in its range (nothing: all of it was). */
export function readCloth(x: unknown): Cloth | undefined {
  if (!x || typeof x !== 'object') return undefined
  const o = x as Record<string, unknown>
  const out: Cloth = {}
  const num = (k: 'scale' | 'turn' | 'wear' | 'shine', a: number, b: number) => {
    const n = o[k]
    if (typeof n === 'number' && Number.isFinite(n)) out[k] = Math.max(a, Math.min(b, n))
  }
  num('scale', 0.25, 3.9)
  num('turn', 0, 3.14)
  num('wear', 0, 1)
  num('shine', 0, 1)
  for (const k of ['third', 'thread'] as const) if (typeof o[k] === 'string' && /^#[0-9a-f]{6}$/i.test(o[k])) out[k] = o[k]
  if (typeof o.stitch === 'string' && STITCHED.has(o.stitch) && o.stitch !== 'none') out.stitch = o.stitch
  const print = readPrint(o.print)
  if (print) out.print = print
  return Object.keys(out).length ? out : undefined
}

const cloth: Engine<Fabric> = { id: 'cloth', title: 'בד, צבע ותפרים', v: 1, rows, styles, most: 3456, settle, make }
export default cloth
