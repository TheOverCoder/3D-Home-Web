import { describe, expect, it } from 'vitest'
import type { BufferGeometry } from 'three'
import { CIRCUIT, ROAD } from './circuit'
import { GANTRY, gantryGeometry, roadGeometry } from './shapes'

// The track's shapes (./shapes.ts) face the way they are looked at: every triangle of the road up, the gantry's boxes
// outwards. A face wound the other way is not drawn from that side, and the road was once invisible for it.

/** Each triangle's corners. */
function* triangles(g: BufferGeometry) {
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i += 3) yield [0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)])
}

describe("the track's shapes", () => {
  it('every triangle of the road faces up, and the road is as wide as the circuit says, all the way round', () => {
    let area = 0
    let n = 0
    for (const [a, b, c] of triangles(roadGeometry())) {
      // (the normal's y: twice the triangle's area on the ground, above 0 when it is wound to face up)
      const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])
      expect(up).toBeGreaterThan(0)
      area += up / 2
      n++
    }
    expect(n).toBeGreaterThan(CIRCUIT.xs.length * 6)
    // the asphalt alone is the loop's length times its width; the kerbs, the dashes and the line lie over and beside it
    expect(area).toBeGreaterThan(CIRCUIT.length * ROAD.width)
    expect(area).toBeLessThan(CIRCUIT.length * ROAD.width * 1.35)
  })

  it("the gantry's boxes face outwards: it clears the road and its posts stand past the kerb", () => {
    let volume = 0
    let top = 0
    for (const [a, b, c] of triangles(gantryGeometry())) {
      volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6
      top = Math.max(top, a[1], b[1], c[1])
    }
    const { post, out, clear, beam, deep } = GANTRY
    const posts = 2 * (2 * post) ** 2 * (clear + beam)
    const bar = 2 * out * beam * 2 * deep
    // (the chequers are two thin skins over the beam's faces, open at their edges: a little more than the boxes)
    expect(volume).toBeGreaterThan(posts + bar)
    expect(volume).toBeLessThan((posts + bar) * 1.2)
    expect(top).toBeCloseTo(clear + beam)
    expect(clear).toBeGreaterThan(4)
    expect(out - post).toBeGreaterThan(ROAD.width / 2 + ROAD.kerb * 0.5)
  })
})
