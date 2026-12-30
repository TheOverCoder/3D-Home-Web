import { row } from '../../life/scenes'
import type { PackRows } from '../pack'

// Ten things that take two, and three small ones for couples. Where the two bodies touch is ../../motion/touches.ts; here is who
// does it, where, and what is told of it. What is for two who are dear to each other (a kiss, a long hug, a slow dance, a walk
// hand in hand) says `couple`: only two who are each other's couple do it (src/life/tags.ts, `coupled`), and where their bodies
// cannot meet they stand and talk (so the list has them a talk's distance apart, and the others come the last step). So the
// words of these say only that the two are together.

const GROWN = [{ who: 'grown' }, { who: 'grown' }] as const
const two = (a: string, b = a) => [
  { ...GROWN[0], act: a },
  { ...GROWN[1], act: b },
]
const both = (one: string) => [one, one]
/** two walk one way together: a haul with nothing to carry (src/life/rows.ts) */
const STROLL = { what: '', kg: 0 } as const

// prettier-ignore
export const ROWS: PackRows = {
  offers: [],
  scenes: [
    row({ id: 'clink', tags: ['tipsy', 'drink', 'friends'], roles: two('clink'), from: 18, by: ['square', 'lamp', 'step', 'grass'], in: ['party', 'bar', 'kitchen', 'living'], apart: 1, face: 'each', need: 'fun', gives: 0.5, secs: [16, 30], sign: { picture: 'laugh' }, why: 'לחיים', odds: 0.6, hours: [17, 25],
      lines: ['לחיים! ועל מה? לא חשוב, לחיים!', 'עוד טיפה, רק בשביל הצליל.', 'בעיניים מסתכלים, אחרת זה לא נחשב.', 'לחיי הבריאות. שלא תשמע מה אנחנו שותים.'] },
      '{מרים|מרימה} כוס [עם]', both('{הרים|הרימה} כוס [עם] @'), 'הסיבה לחגיגה תימצא מחר', 'הכוסות נפגשו יותר פעמים מהחברים'),
    row({ id: 'light-other', tags: ['smoke', 'friends'], roles: two('light-other', 'light-bend'), only: ['smoke'], from: 18, clearOf: { under: 18, m: 6 }, by: ['square', 'step', 'lamp', 'fence'], apart: 0.9, face: 'each', need: 'talk', gives: 0.3, secs: [7, 9], sign: { picture: 'talk' }, why: 'אש בשבילך', odds: 0.4,
      lines: ['יש אש? יש. יש סיבה? אין.', 'הרוח כיבתה פעמיים. היא מנסה לעזור.', 'זאת האחרונה. גם לך וגם לי.'] },
      'עם מצית, [עם]', ['{נתן|נתנה} אש [ל]', '{ביקש|ביקשה} אש [מ]'], 'הרוח התנגדה', 'מצית אחד, ושניים שהבטיחו להפסיק'),
    row({ id: 'tv-two', tags: ['tv', 'friends', 'play'], roles: [{ act: 'tv-two' }, { act: 'tv-grab' }], by: ['tv'], apart: 0.6, face: 'one', need: 'fun', gives: 0.7, secs: [20, 40], sign: { hand: 'remote', picture: 'laugh' }, why: 'ריב על השלט', odds: 0.8,
      lines: ['רק חמש דקות! של החדשות?!', 'זה השלט שלי. כתוב עליו.', 'אפשר גם פשוט לכבות. לא! חס וחלילה.', 'עוד רגע השלט מחליט לבד.'] },
      '{רב|רבה} על השלט [עם]', both('{רב|רבה} על השלט [עם]'), 'בסוף ראו פרסומות', 'השלט החליף ידיים. הערוץ לא'),
    row({ id: 'arm-wrestle', tags: ['sport', 'friends'], roles: [{ act: 'arm-wrestle' }, { act: 'arm-wrestle' }], from: 13, by: ['table'], apart: 1.1, face: 'each', need: 'fun', gives: 0.7, secs: [14, 26], sign: { picture: 'star' }, why: 'הורדת ידיים', odds: 0.7,
      lines: ['המרפק על השולחן! על השולחן!', 'חימום. זה היה רק חימום.', 'היד השנייה שלי חזקה יותר. לשתיהן אין זמן.', 'לא מאדימים פה. זאת השמש.'] },
      'בהורדת ידיים [עם]', both('{התחרה|התחרתה} בהורדת ידיים [עם]'), 'השולחן ניצח', 'מי שהפסיד ביקש לבדוק את השולחן'),
    row({ id: 'shoulder-rest', couple: true, tags: ['love', 'rest'], roles: two('shoulder-rest', 'shoulder-give'), from: 18, by: ['seat', 'tv'], apart: 0.5, face: 'one', need: 'rest', gives: 0.8, secs: [20, 45], sign: { picture: 'heart' }, why: 'רגע שקט לשניים', odds: 0.5,
      lines: ['עוד דקה. או שתיים.', 'לא לזוז, מצאתי מקום טוב.', 'שקט פה. גם אצלך?'] },
      '{יושב|יושבת} קרוב [ל]', both('{ישב|ישבה} קרוב [ל] @'), 'אף אחד לא הסתכל בשעון', 'הספסל התרחב במיוחד. לא היה צורך'),
    row({ id: 'slow-dance', couple: true, tags: ['love', 'dance'], roles: two('slow-dance'), from: 18, by: ['square', 'grass', 'lamp', 'screen'], in: ['party', 'living'], apart: 0.9, face: 'each', need: 'fun', gives: 0.8, secs: [20, 40], sign: { picture: 'music' }, why: 'רגע לשניים', odds: 0.5, hours: [18, 25],
      lines: ['אין מוזיקה. מי צריך מוזיקה?', 'רק לא על הרגל. תודה.', 'עוד שיר אחד. גם הוא בראש.'] },
      'בערב שקט [עם]', both('{רקד|רקדה} לאט [עם] @'), 'הפנס השתדל להאיר חלש', 'את השיר שמעו רק שניים'),
    row({ id: 'comfort', tags: ['love', 'feel'], roles: [{ act: 'comfort' }, { act: 'comforted' }], by: ['step', 'square', 'tree', 'wall', 'fence'], apart: 0.6, face: 'each', need: 'talk', gives: 0.7, secs: [16, 30], sign: { picture: 'heart' }, why: 'מילה טובה', odds: 0.4,
      lines: ['זה יעבור. עוגה תעזור לזה לעבור.', 'מותר לבכות. יש לי שרוול יבש.', 'אני פה. לא ממהרים לשום מקום.'] },
      'במילה טובה [עם]', ['{ניחם|ניחמה} [את] @', '{קיבל|קיבלה} מילה טובה [מ]'], 'השרוול התייבש עד הערב', 'בסוף היה גם חיוך קטן'),
    row({ id: 'chess', tags: ['play', 'friends'], roles: [{ act: 'chess' }, { act: 'chess-wait' }], by: ['table'], apart: 1.1, face: 'each', need: 'fun', gives: 0.8, secs: [26, 60], sign: { hand: 'chesspiece', picture: 'think' }, why: 'שחמט', odds: 0.8,
      lines: ['נגעת, נסעת.', 'רגע... לא לדבר. יש פה מחשבה.', 'הפרש הזה זומם משהו.', 'עוד השבוע יהיה פה מהלך.'] },
      '{משחק|משחקת} שחמט [עם]', both('{שיחק|שיחקה} שחמט [עם]'), 'המלך ביקש לצאת מזה בשלום', 'המהלך השלישי ארך יותר מהארוחה'),
    row({ id: 'secret-shake', tags: ['friends', 'play', 'wild'], roles: [{ act: 'secret-shake' }, { act: 'secret-shake' }], by: ['square', 'step', 'lamp', 'grass'], apart: 1, face: 'each', need: 'fun', gives: 0.5, secs: [13, 20], sign: { picture: 'laugh' }, why: 'לחיצת יד סודית', odds: 0.6,
      lines: ['למעלה, שמאל, אגרוף... ומה היה אחר כך?', 'זה סודי. לא להסתכל.', 'עוד פעם, והפעם בלי לצחוק.'] },
      'בלחיצת יד סודית [עם]', both('{למד|למדה} לחיצת יד סודית [עם]'), 'כל הכיכר כבר מכירה אותה', 'השלב הרביעי עוד בפיתוח'),
    row({ id: 'walk-home', tags: ['tipsy', 'friends', 'love'], roles: two('walk-home', 'walk-helped'), from: 18, by: ['square', 'lamp', 'step', 'wall', 'fence'], apart: 0.7, face: 'one', need: 'talk', gives: 0.4, secs: [18, 40], sign: { picture: 'laugh' }, why: 'עוזרים לחבר הביתה', odds: 0.5, hours: [20, 26],
      haul: { ...STROLL, to: ['step', 'lamp', 'fence', 'wall', 'square'] },
      lines: ['ישר. לא, הישר השני.', 'מי הזיז את המדרכה?', 'הבית שלי היה פה אתמול.', 'רגל, ועוד רגל. יופי. איזו רגל עכשיו?'] },
      'בדרך הביתה, לאט, [עם]', ['{עזר|עזרה} [ל] בדרך הביתה', '{הלך|הלכה} הביתה בעזרת חברים: [עם]'], 'הדרך הייתה ישרה. ההליכה פחות', 'המפתח נמצא בכיס השלישי'),
    row({ id: 'hand-walk', couple: true, tags: ['love', 'nature'], roles: two('hand-walk'), from: 18, by: ['tree', 'flowers', 'grass', 'square', 'lamp', 'statue', 'step'], apart: 0.7, face: 'one', need: 'rest', gives: 0.6, secs: [18, 40], sign: { picture: 'heart' }, why: 'סיבוב קטן לשניים', odds: 0.5,
      haul: { ...STROLL, to: ['tree', 'flowers', 'grass', 'square', 'lamp', 'statue', 'step'] },
      lines: ['לאט, אין לנו לאן למהר.', 'עוד סיבוב? עוד סיבוב.', 'פה היה פעם שביל. הוא עוד כאן, מתחת לעשב.'] },
      '{מטייל|מטיילת} [עם]', both('{טייל|טיילה} [עם], לאט'), 'הלכו לשום מקום, והגיעו בזמן'),
    row({ id: 'couple-kiss', couple: true, tags: ['love'], roles: two('couple-kiss'), from: 18, by: ['step', 'square', 'screen'], apart: 0.9, face: 'each', need: 'talk', gives: 0.6, secs: [10, 12], sign: { picture: 'heart' }, why: 'רגע ליד הדלת', odds: 0.4,
      lines: ['כבר הולכים? עוד רגע.', 'לחזור מהר. ואם לא מהר, אז עם לחם.', 'עוד אחד לדרך. הדרך קצרה, אבל בכל זאת.'] },
      'ברגע ליד הדלת [עם]', both('{עמד|עמדה} רגע ליד הדלת [עם]'), 'הדלת הסתכלה לצד השני', 'שלום אחד שלקח קצת יותר זמן'),
    row({ id: 'couple-hug', couple: true, tags: ['love'], roles: two('couple-hug'), from: 18, by: ['step', 'tree', 'arch', 'flowers', 'square', 'screen'], apart: 0.9, face: 'each', need: 'talk', gives: 0.6, secs: [12, 20], sign: { picture: 'heart' }, why: 'רגע קרוב', odds: 0.4,
      lines: ['עוד לא. עוד קצת.', 'ככה טוב.', 'היה יום ארוך. עכשיו פחות.'] },
      'ברגע קרוב [עם]', both('{עמד|עמדה} רגע אחד ארוך [עם] @'), 'היום נעשה קל יותר בכמה קילו'),
  ],
}
