import { HOURS, LADDERS, type LadderId } from './data'
import { clockOf, opensAt } from './day'
import { SHOP_LADDERS } from './market'
import { DRIVE_OPENS } from './special'
import { agentHere, estateOpen, farm, ladderMaxed, ladderOpen, wildsOpen } from './state'
import { WILDS } from './wilds'

// Why a ladder's next step cannot be bought now, in the few words its price button says (src/ui/PriceButton.tsx): the
// other half of `ladderOpen` (src/farm/state/market.ts), whose answer it follows case by case. The coins are the
// button's own to say, and a step not open yet at the farm's level wears that level instead (src/farm/Ladder.tsx).

/** While the contractor is away: when he is back at his window. */
export const BACK_WORDS = `Back in the ${HOURS.contractor[0]}`

/** While the estate agent is not at his desk: on his way there, or when the office opens. */
export const agentWords = () => (estateOpen() ? 'On his way in' : `Opens at ${clockOf(opensAt('estate'))}`)

/** What stands in the way of a ladder's next step besides the coins; null when nothing does, or it is at its top. */
export function ladderWhy(id: LadderId): string | null {
  if (ladderMaxed(id) || ladderOpen(id)) return null
  const { at, needs } = LADDERS[id]
  // what it waits for: a tool its herd, a tool's upgrade its tool, the big bag the first one
  if (needs?.herd) return 'Fill the herd first'
  if (needs?.anyOf) return 'Buy a tool first'
  if (at === 'estate') return agentHere() ? 'Not yet' : agentWords()
  if (at === 'garage') return `Opens at level ${DRIVE_OPENS.special}`
  if (at === 'wilds' && !wildsOpen()) return `Opens at level ${WILDS.opens}`
  if (needs?.ladder) return `${LADDERS[needs.ladder].name} first`
  if (id === 'rate') return 'The shop is yours'
  if (SHOP_LADDERS.includes(id)) return farm.market.owned ? `Opens at level ${LADDERS[id].level}` : 'Buy the shop first'
  return BACK_WORDS
}
