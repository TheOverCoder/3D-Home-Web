import { oldEnough } from '../../../src/life/tags'
import type { V3 } from './figure'
import { clamp, mix, smooth, TAU } from './math'
import type { Together } from './pair'

// Two bodies that touch, a row each: who does what (two acts of ../packs/together), how they stand to each other, and where
// each hand and head goes to meet the other one's. The acts have the bodies' own part, so either is whole without the other;
// here is only what takes two. Places come from ./pair.ts by the two sizes as they are, never by numbers for one size.

export type Touch = {
  /** what the first does, and the other */
  acts: readonly [string, string]
  /** before each other, or side by side: the other one at the first one's left (or right: the two are mirrored then) */
  as: 'front' | 'side'
  /** on two seats: across a table, or on one bench */
  seat?: true
  /** they walk with it */
  walks?: true
  /** nobody younger (../../../src/life/tags.ts) */
  from?: 18
  /** for two who are a couple: both grown, and dear to each other (../life/touching.ts) */
  couple?: true
  /** heads come together: not with a wide hat on */
  close?: true
  /** metres between their middles; on seats, between their hips */
  gap: (w: Together) => number
  /** the other one stands so far to the first one's right (metres): their feet between each other's feet */
  aside?: number | ((w: Together) => number)
  /** how far the taller one comes down (0 to 1) */
  low?: number
  /** they look at each other: until so far through (none: all the while) */
  looks?: number
  /** they turn round their middle, slowly (radians a second) */
  turns?: number
  /** a thing between them that nobody holds, on the table */
  prop?: string
  /** where hands and heads are at `u` of the round (0 to 1); `on`: how much of it is on yet */
  play: (w: Together, u: number, on: number) => void
}
/** there from b to c: comes from a on, is gone at d */
const during = (u: number, a: number, b: number, c: number, d: number) => smooth(a, b, u) * (1 - smooth(c, d, u))
const both = [0, 1] as const

/** Toe to toe or belly to belly, whichever is farther. */
const near = (w: Together, air: number) => Math.max(w.front(0) + w.front(1) + air, w.aside ? 0 : w.toes(0) + w.toes(1) + 0.055)

export const TOUCHES = {
  // the glasses meet a little under the eyes, their feet still in the fists, and lean to each other
  clink: {
    acts: ['clink', 'clink'],
    as: 'front',
    from: 18,
    low: 0.25,
    gap: (w) => Math.max(near(w, 0.2), w.ahead(0, w.level(0.96), 0.72) + w.ahead(1, w.level(0.96), 0.72) + 0.1),
    play: (w, u, on) => {
      const k = during(u, 0.08, 0.21, 0.26, 0.36) * on
      const y = w.level(0.96)
      // (a small swing to it, a touch, and off)
      const off = 0.052 + 0.06 * (1 - smooth(0.17, 0.22, u)) + 0.05 * smooth(0.235, 0.27, u)
      const m = w.share(y, 0.72)
      w.meet.splice(0, 3, ...w.spot(m, 0, y))
      for (const i of both) w.set(i, 1, { at: w.spot(m + (i ? off : -off), 0, y), w: k, thumb: w.dir(i ? -0.2 : 0.2, 0, 1) })
    },
  },
  // one has the flame and a hand round it, the other comes down to it
  'light-other': {
    acts: ['light-other', 'light-bend'],
    as: 'front',
    from: 18,
    gap: (w) => Math.max(near(w, 0.24), 0.62 * Math.max(w.far[0], w.far[1]) + 0.2),
    looks: 0.2,
    play: (w, u) => {
      const k = during(u, 0.18, 0.34, 0.62, 0.76)
      const end = w.lit(1)
      // (the one who bends comes to where the other's hands are at ease)
      const y = Math.min(w.high[0] * 1.02, w.high[1] + 0.12)
      w.bring(1, w.lipsOf(1), w.spot(w.l - w.front(1) - 0.05, 0, y), k)
      w.meet.splice(0, 3, ...end)
      w.set(0, 1, { at: w.plus(end, -0.012, -0.01, -w.flame(0)), w: k, thumb: w.dir(0.1, 0, 1), sw: 0.3 })
      w.set(0, 0, { at: w.plus(end, 0.03, 0.062, -0.012), w: k, palm: w.dir(-0.35, -1, 0), fi: 0.45, sw: 0.3 })
    },
  },
  // one remote: whoever has it, both hands are on it when it goes over
  'tv-two': {
    acts: ['tv-two', 'tv-grab'],
    as: 'side',
    seat: true,
    gap: (w) => w.wide(0) + w.wide(1) + 0.1,
    looks: 0,
    play: (w, u, on) => {
      const [a, b] = [w.to(0), w.to(1)]
      // twice in a round: the other one's hand goes to it, they pull, and it is theirs
      const pull = Math.max(during(u, 0.3, 0.38, 0.52, 0.62), during(u, 0.82, 0.9, 1.02, 1.1), during(u, -0.18, -0.1, 0.02, 0.1)) * on
      const tug = 0.05 * Math.sin(u * TAU * 11) * pull
      const at = w.between(0.5 + tug / w.l, 0.3, w.lap() + 0.2)
      w.meet.splice(0, 3, ...at)
      w.set(0, a, { at: w.plus(at, 0, 0, 0.022), w: pull, thumb: w.dir(0.9, 0, 0.45), fi: 1 })
      w.set(1, b, { at: w.plus(at, 0, 0, -0.022), w: pull, thumb: w.dir(0.9, 0, 0.45), fi: 1 })
    },
  },
  // the elbows stay where they are on the table, and between them the hands go to and fro until one goes down
  'arm-wrestle': {
    acts: ['arm-wrestle', 'arm-wrestle'],
    as: 'front',
    seat: true,
    // (each with the shoulder behind the own arm)
    aside: 0.18,
    gap: (w) => clamp(0.4 + 0.55 * (w.far[0] + w.far[1]), 0.96, 1.08),
    play: (w, u, on) => {
      const k = during(u, 0.02, 0.1, 0.92, 0.99) * on
      const [fa, fb] = [w.fore(0), w.fore(1)]
      const h = 0.88 * Math.min(fa, fb)
      const wins = w.strong[0] >= w.strong[1] ? 1 : -1
      // (the closer they are, the longer it hangs in the middle)
      const close = 1 - Math.min(1, (2 * Math.abs(w.strong[0] - w.strong[1])) / (w.strong[0] + w.strong[1]))
      const held = during(u, 0.14, 0.22, 0.7, 0.78)
      const lean = held * (0.1 * Math.sin(u * TAU * 5) + 0.22 * close * Math.sin(u * TAU * 2.2 + 1)) + 0.03 * held * Math.sin(u * TAU * 40)
      const down = 1.22 * wins * during(u, 0.72, 0.8, 0.9, 0.96) + lean * (1 - smooth(0.7, 0.78, u))
      const top = w.table + 0.035
      const at = w.spot(w.l / 2, Math.sin(down) * h, top + Math.max(0.05, Math.cos(down) * h))
      w.meet.splice(0, 3, ...at)
      for (const i of both) {
        const back = Math.sqrt(Math.max(0.0025, w.fore(i) ** 2 - h ** 2)) + 0.03
        const elbow = w.spot(w.l / 2 + (i ? back : -back), (i ? 1 : -1) * 0.05, top)
        w.elbows[i].splice(0, 3, ...elbow)
        w.set(i, 1, { at, w: k, palm: w.dir(0, Math.cos(down) * (i ? -1 : 1), -Math.sin(down) * (i ? -1 : 1)), fi: 0.95, sw: -0.05 })
        w.arm(i, 1, elbow, at, k)
      }
    },
  },
  // a head on the other one's shoulder; whose head is higher lays it on the other one's hair
  'shoulder-rest': {
    acts: ['shoulder-rest', 'shoulder-give'],
    as: 'side',
    seat: true,
    from: 18,
    couple: true,
    close: true,
    gap: (w) => w.wide(0) + w.wide(1) + 0.01,
    looks: 0,
    play: (w, _, on) => {
      const [a, b] = [w.to(0), w.to(1)]
      const s = w.side
      const k = Math.min(1, on * 1.2)
      const h = w.size(0)
      const shoulder = w.shoulder(1, b)
      const ear = w.head(0, 0, 0.06, 0)[1]
      const low = shoulder[1] + 0.05 > ear - 0.24
      // (and no head in a head: as much as they are nearer than two heads are thick, it lies farther out)
      const [p, q] = [w.head(0, 0, 0.095, 0.018), w.head(1, 0, 0.095, 0.018)]
      const far = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
      const more = (4 * Math.max(0, 0.115 * (w.size(0) * w.fig(0).head + w.size(1) * w.fig(1).head) - far)) / far
      const to = low ? w.plus(shoulder, -0.03, 0, 0.075) : w.head(1, -s * 0.085 * h, 0.215, 0)
      w.bring(0, low ? [s * 0.078, 0.05, 0.01] : [s * 0.085, 0.03, 0.02], to.map((v, c) => v + (p[c] - q[c]) * more) as V3, k)
      // (and a hand in a hand, on the nearer knee)
      const at = w.between(0.62, 0.3, w.lap() + 0.1)
      w.meet.splice(0, 3, ...at)
      w.set(0, a, { at: w.plus(at, 0, 0, 0.02), w: on, palm: [0, -1, 0], fi: 0.5 })
      w.set(1, b, { at: w.plus(at, 0, 0, -0.012), w: on, palm: [0, 1, 0], fi: 0.6 })
    },
  },
  // near, hands round the waist and round the neck, a slow turn and small steps, a foot between two feet
  'slow-dance': {
    acts: ['slow-dance', 'slow-dance'],
    as: 'front',
    from: 18,
    couple: true,
    close: true,
    aside: 0.1,
    low: 0.35,
    looks: 0.0,
    turns: 0.28,
    gap: (w) => near(w, 0.07),
    play: (w, _, on) => {
      const m = w.high[0] >= w.high[1] ? 0 : 1
      const q = m ? 0 : 1
      for (const s of both) {
        const k = s ? -1 : 1
        w.set(m, s, { at: w.about(m, s, -2.15 * k, 0.3 + 0.06 * s, 0.045), w: on, palm: w.toward(m), fi: 0.2, sw: 0.45 })
        // (over the shoulder, to behind the neck where the arms are long enough)
        const o = w.shoulder(m, s ? 0 : 1)
        const [cx, , cz] = w.head(m, 0, 0, 0)
        const at: V3 = [mix(o[0], cx, 0.35), o[1] + 0.07 * w.fig(m).tall, mix(o[2], cz, 0.35)]
        w.set(q, s, { at: w.plus(at, (q ? -1 : 1) * 0.03, 0, 0), w: on, palm: [0, -1, 0], fi: 0.35, sw: 0.5 })
        if (!s) w.meet.splice(0, 3, ...at)
      }
    },
  },
  // a hand on the back, a few slow pats, and it stays there
  comfort: {
    acts: ['comfort', 'comforted'],
    as: 'front',
    // (a child's arm does not go so far round)
    aside: (w) => 0.3 * clamp(Math.min(...w.far) / 0.55),
    low: 0.4,
    looks: 0,
    gap: (w) => near(w, 0.16),
    play: (w, u, on) => {
      const pat = 0.05 * Math.max(0, Math.sin((u - 0.2) * TAU * 7)) * during(u, 0.2, 0.22, 0.56, 0.6)
      const at = w.about(0, 1, mix(2.2, 3, smooth(0.42, 0.5, w.far[0])), w.up(0, 0.9), 0.045 + pat)
      w.meet.splice(0, 3, ...at)
      w.set(0, 1, { at, w: on, palm: w.toward(0), fi: 0.12, sw: 0.45 })
      // (the other hand on the arm)
      w.set(0, 0, { at: w.about(0, 0, -1.45, w.up(0, 0.8), 0.05), w: on, palm: w.dir(0.2, 1, 0), fi: 0.3, sw: 0.2 })
    },
  },
  // one has a piece in the hand; whoever waits has a head in both of theirs
  chess: {
    acts: ['chess', 'chess-wait'],
    as: 'front',
    seat: true,
    looks: 0,
    prop: 'chessboard',
    gap: () => 1.12,
    play: (w, u) => {
      const k = during(u, 0.4, 0.5, 0.74, 0.86)
      // from its square, up, over the board, a moment in the air, and down
      const go = smooth(0.56, 0.68, u)
      const up = 0.05 * during(u, 0.52, 0.56, 0.67, 0.72)
      const at = w.within(0, 1, w.spot(w.l / 2 + mix(-0.12, 0.06, go), mix(-0.06, 0.03, go), w.table + 0.075 + up + 0.06 * (1 - k)))
      w.meet.splice(0, 3, ...at)
      w.set(0, 1, { at, w: k, thumb: w.dir(0.5, 0.2, 0.6), sw: 0.35 })
      w.after(0, 1, at, during(u, 0.36, 0.48, 0.74, 0.86))
      w.gaze(w.spot(w.l / 2, 0, w.table), 0)
    },
  },
  // three meetings: high, the other hand across, two fists low; then a shake to seal it
  'secret-shake': {
    acts: ['secret-shake', 'secret-shake'],
    as: 'front',
    low: 0.35,
    gap: (w) => Math.max(near(w, 0.16), w.ahead(0, w.level(0.8), 0.8) + w.ahead(1, w.level(0.8), 0.8)),
    play: (w, u, on) => {
      const high = Math.min(w.level(1.1), Math.min(...w.high) + 0.3 * Math.min(...w.far))
      const one = (s: 0 | 1, k: number, y: number, x: number, more: { fi: number; thumb?: V3; flat?: true; off?: number }) => {
        if (k < 0.001) return
        const m = w.share(y, 0.8)
        const off = more.off ?? 0
        for (const i of both) {
          const face = w.dir(i ? -1 : 1, 0, 0.05)
          w.set(i, s, { at: w.spot(m + (i ? off : -off), x, y), w: k * on, ...(more.flat ? { palm: face } : { thumb: more.thumb }), fi: more.fi })
        }
        if (k > 0.5) w.meet.splice(0, 3, ...w.spot(m, x, y))
      }
      const r = Math.max(during(u, 0.06, 0.13, 0.15, 0.21), 0)
      const fist = during(u, 0.35, 0.42, 0.45, 0.5)
      const seal = during(u, 0.52, 0.59, 0.76, 0.84)
      if (r > 0) one(1, r, high, -0.03, { fi: 0.02, flat: true })
      else if (fist > 0) one(1, fist, w.level(0.8), 0, { fi: 1.5, thumb: [0, 1, 0], off: 0.042 })
      else one(1, seal, w.level(0.79) + 0.035 * Math.sin(u * TAU * 16) * during(u, 0.59, 0.62, 0.72, 0.75), 0, { fi: 0.9, thumb: [0, 1, 0] })
      one(0, during(u, 0.2, 0.27, 0.29, 0.35), high, 0.03, { fi: 0.02, flat: true })
    },
  },
  // an arm round the shoulders of whoever sways, and one round the back of whoever holds them: one step for both
  'walk-home': {
    acts: ['walk-home', 'walk-helped'],
    as: 'side',
    walks: true,
    from: 18,
    looks: 0,
    gap: (w) => w.wide(0) + w.wide(1) + 0.03,
    play: (w, _, on) => {
      const top = w.high[0] >= w.high[1] ? 0 : 1
      const low = top ? 0 : 1
      const out = w.beyond(top)
      const o = w.shoulder(low, w.away(low))
      w.set(top, w.to(top), { at: w.plus(o, 0, 0, 0.055), w: on, palm: [0, -1, 0], fi: 0.35, sw: 0.35 })
      w.set(low, w.to(low), { at: w.about(low, w.to(low), out * 2.2, 0.32, 0.05), w: on, palm: w.facing(top), fi: 0.25, sw: 0.4 })
      w.meet.splice(0, 3, ...o)
    },
  },
  // hand in hand, going nowhere much: the hands as `walk` has them
  'hand-walk': {
    acts: ['hand-walk', 'hand-walk'],
    as: 'side',
    walks: true,
    from: 18,
    couple: true,
    looks: 0,
    gap: (w) => w.wide(0) + w.wide(1) + 0.12,
    play: (w, _, on) => w.linked(on),
  },
  // they come close, a hand on the cheek, one short kiss, and the foreheads stay together
  'couple-kiss': {
    acts: ['couple-kiss', 'couple-kiss'],
    as: 'front',
    from: 18,
    couple: true,
    close: true,
    low: 0.55,
    looks: 0.16,
    gap: (w) => near(w, 0.08) + 0.3 * Math.max(0, Math.abs(w.high[0] - w.high[1]) - 0.08),
    play: (w, u) => {
      const kiss = during(u, 0.24, 0.36, 0.46, 0.56)
      const brow = during(u, 0.52, 0.64, 0.88, 0.97)
      const [a, b] = [w.stood(0, w.lipsOf(0)), w.stood(1, w.lipsOf(1))]
      // (the smaller one comes up a little, the other the rest of the way down)
      const y = Math.min(a, b) + clamp(Math.abs(a - b) * 0.3, 0, 0.04) - 0.01
      const mid = w.spot(w.l / 2, 0, y)
      for (const i of both) {
        const back = i ? 1 : -1
        if (kiss >= brow) w.bring(i, w.lipsOf(i), w.plus(mid, back * (0.002 + 0.05 * (1 - smooth(0.3, 0.38, u)) + 0.06 * smooth(0.45, 0.55, u)), 0, 0), Math.max(kiss, during(u, 0.2, 0.34, 0.6, 0.7)))
        else w.bring(i, [0, 0.135, 0.132], w.plus(mid, back * (0.004 + 0.06 * (1 - smooth(0.56, 0.66, u))), 0, 0.075), brow)
      }
      const on = during(u, 0.1, 0.32, 0.86, 0.98)
      // (whoever is much the taller one has their hands higher up the other one's back)
      const over = (i: 0 | 1) => 0.42 + 0.36 * smooth(0.08, 0.25, w.high[i] - w.high[1 - i])
      w.meet.splice(0, 3, ...mid)
      w.set(0, 1, { at: w.head(1, 0.078, 0.035, 0.045), w: during(u, 0.1, 0.28, 0.86, 0.97), palm: w.dir(-0.15, 1, 0), fi: 0.18, sw: 0.25 })
      w.set(0, 0, { at: w.about(0, 0, -2.6, over(0), 0.045), w: on, palm: w.toward(0), fi: 0.2, sw: 0.35 })
      w.set(1, 0, { at: w.about(1, 0, -2.6, over(1), 0.045), w: on, palm: w.toward(1), fi: 0.25, sw: 0.2 })
      w.set(1, 1, { at: w.about(1, 1, 2.6, over(1) + 0.06, 0.045), w: on, palm: w.toward(1), fi: 0.25, sw: 0.2 })
    },
  },
  // long, and swaying: a head beside a head, a foot between two feet
  'couple-hug': {
    acts: ['couple-hug', 'couple-hug'],
    as: 'front',
    from: 18,
    couple: true,
    close: true,
    aside: 0.11,
    low: 0.8,
    looks: 0,
    gap: (w) => near(w, 0.03),
    play: (w, _, on) => {
      w.hugged(on)
      // (whoever comes only up to the other one's chest lays a cheek there)
      const s = w.high[0] < w.high[1] ? 0 : 1
      const less = smooth(0.1, 0.3, w.high[1 - s] - w.high[s]) * on
      w.neck(s, 0.65 * less, 0.1 * less)
    },
  },
} satisfies Record<string, Touch>
export type TouchName = keyof typeof TOUCHES
const ROWS = Object.entries(TOUCHES) as [TouchName, Touch][]
/** May two of these ages do it? Both are old enough, or nobody does; of whom no age is known, nobody is taken for grown. Every
 *  way in asks this (the living world, the page, a picture's job), and ./pair.ts itself does not begin without it. */
export const mayTouch = (what: string, ages: readonly (number | undefined)[] = []): boolean => {
  const from = (TOUCHES as Record<string, Touch>)[what]?.from
  return !from || (ages.length === 2 && ages.every((age) => oldEnough({ age }, { from })))
}
/** brims that would cut the other one's face */
export const WIDE: ReadonlySet<string> = new Set(['felt-hat', 'straw-hat', 'sun-hat', 'boater', 'field-hat', 'bucket-hat', 'cowboy-hat', 'round-hat', 'sea-hat', 'wizard-hat'])
/** Do these hats let their heads come as near as it asks? */
export const hatsLet = (what: string, hats: readonly (string | undefined)[]) => !(TOUCHES as Record<string, Touch>)[what]?.close || !hats.some((id) => id && WIDE.has(id))
/** What a couple does where they stand, with nothing but each other: the page's own row of it. */
export const COUPLES = ROWS.filter(([, t]) => t.couple && !t.seat && !t.walks).map(([what]) => what)
/** What two roles are together, and which of them is the first; null: each does their own. */
export function touchOf(a: string | undefined, b: string | undefined): { what: TouchName; first: 0 | 1 } | null {
  for (const [what, { acts }] of ROWS) {
    if (a === acts[0] && b === acts[1]) return { what, first: 0 }
    if (b === acts[0] && a === acts[1]) return { what, first: 1 }
  }
  return null
}
