import { Shape, type SculptMaterialOptions, type SculptSurface, type V3 } from '../../../src/lib/sculpt'
import type { Matter } from '../../../src/lib/sculpt/matter'
import type { Dice } from '../base/dice'
import type { Mark, Thing } from '../base/thing'
import { crook } from './crook'
import {
  barrel,
  bench,
  climber,
  dressDoor,
  dressWindow,
  lamp,
  logBetween,
  outline,
  pane,
  pot,
  ring,
  steps,
  woodPile,
  type DoorLook,
  type Look,
  type PartName,
  type WindowLook,
  type Yard,
} from './dress'
import { as, at, bar, boxAt, dark, drawnAs, face, madeOf, mix, plate, stick, swaying, turned, woody, type Frame, type P2 } from './mesh'
import { farDoor, farWindow } from './far'
import { bargeboard, coverFace, coverLook, ridgeCap, roofOf, slab, type Cover, type CoverLook, type Roof, type RoofSpec } from './roof'
import { boxSides, closeOver, roundSides, storey, type Open, type Side } from './walls'

// A building put together from volumes: boxes and round towers, each with its walls, its floors and its roof. They run
// into one another, and each knows of the others: no window where another stands, no tile inside a neighbour.

export type WallKind = 'plaster' | 'stone' | 'brick' | 'boards' | 'siding' | 'logs' | 'clay' | 'timber' | 'bark'
export type Volume = {
  id: string
  x: number
  z: number
  /** half its walls' plan (a round one: its radius, twice) */
  hw: number
  hd: number
  /** how many flats a round one has (0: a box) */
  n: number
  /** where its walls start, its ground floor's height, its floors and how high each is */
  foot: number
  base: number
  floors: number
  fh: number
  /** the top floor is so much lower (a wing's eaves under the house's) */
  less: number
  wall: V3
  upper: V3
  /** its upper floors (or its gables) are of the second material, from this floor on (0: all of the first) */
  from: number
  /** how far the upper floors stand out */
  jetty: number
  /** how much narrower it is at its top (m) */
  taper: number
  roof: Omit<RoofSpec, 'x' | 'z' | 'A' | 'B' | 'eave' | 'thick'> & { cover: Cover; color: V3; parapet?: number; thick?: number }
  /** what is let into its walls: nothing, windows as the building has them, or only a few */
  open: 'none' | 'all' | 'few' | 'shop' | 'tall'
  door?: { wall: number; at: number; kind: DoorLook['kind']; w: number; h: number; arch: number }
  /** bands of another colour, by floor (a lighthouse) */
  bands?: V3
}
export type Cut = { side: number; o: Open; room: number; /** a door that is not its volume's own */ door?: DoorLook['kind'] }
export type Built = Volume & { top: number; sides: Side[]; upperSides: Side[]; shape: Roof; cuts: Cut[]; skin: number; grain: number; /** only a roof on posts */ air?: boolean }
export type WindowPlan = { w: number; h: number; sill: number; gap: number; arch: boolean }

const PLASTER: SculptSurface = { kind: 'clay', size: 1.7, tone: 0.16, bump: 0.55 }
const WALLS: Record<WallKind, SculptMaterialOptions> = {
  plaster: { roughness: 0.92, surface: PLASTER },
  timber: { roughness: 0.92, surface: PLASTER },
  stone: { roughness: 0.92, surface: { kind: 'stone', size: 1.05, tone: 0.75, bump: 1.1 } },
  brick: { roughness: 0.9, surface: { kind: 'brick', size: 1.25, tone: 0.6, bump: 1, joint: [0.6, 0.5, 0.4] } },
  boards: { roughness: 0.82, surface: { kind: 'boards', size: 0.92, tone: 0.45, bump: 1.6, turn: true } },
  siding: { roughness: 0.8, surface: { kind: 'boards', size: 0.84, tone: 0.3, bump: 2.2 } },
  logs: { roughness: 0.88, surface: { kind: 'bark', size: 0.7, tone: 0.35, bump: 0.5, turn: true } },
  clay: { roughness: 0.95, surface: { kind: 'clay', size: 1.5, tone: 0.3, bump: 1.3 } },
  bark: { roughness: 0.95, surface: { kind: 'bark', size: 1.1, tone: 0.6, bump: 1.5 } },
}
/** What each is made of (boards are painted, unless their colour is wood's own; clay walls crack and fall as plaster does). */
const WALL_IS: Record<WallKind, Matter> = { plaster: 'plaster', timber: 'plaster', stone: 'stone', brick: 'brick', boards: 'paint', siding: 'paint', logs: 'wood', clay: 'plaster', bark: 'bark' }
const ROOF_IS: Record<Cover, Matter> = { tile: 'clay', slate: 'stone', shake: 'wood', thatch: 'thatch', metal: 'iron', boards: 'wood', turf: 'leaf', glass: 'glass' }
/** How deep the doors and windows are sunk in each. */
const DEEP: Record<WallKind, number> = { plaster: 0.16, timber: 0.12, stone: 0.22, brick: 0.16, boards: 0.09, siding: 0.09, logs: 0.14, clay: 0.24, bark: 0.2 }
const ROOFS: Record<Cover, SculptMaterialOptions> = {
  tile: { roughness: 0.82, surface: { kind: 'clay', size: 0.7, tone: 0.3, bump: 0.6 } },
  slate: { roughness: 0.78, surface: { kind: 'clay', size: 0.6, tone: 0.3, bump: 0.7 } },
  shake: { roughness: 0.92, surface: { kind: 'bark', size: 0.5, tone: 0.5, bump: 0.8 } },
  thatch: { roughness: 1, surface: { kind: 'bark', size: 0.42, tone: 0.55, bump: 1 } },
  metal: { roughness: 0.5, metalness: 0.15, surface: { kind: 'clay', size: 2.5, tone: 0.08, bump: 0.1 } },
  boards: { roughness: 0.9, surface: { kind: 'bark', size: 0.8, tone: 0.4, bump: 0.6 } },
  turf: { roughness: 1, detail: { scale: 9, bump: 0.05, shade: 0.35 }, surface: { kind: 'clay', size: 1.2, tone: 0.5, bump: 1 } },
  glass: { roughness: 0.3, surface: { kind: 'clay', size: 3, tone: 0.03, bump: 0.05 } },
}
const THICK: Record<Cover, number> = { tile: 0.12, slate: 0.11, shake: 0.12, thatch: 0.3, metal: 0.1, boards: 0.09, turf: 0.24, glass: 0.06 }
/** One course of logs. */
const LOG = 0.29

export class House implements Yard {
  put: Record<PartName, Shape> = { wall: new Shape(), upper: new Shape(), stone: new Shape(), roof: new Shape(), trim: new Shape(), glass: new Shape(), leaf: new Shape() }
  marks: Mark[] = []
  solids: { at: V3; half: V3 }[] = []
  rich = 3
  /** how much is saved on small things, when a building comes out over its budget (0: nothing) */
  thrift = 0
  /** seen from far off: flat windows, tiles in strips (far.ts) */
  far = false
  /** what its walls and its roof are made of, where that is not what they are drawn as */
  made: { wall?: Matter; roof?: Matter } = {}
  /** how many of its tiles are gone (0: none, 1: a few) */
  worn = 0
  list: Built[] = []
  /** where a roof, a chimney, a dormer already is, so the next keeps off it */
  taken: { x: number; z: number; r: number }[] = []
  /** the dice of what is only drawn (`layout`'s are those of where things stand, the same from near and from far) */
  d: Dice
  constructor(
    public look: Look,
    public layout: Dice,
    public wall: WallKind,
    public upper: WallKind,
    public cover: Cover,
    public win: WindowPlan,
    public wl: WindowLook,
    public dl: DoorLook,
  ) {
    this.d = layout.of('drawn')
  }
  kindOf = (v: Volume, floor: number): WallKind => (v.from && floor >= v.from ? this.upper : this.wall)
  partOf = (v: Volume, floor: number): PartName => (v.from && floor >= v.from ? 'upper' : 'wall')

  add(v: Volume): Built {
    // (hips need their ridge along what is long)
    if (!v.n && (v.roof.kind === 'hip' || v.roof.kind === 'mansard') && (v.hw > v.hd ? v.roof.turn % 2 === 1 : v.hd > v.hw && v.roof.turn % 2 === 0))
      v = { ...v, roof: { ...v.roof, turn: (v.roof.turn + 1) % 2 } }
    const top = v.base + v.floors * v.fh - v.less
    const out = v.jetty && v.floors > 1 ? v.jetty : 0
    const [hw, hd] = [v.hw + out, v.hd + out]
    const sides = v.n ? roundSides(v.x, v.z, v.hw, v.n) : boxSides(v.x, v.z, v.hw, v.hd)
    const upperSides = out ? (v.n ? roundSides(v.x, v.z, hw, v.n) : boxSides(v.x, v.z, hw, hd)) : sides
    const across = v.roof.turn % 2 === 1
    const b: Built = {
      ...v,
      top,
      sides,
      upperSides,
      cuts: [],
      skin: this.wall === 'logs' && !v.n ? 0.075 : 0,
      grain: 1,
      shape: roofOf({
        kind: v.roof.kind,
        turn: v.roof.turn,
        slope: v.roof.slope,
        over: v.roof.over,
        ends: v.roof.ends,
        flare: v.roof.flare,
        x: v.x,
        z: v.z,
        A: v.n ? hw - v.taper : across ? hd : hw,
        B: v.n ? hw - v.taper : across ? hw : hd,
        eave: top,
        thick: v.roof.thick ?? THICK[v.roof.cover],
        sides: v.n || undefined,
      }),
    }
    this.list.push(b)
    return b
  }
  /** Is a point inside another part of the building, up to its roof? */
  inside(not: Built, x: number, y: number, z: number, near = 0): boolean {
    return this.list.some((o) => o !== not && !o.air && y > o.foot - near && y < o.shape.high(x, z) + (near ? 0.1 : -0.01))
  }
  /** Does another part of the building stand before this bit of a wall, or its roof run over it? */
  covered(b: Built, side: Side, u0: number, u1: number, v0: number, v1: number): boolean {
    for (const u of [u0, (u0 + u1) / 2, u1])
      for (const d of [0.1, 0.4]) {
        const p = at(side.f, u, 0, d)
        for (const o of this.list) {
          if (o === b) continue
          const t = o.shape.spec.thick + 0.12
          const h = o.shape.high(p[0], p[2])
          if (h > -100 && v0 < h + t && v1 > o.foot - 0.1) return true
          const e = o.shape.high(p[0], p[2], true)
          if (d < 0.2 && e > -100 && h < -100 && v0 < e + t && v1 > e - 0.15) return true
          // (or its wall just behind this one: it would show in the hole)
          const [q, w] = [at(side.f, u, 0, -0.27), at(side.f, u, 0, 0)]
          const deep = o.shape.high(q[0], q[2])
          if (d < 0.2 && deep > -100 && o.shape.high(w[0], w[2]) < -100 && v0 < deep + 0.1 && v1 > o.foot - 0.1) return true
        }
      }
    return false
  }

  /** Where the doors and the windows go: evenly on what is free of each wall, the same on every floor. */
  openings(b: Built) {
    const { win } = this
    const outer = (y: number) => -b.taper * Math.min(1, Math.max(0, (y - b.foot) / (b.top - b.foot)))
    if (b.door) {
      const d = b.door
      const side = b.sides[d.wall]
      const half = Math.min(d.w / 2, side.half - (b.n ? 0.08 : 0.3))
      const most = Math.max(0, side.half - half - 0.45)
      let u = b.n ? 0 : Math.max(-most, Math.min(most, d.at * side.half))
      // (a wing before that bit of the wall: the nearest free place)
      if (!b.n)
        for (let k = 0; k < 40 && this.covered(b, side, u - half - 0.25, u + half + 0.25, 0.3, 1.5); k++) {
          const s = k % 2 ? 1 : -1
          u = Math.max(-most, Math.min(most, d.at * side.half + s * Math.ceil((k + 1) / 2) * 0.2))
        }
      const roomy = b.base + b.fh - (b.floors === 1 ? b.less : 0) - 0.22
      const v1 = Math.min(b.base + d.h, roomy)
      const kind = this.kindOf(b, 0)
      b.cuts.push({
        side: d.wall,
        room: 1,
        o: {
          kind: d.kind === 'barn' ? 'barn' : 'door',
          u0: u - half,
          u1: u + half,
          v0: b.base,
          v1,
          deep: DEEP[kind] + 0.04 - outer(v1),
          arch: this.wall === 'logs' ? 0 : Math.min(half, d.arch * half),
          floor: 0,
        },
      })
    }
    if (b.open === 'none') return
    b.sides.forEach((_, w) => {
      // where the floors under this one have their windows: it keeps their lines
      const lines: number[] = []
      for (let k = 0; k < b.floors; k++) {
        const side = (b.jetty && k > 0 ? b.upperSides : b.sides)[w]
        const y = b.base + k * b.fh
        const head = y + b.fh - (k === b.floors - 1 ? b.less : 0) - 0.34
        const shop = b.open === 'shop' && k === 0 && w === 0
        const tall = b.open === 'tall'
        const sill = tall ? 0.9 : win.sill
        let h = tall ? Math.min(b.fh * 0.6, 2.6) : win.h
        if (y + sill + h > head) h = head - y - sill
        if (h < 0.35) continue
        const v0 = y + sill
        const ww = Math.min(tall ? Math.min(win.w, 0.85) : win.w, b.n ? side.half * 2 - 0.2 : side.half * 2 - 0.8)
        if (ww < 0.28) continue
        const door = b.cuts.find((c) => c.side === w && c.o.kind !== 'win' && c.o.kind !== 'shop' && c.o.v1 > v0 - 0.3)
        const add = (u: number, room: number, wide = ww, lo = v0, hi = v0 + h, sort: Open['kind'] = 'win') => {
          const wall = this.kindOf(b, k)
          const round = win.arch && wall !== 'logs' && sort === 'win'
          b.cuts.push({
            side: w,
            room,
            o: { kind: sort, u0: u - wide / 2, u1: u + wide / 2, v0: lo, v1: hi, deep: DEEP[wall] - outer(hi), arch: round || (tall && wall !== 'logs') ? Math.min(wide / 2, h * 0.4) : 0, floor: k },
          })
        }
        if (b.n) {
          // a round one: over the door on every floor, and a third of the way round
          const third = Math.round(b.n / 3)
          const ways = this.thrift < 4 ? [0, third, b.n - third] : k % 2 ? [0, third] : [0, b.n - third]
          if (door || !ways.includes((w + k * (b.floors > 2 ? 1 : 0)) % b.n)) continue
          if (this.covered(b, side, -ww / 2 - 0.05, ww / 2 + 0.05, v0 - 0.1, v0 + h + 0.1)) continue
          add(0, 0)
          continue
        }
        // what is free of this wall, at this floor
        const free: P2[] = []
        const step = 0.1
        let from: number | null = null
        for (let u = -side.half; u <= side.half + 1e-6; u += step) {
          const ok = u < side.half - 0.05 && !this.covered(b, side, u, u + step, v0 - 0.12, v0 + h + 0.12)
          if (ok && from === null) from = u
          if (!ok && from !== null) {
            free.push([from, u])
            from = null
          }
        }
        if (from !== null) free.push([from, side.half])
        for (const [a0, b0] of free) {
          const [a, z] = [a0 + 0.14, b0 - 0.14]
          const L = z - a
          if (L < ww + 0.5) continue
          if (shop) {
            // the shop's windows: all there is on both sides of the door
            const dd = door ? [door.o.u0 - 0.35, door.o.u1 + 0.35] : [z, z]
            for (const [p, q] of [[a + 0.3, dd[0]], [dd[1], z - 0.3]]) if (q - p > 0.8) add((p + q) / 2, 0, Math.min(3.2, q - p), y + 0.55, Math.min(head, y + 2.35), 'shop') // prettier-ignore
            continue
          }
          const gap = Math.max((b.open === 'few' ? win.gap * 1.7 : win.gap) * [1, 1, 1, 1.4, 1.9, 2.4, 3][this.thrift], ww + 0.55)
          let n = Math.max(1, Math.round(L / gap))
          while (n > 1 && L / n < ww + 0.5) n--
          // (a door in the middle of a wall has as many windows on one side as on the other)
          const front = b.cuts.find((c) => c.side === w && c.o.floor === 0 && c.o.kind !== 'win')
          if (front) {
            const du = (front.o.u0 + front.o.u1) / 2
            const mid = Math.abs(du - (a + z) / 2) < 0.4
            if (mid && n % 2 === 0) n += L / (n + 1) >= ww + 0.5 ? 1 : -1
          }
          let s = L / n
          let list = Array.from({ length: n }, (_, i) => a + s * (i + 0.5))
          const kept = lines.filter((u) => u - ww / 2 > a - 0.06 && u + ww / 2 < z + 0.06).sort((p, q) => p - q)
          if (kept.length) {
            s = Math.min(gap, ...kept.slice(1).map((u, i) => u - kept[i]))
            list = [...kept]
            while (list[0] - s - ww / 2 > a + 0.1) list.unshift(list[0] - s)
            while (list[list.length - 1] + s + ww / 2 < z - 0.1) list.push(list[list.length - 1] + s)
          }
          lines.push(...list.filter((u) => !kept.includes(u)))
          for (const u of list) {
            if (door && u - ww / 2 - 0.3 < door.o.u1 && u + ww / 2 + 0.3 > door.o.u0) continue
            // (what is beside it: half of what parts it from the next, no further than this wall's free part, or the door)
            const beside = door ? 2 * Math.min(Math.abs(u - ww / 2 - door.o.u1), Math.abs(door.o.u0 - u - ww / 2)) - 0.25 : s
            add(u, Math.max(0, Math.min(s - ww, beside, 2 * (u - ww / 2 - a0) - 0.06, 2 * (b0 - u - ww / 2) - 0.06)))
          }
        }
      }
    })
  }

  /** Its walls, up to what closes them under the roof. */
  walls(b: Built) {
    const groups: { from: number; to: number; part: PartName; kind: WallKind; sides: Side[]; band?: V3 }[] = []
    for (let k = 0; k < b.floors; k++) {
      const part = this.partOf(b, k)
      const sides = b.jetty && k > 0 ? b.upperSides : b.sides
      const g = groups[groups.length - 1]
      const band = b.bands && k % 2 ? b.bands : undefined
      if (g && g.part === part && g.sides === sides && !b.bands) g.to = k + 1
      else groups.push({ from: k, to: k + 1, part, kind: this.kindOf(b, k), sides, band })
    }
    // (one floor, its gables of the second material)
    const gables = b.from > 0 && b.from >= b.floors
    let tops: V3[][] = []
    groups.forEach((g, i) => {
      const y0 = g.from ? b.base + g.from * b.fh : b.foot
      const last = i === groups.length - 1
      const y1 = last ? b.top : b.base + g.to * b.fh
      const color = g.band ?? (g.part === 'upper' ? b.upper : b.wall)
      const t = (y: number) => -b.taper * Math.min(1, Math.max(0, (y - b.foot) / (b.top - b.foot)))
      let bulge: P2[] | undefined = b.taper ? [[y0, t(y0)], [y1, t(y1)]] : undefined // prettier-ignore
      if (g.kind === 'logs' && !b.n) {
        bulge = []
        const n = Math.max(1, Math.round((y1 - y0) / (this.thrift > 4 ? LOG * 2 : this.thrift > 1 ? LOG * 1.45 : LOG)))
        for (let k = 0; k < n; k++) bulge.push([y0 + (k * (y1 - y0)) / n, 0], [y0 + ((k + 0.5) * (y1 - y0)) / n, 0.085])
        bulge.push([y1, 0])
      }
      tops = storey(this.put[g.part], g.sides, {
        y0,
        y1,
        bulge,
        color,
        foot: g.from === 0 && b.foot < 0.1 ? 0.8 : 1,
        head: last ? 0.88 : 1,
        surf: g.kind === 'plaster' || g.kind === 'timber' ? 0.9 : 1,
        // (bands of one wall share every upright line, so they need no floor between them)
        floor: (i > 0 && !b.bands) || (i === 0 && b.foot > 0.01),
        lines: b.bands ? g.sides.map((_, w) => b.cuts.filter((c) => c.side === w).flatMap((c) => [c.o.u0, c.o.u1])) : undefined,
        holes: g.sides.map((_, w) => (this.far ? [] : b.cuts.filter((c) => c.side === w && c.o.floor >= g.from && c.o.floor < g.to).map((c) => c.o))),
        reveal: g.kind === 'stone' || g.kind === 'brick' ? dark(color, 0.8) : g.kind === 'clay' ? dark(color, 0.9) : dark(color, 0.85),
        round: b.n > 0,
      })
    })
    const part: PartName = gables ? 'upper' : groups[groups.length - 1].part
    const s = this.put[part]
    const c = gables ? b.upper : (groups[groups.length - 1].band ?? (groups[groups.length - 1].part === 'upper' ? b.upper : b.wall))
    if (gables) {
      // the gables stand on a floor of their own
      const m: V3 = [b.x, b.top, b.z]
      for (const run of tops) for (let k = 0; k + 1 < run.length; k++) face(s, [m, run[k + 1], run[k]], dark(c, 0.5), 0)
    }
    const par = b.roof.parapet ?? 0
    if (par) this.parapet(b, tops, par, s, c)
    else {
      for (const q of b.shape.close) closeOver(s, tops[q.wall], q.rest, dark(c, 0.94), 1)
      for (const l of b.shape.lids) face(s, l, c, 1)
    }
  }
  /** Walls that go on past the roof, a flat roof sunk between them. */
  private parapet(b: Built, tops: V3[][], par: number, s: Shape, c: V3) {
    const w = Math.min(0.24, b.hw * 0.2)
    const n = tops.length
    const run = (k: number) => tops[(k + n) % n]
    const inn = tops.map((_, k): V3 => {
      // the corner between this side and the one before it, moved in
      const p = run(k)[0]
      const [i, j] = [b.upperSides[k].f.n, b.upperSides[(k + n - 1) % n].f.n]
      const q = 1 + i[0] * j[0] + i[2] * j[2]
      return [p[0] - ((i[0] + j[0]) / q) * w, 0, p[2] - ((i[2] + j[2]) / q) * w]
    })
    const y = b.top + par
    const up = (p: V3, v: number): V3 => [p[0], v, p[2]]
    tops.forEach((r, k) => {
      const [p, q] = [inn[k], inn[(k + 1) % n]]
      for (let i = 0; i + 1 < r.length; i++) face(s, [r[i], r[i + 1], up(r[i + 1], y), up(r[i], y)], c, 1)
      const list = [...r.map((v) => up(v, y)), up(q, y)]
      for (let i = 0; i + 1 < list.length; i++) face(s, [up(p, y), list[i], list[i + 1]], dark(c, 1.05), 0.6)
      face(s, [up(q, b.top + 0.02), up(p, b.top + 0.02), up(p, y), up(q, y)], dark(c, 0.8), 1)
      face(s, [[b.x, b.top + 0.02, b.z], up(p, b.top + 0.02), up(q, b.top + 0.02)], mix(c, this.look.roof, 0.35), 0.6)
    })
  }

  /** Its roof: the slab, its cover, the tiles on its lines, the boards on its gables. */
  roof(b: Built, o: { lace: number; gutter: boolean; brackets: boolean }) {
    const { put, look } = this
    const r = b.shape
    const { spec } = r
    if (!r.faces.length) return
    const cover = b.roof.cover
    const t = spec.thick
    const q = { ...coverLook(cover, b.roof.color, b.grain), worn: b.id === 'dormer' ? 0 : this.worn, far: this.far }
    const wood = mix(look.trim, look.wood, 0.4)
    const edge = cover === 'thatch' ? dark(q.color, 0.7) : cover === 'turf' ? look.wood : cover === 'metal' ? dark(q.color, 0.8) : look.trim
    const plain = cover === 'metal' || cover === 'boards' || cover === 'turf' || cover === 'glass' || spec.kind === 'flat'
    slab(put.roof, r.faces, t, cover === 'thatch' ? dark(q.color, 0.5) : dark(wood, 0.75), edge, plain ? q.color : dark(q.color, 0.5), plain ? 1 : 0)
    const gone = (p: V3) => this.inside(b, p[0], p[1], p[2])
    if (spec.kind !== 'flat') for (const f of r.faces) coverFace(put.roof, f, t, q, this.layout.of(`${b.id} tiles`).of(Math.round(f[0][0] * 7 + f[0][2] * 13 + f[0][1] * 3)), gone)
    if (cover === 'turf') {
      // grass: tufts over its eaves and here and there on it, a flower among them
      const g = this.d.of(`${b.id} grass`)
      const tuft = (p: V3, big: number) => {
        if (!gone(up(p, t))) turned(put.roof, p[0], p[2], [[0, p[1] + t - 0.06], [big, p[1] + t + 0.02], [0, p[1] + t + big * g.in(0.7, 1.3)]], this.far ? 3 : 5, (i) => (i === 2 ? mix(q.color, [0.5, 0.55, 0.12], g.in(0.2, 0.7)) : dark(q.color, 0.75)), { spin: g(), surf: 0.5 }) // prettier-ignore
      }
      for (const [p, v] of r.eaves) {
        const n = Math.round(Math.hypot(v[0] - p[0], v[2] - p[2]) / (this.far ? 1 : 0.42 + this.thrift * 0.1))
        for (let k = 0; k < n; k++) tuft([0, 1, 2].map((j) => p[j] + ((v[j] - p[j]) * (k + g.in(0.2, 0.8))) / n) as V3, g.in(0.12, 0.22))
      }
      for (const f of r.faces)
        for (let k = 0; k < (this.far ? 3 : 9 - this.thrift); k++) {
          const [a, c, e] = [g(), g() * 0.9 + 0.05, f[2] ?? f[0]]
          const w = f[3] ?? e
          tuft([0, 1, 2].map((j) => (f[0][j] * (1 - a) + f[1][j] * a) * (1 - c) + (w[j] * (1 - a) + e[j] * a) * c) as V3, g.in(0.08, 0.17))
        }
      return
    }
    for (const l of b.n ? [] : [...r.ridges, ...r.hips]) if (!(gone(up(l[0], t)) && gone(up(l[1], t)))) ridgeCap(put.roof, l[0], l[1], t + (q.wave ? 0.05 : 0.02), q)
    if (cover !== 'thatch')
      for (const e of r.rakes) {
        const m: V3 = [(e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2, (e[0][2] + e[1][2]) / 2]
        if (gone(m) || (e.end === -1 ? spec.ends[0] : spec.ends[1]) < 0.02) continue
        bargeboard(put.trim, e, spec.turn, t, 0.14, look.trim, o.lace, look.trim)
      }
    if (o.gutter)
      for (const [p, v] of r.eaves) {
        if (gone(p) && gone(v)) continue
        const l = Math.hypot(v[0] - p[0], v[2] - p[2])
        const f: Frame = { o: [p[0], 0, p[2]], u: [(v[0] - p[0]) / l, 0, (v[2] - p[2]) / l], n: [-(v[2] - p[2]) / l, 0, (v[0] - p[0]) / l] }
        bar(as(put, 'trim', 'iron'), f, 0.02, l - 0.02, p[1] + t * 0.2, p[1] + t * 0.2 + Math.min(0.1, t * 0.7), -0.01, 0.11, dark(look.trim, 0.85))
      }
  }

  /** What is on its windows and doors. */
  dressing(b: Built) {
    for (const c of b.cuts) {
      const f0 = (b.jetty && c.o.floor > 0 ? b.upperSides : b.sides)[c.side].f
      const out = (y: number) => -b.taper * Math.min(1, Math.max(0, (y - b.foot) / (b.top - b.foot)))
      const d = out(c.o.v1)
      const f: Frame = d ? { ...f0, o: at(f0, 0, 0, d) } : f0
      const o = d ? { ...c.o, deep: c.o.deep + d } : c.o
      const skin = (this.kindOf(b, c.o.floor) === 'logs' ? b.skin : 0) + out(c.o.v0) - d
      const wl = { ...this.wl, box: this.wl.box && c.o.v0 > b.base + c.o.floor * b.fh + 0.3, ...(this.kindOf(b, c.o.floor) === 'timber' ? { round: 'none' } : {}), ...(b.n ? { shutters: 'none', box: false } : {}) } as WindowLook // prettier-ignore
      const dl = { ...this.dl, kind: c.door ?? b.door?.kind ?? 'planks' }
      if (c.o.kind === 'shop') this.shopWindow(f, o, skin)
      else if (c.o.kind === 'win') {
        if (this.far) farWindow(this, f, o, wl, skin, c.room, c.side === 0)
        else dressWindow(this, f, o, wl, skin, c.room, c.side === 0, b.n ? -0.1 : 0)
      } else if (this.far) farDoor(this, f, o, dl, skin)
      else dressDoor(this, f, o, dl, skin, b.n ? -0.12 : 0)
    }
  }
  /** A shop's window: one big pane in small ones on top, and what is for sale on a shelf behind it. */
  private shopWindow(f: Frame, o: Open, skin: number) {
    const { put, look, d } = this
    if (this.far) {
      farWindow(this, f, o, { ...this.wl, round: 'sill', shutters: 'none', box: false, up: 1, across: 0 }, skin, 0, true)
      return bar(put.trim, f, o.u0, o.u1, o.v0 - 0.62, o.v0 - 0.1, 0, skin + 0.06, dark(look.accent, 0.95), 'klrtb')
    }
    const D = -o.deep
    const c = look.trim
    const all = outline(o)
    pane(this, f, all, D, 1.5)
    const inner = outline({ ...o, u0: o.u0 + 0.06, u1: o.u1 - 0.06, v0: o.v0 + 0.06, v1: o.v1 - 0.06 })
    ring(put.trim, f, all, inner, D, D + 0.06, c)
    const w = o.u1 - o.u0
    const high = o.v1 - 0.42
    bar(put.trim, f, o.u0 + 0.04, o.u1 - 0.04, high - 0.025, high + 0.025, D, D + 0.05, c, 'k')
    const n = Math.max(1, Math.round(w / 0.95))
    for (let k = 1; k < n * 2; k++) if (k % 2 === 0) bar(put.trim, f, o.u0 + (w * k) / (n * 2) - 0.022, o.u0 + (w * k) / (n * 2) + 0.022, o.v0 + 0.04, o.v1 - 0.04, D, D + 0.045, c, 'k') // prettier-ignore
      else bar(put.trim, f, o.u0 + (w * k) / (n * 2) - 0.014, o.u0 + (w * k) / (n * 2) + 0.014, high, o.v1 - 0.04, D, D + 0.035, c, 'k') // prettier-ignore
    // (what is for sale: small lumps and boxes standing on the sill, in front of the pane)
    const count = Math.min(9, Math.floor(w / 0.26))
    for (let k = 0; k < count; k++) {
      const u = o.u0 + (w * (k + 0.5)) / count
      const p = at(f, u, o.v0 + 0.055, D + 0.085)
      const tint = d.pick([look.accent, look.flower, look.door, [0.62, 0.36, 0.13] as V3, [0.75, 0.6, 0.35] as V3])
      if (k % 3 === 1) turned(as(put, 'trim', 'clay'), p[0], p[2], [[0.05, p[1]], [0.065, p[1] + 0.12], [0.03, p[1] + 0.19], [0.04, p[1] + 0.22]], 5, tint, { foot: true, top: true }) // prettier-ignore
      else turned(as(put, 'trim', 'food'), p[0], p[2], [[0.075, p[1] - 0.005], [0.08, p[1] + 0.05], [0, p[1] + d.in(0.09, 0.2)]], 5, tint, { foot: true }) // prettier-ignore
    }
    bar(put.trim, f, o.u0 - 0.13, o.u1 + 0.13, o.v0 - 0.1, o.v0, 0, skin + 0.13, c, 'k')
    // the panel under it
    bar(put.trim, f, o.u0 + 0.05, o.u1 - 0.05, o.v0 - 0.42, o.v0 - 0.15, 0, skin + 0.03, look.accent, 'k')
    for (const s of [-1, 1]) bar(put.trim, f, s < 0 ? o.u0 - 0.1 : o.u1, s < 0 ? o.u0 : o.u1 + 0.1, o.v0, o.v1, 0, skin + 0.05, c, 'k')
    bar(put.trim, f, o.u0 - 0.14, o.u1 + 0.14, o.v1, o.v1 + 0.12, 0, skin + 0.07, c, 'k')
  }

  /** Stones (or boards) up a box's corners. */
  corners(b: Built, kind: 'stones' | 'boards', skin = 0) {
    if (b.n) return
    const { put, look, d } = this
    const y1 = b.jetty ? b.base + b.fh : b.top
    ;[
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ].forEach(([sx, sz], i) => {
      const [x, z] = [b.x + sx * b.hw, b.z + sz * b.hd]
      if (this.inside(b, x + sx * 0.05, 1, z + sz * 0.05) && this.inside(b, x + sx * 0.05, y1 - 0.2, z + sz * 0.05)) return
      const box = (lx: number, lz: number, y0: number, y: number, o: number, s: Shape, c: V3, surf: number) =>
        boxAt(s, sx > 0 ? x - lx : x - o, sx > 0 ? x + o : x + lx, y0, y, sz > 0 ? z - lz : z - o, sz > 0 ? z + o : z + lz, c, '', surf)
      if (kind === 'boards') return box(0.1, 0.1, b.foot, y1, skin + 0.025, put.trim, look.trim, 0)
      if (this.far) return box(0.28, 0.28, b.foot, y1, 0.035, put.stone, look.stone, 0.3)
      const n = Math.max(2, Math.round((y1 - b.foot) / (this.rich > 2 ? 0.42 : this.thrift > 3 ? 1.2 : this.thrift ? 0.8 : 0.6)))
      const h = (y1 - b.foot) / n
      for (let k = 0; k < n; k++) box((k + i) % 2 ? 0.2 : 0.36, (k + i) % 2 ? 0.36 : 0.2, b.foot + k * h, b.foot + (k + 1) * h - 0.012, 0.035, put.stone, dark(look.stone, d.in(0.88, 1.16)), 0.3)
    })
  }
  /** A band of stone round its foot, open at the door. */
  plinth(b: Built, high: number) {
    if (high < 0.08) return
    const { put, look } = this
    b.sides.forEach((s, w) => {
      const e = 0.055
      const doors = b.cuts.filter((c) => c.side === w && c.o.v0 < b.foot + high).sort((p, q) => p.o.u0 - q.o.u0)
      const grow = b.n ? e * s.miter : w % 2 ? 0 : e
      let u = -s.half - grow
      const lay = (to: number) => {
        if (to - u > 0.03) bar(put.stone, s.f, u, to, b.foot, b.foot + high, b.taper ? -0.02 : 0, e, look.stone, b.foot ? 'k' : 'b', 0.85)
      }
      for (const c of doors) {
        lay(c.o.u0 - (this.dl.round === 'stone' ? 0.185 : 0.12))
        u = c.o.u1 + (this.dl.round === 'stone' ? 0.185 : 0.12)
      }
      lay(s.half + grow)
    })
  }
  /** A band right round it, at a height. */
  course(b: Built, sides: Side[], v: number, high: number, out: number, c: V3, part: PartName = 'trim', skip = 'k') {
    sides.forEach((s, w) => {
      const e = b.n ? out * s.miter : w % 2 ? 0 : out
      bar(this.put[part], s.f, -s.half - e, s.half + e, v, v + high, -0.01, out, c, skip, part === 'trim' ? 0 : 0.4)
    })
  }
  /** Beams on its plaster: posts, rails, and a brace here and there. */
  beams(b: Built, from: number) {
    const { put, look } = this
    const c = look.wood
    const e = 0.035
    const s = as(put, 'trim', 'wood')
    for (let k = from; k < b.floors; k++) {
      const sides = b.jetty && k > 0 ? b.upperSides : b.sides
      const y0 = k ? b.base + k * b.fh : b.foot
      const y1 = k === b.floors - 1 ? b.top : b.base + (k + 1) * b.fh
      sides.forEach((side, w) => {
        const cuts = b.cuts.filter((q) => q.side === w && q.o.floor === k).map((q) => q.o).sort((p, q) => p.u0 - q.u0) // prettier-ignore
        const H = side.half
        const clear = (u0: number, u1: number, v0: number, v1: number) => !this.covered(b, side, u0, u1, v0, v1)
        const rail = (v: number) => {
          // (its corners a hair off the wall's own)
          let u = -H + 0.004
          for (const o of cuts.filter((q) => q.v0 < v + 0.13 && q.v1 > v)) {
            if (o.u0 - u > 0.1 && clear(u, o.u0, v, v + 0.1)) bar(s, side.f, u, o.u0, v, v + 0.127, 0, e, c, 'k')
            u = o.u1
          }
          if (H - u > 0.1) bar(s, side.f, u, H - 0.004, v, v + 0.127, 0, e, c, 'k')
        }
        rail(y0)
        rail(y1 - 0.13)
        const sill = cuts.find((o) => o.kind === 'win' && o.v0 > y0 + 0.3)?.v0
        if (sill) rail(sill - 0.13)
        // posts at the corners and on both sides of what is open
        const posts = new Set<number>([-H + 0.07, H - 0.07])
        for (const o of cuts) for (const u of [o.u0 - 0.065, o.u1 + 0.065]) if (Math.abs(u) < H - 0.2 && !cuts.some((q) => q !== o && u > q.u0 - 0.06 && u < q.u1 + 0.06)) posts.add(u)
        const list = [...posts].sort((p, q) => p - q).filter((u, i, l) => !i || u - l[i - 1] > 0.18)
        for (const u of list)
          if (clear(u - 0.05, u + 0.05, y0 + 0.3, y1 - 0.3)) bar(s, side.f, u - 0.06, u + 0.06, y0 + 0.125, y1 - 0.13, 0, e + (Math.abs(u) > H - 0.1 ? 0.012 : 0.004), c, b.n ? '' : 'k')
        // a brace in the wide panels
        for (let i = 0; i + 1 < list.length; i++) {
          const [p, q] = [list[i] + 0.06, list[i + 1] - 0.06]
          if (q - p < 0.55 || cuts.some((o) => o.u1 > p && o.u0 < q) || !clear(p, q, y0, y1) || this.rich < 1) continue
          const [v0, v1] = [sill ? sill : y0 + 0.125, y1 - 0.13]
          const lean = p + q < 0 ? 1 : -1
          const wide = 0.09
          const [a, z] = lean > 0 ? [p, Math.min(q, p + 1.3)] : [q, Math.max(p, q - 1.3)]
          const quad: P2[] = lean > 0 ? [[a, v0], [a + wide, v0], [z, v1], [z - wide, v1]] : [[a - wide, v0], [a, v0], [z + wide, v1], [z, v1]] // prettier-ignore
          plate(s, side.f, quad, 0, e - 0.008, c, 'k')
        }
      })
    }
  }
  /** Beams on the gables of a two-sided roof. */
  gableBeams(b: Built) {
    const r = b.shape
    if (b.n || (r.spec.kind !== 'gable' && r.spec.kind !== 'half')) return
    const { B, turn, slope } = r.spec
    const rise = B * slope
    for (const s of [-1, 1]) {
      const wall = b.upperSides[(turn + (s > 0 ? 1 : 3)) % 4]
      if (this.inside(b, ...at(wall.f, 0, b.top + 0.4, 0.1))) continue
      const high = (u: number) => (r.spec.kind === 'half' ? Math.min(rise * 0.55, (1 - Math.abs(u) / B) * rise) : (1 - Math.abs(u) / B) * rise)
      const c = this.look.wood
      const wood = as(this.put, 'trim', 'wood')
      for (const u of [-B * 0.5, 0, B * 0.5]) if (high(Math.abs(u) + 0.06) > 0.3) bar(wood, wall.f, u - 0.06, u + 0.06, b.top, b.top + high(Math.abs(u) + 0.06), 0, 0.035, c)
      if (rise > 1.6 && r.spec.kind === 'gable') bar(wood, wall.f, -B * 0.46, B * 0.46, b.top + rise * 0.45, b.top + rise * 0.45 + 0.13, 0, 0.04, c)
    }
  }
  /** The ends of the logs where two walls cross. */
  logEnds(b: Built) {
    if (b.n) return
    const y0 = b.foot
    const y1 = b.from > 0 && b.from < b.floors ? b.base + b.from * b.fh : b.top
    const n = Math.max(1, Math.round((y1 - y0) / (this.thrift > 4 ? LOG * 2 : this.thrift > 1 ? LOG * 1.45 : LOG)))
    const h = (y1 - y0) / n
    const c = b.wall
    const end = mix(c, [0.75, 0.52, 0.28], 0.6)
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const [x, z] = [b.x + sx * b.hw, b.z + sz * b.hd]
        if (this.inside(b, x + sx * 0.05, 1, z + sz * 0.05)) continue
        for (let k = 0; k < n; k++) {
          const y = y0 + (k + 0.5) * h
          const along = k % 2 === 0
          const a: V3 = along ? [x - sx * 0.05, y, z - sz * 0.06] : [x - sx * 0.06, y, z - sz * 0.05]
          const q: V3 = along ? [x + sx * 0.27, y, z - sz * 0.06] : [x - sx * 0.06, y, z + sz * 0.27]
          logBetween(this.put.wall, a, q, h * 0.5, c, end, this.far || this.thrift > 3 ? 4 : 5, '', 0.5, 0.6)
        }
      }
  }

  /** A window (or a hatch) high in a gable, laid on the wall. */
  gableEye(b: Built, kind: 'round' | 'win' | 'hatch' | 'none') {
    const r = b.shape
    if (b.n || kind === 'none' || !['gable', 'half', 'gambrel'].includes(r.spec.kind)) return
    const { B, turn } = r.spec
    const rise = r.top - b.top
    const k = r.spec.kind === 'half' ? 0.5 : 1
    if (rise < 1.15) return
    for (const s of [-1, 1]) {
      const wall = b.upperSides[(turn + (s > 0 ? 1 : 3)) % 4]
      if (this.covered(b, wall, -0.5, 0.5, b.top + 0.1, b.top + rise * 0.6 * k)) continue
      const front = wall.f.n[2] > 0.5
      const { put, look } = this
      const e = this.kindOf(b, 9) === 'timber' ? 0.03 : 0
      if (kind === 'round') {
        const rr = Math.min(0.34, rise * 0.17)
        const v = b.top + rise * 0.4 * k
        const c = (q: number): P2[] => Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * Math.PI * 2) * q, v + Math.sin((i / 10) * Math.PI * 2) * q])
        ring(put.trim, wall.f, c(rr + 0.09), c(rr), 0, e + 0.07, look.trim)
        pane(this, wall.f, c(rr), 0.02)
        bar(put.trim, wall.f, -0.018, 0.018, v - rr, v + rr, 0.0, e + 0.045, look.trim, 'k')
        bar(put.trim, wall.f, -rr, rr, v - 0.018, v + 0.018, 0.0, e + 0.04, look.trim, 'k')
        continue
      }
      if (kind === 'hatch' && !front) continue
      const w = Math.min(kind === 'hatch' ? 0.62 : 0.42, B * 0.3)
      const v0 = b.top + (kind === 'hatch' ? 0.12 : rise * 0.18 * k)
      const v1 = Math.min(b.top + rise * (r.spec.kind === 'gambrel' ? 0.62 : 0.5) * k, v0 + (kind === 'hatch' ? 1.35 : 1.05))
      const o = { u0: -w, u1: w, v0, v1, arch: 0 }
      ring(put.trim, wall.f, outline(o, 0.09), outline(o), 0, e + 0.07, look.trim)
      if (kind === 'hatch') {
        bar(put.trim, wall.f, -w, w, v0, v1, 0, e + 0.03, look.door, 'k')
        for (const m of [-1, 1]) {
          const quad: P2[] = m > 0 ? [[-w + 0.01, v0 + 0.01], [-w + 0.15, v0 + 0.01], [w - 0.01, v1 - 0.01], [w - 0.15, v1 - 0.01]] : [[w - 0.15, v0 + 0.01], [w - 0.01, v0 + 0.01], [-w + 0.15, v1 - 0.01], [-w + 0.01, v1 - 0.01]] // prettier-ignore
          plate(put.trim, wall.f, quad, e + 0.03, e + (m > 0 ? 0.05 : 0.055), look.trim, 'k')
        }
        // the beam it is loaded by
        bar(as(put, 'trim', 'wood'), wall.f, -0.06, 0.06, v1 + 0.16, v1 + 0.3, 0, 0.85, look.wood, 'k')
        bar(as(put, 'trim', 'iron'), wall.f, -0.012, 0.012, v1 - 0.12, v1 + 0.17, 0.72, 0.745, [0.03, 0.03, 0.03])
        continue
      }
      pane(this, wall.f, outline(o), 0.02)
      bar(put.trim, wall.f, -0.02, 0.02, v0, v1, 0, e + 0.045, look.trim, 'k')
      bar(put.trim, wall.f, -w, w, (v0 + v1) / 2 - 0.02, (v0 + v1) / 2 + 0.02, 0, e + 0.04, look.trim, 'k')
    }
  }

  /** A chimney through a roof, near its ridge. `side` −1 to 1 along it. */
  chimney(b: Built, side: number, big: number, pots: number) {
    const { spec, top } = b.shape
    const th = (spec.turn * Math.PI) / 2
    const a = side * (spec.A - big - 0.25)
    const back = spec.kind === 'shed' ? -spec.B * 0.5 : -Math.min(spec.B * 0.28, big + 0.22)
    const [x, z] = [b.x + a * Math.cos(th) + back * Math.sin(th), b.z - a * Math.sin(th) + back * Math.cos(th)]
    if (this.taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + big)) return
    this.taken.push({ x, z, r: big })
    const y0 = b.shape.high(x, z) - 0.35
    if (y0 < 0) return
    const y1 = Math.max(top + 0.55, b.shape.high(x, z) + 1)
    const { put, look } = this
    const brick = this.wall === 'brick' && !b.from
    const s = brick ? put.wall : put.stone
    const c = brick ? b.wall : dark(look.stone, 0.96)
    boxAt(s, x - big, x + big, y0, y1, z - big * 0.8, z + big * 0.8, c, '', 0.9)
    boxAt(s, x - big - 0.07, x + big + 0.07, y1 - 0.02, y1 + 0.12, z - big * 0.8 - 0.07, z + big * 0.8 + 0.07, dark(look.stone, 1.05), '', 0.2)
    for (let k = 0; k < pots; k++) {
      const px = x + (k - (pots - 1) / 2) * 0.27
      turned(as(put, 'trim', 'clay'), px, z, [[0.1, y1 + 0.1], [0.085, y1 + 0.38], [0.11, y1 + 0.4], [0.11, y1 + 0.45], [0, y1 + 0.43]], 7, (i) => (i === 4 ? [0.02, 0.018, 0.016] : [0.5, 0.2, 0.1]), { foot: true }) // prettier-ignore
    }
  }

  /** Extra bits by the walls: pots, a bench, a barrel, firewood, something that climbs. */
  yard(b: Built, want: number, climb: 'none' | 'ivy' | 'flowers', grown: number, leaves: number) {
    const d = this.layout.of(`yard ${b.id}`)
    const much = want * (1 - this.thrift * 0.3)
    const side = b.sides[0]
    const door = b.cuts.find((c) => c.side === 0 && c.o.kind !== 'win')
    const skin = this.kindOf(b, 0) === 'logs' ? b.skin : 0.06
    const busy: P2[] = door ? [[door.o.u0 - 0.35, door.o.u1 + 0.35]] : []
    const spot = (half: number): number | null => {
      for (let k = 0; k < 14; k++) {
        const u = d.in(-side.half + half + 0.1, side.half - half - 0.1)
        if (busy.some(([p, q]) => u + half > p && u - half < q)) continue
        if (this.covered(b, side, u - half, u + half, 0, 0.9)) continue
        const p = at(side.f, u, 0.3, 0.4)
        if (this.solids.some((s) => Math.abs(p[0] - s.at[0]) < s.half[0] + half && Math.abs(p[2] - s.at[2]) < s.half[2] + 0.4)) continue
        busy.push([u - half, u + half])
        return u
      }
      return null
    }
    if (side.half > 0.9 && b.foot < 0.1) {
      if (door && much > 0.1 && b.base < 0.45)
        for (const s of [-1, 1]) {
          if (s > 0 && much < 0.4) continue
          const u = s < 0 ? door.o.u0 - 0.42 : door.o.u1 + 0.42
          if (Math.abs(u) > side.half + 0.1 || this.covered(b, side, u - 0.2, u + 0.2, 0, 0.8)) continue
          const kind = d.of('pots')() < 0.5 ? 1 : 0
          pot(this, at(side.f, u, 0, 0.36), 1, kind)
          busy.push([u - 0.25, u + 0.25])
        }
      if (much > 0.35 && d.yes(much)) {
        const u = spot(0.72)
        if (u !== null) bench(this, side.f, u, skin)
      }
      if (much > 0.3 && d.yes(much * 0.8)) {
        const u = spot(0.32)
        if (u !== null) barrel(this, at(side.f, u, 0, skin + 0.36), d.in(0.9, 1.1))
      }
      if (much > 0.5) {
        const u = spot(0.25)
        if (u !== null) pot(this, at(side.f, u, 0, 0.3 + skin), 0.85, d.pick([0, 2, 3]))
      }
    }
    // firewood on a side wall
    if (much > 0.25 && !b.n && b.foot < 0.1 && d.yes(0.35 + much * 0.5)) {
      const w = d.yes() ? 1 : 3
      const q = b.sides[w]
      const half = Math.min(0.85, q.half - 0.5)
      const u = w === 1 ? -q.half * 0.3 : q.half * 0.3
      if (half > 0.4 && !this.covered(b, q, u - half, u + half, 0, 1) && !b.cuts.some((c) => c.side === w && c.o.v0 < 0.9 && c.o.u1 > u - half && c.o.u0 < u + half)) {
        woodPile(this, q.f, u, half, this.kindOf(b, 0) === 'logs' ? b.skin : 0.055)
        this.solids.push({ at: at(q.f, u, 0.35, 0.25), half: [0.25, 0.35, half] })
      }
    }
    if (climb !== 'none') {
      const out = (v: number) => -b.taper * Math.min(1, Math.max(0, (v - b.foot) / (b.top - b.foot)))
      // (on a round wall each flat has a strip of its own)
      const sides = b.n ? (d.yes() ? [1, 2, 3] : [b.n - 1, b.n - 2, b.n - 3]) : [0, d.yes() ? 1 : 3]
      for (const w of sides) {
        const q = b.sides[w]
        const cuts = b.cuts.filter((c) => c.side === w).map((c) => c.o)
        const far = Math.max(0, q.half - 0.45)
        const u = b.n ? -0.1 : w === 0 ? (d.yes() ? -far : far) : q.half * 0.8 * (w === 1 ? -1 : 1)
        // (no taller than its leaves can dress)
        const count = Math.round((leaves * 1.6 * (b.n ? 0.45 : w === 0 ? 1 : 0.7)) / (1 + this.thrift * 0.5))
        const tall = Math.min((b.top - 0.15) * (0.45 + 0.55 * grown) * (b.n ? d.in(0.5, 1) : 1), 1 + count / 38)
        climber(this, q.f, u, tall, b.n ? 0.2 : -Math.sign(u) * Math.min(q.half * 1.5, 0.9 + 1.8 * grown), count, (v) => (this.kindOf(b, v > b.base + b.fh ? 1 : 0) === 'logs' ? [-0.01, b.skin] : [out(v), out(v)]), (a, v) => {
          if (Math.abs(a) > (q.half * (b.hw + out(v + 0.05))) / b.hw - 0.08 || v > b.top - 0.12 || v < 0.03) return false
          if (cuts.some((o) => a > o.u0 - 0.16 && a < o.u1 + 0.16 && v > o.v0 - 0.16 && v < o.v1 + 0.1)) return false
          return !this.covered(b, q, a - 0.1, a + 0.1, v, v + 0.2)
        }, climb === 'flowers' ? this.look.flower : null, tall > 3 ? 1.25 : 1) // prettier-ignore
      }
    }
  }

  /** Steps, lamp and mark at its door. */
  threshold(b: Built, lampOn: boolean, wood: boolean, reach = 0): Frame | null {
    const c = b.cuts.find((q) => q.o.kind === 'door' || q.o.kind === 'barn')
    if (!c) return null
    const f = b.sides[c.side].f
    const o = c.o
    const u = (o.u0 + o.u1) / 2
    const skin = this.kindOf(b, 0) === 'logs' ? b.skin : 0
    let out = reach + 0.1
    if (o.kind === 'barn') {
      // a ramp of earth and stone
      const r = 0.9 + b.base * 2
      plate(this.put.stone, { ...f, o: at(f, u, 0, 0), u: f.n, n: [-f.u[0], 0, -f.u[2]] }, [[0, 0], [r, 0], [0, Math.max(0.03, b.base)]], -(o.u1 - o.u0) / 2 - 0.15, (o.u1 - o.u0) / 2 + 0.15, dark(this.look.stone, 0.9), '', 0.8) // prettier-ignore
      out = r
    } else if (b.base > 0.02)
      out = steps(
        wood ? as(this.put, 'trim', 'wood') : this.put.stone,
        f,
        u,
        (o.u1 - o.u0) / 2 + 0.2,
        b.base,
        reach,
        wood ? this.look.wood : this.look.stone,
        wood ? 0 : 0.5,
        reach ? 0.29 : 0.42,
        wood && b.base > 0.75,
      )
    this.marks.push({ kind: 'door', at: at(f, u, 0, out + 0.35), turn: Math.atan2(f.n[0], f.n[2]), room: [(o.u1 - o.u0) / 2, 0.4], leaf: { deep: out + 0.35 - skin, sill: b.base, high: o.v1 - o.v0 } })
    if (lampOn) {
      const v = Math.min(o.v1 - 0.12, b.base + 1.85)
      for (const s of o.kind === 'barn' ? [-1, 1] : [1]) {
        const lu = s > 0 ? o.u1 + 0.32 : o.u0 - 0.32
        if (
          Math.abs(lu) < b.sides[c.side].half + 0.02 &&
          !b.cuts.some(
            (q) => q !== c && q.side === c.side && q.o.floor === 0 && lu > q.o.u0 - (this.wl.shutters === 'none' ? 0.2 : 0.75) && lu < q.o.u1 + (this.wl.shutters === 'none' ? 0.2 : 0.75),
          ) &&
          !this.covered(b, b.sides[c.side], lu - 0.05, lu + 0.05, v - 0.1, v + 0.2)
        )
          lamp(this, f, lu, v, skin)
      }
    }
    return { ...f, o: at(f, u, 0, 0) }
  }

  /** The bars over a roof of glass. */
  glassRoof(b: Built, q: CoverLook) {
    const { put } = this
    slab(put.glass, b.shape.faces, 0.045, [0.3, 0.42, 0.4], q.color, [0.36, 0.5, 0.5], 0)
    for (const f of b.shape.faces) coverFace(put.trim, f, 0.045, q, this.d.of('bars'), () => false)
    for (const l of [...b.shape.ridges, ...b.shape.hips]) ridgeCap(put.trim, l[0], l[1], 0.05, { ...q, kind: 'metal' })
    for (const l of [...b.shape.eaves, ...b.shape.rakes]) stick(put.trim, up(l[0], 0.03), up(l[1], 0.03), 0.04, q.color)
  }
  /** Bent (crook.ts): what lies open on a wall or a roof is no longer flat against it to the millimetre. */
  bent = false
  /** Bends it all: a house out of a tale (crook.ts). */
  /** `rough`: how much coarser it is cut for the bend, on one with too much in it. */
  lean(k: number, d: Dice, rough = 0) {
    this.bent = true
    const b = this.list[0]
    const turned = b.shape.spec.turn % 2 === 1
    const move = crook(Object.values(this.put), { x: b.x, z: b.z, eave: b.top, top: b.shape.top, long: b.n ? b.hw : turned ? b.hd : b.hw, alongZ: !b.n && turned }, k, d, this.thrift + rough)
    for (const m of [...this.marks, ...this.solids]) m.at = move(m.at)
  }

  /** The thing itself, its middle at the origin. */
  thing(extra: { solids?: boolean } = {}, mid?: P2): [Thing, P2] {
    const parts: Thing['parts'] = {}
    const mats: Record<PartName, SculptMaterialOptions> = {
      wall: WALLS[this.wall],
      upper: WALLS[this.upper],
      stone: WALLS.stone,
      roof: ROOFS[this.cover],
      trim: { roughness: 0.75 },
      glass: { roughness: 0.22, glow: this.cover === 'glass' ? 0.7 : 2.3, doubleSided: true },
      leaf: { roughness: 0.85, doubleSided: true, leaf: true },
    }
    if (extra.solids !== false)
      for (const b of this.list) {
        if (b.id === 'dormer' || b.air) continue
        this.solids.push({ at: [b.x, b.top / 2, b.z], half: b.n ? [b.hw * 0.95, b.top / 2, b.hw * 0.95] : [b.hw, b.top / 2, b.hd] })
      }
    // the middle of what it stands on
    let [x0, x1, z0, z1, y1] = [Infinity, -Infinity, Infinity, -Infinity, 0]
    for (const s of Object.values(this.put))
      for (let k = 0; k < s.p.length; k += 3) {
        x0 = Math.min(x0, s.p[k])
        x1 = Math.max(x1, s.p[k])
        z0 = Math.min(z0, s.p[k + 2])
        z1 = Math.max(z1, s.p[k + 2])
        y1 = Math.max(y1, s.p[k + 1])
      }
    const [cx, cz] = mid ?? [(x0 + x1) / 2, (z0 + z1) / 2]
    const is: Record<PartName, Matter> = {
      wall: WALL_IS[this.wall],
      upper: WALL_IS[this.upper],
      stone: 'stone',
      roof: ROOF_IS[this.cover],
      trim: 'paint',
      glass: 'glass',
      leaf: 'leaf',
    }
    Object.assign(is, this.made, this.made.wall ? { upper: this.made.wall } : {})
    if (is.wall === 'paint' && woody(this.look.wall)) is.wall = 'wood'
    if (is.upper === 'paint' && woody(this.look.upper)) is.upper = 'wood'
    for (const [name, s] of Object.entries(this.put)) {
      const k = drawnAs<PartName>(name)
      if (!s.i.length) continue
      for (let i = 0; i < s.p.length; i += 3) {
        s.p[i] -= cx
        s.p[i + 2] -= cz
      }
      parts[name] = { shape: s, material: this.bent ? { ...mats[k], doubleSided: true } : mats[k], is: madeOf(name) ?? is[k] }
      if (k === 'glass') parts[name].castShadow = false
    }
    const move = <T extends { at: V3 }>(l: T[]): T[] => l.map((m) => ({ ...m, at: [m.at[0] - cx, m.at[1], m.at[2] - cz] as V3 }))
    return [{ parts, size: [(x1 - x0) / 2, y1, (z1 - z0) / 2], solids: move(this.solids), marks: move(this.marks), sway: swaying(parts, 0.15) }, [cx, cz]]
  }
}
const up = (p: V3, y: number): V3 => [p[0], p[1] + y, p[2]]
