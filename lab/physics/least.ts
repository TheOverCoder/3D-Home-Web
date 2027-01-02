// The one law under the others: a thing goes where the energy of its moving and the energy that is held in it are least together,
//   min  ½·m·(x − x̂)² / h²  +  ΣE(x)
// (x̂: where it would be by itself). What is held, stretched, pressed or lifted, is written as its energy, and the step is the same
// for all: Newton's, halved until the energy falls, so that no matter and no step can throw it. It damps what swings by itself, so
// it is for what settles and not for what swings.

/** What is held in it at `x`: the energy, and into `g` and `H` (rows one after the other) what more of each `x` would add. */
export type Held = (x: Float64Array, g: Float64Array | null, H: Float64Array | null) => number

/** Where `x` comes to in a step of `h`, from where it was and how fast it went (both are changed). `m`: how heavy each is. */
export function least(x: Float64Array, v: Float64Array, m: number, h: number, held: Held) {
  const n = x.length
  const [was, by, g, H] = [x.slice(), x.map((q, i) => q + h * v[i]), new Float64Array(n), new Float64Array(n * n)]
  const k = m / (h * h)
  const all = (at: Float64Array) => at.reduce((e, q, i) => e + 0.5 * k * (q - by[i]) ** 2, held(at, null, null))
  let now = all(x)
  for (let round = 0; round < 12; round++) {
    g.fill(0)
    H.fill(0)
    held(x, g, H)
    for (let i = 0; i < n; i++) {
      g[i] += k * (x[i] - by[i])
      H[i * n + i] += k
    }
    const d = solved(H, g, n)
    let [part, most] = [1, 0]
    for (const q of d) most = Math.max(most, Math.abs(q))
    for (; part > 1e-4; part /= 2) {
      const next = x.map((q, i) => q - part * d[i])
      const e = all(next)
      if (e > now) continue
      x.set(next)
      now = e
      break
    }
    if (most < 1e-7 || part <= 1e-4) break
  }
  for (let i = 0; i < n; i++) v[i] = (x[i] - was[i]) / h
}
/** A·x = b, where A is the same on both sides of its middle line and pushes back whichever way (Cholesky) */
function solved(A: Float64Array, b: Float64Array, n: number): Float64Array {
  const x = b.slice()
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= i; j++) {
      let s = A[i * n + j]
      for (let k = 0; k < j; k++) s -= A[i * n + k] * A[j * n + k]
      A[i * n + j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / A[j * n + j]
    }
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < i; k++) x[i] -= A[i * n + k] * x[k]
    x[i] /= A[i * n + i]
  }
  for (let i = n - 1; i >= 0; i--) {
    for (let k = i + 1; k < n; k++) x[i] -= A[k * n + i] * x[k]
    x[i] /= A[i * n + i]
  }
  return x
}
