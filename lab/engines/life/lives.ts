import type { Life, Person, Trait } from '../../../src/life/rows'

// Whose day it is: the hours of each life, what makes one unlike another, and the five neighbours themselves (the game's own,
// src/data/people.ts: the baker is up at four, the teacher gives top marks for everything, the knitter knits for whoever
// stands still, the beekeeper is as calm as his hives, the child asks why). Their hours differ, so that somebody is about
// from before dawn until late, and no two of them sit down to eat at one time.

// prettier-ignore
export const LIVES: readonly Life[] = [
  { id: 'baker', label: 'אופה', loose: 0.2, things: ['stall'], blocks: [
    { from: 20.5, to: 28, does: 'sleep' }, { from: 4, to: 4.6, does: 'food' }, { from: 4.6, to: 10.5, does: 'work' }, { from: 10.5, to: 11.5, does: 'free' }, { from: 11.5, to: 12.2, does: 'food' },
    { from: 12.2, to: 13.2, does: 'rest' }, { from: 13.2, to: 16.5, does: 'work' }, { from: 16.5, to: 17.6, does: 'fun' }, { from: 17.6, to: 18.7, does: 'free' }, { from: 18.7, to: 19.4, does: 'food' }, { from: 19.4, to: 20.5, does: 'rest' }] },
  { id: 'teacher', label: 'מורה', loose: 0.2, things: ['board'], blocks: [
    { from: 22.7, to: 30.5, does: 'sleep' }, { from: 6.5, to: 7.1, does: 'food' }, { from: 7.1, to: 12.6, does: 'work' }, { from: 12.6, to: 13.3, does: 'food' }, { from: 13.3, to: 14.6, does: 'rest' },
    { from: 14.6, to: 18, does: 'free' }, { from: 18, to: 19.4, does: 'talk' }, { from: 19.4, to: 20.1, does: 'food' }, { from: 20.1, to: 22.7, does: 'free' }] },
  { id: 'knitter', label: 'סורגת', loose: 0.3, things: ['seat'], blocks: [
    { from: 23.4, to: 31.8, does: 'sleep' }, { from: 7.8, to: 8.5, does: 'food' }, { from: 8.5, to: 11.5, does: 'work' }, { from: 11.5, to: 13, does: 'talk' }, { from: 13, to: 13.7, does: 'food' },
    { from: 13.7, to: 14.7, does: 'rest' }, { from: 14.7, to: 17.9, does: 'free' }, { from: 17.9, to: 18.6, does: 'food' }, { from: 18.6, to: 20.6, does: 'talk' }, { from: 20.6, to: 22.4, does: 'work' }, { from: 22.4, to: 23.4, does: 'rest' }] },
  { id: 'beekeeper', label: 'כוורן', loose: 0.2, things: ['hives'], blocks: [
    { from: 21.3, to: 29.4, does: 'sleep' }, { from: 5.4, to: 6, does: 'food' }, { from: 6, to: 10, does: 'work' }, { from: 10, to: 11.2, does: 'fun' }, { from: 11.2, to: 13, does: 'work' },
    { from: 13, to: 13.7, does: 'food' }, { from: 13.7, to: 15, does: 'rest' }, { from: 15, to: 17.2, does: 'work' }, { from: 17.2, to: 18.6, does: 'free' }, { from: 18.6, to: 20, does: 'talk' }, { from: 20, to: 20.6, does: 'food' }, { from: 20.6, to: 21.3, does: 'rest' }] },
  { id: 'child', label: 'ילדה', loose: 0.2, things: ['square'], blocks: [
    { from: 19.8, to: 31, does: 'sleep' }, { from: 7, to: 7.7, does: 'food' }, { from: 7.7, to: 12.2, does: 'work' }, { from: 12.2, to: 12.9, does: 'food' }, { from: 12.9, to: 13.6, does: 'rest' }, { from: 13.6, to: 15.5, does: 'fun' },
    { from: 15.5, to: 18.2, does: 'free' }, { from: 18.2, to: 18.9, does: 'food' }, { from: 18.9, to: 19.8, does: 'rest' }] },
  // (the hours of anybody, by age: src/life/who.ts gives a random person one. No trade, so nothing is asked of the place, and the label is said of the day and not of the person)
  { id: 'worker', label: 'ימי עבודה', loose: 0.4, things: [], blocks: [
    { from: 23, to: 30.6, does: 'sleep' }, { from: 6.6, to: 7.3, does: 'food' }, { from: 7.3, to: 12.4, does: 'work' }, { from: 12.4, to: 13.1, does: 'food' }, { from: 13.1, to: 14, does: 'rest' }, { from: 14, to: 16.6, does: 'work' },
    { from: 16.6, to: 18, does: 'free' }, { from: 18, to: 19.2, does: 'talk' }, { from: 19.2, to: 19.9, does: 'food' }, { from: 19.9, to: 21.8, does: 'free' }, { from: 21.8, to: 23, does: 'rest' }] },
  { id: 'late', label: 'ציפור לילה', loose: 0.4, things: [], blocks: [
    { from: 25, to: 33, does: 'sleep' }, { from: 9, to: 9.7, does: 'food' }, { from: 9.7, to: 11.4, does: 'free' }, { from: 11.4, to: 14.4, does: 'work' }, { from: 14.4, to: 15.1, does: 'food' }, { from: 15.1, to: 16.1, does: 'rest' },
    { from: 16.1, to: 18.6, does: 'work' }, { from: 18.6, to: 20.4, does: 'fun' }, { from: 20.4, to: 21.1, does: 'food' }, { from: 21.1, to: 22.6, does: 'talk' }, { from: 22.6, to: 25, does: 'free' }] },
  { id: 'student', label: 'לימודים', loose: 0.3, things: [], blocks: [
    { from: 23.6, to: 31, does: 'sleep' }, { from: 7, to: 7.7, does: 'food' }, { from: 7.7, to: 12.9, does: 'work' }, { from: 12.9, to: 13.6, does: 'food' }, { from: 13.6, to: 14.7, does: 'rest' }, { from: 14.7, to: 16.9, does: 'fun' },
    { from: 16.9, to: 18.2, does: 'work' }, { from: 18.2, to: 19.5, does: 'talk' }, { from: 19.5, to: 20.2, does: 'food' }, { from: 20.2, to: 22.5, does: 'free' }, { from: 22.5, to: 23.6, does: 'rest' }] },
  { id: 'pupil', label: 'בית ספר', loose: 0.2, things: [], blocks: [
    { from: 20.4, to: 30.7, does: 'sleep' }, { from: 6.7, to: 7.4, does: 'food' }, { from: 7.4, to: 12.7, does: 'work' }, { from: 12.7, to: 13.4, does: 'food' }, { from: 13.4, to: 14.2, does: 'rest' }, { from: 14.2, to: 16.2, does: 'fun' },
    { from: 16.2, to: 18.4, does: 'free' }, { from: 18.4, to: 19.1, does: 'food' }, { from: 19.1, to: 20.4, does: 'rest' }] },
  { id: 'retired', label: 'פנסיה', loose: 0.4, things: [], blocks: [
    { from: 22, to: 29.8, does: 'sleep' }, { from: 5.8, to: 6.5, does: 'food' }, { from: 6.5, to: 8.4, does: 'free' }, { from: 8.4, to: 10.6, does: 'work' }, { from: 10.6, to: 12.1, does: 'talk' }, { from: 12.1, to: 12.8, does: 'food' },
    { from: 12.8, to: 14.8, does: 'rest' }, { from: 14.8, to: 17.7, does: 'free' }, { from: 17.7, to: 18.4, does: 'food' }, { from: 18.4, to: 20, does: 'talk' }, { from: 20, to: 22, does: 'rest' }] },
]

/** Few and loud: whoever has one is known by its offer (which the writer weighs half as much again by itself). Under one: what
 *  they leave to others. The day's mood moves each thing by as much (write.ts), so under a half as much again none is seen. `temper`: how whoever has it moves (src/life/temper.ts). */
// prettier-ignore
export const TRAITS: readonly Trait[] = [
  { id: 'warm', label: 'לב פתוח', weigh: { talk: 1.6, joke: 2, tray: 1.6 }, offer: 'wave', line: 'יש פה מקום לעוד אחד. תמיד יש.', temper: [-0.1, 0.35, -0.1, -0.5] },
  { id: 'quiet', label: 'שקט', weigh: { talk: 0.5, rest: 1.4, windows: 0.5, oil: 0.5, shutter: 0.5, joke: 0.5 }, offer: 'read', line: 'רגע, זה בדיוק אמצע הפרק.', temper: [0.1, -0.4, -0.5, 0.4] },
  { id: 'nibbler', label: 'תמיד רעב', weigh: { taste: 2.5, apple: 1.8, soup: 1.5, weeds: 0.5, prune: 0.5, windows: 0.6 }, offer: 'apple', line: 'זה לא נשנוש. זו בדיקת איכות.', temper: [-0.1, 0.1, 0.2, -0.3] },
  { id: 'tidy', label: 'סדר וניקיון', weigh: { sweep: 1.6, wipe: 2, leaves: 2, windows: 2.2, 'statue-wash': 2.2, hose: 1.8, 'seat-wipe': 2, gather: 2 }, offer: 'sweep', line: 'עוד עלה אחד, וזהו.', temper: [0.7, 0, 0.3, 0.5] },
  { id: 'green', label: 'אצבעות ירוקות', weigh: { water: 1.5, plant: 2, hoe: 2.4, smell: 1.8, prune: 2.2, weeds: 2.2, 'show-flower': 2 }, offer: 'water', line: 'הוא גדל. נשבע לך, מאתמול הוא גדל.', temper: [0.1, -0.3, -0.4, -0.1] },
  { id: 'curious', label: 'סקרנות', weigh: { teach: 3, notices: 1.5, look: 1.8, spelling: 1.8, oil: 0.5, shutter: 0.5, windows: 0.6, paint: 0.5 }, offer: 'notices', line: 'מעניין. מאוד מעניין. ומה זה?', temper: [-0.5, -0.1, 0.5, -0.1] },
  { id: 'musical', label: 'מוזיקה בראש', weigh: { guitar: 2, groove: 1.4, radio: 2 }, offer: 'guitar', line: 'המממ, המממ, המממ.', temper: [-0.2, -0.2, 0, -0.6] },
  { id: 'dreamer', label: 'ראש בעננים', weigh: { clouds: 1.2, look: 2, sit: 1.2, fish: 2, stars: 2, stargaze: 1.6 }, offer: 'clouds', line: 'הענן הזה עומד להפוך לאווז. עוד רגע.', temper: [-0.9, -0.5, -0.7, -0.2] },
  { id: 'animals', label: 'חיות, חיות, חיות', weigh: { pet: 3, feed: 3, ants: 1.1, draw: 1.9, snail: 1.2, show: 1.7 }, offer: 'ants', line: 'גם לנמלים יש סבתא?', temper: [-0.2, -0.3, -0.1, -0.2] },
  { id: 'springy', label: 'קפיצים ברגליים', weigh: { jump: 1.1, ball: 1.1, hopscotch: 1.9, kite: 1.9, playground: 2.5, 'leaf-pile': 2.5, puddles: 2.5 }, offer: 'jump', line: 'אפשר גם בקפיצות!', temper: [-0.3, -0.3, 0.8, -0.7] },
  { id: 'handy', label: 'ידי זהב', weigh: { fix: 1.5, paint: 2.2, 'paint-door': 2.2, oil: 2.2, shutter: 2.2, 'fence-mend': 2.4, 'bike-mend': 2.4, mend: 2, 'seat-mend': 2.2, paving: 2.2 }, offer: 'fix', line: 'זה לא שבור. זה באמצע תיקון.', temper: [0.6, 0.4, 0.1, 0.1] },
  { id: 'sporty', label: 'מרץ של בוקר', weigh: { 'warm-up': 1.5, stroll: 2.4, nap: 0.4 }, offer: 'warm-up', line: 'ולמעלה, ולמטה, ודי להיום.', temper: [0.3, 0.4, 0.7, -0.1] },
  { id: 'cats', label: 'חברה של חתולים', weigh: { cat: 1.5, crumbs: 2, story: 1.8, oil: 0.4, shutter: 0.4, paint: 0.4, weeds: 0.6, prune: 0.6 }, offer: 'cat', line: 'ששש. יש לי פה מישהו ישן.', temper: [-0.1, -0.5, -0.6, 0] },
  { id: 'whys', label: 'למה? ולמה? ולמה?', weigh: { whys: 1.1, spy: 1.9, hide: 1.9, treasure: 1.9, 'copy-statue': 1.9, 'pick-bun': 1.9, school: 2, lesson: 1.6 }, offer: 'whys', line: 'אבל למה? ולמה דווקא ככה?', temper: [-0.5, -0.1, 0.6, -0.3] },
]

// (likes: a thing in the hand or a picture, which the writer looks for in what they may do, and a good of the farm; the child lives with the grown one she likes best, of-place.ts: the knitter)
// (`strong`: what each lifts, out of their own figure in ./look.ts by ../motion/load.ts `strongIn`: bear.test.ts holds the two together)
// prettier-ignore
export const PEOPLE: readonly Person[] = [
  { id: 'baker', name: 'משה', life: 'baker', traits: ['warm', 'nibbler', 'handy'], home: '', likes: ['bread', 'flour'], friends: { teacher: 0.5, knitter: 0.6, beekeeper: 0.35, child: 0.7 }, walk: 1.05, strong: 105 },
  { id: 'teacher', name: 'דליה', she: true, life: 'teacher', traits: ['curious', 'green', 'sporty'], home: '', likes: ['book', 'strawberry'], friends: { baker: 0.5, knitter: 0.4, beekeeper: 0.25, child: 0.65 }, walk: 1.2, strong: 41 },
  { id: 'knitter', name: 'רינה', she: true, life: 'knitter', traits: ['tidy', 'cats'], home: '', likes: ['yarn', 'wool'], friends: { baker: 0.6, teacher: 0.4, beekeeper: 0.7, child: 0.9 }, walk: 0.85, strong: 22 },
  { id: 'beekeeper', name: 'אורי', life: 'beekeeper', traits: ['quiet', 'musical', 'dreamer'], home: '', likes: ['bee', 'lemon_cake'], friends: { baker: 0.35, teacher: 0.25, knitter: 0.7, child: 0.5 }, walk: 0.95, strong: 74 },
  { id: 'child', name: 'טלי', she: true, life: 'child', traits: ['whys', 'animals', 'springy'], home: '', likes: ['ball', 'milk'], friends: { baker: 0.7, teacher: 0.65, knitter: 0.9, beekeeper: 0.5 }, kid: true, walk: 1.3, strong: 11 },
]

/** What a random person may be called (who.ts): him, and her. */
// prettier-ignore
export const NAMES: readonly [he: readonly string[], she: readonly string[]] = [
  ['אבי', 'בועז', 'גיא', 'דני', 'הדר', 'זאב', 'חיים', 'יואב', 'יוסי', 'כפיר', 'מאיר', 'נדב', 'סשה', 'עומר', 'פאדי', 'צבי', 'רון', 'שלמה', 'תומר', 'אמיר'],
  ['אביגיל', 'ברכה', 'גלית', 'דינה', 'הילה', 'ורד', 'זהבה', 'חנה', 'יעל', 'לאה', 'מיכל', 'נועה', 'סיגל', 'עדי', 'פנינה', 'ציפי', 'רותם', 'שרה', 'תמר', 'אמל'],
]
