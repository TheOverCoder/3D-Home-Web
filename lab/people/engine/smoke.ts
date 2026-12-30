import { BufferAttribute, BufferGeometry, CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3 } from 'three'
import { sculptGlow } from '../../../src/lib/sculpt'
import type { Holding } from './hold'
import type { Mover } from '../../engines/motion/mover'

// The breath of whoever smokes: the ember glows and is brighter in the draw, a thin line goes up from it, and after the
// draw the smoke leaves the mouth forward and up, a little aside, and is gone a hand's length from it. A few soft discs that look at the camera, in one mesh for each smoker: one draw,
// `DISCS` × 2 triangles. It is moved by the mover's own time, so what is stopped, slowed or played again is so here too.

/** the ember's light, the line over it, and the breath */
const LINE = 4
const BREATH = 7
export const DISCS = 1 + LINE + BREATH
/** How much goes up from the ember, how much comes out of the mouth, how pale and how long it stays: by the thing. */
const OF: Record<string, { line: number; breath: number; stays: number }> = {
  cigarette: { line: 1, breath: 1, stays: 1.3 },
  rolled: { line: 1.1, breath: 1, stays: 1.3 },
  cigar: { line: 1.3, breath: 1.35, stays: 1.6 },
  smokepipe: { line: 0.7, breath: 1.15, stays: 1.5 },
  vape: { line: 0, breath: 1.9, stays: 1.5 },
  hosepipe: { line: 0, breath: 1.7, stays: 1.6 },
}
/** Whoever asked their device for less motion has no smoke that drifts: the ember alone, and it does not flicker. */
export const lessMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

const material = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
  uniforms: { night: { value: 0 } },
  // (`at` the disc's middle in the world, `how`: half its width, how strong, whether it gives light, how much taller than wide)
  vertexShader: `attribute vec3 at; attribute vec4 how; varying vec2 q; varying vec2 v;
    void main() {
      q = position.xy; v = how.yz;
      vec4 p = viewMatrix * vec4(at, 1.0);
      p.xy += position.xy * vec2(how.x, how.x * how.w);
      // (before the face it comes out of)
      p.z += 0.012;
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `uniform float night; varying vec2 q; varying vec2 v;
    void main() {
      float r = dot(q, q);
      if (r > 1.0 || v.x < 0.002) discard;
      float a = v.x * (1.0 - r) * (1.0 - r);
      vec3 grey = mix(vec3(0.86, 0.88, 0.9), vec3(0.25, 0.26, 0.31), night);
      gl_FragColor = vec4(mix(grey, vec3(1.6, 0.3, 0.04), v.y), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - v.y * night));
    }`,
})

type Puff = { at: Vector3; go: Vector3; age: number; stays: number; size: number; much: number }
const [burn, lips, head, v] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]
const PAUSE = 0.35
const LASTS = 0.75

export class Smoke {
  readonly mesh: Mesh
  /** not drifting at all: asked for less motion, or too far to be seen */
  calm = lessMotion()
  private readonly at = new BufferAttribute(new Float32Array(DISCS * 4 * 3), 3)
  private readonly how = new BufferAttribute(new Float32Array(DISCS * 4 * 4), 4)
  private puffs: (Puff | null)[] = Array.from({ length: LINE + BREATH }, () => null)
  private was: number
  /** how long the draw was that is not breathed out yet, and since when it ended (seconds) */
  private drawn = 0
  private since = -1
  private sent = 0
  private next = 0
  private rise = 0
  /** how bright the ember is (0.35 at rest, 1 in a draw) */
  glows = 0.35
  constructor(
    readonly hold: Holding,
    readonly mover: Mover,
    readonly what: string,
  ) {
    const g = new BufferGeometry()
    const corners = new Float32Array(DISCS * 4 * 3)
    const index: number[] = []
    for (let k = 0; k < DISCS; k++) {
      corners.set([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], k * 12)
      index.push(...[0, 1, 2, 0, 2, 3].map((i) => k * 4 + i))
    }
    g.setAttribute('position', new BufferAttribute(corners, 3))
    g.setAttribute('at', this.at)
    g.setAttribute('how', this.how)
    g.setIndex(index)
    this.mesh = new Mesh(g, material)
    this.mesh.name = 'smoke'
    // (it hangs in the air of the place, wherever they go from it)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 5
    this.was = mover.lived
    hold.person.root.add(this.mesh)
  }
  /** After the thing in the hand has its place. `lit`: it burns now. */
  step(lit: boolean) {
    const { hold, mover, puffs } = this
    const of = OF[this.what]
    const dt = Math.min(0.1, Math.max(0, mover.lived - this.was))
    this.was = mover.lived
    const { group, held, person } = hold
    group.updateWorldMatrix(true, false)
    const burns = !!held.burns && group.visible && lit
    if (held.burns) group.localToWorld(burn.set(...held.burns))
    person.bones.head.localToWorld(lips.set(...mover.figure.lips))
    person.bones.head.getWorldDirection(head)
    if (held.mouth) group.localToWorld(v.set(...held.mouth.at))
    const draws = lit && group.visible && !!held.mouth && v.distanceTo(lips) < 0.012 && hold.side !== 'mouth'
    // the draw, a pause, and out with it
    if (draws) {
      this.drawn = Math.min(1.4, this.drawn + dt)
      this.since = -1
      this.sent = 0
    } else if (this.drawn > 0.12) {
      this.since = this.since < 0 ? 0 : this.since + dt
      const out = (this.since - PAUSE) / LASTS
      while (!this.calm && this.sent < BREATH && out >= this.sent / BREATH) this.breathe(of, this.sent++)
      if (out > 1) this.drawn = 0
    } else if (!draws) this.drawn = 0
    const flicker = this.calm ? 0 : 0.06 * Math.sin(mover.lived * 9.1) + 0.05 * Math.sin(mover.lived * 5.3)
    this.glows += ((draws ? 1 : 0.35) - this.glows) * (this.calm ? 1 : 1 - Math.exp(-dt / 0.16))
    // the line over what burns
    this.rise -= dt
    if (burns && of.line && !this.calm && this.rise <= 0) {
      this.rise = 0.3
      const k = this.next++
      puffs[k % LINE] = { at: burn.clone(), go: new Vector3(Math.sin(k * 2.4) * 0.012, 0.115, Math.cos(k * 1.7) * 0.012), age: 0, stays: 0.3 * LINE, size: 0.0052, much: 0.42 * of.line }
    }
    // (tapped over a tray, a crumb of ash goes down into it)
    if (mover.hit && burns && mover.act?.needs?.fam === 'ashtray' && !this.calm)
      puffs[LINE + BREATH - 1] = { at: burn.clone(), go: new Vector3(0, -0.12, 0), age: 0, stays: 0.45, size: 0.0035, much: 0.9 }
    const night = (material.uniforms.night.value = Math.min(1, sculptGlow()))
    // (an ember lights the air round it only in the dark)
    this.disc(0, burn, burns ? 0.006 + 0.012 * this.glows * (0.2 + 0.8 * night) : 0, burns ? (0.55 + 0.25 * night) * (this.glows + flicker) : 0, 1, 1)
    let some = burns
    for (const [k, p] of puffs.entries()) {
      if (p && (p.age += dt) >= p.stays) puffs[k] = null
      if (!puffs[k] || this.calm) {
        this.disc(k + 1, burn, 0, 0, 0, 1)
        continue
      }
      some = true
      const q = p!
      const t = q.age / q.stays
      const line = k < LINE
      // (a breath is quick at the lips and then hangs, and goes up with what is warm)
      if (!line) q.go.multiplyScalar(Math.exp(-dt * 1.9))
      q.at.addScaledVector(q.go, dt)
      if (!line) q.at.y += dt * 0.07 * t
      else q.at.x += dt * 0.02 * Math.sin(q.age * 5 + k)
      const fade = Math.min(1, q.age / (line ? 0.12 : 0.07)) * (1 - t) ** (line ? 1.3 : 0.9)
      this.disc(k + 1, q.at, q.size * (1 + (line ? 1.9 : 3.4) * Math.sqrt(t)), q.much * fade, 0, line ? 2.6 : 1)
    }
    this.mesh.visible = some
    this.at.needsUpdate = this.how.needsUpdate = true
    // (its discs are told in the world's own places)
    this.mesh.matrixAutoUpdate = this.mesh.matrixWorldAutoUpdate = false
    this.mesh.matrixWorld.identity()
  }
  private breathe(of: { breath: number; stays: number }, k: number) {
    // (up from the lips and a little to the side that the hand is not at: never down over the chin and the neck)
    const aside = this.hold.side === 'L' ? -1 : 1
    const go = new Vector3(head.x, 0, head.z).normalize()
    const side = new Vector3(go.z, 0, -go.x).multiplyScalar(aside * (0.8 + 0.12 * Math.sin(k * 2.1)))
    go.add(side).setY(0.42 + 0.08 * Math.sin(k * 1.7)).normalize() // prettier-ignore
    const much = Math.min(1, 0.55 + this.drawn * 0.5)
    this.puffs[LINE + k] = {
      at: lips.clone().addScaledVector(head, 0.006),
      go: go.multiplyScalar((0.4 - 0.025 * k) * (0.85 + 0.15 * of.breath)),
      age: 0,
      stays: of.stays * (0.8 + 0.05 * k),
      size: 0.0095 * Math.sqrt(of.breath),
      much: 0.7 * much * Math.min(1.35, 0.6 + 0.4 * of.breath),
    }
  }
  private disc(k: number, at: Vector3, size: number, much: number, light: number, tall: number) {
    for (let i = k * 4; i < k * 4 + 4; i++) {
      this.at.setXYZ(i, at.x, at.y, at.z)
      this.how.setXYZW(i, size, much, light, tall)
    }
  }
  drop() {
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
  }
}
/** Is this something that smokes? */
export const smokes = (what: string) => Object.hasOwn(OF, what)
