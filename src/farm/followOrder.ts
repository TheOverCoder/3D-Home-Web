// An order followed (the order board's "Show me", src/farm/orderBoard; the chip at the top, ./FollowChip.tsx): from the
// farm as it is now, the next thing to do for it. What it is short of is followed down to what each thing is made from
// (sourcesOf in ./firstSteps.ts: a cake short of flour short of wheat is the wheat), and of all of that the first that
// can be done now is said — harvest, water, plant, make, collect, or free a bed for a crop with no bed for it — else what
// it waits for. Worked out again each time it is asked, so it moves on as the farm does; nothing is kept but which order
// (./following.ts). Pure: tested beside it.

import { MACHINES, PRODUCERS, PRODUCER_IDS, cropById, produceById, type CropId, type MachineId, type ProduceId } from './data'
import { isCrop, makerOf, missing, sourcesOf, stageOf } from './firstSteps'
import { hasPlace, recipeOf } from './machines'
import type { Order } from './orders'
import type { BedStage, FarmData } from './state'
import type { Target } from './walkTargets'

/** What to do next: `send` it (`drive` the special order, which you deliver yourself), or for a good, what its bed, its
 *  animal or its machine wants of you; `grow`, `work`, `soon`: on its way, nothing to do but wait. */
export type LinkDo = 'send' | 'drive' | 'harvest' | 'water' | 'plant' | 'free' | 'make' | 'collect' | 'grow' | 'work' | 'soon'

export interface Link {
  do: LinkDo
  /** the good it is about (none: sending, or freeing any bed) */
  good: ProduceId | null
  /** its word on the chip (the picture beside it says of what) */
  word: string
  /** the whole of it, for a screen reader */
  say: string
  /** where a tap walks you */
  target: Target
  /** it can be done now (else it is on its way, or the coins are short) */
  now: boolean
}

/** The order followed as the chip says it: the good it is after, how many of it the order has or could have now of how
 *  many it wants (none once the stores hold all of it), and the next thing to do. */
export interface Follow {
  good: ProduceId | null
  have: number
  want: number
  link: Link
}

const WORDS: Record<LinkDo, string> = {
  send: 'Send it',
  drive: 'Drive it',
  harvest: 'Harvest',
  water: 'Water',
  plant: 'Plant',
  free: 'Free a bed',
  make: 'Make',
  collect: 'Collect',
  grow: 'Growing',
  work: 'Being made',
  soon: 'Soon',
}

function link(what: LinkDo, good: ProduceId | null, target: Target, now = true): Link {
  const goods = good ? produceById(good).plural : ''
  const say = !good ? WORDS[what] : what === 'grow' ? `${goods} growing` : what === 'work' ? `${goods} being made` : what === 'soon' ? `${goods} soon` : `${WORDS[what]} ${goods}`
  return { do: what, good, word: WORDS[what], say: say[0].toUpperCase() + say.slice(1), target, now }
}

/** The office, where an order is filled and sent. */
const OFFICE: Target = { id: 'farm-office' }

/** The next thing to do for `n` of a crop. */
function cropLink(f: FarmData, crop: CropId, n: number): Link {
  const at = (stage: BedStage) => f.beds.filter((b, i) => b.crop === crop && stageOf(f, i) === stage).length
  if (at('ripe')) return link('harvest', crop, { bed: ['ripe'], crop })
  if (at('thirsty')) return link('water', crop, { bed: ['thirsty'], crop })
  const growing = at('growing')
  const free = f.beds.some((_, i) => stageOf(f, i) === 'empty')
  const def = cropById(crop)
  // (enough on its way: wait for it, rather than plant more than the order wants)
  if (growing && (!free || f.coins < def.seedCost || growing * def.yield >= n)) return link('grow', crop, { bed: ['growing'], crop }, false)
  if (free) return link('plant', crop, { bed: ['empty'], crop }, f.coins >= def.seedCost)
  // every bed taken by something else: one to free first
  return link(
    'free',
    null,
    { bed: ['ripe', 'thirsty', 'growing'] },
    f.beds.some((_, i) => ['ripe', 'thirsty'].includes(stageOf(f, i))),
  )
}

/** The next thing to do for `n` of one good, or null where the farm has no place for it (the wild country's mushrooms). */
export function linkFor(f: FarmData, good: ProduceId, n: number): Link | null {
  if (isCrop(good)) return cropLink(f, good, n)
  const target: Target = { good }
  const maker = makerOf(good)
  if (maker) {
    const m = f.machines[maker.id]
    const makes = (job: string) => recipeOf(maker.id, job)?.makes === good
    if (m.jobs.slice(0, m.done).some(makes)) return link('collect', good, target)
    const enough = m.jobs.filter(makes).length >= n
    const ready = Object.entries(maker.recipe.needs).every(([g, per]) => f.inv[g as ProduceId] >= per)
    if (!enough && ready && hasPlace(m)) return link('make', good, target)
    // a queue full of other things done: they are taken out first
    if (!enough && ready && m.done > 0) return { ...link('collect', good, target), say: `Empty the ${MACHINES[maker.id].name.toLowerCase()} for ${produceById(good).plural}` }
    // (none of it in the queue, and the queue full of others being made)
    if (!enough && ready) return { ...link('work', good, target, false), word: 'Machine busy', say: `${MACHINES[maker.id].name} busy with other things` }
    return link('work', good, target, false)
  }
  const from = PRODUCER_IDS.find((id) => PRODUCERS[id].good === good)
  if (!from || !f.producers[from].stock.length) return null
  return f.producers[from].stock.some((k) => k > 0) ? link('collect', good, target) : link('soon', good, target, false)
}

/** An order on the farm by its key: a place of the board, a chapter's request, or the special order (null: sent, declined
 *  or gone). */
export function orderOf(f: FarmData, id: number): Order | null {
  for (const slot of f.orders) if ('order' in slot && slot.order.id === id) return slot.order
  return f.requests.find((o) => o.id === id) ?? (f.special.order?.id === id ? f.special.order : null)
}

/** A good that cannot be had while a machine is not on the farm (`owned`): its own, or one that makes what it lacks. */
function noMachine(f: FarmData, good: ProduceId, owned: (id: MachineId) => boolean, depth = 0): boolean {
  const maker = makerOf(good)
  if (!maker || depth > 4) return false
  if (!owned(maker.id)) return true
  return (Object.entries(maker.recipe.needs) as [ProduceId, number][]).some(([g, per]) => f.inv[g] < per && noMachine(f, g, owned, depth + 1))
}

/** An order as the chip says it now: once its goods are all in, or in store, sending it; else the first thing that can be
 *  done for it, or, with nothing to do, the first it waits for. A good whose machine is not bought (`owned`) is passed over
 *  for the others. Null: nothing on the farm gives what it lacks. */
export function followOf(f: FarmData, o: Order, owned: (id: MachineId) => boolean = (id) => f.machines[id].owned): Follow | null {
  const short = missing(f, o)
  if (!short.length) return { good: null, have: 0, want: 0, link: link(o === f.special.order ? 'drive' : 'send', null, OFFICE) }
  let waits: Follow | null = null
  for (const { good, n } of short) {
    if (noMachine(f, good, owned)) continue
    const { want } = o.lines.find((l) => l.good === good)!
    for (const s of sourcesOf(f, good, n)) {
      const next = linkFor(f, s.good, s.n)
      if (!next) continue
      const follow = { good, have: want - n, want, link: next }
      if (next.now) return follow
      waits ??= follow
    }
  }
  return waits
}
