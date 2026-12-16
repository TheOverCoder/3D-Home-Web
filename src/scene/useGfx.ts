import { useMemo } from 'react'
import { gfxOf, type Gfx } from '../lib/graphics'
import { profile } from '../lib/profile'
import { useSettings } from '../settings'
import { useHome } from '../store'

/** What the picture is drawn with now (src/lib/graphics.ts): the preset's values on this device, the player's pins
 *  over them. Made again when the preset moves or a pin changes. */
export function useGfx(): Gfx {
  const quality = useHome((s) => s.quality)
  const picks = useSettings((s) => s.gfx)
  return useMemo(() => gfxOf(profile, quality, picks), [quality, picks])
}

/** The same, read once (outside a component). */
export const gfxNow = (): Gfx => gfxOf(profile, useHome.getState().quality, useSettings.getState().gfx)
