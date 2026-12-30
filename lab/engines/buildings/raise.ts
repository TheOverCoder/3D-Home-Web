import type { Shape, V3 } from '../../../src/lib/sculpt'
import type { Matter } from '../../../src/lib/sculpt/matter'
import type { Dice } from '../base/dice'
import type { Values } from '../base/rows'
import { later, type Bit, type Later } from '../base/wear'
import type { DoorLook, Look, WindowLook } from './dress'
import { steppedGables } from './fronts'
import { House, type Built, type Cut, type Volume, type WallKind } from './house'
import { as, at, bar, dark, hex, mix, plate, stick, type Frame, type P2 } from './mesh'
import type { Cover, RoofKind } from './roof'

// What every kind of building begins with and goes through: its settings read, its roof worked out, its volumes raised.

export const num = (v: Values, k: string) => v[k] as number
export const txt = (v: Values, k: string) => v[k] as string
export const yes = (v: Values, k: string) => v[k] as boolean
/** Whether what is built now is to be seen from far off (kinds.ts sets it round each building). */
export const mode = { far: false }
export const IRON: V3 = [0.03, 0.03, 0.035]

export function lookOf(v: Values): Look {
  return { wall: hex(txt(v, 'cWall')), upper: hex(txt(v, 'cUpper')), trim: hex(txt(v, 'cTrim')), roof: hex(txt(v, 'cRoof')), door: hex(txt(v, 'cDoor')), accent: hex(txt(v, 'cAccent')), stone: hex(txt(v, 'cStone')), wood: hex(txt(v, 'cWood')), flower: hex(txt(v, 'cFlower')) } // prettier-ignore
}
/** The roof as the building's walls carry it. */
export function roofPlan(v: Values, look: Look, half: number, walls: number) {
  const kind = txt(v, 'roof')
  const cover = txt(v, 'cover') as Cover
  let slope = Math.tan((num(v, 'pitch') * Math.PI) / 180)
  // (never a roof much higher than the walls that carry it)
  slope = Math.min(slope, (walls * 1.15 + 0.4) / half)
  const drop = 0.42
  const flare = yes(v, 'flare')
  const over = Math.min(num(v, 'over'), drop / (flare ? slope * 0.35 : slope))
  const k: RoofKind = kind === 'steps' ? 'gable' : kind === 'dome' ? 'dome' : kind === 'flat' ? (num(v, 'over') > 0.3 ? 'flat' : 'parapet') : (kind as RoofKind)
  const gable = kind === 'steps' ? 0 : Math.min(num(v, 'over'), 0.6) * 0.9
  return {
    kind: k,
    slope,
    over: k === 'flat' ? Math.min(0.7, num(v, 'over')) : kind === 'steps' ? Math.min(over, 0.2) : over,
    ends: (k === 'flat' ? [Math.min(0.7, num(v, 'over')), Math.min(0.7, num(v, 'over'))] : [gable, gable]) as [number, number],
    cover,
    color: look.roof,
    flare,
    parapet: k === 'parapet' ? 0.45 : k === 'dome' ? 0.3 : 0,
    thick: k === 'flat' ? 0.24 : undefined,
  }
}
export function start(v: Values, d: Dice, thrift: number): House {
  const look = lookOf(v)
  const wall = txt(v, 'wall') as WallKind
  const second = txt(v, 'second')
  const [up, across] = ({ one: [0, 0], two: [1, 0], four: [1, 1], six: [1, 2], nine: [2, 2] } as Record<string, [number, number]>)[txt(v, 'panes')]
  const painted: V3 = wall === 'timber' ? mix(look.trim, look.wood, 0.25) : look.trim
  const wl: WindowLook = { up, across, round: txt(v, 'round') as WindowLook['round'], shutters: txt(v, 'shutters') as WindowLook['shutters'], box: yes(v, 'boxes'), frame: painted }
  const dl: DoorLook = { kind: txt(v, 'door') as DoorLook['kind'], round: wl.round === 'none' ? 'sill' : wl.round, frame: painted }
  const h = new House(
    look,
    d,
    wall,
    (second === 'same' ? wall : second) as WallKind,
    txt(v, 'cover') as Cover,
    { w: num(v, 'winW'), h: num(v, 'winH'), sill: 0.85, gap: num(v, 'gap'), arch: yes(v, 'arch') },
    wl,
    dl,
  )
  h.thrift = thrift
  h.far = mode.far
  // somebody lives here: curtains in the windows, a tile gone here and there
  const lived = num(v, 'lived')
  if (lived > 0.2) wl.cloth = mix(d.of('curtains').pick([look.trim, look.flower, look.accent]), [0.85, 0.8, 0.7], 0.72)
  h.worn = lived > 0.35 ? lived : 0
  // (its chimney pots and what grows by its door are told apart as they are set down: `falls`)
  const [chimney, yard, eye, g] = [h.chimney.bind(h), h.yard.bind(h), h.gableEye.bind(h), h.layout.of('left')]
  h.chimney = (...a) => {
    for (const p of each(
      laid(h, () => chimney(...a)),
      of(h, 'clay'),
      POT,
    )) {
      const [x, y, z] = p.shape.p.slice(p.from * 3, p.from * 3 + 3)
      const [t, an] = [g.in(0.2, 1.1), g.in(0, 6.3)]
      falls([p], { gone: t + g.in(0.15, 0.4), turns: [{ at: t, about: [x, y, z], axis: [Math.cos(an), 0, Math.sin(an)], by: g.in(0.12, 0.26) }] })
    }
  }
  h.gableEye = (...a) =>
    unlight(
      h,
      laid(h, () => eye(...a)),
      h.layout.of('left').of(`eye ${a[0].id}`).in(0.25, 0.5),
    )
  h.yard = (...a) => {
    const all = laid(h, () => yard(...a))
    for (const p of each(all, of(h, 'clay'), POT)) {
      // a pot with all that grows in it, stem and leaf
      const q = p.shape.p
      const mid = [0, 2].map((j) => (q[p.from * 3 + j] + q[(p.from + 2) * 3 + j] + q[(p.from + 5) * 3 + j]) / 3)
      const by = all.filter((b) => [of(h, 'leaf'), of(h, 'bark')].includes(b.shape))
      falls([p, ...only(by, (v) => Math.hypot(v[0] - mid[0], v[2] - mid[1]) < 0.4 && v[1] > 0.15)], { gone: g.in(0.2, 0.75) })
    }
  }
  return h
}
export const doorOf = (v: Values, wide = 0.96): NonNullable<Volume['door']> => {
  const kind = txt(v, 'door') as DoorLook['kind']
  const w = kind === 'barn' ? 2.3 : kind === 'double' ? 1.45 : wide
  return { wall: 0, at: num(v, 'doorAt') * 0.75, kind, w, h: kind === 'barn' ? 2.5 : 2.12, arch: num(v, 'doorArch') }
}

/** What every building goes through once its volumes stand: openings, walls, roofs, what is laid on them. */
export function raise(h: House, v: Values) {
  for (const b of h.list) if (!b.air && b.id !== 'dormer') h.openings(b)
  // how much each window may cost, by how many there are
  const count = h.list.reduce((s, b) => s + b.cuts.length, 0)
  h.rich = Math.max(0, (count <= 8 ? 3 : count <= 15 ? 2 : count <= 28 ? 1 : 0) - h.thrift)
  for (const b of h.list) for (const c of b.cuts) c.o.seg = [2, 3, 3, 4][h.rich]
  // and each tile, by how much roof there is
  let area = 0
  for (const b of h.list)
    for (const f of b.shape.faces) for (let k = 1; k + 1 < f.length; k++) {
      const e = [0, 1, 2].map((j) => f[k][j] - f[0][j])
      const g = [0, 1, 2].map((j) => f[k + 1][j] - f[0][j])
      area += Math.hypot(e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]) / 2
    } // prettier-ignore
  const per = { tile: 34, slate: 22, shake: 22, thatch: 5 } as Partial<Record<Cover, number>>
  const grain = Math.max(1, Math.sqrt((area * (per[h.cover] ?? 1)) / 880)) * (1 + h.thrift * 0.3)
  const lace = yes(v, 'lace') ? 0.13 : 0
  for (const b of h.list) {
    b.grain *= grain
    if (b.air) continue
    h.walls(b)
    gutters(
      h,
      laid(h, () => h.roof(b, { lace: b.id === 'dormer' ? 0 : lace, gutter: yes(v, 'gutter') && b.id !== 'dormer' && !b.n, brackets: false })),
    )
    // (one opening at a time, so that what is on each is told apart)
    const cuts = b.cuts
    for (const c of cuts) {
      b.cuts = [c]
      const bits = laid(h, () => h.dressing(b))
      b.cuts = cuts
      dressed(h, b, c, bits)
    }
    if (b.id === 'dormer') continue
    const logs = h.wall === 'logs' && !b.n
    if (logs) h.logEnds(b)
    const plinth = Math.min(num(v, 'plinth'), b.base + 0.75)
    if (b.foot < 0.1) h.plinth(b, h.wall === 'stone' || logs ? plinth * 0.4 : plinth)
    const c = txt(v, 'corners')
    if (c !== 'none' && !logs) h.corners(b, c as 'stones' | 'boards')
    if (h.wall === 'timber') h.beams(b, 0)
    else if (h.upper === 'timber' && b.from > 0 && b.from < b.floors) h.beams(b, b.from)
    if (h.kindOf(b, 9) === 'timber') h.gableBeams(b)
    else if (b.from > 0 && b.from < b.floors && !b.jetty) h.course(b, b.sides, b.base + b.from * b.fh - 0.0737, 0.1431, 0.0513, mix(h.look.trim, h.look.wood, 0.3), 'trim', '')
    else if (b.from >= b.floors && b.from > 0) h.course(b, b.sides, b.top - 0.07, 0.13, 0.05, mix(h.look.trim, h.look.wood, 0.3), 'trim', '')
    if (b.jetty && b.floors > 1) {
      // the beam ends that carry the floor above
      const y = b.base + b.fh
      b.sides.forEach((s) => {
        const n = Math.max(2, Math.round((s.half * 2) / 0.75))
        for (let k = 0; k < n; k++) {
          const u = -s.half + 0.12 + ((s.half * 2 - 0.24) * k) / (n - 1)
          bar(as(h.put, 'trim', 'wood'), s.f, u - 0.06, u + 0.06, y - 0.17, y, 0, b.jetty + 0.02, h.look.wood, 'k')
        }
      })
    }
    if (txt(v, 'roof') === 'steps' && b.shape.spec.kind === 'gable' && !b.n) steppedGables(h, b)
  }
  boarded(h)
}

// What becomes of it once nobody looks after it (base/wear.ts), said of each thing as it is laid on the house: from which
// neglect it hangs, and from which it is gone. It stays as it is until then.

/** What is drawn as its trim and is of something else, once there is any (mesh.ts). */
const of = (h: House, is: Matter, part = 'trim') => (h.put as Record<string, Shape | undefined>)[`${part}-${is}`]
/** How many corners a pot has, a chimney's or a flower's. */
const POT = 36
/** What a call lays on a house. */
export function laid(h: House, f: () => unknown): Bit[] {
  const was = new Map<Shape, number>(Object.values(h.put).map((s) => [s, s.count]))
  f()
  return Object.values(h.put).flatMap((shape) => {
    const from = was.get(shape) ?? 0
    return shape.count > from ? [{ shape, from, to: shape.count }] : []
  })
}
/** Of those, the corners that are so. */
function only(bits: Bit[], ok: (p: V3) => boolean): Bit[] {
  const out: Bit[] = []
  for (const { shape, from, to } of bits)
    for (let v = from; v < to; v++) {
      if (!ok([shape.p[v * 3], shape.p[v * 3 + 1], shape.p[v * 3 + 2]])) continue
      const last = out[out.length - 1]
      if (last?.shape === shape && last.to === v) last.to++
      else out.push({ shape, from: v, to: v + 1 })
    }
  return out
}
/** What was laid in one shape, `n` corners each. */
const each = (bits: Bit[], s: Shape | undefined, n: number): Bit[] =>
  bits.filter((b) => b.shape === s).flatMap((b) => Array.from({ length: Math.floor((b.to - b.from) / n) }, (_, k) => ({ shape: b.shape, from: b.from + k * n, to: b.from + (k + 1) * n })))
export function falls(bits: Bit[], what: Omit<Later['falls'][number], 'bits'>) {
  if (bits.length) later(bits[0].shape).falls.push({ bits, ...what })
}
/** The axis about which what goes out this way from what holds it swings down. */
export const swing = (e: V3): V3 => [e[2], 0, -e[0]]

/** A gutter comes off at one end and sags, then falls. */
function gutters(h: House, bits: Bit[]) {
  const g = h.layout.of('left').of('gutters')
  for (const b of each(bits, of(h, 'iron'), 24)) {
    const p = (k: number) => b.shape.p.slice((b.from + k) * 3, (b.from + k) * 3 + 3) as V3
    const [a, c] = g.yes() ? [p(0), p(1)] : [p(1), p(0)]
    const e: V3 = [c[0] - a[0], 0, c[2] - a[2]]
    const [t, l] = [g.in(0.15, 1), Math.hypot(...e)]
    const low = Math.min(0.3, g.in(0.2, 0.55) / l)
    falls([b], { step: 'roof', gone: t + g.in(0.25, 0.6), turns: [0.35, 1].map((k) => ({ at: t + k * 0.15, about: a, axis: swing(e), by: low * k })) })
  }
}
/** Nobody lights a lamp behind these panes from then on: they go dark. */
function unlight(h: House, bits: Bit[], unlit: number) {
  for (const p of bits.filter((q) => q.shape === h.put.glass)) {
    const l = later(p.shape)
    const from = l.shape.count
    const all = l.shape
    for (let v = p.from; v < p.to; v++) all.vertex(p.shape.p[v * 3], p.shape.p[v * 3 + 1], p.shape.p[v * 3 + 2], [0.014, 0.017, 0.02], 0)
    for (const k of p.shape.i) if (k >= p.from && k < p.to) all.i.push(k - p.from + from)
    l.skins.push({ from: p.from, to: p.to, until: unlit, step: 'plant' })
    l.comes.push({ from, to: all.count, at: unlit, step: 'plant', clean: true })
  }
}
/** A window's shutters, its flowers and its light; a door left ajar. */
function dressed(h: House, b: Built, c: Cut, bits: Bit[]) {
  const { o } = c
  const g = h.layout.of('left').of(`${b.id} ${c.side} ${Math.round(o.u0 * 50)} ${Math.round(o.v0 * 50)}`)
  const sides = b.jetty && o.floor > 0 ? b.upperSides : b.sides
  const { f, half } = sides[c.side]
  const flat = !b.n && !b.taper
  const here = (ok: (u: number, v: number, d: number) => boolean, list = bits) =>
    only(list, ([x, y, z]) => ok((x - f.o[0]) * f.u[0] + (z - f.o[2]) * f.u[2], y, (x - f.o[0]) * f.n[0] + (z - f.o[2]) * f.n[2]))
  const those = (s?: Shape) => bits.filter((q) => q.shape === s)
  const e = 1e-4
  // nobody lights a lamp in it: its panes go dark
  const unlit = g.in(0.25, 0.5)
  unlight(h, bits, unlit)
  if (o.kind === 'door') {
    const kind = c.door ?? b.door?.kind ?? 'planks'
    if (!flat || o.arch > 0.01 || h.far || !['planks', 'panel', 'glass'].includes(kind) || !g.yes(0.6)) return
    const [D, t] = [-o.deep, g.in(0.4, 0.85)]
    const leaf = here((u, v, d) => u > o.u0 - e && u < o.u1 + e && v > o.v0 - e && v < o.v1 + e && d < D + 0.15)
    falls(leaf, { turns: [{ at: t, about: at(f, o.u0, o.v0, D + 0.06), axis: [f.n[0] * 0.05, 1, f.n[2] * 0.05], by: -g.in(0.35, 0.95) }] })
    // (and the dark of the room behind it)
    const l = later(h.put.trim)
    const from = l.shape.count
    plate(l.shape, f, rect(o.u0 - 0.005, o.u1 + 0.005, o.v0 + 0.002, o.v1 - 0.002), D - 0.01, D + 0.004, [0.012, 0.01, 0.009])
    l.comes.push({ from, to: l.shape.count, at: t })
    return
  }
  if (o.kind !== 'win') return
  falls(those(of(h, 'cloth', 'glass')), { gone: g.in(0.35, 1.4) })
  const dry = g.in(0.12, 0.4)
  falls(those(of(h, 'leaf')), { gone: dry })
  const box = here((_, v) => v < o.v0 - 0.05, those(of(h, 'wood')))
  if (box.length) {
    const [t, m, w] = [dry + g.in(0.1, 0.6), g.yes() ? 1 : -1, (o.u1 - o.u0) * 0.56]
    const about = at(f, (o.u0 + o.u1) / 2 + w * m * 0.96, o.v0 - 0.12, 0)
    falls(box, { step: 'plant', gone: t + g.in(0.15, 0.5), turns: flat ? [{ at: t, about, axis: f.n, by: m * g.in(0.08, 0.24) }] : [] })
  }
  if (h.wl.shutters === 'none') return
  for (const m of [-1, 1]) {
    const leaf = here((u, v) => (m < 0 ? u < o.u0 - 0.005 : u > o.u1 + 0.005) && v > o.v0 - e && v < o.v1 + e, [...those(h.put.trim), ...those(of(h, 'iron'))])
    if (!leaf.length) continue
    // (with the iron on it.) One hinge gave: it leans out over the wall about the other, as far as there is wall behind it
    const us = leaf.flatMap((q) => Array.from({ length: q.to - q.from }, (_, k) => (q.shape.p[(q.from + k) * 3] - f.o[0]) * f.u[0] + (q.shape.p[(q.from + k) * 3 + 2] - f.o[2]) * f.u[2]))
    const near = m < 0 ? Math.max(...us) : Math.min(...us)
    const wide = Math.abs((m < 0 ? Math.min(...us) : Math.max(...us)) - near)
    const high = o.v1 - o.v0
    let room = half - 0.03 - near * m
    for (const q of b.cuts) if (q !== c && q.side === c.side && q.o.v0 < o.v1 && q.o.v1 > o.v0 - 0.3) {
      const off = (m < 0 ? near - q.o.u1 : q.o.u0 - near) - 0.02
      if (off > 0) room = Math.min(room, off)
    } // prettier-ignore
    let by = g.in(0.12, 0.3)
    while (by > 0.05 && high * Math.sin(by) + wide * Math.cos(by) > room) by *= 0.8
    const far = near + m * room
    const ok = flat && by > 0.05 && o.v0 - wide * by > b.foot + 0.1 && !h.covered(b, sides[c.side], Math.min(near, far), Math.max(near, far), o.v0 - 0.2, o.v1)
    const t = g.in(0.15, 1.1)
    falls(leaf, { gone: t + g.in(0.2, 0.7), turns: ok ? [0.3, 1].map((k) => ({ at: t + k * 0.12, about: at(f, near, o.v0 + high * 0.14, 0), axis: f.n, by: -m * by * k })) : [] })
  }
}
const rect = (u0: number, u1: number, v0: number, v1: number): P2[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] // prettier-ignore
/** A board or two nailed over windows of the front. */
function boarded(h: House) {
  const g = h.layout.of('left').of('boards')
  const list = h.list.flatMap((b) =>
    b.n || b.taper || b.air || b.id === 'dormer' ? [] : b.cuts.filter((c) => c.side === 0 && c.o.kind === 'win' && c.o.floor === 0 && c.room > 0.42).map((c) => ({ b, c })),
  )
  const s = of(h, 'wood')
  const l = later(s?.i.length ? s : h.put.trim)
  for (let k = 0; k < 2 && list.length; k++) {
    // (both on one window, or each on its own)
    const { b, c } = g.pick(list)
    const { o } = c
    const skin = h.kindOf(b, 0) === 'logs' ? b.skin : 0
    const [mu, mv, a] = [(o.u0 + o.u1) / 2, o.v0 + (o.v1 - o.v0) * (k ? 0.68 : 0.36), g.in(-0.16, 0.16)]
    const [w, t] = [(o.u1 - o.u0) / 2 + g.in(0.14, 0.2), g.in(0.075, 0.095)]
    const from = l.shape.count
    plate(l.shape, b.sides[0].f, ([[-w, -t], [w, -t], [w, t], [-w, t]] as P2[]).map(([x, y]): P2 => [mu + x * Math.cos(a) - y * Math.sin(a), mv + x * Math.sin(a) + y * Math.cos(a)]), -0.006, skin + 0.088, dark(mix(h.look.wood, [0.5, 0.42, 0.32], 0.4), g.in(0.85, 1.15))) // prettier-ignore
    l.comes.push({ from, to: l.shape.count, at: g.in(0.35, 0.85), spare: true })
  }
}

export type RoofLook = Partial<Volume['roof']>
/** A volume as a building has them by default: its own wall, one floor, no windows. */
export const volume = (h: House, q: Partial<Volume> & Pick<Volume, 'hw' | 'hd' | 'fh'>, roof: RoofLook = {}): Volume => ({
  id: 'main', x: 0, z: 0, n: 0, foot: 0, base: 0, floors: 1, less: 0, wall: h.look.wall, upper: h.look.upper, from: 0, jetty: 0, taper: 0, open: 'none', ...q,
  roof: { kind: 'gable', slope: 0.8, over: 0.3, ends: [0.3, 0.3], turn: 0, cover: h.cover, color: h.look.roof, ...roof },
}) // prettier-ignore
/** Wide doors let into a wall's ground floor: what windows were in their way go. */
export function gates(b: Built, side: number, list: { u: number; w: number; h: number; kind: DoorLook['kind'] }[]) {
  for (const { u, w, h, kind } of list) {
    const [u0, u1] = [u - w / 2, u + w / 2]
    b.cuts = b.cuts.filter((c) => c.side !== side || c.o.floor > 0 || c.o.u1 < u0 - 0.3 || c.o.u0 > u1 + 0.3)
    b.cuts.push({ side, room: 1, door: kind, o: { kind: 'barn', u0, u1, v0: b.base, v1: Math.min(b.base + h, b.base + b.fh - 0.24), deep: 0.2, arch: 0, floor: 0 } })
  }
}

/** `raise`, with something done to the openings before the walls are built round them. */
export function raiseWith(h: House, v: Values, change: () => void) {
  const was = h.openings.bind(h)
  const real = h.list.filter((b) => !b.air && b.id !== 'dormer')
  let left = real.length
  h.openings = (b) => {
    was(b)
    if (--left === 0) change()
  }
  raise(h, v)
}

/** A ladder leaning on a wall. */
export function ladder(h: House, f: Frame, u: number, y: number, out: number, near: number) {
  const s = as(h.put, 'trim', 'wood')
  const c = h.look.wood
  for (const m of [-0.21, 0.21]) stick(s, at(f, u + m, 0, out), at(f, u + m, y, near), 0.032, c)
  const n = Math.floor(y / 0.42)
  for (let k = 1; k < n; k++) {
    const t = k / n
    stick(s, at(f, u - 0.21, y * t, out + (near - out) * t), at(f, u + 0.21, y * t, out + (near - out) * t), 0.022, dark(c, 1.1), false)
  }
}
