import { AnimatePresence, m } from 'motion/react'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { ArrowFatLineUp } from '@phosphor-icons/react/dist/csr/ArrowFatLineUp'
import { ActionFace, actionWord } from '../../../src/ui/ActionGlyph'
import { ArrowULeftDown, NavigationArrow, PersonSimpleRun, PersonSimpleWalk } from '../../../src/ui/glyphs'
import { HOLD_MS, SPRING } from '../../../src/ui/motion'
import { useLessMotion } from '../../../src/ui/still'
import { PAD, TOOL, TOOL_GAP, edge, edgeLeft, place, type Slot } from './place'
import { House, useSize, useStickPad, type Act, type TouchState } from './parts'
import './TouchA.css'

// A · One language, a light rim: the same places (./place.ts), but every round control is the same glass — a dark
// disc with a white rim inside and a dark hairline outside, so it reads on a white wall, a dark floor and grass alike.
// JUMP is a picture (an arrow up from the ground). The three buttons over the stick say what they are where they are:
// the first time they come in, their names one after another over them; every press says what it did there (not a
// toast at the top); a long press says the name and does nothing. Each picture acts out its press: the arrow hops,
// the U-turn turns, the walker walks while it walks on. The stick lights while held, a sun arc on its ring pointing
// where you go. Every rule is under .v-touch-a.

type Say = { i: number; text: string; id: number }
const NAMES = ['Look where you walk', 'Walk on by yourself', 'Turn round']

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

export function TouchA({ s }: { s: TouchState }) {
  const size = useSize()
  const pad = useStickPad(size)
  const still = useLessMotion()
  const [follow, setFollow] = useState(false)
  const [cruise, setCruise] = useState(false)
  const [turns, setTurns] = useState(0)
  const [hops, setHops] = useState(0)
  const [say, setSay] = useState<Say | null>(null)
  const timer = useRef(0)
  const hold = useRef({ t: 0, held: false })
  const speak = (i: number, text: string, ms = 1700) => {
    window.clearTimeout(timer.current)
    setSay({ i, text, id: Date.now() })
    timer.current = window.setTimeout(() => setSay(null), ms)
  }
  // the first time: the three come in, then their names over them, one after another
  useEffect(() => {
    if (!s.first) return
    const t = [0, 1, 2].map((i) => window.setTimeout(() => setSay({ i, text: NAMES[i], id: i }), 650 + i * 1250))
    t.push(window.setTimeout(() => setSay(null), 650 + 3 * 1250))
    return () => t.forEach((x) => window.clearTimeout(x))
  }, [s.first])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  // a long press says the name and does nothing; let go before, and it is a press
  const holding = (i: number) => ({
    onPointerDown: () => {
      hold.current.held = false
      window.clearTimeout(hold.current.t)
      hold.current.t = window.setTimeout(() => {
        hold.current.held = true
        speak(i, NAMES[i], 2200)
      }, HOLD_MS)
    },
    onPointerUp: () => window.clearTimeout(hold.current.t),
    onPointerLeave: () => window.clearTimeout(hold.current.t),
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
  })
  const pressed = (f: () => void) => () => {
    if (hold.current.held) {
      hold.current.held = false
      return
    }
    f()
  }

  const at = (i: number) => ({ ...edgeLeft(pad.side.toolsLeft + i * (TOOL + TOOL_GAP), pad.side.toolsBottom), width: TOOL, height: TOOL })
  const jumpSlot: Slot = size.landscape ? 'up' : 'left'
  const others: Slot[] = size.landscape ? ['left', 'upLeft'] : ['up', 'upLeft']
  const jumpAt = place(size, jumpSlot, size.sat + 14)
  const come = (i: number) => (s.first && !still ? { initial: { opacity: 0, y: 26, scale: 0.6 }, animate: { opacity: 1, y: 0, scale: 1 }, transition: { ...SPRING.pop, delay: 0.08 + i * 0.07 } } : {})
  return (
    <div className="v-touch-a">
      {s.where === 'house' && <House size={size} />}

      <div className="tc-zone" style={{ ...edgeLeft(0, 0), width: pad.side.zoneW, height: pad.side.zoneH }} {...pad.zone}>
        <div
          ref={pad.ring}
          className="tc-base"
          style={{ width: pad.base, height: pad.base, transform: `translate(${pad.home.x - pad.r}px, ${pad.home.y - pad.r}px)`, ['--run' as string]: `${Math.round(pad.r * 0.2)}px` }}
          data-state="rest"
        >
          <i className="tc-arc" aria-hidden="true" />
          <div ref={pad.knobEl} className="tc-knob" style={{ width: pad.knob, height: pad.knob, margin: -pad.knob / 2, transform: 'translate(0px, 0px)' }}>
            <PersonSimpleRun weight="fill" className="tc-runner" />
          </div>
        </div>
      </div>

      <m.button
        className="tc-tool"
        style={at(0)}
        aria-pressed={follow}
        aria-label="Look where you walk"
        {...come(0)}
        {...holding(0)}
        onClick={pressed(() => {
          setFollow(!follow)
          speak(0, follow ? 'The view stays where you look' : 'The view turns where you walk')
        })}
      >
        <m.span className="tc-glyph" key={`f${follow}`} initial={still ? false : { rotate: follow ? 0 : -40, scale: 0.7 }} animate={{ rotate: 0, scale: 1 }} transition={SPRING.pop}>
          <NavigationArrow weight={follow ? 'fill' : 'bold'} />
        </m.span>
      </m.button>
      <m.button
        className={`tc-tool${cruise ? ' on' : ''}`}
        style={at(1)}
        aria-pressed={cruise}
        aria-label="Walk on by yourself"
        {...come(1)}
        {...holding(1)}
        onClick={pressed(() => {
          setCruise(!cruise)
          speak(1, cruise ? 'Stopped' : 'Walking on · the stick stops it')
        })}
      >
        <span className="tc-glyph tc-walker">
          <PersonSimpleWalk weight={cruise ? 'fill' : 'bold'} />
        </span>
      </m.button>
      <m.button
        className="tc-tool"
        style={at(2)}
        aria-label="Turn round"
        {...come(2)}
        {...holding(2)}
        onClick={pressed(() => {
          setTurns((n) => n + 1)
          speak(2, 'Turned round')
        })}
      >
        <m.span className="tc-glyph" animate={{ rotate: still ? 0 : turns * -180 }} transition={SPRING.pop}>
          <ArrowULeftDown weight="bold" />
        </m.span>
      </m.button>

      {/* what a button over the stick is, or what its press did: over the row, its tail at that button */}
      <AnimatePresence>
        {say && (
          <m.div
            key={say.id}
            className="tc-say"
            role="status"
            style={{ ...edgeLeft(pad.side.toolsLeft - 4, pad.side.toolsBottom + TOOL + 12), ['--tail' as string]: `${4 + say.i * (TOOL + TOOL_GAP) + TOOL / 2}px` }}
            initial={still ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: still ? 0 : 4, transition: { duration: 0.14 } }}
            transition={SPRING.pop}
          >
            {say.text}
          </m.div>
        )}
      </AnimatePresence>

      <m.button
        className="tc-jump"
        style={{ ...edge(jumpAt.right, jumpAt.bottom), width: size.sat + 14, height: size.sat + 14, ['--cap' as string]: `${size.sat}px` }}
        aria-label="Jump"
        onPointerDown={() => setHops((n) => n + 1)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <span className="tc-cap">
          <m.span key={hops} className="tc-glyph" initial={false} animate={still || !hops ? { y: 0 } : { y: [0, -9, 0], scaleY: [1, 1.12, 1] }} transition={{ duration: 0.34, ease: 'easeOut' }}>
            <ArrowFatLineUp weight="fill" />
          </m.span>
        </span>
      </m.button>

      {s.main && <ActionButton a={s.main} main size={size.main} at={{ right: PAD, bottom: PAD }} />}
      {s.second && <ActionButton a={s.second} size={size.sat} at={place(size, others[0], size.sat)} />}
    </div>
  )
}
