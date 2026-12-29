import type { V3 } from '../../../src/lib/sculpt'
import type { Dice } from '../base/dice'
import type { Values } from '../base/rows'
import { bench, clump, LEAF_DARK, LEAF_LIGHT, outline, pot, ring, steps, type DoorLook } from './dress'
import { disc } from './fronts'
import { banner, bring, clock, pennant } from './guest'
import type { Built, House } from './house'
import { as, at, bar, boxAt, dark, face, facing, mix, moved, plate, stick, turned, WHITE, type Frame, type P2 } from './mesh'
import { doorOf, gates, IRON, num, raise, raiseWith, roofPlan, start, txt, volume, yes, type RoofLook, mode } from './raise'
import { picnic } from './yard-home'
import { coverFace, coverLook, slab } from './roof'
import { arc } from './walls'
import { crown, hoop, Y } from './yard-kit'
import { lamp as postLamp } from './yard-town'
import { fountain, well } from './yard-water'

// Buildings a village has one of: its castle, the house round a court, the station, the fire house, the workshop.

/** Teeth along the top of a wall that goes on past its roof. */
export function teeth(h: House, b: Built, high = 0.45) {
  const y = b.top + (b.roof.parapet ?? 0) - 0.02
  const cap = dark(h.look.stone, 1.05)
  b.upperSides.forEach((s, w) => {
    const hh = b.n ? (s.half * (b.hw - b.taper)) / b.hw : s.half
    const f = moved(s.f, 0, 0, -b.taper)
    const one = (u0: number, u1: number) => {
      const p = at(f, (u0 + u1) / 2, 0, 0.12)
      if (h.inside(b, p[0], y + high * 0.5, p[2])) return
      bar(h.put.wall, f, u0, u1, y, y + high, -0.22, 0.0, b.wall, '', 1)
      if (h.thrift < 4) bar(h.put.stone, f, u0 - 0.03, u1 + 0.03, y + high - 0.01, y + high + 0.07, -0.25, 0.04, cap, '', 0.3)
    }
    if (b.n) return void (w % 2 === 0 && one(-hh * 0.94, hh * 0.94))
    // (the two walls at the sides leave the corners to the front and the back)
    const [a, z] = w % 2 ? [-hh + 0.62, hh - 0.62] : [-hh, hh]
    const n = Math.max(1, Math.round((z - a) / (h.thrift < 4 ? 1.05 : 1.35)))
    const wide = h.thrift < 4 ? 0.52 : 0.62
    for (let k = 0; k <= n; k++) one(a + ((z - a - wide) * k) / n, a + ((z - a - wide) * k) / n + wide)
  })
}

export function castle(v: Values, d: Dice, thrift: number): House {
  const h = start(v, d, thrift)
  const { look, put } = h
  const m = yes(v, 'mirror') ? -1 : 1
  const [hw, hd] = [num(v, 'wide') / 2, num(v, 'deep') / 2]
  const [floors, fh, base] = [num(v, 'floors'), num(v, 'high') + 0.15, Math.min(0.3, num(v, 'base'))]
  const hats = txt(v, 'roof') !== 'flat'
  const plan = txt(v, 'plan')
  const flat: RoofLook = { kind: 'parapet', parapet: 0.42, over: 0, ends: [0, 0] }
  const hat: RoofLook = hats ? { kind: 'cone', slope: d.in(1.7, 2.3), over: 0.24, ends: [0, 0], flare: yes(v, 'flare') } : flat
  const keep = h.add(volume(h, { hw, hd, base, floors, fh, open: 'few' }, flat))
  const r = Math.min(1.5, Math.max(1.0, hw * 0.3))
  const tower = (id: string, x: number, z: number, q: number, more: number, less: number) =>
    h.add(volume(h, { id, x, z, hw: q, hd: q, n: 10, base, floors: floors + more, fh, less: fh * less, open: 'all', wall: mix(look.wall, look.upper, 0.35) }, hat))
  const [X, Z] = [hw - 0.12, hd - 0.12]
  const towers: Built[] = []
  if (plan === 'turret') {
    towers.push(tower('big', m * (hw - 0.3), hd - 0.3, r * 1.3, 2, 0.5), tower('small', -m * X, -Z, r * 0.9, 1, 0.55))
  } else {
    towers.push(tower('left', -X, Z, r, 1, m > 0 ? 0.5 : 0.15), tower('right', X, Z, r, 1, m > 0 ? 0.15 : 0.5))
    if (plan === 'pair') towers.push(tower('far', -X, -Z, r, 1, 0.35), tower('end', X, -Z, r, 2, 0.7))
  }
  // the gate stands out before the wall, between the towers
  const gw = Math.min(1.7, plan === 'turret' ? hw * 0.6 : hw - r - 0.25)
  const gate = h.add(volume(h, { id: 'gate', x: plan === 'turret' ? -m * hw * 0.22 : 0, z: hd + 0.1, hw: gw, hd: 0.65, base, floors: Math.max(1, floors - 1), fh, less: floors > 1 ? -0.55 : 0.35, open: 'few', door: { ...doorOf(v), at: 0, kind: 'double', w: 1.6, h: 2.35, arch: 1 } }, flat)) // prettier-ignore
  raise(h, v)
  for (const b of h.list) {
    h.course(b, b.sides, b.top - 0.12, 0.17, 0.085, look.stone, 'stone')
    if (b.roof.parapet) teeth(h, b, b === gate ? 0.36 : 0.45)
  }
  // a flag on each tower, and on the keep
  for (const b of towers) {
    const y = b.roof.parapet ? b.top : b.shape.top + b.shape.spec.thick - 0.1
    if (b.roof.parapet) pennant(h, [b.x, y, b.z], 2, 0.85, look.accent, m * 0.35)
    else {
      turned(put.trim, b.x, b.z, [[0.1, y - 0.04], [0.05, y + 0.12], [0.1, y + 0.19], [0, y + 0.28]], 6, look.flower, { foot: true }) // prettier-ignore
      pennant(h, [b.x, y + 0.15, b.z], 0.95, 0.7, look.accent, m * 0.35)
    }
  }
  const g = gate.sides[0].f
  const cut = gate.cuts.find((c) => c.o.kind === 'door')!
  // the bridge that is let down before it, on its two chains
  const [bw, long] = [cut.o.u1 - cut.o.u0 + 0.3, 1.9]
  const y = base + 0.02
  const deck: Frame = { ...g, o: at(g, 0, 0, 0.02), u: g.n, n: [-g.u[0], 0, -g.u[2]] }
  const n = 5
  for (let k = 0; k < n; k++) {
    const [a, b] = [-bw / 2 + (bw * k) / n, -bw / 2 + (bw * (k + 1)) / n - 0.02]
    plate(as(put, 'trim', 'wood'), deck, [[0, Math.max(0, y - 0.09)], [long, 0], [long, 0.07], [0, y]], a, b, dark(look.wood, [1, 0.86, 1.1, 0.92, 1.04][k])) // prettier-ignore
  }
  for (const e of [-1, 1]) {
    const top = Math.min(gate.top - 0.35, cut.o.v1 + 0.2)
    stick(as(put, 'trim', 'iron'), at(g, e * (bw / 2 - 0.08), top, -0.03), at(g, e * (bw / 2 - 0.08), 0.06, long - 0.15), 0.02, IRON)
    disc(h, g, e * (bw / 2 - 0.08), top, 0.08, 0, 0.05, IRON)
  }
  h.marks.push({ kind: 'door', at: at(g, 0, 0, long + 0.4), turn: 0, room: [bw / 2, 0.4] })
  // long cloths on the wall at its two sides
  const f = keep.sides[0].f
  for (const e of [-1, 1]) {
    const u = gate.x + e * (gw + 0.42)
    const top = keep.top - 0.42
    if (!h.covered(keep, keep.sides[0], u - 0.3, u + 0.3, top - 1.6, top) && !keep.cuts.some((c) => c.side === 0 && c.o.u1 > u - 0.35 && c.o.u0 < u + 0.35 && c.o.v1 > top - 1.7))
      banner(h, f, u, top, 0.27, 1.6)
  }
  if (gate.top - cut.o.v1 > 1.2) banner(h, g, 0, gate.top - 0.2, 0.26, Math.min(1.1, gate.top - cut.o.v1 - 0.35))
  h.yard(keep, num(v, 'yard') * 0.7, txt(v, 'climb') as 'none', num(v, 'grown'), h.rich > 1 ? 190 : 110)
  return h
}

/** Four wings round a court; an arch under the gate's room leads in. */
export function court(v: Values, d: Dice, thrift: number): House {
  const h = start(v, d, thrift)
  const { look, put } = h
  const m = yes(v, 'mirror') ? -1 : 1
  const [W, D, t] = [num(v, 'wide') / 2, num(v, 'deep') / 2 + 0.7, 1.55]
  const [floors, fh, base] = [Math.min(2, num(v, 'floors')), num(v, 'high'), Math.min(0.2, num(v, 'base'))]
  const roof = roofPlan(v, look, t, base + fh)
  const flat = ['flat', 'parapet', 'dome'].includes(roof.kind)
  const low = { ...roof, turn: 0 }
  const second = txt(v, 'second') !== 'same'
  const of = (o: Partial<Built>, r = {}) => h.add(volume(h, { hw: t, hd: t, base, fh, open: 'all', from: second ? 1 : 0, ...o }, { ...low, ...r }))
  const back = of({ z: -D + t, hw: W, floors, door: { ...doorOf(v), at: 0 } })
  const g = 1.15
  const end: [number, number] = [roof.ends[0], 0]
  of({ id: 'left', x: -(W - t), hd: D - t, less: 0.16 }, { turn: 1, ends: [0, 0] })
  of({ id: 'right', x: W - t, hd: D - t, less: 0.16 }, { turn: 1, ends: [0, 0] })
  // before the court: two rooms with one over the arch, two with a tower over it, or a high wall with a gate
  const gate = txt(v, 'gate')
  const w2 = gate === 'wall' ? 0.26 : t
  const front = gate === 'wall' ? { hd: w2, fh: 2.5, open: 'none' as const } : {}
  const top = gate === 'wall' ? { kind: 'parapet' as const } : {}
  const one = of({ id: 'one', x: -(W + g) / 2, z: D - w2, hw: (W - g) / 2, ...front }, { ends: end, ...top })
  of({ id: 'two', x: (W + g) / 2, z: D - w2, hw: (W - g) / 2, ...front }, { ends: [...end].reverse(), ...top })
  const foot = base + 2.45
  const tall = gate === 'wall' ? { fh: 0.34, open: 'none' as const } : gate === 'tower' ? { fh: 2.2, floors: 2 } : { fh: 2.1 }
  const room = of(
    { id: 'room', z: D - w2, hw: g + 0.34, hd: w2 + 0.16, foot, base: foot, ...tall, less: 0, from: second ? -1 : 0, wall: second ? look.upper : look.wall },
    { turn: flat || gate === 'wall' ? 0 : 1, ...(gate === 'tower' && !flat ? { kind: 'hip' as const, slope: 0.9 } : {}) },
  )
  raise(h, v)
  // the arch: the two corners over it, front and back, and a ring of stones
  const o = { u0: -g, u1: g, v0: 0, v1: foot - 0.12, arch: g * 0.62 }
  const pts = arc(o)
  for (const w of [0, 2]) {
    const f: Frame = { ...room.sides[w].f, o: [0, 0, D - w2 + (w ? -w2 : w2)] }
    for (const s of [-1, 1]) {
      const u = s * (g + 0.02)
      const [mid, low]: P2[] = [[0, foot + 0.01], [u, o.v1 - o.arch]] // prettier-ignore
      const fan: P2[] = s > 0 ? [mid, ...pts.slice(4), low] : [low, ...pts.slice(0, 5), mid]
      // (from its outer top corner; its top and its side are in the walls)
      const [d0, d1] = [-Math.min(0.36, w2 * 0.95), -0.004]
      const c: P2 = [u, foot + 0.01]
      const rim = [...fan, c]
      for (let k = 0; k < rim.length; k++) {
        const [a, b] = [rim[k], rim[(k + 1) % rim.length]]
        if (k + 1 < fan.length) {
          face(put.wall, [at(f, ...c, d1), at(f, ...a, d1), at(f, ...b, d1)], look.wall, 1)
          face(put.wall, [at(f, ...c, d0), at(f, ...b, d0), at(f, ...a, d0)], look.wall, 1)
        }
        face(put.wall, [at(f, ...a, d1), at(f, ...a, d0), at(f, ...b, d0), at(f, ...b, d1)], dark(look.wall, 0.8), 0.6)
      }
    }
    if (!w) ring(put.stone, f, outline(o, 0.22, 0), outline(o, 0, 0), -0.05, 0.07, look.stone, 0.3, true)
  }
  h.threshold(back, yes(v, 'lamp'), h.wall === 'logs')
  const eye = txt(v, 'eye') as 'win'
  if (!flat) for (const b of h.list) if ((b === room && !gate.startsWith('t') && gate !== 'wall') || (b.id === 'main' && floors > 1)) h.gableEye(b, eye)
  if (flat) h.course(room, room.sides, room.top + 0.1, 0.1, 0.05, look.stone, 'stone')
  for (let k = 0; k < Math.max(1, num(v, 'chimneys')); k++) if (!flat) h.chimney(back, (k ? 1 : -1) * m * 0.7, 0.28, 2)
  // in the court: water, a tree or pots
  const [cz, wide] = [0, W - 2 * t]
  const what = d.of('court').pick(['well', 'fountain', 'tree', 'pots'], [2, 3, 2, 1])
  if (wide > 0.9 && what !== 'pots' && thrift < 5) {
    if (what === 'well') bring(h, [m * wide * 0.35, 0, cz], 0.3, (y) => well(y, 1, 'stone'), { fine: 0.45, k: 0.85 })
    else if (what === 'fountain') bring(h, [0, 0, cz], 0, (y) => fountain(y, 2), { fine: 0.4, k: 0.72 })
    else orange(h, [m * wide * 0.4, 0, cz], 1.05, d)
  }
  for (const s of [-1, 1]) pot(h, [s * (wide - 0.35), 0, D - 2 * t - 0.4], 1, s > 0 ? 1 : 0)
  for (const s of [-1, 1]) pot(h, [s * (g + 0.55), 0, D + 0.38], 1.1, 1)
  h.yard(one, num(v, 'yard') * 0.6, txt(v, 'climb') as 'none', num(v, 'grown'), 120)
  h.marks.push({ kind: 'door', at: [0, 0, D + 0.7], turn: 0, room: [g, 0.4] })
  return h
}
/** A small round-headed tree, its fruit in it. */
function orange(h: House, p: V3, k: number, d: Dice) {
  bring(h, p, 0, (y) => {
    const s = y.put.wood
    stick(s, [0, -0.01, 0], [0.04, 1.6 * k, 0.02], 0.085 * k, [0.16, 0.1, 0.06], true, 0.055 * k)
    for (const a of [0.4, 2.4, 4.5]) stick(s, [0.03, 1.2 * k, 0.02], [Math.sin(a) * 0.5 * k, 1.85 * k, Math.cos(a) * 0.5 * k], 0.04 * k, [0.16, 0.1, 0.06], true, 0.02)
    for (const [x, q, z, r] of [[0, 2.15, 0, 0.85], [0.45, 1.85, 0.2, 0.55], [-0.4, 1.9, -0.25, 0.6]]) leafy(y, [x * k, q * k, z * k], r * k, d) // prettier-ignore
    turned(y.put.stone, 0, 0, [[0.62, 0], [0.62, 0.14], [0.5, 0.14], [0.48, 0.06], [0, 0.07]], 10, (i) => (i > 2 ? [0.07, 0.045, 0.025] : h.look.stone), { surf: 0.6 }) // prettier-ignore
  })
}
/** A cloud of leaves: a dark heart, and leaves out of it. */
export const leafy = (y: Y, p: V3, r: number, d: Dice, dense = 95) => crown(y, p, r, d, dense * (0.4 + y.fine * 0.6), 0.44 * (mode.far ? 1.8 : 1))

/** A roof on posts along a front, laced at its edge: a station's. */
function canopy(h: House, f: Frame, u0: number, u1: number, y: number, out: number, deck: number) {
  const { put, look } = h
  const s = put.trim
  const fall = 0.42
  const edge = at(f, 0, y - fall, out)
  const pts: V3[] = [at(f, u0, edge[1], out), at(f, u1, edge[1], out), at(f, u1, y, -0.02), at(f, u0, y, -0.02)]
  const q = coverLook('metal', mix(look.roof, look.trim, 0.12), 1)
  slab(put.roof, [pts], 0.07, dark(look.trim, 0.85), look.trim, q.color, 1)
  coverFace(put.roof, pts, 0.07, { ...q, wide: 0.7 }, h.d.of('canopy'), () => false)
  // its edge hangs down in teeth
  const n = Math.max(6, Math.round((u1 - u0) / (h.rich > 1 ? 0.24 : 0.36)))
  const w = (u1 - u0) / n
  bar(s, f, u0, u1, y - fall - 0.06, y - fall + 0.07, out - 0.02, out + 0.03, look.trim)
  for (let k = 0; k < n; k++) plate(s, f, [[u0 + (k + 0.5) * w, y - fall - 0.24], [u0 + (k + 0.94) * w, y - fall - 0.13], [u0 + (k + 0.94) * w, y - fall - 0.05], [u0 + (k + 0.06) * w, y - fall - 0.05], [u0 + (k + 0.06) * w, y - fall - 0.13]], out - 0.012, out + 0.016, k % 2 ? look.trim : look.accent) // prettier-ignore
  const c = look.accent
  const posts = Math.max(2, Math.round((u1 - u0) / 2.6) + 1)
  const line = out - 0.35
  const head = y - (fall * line) / out - 0.02
  bar(s, f, u0 + 0.1, u1 - 0.1, head - 0.13, head + 0.02, line - 0.05, line + 0.05, c)
  for (let k = 0; k < posts; k++) {
    const u = u0 + 0.3 + ((u1 - u0 - 0.6) * k) / (posts - 1)
    const p = at(f, u, 0, line)
    turned(s, p[0], p[2], [[0.13, deck - 0.02], [0.13, deck + 0.12], [0.07, deck + 0.2], [0.055, head - 0.45], [0.09, head - 0.36], [0.055, head - 0.28], [0.06, head - 0.08]], 6, c, { foot: true, top: true }) // prettier-ignore
    for (const e of [-1, 1]) {
      if ((k === 0 && e < 0) || (k === posts - 1 && e > 0)) continue
      stick(s, at(f, u, head - 0.6, line), at(f, u + e * 0.55, head - 0.08, line), 0.028, c)
      if (h.rich > 1) hoop(s, at(f, u + e * 0.17, head - 0.22, line), 0.1, 0.014, c, f.n, 8)
    }
    stick(s, at(f, u, head - 0.55, line), at(f, u, y - 0.12, 0.3), 0.022, c)
  }
}

export function station(v: Values, d: Dice, thrift: number): House {
  const h = start(v, d, thrift)
  const { look, put } = h
  const m = yes(v, 'mirror') ? -1 : 1
  const [hw, hd] = [num(v, 'wide') / 2, num(v, 'deep') / 2]
  const [floors, fh, base] = [Math.min(2, num(v, 'floors')), Math.max(2.9, num(v, 'high')), 0.46]
  const roof = roofPlan(v, look, hd, base + floors * fh)
  const second = txt(v, 'second') !== 'same'
  const flat = ['flat', 'parapet', 'dome'].includes(roof.kind)
  const main = h.add(volume(h, { hw, hd, base, floors, fh, open: 'all', from: second ? 1 : 0, door: { ...doorOf(v), at: 0, w: 1.3 } }, { ...roof, turn: 0 }))
  // the middle goes up to a gable with the clock in it
  const bay = h.add(volume(h, { id: 'bay', z: 0.06, hw: Math.min(1.7, hw * 0.4), hd: hd + 0.06, base, floors: floors + 1, less: fh * (floors > 1 ? 0.62 : 0.4), fh, open: 'none', from: second ? 1 : 0, door: undefined }, { ...roof, kind: flat ? 'parapet' : 'gable', parapet: 0.4, turn: flat ? 0 : 1, slope: Math.max(0.8, roof.slope), ends: [0.3, 0.3] })) // prettier-ignore
  main.door = undefined
  bay.door = { ...doorOf(v), at: 0, w: 1.3 }
  const far = 2.5
  const top = base + fh + 0.02
  // (the roof over the platform is known before the windows are let in)
  raiseWith(h, v, () => {
    for (const b of [main, bay]) b.cuts = b.cuts.filter((c) => c.side !== 0 || c.o.v1 < top - 0.5 || c.o.v0 > top + 0.15)
  })
  const f = bay.sides[0].f
  const [p0, p1] = [-hw - 0.5, hw + 0.5]
  // the platform, its pale edge, the way down
  const z0 = hd
  boxAt(put.stone, p0, p1, 0, base - 0.003, z0 - 0.02, z0 + far, dark(look.stone, 0.92), 'b', 0.8)
  boxAt(as(put, 'trim', 'stone'), p0 - 0.03, p1 + 0.03, base - 0.06, base + 0.005, z0 + far - 0.3, z0 + far + 0.05, mix(look.stone, WHITE, 0.55))
  canopy(h, { o: [0, 0, hd + 0.1], u: [1, 0, 0], n: [0, 0, 1] }, -hw + 0.05, hw - 0.05, top + 0.1, far - 0.45, base)
  clock(h, f, 0, bay.top - (flat ? 0.55 : 0.16), Math.min(0.5, bay.hw * 0.36))
  // the track: its bed, its sleepers, two rails, and boards to walk over it
  const tz = z0 + far + 1.05
  const [a, b] = [p0 - 0.7, p1 + 0.7]
  plate(put.stone, { o: [0, 0, tz], u: [0, 0, 1], n: [-1, 0, 0] }, [[-0.95, 0], [0.95, 0], [0.75, 0.1], [-0.75, 0.1]], a, b, dark(look.stone, 0.62), '', 1) // prettier-ignore
  const n = Math.round((b - a) / 0.72)
  for (let k = 0; k < n; k++) {
    const x = a + ((b - a) * (k + 0.5)) / n
    boxAt(as(put, 'trim', 'wood'), x - 0.11, x + 0.11, 0.08, 0.17, tz - 0.68, tz + 0.68, dark(look.wood, d.in(0.5, 0.75)), 'b')
  }
  for (const e of [-0.42, 0.42]) boxAt(as(put, 'trim', 'iron'), a, b, 0.16, 0.26, tz + e - 0.035, tz + e + 0.035, [0.2, 0.19, 0.18])
  // a stop of two posts and a beam where it ends
  const x = m > 0 ? b - 0.15 : a + 0.15
  for (const e of [-0.42, 0.42]) stick(as(put, 'trim', 'wood'), [x, 0, tz + e], [x, 0.95, tz + e], 0.07, dark(look.wood, 0.8))
  boxAt(put.trim, x - 0.09, x + 0.09, 0.68, 0.98, tz - 0.72, tz + 0.72, look.accent)
  for (const e of [-0.42, 0.42]) turned(as(put, 'trim', 'iron'), x - m * 0.14, tz + e, [[0.1, 0.75], [0.1, 0.9]], 7, IRON, { top: true, foot: true }) // prettier-ignore
  const cw = 0.75
  for (const [q, w] of [[tz, 0.35], [tz - 0.78, 0.29], [tz + 0.78, 0.29]]) boxAt(as(put, 'trim', 'wood'), -cw, cw, 0.02, 0.245, q - w, q + w, dark(look.wood, 1.05)) // prettier-ignore
  steps(put.stone, { o: [0, 0, z0 + far + 0.04], u: [1, 0, 0], n: [0, 0, 1] }, 0, 0.7, base * 0.6, 0, look.stone, 0.6, 0.14)
  boxAt(put.stone, -cw, cw, 0, 0.12, tz + 1.05, tz + 1.4, look.stone, 'b', 0.6)
  h.marks.push({ kind: 'door', at: [0, 0, tz + 1.9], turn: 0, room: [0.7, 0.4] })
  // on the platform: benches, lamps, cases on a cart
  const g: Frame = moved(main.sides[0].f, 0, base - 0.01)
  for (const s of [-1, 1]) if (hw - bay.hw > 1.4) bench(h, g, s * ((hw + bay.hw) / 2), 0.06)
  if (num(v, 'yard') > 0.25) cases(h, [m * (hw - 0.45), base - 0.005, z0 + far - 0.85], -m * 0.3)
  if (yes(v, 'lamp')) bring(h, [-m * (hw + 0.15), base - 0.01, z0 + far - 0.55], 0, (y) => postLamp(y, 1), { fine: 0.4, full: 0.2, k: 0.95 })
  signal(h, [-m * (hw + 0.9), 0, tz + 1.15], m)
  const eye = txt(v, 'eye') as 'win'
  if (!flat) h.gableEye(main, eye)
  for (let k = 0; k < Math.max(1, num(v, 'chimneys')); k++) if (!flat) h.chimney(main, (k ? 1 : -1) * m * 0.85, 0.28, 2)
  return h
}
/** Trunks and cases on a little cart. */
function cases(h: House, p: V3, turn: number) {
  const { put, look } = h
  const f = facing(p[0], p[2], turn, p[1])
  const s = as(put, 'trim', 'cloth')
  bar(as(put, 'trim', 'wood'), f, -0.55, 0.5, 0.2, 0.26, -0.3, 0.3, look.wood)
  for (const u of [-0.38, 0.34]) for (const e of [-0.3, 0.26]) turnedX(h, at(f, u, 0.13, e), f, 0.13, 0.04)
  stick(as(put, 'trim', 'iron'), at(f, -0.52, 0.23, 0), at(f, -0.86, 0.85, 0), 0.02, IRON)
  const box = (u0: number, u1: number, v0: number, v1: number, e0: number, e1: number, c: V3) => {
    bar(s, f, u0, u1, v0, v1, e0, e1, c)
    for (const u of [u0 + (u1 - u0) * 0.22, u0 + (u1 - u0) * 0.78]) bar(s, f, u - 0.025, u + 0.025, v0 - 0.004, v1 + 0.008, e0 - 0.008, e1 + 0.008, dark(c, 0.55))
  }
  box(-0.5, 0.42, 0.255, 0.6, -0.26, 0.25, look.door)
  box(-0.4, 0.24, 0.597, 0.82, -0.2, 0.2, mix(look.wood, [0.5, 0.28, 0.1], 0.6))
  box(-0.22, 0.12, 0.817, 0.98, -0.13, 0.13, look.accent)
}
/** A small wheel (its axle out of the frame's wall). */
function turnedX(h: House, p: V3, f: Frame, r: number, half: number) {
  const g: Frame = { ...f, o: p }
  plate(as(h.put, 'trim', 'iron'), g, Array.from({ length: 8 }, (_, k): P2 => [Math.cos((k / 8) * Math.PI * 2) * r, Math.sin((k / 8) * Math.PI * 2) * r]), -half, half, IRON) // prettier-ignore
}
/** A signal by the track: an arm up, a light under it. */
function signal(h: House, p: V3, m: number) {
  const s = h.put.trim
  const H = 3.3
  const f: Frame = { o: p, u: [m, 0, 0], n: [0, 0, m] }
  stick(s, [p[0], 0, p[2]], [p[0], H, p[2]], 0.07, [0.8, 0.78, 0.72], true, 0.05)
  turned(s, p[0], p[2], [[0.1, H - 0.02], [0.05, H + 0.12], [0, H + 0.3]], 6, [0.55, 0.05, 0.03], { foot: true }) // prettier-ignore
  const [c, n] = [Math.cos(0.5), Math.sin(0.5)]
  const q = (l: number, w: number): P2 => [l * c - w * n, H - 0.35 + l * n + w * c]
  const arm = (a: number, b: number, col: V3) => plate(s, f, [q(a, -0.1), q(b, -0.12), q(b, 0.12), q(a, 0.1)], 0.04, 0.075, col) // prettier-ignore
  arm(-0.12, 0.66, [0.6, 0.05, 0.03])
  arm(0.66, 0.78, [0.85, 0.82, 0.75])
  arm(0.78, 1.0, [0.6, 0.05, 0.03])
  turned(h.put.glass, p[0], p[2] + 0.12, [[0.075, H - 0.86], [0.075, H - 0.68]], 7, [0.95, 0.5, 0.12], { top: true, foot: true }) // prettier-ignore
  stick(as(h.put, 'trim', 'iron'), [p[0], H - 0.77, p[2]], [p[0], H - 0.77, p[2] + 0.1], 0.05, IRON)
  h.solids.push({ at: [p[0], H / 2, p[2]], half: [0.1, H / 2, 0.1] })
}

export function fire(v: Values, d: Dice, thrift: number): House {
  const h = start(v, d, thrift)
  const { look, put } = h
  const m = yes(v, 'mirror') ? -1 : 1
  const [hw, hd] = [num(v, 'wide') / 2, num(v, 'deep') / 2]
  const [floors, base] = [Math.max(1, Math.min(2, num(v, 'floors'))), 0.05]
  const fh = Math.max(3.15, num(v, 'high'))
  const roof = roofPlan(v, look, hd, base + floors * fh)
  const flat = ['flat', 'parapet', 'dome'].includes(roof.kind)
  const main = h.add(volume(h, { hw, hd, base, floors, fh, less: floors > 1 ? 0.3 : 0, open: 'all' }, { ...roof, turn: 0, parapet: flat ? 0.4 : 0, kind: flat ? 'parapet' : roof.kind }))
  const tw = 1.25
  const tower = h.add(volume(h, { id: 'tower', x: m * (hw + tw - 0.1), z: d.of('tower').yes(0.5) ? hd - tw + 0.25 : -0.1, hw: tw, hd: tw, base, floors: floors + 2, fh: 2.75, less: 0.9, open: 'few', door: { ...doorOf(v), at: 0, kind: 'glass' } }, flat ? { kind: 'parapet', parapet: 0.35, over: 0, ends: [0, 0] } : { kind: 'hip', slope: 0.95, over: 0.35, ends: [0.35, 0.35] })) // prettier-ignore
  // as many doors for engines as its front has room for
  const two = hw > 2.9
  const w = two ? Math.min(2.35, (hw * 2 - 1.3) / 2) : Math.min(2.8, hw * 2 - 1.1)
  const us = two ? [-(w / 2 + 0.24), w / 2 + 0.24] : [0]
  const shift = -m * Math.max(0, hw - (two ? w + 0.24 : w / 2) - 0.75) * 0.35
  const bays = us.map((u) => ({ u: u + shift, w, h: 2.75, kind: 'bay' as DoorLook['kind'] }))
  const red: V3 = mix(look.door, [0.5, 0.03, 0.02], 0.75)
  const was = look.door
  look.door = red
  // (no window where the tower's louvres come)
  raiseWith(h, v, () => {
    gates(main, 0, bays)
    tower.cuts = tower.cuts.filter((c) => c.o.v1 < tower.top - 1.75)
  })
  look.door = was
  const f = main.sides[0].f
  // paving before them, posts between them, a band over them
  boxAt(put.stone, -hw + 0.1, hw - 0.1, 0, 0.045, hd - 0.05, hd + 1.7, mix(look.stone, [0.5, 0.5, 0.5], 0.4), 'b', 0.5)
  for (const q of bays)
    for (const s of [-1, 1]) {
      // prettier-ignore
      const p = at(f, q.u + s * (w / 2 + 0.02), 0, 0.34)
      if (bays.some((o) => o !== q && Math.abs(q.u + s * w * 0.5 - o.u) < w * 0.62) && s > 0) continue
      turned(put.trim, p[0], p[2], [[0.1, 0.03], [0.09, 0.62], [0.05, 0.72], [0, 0.74]], 7, (i) => (i > 1 ? red : [0.82, 0.78, 0.68]), { foot: true }) // prettier-ignore
    }
  const [l, r] = [bays[0].u - w / 2 - 0.2, bays[bays.length - 1].u + w / 2 + 0.2]
  const y = base + Math.min(2.75, fh - 0.24)
  bar(put.trim, f, l, r, y + 0.02, y + 0.13, 0, 0.09, look.trim, 'k')
  // its shield, high over the doors: a flame on it, where no window is
  const clear = (b: Built, u: number, v: number) =>
    Math.abs(u) < b.sides[0].half - 0.42 && !b.cuts.some((c) => c.side === 0 && c.o.u0 - 0.5 < u && c.o.u1 + 0.5 > u && c.o.v0 - 0.6 < v && c.o.v1 + 0.6 > v)
  const v2 = main.top + (flat ? 0.06 : -0.62)
  const free = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6].map((u) => shift + u).find((u) => floors > 1 && clear(main, u, v2))
  const high = [2.3, 2.7, 3.1, 3.5, 3.9].map((q) => tower.top - q).find((q) => q > 2.9 && clear(tower, 0, q))
  if (free !== undefined) shield(h, f, free, v2, 0.34, red)
  else if (high) shield(h, tower.sides[0].f, 0, high, 0.36, red)
  // the tower's open top, where the hoses dry, and its bell
  const t = tower.sides
  const vv = tower.top - 1.35
  t.forEach((s, k) => {
    if (h.covered(tower, s, -0.5, 0.5, vv, vv + 1)) return
    for (const u of [-0.42, 0.42]) {
      const o = { u0: u - 0.3, u1: u + 0.3, v0: vv, v1: vv + 1.05, arch: 0.3, seg: 3 }
      ring(put.trim, s.f, outline(o, 0.08), outline(o), 0, 0.06, look.trim)
      plate(put.trim, s.f, outline(o), 0, 0.012, [0.03, 0.026, 0.024], 'k')
      if (k % 2 === 0 || h.rich > 1) for (let i = 0; i < 4; i++) bar(put.trim, s.f, o.u0, o.u1, vv + 0.06 + i * 0.22, vv + 0.17 + i * 0.22, 0, 0.045, mix(look.trim, look.wood, 0.35), 'k')
    }
  })
  h.course(tower, t, tower.top - 1.62, 0.12, 0.07, look.trim, 'trim')
  h.course(tower, t, tower.top - 0.12, 0.13, 0.08, look.trim, 'trim')
  if (!flat) pennant(h, [tower.x, tower.shape.top - 0.05, tower.z], 1.25, 0.75, red)
  h.threshold(tower, yes(v, 'lamp'), false)
  // the bell by the doors, a hydrant, a ladder on its hooks
  const bu = shift + (two ? 0 : -m * (w / 2 + 0.42))
  bell(h, f, bu, y + (two ? 0.32 : -0.4))
  hydrant(h, [-m * (hw + 0.5), 0, hd + 1.1], red)
  const side = main.sides[m > 0 ? 3 : 1]
  const lv = 1.0
  if (!main.cuts.some((c) => c.side === (m > 0 ? 3 : 1) && c.o.v0 < 1.6)) lying(h, side.f, Math.min(hd - 0.4, 1.9), lv)
  if (!flat) h.gableEye(main, 'round')
  h.yard(tower, num(v, 'yard') * 0.5, txt(v, 'climb') as 'none', num(v, 'grown'), 110)
  return h
}
function shield(h: House, f: Frame, u: number, v: number, r: number, red: V3) {
  const s = h.put.trim
  const out = (k: number): P2[] => [[0, -1.15], [0.62, -0.62], [0.82, 0], [0.82, 0.78], [-0.82, 0.78], [-0.82, 0], [-0.62, -0.62]].map(([x, y]) => [u + x * r * k, v + y * r * k]) // prettier-ignore
  plate(s, f, out(1.16), 0, 0.07, h.look.trim, 'k')
  plate(s, f, out(1), 0.06, 0.09, red, 'k')
  const flame = (k: number, dy: number): P2[] => [[0, -0.62], [0.34, -0.36], [0.4, 0.04], [0.2, 0.3], [0.06, 0.66], [-0.2, 0.22], [-0.4, -0.04], [-0.3, -0.42]].map(([x, y]) => [u + x * r * k, v + (y * k + dy) * r]) // prettier-ignore
  plate(s, f, flame(1.05, 0), 0.085, 0.11, [0.92, 0.55, 0.08], 'k')
  plate(s, f, flame(0.55, -0.24), 0.105, 0.125, [0.95, 0.85, 0.45], 'k')
}
/** A bell under a bracket on a wall. */
function bell(h: House, f: Frame, u: number, v: number) {
  const s = as(h.put, 'trim', 'iron')
  bar(s, f, u - 0.03, u + 0.03, v + 0.22, v + 0.28, 0, 0.34, IRON)
  const p = at(f, u, v, 0.25)
  turned(as(h.put, 'trim', 'brass'), p[0], p[2], [[0.14, v - 0.06], [0.115, v], [0.085, v + 0.13], [0.03, v + 0.19], [0.02, v + 0.24]], 8, [0.62, 0.4, 0.1], { foot: true, top: true }) // prettier-ignore
}
function hydrant(h: House, p: V3, c: V3) {
  const s = as(h.put, 'trim', 'iron')
  turned(s, p[0], p[2], [[0.17, 0], [0.17, 0.06], [0.11, 0.09], [0.11, 0.5], [0.15, 0.52], [0.15, 0.57], [0.1, 0.68], [0.04, 0.73], [0.04, 0.79], [0, 0.8]], 8, (i) => dark(c, i > 3 && i < 6 ? 1.3 : 1), { foot: true }) // prettier-ignore
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1]]) stick(s, [p[0], 0.38, p[2]], [p[0] + x * 0.2, 0.38, p[2] + z * 0.2], 0.05, [0.7, 0.66, 0.55]) // prettier-ignore
  h.solids.push({ at: [p[0], 0.4, p[2]], half: [0.16, 0.4, 0.16] })
}
/** A ladder lying along a wall on two hooks. */
export function lying(h: House, f: Frame, half: number, v: number) {
  const s = as(h.put, 'trim', 'wood')
  const c = mix(h.look.wood, [0.6, 0.4, 0.2], 0.4)
  for (const y of [v, v + 0.4]) stick(s, at(f, -half, y, 0.16), at(f, half, y, 0.16), 0.032, c)
  const n = Math.round((half * 2) / 0.34)
  for (let k = 0; k < n; k++) {
    const u = -half + 0.15 + ((half * 2 - 0.3) * k) / (n - 1)
    stick(s, at(f, u, v, 0.16), at(f, u, v + 0.4, 0.16), 0.018, dark(c, 1.15), false)
  }
  for (const u of [-half * 0.6, half * 0.6]) for (const y of [v - 0.05, v + 0.35]) bar(as(h.put, 'trim', 'iron'), f, u - 0.02, u + 0.02, y - 0.02, y + 0.03, 0, 0.2, IRON, 'k')
}

/** A workshop or a garage: wide doors, a roof in teeth of glass (or a plain one), what lies about it. */
export function works(v: Values, d: Dice, thrift: number): House {
  const h = start(v, d, thrift)
  const { look, put } = h
  const m = yes(v, 'mirror') ? -1 : 1
  const [hw, hd] = [num(v, 'wide') / 2, num(v, 'deep') / 2]
  const fh = Math.max(3, num(v, 'high') + 0.2)
  const base = 0.05
  const saw = ['flat', 'shed', 'dome'].includes(txt(v, 'roof'))
  const face0 = yes(v, 'face')
  const roof = roofPlan(v, look, face0 ? hw : hd, fh)
  const main = h.add(
    volume(
      h,
      { hw, hd, base, fh, open: 'few', door: { ...doorOf(v), at: 0, kind: 'glass', w: 0.92 } },
      saw ? { kind: 'parapet', parapet: 0.12, over: 0, ends: [0, 0] } : { ...roof, turn: face0 ? 1 : 0 },
    ),
  )
  const one = hw < 3.3
  const w = one ? Math.min(2.7, hw * 2 - 2.2) : Math.min(2.6, (hw * 2 - 2.55) / 2)
  const u0 = -m * (hw - w / 2 - 0.4)
  const list = one ? [u0] : [u0, u0 + m * (w + 0.4)]
  main.door!.at = (m * (hw - 0.85)) / hw
  raiseWith(h, v, () => {
    const own = main.cuts.filter((c) => c.o.kind === 'door')
    gates(main, 0, list.map((u) => ({ u, w, h: 2.55, kind: 'roll' as const }))) // prettier-ignore
    for (const c of own) if (!main.cuts.includes(c)) main.cuts.push(c)
  })
  const f = main.sides[0].f
  if (saw) {
    // each tooth: up its slope, then straight down in glass
    const n = Math.max(2, Math.round((hw * 2) / 2.2))
    const [a, q, y, rise] = [-hw + 0.02, (hw * 2 - 0.04) / n, main.top + 0.1, 1.05]
    const long = hd * 2 - 0.04
    for (let k = 0; k < n; k++) {
      const [l, r] = [a + k * q, a + (k + 1) * q]
      const tri: P2[] = m > 0 ? [[l, y], [r, y], [r, y + rise]] : [[l, y], [r, y], [l, y + rise]] // prettier-ignore
      plate(put.wall, f, tri, -long - 0.02, -0.02, main.wall, '', 1)
      // its cover, a little over the wall
      const [p0, p1]: [P2, P2] = m > 0 ? [[l - 0.02, y - 0.01], [r + 0.03, y + rise + 0.01]] : [[r + 0.02, y - 0.01], [l - 0.03, y + rise + 0.01]] // prettier-ignore
      const pts = (m > 0 ? [at(f, ...p0, -long - 0.1), at(f, ...p0, 0.08), at(f, ...p1, 0.08), at(f, ...p1, -long - 0.1)] : [at(f, ...p0, 0.08), at(f, ...p0, -long - 0.1), at(f, ...p1, -long - 0.1), at(f, ...p1, 0.08)]) as V3[] // prettier-ignore
      const c = coverLook('metal', look.roof, 1)
      slab(put.roof, [pts], 0.07, dark(look.trim, 0.8), look.trim, look.roof, 1)
      coverFace(put.roof, pts, 0.07, { ...c, wide: 0.62 }, h.d.of('saw'), () => false)
      const g: Frame = m > 0 ? { o: [r, 0, 0], u: [0, 0, -1], n: [1, 0, 0] } : { o: [l, 0, 0], u: [0, 0, 1], n: [-1, 0, 0] }
      const o = { u0: -long / 2 + 0.18, u1: long / 2 - 0.18, v0: y + 0.2, v1: y + rise - 0.12, arch: 0 }
      const glass = (d0: number) => {
        const s = put.glass
        const i = outline(o).map(([uu, vv], j) => s.vertex(...at(g, uu, vv, d0), j > 1 ? [0.2, 0.19, 0.15] : [0.24, 0.16, 0.07], 0))
        s.tri(i[0], i[1], i[2])
        s.tri(i[0], i[2], i[3])
      }
      glass(0.03)
      ring(put.trim, g, outline(o, 0.07), outline(o), 0, 0.055, look.trim)
      const bars = Math.max(2, Math.round((o.u1 - o.u0) / 0.8))
      for (let i = 1; i < bars; i++) bar(put.trim, g, o.u0 + ((o.u1 - o.u0) * i) / bars - 0.025, o.u0 + ((o.u1 - o.u0) * i) / bars + 0.025, o.v0, o.v1, 0, 0.05, look.trim, 'k')
    }
  } else h.gableEye(main, txt(v, 'eye') === 'none' ? 'round' : (txt(v, 'eye') as 'win'))
  // paving, the sign with a wheel and a spanner, a lamp on an arm over each door
  boxAt(put.stone, -hw + 0.05, hw - 0.05, 0, 0.04, hd - 0.05, hd + 1.4, mix(look.stone, [0.45, 0.45, 0.45], 0.5), 'b', 0.5)
  const y = Math.min(base + 2.55, base + fh - 0.24)
  bar(put.trim, f, Math.min(...list) - w / 2 - 0.14, Math.max(...list) + w / 2 + 0.14, y + 0.02, y + 0.14, 0, 0.08, look.trim, 'k')
  gear(h, f, saw || !face0 ? m * (hw - 0.85) : 0, saw || !face0 ? base + fh - 0.34 : main.top + 0.18, 0.3)
  for (const u of list) if (yes(v, 'lamp') && y + 0.5 < main.top + (face0 && !saw ? 0.6 : 0.1)) armLamp(h, f, u, y + 0.42)
  h.threshold(main, false, false)
  // tyres, an old pump, a drum
  const much = num(v, 'yard')
  if (much > 0.1) tyres(h, [m * (hw + 0.55), 0, hd - 0.4], 3 + Math.round(much * 2), look.accent)
  if (much > 0.3) petrol(h, [-m * (hw * 0.15), 0.035, hd + 1.15], look.accent)
  if (much > 0.5) {
    const c = look.door
    turned(put.trim, m * (hw + 0.5), hd - 1.25, [[0.28, 0], [0.28, 0.3], [0.3, 0.32], [0.28, 0.34], [0.28, 0.58], [0.3, 0.6], [0.28, 0.62], [0.28, 0.88], [0, 0.88]], 10, (i) => dark(c, i % 3 ? 1 : 1.2), { foot: true }) // prettier-ignore
  }
  return h
}
function gear(h: House, f: Frame, u: number, v: number, r: number) {
  const s = h.put.trim
  disc(h, f, u, v, r * 1.25, 0, 0.05, h.look.trim)
  const n = 8
  const pts: P2[] = []
  for (let k = 0; k < n; k++) for (const [t, q] of [[0, 0.78], [0.2, 1], [0.5, 1], [0.7, 0.78]]) pts.push([u + Math.cos(((k + t) / n) * Math.PI * 2) * r * q, v + Math.sin(((k + t) / n) * Math.PI * 2) * r * q]) // prettier-ignore
  // (a fan from its middle: a wheel with teeth does not bulge)
  for (let k = 0; k < pts.length; k++) {
    const q = pts[(k + 1) % pts.length]
    face(s, [at(f, u, v, 0.085), at(f, ...pts[k], 0.085), at(f, ...q, 0.085)], h.look.accent, 0)
    face(s, [at(f, ...pts[k], 0.085), at(f, ...pts[k], 0.045), at(f, ...q, 0.045), at(f, ...q, 0.085)], dark(h.look.accent, 0.8), 0)
  }
  disc(h, f, u, v, r * 0.36, 0.08, 0.1, h.look.trim)
}
function armLamp(h: House, f: Frame, u: number, v: number) {
  const s = as(h.put, 'trim', 'iron')
  stick(s, at(f, u, v, 0), at(f, u, v + 0.16, 0.3), 0.016, IRON)
  stick(s, at(f, u, v + 0.16, 0.3), at(f, u, v + 0.02, 0.5), 0.016, IRON)
  const p = at(f, u, v, 0.52)
  turned(s, p[0], p[2], [[0.17, p[1] - 0.1], [0.06, p[1] + 0.02], [0, p[1] + 0.05]], 8, h.look.accent, { foot: true }) // prettier-ignore
  turned(h.put.glass, p[0], p[2], [[0, p[1] - 0.17], [0.07, p[1] - 0.13], [0.07, p[1] - 0.095]], 6, [0.95, 0.62, 0.25], { top: true }) // prettier-ignore
  h.marks.push({ kind: 'light', at: [p[0], p[1] - 0.15, p[2]] })
}
function tyres(h: House, p: V3, n: number, c: V3) {
  const black: V3 = [0.03, 0.03, 0.033]
  for (let k = 0; k < n; k++) turned(as(h.put, 'trim', 'rubber'), p[0] + (k % 2) * 0.05, p[2] + ((k * 7) % 3) * 0.03, [[0.2, 0.01 + k * 0.2], [0.33, k * 0.2], [0.36, 0.05 + k * 0.2], [0.36, 0.16 + k * 0.2], [0.33, 0.205 + k * 0.2], [0.2, 0.195 + k * 0.2], [0.2, 0.01 + k * 0.2]], 10, k === n - 1 ? mix(black, c, 0.12) : dark(black, 1 + (k % 2) * 0.5)) // prettier-ignore
  h.solids.push({ at: [p[0], n * 0.1, p[2]], half: [0.4, n * 0.1, 0.4] })
}
/** An old petrol pump, its round head lit. */
function petrol(h: House, p: V3, c: V3) {
  const s = as(h.put, 'trim', 'iron')
  boxAt(s, p[0] - 0.27, p[0] + 0.27, p[1] - 0.02, p[1] + 0.12, p[2] - 0.22, p[2] + 0.22, dark(h.look.trim, 0.6))
  boxAt(s, p[0] - 0.21, p[0] + 0.21, p[1] + 0.1, p[1] + 1.32, p[2] - 0.16, p[2] + 0.16, c)
  boxAt(s, p[0] - 0.24, p[0] + 0.24, p[1] + 1.3, p[1] + 1.38, p[2] - 0.19, p[2] + 0.19, h.look.trim)
  const f = facing(p[0], p[2], 0, p[1])
  bar(s, f, -0.14, 0.14, 0.92, 1.2, 0.15, 0.175, [0.85, 0.82, 0.74], 'k')
  bar(s, f, -0.012, 0.09, 1.04, 1.062, 0.17, 0.185, [0.6, 0.05, 0.03], 'k')
  turned(h.put.glass, p[0], p[2], [[0.06, p[1] + 1.37], [0.17, p[1] + 1.46], [0.2, p[1] + 1.6], [0.12, p[1] + 1.76], [0, p[1] + 1.8]], 8, [0.8, 0.62, 0.35], { foot: true }) // prettier-ignore
  const q = (x: number, y: number, z: number): V3 => [p[0] + x, p[1] + y, p[2] + z]
  const l = [q(0.2, 0.95, 0), q(0.36, 0.8, 0.03), q(0.38, 0.45, 0.05), q(0.3, 0.3, 0.04), q(0.245, 0.55, 0.05), q(0.23, 0.85, 0.05)]
  for (let k = 0; k + 1 < l.length; k++) stick(s, l[k], l[k + 1], 0.017, IRON)
  h.solids.push({ at: [p[0], 0.8, p[2]], half: [0.27, 0.8, 0.22] })
}

/** What a school has before it: a clock in its gable, a bell over it, a flag. */
export function schoolYard(h: House, main: Built, front: Built, m: number) {
  const { put, look } = h
  const f = front.sides[0].f
  const gabled = front.shape.spec.kind === 'gable' && front.shape.spec.turn % 2 === 1
  const rise = front.shape.top - front.top
  if (gabled) clock(h, f, 0, front.top + rise * 0.3, Math.min(0.46, rise * 0.24), 7.9)
  const x = main.x - m * (main.hw - 0.2)
  const z = main.z + main.hd + 1.15
  turned(put.stone, x, z, [[0.24, 0], [0.24, 0.12], [0, 0.13]], 8, look.stone, { foot: true, surf: 0.5 }) // prettier-ignore
  pennant(h, [x, 0.1, z], 4.6, 1.15, look.accent, 0.3)
  h.solids.push({ at: [x, 2.3, z], half: [0.12, 2.3, 0.12] })
}

/** What stands before a café: tables under parasols, a board on two legs, and what it sells over its door. */
export function terrace(h: House, main: Built, m: number, doorU: number, board: boolean) {
  const { put, look } = h
  const f = main.sides[0].f
  const wide = main.sides[0].half
  const s = put.trim
  // a floor of its own, planters at its two ends
  const [out, gap] = [3.5, 0.75]
  const run: P2[] = [[-wide - 0.1, doorU - gap], [doorU + gap, wide + 0.1]].filter(([a, b]) => b - a > 1.7) as P2[] // prettier-ignore
  const fine = [0.55, 0.45, 0.4, 0.34, 0.3, 0.3, 0.3][h.thrift]
  for (const [a, b] of run) {
    const n = Math.max(1, Math.min(2, Math.floor((b - a) / 2.3)))
    for (let k = 0; k < n; k++) {
      const u = a + ((b - a) * (k + 0.5)) / n
      bring(h, at(f, u, 0, out * 0.6), 0.4 + k + a, (y) => picnic(y, 3), { fine, full: 0.35, k: 0.86, painted: true, cloth: h.d.of('cloth').pick(['stripes', 'plain']) })
    }
  }
  for (const e of [-1, 1]) {
    const u = e * (wide + 0.05)
    bar(s, f, u - 0.2, u + 0.2, 0, 0.5, 1.35, out - 0.3, mix(look.accent, look.wood, 0.25), 'b')
    bar(s, f, u - 0.23, u + 0.23, 0.47, 0.53, 1.32, out - 0.27, look.trim)
    for (let k = 0; k < 5; k++) clump(as(put, 'trim', 'leaf'), at(f, u + (k % 2 ? 0.05 : -0.05), 0.62, 1.55 + ((out - 2.1) * k) / 4), 0.23, mix(LEAF_DARK, LEAF_LIGHT, 0.2 + (k % 3) * 0.25), 1, 5, k)
    for (let k = 0; k < 4; k++) clump(as(put, 'trim', 'leaf'), at(f, u + (k % 2 ? 0.12 : -0.1), 0.73, 1.64 + ((out - 2.1) * k) / 4), 0.1, k % 2 ? look.flower : mix(look.flower, WHITE, 0.5), 1, 4, k)
    h.solids.push({ at: at(f, u, 0.35, (1.05 + out) / 2), half: [0.22, 0.35, (out - 1.65) / 2] })
  }
  // the board: two leaves leaning on each other
  const g = moved(f, doorU + m * 0.95, 0, 1.75)
  for (const e of [-1, 1]) {
    const q = (u: number, t: number, o: number): V3 => at(g, u, 0.86 * t, e * (0.24 * (1 - t) + o))
    const leaf = (u: number, t0: number, t1: number, o0: number, o1: number, c: V3) => {
      const [a, b] = [o1, o0].map((o) => [q(-u * e, t0, o), q(u * e, t0, o), q(u * e, t1, o), q(-u * e, t1, o)])
      face(s, a, c, 0)
      if (!o0) face(s, [...b].reverse(), c, 0)
      for (let i = 0; i < 4; i++) face(s, [b[i], b[(i + 1) % 4], a[(i + 1) % 4], a[i]], dark(c, 0.9), 0)
    }
    leaf(0.26, 0, 1, 0, 0.03, look.wood)
    leaf(0.21, 0.12, 0.93, 0.025, 0.036, [0.05, 0.075, 0.06])
    for (const [t, w] of [[0.76, 0.12], [0.6, 0.15], [0.46, 0.09], [0.3, 0.13]]) leaf(w, t, t + 0.035, 0.033, 0.042, t > 0.7 ? look.flower : [0.8, 0.78, 0.7]) // prettier-ignore
  }
  // a cup, or a loaf, over it all
  if (!board) return
  const cup = h.d.of('sells').yes(0.55)
  const sign = cup ? cupOn : loafOn
  if (main.floors === 1 && main.shape.spec.turn % 2) return sign(h, f, Math.min(main.top + 0.1, main.shape.top - 0.6), 0.36)
  // (over the awning, on two arms)
  const [v, out2] = [Math.min(main.base + main.fh + 0.62, main.top - 0.5), 0.5]
  for (const u of [-0.16, 0.16]) stick(as(put, 'trim', 'wood'), at(f, doorU + u, v, -0.03), at(f, doorU + u, v, out2 + 0.01), 0.022, dark(look.wood, 0.6))
  sign(h, moved(f, doorU, 0, out2), v, 0.36)
}
function cupOn(h: House, f: Frame, v: number, r: number) {
  const s = h.put.trim
  const c = h.look.accent
  disc(h, f, 0, v, r * 1.18, 0, 0.05, h.look.trim, '')
  plate(s, f, [[-0.42, -0.42], [0.36, -0.42], [0.5, 0.18], [-0.56, 0.18]].map(([x, y]): P2 => [x * r, v + y * r]), 0.045, 0.1, c, 'k') // prettier-ignore
  plate(s, f, [[-0.66, -0.54], [0.6, -0.54], [0.7, -0.44], [-0.76, -0.44]].map(([x, y]): P2 => [x * r, v + y * r]), 0.045, 0.11, c, 'k') // prettier-ignore
  hoop(s, at(f, r * 0.56, v - r * 0.1, 0.07), r * 0.19, r * 0.055, c, f.n, 8)
  for (const x of [-0.28, 0, 0.26]) for (const [a, b] of [[0, 1], [1, 2]]) stick(s, at(f, (x + (a % 2) * 0.09) * r, v + (0.3 + a * 0.2) * r, 0.065), at(f, (x + (b % 2) * 0.09) * r, v + (0.3 + b * 0.2) * r, 0.065), 0.022, dark(c, 1.2)) // prettier-ignore
}
function loafOn(h: House, f: Frame, v: number, r: number) {
  const s = h.put.trim
  const crust: V3 = [0.62, 0.32, 0.09]
  disc(h, f, 0, v, r * 1.18, 0, 0.05, h.look.trim, '')
  plate(s, f, [[-0.62, -0.36], [0.62, -0.36], [0.78, -0.08], [0.62, 0.24], [0.2, 0.42], [-0.2, 0.42], [-0.62, 0.24], [-0.78, -0.08]].map(([x, y]): P2 => [x * r, v + y * r]), 0.045, 0.12, crust, 'k') // prettier-ignore
  for (const x of [-0.36, 0, 0.36]) plate(s, f, [[x - 0.12, -0.12], [x - 0.02, -0.14], [x + 0.14, 0.24], [x + 0.04, 0.26]].map(([a, b]): P2 => [a * r, v + b * r]), 0.11, 0.135, [0.86, 0.66, 0.36], 'k') // prettier-ignore
}
