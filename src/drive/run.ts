import { CIRCUIT, GATES, GRID, ROAD } from './circuit'
import { along, nearest, type OnLoop } from './path'

// A run on the track: a race's laps against the clock, or a delivery's one lap with its knocks counted. Pure, and
// stepped once a physics step with where the vehicle is (src/drive/Track.tsx): its clock is the steps since the start,
// so a slow frame neither stops it nor speeds it; a lap counts only with every gate passed in turn; a knock is a step
// that takes the vehicle's speed (a wall, a bale), never a brake.

/** Physics steps a second (src/scene/Experience.tsx: the world's own step). */
export const STEP_HZ = 60
/** The count before the start: three seconds, the vehicle held. */
export const COUNT = 3 * STEP_HZ
/** A step that changes the vehicle's speed over the ground by more than this (m/s) is a knock: braking and the tightest
 *  bend change it by a third of a metre a second at most, a wall met at a walk by more. Then none counts for `COOL`
 *  steps (one crash is one knock, however it bounces). */
export const KNOCK = 2
const COOL = 45
/** A gate is passed within this of the road's middle (the road and a good way onto the grass beside it); and never by
 *  a jump along the loop of more than `JUMP` metres in a step (the nearest part of the road changing under a vehicle
 *  out on the grass is no driving). */
const GATE_HALF = ROAD.width / 2 + 7
const JUMP = 6
/** Lying on its side this long (steps), it is put back on the road by itself. */
const DOWN = 2 * STEP_HZ

export type RunPhase = 'ready' | 'count' | 'go' | 'done' | 'failed'

/** What a run asks: how many laps, and how many knocks lose the load (null: knocks are not counted — a race). */
export interface RunSpec {
  laps: number
  knocks: number | null
}

export interface Run {
  spec: RunSpec
  phase: RunPhase
  /** counting: the steps to the start; going, and once it ended: the steps since the start */
  steps: number
  /** laps finished, and the gate that comes next (its place in GATES) */
  lap: number
  gate: number
  knocks: number
  /** where the vehicle was at the last step: how far along the loop (below 0: not seen yet), and its speed over the ground */
  s: number
  vx: number
  vz: number
  /** steps until a knock counts again, and steps it has lain on its side */
  cool: number
  down: number
  /** the vehicle is off the road now (the grass slows it) */
  off: boolean
}

/** What happened in a step: the count's seconds going by (3, 2, 1), the start, a gate passed, a lap finished, the run
 *  finished; a knock, the load lost; and `back`: it lay on its side too long, put it back on the road. */
export type RunEvent = 'count' | 'go' | 'gate' | 'lap' | 'done' | 'knock' | 'failed' | 'back'

/** A run waiting on the grid. */
export const newRun = (spec: RunSpec): Run => ({ spec, phase: 'ready', steps: 0, lap: 0, gate: 0, knocks: 0, s: -1, vx: 0, vz: 0, cool: 0, down: 0, off: false })

/** Starts the count. */
export function startRun(run: Run) {
  Object.assign(run, newRun(run.spec), { phase: 'count', steps: COUNT })
}

/** The run's clock, ms (0 before the start). */
export const runMs = (run: Run) => (run.phase === 'ready' || run.phase === 'count' ? 0 : Math.round((run.steps * 1000) / STEP_HZ))
/** The whole seconds left of the count (3, 2, 1; 0 once it goes). */
export const countLeft = (run: Run) => (run.phase === 'count' ? Math.ceil(run.steps / STEP_HZ) : 0)
/** The vehicle is held where it stands: before the start, and once the run has ended. */
export const held = (run: Run) => run.phase !== 'go'
/** The knocks the load can still take (a race: none counted, null). */
export const knocksLeft = (run: Run) => (run.spec.knocks === null ? null : Math.max(0, run.spec.knocks - run.knocks))

/** Where the vehicle is put back on the road: at the last gate it passed (before the first: on the grid). */
export function backOnRoad(run: Run): OnLoop {
  if (run.lap === 0 && run.gate === 0) return GRID
  return along(CIRCUIT, GATES[(run.gate + GATES.length - 1) % GATES.length])
}

/** The vehicle was put somewhere by hand (back on the road): the step that follows is no knock. */
export function moved(run: Run) {
  run.s = -1
  run.vx = run.vz = 0
  run.cool = COOL
  run.down = 0
}

/** `d` metres along the loop from `a` to `b`, the short way: ahead above 0, back below. */
function ahead(a: number, b: number) {
  const L = CIRCUIT.length
  const d = (((b - a) % L) + L) % L
  return d > L / 2 ? d - L : d
}

/** One physics step of the run, with the vehicle as the step left it: where it is, its speed over the ground, and how
 *  upright it stands (1: on its wheels). What happened. */
export function stepRun(run: Run, at: { x: number; z: number; vx: number; vz: number; up: number }): RunEvent[] {
  const out: RunEvent[] = []
  if (run.phase === 'count') {
    run.steps -= 1
    if (run.steps <= 0) {
      run.phase = 'go'
      run.steps = 0
      run.vx = at.vx
      run.vz = at.vz
      out.push('go')
    } else if (run.steps % STEP_HZ === 0) out.push('count')
    return out
  }
  const here = nearest(CIRCUIT, at.x, at.z)
  run.off = Math.abs(here.off) > ROAD.width / 2 + ROAD.kerb
  if (run.phase !== 'go') return out
  run.steps += 1
  // a knock: the step took its speed
  const dv = Math.hypot(at.vx - run.vx, at.vz - run.vz)
  run.vx = at.vx
  run.vz = at.vz
  if (run.cool > 0) run.cool -= 1
  else if (run.spec.knocks !== null && dv > KNOCK) {
    run.knocks += 1
    run.cool = COOL
    out.push('knock')
    if (run.knocks >= run.spec.knocks) {
      run.phase = 'failed'
      out.push('failed')
      return out
    }
  }
  // on its side too long: back on the road
  run.down = at.up < 0.35 ? run.down + 1 : 0
  if (run.down >= DOWN) {
    run.down = 0
    out.push('back')
  }
  // the gate that comes next, passed going the right way and near the road
  if (run.s >= 0) {
    const went = ahead(run.s, here.s)
    const to = ahead(run.s, GATES[run.gate])
    if (went > 0 && went <= JUMP && to > 0 && to <= went && Math.abs(here.off) <= GATE_HALF) {
      run.gate += 1
      if (run.gate < GATES.length) out.push('gate')
      else {
        run.gate = 0
        run.lap += 1
        if (run.lap >= run.spec.laps) {
          run.phase = 'done'
          out.push('done')
        } else out.push('lap')
      }
    }
  }
  run.s = here.s
  return out
}
