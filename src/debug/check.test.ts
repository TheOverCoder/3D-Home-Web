import { describe, expect, it } from 'vitest'
import {
  CHECK_TIERS,
  EVENT,
  HEAVIEST,
  PACE,
  QUICK,
  ROOM_RUNGS,
  SPOT,
  STEPS,
  codeFrom,
  copyText,
  gradeOf,
  lasts,
  lines,
  readFrames,
  readWhole,
  requestFor,
  roomOf,
  sinkOf,
  spending,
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
  work: { p50: light === 'night' ? 7 : 6, p95: 9 },
  spent: [
    { name: 'render', ms: 3.14 },
    { name: 'people', ms: 0.9 },
  ],
  long: 1,
  stall: 30,
  making: { ms: 0, worst: 0 },
  first: { long: 2, worst: 60, made: 0 },
  rungs: [
    { times: 2, fps },
    { times: 3, fps: fps / 2 },
  ],
  room: fps >= 54 ? 2 : 1,
  draws: 400,
  triangles: 200_000,
  pixels: '1055×487',
  lamps: light === 'night' ? 4 : 0,
  gfx: { lamps: 4 },
})
const all = (fps: Record<string, [number, number]>) => CHECK_TIERS.flatMap((t) => [step(t, 'day', fps[t][0]), step(t, 'night', fps[t][1])])
const result = (steps: StepResult[]): CheckResult => ({
  v: 5,
  code: 'ABC234',
  at: '2026-12-21T10:00:00.000Z',
  seconds: 60,
  device: { gpu: 'Some GPU', webgpu: 'strong', browser: 'a browser', kind: 'phone', cores: 8, memory: 8, screen: '844×390', dpr: 3, hz: 60, start: 'medium', parallel: true, maxTexture: 4096 },
  load: { intro: 6400, play: 5200 },
  fill: { ms: 3000, worst: 120 },
  steps,
  warm: { fps: 55, p95: 20, against: 0.92 },
  shadows: { off: 40, on: 55, made: 0 },
  memory: { js: 180, geometries: 400, textures: 60, programs: 120 },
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

  it('takes under three minutes of measuring at the most, and the tests’ pace a moment', () => {
    expect(lasts(PACE)).toBeGreaterThan(60)
    expect(lasts(PACE)).toBeLessThan(180)
    expect(lasts(QUICK)).toBeLessThan(3)
    // (the first look after a change is one whole sweep too, so it sees what the steady frames will)
    expect(SPOT.every * 1000).toBe(PACE.first)
    // (and each rung of the room left, so it reads the same views as the frame drawn once)
    expect(SPOT.every * 1000).toBe(PACE.room)
  })

  it('the room left is the most times over the scene was drawn with the rate still smooth', () => {
    expect([...ROOM_RUNGS]).toEqual([2, 3, 4])
    expect(roomOf([])).toBe(1)
    expect(roomOf([{ times: 2, fps: 40 }])).toBe(1)
    expect(
      roomOf([
        { times: 2, fps: 59 },
        { times: 3, fps: 54 },
        { times: 4, fps: 41 },
      ]),
    ).toBe(3)
    expect(
      roomOf([
        { times: 2, fps: 60 },
        { times: 3, fps: 60 },
        { times: 4, fps: 58 },
      ]),
    ).toBe(4)
    // (a rung read after one that was not smooth is not counted: the reading stops there)
    expect(
      roomOf([
        { times: 2, fps: 30 },
        { times: 3, fps: 60 },
      ]),
    ).toBe(1)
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
  })
})

describe('who spends the frame', () => {
  it('the five heaviest, in milliseconds a frame, heaviest first', () => {
    const s = spending()
    // two frames, each: the render 3 ms, the physics 1 and six crowds from 0.9 down to 0.4
    let t = 0
    const spend = (name: string, ms: number) => {
      s.begin(name, t)
      s.end(name, (t += ms))
      t += 5 // (what is nobody's is not counted)
    }
    for (let frame = 0; frame < 2; frame++) {
      for (let k = 6; k > 0; k--) spend(`crowd-${k}`, 0.3 + k / 10)
      spend('physics', 1)
      spend('render', 3)
    }
    expect(s.heaviest(2)).toEqual([
      { name: 'render', ms: 3 },
      { name: 'physics', ms: 1 },
      { name: 'crowd-6', ms: 0.9 },
      { name: 'crowd-5', ms: 0.8 },
      { name: 'crowd-4', ms: 0.7 },
    ])
    expect(s.heaviest(2)).toHaveLength(HEAVIEST)
    s.clear()
    expect(s.heaviest(2)).toEqual([])
  })

  it('crowds begun together share the time, each moment counted once', () => {
    const s = spending()
    s.begin('shelves', 10)
    s.begin('balloons', 10)
    s.end('shelves', 14)
    s.end('balloons', 15)
    expect(s.heaviest(1)).toEqual([
      { name: 'shelves', ms: 4 },
      { name: 'balloons', ms: 1 },
    ])
  })

  it('what never ended, or never began, counts for nothing; no frame read is nothing', () => {
    const s = spending()
    s.end('hens', 3)
    s.begin('cows', 4)
    expect(s.heaviest(1)).toEqual([])
    s.end('cows', 9)
    expect(s.heaviest(0)).toEqual([])
    expect(s.heaviest(1)).toEqual([{ name: 'cows', ms: 5 }])
  })
})

describe('a page hidden while a step is read', () => {
  /** A reading that the page hides `hides` times before it is left alone. */
  const page = (hides: number) => {
    let hid = false
    let reads = 0
    let begun = 0
    return {
      read: async () => {
        reads++
        if (reads <= hides) hid = true
        return reads
      },
      begin: async () => {
        begun++
        hid = false
      },
      hidden: () => hid,
      begun: () => begun,
    }
  }

  it('never hidden: read once', async () => {
    const p = page(0)
    expect(await readWhole(p.read, p.begin, p.hidden)).toEqual({ found: 1, again: 0, whole: true })
    expect(p.begun()).toBe(1)
  })

  it('hidden meanwhile: read again from its start, and the whole reading is the one kept', async () => {
    const p = page(2)
    expect(await readWhole(p.read, p.begin, p.hidden)).toEqual({ found: 3, again: 2, whole: true })
    expect(p.begun()).toBe(3)
  })

  it('hidden every time: it gives up after three more, and says the reading is not whole', async () => {
    const p = page(99)
    expect(await readWhole(p.read, p.begin, p.hidden)).toEqual({ found: 4, again: 3, whole: false })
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
    expect(lines(r)).toEqual([
      'Best: day 41 fps · night 33 fps · room ×1 · work 6 ms',
      'Balanced: day 60 fps · night 58 fps · room ×2 · work 6 ms',
      'Fast: day 60 fps · night 60 fps · room ×2 · work 6 ms',
      // (the step whose own work is heaviest: the first of the nights)
      'Heaviest (Best, night): render 3.1 ms · people 0.9 ms',
      'Loaded in 12 s · longest stall 55 ms · warmed up: 92% of its first rate',
    ])
    const text = copyText(r)
    expect(text.split('\n')[0]).toBe('3D HOME phone check ABC234')
    expect(JSON.parse(text.split('\n').pop()!)).toEqual(r)
    // (a step not measured shows as a dash)
    expect(lines(result([]))[0]).toBe('Best: day – · night –')
    expect(lines({ ...result([]), load: null, warm: null })).toHaveLength(3)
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
