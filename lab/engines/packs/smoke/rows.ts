import { row } from '../../life/offers'
import { row as scene } from '../../life/scenes'
import type { PackRows } from '../pack'

// Who smokes, where and how often (18 and over, only who likes it, never beside the young). All of them are one habit with one
// clock (src/life/rows.ts, `every`); one leads to the next: rolled, lit, smoked, put out.

const HABIT = { only: ['smoke'], from: 18, every: [3, 4.5], clearOf: { under: 18, m: 6 }, who: 'grown', dry: true } as const
// (always put out, also when it starts to rain or a child comes near: then most of all. So that row is no habit of its own)
const OUT = { offer: 'smoke-out', odds: 1 } as const

// prettier-ignore
export const ROWS: PackRows = {
  offers: [
    row({ ...HABIT, id: 'smoke-roll', act: 'smoke-roll', by: ['seat', 'table'], need: 'rest', gives: 0.1, secs: [13, 20], sign: { picture: 'seat' }, why: 'גלגול של סיגריה', leads: { offer: 'smoke-light', odds: 0.9 } }, '{מגלגל|מגלגלת} סיגריה', '{גלגל|גלגלה} סיגריה @', 'יצאה קצת עקומה', 'חצי מהטבק נשאר על הברכיים'),
    row({ ...HABIT, id: 'smoke-light', act: 'smoke-light', by: ['step', 'square', 'fence', 'grass'], need: 'rest', gives: 0.15, secs: [25, 45], sign: { picture: 'think' }, why: 'הפסקת עישון', leads: OUT }, '{מדליק|מדליקה} סיגריה', '{עישן|עישנה} סיגריה @', 'המצית נדלק בפעם השלישית', 'הרוח כיבתה פעמיים. אולי היא יודעת משהו'),
    row({ ...HABIT, id: 'smoke', act: 'smoke', by: ['fence', 'tree', 'lamp', 'step'], need: 'rest', gives: 0.2, secs: [25, 45], sign: { picture: 'think' }, why: 'סיגריה בשקט', leads: OUT }, '{מעשן|מעשנת} בצד', '{עמד|עמדה} לעשן @', 'אמרו שזאת האחרונה. גם אתמול אמרו', 'הבגדים יספרו על זה עד הערב'),
    row({ ...HABIT, id: 'smoke-tap', act: 'smoke-tap', by: ['square', 'step', 'lamp'], need: 'rest', gives: 0.1, secs: [9, 13], sign: { picture: 'think' }, why: 'סיגריה ליד המאפרה', leads: OUT }, '{מאפר|מאפרת} למאפרה', '{עישן|עישנה} ליד המאפרה', 'האפר נכנס למאפרה. הריח לא', 'הנעליים נשארו נקיות'),
    row({ ...HABIT, id: 'smoke-lean', act: 'smoke-lean', by: ['wall'], need: 'rest', gives: 0.2, secs: [27, 45], sign: { picture: 'think' }, why: 'עישון ליד הקיר', leads: OUT }, '{נשען|נשענת} על הקיר {ומעשן|ומעשנת}', '{עישן|עישנה} עם הגב לקיר', 'הסיד מהקיר עבר לחולצה', 'הקיר החזיק יפה'),
    row({ ...HABIT, id: 'smoke-sit', act: 'smoke-sit', by: ['seat', 'table'], need: 'rest', gives: 0.25, secs: [30, 50], sign: { picture: 'seat' }, why: 'סיגריה בישיבה', leads: OUT }, '{יושב|יושבת} {ומעשן|ומעשנת}', '{ישב|ישבה} לעשן @', 'מי שישב ליד עבר לספסל אחר', 'המאפרה כבר מלאה מדי'),
    row({ ...HABIT, id: 'smoke-nervous', act: 'smoke-nervous', by: ['step', 'square', 'lamp'], need: 'rest', gives: 0.1, secs: [14, 25], sign: { picture: 'think' }, why: 'סיגריה עצבנית', leads: OUT }, '{מעשן|מעשנת} בעצבנות', '{עישן|עישנה} סיגריה עצבנית @', 'זה לא הרגיע', 'הרגל המשיכה לתופף גם אחרי'),
    row({ ...HABIT, id: 'smoke-cough', act: 'smoke-cough', by: ['step', 'square', 'lamp'], need: 'rest', gives: 0.05, secs: [9, 14], sign: { picture: 'think' }, why: 'שיעול של מעשנים', leads: OUT }, '{משתעל|משתעלת}', '{השתעל|השתעלה} מהעשן', 'השיעול הזה כבר מוכר בכל הרחוב', 'כוס מים הייתה עוזרת יותר'),
    row({ only: HABIT.only, from: 18, who: 'grown', odds: 0, id: 'smoke-out', act: 'smoke-out', by: ['step', 'square', 'fence', 'lamp', 'tree', 'grass', 'wall'], need: 'rest', gives: 0.05, secs: [5, 6], sign: { picture: 'think' }, why: 'מכבים, ודי' }, 'מכבה את הסיגריה', '{כיבה|כיבתה} סיגריה במאפרה', 'במאפרה, לא על הרצפה', 'האוויר מסביב אמר תודה'),
  ],
  scenes: [
    scene({ id: 'smoke-talk', tags: ['smoke', 'friends'], roles: [{ act: 'smoke-talk', who: 'grown' }, { act: 'smoke', who: 'grown' }], only: ['smoke'], from: 18, clearOf: HABIT.clearOf, by: ['square', 'step', 'lamp', 'fence'], apart: 1.3, face: 'each', need: 'talk', gives: 0.4, secs: [20, 40], sign: { picture: 'talk' }, why: 'הפסקת עישון ביחד', odds: 0.4,
      lines: ['ביום ראשון זה נגמר. לא אמרתי איזה ראשון.', 'הרופא אמר לרדת במדרגות. ואז לעלות. שם נגמר לי האוויר.', 'הכביסה של השכנים שוב מריחה מאיתנו.', 'פעם רצתי עד הגדר. היום היא רק נוף.'] },
      '{מעשן|מעשנת} {ומדבר|ומדברת} [עם]', ['{עמד|עמדה} לעשן ולדבר [עם]', '{עישן|עישנה} {והקשיב|והקשיבה} [ל]'], 'השיחה הייתה טובה. האוויר פחות', 'הוחלט שצריך להפסיק. לא הוחלט מתי'),
  ],
}
