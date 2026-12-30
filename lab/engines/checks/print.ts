import { PARTS } from '../../people/engine/parts'
import type { Card } from '../../people/engine/rules'
import { clips } from '../motion/watch.check'
import { CHECKS, checkOf } from './index'
import { settled, times, whole, type Cards, type Check, type Report, type Values } from './shape'

// A check without a page: what run.mjs calls in Node, and what the tests hold the page's report to.

/** The parts as the page knows them (parts.json has no makers). */
export const cardsIn = (): Cards => new Map((JSON.parse(JSON.stringify(PARTS)) as Card[]).map((c) => [c.id, c]))

/** A report as text: the finds first, by weight. */
export function text(c: Check, v: Values, r: Report, tables = true): string {
  const said = c.settings.map((s) => `${s.label}: ${s.kind === 'choice' ? s.options.find(([id]) => id === v[s.id])?.[1] : v[s.id]}`).join(' · ')
  const finds = r.finds.map(
    (f) => `  [${'!'.repeat(c.kinds[f.kind].weight).padEnd(3)}] ${[`${c.kinds[f.kind].label}: ${f.what}`, times(c.kinds[f.kind], f.count), f.note, f.first, f.raw].filter(Boolean).join(' — ')}`,
  )
  const rows = r.tables.flatMap((t) => [
    '',
    `## ${t.title}${t.note ? ` — ${t.note}` : ''}`,
    `  ${t.head.join(' | ')}`,
    ...t.rows.map((q) => `  ${q.join(' | ')}`),
    ...(t.more ? [`  ${t.more.title}: ${t.more.items.join(', ')}`] : []),
  ])
  return [`# ${c.title}`, said, r.sum, finds.length ? `${finds.length} ממצאים:` : 'הכול תקין', ...finds, ...(tables ? rows : [])].join('\n')
}

/** `library`: the file of the recorded movements, which the page fetches for itself. */
export function main(args: readonly string[], library: string) {
  clips(library)
  const [id] = args
  const c = checkOf(id)
  if (!c)
    return console.log(
      [
        'node lab/engines/checks/run.mjs <check> [--deep] [--short] [--json] [--<setting> <value> …]',
        ...CHECKS.map((q) => `  ${q.id}: ${q.says}\n    ${q.settings.map((s) => `--${s.id} ${s.usual}`).join(' ')}`),
      ].join('\n'),
    )
  const has = (k: string) => args.includes(`--${k}`)
  const v = settled(c, Object.fromEntries(c.settings.flatMap((s) => (has(s.id) ? [[s.id, args[args.indexOf(`--${s.id}`) + 1]]] : []))), has('deep'))
  const r = whole(c, v, { cards: cardsIn() })
  console.log(has('json') ? JSON.stringify({ check: c.id, settings: v, ...r }) : text(c, v, r, !has('short')))
}
