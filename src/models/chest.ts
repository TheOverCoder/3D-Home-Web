import { BufferAttribute, BufferGeometry } from 'three'
import { CHEST_FOOT } from '../data/chestSpots'
import { ellipsoid, loft, merge, rgb, type Shape, type V3 } from '../lib/sculpt'
import { grain, slab, type Structure } from './structures'

// A treasure chest (src/farm/Chests.tsx; the rules: src/farm/chests.ts), sculpted with the kit: a box of boards with
// iron straps and a brass lock, under a barrel lid with a skirt. In its own frame: the ground under its middle at the
// origin, its long side along x, its lock facing +z. Three parts:
//
//   closed   the whole chest shut, one mesh: what stands on the farm (every chest but the one being opened)
//   base     the box alone, open at the top: its rim, its dark inside and the gold heaped in it
//   lid      the lid alone, built round its hinge (the back of the box's top edge: CHEST_HINGE), so that turning it
//            about x opens it
//
// A chest being opened is `base` and `lid`; the gold lies inside the shut lid's own volume, so `closed` leaves it out.
// It lights nothing and has no glow: the glint over it is the scene's (an unlit star).

const HX = CHEST_FOOT.hx
const HZ = CHEST_FOOT.hz
/** The box's top edge (where the lid sits), the lid's skirt under its arch, and the arch's height. */
const TOP = 0.3
const SKIRT = 0.035
const ARCH = 0.15
/** Where the lid turns, in the chest's frame: the back of the box's top edge. */
export const CHEST_HINGE: V3 = [0, TOP, -HZ]
/** The lid's angle about x: shut, and thrown open (leaning back past upright). */
export const CHEST_LID = { shut: 0, open: -1.95 } as const
/** The chest's whole height shut (for what floats over it). */
export const CHEST_HEIGHT = TOP + SKIRT + ARCH

const IRON = rgb(0x3b3f45)
const BRASS = rgb(0xd9a441)
const GOLD = rgb(0xf2c230)
const INSIDE = rgb(0x2c1d14)

/** The lid's ring, for a loft of 16 sides: half an ellipse over a straight skirt and a flat bottom. The ring's centre
 *  stands where its two bottom corners lie on the loft's own rays (22.5° under the level), so each corner is a vertex
 *  and the skirt comes down straight: anywhere else the corner falls between two vertices and is cut off. */
const CORNER = Math.tan(Math.PI / 8)
const lidRing = (a: number) => (Math.sin(a) >= 0 ? 1 : Math.min(1 / Math.abs(Math.cos(a)), CORNER / Math.abs(Math.sin(a))))

/** A stretch of the lid along x, from x0 to x1, `over` proud of the boards (0: the boards themselves; a strap a little
 *  over). In the lid's own frame: the hinge at the origin, the lid reaching forward to z = 2·HZ, its bottom at y = 0. */
function lidStretch(x0: number, x1: number, over: number): Shape {
  const high = SKIRT + ARCH + over
  // the centre's height over the lid's bottom, and the ellipse's over the centre
  const h = (high * CORNER) / (1 + CORNER)
  return loft(
    [
      { c: [x0, h, HZ], rx: HZ + over, ry: high - h },
      { c: [x1, h, HZ], rx: HZ + over, ry: high - h },
    ],
    { seg: 16, steps: 1, shape: lidRing, caps: [true, true] },
  )
}

/** The three straps' places along the chest. */
const STRAPS = [-HX + 0.07, 0, HX - 0.07]
const STRAP = 0.028

function lidShape(): Shape {
  // the boards' back edge is the hinge line itself, so the lid lies on the box's edge at every angle
  const boards = lidStretch(-HX - 0.004, HX + 0.004, 0).paint(grain(0, 61), 0)
  const straps = merge(...STRAPS.map((x) => lidStretch(x - STRAP, x + STRAP, 0.007))).fill(IRON, 0)
  // the hinges: two iron barrels on the line the lid turns about (turning leaves them where they are, in the box's
  // back edge)
  const hinges = merge(
    ...[STRAPS[0], STRAPS[2]].map((x) =>
      loft(
        [
          { c: [x - 0.045, 0, 0], rx: 0.013, ry: 0.013 },
          { c: [x + 0.045, 0, 0], rx: 0.013, ry: 0.013 },
        ],
        { seg: 6, steps: 1, caps: [true, true] },
      ),
    ),
  ).fill(IRON, 0)
  // the hasp, down the lid's front over the lock's plate (proud of it: no two faces in one plane)
  const hasp = slab(0.03, 0.012, -0.03, SKIRT + 0.03, 5, 8)
    .place([0, 0, 2 * HZ + 0.01])
    .fill(BRASS, 0)
  return merge(boards, straps, hinges, hasp)
}

/** The box: its boards, the iron straps round it, and the lock's plate at its front. `open`: with its rim's inside
 *  dark and the gold heaped in it (a box seen from above); shut, its top is under the lid. */
function boxShape(open: boolean): Shape {
  const boards = slab(HX, HZ, 0, TOP, 8, 12).paint(grain(0, 53), 0)
  const straps = merge(...STRAPS.map((x) => slab(STRAP, HZ + 0.007, 0, TOP + 0.001, 6, 8).place([x, 0, 0]))).fill(IRON, 0)
  const lock = slab(0.05, 0.008, TOP - 0.13, TOP - 0.02, 5, 8)
    .place([0, 0, HZ + 0.008])
    .fill(BRASS, 0)
  if (!open) return merge(boards, straps, lock)
  // the inside: a dark floor just over the boards' top, and the gold on it, over the rim
  const inside = slab(HX - 0.03, HZ - 0.03, TOP - 0.004, TOP + 0.003, 6, 8).fill(INSIDE, 0)
  const gold = ellipsoid(HX - 0.07, 0.075, HZ - 0.06, 12, 6)
    .place([0, TOP + 0.005, 0])
    .paint((x, y, z) => {
      // coins: flecks of a deeper and a paler gold
      const k = Math.sin(x * 61) * Math.sin(z * 53) * Math.sin(y * 47)
      return k > 0.25 ? rgb(0xffe07a) : k < -0.3 ? rgb(0xc8921c) : GOLD
    }, 0)
  return merge(boards, straps, lock, inside, gold)
}

export type ChestPart = 'closed' | 'base' | 'lid'

export function chestModel(): Structure<ChestPart> {
  const lid = lidShape()
  const material = { roughness: 0.7 }
  return {
    closed: { shape: merge(boxShape(false), lid.clone().place(CHEST_HINGE)), material },
    base: { shape: boxShape(true), material },
    lid: { shape: lid, material },
  }
}

/** The glint over a chest: a four-pointed star, flat in the xy plane round the origin, a unit across (the scene turns
 *  it to the eye and gives it its size). */
export function glintGeometry(): BufferGeometry {
  const waist = 0.06
  const points: number[] = []
  // four points, each a thin kite from the middle
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2
    const [tx, ty] = [Math.cos(a) * 0.5, Math.sin(a) * 0.5]
    const [lx, ly] = [Math.cos(a + Math.PI / 4) * waist, Math.sin(a + Math.PI / 4) * waist]
    const [rx, ry] = [Math.cos(a - Math.PI / 4) * waist, Math.sin(a - Math.PI / 4) * waist]
    points.push(0, 0, 0, rx, ry, 0, tx, ty, 0, 0, 0, 0, tx, ty, 0, lx, ly, 0)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
  g.setAttribute(
    'normal',
    new BufferAttribute(
      new Float32Array(points.length).fill(0).map((_, i) => (i % 3 === 2 ? 1 : 0)),
      3,
    ),
  )
  return g
}
