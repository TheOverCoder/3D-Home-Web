import { LIVES, TRAITS } from './lives'
import { GOALS } from './goals'
import { OFFERS } from './offers'
import type { Event, Rows } from '../../../src/life/rows'
import { PACK_ROWS } from '../packs/index.rows'
import { SCENES } from './scenes'

// What happens now and then, and what comes of it. One that asks something of the player waits, and hurts nobody when it is
// passed over: the day goes on another way.
//
// `odds` of what happens by itself is its chance a day. A wish is not thrown so: every day has one, some time in the day, and
// one more when the player answered the first (write.ts); its `odds` say how readily it is the one, among those that can be.
// What `harms` a thing happens only where an account of the things is kept (`World.left`) and there is a way to put it right.
// No event has the name of an offer or a scene: a note of either says what was done by that name.

/** How it is told of whoever it happened to: of anyone, or as each life took it (# is their name): what they said or felt,
 *  never something they did, for no move says they did it. `others`: as one who only heard of it tells it ($ is whom it
 *  happened to): only that it was; null: they do not tell it; none: it happened to all alike, and each tells it as their own; `joined`: as one tells it who was in its scene with that one
 *  that day. And what is told once the player gave what was asked, or when the day ended without it ({of him|of her}). All of
 *  them read on after "in the morning": none begins with a time of its own. */
export type EventWords = { any: string; by?: Readonly<Record<string, string>>; others?: string | null; joined?: string; given?: string; passed?: string }
export const EVENT_WORDS = new Map<string, EventWords>()
const row = (e: Event, any: string, more: Omit<EventWords, 'any'> = {}): Event => {
  EVENT_WORDS.set(e.id, { any, ...more })
  return e
}
// prettier-ignore
export const EVENTS: readonly Event[] = [
  row({ id: 'no-flour', told: 'לאופה נגמר הקמח', when: { life: 'baker', hour: [9, 15] }, odds: 0.5, rest: 3, brings: [{ need: 'talk', life: 'baker' }],
    asks: { good: 'flour', words: 'נגמר לי הקמח, והתנור כבר חם. יש לך אולי שק אחד?', thanks: 'הצלת את הלחם של היום! הראשון שיוצא מהתנור הוא שלך.', scene: 'share' } },
    'נגמר {לו|לה} הקמח, בדיוק כשהתנור התחמם', { given: 'הבאת קמח בדיוק בזמן, והתנור לא הספיק להתקרר', passed: 'אז {אפה|אפתה} לחמניות קטנות, וכולם אמרו שהן דווקא טעימות יותר' }),
  row({ id: 'no-wool', told: 'לסורגת נגמר הצמר באמצע שורה', when: { life: 'knitter', hour: [9, 17] }, odds: 0.45, rest: 4, brings: [{ need: 'talk', life: 'knitter' }],
    asks: { good: 'wool', words: 'הצמר נגמר לי באמצע הצעיף. עכשיו יש לו רק צד אחד. יש לך קצת?', thanks: 'איזה צמר רך! אני מתחילה מיד, לפני שהוא יתחרט.', scene: 'scarf' } },
    'נגמר {לו|לה} הצמר באמצע שורה', { given: 'הבאת צמר, ולצעיף יש עכשיו שני צדדים', passed: 'אז השורה האחרונה תחכה למחר. הצעיף לא ממהר' }),
  row({ id: 'smell-of-bread', told: 'ריח של לחם טרי התפשט בכל הכיכר', when: { hour: [7, 9] }, odds: 0.23, rest: 3, brings: [{ need: 'food' }, { scene: 'buy' }] },
    'ריח של לחם טרי מילא את הכיכר', { by: {
      baker: 'ריח של לחם טרי מילא את הכיכר, ו# עשה את עצמו מופתע', teacher: 'ריח של לחם טרי הגיע עד ל#, והוא קיבל עשר', knitter: 'ריח של לחם טרי מילא את הכיכר, ו# אמרה שככה בדיוק מתחיל יום טוב',
      beekeeper: 'ריח של לחם טרי הגיע ל#, וזה עבר לו בראש יחד עם דבש', child: 'ריח של לחם טרי מילא את הכיכר, ו# הלכה אחרי האף' } }),
  row({ id: 'swarm', told: 'נחיל של דבורים יצא לטייל בכיכר', when: { life: 'beekeeper', hour: [13, 17], rain: false }, odds: 0.2, rest: 7, brings: [{ need: 'work', life: 'beekeeper' }, { scene: 'bee-talk' }] },
    'כמה דבורים יצאו לטייל בכיכר, ו{הוא|היא} {ליווה|ליוותה} אותן חזרה בנחת'),
  row({ id: 'song', told: 'מישהו התחיל לנגן, והכיכר התעוררה', when: { hour: [16.5, 19], rain: false }, odds: 0.23, rest: 3, brings: [{ need: 'fun' }, { scene: 'music' }] },
    'מישהו התחיל לנגן בכיכר', { by: {
      baker: 'מישהו התחיל לנגן בכיכר, והרגל של # תופפה לבד', teacher: 'מישהו התחיל לנגן בכיכר, ו# נתנה לנגינה עשר', knitter: 'מישהו התחיל לנגן בכיכר, ו# נזכרה בשיר מפעם',
      beekeeper: 'מישהו התחיל לנגן בכיכר, ול# זה נשמע כמו כוורת שמחה', child: 'מישהו התחיל לנגן בכיכר, ו# שאלה אם אפשר יותר חזק' } }),
  row({ id: 'first-drops', told: 'התחיל לרדת גשם, וכולם רצו הביתה', when: { rain: true }, odds: 0.5, rest: 2, brings: [{ need: 'rest' }] },
    'הגשם תפס את כולם באמצע', { by: {
      baker: 'התחיל גשם, והדאגה הראשונה של # הייתה ללחם', teacher: 'התחיל גשם, ו# הכריזה על הפסקה', knitter: 'התחיל גשם, ו# אמרה שהיא הרגישה אותו בברך כבר אתמול',
      beekeeper: 'התחיל גשם. # אמר שהדבורים ידעו קודם', child: 'התחיל גשם, ו# בדקה את עומק השלוליות' } }),
  // ── small things that make a day unlike another ──
  row({ id: 'market', told: 'בוקר של שוק בכיכר', when: { hour: [8, 10], rain: false }, odds: 0.23, rest: 6, brings: [{ need: 'food' }, { scene: 'buy' }] },
    'נפתח שוק בכיכר, והיא התמלאה ריחות וקולות', { by: {
      baker: 'נפתח שוק בכיכר, ו# אמר שהלחם שלו עדיין הכי טרי פה', teacher: 'נפתח שוק בכיכר, ו# אמרה שאין שיעור חשבון טוב מזה', knitter: 'נפתח שוק בכיכר, ו# שמעה את ההמולה עוד מהחלון',
      beekeeper: 'נפתח שוק בכיכר, ול# ההמולה נשמעה כמו כוורת גדולה', child: 'נפתח שוק בכיכר, ו# רצתה לדעת מה מוכרים בכל דוכן' } }),
  row({ id: 'birthday', told: 'היום יום ההולדת של #', when: { hour: [8, 12] }, odds: 0.12, rest: 12, brings: [{ need: 'talk' }, { scene: 'hug' }] },
    'כולם זכרו שיש {לו|לה} יום הולדת, ורק {הוא|היא} {התפלא|התפלאה}', { others: 'חגגו בכיכר את יום ההולדת של $', joined: 'חגגו את יום ההולדת של $, והחיבוק הכי חזק היה {שלו|שלה}' }),
  row({ id: 'wind-pot', told: 'רוח חזקה הפילה עציץ', when: { hour: [6, 18], rain: false }, odds: 0.2, rest: 6, harms: { sort: 'pots', by: 0.4 }, brings: [{ need: 'work' }] },
    'רוח חזקה הפילה עציץ, והאדמה התפזרה לכל עבר', { by: {
      baker: 'רוח חזקה הפילה עציץ, ו# חשב לרגע שהתפזר קמח', teacher: 'רוח חזקה הפילה עציץ, ו# אמרה שלרוח מגיעה הערה', knitter: 'רוח חזקה הפילה עציץ, ו# אמרה שגם עציץ צריך לפעמים לשכב קצת',
      beekeeper: 'רוח חזקה הפילה עציץ, ו# אמר שלרוח יש יום כזה', child: 'רוח חזקה הפילה עציץ, ו# שאלה אם לעציץ כואב' } }),
  row({ id: 'loose-shutter', told: 'תריס אחד השתחרר ונוקש ברוח', when: { hour: [6, 10] }, odds: 0.15, rest: 8, harms: { sort: 'wall', by: 0.3 }, brings: [{ need: 'work' }] },
    'תריס אחד השתחרר ונקש ברוח, טוק טוק, עד שכולם ידעו עליו', { by: {
      knitter: 'תריס אחד השתחרר ונקש ברוח, ו# אמרה שיש לו קצב לא רע', child: 'תריס אחד השתחרר ונקש ברוח, ו# שאלה מי דופק' } }),
  row({ id: 'broken-bench', told: 'רגל של ספסל נשברה', when: { hour: [9, 17] }, odds: 0.12, rest: 10, harms: { sort: 'seat', by: 0.5 }, brings: [{ need: 'work' }, { scene: 'carry' }] },
    'רגל של ספסל נשברה. כולם הסכימו שהוא החזיק יפה עד היום', { by: {
      baker: 'רגל של ספסל נשברה, ו# נשבע שזה לא בגלל הלחמניות', child: 'רגל של ספסל נשברה, ו# שאלה אם עכשיו הוא נדנדה' } }),
  row({ id: 'first-snow', told: 'יורד השלג הראשון של השנה', when: { months: [12, 1, 2], hour: [7, 10] }, odds: 0.5, rest: 28, brings: [{ need: 'fun' }, { scene: 'play' }] },
    'ירד השלג הראשון, והכיכר נהייתה לבנה ושקטה', { by: {
      baker: 'ירד השלג הראשון, ו# אמר שזה נראה כמו קמח מנופה', teacher: 'ירד השלג הראשון, ו# אמרה שגם זה שיעור', knitter: 'ירד השלג הראשון, ו# אמרה שבדיוק בשביל זה סורגים',
      beekeeper: 'ירד השלג הראשון, ו# חשב קודם כול על הכוורות', child: 'ירד השלג הראשון, ו# הכריזה שהוא שלה' } }),
  row({ id: 'post', told: 'הדוור הביא מכתב ל#', when: { hour: [9, 13] }, odds: 0.15, rest: 4, brings: [{ need: 'talk' }] },
    'הגיע {אליו|אליה} מכתב עם בול מרחוק, ו{הוא|היא} {קרא|קראה} אותו פעמיים. פעם אחת בקול', { others: null }),
  row({ id: 'soup-for-all', told: 'סיר גדול של מרק יצא לכיכר', when: { hour: [17, 19] }, odds: 0.2, rest: 6, brings: [{ need: 'food' }, { scene: 'share' }] },
    '{בישל|בישלה} סיר מרק לכולם, ולא נשארה בו טיפה', { by: { child: 'בישלו סיר מרק לכולם, ו# הייתה אחראית על הערבוב' }, others: 'היה בכיכר מרק לכולם, מהסיר של $', joined: 'היה מרק לכולם, מהסיר של $, ו{הוא|היא} {ביקש|ביקשה} תוספת' }),
  // ── wishes: a thing to bring ──
  row({ id: 'cat-back', told: 'החתול האבוד נמצא', when: { life: 'child', hour: [9, 17] }, odds: 0.4, rest: 5, brings: [{ need: 'fun', life: 'child' }],
    asks: { good: 'milk', words: 'מצאתי את החתול שהלך לאיבוד! הוא רעב נורא. יש לך אולי קצת חלב?', thanks: 'הוא שותה! הוא שותה! מעכשיו הוא גם חבר שלך.', scene: 'hug' } },
    '{מצא|מצאה} את החתול שהלך לאיבוד, רעב ומרוצה מעצמו', { given: 'הבאת חלב, והחתול ליקק את הקערה עד שהבריקה', passed: 'אז החתול קיבל מים ופירורים, ונרדם מרוצה בכל זאת' }),
  row({ id: 'no-strawberries', told: 'למורה חסרים תותים לשיעור', when: { life: 'teacher', hour: [8, 12] }, odds: 0.4, rest: 4, brings: [{ need: 'work', life: 'teacher' }],
    asks: { good: 'strawberry', words: 'היום לומדים לחלק, ובלי תותים זה סתם מספרים. יש לך אולי כמה?', thanks: 'תותים! פתאום כולם רוצים ללמוד לחלק. עשר.', scene: 'lesson' } },
    'לשיעור החילוק חסרו {לו|לה} תותים', { given: 'הבאת תותים, וזה היה השיעור הטעים של השנה', passed: 'אז חילקו אבנים קטנות. גם זה עבד, רק פחות טעים' }),
  row({ id: 'guests', told: 'לכוורן באים אורחים, ואין עוגה', when: { life: 'beekeeper', hour: [10, 16] }, odds: 0.35, rest: 5, brings: [{ need: 'talk', life: 'beekeeper' }],
    asks: { good: 'lemon_cake', words: 'באים אליי אורחים, ויש לי רק דבש. דבש בלי עוגה זה חצי כיבוד. יש לך אולי עוגת לימון?', thanks: 'עוגת לימון! האורחים יחשבו שאפיתי בעצמי. לא אתקן אותם.', scene: 'bench' } },
    'עמדו לבוא {אליו|אליה} אורחים, ועוגה לא הייתה', { given: 'הבאת עוגת לימון, והאורחים ביקשו את המתכון', passed: 'אז {הגיש|הגישה} לחם עם דבש, ואף אחד לא התלונן' }),
  // ── wishes: somebody to call ──
  row({ id: 'kite-tree', told: 'העפיפון נתקע בעץ', when: { life: 'child', hour: [13.6, 18], rain: false }, odds: 0.4, rest: 5, brings: [{ need: 'fun', life: 'child' }],
    asks: { good: '', call: 'beekeeper', words: 'העפיפון שלי נתקע גבוה על העץ! צריך מישהו עם ידיים ארוכות וסבלנות.', thanks: 'הוא ירד! ואפילו לא נקרע. כמעט.', scene: 'play' } },
    'העפיפון {שלו|שלה} נתקע גבוה על העץ', { given: 'קראת לעזרה, והעפיפון ירד בשלום', passed: 'בערב הרוח הורידה אותו לבד, בעדינות' }),
  row({ id: 'class-waits', told: 'השיעור עומד להתחיל, והכיתה חסרה', when: { life: 'teacher', hour: [7.5, 12] }, odds: 0.35, rest: 5, brings: [],
    asks: { good: '', call: 'child', words: 'השיעור מתחיל עוד רגע, והכיסא הכי חשוב עדיין ריק.', thanks: 'הנה, הכיתה הגיעה! אפשר להתחיל.', scene: 'lesson' } },
    'השיעור עמד להתחיל, והכיסא החשוב ביותר היה ריק', { given: 'קראת לכיתה, והשיעור התחיל כמעט בזמן', passed: 'אז {לימד|לימדה} את הציפורים. הן היו קשובות מאוד' }),
  row({ id: 'lost-glasses', told: 'המשקפיים נעלמו שוב', when: { life: 'knitter', hour: [9, 18] }, odds: 0.35, rest: 5, brings: [],
    asks: { good: '', call: 'child', words: 'המשקפיים שלי נעלמו, ובלי משקפיים אי אפשר לחפש משקפיים. צריך פה עיניים צעירות.', thanks: 'על הראש! כל הזמן הם היו על הראש. טוב שיש מי שרואה.', scene: 'hug' } },
    'המשקפיים {שלו|שלה} נעלמו שוב', { given: 'קראת לעזרה, והם נמצאו תוך דקה. על הראש', passed: 'בערב הם נמצאו לבד. על הראש, כמובן' }),
]

export const ALL: Rows = { offers: [...OFFERS, ...PACK_ROWS.offers], scenes: [...SCENES, ...PACK_ROWS.scenes], lives: LIVES, traits: TRAITS, events: EVENTS, goals: GOALS }
