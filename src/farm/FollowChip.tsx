import { m } from 'motion/react'
import { useEffect, useRef } from 'react'
import { uiClick } from '../audio/sound'
import { useWalk, walkTo } from '../lib/route/walking'
import { useHome } from '../store'
import { art } from '../ui/art'
import { X } from '../ui/glyphs'
import { ItemPic } from '../ui/ItemPic'
import { nope, POP, SINK } from '../ui/motion'
import { TopSlot } from '../ui/TopStack'
import { useGameFree } from '../ui/useGameFree'
import { followOf, orderOf, type LinkDo } from './followOrder'
import { followTo, unfollow, useFollowing } from './following'
import { GAME_WAYS } from './goods/ways'
import { farm, machineOwned, stepsBusy, useFarm } from './state'
import { walkTarget } from './walkTargets'
import './FollowChip.css'

// The order you follow (./following.ts: the board's "Show me" was pressed), a small chip in the top column: the good the
// order is short of and how many of it there are ("2/3"), and the next thing to do for it (./followOrder.ts) — its word,
// and its picture where it is another good (the cake's wheat: Plant). A tap walks there, again it stops; once the stores
// hold everything it says "Send it" and walks to the office. The ✕ drops it. It lies still, and nothing is lost by leaving
// it: no clock, no loop, never in the save. It goes with its order (sent, declined), and stands back while a new farm's
// first steps run, under a panel, in the edit mode and with the top of the screen cleared.

/** The picture of what is about no one good. */
const ART: Partial<Record<LinkDo, string>> = { send: art('clipboard'), drive: art('tractor'), free: art('basket') }

export function FollowChip() {
  useFarm((s) => s.rev)
  const id = useFollowing((s) => s.id)
  const to = useFollowing((s) => s.to)
  const walking = useWalk((s) => s.id)
  const onFarm = useHome((s) => s.map === 'farm')
  const free = useGameFree() && onFarm
  const chip = useRef<HTMLDivElement>(null)
  const order = id === null ? null : orderOf(farm, id)
  // sent, declined, or another farm loaded: followed no more
  const gone = id !== null && !order
  useEffect(() => {
    if (gone) unfollow()
  }, [gone])
  const f = order && free && !stepsBusy() ? followOf(farm, order, machineOwned) : null
  if (!f) return null
  const { link } = f
  const going = to !== null && walking === to
  // (a remote owned opens its machine or its tool from here, as the board's own way does)
  const go = link.good && link.do !== 'send' ? GAME_WAYS.go(link.good) : null
  const remote = go?.kind === 'open' ? go : null
  const walk = () => {
    if (remote) return remote.run()
    const there = walkTarget(link.target)
    if (!there) return void nope(chip.current)
    uiClick()
    followTo(there)
    walkTo(there)
  }
  const count = f.good ? `${f.have} of ${f.want} in. ` : ''
  return (
    <TopSlot name="follow">
      <m.div ref={chip} className={`follow-chip${going ? ' going' : ''}`} variants={POP} initial="hidden" animate="show">
        <m.button
          className="follow-go"
          {...SINK}
          onClick={walk}
          aria-pressed={going}
          aria-label={`The order you follow: ${count}${link.say} — ${remote ? remote.words : going ? 'walking there, tap to stop' : 'walk there'}`}
          data-do={link.do}
        >
          {f.good ? (
            <>
              <ItemPic id={f.good} />
              <b className="follow-count">
                {f.have}/{f.want}
              </b>
            </>
          ) : (
            <img className="art" src={ART[link.do]} alt="" draggable={false} />
          )}
          <span className="follow-next">
            {f.good && link.good !== f.good && (link.good ? <ItemPic id={link.good} /> : <img className="art" src={ART[link.do]} alt="" draggable={false} />)}
            {link.word}
          </span>
        </m.button>
        <button
          className="follow-x"
          onClick={() => {
            uiClick()
            unfollow()
          }}
          aria-label="Stop following this order"
        >
          <X weight="bold" />
        </button>
      </m.div>
    </TopSlot>
  )
}
