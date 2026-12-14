import { describe, expect, it } from 'vitest'
import { CIRCUIT, GATES, GRID, LINE, ROAD } from './circuit'
import { along } from './path'
import { COUNT, KNOCK, STEP_HZ, backOnRoad, countLeft, held, knocksLeft, moved, newRun, runMs, startRun, stepRun, type Run, type RunEvent } from './run'

// A run's rules (./run.ts), with a vehicle that is only a point moved along the road by hand.

/** The run started and past its count. */
function going(laps: number, knocks: number | null = null): Run {
  const run = newRun({ laps, knocks })
  startRun(run)
  for (let i = 0; i < COUNT; i++) stepRun(run, { x: GRID.x, z: GRID.z, vx: 0, vz: 0, up: 1 })
  return run
}

/** Moves the point along the road from `from` to `to` metres along it, `side` metres to its right, `step` metres a
 *  physics step: everything that happened. */
function roll(run: Run, from: number, to: number, side = 0, step = 0.3): RunEvent[] {
  const out: RunEvent[] = []
  for (let s = from; step > 0 ? s <= to : s >= to; s += step) {
    const p = along(CIRCUIT, s)
    const x = p.x - Math.cos(p.heading) * side
    const z = p.z + Math.sin(p.heading) * side
    const vx = Math.sin(p.heading) * step * STEP_HZ
    const vz = Math.cos(p.heading) * step * STEP_HZ
    // (it was already rolling as it comes in: its first step takes no speed)
    if (s === from) Object.assign(run, { vx, vz })
    out.push(...stepRun(run, { x, z, vx, vz, up: 1 }))
  }
  return out
}
const count = (events: RunEvent[], e: RunEvent) => events.filter((x) => x === e).length

describe('a run', () => {
  it('waits on the grid, counts three seconds with the vehicle held, then goes with its clock at nothing', () => {
    const run = newRun({ laps: 2, knocks: null })
    expect(run.phase).toBe('ready')
    expect(held(run)).toBe(true)
    startRun(run)
    expect(countLeft(run)).toBe(3)
    const seen: RunEvent[] = []
    for (let i = 0; i < COUNT - 1; i++) seen.push(...stepRun(run, { x: GRID.x, z: GRID.z, vx: 0, vz: 0, up: 1 }))
    expect(seen).toEqual(['count', 'count'])
    expect(run.phase).toBe('count')
    expect(countLeft(run)).toBe(1)
    expect(runMs(run)).toBe(0)
    expect(stepRun(run, { x: GRID.x, z: GRID.z, vx: 0, vz: 0, up: 1 })).toEqual(['go'])
    expect(held(run)).toBe(false)
    expect(runMs(run)).toBe(0)
    stepRun(run, { x: GRID.x, z: GRID.z, vx: 0, vz: 0, up: 1 })
    expect(runMs(run)).toBe(Math.round(1000 / STEP_HZ))
  })

  it('counts a lap with every gate passed in turn, and ends after its laps with its time in steps', () => {
    const run = going(2)
    const first = roll(run, LINE - 6, LINE + CIRCUIT.length + 1)
    expect(count(first, 'gate')).toBe(GATES.length - 1)
    expect(count(first, 'lap')).toBe(1)
    expect(run.lap).toBe(1)
    const steps = run.steps
    const second = roll(run, LINE + CIRCUIT.length + 1, LINE + 2 * CIRCUIT.length + 1)
    expect(count(second, 'done')).toBe(1)
    expect(run.phase).toBe('done')
    expect(held(run)).toBe(true)
    // the clock stopped with the line: nothing after it counts
    const ms = runMs(run)
    expect(ms).toBeGreaterThan((steps * 1000) / STEP_HZ)
    roll(run, LINE + 2 * CIRCUIT.length + 1, LINE + 2 * CIRCUIT.length + 30)
    expect(runMs(run)).toBe(ms)
  })

  it('counts no lap for a way round the gates: across the grass, backwards, or far from the road', () => {
    // straight over the line again and again: the first gate was never passed
    const back = going(1)
    roll(back, LINE - 6, LINE + 5)
    roll(back, LINE + 5, LINE - 5, 0, -0.3)
    roll(back, LINE - 5, LINE + 5)
    expect(back.lap).toBe(0)
    expect(back.gate).toBe(0)
    // the whole lap backwards
    const wrong = going(1)
    expect(roll(wrong, LINE - 6, LINE - 6 - CIRCUIT.length, 0, -0.3).filter((e) => e !== 'count')).toEqual([])
    // the whole lap far out on the grass
    const wide = going(1)
    expect(roll(wide, LINE - 6, LINE + CIRCUIT.length + 1, -(ROAD.width / 2 + 9))).toEqual([])
    expect(wide.off).toBe(true)
    // and a jump from one side of the loop to the other passes nothing
    const jump = going(1)
    roll(jump, LINE - 6, LINE + 20)
    const far = along(CIRCUIT, LINE + CIRCUIT.length / 2)
    expect(stepRun(jump, { x: far.x, z: far.z, vx: 0, vz: 0, up: 1 })).toEqual([])
    expect(jump.gate).toBe(0)
  })

  it('knows the grass from the road and its kerb', () => {
    const run = going(1)
    roll(run, LINE, LINE + 3, ROAD.width / 2 + ROAD.kerb - 0.2)
    expect(run.off).toBe(false)
    roll(run, LINE + 3, LINE + 6, ROAD.width / 2 + ROAD.kerb + 0.4)
    expect(run.off).toBe(true)
  })
})

describe('a delivery’s knocks', () => {
  const at = (v: number) => ({ x: GRID.x, z: GRID.z, vx: v, vz: 0, up: 1 })
  /** Brings it to a speed as an engine does, a little a step. */
  const upTo = (run: Run, v: number) => {
    for (let now = run.vx; now < v; now += 0.13) expect(stepRun(run, at(now))).toEqual([])
    for (let i = 0; i < 60; i++) stepRun(run, at(v))
  }

  it('counts a step that takes the speed, never a brake, and one crash once', () => {
    const run = going(1, 3)
    expect(knocksLeft(run)).toBe(3)
    // braking as hard as it can: a sixth of a metre a second each step
    upTo(run, 9)
    for (let v = 9; v > 0; v -= 0.17) expect(stepRun(run, at(v))).toEqual([])
    // a wall at speed
    run.vx = 0
    upTo(run, 8)
    expect(stepRun(run, at(8 - KNOCK - 0.5))).toEqual(['knock'])
    // it bounces: still the same crash
    expect(stepRun(run, at(-1))).toEqual([])
    expect(stepRun(run, at(3))).toEqual([])
    expect(knocksLeft(run)).toBe(2)
  })

  it('loses the load at the last one, and a race counts none', () => {
    const run = going(1, 2)
    const crash = () => {
      upTo(run, 8)
      return stepRun(run, at(0))
    }
    expect(crash()).toEqual(['knock'])
    expect(crash()).toEqual(['knock', 'failed'])
    expect(run.phase).toBe('failed')
    expect(held(run)).toBe(true)
    const race = going(1)
    upTo(race, 8)
    expect(stepRun(race, at(0))).toEqual([])
    expect(knocksLeft(race)).toBeNull()
  })

  it('is not knocked by being put back on the road, which is at the last gate passed', () => {
    const run = going(1, 3)
    expect(backOnRoad(run)).toBe(GRID)
    roll(run, LINE - 6, GATES[1] + 4, 0, 0.15)
    expect(run.gate).toBe(2)
    const back = backOnRoad(run)
    const gate = along(CIRCUIT, GATES[1])
    expect([back.x, back.z]).toEqual([gate.x, gate.z])
    moved(run)
    expect(stepRun(run, { x: back.x, z: back.z, vx: 0, vz: 0, up: 1 })).toEqual([])
    expect(run.knocks).toBe(0)
  })

  it('asks to be put back after two seconds on its side', () => {
    const run = going(1, 3)
    const seen: RunEvent[] = []
    for (let i = 0; i < 2 * STEP_HZ; i++) seen.push(...stepRun(run, { x: GRID.x, z: GRID.z, vx: 0, vz: 0, up: 0.1 }))
    expect(seen).toEqual(['back'])
  })
})
