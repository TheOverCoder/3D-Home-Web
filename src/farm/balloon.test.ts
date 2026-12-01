import { describe, expect, it } from 'vitest'
import { balloonParts, wrapWords } from './balloon'

// The world's balloons (./balloon.ts): a slab and a tail drawn as one crowd, coloured by which way each face looks (the
// paper in front, darker round the sides and behind, so it reads as a thing with depth under any light); and a face's
// words cut into lines that fit.

/** A ruler of 10 pixels a letter. */
const ruler = { measureText: (s: string) => ({ width: s.length * 10 }) as TextMetrics }

describe('a balloon', () => {
  it('cuts words into lines that fit, at most two, the last cut short with an ellipsis', () => {
    expect(wrapWords(ruler, 'Hello!', 100)).toEqual(['Hello!'])
    expect(wrapWords(ruler, 'Hi! Anything fresh today?', 120)).toEqual(['Hi! Anything', 'fresh today?'])
    const long = wrapWords(ruler, 'Your beds will love this rain, and so will the meadow and the woods', 120)
    expect(long).toHaveLength(2)
    expect(long[1].endsWith('…')).toBe(true)
    for (const l of long) expect(l.length * 10).toBeLessThanOrEqual(120)
  })

  it('is a slab and a tail, indexed, its front the paper and its back and sides darker', () => {
    const parts = balloonParts(4, 'test-balloons')
    for (const key of ['slab', 'tail'] as const) {
      const g = parts.meshes[key].geometry
      expect(g.index, key).not.toBeNull()
      const n = g.attributes.normal
      const c = g.attributes.color
      let front = 0
      let back = 0
      for (let k = 0; k < n.count; k++) {
        const lum = c.getX(k) + c.getY(k) + c.getZ(k)
        if (n.getZ(k) > 0.5) front = Math.max(front, lum)
        if (n.getZ(k) < -0.5) back = Math.max(back, lum)
      }
      expect(front, key).toBeGreaterThan(back)
    }
    parts.dispose()
  })
})
