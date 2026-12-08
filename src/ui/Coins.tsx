import { art } from './art'
import { coinSum } from './coinSum'

/** A price: the coin and how many, as every sum of coins is written (./coinSum.ts: 99,112). In a file of its own so
 *  that a card (./Shell.tsx) and a foot's button (./Foot.tsx) draw the same one. */
export const Coins = ({ n }: { n: number }) => (
  <span className="farm-coins">
    <img src={art('coin')} alt="" />
    {coinSum(n)}
  </span>
)
