import { finish, lampOn, maybe, near, other, PI, run, table, type Ctx, type RoomId } from './groups'
import type { Item, WallName } from './layout'

// The rooms that have a work of their own: the entry, the laundry, the painter's and the joiner's, the garden room, the
// library, where children play and learn, the surgery, the bakery, and a cabin with everything in one room.

const mid = (i: Item): [number, number] => [(i.x0 + i.x1) / 2, (i.z0 + i.z1) / 2]
/** Before a piece by a wall, `out` off its front. */
const before = (i: Item, out: number): [number, number] => {
  const [x, z] = mid(i)
  const n = Math.round(Math.sin(i.turn))
  const c = Math.round(Math.cos(i.turn))
  return [n ? (n > 0 ? i.x1 + out : i.x0 - out) : x, c ? (c > 0 ? i.z1 + out : i.z0 - out) : z]
}

const hall = (c: Ctx) => {
  const { L, d } = c
  // coats over a bench of shoes; a table with a mirror over it for the keys
  const w: WallName = d.of('wall').yes(0.55) ? 'back' : 'right'
  const s = L.wall('shoes', w, w === 'back' ? 0.62 : 0.45, { w: 1.05, cosy: true }, { over: 0.1 }) ?? L.wall('shoes', other(w), 0.5, { w: 0.85, cosy: true }, { over: 0.1 })
  const hang = (wide: number) => ['back', 'right'].some((q) => L.hang('hooks', q as WallName, 0.3, 0.82, { w: wide, h: 1.05 }, { near: 2 }, `hooks ${wide}`))
  void (L.over(s, 'hooks', { w: 1.05, h: 1.05 }, 0.82, { near: 0.35 }) || hang(0.95) || hang(0.75) || L.wall('coats', 'back', 0.8, {}, { over: -1 }))
  const o = other(s?.wall ?? w)
  const t =
    L.wall('console', o, 0.5, { w: 1.05, dressed: true }, { over: 0.2 }) ??
    L.wall('console', o, 0.5, { w: 0.8, dressed: true }, { over: 0.7 }) ??
    L.wall('chest', o, 0.4, { w: 0.8, dressed: true }, { over: 0.4 })
  void (L.over(t, 'mirror', { w: 0.55, h: 0.8 }, 1.1) ?? ['back', 'right'].some((q) => L.hang('mirror', q as WallName, 0, 1.15, { w: 0.5, h: 0.75 }, { near: 2 })))
  if (t && maybe(c, 0.9, 'lamp')) lampOn(c, t, d.of('lamp').pick([-0.85, 0.85]))
  // a mat before the door, a runner to the open side
  const k = L.keep[0]
  if (k) {
    const back = k.z0 <= -L.hz + 0.01
    const [x, z] = back ? [(k.x0 + k.x1) / 2, -L.hz + 0.36] : [L.hx - 0.36, (k.z0 + k.z1) / 2]
    L.at('mat', x, z, back ? 0 : -PI / 2, { w: 0.76, d: 0.48, dressed: c.lived > 0.4 }, { soft: true })
    L.rug(-0.05, 0.35, Math.min(2.2, L.hx * 1.1), 0.95, back ? 0 : PI / 2)
  }
  void (near(c, s ?? t, 'umbrellas', {}, 0.08) ?? L.wall('umbrellas', 'back', 0.9))
  if (maybe(c, 0.6, 'clock')) L.wall('tallclock', d.of('clock').yes() ? 'back' : 'right', 0.9)
  finish(c, { corners: ['plant', 'umbrellas', 'plant', 'basket'], walls: ['picture', 'clock', 'hanging', 'picture', 'trailing'], front: ['bench', 'green', 'shelf'] })
}
const laundry = (c: Ctx) => {
  const { L, d } = c
  const w: WallName = d.of('wall').yes(0.6) ? 'back' : 'right'
  const two = d.of('tower').yes(0.5)
  const a = L.wall('washer', w, w === 'back' ? 0.95 : 0.1, { extra: two, dressed: !two }, { over: two ? 0 : 0.2 }) ?? L.wall('washer', other(w), 0.5, { extra: false, dressed: true }, { over: 0.2 })
  if (a && !two)
    void (
      L.beside(a, -1, 'washer', { extra: false, dressed: false, h: 0.85 }, { gap: 0.02, over: 0.2 }, 'dryer') ??
      L.beside(a, 1, 'washer', { extra: false, dressed: false }, { gap: 0.02, over: 0.2 }, 'dryer')
    )
  // a sink by it, shelves over
  const s =
    L.wall('counter', a?.wall ?? w, 0.45, { w: 1.3, dressed: true }, { over: 0.6 }) ??
    L.wall('counter', other(a?.wall ?? w), 0.4, { w: 1.2, dressed: true }, { over: 0.6 }) ??
    L.wall('basin', w, 0.4, { w: 0.65 }, { over: 0.6 })
  void (L.over(s, d.of('up').pick(['shelf', 'cupboards']), { w: 1.0, h: 0.52 }, 1.42) ?? L.over(a, 'shelf', { w: 0.7, h: 0.5 }, 1.42))
  const [x, z] = [-0.25, L.hz * 0.25]
  void (
    L.at('airer', x, z, 0.12, { dressed: true, w: 1.2 }, { gap: 0.2 }) ??
    L.at('airer', -L.hx * 0.35, L.hz * 0.3, PI / 2, { dressed: true, w: 1.0 }, { gap: 0.15 }) ??
    L.wall('airer', 'front', 0.5, { w: 0.95, dressed: true })
  )
  if (maybe(c, 1, 'iron'))
    void (
      L.at('ironing', L.hx - 0.55, L.hz * 0.45, PI / 2 + 0.1, { dressed: true }, { gap: 0.12 }) ??
      L.wall('ironing', 'front', 0.5, { dressed: true }, { gap: 0.15 }) ??
      L.wall('ironing', 'left', 0.5, { dressed: true }, { gap: 0.15 })
    )
  void (near(c, a, 'hamper', {}, 0.06) ?? L.wall('hamper', 'left', 0.7))
  if (maybe(c, 0.8, 'sew')) {
    const t = L.wall('sewing', 'right', 0.8, { w: 0.95 }, { over: 0.7 })
    if (t) L.at('stool', ...before(t, 0.12), t.turn + PI, { w: 0.32, d: 0.32 }, { group: t.group, gap: 0 })
  }
  finish(c, { corners: ['basket', 'plant', 'hamper', 'plant'], walls: ['shelf', 'clock', 'hanging', 'picture', 'trailing'], front: ['shelf', 'green', 'bench'] })
}
const studio = (c: Ctx) => {
  const { L, d } = c
  const s = d.of('side').pick([-1, 1])
  // the big easel in the light, its table by its side
  const e = L.at('canvas', s * L.hx * 0.3, 0.1, 0.35 * s, { w: 0.84, h: 1.8 }, { gap: 0.18 })
  if (e) void (near(c, e, 'paints', {}, 0.12) ?? L.wall('paints', 'right', 0.5, {}, { over: 0.3 }))
  if (e) L.rug(e.x, e.z + 0.25, 2.1, 1.7)
  void (
    L.wall('canvas', 'back', 0.85, { w: 0.66, h: 1.55 }, { over: 0.4, gap: 0.08 }, 'canvas 2') ??
    L.at('canvas', -s * L.hx * 0.55, -L.hz * 0.3, -0.3 * s, { w: 0.66, h: 1.55 }, { gap: 0.15 }, 'canvas 2')
  )
  if (d.of('clay').yes(0.6)) void (L.at('wheel', -s * L.hx * 0.52, L.hz * 0.35, -0.5 * s, {}, { gap: 0.18 }) ?? L.at('wheel', L.hx - 0.7, L.hz * 0.4, -PI / 2, {}, { gap: 0.1 }))
  const t = L.wall('dining', 'right', 0.35, { w: 1.4, d: 0.66, dressed: true }, { over: 0.8 }) ?? L.wall('desk', 'back', 0.5, { w: 1.2, dressed: true }, { over: 0.8 })
  if (t) L.at('stool', ...before(t, 0.12), 0.2, { w: 0.34, d: 0.34 }, { group: t.group, gap: 0 })
  L.wall('cubes', 'back', 0.4, { w: 1.16, h: 0.8 }, { over: 0.1 })
  L.wall('bookcase', 'right', 0.95, { w: 0.9, h: 1.8, n: 4 }, { over: 0 })
  if (maybe(c, 0.7, 'rest')) L.wall('daybed', 'back', 0.6, { w: 1.65, cosy: true }, { over: 0.1 })
  finish(c, { corners: ['plant', 'urn', 'plant', 'floorlamp'], walls: ['picture', 'picture', 'shelf', 'hanging', 'picture', 'trailing'], front: ['green', 'shelf', 'read'] })
}
const workshop = (c: Ctx) => {
  const { L, d } = c
  const w: WallName = d.of('wall').yes(0.65) ? 'back' : 'right'
  const b =
    L.wall('workbench', w, 0.6, { w: 1.8, dressed: true }, { over: 0.3 }) ??
    L.wall('workbench', other(w), 0.5, { w: 1.5, dressed: true }, { over: 0.3 }) ??
    L.wall('workbench', w, 0.5, { w: 1.4, dressed: true }, { over: 1 })
  void (
    L.over(b, 'tools', { w: 1.6, h: 0.85 }, 1.1, { near: 0.5 }) ??
    L.over(b, 'tools', { w: 1.0, h: 0.8 }, 1.1, { near: 1.2 }) ??
    ['back', 'right'].some((q) => L.hang('tools', q as WallName, 0, 1.12, { w: 1.1, h: 0.8 }, { near: 2 }))
  )
  // a second bench out on the floor, a job on it
  void (L.at('workbench', -0.2, L.hz * 0.36, 0, { w: 1.5, dressed: true }, { gap: 0.25 }, 'workbench 2') ?? L.at('sewing', -0.2, L.hz * 0.4, 0, {}, { gap: 0.2 }))
  const o = other(b?.wall ?? w)
  L.wall('cubes', o, 0.4, { w: 1.16, h: 0.8 }, { over: 0.1 })
  L.wall('ladder', o, 0.75, { h: 1.9 }, { over: -1, gap: 0.05 })
  L.wall('stove', o, 0.05, { w: 0.7, h: Math.min(2.2, L.high - 0.15) })
  if (maybe(c, 0.9, 'done'))
    L.wall(d.of('done').pick(['rocker', 'horse', 'chair', 'dresser', 'tallclock']), d.of('done at').pick(['right', 'back']), 0.9, { dressed: false, cosy: false }, { over: 0.1, gap: 0.08 })
  void (L.wall('stool', 'left', 0.5, {}, { gap: 0.2 }) ?? 0)
  finish(c, { corners: ['basket', 'plant', 'basket', 'urn'], walls: ['shelf', 'clock', 'hanging', 'picture'], front: ['crates', 'chest', 'bench'] })
}
const sunroom = (c: Ctx) => {
  const { L, d } = c
  const way = d.of('way').pick(['nest', 'lounger', 'sofa'])
  if (way === 'sofa') {
    const s = L.wall('sofa', 'back', 0.6, { seats: 2, w: 1.6, cosy: true }, { over: 0.5 })
    if (s) L.at('coffee', s.x, s.z1 + 0.5, 0, { w: 0.8, d: 0.55, dressed: true }, { gap: 0.15 })
    L.at('nest', -L.hx + 0.85, L.hz * 0.3, 0.9, {}, { gap: 0.1 })
  } else if (way === 'lounger') {
    // (its feet to who looks, or to the windows)
    const t = d.of('lies').pick([-0.55, 0.5, -0.9, 2.3])
    const a = L.at('lounger', 0.5, 0.0, t, {}, { gap: 0.15 })
    if (a) near(c, a, 'side', { w: 0.4, d: 0.38, dressed: true }, 0.08)
    if (d.of('two').yes(0.6)) void (L.at('lounger', -0.6, 0.3, t, {}, { gap: 0.1 }) ?? L.at('armchair', -L.hx + 0.75, L.hz * 0.3, 1.1, { cosy: true }, { gap: 0.1 }))
  } else {
    const a = L.at('nest', 0.45, -0.25, -0.35, {}, { gap: 0.12 })
    if (a) near(c, a, 'side', { w: 0.4, d: 0.38, dressed: true }, 0.08)
    L.at('nest', L.hx - 0.75, L.hz - 0.85, -1.2, {}, { gap: 0.1 })
  }
  L.rug(0, 0.2, 2.5, 1.9)
  // one or two of these along the glass
  const green = ['potting', 'plantstand', 'tank', 'daybed', 'dining'].sort((a, b) => d.of(`glass ${a}`)() - d.of(`glass ${b}`)())
  if (!green.slice(0, 2).some((k) => k === 'potting' || k === 'plantstand')) green.unshift('plantstand')
  const ask: Record<string, object> = { potting: { w: 1.1 }, plantstand: { w: 0.95 }, tank: { w: 0.9 }, daybed: { w: 1.65, cosy: true }, dining: { w: 1.3, d: 0.6, dressed: true } }
  let n = 2
  for (const [k, q] of green.entries())
    if (n > 0 && (L.wall(q, k % 2 ? 'back' : 'right', k % 2 ? 0.9 : 0.3, ask[q], { over: 0.9 }) ?? L.wall(q, k % 2 ? 'right' : 'back', 0.5, ask[q], { over: 0.9 }))) n--
  for (const [k, [w, u]] of (
    [
      ['back', 1],
      ['right', 1],
      ['back', 0.35],
      ['left', 0.5],
      ['right', 0.55],
    ] as [WallName, number][]
  ).entries())
    if (maybe(c, 1, `green ${k}`))
      L.wall(d.of(`pot ${k}`).pick(['plant', 'plant', 'urn']), w, u, { h: d.of(`high ${k}`).in(0.7, k < 2 ? 1.7 : 1.05) }, { over: 1.5, near: 0.7, gap: 0.05 }, `green ${k}`)
  if (maybe(c, 0.7, 'table')) table(c, 'round', L.hx * 0.45, L.hz * 0.45, 0.7, 0.7, 0, { n: 2, name: 'sun' })
  finish(c, { corners: ['plant', 'urn', 'plant', 'plant'], walls: ['trailing', 'hanging', 'picture', 'trailing'], front: ['green', 'floor', 'bench'] })
}
const library = (c: Ctx) => {
  const { L, d } = c
  const high = Math.min(2.2, L.high - 0.25)
  // books along both walls, a fire between them where there is room
  const w: WallName = d.of('fire').yes(0.6) ? 'right' : 'back'
  const f = d.of('fire').yes(0.65) ? L.wall('fireplace', w, 0.5, { w: 1.4, dressed: true }) : null
  if (f) L.over(f, 'picture', { w: 0.75, h: 0.65 }, 1.35)
  for (const [k, [q, u]] of (
    [
      ['back', 0.95],
      ['right', 0.02],
      ['back', 0.5],
      ['right', 0.98],
      ['back2', 0.5],
      ['back', 0.2],
      ['right2', 0.5],
    ] as [WallName, number][]
  ).entries())
    if (L.walls.includes(q))
      void (
        L.wall('bookcase', q, u, { w: 1.2, h: high, n: 6, dressed: true }, { gap: 0.015 }, `books ${k % 2}`) ??
        L.wall('bookcase', q, u, { w: 0.8, h: high, n: 6, dressed: true }, { gap: 0.015 }, `books n${k % 2}`) ??
        L.wall('bookcase', q, u, { w: 1.0, h: 0.85, n: 2, dressed: true }, { over: 0.1, gap: 0.015 }, 'books low')
      )
  const b = L.items.find((i) => i.kind === 'bookcase' && i.y1 > 1.8 && i.wall === 'back') ?? L.items.find((i) => i.kind === 'bookcase')
  if (b) L.at('ladder', ...before(b, 0.24), b.turn, { h: 1.85, d: 0.46 }, { gap: 0.012 })
  const x = -L.hx * 0.12
  const seat = { w: 0.8, d: 0.82, cosy: true }
  const a = L.at('armchair', x - 0.75, L.hz * 0.22, PI * 0.62, seat, { gap: 0.1 }, 'armchair')
  const e = L.at('armchair', x + 0.85, L.hz * 0.22, -PI * 0.62, seat, { gap: 0.1 }, 'armchair')
  if (a ?? e) L.at('coffee', x + 0.05, L.hz * 0.12, 0, { w: 0.6, d: 0.6, dressed: true }, { gap: 0.1 })
  L.rug(x + 0.05, L.hz * 0.2, 2.8, 2.0)
  void (near(c, e ?? a, 'floorlamp', { h: 1.55, w: 0.34, d: 0.34 }, 0.08) ?? 0)
  void (near(c, a ?? e, 'globe', {}, 0.1) ?? L.wall('globe', 'left', 0.5, {}, { gap: 0.15 }))
  if (maybe(c, 0.7, 'desk') && L.hx > 2.4) {
    const t = L.at('desk', L.hx - 1.0, L.hz - 0.75, PI, { w: 1.2, n: 3, dressed: true }, { gap: 0.15 })
    if (t) L.at('carver', t.x, t.z0 - 0.05, 0, {}, { group: t.group, gap: 0.01 })
  }
  finish(c, { corners: ['plant', 'tallclock', 'urn', 'globe'], walls: ['picture', 'clock', 'picture', 'shelf'], front: ['shelf', 'floor', 'chest', 'read'] })
}
const playroom = (c: Ctx) => {
  const { L, d } = c
  // the big things to play with, each in another corner from room to room; what is left out leaves the floor free
  const back: [number, number, number] = [L.hx - 0.85, -L.hz + 0.85, -0.45]
  const side: [number, number, number] = [-L.hx + 0.5, 0.0, 0.1]
  const front: [number, number, number] = [L.hx - 0.7, L.hz - 0.8, -0.8]
  const middle: [number, number, number] = [0.1, L.hz * 0.45, 0.3]
  type Spot = [string, [number, number, number], object?]
  const spots = d.of('way').pick<Spot[]>([
    [['tent', back], ['slide', side], ['playtable', middle], ['horse', front]],
    [['slide', [L.hx - 0.55, -L.hz + 1.1, 0]], ['tent', [-L.hx + 0.85, 0.1, 0.7]], ['train', middle, { w: 0.95, d: 0.95 }], ['easel', front]],
    [['tent', back], ['train', middle, { w: 0.95, d: 0.95 }], ['horse', side], ['playtable', front]],
    [['slide', [L.hx - 0.55, -L.hz + 1.1, 0]], ['playtable', middle], ['easel', side], ['cushions', front]],
    [['nest', back], ['playtable', middle], ['horse', side], ['bricks', front]],
  ]) // prettier-ignore
  for (const [k, [x, z, turn], ask = {}] of [...spots, ...(maybe(c, 0.7, 'easel') ? [['easel', [-L.hx * 0.1, -L.hz + 0.7, 0.2]] as Spot] : []), ['toys', [-L.hx + 0.6, L.hz - 0.45, 0.2]] as Spot])
    void (L.at(k, x, z, turn, ask, { gap: 0.12 }) ?? L.at(k, x * 0.8, z * 0.75, turn, ask, { gap: 0.08 }) ?? L.at(k, -x * 0.8, z * 0.9, -turn, ask, { gap: 0.08 }))
  void (L.wall('toykitchen', 'right', 0.55, {}, { over: 0.2 }) ?? L.wall('toykitchen', 'back', 0.5, {}, { over: 0.2 }))
  void (L.wall('cubes', 'back', 0.5, { w: 1.55, h: 0.8 }, { over: 0.1 }) ?? L.wall('cubes', 'right', 0.8, { w: 1.16, h: 0.8 }, { over: 0.1 }))
  if (maybe(c, 0.8, 'board')) ['back', 'right'].some((q) => L.hang('blackboard', q as WallName, 0.3, 0.95, { w: 1.2, h: 0.85 }, { near: 2 }))
  L.rug(0, 0.15, 2.6, 2.1)
  if (maybe(c, 0.6, 'more')) L.wall(d.of('more').pick(['childbed', 'bookcase', 'cushions']), 'right', 0.9, { h: 1.2, n: 3, w: 0.86 }, { over: 0.2 })
  finish(c, { corners: ['cushions', 'plant', 'basket', 'plant'], walls: ['picture', 'hanging', 'shelf', 'clock', 'picture'], front: ['toys', 'play', 'floor'] })
}
const classroom = (c: Ctx) => {
  const { L, d } = c
  // the board on the back wall (nothing before it), the teacher's desk beside it, the small desks in rows to it
  const b =
    L.hang('blackboard', 'back', 0.35, 0.95, { w: Math.min(2.3, L.hx * 0.95), h: 1.1 }, { near: 1.6 }) ??
    L.hang('blackboard', 'back', 0.35, 0.95, { w: 1.3, h: 1.0 }, { near: 2.2 }) ??
    L.hang('blackboard', 'right', 0, 0.95, { w: 1.4, h: 1.0 }, { near: 1.6 })
  const [bx] = b ? mid(b) : [0]
  const t =
    L.at('desk', Math.min(L.hx - 0.85, bx + 1.1), -L.hz + 1.0, 0, { w: 1.15, n: 2, dressed: true }, { gap: 0.1 }) ??
    L.at('desk', bx - 0.8, -L.hz + 1.0, 0, { w: 1.1, n: 2, dressed: true }, { gap: 0.1 })
  if (t) L.at('chair', t.x, t.z0 - 0.08, 0, { cosy: false }, { group: t.group, gap: 0.01 })
  const cols = Math.max(2, Math.floor((L.hx * 2 - 1.0) / 1.15))
  const z0 = -L.hz + 2.1
  const rows = Math.max(1, Math.floor((L.hz - 0.1 - z0 + 0.45) / 1.12))
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++)
      L.at(
        'schooldesk',
        -L.hx + 0.95 + ((L.hx * 2 - 1.7) * j) / Math.max(1, cols - 1),
        z0 + 0.45 + i * 1.12,
        d.of(`${i} ${j}`).bell() * 0.05,
        { dressed: d.of(`on ${i} ${j}`).yes(0.75) },
        { gap: 0.12 },
        `schooldesk ${(i + j) % 2}`,
      )
  L.wall('cubes', 'right', 0.5, { w: 1.55, h: 0.8 }, { over: 0.1 })
  L.wall('bookcase', 'right', 0.95, { w: 0.9, h: 1.7, n: 4 }, { over: 0.1 })
  L.wall('globe', 'back', 0.98, {}, { over: 0.1 })
  if (maybe(c, 0.8, 'coats')) L.hang('hooks', 'right', L.hz * 0.5, 0.82, { w: 1.1, h: 1.05 }, { near: 1.2 })
  L.hang('clock', b?.wall ?? 'back', bx, 2.12, { w: 0.3, h: 0.3 }, { near: 1.5 })
  finish(c, { corners: ['plant', 'globe', 'plant', 'basket'], walls: ['picture', 'hanging', 'picture', 'shelf'], low: ['plant', 'basket'] })
}
const clinic = (c: Ctx) => {
  const { L, d } = c
  const w: WallName = d.of('wall').yes(0.5) ? 'back' : 'right'
  // the couch with its head in a corner, its side to the wall
  const turn = w === 'right' ? 0 : -PI / 2
  const e =
    [0, 0.4, 0.8]
      .map((k) => () => (w === 'right' ? L.at('couch', L.hx - 0.42, -L.hz + 1.02 + k, turn, {}, { gap: 0.05 }) : L.at('couch', L.hx - 1.02 - k, -L.hz + 0.42, turn, {}, { gap: 0.05 })))
      .reduce<Item | null>((r, go) => r ?? go(), null) ?? L.wall('couch', other(w), 0.5, {}, { over: 0.1 })
  const o = other(e ? w : other(w))
  L.hang('eyechart', o, o === 'back' ? 0.4 : 0.3, 1.15, { w: 0.4, h: 0.75 }, { near: 2 })
  L.wall('scale', o, 0.3, {}, { over: -0.3, gap: 0.06 })
  L.wall('cabinet', o, 0.75, { w: 0.85, h: 1.7 }, {})
  L.wall('basin', o, 0.5, { w: 0.6, dressed: true }, { over: 0.5 })
  // the desk is out in the room: who comes sits before it
  const [x, z] = [-L.hx * 0.28, L.hz * 0.32]
  const t = L.at('computer', x, z, d.of('desk').pick([0, 0.12]), { w: 1.25, dressed: true }, { gap: 0.15 }) ?? L.at('desk', x, z - 0.2, 0, { w: 1.1, dressed: true }, { gap: 0.1 })
  if (t) {
    L.at('office', t.x, t.z1 + 0.16, PI, {}, { group: t.group, gap: 0.01 })
    for (const s of [-1, 1]) L.at('chair', t.x + s * 0.42, t.z0 - 0.3, s * -0.12, { cosy: false }, { gap: 0.04 })
    L.rug(t.x, t.z - 0.2, 2.2, 1.8)
  }
  if (maybe(c, 0.7, 'trolley')) L.wall('trolley', 'right', 0.9, {}, { over: 0.1 })
  finish(c, { corners: ['plant', 'plant', 'basket', 'plant'], walls: ['picture', 'clock', 'shelf', 'picture'], low: ['plant', 'plant', 'basket'] })
}
const bakery = (c: Ctx) => {
  const { L, d } = c
  const s = d.of('side').pick([-1, 1])
  // the oven where one sees its fire; the counter of cakes across the room, the till at its end
  void (L.wall('oven', 'back', 0.82, { w: 1.5, dressed: true }) ?? L.wall('oven', 'right', 0.25, { w: 1.5, dressed: true }) ?? L.wall('oven', 'back', 0.5, { w: 1.3 }, { over: 0.5 }))
  const z = L.hz * 0.14
  const t = L.at('cakes', -0.15 + s * 0.35, z, 0, { w: Math.min(1.7, L.hx * 0.8), dressed: true }, { gap: 0.2 }) ?? L.at('cakes', 0, z + 0.3, 0, { w: 1.2, dressed: true }, { gap: 0.15 })
  if (t)
    void (
      L.beside({ ...t, wall: undefined }, s, 'till', { w: 1.0, d: 0.56, dressed: true }, { gap: 0.03 }) ??
      L.beside({ ...t, wall: undefined }, -s, 'till', { w: 1.0, d: 0.56, dressed: true }, { gap: 0.03 })
    )
  L.wall('trays', 'right', 0.5, {}, { over: 0 })
  L.wall('goods', 'back', 0.4, { w: 1.2, h: 1.9, n: 4, dressed: true }, {})
  void (L.wall('dining', 'right', 0.1, { w: 1.2, d: 0.66, dressed: true }, { over: 1 }) ?? L.wall('trolley', 'back', 0.3, {}, { over: 0.4 }))
  for (const [k, w] of (['back', 'right'] as const).entries()) if (maybe(c, 1, `menu ${k}`)) L.hang('menu', w, 0.2, 1.3, { w: 0.55, h: 0.8 }, { near: 3 })
  if (maybe(c, 0.9, 'sit'))
    void (table(c, 'round', -s * (L.hx - 0.75), L.hz * 0.5, 0.66, 0.66, 0, { n: 2, name: 'bakery' }) ?? table(c, 'round', -s * (L.hx - 0.7), -L.hz * 0.1, 0.6, 0.6, 0, { n: 2, name: 'bakery' }))
  finish(c, { corners: ['basket', 'plant', 'urn', 'plant'], walls: ['shelf', 'hanging', 'clock', 'picture'], low: ['crates', 'plant', 'basket'] })
}
const cabin = (c: Ctx) => {
  const { L, d } = c
  // a fire, a bed in the corner, a bit of a kitchen, a table for two: all in one room
  const heat = d.of('heat').pick(['stove', 'fireplace', 'hearth'])
  const ask = heat === 'stove' ? { w: 0.75, h: Math.min(2.3, L.high - 0.12) } : heat === 'hearth' ? { w: 1.8, h: L.high, dressed: true } : { w: 1.4, dressed: true }
  const f = L.wall(heat, 'back', 0.6, ask) ?? L.wall(heat, 'right', 0.3, ask) ?? L.wall('stove', 'back', 0.5, { w: 0.7, h: 1.6 }, { over: 0.2 })
  const bunk = d.of('bunk').yes(0.35) && !L.roof
  const bed = bunk ? 'bunk' : 'bed'
  const how = bunk ? {} : { sleeps: 1, w: 0.95, d: 1.98, h: 0.95, cosy: true }
  const e = sizeOf(L, bed, how)
  void (
    [0, 0.3, 0.7, 1.2].some((k) => L.at(bed, L.hx - e.hw - 0.04 - e.cx, -L.hz + e.hd + 0.04 + k, 0, how)) ||
    [0, 0.4, 0.9].some((k) => L.at(bed, L.hx - e.hd - 0.04 - k, -L.hz + e.hw + 0.05, -PI / 2, how)) ||
    L.wall(bed, 'right', 0.5, how, { over: 0.2 })
  )
  run(c, 'back', 1.35, 0.35)
  if (!L.items.some((i) => i.kind === 'counter')) run(c, 'right', 1.35, 0.9)
  void (table(c, 'round', -L.hx * 0.35, L.hz * 0.3, 0.85, 0.85, 0, { n: 2 }) ?? table(c, 'dining', -L.hx * 0.45, L.hz * 0.35, 1.0, 0.7, 0, { name: 'cabin' }))
  if (f) {
    const [x, z] = before(f, 0.85)
    if (!L.at('rocker', x + 0.35, z, f.turn + PI - 0.4, { cosy: true }, { gap: 0.08 })) L.at('armchair', x + 0.3, z + 0.1, f.turn + PI - 0.4, { w: 0.76, d: 0.78, cosy: true }, { gap: 0.08 })
    L.rug(x + 0.1, z, 1.6, 1.2, f.turn)
    if (heat !== 'stove') L.beside(f, d.of('logs').pick([-1, 1]), 'basket', { w: 0.38, d: 0.38, h: 0.28 }, { gap: 0.08 })
  }
  L.wall('bookcase', 'right', 0.9, { w: 0.8, h: 1.5, n: 4 }, { over: 0 })
  finish(c, { corners: ['basket', 'plant', 'coats', 'floorlamp'], walls: ['hanging', 'shelf', 'picture', 'clock'], front: ['chest', 'read', 'bench', 'shelf'] })
}
const sizeOf = (L: Ctx['L'], kind: string, ask: object) => {
  const { min, max } = L.make(kind, ask).box()
  return { hw: (max[0] - min[0]) / 2, hd: (max[2] - min[2]) / 2, cx: (max[0] + min[0]) / 2 }
}

export const TRADES: Partial<Record<RoomId, (c: Ctx) => void>> = { hall, laundry, studio, workshop, sunroom, library, playroom, classroom, clinic, bakery, cabin }
export const TRADE_NEEDS: Partial<Record<RoomId, { must: string[][]; want: string[][] }>> = {
  hall: { must: [['shoes', 'hooks']], want: [['hooks', 'coats'], ['mirror'], ['console', 'chest'], ['mat']] },
  laundry: { must: [['washer'], ['airer']], want: [['counter', 'basin'], ['ironing', 'sewing'], ['hamper']] },
  studio: { must: [['canvas']], want: [['paints'], ['dining', 'desk'], ['cubes', 'bookcase', 'daybed'], ['picture']] },
  workshop: { must: [['workbench'], ['tools']], want: [['stove', 'ladder'], ['cubes']] },
  sunroom: {
    must: [
      ['nest', 'lounger', 'sofa'],
      ['plant', 'urn', 'plantstand'],
    ],
    want: [['potting', 'plantstand'], ['rug']],
  },
  library: { must: [['bookcase'], ['armchair']], want: [['ladder'], ['rug'], ['globe']] },
  playroom: { must: [['tent', 'slide', 'nest']], want: [['playtable', 'train', 'bricks', 'cushions'], ['cubes', 'toykitchen'], ['rug']] },
  classroom: { must: [['blackboard'], ['schooldesk']], want: [['desk'], ['cubes', 'bookcase'], ['globe']] },
  clinic: { must: [['couch'], ['computer', 'desk']], want: [['eyechart'], ['scale'], ['cabinet', 'basin']] },
  bakery: { must: [['oven'], ['cakes']], want: [['till'], ['trays', 'goods'], ['menu']] },
  cabin: {
    must: [
      ['bed', 'bunk'],
      ['stove', 'fireplace', 'hearth'],
      ['round', 'dining'],
    ],
    want: [['counter'], ['rug'], ['rocker', 'armchair']],
  },
}
