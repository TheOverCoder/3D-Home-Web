import { leaveTrack } from '../../drive/session'
import { uiClick } from '../../audio/sound'
import { TopSlot } from '../../ui/TopStack'
import './Run.css'

// The top of the screen while you drive (src/drive: the track's map): the run's chip in its own slot of the column.

/** Leaves the track: the drive back to where you came from. */
function leave() {
  if (leaveTrack()) uiClick()
}

export function RunHud() {
  return (
    <TopSlot name="run">
      <div className="run-chip" role="status">
        <button className="btn small soft" onClick={leave} aria-label="Leave the track">
          Leave
        </button>
      </div>
    </TopSlot>
  )
}
