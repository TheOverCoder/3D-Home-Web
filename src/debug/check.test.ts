import { describe, expect, it } from 'vitest'
import {
  CHECK_TIERS,
  EVENT,
  PACE,
  QUICK,
  SPOT,
  STEPS,
  codeFrom,
  copyText,
  gradeOf,
  lasts,
  lines,
  readFrames,
  readWork,
  requestFor,
  sinkOf,
  verdict,
  yawAt,
  type CheckResult,
  type StepResult,
} from './check'

// The phone check's plain parts (`?check`): what is measured, how frames are read, what is said and where it is sent.

const step = (tier: StepResult['tier'], light: StepResult['light'], fps: number): StepResult => ({
  tier,
  light,
  frames: 100,
  fps,
  p50: 1000 / fps,
  p95: 1200 / fps,
  worst: 40,
  long: 1,
  work: 9,
  stall: 30,
  draws: 400,
  triangles: 200_000,
  pixels: '1055×487',
  lamps: light === 'night' ? 4 : 0,
})
const all = (fps: Record<string, [number, number]>) => CHECK_TIERS.flatMap((t) => [step(t, 'day', fps[t][0]), step(t, 'night', fps[t][1])])
const result = (steps: StepResult[]): CheckResult => ({
  v: 1,
  code: 'ABC234',
  at: '2026-12-21T10:00:00.000Z',
  seconds: 60,
  device: { gpu: 'Some GPU', webgpu: 'strong', browser: 'a browser', kind: 'phone', cores: 8, memory: 8, screen: '844×390', dpr: 3, start: 'medium' },
  steps,
  shadows: { off: 40, on: 55 },
  verdict: verdict(steps).text,
  errors: [],
})

describe('what the check measures', () => {
  it('every preset by day and at night, heaviest first', () => {
    expect(STEPS).toHaveLength(6)
    expect(STEPS.map((s) => `${s.tier} ${s.light}`)).toEqual(['high day', 'high night', 'medium day', 'medium night', 'low day', 'low night'])
  })

  it('looks about the same way in every step: from the farm’s view, to either side and back', () => {
    expect(yawAt(0)).toBe(SPOT.yaw)
    expect(yawAt(SPOT.every / 4)).toBeCloseTo(SPOT.yaw + SPOT.sweep)
    expect(yawAt((3 * SPOT.every) / 4)).toBeCloseTo(SPOT.yaw - SPOT.sweep)
    expect(yawAt(SPOT.every)).toBeCloseTo(SPOT.yaw)
    // (a whole sweep in the time the frames are read)
    expect(SPOT.every * 1000).toBe(PACE.free)
  })

  it('takes about half a minute of measuring, and the tests’ pace a moment', () => {
    expect(lasts(PACE)).toBeGreaterThan(25)
    expect(lasts(PACE)).toBeLessThan(60)
    expect(lasts(QUICK)).toBeLessThan(2)
  })
})

describe('frames read', () => {
  it('the rate really drawn, the usual frame, the slow ones and the worst', () => {
    const f = readFrames([...Array.from({ length: 95 }, () => 16.7), 40, 40, 40, 40, 100])
    expect(f.frames).toBe(100)
    expect(f.fps).toBeCloseTo(100_000 / (95 * 16.7 + 160 + 100), 0)
    expect(f.p50).toBe(16.7)
    expect(f.p95).toBe(40)
    expect(f.worst).toBe(100)
    expect(f.long).toBe(5)
  })

  it('nothing read is nothing, never a fault', () => {
    expect(readFrames([])).toEqual({ frames: 0, fps: 0, p50: 0, p95: 0, worst: 0, long: 0 })
    expect(readFrames([NaN, 0, -3]).frames).toBe(0)
    expect(readWork([])).toBeNull()
    expect(readWork([12, 8, 10])).toBe(10)
  })
})

describe('what it says of a device', () => {
  it('a rate is smooth, playable or slow', () => {
    expect([60, 54, 53.9, 30, 28, 27.9, 5].map(gradeOf)).toEqual(['smooth', 'smooth', 'playable', 'playable', 'playable', 'slow', 'slow'])
  })

  it('names the heaviest preset that is smooth by day and at night', () => {
    expect(verdict(all({ high: [60, 58], medium: [60, 60], low: [60, 60] }))).toMatchObject({ smooth: 'high', text: 'Smooth on Best, by day and at night.' })
    // (smooth by day alone is not smooth)
    expect(verdict(all({ high: [60, 40], medium: [60, 56], low: [60, 60] }))).toMatchObject({ smooth: 'medium', playable: 'high' })
    expect(verdict(all({ high: [20, 15], medium: [40, 30], low: [50, 45] }))).toMatchObject({
      smooth: null,
      playable: 'medium',
      text: 'Playable on Balanced, by day and at night, but not smooth on any preset.',
    })
    expect(verdict(all({ high: [5, 4], medium: [9, 8], low: [20, 12] }))).toMatchObject({ smooth: null, playable: null, text: 'Slow on every preset.' })
  })

  it('a line a preset, and Copy’s text ends with the whole result', () => {
    const r = result(all({ high: [41.4, 33], medium: [60, 57.6], low: [60, 60] }))
    expect(lines(r)).toEqual(['Best: day 41 fps · night 33 fps', 'Balanced: day 60 fps · night 58 fps', 'Fast: day 60 fps · night 60 fps'])
    const text = copyText(r)
    expect(text.split('\n')[0]).toBe('3D HOME phone check ABC234')
    expect(JSON.parse(text.split('\n').pop()!)).toEqual(r)
    // (a step not measured shows as a dash)
    expect(lines(result([]))[0]).toBe('Best: day – · night –')
  })

  it('a code of six letters no two of which are mistaken', () => {
    let n = 0
    const code = codeFrom(() => (n++ % 10) / 10)
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
    expect(codeFrom(() => 0.999999)).toBe('999999')
    expect(codeFrom(() => 1)).toBe('999999')
  })
})

describe('where a result is sent', () => {
  const key = 'phc_' + 'a1B2'.repeat(10)

  it('only where the address asks, and only to the two hosts', () => {
    expect(sinkOf('?check')).toBeNull()
    expect(sinkOf(`?check&send=eu.${key}`)).toEqual({ url: 'https://eu.i.posthog.com/i/v0/e/', key })
    expect(sinkOf(`?check&send=us.${key}`)).toEqual({ url: 'https://us.i.posthog.com/i/v0/e/', key })
    for (const bad of [`?check&send=${key}`, `?check&send=evil.example/${key}`, `?check&send=eu.${key}/x`, '?check&send=eu.phc_short', `?check&send=eu.${key}%40evil.example`])
      expect(sinkOf(bad), bad).toBeNull()
  })

  it('as an event of no person, the whole result with it', () => {
    const r = result(all({ high: [41, 33], medium: [60, 58], low: [60, 60] }))
    const { url, body } = requestFor(sinkOf(`?check&send=eu.${key}`)!, r)
    expect(url).toBe('https://eu.i.posthog.com/i/v0/e/')
    const sent = JSON.parse(body)
    expect(sent).toMatchObject({ api_key: key, event: EVENT, distinct_id: 'check-ABC234', timestamp: r.at })
    expect(sent.properties).toMatchObject({ $process_person_profile: false, code: 'ABC234', high_day_fps: 41, low_night_fps: 60, gpu: 'Some GPU' })
    expect(JSON.parse(sent.properties.result)).toEqual(r)
  })
})
