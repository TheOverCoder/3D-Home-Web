import { arrives, moveAt } from '../life/read'
import { heard } from '../life/tell'
import { DAY, HOUR, type Box, type Move, type P, type Picture, type Scene, type Sign } from '../life/rows'

// The living world's page, without the drawing: what the clock says, which small picture is over whose head and when, who a
// finger meant, and from which side someone is seen. Tested in life.test.ts.

// ── the clock ──

const NAMES = ['שתים עשרה', 'אחת', 'שתיים', 'שלוש', 'ארבע', 'חמש', 'שש', 'שבע', 'שמונה', 'תשע', 'עשר', 'אחת עשרה']
const PARTS: readonly [number, string][] = [[3, 'בלילה'], [5, 'לפנות בוקר'], [11, 'בבוקר'], [12, 'לפני הצהריים'], [15, 'בצהריים'], [17, 'אחר הצהריים'], [21, 'בערב'], [24, 'בלילה']] // prettier-ignore
/** Which day it is (0 the first), and the hour of it (0 to 24). */
export const dayOf = (t: number) => Math.floor(t / DAY)
export const hourOf = (t: number) => (t - dayOf(t) * DAY) / HOUR
/** "08:20" */
export function digits(t: number): string {
  const m = Math.floor(hourOf(t) * 60 + 1e-6)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
/** As one says it, to the nearest quarter: "שמונה ורבע בבוקר". */
export function words(t: number): string {
  const q = Math.round(hourOf(t) * 4) % 96
  if (!q) return 'חצות'
  const [h, k] = [Math.floor(q / 4), q % 4]
  const part = PARTS.find(([to]) => q / 4 < to)![1]
  const name = NAMES[(k === 3 ? h + 1 : h) % 12]
  return `${k === 3 ? `רבע ל${name}` : `${name}${['', ' ורבע', ' וחצי'][k]}`} ${part}`
}

// ── what is seen over a head ──

/** The picture of a sign that is only a thing in the hand: from afar the thing itself is too small to be known. */
// prettier-ignore
const HANDS: Record<string, Picture> = {
  apple: 'food', ball: 'ball', basket: 'basket', book: 'book', broom: 'broom', brush: 'tools', bucket: 'water', camera: 'look', can: 'water', crate: 'basket', cup: 'food', dough: 'bread',
  flowers: 'flower', guitar: 'music', hammer: 'tools', hoe: 'tools', kite: 'sun', letter: 'letter', paint: 'tools', pencil: 'book', phone: 'talk', plate: 'food', rag: 'broom', rake: 'tools',
  rod: 'water', sack: 'basket', spoon: 'food',
}
export const pictureOf = (s: Sign | null | undefined): Picture | null => s?.picture ?? HANDS[s?.hand ?? ''] ?? null
/** real seconds: how long the picture stays when an act begins */
export const FIRST = 5
/** From when a move is played: when they are there, and in a scene when the last has come. */
export const begins = (m: Move) => Math.max(m.since ?? 0, arrives(m))
/** The sign to show now: as an act begins, and all along for whoever is followed (on the way too: it says where to). Whoever
 *  is not seen has none. */
export function signAt(l: readonly Move[], t: number, pace: number, followed: boolean): Sign | null {
  const m = l[moveAt(l, t)]
  if (!m?.sign) return null
  const from = begins(m)
  if (m.hides && t >= arrives(m)) return null
  if (followed) return m.sign
  return t >= from && t < from + FIRST * pace ? m.sign : null
}
/** a line stays so long, and the next comes after so long (seconds of the world, by the pace) */
const SAID = 4.5
const EVERY = 13
/** What one of a scene says now (each in turn, not all the time); null: nothing. Quicker than ×4 nobody could read it. */
export function sayAt(n: number, who: string, m: Move, scene: Scene | undefined, t: number, pace: number): string | null {
  if (!scene?.lines?.length || pace > 4) return null
  const from = begins(m)
  const into = t - from - 1.5 * pace
  if (into < 0 || t > m.to) return null
  const k = Math.floor(into / (EVERY * pace))
  if (into - k * EVERY * pace > SAID * pace) return null
  const all = [who, ...(m.with ?? [])].sort()
  if (all[k % all.length] !== who) return null
  return heard(n, scene, m, k) ?? null
}

/** Something over a head on the screen: its foot's middle, its size, how much it matters; `on`: it is shown. */
export type Spot = { x: number; y: number; w: number; h: number; rank: number; on: boolean }
/** Who may be shown: what matters more first (0: nothing to show), none over another, and no more than `most`. It changes
 *  the spots themselves (their `rank` is used up): nothing is made. */
/** A face on the screen: its middle and how far it reaches. */
export type Face = { x: number; y: number; r: number }
/** how far a bubble may be lifted off its own head to leave another's face free (pixels) */
const LIFT = 72
/** Puts a bubble higher where it would lie over someone's face; false: there is no room for it. */
export function lift(s: Spot, faces: readonly Face[]): boolean {
  const from = s.y
  for (let n = 0; n < faces.length + 1; n++) {
    let up = 0
    for (const f of faces) if (Math.abs(f.x - s.x) < s.w / 2 + f.r && f.y - f.r < s.y - up && f.y + f.r > s.y - up - s.h) up = Math.max(up, s.y - (f.y - f.r))
    if (up <= 0) return s.y - s.h > 0
    s.y -= up
    if (from - s.y > LIFT) return false
  }
  return false
}
export function sift(l: Spot[], most: number, faces: readonly Face[] = []) {
  for (const s of l) s.on = false
  for (let n = 0, k = 0; k < l.length && n < most; k++) {
    let best = l[0]
    for (const s of l) if (s.rank > best.rank) best = s
    if (best.rank <= 0) return
    best.rank = 0
    let free = !faces.length || lift(best, faces)
    for (const o of l) if (o.on && Math.abs(o.x - best.x) < (o.w + best.w) / 2 && best.y > o.y - o.h && o.y > best.y - best.h) free = false
    best.on = free
    if (free) n++
  }
}
/** Whom a finger meant: the nearest within its reach (pixels); -1: nobody. */
export function touched(l: readonly { x: number; y: number }[], x: number, y: number, reach = 34): number {
  let [k, d] = [-1, reach]
  for (const [i, s] of l.entries()) {
    const far = Math.hypot(s.x - x, s.y - y)
    if (far < d) [k, d] = [i, far]
  }
  return k
}

/** From where a face is seen, a little from the side (of two who face each other: both from the side); of the two such places
 *  the one nearer to where the eye is now. */
export function faces(m: Move, side: number): number {
  const by = m.scene ? Math.PI / 2 : 0.7
  const off = (a: number) => Math.abs(Math.atan2(Math.sin(a - side), Math.cos(a - side)))
  return off(m.yaw + by) < off(m.yaw - by) ? m.yaw + by : m.yaw - by
}
/** From which side (an angle about them) they are seen and from how far, on the ground: the nearest to `side` from which
 *  no house stands between, nor where the eye is; where houses are all round, the longest free way there is. */
export function clearSide(boxes: readonly Box[], at: P, far: number, side: number): [side: number, far: number] {
  const tall = boxes.filter((b) => Math.min(...b.half) > 1.1)
  const free = (a: number) => {
    for (let d = 0.6; d < far + 0.6; d += 0.4) {
      const [x, z] = [at[0] + Math.sin(a) * d, at[1] + Math.cos(a) * d]
      for (const b of tall) {
        const [dx, dz] = [x - b.at[0], z - b.at[1]]
        const [u, v] = [dx * Math.cos(b.yaw) - dz * Math.sin(b.yaw), dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw)]
        if (Math.abs(u) < b.half[0] + 0.3 && Math.abs(v) < b.half[1] + 0.3) return d - 0.6
      }
    }
    return far
  }
  let best: [number, number] = [side, 0]
  for (let k = 0; k <= 12; k++)
    for (const s of k ? [1, -1] : [1]) {
      const a = side + (s * k * Math.PI) / 12
      const f = free(a)
      if (f >= far) return [a, far]
      if (f > best[1]) best = [a, f]
    }
  return best
}

// ── the pictures ──

const [INK, RED, GOLD, SAND, BLUE, LEAF, PINK, WHITE] = ['#22322b', '#d9572f', '#f2b134', '#d9a066', '#5aa9d6', '#5f9e54', '#ee8fa0', '#ffffff']
const path = (d: string, fill = 'none', more = '') => `<path d="${d}" fill="${fill}"${more}/>`
const round = (x: number, y: number, r: number, fill = 'none') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
const HEART = 'M12 20C5 15 3.5 11.5 3.5 8.7A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 8.5 1.5C20.5 11.5 19 15 12 20z'
/** One for each picture there is: 24 by 24, drawn with an ink line; to be read at a finger nail's size. */
export const ICONS: Record<Picture, string> = {
  bread: path('M5 18.5h14V11a3.6 3.6 0 0 0-1-6.5H6A3.6 3.6 0 0 0 5 11z', SAND) + path('M9 8.5v3M12 8.5v3M15 8.5v3'),
  water: path('M12 3c4 5 6 7.7 6 11a6 6 0 0 1-12 0c0-3.3 2-6 6-11z', BLUE) + path('M9.2 14.5a3 3 0 0 0 2.3 2.8', 'none', ` stroke="${WHITE}"`),
  flower: path('M12 13v8M12 18.5c-3 0-4-1.5-4.2-3M12 19.5c2.5 0 3.7-1 4.2-2.7', 'none', ` stroke="${LEAF}"`) + round(12, 5, 2.6, PINK) + round(8.3, 7.7, 2.6, PINK) + round(15.7, 7.7, 2.6, PINK) + round(9.7, 11.5, 2.6, PINK) + round(14.3, 11.5, 2.6, PINK) + round(12, 8.6, 2.2, GOLD),
  book: path('M12 6.5C9.5 4.7 6.5 4.5 3.5 5v13c3-.5 6-.3 8.5 1.5 2.5-1.8 5.5-2 8.5-1.5V5c-3-.5-6-.3-8.5 1.5z', WHITE) + path('M12 6.5v13M6.5 9h2.5M6.5 12.5h2.5M15 9h2.5M15 12.5h2.5'),
  talk: path('M4 5h16v10.5h-8.5L7 19.5v-4H4z', WHITE) + path('M8 10.2h.01M12 10.2h.01M16 10.2h.01', 'none', ' stroke-width="2.6"'),
  heart: path(HEART, RED),
  sleep: path('M19.5 14.5A8 8 0 1 1 10 4.2a6.5 6.5 0 0 0 9.5 10.3z', GOLD) + path('M14.5 4h5l-5 6h5'),
  food: path('M3.5 11h17a8.5 8.5 0 0 1-5 7.7V20h-7v-1.3a8.5 8.5 0 0 1-5-7.7z', RED) + path('M9 7.5c-1.2-1.2 1.2-2 0-3.5M14 7.5c-1.2-1.2 1.2-2 0-3.5'),
  ball: round(12, 12, 8.5, RED) + path('M4 9.5c5 2 11 2 16 0M4 14.5c5-2 11-2 16 0M12 3.5v17', 'none', ` stroke="${WHITE}"`) + round(12, 12, 8.5),
  music: path('M9 17.5V5l10-1.8v12.3') + `<ellipse cx="6.5" cy="17.5" rx="2.8" ry="2.2" fill="${BLUE}"/><ellipse cx="16.5" cy="15.5" rx="2.8" ry="2.2" fill="${BLUE}"/>`,
  broom: path('M18.5 3 11 12.2') + path('M8 10.5l5.5 4.5c-.5 3-2.5 5-5.5 6-2-.5-4.5-2.3-5.5-4.5C5 15.5 6.5 13.5 8 10.5z', GOLD) + path('M7 14.5 5 18M10 16.5 8 20.5'),
  tools: path('M5 20.5 13.5 10', 'none', ` stroke="${SAND}" stroke-width="3.4"`) + path('M9.5 6.5 14 3.2l6.5 5.3-1.8 2.2-2.5-.7-2.2 2.5z', BLUE),
  letter: path('M3.5 6h17v12.5h-17z', WHITE) + path('M3.5 6.5 12 13l8.5-6.5') + round(12, 13.5, 1.8, RED),
  basket: path('M6.5 11a5.5 6.5 0 0 1 11 0') + path('M3.5 11h17l-2 8.5h-13z', SAND) + path('M9 14v3M12 14v3M15 14v3'),
  sun: round(12, 12, 4.5, GOLD) + path('M12 3v1.8M12 19.2V21M3 12h1.8M19.2 12H21M5.6 5.6l1.3 1.3M17.1 17.1l1.3 1.3M18.4 5.6l-1.3 1.3M6.9 17.1l-1.3 1.3'),
  rain: path('M7 14a3.8 3.8 0 0 1 .3-7.5A5 5 0 0 1 17 7.3 3.4 3.4 0 0 1 17 14z', WHITE) + path('M8 17l-1 3M12.5 17l-1 3M17 17l-1 3', 'none', ` stroke="${BLUE}" stroke-width="2.4"`),
  think: path('M7.5 14a4 4 0 0 1-.5-7.9A5.5 5.5 0 0 1 17 6.5a3.8 3.8 0 0 1 0 7.5z', WHITE) + round(8.5, 17.2, 1.5, WHITE) + round(5.5, 20.3, 0.9, WHITE),
  gift: path('M4.5 11h15v9h-15z', WHITE) + path('M3.5 7.5h17V11h-17z', RED) + path('M12 7.5V20M12 7.3C8 7.3 7 3.5 9 3.3c1.8-.2 3 2 3 4zM12 7.3c4 0 5-3.8 3-4-1.8-.2-3 2-3 4z', 'none'),
  bee: `<ellipse cx="9.5" cy="7" rx="2.6" ry="4" fill="${WHITE}" transform="rotate(-25 9.5 7)"/><ellipse cx="14.5" cy="7" rx="2.6" ry="4" fill="${WHITE}" transform="rotate(25 14.5 7)"/><ellipse cx="12" cy="14" rx="7.5" ry="5.3" fill="${GOLD}"/>` + path('M9.5 9.3v9.4M13.5 9v10', 'none', ' stroke-width="2.4"'),
  yarn: round(11, 11.5, 7.5, PINK) + path('M5.5 7c5 0 9.5 4 10.5 10M4 12c4-.5 7.5 2.5 8.5 6.8M9 4.5c5 .5 8.5 4 9.3 8M14 18.5c1.5 2.5 4 2.5 7 1.5'),
  chalk: path('M3.5 4.5h17v12h-17z', LEAF) + path('M7 12.5l2.5-5 2.5 5M7.8 11h3.4M15 8v4.5M13 10.2h4', 'none', ` stroke="${WHITE}" stroke-width="1.6"`) + path('M8 16.5 6.5 21M16 16.5l1.5 4.5'),
  seat: path('M4 5.5h16v4.5H4zM3.5 13h17v2.8h-17z', SAND) + path('M6 10v3M18 10v3M6 15.8V20M18 15.8V20'),
  look: path('M2.5 12C5 7.5 8.3 5.5 12 5.5s7 2 9.5 6.5c-2.5 4.5-5.8 6.5-9.5 6.5S5 16.5 2.5 12z', WHITE) + round(12, 12, 3.4, BLUE) + round(12, 12, 1, INK),
  laugh: round(12, 12, 8.8, GOLD) + path('M7 13h10a5 5 0 0 1-10 0z', WHITE) + path('M7.5 9.5c.5-1.2 2-1.2 2.5 0M14 9.5c.5-1.2 2-1.2 2.5 0'),
  star: path('M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z', GOLD),
  leaf: path('M5 19C3.5 10 9 4 20 4c.5 10-5 16.5-13 14.5z', LEAF) + path('M4 21c3-6 7-9.5 11.5-12M9.5 14.5V11M12.5 12h3.3'),
  cat: path('M4.5 10 5 3.5l4.3 3a9 9 0 0 1 5.4 0l4.3-3 .5 6.5a7.6 7.6 0 1 1-15 0z', SAND) + path('M9 11.8h.01M15 11.8h.01', 'none', ' stroke-width="2.8"') + path('M12 14.8v1M9.5 17c1.3.7 2 .3 2.5-1.2.5 1.5 1.2 1.9 2.5 1.2'),
  bike: round(6, 15.5, 4, WHITE) + round(18, 15.5, 4, WHITE) + path('M6 15.5 9.5 8.5h6L18 15.5M9.5 8.5l2.7 7 3.3-7M6 15.5h6.2M8 6.5h3M15.5 8.5l-.6-2.8h2.8', 'none', ` stroke="${RED}"`),
  window: path('M4.5 3.5h15v17h-15z', BLUE) + path('M12 3.5v17M4.5 12h15') + path('M6.8 9 9.5 6M14.3 9 17 6', 'none', ` stroke="${WHITE}"`),
  ten: round(12, 12, 9, WHITE) + path('M7.8 8v8M6 9.3 7.8 8', 'none', ` stroke="${RED}" stroke-width="2.4"`) + `<ellipse cx="14.7" cy="12" rx="2.7" ry="4" fill="none" stroke="${RED}" stroke-width="2.4"/>`,
  shirt: path('M2.5 3.5c6 2.2 13 2.2 19 0') + path('M8.5 6 4 9l2 4 2-1v8.5h8V12l2 1 2-4-4.5-3c-1.5 2.2-5.5 2.2-7 0z', RED),
  umbrella: path('M3 12.5a9 9 0 0 1 18 0c-2-1.6-4-1.6-6 0-2-1.6-4-1.6-6 0-2-1.6-4-1.6-6 0z', RED) + path('M12 3.5V2M12 12v6.8a2.2 2.2 0 0 0 4.4 0'),
} // prettier-ignore
