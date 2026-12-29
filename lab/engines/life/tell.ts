import { dice } from '../base/dice'
import { EVENT_WORDS } from './events'
import { LIVES, PEOPLE } from './lives'
import { OFFER_WORDS } from './offers'
import { arrives } from './read'
import { DAY, HOUR, byId, type Move, type Person, type Scene, type Sort, type State, type World } from './rows'
import { SCENE_WORDS } from './scenes'

// A day in words, as one would tell it at supper: when they got up, what they did and with whom, what was unlike other days,
// and how it ended. It reads what was written (moves and notes) and adds nothing that did not happen: only the asides of the
// rows, which are a wink. Small acts of one part of the day are one sentence; what is least worth telling is left out.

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
  pond: 'על שפת הבריכה',
  hives: 'ליד הכוורות',
  animals: 'ליד החיות',
  lamp: 'בצד הדרך',
  square: 'באמצע הכיכר',
  grass: 'בחוץ',
}
/** The parts of a day: until which hour, and how each is called (another one the next day). */
const PARTS: readonly { to: number; said: readonly string[] }[] = [
  { to: 6, said: ['לפני הזריחה', 'כשעוד היה חושך'] },
  { to: 9.5, said: ['בבוקר', 'בשעות הבוקר'] },
  { to: 12, said: ['לקראת הצהריים', 'בהמשך הבוקר'] },
  { to: 14, said: ['בצהריים', 'בשעת הצהריים'] },
  { to: 17, said: ['אחרי הצהריים', 'אחר הצהריים'] },
  { to: 19.5, said: ['לפנות ערב', 'כשהיום התקרר'] },
  { to: 99, said: ['בערב', 'כשירד הערב'] },
]
type Ends = { up: readonly string[]; bed: readonly string[] }
/** How a day begins and ends in each life. # is the name, & the hour. */
const ENDS: Record<string, Ends> = {
  baker: {
    up: ['# {קם|קמה} ב&, לפני התרנגול.', 'ב&, כשכולם עוד ישנו, # כבר {היה|הייתה} על הרגליים.', '# {קם|קמה} ב&. הלחם לא אוהב לחכות.'],
    bed: ['ב& כבר {ישן|ישנה}. מחר שוב לפני התרנגול.', 'ב& {נרדם|נרדמה} באמצע משפט. המשפט היה על לחם.', 'ב& {הלך|הלכה} לישון. בחלום היה קמח.'],
  },
  teacher: {
    up: ['# {קם|קמה} ב&, דקה לפני השעון המעורר.', 'ב& # כבר {היה|הייתה} ערנ{י|ית} לגמרי. התיק היה מוכן מאתמול.', '# {קם|קמה} ב&, וקודם כול {בדק|בדקה} מהחלון איזה יום יצא.'],
    bed: ['ב& {כיבה|כיבתה} את האור. היום הזה קיבל עשר.', 'ב& {הלך|הלכה} לישון. קודם עוד עמוד אחד.', 'ב& {סגר|סגרה} את היומן, ואחריו את האור.'],
  },
  knitter: {
    up: ['# {קם|קמה} ב& ו{חיפש|חיפשה} את המשקפיים. הם היו על הראש.', '# {קם|קמה} ב&. מי שסורג עד מאוחר, מרוויח את הבוקר.', '# {קם|קמה} ב&, קודם רגל אחת ואחר כך השנייה.'],
    bed: ['ב&, אחרי כולם, {הניח|הניחה} את המסרגות ו{הלך|הלכה} לישון.', 'ב& {הלך|הלכה} לישון. החתול כבר תפס את הכרית.', 'ב& {כיבה|כיבתה} את המנורה. עוד שורה אחת, ודי. טוב, שתיים.'],
  },
  beekeeper: {
    up: ['# {קם|קמה} ב&, יחד עם השמש.', '# {קם|קמה} ב& ולא {מיהר|מיהרה} לשום מקום.', 'ב& # {פתח|פתחה} חלון ו{הקשיב|הקשיבה}. שקט. יופי.'],
    bed: ['ב& {הלך|הלכה} לישון. גם הכוורות השתתקו.', 'ב& כבר {ישן|ישנה}, בנחת, כמו שהיה כל היום.', 'ב& {כיבה|כיבתה} את האור. מחר יש עוד יום.'],
  },
  child: {
    up: ['# {קם|קמה} ב& ו{שאל|שאלה} למה כבר בוקר.', '# {קם|קמה} ב& ומיד {התחיל|התחילה} לדבר.', '# {קם|קמה} ב&, עם שיער לכל הכיוונים.'],
    bed: ['ב& {הודיע|הודיעה} ש{הוא|היא} בכלל לא {עייף|עייפה}, ו{נרדם|נרדמה} מיד.', 'ב& כבר {ישן|ישנה}, עם גרב אחת.', 'ב& {נכנס|נכנסה} למיטה עם שלוש שאלות אחרונות. על השלישית כבר {ישן|ישנה}.'],
  },
}
const PLAIN: Ends = { up: ['# {קם|קמה} ב&.'], bed: ['ב& {הלך|הלכה} לישון.'] }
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
  const label = byId(LIVES, p.life)?.label
  return p.kid || !label || p.name.includes(label) ? p.name : `${p.name} ה${label}`
}
const nameOf = (w: Pick<World, 'people'>, id: string) => byId(w.people, id)?.name ?? id
/** A number that is always the same for a name: so that what turns with the days does not turn for all at once. */
const own = (name: string) => Array.from(name).reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7)
const turnOf = <T>(l: readonly T[], day: number, name: string): T => l[(day + own(name)) % l.length]

/** What happened, as this one tells it. */
const happened = (id: string, p: Person) => {
  const words = EVENT_WORDS.get(id)!
  return `${said(words.by?.[p.life] ?? words.any, she(p)).replace('#', p.name)}.`
}
const ended = (text: string) => (/[.!?"]$/.test(text) ? text : `${text}.`)
/** What is said in a scene, one line after another from some place in its list: none twice before all were. The page shows
 *  the same ones over heads (page/signs.ts), so that what is told was said. */
export const heard = (n: number, scene: Scene, m: Move, k = 0): string | undefined => {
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

/** What a tap shows: what they are doing, and something to it. With the world and what was written, what happened to them today
 *  until `t`. */
export function line(m: Move, p: Person, w: Pick<World, 'people'> = { people: PEOPLE }, s?: State, t = m.to): string {
  const words = OFFER_WORDS.get(m.offer ?? '') ?? SCENE_WORDS.get(m.scene ?? '')
  const names = (m.with ?? []).map((id) => nameOf(w, id))
  const now = words ? said(words.now, she(p), names) : said(m.why, she(p))
  const day = Math.floor(m.from / DAY)
  const event = s?.notes.findLast((n) => n.who === p.id && n.t <= t && Math.floor(n.t / DAY) === day && EVENT_WORDS.has(n.did))
  const aside = words?.asides?.length ? said(words.asides[Math.floor(m.from) % words.asides.length], she(p)) : m.sign?.line && `"${m.sign.line}"`
  const more = event ? happened(event.did, p) : aside && ended(aside)
  return `${calls(p)} ${now}.${more ? ` ${more}` : ''}`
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
const COMPANY = ['הכי הרבה זמן {היה|הייתה} היום [עם].', 'מי שחיפש {אותו|אותה} היום, מצא {אותו|אותה} כמעט תמיד [עם].', 'היום הזה היה בעיקר [עם].', 'ואם שואלים עם מי {היה|הייתה} רוב היום: [עם], כמובן.']
const TIMES = ['', '', '', 'שלוש', 'ארבע', 'חמש', 'שש', 'שבע', 'שמונה']

/** The day of one of them, in about eight lines. */
export function tell(w: World, s: State, who: string, day: number): string[] {
  const p = byId(w.people, who)
  const all = s.lists[who]
  if (!p || !all?.length) return []
  const own = <T>(l: readonly T[], name = ''): T => turnOf(l, day, who + name)
  const night = (m: Move) => m.offer === 'sleep' && m.to - arrives(m) > 2 * HOUR
  const partOf = (t: number) => PARTS.findIndex((q) => (t - day * DAY) / HOUR < q.to)

  // from getting up to going to bed (a little after midnight is still that day)
  const l = all.filter((m) => m.to > day * DAY && m.from < (day + 1) * DAY + 2 * HOUR)
  const first = l.findIndex((m) => !night(m))
  if (first < 0) return []
  const last = l.findIndex((m, k) => k > first && night(m))
  const up = l.slice(first, last < 0 ? undefined : last).filter((m) => last >= 0 || m.from < (day + 1) * DAY)
  // (what was cut before it began was not done)
  const done = up.filter((m) => (m.offer || m.scene) && m.to - starts(m) > 3)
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
  const kept = new Set(parts.toSorted((a, b) => b.worth - a.worth).slice(0, 5))
  const out: { t: number; text: string }[] = []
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

  // ── what was unlike other days ──
  const today = s.notes.filter((n) => n.who === who && Math.floor(n.t / DAY) === day)
  for (const n of today) {
    const event = EVENT_WORDS.get(n.did)
    if (!event) continue
    // (a wish: how it ended, once the day has)
    const how = today.some((q) => q.did === 'give' && q.t >= n.t) ? event.given : last >= 0 ? event.passed : undefined
    out.push({ t: n.t, text: `${happened(n.did, p)}${how ? ` ${said(how, she(p))}.` : ''}` })
  }
  const stop = up.find((m) => !m.offer && !m.scene && m.why.includes('איתך'))
  if (stop) out.push({ t: stop.from, text: said('באמצע הדרך {עצר|עצרה} לדבר איתך.', she(p)) })
  if (up.some((m) => m.sign?.picture === 'rain') && !today.some((n) => n.did === 'first-drops'))
    out.push({ t: up.find((m) => m.sign?.picture === 'rain')!.from, text: said('כשירד גשם {חיכה|חיכתה} בבית שיעבור.', she(p)) })
  out.sort((a, b) => a.t - b.t)

  const end = (words: readonly string[], t: number) => said(own(words), she(p)).replace('#', calls(p)).replace('&', hourSaid(t))
  const sum = own([often(done, p, day), company(w, done, p, day), ''].filter((q, k, m) => q || (k === 2 && !m[0] && !m[1])))
  return [end(ends(p).up, l[first].from), ...out.map((q) => q.text), ...(sum ? [sum] : []), ...(last < 0 ? [] : [end(ends(p).bed, arrives(l[last]))])]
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
  return turnOf([`ובסך הכול, ${many} היום ${did}.`, `${did} ${many} היום, כי פעם אחת זה לא מספיק.`, `${many} היום ${did}. לא שמישהו סופר.`], day, p.id)
}
/** With whom they were most, when one stands out. */
function company(w: World, done: readonly Move[], p: Person, day: number): string {
  const secs = new Map<string, number>()
  for (const m of done) for (const id of m.with ?? []) secs.set(id, (secs.get(id) ?? 0) + m.to - starts(m))
  const [a, b] = [...secs].toSorted((x, y) => y[1] - x[1])
  if (!a) return said('כל היום {היה|הייתה} לבד, וזה היה בסדר גמור.', she(p))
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
    const quote = heard(w.n, scene, m)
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
