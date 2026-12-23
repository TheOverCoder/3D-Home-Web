import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Coins } from './Coins'
import { coinSum } from './coinSum'
import { useNope } from './LockTag'

// A button with a price on it, wherever something is bought from a panel (the shop's rows, a seed packet, the
// contractor's pieces, an upgrade's row, a field of land). It is never simply grey: while the coins are short its
// price stays, in the short colour and with a cross on its coin (never the colour alone), and a tap shakes it and
// says on it how many more it takes ("35 more"); where something else stands in the way (`why`: "Back in the
// morning"), it says that. Either goes back to the price after TOLD_MS. A refused press calls nothing, and what it
// would have called refuses by itself too: this is only how it is told. What is finished ("Yours", "Max") is no
// PriceButton: a plain disabled one.

/** How long a refusal stands on the button (ms). */
export const TOLD_MS = 2000

/** What stands between the player and a press, in the few words the button says: the reason given, else how many more
 *  coins it takes; null when it can be pressed. */
export function refusal(price: number, coins: number, why: string | null = null): string | null {
  return why ?? (coins < price ? `${coinSum(price - coins)} more` : null)
}

/** The same to a screen reader, after the button's own name: "needs 35 more in coins". */
const spoken = (said: string, why: string | null) => (why === null ? `needs ${said} in coins` : why.charAt(0).toLowerCase() + why.slice(1))

export function PriceButton({
  price,
  coins = Infinity,
  why = null,
  name,
  className = 'btn small',
  words,
  unit,
  armed,
  onPress,
  children,
}: {
  price: number
  /** what the farm has (left out: the price is paid to the player, or asked for on the card it opens) */
  coins?: number
  /** a reason other than the coins, in a few words: it is what the button says, whatever the coins */
  why?: string | null
  /** what a screen reader calls it: "Buy a hen, for 120 coins" */
  name: string
  className?: string
  /** before the price: "Buy · " */
  words?: ReactNode
  /** after it: "/bed" */
  unit?: string
  /** false while the panel has just opened (`useArmed`, ./Sheet.tsx): fainter, and a press does nothing yet */
  armed?: boolean
  onPress: (el: HTMLButtonElement) => void
  /** a tile, whose price is one thing on it among others: its face, given the price to place (else the price is all of
   *  it) */
  children?: (price: ReactNode) => ReactNode
}) {
  const [scope, shake] = useNope<HTMLButtonElement>()
  const [told, setTold] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const no = refusal(price, coins, why)
  const says = told ? no : null
  const press = (el: HTMLButtonElement) => {
    if (armed === false) return
    if (no === null) return onPress(el)
    shake()
    setTold(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setTold(false), TOLD_MS)
  }
  // (the price and what is said share one place, so the button never shrinks as it speaks)
  const face = (
    <span className={`price-face${says ? ' told' : ''}`}>
      <span className="price-is">
        {words}
        <Coins n={price} short={coins < price} />
        {unit}
      </span>
      {says && <span className={`price-says${why === null ? '' : ' why'}`}>{says}</span>}
    </span>
  )
  return (
    <>
      <button
        ref={scope}
        className={`${className}${no === null ? '' : ' refuses'}${armed === false ? ' arming' : ''}`}
        aria-disabled={no !== null || armed === false || undefined}
        aria-label={no === null ? name : `${name}: ${spoken(no, why)}`}
        data-two-lines={says && why !== null ? '' : undefined}
        onClick={(e) => press(e.currentTarget)}
      >
        {children ? children(face) : face}
      </button>
      {/* (a screen reader hears the refusal as it is given: beside the button, whose own words are its name) */}
      {no !== null && (
        <span className="prompt-sr" role="status">
          {says && spoken(says, why)}
        </span>
      )}
    </>
  )
}
