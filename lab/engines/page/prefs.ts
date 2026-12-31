import { onBrought } from './cloud'
import { prefsOf, type Prefs } from './look'
import { keep, kept } from './ui'

// What the user made of the page (look.ts), held once for all of it: kept as it changes, told to whoever draws, and undone.

const KEY = 'ui:look'
let now: Prefs = prefsOf(kept(KEY))
let past: Prefs[] = []
const all = new Set<() => void>()
const tell = () => all.forEach((f) => f())
export const onPrefs = (f: () => void) => void all.add(f)
export const prefs = () => now
const put = (p: Prefs) => {
  now = p
  keep(KEY, now)
  tell()
}
/** Changes it by a hand: one step to undo. */
export function arrange(to: (p: Prefs) => Prefs) {
  past = [...past, now].slice(-60)
  put(to(now))
}
export const undoable = () => past.length > 0
export function unarrange() {
  const was = past.pop()
  if (was) put(was)
}
// (another device of theirs, or an earlier visit: whatever was brought is drawn, the lists of what was kept too)
onBrought((k) => {
  if (k === KEY) {
    now = prefsOf(kept(KEY))
    past = []
  }
  tell()
})
/** Is the page being arranged? (never kept: a page opens to be used) */
let on = false
export const arranging = () => on
export function setArranging(to: boolean) {
  on = to
  document.documentElement.toggleAttribute('data-arrange', on)
  tell()
}
