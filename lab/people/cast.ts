import { CHILD, MAN, WOMAN, front, type Body, type Build } from './body'
import { fromHead, onNeck, skull } from './head'
import { beard, bob, cap, curls, flowTo, hairPiece, hairline, longHair, moustache, plait, shortLocks, sleek, tail } from './hair'
import { self } from './person'
import { hex, type Piece } from './piece'
import { egg, lumps, mix, norm, ring, smax, smin, smooth, stack, tube, type Sdf, type V3 } from './sdf'
import { belt, bib, braces, earrings, glasses, hood, jacket, scarf, shoes, skirt, socks, tie, top, trousers, type Worn } from './wear'

// Twelve people, each designed whole: body, face, hair, clothes, shoes.

type Person = { body: Body; pieces: Piece[] }
const man = (b: Partial<Build>): Build => ({ ...MAN, ...b })
const woman = (b: Partial<Build>): Build => ({ ...WOMAN, ...b })
const child = (b: Partial<Build>): Build => ({ ...CHILD, ...b })
/** Dresses a person, from the skin outwards: what is covered by what is worn over it is not drawn. */
function dress(s: ReturnType<typeof self>, on: Worn[], other: (Piece | Worn)[]): Person {
  const worn = [...on, ...other.filter((q): q is Worn => 'pieces' in q)]
  const rest = other.filter((q): q is Piece => !('pieces' in q))
  worn.forEach((w, k) => {
    const over = worn.slice(k + 1).flatMap((q) => q.cover)
    if (over.length) for (const p of w.pieces) p.under = [...(p.under ?? []), ...over]
  })
  const cover = worn.flatMap((w) => w.cover)
  for (const p of s.pieces) if (p.name === 'body') p.under = [...(p.under ?? []), ...cover]
  return { body: s.body, pieces: [...s.pieces, ...worn.flatMap((w) => w.pieces), ...rest] }
}

/** Long auburn waves, a striped shirt under dungarees, boots: the farm next door. */
function farmer(): Person {
  const s = self(
    woman({}),
    {
      jaw: 0.86,
      chin: 0.9,
      cheek: 1.1,
      lashes: 0.8,
      brow: { thick: 0.75, ridge: 0.1 },
      nose: { wide: 0.86, up: 0.7 },
      lips: { full: 1.15, smile: 0.9, color: '#c4655c' },
      eye: { size: 1.1, tilt: 0.3, color: '#4f7a3a' },
      blush: 0.8,
    },
    { base: '#eebd9a' },
    '#8a3d1c',
  )
  const t = trousers(s, {
    color: '#41658f',
    color2: '#d8a45a',
    kind: 'denim',
    waist: 1.06,
    wide: [
      [0, 0.012],
      [0.3, 0.018],
      [0.6, 0.024],
      [1, 0.03],
    ],
    to: 0.93,
    cuff: '#7f9cbd',
    fold: 1.1,
  })
  const shirt = top(s, { color: '#f4ecdc', color2: '#c8473f', kind: 'stripes', sleeve: 0.5, loose: 0.12, hem: 1.04, tuck: true, ease: 0.008, neck: 'crew', rib: '#c8473f', wide: [0.01, 0.014] })
  const b = bib(s, shirt.surface as Sdf, { color: '#41658f', color2: '#d8a45a', kind: 'denim' }, { waist: 1.045 })
  return dress(
    s,
    [shirt, t, b],
    [shoes(s, { kind: 'boot', color: '#7a4a2a', sole: '#3a2a20', lace: '#e8d9b8' }), ...longHair(s, { long: 0.3, wave: 0.0085, part: 0.3, tips: '#c06a34', seed: 4, worn: shirt.surface })],
  )
}

/** A grandfather: white hair round a bald crown, a big moustache, a plaid shirt, braces, corduroy. */
function grandpa(): Person {
  const s = self(
    man({ belly: 0.95, waist: 1.12, stoop: 0.8, shoulder: 0.93, muscle: 0, tall: 0.96 }),
    {
      age: 1,
      jaw: 1.02,
      wide: 1.04,
      cheek: 1.2,
      nose: { wide: 1.32, long: 1.1, out: 1.25 },
      ear: 1.25,
      brow: { thick: 1.6, high: 0.2, tilt: -0.8 },
      eye: { size: 0.95, open: 0.82, tilt: -0.7, color: '#4a6f8a' },
      lips: { full: 0.75, smile: 0.7 },
      blush: 1,
    },
    { base: '#ecb797', blush: '#d4553f' },
    '#eeeae2',
  )
  const t = trousers(s, {
    color: '#8a6a45',
    kind: 'cord',
    waist: 1.09,
    ease: 0.0112,
    wide: [
      [0, 0.014],
      [0.4, 0.024],
      [1, 0.034],
    ],
    to: 0.985,
    fold: 1.3,
  })
  const shirt = top(s, {
    big: 0.78,
    color: '#b53a30',
    color2: '#2c3a52',
    kind: 'plaid',
    sleeve: 0.62,
    loose: 0.1,
    hem: 1.07,
    tuck: true,
    ease: 0.0085,
    neck: 'shirt',
    buttons: '#efe6d2',
    cuff: '#b53a30',
    wide: [0.014, 0.018],
  })
  const line = hairline({ ears: 0 })
  const ringOf = cap((x, y, z) => 0.012 + 0.006 * lumps(x * 90, y * 50, z * 90, 3) * 1, line, 0.008)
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
  return dress(
    s,
    [shirt, t],
    [
      ...braces(s, shirt.surface as Sdf, '#3b2a20', 1.07),
      shoes(s, { kind: 'leather', color: '#4a2e1e', sole: '#241812', lace: '#241812' }),
      hairPiece(s, { cap: bald, locks: tufts, tris: 1500, melt: 0.006 }),
      ...moustache(s, { big: 1.35, curl: 0.35 }),
      ...glasses(s, { color: '#b98f3e', metal: true, r: 0.0185 }),
    ],
  )
}

/** A girl in a yellow raincoat and wellies, two plaits, freckles. */
function girl(): Person {
  const s = self(
    child({}),
    {
      jaw: 0.88,
      wide: 1.02,
      chin: 0.7,
      cheek: 1.3,
      brow: { thick: 0.65, ridge: 0, high: 0.4 },
      nose: { wide: 0.86, long: 0.78, out: 0.8, up: 1 },
      eye: { size: 1.2, open: 1.1, color: '#6b4423' },
      lips: { full: 0.95, wide: 0.9, smile: 1.2, color: '#c9685e' },
      blush: 1.1,
      lashes: 0.35,
    },
    { base: '#f2c4a0' },
    '#7a4520',
  )
  const legs = trousers(s, {
    color: '#3d5a80',
    kind: 'cloth',
    waist: 1.03,
    band: false,
    to: 0.9,
    wide: [
      [0, 0.003],
      [1, 0.006],
    ],
    fold: 0.4,
    tris: 1000,
  })
  const coat = jacket(s, {
    color: '#f2b51d',
    kind: 'rubber',
    hem: 0.7,
    open: [0.0, 0.0],
    ease: 0.022,
    loose: 0.9,
    wide: [0.016, 0.026],
    coat: { hem: 0.6, flare: 1.42 },
    collar: { color: '#f2b51d', kind: 'rubber', big: 1.2 },
    pockets: '#d99a10',
    buttons: { color: '#e8f0f0', at: [0.82, 0.97, 1.12, 1.27], x: 0 },
    fold: 0.7,
    tris: 3200,
  })
  const tieR: V3 = [0.079, -0.048, -0.032]
  const [fl, fr] = [flowTo(tieR), flowTo([-tieR[0], tieR[1], tieR[2]])]
  const pulled = sleek({
    flow: (x, y, z) => (x > 0 ? fl(x, y, z) : fr(x, y, z)),
    thick: (x, y) => 0.0075 - 0.0065 * Math.exp(-((x / 0.0022) ** 2)) * smooth(-0.02, 0.03, y),
    line: hairline({ high: 0.002, temple: 0.004 }),
    deep: 0.0022,
    every: 0.009,
  })
  const plaits = [1, -1].flatMap((k) =>
    plait(
      [
        [tieR[0] * k, tieR[1], tieR[2]],
        [0.097 * k, -0.085, -0.012],
        [0.098 * k, -0.135, 0.028],
        [0.09 * k, -0.19, 0.05],
      ],
      0.0165,
      3.2,
    ),
  )
  const bow = (k: number): Sdf => ring([0.09 * k, -0.205, 0.0525], 0.0085, 0.0052, [0.5, 0, 0])
  return dress(
    s,
    [legs, coat],
    [
      shoes(s, { kind: 'welly', color: '#d23f36', sole: '#f1e6d2', accent: '#ffffff' }),
      hairPiece(s, { ...pulled, locks: plaits, tris: 3600, lo: [-0.14, -0.23, -0.13], hi: [0.14, 0.15, 0.12], h: 0.0036, tips: '#a0642f', melt: 0.003 }),
      {
        name: 'bows',
        f: onNeck(s.body, (x, y, z) => Math.min(bow(1)(x, y, z), bow(-1)(x, y, z))),
        lo: fromHead(s.body, [-0.12, -0.23, 0.02]),
        hi: fromHead(s.body, [0.12, -0.18, 0.09]),
        h: 0.003,
        tris: 240,
        kind: 'cloth',
        look: hex('#d23f36'),
        bones: s.rigid('head'),
      },
    ],
  )
}

/** Short locs, a varsity jacket over a T-shirt, jeans, white trainers. */
function student(): Person {
  const s = self(
    man({ tall: 1.04, shoulder: 0.98, waist: 0.92, muscle: 0.7 }),
    {
      jaw: 0.97,
      chin: 1.1,
      nose: { wide: 1.3, out: 0.95, long: 1 },
      brow: { thick: 1.1, tilt: -0.1, high: 0.3 },
      eye: { size: 1.03, color: '#3a2212', tilt: 0.3 },
      lips: { full: 1.5, wide: 1.08, smile: 0.7, color: '#7a4038' },
      blush: 0.15,
    },
    { base: '#6f4229', blush: '#7a3020' },
    '#1b1411',
    { beard: (x, y, z) => (z < 0.03 ? 0 : smooth(0.036, 0.02, Math.abs(x)) * smooth(-0.036, -0.044, y) * (1 - 0.6 * smooth(0.0, -0.02, y + 0.095))) },
  )
  const t = trousers(s, {
    color: '#2f3f5c',
    color2: '#b98a4a',
    kind: 'denim',
    pockets: false,
    waist: 1.04,
    to: 0.985,
    wide: [
      [0, 0.007],
      [0.4, 0.011],
      [1, 0.016],
    ],
  })
  const j = jacket(s, {
    color: '#24507a',
    kind: 'knit',
    hem: 0.96,
    open: [0.045, 0.062],
    ease: 0.023,
    rib: '#f0e8d8',
    sleeveColor: '#efe6d4',
    sleeveKind: 'leather',
    pockets: '#efe6d4',
    wide: [0.018, 0.022],
  })
  const tee = top(s, { color: '#f3f1ec', sleeve: 0, fold: 0.3, loose: 0.6, ease: 0.014, hem: 0.925, neck: 'crew', rib: '#e6e2da', tris: 1500 })
  const locs = shortLocks({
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
  }).filter((l) => l.p[1] > 0.05 || l.p[2] < 0.03)
  locs.push(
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
  )
  return dress(
    s,
    [t, tee, j],
    [
      shoes(s, { kind: 'sneaker', color: '#f5f3ee', sole: '#ffffff', lace: '#ffffff', accent: '#c8473f' }),
      hairPiece(s, { cap: cap(() => 0.004, hairline({ high: 0.004 }), 0.003), locks: locs, tris: 4200, h: 0.0034, melt: 0.0015, tips: '#4a2f1e' }),
    ],
  )
}

/** A cloud of curls, a flowered summer dress, sandals, gold hoops. */
function dancer(): Person {
  const s = self(
    woman({ hip: 1.12, bust: 1.05 }),
    {
      jaw: 0.87,
      cheek: 1.15,
      lashes: 1,
      brow: { thick: 0.8, ridge: 0, high: 0.4, tilt: -0.1 },
      nose: { wide: 1.15, out: 0.85 },
      lips: { full: 1.55, wide: 1.05, smile: 1.1, color: '#b03a45' },
      eye: { size: 1.14, tilt: 0.7, color: '#3a2010' },
      blush: 0.35,
    },
    { base: '#8f5a38', blush: '#a8442f' },
    '#241712',
    { feet: true },
  )
  const dressTop = top(s, { color: '#1f7a78', color2: '#ffd9c2', kind: 'flowers', sleeve: 0, loose: 0, hem: 1.05, ease: 0.006, neck: 'scoop', fold: 0.25, tris: 1700 })
  const sk = skirt(s, { color: '#1f7a78', color2: '#ffd9c2', kind: 'flowers', waist: 1.1, hem: 0.56, flare: 1.62, folds: 8, deep: 0.024, tris: 2600 })
  const b = belt(s, s.body.trunk(0, 0.009), 1.075, { color: '#e0a94a', half: 0.017, out: 0.002 })
  const cloud: Sdf = (x, y, z) => {
    const d = egg([0, 0.072, -0.032], [0.142, 0.128, 0.132])(x, y, z)
    return d - 0.0065 * lumps(x * 75, y * 75, z * 75, 2) - 0.0035 * lumps(x * 150, y * 150, z * 150, 5)
  }
  const face: Sdf = egg([0, -0.06, 0.11], [0.0725, 0.12, 0.1])
  const afro: Sdf = (x, y, z) => smax(Math.min(cloud(x, y, z), skull(x, y, z) - 0.016), -face(x, y, z), 0.005)
  return dress(
    s,
    [dressTop, sk],
    [
      ...b,
      shoes(s, { kind: 'sandal', color: '#b5763a', sole: '#caa06a' }),
      hairPiece(s, {
        clear: face,
        cap: afro,
        more: curls({ count: 150, r: 0.02, off: 0.052, seed: 5 }),
        kind: 'fur',
        tris: 5200,
        lo: [-0.2, -0.1, -0.22],
        hi: [0.2, 0.25, 0.19],
        h: 0.0046,
        melt: 0.008,
      }),
      ...earrings(s, { color: '#e8b84a', r: 0.0145 }),
    ],
  )
}

/** A grey bun, round glasses, an open knitted cardigan, a long skirt. */
function grandma(): Person {
  const s = self(
    woman({ tall: 0.9, belly: 0.4, waist: 1.02, hip: 1.12, bust: 1.1, stoop: 0.7, chest: 0.92, shoulder: 0.86, limb: 0.92 }),
    {
      age: 0.9,
      jaw: 0.95,
      cheek: 1.3,
      wide: 1.02,
      nose: { wide: 1.08, out: 1, up: 0.2 },
      brow: { thick: 0.6, ridge: 0, tilt: -0.5 },
      eye: { size: 1, open: 0.88, tilt: -0.5, color: '#5b7a8a' },
      lips: { full: 0.8, smile: 1.2, color: '#b8615a' },
      blush: 1.1,
    },
    { base: '#efc3a4' },
    '#cfcac2',
  )
  const sk = skirt(s, { color: '#59496b', kind: 'cloth', waist: 1.08, hem: 0.27, flare: 1.35, folds: 10, deep: 0.016, trim: '#8a7aa0' })
  const c = jacket(s, {
    color: '#d98a7a',
    kind: 'knit',
    hem: 0.9,
    open: [0.075, 0.05],
    ease: 0.02,
    loose: 0.7,
    rib: '#c47364',
    wide: [0.014, 0.018],
    pockets: '#c47364',
    buttons: { color: '#f3e6d0', at: [0.97, 1.06, 1.15], x: 0.082 },
  })
  const blouse = top(s, { color: '#f5efe2', color2: '#9bb0c4', kind: 'dots', sleeve: 0, loose: 0.1, hem: 1.05, tuck: true, ease: 0.006, neck: 'shirt', buttons: '#c9a24a', tris: 1600 })
  const to: V3 = [0, 0.085, -0.098]
  const pulled = sleek({ flow: flowTo(to), thick: () => 0.0085, line: hairline({ high: 0, temple: 0.003 }), deep: 0.0026, every: 0.0095 })
  const bunC: V3 = [0, 0.112, -0.112]
  const bunN = norm([0, 0.62, -0.78])
  const bun: Sdf = (x, y, z) => {
    const p: V3 = [x - bunC[0], y - bunC[1], z - bunC[2]]
    const up = p[0] * bunN[0] + p[1] * bunN[1] + p[2] * bunN[2]
    const [u, v] = [p[0], p[1] * 0.78 + p[2] * 0.62]
    const rho = Math.hypot(u, v)
    // a coil wound round itself
    const coil = Math.abs(Math.sin(Math.atan2(v, u) * 0.5 + rho * 150 + up * 40))
    return Math.hypot(rho / 0.047, up / 0.035) * 0.04 - 0.04 - 0.0034 * (coil - 0.5)
  }
  return dress(
    s,
    [blouse, sk, c],
    [
      shoes(s, { kind: 'leather', color: '#5a3a34', sole: '#2a1c18', lace: '#2a1c18' }),
      ...stockings(s, '#c9a790', 0.5),
      hairPiece(s, { ...pulled, more: [bun], tris: 3600, lo: [-0.12, -0.12, -0.18], hi: [0.12, 0.18, 0.12], h: 0.0034, melt: 0.003, tips: '#e6e2da' }),
      ...glasses(s, { color: '#6a3a3a', r: 0.0205 }),
    ],
  )
}

/** A boy: a mop of curls, a hoodie, shorts, striped socks, trainers. */
function boy(): Person {
  const s = self(
    child({ tall: 0.78, head: 1.42, shoulder: 0.84, belly: 0.15 }),
    {
      jaw: 0.94,
      wide: 1.02,
      chin: 0.8,
      cheek: 1.2,
      brow: { thick: 0.95, ridge: 0.2 },
      nose: { wide: 0.95, long: 0.82, out: 0.85, up: 0.8 },
      eye: { size: 1.16, color: '#2f6f8f' },
      ear: 1.15,
      lips: { full: 0.9, smile: 1.3 },
      blush: 0.9,
    },
    { base: '#e9b48c' },
    '#5a3418',
  )
  const sh = trousers(s, {
    color: '#8a7f5c',
    kind: 'cloth',
    waist: 1.02,
    to: 0.47,
    wide: [
      [0, 0.014],
      [0.3, 0.022],
      [0.5, 0.034],
    ],
    seam: '#7a7050',
    fold: 0.7,
    tris: 1500,
  })
  const h = top(s, { color: '#e2683c', kind: 'knit', sleeve: 1.02, loose: 1, hem: 0.92, ease: 0.02, neck: 'crew', rib: '#c9552c', wide: [0.017, 0.024], fold: 1.35 })
  const so = socks(s, { color: '#f3efe6', color2: '#2f6f8f', kind: 'stripes' }, 0.27)
  const top1 = hairline({ high: 0.002 })
  return dress(
    s,
    [sh, h, so],
    [
      ...hood(s, { color: '#e2683c', kind: 'knit' }, '#f6f0e4'),
      shoes(s, { kind: 'sneaker', color: '#2f6f8f', sole: '#f6f3ec', lace: '#f6f3ec', accent: '#f6f3ec' }),
      hairPiece(s, {
        cap: cap(() => 0.012, top1),
        more: curls({ count: 210, r: 0.0165, off: 0.017, seed: 7, down: top1, more: (a, b) => 0.014 * smooth(0.2, 1.1, b) + 0.004 * Math.cos(a) }),
        tris: 5200,
        h: 0.0036,
        melt: 0.004,
        hi: [0.14, 0.2, 0.16],
        tips: '#8a5a2e',
      }),
      pocketOn(s, '#c9552c'),
    ],
  )
}

/** Swept-back dark hair, a navy suit, a tie, polished shoes. */
function banker(): Person {
  const s = self(
    man({ shoulder: 1, waist: 0.95, tall: 1.02 }),
    {
      jaw: 1.04,
      chin: 1.25,
      cheek: 0.95,
      nose: { wide: 0.98, long: 1.08, out: 1.15 },
      brow: { thick: 1.15, tilt: 0, ridge: 1.1, high: 0.2 },
      eye: { size: 0.97, open: 0.9, color: '#3b4a3a' },
      lips: { full: 0.95, smile: 0.9 },
      blush: 0.35,
    },
    { base: '#dba37c' },
    '#2a1c14',
  )
  const t = trousers(s, {
    color: '#27324a',
    kind: 'cloth',
    waist: 1.05,
    to: 0.985,
    wide: [
      [0, 0.01],
      [0.4, 0.014],
      [1, 0.022],
    ],
    fold: 0.6,
  })
  const j = jacket(s, {
    color: '#27324a',
    kind: 'cloth',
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
    ease: 0.018,
    loose: 0.42,
    lapel: { color: '#202a40', low: 1.11 },
    pockets: '#202a40',
    buttons: { color: '#141a28', at: [1.0, 1.085], x: 0.0 },
    wide: [0.014, 0.014],
    fold: 0.55,
    lining: '#7a2635',
  })
  const shirt = top(s, { color: '#f4f2ee', sleeve: 0, loose: 0.2, hem: 1.03, tuck: true, ease: 0.007, neck: 'shirt', buttons: '#ffffff', tris: 1500, fold: 0.3 })
  // combed back from the brow, high in front, with a parting
  const swept = sleek({
    flow: (x, y, z) => [x + 0.12 * Math.max(0, 0.03 - y) * Math.sign(x) + 0.1 * z * x, -z + y * 0.3],
    line: hairline({ high: 0.001, temple: 0.008, burn: 0.012 }),
    thick: (x, y, z) =>
      0.0055 + 0.0165 * smooth(0.045, 0.1, y) * smooth(-0.07, 0.06, z) * (1 - 0.35 * smooth(0.02, 0.07, Math.abs(x))) - 0.005 * Math.exp(-(((x - 0.043) / 0.0035) ** 2)) * smooth(0.05, 0.08, y),
    deep: 0.0034,
    every: 0.0125,
  })
  return dress(
    s,
    [shirt, t, j],
    [
      ...tie(s, shirt.surface as Sdf, { color: '#8e2a36', color2: '#e8c9a0', kind: 'stripes', long: 1.05, under: j.cover }),
      shoes(s, { kind: 'leather', color: '#2e1c14', sole: '#17100c', lace: '#17100c' }),
      hairPiece(s, { ...swept, tris: 2800, h: 0.003, tips: '#4a3220' }),
    ],
  )
}

/** A rose hijab, a long sand coat with a belt, wide trousers. */
function teacher(): Person {
  const s = self(
    woman({ tall: 0.98, chest: 0.88 }),
    {
      jaw: 0.88,
      cheek: 1.1,
      lashes: 1,
      brow: { thick: 0.95, ridge: 0.1, high: 0.2, color: '#2a1c14' },
      nose: { wide: 0.92, out: 1.05, long: 1.03 },
      lips: { full: 1.25, smile: 0.9, color: '#b2525a' },
      eye: { size: 1.12, tilt: 0.4, color: '#4a2f18' },
      blush: 0.6,
    },
    { base: '#d9a27a' },
    '#2a1c14',
  )
  const t = trousers(s, {
    color: '#4a4550',
    kind: 'cloth',
    waist: 1.05,
    to: 0.99,
    wide: [
      [0, 0.01],
      [0.4, 0.024],
      [1, 0.05],
    ],
    fold: 0.6,
  })
  const j = jacket(s, {
    color: '#d2b48a',
    kind: 'cloth',
    hem: 0.9,
    open: [
      [0.4, 0],
      [1.12, 0],
      [1.2, 0.02],
      [1.36, 0.05],
      [1.45, 0.06],
    ],
    ease: 0.018,
    loose: 0.1,
    lapel: { color: '#c4a478', low: 1.12, wide: 1.1 },
    coat: { hem: 0.44, flare: 1.32 },
    pockets: '#c4a478',
    wide: [0.014, 0.022],
    buttons: { color: '#5a4028', at: [1.0, 1.13], x: 0.055, pair: true },
    fold: 0.8,
    tris: 4200,
  })
  const inner = top(s, { color: '#f2ebe0', sleeve: 0, loose: 0, hem: 1.03, tuck: true, ease: 0.006, neck: 'high', tris: 1100, fold: 0.3 })
  const b = belt(s, j.surface as Sdf, 1.065, { color: '#a8824f', buckle: '#5a4028', half: 0.019, out: 0.004 })
  const { body } = s
  const H = body.b.head
  // the scarf: close round the face, soft over the crown, wrapped under the chin and laid on the shoulders
  const face: Sdf = (x, y, z) => Math.max(Math.hypot(x / 0.0605, (y + 0.018) / 0.0835) - 1, -1) * 0.06 + (z < 0.02 ? 0.09 : 0)
  const shell: Sdf = (x, y, z) => smin(egg([0, 0.028, -0.02], [0.0935, 0.106, 0.113])(x, y, z), egg([0, -0.07, 0.008], [0.076, 0.062, 0.082])(x, y, z), 0.05)
  const drapeOn = body.trunk(0.2, 0.03)
  const hij: Sdf = (px, py, pz) => {
    const x = px / H
    const y = (py - body.headAt[1]) / H
    const z = (pz - body.headAt[2]) / H
    const fold = 0.0026 * Math.sin((y * 0.8 + Math.abs(x) * 0.55 + z * 0.25) * 170 + 2.5 * lumps(x * 22, y * 22, z * 22, 6)) * smooth(0.06, -0.06, y)
    const a = (smax(shell(x, y, z) - fold, -face(x, y, z), 0.006) + 0) * H
    const neck =
      stack(
        [
          [1.4, 0.095, 0.088, 0.085, -0.01],
          [1.45, 0.078, 0.078, 0.076, -0.008],
          [1.5, 0.07, 0.074, 0.075, 0],
        ],
        { end: 0.02 },
      )(px, py, pz) -
      0.004 * Math.sin((py * 1.1 + px * 0.75) * 120)
    const lay = smax(Math.abs(drapeOn(px, py, pz) - 0.004 - 0.003 * Math.sin((py - Math.abs(px) * 0.9) * 130)) - 0.007, 1.33 + 0.5 * Math.abs(px + 0.03) - py - (pz < 0 ? 0.03 : 0), 0.006)
    return smax(smin(smin(a, neck, 0.02), lay, 0.018), -face(x, y, z) * H, 0.004)
  }
  const scarfP: Piece = {
    name: 'hijab',
    f: hij,
    lo: [-0.2, 1.27, -0.2],
    hi: [0.2, 1.78, 0.2],
    h: 0.0056,
    tris: 3800,
    kind: 'cloth',
    look: hex('#b8687a'),
    uv: (x, y) => [x, y],
    bones: (x, y, z) => mixBones(s, x, y, z),
  }
  s.pieces.find((p) => p.name === 'head')!.under = [(x, y, z) => hij(x, y, z) + 0.004 + (z > body.headAt[2] + 0.04 * H && y > 1.5 ? 0.02 : 0)]
  return dress(s, [inner, t, j], [...b, scarfP, shoes(s, { kind: 'flat', color: '#5a3a40', sole: '#2a1c1e' })])
}
function mixBones(s: ReturnType<typeof self>, x: number, y: number, z: number): [number, number][] {
  const k = smooth(1.42, 1.5, y)
  const a = s.rigid('head')()
  const b = s.rigid('chest')()
  void x
  void z
  return k > 0.98
    ? a
    : k < 0.02
      ? b
      : [
          [a[0][0], k],
          [b[0][0], 1 - k],
        ]
}

/** A cowboy hat, a full beard, a waistcoat over rolled sleeves, jeans and tall boots. */
function rancher(): Person {
  const s = self(
    man({ shoulder: 1.06, chest: 1.06, waist: 1.04, limb: 1.1, muscle: 1, belly: 0.3, neck: 1.1 }),
    {
      jaw: 1.1,
      chin: 1.15,
      wide: 1.03,
      nose: { wide: 1.15, out: 1.15 },
      brow: { thick: 1.35, ridge: 1.3, tilt: -0.1 },
      eye: { size: 0.95, open: 0.86, color: '#5a7a90' },
      lips: { full: 0.8, smile: 0.6 },
      blush: 0.7,
      age: 0.35,
    },
    { base: '#d1936a' },
    '#6e3f1e',
  )
  const t = trousers(s, {
    color: '#4a6a94',
    color2: '#d8a45a',
    kind: 'denim',
    waist: 1.05,
    to: 0.86,
    wide: [
      [0, 0.008],
      [0.4, 0.012],
      [0.6, 0.008],
      [0.72, 0.003],
      [1, 0.003],
    ],
    belt: { color: '#5a3820', buckle: '#d9b04a' },
  })
  const w = jacket(s, {
    color: '#6e4a2c',
    kind: 'leather',
    sleeve: 0,
    hem: 0.99,
    open: [0.05, 0.05],
    ease: 0.019,
    loose: 0.55,
    lapel: { color: '#5a3a22', low: 1.17, wide: 0.7 },
    pockets: '#5a3a22',
    buttons: { color: '#d9b04a', at: [1.05, 1.12], x: 0.058 },
    fold: 0.4,
    tris: 2400,
  })
  const shirt = top(s, {
    color: '#e7dcc4',
    kind: 'cloth',
    sleeve: 0.6,
    loose: 0.35,
    hem: 1.03,
    tuck: true,
    ease: 0.008,
    neck: 'shirt',
    buttons: '#8a6a45',
    cuff: '#e7dcc4',
    wide: [0.012, 0.012],
    fold: 1.2,
    open: 0.6,
  })
  const line = hairline({ burn: 0.02, nape: 0.012 })
  const sides = shortLocks({
    rows: [
      [0.3, 16, 0.05],
      [0.02, 14, 0.05],
    ],
    arc: [1.3, Math.PI * 2 - 1.3],
    way: (a) => [Math.sin(a) * 0.4, -1, Math.cos(a) * 0.4 - 0.3],
    w: 0.0105,
    lift: 0.013,
    seed: 3,
  })
  return dress(
    s,
    [shirt, t, w],
    [
      shoes(s, { kind: 'boot', color: '#6a3f22', sole: '#2e1d12', high: 0.33 }),
      hairPiece(s, { cap: (x, y, z) => smax(cap(() => 0.009, line)(x, y, z), y - 0.075, 0.01), locks: sides, tris: 1700 }),
      ...beard(s, { full: 0.75, long: 0.042, tris: 2000 }),
      ...hat(s),
    ],
  )
}
function hat(s: ReturnType<typeof self>): Piece[] {
  const crown: Sdf = (x, y, z) => {
    const h = smooth(0.06, 0.17, y)
    const w = mix(0.0925, 0.071, h)
    const d = mix(0.111, 0.088, h)
    const pinch = 0.02 * smooth(0.12, 0.17, y) * smooth(0.0, 0.08, z) * smooth(0.02, 0.06, Math.abs(x))
    const side = (Math.hypot(x / (w - pinch), (z + 0.012) / d) - 1) * w
    const top1 = y - 0.176 + 0.026 * Math.exp(-((x / 0.02) ** 2)) - 0.012 * smooth(0, 0.09, Math.abs(z + 0.01))
    return smax(side, Math.max(top1, 0.056 - y), 0.02)
  }
  const brimF: Sdf = (x, y, z) => {
    const rho = Math.hypot(x / 0.172, (z + 0.008) / 0.187)
    const lift = 0.052 * Math.max(0, Math.abs(x) - 0.085) ** 1.35 * 16 - 0.055 * Math.max(0, Math.abs(z + 0.008) - 0.1) ** 1.2
    return smax(Math.abs(y - 0.062 - lift) * 0.8 - 0.0038, (rho - 1) * 0.16, 0.004)
  }
  const f: Sdf = (x, y, z) => smin(crown(x, y, z), brimF(x, y, z), 0.012)
  const bandF: Sdf = (x, y, z) => smax(Math.abs(crown(x, y, z) - 0.001) - 0.0035, Math.abs(y - 0.079) - 0.0095, 0.002)
  const at = { lo: fromHead(s.body, [-0.19, 0.02, -0.21]), hi: fromHead(s.body, [0.19, 0.21, 0.2]) }
  return [
    { name: 'hat', f: onNeck(s.body, f), ...at, h: 0.0052, tris: 1900, kind: 'fur', look: hex('#b08a5a'), uv: (x, y, z) => [x * 1.4, z + y], bones: s.rigid('head') },
    { name: 'hat', f: onNeck(s.body, bandF), ...at, h: 0.0052, tris: 360, kind: 'leather', look: hex('#4a2e1a'), bones: s.rigid('head') },
  ]
}

/** A black bob and a fringe, a beret, a long scarf, a short coat, a checked skirt and tights. */
function painter(): Person {
  const s = self(
    woman({ tall: 0.93 }),
    {
      jaw: 0.84,
      wide: 1.0,
      chin: 0.85,
      cheek: 1.15,
      lashes: 0.9,
      brow: { thick: 0.7, ridge: 0 },
      nose: { wide: 0.9, long: 0.9, out: 0.75, up: 0.5 },
      lips: { full: 1.2, wide: 0.88, smile: 0.7, color: '#c23a45' },
      eye: { size: 1.12, open: 0.92, tilt: 1, color: '#2a1a10' },
      blush: 0.7,
    },
    { base: '#f3cfae' },
    '#17131a',
  )
  const tights = trousers(s, {
    color: '#3a3440',
    kind: 'cloth',
    waist: 0.93,
    band: false,
    to: 1.02,
    wide: [
      [0, 0.003],
      [1, 0.003],
    ],
    fold: 0,
    tris: 1300,
  })
  const sk = skirt(s, { color: '#9a3b3f', color2: '#26304a', kind: 'plaid', waist: 1.07, hem: 0.64, flare: 1.42, folds: 12, deep: 0.014 })
  const jersey = top(s, { color: '#efe7d8', kind: 'knit', sleeve: 1.02, loose: 0.55, hem: 0.965, ease: 0.013, neck: 'high', rib: '#efe7d8', wide: [0.013, 0.02], fold: 1.1 })
  const beret: Sdf = (x, y, z) => {
    const d = egg([0.022, 0.118, -0.03], [0.128, 0.034, 0.124], [0.1, 0, -0.24])(x, y, z)
    return (
      Math.min(
        smin(d, smax(Math.abs(skull(x, y, z) - 0.018) - 0.006, Math.abs(y - 0.088 - 0.2 * x * -1 + 0.12 * z) - 0.012, 0.004), 0.014),
        tube(
          [
            [0.016, 0.148, -0.03],
            [0.014, 0.166, -0.034],
          ],
          0.0035,
        )(x, y, z),
      ) -
      0.001 * lumps(x * 40, y * 40, z * 40)
    )
  }
  return dress(
    s,
    [tights, sk, jersey],
    [
      shoes(s, { kind: 'boot', color: '#2b2226', sole: '#141013', lace: '#6a5a5e', high: 0.2 }),
      ...scarf(s, { color: '#d9a233', kind: 'knit' }, jersey.surface as Sdf),
      bob(s, { long: 0.082, fringe: 0.037, tips: '#2c2632' }),
      {
        name: 'beret',
        f: onNeck(s.body, beret),
        lo: fromHead(s.body, [-0.14, 0.05, -0.18]),
        hi: fromHead(s.body, [0.17, 0.19, 0.12]),
        h: 0.0048,
        tris: 1100,
        kind: 'fur',
        look: hex('#b33040'),
        uv: (x, y, z) => [x, z + y],
        bones: s.rigid('head'),
      },
    ],
  )
}

/** Long fair hair in a knot, a short beard, a denim jacket, a green T-shirt, rolled trousers. */
function surfer(): Person {
  const s = self(
    man({ waist: 0.92, muscle: 0.8, tall: 1.03 }),
    { jaw: 1, chin: 1.15, cheek: 1, nose: { wide: 0.95, out: 1.1 }, brow: { thick: 1.1, ridge: 1.1 }, eye: { size: 1, color: '#3f86a8' }, lips: { full: 1, smile: 1 }, blush: 0.6 },
    { base: '#d99f73' },
    '#c08a42',
  )
  const t = trousers(s, {
    color: '#b9a27a',
    kind: 'cloth',
    waist: 1.02,
    to: 0.88,
    wide: [
      [0, 0.001],
      [0.5, 0.014],
      [1, 0.02],
    ],
    cuff: '#cdb891',
  })
  const j = jacket(s, {
    color: '#6f95bd',
    color2: '#d8a45a',
    kind: 'denim',
    hem: 0.985,
    open: [0.06, 0.07],
    ease: 0.024,
    loose: 0.7,
    collar: { color: '#7da2c8', kind: 'denim', big: 1.15 },
    pockets: '#7da2c8',
    wide: [0.014, 0.016],
    sleeve: 0.98,
    buttons: { color: '#c9853a', at: [1.02, 1.12, 1.22, 1.32], x: 0.074 },
  })
  const tee = top(s, { color: '#3f7d5a', sleeve: 0, fold: 0.3, loose: 0.6, ease: 0.014, hem: 0.925, neck: 'crew', rib: '#35694c', tris: 1500 })
  const to: V3 = [0, 0.092, -0.095]
  const pulled = sleek({ flow: flowTo(to), thick: () => 0.0085, line: hairline({ high: 0.001, temple: 0.006, burn: 0.012 }), deep: 0.003, every: 0.0105 })
  const knot = plait(
    [
      [0.028, 0.098, -0.106],
      [0.018, 0.122, -0.12],
      [-0.02, 0.124, -0.122],
      [-0.028, 0.1, -0.112],
      [0, 0.092, -0.118],
      [0.028, 0.098, -0.112],
    ],
    0.021,
    2.4,
  )
  const loose = [
    tail(s, [0.05, 0.02, 0.045], { long: 0.085, count: 1, w: 0.0055, out: [0.25, -1, 0.35], spread: 0, wave: 0.004 }),
    tail(s, [-0.052, 0.02, 0.04], { long: 0.065, count: 1, w: 0.005, out: [-0.25, -1, 0.35], spread: 0, wave: 0.004 }),
  ].flat()
  return dress(
    s,
    [t, tee, j],
    [
      shoes(s, { kind: 'sneaker', color: '#3a4a5a', sole: '#f3efe6', lace: '#f3efe6' }),
      hairPiece(s, {
        ...pulled,
        locks: [...knot, ...loose],
        more: [egg([0, 0.108, -0.112], [0.024, 0.018, 0.018])],
        tris: 3800,
        lo: [-0.12, -0.12, -0.17],
        hi: [0.12, 0.17, 0.12],
        h: 0.0034,
        melt: 0.003,
        tips: '#ecc67c',
      }),
      ...beard(s, { full: 0.3, color: '#a87636', tris: 1300 }),
    ],
  )
}

function stockings(s: ReturnType<typeof self>, color: string, high: number): Piece[] {
  return socks(s, { color }, high).pieces
}
function pocketOn(s: ReturnType<typeof self>, color: string): Piece {
  const on = s.body.trunk(1, 0.02)
  void front
  return {
    name: 'pocket',
    f: (x, y, z) => smax(smax(Math.abs(on(x, y, z) - 0.004) - 0.005, Math.max(Math.abs(x) - 0.085 + 0.5 * Math.max(0, y - 1.0), Math.abs(y - 1.015) - 0.05), 0.004), -z, 0.002),
    lo: [-0.11, 0.94, 0],
    hi: [0.11, 1.09, 0.26],
    h: 0.005,
    tris: 260,
    kind: 'knit',
    look: hex(color),
    uv: (x, y) => [x, y],
  }
}

export const CAST: Record<string, () => Person> = { farmer, grandpa, girl, student, dancer, grandma, boy, banker, teacher, rancher, painter, surfer }
