import type { Scene } from './rows'

// What several do together, a row each. The words of a part are in the order of the roles: how it is told of whoever had it
// ({of him|of her}, @ where, and [ל], [מ], [עם], [את] before the names of the others). What they say fits whoever says it,
// and never tells the player to do anything.

export type SceneWords = { now: string; parts: readonly string[]; asides?: readonly string[] }
export const SCENE_WORDS = new Map<string, SceneWords>()
const row = (s: Scene, now: string, parts: readonly string[], ...asides: string[]): Scene => {
  SCENE_WORDS.set(s.id, { now, parts, asides })
  return s
}
const both = (one: string) => [one, one]

// prettier-ignore
export const SCENES: readonly Scene[] = [
  row({ id: 'chat', roles: [{ act: 'talk' }, { act: 'listen' }], by: ['square', 'step', 'lamp', 'well'], apart: 1.05, face: 'each', need: 'talk', gives: 0.6, secs: [15, 45], sign: { picture: 'talk' }, why: 'שיחה', odds: 1,
    lines: ['הבוקר ספרתי שלוש ציפורים. אולי זו הייתה אחת, שלוש פעמים.', 'אומרים שיהיה גשם. אומרים גם שלא.', 'באתי רק לרגע. זה היה לפני שעה.', 'והחתול? עדיין לא מדבר איתי.'] },
    '{מדבר|מדברת} [עם]', both('{פטפט|פטפטה} [עם]'), 'על מזג האוויר, ואחר כך על כל השאר', 'גם על השכנים, אבל רק דברים טובים', 'חמש דקות, שלוש פעמים'),
  row({ id: 'bench', roles: [{ act: 'sit-talk' }, { act: 'listen-chin' }], by: ['seat', 'table', 'rock'], apart: 0.8, face: 'one', need: 'talk', gives: 0.8, secs: [25, 60], sign: { picture: 'talk' }, why: 'שיחה בישיבה', odds: 1,
    lines: ['הספסל הזה זוכר הכול. מזל שהוא שותק.', 'פעם היה פה רק עץ אחד. והוא היה נמוך ממני.', 'אם יושבים מספיק זמן, כולם עוברים פה.'] },
    '{יושב|יושבת} לדבר [עם]', both('{ישב|ישבה} [עם] @ לשיחה ארוכה'), 'מה שנאמר שם, נשאר שם', 'השתיקות היו הכי נעימות'),
  row({ id: 'greet', roles: [{ act: 'wave-big' }, { act: 'wave-big' }], by: ['square', 'step', 'grass'], apart: 1.8, face: 'each', need: 'talk', gives: 0.25, secs: [5, 8], sign: { picture: 'heart' }, why: 'שלום שלום', odds: 0.9,
    lines: ['כמה זמן! מאתמול!', 'בדיוק חשבתי עליך.', 'איזה יופי של כובע! אה, זה השיער.'] },
    '{אומר|אומרת} שלום [ל]', both('{אמר|אמרה} שלום [ל]'), 'שלום אחד גדול, שיספיק עד הערב'),
  row({ id: 'buy', roles: [{ act: 'give', life: 'baker' }, { act: 'receive' }], by: ['counter', 'stall'], apart: 0.9, face: 'each', need: 'work', gives: 0.08, secs: [8, 15], sign: { picture: 'bread' }, why: 'קונים לחם', odds: 0.8,
    lines: ['כמו אתמול, אבל טרי.', 'הקצה של הכיכר לא יגיע הביתה. הוא אף פעם לא מגיע.', 'עוד חם. כלומר, היה.'] },
    'בדוכן הלחם [עם]', ['{מכר|מכרה} לחם [ל]', '{קנה|קנתה} לחם [מ]'], 'הלחם עוד היה חם', 'מישהו נגס בו עוד לפני התשלום'),
  row({ id: 'carry', roles: [{ act: 'carry-crate', who: 'grown' }, { act: 'carry-crate', who: 'grown' }], by: ['crates'], apart: 1.2, face: 'each', need: 'work', gives: 0.15, secs: [12, 25], sign: { hand: 'crate' }, why: 'סוחבים ארגזים יחד', odds: 1,
    lines: ['שמאלה. לא, השמאלה השנייה.', 'מה יש פה בפנים, אבנים?', 'אחת, שתיים, ו... רגע.'] },
    '{סוחב|סוחבת} ארגזים [עם]', both('{סחב|סחבה} ארגזים [עם]'), 'אף ארגז לא נפל. כמעט'),
  row({ id: 'lesson', roles: [{ act: 'explain', life: 'teacher' }, { act: 'listen-chin', who: 'kid' }], by: ['board', 'tree', 'square'], apart: 1.1, face: 'each', need: 'work', gives: 0.15, secs: [20, 45], sign: { picture: 'chalk' }, why: 'שיעור קטן', odds: 0.8,
    lines: ['למה לפרה יש ארבע קיבות?', 'זו שאלה מצוינת. עשר.', 'ומה אם התשובה היא ציור?', 'שלוש ועוד שתיים זה חמש. גם אצל התרנגולות.'] },
    'בשיעור קטן [עם]', ['{הסביר|הסבירה} משהו [ל], @', '{קיבל|קיבלה} שיעור קטן [מ], @'], 'התשובה הביאה איתה עוד שתי שאלות', 'מתברר שהכול מתחיל בפרות', 'זה היה אמור להיות קצר'),
  row({ id: 'share', roles: [{ act: 'eat' }, { act: 'bite' }], by: ['seat', 'table'], apart: 0.8, face: 'one', need: 'food', gives: 0.6, secs: [20, 45], sign: { picture: 'food' }, why: 'אוכלים יחד', odds: 0.8,
    lines: ['כשחולקים, זה טעים יותר.', 'רק עוד ביס אחד אחרון. ואחריו האחרון באמת.', 'הפירורים שייכים לציפורים. זה החוק.'] },
    '{אוכל|אוכלת} [עם]', both('{אכל|אכלה} [עם] @'), 'הביס האחרון נשאר על הצלחת, מרוב נימוס', 'היונים ישבו קרוב וקיוו'),
  row({ id: 'play', roles: [{ act: 'toss', who: 'kid' }, { act: 'clap' }], by: ['square', 'grass'], apart: 1.6, face: 'each', need: 'fun', gives: 0.7, secs: [20, 40], sign: { hand: 'ball' }, why: 'משחקים בכדור', odds: 0.9,
    lines: ['עוד פעם! עכשיו בעיניים עצומות!', 'זה נחשב. ברור שזה נחשב.', 'שש, שבע, שמונה... מהתחלה!'] },
    '{משחק|משחקת} [עם]', both('{שיחק|שיחקה} [עם] בכדור'), 'הכדור ניצח', 'התוצאה: הרבה נגד הרבה', 'הכדור ביקר גם בעץ, וירד לבד'),
  row({ id: 'music', roles: [{ act: 'guitar', who: 'grown' }, { act: 'step-touch' }], by: ['square', 'grass'], apart: 1.5, face: 'each', need: 'fun', gives: 0.7, secs: [25, 50], sign: { hand: 'guitar' }, why: 'מוזיקה בחוץ', odds: 0.6,
    lines: ['רק הפזמון. ושוב הפזמון.', 'הרגליים התחילו לבד.', 'איך ממשיך השיר? לא חשוב, לה לה לה.'] },
    'במוזיקה בחוץ, [עם]', ['{ניגן|ניגנה} [ל] @', '{רקד|רקדה} @ לצלילי הגיטרה, יחד [עם]'], 'השיר נגמר, הרגליים עוד לא', 'השכנים ביקשו עוד אחד'),
  row({ id: 'hug', roles: [{ act: 'hug-child', who: 'grown' }, { act: 'hug-up', who: 'kid' }], by: ['step', 'square'], apart: 0.45, face: 'each', need: 'talk', gives: 0.5, secs: [6, 10], sign: { picture: 'heart' }, why: 'חיבוק', odds: 0.9,
    lines: ['גדלת מאז אתמול!', 'ועוד אחד, לדרך.', 'חיבוק כזה מספיק לשבוע. טוב, ליומיים.'] },
    '{מחבק|מחבקת} [את]', both('{חיבק|חיבקה} [את]'), 'כזה עם נדנוד לצדדים'),
  row({ id: 'story', roles: [{ act: 'read', who: 'grown' }, { act: 'listen-chin', who: 'kid' }], by: ['seat', 'table'], apart: 0.8, face: 'one', need: 'rest', gives: 0.7, secs: [30, 60], sign: { hand: 'book' }, why: 'סיפור על הספסל', odds: 0.6,
    lines: ['ואז הדוב אמר... רגע, איפה היינו?', 'עוד עמוד אחד. קטן.', 'הסוף טוב. זה כבר נבדק.'] },
    'באמצע סיפור [עם]', ['{הקריא|הקריאה} סיפור [ל] @', '{שמע|שמעה} סיפור [מ] @'], 'את הקול של הדוב עשו ביחד', 'הדוב ניצח. הוא תמיד מנצח'),
  row({ id: 'bee-talk', roles: [{ act: 'talk-clasp', life: 'beekeeper' }, { act: 'listen' }], by: ['hives', 'flowers', 'pots'], apart: 1.1, face: 'each', need: 'talk', gives: 0.6, secs: [15, 35], sign: { picture: 'bee' }, why: 'שיחה על דבורים', odds: 1,
    lines: ['הן רוקדות כדי לספר איפה הפרחים.', 'אחת מהן הנהנה. נדמה לי.', 'בשקט. המלכה נחה.'] },
    '{מדבר|מדברת} [עם] על דבורים', ['{סיפר|סיפרה} [ל] על הדבורים', '{שמע|שמעה} [מ] על הדבורים'], 'מתברר שהן רוקדות'),
  row({ id: 'scarf', roles: [{ act: 'give', life: 'knitter' }, { act: 'receive' }], by: ['square', 'step', 'lamp'], apart: 0.9, face: 'each', need: 'talk', gives: 0.6, secs: [6, 12], sign: { picture: 'gift' }, why: 'צעיף במתנה', odds: 0.7,
    lines: ['ארוך? זה גם לשנה הבאה.', 'שני צבעים, כי האדום נגמר באמצע.', 'זה צעיף. או שמיכה צרה.'] },
    'עם צעיף במתנה, [עם]', ['{נתן|נתנה} [ל] צעיף חדש', '{קיבל|קיבלה} [מ] צעיף חדש'], 'הוא מגיע עד הברכיים, וזה בסדר'),
]
