import { useEffect, useMemo } from 'react'
import { Loading, type LoadView as GameView } from '../../../src/ui/Loading'
import { CREEP_MS, EVEN, arcFrames } from '../../../src/ui/loadPace'
import { loadView, useLive, type LoadingState } from './load'

// Today, drawn live: the game's own loading screen (src/ui/Loading.tsx, its CSS: the farm's tear-off calendar) fed with
// the board's state as it goes on. The marker's three strokes are the game's own run of them (src/ui/loadPace.ts,
// arcFrames: one clock), from where the state puts the way, over RUN_MS.

/** How long the strokes' run here is (ms to the even pace's end), and a stroke's turn when `v` of it is drawn
 *  (src/ui/Loading.tsx: three strokes of 110°). */
const RUN_MS = 20_000
const turnOf = (v: number) => `${v * 110}deg`

export function TodayLive({ s, onPlay }: { s: LoadingState; onPlay: () => void }) {
  const live = useLive(s)
  const v = loadView(live)
  const ring = useMemo(() => {
    // the game's own run of the three strokes (one clock), from where the state puts the way
    const c = (Math.min(v.p, EVEN) / EVEN) * RUN_MS
    return [0, 1, 2].map((i) => (node: HTMLElement | null) => {
      if (!node || typeof node.animate !== 'function') return
      const a = node.animate(
        arcFrames(i as 0 | 1 | 2, RUN_MS).map((k) => ({ offset: k.offset, rotate: turnOf(k.v), easing: k.easing ?? 'linear' })),
        { duration: RUN_MS + CREEP_MS, fill: 'forwards' },
      )
      a.currentTime = c
    })
    // (once: the strokes then run on by themselves)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // a tap once ready goes on, as in the game (the menu takes its place)
  useEffect(() => {
    if (!v.ready) return
    const t = setTimeout(() => addEventListener('click', onPlay, { once: true }), 300)
    return () => {
      clearTimeout(t)
      removeEventListener('click', onPlay)
    }
  }, [v.ready, onPlay])
  const game: GameView = { p: v.p, ring: (i) => ring[i], pct: v.pct, step: v.step, line: v.line, left: v.left, ready: v.ready, again: v.again, offline: false }
  return <Loading v={game} away={live.away ? 3 * 3_600_000 : null} />
}
