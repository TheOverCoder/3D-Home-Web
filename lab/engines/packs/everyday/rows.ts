import { row } from '../../life/offers'
import type { PackRows } from '../pack'

// prettier-ignore
export const ROWS: PackRows = {
  offers: [
    row({ id: 'sneeze', act: 'sneeze', by: [], here: true, need: 'rest', gives: 0.02, every: [40, 48], secs: [3.6, 3.8], sign: { picture: 'laugh', line: "אפצ'י!" }, why: 'עיטוש' }, '{מתעטש|מתעטשת}', '{התעטש|התעטשה}', 'לבריאות!'),
    row({ id: 'tie-shoe', act: 'tie-shoe', by: [], here: true, need: 'rest', gives: 0.02, every: [40, 48], secs: [6.4, 6.6], sign: { picture: 'look' }, why: 'השרוך נפתח' }, '{קושר|קושרת} שרוך', '{קשר|קשרה} את השרוך', 'קשר כפול. שלא יהיו הפתעות'),
    row({ id: 'cough', act: 'cough', by: [], here: true, need: 'rest', gives: 0.02, every: [40, 48], secs: [3.4, 3.6], sign: { picture: 'think' }, why: 'שיעול קטן' }, '{משתעל|משתעלת}', '{השתעל|השתעלה}', 'סתם גרגר אבק'),
    row({ id: 'nose-blow', act: 'nose-blow', by: [], here: true, need: 'rest', gives: 0.02, every: [40, 48], secs: [5.6, 5.8], sign: { hand: 'tissue' }, why: 'קינוח האף' }, '{מקנח|מקנחת} את האף', '{קינח|קינחה} את האף', 'חצוצרה קטנה'),
    row({ id: 'back-scratch', act: 'back-scratch', by: [], here: true, need: 'rest', gives: 0.02, every: [40, 48], secs: [7.5, 7.7], sign: { picture: 'think' }, why: 'מגרד בגב' }, '{מתגרד|מתגרדת} בגב', '{התגרד|התגרדה} בגב', 'תמיד בדיוק איפה שהיד לא מגיעה'),
    row({ id: 'watch-look', act: 'watch-look', by: [], here: true, tags: ['all'], need: 'rest', gives: 0.02, every: [40, 48], secs: [4, 4.2], sign: { hand: 'watch' }, why: 'מה השעה?' }, '{מסתכל|מסתכלת} בשעון', '{הסתכל|הסתכלה} בשעון', 'כבר? לא יכול להיות'),
    row({ id: 'keys', act: 'keys', by: ['step', 'door'], need: 'rest', gives: 0.02, every: [40, 48], secs: [8.5, 8.7], sign: { hand: 'keys' }, why: 'איפה המפתחות?' }, '{מחפש|מחפשת} את המפתחות', '{חיפש|חיפשה} את המפתחות', 'הם היו בכיס הראשון. כל הזמן'),
    row({ id: 'glasses-clean', act: 'glasses', by: [], here: true, tags: ['all'], need: 'rest', gives: 0.02, every: [40, 48], secs: [10, 10.2], sign: { hand: 'spectacles' }, why: 'ניקוי המשקפיים' }, 'מנקה את המשקפיים', '{ניקה|ניקתה} את המשקפיים', 'פתאום יש עלים על העצים'),
    row({ id: 'hot', act: 'hot', by: [], here: true, need: 'rest', gives: 0.02, every: [24, 40], secs: [5, 6], sign: { picture: 'sun', line: 'איזה חום...' }, why: 'חם!', months: [5, 6, 7, 8, 9, 10], hours: [10, 18] }, '{מנפנף|מנפנפת} קצת אוויר', '{נפנף|נפנפה} קצת אוויר'),
    row({ id: 'hiccup', act: 'hiccup', by: [], here: true, need: 'rest', gives: 0.02, every: [40, 48], secs: [8, 8.2], sign: { picture: 'laugh', line: 'היק!' }, why: 'שיהוק' }, '{משהק|משהקת}', '{שיהק|שיהקה}', 'לעצור את הנשימה ולספור עד עשר. שלוש... ארבע... היק'),
  ],
  scenes: [],
}
