import { Search, nearestFree, pullString, type Field } from '../../../src/lib/route/path'
import type { Box, P, World } from './rows'

// Where one can walk in a place: a grid from plain boxes and the water, its largest open piece, and a way in it as points.

/** the grid's step, and half a body with a little air */
const CELL = 0.25
const BODY = 0.22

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
export type Land = {
  /** one can stand there, and come there from all the rest */
  free: (p: P) => boolean
  /** the nearest such spot, `reach` metres off at most */
  near: (p: P, reach?: number) => P | null
  /** the corners of a way from one place to another, both in it; `round`: discs to go round. Null: there is none */
  way: (a: P, b: P, round?: readonly { at: P; r: number }[]) => P[] | null
}
export function ground(w: Pick<World, 'boxes' | 'pond' | 'mid' | 'r'>): Land {
  const R = w.r + 1
  const n = Math.ceil((2 * R) / CELL)
  const full = new Uint8Array(n * n)
  const at = (c: number): P => [((c % n) + 0.5) * CELL - R + w.mid[0], (Math.floor(c / n) + 0.5) * CELL - R + w.mid[1]]
  const col = (p: P): [number, number] => [(p[0] - w.mid[0] + R) / CELL, (p[1] - w.mid[1] + R) / CELL]
  for (let c = 0; c < n * n; c++) {
    const [x, z] = at(c)
    if (Math.hypot(x - w.mid[0], z - w.mid[1]) > w.r - 0.3 || w.boxes.some((b) => inside(b, x, z, BODY)) || (w.pond && inRing(w.pond, x, z))) full[c] = 1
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
  const kept = new Map<string, P[] | null>()
  return {
    free: (p) => open(...(col(p).map(Math.floor) as [number, number])),
    near(p, reach = 1.25) {
      const c = nearestFree(field, ...col(p), reach / CELL)
      return c < 0 ? null : at(c)
    },
    way(a, b, round) {
      const key = `${a}>${b}`
      if (!round && kept.has(key)) return kept.get(key)!
      const shut = (i: number, j: number) => round?.some((d) => Math.hypot(at(j * n + i)[0] - d.at[0], at(j * n + i)[1] - d.at[1]) < d.r)
      const f: Field = round ? { ...field, free: (i, j) => open(i, j) && !shut(i, j) } : field
      const [from, to] = [nearestFree(f, ...col(a), 5), nearestFree(f, ...col(b), 5)]
      let out: P[] | null = null
      if (from >= 0 && to >= 0) {
        const [bi, bj] = [to % n, Math.floor(to / n)]
        const s = new Search(f, from, (q) => q === to, (q) => {
          const [x, y] = [Math.abs((q % n) - bi), Math.abs(Math.floor(q / n) - bj)]
          return Math.max(x, y) + 0.414 * Math.min(x, y)
        }) // prettier-ignore
        // (the ends are the places themselves, not the middles of their squares)
        if (s.step() === 'found') out = [a, ...pullString(f, s.path()).map(at).slice(1, -1), b]
      }
      if (!round) kept.set(key, out)
      return out
    },
  }
}
