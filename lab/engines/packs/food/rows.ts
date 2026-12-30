import { row } from '../../life/offers'
import type { PackRows } from '../pack'

// prettier-ignore
export const ROWS: PackRows = {
  offers: [
    row({ id: 'ice-cream', act: 'ice-cream', by: ['seat', 'rock'], need: 'food', gives: 0.35, secs: [30, 60], sign: { hand: 'icecream' }, why: 'גלידה', hours: [15, 19], dry: true }, '{אוכל|אוכלת} גלידה', '{אכל|אכלה} גלידה', 'טיפה אחת ברחה. כמעט', 'לשאלה "איזה טעם" יש תשובה אחת: כן'),
    row({ id: 'sandwich', act: 'sandwich', by: ['seat', 'table'], need: 'food', gives: 0.7, secs: [35, 70], sign: { hand: 'sandwich' }, why: 'כריך טוב', hours: [7, 15] }, '{אוכל|אוכלת} כריך בשתי ידיים', '{אכל|אכלה} כריך גדול', 'החצי השני תמיד טעים יותר', 'הפירורים שייכים לציפורים'),
    row({ id: 'noodles', act: 'noodles', by: ['table', 'seat'], need: 'food', gives: 0.7, secs: [35, 70], sign: { hand: 'noodles' }, why: 'קערה חמה', hours: [12, 19] }, '{אוכל|אוכלת} אטריות', '{אכל|אכלה} קערת אטריות', 'אטרייה אחת, ארוכה כמו השבוע', 'שלוק רועש הוא מחמאה לטבח'),
    row({ id: 'pizza', act: 'pizza', by: ['seat', 'table'], need: 'food', gives: 0.6, secs: [30, 60], sign: { hand: 'pizza' }, why: 'פיצה חמה', hours: [19, 23] }, '{אוכל|אוכלת} משולש פיצה', '{אכל|אכלה} משולש פיצה', 'הגבינה נמתחה עד הסוף', 'מתחילים מהקצה. ככה זה'),
    row({ id: 'belly-full', act: 'belly-full', by: ['table', 'seat'], need: 'rest', gives: 0.2, secs: [20, 45], sign: { picture: 'heart' }, why: 'היה טעים', hours: [13, 16] }, '{נשען|נשענת} לאחור אחרי ארוחה טובה', '{נח|נחה} אחרי ארוחה טובה', 'איזה כיף היה לאכול', 'קינוח? עוד רגע'),
    row({ id: 'fridge', act: 'fridge', by: ['home'], in: ['kitchen'], need: 'food', gives: 0.2, secs: [15, 30], sign: { picture: 'look' }, why: 'אולי יש משהו חדש' }, '{פותח|פותחת} את המקרר ומסתכל{|ת}', '{הציץ|הציצה} במקרר. פעמיים', 'אותו מקרר, אותו חצי לימון', 'אולי משהו השתנה מאז הפעם הקודמת'),
    row({ id: 'chop-veg', act: 'chop-veg', by: ['stove', 'home'], in: ['kitchen'], need: 'work', gives: 0.35, secs: [30, 70], sign: { hand: 'board' }, why: 'סלט לכולם', from: 13, hours: [11, 20] }, '{חותך|חותכת} ירקות', '{חתך|חתכה} ירקות לסלט', 'דק דק, כמו שצריך', 'פרוסה אחת ללוח, אחת לפה'),
    row({ id: 'salt', act: 'salt', by: ['stove', 'home'], in: ['kitchen'], need: 'work', gives: 0.2, secs: [20, 40], sign: { hand: 'salt', line: 'חסר משהו...' }, why: 'התבשיל על האש', hours: [11, 20] }, '{מוסיף|מוסיפה} קצת מלח', '{הוסיף|הוסיפה} עוד קצת מלח', 'מגבוה זה יוצא טעים יותר', 'קורט אחד. נו, שניים'),
    row({ id: 'first-coffee', act: 'first-coffee', by: ['seat', 'step'], need: 'rest', gives: 0.4, secs: [40, 80], sign: { hand: 'cup' }, why: 'הקפה הראשון של היום', from: 13, hours: [5, 9] }, 'שותה את הקפה הראשון', '{שתה|שתתה} את הקפה הראשון', 'לפני הקפה לא מדברים', 'קודם הריח, אחר כך היום'),
    row({ id: 'bottle', act: 'bottle', by: ['seat', 'well'], need: 'food', gives: 0.1, secs: [12, 25], sign: { hand: 'bottle' }, why: 'צמא', hours: [8, 21] }, '{לוגם|לוגמת} מבקבוק מים', '{שתה|שתתה} מים מהבקבוק', 'מים קרים, והכול מסתדר', 'השרוול שימושי גם כמפית'),
  ],
  scenes: [],
}
