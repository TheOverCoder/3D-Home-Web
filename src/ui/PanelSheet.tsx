import { AnimatePresence, animate, m, useDragControls, useIsPresent, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FootBtn, type FootButton } from './Foot'
import { CaretLeft, X } from './glyphs'
import { ARRIVE, PRESS, SHEET, SPRING, STAGGER, swipedAway } from './motion'
import { useSheetMode } from './sheetMode'

// The panel sheet (the base: CLAUDE.md, "Interface"; update-v1/CONTRACTS.md §1.8): the one sheet every panel is drawn
// on. A sheet of paper from the screen's edge — from the bottom upright, on the right sideways, in the middle on a
// computer — with the panel's picture, a title of a few words, a row of chips (or tabs) and ✕ at its top, its blocks
// coming in one after another (`ITEM` on each, from ./motion), and at most two buttons at its foot, Cancel first. A
// `card` is a question, as tall as what it asks. A swipe of its top (down upright, right sideways), a touch on the
// shade, ✕ or Esc sends it out the way it came; then `onClose`. Its host may also take it away (AnimatePresence round
// it, or `closing`): it goes out the same way. The shade lifts as a finger pulls the sheet away, and a sheet on its way
// out takes no touch: the next press goes to what is under it. Esc goes first to whatever is open over it (marked
// `data-over-sheet`), then back a page (`back`), then closes it. Its classes are the machine panel's (src/styles.css,
// "the panel sheet"), and it is a `.farm-panel` (what the game and its tests know a panel by).

/** Whatever is open over a sheet takes Esc before the sheet does: it says so with `data-over-sheet` (a card on this
 *  sheet says so too, so a card asked over a panel goes first; its own mark is not over itself). The good's bubble is
 *  named here until it carries the attribute itself. */
const above = (self: Element | null) => Array.from(document.querySelectorAll('[data-over-sheet]')).some((e) => e !== self)

/** What in the sheet the Tab key stops at, in order. */
const STOPS = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

/** Where Tab goes from `from` when it would leave the sheet: its first stop from the last, the last from the first (with
 *  Shift), the first from anywhere outside; null where the browser's own next one is still on the sheet. So the keyboard
 *  and a screen reader stay on the sheet that covers the game (`aria-modal` says it, the keys hold to it). */
export function tabTo(sheet: Element, from: Element | null, shift: boolean): HTMLElement | null {
  const stops = Array.from(sheet.querySelectorAll<HTMLElement>(STOPS)).filter((e) => e.tabIndex >= 0 && !e.closest('[inert], [aria-hidden="true"]'))
  if (!stops.length) return null
  const [first, last] = [stops[0], stops[stops.length - 1]]
  if (!from || !sheet.contains(from)) return shift ? last : first
  if (shift && (from === first || !stops.includes(from as HTMLElement))) return last
  return !shift && from === last ? first : null
}

/** What the keyboard stood on when the sheet opened (null when it was opened by a touch or the mouse: a button given the
 *  keyboard back then would be pressed by the next jump). */
function keyboardOn(): HTMLElement | null {
  const el = document.activeElement
  return el instanceof HTMLElement && el !== document.body && el.matches(':focus-visible') ? el : null
}

// (a button at the foot, its words and the price on it: ./Foot.tsx, which a card's row of buttons is drawn by too)
export type { FootButton }

export function PanelSheet({
  label,
  title,
  pic,
  sub,
  back,
  size = 'panel',
  foot,
  className = '',
  near,
  side = false,
  closing = false,
  onLeave,
  onClose,
  children,
}: {
  /** what a screen reader calls the sheet */
  label: string
  title: string
  /** the picture at its top: an image's URL, or something drawn (the level's star with its number), or none */
  pic: string | ReactNode
  /** under the title: the row of chips, or tabs (the order board) */
  sub?: ReactNode
  /** a panel with pages (the machine's level): a way back in place of the picture, and Esc goes back before it closes */
  back?: () => void
  /** a `card` is a question, as tall as what it asks (a panel takes the room it needs, up to the sheet's most) */
  size?: 'panel' | 'card'
  /** the buttons at its foot: at most two, Cancel first, the action last (with its price) */
  foot?: { cancel?: FootButton; action: FootButton }
  /** the panel's own class, on the root (its rules read `.name .mp-sheet …`) */
  className?: string
  /** a drawer: on a computer too it stands on the right (the settings), as a phone on its side has every sheet */
  side?: boolean
  /** what stands beside the sheet, outside it (the remote's tag of a panel opened from afar) */
  near?: ReactNode
  /** the panel asks it to go out (it then calls `onClose`) */
  closing?: boolean
  /** it starts on its way out by itself (✕, the shade, a swipe, Esc): what is still on it can go from where it stands
   *  (the daily gift's goods fly home), before `onClose` once it has gone */
  onLeave?: () => void
  onClose: () => void
  children: ReactNode
}) {
  const auto = useSheetMode()
  const mode = side && auto === 'middle' ? 'right' : auto
  // taken away by its host (AnimatePresence): it goes out all the same, and never calls onClose for it
  const here = useIsPresent()
  const [leaving, setLeaving] = useState(false)
  // on its way out by itself: told once (onLeave), then out
  const leaveNow = useRef(onLeave)
  leaveNow.current = onLeave
  const went = useRef(false)
  const leave = () => {
    if (!went.current) leaveNow.current?.()
    went.current = true
    setLeaving(true)
  }
  // brought back by its host before it had gone (AnimatePresence keeps the same sheet for the same key: the settings
  // closed by Esc and opened again by the next one): it comes in again, and is not on its way out any more
  const [wasHere, setWasHere] = useState(here)
  if (here !== wasHere) {
    setWasHere(here)
    if (here && leaving) {
      setLeaving(false)
      went.current = false
    }
  }
  const out = leaving || closing || !here
  const sheet = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const controls = useDragControls()
  // Esc reads what is current (the page's way back changes with the page); a sheet on its way out leaves it to what is
  // under it (the next Esc opens the settings again)
  const backNow = useRef(back)
  backNow.current = back
  const outNow = useRef(out)
  outNow.current = out
  useEffect(() => {
    const opener = keyboardOn()
    sheet.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Tab' && root.current && !outNow.current && !above(root.current)) {
        const to = tabTo(root.current, document.activeElement, e.shiftKey)
        if (to) {
          e.preventDefault()
          to.focus()
        }
        return
      }
      if (e.key !== 'Escape' || outNow.current || above(root.current)) return
      e.stopPropagation()
      if (backNow.current) backNow.current()
      else leave()
    }
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('keydown', key, true)
      // back to where the keyboard was, unless something else has taken it since
      const now = document.activeElement
      if (opener?.isConnected && (!now || now === document.body)) opener.focus({ preventScroll: true })
    }
  }, [])
  // how far a finger has pulled the sheet towards its way out: the shade lifts with it
  const pull = useMotionValue(0)
  const shade = useTransform(pull, [0, 360], [1, 0.15])
  const along = (i: PanInfo) => Math.max(0, mode === 'right' ? i.offset.x : i.offset.y)
  const letGo = (_: unknown, i: PanInfo) => {
    if (swipedAway(mode, i)) leave()
    else void animate(pull, 0, SPRING.pop)
  }
  const picture =
    pic === undefined || pic === null || pic === '' ? null : typeof pic === 'string' ? (
      <m.img key="pic" className="art mp-head-art" src={pic} alt="" {...ARRIVE} exit={{ scale: 0.4, opacity: 0 }} />
    ) : (
      <m.span key="pic" className="mp-head-art ps-head-pic" {...ARRIVE} exit={{ scale: 0.4, opacity: 0 }}>
        {pic}
      </m.span>
    )
  return (
    <div
      ref={root}
      className={`mp-root mp-${mode} ps-root${size === 'card' ? ' ps-card' : ''}${foot ? ' ps-has-foot' : ''}${out ? ' ps-leaving' : ''} ${className}`}
      data-over-sheet={size === 'card' ? '' : undefined}
    >
      <m.div
        className="mp-shade ps-shade"
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: out ? 0 : 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: out ? 0.18 : 0.24 }}
        onClick={leave}
      >
        <m.span style={{ opacity: shade }} />
      </m.div>
      <m.div
        ref={sheet}
        className="mp-sheet farm-panel ps-sheet"
        role={here ? 'dialog' : undefined}
        aria-modal={here ? true : undefined}
        aria-label={here ? label : undefined}
        aria-hidden={here ? undefined : true}
        tabIndex={-1}
        custom={mode}
        variants={SHEET}
        initial="hidden"
        animate={out ? 'out' : 'show'}
        exit="out"
        onAnimationComplete={(d) => d === 'out' && here && onClose()}
        drag={mode === 'middle' ? false : mode === 'right' ? 'x' : 'y'}
        dragListener={false}
        dragControls={controls}
        dragConstraints={{ top: 0, bottom: 0, left: 0, right: 0 }}
        dragElastic={mode === 'right' ? { right: 0.9, left: 0 } : { bottom: 0.9, top: 0 }}
        dragMomentum={false}
        onDrag={(_, i) => pull.set(along(i))}
        onDragEnd={letGo}
      >
        <header
          className="mp-head"
          onPointerDown={(e) => {
            if (mode !== 'middle' && !(e.target as Element).closest('button')) controls.start(e)
          }}
        >
          <i className="mp-grab" aria-hidden="true" />
          {/* (the picture comes in as the sheet does; a page's way back takes its place) */}
          <AnimatePresence mode="popLayout">
            {back ? (
              <m.button
                key="back"
                className="mp-round"
                onClick={back}
                aria-label="Back"
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.5, opacity: 0 }}
                {...PRESS}
              >
                <CaretLeft weight="bold" />
              </m.button>
            ) : (
              picture
            )}
          </AnimatePresence>
          <div className="mp-head-text">
            <h2>{title}</h2>
            {sub && <div className="mp-sub">{sub}</div>}
          </div>
          <m.button className="mp-round" onClick={leave} aria-label="Close (Esc)" {...PRESS}>
            <X weight="bold" />
          </m.button>
        </header>
        <m.div className="ps-body" initial="hidden" animate="show" variants={STAGGER}>
          {children}
        </m.div>
        {foot && (
          <div className="ps-foot">
            {foot.cancel && <FootBtn b={foot.cancel} kind="soft" />}
            <FootBtn b={foot.action} kind="primary" mark="ps-action" />
          </div>
        )}
      </m.div>
      {near}
    </div>
  )
}
