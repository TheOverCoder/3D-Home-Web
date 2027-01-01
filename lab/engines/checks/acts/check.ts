import { dice } from '../../base/dice'
import type { Act } from '../../motion/act'
import { ACTS } from '../../motion/acts'
import { may } from '../../motion/needs'
import { BODIES, WHO, type Who } from '../../motion/watch.check'
import { looked, oversOf, type Over } from '../../packs/look.check'
import { Finds, type Check, type Kind } from '../shape'

// Each act played on bodies that are nothing alike, frame by frame, by the numbers a new act is held to (packs/look.check.ts).

export const KINDS = {
  broken: { label: 'התנועה נשברת', weight: 3, says: 'אי אפשר לעשות את התנועה הזאת עד הסוף', counts: 'nothing' },
  under: { label: 'רגל בתוך הרצפה', weight: 3, says: 'כף רגל יורדת מתחת לקרקע', counts: 'nothing' },
  slide: { label: 'רגל מחליקה', weight: 3, says: 'רגל שעומדת על הקרקע זזה', counts: 'nothing' },
  jump: { label: 'קפיצה בתנועה', weight: 3, says: 'חלק מהגוף עובר מקום בבת אחת', counts: 'nothing' },
  knee: { label: 'ברך הפוכה', weight: 3, says: 'ברך מתכופפת לכיוון שהיא לא יכולה', counts: 'nothing' },
  arm: { label: 'יד עוברת בגוף', weight: 3, says: 'זרוע נכנסת לגוף או לרגל', counts: 'nothing' },
  head: { label: 'משהו בתוך הראש', weight: 3, says: 'יד או חפץ נכנסים לראש', counts: 'nothing' },
  floats: { label: 'החפץ לא ביד', weight: 3, says: 'חפץ מרחף רחוק מכף היד', counts: 'nothing' },
  reach: { label: 'היד לא מגיעה', weight: 3, says: 'היד לא מגיעה למקום שהיא צריכה להיות בו', counts: 'nothing' },
  mouth: { label: 'לא מגיע לפה', weight: 3, says: 'מה שאוכלים או שותים לא מגיע לשפתיים, או נכנס עקום', counts: 'nothing' },
  eyes: { label: 'המבט במקום אחר', weight: 2, says: 'העיניים לא על מה שהן אמורות לעקוב אחריו', counts: 'nothing' },
  into: { label: 'חפץ נכנס לגוף', weight: 3, says: 'חפץ שנופל על אדם נכנס לתוך הגוף במקום להיעצר עליו', counts: 'nothing' },
  other: { label: 'משהו אחר', weight: 3, says: 'הבדיקה מצאה משהו שעוד אין לו כאן שם בעברית', counts: 'nothing' },
} as const satisfies Record<string, Kind>
/** Which of them a line of `looked` is. */
const SAYS: readonly [RegExp, keyof typeof KINDS][] = [
  [/under the ground/, 'under'],
  [/foot slid/, 'slide'],
  [/jumped/, 'jump'],
  [/into the body|went past/, 'into'],
  [/a knee at/, 'knee'],
  [/arm in/, 'arm'],
  [/inside the head/, 'head'],
  [/floats/, 'floats'],
  [/lips|into the mouth|at the mouth/, 'mouth'],
  [/from where it is sent|hand is .* at the|never comes/, 'reach'],
  [/eyes are/, 'eyes'],
]
/** A foot of a recorded movement that may slide more (centimetres): a press-up's, as it was recorded (ISSUES.md, and motion/engine.test.ts). */
export const SLIDES: Readonly<Record<string, number>> = { press: 3 }
export const BODY: Record<Who, string> = { child: 'ילד', slim: 'אדם רזה', strong: 'אדם שרירי', heavy: 'אדם כבד' }
export const OVER: Partial<Record<Over, string>> = { stand: 'בעמידה', chair: 'בישיבה', walk: 'בהליכה' }

type Look = (...a: Parameters<typeof looked>) => Pick<ReturnType<typeof looked>, 'faults'>
/** What a line of `looked` says, of which kind it is. */
export const saidIn = (f: string) => {
  const text = f.slice(f.indexOf(': ') + 2)
  return { text, kind: f.startsWith('broken: ') ? ('broken' as const) : (SAYS.find(([r]) => r.test(text))?.[1] ?? 'other') }
}
/** One act on one body, in each way it is done there. */
export function played(finds: Finds, worst: Map<string, number>, a: Act, who: Who, look: Look = looked) {
  for (const over of oversOf(a)) {
    let l: string[]
    try {
      l = look(a, who, over).faults
    } catch (x) {
      l = [`broken: ${x instanceof Error ? x.message : String(x)}`]
    }
    for (const f of l) {
      const { text, kind } = saidIn(f)
      const cm = Number(/([\d.]+) cm/.exec(text)?.[1] ?? 0)
      if (kind === 'slide' && cm <= (SLIDES[a.id] ?? 0)) continue
      const key = `${kind} ${a.id}`
      worst.set(key, Math.max(cm, worst.get(key) ?? 0))
      finds.add(
        kind,
        `${a.label} (${a.id})`,
        `${BODY[who]}${OVER[over] ? `, ${OVER[over]}` : ''}`,
        { tab: 'doing', act: a.id },
        1,
        worst.get(key) ? `עד ${worst.get(key)!.toFixed(1)} ס״מ` : undefined,
        f,
      )
    }
  }
}
/** So many acts in an order of the number's own: one more act in the table moves none of the others. */
export function drawn(count: number, seed: number, all: Iterable<Act> = ACTS.values()): Act[] {
  const d = dice(seed).of('acts')
  return [...all].map((a) => ({ a, k: d.of(a.id)() })).sort((p, q) => p.k - q.k).slice(0, count).map((q) => q.a) // prettier-ignore
}

const check: Check = {
  id: 'acts',
  title: 'תנועות על גופים שונים',
  says: 'עושים כל תנועה על ילד, על רזה, על שרירי ועל כבד, ובודקים שהידיים מגיעות, ששום דבר לא עובר בגוף ושהרגליים לא מחליקות.',
  kinds: KINDS,
  settings: [
    { id: 'acts', label: 'כמה תנועות', kind: 'number', min: 1, max: 1000, usual: 12, deep: 1000 },
    { id: 'seed', label: 'מספר ההגרלה: אילו תנועות', kind: 'number', min: 1, max: 9999, usual: 1 },
    { id: 'who', label: 'על מי', kind: 'choice', options: [['all', 'כולם'], ...WHO.map((w) => [w, BODY[w]] as const)], usual: 'all' },
  ],
  *run(v) {
    const finds = new Finds(KINDS)
    const worst = new Map<string, number>()
    const acts = drawn(Number(v.acts), Number(v.seed))
    const who = WHO.filter((w) => v.who === 'all' || v.who === w)
    let looks = 0
    for (const [k, a] of acts.entries())
      for (const [j, w] of who.entries()) {
        // (nobody does what they are too young for)
        if (may(a, BODIES[w].age)) {
          played(finds, worst, a, w)
          looks += oversOf(a).length
        }
        yield { done: (k + (j + 1) / who.length) / acts.length, says: a.label, finds: finds.list() }
      }
    const list = finds.list()
    const bad = new Set(list.map((f) => f.what))
    const rows = acts.map((a) => `${a.label} (${a.id})`).map((what) => [what, bad.has(what) ? 'יש ממצאים' : 'תקין']) // prettier-ignore
    return {
      sum: `${acts.length} תנועות מתוך ${ACTS.size}, ${looks} הדגמות`,
      tables: [{ title: 'התנועות שנבדקו', note: `${acts.length - bad.size} תקינות`, head: ['תנועה', 'מצב'], rows }],
      finds: list,
    }
  },
}
export default check
