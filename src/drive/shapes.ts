import { BufferAttribute, BufferGeometry } from 'three'
import { CIRCUIT, LINE, ROAD } from './circuit'
import { along } from './path'

// What the track is made of, as geometry coloured by its corners (./Track.tsx draws it): the road with its kerbs, its
// dashes and the start line, and the gantry over the line. No scene here: ./shapes.test.ts holds each to facing the
// way it is looked at (a road wound the wrong way is drawn from below only, and nobody sees it).

type V3 = [number, number, number]

const ASPHALT: V3 = [0.2, 0.21, 0.23]
const WHITE: V3 = [0.86, 0.86, 0.84]
const RED: V3 = [0.62, 0.13, 0.1]
/** The kerb's width, and how many of the road's points a block of its colour runs (as the dashes down the middle). */
const KERB = 0.7
const BLOCK = 3
const DASH = 0.14

/** The road as one mesh, coloured by its corners: the asphalt, a red and white kerb along each edge, dashes down the
 *  middle, and the start line across it. Flat, a hair over the lawn. */
export function roadGeometry(): BufferGeometry {
  const n = CIRCUIT.xs.length
  const pos: number[] = []
  const col: number[] = []
  // (its corners are given going round clockwise as seen from above: wound the other way, to face up)
  const quad = (a: V3, b: V3, c: V3, d: V3, tint: V3) => {
    for (const p of [a, c, b, a, d, c]) {
      pos.push(...p)
      col.push(...tint)
    }
  }
  /** a point of the road: `i` along it, `off` metres to its right, `y` up */
  const at = (i: number, off: number, y: number): V3 => {
    const j = (i + 1) % n
    const k = (i + n - 1) % n
    const dx = CIRCUIT.xs[j] - CIRCUIT.xs[k]
    const dz = CIRCUIT.zs[j] - CIRCUIT.zs[k]
    const len = Math.hypot(dx, dz) || 1
    return [CIRCUIT.xs[i % n] + (-dz / len) * off, y, CIRCUIT.zs[i % n] + (dx / len) * off]
  }
  const half = ROAD.width / 2
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    // (a strip from the left edge to the right)
    const strip = (from: number, to: number, y: number, tint: V3) => quad(at(i, from, y), at(j, from, y), at(j, to, y), at(i, to, y), tint)
    strip(-half, half, 0.02, ASPHALT)
    const block = Math.floor(i / BLOCK) % 2 === 0
    strip(-half - KERB, -half, 0.025, block ? RED : WHITE)
    strip(half, half + KERB, 0.025, block ? RED : WHITE)
    if (block) strip(-DASH, DASH, 0.026, WHITE)
  }
  // the start line: a white band across the road
  const line = along(CIRCUIT, LINE)
  const fx = Math.sin(line.heading)
  const fz = Math.cos(line.heading)
  const corner = (ahead: number, off: number): V3 => [line.x + fx * ahead - fz * off, 0.03, line.z + fz * ahead + fx * off]
  quad(corner(-0.5, -half), corner(0.5, -half), corner(0.5, half), corner(-0.5, half), WHITE)
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  g.computeVertexNormals()
  return g
}

/** The gantry over the start line: a post each side of the road, past its kerb, and a beam between them with a
 *  chequered band on both its faces. */
export const GANTRY = { post: 0.16, out: ROAD.width / 2 + KERB + 0.6, clear: 4.6, beam: 0.9, deep: 0.14, check: 0.45 } as const
const STEEL: V3 = [0.33, 0.35, 0.38]
const BLACK: V3 = [0.07, 0.07, 0.08]

/** The gantry as one mesh coloured by its corners, in its own space: the road runs along +z under it, x across. */
export function gantryGeometry(): BufferGeometry {
  const pos: number[] = []
  const col: number[] = []
  const quad = (a: V3, b: V3, c: V3, d: V3, tint: V3) => {
    for (const p of [a, b, c, a, c, d]) {
      pos.push(...p)
      col.push(...tint)
    }
  }
  /** a box from (x0, y0, z0) to (x1, y1, z1), its six faces wound to face out */
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tint: V3) => {
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], tint)
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], tint)
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], tint)
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], tint)
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], tint)
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], tint)
  }
  const { post, out, clear, beam, deep, check } = GANTRY
  for (const side of [-1, 1]) box(side * out - post, 0, -post, side * out + post, clear + beam, post, STEEL)
  box(-out, clear, -deep, out, clear + beam, deep, WHITE)
  // the chequers, a hair proud of the beam's two faces: two rows of squares
  const cols = Math.round((out * 2) / check)
  const w = (out * 2) / cols
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < 2; r++) {
      if ((c + r) % 2) continue
      const x0 = -out + c * w
      const y0 = clear + (r * beam) / 2
      const y1 = y0 + beam / 2
      const z = deep + 0.004
      quad([x0, y0, z], [x0 + w, y0, z], [x0 + w, y1, z], [x0, y1, z], BLACK)
      quad([x0 + w, y0, -z], [x0, y0, -z], [x0, y1, -z], [x0 + w, y1, -z], BLACK)
    }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  g.computeVertexNormals()
  return g
}
