import type { V3 } from '../../../src/lib/sculpt'
import type { Matter } from '../../../src/lib/sculpt/matter'
import type { PartName } from './dress'
import type { House } from './house'
import { as, at, bar, dark, drawnAs, madeOf, plate, stick, type Frame, type P2 } from './mesh'
import { Y, type YardPart } from './yard-kit'

// What a building borrows from the yard's things (yard.ts) — a table under its parasol, a line of washing, a lamp — and
// the few small things several kinds of building share: a clock, a banner, a flag.

const WHERE: Partial<Record<YardPart, PartName>> = { stone: 'stone', brick: 'stone', leaf: 'leaf', cloth: 'leaf', water: 'leaf', hay: 'leaf', glass: 'glass' }
/** What each is made of, where it is not what that part of a building is. */
const IS: Partial<Record<YardPart, Matter>> = { brick: 'brick', wall: 'clay', roof: 'wood', metal: 'iron', cloth: 'cloth', hay: 'thatch', water: 'none' }
/** A thing of the yard by (or on) a building, in the building's own colours and materials. */
export function bring(h: House, p: V3, turn: number, make: (y: Y) => void, o: { fine?: number; full?: number; k?: number; painted?: boolean; cloth?: Y['cloth'] } = {}) {
  const cover = ({ tile: 'tile', thatch: 'thatch', shake: 'shingle', slate: 'shingle' } as const)[h.cover as 'tile'] ?? 'planks'
  const y = new Y(
    h.look,
    h.d.of(`guest ${Math.round(p[0] * 97 + p[2] * 31 + p[1] * 7)}`),
    o.full ?? 0.6,
    0.2,
    o.painted ?? true,
    cover,
    o.cloth ?? 'stripes',
    (o.fine ?? 0.6) * (1 - Math.min(4, h.thrift) * 0.12),
  )
  y.sub(p, turn, () => make(y), o.k ?? 1)
  for (const [name, s] of Object.entries(y.put)) {
    if (!s.i.length) continue
    const k = drawnAs<YardPart>(name)
    const part = WHERE[k] ?? 'trim'
    const is = madeOf(name) ?? (k === 'wood' && !y.painted ? 'wood' : IS[k])
    ;(is ? as(h.put, part, is) : h.put[part]).add(s)
  }
  h.marks.push(...y.marks)
  h.solids.push(...y.solids)
}

const round = (u: number, v: number, r: number, n: number): P2[] => Array.from({ length: n }, (_, k) => [u + Math.cos((k / n) * Math.PI * 2) * r, v + Math.sin((k / n) * Math.PI * 2) * r])
/** A clock on a wall, its middle at (u, v): a pale face in a frame, its marks and its two hands. */
export function clock(h: House, f: Frame, u: number, v: number, r: number, hour = 10.2) {
  const s = h.put.trim
  plate(s, f, round(u, v, r, 12), 0, 0.06, h.look.accent, 'k')
  plate(s, f, round(u, v, r * 0.86, 12), 0.05, 0.075, [0.86, 0.82, 0.7], 'k')
  const hand = (t: number, from: number, to: number, w: number, d: number) => {
    const [x, y] = [Math.sin(t * Math.PI * 2), Math.cos(t * Math.PI * 2)]
    const p = (l: number, side: number): P2 => [u + x * l + y * side, v + y * l - x * side]
    plate(s, f, [p(from, w), p(from, -w), p(to, -w), p(to, w)].reverse() as P2[], 0.07, d, [0.03, 0.03, 0.035], 'k')
  }
  for (let k = 0; k < 12; k += h.rich > 1 ? 1 : 3) hand(k / 12, r * (k % 3 ? 0.72 : 0.62), r * 0.8, r * (k % 3 ? 0.018 : 0.035), 0.08)
  hand(hour / 12, -r * 0.1, r * 0.46, r * 0.05, 0.092)
  hand(hour % 1, -r * 0.12, r * 0.68, r * 0.032, 0.1)
}
/** A long cloth down a wall, its foot cut in two tails. */
export function banner(h: House, f: Frame, u: number, top: number, half: number, long: number, c = h.look.accent) {
  const s = as(h.put, 'trim', 'cloth')
  const wood = as(h.put, 'trim', 'wood')
  bar(wood, f, u - half - 0.08, u + half + 0.08, top, top + 0.05, 0.02, 0.09, h.look.wood)
  for (const m of [-1, 1]) bar(wood, f, u + m * half * 0.7 - 0.02, u + m * half * 0.7 + 0.02, top, top + 0.04, -0.02, 0.05, h.look.wood)
  const y1 = top + 0.01
  const [a, b, e] = [y1 - long, y1 - long * 0.84, 0.03]
  plate(s, f, [[u - half, y1], [u - half, a], [u, b], [u, y1]], e, 0.055, c) // prettier-ignore
  plate(s, f, [[u, y1], [u, b], [u + half, a], [u + half, y1]], e, 0.055, dark(c, 0.92)) // prettier-ignore
  const m = y1 - long * 0.36
  const g = h.look.flower
  plate(s, f, [[u, m - half * 0.62], [u + half * 0.5, m], [u, m + half * 0.62], [u - half * 0.5, m]], 0.05, 0.068, g, 'k') // prettier-ignore
}
/** A small flag on a pole, blown to one side; the pole's foot at `p`. */
export function pennant(h: House, p: V3, high: number, long: number, c = h.look.accent, turn = 0.35) {
  stick(as(h.put, 'trim', 'wood'), p, [p[0], p[1] + high, p[2]], 0.022, h.look.wood)
  const f: Frame = { o: p, u: [Math.cos(turn), 0, -Math.sin(turn)], n: [Math.sin(turn), 0, Math.cos(turn)] }
  const [y, w] = [high - 0.05, long * 0.52]
  // (two folds, so it is not a board)
  const q = (t: number, d: number): [V3, V3] => [at(f, 0.015 + long * t, y - w * 0.12 * t, d), at(f, 0.015 + long * t, y - w * (1 - t * 0.55), d)]
  const l = [q(0, 0), q(0.35, 0.07), q(0.7, -0.05), q(1, 0.03)]
  for (let k = 0; k < 3; k++) {
    const [[a, b], [e, g]] = [l[k], l[k + 1]]
    const tone = dark(c, [1, 0.86, 1.05][k])
    for (const [r, m] of [[[b, g, e, a], 1], [[a, e, g, b], 0.9]] as [V3[], number][]) sheet2(h, r, dark(tone, m)) // prettier-ignore
  }
}
const sheet2 = (h: House, pts: V3[], c: V3) => {
  const s = as(h.put, 'trim', 'cloth')
  const i = pts.map((p) => s.vertex(...p, c, 0))
  for (const k of i) s.s[k] = 0
  s.tri(i[0], i[1], i[2])
  s.tri(i[0], i[2], i[3])
}
