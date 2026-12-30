import type { P } from '../../../src/life/rows'
import type { Try, Want } from './sites'

// The spots of a room one goes out to: a party's, a bar's. Its seats and its music are spots as in any room (sites.ts,
// `indoors`); here is what only such a room has: a floor to dance on, the table one stands at, both sides of the bar, a wall
// to lean on. All in the room's own metres, on what is left free by its pieces.

type Rect = readonly [x0: number, x1: number, z0: number, z1: number]
/** A piece of the room: what it is, and its sides. */
export type Stands = { kind: string; x0: number; x1: number; z0: number; z1: number; turn: number }
/** `look`: a place to stand, in the place's metres (rooms.ts); `half`: half the floor; `floor`: what was left free to dance on;
 *  `ways`: the doors in it and where one waits, which nobody may stand before */
export type Hall = { id: string; half: P; pieces: readonly Stands[]; hard: readonly Rect[]; floor?: Rect; look: (x: number, z: number, to: number, at?: [number, number]) => Try; ways: readonly P[] }

/** After all the yard's own spots: a room takes none of theirs. */
const LAST = 20
/** a body beside a piece, from its edge to the middle */
const OFF = 0.36
/** the least of floor round one who dances, and round some who dance together */
const [ONE, SOME] = [0.42, 0.8]
/** where the others dance round the middle, as shares of half the floor */
const ROUND: readonly P[] = [[-0.85, 0.8], [0.85, 0.75], [-0.85, -0.8], [0.85, -0.85], [0, 0.95], [0, -0.95]] // prettier-ignore

export function hallOf(h: Hall): Want[] {
  const { id, half, look } = h
  const [hx, hz] = half
  const clear = (x: number, z: number) => Math.min(hx - Math.abs(x), hz - Math.abs(z), ...h.hard.map((r) => Math.hypot(Math.max(r[0] - x, 0, x - r[1]), Math.max(r[2] - z, 0, z - r[3]))))
  /** nobody is shut in at a toilet by who stands about: two pass between any two of them (follow.ts, `ROUND`) */
  const passes = (p: P) => h.ways.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 1.45)
  const all: P[] = []
  for (let x = -hx + 0.3; x < hx - 0.25; x += 0.25) for (let z = -hz + 0.3; z < hz - 0.25; z += 0.25) if (passes([x, z])) all.push([x, z])
  const near = (x: number, z: number, least: number) => all.filter((q) => clear(...q) > least).toSorted((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z))
  const [a, b, c, e] = h.floor ?? [-hx * 0.6, hx * 0.6, -hz * 0.2, hz * 0.8]
  const mid: P = [(a + b) / 2, (c + e) / 2]
  const out: Want[] = []
  const put = (name: string, sort: Want['sort'], thing: string, tries: Try[], many = 1, first = LAST) =>
    void (tries.length && out.push({ id: `${id}:in:${name}`, sort, thing: `${id}:in:${thing}`, many, first, tries }))
  // the middle, for some together: they stand in a ring round it (write.ts, `round`), as wide as there is room for
  const middle = [...near(...mid, SOME), ...near(...mid, 0.6)].slice(0, 6)
  put('middle', 'square', 'middle', middle.map((q) => look(...q, 0)), h.floor ? 6 : 2) // prettier-ignore
  // and one here and one there round it
  if (h.floor)
    for (const [k, [u, v]] of ROUND.entries()) {
      const at: P = [mid[0] + (u * (b - a)) / 2, mid[1] + (v * (e - c)) / 2]
      put(`floor${k}`, 'square', 'floor', near(...at, ONE).slice(0, 8).map(([x, z]) => look(x, z, Math.atan2(mid[0] - x, mid[1] - z)))) // prettier-ignore
    }
  /** along a side of a piece (1: before it, −1: behind it), looking at it: `u` from −1 to 1 along it */
  const along = (p: Stands, side: 1 | -1, us: readonly number[], off = OFF, free = passes): Try[] =>
    us.flatMap((u) => {
      const [x, z] = [(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2]
      const [s, n] = [Math.sin(p.turn), Math.cos(p.turn)]
      const [long, deep] = Math.abs(s) > 0.7 ? [(p.z1 - p.z0) / 2, (p.x1 - p.x0) / 2] : [(p.x1 - p.x0) / 2, (p.z1 - p.z0) / 2]
      const at = (d: number): [number, number] => [x + n * u * long + s * d * side, z - s * u * long + n * d * side]
      return !free(at(deep + off)) ? [] : look(...at(deep + off), p.turn + (side > 0 ? Math.PI : 0), at(deep))
    })
  for (const p of h.pieces) {
    if (p.kind === 'dining') for (const [k, us] of [[0, 0.1, -0.1], [-0.8, -1], [0.8, 1]].entries()) put(`table${k}`, 'beside', 'table', [...along(p, 1, us), ...along(p, 1, us, 0.5), ...along(p, -1, us), ...along(p, -1, us, 0.5), ...along(p, 1, [-0.5, 0.5]), ...along(p, -1, [-0.5, 0.5])]) // prettier-ignore
    if (p.kind === 'trolley') put('cart', 'beside', 'cart', [...along(p, 1, [0]), ...along(p, 1, [0], 0.45)])
    if (p.kind !== 'cafebar') continue
    // (who pours, behind it; who asks, before it: between the stools or at its end, and the stools have what is left)
    put(
      'pours',
      'stall',
      'pours',
      along(p, -1, [0, 0.4, -0.4, 0.7, -0.7], OFF, () => true),
    )
    for (const [k, us] of [[-0.95, -0.6, -0.8, -0.4], [0.95, 0.6, 0.8, 0.4, 0]].entries()) put(`asks${k}`, 'counter', 'asks', [...along(p, 1, us, 0.3), ...along(p, 1, us, 0.75), ...along(p, 1, us, 0.95)], 1, 1) // prettier-ignore
  }
  // a wall to lean on: they look at it as at any wall, and whoever leans turns round (play.ts)
  const walls = [-0.8, -0.4, 0, 0.4, 0.8].flatMap((u): { q: P; to: number; at: [number, number] }[] => [
    { q: [u * hx, -hz + 0.4], to: Math.PI, at: [u * hx, -hz] },
    { q: [hx - 0.4, u * hz], to: Math.PI / 2, at: [hx, u * hz] },
  ])
  const lean = walls.filter(({ q }) => clear(...q) > 0.3 && passes(q)).map(({ q, to, at }) => look(...q, to, at))
  for (const k of [0, 1]) put(`wall${k}`, 'wall', `wall${k}`, k ? lean.toReversed() : lean)
  return out
}
