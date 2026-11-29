import type { Board } from '../../board'
import type { SeedsState } from './data'
import { SeedsA } from './SeedsA'
import { SeedsToday } from './SeedsToday'

// The seed packets (src/farm/panels/Seeds.tsx, in the panel sheet): what an empty bed, and every empty bed in reach with
// it, is planted with. The crops, prices, times, yields and levels are the game's tables (./data.ts); the silo's counts
// and the beds in reach are the state's; the crop planted last is sample data (the proposal's ✦).

const ASK = 'ביקשת מזמן במעבדה (🙋) עיצוב למסך הזה, והיום, כשנשאלת אם לעצב את ארבעתם: "כן, את כולם".'

const STOCK = { lettuce: 9, carrot: 6, tomato: 4, wheat: 3, sugarcane: 0, strawberry: 0, sunflower: 1 }

export const seedsBoard: Board<SeedsState> = {
  id: 'seeds',
  title: 'שקיות זרעים',
  kind: 'ui',
  added: '2026-11-29T01:40',
  ask: ASK,
  status: 'choose',
  still: 'yard-clean',
  spot: 'action',
  screen: 'seeds',
  research: [
    {
      pattern: 'בוחרים מה לשתול מתפריט קטן ליד החלקה, והחווה נשארת בעין; והגידול האחרון שנשתל זמין מיד, כי רוב הפעמים שותלים שוב את אותו דבר.',
      from: 'Hay Day – נגיעה בשדה ריק פותחת את הגידולים לידו, וגוררים על השדות',
      url: 'https://www.gamezebo.com/walkthroughs/hay-day-walkthrough/',
    },
    {
      pattern: 'לחיצה אחת שותלת את כל השדות הריקים שבהישג יד – לכן השקית אומרת את המחיר של כולם ואת מה שהם ייתנו, לא "למיטה".',
      from: 'Township – להחליק על כמה שדות בלי להרים את האצבע',
      url: 'https://playrix.helpshift.com/hc/en/3-township/faq/6589-planting-and-harvesting-1624983059',
    },
    {
      pattern: 'מה שיצא מהלחיצה נראה מיד במקום שאליו הוא הולך: הזרעים עפים אל הערוגה והמטבעות יורדים בספירה.',
      from: 'lab/CRAFT.md – Feedback for every press; Juice it or lose it (Jonasson & Purho)',
    },
  ],
  states: [
    { id: 'one', name: 'ערוגה אחת, רמה 6, 120 מטבעות (הגזר נשתל אחרון)', data: { level: 6, coins: 120, beds: 1, stock: STOCK, last: 'carrot' } },
    { id: 'three', name: 'שלוש ערוגות ריקות בהישג יד, רק 9 מטבעות', data: { level: 6, coins: 9, beds: 3, stock: STOCK, last: 'lettuce' } },
    { id: 'new', name: 'חווה חדשה: רמה 1, שני גידולים פתוחים', data: { level: 1, coins: 20, beds: 1, stock: {}, last: null } },
  ],
  variants: [
    {
      id: 'today',
      name: 'היום',
      note: 'כמו במשחק: גיליון עם כל השקיות ברשת – תמונה, שם, זמן, מחיר ("/bed" כשיש כמה ערוגות, והחשבון עליך), ושבב קטן בפינה עם כמה יש בממגורה. מה שעוד נעול – שורה של תמונות קטנות עם הרמה. שקית שאין לה מספיק מטבעות דהויה ולא אומרת למה.',
      motion: 'הגיליון עולה מלמטה (לרוחב: מימין). נגיעה בשקית שותלת והגיליון יורד.',
      render: (s, act) => <SeedsToday s={s} act={act} />,
    },
    {
      id: 'a',
      name: 'A · מגש שקיות נמוך',
      note:
        'הגיליון בחצי גובה – הערוגה והחווה נשארות בעין – ושלוש שקיות בשורה. כל שקית אומרת מה לחיצה אחת עולה ונותנת: המחיר של כל הערוגות שבהישג יד בתחתית הצהובה (בלי חשבון; וכשהמטבעות מספיקים לפחות – לכמה ערוגות), והקציר כמספר על התמונה (×12 = שלוש ערוגות של ארבע). ' +
        'מה שבממגורה – שבב ברור בפינה. מה שנשתל אחרון – ראשון, עם "Again". שקית שאין לה מספיק מטבעות: המחיר באדום, ונגיעה אומרת כמה חסר.',
      motion:
        'הגיליון עולה והשקיות נכנסות אחת אחרי השנייה. נגיעה: השקית שוקעת, התמונה קופצת, הזרעים עפים בקשת אל הערוגה, המטבעות למעלה בגיליון יורדים בספירה, והמגש יורד. שקית בלי מספיק מטבעות רועדת והשורה למטה אומרת כמה חסר.',
      adds: 'הגידול שנשתל אחרון עומד ראשון במגש, עם "Again".',
      render: (s, act) => <SeedsA s={s} act={act} />,
    },
  ],
}
