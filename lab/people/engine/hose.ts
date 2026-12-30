import { BufferAttribute, BufferGeometry, Color, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import type { Recipe } from '../../engines/base/engine'
import { build, discard, type Built } from '../../engines/base/thing'
import type { Mover } from '../../engines/motion/mover'
import { memberOf, thingOf } from '../../engines/motion/needs'
import type { Holding } from './hold'

// A hose from what somebody has in the hand to the water pipe that stands on the ground by them: it hangs as it is long, and
// lies on the ground where it is longer than that.

const [RINGS, SIDES, THICK] = [18, 7, 0.0085]
const [a, b, m, p, q, way, u, w] = Array.from({ length: 8 }, () => new Vector3())

export class Hose {
  private readonly pipe: Built
  private readonly from: Vector3
  private readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>
  constructor(
    readonly hold: Holding,
    readonly mover: Mover,
    pipe: Recipe = memberOf('waterpipe', 'waterpipe', 1),
  ) {
    const thing = thingOf(pipe)
    this.pipe = build(thing)
    this.from = new Vector3(...(thing.marks!.find((k) => k.kind === 'hang')?.at ?? [0, thing.size[1] / 2, 0]))
    const g = new BufferGeometry()
    const n = (RINGS + 1) * SIDES
    g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(n * 3), 3))
    const c = new Float32Array(n * 3)
    // (wound: every other ring darker)
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) c[i * 3 + k] = hold.held.hose!.c[k] * (Math.floor(i / SIDES) % 2 ? 0.72 : 1.1)
    g.setAttribute('color', new BufferAttribute(c, 3))
    const index: number[] = []
    for (let i = 0; i < RINGS; i++)
      for (let k = 0; k < SIDES; k++) {
        const [x, y] = [i * SIDES + k, i * SIDES + ((k + 1) % SIDES)]
        index.push(x, y, x + SIDES, y, y + SIDES, x + SIDES)
      }
    g.setIndex(index)
    this.mesh = new Mesh(g, new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, color: new Color(1, 1, 1) }))
    this.mesh.castShadow = true
    this.mesh.frustumCulled = false
    hold.person.root.add(this.pipe.root, this.mesh)
  }
  /** After the handle has its place: all of it in the person's own room. */
  step() {
    const { hold, mover, mesh, pipe } = this
    const { k, tall } = mover.figure
    const side = hold.side === 'L' ? 1 : -1
    pipe.root.position.set(side * 0.44 * k * tall, 0, 0.42 * k * tall)
    // (its way out looks at them)
    pipe.root.rotation.y = Math.atan2(-side * 0.44, -0.42) + side * 0.9
    pipe.root.updateMatrix()
    a.set(...hold.held.hose!.at)
      .applyQuaternion(hold.group.quaternion)
      .add(hold.group.position)
    b.copy(this.from).applyMatrix4(pipe.root.matrix)
    // out of each end as that end looks, and down between them
    m.set(0, 1, 0).applyQuaternion(hold.group.quaternion).multiplyScalar(0.2).add(a)
    m.y = Math.max(0.02, m.y - 0.12)
    p.set(0, 0.1, 0.9).applyQuaternion(pipe.root.quaternion).multiplyScalar(0.28).add(b)
    p.y = 0.02
    const at = (t: number, to: Vector3) => {
      const s = 1 - t
      to.set(0, 0, 0)
        .addScaledVector(a, s * s * s)
        .addScaledVector(m, 3 * s * s * t)
        .addScaledVector(p, 3 * s * t * t)
        .addScaledVector(b, t * t * t)
      to.y = Math.max(THICK, to.y)
      return to
    }
    const { position, normal } = mesh.geometry.attributes
    for (let i = 0; i <= RINGS; i++) {
      const t = i / RINGS
      at(t, q)
      at(Math.min(1, t + 0.01), way)
        .sub(at(Math.max(0, t - 0.01), u))
        .normalize()
      u.set(0, 0, 1).cross(way)
      if (u.lengthSq() < 0.05) u.set(1, 0, 0).cross(way)
      u.normalize()
      w.crossVectors(way, u)
      for (let j = 0; j < SIDES; j++) {
        const [c, s] = [Math.cos((j / SIDES) * Math.PI * 2), Math.sin((j / SIDES) * Math.PI * 2)]
        const [x, y, z] = [u.x * c + w.x * s, u.y * c + w.y * s, u.z * c + w.z * s]
        const n = i * SIDES + j
        normal.setXYZ(n, x, y, z)
        position.setXYZ(n, q.x + x * THICK, q.y + y * THICK, q.z + z * THICK)
      }
    }
    position.needsUpdate = normal.needsUpdate = true
  }
  drop() {
    this.pipe.root.removeFromParent()
    this.mesh.removeFromParent()
    discard(this.pipe)
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
