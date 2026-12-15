import { uiClick } from '../../audio/sound'
import { canStart, leaveTrack, startDrive, toTrack } from '../../drive/session'
import { useHome } from '../../store'
import { ItemPic } from '../../ui/ItemPic'
import { Coins, Shell } from '../../ui/Sheet'
import { art } from '../../ui/art'
import { Check, Medal as MedalGlyph } from '../../ui/glyphs'
import { LADDERS, tractorKnocks, type ProduceId } from '../data'
import type { Prize } from '../prize'
import { MEDAL_NAMES, RACE, SPECIAL, backWords, medalCoins, medalTime, raceClock, tipWords, type Medal } from '../special'
import { farm, ladderLevel, raceNow, specialNow, useFarm, type DriveResult } from '../state'
import { clock } from '../../lib/time'
import { levelOf } from '../xp'
import './Run.css'

// The cards of a drive on the track (src/drive): the one before it — the race's medals with their times and prizes, or
// the special order aboard, what it pays and what loses it — with Leave and Start; and the one after — the race's time
// and medal, the delivery paid, or the load lost and what would have held it.

const MEDALS: readonly Exclude<Medal, 0>[] = [3, 2, 1]

/** Starts the run where you are on the track; from anywhere else, drives there for it. */
function go(what: 'race' | 'delivery') {
  const { map, closePanel } = useHome.getState()
  if (map === 'track' ? startDrive() : toTrack(what)) uiClick()
  if (map !== 'track') closePanel()
}
/** Leaves the track (off it: only the card goes). */
function leave(then: 'garage' | null = null) {
  const { map, closePanel, openPanel } = useHome.getState()
  closePanel()
  if (map === 'track') leaveTrack(then)
  else if (then) openPanel({ kind: then })
}

/** A medal's row: its name, the time it asks, and its coins — or a tick once it is yours. */
function MedalRow({ medal }: { medal: Exclude<Medal, 0> }) {
  const won = raceNow().medal >= medal
  return (
    <div className={`drive-medal medal-${medal}${won ? ' won' : ''}`}>
      <MedalGlyph weight="fill" />
      <strong>{MEDAL_NAMES[medal]}</strong>
      <span className="run-clock">{raceClock(medalTime(medal))}</span>
      {won ? (
        <span className="tag ok">
          <Check weight="bold" />
          Yours
        </span>
      ) : (
        <span className="tag">
          <Coins n={medalCoins(medal, levelOf(farm.xp.points))} />
        </span>
      )}
    </div>
  )
}

/** The card before a drive. */
export function DriveCard({ what }: { what: 'race' | 'delivery' }) {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  const onTrack = useHome((s) => s.map === 'track')
  const cancel = onTrack ? { label: 'Leave', onPress: () => leave() } : { label: 'Cancel', onPress: close }
  if (what === 'race') {
    const best = raceNow().best
    return (
      <Shell
        title="The race"
        art={art('trophy')}
        sub={
          <>
            <span className="tag">{RACE.laps} laps</span>
            {best > 0 && <span className="tag ok">Best {raceClock(best)}</span>}
          </>
        }
        foot={{ cancel, action: { label: 'Start', onPress: () => go('race') } }}
        onClose={close}
      >
        <div className="drive-medals">
          {MEDALS.map((m) => (
            <MedalRow key={m} medal={m} />
          ))}
        </div>
      </Shell>
    )
  }
  const { order, tip, tips } = specialNow()
  const knocks = tractorKnocks(ladderLevel('tractor-strength'))
  return (
    <Shell
      title="Special delivery"
      art={art('tractor')}
      sub={
        order ? (
          <>
            <span className="tag">
              <Coins n={order.coins} />
            </span>
            <span className="tag" title={`The faster the drive, the bigger the tip: all of it in ${clock(SPECIAL.fast)} or less`}>
              {tipWords(tips)} <Coins n={tip} />
            </span>
          </>
        ) : (
          <span className="tag">Nothing to deliver</span>
        )
      }
      foot={{ cancel, action: { label: 'Start', disabled: onTrack ? !canStart() : !order, onPress: () => go('delivery') } }}
      onClose={close}
    >
      {order && (
        <div className="drive-paid">
          {order.lines.map((l) => (
            <ItemPic key={l.good} id={l.good} count={l.want} />
          ))}
        </div>
      )}
      <p className="farm-line">One lap to the depot, fast: {knocks} knocks lose the load.</p>
    </Shell>
  )
}

/** What was paid, as chips and pictures. */
function Paid({ prizes, xp }: { prizes: readonly Prize[]; xp?: number }) {
  if (!prizes.length && !xp) return null
  // the coins as one sum, and each good once with how many (three medals at once bring the same materials)
  const coins = prizes.reduce((n, p) => n + ('coins' in p ? p.coins : 0), 0)
  const goods = new Map<ProduceId, number>()
  for (const p of prizes) if ('item' in p) goods.set(p.item, (goods.get(p.item) ?? 0) + p.n)
  return (
    <div className="drive-paid">
      {coins > 0 && (
        <span className="tag">
          <Coins n={coins} />
        </span>
      )}
      {[...goods].map(([item, n]) => (
        <ItemPic key={item} id={item} count={n} />
      ))}
      {!!xp && <span className="tag level">+{xp} XP</span>}
    </div>
  )
}

/** The card after a drive. */
export function DriveResultCard({ result }: { result: DriveResult }) {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  const onTrack = useHome((s) => s.map === 'track')
  const back = { label: onTrack ? 'Leave' : 'Close', onPress: () => leave() }
  if (result.what === 'race') {
    const next = result.medal < 3 ? ((result.medal + 1) as Exclude<Medal, 0>) : null
    return (
      <Shell
        title={result.medal ? `${MEDAL_NAMES[result.medal]}!` : 'Finished'}
        art={art(result.medal ? 'trophy' : 'triangular-flag')}
        sub={
          <>
            {result.best && <span className="tag ok">New best</span>}
            {result.won.length > 0 && <span className="tag level">{result.won.length > 1 ? `${result.won.length} medals won` : 'Medal won'}</span>}
          </>
        }
        foot={{ cancel: back, action: { label: 'Again', onPress: () => go('race') } }}
        onClose={close}
      >
        <div className={`drive-time medal-${result.medal}`}>
          {result.medal > 0 && <MedalGlyph weight="fill" />}
          {raceClock(result.ms)}
        </div>
        <Paid prizes={result.prizes} xp={result.xp} />
        {next && (
          <p className="farm-line">
            {MEDAL_NAMES[next]} asks {raceClock(medalTime(next))}.
          </p>
        )}
      </Shell>
    )
  }
  if (result.what === 'delivered')
    return (
      <Shell
        title="Delivered!"
        art={art('tractor')}
        sub={
          <>
            <span className="tag">{clock(Math.floor(result.seconds))}</span>
            <span className={`tag${result.knocks ? '' : ' ok'}`}>{result.knocks ? `${result.knocks} ${result.knocks === 1 ? 'knock' : 'knocks'}` : 'No knock'}</span>
          </>
        }
        foot={{ action: { label: 'Back to the farm', onPress: () => leave() } }}
        onClose={close}
      >
        <div className="drive-paid">
          <span className="tag">
            <Coins n={result.coins} />
          </span>
          <span className="tag level" title="The tip for the time it took">
            Tip +<Coins n={result.tip} />
          </span>
          {[...new Set(result.items)].map((item) => (
            <ItemPic key={item} id={item} count={result.items.filter((i) => i === item).length} />
          ))}
        </div>
      </Shell>
    )
  const frame = LADDERS['tractor-strength']
  const topped = ladderLevel('tractor-strength') >= frame.levels
  return (
    <Shell
      title="The load is lost"
      art={art('warning')}
      sub={<span className="tag">{result.back > 0 ? backWords(result.back) : 'Nothing was aboard'}</span>}
      foot={{ cancel: back, action: topped ? undefined : { label: 'Garage', onPress: () => leave('garage') } }}
      onClose={close}
    >
      <p className="farm-line">
        The tractor took {result.knocks} {result.knocks === 1 ? 'knock' : 'knocks'}. The goods are back in your stores.
      </p>
      {!topped && (
        <p className="farm-line">
          <b>{frame.name}</b>, in the garage: {frame.blurb.toLowerCase()}
        </p>
      )}
    </Shell>
  )
}
