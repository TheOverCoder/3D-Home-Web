import type { V3 } from '../../../src/lib/sculpt'
import type { Dice } from '../base/dice'
import { hex, lit, mixed, type Finish } from './bench'

// The looks: what makes a set a set. Each says what its joiner would choose (the legs, the backs, the doors) and the
// colours that go together; `design` draws one whole set out of it, and every kind of piece is made from that.

export type Legs = 'square' | 'round' | 'turned' | 'tapered' | 'splayed' | 'hairpin' | 'sled' | 'cabriole' | 'pedestal' | 'trestle' | 'panel' | 'bun' | 'plinth'
export type Back = 'slats' | 'spindles' | 'ladder' | 'panel' | 'cane' | 'cross' | 'vase' | 'hoop' | 'soft' | 'buttoned' | 'shell'
export type Arms = 'square' | 'round' | 'scroll' | 'wood' | 'wing'
export type Seat = 'wood' | 'woven' | 'cushion'
export type Top = 'planks' | 'plain' | 'soft' | 'round' | 'oval' | 'live'
export type Edge = 'square' | 'bevel' | 'round' | 'ogee'
export type Door = 'flat' | 'framed' | 'planks' | 'louvre' | 'glass' | 'lattice' | 'cane' | 'fluted'
export type Handle = 'knob' | 'bar' | 'cup' | 'ring' | 'groove'
export type Crest = 'flat' | 'arch' | 'swoop' | 'scallop' | 'crown' | 'step' | 'round'
export type Cloth = 'plain' | 'stripes' | 'checks' | 'dots'
export type Shade = 'cone' | 'drum' | 'dome' | 'globe' | 'cage' | 'paper' | 'bell' | 'basket'

/** Colours that go together: the main cloth, the second, a strong one for small things, paint, the room's walls. */
export type Plan = { cloth: string; second: string; accent: string; paint: string; wall: string }
export type LookId = 'rustic' | 'scandi' | 'sixties' | 'classic' | 'industrial' | 'mediterranean' | 'japanese' | 'cottage' | 'modern' | 'royal' | 'play' | 'bamboo' | 'deco'
export type Look = {
  id: LookId
  /** Hebrew */
  label: string
  woods: string[]
  /** how often the set is painted, and how worn the paint is */
  painted: number
  worn: number
  metals: ('iron' | 'brass' | 'steel' | 'copper' | 'gold')[]
  stone?: string[]
  plans: Plan[]
  legs: Legs[]
  back: Back[]
  arms: Arms[]
  seat: Seat[]
  top: Top[]
  edge: Edge[]
  door: Door[]
  handle: Handle[]
  crest: Crest[]
  cloth: Cloth[]
  shade: Shade[]
  /** how thick its members are (1: usual), how round its corners (0 to 1), how far its cupboards' tops stand out */
  thick: number
  soft: number
  cornice: number
  /** lower and longer (−1) or higher (1) than usual */
  high: number
  leather?: number
}
const plan = (cloth: string, second: string, accent: string, paint: string, wall: string): Plan => ({ cloth, second, accent, paint, wall })

export const LOOKS: Look[] = [
  {
    id: 'rustic',
    label: 'כפרי',
    woods: ['#9a6a3e', '#7d5230', '#b28350', '#6b4528'],
    painted: 0.2,
    worn: 0.55,
    metals: ['iron'],
    plans: [
      plan('#d9c7a0', '#a8493a', '#c98a3a', '#5f8078', '#ead9b8'),
      plan('#a8493a', '#e6d6b4', '#4f7a86', '#7d3b30', '#e7d3a8'),
      plan('#5d7f8c', '#e8dcc0', '#c9683a', '#4f6f7a', '#efe2c6'),
      plan('#6f7f4a', '#e9dcb8', '#b8502f', '#6a7a4c', '#e9dcba'),
      plan('#c98a3a', '#f0e3c4', '#7d3b30', '#8a4a34', '#d8c49a'),
    ],
    legs: ['square', 'square', 'turned', 'trestle'],
    back: ['ladder', 'ladder', 'slats', 'cross'],
    arms: ['wood', 'round'],
    seat: ['woven', 'wood', 'woven'],
    top: ['planks', 'planks', 'live'],
    edge: ['square', 'bevel'],
    door: ['planks', 'planks', 'framed'],
    handle: ['ring', 'knob'],
    crest: ['flat', 'arch'],
    cloth: ['checks', 'plain', 'stripes'],
    shade: ['cone', 'cage', 'bell'],
    thick: 1.28,
    soft: 0.15,
    cornice: 0.7,
    high: 0,
  },
  {
    id: 'scandi',
    label: 'סקנדינבי',
    woods: ['#dcb98a', '#cfa673', '#e3c79c', '#c29562'],
    painted: 0.45,
    worn: 0,
    metals: ['brass', 'steel'],
    plans: [
      plan('#8fa3a3', '#f0e9da', '#dca23c', '#f1ece0', '#eef0ea'),
      plan('#d9a441', '#eee6d4', '#4f7078', '#f3efe6', '#e2e8e4'),
      plan('#9db08c', '#f1ead8', '#d9825a', '#dfe6da', '#f0ece0'),
      plan('#c97f63', '#f2e7d6', '#5c7c7a', '#f4eee2', '#f1e6da'),
      plan('#5f7f96', '#eef0ee', '#e0b04c', '#cfdce0', '#eceff0'),
      plan('#d8cdb8', '#8a9a8a', '#c9683f', '#f2ede2', '#dbe3dd'),
    ],
    legs: ['splayed', 'splayed', 'tapered', 'round'],
    back: ['spindles', 'spindles', 'panel', 'slats'],
    arms: ['square', 'wood', 'round'],
    seat: ['wood', 'cushion', 'woven'],
    top: ['soft', 'round', 'plain'],
    edge: ['bevel', 'round'],
    door: ['flat', 'flat', 'cane'],
    handle: ['knob', 'groove', 'bar'],
    crest: ['flat', 'swoop', 'round'],
    cloth: ['plain', 'plain', 'stripes', 'dots'],
    shade: ['cone', 'dome', 'paper', 'globe'],
    thick: 0.8,
    soft: 0.7,
    cornice: 0,
    high: 0,
  },
  {
    id: 'sixties',
    label: 'שנות השישים',
    woods: ['#8a5530', '#9c6334', '#74452a', '#a87040'],
    painted: 0,
    worn: 0,
    metals: ['brass'],
    plans: [
      plan('#2f7f80', '#efe0bf', '#e08a2c', '#e9dcc0', '#e8dfc8'),
      plan('#d98a24', '#f1e4c6', '#2f6f74', '#efe4cc', '#d6ddc8'),
      plan('#c4552d', '#efdcb8', '#e0b03a', '#e9d8b8', '#eee2c8'),
      plan('#76873c', '#efe3c2', '#d2642c', '#e6dcc0', '#efe6cf'),
      plan('#7a4b34', '#ecd9b4', '#e2a23a', '#ead9b8', '#c9d6cc'),
    ],
    legs: ['tapered', 'splayed', 'splayed'],
    back: ['panel', 'slats', 'soft'],
    arms: ['square', 'wood'],
    seat: ['cushion', 'cushion', 'wood'],
    top: ['soft', 'plain', 'oval'],
    edge: ['bevel', 'round'],
    door: ['flat', 'flat', 'louvre', 'cane'],
    handle: ['groove', 'bar', 'knob'],
    crest: ['swoop', 'flat', 'round'],
    cloth: ['plain', 'plain', 'stripes'],
    shade: ['drum', 'dome', 'globe'],
    thick: 0.88,
    soft: 0.5,
    cornice: 0,
    high: -0.35,
    leather: 0.25,
  },
  {
    id: 'classic',
    label: 'קלאסי מגולף',
    woods: ['#6e3a24', '#5a2f20', '#7f4a2c', '#8a4a30'],
    painted: 0,
    worn: 0,
    metals: ['brass'],
    stone: ['#e6ddd0', '#5f7266'],
    plans: [
      plan('#7d2b30', '#e3c98f', '#c9a24a', '#e8dcc4', '#e6d7b6'),
      plan('#2f5a48', '#e6d3a0', '#a8402f', '#e6dcc6', '#dcd8bc'),
      plan('#2f4468', '#e3cf9c', '#b8863a', '#e9dfca', '#d8dcd8'),
      plan('#b08a4a', '#7a2f2c', '#3f5f55', '#e9dcc0', '#ead9b4'),
      plan('#8a6a7a', '#eadfc8', '#c49a4a', '#e9dfd0', '#e9dcd2'),
    ],
    legs: ['cabriole', 'turned', 'turned'],
    back: ['vase', 'buttoned', 'soft', 'vase'],
    arms: ['scroll', 'wing', 'round'],
    seat: ['cushion'],
    top: ['plain', 'oval', 'soft'],
    edge: ['ogee', 'ogee', 'round'],
    door: ['framed', 'framed', 'glass'],
    handle: ['ring', 'knob', 'cup'],
    crest: ['swoop', 'scallop', 'arch'],
    cloth: ['stripes', 'plain', 'plain'],
    shade: ['bell', 'drum'],
    thick: 1,
    soft: 0.35,
    cornice: 1,
    high: 0.2,
    leather: 0.15,
  },
  {
    id: 'industrial',
    label: 'תעשייתי',
    woods: ['#8a6642', '#a07a50', '#6e5238', '#94714a'],
    painted: 0,
    worn: 0.3,
    metals: ['iron', 'iron', 'copper'],
    stone: ['#a9a69e'],
    plans: [
      plan('#8a5a34', '#d9cdb8', '#c9702c', '#4a5458', '#b5583c'),
      plan('#5a5f60', '#d6c8ac', '#d99a2c', '#54605c', '#c9c2b4'),
      plan('#6b4530', '#c9b48c', '#3f7078', '#3f4c54', '#b98468'),
      plan('#46606a', '#d9cbb0', '#b8602c', '#7a3f30', '#d2ccbe'),
    ],
    legs: ['hairpin', 'sled', 'square', 'trestle'],
    back: ['slats', 'panel', 'cross'],
    arms: ['square', 'round'],
    seat: ['wood', 'wood', 'cushion'],
    top: ['planks', 'live', 'planks'],
    edge: ['square'],
    door: ['flat', 'planks', 'framed'],
    handle: ['bar', 'cup', 'ring'],
    crest: ['flat'],
    cloth: ['plain'],
    shade: ['cage', 'dome', 'cone'],
    thick: 0.72,
    soft: 0.1,
    cornice: 0,
    high: 0,
    leather: 0.75,
  },
  {
    id: 'mediterranean',
    label: 'ים תיכוני',
    woods: ['#b98a56', '#a5733f', '#cba06a'],
    painted: 0.65,
    worn: 0.4,
    metals: ['iron', 'brass'],
    stone: ['#efe6d4', '#d9b48c'],
    plans: [
      plan('#3f7fa8', '#f4eee0', '#e0a63a', '#4a8cb0', '#f6f0e2'),
      plan('#f0e8d6', '#3a74a0', '#d9683a', '#f2ede0', '#f4e6cc'),
      plan('#d98a4a', '#f3e9d2', '#3f7f96', '#7fa8b0', '#f7ecd8'),
      plan('#7f9a58', '#f4ecd6', '#e2b03c', '#8fae9a', '#f5efdf'),
      plan('#4f9a9a', '#f6eedc', '#d8603e', '#5fa3a0', '#f6e8d0'),
    ],
    legs: ['turned', 'square', 'turned'],
    back: ['ladder', 'slats', 'cross'],
    arms: ['wood', 'round'],
    seat: ['woven', 'woven', 'cushion'],
    top: ['planks', 'round', 'plain'],
    edge: ['round', 'square'],
    door: ['louvre', 'louvre', 'framed'],
    handle: ['knob', 'ring'],
    crest: ['arch', 'scallop'],
    cloth: ['stripes', 'stripes', 'plain'],
    shade: ['basket', 'dome', 'bell'],
    thick: 1.08,
    soft: 0.4,
    cornice: 0.5,
    high: 0,
  },
  {
    id: 'japanese',
    label: 'יפני נמוך',
    woods: ['#c79a66', '#4e3427', '#b5844e', '#5f4030'],
    painted: 0,
    worn: 0,
    metals: ['iron'],
    stone: ['#6f716c'],
    plans: [
      plan('#34496a', '#e6dcc4', '#c2503a', '#e9e0cc', '#efe7d4'),
      plan('#71804f', '#ece2c8', '#c98a3a', '#ebe2cc', '#e6e0c8'),
      plan('#d9ccac', '#3f4f5f', '#b84a34', '#e9dfca', '#ece4d2'),
      plan('#8a5a4a', '#e9ddc2', '#53705c', '#eae0cc', '#e4d9c0'),
    ],
    legs: ['panel', 'sled', 'square'],
    back: ['slats', 'slats', 'panel'],
    arms: ['wood', 'square'],
    seat: ['cushion', 'woven'],
    top: ['plain', 'live', 'plain'],
    edge: ['square', 'bevel'],
    door: ['lattice', 'lattice', 'flat'],
    handle: ['groove', 'ring'],
    crest: ['flat'],
    cloth: ['plain', 'plain', 'stripes'],
    shade: ['paper', 'paper', 'globe'],
    thick: 0.92,
    soft: 0.05,
    cornice: 0,
    high: -1,
  },
  {
    id: 'cottage',
    label: 'בקתה צבועה',
    woods: ['#c99f68', '#b58850', '#d9b680'],
    painted: 1,
    worn: 0.35,
    metals: ['brass', 'iron'],
    plans: [
      plan('#d98f94', '#f6efe0', '#7fa694', '#a9c7b4', '#f7eedd'),
      plan('#86a9bd', '#f7f0e0', '#e0a0a0', '#f3ead8', '#dfe9e4'),
      plan('#a4b878', '#f6eed8', '#e08f6a', '#f0d9a0', '#f4ecd4'),
      plan('#e0b25a', '#f7efdc', '#6f94a8', '#8fb0bd', '#f8efd8'),
      plan('#b792b4', '#f5ecdf', '#8fae88', '#e9d3d4', '#f0e8ea'),
      plan('#d9705a', '#f8efdc', '#6f9f9a', '#d9e2c4', '#f8ecd6'),
    ],
    legs: ['turned', 'turned', 'cabriole', 'bun'],
    back: ['spindles', 'cross', 'hoop', 'ladder'],
    arms: ['round', 'scroll'],
    seat: ['wood', 'cushion', 'woven'],
    top: ['plain', 'soft', 'round'],
    edge: ['round', 'ogee'],
    door: ['planks', 'framed', 'glass'],
    handle: ['knob', 'cup'],
    crest: ['scallop', 'arch', 'swoop'],
    cloth: ['checks', 'dots', 'stripes'],
    shade: ['bell', 'cone', 'drum'],
    thick: 1,
    soft: 0.5,
    cornice: 0.6,
    high: 0.1,
  },
  {
    id: 'modern',
    label: 'מודרני רך',
    woods: ['#d2ab7c', '#b98d5e', '#8d6444', '#e0c39a'],
    painted: 0.4,
    worn: 0,
    metals: ['brass', 'steel', 'iron'],
    stone: ['#eee8de', '#d8c4ae', '#7f8a80'],
    plans: [
      plan('#ece2d0', '#c97b56', '#7f8f6c', '#efe8dc', '#f0e8dc'),
      plan('#c9785a', '#f0e4d2', '#40605c', '#e9d9c6', '#eedfce'),
      plan('#8f9f84', '#f0e8d8', '#cf8a5a', '#dfe0d0', '#e6e6d8'),
      plan('#b8a795', '#f1eadf', '#b85a40', '#d9cdbd', '#e4dace'),
      plan('#e3b9a4', '#f3e9dc', '#8a5a4a', '#f0dccd', '#f4e4d8'),
      plan('#6f8794', '#ece6da', '#d9a05a', '#d8dcd8', '#e3e6e4'),
    ],
    legs: ['pedestal', 'plinth', 'panel', 'round'],
    back: ['soft', 'panel', 'soft'],
    arms: ['round', 'square', 'round'],
    seat: ['cushion'],
    top: ['oval', 'soft', 'round'],
    edge: ['round'],
    door: ['flat', 'fluted'],
    handle: ['groove', 'groove', 'bar'],
    crest: ['round', 'flat'],
    cloth: ['plain'],
    shade: ['globe', 'dome', 'paper', 'drum'],
    thick: 1.15,
    soft: 1,
    cornice: 0,
    high: -0.4,
  },
  {
    id: 'royal',
    label: 'מלכותי',
    woods: ['#7a4428', '#8f5a34'],
    painted: 0.8,
    worn: 0,
    metals: ['gold'],
    stone: ['#f0e8dc', '#4f6a5c'],
    plans: [
      plan('#34509a', '#e9cf86', '#b8323a', '#f4ecdc', '#dfe3ea'),
      plan('#9c2436', '#ecd188', '#2f5a86', '#f5ecd9', '#efdfc4'),
      plan('#1f7058', '#efd48c', '#a83246', '#f3ecda', '#e0e6d4'),
      plan('#6a3f86', '#ecd392', '#c9a23a', '#f4ebe0', '#e9e0ea'),
      plan('#d9a0a4', '#f0dca4', '#5f8a96', '#f7efe2', '#f3e4dc'),
    ],
    legs: ['cabriole', 'cabriole', 'turned'],
    back: ['buttoned', 'buttoned', 'soft'],
    arms: ['scroll', 'wing', 'scroll'],
    seat: ['cushion'],
    top: ['plain', 'oval', 'soft'],
    edge: ['ogee'],
    door: ['framed', 'glass', 'framed'],
    handle: ['ring', 'knob'],
    crest: ['crown', 'scallop', 'crown'],
    cloth: ['plain', 'plain', 'stripes'],
    shade: ['bell', 'bell', 'drum'],
    thick: 1,
    soft: 0.4,
    cornice: 1,
    high: 0.7,
  },
  {
    id: 'play',
    label: 'ילדי צבעוני',
    woods: ['#e2be86', '#d2a566'],
    painted: 0.8,
    worn: 0,
    metals: ['steel'],
    plans: [
      plan('#f0b93c', '#4f9fc0', '#e4604a', '#5fb0c4', '#fbf0d4'),
      plan('#ee7f6a', '#fbefd2', '#4fa79a', '#f4c24c', '#e4f0ea'),
      plan('#6fbf9a', '#fdf2d8', '#f08a4a', '#f2f0e4', '#eaf3e4'),
      plan('#8f8fd0', '#fbeed8', '#f2b84a', '#9fd0c4', '#f0ecf6'),
      plan('#58a8d8', '#fff2d6', '#ef6f5a', '#f6d060', '#e6f1f8'),
    ],
    legs: ['round', 'splayed', 'round'],
    back: ['panel', 'spindles', 'panel'],
    arms: ['round'],
    seat: ['wood', 'cushion'],
    top: ['soft', 'round', 'soft'],
    edge: ['round'],
    door: ['flat', 'flat', 'planks'],
    handle: ['knob'],
    crest: ['round', 'arch', 'scallop'],
    cloth: ['dots', 'stripes', 'plain'],
    shade: ['globe', 'dome', 'cone'],
    thick: 1.35,
    soft: 1,
    cornice: 0,
    high: -0.2,
  },
  {
    id: 'bamboo',
    label: 'במבוק וקש',
    woods: ['#d2a65e', '#c08f48', '#dcb878'],
    painted: 0,
    worn: 0,
    metals: ['brass'],
    plans: [
      plan('#f1e8d2', '#5f8f5c', '#e07a4a', '#efe4c8', '#eef0dc'),
      plan('#4f8f78', '#f3ead2', '#e6a83c', '#efe6cc', '#f3ecd6'),
      plan('#e2875a', '#f5ebd4', '#3f8088', '#f0e4ca', '#f6eacf'),
      plan('#5fa0a8', '#f4ecd8', '#e8a04a', '#efe6d0', '#e9f0e6'),
    ],
    legs: ['round', 'round', 'splayed'],
    back: ['cane', 'shell', 'spindles'],
    arms: ['wood', 'wood'],
    seat: ['woven', 'cushion'],
    top: ['round', 'soft', 'plain'],
    edge: ['round'],
    door: ['cane', 'louvre'],
    handle: ['ring', 'knob'],
    crest: ['round', 'arch'],
    cloth: ['plain', 'stripes', 'plain'],
    shade: ['basket', 'basket', 'paper'],
    thick: 0.95,
    soft: 0.6,
    cornice: 0.2,
    high: 0,
  },
  {
    id: 'deco',
    label: 'אר דקו',
    woods: ['#4a2c22', '#6a3f2a', '#33272a'],
    painted: 0.25,
    worn: 0,
    metals: ['gold', 'brass'],
    stone: ['#efe8dc', '#2f3a38'],
    plans: [
      plan('#1f6a66', '#e8c983', '#d98a5a', '#24383c', '#dfe4d8'),
      plan('#a83f56', '#efd29a', '#2f6a6c', '#f0e6d6', '#f2dfd6'),
      plan('#c8923a', '#2f3a40', '#7a2f3c', '#2b3438', '#eee0c0'),
      plan('#34487a', '#ecd095', '#c9685a', '#ece4d6', '#dfe2e6'),
    ],
    legs: ['plinth', 'tapered', 'pedestal'],
    back: ['shell', 'soft', 'shell'],
    arms: ['round', 'round'],
    seat: ['cushion'],
    top: ['round', 'soft', 'plain'],
    edge: ['round', 'bevel'],
    door: ['fluted', 'fluted', 'flat'],
    handle: ['bar', 'ring'],
    crest: ['step', 'round'],
    cloth: ['plain'],
    shade: ['globe', 'dome', 'drum'],
    thick: 1.05,
    soft: 0.6,
    cornice: 0.4,
    high: -0.1,
  },
]
export const lookOf = (id: unknown) => LOOKS.find((l) => l.id === id) ?? LOOKS[0]

const METALS = { iron: '#4a4846', brass: '#c39a4c', steel: '#b9bdbf', copper: '#b8703f', gold: '#e0b04a' }
const METAL_IS = { iron: 'iron', brass: 'brass', steel: 'iron', copper: 'brass', gold: 'brass' } as const
export type MetalId = keyof typeof METALS

/** One set, whole: what every piece of it is made with. */
export type Design = {
  look: Look
  legs: Legs
  back: Back
  arms: Arms
  seat: Seat
  top: Top
  edge: Edge
  door: Door
  handle: Handle
  crest: Crest
  pattern: Cloth
  shade: Shade
  buttons: boolean
  thick: number
  soft: number
  /** the wood; what the frame, the tops, the doors and the legs are finished in */
  wood: Finish
  frame: Finish
  topped: Finish
  doors: Finish
  leg: Finish
  /** the main cloth, the second, a strong plain one, a pale one for sheets and curtains */
  cloth: Finish
  second: Finish
  accent: Finish
  linen: Finish
  metal: Finish
  dark: Finish
  stone: Finish
  glaze: Finish
  glass: Finish
  straw: Finish
  wall: V3
  plan: Plan
}
export type Asked = {
  look: Look
  /** which of the look's plans of colours */
  plan: number
  wood?: string
  paint?: string | null
  cloth?: string
  second?: string
  metal?: MetalId
  legs?: string
  back?: string
  arms?: string
  seat?: string
  top?: string
  edge?: string
  door?: string
  handle?: string
  pattern?: string
  crest?: string
  shade?: string
  worn?: number
  leather?: boolean
}
const said = <T extends string>(v: string | undefined, own: T[], d: Dice): T => {
  const mine = d.pick(own)
  return v === undefined || v === 'auto' ? mine : (v as T)
}
/** Wood a little greyer and deeper than its swatch: the game's light warms and lifts it. */
const calm = (c: V3): V3 => {
  const g = 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2]
  return [0, 1, 2].map((j) => (c[j] + (g - c[j]) * 0.16) * [0.76, 0.83, 0.8][j]) as V3
}
export function design(a: Asked, d: Dice): Design {
  const l = a.look
  const p = l.plans[((a.plan % l.plans.length) + l.plans.length) % l.plans.length]
  const wood: Finish = { is: 'wood', c: calm(hex(a.wood ?? d.of('wood').pick(l.woods))) }
  const worn = a.worn ?? l.worn * (0.4 + 0.9 * d.of('worn')())
  const painted = a.paint === undefined ? d.of('painted').yes(l.painted) : a.paint !== null
  const paint: Finish = { is: 'paint', c: hex(a.paint ?? p.paint), c2: wood.c, worn }
  const name = a.metal ?? d.of('metal').pick(l.metals)
  const metal: Finish = { is: 'metal', of: METAL_IS[name], c: hex(METALS[name]) }
  const cloth = hex(a.cloth ?? p.cloth)
  const second = hex(a.second ?? p.second)
  const accent = hex(p.accent)
  const leather = a.leather ?? d.of('leather').yes(l.leather ?? 0)
  const hide = hex(d.of('hide').pick(['#8a5230', '#6b3f28', '#a5673a', '#54392c']))
  const piped = d.of('piping').yes(l.id === 'classic' || l.id === 'royal' ? 0.9 : 0.35)
  const iron = l.id === 'industrial'
  const frame = iron ? { is: 'metal' as const, c: hex(METALS.iron) } : painted ? paint : wood
  const f = d.of('two')
  // (a painted set keeps its tops bare, now and then its legs)
  const bareTop = l.id === 'royal' ? 0 : l.id === 'play' ? 0.5 : 0.75
  return {
    look: l,
    legs: said(a.legs, l.legs, d.of('legs')),
    back: said(a.back, l.back, d.of('back')),
    arms: said(a.arms, l.arms, d.of('arms')),
    seat: said(a.seat, l.seat, d.of('seat')),
    top: said(a.top, l.top, d.of('top')),
    edge: said(a.edge, l.edge, d.of('edge')),
    door: said(a.door, l.door, d.of('door')),
    handle: said(a.handle, l.handle, d.of('handle')),
    crest: said(a.crest, l.crest, d.of('crest')),
    pattern: leather ? 'plain' : said(a.pattern, l.cloth, d.of('pattern')),
    shade: said(a.shade, l.shade, d.of('shade')),
    buttons: d.of('buttons').yes(l.id === 'sixties' ? 0.7 : l.id === 'classic' || l.id === 'royal' ? 0.6 : 0.15),
    thick: l.thick * d.of('thick').in(0.92, 1.08),
    soft: l.soft,
    wood,
    frame,
    topped: painted && !f.yes(bareTop) ? paint : wood,
    doors: iron ? (d.of('iron doors').yes(0.5) ? wood : { ...paint, worn: worn * 0.5 }) : frame,
    leg: painted && (l.id === 'scandi' || l.id === 'play') && f.yes(0.6) ? wood : frame,
    cloth: leather ? { is: 'leather', c: hide, c2: lit(hide, 0.8) } : { is: 'cloth', c: cloth, c2: second, pipe: piped ? second : undefined },
    second: { is: 'cloth', c: second, c2: cloth, pipe: piped ? cloth : undefined },
    accent: { is: 'cloth', c: accent, c2: mixed(accent, [1, 0.95, 0.85], 0.75) },
    linen: { is: 'cloth', c: hex('#f3ecde'), c2: mixed(cloth, [1, 1, 1], 0.35) },
    metal,
    dark: { is: 'metal', c: hex('#34302d') },
    stone: { is: 'stone', c: hex(d.of('stone').pick(l.stone ?? ['#e9e2d6', '#cbb9a2'])), c2: hex('#a99f92') },
    glaze: { is: 'glaze', c: hex('#f2ede2'), c2: mixed(accent, [1, 1, 1], 0.1) },
    glass: { is: 'glass', c: hex('#bcd8dc') },
    straw: { is: 'cloth', of: 'thatch', c: hex(d.of('straw').pick(['#d8b26a', '#c99e58', '#e0c080'])), c2: hex('#b08444') },
    wall: hex(p.wall),
    plan: p,
  }
}
