import { AnimatePresence, animate, m } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { art } from '../../../src/ui/art'
import { ArrowRight, Check } from '../../../src/ui/glyphs'
import { LockTag } from '../../../src/ui/LockTag'
import { CountUp, EASE, POP, SINK, SPRING, did, nope } from '../../../src/ui/motion'
import { PanelSheet } from '../../../src/ui/PanelSheet'
import { useLessMotion } from '../../../src/ui/still'
import { Behind } from '../animal-tools/parts'
import { thingOf, usePlot, type TagState, type Thing } from './data'
import './TagA.css'

// A · The tag hangs on the thing, and becomes the button: a paper swing tag on a string pinned to the thing it is for
// (no more a loose white circle in the scene), swinging in once as it comes. A tap unhooks it and it flies into the card,
// where its coin and price land on Build: what you tapped is what you pay. The card says what you have and what you
// will have after (252 → 222), arms Build with a fill you can see (not a dead button for a moment), and, short of coins,
// how far you are as a bar. Built: ✓ on the button, the coins count down, the card goes, and the pin turns into a ✓
// where the bed will stand. Every rule is under .v-tag-a.

/** How long Build waits before it can be pressed (src/ui/Sheet.tsx, ARM_MS): here the fill you see. */
const ARM_MS = 450

/** The tag on its string, from the point it marks: up and to the right of it. */
function Hanging({ t, short, at, tagRef, onOpen }: { t: Thing; short: boolean; at: { x: number; y: number }; tagRef: RefObject<HTMLButtonElement | null>; onOpen: () => void }) {
  const still = useLessMotion()
  // the tag's hole, from the pin: the string runs between them
  const hole = { dx: 30, dy: -60 }
  const len = Math.hypot(hole.dx, hole.dy)
  const angle = Math.atan2(hole.dy, hole.dx)
  return (
    <div className="tg-hang" style={{ left: at.x, top: at.y }}>
      <m.i
        className="tg-string"
        style={{ width: len, rotate: `${angle}rad` }}
        initial={still ? false : { scaleX: 0 }}
        animate={{ scaleX: 1 }}
        exit={{ scaleX: 0, opacity: 0, transition: { duration: 0.14 } }}
        transition={{ duration: 0.22, ease: EASE.out }}
      />
      <m.i className="tg-pin" initial={still ? false : { scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0, transition: { duration: 0.12 } }} transition={SPRING.pop} />
      <m.button
        ref={tagRef}
        className={`tg-tag${t.lock !== null ? ' locked' : ''}${short ? ' short' : ''}`}
        style={{ left: hole.dx - 12, top: hole.dy - 22 }}
        aria-label={t.label}
        initial={still ? false : { rotate: -22, y: -16, opacity: 0 }}
        animate={{ rotate: 0, y: 0, opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.1 } }}
        transition={SPRING.soft}
        whileTap={{ scale: 0.92, rotate: 4 }}
        onClick={(e) => {
          if (t.lock !== null) {
            nope(e.currentTarget)
            setTimeout(onOpen, 320)
          } else onOpen()
        }}
      >
        <i className="tg-hole" aria-hidden="true" />
        {t.lock !== null ? (
          <LockTag level={t.lock} />
        ) : (
          <span className="tg-face">
            <img src={art('coin')} alt="" draggable={false} />
            <b>{t.price}</b>
          </span>
        )}
      </m.button>
    </div>
  )
}

/** The tag's coin and price on their way from the scene to Build (a fixed picture on an arc). */
function Flight({ from, to, price, onLanded }: { from: DOMRect; to: DOMRect; price: number; onLanded: () => void }) {
  const el = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const node = el.current
    if (!node) return
    const x0 = from.left + from.width / 2
    const y0 = from.top + from.height / 2
    const x1 = to.left + to.width / 2
    const y1 = to.top + to.height / 2
    const lift = 36
    const run = animate(node, { x: [x0, (x0 + x1) / 2, x1], y: [y0, Math.min(y0, y1) - lift, y1], scale: [1.15, 1.05, 0.82], rotate: [0, -8, 0] }, { duration: 0.5, ease: EASE.out })
    void run.finished.then(onLanded)
    return () => run.stop()
    // (once, as it takes off: where it goes was measured as the card came)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // (on the page itself: inside the sheet, which moves, a fixed picture would be placed by the sheet)
  return createPortal(
    <span ref={el} className="v-tag-a-flight" aria-hidden="true">
      <img src={art('coin')} alt="" />
      <b>{price}</b>
    </span>,
    document.body,
  )
}

function Card({ s, t, from, onBuilt, onClose }: { s: TagState; t: Thing; from: DOMRect | null; onBuilt: () => void; onClose: () => void }) {
  const still = useLessMotion()
  const [armed, setArmed] = useState(false)
  const [built, setBuilt] = useState(false)
  const [closing, setClosing] = useState(false)
  const [flight, setFlight] = useState<{ from: DOMRect; to: DOMRect } | null>(null)
  const [landed, setLanded] = useState(!from || still)
  const price = useRef<HTMLSpanElement>(null)
  const buy = useRef<HTMLButtonElement>(null)
  const afford = s.coins >= t.price
  useEffect(() => {
    const id = setTimeout(() => setArmed(true), ARM_MS)
    return () => clearTimeout(id)
  }, [])
  // where the price will stand once the sheet is in (it is still coming up: its own slide taken off)
  useLayoutEffect(() => {
    if (!from || still || !price.current) return
    const r = price.current.getBoundingClientRect()
    const sheet = price.current.closest('.ps-sheet')
    const m = sheet ? new DOMMatrixReadOnly(getComputedStyle(sheet).transform) : new DOMMatrixReadOnly()
    setFlight({ from, to: new DOMRect(r.left - m.m41, r.top - m.m42, r.width, r.height) })
    // (once, as the card comes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const build = () => {
    if (!armed || !afford || built) return
    setBuilt(true)
    setTimeout(() => setClosing(true), 700)
  }
  const after = s.coins - t.price
  return (
    <PanelSheet
      label={t.title}
      title={t.title}
      pic={t.pic}
      size="card"
      className={`v-tag-a-card${t.lock !== null ? ' locked' : ''}`}
      closing={closing}
      onClose={() => (built ? onBuilt() : onClose())}
      sub={
        t.lock !== null ? (
          <span className="tag tg-cost" aria-label={`Costs ${t.price}`}>
            <img src={art('coin')} alt="" />
            {t.price}
          </span>
        ) : afford ? (
          <span className="tg-purse" aria-label={`You have ${s.coins}, ${after} after`}>
            <span className="tag">
              <img src={art('coin')} alt="" />
              {built ? <CountUp from={s.coins} to={after} duration={0.6} /> : s.coins}
            </span>
            {!built && (
              <>
                <ArrowRight weight="bold" className="tg-to" />
                <span className="tag tg-after">
                  <img src={art('coin')} alt="" />
                  {after}
                </span>
              </>
            )}
          </span>
        ) : (
          <span className="tag">
            <img src={art('coin')} alt="" />
            {s.coins}
          </span>
        )
      }
    >
      <p className="tg-line">{t.blurb}</p>
      {t.lock === null && !afford && (
        <div className="tg-bar" role="img" aria-label={`${s.coins} of ${t.price} coins`}>
          <i style={{ width: `${Math.round((s.coins / t.price) * 100)}%` } as CSSProperties} />
          <span>
            {s.coins} / {t.price}
          </span>
        </div>
      )}
      <div className="tg-foot">
        <m.button className="btn soft" {...SINK} onClick={() => setClosing(true)}>
          Cancel
        </m.button>
        {t.lock !== null ? (
          <span role="note" className="tg-lock">
            <LockTag big level={t.lock} words={`Opens at level ${t.lock}`} />
          </span>
        ) : !afford ? (
          <button className="btn tg-buy" disabled onClick={(e) => nope(e.currentTarget)}>
            Needs {t.price - s.coins} more
          </button>
        ) : (
          <m.button ref={buy} className={`btn tg-buy${armed ? ' armed' : ''}${built ? ' leaf' : ''}`} aria-disabled={!armed || undefined} {...SINK} onClick={build}>
            <AnimatePresence mode="popLayout" initial={false}>
              {built ? (
                <m.span key="done" className="tg-done" variants={POP} initial="hidden" animate="show">
                  <Check weight="bold" /> Built
                </m.span>
              ) : (
                <m.span key="buy" className="tg-buy-words" exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.1 } }}>
                  Build ·{' '}
                  <span ref={price} className="farm-coins tg-price" style={{ opacity: landed ? 1 : 0 }}>
                    <img src={art('coin')} alt="" />
                    {t.price}
                  </span>
                </m.span>
              )}
            </AnimatePresence>
          </m.button>
        )}
      </div>
      {flight && !landed && (
        <Flight
          from={flight.from}
          to={flight.to}
          price={t.price}
          onLanded={() => {
            setLanded(true)
            did(price.current)
          }}
        />
      )}
    </PanelSheet>
  )
}

export function TagA({ s }: { s: TagState }) {
  const p = usePlot()
  const t = thingOf(s)
  const [phase, setPhase] = useState<'tag' | 'card' | 'built'>(s.open ? 'card' : 'tag')
  const [from, setFrom] = useState<DOMRect | null>(null)
  const tag = useRef<HTMLButtonElement>(null)
  return (
    <div className="v-tag-a">
      <Behind coins={phase === 'built' ? s.coins - t.price : s.coins} level={s.level} />
      <AnimatePresence>
        {phase === 'tag' && (
          <Hanging
            key="tag"
            t={t}
            short={s.coins < t.price}
            at={p}
            tagRef={tag}
            onOpen={() => {
              setFrom(t.lock === null && tag.current ? tag.current.getBoundingClientRect() : null)
              setPhase('card')
            }}
          />
        )}
        {phase === 'built' && (
          <m.span key="built" className="tg-built" style={{ left: p.x, top: p.y }} variants={POP} initial="hidden" animate="show" exit="out">
            <Check weight="bold" />
          </m.span>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {phase === 'card' && (
          <Card
            key="card"
            s={s}
            t={t}
            from={from}
            onBuilt={() => {
              setPhase('built')
              // (the lab's: a moment later it starts again, as on another staked-out bed)
              setTimeout(() => {
                setFrom(null)
                setPhase(s.open ? 'card' : 'tag')
              }, 1500)
            }}
            onClose={() => {
              setFrom(null)
              setPhase('tag')
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
