import type { Character } from '../../life/temper'
import { GARDEN, GATE } from '../../data/layout'
import { NEIGHBOUR_IDS, personById, personLook, type NeighbourId } from '../../data/people'
import { DAY, GATE_SPOT, HOURS, LANE_ENDS, QUEUE, WALK_Z, type Hours } from '../data'
import { BLOCKERS, DECOR_FEET, bedRect, decorRect, doorway, footprint, ownedRects, standingPlaces, turnOf, type FarmLayout, type PlaceId } from '../layout'
import type { Comer, FarmPlan } from './dayWorld'
import { MAILBOX } from './mailbox'
import { keeperOf } from './visits'

// A neighbour's visible day on the farm: once a farm day, inside the hours they keep, a neighbour you have met comes
// up the lane, in through the garden gate, looks at the crops, reaches over a pen's fence, sits on a bench you put
// down, looks into a planter or the mailbox, and goes home the way they came. Life only: they take, leave, buy and
// change nothing, nothing of it is saved, and the line at the gate comes first — while one of them stands in it as a
// buyer they are not also in the garden. Their days are written by the living world's brain (src/life) as the
// strollers' are (src/farm/life), on the farm as a world of its own (./dayWorld.ts, ./dayRows.ts); this file is the
// switch and the farm's plain picture taken off the layout. Pure; src/farm/people/DayPeople.ts draws them.

/** Who comes visiting, and how many of them at once. */
export const VISITS: { who: readonly NeighbourId[]; atOnce: number } = { who: NEIGHBOUR_IDS, atOnce: 2 }

/** The pens: where one reaches over a fence to the animals. `far`: not on the side of the way in (the hens' coop
 *  and its nest box stand there). */
const PENS: readonly { id: PlaceId; far?: true }[] = [{ id: 'hens', far: true }, { id: 'cows' }, { id: 'sheep' }]
const TRACK = "the tractor's track"
/** What they are, in the brain's own tongue (shown nowhere yet). */
const NAMES: Record<string, string> = { baker: 'האופה', teacher: 'המורה', knitter: 'הסורגת', beekeeper: 'הכוורן', child: 'הילדה' }

/** Who each is, as it is seen in how they move (src/life/temper.ts). */
export const NEIGHBOUR_CHARACTERS: Readonly<Record<NeighbourId, Character>> = { baker: 'showman', teacher: 'busy', knitter: 'careful', beekeeper: 'dreamer', child: 'playful' }

/** The hours a keeper keeps, as two farm hours (`close` past `open`, past midnight too). */
function hoursOf(h: Hours): { open: number; close: number } {
  if (!('from' in h)) {
    const from = DAY.phases.find((p) => p.id === h[0])!.from
    const last = DAY.phases.findIndex((p) => p.id === h[h.length - 1])
    const to = DAY.phases[(last + 1) % DAY.phases.length].from
    return { open: from, close: to > from ? to : to + 24 }
  }
  return { open: h.from, close: h.to > h.from ? h.to : h.to + 24 }
}

/** One who may come: the hours they keep. */
export function comer(id: NeighbourId): Comer {
  const she = personLook(id)?.sex === 'f'
  return { id, name: NAMES[id] ?? personById(id).name, ...hoursOf(HOURS[keeperOf(id)]), ...(id === 'child' ? { kid: true as const } : {}), ...(she ? { she: true as const } : {}) }
}

/** The farm's plain picture for the neighbours' days: the land, what stands on it (`built`: which beds are built;
 *  `away`: the places not on the farm), and who of `met` may come. */
export function farmPlan(layout: FarmLayout, built: readonly boolean[], away: readonly PlaceId[], met: readonly NeighbourId[]): FarmPlan {
  const standing = standingPlaces(away)
  const beds = layout.beds.flatMap((p, k) => (built[k] ? [bedRect(p)] : []))
  const solidDecor = layout.decor.filter((d) => !DECOR_FEET[d.kind].flat)
  const piece = (d: (typeof layout.decor)[number]) => ({ x: d.x, z: d.z, yaw: turnOf(d), hx: DECOR_FEET[d.kind].hx, hz: DECOR_FEET[d.kind].hz })
  return {
    land: ownedRects(layout),
    solid: [
      ...standing.map((id) => footprint(id, layout.places[id])),
      // (a plot only staked out is in the way as well: its stakes and string)
      ...layout.beds.map(bedRect),
      ...solidDecor.map(decorRect),
      // (and the tractor's track: it drives out and back along it, and nobody stands in its way)
      ...BLOCKERS.filter((b) => !b.walkable || b.name === TRACK).map((b) => b.rect),
    ],
    beds,
    pens: PENS.filter((p) => standing.includes(p.id)).flatMap(({ id, far }) => {
      const door = doorway(id, layout.places[id])
      return door ? [{ id, pen: footprint(id, layout.places[id]), door, ...(far ? { far } : {}) }] : []
    }),
    benches: layout.decor.filter((d) => d.kind === 'bench').map(piece),
    planters: layout.decor.filter((d) => d.kind === 'planter').map(piece),
    gate: { x: GATE.x, half: GATE.width / 2, z: GARDEN.maxZ },
    lane: { x0: LANE_ENDS[0], x1: GATE.x + 0.5, z: WALK_Z },
    board: { x: MAILBOX.x, z: MAILBOX.z },
    // (the buyers' line: from the first in it eastwards along the fence)
    line: { minX: GATE_SPOT.x - 0.55, maxX: GATE_SPOT.x + 0.25 + QUEUE.maxPlaces * QUEUE.spacing, minZ: GATE_SPOT.z - 0.5, maxZ: GATE_SPOT.z + 0.6 },
    who: VISITS.who.filter((id) => met.includes(id)).map(comer),
    atOnce: VISITS.atOnce,
  }
}

/** The day of visits a moment (the farm's seconds from a midnight) belongs to: it begins in the small hours, when
 *  nobody is out, and each has its own windows (so their days are written anew then). */
export const dayOf = (t: number) => Math.floor((t - (4 * DAY.length) / 24) / DAY.length)

/** Whether a visiting neighbour is seen in the garden: never while they stand in the line as a buyer (the line comes
 *  first: one person is never in two places), and once they gave way to it, not again that visit (`gone`). */
export const visitShows = (who: string, inLine: readonly (string | undefined)[], gone: boolean) => !gone && !inLine.includes(who)
