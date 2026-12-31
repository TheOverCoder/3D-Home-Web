// The page's few controls, the same for people and for every engine.

export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, more: Record<string, unknown> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag)
  Object.assign(e, more)
  e.append(...kids)
  return e
}
export const h = (t: string) => el('h2', { textContent: t })
export const row = (...k: Node[]) => el('div', { className: 'row' }, ...k)
export const chip = (t: string, on: boolean, go: () => void) => {
  const b = el('button', { type: 'button', textContent: t, onclick: go })
  b.setAttribute('aria-pressed', String(on))
  return b
}
/** Dots of colour, and any other. `live`: while the colour is still being looked for. */
export function dots(list: readonly string[], now: string | null | undefined, name: string, go: (c: string, live: boolean) => void, done: () => void) {
  const box = row()
  for (const c of list) {
    const b = chip('', now?.toLowerCase() === c.toLowerCase(), () => go(c, false))
    b.className = 'dot'
    b.style.setProperty('--c', c)
    b.setAttribute('aria-label', `${name} ${c}`)
    box.append(b)
  }
  const any = el('input', { type: 'color', value: now ?? list[0] })
  any.setAttribute('aria-label', `${name}: כל צבע`)
  any.oninput = () => go(any.value, true)
  any.onchange = done
  box.append(el('span', { className: 'any' }, any))
  return box
}
/** What the browser would not keep (a private window, an app's own frame, no room left): it is here as long as the page is open. */
const held = new Map<string, string>()
let told: (k: string) => void = () => {}
/** Whoever keeps it elsewhere too (./cloud.ts) is told what was kept. */
export const onKept = (f: (k: string) => void) => (told = f)
/** The names of all that the browser keeps for the page. */
export const keptKeys = (): string[] => {
  try {
    return Object.keys(localStorage)
  } catch {
    return []
  }
}
export const keep = (k: string, v: unknown) => {
  const text = JSON.stringify(v) ?? 'null'
  try {
    localStorage.setItem(k, text)
    held.delete(k)
  } catch {
    held.set(k, text)
  }
  told(k)
}
export const kept = <T>(k: string): T | null => {
  try {
    return JSON.parse(held.get(k) ?? localStorage.getItem(k) ?? 'null') as T
  } catch {
    return null
  }
}
/** Copies a text; the box it stands in is chosen when the page may not copy. */
export function copy(box: HTMLTextAreaElement, note: HTMLElement) {
  box.select()
  const no = () => (note.textContent = 'סמנו את הטקסט והעתיקו.')
  if (navigator.clipboard) navigator.clipboard.writeText(box.value).then(() => (note.textContent = 'הועתק. אפשר להדביק בשיחה.'), no)
  else no()
}
/** Less motion, as the device asks. */
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
