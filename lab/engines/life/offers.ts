import type { Offer } from './rows'

// Everything one alone can do, a row each: where, which need it answers, for how long, what is seen of it, and how it is told.
// The words stand in the row beside it: `why` is said of anyone; the other two know who does it: {of him|of her}, and @ is
// where it was (tell.ts).

/** How it is said while it is done, how it is told afterwards, and what may be added to it (a wink, never news). */
export type Words = { now: string; did: string; asides?: readonly string[] }
export const OFFER_WORDS = new Map<string, Words>()

const row = (o: Offer, now: string, did: string, ...asides: string[]): Offer => {
  OFFER_WORDS.set(o.id, { now, did, asides })
  return o
}

// What work gives goes by how long it is (a need grows about as fast): a morning of work is one, not one thing and then games.

/** The night, and longer than that. */
const NIGHT = [200, 600] as const
// prettier-ignore
export const OFFERS: readonly Offer[] = [
  // ── inside their own house: not seen, only told ──
  row({ id: 'sleep', act: 'sleep', by: ['home'], need: 'sleep', gives: 1, secs: NIGHT, sign: { picture: 'sleep' }, why: 'שינה', roof: true }, '{ישן|ישנה} בבית', '{ישן|ישנה}'),
  row({ id: 'nap', act: 'sleep-side', by: ['home'], need: 'rest', gives: 0.6, secs: [30, 70], sign: { picture: 'sleep' }, why: 'תנומה קצרה', roof: true }, '{חוטף|חוטפת} תנומה', '{חטף|חטפה} תנומה', 'רק לעצום עיניים לרגע. רגע ארוך', 'קצת יותר מתנומה, אם לדייק'),
  row({ id: 'eat', act: 'eat', by: ['home'], need: 'food', gives: 0.9, secs: [20, 45], sign: { picture: 'food' }, why: 'ארוחה בבית', roof: true }, '{אוכל|אוכלת} בבית', '{אכל|אכלה} בבית', 'הצלחת חזרה ריקה'),
  row({ id: 'soup', act: 'stir', by: ['home'], need: 'food', gives: 0.9, secs: [30, 55], sign: { hand: 'spoon', picture: 'food' }, why: 'משהו חם על האש', who: 'grown', roof: true }, '{מבשל|מבשלת} משהו חם', '{בישל|בישלה} לעצמ{ו|ה} משהו חם', 'הריח יצא מהחלון עוד לפני שהאוכל היה מוכן'),
  row({ id: 'armchair', act: 'sit-back', by: ['home'], need: 'rest', gives: 0.5, secs: [20, 45], sign: { picture: 'seat' }, why: 'מנוחה בכורסה', roof: true }, '{נח|נחה} בכורסה', '{נח|נחה} בכורסה', 'הכורסה הזאת כבר מכירה {אותו|אותה}', 'רגליים למעלה, ודי'),
  row({ id: 'radio', act: 'sway', by: ['home'], need: 'fun', gives: 0.45, secs: [20, 45], sign: { picture: 'music' }, why: 'רדיו ברקע', who: 'grown', roof: true }, '{מקשיב|מקשיבת} לרדיו', '{רקד|רקדה} קצת מול הרדיו', 'אף אחד לא ראה. כמעט'),
  row({ id: 'tower', act: 'silly', by: ['home'], need: 'fun', gives: 0.5, secs: [20, 45], sign: { picture: 'laugh' }, why: 'מגדל של כריות', who: 'kid', roof: true }, 'בונה מגדל מכריות', '{בנה|בנתה} מגדל מכריות', 'המגדל נפל. זה היה החלק הכי טוב'),
  row({ id: 'bedtime', act: 'listen', by: ['home'], need: 'rest', gives: 0.6, secs: [20, 40], sign: { picture: 'book' }, why: 'סיפור בבית', who: 'kid', roof: true }, '{שומע|שומעת} סיפור', '{שמע|שמעה} סיפור בבית', 'ועוד אחד. ועוד חצי'),

  // ── out of the place ──
  row({ id: 'away', act: 'carry', by: ['road'], need: 'work', gives: 0.25, secs: [50, 120], sign: { hand: 'basket' }, why: 'סידורים', who: 'grown' }, '{יצא|יצאה} לסידורים', '{יצא|יצאה} לסידורים', 'מהרשימה {חזר|חזרה} עם דבר אחד, ועם עוד שלושה שלא היו בה'),
  row({ id: 'stroll', act: 'shade', by: ['road'], need: 'fun', gives: 0.5, secs: [40, 90], sign: { picture: 'look' }, why: 'טיול ארוך', who: 'grown', dry: true }, '{יצא|יצאה} לטייל', '{יצא|יצאה} לטיול ארוך', 'בלי לאן. זה היה כל הרעיון'),

  // ── by the houses ──
  row({ id: 'sweep', act: 'sweep', by: ['step', 'wall'], need: 'work', gives: 0.12, secs: [20, 45], sign: { hand: 'broom' }, why: 'טאטוא ליד הבית', dry: true, care: 0.3 }, '{מטאטא|מטאטאת} ליד הבית', '{טאטא|טאטאה} את האבק @', 'הרוח חיכתה בסבלנות, ואז החזירה הכול', 'המטאטא הזה ראה כבר הרבה'),
  row({ id: 'paint', act: 'paint-wall', by: ['wall'], need: 'work', gives: 0.2, secs: [30, 60], sign: { hand: 'paint' }, why: 'צבע חדש לקיר', who: 'grown', dry: true, months: [3, 4, 5, 6, 7, 8, 9, 10], care: 0.8 }, '{צובע|צובעת} את הקיר', '{צבע|צבעה} את הקיר', 'וקצת את השרוול'),
  row({ id: 'warm-up', act: 'swing-arms', by: ['step', 'grass'], need: 'fun', gives: 0.25, secs: [15, 25], sign: { picture: 'sun' }, why: 'התעמלות קצרה' }, 'עושה התעמלות', '{עשה|עשתה} התעמלות @', 'שתי דקות, עם הרבה אנחות'),
  row({ id: 'wave', act: 'wave-big', by: ['step', 'wall', 'lamp'], need: 'talk', gives: 0.25, secs: [15, 20], sign: { picture: 'heart', line: 'שלום שלום!' }, why: 'נפנוף לעוברים ושבים' }, '{מנופף|מנופפת} לכל מי שעובר', '{נופף|נופפה} לכל מי שעבר', 'כמעט כולם נופפו בחזרה', 'גם למי שלא {הכיר|הכירה}'),
  row({ id: 'phone', act: 'phone-call', by: ['wall', 'step', 'lamp'], need: 'talk', gives: 0.4, secs: [20, 45], sign: { hand: 'phone' }, why: 'שיחת טלפון', who: 'grown' }, '{מדבר|מדברת} בטלפון', '{דיבר|דיברה} בטלפון', '"רק דקה", {אמר|אמרה}. זו לא הייתה דקה'),
  row({ id: 'letter', act: 'read-letter', by: ['step', 'seat', 'board'], need: 'talk', gives: 0.35, secs: [15, 35], sign: { hand: 'letter' }, why: 'מכתב מהדואר' }, '{קורא|קוראת} מכתב', '{קרא|קראה} מכתב שהגיע בדואר', 'פעמיים. בפעם השנייה לאט', 'ואז קיפול קטן, ולכיס'),

  // ── sitting ──
  row({ id: 'read', act: 'read', by: ['seat', 'rock', 'table'], need: 'rest', gives: 0.5, secs: [30, 80], sign: { hand: 'book' }, why: 'קריאה בחוץ', dry: true }, '{קורא|קוראת} ספר', '{קרא|קראה} ספר @', 'רק עד סוף הפרק. ואז עוד פרק', 'באמצע היה פרק עצוב. הוא נגמר טוב', 'הסימנייה זזה בעשרים עמודים'),
  row({ id: 'sit', act: 'sit-back', by: ['seat', 'rock'], need: 'rest', gives: 0.5, secs: [20, 55], sign: { picture: 'seat' }, why: 'מנוחה בחוץ', dry: true }, '{יושב|יושבת} בלי לעשות כלום', '{ישב|ישבה} @ בלי לעשות כלום', 'זה קשה יותר ממה שזה נראה', 'גם השמש ישבה שם קצת', 'מישהו צריך לשמור על הספסל'),
  row({ id: 'watch', act: 'sit-crossed', by: ['seat'], need: 'fun', gives: 0.3, secs: [20, 45], sign: { picture: 'look' }, why: 'מבט על העוברים ושבים', who: 'grown', dry: true }, '{מסתכל|מסתכלת} על העוברים ושבים', '{הסתכל|הסתכלה} על העוברים ושבים', 'הכי מעניינת הייתה היונה', 'כולם מיהרו, וזה היה נעים לראות'),
  row({ id: 'tea', act: 'tea', by: ['seat', 'table'], need: 'rest', gives: 0.4, secs: [20, 40], sign: { hand: 'cup' }, why: 'כוס תה', who: 'grown' }, 'שותה תה', '{שתה|שתתה} תה @', 'התה התקרר בזמן שהכול קרה מסביב', 'כוס אחת. ועוד אחת, כדי שלא תהיה לבד'),
  row({ id: 'lunch', act: 'eat', by: ['table', 'seat'], need: 'food', gives: 0.7, secs: [20, 40], sign: { hand: 'plate' }, why: 'ארוחה בחוץ', dry: true }, '{אוכל|אוכלת} בחוץ', '{אכל|אכלה} בחוץ, @', 'גם הציפורים קיבלו משהו. בלי ש{התכוון|התכוונה}', 'הכול נראה טעים יותר כשאוכלים בחוץ'),
  row({ id: 'legs', act: 'swing-legs', by: ['seat', 'rock'], need: 'rest', gives: 0.5, secs: [15, 40], sign: { picture: 'seat' }, why: 'רגליים באוויר', who: 'kid', dry: true }, '{מנדנד|מנדנדת} רגליים', '{ישב|ישבה} @ ו{נדנד|נדנדה} רגליים', 'הן עוד לא מגיעות לרצפה. בקרוב'),
  row({ id: 'draw', act: 'write', by: ['table'], need: 'fun', gives: 0.6, secs: [25, 55], sign: { hand: 'pencil' }, why: 'ציור של פרה', who: 'kid', life: ['child'], dry: true }, '{מצייר|מציירת} פרות', '{צייר|ציירה} פרות @', 'לאחת יצאו חמש רגליים. היא תרוץ מהר'),

  // ── what stands about ──
  row({ id: 'drink', act: 'drink', by: ['well'], need: 'rest', gives: 0.15, secs: [15, 20], sign: { hand: 'cup' }, why: 'מים קרים' }, 'שותה מים', '{שתה|שתתה} מים קרים', 'קרים עד השיניים'),
  row({ id: 'water', act: 'water', by: ['pots', 'flowers', 'bed'], need: 'work', gives: 0.1, secs: [15, 35], sign: { hand: 'can' }, why: 'השקיית הפרחים', dry: true, care: 0.3 }, 'משקה את הפרחים', '{השקה|השקתה} את הפרחים', 'הקטן שבהם קיבל קצת יותר. הוא משתדל', 'האדמה שתתה הכול ולא אמרה תודה'),
  row({ id: 'secret', act: 'talk-one', by: ['pots', 'pond'], need: 'talk', gives: 0.25, secs: [15, 25], sign: { picture: 'talk', line: 'ואל תגלו לאף אחד.' }, why: 'סוד לפרחים' }, '{מספר|מספרת} סוד בלחש', '{סיפר|סיפרה} סוד @', 'הסוד נשמר עד עכשיו'),
  row({ id: 'smell', act: 'smell', by: ['flowers', 'pots'], need: 'fun', gives: 0.3, secs: [15, 25], sign: { hand: 'flowers' }, why: 'ריח של פרחים' }, '{מריח|מריחה} פרחים', '{עצר|עצרה} להריח פרחים', 'ריח של שבת'),
  row({ id: 'hoe', act: 'hoe', by: ['bed'], need: 'work', gives: 0.15, secs: [20, 50], sign: { hand: 'hoe' }, why: 'עבודה בערוגה', who: 'grown', dry: true, care: 0.4 }, '{עודר|עודרת} בערוגה', '{עדר|עדרה} בערוגה', 'גם התולעת הסכימה שהגיע הזמן'),
  row({ id: 'plant', act: 'plant', by: ['bed', 'flowers'], need: 'work', gives: 0.15, secs: [20, 45], sign: { picture: 'flower' }, why: 'שתילה', dry: true, months: [2, 3, 4, 5, 9, 10, 11], care: 0.4 }, '{שותל|שותלת} פרחים', '{שתל|שתלה} פרחים חדשים', 'עכשיו רק צריך לחכות. זה החלק הקשה'),
  row({ id: 'leaves', act: 'rake', by: ['tree', 'grass'], need: 'work', gives: 0.15, secs: [20, 45], sign: { hand: 'rake' }, why: 'עלי שלכת', dry: true, months: [10, 11, 12], care: 0.4 }, '{מגרף|מגרפת} עלים', '{גירף|גירפה} עלים לערימה', 'ערימה יפה. הילדים כבר שמו לב אליה'),
  row({ id: 'fix', act: 'hammer', by: ['wood', 'crates'], need: 'work', gives: 0.15, secs: [20, 45], sign: { hand: 'hammer' }, why: 'תיקון של ארגז', who: 'grown', care: 0.6 }, '{מתקן|מתקנת} ארגז', '{תיקן|תיקנה} ארגז ישן', 'נשאר מסמר אחד. תמיד נשאר מסמר אחד'),
  row({ id: 'groceries', act: 'carry-arm', by: ['counter'], who: 'grown', need: 'work', gives: 0.1, secs: [15, 25], sign: { hand: 'basket' }, why: 'קניות קטנות' }, 'עושה קניות', '{עשה|עשתה} קניות קטנות', 'קצה הכיכר נעלם בדרך הביתה'),
  row({ id: 'notices', act: 'think-temple', by: ['board'], need: 'fun', gives: 0.3, secs: [15, 25], sign: { picture: 'letter' }, why: 'מבט על המודעות' }, '{קורא|קוראת} מה כתוב כאן', '{קרא|קראה} כל שלט בדרך', "עדיין מחפשים חתול ג'ינג'י"),
  row({ id: 'lamp', act: 'fold', by: ['lamp'], need: 'rest', gives: 0.25, secs: [15, 25], sign: { picture: 'think' }, why: 'עצירה קצרה', who: 'grown' }, '{עומד|עומדת} ו{חושב|חושבת}', '{עצר|עצרה} רגע @ כדי לחשוב'),
  row({ id: 'photo', act: 'photo', by: ['lamp', 'pond', 'flowers', 'tree'], need: 'fun', gives: 0.4, secs: [15, 30], sign: { hand: 'camera' }, why: 'תמונה למזכרת', who: 'grown' }, '{מצלם|מצלמת}', '{צילם|צילמה} תמונות @', 'ברובן רואים גם אצבע'),
  row({ id: 'feed', act: 'feed', by: ['animals'], need: 'work', gives: 0.12, secs: [15, 35], sign: { hand: 'bucket' }, why: 'אוכל לחיות', care: 0.2 }, '{מאכיל|מאכילה} את החיות', '{האכיל|האכילה} את החיות', 'היו שם כמה ויכוחים על הפירורים'),
  row({ id: 'pet', act: 'pet-low', by: ['animals'], need: 'fun', gives: 0.6, secs: [15, 35], sign: { picture: 'heart' }, why: 'ליטוף' }, '{מלטף|מלטפת}', '{ליטף|ליטפה} כל חיה שהסכימה', 'היו כאלה שביקשו עוד'),
  row({ id: 'look', act: 'think', by: ['pond', 'well'], need: 'fun', gives: 0.25, secs: [15, 25], sign: { picture: 'water' }, why: 'מבט על המים' }, '{מסתכל|מסתכלת} על המים', '{הסתכל|הסתכלה} על המים', 'המים לא עשו שום דבר מיוחד. זה היה נעים', 'בסוף גם המים הסתכלו בחזרה'),
  row({ id: 'fish', act: 'fish', by: ['pond'], need: 'fun', gives: 0.6, secs: [40, 80], sign: { hand: 'rod' }, why: 'דיג', who: 'grown', dry: true }, 'מחכה לדגים', '{חיכה|חיכתה} לדגים עם חכה', 'הדגים לא מיהרו', 'דג אחד בא להסתכל והלך'),

  // ── open ground ──
  row({ id: 'apple', act: 'bite', by: ['tree', 'step', 'rock', 'square'], need: 'food', gives: 0.35, secs: [15, 25], sign: { hand: 'apple' }, why: 'תפוח' }, '{אוכל|אוכלת} תפוח', '{אכל|אכלה} תפוח @', 'עד הגרעינים'),
  row({ id: 'clouds', act: 'hands-behind', by: ['grass', 'tree'], need: 'rest', gives: 0.5, secs: [25, 55], sign: { picture: 'sleep' }, why: 'מבט בעננים', dry: true }, '{שוכב|שוכבת} ו{מסתכל|מסתכלת} בעננים', '{שכב|שכבה} על הגב ו{הסתכל|הסתכלה} בעננים', 'אחד מהם נראה בדיוק כמו פרה', 'הענן עם הזנב ניצח'),
  row({ id: 'guitar', act: 'guitar', by: ['square', 'lamp', 'step'], need: 'fun', gives: 0.6, secs: [30, 70], sign: { hand: 'guitar' }, why: 'גיטרה', who: 'grown', dry: true }, '{מנגן|מנגנת} בגיטרה', '{ניגן|ניגנה} בגיטרה @', 'שלושה אקורדים, אבל מכל הלב', 'השיר הזה עוד יחזור מחר'),
  row({ id: 'groove', act: 'step-touch', by: ['square', 'grass'], need: 'fun', gives: 0.4, secs: [15, 25], sign: { picture: 'music' }, why: 'כמה צעדי ריקוד', dry: true }, '{רוקד|רוקדת} קצת', '{רקד|רקדה} @', 'לא הייתה מוזיקה. זה לא הפריע', 'הברכיים הביעו דעה'),

  // ── the child's own ──
  row({ id: 'school', act: 'write', by: ['road'], need: 'work', gives: 0.6, secs: [130, 200], sign: { picture: 'chalk' }, why: 'בית הספר', who: 'kid', life: ['child'] }, 'בבית הספר', '{היה|הייתה} בבית הספר', '{שאל|שאלה} שבע שאלות. על ארבע מהן היו תשובות', 'כוכב אחד על המחברת, ואחד על האף'),
  row({ id: 'homework', act: 'write', by: ['table'], need: 'work', gives: 0.15, secs: [25, 50], sign: { hand: 'pencil' }, why: 'שיעורי בית', who: 'kid', life: ['child'], dry: true }, '{מכין|מכינה} שיעורים', '{הכין|הכינה} שיעורים @', 'בשוליים יש פרה', 'התרגיל האחרון היה קשה, אז הוא קיבל פרח'),
  row({ id: 'ball', act: 'toss', by: ['square', 'grass'], need: 'fun', gives: 0.7, secs: [20, 50], sign: { hand: 'ball' }, why: 'משחק בכדור', who: 'kid', dry: true }, '{משחק|משחקת} בכדור', '{שיחק|שיחקה} בכדור @', 'השיא: אחת־עשרה תפיסות. או תשע', 'פעם אחת הכדור כמעט ברח'),
  row({ id: 'jump', act: 'jump', by: ['square', 'grass'], need: 'fun', gives: 0.5, secs: [15, 30], sign: { picture: 'laugh' }, why: 'קפיצות', who: 'kid', dry: true }, '{קופץ|קופצת} בלי לדרוך על הקווים', '{קפץ|קפצה} @ בלי לדרוך על הקווים', 'על הקו מותר רק ליונים'),
  row({ id: 'kite', act: 'kite', by: ['grass', 'square'], need: 'fun', gives: 0.8, secs: [30, 60], sign: { hand: 'kite' }, why: 'עפיפון', who: 'kid', dry: true, months: [3, 4, 5, 9, 10] }, '{מעיף|מעיפה} עפיפון', '{העיף|העיפה} עפיפון @', 'החוט הסתבך רק פעמיים'),
  row({ id: 'ants', act: 'squat', by: ['tree', 'grass', 'flowers', 'wall'], need: 'fun', gives: 0.5, secs: [15, 35], sign: { picture: 'look' }, why: 'מעקב אחרי נמלים', who: 'kid', dry: true }, '{עוקב|עוקבת} אחרי נמלים', '{עקב|עקבה} אחרי שיירה של נמלים', 'הן הלכו הביתה. גם זה משהו', 'אחת מהן סחבה פירור גדול ממנה'),

  // ── the baker's own ──
  row({ id: 'oven', act: 'knead', by: ['home'], need: 'work', gives: 0.2, secs: [50, 90], sign: { hand: 'dough', picture: 'bread' }, why: 'לישה ואפייה', life: ['baker'], roof: true }, '{לש|לשה} בצק ליד התנור', '{לש|לשה} בצק ו{אפה|אפתה}', 'הבצק תפח. גם מצב הרוח', 'כיכר אחת יצאה עקומה, והיא דווקא הכי טעימה'),
  row({ id: 'flour', act: 'carry-sack', by: ['crates'], need: 'work', gives: 0.08, secs: [15, 25], sign: { hand: 'sack' }, why: 'שק של קמח', life: ['baker'], leaves: 'sack' }, '{סוחב|סוחבת} שק קמח', '{סחב|סחבה} שקי קמח', 'הקמח הגיע לכל מקום, כרגיל'),
  row({ id: 'sell', act: 'clasp', by: ['stall'], need: 'work', gives: 0.3, secs: [80, 160], sign: { picture: 'bread' }, why: 'מכירת לחם', life: ['baker'] }, '{מוכר|מוכרת} לחם בדוכן', '{מכר|מכרה} לחם בדוכן', 'מי שבא בשביל לחמנייה אחת, הלך עם ארבע', 'הכיכר האחרונה נשמרה בצד. תמיד יש מי שמאחר'),
  row({ id: 'knead', act: 'knead', by: ['stall'], need: 'work', gives: 0.12, secs: [20, 40], sign: { hand: 'dough' }, why: 'לישה בדוכן', life: ['baker'], takes: 'sack' }, '{לש|לשה} בצק מול כולם', '{לש|לשה} בצק בדוכן, מול כולם', 'הבצק ניסה לברוח. לא הצליח'),
  row({ id: 'cry-bread', act: 'rail-call', by: ['stall'], need: 'talk', gives: 0.3, secs: [15, 20], sign: { picture: 'bread', line: 'לחם חם! טוב, חמים!' }, why: 'הכרזה על לחם חם', life: ['baker'] }, '{מכריז|מכריזה} שיש לחם חם', '{הכריז|הכריזה} בקול שיש לחם חם', 'גם היונים שמעו'),
  row({ id: 'wipe', act: 'wipe-table', by: ['stall'], need: 'work', gives: 0.08, secs: [15, 25], sign: { hand: 'rag' }, why: 'ניקוי הדלפק', life: ['baker'], care: 0.2 }, '{מנגב|מנגבת} את הדלפק', '{ניגב|ניגבה} את הדלפק', 'עכשיו רואים בו את השמיים'),
  row({ id: 'taste', act: 'taste', by: ['stall'], need: 'food', gives: 0.2, secs: [8, 12], sign: { hand: 'spoon' }, why: 'טעימה קטנה', life: ['baker'] }, '{טועם|טועמת}, רק כדי לבדוק', '{טעם|טעמה} מהריבה', 'רק כדי לבדוק. כבר פעם שלישית'),

  // ── the teacher's own ──
  row({ id: 'teach', act: 'explain', by: ['road'], need: 'work', gives: 0.6, secs: [130, 200], sign: { picture: 'chalk' }, why: 'שיעור בבית הספר', life: ['teacher'] }, '{מלמד|מלמדת} בבית הספר', '{לימד|לימדה} בבית הספר', 'כולם קיבלו מאה. גם מי שנרדם', 'כל המחברות חזרו הביתה עם כוכב'),
  row({ id: 'grade', act: 'write', by: ['table'], need: 'work', gives: 0.2, secs: [30, 70], sign: { hand: 'pencil' }, why: 'בדיקת מחברות', life: ['teacher'], dry: true }, '{בודק|בודקת} מחברות', '{בדק|בדקה} מחברות @', 'עשר, עשר, עשר, ועשר עם סמיילי', 'מי שכתב פרה עם שלוש רגליים, קיבל עשר על המקוריות'),
  row({ id: 'rehearse', act: 'explain', by: ['board', 'tree'], need: 'work', gives: 0.12, secs: [15, 35], sign: { picture: 'chalk' }, why: 'חזרה על השיעור', life: ['teacher'] }, '{מתאמן|מתאמנת} על השיעור הבא', '{התאמן|התאמנה} בקול על השיעור הבא', 'הקהל עמד ולא זז. קהל מצוין'),
  row({ id: 'nature', act: 'pick-low', by: ['tree', 'flowers'], need: 'work', gives: 0.12, secs: [15, 35], sign: { picture: 'flower' }, why: 'עלים לשיעור טבע', life: ['teacher'], dry: true }, '{אוסף|אוספת} עלים לשיעור טבע', '{אסף|אספה} עלים לשיעור טבע', 'כל עלה קיבל ציון'),

  // ── the knitter's own ──
  row({ id: 'knit', act: 'type', by: ['seat', 'table', 'rock'], need: 'work', gives: 0.25, secs: [40, 100], sign: { picture: 'yarn' }, why: 'סריגה', life: ['knitter'], dry: true }, '{סורג|סורגת}', '{סרג|סרגה} @', 'זה התחיל בתור כובע', 'זה כבר הגיע לרצפה, וזה עוד לא הסוף'),
  row({ id: 'knit-in', act: 'type', by: ['home'], need: 'work', gives: 0.25, secs: [40, 90], sign: { picture: 'yarn' }, why: 'סריגה בבית', life: ['knitter'], roof: true }, '{סורג|סורגת} בבית', '{סרג|סרגה} ליד החלון', 'החתול עזר. עכשיו צריך להתיר את העזרה'),
  row({ id: 'stitches', act: 'count', by: ['step', 'wall', 'lamp'], need: 'work', gives: 0.08, secs: [15, 25], sign: { picture: 'yarn', line: 'מאה ושתיים... או מאה ושלוש?' }, why: 'ספירת עיניים', life: ['knitter'] }, '{סופר|סופרת} עיניים', '{ספר|ספרה} עיניים', 'מאה ושתיים. או מאה ושלוש. מהתחלה', 'מישהו אמר שלום באמצע. מהתחלה'),
  row({ id: 'wool', act: 'carry', by: ['crates', 'counter'], need: 'work', gives: 0.1, secs: [15, 30], sign: { hand: 'basket' }, why: 'בחירת צמר', life: ['knitter'] }, '{בוחר|בוחרת} צמר', '{בחר|בחרה} צמר', 'יש אדום, ויש אדום אחר לגמרי'),
  row({ id: 'tree-scarf', act: 'hang', by: ['tree'], need: 'work', gives: 0.12, secs: [15, 35], sign: { picture: 'yarn' }, why: 'צעיף לעץ', life: ['knitter'] }, '{מודד|מודדת} צעיף לעץ', '{מדד|מדדה} צעיף לעץ', 'העץ עמד יפה ולא התלונן'),

  // ── the beekeeper's own ──
  row({ id: 'bees', act: 'groom', by: ['hives'], need: 'work', gives: 0.2, secs: [30, 80], sign: { hand: 'brush', picture: 'bee' }, why: 'טיפול בכוורות', life: ['beekeeper'], dry: true, care: 0.4 }, '{מטפל|מטפלת} בכוורות', '{טיפל|טיפלה} בכוורות', 'לאט. דבורים לא אוהבות מהר', 'הן מכירות את הצעדים האלה'),
  row({ id: 'hill', act: 'think', by: ['road'], need: 'work', gives: 0.3, secs: [70, 130], sign: { picture: 'bee' }, why: 'הכוורות שעל הגבעה', life: ['beekeeper'] }, '{עלה|עלתה} לכוורות שעל הגבעה', '{עלה|עלתה} לכוורות שעל הגבעה', 'הדבורים זמזמו שם. {הוא|היא} {זמזם|זמזמה} בחזרה', 'משם רואים את כל הכיכר, והיא קטנה ונחמדה'),
  row({ id: 'blossom', act: 'smell', by: ['flowers', 'pots'], need: 'work', gives: 0.1, secs: [15, 30], sign: { hand: 'flowers' }, why: 'פרחים לדבורים', life: ['beekeeper'] }, '{בודק|בודקת} אילו פרחים הדבורים יאהבו', '{בדק|בדקה} אילו פרחים הדבורים יאהבו', 'הסגולים. תמיד הסגולים', 'רשימה קצרה, אבל ריחנית'),
  row({ id: 'bee-water', act: 'carry-bucket', by: ['well'], need: 'work', gives: 0.08, secs: [15, 25], sign: { hand: 'bucket' }, why: 'מים לדבורים', life: ['beekeeper'] }, '{לוקח|לוקחת} מים לדבורים', '{מילא|מילאה} דלי מים לדבורים', 'הן שותות מעט, אבל בנימוס'),
  row({ id: 'honey', act: 'carry-crate', by: ['crates'], need: 'work', gives: 0.1, secs: [15, 30], sign: { hand: 'crate' }, why: 'ארגז של דבש', life: ['beekeeper'] }, '{סוחב|סוחבת} צנצנות דבש', '{סחב|סחבה} ארגז של צנצנות דבש', 'בזהירות, ואז בעוד יותר זהירות'),
]
