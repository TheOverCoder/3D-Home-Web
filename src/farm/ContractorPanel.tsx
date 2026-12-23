import { playGesture } from '../lib/gestures'
import { walkTo } from '../lib/route/walking'
import { useHome } from '../store'
import { ItemPic } from '../ui/ItemPic'
import { PriceButton } from '../ui/PriceButton'
import { Purse, Shell, useArmed } from '../ui/Sheet'
import { art } from '../ui/art'
import { coinSum, coinWords } from '../ui/coinSum'
import { Check, NavigationArrow } from '../ui/glyphs'
import { CONTRACTOR, ITEMS, STORES, STORE_IDS, count, produceById, type ItemId, type ProduceId, type StoreId } from './data'
import { hasToday, hasTodayWords, piecePrice } from './contractor'
import { iconUrl } from './icons'
import { LadderRow } from './Ladder'
import { BACK_WORDS } from './ladderWhy'
import { buyFromContractor, contractorHere, farm, nextStoreLevel, sellToContractor, useFarm } from './state'

// The contractor's panel (his window behind the market): today's pieces, each with its price (a sold one greyed out; one the
// silo's or the barn's next level lacks marked with how many of how many it has);
// what he pays for the building materials you have, each with what the silo's or the barn's next level takes of it;
// his two ladders. And ContractorLink, a way to walk to him from where materials matter.

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

/** What the farm keeps a good for, as the store's needs show it: a picture (the building, the order board) and how
 *  many of how many it takes — green with a tick when you have them, red when short. */
export function KeepTag({ pic, have, need, title }: { pic: string; have: number; need: number; title: string }) {
  const ok = have >= need
  return (
    <span className={`tag keep ${ok ? 'ok' : 'short'}`} title={title} aria-label={`${title}: ${coinSum(have)} of ${coinSum(need)}`}>
      <img src={pic} alt="" />
      {ok && <Check weight="bold" />}
      {coinSum(Math.min(have, need))}/{coinSum(need)}
    </span>
  )
}

/** While he is away (at night): when he is back, as a red chip. */
const AwayTag = () => (
  <span className="tag short">
    <img src={art('sunrise')} alt="" />
    {BACK_WORDS}
  </span>
)

/** The building a material is for (the silo or the barn), and how many of it that building's next level takes. */
function nextNeed(id: ItemId): { store: StoreId; need: number } | null {
  const store = STORE_IDS.find((s) => STORES[s].materials.includes(id))
  const need = store ? (nextStoreLevel(store).needs.find((n) => n.item === id)?.count ?? 0) : 0
  return store && need > 0 ? { store, need } : null
}

/** A material kept for its building's next level, as its picture and how many of how many. */
const NextTag = ({ id, store, need }: { id: ItemId; store: StoreId; need: number }) => (
  <KeepTag pic={iconUrl(store)} have={farm.inv[id]} need={need} title={`The ${STORES[store].name.toLowerCase()}'s next level takes ${count(id, need)}`} />
)

/** One building material you have: how many, what he pays each, what the next level of its building takes, and Sell
 *  (the whole stack). */
function MaterialRow({ id, here }: { id: ItemId; here: boolean }) {
  const have = farm.inv[id]
  const next = nextNeed(id)
  const pay = have * CONTRACTOR.buys
  return (
    <div className="farm-buyer">
      <ItemPic id={id} count={have} className="farm-want" />
      <div className="farm-buyer-body">
        <strong>{cap(produceById(id).plural)}</strong>
        <span>
          <span className="tag">
            <img src={art('coin')} alt="" />
            {coinSum(CONTRACTOR.buys)} each
          </span>
          {next && <NextTag id={id} {...next} />}
        </span>
      </div>
      <div className="farm-buyer-actions">
        <PriceButton
          className="btn leaf small"
          words="Sell "
          price={pay}
          why={here ? null : BACK_WORDS}
          name={`Sell ${count(id, have)} for ${coinWords(pay)}`}
          onPress={() => {
            if (sellToContractor(id)) playGesture('interact')
          }}
        />
      </div>
    </div>
  )
}

/** The contractor's window: today's pieces (buying arms a moment after the panel opens, so the press that opened it
 *  never buys), the materials he buys from you, and his ladders. */
export function ContractorPanel() {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  const armed = useArmed()
  const here = contractorHere()
  // as saved: the farm's tick makes each day's offers (read only here, so drawing never rolls the dice)
  const offers = farm.contractor.offers
  const price = piecePrice(farm.ladders.discount)
  const mats = ITEMS.filter((id) => farm.inv[id] > 0)
  return (
    <Shell
      title="The contractor"
      art={art('construction-worker')}
      sub={
        <>
          <Purse />
          {!here && <AwayTag />}
        </>
      }
      onClose={close}
    >
      <h3 className="market-head">Today</h3>
      <div className="contractor-today">
        {offers.map((o, k) => {
          if (o.sold)
            return (
              <button key={k} className="contractor-piece sold" disabled aria-label={`${cap(produceById(o.item).name)}: sold`}>
                <ItemPic id={o.item} count={1} />
                <span className="tag ok">
                  <Check weight="bold" />
                  Sold
                </span>
              </button>
            )
          // a piece the silo's or the barn's next level still lacks says so, as the goods you should keep do
          const next = nextNeed(o.item)
          const lacks = next !== null && farm.inv[o.item] < next.need
          return (
            <PriceButton
              key={k}
              className="contractor-piece"
              price={price}
              coins={farm.coins}
              why={here ? null : BACK_WORDS}
              armed={armed}
              name={`Buy ${count(o.item, 1)} for ${coinWords(price)}${lacks ? ` (the ${STORES[next.store].name.toLowerCase()} needs it)` : ''}`}
              onPress={() => {
                if (buyFromContractor(k)) playGesture('interact')
              }}
            >
              {(face) => (
                <>
                  <ItemPic id={o.item} count={1} />
                  <span className={`tag${farm.coins < price ? ' short' : ''}`}>{face}</span>
                  {lacks && <NextTag id={o.item} {...next} />}
                </>
              )}
            </PriceButton>
          )
        })}
        {!offers.length && <p className="farm-empty">Nothing yet today.</p>}
      </div>
      <h3 className="market-head">He buys</h3>
      <div className="farm-list">
        {mats.map((id) => (
          <MaterialRow key={id} id={id} here={here} />
        ))}
        {!mats.length && <p className="farm-empty">No building materials to sell.</p>}
      </div>
      <div className="farm-shop market-ladders">
        <LadderRow id="stock" />
        <LadderRow id="discount" />
      </div>
    </Shell>
  )
}

/** A row that walks you to the contractor (the manager's panel, the silo's and the barn's needs): his picture, and Go
 *  there, which closes the panel and walks you to his window, as tapping his mark on the compass does — while he is
 *  there; away, only when he is back. `lacks`: the materials the panel is short of: whether he has any of them today,
 *  so nobody walks there to find out. */
export function ContractorLink({ lacks }: { lacks?: readonly ProduceId[] }) {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  const go = () => {
    close()
    walkTo('farm-contractor')
  }
  const here = contractorHere()
  const has = lacks ? hasToday(farm.contractor.offers, lacks) : []
  return (
    <div className="farm-shop-item contractor-link">
      <img className="art" src={art('construction-worker')} alt="" />
      <div className="farm-shop-text">
        <strong>The contractor</strong>
        <div className="farm-shop-tags">
          {!here ? (
            <AwayTag />
          ) : lacks ? (
            <span className={`tag${has.length ? ' ok' : ''}`}>
              {has.map((id) => (
                // (the words beside it name it, and its own picture among the needs says where it comes from)
                <img key={id} src={iconUrl(id)} alt="" data-face="" />
              ))}
              {hasTodayWords(has)}
            </span>
          ) : (
            <span className="tag">Building materials</span>
          )}
        </div>
      </div>
      {here && (
        <button className="btn small" onClick={go}>
          <NavigationArrow weight="fill" />
          Go there
        </button>
      )}
    </div>
  )
}
