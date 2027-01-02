// One hair, or a wisp of loose ones: a thing that is long and thin, does not grow longer, bends by its stiffness and hangs by its
// weight. Points with a mass, and three laws:
//   it bends:  F = −∂/∂x ½·EI·∫κ²          it hangs:  F = m·g          every piece stays as long as it is (and nothing is in a body)
// Newton's second law in steps (Verlet), and the lengths held by a pull along each piece (Ryckaert, Ciccotti, Berendsen 1977): all the
// pulls of a chain at once, which is three numbers a piece. Nothing is lost by it, so what tires a swing is only what we say does.
// A wisp of hairs that slide on one another is as stiff and as heavy as all of them: it goes as one hair does, so a chain has the
// numbers of ONE hair however many it stands for (Goldstein, Warren, Ball 2012: the length that rules is ℓ = (EI / λg)^⅓, 5 cm).
// A curl is a coil: the chain is its axis, and a pull opens it as a spring, k = GJ / (l·R²), until it is straight.

/** How thick (metres) and stiff (newtons a square metre) a hair is, and how heavy (kilos a cube of a metre). */
export type Hair = { d: number; E: number; rho: number }
/** of 80 µm, E 4 GPa, 1300 kg/m³ (Goldstein 2012; 50 to 100 µm are met) */
export const HAIR: Hair = { d: 80e-6, E: 4e9, rho: 1300 }
/** how hard it is to bend (EI, N·m²), to twist (GJ; as of a matter that is the same every way, ν = 0.35), and how heavy (kilos a metre) */
export const bendOf = (o: Hair) => (o.E * Math.PI * o.d ** 4) / 64
export const twistOf = (o: Hair) => bendOf(o) / 1.35
export const weighs = (o: Hair) => (o.rho * Math.PI * o.d ** 2) / 4
/** what is shorter than this stands, what is longer hangs (metres): ℓ = (EI / λg)^⅓ */
export const standsTo = (o: Hair, g = 9.81) => (bendOf(o) / (weighs(o) * g)) ** (1 / 3)

/** What the chain may not go into. How far p is out of it (less than nothing: in), which way is out, and how far the place goes in this step. `i`: which point asks.
 *  The last of `out`: how many times more it is held there than `grip` says (1 if nothing is said). */
export type Solid = (x: number, y: number, z: number, out: Float64Array, i: number) => number

/** how fast what is in something comes out of it (metres a second) */
const OUT = 0.3

export class Strand {
  /** where each point is, the root first, and how fast it goes */
  readonly x: Float64Array
  readonly v: Float64Array
  /** the root, and where the hair comes from in the skin: a piece before it (this is how it leaves the head) */
  readonly root = new Float64Array(3)
  readonly from = new Float64Array(3)
  /** metres of hair in a piece */
  readonly l: number
  /** of a curl: how round (metres; 0: straight), and how long its axis is by itself against its hair (0 to 1) */
  curl = 0
  rest = 1
  /** how much of a swing is lost (a second), and what it is held by on what it lies on: towards its tip, and back */
  rub = 0
  grip: [number, number] = [0, 0]
  /** how hard the air drags at it: a second, for each metre a second between them; 0: no air */
  air = 0
  g = 9.81
  readonly wind = new Float64Array(3)
  /** newtons each piece was pulled by in the last step */
  readonly pulls: Float64Array
  /** how nearly each piece is as long as it is (of its length), and how many times the lengths and what it lies on are asked in turn */
  exact = 1e-7
  /** it does not grow longer (a trial may take that away) */
  keeps = true
  rounds = 12
  private readonly y: Float64Array
  private readonly P: Float64Array
  private readonly D: Float64Array
  private readonly pull: Float64Array
  private readonly push: Float64Array
  private readonly hold: Float64Array
  private readonly went: Float64Array
  private readonly held: Float64Array
  private readonly rows: Float64Array[]
  private readonly had = new Float64Array(6)
  constructor(
    readonly n: number,
    readonly long: number,
    public EI: number,
    public GJ: number,
    public kg: number,
  ) {
    this.l = long / n
    const all = () => new Float64Array(3 * (n + 1))
    ;[this.x, this.v, this.y, this.P, this.D] = [all(), all(), all(), all(), all()]
    ;[this.pulls, this.pull] = [new Float64Array(n), new Float64Array(n)]
    this.push = new Float64Array(n + 1)
    this.hold = all()
    this.flat = new Float64Array(8 * (n + 1))
    this.told = new Float64Array(12 * (n + 1))
    this.went = all()
    this.held = new Float64Array(n)
    this.rows = Array.from({ length: 3 }, () => new Float64Array(n + 1))
  }
  /** Puts it at its root, straight on or as `at` says, still. */
  put(at?: (i: number) => [number, number, number]) {
    const [r, f] = [this.root, this.from]
    for (let i = 0; i <= this.n; i++) for (let t = 0; t < 3; t++) this.x[3 * i + t] = at ? at(i)[t] : r[t] + (r[t] - f[t]) * i * this.rest
    this.v.fill(0)
    this.had.set([...r, ...f])
  }
  /** A step of h, in as many parts as its quickest way to swing asks. The root and where it comes from are put where they will be. */
  step(h: number, solid?: Solid) {
    const { l, had, root, from, pulls } = this
    const w = Math.sqrt((24 * this.EI) / (this.kg * l ** 4) + (this.curl ? (4 * this.GJ) / (this.kg * (l * this.curl) ** 2) : 0))
    // (and no piece may turn by more than a fifth of a round in a part)
    let fast = 0
    for (let i = 3; i < this.v.length; i++) fast = Math.max(fast, Math.abs(this.v[i] - this.v[i - 3]))
    const parts = Math.min(200, Math.max(solid ? 4 : 2, Math.ceil(h * w), Math.ceil((h * fast) / l / 0.2)))
    pulls.fill(0)
    const end = [...root, ...from]
    const at = [0, 0, 0, 0, 0, 0]
    for (let k = 1; k <= parts; k++) {
      for (let t = 0; t < 6; t++) at[t] = had[t] + ((end[t] - had[t]) * k) / parts
      this.part(h / parts, at, 1 - k / parts, parts, k === 1, solid)
    }
    for (let i = 0; i < this.n; i++) pulls[i] /= parts
    had.set(end)
  }
  private part(h: number, at: number[], left: number, parts: number, first: boolean, solid?: Solid) {
    const { n, l, x, v, y, P, curl } = this
    const light = 1 / (this.kg * l)
    const B = (this.EI / l ** 3) * light * h * h
    const spring = curl ? (this.GJ / (l * curl * curl)) * light * h * h : 0
    const keeps = Math.exp(-this.rub * h)
    // on as it went, and down
    for (let i = 1; i <= n; i++) {
      let s = 1
      if (this.air) s = 1 / (1 + this.air * h * Math.hypot(v[3 * i] - this.wind[0], v[3 * i + 1] - this.wind[1], v[3 * i + 2] - this.wind[2]))
      for (let t = 0; t < 3; t++) y[3 * i + t] = x[3 * i + t] + (this.wind[t] * (1 - s) + v[3 * i + t] * s * keeps) * h
      y[3 * i + 1] -= this.g * h * h
    }
    // (the last point has half a piece, and so is twice as light)
    const w = (i: number) => (i < 1 ? 0 : i === n ? 2 : 1)
    // it bends: ½·EI/l³·|a − 2b + c|² at every point between two pieces; the root has but half a piece to bend in, and is twice as stiff
    if (B)
      for (let j = 0; j < n; j++)
        for (let t = 0; t < 3; t++) {
          const a = j ? x[3 * j - 3 + t] : x[t] + this.had[3 + t] - this.had[t]
          const f = B * (j ? 1 : 2) * (a - 2 * x[3 * j + t] + x[3 * j + 3 + t])
          if (j > 1) y[3 * j - 3 + t] -= f
          if (j) y[3 * j + t] += 2 * f
          y[3 * j + 3 + t] -= f * w(j + 1)
        }
    for (let i = 0; i < n; i++) {
      const [a, b, c] = [x[3 * i + 3] - x[3 * i], x[3 * i + 4] - x[3 * i + 1], x[3 * i + 5] - x[3 * i + 2]]
      const d = Math.sqrt(a * a + b * b + c * c) || 1e-12
      P[3 * i] = a / d
      P[3 * i + 1] = b / d
      P[3 * i + 2] = c / d
      // (a curl is a spring)
      if (spring)
        for (let t = 0; t < 3; t++) {
          const f = spring * (d - l * this.rest) * P[3 * i + t]
          if (i) y[3 * i + t] += f
          y[3 * i + 3 + t] -= f * w(i + 1)
        }
    }
    for (let t = 0; t < 3; t++) y[t] = at[t]
    this.pull.fill(0)
    this.push.fill(0)
    this.hold.fill(0)
    if (solid) this.asks(solid, left, parts, h, first)
    for (let round = 0; round < (solid ? this.rounds : 1); round++) {
      this.lengths()
      if (!solid || !this.out()) break
      if (round === this.rounds - 1) this.lengths()
    }
    for (let i = 0; i < n; i++) this.pulls[i] += this.pull[i] / light / (h * h)
    for (let i = 0; i < 3 * (n + 1); i++) v[i] = (y[i] - x[i]) / h
    x.set(y)
  }
  /** how many parts so far were too fast for the pulls, and were put right piece by piece */
  lost = 0
  /** Every piece as long as it is, by a pull along the way it lay; a curl only no longer. */
  private lengths() {
    if (!this.keeps) return
    const { n, l, y, pull, curl } = this
    const { went, held } = this
    went.set(y)
    held.set(pull)
    if (this.pulled()) return
    // (a whip's end may turn further in a part than a pull along the way it lay can follow: from the root on, each where it was going)
    this.lost++
    y.set(went)
    pull.set(held)
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(y[3 * i + 3] - y[3 * i], y[3 * i + 4] - y[3 * i + 1], y[3 * i + 5] - y[3 * i + 2]) || 1e-12
      if (d > l || !curl) for (let t = 0; t < 3; t++) y[3 * i + 3 + t] = y[3 * i + t] + ((y[3 * i + 3 + t] - y[3 * i + t]) * l) / d
    }
  }
  private pulled(): boolean {
    const { n, l, y, P, D, pull, curl } = this
    const [lo, hi, r] = this.rows
    const w = (i: number) => (i < 1 ? 0 : i === n ? 2 : 1)
    const dot = (i: number, j: number) => D[3 * i] * P[3 * j] + D[3 * i + 1] * P[3 * j + 1] + D[3 * i + 2] * P[3 * j + 2]
    for (let round = 0; round < 8; round++) {
      let most = 0
      for (let i = 0; i < n; i++) {
        const [a, b, c] = [y[3 * i + 3] - y[3 * i], y[3 * i + 4] - y[3 * i + 1], y[3 * i + 5] - y[3 * i + 2]]
        const d = Math.sqrt(a * a + b * b + c * c) || 1e-12
        D[3 * i] = a / d
        D[3 * i + 1] = b / d
        D[3 * i + 2] = c / d
        r[i] = d - l
        hi[i] = curl && r[i] < 0 && pull[i] <= 0 ? 0 : 1
        if (hi[i]) most = Math.max(most, Math.abs(r[i]))
      }
      if (most < this.exact * l) return true
      if (!(most < 10 * l)) return false
      // (three numbers a piece: down the chain, and back up)
      for (let i = 0; i < n; i++) {
        if (!hi[i]) {
          lo[i] = r[i] = 0
          continue
        }
        const before = i && hi[i - 1] !== 0 ? -w(i) * dot(i, i - 1) : 0
        const mid = (w(i) + w(i + 1)) * dot(i, i) - (i ? before * lo[i - 1] : 0)
        r[i] = (r[i] - (i ? before * r[i - 1] : 0)) / mid
        lo[i] = i < n - 1 ? (-w(i + 1) * dot(i, i + 1)) / mid : 0
      }
      for (let i = n - 1; i >= 0; i--) {
        if (!hi[i]) continue
        if (i < n - 1) r[i] -= lo[i] * (hi[i + 1] ? r[i + 1] : 0)
      }
      for (let i = 0; i < n; i++) {
        let f = r[i]
        if (curl && pull[i] + f < 0) f = -pull[i]
        pull[i] += f
        for (let t = 0; t < 3; t++) {
          y[3 * i + t] += f * w(i) * P[3 * i + t]
          y[3 * i + 3 + t] -= f * w(i + 1) * P[3 * i + t]
        }
      }
    }
    return false
  }
  /** what each point is near to in this part: the way out, how far on that the surface is, and how far the surface goes */
  private readonly flat: Float64Array
  /** the same, as it was told: the way out, where its face is at the step's end, how far it goes, how well it holds, where it was asked, and how far from there that is still true */
  private readonly told: Float64Array
  private asks(solid: Solid, left: number, parts: number, h: number, first: boolean) {
    const { n, x, flat, told, o } = this
    for (let i = 1; i <= n; i++) {
      const [e, k, j] = [3 * i, 8 * i, 12 * i]
      const [a, b, c] = [x[e], x[e + 1], x[e + 2]]
      // (a point that hardly went on has the same face before it: it is not asked again)
      if (first || (a - told[j + 8]) ** 2 + (b - told[j + 9]) ** 2 + (c - told[j + 10]) ** 2 > told[j + 11]) {
        o[6] = 1
        const d = solid(a, b, c, o, i)
        for (let t = 0; t < 3; t++) told[j + t] = o[t]
        told[j + 3] = d === 9 ? -9 : o[0] * a + o[1] * b + o[2] * c - d
        for (let t = 4; t < 8; t++) told[j + t] = o[t - 1]
        told[j + 8] = a
        told[j + 9] = b
        told[j + 10] = c
        told[j + 11] = Math.max(0.001, Math.min(0.008, d / 2)) ** 2
      }
      const [u, v, w] = [told[j], told[j + 1], told[j + 2]]
      // (the thing is asked where it will be at the step's end: the way it still has to go, and goes in this part, is taken off)
      const at = u * a + v * b + w * c
      const goes = u * told[j + 4] + v * told[j + 5] + w * told[j + 6]
      const d = told[j + 3] === -9 ? 9 : at - told[j + 3] + left * goes
      flat[k] = u
      flat[k + 1] = v
      flat[k + 2] = w
      // (what is in it already comes out at its leisure: to be thrown out would be a speed nobody gave it. What a thing that comes
      // at it pushes is pushed all the way)
      const was = Math.min(0, d + goes / parts)
      flat[k + 3] = at - (d - was) - Math.max(was, -OUT * h)
      for (let t = 4; t < 7; t++) flat[k + t] = told[j + t] / parts
      flat[k + 7] = told[j + 7]
    }
  }
  private readonly o = new Float64Array(7)
  /** What is in something goes out of it, and is held back along it by as much as it is pressed (Coulomb). True: something moved. */
  private out(): boolean {
    const { n, l, x, y, D, push, hold, flat } = this
    let moved = false
    for (let i = 1; i <= n; i++) {
      const k = 8 * i
      const [u, v, w] = [flat[k], flat[k + 1], flat[k + 2]]
      const d = u * y[3 * i] + v * y[3 * i + 1] + w * y[3 * i + 2] - flat[k + 3]
      if (d >= 0 && !push[i]) continue
      if (d < -Math.max(1e-4, this.exact * 10) * l) moved = true
      // (all that pressed it out in this part, which may grow less again but never pull; and all that held it back)
      const more = Math.max(-push[i], -d)
      push[i] += more
      y[3 * i] += more * u
      y[3 * i + 1] += more * v
      y[3 * i + 2] += more * w
      const a = y[3 * i] - x[3 * i] - flat[k + 4]
      const b = y[3 * i + 1] - x[3 * i + 1] - flat[k + 5]
      const c = y[3 * i + 2] - x[3 * i + 2] - flat[k + 6]
      const up = a * u + b * v + c * w
      const f0 = hold[3 * i] - a + up * u
      const f1 = hold[3 * i + 1] - b + up * v
      const f2 = hold[3 * i + 2] - c + up * w
      // (it would go towards its tip: what holds it points to the root)
      const j = 3 * Math.min(i, n - 1)
      const most = this.grip[f0 * D[j] + f1 * D[j + 1] + f2 * D[j + 2] < 0 ? 0 : 1] * flat[k + 7] * push[i]
      const s = Math.min(1, most / (Math.sqrt(f0 * f0 + f1 * f1 + f2 * f2) || 1))
      // (what holds it moves it too, and so its lengths must be asked again)
      if (Math.abs(f0 * s - hold[3 * i]) + Math.abs(f1 * s - hold[3 * i + 1]) + Math.abs(f2 * s - hold[3 * i + 2]) > 0.002 * l) moved = true
      y[3 * i] += f0 * s - hold[3 * i]
      y[3 * i + 1] += f1 * s - hold[3 * i + 1]
      y[3 * i + 2] += f2 * s - hold[3 * i + 2]
      hold[3 * i] = f0 * s
      hold[3 * i + 1] = f1 * s
      hold[3 * i + 2] = f2 * s
    }
    return moved
  }
}
