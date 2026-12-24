import { BufferAttribute, BufferGeometry, type InstancedBufferAttribute, type InterleavedBufferAttribute } from 'three'
import { MeshoptSimplifier } from 'meshoptimizer/simplifier'
import { SUN_SHADOW } from '../../data/layout'
import { FINEST_SHADOW_MAP } from '../profile'
import { A_DRAW, made, making, type Kind, type Made, type Shape } from './lodMake'

export { A_DRAW, SHADE, STEPS, within } from './lodMake'

// Lighter copies of a part (the budget engine; CLAUDE.md, "Quality first"): the same vertices and every attribute
// shared — colour, tint masks, normals — only fewer triangles, made by meshoptimizer's simplifier (MIT). Each copy
// knows how far any surface of it moved (`error`, in the part's own units): measured against the whole part both ways
// (`within`), as the simplifier's own estimate can run short of it.
//
// For the camera, a copy is drawn only where that is under half a pixel on the screen (`farEnough`): detail the screen
// cannot show is not drawn, and nothing a player can see changes. Up close the part is always drawn whole. A copy is
// one instanced draw shared by every instance of its part that is far enough for it, so whether it is worth a draw is
// judged across the crowd, render by render (`worthDrawing`): a hundred fruits of 150 triangles each are worth a copy,
// a single one is not.
//
// For the sun, a caster may be drawn into its shadow map from a copy that moved no surface by more than half a texel of
// that map (`sunEnough`): its shape only (depth is all the map keeps), and chosen by the sun alone — the map is kept
// between frames while nothing in it moves, so what is drawn into it never changes with the camera.

/** A lighter copy of a part's geometry. */
export interface Lod {
  geometry: BufferGeometry
  /** how far any surface moved, at most, in the part's own units */
  error: number
  triangles: number
}

/** Parts lighter than this get no copies at all: whatever a copy would save on each of them, it would need hundreds of
 *  them far off to be worth its draw. */
export const LOD_SMALLEST = 32
/** Under this many pixels on the screen, a surface moved is not seen. */
export const HALF_PIXEL = 0.5
let ready: Promise<void> | null = null
/** The simplifier, loaded once (its WebAssembly is inside the module). */
export const lodReady = () => (ready ??= MeshoptSimplifier.ready)
let loaded = false
void lodReady().then(() => (loaded = true))
/** Whether the simplifier has loaded (copies can be made now). */
export const lodLoaded = () => loaded

/** Each geometry's copies, as handed out: its own geometries, drawing its own attributes. */
const cache: Record<Kind, WeakMap<BufferGeometry, Lod[]>> = { far: new WeakMap(), sun: new WeakMap() }

/** What a making found for one copy: the triangles it keeps (one index, shared by the copies of every geometry made from
 *  the same content), how far it moved, and how many triangles. */
interface Found {
  index: BufferAttribute
  error: number
  triangles: number
}

/**
 * What the makings found, by what they read (`contentOf`: the shape, and for the camera's copies its light and colour,
 * hashed): a model built again — each visit to a map builds its crowds anew, the market's goods are built again when
 * their casting is switched — gets its copies at once, the very ones it had, with nothing made again. The models are a
 * fixed set, so this stays small (both maps, the farm at its fullest: about 300,000 indices); it is bounded all the
 * same (`FOUND_MOST` indices, the longest unused let go first).
 */
const found = new Map<string, Found[]>()
const FOUND_MOST = 2_000_000

function remember(key: string, f: Found[]) {
  found.set(key, f)
  for (const c of f) copyTime.indices += c.index.count
  for (const [k, old] of found) {
    if (copyTime.indices <= FOUND_MOST || k === key) break
    found.delete(k)
    for (const c of old) copyTime.indices -= c.index.count
  }
}

function recall(key: string): Found[] | undefined {
  const f = found.get(key)
  if (f) {
    // the last used goes last: the first to be let go is the longest unused
    found.delete(key)
    found.set(key, f)
  }
  return f
}

/** Copies being made, and the time the page's own thread spent on them since it loaded (ms), of how many geometries, how many
 *  geometries had them at once from what was found before (`reused`), how many the worker made (`away`), and the
 *  indices of all that was found, kept (`__home.copies` with ?debug). They are made in a worker, or a step at a time in
 *  the page's idle time (`later`), never while a map loads: until its copies are made a part is drawn whole. */
export const copyTime = { ms: 0, geometries: 0, reused: 0, away: 0, pending: 0, indices: 0 }

/** The lighter copies of a geometry for the camera, finest first (none for a light one), made now: once, then kept.
 *  Call after `lodReady()` has resolved. */
export function lodsOf(g: BufferGeometry): Lod[] {
  const known = cache.far.get(g)
  if (known) return known
  const line = simplerOf(g)
  return line.length ? withSimpler(g, line, [finish(g, 'far'), ...line.map((s) => lodsOf(s.geometry))]) : finish(g, 'far')
}

/** The same thing made again with less in it, by whoever makes it (a head without its lashes, a shoe without its laces),
 *  one or several, each with less than the one before: `error` is how far each is from the whole thing at most. From
 *  where that is under half a pixel it is drawn, and copies made from it further off. The simplifier only moves what is
 *  there: it cannot leave a button out. */
const simpler = new WeakMap<BufferGeometry, Twin[]>()
export const giveSimpler = (g: BufferGeometry, ...line: Twin[]) => void simpler.set(g, line)
export const simplerOf = (g: BufferGeometry): Twin[] => simpler.get(g) ?? []

/** A geometry's copies with its simpler ones between them (`copies`: its own, then each simpler one's): its own while
 *  they are nearer to it than the first simpler one, then that one and its copies, each as far off as both together,
 *  until the next; and only where it is lighter. */
function withSimpler(g: BufferGeometry, line: Twin[], copies: Lod[][]): Lod[] {
  const out: Lod[] = []
  copies.forEach((own, i) => {
    const from = i ? line[i - 1] : null
    const at = from?.error ?? 0
    const until = line[i]?.error ?? Infinity
    const all = [...(from ? [{ geometry: from.geometry, error: 0, triangles: from.geometry.index!.count / 3 }] : []), ...own]
    for (const c of all) if (c.error + at < until && c.triangles < (out.at(-1)?.triangles ?? g.index!.count / 3)) out.push({ ...c, error: c.error + at })
  })
  cache.far.set(g, out)
  return out
}

/** A geometry's copies for the camera given by hand, where its maker knows a lighter shape the simplifier does not find
 *  (a softly rounded box: its plain box, a bevel away; the simplifier keeps the bevel for its light). Kept as the made
 *  ones are and drawn by the same rule: each only where its `error` is under half a pixel (`farEnough`), so `error` is
 *  the most the copy differs by, its light too. Given before anything asks for the geometry's copies. */
export function giveLods(g: BufferGeometry, copies: Lod[]) {
  cache.far.set(g, copies)
}

/** Frees what a geometry's own copies hold on the graphics card, as the geometry itself is let go of (`dispose`). */
export function disposeCopies(g: BufferGeometry) {
  for (const kind of ['far', 'sun'] as const) for (const c of cache[kind].get(g) ?? []) c.geometry.dispose()
}

/** A shape's plain twin, for those who know one (a softly rounded box's plain box: src/scene/Furnishings.tsx): the same
 *  thing a few triangles light, and how far it is from it at most, its light too. Made when it is first asked for: for a
 *  copy given by hand (`giveLods`), or merged with others' for the far copy of what is merged (src/lib/batch.ts). */
export interface Twin {
  geometry: BufferGeometry
  error: number
}
const twins = new WeakMap<BufferGeometry, () => Twin>()
export const giveTwin = (g: BufferGeometry, make: () => Twin) => void twins.set(g, make)
export const twinOf = (g: BufferGeometry): Twin | null => twins.get(g)?.() ?? null

/** The same, made a step at a time in idle time (`later`); `then` gets them once made (at once if they are known). */
export function lodsLater(g: BufferGeometry, then: (lods: Lod[]) => void) {
  const known = cache.far.get(g)
  const line = simplerOf(g)
  if (known) return then(known)
  if (!line.length) return later(g, 'far', then)
  // the copies of each, one after another, then all of them as one line
  const got: Lod[][] = []
  const next = (own: Lod[]) => {
    got.push(own)
    if (got.length > line.length) then(withSimpler(g, line, got))
    else lodsLater(line[got.length - 1].geometry, next)
  }
  later(g, 'far', next)
}

/** What a making reads of a geometry (`read`), and the key of what it finds (`contentOf`). */
interface Content extends Shape {
  key: string
}

/** Everything a making of `kind` reads of `g`, and its key: none where it makes nothing (no index, too light). */
function read(g: BufferGeometry, kind: Kind): Content | null {
  const src = source(g)
  if (!src || src.triangles < LOD_SMALLEST) return null
  // the shading kept too, not only the shape: a vertex's normal and colours weigh in the error (SHADE), so a bumpy or
  // patterned part (the corn's kernels) is simplified only as far as its light and colour stay as they were (the sun's
  // map keeps depth only: the shape alone)
  const { attributes, stride } = kind === 'far' ? shading(g, src.positions.length / 3) : { attributes: null, stride: 0 }
  if (!g.boundingSphere) g.computeBoundingSphere()
  const radius = g.boundingSphere!.radius
  return { ...src, attributes, stride, radius, key: contentOf(kind, src.positions, src.indices, attributes, stride, radius) }
}

/** The key of what a making finds: its kind and every number it reads — the lengths, the part's size, and two
 *  independent 32-bit hashes (FNV-1a and murmur3) of every word of the positions, the indices and the shading. */
function contentOf(kind: Kind, positions: Float32Array, indices: Uint32Array, attributes: Float32Array | null, stride: number, radius: number): string {
  let a = 0x811c9dc5
  let b = 0x9747b28c
  for (const array of attributes ? [positions, indices, attributes] : [positions, indices]) {
    const words = new Uint32Array(array.buffer, array.byteOffset, array.length)
    for (let i = 0; i < words.length; i++) {
      const w = words[i]
      a = Math.imul(a ^ w, 0x01000193)
      let k = Math.imul(w, 0xcc9e2d51)
      k = Math.imul((k << 15) | (k >>> 17), 0x1b873593)
      b ^= k
      b = (Math.imul((b << 13) | (b >>> 19), 5) + 0xe6546b64) | 0
    }
  }
  b ^= b >>> 16
  b = Math.imul(b, 0x85ebca6b)
  b ^= b >>> 13
  b = Math.imul(b, 0xc2b2ae35)
  b ^= b >>> 16
  return `${kind} ${positions.length} ${indices.length} ${attributes?.length ?? 0} ${stride} ${radius} ${(a >>> 0).toString(36)} ${(b >>> 0).toString(36)}`
}

/** The geometry's positions and indices as the simplifier takes them (none: it cannot be simplified). */
function source(g: BufferGeometry) {
  const pos = g.getAttribute('position')
  const index = g.index
  if (!index || !pos || pos.itemSize !== 3) return null
  let positions: Float32Array
  if (pos.array instanceof Float32Array && !pos.normalized && !('isInterleavedBufferAttribute' in pos)) positions = pos.array
  else {
    // quantized or interleaved (a model file's): read as three reads it
    positions = new Float32Array(pos.count * 3)
    for (let v = 0; v < pos.count; v++) {
      positions[v * 3] = pos.getX(v)
      positions[v * 3 + 1] = pos.getY(v)
      positions[v * 3 + 2] = pos.getZ(v)
    }
  }
  return { positions, indices: Uint32Array.from(index.array as ArrayLike<number>), triangles: index.count / 3 }
}

/** A copy of `g` drawing `kept`: every attribute shared, only the index its own. */
function copyOf(g: BufferGeometry, kept: BufferAttribute): BufferGeometry {
  const lod = new BufferGeometry()
  for (const [name, a] of Object.entries(g.attributes)) lod.setAttribute(name, a)
  lod.setIndex(kept)
  if (!g.boundingSphere) g.computeBoundingSphere()
  if (!g.boundingBox) g.computeBoundingBox()
  lod.boundingSphere = g.boundingSphere
  lod.boundingBox = g.boundingBox
  return lod
}

/** What a making found, as every geometry of that content draws it: each copy's index made once. */
const foundOf = (m: Made[]): Found[] => m.map((c) => ({ index: new BufferAttribute(c.index, 1), error: c.error, triangles: c.triangles }))

/** The copies of `g` from what a making found (for it, or for a geometry of the same content). */
const copiesOf = (g: BufferGeometry, f: Found[]): Lod[] => f.map((c) => ({ geometry: copyOf(g, c.index), error: c.error, triangles: c.triangles }))

/** Everything a part's vertices carry but where they are, side by side for the simplifier (none: positions only): its
 *  normals, and all that makes its colour — the kit's two colours, the mask between them (`pattern`: the kernels on a
 *  cob, the seeds on a berry), the instance colour's mask (`tint`), the surface's amount — each light or colour. */
function shading(g: BufferGeometry, n: number): { attributes: Float32Array | null; stride: number } {
  // (per vertex only: an instance's own attribute, a mesh's second instance colour, is not the part's; a model loaded
  // from a file keeps its normals interleaved with padding, read as three reads them)
  const perVertex = (a: BufferAttribute | InterleavedBufferAttribute) =>
    'isInterleavedBufferAttribute' in a ? !('isInstancedInterleavedBuffer' in a.data) : !(a as InstancedBufferAttribute).isInstancedBufferAttribute
  const parts = Object.entries(g.attributes)
    .filter(([name, a]) => name !== 'position' && perVertex(a) && a.count === n)
    .map(([, a]) => a)
  if (!parts.length) return { attributes: null, stride: 0 }
  const stride = parts.reduce((t, a) => t + Math.min(4, a.itemSize), 0)
  const attributes = new Float32Array(n * stride)
  let o = 0
  for (const a of parts) {
    const size = Math.min(4, a.itemSize)
    for (let v = 0; v < n; v++) for (let c = 0; c < size; c++) attributes[v * stride + o + c] = a.getComponent(v, c)
    o += size
  }
  return { attributes, stride }
}

/** Whether a copy that moved surfaces by `error` (scaled by `scale`) is under half a pixel at `distance`, for a view
 *  of `pixels` pixels a unit at distance one (the drawing buffer's height over 2·tan(fov/2)). */
export const farEnough = (error: number, scale: number, distance: number, pixels: number) => distance > 0 && (error * scale * pixels) / distance < HALF_PIXEL

/** An eye a render is drawn for: where it is, and how many pixels a unit is at distance one. */
export interface FarEye {
  x: number
  y: number
  z: number
  pixels: number
  /** how far (m) the haze lets anything show: past it less than a step of the screen's own colours is left (`hazeEnd`);
   *  left out: there is no haze */
  haze?: number
}

/** How far (m) a thing shows through a fog of this density (FogExp2: e^−(density·d)² of its colour is left): past it
 *  less than one of the screen's 255 steps. */
export const hazeEnd = (density: number) => (density > 1e-9 ? Math.sqrt(Math.log(255)) / density : Infinity)

/** The eye of the render being drawn now, for the lighter copies of a model loaded from a file (src/lib/sculpt/sun.ts,
 *  `farFromCopies`): the crowds' eye (src/lib/visibility/pass.ts), set as the game's camera begins a render with the
 *  copies on, and none in any other render. */
export const farEye: { view: FarEye | null } = { view: null }

/** The coarsest of a loaded model's copies (finest first) under half a pixel for `eye`, for a mesh whose bounding sphere
 *  (`center`, `radius`: in the world) and largest scale are given: its surface is nowhere nearer the eye than the sphere
 *  is. -1: none (the mesh whole). */
export function farCopy(copies: readonly { error: number }[], scale: number, x: number, y: number, z: number, radius: number, eye: FarEye): number {
  const d = Math.hypot(x - eye.x, y - eye.y, z - eye.z) - radius
  for (let c = copies.length - 1; c >= 0; c--) if (farEnough(copies[c].error, scale, d, eye.pixels)) return c
  return -1
}

/**
 * Which copy the instances of a part are drawn with this render, judged across the crowd. `wanted[l]`: how many in
 * view may be drawn with copy l at the coarsest (0: the part whole; each also looks the same with any finer copy);
 * `triangles[l]`: what one instance draws with copy l. A copy is a draw of its own shared by all its instances, so it
 * is drawn only where it saves at least A_DRAW triangles over drawing them with the next finer copy — or where
 * nothing finer is wanted at all, so that it is the part's only draw. Those it does not take go to the next finer one.
 * `use[l]` is set to the copy the instances wanting l are drawn with (≤ l: never coarser than what they may be).
 */
export function worthDrawing(wanted: ArrayLike<number>, triangles: ArrayLike<number>, levels: number, use: Uint8Array) {
  // the instances wanting a finer copy than the one looked at
  let finer = 0
  for (let l = 0; l < levels; l++) finer += wanted[l]
  // the instances carried down from coarser copies not drawn, and the coarsest copy whose instances are carried
  let carried = 0
  let top = levels
  for (let l = levels; l >= 1; l--) {
    const count = wanted[l] + carried
    if (count > 0 && (finer === 0 || count * (triangles[l - 1] - triangles[l]) >= A_DRAW)) {
      for (let m = l; m <= top; m++) use[m] = l
      carried = 0
      top = l - 1
    } else carried = count
    finer -= wanted[l - 1]
  }
  for (let m = 0; m <= top; m++) use[m] = 0
}

// ───────────────────────────── the sun's copies ─────────────────────────────

/** A texel of the sun's shadow map, in metres, where it is finest: the sun's shadow camera sees ±SUN_SHADOW.half
 *  (src/scene/Lighting.tsx), drawn with the most texels any device and tier give it (src/lib/profile.ts). */
export const SUN_TEXEL = (2 * SUN_SHADOW.half) / FINEST_SHADOW_MAP
/** The copies made of each caster for the sun, each the most it may move in its own units: half a texel for a part
 *  drawn at its own size, a half and a quarter of that for parts drawn twice and four times as big. */
const SUN_STEPS = [1, 0.5, 0.25].map((k) => (SUN_TEXEL / 2) * k).reverse()

/**
 * The lighter copies of a geometry for the sun's map, finest first: its shape only — where two vertices share a place
 * (a seam in the colours or the normals) they are one for it, as depth is all the map keeps — and its open edges where
 * they are. The simplifier's own estimate of how far a shape moved runs short when only the shape counts (measured: a
 * lamp's iron moved twice what it said), so each copy is measured against the whole part both ways (`within`) and kept
 * only if it holds: its `error` is what was measured, not estimated. Made once, then kept; call after `lodReady()`.
 */
export function sunLodsOf(g: BufferGeometry): Lod[] {
  return cache.sun.get(g) ?? finish(g, 'sun')
}

/** The same, made a step at a time in idle time (`later`); `then` gets them once made (at once if they are known). */
export function sunLodsLater(g: BufferGeometry, then: (lods: Lod[]) => void) {
  const known = cache.sun.get(g)
  if (known) then(known)
  else later(g, 'sun', then)
}

// ───────────────────────────── made off the page's thread ─────────────────────────────
//
// A making can take a tenth of a second on its own, and a map has hundreds: they are made in a worker (./lodWorker.ts),
// one at a time, while the page draws. What is left to the page is reading a geometry and handing it what was found, in
// its idle time. With no worker (a browser that has none, its file not loaded, one that failed or never answered) the
// page makes them itself, a step at a time in its idle time: the very same makings, so the very same copies.

/** A geometry whose copies of one kind are asked for: its content read and its making started once it comes to the
 *  front of the queue (null until then: nothing is read while a map loads). */
interface Job {
  g: BufferGeometry
  kind: Kind
  done: ((lods: Lod[]) => void)[]
  content: Content | null
  /** its number in the worker, while it is made there */
  away: number | null
  /** what the worker found */
  back: Made[] | null
  /** its making on the page */
  making: Generator<void, Made[]> | null
}
/** The geometries whose copies are being made, in turn. */
const queue: Job[] = []
/** The most a slice of idle time is used for (ms) when the page gives no deadline of its own. */
const SLICE = 6
let pumping = false
/** Held while a map loads (src/scene/ViewPass.tsx): the copies are made once it can be played, never on its way. */
let held = false
const waiting: (() => void)[] = []

/** Holds the making of copies (while a map loads), or lets it go on. */
export function holdCopies(on: boolean) {
  held = on
  if (!on) pump()
}

/** The first step of a making: reads the geometry. Nothing to make (too light, no index): no copies. Its content seen
 *  before: what was found then (`reused`). Else what it read, for the making. */
function start(g: BufferGeometry, kind: Kind): { found: Found[]; reused: boolean } | { content: Content } {
  const c = read(g, kind)
  if (!c) return { found: [], reused: false }
  const known = recall(c.key)
  return known ? { found: known, reused: true } : { content: c }
}

/** What a making found, kept for every geometry of that content. */
function keep(key: string, m: Made[]): Found[] {
  const f = foundOf(m)
  remember(key, f)
  return f
}

/** Hands a geometry its copies, from what was found (`reused`: found for another geometry of the same content). */
function settle(g: BufferGeometry, kind: Kind, f: Found[], reused: boolean): Lod[] {
  const lods = copiesOf(g, f)
  cache[kind].set(g, lods)
  if (reused) copyTime.reused++
  else copyTime.geometries++
  return lods
}

/** Makes a geometry's copies now, to the end (or has them from what was found before). */
function finish(g: BufferGeometry, kind: Kind): Lod[] {
  const t0 = performance.now()
  const s = start(g, kind)
  if ('found' in s) {
    copyTime.ms += performance.now() - t0
    return settle(g, kind, s.found, s.reused)
  }
  const f = keep(s.content.key, made(making(kind, s.content, SUN_STEPS)))
  copyTime.ms += performance.now() - t0
  return settle(g, kind, f, false)
}

/** Queues a making for idle time (one geometry's twice asked for is made once). */
function later(g: BufferGeometry, kind: Kind, then: (lods: Lod[]) => void) {
  const same = queue.find((q) => q.g === g && q.kind === kind)
  if (same) {
    same.done.push(then)
    return
  }
  queue.push({ g, kind, done: [then], content: null, away: null, back: null, making: null })
  copyTime.pending = queue.length
  pump()
}

/** The job at the front of the queue is done: its geometry gets its copies, and those who asked. */
function complete(job: Job, f: Found[], reused: boolean) {
  queue.shift()
  const lods = settle(job.g, job.kind, f, reused)
  for (const then of job.done) then(lods)
}

/** One step of the making at the front of the queue; `here`: on the page, whatever the worker is doing. Whether there is
 *  more to do now (not while the worker makes it). */
function step(here: boolean): boolean {
  const job = queue[0]
  if (!job.content) {
    // its first step: what it reads, and what was found for that before (a model built again: its copies at once)
    const s = start(job.g, job.kind)
    if ('found' in s) complete(job, s.found, s.reused)
    else job.content = s.content
    return true
  }
  if (job.back) {
    complete(job, keep(job.content.key, job.back), false)
    return true
  }
  if (!job.making) {
    if (!here && (job.away !== null || send(job))) return false
    // (an answer still to come from the worker is let go of)
    job.away = null
    job.making = making(job.kind, job.content, SUN_STEPS)
  }
  const next = job.making.next()
  if (next.done) complete(job, keep(job.content.key, next.value), false)
  return true
}

/** Steps until the queue is empty, the worker has the next, or until `until` (performance.now()). */
function work(until: number, here = false) {
  const t0 = performance.now()
  while (queue.length && step(here)) if (performance.now() >= until) break
  copyTime.ms += performance.now() - t0
  copyTime.pending = queue.length
  if (!queue.length) waiting.splice(0).forEach((resolve) => resolve())
}

/** What the page and the worker say to one another. */
export interface Ask {
  id: number
  kind: Kind
  shape: Shape
  sunSteps: readonly number[]
}
export type Answer = { id: number; made: Made[] } | { id: number; failed: string }

/** The worker the copies are made in: started with the first, none where there is none to be had. */
let worker: Worker | null | undefined
let asked = 0
/** How long an answer is waited for (ms), twice over, before the page makes them itself from then on: a making takes a
 *  fraction of a second, on the slowest phone a few. Twice: a phone put away stops the worker and this clock, and on its
 *  return the clock may ring first, with the answer on its way. */
const ANSWER = 8_000

function startWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null
  try {
    const w = new Worker(new URL('./lodWorker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<Answer>) => {
      const job = queue[0]
      if (!job || job.away !== e.data.id) return
      if ('failed' in e.data) return noWorker(e.data.failed)
      job.away = null
      job.back = e.data.made
      copyTime.away++
      pump()
    }
    w.onerror = (e) => noWorker(e.message)
    return w
  } catch (e) {
    console.warn('[copies] no worker', e)
    return null
  }
}

/** The worker let go of: the page goes on with the makings itself. */
function noWorker(why: string) {
  if (!worker) return
  console.warn('[copies] made on the page from now on:', why)
  worker.terminate()
  worker = null
  if (queue[0]) queue[0].away = null
  pump()
}

/** Hands a making to the worker: whether there is one. */
function send(job: Job): boolean {
  if (worker === undefined) worker = startWorker()
  if (!worker) return false
  const id = ++asked
  const { positions, indices, triangles, attributes, stride, radius } = job.content!
  job.away = id
  // (what is sent is copied, the whole buffer under it: a model file's positions may be a small part of a big one)
  const own = positions.byteLength === positions.buffer.byteLength ? positions : positions.slice()
  worker.postMessage({ id, kind: job.kind, shape: { positions: own, indices, triangles, attributes, stride, radius }, sunSteps: SUN_STEPS } satisfies Ask)
  const wait = (then: () => void) => setTimeout(() => job.away === id && then(), ANSWER)
  wait(() => wait(() => noWorker('no answer')))
  return true
}

function pump() {
  if (pumping || held || !queue.length || queue[0].away !== null) return
  pumping = true
  const run = (deadline?: IdleDeadline) => {
    pumping = false
    if (held) return
    work(performance.now() + (deadline && !deadline.didTimeout ? Math.max(1, deadline.timeRemaining()) : SLICE))
    pump()
  }
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 100 })
  else setTimeout(run, 0)
}

/** Resolves once every copy asked for is made (for tests). */
export const copiesMade = () => (queue.length ? new Promise<void>((resolve) => waiting.push(resolve)) : Promise.resolve())

/** Makes every copy asked for now, unless a map is loading (for tests, `__home.copiesNow` with ?debug: the same copies the
 *  idle time would make, without waiting for it — a page drawn in software at a few frames a second has little). */
export function makeCopiesNow() {
  if (!held) work(Infinity, true)
}

/** Whether a copy that moved surfaces by `error` (scaled by `scale`) stays inside half a texel of the sun's map: its
 *  shadow is the same, to the texel (and well inside what the shadow's bias takes up: Lighting.tsx). */
export const sunEnough = (error: number, scale: number) => error * scale <= SUN_TEXEL / 2
