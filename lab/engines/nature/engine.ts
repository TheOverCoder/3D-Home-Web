import type { Engine } from '../base/engine'
import type { Values } from '../base/rows'
import type { Thing } from '../base/thing'
import { bush } from './bush'
import { cactus } from './cactus'
import { log, mushroom, rock, stump } from './ground'
import { fern, flower, grass, reeds, waterLily } from './herbs'
import { KINDS, kindOf, ROWS, STYLES } from './rows'
import { tree } from './tree'
import { settleTree } from './trees.rows'
import { vine } from './vine'

// One thing that grows, or a stone: its kind is a row, and every kind has rows and named looks of its own (rows.ts).

/** The maker of each kind. `fine` (1 whole, down to 0.3): the same thing with less in it, for whoever stands far. */
export const MAKERS: Record<string, (v: Values, seed: number, fine?: number) => Thing> = {
  tree,
  bush,
  flower,
  grass,
  reed: reeds,
  fern,
  cactus,
  mushroom,
  lily: waterLily,
  vine,
  rock,
  log,
  stump,
}
/** One of them, as finely as asked. */
export const grow = (v: Values, seed: number, fine = 1): Thing => (MAKERS[v.kind as string] ?? tree)(v, seed, fine)

function settle(v: Values): Values {
  if (v.kind === 'tree') return settleTree(v)
  const o = { ...v }
  if (o.kind === 'bush') {
    // a clipped one keeps its form, a cushion only flowers
    if (o.form === 'spikes' && !['none', 'small'].includes(o.blooms as string)) o.blooms = 'small'
    if (o.form === 'spikes') o.bloomSize = Math.min(0.06, o.bloomSize as number)
    if (o.blooms === 'berries') o.bloomSize = Math.min(0.05, o.bloomSize as number)
    if (o.form === 'pom') o.bushWide = Math.min(0.9, o.bushWide as number)
  }
  if (o.kind === 'fern' && (o.fernTrunk as number) < 0.25) o.fernTrunk = 0
  // (heads of many parts, in a bunch: fewer of them)
  if (o.kind === 'flower' && ['bells', 'globe', 'thistle'].includes(o.head as string)) o.flowers = Math.min(7, o.flowers as number)
  if (o.kind === 'flower' && ['daisy', 'sunflower'].includes(o.head as string)) o.flowers = Math.min(10, o.flowers as number)
  if (o.kind === 'flower' && (o.petals as number) * (o.flowers as number) > 96) o.flowers = Math.floor(96 / (o.petals as number))
  if (o.kind === 'flower') o.headSize = Math.min(o.headSize as number, (o.flowerTall as number) * 0.4)
  if (o.kind === 'cactus' && o.cactusForm !== 'column' && o.cactusForm !== 'organ')
    o.cactusTall = Math.min(o.cactusTall as number, { barrel: 1.2, pads: 2.6, agave: 1.6, aloe: 0.9, leek: 0.4 }[o.cactusForm as string] ?? 4.5)
  if (o.kind === 'vine' && o.vineOn === 'arch') Object.assign(o, { vineWide: Math.min(2.2, o.vineWide as number), vineTall: Math.max(2, o.vineTall as number) })
  if (o.kind === 'vine' && o.vineOn === 'pergola') Object.assign(o, { vineWide: Math.max(1.6, o.vineWide as number), vineTall: Math.max(2.1, o.vineTall as number) })
  if (o.kind === 'log') o.logThick = Math.min(o.logThick as number, (o.logLong as number) * 0.28)
  return o
}
const nature: Engine<Thing> = {
  id: 'nature',
  title: 'טבע',
  v: 1,
  rows: ROWS,
  styles: STYLES,
  sort: (s) => KINDS.find(([id]) => id === kindOf(s))![1],
  most: 3500,
  settle,
  make: (v, seed) => grow(v, seed),
}
export default nature
