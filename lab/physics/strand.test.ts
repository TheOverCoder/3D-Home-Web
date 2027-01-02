import { expect, it } from 'vitest'
import { bendOf, HAIR, standsTo, Strand, twistOf, weighs, type Solid } from './strand'

// A hair against answers that are worked out without it. What each may be off is a promise too.
const [EI, GJ, KG, G] = [bendOf(HAIR), twistOf(HAIR), weighs(HAIR), 9.81]
const H = 1 / 120
const near = (got: number, book: number, by: number, what = '') => expect(Math.abs(got / book - 1), `${what} ${got.toPrecision(5)}, the book ${book.toPrecision(5)}`).toBeLessThan(by)
/** one that leaves the skin along (ux, uy), and is straight */
const grow = (n: number, long: number, ux: number, uy: number, ei = EI) => {
  const s = new Strand(n, long, ei, GJ, KG)
  s.from.set([-ux * s.l, -uy * s.l, 0])
  s.put()
  return s
}
const go = (s: Strand, secs: number, each?: (t: number) => void, solid?: Solid) => {
  for (let k = 1; k <= Math.round(secs / H); k++) {
    each?.(k * H)
    s.step(H, solid)
  }
  return s
}
const tip = (s: Strand) => s.x.slice(-3)
/** how long from one way through the middle to the next but one */
const times = (s: Strand, secs: number, mid: number, axis: number, each?: (t: number) => void) => {
  const over: number[] = []
  let was = tip(s)[axis] - mid
  go(s, 0)
  for (let k = 1; k <= Math.round(secs / H); k++) {
    each?.(k * H)
    s.step(H)
    const is = tip(s)[axis] - mid
    if (was > 0 && is <= 0) over.push((k - is / (is - was)) * H)
    was = is
  }
  return (over[over.length - 1] - over[0]) / (over.length - 1)
}
/** the shape of a heavy hair by itself: EI·θ″ = λ·g·(L − s)·cosθ, θ(0) as it leaves, θ′(L) = 0, in 2000 pieces (Newton) */
function shape(long: number, up: number) {
  const N = 2000
  const ds = long / N
  const q = Array.from({ length: N + 1 }, (_, i) => -Math.PI / 2 + (up + Math.PI / 2) * Math.exp((-i * ds) / 0.05))
  for (let round = 0; round < 50; round++) {
    const [c, r] = [new Float64Array(N + 1), new Float64Array(N + 1)]
    let most = 0
    for (let i = 1; i <= N; i++) {
      const w = ((KG * G * (long - i * ds)) / EI) * ds * ds
      const next = i === N ? q[N - 1] : q[i + 1]
      const f = next - 2 * q[i] + q[i - 1] - w * Math.cos(q[i])
      const b = -2 + w * Math.sin(q[i])
      const [lo, hi] = [i === N ? 2 : 1, i === N ? 0 : 1]
      const d = b - lo * c[i - 1]
      c[i] = hi / d
      r[i] = (-f - lo * r[i - 1]) / d
    }
    for (let i = N; i > 0; i--) {
      if (i < N) r[i] -= c[i] * r[i + 1]
      q[i] += r[i]
      most = Math.max(most, Math.abs(r[i]))
    }
    if (most < 1e-10) break
  }
  let [x, y] = [0, 0]
  for (let i = 0; i < N; i++) {
    x += Math.cos((q[i] + q[i + 1]) / 2) * ds
    y += Math.sin((q[i] + q[i + 1]) / 2) * ds
  }
  return { x, y }
}

it('what rules a hair is five centimetres', () => near(standsTo(HAIR), 0.0501, 0.01))
it('a level hair droops: λ·g·L⁴ / 8EI', () => {
  for (const long of [0.02, 0.03]) {
    const s = grow(10, long, 1, 0)
    s.rub = 60
    go(s, 3)
    near(-tip(s)[1], (KG * G * long ** 4) / (8 * EI), 0.02)
  }
})
it('a long hair that leaves the skin level or up hangs in the shape of the heavy beam', () => {
  for (const [long, up] of [
    [0.05, 0],
    [0.1, 0],
    [0.2, 0],
    [0.1, 0.8],
    [0.25, 0.5],
  ]) {
    const s = grow(16, long, Math.cos(up), Math.sin(up))
    s.rub = 8
    go(s, 6)
    const [b, [x, y]] = [shape(long, up), tip(s)]
    expect(Math.hypot(x - b.x, y - b.y) / long, `${long} ${up}: ${x.toFixed(4)}, ${y.toFixed(4)}; the book ${b.x.toFixed(4)}, ${b.y.toFixed(4)}`).toBeLessThan(0.02)
  }
})
it('a hair of five centimetres swings by its stiffness 7.85 times a second', () => {
  const s = grow(10, 0.05, 1, 0)
  s.g = 0
  for (let i = 1; i <= 10; i++) s.x[3 * i + 1] = 0.0015 * (i / 10) ** 2
  near(1 / times(s, 2, 0, 1), ((3.516 / (2 * Math.PI)) * Math.sqrt(EI / KG)) / 0.05 ** 2, 0.03)
})
it('a tail swings as a chain that hangs: 2π / 1.2024·√(g / L), and does not tire by the reckoning', () => {
  const s = grow(12, 0.25, 0, -1, 0)
  // (its slowest way to swing, J₀(2.405·√(1 − s/L)))
  const J0 = (z: number) => 1 - z ** 2 / 4 + z ** 4 / 64 - z ** 6 / 2304 + z ** 8 / 147456
  s.put((i) => [0.02 * J0(2.4048 * Math.sqrt(1 - i / 12)), -i * s.l, 0])
  s.x[0] = 0
  near(times(s, 8, 0, 0), (2 * Math.PI) / (1.2024 * Math.sqrt(G / 0.25)), 0.01)
  let most = 0
  go(s, 1.5, () => (most = Math.max(most, Math.abs(tip(s)[0]))))
  expect(most).toBeGreaterThan(0.018)
})
it('the tail of who runs sways to the sides by itself when the steps are twice as quick as its swing, and not when they are slower or quicker (Keller)', () => {
  // (a soft tail of 25 cm swings 1.20 times a second)
  const sways = (steps: number) => {
    const s = grow(10, 0.25, 0, -1, 0)
    s.put((i) => [0.002 * (i / 10), -i * s.l, 0])
    s.rub = 0.2
    // (shaken by a third of its weight, however quick)
    const far = (0.3 * G) / (2 * Math.PI * steps) ** 2
    let most = 0
    go(s, 25, (t) => {
      const y = far * Math.sin(2 * Math.PI * steps * t)
      s.root[1] = y
      s.from[1] = y + s.l
      if (t > 20) most = Math.max(most, Math.abs(tip(s)[0]))
    })
    return most
  }
  const all = [1.6, 2, 2.4, 2.8, 3.6].map(sways)
  const says = all.map((a) => (a * 100).toFixed(2)).join(' ')
  expect(all[2], says).toBeGreaterThan(0.05)
  for (const k of [0, 1, 3, 4]) expect(all[k], says).toBeLessThan(0.003)
})
it('a curl opens by its weight: λ·g·L²·R² / 2GJ, and never to more than its hair', () => {
  const hangs = (long: number, R: number, rest: number) => {
    const s = new Strand(12, long, 0, GJ, KG)
    s.curl = R
    s.rest = rest
    s.from.set([0, s.l, 0])
    s.put()
    s.rub = 6
    go(s, 5)
    return -tip(s)[1]
  }
  near(hangs(0.2, 0.01, 0.1), 0.02 + (KG * G * 0.2 ** 2 * 0.01 ** 2) / (2 * GJ), 0.02)
  near(hangs(0.1, 0.005, 0.2), 0.02 + (KG * G * 0.1 ** 2 * 0.005 ** 2) / (2 * GJ), 0.02)
  // (long and wide: straight from the head down to where less than (1 − rest)·GJ / R² hangs under it, and then half opened)
  const [long, R, rest] = [0.4, 0.025, 0.1]
  const curly = ((1 - rest) * GJ) / (KG * G * R * R)
  near(hangs(long, R, rest), long - curly + (curly * (1 + rest)) / 2, 0.02)
})
it('a hair that is drawn over a bar is held by it (Euler’s rope, e^(μπ), and the weight of what lies on the bar)', () => {
  // (the root can pull, not push: so the side it is on is the short one)
  const [r, MU, a, b] = [0.02, 0.25, 0.04, 0.15]
  const bar: Solid = (x, y, _, out) => {
    const d = Math.hypot(x, y) || 1e-9
    out.set([x / d, y / d, 0, 0, 0, 0])
    return d - r
  }
  for (const way of [-1, 1]) {
    const long = a + Math.PI * r + b
    const s = new Strand(48, long, 0, GJ, KG)
    s.grip = [MU, MU]
    s.rub = 3
    const from = (y: number) => {
      s.root.set([-r, -y, 0])
      s.from.set([-r, -y - s.l, 0])
    }
    from(a)
    s.put((i) => {
      const q = i * s.l
      if (q < a) return [-r, q - a, 0]
      if (q < a + Math.PI * r) return [-r * Math.cos((q - a) / r), r * Math.sin((q - a) / r), 0]
      return [r, -(q - a - Math.PI * r), 0]
    })
    // (the pull along the bar, from what hangs on its far side: dT/dφ = λ·g·r·cosφ + way·μ·(T + λ·g·r·sinφ))
    let T = b + way * 0.015
    for (let i = 20000; i > 0; i--) {
      const f = ((i - 0.5) / 20000) * Math.PI
      T -= (r * Math.cos(f) + way * MU * (T + r * Math.sin(f))) * (Math.PI / 20000)
    }
    let [sum, k] = [0, 0]
    go(s, 2, (t) => {
      from(a - way * 0.01 * t)
      if (t > 1) sum += s.pulls[0]
      if (t > 1) k++
    }, bar) // prettier-ignore
    near(sum / k / (KG * G) + a - way * 0.015, T, 0.06, `${way}`)
  }
})
it('what comes at a hair quickly takes it along and never goes through it; what was in it already comes out slowly', () => {
  const s = new Strand(12, 0.3, EI, GJ, KG)
  // (a wall that faces x, and goes that way three metres a second)
  let [face, goes] = [-0.002, 0]
  const wall: Solid = (x, _y, _z, out) => {
    out.set([1, 0, 0, goes, 0, 0])
    return x - face
  }
  const from = (x: number) => {
    s.root.set([x, 0, 0])
    s.from.set([x, s.l, 0])
  }
  from(0)
  s.put()
  let deep = 0
  for (let t = 0; t < 12; t++) {
    goes = 3 / 60
    face += goes
    from(face + 0.002)
    s.step(1 / 60, wall)
    for (let i = 1; i <= s.n; i++) deep = Math.max(deep, face - s.x[3 * i])
  }
  expect(deep).toBeLessThan(0.0005)
  // (and now the wall is all at once two centimetres further on)
  goes = 0
  s.v.fill(0)
  face += 0.02
  from(face + 0.002)
  const was = Array.from({ length: s.n }, (_, i) => s.x[3 * i + 3])
  s.step(1 / 60, wall)
  for (let i = 6; i < s.n; i++) expect(s.x[3 * i + 3] - was[i]).toBeLessThan(0.02)
  go(s, 0.5, () => {}, wall)
  for (let i = 1; i <= s.n; i++) expect(face - s.x[3 * i]).toBeLessThan(0.0005)
})
