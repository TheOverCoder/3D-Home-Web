import { merge, Shape, squircle, loft, tube, type V3 } from '../../../src/lib/sculpt'
import { box, dark, ink, IRON, mixC, type Tool } from './kit'

// What the toilets' queue has in its hands: the booth's own door by its handle, and the roll that ran out.

/** The door's leaf: how far its handle is from its free edge and from the hinges' edge, how high it is over the ground, the
 *  leaf's own height. (../buildings/yard-privy.ts has the real one: 0.72 by 1.74, its handle 8 cm from the edge.) */
export const DOOR = { edge: 0.08, wide: 0.62, handle: 0.96, low: 0.05, high: 1.76 }
/** A heart cut in a board, as wide as 0.16 `by`: its face at `z`, its sides back into the wood. */
function heart(x: number, y: number, z: number, by: number, c: V3): Shape {
  const h = new Shape()
  const mid = h.vertex(x, y, z, c)
  const n = 18
  const ring = (at: number) =>
    Array.from({ length: n }, (_, k) => {
      const t = (k / n) * Math.PI * 2
      return h.vertex(x + 0.083 * by * Math.sin(t) ** 3, y + 0.0052 * by * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)), at, c)
    })
  const [front, back] = [ring(z), ring(0)]
  // (the way round that faces out on either side of the leaf)
  const face = (q: number, r: number, s: number) => (z > 0 ? h.tri(q, r, s) : h.tri(q, s, r))
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n
    face(mid, front[j], front[k])
    face(front[k], front[j], back[j])
    face(front[k], back[j], back[k])
  }
  return h
}

export const TOILET: Record<string, Tool> = {
  boothdoor: [
    'דלת של שירותים',
    ['לב', 'צבועה'],
    (o) => {
      // (the leaf goes on from the handle the way the palm looks, which stays level: so a thing that hangs is turned right
      // however the arm comes to it. Both its faces are the same: a left hand has it the other way round)
      const c = o.style ? o.main : o.wood
      const { edge, wide, handle, low, high } = DOOR
      const [x0, x1, t] = [-edge, wide - edge, 0.014]
      const n = 5
      const w = (x1 - x0) / n
      const boards = Array.from({ length: n }, (_, k) => box(w - 0.003, high - low, 2 * t, dark(c, 0.9 + 0.06 * ((k * 2) % 3)), 14).place([x0 + w * (k + 0.5), low, 0]))
      const rails = [0.3, 1.2].flatMap((y) => [1, -1].map((s) => box(wide - 0.06, 0.1, 0.016, dark(c, 0.8), 14).place([(x0 + x1) / 2, y, s * (t + 0.005)])))
      const mid = (x0 + x1) / 2
      const hearts = ([1, -1] as const).flatMap((s) => [heart(mid, 1.48, s * (t + 0.003), 1.25, dark(c, 0.55)), heart(mid, 1.48, s * (t + 0.005), 1, [0.03, 0.025, 0.02])])
      const bar = ([1, -1] as const).map(
        (s) =>
        tube([[0, handle - 0.1, s * t], [0, handle - 0.085, s * (t + 0.05)], [0, handle + 0.085, s * (t + 0.05)], [0, handle + 0.1, s * t]], 0.009, { seg: 7, steps: 3 }).fill(IRON), // prettier-ignore
      )
      const all = [...boards, ...rails, ...hearts, ...bar]
      for (const q of all) q.place([0, 0, 0], [0, -Math.PI / 2, 0])
      return { parts: [...boards, ...rails, ...hearts], metal: [merge(...bar)], grip: { at: [t + 0.05, handle, 0], along: [0, 1, 0], out: [0, 0, 1], palm: true }, hangs: true }
    },
  ],
  emptyroll: [
    'גליל נייר ריק',
    ['חלק', 'עם שארית'],
    (o) => {
      // a tube of card, held round its lower half, and the last bit of paper that is stuck to it
      const b = o.big
      const [r, h] = [0.029 * b, 0.135 * b]
      const card: V3 = mixC(ink('#b98f62'), [1, 1, 1], 0.08)
      const wall = tube([[0, 0, 0], [0, h, 0]], r, { seg: 18, steps: 1, round: [0.001, 0.001] }).fill(card) // prettier-ignore
      const hole = [0, h].map((y, k) => tube([[0, y - 0.0012, 0], [0, y + 0.0012, 0]], r * 0.86, { seg: 18, steps: 1 }).fill(dark(card, k ? 0.3 : 0.4))) // prettier-ignore
      const long = (o.style ? 0.16 : 0.11) * b
      const bit = loft(
        [0, 0.3, 0.7, 1].map((k) => ({ c: [r + 0.001 + 0.012 * k * k * b, h * 0.66 - long * k, 0.004 * Math.sin(k * 5)] as V3, rx: 0.0012, ry: 0.036 * b * (k === 1 ? 0.8 : 1) })),
        { seg: 12, steps: 2, up: [1, 0, 0], caps: [true, true], shape: (a) => squircle(a, 6) },
      ).fill([0.98, 0.97, 0.94])
      return { parts: [wall, ...hole, bit], grip: { at: [0, h * 0.24, 0], along: [0, 1, 0], out: [0, 0, 1] } }
    },
  ],
}
