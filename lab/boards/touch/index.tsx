import type { Board } from '../../board'
import type { TouchState } from './parts'
import { TouchA } from './TouchA'
import { TouchToday } from './TouchToday'

// The touch controls (src/ui/TouchControls.tsx, their rules in src/styles.css, the stick's numbers in src/lib/stick.ts):
// the stick in the bottom-left corner with three round buttons over it, the action buttons and jump in the
// bottom-right one. Their places are the game's (touchLayout, copied in ./place.ts): this board is about how they look
// and answer a thumb, on the yard's bright path and on the living room's dark floor (a still of the game with no
// interface: ./house-*.jpg). The actions are the game's own faces (ActionFace) and words.

const ASK = 'ביקשת מזמן במעבדה (🙋) עיצוב למסך הזה, והיום, כשנשאלת אם לעצב את ארבעתם: "כן, את כולם".'

const HARVEST = { icon: { verb: 'pick' as const, item: 'lettuce', count: 4, word: 'Harvest' }, label: 'Harvest 4 lettuces' }
const WATER = { icon: { verb: 'water' as const, count: 2 }, label: 'Water 2 beds' }
const WATCH = { icon: { verb: 'watch' as const, word: 'Watch' }, label: 'Watch the screen' }

export const touchBoard: Board<TouchState> = {
  id: 'touch',
  title: 'כפתורי המגע',
  kind: 'ui',
  added: '2026-11-29T01:40',
  ask: ASK,
  status: 'choose',
  still: 'yard',
  spot: 'action',
  screen: 'touch',
  research: [
    {
      pattern: 'כפתור על המסך מראה ציור של מה שהוא עושה, לא שם של כפתור או מילה באנגלית ("JUMP"): לכן הקפיצה היא חץ שעולה מהקרקע.',
      from: 'Apple Human Interface Guidelines – Game controls',
      url: 'https://developer.apple.com/design/human-interface-guidelines/game-controls',
    },
    {
      pattern: 'לחיצה נראית גם כשהאגודל מכסה את הכפתור: הכפתור שוקע, טבעת יוצאת ממנו, והציור שבו עושה את הפעולה (החץ קופץ, הפרסה מסתובבת).',
      from: 'Apple Human Interface Guidelines – Always include visible and tactile press states',
      url: 'https://developer.apple.com/design/human-interface-guidelines/game-controls',
    },
    {
      pattern: 'המקל שקט כשלא נוגעים בו ומתבהר כשאוחזים, ומראה לאן הולכים. האגודל לא צריך לפגוע בו בדיוק: הוא בא אל האגודל.',
      from: 'Apple HIG – thumbstick at rest / in motion; Stardew Valley לטלפון – ג׳ויסטיק שמופיע במקום האגודל',
      url: 'https://wiki.stardewvalley.net/Mobile_Controls',
    },
    {
      pattern: 'מלמדים כפתור במקום שלו, בפעם הראשונה שהוא מופיע, ולא בחלון הסבר: השם עולה מעליו ונעלם. ונגיעה ארוכה אומרת את השם בלי לעשות דבר.',
      from: 'lab/CRAFT.md – The first 30 seconds; Celia Hodent, The Gamer’s Brain (ללמד תוך כדי עשייה)',
    },
  ],
  states: [
    { id: 'yard', name: 'בחצר: חסה לקצור וערוגות להשקות', data: { where: 'yard', main: HARVEST, second: WATER, first: false } },
    { id: 'house', name: 'בבית: רצפת עץ כהה וקיר לבן', data: { where: 'house', main: WATCH, second: null, first: false } },
    { id: 'first', name: 'הפעם הראשונה: שלושת הכפתורים מעל המקל מגיעים', data: { where: 'yard', main: null, second: null, first: true } },
  ],
  variants: [
    {
      id: 'today',
      name: 'היום',
      note: 'כמו במשחק: מקל, שלושה כפתורים עגולים מעליו עם ציור בלי מילה (חץ, הולך, פרסה), JUMP במילה באנגלית, והכפתור העגול עם מילה מתחתיו. הכפתורים כהים עם שוליים דקים וחיוורים: על הרצפה הכהה כמעט לא רואים אותם. "להסתכל לאן שהולכים" אומר מה עשה בהודעה למעלה, רחוק מהאגודל.',
      motion: 'כפתור נלחץ ומתכווץ; מהכפתור העגול יוצאת טבעת. JUMP גדל ודוהה תחת האצבע. בפעם הראשונה שלושת הכפתורים פשוט מופיעים.',
      render: (s) => <TouchToday s={s} />,
    },
    {
      id: 'a',
      name: 'A · שפה אחת, שוליים בהירים',
      note:
        'אותם מקומות בדיוק. כל כפתור עגול מאותה "זכוכית": עיגול כהה, טבעת לבנה מבפנים וקו כהה דק מבחוץ – רואים אותו על קיר לבן, על רצפה כהה ועל דשא. הקפיצה היא ציור (חץ שעולה מהקרקע) ולא מילה. ' +
        'שלושת הכפתורים מעל המקל אומרים מה הם במקום שלהם: בפעם הראשונה השמות שלהם עולים מעליהם אחד אחרי השני; כל לחיצה אומרת שם מה עשתה (במקום הודעה למעלה); ונגיעה ארוכה אומרת את השם בלי לעשות כלום. המילה מתחת לכפתור העגול 15px.',
      motion:
        'כל ציור עושה את מה שהכפתור עושה: החץ של הקפיצה קופץ, הפרסה מסתובבת חצי סיבוב, החץ של המבט מסתובב למקומו, וההולך צועד כל זמן שהוא הולך לבד. אוחזים במקל: הוא מתבהר וגדל מעט, וקשת צהובה על הטבעת מראה לאן הולכים; מעבר לטבעת הריצה הידית נהיית צהובה. ' +
        'בפעם הראשונה שלושת הכפתורים קופצים מאחורי המקל אחד אחרי השני, ואז השם של כל אחד עולה מעליו.',
      adds: 'השמות של שלושת הכפתורים מעל המקל עולים מעליהם בפעם הראשונה שהם מופיעים, ובנגיעה ארוכה.',
      render: (s) => <TouchA s={s} />,
    },
  ],
}
