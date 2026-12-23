import { ellipsoid, merge, rgb, Shape, tube, type V3 } from '../../lib/sculpt'
import { grounded } from '../../models/kit/goods'
import type { PictureView } from '../types'

// The picture, a letter a stitch: the farm's red barn under the sun, green hills, rows in the field; a border round it.
const PICTURE = [
  'rrrrrrrrrrrrrrrrrrrr',
  'rggrggrggrggrggrggrr',
  'rssssssssssssssssssr',
  'rgssssssssssssyysssr',
  'rgsssssssssssyyyysgr',
  'rsssscsssssssyyyysgr',
  'rsssckcsssssssyysssr',
  'rgsckkkcssssssssssgr',
  'rgckkkkkcsssshhhhsgr',
  'rsckkwkkcssshhhhhhsr',
  'rsckkwkkchhhhhhhhhhr',
  'rgckkkkkchhhhhhjjjgr',
  'rgckkkkkchhhhjjjjjgr',
  'rjckwwwkchhjjjjjjjjr',
  'rjckwwwkcjjjjjjjjjjr',
  'rgckwwwkcjjjjjjjjjgr',
  'rgoooooooooooooooogr',
  'rddddddddddddddddddr',
  'roooooooooooooooooor',
  'rgddddddddddddddddgr',
  'rgoooooooooooooooogr',
  'rrrrrrrrrrrrrrrrrrrr',
  'rggrggrggrggrggrggrr',
  'rrrrrrrrrrrrrrrrrrrr',
]
const YARN: Record<string, V3> = {
  r: rgb(0x27406e), // the border
  g: rgb(0xe8b23c), // and its gold
  s: rgb(0x9fd3e6), // the sky
  y: rgb(0xffcf3a), // the sun
  k: rgb(0xc93a2e), // the barn
  c: rgb(0x5b3a2c), // its roof and corners
  w: rgb(0xfaf0dc), // its loft and door
  h: rgb(0x7fb851), // the hills
  j: rgb(0x55913f), // and the nearer one
  o: rgb(0xe39a34), // the field's ripe rows
  d: rgb(0x3f7336), // and the green between
}
const ROWS = PICTURE.length
const COLS = PICTURE[0].length
const W = 0.24
const H = 0.28
/** Where the cloth's foot is (its fringe hangs under it), and how it falls: a soft fold along its height. */
const FOOT = 0.03
const fall = (y: number) => 0.007 * Math.sin((y / H) * 5)

/** The cloth: a flat patch for each run of one yarn along a row, so every stitch has its edge. */
function cloth(): Shape {
  const s = new Shape()
  PICTURE.forEach((line, row) => {
    const [top, low] = [1 - row / ROWS, 1 - (row + 1) / ROWS].map((v) => v * H)
    for (let from = 0; from < COLS;) {
      let to = from + 1
      while (to < COLS && line[to] === line[from]) to++
      const [x0, x1] = [from, to].map((c) => (c / COLS - 0.5) * W)
      const [a, b, c, d] = ([[x0, low], [x1, low], [x1, top], [x0, top]] as const).map(([x, y]) => s.vertex(x, FOOT + y, fall(y), YARN[line[from]], 0)) // prettier-ignore
      s.tri(a, b, c)
      s.tri(a, c, d)
      from = to
    }
  })
  return s
}

/** A tapestry hung from its rod by a cord, a fringe at its foot. */
export const make = () => {
  const y = FOOT + H
  const z = fall(H)
  const rod = tube([[-0.142, y, z], [0.142, y, z]], 0.0095, { seg: 8, steps: 1, caps: [true, true] }).fill(rgb(0x8a5a34), 0) // prettier-ignore
  const ends = [-1, 1].map((s) => ellipsoid(0.016, 0.016, 0.016, 8, 6).place([s * 0.148, y, z]).fill(rgb(0xd9a43c), 0)) // prettier-ignore
  const cord = tube([[-0.12, y, z], [0, y + 0.06, z], [0.12, y, z]], 0.0035, { seg: 5, steps: 1, caps: [true, true] }).fill(rgb(0xd9a43c), 0) // prettier-ignore
  const fringe = Array.from({ length: 14 }, (_, k) => {
    const x = ((k + 0.5) / 14 - 0.5) * W
    return tube([[x, FOOT + 0.004, fall(0)], [x, 0, 0.002]], [0.0045, 0.0065], { seg: 4, steps: 1, caps: [true, true] }).fill(YARN.g, 0) // prettier-ignore
  })
  return grounded({
    cloth: { shape: cloth(), material: { roughness: 0.95, doubleSided: true, detail: { scale: 260, bump: 0.002, shade: 0.12 } } },
    rod: { shape: merge(rod, ...ends, cord, ...fringe), material: { roughness: 0.6 } },
  })
}

/** Its picture from nearly before it: what is woven is the thing to see. */
export const view: PictureView = { az: -18, el: 8 }
