import { useEffect, useState } from 'react'
import { BEDS, EXPANSIONS } from '../../../src/farm/data'
import { iconUrl } from '../../../src/farm/icons'
import { lockedAt } from '../../../src/farm/unlocks'
import { art } from '../../../src/ui/art'

// The tag board's states and what the game says of each (src/farm/panels/Build.tsx, src/ui/ThingTag.tsx): a staked-out
// bed (BEDS' row with a price) or a field of beds (EXPANSIONS), the coins the farm has, its level (the lock is the
// game's own, lockedAt on UNLOCKS), and where the thing is on the yard's still (the roped-out plot behind the beds).

export interface TagState {
  coins: number
  level: number
  /** a staked-out bed, or the East beds (a field: three beds, opens at level 5) */
  thing: 'bed' | 'east'
  /** the card already open (as after a tap on the tag) */
  open: boolean
}

export interface Thing {
  title: string
  blurb: string
  pic: string
  price: number
  /** the level it opens at, while the farm's is lower */
  lock: number | null
  /** what the tag says to a screen reader (the game's label) */
  label: string
}

export function thingOf(s: TagState): Thing {
  if (s.thing === 'east') {
    const e = EXPANSIONS.east
    const lock = lockedAt('upgrade:east', s.level)
    return { title: e.name, blurb: e.blurb, pic: iconUrl('wheat'), price: e.price, lock, label: lock !== null ? `${e.name} · opens at level ${lock}` : `${e.name} · ${e.price} coins` }
  }
  const price = BEDS.find((b) => (b.price ?? 0) > 0)?.price ?? 30
  const lock = lockedAt('bed', s.level)
  return { title: 'A new bed', blurb: 'One more raised bed to plant in.', pic: art('hammer'), price, lock, label: `Build a bed · ${price} coins` }
}

/** The roped-out plot on the yard's still (lab/stills/yard-*.jpg, in its CSS pixels): where the tag hangs from. */
const PLOT = { upright: { x: 104, y: 470, w: 390, h: 844 }, sideways: { x: 378, y: 226, w: 844, h: 390 } }

/** That point on this screen: the still covers it from its top (upright, centred) or its top left (sideways). */
export function usePlot() {
  const [room, setRoom] = useState(() => ({ w: innerWidth, h: innerHeight }))
  useEffect(() => {
    const fit = () => setRoom({ w: innerWidth, h: innerHeight })
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [])
  const wide = room.w > room.h
  const p = wide ? PLOT.sideways : PLOT.upright
  const k = Math.max(room.w / p.w, room.h / p.h)
  const ox = wide ? 0 : (room.w - p.w * k) / 2
  return { x: ox + p.x * k, y: p.y * k, wide }
}
