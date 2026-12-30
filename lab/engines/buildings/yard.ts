import type { SculptMaterialOptions, V3 } from '../../../src/lib/sculpt'
import { dice } from '../base/dice'
import type { Engine } from '../base/engine'
import type { Style, Values, Wish } from '../base/rows'
import type { Thing } from '../base/thing'
import { fromAfar } from './far'
import type { Look } from './dress'
import { bird, FEATHERS } from './life'
import type { Matter } from '../../../src/lib/sculpt/matter'
import { drawnAs, hex, madeOf, mix, swaying, text } from './mesh'
import { paletteOf, PALETTES } from './palettes'
import { barrow, cart, coop, dog, hay, hives, scare } from './yard-farm'
import { arch, compost, firewood, hammock, laundry, nest, oven, pergola, picnic, planter } from './yard-home'
import { Y, type Cover, type Put, type YardPart } from './yard-kit'
import { fire, sand, seesaw, slide, swing, tent, tree } from './yard-play'
import { privy } from './yard-privy'
import { bikes, board, bus, flag, lamp, mail, sign, stall, statue } from './yard-town'
import { bath, boat, fountain, jetty, pump, trough, well } from './yard-water'

// What stands about a house, a farm, a lane and a square: wells, stalls, carts, coops, swings, benches at a table… Each
// kind has several looks of its own (`form`), in the colours the buildings have (palettes.ts), so a thing belongs to the
// house it stands by. How each is made: yard-water, yard-farm, yard-home, yard-town, yard-play; from what: yard-kit.

type Kind = { label: string; forms: number; make: (y: Y, form: number, made: string) => void; /** its rows: made of, roof, cloth, paint */ asks?: string }
const birdOf = (y: Y) => (p: V3, turn: number) => bird(y.put.trim, p, turn, y.d.pick(FEATHERS))
/** Every kind there is. */
export const KINDS: Record<string, Kind> = {
  well: { label: 'באר', forms: 4, make: well, asks: 'mr' },
  fountain: { label: 'מזרקה', forms: 4, make: fountain },
  trough: { label: 'שוקת', forms: 4, make: trough, asks: 'm' },
  pump: { label: 'משאבת מים', forms: 3, make: pump },
  bath: { label: 'אמבט לציפורים', forms: 3, make: (y, f) => bath(y, f, birdOf(y)) },
  boat: { label: 'סירה', forms: 4, make: boat, asks: 'p' },
  jetty: { label: 'מזח', forms: 2, make: jetty },
  stall: { label: 'דוכן שוק', forms: 4, make: stall, asks: 'rcp' },
  cart: { label: 'עגלה', forms: 4, make: cart, asks: 'pc' },
  barrow: { label: 'מריצה', forms: 3, make: barrow, asks: 'p' },
  coop: { label: 'לול', forms: 3, make: coop, asks: 'rp' },
  dog: { label: 'מלונה', forms: 3, make: dog, asks: 'rp' },
  hives: { label: 'כוורות', forms: 3, make: hives, asks: 'p' },
  hay: { label: 'חציר', forms: 4, make: hay },
  scare: { label: 'דחליל', forms: 3, make: scare },
  mail: { label: 'תיבת דואר', forms: 4, make: mail, asks: 'rp' },
  lamp: { label: 'פנס', forms: 5, make: lamp, asks: 'p' },
  sign: { label: 'שלט דרכים', forms: 3, make: sign, asks: 'p' },
  board: { label: 'לוח מודעות', forms: 3, make: board, asks: 'rp' },
  statue: { label: 'פסל', forms: 5, make: (y, f) => statue(y, f, birdOf(y)) },
  flag: { label: 'דגל ורוח', forms: 4, make: flag, asks: 'p' },
  bikes: { label: 'מתקן אופניים', forms: 3, make: bikes, asks: 'p' },
  bus: { label: 'תחנת אוטובוס', forms: 3, make: bus, asks: 'rp' },
  swing: { label: 'נדנדה', forms: 3, make: swing, asks: 'rp' },
  slide: { label: 'מגלשה', forms: 2, make: slide, asks: 'rp' },
  seesaw: { label: 'נדנדת קרש', forms: 2, make: seesaw, asks: 'p' },
  sand: { label: 'ארגז חול', forms: 2, make: sand, asks: 'cp' },
  tree: { label: 'בית עץ', forms: 2, make: tree, asks: 'rcp' },
  tent: { label: 'אוהל', forms: 4, make: tent, asks: 'c' },
  fire: { label: 'מדורה', forms: 3, make: fire },
  oven: { label: 'תנור', forms: 3, make: oven, asks: 'm' },
  laundry: { label: 'חבל כביסה', forms: 3, make: laundry, asks: 'cp' },
  firewood: { label: 'ערימת עצים', forms: 3, make: firewood, asks: 'rp' },
  compost: { label: 'קומפוסט', forms: 3, make: compost, asks: 'p' },
  planter: { label: 'ערוגה מוגבהת', forms: 4, make: planter, asks: 'mp' },
  arch: { label: 'קשת בגינה', forms: 4, make: arch, asks: 'rp' },
  pergola: { label: 'פרגולה ושולחן', forms: 3, make: pergola, asks: 'cp' },
  picnic: { label: 'שולחן בחוץ', forms: 4, make: picnic, asks: 'cp' },
  hammock: { label: 'ערסל', forms: 2, make: hammock, asks: 'c' },
  privy: { label: 'שירותים', forms: 3, make: privy, asks: 'rp' },
  nest: { label: 'בית לציפורים', forms: 4, make: (y, f) => nest(y, f, birdOf(y)), asks: 'rp' },
}
const asks = (l: string) => (v: Values) => !!KINDS[v.kind as string]?.asks?.includes(l)
const COLOURS = [['wall', 'cWall', 'קיר'], ['upper', 'cUpper', 'קיר שני'], ['trim', 'cTrim', 'צבע העץ'], ['roof', 'cRoof', 'גג'], ['door', 'cDoor', 'דלת'], ['accent', 'cAccent', 'בד וצבע'], ['stone', 'cStone', 'אבן'], ['wood', 'cWood', 'עץ'], ['flower', 'cFlower', 'פרחים']] as const // prettier-ignore

const ROWS: Engine<Thing>['rows'] = [
  { key: 'kind', label: 'מה זה', group: 'הדבר', kind: 'choice', usual: 'well', options: Object.entries(KINDS).map(([k, q]): [string, string] => [k, q.label]) },
  { key: 'form', label: 'דגם', group: 'הדבר', kind: 'range', min: 1, max: 5, step: 1, usual: 1, as: 'n' },
  { key: 'big', label: 'גודל', group: 'הדבר', kind: 'range', min: 0.85, max: 1.2, usual: 1, as: '%' },
  { key: 'full', label: 'כמה יש בו', group: 'הדבר', kind: 'range', min: 0, max: 1, usual: 0.6, as: '%' },
  { key: 'made', label: 'ממה הוא בנוי', group: 'חומרים', kind: 'choice', usual: 'stone', when: asks('m'), options: [['stone', 'אבן'], ['brick', 'לבנים'], ['clay', 'חימר'], ['wood', 'עץ']] }, // prettier-ignore
  { key: 'cover', label: 'גג', group: 'חומרים', kind: 'choice', usual: 'shingle', when: asks('r'), options: [['shingle', 'רעפי עץ'], ['tile', 'רעפים'], ['thatch', 'קש'], ['planks', 'קרשים']] }, // prettier-ignore
  { key: 'cloth', label: 'בד', group: 'חומרים', kind: 'choice', usual: 'stripes', when: asks('c'), options: [['plain', 'חלק'], ['stripes', 'פסים'], ['check', 'משבצות']] }, // prettier-ignore
  { key: 'painted', label: 'עץ צבוע', group: 'חומרים', kind: 'toggle', usual: false, odds: 0.45, when: asks('p') },
  { key: 'worn', label: 'כמה הוא ישן', group: 'חומרים', kind: 'range', min: 0, max: 1, usual: 0.3, as: '%' },
  { key: 'palette', label: 'ערכת צבעים', group: 'צבעים', kind: 'choice', usual: 'honey', options: [...PALETTES.map((q): [string, string] => [q.id, q.label]), ['own', 'בחירה שלי']] },
  ...COLOURS.map(([k, key, label]) => ({
    key,
    label,
    group: 'צבעים',
    kind: 'colour' as const,
    from: [...new Set(PALETTES.map((q) => q[k]))],
    usual: PALETTES[0][k],
    still: true,
    when: (v: Values) => v.palette === 'own',
  })),
]

function settle(from: Values): Values {
  const v = { ...from }
  const k = KINDS[v.kind as string] ?? KINDS.well
  // (a look past the last is one of the others, each as likely)
  const form = Math.max(1, Math.round(v.form as number) || 1)
  v.form = form <= k.forms ? form : (Math.floor((v.full as number) * 997) % k.forms) + 1
  if (v.kind === 'well' && v.made === 'wood') v.made = 'stone'
  if (v.kind === 'oven' && v.made === 'wood') v.made = 'clay'
  if (v.palette !== 'own') {
    const p = paletteOf(v.palette as string) ?? PALETTES[0]
    for (const [c, key] of COLOURS) v[key] = p[c]
    if (v.cover === 'thatch') v.cRoof = text(mix(hex(p.roof), [0.5, 0.35, 0.14], 0.72))
    if (v.cover === 'shingle' || v.cover === 'planks') v.cRoof = text(mix(hex(p.roof), [0.24, 0.17, 0.11], v.painted ? 0 : 0.3))
  }
  return v
}

const MATS: Record<YardPart, SculptMaterialOptions> = {
  wood: { roughness: 0.86, surface: { kind: 'bark', size: 0.5, tone: 0.32, bump: 0.45, turn: true } },
  stone: { roughness: 0.94, surface: { kind: 'clay', size: 0.6, tone: 0.45, bump: 1.1 } },
  brick: { roughness: 0.9, surface: { kind: 'brick', size: 1.05, tone: 0.6, bump: 1, joint: [0.6, 0.5, 0.4] } },
  wall: { roughness: 0.93, surface: { kind: 'clay', size: 1.1, tone: 0.25, bump: 1 } },
  upper: { roughness: 0.9 },
  roof: { roughness: 0.88, surface: { kind: 'clay', size: 0.6, tone: 0.3, bump: 0.6 } },
  trim: { roughness: 0.72 },
  metal: { roughness: 0.48, metalness: 0.2 },
  cloth: { roughness: 0.95, doubleSided: true },
  hay: { roughness: 1, doubleSided: true, surface: { kind: 'bark', size: 0.4, tone: 0.6, bump: 1 } },
  water: { roughness: 0.12, doubleSided: true },
  glass: { roughness: 0.3, glow: 2.3, doubleSided: true },
  leaf: { roughness: 0.85, doubleSided: true, leaf: true },
}
/** What each is made of (wood: under paint, or as it is). */
const IS: Record<Exclude<YardPart, 'wood' | 'roof'>, Matter> = {
  stone: 'stone',
  brick: 'brick',
  wall: 'clay',
  upper: 'plaster',
  trim: 'paint',
  metal: 'iron',
  cloth: 'cloth',
  hay: 'thatch',
  water: 'none',
  glass: 'glass',
  leaf: 'leaf',
}
const ROOF_IS: Record<Cover, Matter> = { shingle: 'wood', tile: 'clay', thatch: 'thatch', planks: 'wood' }
/** (paint hides most of the grain) */
const PAINTED: SculptMaterialOptions = { roughness: 0.78, surface: { kind: 'bark', size: 0.5, tone: 0.13, bump: 0.35, turn: true } }

const MOST = 2500
/** One thing. `fine`: 1 whole; less, for one seen from afar (0.3: 40 m and more). */
export function grow(from: Values, seed: number, fine = 1): Thing {
  const v = settle(from)
  // (over its ceiling: a little less in it, till it is under)
  let k = 0
  let t = one(v, seed, 1, k)
  while (k < 6 && tris(t) > MOST) t = one(v, seed, 1, ++k)
  if (fine > 0.7) return t
  // (the same things in it from afar; what is too small to be seen goes in fromAfar, its rounds and tufts here only halve)
  return fromAfar(one(v, seed, Math.max(0.5, fine), k), fine, 0.008)
}
const tris = (t: Thing) => Object.values(t.parts).reduce((n, p) => n + p.shape.i.length / 3, 0)
function one(v: Values, seed: number, fine: number, thrift: number): Thing {
  const d = dice(seed)
  const kind = KINDS[v.kind as string]
  const look = Object.fromEntries(COLOURS.map(([k, key]) => [k, hex(v[key] as string)])) as Look
  const y = new Y(
    look,
    d.of('yard'),
    (v.full as number) * (1 - thrift * 0.12),
    v.worn as number,
    v.painted as boolean,
    v.cover as Cover,
    v.cloth as 'plain',
    fine * [1, 0.95, 0.75, 0.62, 0.5, 0.42, 0.34][thrift],
  )
  kind.make(y, v.form as number, v.made as string)
  // its middle at the origin, its foot on the ground
  const k = v.big as number
  let [x0, x1, z0, z1, y1] = [Infinity, -Infinity, Infinity, -Infinity, 0]
  for (const [name, s] of Object.entries(y.put))
    for (let i = 0; i < s.p.length; i += 3) {
      y1 = Math.max(y1, s.p[i + 1])
      if (drawnAs(name) === 'leaf') continue
      ;[x0, x1, z0, z1] = [Math.min(x0, s.p[i]), Math.max(x1, s.p[i]), Math.min(z0, s.p[i + 2]), Math.max(z1, s.p[i + 2])]
    }
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2]
  const move = (p: V3): V3 => [(p[0] - cx) * k, p[1] * k, (p[2] - cz) * k]
  const partsOf = (put: Put) => {
    const parts: Thing['parts'] = {}
    for (const [name, s] of Object.entries(put)) {
      if (!s.i.length) continue
      const part = drawnAs<YardPart>(name)
      for (let i = 0; i < s.p.length; i += 3) [s.p[i], s.p[i + 1], s.p[i + 2]] = move([s.p[i], Math.max(0, s.p[i + 1]), s.p[i + 2]])
      parts[name] = {
        shape: s,
        is: madeOf(name) ?? (part === 'wood' ? (v.painted ? 'paint' : 'wood') : part === 'roof' ? ROOF_IS[v.cover as Cover] : IS[part]),
        material:
          part === 'wood' && v.painted
            ? PAINTED
            : v.cover === 'tile' || part !== 'roof'
              ? MATS[part]
              : { roughness: 0.92, surface: { kind: 'bark', size: v.cover === 'thatch' ? 0.36 : 0.5, tone: 0.5, bump: 0.9, turn: v.cover === 'planks' } },
      }
      if (part === 'glass' || part === 'water') parts[name].castShadow = false
    }
    return parts
  }
  const parts = partsOf(y.put)
  return {
    parts,
    ...(y.door ? { door: { thing: { parts: partsOf(y.door.put), size: [0.5, 1, 0.1] as V3 }, hinge: move(y.door.hinge), swing: y.door.swing } } : {}),
    size: [((x1 - x0) / 2) * k, y1 * k, ((z1 - z0) / 2) * k],
    solids: y.solids.map((s) => ({ at: move(s.at), half: s.half.map((h) => h * k) as V3 })),
    marks: y.marks.map((m) => ({
      ...m,
      at: move(m.at),
      ...(m.room ? { room: [m.room[0] * k, m.room[1] * k] as [number, number] } : {}),
      ...(m.leaf ? { leaf: { deep: m.leaf.deep * k, sill: m.leaf.sill * k, high: m.leaf.high * k } } : {}),
    })),
    sway: swaying(parts, 0.2),
  }
}

const any = (...a: (string | number | boolean)[]): Wish => ({ any: a })
const some = (from: number, to: number): Wish => ({ from, to })
const often = (o: Record<string, number>): Wish => ({ any: Object.keys(o), odds: Object.values(o) })
const yes = (odds: number): Wish => ({ any: [true, false], odds: [odds, 1 - odds] })
const style = (id: string, label: string, set: Record<string, Wish>): Style => ({
  id,
  label,
  set: { form: any(1, 2, 3, 4, 5), big: some(0.94, 1.08), full: some(0.35, 1), worn: some(0.05, 0.5), ...set },
})
// (the ids are the buildings' own, so a village asks both for the same place; the colours of each are the houses' there)
const STYLES: Style[] = [
  style('farm', 'חווה', { kind: often({ hay: 3, coop: 2, cart: 2, trough: 2, barrow: 1.5, scare: 1.5, hives: 1, pump: 1.5, firewood: 1, compost: 1, dog: 1, well: 0.7, mail: 0.7 }), made: any('wood', 'stone'), cover: any('planks', 'shingle'), painted: yes(0.45), worn: some(0.2, 0.8), palette: any('barnred', 'barnwhite', 'barngreen', 'oldwood', 'mustard') }), // prettier-ignore
  style('south', 'כפר ים תיכוני', { kind: often({ well: 2, fountain: 2, pergola: 2, stall: 2, oven: 1.5, laundry: 1.5, planter: 1, picnic: 1, trough: 0.7, cart: 1, statue: 0.8, lamp: 1 }), made: any('stone', 'stone', 'clay'), cover: 'tile', painted: yes(0.35), palette: any('honey', 'rose', 'ochre', 'coral') }), // prettier-ignore
  style('island', 'איים לבנים', { kind: often({ boat: 2, jetty: 1, pergola: 2, well: 1.5, laundry: 1.5, picnic: 1.5, stall: 1, planter: 1, lamp: 1, fountain: 0.6 }), made: 'clay', cover: 'planks', cloth: any('stripes', 'plain'), painted: yes(0.75), worn: some(0, 0.25), palette: any('whiteblue', 'whiteblue', 'shell') }), // prettier-ignore
  style('cottage', 'בקתה אנגלית', { kind: often({ arch: 2.5, bath: 2, nest: 2, planter: 2, well: 1.5, swing: 1.5, mail: 1.5, statue: 1.5, picnic: 1, barrow: 1, hives: 1, bikes: 0.8, sign: 0.7, compost: 0.7, firewood: 0.7 }), made: any('stone', 'brick', 'wood'), cover: any('shingle', 'thatch', 'thatch'), painted: yes(0.5), full: some(0.5, 1), palette: any('cotswold', 'slate', 'butter', 'oldbrick', 'sage') }), // prettier-ignore
  style('tale', 'בית אגדה', { kind: often({ well: 2, sign: 2, tree: 1.5, swing: 1.5, mail: 1.5, nest: 1.5, statue: 1.5, lamp: 1.5, arch: 1, cart: 1, stall: 1, hives: 1 }), made: 'stone', cover: any('shingle', 'thatch'), painted: yes(0.4), full: some(0.55, 1), worn: some(0.5, 1), palette: any('tale', 'mushroom', 'moss', 'beamrose', 'lilac') }), // prettier-ignore
  style('street', 'רחוב חנויות', { kind: often({ stall: 3, lamp: 2, bikes: 2, board: 2, bus: 2, mail: 1, picnic: 1.5, flag: 1, fountain: 1, statue: 0.7, cart: 1, planter: 1, sign: 1 }), made: any('stone', 'brick', 'wood'), cover: any('shingle', 'planks'), painted: yes(0.75), worn: some(0, 0.25), palette: any('mint', 'coral', 'butter', 'shell', 'brick', 'lilac', 'fjord', 'sage') }), // prettier-ignore
  style('beams', 'עיר ישנה', { kind: often({ well: 2, fountain: 2, stall: 2, lamp: 2, sign: 2, board: 1.5, cart: 1.5, pump: 1.5, trough: 1, statue: 0.8 }), made: any('stone', 'stone', 'brick'), cover: any('shingle', 'tile'), painted: yes(0.25), worn: some(0.2, 0.7), palette: any('beam', 'beamrose', 'beamgreen', 'butter') }), // prettier-ignore
  style('sea', 'על שפת הים', { kind: often({ boat: 4, jetty: 3, hammock: 1.5, flag: 1.5, picnic: 1, laundry: 1, tent: 1, fire: 1, stall: 1, swing: 0.7, sand: 0.8, lamp: 0.7 }), cover: any('planks', 'shingle'), painted: yes(0.6), worn: some(0.1, 0.6), palette: any('sea', 'whiteblue', 'shell', 'fjord') }), // prettier-ignore
  style('desert', 'בתי מדבר', { kind: often({ stall: 3, tent: 2.5, well: 2, oven: 2, pergola: 2, trough: 1.5, fire: 1.5, cart: 1, hammock: 0.7 }), made: any('clay', 'clay', 'stone'), cover: any('planks', 'thatch'), cloth: any('stripes', 'stripes', 'plain'), painted: yes(0.2), palette: any('sand', 'terracotta', 'chalk') }), // prettier-ignore
  style('alps', 'בתי הרים', { kind: often({ trough: 2, firewood: 2.5, picnic: 1.5, sign: 1.5, well: 1, cart: 1, planter: 1, pump: 1, nest: 1, swing: 0.8, fire: 0.8 }), made: any('wood', 'wood', 'stone'), cover: 'shingle', painted: yes(0.2), palette: any('alp', 'chalet') }), // prettier-ignore
  style('north', 'בתי עץ צבועים', { kind: often({ mail: 2, firewood: 1.5, boat: 1.5, bikes: 1.5, swing: 1.5, flag: 1.5, picnic: 1.5, coop: 1, nest: 1, slide: 1, dog: 1, sand: 1 }), made: any('wood', 'stone'), cover: any('shingle', 'planks'), painted: yes(0.8), worn: some(0, 0.3), palette: any('falun', 'mustard', 'fjord', 'sage') }), // prettier-ignore
  style('france', 'כפר צרפתי', { kind: often({ fountain: 2.5, arch: 2, picnic: 2, statue: 2, lamp: 1.5, well: 1, bikes: 1, stall: 1.5, pergola: 1, board: 1, planter: 1 }), made: 'stone', cover: any('shingle', 'tile'), painted: yes(0.6), palette: any('butter', 'shell', 'cotswold', 'sea', 'lilac', 'rose') }), // prettier-ignore
  style('logs', 'ביער', { kind: often({ fire: 3, tent: 2.5, tree: 2, firewood: 2, picnic: 1.5, hammock: 1.5, sign: 1.5, swing: 1, nest: 1, boat: 0.8 }), made: any('wood', 'stone'), cover: any('shingle', 'planks'), painted: yes(0.15), worn: some(0.2, 0.7), palette: any('moss', 'chalet', 'oldwood', 'alp') }), // prettier-ignore
  style('today', 'בית של היום', { kind: often({ bus: 1.5, bikes: 1.5, laundry: 1.5, slide: 1.5, sand: 1.5, swing: 1.5, hammock: 1.5, picnic: 1.5, tent: 1, planter: 1.5, lamp: 1, fire: 1 }), made: any('wood', 'brick'), cover: 'planks', cloth: 'plain', worn: some(0, 0.1), painted: yes(0.4), palette: any('modern', 'graphite') }), // prettier-ignore
  style('garden', 'גינה', { kind: often({ planter: 2.5, arch: 2, bath: 2, nest: 2, statue: 1.5, compost: 1.5, barrow: 1.5, pergola: 1.5, hives: 1.5, scare: 1, hammock: 1, picnic: 1, fountain: 0.8 }), made: any('wood', 'brick', 'stone'), cover: any('shingle', 'thatch'), painted: yes(0.5), full: some(0.5, 1), palette: any('sage', 'butter', 'sea', 'mint', 'brick', 'shell') }), // prettier-ignore
  style('play', 'גן משחקים', { kind: often({ swing: 3, slide: 3, seesaw: 3, sand: 2, tree: 1.5, tent: 1, flag: 1.5, picnic: 0.8 }), cover: any('shingle', 'planks'), painted: yes(0.85), worn: some(0, 0.2), palette: any('coral', 'mint', 'mustard', 'fjord', 'lilac', 'whiteblue') }), // prettier-ignore
]

export const yard: Engine<Thing> = { id: 'yard', title: 'דברים לחצר', v: 1, rows: ROWS, styles: STYLES, most: MOST, settle, make: (v, seed) => grow(v, seed) }
