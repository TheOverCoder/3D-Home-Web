import { HOW } from '../../people/creator/stage'
import { shapeOf, type Wish } from '../../people/engine/people'
import { TAGS, type Tag } from '../../../src/life/tags'
import { fitAll, type Values } from '../base/rows'
import { BODY, KINDS, OVER, saidIn, SLIDES } from '../checks/acts/check'
import type { Cards } from '../checks/shape'
import { sheetIn, someone } from '../life/who'
import { dice } from '../base/dice'
import type { Act } from '../motion/act'
import { ANY, anyOf, boxOf, FALLS, heldOf, heldFor, thingName } from '../motion/any'
import { mannequin } from '../motion/figure'
import { asks, kilosOf, liftSecs, strongIn } from '../motion/load'
import motion, { ACTS, waysIn } from '../motion/engine'
import { actKey, FAMILIES, may, mayTake, memberOf, needsOf } from '../motion/needs'
import { BODIES, UNDER, WHO } from '../motion/watch.check'
import { LIMIT, looked, oversOf, type Over, type With } from '../packs/look.check'
import { FALLS_FOR, measured } from './falls'
import type { Recipe } from '../base/engine'

// The simulator's first half, without its page: which acts, on whom and in which ways (a setup), and what the judge of the
// acts (../packs/look.check.ts, the one the tests and the check use) says of each, with its numbers and the moment of each.

export const PEOPLE = [['bodies', 'ארבעה גופים שונים'], ['random', 'אנשים אקראיים'], ['me', 'הדמות שלי']] as const // prettier-ignore
export type Setup = {
  /** ids, in the order they are done */ acts: readonly string[]
  who: (typeof PEOPLE)[number][0]
  /** how many random people, and from which number */ people: number
  from: number
  /** also sitting and also walking, where the act may be */ chair: boolean
  walk: boolean
  /** each is watched, or only the results */ watch: boolean
  /** with things: everyone another one; or only how a body moves */ things: boolean
  /** which things, this time */ luck: number
}
export const MOST = { acts: 12, people: 8 }
export const USUAL: Setup = { acts: [], who: 'bodies', people: 4, from: 1, chair: false, walk: false, watch: true, things: true, luck: 1 }
const whole = (v: unknown, lo: number, hi: number, usual: number) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, Math.round(Number(v)))) : usual)
/** A setup out of whatever was kept or pasted: only what there is, each in its bounds. */
export function setupOf(q: Partial<Record<keyof Setup, unknown>> | null | undefined): Setup {
  const o = q && typeof q === 'object' ? q : {}
  return {
    acts: [...new Set((Array.isArray(o.acts) ? o.acts : []).filter((id): id is string => ACTS.has(id as string)))].slice(0, MOST.acts),
    who: PEOPLE.find(([id]) => id === o.who)?.[0] ?? USUAL.who,
    people: whole(o.people, 1, MOST.people, USUAL.people),
    from: whole(o.from, 1, 9_999_999, USUAL.from),
    chair: !!o.chair,
    walk: !!o.walk,
    watch: o.watch === undefined ? USUAL.watch : !!o.watch,
    things: o.things === undefined ? USUAL.things : !!o.things,
    luck: whole(o.luck, 1, 9_999_999, USUAL.luck),
  }
}

// ── who ──
export type Sim = { id: string; name: string; w: Wish; seed: number }
const numberOf = (w: Wish) => w.who?.seed ?? w.moves?.seed ?? 1
const yearsOf = (w: Wish) => `${sheetIn(w).body.she ? 'בת' : 'בן'} ${Math.round(w.figure.age)}`
export function peopleIn(s: Setup, cards: Cards, me: () => Wish): Sim[] {
  if (s.who === 'me') return [{ id: 'me', name: yearsOf(me()), w: me(), seed: numberOf(me()) }]
  if (s.who === 'random')
    return Array.from({ length: s.people }, (_, k) => {
      const w = someone(cards, s.from + k)
      return { id: `p${s.from + k}`, name: `${yearsOf(w)} · ${s.from + k}`, w, seed: s.from + k }
    })
  return WHO.map((id, k) => {
    // (the very bodies of the check and the tests, dressed)
    const { age, height, weight, muscle } = BODIES[id]
    const w = someone(cards, s.from + k, { body: { age, height, weight, muscle } })
    return { id, name: BODY[id], w: { ...w, figure: BODIES[id], moves: undefined }, seed: 2 }
  })
}
/** How they do it, as the stage is told (../../people/creator/stage.ts): exactly so it is judged and exactly so it is seen. */
export const howFor = (w: Wish, a: Act | null, over: Over): Values =>
  fitAll(motion.rows, {
    ...HOW,
    age: Math.max(5, Math.min(85, w.figure.age)),
    ...waysIn(w.moves),
    act: a?.id ?? 'none',
    rest: over === 'walk' ? 'stand' : over,
    speed: over === 'walk' ? 1.1 : 0,
  })

// ── with what ──
/** What somebody does it with: `does`, the act itself, or what comes of it with this thing (a pull at what is light for them
 *  lifts it, a lift of what is too heavy stays a pull); `falls`: nothing to hold, so it comes down on them. */
export type Given = { does: Act; says: string; give: With; falls?: Recipe }
/** of their own weight, the most that comes down on them: under more than that they would fall, and nobody falls yet */
const HALF = 0.5
/** and so wide, two arms go round it (of their own height) */
const WIDE = 0.5
/** Of a thing so high, somebody bent over it has the face before its top (of their own height): those are not for lifting. */
const FACE = [0.57, 1.15] as const
const LIFTS = ['lift', 'heave']
const kg = (r: Recipe, tall: number) => heldFor(r, tall).kg
const named = (r: Recipe, n: number) => `${thingName(r)}, ${n < 1 ? Math.round(n * 1000) + ' גרם' : Math.round(n) + ' ק״ג'}`
/** Any thing that fits what they do: another one for each of them, the same one each time it is asked. */
export function givenFor(act: Act, who: Pick<Sim, 'id' | 'w' | 'seed'>, over: Over, s: Pick<Setup, 'things' | 'luck'>): Given {
  if (!s.things) return { does: act, says: '', give: { bare: true } }
  const d = dice(s.luck).of(`${who.id} ${act.id}`)
  const { figure } = who.w
  const tall = shapeOf(figure).tall
  const strong = strongIn(figure)
  const seed = () => 1 + Math.floor(d.in(0, 998))
  if (act.group === 'carry' && act.holds?.[0]?.hand === 'both' && act.holds[0].what !== 'barrow') {
    const all = ANY.map((k) => anyOf(k, seed())).filter((r) => {
      const held = heldOf(r)
      const high = boxOf(held).half[1] * 2
      return held.both! < WIDE * figure.height && (high < FACE[0] * figure.height || high > FACE[1] * figure.height)
    })
    const light = (r: Recipe) => asks(kg(r, tall) / strong) <= 1
    // (who walks with it has lifted it)
    const may = LIFTS.includes(act.id) ? all : all.filter(light)
    if (may.length) {
      const own = d.pick(may)
      const share = kg(own, tall) / strong
      const does = LIFTS.includes(act.id) ? ACTS.get(light(own) ? 'lift' : 'heave')! : act
      const says = `${named(own, kg(own, tall))}${does === act ? '' : does.id === 'lift' ? ' · מצליחים' : ' · כבד מדי'}`
      return { does, says, give: { own, heft: share, ...(does.id === 'lift' && { long: Math.max(does.long, liftSecs(share)) }) } }
    }
  }
  const needs = needsOf(act).filter((n) => n.at !== 'behind' && FAMILIES[n.fam].kinds.length)
  if (needs.length) {
    const refs = Object.fromEntries(
      needs.map((n) => {
        const l = FAMILIES[n.fam].kinds.map((k) => memberOf(n.fam, k, seed())).filter((r) => mayTake(r, figure.age))
        return [actKey(act, n), l.length ? d.pick(l) : memberOf(n.fam, n.what ?? FAMILIES[n.fam].kinds[0])]
      }),
    )
    return { does: act, says: [...new Set(Object.values(refs).map(thingName))].join(', '), give: { refs } }
  }
  if (act.rest !== 'stand' || over !== 'stand') return { does: act, says: '', give: {} }
  const kilos = kilosOf(figure)
  const falls = d.pick(FALLS.map((k) => anyOf(k, seed())).filter((r) => heldOf(r).kg <= HALF * kilos))
  return { does: act, says: `נופל מלמעלה: ${named(falls, heldOf(falls).kg)}`, give: {}, falls }
}

// ── what is to be done ──
export type Task = { act: Act; who: Sim; over: Over; with: Given; /** they may not, or it is behind a shut door: it is said and not done */ not?: string }
export const nameOf = (t: Pick<Task, 'act' | 'over'>) => `${t.act.label}${t.over !== t.act.rest && OVER[t.over] ? `, ${OVER[t.over]}` : ''}`
export const waysOf = (a: Act, s: Pick<Setup, 'chair' | 'walk'>): Over[] => oversOf(a).filter((o) => o === a.rest || (o === 'chair' && s.chair) || (o === 'walk' && s.walk))
/** One person after another, each doing all of it: nobody is dressed twice. */
export const tasksOf = (s: Setup, people: readonly Sim[]): Task[] =>
  people.flatMap((who) =>
    s.acts.flatMap((id) => {
      const act = ACTS.get(id)!
      return waysOf(act, s).map((over): Task => ({ act, who, over, with: givenFor(act, who, over, s), ...(!may(act, who.w.figure.age) && { not: 'צעיר מדי לפעולה הזאת' }) }))
    }),
  )

// ── what is measured ──
export type Measure = {
  id: string
  label: string
  /** a kind of trouble (../checks/acts/check.ts) */ kind: keyof typeof KINDS
  v: number
  limit: number
  unit: 'ס״מ' | '°'
  ok: boolean
  /** when it was at its worst (seconds from the beginning) */ t: number
  /** where on the body, for a mark over the picture */ bones: readonly string[]
}
export type Judged = { ok: boolean; measures: Measure[]; /** what is wrong, in words, with the engine's own beside it */ wrong: { kind: keyof typeof KINDS; raw: string }[] }
/** how deep what falls goes in where a body is soft (metres) */
const INTO = 0.055
const FEET = ['ankleL', 'ankleR']
/** Each number of `looked`: its name, the kind of trouble it is, how much of it there may be. */
const NAMES: Readonly<Record<string, readonly [label: string, kind: keyof typeof KINDS, limit: number, unit?: '°']>> = {
  slide: ['רגל שזזה על הרצפה', 'slide', LIMIT.slide],
  under: ['רגל מתחת לרצפה', 'under', UNDER],
  jump: ['הקפיצה הכי גדולה בין שתי תמונות', 'jump', LIMIT.jump, '°'],
  bend: ['ברך הפוכה', 'knee', 0, '°'],
  arm: ['זרוע בתוך הגוף', 'arm', LIMIT.arm],
  hand: ['היד רחוקה מהמקום שלה', 'reach', LIMIT.hand],
  gap: ['החפץ רחוק מכף היד', 'floats', LIMIT.gap],
  ground: ['הידיים רחוקות ממה שמרימים', 'floats', LIMIT.ground],
  falls: ['החפץ שנפל נכנס לגוף', 'into', INTO],
  mouth: ['רחוק מהשפתיים', 'mouth', LIMIT.mouth],
  into: ['נכנס עקום לפה', 'mouth', LIMIT.into, '°'],
  head: ['משהו בתוך הראש', 'head', LIMIT.head],
  gaze: ['המבט רחוק ממה שמסתכלים עליו', 'eyes', LIMIT.gaze, '°'],
}
const MEETS: Readonly<Record<string, string>> = { mouth: 'הפה', ear: 'האוזן', neck: 'הצוואר', thing: 'החפץ השני', piece: 'הרהיט' }
const bonesOf = (id: string, more = ''): string[] => {
  const side = /^([LR]) /.exec(more)?.[1] ?? /^the ([LR]) hand/.exec(more)?.[1]
  if (id === 'slide' || id === 'under' || id === 'bend') return id === 'bend' ? ['kneeL', 'kneeR'] : FEET
  if (id === 'jump') return more ? [more] : []
  if (id === 'arm') return [`elbow${side ?? 'R'}`]
  if (id === 'falls') return ['armL']
  if (['mouth', 'into', 'head', 'gaze'].includes(id)) return ['head']
  return side ? [`fingers${side}`] : ['fingersL', 'fingersR']
}
type Look = (...a: Parameters<typeof looked>) => ReturnType<typeof looked>
/** One act on one person in one way, from its beginning to its end and over its seam, measured. */
export function judge(t: Task, look: Look = looked): Judged {
  const { who, over } = t
  const { does: act, give, falls } = t.with
  let l: ReturnType<typeof looked>
  try {
    l = look(act, { name: who.id, shape: shapeOf(who.w.figure), mover: () => motion.make(howFor(who.w, null, over), who.seed) }, over, give)
  } catch (x) {
    return { ok: false, measures: [], wrong: [{ kind: 'broken', raw: x instanceof Error ? x.message : String(x) }] }
  }
  if (falls) {
    const mover = motion.make(howFor(who.w, null, over), who.seed)
    const body = mannequin(shapeOf(who.w.figure), 0.12, {})
    mover.meet(body)
    mover.do(act.id, { left: false, at: 0 })
    const m = measured(body, mover, kilosOf(who.w.figure), falls)
    l.worst.falls = m.deep
    l.when.falls = { t: m.at }
    if (!m.met || m.deep > INTO) l.faults.push(`${act.id}, ${who.id}: what falls ${m.met ? `goes ${(m.deep * 100).toFixed(1)} cm into the body` : 'went past them'}`)
  }
  const measures = Object.entries(l.worst).map(([id, v]): Measure => {
    const [to, u] = id.split(' ')
    const row = u === undefined ? NAMES[id] : undefined
    const meets = `היד ליד ${MEETS[to] ?? to}, ${Math.round(Number(u) * 100)}% מהדרך`
    const [label, kind, most, unit] = row ?? [u === undefined ? id : meets, 'reach' as const, to === 'mouth' && act.holds?.length ? Math.max(LIMIT.mouth, LIMIT.near) : LIMIT.near]
    const limit = id === 'slide' ? Math.max(act.clip ? 0.015 : most, (SLIDES[act.id] ?? 0) / 100) : most
    const by = unit ? 180 / Math.PI : 100
    const when: { t: number; more?: string } | undefined = l.when[id]
    // (a moment that never came is as far as can be)
    const far = Number.isFinite(v) ? v : 1
    return { id, label, kind, v: Math.round(far * by * 10) / 10, limit: Math.round(limit * by * 10) / 10, unit: unit ?? 'ס״מ', ok: far <= limit, t: when?.t ?? 0, bones: bonesOf(id, when?.more) }
  })
  const wrong = l.faults
    .map((f) => ({ ...saidIn(f), raw: f }))
    .filter((f) => !(f.kind === 'slide' && Number(/([\d.]+) cm/.exec(f.text)?.[1] ?? 0) <= (SLIDES[act.id] ?? 0)))
    .map(({ kind, raw }) => ({ kind, raw }))
  // (the judge has the last word: a number is marked only where it said so)
  const bad = new Set(wrong.map((f) => f.kind))
  for (const m of measures) if (!m.ok && !bad.has(m.kind)) m.ok = true
  return { ok: !wrong.length, measures: measures.sort((a, b) => Number(a.ok) - Number(b.ok) || b.v / (b.limit || 0.1) - a.v / (a.limit || 0.1)), wrong }
}
/** So long one show of it is (seconds): its whole round, and a little of the next where it goes round. */
export const longOf = ({ with: { does, give, falls } }: Pick<Task, 'with'>) => Math.max(falls ? FALLS_FOR : 0, Math.min(8, Math.max(1.2, (give.long ?? does.long) * 1.1)))

// ── choosing ──
const plain = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
/** What is called so, or is of a tag called so: words of its name in any order, the ones that begin with them first. */
export function found(text: string, tag?: string): { tags: Tag[]; acts: Act[] } {
  const words = plain(text).split(' ').filter(Boolean)
  const fits = (name: string) => words.every((w) => name.includes(w))
  const first = (name: string) => (words.length && name.startsWith(words[0]) ? 0 : 1)
  const tags = tag ? [] : (TAGS as readonly Tag[]).filter((t) => fits(plain(`${t.label} ${t.id}`)))
  const acts = [...ACTS.values()]
    .filter((a) => (!tag || a.tags?.includes(tag as never)) && fits(plain(`${a.label} ${a.id}`)))
    .sort((a, b) => first(plain(a.label)) - first(plain(b.label)) || (a.label < b.label ? -1 : 1))
  return { tags, acts }
}

// ── in words ──
export type Row = { task: Task; judged?: Judged }
export function textOf(s: Setup, rows: readonly Row[], build = ''): string {
  const did = rows.filter((r) => r.judged)
  const bad = did.filter((r) => !r.judged!.ok)
  return [
    `סימולציה של פעולות: ${did.length} הדגמות, ${bad.length} עם בעיה${build ? ` · ${build}` : ''}`,
    ...bad.map(
      ({ task, judged }) =>
        `✗ ${nameOf(task)} (${task.act.id}) · ${task.who.name}${task.with.says ? ` · ${task.with.says}` : ''}\n${judged!.wrong.map((f) => `   ${KINDS[f.kind].label}: ${f.raw}`).join('\n')}`,
    ),
    ...did.filter((r) => r.judged!.ok).map(({ task }) => `✓ ${nameOf(task)} (${task.act.id}) · ${task.who.name}${task.with.says ? ` · ${task.with.says}` : ''}`),
    ...rows.filter((r) => r.task.not).map(({ task }) => `– ${nameOf(task)} · ${task.who.name}: ${task.not}`),
    `כדי להריץ שוב: ${JSON.stringify(s)}`,
  ].join('\n')
}
