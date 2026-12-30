import type { Dice } from '../base/dice'
import type { V3 } from '../../../src/lib/sculpt'
import type { Mark } from '../base/thing'
import { handleOf, standAt } from '../motion/open'
import type { Layout } from './layout'

// What is done where, for whoever is put into a room: a word on each mark, the name of an action of motion/acts. One sits
// at a table to eat, at a desk to write, on a sofa to talk; one stands at the stove, the sink, behind a counter.

/** Sitting or lying, by what one is on; for a plain seat, by what it stands at (the first of these found in its group). */
const AT: [string[], string[]][] = [
  [
    ['desk', 'schooldesk'],
    ['write', 'read-letter', 'write'],
  ],
  [['computer', 'piano'], ['type']],
  [['sewing'], ['type']],
  [
    ['dining', 'round', 'clothed', 'cafebar', 'island'],
    ['eat', 'drink', 'sit-talk', 'tea', 'eat'],
  ],
  [['vanity'], ['sit-crossed']],
]
const ON: Record<string, string[]> = {
  sofa: ['sit-talk', 'read', 'sit-back', 'phone', 'sit-crossed'],
  armchair: ['read', 'sit-back', 'cat-lap', 'drink', 'sit-crossed'],
  rocker: ['read', 'cat-lap', 'sit-back'],
  windowseat: ['read', 'sit-crossed', 'guitar'],
  daybed: ['sit-back', 'read'],
  nest: ['read', 'swing-legs'],
  pouf: ['sit-knees', 'sit-talk'],
  bed: ['sleep', 'sleep-side', 'sleep'],
  childbed: ['sleep-side', 'sleep'],
  bunk: ['sleep', 'sleep-side'],
  couch: ['lie'],
  cushions: ['floor', 'meditate'],
  horse: ['swing-legs'],
  bench: ['sit-talk', 'sit'],
  shoes: ['sit'],
}
const SEAT = ['sit', 'sit-crossed', 'sit-knees', 'drink']
/** Standing: what is done at a thing, where along it (−1 to 1), on which side of it (1: before it). What matters first. */
const STAND: [string, string[], number, number][] = [
  ['till', ['greet', 'count', 'present'], 0, -1],
  ['cakes', ['present', 'greet'], 0, -1],
  ['cafebar', ['pour', 'greet'], 0, -1],
  ['music', ['bop', 'groove'], 0, 1],
  ['basin', ['wash'], 0, 1],
  ['stove', ['taste', 'fry'], 0, 1],
  ['workbench', ['saw', 'hammer', 'fix'], -0.3, 1],
  ['airer', ['hang'], 0, 1],
  ['ironing', ['wipe-table'], 0.1, 1],
  ['blackboard', ['explain'], 0.5, 1],
  ['island', ['knead', 'roll'], 0, -1],
  ['scale', [], 0, 1],
  ['toykitchen', ['stir'], 0, 1],
  ['easel', ['paint'], 0, 1],
  ['bookcase', ['reach'], 0, 1],
  ['goods', ['reach', 'count'], 0, 1],
  ['hooks', ['reach'], 0, 1],
  ['washer', ['pick-low'], 0, 1],
  ['tank', ['point'], 0, 1],
  ['plantstand', ['water'], 0, 1],
  ['plant', ['water'], 0, 1],
  ['urn', ['water'], 0, 1],
  ['crates', ['pick-table'], 0, 1],
  ['dresser', ['dust'], 0, 1],
  ['trolley', ['pour'], 0, 1],
  ['wardrobe', ['choose'], 0, 1],
]
/** A floor that a room kept free for it (`Layout.keep`, by its name): what is done on it, by those who stand apart there. */
const FLOOR: Record<string, string[]> = { dance: ['sway', 'step-touch', 'twist', 'groove', 'disco', 'bop'] }
/** where on such a floor, as shares of its half (the middle last: it is the way across) */
const APART: [number, number][] = [[-0.55, 0.5], [0.55, 0.35], [-0.45, -0.5], [0.6, -0.55], [0, 0]] // prettier-ignore
/** All that may be done at a piece of this kind, and on a floor kept free for something, whichever the dice chose for one. */
export const doneAt = (kind: string): string[] => [...(ON[kind] ?? []), ...STAND.filter(([k]) => k === kind).flatMap(([, l]) => l)]
export const doneOn = (floor: string): string[] => FLOOR[floor] ?? []
/** What is opened in a room by whoever stands at it, with the hand on its handle (motion/open.ts): the first of these has
 *  someone's place before it, and the next. Between two rounds of it they stand so. */
const OPENED = ['fridge', 'counter', 'chest', 'cupboards', 'sideboard', 'nightstand']
const BETWEEN = 'hips'
/** The handles of a piece, the one a hand finds best first: the nearest to where a hand hangs, `floor` under it. */
const handy = (l: Mark[], floor: number) => l.filter((m) => handleOf(m)).sort((p, q) => Math.abs(p.at[1] - floor - 0.95) - Math.abs(q.at[1] - floor - 0.95))
/** Where one stands to open it (`way`: the best place, or the next): a place to stand that says which door it is of. */
const opener = (m: Mark, floor: number, way = 0, item?: number): Mark => {
  const s = standAt(handleOf(m)!, 1, way)
  return { kind: 'stand', at: [s.x, floor, s.z], turn: s.yaw, act: BETWEEN, room: [0.3, 0.3], opens: m.opens, ...(way && { way }), ...(item !== undefined && { item }) }
}
/** All the words there are here: a test holds them to the actions that there are. */
export const WORDS = [
  ...new Set([
    ...AT.flatMap(([, l]) => l),
    ...Object.values(ON).flat(),
    ...SEAT,
    ...STAND.flatMap(([, l]) => l),
    ...Object.values(FLOOR).flat(),
    'stir',
    'wash',
    'paint',
    'plant',
    'pet-low',
    'shade',
    'hips',
    'change',
    'floor',
    'sit-knees',
    'read',
    'hands-behind',
    'lie',
    'write',
    'sit',
    'sit-back',
    'sleep-side',
    'tap-pour',
  ]),
]
/** Nobody is shown there. */
const PRIVATE = new Set(['toilet', 'bath', 'shower'])

/** What is done on a piece by itself. */
export function actOf(kind: string, m: Mark, d: Dice): string | undefined {
  if (m.act || (m.kind !== 'sit' && m.kind !== 'lie')) return m.act
  const l = ON[kind] ?? SEAT
  return d.pick(m.kind === 'sit' && l[0].startsWith('sleep') ? ['sit', 'sit-back'] : l)
}
/** The marks of one piece: what is done on it, and before it (or behind). */
export function marksOf(kind: string, b: { marks: Mark[]; box(): { min: V3; max: V3 } }, d: Dice): Mark[] {
  const l = b.marks.map((m, k) => ({ ...m, act: actOf(kind, m, d.of(k)) })).map(({ act, ...m }) => (act ? { ...m, act } : m))
  const h = OPENED.includes(kind) ? handy(l, 0)[0] : undefined
  if (h && !l.some((m) => m.kind === 'stand')) l.push(opener(h, 0))
  const s = STAND.find(([k, words]) => k === kind && words.length)
  if (!s || l.some((m) => m.kind === 'stand')) return l
  const { min, max } = b.box()
  const side = s[3]
  l.push({
    kind: 'stand',
    at: [(min[0] + max[0]) / 2 + (s[2] * (max[0] - min[0])) / 2, 0, side > 0 ? max[2] + 0.34 : min[2] - 0.34],
    turn: kind === 'blackboard' || side < 0 ? 0 : Math.PI,
    act: d.of('stands').pick(s[1]),
    room: [0.3, 0.3],
  })
  return l
}
const HALF = 0.27
/** Words for all the marks of a room, and the places to stand in it, where one has room to: at most `most`. */
export function doings(L: Layout, d: Dice, fy: number, most = 7): Mark[] {
  const out: Mark[] = []
  const can = (x: number, z: number, half = HALF) => {
    const up = L.under({ x0: x, x1: x, z0: z, z1: z }) ?? 0
    const q = { x0: x - half, x1: x + half, z0: z - half, z1: z + half, y0: fy, y1: fy + up + 1.75 }
    return L.free(q, { gap: 0 }) && !out.some((m) => Math.hypot(m.at[0] - x, m.at[2] - z) < 0.62)
  }
  const stand = (x: number, z: number, turn: number, act: string, more: Partial<Mark> = {}) => {
    // (who opens a door stands close to what is beside it)
    if (out.length >= most || !can(x, z, more.opens === undefined ? HALF : 0.22)) return false
    const up = L.under({ x0: x, x1: x, z0: z, z1: z }) ?? 0
    out.push({ kind: 'stand', at: [x, fy + up, z], turn, act, room: [0.3, 0.3], ...more })
    return true
  }
  // (a floor to dance on first: four on it at most, turned to the room's middle, the rest of the places for the rest)
  for (const k of L.keep) {
    // (behind the screen, looking out: folding.ts)
    if (k.of === 'change') out.push({ kind: 'stand', at: [k.at![0], fy, k.at![1]], turn: k.at![2], act: 'change', room: [0.3, 0.3] })
    const words = k.of && FLOOR[k.of]
    if (!words) continue
    const [cx, cz, rx, rz] = [(k.x0 + k.x1) / 2, (k.z0 + k.z1) / 2, (k.x1 - k.x0) / 2, (k.z1 - k.z0) / 2]
    for (const [n, [u, v]] of APART.entries()) {
      const [x, z] = [cx + u * rx, cz + v * rz]
      const q = { x0: x - HALF, x1: x + HALF, z0: z - HALF, z1: z + HALF, y0: fy, y1: fy + 1.75 }
      if (out.length < 4 && L.free(q, { gap: 0, within: true }) && !out.some((m) => Math.hypot(m.at[0] - x, m.at[2] - z) < 0.9))
        out.push({ kind: 'stand', at: [x, fy, z], turn: Math.atan2(cx - x, cz - z + 0.4), act: d.of(`floor ${n}`).pick(words), room: [0.3, 0.3] })
    }
  }
  // (who opens something stands where its door does not come: before anyone else has that place)
  let opened = 0
  for (const kind of OPENED) {
    const k = L.items.findIndex((q) => q.kind === kind)
    if (k < 0 || opened > 1) continue
    // (the handiest of its doors that has room before it)
    find: for (const h of handy(L.items[k].marks, fy + (L.under(L.items[k]) ?? 0)).slice(0, 4))
      for (const way of [0, 1]) {
        const m = opener(h, 0, way, k)
        if (!stand(m.at[0], m.at[2], m.turn ?? 0, BETWEEN, { opens: m.opens, item: k, ...(way && { way }) })) continue
        h.item = k
        opened++
        break find
      }
  }
  for (const [k, i] of L.items.entries()) {
    const mates = L.items.filter((q) => q.group === i.group).map((q) => q.kind)
    const at = AT.find(([l]) => l.some((q) => mates.includes(q)))?.[1]
    // (what a piece says itself of standing is kept only where one can stand)
    for (const m of i.marks) if (m.kind === 'stand' && m.act && !PRIVATE.has(i.kind)) stand(m.at[0], m.at[2], m.turn ?? 0, m.act)
    i.marks = PRIVATE.has(i.kind)
      ? i.marks.filter((m) => m.kind !== 'sit' && m.kind !== 'lie' && m.kind !== 'stand')
      : i.marks
          .filter((m) => m.kind !== 'stand')
          .map((m, j) => (m.kind !== 'sit' && m.kind !== 'lie' ? m : { ...m, act: m.act ?? (ON[i.kind] || !at ? actOf(i.kind, m, d.of(`${k} ${j}`)) : d.of(`${k} ${j}`).pick(at)) }))
  }
  // (where one changes clothes the wardrobe comes first)
  const changes = L.keep.some((k) => k.of === 'change')
  for (const [kind, words, u, side] of changes ? STAND.toReversed() : STAND)
    for (const [k, i] of L.items.filter((q) => q.kind === kind).entries()) {
      if (!words.length || k > 1) continue
      const [c, n] = [Math.cos(i.turn), Math.sin(i.turn)]
      const quarter = Math.abs(n) > 0.7
      const [hw, hd] = quarter ? [(i.z1 - i.z0) / 2, (i.x1 - i.x0) / 2] : [(i.x1 - i.x0) / 2, (i.z1 - i.z0) / 2]
      const [cx, cz] = [(i.x0 + i.x1) / 2, (i.z0 + i.z1) / 2]
      const off = (hd + 0.34) * side
      for (const v of [u, u + 0.45, u - 0.45]) {
        const p = v * hw
        const [x, z] = [cx + p * c + off * n, cz - p * n + off * c]
        if (!can(x, z)) continue
        stand(x, z, kind === 'blackboard' ? i.turn : i.turn + (side > 0 ? Math.PI : 0), d.of(`${kind} ${k}`).pick(words))
        break
      }
    }
  return out
}
