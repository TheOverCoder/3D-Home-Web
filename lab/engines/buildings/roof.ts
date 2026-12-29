import { noise3, Shape, type V3 } from '../../../src/lib/sculpt'
import { dice, type Dice } from '../base/dice'
import { later } from '../base/wear'
import { whole as count, clip, dark, face, mix, plate, stick, tidy, type Frame, type P2 } from './mesh'

// Roofs. A roof is worked out over the plan of its walls in a frame of its own (a along the ridge, b across it, the front
// at +b), as flat faces with their eaves first; a slab under it all, and on the slab its cover, laid course by course.
// Volumes that meet simply run into each other: each is a closed solid, so their roofs meet in a true valley.

export type RoofKind = 'gable' | 'hip' | 'half' | 'gambrel' | 'mansard' | 'shed' | 'flat' | 'parapet' | 'cone' | 'dome'
export type Cover = 'tile' | 'slate' | 'shake' | 'thatch' | 'metal' | 'boards' | 'turf' | 'glass'
export type RoofSpec = {
  kind: RoofKind
  /** which way its front (+b) looks: quarter turns from +z towards +x */
  turn: number
  /** half the walls' plan along the ridge and across it */
  A: number
  B: number
  x: number
  z: number
  eave: number
  /** the slope: metres up for each metre in */
  slope: number
  /** how far it stands out over the eaves, and past each gable (−a, +a) */
  over: number
  ends: [number, number]
  /** the eaves turn up a little */
  flare?: boolean
  /** how thick the slab is, up and down */
  thick: number
  /** sides of a round plan (cone, dome, parapet), its radius A */
  sides?: number
}
export type Edge = [V3, V3]
export type Roof = {
  spec: RoofSpec
  /** the slab's faces, out over the walls: the first edge of each is its eaves */
  faces: V3[][]
  /** what closes the walls: by wall (0 the front, on round), the corners that follow its top edge, right to left */
  close: { wall: number; rest: V3[] }[]
  /** what closes them higher up */
  lids: V3[][]
  ridges: Edge[]
  hips: Edge[]
  /** the gables' edges, from the eaves up, and which end */
  rakes: (Edge & { end?: number })[]
  eaves: Edge[]
  top: number
  /** how high its underside is over a point (nothing over it: −∞) */
  high: (x: number, z: number, over?: boolean) => number
}

/** The corners of a line, none of them twice running. */
const once = (l: V3[]) => l.filter((p, k) => !k || Math.hypot(p[0] - l[k - 1][0], p[1] - l[k - 1][1], p[2] - l[k - 1][2]) > 1e-4)

export function roofOf(q: RoofSpec): Roof {
  const { A, B, eave, slope, over } = q
  const th = (q.turn * Math.PI) / 2
  const [cs, sn] = [Math.round(Math.cos(th)), Math.round(Math.sin(th))]
  const W = (a: number, b: number, y: number): V3 => [q.x + a * cs + b * sn, y, q.z - a * sn + b * cs]
  const local = (x: number, z: number): P2 => [(x - q.x) * cs - (z - q.z) * sn, (x - q.x) * sn + (z - q.z) * cs]
  const out: Roof = { spec: q, faces: [], close: [], lids: [], ridges: [], hips: [], rakes: [], eaves: [], top: eave, high: () => -Infinity }
  const add = (list: V3[][], pts: V3[]) => {
    const p = tidy(pts)
    if (p.length > 2) list.push(p)
  }
  // how high it is, b metres out from the ridge, and the lines where the slope changes
  const low = q.flare ? slope * 0.35 : slope
  let steps: P2[]
  if (q.kind === 'gambrel') {
    const [k, up] = [B * 0.58, 1.7]
    const mid = eave + (B - k) * up
    steps = [[0, mid + k * Math.min(0.62, slope * 0.7)], [k, mid], [B, eave]] // prettier-ignore
  } else if (q.kind === 'mansard') {
    const deep = Math.min(0.75, B * 0.35)
    const mid = eave + deep * 2.6
    steps = [[0, mid + (B - deep) * 0.32], [B - deep, mid], [B, eave]] // prettier-ignore
  } else steps = [[0, eave + B * slope], [B, eave]] // prettier-ignore
  const last = q.kind === 'gambrel' ? 0.75 : q.kind === 'mansard' ? 0.5 : low
  const all: P2[] = over > 0.01 ? [...steps, [B + over, eave - over * last]] : steps
  const prof = (b: number) => {
    for (let k = 0; k + 1 < all.length; k++) if (b <= all[k + 1][0] + 1e-9) return all[k][1] + ((all[k + 1][1] - all[k][1]) * (b - all[k][0])) / (all[k + 1][0] - all[k][0])
    return -Infinity
  }

  if (q.sides) {
    const n = q.sides
    const corner = (k: number, r: number, y: number): V3 => {
      const a = ((k - 0.5) / n) * Math.PI * 2
      return [q.x + Math.sin(a) * r, y, q.z + Math.cos(a) * r]
    }
    const inner = Math.cos(Math.PI / n)
    if (q.kind === 'cone') {
      const cone: P2[] = q.flare ? [[0, eave + A * slope], [A * 0.62, eave + A * slope * 0.3], [A, eave], [A + over, eave - over * low]] : [[0, eave + A * slope], [A, eave], [A + over, eave - over * slope]] // prettier-ignore
      for (let k = 0; k < n; k++) {
        for (let j = cone.length - 1; j > 0; j--) add(out.faces, [corner(k, cone[j][0], cone[j][1]), corner(k + 1, cone[j][0], cone[j][1]), corner(k + 1, cone[j - 1][0], cone[j - 1][1]), corner(k, cone[j - 1][0], cone[j - 1][1])]) // prettier-ignore
        // (the walls go up into the slab, so it is a solid cone)
        const hub: V3 = [q.x, eave + A * slope + q.thick * 0.9, q.z]
        if (q.flare) {
          const ring = [corner(k + 1, A * 0.62, eave + A * slope * 0.3), corner(k, A * 0.62, eave + A * slope * 0.3)]
          out.close.push({ wall: k, rest: ring })
          out.lids.push([ring[1], ring[0], hub])
        } else out.close.push({ wall: k, rest: [hub] })
      }
      out.top = eave + A * slope
      out.high = (x, z, o) => {
        const r = Math.hypot(x - q.x, z - q.z)
        if (r > (o ? A + over : A * inner)) return -Infinity
        for (let j = 0; j + 1 < cone.length; j++) if (r <= cone[j + 1][0]) return cone[j][1] + ((cone[j + 1][1] - cone[j][1]) * (r - cone[j][0])) / (cone[j + 1][0] - cone[j][0])
        return -Infinity
      }
    } else {
      for (let k = 0; k < n; k++) out.close.push({ wall: k, rest: [[q.x, eave, q.z]] })
      out.high = (x, z) => (Math.hypot(x - q.x, z - q.z) <= A * inner ? eave : -Infinity)
    }
    return out
  }
  const wall = (k: number) => (k + q.turn) % 4
  const [e0, e1] = q.ends
  const inside = (a: number, b: number, o?: boolean) => (o ? a <= A + e1 && a >= -A - e0 && Math.abs(b) <= B + over : Math.abs(a) <= A && Math.abs(b) <= B)

  if (q.kind === 'flat' || q.kind === 'parapet' || q.kind === 'dome') {
    if (q.kind === 'flat') add(out.faces, [W(-A - e0, B + over, eave), W(A + e1, B + over, eave), W(A + e1, -B - over, eave), W(-A - e0, -B - over, eave)])
    for (let k = 0; k < 4; k++) out.close.push({ wall: k, rest: [[q.x, eave, q.z]] })
    out.high = (x, z, o) => (inside(...local(x, z), o) ? eave : -Infinity)
    return out
  }
  if (q.kind === 'shed') {
    // one slope, its low side at the front
    const y = (b: number) => eave + (B - b) * slope
    add(out.faces, [W(-A - e0, B + over, y(B + over)), W(A + e1, B + over, y(B + over)), W(A + e1, -B - over * 0.5, y(-B - over * 0.5)), W(-A - e0, -B - over * 0.5, y(-B - over * 0.5))])
    const top = y(-B)
    out.close.push(
      { wall: wall(0), rest: [W(A, -B, top), W(-A, -B, top)] },
      { wall: wall(1), rest: [W(A, -B, top)] },
      { wall: wall(2), rest: [W(-A, -B, top), W(A, -B, top)] },
      { wall: wall(3), rest: [W(-A, -B, top)] },
    )
    out.eaves.push([W(-A - e0, B + over, y(B + over)), W(A + e1, B + over, y(B + over))])
    for (const s of [-1, 1]) out.rakes.push(Object.assign([W(s < 0 ? -A - e0 : A + e1, B + over, y(B + over)), W(s < 0 ? -A - e0 : A + e1, -B - over * 0.5, y(-B - over * 0.5))] as Edge, { end: s }))
    out.top = top
    out.high = (x, z, o) => {
      const [a, b] = local(x, z)
      return inside(a, b, o) ? y(b) : -Infinity
    }
    return out
  }

  // two slopes, with gables or with hips, whole (the ridge ends as far in as the slope is deep) or only at the top
  const hipped = q.kind === 'hip' || q.kind === 'mansard'
  const cut = q.kind === 'half' ? B * 0.45 : 0 // (half-hipped: where the end's own slope meets the wall's edge)
  const r = hipped ? Math.max(0, A - B) : A - cut
  const reach = (b: number, side: number, wide: number) => (hipped ? r + b : cut ? Math.min(wide, r + b) : wide) * side
  const tiers = (list: P2[], ends: [number, number], to: V3[][]) => {
    for (const s of [1, -1]) {
      const L = (b: number) => reach(b, -1, s > 0 ? ends[0] : ends[1])
      const R = (b: number) => reach(b, 1, s > 0 ? ends[1] : ends[0])
      const Y = (a: number, b: number, y: number) => W(a * s, b * s, y)
      for (let k = list.length - 1; k > 0; k--) {
        const [[b0, y0], [b1, y1]] = [list[k - 1], list[k]]
        const ring: V3[] = [Y(L(b1), b1, y1), Y(R(b1), b1, y1)]
        const bend = (wide: number) => (cut ? wide - r : -1)
        const y = (b: number) => y0 + ((y1 - y0) * (b - b0)) / (b1 - b0)
        const [cr, cl] = [bend(s > 0 ? ends[1] : ends[0]), bend(s > 0 ? ends[0] : ends[1])]
        if (cr > b0 && cr < b1) ring.push(Y(R(b1), cr, y(cr)))
        ring.push(Y(R(b0), b0, y0), Y(L(b0), b0, y0))
        if (cl > b0 && cl < b1) ring.push(Y(L(b1), cl, y(cl)))
        add(to, ring)
        // the end's own slope
        if (hipped) add(to, [Y(r + b1, b1, y1), Y(r + b1, -b1, y1), Y(r + b0, -b0, y0), Y(r + b0, b0, y0)])
        else if (cut && b0 === 0) add(to, [Y(R(b1), cr, y(cr)), Y(R(b1), -cr, y(cr)), Y(r, 0, y0)])
      }
    }
  }
  const [w0, w1] = [A + e0, A + e1]
  tiers(all, [w0, w1], out.faces)
  const top = steps[0][1]
  // the walls' own top: the first slopes stand on the walls' edges, the rest over them
  const n = steps.length
  const [b0, y0] = steps[n - 2]
  for (const s of [1, -1]) {
    const Y = (a: number, b: number, y: number) => W(a * s, b * s, y)
    const x0 = hipped ? r + b0 : cut ? r : A
    const c = cut ? [Y(A, cut, eave + (B - cut) * slope)] : []
    const c2 = cut ? [Y(-A, cut, eave + (B - cut) * slope)] : []
    out.close.push({ wall: wall(s > 0 ? 0 : 2), rest: once([...c, Y(x0, b0, y0), Y(-x0, b0, y0), ...c2]) })
    if (hipped) out.close.push({ wall: wall(s > 0 ? 1 : 3), rest: once([Y(r + b0, -b0, y0), Y(r + b0, b0, y0)]) })
    else if (cut) {
      const yc = eave + (B - cut) * slope
      out.close.push({ wall: wall(s > 0 ? 1 : 3), rest: [Y(A, -cut, yc), Y(A, cut, yc)] })
      add(out.lids, [Y(A, cut, yc), Y(A, -cut, yc), Y(r, 0, top)])
    } else {
      const side = steps.slice(1, n - 1)
      out.close.push({ wall: wall(s > 0 ? 1 : 3), rest: [...[...side].reverse().map(([b, y]) => Y(A, -b, y)), Y(A, 0, top), ...side.map(([b, y]) => Y(A, b, y))] })
    }
  }
  if (n > 2) tiers(steps.slice(0, n - 1), [A, A], out.lids)
  // the lines on it
  const rr = hipped ? r : cut ? r : 0
  if (hipped || cut) {
    if (rr > 0.01) out.ridges.push([W(-rr, 0, top), W(rr, 0, top)])
  } else out.ridges.push([W(-w0, 0, top), W(w1, 0, top)])
  const lastB = all[all.length - 1]
  for (const s of [1, -1]) {
    const Y = (a: number, b: number, y: number) => W(a * s, b * s, y)
    const wide = s > 0 ? w1 : w0
    if (hipped) {
      for (const m of [1, -1]) for (let k = all.length - 1; k > 0; k--) out.hips.push([Y(r + all[k][0], m * all[k][0], all[k][1]), Y(r + all[k - 1][0], m * all[k - 1][0], all[k - 1][1])])
      const e = r + lastB[0]
      out.eaves.push([Y(-e, lastB[0], lastB[1]), Y(e, lastB[0], lastB[1])], [Y(e, lastB[0], lastB[1]), Y(e, -lastB[0], lastB[1])])
      continue
    }
    if (cut) for (const m of [1, -1]) out.hips.push([Y(wide, m * (wide - r), top - (wide - r) * slope), Y(r, 0, top)])
    out.eaves.push([Y(-(s > 0 ? w0 : w1), lastB[0], lastB[1]), Y(wide, lastB[0], lastB[1])])
    for (const m of [1, -1])
      for (let k = all.length - 1; k > 0; k--) {
        const from = cut ? Math.max(all[k - 1][0], wide - r) : all[k - 1][0]
        if (from < all[k][0]) out.rakes.push(Object.assign([Y(wide, m * all[k][0], all[k][1]), Y(wide, m * from, prof(from))] as Edge, { end: s }))
      }
  }
  out.top = top
  out.high = (x, z, o) => {
    const [a, b] = local(x, z)
    if (!inside(a, b, o)) return -Infinity
    const y = prof(Math.abs(b))
    return hipped || cut ? Math.min(y, prof(Math.max(0, Math.abs(a) - r))) : y
  }
  return out
}

const lift = (p: V3, y: number): V3 => [p[0], p[1] + y, p[2]]
/** The slab under a cover: every face made thick straight up, so they meet without a seam at the ridge and the hips. */
export function slab(s: Shape, faces: V3[][], t: number, under: V3, edge: V3, top: V3, surf = 0) {
  const seen = new Set<string>()
  const key = (a: V3, b: V3) => [...a, ...b].map((v) => Math.round(v * 1e3)).join()
  for (const f of faces) f.forEach((p, k) => seen.add(key(p, f[(k + 1) % f.length])))
  for (const f of faces) {
    face(s, f.map((p) => lift(p, t)), top, surf) // prettier-ignore
    face(s, [...f].reverse(), under, 0)
    f.forEach((p, k) => {
      const q = f[(k + 1) % f.length]
      if (!seen.has(key(q, p))) face(s, [p, q, lift(q, t), lift(p, t)], edge, 0)
    })
  }
}

export type CoverLook = {
  kind: Cover
  color: V3
  alt: V3
  course: number
  wide: number
  deep: number
  wave: number
  /** 0 to 1: a tile is gone here and there */ worn?: number
  /** seen from far off: long strips */ far?: boolean
}
/** What each cover is like: how long a course is, how wide a tile, how far it stands up. */
export function coverLook(kind: Cover, color: V3, grain: number): CoverLook {
  const of = (alt: V3, course: number, wide: number, deep: number, wave = 0): CoverLook => ({ kind, color, alt, course: course * grain, wide: wide * grain, deep, wave })
  if (kind === 'tile') return of(mix(color, [0.75, 0.38, 0.16], 0.4), 0.56, 0.46, 0.045, 0.075)
  if (kind === 'slate') return of(mix(color, [0.42, 0.45, 0.5], 0.35), 0.4, 0.5, 0.04)
  if (kind === 'shake') return of(mix(color, [0.42, 0.3, 0.2], 0.4), 0.46, 0.4, 0.055)
  if (kind === 'thatch') return of(mix(color, [0.8, 0.62, 0.3], 0.3), 1.15, 1.3, 0.09)
  return of(color, 9, 0.52, 0, 0)
}

/** A cover over one face of a roof, from its eaves up. `gone`: what lies inside another part of the building. */
export function coverFace(s: Shape, pts: V3[], up: number, q: CoverLook, d: Dice, gone: (p: V3) => boolean) {
  const [p0, p1] = pts
  const e: P2 = [p1[0] - p0[0], p1[2] - p0[2]]
  const el = Math.hypot(...e)
  if (el < 0.02) return
  const [ex, ez] = [e[0] / el, e[1] / el]
  const [gx, gz] = [ez, -ex] // (up the slope, on the plan)
  // the slope, from the corner furthest in
  let m = 0
  let far = 0
  for (const p of pts) {
    const g = (p[0] - p0[0]) * gx + (p[2] - p0[2]) * gz
    if (g > far) [far, m] = [g, (p[1] - p0[1]) / g]
  }
  if (far < 0.02) return
  const k = Math.hypot(1, m)
  const whole: P2[] = pts.map((p) => [(p[0] - p0[0]) * ex + (p[2] - p0[2]) * ez, ((p[0] - p0[0]) * gx + (p[2] - p0[2]) * gz) * k])
  // (a hair short of the next face, under the ridge's tiles: each face's cover is a piece of its own)
  const flat = whole.reduce<P2[]>((l, a, i) => {
    const b = whole[(i + 1) % whole.length]
    const h = i ? 0.004 / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) : 0
    const o: P2 = [-(b[1] - a[1]) * h, (b[0] - a[0]) * h]
    return l.length ? clip(l, [a[0] + o[0], a[1] + o[1]], [b[0] + o[0], b[1] + o[1]]) : l
  }, whole)
  if (flat.length < 3) return
  const rise = Math.min(2.4, k)
  const P = (u: number, w: number, h: number): V3 => [p0[0] + ex * u + (gx * w) / k, p0[1] + up - 0.0015 + (m * w) / k + h * rise, p0[2] + ez * u + (gz * w) / k]
  const S = far * k
  const [u0, u1] = [Math.min(...flat.map((p) => p[0])), Math.max(...flat.map((p) => p[0]))]
  const within = (poly: P2[]) => flat.reduce((a, p, i) => (a.length ? clip(a, p, flat[(i + 1) % flat.length]) : a), poly)
  if (q.kind === 'metal' || q.kind === 'boards' || q.kind === 'glass') {
    // a rib at every joint, from the eaves up to where the face ends
    const n = Math.max(1, Math.round((u1 - u0) / q.wide))
    const c = q.kind === 'boards' ? dark(q.color, 0.8) : q.kind === 'glass' ? q.alt : mix(q.color, [1, 1, 1], 0.12)
    const half = q.kind === 'boards' ? 0.05 : 0.028
    const high = q.kind === 'boards' ? 0.03 : 0.045
    for (let i = 0; i <= n; i++) {
      const u = Math.min(u1 - half, Math.max(u0 + half, u0 + ((u1 - u0) * i) / n))
      const t = within([[u - half, -1], [u + half, -1], [u + half, S + 1], [u - half, S + 1]]) // prettier-ignore
      if (t.length < 3) continue
      if (t.every((p) => gone(P(p[0], p[1], 0)))) continue
      face(s, t.map((p) => P(p[0], p[1], high)), c, 0) // prettier-ignore
      if (q.far) continue
      t.forEach((p, j) => {
        const o = t[(j + 1) % t.length]
        face(s, [P(p[0], p[1], 0), P(o[0], o[1], 0), P(o[0], o[1], high), P(p[0], p[1], high)], c, 0)
      })
    }
    return
  }
  if (q.kind === 'turf') return
  if (q.far) {
    // from far off: a strip a course, cut where the tone changes, its lip under it
    const rows = Math.max(1, Math.round(S / (q.course * (q.kind === 'thatch' ? 1 : 1.3))))
    const c = S / rows
    const n = Math.max(1, Math.round((u1 - u0) / 2.4))
    for (let r = 0; r < rows; r++)
      for (let i = 0; i < n; i++) {
        const [a, b] = [u0 + ((u1 - u0) * (i + (r % 2 && i ? 0.3 : 0))) / n, i + 1 === n ? u1 : u0 + ((u1 - u0) * (i + 1 + (r % 2 ? 0.3 : 0))) / n]
        const cell = within([[a, r * c], [b, r * c], [b, (r + 1) * c], [a, (r + 1) * c]]) // prettier-ignore
        const deep = q.deep + q.wave * 0.7
        if (cell.length < 3 || cell.every((p) => gone(P(p[0], p[1], 0)))) continue
        const col = dark(mix(q.color, q.alt, d.in(0.05, 0.5)), d.in(0.92, 1.03))
        face(s, cell.map((p) => P(p[0], p[1], deep - (deep * 0.8 * (p[1] - r * c)) / c)), cell.map((p) => dark(col, p[1] - r * c < c / 2 ? 0.98 : 0.9)), 1) // prettier-ignore
        const lip = cell.filter((p) => Math.abs(p[1] - r * c) < 1e-6).sort((x, y) => x[0] - y[0])
        if (lip.length === 2) face(s, [P(lip[0][0], lip[0][1], 0), P(lip[1][0], lip[1][1], 0), P(lip[1][0], lip[1][1], deep), P(lip[0][0], lip[0][1], deep)], dark(col, 0.72), 0.5)
      }
    return
  }
  const rows = Math.max(1, Math.round(S / q.course))
  const c = S / rows
  const wavy = q.wave > 0
  const w = wavy ? q.wide / 2 : q.wide
  const n = Math.max(1, Math.round((u1 - u0) / w))
  const step = (u1 - u0) / n
  const wave = (u: number) => (wavy ? (Math.round((u - u0) / step) % 2 ? q.wave : 0) : 0)
  const waveAt = (u: number) => {
    if (!wavy) return 0
    const t = (u - u0) / step
    const a = Math.floor(t + 1e-6)
    return wave(u0 + a * step) + (wave(u0 + (a + 1) * step) - wave(u0 + a * step)) * (t - a)
  }
  const seed = d() * 100
  const lines: number[][] = []
  for (let r = 0; r < rows; r++) {
    // where the joints are: tiles in step, slates half a slate over, shakes as they were split
    let cuts: number[] = []
    if (wavy) cuts = Array.from({ length: n + 1 }, (_, i) => u0 + i * step)
    else if (q.kind === 'shake') {
      cuts = [u0]
      let u = u0 + q.wide * d.in(0.4, 1)
      while (u < u1 - q.wide * 0.35) {
        cuts.push(u)
        u += q.wide * d.in(0.65, 1.35)
      }
      cuts.push(u1)
    } else cuts = [u0, ...Array.from({ length: n + 1 }, (_, i) => u0 + (i + (r % 2 ? 0.5 : 0)) * step).filter((u) => u > u0 + step * 0.3 && u < u1 - step * 0.3), u1]
    lines.push(cuts)
  }
  // (what is cut off, and what lies inside another part of the building, is not there: null)
  const cells = lines.map((cuts, r) =>
    cuts.slice(0, -1).map((l, i) => {
      const [s0, s1] = [r * c, (r + 1) * c]
      const cell = within([[l, s0], [cuts[i + 1], s0], [cuts[i + 1], s1], [l, s1]]) // prettier-ignore
      return cell.length < 3 || cell.every((p) => gone(P(p[0], p[1], q.deep * (1 - (p[1] - s0) / c) + waveAt(p[0])))) ? null : cell
    }),
  )
  if (q.worn && ['tile', 'slate', 'shake'].includes(q.kind) && w < 0.75 && rows > 3)
    for (let k = 0; k < 1 + q.worn * 2; k++) {
      const row = cells[count(d, 1, rows - 2)]
      const i = count(d, 1, Math.max(1, row.length - 2))
      if (row[i] && row[i - 1] && row[i + 1]) row[i] = null
    }
  // what goes once nobody looks after it (base/wear.ts): past which neglect each of them is gone
  const g = d.of('left')
  const goes = cells.map((row) => row.map((cell) => (cell ? Infinity : -1)))
  const has = (r: number, i: number, n: number) => (goes[r]?.[i] ?? -1) > n
  const slips: [number, number][] = []
  if (rows > 2 && u1 - u0 > 1.2 && !q.far) {
    // small gaps of one to four beside each other, the middle one first; and one here and there that slips before it goes
    const all = cells.flatMap((row, r) => (r === rows - 1 ? [] : row.flatMap((cell, i) => (cell ? [{ r, i, u: (lines[r][i] + lines[r][i + 1]) / 2, w: (r + 0.5) * c }] : []))))
    for (let k = 0; k < Math.max(1, Math.round(all.length / 24)); k++) {
      const [u, w, many, at] = [g.in(u0, u1), g() * S * 0.85, count(g, 1, 4), g.in(0.18, 0.85)]
      const off = (o: { u: number; w: number }) => Math.hypot((o.u - u) * 0.7, o.w - w)
      const by = [...all].sort((a, b) => off(a) - off(b)).slice(0, many)
      by.forEach((o, n) => (goes[o.r][o.i] = Math.min(goes[o.r][o.i], at + n * 0.07)))
      if (many === 1 && by[0]?.r > 0 && q.kind !== 'thatch' && goes[by[0].r][by[0].i] === at) slips.push([by[0].r, by[0].i])
    }
  }
  const same = (a: number, b: number) => Math.abs(a - b) < 1e-6
  /** What closes a tile where none is beside it, at a neglect `n`. */
  const sides = (to: Shape, r: number, i: number, n: number, col: V3) => {
    const cell = cells[r][i]!
    const [s0, s1] = [r * c, (r + 1) * c]
    const [l, r2] = [lines[r][i], lines[r][i + 1]]
    const h = (p: P2) => q.deep * (1 - (p[1] - s0) / c) + waveAt(p[0])
    cell.forEach((p, j) => {
      const o = cell[(j + 1) % cell.length]
      const lip = same(p[1], s0) && same(o[1], s0)
      const edge = !lip && ((same(p[0], l) && same(o[0], l) && !has(r, i - 1, n)) || (same(p[0], r2) && same(o[0], r2) && !has(r, i + 1, n)) || (wavy && same(p[1], s1) && same(o[1], s1) && !has(r + 1, i, n)) || flat.some((a, x) => {
        const b = flat[(x + 1) % flat.length]
        const off = (v: P2) => Math.abs((b[0] - a[0]) * (v[1] - a[1]) - (b[1] - a[1]) * (v[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1])
        return off(p) < 1e-5 && off(o) < 1e-5
      })) // prettier-ignore
      if (!lip && !edge) return
      // (a round tile's lip comes down to the tile under it, the rest to the slab)
      const under = wavy && r > 0 && has(r - 1, i, n)
      const down = (v: P2) => (lip && under ? waveAt(v[0]) : 0)
      // (what goes down to the slab has a corner where such a lip ends)
      const part = (v: P2): V3[] => (r > 0 && !(lip && under) && same(v[1], s0) && waveAt(v[0]) > 1e-4 ? [P(v[0], v[1], waveAt(v[0]))] : [])
      const ring = tidy([P(p[0], p[1], down(p)), P(o[0], o[1], down(o)), ...part(o), P(o[0], o[1], h(o)), P(p[0], p[1], h(p)), ...part(p)])
      if (ring.length > 2) face(to, ring, dark(col, 0.62), 0.5)
    })
  }
  const laid: { r: number; i: number; col: V3; top: number; low: number; end: number }[] = []
  cells.forEach((row, r) => {
    const s0 = r * c
    row.forEach((cell, i) => {
      if (!cell) return
      const h = (p: P2) => q.deep * (1 - (p[1] - s0) / c) + waveAt(p[0])
      const top = cell.map((p) => P(p[0], p[1], h(p)))
      const mid = top[0]
      const patch = noise3(mid[0] * 0.9 + seed, mid[1] * 0.9, mid[2] * 0.9, 5)
      const col = wavy
        ? dark(mix(q.color, q.alt, patch * 1.1 - 0.2 + d.in(-0.15, 0.25)), (i % 2 ? 1.04 : 0.92) * d.in(0.9, 1.08))
        : dark(mix(q.color, q.alt, patch * 1.2 - 0.3 + d.in(-0.1, 0.2)), q.kind === 'thatch' ? d.in(0.95, 1.05) : d.in(0.82, 1.14))
      const foot = dark(col, 0.94)
      // (lighter to one side: the joint between two shows without a line of its own)
      const [l, r2] = [lines[r][i], lines[r][i + 1]]
      const lit = (p: P2) => dark(p[1] - s0 < c / 2 ? col : foot, wavy || q.kind === 'thatch' ? 1 : 0.86 + (0.22 * (p[0] - l)) / (r2 - l))
      const from = s.count
      face(s, top, cell.map(lit), 1) // prettier-ignore
      const low = s.count
      sides(s, r, i, 0, col)
      laid.push({ r, i, col, top: from, low, end: s.count })
    })
  })
  // a tile that goes takes its sides along, and those beside it get sides of their own as it does: nothing is left open
  const more = later(s)
  for (const { r, i, col, top, low, end } of laid) {
    const own = goes[r][i]
    const times = [goes[r][i - 1], goes[r][i + 1], goes[r + 1]?.[i], goes[r - 1]?.[i]].filter((n) => n > 0 && n < Math.min(1, own)).sort((x, y) => x - y)
    if (own < 1) {
      more.skins.push({ from: top, to: low, until: own })
      // (the dark boards it lay on)
      const from = more.shape.count
      const dim = 0.045 + (i % 2) * 0.012 + (r % 2) * 0.008
      face(more.shape, cells[r][i]!.map((p) => P(p[0], p[1], 0.002)), [dim, dim * 0.8, dim * 0.62], 1) // prettier-ignore
      more.comes.push({ from, to: more.shape.count, at: own })
    }
    if (own < 1 || times.length) more.skins.push({ from: low, to: end, until: times[0] ?? own })
    times.forEach((n, k) => {
      const from = more.shape.count
      sides(more.shape, r, i, n, col)
      if (more.shape.count > from) more.comes.push({ from, to: more.shape.count, at: n, until: times[k + 1] ?? own })
    })
  }
  // one that slipped lies lower and askew, sunk in the slab
  for (const [r, i] of slips) {
    const [l, r2] = [lines[r][i], lines[r][i + 1]]
    const [mu, mw, a] = [(l + r2) / 2, (r + 0.5 - g.in(0.25, 0.6)) * c, g.in(0.12, 0.4) * (g.yes() ? 1 : -1)]
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]): P2 => { const [e, f] = [x * (r2 - l) * 0.48, y * c * 0.5]; return [mu + e * Math.cos(a) - f * Math.sin(a), mw + e * Math.sin(a) + f * Math.cos(a)] }) // prettier-ignore
    const well = (p: P2) => p[1] > 0.12 && flat.every((o, k) => { const b = flat[(k + 1) % flat.length]; return ((b[0] - o[0]) * (p[1] - o[1]) - (b[1] - o[1]) * (p[0] - o[0])) / Math.hypot(b[0] - o[0], b[1] - o[1]) > 0.12 }) // prettier-ignore
    if (!corners.every(well) || corners.some((p) => gone(P(p[0], p[1], 0)))) continue
    const from = more.shape.count
    const col = laid.find((o) => o.r === r && o.i === i)!.col
    const high = corners.map((p, k) => P(p[0], p[1], q.deep * (k < 2 ? 1.5 : 1.05) + q.wave * 0.9))
    const deep = corners.map((p) => P(p[0], p[1], -0.025))
    face(more.shape, high, col, 1)
    corners.forEach((_, k) => face(more.shape, [deep[k], deep[(k + 1) % 4], high[(k + 1) % 4], high[k]], dark(col, 0.62), 0.5))
    more.comes.push({ from, to: more.shape.count, at: goes[r][i], until: goes[r][i] + 0.3, spare: true })
  }
}

/** The tiles over a ridge or a hip: one long piece, its ends closed. */
export function ridgeCap(s: Shape, a: V3, b: V3, up: number, q: CoverLook) {
  const [p, o] = [lift(a, up), lift(b, up)]
  const c = q.kind === 'thatch' ? dark(q.color, 0.82) : q.kind === 'metal' ? mix(q.color, [1, 1, 1], 0.1) : dark(mix(q.color, q.alt, 0.4), 0.86)
  const r = q.kind === 'thatch' ? 0.17 : q.kind === 'tile' ? 0.13 : q.kind === 'metal' ? 0.07 : 0.095
  const w: V3 = [o[0] - p[0], o[1] - p[1], o[2] - p[2]]
  const l = Math.hypot(...w)
  if (l < 0.05) return
  if ((q.kind !== 'tile' && q.kind !== 'thatch') || q.far) return stick(s, p, o, r, c, !q.far)
  // six-sided, along it
  const t: V3 = [w[0] / l, w[1] / l, w[2] / l]
  const m = Math.hypot(t[0], t[2]) || 1
  const x: V3 = [t[2] / m, 0, -t[0] / m]
  const y: V3 = [t[1] * x[2], t[2] * x[0] - t[0] * x[2], -t[1] * x[0]]
  const ring = (v: V3): V3[] =>
    Array.from({ length: 6 }, (_, k) => {
      const an = (k / 6) * Math.PI * 2
      return [0, 1, 2].map((j) => v[j] + (x[j] * Math.cos(an) + y[j] * Math.sin(an)) * r) as V3
    })
  const [i, j] = [ring(p), ring(o)]
  for (let k = 0; k < 6; k++) face(s, [i[k], i[(k + 1) % 6], j[(k + 1) % 6], j[k]], k < 3 ? c : dark(c, 0.8), 0.6)
  face(s, [...i].reverse(), dark(c, 0.8), 0.6)
  face(s, j, dark(c, 0.8), 0.6)
}
/** The boards along a gable's edges, with a finial or a row of teeth under them. */
export function bargeboard(s: Shape, e: Edge & { end?: number }, turn: number, t: number, high: number, c: V3, lace: number, wave: V3) {
  const th = (turn * Math.PI) / 2
  const sgn = e.end ?? 1
  // the gable's own wall frame: out along the ridge
  const n: V3 = [Math.round(Math.cos(th)) * sgn, 0, -Math.round(Math.sin(th)) * sgn]
  const u: V3 = [n[2], 0, -n[0]]
  const f: Frame = { o: [e[0][0], 0, e[0][2]], u, n }
  const flat = (p: V3): P2 => [(p[0] - f.o[0]) * u[0] + (p[2] - f.o[2]) * u[2], p[1]]
  let [p, q] = [flat(e[0]), flat(e[1])]
  if (p[0] > q[0]) [p, q] = [q, p]
  const from = s.count
  const quad: P2[] = [[p[0], p[1] + t - high], [q[0], q[1] + t - high], [q[0], q[1] + t + 0.1], [p[0], p[1] + t + 0.1]] // prettier-ignore
  plate(s, f, quad, -0.05, 0.05, c)
  // (left alone, it comes off low and hangs from the ridge: base/wear.ts)
  const hangs = () => {
    const [top, low] = e[0][1] > e[1][1] ? [e[0], e[1]] : [e[1], e[0]]
    const g = dice(Math.round((low[0] * 7 + low[2] * 13 + low[1] * 3) * 100))
    const [x, a] = [g.in(0.3, 1.5), g.in(0.05, 0.13)]
    const turns = [0.4, 1].map((k) => ({ at: x + k * 0.1, about: [top[0], top[1] + t, top[2]] as V3, axis: [low[2] - top[2], 0, top[0] - low[0]] as V3, by: a * k }))
    if (top[1] - low[1] > 0.3) later(s).falls.push({ bits: [{ shape: s, from, to: s.count }], turns })
  }
  if (!lace) return hangs()
  const l = Math.hypot(q[0] - p[0], q[1] - p[1])
  const k = Math.max(1, Math.round(l / 0.26))
  for (let i = 0; i < k; i++) {
    const m = (j: number): P2 => [p[0] + ((q[0] - p[0]) * j) / k, p[1] + ((q[1] - p[1]) * j) / k + t - high]
    const [a, b, d] = [m(i + 0.12), m(i + 0.88), m(i + 0.5)]
    plate(s, f, [[d[0], d[1] - lace], [b[0], b[1] + 0.01], [a[0], a[1] + 0.01]], -0.012, 0.012, wave) // prettier-ignore
  }
  hangs()
}
