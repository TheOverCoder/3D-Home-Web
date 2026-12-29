import type { Matter } from '../../../src/lib/sculpt/matter'
import type { V3 } from '../../../src/lib/sculpt'
import { hex, mixed, type Bench, type Finish } from './bench'
import { circle, curve, cutRect, pipe, plank, plankAt, post, rod, steps, sweep, turned } from './form'
import type { Ask, Kind } from './kinds'
import type { Design, Shade } from './looks'
import { vessel } from './small'

// Lamps: on a foot, on a table, from the ceiling, on a wall. What gives light is a part of its own (`glow`), so a room
// can dim it. A hanging one stands on its shade here (its foot at 0); its `hang` mark is where the ceiling takes it.

type P2 = [number, number]
const warm = (D: Design, k = 0.18, of: Matter = 'cloth'): Finish => ({ of, is: 'glow', c: mixed(hex('#ffe0a6'), D.second.c, k) })
const HOT: Finish = { is: 'glow', of: 'none', c: hex('#ffd98a') }

/** A shade with its rim at y, r round and h high. */
export function shade(b: Bench, D: Design, kind: Shade, [x, y, z]: V3, r: number, h: number) {
  const n = b.seg(18)
  const at = { at: [x, y, z] as V3 }
  const go = (p: P2[], f: Finish, more = {}) => b.put(turned(p.map(([q, t]) => [q * r, t * h]), n), f, { ...at, ...more }) // prettier-ignore
  const trim: Finish = D.look.id === 'royal' || D.look.id === 'deco' || D.look.id === 'classic' ? D.metal : { ...D.accent, c2: undefined }
  if (kind === 'cone' || kind === 'drum' || kind === 'bell') {
    const top = kind === 'cone' ? 0.5 : kind === 'drum' ? 0.86 : 0.36
    const mid: P2[] = kind === 'bell' ? [[0.74, 0.3], [0.52, 0.66]] : [[1 + (top - 1) * 0.5, 0.5]] // prettier-ignore
    go([[0, 0.07], [0.94, 0.07], [0.97, 0], [1, 0.012], ...mid, [top, 0.99], [top * 0.9, 1], [0, 0.96]], warm(D)) // prettier-ignore
    go([[0.985, -0.006], [1.015, 0.004], [1.0 + (mid[0][0] - 1) * 0.16 + 0.012, 0.075], [0.9, 0.07]], trim, { plain: true }) // prettier-ignore
    go([[top * 0.9, 0.955], [top + 0.022, 0.955], [top + 0.012, 1.01], [top * 0.9, 1.012]], trim, { plain: true }) // prettier-ignore
  } else if (kind === 'dome') {
    const f: Finish = D.look.id === 'industrial' || D.look.id === 'rustic' ? { is: 'glaze', c: hex(D.look.id === 'industrial' ? '#4d5a58' : D.plan.paint) } : { is: 'glaze', c: D.accent.c }
    go([[0.93, 0.05], [1, 0], [0.985, 0.2], [0.86, 0.5], [0.6, 0.78], [0.3, 0.92], [0.14, 0.94], [0.13, 1.05], [0, 1.06]], f, { plain: true }) // prettier-ignore
    go([[0, 0.0], [0.4, 0.01], [0.9, 0.04], [0.9, 0.07], [0, 0.08]], HOT) // prettier-ignore
  } else if (kind === 'globe') {
    go(steps(-1, 1, b.fine ? 9 : 7).map((t): P2 => [Math.sqrt(Math.max(0, 1 - t * t)), 0.5 + t * 0.5]), warm(D, 0.05, 'glass')) // prettier-ignore
    go([[0.3, 0.955], [0.32, 0.985], [0.2, 1.03], [0, 1.04]], D.metal) // prettier-ignore
  } else if (kind === 'paper') {
    const k = b.fine ? 13 : 9
    go(steps(0, 1, k).map((t, i): P2 => [(0.34 + 0.66 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2))) * (i % 2 ? 1 : 0.945), t]), warm(D, 0.04, 'paper')) // prettier-ignore
    for (const t of [0, 1]) go([[0.33, t - 0.02], [0.37, t - 0.012], [0.37, t + 0.012], [0.33, t + 0.02]], D.dark) // prettier-ignore
  } else if (kind === 'cage') {
    go([[0, 0.12], [0.2, 0.17], [0.34, 0.36], [0.3, 0.54], [0.15, 0.72], [0.14, 0.8]], HOT) // prettier-ignore
    go([[0.2, 0.74], [0.22, 0.78], [0.22, 1], [0.1, 1.04], [0, 1.05]], D.metal) // prettier-ignore
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2
      const p = ([q, t]: P2): V3 => [x + Math.cos(a) * q * r, y + t * h, z + Math.sin(a) * q * r]
      b.put(pipe(([[0.18, 0.92], [0.7, 0.66], [0.96, 0.32], [0.62, 0.02]] as P2[]).map(p), 0.0045, 4, 2), D.metal) // prettier-ignore
    }
    for (const [q, t] of [[0.96, 0.32], [0.63, 0.02]]) b.put(sweep(circle(q * r, 14).map(([p, s]): V3 => [x + p, y + t * h, z + s]), () => circle(0.005, 4), { ring: true, round: true }), D.metal) // prettier-ignore
  } else {
    // a woven bell, the light seen from under it
    const p: P2[] = [[0.92, 0.04], [1, 0], [0.99, 0.18], [0.92, 0.36], [0.78, 0.55], [0.58, 0.73], [0.34, 0.88], [0.12, 0.97], [0, 0.98]] // prettier-ignore
    const s = turned(p.map(([q, t]) => [q * r, t * h]), n) // prettier-ignore
    // (its rings start after the disc that closes it)
    for (let k = n; k < s.count; k++) s.m[k] = (Math.floor(k / n) + (k % n)) % 2 ? 0.86 : 0
    b.put(s, D.straw, { ...at, plain: true })
    go([[0, -0.01], [0.5, 0], [0.9, 0.03], [0.9, 0.06], [0, 0.07]], HOT) // prettier-ignore
  }
}
/** A shade's height for its width. */
const highOf = (k: Shade, r: number) => r * { cone: 1.35, drum: 1.15, bell: 1.3, dome: 1.0, globe: 2, paper: 1.9, cage: 1.9, basket: 1.25 }[k]

function floorLamp(b: Bench, D: Design, a: Ask) {
  const h = a.h
  let kind = D.shade
  const id = D.look.id
  const r = a.w / 2
  const f = D.frame.is === 'metal' ? D.metal : id === 'royal' || id === 'deco' || id === 'modern' ? D.metal : D.leg
  if (id === 'japanese' || (kind === 'paper' && b.d.of('andon').yes(0.5))) {
    // a lantern of paper on four feet
    const w = Math.min(0.15, r * 0.85)
    const tall = Math.min(1.15, h * 0.72)
    const wood = D.frame.is === 'metal' ? D.dark : D.wood
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.put(post(x * w, z * w, 0, tall, 0.0115, 0.0115), wood, { up: true })
    const n = Math.max(2, Math.round(tall / 0.24))
    b.put(plankAt(0, (tall + 0.14) / 2, 0, w - 0.004, (tall - 0.18) / 2, w - 0.004, 0), warm(D, 0.02, 'paper'))
    for (let k = 0; k <= n; k++) {
      const y = 0.14 + ((tall - 0.18) * k) / n
      const e = k === 0 || k === n ? 0.012 : 0.0055
      for (const s of [-1, 1]) {
        b.put(plankAt(0, y, s * w, w, e, e * 0.8, 0), wood)
        b.put(plankAt(s * w, y, 0, e * 0.8, e, w, 0), wood)
      }
    }
    b.mark('light', [0, tall * 0.55, 0]).solid(-w, w, 0, tall, -w, w)
    return
  }
  if (id === 'modern' || (id === 'sixties' && b.d.of('arc').yes(0.35))) {
    // an arc from a heavy foot, its shade out over a chair
    const reach = 0.62
    b.put(turned([[0.15, 0], [0.152, 0.03], [0.14, 0.042], [0.02, 0.046]], b.seg(18)), D.stone, { at: [-reach * 0.5, 0, 0] }) // prettier-ignore
    const top = h - 0.02
    b.put(pipe(curve([[-reach * 0.5, 0.03, 0], [-reach * 0.52, h * 0.55, 0], [-reach * 0.36, h * 0.88, 0], [0, top, 0], [reach * 0.36, h * 0.93, 0], [reach * 0.5, h * 0.8, 0]], 3), 0.0095, 6), f) // prettier-ignore
    const k = kind === 'globe' || kind === 'paper' ? 'globe' : 'dome'
    const q = 0.14
    const sh = highOf(k, q)
    shade(b, D, k, [reach * 0.5, h * 0.8 - sh + 0.004, 0], q, sh)
    b.mark('light', [reach * 0.5, h * 0.8 - sh / 2, 0]).solid(-reach * 0.5 - 0.15, -reach * 0.5 + 0.15, 0, 0.3, -0.15, 0.15)
    return
  }
  if (kind === 'cage') kind = 'dome'
  if (kind === 'basket' && r < 0.18) kind = 'cone'
  const q = kind === 'globe' ? r * 0.72 : r
  const sh = Math.min(highOf(kind, q), h * 0.3)
  const y = h - sh - 0.02
  const tripod = id === 'scandi' || id === 'sixties' || id === 'industrial' || id === 'play' || (id === 'bamboo' && b.d.of('tripod').yes())
  if (tripod) {
    const o = Math.max(0.22, r * 1.05)
    const hub = y - 0.05
    for (let k = 0; k < 3; k++) {
      const t = (k / 3) * Math.PI * 2 + 0.5
      b.put(rod([Math.sin(t) * o, 0, Math.cos(t) * o], [Math.sin(t) * 0.012, hub, Math.cos(t) * 0.012], 0.0095 * D.thick + 0.002, { seg: b.seg(7), to: 0.014 }), f, { up: true })
    }
    b.put(turned([[0.026, hub - 0.03], [0.034, hub - 0.018], [0.034, hub + 0.014], [0.012, hub + 0.024], [0.01, h - 0.02], [0.016, h - 0.012], [0, h]], b.seg(9)), D.metal) // prettier-ignore
    if (id === 'sixties') b.put(turned([[o * 0.6, -0.01], [o * 0.6 + 0.012, 0], [o * 0.6, 0.012]], b.seg(16)), D.wood, { at: [0, hub * 0.4, 0] }) // prettier-ignore
    b.solid(-o * 0.7, o * 0.7, 0, h, -o * 0.7, o * 0.7)
  } else {
    const foot = 0.15
    if (id === 'deco' || id === 'mediterranean' || id === 'bamboo') {
      b.put(turned([[foot, 0], [foot, 0.016], [foot * 0.8, 0.022], [foot * 0.76, 0.036], [0.02, 0.046], [0.013, 0.07], [0.0125, h - 0.02], [0.018, h - 0.012], [0, h]], b.seg(16)), f, { up: true }) // prettier-ignore
      if (id === 'bamboo') for (const t of [0.2, 0.42, 0.62]) b.put(turned([[0.012, -0.006], [0.017, 0], [0.012, 0.006]], 7), f, { up: true, at: [0, h * t, 0], tone: 0.78 }) // prettier-ignore
    } else {
      // a turned post on a foot of its own
      b.put(turned([[foot, 0], [foot * 1.02, 0.012], [foot * 0.86, 0.028], [0.05, 0.05], [0.026, 0.08], [0.036, 0.12], [0.02, 0.17], [0.024, h * 0.32], [0.016, h * 0.46], [0.034, h * 0.49], [0.015, h * 0.52], [0.022, h * 0.6], [0.012, y - 0.02], [0.03, y + 0.004], [0.01, y + 0.02], [0.01, h - 0.02], [0.017, h - 0.012], [0, h]], b.seg(12)), f, { up: true }) // prettier-ignore
    }
    b.solid(-foot, foot, 0, h, -foot, foot)
  }
  shade(b, D, kind, [0, y, 0], q, sh)
  // a chain to pull
  b.put(rod([q * 0.45, y - 0.1, 0], [q * 0.45, y + sh * 0.09, 0], 0.002, { seg: 4 }), D.metal)
  b.put(turned([[0, -0.012], [0.007, 0], [0, 0.01]], 6), D.metal, { at: [q * 0.45, y - 0.105, 0] }) // prettier-ignore
  b.mark('light', [0, y + sh / 2, 0])
}
function tableLamp(b: Bench, D: Design, a: Ask) {
  const h = a.h
  const id = D.look.id
  const kind: Shade = D.shade === 'cage' ? 'dome' : D.shade === 'basket' && b.d.of('cone').yes(0.4) ? 'cone' : D.shade
  const r = a.w / 2
  if (kind === 'globe' || kind === 'paper') {
    // a ball on a small foot
    const q = Math.min(r * 0.95, h * 0.36)
    const y = h - highOf(kind, q)
    b.put(turned([[q * 0.62, 0], [q * 0.62, 0.012], [q * 0.4, 0.024], [q * 0.34, y + 0.006], [q * 0.4, y + 0.02]], b.seg(14)), id === 'modern' ? D.stone : D.frame.is === 'metal' ? D.metal : D.wood, { up: true }) // prettier-ignore
    shade(b, D, kind, [0, y, 0], q, h - y)
    b.mark('light', [0, (y + h) / 2, 0])
    return
  }
  const sh = Math.min(highOf(kind, r), h * 0.5)
  const y = h - sh - 0.012
  const body = b.d.of('body')
  if (id === 'industrial' || id === 'sixties' || id === 'japanese') {
    // an arm on a foot
    b.put(turned([[r * 0.7, 0], [r * 0.7, 0.014], [0.018, 0.024], [0.009, 0.05], [0.009, h - 0.02], [0.014, h - 0.01], [0, h]], b.seg(14)), id === 'sixties' ? D.wood : D.metal, { up: true }) // prettier-ignore
  } else {
    const f: Finish = id === 'royal' || id === 'deco' ? D.metal : { is: 'glaze', c: hex(body.pick([D.plan.cloth, D.plan.accent, '#efe8da', D.plan.paint])) }
    b.put(turned([[r * 0.42, 0], [r * 0.42, 0.012], [r * 0.3, 0.02], [0, 0.021]], b.seg(12)), D.wood, { up: true }) // prettier-ignore
    vessel(b, y * 0.86, body.pick(['belly', 'drop', 'jar', 'round']), f, { at: [0, 0.018, 0], seg: 12, wide: Math.min(1, (r * 0.62) / (y * 0.4)) })
    b.put(turned([[0.02, y * 0.8], [0.021, y * 0.9], [0.0085, y * 0.93], [0.0085, h - 0.02], [0.014, h - 0.01], [0, h]], 8), D.metal) // prettier-ignore
  }
  shade(b, D, kind, [0, y, 0], r, sh)
  b.mark('light', [0, y + sh / 2, 0]).solid(-r, r, 0, h, -r, r)
}
function pendant(b: Bench, D: Design, a: Ask) {
  const r = a.w / 2
  const kind = D.shade
  const sh = highOf(kind, r)
  const h = Math.max(a.h, sh + 0.12)
  const low = kind === 'bell' || kind === 'cone' || kind === 'drum' ? 0.006 * sh : kind === 'basket' ? 0.01 * sh : kind === 'paper' ? 0.02 * sh : kind === 'cage' ? 0.005 - 0.02 * sh : 0
  shade(b, D, kind, [0, low, 0], r, sh)
  b.put(rod([0, sh * 0.9, 0], [0, h - 0.01, 0], 0.0045, { seg: 5 }), D.dark)
  b.put(turned([[0.012, sh * 0.98 + low], [0.022, sh * 0.995 + low], [0.02, sh * 1.02 + low + 0.03], [0.005, sh * 1.02 + low + 0.045]], 9), D.metal) // prettier-ignore
  b.put(turned([[0.008, h - 0.045], [0.05, h - 0.014], [0.054, h], [0, h]], b.seg(12)), D.metal) // prettier-ignore
  b.mark('hang', [0, h, 0]).mark('light', [0, sh / 2, 0])
}
/** Arms round a middle, a candle or a small shade on each; or a wheel of wood on chains. */
function chandelier(b: Bench, D: Design, a: Ask) {
  const r = a.w / 2
  const h = a.h
  const wheel = ['rustic', 'industrial', 'mediterranean', 'japanese', 'bamboo', 'scandi', 'play'].includes(D.look.id)
  const n = Math.round(4 + r * 4)
  const y = 0.03
  const pale: Finish = { is: 'glaze', c: hex('#f4eee2') }
  const candle = (p: V3) => {
    b.put(turned([[0.012, -0.012], [0.03, 0], [0.032, 0.008], [0.012, 0.01]], b.seg(8)), D.metal, { at: p }) // prettier-ignore
    b.put(rod([p[0], p[1], p[2]], [p[0], p[1] + 0.075, p[2]], 0.0095, { seg: 6 }), pale)
    b.put(turned([[0.004, 0.07], [0.013, 0.088], [0.008, 0.108], [0, 0.128]], 6), HOT, { at: p }) // prettier-ignore
  }
  if (wheel) {
    const k = b.seg(18)
    const f = D.look.id === 'industrial' ? D.dark : D.wood
    b.put(sweep(circle(r, k).map(([p, q]): V3 => [p, y, q]), () => cutRect(0.014, 0.03, 0.004), { ring: true }), f) // prettier-ignore
    for (const t of [0, Math.PI / 2]) b.put(plankAt(0, y, 0, r - 0.004, 0.011, 0.016, 0.003), f, { turn: [0, t, 0] })
    for (let i = 0; i < 4; i++) {
      const t = (i / 4) * Math.PI * 2 + Math.PI / 4
      b.put(rod([Math.cos(t) * r, y + 0.02, Math.sin(t) * r], [0, h - 0.13, 0], 0.0045, { seg: 4 }), D.metal)
    }
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n) * Math.PI * 2
      candle([Math.cos(t) * r * 0.985, y + 0.04, Math.sin(t) * r * 0.985])
    }
    b.put(turned([[0.012, h - 0.15], [0.026, h - 0.13], [0.012, h - 0.11], [0.006, h - 0.1], [0.006, h - 0.03], [0.05, h - 0.012], [0.054, h], [0, h]], b.seg(10)), D.metal) // prettier-ignore
  } else {
    const m = D.metal
    const y1 = 0.16
    b.put(turned([[0, 0], [0.02, 0.014], [0.026, 0.034], [0.012, 0.052], [0.05, 0.09], [0.058, 0.12], [0.024, 0.17], [0.018, 0.24], [0.034, 0.28], [0.012, 0.32], [0.007, 0.36], [0.007, h - 0.03], [0.052, h - 0.012], [0.056, h], [0, h]], b.seg(10)), m) // prettier-ignore
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2
      const go = (q: number, v: number): V3 => [Math.cos(t) * q, v, Math.sin(t) * q]
      b.put(pipe(curve([go(0.02, 0.13), go(r * 0.38, 0.045), go(r * 0.8, 0.07), go(r * 0.94, y1), go(r * 0.94, y1 + 0.02)], 2), 0.0068, 5), m) // prettier-ignore
      candle(go(r * 0.94, y1 + 0.025))
      if (D.look.id !== 'modern') {
        // drops of glass under the arms
        b.put(turned([[0, -0.052], [0.0115, -0.03], [0.004, -0.004], [0, 0.004]], 5), D.glass, { at: go(r * 0.94, y1 + 0.013 - 0.012) }) // prettier-ignore
        b.put(turned([[0, -0.044], [0.01, -0.026], [0.003, -0.002], [0, 0.006]], 5), D.glass, { at: go(r * 0.5, 0.045) }) // prettier-ignore
      }
    }
  }
  b.mark('hang', [0, h, 0]).mark('light', [0, 0.16, 0])
}
function sconce(b: Bench, D: Design, a: Ask) {
  const h = a.h
  const r = a.w / 2
  const z = a.d - r
  let kind = D.shade
  if (kind === 'basket' || kind === 'paper') kind = 'globe'
  const q = kind === 'globe' ? r * 0.85 : r
  const sh = Math.min(highOf(kind, q), h * 0.62)
  const y = h - sh
  b.put(turned([[0.045, 0], [0.045, 0.006], [0.03, 0.014], [0, 0.016]], b.seg(12)), D.metal, { at: [0, 0.06, 0], turn: [Math.PI / 2, 0, 0], scale: [1, 1, 1.35] }) // prettier-ignore
  b.put(pipe(curve([[0, 0.06, 0.008], [0, 0.03, z * 0.5], [0, 0.035, z * 0.94], [0, y * 0.7 + 0.03, z], [0, y + sh * 0.12, z]], 2), 0.0068, 6), D.metal) // prettier-ignore
  shade(b, D, kind, [0, y, z], q, sh)
  b.put(plank(-0.006, 0.006, 0, 0.03, 0.001, 0.009, 0), D.metal)
  b.mark('wall', [0, 0, 0], { turn: 0 }).mark('light', [0, y + sh / 2, z])
}

export const LIGHTS: Kind[] = [
  { id: 'floorlamp', label: 'מנורה עומדת', group: 'lights', layer: 'floor', w: [0.3, 0.38, 0.48], d: [0.3, 0.38, 0.48], h: [1.35, 1.55, 1.78], rows: ['shade', 'wood', 'metal'], weight: 1.3, make: floorLamp }, // prettier-ignore
  { id: 'tablelamp', label: 'מנורת שולחן', group: 'lights', layer: 'top', w: [0.2, 0.27, 0.36], d: [0.2, 0.27, 0.36], h: [0.34, 0.45, 0.58], rows: ['shade', 'wood', 'metal'], weight: 1.1, make: tableLamp }, // prettier-ignore
  { id: 'pendant', label: 'מנורה תלויה', group: 'lights', layer: 'ceiling', w: [0.28, 0.42, 0.6], d: [0.28, 0.42, 0.6], h: [0.6, 0.85, 1.2], rows: ['shade', 'metal'], weight: 1.1, make: pendant }, // prettier-ignore
  { id: 'chandelier', label: 'נברשת', group: 'lights', layer: 'ceiling', w: [0.55, 0.75, 1.0], d: [0.55, 0.75, 1.0], h: [0.6, 0.8, 1.05], rows: ['wood', 'metal'], weight: 0.8, make: chandelier }, // prettier-ignore
  { id: 'sconce', label: 'מנורת קיר', group: 'lights', layer: 'wall', hang: 1.45, w: [0.14, 0.19, 0.25], d: [0.2, 0.25, 0.32], h: [0.28, 0.36, 0.46], rows: ['shade', 'metal'], weight: 0.6, make: sconce }, // prettier-ignore
]
