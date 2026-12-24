// The phone check's plain parts (`?check`; src/debug/checkRun.ts plays it): what it measures and in which order, how a
// run of frames is read, what it says of a device, and where a result may be sent. Nothing here touches the page.
//
// The check plays the same farm on every device (a busy one, made in memory: src/lib/checkMode.ts) and stands at the
// same spot, looking about, at each of the three presets (Best, Balanced, Fast) by day and at night with the farm's lights
// on. At each it first looks the whole way round once (what the change itself costs: the stall, the slow frames as
// things are first seen, the shaders compiled), then reads the frames really drawn, steady; then it draws the scene two,
// three and four times over a frame until the rate falls, which says how much room is left where the screen caps the
// rate (the budget is about three and a half times this farm). It also says how long the game took to load, what the
// screen's own rate is, whether the device slowed as it warmed (the first step read again at the end), and what it
// holds in memory: everything in one visit. A page hidden meanwhile (a call, another app) waits and reads that step
// again. A phone's frames cannot be read from a computer: this is how the game is measured where it is played.

import type { Quality } from '../store'

/** The presets, heaviest first, with the names the settings show. */
export const CHECK_TIERS: readonly Quality[] = ['high', 'medium', 'low']
export const TIER_NAME: Record<Quality, string> = { high: 'Best', medium: 'Balanced', low: 'Fast' }

export type Light = 'day' | 'night'
/** The farm's hour for each light: noon, and well into the night (the lamps lit). */
export const HOUR: Record<Light, number> = { day: 12, night: 22.5 }

/** One thing measured: a preset in one light. */
export interface Step {
  tier: Quality
  light: Light
}
/** All of them, in the order they are played: each preset by day, then at night. */
export const STEPS: readonly Step[] = CHECK_TIERS.flatMap((tier) => (['day', 'night'] as const).map((light) => ({ tier, light })))

/** How long each part of a step takes (ms), and the fewest frames it reads whatever the time (a device drawing a frame
 *  a second still gives a reading): `settle` after a preset or the light changed (the time its own stall takes is
 *  read apart), `first` the first look all the way round after it, `free` the steady frames as they come, `room` each
 *  rung of the scene drawn several times over — one whole sweep each of them, so all read the same views (a rung of a
 *  quarter of it looked past the farm at a third of its draws, and read faster than the frame drawn once). `quick` is the tests'. */
export interface Pace {
  settle: number
  first: number
  free: number
  room: number
  frames: number
}
export const PACE: Pace = { settle: 1500, first: 4000, free: 4000, room: 4000, frames: 8 }
export const QUICK: Pace = { settle: 50, first: 50, free: 50, room: 30, frames: 3 }

/** How many times over the scene is drawn in a frame to find the room left, lightest first: the reading stops at the
 *  first that is no longer smooth. (The budget's 250,000 triangles are about three and a half times the check's farm.) */
export const ROOM_RUNGS = [2, 3, 4] as const

/** About how long the whole check takes at a pace, in seconds (what the card says before it starts): every step, the
 *  first one read again at the end, and the game's own loading before them. */
export const lasts = (pace: Pace) => Math.round(((STEPS.length + 1) * (pace.settle + pace.first + pace.free + ROOM_RUNGS.length * pace.room)) / 1000)

/** Where you stand and how you look about: in the yard's north-west corner, over the whole farm (the budget walk's
 *  heaviest view outdoors, tests/e2e/05-budget: "yard, over the farm"), the eyes swept `sweep` radians to either side of
 *  it and back every `every` seconds — the same sweep from the same start in every step, so each reads the same views;
 *  what the camera draws is counted looking straight at it. */
export const SPOT = { x: -12, y: 1.4, z: -10.5, yaw: (-3 * Math.PI) / 4, pitch: -0.08, sweep: Math.PI / 3, every: 4 } as const

/** Which way you look `seconds` into a sweep. */
export const yawAt = (seconds: number) => SPOT.yaw + SPOT.sweep * Math.sin((2 * Math.PI * seconds) / SPOT.every)

const q = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]
const r1 = (v: number) => Math.round(v * 10) / 10

/** A run of frames read: the frames a second really drawn, the usual frame's time and the slow ones' (ms), the worst,
 *  and how many missed two refreshes of a 60 Hz screen. */
export interface Frames {
  frames: number
  fps: number
  p50: number
  p95: number
  worst: number
  long: number
}
/** A frame that missed two refreshes of a 60 Hz screen (ms). */
export const LONG = 33.4
export function readFrames(intervals: readonly number[]): Frames {
  const ok = intervals.filter((v) => Number.isFinite(v) && v > 0)
  if (!ok.length) return { frames: 0, fps: 0, p50: 0, p95: 0, worst: 0, long: 0 }
  const sorted = [...ok].sort((a, b) => a - b)
  const sum = ok.reduce((t, v) => t + v, 0)
  return { frames: ok.length, fps: r1((ok.length * 1000) / sum), p50: r1(q(sorted, 0.5)), p95: r1(q(sorted, 0.95)), worst: r1(sorted[sorted.length - 1]), long: ok.filter((v) => v > LONG).length }
}

/** One of those who spend the frame: a crowd by its name (src/lib/sculpt/parts.ts), the physics' step or the render,
 *  and its share of the usual frame's work (ms). */
export interface Spender {
  name: string
  ms: number
}
/** How many of them a result names. */
export const HEAVIEST = 5

/** Adds up who spends the frames, by name. Every moment is counted once, for the one that ends: crowds begun together
 *  and ended together (the goods on the market's shelves) share the time between them, or each would say the whole of
 *  it. What began and never ended counts for nothing. */
export function spending() {
  const total = new Map<string, number>()
  const began = new Map<string, number>()
  let counted = -Infinity
  return {
    begin: (name: string, at: number) => void began.set(name, at),
    end(name: string, at: number) {
      const from = began.get(name)
      if (from === undefined) return
      began.delete(name)
      total.set(name, (total.get(name) ?? 0) + at - Math.max(from, counted))
      counted = at
    },
    clear() {
      total.clear()
      began.clear()
    },
    /** The heaviest over so many frames, heaviest first (a hundredth of a millisecond a frame and more). Summed over
     *  many frames, so a browser whose clock ticks in tenths of a millisecond, or whole ones, still tells them apart. */
    heaviest: (frames: number): Spender[] =>
      [...total]
        .map(([name, ms]) => ({ name, ms: frames > 0 ? Math.round((ms / frames) * 100) / 100 : 0 }))
        .filter((s) => s.ms > 0)
        .sort((a, b) => b.ms - a.ms)
        .slice(0, HEAVIEST),
  }
}

/** The room left at a step: the most times over the scene was drawn in a frame with the rate still smooth (1: none
 *  was; the rungs are read lightest first and stop at the first that is not). */
export function roomOf(rungs: readonly { times: number; fps: number }[]): number {
  let room = 1
  for (const r of rungs) {
    if (gradeOf(r.fps) !== 'smooth') break
    room = r.times
  }
  return room
}

/** Reads something a hidden page would spoil (a hidden page draws no frames): `begin` before each reading (it waits for
 *  the page to show and forgets it was hidden), then `read`; read again while `hidden()` says the page was hidden
 *  meanwhile, `most` more times at the most. What was read last, how many times it was read again, and whether that
 *  last reading was whole. */
export async function readWhole<T>(read: () => Promise<T>, begin: () => Promise<void>, hidden: () => boolean, most = 3): Promise<{ found: T; again: number; whole: boolean }> {
  for (let again = 0; ; again++) {
    await begin()
    const found = await read()
    const whole = !hidden()
    if (whole || again >= most) return { found, again, whole }
  }
}

/** What one step found. */
export interface StepResult extends Step, Frames {
  /** the game's own work in a steady frame, ms (the usual and the slow ones'): from the frame's start until its last call
   *  to draw. Near the frame's own time, the processor holds the rate; well under it, the graphics card or its clock */
  work: { p50: number; p95: number }
  /** who spends most of that work */
  spent: Spender[]
  /** the longest frame as the preset or the light changed, ms (a stall a player would feel) */
  stall: number
  /** the shaders the change set going in play: how long they took to be made (ms; the steady frames are read after
   *  them), and the longest frame meanwhile */
  making: { ms: number; worst: number }
  /** the first look all the way round after the change: its slow frames, its worst (ms), and the shaders compiled
   *  from the change to its end (none, where everything was made ahead) */
  first: { long: number; worst: number; made: number }
  /** the scene drawn several times over a frame: the rate at each rung read, and the most that stayed smooth */
  rungs: { times: number; fps: number }[]
  room: number
  /** what the camera drew, counted as the budget counts it */
  draws: number
  triangles: number
  /** the picture's size in pixels, the lamps lit, and the graphics' switches as they stood */
  pixels: string
  lamps: number
  gfx: Record<string, unknown>
  /** how many times the page was hidden meanwhile and the step read again (it gave up after three) */
  again?: number
}

/** How a rate plays: smooth (a 60 Hz screen nearly full), playable (a steady 30 and more), or slow. */
export type Grade = 'smooth' | 'playable' | 'slow'
export const gradeOf = (fps: number): Grade => (fps >= 54 ? 'smooth' : fps >= 28 ? 'playable' : 'slow')

/** The heaviest preset that is `grade` or better by day and at night (null: none is). */
function holds(steps: readonly StepResult[], grade: Grade): Quality | null {
  const good = (fps: number) => (grade === 'smooth' ? gradeOf(fps) === 'smooth' : gradeOf(fps) !== 'slow')
  for (const tier of CHECK_TIERS) {
    const of = steps.filter((s) => s.tier === tier)
    if (of.length === 2 && of.every((s) => good(s.fps))) return tier
  }
  return null
}

/** What the check says of the device in one line. */
export function verdict(steps: readonly StepResult[]): { smooth: Quality | null; playable: Quality | null; text: string } {
  const smooth = holds(steps, 'smooth')
  const playable = holds(steps, 'playable')
  const text = smooth
    ? `Smooth on ${TIER_NAME[smooth]}, by day and at night.`
    : playable
      ? `Playable on ${TIER_NAME[playable]}, by day and at night, but not smooth on any preset.`
      : 'Slow on every preset.'
  return { smooth, playable, text }
}

/** The device as the check found it: nothing that names a person, only what draws the game. */
export interface Device {
  /** the graphics card's name as the browser gives it, and what WebGPU said of it */
  gpu: string
  webgpu: string | null
  /** the browser and system (the browser's own line) */
  browser: string
  kind: string
  cores: number | null
  memory: number | null
  /** the screen in CSS pixels, its pixels per CSS pixel, and its own rate as measured before the game drew (Hz) */
  screen: string
  dpr: number
  hz: number | null
  /** the preset Auto began on for this device */
  start: string
  /** what the graphics offer: shaders compiled without holding a frame, the largest texture's side */
  parallel: boolean
  maxTexture: number
}

/** A whole result: what is shown, copied and sent. `code` names it (six letters: said on the screen, so a result can
 *  be found again). */
export interface CheckResult {
  v: 5
  code: string
  at: string
  seconds: number
  device: Device
  /** how long the game took: until it could be entered, and from the press until it played (ms) */
  load: { intro: number; play: number; phases?: Record<string, number> } | null
  /** the busy farm just made: how long its shaders took in play (ms), and the longest frame meanwhile */
  fill: { ms: number; worst: number } | null
  steps: StepResult[]
  /** the first step read again at the end, and its rate against the first reading (under 1: the device slowed as it
   *  warmed) */
  warm: { fps: number; p95: number; against: number } | null
  /** the longest frame as the sun's shadows were turned off and on again, ms, and the shaders each compiled */
  shadows: { off: number; on: number; made: number } | null
  /** what is held at the end: the page's memory where the browser tells it (MB), and what is on the graphics card */
  memory: { js: number | null; geometries: number; textures: number; programs: number } | null
  verdict: string
  /** what went wrong on the way (the page's errors), if anything */
  errors: string[]
}

/** A code for a result: six letters and digits that are not mistaken for one another, from `rand` (0…1). */
export function codeFrom(rand: () => number): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length: 6 }, () => letters[Math.min(letters.length - 1, Math.floor(rand() * letters.length))]).join('')
}

/** The result as the lines the card shows and Copy puts first: one a preset (its rates, and the room left by day),
 *  then who spends the frame where the game's own work is heaviest, and what the visit found besides. */
export function lines(r: CheckResult): string[] {
  const tiers = CHECK_TIERS.map((tier) => {
    const of = (light: Light) => r.steps.find((s) => s.tier === tier && s.light === light)
    const say = (s: StepResult | undefined) => (s ? `${Math.round(s.fps)} fps` : '–')
    const day = of('day')
    return `${TIER_NAME[tier]}: day ${say(day)} · night ${say(of('night'))}${day ? ` · room ×${day.room} · work ${Math.round(day.work.p50)} ms` : ''}`
  })
  const heavy = r.steps.filter((s) => s.spent.length).sort((a, b) => b.work.p50 - a.work.p50)[0]
  const who = heavy ? [`Heaviest (${TIER_NAME[heavy.tier]}, ${heavy.light}): ${heavy.spent.map((s) => `${s.name} ${s.ms.toFixed(1)} ms`).join(' · ')}`] : []
  const stall = Math.max(0, ...r.steps.flatMap((s) => [s.stall, s.making.worst]), r.shadows?.off ?? 0, r.shadows?.on ?? 0)
  const more = [
    r.load ? `Loaded in ${Math.round((r.load.intro + r.load.play) / 1000)} s` : null,
    r.steps.length ? `longest stall ${stall} ms` : null,
    r.warm ? `warmed up: ${Math.round(r.warm.against * 100)}% of its first rate` : null,
  ].filter((x): x is string => !!x)
  return [...tiers, ...who, ...(more.length ? [more.join(' · ')] : [])]
}

/** What Copy puts on the clipboard: the lines a person reads, then the whole result as JSON. */
export const copyText = (r: CheckResult) => [`3D HOME phone check ${r.code}`, r.verdict, ...lines(r), '', JSON.stringify(r)].join('\n')

// ───────────────────────────── where a result is sent ─────────────────────────────

/** Where the address asks the result to be sent: `&send=eu.phc_…` (or `us.`), a PostHog project's public token and its
 *  region. Nothing is sent without it, and nowhere else: the game holds no address to send to of its own. */
export interface Sink {
  url: string
  key: string
}
const HOSTS: Record<string, string> = { eu: 'https://eu.i.posthog.com', us: 'https://us.i.posthog.com' }
export function sinkOf(search: string): Sink | null {
  const m = /^(eu|us)\.(phc_[A-Za-z0-9]{20,80})$/.exec(new URLSearchParams(search).get('send') ?? '')
  return m ? { url: `${HOSTS[m[1]]}/i/v0/e/`, key: m[2] } : null
}

/** The event's name there. */
export const EVENT = 'home3d_phone_check'

/** The request that sends a result (PostHog's capture API, an event of no person: the result's code is its id). */
export function requestFor(sink: Sink, r: CheckResult): { url: string; body: string } {
  const flat = Object.fromEntries(r.steps.map((s) => [`${s.tier}_${s.light}_fps`, s.fps]))
  const properties = { $process_person_profile: false, code: r.code, verdict: r.verdict, gpu: r.device.gpu, screen: r.device.screen, ...flat, result: JSON.stringify(r) }
  return { url: sink.url, body: JSON.stringify({ api_key: sink.key, event: EVENT, distinct_id: `check-${r.code}`, properties, timestamp: r.at }) }
}
