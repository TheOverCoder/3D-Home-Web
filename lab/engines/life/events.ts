import { LIVES, TRAITS } from './lives'
import { OFFERS } from './offers'
import type { Event, Rows } from './rows'
import { SCENES } from './scenes'

// What happens now and then, and what comes of it. One that asks something of the player waits, and hurts nobody when it is
// passed over: the day goes on another way.

/** How it is told of whoever it happened to: of anyone, or as each life took it; and what is told once the player gave what
 *  was asked, or when the day ended without it ({of him|of her}, # is their name). */
export const EVENT_WORDS = new Map<string, { any: string; by?: Readonly<Record<string, string>>; given?: string; passed?: string }>()
const row = (e: Event, any: string, more: { by?: Readonly<Record<string, string>>; given?: string; passed?: string } = {}): Event => {
  EVENT_WORDS.set(e.id, { any, ...more })
  return e
}
// prettier-ignore
export const EVENTS: readonly Event[] = [
  row({ id: 'no-flour', told: 'לאופה נגמר הקמח', when: { life: 'baker', hour: [9, 15] }, odds: 0.5, rest: 3, brings: [{ need: 'talk', life: 'baker' }],
    asks: { good: 'flour', words: 'נגמר לי הקמח, והתנור כבר חם. יש לך אולי שק אחד?', thanks: 'הצלת את הלחם של היום! הראשון שיוצא מהתנור הוא שלך.', scene: 'share' } },
    'באמצע העבודה נגמר {לו|לה} הקמח', { given: 'הבאת קמח בדיוק בזמן, והתנור לא הספיק להתקרר', passed: 'אז {אפה|אפתה} לחמניות קטנות, וכולם אמרו שהן דווקא טעימות יותר' }),
  row({ id: 'no-wool', told: 'לסורגת נגמר הצמר באמצע שורה', when: { life: 'knitter', hour: [9, 17] }, odds: 0.45, rest: 4, brings: [{ need: 'talk', life: 'knitter' }],
    asks: { good: 'wool', words: 'הצמר נגמר לי באמצע הצעיף. עכשיו יש לו רק צד אחד. יש לך קצת?', thanks: 'איזה צמר רך! אני מתחילה מיד, לפני שהוא יתחרט.', scene: 'scarf' } },
    'באמצע שורה נגמר {לו|לה} הצמר', { given: 'הבאת צמר, ולצעיף יש עכשיו שני צדדים', passed: 'אז השורה האחרונה תחכה למחר. הצעיף לא ממהר' }),
  row({ id: 'smell-of-bread', told: 'ריח של לחם טרי התפשט בכל הכיכר', when: { hour: [7, 9] }, odds: 0.35, rest: 3, brings: [{ need: 'food' }, { scene: 'buy' }] },
    'ריח של לחם טרי מילא את הכיכר', { by: {
      baker: 'ריח של לחם טרי מילא את הכיכר, ו# עשה את עצמו מופתע', teacher: 'ריח של לחם טרי הגיע עד ל#, והוא קיבל עשר', knitter: 'ריח של לחם טרי מילא את הכיכר, ו# אמרה שככה בדיוק מתחיל יום טוב',
      beekeeper: 'ריח של לחם טרי הגיע ל#, וזה עבר לו בראש יחד עם דבש', child: 'ריח של לחם טרי מילא את הכיכר, ו# הלכה אחרי האף' } }),
  row({ id: 'swarm', told: 'נחיל של דבורים יצא לטייל בכיכר', when: { life: 'beekeeper', hour: [13, 17], rain: false }, odds: 0.2, rest: 7, brings: [{ need: 'work', life: 'beekeeper' }, { scene: 'bee-talk' }] },
    'כמה דבורים יצאו לטייל בכיכר, ו{הוא|היא} {ליווה|ליוותה} אותן חזרה בנחת'),
  row({ id: 'song', told: 'מישהו התחיל לנגן, והכיכר התעוררה', when: { hour: [16.5, 19], rain: false }, odds: 0.35, rest: 3, brings: [{ need: 'fun' }, { scene: 'music' }] },
    'מישהו התחיל לנגן בכיכר', { by: {
      baker: 'מישהו התחיל לנגן בכיכר, והרגל של # תופפה לבד', teacher: 'מישהו התחיל לנגן בכיכר, ו# נתנה לנגינה עשר', knitter: 'מישהו התחיל לנגן בכיכר, ו# נזכרה בשיר מפעם',
      beekeeper: 'מישהו התחיל לנגן בכיכר, ול# זה נשמע כמו כוורת שמחה', child: 'מישהו התחיל לנגן בכיכר, ו# שאלה אם אפשר יותר חזק' } }),
  row({ id: 'first-drops', told: 'התחיל לרדת גשם, וכולם רצו הביתה', when: { rain: true }, odds: 0.5, rest: 2, brings: [{ need: 'rest' }] },
    'הגשם תפס את כולם באמצע', { by: {
      baker: 'התחיל גשם, והדאגה הראשונה של # הייתה ללחם', teacher: 'התחיל גשם, ו# הכריזה על הפסקה', knitter: 'התחיל גשם, ו# אמרה שהיא הרגישה אותו בברך כבר אתמול',
      beekeeper: 'התחיל גשם. # אמר שהדבורים ידעו קודם', child: 'התחיל גשם, ו# בדקה את עומק השלוליות' } }),
]

export const ALL: Rows = { offers: OFFERS, scenes: SCENES, lives: LIVES, traits: TRAITS, events: EVENTS }
