import { MeshoptSimplifier } from 'meshoptimizer/simplifier'

// The making of a part's lighter copies (./lod.ts says what they are for and when they are drawn): from the numbers of a
// shape to the triangles each copy keeps, with nothing of three.js or the page, so that it runs off the page's own
// thread (./lodWorker.ts) and on it, where there is no worker, just the same. A making gives way between its steps
// (`yield`), for the page to draw a frame between two of them.

/** What a making reads of a part. */
export interface Shape {
  positions: Float32Array
  indices: Uint32Array
  triangles: number
  /** the shading weighed with the shape (the camera's copies only) */
  attributes: Float32Array | null
  stride: number
  radius: number
}

/** One copy: the triangles it keeps, how far any surface moved at most (in the part's own units), and how many. */
export interface Made {
  index: Uint32Array
  error: number
  triangles: number
}

/** The copies for the camera ('far') or for the sun's map ('sun'). */
export type Kind = 'far' | 'sun'

/** A draw is worth about this many triangles (the budget: 250k triangles and 700 draws, tests/e2e/05): a copy is drawn
 *  only where, across the instances it draws, it saves at least this many. */
export const A_DRAW = 400
/** The copies made of each part for the camera, each the most it may move as a share of the part's own size (its
 *  bounding sphere's radius), finest first: from nearly whole, for the middle distance, to a few triangles for far away.
 *  A share and not metres, as parts are built in metres (a fence, a head) or at unit size and drawn smaller (a tomato,
 *  a cob): every part gets the whole range whatever its units. Each copy is made from the whole part, never from the
 *  copy before. */
export const STEPS = [0.002, 0.005, 0.012, 0.03, 0.08, 0.13, 0.2, 0.32, 0.5]
/** A copy must save at least this share of the triangles of the copy before it to be kept (a draw of its own), or as
 *  many as a draw is worth on each one drawn from it (a car: `A_DRAW`). */
const WORTH = 0.2
/** The same for the sun's copies: a caster is drawn from one of them, not one more, so a tenth less is a tenth less. */
const SUN_WORTH = 0.1
/**
 * How much a change in a normal's or a colour's component weighs against moving a surface, in the simplifier's error:
 * a change of Δ across a stretch d of the surface weighs as much as moving it SHADE·Δ·d (meshoptimizer's attribute
 * metric, measured in lod.test.ts). A copy is drawn only where its error is under half a pixel, so where it is drawn its
 * light and colour move by Δ across n pixels only where SHADE·Δ·n < ½: by at most half across a single pixel, a tenth
 * across five — what the screen cannot show (tests/e2e/27 holds it to the pixel).
 */
export const SHADE = 1

/** The camera's copies of a part, finest first (`STEPS`). */
export function* makeFar(c: Shape): Generator<void, Made[]> {
  const { positions, indices, triangles, attributes, stride, radius } = c
  const weights = Array.from({ length: stride }, () => SHADE)
  const out: Made[] = []
  let last = triangles
  let floor = 0
  for (const share of STEPS) {
    // the error in the part's own units, and the open edges (a leaf's rim) stay where they are
    const [kept, estimate] = attributes
      ? MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, attributes, stride, weights, null, 0, share * radius, ['ErrorAbsolute', 'LockBorder'])
      : MeshoptSimplifier.simplify(indices, positions, 3, 0, share * radius, ['ErrorAbsolute', 'LockBorder'])
    const n = kept.length / 3
    if (n === 0 || (n > last * (1 - WORTH) && last - n < A_DRAW)) continue
    // the simplifier's estimate can run short of how far the shape really moved (a barn's flat walls: thirty times):
    // measured, the copy's error is the least of a few times the estimate that it keeps to both ways (none: not kept),
    // and never less than a finer copy's (a copy is drawn wherever a coarser one may be)
    const error = MEASURED.map((k) => Math.max(estimate * k, floor)).find((r) => within(positions, indices, kept, r))
    yield
    if (error === undefined) continue
    out.push({ index: kept, error, triangles: n })
    last = n
    floor = error
  }
  return out
}

/** How far past the simplifier's own estimate a far copy may be measured to have moved and still be kept (its error is
 *  then what was measured). */
const MEASURED = [1, 1.5, 2, 3, 4]

/** Two vertices nearer than this (in the part's own units) are one for the sun. */
const SAME_PLACE = 1e-5

/** The sun's copies of a caster, finest first: one for each of `steps`, the most it may move in its own units. */
export function* makeSun(c: Shape, steps: readonly number[]): Generator<void, Made[]> {
  const out: Made[] = []
  const { positions, triangles } = c
  // (sharing a place to a hundredth of a millimetre: a softly rounded box's faces meet to a float's last digits, and read
  // as open edges it would keep every triangle of its bevel)
  const remap = MeshoptSimplifier.generatePositionRemap(
    positions.map((p) => Math.round(p / SAME_PLACE) * SAME_PLACE + 0),
    3,
  )
  // (the simplifier is given only the places used: it holds a place shared with an unused vertex where it is)
  const places = new Map<number, number>()
  const from: number[] = []
  const indices = c.indices.map((v) => {
    const at = remap[v]
    let n = places.get(at)
    if (n === undefined) {
      places.set(at, (n = from.length))
      from.push(at)
    }
    return n
  })
  const used = new Float32Array(from.length * 3)
  from.forEach((v, i) => used.set(positions.subarray(v * 3, v * 3 + 3), i * 3))
  let last = triangles
  for (const step of steps) {
    // the coarsest the simplifier makes that holds to the step, measured: asked for the step, then for less
    let found: Uint32Array | null = null
    for (const ask of [1, 0.5, 0.25]) {
      const [few] = MeshoptSimplifier.simplify(indices, used, 3, 0, step * ask, ['ErrorAbsolute', 'LockBorder'])
      if (few.length / 3 > last * (1 - SUN_WORTH)) break
      const kept = few.map((v) => from[v])
      const holds = within(positions, c.indices, kept, step)
      yield
      if (holds) {
        found = kept
        break
      }
    }
    if (!found || found.length === 0) continue
    out.push({ index: found, error: step, triangles: found.length / 3 })
    last = found.length / 3
  }
  return out
}

/** Whether a copy keeps to `r` of its whole both ways: every vertex of the whole within `r` of the copy's surface, and
 *  every triangle of the copy (its middle and the middles of its edges) within `r` of the whole's — nothing moved
 *  further, nothing bridged that was not there. */
export function within(positions: ArrayLike<number>, whole: ArrayLike<number>, copy: ArrayLike<number>, r: number): boolean {
  const used = new Set<number>()
  for (let i = 0; i < whole.length; i++) used.add(whole[i])
  const fromWhole = new Float64Array(used.size * 3)
  let k = 0
  for (const v of used) {
    fromWhole[k++] = positions[v * 3]
    fromWhole[k++] = positions[v * 3 + 1]
    fromWhole[k++] = positions[v * 3 + 2]
  }
  const fromCopy = new Float64Array((copy.length / 3) * 12)
  k = 0
  for (let t = 0; t < copy.length; t += 3) {
    const a = copy[t] * 3
    const b = copy[t + 1] * 3
    const c = copy[t + 2] * 3
    for (let i = 0; i < 3; i++) {
      fromCopy[k + i] = (positions[a + i] + positions[b + i] + positions[c + i]) / 3
      fromCopy[k + 3 + i] = (positions[a + i] + positions[b + i]) / 2
      fromCopy[k + 6 + i] = (positions[b + i] + positions[c + i]) / 2
      fromCopy[k + 9 + i] = (positions[c + i] + positions[a + i]) / 2
    }
    k += 12
  }
  return allNear(positions, fromWhole, copy, r) && allNear(positions, fromCopy, whole, r)
}

/** Whether every point is within `r` of one of the triangles (an index list over `positions`): the triangles in a grid
 *  of cells, each point tested against those of its own cell. */
function allNear(positions: ArrayLike<number>, points: Float64Array, tris: ArrayLike<number>, r: number): boolean {
  if (points.length === 0) return true
  let x0 = Infinity
  let y0 = Infinity
  let z0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  let z1 = -Infinity
  for (let i = 0; i < points.length; i += 3) {
    x0 = Math.min(x0, points[i])
    y0 = Math.min(y0, points[i + 1])
    z0 = Math.min(z0, points[i + 2])
    x1 = Math.max(x1, points[i])
    y1 = Math.max(y1, points[i + 1])
    z1 = Math.max(z1, points[i + 2])
  }
  const size = Math.max(2 * r, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 48)
  const nx = Math.floor((x1 - x0) / size) + 1
  const ny = Math.floor((y1 - y0) / size) + 1
  const nz = Math.floor((z1 - z0) / size) + 1
  const cells = new Map<number, number[]>()
  const cell = (v: number, lo: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor((v - lo) / size)))
  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t] * 3
    const b = tris[t + 1] * 3
    const c = tris[t + 2] * 3
    const lo = [0, 1, 2].map((i) => Math.min(positions[a + i], positions[b + i], positions[c + i]) - r)
    const hi = [0, 1, 2].map((i) => Math.max(positions[a + i], positions[b + i], positions[c + i]) + r)
    if (hi[0] < x0 || lo[0] > x1 || hi[1] < y0 || lo[1] > y1 || hi[2] < z0 || lo[2] > z1) continue
    for (let ix = cell(lo[0], x0, nx); ix <= cell(hi[0], x0, nx); ix++)
      for (let iy = cell(lo[1], y0, ny); iy <= cell(hi[1], y0, ny); iy++)
        for (let iz = cell(lo[2], z0, nz); iz <= cell(hi[2], z0, nz); iz++) {
          const key = (ix * ny + iy) * nz + iz
          const list = cells.get(key)
          if (list) list.push(t)
          else cells.set(key, [t])
        }
  }
  const r2 = r * r
  for (let i = 0; i < points.length; i += 3) {
    const px = points[i]
    const py = points[i + 1]
    const pz = points[i + 2]
    const list = cells.get((cell(px, x0, nx) * ny + cell(py, y0, ny)) * nz + cell(pz, z0, nz))
    let near = false
    for (let j = 0; list && j < list.length && !near; j++) {
      const t = list[j]
      near = squaredDistance(px, py, pz, positions, tris[t] * 3, tris[t + 1] * 3, tris[t + 2] * 3) <= r2
    }
    if (!near) return false
  }
  return true
}

/** The squared distance from a point to a triangle (Ericson's closest point on a triangle). */
function squaredDistance(px: number, py: number, pz: number, P: ArrayLike<number>, a: number, b: number, c: number): number {
  const ax = P[a]
  const ay = P[a + 1]
  const az = P[a + 2]
  const abx = P[b] - ax
  const aby = P[b + 1] - ay
  const abz = P[b + 2] - az
  const acx = P[c] - ax
  const acy = P[c + 1] - ay
  const acz = P[c + 2] - az
  const apx = px - ax
  const apy = py - ay
  const apz = pz - az
  const d1 = abx * apx + aby * apy + abz * apz
  const d2 = acx * apx + acy * apy + acz * apz
  let v = 0
  let w = 0
  if (d1 <= 0 && d2 <= 0) {
    // a
  } else {
    const bpx = px - P[b]
    const bpy = py - P[b + 1]
    const bpz = pz - P[b + 2]
    const d3 = abx * bpx + aby * bpy + abz * bpz
    const d4 = acx * bpx + acy * bpy + acz * bpz
    const cpx = px - P[c]
    const cpy = py - P[c + 1]
    const cpz = pz - P[c + 2]
    const d5 = abx * cpx + aby * cpy + abz * cpz
    const d6 = acx * cpx + acy * cpy + acz * cpz
    const vc = d1 * d4 - d3 * d2
    const vb = d5 * d2 - d1 * d6
    const va = d3 * d6 - d5 * d4
    if (d3 >= 0 && d4 <= d3) v = 1
    else if (vc <= 0 && d1 >= 0 && d3 <= 0) v = d1 / (d1 - d3)
    else if (d6 >= 0 && d5 <= d6) w = 1
    else if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6)
    else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
      w = (d4 - d3) / (d4 - d3 + (d5 - d6))
      v = 1 - w
    } else {
      const s = 1 / (va + vb + vc)
      v = vb * s
      w = vc * s
    }
  }
  const qx = ax + abx * v + acx * w - px
  const qy = ay + aby * v + acy * w - py
  const qz = az + abz * v + acz * w - pz
  return qx * qx + qy * qy + qz * qz
}

/** The making of one kind of copies of a part. Call after `MeshoptSimplifier.ready` has resolved. */
export const making = (kind: Kind, shape: Shape, sunSteps: readonly number[]) => (kind === 'far' ? makeFar(shape) : makeSun(shape, sunSteps))

/** A making run to its end. */
export function made(run: Generator<void, Made[]>): Made[] {
  let step = run.next()
  while (!step.done) step = run.next()
  return step.value
}
