import { art } from './art'
import { coinSum } from './coinSum'
import { XCircle } from './glyphs'

/** A price: the coin and how many, as every sum of coins is written (./coinSum.ts: 99,112). In a file of its own so
 *  that a card (./Shell.tsx) and a foot's button (./Foot.tsx) draw the same one. `short`: the farm has not that many —
 *  in the short colour, and a cross on the coin's corner (it takes no room) for whoever does not see the colour. */
export const Coins = ({ n, short = false }: { n: number; short?: boolean }) => (
  <span className={`farm-coins${short ? ' short' : ''}`}>
    <img src={art('coin')} alt="" />
    {short && <XCircle weight="fill" className="coin-short" />}
    {coinSum(n)}
  </span>
)
