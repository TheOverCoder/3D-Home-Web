import { art, type ArtId } from '../../ui/art'
import { CROPS, MACHINES, PRODUCERS, isItem, type MachineId, type ProduceId, type ProducerId } from '../data'
import { FRUIT, SHOP } from '../decor'
import { machineArtUrl, shopArtUrl } from '../icons'

// Where a good comes from, said in its bubble (the order board's today, src/farm/orderBoard/OrdersBoard.tsx; every
// panel's good after the interface's round, plans/animal-tools.md): a bed, an animal, a tree or a bush, a machine (and
// from what), a surprise — read from the game's own tables (CROPS, PRODUCERS, MACHINES, FRUIT, the materials), so a
// new crop, producer, machine or recipe is here by being a row there (a machine's picture and its verb: its row's). What the button under the words does: ./go.ts.

export interface Source {
  /** the place's picture (an image URL) */
  pic: string
  /** "Grows in a bed", "Laid by the hens", "Made at the mill" */
  words: string
  /** what goes in, for a machine */
  from?: ProduceId[]
}

/** The words and pictures of the places that are not a bed, a fruit plant or a machine of their own words. */
const PRODUCER: Partial<Record<ProducerId, { pic: ArtId; words: string }>> = {
  tree: { pic: 'seedling', words: 'Picked from the lemon tree' },
  hens: { pic: 'chicken', words: 'Laid by the hens' },
  cows: { pic: 'cow', words: 'Milked from the cows' },
  sheep: { pic: 'ewe', words: 'Shorn from the sheep' },
}

/** Where a good comes from, by the game's tables. */
export function sourceOf(good: ProduceId): Source {
  if (CROPS.some((c) => c.id === good)) return { pic: art('seedling'), words: 'Grows in a bed' }
  for (const [id, p] of Object.entries(PRODUCERS) as [ProducerId, (typeof PRODUCERS)[ProducerId]][]) {
    if (p.good !== good) continue
    if (p.plant) return { pic: shopArtUrl(p.plant), words: `${p.plant in FRUIT ? 'Picked' : 'Collected'} from the ${SHOP[p.plant].name.toLowerCase()}` }
    const own = PRODUCER[id]
    return own ? { pic: art(own.pic), words: own.words } : { pic: art('seedling'), words: 'Gathered on the farm' }
  }
  for (const [id, m] of Object.entries(MACHINES) as [MachineId, (typeof MACHINES)[MachineId]][]) {
    const r = m.recipes.find((x) => x.makes === good)
    if (!r) continue
    return { pic: machineArtUrl(id), words: `${m.verb ?? 'Made at'} the ${m.name.toLowerCase()}`, from: Object.keys(r.needs) as ProduceId[] }
  }
  // picked in the wild country behind the old gate (src/wilds/places.ts)
  if (good === 'mushroom') return { pic: art('four-leaf-clover'), words: 'Picked in the wild country' }
  // a building material: found as a surprise, and sold by the contractor behind the market
  if (isItem(good)) return { pic: art('wrapped-gift'), words: 'A surprise · the contractor sells them' }
  return { pic: art('wrapped-gift'), words: 'A surprise' }
}
