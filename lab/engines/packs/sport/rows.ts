import { row } from '../../life/offers'
import type { PackRows } from '../pack'

// All of them have `odds`: now and then somebody does one, so a place is no gym (who likes `sport` does them more, by the
// tag of the act). What the dumbbell weighs keeps it from whoever is too weak for it.
// prettier-ignore
export const ROWS: PackRows = {
  offers: [
    row({ id: 'squats', act: 'squats', by: ['grass'], need: 'fun', gives: 0.4, secs: [15, 30], sign: { picture: 'ten', line: 'עוד שניים... עוד אחד...' }, why: 'סקוואטים', dry: true, hours: [6, 11], odds: 0.4 }, 'עושה סקוואטים', '{עשה|עשתה} סקוואטים @', 'הברכיים ספרו בקול'),
    row({ id: 'curls', act: 'curls', by: ['step', 'wall'], need: 'fun', gives: 0.45, secs: [20, 40], sign: { hand: 'dumbbell' }, why: 'משקולות', from: 13, kg: 8, dry: true, hours: [7, 20], odds: 0.5 }, '{מרים|מרימה} משקולת', '{הרים|הרימה} משקולת', 'הרביעית הייתה האחרונה. כך החליטה היד'),
    row({ id: 'jog-spot', act: 'jog-spot', by: ['step', 'grass'], need: 'fun', gives: 0.4, secs: [15, 35], sign: { picture: 'sun' }, why: 'ריצה במקום', dry: true, hours: [5, 10], odds: 0.5 }, '{רץ|רצה} במקום', '{רץ|רצה} במקום', 'רבע שעה של ריצה, ועדיין באותו מקום'),
    row({ id: 'box', act: 'box', by: ['wall'], need: 'fun', gives: 0.5, secs: [15, 35], sign: { picture: 'star' }, why: 'אימון אגרוף', dry: true, hours: [7, 20], odds: 0.4 }, '{מתאמן|מתאמנת} באגרוף, מול האוויר', '{התאמן|התאמנה} באגרוף מול האוויר', 'האוויר הפסיד בנקודות'),
    row({ id: 'yoga-tree', act: 'yoga-tree', by: ['grass'], need: 'rest', gives: 0.45, secs: [25, 50], sign: { picture: 'leaf' }, why: 'יוגה', dry: true, hours: [5.5, 11], odds: 0.5 }, 'עושה יוגה', '{עמד|עמדה} על רגל אחת, כמו עץ', 'גם עץ אמיתי זז קצת ברוח'),
    row({ id: 'plank', act: 'plank', by: ['grass'], need: 'fun', gives: 0.35, secs: [15, 25], sign: { picture: 'think' }, why: 'פלאנק', dry: true, hours: [6, 19], odds: 0.3 }, 'עושה פלאנק', '{החזיק|החזיקה} פלאנק שלם', 'דקה אחת. בפנים זה הרגיש כמו שעה'),
    row({ id: 'sit-ups', act: 'sit-ups', by: ['grass'], need: 'fun', gives: 0.4, secs: [15, 30], sign: { picture: 'ten' }, why: 'כפיפות בטן', dry: true, hours: [6, 19], odds: 0.3 }, 'עושה כפיפות בטן', '{עשה|עשתה} כפיפות בטן על הדשא', 'נמלה אחת עמדה בצד וספרה'),
    row({ id: 'skip', act: 'skip', by: ['square', 'grass'], need: 'fun', gives: 0.6, secs: [20, 45], sign: { hand: 'skipping-rope' }, why: 'קפיצות בחבל', dry: true, hours: [7, 19], odds: 0.6 }, '{קופץ|קופצת} בחבל', '{קפץ|קפצה} בחבל @', 'שיא חדש: עשרים ושבע'),
    row({ id: 'keep-up', act: 'keep-up', by: ['grass', 'square'], need: 'fun', gives: 0.6, secs: [20, 45], sign: { hand: 'ball' }, why: 'הקפצות', dry: true, hours: [8, 20], odds: 0.6 }, '{מקפיץ|מקפיצה} כדור', '{הקפיץ|הקפיצה} כדור על הברך ועל הרגל', 'הכדור נפל רק כשמישהו הסתכל'),
    row({ id: 'breath', act: 'breath', by: ['grass', 'tree'], need: 'rest', gives: 0.3, secs: [15, 25], sign: { picture: 'heart', line: 'רגע... אוויר...' }, why: 'רגע לנשום', dry: true, hours: [5, 20], odds: 0.3 }, '{מסדיר|מסדירה} נשימה', '{עצר|עצרה} רגע לנשום', 'הלב ביקש דקה. הוא קיבל שתיים'),
  ],
  scenes: [],
}
