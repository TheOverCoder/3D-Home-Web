import { row } from '../../life/offers'
import type { PackRows } from '../pack'

// The visit itself is the writer's (src/life/write.ts, `relieve`): the rows at `wait` are ways to stand before the shut door.
// What only a closed door hides is at `home`, where nobody is seen.

const WAITS = { by: ['wait'], in: ['toilet'], need: 'rest', gives: 0.02, secs: [1, 60], leads: { offer: 'toilet', odds: 1 } } as const
// prettier-ignore
export const ROWS: PackRows = {
  offers: [
    row({ ...WAITS, id: 'wait-cross', act: 'wait-cross', sign: { picture: 'think', line: 'עוד רגע קט...' }, why: 'תור לשירותים' }, '{מתאפק|מתאפקת} בתור לשירותים', '{התאפק|התאפקה} עד שהתור הגיע', 'ברכיים צמודות, חיוך אמיץ', 'העיקר לא לחשוב על מפלים'),
    row({ ...WAITS, id: 'wait-dance', act: 'wait-dance', sign: { picture: 'music' }, why: 'התור לא זז, אז זזים בו' }, '{רוקד|רוקדת} את ריקוד התור', '{רקד|רקדה} בתור לשירותים', 'רגל ימין, רגל שמאל, ושוב', 'ריקוד עתיק. כולם מכירים אותו'),
    row({ ...WAITS, id: 'knock-wait', act: 'knock-wait', sign: { picture: 'talk', line: 'יש שם מישהו?' }, why: 'אולי בכלל פנוי' }, '{דופק ומחכה|דופקת ומחכה} ליד השירותים', '{דפק|דפקה} בנימוס וחיכ{ה|תה}', 'שלוש דפיקות. לא ארבע', 'מבפנים ענו: תפוס'),
    row({ id: 'door-in', act: 'door-in', by: ['home'], in: ['toilet'], need: 'rest', gives: 0.05, secs: [8, 15], sign: { picture: 'window' }, why: 'רגע לבד', hours: [7, 11] }, '{נכנס וסוגר|נכנסת וסוגרת} את הדלת', '{סגר|סגרה} דלת לרגע של שקט', 'תפוס!', 'דלת סגורה היא דלת סגורה'),
    row({ id: 'door-out', act: 'door-out', by: ['home'], in: ['toilet'], need: 'rest', gives: 0.06, secs: [8, 15], sign: { picture: 'sun' }, why: 'הקלה גדולה', hours: [11, 15] }, '{יוצא|יוצאת} בהקלה', '{יצא|יצאה} אדם חדש', 'העולם נראה פתאום קל יותר', 'נשימה אחת ארוכה, והחולצה במקום'),
    row({ id: 'flush', act: 'flush', by: ['home'], in: ['toilet'], need: 'rest', gives: 0.03, secs: [6, 12], sign: { picture: 'water' }, why: 'מורידים את המים', hours: [15, 19] }, '{מוריד|מורידה} את המים', '{הוריד|הורידה} את המים. כל הכבוד', 'קודם המכסה, אחר כך השרשרת', 'מי שמוריד מים, אוהבים אותו בבית'),
    row({ id: 'air-out', act: 'air-out', by: ['heap', 'animals', 'crates'], need: 'fun', gives: 0.1, secs: [12, 22], sign: { picture: 'leaf', line: 'זה לא אני!' }, why: 'ריח חזק', hours: [9, 17] }, '{מנופף|מנופפת} ביד מול האף', '{עמד ואוורר|עמדה ואווררה} ביד', 'מבט תמים לשמים, ואף אחד לא שאל', 'הרוח תסדר את זה. אולי'),
    row({ id: 'paper-out', act: 'paper-out', by: ['home'], in: ['toilet'], need: 'talk', gives: 0.05, secs: [12, 25], sign: { hand: 'emptyroll', line: 'הלו? חסר פה נייר' }, why: 'נגמר הנייר', hours: [18, 22] }, '{מנופף|מנופפת} בגליל ריק מאחורי הדלת', '{ביקש|ביקשה} גליל חדש מאחורי הדלת', 'הגליל האחרון תמיד נגמר אצל מישהו אחר', 'יד אחת, גליל ריק, והרבה תקווה'),
    row({ id: 'hurry', act: 'hurry', by: ['step', 'arch'], need: 'rest', gives: 0.05, secs: [6, 12], sign: { picture: 'think', line: 'אין לי זמן, אין לי זמן' }, why: 'דחוף', hours: [8, 21], leads: { offer: 'sink-odd', odds: 0 } }, '{ממהר|ממהרת} בצעדים קטנים', '{מיהר|מיהרה} מאוד, בצעדים קטנים', 'זו לא ריצה. זו הליכה דחופה', 'שלום יגידו בדרך חזרה'),
    // (never begun as yet: a row that is led to is not chosen by itself, and `hurry` leads to it with odds of 0. That no
    // toilet is free near by, and once in seven days, are the writer's to hold: then those odds are what to raise)
    row({ id: 'sink-odd', act: 'sink-odd', by: ['basin'], in: ['toilet', 'bath'], need: 'fun', gives: 0.02, secs: [10, 16], sign: { picture: 'look' }, why: 'טעות בכיור', from: 18, who: 'grown', only: ['wild', 'tipsy'], clearOf: { under: 18, m: 12 }, hours: [21, 26] }, '{עומד|עומדת} מול הכיור ו{מסתכל|מסתכלת} לצדדים', '{עמד|עמדה} מול הכיור ו{שרק|שרקה} לתומ{ו|ה}', 'אף אחד לא ראה כלום', 'הכיור מבקש שלא לדבר על זה'),
  ],
  scenes: [],
}
