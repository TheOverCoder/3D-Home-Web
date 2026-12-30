import { HOUR, type Box, type Event, type Life, type Move, type Offer, type P, type Person, type Rows, type Scene, type Site, type State, type Trait, type World } from '../../../src/life/rows'
import { whereAt } from '../../../src/life/read'

// One frozen place and one frozen day in it, written by hand: what the judge, the bodies, the words and the page are built
// against, and what stays true when the writer changes. It has a seat, a scene of two, a day cut by the player, a wish that
// is given; and days that are broken, each in one way. Its rows are its own (few): the real ones are offers.ts and the rest.

const PI = Math.PI
const offers: readonly Offer[] = [
  { id: 'sleep', act: 'sleep', by: ['home'], need: 'sleep', gives: 1, secs: [100, 500], sign: { picture: 'sleep' }, why: 'ישן בבית' },
  { id: 'eat', act: 'eat', by: ['home'], need: 'food', gives: 0.8, secs: [20, 80], sign: { picture: 'food' }, why: 'אוכל בבית' },
  { id: 'away', act: 'talk', by: ['road'], need: 'work', gives: 0.5, secs: [40, 400], sign: { picture: 'basket' }, why: 'יצא לסידורים' },
  { id: 'water', act: 'water', by: ['pots'], need: 'work', gives: 0.3, secs: [15, 60], sign: { hand: 'can', picture: 'flower' }, why: 'משקה את העציצים', dry: true },
  { id: 'hoe', act: 'hoe', by: ['bed'], need: 'work', gives: 0.4, secs: [15, 90], sign: { hand: 'hoe' }, why: 'עודר בערוגה', who: 'grown', dry: true },
  { id: 'read', act: 'read', by: ['seat'], need: 'rest', gives: 0.5, secs: [20, 90], sign: { hand: 'book' }, why: 'קורא על הספסל' },
  { id: 'sit', act: 'sit-back', by: ['seat'], need: 'rest', gives: 0.5, secs: [15, 90], sign: { picture: 'sun' }, why: 'נח בשמש' },
  { id: 'sell', act: 'count', by: ['stall'], need: 'work', gives: 0.5, secs: [40, 250], sign: { picture: 'bread' }, why: 'עומד בדוכן הלחם', life: ['baker'] },
  { id: 'look', act: 'think', by: ['pond', 'counter'], need: 'fun', gives: 0.3, secs: [10, 60], sign: { picture: 'look' }, why: 'מסתכל' },
  { id: 'play', act: 'hop', by: ['square', 'grass'], need: 'fun', gives: 0.6, secs: [15, 90], sign: { picture: 'ball' }, why: 'קופצת בחצר', who: 'kid' },
  { id: 'bees', act: 'think', by: ['hives'], need: 'work', gives: 0.5, secs: [20, 120], sign: { picture: 'bee' }, why: 'מקשיב לדבורים', life: ['beekeeper'] },
]
const scenes: readonly Scene[] = [
  { id: 'chat', roles: [{ act: 'talk' }, { act: 'listen' }], by: ['square'], apart: 1.05, face: 'each', need: 'talk', gives: 0.6, secs: [15, 60], sign: { picture: 'talk' }, why: 'מדברים ליד המזרקה', odds: 1, lines: ['ראית כמה ציפורים היו הבוקר?'] },
  { id: 'share', roles: [{ act: 'eat' }, { act: 'bite' }], by: ['seat'], apart: 0.8, face: 'one', need: 'talk', gives: 0.8, secs: [20, 60], sign: { picture: 'bread' }, why: 'אוכלים לחם חם על הספסל', odds: 0 },
] // prettier-ignore
const day = (id: string, label: string, things: string[] = []): Life => ({ id, label, loose: 0.5, things, blocks: [{ from: 21, to: 30, does: 'sleep' }, { from: 7, to: 8, does: 'food' }, { from: 8, to: 12, does: 'work' }, { from: 12, to: 13, does: 'food' }, { from: 13, to: 18, does: 'free' }, { from: 18, to: 19, does: 'food' }] }) // prettier-ignore
const lives: readonly Life[] = [day('baker', 'אופה', ['stall']), day('teacher', 'מורה'), day('knitter', 'סורגת'), day('beekeeper', 'כוורן', ['hives']), day('child', 'ילדה')]
const traits: readonly Trait[] = [
  { id: 'warm', label: 'חם', weigh: { talk: 1.6 }, offer: 'sell', line: 'בוא, תטעם' },
  { id: 'quiet', label: 'שקט', weigh: { rest: 1.5, talk: 0.7 }, offer: 'read', line: 'רגע, אני באמצע פרק' },
]
const events: readonly Event[] = [
  { id: 'no-flour', told: 'לאופה נגמר הקמח', when: { life: 'baker', hour: [13, 17] }, odds: 0.3, rest: 5, brings: [{ need: 'work', life: 'baker' }], asks: { good: 'flour', words: 'נגמר לי הקמח. יש לך אולי שק אחד?', thanks: 'הצלת את הלחם של היום!', scene: 'share' } },
] // prettier-ignore
const rows: Rows = { offers, scenes, lives, traits, events }

// ── the place: three houses round a square with a fountain ──

const boxes: readonly Box[] = [
  { at: [-7, -9], half: [3, 2.5], yaw: 0 },
  { at: [2, -10], half: [3, 2], yaw: 0 },
  { at: [10, -2], half: [2, 3], yaw: 0 },
  { at: [0, 0], half: [1.2, 1.2], yaw: 0 }, // the fountain
  { at: [-4, 4], half: [0.9, 0.3], yaw: 0 }, // a bench
  { at: [5, 5], half: [1.1, 0.5], yaw: 0 }, // a stall
  { at: [-3.5, -6.9], half: [0.25, 0.25], yaw: 0 }, // a pot by the wall
  { at: [-10, -2], half: [0.3, 0.6], yaw: 0 }, // hives
]
const pond: readonly P[] = Array.from({ length: 16 }, (_, k): P => [-7 + Math.cos((k / 8) * PI) * 2.2, 9 + Math.sin((k / 8) * PI) * 2])
const sites: readonly Site[] = [
  { id: 'home:a', sort: 'home', thing: 'house:a', foot: [-7, -6], yaw: PI, at: [-7, -6.5], many: 9 },
  { id: 'home:b', sort: 'home', thing: 'house:b', foot: [2, -7.5], yaw: PI, at: [2, -8], many: 9 },
  { id: 'home:c', sort: 'home', thing: 'house:c', foot: [7.5, -2], yaw: PI / 2, at: [8, -2], many: 9 },
  { id: 'road', sort: 'road', thing: 'path', foot: [0, 12.8], yaw: 0, at: [0, 13.6], many: 9 },
  { id: 'pots', sort: 'pots', thing: 'pot', foot: [-3.5, -6.1], yaw: PI, at: [-3.5, -6.9], many: 1 },
  { id: 'bed', sort: 'bed', thing: 'bed', foot: [-8, 2], yaw: -PI / 2, at: [-8.9, 2], many: 1 },
  { id: 'seat:0', sort: 'seat', thing: 'bench', foot: [-4.4, 4.62], yaw: 0, at: [-4.4, 4.1], many: 1, seat: 0.45 },
  { id: 'seat:1', sort: 'seat', thing: 'bench', foot: [-3.6, 4.62], yaw: 0, at: [-3.6, 4.1], many: 1, seat: 0.45 },
  { id: 'stall', sort: 'stall', thing: 'stall', foot: [5, 6.1], yaw: PI, at: [5, 5], many: 1 },
  { id: 'counter', sort: 'counter', thing: 'stall', foot: [5, 3.9], yaw: 0, at: [5, 5], many: 1 },
  { id: 'pond', sort: 'pond', thing: 'pond', foot: [-4.2, 9], yaw: -PI / 2, at: [-5, 9], many: 1 },
  { id: 'hives', sort: 'hives', thing: 'hives', foot: [-9, -2], yaw: -PI / 2, at: [-10, -2], many: 1 },
  { id: 'square', sort: 'square', thing: 'fountain', foot: [3, 0.5], yaw: 0, at: [3, 0.5], many: 2 },
  { id: 'grass', sort: 'grass', thing: 'ground', foot: [-3, -2.5], yaw: 0, at: [-3, -2.5], many: 1 },
]
const people: readonly Person[] = [
  { id: 'baker', name: 'האופה', life: 'baker', traits: ['warm'], home: 'home:a', likes: ['bread'], friends: { teacher: 0.5 }, walk: 1.05 },
  { id: 'teacher', name: 'המורה', life: 'teacher', traits: ['quiet'], home: 'home:b', likes: ['book'], friends: { baker: 0.5, child: 0.7 }, walk: 1.2 },
  { id: 'knitter', name: 'הסורגת', life: 'knitter', traits: ['quiet'], home: 'home:b', likes: ['yarn'], friends: { beekeeper: 0.4 }, walk: 0.9 },
  { id: 'beekeeper', name: 'הכוורן', life: 'beekeeper', traits: ['quiet'], home: 'home:c', likes: ['honey'], friends: { knitter: 0.4 }, walk: 1.1 },
  { id: 'child', name: 'הילדה', she: true, life: 'child', traits: ['warm'], home: 'home:c', likes: ['ball'], friends: { teacher: 0.7 }, kid: true, walk: 1.25 },
]
export const WORLD: World = { n: 7, mid: [0, 0], r: 14, boxes, pond, sites, people, rows }

// ── the day: who, then their stretches: until when (hours), what, where, and the corners on the way ──

type Leg = { to: number; offer?: string; scene?: string; with?: string; since?: number; site: string; by?: P[]; at?: P; yaw?: number; act?: string; why?: string }
const DAYS: Record<string, readonly Leg[]> = {
  baker: [
    { to: 6.5, offer: 'sleep', site: 'home:a' },
    { to: 7.2, offer: 'eat', site: 'home:a' },
    { to: 7.9, offer: 'water', site: 'pots' },
    { to: 12, offer: 'sell', site: 'stall', by: [[-2.5, -3], [3, -2.4], [6.8, 3.4], [6.6, 6]] },
    { to: 13.2, offer: 'eat', site: 'home:a', by: [[6.6, 6], [6.8, 3.4], [3, -2.4], [-2.5, -3]] },
    { to: 14.6, scene: 'chat', with: 'teacher', since: 13.75, site: 'square', by: [[-2.5, -3.4], [1.6, -2.6]], at: [3, -0.025], yaw: 0, act: 'talk' },
    { to: 17, offer: 'sell', site: 'stall', by: [[4.4, 0.8], [7, 3.6], [6.6, 6]] },
    { to: 18.2, scene: 'share', with: 'child', since: 17.45, site: 'seat:0', by: [[3.4, 6.8], [-4.4, 6.6]], act: 'eat' },
    { to: 24, offer: 'sleep', site: 'home:a', by: [[-5.6, 5], [-5.8, 0]] },
  ],
  teacher: [
    { to: 7, offer: 'sleep', site: 'home:b' },
    { to: 7.8, offer: 'eat', site: 'home:b' },
    { to: 11.8, offer: 'away', site: 'road', by: [[2.4, -3], [2.6, 3]] },
    { to: 13.1, offer: 'eat', site: 'home:b', by: [[2.6, 3], [2.4, -3]] },
    { to: 14.6, scene: 'chat', with: 'baker', since: 13.75, site: 'square', by: [[4.4, -3], [4.6, 0.6]], at: [3, 1.025], yaw: PI, act: 'listen' },
    { to: 16.4, offer: 'read', site: 'seat:1', by: [[1.6, 2.8], [-1.8, 5.2]] },
    { to: 24, offer: 'sleep', site: 'home:b', by: [[-2, 5.4], [-2, 1.6], [-1.8, -2.4]] },
  ],
  knitter: [
    { to: 8.4, offer: 'sleep', site: 'home:b' },
    { to: 10, offer: 'sit', site: 'seat:0', by: [[-2.2, -3], [-2.4, 2.4], [-5.8, 3.4], [-5.6, 5.2]] },
    { to: 11, offer: 'look', site: 'pond', by: [[-4.2, 6]] },
    { to: 24, offer: 'sleep', site: 'home:b', by: [[-2, 6], [-2, -2.4]] },
  ],
  beekeeper: [
    { to: 6, offer: 'sleep', site: 'home:c' },
    { to: 9, offer: 'bees', site: 'hives', by: [[4, -3], [-3, -4.2]] },
    { to: 11.5, offer: 'hoe', site: 'bed', by: [[-7.4, -1]] },
    { to: 13, offer: 'eat', site: 'home:c', by: [[-3, -3.4], [4, -3.6]] },
    { to: 16, offer: 'away', site: 'road', by: [[5.6, 1], [3, 3.6], [1, 8]] },
    { to: 24, offer: 'sleep', site: 'home:c', by: [[2.6, 7.6], [3.2, 3.4], [5.8, 1]] },
  ],
  child: [
    { to: 8, offer: 'sleep', site: 'home:c' },
    { to: 9.4, offer: 'play', site: 'grass', by: [[3, -3]] },
    { to: 10.4, offer: 'look', site: 'counter', by: [[1.4, -2.7], [3, 1.6]] },
    { to: 16.7, offer: 'eat', site: 'home:c', by: [[5.6, 1]] },
    { to: 18, scene: 'share', with: 'baker', since: 17.45, site: 'seat:1', by: [[5, 0.6], [1.6, 2.8], [-1.6, 5.4]], act: 'bite' },
    { to: 24, offer: 'sleep', site: 'home:c', by: [[-1.6, 5.4], [1.6, 2.8], [5, 0.6]] },
  ],
} // prettier-ignore
const the = <T extends { id: string }>(l: readonly T[], id: string): T => l.find((q) => q.id === id)!
function written(who: string): Move[] {
  const out: Move[] = []
  let [from, stood]: [number, P | null] = [0, null]
  for (const l of DAYS[who]) {
    const s = the(sites, l.site)
    const o = l.scene ? the(scenes, l.scene) : the(offers, l.offer!)
    const at = l.at ?? s.foot
    const moved = stood && (stood[0] !== at[0] || stood[1] !== at[1])
    out.push({
      from,
      to: l.to * HOUR,
      ...(moved ? { way: [stood!, ...(l.by ?? []), at], walk: the(people, who).walk } : {}),
      at,
      yaw: l.yaw ?? s.yaw,
      act: l.act ?? (o as Offer).act,
      ...(l.scene ? { scene: l.scene, with: [l.with!], since: l.since! * HOUR } : { offer: l.offer }),
      site: s.id,
      ...(s.seat ? { seat: s.seat } : {}),
      ...(s.sort === 'home' || s.sort === 'road' ? { hides: true as const } : {}),
      sign: o.sign,
      why: o.why,
    })
    ;[from, stood] = [l.to * HOUR, at]
  }
  return out
}
const lists = Object.fromEntries(people.map((p) => [p.id, written(p.id)]))
const notes = Object.entries(lists).flatMap(([who, l]) => l.map((m) => ({ t: m.from, who, did: (m.scene ?? m.offer)!, ...(m.with ? { with: m.with[0] } : {}), why: m.why })))
/** The day as it goes when nobody touches it. */
export const DAY_ONE: State = { until: 24 * HOUR, lists, notes: notes.toSorted((a, b) => a.t - b.t), wish: null, minds: null }

/** The same day, and the player speaks to the beekeeper in the middle of his way home at noon: he stops, turns, answers, goes on. */
export const STOPPED: { state: State; at: number; secs: number; by: P } = (() => {
  const l = lists.beekeeper
  const k = l.findIndex((m) => m.offer === 'eat')
  const at = l[k].from + 5
  const here = whereAt(l, at)
  const by: P = [here[0] + 1, here[1] - 1]
  const stop: Move = {
    from: at,
    to: at + 7,
    at: here,
    yaw: Math.atan2(by[0] - here[0], by[1] - here[1]),
    act: 'talk',
    sign: { picture: 'talk', line: 'הדבורים רגועות היום.' },
    why: '{מדבר|מדברת} איתך',
  }
  const rest: Move = { ...l[k], from: at + 7, way: [here, ...l[k].way!.slice(1)] }
  return { state: { ...DAY_ONE, lists: { ...lists, beekeeper: [...l.slice(0, k), { ...l[k], to: at }, stop, rest, ...l.slice(k + 1)] } }, at, secs: 7, by }
})()

const change = (who: string, k: number, by: Partial<Move>): State => ({ ...DAY_ONE, lists: { ...lists, [who]: lists[who].map((m, i) => (i === k ? { ...m, ...by } : m)) } })
/** Days with one fault each: what it is, whose it is, about when. */
export const BROKEN: readonly { fault: 'hole' | 'wall' | 'through' | 'taken' | 'alone'; who: string; state: State }[] = [
  // (a gap between two moves)
  { fault: 'hole', who: 'knitter', state: change('knitter', 2, { from: 10.2 * HOUR }) },
  // (straight through the fountain)
  { fault: 'wall', who: 'teacher', state: change('teacher', 2, { way: [[2, -7.5], [0, 0], [0, 12.8]] }) }, // prettier-ignore
  // (into the beekeeper, who works his bed)
  { fault: 'through', who: 'knitter', state: change('knitter', 2, { way: [[-4.4, 4.62], [-8.3, 1.65], [-4.2, 9]] }) }, // prettier-ignore
  // (on the seat the knitter has)
  { fault: 'taken', who: 'child', state: change('child', 1, { site: 'seat:0', at: [-4.4, 4.62], way: [[7.5, -2], [3, -3], [-5.8, 0], [-5.6, 5.2], [-4.4, 4.62]] }) }, // prettier-ignore
  // (talking to someone who is not there)
  { fault: 'alone', who: 'baker', state: change('teacher', 4, { scene: undefined, with: undefined, since: undefined, offer: 'look', site: 'counter', at: [5, 3.9], way: [[2, -7.5], [4.4, -3], [5, 3.9]] }) }, // prettier-ignore
]
/** The wish of this place: the baker asks at `at`; when it is given, `share` follows on the bench (as DAY_ONE has it). */
export const WISH = { event: 'no-flour', who: 'baker', at: 15 * HOUR }
