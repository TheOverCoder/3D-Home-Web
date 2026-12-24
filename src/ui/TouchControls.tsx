import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { m } from 'motion/react'
import { VirtualButton, useJoystickStore } from 'ecctrl/input'
import { useSeat } from '../drive/seat'
import { PICKUPS } from '../data/layout'
import { uiClick } from '../audio/sound'
import { farm, shows, stepsBusy, useFarm } from '../farm/state'
import { coarsePointer } from '../lib/device'
import { PUT_DOWN, holdOffer, triggerInteraction } from '../lib/interaction'
import { lookedAt } from '../lib/look'
import { DEAD, RUN_AT, touchLayout, turnRound, useStick } from '../lib/stick'
import { stopWalk, useWalk } from '../lib/route/walking'
import { learn, useSettings, type StickSide } from '../settings'
import { busy, useHome, type Nearby } from '../store'
import { ActionFace, TurnHint, actionWord } from './ActionGlyph'
import { ArrowULeftDown, HandSwipeRight, NavigationArrow, PersonSimpleRun, PersonSimpleWalk } from './glyphs'
import { useLessMotion } from './still'

const PAD = 14 // gap to the screen edge, on top of the safe area (notches, gesture bar)
const TOOL = 44 // the round buttons over the stick
const TOOL_GAP = 8
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/**
 * Control sizes follow the screen — comfortable for a thumb, never a quarter of a small landscape screen — and
 * the layout follows the way the phone is held. The action button sits in the bottom-right corner under the
 * thumb with three places around it (above, above-left and left): upright, the jump button takes the place
 * to its left and the smaller actions go above, where an upright screen has room; on its side, the jump
 * button goes above and the smaller actions to the left, where a wide screen has room. The stick rests in the
 * bottom-left corner with a row of three round buttons over it (look where you walk, walk on, turn round), and comes
 * to wherever the thumb lands in the area round them. With the stick on the right (Settings → Stick side, for whoever
 * works with the left thumb) the whole layout is its mirror image: the numbers below are the same, measured from the
 * other edge (`edge`, `edgeLeft`).
 */
function measure() {
  const w = window.innerWidth
  const h = window.innerHeight
  const short = Math.min(w, h)
  const landscape = w > h
  const stick = Math.round(clamp(short * 0.36, 112, 164)) // the stick's place at rest
  const main = Math.round(clamp(short * 0.22, 70, 92))
  const sat = Math.round(clamp(short * 0.15, 50, 62))
  const ring = main / 2 + 16 + sat / 2 // centre to centre
  return { w, stick, main, sat, ring, landscape }
}
type Size = ReturnType<typeof measure> & { mirrored: boolean }

const SLOTS = { up: Math.PI / 2, upLeft: (Math.PI * 3) / 4, left: Math.PI } as const
type Slot = keyof typeof SLOTS

/** Where a round control of `size` goes around the action button, measured from the bottom-right corner. */
function place(s: Size, slot: Slot, size: number) {
  const a = SLOTS[slot]
  const cx = PAD + s.main / 2 - Math.cos(a) * s.ring // from the right edge
  const cy = PAD + s.main / 2 + Math.sin(a) * s.ring // from the bottom edge
  return { right: cx - size / 2, bottom: cy - size / 2 }
}

/**
 * The walking thumb's side (the left, unless mirrored): the stick's place at rest, the row of buttons over it, and the area where a thumb landing
 * brings the stick (from the corner, up to the row's top and across to the jump button upright — on its side, to
 * where the prompt starts). Also how far the action buttons reach, for what keeps clear of them.
 */
function leftSide(s: Size) {
  const row = 3 * TOOL + 2 * TOOL_GAP
  const toolsLeft = PAD + Math.max(0, (s.stick - row) / 2)
  const toolsBottom = PAD + s.stick + TOOL_GAP
  const top = toolsBottom + TOOL // the row's top, from the bottom edge
  const jump = s.sat + 14
  // the action buttons, from the right edge and the bottom edge
  const actionsLeft = PAD + s.main / 2 + s.ring + (s.landscape ? s.sat : jump) / 2
  const actionsTop = PAD + s.main / 2 + s.ring + (s.landscape ? jump : s.sat) / 2
  const zoneW = Math.round(s.landscape ? Math.max(PAD + s.stick, toolsLeft + row) + PAD / 2 : Math.min(s.w / 2, s.w - actionsLeft - 10))
  return { toolsLeft, toolsBottom, top, zoneW, zoneH: Math.round(top + 6), actionsLeft, actionsTop }
}

const from = (side: StickSide, px: number, bottom: number): CSSProperties => ({
  [side]: `calc(${px}px + env(safe-area-inset-${side}))`,
  bottom: `calc(${bottom}px + env(safe-area-inset-bottom))`,
})
/** On the action buttons' side: `right` px from the screen's right edge (mirrored: from its left). */
const edge = (s: Size, right: number, bottom: number) => from(s.mirrored ? 'left' : 'right', right, bottom)
/** On the stick's side: `left` px from the left edge (mirrored: from the right). */
const edgeLeft = (s: Size, left: number, bottom: number) => from(s.mirrored ? 'right' : 'left', left, bottom)

/** How far past the button's edge a finger may lift and still press it (px): a thumb rolls as it lifts. */
const SLOP = 12

/**
 * One of the action buttons (`n`: 0 the big one, then the smaller ones). It does what the finger went down on: the
 * offers are worked out again ten times a second as you walk, so what stands there as the finger lifts may be another
 * (src/lib/interaction.ts keeps it under the finger while it lasts). The finger lifting is the press, not the browser's
 * click: with another finger down (the thumb on the stick) a browser makes no click. A click alone (a mouse, a
 * screen reader) presses as before.
 */
function ActionButton({ action, n, size, at }: { action: Nearby; n: number; size: number; at: CSSProperties }) {
  // a ring goes out from it as a finger presses it (two class names, so a press right after another starts it again)
  const [rings, setRings] = useState(0)
  const down = useRef<Nearby | null>(null)
  const press = () => {
    triggerInteraction(down.current ?? (n ? action.id : undefined))
    down.current = null
  }
  // gone from under the finger (a panel opened): nothing is held
  useEffect(() => () => holdOffer(null), [])
  return (
    <button
      className={`act-btn${n ? '' : ' main'}${rings ? (rings % 2 ? ' ring-a' : ' ring-b') : ''}`}
      onPointerDown={() => {
        setRings((k) => k + 1)
        down.current = action
        holdOffer(action, n)
      }}
      onPointerUp={() => holdOffer(null)}
      onPointerCancel={() => {
        holdOffer(null)
        down.current = null
      }}
      onTouchEnd={(e) => {
        e.preventDefault() // (no click after it)
        const t = e.changedTouches[0]
        const r = e.currentTarget.getBoundingClientRect()
        if (t.clientX > r.left - SLOP && t.clientX < r.right + SLOP && t.clientY > r.top - SLOP && t.clientY < r.bottom + SLOP) press()
        down.current = null
      }}
      data-verb={action.icon?.verb ?? 'pick'}
      // (a thumb that slides a little is never taken for a drag of the page, which would call the press off)
      style={{ ...at, width: size, height: size, touchAction: 'none' }}
      aria-label={action.label}
      onClick={(e) => {
        if (!e.detail) down.current = null // a key's or a screen reader's: what is on the button now
        press()
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <ActionFace icon={action.icon} />
      <span className="act-word">{actionWord(action.icon, action.label)}</span>
      {action.reach && <TurnHint side={action.side} className={`act-turn ${action.side}`} />}
    </button>
  )
}

/**
 * The stick. It rests in the bottom-left corner, and comes to wherever the thumb lands in the area round it, so the
 * first touch never pushes it by itself; a quiet middle (a thumb settling) does nothing, and past the ring on its
 * base it runs — the ring lights up and the knob shows a runner. Taking it stops walking on by itself, and walking to a
 * compass mark. It writes ecctrl's stick store, which the player reads every frame. Until a player has walked with it
 * once on this device (`learnt`, src/settings.ts), a ring breathes round it where it rests (`teach`: once the farmer's
 * first step is done, so the first thing taught is the tap that walks you); still, with less motion.
 */
function Stick({ size, teach }: { size: Size; teach: boolean }) {
  const side = leftSide(size)
  const base = Math.round(size.stick * 0.62)
  const r = base / 2 // how far the knob goes
  const knob = Math.round(base * 0.48)
  const home = { x: size.mirrored ? side.zoneW - PAD - size.stick / 2 : PAD + size.stick / 2, y: side.zoneH - PAD - size.stick / 2 } // the middle at rest, in the area
  const zone = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const knobEl = useRef<HTMLDivElement>(null)
  // the finger holding it, the middle it came to (in the area) and where the area is on the screen
  const held = useRef<{ id: number; x: number; y: number; left: number; top: number } | null>(null)
  // it walked while held (pushed past its quiet middle): learnt, once let go
  const walked = useRef(false)
  const still = useLessMotion()

  const show = (x: number, y: number, dx: number, dy: number, state: 'rest' | 'walk' | 'run') => {
    const el = ring.current
    if (el) {
      el.style.transform = `translate(${x - r}px, ${y - r}px)`
      el.dataset.state = state
    }
    if (knobEl.current) knobEl.current.style.transform = `translate(${dx}px, ${dy}px)`
  }
  const release = () => {
    held.current = null
    useJoystickStore.getState().resetJoystick()
    show(home.x, home.y, 0, 0, 'rest')
    if (walked.current) learn('stick')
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
    if (push < DEAD) useJoystickStore.getState().setJoystick(0, 0)
    else {
      useJoystickStore.getState().setJoystick(dx / r, -dy / r)
      walked.current = true
    }
  }

  // nothing held over when the controls go (a panel opened)
  useEffect(() => () => useJoystickStore.getState().resetJoystick(), [])

  return (
    <div
      ref={zone}
      className="stick-zone"
      style={{ ...edgeLeft(size, 0, 0), width: side.zoneW, height: side.zoneH }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.preventDefault()
        if (held.current) return // a second finger: the first one keeps it
        const box = zone.current!.getBoundingClientRect()
        // where the thumb landed, kept far enough in that the whole base is on the screen
        const x = size.mirrored ? Math.min(side.zoneW - r - 4, e.clientX - box.left) : Math.max(r + 4, e.clientX - box.left)
        const y = Math.min(side.zoneH - r - 4, e.clientY - box.top)
        held.current = { id: e.pointerId, x, y, left: box.left, top: box.top }
        e.currentTarget.setPointerCapture(e.pointerId)
        useStick.getState().setCruise(false)
        stopWalk('stick')
        move(e)
      }}
      onPointerMove={move}
      onPointerUp={(e) => held.current?.id === e.pointerId && release()}
      onPointerCancel={(e) => held.current?.id === e.pointerId && release()}
      onLostPointerCapture={(e) => held.current?.id === e.pointerId && release()}
    >
      {/* not walked with yet on this device: a sun ring breathing round its place at rest (still, with less motion) */}
      {teach && (
        <m.i
          className="stick-teach"
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: home.x - base / 2 - 10,
            top: home.y - base / 2 - 10,
            width: base + 20,
            height: base + 20,
            borderRadius: '50%',
            boxShadow: '0 0 0 3px var(--sun), 0 0 14px color-mix(in srgb, var(--sun) 60%, transparent)',
            pointerEvents: 'none',
          }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={still ? { opacity: 1, scale: 1 } : { opacity: [0.95, 0.35, 0.95], scale: [1, 1.12, 1] }}
          transition={still ? { duration: 0.2 } : { duration: 1.6, ease: 'easeInOut', repeat: Infinity }}
        />
      )}
      {/* at rest where it belongs; held, moved straight on the page (no render for every move of the thumb) */}
      <div
        ref={ring}
        className="stick-base"
        style={{ width: base, height: base, transform: `translate(${home.x - r}px, ${home.y - r}px)`, ['--run' as string]: `${Math.round(r * (1 - RUN_AT))}px` }}
        data-state="rest"
      >
        <div ref={knobEl} className="stick-knob" style={{ width: knob, height: knob, margin: -knob / 2, transform: 'translate(0px, 0px)' }}>
          <PersonSimpleRun weight="fill" className="stick-runner" />
        </div>
      </div>
    </div>
  )
}

/** The row of round buttons over the stick: the view turns where you walk (on or off, remembered), walk on by
 *  yourself (until you take the stick; it shows pressed while you walk to a compass mark too, and then stops that), and
 *  turn round. */
function StickTools({ size }: { size: Size }) {
  const side = leftSide(size)
  const follow = useSettings((s) => s.followMove)
  const cruise = useStick((s) => s.cruise)
  const walking = useWalk((s) => s.id !== null)
  const at = (i: number) => ({ ...edgeLeft(size, side.toolsLeft + (size.mirrored ? 2 - i : i) * (TOOL + TOOL_GAP), side.toolsBottom), width: TOOL, height: TOOL })
  return (
    <>
      <button
        className="stick-tool"
        style={at(0)}
        aria-pressed={follow}
        aria-label="Look where you walk"
        onClick={() => {
          uiClick()
          useSettings.getState().update({ followMove: !follow })
          useHome.getState().showToast(follow ? 'The view stays where you look' : 'The view turns where you walk')
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <NavigationArrow weight={follow ? 'fill' : 'bold'} />
      </button>
      <button
        className="stick-tool"
        style={at(1)}
        aria-pressed={cruise || walking}
        aria-label="Walk on by yourself"
        onClick={() => {
          uiClick()
          if (walking) stopWalk('button')
          else useStick.getState().setCruise(!cruise)
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <PersonSimpleWalk weight={cruise || walking ? 'fill' : 'bold'} />
      </button>
      <button
        className="stick-tool"
        style={at(2)}
        aria-label="Turn round"
        onClick={() => {
          uiClick()
          turnRound()
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <ArrowULeftDown weight="bold" />
      </button>
    </>
  )
}

/** Once the stick has walked and before the view has been turned with a drag on this device: a hand drifting across the
 *  middle of the scene, "Drag to look", until the first drag (still, with less motion). */
function LookHint() {
  const still = useLessMotion()
  useEffect(() => {
    const since = performance.now()
    const t = window.setInterval(() => {
      if (lookedAt.time > since) learn('look')
    }, 200)
    return () => window.clearInterval(t)
  }, [])
  return (
    <div
      className="look-teach"
      aria-hidden="true"
      style={{ position: 'fixed', left: '50%', top: '52%', zIndex: 'var(--z-place)', display: 'grid', justifyItems: 'center', gap: 6, translate: '-50% -50%', pointerEvents: 'none' }}
    >
      <m.span
        style={{ display: 'grid', color: '#fff', filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.45))' }}
        initial={{ opacity: 0 }}
        animate={still ? { opacity: 1 } : { opacity: 1, x: [-44, 44, -44] }}
        transition={still ? { duration: 0.2 } : { duration: 2.4, ease: 'easeInOut', repeat: Infinity }}
      >
        <HandSwipeRight weight="fill" size={44} />
      </m.span>
      <span style={{ color: '#fff', textShadow: 'var(--outline)', font: '800 16px/1.2 var(--font-text)' }}>Drag to look</span>
    </div>
  )
}

/** A clear glass button's face, as the stick's tools (jump; in the driver's seat the brake and back-on-the-road). */
const CAP: CSSProperties = {
  background: 'rgba(12, 15, 21, 0.18)',
  border: '1.5px solid rgba(255, 255, 255, 0.8)',
  boxShadow: '0 0 0 1px rgba(20, 12, 6, 0.3)',
  textShadow: 'var(--outline)',
  color: '#fff',
  fontSize: 14,
  letterSpacing: '0.04em',
  fontFamily: "'Fredoka Variable', ui-rounded, system-ui, sans-serif",
  fontWeight: 600,
}

/**
 * On-screen stick, its buttons, the jump button and the action buttons — only on touch devices; the player reads the
 * stick and jump stores each frame. The big round button does what is in front of you or, when you look at nothing,
 * the nearest thing within reach (turning you towards it); the smaller ones around it do the next nearest things.
 */
export function TouchControls() {
  const phase = useHome((s) => s.phase)
  const occupied = useHome(busy)
  const actions = useHome((s) => s.actions)
  const carrying = useHome((s) => s.carrying)
  const asking = useHome((s) => s.confirm !== null)
  // in the driver's seat (src/drive/seat.ts): the stick steers and is the pedal, the big button is the brake, and the
  // small one puts you back on the road
  const seated = useSeat((s) => s.on)
  // (the stick's side as it is now, so a change of it is drawn at once and never a frame late)
  const mirrored = useSettings((s) => s.stickSide) === 'right'
  const [measured, setSize] = useState(measure)
  const size = useMemo(() => ({ ...measured, mirrored }), [measured, mirrored])
  // the controls taught in context, once on this device (src/settings.ts, learnt): after a new farm's first step (the
  // first thing taught is the farmer's tap, which walks you), the stick until it has walked, then the drag to look; the
  // three buttons over the stick come in once it has walked (their place kept), or with the steps' end
  useFarm((s) => s.rev)
  const learnt = useSettings((s) => s.learnt)
  const teach = !stepsBusy() || farm.firstSteps.step > 0
  const tools = learnt.stick || shows('stickTools')

  useEffect(() => {
    if (!coarsePointer) return
    const update = () => setSize(measure())
    update()
    const portrait = matchMedia('(orientation: portrait)')
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    portrait.addEventListener?.('change', update)
    window.visualViewport?.addEventListener('resize', update)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
      portrait.removeEventListener?.('change', update)
      window.visualViewport?.removeEventListener('resize', update)
    }
  }, [])

  // the HUD keeps clear of the controls (styles.css reads these): upright, the action label goes above all the
  // controls; on its side, it sits between the stick and the action buttons. The tag on a thing keeps clear too.
  useEffect(() => {
    if (!coarsePointer) return
    const root = document.documentElement
    const css = root.style
    const side = leftSide(size)
    const bottom = size.landscape ? PAD + 6 : Math.max(side.top, side.actionsTop) + 12
    css.setProperty('--touch-stick', `${size.stick}px`)
    css.setProperty('--touch-main', `${size.main}px`)
    css.setProperty('--touch-pad', `${PAD}px`)
    css.setProperty('--prompt-bottom', `${bottom}px`)
    const [stick, actions] = size.mirrored ? ['right', 'left'] : ['left', 'right']
    css.setProperty(`--prompt-${stick}`, `${size.landscape ? side.zoneW + 6 : PAD}px`)
    css.setProperty(`--prompt-${actions}`, `${size.landscape ? side.actionsLeft + PAD : PAD}px`)
    root.dataset.orient = size.landscape ? 'landscape' : 'portrait'
    touchLayout[size.mirrored ? 'right' : 'left'] = { w: side.zoneW, h: side.top }
    touchLayout[size.mirrored ? 'left' : 'right'] = { w: side.actionsLeft, h: side.actionsTop }
    touchLayout.prompt = bottom + 52
  }, [size])

  if (!coarsePointer || phase !== 'playing' || occupied) return null

  const jumpSlot: Slot = size.landscape ? 'up' : 'left'
  const others: Slot[] = size.landscape ? ['left', 'upLeft'] : ['up', 'upLeft']
  const jumpAt = place(size, jumpSlot, size.sat + 14)
  const carried = PICKUPS.find((p) => p.id === carrying)
  const first: Nearby | null = actions[0] ?? (carried ? { id: PUT_DOWN, label: `Put down the ${carried.name}`, icon: { verb: 'drop' } } : null)

  return (
    <>
      <Stick size={size} teach={teach && !learnt.stick && !seated} />
      {tools && !seated && <StickTools size={size} />}
      {teach && learnt.stick && !learnt.look && !seated && <LookHint />}
      {seated && (
        <VirtualButton
          id="brake"
          label="BRAKE"
          buttonWrapperStyle={{ ...edge(size, PAD, PAD), width: size.main, height: size.main, background: 'transparent' }}
          buttonCapStyle={{ ...CAP, width: size.main - 10, height: size.main - 10, fontSize: 15 }}
        />
      )}
      <VirtualButton
        id="jump"
        label={seated ? 'ROAD' : 'JUMP'}
        buttonWrapperStyle={{
          ...edge(size, jumpAt.right, jumpAt.bottom),
          width: size.sat + 14,
          height: size.sat + 14,
          background: 'transparent',
        }}
        buttonCapStyle={{ ...CAP, width: size.sat, height: size.sat }}
      />
      {first && !seated && <ActionButton key="main" action={first} n={0} size={size.main} at={edge(size, PAD, PAD)} />}
      {/* while a machine asks (its card sits over the button), only the button itself, which closes the card */}
      {!asking &&
        actions.slice(1, 3).map((a, i) => {
          const at = place(size, others[i], size.sat)
          return <ActionButton key={others[i]} action={a} n={i + 1} size={size.sat} at={edge(size, at.right, at.bottom)} />
        })}
    </>
  )
}
