import { measure, RING_AT } from '../../engines/motion/figure'
import { Band, Pressed } from '../../people/engine/girth'
import type { Person } from '../../people/engine/assemble'
import { people, type Actor, type Part, type PeopleScene } from './body'
import type { Claim } from './shape'

// A band is closed round a waist: how deep it goes into it is where what is stretched and what is pressed have the least energy
// together. Nothing says how deep; only how hard the cloth pulls, how soft the flesh is, and what size it is.

/** how hard a cloth pulls back: newtons a metre of it, stretched to twice its length (ours, to tell a cloth that gives from one that
 *  does not; not measured) */
const PULLS = { knit: 400, denim: 30000 }
/** how soft they are round the waist: what flesh pushes back with (twelve thousand newtons on a square metre), by how thick it lies */
const fleshOf = (weight: number) => 12000 / (0.02 + 0.05 * Math.max(0, 0.4 + weight))
const WEIGHT: Record<Part['body'], number> = { child: 0, slim: -0.4, heavy: 0.85 }
const HIGH = 0.04
/** where a waistband lies, between the hip joints (0) and the shoulders (1) */
const WAIST = 0.26
function bandOf(a: Actor, cloth: keyof typeof PULLS) {
  const f = measure(a.who)
  const k = RING_AT.findIndex((h) => h > WAIST)
  const u = (WAIST - RING_AT[k - 1]) / (RING_AT[k] - RING_AT[k - 1])
  const round = [0, 1, 2].map((t) => (f.rings[(k - 1) * 3 + t] * (1 - u) + f.rings[k * 3 + t] * u) * f.tall)
  return new Band({ round: round as [number, number, number], high: HIGH, pulls: PULLS[cloth], flesh: fleshOf(WEIGHT[a.part.body]) })
}
/** on someone drawn: where the band of what they wear is */
function pressed(a: Actor, band: Band): Pressed | null {
  const p = a.who as unknown as Person
  if (!a.mesh || !p.zones) return null
  const P = a.mesh.geometry.attributes.position
  const its = (names: string[]) => {
    const ids = new Set(p.zones.flatMap((z, k) => (names.includes(z.name) ? [k] : [])))
    let [lo, hi] = [9, -9]
    p.zoneAt.forEach((z, v) => {
      if (!ids.has(z)) return
      lo = Math.min(lo, P.getY(v))
      hi = Math.max(hi, P.getY(v))
    })
    return hi > lo ? (lo + hi) / 2 : 0
  }
  const y = its(['belt']) || its(['waistband'])
  return new Pressed(a.mesh, band, y || 0.617 * p.info.tall)
}
const mm = (v: number) => `${(v * 1000).toFixed(1)} מ״מ`
const pc = (v: number) => `${(v * 100).toFixed(1)}%`

type What = { kind: string; says: string; cloth: keyof typeof PULLS; small: number; body: Part['body']; wears: string }
const KINDS: What[] = [
  { kind: 'ג׳ינס', says: 'סוגרים ג׳ינס שקטן עליה בעשירית. הבד כמעט לא נמתח, ולכן הגוף הוא שנותן: החגורה שוקעת, ומה שנלחץ יוצא מעליה ומתחתיה.', cloth: 'denim', small: 0.1, body: 'heavy', wears: 'plain' },
  { kind: 'טריקו', says: 'אותו גוף ואותה מידה, בבד שנמתח. עכשיו הבד נותן, והגוף כמעט לא נלחץ.', cloth: 'knit', small: 0.1, body: 'heavy', wears: 'knit' },
  { kind: 'מידה מדויקת', says: 'אותו ג׳ינס במידה שלה. הוא לא מתוח, ולכן הוא מונח על הגוף ולא לוחץ.', cloth: 'denim', small: 0, body: 'heavy', wears: 'plain' },
  { kind: 'על רזה', says: 'ג׳ינס שקטן בעשירית על גוף רזה: יש מעט רקמה רכה, והיא קשה יותר ללחיצה.', cloth: 'denim', small: 0.1, body: 'slim', wears: 'plain' },
] // prettier-ignore

const girth = (k: number): PeopleScene => {
  const o = KINDS[k]
  return people(
    k ? `girth-${k + 1}` : 'girth',
    'בגד לוחץ על המותן',
    o.says,
    3,
    [{ body: o.body, says: o.wears, how: {} }],
    ([a]) => {
      const band = bandOf(a, o.cloth)
      const skin = pressed(a, band)
      return {
        each: (t, dt) => {
          // (it is closed in a second)
          band.rest = band.way * (1 - o.small * Math.max(0, Math.min(1, t - 0.6)))
          band.step(dt)
          skin?.step()
        },
        drop: () => skin?.drop(),
        claims: () => {
          const d = [...band.deep]
          const mean = (v: number[]) => v.reduce((s, q) => s + q, 0) / v.length
          const [deep, paper] = [mean(d), band.book]
          const into = Math.max(...d)
          // (what went in and what came out, of a slice up and down through her side)
          let [pressedIn, out] = [0, 0]
          for (let y = -0.2; y <= 0.2; y += 0.001) {
            const q = band.moved(Math.PI / 2, y)
            if (q > 0) pressedIn += q
            else out -= q
          }
          if (!o.small) return [{ says: 'הוא לא לוחץ: אין מה שמושך אותו פנימה', ok: into < 0.0005, got: mm(into), needs: [] }]
          const sinks: Claim = {
            says: `הוא שוקע בממוצע ${mm(paper)}, כמו בנוסחה`,
            ok: deep > 0.0002 && Math.abs(deep / paper - 1) < 0.12,
            got: mm(deep),
            needs: ['tight', 'soft'],
          }
          const who: Claim =
            o.cloth === 'knit'
              ? { says: 'הבד נותן והגוף לא', ok: band.stretched > 0.08 && into < 0.006, got: `הבד נמתח ${pc(band.stretched)}, הגוף נלחץ ${mm(into)}`, needs: ['tight'] }
              : { says: 'הגוף נותן והבד לא', ok: band.stretched < 0.05 && into > 0.006, got: `הבד נמתח ${pc(band.stretched)}, הגוף נלחץ ${mm(into)}`, needs: ['tight', 'soft'] }
          return [sinks, who, { says: 'מה שנלחץ פנימה יצא מעל ומתחת', ok: pressedIn > 0 && Math.abs(out / pressedIn - 1) < 0.03, got: pressedIn > 0 ? pc(out / pressedIn) : 'כלום לא נלחץ', needs: ['volume', 'tight', 'soft'] }]
        },
      }
    },
    { of: 'girth', kind: o.kind },
  )
} // prettier-ignore
export const GIRTH = KINDS.map((_, k) => girth(k))
