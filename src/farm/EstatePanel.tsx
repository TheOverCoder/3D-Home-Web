import { AGENT_SEAT } from '../data/estate'
import { playGesture } from '../lib/gestures'
import { walkTo } from '../lib/route/walking'
import { useHome } from '../store'
import { Coins, Purse, Shell, useArmed } from '../ui/Sheet'
import { art } from '../ui/art'
import { coinSum } from '../ui/coinSum'
import { Check, Clock, NavigationArrow } from '../ui/glyphs'
import { LockTag, opensWords } from '../ui/LockTag'
import { AGENT, talk } from '../talk/speech'
import { KeepTag } from './ContractorPanel'
import { ESTATE, LADDERS } from './data'
import { CAR_ID } from './goals'
import { clockOf, hoursText, opensAt } from './day'
import { Say } from './Ladder'
import { ladderPrice } from './market'
import { agentHere, buyApartment, chestHint, chestStepLock, estateOpen, farm, ladderLevel, ladderMaxed, ladderOpen, useFarm } from './state'

// The estate office's panels (src/farm/Estate.tsx opens them): the agent's — the house for sale, its picture and its
// price, whose price opens the card; once it is yours, that it is, and the way to the car — and the card that asks
// before the house is bought (Cancel, and Buy with its price, armed after a moment). Under the house, his treasure map
// (the ladder `chests`: one more treasure chest hides on the farm a step, src/farm/chests.ts) and his hint of where a
// chest hides now.

/** The office's hours, as a chip. */
const HoursTag = () => (
  <span className="tag" title="The estate office's opening hours">
    <Clock weight="bold" />
    {hoursText('estate')}
  </span>
)

/** The treasure map, as a ladder's row (./Ladder.tsx: its price opens the ladder's card): a step not open at the
 *  farm's level yet wears the level it opens at where its price would be, its picture faded. Under it the agent's
 *  hint: where a chest hides now, or about when the next one comes. */
function TreasureMap() {
  const openPanel = useHome((s) => s.openPanel)
  const from = useHome((s) => s.panel) ?? undefined
  const def = LADDERS.chests
  const k = ladderLevel('chests')
  const max = ladderMaxed('chests')
  const price = ladderPrice('chests', k)
  const lock = chestStepLock()
  return (
    <>
      <div className={`farm-shop-item ladder-row${max ? ' owned' : ''}${lock !== null ? ' locked' : ''}`}>
        <img className="art" src={art('gem-stone')} alt="" />
        <div className="farm-shop-text">
          <strong>{def.name}</strong>
          <div className="farm-shop-tags">
            <span className={`tag ${max ? 'ok' : 'level'}`}>{max ? 'Max' : `Level ${k + 1}`}</span>
            <Say id="chests" />
          </div>
        </div>
        {lock !== null ? (
          <span aria-label={`${def.name}: ${opensWords(lock)}`}>
            <LockTag level={lock} />
          </span>
        ) : (
          <button
            className={`btn small${max ? ' soft' : ''}`}
            disabled={max || !ladderOpen('chests') || farm.coins < price}
            onClick={() => openPanel({ kind: 'ladder', id: 'chests', from })}
            aria-label={max ? `${def.name}: done` : `${def.name}, level ${k + 1}, for ${coinSum(price)} coins`}
          >
            {max ? <Check weight="bold" /> : <Coins n={price} />}
          </button>
        )}
      </div>
      <p className="farm-line treasure-hint">{chestHint()}</p>
    </>
  )
}

/** The estate agent: the house for sale (its picture, what it waits for — the coins — and its price, which opens the
 *  card), or, once it is yours, that it is, and the way to the car that drives you there. */
export function EstatePanel() {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  const openPanel = useHome((s) => s.openPanel)
  const owned = farm.apartment.owned
  const price = ESTATE.price
  const toCar = () => {
    close()
    walkTo(CAR_ID)
  }
  return (
    <Shell
      title="The estate agent"
      art={art('man-office-worker')}
      sub={
        <>
          <Purse />
          <HoursTag />
        </>
      }
      onClose={close}
    >
      {owned ? (
        <>
          <p className="farm-line">The house is yours.</p>
          <div className="farm-shop-item">
            <img className="art" src={art('house')} alt="" />
            <div className="farm-shop-text">
              <strong>The house</strong>
              <div className="farm-shop-tags">
                <span className="tag ok">
                  <Check weight="bold" />
                  Yours
                </span>
              </div>
            </div>
            <button className="btn small" onClick={toCar}>
              <NavigationArrow weight="fill" />
              To the car
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="farm-line">A house of your own, a drive from the farm.</p>
          <div className="farm-upgrade market-buy-row">
            <div className="farm-upgrade-head">
              <img className="art" src={art('house')} alt="" />
              <strong>The house</strong>
            </div>
            <div className="farm-needs">
              <KeepTag pic={art('coin')} have={farm.coins} need={price} title={`It costs ${coinSum(price)} coins`} />
            </div>
            <button className="btn small farm-upgrade-go" onClick={() => openPanel({ kind: 'house-buy' })} aria-label={`Buy the house for ${coinSum(price)} coins`}>
              <Coins n={price} />
            </button>
          </div>
        </>
      )}
      <TreasureMap />
    </Shell>
  )
}

/** The card that asks before the house is bought: what you get, Cancel, and Buy with its price (it arms after a
 *  moment). Bought, the card closes: the keys are yours, and the car drives you there. Out of the agent's hours it
 *  says when he is back. */
export function HouseBuyPanel() {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  const armed = useArmed()
  const price = ESTATE.price
  const here = agentHere()
  const owned = farm.apartment.owned
  const afford = farm.coins >= price
  const confirm = () => {
    if (!armed || !buyApartment()) return
    playGesture('interact')
    close()
    // the agent hands you the keys (src/talk)
    talk('agent-sold', AGENT, AGENT_SEAT)
  }
  return (
    <Shell
      title="Buy the house"
      art={art('house')}
      sub={<Purse />}
      foot={{
        cancel: { label: 'Cancel', onPress: close },
        action: {
          ...(owned
            ? { label: 'Yours' }
            : !here
              ? { label: estateOpen() ? 'On his way in' : `Opens at ${clockOf(opensAt('estate'))}` }
              : afford
                ? { label: 'Buy', price }
                : { label: `Needs ${coinSum(price - farm.coins)} more` }),
          disabled: owned || !here || !afford,
          armed,
          onPress: confirm,
        },
      }}
      onClose={close}
    >
      <p className="farm-line">Its keys are yours, and the car drives you there.</p>
    </Shell>
  )
}
