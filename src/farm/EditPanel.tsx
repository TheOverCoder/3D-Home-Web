import { useEffect, useState } from 'react'
import { farmSound, uiClick } from '../audio/sound'
import { coarsePointer } from '../lib/device'
import { useHome } from '../store'
import { art } from '../ui/art'
import { coinSum, coinWords } from '../ui/coinSum'
import { LockTag } from '../ui/LockTag'
import { PriceButton } from '../ui/PriceButton'
import { CaretDown, CaretLeft, CaretRight, CaretUp } from '../ui/glyphs'
import { DECOR_PAINTS, SHOP, type ShopKind } from './decor'
import { putDown } from './DecorShop'
import { step, thingOf, turn, useEdit } from './edit'
import { shopArtUrl } from './icons'
import { PARCELS, PLACES, bedHome, canBuyParcel, isPlant, samePlacement, type ParcelId, type PlaceId, type Thing } from './layout'
import { buyLand, farm, lockOf, paintDecor, plantOf, sendBedHome, sendHome, stockOf, storeDecor, useFarm } from './state'

// The edit mode's controls on the screen (it opens from the top corner's menu, src/ui/HudMode.tsx, or B): while it is open a
// card along the bottom that says what to do, or about what is picked — turn a place, a bed or a piece of decoration,
// send it back to where it started or put a piece away into the farm's store, buy a field — with the shop (the bag:
// decoration and fruit plants, src/farm/DecorShop.tsx) and what waits in the store to be put down; and a Done button
// where the settings were.

function PlaceCard({ id }: { id: PlaceId }) {
  useFarm(() => farm.layout.places[id])
  const drag = useEdit((s) => (s.drag?.id === id ? s.drag : null))
  const note = useEdit((s) => s.note)
  const def = PLACES[id]
  const atHome = samePlacement(farm.layout.places[id], def.home)
  let status = <p>Drag it to a free spot, or move it with the arrows.</p>
  if (drag) status = drag.fit.ok ? <p className="fit-ok">It fits here — let go to put it down.</p> : <p className="fit-bad">{drag.fit.reason}</p>
  else if (note) status = <p className="fit-bad">{note}</p>
  return (
    <>
      <h3>{def.name}</h3>
      {status}
      <div className="edit-actions">
        <TurnButton onTurn={() => turn(id)} />
        <Steps thing={{ kind: 'place', id }} />
        {!atHome && (
          <button
            className="btn soft small"
            onClick={() => {
              uiClick()
              const fit = sendHome(id)
              useEdit.getState().setNote(fit.ok ? null : `Its first spot is taken: ${fit.reason?.toLowerCase()}`)
            }}
          >
            Back to its first spot
          </button>
        )}
      </div>
    </>
  )
}

/** What the drag says: green where it fits, red and why where it does not. */
function useFitLine(key: string, idle: string) {
  const drag = useEdit((s) => (s.drag?.id === key ? s.drag : null))
  const note = useEdit((s) => s.note)
  if (drag) return drag.fit.ok ? <p className="fit-ok">It fits here — let go to put it down.</p> : <p className="fit-bad">{drag.fit.reason}</p>
  if (note) return <p className="fit-bad">{note}</p>
  return <p>{idle}</p>
}

/** The four ways a step goes: the arrow, the key, and which way that is on the ground (the view's top is −z). */
const STEPS = [
  { Glyph: CaretLeft, key: 'ArrowLeft', say: 'left', dx: -1, dz: 0 },
  { Glyph: CaretUp, key: 'ArrowUp', say: 'up', dx: 0, dz: -1 },
  { Glyph: CaretDown, key: 'ArrowDown', say: 'down', dx: 0, dz: 1 },
  { Glyph: CaretRight, key: 'ArrowRight', say: 'right', dx: 1, dz: 0 },
] as const

/** Moves what is picked without dragging: an arrow a step (src/farm/edit.ts, `step`; the arrow keys do the same). */
const Steps = ({ thing }: { thing: Thing }) => (
  <div className="edit-steps" role="group" aria-label="Move it a step">
    {STEPS.map(({ Glyph, say, dx, dz }) => (
      <button
        key={say}
        className="btn soft small"
        aria-label={`Move it ${say}`}
        onClick={() => {
          if (step(thing, dx, dz).ok) uiClick()
        }}
      >
        <Glyph weight="bold" />
      </button>
    ))}
  </div>
)

const TurnButton = ({ onTurn }: { onTurn: () => void }) => (
  <button
    className="btn soft small"
    onClick={() => {
      uiClick()
      onTurn()
    }}
  >
    ↻ Turn{!coarsePointer && <kbd>R</kbd>}
  </button>
)

function BedCard({ index }: { index: number }) {
  useFarm(() => farm.layout.beds[index])
  const status = useFitLine(`bed-${index}`, 'Drag it to a free spot, what grows in it and all.')
  const atHome = samePlacement(farm.layout.beds[index], bedHome(index))
  return (
    <>
      <h3>Raised bed</h3>
      {status}
      <div className="edit-actions">
        <TurnButton onTurn={() => turn({ kind: 'bed', index })} />
        <Steps thing={{ kind: 'bed', index }} />
        {!atHome && (
          <button
            className="btn soft small"
            onClick={() => {
              uiClick()
              const fit = sendBedHome(index)
              useEdit.getState().setNote(fit.ok ? null : `Its first spot is taken: ${fit.reason?.toLowerCase()}`)
            }}
          >
            Back to its first spot
          </button>
        )}
      </div>
    </>
  )
}

/** Puts a piece away into the farm's store: the pick goes, or the card says why it stays. */
function putAway(id: number) {
  const fit = storeDecor(id)
  if (fit.ok) {
    uiClick()
    useEdit.getState().pick(null)
  } else useEdit.getState().setNote(fit.reason ?? null)
}

/** A painted kind's colours (mission 02 c9): as it was made, or one of the paints; free, no XP, and Undo paints back
 *  the look it had when picked. */
function Paints({ id, was }: { id: number; was: string | null }) {
  useFarm((s) => s.rev)
  const d = farm.layout.decor.find((x) => x.id === id)
  if (!d) return null
  const now = d.look ?? null
  const paint = (look: string | null) => {
    if (paintDecor(id, look)) uiClick()
  }
  return (
    <>
      <div className="deco-swatches" role="group" aria-label={`Paint the ${SHOP[d.kind].name.toLowerCase()}`}>
        <button className="deco-swatch deco-as-made" aria-pressed={now === null} aria-label="As it was made" title="As it was made" onClick={() => paint(null)}>
          <img src={shopArtUrl(d.kind)} alt="" />
        </button>
        {DECOR_PAINTS.map((p) => (
          <button key={p.id} className="deco-swatch" style={{ background: p.hex }} aria-pressed={now === p.id} aria-label={p.name} title={p.name} onClick={() => paint(p.id)} />
        ))}
      </div>
      {now !== was && (
        <button className="btn soft small deco-undo-paint" onClick={() => paint(was)}>
          Undo
        </button>
      )}
    </>
  )
}

function DecorCard({ id }: { id: number }) {
  useFarm((s) => s.rev)
  const d = farm.layout.decor.find((x) => x.id === id)
  const status = useFitLine(`decor-${id}`, 'Drag it to a free spot.')
  // the paint's row, open while the chip is pressed; the look it had when picked (Undo's)
  const [painting, setPainting] = useState<{ id: number; was: string | null } | null>(null)
  if (!d) return null
  const open = painting?.id === id ? painting : null
  const plant = plantOf(id)
  const fruit = plant ? stockOf(plant.kind, plant.index) : 0
  return (
    <>
      <div className="deco-head">
        <img className="decor-pic" src={shopArtUrl(d.kind)} alt="" />
        <div>
          <h3>{SHOP[d.kind].name}</h3>
          {status}
        </div>
      </div>
      <div className="edit-actions">
        <TurnButton onTurn={() => turn({ kind: 'decor', id })} />
        <Steps thing={{ kind: 'decor', id }} />
        <button className="btn soft small" onClick={() => putAway(id)}>
          Put away{isPlant(d.kind) && fruit > 0 ? ' · picks its fruit' : ''}
          {!coarsePointer && <kbd>Del</kbd>}
        </button>
        {SHOP[d.kind].paint && (
          <button
            className={`btn small deco-paint ${open ? 'leaf' : 'soft'}`}
            aria-pressed={!!open}
            onClick={() => {
              uiClick()
              setPainting(open ? null : { id, was: d.look ?? null })
            }}
          >
            <img src={art('artist-palette')} alt="" />
            Paint
          </button>
        )}
      </div>
      {open && <Paints id={id} was={open.was} />}
    </>
  )
}

/** What waits in the farm's store: tap one to put it down in view. */
function Stored() {
  useFarm((s) => s.rev)
  const kinds = (Object.keys(farm.layout.stored) as ShopKind[]).filter((k) => farm.layout.stored[k] > 0)
  if (!kinds.length) return null
  return (
    <div className="deco-stored" role="group" aria-label="In your store: tap one to put it down">
      <img className="deco-box" src={art('package')} alt="" />
      {kinds.map((kind) => (
        <button
          key={kind}
          className="deco-stored-piece"
          aria-label={`${SHOP[kind].name} (${farm.layout.stored[kind]}): put it down`}
          title={SHOP[kind].name}
          onClick={() => {
            uiClick()
            putDown(kind)
          }}
        >
          <span className="item-pic">
            <img className="art" src={shopArtUrl(kind)} alt="" draggable={false} />
            <b className="qty">{farm.layout.stored[kind]}</b>
          </span>
        </button>
      ))}
    </div>
  )
}

/** The bag that opens the shop (decoration, fruit plants, the machines). */
const ShopButton = () => (
  <button
    className="btn soft deco-shop"
    aria-label="Shop: decoration, fruit trees and machines"
    onClick={() => {
      uiClick()
      useHome.getState().openPanel({ kind: 'decor-shop', tab: 'decor' })
    }}
  >
    <img className="edit-coin" src={art('shopping-bags')} alt="" />
    Shop
  </button>
)

function ParcelCard({ id }: { id: ParcelId }) {
  useFarm((s) => s.rev)
  const def = PARCELS[id]
  const owned = farm.layout.land.includes(id)
  // (not open yet at the farm's level: the level it opens at, and no Buy)
  const lock = lockOf(`parcel:${id}`)
  const open = canBuyParcel(farm.layout, id) && lock === null
  const afford = farm.coins >= def.price
  const first = def.after?.map((a) => PARCELS[a].name.toLowerCase()).join(' or the ')
  return (
    <>
      <h3>{def.name}</h3>
      {owned ? (
        <p className="fit-ok">It is yours: move things onto it.</p>
      ) : lock !== null ? (
        <p className="edit-lock">
          <LockTag level={lock} words={`Opens at level ${lock}`} /> Room beyond the hedge, once the farm gets there.
        </p>
      ) : !open ? (
        <p>Next to land you have not got yet: buy the {first} first.</p>
      ) : (
        <p>Twelve metres of open ground beyond the hedge: room to move things onto. The hedge and the woods move out round it.</p>
      )}
      {!owned && open && (
        <div className="edit-actions">
          <PriceButton
            className="btn small edit-buy"
            words="Buy · "
            price={def.price}
            coins={farm.coins}
            name={`Buy the ${def.name.toLowerCase()} for ${coinWords(def.price)}`}
            onPress={() => {
              if (buyLand(id)) {
                farmSound('build', 0, 1)
                useEdit.getState().pick(null)
              }
            }}
          />
          {!afford && <span className="edit-short">You have {coinSum(farm.coins)}</span>}
        </div>
      )}
    </>
  )
}

/** The edit mode's card and its Done button (Esc or B leaves too). */
export function EditPanel() {
  const editing = useHome((s) => s.editing)
  const picked = useEdit((s) => s.picked)
  const note = useEdit((s) => s.note)
  // R turns what is picked, the arrows move it a step; Delete puts a piece of decoration away
  useEffect(() => {
    if (!editing) return
    const onKey = (e: KeyboardEvent) => {
      const p = useEdit.getState().picked
      if (e.repeat || !p || useHome.getState().panel) return
      const way = STEPS.find((s) => s.key === e.code)
      const thing = thingOf(p)
      if (way && thing) {
        e.preventDefault()
        if (step(thing, way.dx, way.dz).ok) uiClick()
      } else if (e.code === 'KeyR' && p.kind !== 'parcel') {
        uiClick()
        turn(p.kind === 'place' ? p.id : p.kind === 'bed' ? { kind: 'bed', index: p.index } : { kind: 'decor', id: p.id })
      } else if ((e.code === 'Delete' || e.code === 'Backspace') && p.kind === 'decor') putAway(p.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing])
  if (!editing) return null
  return (
    <>
      <button className="edit-done primary" onClick={() => useHome.getState().setEditing(false)}>
        Done{!coarsePointer && <kbd>B</kbd>}
      </button>
      <div className="edit-card" role="region" aria-label="Edit the farm">
        {picked?.kind === 'place' ? (
          <PlaceCard id={picked.id} />
        ) : picked?.kind === 'parcel' ? (
          <ParcelCard id={picked.id} />
        ) : picked?.kind === 'bed' ? (
          <BedCard index={picked.index} />
        ) : picked?.kind === 'decor' ? (
          <DecorCard id={picked.id} />
        ) : (
          <>
            <div className="deco-head">
              <div>
                <h3>Edit the farm</h3>
                {note ? <p className="fit-bad">{note}</p> : <p>Drag anything to a free spot. Tap a meadow beyond the hedge to buy it.</p>}
              </div>
              <ShopButton />
            </div>
            <Stored />
            <p className="edit-how">{coarsePointer ? 'Drag the ground to look round · pinch to come closer' : 'Drag the ground to look round · scroll to come closer · R turns what you picked'}</p>
          </>
        )}
      </div>
    </>
  )
}
