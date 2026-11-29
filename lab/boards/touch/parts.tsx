import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import type { ActionIcon } from '../../../src/lib/interaction'
import { DEAD, PAD, RUN_AT, leftSide, measure, type Size } from './place'
import houseUp from './house-upright.jpg'
import houseSide from './house-sideways.jpg'

// What both variants of the touch board share: the state, the screen's size as it turns, the living room behind (a
// still of the game with no interface on it, for the dark floor), and the stick's finger: it comes to where the thumb
// lands in its area, follows it, runs past its ring and goes home when let go, as the game's does
// (src/ui/TouchControls.tsx, Stick), writing the knob's place straight on the page.

export interface Act {
  icon: ActionIcon
  /** what a screen reader and the tests read (the game's label) */
  label: string
}

export interface TouchState {
  /** the yard (a bright path and grass) or the living room (a dark wooden floor, a pale wall) */
  where: 'yard' | 'house'
  /** what the round button does here, and a second thing in reach beside it (none: nothing in reach) */
  main: Act | null
  second: Act | null
  /** the stick has just walked for the first time: the three buttons over it come in now */
  first: boolean
}

/** The screen's size, measured again as it turns. */
export function useSize(): Size {
  const [size, setSize] = useState(() => measure())
  useEffect(() => {
    const fit = () => setSize(measure())
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [])
  return size
}

/** The living room behind the controls (the frame's still is the yard). */
export function House({ size }: { size: Size }) {
  return <img className="v-touch-house" src={size.landscape ? houseSide : houseUp} alt="" draggable={false} />
}

export type StickState = 'rest' | 'walk' | 'run'

/** The stick's finger: its area's handlers, and refs for its base and knob, moved on the page (no render a move). The
 *  base gets `data-state` and, while held, `--angle` (where it points, from up, clockwise) and `--push` (0 to 1). */
export function useStickPad(size: Size, onWalk?: () => void) {
  const side = leftSide(size)
  const base = Math.round(size.stick * 0.62)
  const r = base / 2
  const knob = Math.round(base * 0.48)
  const home = { x: PAD + size.stick / 2, y: side.zoneH - PAD - size.stick / 2 }
  const ring = useRef<HTMLDivElement>(null)
  const knobEl = useRef<HTMLDivElement>(null)
  const held = useRef<{ id: number; x: number; y: number; left: number; top: number } | null>(null)
  const walked = useRef(false)

  const show = (x: number, y: number, dx: number, dy: number, state: StickState) => {
    const el = ring.current
    if (el) {
      el.style.transform = `translate(${x - r}px, ${y - r}px)`
      el.dataset.state = state
      el.style.setProperty('--angle', `${Math.atan2(dx, -dy)}rad`)
      el.style.setProperty('--push', String(Math.min(1, Math.hypot(dx, dy) / r)))
    }
    if (knobEl.current) knobEl.current.style.transform = `translate(${dx}px, ${dy}px)`
  }
  const release = () => {
    held.current = null
    show(home.x, home.y, 0, 0, 'rest')
    if (walked.current) onWalk?.()
    walked.current = false
  }
  const move = (e: PointerEvent) => {
    const h = held.current
    if (!h || h.id !== e.pointerId) return
    let dx = e.clientX - h.left - h.x
    let dy = e.clientY - h.top - h.y
    const d = Math.hypot(dx, dy)
    if (d > r) {
      dx *= r / d
      dy *= r / d
    }
    const push = Math.min(1, d / r)
    show(h.x, h.y, dx, dy, push > RUN_AT ? 'run' : 'walk')
    if (push >= DEAD) walked.current = true
  }
  const zone = {
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      e.preventDefault()
      if (held.current) return
      const box = e.currentTarget.getBoundingClientRect()
      const x = Math.max(r + 4, e.clientX - box.left)
      const y = Math.min(side.zoneH - r - 4, e.clientY - box.top)
      held.current = { id: e.pointerId, x, y, left: box.left, top: box.top }
      e.currentTarget.setPointerCapture(e.pointerId)
      // (held, it shows at once: lit, where the thumb is, before it walks)
      show(x, y, 0, 0, 'walk')
      move(e)
    },
    onPointerMove: move,
    onPointerUp: (e: PointerEvent) => held.current?.id === e.pointerId && release(),
    onPointerCancel: (e: PointerEvent) => held.current?.id === e.pointerId && release(),
    onLostPointerCapture: (e: PointerEvent) => held.current?.id === e.pointerId && release(),
  }
  return { side, base, r, knob, home, ring, knobEl, zone }
}
