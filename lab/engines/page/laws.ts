import type { Law, State } from '../../physics/laws.mjs'
import { lawName } from './physics-tab'
import { sticker } from './sticker'
import { Tabs } from './tabs'
import { chip, el, keep, kept } from './ui'

// The heart of the engine, to be read: what is defined, what comes out of it, and (red) what it could give already and does
// not. Beside it, what is worth defining, the easiest first. The rows are lab/physics/laws.json; nothing is listed here.

type View = 'have' | 'easy' | 'harder'
const VIEWS: readonly [View, string, readonly State[]][] = [
  ['have', 'מה שקיים', ['works', 'byhand']],
  ['easy', 'קל להגדיר', ['easy']],
  ['harder', 'לוקח יותר זמן', ['harder']],
]
const SAYS: Record<View, string> = {
  have: 'מודדים כמה דברים, מחשבים, והתוצאה יוצאת לבד. באדום: מה שכבר מוגדר ומגיע לנו, ועוד לא קורה. לחיצה פותחת את ההסבר ואת ההוכחה בקוד.',
  easy: 'עוד לא קיים בקוד. לפי הסדר: הראשון הכי קל ונותן הכי הרבה.',
  harder: 'עוד לא קיים בקוד. שווה, אבל לוקח יותר, ובכל אחד כתוב למה.',
}
export const CODE = 'https://github.com/TheOverCoder/3D-Home-Web/blob/claude/tender-albattani-7rxfvz/'

let asked: Promise<Law[]> | null = null
export const rows = () =>
  (asked ??= fetch('laws.json')
    .then((r) => (r.ok ? (r.json() as Promise<Law[]>) : Promise.reject(new Error(`laws.json ${r.status}`))))
    .catch((x: unknown) => {
      asked = null
      throw x
    }))
let got: Law[] = []
let view: View = VIEWS.find(([v]) => v === kept('laws:view'))?.[0] ?? 'have'

const word = (t: string, className: string) => el('span', { className }, ...sticker(t), t)
/** what goes in + what goes in = what comes out */
const sum = (l: Law) =>
  el(
    'div',
    { className: 'sum' },
    ...l.needs.flatMap((n, k) => [...(k ? [el('b', { textContent: '+' })] : []), word(n, 'in')]),
    el('b', { textContent: '=' }),
    ...l.gives.map((g) => word(g, l.state === 'works' ? 'out' : l.state === 'free' ? 'out owed' : 'out not-yet')),
  )
export const say = (title: string, text?: string | null) => (text ? [el('p', {}, el('b', { textContent: `${title}: ` }), text)] : [])
export const link = (href: string, text: string) => el('a', { href, target: '_blank', rel: 'noopener', textContent: text, dir: 'ltr' })
const nameOf = (id: string) => got.find((l) => l.id === id)?.name ?? id
const time = (l: Law) => (l.minutes?.[1] ? `${l.minutes[0]} עד ${l.minutes[1]} דק׳` : '')

/** the lines of the code that it stands on, each a press away */
const proofs = (l: Law) =>
  l.proof.length
    ? [
        el('p', {}, el('b', { textContent: l.state === 'free' ? 'ההוכחה שזה כבר מוגדר:' : 'ההוכחה בקוד:' })),
        el(
          'ul',
          { className: 'proof' },
          ...l.proof.map((p) => el('li', {}, link(`${CODE}${p.file}#L${p.line}`, `${p.file.split('/').pop()}:${p.line}`), ` ${p.says}`, el('code', { textContent: p.text, dir: 'ltr' }))),
          ...(l.test ? [el('li', {}, link(CODE + l.test, l.test.split('/').pop()!), ' בדיקה שרצה על זה לפני כל עדכון')] : []),
        ),
      ]
    : []
const better = (l: Law) =>
  l.better
    ? [
        el(
          'div',
          { className: 'better' },
          el('p', {}, ...sticker('דרך קלה יותר'), el('b', { textContent: 'דרך קלה יותר להגדיר: ' }), l.better.how),
          ...say('למה שווה', l.better.why),
          ...say('מה נחסך', l.better.saves),
        ),
      ]
    : []
/** the laws of nature it is made of: each has its switch in the physics tab */
const made = (l: Law) => {
  if (l.made)
    return [el('p', {}, el('b', { textContent: 'עשוי מהחוקים: ' }), ...l.made.flatMap((id) => [el('a', { href: `#physics/${id}`, textContent: lawName(id) }), ' ']), 'לחיצה מראה אותו עם מתג.')]
  return l.state === 'works' ? [el('p', { textContent: 'עובד במשחק, ועוד אין לו מתג.' })] : []
}
const more = (l: Law) => [
  ...made(l),
  ...say('החישוב', l.formula),
  el('p', { textContent: l.why }),
  ...say('מה צריך להגדיר', l.define),
  ...say('כמה זמן', l.minutes?.[1] ? [time(l), l.basis].filter(Boolean).join('. ') : ''),
  ...say('יחד עם אחרים', l.with?.map(nameOf).join(' · ')),
  ...better(l),
  ...proofs(l),
  ...say('כמה זה בטוח', l.sure),
  ...(l.sources?.length ? [el('p', { className: 'from' }, el('b', { textContent: 'מקורות: ' }), ...l.sources.flatMap((s) => [link(s, new URL(s).hostname.replace(/^www\./, '')), ' ']))] : []),
]
function card(l: Law, n: number | null): HTMLElement {
  const owed = got.filter((q) => q.of === l.id)
  const tags = [l.state === 'byhand' ? 'נכתב ביד' : '', l.where === 'game' ? 'במשחק' : l.where === 'lab' ? 'במעבדה' : '', l.state === 'works' || l.state === 'byhand' ? '' : time(l)].filter(Boolean)
  const d = el('details', { className: `law ${l.state}`, id: `law-${l.id}` })
  // (what is inside is made when it is first opened)
  d.ontoggle = () => d.open && d.children.length === 1 && d.append(...more(l), ...owed.map((q) => card(q, null)))
  d.append(
    el(
      'summary',
      {},
      el('span', { className: 'name' }, el('b', { textContent: n === null ? l.name : `${n}. ${l.name}` }), ...tags.map((t) => el('small', { textContent: t }))),
      sum(l),
      ...(owed.length ? [el('div', { className: 'sum' }, el('b', { textContent: 'עוד יכול לתת:' }), ...owed.map((q) => word(q.name, 'out owed')))] : []),
    ),
  )
  return d
}

const of = (v: View) => got.filter((l) => VIEWS.find(([id]) => id === v)![2].includes(l.state))
const views = new Tabs('sub', 'אילו חוקים')
function draw(box: HTMLElement) {
  const free = got.filter((l) => l.state === 'free')
  const loose = free.filter((l) => !l.of)
  const pick = (v: View) => {
    keep('laws:view', (view = v))
    draw(box)
  }
  views.put(VIEWS.map(([v, name]) => [v, name] as const), view, (v) => pick(v as View)) // prettier-ignore
  box.replaceChildren(
    views.root,
    el('p', { className: 'note', textContent: SAYS[view] }),
    ...(view === 'have' && free.length
      ? [
          el(
            'p',
            { className: 'counts' },
            el('span', { className: 'out', textContent: `${of('have').filter((l) => l.state === 'works').length} עובדים` }),
            el('span', { className: 'out owed', textContent: `${free.length} מגיעים לנו` }),
          ),
        ]
      : []),
    ...of(view).flatMap((l, k, all) => [...(l.group && l.group !== all[k - 1]?.group ? [el('h2', { textContent: l.group })] : []), card(l, view === 'have' ? null : k + 1)]),
    ...(view === 'have' && loose.length ? [el('h2', { textContent: 'מגיע לנו גם' }), ...loose.map((l) => card(l, null))] : []),
  )
}
export function openLaws(box: HTMLElement) {
  if (got.length) return draw(box)
  rows().then(
    (l) => ((got = l), draw(box)),
    () =>
      box.replaceChildren(
        el('p', { className: 'note', textContent: 'חוקי הפיזיקה לא נטענו.' }),
        chip('לנסות שוב', false, () => openLaws(box)),
      ),
  )
}
/** what the "i" tells here */
export const lawsNow = () => [
  {
    title: `חוקי הפיזיקה (${got.length})`,
    body: Object.fromEntries(got.map((l) => [l.name, { file: 'lab/physics/laws.json', state: l.state, needs: l.needs, gives: l.gives, proof: l.proof.map((p) => `${p.file}:${p.line}`) }])),
  },
]
