import { useEffect, useState } from 'react'
import { rattle } from '../audio/sound'
import { useHome } from '../store'
import { LevelCard } from './LevelCard'
import { levelView } from './levelView'
import { nextSaving } from './economy'
import { currentSlot, farm, openGifts, opensOn, readyOnFarm, sawLevel, useFarm } from './state'
import { levelOf } from './xp'

// The level's card (the level chip at the top opens it): how far into the level, its four gift boxes (open what the
// bar has reached, and every one waiting from before), what the next level brings and opens, and what the levels reached
// since it was last open brought by themselves and opened. It reads the farm; how it looks is ./LevelCard.tsx.

/** The XP the card showed when it was last open (this visit, this farm): what was gained since lights up on its bar. */
let shown: { slot: number; points: number } | null = null

export function LevelPanel() {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  // as the card opens: what was gained since it was last open, the level just reached and what the levels since then
  // opened (told once, then seen)
  const [news] = useState(() => {
    const { arrived, opened } = levelView(farm.xp.points, farm.xp.paid, farm.gifts, { opensOn })
    return { gain: shown?.slot === currentSlot() ? Math.max(0, farm.xp.points - shown.points) : 0, arrived, opened }
  })
  useEffect(() => {
    shown = { slot: currentSlot(), points: farm.xp.points }
    sawLevel()
  }, [])
  const opens = opensOn(levelOf(farm.xp.points) + 1)
  const v = { ...levelView(farm.xp.points, farm.xp.paid, farm.gifts, { gain: news.gain, ready: readyOnFarm(), opens, saving: nextSaving(farm) }), arrived: news.arrived, opened: news.opened }
  return <LevelCard v={v} onOpen={openGifts} onClose={close} onShake={rattle} />
}
