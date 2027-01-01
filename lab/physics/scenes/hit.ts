import { Vector3 } from 'three'
import { LIMBS, Struck } from '../../engines/motion/struck'
import { people, type Actor, type PeopleScene } from './body'
import { JUG } from './bench'
import { cm, type Claim } from './shape'
import { outOf, World, type Body as WorldBody, type Thing } from '../world'

// Something falls on someone: the thing is one of the world's things, and so is the body it falls on. It stops on the body
// itself, the body gives by how hard it was hit, a tenth of a second later comes the startle, and the thing goes on down.

const KG = 58
type Most = ReturnType<Struck['recoil']['look']>
type Seen = {
  it: WorldBody
  world: World
  gap: number
  on: boolean
  most: Most
  /** how many steps it took to stay up, and how far those went (metres) */ steps: number
  went: number
  /** how high it came back up after it hit */ up: number
}
type What = {
  kind: string
  says: string
  thing: Omit<Thing, 'id' | 'at'>
  look: string
  /** where it falls, and from how high over it: on the head, or on the left shoulder, close beside the head */
  on: 'head' | 'shoulder'
  high: number
  claims: (q: Seen) => Claim[]
}
const mm = (m: number) => `${(m * 1000).toFixed(0)} מ״מ`
const deg = (v: number) => `${((v * 180) / Math.PI).toFixed(1)} מעלות`
/** `gives`: how far what is soft sinks in before it is stopped */
const stops = ({ gap, on }: Seen, where: string, gives = 0.012): Claim => ({
  says: `הוא נעצר על ${where}, לא באוויר ולא בפנים`,
  ok: on && gap < 0.012 && gap > -gives,
  got: on ? (gap < 0 ? `נכנס ${mm(-gap)}` : `רווח ${mm(gap)}`) : 'לא נגע בה',
  needs: ['gravity', 'contact'],
})
const startles = ({ most }: Seen): Claim => ({
  says: 'עשירית שנייה אחרי זה היא נרתעת',
  ok: most.fright > 0.25,
  got: most.fright > 0.01 ? `${Math.round(most.fright * 100)}% מהבהלה הכי גדולה` : 'לא הגיבה',
  needs: ['recoil', 'contact', 'gravity'],
})

const KINDS: What[] = [
  {
    kind: 'כד על הכתף',
    says: 'כד חרס נופל עליה מחצי מטר: הכתף יורדת, ואחרי עשירית שנייה היא נרתעת. הכד ממשיך לרצפה ונשבר.',
    thing: { ...JUG, kg: 0.7, size: [0.065, 0.085] },
    look: 'jug',
    on: 'shoulder',
    high: 0.5,
    claims: (q) => [
      stops(q, 'הכתף'),
      { says: 'הכתף יורדת מהמכה', ok: q.most.shoulder > 0.01, got: cm(q.most.shoulder), needs: ['recoil', 'contact', 'gravity'] },
      startles(q),
      { says: 'הכד ממשיך לרצפה, ושם הוא נשבר', ok: q.on && q.it.broken && q.it.at.y < 0.3, got: q.it.broken ? (q.it.at.y < 0.3 ? 'נשבר ברצפה' : 'נשבר על הגוף') : 'שלם', needs: ['gravity', 'blow', 'strength', 'contact'] }, // prettier-ignore
    ],
  },
  {
    kind: 'כדור על הראש',
    says: 'כדור גומי נופל עליה ממטר. הוא קופץ מהראש, והראש זז ממנו.',
    thing: { is: 'rubber', kg: 0.42, form: 'ball', size: [0.11], touch: 12, hollow: true },
    look: 'ball',
    on: 'head',
    high: 1,
    claims: (q) => [stops(q, 'הראש'), { says: 'הכדור קופץ ממנו חזרה למעלה', ok: q.up > 0.1, got: cm(q.up), needs: ['bounce', 'contact', 'gravity'] }, startles(q)],
  },
  {
    kind: 'שק על הכתף',
    says: 'שק של 15 קילו יורד עליה מעשרים סנטימטרים. הברכיים מתקפלות מעט, הגוף נוטה, והשק מחליק לרצפה.',
    thing: { is: 'cotton', kg: 15, size: [0.11, 0.13, 0.09], touch: 400 },
    look: 'sack',
    on: 'shoulder',
    high: 0.2,
    claims: (q) => [
      stops(q, 'הכתף', 0.02),
      { says: 'הברכיים מתקפלות תחתיו', ok: q.most.knees > 0.01, got: `היא יורדת ${cm(q.most.knees)}`, needs: ['recoil', 'contact', 'gravity'] },
      { says: 'והגוף נוטה לצד שלו', ok: q.most.trunk > 0.015, got: deg(q.most.trunk), needs: ['recoil', 'contact', 'gravity'] },
      startles(q),
      { says: 'היא נשארת על הרגליים במקום', ok: q.steps === 0, got: q.steps ? `${q.steps} צעדים` : 'בלי צעד', needs: [] },
    ],
  },
  {
    kind: 'שק כבד על הכתף',
    says: 'אותו שק, 40 קילו. המשקל יוצא מעל הרגליים שלה, והיא עושה צעד לצד כדי לא ליפול.',
    thing: { is: 'cotton', kg: 40, size: [0.15, 0.18, 0.12], touch: 1000 },
    look: 'sack',
    on: 'shoulder',
    high: 0.2,
    claims: (q) => [
      stops(q, 'הכתף', 0.03),
      { says: 'הברכיים מתקפלות יותר מאשר מ־15 קילו', ok: q.most.knees > 0.025, got: `היא יורדת ${cm(q.most.knees)}`, needs: ['recoil', 'contact', 'gravity'] },
      { says: 'היא עושה צעד לצד של המשקל', ok: q.steps > 0 && q.went > 0.08, got: q.steps ? `${q.steps === 1 ? 'צעד אחד' : `${q.steps} צעדים`}, ${cm(q.went)}` : 'בלי צעד', needs: ['balance', 'contact', 'gravity'] }, // prettier-ignore
      startles(q),
    ],
  },
  {
    kind: 'כרית על הראש',
    says: 'כרית של חצי קילו נופלת עליה מחצי מטר. המכה קטנה: היא כמעט לא זזה, והכרית מחליקה ממנה.',
    thing: { is: 'cushion', kg: 0.5, size: [0.19, 0.06, 0.19], touch: 300, turn: [0.15, 0.4, 0.2] },
    look: 'cushion',
    on: 'head',
    high: 0.5,
    claims: (q) => [
      stops(q, 'הראש'),
      { says: 'הברכיים כמעט לא מתכופפות', ok: q.on && q.most.knees < 0.006, got: cm(q.most.knees), needs: ['contact', 'gravity'] },
      { says: 'והכרית מחליקה לרצפה', ok: q.on && q.it.at.y < 0.3, got: `בגובה ${cm(q.it.at.y)}`, needs: ['contact', 'gravity'] },
    ],
  },
]
/** How far the thing is from the skin and the clothes (metres; less than nothing: in them): of a made person each corner that is
 *  drawn is asked, of a doll its limbs. */
function gapOf(a: Actor, world: World, it: WorldBody): number {
  let least = 9
  const back = it.q.clone().invert()
  const see = (p: Vector3, round = 0) => {
    if (p.distanceTo(it.at) < it.reach + round + 0.1) least = Math.min(least, outOf(it, p.sub(it.at).applyQuaternion(back), N, null) - round)
  }
  if (a.mesh) for (let k = a.mesh.geometry.attributes.position.count - 1; k >= 0; k--) see(a.mesh.getVertexPosition(k, P).applyMatrix4(a.mesh.matrixWorld))
  else
    for (const b of world.bodies)
      if (LIMBS.some((l) => l.id === b.id))
        for (let k = -1; k <= 1; k += 0.05)
          see(
            P.set(0, k * (b.size.y - b.size.x), 0)
              .applyQuaternion(b.q)
              .add(b.at),
            b.size.x,
          )
  return least
}
const [P, N] = [new Vector3(), new Vector3()]
export const HIT: readonly PeopleScene[] = KINDS.map(
  (q, k) =>
  people(k ? `person-${k + 1}` : 'person', 'נופל על אדם', q.says, 2.6, [{ body: 'slim', says: 'plain', how: {} }], ([a]) => {
    const world = new World([{ id: 'ground', is: 'stone', kg: 1, size: [4, 0.1, 4], at: [0, -0.1, 0], held: true, earth: true }])
    const struck = new Struck(a.who, world, KG, a.mesh)
    const head = world.of('skull')
    const [wide, tall = wide] = q.thing.size
    const aside = q.on === 'head' ? 0 : head.size.x + wide + 0.01
    const top = q.on === 'head' ? head.at.y + head.size.y : world.of('shoulderL').at.y + world.of('shoulderL').size.x
    const it = world.add({ ...q.thing, id: 'it', at: [head.at.x + aside, top + q.high + tall, q.on === 'head' ? head.at.z : world.of('armL').at.z] })
    a.mover.ground = 'leads'
    struck.goes = (x, z) => a.mover.slip(x, z)
    const most: Most = { shoulder: 0, trunk: 0, head: 0, knees: 0, fright: 0 }
    let [gap, when, up, low] = [9, 0, 0, 9]
    world.heard = (p, q) => {
      if (when || (p !== 'it' && q !== 'it') || p === 'ground' || q === 'ground') return
      when = world.time
      gap = gapOf(a, world, it)
    }
    return {
      meets: { struck, looks: { ...Object.fromEntries(LIMBS.map((l) => [l.id, ''])), ground: '', it: q.look } },
      after: () => {
        const r = struck.recoil.look()
        for (const k of Object.keys(most) as (keyof Most)[]) most[k] = Math.max(most[k], r[k])
        if (!when) return
        // (and once it is over, whoever was hit looks what it was)
        if (world.time > when + 0.45) a.mover.look([it.at.x, it.at.y, it.at.z], true)
        low = Math.min(low, it.at.y)
        if (world.time - when < 0.6) up = Math.max(up, it.at.y - low)
      },
      claims: () => q.claims({ it, world, gap, on: !!when, most, up, steps: struck.balance.steps, went: Math.hypot(a.root.position.x, a.root.position.z) }),
    }
  }, { of: 'person', kind: q.kind }), // prettier-ignore
)
