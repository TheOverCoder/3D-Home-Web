import { farmSound } from '../audio/sound'
import { playGesture } from '../lib/gestures'
import { useHome, type Panel } from '../store'
import { PriceButton } from '../ui/PriceButton'
import { Purse, Shell, useArmed } from '../ui/Sheet'
import { art, type ArtId } from '../ui/art'
import { coinSum, coinWords } from '../ui/coinSum'
import { ArrowRight, Check, Crown } from '../ui/glyphs'
import { LADDERS, TOOLS, type LadderId } from './data'
import { ladderPrice } from './market'
import { ladderWhy } from './ladderWhy'
import { buyWithFilm } from '../film/films'
import { LockTag, opensWords } from '../ui/LockTag'
import { farm, ladderLevel, ladderMaxed, ladderOpen, levelOpen, useFarm } from './state'

// Upgrade ladders (LADDERS in ./data; buyLadder in ./state): one row (its name, what it is now → after the next step,
// its price on the button) and one card that asks before a step is bought, for every ladder — as the office shows its
// upgrades (src/farm/orderBoard/OrdersBoard.tsx, OfficeUpgrade and OfficeCard).

/** Each ladder's picture: a tool's three its tool's, the premium remotes what they open (the crown is on their card). */
const LADDER_ART: Partial<Record<LadderId, ArtId>> = {
  rate: 'coin',
  places: 'package',
  group: 'shopping-cart',
  pace: 'person-running',
  depth: 'shopping-bags',
  fame: 'glowing-star',
  clerk: 'man-office-worker',
  stock: 'building-construction',
  discount: 'coin',
  'machine-remote': 'gear',
  'animal-remote': 'nest-with-eggs',
  'tractor-speed': 'gear',
  'tractor-strength': 'building-construction',
  chests: 'gem-stone',
  bag: 'shopping-bags',
  'bag-big': 'basket',
  village: 'house',
  patience: 'hourglass-done',
}
const ladderArt = (id: LadderId): ArtId => {
  const def = LADDERS[id]
  return def.tool ? TOOLS[def.tool.kind].art : (LADDER_ART[id] ?? 'crown')
}

/** What a ladder means now → after its next step (now only, at its top), as two chips that wrap on a narrow screen. */
export function Say({ id }: { id: LadderId }) {
  const k = ladderLevel(id)
  const say = LADDERS[id].say
  return (
    <span className="ladder-say">
      <span className="tag">{say(k)}</span>
      {!ladderMaxed(id) && (
        <>
          <ArrowRight weight="bold" className="effect-arrow" />
          <span className="tag">
            <b>{say(k + 1)}</b>
          </span>
        </>
      )}
    </span>
  )
}

/** A ladder's price on its row's button, which opens the card that asks (at its top, a tick). Short of coins, or shut
 *  for a reason of its own (the contractor away: ./ladderWhy.ts), a tap says so on the button. */
export function LadderPrice({ id, from }: { id: LadderId; from?: Panel }) {
  const openPanel = useHome((s) => s.openPanel)
  const def = LADDERS[id]
  const k = ladderLevel(id)
  if (ladderMaxed(id))
    return (
      <button className="btn small soft" disabled aria-label={`${def.name}: done`}>
        <Check weight="bold" />
      </button>
    )
  const price = ladderPrice(id, k)
  return <PriceButton price={price} coins={farm.coins} why={ladderWhy(id)} name={`${def.name}, level ${k + 1}, for ${coinWords(price)}`} onPress={() => openPanel({ kind: 'ladder', id, from })} />
}

/** A ladder as a row: its picture, name, level, now → next, and its price on the button (which opens its card). */
export function LadderRow({ id }: { id: LadderId }) {
  useFarm((s) => s.rev)
  // the panel this row is on (the manager's, the computer, the contractor's), for its card to go back to
  const from = useHome((s) => s.panel) ?? undefined
  const def = LADDERS[id]
  const k = ladderLevel(id)
  const max = ladderMaxed(id)
  // one of the shop's late upgrades before its level: its row shows the level it opens at where its price would be
  const lock = def.level && !levelOpen(def.level) ? def.level : null
  if (lock !== null)
    return (
      <div className="farm-shop-item ladder-row locked" aria-label={`${def.name}: ${opensWords(lock)}`}>
        <img className="art" src={art(ladderArt(id))} alt="" />
        <div className="farm-shop-text">
          <strong>{def.name}</strong>
          <div className="farm-shop-tags">
            <span className="tag">
              <b>{def.say(k + 1)}</b>
            </span>
          </div>
        </div>
        <LockTag level={lock} />
      </div>
    )
  return (
    <div className={`farm-shop-item ladder-row${max ? ' owned' : ''}`}>
      <img className="art" src={art(ladderArt(id))} alt="" />
      <div className="farm-shop-text">
        <strong>{def.name}</strong>
        <div className="farm-shop-tags">
          <span className={`tag ${max ? 'ok' : 'level'}`}>{max ? 'Max' : `Level ${k + 1}`}</span>
          <Say id={id} />
        </div>
      </div>
      <LadderPrice id={id} from={from} />
    </div>
  )
}

/** The card that asks before a ladder's step is bought: its picture, now → after, Cancel, and Buy with the price.
 *  Opened from a panel (its `from`), it goes back there; opened from the world (a price tag), it closes; over a panel
 *  that keeps it (a tool's upgrades: `onBack`), it goes away and leaves the panel be. A premium ladder (a remote) is
 *  in night velvet, a crown on its chip and its Buy. */
export function LadderCard({ id, onBack }: { id: LadderId; onBack?: () => void }) {
  useFarm((s) => s.rev)
  const openPanel = useHome((s) => s.openPanel)
  const close = useHome((s) => s.closePanel)
  const from = useHome((s) => (s.panel?.kind === 'ladder' ? s.panel.from : undefined))
  const armed = useArmed()
  const def = LADDERS[id]
  const max = ladderMaxed(id)
  const price = ladderPrice(id, ladderLevel(id))
  const open = ladderOpen(id) && !max
  const afford = open && farm.coins >= price
  const back = () => (onBack ? onBack() : from ? openPanel(from) : close())
  const premium = !!def.premium
  const confirm = () => {
    // (a tool's own step plays its build film: src/film/films.ts)
    if (!armed || !buyWithFilm(id)) return
    farmSound('build')
    playGesture('interact')
    back()
  }
  return (
    <Shell
      title={def.name}
      art={art(ladderArt(id))}
      className={`ladder-card${premium ? ' premium' : ''}`}
      sub={
        <>
          <Purse />
          {premium ? (
            <span className="tag velvet">
              <Crown weight="fill" className="crown" />
              Premium
            </span>
          ) : (
            <Say id={id} />
          )}
        </>
      }
      foot={{
        cancel: { label: 'Cancel', onPress: back },
        action: {
          ...(max ? { glyph: <Check weight="bold" />, label: 'Max' } : afford || !open ? { label: 'Buy', price } : { label: `Needs ${coinSum(price - farm.coins)} more` }),
          kind: premium ? 'velvet' : undefined,
          disabled: !afford,
          armed,
          onPress: confirm,
        },
      }}
      onClose={onBack ?? close}
    >
      <p className="farm-line">{def.blurb}</p>
    </Shell>
  )
}
