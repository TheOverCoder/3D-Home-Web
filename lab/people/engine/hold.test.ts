import { expect, test } from 'vitest'
import { TOOL_NAMES, toolOf } from '../../engines/tools/engine'
import { toolSize } from '../../engines/tools/kit'
import { ARM_OUT } from '../bones'
import { grasp, HAND, pinched } from './hold'
import { shapeOf } from './people'
import { amounts, baseBody, bend, fieldsAt, FIELDS, type Shape } from './shape'

// A fist closes round what it holds, however thick that is and whoever holds it: measured on the sculpted hand itself, its
// fingers turned about their one joint as they are drawn.

const WHO = {
  'a tall man': { height: 1.92, age: 35, frame: 0.95, weight: 0.1, muscle: 0.6 },
  'a small woman': { height: 1.5, age: 30, frame: 0.05, weight: -0.3, muscle: 0 },
  'a child': { height: 1.15, age: 7, frame: 0.4, weight: 0, muscle: 0 },
}
/** The skin of the left hand as it is sculpted: places down the hand (a), out of the palm (q) and to the thumb (f) from the
 *  wrist, and how much of each goes with the fingers. */
const SKIN = (() => {
  const { W, handIn, armT } = baseBody
  const [out, palm] = [[Math.sin(ARM_OUT), -Math.cos(ARM_OUT)], [-Math.cos(ARM_OUT), -Math.sin(ARM_OUT)]] // prettier-ignore
  const [at, w]: [number[], number[]] = [[], []]
  const h = 0.0015
  for (let a = 0.01; a < 0.15; a += h)
    for (let q = -0.03; q < 0.045; q += h)
      for (let f = -0.04; f < 0.062; f += h) {
        const [x, y, z] = [W[0] + out[0] * a + palm[0] * q, W[1] + out[1] * a + palm[1] * q, W[2] + f]
        if (Math.abs(handIn(x, y, z)) > h * 0.6) continue
        const t = Math.min(1, Math.max(0, (armT(x, y, z) - 1.12) / 0.07))
        at.push(x, y, z)
        w.push(t * t * (3 - 2 * t))
      }
  return { at, w, out, palm, W }
})()
/** That hand on a body, its fingers closed by `curl`: [a, q, f, how much of it is finger] in that body's own metres. */
function hand(s: Shape, curl: number) {
  const n = SKIN.w.length
  const f = new Float32Array(n * FIELDS.length * 3)
  for (let k = 0; k < n; k++) fieldsAt(SKIN.at[k * 3], SKIN.at[k * 3 + 1], SKIN.at[k * 3 + 2], {}, f, k * FIELDS.length * 3)
  const now = new Float32Array(n * 3)
  bend(SKIN.at, f, amounts(s), now)
  const wrist = new Float32Array(3)
  const wf = new Float32Array(FIELDS.length * 3)
  fieldsAt(SKIN.W[0], SKIN.W[1], SKIN.W[2], {}, wf, 0)
  bend(SKIN.W, wf, amounts(s), wrist)
  const J = 0.08 * s.hands
  const [c, sn] = [Math.cos(curl), Math.sin(curl)]
  const pts: [number, number, number, number][] = []
  for (let k = 0; k < n; k++) {
    const d = [now[k * 3] - wrist[0], now[k * 3 + 1] - wrist[1], now[k * 3 + 2] - wrist[2]]
    const [a, q] = [d[0] * SKIN.out[0] + d[1] * SKIN.out[1], d[0] * SKIN.palm[0] + d[1] * SKIN.palm[1]]
    const [ra, rq] = [J + (a - J) * c - q * sn, (a - J) * sn + q * c]
    pts.push([a + (ra - a) * SKIN.w[k], q + (rq - q) * SKIN.w[k], d[2], SKIN.w[k]])
  }
  return { pts, s }
}
const THICK = TOOL_NAMES.map((what) => [what, toolOf(what, 3).thick ?? 0] as const).filter(([, t]) => t > 0)

test.each(Object.keys(WHO) as (keyof typeof WHO)[])('fingers lie on what a fist holds, neither in it nor off it: %s', (who) => {
  const out: string[] = []
  for (const [what, t] of THICK) {
    const tall = shapeOf(WHO[who]).tall
    // (a child has a child's tool: hold.ts `forHand`)
    const thick = t * toolSize(tall)
    const g = grasp(thick / tall, shapeOf(WHO[who]).hands)
    const s = shapeOf(WHO[who])
    const { pts } = hand(s, g.curl)
    const r = thick / tall / 2
    let [fingers, palm] = [1, 1]
    for (const [a, q, f, w] of pts) {
      // (the four fingers, not the thumb beside them)
      if (f > 0.039 * s.hands) continue
      const d = Math.hypot(a - g.along, q - g.out) - r
      if (w > 0.99) fingers = Math.min(fingers, d)
      else if (w < 0.02) palm = Math.min(palm, d)
    }
    const mm = (v: number) => Math.round(v * tall * 10000) / 10
    if (Math.abs(fingers * tall) > 0.003 || Math.abs(palm * tall) > 0.003) out.push(`${what} ${t * 1000} mm: fingers ${mm(fingers)} mm, palm ${mm(palm)} mm off it (curl ${g.curl.toFixed(2)})`)
  }
  expect(out).toEqual([])
})
test.each(Object.keys(WHO) as (keyof typeof WHO)[])('a pinched thing is between the first two fingers, near their ends: %s', (who) => {
  const s = shapeOf(WHO[who])
  const g = pinched(s.hands)
  const [c, sn] = [Math.cos(g.through!), Math.sin(g.through!)]
  // (as thick as a pencil; the two lie against each other, so each gives way to half of it)
  const r = 0.004 * toolSize(s.tall)
  const deep = [1, 1]
  let end = 0
  for (const [a, q, f, w] of hand(s, g.curl).pts) {
    if (f > 0.039 * s.hands || w < 0.99) continue
    // (aside of its line, along the fingers; on along it, out of the palm)
    const [x, z] = [f - g.side, (a - g.along) * c + (q - g.out) * sn]
    const k = x > 0 ? 0 : 1
    deep[k] = Math.min(deep[k], Math.hypot(x, z) * s.tall - r)
    if (k === 0) end = Math.max(end, z * s.tall)
  }
  // both fingers touch it, neither is through it, and the first one goes on beyond it no more than its last joint
  for (const d of deep) {
    expect(d * 1000).toBeLessThan(1)
    expect(d * 1000).toBeGreaterThan(-r * 1000 - 0.1)
  }
  console.log(
    who,
    deep.map((d) => (d * 1000).toFixed(1)),
    (end * 1000).toFixed(0),
  )
  expect(end * 1000).toBeGreaterThan(5)
  expect(end * 1000).toBeLessThan(35)
})
test('a thin thing is in a tight fist and a thick one in an open curl; a hand opens no wider than it can', () => {
  expect(grasp(0.009).curl).toBeGreaterThan(grasp(0.03).curl + 0.25)
  expect(grasp(0.03).curl).toBeGreaterThan(grasp(0.038).curl)
  expect(grasp(0.2).curl).toBe(grasp(0.27 * HAND.long).curl)
  expect(grasp(0.2).out).toBe(grasp(0.27 * HAND.long).out)
  // (the same hold in a child's hand as in a grown one, for a thing as much smaller)
  expect(grasp(0.021, 0.7).curl).toBeCloseTo(grasp(0.03, 1).curl, 6)
})
