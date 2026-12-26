import type { V3 } from '../../../src/lib/sculpt'
import type { Dice } from '../base/dice'
import type { Values } from '../base/rows'
import { thingTris, type Thing } from '../base/thing'
import { bench, clump, LEAF_DARK, LEAF_LIGHT, logBetween, pane, pot, rail, ring, steps, type DoorLook, type Look, type RailLook, type WindowLook } from './dress'
import { balcony, disc, dome, dormers, porch, porchRoof, signs, steppedGables, type PorchPlan } from './fronts'
import { House, type Built, type Volume, type WallKind } from './house'
import { at, bar, boxAt, dark, facing, hex, mix, moved, plate, stick, turned, WHITE, type Frame, type P2 } from './mesh'
import type { Cover, RoofKind } from './roof'
import { awning } from './dress'

// Each kind of building: which volumes it is made of, and what is its own (sails, a wheel, a lantern, glass).

const num = (v: Values, k: string) => v[k] as number
const txt = (v: Values, k: string) => v[k] as string
const yes = (v: Values, k: string) => v[k] as boolean
const IRON: V3 = [0.03, 0.03, 0.035]

export function lookOf(v: Values): Look {
  return { wall: hex(txt(v, 'cWall')), upper: hex(txt(v, 'cUpper')), trim: hex(txt(v, 'cTrim')), roof: hex(txt(v, 'cRoof')), door: hex(txt(v, 'cDoor')), accent: hex(txt(v, 'cAccent')), stone: hex(txt(v, 'cStone')), wood: hex(txt(v, 'cWood')), flower: hex(txt(v, 'cFlower')) } // prettier-ignore
}
/** The roof as the building's walls carry it. */
function roofPlan(v: Values, look: Look, half: number, walls: number) {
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
function start(v: Values, d: Dice, thrift: number): House {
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
  return h
}
const doorOf = (v: Values, wide = 0.96): NonNullable<Volume['door']> => {
  const kind = txt(v, 'door') as DoorLook['kind']
  const w = kind === 'barn' ? 2.3 : kind === 'double' ? 1.45 : wide
  return { wall: 0, at: num(v, 'doorAt') * 0.75, kind, w, h: kind === 'barn' ? 2.5 : 2.12, arch: num(v, 'doorArch') }
}

/** What every building goes through once its volumes stand: openings, walls, roofs, what is laid on them. */
function raise(h: House, v: Values) {
  for (const b of h.list) if (!b.air && b.id !== 'dormer') h.openings(b)
  // how much each window may cost, by how many there are
  const count = h.list.reduce((s, b) => s + b.cuts.length, 0)
  h.rich = Math.max(0, (count <= 10 ? 3 : count <= 17 ? 2 : count <= 30 ? 1 : 0) - h.thrift)
  // and each tile, by how much roof there is
  let area = 0
  for (const b of h.list)
    for (const f of b.shape.faces) for (let k = 1; k + 1 < f.length; k++) {
      const e = [0, 1, 2].map((j) => f[k][j] - f[0][j])
      const g = [0, 1, 2].map((j) => f[k + 1][j] - f[0][j])
      area += Math.hypot(e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]) / 2
    } // prettier-ignore
  const per = { tile: 34, slate: 22, shake: 22, thatch: 5 } as Partial<Record<Cover, number>>
  const grain = Math.max(1, Math.sqrt((area * (per[h.cover] ?? 1)) / 1400)) * (1 + h.thrift * 0.3)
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
    else if (b.from > 0 && b.from < b.floors && !b.jetty) h.course(b, b.sides, b.base + b.from * b.fh - 0.07, 0.14, 0.05, mix(h.look.trim, h.look.wood, 0.3), 'trim', '')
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

// ───────────────────────────── houses, shops, barns, halls ─────────────────────────────

function house(v: Values, d: Dice, thrift: number): House {
  const h = start(v, d, thrift)
  const { look } = h
  const kind = txt(v, 'kind')
  const plan = txt(v, 'plan')
  const m = yes(v, 'mirror') ? -1 : 1
  const [hw, hd] = [num(v, 'wide') / 2, num(v, 'deep') / 2]
  const stilts = num(v, 'stilts')
  const base = stilts > 0.3 ? stilts : num(v, 'base')
  const foot = stilts > 0.3 ? stilts - 0.02 : 0
  const barn = kind === 'barn'
  const floors = num(v, 'floors')
  const fh = barn ? num(v, 'high') + 0.55 : kind === 'hall' ? num(v, 'high') * 1.45 : kind === 'shop' ? Math.max(2.85, num(v, 'high')) : num(v, 'high')
  const face = yes(v, 'face') || kind === 'hall'
  const second = txt(v, 'second') !== 'same'
  const from = second ? (floors > 1 ? 1 : floors) : 0
  const across = face ? hw : hd
  const roof = roofPlan(v, look, across, base - foot + floors * fh)
  const jetty = floors > 1 ? num(v, 'jetty') : 0
  const open: Volume['open'] = kind === 'shop' ? 'shop' : barn ? 'few' : kind === 'hall' ? 'tall' : 'all'
  const main: Volume = {
    id: 'main', x: 0, z: 0, hw, hd, n: 0, foot, base, floors, fh, less: 0, wall: look.wall, upper: second ? look.upper : look.wall, from, jetty, taper: 0,
    roof: { ...roof, turn: face ? 1 : 0 }, open,
    door: doorOf(v),
  } // prettier-ignore
  if (kind === 'hall') main.door!.at = 0
  const flat = ['flat', 'parapet', 'dome'].includes(roof.kind)
  const part = (o: Partial<Volume>): Volume => ({ ...main, jetty: 0, door: undefined, open: open === 'shop' ? 'all' : open, ...o, roof: { ...main.roof, ...o.roof } })
  const top = base + floors * fh
  // (a wing that comes forward turns its ridge to the front, under the house's own)
  const forward = (x: number, w: number, out: number, more: Partial<Volume> = {}) => {
    const z0 = 0
    const z1 = hd + out
    const turned = !flat && roof.kind !== 'shed'
    return part({ x, z: (z0 + z1) / 2, hw: w, hd: (z1 - z0) / 2, roof: { ...roof, turn: turned ? 1 : 0, ends: [roof.ends[0], 0] }, ...more })
  }
  let doorOn: Volume = main
  const list: Volume[] = [main]
  const w2 = Math.min(hd * 0.92, Math.max(1.35, hw * 0.44))
  if (plan === 'ell' || plan === 'pair') {
    const out = Math.max(1, Math.min(2.6, hd * 0.85))
    list.push(forward(m * (hw - w2 - 0.3), w2, out))
    if (plan === 'pair' && hw - w2 * 2 > 0.45) list.push(forward(-m * (hw - w2 - 0.3), w2, out))
    main.door!.at = plan === 'pair' && list.length > 2 ? 0 : -m * 0.35
  } else if (plan === 'tee') {
    const bay = forward(0, Math.min(w2, hw * 0.5), 1.05, { door: main.door, open })
    main.door = undefined
    bay.door!.at = 0
    if (kind === 'shop') bay.open = 'all'
    list.push(bay)
    doorOn = bay
  } else if (plan === 'wing') {
    const w = Math.max(1.4, hw * 0.52)
    const low = Math.max(1, floors - 1)
    list.push(part({ x: m * (hw + w - 0.2), z: -hd * 0.1, hw: w + 0.2, hd: hd * 0.78, floors: low, from: second ? (low > 1 ? 1 : low) : 0, less: low === floors ? 0.38 : 0, roof: { ...roof, turn: 0, ends: m > 0 ? [0, roof.ends[1]] : [roof.ends[0], 0] } })) // prettier-ignore
  } else if (plan === 'lean') {
    const w = Math.max(0.95, Math.min(1.5, hw * 0.34))
    const slope = 0.42
    const high = Math.min(top - (face ? 0.12 : 0.1), base + fh + (floors > 1 ? 0.12 : -0.12))
    const eave = high - (w * 2 + 0.1) * slope
    list.push(part({ x: m * (hw + w - 0.05), z: -hd * 0.06, hw: w + 0.05, hd: hd * 0.8, floors: 1, from: 0, wall: second ? look.upper : mix(look.wall, look.wood, 0.12), less: fh - (eave - base), roof: { ...roof, kind: flat ? roof.kind : 'shed', slope, turn: m > 0 ? 1 : 3, over: 0.25, ends: [0.2, 0.2], flare: false, parapet: flat ? 0.25 : 0 } })) // prettier-ignore
  } else if (plan === 'back') {
    const more = floors < 3
    list.push(part({ x: m * hw * 0.28, z: -hd - hd * 0.45, hw: hw * 0.6, hd: hd * 0.62, floors: floors + (more ? 1 : 0), from: second ? 1 : 0, less: more ? fh * 0.1 : -0.5, roof: { ...roof, turn: roof.kind === 'shed' ? 2 : 0 } })) // prettier-ignore
  } else if (plan === 'turret') {
    const r = Math.max(1.05, Math.min(1.6, hw * 0.34))
    list.push(part({ id: 'turret', x: m * hw * 0.97, z: hd * 0.94, hw: r, hd: r, n: 10, floors: floors + 1, less: fh * (flat ? 0.6 : 0.45), from: 0, wall: second && floors > 1 ? mix(look.wall, look.upper, 0.5) : look.wall, roof: { ...roof, kind: flat ? 'parapet' : 'cone', slope: flat ? 1 : 1.75, over: 0.22, ends: [0, 0], turn: 0, parapet: flat ? 0.22 : 0 } })) // prettier-ignore
    main.door!.at = -m * 0.3
  }
  const built = list.map((q) => h.add(q))
  const body = built[0]
  const own = built[list.indexOf(doorOn)]
  if (num(v, 'dormers') > 0) dormers(h, body, num(v, 'dormers'), txt(v, 'cover') as Cover, look.roof)

  // the porch's roof is told before the windows are let in
  const want = txt(v, 'porch')
  const door = own.door!
  const side = own.sides[0]
  let plan2: PorchPlan | null = null
  let over: Built | null = null
  if (want !== 'none') {
    // where the door will come: the porch goes with it
    const most = Math.max(0, side.half - door.w / 2 - 0.45)
    let u = Math.max(-most, Math.min(most, door.at * side.half))
    for (let k = 0; k < 40 && h.covered(own, side, u - door.w / 2 - 0.3, u + door.w / 2 + 0.3, 0.3, 1.5); k++)
      u = Math.max(-most, Math.min(most, door.at * side.half + (k % 2 ? 1 : -1) * Math.ceil((k + 1) / 2) * 0.2))
    door.at = u / side.half
    let [a, z] = want === 'veranda' ? [-side.half, side.half] : [u - door.w / 2 - (want === 'hood' ? 0.32 : 0.75), u + door.w / 2 + (want === 'hood' ? 0.32 : 0.75)]
    a = Math.max(a, -side.half)
    z = Math.min(z, side.half)
    while (a < u - door.w / 2 - 0.3 && h.covered(own, side, a, a + 0.1, base + 0.3, base + 1.5)) a += 0.1
    while (z > u + door.w / 2 + 0.3 && h.covered(own, side, z - 0.1, z, base + 0.3, base + 1.5)) z -= 0.1
    const one = own.floors === 1
    const gable = want !== 'veranda' && !flat && d.of('porch gable').yes(face ? 0.35 : 0.6)
    const depth = want === 'hood' ? 0.8 : want === 'porch' ? 1.35 : 1.7
    const y = gable ? Math.min(base + door.h + 0.28, base + fh - 0.1) : one ? Math.min(own.top - (face ? 0 : 0.16), base + door.h + 0.95) : base + fh + 0.18
    plan2 = { u0: a, u1: z, depth, y: want === 'hood' && !gable ? base + door.h + 0.55 : y, gable, posts: want !== 'hood', deck: want === 'hood' ? 0 : base }
    over = porchRoof(h, own, 0, plan2, txt(v, 'cover') as Cover, look.roof, own)
  }
  // a balcony takes the windows over the door
  let up: { u: number; y: number } | null = null
  if (yes(v, 'balcony') && floors > 1 && kind !== 'water') {
    up = { u: 0, y: base + fh }
  }
  raiseWith(h, v, () => {
    const cut = own.cuts.find((c) => c.o.kind === 'door' || c.o.kind === 'barn')
    if (up && cut) {
      up.u = (cut.o.u0 + cut.o.u1) / 2
      own.cuts = own.cuts.filter((c) => !(c.side === 0 && c.o.floor === 1 && c.o.u1 > up!.u - 1.1 && c.o.u0 < up!.u + 1.1))
      own.cuts.push({
        side: 0,
        room: 0.2,
        o: { kind: 'win', u0: up.u - 0.5, u1: up.u + 0.5, v0: up.y + 0.1, v1: up.y + Math.min(2.1, fh - 0.4), deep: 0.12, arch: yes(v, 'arch') && h.kindOf(own, 1) !== 'logs' ? 0.4 : 0, floor: 1 },
      })
    }
  })
  const cut = own.cuts.find((c) => c.o.kind === 'door' || c.o.kind === 'barn')!
  const du = (cut.o.u0 + cut.o.u1) / 2
  const dh = (cut.o.u1 - cut.o.u0) / 2
  const railing = txt(v, 'rail') as RailLook
  if (plan2 && over) porch(h, own, 0, over, plan2, railing, du, dh, stilts > 0.3 ? stilts - 0.2 : 0)
  if (up) balcony(h, own.sides[0].f, up.u, 1.02, up.y, railing, yes(v, 'boxes'), ['stone', 'brick', 'clay'].includes(h.wall), own.jetty)
  if (stilts > 0.3) onPosts(h, body, stilts, plan2 && plan2.posts ? plan2 : null, railing, du, dh, d)
  h.threshold(own, yes(v, 'lamp') && txt(v, 'porch') !== 'hood', stilts > 0.3 || h.wall === 'logs' || h.wall === 'boards', plan2?.posts ? plan2.depth : stilts > 0.3 ? 1 : 0)
  if (kind === 'shop') shopFront(h, body, v, over !== null)
  if (kind === 'hall') belfry(h, body)
  if (kind === 'water') wheel(h, body, -m)
  // its chimneys, its gables' windows, what grows and stands by it
  const n = num(v, 'chimneys')
  if (['house', 'shop', 'water'].includes(kind) && !flat)
    for (let k = 0; k < n; k++) h.chimney(body, (k ? 1 : -1) * m * d.of('chimney').in(0.55, 0.98), d.of('chimney').in(0.24, 0.34), 1 + (n < 2 && h.rich > 1 ? 1 : 0))
  const eye = txt(v, 'eye') as Parameters<House['gableEye']>[1]
  if (txt(v, 'roof') !== 'steps') for (const b of built) if (!b.n && b.shape.spec.kind !== 'shed') h.gableEye(b, kind === 'hall' ? 'round' : barn && eye === 'win' ? 'hatch' : eye)
  if (roof.kind === 'dome' || (flat && (h.wall === 'clay' || plan === 'turret'))) desert(h, built, roof.kind === 'dome', d, m)
  else if (roof.kind === 'flat' || roof.kind === 'parapet') roofTop(h, body, d)
  h.yard(body, stilts > 0.3 ? 0 : num(v, 'yard'), stilts > 0.3 ? 'none' : (txt(v, 'climb') as 'none'), num(v, 'grown'), h.rich > 1 ? 190 : 110)
  return h
}
/** `raise`, with something done to the openings before the walls are built round them. */
function raiseWith(h: House, v: Values, change: () => void) {
  const was = h.openings.bind(h)
  const real = h.list.filter((b) => !b.air && b.id !== 'dormer')
  let left = real.length
  h.openings = (b) => {
    was(b)
    if (--left === 0) change()
  }
  raise(h, v)
}

/** The posts under a house over water or a wet field, and its deck. */
function onPosts(h: House, b: Built, high: number, over: PorchPlan | null, railing: RailLook, du: number, dh: number, d: Dice) {
  const { put, look } = h
  const s = put.trim
  const wood = look.wood
  const front = over ? over.depth : 1
  const [x0, x1, z0, z1] = [b.x - b.hw - 0.3, b.x + b.hw + 0.3, b.z - b.hd - 0.3, b.z + b.hd + (over ? 0.3 : front)]
  boxAt(s, x0, x1, high - 0.16, high - 0.012, z0, z1, mix(wood, look.trim, 0.12))
  for (const z of [z0 + 0.35, b.z, b.z + b.hd - 0.1]) boxAt(s, x0 + 0.05, x1 - 0.05, high - 0.36, high - 0.15, z - 0.08, z + 0.08, dark(wood, 0.8))
  const nx = Math.max(2, Math.round((x1 - x0) / 2.1) + 1)
  const nz = Math.max(2, Math.round((z1 - z0) / 2.1) + 1)
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++) {
      const [x, z] = [x0 + 0.25 + ((x1 - x0 - 0.5) * i) / (nx - 1), z0 + 0.3 + ((z1 - z0 - 0.55) * k) / (nz - 1)]
      const lean = d.in(-0.04, 0.04)
      logBetween(s, [x + lean, -0.015, z + lean], [x, high - 0.15, z], 0.1, dark(wood, 0.75), dark(wood, 0.6), 6, 'b')
      if (i && k === nz - 1 && high > 0.9) stick(s, [x0 + 0.25 + ((x1 - x0 - 0.5) * (i - 1)) / (nx - 1), 0.15, z], [x, high - 0.3, z], 0.045, dark(wood, 0.85))
    }
  if (!over) {
    const f = b.sides[0].f
    const e = front - 0.08
    const y = high - 0.02
    for (const [p, q] of [[-b.hw - 0.22, du - dh - 0.3], [du + dh + 0.3, b.hw + 0.22]]) {
      if (q - p > 0.3) rail(s, at(f, p, y, e), at(f, q, y, e), 0.85, railing, look.trim)
      for (const u of [p, q]) if (q - p > 0.3) bar(s, f, u - 0.05, u + 0.05, y, y + 0.95, e - 0.05, e + 0.05, look.trim, 'b')
    } // prettier-ignore
    for (const u of [-b.hw - 0.22, b.hw + 0.22]) rail(s, at(f, u, y, 0.05), at(f, u, y, e), 0.85, railing, look.trim)
  }
}

function shopFront(h: House, body: Built, v: Values, roofed: boolean) {
  const f = body.sides[0].f
  const wide = body.sides[0].half
  const head = body.base + 2.42
  const free: P2 = [-wide, wide]
  while (free[0] < 0 && h.covered(body, body.sides[0], free[0], free[0] + 0.1, body.base + 1, body.base + 2)) free[0] += 0.1
  while (free[1] > 0 && h.covered(body, body.sides[0], free[1] - 0.1, free[1], body.base + 1, body.base + 2)) free[1] -= 0.1
  const [mid, half] = [(free[0] + free[1]) / 2, (free[1] - free[0]) / 2]
  const skin = h.wall === 'logs' ? body.skin : 0
  const g = moved(f, 0, 0, skin)
  const { look } = h
  if (yes(v, 'awning') && !roofed && half > 0.8) {
    awning(h.put.trim, moved(f, 0, 0, skin - 0.02), mid - half + 0.18, mid + half - 0.18, head + 0.18, 1.05, 0.42, look.accent, mix(look.trim, WHITE, 0.5))
    for (const u of [mid - half + 0.24, mid + half - 0.24]) stick(h.put.trim, at(g, u, head - 0.45, 0), at(g, u, head - 0.26, 0.98), 0.018, IRON)
  }
  if (yes(v, 'sign')) {
    const tall = body.floors > 1
    const long = tall && !body.jetty ? Math.min(1.7, half - 0.35) : 0
    signs(h, g, mid, long, body.base + body.fh - 0.12, half > 1 && !roofed ? mid + (half - 0.12) * (yes(v, 'mirror') ? -1 : 1) : null)
  }
}
/** A little open tower for a bell, on the ridge over the door. */
function belfry(h: House, b: Built) {
  const { put, look } = h
  const spec = b.shape.spec
  const flat = !b.shape.faces.length || spec.kind === 'flat'
  const z = b.z + b.hd - (spec.kind === 'gable' && !flat ? 0.75 : Math.min(b.hd, b.hw + 0.4))
  const r = 0.46
  const y = Math.min(b.shape.high(b.x, z), b.shape.high(b.x, z + r)) - (flat ? 0.1 : 0.55)
  const y1 = b.shape.high(b.x, z) + 0.42 + (flat ? 0.2 : 0)
  const s = put.trim
  const c = look.trim
  boxAt(s, b.x - r, b.x + r, y, y1, z - r, z + r, c)
  boxAt(s, b.x - r - 0.06, b.x + r + 0.06, y1 - 0.02, y1 + 0.08, z - r - 0.06, z + r + 0.06, dark(c, 0.92))
  for (const i of [-1, 1]) for (const k of [-1, 1]) boxAt(s, b.x + i * (r - 0.07) - 0.06, b.x + i * (r - 0.07) + 0.06, y1 + 0.06, y1 + 0.95, z + k * (r - 0.07) - 0.06, z + k * (r - 0.07) + 0.06, c)
  boxAt(s, b.x - r - 0.04, b.x + r + 0.04, y1 + 0.93, y1 + 1.05, z - r - 0.04, z + r + 0.04, dark(c, 0.92))
  turned(put.roof, b.x, z, [[0.78, y1 + 1.03], [0.4, y1 + 1.5], [0, y1 + 2.35]], 4, dark(look.roof, 0.95), { foot: true, spin: 0.5, surf: 1 }) // prettier-ignore
  turned(s, b.x, z, [[0.05, y1 + 2.2], [0.03, y1 + 2.42], [0.075, y1 + 2.5], [0, y1 + 2.62]], 6, [0.6, 0.4, 0.1], { foot: true }) // prettier-ignore
  // the bell
  turned(s, b.x, z, [[0.2, y1 + 0.4], [0.17, y1 + 0.46], [0.12, y1 + 0.66], [0.08, y1 + 0.75], [0.02, y1 + 0.78], [0.02, y1 + 0.95]], 8, [0.62, 0.4, 0.1], { foot: true }) // prettier-ignore
}
/** A water wheel at one side, turning in its own stone trough. */
function wheel(h: House, b: Built, side: number) {
  const { put, look } = h
  const s = put.trim
  const x = b.x + side * (b.hw + 0.55)
  const r = Math.min(1.75, b.top * 0.52)
  const [cy, cz] = [r + 0.12, b.z + b.hd * 0.05]
  const wood = mix(look.wood, [0.2, 0.2, 0.12], 0.2)
  const n = 12
  const circle = (q: number): P2[] => Array.from({ length: n }, (_, k) => [Math.cos((k / n) * Math.PI * 2) * q, cy + Math.sin((k / n) * Math.PI * 2) * q])
  for (const d of [-0.27, 0.27]) {
    const f: Frame = { o: [x + d, 0, cz], u: [0, 0, -1], n: [1, 0, 0] }
    const g: Frame = { o: [x + d, 0, cz], u: [0, 0, 1], n: [-1, 0, 0] }
    for (const w of [f, g]) ring(s, w, circle(r), circle(r - 0.2), 0, 0.035, dark(wood, d > 0 ? 1.05 : 0.95))
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI + 0.2
      stick(s, at(f, Math.cos(a) * (r - 0.1), cy + Math.sin(a) * (r - 0.1), 0), at(f, -Math.cos(a) * (r - 0.1), cy - Math.sin(a) * (r - 0.1), 0), 0.045, wood)
    }
  }
  const f: Frame = { o: [x, 0, cz], u: [0, 0, -1], n: [1, 0, 0] }
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * Math.PI * 2
    const [c, q] = [Math.cos(a), Math.sin(a)]
    const p = (l: number, w: number): P2 => [c * l - q * w, cy + q * l + c * w]
    plate(s, f, [p(r - 0.36, -0.02), p(r + 0.02, -0.02), p(r + 0.02, 0.02), p(r - 0.36, 0.02)], -0.26, 0.26, dark(wood, 0.85))
  }
  logBetween(s, [b.x + side * (b.hw - 0.05), cy, cz], [x + side * 0.55, cy, cz], 0.1, dark(wood, 0.8), dark(wood, 1.3), 7)
  const o = x + side * 0.48
  // the pier that carries its axle, the trough's walls and the water
  boxAt(put.stone, Math.min(o, o + side * 0.34), Math.max(o, o + side * 0.34), 0, cy + 0.02, cz - 0.3, cz + 0.3, look.stone, 'b', 0.9)
  boxAt(put.stone, Math.min(o, o + side * 0.24), Math.max(o, o + side * 0.24), 0, 0.42, cz - r - 0.5, cz + r + 0.5, look.stone, 'b', 0.9)
  const [w0, w1] = [Math.min(b.x + side * (b.hw - 0.05), o + side * 0.02), Math.max(b.x + side * (b.hw - 0.05), o + side * 0.02)]
  boxAt(s, w0, w1, 0, 0.27, cz - r - 0.45, cz + r + 0.45, [0.1, 0.27, 0.32], 'b')
  // the chute that brings the water over it
  const cz0 = cz - r - 0.4
  const y = cy + r + 0.08
  for (const i of [-0.27, 0.22]) boxAt(s, x + i, x + i + 0.05, y, y + 0.24, cz0, cz - 0.1, wood)
  boxAt(s, x - 0.27, x + 0.27, y - 0.05, y + 0.02, cz0, cz - 0.1, dark(wood, 0.9))
  boxAt(s, x - 0.22, x + 0.22, y + 0.02, y + 0.15, cz0 + 0.02, cz - 0.09, [0.16, 0.38, 0.44])
  for (const i of [-0.22, 0.22]) boxAt(s, x + i - 0.05, x + i + 0.05, 0, y - 0.02, cz0 + 0.05, cz0 + 0.15, dark(wood, 0.8), 'b')
  h.solids.push({ at: [x, r, cz], half: [0.8, r, r + 0.5] })
}
/** A clay house's own: beam ends under its edge, domes, a ladder to the roof. */
function desert(h: House, list: Built[], domed: boolean, d: Dice, m: number) {
  const { put, look } = h
  list.forEach((b) => {
    if (b.id === 'dormer' || b.air) return
    if (h.wall === 'clay' && !b.n)
      for (const w of [0, 1, 3]) {
        const s = b.sides[w]
        const n = Math.max(2, Math.round((s.half * 2) / 0.95))
        for (let k = 0; k < n; k++) {
          const u = -s.half + ((k + 0.5) * s.half * 2) / n
          const v = b.top - 0.1
          if (h.covered(b, s, u - 0.05, u + 0.05, v - 0.05, v + 0.05)) continue
          logBetween(put.trim, at(s.f, u, v, -0.02), at(s.f, u, v, 0.27), 0.065, look.wood, mix(look.wood, WHITE, 0.25), 5, 'a')
        }
      }
    if (b.n ? b.id !== 'turret' : !domed) return
    const r = Math.min(b.hw, b.hd) * (b.n ? 0.9 : 0.72)
    const two = !b.n && Math.max(b.hw, b.hd) / Math.min(b.hw, b.hd) > 1.55
    if (two) for (const q of [-1, 1]) dome(h, b.x + (b.hw > b.hd ? q * b.hw * 0.48 : 0), b.z + (b.hw > b.hd ? 0 : q * b.hd * 0.48), b.top, r * (q === m ? 0.92 : 0.7), look.roof)
    else dome(h, b.x, b.z, b.top, r, look.roof)
  })
  const b = list[0]
  if (h.wall === 'clay' && !b.n && d.of('ladder').yes(0.6)) {
    const w = m > 0 ? 3 : 1
    const s = b.sides[w]
    const u = s.half * 0.35 * (w === 1 ? 1 : -1)
    const y = b.top + (b.roof.parapet ?? 0) + 0.35
    if (!h.covered(b, s, u - 0.3, u + 0.3, 0.2, b.top - 0.2) && !b.cuts.some((c) => c.side === w && c.o.u1 > u - 0.35 && c.o.u0 < u + 0.35)) ladder(h, s.f, u, y, 0.75, 0.06)
  }
}
/** A ladder leaning on a wall. */
function ladder(h: House, f: Frame, u: number, y: number, out: number, near: number) {
  const s = h.put.trim
  const c = h.look.wood
  for (const m of [-0.21, 0.21]) stick(s, at(f, u + m, 0, out), at(f, u + m, y, near), 0.032, c)
  const n = Math.floor(y / 0.42)
  for (let k = 1; k < n; k++) {
    const t = k / n
    stick(s, at(f, u - 0.21, y * t, out + (near - out) * t), at(f, u + 0.21, y * t, out + (near - out) * t), 0.022, dark(c, 1.1), false)
  }
}
/** What stands on a flat roof: a hatch, a pot of green. */
function roofTop(h: House, b: Built, d: Dice) {
  const { put, look } = h
  const y = b.top + (b.shape.spec.kind === 'flat' ? b.shape.spec.thick : 0.02)
  const x = b.x + d.in(-0.4, 0.4) * b.hw
  boxAt(b.from ? put.upper : put.wall, x - 0.55, x + 0.55, y - 0.03, y + 0.62, b.z - b.hd * 0.45 - 0.4, b.z - b.hd * 0.45 + 0.4, b.from ? b.upper : b.wall, '', 1)
  boxAt(put.trim, x - 0.62, x + 0.62, y + 0.6, y + 0.68, b.z - b.hd * 0.45 - 0.47, b.z - b.hd * 0.45 + 0.47, look.trim)
}

// ───────────────────────────── a row of houses ─────────────────────────────

function terrace(v: Values, d: Dice, thrift: number, others: { wall: V3; door: V3; accent: V3 }[]): House {
  const h = start(v, d, thrift)
  const { look } = h
  const wide = num(v, 'wide')
  const n = Math.max(2, Math.min(3, Math.round(wide / 3.6)))
  const hd = num(v, 'deep') / 2
  const fh = num(v, 'high')
  const floors = num(v, 'floors')
  const second = txt(v, 'second') !== 'same'
  const shares = Array.from({ length: n }, () => d.of('share').in(0.88, 1.12))
  const total = shares.reduce((a, b) => a + b, 0)
  const face = yes(v, 'face') || txt(v, 'roof') === 'steps'
  let x = -wide / 2
  const built = shares.map((s, k) => {
    const q = d.of(`house ${k}`)
    const w = (wide * s) / total / 2
    const own = others[k % others.length]
    const roof = roofPlan(v, look, face ? w : hd, floors * fh)
    const f = Math.max(1, Math.min(3, floors + (k % 2 ? 0 : q.pick([0, 0, 1]))))
    const b = h.add({
      id: `row ${k}`, x: x + w, z: (k % 2 ? -0.14 : 0.1) + q.in(-0.05, 0.05), hw: w - 0.005, hd: hd + q.in(-0.08, 0.08), n: 0, foot: 0, base: num(v, 'base'), floors: f, fh, less: -q.in(0, 0.4),
      wall: own.wall, upper: second ? mix(look.upper, own.wall, 0.4) : own.wall, from: second ? 1 : 0, jetty: 0, taper: 0,
      roof: { ...roof, kind: face && roof.kind === 'hip' ? 'gable' : roof.kind, turn: face ? 1 : 0, ends: face ? [roof.ends[0], roof.ends[1]] : [k === 0 ? roof.ends[0] : 0.05, k === n - 1 ? roof.ends[1] : 0.05], over: face ? Math.min(0.06, roof.over) : roof.over, color: mix(look.roof, dark(look.roof, 0.75), q()) },
      open: 'all',
      door: { ...doorOf(v, 0.9), at: (k % 2 ? 1 : -1) * 0.45 },
    }) // prettier-ignore
    x += w * 2
    return { b, own }
  })
  const flat = built[0].b.shape.faces.length === 0 || built[0].b.shape.spec.kind === 'flat'
  // each house has its own door and shutters
  const dress = h.dressing.bind(h)
  h.dressing = (b) => {
    const own = built.find((q) => q.b === b)?.own
    if (own) h.look = { ...look, door: own.door, accent: own.accent }
    dress(b)
    h.look = look
  }
  const up: { b: Built; u: number; y: number }[] = []
  raiseWith(h, v, () => {
    if (!yes(v, 'balcony')) return
    for (const { b } of built.filter((_, k) => k % 2 === 0)) {
      if (b.floors < 2) continue
      const y = b.base + b.fh
      b.cuts = b.cuts.filter((c) => !(c.side === 0 && c.o.floor === 1 && c.o.u1 > -0.95 && c.o.u0 < 0.95))
      b.cuts.push({ side: 0, room: 0.1, o: { kind: 'win', u0: -0.5, u1: 0.5, v0: y + 0.1, v1: y + Math.min(2.05, fh - 0.4), deep: 0.12, arch: 0, floor: 1 } })
      up.push({ b, u: 0, y })
    }
  })
  for (const q of up) balcony(h, q.b.sides[0].f, q.u, Math.min(1, q.b.hw - 0.25), q.y, txt(v, 'rail') as RailLook, yes(v, 'boxes'), true)
  built.forEach(({ b }, k) => {
    h.threshold(b, yes(v, 'lamp') && k % 2 === 0, false)
    if (num(v, 'chimneys') > (k % 2 ? 1 : 0) && !flat) h.chimney(b, k % 2 ? 0.8 : -0.8, 0.27, 2)
    if (face && txt(v, 'roof') !== 'steps') h.gableEye(b, txt(v, 'eye') as 'win')
  })
  h.yard(built[Math.floor(n / 2)].b, num(v, 'yard'), txt(v, 'climb') as 'none', num(v, 'grown'), 110)
  return h
}

// ───────────────────────────── round ones ─────────────────────────────

function round(v: Values, d: Dice, thrift: number): House {
  const h = start(v, d, thrift)
  const { look, put } = h
  const kind = txt(v, 'kind')
  const r = num(v, 'wide') / 2
  const n = 12
  const floors = num(v, 'floors')
  const fh = num(v, 'high')
  const base = kind === 'silo' ? 0 : num(v, 'base')
  const flat = txt(v, 'roof') === 'flat'
  const domed = txt(v, 'roof') === 'dome'
  const cover = txt(v, 'cover') as Cover
  const taper = kind === 'mill' ? r * 0.26 : kind === 'light' ? r * 0.3 : kind === 'tower' ? r * 0.06 : 0
  const top = r - taper
  const slope = Math.min(2.4, Math.max(0.75, Math.tan((num(v, 'pitch') * Math.PI) / 180) * 1.25))
  const main: Volume = {
    id: 'main', x: 0, z: 0, hw: r, hd: r, n, foot: 0, base, floors, fh, less: 0, wall: look.wall, upper: look.wall, from: 0, jetty: 0, taper,
    roof: { kind: kind === 'light' || flat ? 'parapet' : domed || kind === 'silo' || kind === 'mill' ? 'dome' : 'cone', slope, over: kind === 'dove' ? 0.4 : Math.min(0.5, num(v, 'over')), ends: [0, 0], turn: 0, cover, color: look.roof, flare: yes(v, 'flare'), parapet: kind === 'light' ? 0 : flat ? 0.5 : 0 },
    open: kind === 'silo' || kind === 'dove' ? 'none' : 'all',
    door: kind === 'silo' ? undefined : { ...doorOf(v, 0.9), at: 0, w: kind === 'dove' ? 0.7 : 0.88, h: kind === 'dove' ? 1.6 : 2.05 },
    bands: kind === 'light' ? look.accent : undefined,
  } // prettier-ignore
  if (main.door && (main.door.kind === 'barn' || main.door.kind === 'double')) main.door.kind = 'planks'
  const b = h.add(main)
  raise(h, v)
  if (kind !== 'silo') h.threshold(b, yes(v, 'lamp') && r > 1.25, false)
  const y = b.top
  const tower = kind === 'tower' || kind === 'dove'
  if (tower && !flat && !domed) {
    // the point of its roof
    const t = b.shape.top + b.shape.spec.thick
    turned(put.trim, 0, 0, [[0.09, t - 0.12], [0.05, t + 0.12], [0.11, t + 0.2], [0.03, t + 0.32], [0, t + 0.65]], 6, look.accent, { foot: true }) // prettier-ignore
  }
  if (tower) h.course(b, b.sides.map((s) => ({ ...s, half: (s.half * top) / r, f: moved(s.f, 0, 0, -taper) })), y - 0.2, 0.2, 0.09, look.stone, 'stone') // prettier-ignore
  if (domed && kind !== 'mill' && kind !== 'silo') dome(h, 0, 0, y, top * 1.0, look.roof, 16)
  if (flat && kind === 'tower') {
    // teeth round its top
    for (let k = 0; k < n; k++) {
      const s = b.sides[k]
      const hh = (s.half * top) / r
      const f = moved(s.f, 0, 0, -taper)
      if (k % 2 === 0) bar(put.wall, f, -hh * 0.96, hh * 0.96, y + 0.48, y + 0.95, -0.2, 0.0, b.wall, '', 1)
    }
  }
  if (kind === 'silo') {
    dome(h, 0, 0, y - 0.05, r * 0.99, look.roof, 16, 0.62)
    const k = Math.round(y / 0.9)
    for (let i = 1; i < k; i++) turned(put.trim, 0, 0, [[r * 0.98, (y * i) / k], [r + 0.035, (y * i) / k], [r + 0.035, (y * i) / k + 0.07], [r * 0.98, (y * i) / k + 0.07]], n, look.accent, { spin: 0.5 }) // prettier-ignore
    turned(put.trim, 0, 0, [[r * 0.98, y - 0.12], [r + 0.08, y - 0.12], [r + 0.08, y + 0.16], [r * 0.98, y + 0.16]], n, look.trim, { spin: 0.5 }) // prettier-ignore
    const f = moved(b.sides[1].f, 0)
    for (const m of [-0.2, 0.2]) stick(put.trim, at(f, m, 0, 0.16), at(f, m, y + 0.1, 0.16), 0.028, look.trim)
    const c = Math.floor(y / 0.42)
    for (let i = 1; i <= c; i++) stick(put.trim, at(f, -0.2, i * 0.42, 0.16), at(f, 0.2, i * 0.42, 0.16), 0.02, look.trim, false)
    for (let i = 1; i < 4; i++) for (const m of [-0.2, 0.2]) bar(put.trim, f, m - 0.02, m + 0.02, (y * i) / 4 - 0.02, (y * i) / 4 + 0.02, 0, 0.16, look.trim, 'k')
    // the chute low at the front, and the pipe that fills it
    const g = b.sides[0].f
    bar(put.trim, g, -0.42, 0.42, 0.7, 1.55, -0.05, 0.09, look.trim)
    bar(put.trim, g, -0.34, 0.34, 0.78, 1.47, 0.09, 0.12, look.door, 'k')
    bar(put.trim, g, -0.25, 0.25, 0.45, 0.62, 0, 0.4, dark(look.trim, 0.8), 'k')
    logBetween(put.trim, [-r - 0.34, 0, 0.2], [-r - 0.34, y + r * 0.4, 0.2], 0.09, look.trim, look.trim, 7, 'a')
    logBetween(put.trim, [-r - 0.34, y + r * 0.36, 0.2], [-0.2, y + r * 0.72, 0], 0.085, look.trim, look.trim, 7)
    for (const t of [0.3, 0.7]) stick(put.trim, [-r * 0.9, y * t, 0.2], [-r - 0.34, y * t, 0.2], 0.03, look.trim)
    h.marks.push({ kind: 'door', at: at(g, 0, 0, 0.8), turn: 0 })
  }
  if (kind === 'dove') pigeons(h, b, d)
  if (kind === 'light') lantern(h, y, top)
  if (kind === 'mill') sails(h, b, top, d)
  h.yard(b, num(v, 'yard') * 0.6, txt(v, 'climb') as 'none', num(v, 'grown'), 150)
  return h
}
/** A dovecote's little doors, their ledges, and who lives there. */
function pigeons(h: House, b: Built, d: Dice) {
  const { put, look } = h
  const from = Math.max(2.1, b.base + 1.9)
  const rows = Math.max(1, Math.min(4, Math.floor((b.top - 0.35 - from) / 0.52)))
  for (let j = 0; j < rows; j++) {
    const v = from + j * 0.52
    b.sides.forEach((s, w) => {
      const f = s.f
      bar(put.trim, f, -s.half, s.half, v - 0.07, v, 0, 0.16, look.trim, 'k')
      const holes = s.half > 0.36 ? [-s.half * 0.5, s.half * 0.5] : [0]
      for (const u of holes) {
        const o = { u0: u - 0.085, u1: u + 0.085, v0: v, v1: v + 0.27, arch: 0.085 }
        const p: P2[] = [[o.u0, v], [o.u1, v], [o.u1, v + 0.18], [u + 0.05, v + 0.255], [u - 0.05, v + 0.255], [o.u0, v + 0.18]] // prettier-ignore
        plate(put.trim, f, p, 0, 0.012, [0.025, 0.02, 0.016], 'k')
        if ((w + j) % 5 === 0 && d.yes(0.75)) {
          // a white dove
          const q = at(f, u + 0.03, v, 0.1)
          const white: V3 = [0.85, 0.84, 0.8]
          turned(put.trim, q[0], q[2], [[0.03, v], [0.07, v + 0.05], [0.055, v + 0.12], [0.032, v + 0.15], [0.038, v + 0.19], [0, v + 0.225]], 6, white, { foot: true }) // prettier-ignore
          const t = at(f, u + 0.12, v + 0.05, 0.1)
          stick(put.trim, [q[0], v + 0.07, q[2]], t, 0.035, dark(white, 0.9), true, 0.015)
        }
      }
    })
  }
}
/** A lighthouse's gallery, its lantern and its cap. */
function lantern(h: House, y: number, r: number) {
  const { put, look } = h
  const s = put.trim
  const out = r + 0.42
  turned(put.stone, 0, 0, [[r - 0.03, y - 0.38], [out, y - 0.02], [out + 0.04, y + 0.06], [out + 0.04, y + 0.14]], 12, look.trim, { top: true, foot: true, spin: 0.5, surf: 0 }) // prettier-ignore
  const n = 12
  const p = (k: number, q: number, v: number): V3 => [Math.sin(((k + 0.5) / n) * Math.PI * 2) * q, v, Math.cos(((k + 0.5) / n) * Math.PI * 2) * q]
  const e = out - 0.04
  for (let k = 0; k < n; k++) {
    stick(s, p(k, e, y + 0.12), p(k, e, y + 0.98), 0.026, IRON)
    for (const v of [0.55, 0.95]) stick(s, p(k, e, y + v), p(k + 1, e, y + v), 0.02, IRON)
  }
  const g = r * 0.66
  const y0 = y + 0.12
  turned(put.stone, 0, 0, [[g + 0.05, y0], [g + 0.05, y0 + 0.4]], 10, look.wall, { top: true, foot: true, surf: 0.2 }) // prettier-ignore
  turned(
    put.glass,
    0,
    0,
    [
      [g, y0 + 0.38],
      [g, y0 + 1.42],
    ],
    10,
    (i) => (i ? [0.5, 0.36, 0.16] : [0.62, 0.42, 0.14]),
  )
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2
    stick(s, [Math.sin(a) * g, y0 + 0.38, Math.cos(a) * g], [Math.sin(a) * g, y0 + 1.42, Math.cos(a) * g], 0.028, look.trim)
  }
  turned(put.roof, 0, 0, [[g + 0.2, y0 + 1.38], [g + 0.2, y0 + 1.46], [g * 0.72, y0 + 1.78], [g * 0.25, y0 + 2.05], [0.07, y0 + 2.18]], 12, dark(look.accent, 0.95), { foot: true, top: true, surf: 0.4 }) // prettier-ignore
  turned(s, 0, 0, [[0.06, y0 + 2.12], [0.12, y0 + 2.26], [0.06, y0 + 2.38], [0.02, y0 + 2.42], [0, y0 + 2.9]], 6, look.accent, { foot: true }) // prettier-ignore
  h.marks.push({ kind: 'light', at: [0, y0 + 0.9, 0] })
}
/** A windmill's cap and its four sails. */
function sails(h: House, b: Built, r: number, d: Dice) {
  const { put, look } = h
  const s = put.trim
  const y = b.top
  turned(put.stone, 0, 0, [[r - 0.02, y - 0.14], [r + 0.13, y - 0.04], [r + 0.13, y + 0.1]], 12, look.stone, { spin: 0.5, foot: true, top: true, surf: 0.2 }) // prettier-ignore
  // the cap: a boat-shaped hood of boards
  const c = look.roof
  const p: P2[] = [[r * 1.04, y + 0.08], [r * 1.1, y + 0.3], [r * 1.0, y + r * 0.62], [r * 0.7, y + r * 1.08], [r * 0.3, y + r * 1.32], [0, y + r * 1.38]] // prettier-ignore
  turned(put.roof, 0, 0, p, 12, (i) => dark(c, 0.86 + i * 0.05), { foot: true, spin: 0.5, surf: 1 })
  turned(s, 0, 0, [[0.05, y + r * 1.35], [0.09, y + r * 1.38 + 0.1], [0, y + r * 1.38 + 0.32]], 6, look.accent, { foot: true }) // prettier-ignore
  const cy = y + r * 0.45
  const z1 = r * 1.1 + 0.62
  logBetween(s, [0, cy, 0.2], [0, cy, z1], 0.14, look.wood, dark(look.wood, 1.4), 8, 'a')
  const f: Frame = { o: [0, cy, z1 - 0.14], u: [1, 0, 0], n: [0, 0, 1] }
  const long = Math.min(cy - 0.55, 2.4 + r * 1.1)
  const spin = d.of('sails').in(0.15, 0.7)
  const cloth = mix(look.trim, WHITE, 0.35)
  for (let k = 0; k < 4; k++) {
    const a = spin + (k * Math.PI) / 2
    const [cs, sn] = [Math.cos(a), Math.sin(a)]
    const g = (l: number, w: number): P2 => [cs * l - sn * w, sn * l + cs * w]
    const quad = (l0: number, l1: number, w0: number, w1: number): P2[] => [g(l0, w0), g(l1, w0), g(l1, w1), g(l0, w1)]
    plate(s, f, quad(0, long, -0.055, 0.055), -0.05, 0.05, look.wood)
    // the lattice, and the cloth laid on most of it
    const [w0, w1] = [0.05, 0.62]
    plate(s, f, quad(long * 0.2, long * 0.98, w1 - 0.05, w1), -0.025, 0.025, look.wood)
    const m = 6
    for (let i = 0; i <= m; i++) {
      const l = long * (0.21 + (0.755 * i) / m)
      plate(s, f, quad(l - 0.022, l + 0.022, 0, w1), -0.022, 0.022, look.wood)
    }
    plate(s, f, quad(long * 0.22, long * (0.72 + (k % 2) * 0.22), w0, w1 - 0.04), -0.035, -0.02, cloth)
    plate(s, f, quad(long * 0.2, long * 0.98, -0.2, -0.05), -0.02, 0.02, dark(look.wood, 1.15))
  }
  disc(h, f, 0, 0, 0.2, 0.05, 0.16, look.accent, '')
}

// ───────────────────────────── a greenhouse, a pavilion ─────────────────────────────

function greenhouse(v: Values, d: Dice, thrift: number): House {
  const h = start(v, d, thrift)
  h.cover = 'glass'
  const { look, put } = h
  const [hw, hd] = [num(v, 'wide') / 2, num(v, 'deep') / 2]
  const face = yes(v, 'face')
  const hip = txt(v, 'roof') === 'hip'
  const kind: RoofKind = hip ? 'hip' : txt(v, 'roof') === 'shed' ? 'shed' : 'gable'
  const slope = Math.min(1.1, Math.max(0.35, Math.tan((num(v, 'pitch') * Math.PI) / 180)))
  const low = 0.55
  const eave = low + num(v, 'high') * 0.68
  const s = put.trim
  const c = look.trim
  // a low wall, closed on top
  const foot = h.add({
    id: 'foot',
    x: 0,
    z: 0,
    hw,
    hd,
    n: 0,
    foot: 0,
    base: 0,
    floors: 1,
    fh: low,
    less: 0,
    wall: look.wall,
    upper: look.wall,
    from: 0,
    jetty: 0,
    taper: 0,
    roof: { kind: 'dome', slope, over: 0, ends: [0, 0], turn: 0, cover: 'glass', color: look.wall },
    open: 'none',
  })
  const box = h.add({
    ...foot,
    id: 'glass',
    foot: low,
    base: low,
    fh: eave - low,
    roof: { ...foot.roof, kind, slope: kind === 'shed' ? 0.35 : slope, turn: face ? 1 : 0 },
    hw: hw - 0.05,
    hd: hd - 0.05,
  })
  h.walls(foot)
  h.course(foot, foot.sides, low - 0.02, 0.07, 0.05, look.stone, 'stone', '')
  // the glass is one closed body, its foot green with what grows behind it
  const green: V3 = [0.13, 0.24, 0.1]
  const sky: V3 = [0.34, 0.47, 0.46]
  const g = new House(look, d, 'plaster', 'plaster', 'glass', h.win, h.wl, h.dl)
  const gb = g.add({ ...box, wall: sky, upper: sky })
  g.walls(gb)
  g.put.wall.paint((_x, y) => mix(green, sky, Math.min(1, Math.max(0, (y - low - 0.25) / 0.9))), 0)
  put.glass.add(g.put.wall)
  const door = { u: 0, half: 0.5, v1: Math.min(eave - 0.12, 2.05) }
  // the bars: up every wall, round it, and over the roof
  box.sides.forEach((side, w) => {
    const n = Math.max(2, Math.round((side.half * 2) / 0.72))
    const f = side.f
    for (let k = 0; k <= n; k++) {
      const u = -side.half + (side.half * 2 * k) / n
      if (w === 0 && Math.abs(u) < door.half + 0.05) continue
      const e = k === 0 || k === n ? 0.055 : 0.028
      const uu = Math.max(-side.half + e - 0.03, Math.min(side.half - e + 0.03, u))
      bar(s, f, uu - e, uu + e, low, eave, -0.02, 0.05, c, 'k')
    }
    for (const y of [eave - 0.05, low + (eave - low) * 0.55]) bar(s, f, -side.half - (w % 2 ? 0 : 0.06), side.half + (w % 2 ? 0 : 0.06), y, y + 0.06, -0.02, y > eave - 0.1 ? 0.065 : 0.035, c, 'k')
    // what grows inside, seen through the glass
    const m = Math.round(side.half * 2 / 0.36) // prettier-ignore
    for (let k = 0; k < m; k++) {
      const u = -side.half + (side.half * 2 * (k + 0.5)) / m + d.in(-0.08, 0.08)
      if (w === 0 && Math.abs(u) < door.half + 0.15) continue
      const high = low + d.in(0.35, (eave - low) * 0.8)
      const lw = d.in(0.08, 0.16)
      const tip: P2[] = [[u, low + 0.05], [u + lw, low + (high - low) * 0.5], [u + d.in(-0.08, 0.08), high], [u - lw, low + (high - low) * 0.45]] // prettier-ignore
      plate(put.glass, f, tip, -0.001, 0.008 + (k % 2) * 0.006, mix(LEAF_DARK, LEAF_LIGHT, d.in(0.25, 0.8)), 'k')
      if (d.yes(0.4)) {
        const [x, y] = [u + d.in(-0.1, 0.1), low + (high - low) * d.in(0.5, 0.95)]
        plate(put.glass, f, [[x - 0.05, y], [x, y - 0.05], [x + 0.05, y], [x, y + 0.05]], -0.001, 0.02, d.yes() ? look.flower : [0.6, 0.1, 0.05], 'k') // prettier-ignore
      }
    }
  })
  const q = coverLook2(c)
  h.glassRoof(box, q)
  // its door
  const f = box.sides[0].f
  bar(s, f, -door.half - 0.07, door.half + 0.07, 0, door.v1 + 0.1, -0.02, 0.1, c, 'k')
  for (const m of [-1, 1]) {
    const [a, b] = m < 0 ? [-door.half, -0.012] : [0.012, door.half]
    bar(s, f, a, b, 0.05, door.v1, 0.1, 0.13, look.door, 'k')
    const o = { u0: a + 0.08, u1: b - 0.08, v0: 0.75, v1: door.v1 - 0.1, arch: 0 }
    pane(h, f, [[o.u0, o.v0], [o.u1, o.v0], [o.u1, o.v1], [o.u0, o.v1]], 0.1305 + 0.002) // prettier-ignore
    bar(s, f, o.u0, o.u1, (o.v0 + o.v1) / 2 - 0.02, (o.v0 + o.v1) / 2 + 0.02, 0.13, 0.15, look.door, 'k')
  }
  h.marks.push({ kind: 'door', at: at(f, 0, 0, 0.8), turn: 0, room: [0.5, 0.4] })
  const e = facing(0, hd, 0)
  for (const m of [-1, 1]) if (num(v, 'yard') > (m > 0 ? 0.55 : 0.15)) pot(h, at(e, m * (door.half + 0.42), 0, 0.32), 0.95, m > 0 ? 0 : 1)
  if (num(v, 'yard') > 0.7 && hw > 1.9) for (let k = 0; k < 3; k++) pot(h, at(e, -hw + 0.35 + k * 0.4, 0, 0.3), 0.7 + d() * 0.2, 0)
  return h
}
const coverLook2 = (c: V3) => ({ kind: 'glass' as const, color: c, alt: c, course: 9, wide: 0.72, deep: 0, wave: 0 })

function pavilion(v: Values, d: Dice, thrift: number): House {
  const h = start(v, d, thrift)
  const { look, put } = h
  const [hw, hd] = [num(v, 'wide') / 2, num(v, 'deep') / 2]
  const kind = txt(v, 'roof')
  const round = kind === 'cone' || kind === 'dome'
  const n = round ? 8 : 0
  const s = put.trim
  const deck = 0.22
  const eave = deck + Math.max(2.25, num(v, 'high') * 0.9)
  const roof = roofPlan(v, look, round ? hw : hd, 2.4)
  const face = yes(v, 'face')
  const b = h.add({
    id: 'pav', x: 0, z: 0, hw, hd: round ? hw : hd, n, foot: deck, base: deck, floors: 1, fh: eave - deck, less: 0, wall: look.wall, upper: look.wall, from: 0, jetty: 0, taper: 0, open: 'none',
    roof: { ...roof, kind: round ? 'cone' : roof.kind === 'parapet' ? 'flat' : roof.kind, turn: face ? 1 : 0, slope: round ? Math.max(0.55, Math.min(1.3, roof.slope)) : roof.slope, over: Math.max(0.22, roof.over), ends: [Math.max(0.2, roof.ends[0]), Math.max(0.2, roof.ends[1])], thick: roof.kind === 'parapet' ? 0.2 : roof.thick },
  }) // prettier-ignore
  b.air = true
  b.grain = 1
  const lace = yes(v, 'lace') ? 0.13 : 0
  h.roof(b, { lace, gutter: false, brackets: false })
  if (round) {
    turned(put.stone, 0, 0, [[hw + 0.2, 0], [hw + 0.2, deck - 0.05]], 8, look.stone, { spin: 0.5, surf: 0.8 }) // prettier-ignore
    turned(s, 0, 0, [[hw + 0.26, deck - 0.06], [hw + 0.26, deck]], 8, mix(look.wood, look.trim, 0.2), { spin: 0.5, foot: true, top: true }) // prettier-ignore
    const t = b.shape.top + b.shape.spec.thick
    turned(s, 0, 0, [[0.14, t - 0.16], [0.07, t + 0.1], [0.12, t + 0.2], [0, t + 0.5]], 6, look.accent, { foot: true }) // prettier-ignore
  } else {
    boxAt(put.stone, -hw - 0.18, hw + 0.18, 0, deck - 0.05, -hd - 0.18, hd + 0.18, look.stone, 'b', 0.8)
    boxAt(s, -hw - 0.24, hw + 0.24, deck - 0.06, deck, -hd - 0.24, hd + 0.24, mix(look.wood, look.trim, 0.2))
  }
  const c = look.trim
  if (b.shape.spec.kind === 'gable') {
    // boards in its two gables
    const { B, slope, turn } = b.shape.spec
    for (const w of [turn + 1, turn + 3]) plate(s, b.sides[w % 4].f, [[-B, eave - 0.02], [B, eave - 0.02], [0, eave + B * slope + 0.02]], -0.09, -0.04, mix(c, look.upper, 0.5)) // prettier-ignore
  }
  // the posts at the corners, a beam round their heads, rails between them but at the way in
  const corner = b.sides.map((q) => at(q.f, -q.half + (n ? 0 : 0.1), 0, n ? -0.06 : -0.1))
  corner.forEach((p, k) => {
    const q = corner[(k + 1) % corner.length]
    const more = n ? 0 : Math.max(0, Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / 2.4) - 1)
    const list: V3[] = [p, ...Array.from({ length: more }, (_, i): V3 => [0, 1, 2].map((j) => p[j] + ((q[j] - p[j]) * (i + 1)) / (more + 1)) as V3), q]
    list.slice(0, -1).forEach(([x, , z]) => {
      const y1 = Math.max(eave, b.shape.high(x, z)) + 0.03
      boxAt(s, x - 0.065, x + 0.065, deck - 0.02, y1, z - 0.065, z + 0.065, c, 'b')
      boxAt(s, x - 0.1, x + 0.1, deck - 0.02, deck + 0.18, z - 0.1, z + 0.1, c, 'b')
    })
    stick(s, [p[0], eave - 0.06, p[2]], [q[0], eave - 0.06, q[2]], 0.07, c)
    for (let i = 0; i + 1 < list.length; i++) {
      const [e, g] = [list[i], list[i + 1]]
      const w = [(g[0] - e[0]) / 1, (g[2] - e[2]) / 1]
      const l = Math.hypot(w[0], w[1])
      for (const [t, m] of [[e, 1], [g, -1]] as [V3, number][]) stick(s, [t[0] + (w[0] / l) * 0.03 * m, eave - 0.55, t[2] + (w[1] / l) * 0.03 * m], [t[0] + (w[0] / l) * 0.44 * m, eave - 0.1, t[2] + (w[1] / l) * 0.44 * m], 0.03, c, false) // prettier-ignore
      const way = k === 0 && (list.length === 2 || i === Math.floor((list.length - 1) / 2))
      if (!way && num(v, 'wide') > 2.6) rail(s, [e[0] + w[0] * 0.012, deck - 0.01, e[2] + w[1] * 0.012], [g[0] - w[0] * 0.012, deck - 0.01, g[2] - w[1] * 0.012], 0.8, txt(v, 'rail') as RailLook, c)
    }
  })
  const f = facing(0, round ? hw * Math.cos(Math.PI / 8) : hd, 0)
  steps(put.stone, f, 0, 0.7, 0.11, 0.24, look.stone, 0.5, 0.32)
  h.marks.push({ kind: 'door', at: at(f, 0, 0, 0.9), turn: 0, room: [0.6, 0.4] })
  // a bench inside against the back, flowers at the way in
  const back = facing(0, round ? -hw * 0.86 : -hd + 0.12, 0, deck - 0.01)
  if (num(v, 'yard') > 0.2 && Math.min(hw, hd) > 1) bench(h, back, 0, 0)
  if (num(v, 'yard') > 0.4 && hw > (round ? 1.8 : 1.3)) for (const m of [-1, 1]) pot(h, at(f, m * 0.95, deck - 0.01, round ? -0.05 : -0.35), 0.8, 0)
  if (yes(v, 'boxes') && !round) for (const m of [-1, 1]) clump(s, at(f, m * (hw - 0.2), 0.1, 0.42), 0.18, mix(LEAF_DARK, LEAF_LIGHT, 0.5))
  h.solids.push({ at: [0, deck / 2, 0], half: [hw + 0.2, deck / 2, (round ? hw : hd) + 0.2] })
  return h
}

type Kin = { wall: V3; door: V3; accent: V3 }
/** A building. One that comes out over its budget is built again with fewer small things: bigger tiles, plainer windows. */
export function building(v: Values, dice: () => Dice, others: Kin[], most: number): Thing {
  for (let thrift = 0; ; thrift++) {
    const t = built(v, dice(), others, thrift)
    if (thrift === 4 || thingTris(t) <= most) return t
  }
}
/** Its volumes, walls, roofs and what is on them, standing straight. */
export function stand(v: Values, d: Dice, others: Kin[], thrift: number): House {
  const kind = txt(v, 'kind')
  return kind === 'green'
    ? greenhouse(v, d, thrift)
    : kind === 'pav'
      ? pavilion(v, d, thrift)
      : kind === 'row'
        ? terrace(v, d, thrift, others)
        : ['tower', 'mill', 'light', 'silo', 'dove'].includes(kind)
          ? round(v, d, thrift)
          : house(v, d, thrift)
}
function built(v: Values, d: Dice, others: Kin[], thrift: number): Thing {
  const h = stand(v, d, others, thrift)
  const k = num(v, 'crook')
  if (k > 0.02) h.lean(k, d.of('crook'))
  return h.thing({ solids: txt(v, 'kind') !== 'pav' })
}
