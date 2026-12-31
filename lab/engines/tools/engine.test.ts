import { Box3, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { surprise } from '../base/engine'
import { trial, wrong } from '../base/trial'
import { build } from '../base/thing'
import tools, { TOOL_NAMES } from './engine'
import { HEFT } from './heft'

const box = (t: ReturnType<typeof tools.make>) => new Box3().setFromObject(build(t).root)

it('makes a whole tool under its ceiling out of any mix', () => {
  expect(trial(tools, 40)).toEqual([])
})

it('makes every tool in both its looks, with a place to hold it', () => {
  const out: string[] = []
  for (const [i, what] of TOOL_NAMES.entries())
    for (const look of ['a', 'b']) {
      const name = `${what} ${look}`
      const t = tools.make({ ...surprise(tools, i + 1).values, what, look }, i + 1)
      out.push(...wrong(name, t, 3000))
      const { min, max } = box(t)
      for (const g of [t.grip, t.second]) {
        if (!g) continue
        const [a, o] = [new Vector3(...g.along), new Vector3(...g.out)]
        if (Math.abs(a.length() - 1) > 0.05 || Math.abs(o.length() - 1) > 0.05 || Math.abs(a.dot(o)) > 0.3) out.push(`${name}: held at no angle a hand has`)
        // (inside the thing or right by it)
        for (let k = 0; k < 3; k++) if (g.at[k] < min.getComponent(k) - 0.06 || g.at[k] > max.getComponent(k) + 0.06) out.push(`${name}: held where it is not`)
      }
    }
  expect(out).toEqual([])
  expect(TOOL_NAMES.length).toBeGreaterThanOrEqual(45)
  // (each has its weight, and no weight is of a thing that is no more)
  expect(Object.keys(HEFT).toSorted()).toEqual(TOOL_NAMES.toSorted())
})

it('a stone is as big as its weight says: a lump of 2.5 kilos to a litre', () => {
  for (const what of ['stone', 'pebble']) {
    const size = box(tools.make({ ...surprise(tools, 3).values, what, big: 1 }, 3)).getSize(new Vector3())
    const kilos = (Math.PI / 6) * size.x * size.y * size.z * 2500
    expect(kilos / HEFT[what][0], what).toBeGreaterThan(0.5)
    expect(kilos / HEFT[what][0], what).toBeLessThan(2.5)
  }
})
