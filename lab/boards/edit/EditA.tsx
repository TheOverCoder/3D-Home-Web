import { AnimatePresence, animate, m } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CaretUp } from '@phosphor-icons/react/dist/csr/CaretUp'
import { SHOP, type ShopKind } from '../../../src/farm/decor'
import { iconUrl, shopArtUrl } from '../../../src/farm/icons'
import type { ParcelId, PlaceId } from '../../../src/farm/layout'
import { PIECES, PIECE_TYPES, type PieceDef, type PieceType } from '../../../src/home/catalogue'
import { pieceUrl } from '../../../src/home/pictures'
import { art } from '../../../src/ui/art'
import { ArrowClockwise, ArrowUUpLeft, ArrowsOutCardinal, CaretLeft, CaretRight, Check, Couch, HandSwipeRight, PaintRoller, SquaresFour, X } from '../../../src/ui/glyphs'
import { LockTag } from '../../../src/ui/LockTag'
import { CountUp, POP, PRESS, SINK, SPRING, did, nope } from '../../../src/ui/motion'
import { useLessMotion } from '../../../src/ui/still'
import { FREE_SPOT, MEADOW_IDS, MEADOWS_AT, PIECES_AT, PLACE_IDS_AT, PLACES_AT, meadowOf, placeName, useRoom, type EditState } from './data'
import { Back, DragPlace, type Fit } from './parts'
import './EditToday.css'
import './EditA.css'

// A · One edit mode, one language, for the farm and the house: the same top (Undo where there is something to undo,
// the coins, Done), a small ✥ on everything that moves — they ripple in as the mode opens, so you see at once what you
// can drag — and a card of one line. The meadows for sale wear the price tag (the same as a staked-out bed), kept
// whole inside the screen with an arrow to where they are; a tap asks on the card. The camera's help comes once, as a
// hint, not a line for ever. In the house the rooms are one switch at the top and the card one row; the furniture shop
// is a low drawer that leaves the room in view: a piece tapped flies into the room where it will stand, and is bought
// there (Buy on it), or sent back. Every rule is under .v-edit-a.

type Room = ReturnType<typeof useRoom>
const GROUPS: { id: PieceDef['group']; name: string }[] = [
  { id: 'seating', name: 'Seating' },
  { id: 'tables', name: 'Tables' },
  { id: 'storage', name: 'Storage' },
  { id: 'plants', name: 'Plants' },
  { id: 'rugs', name: 'Rugs' },
  { id: 'walls', name: 'Walls' },
]
const ROOMS = ['Living', 'Studio', 'Kitchen', 'Bedroom']

/** The mark on a thing that moves: ✥, at its top right corner; it ripples in from the middle of the screen. */
function Mark({ x, y, delay, label, onPick }: { x: number; y: number; delay: number; label: string; onPick: () => void }) {
  return (
    <m.button
      className="ed-mark"
      style={{ left: x, top: y }}
      aria-label={`Move the ${label.toLowerCase()}`}
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1, transition: { ...SPRING.pop, delay } }}
      exit={{ scale: 0, opacity: 0, transition: { duration: 0.12 } }}
      whileTap={{ scale: 0.86 }}
      onClick={onPick}
    >
      <i>
        <ArrowsOutCardinal weight="bold" />
      </i>
    </m.button>
  )
}

/** A meadow's tag, kept whole inside the screen. Off it, it is a tab at the edge with an arrow to where the meadow is
 *  (its name on the card a tap opens); not open yet, the level's ribbon alone. Sideways the north meadows' tags stand in
 *  the top's row, between the coins and Done, where those meadows are. */
function MeadowTag({ id, s, room, bought, onTap }: { id: ParcelId; s: EditState; room: Room; bought: boolean; onTap: (el: HTMLElement) => void }) {
  const mw = meadowOf(id, s.level)
  const ref = useRef<HTMLButtonElement>(null)
  const [size, setSize] = useState({ w: 120, h: 52 })
  useLayoutEffect(() => {
    if (ref.current) setSize({ w: ref.current.offsetWidth, h: ref.current.offsetHeight })
  }, [room.w, room.h])
  const p = room.at(MEADOWS_AT[id][room.way].x, MEADOWS_AT[id][room.way].y)
  const edge = room.way === 'sideways' ? 50 : 4
  const top = room.way === 'sideways' ? 32 : 130
  const off = p.x < 0 ? 'left' : p.x > room.w ? 'right' : p.y < top - 20 ? 'up' : null
  const compact = mw.lock !== null || off === 'left' || off === 'right'
  const x = Math.min(Math.max(p.x, edge + size.w / 2), room.w - edge - size.w / 2)
  const y = Math.min(Math.max(p.y, top), room.h - 230)
  if (bought) return null
  return (
    <m.button
      ref={ref}
      className={`ed-meadow${mw.lock !== null ? ' locked' : ''}${compact ? ' compact' : ''}${off ? ` off-${off}` : ''}`}
      style={{ left: x, top: y }}
      aria-label={mw.lock !== null ? `${mw.name}: opens at level ${mw.lock}` : `${mw.name} · ${mw.price} coins`}
      initial={{ opacity: 0, y: -10, scale: 0.8 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: { ...SPRING.pop, delay: 0.3 } }}
      exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.16 } }}
      whileTap={{ scale: 0.93 }}
      onClick={(e) => onTap(e.currentTarget)}
    >
      {off === 'left' && <CaretLeft weight="bold" className="ed-off" />}
      <span className="ed-meadow-text">
        {!compact && <strong>{mw.name}</strong>}
        {mw.lock !== null ? (
          <LockTag level={mw.lock} />
        ) : (
          <span className="ed-price">
            <img src={art('coin')} alt="" />
            {mw.price}
          </span>
        )}
      </span>
      {off === 'right' && <CaretRight weight="bold" className="ed-off" />}
      {off === 'up' && <CaretUp weight="bold" className="ed-off" />}
    </m.button>
  )
}

/** A piece on its way from the drawer into the room (a picture on an arc), landing where it will stand. */
function Fly({ src, from, to, onLanded }: { src: string; from: DOMRect; to: { x: number; y: number }; onLanded: () => void }) {
  const el = useRef<HTMLImageElement>(null)
  useLayoutEffect(() => {
    if (!el.current) return
    const x0 = from.left + from.width / 2
    const y0 = from.top + from.height / 2
    const run = animate(el.current, { x: [x0, (x0 + to.x) / 2, to.x], y: [y0, Math.min(y0, to.y) - 30, to.y], scale: [0.8, 1.15, 1] }, { duration: 0.6, ease: ['easeOut', 'easeIn'] })
    void run.finished.then(onLanded)
    return () => run.stop()
    // (once, as it takes off)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return createPortal(<img ref={el} className="v-edit-a-fly" src={src} alt="" />, document.body)
}

export function EditA({ s }: { s: EditState }) {
  const room = useRoom()
  const still = useLessMotion()
  const farm = s.mode === 'farm'
  const [coins, setCoins] = useState({ from: s.coins, to: s.coins })
  const [picked, setPicked] = useState<PlaceId | null>(s.picked)
  const [piece, setPiece] = useState<PieceType | null>(null)
  const [fit, setFit] = useState<Fit>({ ok: true, reason: '', dragging: false })
  const [meadow, setMeadow] = useState<ParcelId | null>(null)
  const [bought, setBought] = useState<ParcelId[]>([])
  const [hint, setHint] = useState(!s.picked && !s.shop)
  const [drawer, setDrawer] = useState(s.shop)
  const [group, setGroup] = useState<PieceDef['group']>('seating')
  const [ghost, setGhost] = useState<{ type: PieceType; from: DOMRect; phase: 'fly' | 'ask' | 'bought' } | null>(null)
  const [undo, setUndo] = useState(false)
  useEffect(() => {
    if (!hint) return
    const t = setTimeout(() => setHint(false), 3600)
    return () => clearTimeout(t)
  }, [hint])
  const spend = (n: number) => setCoins((c) => ({ from: c.to, to: c.to - n }))
  // the marks ripple in from the middle of the screen: further out, a moment later
  const ripple = (x: number, y: number) => (still ? 0 : 0.12 + Math.hypot(x - room.w / 2, y - room.h / 2) / 1400)
  const spot = room.at(FREE_SPOT[room.way].x, FREE_SPOT[room.way].y)
  const mw = meadow ? meadowOf(meadow, s.level) : null

  return (
    <div className="v-edit-a">
      <Back mode={s.mode} room={room} />

      {/* the top: Undo (the house), the coins, Done */}
      <m.div className="ed-top" initial={{ y: -16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={SPRING.sheet}>
        {!farm && (
          <m.button className="ed-round" disabled={!undo} aria-label="Undo (Ctrl+Z)" {...PRESS} onClick={() => setUndo(false)}>
            <ArrowUUpLeft weight="bold" />
          </m.button>
        )}
        <span className="ed-coins" aria-label={`${coins.to} coins`}>
          <img src={art('coin')} alt="" />
          <CountUp key={coins.to} from={coins.from} to={coins.to} duration={0.6} />
        </span>
        <span className="ed-gap" />
        <m.button className="btn ed-done" {...SINK}>
          Done
        </m.button>
      </m.div>
      {!farm && !drawer && (
        <m.div className="ed-rooms segmented" role="group" aria-label="Rooms" initial={{ y: -12, opacity: 0 }} animate={{ y: 0, opacity: 1, transition: { ...SPRING.pop, delay: 0.06 } }}>
          {ROOMS.map((r) => (
            <button key={r} className={r === 'Living' ? 'on' : ''} aria-pressed={r === 'Living'}>
              {r}
            </button>
          ))}
        </m.div>
      )}

      {/* the meadows for sale (the farm) */}
      <AnimatePresence>
        {farm &&
          MEADOW_IDS.map((id) => (
            <MeadowTag
              key={id}
              id={id}
              s={s}
              room={room}
              bought={bought.includes(id)}
              onTap={(el) => {
                if (meadowOf(id, s.level).lock !== null) nope(el)
                setPicked(null)
                setMeadow(id)
              }}
            />
          ))}
      </AnimatePresence>

      {/* what moves: a ✥ on each; the one picked, its footprint to drag */}
      <AnimatePresence>
        {farm &&
          PLACE_IDS_AT.filter((id) => id !== picked).map((id) => {
            const b = room.box(PLACES_AT[id]![room.way])
            const x = b.left + b.width - 10
            const y = b.top + 10
            return (
              <Mark
                key={id}
                x={x}
                y={y}
                delay={ripple(x, y)}
                label={placeName(id)}
                onPick={() => {
                  setMeadow(null)
                  setFit({ ok: true, reason: '', dragging: false })
                  setPicked(id)
                }}
              />
            )
          })}
        {!farm &&
          !drawer &&
          PIECES_AT.filter((p) => p.type !== piece).map((p) => {
            const b = room.box(p.at[room.way])
            const x = b.left + b.width - 8
            const y = b.top + 8
            return <Mark key={p.type} x={x} y={y} delay={ripple(x, y)} label={PIECES[p.type].name} onPick={() => setPiece(p.type)} />
          })}
      </AnimatePresence>
      {farm && picked && (
        <DragPlace key={picked} id={picked} room={room} onFit={setFit} className={(f) => `ed-foot${f.dragging ? (f.ok ? ' fits' : ' bad') : ''}`}>
          <i className="ed-grab">
            <ArrowsOutCardinal weight="bold" />
          </i>
          <AnimatePresence>
            {fit.dragging && (
              <m.span
                key={fit.ok ? 'ok' : fit.reason}
                className={`ed-fit${fit.ok ? '' : ' bad'}${room.box(PLACES_AT[picked]![room.way]).left > room.w / 2 ? ' flip' : ''}`}
                variants={POP}
                initial="hidden"
                animate="show"
                exit="out"
              >
                {fit.ok ? (
                  <>
                    <Check weight="bold" /> Fits here
                  </>
                ) : (
                  fit.reason
                )}
              </m.span>
            )}
          </AnimatePresence>
        </DragPlace>
      )}
      {!farm &&
        piece &&
        (() => {
          const at = PIECES_AT.find((p) => p.type === piece)!
          return <m.i className="ed-ring" style={room.box(at.at[room.way])} initial={{ scale: 1.25, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING.pop} />
        })()}

      {/* the camera's help, once, as a hint over the card */}
      <AnimatePresence>
        {hint && (
          <m.div
            className="ed-hint"
            role="status"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: { ...SPRING.pop, delay: 0.5 } }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
          >
            <HandSwipeRight weight="fill" />
            Drag the ground to look round · pinch to come closer
          </m.div>
        )}
      </AnimatePresence>

      {/* a piece from the drawer: in the room where it will stand, bought there or sent back */}
      {ghost && ghost.phase === 'fly' && <Fly src={pieceUrl(ghost.type)} from={ghost.from} to={spot} onLanded={() => setGhost((g) => (g ? { ...g, phase: 'ask' } : g))} />}
      <AnimatePresence>
        {ghost && ghost.phase !== 'fly' && (
          <m.div
            key={ghost.type}
            className={`ed-ghost${ghost.phase === 'bought' ? ' bought' : ''}`}
            style={{ left: spot.x, top: spot.y }}
            initial={still ? false : { scale: 1.1 }}
            animate={{ scale: 1 }}
            exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.16 } }}
            transition={SPRING.pop}
          >
            <img src={pieceUrl(ghost.type)} alt="" draggable={false} />
            {ghost.phase === 'ask' ? (
              <m.span className="ed-ask" variants={POP} initial="hidden" animate="show">
                <m.button className="ed-round small" aria-label="Send it back" {...PRESS} onClick={() => setGhost(null)}>
                  <X weight="bold" />
                </m.button>
                <m.button
                  className="btn small ed-buy"
                  {...SINK}
                  onClick={(e) => {
                    if (coins.to < PIECES[ghost.type].price) return nope(e.currentTarget)
                    spend(PIECES[ghost.type].price)
                    setUndo(true)
                    setGhost({ ...ghost, phase: 'bought' })
                  }}
                >
                  Buy ·{' '}
                  <span className="farm-coins">
                    <img src={art('coin')} alt="" />
                    {PIECES[ghost.type].price}
                  </span>
                </m.button>
              </m.span>
            ) : (
              <m.i className="ed-mark-on" variants={POP} initial="hidden" animate="show">
                <ArrowsOutCardinal weight="bold" />
              </m.i>
            )}
          </m.div>
        )}
      </AnimatePresence>

      {/* the card: one line, or the thing picked, or the meadow asked; in the house the drawer takes its place */}
      <AnimatePresence mode="wait">
        {drawer ? (
          <m.div
            key="drawer"
            className="ed-drawer"
            role="dialog"
            aria-label="Furniture"
            initial={room.way === 'sideways' ? { x: '105%' } : { y: '105%' }}
            animate={{ x: 0, y: 0, transition: SPRING.sheet }}
            exit={room.way === 'sideways' ? { x: '105%', transition: { duration: 0.2 } } : { y: '105%', transition: { duration: 0.2 } }}
          >
            <div className="ed-drawer-head">
              <img className="ed-drawer-pic" src={art('shopping-bags')} alt="" />
              <h3>Furniture</h3>
              <span className="ed-gap" />
              <m.button className="ed-round" aria-label="Close the shop" {...PRESS} onClick={() => setDrawer(false)}>
                <X weight="bold" />
              </m.button>
            </div>
            <div className="ed-groups segmented" role="tablist" aria-label="Kinds">
              {GROUPS.map((g) => (
                <button key={g.id} role="tab" aria-selected={g.id === group} className={g.id === group ? 'on' : ''} onClick={() => setGroup(g.id)}>
                  {g.name}
                </button>
              ))}
            </div>
            <m.div className="ed-shelf" key={group} initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.035 } } }}>
              {PIECE_TYPES.filter((t) => PIECES[t].price > 0 && PIECES[t].group === group).map((t) => (
                <m.button
                  key={t}
                  className={`ed-tile${coins.to < PIECES[t].price ? ' short' : ''}`}
                  variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: SPRING.pop } }}
                  {...SINK}
                  aria-label={`${PIECES[t].name} · ${PIECES[t].price} coins`}
                  onClick={(e) => {
                    if (ghost && ghost.phase !== 'bought') return nope(e.currentTarget)
                    const from = e.currentTarget.querySelector('img')!.getBoundingClientRect()
                    setGhost({ type: t, from, phase: still ? 'ask' : 'fly' })
                  }}
                >
                  <img src={pieceUrl(t)} alt="" draggable={false} />
                  <span className="ed-tile-name">{PIECES[t].name}</span>
                  <span className="ed-price">
                    <img src={art('coin')} alt="" />
                    {PIECES[t].price}
                  </span>
                </m.button>
              ))}
            </m.div>
          </m.div>
        ) : (
          <m.div
            key="card"
            className="ed-card"
            role="region"
            aria-label={farm ? 'Edit the farm' : 'Decorate the house'}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1, transition: SPRING.sheet }}
            exit={{ y: 40, opacity: 0, transition: { duration: 0.16 } }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {mw ? (
                <m.div key={`meadow-${mw.id}`} className="ed-card-in" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SPRING.pop}>
                  <div className="ed-row">
                    <img className={`ed-pic${mw.lock !== null ? ' locked' : ''}`} src={iconUrl('wheat')} alt="" />
                    <div className="ed-words">
                      <h3>{mw.name}</h3>
                      <p>{mw.lock !== null ? 'Room beyond the hedge, once the farm gets there.' : 'Twelve metres of open ground beyond the hedge.'}</p>
                    </div>
                  </div>
                  <div className="ed-foot-row">
                    <m.button className="btn soft" {...SINK} onClick={() => setMeadow(null)}>
                      Cancel
                    </m.button>
                    {mw.lock !== null ? (
                      <LockTag big level={mw.lock} words={`Opens at level ${mw.lock}`} />
                    ) : (
                      <m.button
                        className="btn ed-action"
                        disabled={coins.to < mw.price}
                        {...SINK}
                        onClick={(e) => {
                          did(e.currentTarget)
                          spend(mw.price)
                          setBought((b) => [...b, mw.id])
                          setMeadow(null)
                        }}
                      >
                        {coins.to < mw.price ? (
                          `Needs ${mw.price - coins.to} more`
                        ) : (
                          <>
                            Buy ·{' '}
                            <span className="farm-coins">
                              <img src={art('coin')} alt="" />
                              {mw.price}
                            </span>
                          </>
                        )}
                      </m.button>
                    )}
                  </div>
                </m.div>
              ) : farm && picked ? (
                <m.div key={`picked-${picked}`} className="ed-card-in" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SPRING.pop}>
                  <div className="ed-row">
                    <div className="ed-words">
                      <h3>{placeName(picked)}</h3>
                      <p className={fit.dragging ? (fit.ok ? 'ok' : 'bad') : fit.ok ? '' : 'bad'}>
                        {fit.dragging ? (fit.ok ? 'Let go to put it here' : fit.reason) : fit.ok ? 'Drag it to a free spot' : `${fit.reason}: back where it was`}
                      </p>
                    </div>
                    <m.button className="ed-round" aria-label="Put it down" {...PRESS} onClick={() => setPicked(null)}>
                      <Check weight="bold" />
                    </m.button>
                  </div>
                  <div className="ed-acts">
                    <m.button className="btn soft small" {...SINK}>
                      <ArrowClockwise weight="bold" /> Turn
                    </m.button>
                    <m.button className="btn soft small" {...SINK}>
                      <ArrowUUpLeft weight="bold" /> First spot
                    </m.button>
                  </div>
                </m.div>
              ) : !farm && piece ? (
                <m.div key={`piece-${piece}`} className="ed-card-in" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SPRING.pop}>
                  <div className="ed-row">
                    <img className="ed-pic" src={pieceUrl(piece)} alt="" />
                    <div className="ed-words">
                      <h3>{PIECES[piece].name}</h3>
                      <p>Drag it to move it</p>
                    </div>
                    <m.button className="ed-round" aria-label="Put it down" {...PRESS} onClick={() => setPiece(null)}>
                      <Check weight="bold" />
                    </m.button>
                  </div>
                  <div className="ed-acts">
                    <m.button className="btn soft small" {...SINK} onClick={() => setUndo(true)}>
                      <ArrowClockwise weight="bold" /> Turn
                    </m.button>
                    <m.button
                      className="btn soft small"
                      {...SINK}
                      onClick={() => {
                        setUndo(true)
                        setPiece(null)
                      }}
                    >
                      <img src={art('package')} alt="" /> Put away
                    </m.button>
                  </div>
                </m.div>
              ) : (
                <m.div key="idle" className="ed-card-in" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SPRING.pop}>
                  <div className="ed-row">
                    {farm ? (
                      <div className="ed-words">
                        <h3>Edit the farm</h3>
                        <p>
                          Drag what wears{' '}
                          <i className="ed-mark-inline">
                            <ArrowsOutCardinal weight="bold" />
                          </i>
                        </p>
                      </div>
                    ) : (
                      <div className="ed-tabs segmented" role="tablist" aria-label="Decorate">
                        {[
                          { id: 'things', name: 'Things', G: Couch },
                          { id: 'walls', name: 'Walls', G: PaintRoller },
                          { id: 'floor', name: 'Floor', G: SquaresFour },
                        ].map(({ id, name, G }) => (
                          <button key={id} role="tab" aria-selected={id === 'things'} className={id === 'things' ? 'on' : ''}>
                            <G weight="bold" /> {name}
                          </button>
                        ))}
                      </div>
                    )}
                    <m.button className="btn soft ed-shop" aria-label={farm ? 'Shop: decoration and fruit trees' : 'Shop'} {...SINK} onClick={() => !farm && setDrawer(true)}>
                      <img src={art('shopping-bags')} alt="" />
                    </m.button>
                  </div>
                  {farm && Object.values(s.stored).some((n) => (n ?? 0) > 0) && (
                    <div className="ed-stored" role="group" aria-label="In your store: tap one to put it down">
                      <img className="ed-box" src={art('package')} alt="" />
                      {(Object.keys(s.stored) as ShopKind[]).map((k) => (
                        <m.button key={k} className="ed-stored-piece" aria-label={`${SHOP[k].name} (${s.stored[k]}): put it down`} {...SINK}>
                          <span className="item-pic">
                            <img className="art" src={shopArtUrl(k)} alt="" draggable={false} />
                            <b className="qty">{s.stored[k]}</b>
                          </span>
                        </m.button>
                      ))}
                    </div>
                  )}
                </m.div>
              )}
            </AnimatePresence>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}
