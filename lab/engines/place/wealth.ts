import { dice, type Dice } from '../base/dice'
import type { Engine } from '../base/engine'
import { fitAll, type Row, type Values } from '../base/rows'
import buildings from '../buildings/engine'
import { TALE } from '../buildings/rows'
import { lines } from '../buildings/line'
import { yard } from '../buildings/yard'
import furniture from '../furniture/engine'
import { room } from '../furniture/room'
import nature from '../nature/engine'

// Who lives in a place, as it shows on what they have: poor, as most, or rich. It chooses only among settings the engines
// have, and starts from what the place drew: a poor farm is a farm of that look, a rich desert is desert.
// Poor is little, mended and looked after: washing on the line, cabbages, a pot of flowers. It is never left to rot: that
// is another number (years, neglect). Rich is not only big: it is whole, it matches, and somebody clips it.

export const MEANS: readonly [id: string, label: string][] = [
  ['usual', 'כמו כולם'],
  ['poor', 'צנוע'],
  ['rich', 'עשיר'],
]

const n = (v: Values, k: string) => v[k] as number
const has = (v: Values, k: string, ...any: string[]) => any.includes(v[k] as string)
/** What changes in one thing. */
type Change = (v: Values, d: Dice) => Values

// ───────────────────────────── a building ─────────────────────────────

const WOODEN = ['boards', 'siding', 'logs']
/** Of today: bare walls and big panes are its look, whoever lives there. */
const today = (v: Values) => has(v, 'palette', 'modern', 'graphite')
/** Of the south: low roofs of round tiles, which are laid on poor and rich alike. */
const southern = (v: Values) => v.cover === 'tile' && n(v, 'pitch') < 31
const flat = (v: Values) => has(v, 'roof', 'flat', 'dome')

const poorHouse: Change = (v, d) => {
  const wooden = has(v, 'wall', ...WOODEN)
  const o: Values = {
    wide: n(v, 'wide') * 0.8,
    deep: n(v, 'deep') * 0.9,
    high: Math.min(n(v, 'high'), 2.5),
    base: Math.min(n(v, 'base'), 0.16),
    plinth: Math.min(n(v, 'plinth'), 0.15),
    // (one room, and one that was added to it)
    plan: d.of('plan').pick(['box', 'lean', 'lean']),
    crook: Math.max(n(v, 'crook'), d.of('crook').in(0.14, 0.34)),
    dormers: 0,
    chimneys: Math.min(1, n(v, 'chimneys')),
    lace: false,
    gutter: false,
    flare: false,
    corners: 'none',
    second: 'same',
    jetty: 0,
    balcony: false,
    // small windows, and few
    winW: n(v, 'winW') * 0.84,
    winH: n(v, 'winH') * 0.84,
    gap: n(v, 'gap') * 1.25,
    panes: has(v, 'panes', 'six', 'nine') ? 'four' : v.panes,
    round: wooden ? 'boards' : d.of('round').pick(['lintel', 'sill', 'none']),
    shutters: v.shutters === 'none' ? 'none' : 'planks',
    // (flowers cost nothing)
    boxes: !today(v) && v.wall !== 'clay' && d.of('boxes').yes(0.45),
    door: 'planks',
    doorIs: d.of('door').pick(['wood', 'wood', 'own', 'green']),
    porch: has(v, 'porch', 'veranda', 'porch') ? 'hood' : v.porch,
    rail: 'bars',
    lamp: d.of('lamp').yes(0.3),
    climb: v.climb === 'ivy' ? 'none' : v.climb,
    // wood by the wall, washing on a line, a wall that was mended
    yard: d.of('yard').in(0.75, 1),
    lived: d.of('lived').in(0.75, 1),
  }
  if (n(v, 'floors') > 1) o.floors = n(v, 'floors') - 1
  if (!flat(v) && !southern(v) && !today(v)) {
    // (straw on a wall that carries it, tin or boards on a wooden one)
    o.cover = has(v, 'cover', 'thatch', 'turf') ? v.cover : wooden ? d.of('cover').pick(['metal', 'boards', 'shake']) : d.of('cover').pick(['thatch', 'thatch', 'shake'])
    if (has(v, 'roof', 'mansard', 'hip', 'gambrel')) o.roof = 'gable'
  }
  // boards nobody painted, bricks one made oneself
  if (has(v, 'wall', 'siding')) o.wall = 'boards'
  if (has(v, 'wall', 'brick', 'timber')) o.wall = 'plaster'
  if (has(v, 'palette', 'barnred', 'barnwhite', 'barngreen', 'mustard', 'fjord', 'falun') && d.of('palette').yes(0.6)) o.palette = 'oldwood'
  return o
}
/** (A building has only so many triangles: what is asked past them takes the curtains and the shutters off every window. So a
 *  rich one is a little of each, and big only now and then.) */
const richHouse: Change = (v, d) => {
  const wooden = has(v, 'wall', ...WOODEN)
  const clay = v.wall === 'clay'
  const home = v.kind === 'house'
  const steep = !flat(v) && !southern(v) && !today(v)
  // (what is big already is dressed, not made bigger)
  const big = n(v, 'floors') > 1
  const o: Values = {
    wide: n(v, 'wide') * (big ? 1 : 1.18),
    deep: n(v, 'deep') * (big ? 1 : 1.08),
    high: n(v, 'high') + 0.18,
    base: Math.max(n(v, 'base'), 0.3),
    crook: n(v, 'crook') * 0.3,
    plinth: today(v) ? v.plinth : Math.max(n(v, 'plinth'), clay ? 0.3 : 0.5),
    chimneys: n(v, 'chimneys') > 0 && !flat(v) ? 2 : v.chimneys,
    // (wide ones with wall between them: many small ones would have no curtains)
    gap: Math.max(big ? 3.4 : 2.8, n(v, 'gap') * 1.2),
    winW: n(v, 'winW') * 1.2,
    winH: n(v, 'winH') * 1.12,
    door: has(v, 'kind', 'shop', 'cafe') ? 'double' : d.of('door').pick(['double', 'double', 'panel', 'glass']),
    lamp: true,
    // (nothing lies about; a number on the door, curtains)
    yard: d.of('yard').in(0, 0.12),
    lived: d.of('lived').in(0.22, 0.32),
    grown: Math.min(n(v, 'grown'), 0.45),
  }
  if (home && n(v, 'floors') < 2 && n(v, 'stilts') === 0 && d.of('floors').yes(0.25)) o.floors = 2
  if (home && v.plan === 'box' && !big && !today(v)) o.plan = d.of('plan').pick(['tee', 'wing', 'box', 'box'])
  if (has(v, 'plan', 'lean')) o.plan = 'wing'
  if (home && n(v, 'stilts') === 0 && !v.balcony && !clay && !today(v)) o.porch = has(v, 'porch', 'veranda') ? 'veranda' : wooden ? d.of('porch').pick(['veranda', 'porch']) : 'porch'
  if (today(v)) return o
  o.doorArch = wooden ? 0 : Math.max(n(v, 'doorArch'), d.of('arch').pick([0, 0.6, 1]))
  // one colour with its frames, stones at the corners, shutters with panels
  if (wooden) Object.assign(o, v.wall === 'logs' ? {} : { wall: 'siding', corners: 'boards' })
  else if (!clay)
    Object.assign(o, {
      ...(big ? { corners: 'none', round: 'sill' } : d.of('stones').yes(0.6) ? { corners: 'stones', round: 'sill' } : { corners: 'none', round: 'stone' }),
      shutters: v.shutters === 'none' ? d.of('shutters').pick(['none', 'panel']) : d.of('shutters').pick(['slats', 'panel']),
    })
  if (!clay) Object.assign(o, { boxes: true, rail: 'pickets' })
  if (v.palette === 'oldwood') o.palette = d.of('palette').pick(['barnwhite', 'barnred'])
  if (v.climb === 'ivy') o.climb = 'none'
  if (steep) {
    if (!has(v, 'cover', 'slate', 'tile')) o.cover = v.cover === 'thatch' && d.of('cover').yes(0.35) ? 'thatch' : 'slate'
    if (home && !big) o.dormers = Math.min(3, n(v, 'dormers') + 1)
    if (wooden) o.lace = true
    else o.gutter = !big
    o.panes = !big && has(v, 'panes', 'six', 'nine') ? 'six' : 'four'
  }
  return o
}

// ───────────────────────────── what stands outside ─────────────────────────────

/** How gladly such a thing stands outside there (1: always). What is not here is for everyone. */
const OUT: Record<string, Record<string, number>> = {
  poor: { fountain: 0.06, statue: 0.08, pergola: 0.1, arch: 0.12, bath: 0.25, lamp: 0.3, flag: 0.5, jetty: 0.5, slide: 0.4, bikes: 0.7 },
  rich: {
    laundry: 0.05,
    compost: 0.05,
    scare: 0.08,
    firewood: 0.12,
    barrow: 0.12,
    cart: 0.25,
    hay: 0.3,
    coop: 0.35,
    trough: 0.35,
    tent: 0.3,
    fire: 0.5,
    bikes: 0.35,
    pump: 0.5,
    oven: 0.5,
    dog: 0.6,
    hammock: 0.6,
    well: 0.5,
    sign: 0.4,
  },
}
/** Whether a thing of this kind would stand outside there: what stands about a house says who lives in it. */
export const suits = (kind: string, means: string, d: Dice): boolean => d.yes(OUT[means]?.[kind] ?? 1)

/** The plain looks of each kind and the fine ones, as yard-*.ts numbers them (`form`). */
const FORMS: Record<string, [poor: number[], rich: number[]]> = {
  well: [[3, 4], [1, 2]], fountain: [[4, 2], [1, 3]], trough: [[4, 2], [1]], pump: [[2, 1], [3]], bath: [[2], [1]], cart: [[1], [3]], barrow: [[2, 3], [1]], hives: [[3, 2], [1]],
  stall: [[4, 3], [2, 1]], coop: [[2], [3, 1]], dog: [[2], [1]], hay: [[3, 1], [4]], mail: [[1, 2], [4]], lamp: [[2], [3, 1]], sign: [[1], [3]], statue: [[5], [2, 3, 4]],
  arch: [[1], [2, 4]], pergola: [[3], [1, 2]], picnic: [[2, 4], [3]], hammock: [[1], [2]], laundry: [[1, 3], [2]], firewood: [[3], [2]], planter: [[4, 1], [2, 3]], nest: [[1, 3], [2]],
  oven: [[3], [1, 2]], swing: [[1, 3], [2]], bikes: [[3], [2]],
} // prettier-ignore
const poorThing: Change = (v, d) => ({
  form: FORMS[v.kind as string] ? d.of('form').pick(FORMS[v.kind as string][0]) : v.form,
  big: Math.min(n(v, 'big'), d.of('big').in(0.88, 0.97)),
  // (a garden, a woodpile and a line of washing are what there is plenty of)
  full: has(v, 'kind', 'planter', 'firewood', 'laundry', 'barrow') ? d.of('full').in(0.8, 1) : n(v, 'full') * 0.6,
  made: has(v, 'made', 'stone', 'brick') ? d.of('made').pick(['wood', 'clay']) : v.made,
  cover: v.cover === 'tile' ? 'tile' : d.of('cover').pick(['planks', 'thatch']),
  cloth: d.of('cloth').pick(['check', 'plain']),
  painted: false,
  worn: d.of('worn').in(0.6, 0.9),
})
const richThing: Change = (v, d) => ({
  form: FORMS[v.kind as string] ? d.of('form').pick(FORMS[v.kind as string][1]) : v.form,
  big: d.of('big').in(1.05, 1.14),
  full: d.of('full').in(0.85, 1),
  made: v.made === 'clay' ? 'clay' : 'stone',
  cover: v.cover === 'tile' ? 'tile' : 'shingle',
  cloth: 'stripes',
  painted: true,
  worn: 0,
})

// ───────────────────────────── a fence ─────────────────────────────

/** (colours of a hot place stay its own) */
const WARM = ['honey', 'rose', 'sand', 'blue']
const poorFence: Change = (v, d) => ({
  kind: ({ iron: 'picket', hedge: 'wattle', ranch: 'rails', plaster: 'dry', brick: 'dry' } as Record<string, string>)[v.kind as string] ?? v.kind,
  high: n(v, 'high') * 0.85,
  tight: 0.25,
  wave: d.of('wave').pick([-0.5, 0.5]),
  cap: 'none',
  cross: false,
  age: d.of('age').in(0.6, 0.9),
  plants: v.plants === 'none' ? 'grass' : v.plants,
  lamps: false,
  palette: has(v, 'palette', ...WARM) ? v.palette : d.of('palette').pick(['old', 'wood', 'old']),
})
const richFence: Change = (v, d) => ({
  kind: ({ rails: 'ranch', wattle: 'hedge', rope: 'picket', dry: has(v, 'palette', ...WARM) ? 'plaster' : 'hedge' } as Record<string, string>)[v.kind as string] ?? v.kind,
  high: Math.max(1, n(v, 'high')) * 1.08,
  tight: 0.8,
  wave: 0,
  cap: d.of('cap').pick(['ball', 'peak']),
  cross: true,
  age: 0,
  plants: 'none',
  lamps: true,
  palette: has(v, 'palette', ...WARM, 'green', 'brick', 'slate') ? v.palette : 'white',
})

// ───────────────────────────── what grows ─────────────────────────────

/** What one eats, as near as the plants there are come to it: cabbages, tomatoes, corn. */
const CROPS: readonly Values[] = [
  { kind: 'cactus', cactusForm: 'leek', cactusTall: 0.2, leavesMany: 20, leaf: '#6fa044', leaf2: '#b0c890', mixed: 0.5, cactusBloom: 0 },
  { kind: 'bush', form: 'mound', bushTall: 0.62, bushWide: 0.7, bushWild: 0.4, bushLeaf: 'star', bushLeafSize: 0.18, blooms: 'berries', bloomMany: 0.5, bloomSize: 0.034, bloom: '#c8322b' },
  { kind: 'cactus', cactusForm: 'leek', cactusTall: 0.24, leavesMany: 16, leaf: '#4d843d', leaf2: '#8ab05a', mixed: 0.4, cactusBloom: 0 },
]
/** What is grown to be looked at: roses, lavender, tulips in their rows. */
const rose = (bloom: string): Values => ({ kind: 'flower', head: 'rose', flowers: 5, flowerTall: 0.55, headSize: 0.075, clump: 0.8, open: 0.7, foot: 'broad', bloom })
const BORDERS: readonly Values[] = [
  rose('#c23b4a'),
  rose('#f4b8cc'),
  rose('#ffffff'),
  { kind: 'bush', form: 'spikes', bushTall: 0.45, bushWide: 1.2, blooms: 'small', bloomMany: 0.5, bloomSize: 0.045, bloom: '#7d5cc0', leaf: '#7f9470', leaf2: '#9fb08a' },
  { kind: 'flower', head: 'tulip', flowers: 6, flowerTall: 0.4, headSize: 0.055, clump: 0.8, open: 0.4, foot: 'blades', bloom: '#f2c53a' },
]
const poorPlant =
  (what: string): Change =>
  (v, d) => {
    if (what === 'plant') return v.kind === 'grass' ? {} : d.of('crop').pick(CROPS)
    // (nobody clips; what bears fruit is worth its water)
    if (v.kind === 'bush') return has(v, 'form', 'ball', 'cone', 'block', 'pom') ? { form: 'mound', bushWide: 1.2, bushWild: 0.6, ...(d.of('fruit').yes() ? { blooms: 'berries', bloomMany: 0.8, bloomSize: 0.04, bloom: '#c8322b' } : {}) } : { bushWild: Math.max(n(v, 'bushWild'), 0.6) } // prettier-ignore
    if (v.kind === 'flower') return { clump: Math.max(n(v, 'clump'), 1.2) }
    return {}
  }
const richPlant =
  (what: string): Change =>
  (v, d) => {
    if (what === 'plant') return d.of('bed').pick(BORDERS)
    if (v.kind === 'bush') {
      // what flowers is kept round and full of flowers, the rest is clipped
      if (has(v, 'form', 'spikes')) return { bloomMany: 1 }
      if (has(v, 'blooms', 'roses', 'balls')) return { form: 'mound', bushWild: 0, bloomMany: 1 }
      return {
        form: has(v, 'form', 'cone', 'block', 'pom') ? v.form : d.of('form').pick(['ball', 'cone', 'ball', 'pom']),
        blooms: 'none',
        bushTall: Math.min(1.5, n(v, 'bushTall')),
        bushWide: 0.9,
        bushLeafSize: 0.09,
        bushFringe: 1,
      }
    }
    if (v.kind === 'flower') return { clump: Math.min(n(v, 'clump'), 0.8), flowers: Math.max(4, n(v, 'flowers')) }
    // (a lawn, not a meadow)
    if (v.kind === 'grass' && what === 'low') return { grassTall: Math.min(n(v, 'grassTall'), 0.16), ears: 'none' }
    return {}
  }

// ───────────────────────────── furniture, and a room ─────────────────────────────

const poorPiece: Change = (v, d) => ({
  kind: ({ urn: 'crates', plant: 'basket' } as Record<string, string>)[v.kind as string] ?? v.kind,
  wide: n(v, 'wide') * 0.5,
  legs: 'square',
  back: d.of('back').pick(['slats', 'ladder']),
  seat: d.of('seat').pick(['wood', 'woven']),
  top: 'planks',
  edge: 'square',
  crest: 'flat',
  extra: false,
  dressed: false,
  cosy: false,
  finish: 'wood',
})
const richPiece: Change = (v) => ({
  kind: ({ crates: 'urn', basket: 'plant', trunk: 'urn' } as Record<string, string>)[v.kind as string] ?? v.kind,
  wide: 0.5 + n(v, 'wide') * 0.5,
  tall: Math.max(0.6, n(v, 'tall')),
  crest: 'arch',
  extra: true,
  dressed: true,
  cosy: true,
  finish: 'paint',
  metal: 'brass',
})
/** A plainer cousin of a look, and a finer one: a carved sofa is nobody's who counts pennies. */
const PLAINER: Record<string, string> = { royal: 'cottage', classic: 'rustic', deco: 'cottage', modern: 'rustic', sixties: 'rustic', industrial: 'rustic', scandi: 'rustic' }
const FINER: Record<string, string> = { rustic: 'royal', classic: 'royal', cottage: 'royal', scandi: 'royal', sixties: 'deco', industrial: 'deco', modern: 'deco' }
const poorRoom: Change = (v, d) => ({
  look: PLAINER[v.look as string] ?? v.look,
  wide: n(v, 'wide') * 0.25,
  deep: n(v, 'deep') * 0.3,
  tall: 2.3,
  full: 0,
  lived: d.of('lived').in(0.3, 0.45),
  windows: Math.min(n(v, 'windows'), 1),
  panes: 'cross',
  curtains: true,
  wall: 'plain',
  floor: has(v, 'room', 'bathroom', 'laundry', 'kitchen', 'farm') ? 'stone' : 'wide',
  shape: d.of('shape').pick(['plain', 'plain', 'attic']),
  finish: 'wood',
  lamp: false,
})
const richRoom: Change = (v, d) => ({
  look: FINER[v.look as string] ?? v.look,
  wide: Math.max(0.6, n(v, 'wide')),
  deep: Math.max(0.5, n(v, 'deep')),
  tall: 3.1,
  full: 1,
  lived: 0.45,
  windows: Math.max(3, n(v, 'windows')),
  panes: d.of('panes').pick(['tall', 'grid']),
  curtains: true,
  wall: has(v, 'room', 'bathroom', 'laundry') ? 'tiles' : d.of('wall').pick(['panels', 'panels', 'stripes']),
  floor: has(v, 'room', 'bathroom', 'laundry', 'kitchen', 'farm') ? 'checker' : 'herringbone',
  shape: v.shape === 'plain' ? d.of('shape').pick(['plain', 'bay']) : has(v, 'shape', 'attic', 'beams') ? 'plain' : v.shape,
  lamp: true,
})

// ───────────────────────────── the place itself ─────────────────────────────

/** (a paved square is everyone's: no cabbages there; but the rich plant roses in it) */
const poorPlace: Change = (v, d) => ({ beds: v.beds || (!v.square && d.of('beds').yes(0.85)), flowers: n(v, 'flowers') * (v.square ? 1 : 0.8) })
const richPlace: Change = (v, d) => ({
  beds: v.beds || d.of('beds').yes(0.8),
  flowers: Math.max(0.7, n(v, 'flowers')),
  fence: true,
  square: v.square || d.of('square').yes(0.7),
  // (of what a place draws, much is not for them: it draws more often)
  yard: n(v, 'yard') ? Math.min(7, n(v, 'yard') + 3) : 0,
  seats: Math.max(2, n(v, 'seats')),
})

// ───────────────────────────── all of it ─────────────────────────────

type Makes = Pick<Engine<unknown>, 'rows' | 'settle'>
const ENGINES: Record<string, Makes> = { buildings, yard, lines, nature, furniture, room }
const CHANGES: Record<string, (what: string) => [poor: Change, rich: Change]> = {
  buildings: () => [poorHouse, richHouse],
  yard: () => [poorThing, richThing],
  lines: () => [poorFence, richFence],
  nature: (what) => [poorPlant(what), richPlant(what)],
  furniture: () => [poorPiece, richPiece],
  room: () => [poorRoom, richRoom],
  place: () => [poorPlace, richPlace],
}
/** Of what stands about, one in so many is as anybody has it: a rich house has its old bench, a poor one its good chair. */
const ODD = 1 / 7
/** Kinds of building with a look all their own, and lines that are no fence: left alone. */
const ALONE = new Set([...TALE, 'stones', 'paved', 'gravel', 'walk', 'steps', 'bridge', 'arch'])

/** The settings of one thing of a place (`engine`: whose, `what`: the place's own word for it) as these means have them.
 *  At `usual` they are what they were: an old number is the old place. */
export function wealthy(engine: string, what: string, values: Values, means: string, seed: number): Values {
  const both = CHANGES[engine]?.(what)
  const change = both && { poor: both[0], rich: both[1] }[means]
  if (!change) return values
  const d = dice(seed).of('means')
  if (['yard', 'seat', 'thing'].includes(what) && d.of('odd').yes(ODD)) return values
  if (engine === 'lines' && ALONE.has(values.kind as string)) return values
  const v = { ...values, ...change(values, d) }
  const e = ENGINES[engine]
  // (as a hand would: each within its row, and what does not go together put right)
  return e ? fitAll(e.rows as readonly Row[], e.settle ? e.settle(fitAll(e.rows as readonly Row[], v)) : v) : v
}
