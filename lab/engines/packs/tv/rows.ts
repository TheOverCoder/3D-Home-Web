import { row } from '../../life/offers'
import type { PackRows } from '../pack'

// The hours and the odds keep the ten apart: most evenings somebody watches, a goal and a sad film come now and then.

// prettier-ignore
export const ROWS: PackRows = {
  offers: [
    row({ id: 'tv-watch', act: 'tv-watch', by: ['tv'], in: ['living'], need: 'rest', gives: 0.6, secs: [40, 110], sign: { picture: 'look' }, why: 'טלוויזיה', roof: true, hours: [15, 25] }, 'רואה טלוויזיה', '{ראה|ראתה} טלוויזיה', 'רק פרק אחד. טוב, שניים', 'הספה כבר לא זזה בלי {אותו|אותה}'),
    row({ id: 'tv-zap', act: 'tv-zap', by: ['tv'], in: ['living'], need: 'rest', gives: 0.25, secs: [15, 30], sign: { picture: 'look' }, why: 'אין מה לראות', roof: true, hours: [16, 26] }, '{מזפזף|מזפזפת} בין הערוצים', '{זפזף|זפזפה} בין כל הערוצים', 'מאה ערוצים, ואף אחד מהם לא', 'חזרה לערוץ הראשון. כמו תמיד'),
    row({ id: 'tv-snack', act: 'tv-snack', by: ['tv'], in: ['living'], need: 'food', gives: 0.3, secs: [25, 55], sign: { picture: 'food' }, why: 'פופקורן וסרט', roof: true, hours: [17, 25] }, '{מנשנש|מנשנשת} מול הטלוויזיה', '{נשנש|נשנשה} מול הטלוויזיה', 'הקערה נגמרה לפני הסרט', 'הפופקורן האחרון הוא תמיד הכי טוב'),
    row({ id: 'tv-lean', act: 'tv-lean', by: ['tv'], in: ['living', 'bar'], need: 'fun', gives: 0.5, secs: [30, 70], sign: { picture: 'look', line: 'קדימה, קדימה...' }, why: 'משחק מותח', roof: true, hours: [18, 23] }, 'צופה במשחק מותח', '{צפה|צפתה} במשחק עד הסוף', 'השופט לא ראה. הכיסא ראה הכול'),
    row({ id: 'tv-goal', act: 'tv-goal', by: ['tv'], in: ['living', 'bar'], need: 'fun', gives: 0.6, secs: [20, 35], sign: { picture: 'heart', line: 'גול!' }, why: 'גול בדקה האחרונה', roof: true, hours: [18, 23], odds: 0.3 }, '{קופץ|קופצת} מהכיסא: גול!', '{ראה|ראתה} גול בדקה האחרונה', 'את הצעקה שמעו גם השכנים'),
    row({ id: 'tv-doze', act: 'tv-doze', by: ['tv'], in: ['living'], need: 'rest', gives: 0.5, secs: [40, 90], sign: { picture: 'sleep' }, why: 'סוף הסרט', roof: true, hours: [21, 27] }, '{נרדם|נרדמת} מול הטלוויזיה', '{נרדם|נרדמה} מול הטלוויזיה', '"לא ישנתי, רק עצמתי עיניים"', 'איך נגמר הסרט? עד היום לא ידוע'),
    row({ id: 'tv-cry', act: 'tv-cry', by: ['tv'], in: ['living'], need: 'fun', gives: 0.35, secs: [25, 50], sign: { hand: 'tissue' }, why: 'סרט עצוב', roof: true, hours: [19, 25], odds: 0.4 }, 'בוכה מול סרט עצוב', '{בכה|בכתה} מול סרט עצוב', 'הכלב בסרט חזר הביתה בסוף. הממחטה לא שרדה'),
    row({ id: 'tv-floor', act: 'tv-floor', by: ['screen'], in: ['living'], need: 'fun', gives: 0.5, secs: [30, 80], sign: { picture: 'look' }, why: 'סרט מצויר', who: 'kid', roof: true, hours: [14, 20] }, 'רואה סרט מצויר על השטיח', '{ראה|ראתה} סרט מצויר על השטיח', 'קרוב מדי למסך. כרגיל'),
    row({ id: 'tv-fix', act: 'tv-fix', by: ['screen'], in: ['living'], need: 'work', gives: 0.1, secs: [15, 25], sign: { picture: 'tools' }, why: 'המסך מהבהב', roof: true, odds: 0.4 }, '{מתקן|מתקנת} את הטלוויזיה בדפיקה', '{תיקן|תיקנה} את הטלוויזיה בשתי דפיקות', 'זה עבד. אסור לשאול למה'),
    row({ id: 'gamepad', act: 'gamepad', by: ['tv'], in: ['living', 'play'], need: 'fun', gives: 0.6, secs: [40, 100], sign: { hand: 'gamepad' }, why: 'עוד שלב אחד', roof: true, hours: [14, 24] }, '{משחק|משחקת} במשחק מסך', '{שיחק|שיחקה} במשחק מסך', 'השלב הבא באמת האחרון', 'הגוף פונה ימינה. המכונית על המסך פחות'),
  ],
  scenes: [],
}
