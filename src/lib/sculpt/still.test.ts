import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  DirectionalLight,
  DoubleSide,
  FrontSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  SphereGeometry,
  Vector3,
  type OrthographicCamera,
  type Side,
} from 'three'
import { describe, expect, it } from 'vitest'
import { shadowSideOf, sunCopies } from './sun'
import { soupOf, STILL_FOR, StillCast, type Soup } from './still'

// What stands still cast as one mesh (src/lib/sculpt/still.ts): the triangles it keeps are the very ones the sun's map
// would draw of each caster on its own; a caster is taken in once it has stood still, let go of the moment it moves,
// changes or goes, and waited for longer each time; your own body never; nothing while it is switched off.

/** The sun as it stands on the farm, over a box of ±`half` metres. */
function sunCamera(half = 10): OrthographicCamera {
  const light = new DirectionalLight()
  light.position.set(12, 9, 10)
  const cam = light.shadow.camera
  cam.left = cam.bottom = -half
  cam.right = cam.top = half
  cam.updateProjectionMatrix()
  light.updateMatrixWorld(true)
  light.shadow.updateMatrices(light)
  return cam
}
const lightOf = (cam: OrthographicCamera) => new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)

/** The triangles three draws of a caster into the map, corners in the world, worked out as three does: the side of its
 *  material the map draws, wound back when the mesh (not its instance) is mirrored; sorted keys. */
function drawnOnItsOwn(m: Mesh, light: Matrix4): string[] {
  const out: string[] = []
  const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry
  const p = g.getAttribute('position')
  const im = m as InstancedMesh
  for (let i = 0; i < (im.isInstancedMesh ? im.count : 1); i++) {
    const w = m.matrixWorld.clone()
    if (im.isInstancedMesh) {
      const e = new Matrix4()
      im.getMatrixAt(i, e)
      w.multiply(e)
    }
    for (let t = 0; t < p.count; t += 3) {
      const c = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(p, t + k).applyMatrix4(w))
      const n = c.map((x) => x.clone().applyMatrix4(light))
      const area = (n[1].x - n[0].x) * (n[2].y - n[0].y) - (n[1].y - n[0].y) * (n[2].x - n[0].x)
      const front = area > 0 !== m.matrixWorld.determinant() < 0
      const side: Side = shadowSideOf(m.material as MeshStandardMaterial)
      if (side !== DoubleSide && front !== (side === FrontSide)) continue
      if ((['x', 'y'] as const).some((a) => n.every((x) => x[a] < -1) || n.every((x) => x[a] > 1))) continue
      out.push(key(c))
    }
  }
  return out.sort()
}
const key = (c: Vector3[]) =>
  c
    .map((x) =>
      x
        .toArray()
        .map((a) => (Math.round(a * 1e3) / 1e3 + 0).toFixed(3))
        .join(','),
    )
    .sort()
    .join(' ')

/** A soup's triangles, each checked to be drawn by a mesh whose back side the map draws. */
function drawnOf(s: Soup, light: Matrix4): string[] {
  const out: string[] = []
  for (let i = 0; i < s.indices.length; i += 3) {
    const c = [0, 1, 2].map((k) => new Vector3().fromArray(s.positions, s.indices[i + k] * 3))
    const n = c.map((x) => x.clone().applyMatrix4(light))
    expect((n[1].x - n[0].x) * (n[2].y - n[0].y) - (n[1].y - n[0].y) * (n[2].x - n[0].x)).toBeLessThan(1e-6)
    out.push(key(c))
  }
  return out.sort()
}

const ball = (side: Side = FrontSide) => {
  const m = new Mesh(new SphereGeometry(0.7, 11, 7), new MeshStandardMaterial({ side }))
  m.castShadow = true
  return m
}

describe("a caster's triangles in the sun's map", () => {
  const light = lightOf(sunCamera())
  it.each([
    ['one-sided', FrontSide, 1],
    ['drawn from inside', BackSide, 1],
    ['two-sided', DoubleSide, 1],
    ['one-sided, mirrored', FrontSide, -1],
    ['two-sided, mirrored', DoubleSide, -1],
  ])('%s: exactly the ones the map draws', (_, side, mirror) => {
    const m = ball(side as Side)
    m.position.set(1, 2, -3)
    m.rotation.set(0.3, 0.7, 0.2)
    m.scale.set(mirror as number, 1.2, 0.8)
    m.updateMatrixWorld(true)
    const own = drawnOnItsOwn(m, light)
    expect(own.length).toBeGreaterThan(20)
    expect(drawnOf(soupOf(m, light), light)).toEqual(own)
  })

  it('an instanced one at each of its instances, a mirrored instance wound as three winds it (not back)', () => {
    const m = new InstancedMesh(new SphereGeometry(0.7, 11, 7), new MeshStandardMaterial(), 3)
    m.setMatrixAt(0, new Matrix4().makeTranslation(2, 0, 0))
    m.setMatrixAt(1, new Matrix4().makeScale(-1, 1, 1))
    m.count = 2
    m.updateMatrixWorld(true)
    const own = drawnOnItsOwn(m, light)
    expect(drawnOf(soupOf(m, light), light)).toEqual(own)
  })

  it("beside the sun's box: nothing; across its edge: what is not wholly beside it", () => {
    const m = ball()
    m.position.set(40, 0, -40)
    m.updateMatrixWorld(true)
    expect(soupOf(m, light).indices.length).toBe(0)
    m.position.copy(new Vector3(1, 0.13, 0).unproject({ projectionMatrixInverse: new Matrix4().copy(light).invert(), matrixWorld: new Matrix4() } as never))
    m.updateMatrixWorld(true)
    const own = drawnOnItsOwn(m, light)
    expect(own.length).toBeGreaterThan(0)
    expect(drawnOf(soupOf(m, light), light)).toEqual(own)
  })
})

/** A scene with three casters, and a clock that looks at it 60 times a second. */
function farm() {
  const scene = new Group()
  const box = (x: number) => {
    const m = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial())
    m.castShadow = true
    m.position.x = x
    scene.add(m)
    return m
  }
  const [a, b, c] = [box(0), box(2), box(4)]
  const still = new StillCast(scene)
  const cam = sunCamera()
  let now = 0
  const step = (ms: number, each?: () => void) => {
    let redraw = false
    for (const end = now + ms; now < end; now += 16) {
      each?.()
      scene.updateMatrixWorld()
      const list: Object3D[] = []
      scene.traverse((o) => void ((o as Mesh).isMesh && list.push(o)))
      redraw = still.look(list, cam, now) || redraw
    }
    return redraw
  }
  return { scene, a, b, c, still, step, cam }
}

describe('what stands still', () => {
  it('is taken in once it has stood still, and each let go of the moment it moves, for longer', () => {
    const { a, b, c, still, step, scene } = farm()
    step(STILL_FOR / 2)
    expect([a, b, c].map((m) => still.holds(m))).toEqual([false, false, false])
    step(STILL_FOR * 2.5)
    expect([a, b, c].map((m) => still.holds(m))).toEqual([true, true, true])
    // a box has six faces, three of them turned from the sun
    expect(still.stats()).toMatchObject({ casters: 3, triangles: 18 })
    expect(still.mesh.parent).toBe(scene)
    b.position.x = 2.5
    expect(step(16)).toBe(true)
    expect([a, b, c].map((m) => still.holds(m))).toEqual([true, false, true])
    expect(still.stats().triangles).toBe(12)
    expect(step(STILL_FOR)).toBe(false)
    expect(still.holds(b)).toBe(false)
    step(STILL_FOR * 3)
    expect(still.holds(b)).toBe(true)
    expect(still.stats().triangles).toBe(18)
  })

  it('one that keeps moving is never taken in; one hidden, taken away or casting no more is let go of', () => {
    const { a, b, c, still, step, scene } = farm()
    step(STILL_FOR * 4, () => (a.position.x += 0.01))
    expect([a, b, c].map((m) => still.holds(m))).toEqual([false, true, true])
    b.visible = false
    expect(step(16)).toBe(true)
    expect(still.holds(b)).toBe(false)
    scene.remove(c)
    expect(step(16)).toBe(true)
    expect(still.stats().casters).toBe(0)
  })

  it('a shape written over in place (a gate’s leaf folded out of the yard’s) or given another lets it go', () => {
    const { a, b, still, step } = farm()
    step(STILL_FOR * 3)
    a.geometry.attributes.position.needsUpdate = true
    b.geometry = new BoxGeometry(1, 2, 1) as BufferGeometry as BoxGeometry
    expect(step(16)).toBe(true)
    expect([still.holds(a), still.holds(b)]).toEqual([false, false])
  })

  it('one with no shape yet (a crowd still being made), or emptied while it was held: left alone, and no error', () => {
    const { a, b, still, step } = farm()
    const shape = b.geometry
    b.geometry = new BufferGeometry() as BoxGeometry
    step(STILL_FOR * 3)
    expect([still.holds(a), still.holds(b)]).toEqual([true, false])
    b.geometry = shape
    step(STILL_FOR * 5)
    expect(still.holds(b)).toBe(true)
    b.geometry = new BufferGeometry() as BoxGeometry
    expect(step(16)).toBe(true)
    step(STILL_FOR * 9)
    expect(still.holds(b)).toBe(false)
  })

  it('behind a curtain all that stands still is taken in by the second look, what moves is not, and then it goes on as ever', () => {
    const { a, b, c, still, step } = farm()
    // (the first look only finds which way the sun shines)
    step(16)
    still.settle()
    const moving = () => (a.position.x += 0.01)
    step(16, moving)
    expect([still.settling, still.holds(b)]).toEqual([true, false])
    step(16, moving)
    expect(still.settling).toBe(false)
    expect([a, b, c].map((m) => still.holds(m))).toEqual([false, true, true])
    // it stops: waited for as any other is
    step(STILL_FOR / 2)
    expect(still.holds(a)).toBe(false)
    step(STILL_FOR * 2.5)
    expect(still.holds(a)).toBe(true)
  })

  it('asked to where nothing is taken in, or nothing stands still: over at once, nothing left to do', () => {
    const { a, b, c, still, step } = farm()
    step(16)
    still.settle()
    step(32, () => [a, b, c].forEach((m) => (m.position.x += 0.01)))
    expect([still.settling, still.stats().casters]).toEqual([false, 0])
    still.on = false
    still.settle()
    step(16)
    expect(still.settling).toBe(false)
  })

  it('your own body, and what is never tested against the view, cast on their own', () => {
    const { a, b, c, still, step, scene } = farm()
    const body = new Group()
    body.userData.sun = 'room'
    scene.add(body)
    body.add(a)
    b.frustumCulled = false
    step(STILL_FOR * 3)
    expect([a, b, c].map((m) => still.holds(m))).toEqual([false, false, true])
  })

  it("switched off with the casters' copies: each on its own; another box for the sun: taken in again for it", () => {
    const { a, still, step, cam } = farm()
    step(STILL_FOR * 3)
    sunCopies.on = false
    expect(still.holds(a)).toBe(false)
    sunCopies.on = true
    expect(still.holds(a)).toBe(true)
    cam.right = 12
    cam.updateProjectionMatrix()
    expect(step(16)).toBe(true)
    expect(still.holds(a)).toBe(false)
    step(STILL_FOR * 3)
    expect(still.holds(a)).toBe(true)
  })

  it('the one mesh is seen by no camera', () => {
    const { still, step } = farm()
    step(STILL_FOR * 3)
    expect(still.mesh.intersectsFrustum({ intersectsObject: () => true } as never)).toBe(false)
    expect(new PerspectiveCamera().layers.test(still.mesh.layers)).toBe(true)
  })
})
