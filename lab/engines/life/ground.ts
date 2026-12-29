import { Search, nearestFree, type Field } from '../../../src/lib/route/path'
import { track } from './read'
import type { Box, P, World } from './rows'

// Where one can walk in a place: a grid from plain boxes and the water, its largest open piece, and a way in it as points.
// A way is walked with its corners cut round (read.ts), so what is kept off the boxes here is the track, not the corners.

/** the grid's step, and half a body with a little air */
const CELL = 0.25
const BODY = 0.22
/** how near a box a track may come: any step from one open square to the next is 0.18 off at least, so there always is one */
const AIR = 0.16
/** from this near an end that is itself nearer a box than that (the feet before a seat), it is let off */
const LAST = 0.8
/** how near the water's edge */
const RIM = 0.06

export const inside = (b: Box, x: number, z: number, more = 0): boolean => {
  const [dx, dz] = [x - b.at[0], z - b.at[1]]
  const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)]
  return Math.abs(dx * c - dz * s) < b.half[0] + more && Math.abs(dx * s + dz * c) < b.half[1] + more
}
export const inRing = (ring: readonly P[], x: number, z: number): boolean => {
  let on = false
  for (let k = 0, j = ring.length - 1; k < ring.length; j = k++) {
    const [a, b] = [ring[k], ring[j]]
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) on = !on
  }
  return on
}
/** How far a point is from a box; below nothing: inside it. */
export const fromBox = (b: Box, x: number, z: number): number => {
  const [dx, dz] = [x - b.at[0], z - b.at[1]]
  const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)]
  const [p, q] = [Math.abs(dx * c - dz * s) - b.half[0], Math.abs(dx * s + dz * c) - b.half[1]]
  return p > 0 && q > 0 ? Math.hypot(p, q) : Math.max(p, q)
}
export type Disc = { at: P; r: number }
export type Land = {
  /** one can stand there, and come there from all the rest */
  free: (p: P) => boolean
  /** a body stands there with air round it: off the boxes and the water, by the point itself and not by its square */
  clear: (p: P) => boolean
  /** the nearest such spot, `reach` metres off at most */
  near: (p: P, reach?: number) => P | null
  /** a way from one place to another, both in it, whose track stays off the boxes and out of the water; `round`: discs to go
   *  round. Null: there is none */
  way: (a: P, b: P, round?: readonly Disc[]) => P[] | null
}
const far = (a: P, b: P) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2)
const toward = (a: P, b: P, by: number): P => {
  const k = by / far(a, b)
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
}
export function ground(w: Pick<World, 'boxes' | 'pond' | 'mid' | 'r'>): Land {
  const R = w.r + 1
  const n = Math.ceil((2 * R) / CELL)
  const full = new Uint8Array(n * n)
  const at = (c: number): P => [((c % n) + 0.5) * CELL - R + w.mid[0], (Math.floor(c / n) + 0.5) * CELL - R + w.mid[1]]
  const col = (p: P): [number, number] => [(p[0] - w.mid[0] + R) / CELL, (p[1] - w.mid[1] + R) / CELL]
  /** by square: the boxes that a point in it may be too near to, and whether the water may be in it */
  const close: (Box[] | undefined)[] = Array.from({ length: n * n })
  const wet = new Uint8Array(n * n)
  const wide = CELL * Math.SQRT1_2
  for (const b of w.boxes) {
    const [i, j] = col(b.at)
    const reach = Math.ceil((Math.hypot(...b.half) + AIR + wide) / CELL) + 1
    for (let y = Math.max(0, Math.floor(j) - reach); y <= Math.min(n - 1, Math.floor(j) + reach); y++)
      for (let x = Math.max(0, Math.floor(i) - reach); x <= Math.min(n - 1, Math.floor(i) + reach); x++) {
        const c = y * n + x
        const p = at(c)
        if (inside(b, ...p, BODY)) full[c] = 1
        if (fromBox(b, ...p) < AIR + wide) (close[c] ??= []).push(b)
      }
  }
  for (let c = 0; c < n * n; c++) {
    const [x, z] = at(c)
    if (far([x, z], w.mid) > w.r - 0.3) full[c] = 1
    if (!w.pond) continue
    // (its rim too: a straight line between two open squares passes nothing that neither of them sees)
    const d = CELL * 0.75
    if (inRing(w.pond, x, z) || inRing(w.pond, x + d, z) || inRing(w.pond, x - d, z) || inRing(w.pond, x, z + d) || inRing(w.pond, x, z - d)) full[c] = wet[c] = 1
  }
  // only the largest open piece counts: whoever is in another is shut in
  const part = new Int32Array(n * n).fill(-1)
  let [best, most, parts] = [-1, 0, 0]
  for (let s = 0; s < n * n; s++) {
    if (full[s] || part[s] >= 0) continue
    const q = [s]
    part[s] = parts
    let size = 0
    while (q.length) {
      const c = q.pop()!
      size++
      const [i, j] = [c % n, Math.floor(c / n)]
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = (j + b) * n + i + a
        if (i + a < 0 || i + a >= n || j + b < 0 || j + b >= n || full[k] || part[k] >= 0) continue
        part[k] = parts
        q.push(k)
      }
    } // prettier-ignore
    if (size > most) [best, most] = [parts, size]
    parts++
  }
  const open = (i: number, j: number) => i >= 0 && j >= 0 && i < n && j < n && part[j * n + i] === best
  const field: Field = { w: n, h: n, free: open }
  const water = (x: number, z: number) => !!w.pond && [[0, 0], [RIM, 0], [-RIM, 0], [0, RIM], [0, -RIM]].some(([a, b]) => inRing(w.pond!, x + a, z + b)) // prettier-ignore
  /** how far a point is from what is hard, no more than AIR; the water: nothing */
  const gap = (x: number, z: number): number => {
    const [i, j] = [Math.floor((x - w.mid[0] + R) / CELL), Math.floor((z - w.mid[1] + R) / CELL)]
    if (i < 0 || j < 0 || i >= n || j >= n) return -1
    const c = j * n + i
    if (wet[c] && water(x, z)) return -1
    let g = AIR
    const l = close[c]
    if (l) for (const b of l) g = Math.min(g, fromBox(b, x, z))
    return g
  }
  const kept = new Map<string, P[] | null>()

  /** the open squares that are in none of the discs; by an end that is in one itself, those no deeper in it */
  function around(round: readonly Disc[], ends: readonly P[]) {
    const shut = new Uint8Array(n * n)
    for (const d of round) {
      const [i, j] = col(d.at).map(Math.floor)
      const k = Math.ceil(d.r / CELL) + 1
      for (let y = Math.max(0, j - k); y <= Math.min(n - 1, j + k); y++)
        for (let x = Math.max(0, i - k); x <= Math.min(n - 1, i + k); x++) {
          const p = at(y * n + x)
          const q = far(p, d.at)
          if (q < d.r && !ends.some((e) => far(e, p) < LAST && q >= far(e, d.at))) shut[y * n + x] = 1
        }
    }
    return (i: number, j: number) => open(i, j) && !shut[j * n + i]
  }
  /** (who stands in a box that was put down on them goes straight out of it, and not back along it) */
  const letOff = (g: number) => (g < 0 ? Math.min(LAST, (AIR - g) * 1.5) : LAST)
  function way(a: P, b: P, round: readonly Disc[]): P[] | null {
    const f: Field = round.length ? { ...field, free: around(round, [a, b]) } : field
    /** each end with how near it is to what must be kept off: no nearer than that by it */
    const ends = [a, b].map((p) => ({ p, gap: Math.min(AIR, gap(...p)) - 1e-9, let: letOff(gap(...p)), discs: round.map((d) => Math.min(d.r - 0.06, far(p, d.at)) - 1e-9) }))
    const holds = (x: number, z: number): boolean => {
      const g = gap(x, z)
      const by = ends.filter((e) => (e.p[0] - x) ** 2 + (e.p[1] - z) ** 2 < LAST * LAST)
      if (g < AIR && !by.some((e) => g >= e.gap && far(e.p, [x, z]) < e.let)) return false
      for (const [k, d] of round.entries()) {
        const q = Math.sqrt((d.at[0] - x) ** 2 + (d.at[1] - z) ** 2)
        if (q < d.r - 0.06 && !by.some((e) => q >= e.discs[k])) return false
      }
      return true
    }
    const line = (p: P, q: P): boolean => {
      const steps = Math.ceil(far(p, q) / 0.08) || 1
      const [dx, dz] = [(q[0] - p[0]) / steps, (q[1] - p[1]) / steps]
      // (from the far end: it is there that a line that grows is new)
      for (let k = steps; k >= 0; k--) if (!holds(p[0] + dx * k, p[1] + dz * k)) return false
      return true
    }
    /** the nearest open square one comes to in a straight line (not one behind a thin wall); out of a box, just the nearest */
    const door = (p: P): number => {
      if (gap(...p) < 0) return nearestFree(f, ...col(p), 14)
      const c = nearestFree(f, ...col(p), 5)
      if (c < 0 || line(p, at(c))) return c
      const [i, j] = col(p).map(Math.floor)
      const l: number[] = []
      for (let y = j - 5; y <= j + 5; y++) for (let x = i - 5; x <= i + 5; x++) if (f.free(x, y)) l.push(y * n + x)
      return l.toSorted((x, y) => far(at(x), p) - far(at(y), p)).find((x) => line(p, at(x))) ?? -1
    }
    const [from, to] = [door(a), door(b)]
    if (from < 0 || to < 0) return null
    const [bi, bj] = [to % n, Math.floor(to / n)]
    const s = new Search(f, from, (q) => q === to, (q) => {
      const [x, y] = [Math.abs((q % n) - bi), Math.abs(Math.floor(q / n) - bj)]
      return Math.max(x, y) + 0.414 * Math.min(x, y)
    }) // prettier-ignore
    if (s.step() !== 'found') return null
    // the string pulled tight: a corner only where the one after it is not in plain sight
    const all = [a, ...s.path().map(at), b]
    const turns = [a]
    for (let k = 1; k < all.length - 1; k++) if (!line(turns[turns.length - 1], all[k + 1])) turns.push(all[k])
    turns.push(b)
    for (let k = 1; k < turns.length - 1; ) {
      if (line(turns[k - 1], turns[k + 1])) turns.splice(k, 1)
      else k++
    } // prettier-ignore
    const corners = turns.filter((p, k) => k === 0 || k === turns.length - 1 || (far(p, turns[k - 1]) > 0.01 && far(p, b) > 0.01))
    // a corner is cut round to its inner side: where that comes too near, points close by it make the cut smaller
    const tight = corners.map(() => 0)
    for (;;) {
      const out: P[] = []
      corners.forEach((p, k) => {
        const e = 0.8 / 2 ** tight[k]
        if (tight[k] && far(p, corners[k - 1]) > e * 2) out.push(toward(p, corners[k - 1], e))
        out.push(p)
        if (tight[k] && far(p, corners[k + 1]) > e * 2) out.push(toward(p, corners[k + 1], e))
      })
      const t = track(out, 1)
      let bad: P | null = null
      for (let u = 0; u < t.secs && !bad; u += 0.08) if (!holds(...t.at(u))) bad = t.at(u)
      if (!bad) return out
      let c = -1
      for (let k = 1; k < corners.length - 1; k++) if (tight[k] < 4 && (c < 0 || far(corners[k], bad) < far(corners[c], bad))) c = k
      if (c < 0) return out
      tight[c]++
    }
  }
  return {
    free: (p) => open(...(col(p).map(Math.floor) as [number, number])),
    clear: (p) => gap(...p) >= AIR,
    near(p, reach = 1.25) {
      const c = nearestFree(field, ...col(p), Math.ceil(reach / CELL))
      return c < 0 || far(at(c), p) > reach + CELL ? null : at(c)
    },
    way(a, b, round) {
      if (round?.length) return way(a, b, round)
      const key = `${a.join()}>${b.join()}`
      let out = kept.get(key)
      if (out === undefined) kept.set(key, (out = way(a, b, [])))
      return out
    },
  }
}
