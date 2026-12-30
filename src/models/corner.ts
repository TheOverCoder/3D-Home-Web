import { BufferAttribute } from 'three'
import {
  CORNER,
  CORNER_BENCHES,
  CORNER_EACH,
  CORNER_FENCE,
  CORNER_FLOWERS,
  CORNER_LANTERN,
  CORNER_PLANTERS,
  CORNER_STEPS,
  CORNER_WEEDS,
  CORNER_WHOLE,
  type CornerSpot,
  type CornerStep,
} from '../data/corner'
import { blade, ellipsoid, lathe, merge, Parts, random, rgb, Shape, smoothstep, tube, type PartDef, type SculptMaterialOptions, type V3 } from '../lib/sculpt'
import { MATTERS, type Matter } from '../lib/sculpt/matter'
import { decorModel } from './decor'
import { GLASS_MAT, IRON, SOIL } from './kit/decor'
import { mix, putStructure } from './structures'
import { wildflower } from './stroll'

// The old corner of the park (src/data/corner.ts) as it looks after so many presses, whole, in the world's own metres:
// every bench, board, stone, weed and flower of it in two or three meshes. What stands there for good is the shop's own
// bench, fence, planter and lantern, so the finished corner is of one family with the park. Its age is the worn material's (src/lib/sculpt/matter.ts: grey wood, moss,
// peeling paint, rust): years and neglect a piece, which each step takes back, so all its states are one program.
//
//   built  the benches, the fence, the planters, the lantern, the flagstones, the petals: all that is solid
//   green  the weeds while they are there, then the planters' and the flowers' leaves
//   glass  the lantern's, once it is lit (the last press)

const BUILT: SculptMaterialOptions = { roughness: 0.8, worn: true }
const GREEN: SculptMaterialOptions = { roughness: 0.9, doubleSided: true, leaf: true, foliage: true }

const OLD_BOARD = rgb(0x8a7458)
const TEAL = rgb(0x3f8f93)
const CREAM = rgb(0xf1e6cf)
const WHITE = rgb(0xf4f1e8)
const OLD_WHITE = rgb(0xb3a78f)
const FLAG: V3[] = [rgb(0xa8a295), rgb(0x9a9488), rgb(0xb3a892), rgb(0x8f8d86)]
const PETALS: V3[] = [rgb(0xe8609e), rgb(0xffffff), rgb(0x8f6ad0)]
const WEED = rgb(0x64822f)
const WEED_DRY = rgb(0xb09a55)
const DEAD_LEAF: V3[] = [rgb(0x8a5a2c), rgb(0xa8763a), rgb(0x6e4a2a)]

/** One mesh being put together: shapes, and what each is made of and how old it is, a byte each a vertex. */
class Pile {
  shape = new Shape()
  private worn: number[] = []
  private pieces = 0
  add(s: Shape, is: Matter = 'none', years = 0, neglect = 0) {
    const byte = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255)
    const own = (this.pieces++ * 97) % 256
    for (let k = 0; k < s.count; k++) this.worn.push(byte(years), byte(neglect), MATTERS.indexOf(is), own)
    this.shape.add(s)
  }
  geometry(worn: boolean) {
    const g = this.shape.geometry()
    if (worn) g.setAttribute('worn', new BufferAttribute(new Uint8Array(this.worn), 4, true))
    return g
  }
}

/** A tuft of weeds: long blades, some of them dry, and a stalk or two gone to seed. */
function weed(seed: number, size: number): Shape {
  const r = random(seed)
  const parts: Shape[] = []
  for (let k = 0; k < 11; k++) {
    const len = (0.28 + r() * 0.3) * size
    const dry = r() < 0.25 ? 0.7 : r() * 0.2
    parts.push(
      blade({ length: len, width: 0.05 + r() * 0.05, bend: -0.5 - r() * 0.7, fold: 0.4, segL: 2, segW: 1, outline: (u) => 1 - u * 0.92 })
        .paint((_x, _y, z) => mix(mix(WEED, [0, 0, 0], 0.35 * (1 - z / len)), WEED_DRY, dry * smoothstep(0, len, z)), 0)
        .place([0, 0, 0.02], [-1.3 + r() * 0.5, 0, 0])
        .place([0, 0, 0], [0, (k / 11) * Math.PI * 2 + r(), 0]),
    )
  }
  for (let k = 0; k < 2; k++) {
    const h = (0.5 + r() * 0.2) * size
    const [x, z] = [(r() - 0.5) * 0.2, (r() - 0.5) * 0.2]
    parts.push(tube([[x * 0.3, 0, z * 0.3], [x, h, z]], 0.005, { seg: 3, steps: 1 }).fill(WEED_DRY, 0)) // prettier-ignore
    parts.push(tube([[x, h - 0.01, z], [x * 1.15, h + 0.09, z * 1.15]], [0.013, 0.002], { seg: 4, steps: 1 }).fill(DEAD_LEAF[1], 0)) // prettier-ignore
  }
  return merge(...parts)
}

/** The round of flagstones: a stone in the middle, a ring and a wider one round it, none cut the same. */
function flagstones(): Shape[] {
  const r = random(61)
  const out: Shape[] = []
  for (const [n, far, size] of [
    [1, 0, 0.27],
    [6, 0.5, 0.24],
    [11, 0.96, 0.25],
  ])
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + far + (r() - 0.5) * 0.12
      const turn = r() * 6
      const h = 0.022 + r() * 0.012
      const [p, q] = [r() * 6, r() * 6]
      const colour = FLAG[Math.floor(r() * FLAG.length)]
      out.push(
        lathe([[0, h], [size * 0.9, h], [size, h - 0.012], [size, -0.02]], { seg: 9, steps: 1, shape: (t) => 1 + 0.09 * Math.sin(2 * t + p) + 0.06 * Math.sin(3 * t + q) }) // prettier-ignore
          .fill(colour, 0)
          .place([CORNER.x + Math.cos(a) * far, 0, CORNER.z + Math.sin(a) * far], [0, turn, 0]),
      )
    }
  return out
}

/** A branch the oak let fall across the stones, and leaves of other autumns. */
function litter(): { branch: Shape; leaves: Shape } {
  const r = random(17)
  const limb = (points: V3[], from: number) => tube(points, [from, from * 0.35], { seg: 5, steps: 2, round: [from * 0.6, from * 0.3] }).fill(rgb(0x5a4434), 0)
  const branch = merge(
    limb([[-0.6, 0.05, 0.1], [-0.1, 0.09, 0], [0.55, 0.05, 0.12]], 0.035), // prettier-ignore
    limb([[-0.12, 0.08, 0.01], [0.1, 0.16, -0.2], [0.3, 0.1, -0.42]], 0.02), // prettier-ignore
    limb([[0.15, 0.08, 0.03], [0.3, 0.14, 0.2], [0.42, 0.05, 0.36]], 0.015), // prettier-ignore
  ).place([-37.75, 0, 38.0], [0, 0.5, 0])
  const leaves: Shape[] = []
  for (let k = 0; k < 34; k++) {
    const [a, d] = [r() * Math.PI * 2, Math.sqrt(r()) * 1.7]
    leaves.push(
      blade({ length: 0.09 + r() * 0.05, width: 0.06, bend: 0.5, fold: 0.3, segL: 2, segW: 1 })
        .fill(DEAD_LEAF[k % 3], 0)
        .place([CORNER.x + Math.cos(a) * d, 0.035 + r() * 0.02, CORNER.z + Math.sin(a) * d], [r() * 0.3, r() * 6, 0]),
    )
  }
  return { branch, leaves: merge(...leaves) }
}

/** The corner after `presses` of its presses. */
export function cornerModel(presses: number) {
  const n = Math.min(CORNER_WHOLE, Math.max(0, presses))
  /** Whether a step's press (0 to 2) is done. */
  const did = (id: CornerStep['id'], press: number) => n > CORNER_STEPS.findIndex((s) => s.id === id) * CORNER_EACH + press
  const built = new Pile()
  const green = new Pile()
  const put = (s: Shape, at: CornerSpot) => s.place([at.x, 0, at.z], [0, at.heading, 0])
  /** A clump of meadow flowers in one of the colours, only the tip of each of its four heads left yellow. */
  const flowers = (hue: number, at: (s: Shape) => Shape) => {
    const { leaves, petals } = wildflower()
    const head = petals.shape.count / 4
    built.add(at(petals.shape.paint((_x, _y, _z, v) => (v % head < head - 1 ? PETALS[hue % PETALS.length] : null))))
    green.add(at(leaves.shape))
  }
  /** what is left of a piece's years and neglect once it is washed, and once painted */
  const age = (washed: boolean, painted: boolean) => (painted ? [0, 0] : washed ? [0.75, 0.12] : [0.95, 0.9])

  // the weeds, the branch and the old leaves
  CORNER_WEEDS.forEach((w, k) => {
    if (!did('clear', w.press)) green.add(weed(200 + k, w.size).place([w.x, 0, w.z], [0, k * 1.7, 0]))
  })
  const old = litter()
  if (!did('clear', 1)) built.add(old.branch, 'bark', 0.8, 0.4)
  if (!did('clear', 2)) green.add(old.leaves)

  // the flagstones: mossy until they are washed
  const clean = did('wash', 0)
  for (const s of flagstones()) built.add(s, 'stone', clean ? 0.25 : 0.8, clean ? 0.05 : 0.95)

  // the benches: the one by the fence lies on its back, the other has lost its top slat
  CORNER_BENCHES.forEach((at, k) => {
    const bench = decorModel('bench') as Record<'wood' | 'iron', { shape: Shape }>
    const mended = did('mend', k)
    const painted = did('paint', 1)
    const [years, neglect] = age(did('wash', 1), painted)
    const stand = (s: Shape) => put(k === 0 && !mended ? s.place([0, 0.24, 0.42], [-1.5, 0, 0]).place([0, 0, 0], [0, 0.16, 0]) : s, at)
    const paint = (s: Shape) => (painted ? s.fill(TEAL, 0) : s.fill(OLD_BOARD, 0))
    const wood = (s: Shape) => built.add(stand(paint(s)), painted ? 'paint' : 'wood', years, neglect)
    const top = (_x: number, y: number) => y > 0.715
    if (k === 1 && !mended) {
      wood(bench.wood.shape.clone().keep((x, y) => !top(x, y)))
      // (the slat, on the ground before the bench, one end on its leg)
      const slat = bench.wood.shape.clone().keep(top).place([0, -0.8, 0.23])
      built.add(put(paint(slat).place([0.12, 0.09, 0.46], [-1.2, 0.3, 0.06]), at), 'wood', years, neglect)
    } else wood(bench.wood.shape)
    // (lying down, it shows its feet: they are closed)
    const feet = k === 0 && !mended ? [-0.62, 0.62].flatMap((x) => [-0.14, 0.17].map((z) => ellipsoid(0.024, 0.014, 0.024, 6, 4).place([x, -0.005, z]))) : []
    built.add(stand(merge(bench.iron.shape, ...feet.map((f) => f.fill(IRON, 0)))), 'iron', years * 0.6, painted ? 0 : did('wash', 1) ? 0.45 : 0.95)
  })

  // the fence: each section leans its own way until it is mended; two of its pickets are off
  const lean = [-0.17, 0.2, -0.24]
  CORNER_FENCE.forEach((at, k) => {
    const fence = decorModel('fence') as Record<'paint', { shape: Shape }>
    const mended = did('mend', 2)
    const painted = did('paint', 0)
    const [years, neglect] = age(did('wash', 2), painted)
    const loose = (x: number) => k === 1 && ((x > 0.33 && x < 0.47) || (x > -0.27 && x < -0.13))
    const add = (s: Shape) => built.add(put(s, at), 'paint', years, painted ? 0 : Math.max(neglect, 0.55))
    const s = fence.paint.shape.fill(painted ? WHITE : OLD_WHITE, 0).shade((_x, y) => 0.86 + 0.14 * smoothstep(0, 0.32, y))
    if (mended) return add(s)
    add(
      s
        .clone()
        .keep((x) => !loose(x))
        .place([0, -0.03, 0], [lean[k], 0, k === 2 ? 0.05 : -0.03]),
    )
    if (k === 1) add(s.keep(loose).place([0, 0.03, 0.12], [1.45, 0.25, 0]))
  })

  // the planters: bare earth in them until they are planted
  CORNER_PLANTERS.forEach((at, k) => {
    const planter = decorModel('planter') as Record<'wood' | 'leaves' | 'petals', { shape: Shape }>
    const painted = did('paint', 2)
    const [years, neglect] = age(did('wash', 2), painted)
    const earth = (x: number, y: number, z: number) => y > 0.375 && y < 0.43 && Math.abs(x) < 0.432 && Math.abs(z) < 0.182
    const box = planter.wood.shape.paint((x, y, z) => (earth(x, y, z) ? SOIL : painted ? (y > 0.385 && Math.abs(y - 0.4) > 0.004 ? TEAL : CREAM) : OLD_BOARD), 0)
    built.add(put(box, at), painted ? 'paint' : 'wood', years, neglect)
    if (did('plant', k)) {
      green.add(put(planter.leaves.shape, at))
      built.add(put(planter.petals.shape, at))
      // (and taller ones standing out of the green, a colour each)
      for (const j of [0, 1, 2]) flowers(j + k, (s) => put(s.place([(j - 1) * 0.29, 0.42, 0.02], [0, j * 1.9 + k, 0], 1.05), at))
    } else if (!did('clear', 1)) green.add(put(merge(weed(300 + k, 0.8).place([-0.2, 0.4, 0]), weed(310 + k, 0.65).place([0.18, 0.4, 0.02])), at))
  })

  // the lantern on its crook: leaning and dark, then straight, then lit
  const lantern = decorModel('lantern') as Record<'iron' | 'glass', { shape: Shape }>
  const upright = did('mend', 1)
  const lit = did('plant', 2)
  const hang = (s: Shape) => put(upright ? s : s.place([0, -0.02, 0], [0.12, 0, -0.32]), CORNER_LANTERN)
  built.add(hang(lantern.iron.shape), 'iron', 0.4, did('paint', 2) ? 0 : did('wash', 2) ? 0.45 : 0.95)
  if (!lit) built.add(hang(lantern.glass.shape.fill(rgb(0x6f7568), 0)), 'glass', 0.5, did('wash', 2) ? 0.1 : 0.9)

  // the flowers along the fence and round the oak's foot
  if (lit) CORNER_FLOWERS.forEach((f, k) => flowers(f.hue, (s) => s.place([f.x, 0, f.z], [0, k * 2.1, 0], f.size)))

  return {
    built: { geometry: built.geometry(true), material: BUILT },
    green: { geometry: green.geometry(false), material: GREEN },
    ...(lit ? { glass: { geometry: hang(lantern.glass.shape).geometry(), material: GLASS_MAT } } : {}),
  }
}

/** The same, drawn: each mesh put once where the corner stands (it casts nothing: it lies outside the sun's box). */
export function cornerParts(presses: number): Parts<string> {
  const defs: Record<string, PartDef> = {}
  for (const [k, p] of Object.entries(cornerModel(presses))) defs[k] = { geometry: p.geometry, max: 1, material: p.material, castShadow: false, receiveShadow: true }
  const parts = new Parts(defs, 'corner')
  putStructure(parts)
  return parts
}
