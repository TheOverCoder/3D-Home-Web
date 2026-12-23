import {
  BoxGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Frustum,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Vector3,
  type BufferAttribute,
  type BufferGeometry,
  type Object3D,
} from 'three'
import { describe, expect, it } from 'vitest'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { batchStatic } from './batch'
import { farEye, giveTwin, lodReady, makeCopiesNow } from './sculpt/lod'

// The static batch (src/lib/batch.ts): what never moves merged by look and quarter, and with `sunAsOne` (the farm) what
// casts drawn into the sun's map merged further — one mesh for each side drawn, whatever its looks, drawn
// only into shadow maps — with the same triangles; a part taken out of the merge (a gate swinging) taken out of the sun's
// mesh too; the originals back, the sun's meshes gone. Without it (the house) each look casts on its own, as it was.
// With `coloursAsOne` (the farm too) looks that differ only in colour are one mesh, each vertex with its colour; a light
// look's quarters are one; softly rounded boxes are drawn from their plain twins far off, and cast from a copy within
// half a texel.

/** A shed of many colours in one quarter (each colour a merged mesh of its own), a two-sided sign beside it, and a post
 *  in the next quarter; the shed's door a part of its own. */
function yard() {
  const root = new Group()
  const add = (o: Object3D, parent: Object3D = root) => {
    parent.add(o)
    return o
  }
  const box = (colour: string, x: number, z: number, size = 0.4) => {
    const m = new Mesh(new BoxGeometry(size, size, size), new MeshStandardMaterial({ color: colour }))
    m.position.set(x, size / 2, z)
    m.castShadow = true
    return m
  }
  for (const [i, c] of ['#7a5a3c', '#d8342a', '#e8792a', '#f0cf4a', '#7cb84a'].entries()) add(box(c, -9 + i * 0.3, 11))
  const sign = new Mesh(new PlaneGeometry(0.8, 0.4), new MeshStandardMaterial({ color: '#c9ccce', side: DoubleSide }))
  sign.position.set(-8, 1.2, 10)
  sign.castShadow = true
  add(sign)
  const door = add(new Group())
  door.userData.part = 'door'
  add(box('#7a5a3c', -9.5, 11.6, 0.3), door)
  add(box('#7a5a3c', 6, 11))
  // seen, casting nothing
  add(new Mesh(new BoxGeometry(), new MeshStandardMaterial({ color: '#ffffff' })))
  root.updateMatrixWorld(true)
  return root
}

const casters = (root: Object3D) => root.children.filter((o) => (o as Mesh).isMesh && o.visible && (o as Mesh).castShadow) as Mesh[]
const triangles = (meshes: Mesh[]) => meshes.reduce((n, m) => n + m.geometry.getAttribute('position').count / 3, 0)

/** The triangles of non-indexed meshes in their root's frame, as sorted keys (the same set drawn twice reads the same). */
function shape(meshes: Mesh[]) {
  const out: string[] = []
  const v = new Vector3()
  for (const m of meshes) {
    const pos = (m.geometry as BufferGeometry).getAttribute('position')
    for (let i = 0; i < pos.count; i += 3) {
      const k: string[] = []
      for (let j = 0; j < 3; j++)
        k.push(
          v
            .fromBufferAttribute(pos, i + j)
            .toArray()
            .map((n) => n.toFixed(4))
            .join(','),
        )
      out.push(k.join(' '))
    }
  }
  return out.sort()
}

describe('the static batch in the sun', () => {
  it("draws what casts into the sun's map from one mesh a side, with the same triangles, and the merged meshes cast nothing", () => {
    const root = yard()
    const b = batchStatic(root, { sunAsOne: true })
    const merged = root.children.filter((o) => o.name === 'static-batch') as Mesh[]
    const suns = root.children.filter((o) => o.name === 'static-batch-sun') as Mesh[]
    // five colours and a door in the shed's quarter, a sign, a post in the next: as many merged meshes as looks in each
    expect(merged.filter((m) => m.visible).length).toBe(8)
    // in the sun: the shed and the post one-sided, the sign two-sided
    expect(suns.length).toBe(2)
    expect(casters(root).every((m) => m.userData.shadowOnly)).toBe(true)
    const casting = merged.filter((m) => (m.material as MeshStandardMaterial).color.getHexString() !== 'ffffff')
    expect(shape(suns)).toEqual(shape(casting))
    expect(triangles(suns)).toBe(triangles(casting))
    // drawn only into shadow maps: a light's frustum meets them, a camera looking at them never
    const light = new DirectionalLight()
    light.position.set(12, 9, 10)
    light.updateMatrixWorld(true)
    light.shadow.camera.left = light.shadow.camera.bottom = -20
    light.shadow.camera.right = light.shadow.camera.top = 20
    light.shadow.camera.updateProjectionMatrix()
    light.shadow.updateMatrices(light)
    const camera = new PerspectiveCamera(60, 1, 0.1, 100)
    camera.position.set(-2, 2, 20)
    camera.lookAt(-2, 0, 10)
    camera.updateMatrixWorld(true)
    const seen = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (const s of suns) {
      expect(s.intersectsFrustum(light.shadow.getFrustum())).toBe(true)
      expect(s.intersectsFrustum(seen)).toBe(false)
    }
    b.dispose()
    expect(root.children.some((o) => o.name.startsWith('static-batch'))).toBe(false)
  })

  it('a part taken out of the merge is taken out of the sun’s mesh too, and put back', () => {
    const root = yard()
    const b = batchStatic(root, { sunAsOne: true })
    const suns = () => root.children.filter((o) => o.name === 'static-batch-sun') as Mesh[]
    const before = shape(suns())
    const door = root.children.find((o) => o.userData.part === 'door')!.children[0] as Mesh
    b.exclude(new Set(['door']))
    // the door drawn on its own (and casting on its own); in the sun's meshes its triangles are folded to nothing
    expect(door.visible).toBe(true)
    expect(door.castShadow).toBe(true)
    const folded = shape(suns()).filter((t) => t !== '0.0000,0.0000,0.0000 0.0000,0.0000,0.0000 0.0000,0.0000,0.0000')
    expect(folded.length).toBe(before.length - door.geometry.index!.count / 3)
    b.exclude(new Set())
    expect(shape(suns())).toEqual(before)
    b.dispose()
  })

  it('without sunAsOne (the house, where the sun leaves things out room by room) each merged look casts on its own', () => {
    const root = yard()
    const b = batchStatic(root)
    expect(root.children.some((o) => o.name === 'static-batch-sun')).toBe(false)
    const merged = root.children.filter((o) => o.name === 'static-batch') as Mesh[]
    expect(merged.filter((m) => m.castShadow).length).toBe(7)
    b.dispose()
  })

  it("the originals shown again: the sun's meshes are hidden with the merged ones", () => {
    const root = yard()
    const b = batchStatic(root, { sunAsOne: true })
    b.setMerged(false)
    for (const o of root.children) if (o.name.startsWith('static-batch')) expect(o.visible).toBe(false)
    b.setMerged(true)
    for (const o of root.children) if (o.name === 'static-batch-sun') expect(o.visible).toBe(true)
    b.dispose()
  })

  /** Rounded posts and rails with a gate's leaf, in two colours of one look, as the pasture's fence. */
  function fence() {
    const root = new Group()
    const post = new RoundedBoxGeometry(0.09, 1.1, 0.09, 2, 0.01)
    giveTwin(post, () => ({ geometry: new BoxGeometry(0.09, 1.1, 0.09), error: 0.01 }))
    const wood = new MeshStandardMaterial({ color: '#5e4630' })
    const pale = new MeshStandardMaterial({ color: '#8a6440' })
    const put = (g: BufferGeometry, m: MeshStandardMaterial, x: number, z: number, cast = true, parent: Object3D = root) => {
      const mesh = new Mesh(g, m)
      mesh.position.set(x, 0.55, z)
      mesh.castShadow = cast
      parent.add(mesh)
    }
    for (let i = 0; i < 6; i++) put(post, wood, 1 + i, 2)
    put(new BoxGeometry(6, 0.08, 0.04), pale, 3.5, 2)
    // a light one in another quarter, casting nothing
    put(new BoxGeometry(0.2, 0.2, 0.2), pale, -4, 2, false)
    const leaf = new Group()
    leaf.userData.part = 'leaf'
    root.add(leaf)
    put(post, pale, 8, 2, true, leaf)
    root.updateMatrixWorld(true)
    return root
  }

  it('looks that differ only in colour are one mesh, every vertex in its own colour, and nothing is lost', () => {
    const root = fence()
    const b = batchStatic(root, { sunAsOne: true, coloursAsOne: true })
    const merged = root.children.filter((o) => o.name === 'static-batch') as Mesh[]
    // (seven rounded posts are heavy: they keep their quarter; the light box in the west one of its own)
    expect(merged.length).toBe(2)
    const east = merged.find((m) => m.geometry.index!.count > 100)!
    const mat = east.material as MeshStandardMaterial
    expect([mat.vertexColors, mat.color.getHexString()]).toEqual([true, 'ffffff'])
    expect(east.geometry.index!.count / 3).toBe(7 * 300 + 12)
    const colours = new Set<string>()
    const c = east.geometry.getAttribute('color')
    for (let i = 0; i < c.count; i++) colours.add(new Color().fromBufferAttribute(c as BufferAttribute, i).getHexString())
    expect([...colours].sort()).toEqual(['5e4630', '8a6440'])
    b.dispose()
  })

  it("a light look's quarters are one mesh", () => {
    const root = yard()
    const b = batchStatic(root, { sunAsOne: true, coloursAsOne: true })
    // seven boxes of six colours in three quarters and the white one, all twelve triangles each; the sign (two-sided)
    expect(root.children.filter((o) => o.name === 'static-batch').length).toBe(2)
    b.dispose()
  })

  it('drawn from the plain twins of its boxes where their bevel is under half a pixel, whole near by', async () => {
    await lodReady()
    const root = fence()
    const b = batchStatic(root, { sunAsOne: true, coloursAsOne: true })
    const m = (root.children.filter((o) => o.name === 'static-batch') as Mesh[]).find((x) => x.geometry.index!.count > 100)!
    const camera = new PerspectiveCamera(60, 1, 0.1, 100)
    const drawnFrom = (z: number) => {
      camera.position.set(4, 1.6, z)
      camera.lookAt(4, 0.5, 2)
      camera.updateMatrixWorld(true)
      farEye.view = { x: 4, y: 1.6, z, pixels: 400 }
      try {
        expect(m.intersectsFrustum(new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)))).toBe(true)
        return m.geometry.index!.count / 3
      } finally {
        farEye.view = null
      }
    }
    expect(drawnFrom(5)).toBe(7 * 300 + 12)
    // a centimetre under half a pixel past 8 m from the nearest of it (it reaches 4 m round its middle)
    expect(drawnFrom(16)).toBe(8 * 12)
    // the leaf taken out of both
    b.exclude(new Set(['leaf']))
    const p = m.geometry.getAttribute('position')
    let folded = 0
    for (let i = 0; i < p.count; i++) if (p.getX(i) === 0 && p.getY(i) === 0 && p.getZ(i) === 0) folded++
    expect(folded).toBe(24)
    b.dispose()
  })

  it('casts from a copy within half a texel, a part of it still folded away whole', async () => {
    await lodReady()
    const root = fence()
    const b = batchStatic(root, { sunAsOne: true, coloursAsOne: true })
    await Promise.resolve()
    makeCopiesNow()
    const suns = root.children.filter((o) => o.name === 'static-batch-sun') as Mesh[]
    expect(suns.length).toBe(1)
    const n = suns[0].geometry.index!.count / 3
    expect(n).toBeLessThan(400)
    expect(n).toBeGreaterThan(7 * 12)
    b.exclude(new Set(['leaf']))
    const p = suns[0].geometry.getAttribute('position')
    const ix = suns[0].geometry.index!
    // nothing stands where the leaf did, and nothing is stretched to where it is folded
    for (let i = 0; i < ix.count; i += 3) {
      const xs = [0, 1, 2].map((k) => p.getX(ix.getX(i + k)))
      expect(Math.max(...xs)).toBeLessThan(7)
      if (xs.some((x) => x === 0)) expect(xs).toEqual([0, 0, 0])
    }
    b.dispose()
  })
})
