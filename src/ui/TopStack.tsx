import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

// The top middle of the screen as one column (styles.css: .top-stack): under the farm's chips when everything shows,
// at the very top with only the compass. What stands there — the compass, a run's clock while you drive
// (src/farm/drive/RunHud.tsx), a new farm's next step
// (src/farm/FirstSteps.tsx), the order you follow (src/farm/FollowChip.tsx: never beside a step), a toast, the level-up show and the busy card (src/farm/Busy.tsx) — each
// goes in its slot, one under another
// in this order, and the column puts it in its place: never an offset from another element, so no two of them can
// ever cover each other however many rows the chips take. The step (and the order followed) stands right under the compass, above the toast
// and the level-up, so the bubble a player is reading (or tapping) never moves as a toast or a level comes and goes.
// Something new up there is a slot here, in its place in the order. With everything shown outdoors, the compass's slot
// stands in the dashboard's hole between its wings (src/farm/TopDash.tsx keeps the hole and says where, Compass.css
// puts it there), and the column's other slots stand under the whole dashboard.

const ORDER = { compass: 1, run: 2, steps: 3, follow: 4, toast: 5, level: 6, busy: 7 } as const
export type TopSlotName = keyof typeof ORDER

let column: HTMLElement | null = null
/** The column, made the first time something is put in it (so a slot is never rendered before it exists). */
function stack(): HTMLElement {
  if (!column) {
    column = document.createElement('div')
    column.className = 'top-stack'
    document.body.appendChild(column)
  }
  return column
}

/** Something shown at the top middle, in its place in the column. */
export function TopSlot({ name, children }: { name: TopSlotName; children: ReactNode }) {
  return createPortal(
    <div className={`top-slot top-slot-${name}`} style={{ order: ORDER[name] }}>
      {children}
    </div>,
    stack(),
  )
}
