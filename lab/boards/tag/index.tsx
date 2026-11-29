import type { Board } from '../../board'
import type { TagState } from './data'
import { TagA } from './TagA'
import { TagToday } from './TagToday'

// The price tag on a thing for sale and the card it opens (src/ui/ThingTag.tsx and ThingTag.css; the card: src/farm/
// panels/Build.tsx in the panel sheet, src/ui/Shell.tsx): a staked-out bed and a field of beds, as the game prices and
// locks them (BEDS, EXPANSIONS, UNLOCKS: ./data.ts), over the yard where a roped-out plot waits behind the beds. A tap on
// the tag opens the card; Build takes the coins and closes; Cancel brings the tag back.

const ASK = 'ביקשת מזמן במעבדה (🙋) עיצוב למסך הזה, והיום, כשנשאלת אם לעצב את ארבעתם: "כן, את כולם".'

export const tagBoard: Board<TagState> = {
  id: 'tag',
  title: 'תג מחיר וכרטיס אישור',
  kind: 'ui',
  added: '2026-11-29T01:40',
  ask: ASK,
  status: 'choose',
  still: 'yard-clean',
  screen: 'tag',
  research: [
    {
      pattern: 'כרטיס לפני שמוציאים כסף חוזר על מה קונים, כמה זה עולה, כמה יש עכשיו וכמה יישאר – כדי שההחלטה תהיה ברורה בלי חשבון בראש.',
      from: 'מדריכי חוויית קנייה במשחקים (אישור רכישה במטבע של המשחק)',
      url: 'https://www.seeles.ai/features/create/iap-mobile-web-purchase-confirmation-game-designer',
    },
    {
      pattern: 'מה שנגעת בו הוא מה שמשלמים: התג "עף" אל הכפתור – אלמנט משותף שעובר ממקום למקום מסביר מאיפה הדבר בא, בלי מילים.',
      from: 'Material Design – Motion: container transform / shared element',
    },
    {
      pattern: 'תג על דבר בעולם מחובר אליו בחוט או בזנב, כדי שיהיה ברור של מה הוא; לא עוד עיגול שמרחף בסצנה.',
      from: 'Hay Day / Township – תגי מחיר ושלטי "למכירה" על חלקות ושטחים לקנייה',
      url: 'https://playrix.helpshift.com/hc/en/3-township/faq/152-how-can-i-get-more-fields',
    },
    {
      pattern: 'כשחסר – כמה כבר יש: פס שמתמלא קרוב יותר ליעד מושך להמשיך (goal gradient), יותר מ"חסרים 12" לבד.',
      from: 'lab/CRAFT.md – The goal gradient (Kivetz, Urminsky & Zheng 2006)',
    },
  ],
  states: [
    { id: 'tag', name: 'תג המחיר על ערוגה מסומנת (252 מטבעות)', data: { coins: 252, level: 6, thing: 'bed', open: false } },
    { id: 'card', name: 'הכרטיס שהתג פותח', data: { coins: 252, level: 6, thing: 'bed', open: true } },
    { id: 'short', name: 'חסרים מטבעות: 18 מתוך 30', data: { coins: 18, level: 2, thing: 'bed', open: true } },
    { id: 'locked', name: 'עוד לא נפתח: שלוש ערוגות שנפתחות ברמה 5 (החווה ברמה 3)', data: { coins: 252, level: 3, thing: 'east', open: false } },
  ],
  variants: [
    {
      id: 'today',
      name: 'היום',
      note: 'כמו במשחק: עיגול לבן עם מטבע ומחיר שמרחף ליד הדבר, בלי חוט אליו. הכרטיס: פטיש, כותרת, כמה מטבעות יש, שורה אחת, Cancel ו־Build עם המחיר – שחצי שקוף לרגע בלי לומר למה. כשחסר: "Needs 12 more". כשנעול: הסרט "Opens at level 5" במקום Build.',
      motion: 'התג קופץ פנימה בסיבוב והמטבע מתנדנד. נגיעה: הכרטיס עולה מלמטה (לרוחב: מימין). Build סוגר אותו.',
      render: (s, act) => <TagToday s={s} act={act} />,
    },
    {
      id: 'a',
      name: 'A · התג תלוי על הדבר, והופך לכפתור',
      note:
        'התג הוא תווית נייר תלויה על חוט, שננעץ בדבר עצמו (נקודה צהובה על החלקה) – ברור של מה הוא. נגיעה: התג מתנתק ועף אל הכרטיס, והמטבע והמחיר שלו נוחתים על Build – מה שנגעת בו הוא מה שתשלם. ' +
        'הכרטיס אומר כמה יש וכמה יישאר (252 ← 222). Build מתמלא בצהוב לפני שאפשר ללחוץ (במקום כפתור חצי שקוף בלי הסבר). כשחסר: פס שמראה כמה כבר יש (18 / 30). כשנעול: המחיר נשאר בכותרת, דהוי, כדי לתכנן.',
      motion:
        'התג נכנס מהחוט ומתנדנד פעם אחת למקומו. נגיעה: הוא שוקע, החוט נאסף, והתג עף בקשת אל Build ונוחת בקפיצה קטנה, בזמן שהכרטיס עולה. Build מתמלא בצהוב בחצי שנייה וקופץ כשהוא מוכן. ' +
        'נבנה: ✓ Built קופץ על הכפתור, המטבעות יורדים בספירה, הכרטיס יורד, ובמקום הנקודה על החלקה קופץ ✓ ירוק. נעול: התג רועד והכרטיס נפתח.',
      render: (s) => <TagA s={s} />,
    },
  ],
}
