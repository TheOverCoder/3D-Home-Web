import { row } from '../../life/offers'
import type { PackRows } from '../pack'

// prettier-ignore
export const ROWS: PackRows = {
  offers: [
    row({ id: 'sing', act: 'sing', by: ['step', 'flowers', 'fence'], need: 'fun', gives: 0.7, secs: [25, 55], sign: { picture: 'music' }, why: 'שיר שלא יוצא מהראש', hours: [8, 21] }, 'שר{|ה} בקול', '{שר|שרה} בקול @', 'את התו הגבוה שמעו עד הכביש', 'הציפורים הפסיקו כדי להקשיב'),
    row({ id: 'sing-mic', act: 'sing-mic', by: ['screen', 'square'], in: ['party', 'bar', 'living'], need: 'fun', gives: 0.8, secs: [30, 60], sign: { hand: 'mic' }, why: 'ערב קריוקי', hours: [17, 23] }, 'שר{|ה} קריוקי', '{שר|שרה} קריוקי', 'גם הפזמון השני היה על הפזמון הראשון', 'הקהל ביקש עוד. הקהל היה חתול'),
    row({ id: 'whistle', act: 'whistle', by: [], here: true, need: 'rest', gives: 0.02, every: [16, 32], secs: [4, 8], sign: { picture: 'music' }, why: 'מנגינה קטנה' }, '{שורק|שורקת} מנגינה', '{שרק|שרקה} מנגינה', 'ציפור אחת ענתה'),
    row({ id: 'drum', act: 'drum', by: ['seat', 'rock'], need: 'fun', gives: 0.55, secs: [25, 55], sign: { hand: 'darbuka' }, why: 'קצב טוב', hours: [15, 21], dry: true }, '{מתופף|מתופפת} בדרבוקה', '{תופף|תופפה} בדרבוקה @', 'דום, טק טק, דום, טק', 'גם הרגל של השכנים קפצה לקצב'),
    row({ id: 'flute', act: 'flute', by: ['tree', 'pond', 'grass'], need: 'fun', gives: 0.65, secs: [25, 55], sign: { hand: 'flute' }, why: 'מנגינה בחליל', hours: [9, 19], dry: true }, '{מנגן|מנגנת} בחליל', '{ניגן|ניגנה} בחליל @', 'הרוח ניגנה קול שני', 'תו אחד ברח, וחזר בסוף'),
    row({ id: 'newspaper', act: 'newspaper', by: ['seat', 'table', 'tv'], need: 'rest', gives: 0.6, secs: [35, 75], sign: { hand: 'newspaper' }, why: 'חדשות היום', hours: [6, 13], dry: true }, '{קורא|קוראת} עיתון', '{קרא|קראה} עיתון @', 'הידיעה הכי חשובה: יהיה יום יפה', 'העיתון גדול מהשולחן. תמיד'),
    row({ id: 'desk', act: 'write', tags: ['read', 'work'], by: ['table'], in: ['study'], need: 'work', gives: 0.4, secs: [40, 90], sign: { hand: 'pencil' }, why: 'סדר בניירות', from: 13 }, '{יושב|יושבת} ליד שולחן הכתיבה', '{ישב|ישבה} ליד שולחן הכתיבה', 'ערימה אחת הפכה לשתיים מסודרות', 'העט הטוב נמצא. הוא היה מאחורי האוזן'),
    row({ id: 'crossword', act: 'crossword', by: ['table', 'tv'], need: 'rest', gives: 0.4, secs: [35, 70], sign: { hand: 'pencil', picture: 'think' }, why: 'תשבץ', hours: [10, 17] }, '{פותר|פותרת} תשבץ', '{פתר|פתרה} תשבץ', 'שבע אותיות, חיה שאוהבת לישון. "אני"', 'נשארה מילה אחת. למחר'),
    row({ id: 'selfie', act: 'selfie', by: ['statue', 'arch', 'flowers'], need: 'fun', gives: 0.3, secs: [15, 30], sign: { hand: 'bigphone' }, why: 'סלפי', from: 13, hours: [10, 19] }, 'עושה סלפי', '{עשה|עשתה} סלפי', 'בתמונה השלישית גם העיניים פקוחות', 'הסנטר למעלה, החיוך לצד, ועוד אחת'),
    row({ id: 'text-fast', act: 'text-fast', by: ['tv', 'wall'], need: 'talk', gives: 0.3, secs: [15, 35], sign: { hand: 'bigphone', picture: 'talk' }, why: 'הודעות מחברים', from: 13, hours: [12, 23] }, '{מתכתב|מתכתבת} עם חברים', '{התכתב|התכתבה} עם חברים', 'שני אגודלים, ואף מילה בלי שגיאה. כמעט', 'הבדיחה הגיעה באיחור, והצחיקה פעמיים'),
    row({ id: 'knit-real', act: 'knit-real', by: ['tv', 'rock'], need: 'rest', gives: 0.45, secs: [40, 90], sign: { picture: 'yarn' }, why: 'סריגה', hours: [15, 23] }, '{סורג|סורגת}', '{סרג|סרגה}', 'עין ועוד עין, ויש צעיף', 'למי זה? זה עוד סוד'),
  ],
  scenes: [],
}
