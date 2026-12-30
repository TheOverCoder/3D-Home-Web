import { beforeAll, expect, it } from 'vitest'
import { middle } from '../../people/engine/kit'
import { PARTS } from '../../people/engine/parts'
import { ready, slope, type Sdf, type V3 } from '../../people/sdf'
import { fitOf, isShort } from './ease'

// The table of ease.ts against the garments: how far the outer side of the cloth is from the skin, at places all over the
// middle body.

beforeAll(() => ready)
type Spot = { p: V3; n: V3 }
/** Places on the skin round an axis, at some heights and to some sides (radians, 0 the front). */
function round(bare: Sdf, axis: (y: number) => V3, heights: number[], sides: number[]): Spot[][] {
  const at = (y: number, t: number): Spot[] => {
    const a = axis(y)
    for (let r = 0.01; r < 0.3; r += 0.002) {
      const p: V3 = [a[0] + Math.sin(t) * r, a[1], a[2] + Math.cos(t) * r]
      if (bare(...p) > 0) return [{ p, n: slope(bare, ...p, 0.004) }]
    }
    return []
  }
  return heights.map((y) => sides.flatMap((t) => at(y, t)))
}
/** Millimetres from the skin to the outer side of the cloth there (nothing: no cloth). */
function off(cloth: Sdf[], { p, n }: Spot): number | null {
  for (let d = 0.16; d >= 0; d -= 0.002) if (cloth.some((f) => f(p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d) <= 0)) return d * 1000
  return null
}
/** The middle of what is covered; nothing when most is bare. */
function mean(cloth: Sdf[], l: Spot[]): number | null {
  const v = l.map((q) => off(cloth, q)).filter((q) => q !== null)
  return v.length > l.length / 2 ? v.reduce((a, b) => a + b, 0) / v.length : null
}
const word = (v: number | null, [tight, loose]: readonly [number, number]) => (v === null ? 1 : v <= tight ? 0 : v >= loose ? 2 : 1)
/** A trunk, a trouser leg, a skirt at the thighs: tight up to so much, loose from so much. */
const RULE = { trunk: [12.5, 26], leg: [8, 24], skirt: [42, 75] } as const

it('says of every top and all that is worn on the legs how it lies, as measured', () => {
  const s = middle()
  const { bare, armLine } = s.body
  const [front, side] = [
    [0, 0.3, 0.6, Math.PI - 0.6, Math.PI - 0.3, Math.PI],
    [0, 0.5, 1, 1.6, 2.1, 2.6, Math.PI],
  ]
  const trunk = round(bare, (y) => [0, y, 0], [1.25, 1.16, 1.06, 0.98, 1.085], front)
  const legs = round(bare, (y) => [0.094, y, 0], [0.8, 0.7, 0.6, 0.4, 0.3, 0.2], side)
  const arm = [0.7, 0.75].flatMap((t) => round(bare, () => armLine(t), [0], [0, 1.6, Math.PI]).flat())
  const [said, is]: [string, string][][] = [[], []]
  for (const c of PARTS) {
    const top = c.slot === 'top'
    if ((!top && c.slot !== 'bottom') || c.tags?.includes('shirtless')) continue
    const { pieces } = c.make(s)
    const cloth = pieces.map((p) => p.f)
    const whole = !!c.instead?.includes('bottom')
    const skirt = !pieces.some((p) => p.name === 'trousers')
    // (a top that hangs out lies over the trousers from their waistband down, not on the body)
    const on = [
      ...(top ? [word(mean(cloth, (c.tuck || whole ? trunk.slice(0, 4) : [trunk[0], trunk[1], trunk[4]]).flat()), RULE.trunk)] : []),
      ...(!top || whole ? [skirt ? word(mean(cloth, [...legs[0], ...legs[1]]), RULE.skirt) : word(mean(cloth, legs.flat()), RULE.leg)] : []),
    ]
    const short = (top && mean(cloth, arm) === null) || ((!top || whole) && mean(cloth, legs[4]) === null)
    is.push([c.id, `${['tight', 'plain', 'loose'][Math.max(...on)]}${short ? ' short' : ''}`])
    said.push([c.id, `${fitOf(c)}${isShort(c) ? ' short' : ''}`])
  }
  const all = (w: string) => is.flatMap(([id, q]) => (q.split(' ').includes(w) ? [id] : [])).join(' ')
  // (what the table should say)
  expect(said, `tight: ${all('tight')}\nloose: ${all('loose')}\nshort: ${all('short')}`).toEqual(is)
})
