// Small drawings for printed and embroidered cloth: each a few shapes, kept as the distance to their edge, so they stay
// sharp from near and from far. A square from −0.5 to 0.5, up is up. Four layers each, one over the other: `leaf` (the
// fourth colour), `main` (the second), `detail` (the third), `dark` (a line that darkens what is under it).

/** How far inside a shape a place is (outside: below 0). */
export type Draw = (x: number, y: number) => number
export type Motif = { leaf?: Draw; main?: Draw; detail?: Draw; dark?: Draw }

const { abs, atan2, cos, hypot, max, min, PI, sin } = Math
export const disc =
  (cx: number, cy: number, r: number): Draw =>
  (x, y) =>
    r - hypot(x - cx, y - cy)
/** An oval, turned by `t`. */
export const oval = (cx: number, cy: number, rx: number, ry: number, t = 0): Draw => {
  const [c, s] = [cos(t), sin(t)]
  return (x, y) => {
    const [dx, dy] = [x - cx, y - cy]
    const [u, v] = [(dx * c + dy * s) / rx, (dy * c - dx * s) / ry]
    const a = hypot(u, v)
    if (a < 1e-6) return min(rx, ry)
    return (a * (1 - a)) / hypot(u / rx, v / ry)
  }
}
/** A stroke from one place to another, `w` half as wide at its start and `w2` at its end. */
export const line = (x0: number, y0: number, x1: number, y1: number, w: number, w2 = w): Draw => {
  const [ux, uy] = [x1 - x0, y1 - y0]
  const l = ux * ux + uy * uy || 1e-9
  return (x, y) => {
    const t = max(0, min(1, ((x - x0) * ux + (y - y0) * uy) / l))
    return w + (w2 - w) * t - hypot(x - x0 - ux * t, y - y0 - uy * t)
  }
}
export const any =
  (...l: Draw[]): Draw =>
  (x, y) => {
    let d = -9
    for (const f of l) d = max(d, f(x, y))
    return d
  }
export const both =
  (...l: Draw[]): Draw =>
  (x, y) => {
    let d = 9
    for (const f of l) d = min(d, f(x, y))
    return d
  }
export const less =
  (a: Draw, ...b: Draw[]): Draw =>
  (x, y) => {
    let d = a(x, y)
    for (const f of b) d = min(d, -f(x, y))
    return d
  }
export const fat =
  (a: Draw, by: number): Draw =>
  (x, y) =>
    a(x, y) + by
export const at =
  (a: Draw, dx: number, dy: number, size = 1, turn = 0): Draw =>
  (x, y) => {
    const [c, s] = [cos(turn), sin(turn)]
    const [u, v] = [(x - dx) / size, (y - dy) / size]
    return a(u * c + v * s, v * c - u * s) * size
  }
/** the same on both sides */
export const twin =
  (a: Draw): Draw =>
  (x, y) =>
    a(abs(x), y)
/** `n` of the same round the middle; `a` is drawn to the right of it */
export const round = (n: number, a: Draw, turn = 0): Draw => {
  const step = (PI * 2) / n
  return (x, y) => {
    const r = hypot(x, y)
    let t = atan2(y, x) - turn
    t -= Math.round(t / step) * step
    return a(r * cos(t), r * sin(t))
  }
}
export const petals = (n: number, from: number, long: number, wide: number, turn = PI / 2) => round(n, oval(from, 0, long, wide), turn)
/** A closed shape through its corners. */
export const poly = (...p: number[]): Draw => {
  const n = p.length / 2
  return (x, y) => {
    let d = 9
    let inside = false
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [ax, ay, bx, by] = [p[i * 2], p[i * 2 + 1], p[j * 2], p[j * 2 + 1]]
      const [ex, ey] = [bx - ax, by - ay]
      const t = max(0, min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1e-9)))
      d = min(d, hypot(x - ax - ex * t, y - ay - ey * t))
      if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside
    }
    return inside ? d : -d
  }
}
/** A smooth way through places, as strokes. */
export const way = (w: number, w2: number, ...p: number[]): Draw => {
  const n = p.length / 2
  const q: number[] = []
  const get = (i: number, a: number) => p[max(0, min(n - 1, i)) * 2 + a]
  const steps = 4
  for (let i = 0; i < n - 1; i++)
    for (let k = 0; k < steps; k++) {
      const t = k / steps
      for (const a of [0, 1]) {
        const [A, B, C, D] = [get(i - 1, a), get(i, a), get(i + 1, a), get(i + 2, a)]
        q.push(0.5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t * t + (3 * B - A - 3 * C + D) * t * t * t))
      }
    }
  q.push(get(n - 1, 0), get(n - 1, 1))
  const m = q.length / 2
  const l: Draw[] = []
  for (let i = 0; i < m - 1; i++) l.push(line(q[i * 2], q[i * 2 + 1], q[i * 2 + 2], q[i * 2 + 3], w + ((w2 - w) * i) / (m - 1), w + ((w2 - w) * (i + 1)) / (m - 1)))
  return any(...l)
}
/** A pointed leaf from its foot to its tip. */
export const leaf = (x0: number, y0: number, x1: number, y1: number, wide: number): Draw => {
  const l = hypot(x1 - x0, y1 - y0) / 2
  const [cx, cy, ux, uy] = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / (2 * l), (y1 - y0) / (2 * l)]
  // (two circles crossing)
  const r = (l * l + wide * wide) / (2 * wide)
  const o = r - wide
  return (x, y) => {
    const [u, v] = [(x - cx) * ux + (y - cy) * uy, abs((y - cy) * ux - (x - cx) * uy)]
    return abs(u) > l && v * l < o * (abs(u) - l) ? -hypot(abs(u) - l, v) : r - hypot(u, v + o)
  }
}
export const star = (n: number, r: number, inner: number, turn = PI / 2): Draw => {
  const p: number[] = []
  for (let k = 0; k < n * 2; k++) p.push(cos(turn + (k * PI) / n) * (k % 2 ? inner : r), sin(turn + (k * PI) / n) * (k % 2 ? inner : r))
  return poly(...p)
}
export const heart = (cx: number, cy: number, s: number): Draw =>
  any(line(cx, cy - 0.55 * s, cx + 0.235 * s, cy + 0.19 * s, 0.03 * s, 0.27 * s), line(cx, cy - 0.55 * s, cx - 0.235 * s, cy + 0.19 * s, 0.03 * s, 0.27 * s))
/** the same again and again, sideways or both ways (for what goes on without an end) */
export const again =
  (a: Draw, up = true): Draw =>
  (x, y) => {
    let d = -9
    for (const i of [-1, 0, 1]) for (const j of up ? [-1, 0, 1] : [0]) d = max(d, a(x + i, y + j))
    return d
  }
/** the same again in the corners of its square: rows that stand between one another */
const half =
  (a: Draw): Draw =>
  (x, y) =>
    max(a(x, y), a(x - (x < 0 ? -0.5 : 0.5), y - (y < 0 ? -0.5 : 0.5)))
export const ring = (cx: number, cy: number, r: number, w: number): Draw => {
  const a = disc(cx, cy, r)
  return (x, y) => w - abs(a(x, y))
}
export const spiral = (r0: number, r1: number, turns: number, w: number, from = 0): Draw => {
  const p: number[] = []
  const n = Math.ceil(turns * 7)
  for (let k = 0; k <= n; k++) p.push(cos(from + (k / n) * turns * PI * 2) * (r0 + ((r1 - r0) * k) / n), sin(from + (k / n) * turns * PI * 2) * (r0 + ((r1 - r0) * k) / n))
  return way(w * 0.8, w, ...p)
}

const flower5 = petals(5, 0.2, 0.17, 0.135)
const shard = (...p: number[]) => fat(poly(...p), 0.02)
const rosette = (gap: number, r: number, turn: number): Motif => ({
  // (a ring of three or four blots round a darker middle, no two alike)
  main: any(
    ...[0, 1, 2, 3]
      .filter((k) => k < 3 || gap > 0.07)
      .map((k) => {
        const [a, b] = [turn + k * (gap > 0.07 ? 1.57 : 2.09), 0.5 - gap * 3 + 0.12 * ((k * 7) % 3)]
        return way(0.075, 0.06, r * cos(a - b), r * 0.86 * sin(a - b), (r + 0.02) * cos(a), (r + 0.02) * 0.86 * sin(a), r * cos(a + b), r * 0.86 * sin(a + b))
      }),
  ),
  detail: oval(0, 0, r * 0.66, r * 0.55, turn),
})

/** The drawings by name, in the order they lie in the picture. */
export const MOTIFS = {
  dot: { main: disc(0, 0, 0.4) },
  ring: { main: ring(0, 0, 0.3, 0.07) },
  daisy: { main: petals(11, 0.235, 0.175, 0.06), detail: disc(0, 0, 0.115), dark: ring(0, 0, 0.118, 0.012) },
  daisyTurned: { main: petals(9, 0.22, 0.17, 0.075, 0.4), detail: disc(0.0, 0.0, 0.1), dark: ring(0, 0, 0.104, 0.012) },
  rose: {
    leaf: any(leaf(0.1, -0.12, 0.43, -0.3, 0.075), leaf(-0.12, -0.1, -0.42, -0.31, 0.075), leaf(-0.02, 0.15, 0.06, 0.45, 0.07)),
    main: any(petals(5, 0.17, 0.165, 0.16), disc(0, 0, 0.2)),
    detail: disc(0, 0, 0.13),
    dark: any(
      spiral(0.02, 0.17, 1.6, 0.013),
      way(0.012, 0.004, 0.17, 0.05, 0.27, 0.12, 0.26, 0.2),
      way(0.012, 0.004, -0.13, 0.13, -0.24, 0.14, -0.28, 0.06),
      way(0.012, 0.004, 0.02, -0.18, 0.08, -0.25, 0.17, -0.22),
    ),
  },
  tulip: {
    leaf: any(way(0.02, 0.022, 0, 0, 0.01, -0.22, -0.01, -0.45), leaf(0, -0.42, 0.25, -0.02, 0.055), leaf(0, -0.42, -0.22, -0.08, 0.05)),
    main: any(oval(0, 0.19, 0.13, 0.17), leaf(0.02, 0.04, 0.17, 0.44, 0.075), leaf(-0.02, 0.04, -0.17, 0.44, 0.075), leaf(0, 0.04, 0, 0.45, 0.09)),
    dark: any(way(0.004, 0.012, 0.07, 0.38, 0.055, 0.2, 0.01, 0.06), way(0.004, 0.012, -0.07, 0.38, -0.055, 0.2, -0.01, 0.06)),
  },
  blossom: {
    main: less(flower5, round(5, poly(0.4, 0, 0.32, 0.0, 0.42, 0.05), PI / 2), round(5, poly(0.4, 0, 0.32, 0, 0.42, -0.05), PI / 2)),
    detail: any(disc(0, 0, 0.055), round(5, any(line(0.05, 0, 0.13, 0, 0.007), disc(0.14, 0, 0.017)), PI / 2), round(5, any(line(0.04, 0, 0.1, 0, 0.006), disc(0.105, 0, 0.013)), PI / 2 + PI / 5)),
  },
  sprig: {
    leaf: any(way(0.014, 0.01, 0.02, -0.44, -0.03, -0.2, 0.02, 0.1), leaf(-0.02, -0.25, -0.24, -0.1, 0.05), leaf(-0.02, -0.3, 0.2, -0.18, 0.05)),
    main: any(
      oval(0.02, 0.34, 0.05, 0.08),
      oval(-0.07, 0.22, 0.048, 0.07, 0.5),
      oval(0.11, 0.23, 0.048, 0.07, -0.5),
      oval(-0.09, 0.08, 0.05, 0.07, 0.6),
      oval(0.11, 0.09, 0.05, 0.07, -0.6),
      oval(0.01, 0.15, 0.05, 0.07),
    ),
  },
  ditsy: {
    leaf: any(leaf(-0.03, -0.1, 0.1, -0.4, 0.05), leaf(0.02, 0.05, 0.38, -0.05, 0.05), leaf(-0.1, -0.05, -0.4, -0.22, 0.05), way(0.012, 0.012, -0.16, 0.12, -0.05, -0.05, 0.16, 0.18)),
    main: any(at(petals(5, 0.2, 0.17, 0.14), -0.18, 0.17, 0.52), at(petals(5, 0.2, 0.17, 0.14, 0.4), 0.2, 0.22, 0.42), at(petals(5, 0.2, 0.17, 0.14, 1), 0.02, -0.12, 0.46)),
    detail: any(disc(-0.18, 0.17, 0.05), disc(0.2, 0.22, 0.04), disc(0.02, -0.12, 0.045)),
  },
  sunflower: { main: any(petals(13, 0.27, 0.15, 0.05), petals(13, 0.24, 0.15, 0.05, PI / 2 + PI / 13)), detail: disc(0, 0, 0.17), dark: any(disc(0, 0, 0.13), ring(0, 0, 0.168, 0.01)) },
  hibiscus: {
    leaf: any(leaf(0.1, -0.2, 0.46, -0.4, 0.09), leaf(-0.2, 0.1, -0.47, 0.35, 0.08)),
    main: petals(5, 0.225, 0.2, 0.165),
    detail: any(way(0.02, 0.014, 0, 0, 0.09, 0.09, 0.22, 0.17), disc(0.23, 0.18, 0.026), disc(0.19, 0.2, 0.02), disc(0.24, 0.13, 0.02), disc(0.17, 0.12, 0.016)),
    dark: any(disc(0, 0, 0.05), round(5, line(0.04, 0, 0.24, 0, 0.016, 0.003), PI / 2)),
  },
  leaves: {
    main: any(
      way(0.013, 0.007, -0.12, -0.44, 0.02, -0.15, 0.03, 0.12, -0.06, 0.4),
      leaf(-0.04, -0.27, -0.34, -0.2, 0.065),
      leaf(0.0, -0.2, 0.3, -0.24, 0.065),
      leaf(0.03, -0.03, -0.25, 0.09, 0.06),
      leaf(0.03, 0.02, 0.33, 0.07, 0.06),
      leaf(0.02, 0.17, 0.25, 0.32, 0.05),
      leaf(-0.02, 0.22, -0.07, 0.46, 0.05),
    ),
    dark: any(line(-0.04, -0.27, -0.27, -0.217, 0.006), line(0, -0.2, 0.23, -0.23, 0.006), line(0.03, -0.03, -0.18, 0.06, 0.006), line(0.03, 0.02, 0.26, 0.058, 0.006)),
  },
  leavesTurned: {
    main: any(
      way(0.012, 0.007, 0.1, -0.44, -0.04, -0.1, 0.05, 0.36),
      leaf(0.02, -0.25, 0.32, -0.12, 0.075),
      leaf(-0.03, -0.12, -0.36, -0.02, 0.08),
      leaf(-0.02, 0.05, 0.27, 0.2, 0.07),
      leaf(0.01, 0.18, -0.24, 0.36, 0.065),
      leaf(0.03, 0.26, 0.1, 0.47, 0.05),
    ),
    dark: any(line(0.02, -0.25, 0.25, -0.15, 0.006), line(-0.03, -0.12, -0.28, -0.045, 0.006), line(-0.02, 0.05, 0.2, 0.164, 0.006)),
  },
  fern: {
    main: any(
      way(0.012, 0.006, 0.05, -0.45, -0.02, -0.1, 0.06, 0.42),
      ...[-0.36, -0.24, -0.12, 0, 0.12, 0.24, 0.34].flatMap((y, k) => {
        const l = 0.3 - Math.abs(k - 1.5) * 0.042
        const x = 0.02 + 0.03 * sin(k)
        return [leaf(x, y, x + l, y + 0.13, 0.026), leaf(x, y, x - l, y + 0.13, 0.026)]
      }),
    ),
  },
  monstera: {
    main: less(
      any(oval(0.1, -0.02, 0.24, 0.33, -0.2), oval(-0.1, -0.02, 0.24, 0.33, 0.2)),
      leaf(0, 0.18, 0, 0.45, 0.05),
      ...[-0.22, -0.06, 0.1].flatMap((y) => [leaf(0.09, y + 0.02, 0.5, y - 0.1, 0.034), leaf(-0.09, y + 0.02, -0.5, y - 0.1, 0.034)]),
    ),
    detail: any(line(0, 0.2, 0, -0.33, 0.011), ...[-0.12, 0.04].flatMap((y) => [line(0, y + 0.06, 0.24, y - 0.03, 0.007), line(0, y + 0.06, -0.24, y - 0.03, 0.007)])),
    leaf: line(0, 0.2, 0.03, 0.46, 0.014),
  },
  wheat: {
    leaf: any(way(0.012, 0.01, 0.05, -0.46, 0, -0.2, 0, 0.1), leaf(0.02, -0.38, 0.24, -0.12, 0.03)),
    main: any(...[-0.06, 0.05, 0.16, 0.27].flatMap((y) => [leaf(0, y - 0.04, 0.12, y + 0.1, 0.034), leaf(0, y - 0.04, -0.12, y + 0.1, 0.034)]), leaf(0, 0.28, 0, 0.46, 0.036)),
    dark: any(...[0.05, 0.16, 0.27].flatMap((y) => [line(0.13, y + 0.06, 0.2, y + 0.2, 0.004), line(-0.13, y + 0.06, -0.2, y + 0.2, 0.004)])),
  },
  paisley: {
    main: any(disc(0.02, -0.14, 0.25), way(0.22, 0.02, 0.03, -0.06, -0.02, 0.14, -0.13, 0.32, -0.3, 0.34)),
    detail: less(any(disc(0.02, -0.14, 0.2), way(0.17, 0.012, 0.03, -0.06, -0.02, 0.13, -0.12, 0.28)), any(disc(0.02, -0.14, 0.165), way(0.13, 0.004, 0.03, -0.06, -0.01, 0.12, -0.08, 0.22))),
    leaf: any(at(petals(6, 0.2, 0.17, 0.1), 0.02, -0.14, 0.34), disc(0, 0.07, 0.028), disc(-0.05, 0.15, 0.02)),
    dark: any(disc(0.02, -0.14, 0.03), ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => disc(0.02 + 0.225 * cos(k * 0.62 - 2.9), -0.14 + 0.225 * sin(k * 0.62 - 2.9), 0.012))),
  },
  star: { main: fat(star(5, 0.4, 0.175), 0.02) },
  spark: { main: star(4, 0.45, 0.1) },
  heart: { main: fat(heart(0, 0, 0.66), 0.015) },
  moon: { main: less(disc(-0.05, 0, 0.36), disc(0.12, 0.08, 0.3)), detail: at(star(5, 0.4, 0.17), 0.2, 0.12, 0.34) },
  snow: {
    main: round(6, any(line(0, 0, 0.42, 0, 0.022), line(0.2, 0, 0.3, 0.1, 0.018), line(0.2, 0, 0.3, -0.1, 0.018), line(0.31, 0, 0.38, 0.07, 0.016), line(0.31, 0, 0.38, -0.07, 0.016)), PI / 2),
  },
  snowSmall: { main: any(round(8, any(line(0, 0, 0.32, 0, 0.022), disc(0.35, 0, 0.04)), PI / 2), disc(0, 0, 0.07)) },
  lemon: {
    leaf: any(leaf(0.16, 0.2, 0.44, 0.3, 0.07), way(0.012, 0.016, 0.14, 0.16, 0.18, 0.26, 0.15, 0.36), leaf(0.15, 0.24, -0.06, 0.43, 0.06)),
    main: any(oval(-0.04, -0.07, 0.29, 0.21, 0.8), leaf(-0.33, -0.36, 0.23, 0.22, 0.12)),
    detail: way(0.02, 0.008, -0.17, 0.02, -0.12, 0.1, -0.03, 0.14),
    dark: any(disc(0.06, -0.12, 0.01), disc(-0.02, -0.2, 0.01), disc(-0.1, -0.12, 0.01), disc(0.03, 0, 0.01), way(0.004, 0.012, -0.24, -0.26, -0.13, -0.27, -0.02, -0.25, 0.1, -0.18)),
  },
  lemonCut: { main: less(disc(0, 0, 0.3), ring(0, 0, 0.245, 0.018), round(8, line(0.05, 0, 0.24, 0, 0.012, 0.012), 0)), detail: ring(0, 0, 0.245, 0.018) },
  cherries: {
    leaf: any(way(0.012, 0.014, -0.18, -0.1, -0.1, 0.16, 0.07, 0.36), way(0.012, 0.014, 0.2, -0.16, 0.2, 0.1, 0.07, 0.36), leaf(0.07, 0.36, 0.42, 0.33, 0.085)),
    main: any(disc(-0.19, -0.2, 0.17), disc(0.2, -0.26, 0.165)),
    detail: any(oval(-0.25, -0.14, 0.022, 0.045, -0.7), oval(0.14, -0.2, 0.022, 0.045, -0.7)),
  },
  strawberry: {
    main: any(twin(oval(0.1, 0.05, 0.18, 0.17, 0.3)), leaf(0, 0.2, 0, -0.44, 0.23), oval(0, -0.05, 0.22, 0.24)),
    leaf: any(leaf(0, 0.22, 0.27, 0.27, 0.07), leaf(0, 0.22, -0.27, 0.27, 0.07), leaf(0, 0.22, 0.13, 0.4, 0.06), leaf(0, 0.22, -0.13, 0.4, 0.06), line(0, 0.2, 0.03, 0.46, 0.022)),
    detail: any(
      ...[
        [-0.14, 0.0],
        [0, -0.02],
        [0.14, 0.0],
        [-0.07, -0.12],
        [0.07, -0.12],
        [0, -0.22],
        [-0.2, 0.1],
        [0.2, 0.1],
      ].map(([a, b]) => oval(a, b, 0.012, 0.022)),
    ),
  },
  carrot: {
    leaf: any(leaf(0.1, 0.12, 0.12, 0.46, 0.05), leaf(0.1, 0.12, 0.34, 0.38, 0.05), leaf(0.1, 0.12, 0.43, 0.2, 0.04)),
    main: any(way(0.115, 0.012, 0.08, 0.1, -0.05, -0.1, -0.26, -0.4), disc(0.08, 0.1, 0.11)),
    dark: any(line(0.0, 0.1, 0.06, 0.05, 0.008), line(0.02, -0.08, -0.05, -0.03, 0.008), line(-0.14, -0.16, -0.09, -0.21, 0.008)),
  },
  mushroom: {
    main: both(disc(0, 0.02, 0.33), (_x, y) => y + 0.02),
    detail: any(
      both(oval(0, -0.1, 0.1, 0.32), (_x, y) => 0.03 - y),
      disc(-0.15, 0.13, 0.05),
      disc(0.06, 0.22, 0.05),
      disc(0.19, 0.09, 0.042),
      disc(0.01, 0.07, 0.034),
    ),
    leaf: any(leaf(0.1, -0.4, 0.3, -0.2, 0.035), leaf(-0.1, -0.4, -0.27, -0.24, 0.03)),
  },
  bird: {
    leaf: any(way(0.014, 0.01, -0.44, -0.3, -0.1, -0.26, 0.42, -0.34), leaf(0.16, -0.29, 0.34, -0.16, 0.04), leaf(-0.3, -0.28, -0.44, -0.14, 0.035)),
    main: any(oval(0.02, -0.03, 0.24, 0.18, -0.35), disc(-0.18, 0.15, 0.125), leaf(0.14, 0, 0.46, 0.1, 0.05), leaf(0.14, -0.06, 0.47, -0.02, 0.05)),
    detail: any(leaf(-0.08, 0.06, 0.28, -0.03, 0.085), poly(-0.28, 0.18, -0.28, 0.11, -0.4, 0.13)),
    dark: any(disc(-0.21, 0.175, 0.022), line(0, -0.2, -0.02, -0.27, 0.008), line(0.07, -0.19, 0.06, -0.27, 0.008)),
  },
  fish: {
    main: any(leaf(-0.42, 0, 0.3, 0, 0.19), poly(0.18, 0, 0.44, 0.19, 0.38, 0, 0.44, -0.19), leaf(-0.14, 0.12, 0.12, 0.26, 0.05)),
    detail: any(
      both(leaf(-0.42, 0, 0.3, 0, 0.17), way(0.022, 0.022, -0.18, 0.2, -0.13, 0, -0.18, -0.2)),
      way(0.014, 0.014, -0.02, 0.09, 0.03, 0, -0.02, -0.09),
      way(0.014, 0.014, 0.08, 0.07, 0.12, 0, 0.08, -0.07),
    ),
    dark: disc(-0.29, 0.035, 0.024),
  },
  cat: {
    main: any(
      oval(0.02, -0.19, 0.19, 0.24),
      disc(-0.03, 0.15, 0.16),
      poly(-0.18, 0.18, -0.17, 0.41, -0.04, 0.28),
      poly(0.12, 0.18, 0.11, 0.41, -0.02, 0.28),
      way(0.045, 0.03, 0.14, -0.36, 0.34, -0.33, 0.38, -0.12, 0.3, 0.02),
      oval(-0.08, -0.4, 0.09, 0.045),
      oval(0.09, -0.4, 0.09, 0.045),
    ),
    detail: any(
      oval(-0.09, 0.165, 0.022, 0.03),
      oval(0.03, 0.165, 0.022, 0.03),
      poly(-0.05, 0.115, -0.01, 0.115, -0.03, 0.09),
      line(-0.08, 0.09, -0.24, 0.11, 0.005),
      line(0.02, 0.09, 0.18, 0.11, 0.005),
      line(-0.08, 0.075, -0.23, 0.06, 0.005),
      line(0.02, 0.075, 0.17, 0.06, 0.005),
    ),
  },
  hen: {
    leaf: any(line(-0.02, -0.25, -0.03, -0.43, 0.014), line(0.08, -0.25, 0.09, -0.43, 0.014), line(-0.09, -0.43, 0.01, -0.43, 0.012), line(0.03, -0.43, 0.13, -0.43, 0.012)),
    main: any(oval(0.02, -0.09, 0.25, 0.19, 0.2), way(0.14, 0.085, -0.1, -0.02, -0.2, 0.12, -0.21, 0.24), leaf(0.1, -0.05, 0.36, 0.3, 0.1), leaf(0.12, -0.08, 0.45, 0.17, 0.08)),
    detail: any(disc(-0.26, 0.35, 0.04), disc(-0.2, 0.37, 0.045), disc(-0.14, 0.34, 0.036), poly(-0.28, 0.27, -0.28, 0.2, -0.4, 0.22), oval(-0.27, 0.15, 0.027, 0.05)),
    dark: any(disc(-0.225, 0.26, 0.017), way(0.006, 0.014, -0.08, -0.04, 0.04, -0.17, 0.2, -0.08), way(0.004, 0.01, 0, 0, 0.08, -0.06, 0.18, -0.01)),
  },
  butterfly: {
    main: any(twin(oval(0.2, 0.15, 0.21, 0.15, 0.75)), twin(oval(0.15, -0.15, 0.15, 0.13, -0.9))),
    detail: any(twin(oval(0.24, 0.19, 0.1, 0.06, 0.75)), twin(disc(0.17, -0.17, 0.055))),
    dark: any(line(0, 0.13, 0, -0.18, 0.024, 0.014), twin(way(0.006, 0.006, 0.0, 0.12, 0.05, 0.26, 0.11, 0.33)), twin(disc(0.115, 0.335, 0.014))),
  },
  bee: {
    detail: any(oval(-0.07, 0.19, 0.1, 0.19, 0.45), oval(0.13, 0.17, 0.09, 0.17, -0.35)),
    main: oval(0.02, -0.06, 0.29, 0.17),
    dark: any(
      both(oval(0.02, -0.06, 0.29, 0.17), any(line(-0.02, 0.2, -0.02, -0.3, 0.036), line(0.12, 0.2, 0.12, -0.3, 0.036))),
      both(oval(0.02, -0.06, 0.29, 0.17), (x) => -x - 0.15),
      way(0.007, 0.007, -0.22, 0.04, -0.29, 0.13, -0.36, 0.14),
    ),
    leaf: any(...[0, 1, 2, 3].map((k) => line(0.36 + k * 0.03, -0.12 - k * 0.075, 0.37 + k * 0.025, -0.15 - k * 0.075, 0.008))),
  },
  boat: {
    main: poly(-0.36, -0.14, 0.36, -0.14, 0.22, -0.33, -0.25, -0.33),
    detail: any(poly(0.02, -0.08, 0.02, 0.42, 0.32, -0.08), poly(-0.05, -0.08, -0.05, 0.3, -0.27, -0.08)),
    dark: line(-0.015, -0.12, -0.015, 0.44, 0.012),
    leaf: any(way(0.014, 0.014, -0.42, -0.4, -0.31, -0.37, -0.2, -0.41, -0.08, -0.37, 0.04, -0.41, 0.16, -0.37, 0.28, -0.41, 0.42, -0.38)),
  },
  sheep: {
    main: any(oval(0.04, 0.0, 0.24, 0.17), ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => disc(0.04 + 0.24 * cos(k * 0.698), 0.17 * sin(k * 0.698), 0.085))),
    dark: any(
      oval(-0.29, 0.07, 0.075, 0.105, -0.3),
      oval(-0.2, 0.13, 0.055, 0.025, -0.4),
      line(-0.08, -0.2, -0.08, -0.38, 0.02),
      line(0.17, -0.2, 0.17, -0.38, 0.02),
      line(0.03, -0.2, 0.03, -0.36, 0.018),
    ),
    leaf: any(leaf(-0.36, -0.42, -0.42, -0.26, 0.02), leaf(-0.33, -0.42, -0.3, -0.24, 0.02), leaf(0.34, -0.42, 0.38, -0.26, 0.02)),
  },
  ginger: {
    main: any(disc(0, 0.24, 0.155), way(0.075, 0.07, -0.29, 0.06, 0, 0.03, 0.29, 0.06), way(0.11, 0.1, 0, 0.1, 0, -0.1), twin(line(0.05, -0.12, 0.17, -0.34, 0.09, 0.078))),
    detail: any(
      twin(disc(0.055, 0.27, 0.02)),
      way(0.01, 0.01, -0.06, 0.2, 0, 0.17, 0.06, 0.2),
      disc(0, 0.05, 0.022),
      disc(0, -0.04, 0.022),
      twin(line(0.33, 0.0, 0.29, 0.12, 0.01)),
      twin(way(0.01, 0.01, 0.11, -0.36, 0.17, -0.31, 0.24, -0.3)),
    ),
  },
  rosette1: rosette(0.05, 0.33, 0.4),
  rosette2: rosette(0.08, 0.31, 2.1),
  rosette3: rosette(0.02, 0.35, 4),
  spot: { main: fat(poly(-0.2, -0.05, -0.02, 0.16, 0.18, 0.06, 0.12, -0.16), 0.05) },
  shard1: { main: shard(-0.3, -0.12, -0.05, 0.28, 0.27, 0.1, 0.1, -0.25), detail: at(shard(-0.1, -0.05, 0.02, 0.1, 0.09, -0.06), 0.34, 0.33) },
  shard2: { detail: shard(-0.33, 0.05, 0.05, 0.3, 0.3, -0.05, -0.1, -0.2), leaf: at(shard(-0.08, -0.05, 0.04, 0.1, 0.09, -0.06), 0.3, -0.35) },
  shard3: { leaf: shard(-0.2, -0.28, -0.26, 0.15, 0.1, 0.3, 0.24, -0.1), main: at(shard(-0.08, -0.07, -0.02, 0.1, 0.09, -0.02), -0.37, 0.36) },
  shard4: { main: at(shard(-0.2, -0.12, 0.05, 0.2, 0.2, -0.05), -0.2, -0.15), leaf: at(shard(-0.2, -0.05, 0.02, 0.17, 0.16, -0.1), 0.22, 0.2, 0.9), detail: disc(-0.27, 0.3, 0.05) },
  triangle: { main: fat(poly(-0.3, -0.25, 0.3, -0.25, 0, 0.27), 0.03) },
  plus: { main: any(line(-0.22, 0, 0.22, 0, 0.07), line(0, -0.22, 0, 0.22, 0.07)) },
  dash: { main: line(-0.24, 0, 0.24, 0, 0.06) },
  // ── what goes on without an end, both ways ──
  argyle: {
    main: (x, y) => (0.5 - abs(x) - abs(y)) * 0.7,
    detail: (x, y) => {
      // (thin lines of stitches through the diamonds' middles)
      const [p, q] = [abs(x + y), abs(x - y)]
      const dash = (t: number) => (abs(((((t * 14) % 1) + 1) % 1) - 0.5) - 0.17) / 20
      return max(min(0.011 - min(p, 1 - p) * 0.7, dash(x - y)), min(0.011 - min(q, 1 - q) * 0.7, dash(x + y)))
    },
  },
  check: { main: (x, y) => (x * y > 0 ? 1 : -1) * min(abs(x), abs(y), 0.5 - abs(x), 0.5 - abs(y)) },
  diamond: { main: (x, y) => (0.5 - abs(x) - abs(y)) * 0.7 },
  fan: {
    main: (x, y) => {
      // (rows of fans, each over the row above: the lowest that reaches a place is seen)
      const v = y + 0.5
      for (let r = -2; r < 4; r++) {
        const cy = r * 0.25
        const cx = r & 1 ? 0.5 : 0
        const dx = x - cx - Math.round(x - cx)
        const d = hypot(dx, v - cy)
        if (d < 0.5) return 0.016 - min(abs(d - 0.485), abs(d - 0.345), abs(d - 0.21), abs(d - 0.09))
      }
      return -0.1
    },
  },
  damask: {
    main: half(
      any(
        twin(
          any(
            leaf(0.02, -0.16, 0.2, 0.05, 0.05),
            way(0.02, 0.012, 0.02, -0.18, 0.13, -0.24, 0.23, -0.16, 0.2, -0.08, 0.14, -0.11),
            way(0.018, 0.01, 0.03, 0.12, 0.1, 0.2, 0.17, 0.14, 0.12, 0.1),
            disc(0.07, -0.3, 0.018),
          ),
        ),
        leaf(0, -0.1, 0, 0.27, 0.055),
        leaf(0, -0.32, 0, -0.17, 0.045),
      ),
    ),
  },
  trellis: {
    main: any(
      (x, y) => 0.02 - abs(abs(x) + abs(y) - 0.5) * 0.707,
      at(petals(4, 0.2, 0.17, 0.12, 0), 0, 0, 0.42),
      at(petals(4, 0.2, 0.17, 0.12, 0), 0.5, 0.5, 0.3),
      at(petals(4, 0.2, 0.17, 0.12, 0), -0.5, 0.5, 0.3),
      at(petals(4, 0.2, 0.17, 0.12, 0), 0.5, -0.5, 0.3),
      at(petals(4, 0.2, 0.17, 0.12, 0), -0.5, -0.5, 0.3),
    ),
    detail: disc(0, 0, 0.03),
  },
  lace: {
    main: any(
      (x, y) => 0.012 - min(abs((((x + y) * 8 + 100) % 1) - 0.5), abs((((x - y) * 8 + 100) % 1) - 0.5)) / 11.3,
      less(petals(6, 0.2, 0.15, 0.085), round(6, oval(0.21, 0, 0.09, 0.035), PI / 2)),
      ring(0, 0, 0.06, 0.02),
      ...(
        [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ] as const
      ).map(([a, b]) => less(at(disc(0, 0, 0.13), a / 2, b / 2), at(ring(0, 0, 0.075, 0.018), a / 2, b / 2))),
    ),
  },
  eyelet: {
    dark: any(
      round(6, oval(0.17, 0, 0.07, 0.036), PI / 2),
      disc(0, 0, 0.045),
      ...(
        [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ] as const
      ).map(([a, b]) => disc(a / 2, b / 2, 0.05)),
    ),
    main: any(
      less(round(6, oval(0.17, 0, 0.092, 0.058), PI / 2), round(6, oval(0.17, 0, 0.07, 0.036), PI / 2)),
      ring(0, 0, 0.055, 0.012),
      ...(
        [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ] as const
      ).map(([a, b]) => ring(a / 2, b / 2, 0.062, 0.012)),
    ),
  },
  key: {
    main: again(
      any(
        line(-0.5, -0.4, 0.5, -0.4, 0.035),
        line(-0.5, 0.4, 0.5, 0.4, 0.035),
        line(-0.5, -0.22, -0.3, -0.22, 0.035),
        line(-0.3, -0.22, -0.3, 0.22, 0.035),
        line(-0.3, 0.22, 0.32, 0.22, 0.035),
        line(0.32, 0.22, 0.32, -0.22, 0.035),
        line(0.32, -0.22, 0.02, -0.22, 0.035),
        line(0.02, -0.22, 0.02, 0.02, 0.035),
        line(0.32, -0.22, 0.5, -0.22, 0.035),
      ),
      false,
    ),
  },
  zebra: {
    main: (x, y) => {
      const t = PI * 2
      const w = 0.07 * sin(t * (x + 0.1)) + 0.045 * sin(t * (2 * x + y)) + 0.03 * sin(t * (x - 2 * y))
      const thick = 0.22 + 0.2 * sin(t * x + 1) * cos(t * y)
      return (cos(t * (y * 4 + w * 4)) - (0.35 - thick)) / 30
    },
  },
  // ── along an edge, without an end sideways (0 at the edge's thread, 1 inside) ──
  vine: {
    leaf: again(
      any(
        way(0.02, 0.02, -0.75, 0.0, -0.5, -0.12, -0.25, 0, 0, 0.12, 0.25, 0, 0.5, -0.12, 0.75, 0),
        leaf(-0.3, -0.02, -0.4, 0.26, 0.055),
        leaf(-0.18, 0.04, -0.12, -0.24, 0.055),
        leaf(0.2, 0.03, 0.12, -0.24, 0.05),
        leaf(0.36, -0.06, 0.4, 0.24, 0.055),
      ),
      false,
    ),
    main: again(any(at(petals(5, 0.2, 0.17, 0.14), 0, 0.12, 0.62), at(petals(5, 0.2, 0.17, 0.14, -PI / 2), 0.5, -0.14, 0.5)), false),
    detail: again(any(disc(0, 0.12, 0.07), disc(0.5, -0.14, 0.055)), false),
  },
  garland: {
    leaf: again(
      any(line(-0.5, -0.02, 0.5, -0.02, 0.018), ...[-0.42, -0.25, -0.08, 0.09, 0.26, 0.43].flatMap((x) => [leaf(x, -0.02, x + 0.12, 0.26, 0.045), leaf(x, -0.02, x + 0.12, -0.3, 0.045)])),
      false,
    ),
  },
  tulips: {
    leaf: again(any(line(-0.5, -0.4, 0.5, -0.4, 0.02), line(0, -0.4, 0, 0, 0.022), leaf(0, -0.38, 0.24, -0.02, 0.05), leaf(0, -0.38, -0.24, -0.02, 0.05), line(0.5, -0.4, 0.5, -0.12, 0.02)), false),
    main: again(any(leaf(0, -0.04, 0.15, 0.4, 0.075), leaf(0, -0.04, -0.15, 0.4, 0.075), leaf(0, -0.04, 0, 0.34, 0.08)), false),
    detail: again(any(heart(0.5, 0.05, 0.3), disc(0.5, 0.33, 0.035), disc(0.5, -0.2, 0.0)), false),
  },
  scallop: {
    // (a lace edge: bows with holes, and a net over them)
    main: again(
      any(
        less(disc(0, -0.02, 0.49), disc(0, 0.02, 0.4), (_x, y) => y),
        (_x, y) => 0.03 - abs(y - 0.02),
        both(any(...[-2, -1, 0, 1, 2].map((k) => line(0, 0.02, 0.42 * sin(k * 0.55), -0.42 * cos(k * 0.55), 0.016))), (_x, y) => 0.02 - y),
        ...[-2, -1, 0, 1, 2].map((k) => disc(0.44 * sin(k * 0.6), -0.02 - 0.44 * cos(k * 0.6), 0.05)),
        ...[-0.375, -0.125, 0.125, 0.375].flatMap((x) => [ring(x, 0.15, 0.075, 0.022)]),
        (_x, y) => 0.022 - abs(y - 0.27),
        ...[-0.375, -0.125, 0.125, 0.375].map((x) => leaf(x, 0.28, x, 0.45, 0.045)),
      ),
      false,
    ),
  },
  wavy: {
    main: (x, y) => 0.055 - abs(y - 0.12 * sin(x * PI * 4)) * 0.62,
    detail: again(any(disc(-0.375, -0.2, 0.05), disc(0.125, -0.2, 0.05), disc(-0.125, 0.2, 0.05), disc(0.375, 0.2, 0.05)), false),
  },
  hearts: {
    leaf: again(
      any(
        way(0.016, 0.016, -0.5, -0.05, -0.36, 0.1, -0.25, -0.05, -0.14, -0.2, 0, -0.18),
        way(0.016, 0.016, 0.5, -0.05, 0.36, 0.1, 0.25, -0.05, 0.14, -0.2, 0, -0.18),
        leaf(-0.25, -0.05, -0.2, 0.2, 0.04),
        leaf(0.25, -0.05, 0.2, 0.2, 0.04),
      ),
      false,
    ),
    main: heart(0, 0.06, 0.42),
    detail: again(any(at(petals(6, 0.2, 0.17, 0.09), 0.5, -0.06, 0.5), at(heart(0, 0.06, 0.4), 0, 0.03, 0.4)), false),
  },
} satisfies Record<string, Motif>
export type MotifName = keyof typeof MOTIFS

/** The side of a drawing in the picture, and how far from an edge its distances go. */
export const SIDE = 64
export const REACH = 0.125
/** One drawing's four layers as bytes (red main, green detail, blue leaf, alpha dark), its first row the lowest. */
export function drawn(m: Motif, out: Uint8Array, from = 0, side = SIDE) {
  const l = [m.main, m.detail, m.leaf, m.dark]
  // (first every eighth place: where an edge is too far to tell, all round it is the same)
  const B = 8
  const far = REACH + (B / side) * 0.75
  for (let a = 0; a < 4; a++) {
    const f = l[a]
    if (!f) continue
    for (let bj = 0; bj < side; bj += B)
      for (let bi = 0; bi < side; bi += B) {
        const c = f((bi + B / 2) / side - 0.5, (bj + B / 2) / side - 0.5)
        if (c < -far) continue
        for (let j = bj; j < bj + B; j++)
          for (let i = bi; i < bi + B; i++)
            out[from + (j * side + i) * 4 + a] = c > far ? 255 : max(0, min(255, Math.round((0.5 + (f((i + 0.5) / side - 0.5, (j + 0.5) / side - 0.5) / REACH) * 0.5) * 255)))
      }
  }
}
/** How much of its square each layer covers, seen from far: [main, detail, leaf] as they are left showing. */
export function covers(b: Uint8Array, from = 0): [number, number, number] {
  const s: [number, number, number] = [0, 0, 0]
  // (between the places too, as the material reads it: a line thinner than one of them still counts)
  const on = (x: number, y: number, a: number) => b[from + ((y % SIDE) * SIDE + (x % SIDE)) * 4 + a]
  const seen = (x: number, y: number, h: number, v: number, a: number) => {
    const t = (on(x, y, a) * (1 - h) + on(x + 1, y, a) * h) * (1 - v) + (on(x, y + 1, a) * (1 - h) + on(x + 1, y + 1, a) * h) * v
    return Math.max(0, Math.min(1, (t / 255 - 0.5) * 32 + 0.5))
  }
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++)
      for (let q = 0; q < 4; q++) {
        const [h, v] = [(q & 1) * 0.5, (q >> 1) * 0.5]
        const g = seen(x, y, h, v, 1)
        const r = seen(x, y, h, v, 0) * (1 - g)
        s[0] += r / 4
        s[1] += g / 4
        s[2] += (seen(x, y, h, v, 2) * (1 - g - r)) / 4
      }
  return s.map((v) => v / (SIDE * SIDE)) as [number, number, number]
}
