// What the toast at the top says, and in what order (src/ui/Hud.tsx draws it; the store keeps it: `toast`, `toasts`).
// One at a time. A word about what you just did ("+ 4 lettuces", "The silo is full") answers the press, so it shows at
// once, over the one before it. A piece of news that came by itself (a goal reached, a letter, a stop of the season
// road) waits its turn after what is being read, and one that such a word cut short is said again: nothing that is said
// once is lost behind another. Each stays as long as its words take to read.

export interface Toast {
  text: string
  id: number
  /** a picture of the thing (a farm icon's id, or a picture of src/ui/art.ts) */
  item?: string
  /** it came by itself: it waits its turn (without it, it answers what you did and shows at once) */
  news?: boolean
  /** news of one kind: a newer one takes the place of the one still waiting ("Dana joined the line · 3 waiting") */
  key?: string
}

/** The most news waiting: past it the oldest goes (a farm left running says the last things, not the whole hour). */
export const NEWS_MOST = 3

export interface Toasts {
  toast: Toast | null
  toasts: readonly Toast[]
}

const waiting = (list: readonly Toast[], t: Toast) => [...list.filter((q) => !t.key || q.key !== t.key), t].slice(-NEWS_MOST)

/** A toast said, with what shows and what waits now. */
export function said({ toast, toasts }: Toasts, t: Toast): Toasts {
  if (!toast) return { toast: t, toasts }
  if (!t.news) return { toast: t, toasts: toast.news ? [toast, ...toasts].slice(0, NEWS_MOST) : toasts }
  if (t.key && t.key === toast.key) return { toast: t, toasts }
  return { toast, toasts: waiting(toasts, t) }
}

/** The one showing has been read (or tapped away): the next, or none. */
export const after = ({ toasts }: Toasts): Toasts => ({ toast: toasts[0] ?? null, toasts: toasts.slice(1) })

/** How long a toast stays (ms): a moment to notice it and the time its words take, never under `LEAST` nor over
 *  `MOST`. */
export const LEAST = 2200
export const MOST = 5500
export const readTime = (text: string) => Math.min(MOST, Math.max(LEAST, 1000 + text.length * 65))
