import { useState } from 'react'
import { farmSound, uiClick } from '../../audio/sound'
import { playGesture } from '../../lib/gestures'
import { playerState } from '../../lib/playerState'
import { span } from '../../lib/time'
import { useHome } from '../../store'
import { art } from '../../ui/art'
import { coinSum, coinWords } from '../../ui/coinSum'
import { Clock, MapPin } from '../../ui/glyphs'
import { GoodPic } from '../../ui/GoodPic'
import { PanelSheet } from '../../ui/PanelSheet'
import { Portrait } from '../../ui/Portrait'
import { Coins, Purse, Shell } from '../../ui/Sheet'
import { enterWilds, leaveWilds } from '../../wilds/enter'
import { toWorld, wildsNow } from '../../wilds/here'
import type { CellId } from '../../wilds/places'
import type { WorldId } from '../../wilds/worlds'
import { VILLAGE_LADDERS, type CropId } from '../data'
import { iconUrl } from '../icons'
import { LadderRow } from '../Ladder'
import { ladderPrice } from '../market'
import { cap } from '../panels/crops'
import type { Prize } from '../prize'
import { cropOpen, endRun, eventSpeed, farm, ladderLevel, ladderMaxed, plantWild, startRun, useFarm, wildsOpen, wildsStatus } from '../state'
import { GATE_ART } from '../unlockArt'
import { bagHolds, bagLadder, WILDS, type RunKind } from '../wilds'
import { bagView, endWords, farWords, fitsWords, GATES, gateChips, LEAVE_LINE, leaveWords, restWords, spotChoices, spotFull, startWords } from './view'
import { Prizes } from './Prizes'
import './Wilds.css'

// The wilds' cards (src/farm/wilds.ts has the rules, ./view.ts what each card says): the bag, a glade to plant, a gate,
// the desert's two, the village's houses. A villager's own is ./FavourCard.tsx, the chip at the top ./WildsHud.tsx.

/** What you carry out of the wild country, and what grows there: opened by the bag's chip or the tag by its gate. */
export function BagCard() {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  const openPanel = useHome((s) => s.openPanel)
  const here = farm.place === 'wilds' && wildsNow().world === 'nature'
  const v = bagView(farm.wilds, farm.ladders, here ? toWorld(playerState.position.x, playerState.position.z) : null, eventSpeed('crops'))
  const next = bagLadder(farm.ladders)
  const more = !ladderMaxed(next)
  const price = ladderPrice(next, ladderLevel(next))
  return (
    <Shell
      title="Your bag"
      art={art('shopping-bags')}
      sub={
        <>
          <span className={`tag${v.held >= v.holds ? ' short' : ''}`}>
            {v.held} of {v.holds}
          </span>
          <Purse />
        </>
      }
      // (alone at its foot: with Close beside it a price of five figures ran past the button)
      foot={
        more
          ? { action: { label: 'Bigger bag', name: `A bigger bag for ${coinWords(price)}`, price, onPress: () => openPanel({ kind: 'ladder', id: next, from: { kind: 'bag' } }) } }
          : { cancel: { label: 'Close', onPress: close } }
      }
      onClose={close}
    >
      {v.goods.length ? (
        <div className="wc-goods">
          {v.goods.map((g) => (
            <GoodPic key={g.good} good={g.good} count={g.n} walk={false} />
          ))}
        </div>
      ) : (
        <p className="farm-line">Empty. What you gather in the wild country goes in here.</p>
      )}
      {v.planted.length > 0 && (
        <>
          <h3 className="wc-head">Planted</h3>
          <div className="farm-list">
            {v.planted.map((s) => (
              <div key={s.at} className="farm-shop-item wc-row">
                <GoodPic good={s.crop} walk={false} />
                <span className={`tag${s.ripe ? ' ok' : ''}`}>
                  {!s.ripe && <Clock weight="bold" />}
                  {s.ripe ? 'Ripe' : span(s.seconds)}
                </span>
                <span className="tag" title={here ? 'How far it is from you' : 'How far it is from the gate'}>
                  <MapPin weight="fill" />
                  {farWords(s.far)}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </Shell>
  )
}

/** A glade of soil: which crop goes in, how long it takes, and whether what it brings fits the bag. */
export function WildSpotCard({ at }: { at: CellId }) {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  const choices = spotChoices(cropOpen, farm.coins, eventSpeed('crops'))
  const [crop, setCrop] = useState<CropId>(() => (choices.find((c) => c.places > 0) ?? choices[0]).crop.id)
  const full = spotFull(farm.wilds.spots.length)
  const on = choices.find((c) => c.crop.id === crop) ?? choices[0]
  const plant = () => {
    if (!plantWild(at, crop)) return
    farmSound('plant')
    playGesture('interact')
    close()
  }
  if (full)
    return (
      <Shell title="A good spot for planting" art={art('seedling')} foot={{ cancel: { label: 'Close', onPress: close } }} onClose={close}>
        <p className="farm-line">{full}</p>
      </Shell>
    )
  const holds = bagHolds(farm.ladders)
  return (
    // (a sheet of its own, not a card: its Plant stays in sight under a dozen crops)
    <PanelSheet
      label="A good spot for planting"
      title="A good spot for planting"
      pic={art('seedling')}
      size="card"
      sub={
        <>
          <Purse />
          <span className={`tag${on.brings <= holds ? ' ok' : ' short'}`}>{fitsWords(on.brings, holds)}</span>
        </>
      }
      foot={{
        cancel: { label: 'Cancel', onPress: close },
        action: on.places > 0 ? { label: 'Plant', price: on.price, onPress: plant } : { label: `Needs ${coinSum(on.crop.seedCost - farm.coins)} more`, disabled: true, onPress: plant },
      }}
      onClose={close}
    >
      <div className="farm-grid compact">
        {choices.map((c) => (
          <button
            key={c.crop.id}
            className="farm-card"
            aria-pressed={c.crop.id === crop}
            onClick={() => {
              uiClick()
              setCrop(c.crop.id)
            }}
          >
            <img className="art" src={iconUrl(c.crop.id)} alt="" />
            <span className="farm-card-name">{cap(c.crop.plural)}</span>
            <span className="farm-card-tags">
              <span className="tag">
                <Clock weight="bold" />
                {span(c.seconds)}
              </span>
              <span className="tag">
                <Coins n={c.price} />
              </span>
            </span>
          </button>
        ))}
      </div>
    </PanelSheet>
  )
}

/** One of the old gates: what is behind it, what waits there now, and Go in, or the level it opens at. */
export function GateCard({ world }: { world: WorldId }) {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  const open = wildsOpen()
  const g = GATES[world]
  const go = () => {
    uiClick()
    close()
    enterWilds(world)
  }
  return (
    <Shell
      title={g.title}
      art={art(GATE_ART[world])}
      sub={
        open &&
        gateChips(world, wildsStatus(), farm.wilds, farm.ladders).map((c) => (
          <span key={c.words} className={`tag${c.good ? ' ok' : ''}`}>
            {c.words}
          </span>
        ))
      }
      foot={{ cancel: { label: 'Cancel', onPress: close }, action: open ? { label: 'Go in', onPress: go } : { lock: WILDS.opens } }}
      onClose={close}
    >
      <p className="farm-line">{g.line}</p>
    </Shell>
  )
}

/** The village's houses: the next door to open, and how long its people wait. */
export function CottagesCard() {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  return (
    <Shell title="The village" art={art('house')} sub={<Purse />} onClose={close}>
      <p className="farm-line">Every open door is one more neighbour to help.</p>
      <div className="farm-list">
        {VILLAGE_LADDERS.map((id) => (
          <LadderRow key={id} id={id} />
        ))}
      </div>
    </Shell>
  )
}

/** The caravan's leader: the challenge they have now, or how long the caravan rests. */
export function DesertStartCard() {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  const { wait, last } = farm.wilds.desert
  const v = startWords(last)
  const rests = wait > 0
  const go = () => {
    if (!startRun()) return
    uiClick()
    playGesture('interact')
    close()
  }
  return (
    <Shell
      title={rests ? 'The caravan' : v.title}
      art={art(rests ? 'sun' : v.art)}
      sub={
        rests ? (
          <span className="tag">{restWords(wait)}</span>
        ) : (
          v.chips.map((c) => (
            <span key={c} className="tag">
              {c}
            </span>
          ))
        )
      }
      foot={rests ? { cancel: { label: 'Close', onPress: close } } : { cancel: { label: 'Not now', onPress: close }, action: { label: v.go, onPress: go } }}
      onClose={close}
    >
      <div className="wc-says">
        <Portrait who="caravan" size={64} />
        <p>{rests ? 'The camels need their nap. Sit with us a while!' : v.line}</p>
      </div>
    </Shell>
  )
}

/** How a challenge ended: what was found and what it brought (paid already: endRun). `home`: you were on your way to the
 *  farm, and go on as it closes. */
export function DesertEndCard({ run, found, prizes, home }: { run: RunKind; found: number; prizes: readonly Prize[]; home?: true }) {
  const closePanel = useHome((s) => s.closePanel)
  const v = endWords(run, found, prizes.length)
  const close = () => {
    closePanel()
    if (home) leaveWilds()
  }
  return (
    <Shell title={v.title} art={art(prizes.length ? 'trophy' : 'sun')} foot={{ action: { label: prizes.length ? 'Lovely' : 'Close', onPress: close } }} onClose={close}>
      {v.line && <p className="farm-line">{v.line}</p>}
      <Prizes prizes={prizes} />
    </Shell>
  )
}

/** Home, in the middle of a challenge with something found: asked once, then what was found is paid and told. */
export function WildLeaveCard() {
  const close = useHome((s) => s.closePanel)
  const [words] = useState(() => leaveWords(farm.wilds.desert.run) ?? 'Head home?')
  return (
    <Shell title={words} art={art('waving-hand')} foot={{ cancel: { label: 'Cancel', onPress: close }, action: { label: 'Head home', onPress: goHome } }} onClose={close}>
      <p className="farm-line">{LEAVE_LINE[farm.wilds.desert.run?.kind ?? 'train']}</p>
    </Shell>
  )
}

/** Home, by the chip or through the gate: goes at once, or, with something found in a challenge, asks first. */
export function headHome() {
  if (leaveWords(farm.wilds.desert.run) === null) return goHome()
  uiClick()
  useHome.getState().openPanel({ kind: 'wild-leave' })
}

/** Leaves for the farm: a challenge under way ends first, and its card is shown if it brought anything (closed, it
 *  goes on home). */
export function goHome() {
  const { openPanel, closePanel } = useHome.getState()
  uiClick()
  const run = farm.wilds.desert.run
  const kind = run?.kind
  const found = run?.found.length ?? 0
  const prizes = endRun()
  if (kind && prizes.length) return openPanel({ kind: 'desert-end', run: kind, found, prizes, home: true })
  closePanel()
  leaveWilds()
}
