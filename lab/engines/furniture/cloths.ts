import { Matrix4, type BufferGeometry } from 'three'
import type { ClothKind, EdgeName } from '../cloth/patterns'
import { cover, rug, together } from '../cloth/thing'
import { dice } from '../base/dice'
import type { Item } from './layout'
import type { furnish } from './room'

// Woven rugs for a room one stands in: the people's own cloths (kilims, stars, damask), laid on the rugs the room has.
// Near, one sees the weave and the border; in a small picture it is all under a pixel. So it is no part of the room, but
// one mesh more for the room that is near (`clothMesh` of cloth/thing.ts draws it): one draw and one program, some
// hundred triangles, a millisecond or two to make.

const WOVEN: Record<string, [ClothKind, EdgeName, number][]> = {
  rustic: [['kilim', 'ribbon', 3], ['serape', 'ribbon', 3], ['folk', 'ribbon', 3]],
  scandi: [['nordic', 'ribbon', 3], ['lice', 'ribbon', 4], ['windowpane', 'ribbon', 4]],
  sixties: [['missoni', 'ribbon', 3], ['chevron', 'ribbon', 5], ['rings', 'ribbon', 5]],
  classic: [['damask', 'ribbonFlowers', 5], ['trellis', 'ribbonFlowers', 5]],
  industrial: [['kilim', 'ribbon', 4], ['herringbone', 'ribbon', 8]],
  mediterranean: [['kilim', 'ribbon', 3], ['serape', 'ribbon', 3], ['scales', 'ribbon', 4]],
  japanese: [['scales', 'ribbon', 4], ['windowpane', 'ribbon', 4], ['herringbone', 'ribbon', 7]],
  cottage: [['nordic', 'ribbon', 3], ['gingham', 'ribbonFlowers', 5], ['folk', 'ribbon', 3]],
  modern: [['chevron', 'ribbon', 6], ['triangles', 'ribbon', 6], ['windowpane', 'ribbon', 5]],
  royal: [['damask', 'ribbonFlowers', 5], ['meander', 'ribbonFlowers', 4], ['trellis', 'ribbonFlowers', 5]],
  play: [['bandsWide', 'ribbon', 4], ['stars', 'ribbon', 5], ['dots', 'ribbon', 6]],
  bamboo: [['kilim', 'ribbon', 3], ['scales', 'ribbon', 5]],
  deco: [['meander', 'ribbon', 4], ['harlequin', 'ribbon', 6], ['trellis', 'ribbon', 5]],
} // prettier-ignore

/** A rug with four corners: a round one stays as it is. */
function square(i: Item): boolean {
  const b = i.bench
  if (!b) return false
  const { min, max } = b.box()
  return Object.values(b.s).some((s) => {
    for (let k = 0; k < s.p.length; k += 3) if (s.p[k] > max[0] * 0.92 && s.p[k + 2] > max[2] * 0.92) return min[0] < 0
    return false
  })
}
/** The woven rugs of a furnished room, in its own place; none if all it has are round. */
export function clothsOf(r: ReturnType<typeof furnish>, seed: number): BufferGeometry | null {
  const d = dice(seed).of('woven')
  const p = r.D.plan
  const list = r.L.items
    .filter((i) => i.kind === 'rug' && square(i))
    .map((i, k) => {
      const [kind, stitch, grow] = d.of(k).pick(WOVEN[r.D.look.id])
      const { min, max } = i.bench!.box()
      const g = cover(
        rug(max[0] - min[0] + 0.01, max[2] - min[2] + 0.01, 0.017),
        { kind, colors: [k % 2 ? p.second : p.cloth, '#efe3c8'], cloth: { third: p.accent, stitch, thread: '#efe3c8' } },
        { grow },
      )
      return { g, at: new Matrix4().makeRotationY(i.turn).setPosition(i.x, i.y, i.z) }
    })
  return list.length ? together(list) : null
}
