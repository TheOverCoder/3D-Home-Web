import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PICKUPS, ROOMS } from '../data/layout'
import { coarsePointer } from '../lib/device'
import { readyAt } from '../lib/time'
import { triggerInteraction, type ActionIcon, type Verb } from '../lib/interaction'
import { learn, useSettings } from '../settings'
import { busy, useHome, type Nearby } from '../store'
import { iconUrl } from '../farm/icons'
import type { ProduceId } from '../farm/data'
import { capacity, clockText, used } from '../farm/state'
import { ActionFace, TurnHint, VerbMark } from './ActionGlyph'
import { art, type ArtId } from './art'
import { coinSum } from './coinSum'
import { Compass } from './Compass'
import { after, readTime } from './toasts'
import { TopSlot } from './TopStack'
import { ArrowRight, CaretRight, Clock } from './glyphs'
import { liftedOn } from './lifted'
import { ItemPic } from './ItemPic'
import { LockTag } from './LockTag'
import { wildsNow } from '../wilds/here'
import { WORLDS } from '../wilds/worlds'

/** Room name that fades in when you walk into a new room, like a film title: outdoors, the house's garden or the farm. */
function RoomTitle() {
  const room = useHome((s) => s.room)
  const outdoors = useHome((s) => s.outdoors)
  const map = useHome((s) => s.map)
  const place = outdoors ? (map === 'farm' ? 'farm' : map === 'track' || map === 'wilds' ? map : 'garden') : room
  const [shown, setShown] = useState<{ name: string; key: number } | null>(null)
  const seq = useRef(0)
  const last = useRef(place)

  useEffect(() => {
    if (!place || place === last.current) {
      last.current = place ?? last.current
      return
    }
    last.current = place
    setShown({
      name: place === 'garden' ? 'Garden' : place === 'farm' ? 'Farm' : place === 'track' ? 'Track' : place === 'wilds' ? WORLDS[wildsNow().world].name : ROOMS[place].name,
      key: ++seq.current,
    })
    const t = setTimeout(() => setShown(null), 3200)
    return () => clearTimeout(t)
  }, [place])

  return shown ? (
    <div className="room-title" key={shown.key} aria-live="polite">
      {shown.name}
    </div>
  ) : null
}

/** On a computer, one line the first time on this device: how to move and look (on a touch screen the stick and the drag
 *  are taught where they are, src/ui/TouchControls.tsx). Shown for seven seconds, then learnt (src/settings.ts: never
 *  again on this device); everything else lives in the settings panel. */
function FirstHint() {
  const learnt = useSettings((s) => s.learnt.stick && s.learnt.look)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (coarsePointer || learnt) return
    setVisible(true)
    const t = window.setTimeout(() => {
      setVisible(false)
      learn('stick')
      learn('look')
    }, 7000)
    return () => window.clearTimeout(t)
  }, [learnt])
  if (!visible || learnt) return null
  return (
    <div className="first-hint" aria-hidden="true" style={{ fontSize: 15 }}>
      Move with <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> · look with the mouse · <kbd>Esc</kbd> for settings
    </div>
  )
}

const good = (id: string) => iconUrl(id as ProduceId)
const HOUR = 3600

/** A picture in the prompt, a good's or a piece of art. On a computer the first carries the verb's coloured mark in
 *  its corner: there the prompt is the only button, while on a touch screen the round button under it shows the verb. */
function Pic({ src, verb }: { src: string; verb?: Verb }) {
  return (
    <span className="prompt-pic">
      <img src={src} alt="" draggable={false} />
      {verb && <VerbMark verb={verb} />}
    </span>
  )
}

/** How many, beside a good's picture: ×3. */
const Count = ({ n }: { n: number }) => <b className="prompt-count">×{n}</b>

/** The coins that change hands: what a press costs, or what the buyer offers. */
const CoinTag = ({ n }: { n: number }) => (
  <span className="tag">
    <img src={art('coin')} alt="" draggable={false} />
    {coinSum(n)}
  </span>
)

/**
 * An action as pictures instead of a sentence: the good with how many beside it (the bottle of milk ×3), and a coin
 * chip where coins change hands (seeds, a buyer's offer) — or, at the gate, the line's picture with how many of it
 * you can serve of how many wait (4/7). Null for what is about no good (a door, a lamp, the shop, the seed packets):
 * that keeps its few words.
 */
function actionPictures(icon: ActionIcon | undefined, mark: Verb | undefined): ReactNode {
  if (icon?.item && icon.count !== undefined) {
    const goods = [{ item: icon.item, count: icon.count }, ...(icon.also ?? [])]
    return (
      <span className="prompt-goods" aria-hidden="true">
        {goods.map((g, k) => (
          <span key={g.item} className="prompt-good">
            <Pic src={good(g.item)} verb={k === 0 ? mark : undefined} />
            <Count n={g.count} />
          </span>
        ))}
        {icon.coins !== undefined && <CoinTag n={icon.coins} />}
      </span>
    )
  }
  if (icon?.art && icon.count !== undefined)
    return (
      <span className="prompt-goods" aria-hidden="true">
        <span className="prompt-good">
          <Pic src={art(icon.art)} verb={mark} />
          <b className="prompt-count">
            {icon.count}
            {icon.of !== undefined && <span className="prompt-of">/{icon.of}</span>}
          </b>
        </span>
        {icon.coins !== undefined && <CoinTag n={icon.coins} />}
      </span>
    )
  return null
}

/**
 * What is on its way, as pictures: the thing (how many) and how long; at the oven with something missing, what is
 * missing (each with how many) → the cake it is for, and at the gate with nothing the line wants, what it asks for
 * (each with how many more) → the line; at a machine with nothing to work on, what it makes from what; with the
 * silo or the barn full, what waits here (how many) → the building and how full it is (50/50); not open yet, its
 * picture faded and the level it opens at. Null when there is nothing to draw it with (the label is shown instead).
 */
function statusPictures(status: Nearby): ReactNode {
  const icon = status.icon
  const arrow = <ArrowRight weight="bold" className="prompt-arrow" />
  // not open yet at the farm's level (a machine whose every recipe is locked): its picture and the level it opens at
  if (icon?.locked !== undefined)
    return (
      <span className="prompt-goods locked" aria-hidden="true">
        {(icon.item || icon.art) && <Pic src={icon.item ? good(icon.item) : art(icon.art!)} />}
        <LockTag level={icon.locked} />
      </span>
    )
  if (icon?.full)
    return (
      <span className="prompt-goods" aria-hidden="true">
        {icon.item && (
          <span className="prompt-good">
            <Pic src={good(icon.item)} />
            {icon.count !== undefined && <Count n={icon.count} />}
          </span>
        )}
        {arrow}
        <span className="prompt-good prompt-full">
          <Pic src={good(icon.full)} />
          <b className="prompt-count">
            {used(icon.full)}
            <span className="prompt-of">/{capacity(icon.full)}</span>
          </b>
        </span>
      </span>
    )
  if (status.needs?.length)
    return (
      <span className="prompt-goods" aria-hidden="true">
        <span className="status-needs">
          {status.needs.map((n) => (
            <ItemPic key={n.item} id={n.item} count={n.count} />
          ))}
        </span>
        {(icon?.item || icon?.art) && (
          <>
            {arrow}
            <Pic src={icon.item ? good(icon.item) : art(icon.art!)} />
          </>
        )}
      </span>
    )
  if (icon?.makes?.length)
    return (
      <span className="prompt-goods" aria-hidden="true">
        {icon.makes.map((m) => (
          <span key={m.from} className="prompt-make">
            <Pic src={good(m.from)} />
            {arrow}
            <Pic src={good(m.to)} />
          </span>
        ))}
      </span>
    )
  if (icon?.item && icon.seconds !== undefined)
    return (
      <span className="prompt-goods" aria-hidden="true">
        <span className="prompt-good">
          <Pic src={good(icon.item)} />
          {icon.count !== undefined && <Count n={icon.count} />}
        </span>
        <span className="prompt-time">
          <Clock weight="bold" />
          {/* past an hour, when on the device's clock ("ready 21:40"), not a countdown nobody reads to the end */}
          {icon.seconds >= HOUR ? `ready ${readyAt(icon.seconds)}` : clockText(icon.seconds)}
        </span>
      </span>
    )
  return null
}

/** The toast at the top (./toasts.ts: what it says and what waits after it). It stays as long as its words take to read,
 *  and its time stands still while a panel lies over it; a tap sends it away. A screen reader hears it from a region that
 *  is always on the page (one made together with its words is often not read out). */
function Toast() {
  const toast = useHome((s) => s.toast)
  const covered = useHome((s) => !!(s.panel || s.settingsOpen || s.screen))
  // (over the ground or a room that is being laid out, a press is meant for what lies under it)
  const through = useHome((s) => s.editing || s.decorating)
  const id = toast?.id
  const text = toast?.text
  const gone = (id: number) => useHome.setState((s) => (s.toast?.id === id ? after(s) : s))
  useEffect(() => {
    if (id === undefined || covered) return
    const t = setTimeout(() => gone(id), readTime(text ?? ''))
    return () => clearTimeout(t)
  }, [id, text, covered])
  return (
    <>
      <div className="prompt-sr" role="status">
        {toast && <span key={toast.id}>{toast.text}</span>}
      </div>
      {toast && (
        <TopSlot name="toast">
          <div className={through ? 'toast through' : 'toast'} aria-hidden="true" key={toast.id} onClick={() => gone(toast.id)}>
            {toast.item && <img className="toast-item" src={art(toast.item as ArtId) ?? iconUrl(toast.item as ProduceId)} alt="" draggable={false} />}
            <span>{toast.text}</span>
          </div>
        </TopSlot>
      )}
    </>
  )
}

export function Hud() {
  const phase = useHome((s) => s.phase)
  const nearby = useHome((s) => s.nearby)
  const status = useHome((s) => s.status)
  const carrying = useHome((s) => s.carrying)
  const occupied = useHome(busy)
  const cinema = useSettings((s) => s.cinema)

  if (phase !== 'playing') return null

  const carried = PICKUPS.find((p) => p.id === carrying)
  const prompt: Nearby | null = occupied ? null : (nearby ?? (carried ? { id: 'drop', label: `Put down the ${carried.name}`, icon: { verb: 'drop' } } : null))
  const turn = prompt?.reach ? prompt.side : undefined
  // drawn as pictures where it can be (the label stays behind them, for screen readers)
  const pictures = prompt && actionPictures(prompt.icon, coarsePointer ? undefined : (prompt.icon?.verb ?? 'pick'))
  const shown = !occupied && status && !prompt ? status : null
  const statusPics = shown && statusPictures(shown)

  return (
    <>
      {cinema && <div className="cinema-bars" aria-hidden="true" />}
      <RoomTitle />
      <FirstHint />

      <div className="hud-prompt" aria-live="polite">
        {prompt && (
          // on a touch screen the round action button carries the picture and the verb; this line above it says how
          // many (the bottle of milk ×3), and is a second way to tap it
          <button
            className={`prompt${turn && turn !== 'ahead' ? ` turn-${turn}` : ''}`}
            onClick={() => triggerInteraction()}
            onTouchEnd={(e) => {
              if (liftedOn(e)) triggerInteraction()
            }}
            data-verb={prompt.icon?.verb ?? 'pick'}
          >
            {!coarsePointer && <kbd>E</kbd>}
            {!coarsePointer && !pictures && <ActionFace icon={prompt.icon} className="small" />}
            {turn === 'left' && <TurnHint side="left" className="prompt-turn" />}
            {pictures}
            <span className={pictures ? 'prompt-sr' : 'prompt-text'}>{prompt.label}</span>
            {!coarsePointer && prompt.hint && <span className="prompt-hint">{prompt.hint}</span>}
            {(turn === 'right' || turn === 'back') && <TurnHint side={turn} className="prompt-turn" />}
          </button>
        )}
        {shown?.icon?.full && (
          // what waits here has no room: the way to its building's panel, where Make room and Upgrade are (this pill
          // only: the round action button and E never open it)
          <button
            className="prompt status to-store"
            data-verb="wait"
            onClick={() => useHome.getState().openPanel({ kind: 'store', store: shown.icon!.full! })}
            aria-label={`${shown.label}. Open the ${shown.icon.full}`}
          >
            {statusPics}
            <CaretRight weight="bold" className="prompt-go" />
          </button>
        )}
        {shown && !shown.icon?.full && (
          // nothing to do here: what is on its way (not a button: there is nothing to press)
          <div className="prompt status" data-verb="wait">
            {statusPics || <ActionFace icon={shown.icon} className="small" />}
            <span className={statusPics ? 'prompt-sr' : 'prompt-text'}>{shown.label}</span>
          </div>
        )}
      </div>

      <Compass />

      <Toast />
    </>
  )
}
