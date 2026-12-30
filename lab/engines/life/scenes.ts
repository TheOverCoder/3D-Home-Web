import type { Scene } from '../../../src/life/rows'
import type { TagId } from '../../../src/life/tags'
import { apartFor } from '../motion/two'
import { BENCH } from '../tools/heavy'
import { HEFT } from '../tools/heft'

// What several do together, a row each. The words of a part are in the order of the roles: how it is told of whoever had it
// ({of him|of her}, @ where, and [ל], [מ], [עם], [את] before the names of the others). What they say fits whoever says it,
// and never tells the player to do anything. Its `tags` are of the whole of it: its movements are several, each about its own.

export type SceneWords = { now: string; parts: readonly string[]; asides?: readonly string[] }
export const SCENE_WORDS = new Map<string, SceneWords>()
/** One scene with its words: here, and in the packs' own files (../packs). */
export const row = (s: Scene & { tags: readonly TagId[] }, now: string, parts: readonly string[], ...asides: string[]): Scene => {
  SCENE_WORDS.set(s.id, { now, parts, asides })
  return s
}
const both = (one: string) => [one, one]

// prettier-ignore
export const SCENES: readonly Scene[] = [
  row({ id: 'chat', tags: ['friends'], roles: [{ act: 'talk' }, { act: 'listen' }], by: ['square', 'step', 'lamp', 'well'], apart: 1.05, face: 'each', need: 'talk', gives: 0.6, secs: [15, 45], sign: { picture: 'talk' }, why: 'שיחה', odds: 1,
    lines: ['הבוקר ספרתי שלוש ציפורים. אולי זו הייתה אחת, שלוש פעמים.', 'אומרים שיהיה גשם. אומרים גם שלא.', 'באתי רק לרגע. זה היה לפני שעה.', 'והחתול? עדיין לא מדבר איתי.'] },
    '{מדבר|מדברת} [עם]', both('{פטפט|פטפטה} [עם]'), 'על מזג האוויר, ואחר כך על כל השאר', 'גם על השכנים, אבל רק דברים טובים', 'חמש דקות, שלוש פעמים'),
  row({ id: 'bench', tags: ['friends', 'rest'], roles: [{ act: 'sit-talk' }, { act: 'listen-chin' }], by: ['seat', 'table', 'rock'], apart: 0.8, face: 'one', need: 'talk', gives: 0.8, secs: [25, 60], sign: { picture: 'talk' }, why: 'שיחה בישיבה', odds: 1,
    lines: ['הספסל הזה זוכר הכול. מזל שהוא שותק.', 'פעם היה פה רק עץ אחד. והוא היה נמוך ממני.', 'אם יושבים מספיק זמן, כולם עוברים פה.'] },
    '{יושב|יושבת} לדבר [עם]', both('{ישב|ישבה} [עם] @ לשיחה ארוכה'), 'מה שנאמר שם, נשאר שם', 'השתיקות היו הכי נעימות'),
  row({ id: 'greet', tags: ['friends'], roles: [{ act: 'wave-big' }, { act: 'wave-big' }], by: ['square', 'step', 'grass'], apart: 1.8, face: 'each', need: 'talk', gives: 0.25, secs: [5, 8], sign: { picture: 'heart' }, why: 'שלום שלום', odds: 0.9,
    lines: ['כמה זמן! מאתמול!', 'בדיוק חשבתי עליך.', 'איזה יופי של כובע! אה, זה השיער.'] },
    '{אומר|אומרת} שלום [ל]', both('{אמר|אמרה} שלום [ל]'), 'שלום אחד גדול, שיספיק עד הערב'),
  row({ id: 'buy', tags: ['food', 'work'], roles: [{ act: 'give', life: 'baker' }, { act: 'receive' }], by: ['counter', 'stall'], in: ['shop'], apart: 0.9, face: 'each', need: 'work', gives: 0.08, secs: [8, 15], sign: { picture: 'bread' }, why: 'קונים לחם', odds: 0.8,
    lines: ['כמו אתמול, אבל טרי.', 'הקצה של הכיכר לא יגיע הביתה. הוא אף פעם לא מגיע.', 'עוד חם. כלומר, היה.'] },
    'בדוכן הלחם [עם]', ['{מכר|מכרה} לחם [ל]', '{קנה|קנתה} לחם [מ]'], 'הלחם עוד היה חם', 'מישהו נגס בו עוד לפני התשלום'),
  row({ id: 'carry', tags: ['work', 'friends'], roles: [{ act: 'carry-crate', who: 'grown' }, { act: 'carry-crate', who: 'grown' }], by: ['crates'], apart: 1.2, face: 'each', need: 'work', gives: 0.15, secs: [12, 25], sign: { hand: 'crate' }, why: 'סוחבים ארגזים יחד', odds: 1,
    lines: ['שמאלה. לא, השמאלה השנייה.', 'מה יש פה בפנים, אבנים?', 'אחת, שתיים, ו... רגע.'] },
    '{סוחב|סוחבת} ארגזים [עם]', both('{סחב|סחבה} ארגזים [עם]'), 'אף ארגז לא נפל. כמעט'),
  row({ id: 'lesson', tags: ['read'], roles: [{ act: 'explain', life: 'teacher' }, { act: 'listen-chin', who: 'kid' }], by: ['board', 'tree', 'square'], apart: 1.1, face: 'each', need: 'work', gives: 0.15, secs: [20, 45], sign: { picture: 'chalk' }, why: 'שיעור קטן', odds: 0.8,
    lines: ['למה לפרה יש ארבע קיבות?', 'זו שאלה מצוינת. עשר.', 'ומה אם התשובה היא ציור?', 'שלוש ועוד שתיים זה חמש. גם אצל התרנגולות.'] },
    'בשיעור קטן [עם]', ['{הסביר|הסבירה} משהו [ל], @', '{קיבל|קיבלה} שיעור קטן [מ], @'], 'התשובה הביאה איתה עוד שתי שאלות', 'מתברר שהכול מתחיל בפרות', 'זה היה אמור להיות קצר'),
  row({ id: 'share', tags: ['food', 'friends'], roles: [{ act: 'eat' }, { act: 'bite' }], by: ['seat', 'table'], apart: 0.8, face: 'one', need: 'food', gives: 0.6, secs: [20, 45], sign: { picture: 'food' }, why: 'אוכלים יחד', odds: 0.5,
    lines: ['כשחולקים, זה טעים יותר.', 'רק עוד ביס אחד אחרון. ואחריו האחרון באמת.', 'הפירורים שייכים לציפורים. זה החוק.'] },
    '{אוכל|אוכלת} [עם]', both('{אכל|אכלה} [עם] @'), 'הביס האחרון נשאר על הצלחת, מרוב נימוס', 'היונים ישבו קרוב וקיוו'),
  row({ id: 'play', tags: ['play', 'sport'], roles: [{ act: 'toss', who: 'kid' }, { act: 'clap' }], by: ['square', 'grass'], apart: 1.6, face: 'each', need: 'fun', gives: 0.7, secs: [20, 40], sign: { hand: 'ball' }, why: 'משחקים בכדור', odds: 0.9,
    lines: ['עוד פעם! עכשיו בעיניים עצומות!', 'זה נחשב. ברור שזה נחשב.', 'שש, שבע, שמונה... מהתחלה!'] },
    '{משחק|משחקת} [עם]', both('{שיחק|שיחקה} [עם] בכדור'), 'הכדור ניצח', 'התוצאה: הרבה נגד הרבה', 'הכדור ביקר גם בעץ, וירד לבד'),
  row({ id: 'music', tags: ['music', 'dance'], roles: [{ act: 'guitar', who: 'grown' }, { act: 'step-touch' }], by: ['square', 'grass'], apart: 1.5, face: 'each', need: 'fun', gives: 0.7, secs: [25, 50], sign: { hand: 'guitar' }, why: 'מוזיקה בחוץ', odds: 0.6,
    lines: ['רק הפזמון. ושוב הפזמון.', 'הרגליים התחילו לבד.', 'איך ממשיך השיר? לא חשוב, לה לה לה.'] },
    'במוזיקה בחוץ, [עם]', ['{ניגן|ניגנה} [ל] @', '{רקד|רקדה} @ לצלילי הגיטרה, יחד [עם]'], 'השיר נגמר, הרגליים עוד לא', 'השכנים ביקשו עוד אחד'),
  row({ id: 'hug', tags: ['love'], roles: [{ act: 'hug-child', who: 'grown' }, { act: 'hug-up', who: 'kid' }], by: ['step', 'square'], apart: 0.45, face: 'each', need: 'talk', gives: 0.5, secs: [6, 10], sign: { picture: 'heart' }, why: 'חיבוק', odds: 0.7,
    lines: ['גדלת מאז אתמול!', 'ועוד אחד, לדרך.', 'חיבוק כזה מספיק לשבוע. טוב, ליומיים.'] },
    '{מחבק|מחבקת} [את]', both('{חיבק|חיבקה} [את]'), 'כזה עם נדנוד לצדדים'),
  row({ id: 'story', tags: ['read', 'love'], roles: [{ act: 'read', who: 'grown' }, { act: 'listen-chin', who: 'kid' }], by: ['seat', 'table'], apart: 0.8, face: 'one', need: 'rest', gives: 0.7, secs: [30, 60], sign: { hand: 'book' }, why: 'סיפור על הספסל', odds: 0.6,
    lines: ['ואז הדוב אמר... רגע, איפה היינו?', 'עוד עמוד אחד. קטן.', 'הסוף טוב. זה כבר נבדק.'] },
    'באמצע סיפור [עם]', ['{הקריא|הקריאה} סיפור [ל] @', '{שמע|שמעה} סיפור [מ] @'], 'את הקול של הדוב עשו ביחד', 'הדוב ניצח. הוא תמיד מנצח'),
  row({ id: 'bee-talk', tags: ['animals', 'friends'], roles: [{ act: 'talk-clasp', life: 'beekeeper' }, { act: 'listen' }], by: ['hives', 'flowers', 'pots'], apart: 1.1, face: 'each', need: 'talk', gives: 0.6, secs: [15, 35], sign: { picture: 'bee' }, why: 'שיחה על דבורים', odds: 1,
    lines: ['הן רוקדות כדי לספר איפה הפרחים.', 'אחת מהן הנהנה. נדמה לי.', 'בשקט. המלכה נחה.'] },
    '{מדבר|מדברת} [עם] על דבורים', ['{סיפר|סיפרה} [ל] על הדבורים', '{שמע|שמעה} [מ] על הדבורים'], 'מתברר שהן רוקדות'),
  row({ id: 'scarf', tags: ['love', 'art'], roles: [{ act: 'give', life: 'knitter' }, { act: 'receive' }], by: ['square', 'step', 'lamp'], apart: 0.9, face: 'each', need: 'talk', gives: 0.6, secs: [6, 12], sign: { picture: 'gift' }, why: 'צעיף במתנה', odds: 0.7,
    lines: ['ארוך? זה גם לשנה הבאה.', 'שני צבעים, כי האדום נגמר באמצע.', 'זה צעיף. או שמיכה צרה.'] },
    'עם צעיף במתנה, [עם]', ['{נתן|נתנה} [ל] צעיף חדש', '{קיבל|קיבלה} [מ] צעיף חדש'], 'הוא מגיע עד הברכיים, וזה בסדר'),
  row({ id: 'supper', tags: ['food', 'drink', 'friends'], roles: [{ act: 'eat' }, { act: 'sit-talk' }, { act: 'drink' }], by: ['table', 'seat'], apart: 0.8, face: 'one', need: 'food', gives: 0.7, secs: [25, 50], sign: { hand: 'plate', picture: 'food' }, why: 'שולחן לשלושה', odds: 0.8,
    lines: ['מי שמגיש את הסלט, מדבר ראשון.', 'שלוש כפיות ועוגה אחת. זה כבר תרגיל.', 'עוד כיסא היה נכנס פה. קטן.'] },
    '{יושב|יושבת} לאכול [עם]', ['{אכל|אכלה} יחד [עם] @', '{ישב|ישבה} לשולחן [עם]', '{הרים|הרימה} כוס [עם] @'], 'שלושה דיברו, ואף אחד לא הקשיב. היה נהדר', 'המלח עשה שני סיבובים'),
  row({ id: 'queue', tags: ['food', 'friends'], roles: [{ act: 'give', life: 'baker' }, { act: 'receive' }, { act: 'pockets' }], by: ['counter', 'stall'], in: ['shop'], apart: 0.9, face: 'each', need: 'work', gives: 0.1, secs: [15, 25], sign: { picture: 'bread' }, why: 'תור בדוכן', odds: 0.7,
    lines: ['אני אחרי מי שלפניי.', 'רק שאלה קטנה, ואולי שתי כיכרות.', 'תור של שניים זה כבר אירוע.'] },
    'בתור ללחם [עם]', ['{הגיש|הגישה} לחם לכל התור: [ל]', '{היה|הייתה} {ראשון|ראשונה} בתור ללחם, [עם]', '{חיכה|חיכתה} בתור ללחם [עם]'], 'התור התקדם, ואז חזר לדבר', 'מישהו נתן את המקום שלו, ומיד התחרט'),
  row({ id: 'five', tags: ['friends', 'play'], roles: [{ act: 'five' }, { act: 'five', who: 'kid' }], by: ['square', 'step', 'lamp'], apart: 0.85, face: 'each', need: 'fun', gives: 0.35, secs: [5, 8], sign: { picture: 'laugh' }, why: 'כיף', odds: 0.6,
    lines: ['כיף! לא, יותר גבוה!', 'היד עוד מצלצלת.', 'ועכשיו בלי להסתכל.'] },
    '{נותן|נותנת} כיף [ל]', both('{נתן|נתנה} כיף [ל]'), 'הראשון היה באוויר. השני הצליח'),
  row({ id: 'whisper', tags: ['friends'], roles: [{ act: 'whisper' }, { act: 'listen' }], by: ['tree', 'lamp', 'fence', 'arch', 'step'], apart: 0.55, face: 'each', need: 'talk', gives: 0.5, secs: [8, 16], sign: { picture: 'talk' }, why: 'סוד', odds: 0.6,
    lines: ['פששש... אבל זה רק בינינו.', 'לא סיפרתי לאף אחד. כמעט.', 'בקול יותר קטן. העץ מקשיב.'] },
    '{מתלחש|מתלחשת} [עם]', ['{לחש|לחשה} סוד [ל]', '{שמע|שמעה} סוד [מ]'], 'עד הערב ידעו את זה גם היונים', 'היה מדובר בעוגה'),
  row({ id: 'hand', tags: ['love', 'rest'], roles: [{ act: 'hold-child', who: 'grown' }, { act: 'hold-adult', who: 'kid' }], by: ['statue', 'flowers', 'tree', 'fence', 'square'], apart: 0.45, face: 'one', need: 'rest', gives: 0.5, secs: [12, 25], sign: { picture: 'heart' }, why: 'יד ביד', odds: 0.6,
    lines: ['רואים? שם. לא, קצת יותר שם.', 'עוד צעד קטן. זהו, מפה רואים הכי טוב.', 'עוד דקה אחת להסתכל, ואז עוד אחת.'] },
    '{עומד|עומדת} יד ביד [עם]', both('{עמד|עמדה} יד ביד [עם] @'), 'אף אחד לא זכר מי הושיט יד קודם'),
  row({ id: 'mend', tags: ['fix'], roles: [{ act: 'hammer', who: 'grown' }, { act: 'fix', who: 'grown' }], by: ['fence', 'wall'], apart: 1.1, face: 'one', need: 'work', gives: 0.2, secs: [20, 40], sign: { hand: 'hammer', picture: 'tools' }, why: 'מתקנים יחד', odds: 0.7,
    lines: ['להחזיק פה. לא פה, פה.', 'זה לא עקום. זה אופי.', 'נשאר בורג אחד. הוא בטח היה מיותר.'] },
    '{מתקן|מתקנת} משהו [עם]', both('{תיקן|תיקנה} משהו [עם] @'), 'אחד החזיק, אחד דפק, ושניהם נתנו עצות', 'זה מחזיק. לא לגעת'),
  row({ id: 'show-flower', tags: ['garden'], roles: [{ act: 'point' }, { act: 'nod' }], by: ['flowers', 'pots'], apart: 0.9, face: 'one', need: 'fun', gives: 0.4, secs: [10, 20], sign: { picture: 'flower' }, why: 'פרח חדש', odds: 0.6,
    lines: ['הנה הוא. אתמול הוא עוד היה עלה.', 'זה פרח, או שזה עלה עם שאיפות?', 'לא לנשום חזק, הוא חדש פה.'] },
    'מול פרח חדש, [עם]', ['{הראה|הראתה} פרח חדש [ל]', '{הציץ|הציצה} בפרח חדש [עם]'], 'הפרח הסמיק. או שזה הצבע שלו'),
  row({ id: 'hora', tags: ['dance', 'music', 'friends'], roles: [{ act: 'hora' }, { act: 'hora' }, { act: 'hora' }], by: ['square', 'grass'], apart: 1.2, face: 'each', need: 'fun', gives: 0.9, secs: [20, 40], sign: { picture: 'music' }, why: 'הורה', odds: 0.8,
    lines: ['ימינה! זה ימינה של מי?', 'עוד סיבוב אחד. הבטחתם גם קודם.', 'מי שמסתחרר, מסתחרר בכיוון של כולם.'] },
    '{רוקד|רוקדת} הורה [עם]', ['{רקד|רקדה} הורה [עם] @', '{רקד|רקדה} הורה [עם] @', '{רקד|רקדה} הורה [עם] @'], 'שלושה זה כבר מעגל', 'הכיכר הסתובבה עוד קצת גם אחרי שעצרו'),
  row({ id: 'dance-class', tags: ['dance', 'play'], roles: [{ act: 'disco', who: 'kid' }, { act: 'step-touch', who: 'grown' }], by: ['square', 'grass'], apart: 1.4, face: 'each', need: 'fun', gives: 0.7, secs: [20, 40], sign: { picture: 'music' }, why: 'שיעור ריקוד', odds: 0.7,
    lines: ['לא ככה. ככה! כמו ספגטי!', 'קודם יד אחת לשמיים, ואז להתחרט.', 'הברכיים שלי מלפני הריקוד הזה.'] },
    'בשיעור ריקוד [עם]', ['{לימד|לימדה} ריקוד חדש: [את]', '{למד|למדה} ריקוד חדש [מ]'], 'הצעד השלישי עדיין סודי'),
  row({ id: 'statues', tags: ['play'], roles: [{ act: 'count' }, { act: 'proud', who: 'kid' }], by: ['square', 'statue', 'grass'], apart: 1.5, face: 'each', need: 'fun', gives: 0.6, secs: [15, 30], sign: { picture: 'look' }, why: 'משחק הפסלים', odds: 0.8,
    lines: ['אחת, שתיים, שלוש, דג מלוח!', 'זה לא אני זזתי. זה האף.', 'פסל לא צוחק. פסל לא צוחק!'] },
    'במשחק הפסלים [עם]', both('{שיחק|שיחקה} במשחק הפסלים [עם]'), 'שני הצדדים ניצחו, לטענתם'),
  row({ id: 'photo-two', tags: ['art', 'friends'], roles: [{ act: 'photo' }, { act: 'wave-two' }, { act: 'thumb' }], by: ['square', 'statue'], apart: 1.6, face: 'each', need: 'fun', gives: 0.5, secs: [10, 18], sign: { hand: 'phone', picture: 'look' }, why: 'תמונה למזכרת', odds: 0.9,
    lines: ['להגיד גבינה! מי באמת אוהב גבינה?', 'עוד אחת. מישהו עצם עיניים, אולי אני.', 'להצטופף! עוד! זהו, זה יותר מדי.'] },
    'בתמונה למזכרת [עם]', ['{צילם|צילמה} [את]', '{הצטלם|הצטלמה} [עם]', '{הצטלם|הצטלמה} [עם]'], 'חצי אצבע יצאה מצוין', 'בתמונה השלישית כולם כבר צחקו באמת'),
  row({ id: 'measure', tags: ['art', 'looks'], roles: [{ act: 'hang', life: 'knitter' }, { act: 'proud' }], by: ['square', 'step', 'lamp'], apart: 0.9, face: 'each', need: 'work', gives: 0.15, secs: [10, 20], sign: { picture: 'yarn' }, why: 'מדידה לסוודר', odds: 0.6,
    lines: ['לעמוד ישר. עוד קצת. לנשום מותר.', 'שרוול אחד יותר ארוך, שיהיה ממה לבחור.', 'גדלת, או שהמטר התכווץ?'] },
    'במדידה לסוודר [עם]', ['{מדד|מדדה} סוודר [ל]', '{עמד|עמדה} בלי לזוז למדידת סוודר, [עם]'], 'הסרט נגמר לפני הגב', 'הסוודר יהיה מוכן לחורף. לא ברור איזה'),
  row({ id: 'joke', tags: ['friends', 'feel'], roles: [{ act: 'talk-round' }, { act: 'laugh-slap' }], by: ['square', 'lamp', 'step', 'bikes'], apart: 1, face: 'each', need: 'fun', gives: 0.5, secs: [10, 20], sign: { picture: 'laugh' }, why: 'בדיחה', odds: 0.6,
    lines: ['למה התרנגולת חצתה את הכיכר? כי הלחם היה בצד השני.', 'רגע, רגע, שכחתי את הסוף. אה, זה היה הסוף.', 'שמעתי אותה כבר, אבל לא ככה.'] },
    'באמצע בדיחה [עם]', ['{סיפר|סיפרה} בדיחה [ל]', '{שמע|שמעה} בדיחה [מ], ו{צחק|צחקה} עוד לפני הסוף'], 'את הסוף סיפרו פעמיים'),
  row({ id: 'stargaze', tags: ['nature', 'friends'], roles: [{ act: 'point' }, { act: 'sky' }], by: ['square', 'grass', 'step', 'lamp'], apart: 0.8, face: 'one', need: 'talk', gives: 0.6, secs: [15, 35], sign: { picture: 'star' }, why: 'כוכבים ביחד', odds: 1, hours: [19.5, 25],
    lines: ['הדוב הגדול. ולידו, מחבת עם שאיפות.', 'זה כוכב, או מטוס שמאוד לא ממהר?', 'משאלה אחת לכל אחד. בלי להתמקח.'] },
    '{מסתכל|מסתכלת} על הכוכבים [עם]', both('{הסתכל|הסתכלה} על הכוכבים [עם]'), 'נמצא כוכב חדש. הוא קיבל שם זמני: קציצה'),
  // (where it stands and where it comes to are both among `by`: the scene is at a place of its own from its first moment to its last)
  // (two carry one thing: one comes to it first and it does not come up; with the other it does, and they walk it to its place, the first of them backwards)
  row({ id: 'bench-move', tags: ['work', 'friends'], roles: [{ act: 'end-front', who: 'grown' }, { act: 'end-back', who: 'grown' }], by: ['stand'], apart: apartFor(BENCH), face: 'each', need: 'work', gives: 0.15, secs: [20, 60], sign: { picture: 'seat' }, why: 'ספסל כבד מדי לאחד', odds: 0.8,
    haul: { what: 'bench', kg: HEFT.bench[0], to: ['stand'] },
    lines: ['אחת, שתיים, ו... הופ.', 'לאט, לאט. אני הולך אחורה.', 'ממה הוא עשוי, מאבן?', 'עוד קצת. עוד קצת. מספיק.'] },
    '{סוחב|סוחבת} ספסל [עם]', ['{ניסה|ניסתה} להזיז ספסל לבד, ובסוף {סחב|סחבה} אותו [עם]', '{בא|באה} לעזור [ל] לסחוב ספסל'], 'אחד מהם הלך אחורה כל הדרך, ולא נתקל בכלום', 'הספסל הגיע למקום. הגב עוד בדרך'),
  row({ id: 'bench-back', tags: ['work', 'friends'], roles: [{ act: 'end-front', who: 'grown' }, { act: 'end-back', who: 'grown' }], by: ['stand'], apart: apartFor(BENCH), face: 'each', need: 'work', gives: 0.15, secs: [20, 60], hours: [15, 21], sign: { picture: 'seat' }, why: 'הספסל חוזר לקיר', odds: 0.8,
    haul: { what: 'bench', kg: HEFT.bench[0], to: ['stand'], back: true },
    lines: ['הוא נהיה כבד יותר מהבוקר, או שזה אני?', 'שלא יירטב בלילה, המסכן.', 'ימינה. הימין של הספסל.'] },
    '{מחזיר|מחזירה} את הספסל לקיר [עם]', both('{החזיר|החזירה} את הספסל לקיר [עם]'), 'הקיר כבר התגעגע', 'מחר הוא ייצא שוב'),

]
