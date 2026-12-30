import { dice } from '../base/dice'
import { caresOf, deeds, thingOf } from '../../../src/life/care'
import { EVENT_WORDS } from './events'
import { LIVES, PEOPLE } from './lives'
import { OFFER_WORDS } from './offers'
import { arrives } from '../../../src/life/read'
import { DAY, HOUR, INSIDE, byId, type Move, type Need, type Person, type Rows, type Scene, type Sort, type State, type World } from '../../../src/life/rows'
import { SCENE_WORDS } from './scenes'

// A day in words, as one would tell it at supper: when they got up, what they did and with whom, what was unlike other days,
// and how it ended. It reads what was written (moves and notes) and adds nothing that did not happen: only the asides of the
// rows, which are a wink. Small acts of one part of the day are one sentence; what is least worth telling is left out.
//
// No line twice in seven days: whatever is said in fixed words has seven ways and takes the next one each day, and every line
// of what was done or what happened carries the hour's name, which has seven ways too.

/** Where it was, for the @ in the rows' words. */
const WHERE: Partial<Record<Sort, string>> = {
  step: 'ליד הדלת',
  wall: 'ליד הקיר',
  seat: 'על הספסל',
  table: 'ליד השולחן',
  rock: 'על האבן',
  well: 'ליד המים',
  pots: 'ליד העציצים',
  flowers: 'ליד הפרחים',
  bed: 'ליד הערוגה',
  board: 'ליד השלט',
  tree: 'מתחת לעץ',
  trunk: 'ליד העץ',
  beside: 'ליד הספסל',
  pond: 'על שפת הבריכה',
  hives: 'ליד הכוורות',
  animals: 'ליד החיות',
  lamp: 'בצד הדרך',
  square: 'באמצע הכיכר',
  grass: 'בחוץ',
  ...({
    door: 'ליד הדלת',
    fence: 'ליד הגדר',
    bikes: 'ליד האופניים',
    statue: 'ליד הפסל',
    arch: 'מתחת לקשת',
    line: 'ליד חבל הכביסה',
    oven: 'ליד התנור',
    fire: 'ליד המדורה',
    play: 'במגרש המשחקים',
    heap: 'ליד הערימה',
  } as Partial<Record<Sort, string>>),
}
/** The parts of a day: until which hour, and how each is called: seven ways, the next one each day, and none in two parts. */
// prettier-ignore
const PARTS: readonly { to: number; said: readonly string[] }[] = [
  { to: 6, said: ['לפני הזריחה', 'כשעוד היה חושך', 'עוד לפני שהתרנגול התעורר', 'בשעה שרק האופים ערים', 'כשהכוכבים עוד היו בחוץ', 'לפני אור ראשון', 'כשהכיכר עוד ישנה'] },
  { to: 9.5, said: ['בבוקר', 'בשעות הבוקר', 'על הבוקר', 'כשהבוקר עוד היה צעיר', 'עם הקפה של הבוקר', 'כשהטל עוד היה על הדשא', 'מוקדם בבוקר'] },
  { to: 12, said: ['לקראת הצהריים', 'בהמשך הבוקר', 'באמצע הבוקר', 'כשהשמש כבר טיפסה', 'קצת לפני הצהריים', 'בשעות שלפני הצהריים', 'כשהבוקר התחיל להתחמם'] },
  { to: 14, said: ['בצהריים', 'בשעת הצהריים', 'כשהשמש עמדה באמצע', 'בלב היום', 'בצהרי היום', 'כשהצל היה הכי קצר', 'סביב ארוחת הצהריים'] },
  { to: 17, said: ['אחרי הצהריים', 'אחר הצהריים', 'בשעות אחר הצהריים', 'כשהצהריים כבר היו מאחור', 'בחצי השני של היום', 'כשהצללים התחילו להתארך', 'אחרי מנוחת הצהריים'] },
  { to: 19.5, said: ['לפנות ערב', 'כשהיום התקרר', 'לקראת ערב', 'כשהשמש התחילה לרדת', 'בשעה של אור זהוב', 'רגע לפני הערב', 'כשהאור נהיה רך'] },
  { to: 99, said: ['בערב', 'כשירד הערב', 'אחרי השקיעה', 'כשנדלקו הפנסים', 'בשעות הערב', 'כשהכיכר התחילה להשתתק', 'מאוחר בערב'] },
]
/** What everybody does now and then, on the spot or in the toilet and round it, and what is only fetched from home or put back
 *  there: seen, and nothing one tells. */
export const everyday = (w: Pick<World, 'rows'>, m: Move) =>
  ((o) => !!o && (!!o.here || !!o.tags?.some((q) => q === 'toilet' || q === 'wash') || (!!m.goal && o.by.every((q) => q === 'home'))))(byId(w.rows.offers, m.offer))
/** Since when, by the part of the day ("since noon"). */
const SINCE = ['לפנות בוקר', 'הבוקר', 'הבוקר', 'הצהריים', 'אחר הצהריים', 'הערב', 'הערב']
type Ends = { up: readonly string[]; bed: readonly string[] }
/** How a day begins and ends in each life: seven ways each, so that a week of one person has none twice. # is the name, & the hour. */
// prettier-ignore
const ENDS: Record<string, Ends> = {
  baker: {
    up: ['# {קם|קמה} ב&, לפני התרנגול.', 'ב&, כשכולם עוד ישנו, # כבר {היה|הייתה} על הרגליים.', '# {קם|קמה} ב&. הלחם לא אוהב לחכות.', 'ב& # כבר {לש|לשה}. השמש עוד לא שמעה על זה.',
      '# {קם|קמה} ב&, כי הבצק כבר קם קודם.', 'ב& נדלק האור הראשון בכיכר. של #, כמובן.', '# {פתח|פתחה} עיניים ב&, רגע לפני שהשעון העז לצלצל.'],
    bed: ['ב& כבר {ישן|ישנה}. מחר שוב לפני התרנגול.', 'ב& {נרדם|נרדמה} באמצע משפט. המשפט היה על לחם.', 'ב& {הלך|הלכה} לישון. בחלום היה קמח.', 'ב& {נכנס|נכנסה} למיטה עם ריח של קינמון.',
      'ב& כבר {חלם|חלמה}. כיכר לחם אחת קפצה מעל הגדר.', 'ב& {אמר|אמרה} לילה טוב לתנור, ואז לעצמ{ו|ה}.', 'ב& {נרדם|נרדמה}. מי שקם בארבע, לא מתווכח עם הכרית.'],
  },
  teacher: {
    up: ['# {קם|קמה} ב&, דקה לפני השעון המעורר.', 'ב& # כבר {היה|הייתה} ערנ{י|ית} לגמרי. התיק היה מוכן מאתמול.', '# {קם|קמה} ב&, וקודם כול {בדק|בדקה} מהחלון איזה יום יצא.', 'ב& # כבר {ישב|ישבה} עם תה ורשימה.',
      '# {קם|קמה} ב& ו{נתן|נתנה} לבוקר ציון טוב מאוד, בינתיים.', 'ב& # {התעורר|התעוררה} עם רעיון לשיעור.', '# {קם|קמה} ב&, בדיוק לפי התוכנית.'],
    bed: ['ב& {כיבה|כיבתה} את האור. היום הזה קיבל עשר.', 'ב& {הלך|הלכה} לישון. קודם עוד עמוד אחד.', 'ב& {סגר|סגרה} את היומן, ואחריו את האור.', 'ב& {הניח|הניחה} את הספר, עם סימנייה, כמו שצריך.',
      'ב& {נרדם|נרדמה} באמצע בדיקת מחברות. למחברת זה לא הפריע.', 'ב& {אמר|אמרה} לעצמ{ו|ה} שמחר ממשיכים, ו{כיבה|כיבתה} את האור.', 'ב& כבר {ישן|ישנה}. גם למורים יש שעת שינה.'],
  },
  knitter: {
    up: ['# {קם|קמה} ב& ו{חיפש|חיפשה} את המשקפיים. הם היו על הראש.', '# {קם|קמה} ב&. מי שסורג עד מאוחר, מרוויח את הבוקר.', '# {קם|קמה} ב&, קודם רגל אחת ואחר כך השנייה.', 'ב& # {פתח|פתחה} את התריס ו{אמר|אמרה} בוקר טוב לרחוב.',
      '# {קם|קמה} ב&, והברכיים הסכימו אחרי משא ומתן קצר.', 'ב& # כבר {חיפש|חיפשה} איפה נשאר כדור הצמר מאתמול.', '# {קם|קמה} ב&. הקומקום כבר ידע מה לעשות.'],
    bed: ['ב&, אחרי כולם, {הניח|הניחה} את המסרגות ו{הלך|הלכה} לישון.', 'ב& {הלך|הלכה} לישון. החתול כבר תפס את הכרית.', 'ב& {כיבה|כיבתה} את המנורה. עוד שורה אחת, ודי. טוב, שתיים.', 'ב& {ספר|ספרה} עיניים של סריגה במקום כבשים, ו{נרדם|נרדמה}.',
      'ב& {הלך|הלכה} לישון, עם גרבי צמר. ברור.', 'ב&, כשכל הכיכר כבר ישנה, {כיבה|כיבתה} את האור האחרון.', 'ב& {נרדם|נרדמה} בכורסה, ורק אחר כך {עבר|עברה} למיטה.'],
  },
  beekeeper: {
    up: ['# {קם|קמה} ב&, יחד עם השמש.', '# {קם|קמה} ב& ולא {מיהר|מיהרה} לשום מקום.', 'ב& # {פתח|פתחה} חלון ו{הקשיב|הקשיבה}. שקט. יופי.', '# {קם|קמה} ב& ו{שתה|שתתה} את הקפה מול החלון, בלי מילה.',
      'ב& # כבר {עמד|עמדה} בחוץ ו{הריח|הריחה} את האוויר.', '# {קם|קמה} ב&. הדבורים עוד נמנמו.', 'ב& # {התמתח|התמתחה} לאט, כמו שרק {הוא יודע|היא יודעת}.'],
    bed: ['ב& {הלך|הלכה} לישון. גם הכוורות השתתקו.', 'ב& כבר {ישן|ישנה}, בנחת, כמו שהיה כל היום.', 'ב& {כיבה|כיבתה} את האור. מחר יש עוד יום.', 'ב& {נרדם|נרדמה} עם זמזום שקט בראש.',
      'ב& {סגר|סגרה} את החלון. הלילה יסתדר לבד.', 'ב& {הלך|הלכה} לישון, לאט, כמו כל דבר.', 'ב& כבר {ישן|ישנה}. הפרחים יחכו למחר.'],
  },
  child: {
    up: ['# {קם|קמה} ב& ו{שאל|שאלה} למה כבר בוקר.', '# {קם|קמה} ב& ומיד {התחיל|התחילה} לדבר.', '# {קם|קמה} ב&, עם שיער לכל הכיוונים.', '# {קם|קמה} ב& ו{רץ|רצה} לבדוק אם הכיכר עוד שם.',
      'ב& # כבר {קפץ|קפצה} על המיטה. המיטה לא התלוננה.', '# {קם|קמה} ב& עם תוכנית גדולה ונעל אחת.', 'ב& # {התעורר|התעוררה} ו{רצה|רצתה} לדעת מה אוכלים.'],
    bed: ['ב& {הודיע|הודיעה} ש{הוא|היא} בכלל לא {עייף|עייפה}, ו{נרדם|נרדמה} מיד.', 'ב& כבר {ישן|ישנה}, עם גרב אחת.', 'ב& {נכנס|נכנסה} למיטה עם שלוש שאלות אחרונות. על השלישית כבר {ישן|ישנה}.', 'ב& {ביקש|ביקשה} עוד חמש דקות, ו{נרדם|נרדמה} אחרי שתיים.',
      'ב& {נרדם|נרדמה} באמצע המילה "למה".', 'ב& כבר {ישן|ישנה}, עם הדובי ועם כדור מתחת לשמיכה.', 'ב& {אמר|אמרה} לילה טוב לירח, לכוכבים, ולכל אחד מהם בנפרד.'],
  },
}
// prettier-ignore
const PLAIN: Ends = {
  up: ['# {קם|קמה} ב&.', 'ב& # כבר {היה|הייתה} על הרגליים.', '# {התעורר|התעוררה} ב&.', 'ב& התחיל היום של #.', '# {פתח|פתחה} עיניים ב&.', 'ב& # {קם|קמה} ליום חדש.', '# {יצא|יצאה} מהמיטה ב&.'],
  bed: ['ב& {הלך|הלכה} לישון.', 'ב& כבר {ישן|ישנה}.', 'ב& {כיבה|כיבתה} את האור.', 'ב& נגמר היום.', 'ב& {נרדם|נרדמה}.', 'ב& {נכנס|נכנסה} למיטה.', 'ב& {אמר|אמרה} לילה טוב.'],
}
const HOURS = ['שתים־עשרה', 'אחת', 'שתיים', 'שלוש', 'ארבע', 'חמש', 'שש', 'שבע', 'שמונה', 'תשע', 'עשר', 'אחת־עשרה']

/** The hour, as it is said: to the half. */
export function hourSaid(t: number): string {
  // (midnight has a name of its own)
  const half = Math.round((((t % DAY) + DAY) % DAY) / (HOUR / 2))
  if (half % 48 === 0) return 'חצות'
  return HOURS[Math.floor(half / 2) % 12] + (half % 2 ? ' וחצי' : '')
}
/** With whom, when they were named just before. */
const HIM = { עם: 'איתו', ל: 'לו', מ: 'ממנו', את: 'אותו' }
const HER = { עם: 'איתה', ל: 'לה', מ: 'ממנה', את: 'אותה' }
/** A row's words of one person: {of him|of her}, @ where, [עם] [ל] [מ] [את] before names (`them`: instead of a name). */
export function said(text: string, she: boolean, names: readonly string[] = [], where = '', them?: Readonly<Record<string, string>>): string {
  const list = (each: string) => names.map((n, k) => (k === 0 ? '' : k === names.length - 1 ? ' ו' : ', ') + each + n).join('')
  return text
    .replace(/\{([^|}]*)\|([^}]*)\}/g, (_, he: string, her: string) => (she ? her : he))
    .replace(/\[(ל|מ)\]/g, (_, by: string) => them?.[by] ?? list(by))
    .replace(/\[(עם|את)\]/g, (_, by: string) => them?.[by] ?? `${by} ${list('')}`)
    .replace(/,? @/g, (at) => (where ? at.replace('@', where) : ''))
}
const she = (p: Person) => !!p.she
const calls = (p: Person) => {
  const life = byId(LIVES, p.life)
  // (a trade is said with the name; the hours of anybody are none)
  const label = life?.things.length ? life.label : ''
  return p.kid || !label || p.name.includes(label) ? p.name : `${p.name} ה${label}`
}
const nameOf = (w: Pick<World, 'people'>, id: string) => byId(w.people, id)?.name ?? id
/** A number that is always the same for a name: so that what turns with the days does not turn for all at once. */
const own = (name: string) => Array.from(name).reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7)
const ownOf = own
const turnOf = <T>(l: readonly T[], day: number, name: string): T => l[(day + own(name)) % l.length]

/** What happened, as this one tells it: to them, or (`whom`) to another: only that it was, or, when they were in its scene
 *  with that one (`joined`), what they did there; null when there is nothing to tell of it. */
const happens = (id: string, p: Person, whom?: string, joined = false): string | null => {
  const words = EVENT_WORDS.get(id)!
  // (what happened to all alike has no words for the others: each tells it as their own)
  if (whom !== undefined && words.others !== undefined) {
    const text = (joined && words.joined) || words.others
    return text ? said(text, she(p)).replace('$', whom) : null
  }
  return said(words.by?.[p.life] ?? words.any, she(p)).replace('#', p.name)
}
const ended = (text: string) => (/[.!?"]$/.test(text) ? text : `${text}.`)
/** What is said in a scene. A move of the writer carries what its one says this time (`sign.line`; '' for nothing: each line
 *  is said once in a week or so), shown as its sign, so nothing more is said in turn. A move that says nothing of it (made
 *  by hand): one line after another from some place in the scene's list, none twice before all were. */
export const heard = (n: number, scene: Scene, m: Move, k = 0): string | null | undefined => {
  if (m.sign?.line !== undefined) return null
  const l = scene.lines ?? []
  return l[
    (Math.floor(
      dice(n)
        .of(scene.id)
        .of(Math.round(starts(m)))() * l.length,
    ) +
      k) %
      l.length
  ]
}
/** From when it is done: they are there, and all the others too. */
const starts = (m: Move) => Math.max(arrives(m), m.since ?? 0)

/** Why they do it, after "כי": of what they like, what they need, and the hour. (Never of a body: what somebody weighs is no
 *  reason that is said.) */
// prettier-ignore
const LIKES: Record<string, string> = {
  tv: '{הוא אוהב|היא אוהבת} טלוויזיה', food: '{הוא אוהב|היא אוהבת} אוכל טוב', cook: '{הוא אוהב|היא אוהבת} לבשל', drink: '{הוא אוהב|היא אוהבת} משהו לשתות', sport: '{הוא אוהב|היא אוהבת} לזוז',
  looks: 'חשוב {לו|לה} להיראות טוב', music: '{הוא אוהב|היא אוהבת} מוזיקה', dance: '{הוא אוהב|היא אוהבת} לרקוד', read: '{הוא אוהב|היא אוהבת} לקרוא ולכתוב', art: '{הוא אוהב|היא אוהבת} ליצור',
  garden: '{הוא אוהב|היא אוהבת} גינה', animals: '{הוא אוהב|היא אוהבת} חיות', fix: '{הוא אוהב|היא אוהבת} לתקן', clean: '{הוא אוהב|היא אוהבת} סדר וניקיון', friends: '{הוא אוהב|היא אוהבת} חברה',
  love: '{הוא אוהב|היא אוהבת} להראות חיבה', rest: '{הוא אוהב|היא אוהבת} לנוח', nature: '{הוא אוהב|היא אוהבת} טבע ושמיים', phone: 'קשה {לו|לה} בלי הטלפון', play: '{הוא אוהב|היא אוהבת} לשחק',
  work: '{הוא אוהב|היא אוהבת} לעבוד', smoke: '{הוא מעשן|היא מעשנת}', tipsy: '{הוא אוהב|היא אוהבת} כוסית', wild: '{הוא אוהב|היא אוהבת} שטויות',
}
// prettier-ignore
const NEEDED: Record<Need, string> = { sleep: '{הוא עייף|היא עייפה}', food: '{הוא רעב|היא רעבה}', rest: '{הוא עייף|היא עייפה}', fun: 'בא {לו|לה} קצת כיף', talk: 'בא {לו|לה} חברה', work: 'מישהו צריך לעשות את זה' }
// prettier-ignore
const TIMELY: Record<Need, string> = { sleep: 'זו שעת השינה', food: 'זו שעת ארוחה', rest: 'זו שעת מנוחה', fun: 'זה הזמן לכיף', talk: 'זו השעה לפגוש אנשים', work: 'זה זמן עבודה' }
const EVERYONE: Record<string, string> = { toilet: '{הוא צריך|היא צריכה} לשירותים', wash: 'אחרי השירותים שוטפים ידיים' }
/** Why somebody does what they do, with its "כי", or what it is for, with its "כדי"; null when it is not told (they have no tags
 *  and no purpose, or only stand there). */
export function reason(m: Move, p: Person, w: Pick<World, 'people'> & { rows?: Rows }, s?: State): string | null {
  const goal = byId(w.rows?.goals ?? [], m.goal?.id)
  if (goal) return goal.because
  const { by, of = '' } = m.because ?? {}
  if (!by) return null
  const event = () => {
    // (what they asked for and were given: that is why)
    if (byId(w.rows?.events ?? [], of)?.asks) return 'עזרת'
    return s?.notes.findLast((n) => n.did === of && n.t <= m.from)?.why ?? 'קרה משהו מיוחד'
  }
  const words: Record<NonNullable<Move['because']>['by'], () => string> = {
    tag: () => LIKES[of],
    need: () => NEEDED[of as Need],
    // (a child's work is school)
    hours: () => (of === 'work' && p.age !== undefined && p.age < 18 ? 'זה זמן לימודים' : TIMELY[of as Need]),
    care: () => 'זה היה מוזנח',
    everyone: () => EVERYONE[of] ?? 'זה קורה לכולם',
    rare: () => 'פתאום בא {לו|לה}',
    rain: () => 'יורד גשם',
    event,
    goal: () => 'יש {לו|לה} תוכנית',
  }
  return `כי ${said(words[by](), she(p))}`
}
/** What a tap shows: what they are doing and why, and something to it. With the world and what was written, what happened to them today
 *  until `t`. */
export function line(m: Move, p: Person, w: Pick<World, 'people'> & { rows?: Rows } = { people: PEOPLE }, s?: State, t = m.to): string {
  const words = OFFER_WORDS.get(m.offer ?? '') ?? SCENE_WORDS.get(m.scene ?? '')
  const names = (m.with ?? []).map((id) => nameOf(w, id))
  const now = words ? said(words.now, she(p), names) : said(m.why, she(p))
  const day = Math.floor(m.from / DAY)
  const event = s?.notes.findLast((n) => n.who === p.id && n.t <= t && Math.floor(n.t / DAY) === day && EVENT_WORDS.has(n.did))
  const aside = words?.asides?.length ? said(words.asides[Math.floor(m.from) % words.asides.length], she(p)) : m.sign?.line && `"${m.sign.line}"`
  const told = event && happens(event.did, p, event.with === undefined ? undefined : nameOf(w, event.with))
  const more = told ? ended(told) : aside && ended(aside)
  const why = reason(m, p, w, s)
  return `${calls(p)} ${now}${why ? `, ${why}` : ''}.${more ? ` ${more}` : ''}`
}

/** Something they did in one part of the day, all its times together. */
type Did = { id: string; t: number; worth: number; with: readonly string[]; text: (again: boolean, named: boolean) => string; aside?: string; where?: string }
/** Two things as one sentence. Where one of them has its own comma, no bare "and". */
const JOINS: readonly ((a: string, b: string) => string)[] = [
  (a, b) => `${a}, ואחר כך ${b}`,
  (a, b) => (a.includes(',') || b.includes(',') ? `${a}, ואז ${b}` : `${a} ו${b}`),
  (a, b) => `${a}. אחר כך ${b}`,
  (a, b) => `${a}, ואז ${b}`,
]
// prettier-ignore
const COMPANY = ['הכי הרבה זמן {היה|הייתה} היום [עם].', 'מי שחיפש {אותו|אותה} היום, מצא {אותו|אותה} כמעט תמיד [עם].', 'היום הזה היה בעיקר [עם].', 'ואם שואלים עם מי {היה|הייתה} רוב היום: [עם], כמובן.',
  'רוב השעות של היום עברו [עם], ואף אחת לא התבזבזה.', 'היום הזה נרשם ביומן כיום [עם].', 'בלי לתכנן, יצא שרוב היום עבר [עם].']
// prettier-ignore
const ALONE = ['כל היום {היה|הייתה} לבד, וזה היה בסדר גמור.', 'יום של שקט: רק {הוא|היא} והמחשבות.', 'היום לא יצא {לו|לה} לדבר עם אף אחד, אז {דיבר|דיברה} קצת עם העננים.', 'אף אחד לא הצטרף היום, וגם ככה היה נעים.',
  'יום לבד. לפעמים זה בדיוק מה שצריך.', 'היום החברה הכי טובה {שלו|שלה} הייתה הכיכר עצמה.', 'בלי חברה היום, אבל עם הרבה אוויר.']
/** A thing by its spot: its name, and which of the four ways words go with it (he, she, they, they of women). */
// prettier-ignore
const THINGS: Partial<Record<Sort, readonly [string, 0 | 1 | 2 | 3]>> = {
  step: ['הכניסה', 1], wall: ['הקיר', 0], seat: ['הספסל', 0], table: ['השולחן', 0], rock: ['האבן', 1], well: ['הבאר', 1], pots: ['העציצים', 2], bed: ['הערוגה', 1], stall: ['הדוכן', 0], counter: ['הדוכן', 0],
  crates: ['הארגזים', 2], board: ['הלוח', 0], tree: ['העץ', 0], trunk: ['העץ', 0], beside: ['הספסל', 0], flowers: ['הפרחים', 2], pond: ['הבריכה', 1], hives: ['הכוורות', 3], wood: ['ערימת העצים', 1], animals: ['הלול', 0], lamp: ['הפנס', 0], square: ['הכיכר', 1], grass: ['הדשא', 0],
  ...({ door: ['הדלת', 1], fence: ['הגדר', 1], bikes: ['האופניים', 2], statue: ['הפסל', 0], arch: ['הקשת', 1], line: ['חבל הכביסה', 0], oven: ['התנור', 0], fire: ['המדורה', 1], play: ['מגרש המשחקים', 0], heap: ['הערימה', 1], easel: ['כן הציור', 0] } as Partial<Record<Sort, readonly [string, 0 | 1 | 2 | 3]>>),
}
const THING: readonly [string, 0 | 1 | 2 | 3] = ['המקום', 0]
/** Words about a thing: % is its name, <he|she|they|they of women> go with it. */
const ofThing = (text: string, [name, k]: readonly [string, number]) => text.replace(/<([^|>]*)\|([^|>]*)\|([^|>]*)\|([^>]*)>/g, (_, ...l: string[]) => l[k]).replace('%', name)
/** What is seen of a thing once somebody looked after it. & is since when; the one who did it is {he|she}. */
// prettier-ignore
const CARED = [
  '% <עומד|עומדת|עומדים|עומדות> יפה מאז &, {בזכותו|בזכותה}.',
  'מאז & % <נראה|נראית|נראים|נראות> כמו <חדש|חדשה|חדשים|חדשות>. {הוא דאג|היא דאגה} לזה.',
  'מי שעובר ליד % מאז &, רואה מיד את היד {שלו|שלה}.',
  '% <קיבל|קיבלה|קיבלו|קיבלו> {ממנו|ממנה} יחס חם, ומאז & <הוא מחזיר|היא מחזירה|הם מחזירים|הן מחזירות> חיוך.',
  'מאז & אין מה להעיר על %: {הוא עבר|היא עברה} שם, ורואים.',
  'אם % <מרגיש|מרגישה|מרגישים|מרגישות> טוב יותר מאז &, זה {בגללו|בגללה}.',
  '% <זכה|זכתה|זכו|זכו> לטיפול {ממנו|ממנה}, ומאז & <הוא|היא|הם|הן> הגאווה של המקום.',
]
/** The day after the player answered their wish. */
// prettier-ignore
const REMEMBERS = [
  'עוד {סיפר|סיפרה} לכולם איך עזרת {לו|לה} אתמול.', 'את העזרה שלך מאתמול {הוא|היא} לא {שכח|שכחה}. וגם לא {ישכח|תשכח}.', 'מאז אתמול {הוא|היא} {מחייך|מחייכת} בכל פעם שעוברים ליד השער שלך.',
  'על אתמול {אמר|אמרה} רק: טוב שיש שכנים.', 'התודה מאתמול עוד לא נגמרה: {הוא|היא} {נופף|נופפה} לך מרחוק.', 'הסיפור מאתמול, זה שעליך, כבר הגיע לכל הכיכר. {הוא דאג|היא דאגה} לזה.',
  'גם היום {הזכיר|הזכירה} את אתמול, ואותך, במילה טובה.',
]
/** How much one must have done for a thing for it to be told (of its neglect, 0 to 1). */
const WORTH = 0.25
const STOPPED = '{עצר|עצרה} באמצע הדרך לדבר איתך.'
const RAINED = 'ירד גשם, ו{הוא|היא} {חיכה|חיכתה} בבית שיעבור.'
const TIMES = ['', '', 'שתי', 'שלוש', 'ארבע', 'חמש', 'שש', 'שבע', 'שמונה']

/** The day of one of them, in about eight lines; none once the day before it is let go (half a day after it ended): it would be
 *  told otherwise than it was. Whoever wants to read old days keeps the lines. */
export function tell(w: World, s: State, who: string, day: number): string[] {
  const p = byId(w.people, who)
  const all = s.lists[who]
  if (!p || !all?.length || all[0].from > Math.max(0, day - 1) * DAY) return []
  const own = <T>(l: readonly T[], name = ''): T => turnOf(l, day, who + name)
  const night = (m: Move) => m.offer === 'sleep' && m.to - arrives(m) > 2 * HOUR
  const partOf = (t: number) => PARTS.findIndex((q) => (t - day * DAY) / HOUR < q.to)

  // from getting up to going to bed (a little after midnight is still that day)
  const l = all.filter((m) => m.to > day * DAY && m.from < (day + 1) * DAY + 2 * HOUR)
  // (the day begins when the night's sleep ends: what came before it, a little past midnight, was yesterday's)
  const slept = l.findIndex((m) => night(m) && m.from < day * DAY + 6 * HOUR)
  const first = l.findIndex((m, k) => k > slept && !night(m))
  if (first < 0) return []
  const last = l.findIndex((m, k) => k > first && night(m))
  const up = l.slice(first, last < 0 ? undefined : last).filter((m) => last >= 0 || m.from < (day + 1) * DAY)
  // (what was cut before it began was not done)
  const done = up.filter((m) => (m.offer || m.scene) && m.to - starts(m) > 3 && !everyday(w, m))
  const yesterday = new Set(all.filter((m) => m.from >= (day - 1) * DAY && m.from < day * DAY).map((m) => m.offer ?? m.scene))

  // ── what they did, by the parts of the day: the two things most worth telling of each ──
  const before = new Map<string, Set<string>>()
  const parts = PARTS.flatMap((part, k) => {
    const here = done.filter((m) => partOf(starts(m)) === k)
    const did = [...new Set(here.map((m) => (m.offer ?? m.scene)!))].flatMap((id) => {
      const ms = here.filter((m) => (m.offer ?? m.scene) === id)
      const one = didOf(w, p, id, ms, before.get(id))
      before.set(id, new Set([...(before.get(id) ?? []), ...ms.flatMap((m) => m.with ?? [])]))
      if (one && yesterday.size && !yesterday.has(id)) one.worth += 15
      return one ?? []
    })
    const [top, ...rest] = did.toSorted((a, b) => b.worth - a.worth)
    // (not two that begin with one word: sold bread, and sold bread)
    const verb = (q: Did) => q.text(false, false).split(' ')[0]
    const best = top ? [top, ...rest.filter((q) => verb(q) !== verb(top)).slice(0, 1)] : []
    return best.length ? [{ part, k, worth: best.reduce((n, q) => n + q.worth, 0), best: best.toSorted((a, b) => a.t - b.t) }] : []
  })
  // ── what was unlike other days: what happened, a wish and how it ended, the player, the rain ──
  /** the hour's name, another way than what was done then has: `k` apart */
  const hour = (t: number, k: number) => PARTS[Math.max(0, partOf(t))].said[(day + ownOf(who) + k) % 7]
  const today = s.notes.filter((n) => n.who === who && Math.floor(n.t / DAY) === day)
  const more: { t: number; text: string }[] = []
  for (const n of today) {
    const event = EVENT_WORDS.get(n.did)
    // (what one did at it is told only of one who was in its scene with whom it happened to)
    const scenes = byId(w.rows.events, n.did)?.brings.map((q) => q.scene)
    const joined = n.with !== undefined && done.some((m) => m.scene && scenes?.includes(m.scene) && m.with?.includes(n.with!) && starts(m) >= n.t)
    const told = event && happens(n.did, p, n.with === undefined ? undefined : nameOf(w, n.with), joined)
    if (!event || !told) continue
    // (a wish: how it ended, once the day has)
    const wish = !!byId(w.rows.events, n.did)?.asks
    const how = today.some((q) => q.did === 'give' && q.t >= n.t) ? event.given : last >= 0 ? event.passed : undefined
    more.push({ t: wish ? n.t - DAY : n.t, text: `${hour(n.t, 3)} ${ended(told)}${how ? ` ${ended(said(how, she(p)))}` : ''}` })
  }
  // (most worth telling first: a wish, then what came first; two of them at most)
  const events = more.toSorted((a, b) => a.t - b.t).slice(0, 2).map((q) => ({ ...q, t: q.t < day * DAY ? q.t + DAY : q.t })) // prettier-ignore
  // what they looked after, and what is seen of it since
  // (the most they did for one thing that day, when it is something; and not of the thing that was told of yesterday)
  const most = (of: number) =>
    deeds(w, s, of * DAY, (of + 1) * DAY + 2 * HOUR)
      .filter((q) => q.who === who && q.offer && q.by <= -WORTH)
      .reduce<ReturnType<typeof deeds>[number] | null>((a, b) => (a && a.by <= b.by ? a : b), null)
  const deed = [most(day)].find((q) => q && q.thing !== most(day - 1)?.thing)
  const care = deed && { t: deed.t + 1, text: said(ofThing(own(CARED), THINGS[byId(w.sites, deed.site)?.sort ?? 'home'] ?? THING), she(p)).replace('&', SINCE[Math.max(0, partOf(deed.t))]) }
  // what the player did for them yesterday is still talked of
  const helped = s.notes.some((n) => n.who === who && n.did === 'give' && Math.floor(n.t / DAY) === day - 1)
  const memory = helped && { t: l[first].from + 1, text: said(own(REMEMBERS), she(p)) }
  const stop = up.find((m) => !m.offer && !m.scene && m.why.includes('איתך'))
  const wet = !today.some((n) => n.did === 'first-drops') && up.find((m) => m.sign?.picture === 'rain')
  const sum = own([often(done, p, day), company(w, done, p, day), ''].filter((q, k, m) => q || (k === 2 && !m[0] && !m[1])))
  // (in the order they are worth: with the morning and the night, nine lines at most, and three parts of the day at least)
  const extra: { t: number; text: string }[] = [
    ...events.slice(0, 1),
    ...(care ? [care] : []),
    ...(memory ? [memory] : []),
    ...(sum ? [{ t: Infinity, text: sum }] : []),
    ...events.slice(1),
    ...(stop ? [{ t: stop.from, text: `${hour(stop.from, 5)} ${said(STOPPED, she(p))}` }] : []),
    ...(wet ? [{ t: wet.from, text: `${hour(wet.from, 1)} ${said(RAINED, she(p))}` }] : []),
  ].slice(0, 4)

  const kept = new Set(parts.toSorted((a, b) => b.worth - a.worth).slice(0, 7 - extra.length))
  const out: { t: number; text: string }[] = [...extra]
  // (where it was is said once a day, and a thing by one name)
  const places = new Set<string>()
  const things = new Set<string>()
  const winks = new Set<string>()
  const words = (q: Did, k: number, l: readonly Did[]) => {
    const was = l[k - 1]?.with
    const text = q.text(things.has(q.id), was?.length === 1 && q.with.length === 1 && was[0] === q.with[0])
    const at = q.where && !places.has(q.where) ? q.where : ''
    if (text.includes('@')) places.add(at)
    things.add(q.id)
    return text.replace(/,? @/, (a) => (at ? a.replace('@', at) : ''))
  }
  for (const [k, { part, best }] of parts.filter((q) => kept.has(q)).entries()) {
    const [a, b] = best.map(words)
    const when = own(part.said)
    const end = best.at(-1)!
    // (every second time, and none twice a day)
    const aside = end.aside && !winks.has(end.aside) && own([true, false], end.id) ? end.aside : ''
    winks.add(aside)
    const text = b ? `${when} ${own(JOINS.map((_, i) => JOINS[(i + k) % JOINS.length]))(a, b)}` : a.includes(',') || k % 2 ? `${when} ${a}` : `${a} ${when}`
    out.push({ t: best[0].t, text: `${text}.${aside ? ` ${ended(aside)}` : ''}` })
  }
  out.sort((a, b) => a.t - b.t)

  const end = (words: readonly string[], t: number) => said(own(words), she(p)).replace('#', calls(p)).replace('&', hourSaid(t))
  return [end(ends(p).up, l[first].from), ...out.map((q) => q.text), ...(last < 0 ? [] : [end(ends(p).bed, arrives(l[last]))])]
}
const ends = (p: Person) => ENDS[p.life] ?? PLAIN
/** What one did again and again that day. */
function often(done: readonly Move[], p: Person, day: number): string {
  const times = new Map<string, number>()
  for (const m of done) if (m.offer && m.offer !== 'eat') times.set(m.offer, (times.get(m.offer) ?? 0) + 1)
  const [id, n] = [...times].reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0])
  const words = OFFER_WORDS.get(id)
  if (n < 3 || !words) return ''
  const [many, did] = [`${TIMES[n] ?? 'המון'} פעמים`, said(words.did, she(p))]
  // prettier-ignore
  return turnOf([`ובסך הכול, ${many} היום ${did}.`, `${did} ${many} היום, כי פעם אחת זה לא מספיק.`, `${many} היום ${did}. לא שמישהו סופר.`, `${many} היום ${did}, ובכל פעם כאילו זו הראשונה.`,
    `${did} ${many} היום. יש ימים כאלה.`, `ואם סופרים: ${many} היום ${did}.`, `${many} היום ${did}, והיד עוד לא התעייפה.`], day, p.id)
}
/** With whom they were most, when one stands out. */
function company(w: World, done: readonly Move[], p: Person, day: number): string {
  const secs = new Map<string, number>()
  for (const m of done) for (const id of m.with ?? []) secs.set(id, (secs.get(id) ?? 0) + m.to - starts(m))
  const [a, b] = [...secs].toSorted((x, y) => y[1] - x[1])
  if (!a) return said(turnOf(ALONE, day, p.id), she(p))
  if (a[1] < 60 || (b && a[1] < b[1] * 1.3)) return ''
  const with_ = turnOf(COMPANY, day, p.id)
  return said(with_, she(p), [nameOf(w, a[0])])
}
/** One thing done in one part of the day. `before`: with whom it was done earlier (none: it was not). */
function didOf(w: World, p: Person, id: string, ms: readonly Move[], before: ReadonlySet<string> | undefined): Did | null {
  const m = ms[0]
  const t = starts(m)
  const secs = ms.reduce((n, q) => n + q.to - starts(q), 0)
  const where = WHERE[byId(w.sites, m.site)?.sort ?? 'home']
  /** one of what may be added: another one another day, and not the same for two people */
  const one = (l: readonly string[]) => (l.length ? said(l[(Math.floor(t / DAY) + own(id) + w.people.indexOf(p)) % l.length], she(p)) : undefined)
  const scene = byId(w.rows.scenes, m.scene)
  if (scene) {
    const words = SCENE_WORDS.get(id)
    const others = [...new Set(ms.flatMap((q) => q.with ?? []))]
    // (with the same ones again: told once a day)
    if (before && others.every((o) => before.has(o))) return null
    const role = Math.max(
      0,
      scene.roles.findIndex((r) => r.act === m.act),
    )
    const text = words?.parts[role] ?? `{היה|הייתה} [עם]: ${scene.why}`
    // (what they said in it, when they said something)
    const quote = ms.find((q) => q.sign?.line)?.sign?.line ?? heard(w.n, scene, m)
    const names = others.map((o) => nameOf(w, o))
    const them = byId(w.people, others[0])?.she ? HER : HIM
    return {
      id,
      t,
      where,
      with: others,
      // (one more at the same thing: "with Rina too")
      text: (again, named) => said(again ? text.replace('[', 'גם [') : text, she(p), names, '@', named ? them : undefined),
      aside: one([...(words?.asides ?? []), ...(quote ? [`"${quote}"`] : [])]),
      worth: id === 'greet' ? 10 : (before ? 25 : 45) + secs / 4,
    }
  }
  const words = OFFER_WORDS.get(id)
  const offer = byId(w.rows.offers, m.offer)
  if (before && !(offer?.life && secs > 60)) return null
  const text = said(words?.did ?? offer?.why ?? m.why, she(p), [], '@')
  const worth = before ? 20 : (offer?.life ? 40 : 20) + Math.min(30, secs / 4) - (id === 'eat' ? 15 : 0)
  return { id, t, where, with: [], text: (again) => (again ? `שוב ${text}` : text), aside: one(words?.asides ?? []), worth }
}

/** How many days back the place is told of: as far as is still written, a week at most. */
const BACK = 7
/** The place over the last days, in three or four lines: what was looked after and by whom, what waits for somebody, who was
 *  most with whom, and what came of the wishes. Until the end of `day`, or as far as is written. */
export function week(w: World, s: State, day: number): string[] {
  const to = Math.min(s.until, (day + 1) * DAY)
  const from = Math.max((day + 1 - BACK) * DAY, ...Object.values(s.lists).map((l) => l[0]?.from ?? 0))
  if (to <= from) return []
  const out: string[] = []
  const top = <K>(m: Map<K, number>) => [...m].reduce<[K, number] | null>((a, b) => (a && a[1] >= b[1] ? a : b), null)
  const count = <K>(l: readonly K[]) => l.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<K, number>())
  /** how a thing is called: a house by itself, anything else by its first spot */
  const called = (thing: string) => (/^house\d/.test(thing) ? (['הבית', 0] as const) : (THINGS[w.sites.find((q) => !INSIDE.has(q.sort) && thingOf(q) === thing)?.sort ?? 'home'] ?? THING))
  const to_ = (name: string) => `ל${name.replace(/^ה/, '')}`

  // what was looked after, and who did most of it
  const did = deeds(w, s, from, to).filter((q) => q.offer && q.who)
  const [thing, who] = [top(count(did.map((q) => q.thing))), top(count(did.map((q) => q.who!)))]
  const best = byId(w.people, who?.[0])
  if (thing && best) out.push(`בימים האחרונים דאגו כאן בעיקר ${to_(called(thing[0])[0])}. ${said('מי ש{דאג|דאגה} למקום יותר מכולם', she(best))}: ${best.name}.`)
  else out.push('בימים האחרונים אף אחד לא נגע במטאטא. המקום מחכה בסבלנות.')

  // what waits for somebody
  const worst = Object.entries(caresOf(w, s, to)).reduce<[string, number] | null>((a, b) => (a && a[1] >= b[1] ? a : b), null)
  if (worst && worst[1] >= 0.5) out.push(ofThing('% כבר <מחכה|מחכה|מחכים|מחכות> הרבה זמן למישהו עם ידיים טובות.', called(worst[0])))
  else if (worst && worst[1] >= 0.25) out.push(ofThing('% <צריך|צריכה|צריכים|צריכות> בקרוב קצת יחס.', called(worst[0])))
  else out.push('כל השאר מטופח, ואין על מה להתלונן.')

  // who was most with whom
  const secs = new Map<string, number>()
  for (const p of w.people)
    for (const m of s.lists[p.id] ?? []) {
      if (m.to <= from || m.from >= to) continue
      for (const o of m.with ?? []) if (p.id < o) secs.set(`${p.id}|${o}`, (secs.get(`${p.id}|${o}`) ?? 0) + m.to - starts(m))
    }
  const pair = top(secs)
  if (pair && pair[1] > 60) {
    const [a, b] = pair[0].split('|').map((id) => nameOf(w, id))
    out.push(`${a} ו${b} בילו יחד יותר מכל שני שכנים אחרים.`)
  } else out.push('כל אחד היה עסוק בשלו, ואף אחד לא נעלב.')

  // the wishes, and what the player did about them
  const notes = s.notes.filter((n) => n.t >= from && n.t < to)
  const [asked, given] = [notes.filter((n) => byId(w.rows.events, n.did)?.asks).length, notes.filter((n) => n.did === 'give').length]
  if (given) out.push(given === 1 ? 'משאלה אחת התגשמה בזכותך.' : `${TIMES[given] ?? 'הרבה'} משאלות התגשמו בזכותך.`)
  else if (asked) out.push('היו משאלות שחיכו לך. הן לא נעלבו.')
  return out
}
