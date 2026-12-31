import { act, isField, isReset, type Item } from './field'
import { openSheet } from './sheet'
import { $, chip, el } from './ui'

// The one way back to how things usually are: one sign in the page's head, always at the same place, which asks first and always
// in the same words. A tab says what it has to make usual again by a press that `resets` (field.ts); the board gives those of
// what is seen now. Whoever asks for one control alone (its own list) has the same sign and the same question.

/** `what`: its Hebrew name, as it stands in the question. */
export type Reset = { what: string; go: () => void; off?: boolean }
/** A press that makes a part of a tab as usual: not drawn among its controls, but given to the head. `off`: it is so already. */
export const resets = (what: string, go: () => void, off = false) => act(what, go, { id: `^reset ${what}`, off, resets: true })

/**
 * What there is to make usual among these controls: what the tab said, else every number of them that knows where it usually
 * stands (`usual`), so a new control is in it by itself. `what`: how it is called where the tab said nothing.
 */
export function resetIn(items: readonly Item[], what = ''): Reset | null {
  const said = items.filter(isReset)
  if (said.length) return { what: [...new Set(said.map((q) => q.label))].join(', '), off: said.every((q) => q.off), go: () => said.forEach((q) => q.off || q.go()) }
  const l = items.filter(isField).flatMap((f) => {
    if (f.kind === 'range' && f.usual !== undefined) return [{ is: Math.abs(f.value - f.usual) < 1e-6, go: (live: boolean) => f.set(f.usual!, live) }]
    if (f.kind === 'colour' && f.usual !== undefined) return [{ is: f.value?.toLowerCase() === f.usual.toLowerCase(), go: (live: boolean) => f.set(f.usual!, live) }]
    return []
  })
  if (!l.length) return null
  // (all but the last as if a finger still moved: one step to undo)
  const other = l.filter((q) => !q.is)
  return { what, off: !other.length, go: () => other.forEach((q, k) => q.go(k < other.length - 1)) }
}

export const SIGN = '<svg viewBox="0 0 24 24"><path d="M5.2 9.2A7.4 7.4 0 1 1 4.6 13M4.8 4.6v4.9h4.9"/></svg>'
export function ask({ what, go }: Reset, whole = true) {
  openSheet('^reset', whole ? 'לאפס את ההגדרות של הדף הזה?' : 'לאפס את ההגדרה הזאת?', (shut) => [
    el('p', { className: 'note', textContent: what }),
    el(
      'div',
      { className: 'sure' },
      Object.assign(
        chip('לאפס', false, () => (shut(), go())),
        { className: 'hot' },
      ),
      chip('ביטול', false, shut),
    ),
  ])
}
/** The sign, for one control's own list. */
export function sign(q: Reset) {
  const b = el('button', { type: 'button', className: 'reset', innerHTML: SIGN, disabled: !!q.off, onclick: () => ask(q, false) })
  b.setAttribute('aria-label', `לאפס: ${q.what}`)
  return b
}

let now: () => Reset | null = () => null
/** Whoever knows what is seen (the boards) says what there is to reset there. */
export const resetsHere = (f: typeof now) => (now = f)
let due = 0
/** What is seen changed: the sign in the head is dim when there is nothing to reset. */
export function lookAgain() {
  cancelAnimationFrame(due)
  due = requestAnimationFrame(() => {
    const b = $<HTMLButtonElement>('reset')
    b.innerHTML ||= SIGN
    const q = now()
    b.disabled = !q || !!q.off
    b.onclick = () => {
      const q = now()
      if (q && !q.off) ask(q)
    }
  })
}
