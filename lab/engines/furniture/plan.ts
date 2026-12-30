import { finish, focus, lampOn, lounge, maybe, other, OUT, PI, run, table, type Ctx, type RoomId } from './groups'
import { folding } from './folding'
import type { Item, WallName } from './layout'
import { TRADES, TRADE_NEEDS } from './trades'
export * from './groups'

// What each kind of room is furnished with, and how it is grouped: first what the room is for, by the wall it belongs
// to, then what goes with it (a table before the sofa, lamps by the bed), then what fills it (pictures, plants, a
// basket), as much of it as was asked. Whatever finds no good place is left out (`void (a ?? b)`: the first that fits).

// ───────────────────────────── the rooms ─────────────────────────────

const living = (c: Ctx) => {
  const { L, d } = c
  const w: WallName = d.of('wall').yes(0.62) ? 'back' : 'right'
  const f = focus(c, other(w), w === 'back' ? 0.55 : 0.5)
  lounge(c, w, w === 'back' ? 0.5 : 0.52, { chairs: c.full > 0.3 ? 2 : 1 })
  if (f?.kind !== 'bookcase' && maybe(c, 0.9, 'books'))
    void (L.wall('bookcase', d.of('books').yes() ? 'right' : 'back', d.of('end').pick([0, 1]), { w: 0.85, h: 1.85, n: 5 }) ?? L.wall('chest', 'right', 0.9, { w: 0.8 }, { over: 0.4 }))
  if (maybe(c, 0.5, 'more')) L.wall(d.of('more').pick(['piano', 'cabinet', 'tallclock', 'sideboard']), 'right', 0.95, {}, { over: 0.1 })
  finish(c)
}
const bedroom = (c: Ctx) => {
  const { L, d } = c
  const w: WallName = d.of('wall').yes(0.6) ? 'back' : 'right'
  const four = L.D.look.cornice > 0.5 && d.of('four').yes(0.4)
  const wide = L.half(w) > 1.9 ? 1.6 : 1.4
  const ask = { sleeps: 2, w: wide, d: 2.06, h: four ? 2.0 : 1.08, extra: four, cosy: true }
  const bed =
    L.wall('bed', w, 0.5, ask, { over: 0.2 }) ??
    L.wall('bed', other(w), 0.5, ask, { over: 0.2 }) ??
    L.wall('bed', w, 0.5, ask, { over: 0.5 }) ??
    L.wall('bed', w, 0.5, { ...ask, sleeps: 1, w: 0.95, extra: false }, { over: 0.4 })
  if (bed) {
    for (const s of [-1, 1]) {
      const t =
        L.beside(bed, s, 'nightstand', { w: 0.44, d: 0.38, h: 0.54, n: 2, dressed: false }, { over: 0.2 }, 'nightstand') ??
        L.beside(bed, s, 'side', { w: 0.38, d: 0.36, h: 0.52, dressed: false }, { over: 0.2 }, 'nightstand small')
      lampOn(c, t, 0, 'bed lamp')
    }
    const [ox, oz] = OUT[bed.wall!]
    const [mx, mz] = [(bed.x0 + bed.x1) / 2, (bed.z0 + bed.z1) / 2]
    L.rug(mx + ox * 0.62, mz + oz * 0.62, 2.5, 1.9, bed.turn)
    if (!four) L.over(bed, 'picture', { w: 0.95, h: 0.6, extra: d.of('three').yes(0.4) }, 1.36)
    if (maybe(c, 0.7, 'foot')) {
      const kind = d.of('foot').pick(['bench', 'trunk'])
      L.at(kind, mx + ox * 1.34, mz + oz * 1.34, bed.turn, kind === 'bench' ? { w: 1.1, h: 0.45, cosy: false } : { w: 1.0 }, { gap: 0.02 })
    }
  }
  const o = other(bed?.wall ?? w)
  void (
    L.wall('wardrobe', o, o === 'right' ? 0.05 : 0.9, { w: 1.3, dressed: true }) ??
    L.wall('wardrobe', o, 0.5, { w: 0.95 }) ??
    L.wall('wardrobe', other(o), 0.9, { w: 0.9 }) ??
    L.wall('wardrobe', o, 0.5, { w: 0.8 }, { over: 0.35 })
  )
  // (where somebody lives, a screen to change behind: in the rooms of the catalogue all is as it was)
  if (L.body > 0.19) folding(c)
  const v = maybe(c, 1, 'vanity') ? (d.of('vanity').yes() ? L.wall('vanity', o, 0.75, { w: 0.95 }, { over: 0.7 }) : null) : null
  if (v) L.at('stool', v.x + OUT[o][0] * 0.42, v.z + OUT[o][1] * 0.42, v.turn + PI, {}, { gap: 0.0, group: v.group })
  else {
    const chest = L.wall('chest', o, 0.75, { w: 0.9, dressed: true }, { over: 0.3 })
    L.over(chest, 'mirror', { w: 0.6, h: 0.75 }, 1.2)
  }
  if (maybe(c, 0.6, 'chair')) L.wall('armchair', 'right', 1, { w: 0.76, d: 0.78, cosy: true }, { over: 0.1 })
  finish(c, { corners: ['plant', 'basket', 'floorlamp', 'urn'], walls: ['picture', 'mirror', 'hanging', 'shelf', 'clock', 'trailing'], front: ['read', 'chest', 'green', 'floor'] })
}
const kitchen = (c: Ctx) => {
  const { L, d } = c
  const wide = Math.min(3.3, L.hx * 2 - 1.7)
  run(c, 'back', wide, 0.45, { fridge: true })
  // (midway from the cupboards to the open side)
  const [x, z] = [-0.1, 0.36]
  if (d.of('island').yes(0.45) && L.hz > 1.85) {
    const i = L.at('island', x, z, 0, { w: 1.5, d: 0.8, dressed: true })
    if (i) for (const k of [-1, 0, 1]) L.at('barstool', x + k * 0.5, i.z1 + 0.16, PI, { h: 0.66, w: 0.34, d: 0.34 }, { group: i.group, gap: 0.01 }, 'barstool')
  } else {
    const round = d.of('round').yes(0.45)
    table(c, round ? 'round' : 'dining', x, z, round ? 1.0 : 1.4, round ? 1.0 : 0.8, 0, { n: 3 })
    L.rug(x, z, 2.1, 1.7)
  }
  void (L.wall(d.of('right').pick(['dresser', 'cabinet', 'sideboard']), 'right', 0.5, {}, { over: 0.1 }) ?? L.wall('trolley', 'right', 0.6, {}, { over: 0.2 }))
  if (maybe(c, 0.7, 'trolley') && !L.items.some((i) => i.kind === 'trolley')) L.wall('trolley', 'right', 1, {}, { over: 0.2 }, 'trolley')
  finish(c, { corners: ['plant', 'basket', 'plant', 'urn'], front: ['green', 'crates', 'bench'], walls: ['clock', 'shelf', 'hanging', 'picture', 'trailing'] })
}
const dining = (c: Ctx) => {
  const { L, d } = c
  const long = L.hx > 2.2 ? 1.8 : 1.5
  const round = d.of('round').yes(0.3)
  const [x, z] = [-0.15, 0.32]
  const t = round
    ? table(c, 'round', x, z, 1.2, 1.2, 0, { n: 4 })
    : table(c, 'dining', x, z, long, 0.9, 0, { heads: L.hx > 2.3 && d.of('heads').yes(0.6), bench: L.D.look.thick > 1.05 && d.of('bench').yes(0.35) })
  if (t) L.rug(x, z, round ? 2.3 : long + 1.0, round ? 2.2 : 2.0)
  const s = L.wall(d.of('side').pick(['sideboard', 'dresser', 'sideboard']), 'back', 0.5, { w: 1.5 }, { over: 0.45 })
  if (s?.kind === 'sideboard') {
    L.over(s, d.of('over').pick(['mirror', 'picture']), { w: 0.9, h: 0.65 }, 1.3)
  }
  L.wall(d.of('right').pick(['cabinet', 'cabinet', 'fireplace', 'tallclock']), 'right', 0.45, {})
  if (maybe(c, 0.6, 'console')) L.wall('console', 'right', 0.95, { w: 0.9 }, { over: 0.4 })
  finish(c, { corners: ['plant', 'urn', 'floorlamp', 'plant'], front: ['green', 'shelf', 'chest'] })
}
const study = (c: Ctx) => {
  const { L, d } = c
  const free = d.of('free').yes(0.35) && L.hz > 1.75
  const kind = d.of('desk').pick(['desk', 'desk', 'computer'])
  let desk: Item | null = null
  if (free) desk = L.at(kind, -0.35, -L.hz + 1.55, 0, { w: 1.4, d: 0.68, n: 3 })
  desk ??= L.wall(kind, 'back', 0.42, { w: 1.35, n: 3 }, { over: 0.8 })
  if (desk) {
    // (one sits at its back when it stands free, before it by the wall)
    const s = free && !desk.wall ? -1 : 1
    L.at(d.of('seat').pick(['office', 'office', 'carver']), desk.x + 0.02, (s > 0 ? desk.z1 : desk.z0) + s * 0.16, (s > 0 ? PI : 0) + d.of('swing').bell() * 0.5, {}, { group: desk.group, gap: 0.01 })
    if (kind === 'desk') lampOn(c, desk, -0.85, 'desk lamp')
  }
  L.wall('bookcase', 'right', 0.02, { w: 1.2, h: 2.0, n: 5 })
  if (maybe(c, 1, 'second')) L.wall('bookcase', 'back', 1, { w: 0.9, h: 2.0, n: 5 })
  const a = L.wall('armchair', 'right', 0.78, { w: 0.8, d: 0.8, cosy: true }, { over: 0.1 })
  if (a) {
    void (L.beside(a, 1, 'floorlamp', { h: 1.55, w: 0.34, d: 0.34 }) ?? L.beside(a, -1, 'side', { w: 0.4, d: 0.38 }))
    L.rug(a.x - 0.9, a.z, 1.9, 1.4, PI / 2)
  } else L.rug(0, 0.4, 2.0, 1.4)
  if (maybe(c, 0.6, 'pouf')) L.at('pouf', (a?.x ?? 0) - 0.95, a?.z ?? 0.5, 0, { w: 0.44, d: 0.44 })
  if (maybe(c, 0.6, 'trunk')) L.wall(d.of('low').pick(['trunk', 'chest']), 'back', 0.05, { w: 0.85 }, { over: 0.2 })
  finish(c, { corners: ['plant', 'urn', 'basket', 'coats'], walls: ['picture', 'clock', 'shelf', 'hanging', 'picture'], front: ['read', 'green', 'shelf', 'floor'] })
}
const child = (c: Ctx) => {
  const { L, d } = c
  const w: WallName = d.of('wall').yes(0.55) ? 'right' : 'back'
  const bunk = d.of('bunk').yes(0.4)
  // the bed lies along its wall: its head in the corner
  const turn = w === 'right' ? 0 : PI / 2
  const ask = bunk ? {} : { w: 0.86, d: 1.65, extra: d.of('house').yes(0.5), cosy: true }
  const kind = bunk ? 'bunk' : 'childbed'
  const p = L.make(kind, ask)
  const e = p.box()
  const [bw, bd] = [(e.max[0] - e.min[0]) / 2, (e.max[2] - e.min[2]) / 2]
  const tryAt = (k: number) =>
    w === 'right' ? L.at(kind, L.hx - bw - 0.05 - (e.max[0] + e.min[0]) / 2, -L.hz + bd + 0.05 + k, turn, ask) : L.at(kind, L.hx - bd - 0.05 - k, -L.hz + bw + 0.05, -PI / 2, ask)
  if (![0, 0.4, 0.8].some((k) => tryAt(k))) L.wall('childbed', other(w), 0.5, { w: 0.86, d: 1.6 }, { over: 0.2 })
  const o = other(w)
  if (o === 'back') {
    const t = L.wall('desk', 'back', 0.35, { w: 1.0, d: 0.54, n: 2, h: 0.73 }, { over: 0.7 })
    if (t) L.at('chair', t.x, t.z1 + 0.1, PI + 0.15, { cosy: false }, { group: t.group, gap: 0.01 })
  } else L.wall('chest', 'right', 0.5, { w: 0.9, n: 3 }, { over: 0.4 })
  L.wall('bookcase', o, o === 'back' ? 0.75 : 0.9, { w: 0.85, h: 1.2, n: 3 }, { over: 0.3 })
  const [x, z] = [-0.35, L.hz * 0.32]
  L.rug(x, z, 1.9, 1.7)
  const play = ['toys', 'horse', 'easel', 'cushions'].sort((p1, p2) => d.of(p1)() - d.of(p2)())
  const spots: [number, number, number][] = [[x - 0.15, z - 0.05, 0.25], [L.hx - 0.75, L.hz - 0.55, -0.9], [-L.hx + 0.55, L.hz - 0.6, 0.6], [0.75, 0.1, -0.4], [-L.hx + 0.6, 0.2, 0.9]] // prettier-ignore
  let n = Math.round(1.6 + 2.4 * c.full)
  for (const k of play)
    for (const [i, s] of spots.entries())
      if (n > 0 && s[0] < 90 && L.at(k, s[0], s[1], s[2], {}, { gap: 0.1 })) {
        spots[i] = [99, 0, 0]
        n--
        break
      }
  if (maybe(c, 0.7, 'wardrobe')) L.wall('wardrobe', o, 0.95, { w: 0.95, h: 1.85 })
  finish(c, { corners: ['basket', 'plant', 'floorlamp', 'cushions'], front: ['toys', 'floor', 'play'], walls: ['picture', 'shelf', 'hanging', 'picture', 'clock'] })
}
const bathroom = (c: Ctx) => {
  const { L, d } = c
  const back = d.of('wall').yes(0.6)
  const b = back ? L.wall('bath', 'back', 0.85, { w: 1.65, dressed: true }, { over: 0.4 }) : L.wall('bath', 'right', 0.2, { w: 1.65, dressed: true }, { over: 0.4 })
  if (!b)
    void (
      L.wall('bath', 'back', 0.9, { w: 1.45, d: 0.7 }, { over: 1 }) ??
      L.wall('bath', 'right', 0.2, { w: 1.45, d: 0.7 }, { over: 1 }) ??
      L.wall('bath', 'left', 0.5, { w: 1.45, d: 0.7 }, { gap: 0.08 })
    )
  const w: WallName = back ? 'right' : 'back'
  const s = L.wall('basin', w, back ? 0.6 : 0.62, { w: 0.85, dressed: true }, { over: 0.5 }) ?? L.wall('basin', other(w), 0.2, { w: 0.6 }, { over: 0.5 })
  if (s) {
    const m = L.over(s, 'mirror', { w: 0.6, h: 0.78 }, 1.12) ?? L.over(s, 'mirror', { w: 0.42, h: 0.6 }, 1.2, { near: 0.5 }, 'small mirror')
    const u = s.wall === 'back' ? s.x : s.z
    if (m) for (const k of [-1, 1]) L.hang('sconce', s.wall!, u + k * 0.48, 1.42, { w: 0.15, d: 0.2, h: 0.3 }, { near: 0.06 }, 'sconce')
  }
  if (!L.items.some((i) => i.kind === 'mirror'))
    void (L.over(s, 'mirror', { w: 0.36, h: 0.5 }, 1.3, { near: 0.75 }, 'small mirror') ?? L.walls.some((q) => L.hang('mirror', q, L.faces[q].mid, 1.2, { w: 0.42, h: 0.6 }, { near: 2 }, 'mirror by')))
  // (its cistern never before a window)
  void (
    L.wall('toilet', w, back ? 1 : 0.25, {}, { over: 0.1 }) ??
    L.wall('toilet', other(w), 0.2, {}, { over: 0.1 }) ??
    L.wall('toilet', w, back ? 1 : 0.25, { h: 0.74 }, { over: 0 }) ??
    L.wall('toilet', other(w), 0.2, { h: 0.74 }, { over: 0 }) ??
    L.wall('toilet', 'left', 0.5, { h: 0.74 }, { gap: 0.1 })
  )
  // a shower in a corner that is left, its curtain drawn round it
  void (
    L.wall('shower', 'back', 0, {}) ??
    L.wall('shower', 'right', 1, {}) ??
    L.wall('shower', 'back', 1, {}) ??
    L.wall('shower', 'right', 0, {}) ??
    L.wall('shower', 'left', 0.5, { w: 0.8, d: 0.8 }, { gap: 0.08 })
  )
  if (b) void (L.rug(back ? b.x : b.x0 - 0.38, back ? b.z1 + 0.38 : b.z, 1.05, 0.62, back ? 0 : PI / 2) ?? L.rug(-0.1, 0.35, 0.95, 0.6))
  const bar = (wide: number, y: number) => L.walls.some((q) => L.hang('towelbar', q, L.spot(q, 0, 0)[0] ? (b?.z ?? 0) : (b?.x ?? 0), y, { w: wide, h: 0.55 }, { near: 3 }, 'towelbar'))
  void (
    (d.of('bar').yes(0.5) && bar(0.6, 0.9)) ||
    (L.wall('towels', w, 0, {}, { over: 0.3 }) ?? L.wall('towels', other(w), 0.1, {}, { over: 0.3 })) ||
    bar(0.4, 1.0) ||
    bar(0.36, 1.25) ||
    L.wall('towels', 'left', 0.7, { h: 1.0, d: 0.3, extra: true }, { gap: 0.1 })
  )
  if (maybe(c, 0.8, 'stool')) L.at('stool', back ? (b?.x0 ?? 0) - 0.3 : (b?.x0 ?? 0) - 0.35, back ? (b?.z ?? 0) : (b?.z1 ?? 0) + 0.1, 0.2, { w: 0.34, d: 0.34 })
  if (maybe(c, 0.7, 'store')) void (L.wall('cabinet', w, 0.3, { w: 0.75, h: 1.6 }) ?? L.wall('chest', 'back', 0.1, { w: 0.6 }, { over: 0.4 }))
  finish(c, { corners: ['plant', 'basket', 'plant'], walls: ['shelf', 'picture', 'trailing', 'hanging'], low: ['basket', 'plant', 'stool'] })
}
const farm = (c: Ctx) => {
  const { L, d } = c
  run(c, 'back', Math.min(2.4, L.hx * 2 - 2.2), 0.3)
  const heat = d.of('heat').pick(['fireplace', 'stove'])
  const f = L.wall(heat, 'right', 0.3, heat === 'stove' ? { w: 0.8, h: Math.min(2.3, L.high - 0.15) } : { w: 1.5 })
  if (!f) L.wall(heat === 'stove' ? 'fireplace' : 'stove', 'back', 1, {}, { over: 0.2 })
  if (f) void (L.beside(f, 1, 'basket', { w: 0.42, d: 0.42, h: 0.3 }, { gap: 0.12 }) ?? L.beside(f, -1, 'basket', { w: 0.42, d: 0.42, h: 0.3 }, { gap: 0.12 }))
  void (L.wall('dresser', 'back', 1, { w: 1.2 }) ?? L.wall('dresser', 'right', 0.9, { w: 1.1 }) ?? L.wall('cabinet', 'back', 1, { w: 0.8 }) ?? L.wall('cabinet', 'right', 0.9, { w: 0.8 }))
  const [x, z] = [-0.35, L.hz * 0.3]
  if (table(c, 'dining', x, z, L.hx > 2.5 ? 1.9 : 1.6, 0.88, 0, { bench: d.of('bench').yes(0.7), heads: L.hx > 2.7 })) L.rug(x, z, 2.8, 1.9)
  if (maybe(c, 0.8, 'rocker')) L.at('rocker', L.hx - 0.75, L.hz - 0.75, -2.3, { cosy: true }, { gap: 0.1 })
  if (maybe(c, 0.6, 'crates')) L.wall('trolley', 'right', 0.95, {}, { over: 0.2 })
  finish(c, { corners: ['basket', 'plant', 'urn', 'coats'], front: ['bench', 'green', 'crates', 'chest'], walls: ['shelf', 'clock', 'hanging', 'picture'] })
}
const shop = (c: Ctx) => {
  const { L, d } = c
  // the counter off the back wall, with room behind it for one to stand
  const s = d.of('side').pick([-1, 1])
  const x = s * L.hx * 0.32 + 0.1
  const t = L.at('till', x, -L.hz + 1.35, 0, { w: 1.7, dressed: true })
  L.wall('goods', 'back', 0.5 + s * 0.16, { w: 1.5, h: 1.95, n: 4, dressed: true }, {}, 'goods a')
  L.wall('goods', 'right', 0.62, { w: 1.4, h: 1.95, n: 4, dressed: true }, {}, 'goods b')
  L.wall('goods', 'back', 0.5 - s * 0.35, { w: 1.1, h: 1.95, n: 4, dressed: true }, {}, 'goods c')
  // what is fresh stands out on the floor, in one row or two
  const awning = d.of('awning').yes(0.5)
  void (L.at('crates', -s * L.hx * 0.3, L.hz * 0.35, 0, { w: 1.2, extra: awning }, { gap: 0.3 }) ?? L.at('crates', 0, L.hz * 0.35, 0, { w: 1.0, extra: false }, { gap: 0.2 }))
  if (maybe(c, 1.2, 'second'))
    void (L.at('crates', -L.hx + 0.6, L.hz * 0.1, PI / 2, { w: 1.1, extra: false }, { gap: 0.25 }, 'crates') ?? L.at('trolley', -L.hx + 0.45, L.hz * 0.4, PI / 2, {}, { gap: 0.2 }))
  if (maybe(c, 1, 'barrel')) L.wall('urn', 'front', d.of('barrel').in(0.1, 0.4), { h: 0.7 }, { gap: 0.15 })
  L.wall('goods', 'right', 1, { w: 1.1, h: 1.6, n: 3, dressed: true }, {}, 'goods d')
  if (maybe(c, 1, 'round')) L.at('round', s * L.hx * 0.5, L.hz * 0.5, 0, { w: 0.8, d: 0.8, dressed: true }, { gap: 0.3 })
  if (t) L.rug(t.x, t.z1 + 0.6, 1.6, 0.95)
  for (const [k, w] of (['back', 'right'] as const).entries())
    if (maybe(c, 0.8, `menu ${k}`)) void (L.hang('menu', w, k ? -0.5 : 0, 1.3, { w: 0.55, h: 0.8 }, { near: 3 }) ?? L.hang('menu', w, 0, 1.35, { w: 0.4, h: 0.6 }, { near: 3 }, 'menu small'))
  finish(c, { corners: ['basket', 'plant', 'basket', 'urn'], low: ['basket', 'plant', 'urn'], walls: ['shelf', 'clock', 'hanging', 'picture'] })
}
/** how far a high stool's middle is from a counter whose front goes down to the floor: the knees are before it (metres) */
const KNEES = 0.5
const cafe = (c: Ctx) => {
  const { L, d } = c
  const wide = Math.min(2.4, L.hx * 0.85)
  const x = L.hx - wide / 2 - 0.75
  const bar = L.at('cafebar', x, -L.hz + 1.32, 0, { w: wide, dressed: true })
  L.wall('goods', 'back', 0.72, { w: 1.2, h: 1.85, n: 4, dressed: true }, {}, 'goods a')
  void (L.hang('menu', 'back', x - 0.95, 1.25, { w: 0.6, h: 0.9 }, { near: 1.5 }) ?? L.hang('menu', 'right', 0, 1.25, { w: 0.6, h: 0.9 }, { near: 1.5 }))
  if (bar && maybe(c, 0.7, 'stools')) for (const k of [-0.6, 0, 0.6]) L.at('barstool', bar.x + k, bar.z1 + KNEES, PI, { h: 0.7, w: 0.34, d: 0.34 }, { gap: 0.02 }, 'barstool')
  const kind = d.of('cloths').yes(0.4) ? 'clothed' : 'round'
  const spots: [number, number][] = [[-L.hx * 0.52, L.hz * 0.52], [L.hx * 0.28, L.hz * 0.6], [-L.hx * 0.6, -L.hz * 0.18], [L.hx * 0.72, L.hz * 0.2], [-L.hx * 0.1, L.hz * 0.25]] // prettier-ignore
  let n = Math.round(2 + 2.2 * c.full)
  for (const [k, [px, pz]] of spots.entries()) if (n > 0 && table(c, kind, px, pz, 0.72, 0.72, 0, { n: 2, name: `cafe ${k}` })) n--
  finish(c, { corners: ['plant', 'plant', 'urn', 'coats'], low: ['plant', 'basket', 'plant'], walls: ['picture', 'clock', 'shelf', 'hanging', 'picture', 'trailing'] })
}
/** A bar: the counter off the back wall with room behind it for whoever pours, the bottles on shelves at their back, high
 *  stools before it, small tables for two, and not much light. */
const bar = (c: Ctx) => {
  const { L } = c
  const wide = Math.min(2.5, L.hx * 0.95)
  const x = L.hx - wide / 2 - 0.75
  const group = 'bar'
  const t = L.at('cafebar', x, -L.hz + 1.42, 0, { w: wide, dressed: true, of: 'bar' }, { group })
  for (const [k, u] of [0.8, 0.52].entries()) L.wall('goods', 'back', u, { w: 1.2, h: 1.9, n: 4, dressed: true, of: 'bar' }, {}, `bottles ${k}`)
  if (t) for (const k of [-0.9, -0.3, 0.3, 0.9]) L.at('barstool', t.x + k * (wide / 2 - 0.28), t.z1 + KNEES, PI, { h: 0.72, w: 0.34, d: 0.34 }, { group, gap: 0.02 }, 'barstool')
  for (const u of [0.25, 0.75]) L.hang('sconce', 'right', L.faces.right.mid + (u - 0.5) * L.faces.right.half, 1.55, {}, { near: 1.2 }, 'sconce')
  const spots: [number, number][] = [[-L.hx * 0.55, L.hz * 0.5], [L.hx * 0.3, L.hz * 0.62], [-L.hx * 0.62, -L.hz * 0.2]] // prettier-ignore
  let n = Math.round(1 + 1.6 * c.full)
  for (const [k, [px, pz]] of spots.entries()) if (n > 0 && table(c, 'round', px, pz, 0.66, 0.66, 0, { n: 2, name: `bar ${k}` })) n--
  finish(c, { corners: ['floorlamp', 'plant', 'urn', 'coats'], low: ['plant', 'urn'], walls: ['picture', 'clock', 'picture', 'hanging'] })
}
/** A party: the middle of the floor is left free to dance on (acts.ts puts the dancers there); the music by a wall, a
 *  long table with the cake and a cart of drinks by another, chairs along the walls, balloons and flags. */
const party = (c: Ctx) => {
  const { L, d } = c
  L.keep.push({ x0: -L.hx * 0.6, x1: L.hx * 0.4, z0: -L.hz * 0.25, z1: L.hz * 0.8, y0: 0, y1: 2, of: 'dance' })
  const w: WallName = d.of('wall').yes(0.5) ? 'back' : 'right'
  void (L.wall('music', w, 0.5, {}) ?? L.wall('music', other(w), 0.5, {}))
  const t = L.wall('dining', other(w), 0.55, { w: 1.6, d: 0.72, dressed: true }) ?? L.wall('dining', w, 0.9, { w: 1.3, d: 0.7, dressed: true })
  L.top(t, 'cake', {}, 0.25, { back: -0.3 })
  if (t) void (L.beside(t, 1, 'trolley', {}, { gap: 0.12 }) ?? L.beside(t, -1, 'trolley', {}, { gap: 0.12 }))
  // chairs, their backs to the walls, wherever a wall is left
  let n = Math.round(2 + 4 * c.full)
  for (const [q, u] of [
    ['right', 0.1],
    ['back', 0.12],
    ['right', 0.92],
    ['back', 0.9],
    ['left', 0.3],
    ['left', 0.7],
    ['right', 0.5],
    ['back', 0.5],
  ] as [WallName, number][])
    if (n > 0 && L.wall('chair', q, u, { cosy: false }, { gap: 0.06, near: 0.7 }, 'chair')) n--
  for (const q of [w, other(w)]) L.wall('balloons', q, q === w ? 0.04 : 0.96, {}, { over: -1, gap: 0.05 }, `balloons ${q}`)
  for (const q of ['back', 'right'] as const) L.hang('hanging', q, L.faces[q].mid, 1.95, { art: 'flags', w: 1.3, h: 0.4 }, { near: 2 }, `flags ${q}`)
  finish(c, { corners: ['plant', 'floorlamp', 'urn'], low: ['plant'], walls: ['picture', 'hanging', 'picture'] })
}
export const PLANS: Partial<Record<RoomId, (c: Ctx) => void>> = { living, bedroom, kitchen, dining, study, child, bathroom, farm, shop, cafe, bar, party, ...TRADES }
/** What a room is not one without, then what it is poorer without: either of those on a line. */
export const NEEDS: Partial<Record<RoomId, { must: string[][]; want: string[][] }>> = {
  living: { must: [['sofa'], ['coffee']], want: [['armchair'], ['fireplace', 'television', 'bookcase', 'sideboard'], ['rug']] },
  bedroom: { must: [['bed'], ['nightstand', 'side']], want: [['wardrobe'], ['chest', 'vanity'], ['rug']] },
  kitchen: {
    must: [['counter'], ['fridge'], ['cupboards', 'shelf']],
    want: [['dining', 'round', 'island']],
  },
  dining: { must: [['dining', 'round'], ['chair']], want: [['sideboard', 'dresser', 'cabinet'], ['rug']] },
  study: {
    must: [
      ['desk', 'computer'],
      ['office', 'carver'],
    ],
    want: [['bookcase'], ['armchair'], ['rug']],
  },
  child: { must: [['bunk', 'childbed']], want: [['toys', 'horse', 'easel'], ['desk', 'chest'], ['rug']] },
  bathroom: { must: [['bath'], ['basin'], ['toilet'], ['mirror'], ['towels', 'towelbar']], want: [['shower'], ['rug']] },
  farm: { must: [['counter'], ['dining'], ['fireplace', 'stove']], want: [['chair'], ['dresser', 'cabinet'], ['rug']] },
  shop: { must: [['till'], ['goods']], want: [['crates'], ['menu']] },
  cafe: { must: [['cafebar'], ['round', 'clothed'], ['chair']], want: [['goods'], ['menu']] },
  bar: { must: [['cafebar'], ['barstool'], ['goods']], want: [['round'], ['sconce', 'floorlamp']] },
  party: { must: [['music'], ['dining'], ['chair']], want: [['cake'], ['balloons'], ['trolley'], ['hanging']] },
  ...TRADE_NEEDS,
}
/** Which rooms hang a lamp over what: the middle of this piece, or of the room. */
export const LIT: Partial<Record<RoomId, string[]>> = {
  living: ['coffee'],
  dining: ['dining', 'round'],
  kitchen: ['island', 'dining', 'round'],
  farm: ['dining'],
  cafe: ['cafebar'],
  bar: ['cafebar'],
  shop: ['till'],
  study: ['desk', 'computer'],
  bakery: ['cakes', 'till'],
  cabin: ['round', 'dining'],
  library: ['coffee'],
  workshop: ['workbench'],
  clinic: ['computer'],
}
