import { keep, kept, onKept } from './ui'

// Where the page is opened from Claude, the browser may keep nothing of it. What the user made is then kept in the page's own
// store, for them alone (`data/users/<them>`), and comes back on the next visit and on their other devices. Everywhere else
// there is no such store, and nothing here happens.

/** What is worth bringing back: how the page is arranged, what was saved under a name, what was marked. Not what is on the
 *  screen this moment: that changes with every finger. */
export const lasting = (k: string) => k === 'ui:look' || k === 'checks:not' || k.endsWith(':mine') || k.startsWith('forty:')
const WHEN = 'ui:when'
/** the store takes so much in one document (letters; a little under its 256 KiB) */
const MOST = 80_000
type When = Record<string, number>
type Saved = { at: number; text: string }
type Snap = { docs: readonly { id: string; data: () => unknown }[]; metadata: { fromCache: boolean } }
type Doc = { set: (d: Saved) => Promise<void> }
export type Shelf = { onSnapshot: (next: (s: Snap) => void, error: (e: unknown) => void) => unknown; doc: (id: string) => Doc }

const told = new Set<(k: string) => void>()
export const onBrought = (f: (k: string) => void) => void told.add(f)

/** Keeps the browser's and the store's the same, the newest of the two. `wait`: a burst of changes is one writing. */
export function follow(shelf: Shelf, wait = 900) {
  const when: When = kept<When>(WHEN) ?? {}
  /** what the browser had when the page was opened */
  const had = new Set(Object.keys(when))
  const due = new Set<string>()
  let answered = false
  let bringing = false
  let timer = 0
  let busy = false
  const write = async () => {
    if (busy || !answered) return
    busy = true
    try {
      for (const k of due) {
        due.delete(k)
        const text = JSON.stringify(kept(k))
        if (text.length > MOST) continue
        // (one at a time, and again if it changed meanwhile)
        await shelf.doc(k).set({ at: when[k], text })
      }
    } catch (x) {
      // (it stays in the browser, and is written with the next change)
      console.warn('not kept in the store', x)
    }
    busy = false
    if (due.size) later()
  }
  const later = () => {
    clearTimeout(timer)
    timer = setTimeout(() => void write(), wait) as unknown as number
  }
  onKept((k) => {
    if (bringing || !lasting(k)) return
    when[k] = Date.now()
    keep(WHEN, when)
    due.add(k)
    if (answered) later()
  })
  shelf.onSnapshot(
    (s) => {
      const there = new Set<string>()
      for (const d of s.docs) {
        const q = d.data() as Partial<Saved> | undefined
        if (!lasting(d.id) || typeof q?.at !== 'number' || typeof q.text !== 'string') continue
        there.add(d.id)
        // (changed before the store had answered, on a page that began with nothing: what was kept is not lost to it)
        const early = !answered && !had.has(d.id)
        if (!early && q.at <= (when[d.id] ?? 0)) continue
        due.delete(d.id)
        when[d.id] = q.at
        bringing = true
        try {
          keep(d.id, JSON.parse(q.text))
          keep(WHEN, when)
        } catch {
          continue
        } finally {
          bringing = false
        }
        for (const f of told) f(d.id)
      }
      if (s.metadata.fromCache) return
      // (what the browser has and the store has not, or older)
      if (!answered) for (const k of had) if (!there.has(k) && lasting(k)) due.add(k)
      answered = true
      if (due.size) later()
    },
    (e) => console.warn('the store is gone', e),
  )
}
type Claude = { use: (name: string) => Promise<unknown> }
export async function cloud() {
  const claude = (window as { claude?: Claude }).claude
  if (!claude?.use) return
  try {
    const [db, user] = (await Promise.all([claude.use('db'), claude.use('user')])) as [{ collection: (p: string) => Shelf } | null, { id: () => Promise<string | null> } | null]
    const id = await user?.id()
    if (db && id) follow(db.collection(`data/users/${id}`))
  } catch (x) {
    console.warn('no store here', x)
  }
}
