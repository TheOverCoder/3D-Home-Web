import type { CSSProperties } from 'react'

// Where the touch controls stand: a copy of src/ui/TouchControls.tsx's measure, place and leftSide (not exported
// there), so "today" and the proposal stand exactly where the game puts them. Their places are the game's rules, not
// the design's: the proposal changes how the controls look and answer, never where they are.

export const PAD = 14
export const TOOL = 44
export const TOOL_GAP = 8
/** past this share of its reach the stick runs, and inside DEAD it does nothing yet (src/lib/stick.ts) */
export const RUN_AT = 0.8
export const DEAD = 0.14
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export function measure(w = innerWidth, h = innerHeight) {
  const short = Math.min(w, h)
  const landscape = w > h
  const stick = Math.round(clamp(short * 0.36, 112, 164))
  const main = Math.round(clamp(short * 0.22, 70, 92))
  const sat = Math.round(clamp(short * 0.15, 50, 62))
  const ring = main / 2 + 16 + sat / 2
  return { w, stick, main, sat, ring, landscape }
}
export type Size = ReturnType<typeof measure>

const SLOTS = { up: Math.PI / 2, upLeft: (Math.PI * 3) / 4, left: Math.PI } as const
export type Slot = keyof typeof SLOTS

export function place(s: Size, slot: Slot, size: number) {
  const a = SLOTS[slot]
  const cx = PAD + s.main / 2 - Math.cos(a) * s.ring
  const cy = PAD + s.main / 2 + Math.sin(a) * s.ring
  return { right: cx - size / 2, bottom: cy - size / 2 }
}

export function leftSide(s: Size) {
  const row = 3 * TOOL + 2 * TOOL_GAP
  const toolsLeft = PAD + Math.max(0, (s.stick - row) / 2)
  const toolsBottom = PAD + s.stick + TOOL_GAP
  const top = toolsBottom + TOOL
  const jump = s.sat + 14
  const actionsLeft = PAD + s.main / 2 + s.ring + (s.landscape ? s.sat : jump) / 2
  const actionsTop = PAD + s.main / 2 + s.ring + (s.landscape ? jump : s.sat) / 2
  const zoneW = Math.round(s.landscape ? Math.max(PAD + s.stick, toolsLeft + row) + PAD / 2 : Math.min(s.w / 2, s.w - actionsLeft - 10))
  return { toolsLeft, toolsBottom, top, zoneW, zoneH: Math.round(top + 6), actionsLeft, actionsTop, row }
}

export const edge = (right: number, bottom: number): CSSProperties => ({
  right: `calc(${right}px + env(safe-area-inset-right))`,
  bottom: `calc(${bottom}px + env(safe-area-inset-bottom))`,
})
export const edgeLeft = (left: number, bottom: number): CSSProperties => ({
  left: `calc(${left}px + env(safe-area-inset-left))`,
  bottom: `calc(${bottom}px + env(safe-area-inset-bottom))`,
})
