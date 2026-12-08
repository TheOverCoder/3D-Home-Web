import { m } from 'motion/react'
import type { ReactNode } from 'react'
import { Coins } from './Coins'
import { LockTag } from './LockTag'
import { PRESS } from './motion'

// The foot of a sheet or a card (ISSUES.md I6): at most two buttons, Cancel first, the action last with its price,
// written "Buy · " then the coin and the sum. The one place a foot's buttons are drawn: a panel's foot under its body
// (./PanelSheet.tsx, `foot`), and a card's row of buttons at the end of what it asks (./Shell.tsx, `foot`; `CardFoot`
// where the question is a page of a card, or a card of a panel's own). ./cardFoot.test.ts reads the sources: no card
// writes the row by hand.

/** A button at the foot: its words, and the price on it (a coin and how many) where coins change hands. */
export interface FootButton {
  label: string
  onPress: () => void
  price?: number
  kind?: 'primary' | 'soft' | 'leaf' | 'berry' | 'velvet'
  disabled?: boolean
  /** a glyph before its words: the tick of "Yours", the arrow of "Go there" */
  glyph?: ReactNode
  /** a button that buys waits a moment after its card opens (`useArmed`, ./Sheet.tsx): false until then — it is
   *  drawn fainter and says so to a screen reader, and its press does nothing (its `onPress` asks too). Left out, the
   *  button never waits. */
  armed?: boolean
  /** what a screen reader calls it, where its words are not enough ("Buy More trips for 120 coins") */
  name?: string
}
const KIND: Record<NonNullable<FootButton['kind']>, string> = { primary: 'btn', soft: 'btn soft', leaf: 'btn leaf', berry: 'btn berry', velvet: 'btn velvet' }

/** One button of a foot. `mark`: the action's class in its row (the sheet's `ps-action`, a card's `farm-buy`);
 *  `press`: Motion's press on it (the order board's cards, whose buttons Motion moves). */
export function FootBtn({ b, kind, mark, press }: { b: FootButton; kind: NonNullable<FootButton['kind']>; mark?: string; press?: boolean }) {
  const props = {
    className: `${KIND[b.kind ?? kind]}${mark ? ` ${mark}` : ''}${b.armed === false ? ' arming' : ''}`,
    disabled: b.disabled,
    'aria-disabled': b.armed === undefined ? undefined : !b.armed,
    'aria-label': b.name,
    onClick: () => b.onPress(),
  }
  const words = (
    <>
      {b.glyph}
      {b.label}
      {b.price !== undefined && (
        <>
          {' · '}
          <Coins n={b.price} />
        </>
      )}
    </>
  )
  return press ? (
    <m.button {...props} {...PRESS}>
      {words}
    </m.button>
  ) : (
    <button {...props}>{words}</button>
  )
}

/** A card's foot: Cancel, then the action — or, where what it would buy is not open yet at the farm's level, the level
 *  it opens at on the berry ribbon where the button was (`lock`); a card with nothing to buy has Cancel alone. */
export interface CardFootProps {
  cancel?: FootButton
  action?: FootButton | { lock: number }
  /** Motion's press on both buttons */
  press?: boolean
}

/** The row of buttons at the end of a card: on the right on a computer, the card's width on a phone (src/styles.css,
 *  `.farm-confirm`). */
export function CardFoot({ cancel, action, press }: CardFootProps) {
  return (
    <div className="farm-confirm">
      {cancel && <FootBtn b={cancel} kind="soft" press={press} />}
      {action &&
        ('lock' in action ? (
          <span role="note" className="farm-lock">
            <LockTag big level={action.lock} words={`Opens at level ${action.lock}`} />
          </span>
        ) : (
          <FootBtn b={action} kind="primary" mark="farm-buy" press={press} />
        ))}
    </div>
  )
}
