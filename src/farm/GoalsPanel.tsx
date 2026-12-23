import { useEffect, useRef } from 'react'
import { useHome } from '../store'
import { GoalsCard } from './GoalsCard'
import { goalsNow, reachedKey } from './goals'
import { goalsView } from './goalsView'
import { claimGoal, farm, useFarm } from './state'

// The goals board (src/farm/goals.ts): the trophy in the chips at the top opens it, with how many goals are reached
// and wait to be claimed. It reads the farm; how it looks is ./GoalsCard.tsx (the medal case), what it shows
// ./goalsView.ts. A claim is the farm's (claimGoal): its coins, and the building material the silo or the barn is
// shortest of.

export function GoalsPanel() {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  return <GoalsCard v={goalsView(farm)} onClaim={claimGoal} onClose={close} />
}

/** How many goals wait to be claimed, for the trophy at the top; it tells you, once, when one is reached: the one just
 *  reached, by its own name, whatever else waits on the board already. */
export function useGoalsReady() {
  useFarm((s) => s.rev)
  const reached = goalsNow(farm).filter((g) => g.done)
  const ready = reached.length
  const told = useRef(reached.map(reachedKey))
  useEffect(() => {
    const now = goalsNow(farm).filter((g) => g.done)
    const g = now.find((x) => !told.current.includes(reachedKey(x)))
    // (more wait than did: a claim whose goal's next step is reached already is no news)
    if (g && now.length > told.current.length) useHome.getState().showToast(`Goal reached: ${g.def.say(g.target)} — claim it on the board`, 'trophy', { news: true })
    told.current = now.map(reachedKey)
  }, [ready])
  return ready
}
