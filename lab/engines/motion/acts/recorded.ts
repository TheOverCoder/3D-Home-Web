import { act, type Act } from '../act'

// Movements of the clips' library (clips/CREDITS.md), where the whole body goes at once and a hand's keys are not as good:
// dances, falls and jumps, sitting on the ground. `instead` is what is done until the library has been read.

const both = { arms: 'both', back: 0.8 } as const
export const RECORDED: Act[] = [
  act('groove', 'ריקוד קצבי', 'dance', 1.21, { tags: ['dance'], clip: 'dance-simple', instead: 'step-touch', steps: true, mood: 'happy', vary: 0 }),
  act('pump', 'ידיים בקצב', 'dance', 1.96, { tags: ['dance'], clip: 'dance-arm-pump', instead: 'step-touch', steps: true, mood: 'laugh', vary: 0 }),
  act('show', 'ריקוד במה', 'dance', 6.42, { tags: ['dance'], clip: 'dance-body-roll', instead: 'step-touch', steps: true, mood: 'happy' }),
  act('charleston', "צ'רלסטון", 'dance', 2.25, { tags: ['dance'], clip: 'dance-charleston', instead: 'twist', steps: true, mood: 'laugh' }),
  act('reach', 'ריקוד עם הידיים', 'dance', 2.5, { tags: ['dance'], clip: 'dance-reach-hip', instead: 'step-touch', steps: true, mood: 'happy' }),
  act('dab', 'דאב', 'dance', 1.92, { tags: ['dance', 'wild'], clip: 'dab', instead: 'jump', loop: false, mood: 'laugh' }),
  act('greet', 'שלום קטן', 'talk', 4.92, { tags: ['friends'], clip: 'greeting', instead: 'wave', loop: false, upper: both, mood: 'happy' }),
  act('confused', 'מבולבלים', 'feel', 2.83, { tags: ['feel'], clip: 'confused', instead: 'scratch', loop: false, upper: both, mood: 'think' }),
  act('refuse', 'לא, תודה', 'talk', 3.71, { tags: ['friends'], clip: 'reject', instead: 'no', loop: false, upper: both }),
  act('angry', 'כועסים', 'feel', 0.75, { tags: ['feel'], clip: 'angry', instead: 'stomp', mood: 'angry' }),
  act('cold', 'קר לי', 'feel', 0.17, { tags: ['feel'], clip: 'shiver', instead: 'scared', mood: 'sad', vary: 0 }),
  act('cry-floor', 'בוכים על הרצפה', 'feel', 2.46, { tags: ['feel'], clip: 'sit-ground-crying', instead: 'cry', rest: 'floor', mood: 'sad' }),
  act('win', 'ניצחנו', 'feel', 1.83, { tags: ['feel'], clip: 'victory', instead: 'cheer', loop: false, steps: true, mood: 'laugh' }),
  act('win-fist', 'יש', 'feel', 2.46, { tags: ['feel'], clip: 'victory-fist-pump', instead: 'cheer', loop: false, mood: 'laugh' }),
  act('rail', 'נשענים על גדר', 'stand', 2.46, { tags: ['rest'], clip: 'idle-rail', instead: 'heels' }),
  act('rail-call', 'קוראים מעל הגדר', 'talk', 2.46, { tags: ['friends'], clip: 'idle-rail-call', instead: 'call', talks: true }),
  act('floor-back', 'יושבים ונשענים אחורה', 'sit', 2.96, { tags: ['rest'], clip: 'sit-ground-idle', instead: 'floor', rest: 'floor', stays: true }),
  act('meditate', 'נרגעים בישיבה', 'sit', 1.42, { tags: ['rest'], clip: 'meditate', instead: 'floor', rest: 'floor', stays: true, mood: 'happy' }),
  act('sleep-side', 'ישנים על הצד', 'rest', 1.58, { tags: ['rest', 'all'], clip: 'sleeping', instead: 'sleep', rest: 'lie', stays: true, mood: 'sleep' }),
  act('jacks', 'קפיצות פיסוק', 'dance', 1.25, { tags: ['sport'], clip: 'jumping-jacks', instead: 'jump', steps: true, vary: 0 }),
  act('press', 'שכיבות סמיכה', 'dance', 1.54, { tags: ['sport'], clip: 'pushup', instead: 'jump', rest: 'lie', steps: true, vary: 0 }),
  act('harvest', 'אוספים מהאדמה', 'field', 2.29, { tags: ['garden'], clip: 'farm-harvest', instead: 'pick-low', loop: false }),
  act('seed', 'טומנים זרע', 'field', 2.75, { tags: ['garden'], clip: 'farm-plantseed', instead: 'plant', loop: false, steps: true }),
  act('fix', 'מתקנים בכריעה', 'craft', 6.46, { tags: ['fix'], clip: 'fixing-kneeling', instead: 'plant', loop: false, steps: true }),
  act('knock', 'דופקים בדלת', 'home', 2.88, { tags: ['friends'], clip: 'knock', instead: 'point', loop: false }),
  act('open', 'פותחים דלת', 'home', 4.54, { clip: 'open-door', instead: 'point', loop: false, steps: true }),
  act('pick-up', 'מרימים מהרצפה', 'carry', 2.33, { tags: ['work'], clip: 'pick-up', instead: 'pick-low', loop: false }),
  act('pick-table', 'לוקחים מהשולחן', 'home', 1, { tags: ['work'], clip: 'pickup-table', instead: 'present', loop: false }),
  act('chest', 'פותחים תיבה', 'home', 1.33, { clip: 'chest-open', instead: 'pull-weed', loop: false }),
  act('throw', 'זורקים כדור', 'dance', 1.83, { tags: ['sport', 'play'], clip: 'throw-ball', instead: 'five', loop: false, steps: true }),
  act('ladder', 'מטפסים בסולם', 'craft', 3.58, { tags: ['fix'], clip: 'climb-ladder', instead: 'hang', steps: true, vary: 0 }),
  act('hop', 'קופצים', 'dance', 1.67, { tags: ['play', 'sport'], clip: 'jump-2', instead: 'jump', loop: false, steps: true, mood: 'happy' }),
  act('rope', 'מושכים בחבל', 'field', 1.33, { tags: ['work', 'sport'], clip: 'rope-pull', instead: 'pull-weed', steps: true }),
  act('balance', 'הולכים על חבל', 'go', 2.29, { tags: ['play', 'sport'], clip: 'tightrope-walk', instead: 'silly', steps: true }),
]
