import { animate, m, useMotionValue } from 'motion/react'
import { useRef, useState, type ReactNode } from 'react'
import { SPRING } from '../../../src/ui/motion'
import type { PlaceId } from '../../../src/farm/layout'
import { PLACES_AT, STILL, fitOf, type useRoom } from './data'

// What both variants of the edit board share: the still behind (the farm from above, or the living room), and a
// picked place's footprint that a finger drags over it — as the game's drag does, it says at every move whether the
// place fits there (and if not, why, in the game's words); let go where it fits and it stays, elsewhere it springs
// back to where it last stood.

type Room = ReturnType<typeof useRoom>

export function Back({ mode, room }: { mode: 'farm' | 'house'; room: Room }) {
  return <img className="v-edit-back" src={STILL[mode][room.way]} alt="" draggable={false} />
}

export type Fit = { ok: boolean; reason: string; dragging: boolean }

/** A picked place's footprint: dragged by a finger, `onFit` told at each move and as it is let go. `look(fit)`: its
 *  class for the fit (the variant's colours). */
export function DragPlace({ id, room, className, onFit, children }: { id: PlaceId; room: Room; className: (f: Fit) => string; onFit: (f: Fit) => void; children?: ReactNode }) {
  const box = room.box(PLACES_AT[id]![room.way])
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  // where it last stood (screen pixels from its first place): a drag let go where it does not fit goes back there
  const home = useRef({ x: 0, y: 0 })
  const [fit, setFit] = useState<Fit>({ ok: true, reason: '', dragging: false })
  const tell = (f: Fit) => {
    setFit(f)
    onFit(f)
  }
  const judge = (dragging: boolean): Fit => ({ ...fitOf(id, room.way, x.get() / room.k, y.get() / room.k), dragging })
  return (
    <m.div
      className={className(fit)}
      style={{ position: 'fixed', ...box, x, y, touchAction: 'none' }}
      drag
      dragMomentum={false}
      dragElastic={0}
      onDragStart={() => tell(judge(true))}
      onDrag={() => {
        const f = judge(true)
        if (f.ok !== fit.ok || f.reason !== fit.reason || !fit.dragging) tell(f)
      }}
      onDragEnd={() => {
        const f = judge(false)
        if (f.ok) home.current = { x: x.get(), y: y.get() }
        else {
          void animate(x, home.current.x, SPRING.pop)
          void animate(y, home.current.y, SPRING.pop)
        }
        // (let go where it does not fit, it went back: the reason stays said)
        tell({ ...f, dragging: false })
      }}
    >
      {children}
    </m.div>
  )
}
