import { row } from '../../life/offers'
import type { PackRows } from '../pack'

// prettier-ignore
export const ROWS: PackRows = {
  offers: [
    row({ id: 'hands-soap', act: 'wash-soap', by: ['basin', 'well'], need: 'rest', gives: 0.05, secs: [15, 30], sign: { hand: 'soap' }, why: 'ידיים אחרי עבודה', hours: [11, 20] }, '{רוחץ|רוחצת} ידיים בסבון', '{רחץ|רחצה} ידיים בסבון', 'גם בין האצבעות', 'הבועה הכי גדולה לא התפוצצה'),
    row({ id: 'dry-towel', act: 'dry-towel', by: ['basin', 'home'], in: ['toilet', 'bath'], need: 'rest', gives: 0.04, secs: [12, 25], sign: { hand: 'towel' }, why: 'ידיים רטובות', hours: [8, 21] }, '{מנגב|מנגבת} ידיים במגבת', '{ניגב|ניגבה} ידיים, והמגבת חזרה למקום', 'צד אחד, ואז הצד השני', 'מגבת שהתייבשה בשמש. אין כמוה'),
    row({ id: 'face-splash', act: 'face-splash', by: ['basin', 'well'], need: 'rest', gives: 0.12, secs: [15, 30], sign: { picture: 'water' }, why: 'מים קרים על הפנים', hours: [5, 9] }, '{שוטף|שוטפת} פנים', '{שטף|שטפה} פנים במים קרים', 'עכשיו באמת התעוררנו', 'קר! ועוד פעם אחת'),
    row({ id: 'teeth', act: 'teeth', by: ['basin', 'home'], in: ['bath'], need: 'rest', gives: 0.1, secs: [20, 40], sign: { hand: 'toothbrush' }, why: 'חיוך נקי', hours: [6, 9] }, '{מצחצח|מצחצחת} שיניים', '{צחצח|צחצחה} שיניים', 'גם את השן שמאחורה', 'המנגינה בלי מילים, יש קצף'),
    row({ id: 'shave', act: 'shave', by: ['basin', 'home'], in: ['bath'], need: 'rest', gives: 0.12, secs: [30, 60], sign: { hand: 'razor' }, why: 'לחיים חלקות', from: 18, beard: true, hours: [6, 10] }, 'מתגלח{|ת} מול המראה', '{התגלח|התגלחה}', 'לאט, ליד הסנטר', 'לחי אחת מוכנה, השנייה מחכה בתור'),
    row({ id: 'comb', act: 'comb', by: ['basin', 'home'], in: ['bath', 'bedroom'], need: 'fun', gives: 0.1, secs: [20, 40], sign: { hand: 'comb' }, why: 'השיער אחרי הלילה', bare: 'head', hours: [7, 11] }, '{מסתרק|מסתרקת}', '{הסתרק|הסתרקה}', 'קווצה אחת לא מסכימה', 'הרוח בחוץ כבר מחכה'),
    row({ id: 'lipstick', act: 'lipstick', by: ['basin', 'home'], in: ['bath', 'bedroom'], need: 'fun', gives: 0.12, secs: [15, 30], sign: { hand: 'lipstick' }, why: 'קצת צבע', from: 13, bare: 'chin', hours: [16, 21] }, '{מורח|מורחת} שפתון', '{מרח|מרחה} שפתון', 'גם החיוך צריך להתאים', 'קרוב למראה, ובלי לנשום'),
    row({ id: 'perfume', act: 'perfume', by: ['basin', 'home'], in: ['bath', 'bedroom'], need: 'fun', gives: 0.1, secs: [12, 25], sign: { hand: 'perfume' }, why: 'ריח טוב לפני שיוצאים', from: 13, hours: [17, 21] }, '{מתיז|מתיזה} קצת בושם', '{התבשם|התבשמה}', 'צוואר, צוואר, פרק היד', 'הדבורים יתבלבלו היום'),
    row({ id: 'mirror-pose', act: 'mirror-pose', by: ['basin', 'home'], in: ['bath', 'bedroom'], need: 'fun', gives: 0.2, secs: [20, 40], sign: { picture: 'star' }, why: 'רק המראה רואה', hours: [9, 22] }, 'עושה פוזות מול המראה', '{עשה|עשתה} פוזות מול המראה', 'המראה מחאה כפיים. כמעט', 'נראה טוב, ועוד יותר מהצד'),
    row({ id: 'outfit', act: 'outfit', by: ['basin', 'home'], in: ['bath', 'bedroom'], need: 'fun', gives: 0.12, secs: [20, 40], sign: { picture: 'shirt' }, why: 'איך זה יושב', hours: [7, 18] }, '{בודק|בודקת} איך הבגד יושב', '{בדק|בדקה} איך הבגד יושב', 'ומאחור? גם מאחור', 'הבגד הזה אוהב אותי בחזרה'),
    row({ id: 'clothes-fetch', act: 'choose', by: ['wardrobe'], in: ['bedroom'], need: 'fun', gives: 0.02, secs: [8, 14], sign: { picture: 'shirt' }, why: 'מה ללבוש?', who: 'grown' }, '{בוחר|בוחרת} בגד מהארון', '{בחר|בחרה} בגד מהארון', 'הארון מלא, ואין מה ללבוש', 'את זה? לא. את זה!'),
    row({ id: 'clothes-change', act: 'change', by: ['changing'], in: ['bedroom'], need: 'fun', gives: 0.2, secs: [16, 16], sign: { picture: 'shirt' }, why: 'מאחורי הפרגוד', who: 'grown' }, '{מחליף|מחליפה} בגדים מאחורי הפרגוד', '{החליף|החליפה} בגדים מאחורי הפרגוד', 'לא להציץ', 'השרוול השני התחבא'),
    row({ id: 'clothes-look', act: 'outfit', by: ['wardrobe'], in: ['bedroom'], need: 'fun', gives: 0.05, secs: [10, 18], sign: { picture: 'shirt' }, why: 'ועכשיו המראה', who: 'grown' }, '{בודק|בודקת} איך הבגד החדש יושב', '{בדק|בדקה} איך הבגד החדש יושב', 'סיבוב קטן, ועוד אחד', 'המראה אישרה'),
  ],
  scenes: [],
}
