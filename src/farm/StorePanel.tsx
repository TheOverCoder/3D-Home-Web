import { farmSound, placeSound, uiClick } from '../audio/sound'
import { farmFx } from '../fx/fx'
import { playGesture } from '../lib/gestures'
import { useHome } from '../store'
import { GoodPic } from '../ui/GoodPic'
import { PriceButton } from '../ui/PriceButton'
import { Coins, Shell, useArmed } from '../ui/Sheet'
import { art } from '../ui/art'
import { coinSum, coinWords } from '../ui/coinSum'
import { ArrowRight, Check, X } from '../ui/glyphs'
import { MAKE_ROOM, STORES, count, produceById, type StoreId } from './data'
import { CLEARS_WORDS, STORE_GOODS, makeRoomWords } from './storage'
import { iconUrl } from './icons'
import { footprint } from './layout'
import { ContractorLink } from './ContractorPanel'
import { canUpgradeStore, capacity, farm, makeRoom, makeRoomPreview, nextStoreLevel, storeLevel, upgradeStore, useFarm, used } from './state'

// The silo and the barn, tapped (their chip at the top, or the button at their door): what is inside, each good with
// how many (a tap on one says where it is made: src/ui/GoodPic.tsx); how full it is and its level; and what its next
// level takes — its coins and its three building materials, each with how many you have of how many it takes (what is
// short marked with a cross as well as in red), and the room it gives; short of a material, a way to the contractor.
// Upgrading asks first, on a card of its own (Cancel, then Buy with its price, armed after a moment), like
// building a bed. Too full for what waits, Make room says what it pays before the press: its share of the fair price.

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

/** How full a building is, as a chip: its picture, 34/50 (red when full). */
export function FillTag({ store }: { store: StoreId }) {
  const n = used(store)
  const most = capacity(store)
  return (
    <span className={`tag fill${n >= most ? ' short' : ''}`} title={`${n} of ${most}`}>
      <img src={iconUrl(store)} alt="" />
      {n}/{most}
    </span>
  )
}

/** What a building's next level gives: its room now → then. */
const RoomTag = ({ from, to }: { from: number; to: number }) => (
  <span className="tag effect">
    {from}
    <ArrowRight weight="bold" className="effect-arrow" />
    <b>{to}</b>
  </span>
)

/** How many you have of how many it takes: a tick when there are enough, a cross when short (never the colour alone). */
function HaveTag({ have, need, what }: { have: number; need: number; what: string }) {
  const ok = have >= need
  return (
    <span className={`tag ${ok ? 'ok' : 'short'}`} aria-label={ok ? `${what}: enough` : `${what}: ${coinSum(need - have)} short`}>
      {ok ? <Check weight="bold" /> : <X weight="bold" />}
      {coinSum(Math.min(have, need))}/{coinSum(need)}
    </span>
  )
}

/** What a building's next level takes: its coins, then each material, with how many you have of how many it takes. */
function Needs({ store }: { store: StoreId }) {
  const next = nextStoreLevel(store)
  return (
    <div className="farm-needs">
      <div className="farm-need" title={`Coins: you have ${coinSum(farm.coins)}`}>
        <span className="item-pic">
          <img className="art" src={art('coin')} alt="" draggable={false} />
        </span>
        <HaveTag have={farm.coins} need={next.coins} what="Coins" />
      </div>
      {next.needs.map((n) => (
        <div key={n.item} className="farm-need" title={`${cap(produceById(n.item).plural)}: you have ${farm.inv[n.item]}`}>
          <GoodPic good={n.item} count={n.count} />
          <HaveTag have={farm.inv[n.item]} need={n.count} what={cap(produceById(n.item).plural)} />
        </div>
      ))}
    </div>
  )
}

/** A building's panel: what is inside, how full, and its next level. */
export function StorePanel({ store }: { store: StoreId }) {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  const openPanel = useHome((s) => s.openPanel)
  const def = STORES[store]
  const goods = STORE_GOODS[store].filter((id) => farm.inv[id] > 0)
  const next = nextStoreLevel(store)
  // the materials its next level is short of
  const short = next.needs.filter((n) => farm.inv[n.item] < n.count)
  const sell = makeRoomPreview(store)
  return (
    <Shell
      title={def.name}
      art={iconUrl(store)}
      sub={
        <>
          <FillTag store={store} />
          <span className="tag level">Level {storeLevel(store)}</span>
        </>
      }
      onClose={close}
    >
      {/* too full for what waits (on the animals, in the beds, in the machines): one press sells just enough of what no
          buyer or order wants, at MAKE_ROOM.pct of its fair price, the worst price on the farm (src/farm/state/stores.ts,
          makeRoom); the chip says so before the press */}
      {sell.goods.length > 0 && (
        <div className="farm-shop-item store-make-room">
          <img className="art" src={iconUrl(store)} alt="" />
          <div className="farm-shop-text">
            <strong>{def.name} full</strong>
            <div className="farm-shop-tags">
              <span className="tag short">Things wait for room</span>
              {/* (a few cheap goods come to nothing: it only clears space then, and never offers a zero) */}
              <span className="tag" title={`Worth ${coinSum(sell.worth)} at a fair price`}>
                {sell.coins > 0 ? `Pays ${MAKE_ROOM.pct}%` : CLEARS_WORDS}
              </span>
            </div>
          </div>
          <button
            className="btn small leaf make-room"
            onClick={() => {
              if (makeRoom(store)) uiClick()
            }}
            aria-label={`Make room in the ${def.name.toLowerCase()}: ${makeRoomWords(sell)}`}
          >
            Make room
            {sell.coins > 0 && (
              <>
                {' · '}
                <Coins n={sell.coins} />
              </>
            )}
          </button>
        </div>
      )}
      {goods.length ? (
        <div className="farm-basket">
          {goods.map((id) => (
            <div key={id} className="farm-basket-item" title={count(id, farm.inv[id])}>
              <GoodPic good={id} count={farm.inv[id]} />
              <span>{cap(produceById(id).plural)}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="farm-empty">{store === 'silo' ? 'Empty — harvest the beds, pick the lemons.' : 'Empty — collect from the animals and the machines.'}</p>
      )}
      <div className="farm-upgrade store-next">
        <div className="farm-upgrade-head">
          <strong>Level {next.level}</strong>
          <RoomTag from={capacity(store)} to={next.capacity} />
        </div>
        <Needs store={store} />
        <PriceButton
          className="btn small farm-upgrade-go"
          words="Upgrade · "
          price={next.coins}
          coins={farm.coins}
          why={short.length ? `Needs ${count(short[0].item, short[0].count - farm.inv[short[0].item])}` : null}
          name={`Upgrade the ${def.name.toLowerCase()} for ${coinWords(next.coins)} and its materials`}
          onPress={() => openPanel({ kind: 'store-upgrade', store })}
        />
      </div>
      {/* short of a material: the contractor behind the market sells a few pieces a day */}
      {short.length > 0 && <ContractorLink lacks={short.map((n) => n.item)} />}
    </Shell>
  )
}

/** The card that asks before a building's materials are used: its next level, the room it gives, what it takes. */
export function StoreUpgradePanel({ store }: { store: StoreId }) {
  useFarm((s) => s.rev)
  const openPanel = useHome((s) => s.openPanel)
  const close = useHome((s) => s.closePanel)
  const armed = useArmed()
  const def = STORES[store]
  const next = nextStoreLevel(store)
  const ok = canUpgradeStore(store)
  const back = () => openPanel({ kind: 'store', store })
  const confirm = () => {
    if (!armed || !upgradeStore(store)) return
    const at = farm.layout.places[def.place]
    const r = footprint(def.place, at)
    const { pan, near } = placeSound(at.x, at.z)
    farmSound('build', pan, near)
    farmFx('dust', at.x, 0.04, at.z, { half: { x: (r.maxX - r.minX) / 2, z: (r.maxZ - r.minZ) / 2 } })
    playGesture('interact')
    back()
  }
  return (
    <Shell
      title={`${def.name} · level ${next.level}`}
      art={iconUrl(store)}
      sub={<RoomTag from={capacity(store)} to={next.capacity} />}
      foot={{ cancel: { label: 'Cancel', onPress: back }, action: { label: 'Buy', price: next.coins, disabled: !ok, armed, onPress: confirm } }}
      onClose={close}
    >
      <Needs store={store} />
    </Shell>
  )
}
