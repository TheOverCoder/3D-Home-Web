import { m } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type Ref } from 'react'
import { flushSync } from 'react-dom'
import { forPlay } from '../admin/source'
import { EVENTS, applyEvents, dayNote } from '../farm/week'
import { secondsLeft, useLoader } from '../lib/loader'
import { onHere } from '../lib/quiet'
import { useHome } from '../store'
import { art, type ArtId } from './art'
import { burst } from './burst'
import { CaretRight, Check, Clock, HandSwipeRight } from './glyphs'
import { EASE, SPRING } from './motion'
import { CREEP_MS, FINISH_MS, LAST, RATE_EVERY_MS, arcFrames, arcShare, finishAt, keepTimes, paceFrom, pastTimes, rateFor, shareAt, tick, tookTimes, worthChanging, type Pace } from './loadPace'
import { useLessMotion } from './still'
import './Loading.css'
// three goods' pictures for the tips, by their files (src/farm/icons.ts has them all, and the farm's table with them:
// not part of the page shell)
import lemon from '../assets/items/lemon.webp?url'
import silo from '../assets/items/silo.webp?url'
import strawberryCake from '../assets/items/strawberry_cake.webp?url'

// The loading screen (the design lab's board "loading-calendar", the user's ✓: the farm's tear-off calendar with the tips
// on its slips), from the moment the page opens until the game can take its first press; then the opening menu
// (./Intro.tsx) takes its place. On a warm wooden table in the morning light, today's page of the farm's calendar: the
// weekday on its red band, the date big, what is on at the farm today or next (the week's events by the device's own date,
// ../farm/week.ts: light, no farm code), and under a perforated line a pad of slips, each a tip (a picture, a word, a
// line) — for a returning player the first one says the farm kept going. A swipe either way tears the top slip off to that
// side and the next is under it; a tap, the slip's corner or the arrow keys do the same; left alone, a slip goes by itself
// every few seconds. The way is a marker circling the date in three strokes: the loading bar bent into a circle, at its
// one even pace (./loadPace.ts, `arcFrames`: the three are one clock), with each real step's picture beside it (the
// farm's files, the house, the lamps), ticked as that step ends. Ready: the circle closes in green, READY! is stamped on
// the date, the pad jolts, one burst; a tap goes on.
//
// What answers the finger and what moves while the page is held for seconds (the house built, the graphics warmed up) runs
// off the page's thread: the marker's strokes are animations of a transform, and the pad is the browser's own scroller,
// the top slip's flight a scroll-driven animation of its transform and opacity (where the browser has them; elsewhere the
// page moves it as the scroller moves). Only the slip going by itself and the words wait for the page.

export interface LoadView {
  /** 0..1, the whole way, as the marker shows it now: never back */
  p: number
  /** the marker's three strokes: given the element of stroke i, it runs on it as one animation of the run (./loadPace.ts) */
  ring: (i: number) => (el: HTMLElement | null) => void
  pct: number
  /** which part of the way it is on */
  step: 'fetch' | 'build' | 'light' | 'ready'
  line: string
  /** "about 40 s": only for a download over the network with more than 8 s to go */
  left: string | null
  ready: boolean
  /** started again in light graphics */
  again: boolean
  offline: boolean
}

/** The loading as the screen tells it, from the loader and whether the game can be entered (`ready`: settled, see
 *  `useSettled`). */
export function useLoadView(ready: boolean, returning: boolean): LoadView {
  const s = useLoader()
  const attempt = useHome((st) => st.attempt)
  const fromDevice = s.total > 0 && s.fromDevice >= s.total
  const step = ready ? 'ready' : s.phase === 'download' ? 'fetch' : s.phase === 'prepare' ? 'build' : 'light'
  const pace = usePace(step, s, fromDevice ? 'device' : 'network', attempt)
  const p = ready ? 1 : Math.min(LAST, pace.shown)
  const secs = s.phase === 'download' && !fromDevice ? (secondsLeft(s) ?? 0) : 0
  const again = attempt > 0 && !ready
  const line = again
    ? 'Starting again, lighter'
    : ready
      ? returning
        ? 'Your farm is waiting'
        : 'Your farm is ready'
      : step === 'fetch'
        ? fromDevice
          ? 'Opening your farm…'
          : 'Fetching the farm…'
        : step === 'build'
          ? 'Building the house…'
          : 'Lighting the lamps…'
  return {
    p,
    ring: pace.ring,
    pct: Math.round(p * 100),
    step,
    line,
    // rounded to 5 s, so it settles instead of ticking every second
    left: secs > 8 ? (secs < 60 ? `about ${Math.ceil(secs / 5) * 5} s` : `about ${Math.ceil(secs / 60)} min`) : null,
    ready,
    again,
    offline: s.offline,
  }
}

/** True a couple of frames after `on` is: the first frames once the game is ready are its heaviest (the scene drawn for
 *  the first time), so the marker's last moment and the ready show wait for them to pass and play smoothly. */
export function useSettled(on: boolean, frames = 2): boolean {
  const [settled, setSettled] = useState(on)
  useEffect(() => {
    if (!on) {
      setSettled(false)
      return
    }
    let n = 0
    let raf = 0
    const next = () => (++n >= frames ? setSettled(true) : (raf = requestAnimationFrame(next)))
    raf = requestAnimationFrame(next)
    return () => cancelAnimationFrame(raf)
  }, [on, frames])
  return on && settled
}

/** Each of the marker's three strokes: where it starts round the date (degrees from the top, clockwise) and how far it
 *  goes. */
const ARC_FROM = [5, 125, 245]
const ARC = 110
/** A stroke's turn when `v` of it is drawn. */
const turnOf = (v: number) => `${v * ARC}deg`

/** The marker, a few times a second until ready (./loadPace.ts): one run planned when the load begins, its rate aimed
 *  again at when the load will end as each step ends (from this device's kept times), on the page one animation for each
 *  of its three strokes, all with the run's time and rate (`arcFrames`); once ready, the rest closes in a moment, and
 *  this load's step times are kept for the next one (not a restart's in light graphics: it is no measure of the next). */
function usePace(step: LoadView['step'], s: ReturnType<typeof useLoader.getState>, from: 'device' | 'network', attempt: number) {
  const [shown, setShown] = useState(0)
  // when each step began (the downloads with the page)
  const began = useRef<{ step: LoadView['step']; at: number }>({ step: 'fetch', at: s.startedAt })
  if (began.current.step !== step) began.current = { step, at: performance.now() }
  const now = useRef({ step, s, from })
  now.current = { step, s, from }
  const ctl = useRef<{ pace: Pace | null; anims: Animation[]; els: (HTMLElement | null)[]; last: number; rated: number }>({ pace: null, anims: [], els: [null, null, null], last: 0, rated: 0 })
  const until = () => {
    const { step, s, from } = now.current
    const share = step === 'fetch' && from === 'network' && s.total ? s.loaded / s.total : null
    return finishAt(step, began.current.at, performance.now(), pastTimes(from), share)
  }
  // the strokes' animations, once all three are on the page, from where the run is
  const attach = () => {
    const c = ctl.current
    const pace = c.pace
    if (!pace || c.anims.length || !c.els.every((el) => el && typeof el.animate === 'function')) return
    c.anims = c.els.map((el, i) =>
      el!.animate(
        arcFrames(i as 0 | 1 | 2, pace.d0).map((k) => ({ offset: k.offset, rotate: turnOf(k.v), easing: k.easing ?? 'linear' })),
        { duration: pace.d0 + CREEP_MS, fill: 'forwards' },
      ),
    )
    for (const a of c.anims) {
      a.currentTime = pace.c
      a.playbackRate = pace.rate
    }
  }
  const ring = useMemo(
    () =>
      [0, 1, 2].map((i) => (el: HTMLElement | null) => {
        const c = ctl.current
        c.els[i] = el
        if (el) attach()
        else {
          for (const a of c.anims) a.cancel()
          c.anims = []
        }
      }),
    // (attach reads the refs: it never goes stale)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const ready = step === 'ready'
  useEffect(() => {
    if (ready) return
    let raf = 0
    const go = (t: number) => {
      const c = ctl.current
      if (t - c.last >= 100) {
        const at = performance.now()
        const end = until()
        if (!c.pace) {
          c.pace = paceFrom(at, end)
          attach()
        } else if (c.anims.length) {
          // the first stroke's animation is the clock: where it is, and the rate that brings the run to EVEN when the
          // load ends (put on all three)
          const pc = Number(c.anims[0].currentTime ?? c.pace.c)
          let rate = c.anims[0].playbackRate
          const next = rateFor({ ...c.pace, c: pc }, at, end)
          if (worthChanging(rate, next) && at - c.rated >= RATE_EVERY_MS) {
            for (const a of c.anims) a.updatePlaybackRate(next)
            c.rated = at
            rate = next
          }
          c.pace = { ...c.pace, c: pc, rate }
        } else c.pace = tick(c.pace, at - (c.last || at), at, end)
        c.last = t
        const v = shareAt(c.pace.c, c.pace.d0)
        setShown((was) => (v - was >= 0.004 ? v : was))
      }
      raf = requestAnimationFrame(go)
    }
    raf = requestAnimationFrame(go)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])
  // ready: the rest of the circle in a moment, and this load's times kept
  const kept = useRef(false)
  useEffect(() => {
    if (!ready) return
    const c = ctl.current
    if (c.els.every((el) => el && typeof el.animate === 'function')) {
      const at = c.els.map((el, i) => {
        const r = getComputedStyle(el!).rotate
        return r && r !== 'none' ? r : turnOf(arcShare(i, shown))
      })
      for (const a of c.anims) a.cancel()
      c.anims = c.els.map((el, i) => el!.animate([{ rotate: at[i] }, { rotate: turnOf(1) }], { duration: FINISH_MS, easing: 'ease-out', fill: 'forwards' }))
    }
    if (kept.current || attempt > 0) return
    kept.current = true
    const took = tookTimes(useLoader.getState())
    if (took) keepTimes(now.current.from, took)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, attempt])
  const refs = useCallback((i: number) => ring[i], [ring])
  return { shown: ready ? 1 : shown, ring: refs }
}

/** Wider than tall (a phone on its side), as it turns. */
export function useWide() {
  const [wide, setWide] = useState(() => innerWidth > innerHeight)
  useEffect(() => {
    const turned = () => setWide(innerWidth > innerHeight)
    addEventListener('resize', turned)
    return () => removeEventListener('resize', turned)
  }, [])
  return wide
}

/** The game's name as the opening screen draws it: white letters in a thick ink line, dropping in one by one, and a line
 *  under it when there is one. */
export function GameName({ line, className = '' }: { line?: string; className?: string }) {
  return (
    <m.header
      className={`game-name ${className}`}
      initial="hidden"
      animate="shown"
      exit="gone"
      variants={{ shown: { transition: { staggerChildren: 0.04, delayChildren: 0.1 } }, gone: { transition: { staggerChildren: 0.02 } } }}
    >
      <h1 aria-label="3D Home">
        {LETTERS.map((c, i) => (
          <m.span key={i} variants={LETTER} aria-hidden="true">
            {c}
          </m.span>
        ))}
      </h1>
      {line && <m.p variants={{ hidden: { opacity: 0, y: 6 }, shown: { opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE.out } }, gone: { opacity: 0 } }}>{line}</m.p>}
    </m.header>
  )
}
const LETTERS = '3D Home'.split('')
const LETTER = {
  hidden: { opacity: 0, y: -40, scale: 0.6 },
  shown: { opacity: 1, y: 0, scale: 1, transition: SPRING.pop },
  gone: { opacity: 0, y: -24, transition: { duration: 0.16, ease: 'easeIn' } },
} as const

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const STEPS = ['fetch', 'build', 'light'] as const
/** Each step's picture beside its stroke: the farm's files, the house, the lamps. */
const STEP_PIC: Record<(typeof STEPS)[number], ArtId> = { fetch: 'package', build: 'building-construction', light: 'light-bulb' }

/** A slip of the pad: a tip (each true of the game), or for a returning player the first one, the farm that kept going. */
interface Slip {
  key: string
  tone: 'sun' | 'berry' | 'leaf' | 'xp'
  pic: string
  /** the small line over its title: "Tip 2 of 6", "Away 3 hours" */
  count: string
  title: string
  text: string
}
const TIPS: Omit<Slip, 'count' | 'tone'>[] = [
  { key: 'grows', pic: lemon, title: 'It grows on', text: 'Your farm grows while you are away.' },
  { key: 'buyers', pic: art('people-queue'), title: 'Buyers', text: 'Buyers wait at the gate, coins in hand.' },
  { key: 'room', pic: silo, title: 'Room for it', text: 'Crops fill the silo, eggs and milk the barn.' },
  { key: 'dress', pic: art('wrapped-gift'), title: 'Dress up', text: 'Every fifth level brings something to wear.' },
  { key: 'bake', pic: strawberryCake, title: 'Bake', text: 'The oven bakes eggs and milk into cakes.' },
  { key: 'corner', pic: art('seedling'), title: 'An old corner', text: 'By the pond, an old corner likes visitors.' },
  { key: 'walk', pic: art('running-shoe'), title: 'Walk there', text: 'Tap a compass mark to walk there.' },
]
const TONES: Slip['tone'][] = ['sun', 'berry', 'leaf', 'xp']
/** Away less than this: no slip to say so (a page opened again at once). */
const AWAY_SAID_MS = 2 * 60_000

/** How long a farm was left, in words: "25 minutes", "3 hours", "a day" and more. */
export function awayWords(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000))
  if (min < 60) return min === 1 ? '1 minute' : `${min} minutes`
  const h = Math.round(ms / 3_600_000)
  if (h < 24) return h === 1 ? '1 hour' : `${h} hours`
  const d = Math.round(ms / 86_400_000)
  return d <= 1 ? 'a day' : `${d} days`
}

/** The pad's slips: for a farm left a while (`away`, ms since it was last kept), first that it kept going, then the tips. */
export function slipsFor(away: number | null): Slip[] {
  const tips = TIPS.map((t, i) => ({ ...t, tone: TONES[i % TONES.length], count: `Tip ${i + 1} of ${TIPS.length}` }))
  if (away === null || away < AWAY_SAID_MS) return tips
  return [{ key: 'back', tone: 'leaf', pic: art('sunrise'), count: `Away ${awayWords(away)}`, title: 'Welcome back!', text: 'Your farm kept going while you were away.' }, ...tips]
}

// the week as this device has it (the admin dashboard's settings document, src/admin/source.ts: an event turned off or
// changed), before the calendar's page tells of today — the farm puts the same document in as it starts
applyEvents(forPlay().events)

/** The loading screen. `away`: how long the farm about to open was left (ms), for a returning player; `level`: that
 *  farm's, so its calendar tells only of what the farm has opened (none given: of everything). */
export function Loading({ v, away = null, level }: { v: LoadView; away?: number | null; level?: number }) {
  const wide = useWide()
  const still = useLessMotion()
  // the page's day, as it opened, and what is on at the farm then (off where the game is tested: ../lib/quiet.ts)
  const [day] = useState(() => new Date())
  const note = useMemo(() => (onHere('events') ? dayNote(day.getTime(), level) : null), [day, level])
  const slips = useMemo(() => slipsFor(away), [away])
  const cur = v.step === 'ready' ? 3 : STEPS.indexOf(v.step)
  // the stroke drawing now (its tip glows): the run's own third
  const drawing = v.ready ? -1 : Math.min(2, Math.floor(v.p * 3))
  // ready: the stamp lands, then one burst from it
  const stamp = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!v.ready || still) return
    const t = setTimeout(() => stamp.current && burst(stamp.current, { count: 70, spread: 100, power: 30 }), 640)
    return () => clearTimeout(t)
  }, [v.ready, still])
  const ev = note && EVENTS[note.id]
  return (
    <m.div
      className={`loading-screen${wide ? ' wide' : ''}${v.ready ? ' ready' : ''}`}
      data-phase={v.step}
      style={{ '--p': v.p } as CSSProperties}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, pointerEvents: 'none', transition: { duration: 0.32, ease: [0.4, 0, 1, 1] } }}
      transition={{ duration: 0.22 }}
    >
      <span className="lc-table" aria-hidden="true">
        <i className="lc-light" />
      </span>
      <GameName className="lc-name" />
      <span className="lc-mug" aria-hidden="true">
        <i />
        <i />
        <i />
        <img className="art" src={art('hot-beverage')} alt="" />
      </span>

      <m.div className="lc-pad" initial={{ opacity: 0, y: 40, rotate: -4 }} animate={{ opacity: 1, y: 0, rotate: -1.2 }} transition={{ type: 'spring', stiffness: 260, damping: 24, delay: 0.08 }}>
        <div className="lc-jolt">
          <span className="lc-under" aria-hidden="true" />
          <div className="lc-page">
            <span className="lc-rings" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <div className="lc-band">{DAYS[day.getDay()]}</div>
            <div className="lc-body">
              <div className="lc-date">
                <p className="lc-month">{MONTHS[day.getMonth()]}</p>
                <div className="lc-ring" role="progressbar" aria-label={v.line} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v.pct}>
                  <svg className="lc-track" viewBox="0 0 100 100" aria-hidden="true">
                    {ARC_FROM.map((a) => (
                      <path key={a} d={arcPath(a, ARC)} />
                    ))}
                  </svg>
                  <span className="lc-strokes" aria-hidden="true">
                    {ARC_FROM.map((a, i) => (
                      <span key={a} className={`lc-arc${i === drawing ? ' now' : ''}`} style={{ rotate: `${a}deg` }}>
                        <span className="lc-clip">
                          <i ref={v.ring(i)} style={{ rotate: turnOf(arcShare(i, v.p)) }}>
                            <b className="lc-tip" />
                          </i>
                        </span>
                      </span>
                    ))}
                  </span>
                  <strong className="lc-num">{day.getDate()}</strong>
                  {STEPS.map((st, i) => (
                    <span
                      key={st}
                      className={`lc-step ${i < cur ? 'done' : i === cur ? 'now' : 'later'}`}
                      style={{ '--a': `${ARC_FROM[i] + ARC / 2}deg`, '--i': i } as CSSProperties}
                      aria-hidden="true"
                    >
                      <img className="art" src={art(STEP_PIC[st])} alt="" />
                      {i < cur && (
                        <b>
                          <Check weight="bold" />
                        </b>
                      )}
                    </span>
                  ))}
                  <span ref={stamp} className="lc-stamp" aria-hidden="true">
                    Ready!
                  </span>
                </div>
              </div>

              <div className="lc-day">
                {note && ev && (
                  <div className="lc-today">
                    <img className="art" src={art(ev.art)} alt="" />
                    <div>
                      <p className="lc-when">
                        {note.when} · <span>{note.hours}</span>
                      </p>
                      <p className="lc-ev">
                        {ev.name} <b className="lc-chip">{ev.chip}</b>
                      </p>
                      <p className="lc-say">{ev.say}</p>
                    </div>
                  </div>
                )}
                <Pad slips={slips} ready={v.ready} still={still} />
              </div>
            </div>
          </div>
        </div>
      </m.div>

      <m.p className="lc-line" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25, duration: 0.3 }}>
        <strong>
          {v.ready && <Check weight="bold" aria-hidden="true" />}
          {v.line}
        </strong>
        {v.left && v.step === 'fetch' && (
          <span className="lc-left">
            <Clock weight="bold" aria-hidden="true" /> {v.left}
          </span>
        )}
        {v.again && <span className="lc-left">Lighter graphics suit this phone.</span>}
        {v.offline && !v.again && <span className="lc-left">Offline: playing from this device’s copy.</span>}
        {v.ready && <span className="lc-left">Tap to go on</span>}
      </m.p>
    </m.div>
  )
}

/** A circle's arc in the ring's own box (0..100), for the faint track under each stroke. */
function arcPath(from: number, span: number, r = 44.5) {
  const pt = (deg: number) => {
    const a = (deg * Math.PI) / 180
    return `${(50 + r * Math.sin(a)).toFixed(2)} ${(50 - r * Math.cos(a)).toFixed(2)}`
  }
  return `M ${pt(from)} A ${r} ${r} 0 0 1 ${pt(from + span)}`
}

/** A slip turns by itself this often, and not for this long after a touch. */
const TURN_MS = 6000
const LEFT_ALONE_MS = 15000
/** The browser runs an animation on a scroll's position (then the slip's flight is off the page's thread). */
const SCROLL_TIMELINE = typeof CSS !== 'undefined' && CSS.supports('animation-timeline: scroll()')
/** A slip let go this far off its place (a share of its width) tears off; short of it, it goes back. */
const TEAR_AT = 0.25
/** It tells when a scroll has come to rest (else: once it has been still a moment, and no finger is on it). */
const SCROLL_END = typeof window !== 'undefined' && 'onscrollend' in window

/**
 * The pad of slips. It is the browser's own scroller, three slips' width of room: it rests in the middle, where the
 * slips stand, their place cancelling the scroll (`lc-hold`); a swipe either way scrolls it towards that end, and the
 * top slip goes with it (`lc-throw`: held at its perforated top, torn off to that side), the next one coming up under it. At either end the pad is a slip on: the next
 * slip is on top and the scroller back in the middle, in the same frame.
 */
function Pad({ slips, ready, still }: { slips: Slip[]; ready: boolean; still: boolean }) {
  const pad = useRef<HTMLDivElement>(null)
  const win = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLElement>(null)
  const under = useRef<HTMLElement>(null)
  const [at, setAt] = useState(0)
  const [swiped, setSwiped] = useState(false)
  const touched = useRef(-Infinity)
  const n = slips.length
  const cell = () => pad.current?.querySelector<HTMLElement>('.lc-snap')?.offsetWidth ?? 0
  // where the browser runs no scroll-driven animation, the page moves the slips as the scroller moves
  const follow = useCallback(() => {
    const d = pad.current
    const w = cell()
    if (SCROLL_TIMELINE || !d || !w) return
    const t = Math.min(1, Math.max(0, d.scrollLeft / (2 * w)))
    const f = throwAt(t, still)
    if (win.current) win.current.style.translate = `${d.scrollLeft - w}px 0`
    if (top.current) Object.assign(top.current.style, f.top)
    if (under.current) Object.assign(under.current.style, f.under)
  }, [still])
  // in the middle as it opens, and again as the phone turns (a slip's width changes)
  useLayoutEffect(() => {
    const centre = () => {
      const d = pad.current
      if (d) d.scrollLeft = cell()
      follow()
    }
    centre()
    addEventListener('resize', centre)
    return () => removeEventListener('resize', centre)
  }, [follow])
  useEffect(() => {
    const d = pad.current
    if (!d) return
    let rest = 0
    // fingers on it (a scroll that waits for them is not over)
    let fingers = 0
    // where the scroll came to rest: at either end the top slip is gone — the next one on top, the scroller back in the
    // middle, in one frame; let go part-way, past a quarter of a slip it goes on to that end, short of it back to rest
    const settle = () => {
      const w = cell()
      if (!w || fingers > 0) return
      const off = d.scrollLeft - w
      if (Math.abs(off) >= w - 2) {
        flushSync(() => setAt((k) => k + 1))
        d.scrollLeft = w
        follow()
      } else if (Math.abs(off) > 2) d.scrollTo({ left: Math.abs(off) > w * TEAR_AT ? (off < 0 ? 0 : 2 * w) : w, behavior: still ? 'auto' : 'smooth' })
    }
    const moved = () => {
      follow()
      if (SCROLL_END) return
      clearTimeout(rest)
      rest = window.setTimeout(settle, 140)
    }
    const down = (e: TouchEvent) => (fingers = e.touches.length)
    const up = (e: TouchEvent) => {
      fingers = e.touches.length
      if (!SCROLL_END && !fingers) rest = window.setTimeout(settle, 140)
    }
    const hand = () => {
      touched.current = performance.now()
      setSwiped(true)
    }
    d.addEventListener('scroll', moved, { passive: true })
    d.addEventListener('scrollend', settle)
    d.addEventListener('touchstart', down, { passive: true })
    d.addEventListener('touchend', up, { passive: true })
    d.addEventListener('touchcancel', up, { passive: true })
    d.addEventListener('pointerdown', hand, { passive: true })
    d.addEventListener('wheel', hand, { passive: true })
    return () => {
      clearTimeout(rest)
      d.removeEventListener('scroll', moved)
      d.removeEventListener('scrollend', settle)
      d.removeEventListener('touchstart', down)
      d.removeEventListener('touchend', up)
      d.removeEventListener('touchcancel', up)
      d.removeEventListener('pointerdown', hand)
      d.removeEventListener('wheel', hand)
    }
    // (still: what the settling scroll does, read when it settles)
  }, [follow, still])
  /** Tears the top slip off: `side` -1 to the left (as a swipe to the left), 1 to the right. */
  const tear = (side: -1 | 1, byHand: boolean) => {
    const d = pad.current
    const w = cell()
    if (!d || !w) return
    if (byHand) {
      touched.current = performance.now()
      setSwiped(true)
    }
    d.scrollTo({ left: side < 0 ? 2 * w : 0, behavior: still ? 'auto' : 'smooth' })
  }
  const tearRef = useRef(tear)
  tearRef.current = tear
  // by itself: a slip every few seconds, not while the player turns them, nor once the farm is ready
  useEffect(() => {
    if (ready) return
    const id = setInterval(() => {
      if (performance.now() - touched.current < LEFT_ALONE_MS || document.hidden) return
      tearRef.current(-1, false)
    }, TURN_MS)
    return () => clearInterval(id)
  }, [ready])
  const shown = slips[at % n]
  const next = slips[(at + 1) % n]
  return (
    <>
      <div className={`lc-perf${swiped || ready ? ' quiet' : ''}`}>
        <span className="lc-hint">
          <HandSwipeRight weight="fill" aria-hidden="true" />
          <span className="by-finger">Swipe for the next tip</span>
          <span className="by-mouse">Click for the next tip</span>
        </span>
      </div>
      <div className="lc-stack">
        <span className="lc-stack-under" aria-hidden="true" />
        <div
          ref={pad}
          className="lc-slips"
          role="region"
          aria-label="Tips"
          tabIndex={0}
          onClick={(e) => (e.target as Element).closest('.lc-window') && tear(-1, true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'Enter' || e.key === ' ') tear(-1, true)
            else if (e.key === 'ArrowRight') tear(1, true)
            else return
            e.preventDefault()
          }}
        >
          <div className="lc-rail">
            <span className="lc-snap" />
            <span className="lc-snap" />
            <span className="lc-snap" />
            <div ref={win} className="lc-window">
              <SlipView ref={under} key={`u${at}`} slip={next} className="lc-next" />
              <SlipView ref={top} key={`t${at}`} slip={shown} className="lc-top" />
            </div>
          </div>
        </div>
        <button className="lc-corner" aria-label="Next tip" onClick={() => tear(-1, true)}>
          <CaretRight weight="bold" />
        </button>
      </div>
    </>
  )
}

/** One slip: its picture in a window of its colour, the line over its title, its title and its line. */
function SlipView({ slip, className, ref }: { slip: Slip; className: string; ref: Ref<HTMLElement> }) {
  return (
    <article ref={ref} className={`lc-slip ${slip.tone} ${className}`} aria-label={slip.title} aria-hidden={className === 'lc-next' || undefined}>
      <div className="lc-paper">
        <span className="lc-pic">
          <img className="art" src={slip.pic} alt="" draggable={false} />
        </span>
        <div className="lc-words">
          <p className="lc-count">{slip.count}</p>
          <h2>{slip.title}</h2>
          <p className="lc-text">{slip.text}</p>
        </div>
      </div>
    </article>
  )
}

/** Where the slips are when the scroller is at `t` of its room (0: thrown right, ½: at rest, 1: thrown left), as the
 *  scroll-driven `lc-throw` and `lc-rise` have them (Loading.css): for a browser that runs neither. */
function throwAt(t: number, still: boolean): { top: Partial<CSSStyleDeclaration>; under: Partial<CSSStyleDeclaration> } {
  const off = Math.abs(t - 0.5) * 2
  const side = t < 0.5 ? 1 : -1
  const opacity = String(Math.max(0, 1 - Math.max(0, off - 0.5) * 2))
  if (still) return { top: { opacity, translate: '0 0', rotate: '0deg' }, under: { scale: '1', translate: '0 0' } }
  const travel = off * 112
  return {
    top: { opacity, translate: `${side * travel}% ${off * 1.5}rem`, rotate: `${side * off * 16}deg` },
    under: { scale: String(1 - 0.035 * (1 - off)), translate: `0 ${0.375 * (1 - off)}rem` },
  }
}
