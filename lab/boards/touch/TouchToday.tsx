import { useEffect, useState } from 'react'
import { VirtualButton } from 'ecctrl/input'
import { ActionFace, actionWord } from '../../../src/ui/ActionGlyph'
import { ArrowULeftDown, NavigationArrow, PersonSimpleRun, PersonSimpleWalk } from '../../../src/ui/glyphs'
import { PAD, TOOL, TOOL_GAP, edge, edgeLeft, place, type Slot } from './place'
import { House, useSize, useStickPad, type Act, type TouchState } from './parts'

// Today: the touch controls as the game draws them (src/ui/TouchControls.tsx and its rules in src/styles.css), where
// it puts them: the stick, the three round buttons over it (look where you walk, walk on, turn round: a picture each,
// no word), JUMP (ecctrl's own button, the word in English) and the action buttons with their word under them. The
// first time, the three just appear. Tapping "look where you walk" tells it in a toast at the top of the screen.

function ActionButton({ a, main, size, at }: { a: Act; main?: boolean; size: number; at: { right: number; bottom: number } }) {
  const [rings, setRings] = useState(0)
  return (
    <button
      className={`act-btn${main ? ' main' : ''}${rings ? (rings % 2 ? ' ring-a' : ' ring-b') : ''}`}
      onPointerDown={() => setRings((n) => n + 1)}
      data-verb={a.icon.verb}
      style={{ ...edge(at.right, at.bottom), width: size, height: size }}
      aria-label={a.label}
    >
      <ActionFace icon={a.icon} />
      <span className="act-word">{actionWord(a.icon, a.label)}</span>
    </button>
  )
}

export function TouchToday({ s }: { s: TouchState }) {
  const size = useSize()
  const pad = useStickPad(size)
  const [follow, setFollow] = useState(false)
  const [cruise, setCruise] = useState(false)
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(t)
  }, [toast])
  const at = (i: number) => ({ ...edgeLeft(pad.side.toolsLeft + i * (TOOL + TOOL_GAP), pad.side.toolsBottom), width: TOOL, height: TOOL })
  const jumpSlot: Slot = size.landscape ? 'up' : 'left'
  const others: Slot[] = size.landscape ? ['left', 'upLeft'] : ['up', 'upLeft']
  const jumpAt = place(size, jumpSlot, size.sat + 14)
  return (
    <>
      {s.where === 'house' && <House size={size} />}
      {toast && (
        <div className="v-touch-toast" key={toast.id}>
          <div className="toast" role="status">
            {toast.text}
          </div>
        </div>
      )}
      <div className="stick-zone" style={{ ...edgeLeft(0, 0), width: pad.side.zoneW, height: pad.side.zoneH }} {...pad.zone}>
        <div
          ref={pad.ring}
          className="stick-base"
          style={{ width: pad.base, height: pad.base, transform: `translate(${pad.home.x - pad.r}px, ${pad.home.y - pad.r}px)`, ['--run' as string]: `${Math.round(pad.r * 0.2)}px` }}
          data-state="rest"
        >
          <div ref={pad.knobEl} className="stick-knob" style={{ width: pad.knob, height: pad.knob, margin: -pad.knob / 2, transform: 'translate(0px, 0px)' }}>
            <PersonSimpleRun weight="fill" className="stick-runner" />
          </div>
        </div>
      </div>
      <button
        className="stick-tool"
        style={at(0)}
        aria-pressed={follow}
        aria-label="Look where you walk"
        onClick={() => {
          setFollow(!follow)
          setToast({ id: Date.now(), text: follow ? 'The view stays where you look' : 'The view turns where you walk' })
        }}
      >
        <NavigationArrow weight={follow ? 'fill' : 'bold'} />
      </button>
      <button className="stick-tool" style={at(1)} aria-pressed={cruise} aria-label="Walk on by yourself" onClick={() => setCruise(!cruise)}>
        <PersonSimpleWalk weight={cruise ? 'fill' : 'bold'} />
      </button>
      <button className="stick-tool" style={at(2)} aria-label="Turn round">
        <ArrowULeftDown weight="bold" />
      </button>
      <VirtualButton
        id="jump"
        label="JUMP"
        buttonWrapperStyle={{ ...edge(jumpAt.right, jumpAt.bottom), width: size.sat + 14, height: size.sat + 14, background: 'transparent' }}
        buttonCapStyle={{
          width: size.sat,
          height: size.sat,
          background: 'rgba(12, 15, 21, 0.5)',
          border: '1.5px solid rgba(255, 255, 255, 0.5)',
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.3)',
          color: '#fff',
          fontSize: 11,
          letterSpacing: '0.1em',
          fontFamily: "'Fredoka Variable', ui-rounded, system-ui, sans-serif",
          fontWeight: 600,
        }}
      />
      {s.main && <ActionButton a={s.main} main size={size.main} at={{ right: PAD, bottom: PAD }} />}
      {s.second && <ActionButton a={s.second} size={size.sat} at={place(size, others[0], size.sat)} />}
    </>
  )
}
