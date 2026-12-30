import { blob, Shape, spin, type V3 } from '../../../src/lib/sculpt'
import { box, dark, ink, mixC, walls, type Tool } from './kit'

// What two have between them: a board of chess in the middle of a game, and one piece of it in the hand.

const [PALE, DEEP] = [ink('#ead9b6'), ink('#4b2f22')]
/** a piece, turned: its half widths and heights, by how tall it is */
const turned = (h: number, r: number, c: V3) =>
  spin([[0, 0], [r, 0], [r, h * 0.1], [r * 0.62, h * 0.2], [r * 0.42, h * 0.34], [r * 0.36, h * 0.6], [r * 0.66, h * 0.66], [r * 0.4, h * 0.71], [r * 0.56, h * 0.84], [r * 0.34, h * 0.97], [0, h]], 12).fill(c) // prettier-ignore

/** the same on the board, where a piece is a finger's width: as few sides as it needs */
const small = (h: number, r: number, c: V3) => spin([[0, 0], [r, 0], [r * 0.95, h * 0.12], [r * 0.4, h * 0.34], [r * 0.36, h * 0.62], [r * 0.62, h * 0.8], [0, h]], 7).fill(c) // prettier-ignore

export const TOGETHER: Record<string, Tool> = {
  chesspiece: [
    'כלי שחמט',
    ['לבן', 'שחור'],
    (o) => {
      const [h, r] = [0.092 * o.big, 0.019 * o.big]
      const c = o.style ? DEEP : PALE
      const parts = [
        turned(h, r, c),
        blob(r * 0.34, 1)
          .fill(c)
          .place([0, h * 1.03, 0]),
      ]
      return { parts, thick: r * 1.1, grip: { at: [0, h * 0.72, 0], along: [0, 1, 0], out: [0, 0, 1], pinch: true } }
    },
  ],
  chessboard: [
    'לוח שחמט',
    ['אגוז', 'ירוק'],
    (o, d) => {
      const s = 0.044 * o.big
      const [light, deep] = [PALE, o.style ? ink('#4d7355') : ink('#8a5a37')]
      const squares = new Shape()
      const parts = [box(s * 9, 0.018, s * 9, dark(o.style ? ink('#7a5236') : deep, 0.7), 7), squares]
      const flat = (x: number, z: number, half: number, y: number, c: V3) =>
        // prettier-ignore
        walls(squares, [0.01, y].map((h) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => squares.vertex(x + p * half, h, z + q * half, c)).reverse()))
      flat(0, 0, s * 4, 0.0195, light)
      for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) if ((x + z) % 2 === 0) flat((x - 3.5) * s, (z - 3.5) * s, s / 2, 0.0205, deep)
      // (a game half played: fewer of them, nearer to the middle)
      const put = (x: number, z: number, h: number, c: V3) => parts.push(small(h, s * 0.36, c).place([(x - 3.5) * s, 0.02, (z - 3.5) * s]))
      for (const [side, c] of [
        [0, PALE],
        [1, mixC(DEEP, [0.1, 0.08, 0.08], 0.4)],
      ] as const)
        // prettier-ignore
        for (let k = 0; k < 9; k++) {
          const z = k < 4 ? 0 : 1 + (k % 3 === 0 ? 1 : 0)
          put((k * 3 + side) % 8, side ? 7 - z : z, k < 2 ? 0.07 : k < 4 ? 0.06 : 0.042, c)
        }
      return { parts, both: s * 9, hangs: true, grip: { at: [0, 0.009, -s * 0.5 + d.in(0, 0.001)], along: [0, 1, 0], out: [0, 0, 1] } }
    },
  ],
}
