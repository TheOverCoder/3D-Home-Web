import { useEffect, useRef } from 'react'
import { clock } from '../../lib/time'
import { useHome } from '../../store'
import { TopSlot } from '../../ui/TopStack'
import { art } from '../../ui/art'
import { House } from '../../ui/glyphs'
import { wilds, wildsNow } from '../../wilds/here'
import { useWildsRev } from '../../wilds/live'
import { bagUsed, farm, useFarm } from '../state'
import { bagHolds } from '../wilds'
import { headHome } from './Cards'
import { bagChip, hintOf, runTimed, runWords } from './view'
import '../drive/Run.css'
import './Wilds.css'

// The top of the screen behind the old gates, in the run's own slot of the column: Home, always; in the wild country the
// bag (12/20, a press opens it); in the desert the camels' or the lamps' count and clock, with the map what to do. A world
// you have done nothing in yet says where to begin under it. On the farm only the bag, while something waits in it for
// room. The clock is written straight into the page once a frame (no render a tick), as a drive's is.

function BagButton() {
  const held = bagUsed()
  const holds = bagHolds(farm.ladders)
  return (
    <button className="btn small soft wc-bag" onClick={() => useHome.getState().openPanel({ kind: 'bag' })} aria-label={`Your bag: ${held} of ${holds}`}>
      <img src={art('shopping-bags')} alt="" />
      {held}/{holds}
    </button>
  )
}

/** The bag on the farm: what is left in it, waiting for room in the silo or the barn. */
export function BagWaiting() {
  useFarm((s) => s.rev)
  if (!bagChip('farm', bagUsed())) return null
  return (
    <TopSlot name="run">
      <div className="run-chip wc-chip at-farm">
        <BagButton />
      </div>
    </TopSlot>
  )
}

export function WildsHud() {
  useFarm((s) => s.rev)
  const time = useRef<HTMLSpanElement>(null)
  const { world } = wildsNow()
  const run = world === 'desert' ? farm.wilds.desert.run : null
  const timed = runTimed(run)
  // (in a cottage the hint is behind you)
  const inside = useWildsRev(() => wilds.inside !== null)
  const hint = inside ? null : hintOf(world, farm.wilds)
  useEffect(() => {
    if (!timed) return
    let frame = 0
    const draw = () => {
      const words = clock(farm.wilds.desert.run?.left ?? 0)
      if (time.current && time.current.textContent !== words) time.current.textContent = words
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [timed])
  return (
    <TopSlot name="run">
      <div className="wc-top">
        <div className="run-chip wc-chip" role="status">
          {bagChip(world, bagUsed()) && <BagButton />}
          {run?.kind === 'map' ? (
            <button className="btn small soft" onClick={() => useHome.getState().openPanel({ kind: 'sketch' })} aria-label="Look at the old map">
              <img src={art('open-book')} alt="" />
              {runWords(run)}
            </button>
          ) : (
            run && <b className="wc-count">{runWords(run)}</b>
          )}
          {run && timed && (
            <span className="run-clock" ref={time} aria-label="Time left">
              {clock(run.left)}
            </span>
          )}
          <button className="btn small soft" onClick={headHome} aria-label="Home, to the farm">
            <House weight="fill" />
            Home
          </button>
        </div>
        {hint && <p className="wc-hint">{hint}</p>}
      </div>
    </TopSlot>
  )
}
