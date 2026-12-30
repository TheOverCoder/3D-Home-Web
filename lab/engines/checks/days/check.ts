import { moveAt } from '../../../../src/life/read'
import type { Rule } from '../../../../src/life/rules'
import { DAY } from '../../../../src/life/rows'
import { PLACES, places, said, showAt, type Lived } from '../lived'
import { Finds, type Check, type Kind, type Show } from '../shape'
import { rowOf } from '../where'

// The judge of the living world (src/life/rules.ts) over whole places and days: every fault it knows, in words.

/** Each rule `faults` holds a state to (`past` is of two states): what is wrong, and when it says so. One that is not here yet is shown by its own name. */
const RULES: Partial<Record<Rule, readonly [label: string, says: string]>> = {
  through: ['עובר דרך מישהו', 'שני אנשים באותה נקודה באותו רגע'],
  wall: ['עובר דרך קיר או רהיט', 'מישהו הולך או עומד בתוך משהו'],
  water: ['הולך על מים', 'מישהו נמצא בתוך המים'],
  off: ['באוויר', 'מישהו לא על הקרקע'],
  awake: ['ער באמצע הלילה', 'בשלוש בלילה הוא לא ישן בבית, ואין לזה סיבה'],
  house: ['בבית של מישהו אחר', 'מישהו עושה דברים בבית לא שלו'],
  age: ['צעיר מדי', 'הפעולה או התיוג מותרים רק מגיל מסוים'],
  clear: ['ליד ילד', 'התחיל דבר של מבוגרים כשמישהו צעיר מדי קרוב'],
  who: ['לא בשבילו', 'דבר של ילדים שמבוגר עושה, או להפך'],
  life: ['לא מהחיים שלו', 'הפעולה שייכת לסדר יום אחר'],
  only: ['לא אוהב את זה', 'הפעולה רק למי שאוהב דבר מסוים'],
  leads: ['לא עשה את ההמשך', 'אחרי דבר כזה בא תמיד דבר אחר, למשל שטיפת ידיים, והוא לא בא'],
  queue: ['תור לא הגיוני', 'מחכה לשירותים פנויים, או מחכה יותר מדי'],
  hour: ['לא בשעה הנכונה', 'הפעולה שייכת לשעות אחרות'],
  month: ['לא בעונה הנכונה', 'הפעולה שייכת לחודשים אחרים'],
  wet: ['לא במזג האוויר הנכון', 'דבר של יום יבש בגשם, או להפך'],
  taken: ['המקום תפוס', 'יותר אנשים ממה שיש מקום'],
  sort: ['לא במקום המתאים', 'הפעולה לא נעשית בסוג כזה של מקום, או שהיא לא קיימת'],
  act: ['התנועה לא מתאימה', 'הגוף עושה תנועה אחרת מזו של הפעולה'],
  hides: ['נעלם או נראה בטעות', 'לא רואים אותו בחוץ, או רואים אותו בתוך בית סגור'],
  hand: ['משהו ביד שלא נלקח', 'הוא מחזיק דבר שלא לקח'],
  heavy: ['כבד מדי בשבילו', 'נושא מה שאין לו כוח לשאת, או הולך איתו כאילו אינו שוקל כלום'],
  alone: ['לבד במה שעושים יחד', 'השני כבר לא שם, או שהוא לא חלק מזה'],
  roles: ['חסר מישהו', 'דבר שעושים יחד, ולא כולם שם'],
  apart: ['רחוקים מדי', 'עושים משהו יחד, אבל לא באותו מקום'],
  since: ['התחילו בלי מישהו', 'דבר שעושים יחד התחיל לפני שכולם הגיעו'],
  ends: ['לא נגמר', 'דבר שעושים יחד נמשך יותר מדי'],
  late: ['לא הגיע בזמן', 'הזמן של הפעולה נגמר לפני שהוא הגיע'],
  start: ['קפץ ממקום למקום', 'הדרך מתחילה במקום שהוא לא היה בו'],
  place: ['הגיע למקום לא נכון', 'הדרך לא נגמרת במקום של הפעולה'],
  hole: ['רגע בלי כלום', 'יש ביום שלו זמן שבו הוא לא עושה דבר ולא נמצא בשום מקום'],
  back: ['הזמן הולך אחורה', 'פעולה נגמרת לפני שהתחילה'],
  wish: ['רצון בלי תשובה', 'הוא רוצה משהו שאי אפשר לתת'],
  why: ['בלי הסבר', 'אין מילים למה שהוא עושה'],
  sign: ['סימן לא נכון', 'הבועה מעל הראש לא מתאימה למה שהוא עושה'],
  number: ['מספר שבור', 'חישוב שלא הצליח'],
  text: ['לא נשמר', 'משהו במצב לא יישמר נכון'],
}
const KINDS: Record<string, Kind> = {
  ...Object.fromEntries(Object.entries(RULES).map(([id, [label, says]]) => [id, { label, weight: 3, says } satisfies Kind])),
  other: { label: 'כלל אחר', weight: 3, says: 'השופט מצא משהו שעוד אין לו כאן שם בעברית' },
}

/** What the judge said of a place, each kind of trouble in each act once. */
export function told(finds: Finds, q: Lived, show: (n: number, t: number, who?: string) => Show) {
  for (const f of q.faults) {
    const l = q.lists[f.who]
    const m = l?.[moveAt(l, f.t)]
    const what = (m && rowOf(q.world, m)?.why) ?? 'בין דבר לדבר'
    const known = !!KINDS[f.rule] && f.rule in RULES
    finds.add(known ? f.rule : 'other', known ? what : `${f.rule}: ${what}`, said(q, f.t, f.who), show(q.n, f.t, f.who), 1, undefined, f.what)
  }
}

const check: Check = {
  id: 'days',
  title: 'ימים בלי טעויות',
  says: 'חיים כמה ימים בכמה עיירות, והשופט של המנוע עובר על כל רגע: מי עבר דרך מי, מי איחר, מי צעיר מדי.',
  kinds: KINDS,
  settings: PLACES,
  *run(v, by) {
    const finds = new Finds(KINDS)
    let [made, moves, days] = [0, 0, 0]
    for (const s of places(v, by)) {
      if (s.place) {
        told(finds, s.place, (n, t, who) => showAt(v, n, t, who))
        made++
        days += s.place.world.people.length * s.place.days
        moves += Object.values(s.place.lists).reduce((n, l) => n + l.filter((m) => m.from < s.place!.days * DAY).length, 0)
      }
      yield { done: s.done, says: s.says, ...(s.place && { finds: finds.list() }) }
    }
    const list = finds.list()
    const of = (k: string) => list.filter((f) => f.kind === k).reduce((n, f) => n + f.count, 0)
    const rows = Object.entries(KINDS).filter(([id]) => id !== 'other' || of(id)).map(([id, k]) => [k.label, of(id) || 'תקין']) // prettier-ignore
    return {
      sum: `${made} מקומות, ${days} ימים של אנשים, ${moves} צעדים שנבדקו`,
      tables: [{ title: 'כל מה שהשופט בודק', note: `${rows.length} כללים`, head: ['כלל', 'כמה פעמים'], rows }],
      finds: list,
    }
  },
  now({ place, show }) {
    const finds = new Finds(KINDS)
    if (place && show) told(finds, place, show)
    return finds.list()
  },
}
export default check
