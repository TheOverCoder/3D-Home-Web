import type { Object3D, Skeleton, SkinnedMesh } from 'three'
import { KIND } from '../../people/piece'
import { clothHeavy } from '../cloths'
import { dries } from '../water'
import { shareOf, strongOf } from '../../../src/life/load'
import { usual } from '../../engines/base/rows'
import type { Mannequin } from '../../engines/motion/figure'
import motion, { type Mover } from '../../engines/motion/engine'
import { paceUnder } from '../../engines/motion/load'
import type { Sway } from '../../people/engine/sway'
import type { Person } from '../../people/engine/assemble'
import { forHand, Holding } from '../../people/engine/hold'
import { build } from '../../engines/base/thing'
import type { Struck } from '../../engines/motion/struck'
import type { World } from '../world'
import { toolOf } from '../../engines/tools/engine'
import { BODIES, CUT, doll } from '../doll'
import { deepIn, deepInHands, handFloats, handsOff, LEGS } from '../measure'
import { cm, mps, type Claim, type Run, type Scene } from './shape'

// The scenes of people: the real movement, the real cloth and hair. Measured on a doll (bones and the round of a body); the
// page gives the same scene made people instead, and they do the same.

/** Someone it happens to: a doll, or a person of the page. */
export type Body = { who: Mannequin; root: Object3D; skeleton: Skeleton; sway: Sway; /** as they are drawn */ mesh?: SkinnedMesh }
export type Part = {
  body: keyof typeof BODIES
  cut?: keyof typeof CUT
  hair?: number
  /** what the page dresses them as: `skirt`, or plain clothes; long hair */
  says: string
  how: { rest?: string; act?: string; speed?: number }
  /** kilos they carry */
  kg?: number
}
export type Actor = Body & { mover: Mover; part: Part; /** what they carry */ carries: Holding | null; /** metres of a middle body to the world's */ size: number }
export type People = Run & { actors: Actor[]; drop?: () => void; world?: World; looks?: Record<string, string> }
export type PeopleScene = Omit<Scene<People>, 'make'> & {
  cast: readonly Part[]
  make: (bodies?: readonly Body[]) => People
  /** the same on another build */
  on: (body: Part['body']) => PeopleScene
}

const dolled = (p: Part): Body => {
  const { m, skeleton, sway } = doll(p.body, p.cut ? CUT[p.cut] : null, p.hair, p.says.slice(5))
  return { who: m, root: m.root, skeleton, sway }
}
/** `meets`: things that fall and roll round the first of them, who is one of them (../../engines/motion/struck.ts) */
type Play = {
  /** what was changed in whoever is drawn, put back */ drop?: () => void
  each?: (t: number, dt: number) => void
  after?: (t: number) => void
  claims: () => Claim[]
  meets?: { struck: Pick<Struck, 'world' | 'step'>; looks: Record<string, string> }
}
type Of = { of: string; kind: string }
export function people(id: string, name: string, says: string, secs: number, cast: readonly Part[], play: (a: Actor[]) => Play, of?: Of): PeopleScene {
  return {
    id,
    ...of,
    name,
    says,
    secs,
    cast,
    on: (body) => people(id, name, says, secs, cast.map((p) => ({ ...p, body })), play, of), // prettier-ignore
    make: (bodies) => {
      const actors = cast.map((part, k): Actor => {
        const b = bodies?.[k] ?? dolled(part)
        const { age } = BODIES[part.body]
        // (what a thing asks of them: its kilos of the most they lift)
        const heft = part.kg ? shareOf(part.kg, strongOf({ kg: 58, age, she: true })) : 0
        const mover = motion.make({ ...usual(motion.rows), age, act: 'none', rest: 'stand', ...part.how, speed: (part.how.speed ?? 0) * (heft ? paceUnder(heft) : 1) }, 3)
        mover.meet(b.who)
        mover.heft = heft
        mover.ground = 'stays'
        b.sway.reset()
        b.root.position.x = 0
        const held = part.kg ? forHand(toolOf('sack', 3), b.who.info.tall) : null
        if (held) mover.has(held, 'sack')
        // (on their feet from the first: who is measured before the first step stands already)
        mover.step(b.who, 0, 0)
        b.root.updateMatrixWorld(true)
        return { ...b, mover, part, carries: held && new Holding(b.who as unknown as Person, held, build(held)), size: b.who.info.tall }
      })
      const { each, after, claims, meets, drop } = play(actors)
      let t = 0
      return {
        actors,
        claims,
        ...(drop && { drop }),
        ...(meets && { world: meets.struck.world, looks: meets.looks }),
        step: (dt) => {
          t += dt
          each?.(t, dt)
          for (const a of actors) {
            const x = a.root.position.x
            a.mover.step(a.who, t, dt)
            if (a.mover.ground === 'stays') a.root.position.x = x
            a.root.updateMatrixWorld(true)
            if (a === actors[0]) meets?.struck.step(dt)
            a.sway.on = a.mover.posture === 'chair' ? 'chair' : null
            a.sway.step(a.skeleton, dt)
            a.carries?.step(dt)
          }
          after?.(t)
        },
      }
    },
  }
}
export const ease = (k: number) => {
  const u = Math.min(1, Math.max(0, k))
  return u * u * (3 - 2 * u)
}
const mm = (v: number) => `${v.toFixed(0)} מ״מ`

/** how far a hand that lies may be from the cloth, somewhere on it */
const LIES = 15
const skirts = (cut: 'short' | 'knee' | 'long', kind: string, k: number) =>
  people(
    k ? `skirt-${k}` : 'skirt',
    'חצאית בישיבה',
    'היא מתיישבת, ואז זזה הצידה ונעצרת. הבד נח על הרגליים, נשאר באורך שלו וממשיך קצת אחריה.',
    4.6,
    [{ body: 'slim', cut, says: `skirt-${cut}`, how: {} }],
    ([a]) => {
      let [deep, long, on, hands, off, floats] = [0, 0, 0, -99, 0, 0]
      let was: number[] = []
      return {
        each: (t) => {
          if (t > 0.5) a.mover.rest('chair')
          a.root.position.x = 0.25 * ease((t - 3) / 0.25)
        },
        after: (t) => {
          const c = a.sway.cage!
          const { x, cols, rows } = c
          // (its lower part, from her own middle; some of it is sat on)
          const hem = Array.from({ length: cols * 3 }, (_, k) => x[(cols * (rows - 2) + k) * 3] * a.size - a.root.position.x)
          const q = c.look()
          if (t > 2.5 && t < 3) {
            long = Math.max(long, q.long)
            deep = Math.max(deep, q.deep * 1000)
          }
          if ((t > 2 && t < 2.1) || t > 4.5) {
            // (each hand by itself: three solids)
            const both = c.pressing(a.skeleton)
            const each = [0, 1].map((s) => deepInHands(c, both.subarray((s * both.length) / 2, ((s + 1) * both.length) / 2)))
            hands = Math.max(hands, ...each)
            off = Math.max(off, ...each.map((d) => -d))
            floats = Math.max(floats, ...[0, 1].map((s) => handFloats(c, both.subarray((s * both.length) / 2, ((s + 1) * both.length) / 2))))
          }
          if (t < 3) was = hem
          if (t > 3.2 && t < 3.5) on = Math.max(on, hem.map((v, k) => v - was[k]).sort((p, q) => p - q)[Math.floor(hem.length * 0.75)])
        },
        claims: () => [
          { says: 'הבד נח על הרגליים ולא נכנס אליהן', ok: deep < 12, got: mm(deep), needs: ['contact'] },
          // (a short one ends before her hands, and her legs hold all of it)
          cut === 'short'
            ? { says: 'הידיים על הרגליים, ולא בתוך הבד', ok: hands < 10, got: mm(Math.max(0, hands)), needs: [] }
            : { says: 'שתי הידיים מונחות על הבד ולא בתוכו', ok: hands < 10 && off < 15, got: off < 15 ? mm(Math.max(0, hands)) : `הבד נפל מהן ${mm(off)}`, needs: ['contact'] },
          ...(cut === 'short' ? [] : [{ says: 'כף היד והאצבעות שוכבות עליו ולא מרחפות', ok: floats < LIES, got: `מרווח ${mm(floats)}`, needs: ['rest'] } satisfies Claim]),
          { says: 'הבד לא נמתח כמו גומי', ok: long < 1.35, got: `פי ${long.toFixed(2)}`, needs: ['length'] },
          // (what is sat on stays; the rest of it goes on)
          ...(cut === 'short' ? [] : [{ says: 'כשהיא נעצרת הבד ממשיך עוד קצת', ok: on > 0.015, got: cm(on), needs: ['inertia'] } satisfies Claim]),
        ],
      }
    },
    { of: 'skirt', kind },
  )
export const SKIRTS = [skirts('knee', 'עד הברך', 0), skirts('short', 'קצרה', 2), skirts('long', 'ארוכה', 3)]

/** The same skirt of two cloths in one wind: what each weighs is all that differs. */
export const BREEZE = (
  [
    ['רוח קלה', 2, 0],
    ['רוח חזקה', 5, 2],
  ] as const
).map(([kind, wind, k]) =>
  people(
    k ? `breeze-${k}` : 'breeze',
    'חצאית ברוח',
    `שתי חצאיות באותה גזרה, ורוח של ${wind} מטר בשנייה מהצד. השמאלית מסאטן, הימנית מג׳ינס: הסאטן קל פי ארבעה, והרוח לוקחת אותו יותר.`,
    4,
    (['satin', 'denim'] as const).map((cloth) => ({ body: 'slim', cut: 'knee', says: `skirt-knee ${cloth}`, how: {} })),
    (all) => {
      const hem = (a: Actor) => {
        const { x, cols, rows } = a.sway.cage!
        let m = 0
        for (let c = 0; c < cols; c++) m += (x[(cols * rows + c) * 3] * a.size - a.root.position.x) / cols
        return m
      }
      const [was, went] = [[0, 0], [0, 0]] // prettier-ignore
      let deep = 0
      return {
        each: (t) => {
          for (const [k, a] of all.entries()) {
            a.sway.cage!.heavy = clothHeavy(KIND[k ? 'denim' : 'satin'])
            a.sway.wind.set(t > 1.2 ? wind : 0, 0, 0)
          }
        },
        after: (t) => {
          for (const [k, a] of all.entries()) {
            if (t < 1.2) was[k] = hem(a)
            else if (t > 2.5) went[k] = hem(a) - was[k]
            deep = Math.max(deep, a.sway.cage!.look().deep * 1000)
          }
        },
        claims: () => [
          { says: 'הרוח לוקחת את שתיהן הצידה', ok: Math.min(...went) > 0.01, got: went.map(cm).join(', '), needs: ['wind', 'air'] },
          { says: 'את הקלה היא לוקחת יותר', ok: went[0] > 1.2 * went[1] && went[1] > 0, got: `פי ${(went[0] / Math.max(1e-3, went[1])).toFixed(1)}`, needs: ['wind', 'air'] },
          { says: 'היא נלחצת לרגליים ולא נכנסת אליהן', ok: deep < 12 && went[0] > 0.01, got: mm(deep), needs: ['contact', 'wind', 'air'] },
        ],
      }
    },
    { of: 'breeze', kind },
  ),
)

const pats = (secs: number, kind: string, k: number) =>
  people(
    k ? `hand-${k}` : 'hand',
    'יד על חצאית',
    `היד יורדת ${secs < 0.1 ? 'בטפיחה חזקה' : 'מהר'} על הרגל, מחליקה עליה ועולה. היד נעצרת על הרגל, והבד נלחץ ביניהן.`,
    4.4,
    [{ body: 'slim', cut: 'knee', says: 'skirt-knee', how: { rest: 'chair' } }],
    ([a]) => {
      let [into, leg, hand, floats] = [0, 0, 9e3, 0]
      return {
        each: (t) => {
          // (it is sent a finger over the bone: well into the leg, and into whatever lies on it)
          const S = a.sway.cage?.solids
          if (t < 1 || !S) return
          const o = 2 * 9
          const high = 0.03 + 0.26 * (1 - ease((t - 1.4) / secs) + ease((t - 3.5) / 0.6))
          const way = 0.6 - 0.2 * ease((t - 1.9) / 1.2)
          const [x, y, z] = [0, 1, 2].map((q) => (S[o + q] + S[o + 3 + q] * way + (q === 1 ? high : 0)) * a.size)
          a.mover.meets[1] = { at: [x, y, z], w: Math.min(1, (t - 1) / 0.3), palm: [0, -1, 0], fi: 0.12, tip: 0.5 }
        },
        after: (t) => {
          if (t < 1.8 || t > 3.4) return
          const c = a.sway.cage!
          const hands = c.pressing(a.skeleton)
          into = Math.max(into, deepInHands(c, hands))
          leg = Math.max(leg, deepIn(c, c.solids, LEGS))
          hand = Math.min(hand, handsOff(c, hands))
          if (t > 2 && t < 3.2) floats = Math.max(floats, handFloats(c, hands.subarray(hands.length / 2)))
        },
        claims: () => [
          { says: 'היד נעצרת על הרגל ולא נכנסת אליה', ok: hand > 0, got: hand > 0 ? `רווח ${mm(hand)}` : `נכנסה ${mm(-hand)}`, needs: ['first'] },
          { says: 'כף היד והאצבעות שוכבות על הבד ולא מרחפות', ok: floats < LIES, got: `מרווח ${mm(floats)}`, needs: ['rest'] },
          { says: 'הבד נשאר ביניהן, ולא נכנס לאף אחת מהן', ok: into < 10 && leg < 12, got: `ביד ${mm(into)}, ברגל ${mm(leg)}`, needs: ['contact', 'surface'] },
        ],
      }
    },
    { of: 'hand', kind },
  )
export const HANDS = [pats(0.25, 'הנחה', 0), pats(0.07, 'טפיחה', 2)]

const hairs = (hair: number, style: string, kind: string, k: number) => people(k ? `hair-${k}` : 'hair', 'שיער', 'היא זזה הצידה ונעצרת, ואחר כך באה רוח מהצד. כל השיער זז: השורש מעט, הקצה הרבה.', 6, [{ body: 'slim', hair, says: style, how: {} }], ([a]) => {
  let [blown, apart, far, deep] = [0, 0, 0, 0]
  let sank: number[] = []
  let sways: number[][] = []
  let back: number[] = []
  let on: number[] = []
  return {
    each: (t) => {
      a.root.position.x = 0.4 * ease((t - 0.5) / 0.3)
      a.sway.wind.set(t > 3.6 ? 3 : 0, 0, 0)
    },
    after: (t) => {
      const q = a.sway.hair
      const x = q.tips.map((v) => v.x)
      if (t < 0.3) sank = q.tips.map((v, k) => Math.max(sank[k] ?? 0, v.length()))
      if (t > 0.8 && t < 1.3) on = x.map((v, k) => Math.max(on[k] ?? 0, v))
      if (t > 2.9 && t < 3.6) {
        back = q.tips.map((v, k) => Math.max(back[k] ?? 0, v.length()))
        sways = x.map((v, k) => [Math.min(sways[k]?.[0] ?? 9, v), Math.max(sways[k]?.[1] ?? -9, v)])
      }
      if (t > 4.6) {
        blown = Math.max(blown, x.reduce((s, v) => s + v, 0) / x.length)
        apart = Math.max(apart, Math.max(...x) - Math.min(...x))
      }
      far = Math.max(far, q.long)
      deep = Math.max(deep, q.deep * 1000)
    },
    claims: () => {
      const mid = (l: number[]) => [...l].sort((p, q) => p - q)[l.length >> 1]
      const go = on.filter((v) => v > hair / 20).length
      const quiet = Math.max(...sways.map(([p, q]) => q - p))
      return [
        { says: 'כשהראש נעצר השיער ממשיך (חוץ ממה שהכתף מחזיקה)', ok: go >= on.length / 2, got: `${go} שערות מתוך ${on.length}`, needs: ['inertia'] },
        { says: 'הוא נרגע ותלוי למטה (שערה שעברה את הכתף נשארת עליה)', ok: mid(back) < hair / 2 && quiet < 0.03, got: `${cm(mid(back))} מהמקום שלו, עוד זז ${cm(quiet)}`, needs: ['gravity'] },
        { says: 'הרוח לוקחת אותו הצידה ומפזרת אותו', ok: blown > 0.03 && apart > 0.04, got: `${cm(blown)}, פיזור ${cm(apart)}`, needs: ['wind', 'air'] },
        ...(hair < 0.2 ? [{ says: 'לפני שהיא זזה הוא עומד כמו שגדל: הקשיחות מחזיקה אותו', ok: mid(sank) < 0.01, got: cm(mid(sank)), needs: ['stiff'] as const }] : []),
        { says: 'הוא לא נכנס לראש ולכתפיים', ok: deep < 10, got: mm(deep), needs: ['contact'] },
        { says: 'אף שערה לא נמתחת', ok: far < 1.03, got: `פי ${far.toFixed(2)}`, needs: ['length'] },
      ]
    },
  }
}, { of: 'hair', kind }) // prettier-ignore
/** Curls in the rain, and then they dry: two hours in three seconds. */
const soaks = people('hair-4', 'שיער', 'מים נכנסים לתלתלים: הם כבדים ורכים יותר, נפתחים ויורדים. כשהם מתייבשים הם חוזרים להיות מה שהיו.', 6.5, [{ body: 'slim', hair: 0.3, says: 'hair-long-curls', how: {} }], ([a]) => {
  let [wet, dry, all] = [0, 0, 0]
  const low = () => a.sway.hair.tips.reduce((n, v) => n - v.y, 0) / a.sway.hair.tips.length
  return {
    each: (t, dt) => {
      const { hairs } = a.sway
      if (!hairs) return
      if (t < 0.8 || t > 2.6) hairs.wet = dries(hairs.wet, (dt * 7200) / 3, 7200)
      else hairs.wet = Math.min(1, hairs.wet + dt * 3)
    },
    after: (t) => {
      if (t < 0.8) all = low()
      if (t > 0.8 && t < 2.6) wet = Math.max(wet, low() - all)
      dry = low() - all
    },
    claims: () => [
      { says: 'רטובים, התלתלים נפתחים ויורדים', ok: wet > 0.03, got: cm(wet), needs: ['wet', 'gravity'] },
      { says: 'וכשהם יבשים הם שוב תלתלים', ok: wet > 0.03 && Math.abs(dry) < wet / 2, got: `${cm(dry)} מהמקום שלהם`, needs: ['wet'] },
    ],
  }
}, { of: 'hair', kind: 'רטוב' }) // prettier-ignore
export const HAIRS = [hairs(0.3, 'hair-long', 'ארוך', 0), hairs(0.16, 'hair-bob', 'קארה', 2), hairs(0.3, 'hair-long-curls', 'תלתלים', 3), soaks]

/** How often a left foot comes forward, and how far apart the feet get. */
function steps(a: Actor) {
  let [n, was, far, from, to] = [0, 0, 0, 0, 0]
  return {
    see: (t: number) => {
      const z = (b: 'ankleL' | 'ankleR') => (a.who.bones[b] as unknown as Object3D).matrixWorld.elements[14]
      const q = z('ankleL') - z('ankleR')
      if (t < 1) return
      if (was < 0 && q >= 0) {
        if (!n) from = t
        n++
        to = t
      }
      was = q
      far = Math.max(far, Math.abs(q))
    },
    /** steps a second */
    beat: () => (n > 1 ? (2 * (n - 1)) / (to - from) : 0),
    far: () => far,
  }
}

const walks = (speed: number, kind: string, k: number) =>
  people(
    k ? `walk-${k}` : 'walk',
    'ילד לצד מבוגרת',
    'שניהם באותה מהירות. לילד רגליים קצרות, ולכן הוא עושה יותר צעדים.',
    6,
    [
      { body: 'child', says: 'plain', how: { speed } },
      { body: 'slim', says: 'plain', how: { speed } },
    ],
    (all) => {
      const [kid, big] = all.map(steps)
      return {
        after: (t) => [kid, big].forEach((s) => s.see(t)),
        claims: () => [
          {
            says: 'הילד עושה יותר צעדים',
            ok: kid.beat() > 1.15 * big.beat() && big.beat() > 0,
            got: `${kid.beat().toFixed(1)} מול ${big.beat().toFixed(1)} צעדים בשנייה`,
            needs: ['pace'],
          },
        ],
      }
    },
    { of: 'walk', kind },
  )
export const WALKS = [walks(1.1, 'הליכה', 0), walks(0.6, 'לאט', 2), walks(1.9, 'מהר', 3)]

const loads = (kg: number, kind: string, k: number) =>
  people(
    k ? `load-${k}` : 'load',
    'סוחבת שק',
    `אותה אישה, פעם בלי כלום ופעם עם שק של ${kg} קילו. הידיים מתחתיו, והוא נתלה ביניהן ומתנדנד.`,
    6,
    [
      { body: 'slim', says: 'plain', how: { speed: 1.1 } },
      { body: 'slim', says: 'plain', how: { speed: 1.1, act: 'carry-sack' }, kg },
    ],
    (all) => {
      const [free, bears] = all.map(steps)
      let [deep, hangs, swings, into, room, long] = [0, 0, 0, 0, 1, 1]
      const tops: number[] = []
      return {
        after: (t) => {
          for (const s of [free, bears]) s.see(t)
          const h = all[1].carries!
          if (t < 2) return
          // (the picture's own corners are asked, and that is many: now and then)
          if (Math.round(t * 60) % 20 === 0) deep = Math.max(deep, h.full!.look(h.group.matrixWorld).deep * 1000)

          const k = h.full!.kept(h.group.matrixWorld)
          if (Math.abs(k.room - 1) > Math.abs(room - 1)) room = k.room
          long = Math.max(long, k.long)
          if (Math.round(t * 60) % 20 === 0) into = Math.max(into, h.full!.into(h.group.matrixWorld) * 1000)
          const q = h.full!.moved()
          hangs = Math.max(hangs, q.hangs)
          tops.push(q.top.y)
          swings = Math.max(...tops) - Math.min(...tops)
        },
        claims: () => {
          const go = all.map((a) => a.mover.speed)
          return [
            { says: 'עם השק היא הולכת לאט יותר', ok: go[1] < (kg > 20 ? 0.85 : 0.96) * go[0], got: `${mps(go[1])} במקום ${mps(go[0])}`, needs: ['effort'] },
            { says: 'הידיים מתחת לשק ולא בתוכו', ok: deep < 12, got: mm(deep), needs: ['contact'] },
            { says: 'האמצע נתלה בין הידיים', ok: hangs > 0.01, got: cm(hangs), needs: ['gravity', 'soft'] },
            { says: 'הוא רך ונשאר מלא', ok: Math.abs(room - 1) < 0.06, got: `${Math.round(room * 100)}% מהנפח`, needs: ['volume'] },
            { says: 'הבד שלו לא נמתח', ok: long < 1.12, got: `פי ${long.toFixed(2)}`, needs: ['length'] },
            { says: 'הוא נשען על הגוף ולא נכנס אליו', ok: into < 15, got: mm(into), needs: ['contact'] },
            { says: 'והמילוי עולה ויורד בכל צעד', ok: swings > 0.004, got: cm(swings), needs: ['inertia', 'soft'] },
            { says: 'והצעד שלה מתקצר', ok: bears.far() < (kg > 20 ? 0.8 : 0.96) * free.far(), got: `${cm(bears.far())} במקום ${cm(free.far())}`, needs: ['effort'] },
          ]
        },
      }
    },
    { of: 'load', kind },
  )
export const LOADS = [loads(25, '25 קילו', 0), loads(12, '12 קילו', 2)]
