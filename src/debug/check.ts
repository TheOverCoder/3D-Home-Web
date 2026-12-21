// The phone check's plain parts (`?check`; src/debug/checkRun.ts plays it): what it measures and in which order, how a
// run of frames is read, what it says of a device, and where a result may be sent. Nothing here touches the page.
//
// The check plays the same farm on every device (a busy one, made in memory: src/lib/checkMode.ts) and stands at the
// same spot, looking about, at each of the three presets (Best, Balanced, Fast) by day and at night with the farm's lights
// on. It reads the frames really drawn, and in a few "sync" frames the whole work of one (the page waits for the
// graphics card), which says how much room is left where the screen caps the rate. A phone's frames cannot be read
// from a computer: this is how the game is measured where it is played.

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
 *  read apart), `free` the frames as they come, `sync` the frames whose whole work is read. `quick` is the tests'. */
export interface Pace {
  settle: number
  free: number
  sync: number
  frames: number
}
export const PACE: Pace = { settle: 1500, free: 4000, sync: 1200, frames: 8 }
export const QUICK: Pace = { settle: 50, free: 50, sync: 50, frames: 3 }

/** About how long the whole check takes at a pace, in seconds (what the card says before it starts). */
export const lasts = (pace: Pace) => Math.round((STEPS.length * (pace.settle + pace.free + pace.sync)) / 1000)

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

/** The usual whole work of a frame (ms: the script and the graphics card, waited for), or null with nothing read. */
export function readWork(works: readonly number[]): number | null {
  const ok = works.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b)
  return ok.length ? r1(q(ok, 0.5)) : null
}

/** What one step found. */
export interface StepResult extends Step, Frames {
  /** the usual whole work of a frame, ms */
  work: number | null
  /** the longest frame as the preset or the light changed, ms (a stall a player would feel) */
  stall: number
  /** what the camera drew, counted as the budget counts it */
  draws: number
  triangles: number
  /** the picture's size in pixels, and the lamps lit */
  pixels: string
  lamps: number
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
  /** the screen in CSS pixels, its pixels per CSS pixel, and its refresh as measured (frames a second, idle) */
  screen: string
  dpr: number
  /** the preset Auto began on for this device */
  start: string
}

/** A whole result: what is shown, copied and sent. `code` names it (six letters: said on the screen, so a result can
 *  be found again). */
export interface CheckResult {
  v: 1
  code: string
  at: string
  seconds: number
  device: Device
  steps: StepResult[]
  /** the longest frame as the sun's shadows were turned off and on again, ms */
  shadows: { off: number; on: number } | null
  verdict: string
  /** what went wrong on the way (the page's errors), if anything */
  errors: string[]
}

/** A code for a result: six letters and digits that are not mistaken for one another, from `rand` (0…1). */
export function codeFrom(rand: () => number): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length: 6 }, () => letters[Math.min(letters.length - 1, Math.floor(rand() * letters.length))]).join('')
}

/** The result as the lines the card shows and Copy puts first: one a preset. */
export function lines(r: CheckResult): string[] {
  return CHECK_TIERS.map((tier) => {
    const of = (light: Light) => r.steps.find((s) => s.tier === tier && s.light === light)
    const say = (s: StepResult | undefined) => (s ? `${Math.round(s.fps)} fps` : '–')
    return `${TIER_NAME[tier]}: day ${say(of('day'))} · night ${say(of('night'))}`
  })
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
