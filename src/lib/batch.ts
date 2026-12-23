import { BufferGeometry, Float32BufferAttribute, Matrix4, Mesh, Vector3, type BufferAttribute, type Color, type Material, type MeshStandardMaterial, type Object3D } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createContext } from 'react'
import { A_DRAW, disposeCopies, giveLods, lodReady, sunEnough, sunLodsLater, twinOf } from './sculpt/lod'
import { byShape, farFromCopies, shadowOnly, shadowSideOf } from './sculpt/sun'

// Draw-call diet. The placeholder rooms are hundreds of small meshes; every one costs CPU time in the colour
// pass, the sun-shadow pass and the AO pass. Merging the ones that never move, grouped by identical look and by
// quarter of the house, turns ~700 draws into a few dozen without changing a pixel. Where the drawing pass leaves
// nothing out of the sun's map by room (the farm: src/lib/visibility), what casts is drawn into it merged further
// (`sunAsOne`): the map keeps depth only, so one mesh for each drawing-pass cell and side drawn, whatever its looks — a
// shed of a dozen colours is one draw there, not a dozen — drawn only into shadow maps, from its copy within half a
// texel (src/lib/sculpt/sun.ts). There the camera's draws are merged further too (`coloursAsOne`): looks that differ
// only in their colour are one mesh, each vertex carrying its own; a look of few triangles is one mesh, not one a
// quarter (a draw costs more than it would leave out); and a merged mesh far enough that its boxes' soft bevels are
// under half a pixel is drawn from their plain twins (src/lib/sculpt/lod.ts, `twinOf`).

const tmp = new Matrix4()
const centre = new Vector3()

function signature(m: MeshStandardMaterial, coloured: boolean): string {
  const id = (t: { uuid: string } | null) => t?.uuid ?? ''
  return [
    coloured ? '' : m.color.getHexString(),
    m.emissive.getHexString(),
    m.emissiveIntensity,
    m.roughness,
    m.metalness,
    m.envMapIntensity,
    id(m.map),
    id(m.normalMap),
    id(m.roughnessMap),
    m.normalScale.x,
    m.side,
    m.polygonOffset ? `${m.polygonOffsetFactor}/${m.polygonOffsetUnits}` : '',
    m.flatShading ? 'flat' : '',
  ].join('|')
}

function underNoBatch(o: Object3D, root: Object3D): boolean {
  for (let p: Object3D | null = o; p && p !== root.parent; p = p.parent) if (p.userData.noBatch) return true
  return false
}

/** What the drawing pass makes of a mesh (src/lib/visibility: `userData.cell`, 'always' or 'outside'), when a group
 *  inside the batch says so: it travels with the geometry into its merged mesh. */
function cellUnder(o: Object3D, root: Object3D): string {
  for (let p: Object3D | null = o; p && p !== root; p = p.parent) if (typeof p.userData.cell === 'string') return p.userData.cell
  return ''
}

/** The part a mesh belongs to (`userData.part`: a piece of furniture and what stands on it, a stretch of wall), which
 *  can be drawn on its own instead of merged, if any. */
function partUnder(o: Object3D, root: Object3D): string {
  for (let p: Object3D | null = o; p && p !== root; p = p.parent) if (typeof p.userData.part === 'string') return p.userData.part
  return ''
}

/** A shape with an index (its vertices in their order when it has none), its own copy: what may be drawn from a copy. */
function indexed(g: BufferGeometry): BufferGeometry {
  const out = g.clone()
  if (!out.index) out.setIndex(Array.from({ length: out.getAttribute('position').count }, (_, i) => i))
  return out
}

const trianglesOf = (g: BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3

/** Whether every triangle of a copy lies in one part (or in none): a part folded away then leaves nothing stretched. */
function keepsParts(copy: BufferGeometry, parts: readonly { from: number; to: number }[]): boolean {
  const index = copy.index!
  const partAt = (v: number) => parts.findIndex((p) => v >= p.from && v < p.to)
  for (let i = 0; parts.length && i < index.count; i += 3) {
    const p = partAt(index.getX(i))
    if (partAt(index.getX(i + 1)) !== p || partAt(index.getX(i + 2)) !== p) return false
  }
  return true
}

interface Bucket {
  material: MeshStandardMaterial
  cast: boolean
  receive: boolean
  cell: string
  /** the quarter of the root it lies in */
  quarter: string
  geometries: BufferGeometry[]
  /** each geometry's part (or ''), whether it casts, its colour, and its plain twin where it has one */
  parts: string[]
  casts: boolean[]
  colours: Color[]
  twins: ({ geometry: BufferGeometry; error: number } | null)[]
}

export interface Batch {
  /** Show the merged meshes (originals hidden) or the originals (merged hidden). */
  setMerged(on: boolean): void
  /** Draws these parts (`userData.part`) on their own, as they are now, and the rest merged: their triangles in the
   *  merged meshes are folded to a point (nothing drawn) and their own meshes shown — cheap: only the parts that
   *  change are touched. */
  exclude(parts: ReadonlySet<string>): void
  dispose(): void
}

/**
 * Merges every static, opaque `MeshStandardMaterial` mesh under `root` into a handful of meshes. The originals
 * stay in the tree, so React keeps owning them; `setMerged(false)` swaps them back in (the walls need that for
 * the see-through dollhouse view). Merged meshes get their own material copies, so anything that animates the
 * originals' materials cannot leak into them.
 * Anything under a group with `userData.noBatch` is left alone (replaceable models, things that move).
 * `sunAsOne`: what casts is drawn into the sun's map by one mesh a cell and side; `coloursAsOne`: looks that differ only
 * in colour are one mesh, light ones not cut in quarters, far ones drawn from plain twins (above).
 */
export function batchStatic(root: Object3D, { sunAsOne = false, coloursAsOne = false }: { sunAsOne?: boolean; coloursAsOne?: boolean } = {}): Batch {
  root.updateWorldMatrix(true, true)
  const toLocal = root.matrixWorld.clone().invert()
  const buckets = new Map<string, Bucket>()
  const hidden: Mesh[] = []
  // each part's own meshes, and where its triangles are in the merged meshes
  const ownMeshes = new Map<string, Mesh[]>()
  const ranges = new Map<string, { geometry: BufferGeometry; from: number; to: number; copy?: Float32Array }[]>()

  root.traverse((o) => {
    const mesh = o as Mesh
    if (!mesh.isMesh || !mesh.visible || underNoBatch(o, root)) return
    const material = mesh.material
    if (Array.isArray(material) || (material as MeshStandardMaterial).type !== 'MeshStandardMaterial') return
    const m = material as MeshStandardMaterial
    if (m.transparent || m.opacity < 1 || m.alphaMap || m.vertexColors) return
    if ((mesh as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh || (mesh as unknown as { isInstancedMesh?: boolean }).isInstancedMesh) return
    const pos = mesh.geometry.getAttribute('position')
    if (!pos) return

    tmp.multiplyMatrices(toLocal, mesh.matrixWorld)
    if (tmp.determinant() <= 0) return // mirrored: winding would flip

    const bring = (from: BufferGeometry) => {
      const g = coloursAsOne ? indexed(from) : from.index ? from.toNonIndexed() : from.clone()
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name)
      if (!g.getAttribute('normal')) g.computeVertexNormals()
      if (!g.getAttribute('uv')) g.setAttribute('uv', new Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2))
      g.applyMatrix4(tmp)
      g.groups = []
      return g
    }
    const g = bring(mesh.geometry)
    const plain = coloursAsOne ? twinOf(mesh.geometry) : null
    const twin = plain && { geometry: bring(plain.geometry), error: plain.error * tmp.getMaxScaleOnAxis() }

    g.computeBoundingBox()
    const c = g.boundingBox!.getCenter(centre)
    const cell = `${c.x < 0 ? 'w' : 'e'}${c.z < 0 ? 'n' : 's'}`
    const tag = cellUnder(mesh, root)
    // (whether it casts parts two looks only where the merged mesh itself casts)
    const cast = sunAsOne && byShape(m) ? 0 : mesh.castShadow ? 1 : 0
    const key = `${cell}#${signature(m, coloursAsOne)}#${cast}${mesh.receiveShadow ? 1 : 0}${tag ? `#${tag}` : ''}`
    let bucket = buckets.get(key)
    if (!bucket) buckets.set(key, (bucket = { material: m, cast: !!cast, receive: mesh.receiveShadow, cell: tag, quarter: cell, geometries: [], parts: [], casts: [], colours: [], twins: [] }))
    bucket.geometries.push(g)
    bucket.casts.push(mesh.castShadow)
    bucket.colours.push(m.color)
    bucket.twins.push(twin)
    const part = partUnder(mesh, root)
    bucket.parts.push(part)
    hidden.push(mesh)
    if (part) {
      const own = ownMeshes.get(part)
      if (own) own.push(mesh)
      else ownMeshes.set(part, [mesh])
    }
  })

  if (coloursAsOne) joinLight(buckets)

  const made: Mesh[] = []
  // every shape made here (a mesh may be holding its lighter copy when all is let go)
  const shapes: BufferGeometry[] = []
  const addRange = (part: string, geometry: BufferGeometry, from: number, to: number) => {
    const list = ranges.get(part) ?? []
    list.push({ geometry, from, to })
    ranges.set(part, list)
  }
  /** Geometries made one, and where each part's vertices are in it. */
  const mergeOf = (geometries: BufferGeometry[], parts: string[]) => {
    const merged = mergeGeometries(geometries, false)
    const inside: { part: string; from: number; to: number }[] = []
    if (!merged) return null
    let start = 0
    geometries.forEach((g, i) => {
      const count = g.getAttribute('position').count
      if (parts[i]) {
        addRange(parts[i], merged, start, start + count)
        inside.push({ part: parts[i], from: start, to: start + count })
      }
      start += count
    })
    shapes.push(merged)
    return { geometry: merged, inside }
  }
  // what casts and is drawn into the sun's map by its shape and side alone, by cell and the side drawn: each such group
  // is drawn there by one mesh of its own
  const sunGroups = new Map<string, { material: Material; cell: string; geometries: BufferGeometry[]; parts: string[] }>()
  for (const b of buckets.values()) {
    const own = b.colours.some((c) => !c.equals(b.colours[0]))
    if (own) for (const [i, c] of b.colours.entries()) for (const g of [b.geometries[i], b.twins[i]?.geometry]) if (g) colourAll(g, c)
    const merged = mergeOf(b.geometries, b.parts)
    if (!merged) continue
    const material = b.material.clone()
    if (own) {
      material.color.set(0xffffff)
      material.vertexColors = true
    }
    const mesh = new Mesh(merged.geometry, material)
    const sun = sunAsOne && byShape(material) && b.casts.some(Boolean)
    mesh.castShadow = b.cast
    // (it casts through its cell's sun mesh)
    if (sun) mesh.userData.sunAsOne = true
    mesh.receiveShadow = b.receive
    mesh.name = 'static-batch'
    if (b.cell) mesh.userData.cell = b.cell
    mesh.matrixAutoUpdate = false
    root.add(mesh)
    made.push(mesh)
    // drawn from the plain twins of what is in it, where that is under half a pixel
    if (b.twins.some(Boolean)) {
      const far = mergeOf(
        b.geometries.map((g, i) => b.twins[i]?.geometry ?? g),
        b.parts,
      )
      if (far) {
        giveLods(merged.geometry, [{ geometry: far.geometry, error: Math.max(...b.twins.map((t) => t?.error ?? 0)), triangles: trianglesOf(far.geometry) }])
        farFromCopies(mesh)
      }
    }
    if (!sun) continue
    const key = `${b.cell}#${shadowSideOf(material)}`
    const group = sunGroups.get(key) ?? { material, cell: b.cell, geometries: [], parts: [] }
    b.geometries.forEach((g, i) => {
      if (!b.casts[i]) return
      // (its shape only)
      const shape = new BufferGeometry()
      shape.setAttribute('position', g.getAttribute('position'))
      shape.setIndex(g.index)
      group.geometries.push(shape)
      group.parts.push(b.parts[i])
    })
    sunGroups.set(key, group)
  }
  let gone = false
  const suns: Mesh[] = []
  for (const s of sunGroups.values()) {
    const merged = mergeOf(s.geometries, s.parts)
    if (!merged) continue
    const whole = merged.geometry
    const sun = shadowOnly(new Mesh(whole, s.material))
    sun.name = 'static-batch-sun'
    if (s.cell) sun.userData.cell = s.cell
    sun.matrixAutoUpdate = false
    root.add(sun)
    suns.push(sun)
    // its copy for the sun, made in idle time: the coarsest that keeps its shadow to half a texel
    if (coloursAsOne)
      void lodReady().then(() => {
        if (gone) return
        sunLodsLater(whole, (copies) => {
          const best = copies.filter((c) => sunEnough(c.error, root.matrixWorld.getMaxScaleOnAxis()) && keepsParts(c.geometry, merged.inside)).at(-1)
          if (gone || !best) return
          sun.geometry = best.geometry
          shadowOnly(sun, whole, best.geometry)
        })
      })
  }
  for (const b of buckets.values()) for (const g of [...b.geometries, ...b.twins.map((t) => t?.geometry)]) g?.dispose()
  let showMerged = true
  const excluded = new Set<string>()
  const setMerged = (on: boolean) => {
    showMerged = on
    for (const m of made) m.visible = on
    for (const m of suns) m.visible = on
    for (const m of hidden) m.visible = !on
    if (on) for (const part of excluded) for (const m of ownMeshes.get(part) ?? []) m.visible = true
  }
  setMerged(true)

  // a part taken out of the merged meshes: its vertices all at one point (no triangle left to draw), put back from a
  // copy of its positions as they were merged
  const fold = (part: string, out: boolean) => {
    for (const r of ranges.get(part) ?? []) {
      const pos = r.geometry.getAttribute('position') as BufferAttribute
      const a = pos.array as Float32Array
      r.copy ??= a.slice(r.from * 3, r.to * 3)
      if (out) a.fill(0, r.from * 3, r.to * 3)
      else a.set(r.copy, r.from * 3)
      pos.addUpdateRange(r.from * 3, (r.to - r.from) * 3)
      pos.needsUpdate = true
    }
    for (const m of ownMeshes.get(part) ?? []) m.visible = out || !showMerged
  }

  return {
    setMerged,
    exclude(parts) {
      for (const part of excluded)
        if (!parts.has(part)) {
          excluded.delete(part)
          fold(part, false)
        }
      for (const part of parts)
        if (!excluded.has(part) && (ranges.has(part) || ownMeshes.has(part))) {
          excluded.add(part)
          fold(part, true)
        }
    },
    dispose() {
      gone = true
      for (const m of made) {
        root.remove(m)
        ;(m.material as Material).dispose()
      }
      // (their materials are the merged meshes')
      for (const m of suns) root.remove(m)
      for (const g of shapes) {
        disposeCopies(g)
        g.dispose()
      }
      for (const m of hidden) m.visible = true
    },
  }
}

/** A colour on every vertex (what the material's own colour would have multiplied). */
function colourAll(g: BufferGeometry, c: Color) {
  const n = g.getAttribute('position').count
  const a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) c.toArray(a, i * 3)
  g.setAttribute('color', new Float32BufferAttribute(a, 3))
}

/** A look light enough that a draw costs more than leaving a quarter of it out saves (`A_DRAW`): its quarters made one. */
function joinLight(buckets: Map<string, Bucket>) {
  const looks = new Map<string, string[]>()
  for (const [key, b] of buckets) {
    const look = key.slice(b.quarter.length)
    looks.set(look, [...(looks.get(look) ?? []), key])
  }
  for (const keys of looks.values()) {
    const all = keys.map((k) => buckets.get(k)!)
    if (all.length < 2 || all.reduce((n, b) => n + b.geometries.reduce((t, g) => t + trianglesOf(g), 0), 0) > A_DRAW) continue
    const [first, ...rest] = all
    for (const b of rest) {
      first.geometries.push(...b.geometries)
      first.parts.push(...b.parts)
      first.casts.push(...b.casts)
      first.colours.push(...b.colours)
      first.twins.push(...b.twins)
    }
    for (const k of keys.slice(1)) buckets.delete(k)
  }
}

/** The merged meshes of a StaticBatch, for the parts inside it drawn on their own now and then (a wall while it fades:
 *  Walls.tsx) */
export interface BatchHandle {
  batch: Batch | null
  exclude: ReadonlySet<string>
}
export const BatchContext = createContext<BatchHandle | null>(null)
