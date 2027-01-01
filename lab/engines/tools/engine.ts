import { merge, type V3 } from '../../../src/lib/sculpt'
import { dice } from '../base/dice'
import type { Matter } from '../../../src/lib/sculpt/matter'
import type { Engine, Recipe } from '../base/engine'
import type { Values } from '../base/rows'
import type { Thing } from '../base/thing'
import { EVERYDAY } from './everyday'
import { CARE } from './care'
import { FARM } from './farm'
import { FOOD } from './food'
import { FUNNY } from './funny'
import { HEAVY } from './heavy'
import { HOME } from './home'
import { HOME_PACK } from './home-pack'
import { TOGETHER } from './together'
import { HEFT } from './heft'
import { ink, mixC, UP, type Grip, type Held, type Told, type Tool } from './kit'
import { PARTY } from './party'
import { MORE } from './more'
import { PLAY } from './play'
import { SCREEN } from './screen'
import { SMOKE } from './smoke'
import { SPORT } from './sport'
import { TOILET } from './toilet'

export type { Grip, Held } from './kit'

// What a hand holds: farm tools, a kitchen's, things to carry and things of leisure. Each knows where it is held, and
// each has two looks.

const TOOLS: Record<string, Tool> = {
  ...FARM,
  ...HOME,
  ...PLAY,
  ...HEAVY,
  ...SCREEN,
  ...SMOKE,
  ...SPORT,
  ...FOOD,
  ...EVERYDAY,
  ...CARE,
  ...FUNNY,
  ...HOME_PACK,
  ...TOILET,
  ...TOGETHER,
  ...PARTY,
  ...MORE,
}
/** What most of a tool is made of, but for its iron (its second look, where that is of something else). A hand draws a
 *  tool a part at a time, so its string, its straw and its handle stay one part. */
const IS: Record<string, [Matter, Matter?]> = {
  broom: ['thatch', 'paint'],
  can: ['iron'],
  bucket: ['wood', 'iron'],
  basket: ['thatch', 'wood'],
  crate: ['wood', 'paper'],
  sack: ['cloth'],
  barrow: ['wood', 'iron'],
  seedbag: ['cloth', 'food'],
  // (rubber: it has no matter of its own)
  hose: ['none'],
  balloon: ['none'],
  net: ['rope'],
  reins: ['cloth', 'rope'],
  wheel: ['paint'],
  pan: ['wood', 'iron'],
  cup: ['glaze'],
  lantern: ['iron'],
  umbrella: ['cloth'],
  teapot: ['clay', 'glaze'],
  plate: ['glaze'],
  dough: ['food'],
  bread: ['food'],
  apple: ['food'],
  teaspoon: ['food'],
  bag: ['paper', 'cloth'],
  jug: ['clay'],
  rag: ['cloth'],
  book: ['paper'],
  pencil: ['paint'],
  flowers: ['leaf'],
  ball: ['cloth'],
  phone: ['glaze'],
  camera: ['paint'],
  kite: ['cloth'],
  letter: ['paper'],
  stone: ['stone'],
  bench: ['wood', 'paint'],
  remote: ['glaze'],
  gamepad: ['glaze'],
  bowl: ['glaze'],
  tissue: ['paper'],
  cigarette: ['paper'],
  rolled: ['paper'],
  cigar: ['leaf'],
  smokepipe: ['wood'],
  vape: ['paint'],
  hosepipe: ['wood', 'iron'],
  lighter: ['paint', 'wood'],
  papers: ['paper'],
  dumbbell: ['iron', 'paint'],
  'skipping-rope': ['rope'],
  icecream: ['food'],
  sandwich: ['food'],
  'salt-fall': ['none'],
  noodles: ['glaze'],
  chopsticks: ['wood', 'paint'],
  pizza: ['food'],
  board: ['wood'],
  knife: ['wood', 'paint'],
  salt: ['glaze'],
  bottle: ['glaze'],
  keys: ['iron'],
  spectacles: ['paint'],
  watch: ['cloth'],
  soap: ['glaze'],
  suds: ['none'],
  towel: ['cloth'],
  toothbrush: ['paint', 'wood'],
  comb: ['paint', 'wood'],
  razor: ['paint', 'iron'],
  foam: ['none'],
  lipstick: ['glaze'],
  handmirror: ['glaze'],
  perfume: ['glaze'],
  beer: ['glaze'],
  beerbottle: ['glaze'],
  wineglass: ['glaze'],
  pailhat: ['iron', 'wood'],
  juice: ['glaze'],
  partyhorn: ['paper'],
  confetti: ['paper'],
  confettifly: ['paper'],
  cakeplate: ['glaze'],
  cakefork: ['food'],
  shaker: ['paint'],
  mic: ['paint'],
  darbuka: ['clay'],
  flute: ['glaze', 'wood'],
  newspaper: ['paper'],
  leaf: ['paper'],
  crossword: ['paper'],
  needle: ['wood', 'paint'],
  knitting: ['cloth'],
  boothdoor: ['wood', 'paint'],
  emptyroll: ['paper'],
  chesspiece: ['wood'],
  chessboard: ['wood'],
  shirt: ['cloth'],
  bedsheet: ['cloth'],
  folded: ['cloth'],
  iron: ['paint', 'iron'],
  coat: ['cloth'],
  shoe: ['paint'],
  hairtowel: ['cloth'],
  turban: ['cloth'],
  bigphone: ['glaze'],
  pebble: ['stone'],
  thermometer: ['glaze'],
  feverstick: ['glaze'],
  spoonful: ['food'],
  syrup: ['glaze'],
  scissors: ['paint'],
  cutout: ['paper'],
  sewneedle: ['cloth'],
  sewn: ['cloth'],
}
const WOODS = ['#b08455', '#8a6440', '#c9a06a', '#6b4a30', '#a47c52']
const INKS = ['#c8473f', '#2f6f8f', '#3f7a52', '#e0a63a', '#5b4a72', '#d9734e', '#47678c', '#8c3548', '#2f7f7b', '#e8dcc4']
const SLIDE = { kind: 'range', as: '%' } as const
const LONG = ['hoe', 'spade', 'rake', 'fork', 'broom', 'axe', 'hammer', 'saw', 'spoon', 'paint', 'rod', 'net', 'pin', 'teaspoon', 'balloon', 'kite', 'cane']
const engine: Engine<Held> = {
  id: 'tools',
  title: 'כלים ביד',
  v: 1,
  rows: [
    { kind: 'choice', key: 'what', label: 'מה', group: 'כלי', options: Object.entries(TOOLS).map(([k, v]) => [k, v[0]]), usual: 'can' },
    { ...SLIDE, key: 'long', label: 'אורך', group: 'כלי', min: 0.82, max: 1.18, usual: 1, when: (v) => LONG.includes(String(v.what)) },
    { ...SLIDE, key: 'big', label: 'גודל', group: 'כלי', min: 0.82, max: 1.22, usual: 1 },
    { kind: 'choice', key: 'look', label: 'סוג', group: 'כלי', options: [['a', 'ראשון'], ['b', 'שני']], usual: 'a' }, // prettier-ignore
    { kind: 'colour', key: 'main', label: 'צבע', group: 'צבעים', from: INKS, usual: INKS[1] },
    { kind: 'colour', key: 'wood', label: 'עץ', group: 'צבעים', from: WOODS, usual: WOODS[0] },
    { ...SLIDE, key: 'worn', label: 'משומש', group: 'צבעים', min: 0, max: 1, usual: 0.3 },
  ],
  styles: Object.entries(TOOLS).map(([k, v]) => ({
    id: k,
    label: v[0],
    set: { what: k, look: { any: ['a', 'b'] }, worn: { from: 0, to: 0.8 }, main: { any: INKS }, wood: { any: WOODS }, long: { from: 0.88, to: 1.12 }, big: { from: 0.86, to: 1.18 } },
  })),
  most: 3000,
  make: (v: Values, seed: number) => {
    const d = dice(seed).of('tool')
    const worn = v.worn as number
    const fade = (c: V3, k: number) => mixC(c, [0.32, 0.29, 0.25], worn * k)
    const o: Told = { long: v.long as number, big: v.big as number, wood: fade(ink(v.wood as string), 0.4), main: fade(ink(v.main as string), 0.3), worn, style: v.look === 'b' ? 1 : 0 }
    const m = TOOLS[v.what as string][2](o, d)
    const [a, b2] = IS[v.what as string] ?? ['wood']
    const parts: Thing['parts'] = { wood: { shape: merge(...m.parts), material: { roughness: 0.72 }, is: (o.style && b2) || a } }
    if (m.metal?.length) {
      const s = merge(...m.metal)
      // (rust where it was used)
      if (worn > 0.15) s.blend(ink('#7a4528'), (x, y, z) => (worn - 0.15) * 0.7 * Math.max(0, Math.sin(x * 61 + y * 37 + 2) * Math.sin(y * 83 + z * 47 + 1)))
      parts.metal = { shape: s, material: { roughness: 0.42, metalness: 0.35 }, is: 'iron' }
    }
    if (m.fire) parts.fire = { is: a, shape: merge(...m.fire), material: { roughness: 0.75, glow: 1.6 }, castShadow: false, receiveShadow: false }
    let [w, h, b, low] = [0, 0, 0, 9]
    for (const p of Object.values(parts))
      for (let k = 0; k < p.shape.p.length; k += 3) {
        w = Math.max(w, Math.abs(p.shape.p[k]))
        h = Math.max(h, p.shape.p[k + 1])
        low = Math.min(low, p.shape.p[k + 1])
        b = Math.max(b, Math.abs(p.shape.p[k + 2]))
      }
    const up = <T extends Grip | undefined>(g: T): T => (g ? { ...g, at: [g.at[0], g.at[1] - low, g.at[2]] } : g) as T
    if (low) for (const p of Object.values(parts)) p.shape.place([0, -low, 0])
    return {
      parts,
      size: [w, b, h - low],
      kg: HEFT[v.what as string][0] * o.big ** 2,
      thick: m.thick ?? (HEFT[v.what as string][1] ? HEFT[v.what as string][1] / 1000 : undefined),
      grip: up(m.grip ?? UP),
      second: up(m.second),
      hangs: m.hangs,
      both: m.both,
      full: m.full,
      ends: m.ends,
      rolls: m.rolls && [m.rolls[0], m.rolls[1] - low, m.rolls[2]],
      spins: m.spins,
      mouth: m.mouth && { ...m.mouth, at: [m.mouth.at[0], m.mouth.at[1] - low, m.mouth.at[2]] },
      burns: m.burns && [m.burns[0], m.burns[1] - low, m.burns[2]],
      flame: m.flame && [m.flame[0], m.flame[1] - low, m.flame[2]],
      hose: m.hose && { ...m.hose, at: [m.hose.at[0], m.hose.at[1] - low, m.hose.at[2]] },
      solid: m.solid && { at: [m.solid.at[0], m.solid.at[1] - low, m.solid.at[2]], half: m.solid.half },
    }
  },
}
export default engine
/** The recipe of one tool by its name, in a look of its own. */
export const recipeOf = (what: string, seed = 1, values: Values = {}): Recipe => {
  const from = dice(seed).of('look')
  return { v: engine.v, engine: engine.id, seed, values: { what, long: 1, big: 1, look: from.yes() ? 'a' : 'b', main: from.pick(INKS), wood: from.pick(WOODS), worn: from.in(0, 0.6), ...values } }
}
/** One tool by its name, for a hand. */
export const toolOf = (what: string, seed = 1, values: Values = {}): Held => engine.make(recipeOf(what, seed, values).values, seed)
export const TOOL_NAMES = Object.keys(TOOLS)
