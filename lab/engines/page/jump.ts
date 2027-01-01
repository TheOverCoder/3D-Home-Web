import type { Board } from './board'
import { asChoice, isField, isReset, matching, named, type Field } from './field'
import { listOf, openSheet } from './sheet'
import { sticker } from './sticker'
import { $, el } from './ui'

// The one way to anywhere: a press on the name of where you are opens all the tabs, and a word finds a tab, a control or an
// option of one, wherever it is. What there is to find is read out of the boards themselves, so nothing is listed here.

export type Goal = { id: string; title: string; group: string; board?: () => Board | null }
type Hit = { id: string; label: string; group: string; goal: Goal; part: string; field: string; also: { id: string; label: string }[] }

const optionsOf = (f: Field) => (f.kind === 'many' ? f.options : f.kind === 'choice' ? (asChoice(f)?.options ?? []) : [])
/** Every control there is, with where it stands. */
export function index(goals: readonly Goal[]): Hit[] {
  return goals.flatMap((goal) => {
    try {
      const source = goal.board?.()?.source
      if (!source) return []
      return (source.parts?.() ?? [['', ''] as const]).flatMap(([part, name]) =>
        named(source.items(part)).flatMap(({ id, item, under }) => {
          if (!isField(item) || isReset(item) || !item.label) return []
          const group = [goal.title, name, under].filter(Boolean).join(' · ')
          return [{ id: `${goal.id}|${part}|${id}`, label: item.label, group, goal, part, field: id, also: optionsOf(item).map(({ id, label }) => ({ id, label })) }]
        }),
      )
    } catch (x) {
      // (a tab that cannot say yet what it has is still found by its name)
      console.warn('not looked through', goal.id, x)
      return []
    }
  })
}
/** The controls a word finds: by their own names first, then by an option of theirs, which is then said. */
export function find(hits: readonly Hit[], word: string) {
  const own = matching(hits, word)
  const by = hits.flatMap((h) => {
    if (own.includes(h)) return []
    const l = matching(h.also, word)
    return l.length ? [{ h, says: l.slice(0, 3).map((o) => o.label).join(', ') }] : [] // prettier-ignore
  })
  return [...own.map((h) => ({ h, says: '' })), ...by]
}

/** `now`: where you are. */
export function openJump(goals: readonly Goal[], now: string, go: (id: string) => void) {
  let hits: Hit[] | null = null
  const to = (id: string, then?: () => void) => {
    shut()
    go(id)
    then?.()
  }
  let shut = () => {}
  const root = openSheet('^jump', 'לאן', (close) => {
    shut = close
    const list = listOf({
      options: goals.map((g) => ({ id: g.id, label: g.title, group: g.group })),
      on: (id) => id === now,
      pick: to,
      hint: 'חיפוש כפתור, אפשרות או לשונית',
      more: (word) => {
        const l = find((hits ??= index(goals)), word).slice(0, 40)
        if (!l.length) return null
        return el(
          'div',
          { className: 'hits' },
          ...l.map(({ h, says }) =>
            el(
              'button',
              { type: 'button', onclick: () => to(h.goal.id, () => h.goal.board!()!.goto(h.part, h.field)) },
              el('b', { textContent: h.label }),
              el('small', { textContent: says ? `${h.group} · ${says}` : h.group }),
            ),
          ),
        )
      },
    })
    return list.nodes
  })
  if (root) root.classList.add('jump')
}

/** The page's head: where you are, and the last places you were at, a press away. */
let were: string[] = []
export function drawHead(goals: readonly Goal[], now: string, go: (id: string) => void) {
  const title = (id: string) => goals.find((g) => g.id === id)?.title ?? id
  const where = $('where')
  where.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7"/></svg>'
  where.prepend(...sticker(title(now)), title(now))
  where.onclick = () => openJump(goals, now, go)
  were = [now, ...were.filter((w) => w !== now)].slice(0, 5)
  $('recent').replaceChildren(...were.slice(1).map((id) => el('button', { type: 'button', textContent: title(id), onclick: () => go(id) })))
}
