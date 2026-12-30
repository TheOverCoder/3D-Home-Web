import type { Row } from './act'
import { TAU } from './math'
import { IN, type Key, type Pose } from './pose'

// What many acts have in common, once: a thing to the mouth and down again, hands at the edge of a basin, eyes that stay on
// a screen, legs that are not sure of themselves. Each gives a part of an act's row, and `joined` makes one row of several:
//
//   act('x', '…', 'home', 5, { upper: { arms: 'R', back: 0.6 }, holds: […], ...joined(toMouth({ at: [0.2, 0.4] }), { keys: […] }) })
//
// Each is tried on four bodies in pieces.test.ts.

/** One row of several: their keys in the order of time (of two that say one number at one moment, the later has it), what
 *  they play one after the other, all that they meet; of anything else the last one's. */
export function joined(...rows: Row[]): Row {
  const keys = new Map<number, Key>()
  for (const [u, k] of rows.flatMap((r) => r.keys ?? [])) keys.set(u, { ...keys.get(u), ...k })
  const plays = rows.flatMap((r) => r.play ?? [])
  const meets = rows.flatMap((r) => r.meets ?? [])
  return {
    ...Object.assign({}, ...rows),
    base: Object.assign({}, ...rows.map((r) => r.base)),
    ...(keys.size && { keys: [...keys].sort(([a], [b]) => a - b) }),
    ...(plays.length && { play: (p, c) => plays.forEach((f) => f(p, c)) }),
    ...(meets.length && { meets }),
  } as Row
}

/** How a thing goes to a mouth: `thin` between the fingers and straight in (a cigarette, a straw), `cup` by its edge and
 *  tipped, `bite` pushed in a little and torn off. */
type How = 'thin' | 'cup' | 'bite'
/** where it waits, unless the act says */
const WAITS: Record<How, Key> = {
  thin: { R: ['chest', 0.05, -0.6, 0.5], Rthumb: [-0.1, 0.9, 0.3], Rsw: 0.3 },
  cup: { R: ['chest', -0.08, -0.6, 0.58], Rthumb: [0, 1, 0], Ttl: 0, nx: 0.05, bx: 0, Rsw: 0 },
  bite: { R: ['chest', 0, -0.55, 0.5], Rthumb: [-0.2, 0.7, -0.6], nx: 0.02, nz: 0, bx: 0, Rsw: 0 },
}
/** Whatever a hand has, to the lips and down again, by the thing's own mouth point (`lips`, ./pose.ts), so any thing of its
 *  family does. It is there from `at[0]` to `at[1]` of the round, sets off `way` before and is down `way` after. `waits`:
 *  where the hand is before and after. `tips`: a cup, how far (0.95; 1.15: to the last drop). The hand is the right one, as
 *  in all acts: whoever is left-handed does it with the left. */
export function toMouth({ at: [a, b], how = 'thin', way = 0.16, waits = WAITS[how], tips = 0.95 }: { at: readonly [number, number]; how?: How; way?: number; waits?: Key; tips?: number }): Row {
  const on = (k: number) => a + (b - a) * k
  const back = 0.24 * (tips / 0.95)
  const there: Record<How, [number, Key][]> = {
    // (the elbow well out: a long arm does not fold enough to have the wrist under the chin)
    thin: [
      [a, { R: ['lips', 0, 0, 0.003], Rinto: [0.35, 0.1, -0.93], Rsw: 0.7 }],
      [b, { R: ['lips', 0, 0, 0.003], Rinto: [0.35, 0.1, -0.93], Rsw: 0.7 }],
    ],
    // (the edge to the lower lip; the hand tips as the cup does)
    cup: [
      [a, { R: ['lips', 0, -0.004, 0.004], Ttl: 0.25, Rthumb: [0, 1, -0.25], nx: 0.02, Rsw: 0.25 }],
      [on(0.45), { R: ['lips', 0, -0.004, 0], Ttl: 0.8 * tips, Rthumb: [0, 0.73, -0.68], nx: -0.8 * back, bx: -0.04, Rsw: 0.4 }],
      [b, { R: ['lips', 0, -0.004, 0], Ttl: tips, Rthumb: [0, 0.58, -0.81], nx: -back, bx: -0.05, Rsw: 0.45 }],
      [b + way * 0.4, { R: ['lips', 0, -0.012, 0.03], Ttl: 0.1, Rthumb: [0, 1, 0], nx: 0, bx: 0, Rsw: 0.2 }],
    ],
    bite: [
      [a, { R: ['lips', 0, -0.003, -0.006], Rinto: [0, 0.28, -0.96], nx: 0.08, bx: 0.05, Rsw: -0.3 }],
      [b, { R: ['lips', 0, -0.003, -0.006], Rinto: [0, 0.28, -0.96], nx: 0.02 }],
      [b + way * 0.35, { R: ['lips', 0.02, -0.05, 0.05], Rinto: [0, 0.5, -0.85], nx: -0.1, nz: 0.05 }],
    ],
  }
  return {
    base: { Rfi: how === 'bite' ? 0.68 : 1.25 },
    keys: [[a - way, waits], ...there[how], [b + way, waits]],
    meets: [{ u: Number(on(0.5).toFixed(3)), hand: 'R', what: 'mouth' }],
  }
}

const FROM_EDGE = (['L', 'R'] as const).flatMap((h) => (['', '2'] as const).map((n) => [`${h}s${n}`, `${h}y${n}`, `${h}z${n}`] as const))
/** Hands (and a tool) at the piece they stand before, however high it is and whoever stands there: here and in all the act's
 *  own keys a `room` place is told from the middle of its front edge: aside, over it, on into it. By itself both hands are
 *  under the tap. For a table or a stove the act `needs` that in the sink's place. */
export const atBasin = (): Row => ({
  needs: { fam: 'sink', at: 'stand' },
  base: { L: ['room', -0.02, 0.03, 0.09], R: ['room', -0.02, 0.045, 0.1], Lfi: 0.4, Rfi: 0.45, Lwt: 0.2, Rwt: 0.9, nx: 0.25, bx: 0.14, px: 0.04 },
  play: (p, c) => {
    // (to an edge that is low for them the back bends as far as the arms are short of it)
    const low = Math.max(0, c.f.shoulder - c.rim * c.f.k - 0.8 * c.f.arm)
    p.bx += 1.3 * low
    p.px += 0.9 * low
    p.hz -= 0.35 * low
    for (const [s, y, z] of FROM_EDGE)
      if (p[s] === IN.room) {
        p[y] += c.rim
        p[z] += c.front
      }
    if (p.Ttw > 0 && !p.Tts) {
      for (const y of ['Tgy', 'Tay'] as const) p[y] += c.rim
      for (const z of ['Tgz', 'Taz'] as const) p[z] += c.front
    }
  },
})

/** The eyes on a screen from `from` to `to` of the round, whatever the body does, with a small nod at it now and then. The
 *  seat and the screen are the act's own: `rest: 'chair', needs: { fam: 'tv', at: 'stand', far: 2.2 }`. */
export const watching = (from = 0, to = 1): Row => ({
  watches: [from, to],
  play: (p, c) => {
    p.nx += 0.05 * Math.max(0, Math.sin(c.u * TAU)) * Math.sin(c.u * TAU * 5)
  },
})

/** Not sure on their legs: the body wanders over feet that stay where they are, comes too far and is caught, and the arms
 *  go out for it. Over a walk only the trunk wanders. `much`: 1 is a glass too many, 2 a good many. */
export const unsteady = (much = 1): Row => ({
  play: (p: Pose, c) => {
    const at = c.u * TAU
    // (twice in a round to a side, once farther than the other time, and quicker back than out)
    const side = much * (0.7 * Math.sin(at) + 0.45 * Math.sin(2 * at + 0.5))
    const ahead = much * 0.7 * Math.sin(at + 1.9 + 0.5 * Math.sin(at))
    p.hx += 0.055 * side
    p.hz += 0.035 * ahead
    p.hy -= 0.012 * much
    p.pz += 0.05 * side
    p.bz -= 0.1 * side
    p.px += 0.03 * ahead
    p.bx += 0.07 * ahead
    p.nz += 0.09 * Math.sin(at - 0.7) * much
    const out = 0.22 * Math.max(0, Math.abs(side) - 0.35)
    p.Lout += out
    p.Rout += out
  },
})
