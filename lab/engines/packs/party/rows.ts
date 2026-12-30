import { row } from '../../life/offers'
import { row as scene } from '../../life/scenes'
import type { PackRows } from '../pack'

// What is done at a party and at a bar, and nowhere else (`in`, src/life/areas.ts). At a party there is juice and anybody may
// come; a bar is for the grown (18), and so is each row of it. What has beer or a strong drink in it is only for who likes a
// glass (`tipsy`: never one who wears a headscarf, src/life/who.ts). The places' own hours are the areas'.

// prettier-ignore
export const ROWS: PackRows = {
  offers: [
    row({ id: 'party-jump', act: 'party-jump', by: ['square'], in: ['party'], need: 'fun', gives: 0.6, secs: [15, 30], sign: { picture: 'music' }, why: 'השיר הכי טוב', roof: true }, '{קופץ|קופצת} עם המוזיקה', '{קפץ|קפצה} עם המוזיקה @', 'הרצפה החזיקה מעמד', 'השיער הגיע לתקרה לפני הראש'),
    row({ id: 'step-glass', act: 'step-glass', by: ['square', 'wall'], in: ['party'], need: 'fun', gives: 0.45, secs: [20, 45], sign: { hand: 'juice' }, why: 'ריקוד זהיר', roof: true }, '{רוקד|רוקדת} לאט עם כוס', '{רקד|רקדה} לאט עם כוס ביד', 'אף טיפה לא נשפכה', 'צעד ימינה, לגימה, צעד שמאלה'),
    row({ id: 'confetti', act: 'confetti', by: ['square'], in: ['party'], need: 'fun', gives: 0.5, secs: [10, 20], sign: { hand: 'confetti' }, why: 'קונפטי באוויר', roof: true }, '{זורק|זורקת} קונפטי', '{זרק|זרקה} קונפטי על כולם', 'את הקונפטי ימצאו בבית גם בעוד שנה'),
    row({ id: 'party-horn', act: 'party-horn', by: ['square', 'wall', 'seat'], in: ['party'], need: 'fun', gives: 0.4, secs: [8, 16], sign: { hand: 'partyhorn', line: 'פוּווווו!' }, why: 'צפצפה של מסיבות', roof: true }, '{צופר|צופרת} בצפצפה', '{צפר|צפרה} בצפצפה עד שנגמר האוויר', 'הכלב של השכנים ענה', 'זה היה תו אחד, אבל ארוך'),
    row({ id: 'cake-bite', act: 'cake-bite', by: ['beside', 'wall', 'square'], in: ['party'], need: 'food', gives: 0.6, secs: [20, 40], sign: { hand: 'cakeplate' }, why: 'פרוסת עוגה', roof: true }, '{אוכל|אוכלת} עוגה בעמידה', '{אכל|אכלה} פרוסת עוגה', '"רק טעימה", בפעם השלישית', 'הדובדבן נשמר לסוף'),
    row({ id: 'shy-wall', act: 'shy-wall', by: ['wall'], in: ['party'], need: 'rest', gives: 0.35, secs: [15, 35], sign: { line: 'הרגל שלי כבר רוקדת', picture: 'music' }, why: 'עוד רגע, ליד הקיר', roof: true }, '{ביישן|ביישנית} ליד הקיר', '{עמד|עמדה} ליד הקיר, ורק הרגל רקדה', 'הקיר היה מאוד נחמד', 'השיר הבא. בטוח השיר הבא'),

    row({ id: 'bar-lean', act: 'bar-lean', by: ['counter'], in: ['bar'], from: 18, only: ['tipsy'], need: 'rest', gives: 0.45, secs: [25, 50], sign: { hand: 'beer' }, why: 'כוס על הבר', roof: true }, '{נשען|נשענת} על הבר עם כוס', '{נשען|נשענה} על הבר עם כוס', 'הברמן כבר יודע מה הסיפור', 'המרפק מצא את המקום הקבוע שלו'),
    row({ id: 'stool-spin', act: 'stool-spin', by: ['seat'], in: ['bar'], from: 18, need: 'fun', gives: 0.35, secs: [10, 20], sign: { picture: 'laugh', line: 'עוד סיבוב אחד' }, why: 'כיסא שמסתובב', roof: true }, '{מסתובב|מסתובבת} על כיסא הבר', '{הסתובב|הסתובבה} על כיסא הבר', 'החדר המשיך עוד קצת לבד'),
    row({ id: 'order', act: 'order', by: ['counter'], in: ['bar'], from: 18, need: 'talk', gives: 0.25, secs: [8, 16], sign: { line: 'אחת כזאת, בבקשה!', picture: 'talk' }, why: 'הזמנה בבר', roof: true }, '{מזמין|מזמינה} משהו בבר', '{הזמין|הזמינה} משהו בבר', 'גם מי שלא הזמין קיבל בוטנים'),
    row({ id: 'tap-pour', act: 'tap-pour', by: ['stall'], in: ['bar'], from: 18, only: ['tipsy'], need: 'work', gives: 0.15, secs: [16, 32], sign: { hand: 'beer' }, why: 'מוזגים מהברז', roof: true }, '{מוזג|מוזגת} מהברז', '{מזג|מזגה} כוסות מהברז', 'שתי אצבעות של קצף, לא יותר', 'הכוס החליקה על הדלפק ועצרה בדיוק במקום'),
    row({ id: 'shaker', act: 'shaker', by: ['stall'], in: ['bar'], from: 18, only: ['tipsy'], need: 'work', gives: 0.15, secs: [10, 20], sign: { hand: 'shaker', picture: 'music' }, why: 'משהו מיוחד בשייקר', roof: true }, '{מנער|מנערת} שייקר', '{ניער|ניערה} שייקר ליד האוזן', 'הקרח ניגן יפה', 'המתכון סודי. גם למי שהמציא אותו'),
    row({ id: 'bar-sleep', act: 'bar-sleep', by: ['seat'], in: ['bar'], from: 18, only: ['tipsy'], need: 'rest', gives: 0.5, secs: [25, 50], sign: { picture: 'sleep', line: 'רק עוצמים עיניים לרגע' }, why: 'הבר נוח הלילה', hours: [22.5, 27], roof: true, clearOf: { under: 18, m: 6 }, odds: 1 }, '{ישן|ישנה} על הבר', '{נרדם|נרדמה} על הבר', 'מישהו כיסה {אותו|אותה} בשקט במגבת', 'הדלפק התגלה ככרית לא רעה'),
  ],
  scenes: [
    scene({ id: 'candles', tags: ['food', 'friends'], roles: [{ act: 'clap' }, { act: 'candles' }, { act: 'clap-low' }], by: ['beside'], in: ['party'], apart: 0.62, face: 'one', need: 'fun', gives: 0.8, secs: [14, 21], sign: { picture: 'star' }, why: 'מכבים את הנרות', odds: 1.6,
      lines: ['עוד נר אחד! לא, זה הדובדבן.', 'משאלה! ולא מגלים!', 'פעם אחת, וכל הנרות ביחד.'] },
      'ליד העוגה והנרות, [עם]', ['{מחא|מחאה} כפיים ליד העוגה, [עם]', '{כיבה|כיבתה} את כל הנרות [עם]', '{שר|שרה} ליד העוגה [עם]'], 'נר אחד נדלק שוב, ונחשב', 'המשאלה נשמרה בסוד. כמעט'),
    scene({ id: 'toast', tags: ['friends', 'food'], roles: [{ act: 'toast' }, { act: 'toast' }, { act: 'toast' }], by: ['square'], in: ['party'], apart: 1.15, face: 'each', need: 'talk', gives: 0.7, secs: [12, 24], sign: { hand: 'juice' }, why: 'לחיים, עם מיץ', odds: 1.2,
      lines: ['לחיי מי שהביא את העוגה!', 'רציתי להגיד כמה מילים. שכחתי אותן.', 'לחיים! ומי שלא הרים, שיביא קרח.'] },
      '{מרים|מרימה} כוס [עם]', ['{הרים|הרימה} כוס [עם]', '{הרים|הרימה} כוס [עם]', '{הרים|הרימה} כוס [עם]'], 'הנאום היה קצר, והמיץ היה קר'),
    scene({ id: 'dance-circle', tags: ['dance', 'friends'], roles: [{ act: 'circle-star' }, { act: 'circle-clap' }, { act: 'circle-clap' }, { act: 'circle-clap' }, { act: 'circle-clap' }], by: ['square'], in: ['party'], apart: 1.15, face: 'middle', need: 'fun', gives: 0.9, secs: [18, 36], sign: { picture: 'music' }, why: 'מעגל רוקדים', odds: 1.2,
      lines: ['לאמצע! לאמצע!', 'הברכיים האלה לא יודעות מה זה שקט.', 'עוד פעם את הבעיטה הזאת!'] },
      'במעגל של ריקודים [עם]', ['{רקד|רקדה} באמצע המעגל, וסביבו {ראה|ראתה} [את]', '{מחא|מחאה} כפיים במעגל [עם]', '{מחא|מחאה} כפיים במעגל [עם]', '{מחא|מחאה} כפיים במעגל [עם]', '{מחא|מחאה} כפיים במעגל [עם]'], 'המעגל קטן ונהיה חם', 'הכפיים הלכו לפני המוזיקה'),
    scene({ id: 'train', tags: ['dance', 'friends'], roles: [{ act: 'train-lead' }, { act: 'train' }, { act: 'train' }], by: ['square'], in: ['party'], apart: 0.52, face: 'file', need: 'fun', gives: 0.8, secs: [16, 30], sign: { picture: 'music' }, why: 'רכבת!', odds: 1.2,
      lines: ['טו טוווו! כולם לעלות!', 'התחנה הבאה: העוגה.', 'מי דורך לי על הנעל? זה אני.'] },
      'ברכבת של רוקדים [עם]', ['{הוביל|הובילה} רכבת של רוקדים: [את]', '{רקד|רקדה} ברכבת [עם]', '{רקד|רקדה} ברכבת [עם]'], 'הרכבת איחרה, אבל אף אחד לא מיהר'),
    scene({ id: 'train-long', tags: ['dance', 'friends'], roles: [{ act: 'train-lead' }, { act: 'train' }, { act: 'train' }, { act: 'train' }, { act: 'train' }], by: ['square'], in: ['party'], apart: 0.52, face: 'file', need: 'fun', gives: 0.9, secs: [18, 34], sign: { picture: 'laugh' }, why: 'רכבת ארוכה', odds: 0.8,
      lines: ['הקרון האחרון, הכול בסדר שם?', 'זהירות בסיבוב, יש צלחות!', 'עוד קרון אחד ונגמר החדר.'] },
      'ברכבת ארוכה של רוקדים [עם]', ['{הוביל|הובילה} רכבת ארוכה: [את]', '{רקד|רקדה} ברכבת ארוכה [עם]', '{רקד|רקדה} ברכבת ארוכה [עם]', '{רקד|רקדה} ברכבת ארוכה [עם]', '{רקד|רקדה} ברכבת ארוכה [עם]'], 'הקטר והקרון האחרון כמעט נפגשו'),
    scene({ id: 'party-selfie', tags: ['friends', 'phone'], roles: [{ act: 'selfie' }, { act: 'selfie-in' }], by: ['square', 'wall'], in: ['party'], from: 13, apart: 0.52, face: 'one', need: 'fun', gives: 0.5, secs: [14, 24], sign: { hand: 'phone', picture: 'look' }, why: 'סלפי ביחד', odds: 1,
      lines: ['רק החצי השני של הפנים נכנס.', 'עוד אחת, עצמתי עיניים. שתיהן.', 'אל תזוזו! זה אני זזתי.'] },
      'עושה סלפי [עם]', ['{צילם|צילמה} סלפי [עם]', '{נדחס|נדחסה} לסלפי [עם]'], 'בתמונה יש שני חיוכים ואוזן אחת', 'זאת התמונה שתהיה על המקרר'),
    scene({ id: 'bar-joke', tags: ['drink', 'friends'], roles: [{ act: 'joke-tell' }, { act: 'joke-laugh' }], by: ['counter'], in: ['bar'], from: 18, only: ['tipsy'], apart: 0.75, face: 'one', need: 'talk', gives: 0.7, secs: [20, 35], sign: { picture: 'laugh' }, why: 'בדיחה על הבר', odds: 1.4,
      lines: ['נכנסת תרנגולת לבר, והברמן אומר: מוקדם לך.', 'לא לצחוק עדיין, הסוף עוד לא הגיע.', 'סיפרו לי אותה אתמול. היא השתפרה.'] },
      'באמצע בדיחה על הבר [עם]', ['{סיפר|סיפרה} בדיחה על הבר [ל]', '{צחק|צחקה} מבדיחה על הבר, [עם]'], 'הדלפק קיבל שלוש מכות, מרוב צחוק', 'את הסוף לא שמע אף אחד'),
  ],
}
