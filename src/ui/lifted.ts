import type { TouchEvent } from 'react'

/** How far past a button's edge a finger may lift and still press it (px): a thumb rolls as it lifts. */
const SLOP = 12

/** On a button's `touchend`: whether the finger lifted on it. The lift is then the press, and no click comes after it:
 *  with another finger down (the thumb on the stick) a browser makes no click at all. */
export function liftedOn(e: TouchEvent<HTMLElement>): boolean {
  e.preventDefault()
  const t = e.changedTouches[0]
  const r = e.currentTarget.getBoundingClientRect()
  return t.clientX > r.left - SLOP && t.clientX < r.right + SLOP && t.clientY > r.top - SLOP && t.clientY < r.bottom + SLOP
}
