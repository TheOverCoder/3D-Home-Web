import type { BufferAttribute, SkinnedMesh } from 'three'
import { least } from '../../physics/least'
import { much, on } from '../../physics/switch'
import { BONES } from '../bones'

// What goes round a soft body: a waistband, a belt. It is stretched, so it presses; the flesh is soft, so it gives; and both come to
// rest where the energy in the cloth and the energy in the flesh are least together (../../physics/least.ts). The flesh is as much as
// it was: what is pressed in under the band comes out over and under it. So a band that gives lies on the skin, and one of the same
// size that does not give goes into it: no number of a garment says how deep.

const SPOTS = 32
const STEP = 1 / 60
/** how far from the band's edge its dent goes, and how far what it pressed out does (metres) */
const [DENT, SWELL] = [0.012, 0.045]
/** how heavy a spot of the band is with the flesh that goes with it, kilos */
const KG = 0.05

export type Girth = {
  /** half its width, in front and behind (metres), where the band lies */
  round: readonly [wide: number, front: number, back: number]
  /** how high the band is (metres) */
  high: number
  /** how hard the cloth pulls back: newtons a metre of it, stretched to twice its length */
  pulls: number
  /** how hard the flesh pushes back: newtons on a square metre, a metre deep (its stiffness by how thick it is) */
  flesh: number
}
/** how long the band is at rest when it is closed, of the way round them: less than 1 is small on them */
export class Band {
  /** how deep each place is pressed in (metres) */
  readonly deep = new Float64Array(SPOTS)
  private readonly v = new Float64Array(SPOTS)
  /** places on the skin, and the way out at each (x, z) */
  private readonly at: [number, number][] = []
  private readonly out: [number, number][] = []
  /** the way round them, and how much of it is each place's */
  readonly way: number
  private readonly part: number[]
  /** how long it is at rest now */
  rest: number
  private left = 0
  constructor(readonly g: Girth) {
    const [w, f, b] = g.round
    for (let k = 0; k < SPOTS; k++) {
      const a = (k / SPOTS) * Math.PI * 2
      const [s, c] = [Math.sin(a), Math.cos(a)]
      const d = c > 0 ? f : b
      this.at.push([s * w, c * d])
      const l = Math.hypot(s / w, c / d)
      this.out.push([s / w / l, c / d / l])
    }
    const long = this.at.map((p, k) => dist(p, this.at[(k + 1) % SPOTS]))
    this.part = long.map((l, k) => (l + long[(k + SPOTS - 1) % SPOTS]) / 2)
    this.way = long.reduce((s, l) => s + l, 0)
    this.rest = this.way
  }
  step(dt: number) {
    const pulls = on('tight') ? this.g.pulls * this.g.high * much('tight') : 0
    // (what does not give is hard: nothing goes into it)
    const gives = on('soft') ? (this.g.flesh * this.g.high) / much('soft') : 1e9
    for (this.left += dt; this.left > 1e-9; this.left -= STEP) {
      const one = this.rest / this.way
      least(this.deep, this.v, KG, STEP, (d, g, H) => {
        let e = 0
        for (let k = 0; k < SPOTS; k++) {
          const into = Math.max(0, d[k])
          const s = gives * this.part[k]
          e += 0.5 * s * into * into
          if (g) g[k] += s * into
          if (H) H[k * SPOTS + k] += into ? s : 0
          const j = (k + 1) % SPOTS
          const [p, q] = [this.now(d, k), this.now(d, j)]
          const long = dist(p, q)
          const was = dist(this.at[k], this.at[j]) * one
          // (a band pulls and does not push)
          if (long <= was) continue
          const pull = pulls / was
          e += 0.5 * pull * (long - was) ** 2
          const u = [(q[0] - p[0]) / long, (q[1] - p[1]) / long]
          const [a, b] = [u[0] * this.out[k][0] + u[1] * this.out[k][1], -(u[0] * this.out[j][0] + u[1] * this.out[j][1])]
          if (g) {
            g[k] += pull * (long - was) * a
            g[j] += pull * (long - was) * b
          }
          if (H) {
            H[k * SPOTS + k] += pull * a * a
            H[j * SPOTS + j] += pull * b * b
            H[k * SPOTS + j] += pull * a * b
            H[j * SPOTS + k] += pull * a * b
          }
        }
        return e
      })
    }
  }
  private now(d: Float64Array, k: number): [number, number] {
    return [this.at[k][0] - this.out[k][0] * d[k], this.at[k][1] - this.out[k][1] * d[k]]
  }
  /** how much it is stretched now (0: not at all), and by how many newtons it pulls */
  get stretched() {
    let long = 0
    for (let k = 0; k < SPOTS; k++) long += dist(this.now(this.deep, k), this.now(this.deep, (k + 1) % SPOTS))
    return Math.max(0, long / this.rest - 1)
  }
  /** How deep it goes on paper, round a body as long round as this one: what the cloth pulls with at a radius is what the flesh pushes
   *  back with there, flesh × deep × radius = pulls × (2π × (radius − deep) − rest) ÷ rest. */
  get book() {
    const { pulls, flesh } = this.g
    return (pulls * (this.way - this.rest)) / this.rest / ((flesh * this.way) / (2 * Math.PI) + (2 * Math.PI * pulls) / this.rest)
  }
  /** How much further in a place is, `up` over the middle of the band and so far round (radians from the front): less than nothing is
   *  out. What is pressed in comes out beside it, as much of it. */
  moved(angle: number, up: number): number {
    const u = ((angle / (Math.PI * 2) + 1) % 1) * SPOTS
    const k = Math.floor(u) % SPOTS
    const d = this.deep[k] + (this.deep[(k + 1) % SPOTS] - this.deep[k]) * (u - Math.floor(u))
    const z = Math.max(0, Math.abs(up) - this.g.high / 2)
    const dent = Math.exp(-((z / DENT) ** 2))
    if (!on('volume')) return d * dent
    return d * (dent - swell * (this.g.high / 2 + DENT * HALF) * (z / SWELL) ** 2 * Math.exp(-((z / SWELL) ** 2)))
  }
}
/** the room under e^(−z²) and under z²·e^(−z²), from nothing on */
const HALF = Math.sqrt(Math.PI) / 2
const swell = 1 / (SWELL * (HALF / 2))
const dist = (p: readonly [number, number], q: readonly [number, number]) => Math.hypot(q[0] - p[0], q[1] - p[1])

/** Where a drawn body and all that lies on it is pressed by a band: its corners near there go in and out with it. */
export class Pressed {
  private readonly near: number[] = []
  private readonly p: Float32Array
  private readonly n: Float32Array
  constructor(
    private readonly mesh: SkinnedMesh,
    private readonly band: Band,
    /** how high the middle of the band is, in the mesh as it was made */
    private readonly y: number,
  ) {
    const g = mesh.geometry
    const [P, I, W] = ['position', 'skinIndex', 'skinWeight'].map((k) => (g.attributes[k] as BufferAttribute).array)
    this.p = Float32Array.from(P)
    this.n = Float32Array.from(g.attributes.normal.array)
    const reach = band.g.high / 2 + 3 * SWELL
    for (let v = 0; v < P.length / 3; v++) {
      if (Math.abs(P[v * 3 + 1] - y) > reach) continue
      let arms = 0
      for (let t = 0; t < 4; t++) if (/^(arm|elbow|wrist|fingers)/.test(BONES[I[v * 4 + t]])) arms += W[v * 4 + t]
      if (!arms) this.near.push(v)
    }
  }
  step() {
    const { geometry: g } = this.mesh
    const [P, N] = [g.attributes.position as BufferAttribute, g.attributes.normal as BufferAttribute]
    const E = 0.002
    for (const v of this.near) {
      const [x, y, z] = [this.p[v * 3], this.p[v * 3 + 1] - this.y, this.p[v * 3 + 2]]
      const l = Math.hypot(x, z) || 1
      const a = Math.atan2(x, z)
      const d = this.band.moved(a, y)
      P.setXYZ(v, x - (x / l) * d, y + this.y, z - (z / l) * d)
      // (and the light falls on it as it slopes now)
      const slope = (this.band.moved(a, y + E) - this.band.moved(a, y - E)) / (2 * E)
      const [nx, ny, nz] = [this.n[v * 3], this.n[v * 3 + 1], this.n[v * 3 + 2]]
      const m = ny + ((nx * x + nz * z) / l) * slope
      const k = 1 / (Math.hypot(nx, m, nz) || 1)
      N.setXYZ(v, nx * k, m * k, nz * k)
    }
    P.needsUpdate = N.needsUpdate = true
  }
  drop() {
    const { geometry: g } = this.mesh
    ;(g.attributes.position as BufferAttribute).copyArray(this.p).needsUpdate = true
    ;(g.attributes.normal as BufferAttribute).copyArray(this.n).needsUpdate = true
  }
}
