import { useEffect, useState } from 'react'
import { useFrame, useThree, type RootState } from '@react-three/fiber'
import { debugSet } from '../lib/debug'
import { useSettings } from '../settings'

// The frames a second the player chose (Settings → Graphics → Frame rate): 60 by default, the screen's own pace (the
// loop draws every frame of the screen); 30 to save the battery and keep a steady pace on a phone that cannot hold 60
// (the loop draws on demand, and the pacer asks for every other frame of the screen). Whatever holds the frames still
// for a while (a change of map, the warm-up, a film) lets them go again with `runFrames`, so the choice holds after it.

export type FrameRate = 60 | 30

/** The loop a rate runs on. */
export const loopFor = (rate: FrameRate): 'always' | 'demand' => (rate === 30 ? 'demand' : 'always')

/** Whether a frame is due at `now` (ms) for `rate`, the last asked for at `last`: a few ms early is on time (the
 *  screen's frames come at their own pace, a little either side). */
export const frameDue = (now: number, last: number, rate: number) => now - last >= 1000 / rate - 4

/** The frames going again after a hold, at the rate the player chose. */
export function runFrames(setFrameloop: RootState['setFrameloop']) {
  setFrameloop(loopFor(useSettings.getState().frameRate))
}

/** In the canvas: keeps the loop at the chosen rate (switched at once, unless something holds the frames still), and
 *  at 30 asks for a frame every other frame of the screen. */
export function FramePacer() {
  const rate = useSettings((s) => s.frameRate)
  const get = useThree((s) => s.get)
  // ?debug: a test that opens a page of its own holds this one still meanwhile (tests/e2e/helpers.ts): left in play in
  // software it took most of the runner (350 % of a core: the frames and, even with them held, the compositor going on
  // with the interface's animations), and the other page ran three to five times slower than alone, past its timeouts.
  // Held: no frame and the page unpainted (10 %). Only what the hold stopped is let go again
  useEffect(() => {
    let held = false
    let hid = false
    debugSet('frames', {
      hold(on: boolean) {
        const s = get()
        const root = document.documentElement.style
        if (on) {
          if (s.frameloop !== 'never') {
            held = true
            s.setFrameloop('never')
          }
          if (root.visibility !== 'hidden') {
            hid = true
            root.visibility = 'hidden'
          }
          return
        }
        if (hid) {
          hid = false
          root.visibility = ''
        }
        if (held) {
          held = false
          runFrames(s.setFrameloop)
        }
      },
    })
  }, [get])
  useEffect(() => {
    const s = get()
    if (s.frameloop !== 'never') s.setFrameloop(loopFor(rate))
    if (rate !== 30) return
    let raf = 0
    let last = 0
    const tick = (now: number) => {
      const st = get()
      if (st.frameloop === 'demand' && frameDue(now, last, rate)) {
        last = now
        st.invalidate()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [rate, get])
  return null
}

// `?fps` in the address (any page, a player's too: it changes nothing else): the frames a second really drawn, in a
// small readout at the bottom of the screen, to measure a phone as it plays.

/** Whether the readout was asked for. */
export const fpsAsked = typeof location !== 'undefined' && new URLSearchParams(location.search).has('fps')

/** The frames drawn since the page opened (counted in the canvas by FrameCount). */
const drawn = { frames: 0 }

/** In the canvas: counts each frame drawn (for `?fps`, and for the rate Settings → Graphics shows). */
export function FrameCount() {
  useFrame(() => {
    drawn.frames++
  })
  return null
}

/** The frames drawn over the last half second, as a rate, read again every half second while `on` (0 until the first
 *  reading, and while off). */
export function useFps(on = true): number {
  const [fps, setFps] = useState(0)
  useEffect(() => {
    if (!on) return
    let from = drawn.frames
    let at = performance.now()
    const t = setInterval(() => {
      const now = performance.now()
      setFps(Math.round(((drawn.frames - from) * 1000) / (now - at)))
      from = drawn.frames
      at = now
    }, 500)
    return () => {
      clearInterval(t)
      setFps(0)
    }
  }, [on])
  return fps
}

/** The readout: the frames drawn over the last half second, as a rate. */
export function FpsMeter() {
  const fps = useFps()
  return (
    <div className="fps-meter" aria-hidden="true">
      {fps} fps
    </div>
  )
}
