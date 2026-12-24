import { BufferAttribute, Color, ExtrudeGeometry, Path, Shape as Outline, type BufferGeometry } from 'three'
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { lathe, merge, rgb, smoothstep, tube } from '../lib/sculpt'
import { mix } from './structures'

// The things that float over the world to say something, as solid models (drawn in the studio's light:
// src/lib/studio.ts): the gear of what can be set about a thing, the coin of what it costs, the drop of a bed that is
// dry, and the piece the ring round a growing crop is made of. Each about 1 m across, facing +z, its middle at 0.

/** A colour on every vertex, by where it is and which way it looks. */
function coloured(g: BufferGeometry, at: (x: number, y: number, z: number, nz: number) => Color) {
  const p = g.attributes.position
  const n = g.attributes.normal
  const colors = new Float32Array(p.count * 3)
  for (let k = 0; k < p.count; k++) at(p.getX(k), p.getY(k), p.getZ(k), n.getZ(k)).toArray(colors, k * 3)
  g.setAttribute('color', new BufferAttribute(colors, 3))
  return g
}

/** An outline cut out of a thick plate, its edges bevelled, its middle at z = 0. */
function plate(outline: Outline, depth: number, bevel: number, curve: number) {
  const g = new ExtrudeGeometry(outline, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: curve })
  g.translate(0, 0, -(depth - bevel * 2) / 2)
  g.deleteAttribute('uv')
  const smooth = toCreasedNormals(g, 0.7)
  g.dispose()
  return smooth
}

const TEETH = 8
const STEEL = new Color('#a9b8c8')
const STEEL_DARK = new Color('#5f6d7e')
const BRASS = new Color('#f0b63c')

/** A machine's gear: a toothed rim, five spokes and a brass hub with its axle's hole, each with a thickness of its own. */
export function gearGeometry(): BufferGeometry {
  const rim = new Outline()
  const root = 0.385
  const tip = 0.5
  for (let k = 0; k < TEETH; k++) {
    const a = (k / TEETH) * Math.PI * 2
    const w = Math.PI / TEETH
    // a tooth: wide at its root, narrower at its tip, then the round gap to the next
    const points: [number, number][] = [
      [a - w * 0.62, root],
      [a - w * 0.4, tip],
      [a, tip * 1.008],
      [a + w * 0.4, tip],
      [a + w * 0.62, root],
      [a + w, root * 0.99],
    ]
    points.forEach(([t, r], i) => (k === 0 && i === 0 ? rim.moveTo(Math.cos(t) * r, Math.sin(t) * r) : rim.lineTo(Math.cos(t) * r, Math.sin(t) * r)))
  }
  rim.closePath()
  rim.holes.push(new Path().absarc(0, 0, 0.275, 0, Math.PI * 2, true))
  const body = coloured(plate(rim, 0.2, 0.028, 14), (x, y, _z, nz) => new Color().lerpColors(STEEL_DARK, STEEL, Math.hypot(x, y) < 0.29 && Math.abs(nz) < 0.5 ? 0.1 : 1))
  const spokes: BufferGeometry[] = []
  for (let k = 0; k < 5; k++) {
    const s = new Outline()
    s.moveTo(0.1, -0.052)
    s.lineTo(0.3, -0.04)
    s.lineTo(0.3, 0.04)
    s.lineTo(0.1, 0.052)
    s.closePath()
    spokes.push(coloured(plate(s, 0.1, 0.014, 2).rotateZ((k / 5) * Math.PI * 2 + 0.3), () => STEEL))
  }
  const hub = new Outline().absarc(0, 0, 0.155, 0, Math.PI * 2, false)
  hub.holes.push(new Path().absarc(0, 0, 0.058, 0, Math.PI * 2, true))
  const boss = coloured(plate(hub, 0.27, 0.03, 12), () => BRASS)
  return joined([body, ...spokes, boss])
}

/** Shapes as one geometry, its vertices joined where they agree (a crowd's far copies want an index). */
function joined(parts: BufferGeometry[]) {
  const all = mergeGeometries(parts)!
  const out = mergeVertices(all)
  for (const g of [...parts, all]) g.dispose()
  out.computeBoundingBox()
  out.computeBoundingSphere()
  return out
}

/** A thick gold coin: a raised rim, a sunk face, a star standing up from it on both sides. */
export function coinGeometry(): BufferGeometry {
  const gold = new Color('#ffc531')
  const deep = new Color('#e2961a')
  const round = new Outline().absarc(0, 0, 0.5, 0, Math.PI * 2, false)
  round.holes.push(new Path().absarc(0, 0, 0.4, 0, Math.PI * 2, true))
  const rim = coloured(plate(round, 0.18, 0.03, 16), () => gold)
  const face = coloured(plate(new Outline().absarc(0, 0, 0.42, 0, Math.PI * 2, false), 0.1, 0.01, 16), () => deep)
  const star = new Outline()
  for (let k = 0; k < 10; k++) {
    const r = k % 2 ? 0.125 : 0.27
    const a = (k / 10) * Math.PI * 2 + Math.PI / 2
    if (k) star.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    else star.moveTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  star.closePath()
  return joined([rim, face, coloured(plate(star, 0.16, 0.02, 2), () => gold)])
}

/** A drop of water, round below, drawn out to its point, its middle at 0. */
export const dropGeometry = () =>
  lathe(
    [
      [0, -0.42],
      [0.16, -0.39],
      [0.29, -0.27],
      [0.325, -0.1],
      [0.27, 0.08],
      [0.15, 0.28],
      [0.05, 0.44],
      [0, 0.52],
    ],
    { seg: 20, steps: 2 },
  )
    .paint((_x, y) => mix(rgb(0x1f7fe0), rgb(0x6cc6ff), smoothstep(-0.35, 0.45, y)), 0)
    .geometry()

/** How many pieces the ring round a growing crop is made of. */
export const RING_PIECES = 20

/** One piece of the ring (0.5 m from its middle, at the top of the circle): a short thick bar with round ends. */
export function ringGeometry() {
  const half = (Math.PI / RING_PIECES) * 0.62
  const at = (a: number): [number, number, number] => [Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0]
  return merge(tube([at(-half), at(0), at(half)], 0.04, { seg: 8, steps: 1, caps: [true, true], round: [0.03, 0.03] }))
    .fill([1, 1, 1], 0)
    .geometry()
}
