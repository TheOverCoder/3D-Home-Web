import type { Board } from '../../board'
import type { EditState } from './data'
import { EditA } from './EditA'
import { EditToday } from './EditToday'

// The farm's edit mode and decorating the house (src/farm/EditPanel.tsx and EditMode.tsx; src/home/DecoratePanel.tsx and
// FurnitureShop.tsx; their rules in src/styles.css): what is on the screen over the 3D view while you move things, buy
// land and furnish a room. Over stills of the game with no interface (./edit-farm-*.jpg, ./decorate-*.jpg; ./data.ts
// says where each thing is on them). A picked place drags for real over the still, and says whether it fits there by the
// same kind of rule the game's has (on another place, off your land).

const ASK = 'ביקשת מזמן במעבדה (🙋) עיצוב למסך הזה, והיום, כשנשאלת אם לעצב את ארבעתם: "כן, את כולם".'

const STORED = { bench: 1, lantern: 2 }

export const editBoard: Board<EditState> = {
  id: 'edit',
  title: 'עריכת החווה וקישוט הבית',
  kind: 'ui',
  added: '2026-11-29T01:40',
  ask: ASK,
  status: 'choose',
  still: 'none',
  spot: 'settings',
  screen: 'edit',
  research: [
    {
      pattern: 'במצב עריכה רואים מיד מה אפשר להזיז: סימן קטן על כל דבר שזז, והמקום שמתחת לו נצבע בירוק כשהוא מתאים ובאדום כשלא – בלי לנסות ולגלות.',
      from: 'Township, 5 Star Chef 2 – מצב עריכה: ירוק/אדום מתחת לדבר שגוררים',
      url: 'https://99games.helpshift.com/hc/de/5-star-chef-2/faq/315-how-do-i-move-or-rearrange-items-in-my-restaurant',
    },
    {
      pattern: 'שומרים את הסצנה בעין בזמן שבוחרים: חנות שהיא מגירה נמוכה, והרהיט נכנס לחדר לפני שמשלמים – רואים איפה הוא יעמוד ואז קונים.',
      from: 'Animal Crossing / The Sims – קטלוג שנשאר פתוח מעל החדר; מדפים בשורה אחת שגוללים הצידה',
    },
    {
      pattern: 'תוויות של דברים מחוץ למסך נשארות בתוך המסך, בקצה, עם חץ לכיוון שלהם – לא נחתכות.',
      from: 'מצפנים וסמנים מחוץ למסך במשחקי עולם פתוח (off-screen indicators)',
    },
    {
      pattern: 'הסבר על הסרגל (גרור לסובב, צבוט לקרב) מופיע פעם אחת כרמז ונעלם, במקום שורה קבועה בכרטיס.',
      from: 'lab/CRAFT.md – The first 30 seconds; Apple HIG – Onboarding',
      url: 'https://developer.apple.com/design/human-interface-guidelines/onboarding',
    },
  ],
  states: [
    { id: 'farm', name: 'עריכת החווה: כלום לא נבחר (רמה 9, 260 מטבעות, ספסל ושני פנסים במחסן)', data: { mode: 'farm', picked: null, shop: false, coins: 260, level: 9, stored: STORED } },
    { id: 'picked', name: 'הלול נבחר: גוררים אותו (נסו לגרור אותו על המרעה)', data: { mode: 'farm', picked: 'hens', shop: false, coins: 260, level: 9, stored: STORED } },
    { id: 'house', name: 'קישוט הסלון', data: { mode: 'house', picked: null, shop: false, coins: 520, level: 9, stored: {} } },
    { id: 'shop', name: 'חנות הרהיטים פתוחה', data: { mode: 'house', picked: null, shop: true, coins: 520, level: 9, stored: {} } },
  ],
  variants: [
    {
      id: 'today',
      name: 'היום',
      note:
        'כמו במשחק: בחווה – הלוח של החלק העליון נשאר, Done בפינה, והכרטיס הוא כותרת, שתי שורות הסבר ושורת עזרה. התוויות של האדמה נחתכות בקצות המסך. לא רואים מה אפשר להזיז עד שנוגעים. ' +
        'בבית – Undo ו־Done, שתי שורות כפתורים (Things/Walls/Floor והחדרים), בלי מטבעות. חנות הרהיטים היא גיליון שמכסה את החדר, ואחריו עוד כרטיס לקנייה.',
      motion: 'הכרטיס עולה. דבר שנבחר: המסגרת שלו כתומה, ובגרירה ירוקה או אדומה; משוחרר במקום לא טוב – חוזר. החנות עולה כגיליון מלא.',
      render: (s) => <EditToday s={s} />,
    },
    {
      id: 'a',
      name: 'A · מצב עריכה אחד, בשפה אחת',
      note:
        'אותו דבר בחווה ובבית: למעלה Undo (בבית), המטבעות ו־Done; על כל דבר שאפשר להזיז ✥ קטן; וכרטיס של שורה אחת. אדמה למכירה עונדת את תג המחיר (כמו ערוגה), שלמה בתוך המסך עם חץ לכיוון שלה; נגיעה שואלת בכרטיס, עם Cancel ו־Buy. ' +
        'דבר שנבחר: הסימן שלו הופך לידית, וגוררים אותו – "Fits here" בירוק או הסיבה באדום מעליו. בבית: החדרים מתג אחד למעלה, והחנות מגירה נמוכה שמשאירה את החדר בעין: רהיט שנוגעים בו עף לחדר, למקום שבו יעמוד, ושם קונים אותו (Buy) או מחזירים (✕).',
      motion:
        'כשנכנסים למצב: הסימנים ✥ קופצים בגל מהאמצע החוצה – רואים בבת אחת מה זז – והתגים של האדמה נופלים פנימה. נגיעה בסימן: הוא נעלם והמסגרת של הדבר מופיעה עם ידית; בגרירה היא ירוקה או אדומה, משוחררת במקום רע – קופצת חזרה. ' +
        'רמז "גרור / צבוט" עולה פעם אחת ונעלם. במגירה: נגיעה ברהיט – הוא עף בקשת לחדר ונוחת עם טבעת מקווקוות ו־Buy עליו; Buy – המטבעות למעלה יורדים בספירה ו־✥ קופץ עליו.',
      adds: 'בחנות הרהיטים, הרהיט נכנס לחדר במקום שבו יעמוד לפני שקונים אותו, וקונים אותו שם.',
      render: (s) => <EditA s={s} />,
    },
  ],
}
