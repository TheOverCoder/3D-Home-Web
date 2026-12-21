import { useEffect, useState, type ReactNode } from 'react'
import { farmSound, uiClick } from '../audio/sound'
import { buyShop } from '../film/films'
import { playGesture } from '../lib/gestures'
import { useHome } from '../store'
import { GoodPic } from '../ui/GoodPic'
import { ItemPic } from '../ui/ItemPic'
import { Coins, Purse, Shell, useArmed } from '../ui/Sheet'
import { PanelSheet } from '../ui/PanelSheet'
import { art } from '../ui/art'
import { coinSum } from '../ui/coinSum'
import { Check, Clock, Minus, Plus, Users } from '../ui/glyphs'
import { ITEMS, LADDERS, MANAGER, SELLABLE, SHOP, count, produceById, type ProduceId } from './data'
import { SELLING, buyChance, ladderPrice, managerPay, managerPct, placesOpen, sellingAt, shoppersAtOnce, snapPct, unitPrice } from './market'
import { PLATE_WORDS, plateOf, type Plate } from './marketPlates'
import { iconUrl } from './icons'
import { priceOf } from './prices'
import { ContractorLink, KeepTag } from './ContractorPanel'
import { LadderRow } from './Ladder'
import {
  clockText,
  emptyPlace,
  farm,
  fillFree,
  freePlan,
  holdsNow,
  ladderLevel,
  ladderMaxed,
  ladderOpen,
  orderAt,
  sellAllToManager,
  sellToManager,
  setPlaceGood,
  setPlacePrice,
  stockShelves,
  stockShort,
  useFarm,
} from './state'

// The supermarket's panels: the manager's (what he pays for each good you have, his rate and its ladder, buying the
// shop), your shop's computer once it is yours (one press that stocks every place that is short and one that sets up
// the free ones; each place on the shelves with its good, how many, its price and how it sells; the next place's
// price tag; the shop's ladders), one place's card (everything about the place where you stand: what it sells — a tap
// on a good sets and stocks it —, how many are on it and in the stores, its price and what that price does), and the
// card that asks before the shop is bought. The manager's and the
// shop's are panels of the one sheet (src/ui/PanelSheet.tsx: as tall as the sheet may stand, its list scrolling in it);
// the place's and the buying's are cards (Shell).

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
/** A chance as a whole percent. */
const percent = (p: number) => `${Math.round(p * 100)}%`

/** How many of a good the open orders (the special one too) still want (what is not in yet). */
function ordersWant(good: ProduceId) {
  let n = 0
  for (let k = 0; k < farm.orders.length; k++) for (const l of orderAt(k)?.lines ?? []) if (l.good === good) n += Math.max(0, l.want - l.have)
  for (const l of farm.special.order?.lines ?? []) if (l.good === good) n += Math.max(0, l.want - l.have)
  return n
}

/** One good the manager buys: how many you have, what the orders still want of it, and Sell (the whole stack). */
function ManagerRow({ id, pct }: { id: ProduceId; pct: number }) {
  const have = farm.inv[id]
  const pay = managerPay(priceOf(id), have, pct)
  const want = ordersWant(id)
  return (
    <div className="farm-buyer">
      <GoodPic good={id} count={have} className="farm-want" />
      <div className="farm-buyer-body">
        <strong>{cap(produceById(id).plural)}</strong>
        {want > 0 && (
          <span>
            <KeepTag pic={art('clipboard')} have={have} need={want} title={`The orders still want ${count(id, want)}`} />
          </span>
        )}
      </div>
      <div className="farm-buyer-actions">
        <button
          className="btn leaf small"
          disabled={pay <= 0}
          onClick={() => {
            if (sellToManager(id)) playGesture('interact')
          }}
          aria-label={`Sell ${count(id, have)} for ${coinSum(pay)} coins`}
        >
          Sell <Coins n={pay} />
        </button>
      </div>
    </div>
  )
}

/** Buying the shop, shown from the first visit: what it waits for (his best rate, the coins), each as a chip as the
 *  silo's next level shows its materials; its price opens the card once his rate is at its top. */
function ShopRow() {
  const openPanel = useHome((s) => s.openPanel)
  const owned = farm.market.owned
  const top = ladderMaxed('rate')
  const price = MANAGER.shopPrice
  return (
    <div className="farm-upgrade market-buy-row">
      <div className="farm-upgrade-head">
        <img className="art" src={art('convenience-store')} alt="" />
        <strong>Buy the shop</strong>
      </div>
      {owned ? (
        <span className="tag ok">
          <Check weight="bold" />
          Yours
        </span>
      ) : (
        <div className="farm-needs">
          <span className={`tag ${top ? 'ok' : 'short'}`} title="He sells once he pays his best rate">
            {top && <Check weight="bold" />}
            {LADDERS.rate.say(LADDERS.rate.levels)}
          </span>
          <KeepTag pic={art('coin')} have={farm.coins} need={price} title={`It costs ${coinSum(price)} coins`} />
        </div>
      )}
      <button
        className="btn small farm-upgrade-go"
        disabled={owned || !top}
        onClick={() => openPanel({ kind: 'market-buy' })}
        aria-label={owned ? 'The shop is yours' : `Buy the shop for ${coinSum(price)} coins`}
      >
        {owned ? <Check weight="bold" /> : <Coins n={price} />}
      </button>
    </div>
  )
}

/** The manager: Sell each good (the whole stack) at his rate, Sell all, his rate's ladder, and buying the shop. */
export function ManagerPanel() {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  const armed = useArmed()
  const rate = ladderLevel('rate')
  const pct = managerPct(rate)
  const goods = SELLABLE.filter((id) => farm.inv[id] > 0)
  const all = goods.reduce((n, id) => n + managerPay(priceOf(id), farm.inv[id], pct), 0)
  return (
    <PanelSheet
      label="The manager"
      title="The manager"
      pic={art('office-worker')}
      className="market-panel"
      sub={
        <>
          <Purse />
          <span className="tag" title="What he pays of a good's price">
            {LADDERS.rate.say(rate)}
          </span>
        </>
      }
      onClose={close}
    >
      <div className="market-body">
        <div className="farm-list">
          {goods.map((id) => (
            <ManagerRow key={id} id={id} pct={pct} />
          ))}
          {!goods.length && <p className="farm-empty">Nothing to sell — harvest, collect, bake.</p>}
        </div>
        <button
          className={`primary market-sell-all${armed ? '' : ' arming'}`}
          disabled={all <= 0}
          aria-disabled={!armed}
          onClick={() => {
            if (armed && sellAllToManager()) playGesture('interact')
          }}
        >
          {all > 0 ? (
            <>
              Sell all · <Coins n={all} />
            </>
          ) : (
            'Nothing he pays for yet'
          )}
        </button>
        {ITEMS.some((id) => farm.inv[id] > 0) && <ContractorLink />}
        <div className="farm-shop market-ladders">
          <LadderRow id="rate" />
        </div>
        <ShopRow />
      </div>
    </PanelSheet>
  )
}

/** The chip that says a place's state: how many of how many while it sells (`long`: in words, on the place's own
 *  card), or that it is sold out or out of its good; a free place's says to choose. */
function PlateChip({ plate, long }: { plate: Plate; long?: boolean }) {
  if (plate.kind === 'stocked')
    return (
      <span className="tag" title="On the shelf">
        {plate.units}/{plate.holds}
        {long ? ' on the shelf' : ''}
      </span>
    )
  // a free place's name already says it is free: its chip says what a tap is for
  if (plate.kind === 'free') return <span className="tag">Choose a good</span>
  return <span className="tag short">{PLATE_WORDS[plate.kind]}</span>
}

/** How a price sells, in words: the chip beside a price. */
function SellsChip({ pct }: { pct: number }) {
  const chance = buyChance(pct, ladderLevel('fame'))
  const how = sellingAt(chance)
  return (
    <span className={`tag market-sells ${how}`} title={`${percent(chance)} of the shoppers who see one take it`}>
      {SELLING[how].words}
    </span>
  )
}

/** One open place on the shelves, as a row: its good, how many of how many (or that it ran out), its price and how it
 *  sells; free, a dashed ring. Tapped, it opens the place's card. */
function PlaceRow({ k }: { k: number }) {
  const openPanel = useHome((s) => s.openPanel)
  const s = farm.market.shelves[k]
  const good = s.good
  const plate = plateOf(s, holdsNow(), good ? farm.inv[good] : 0)
  const name = good ? cap(produceById(good).plural) : PLATE_WORDS.free
  return (
    <button
      className={`market-place${s.units > 0 ? '' : ' empty'}`}
      onClick={() => openPanel({ kind: 'market-place', place: k, from: 'market' })}
      aria-label={good ? `${name}: ${plate.kind === 'stocked' ? `${s.units} of ${plate.holds}` : PLATE_WORDS[plate.kind].toLowerCase()}` : `${name} ${k + 1}`}
    >
      {good ? <ItemPic id={good} /> : <span className="market-slot" aria-hidden="true" />}
      <span className="market-place-text">
        <strong>{name}</strong>
        <span className="market-place-tags">
          <PlateChip plate={plate} />
          {good && (
            <>
              <span className="tag" title="A unit's price">
                <img src={art('coin')} alt="" />
                {coinSum(unitPrice(priceOf(good), s.pct))}
              </span>
              <SellsChip pct={s.pct} />
            </>
          )}
        </span>
      </span>
    </button>
  )
}

/** The two presses that run the shelves from anywhere a shop's panel is open: Stock all (every place short of its own
 *  good, with how many units go up) and, while places are free and goods to spare, Fill the free places. */
function ShelfActions() {
  const short = stockShort()
  const free = freePlan()
  return (
    <div className="market-run">
      <button
        className="primary"
        disabled={short.units <= 0}
        onClick={() => {
          if (!stockShelves()) return
          farmSound('shelf')
          playGesture('interact')
        }}
        aria-label={short.units > 0 ? `Stock all: ${short.units} on ${short.places} ${short.places === 1 ? 'place' : 'places'}` : 'Nothing to stock'}
      >
        {short.units > 0 ? `Stock all · ${short.units}` : 'Nothing to stock'}
      </button>
      {free.length > 0 && (
        <button
          className="btn soft"
          onClick={() => {
            if (!fillFree()) return
            farmSound('shelf')
            playGesture('interact')
          }}
          title="Each free place takes a good you can spare; what your orders want stays"
        >
          Fill {free.length} free
        </button>
      )}
    </div>
  )
}

/** The next place, not open yet: its price tag (the `places` ladder's next step), which opens that ladder's card. */
function ClosedPlace() {
  const openPanel = useHome((s) => s.openPanel)
  if (ladderMaxed('places')) return null
  const k = ladderLevel('places')
  const price = ladderPrice('places', k)
  return (
    <button
      className="market-place closed"
      disabled={!ladderOpen('places')}
      onClick={() => openPanel({ kind: 'ladder', id: 'places', from: { kind: 'market' } })}
      aria-label={`Open place ${placesOpen(k) + 1} for ${coinSum(price)} coins`}
    >
      <span className="market-slot" aria-hidden="true" />
      <span className="market-place-text">
        <strong>{LADDERS.places.name}</strong>
        <span className="market-place-tags">
          <span className="tag">{LADDERS.places.say(k + 1)}</span>
        </span>
      </span>
      <span className="tag market-price">
        <img src={art('coin')} alt="" />
        {coinSum(price)}
      </span>
    </button>
  )
}

/** Your shop's computer: the till, the shoppers (how many at a time, the next visit — or that the shelves are empty),
 *  Stock all and Fill the free places, every open place, the next place's price tag, and the shop's ladders (more
 *  shoppers, a busier shop, then the late ones: deeper shelves, a name in town, a shop assistant). */
export function MarketPanel() {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  // the next visit's countdown ticks on while the panel is open
  const [, setSecond] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setSecond((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [])
  const m = farm.market
  const open = placesOpen(ladderLevel('places'))
  const bare = m.shelves.slice(0, open).every((s) => !s.good || s.units <= 0)
  return (
    <PanelSheet
      label="Your shop"
      title="Your shop"
      pic={art('convenience-store')}
      className="market-panel"
      sub={
        <>
          <span className="tag" title="Coins in the till">
            <img src={art('coin')} alt="" />
            {coinSum(m.till.coins)} in the till
          </span>
          <span className="tag" title="Shoppers at a time">
            <Users weight="bold" />
            {shoppersAtOnce(ladderLevel('group'))} at a time
          </span>
          {bare ? (
            <span className="tag short" title="Nobody comes while the shelves are empty">
              <Clock weight="bold" />
              Shelves empty
            </span>
          ) : (
            <span className="tag" title="The next shoppers">
              <Clock weight="bold" />
              next {clockText(m.nextIn)}
            </span>
          )}
        </>
      }
      onClose={close}
    >
      <div className="market-body">
        <ShelfActions />
        <div className="farm-list market-places">
          {m.shelves.slice(0, open).map((_, k) => (
            <PlaceRow key={k} k={k} />
          ))}
          <ClosedPlace />
        </div>
        <div className="farm-shop market-ladders">
          <LadderRow id="group" />
          <LadderRow id="pace" />
          <LadderRow id="depth" />
          <LadderRow id="fame" />
          <LadderRow id="clerk" />
        </div>
      </div>
    </PanelSheet>
  )
}

/** A − and + pair round what it sets (how many, the price). */
function Stepper({
  label,
  note,
  less,
  more,
  onLess,
  onMore,
  children,
}: {
  label: string
  note?: ReactNode
  less: boolean
  more: boolean
  onLess: () => void
  onMore: () => void
  children: ReactNode
}) {
  return (
    <div className="market-step">
      <span className="market-step-label">
        {label}
        {note}
      </span>
      <div className="market-step-set">
        <button className="btn soft round small" disabled={!less} onClick={onLess} aria-label={`${label}: less`}>
          <Minus weight="bold" />
        </button>
        <span className="market-step-value">{children}</span>
        <button className="btn soft round small" disabled={!more} onClick={onMore} aria-label={`${label}: more`}>
          <Plus weight="bold" />
        </button>
      </div>
    </div>
  )
}

/** One place's card: everything about the place you stand at, and nothing to confirm — each tap does its thing at
 *  once, as a bed's gear does. Its chips say how many are on the shelf (or that it ran out) and how many the stores
 *  hold; a tap on a good makes the place sell it and stocks it in the same press (what was on it goes back); − and +
 *  set the price, which says in words how it sells; Take back clears the place; Fill sets up every free place. Its
 *  foot: Done, and Stock all — every place short of its own good, this one too. Done goes back to the computer when
 *  the card was opened there, and closes it when it was opened at the shelf. */
export function MarketPlacePanel({ place }: { place: number }) {
  useFarm((s) => s.rev)
  const openPanel = useHome((s) => s.openPanel)
  const close = useHome((s) => s.closePanel)
  const from = useHome((s) => (s.panel?.kind === 'market-place' ? s.panel.from : undefined))
  const shelf = farm.market.shelves[place]
  if (!shelf) return null
  const good = shelf.good
  const have = good ? farm.inv[good] : 0
  const plate = plateOf(shelf, holdsNow(), have)
  // what can go up: every good in the silo or the barn, and the place's own even when none is left
  const stock = SELLABLE.filter((id) => farm.inv[id] > 0 || id === good)
  const pct = snapPct(shelf.pct)
  const want = good ? ordersWant(good) : 0
  const short = stockShort()
  const free = freePlan()
  // back to the computer when it was opened there; closed when it was opened at the shelf
  const back = () => (from ? openPanel({ kind: from }) : close())
  const price = (d: number) => {
    setPlacePrice(place, pct + d * SHOP.pct.step)
    uiClick()
  }
  const shelved = () => {
    farmSound('shelf')
    playGesture('interact')
  }
  return (
    <Shell
      title={good ? cap(produceById(good).plural) : PLATE_WORDS.free}
      art={good ? iconUrl(good) : art('convenience-store')}
      className="market-place-card"
      sub={
        <>
          <PlateChip plate={plate} long />
          {good && (
            <span className="tag" title="In the silo or the barn">
              {have} in store
            </span>
          )}
          {good && want > 0 && <KeepTag pic={art('clipboard')} have={have} need={want} title={`The orders still want ${count(good, want)}`} />}
        </>
      }
      foot={{
        cancel: { label: 'Done', onPress: back },
        action:
          short.units > 0
            ? {
                label: `Stock all · ${short.units}`,
                name: `Stock all: ${short.units} on ${short.places} ${short.places === 1 ? 'place' : 'places'}`,
                onPress: () => {
                  if (stockShelves()) shelved()
                },
              }
            : { label: 'Nothing to stock', disabled: true, onPress: () => {} },
      }}
      onClose={close}
    >
      {stock.length ? (
        <div className="market-goods" role="group" aria-label="What this place sells">
          {stock.map((id) => (
            <button
              key={id}
              className="market-good"
              aria-pressed={id === good}
              onClick={() => {
                if (id === good && plate.units >= plate.holds) return
                setPlaceGood(place, id)
                shelved()
              }}
              aria-label={`${cap(produceById(id).plural)}: ${farm.inv[id]} in store`}
              title={cap(produceById(id).plural)}
            >
              <ItemPic id={id} count={farm.inv[id]} />
            </button>
          ))}
        </div>
      ) : (
        <p className="farm-empty">Nothing that sells in the silo or the barn.</p>
      )}
      <Stepper label="Price" note={<SellsChip pct={pct} />} less={pct > SHOP.pct.min} more={pct < SHOP.pct.max} onLess={() => price(-1)} onMore={() => price(1)}>
        {good ? <Coins n={unitPrice(priceOf(good), pct)} /> : <span>{pct}%</span>}
      </Stepper>
      {(good || free.length > 0) && (
        <div className="market-more">
          {good && (
            <button
              className="btn soft small"
              onClick={() => {
                emptyPlace(place)
                uiClick()
              }}
              title="Its units go back into the silo or the barn, and the place is free"
            >
              Take back
            </button>
          )}
          {free.length > 0 && (
            <button
              className="btn soft small"
              onClick={() => {
                if (fillFree()) shelved()
              }}
              title="Each free place takes a good you can spare; what your orders want stays"
            >
              Fill {free.length} free {free.length === 1 ? 'place' : 'places'}
            </button>
          )}
        </div>
      )}
    </Shell>
  )
}

/** The card that asks before the shop is bought: what you get, Cancel, and Buy with its price (it arms after a
 *  moment). Bought, the panel closes and the shop's film plays; the manager waves and walks off, and the computer is
 *  yours. */
export function MarketBuyPanel() {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  const armed = useArmed()
  const price = MANAGER.shopPrice
  const ready = ladderMaxed('rate') && !farm.market.owned
  const afford = ready && farm.coins >= price
  const confirm = () => {
    // (bought, its film plays: src/film/films.ts)
    if (!armed || !buyShop()) return
    playGesture('interact')
    close()
  }
  return (
    <Shell
      title="Buy the shop"
      art={art('convenience-store')}
      sub={<Purse />}
      foot={{
        cancel: { label: 'Cancel', onPress: close },
        action: {
          ...(afford || !ready ? { label: 'Buy', price } : { label: `Needs ${coinSum(price - farm.coins)} more` }),
          disabled: !afford,
          armed,
          onPress: confirm,
        },
      }}
      onClose={close}
    >
      <p className="farm-line">Its shelves and its till become yours.</p>
    </Shell>
  )
}
