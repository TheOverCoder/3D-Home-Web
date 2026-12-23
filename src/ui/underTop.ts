// Where a label that marks a place on the ground is put so that what lies at the top of the screen does not cover it:
// over its place, or down from under what it would lie under. (The meadows' labels in the edit mode, src/farm/EditMode.tsx.
// Across, it stays over its place, cut by the screen's edge as the place itself is: moved in from both sides, the
// three northern meadows' lay over one another on a phone held upright.)

export interface Rect {
  left: number
  top: number
  right: number
  bottom: number
}
/** Kept this far from the screen's top and from what it moves clear of (px). */
const MARGIN = 6

/** How far down the middle of a label goes for the place at (x, y) on the screen: its half width and height, and the
 *  boxes it may not lie under. A place a little past the top still has its label (the near half of the meadow shows, and
 *  on a phone held sideways that is how the edit mode opens); further off it takes its label with it. */
export function underTop(x: number, y: number, halfW: number, halfH: number, clear: readonly Rect[]): number {
  if (y < -4 * halfH) return y
  let down = Math.max(y, halfH + MARGIN)
  // (from the top down, so that one box does not push it under the next)
  for (const r of [...clear].sort((a, b) => a.top - b.top)) if (x + halfW > r.left && x - halfW < r.right && down + halfH > r.top && down - halfH < r.bottom + MARGIN) down = r.bottom + MARGIN + halfH
  return down
}
