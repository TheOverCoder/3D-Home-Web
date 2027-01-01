import { fallsAt, G, sinks, slides, stiffOf } from '../formulas'
import { PHYS } from '../matters'
import { World, type Thing } from '../world'
import { cm, mps, type Claim, type Run, type Scene } from './shape'

// The scenes of plain things. What they look like is `looks`: the tools' engine builds it, or a box of its matter.

export type Bench = Run & { world: World; looks: Record<string, string> }
const ground = (w = 3, is: Thing['is'] = 'stone', x = 0, id = 'ground'): Thing => ({ id, is, kg: 1, w, h: 0.1, x, y: -0.1, held: true, earth: true })
function bench(
  id: string,
  name: string,
  says: string,
  secs: number,
  make: () => { things: Thing[]; looks?: Record<string, string>; wind?: number; each?: (w: World) => void; claims: (w: World) => Claim[] },
): Scene<Bench> {
  return {
    id,
    name,
    says,
    secs,
    make: () => {
      const q = make()
      const world = new World(q.things)
      world.wind = q.wind ?? 0
      return { world, looks: q.looks ?? {}, step: (dt) => world.run(dt, q.each), claims: () => q.claims(world) }
    },
  }
}
const HIGH = 0.8
/** a clay jug, full of nothing */
const JUG = { is: 'plate', kg: 0.9, w: 0.08, h: 0.1, touch: 1.5 } as const
/** newtons on a square centimetre as kilos on it, to two figures: no more is known */
const pressed = (p: number) => `לחץ של ${Number((p / G).toPrecision(2)).toLocaleString('en')} קילו על סמ״ר`

export const FALL = bench('fall', 'נופל ונשבר', 'אותו כד נופל על אבן ועל כרית. לידו כף עץ ושק של 20 קילו.', 2.2, () => {
  return {
    things: [
      ground(0.36, 'stone', -0.37),
      { ...ground(0.36, 'stone', 0.37), id: 'under', y: -0.3 },
      { id: 'cushion', is: 'cushion', kg: 1, w: 0.35, h: 0.1, x: 0.37, y: -0.1, held: true },
      { id: 'cup', ...JUG, x: -0.55, y: HIGH },
      { id: 'spoon', is: 'wood', kg: 0.05, w: 0.1, h: 0.02, touch: 1, x: -0.2, y: HIGH },
      { id: 'cup2', ...JUG, x: 0.14, y: HIGH },
      { id: 'sack', is: 'cotton', kg: 20, w: 0.17, h: 0.24, touch: 400, x: 0.48, y: HIGH },
    ],
    looks: { cup: 'jug', cup2: 'jug', spoon: 'spoon', sack: 'sack' },
    claims: (w) => {
      const [cup, two, spoon, sack] = ['cup', 'cup2', 'spoon', 'sack'].map((k) => w.of(k))
      const book = sinks(20, stiffOf(PHYS.cotton.stiff, PHYS.cushion.stiff))
      return [
        { says: 'הכד נשבר על האבן', ok: cup.broken, got: cup.broken ? 'נשבר' : cup.met.size ? 'שלם' : 'לא הגיע', needs: ['gravity', 'inertia', 'contact', 'blow', 'strength'] },
        {
          says: 'אותו כד שלם על הכרית',
          ok: !two.broken && two.met.has('cushion'),
          got: two.broken ? 'נשבר' : two.met.has('cushion') ? 'שלם' : 'לא נח על הכרית',
          needs: ['soft', 'contact', 'gravity'],
        },
        { says: 'כף העץ שלמה גם על האבן', ok: !spoon.broken && spoon.met.has('ground'), got: spoon.broken ? 'נשברה' : spoon.met.size ? 'שלמה' : 'לא הגיעה', needs: ['contact', 'gravity'] },
        { says: `השק שוקע בכרית ${cm(book)}, כמו בנוסחה`, ok: Math.abs(sack.deep - book) < 0.1 * book, got: cm(sack.deep), needs: ['soft', 'gravity', 'contact'] },
      ]
    },
  }
})

export const PERSON = bench('person', 'נופל על אדם', 'הכד פוגע קודם בכתף, ומשם נופל לרצפת אבן.', 2.4, () => {
  let whole: boolean | null = null
  return {
    things: [
      ground(0.55),
      { id: 'body', is: 'skin', kg: 70, w: 0.2, h: 0.65, x: -0.1, y: 0.65, held: true },
      { id: 'shoulder', is: 'skin', kg: 70, w: 0.1, h: 0.1, round: true, x: 0.1, y: 1.3, held: true },
      { id: 'cup', ...JUG, h: 0.08, round: true, x: 0.16, y: 2 },
    ],
    looks: { cup: 'jug', body: 'person', shoulder: '' },
    each: (w) => {
      const c = w.of('cup')
      if (c.met.has('shoulder')) whole = !c.broken
    },
    claims: (w) => {
      const c = w.of('cup')
      return [
        { says: 'על הכתף הכד לא נשבר', ok: whole === true, got: whole === null ? 'לא פגע בכתף' : whole ? 'שלם' : 'נשבר', needs: ['soft', 'contact', 'gravity'] },
        { says: 'הכתף מסיטה אותו הצידה', ok: c.x > 0.22, got: cm(c.x - 0.16), needs: ['contact'] },
        { says: 'על האבן הוא נשבר', ok: c.broken && whole !== false, got: c.broken ? 'נשבר' : 'שלם', needs: ['gravity', 'inertia', 'contact', 'blow', 'strength', 'soft'] },
      ]
    },
  }
})

export const PRESS = bench('press', 'קהה מול חד', 'שני ברזלים של 2 קילו נופלים על לוח עץ. האחד שטוח, השני מחודד.', 1.6, () => ({
  things: [
    ground(0.55),
    { id: 'board', is: 'wood', kg: 3, w: 0.2, h: 0.03, x: -0.25, y: 0.25, held: true },
    { id: 'board2', is: 'wood', kg: 3, w: 0.2, h: 0.03, x: 0.25, y: 0.25, held: true },
    { id: 'flat', is: 'iron', kg: 2, w: 0.06, h: 0.04, touch: 48, x: -0.25, y: 0.95 },
    { id: 'sharp', is: 'iron', kg: 2, w: 0.03, h: 0.1, touch: 0.5, x: 0.25, y: 1.01 },
  ],
  looks: { sharp: 'spike' },
  claims: (w) => {
    const [flat, sharp] = [w.of('flat'), w.of('sharp')]
    const [one, two] = [w.of('board').broken, w.of('board2').broken]
    return [
      { says: 'המחודד שובר את הלוח', ok: two, got: `${two ? 'נשבר' : 'שלם'}, ${pressed(sharp.press)}`, needs: ['pressure', 'strength', 'blow', 'gravity', 'inertia', 'contact'] },
      { says: 'השטוח לא, באותו משקל', ok: !one && flat.met.has('board'), got: `${one ? 'נשבר' : 'שלם'}, ${pressed(flat.press)}`, needs: ['contact', 'gravity'] },
    ]
  },
}))

export const TRAY = bench('tray', 'כד על מגש', 'המגש זז לאט ואז נעצר בבת אחת. הכד בא איתו, ובעצירה מחליק.', 3, () => {
  let worst = 0
  const V = 1
  return {
    things: [
      { id: 'tray', is: 'wood', kg: 1, w: 0.3, h: 0.015, x: -0.8, y: -0.015, held: true },
      { id: 'cup', ...JUG, x: -0.9, y: 0.1 },
    ],
    looks: { cup: 'jug', tray: 'board' },
    each: (w) => {
      const [t, c] = [w.of('tray'), w.of('cup')]
      t.vx = w.time < 0.3 ? 0 : w.time < 1.3 ? V * (w.time - 0.3) : w.time < 1.8 ? V : 0
      if (w.time < 1.79) worst = Math.max(worst, Math.abs(c.x - t.x + 0.1))
    },
    claims: (w) => {
      const book = slides(V, PHYS.plate.grip)
      const went = w.of('cup').x - w.of('tray').x + 0.1
      return [
        { says: 'בהליכה הכד בא עם המגש', ok: worst < 0.01, got: `התרחק ${cm(worst)}`, needs: ['grip', 'gravity', 'contact'] },
        { says: `בעצירה הוא מחליק ${cm(book)}, כמו בנוסחה`, ok: Math.abs(went - book) < 0.08 * book && worst < 0.01, got: cm(went), needs: ['inertia', 'grip', 'gravity', 'contact'] },
      ]
    },
  }
})

export const SHARE = bench('share', 'מי זז', 'ארגז כבד פוגע בקל, וקל פוגע בכבד. שניהם באים באותה מהירות.', 1.6, () => {
  const box = (id: string, kg: number, s: number, x: number, y: number, vx = 0): Thing => ({ id, is: 'wood', kg, w: s, h: s, x, y: y + s, vx, touch: 200 })
  const shelf = (id: string, y: number): Thing => ({ id, is: 'stone', kg: 1, w: 1.4, h: 0.04, x: 0, y: y - 0.04, held: true })
  return {
    things: [shelf('up', 0.75), shelf('low', 0), box('heavy', 20, 0.17, -0.55, 0.75, 2), box('light', 1, 0.07, -0.25, 0.75), box('light2', 1, 0.07, -0.45, 0, 2), box('heavy2', 20, 0.17, -0.15, 0)],
    claims: (w) => {
      const [light, heavy] = [w.of('light').x + 0.25, w.of('heavy2').x + 0.15]
      const still = Math.max(...w.bodies.map((b) => Math.abs(b.vx)))
      return [
        { says: 'הקל נדחף רחוק', ok: light > 0.15, got: cm(light), needs: ['inertia', 'contact'] },
        { says: 'הכבד כמעט לא זז', ok: heavy < 0.01 && light > 0.15, got: cm(heavy), needs: ['share', 'inertia', 'contact'] },
        { says: 'בסוף כולם נעצרים', ok: still < 0.02 && w.bodies.every((b) => b.y > -0.2), got: mps(still), needs: ['grip', 'gravity', 'contact'] },
      ]
    },
  }
})

export const AIR = bench('air', 'נוצה וכדור', 'נופלים יחד משני מטרים, ברוח קלה.', 2.2, () => {
  const feather = { kg: 0.0005, face: 0.003 }
  const [FROM, HIGH_UP] = [[-0.45, 0.2], 2]
  let [at, speed] = [0, 0]
  return {
    things: [
      ground(0.6),
      { id: 'feather', is: 'paper', ...feather, w: 0.06, h: 0.01, x: FROM[0], y: HIGH_UP },
      { id: 'ball', is: 'cotton', kg: 0.4, face: 0.03, w: 0.1, h: 0.1, round: true, x: FROM[1], y: HIGH_UP + 0.1 },
    ],
    looks: { feather: 'feather', ball: 'ball' },
    wind: 0.5,
    each: (w) => {
      if (!at && w.of('ball').met.size) at = w.time
      if (w.time < 1) speed = -w.of('feather').vy
    },
    claims: (w) => {
      const book = fallsAt(feather.kg, feather.face)
      const fell = Math.sqrt((2 * HIGH_UP) / G)
      const drift = w.of('feather').x - FROM[0]
      const moved = w.of('ball').x - FROM[1]
      return [
        { says: `הכדור למטה אחרי ${fell.toFixed(2)} שניות, כמו בנוסחה`, ok: Math.abs(at - fell) < 0.04, got: at ? `${at.toFixed(2)} שניות` : 'לא הגיע', needs: ['gravity', 'inertia', 'contact'] },
        { says: `הנוצה יורדת ${mps(book)}, כמו בנוסחה`, ok: Math.abs(speed - book) < 0.05 * book, got: mps(speed), needs: ['air', 'gravity', 'inertia'] },
        { says: 'הרוח לוקחת את הנוצה יותר מהכדור', ok: drift > 0.4 && drift > 3 * moved, got: `${cm(drift)} מול ${cm(moved)}`, needs: ['wind', 'air'] },
      ]
    },
  }
})

export const FAST = bench('fast', 'מהר מאוד', 'כדור ברזל נזרק לקיר דק במהירות 30 מטר בשנייה.', 0.8, () => {
  return {
    things: [ground(0.9), { id: 'wall', is: 'iron', kg: 1, w: 0.01, h: 0.5, x: 0.4, y: 0.5, held: true }, { id: 'ball', is: 'iron', kg: 0.3, w: 0.05, h: 0.05, round: true, x: -0.7, y: 0.6, vx: 30 }],
    claims: (w) => {
      const b = w.of('ball')
      return [{ says: 'הכדור נעצר בקיר ולא עובר דרכו', ok: b.x < 0.4 && w.of('wall').force > 0, got: b.x > 0.4 ? 'עבר את הקיר' : 'נעצר', needs: ['steps', 'contact', 'inertia'] }]
    },
  }
})
export const BENCH = [FALL, PERSON, PRESS, TRAY, SHARE, AIR, FAST]
