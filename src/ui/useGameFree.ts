import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useStory } from '../film/films'
import { useFilm } from '../film/state'
import { AWAY_TELLS, awaySummary, currentSlot, farm, stepsBusy, useFarm } from '../farm/state'
import { useCalendarDay } from '../farm/useDaily'
import { lastPress } from '../lib/interaction'
import { playerState } from '../lib/playerState'
import { useWalk } from '../lib/route/walking'
import { useHome } from '../store'
import { cardShowing, cardTurn, mayOpen, newVisit, stepsEndedThisVisit, subscribeCards } from './cardQueue'

// Nothing is over the game: you are playing, on a map that is in view (no curtain, no drive), and there is no panel, no
// screen, no settings, no edit or decorate mode, no film or story film, and no welcome-back card waiting to open. What
// comes by itself waits for it: the cards that open by themselves (./cardQueue.ts; a toast too: `toast`), and a new
// farm's next step. A card that opened is a panel (the welcome back, the day's gift), so it is over the game as one;
// "Unlocked!" is not: like the level's show it plays over the game without stopping it (the steps' hint stays under
// it), and only the queue waits for it to end. On the track (src/drive) the game is never free: a card that opened in
// the middle of a run took the driver's hands off the wheel while the run's clock went on, so what comes by itself
// waits until you are back. So does the desert's challenge behind its old gate, whose clock runs too (src/wilds).

type Home = ReturnType<typeof useHome.getState>

/** In the middle of one of the desert's challenges (src/farm/wilds.ts): what comes by itself waits, as on the track. */
const inChallenge = (map: Home['map']) => map === 'wilds' && farm.wilds.desert.run !== null

/** Something of the game's own is over it (`toast`: a word at the top counts too). */
const over = (s: Home, toast: boolean) =>
  s.phase !== 'playing' || !s.mapReady || s.curtain || s.map === 'track' || inChallenge(s.map) || !!(s.panel || s.editing || s.decorating || s.screen || s.settingsOpen || (toast && s.toast))

/** Nothing of the game's own is over it now. */
const nothingOver = (toast: boolean) => !over(useHome.getState(), toast) && useFilm.getState().on === null && useStory.getState().on === null

/** The welcome back waits to open: it comes first, and holds back what comes by itself. */
const welcomeWaits = () => awaySummary() !== null && mayOpen('away')

/** Whether nothing is over the game now (`toast`: a word at the top counts too). For a check a moment later. */
export function gameFree({ toast = false } = {}) {
  return nothingOver(toast) && !welcomeWaits()
}

/** Follows the cards, the farm (the welcome back's report) and the game's state. */
const followCards = (f: () => void) => {
  const off = [subscribeCards(f), useFarm.subscribe(f), useHome.subscribe(f)]
  return () => off.forEach((o) => o())
}
const noCard = () => cardShowing() === null

/** Whether nothing of the game's own is over it, kept as it changes. */
function useNothingOver(toast: boolean) {
  const playing = useHome((s) => s.phase === 'playing' && s.mapReady && !s.curtain && s.map !== 'track')
  const busy = useHome((s) => !!(s.panel || s.editing || s.decorating || s.screen || s.settingsOpen || (toast && s.toast)))
  const run = useFarm(() => farm.wilds.desert.run !== null) && useHome.getState().map === 'wilds'
  const film = useFilm((s) => s.on !== null)
  const story = useStory((s) => s.on !== null)
  return playing && !busy && !run && !film && !story
}

/** Whether nothing is over the game, kept as it changes (`toast`: a word at the top counts too). */
export function useGameFree({ toast = false } = {}) {
  const clear = useNothingOver(toast)
  const waits = useSyncExternalStore(followCards, welcomeWaits)
  return clear && !waits
}

/** How long the game is free, with nothing over it, before a card opens by itself (ms): the world first, then the card. */
const BEAT_MS = 900

/** A visit begins (./cardQueue.ts, `newVisit`): as the page is shown again after AWAY_TELLS or more hidden, as a time
 *  away is told (the farm's report: the page closed or asleep that long), as the day changes while the game is open (a
 *  new day's gift), and on another farm (another slot, or one started again: its XP fell, as it never does in play). And
 *  a new farm's first steps ending in this visit is noted (`stepsEndedThisVisit`). */
function useVisits() {
  const day = useCalendarDay()
  const seenDay = useRef(day)
  useEffect(() => {
    if (day === seenDay.current) return
    seenDay.current = day
    newVisit()
  }, [day])
  useEffect(() => {
    let hiddenAt: number | null = null
    const shown = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now()
      else if (hiddenAt !== null) {
        if (Date.now() - hiddenAt >= AWAY_TELLS * 1000) newVisit()
        hiddenAt = null
      }
    }
    document.addEventListener('visibilitychange', shown)
    let report = awaySummary()
    let slot = currentSlot()
    let points = farm.xp.points
    let running = stepsBusy()
    const off = useFarm.subscribe(() => {
      const r = awaySummary()
      const s = currentSlot()
      const p = farm.xp.points
      if ((r && r !== report) || s !== slot || p < points) newVisit()
      report = r
      slot = s
      points = p
      const now = stepsBusy()
      if (running && !now && farm.firstSteps.over) stepsEndedThisVisit()
      running = now
    })
    return () => {
      document.removeEventListener('visibilitychange', shown)
      off()
    }
  }, [])
}

/** Whether a card may open by itself now: nothing over the game (a toast counted, the welcome back waiting not: it is
 *  the first of them), no card showing, and you are not walking by yourself to a mark (src/lib/route): a panel opening
 *  stops the walk, so the welcome back's own "Go there" was cancelled a second later by the day's gift. The card comes
 *  as the walk ends. */
export const cardMayOpen = () => nothingOver(true) && noCard() && useWalk.getState().id === null

/** A pause in play: you stand still and have pressed nothing for a moment. */
const PAUSE_MS = 3000
export const pauseNow = () => playerState.speed < 0.3 && performance.now() - lastPress.at > PAUSE_MS

/** Opens the cards that open by themselves (./cardQueue.ts), one at a time: once one has been able to open for a beat
 *  (`cardMayOpen`), the next due in order, within the visit's budget. */
export function CardWatcher() {
  const clear = useNothingOver(true)
  const none = useSyncExternalStore(followCards, noCard)
  const walking = useWalk((s) => s.id !== null)
  const free = clear && none && !walking
  useVisits()
  useEffect(() => {
    if (!free) return
    // (looked at again each beat while free: a card comes due as the farm changes, the day turns, a level is reached)
    const t = window.setInterval(() => {
      if (cardMayOpen()) cardTurn(true, pauseNow())
    }, BEAT_MS)
    return () => window.clearInterval(t)
  }, [free])
  return null
}
