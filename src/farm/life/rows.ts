import type { Character } from '../../life/temper'
import type { Block, Life, Offer, Person, Rows, Scene, Trait } from '../../life/rows'

// Who is out on the street and in the brook's park, and what they do there: the game's own rows for the living world's
// brain (src/life). A stroller is nobody's character (no name of their own, no voice, no portrait: no `PEOPLE` row); the
// `name` here says what they are. Life only: they buy nothing, sell nothing, and nothing of them is saved.
//
// Each has a small day: the hours they are out, and at home for the rest (past the street's far end, where nobody sees
// them). What is done at home answers the need `sleep`, by night and by day alike, because that is the one thing the
// writer never lets a whim override: so who is out when is the rows', and at night the street is nearly empty.
// All that is done in the open needs dry weather, but standing under a tree: when it rains a few wait there and the rest
// go home. Pure.

/** The lives of those who walk alone. */
const SOLO = ['feeder', 'jogger', 'runner', 'reader', 'walker', 'visitor', 'passer', 'student', 'owl', 'nurse', 'gardener'] as const
/** The couple are one in the writer's eyes (two bodies side by side, src/farm/strollers.ts): what one alone does on a
 *  seat is not theirs, and theirs is nobody else's. */
const TWO = ['couple'] as const

/** What is done at home, past the far end of a way, where nobody is seen: it answers the need `sleep` by night and by
 *  day alike, the one thing the writer never lets a whim override, so that who is out when is the lives' own. */
// prettier-ignore
export const AT_HOME: readonly Offer[] = [
  { id: 'sleep', act: 'sleep', by: ['home'], need: 'sleep', gives: 1, secs: [200, 600], sign: { picture: 'sleep' }, why: 'שינה בבית', roof: true, hours: [18.4, 32] },
  { id: 'home', act: 'home', by: ['home'], need: 'sleep', gives: 0.4, secs: [150, 500], sign: { picture: 'window' }, why: 'בבית', roof: true, hours: [8, 18.4] },
]

// prettier-ignore
const OFFERS: readonly Offer[] = [
  ...AT_HOME,

  // ── on a bench ──
  { id: 'sit', act: 'sit', by: ['seat'], need: 'rest', gives: 0.5, secs: [25, 55], sign: { picture: 'seat' }, why: 'מנוחה על הספסל', life: SOLO, dry: true },
  { id: 'read', act: 'read', by: ['seat'], need: 'rest', gives: 0.6, secs: [45, 90], sign: { picture: 'book' }, why: 'קריאה על הספסל', life: SOLO, dry: true },
  { id: 'eat', act: 'eat', by: ['seat'], need: 'food', gives: 0.7, secs: [25, 45], sign: { picture: 'food' }, why: 'כריך על הספסל', life: SOLO, dry: true, hours: [6, 20] },
  { id: 'drink', act: 'drink', by: ['seat'], need: 'food', gives: 0.3, secs: [10, 18], sign: { picture: 'water' }, why: 'הפסקת מים', life: SOLO, dry: true },
  { id: 'phone', act: 'phone', by: ['seat', 'lamp'], need: 'talk', gives: 0.3, secs: [15, 35], sign: { picture: 'letter' }, why: 'הודעה בטלפון', life: SOLO, dry: true },
  { id: 'sit-two', act: 'sit', by: ['rock'], need: 'rest', gives: 0.6, secs: [40, 90], sign: { picture: 'heart' }, why: 'יושבים יחד על הספסל', life: TWO, dry: true },
  // (in the park's old corner, once the player has brought it back: src/data/corner.ts)
  { id: 'corner', act: 'sit', by: ['table'], need: 'rest', gives: 0.9, secs: [35, 70], sign: { picture: 'flower' }, why: 'יושבים בפינה החדשה', life: SOLO, dry: true, hours: [5.5, 23] },
  { id: 'corner-eat', act: 'eat', by: ['table'], need: 'food', gives: 0.8, secs: [25, 45], sign: { picture: 'food' }, why: 'כריך בפינה החדשה', life: SOLO, dry: true, hours: [6, 20] },

  // ── by the water ──
  { id: 'look', act: 'look', by: ['pond'], need: 'fun', gives: 0.45, secs: [15, 35], sign: { picture: 'look' }, why: 'מבט אל המים', dry: true },
  { id: 'feed', act: 'feed', by: ['pond'], need: 'fun', gives: 0.5, secs: [20, 40], sign: { picture: 'bread' }, why: 'פירורים לציפורים', dry: true, hours: [5.5, 19] },

  // ── on the paving ──
  { id: 'warm-up', act: 'warm-up', by: ['grass', 'square'], need: 'fun', gives: 0.4, secs: [15, 28], sign: { picture: 'sun' }, why: 'התעמלות קצרה', life: SOLO, dry: true, hours: [5, 20] },
  { id: 'lap', act: 'stretch', by: ['fence'], need: 'fun', gives: 0.35, secs: [6, 11], sign: { picture: 'sun' }, why: 'סיבוב ריצה עד קצה המדרכה', life: ['jogger', 'runner'], dry: true },
  { id: 'lap-back', act: 'breath', by: ['arch'], need: 'fun', gives: 0.35, secs: [5, 9], sign: { picture: 'sun' }, why: 'סיבוב ריצה וחזרה', life: ['jogger', 'runner'], dry: true },
  { id: 'sign', act: 'look', by: ['board'], need: 'fun', gives: 0.25, secs: [8, 15], sign: { picture: 'look' }, why: 'מבט בשלט', dry: true },
  { id: 'flowers', act: 'look', by: ['flowers'], need: 'fun', gives: 0.35, secs: [10, 22], sign: { picture: 'flower' }, why: 'מבט בפרחים', dry: true, hours: [5.5, 20] },
  { id: 'lean', act: 'stand', by: ['lamp'], need: 'rest', gives: 0.3, secs: [15, 30], sign: { picture: 'think' }, why: 'עצירה ליד הפנס', dry: true },
  { id: 'wave', act: 'wave', by: ['lamp', 'square', 'grass'], need: 'talk', gives: 0.25, secs: [5, 9], sign: { picture: 'heart' }, why: 'נפנוף לשלום', dry: true, hours: [6, 21] },
  { id: 'night', act: 'phone', by: ['lamp'], need: 'talk', gives: 0.5, secs: [50, 100], sign: { picture: 'star' }, why: 'מתחת לפנס בלילה', life: SOLO, dry: true, hours: [20.5, 24.6] },

  // ── only while it rains ──
  { id: 'shelter', act: 'shelter', by: ['tree'], need: 'rest', gives: 0.3, secs: [40, 90], sign: { picture: 'rain' }, why: 'מחכים מתחת לעץ שהגשם יעבור', wet: true },
]

// prettier-ignore
const SCENES: readonly Scene[] = [
  // two who know each other stop and talk
  { id: 'chat', roles: [{ act: 'talk' }, { act: 'talk' }], by: ['square', 'lamp'], apart: 0.95, face: 'each', need: 'talk', gives: 0.7, secs: [25, 60], sign: { picture: 'talk' }, why: 'עוצרים לדבר', odds: 1.2, hours: [6, 22] },
  // or sit down together in the corner the player brought back
  { id: 'corner-chat', roles: [{ act: 'talk' }, { act: 'talk' }], by: ['table'], apart: 0.68, face: 'one', need: 'talk', gives: 0.9, secs: [35, 70], sign: { picture: 'talk' }, why: 'יושבים ומדברים בפינה החדשה', odds: 1.6, hours: [6, 21] },
]

/** A life: out in these hours (from, to), at home in all the others. The night's sleep runs past midnight. */
export const outLife = (id: string, label: string, ...out: readonly [number, number][]): Life => {
  const blocks: Block[] = []
  out.forEach(([from, to], k) => {
    blocks.push({ from, to, does: 'free' })
    const next = out[k + 1]?.[0] ?? out[0][0] + 24
    blocks.push({ from: to, to: next, does: 'sleep' })
  })
  return { id, label, blocks, loose: 0.25, things: [] }
}
// (the way in from the haze and back takes most of a farm hour each: an hour is fifty seconds)
// prettier-ignore
const LIVES: readonly Life[] = [
  outLife('feeder', 'משכים קום', [4.4, 11.6], [12.8, 18.5]),
  outLife('jogger', 'רץ', [5.2, 8.6], [16, 19.2]),
  outLife('runner', 'רצה', [6, 9.6], [16.4, 19.2]),
  outLife('reader', 'קוראת', [5.4, 13.4], [14.2, 18.8]),
  outLife('walker', 'מטייל', [5.5, 11.6], [12.2, 19.2]),
  outLife('visitor', 'מבקרת', [8.6, 19.6]),
  outLife('passer', 'עובר אורח', [6.2, 9.4], [11.4, 14.6], [16.2, 19.8]),
  outLife('couple', 'זוג', [7.4, 14.6], [15.6, 19.9]),
  outLife('student', 'סטודנטית', [14.4, 24]),
  outLife('owl', 'ציפור לילה', [16, 24.4]),
  outLife('nurse', 'אחות', [5.5, 15.6]),
  outLife('gardener', 'גנן', [9.4, 17]),
]

// prettier-ignore
const TRAITS: readonly Trait[] = [
  { id: 'sporty', label: 'מרץ', weigh: { 'warm-up': 2, lap: 3, 'lap-back': 3, sit: 0.5, read: 0.2, eat: 0.3, phone: 0.4 }, offer: 'lap', line: 'עוד סיבוב אחד, ודי.' },
  { id: 'bookish', label: 'ספר ביד', weigh: { read: 2.6, 'warm-up': 0.4 }, offer: 'read', line: 'רגע, אני באמצע הפרק.' },
  { id: 'birds', label: 'חבר של ציפורים', weigh: { feed: 3 }, offer: 'feed', line: 'הן כבר מכירות אותי.' },
  { id: 'chatty', label: 'מכיר את כולם', weigh: { talk: 1.6 }, offer: 'wave', line: 'שלום שלום! מה נשמע?' },
  { id: 'dreamer', label: 'ראש בעננים', weigh: { look: 1.8, flowers: 1.8, sign: 0.6 }, offer: 'look', line: 'תראו איך המים זורמים.' },
  { id: 'busy', label: 'תמיד בטלפון', weigh: { phone: 2.4, night: 1.5 }, offer: 'phone', line: 'שנייה, רק עונה להודעה.' },
]

/** The two files at the street's far end (src/farm/life/world.ts): those who mostly keep to the street by the kerb,
 *  those bound for the park by the wall, so that who comes and who goes pass each other. */
const KERB = 'road:kerb'
const WALL = 'road:wall'

// (friends: who stops to talk with whom; a run is quicker than a walk)
// prettier-ignore
export const STROLL_PEOPLE: readonly Person[] = [
  { id: 'couple', name: 'הזוג', life: 'couple', traits: ['dreamer'], home: WALL, likes: ['heart'], friends: { walker: 0.5, visitor: 0.4 }, walk: 0.95 },
  { id: 'sitter', name: 'הקוראת', she: true, life: 'reader', traits: ['bookish'], home: WALL, likes: ['book'], friends: { feeder: 0.7, nurse: 0.5 }, walk: 0.95 },
  { id: 'jogger', name: 'הרץ', life: 'jogger', traits: ['sporty'], home: KERB, likes: ['sun'], friends: { runner: 0.7, walker: 0.3 }, walk: 2.7 },
  { id: 'passer', name: 'עובר האורח', life: 'passer', traits: ['busy'], home: KERB, likes: ['letter'], friends: { gardener: 0.5 }, walk: 1.2 },
  { id: 'visitor', name: 'המבקרת', she: true, life: 'visitor', traits: ['chatty'], home: KERB, likes: ['flower'], friends: { couple: 0.4, student: 0.6, nurse: 0.6 }, walk: 1.1 },
  { id: 'walker', name: 'המטייל', life: 'walker', traits: ['dreamer', 'chatty'], home: WALL, likes: ['look'], friends: { couple: 0.5, feeder: 0.6, jogger: 0.3 }, walk: 1.15 },
  { id: 'feeder', name: 'המשכים קום', life: 'feeder', traits: ['birds'], home: WALL, likes: ['bread'], friends: { sitter: 0.7, walker: 0.6 }, walk: 0.85 },
  { id: 'runner', name: 'הרצה', she: true, life: 'runner', traits: ['sporty'], home: KERB, likes: ['water'], friends: { jogger: 0.7 }, walk: 2.5 },
  { id: 'student', name: 'הסטודנטית', she: true, life: 'student', traits: ['busy', 'bookish'], home: KERB, likes: ['book'], friends: { visitor: 0.6, owl: 0.5 }, walk: 1.2 },
  { id: 'owl', name: 'ציפור הלילה', life: 'owl', traits: ['dreamer'], home: WALL, likes: ['star'], friends: { student: 0.5 }, walk: 1.05 },
  { id: 'nurse', name: 'האחות', she: true, life: 'nurse', traits: ['chatty'], home: KERB, likes: ['seat'], friends: { sitter: 0.5, visitor: 0.6 }, walk: 1.15 },
  { id: 'gardener', name: 'הגנן', life: 'gardener', traits: ['dreamer'], home: WALL, likes: ['flower'], friends: { passer: 0.5 }, walk: 1 },
]

export const STROLL_ROWS: Rows = { offers: OFFERS, scenes: SCENES, lives: LIVES, traits: TRAITS, events: [] }

/** Who each of them is, as it is seen in how they move (src/life/temper.ts): the same path, and nobody walks it alike. */
export const STROLL_CHARACTERS: Readonly<Record<string, Character>> = {
  couple: 'romantic',
  sitter: 'careful',
  jogger: 'fighter',
  passer: 'busy',
  visitor: 'showman',
  walker: 'dreamer',
  feeder: 'grump',
  runner: 'busy',
  student: 'shy',
  owl: 'dreamer',
  nurse: 'playful',
  gardener: 'careful',
}
