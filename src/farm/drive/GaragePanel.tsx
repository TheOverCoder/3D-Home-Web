import { useHome } from '../../store'
import { Purse, Shell } from '../../ui/Sheet'
import { art } from '../../ui/art'
import { LadderRow } from '../Ladder'
import { GARAGE_LADDERS, tractorKnocks, tractorTop } from '../data'
import { ladderLevel, useFarm } from '../state'

// The garage, at the tractor's yard: the tractor you drive on a special order's delivery (src/drive), made faster (a
// quicker drive earns a bigger tip) and stronger (one more knock before the load is lost), a step at a time — a row a
// ladder (../Ladder.tsx), as the shop's.

export function GaragePanel() {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  return (
    <Shell
      title="Garage"
      art={art('tractor')}
      sub={
        <>
          <Purse />
          <span className="tag">{Math.round(tractorTop(ladderLevel('tractor-speed')) * 3.6)} km/h</span>
          <span className="tag">{tractorKnocks(ladderLevel('tractor-strength'))} knocks</span>
        </>
      }
      onClose={close}
    >
      <p className="farm-line">Your tractor, for the special orders you deliver yourself.</p>
      <div className="farm-list">
        {GARAGE_LADDERS.map((id) => (
          <LadderRow key={id} id={id} />
        ))}
      </div>
    </Shell>
  )
}
