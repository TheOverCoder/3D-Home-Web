import { dice } from '../base/dice'
import type { Engine } from '../base/engine'
import type { Row, Style, Values } from '../base/rows'
import { GROUPS } from './act'
import { ACTS } from './acts'
import { PLAIN, type Manner } from './gait'
import { Mover } from './mover'
import type { Rest } from './act'
import { FLOORS, HANDS, ownAct, RUNS, SITS, STANDS, temperIn, WALKS, WAY_KINDS, type Way, type Ways } from './ways'
import { goingOf, handOf } from './temper'
import { oldEnough } from '../../../src/life/tags'
import type { Temper } from '../../../src/life/temper'

// The engine of movement: how someone moves (their pace, weight, age, mood, arms) and what they do now. What it makes is
// a `Mover`: `step(person, seconds, dt)` poses anyone who has our skeleton, of any size and age.

export { Mover } from './mover'
export { ACTS } from './acts'
export { FACES, GROUPS } from './act'
export { inHand, onGround, sideOf } from './hands'
export { carryOf, workOf } from './uses'
export { pair, PAIRS, Together, type What } from './pair'
export type { Act, Hold, Rest } from './act'
export { loadClips, readClips } from './clips'
export { charactersAt, ownAct, readWays, WAY_KINDS, WAYS_OF, waysFor, type WayKind, type Ways } from './ways'

const range = (key: string, label: string, group: string, min: number, max: number, usual: number, more: Partial<Row> = {}): Row =>
  ({ kind: 'range', key, label, group, min, max, usual, as: '%', ...more }) as Row
const HOW = 'איך זזים'
const WALK = 'הליכה'
const HOLDS = 'סגנון אישי'
const NATURE = 'אופי'
const NOW = 'מה עושים'
const MOODS = [
  ['calm', 'רגוע'],
  ['happy', 'שמח'],
  ['sad', 'עצוב'],
  ['proud', 'גאה'],
  ['shy', 'ביישן'],
  ['tired', 'עייף'],
  ['sneaky', 'מתגנב'],
  ['silly', 'משתטה'],
  ['cross', 'כועס'],
] as [string, string][]
const ARMS = [
  ['free', 'חופשיות'],
  ['still', 'צמודות'],
  ['wide', 'רחבות'],
  ['march', 'צועדות'],
  ['dainty', 'עדינות'],
  ['bent', 'כפופות'],
  ['behind', 'מאחורי הגב'],
  ['hips', 'על המותניים'],
  ['pockets', 'כמו בכיסים'],
] as [string, string][]
const RESTS = [
  ['stand', 'עומדים'],
  ['chair', 'יושבים על כיסא'],
  ['floor', 'יושבים על הרצפה'],
  ['kneel', 'כורעים'],
  ['squat', 'בשפיפה'],
  ['lie', 'שוכבים'],
] as [string, string][]
const optionsOf = (l: Record<string, Way>) => Object.entries(l).map(([id, w]) => [id, w.he]) as [string, string][]
const ACT_OPTIONS = [['none', 'סתם כך'], ...[...ACTS.values()].map((a) => [a.id, `${GROUPS[a.group]}: ${a.label}`])] as [string, string][]
const isStill = (v: Values) => {
  const a = ACTS.get(v.act as string)
  return !!a && !a.upper
}
/** What is done only on one's feet: carried, pushed, led, watered; a stick may be leaned on from a chair too. */
const LIGHT = ['carry-cup', 'carry-flowers', 'carry-small', 'carry-plate', 'carry-balloon', 'carry-two', 'carry-tray', 'carry-umbrella', 'carry-light']
const ON_FEET = new Set(
  [...ACTS.values()]
    .filter((a) => (['carry', 'field', 'go'].includes(a.group) && a.id !== 'cane' && !LIGHT.includes(a.id)) || ['hold-child', 'hold-adult', 'swing-arms', 'pockets'].includes(a.id))
    .map((a) => a.id),
)
/** and what may be done lying down */
const LYING = new Set([
  'none',
  'clasp',
  'yawn',
  'sigh',
  'sky',
  'hug-self',
  'talk',
  'listen',
  'nod',
  'no',
  'think',
  'phone-call',
  'laugh',
  'cry',
  'wipe',
  'sad',
  'heart',
  'read',
  'read-letter',
  'phone',
])
export const ROWS: readonly Row[] = [
  { kind: 'choice', key: 'act', label: 'פעולה', group: NOW, options: ACT_OPTIONS, usual: 'none' },
  { kind: 'choice', key: 'rest', label: 'תנוחה', group: NOW, options: RESTS, usual: 'stand', when: (v) => !isStill(v) && !ON_FEET.has(v.act as string) },
  range('speed', 'מהירות', NOW, 0, 4, 1.25, { as: 'n', when: (v) => !isStill(v) && v.rest === 'stand' }),
  range('turn', 'פנייה', NOW, -1, 1, 0, { still: true, when: (v) => !isStill(v) && v.rest === 'stand' && (v.speed as number) > 0 }),
  { kind: 'toggle', key: 'left', label: 'ביד שמאל', group: NOW, usual: false, odds: 0.12 },
  { kind: 'choice', key: 'mood', label: 'מצב רוח', group: HOW, options: MOODS, usual: 'calm' },
  range('much', 'כמה רואים את זה', HOW, 0.2, 1, 0.7, { when: (v) => v.mood !== 'calm' }),
  range('energy', 'מרץ', HOW, 0, 1, 0.5),
  range('heavy', 'כבדות', HOW, 0, 1, 0.3),
  range('age', 'גיל התנועה', HOW, 5, 85, 32, { step: 1, as: 'n' }),
  range('big', 'תנועות גדולות', HOW, 0, 1, 0.5),
  range('restless', 'חוסר מנוחה', HOW, 0, 1, 0.4),
  { kind: 'choice', key: 'walk', label: 'סגנון הליכה', group: WALK, options: optionsOf(WALKS), usual: 'plain' },
  { kind: 'choice', key: 'run', label: 'סגנון ריצה', group: WALK, options: optionsOf(RUNS), usual: 'plain' },
  { kind: 'choice', key: 'stand', label: 'איך עומדים', group: HOLDS, options: optionsOf(STANDS), usual: 'plain' },
  { kind: 'choice', key: 'sit', label: 'איך יושבים', group: HOLDS, options: optionsOf(SITS), usual: 'plain' },
  { kind: 'choice', key: 'floor', label: 'איך יושבים על הרצפה', group: HOLDS, options: optionsOf(FLOORS), usual: 'plain' },
  { kind: 'choice', key: 'hand', label: 'איך עושים דברים', group: HOLDS, options: optionsOf(HANDS), usual: 'plain' },
  { kind: 'choice', key: 'arms', label: 'הידיים', group: WALK, options: ARMS, usual: 'free' },
  range('stride', 'אורך הצעד', WALK, 0.75, 1.25, 1),
  range('width', 'רוחב הצעד', WALK, 0.2, 2, 1),
  range('swagger', 'נענוע', WALK, 0, 1, 0.2),
  range('toes', 'כפות הרגליים החוצה', WALK, -0.2, 0.6, 0.12, { as: 'n' }),
  { kind: 'choice', key: 'limp', label: 'צליעה', group: WALK, options: [['no', 'אין'], ['left', 'ברגל שמאל'], ['right', 'ברגל ימין']], usual: 'no', still: true }, // prettier-ignore
  range('limpBy', 'כמה צולעים', WALK, 0.2, 1, 0.5, { still: true, when: (v) => v.limp !== 'no' }),
  // (who they are, over all of it: src/life/temper.ts)
  range('space', 'מפוזר או ממוקד', NATURE, -1, 1, 0, { still: true }),
  range('weight', 'קליל או חזק', NATURE, -1, 1, 0, { still: true }),
  range('time', 'נינוח או זריז', NATURE, -1, 1, 0, { still: true }),
  range('flow', 'חופשי או עצור', NATURE, -1, 1, 0, { still: true }),
]

/** What a mood adds to how someone moves, all the way on. */
const MOOD: Record<string, Partial<Manner>> = {
  calm: {},
  happy: { pace: 0.1, bounce: 0.9, swing: 0.35, lean: -0.05, bow: -0.06, lift: 0.4, restless: 0.2, size: 0.12, twist: 0.2 },
  sad: { pace: -0.2, bounce: -0.45, swing: -0.55, lean: 0.12, bow: 0.34, lift: -0.35, size: -0.25, twist: -0.4, shoulders: -0.5, heel: -0.3, restless: -0.3, stride: -0.1, breath: 0.4 },
  proud: { pace: -0.04, lean: -0.11, bow: -0.09, swing: 0.2, shoulders: 0.45, heel: 0.25, toes: 0.1, armOut: 0.05, bounce: 0.15, stride: 0.05, restless: -0.3 },
  shy: { size: -0.35, width: -0.45, toes: -0.2, swing: -0.6, lean: 0.07, bow: 0.22, tilt: 0.07, stride: -0.12, armOut: -0.03, sway: -0.2, bent: 0.12 },
  tired: { pace: -0.22, lean: 0.13, bow: 0.2, swing: -0.4, lift: -0.55, heel: -0.35, sway: 0.45, crouch: 0.025, bounce: -0.3, nod: 0.5, late: 0.6, breath: 0.8, restless: -0.2 },
  sneaky: { pace: -0.25, crouch: 0.14, lean: 0.3, bow: -0.16, lift: 1.7, swing: -0.45, bent: 1.25, heel: -0.9, stride: 0.08, bounce: -0.6, armOut: 0.1, restless: 0.5 },
  silly: { sway: 1.3, bounce: 0.9, swing: 0.8, tilt: 0.1, toes: 0.25, lift: 0.8, dip: 1, twist: 0.8, nod: 0.7, late: 0.8, armOut: 0.12, restless: 0.4, size: 0.25 },
  cross: { pace: 0.14, lean: 0.1, bow: 0.1, swing: 0.25, heel: 0.7, bent: 0.35, armOut: 0.06, bounce: -0.1, size: 0.12, late: -0.5, shoulders: 0.4 },
}
const ARM: Record<string, Partial<Manner>> = {
  free: {},
  still: { swing: -0.85, armOut: -0.03 },
  wide: { armOut: 0.24, swing: 0.1, bent: 0.15 },
  march: { swing: 0.95, bent: -0.12, late: -0.8 },
  dainty: { swing: -0.45, armOut: 0.12, bent: 0.45 },
  bent: { bent: 1.05, swing: 0.1 },
}
/** Arms that are a pose of their own, over any walk: the act that has it. */
const HELD: Record<string, string> = { behind: 'behind', hips: 'hips', pockets: 'pockets' }

const num = (v: Values, k: string) => v[k] as number
const FOUR = ['space', 'weight', 'time', 'flow'] as const
const temperBy = (v: Values) => FOUR.map((k) => (v[k] as number | undefined) ?? 0) as unknown as Temper
/** The values as a manner: what `Mover` is told of how someone moves. `runs`: how they do when they run. */
export function mannerOf(v: Values, runs = false): Manner {
  const [e, w, big, sw] = [num(v, 'energy'), num(v, 'heavy'), num(v, 'big'), num(v, 'swagger')]
  const age = num(v, 'age')
  const old = Math.max(0, (age - 52) / 33)
  const young = Math.max(0, (16 - age) / 11)
  const m: Manner = {
    ...PLAIN,
    pace: 0.72 + 0.56 * e - 0.12 * w - 0.2 * old + 0.12 * young,
    size: 0.72 + 0.56 * big - 0.15 * old + 0.1 * young,
    stride: num(v, 'stride') * (1 - 0.12 * old) * (0.94 + 0.12 * e),
    width: num(v, 'width') * (1 + 0.35 * w + 0.35 * old),
    toes: num(v, 'toes') + 0.08 * w + 0.05 * old,
    bounce: 0.55 + 0.9 * e - 0.2 * w - 0.3 * old + 0.5 * young,
    sway: 0.8 + 0.7 * w + 0.9 * sw + 0.25 * old,
    dip: 0.85 + 0.9 * sw,
    twist: 0.85 + 0.6 * sw - 0.35 * old,
    shoulders: 0.75 + 0.5 * e + 0.6 * sw - 0.35 * old,
    swing: 0.55 + 0.9 * e - 0.35 * old + 0.25 * sw + 0.2 * young,
    late: 0.8 + 0.5 * w + 0.5 * sw,
    armOut: 0.05 * w + 0.03 * sw,
    bent: 0.16 * old + 0.1 * young,
    lean: 0.13 * old - 0.02 * e,
    bow: 0.1 * old,
    tilt: 0,
    crouch: 0.028 * old,
    lift: 0.7 + 0.6 * e - 0.4 * old + 0.3 * young,
    heel: 0.8 + 0.4 * e + 0.4 * w - 0.5 * old,
    limp: v.limp === 'no' ? 0 : (v.limp === 'left' ? -1 : 1) * num(v, 'limpBy'),
    nod: 0.15 + 0.25 * sw + 0.2 * w,
    restless: 0.05 + 0.95 * num(v, 'restless') + 0.15 * young,
    breath: 0.8 + 0.5 * w + 0.3 * old,
  }
  const add = (o: Partial<Manner>, by: number) => {
    for (const k of Object.keys(o) as (keyof Manner)[]) m[k] += o[k]! * by
  }
  add(MOOD[v.mood as string] ?? {}, num(v, 'much'))
  add(ARM[v.arms as string] ?? {}, 1)
  add((runs ? RUNS : WALKS)[v[runs ? 'run' : 'walk'] as string]?.add ?? {}, 1)
  add(goingOf(temperBy(v)), 1)
  // (whatever was asked together, no one moves outside this)
  const keep = (k: keyof Manner, a: number, b: number) => (m[k] = Math.min(b, Math.max(a, m[k])))
  keep('pace', 0.45, 1.6)
  keep('size', 0.4, 1.6)
  keep('stride', 0.6, 1.35)
  keep('width', 0.1, 2.4)
  keep('toes', -0.25, 0.7)
  for (const k of ['bounce', 'sway', 'dip', 'twist', 'shoulders', 'lift'] as const) keep(k, 0.05, 2.6)
  keep('swing', 0, 2.2)
  keep('late', 0, 2.2)
  keep('armOut', -0.05, 0.35)
  keep('bent', runs ? -1 : -0.15, 1.4)
  keep('lean', -0.15, 0.4)
  keep('bow', -0.18, 0.5)
  keep('crouch', 0, 0.14)
  keep('heel', 0, 1.6)
  keep('restless', 0, 1.3)
  return m
}

/** Tells a mover how this one moves, whatever they do: their walk, their run, and their ways. */
export function tell(m: Mover, v: Values) {
  Object.assign(m.manner, mannerOf(v))
  m.running = Object.assign(m.running ?? {}, mannerOf(v, true))
  const ways: Ways = {}
  for (const k of WAY_KINDS) ways[k] = v[k] as string
  m.ways = ways
  Object.assign(m, handOf(HANDS[ways.hand ?? ''], temperBy(v)))
}
/** One's own ways as values of this engine (what they have no way for is the plain one). */
export const waysIn = (w: Ways = {}): Values => ({ ...Object.fromEntries(WAY_KINDS.map((k) => [k, w[k] ?? 'plain'])), ...Object.fromEntries(FOUR.map((k, n) => [k, temperIn(w)?.[n] ?? 0])) })
/** An act as this one does it (ways.ts, `ALSO`): one that may be done where they are, as the usual one may. */
export function actOf(id: string, w: Ways = {}, age = 30, rest: Rest = 'stand'): string {
  const own = ownAct(id, w.seed ?? 0, age, temperIn(w))
  const [a, b] = [ACTS.get(own), ACTS.get(id)]
  // (a way of it may be for the grown alone: a glass where others have a cup)
  return w.seed && a && b && oldEnough({ age }, a) && !!a.upper === !!b.upper && a.rest === b.rest && (rest === 'stand' || !ON_FEET.has(own)) && (rest !== 'lie' || LYING.has(own)) ? own : id
}
/** What someone of these values does with nothing in particular to do: arms with a pose of their own have an act. */
export const doingOf = (v: Values): string | null => (v.act !== 'none' ? (v.act as string) : (HELD[v.arms as string] ?? null))

const from = (a: number, b: number) => ({ from: a, to: b })
export const STYLES: readonly Style[] = [
  {
    id: 'easy',
    label: 'נינוח',
    set: {
      walk: { any: ['plain', 'stroll', 'loose', 'onearm', 'long'] },
      run: { any: ['plain', 'jog', 'low', 'light'] },
      mood: 'calm',
      energy: from(0.3, 0.5),
      heavy: from(0.2, 0.4),
      age: from(20, 50),
      swagger: from(0.1, 0.35),
      arms: 'free',
      speed: from(0.9, 1.25),
      restless: from(0.2, 0.4),
    },
  },
  {
    id: 'kid',
    label: 'ילד נמרץ',
    set: {
      walk: { any: ['plain', 'bounce', 'tiptoe', 'balance', 'march', 'pigeon', 'small'] },
      run: { any: ['plain', 'plane', 'gallop', 'flail', 'knees', 'bound', 'kick'] },
      mood: { any: ['happy', 'silly'] },
      much: from(0.5, 0.9),
      energy: from(0.85, 1),
      heavy: from(0, 0.1),
      age: from(5, 10),
      big: from(0.6, 1),
      restless: from(0.8, 1),
      arms: { any: ['free', 'wide', 'bent'] },
      speed: from(1.3, 2.8),
    },
  },
  {
    id: 'farmer',
    label: 'איכר ותיק',
    set: {
      walk: { any: ['plain', 'roll', 'duck', 'stomp', 'stroll'] },
      run: { any: ['heavy', 'shuffle', 'plain', 'jog'] },
      mood: 'calm',
      energy: from(0.25, 0.45),
      heavy: from(0.55, 0.8),
      age: from(62, 78),
      width: from(1.2, 1.7),
      swagger: from(0.25, 0.5),
      arms: { any: ['free', 'behind', 'wide'] },
      speed: from(0.7, 1.05),
      toes: from(0.2, 0.4),
    },
  },
  {
    id: 'lady',
    label: 'גברת גאה',
    set: {
      walk: { any: ['line', 'tall', 'small', 'plain', 'brisk'] },
      run: { any: ['light', 'jog', 'tight', 'plain'] },
      mood: 'proud',
      much: from(0.7, 1),
      energy: from(0.4, 0.6),
      heavy: from(0, 0.15),
      age: from(30, 60),
      width: from(0.2, 0.5),
      swagger: from(0.5, 0.8),
      arms: { any: ['dainty', 'free'] },
      speed: from(0.9, 1.25),
    },
  },
  {
    id: 'shy',
    label: 'ביישן',
    set: {
      walk: { any: ['small', 'pigeon', 'plain', 'across'] },
      run: { any: ['tight', 'shuffle', 'light'] },
      mood: 'shy',
      much: from(0.7, 1),
      energy: from(0.25, 0.45),
      big: from(0, 0.3),
      arms: { any: ['still', 'behind', 'free'] },
      speed: from(0.7, 1.05),
      swagger: 0,
      stride: from(0.8, 0.95),
    },
  },
  {
    id: 'clumsy',
    label: 'מגושם',
    set: {
      walk: { any: ['stomp', 'duck', 'roll', 'loose', 'onearm'] },
      run: { any: ['flail', 'heavy', 'low'] },
      mood: { any: ['silly', 'calm'] },
      much: from(0.4, 0.7),
      energy: from(0.5, 0.7),
      heavy: from(0.7, 1),
      big: from(0.7, 1),
      width: from(1.3, 1.9),
      swagger: from(0.6, 1),
      toes: from(0.3, 0.55),
      arms: 'wide',
      speed: from(1, 1.5),
    },
  },
  {
    id: 'dancer',
    label: 'רקדנית',
    set: {
      walk: { any: ['line', 'bounce', 'tall', 'duck'] },
      run: { any: ['light', 'bound', 'kick', 'plain'] },
      mood: { any: ['proud', 'happy'] },
      much: from(0.5, 0.8),
      energy: from(0.6, 0.8),
      heavy: 0,
      age: from(18, 32),
      big: from(0.6, 0.9),
      width: from(0.2, 0.5),
      toes: from(0.35, 0.55),
      arms: 'dainty',
      stride: from(1.05, 1.2),
      speed: from(1.1, 1.5),
    },
  },
  {
    id: 'soldier',
    label: 'חייל',
    set: {
      walk: { any: ['march', 'tall', 'brisk'] },
      run: { any: ['sprint', 'plain', 'knees', 'jog'] },
      mood: 'proud',
      much: from(0.4, 0.7),
      energy: from(0.75, 0.95),
      heavy: from(0.1, 0.3),
      age: from(20, 40),
      restless: 0,
      swagger: 0,
      arms: 'march',
      width: from(0.6, 0.9),
      toes: from(0.05, 0.15),
      speed: from(1.4, 1.7),
    },
  },
  {
    id: 'sleepy',
    label: 'מנומנם',
    set: {
      walk: { any: ['drag', 'slouch', 'plain'] },
      run: { any: ['shuffle', 'low', 'heavy'] },
      mood: 'tired',
      much: from(0.7, 1),
      energy: from(0, 0.2),
      heavy: from(0.4, 0.7),
      restless: from(0, 0.2),
      arms: 'free',
      speed: from(0.55, 0.85),
      stride: from(0.8, 0.95),
    },
  },
  {
    id: 'busy',
    label: 'ממהר',
    set: {
      walk: { any: ['brisk', 'long', 'small', 'plain'] },
      run: { any: ['late', 'sprint', 'plain', 'across'] },
      mood: { any: ['calm', 'cross'] },
      much: from(0.2, 0.5),
      energy: from(0.85, 1),
      heavy: from(0.1, 0.3),
      age: from(25, 50),
      restless: from(0.5, 0.8),
      arms: { any: ['bent', 'free'] },
      speed: from(1.6, 2.1),
      stride: from(0.95, 1.1),
    },
  },
  {
    id: 'sneak',
    label: 'מתגנב',
    set: {
      walk: { any: ['plain', 'small', 'slouch'] },
      run: { any: ['light', 'low', 'plain'] },
      mood: 'sneaky',
      much: from(0.7, 1),
      energy: from(0.3, 0.5),
      heavy: from(0, 0.2),
      age: from(12, 45),
      arms: 'free',
      speed: from(0.55, 0.9),
      swagger: 0,
    },
  },
  {
    id: 'sad',
    label: 'עצוב',
    set: {
      walk: { any: ['slouch', 'drag', 'plain'] },
      run: { any: ['shuffle', 'low'] },
      mood: 'sad',
      much: from(0.7, 1),
      energy: from(0.15, 0.35),
      restless: from(0, 0.2),
      arms: 'free',
      speed: from(0.6, 0.95),
      swagger: 0,
    },
  },
  {
    id: 'cross',
    label: 'רוגז',
    set: {
      walk: { any: ['stomp', 'brisk', 'march', 'shoulders'] },
      run: { any: ['heavy', 'sprint', 'tight', 'plain'] },
      mood: 'cross',
      much: from(0.7, 1),
      energy: from(0.7, 0.95),
      heavy: from(0.3, 0.6),
      arms: { any: ['bent', 'free', 'march'] },
      speed: from(1.4, 1.9),
    },
  },
  {
    id: 'cowboy',
    label: 'שוויצר',
    set: {
      walk: { any: ['shoulders', 'roll', 'long', 'stroll'] },
      run: { any: ['heavy', 'plain', 'low'] },
      mood: 'proud',
      much: from(0.3, 0.6),
      energy: from(0.4, 0.6),
      heavy: from(0.4, 0.6),
      age: from(25, 50),
      swagger: from(0.8, 1),
      width: from(1.4, 1.9),
      toes: from(0.3, 0.5),
      arms: 'wide',
      speed: from(0.9, 1.3),
    },
  },
  {
    id: 'granny',
    label: 'סבתא זריזה',
    set: {
      walk: { any: ['small', 'plain', 'brisk', 'duck'] },
      run: { any: ['shuffle', 'jog', 'plain'] },
      mood: 'happy',
      much: from(0.3, 0.6),
      energy: from(0.6, 0.8),
      heavy: from(0.2, 0.4),
      age: from(70, 82),
      arms: { any: ['bent', 'free'] },
      stride: from(0.78, 0.88),
      speed: from(0.8, 1.2),
    },
  },
  {
    id: 'jogger',
    label: 'רץ',
    weight: 0.6,
    set: {
      walk: { any: ['brisk', 'plain', 'long'] },
      run: { any: ['plain', 'jog', 'light', 'kick', 'across', 'tight', 'late', 'sprint'] },
      mood: 'calm',
      energy: from(0.65, 0.9),
      heavy: from(0, 0.25),
      age: from(18, 45),
      arms: 'free',
      speed: from(2.6, 3.8),
      act: 'none',
      rest: 'stand',
    },
  },
]
/** Styles are how someone moves; what they do now the dice choose apart, and half the time it is just a walk. */
const engine: Engine<Mover> = {
  id: 'motion',
  title: 'תנועה',
  v: 1,
  rows: ROWS,
  styles: STYLES,
  most: 0,
  settle(v) {
    const o = { ...v }
    const a = ACTS.get(o.act as string)
    // (what rests in its own way does so; whoever sits does not walk)
    if (a && !a.upper) o.rest = RESTS.some(([id]) => id === a.rest) ? a.rest : 'chair'
    if (ON_FEET.has(o.act as string)) o.rest = 'stand'
    if (a?.upper && o.rest === 'lie' && !LYING.has(o.act as string)) o.rest = 'floor'
    if (o.act === 'cane' && o.rest !== 'stand') o.rest = 'chair'
    if ((a && !a.upper) || o.rest !== 'stand') o.speed = 0
    if ((o.speed as number) < 0.25) o.speed = 0
    if (o.speed === 0) o.turn = 0
    return o
  },
  make(v, seed) {
    const m = new Mover({}, seed)
    tell(m, v)
    m.settled()
    const act = doingOf(v)
    m.rest(v.rest as Rest)
    if (act) m.do(act, { left: v.left as boolean, again: true })
    m.go(num(v, 'speed'), num(v, 'turn') * 0.9)
    return m
  },
}
export default engine
/** What someone of these values does when nothing is asked: small things, now and then, as their mood is (an act's id, or
 *  null: only standing). For who stands about: ask again when it ends. */
export function idles(v: Values, seed: number, k: number): string | null {
  const d = dice(seed).of('idle').of(k)
  if (d.yes(0.45)) return null
  const of: Record<string, string[]> = {
    calm: ['hips', 'hip', 'fold', 'behind', 'scratch', 'stretch', 'brow', 'shade', 'dust', 'heels', 'sleeve', 'sky', 'hair', 'neck', 'belly', 'shoe'],
    happy: ['snap', 'heels', 'hips', 'wave', 'stretch', 'clap', 'shade', 'swing-arms', 'sky', 'belly', 'hair', 'nod'],
    sad: ['sad', 'kick', 'wipe', 'fold', 'sigh', 'hug-self', 'neck', 'clasp'],
    proud: ['proud', 'hips', 'behind', 'fold', 'sleeve', 'belly', 'hair', 'shade'],
    shy: ['clasp', 'behind', 'kick', 'scratch', 'sleeve', 'hug-self', 'hair', 'swing-arms'],
    tired: ['yawn', 'stretch', 'brow', 'worn', 'hip', 'sigh', 'neck', 'fold'],
    sneaky: ['shade', 'think', 'listen', 'fold', 'heels', 'neck'],
    silly: ['silly', 'snap', 'jump', 'scratch', 'twist', 'swing-arms', 'heels', 'shoe'],
    cross: ['tap', 'fold', 'stomp', 'hips', 'angry', 'wag', 'neck', 'sigh'],
  }
  const who =
    num(v, 'age') < 12 ? ['jump', 'kick', 'silly', 'scratch', 'heels', 'shade', 'swing-arms', 'shoe', 'sky'] : num(v, 'age') > 66 ? ['behind', 'hip', 'brow', 'clasp', 'shade', 'neck', 'sigh'] : []
  const all = [...(of[v.mood as string] ?? of.calm), ...who]
  // (everyone has three small things they do more than the others)
  const mine = dice(seed).of('habit')
  return d.pick(d.yes(0.6) ? [0, 1, 2].map((n) => mine.of(n).pick(all)) : all)
}
