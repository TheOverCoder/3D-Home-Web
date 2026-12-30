import { type V3 } from '../../../src/lib/sculpt'
import { hex, lit, mixed, type Bench, type Finish } from './bench'
import { curve, pipe, plankAt, rod, steps, turned } from './form'
import type { Ask, Kind } from './kinds'
import type { Design } from './looks'

// What stands by whoever smokes: an ashtray on a foot, a water pipe; and a plain piece of wall for whoever leans on one and
// has no house by. No room is given any of them by itself (`weight: 0`).

type P2 = [number, number]
const EMBER: V3 = [1.25, 0.2, 0.02]
const glaze = (h: string): Finish => ({ is: 'glaze', c: hex(h) })
const ash: Finish = { is: 'stone', of: 'none', c: hex('#b4afa6') }

/** An ashtray on a foot, as high as a hand that hangs a little bent: sand or ash in it, and a stub or two. */
function ashtray(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('ashtray')
  const [r, h] = [a.w / 2, a.h]
  const f: Finish = d.pick([D.metal, D.dark, D.glaze, { ...D.metal, c: hex(d.pick(['#2f3b36', '#7c2f2a', '#8f979c'])) }])
  const foot = r * d.in(1.0, 1.2)
  const slim = d.in(0.008, 0.013)
  b.put(turned([[0, 0], [foot, 0], [foot, 0.008], [foot * 0.6, 0.018], [slim * 1.6, 0.032], [slim, 0.06]], b.seg(18)), f) // prettier-ignore
  const knob = d.yes(0.5) ? h * d.in(0.45, 0.6) : 0
  b.put(turned([[slim, 0.055], ...(knob ? ([[slim, knob - 0.02], [slim * 2.1, knob], [slim, knob + 0.02]] as P2[]) : []), [slim, h - 0.05], [slim * 2.2, h - 0.036]], b.seg(10)), f) // prettier-ignore
  // the dish: out, over its rim, and down inside
  const floor = h - 0.024
  b.put(turned([[0, h - 0.038], [r * 0.6, h - 0.038], [r * 0.92, h - 0.022], [r, h - 0.002], [r * 0.97, h], [r * 0.9, h - 0.003], [r * 0.8, floor], [0, floor]], b.seg(20)), f) // prettier-ignore
  b.put(
    turned(
      [
        [0, floor + 0.0035],
        [r * 0.5, floor + 0.003],
        [r * 0.79, floor - 0.001],
      ],
      b.seg(14),
    ),
    ash,
  )
  for (let k = 0, n = 1 + Math.floor(d.in(0, 2.99)); k < n; k++) {
    const [t, s] = [d.in(0, 6.28), r * d.in(0.1, 0.5)]
    const [x, z] = [Math.cos(t) * s, Math.sin(t) * s]
    const [u, w] = [Math.cos(t * 2.3) * 0.012, Math.sin(t * 2.3) * 0.012]
    b.put(rod([x - u, floor + 0.007, z - w], [x + u * 0.2, floor + 0.007, z + w * 0.2], 0.0042, { seg: 6 }), glaze('#c98d4b'))
    b.put(rod([x + u * 0.2, floor + 0.007, z + w * 0.2], [x + u, floor + 0.0095, z + w], 0.0044, { seg: 6 }), glaze('#efeae0'))
  }
  b.mark('top', [0, floor, 0], { room: [r * 0.7, r * 0.7] })
  b.solid(-r, r, 0, h, -r, r)
}

/** A water pipe: a glass vase with water in it, a turned stem, a tray, and coals on its clay bowl. Its hose is drawn by
 *  whoever has its other end (lab/people/engine/hands.ts), from the mark `hang`. */
function waterpipe(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('waterpipe')
  const [h, r] = [a.h, a.w / 2]
  const c = hex(d.pick(['#2f6f8f', '#7c2f4a', '#2f7a5c', '#5b4a86', '#a8612c', '#2c4f7c']))
  const metal: Finish = d.yes(0.6) ? { ...D.metal, c: hex('#c79a45') } : { ...D.metal, c: hex('#a9b0b4') }
  const vase = h * d.in(0.36, 0.42)
  const belly = d.in(0.24, 0.42)
  const glass: Finish = { is: 'glaze', of: 'glass', c }
  b.put(turned([[0, 0], [r * 0.72, 0], [r * 0.78, 0.012], [r, vase * belly], [r * 0.72, vase * 0.66], [r * 0.3, vase * 0.88], [r * 0.34, vase]], b.seg(20)), glass, { shade: (_x, y) => (y < vase * 0.5 ? 0.82 : 1.2) }) // prettier-ignore
  // (a gold line or two round it)
  for (const t of [0.5, 0.94]) {
    const q = t < 0.6 ? r * 0.9 : r * 0.33
    b.put(
      turned(
        [
          [q * 0.98, vase * t - 0.004],
          [q * 1.05, vase * t],
          [q * 0.98, vase * t + 0.004],
        ],
        b.seg(18),
      ),
      metal,
    )
  }
  const s = 0.012
  const [low, top] = [vase - 0.004, h - 0.075]
  const beads = steps(0, 1, 5).flatMap((t, k): P2[] => [[s * (k % 2 ? 1.0 : 1.5), low + (top - low) * (t * 0.92 + 0.02)], [s * (k % 2 ? 1.9 : 0.9), low + (top - low) * (t * 0.92 + 0.07)]]) // prettier-ignore
  b.put(turned([[r * 0.36, low], [r * 0.34, low + 0.014], ...beads, [s, top]], b.seg(12)), metal) // prettier-ignore
  b.put(turned([[0, top - 0.004], [r * 0.62, top], [r * 0.82, top + 0.01], [r * 0.8, top + 0.013], [r * 0.6, top + 0.005], [0, top + 0.003]], b.seg(18)), metal) // prettier-ignore
  const clay = d.pick(['#a65a38', '#7a4630', '#c9b295'])
  b.put(turned([[0.01, top], [0.013, top + 0.02], [0.03, top + 0.04], [0.033, top + 0.056], [0.027, top + 0.058], [0, top + 0.055]], b.seg(14)), glaze(clay)) // prettier-ignore
  for (let k = 0; k < 3; k++) {
    const t = (k / 3) * 6.28 + 0.4
    const at: V3 = [Math.cos(t) * 0.013, top + 0.064, Math.sin(t) * 0.013]
    b.put(plankAt(0, 0, 0, 0.0095, 0.006, 0.0095, 0.002), { is: 'glow', of: 'none', c: k ? mixed(EMBER, [0.6, 0.55, 0.5], 0.35) : EMBER }, { at, turn: [0, t, 0] })
  }
  // where the hose goes in
  const port = low + 0.03
  b.put(
    pipe(
      curve([
        [0, port, 0],
        [0, port + 0.012, 0.03],
        [0, port + 0.022, 0.056],
      ]),
      0.0075,
      7,
    ),
    metal,
  )
  b.mark('hang', [0, port + 0.022, 0.056])
  b.solid(-r, r, 0, h, -r, r)
}

/** A plain piece of wall that stands by itself: plastered, painted low down, or of planks, as its look has walls. */
function wall(b: Bench, D: Design, a: Ask) {
  const d = b.d.of('wall')
  const [hx, hz, h] = [a.w / 2, a.d / 2, a.h]
  const how = d.pick(['plaster', 'two', 'planks', 'bricks'])
  const c = D.wall
  const paint = (q: V3): Finish => ({ is: 'paint', of: 'plaster', c: q })
  const wide = (y0: number, y1: number, z: number, f: Finish, e = 0.004) => b.put(plankAt(0, (y0 + y1) / 2, 0, hx, (y1 - y0) / 2, z, e), f)
  if (how === 'bricks') {
    wide(0, h, hz - 0.006, paint(lit(c, 0.78)))
    const [n, m] = [Math.round(h / 0.15), Math.round((hx * 2) / 0.3)]
    const [bh, bw] = [h / n, (hx * 2) / m]
    const own = hex(d.pick(['#a5583f', '#b9775a', '#cfc3ae', '#9a9288']))
    for (let i = 0; i < n; i++)
      for (let k = 0; k < m + (i % 2); k++) {
        const x0 = Math.max(-hx, -hx + (k - (i % 2) / 2) * bw) + 0.006
        const x1 = Math.min(hx, -hx + (k + 1 - (i % 2) / 2) * bw) - 0.006
        b.put(plankAt((x0 + x1) / 2, (i + 0.5) * bh, hz - 0.006, (x1 - x0) / 2, bh / 2 - 0.006, 0.006, 0), { is: 'stone', c: lit(own, d.in(0.86, 1.1)) })
      }
  } else if (how === 'planks') {
    const n = Math.round((hx * 2) / 0.17)
    wide(0, h, hz - 0.012, { ...D.wood, c: lit(D.wood.c, 0.6) })
    for (let k = 0; k < n; k++) b.put(plankAt(-hx + ((k + 0.5) * hx * 2) / n, h / 2, hz - 0.012, hx / n - 0.003, h / 2, 0.012, 0.003), D.frame, { up: true })
  } else {
    wide(0, h, hz, paint(c))
    if (how === 'two') wide(0, 0.95, hz + 0.0012, paint(mixed(c, D.accent.c, 0.55)))
  }
  wide(0, 0.09, hz + 0.004, { is: 'stone', c: lit(c, 0.6) })
  b.solid(-hx, hx, 0, h, -hz, hz)
}

export const SMOKE: Kind[] = [
  { id: 'ashtray', label: 'מאפרה', group: 'life', layer: 'floor', w: [0.15, 0.18, 0.22], d: [0.15, 0.18, 0.22], h: [0.68, 0.74, 0.8], rows: ['metal'], weight: 0, make: ashtray }, // prettier-ignore
  { id: 'waterpipe', label: 'נרגילה', group: 'life', layer: 'floor', w: [0.19, 0.22, 0.26], d: [0.19, 0.22, 0.26], h: [0.58, 0.7, 0.82], rows: ['metal'], weight: 0, make: waterpipe }, // prettier-ignore
  { id: 'wall', label: 'קטע קיר', group: 'walls', layer: 'floor', w: [1.4, 1.8, 2.4], d: [0.12, 0.14, 0.18], h: [2.1, 2.3, 2.5], rows: ['wood', 'paint'], weight: 0, make: wall }, // prettier-ignore
]
