import { Vector3 } from 'three'
import { expect, it } from 'vitest'
import { fallsAt, G, rolls, slides, swings } from './formulas'
import { gripOf, PHYS, type MatterId } from './matters'
import { without, type LawId } from './switch'
import { World, type Thing } from './world'

// The world of plain things against what the book gives: each of these can be worked out on paper.

const no = <T>(ids: LawId[], f: () => T) => without(ids, f)
const floor: Thing = { id: 'floor', is: 'stone', kg: 1, size: [4, 0.5, 4], at: [0, -0.5, 0], held: true, earth: true }
const ramp = (deg: number, is: Thing['is'] = 'stone'): Thing => {
  const a = (deg * Math.PI) / 180
  return { id: 'ramp', is, kg: 1, size: [4, 0.1, 1], at: [-Math.sin(a) * 0.1, -Math.cos(a) * 0.1, 0], turn: [0, 0, -a], held: true }
}
/** on a slope: so far from its middle line */
const up = (deg: number, s: number, high: number): [number, number, number] => {
  const a = (deg * Math.PI) / 180
  return [-s * Math.cos(a) + high * Math.sin(a), s * Math.sin(a) + high * Math.cos(a), 0]
}
const go = (w: World, secs: number, each?: (w: World) => void) => {
  for (let k = 0; k < Math.round(secs * 60); k++) w.run(1 / 60, each)
  return w
}

it('a ball bounces as high as its matter gives back', () => {
  no(['air'], () => {
    const w = new World([floor, { id: 'b', is: 'rubber', kg: 0.3, form: 'ball', size: [0.1], at: [0, 1.1, 0] }])
    let [down, top] = [false, 0]
    go(w, 1.3, () => {
      const b = w.of('b')
      if (b.v.y > 0) down = true
      if (down) top = Math.max(top, b.at.y - 0.1)
    })
    expect(top / PHYS.rubber.back ** 2).toBeCloseTo(1, 1)
  })
})
it('down a slope: what slides with no grip gains g·sin, a ball that rolls 5/7 of it, a hoop half', () => {
  no(['air'], () => {
    const far = (o: Partial<Thing>, off: LawId[] = []) =>
      no(['air', ...off], () => {
        const w = new World([ramp(20), { id: 'a', is: 'stone', kg: 1, size: [0.1], at: up(20, 1, 0.1), ...o }])
        const from = w.of('a').at.clone()
        go(w, 0.6)
        return w.of('a').at.distanceTo(from) / (0.5 * G * Math.sin(Math.PI / 9) * 0.36)
      })
    expect(far({ form: 'ball' }, ['grip'])).toBeCloseTo(1, 1)
    expect(far({ form: 'ball' }) / rolls(2 / 5)).toBeCloseTo(1, 1)
    expect(far({ form: 'drum', size: [0.1, 0.1], hollow: true, turn: [Math.PI / 2, 0, 0] }) / rolls(1)).toBeCloseTo(1, 1)
  })
})
it('a box holds on a slope until its steepness is what it holds by lying still', () => {
  const slid = (deg: number) => {
    const w = new World([ramp(deg, 'wood'), { id: 'a', is: 'wood', kg: 2, size: [0.15, 0.05, 0.15], at: up(deg, 0, 0.05), turn: [0, 0, (-deg * Math.PI) / 180] }])
    const from = w.of('a').at.clone()
    return go(w, 1).of('a').at.distanceTo(from)
  }
  const stands = (Math.atan(PHYS.wood.stick) * 180) / Math.PI
  expect(slid(stands - 2)).toBeLessThan(0.005)
  expect(slid(stands + 3)).toBeGreaterThan(0.1)
})
it('a weight on a rope takes as long as the book says', () => {
  const long = 0.8
  const a = 0.12
  const w = new World([{ id: 'b', is: 'iron', kg: 5, form: 'ball', size: [0.03], at: [Math.sin(a) * long, -Math.cos(a) * long, 0] }], [{ id: 'b', on: [0, 0, 0], from: [0, 0, 0], long }])
  const over: number[] = []
  let was = 1
  go(w, 6, () => {
    const x = w.of('b').at.x
    if (was > 0 && x <= 0) over.push(w.time)
    was = x
  })
  expect((over[over.length - 1] - over[0]) / (over.length - 1) / swings(long)).toBeCloseTo(1, 1)
})
it('two that hit keep what moved them together, and never gain', () => {
  no(['gravity', 'air', 'grip'], () => {
    for (const [a, b, off] of [
      [20, 1, 0],
      [1, 20, 0.05],
      [3, 3, 0.1],
    ]) {
      const w = new World([
        { id: 'a', is: 'wood', kg: a, size: [0.1, 0.1, 0.1], at: [-0.5, 0, 0], v: [2, 0, 0] },
        { id: 'b', is: 'wood', kg: b, size: [0.1, 0.1, 0.1], at: [0, off, 0] },
      ])
      const e = w.energy() - G * b * off
      go(w, 1)
      const [p, q] = [w.of('a'), w.of('b')]
      expect((a * p.v.x + b * q.v.x) / (2 * a)).toBeCloseTo(1, 2)
      expect(q.v.x - p.v.x).toBeGreaterThan(0)
      expect((w.energy() - G * (a * p.at.y + b * q.at.y)) / e).toBeLessThan(1.001)
      // (not straight on, and both turn)
      if (off) expect(Math.abs(q.w.z)).toBeGreaterThan(0.5)
      else expect((q.v.x - p.v.x) / 2).toBeCloseTo(PHYS.wood.back, 1)
    }
  })
})
it('boxes stand one on the other and stay', () => {
  const w = new World([floor, ...[0, 1, 2, 3, 4].map((k): Thing => ({ id: `${k}`, is: 'wood', kg: 1, size: [0.1, 0.1, 0.1], at: [0, 0.1 + 0.2 * k, 0] }))])
  go(w, 4)
  for (let k = 0; k < 5; k++) expect(w.of(`${k}`).at.distanceTo(new Vector3(0, 0.1 + 0.2 * k, 0))).toBeLessThan(0.01)
})
it('a drum stands, and lies, and a rod falls over', () => {
  const w = new World([
    floor,
    { id: 'stands', is: 'plate', kg: 1, form: 'drum', size: [0.08, 0.1], at: [-1, 0.1, 0] },
    { id: 'lies', is: 'wood', kg: 1, form: 'drum', size: [0.1, 0.2], at: [0, 0.1, 0], turn: [Math.PI / 2, 0, 0] },
    { id: 'rod', is: 'wood', kg: 1, form: 'rod', size: [0.03, 0.4], at: [1, 0.44, 0], turn: [0, 0, 0.05] },
  ])
  go(w, 3)
  expect(w.of('stands').at.y).toBeCloseTo(0.1, 2)
  expect(w.of('lies').at.y).toBeCloseTo(0.1, 2)
  expect(w.of('rod').at.y).toBeCloseTo(0.03, 1)
})
it('wood floats with as much of it under as its weight against water', () => {
  const size = [0.2, 0.1, 0.2] as const
  const w = new World([{ id: 'log', is: 'wood', kg: 0.6 * 8 * size[0] * size[1] * size[2] * 1000, size, at: [0, 0.3, 0], turn: [0, 0, 0.3] }])
  w.water = { high: 0, from: -3, to: 3 }
  go(w, 8)
  expect(w.of('log').at.y).toBeCloseTo(0.1 - 0.2 * 0.6, 2)
})
it('a feather falls as fast as the air lets it', () => {
  const w = new World([{ id: 'f', is: 'paper', kg: 0.0005, face: 0.003, size: [0.06, 0.005, 0.01], at: [0, 2, 0] }])
  go(w, 2)
  expect(-w.of('f').v.y).toBeCloseTo(fallsAt(0.0005, 0.003), 1)
})
it('grip is of two matters: rubber goes on ice as far as ice lets it, and iron on iron stops where the book says', () => {
  const far = (is: MatterId, floor: MatterId) => {
    const w = new World([
      { id: 'floor', is: floor, kg: 1, size: [20, 0.1, 1], at: [0, -0.1, 0], held: true, earth: true },
      { id: 'it', is, kg: 2, size: [0.1, 0.04, 0.1], at: [0, 0.04, 0], v: [1.5, 0, 0] },
    ])
    for (let t = 0; t < 8; t += 1 / 60) w.run(1 / 60)
    return w.of('it').at.x
  }
  for (const [a, b, mu] of [['iron', 'iron', 0.3], ['rubber', 'stone', 0.7], ['iron', 'ice', 0.02], ['rubber', 'ice', 0.03]] as const) expect(far(a, b) / slides(1.5, mu)).toBeCloseTo(1, 1) // prettier-ignore
  expect(gripOf('iron', 'iron')).toEqual([0.3, 0.6])
  expect(gripOf('stone', 'rubber')).toEqual(gripOf('rubber', 'stone'))
})
