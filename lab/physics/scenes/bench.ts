import { Vector3 } from 'three'
import { backOf, fallsAt, G, limitOf, rolls, sinks, slides, stiffOf, swings } from '../formulas'
import { gripOf, PHYS, pressOf, type MatterId } from '../matters'
import { roomOf, World, type Body, type Thing, type Tie } from '../world'
import { cm, mps, type Claim, type Run, type Scene } from './shape'

// The scenes of plain things, each in a few conditions. What they look like is `looks`: the tools' engine builds it, or a
// thing of its matter. Where the book has a number, the claim is that number.

export type Bench = Run & { world: World; looks: Record<string, string> }
type Made = { things: Thing[]; ties?: Tie[]; looks?: Record<string, string>; wind?: number; water?: World['water']; each?: (w: World) => void; claims: (w: World) => Claim[] }
/** One family: the same thing in a few conditions, each with its word. */
function bench<C>(id: string, name: string, secs: number, kinds: readonly [kind: string, says: string, c: C][], make: (c: C) => Made): Scene<Bench>[] {
  return kinds.map(([kind, says, c], k) => ({
    id: k ? `${id}-${k + 1}` : id,
    of: id,
    kind,
    name,
    says,
    secs,
    make: () => {
      const q = make(c)
      const world = new World(q.things, q.ties)
      world.wind = q.wind ?? 0
      world.water = q.water ?? null
      return { world, looks: q.looks ?? {}, step: (dt) => world.run(dt, q.each), claims: () => q.claims(world) }
    },
  }))
}
const ground = (w = 3, is: MatterId = 'stone', x = 0, id = 'ground', y = 0): Thing => ({ id, is, kg: 1, size: [w, 0.1, 0.6], at: [x, y - 0.1, 0], held: true, earth: true })
const box = (id: string, kg: number, s: number, x: number, y = 0, vx = 0, is: MatterId = 'wood'): Thing => ({ id, is, kg, size: [s, s, s], at: [x, y + s, 0], v: [vx, 0, 0], touch: 200 })
const ball = (id: string, is: MatterId, kg: number, r: number, x: number, y: number, vx = 0): Thing => ({ id, is, kg, form: 'ball', size: [r], at: [x, y, 0], v: [vx, 0, 0], touch: 12 })
/** a clay jug, full of nothing */
export const JUG = { is: 'plate', kg: 0.9, form: 'drum', size: [0.08, 0.1], touch: 4 } as const
const DEG = Math.PI / 180
const near = (got: number, book: number, by: number) => Math.abs(got - book) <= by * Math.abs(book)
/** newtons on a square centimetre as kilos on it, to two figures: no more is known */
const pressed = (p: number) => `לחץ של ${Number((p / G).toPrecision(2)).toLocaleString('en')} קילו על סמ״ר`
/** how much of its speed a small ball of this (`ball`, 8 cm) gives back on the ground of that */
const back = (a: MatterId, b: MatterId) => backOf(PHYS[a].back, PHYS[b].back, pressOf(a, 0.0012, (Math.PI * 0.16 ** 2) / 6, 0.16), pressOf(b, 0.0012, 1.5 * 1.2, 0.2))
/** how far it is from standing up */
const tips = (b: Body) => new Vector3(0, 1, 0).applyQuaternion(b.q).angleTo(new Vector3(0, 1, 0)) / DEG
const deg = (v: number) => `${v.toFixed(0)} מעלות`

const FALL = bench(
  'fall',
  'נופל ונשבר',
  2.4,
  [
    ['מ־80 ס״מ', 'אותו כד נופל על אבן ועל כרית. לידו כף עץ ושק של 20 קילו.', 0.8],
    ['מ־5 ס״מ', 'אותם דברים נופלים מגובה נמוך: גם על האבן הכד לא נשבר.', 0.05],
    ['משני מטר', 'הכדים והכף נופלים מגבוה. על הכרית הכד עדיין לא נשבר.', 2],
  ] as const,
  (high: number) => ({
    things: [
      ground(0.36, 'stone', -0.37),
      ground(0.36, 'stone', 0.37, 'under', -0.2),
      { id: 'cushion', is: 'cushion', kg: 1, size: [0.35, 0.1, 0.28], at: [0.37, -0.1, 0], held: true, earth: true },
      { id: 'cup', ...JUG, at: [-0.55, high + 0.1, 0] },
      { id: 'spoon', is: 'wood', kg: 0.05, size: [0.1, 0.02, 0.02], touch: 1, at: [-0.2, high + 0.02, 0] },
      { id: 'cup2', ...JUG, at: [0.14, high + 0.1, 0] },
      // (from higher it would go through the cushion to the ground)
      ...(high < 1 ? [{ id: 'sack', is: 'cotton', kg: 20, size: [0.17, 0.24, 0.12], touch: 400, at: [0.48, high + 0.24, 0] } satisfies Thing] : []),
    ],
    looks: { cup: 'jug', cup2: 'jug', spoon: 'spoon', sack: 'sack' },
    claims: (w) => {
      const [cup, two, spoon] = ['cup', 'cup2', 'spoon'].map((k) => w.of(k))
      const book = sinks(20, stiffOf(pressOf('cotton', 0.04, 0.34 * 0.24, 0.48), pressOf('cushion', 0.04, 0.7 * 0.56, 0.2)))
      const met = (b: Body) => b.force > 0
      return [
        high > 0.1
          ? { says: 'הכד נשבר על האבן', ok: cup.broken, got: cup.broken ? 'נשבר' : met(cup) ? 'שלם' : 'לא הגיע', needs: ['gravity', 'inertia', 'contact', 'blow', 'strength'] }
          : { says: 'מגובה נמוך הכד שלם גם על האבן', ok: !cup.broken && cup.at.y > 0.05 && met(cup), got: cup.broken ? 'נשבר' : met(cup) ? 'שלם' : 'לא הגיע', needs: ['gravity', 'contact'] },
        {
          says: 'על הכרית הוא שלם',
          ok: !two.broken && met(two) && two.at.y > -0.15,
          got: two.broken ? 'נשבר' : met(two) ? 'שלם' : 'לא נח על הכרית',
          needs: high > 0.1 ? ['soft', 'contact', 'gravity'] : ['contact', 'gravity'],
        },
        { says: 'כף העץ שלמה גם על האבן', ok: !spoon.broken && met(spoon), got: spoon.broken ? 'נשברה' : met(spoon) ? 'שלמה' : 'לא הגיעה', needs: ['contact', 'gravity'] },
        ...(high < 1
          ? [{ says: `השק שוקע בכרית ${cm(book)}, כמו בנוסחה`, ok: near(w.of('sack').deep, book, 0.12), got: cm(w.of('sack').deep), needs: ['soft', 'gravity', 'contact'] } satisfies Claim]
          : []),
      ]
    },
  }),
)

const PRESS = bench(
  'press',
  'קהה מול חד',
  1.8,
  [
    ['מ־60 ס״מ', 'שני ברזלים של 2 קילו נופלים על לוח עץ. האחד שטוח, השני מחודד.', 0.6],
    ['מ־2 ס״מ', 'אותם שני ברזלים מגובה נמוך: גם המחודד לא שובר.', 0.02],
  ] as const,
  (high: number) => ({
    things: [
      ground(0.55),
      { id: 'board', is: 'wood', kg: 3, size: [0.2, 0.03, 0.2], at: [-0.25, 0.25, 0], held: true },
      { id: 'board2', is: 'wood', kg: 3, size: [0.2, 0.03, 0.2], at: [0.25, 0.25, 0], held: true },
      { id: 'flat', is: 'iron', kg: 2, size: [0.06, 0.04, 0.06], touch: 48, at: [-0.25, 0.32 + high, 0] },
      { id: 'sharp', is: 'iron', kg: 2, form: 'drum', size: [0.03, 0.1], touch: 0.5, at: [0.25, 0.38 + high, 0] },
    ],
    looks: { sharp: 'spike' },
    claims: (w) => {
      const [flat, sharp] = [w.of('flat'), w.of('sharp')]
      const [one, two] = [w.of('board').broken, w.of('board2').broken]
      const force = Math.max(flat.press, sharp.press) * 0.5
      return [
        high > 0.1
          ? { says: 'המחודד שובר את הלוח', ok: two, got: `${two ? 'נשבר' : 'שלם'}, ${pressed(sharp.press)}`, needs: ['pressure', 'strength', 'blow', 'gravity', 'inertia', 'contact'] }
          : { says: 'מגובה נמוך גם המחודד לא שובר', ok: !two && sharp.press > limitOf(6) / 20, got: `${two ? 'נשבר' : 'שלם'}, ${pressed(sharp.press)}`, needs: ['contact', 'gravity', 'pressure'] },
        { says: 'השטוח לא, באותו משקל', ok: !one && flat.force > 0 && force > 0, got: `${one ? 'נשבר' : 'שלם'}, ${pressed(flat.press)}`, needs: ['contact', 'gravity'] },
      ]
    },
  }),
)

const TRAY = bench(
  'tray',
  'על מגש שנעצר',
  3,
  [
    ['כד', 'המגש זז לאט ואז נעצר בבת אחת. הכד בא איתו, ובעצירה מחליק.', 'jug'],
    ['קרח', 'אותו מגש, ועליו קוביית קרח: היא כמעט לא אוחזת, והמגש בורח מתחתיה.', 'ice'],
    ['בקבוק גבוה', 'בקבוק גבוה וצר על אותו מגש: בעצירה הוא לא מחליק אלא נופל על צדו.', 'bottle'],
  ] as const,
  (what: 'jug' | 'ice' | 'bottle') => {
    let [worst, most] = [0, 0]
    const V = 1
    const on: Thing =
      what === 'jug'
        ? { id: 'cup', ...JUG, at: [-0.9, 0.1, 0] }
        : what === 'ice'
          ? { id: 'cup', is: 'ice', kg: 0.5, size: [0.05, 0.05, 0.05], touch: 50, at: [-0.9, 0.05, 0] }
          : { id: 'cup', is: 'wood', kg: 0.6, form: 'drum', size: [0.03, 0.15], touch: 5, at: [-0.9, 0.15, 0] }
    return {
      things: [{ id: 'tray', is: 'wood', kg: 1, size: [what === 'ice' ? 1.4 : what === 'jug' ? 0.3 : 0.55, 0.015, 0.2], at: [-0.8, -0.015, 0], held: true }, on],
      looks: { cup: what === 'jug' ? 'jug' : '', tray: 'board', ...(what !== 'jug' && { cup: what === 'ice' ? 'ice' : 'bottle' }) },
      each: (w) => {
        const [o, c] = [w.of('tray'), w.of('cup')]
        o.v.x = w.time < 0.3 ? 0 : w.time < 1.3 ? V * (w.time - 0.3) : w.time < 1.8 ? V : 0
        const off = c.at.x - o.at.x + 0.1
        if (w.time < 1.79) worst = Math.max(worst, Math.abs(off))
        if (w.time > 1.8) most = Math.max(most, tips(c))
      },
      claims: (w) => {
        const c = w.of('cup')
        const book = slides(V, gripOf('plate', 'wood')[0])
        const went = c.at.x - w.of('tray').at.x + 0.1
        if (what === 'ice')
          return [
            { says: 'הקרח נשאר מאחור כשהמגש זז', ok: worst > 0.3, got: `התרחק ${cm(worst)}`, needs: [] },
            { says: 'אבל הוא עדיין מונח עליו', ok: Math.abs(c.at.y - 0.05) < 0.01, got: cm(c.at.y - 0.05), needs: ['contact'] },
          ]
        const comes: Claim = { says: 'בהליכה הוא בא עם המגש', ok: worst < 0.02, got: `התרחק ${cm(worst)}`, needs: ['grip', 'gravity', 'contact'] }
        return what === 'jug'
          ? [comes, { says: `בעצירה הוא מחליק ${cm(book)}, כמו בנוסחה`, ok: near(went, book, 0.1) && worst < 0.02, got: cm(went), needs: ['inertia', 'grip', 'gravity', 'contact'] }]
          : [comes, { says: 'בעצירה הוא נופל על צדו', ok: most > 80 && worst < 0.02, got: `נטה ${deg(most)}`, needs: ['inertia', 'grip', 'gravity', 'contact', 'turn'] }]
      },
    }
  },
)

/** two boxes: how heavy, how big, how fast; aside by so much */
type Two = { a: [kg: number, s: number, v: number]; b: [kg: number, s: number, v: number]; aside?: number }
const SHARE = bench(
  'share',
  'מי זז בפגיעה',
  1.8,
  [
    ['כבד בקל', 'ארגז של 20 קילו פוגע בארגז של קילו. הקל עף קדימה, הכבד כמעט לא מרגיש.', { a: [20, 0.17, 2], b: [1, 0.07, 0] }],
    ['קל בכבד', 'אותם שני ארגזים, באותה מהירות, הפוך: הקל נזרק חזרה, והכבד כמעט לא זז.', { a: [1, 0.07, 2], b: [20, 0.17, 0] }],
    ['שווים', 'שני ארגזים באותו משקל. מי שבא כמעט נעצר, והשני ממשיך במקומו.', { a: [5, 0.12, 2], b: [5, 0.12, 0] }],
    ['זה מול זה', 'שני ארגזים באים זה מול זה. שניהם נזרקים לאחור, והקל יותר.', { a: [3, 0.1, 2], b: [9, 0.14, -2] }],
    ['בקצה', 'ארגז פוגע בקצה של ארגז אחר. מי שנפגע לא במרכז גם מסתובב.', { a: [5, 0.1, 2.5], b: [5, 0.16, 0], aside: 0.17 }],
  ] as [string, string, Two][],
  ({ a: [ka, sa, va], b: [kb, sb, vb], aside = 0 }) => {
    const [xa, xb] = vb ? [-0.35, 0.35] : [-0.5, 0]
    let [va1, vb1, hit, spun]: [number, number, { a: number; b: number } | null, number] = [0, 0, null, 0]
    let was = [va, vb]
    return {
      things: [ground(1.6), box('a', ka, sa, xa, 0, va), { ...box('b', kb, sb, xb, 0, vb), at: [xb, sb, aside] }],
      looks: { a: 'crate', b: 'crate' },
      each: (w) => {
        const [a, b] = [w.of('a'), w.of('b')]
        if (!hit && w.blows.some((q) => q.a === 'a' && q.b === 'b')) {
          hit = { a: was[0], b: was[1] }
          ;[va1, vb1] = [a.v.x, b.v.x]
        }
        if (!hit) was = [a.v.x, b.v.x]
        spun = Math.max(spun, Math.abs(b.w.y))
      },
      claims: (w) => {
        const e = back('wood', 'wood')
        const [ua, ub] = hit ? [hit.a, hit.b] : [0, 0]
        const mid = (ka * ua + kb * ub) / (ka + kb)
        const [ba, bb] = [mid - (kb / (ka + kb)) * e * (ua - ub), mid + (ka / (ka + kb)) * e * (ua - ub)]
        const still = Math.max(...w.bodies.map((b) => b.v.length()))
        const ends: Claim = { says: 'בסוף שניהם נעצרים', ok: !!hit && still < 0.03 && w.of('a').at.y > 0, got: mps(still), needs: ['grip', 'gravity', 'contact'] }
        if (aside)
          return [
            { says: 'הנפגע מסתובב, כי לא פגעו לו במרכז', ok: spun > 1, got: `${(spun / (2 * Math.PI)).toFixed(1)} סיבובים בשנייה`, needs: ['turn', 'contact', 'inertia'] },
            { says: 'והוא גם נדחף קדימה', ok: w.of('b').at.x > 0.05, got: cm(w.of('b').at.x), needs: ['contact', 'inertia'] },
            ends,
          ]
        return [
          {
            says: `אחרי הפגיעה הנפגע זז ${mps(bb)}, כמו בנוסחה`,
            ok: !!hit && Math.abs(vb1 - bb) < 0.12,
            got: mps(vb1),
            needs: ka === kb ? ['contact', 'inertia', 'bounce'] : ['share', 'contact', 'inertia'],
          },
          {
            says: `והפוגע ${mps(ba)}${ba < 0 ? ', אחורה' : ''}`,
            ok: !!hit && Math.abs(va1 - ba) < 0.12,
            got: mps(va1),
            needs: ka === kb ? ['contact', 'inertia', 'bounce'] : ['share', 'contact', 'inertia'],
          },
          ends,
        ]
      },
    }
  },
)

const AIR = bench(
  'air',
  'נוצה וכדור',
  2.2,
  [
    ['רוח קלה', 'נופלים יחד משני מטרים, ברוח קלה. הנוצה יורדת לאט והרוח לוקחת אותה.', 0.5],
    ['בלי רוח', 'נופלים יחד משני מטרים. אין רוח, ובכל זאת הנוצה מאחרת: האוויר עוצר אותה.', 0],
  ] as const,
  (wind: number) => {
    const feather = { kg: 0.0005, face: 0.003 }
    const [FROM, HIGH] = [[-0.45, 0.2], 2]
    let [at, speed] = [0, 0]
    return {
      things: [ground(0.9), { id: 'feather', is: 'paper', ...feather, size: [0.06, 0.004, 0.012], at: [FROM[0], HIGH, 0] }, { ...ball('ball', 'cotton', 0.4, 0.1, FROM[1], HIGH + 0.1), face: 0.03 }],
      looks: { feather: 'feather', ball: 'ball' },
      wind,
      each: (w) => {
        if (!at && w.of('ball').force) at = w.time
        if (w.time < 1) speed = -w.of('feather').v.y
      },
      claims: (w) => {
        const book = fallsAt(feather.kg, feather.face)
        const fell = Math.sqrt((2 * HIGH) / G)
        const drift = w.of('feather').at.x - FROM[0]
        const moved = w.of('ball').at.x - FROM[1]
        return [
          { says: `הכדור למטה אחרי ${fell.toFixed(2)} שניות, כמו בנוסחה`, ok: Math.abs(at - fell) < 0.04, got: at ? `${at.toFixed(2)} שניות` : 'לא הגיע', needs: ['gravity', 'inertia', 'contact'] },
          { says: `הנוצה יורדת ${mps(book)}, כמו בנוסחה`, ok: near(speed, book, 0.05), got: mps(speed), needs: ['air', 'gravity', 'inertia'] },
          ...(wind ? [{ says: 'הרוח לוקחת את הנוצה יותר מהכדור', ok: drift > 0.4 && drift > 3 * moved, got: `${cm(drift)} מול ${cm(moved)}`, needs: ['wind', 'air'] } satisfies Claim] : []),
        ]
      },
    }
  },
)

const FAST = bench(
  'fast',
  'מהר מאוד',
  0.8,
  [
    ['30 מ׳ בשנייה', 'לוח ברזל מסתובב נזרק לקיר דק, מהר כמו מכונית. שום קצה שלו לא עובר דרך הקיר.', [30, 63.7, 0.29, -0.887, 0.782, 0.899]],
    ['100 מ׳ בשנייה', 'לוח כזה מהר פי שלושה: עדיין לא עובר.', [100, 60.7, 0.201, -0.719, 0.781, 2.726]],
  ] as [string, string, number[]][],
  ([v, spin, half, x, y, turn]) => ({
    things: [
      ground(0.9),
      { id: 'wall', is: 'iron', kg: 1, size: [0.01, 0.6, 0.4], at: [0.4, 0.6, 0], held: true },
      { id: 'plate', is: 'iron', kg: 2, size: [0.01, half, 0.05], at: [x, y, 0], v: [v, 0, 0], turn: [0, 0, turn], spin: [0, 0, spin] },
    ],
    claims: (w) => {
      const b = w.of('plate')
      return [{ says: 'הלוח נעצר בקיר ולא עובר דרכו', ok: b.at.x < 0.4 && w.of('wall').force > 0, got: b.at.x > 0.4 ? 'עבר את הקיר' : 'נעצר', needs: ['steps', 'contact', 'inertia'] }]
    },
  }),
)

const BOUNCE = bench(
  'bounce',
  'מי קופץ',
  2.6,
  [
    ['על אבן', 'כדור גומי, כדור ברזל ושק קטן נופלים ממטר על אבן. כל אחד חוזר לפי החומר שלו.', 'stone'],
    ['על כרית', 'אותם שלושה נופלים על כרית: היא בולעת את המכה, והם כמעט לא קופצים.', 'cushion'],
  ] as const,
  (on: 'stone' | 'cushion') => {
    const all = [['גומי', 'rubber', 0.3], ['ברזל', 'iron', 2], ['שק', 'cotton', 0.5]] as const // prettier-ignore
    const under = ground(0.75, on)
    const top = [0, 0, 0]
    const down = [false, false, false]
    return {
      things: [under, ...all.map(([, is, kg], k) => ball(is, is, kg, 0.08, (k - 1) * 0.45, 1.08))],
      each: (w) => {
        for (const [k, [, is]] of all.entries()) {
          const b = w.of(is)
          if (b.v.y > 0.05) down[k] = true
          if (down[k]) top[k] = Math.max(top[k], b.at.y - 0.08)
        }
      },
      claims: () =>
        all.map(([name, is], k): Claim => {
          const book = back(is, on) ** 2
          return book > 0.03
            ? { says: `${name}: קופץ ${cm(book)}, כמו בנוסחה`, ok: Math.abs(top[k] - book) < 0.06, got: cm(top[k]), needs: book > 0.2 ? ['bounce', 'contact', 'gravity', 'inertia'] : [] }
            : { says: `${name}: כמעט לא קופץ`, ok: top[k] < 0.04, got: cm(top[k]), needs: [] }
        }),
    }
  },
)

const SLOPE = bench(
  'slope',
  'במדרון',
  1.5,
  [
    ['מתון', 'מדרון של 15 מעלות: הכדור מתגלגל, הקרח מחליק, והארגז נשאר במקום.', 15],
    ['תלול', 'מדרון של 32 מעלות: עכשיו גם הארגז מחליק, כי השיפוע חזק מהאחיזה.', 32],
  ] as const,
  (steep: number) => {
    const a = steep * DEG
    const LONG = 1.1
    /** so far down it from its top, `z` across it */
    const on = (down: number, high: number, z: number): [number, number, number] => [(down - LONG) * Math.cos(a) + high * Math.sin(a), (LONG - down) * Math.sin(a) + high * Math.cos(a), z]
    const turn: [number, number, number] = [0, 0, -a]
    const all = [
      { id: 'ball', is: 'wood', kg: 1, form: 'ball', size: [0.08], at: on(0.15, 0.08, -0.22) },
      { id: 'ice', is: 'ice', kg: 1, size: [0.08, 0.06, 0.08], at: on(0.15, 0.06, 0), turn },
      { id: 'crate', is: 'wood', kg: 3, size: [0.08, 0.06, 0.08], at: on(0.15, 0.06, 0.22), turn },
    ] satisfies Thing[]
    // (one second of it, before the first is at the foot)
    const LOOK = steep > 20 ? 0.5 : 0.8
    const far: number[] = [0, 0, 0]
    return {
      things: [{ id: 'ramp', is: 'wood', kg: 1, size: [LONG, 0.03, 0.36], at: [-0.03 * Math.sin(a), -0.03 * Math.cos(a), 0], turn, held: true }, ...all],
      looks: { crate: 'crate', ramp: 'board', ice: 'ice' },
      each: (w) => {
        if (w.time > LOOK) return
        for (const [k, o] of all.entries()) far[k] = w.of(o.id).at.distanceTo(new Vector3(...o.at))
      },
      claims: () => {
        const free = 0.5 * G * LOOK * LOOK
        const book = [free * Math.sin(a) * rolls(2 / 5), free * (Math.sin(a) - gripOf('ice', 'wood')[0] * Math.cos(a)), Math.max(0, free * (Math.sin(a) - gripOf('wood', 'wood')[0] * Math.cos(a)))]
        const stays = book[2] < 0.01
        return [
          { says: `הכדור מתגלגל ${cm(book[0])}, כמו בנוסחה`, ok: near(far[0], book[0], 0.06), got: cm(far[0]), needs: ['gravity', 'inertia', 'contact', 'grip', 'turn'] },
          { says: `הקרח מחליק ${cm(book[1])}`, ok: near(far[1], book[1], 0.06), got: cm(far[1]), needs: ['gravity', 'inertia', 'contact'] },
          stays
            ? { says: 'הארגז נשאר במקום', ok: far[2] < 0.01, got: cm(far[2]), needs: ['grip', 'contact'] }
            : { says: `הארגז מחליק ${cm(book[2])}`, ok: near(far[2], book[2], 0.12), got: cm(far[2]), needs: ['gravity', 'inertia', 'contact', 'grip'] },
        ]
      },
    }
  },
)

const TOPPLE = bench(
  'topple',
  'נופל אחד על השני',
  3,
  [
    ['דומינו', 'דוחפים רק את הראשון. כל אחד מפיל את הבא אחריו, עד האחרון.', 'row'],
    ['מגדל', 'כדור ברזל פוגע במגדל של ארגזים. בלי פגיעה המגדל עומד לבד.', 'tower'],
  ] as const,
  (what: 'row' | 'tower') => {
    const N = what === 'row' ? 8 : 5
    let [held, hit] = [0, 0]
    return {
      things:
        what === 'row'
          ? [
              ground(0.95),
              ...Array.from({ length: N }, (_, k): Thing => ({
                id: `d${k}`,
                is: 'wood',
                kg: 0.3,
                size: [0.015, 0.12, 0.06],
                at: [-0.6 + k * 0.13, 0.12, 0],
                touch: 30,
                v: [0, 0, 0],
                spin: [0, 0, 0],
              })),
            ]
          : [ground(1.3), ...Array.from({ length: N }, (_, k) => box(`d${k}`, 1, 0.09, 0.2, k * 0.18)), ball('ball', 'iron', 3, 0.07, -1.5, 0.62)],
      looks: Object.fromEntries(Array.from({ length: N }, (_, k) => [`d${k}`, what === 'row' ? 'board' : 'crate'])),
      each: (w) => {
        if (what === 'row') {
          // (a finger on the top of the first one)
          if (!hit && w.time > 0.3) {
            hit = 1
            w.of('d0').w.set(0, 0, -2.2)
            w.of('d0').v.set(2.2 * 0.12, 0, 0)
          }
          if (!hit) for (let k = 0; k < N; k++) held = Math.max(held, tips(w.of(`d${k}`)))
          return
        }
        const b = w.of('ball')
        if (w.time < 0.8) {
          b.at.set(-1.5, 0.62, 0)
          b.v.set(0, 0, 0)
          for (let k = 0; k < N; k++) held = Math.max(held, Math.hypot(w.of(`d${k}`).at.x - 0.2, w.of(`d${k}`).at.y - 0.09 - k * 0.18))
        } else if (!hit) {
          hit = 1
          b.v.set(4.5, 1.6, 0)
        }
      },
      claims: (w) => {
        const all = Array.from({ length: N }, (_, k) => w.of(`d${k}`))
        const down = all.filter((b) => tips(b) > 45).length
        return what === 'row'
          ? [
              { says: 'בלי דחיפה כולם עומדים', ok: held < 1, got: `נטו ${held.toFixed(1)} מעלות`, needs: [] },
              { says: 'כולם נופלים, עד האחרון', ok: down === N && all.every((b) => b.at.y > 0), got: `${down} מתוך ${N}`, needs: ['gravity', 'contact', 'inertia', 'turn'] },
            ]
          : [
              { says: 'המגדל עומד לבד', ok: held < 0.01, got: `זז ${cm(held)}`, needs: ['contact'] },
              { says: 'הפגיעה מפילה אותו', ok: all[N - 1].at.y < 0.5 && all[0].at.y > 0 && down > 0, got: `העליון בגובה ${cm(all[N - 1].at.y)}`, needs: ['gravity', 'inertia', 'contact'] },
            ]
      },
    }
  },
)

const LEVER = bench(
  'lever',
  'נדנדה',
  1.5,
  [
    ['כבד מול קל', 'שני ארגזים באותו מרחק מהאמצע. הכבד יורד ומרים את הקל.', [6, 2, 0.5, 0.5]],
    ['מרחק מול משקל', 'הקל רחוק פי שניים מהכבד. הוא שוקל חצי, ובכל זאת הם שווים.', [6, 3, 0.27, 0.54]],
  ] as [string, string, [number, number, number, number]][],
  ([ka, kb, da, db]) => {
    let [most, high] = [0, 0]
    return {
      things: [
        ground(0.9),
        { id: 'foot', is: 'wood', kg: 1, form: 'drum', size: [0.05, 0.16], at: [0, 0.16, 0], turn: [Math.PI / 2, 0, 0], held: true },
        { id: 'plank', is: 'wood', kg: 2, size: [0.7, 0.015, 0.14], at: [0, 0.225, 0], touch: 60 },
        box('heavy', ka, 0.09, -da, 0.24),
        box('light', kb, 0.07, db, 0.24),
      ],
      // (an axle: it turns on its foot, and does not walk off it)
      ties: [{ id: 'plank', on: [0, -0.065, 0], from: [0, 0.16, 0], long: 0 }],
      looks: { heavy: 'crate', light: 'crate', plank: 'board' },
      each: (w) => {
        most = Math.max(most, tips(w.of('plank')))
        high = Math.max(high, w.of('light').at.y)
      },
      claims: (w) => {
        const h = w.of('heavy')
        return ka * da > 1.1 * kb * db
          ? [
              { says: 'הכבד יורד', ok: h.at.y < 0.24 && h.at.y > 0.05, got: `לגובה ${cm(h.at.y - 0.09)}`, needs: ['gravity', 'turn', 'contact'] },
              { says: 'והקל עולה', ok: high > 0.4, got: `לגובה ${cm(high - 0.07)}`, needs: ['gravity', 'turn', 'contact'] },
            ]
          : [
              { says: 'הקרש נשאר ישר', ok: most < 4, got: `נטה ${deg(most)}`, needs: [] },
              {
                says: `6 קילו × ${cm(da)} = 3 קילו × ${cm(db)}`,
                ok: near(ka * da, kb * db, 0.01) && Math.abs(h.at.y - 0.33) < 0.05 && h.force > 0,
                got: `הכבד בגובה ${cm(h.at.y - 0.09)}`,
                needs: ['contact'],
              },
            ]
      },
    }
  },
)

const ROPE = bench(
  'rope',
  'תלוי על חבל',
  4.2,
  [
    ['שני חבלים', 'שתי משקולות על חבלים. על חבל ארוך פי ארבעה הנדנוד איטי בדיוק פי שניים.', 'two'],
    ['כדור הריסה', 'כדור ברזל של 30 קילו על חבל מתנדנד לתוך קיר של ארגזים.', 'wreck'],
  ] as const,
  (what: 'two' | 'wreck') => {
    const over: number[][] = [[], []]
    const was = [1, 1]
    let long = 0
    const LONG = [1.2, 0.3]
    const A = 0.25
    const HANG = 1.5
    return {
      things:
        what === 'two'
          ? [0, 1].map((k) => ball(`b${k}`, 'iron', 3, 0.05, (k - 0.5) * 0.8 + Math.sin(A) * LONG[k], HANG - Math.cos(A) * LONG[k]))
          : [ground(2), ball('b0', 'iron', 30, 0.11, -0.35 - 1.1 * Math.sin(0.95), HANG - 1.1 * Math.cos(0.95)), ...[0, 1, 2, 3, 4, 5].map((k) => box(`c${k}`, 3, 0.1, 0, k * 0.2))].map((o) =>
              o.id[0] === 'c' ? { ...o, size: [0.1, 0.1, 0.22] as const } : o,
            ),
      ties:
        what === 'two' ? [0, 1].map((k): Tie => ({ id: `b${k}`, on: [0, 0, 0], from: [(k - 0.5) * 0.8, HANG, 0], long: LONG[k] })) : [{ id: 'b0', on: [0, 0, 0], from: [-0.35, HANG, 0], long: 1.1 }],
      looks: Object.fromEntries([0, 1, 2, 3, 4, 5].map((k) => [`c${k}`, 'crate'])),
      each: (w) => {
        for (const [k, r] of w.ties.entries()) {
          const b = w.of(r.id)
          long = Math.max(long, b.at.distanceTo(new Vector3(...r.from)) / r.long)
          const x = b.at.x - r.from[0]
          if (was[k] > 0 && x <= 0) over[k].push(w.time)
          was[k] = x
        }
      },
      claims: (w) => {
        const whole: Claim = { says: 'החבל לא נמתח', ok: long < 1.01, got: `פי ${long.toFixed(2)}`, needs: ['length'] }
        if (what === 'wreck') {
          const gone = [0, 1, 2, 3, 4, 5].filter((k) => Math.abs(w.of(`c${k}`).at.x) > 0.15).length
          return [{ says: 'הכדור מפרק את הקיר', ok: gone >= 4, got: `${gone} ארגזים עפו`, needs: ['gravity', 'inertia', 'contact', 'length'] }, whole]
        }
        const beat = over.map((l) => (l.length > 1 ? (l[l.length - 1] - l[0]) / (l.length - 1) : 0))
        return [
          ...LONG.map((q, k): Claim => ({
            says: `${cm(q)}: הלוך וחזור ב־${swings(q).toFixed(2)} שניות, כמו בנוסחה`,
            ok: near(beat[k], swings(q), 0.03),
            got: beat[k] ? `${beat[k].toFixed(2)} שניות` : 'לא מתנדנד',
            needs: ['gravity', 'inertia', 'length'],
          })),
          whole,
        ]
      },
    }
  },
)

/** how much it turns, in the world's own ways: what nothing but a push may change */
export function whirlOf(b: Body) {
  const back = b.q.clone().invert()
  return b.w.clone().applyQuaternion(back).divide(b.ease).applyQuaternion(b.q)
}
const WHIRL = bench(
  'whirl',
  'מסתובב בלי משקל',
  4,
  [
    ['מתהפך לבד', 'לוח מרחף כמו בתחנת חלל ומסתובב סביב הצד האמצעי שלו. איש לא נוגע בו, והוא מתהפך שוב ושוב.', 0],
    ['יציב', 'אותו לוח מסתובב סביב הצד הארוך. כאן הוא נשאר יציב ולא מתהפך.', 1],
  ] as const,
  (along: 0 | 1) => {
    const FAST = 9
    let [much, over, off] = [0, 0, 0]
    const from = new Vector3()
    const axis = new Vector3()
    const lift = new Vector3(0, 2 * G, 0)
    return {
      // (its sides: the long one round x, the middle one round z, the short one through it)
      things: [{ id: 'it', is: 'wood', kg: 2, size: [0.3, 0.025, 0.12], at: [0, 1, 0], spin: along ? [FAST, 0.1, 0.1] : [0.1, 0.1, FAST] }],
      looks: { it: 'board' },
      each: (w) => {
        const b = w.of('it')
        // (held up by as much as it weighs, in its very middle: that turns nothing)
        w.push(b, new Vector3(), lift)
        if (!much) {
          from.copy(whirlOf(b))
          much = from.length()
        }
        axis.set(along ? 1 : 0, 0, along ? 0 : 1).applyQuaternion(b.q)
        over = Math.max(over, (axis.angleTo(from) * 180) / Math.PI)
        off = Math.max(off, whirlOf(b).distanceTo(from) / much)
      },
      claims: () => [
        along
          ? { says: 'הוא נשאר על הציר שלו', ok: over > 0 && over < 15, got: `נוטה עד ${over.toFixed(0)} מעלות`, needs: [] }
          : { says: 'הוא מתהפך לגמרי, בלי שנגעו בו', ok: over > 150, got: `התהפך ${over.toFixed(0)} מעלות`, needs: ['whirl', 'turn', 'inertia'] },
        { says: 'כמות הסיבוב לא משתנה', ok: much > 0 && off < 0.005, got: `סטייה ${(off * 100).toFixed(1)}%`, needs: along ? ['inertia'] : ['whirl', 'inertia'] },
      ],
    }
  },
)

const FLOAT = bench(
  'float',
  'מה צף',
  5,
  [
    ['שלושה חומרים', 'עץ, קרח וברזל נופלים למים. מה שקל מהמים צף, ושקוע בדיוק לפי המשקל שלו.', 'three'],
    ['רפסודה עמוסה', 'רפסודה מתחילה ריקה, ואז מניחים עליה ארגז. היא שוקעת עוד קצת, ולא טובעת.', 'raft'],
  ] as const,
  (what: 'three' | 'raft') => {
    const s = 0.11
    const room = (2 * s) ** 3 * 1000
    const all = [['wood', 0.6, 'העץ'], ['ice', 0.92, 'הקרח'], ['iron', 7.8, 'הברזל']] as const // prettier-ignore
    const raft = [0.4, 0.06, 0.25] as const
    const kg = 0.4 * 8 * raft[0] * raft[1] * raft[2] * 1000
    const load = 12
    let empty = 0
    return {
      things: [
        { ...ground(0.85), at: [0, -0.75, 0], is: 'stone' },
        ...(what === 'three'
          ? all.map(([is, d], k): Thing => ({ id: is, is, kg: d * room, size: [s, s, s], at: [(k - 1) * 0.5, 0.35, 0], turn: [0, 0, 0.25] }))
          : [{ id: 'raft', is: 'wood', kg, size: raft, at: [0, 0.03, 0], touch: 200 } as Thing, box('crate', load, 0.1, 0, 0.1)]),
      ],
      looks: { crate: 'crate', raft: 'board', ice: 'ice' },
      water: { high: 0, from: -0.85, to: 0.85 },
      each: (w) => {
        if (what !== 'raft' || w.time > 2) return
        empty = w.of('raft').at.y
        const c = w.of('crate')
        c.at.y = 0.2
        c.v.set(0, 0, 0)
      },
      claims: (w) => {
        if (what === 'raft') {
          const area = 4 * raft[0] * raft[2] * 1000
          const book = load / area
          const sunk = empty - w.of('raft').at.y
          return [
            { says: 'הרפסודה צפה', ok: Math.abs(empty - (raft[1] - kg / area)) < 0.01, got: `שקועה ${cm(raft[1] - empty)}`, needs: ['float'] },
            { says: `עם הארגז היא יורדת עוד ${cm(book)}, כמו בנוסחה`, ok: near(sunk, book, 0.15) && w.of('crate').at.y > 0, got: cm(sunk), needs: ['float', 'gravity', 'contact'] },
          ]
        }
        return all.map(([is, d, name]): Claim => {
          const b = w.of(is)
          const under = Math.min(1, Math.max(0, (s - b.at.y) / (2 * s)))
          return d < 1
            ? {
                says: `${name}: ${Math.round(d * 100)}% ממנו במים, כמו בנוסחה`,
                ok: Math.abs(under - d) < 0.05 && roomOf(b) > 0,
                got: `${Math.round(under * 100)}%`,
                needs: ['float', ...(d < 0.9 ? (['gravity'] as const) : [])],
              }
            : { says: `${name} שוקע עד הקרקעית`, ok: b.at.y < -0.4 && b.at.y > -0.7, got: cm(b.at.y), needs: ['gravity', 'contact'] }
        })
      },
    }
  },
)
export const BENCH: Scene<Bench>[] = [FALL, WHIRL, PRESS, SHARE, BOUNCE, SLOPE, TRAY, TOPPLE, LEVER, ROPE, FLOAT, AIR, FAST].flat()
