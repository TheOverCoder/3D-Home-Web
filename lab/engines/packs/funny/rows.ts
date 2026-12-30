import { row } from '../../life/offers'
import type { PackRows } from '../pack'

// Only for who likes it: whoever has neither `tipsy` nor `wild` keeps a sober and a sensible day. A drink is an evening's and by
// a clock (the two drinks share one), what comes of it is of the same hours, and nobody young is near any of it. The four with
// `odds` are the rare ones.

// prettier-ignore
export const ROWS: PackRows = {
  offers: [
    row({ id: 'beer-sip', act: 'beer-sip', by: ['seat', 'table'], in: ['bar', 'party', 'living'], need: 'fun', gives: 0.4, secs: [20, 45], sign: { hand: 'beer' }, why: 'בירה קרה', only: ['tipsy'], from: 18, hours: [18, 25], every: [20, 28], clearOf: { under: 18, m: 6 }, leads: { offer: 'tipsy-stand', odds: 0.5 } }, '{לוגם|לוגמת} בירה', '{שתה|שתתה} בירה @', 'הקצף נשאר על השפה עד שהשרוול הגיע'),
    row({ id: 'wine-swirl', act: 'wine-swirl', by: ['seat', 'table'], in: ['bar', 'party', 'living'], need: 'rest', gives: 0.4, secs: [25, 50], sign: { hand: 'wineglass', line: 'מממ... עץ אלון. ואולי גרביים' }, why: 'כוס יין', only: ['tipsy'], from: 18, hours: [18, 25], every: [20, 28], clearOf: { under: 18, m: 6 } }, '{מסובב|מסובבת} יין בכוס', '{שתה|שתתה} כוס יין @', '{הריח|הריחה}, {הנהן|הנהנה}, ולא {הבין|הבינה} ביין כלום'),
    row({ id: 'tipsy-stand', act: 'tipsy-stand', by: ['square', 'lamp', 'fence'], need: 'fun', gives: 0.3, secs: [15, 25], sign: { picture: 'laugh', line: 'מי הזיז את הרצפה?' }, why: 'הרצפה זזה קצת', only: ['tipsy'], from: 18, dry: true, hours: [19, 27], clearOf: { under: 18, m: 6 } }, '{מתנדנד|מתנדנדת} קלות', '{התנדנד|התנדנדה} קלות @, ולא {נפל|נפלה}', 'הכפר הסתובב. {הוא|היא} דווקא לא'),
    row({ id: 'tipsy-walk', act: 'tipsy-walk', by: ['square', 'grass'], need: 'fun', gives: 0.3, secs: [15, 25], sign: { hand: 'beerbottle', line: 'הביתה זה... לשם. לא, לשם' }, why: 'הדרך הביתה', only: ['tipsy'], from: 18, dry: true, hours: [19, 27], clearOf: { under: 18, m: 6 } }, '{מחפש|מחפשת} את הדרך הביתה', '{חיפש|חיפשה} את הדרך הביתה @', 'הדרך הייתה ישרה. ההליכה קצת פחות'),
    row({ id: 'tipsy-sing', act: 'tipsy-sing', by: ['square', 'well'], need: 'fun', gives: 0.6, secs: [20, 35], sign: { hand: 'beerbottle', picture: 'music' }, why: 'שיר לבקבוק', only: ['tipsy'], from: 18, dry: true, hours: [19, 27], clearOf: { under: 18, m: 6 }, odds: 0.7 }, '{שר|שרה} לתוך בקבוק', '{שר|שרה} לתוך בקבוק @', 'הבקבוק לא זייף אפילו פעם אחת'),
    row({ id: 'lamp-hug', act: 'lamp-hug', by: ['lamp'], need: 'talk', gives: 0.4, secs: [20, 35], sign: { picture: 'heart', line: 'רק אתה מאיר לי, חבר' }, why: 'חיבוק לפנס', only: ['tipsy'], from: 18, dry: true, hours: [19, 27], clearOf: { under: 18, m: 6 }, odds: 2 }, '{מחבק|מחבקת} פנס', '{חיבק|חיבקה} פנס רחוב', 'הפנס לא אמר מילה, אבל האיר פנים'),
    row({ id: 'statue-chat', act: 'statue-chat', by: ['statue'], need: 'talk', gives: 0.4, secs: [18, 30], sign: { picture: 'talk', line: 'נו? אין לך מה להגיד?' }, why: 'ויכוח עם פסל', only: ['wild'], odds: 1.5 }, '{מתווכח|מתווכחת} עם פסל', '{התווכח|התווכחה} עם פסל', 'הפסל נשאר בדעתו'),
    row({ id: 'air-guitar', act: 'air-guitar', by: ['square', 'grass', 'wall'], need: 'fun', gives: 0.5, secs: [15, 30], sign: { picture: 'music' }, why: 'סולו בלי גיטרה', only: ['wild'], dry: true, hours: [9, 24] }, '{מנגן|מנגנת} בגיטרה שאין', '{ניגן|ניגנה} סולו @, בלי גיטרה', 'אף מיתר לא נקרע'),
    row({ id: 'chicken', act: 'chicken', by: ['animals', 'grass'], need: 'fun', gives: 0.45, secs: [15, 25], sign: { picture: 'laugh', line: 'קוּ קוּ ריקוּ!' }, why: 'חיקוי של תרנגולת', only: ['wild'], dry: true, hours: [7, 20] }, '{הולך|הולכת} כמו תרנגולת', '{הלך|הלכה} כמו תרנגולת @', 'התרנגולות ביקשו לא להשוות'),
    row({ id: 'bucket-hat', act: 'bucket-hat', by: ['well', 'grass', 'fence'], need: 'fun', gives: 0.5, secs: [15, 25], sign: { hand: 'pailhat' }, why: 'דלי במקום כובע', bare: 'head', only: ['wild'], hours: [8, 21], odds: 1 }, '{מצדיע|מצדיעה} עם דלי על הראש', '{הצדיע|הצדיעה} עם דלי על הראש', 'הדלי עמד דום'),
  ],
  scenes: [],
}
