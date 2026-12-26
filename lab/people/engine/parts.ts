import { EXTRAS } from './extras'
import { falling, MORE_HAIR } from './hairs'
import type { Self } from '../person'
import { beard, bob, cap, curls, flowTo, hairPiece, hairline, moustache, plait, shortLocks, sleek, tail } from '../hair'
import { fromHead, onNeck, skull, toHead } from '../head'
import { boneOf } from '../bones'
import { blend } from '../person'
import type { Piece } from '../piece'
import { egg, lumps, mix, norm, ring, smax, smin, smooth, stack, tube, type Sdf, type V3 } from '../sdf'
import { belt, bib, braces, earrings, glasses, hood, jacket, layer, poly, scarf, shoes, skirt, socks, tie, top, trousers, type TopWish, type Worn } from '../wear'
import { front } from '../body'
import { browLine, EYE } from './faceFields'
import type { EngineHead } from './head'
import { middle, ONE, THREE, TWO, type Baked, type Slot, type Spec, type Way } from './kit'

// The catalogue: every part once, on the middle body, in marks for its colours. A new garment is a row here.

type Made = { pieces: Baked[]; cover: Sdf[] }
const WHOLE = new Set(['buttons', 'clips'])
/** pieces that follow the body in one way */
const worn = (w: Worn | Piece[], way: Way = {}): Made => {
  const [pieces, cover] = Array.isArray(w) ? [w, []] : [w.pieces, w.cover]
  return { pieces: pieces.map((p) => ({ ...p, way: { ...way, ...(WHOLE.has(p.name) || (p.name === 'belt' && p.kind === 'metal') ? { whole: true } : {}) } })), cover }
}
const join = (...m: Made[]): Made => ({ pieces: m.flatMap((q) => q.pieces), cover: m.flatMap((q) => q.cover) })
const headOf = (s: Self) => s.head as unknown as EngineHead

// ── the person ──
const person: Spec[] = [
  { id: 'head', slot: 'head', name: 'ראש', colors: ['#eebd9a', '#c4655c', '#d9604a'], make: () => ({ pieces: middle(0).skinPieces, cover: [] }) },
  { id: 'head-old', slot: 'head', name: 'ראש עם קמטים', colors: ['#eebd9a', '#c4655c', '#d9604a'], make: () => ({ pieces: middle(1).skinPieces, cover: [] }) },
  { id: 'body', slot: 'body', name: 'גוף', colors: ['#eebd9a', '#c4655c', '#d9604a'], make: () => ({ pieces: middle(0).bodyPieces, cover: [] }) },
  {
    id: 'eyes',
    slot: 'eyes',
    name: 'עיניים',
    colors: ['#5b3a22'],
    make: (s) => {
      const { head, body } = s
      const H = body.b.head
      return {
        cover: [],
        pieces: [
          {
            name: 'eyes',
            f: onNeck(body, head.eyeball),
            lo: fromHead(body, [-0.056, -0.022, 0.05]),
            hi: fromHead(body, [0.056, 0.022, 0.09]),
            h: 0.0024 * H,
            tris: 420,
            kind: 'eye',
            look: [1, 0, 0],
            part: (x) => (x > 0 ? 1 : 0),
            uv: (x, y, z, part) => {
              const [hx, hy] = toHead(body, [x, y, z])
              // (from the pupil's middle, in balls' radii: a hundredth stands for one, see `draw.ts`)
              return [(hx - (part ? 1 : -1) * (EYE[0] - 0.0009)) / head.er, (hy + 0.0002) / head.er]
            },
            bones: s.rigid('head'),
            mirror: true,
            way: { of: 'eye' },
          },
        ],
      }
    },
  },
]
const brow = (id: string, name: string, h: (t: number) => number, out?: number): Spec => ({
  id,
  slot: 'brows',
  name,
  colors: ['#5a3a22'],
  make: (s) => ({
    cover: [],
    pieces: [
      {
        name: 'brows',
        f: onNeck(s.body, headOf(s).browOf(h, out)),
        lo: fromHead(s.body, [-0.062, 0.008, 0.03]),
        hi: fromHead(s.body, [0.062, 0.042, 0.105]),
        h: 0.0013 * s.body.b.head,
        tris: 320,
        kind: 'hair',
        look: [1, 0, 0],
        uv: (x, y) => [y * 0.7 + Math.abs(x) * 0.35, x],
        bones: s.rigid('head'),
        light: true,
        mirror: true,
        way: { of: 'brow' },
      },
    ],
  }),
})
const brows: Spec[] = [
  brow('brows-soft', 'גבות עדינות', (t) => 0.0026 * smooth(-0.1, 0.18, t) * (1 - 0.72 * smooth(0.45, 1, t))),
  brow('brows-full', 'גבות מלאות', (t) => 0.0032 * smooth(-0.12, 0.12, t) * (1 - 0.7 * smooth(0.5, 1, t)), 0.0014),
  brow('brows-bushy', 'גבות עבות', (t) => 0.0043 * smooth(-0.15, 0.1, t) * (1 - 0.55 * smooth(0.6, 1, t)) + 0.0005 * Math.sin(t * 60), 0.0024),
]
const lash = (id: string, name: string, thick: number, long: number): Spec => ({
  id,
  slot: 'lashes',
  name,
  colors: ['#1c1310'],
  make: (s) => ({
    cover: [],
    pieces: [
      {
        name: 'lashes',
        f: onNeck(s.body, headOf(s).lashOf(thick, long)),
        lo: fromHead(s.body, [-0.062, -0.012, 0.04]),
        hi: fromHead(s.body, [0.062, 0.022, 0.1]),
        h: 0.0009 * s.body.b.head,
        tris: 320,
        kind: 'rubber',
        look: [1, 0, 0],
        bones: s.rigid('head'),
        light: true,
        mirror: true,
        way: { of: 'lash' },
      },
    ],
  }),
})
const lashes: Spec[] = [lash('lash-thin', 'קו עדין', 0.85, 0.0006), lash('lash-long', 'ריסים ארוכים', 1.4, 0.0034)]

// ── tops: whole ones, sleeves and all, whatever goes over them ──
const tops: Spec[] = []
const T = (id: string, name: string, colors: string[], o: Omit<TopWish, 'color'>, more: Partial<Spec> = {}, extra?: (s: Self, w: Worn) => Made) =>
  tops.push({
    id,
    slot: 'top',
    name,
    colors,
    cloth: true,
    tuck: o.tuck,
    bulk: 1,
    ...more,
    make: (s) => {
      const w = top(s, { color: ONE, color2: TWO, ...o })
      return extra ? join(worn(w), extra(s, w)) : worn(w)
    },
  })
const slimSleeve: [number, number] = [0.009, 0.012]
T(
  'tee',
  'חולצת טי',
  ['#3f7d5a', '#f3efe6', '#35694c'],
  { sleeve: 0.27, fold: 0.6, loose: 0.6, ease: 0.0135, hem: 0.925, neck: 'crew', rib: THREE, cuff: THREE, wide: [0.011, 0.018] },
  { tags: ['out'] },
)
T('tee-in', 'חולצת טי בפנים', ['#f3f1ec', '#c8473f', '#e6e2da'], {
  sleeve: 0.27,
  fold: 0.5,
  loose: 0.15,
  ease: 0.008,
  hem: 1.03,
  tuck: true,
  neck: 'crew',
  rib: THREE,
  cuff: THREE,
  wide: [0.01, 0.016],
})
T('long-in', 'חולצה ארוכה', ['#f4ecdc', '#c8473f', '#c8473f'], {
  kind: 'stripes',
  sleeve: 1.0,
  loose: 0.12,
  hem: 1.03,
  tuck: true,
  ease: 0.008,
  neck: 'crew',
  rib: THREE,
  wide: slimSleeve,
})
T('tank', 'גופייה', ['#e3a73b', '#f5ead0', '#c98a28'], { sleeve: 0, loose: 0.15, hem: 1.03, tuck: true, ease: 0.0065, neck: 'scoop', rib: THREE, fold: 0.4 })
T(
  'shirt',
  'חולצה מכופתרת',
  ['#f4f2ee', '#9bb0c4', '#ffffff'],
  { sleeve: 1.0, loose: 0.3, hem: 1.03, tuck: true, ease: 0.0078, neck: 'shirt', buttons: THREE, cuff: ONE, wide: [0.011, 0.014], big: 0.8 },
  { tags: ['collar'] },
)
T(
  'shirt-rolled',
  'חולצת משבצות מופשלת',
  ['#b53a30', '#2c3a52', '#efe6d2'],
  { kind: 'plaid', sleeve: 0.6, loose: 0.3, hem: 1.03, tuck: true, ease: 0.0082, neck: 'shirt', buttons: THREE, cuff: ONE, wide: [0.012, 0.016], fold: 1.1, big: 0.8, open: 0.4 },
  { tags: ['collar'] },
)
T(
  'polo',
  'חולצת פולו',
  ['#6f8f4e', '#f3efe6', '#f3efe6'],
  { sleeve: 0.3, loose: 0.55, hem: 0.925, ease: 0.0135, neck: 'shirt', buttons: THREE, cuff: ONE, wide: [0.011, 0.018], fold: 0.6, big: 0.72 },
  { tags: ['out', 'collar'] },
)
T('blouse', 'חולצה רחבה פרחונית', ['#efe2ea', '#a0567a', '#d9a9c0'], {
  kind: 'flowers',
  sleeve: 0.5,
  loose: 0.35,
  hem: 1.03,
  tuck: true,
  ease: 0.0085,
  neck: 'scoop',
  rib: THREE,
  cuff: THREE,
  wide: [0.012, 0.034],
  fold: 1.2,
})
T(
  'jersey',
  'סוודר',
  ['#c96f4a', '#eadbc0', '#a9532f'],
  { kind: 'knit', sleeve: 1.0, loose: 0.65, hem: 0.945, ease: 0.0145, neck: 'crew', rib: THREE, wide: [0.013, 0.021], fold: 1.1 },
  { bulk: 2, tags: ['out'] },
)
T(
  'rollneck',
  'גולף',
  ['#efe7d8', '#7a6a45', '#efe7d8'],
  { kind: 'knit', sleeve: 1.0, loose: 0.55, hem: 0.965, ease: 0.013, neck: 'high', rib: THREE, wide: [0.012, 0.018], fold: 0.9 },
  { bulk: 2, tags: ['out', 'high', 'plain'] },
)
T(
  'hoodie',
  'קפוצ׳ון',
  ['#e2683c', '#f6f0e4', '#c9552c'],
  { kind: 'knit', sleeve: 1.0, loose: 0.95, hem: 0.92, ease: 0.019, neck: 'crew', rib: THREE, wide: [0.016, 0.024], fold: 1.35 },
  { bulk: 3, tags: ['out', 'hood'] },
  (s, w) => {
    const h = worn(hood(s, { color: ONE, kind: 'knit' }, TWO), { off: 0.02 })
    const on = w.surface as Sdf
    const shape = poly([
      [-0.085, 0.965],
      [0.085, 0.965],
      [0.085, 1.0],
      [0.052, 1.062],
      [-0.052, 1.062],
      [-0.085, 1.0],
    ])
    return join(h, {
      cover: [],
      pieces: [
        {
          name: 'pocket',
          f: layer(on, 0.0035, 0.0045, (x, y) => shape(x, y)),
          lo: [-0.11, 0.94, 0],
          hi: [0.11, 1.09, 0.28],
          h: 0.0045,
          tris: 300,
          kind: 'knit',
          look: [0, 0, 1],
          uv: (x, y) => [x, y],
        },
      ],
    })
  },
)
const dress = (id: string, name: string, colors: string[], t: Omit<TopWish, 'color'>, k: Parameters<typeof skirt>[1], sash: boolean): Spec => ({
  id,
  slot: 'top',
  name,
  colors,
  cloth: true,
  bulk: 1,
  instead: ['bottom'],
  tags: ['out', 'dress'],
  make: (s) =>
    join(
      worn(top(s, { color: ONE, color2: TWO, hem: 1.055, tuck: true, ...t })),
      worn(skirt(s, k), { hang: true }),
      sash ? worn(belt(s, s.body.trunk(0, 0.0095), 1.078, { color: THREE, half: 0.016, out: 0.0035 })) : { pieces: [], cover: [] },
    ),
})
const dresses: Spec[] = [
  dress(
    'sundress',
    'שמלת קיץ',
    ['#1f7a78', '#ffd9c2', '#e0a94a'],
    { kind: 'flowers', sleeve: 0, loose: 0, ease: 0.0065, neck: 'scoop', rib: ONE, fold: 0.25 },
    { color: ONE, color2: TWO, kind: 'flowers', waist: 1.1, hem: 0.56, flare: 1.6, folds: 8, deep: 0.02, tris: 2600, ease: 0.009 },
    true,
  ),
  dress(
    'shirtdress',
    'שמלת חולצה',
    ['#6b8cae', '#f3ead8', '#6e4528'],
    { sleeve: 0.5, loose: 0, ease: 0.0075, neck: 'shirt', buttons: TWO, cuff: ONE, wide: [0.011, 0.018], fold: 0.6, big: 0.8 },
    { color: ONE, color2: TWO, waist: 1.1, hem: 0.5, flare: 1.4, folds: 10, deep: 0.014, tris: 2600, ease: 0.0095 },
    true,
  ),
]

// ── on the legs ──
const legs: Spec[] = []
type LegO = Parameters<typeof trousers>[1]
const L = (id: string, name: string, colors: string[], o: Omit<LegO, 'color'>, more: Partial<Spec> = {}, extra?: (s: Self) => Made) =>
  legs.push({
    id,
    slot: 'bottom',
    name,
    colors,
    cloth: true,
    bulk: 1,
    ...more,
    make: (s) => (extra ? join(worn(trousers(s, { color: ONE, color2: TWO, ...o })), extra(s)) : worn(trousers(s, { color: ONE, color2: TWO, ...o }))),
  })
L('jeans', 'ג׳ינס', ['#47678c', '#d8a45a', '#7f9cbd'], {
  kind: 'denim',
  waist: 1.05,
  to: 0.985,
  wide: [
    [0, 0.011],
    [0.35, 0.014],
    [0.6, 0.015],
    [1, 0.024],
  ],
  belt: { color: '#0000ff', buckle: TWO },
})
L(
  'slim',
  'מכנס צר',
  ['#3f5878', '#d8a45a', '#5a3820'],
  {
    kind: 'denim',
    waist: 1.05,
    to: 0.96,
    wide: [
      [0, 0.007],
      [0.4, 0.009],
      [0.6, 0.0055],
      [0.72, 0.004],
      [1, 0.005],
    ],
    belt: { color: THREE, buckle: TWO },
  },
  { slim: true },
)
L(
  'wide',
  'מכנס רחב',
  ['#8a6a45', '#c9ac7e', '#5a3820'],
  {
    kind: 'cord',
    waist: 1.05,
    to: 0.99,
    wide: [
      [0, 0.013],
      [0.4, 0.027],
      [1, 0.05],
    ],
    fold: 0.9,
    belt: { color: THREE, buckle: TWO },
  },
  { bulk: 2, tags: ['wide'] },
)
L('chinos', 'מכנס מקופל', ['#b9a27a', '#cdb891', '#8a6a45'], {
  waist: 1.05,
  to: 0.9,
  wide: [
    [0, 0.01],
    [0.5, 0.014],
    [1, 0.018],
  ],
  cuff: TWO,
  belt: { color: THREE, buckle: TWO },
})
L('suit-trousers', 'מכנס חליפה', ['#27324a', '#141a28', '#17100c'], {
  waist: 1.05,
  to: 0.985,
  wide: [
    [0, 0.01],
    [0.4, 0.014],
    [1, 0.021],
  ],
  fold: 0.5,
  belt: { color: THREE, buckle: TWO },
})
L('shorts', 'מכנסיים קצרים', ['#8a7f5c', '#7a7050', '#f3efe6'], {
  waist: 1.05,
  to: 0.44,
  wide: [
    [0, 0.013],
    [0.3, 0.021],
    [0.5, 0.032],
  ],
  seam: TWO,
  fold: 0.6,
  tris: 1700,
})
L(
  'leggings',
  'טייץ',
  ['#3a3440', '#8d8296', '#3a3440'],
  {
    waist: 1.04,
    band: false,
    to: 1.0,
    wide: [
      [0, 0.0035],
      [1, 0.0035],
    ],
    fold: 0.15,
    tris: 1700,
    ease: 0.0095,
  },
  { slim: true },
)
L(
  'dungarees',
  'אוברול',
  ['#41658f', '#d8a45a', '#c9a24a'],
  {
    kind: 'denim',
    waist: 1.06,
    to: 0.95,
    wide: [
      [0, 0.013],
      [0.3, 0.019],
      [0.6, 0.022],
      [1, 0.03],
    ],
    fold: 1,
  },
  { takes: 1, tags: ['bib'] },
  (s) => worn(bib(s, s.body.trunk(0.22, 0.0155), { color: ONE, color2: TWO, kind: 'denim' }, { waist: 1.045, metal: THREE }), { off: 0.014 }),
)
const K = (id: string, name: string, colors: string[], o: Omit<Parameters<typeof skirt>[1], 'color'>, more: Partial<Spec> = {}, extra?: (s: Self) => Made): Spec => ({
  id,
  slot: 'bottom',
  name,
  colors,
  cloth: true,
  bulk: 1,
  ...more,
  make: (s) => {
    const m = worn(skirt(s, { color: ONE, color2: TWO, ...o }), { hang: true })
    return extra ? join(m, extra(s)) : m
  },
})
const skirts: Spec[] = [
  K('skirt-short', 'חצאית קפלים', ['#9a3b3f', '#26304a', '#9a3b3f'], { kind: 'plaid', waist: 1.075, hem: 0.62, flare: 1.42, folds: 14, deep: 0.014, ease: 0.011 }, { tags: ['skirt'] }),
  K('skirt-knee', 'חצאית לברך', ['#d9c39a', '#7b4b2e', '#8a5a36'], { waist: 1.075, hem: 0.47, flare: 1.4, folds: 8, deep: 0.018, trim: THREE, ease: 0.011 }, { tags: ['skirt'] }),
  K(
    'skirt-long',
    'חצאית ארוכה',
    ['#6b5a80', '#ede3ec', '#a78db5'],
    { waist: 1.075, hem: 0.24, flare: 1.42, folds: 10, deep: 0.018, trim: THREE, ease: 0.011, tris: 2600 },
    { tags: ['skirt', 'long'] },
  ),
  K('pinafore', 'סרפן', ['#5b4a52', '#f2e4d0', '#e2b25c'], { kind: 'cord', waist: 1.075, hem: 0.52, flare: 1.4, folds: 8, deep: 0.016, ease: 0.011 }, { takes: 1, tags: ['bib', 'skirt'] }, (s) =>
    worn(bib(s, s.body.trunk(0.22, 0.0155), { color: ONE, color2: TWO, kind: 'cord' }, { waist: 1.055, metal: THREE }), { off: 0.014 }),
  ),
]

// ── over it ──
const over: Spec[] = []
const J = (id: string, name: string, colors: string[], o: Omit<Parameters<typeof jacket>[1], 'color'>, more: Partial<Spec> = {}, extra?: (s: Self, w: Worn) => Made) =>
  over.push({
    id,
    slot: 'over',
    name,
    colors,
    takes: 2,
    ...more,
    make: (s) => {
      const w = jacket(s, { color: ONE, color2: TWO, ...o })
      const m = worn(w, { off: 0.024, hang: !!o.coat })
      return extra ? join(m, extra(s, w)) : m
    },
  })
J(
  'waistcoat',
  'וסט',
  ['#6e4a2c', '#5a3a22', '#d9b04a'],
  {
    kind: 'leather',
    sleeve: 0,
    hem: 0.975,
    open: [0.05, 0.05],
    ease: 0.0205,
    loose: 0.6,
    lapel: { color: TWO, low: 1.17, wide: 0.7 },
    pockets: TWO,
    buttons: { color: THREE, at: [1.05, 1.12], x: 0.062 },
    fold: 0.4,
    tris: 2600,
  },
  { tags: ['suit'] },
)
J('cardigan', 'קרדיגן', ['#d98a7a', '#c47364', '#f3e6d0'], {
  kind: 'knit',
  hem: 0.89,
  open: [0.07, 0.05],
  ease: 0.0225,
  loose: 0.72,
  rib: TWO,
  wide: [0.018, 0.023],
  pockets: TWO,
  buttons: { color: THREE, at: [0.97, 1.06, 1.15], x: 0.08 },
})
J('denim-jacket', 'ז׳קט ג׳ינס', ['#6f95bd', '#7da2c8', '#c9853a'], {
  kind: 'denim',
  color2: THREE,
  hem: 0.965,
  open: [0.055, 0.062],
  ease: 0.0235,
  loose: 0.72,
  collar: { color: TWO, kind: 'denim', big: 1.0 },
  pockets: TWO,
  wide: [0.018, 0.021],
  buttons: { color: THREE, at: [1.02, 1.12, 1.22, 1.32], x: 0.072 },
})
J('varsity', 'ז׳קט קולג׳', ['#24507a', '#efe6d4', '#f0e8d8'], {
  kind: 'knit',
  hem: 0.95,
  open: [0.045, 0.058],
  ease: 0.0235,
  loose: 0.8,
  rib: THREE,
  sleeveColor: TWO,
  sleeveKind: 'leather',
  pockets: TWO,
  wide: [0.019, 0.024],
})
J(
  'blazer',
  'ז׳קט חליפה',
  ['#27324a', '#202a40', '#141a28'],
  {
    hem: 0.865,
    open: [
      [0.86, 0.05],
      [0.93, 0.018],
      [0.99, 0.001],
      [1.1, 0.001],
      [1.2, 0.026],
      [1.36, 0.056],
      [1.45, 0.07],
    ],
    ease: 0.0195,
    loose: 0.45,
    lapel: { color: TWO, low: 1.11 },
    pockets: TWO,
    buttons: { color: THREE, at: [1.0, 1.085], x: 0 },
    wide: [0.0165, 0.018],
    fold: 0.5,
  },
  { takes: 1, tags: ['suit'] },
)
J(
  'raincoat',
  'מעיל גשם',
  ['#f2b51d', '#d99a10', '#e8f0f0'],
  {
    kind: 'rubber',
    hem: 0.7,
    open: [0, 0],
    ease: 0.0235,
    loose: 0.9,
    wide: [0.019, 0.028],
    coat: { hem: 0.6, flare: 1.42 },
    collar: { color: ONE, kind: 'rubber', big: 1.15 },
    pockets: TWO,
    buttons: { color: THREE, at: [0.82, 0.97, 1.12, 1.27], x: 0 },
    fold: 0.7,
    tris: 3400,
  },
  { tags: ['coat'] },
)
J(
  'coat',
  'מעיל ארוך',
  ['#d2b48a', '#c4a478', '#5a4028'],
  {
    hem: 0.9,
    open: [
      [0.4, 0],
      [1.12, 0],
      [1.2, 0.02],
      [1.36, 0.05],
      [1.45, 0.06],
    ],
    ease: 0.0205,
    loose: 0.12,
    lapel: { color: TWO, low: 1.12, wide: 1.1 },
    coat: { hem: 0.44, flare: 1.32 },
    pockets: TWO,
    wide: [0.0175, 0.024],
    buttons: { color: THREE, at: [1.0, 1.13], x: 0.055, pair: true },
    fold: 0.7,
    tris: 4200,
  },
  { tags: ['coat', 'suit'] },
  (s, w) => worn(belt(s, w.surface as Sdf, 1.065, { color: THREE, buckle: TWO, half: 0.019, out: 0.004 }), { off: 0.024, hang: true }),
)
over.push({
  id: 'apron',
  slot: 'over',
  name: 'סינר',
  colors: ['#5f6f52', '#eadbc0', '#7b4b2e'],
  cloth: true,
  takes: 2,
  tags: ['bib'],
  make: (s) => {
    const { body } = s
    const on: Sdf = (x, y, z) => smin(body.trunk(0.6, 0.0205)(x, y, z), body.leg((t) => body.LEG(Math.min(1, t)) + 0.034, -0.02, 0.6)(Math.abs(x), y, z), 0.09)
    const shape = poly([
      [-0.17, 0.62],
      [0.17, 0.62],
      [0.178, 0.95],
      [0.15, 1.06],
      [0.098, 1.11],
      [0.085, 1.3],
      [-0.085, 1.3],
      [-0.098, 1.11],
      [-0.15, 1.06],
      [-0.178, 0.95],
    ])
    const pocket = poly([
      [-0.09, 0.8],
      [0.09, 0.8],
      [0.09, 0.915],
      [-0.09, 0.915],
    ])
    const strap = (x: number, y: number, z: number) => Math.max(Math.abs(Math.abs(x) - mix(0.074, 0.05, smooth(0.02, -0.06, z))) - 0.0125, 1.28 - y)
    const uv = (x: number, y: number): [number, number] => [x, y]
    return join(
      {
        cover: [(x, y, z) => Math.max(on(x, y, z), 0.022 + shape(x, y), 0.02 - z)],
        pieces: [
          {
            name: 'apron',
            f: layer(on, 0.003, 0.0045, (x, y) => shape(x, y)),
            lo: [-0.21, 0.6, 0],
            hi: [0.21, 1.33, 0.32],
            h: 0.0058,
            tris: 1700,
            kind: 'cloth',
            look: [1, 0, 0],
            look2: [0, 1, 0],
            uv,
            way: { off: 0.022, hang: true },
          },
          {
            name: 'pocket',
            f: layer(on, 0.0068, 0.004, (x, y) => pocket(x, y)),
            lo: [-0.11, 0.78, 0],
            hi: [0.11, 0.94, 0.32],
            h: 0.0046,
            tris: 260,
            kind: 'cloth',
            look: [0, 1, 0],
            uv,
            way: { off: 0.022, hang: true },
          },
          {
            name: 'straps',
            f: layer(on, 0.0048, 0.0036, strap, 0),
            lo: [0, 1.26, -0.2],
            hi: [0.15, 1.5, 0.3],
            h: 0.0042,
            tris: 520,
            kind: 'cloth',
            look: [0, 1, 0],
            uv,
            mirror: true,
            way: { off: 0.022 },
          },
        ],
      },
      worn(
        belt(s, (x, y, z) => on(x, y, z), 1.055, { color: TWO, half: 0.0125, out: 0.0055 }),
        { off: 0.022 },
      ),
    )
  },
})

// ── round the neck ──
const neck: Spec[] = [
  {
    id: 'scarf',
    slot: 'neck',
    name: 'צעיף',
    colors: ['#d9a233', '#c6533b'],
    cloth: true,
    tags: ['round'],
    make: (s) => worn(scarf(s, { color: ONE, color2: TWO, kind: 'knit' }, s.body.trunk(0.6, 0.021)), { off: 0.024 }),
  },
  {
    id: 'tie',
    slot: 'neck',
    name: 'עניבה',
    colors: ['#8e2a36', '#e8c9a0'],
    cloth: true,
    tuck: true,
    tags: ['tie', 'round'],
    make: (s) => worn(tie(s, s.body.trunk(0.3, 0.0105), { color: ONE, color2: TWO, kind: 'stripes', long: 1.05 }), { off: 0.01 }),
  },
  {
    id: 'bow',
    slot: 'neck',
    name: 'פפיון',
    colors: ['#c8473f', '#f4ecdc'],
    cloth: true,
    tags: ['tie', 'round'],
    make: (s) => worn(tie(s, s.body.trunk(0.3, 0.0125), { color: ONE, color2: TWO, bow: true }), { off: 0.01, whole: true }),
  },
  {
    id: 'braces',
    slot: 'neck',
    name: 'שלייקס',
    colors: ['#3b2a20'],
    tuck: true,
    make: (s) => worn(braces(s, s.body.trunk(0.3, 0.0125), ONE, 1.05), { off: 0.012 }),
  },
  {
    id: 'kerchief',
    slot: 'neck',
    name: 'בנדנה',
    colors: ['#b5483a', '#f3e6cc'],
    cloth: true,
    tags: ['round'],
    make: (s) => {
      const { body } = s
      const on: Sdf = (x, y, z) => smin(body.trunk(0.3, 0.0165)(x, y, z), body.neck(x, y, z) - 0.009, 0.03)
      const tri = poly([
        [-0.088, 1.455],
        [0.088, 1.455],
        [0.07, 1.4],
        [0, 1.325],
        [-0.07, 1.4],
      ])
      const roll: Sdf = (x, y, z) => {
        const v = y + 0.34 * (z + 0.014) - 1.452
        const d = on(x, y, z)
        return smax(Math.max(d - 0.0115 - 0.0022 * Math.sin(v * 330 + Math.atan2(x, z) * 3), -d - 0.006), Math.abs(v) - 0.014, 0.007)
      }
      const f: Sdf = (x, y, z) => smin(roll(x, y, z), layer(on, 0.0045, 0.0042, (p, q) => tri(p, q))(x, y, z) - 0.0008 * Math.sin(x * 160 + y * 60), 0.006)
      return {
        cover: [],
        pieces: [
          {
            name: 'kerchief',
            f,
            lo: [-0.12, 1.3, -0.13],
            hi: [0.12, 1.5, 0.24],
            h: 0.0045,
            tris: 1100,
            kind: 'dots',
            look: [1, 0, 0],
            look2: [0, 1, 0],
            uv: (x, y) => [x, y],
            bones: (x, y, z) => blend(body.move(x, y, z), [[boneOf('chest'), 1]], 0.75),
            way: { off: 0.018 },
          },
        ],
      }
    },
  },
]

// ── on the feet ──
const F = (id: string, name: string, colors: string[], o: Partial<Parameters<typeof shoes>[1]> & { kind: Parameters<typeof shoes>[1]['kind'] }, more: Partial<Spec> = {}): Spec => ({
  id,
  slot: 'shoes',
  name,
  colors,
  ...more,
  make: (s) => {
    const m = worn(shoes(s, { color: ONE, sole: TWO, lace: ['sneaker', 'boot', 'leather'].includes(o.kind) ? THREE : undefined, ...o }))
    const shaft = o.high ?? { sneaker: 0.112, boot: 0.26, leather: 0.095, sandal: 0, welly: 0.36, flat: 0.06 }[o.kind]
    // the foot inside is not seen; it stands on its sole
    if (o.kind === 'flat') m.cover.push((_x, y, z) => Math.max(y - 0.1, Math.min(y - 0.026, 0.07 - z, z + 0.028)))
    else if (o.kind !== 'sandal') m.cover.push((_x, y) => y - shaft + 0.02)
    return m
  },
})
const feet: Spec[] = [
  F('trainers', 'נעלי ספורט', ['#f5f3ee', '#ffffff', '#c8473f'], { kind: 'sneaker', accent: THREE }),
  F('boots', 'מגפונים', ['#6e4528', '#3a2a20', '#e8d9b8'], { kind: 'boot', high: 0.19 }),
  F('tall-boots', 'מגפיים גבוהים', ['#6a3f22', '#2e1d12', '#2e1d12'], { kind: 'boot', high: 0.33, lace: undefined }, { tags: ['tall'] }),
  F('wellies', 'מגפי גומי', ['#c9402f', '#f1e6d2', '#ffffff'], { kind: 'welly', accent: THREE }, { tags: ['tall'] }),
  F('leather', 'נעלי עור', ['#4a2e1e', '#241812', '#241812'], { kind: 'leather' }),
  F('sandals', 'סנדלים', ['#b5763a', '#caa06a'], { kind: 'sandal' }),
  F('flats', 'נעלי בובה', ['#8c3548', '#2a1c1e'], { kind: 'flat' }),
]
const sock: Spec[] = [
  { id: 'socks', slot: 'socks', name: 'גרביים', colors: ['#f3efe6', '#2f6f8f'], cloth: true, make: (s) => worn(socks(s, { color: ONE, color2: TWO, kind: 'stripes' }, 0.27)) },
  { id: 'socks-low', slot: 'socks', name: 'גרביים נמוכים', colors: ['#f3efe6', '#c8473f'], cloth: true, make: (s) => worn(socks(s, { color: ONE, color2: TWO }, 0.16)) },
  {
    id: 'tights',
    slot: 'socks',
    name: 'גרביונים',
    colors: ['#c9a790', '#8d6f60'],
    make: (s) =>
      worn(
        trousers(s, {
          color: ONE,
          waist: 0.99,
          band: false,
          to: 1.02,
          wide: [
            [0, 0.0022],
            [1, 0.0026],
          ],
          fold: 0,
          tris: 1500,
          ease: 0.0025,
        }),
      ),
  },
]

// ── hair ──
const H = (id: string, name: string, make: (s: Self) => Piece | Piece[], colors = ['#6b4128', '#8f5e3a'], more: Partial<Spec> = {}): Spec => ({
  id,
  slot: 'hair',
  name,
  colors,
  ...more,
  make: (s) => {
    const q = make(s)
    const list = Array.isArray(q) ? q : [q]
    const m = worn(list, { of: 'hair' })
    // (the skin well under it is not drawn)
    return { pieces: m.pieces, cover: list.filter((p) => p.name === 'hair').map((p) => (x, y, z) => p.f(x, y, z) + 0.002) }
  },
})
const hair: Spec[] = [
  H('long', 'שיער ארוך גלי', falling({ long: 0.29, wide: 1.03, wave: 0.0065, part: 0.026, layers: 0.02, tris: 5000 })),
  H('bob', 'קארה עם פוני', (s) => bob(s, { long: 0.082, fringe: 0.037, tips: TWO }), ['#17131a', '#2c2632']),
  H('bob-open', 'קארה פתוח', (s) => bob(s, { long: 0.075, wave: 0.004, tips: TWO })),
  H(
    'plaits',
    'שתי צמות',
    (s) => {
      const at: V3 = [0.079, -0.048, -0.032]
      const [fl, fr] = [flowTo(at), flowTo([-at[0], at[1], at[2]])]
      const pulled = sleek({
        flow: (x, y, z) => (x > 0 ? fl(x, y, z) : fr(x, y, z)),
        thick: (x, y) => 0.0078 - 0.0065 * Math.exp(-((x / 0.0022) ** 2)) * smooth(-0.02, 0.03, y),
        line: hairline({ high: 0.002, temple: 0.004 }),
        deep: 0.0022,
        every: 0.009,
      })
      const plaits = [1, -1].flatMap((k) =>
        plait(
          [
            [at[0] * k, at[1], at[2]],
            [0.098 * k, -0.085, -0.008],
            [0.1 * k, -0.135, 0.034],
            [0.092 * k, -0.19, 0.06],
          ],
          0.0165,
          3.2,
        ),
      )
      const bow = (k: number): Sdf => ring([0.092 * k, -0.205, 0.0625], 0.0085, 0.0052, [0.5, 0, 0])
      return [
        hairPiece(s, { ...pulled, locks: plaits, tris: 3600, lo: [-0.14, -0.23, -0.13], hi: [0.14, 0.15, 0.12], h: 0.0034, tips: TWO, melt: 0.003 }),
        {
          name: 'bows',
          f: onNeck(s.body, (x, y, z) => Math.min(bow(1)(x, y, z), bow(-1)(x, y, z))),
          lo: fromHead(s.body, [-0.12, -0.23, 0.03]),
          hi: fromHead(s.body, [0.12, -0.18, 0.1]),
          h: 0.003,
          tris: 240,
          kind: 'cloth',
          look: [0, 0, 1],
          bones: s.rigid('head'),
        },
      ]
    },
    ['#7a4520', '#a0642f', '#d23f36'],
  ),
  H(
    'bun',
    'גולגול',
    (s) => {
      const to: V3 = [0, 0.085, -0.098]
      const pulled = sleek({ flow: flowTo(to), thick: () => 0.0085, line: hairline({ high: 0, temple: 0.003 }), deep: 0.0026, every: 0.0095 })
      const c: V3 = [0, 0.112, -0.112]
      const n = norm([0, 0.62, -0.78])
      const bun: Sdf = (x, y, z) => {
        const p: V3 = [x - c[0], y - c[1], z - c[2]]
        const up = p[0] * n[0] + p[1] * n[1] + p[2] * n[2]
        const [u, v] = [p[0], p[1] * 0.78 + p[2] * 0.62]
        const rho = Math.hypot(u, v)
        const coil = Math.abs(Math.sin(Math.atan2(v, u) * 0.5 + rho * 150 + up * 40))
        return Math.hypot(rho / 0.047, up / 0.035) * 0.04 - 0.04 - 0.0034 * (coil - 0.5)
      }
      return hairPiece(s, { ...pulled, more: [bun], tris: 3600, lo: [-0.12, -0.12, -0.18], hi: [0.12, 0.18, 0.12], h: 0.0034, melt: 0.003, tips: TWO })
    },
    ['#cfcac2', '#e6e2da'],
  ),
  H(
    'ponytail',
    'קוקו',
    (s) => {
      const to: V3 = [0, 0.06, -0.112]
      const pulled = sleek({ flow: flowTo(to), thick: () => 0.0085, line: hairline({ high: 0.001, temple: 0.004, burn: 0.004 }), deep: 0.0026, every: 0.0095 })
      const locks = tail(s, to, { long: 0.21, count: 9, w: 0.0165, out: [0, 0.75, -1], spread: 0.34, wave: 0.004, worn: s.body.trunk(0.3, 0.02), seed: 6 })
      return [
        hairPiece(s, { ...pulled, locks, tris: 4200, lo: [-0.12, -0.24, -0.24], hi: [0.12, 0.17, 0.12], h: 0.0036, melt: 0.0035, tips: TWO, hang: true }),
        {
          name: 'bows',
          f: onNeck(s.body, ring([0, 0.0665, -0.121], 0.0165, 0.0052, [Math.PI / 2 - 0.6, 0, 0])),
          lo: fromHead(s.body, [-0.03, 0.03, -0.15]),
          hi: fromHead(s.body, [0.03, 0.1, -0.09]),
          h: 0.0028,
          tris: 200,
          kind: 'cloth',
          look: [0, 0, 1],
          bones: s.rigid('head'),
        },
      ]
    },
    ['#8a3d1c', '#c06a34', '#e0a63a'],
  ),
  H(
    'swept',
    'סרוק לאחור',
    (s) => {
      const swept = sleek({
        flow: (x, y, z) => [x + 0.12 * Math.max(0, 0.03 - y) * Math.sign(x) + 0.1 * z * x, -z + y * 0.3],
        line: hairline({ high: 0.001, temple: 0.008, burn: 0.012 }),
        thick: (x, y, z) =>
          0.0055 + 0.0165 * smooth(0.045, 0.1, y) * smooth(-0.07, 0.06, z) * (1 - 0.35 * smooth(0.02, 0.07, Math.abs(x))) - 0.005 * Math.exp(-(((x - 0.043) / 0.0035) ** 2)) * smooth(0.05, 0.08, y),
        deep: 0.0034,
        every: 0.0125,
      })
      return hairPiece(s, { ...swept, tris: 3000, h: 0.003, tips: TWO })
    },
    ['#2a1c14', '#4a3220'],
  ),
  H('short', 'קצר', (s) => {
    const line = hairline({ burn: 0.014, nape: 0.006, temple: 0.004 })
    const locks = shortLocks({
      rows: [
        [1.3, 7, 0.05],
        [1.02, 14, 0.055],
        [0.76, 17, 0.055],
        [0.5, 17, 0.045],
      ],
      way: (a, b) => [Math.sin(a) * 0.5 + 0.35, -0.2 - 0.6 * (1.2 - b), Math.cos(a) * 0.5 + 0.55],
      w: 0.0135,
      lift: 0.011,
      fall: 0.7,
      seed: 14,
    }).filter((l) => l.p[2] < 0.045 || l.p[1] > 0.076)
    const sides = shortLocks({
      rows: [
        [0.24, 16, 0.04],
        [0.0, 14, 0.036],
        [-0.28, 11, 0.034],
      ],
      arc: [1.36, Math.PI * 2 - 1.36],
      way: (a) => [Math.sin(a) * 0.35, -1, Math.cos(a) * 0.35 - 0.35],
      w: 0.0105,
      lift: 0.0085,
      seed: 3,
    })
    return hairPiece(s, { cap: cap(() => 0.0085, line), locks: [...locks, ...sides], tris: 3600, h: 0.0032, tips: TWO, melt: 0.004 })
  }),
  H(
    'crop',
    'קצוץ',
    (s) =>
      hairPiece(s, { cap: cap((x, y, z) => 0.0052 + 0.001 * lumps(x * 180, y * 180, z * 180, 3), hairline({ burn: 0.012, temple: 0.003, nape: 0.004 }), 0.004), kind: 'fur', tris: 1500, h: 0.0032 }),
    ['#1b1411', '#3a2a22'],
  ),
  H(
    'curls',
    'תלתלים',
    (s) => {
      const line = hairline({ high: 0.002 })
      return hairPiece(s, {
        cap: cap(() => 0.012, line),
        more: curls({ count: 210, r: 0.0165, off: 0.017, seed: 7, down: line, more: (a, b) => 0.014 * smooth(0.2, 1.1, b) + 0.004 * Math.cos(a) }),
        tris: 5200,
        h: 0.0036,
        melt: 0.004,
        hi: [0.14, 0.2, 0.16],
        tips: TWO,
      })
    },
    ['#5a3418', '#8a5a2e'],
  ),
  H(
    'afro',
    'אפרו',
    (s) => {
      const cloud: Sdf = (x, y, z) => egg([0, 0.072, -0.032], [0.142, 0.128, 0.132])(x, y, z) - 0.0065 * lumps(x * 75, y * 75, z * 75, 2) - 0.0035 * lumps(x * 150, y * 150, z * 150, 5)
      const face: Sdf = egg([0, -0.06, 0.11], [0.0725, 0.12, 0.1])
      const afro: Sdf = (x, y, z) => smax(Math.min(cloud(x, y, z), skull(x, y, z) - 0.016), -face(x, y, z), 0.005)
      return hairPiece(s, {
        clear: face,
        cap: afro,
        more: curls({ count: 150, r: 0.02, off: 0.052, seed: 5 }),
        kind: 'fur',
        tris: 5200,
        lo: [-0.2, -0.1, -0.22],
        hi: [0.2, 0.25, 0.19],
        h: 0.0046,
        melt: 0.008,
      })
    },
    ['#241712', '#3a2a22'],
  ),
  H(
    'locs',
    'ראסטות קצרות',
    (s) => {
      const locks = [
        ...shortLocks({
          rows: [
            [1.35, 8, 0.075],
            [1.0, 15, 0.085],
            [0.68, 19, 0.085],
            [0.38, 17, 0.07],
          ],
          arc: [0, Math.PI * 2],
          way: (a, b) => [Math.sin(a), 0.55 - 0.9 * (1.2 - b), Math.cos(a)],
          w: 0.0098,
          lift: 0.024,
          fall: 0.62,
          tip: 0.72,
          seed: 12,
        }).filter((l) => l.p[1] > 0.05 || l.p[2] < 0.03),
        ...shortLocks({
          rows: [
            [0.12, 11, 0.07],
            [-0.14, 10, 0.06],
            [-0.4, 8, 0.05],
          ],
          arc: [1.75, Math.PI * 2 - 1.75],
          way: (a) => [Math.sin(a), -0.35, Math.cos(a)],
          w: 0.0098,
          lift: 0.018,
          fall: 0.8,
          tip: 0.72,
          seed: 17,
        }),
      ]
      return hairPiece(s, { cap: cap(() => 0.004, hairline({ high: 0.004 }), 0.003), locks, tris: 4200, h: 0.0034, melt: 0.0015, tips: TWO })
    },
    ['#1b1411', '#4a2f1e'],
  ),
  H(
    'ring',
    'קירח עם שיער בצדדים',
    (s) => {
      const ringOf = cap((x, y, z) => 0.012 + 0.006 * lumps(x * 90, y * 50, z * 90, 3), hairline({ ears: 0 }), 0.008)
      const bald: Sdf = (x, y, z) => smax(ringOf(x, y, z), y - 0.052 + 0.35 * Math.max(0, z), 0.012)
      const tufts = shortLocks({
        rows: [
          [0.12, 14, 0.036],
          [-0.1, 12, 0.034],
        ],
        arc: [1.35, Math.PI * 2 - 1.35],
        way: (a) => [Math.sin(a) * 0.9, -0.45, Math.cos(a) * 0.9 - 0.4],
        w: 0.0095,
        lift: 0.014,
        seed: 8,
      })
      return hairPiece(s, { cap: bald, locks: tufts, tris: 1700, melt: 0.006 })
    },
    ['#eeeae2', '#ffffff'],
  ),
]
const beards: Spec[] = [
  { id: 'moustache', slot: 'beard', name: 'שפם', colors: ['#6b4128', '#8f5e3a'], make: (s) => worn(moustache(s, { big: 1.1, curl: 0.25 }), { of: 'skin' }) },
  { id: 'beard-short', slot: 'beard', name: 'זקן קצר', colors: ['#6b4128', '#8f5e3a'], make: (s) => worn(beard(s, { full: 0.3, tris: 1500 }), { of: 'skin' }) },
  { id: 'beard-full', slot: 'beard', name: 'זקן מלא', colors: ['#6b4128', '#8f5e3a'], make: (s) => worn(beard(s, { full: 0.75, long: 0.042, tris: 2200 }), { of: 'skin' }) },
]

// ── on the head ──
/** Hair under a hat: hidden over the hat's edge, a plane in the head's space (and pressed under it: `press` in assemble.ts). */
const underHat =
  (y0: number, fw: number, side = 0): ((s: Self) => Sdf) =>
  (s) =>
  (px, py, pz) => {
    const [x, y, z] = toHead(s.body, [px, py, pz])
    return (y0 + fw * z + side * x + 0.007 - y) * s.body.b.head
  }
const hatPiece = (s: Self, f: Sdf, o: Partial<Baked> & Pick<Baked, 'tris' | 'kind' | 'look'>, lo: V3 = [-0.19, 0.0, -0.21], hi: V3 = [0.19, 0.21, 0.2]): Baked => ({
  name: 'hat',
  f: onNeck(s.body, f),
  lo: fromHead(s.body, lo),
  hi: fromHead(s.body, hi),
  h: 0.0048,
  bones: s.rigid('head'),
  way: { of: 'hat' },
  ...o,
})
const crownHat = (tall: number, pinch: number, brimW: number, curl: number) => {
  const crown: Sdf = (x, y, z) => {
    const h = smooth(0.06, 0.17, y)
    const w = mix(0.0955, 0.074, h)
    const d = mix(0.113, 0.09, h)
    const p = pinch * 0.02 * smooth(0.12, 0.17, y) * smooth(0, 0.08, z) * smooth(0.02, 0.06, Math.abs(x))
    const side = (Math.hypot(x / (w - p), (z + 0.012) / d) - 1) * w
    const t = y - tall + pinch * (0.026 * Math.exp(-((x / 0.02) ** 2)) - 0.012 * smooth(0, 0.09, Math.abs(z + 0.01)))
    return smax(side, Math.max(t, 0.056 - y), 0.02)
  }
  const brim: Sdf = (x, y, z) => {
    const rho = Math.hypot(x / (0.172 * brimW), (z + 0.008) / (0.187 * brimW))
    const lift = curl * 0.052 * Math.max(0, Math.abs(x) - 0.085) ** 1.35 * 16 - 0.055 * Math.max(0, Math.abs(z + 0.008) - 0.1) ** 1.2
    return smax(Math.abs(y - 0.062 - lift) * 0.8 - 0.0038, (rho - 1) * 0.16, 0.004)
  }
  return { crown, all: ((x, y, z) => smin(crown(x, y, z), brim(x, y, z), 0.012)) as Sdf }
}
const hats: Spec[] = [
  {
    id: 'felt-hat',
    slot: 'hat',
    name: 'כובע לבד',
    colors: ['#b08a5a', '#4a2e1a'],
    make: (s) => {
      const { crown, all } = crownHat(0.176, 1, 1, 1)
      const bandF: Sdf = (x, y, z) => smax(Math.abs(crown(x, y, z) - 0.001) - 0.0035, Math.abs(y - 0.079) - 0.0095, 0.002)
      return {
        cover: [underHat(0.066, 0)(s)],
        pieces: [hatPiece(s, all, { tris: 2100, kind: 'fur', look: [1, 0, 0], uv: (x, y, z) => [x * 1.4, z + y] }), hatPiece(s, bandF, { tris: 400, kind: 'leather', look: [0, 1, 0] })],
      }
    },
  },
  {
    id: 'straw-hat',
    slot: 'hat',
    name: 'כובע קש',
    colors: ['#dcb25e', '#b5402f'],
    make: (s) => {
      const { crown, all } = crownHat(0.158, 0.15, 1.12, 0.35)
      const bandF: Sdf = (x, y, z) => smax(Math.abs(crown(x, y, z) - 0.0012) - 0.0036, Math.abs(y - 0.081) - 0.0115, 0.002)
      return {
        cover: [underHat(0.066, 0)(s)],
        pieces: [
          hatPiece(s, all, { tris: 2100, kind: 'straw', look: [1, 0, 0], uv: (x, y, z) => [Math.atan2(x, z) * 0.11, Math.hypot(x, z) + y] }, [-0.21, 0, -0.23], [0.21, 0.2, 0.22]),
          hatPiece(s, bandF, { tris: 400, kind: 'cloth', look: [0, 1, 0], uv: (x, y, z) => [x + z, y] }),
        ],
      }
    },
  },
  {
    id: 'beret',
    slot: 'hat',
    name: 'ברט',
    colors: ['#b33040'],
    make: (s) => {
      const f: Sdf = (x, y, z) => {
        const d = egg([0.02, 0.121, -0.03], [0.129, 0.035, 0.125], [0.1, 0, -0.22])(x, y, z)
        const bandF = smax(Math.abs(skull(x, y, z) - 0.0185) - 0.0065, Math.abs(y - 0.088 + 0.2 * x + 0.12 * z) - 0.013, 0.004)
        const nib = tube(
          [
            [0.016, 0.15, -0.03],
            [0.014, 0.169, -0.034],
          ],
          0.0035,
        )(x, y, z)
        return Math.min(smin(d, bandF, 0.016), nib) - 0.001 * lumps(x * 40, y * 40, z * 40)
      }
      return { cover: [underHat(0.086, -0.12, -0.2)(s)], pieces: [hatPiece(s, f, { tris: 1300, kind: 'fur', look: [1, 0, 0], uv: (x, y, z) => [x, z + y] }, [-0.15, 0.04, -0.19], [0.18, 0.2, 0.13])] }
    },
  },
  {
    id: 'cap',
    slot: 'hat',
    name: 'כובע מצחייה',
    colors: ['#2f7f7b', '#f1e7d2'],
    make: (s) => {
      const dome: Sdf = (x, y, z) => smax(egg([0, 0.05, -0.012], [0.0985, 0.0885, 0.1145])(x, y, z) - 0.0008 * Math.cos(Math.atan2(x, z + 0.012) * 6) ** 12, 0.05 - 0.05 * z - y, 0.004)
      const hollow = egg([0, 0.045, -0.012], [0.093, 0.0835, 0.109])
      const peak: Sdf = (x, y, z) => {
        const out = Math.hypot(x / 0.078, (z - 0.075) / 0.098) - 1
        const plane = y - 0.0585 + 0.24 * (z - 0.09) + 2.4 * x * x
        return smax(Math.abs(plane) * 0.92 - 0.0026, Math.max(out * 0.07, 0.07 - z), 0.003)
      }
      const knob = egg([0, 0.139, -0.012], [0.007, 0.0045, 0.007])
      const f: Sdf = (x, y, z) => Math.min(smin(smax(dome(x, y, z), -Math.max(hollow(x, y, z), y - 0.075), 0.003), peak(x, y, z), 0.006), knob(x, y, z))
      return {
        cover: [underHat(0.056, -0.05)(s)],
        pieces: [
          hatPiece(
            s,
            f,
            {
              tris: 2000,
              kind: 'cloth',
              h: 0.0042,
              look: (px, py, pz) => {
                const [x, y, z] = toHead(s.body, [px, py, pz])
                return {
                  c: [1, 0, 0],
                  c2: [0, 1, 0],
                  m: Math.max(0, Math.min(1, 0.5 + Math.max((z - 0.03 - Math.abs(x) * 0.5 - Math.max(0, y - 0.1) * 1.4) * 60 * (z < 0.1 || y > 0.062 ? 1 : -1), -0.5))),
                }
              },
              uv: (x, y, z) => [x, y + z],
            },
            [-0.12, 0.0, -0.14],
            [0.12, 0.155, 0.19],
          ),
        ],
      }
    },
  },
  {
    id: 'beanie',
    slot: 'hat',
    name: 'כובע צמר',
    colors: ['#3e5e57', '#f0dfb4'],
    make: (s) => {
      const line = (z: number) => 0.045 + 0.13 * z
      const dome: Sdf = (x, y, z) =>
        smax(Math.min(skull(x, y, z) - 0.0215, egg([0, 0.082, -0.03], [0.079, 0.08, 0.088])(x, y, z)), line(z) + 0.012 - y, 0.006) - 0.0012 * Math.sin(Math.atan2(x, z + 0.015) * 34)
      const rib: Sdf = (x, y, z) => smax(Math.abs(skull(x, y, z) - 0.0205) - 0.0085, Math.abs(y - line(z) - 0.016) - 0.0185, 0.006) - 0.0011 * Math.sin(Math.atan2(x, z + 0.015) * 40)
      const pom = (x: number, y: number, z: number) => Math.hypot(x, y - 0.176, z + 0.038) - 0.024 - 0.003 * lumps(x * 160, y * 160, z * 160, 4)
      const uv = (x: number, y: number, z: number): [number, number] => [Math.atan2(x, z) * 0.1, y]
      const box: [V3, V3] = [
        [-0.13, 0.0, -0.15],
        [0.13, 0.215, 0.13],
      ]
      return {
        cover: [underHat(0.042, 0.13)(s)],
        pieces: [
          hatPiece(s, dome, { tris: 1500, kind: 'knit', look: [1, 0, 0], uv, h: 0.004 }, ...box),
          hatPiece(s, rib, { tris: 1200, kind: 'knit', look: [0, 1, 0], uv, h: 0.0038 }, ...box),
          hatPiece(s, pom, { tris: 360, kind: 'fur', look: [0, 1, 0], uv }, ...box),
        ],
      }
    },
  },
  {
    id: 'hijab',
    slot: 'hat',
    name: 'חיג׳אב',
    colors: ['#b8687a', '#e8c9a0'],
    cloth: true,
    instead: ['hair', 'neck', 'ears'],
    tags: ['round'],
    make: (s) => {
      const { body } = s
      const B = body.b.head
      const face: Sdf = (x, y, z) => Math.max(Math.hypot(x / 0.0605, (y + 0.018) / 0.0835) - 1, -1) * 0.06 + (z < 0.02 ? 0.09 : 0)
      const shell: Sdf = (x, y, z) => smin(egg([0, 0.028, -0.02], [0.0935, 0.106, 0.113])(x, y, z), egg([0, -0.07, 0.008], [0.076, 0.062, 0.082])(x, y, z), 0.05)
      const on = body.trunk(0.2, 0.03)
      const f: Sdf = (px, py, pz) => {
        const [x, y, z] = toHead(body, [px, py, pz])
        const fold = 0.0026 * Math.sin((y * 0.8 + Math.abs(x) * 0.55 + z * 0.25) * 170 + 2.5 * lumps(x * 22, y * 22, z * 22, 6)) * smooth(0.06, -0.06, y)
        const a = smax(shell(x, y, z) - fold, -face(x, y, z), 0.006) * B
        const collar =
          stack(
            [
              [1.4, 0.095, 0.088, 0.085, -0.01],
              [1.45, 0.078, 0.078, 0.076, -0.008],
              [1.5, 0.07, 0.074, 0.075, 0],
            ],
            { end: 0.02 },
          )(px, py, pz) -
          0.004 * Math.sin((py * 1.1 + px * 0.75) * 120)
        const lay = smax(Math.abs(on(px, py, pz) - 0.004 - 0.003 * Math.sin((py - Math.abs(px) * 0.9) * 130)) - 0.007, 1.33 + 0.5 * Math.abs(px + 0.03) - py - (pz < 0 ? 0.03 : 0), 0.006)
        return smax(smin(smin(a, collar, 0.02), lay, 0.018), -face(x, y, z) * B, 0.004)
      }
      const [atHead, atChest] = [s.rigid('head')(), s.rigid('chest')()]
      return {
        cover: [(x, y, z) => f(x, y, z) + 0.004 + (z > body.headAt[2] + 0.04 * B && y > 1.5 ? 0.02 : 0)],
        pieces: [
          {
            name: 'hat',
            f,
            lo: [-0.2, 1.27, -0.2],
            hi: [0.2, 1.8, 0.2],
            h: 0.0052,
            tris: 4200,
            kind: 'cloth',
            look: [1, 0, 0],
            look2: [0, 1, 0],
            uv: (x, y) => [x, y],
            bones: (_x, y) => blend(atChest, atHead, smooth(1.42, 1.5, y)),
            way: { off: 0.03, drape: true },
          },
        ],
      }
    },
  },
]
const extras: Spec[] = [
  { id: 'glasses-round', slot: 'glasses', name: 'משקפיים עגולים', colors: ['#6a3a3a'], make: (s) => worn(glasses(s, { color: ONE, r: 0.0225 }), { of: 'worn' }) },
  { id: 'glasses-square', slot: 'glasses', name: 'משקפיים מרובעים', colors: ['#22242a'], make: (s) => worn(glasses(s, { color: ONE, r: 0.0212, square: 4 }), { of: 'worn' }) },
  { id: 'glasses-gold', slot: 'glasses', name: 'משקפי מתכת', colors: ['#b98f3e'], make: (s) => worn(glasses(s, { color: ONE, metal: true, r: 0.021 }), { of: 'worn' }) },
  { id: 'hoops', slot: 'ears', name: 'עגילי חישוק', colors: ['#e8b84a'], make: (s) => worn(earrings(s, { color: ONE, r: 0.0145 }), { of: 'hair' }) },
]

export const PARTS: Spec[] = [
  ...person,
  ...brows,
  ...lashes,
  ...sock,
  ...tops,
  ...dresses,
  ...legs,
  ...skirts,
  ...over,
  ...neck,
  ...feet,
  ...hair,
  ...MORE_HAIR.map(([id, name, make, colors]) => H(id, name, make, colors)),
  ...beards,
  ...hats,
  ...extras,
  ...EXTRAS,
]
export const inSlot = (s: Slot) => PARTS.filter((p) => p.slot === s)
export { browLine, front }
