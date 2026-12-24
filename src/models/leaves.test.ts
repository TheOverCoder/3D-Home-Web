import { beforeAll, describe, expect, it } from 'vitest'
import { buriedShare, ellipsoid, loadSolids, piecesOf } from '../lib/sculpt'
import { around, leaflet } from './kit/crops'
import { GOODS, type GoodsId } from './goods'

// The leaves on what the farm grows stand outside their fruit: a strawberry's crown, a cob's husk, a pumpkin's leaf once
// lay inside the fruit, only slivers of them showing through the skin. Each green piece is measured against the bigger
// closed pieces of its model (src/lib/sculpt/check.ts, buriedShare): its foot may be in the fruit, most of it may not.

/** The parts that are leaves, by name (a stalk among them goes a good way into the fruit, and may). */
const LEAFY = /^(leaf|leaves|calyx|husk|top)$/
const MOST = 0.66

const shares = (id: GoodsId) => {
  const pieces = Object.entries(GOODS[id]()).flatMap(([name, p]) => piecesOf(name, p.shape.geometry()))
  return pieces.filter((p) => LEAFY.test(p.part)).map((p) => ({ p, share: buriedShare(p, pieces) }))
}

describe('the leaves of what the farm grows', () => {
  beforeAll(loadSolids)

  it('a leaf turned down into its fruit is caught, one lying over it is not', () => {
    const fruit = piecesOf('fruit', ellipsoid(0.05, 0.05, 0.05, 20, 14).geometry())
    const leaf = (tilt: number) => piecesOf('leaf', around(leaflet(0.04, 0.02, 0.004, 5), tilt, 0.37, [0, 0.0502, 0]).geometry())
    const share = (tilt: number) => Math.max(...leaf(tilt).map((l) => buriedShare(l, [...fruit, ...leaf(tilt)])))
    expect(share(0.9)).toBeGreaterThan(MOST)
    expect(share(-0.6)).toBeLessThan(0.3)
  })

  it.each(['strawberry', 'tomato', 'corn', 'pumpkin', 'lemon', 'cotton', 'apple', 'orange', 'blueberry', 'raspberry'] as GoodsId[])('%s: none of them inside it', (id) => {
    const all = shares(id)
    expect(all.length).toBeGreaterThan(0)
    expect(all.filter((s) => s.share > MOST).map((s) => `${s.p.part} ${s.p.index}: ${Math.round(s.share * 100)}% inside`)).toEqual([])
  })
})
