import { BufferAttribute, BufferGeometry, DoubleSide, FrontSide, Matrix4, Mesh, MeshBasicMaterial, Sphere, Vector3, type InstancedMesh, type Material, type OrthographicCamera } from 'three'
import { shadowOnly, shadowSideOf, sunCopies, takeable } from './sun'

// What stands still, drawn into the sun's map as one mesh. A farm at its fullest has some two hundred casters, nearly
// all of them things that never move (the hedge, the fences, the decoration, the barn), and the map is drawn again on
// every frame your own body moves: each of them a draw, and half of each one's triangles thrown away by the graphics
// card. So whatever has stood still for a while is taken into one mesh, wherever it comes from and with nothing asked of
// it (a new decoration, a new building: nothing to do), and there only the triangles that can leave a mark are kept: the
// sun never moves, so the ones on the side the map does not draw (three draws the side turned away from the light), and
// the ones wholly beside its box, are not there. What is drawn is what was: each triangle left where it stood, seen from
// the same side.
//
// A caster that moves, changes or goes leaves the one mesh the moment it does (its triangles there folded away before
// the map is drawn again) and casts on its own until it has stood still again — longer each time, so one that comes and
// goes is not taken in over and over. Taking in is done a little a frame — but behind the curtain of a change of map all
// at once (`settle`), so the first frame you see there draws the one mesh and not two hundred. Not on the house's map in first person: there
// the sun's pass leaves out the casters no window lets sunlight reach, one by one (src/lib/visibility/pass.ts), and is
// kept between frames.

/** How long a caster stands still before it is taken in (ms); twice as long each time it has left, at most STILL_MOST. */
export const STILL_FOR = 1000
const STILL_MOST = 120_000
/** How often the ones not taken in are looked at (ms). */
const LOOK_EVERY = 500
/** The most corners of triangles taken in in one frame (one caster at least). */
const A_FRAME = 12_000
/** The least time between two makings of the one mesh (ms). */
const JOIN_EVERY = 1000

/** Triangles taken in: where they stand in the world, wound so that a shadow map drawing the back side draws them. */
export interface Soup {
  positions: Float32Array
  indices: Uint32Array
}

const v = new Vector3()
const world = new Matrix4()
const instance = new Matrix4()
let ndc = new Float64Array(0)
let at = new Float32Array(0)
let given = new Int32Array(0)

/**
 * A caster's triangles as the light's map draws them: where they stand in the world, without those the map cannot show —
 * turned the way its side is not drawn, or wholly beside its box. `light`: the shadow camera's projection × view (an
 * orthographic one: every ray is parallel, so which way a triangle is turned is the same all over the map).
 */
export function soupOf(m: Mesh, light: Matrix4): Soup {
  const g = m.geometry
  const pos = g.attributes.position
  const index = g.index
  const all = index ? index.count : pos.count
  const mats = Array.isArray(m.material) ? m.material : [m.material]
  const runs = Array.isArray(m.material)
    ? g.groups.map((r) => ({ start: r.start, end: Math.min(all, r.start + r.count), side: shadowSideOf(mats[r.materialIndex ?? 0]) }))
    : [{ start: 0, end: all, side: shadowSideOf(mats[0]) }]
  const im = m as InstancedMesh
  const n = im.isInstancedMesh ? im.count : 1
  if (ndc.length < pos.count * 2) {
    ndc = new Float64Array(pos.count * 2)
    at = new Float32Array(pos.count * 3)
    given = new Int32Array(pos.count)
  }
  const positions: number[] = []
  const indices: number[] = []
  const L = light.elements
  // (a mesh's own place turned inside out is wound back by three; an instance's is not)
  const mirrored = m.matrixWorld.determinant() < 0
  // where a corner stands, worked out when a triangle asks for it (a lighter copy keeps all its part's vertices and uses
  // a few), and its number in what is made (-1: not there yet; -2: not worked out)
  const place = (k: number) => {
    if (given[k] > -2) return
    given[k] = -1
    v.fromBufferAttribute(pos, k).applyMatrix4(world)
    at[k * 3] = v.x
    at[k * 3 + 1] = v.y
    at[k * 3 + 2] = v.z
    ndc[k * 2] = L[0] * v.x + L[4] * v.y + L[8] * v.z + L[12]
    ndc[k * 2 + 1] = L[1] * v.x + L[5] * v.y + L[9] * v.z + L[13]
  }
  for (let i = 0; i < n; i++) {
    world.copy(m.matrixWorld)
    if (im.isInstancedMesh) world.multiply((im.getMatrixAt(i, instance), instance))
    given.fill(-2, 0, pos.count)
    for (const r of runs)
      for (let t = r.start; t + 2 < r.end; t += 3) {
        const a = index ? index.getX(t) : t
        const b = index ? index.getX(t + 1) : t + 1
        const c = index ? index.getX(t + 2) : t + 2
        place(a)
        place(b)
        place(c)
        const ax = ndc[a * 2]
        const ay = ndc[a * 2 + 1]
        const bx = ndc[b * 2]
        const by = ndc[b * 2 + 1]
        const cx = ndc[c * 2]
        const cy = ndc[c * 2 + 1]
        if ((ax < -1 && bx < -1 && cx < -1) || (ax > 1 && bx > 1 && cx > 1) || (ay < -1 && by < -1 && cy < -1) || (ay > 1 && by > 1 && cy > 1)) continue
        const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
        // turned over: drawn from its other side than the one mesh is, or turned inside out by where it stands
        let turn = (r.side === FrontSide) !== mirrored
        if (r.side === DoubleSide) turn = area > 0
        // the one mesh's back side is drawn: seen from the light, wound clockwise. Turned the other way, it is not drawn
        // (one seen on its very edge is kept: which way the graphics card rounds it is its own)
        const span = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * Math.max(Math.abs(cx - ax), Math.abs(cy - ay))
        if ((turn ? -area : area) > EDGE * span) continue
        for (const k of turn ? [a, c, b] : [a, b, c]) {
          if (given[k] < 0) {
            given[k] = positions.length / 3
            positions.push(at[k * 3], at[k * 3 + 1], at[k * 3 + 2])
          }
          indices.push(given[k])
        }
      }
  }
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices) }
}
/** How near edge-on a triangle is still kept whichever way it is turned (the sine of the angle, about). */
const EDGE = 1e-3

/** A caster taken in: as it was then (a change of any of it lets it go), and where its triangles are in the one mesh. */
interface Held {
  mesh: Mesh
  geometry: BufferGeometry
  material: Material | Material[]
  /** the versions of what its shape is made of (written over in place: a gate's leaf taken out of the yard's) */
  version: number
  matrix: Float64Array
  /** an instanced one's matrices, and their version when they were last found the same */
  instances: Float32Array | null
  put: number
  count: number
  soup: Soup
  /** where its indices are in the one mesh (-1: not in it yet) */
  from: number
}

/** (-1: nothing in it yet, or no more: a crowd whose shape is still being made) */
const versionOf = (g: BufferGeometry) => (g.attributes.position ? ((g.attributes.position as BufferAttribute).version ?? 0) + (g.index?.version ?? 0) * 1e6 : -1)

/** A caster as it stands now, to tell later whether it has changed. */
type Seen = Omit<Held, 'soup' | 'from'>
function see(m: Mesh): Seen {
  const im = m as InstancedMesh
  return {
    mesh: m,
    geometry: m.geometry,
    material: m.material,
    version: versionOf(m.geometry),
    matrix: Float64Array.from(m.matrixWorld.elements),
    instances: im.isInstancedMesh ? (im.instanceMatrix.array as Float32Array).slice(0, im.count * 16) : null,
    put: im.isInstancedMesh ? im.instanceMatrix.version : 0,
    count: im.isInstancedMesh ? im.count : 1,
  }
}

/** Whether a caster is as it was: the same shape and materials in the same place, to the micrometre. */
function same(s: Seen): boolean {
  const m = s.mesh
  if (m.geometry !== s.geometry || m.material !== s.material || versionOf(m.geometry) !== s.version) return false
  const e = m.matrixWorld.elements
  for (let i = 0; i < 16; i++) if (Math.abs(e[i] - s.matrix[i]) > 1e-6) return false
  const im = m as InstancedMesh
  if (!s.instances) return true
  if (im.count !== s.count) return false
  if (im.instanceMatrix.version === s.put) return true
  const now = im.instanceMatrix.array
  for (let i = 0; i < s.instances.length; i++) if (Math.abs(now[i] - s.instances[i]) > 1e-6) return false
  s.put = im.instanceMatrix.version
  return true
}

function shown(m: Mesh, scene: unknown): boolean {
  if (!m.castShadow) return false
  for (let o: Mesh['parent'] = m; o; o = o.parent) {
    if (!o.visible) return false
    if (o === scene) return true
  }
  return false
}

/** What stands still under a scene, cast as one mesh (above). `look` is called once a frame, before the sun's map is
 *  drawn, with everything that casts there now. */
export class StillCast {
  /** the one mesh: added to the scene once there is something in it */
  readonly mesh: Mesh
  /** whether it is used: off, everything casts on its own (the house's map; a test) */
  on = true
  private held = new Map<Mesh, Held>()
  /** the ones in the one mesh now */
  private taken = new Set<Mesh>()
  /** the casters not taken in, as they were when last looked at, and since when they have stood so */
  private waiting = new Map<Mesh, { seen: Seen; since: number }>()
  /** how long each stands still before it is taken in (again) */
  private patience = new WeakMap<Mesh, number>()
  private light = new Matrix4()
  private lightNow = new Matrix4()
  private looked = -Infinity
  private joined = -Infinity
  /** folded indices in the one mesh */
  private folded = 0
  private stale = false
  /** asked to take in at once all that stands still (`settle`): the looks still to come for it (one that sees what is
   *  there, one that takes in what stands as it did) */
  private hurry = 0

  constructor(private scene: { add(o: Mesh): unknown }) {
    this.mesh = shadowOnly(new Mesh(new BufferGeometry(), new MeshBasicMaterial()))
    this.mesh.name = 'still-sun'
    this.mesh.matrixAutoUpdate = false
    const test = this.mesh.intersectsFrustum.bind(this.mesh)
    this.mesh.intersectsFrustum = (f) => this.using() && test(f)
  }

  /** Whether the one mesh is drawn now, and what is in it is not on its own. */
  using() {
    return this.on && sunCopies.on && this.taken.size > 0
  }

  /** Whether a caster is drawn through the one mesh (and not on its own). */
  holds(m: Mesh) {
    return this.taken.has(m) && this.using()
  }

  /** ?debug and the tests: how many casters are in it, and the triangles they draw there. */
  stats() {
    return { casters: this.taken.size, triangles: ((this.mesh.geometry.index?.count ?? 0) - this.folded) / 3, waiting: this.waiting.size }
  }

  /** Lets everything go: each casts on its own until it is taken in again. */
  reset() {
    this.held.clear()
    this.taken.clear()
    this.waiting.clear()
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.geometry = new BufferGeometry()
    this.folded = 0
    this.stale = false
  }

  /** Behind a curtain, where a long frame is not seen: everything that stands as it stood a frame before is taken in at
   *  once, with nothing waited for, by the second look from now (`settling` until then). */
  settle() {
    this.hurry = 2
  }

  /** Whether it is still taking in what `settle` asked for. */
  get settling() {
    return this.hurry > 0
  }

  dispose() {
    this.reset()
    ;(this.mesh.material as Material).dispose()
  }

  /**
   * Once a frame, everything's place final and the sun's map not yet drawn: lets go of what changed, takes in a little of
   * what has stood still. `casters`: what casts in the scene (a mesh is one, a bone is not); `camera`: the sun's shadow
   * camera. Returns whether the map must be drawn again (something let go of: it may cast otherwise now).
   */
  look(casters: readonly object[], camera: OrthographicCamera, now = performance.now()): boolean {
    if (!this.on || !sunCopies.on) {
      this.hurry = 0
      return false
    }
    this.lightNow.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (!this.lightNow.equals(this.light)) {
      // another map's box: everything is taken in again for it
      this.light.copy(this.lightNow)
      const had = this.taken.size > 0
      this.reset()
      return had
    }
    let gone = false
    for (const h of this.held.values()) {
      if (shown(h.mesh, this.scene) && same(h)) continue
      this.held.delete(h.mesh)
      const m = h.mesh
      // (its shape changed, not its place: a lighter copy made, no reason to wait longer)
      if (m.geometry === h.geometry) this.patience.set(m, Math.min(STILL_MOST, 2 * (this.patience.get(m) ?? STILL_FOR)))
      if (this.taken.delete(m)) {
        this.fold(h)
        gone = true
      }
    }
    if (this.hurry || now - this.looked >= LOOK_EVERY) {
      this.looked = now
      this.lookAtTheRest(casters, now)
    }
    this.takeIn(now)
    return gone
  }

  private lookAtTheRest(casters: readonly object[], now: number) {
    const here = new Set<Mesh>()
    for (const o of casters) {
      const m = o as Mesh
      if (!m.isMesh || m === this.mesh || this.held.has(m) || !shown(m, this.scene) || !m.frustumCulled || !takeable(m) || own(m)) continue
      const im = m as InstancedMesh
      if ((im.isInstancedMesh && im.count === 0) || !m.geometry.attributes.position) continue
      here.add(m)
      const w = this.waiting.get(m)
      if (!w || !same(w.seen)) this.waiting.set(m, { seen: see(m), since: now })
    }
    for (const m of this.waiting.keys()) if (!here.has(m)) this.waiting.delete(m)
  }

  /** Takes in the ones that have stood still long enough, a few thousand vertices a frame, then makes the one mesh. */
  private takeIn(now: number) {
    const all = this.hurry > 0
    let work = 0
    let more = false
    for (const [m, w] of this.waiting) {
      // (in a hurry: whatever stood as it does now a frame ago)
      if (all ? now <= w.since : now - w.since < (this.patience.get(m) ?? STILL_FOR)) continue
      if (!all && work >= A_FRAME) {
        more = true
        break
      }
      if (!shown(m, this.scene) || !same(w.seen)) {
        w.seen = see(m)
        w.since = now
        continue
      }
      this.waiting.delete(m)
      this.held.set(m, { ...w.seen, soup: soupOf(m, this.light), from: -1 })
      this.stale = true
      work += (m.geometry.index?.count ?? m.geometry.attributes.position.count) * w.seen.count
    }
    if (all) {
      if (--this.hurry === 0 && this.stale) this.join(now)
      return
    }
    if (more || work > 0 || now - this.joined < JOIN_EVERY) return
    if (this.stale || this.folded > 0.05 * (this.mesh.geometry.index?.count ?? 0)) this.join(now)
  }

  /** The one mesh, made of everything held. */
  private join(now: number) {
    let vertices = 0
    let count = 0
    for (const h of this.held.values()) {
      vertices += h.soup.positions.length / 3
      count += h.soup.indices.length
    }
    const positions = new Float32Array(vertices * 3)
    const indices = new Uint32Array(count)
    let pv = 0
    let pi = 0
    this.taken.clear()
    for (const h of this.held.values()) {
      positions.set(h.soup.positions, pv * 3)
      h.from = pi
      const from = h.soup.indices
      for (let i = 0; i < from.length; i++) indices[pi++] = from[i] + pv
      pv += h.soup.positions.length / 3
      this.taken.add(h.mesh)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(positions, 3))
    g.setIndex(new BufferAttribute(indices, 1))
    // (it is in the sun's box: everything beside it is left out)
    g.boundingSphere = new Sphere(new Vector3(), 1e4)
    this.mesh.geometry.dispose()
    this.mesh.geometry = g
    if (!this.mesh.parent) this.scene.add(this.mesh)
    this.folded = 0
    this.stale = false
    this.joined = now
  }

  /** A caster's triangles in the one mesh folded to a point: nothing drawn. */
  private fold(h: Held) {
    const index = this.mesh.geometry.index
    const n = h.soup.indices.length
    if (!index || h.from < 0 || !n) return
    ;(index.array as Uint32Array).fill(0, h.from, h.from + n)
    index.addUpdateRange(h.from, n)
    index.needsUpdate = true
    this.folded += n
  }
}

/** Your own body: it stands still only until you move. */
function own(m: Mesh): boolean {
  for (let o: Mesh['parent'] = m; o; o = o.parent) if (o.userData.sun === 'room') return true
  return false
}
