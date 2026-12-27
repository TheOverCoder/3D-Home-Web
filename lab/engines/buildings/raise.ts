import type { V3 } from '../../../src/lib/sculpt'
import type { Dice } from '../base/dice'
import type { Values } from '../base/rows'
import type { DoorLook, Look, WindowLook } from './dress'
import { steppedGables } from './fronts'
import { House, type Built, type Volume, type WallKind } from './house'
import { at, bar, dark, hex, mix, stick, type Frame } from './mesh'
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
    h.roof(b, { lace: b.id === 'dormer' ? 0 : lace, gutter: yes(v, 'gutter') && b.id !== 'dormer' && !b.n, brackets: false })
    h.dressing(b)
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
          bar(h.put.trim, s.f, u - 0.06, u + 0.06, y - 0.17, y, 0, b.jetty + 0.02, h.look.wood, 'k')
        }
      })
    }
    if (txt(v, 'roof') === 'steps' && b.shape.spec.kind === 'gable' && !b.n) steppedGables(h, b)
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
  const s = h.put.trim
  const c = h.look.wood
  for (const m of [-0.21, 0.21]) stick(s, at(f, u + m, 0, out), at(f, u + m, y, near), 0.032, c)
  const n = Math.floor(y / 0.42)
  for (let k = 1; k < n; k++) {
    const t = k / n
    stick(s, at(f, u - 0.21, y * t, out + (near - out) * t), at(f, u + 0.21, y * t, out + (near - out) * t), 0.022, dark(c, 1.1), false)
  }
}
