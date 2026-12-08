import { LazyMotion, MotionConfig, animate, m, useMotionValue, useTransform, type AnimationPlaybackControls, type Transition, type Variants } from 'motion/react'
import { useEffect, type ReactNode } from 'react'
import { coinSum } from './coinSum'
import { DUR, EASE } from './motionTokens'
import { lessMotion, useLessMotion } from './still'

// The interface's motion: Motion for React (motion.dev) — springs, gestures (a press, a drag, a swipe), elements coming
// in and going out (AnimatePresence), layout changes — with the game's own feel kept in one place. Components animate
// with `m.div`, `m.button`… (never `motion.div`: the root is strict, so the bundle carries only what it loads once);
// they take their springs and curves from here, so every screen moves the same way. Whoever wants less motion (the
// game's setting, or the device's: ./still.ts) gets the end of each move at once: MotionConfig does it for transforms
// and layout, `nope`, `did`, `CountUp` and `burst` (./burst.ts) for themselves.

const features = () => import('./motionFeatures').then((f) => f.default)

/** Round the interface (the game's, or a lab frame): Motion's features, loaded once, and less motion respected (the
 *  game's answer, not only the device's: Motion's own "user" reads only the device). */
export function MotionRoot({ children }: { children: ReactNode }) {
  const still = useLessMotion()
  return (
    <MotionConfig reducedMotion={still ? 'always' : 'never'}>
      <LazyMotion features={features} strict>
        {children}
      </LazyMotion>
    </MotionConfig>
  )
}

/** The game's springs. */
export const SPRING = {
  /** a press, a badge, a chip coming in: quick, a little bounce */
  pop: { type: 'spring', stiffness: 620, damping: 32, mass: 0.7 },
  /** a sheet coming in or going out: no bounce, settles fast */
  sheet: { type: 'spring', stiffness: 420, damping: 42 },
  /** a big picture landing: slower, a soft overshoot */
  soft: { type: 'spring', stiffness: 220, damping: 20 },
} satisfies Record<string, Transition>

// (the times a fade takes and the game's curves: ./motionTokens.ts, the stylesheet's own)
export { DUR, EASE }

// The micro-interactions (the designer's checklist, .claude/agents/ui-designer.md): every one quick, never in the way of
// the next press, and nothing for whoever wants less motion (MotionConfig, above; the CSS ones in src/styles.css stop
// under `data-motion="less"`). The game's shared pieces — .btn, cards, chips, tags, the switch, the action button —
// do the same in CSS (src/styles.css, "micro-interactions"): use these where a piece moves with Motion.

/** A press: `<m.button {...PRESS}>` sinks a little under the finger and springs back (a round or flat button). */
export const PRESS = { whileTap: { scale: 0.94 }, transition: SPRING.pop } as const
/** A press of a button on its lip (.btn, .primary): it goes down onto the lip and springs back up. */
export const SINK = { whileTap: { scale: 0.97, y: 3 }, transition: SPRING.pop } as const
/** On a computer's pointer only (Motion's hover never answers a touch): a target lifts a little to say it can be
 *  pressed. */
export const HOVER = { whileHover: { y: -2, transition: SPRING.pop } } as const

/** A block of a sheet that comes in a moment after the one before (its container: STAGGER). */
export const ITEM: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: SPRING.pop },
}
/** A container whose blocks (ITEM) come in one by one: the container first, the hero last. */
export const STAGGER: Variants = { show: { transition: { delayChildren: 0.06, staggerChildren: 0.045 } } }
/** Something that appears in place (a badge, a chip, a ✓): it pops up; it leaves quicker, shrinking (`exit="out"`). */
export const POP: Variants = {
  hidden: { opacity: 0, scale: 0.6 },
  show: { opacity: 1, scale: 1, transition: SPRING.pop },
  out: { opacity: 0, scale: 0.8, transition: { duration: DUR.quick } },
}
/** It worked: a little pop, bigger and home (played by `did(el)`). */
export const DID = { keyframes: { scale: [1, 1.14, 1] }, options: { duration: 0.32, ease: EASE.out } } as const
/** Not now: a short shake from side to side (an error; a press that cannot do anything yet; played by `nope(el)`). */
export const NOPE = { keyframes: { x: [0, -7, 6, -4, 2, 0] }, options: { duration: 0.32, ease: 'easeOut' } } as const
/** It worked, on `el` (DID): nothing with less motion (the change it shows is there all the same). `delay` in
 *  seconds. Motion's `animate` on an element runs outside MotionConfig, so it asks here. */
export function did(el: Element | null | undefined, delay = 0): AnimationPlaybackControls | null {
  if (!el || lessMotion()) return null
  return animate(el, DID.keyframes, { ...DID.options, delay })
}
/** Not now, on `el` (NOPE): nothing with less motion. (06's "cannot" sound goes in here.) */
export function nope(el: Element | null | undefined): AnimationPlaybackControls | null {
  if (!el || lessMotion()) return null
  return animate(el, NOPE.keyframes, NOPE.options)
}

// A face's moves (the farmer's moods, src/farm/FarmerFace.tsx): each from rest and home again, played over the whole
// portrait as its face comes (`animate(el, HOP.keyframes, HOP.options)`); whoever wants less motion gets none.
/** Happy: a little hop, leaning back as it goes up. */
export const HOP = { keyframes: { y: [0, -10, 0], rotate: [0, -10, 0] }, options: { duration: 0.45, ease: 'easeOut' } } as const
/** Curious (a question, a wink): the head tilts to one side, stays a moment, and comes back. */
export const TILT = { keyframes: { rotate: [0, -13, -13, 0] }, options: { duration: 0.9, ease: 'easeInOut' } } as const
/** Encouraging: a nod, twice. */
export const NOD = { keyframes: { y: [0, 4, 0, 3, 0], rotate: [0, 3, 0, 2, 0] }, options: { duration: 0.7, ease: 'easeInOut' } } as const
/** Surprised: squashed flat, stretched up, and home. */
export const SQUASH = { keyframes: { scaleX: [1, 1.16, 0.92, 1.03, 1], scaleY: [1, 0.82, 1.1, 0.98, 1] }, options: { duration: 0.5, ease: 'easeOut' } } as const
/** A laugh: a quick little shake from side to side, bobbing (NOPE says no; this one giggles). */
export const GIGGLE = { keyframes: { rotate: [0, -7, 7, -6, 6, -3, 0], y: [0, -2, 0, -2, 0, -1, 0] }, options: { duration: 0.6, ease: 'easeInOut' } } as const
/** A sigh: sinks a little, slowly, and comes back up. */
export const SIGH = { keyframes: { y: [0, 5, 5, 0], scaleY: [1, 0.94, 0.94, 1] }, options: { duration: 1.1, ease: 'easeInOut' } } as const
/** A long press: how long a finger rests before it counts as a hold (shorter is a tap). */
export const HOLD_MS = 450

// The presets the panels share (the base: CLAUDE.md, "Interface"). Each is named for what it says, not how it moves.

/** A target goods are taken from (a nest, the pail, an animal's chip): it squishes under the finger and springs back. */
export const SQUISH = { whileTap: { scale: 0.92, y: 2 }, transition: SPRING.pop } as const
/** A good's picture tapped to say where it is made: it tips, as a thing picked up to look at. */
export const TIP = { whileTap: { scale: 0.9, rotate: -6 }, transition: SPRING.pop } as const
/** A panel's picture at its top as the panel comes in: it turns in from small (`<m.img {...ARRIVE}>`). */
export const ARRIVE = { initial: { scale: 0.4, rotate: -20 }, animate: { scale: 1, rotate: 0 }, transition: SPRING.soft } as const
/** Something that appears beside what it is about (a good's bubble, a line of a panel): from a little smaller and
 *  lower, popping into place. */
export const REVEAL = { initial: { opacity: 0, scale: 0.85, y: 6 }, animate: { opacity: 1, scale: 1, y: 0 }, transition: SPRING.pop } as const
/** Cards dealt one after another into a row (`custom` each card's place): each slides in a moment after the one before
 *  (`initial="hidden" animate="show"`). */
export const DEAL: Variants = {
  hidden: { opacity: 0, x: 30 },
  show: (i: number = 0) => ({ opacity: 1, x: 0, transition: { ...SPRING.pop, delay: 0.06 * i } }),
}
/** A card turned over to show what changed on it (a step bought: its new words): `animate(el, FLIP.keyframes,
 *  FLIP.options)`. */
export const FLIP = { keyframes: { rotateX: [80, 0], opacity: [0.3, 1] }, options: { duration: 0.42, ease: EASE.pop } } as const
/** A slow light that crosses a premium thing again and again (`<m.i className="shine" {...SHIMMER(delay)}>`, in a
 *  parent that clips it): it stands still, out of sight, for whoever wants less motion. */
export const SHIMMER = (delay = 0.6) => ({
  initial: { x: '-140%' },
  animate: { x: ['-140%', '240%'] },
  transition: { duration: 1.2, ease: 'easeInOut', repeat: Infinity, repeatDelay: 3.2, delay } satisfies Transition,
})

/** How a sheet stands: at the bottom (a phone upright), on the right (a phone on its side), in the middle (a computer). */
export type SheetMode = 'bottom' | 'right' | 'middle'
const away = (mode: SheetMode) => (mode === 'right' ? { x: '104%', y: 0, opacity: 1 } : mode === 'bottom' ? { x: 0, y: '104%', opacity: 1 } : { x: 0, y: 40, opacity: 0 })
/** A sheet coming in on the sheet's spring from its edge and going out quicker the same way (`custom` its mode;
 *  `initial="hidden"`, `animate={leaving ? 'out' : 'show'}`). */
export const SHEET: Variants = {
  hidden: away,
  show: { x: 0, y: 0, opacity: 1, transition: SPRING.sheet },
  out: (mode: SheetMode) => ({ ...away(mode), transition: { duration: DUR.base, ease: [0.4, 0, 1, 1] } }),
}
/** Whether a finger's swipe of a sheet (down upright, right sideways) went far enough or fast enough to close it;
 *  short of it, the sheet springs back. */
export function swipedAway(mode: SheetMode, i: { offset: { x: number; y: number }; velocity: { x: number; y: number } }) {
  const far = mode === 'right' ? i.offset.x : i.offset.y
  const fast = mode === 'right' ? i.velocity.x : i.velocity.y
  return far > 110 || (far > 24 && fast > 500)
}

/** A number that counts to `to` (from `from`, 0 at first): the XP into a level, the coins of a claim, written on
 *  its way as a sum of coins is (./coinSum.ts: whole, its thousands marked). */
export function CountUp({ to, from = 0, duration = 0.9, format = coinSum }: { to: number; from?: number; duration?: number; format?: (n: number) => string }) {
  const still = useLessMotion()
  const value = useMotionValue(still ? to : from)
  const text = useTransform(value, format)
  useEffect(() => {
    if (still) {
      value.set(to)
      return
    }
    const run = animate(value, to, { duration, ease: EASE.out })
    return () => run.stop()
  }, [to, still, duration, value])
  return <m.span>{text}</m.span>
}
