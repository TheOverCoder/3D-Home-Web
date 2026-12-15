import { useEffect, useRef } from 'react'
import { uiClick } from '../../audio/sound'
import { runMs } from '../../drive/run'
import { canStart, leaveTrack, live, startDrive, stopDrive, useDrive } from '../../drive/session'
import { clock } from '../../lib/time'
import { useHome } from '../../store'
import { TopSlot } from '../../ui/TopStack'
import { art } from '../../ui/art'
import { coinSum } from '../../ui/coinSum'
import { X } from '../../ui/glyphs'
import { RACE, knocksWords, raceClock } from '../special'
import { specialTip, useFarm } from '../state'
import './Run.css'

// The top of the screen while you drive (src/drive: the track's map): the run's chip in its own slot of the column.
// Waiting on the grid it offers Start and Leave; counting, the seconds; driving, the clock counting up — a race's to
// the tenth with its lap, a delivery's with the tip still to be had falling beside it and the knocks the load can
// still take. The clock is written straight into the page once a frame from the run itself (no render a tick).

/** Leaves the track: the drive back to where you came from. */
function leave() {
  if (leaveTrack()) uiClick()
}
function start() {
  if (startDrive()) uiClick()
}

export function RunHud() {
  const { kind, phase, lap, count, knocks } = useDrive()
  useFarm((s) => s.rev)
  // a card open over the drive has Start and Leave on it: the chip does not say them twice
  const carded = useHome((s) => s.panel !== null)
  const time = useRef<HTMLSpanElement>(null)
  const tip = useRef<HTMLSpanElement>(null)
  const most = live.run?.spec.knocks ?? 0
  useEffect(() => {
    if (phase !== 'go') return
    let frame = 0
    const draw = () => {
      const run = live.run
      if (run) {
        const ms = runMs(run)
        const words = kind === 'race' ? raceClock(ms) : clock(Math.floor(ms / 1000))
        if (time.current && time.current.textContent !== words) time.current.textContent = words
        // (the farm's own sum: what the delivery pays for this time, delivery day's strength in it)
        const left = `+${coinSum(specialTip(ms / 1000))}`
        if (tip.current && tip.current.textContent !== left) tip.current.textContent = left
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [phase, kind])
  if (carded && phase !== 'go' && phase !== 'count') return null
  return (
    <TopSlot name="run">
      <div className={`run-chip run-${phase}`} role="status" data-phase={phase}>
        {phase === 'count' ? (
          <b className="run-count" aria-label={`Starting in ${count}`}>
            {count}
          </b>
        ) : phase === 'go' ? (
          <>
            <span className="run-clock" ref={time} aria-label="Time">
              {kind === 'race' ? raceClock(0) : clock(0)}
            </span>
            {kind === 'race' ? (
              <span className="tag">
                Lap {Math.min(RACE.laps, lap + 1)}/{RACE.laps}
              </span>
            ) : (
              <>
                <span className="run-tip" title="The tip still to be had">
                  <img src={art('coin')} alt="Tip" />
                  <span ref={tip}>+{coinSum(specialTip(0))}</span>
                </span>
                <span className="run-knocks" aria-label={knocksWords(Math.max(0, most - knocks))}>
                  <img src={art('red-heart')} alt="" />
                  {Math.max(0, most - knocks)}
                </span>
              </>
            )}
            {kind === 'race' && (
              <button className="btn small soft round" onClick={stopDrive} aria-label="Stop the race">
                <X weight="bold" />
              </button>
            )}
          </>
        ) : (
          <>
            {canStart() && (
              <button className="btn small" onClick={start} aria-label={kind === 'race' ? 'Start the race' : 'Start the delivery'}>
                Start
              </button>
            )}
            <button className="btn small soft" onClick={leave} aria-label="Leave the track">
              Leave
            </button>
          </>
        )}
      </div>
    </TopSlot>
  )
}
