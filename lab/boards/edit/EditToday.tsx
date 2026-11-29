import { AnimatePresence } from 'motion/react'
import { useEffect, useState } from 'react'
import { SHOP, type ShopKind } from '../../../src/farm/decor'
import { shopArtUrl } from '../../../src/farm/icons'
import { PIECES, PIECE_TYPES, type PieceDef, type PieceType } from '../../../src/home/catalogue'
import { pieceUrl } from '../../../src/home/pictures'
import { art } from '../../../src/ui/art'
import { ArrowUUpLeft, Couch, PaintRoller, SquaresFour } from '../../../src/ui/glyphs'
import { LockTag } from '../../../src/ui/LockTag'
import { Coins, Shell } from '../../../src/ui/Shell'
import { Behind } from '../animal-tools/parts'
import { MEADOW_IDS, MEADOWS_AT, meadowOf, placeName, useRoom, type EditState } from './data'
import { Back, DragPlace, type Fit } from './parts'
import './EditToday.css'

// Today: the edit mode and decorating as the game draws them (src/farm/EditPanel.tsx, EditMode.tsx's meadow labels,
// src/home/DecoratePanel.tsx, FurnitureShop.tsx; their rules in src/styles.css, "the farm's edit mode"), over stills of
// the game: Done where the menu was, a card along the bottom that says what to do in three lines, the meadows' labels
// where the game puts them (cut at the screen's edges), on the farm the dashboard at the top; in the house Undo, two
// rows of buttons, no coins; the furniture shop a sheet over the room. A picked place drags with its outline green or
// red, as the game's does.

const GROUPS: { id: PieceDef['group']; name: string }[] = [
  { id: 'seating', name: 'Seating' },
  { id: 'tables', name: 'Tables' },
  { id: 'storage', name: 'Storage' },
  { id: 'beds', name: 'Beds' },
  { id: 'plants', name: 'Plants' },
  { id: 'rugs', name: 'Rugs' },
  { id: 'walls', name: 'On the walls' },
]
const ROOMS = ['Living', 'Studio', 'Kitchen', 'Bedroom']
const metres = (n: number) => `${Math.round(n * 10) / 10} m`

function Stored({ stored }: { stored: EditState['stored'] }) {
  const kinds = (Object.keys(stored) as ShopKind[]).filter((k) => (stored[k] ?? 0) > 0)
  if (!kinds.length) return null
  return (
    <div className="deco-stored" role="group" aria-label="In your store: tap one to put it down">
      <img className="deco-box" src={art('package')} alt="" />
      {kinds.map((kind) => (
        <button key={kind} className="deco-stored-piece" aria-label={`${SHOP[kind].name} (${stored[kind]}): put it down`}>
          <span className="item-pic">
            <img className="art" src={shopArtUrl(kind)} alt="" draggable={false} />
            <b className="qty">{stored[kind]}</b>
          </span>
        </button>
      ))}
    </div>
  )
}

function FarmCard({ s, fit }: { s: EditState; fit: Fit }) {
  if (s.picked) {
    const line = fit.dragging ? (
      fit.ok ? (
        <p className="fit-ok">It fits here — let go to put it down.</p>
      ) : (
        <p className="fit-bad">{fit.reason}</p>
      )
    ) : !fit.ok ? (
      <p className="fit-bad">{fit.reason}</p>
    ) : (
      <p>Drag it to a free spot: its outline turns green where it fits.</p>
    )
    return (
      <>
        <h3>{placeName(s.picked)}</h3>
        {line}
        <div className="edit-actions">
          <button className="btn soft small">↻ Turn</button>
          <button className="btn soft small">Back to its first spot</button>
        </div>
      </>
    )
  }
  return (
    <>
      <div className="deco-head">
        <div>
          <h3>Edit the farm</h3>
          <p>Drag anything to a free spot. Tap a meadow beyond the hedge to buy it.</p>
        </div>
        <button className="btn soft deco-shop" aria-label="Shop: decoration and fruit trees">
          <img className="edit-coin" src={art('shopping-bags')} alt="" />
        </button>
      </div>
      <Stored stored={s.stored} />
      <p className="edit-how">Drag the ground to look round · pinch to come closer</p>
    </>
  )
}

function Meadows({ s, room }: { s: EditState; room: ReturnType<typeof useRoom> }) {
  return (
    <>
      {MEADOW_IDS.map((id) => {
        const mw = meadowOf(id, s.level)
        const p = room.at(MEADOWS_AT[id][room.way].x, MEADOWS_AT[id][room.way].y)
        return (
          <div key={id} className="v-edit-today-at" style={{ left: p.x, top: p.y }}>
            <button className={`edit-sale${mw.open ? '' : ' locked'}`}>
              <strong>{mw.name}</strong>
              {mw.lock !== null ? <LockTag level={mw.lock} /> : <span>{mw.open ? `${mw.price} coins` : 'not yet'}</span>}
            </button>
          </div>
        )
      })}
    </>
  )
}

function BuyPiece({ s, type, onBack, onBuy }: { s: EditState; type: PieceType; onBack: () => void; onBuy: () => void }) {
  const def = PIECES[type]
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setArmed(true), 450)
    return () => clearTimeout(t)
  }, [])
  return (
    <Shell
      title={def.name}
      art={pieceUrl(type)}
      sub={
        <span className="tag">
          <img src={art('coin')} alt="" />
          {s.coins}
        </span>
      }
      onClose={onBack}
    >
      <div className="farm-shop-tags">
        <span className="tag">
          {metres(def.size[0])} × {metres(def.size[2])}
        </span>
      </div>
      <p className="farm-line">It goes in the room you are looking at, ready to drag.</p>
      <div className="farm-confirm">
        <button className="btn soft" onClick={onBack}>
          Cancel
        </button>
        <button className={`btn farm-buy${armed ? '' : ' arming'}`} aria-disabled={!armed} onClick={() => armed && onBuy()}>
          Buy · <Coins n={def.price} />
        </button>
      </div>
    </Shell>
  )
}

export function EditToday({ s }: { s: EditState }) {
  const room = useRoom()
  const [fit, setFit] = useState<Fit>({ ok: true, reason: '', dragging: false })
  const [panel, setPanel] = useState<'shop' | PieceType | null>(s.shop ? 'shop' : null)
  const forSale = PIECE_TYPES.filter((t) => PIECES[t].price > 0)
  return (
    <div className="v-edit-today">
      <Back mode={s.mode} room={room} />
      {s.mode === 'farm' ? (
        <>
          <Behind coins={s.coins} level={s.level} />
          <Meadows s={s} room={room} />
          {s.picked && <DragPlace id={s.picked} room={room} onFit={setFit} className={(f) => `v-edit-today-outline${f.dragging ? (f.ok ? ' fits' : ' bad') : ' picked'}`} />}
          <button className="edit-done primary">Done</button>
          <div className="edit-card" role="region" aria-label="Edit the farm">
            <FarmCard s={s} fit={fit} />
          </div>
        </>
      ) : (
        <>
          <button className="edit-done primary">Done</button>
          <button className="btn soft round deco-undo" disabled aria-label="Undo (Ctrl+Z)">
            <ArrowUUpLeft weight="bold" />
          </button>
          {!panel && (
            <div className="edit-card" role="region" aria-label="Decorate the house">
              <div className="deco-head">
                <div className="edit-actions deco-tabs" role="tablist" aria-label="Decorate">
                  {[
                    { id: 'things', name: 'Things', G: Couch },
                    { id: 'walls', name: 'Walls', G: PaintRoller },
                    { id: 'floor', name: 'Floor', G: SquaresFour },
                  ].map(({ id, name, G }) => (
                    <button key={id} role="tab" aria-selected={id === 'things'} className={`btn small ${id === 'things' ? 'leaf' : 'soft'}`}>
                      <G weight="bold" /> {name}
                    </button>
                  ))}
                </div>
                <button className="btn soft deco-shop" aria-label="Shop" onClick={() => setPanel('shop')}>
                  <img className="edit-coin" src={art('shopping-bags')} alt="" />
                </button>
              </div>
              <div className="edit-actions deco-rooms" role="group" aria-label="Rooms">
                {ROOMS.map((r) => (
                  <button key={r} className={`btn small ${r === 'Living' ? 'leaf' : 'soft'}`} aria-pressed={r === 'Living'}>
                    {r}
                  </button>
                ))}
              </div>
              <p className="deco-hint">Tap a piece, a door or a window, then drag it.</p>
            </div>
          )}
          <AnimatePresence>
            {panel === 'shop' && (
              <Shell
                key="shop"
                title="Furniture"
                art={art('shopping-bags')}
                sub={
                  <span className="tag">
                    <img src={art('coin')} alt="" />
                    {s.coins}
                  </span>
                }
                onClose={() => setPanel(null)}
              >
                {GROUPS.map((g) => {
                  const types = forSale.filter((t) => PIECES[t].group === g.id)
                  if (!types.length) return null
                  return (
                    <section key={g.id} className="deco-shop-group">
                      <h3>{g.name}</h3>
                      <div className="farm-grid compact">
                        {types.map((t) => (
                          <button key={t} className="farm-card" onClick={() => setPanel(t)}>
                            <img className="art" src={pieceUrl(t)} alt="" />
                            <span className="farm-card-name">{PIECES[t].name}</span>
                            <span className="farm-card-tags">
                              <span className="tag">
                                <img src={art('coin')} alt="" />
                                {PIECES[t].price}
                              </span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </section>
                  )
                })}
              </Shell>
            )}
            {panel && panel !== 'shop' && <BuyPiece key={panel} s={s} type={panel} onBack={() => setPanel('shop')} onBuy={() => setPanel(null)} />}
          </AnimatePresence>
        </>
      )}
    </div>
  )
}
