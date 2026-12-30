import { dice } from '../base/dice'
import type { Act } from '../motion/act'
import { may } from '../motion/needs'
import { BODIES, clips, WHO } from '../motion/watch.check'
import { PACKS, type PackName } from './index.acts'
import { ages, alikes, LIMIT, likest, looked, oversOf, whole } from './look.check'
import type { PackRows, Shot, Shots } from './pack'

// A pack told in numbers and laid out for its picture: ../shoot/pack.mjs runs it in Node.

/** The numbers of each act, the worst over its bodies and what it is done over, and every fault pack.test.ts would find. */
export function numbers(name: PackName, rows: PackRows, shots: Shots, library: string): { lines: string[]; faults: string[] } {
  clips(library)
  const { acts } = PACKS[name]
  const faults = [...whole(PACKS[name], rows, shots), ...ages(acts, rows), ...alikes(acts)]
  const lines = acts.map((a) => {
    const worst: Record<string, number> = {}
    for (const who of WHO.filter((w) => may(a, BODIES[w].age)))
      for (const over of oversOf(a)) {
        const l = looked(a, who, over)
        faults.push(...l.faults)
        for (const [k, v] of Object.entries(l.worst)) worst[k] = Math.max(worst[k] ?? 0, v)
      }
    const { moves, others } = likest(a)
    // (radians as they are, all else in centimetres)
    const say = ([k, v]: [string, number]) => `${k} ${['jump', 'into', 'gaze'].includes(k) ? v.toFixed(2) : `${(v * 100).toFixed(1)}cm`}`
    return `${a.id}: moves ${moves.toFixed(2)}, likest ${others[0].id} ${others[0].far.toFixed(2)} | ${Object.entries(worst).map(say).join(', ')}`
  })
  return { lines: [`(the most there may be: ${JSON.stringify(LIMIT)})`, ...lines], faults }
}

const [CELL, HIGH, PHONE] = [200, 250, 90]
const NONE: readonly Shot[] = [{ u: 0.1 }, { u: 0.4 }, { u: 0.7 }]
/** The job of one picture (../motion/shoot.ts): a line an act, its moments near and then the same as on a phone, 90 pixels
 *  high, with whoever comes next in a row of people. `blind`: numbers in the names' place, in another order. */
export function sheet(name: PackName, shots: Shots, blind = false) {
  const acts: Act[] = [...PACKS[name].acts]
  // (the same order each time, and not the pack's own)
  if (blind) acts.sort((a, b) => dice(1).of(a.id)() - dice(1).of(b.id)())
  const of = (a: Act) => (shots[a.id] ?? NONE).slice(0, 4)
  const most = Math.max(1, ...acts.map((a) => of(a).length))
  const cells = (a: Act, k: number, small: boolean) =>
    Array.from({ length: most }, (_, i) => {
      const q = of(a)[i]
      if (!q) return null
      const note = blind ? (i || small ? '' : `${k + 1}`) : small ? '' : `${a.id} ${q.u}`
      const who = q.who ?? CAST[k % CAST.length]
      return small ? { who, act: a.id, same: true, real: true, u: q.u, view: q.view, speed: q.speed, zoom: PHONE / (0.75 * HIGH), note } : { who, act: a.id, same: true, real: true, ...q, note }
    })
  return {
    job: { W: CELL * most * 2, H: HIGH * acts.length, n: most * 2, cells: true, rows: acts.flatMap((a, k) => [...cells(a, k, false), ...cells(a, k, true)]) },
    /** which number is which, for whoever asked a judge */ key: acts.map((a, k) => `${k + 1} ${a.id} (${a.label})`),
  }
}
/** grown people of ../../people/engine/people.ts, WISHES */
const CAST = ['farmer', 'teacher', 'rancher']
