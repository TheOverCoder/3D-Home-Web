// The game's settings document and its one door. Everything the admin dashboard sets (`?admin`, ./AdminPage.tsx) is one
// plain JSON document, a section by name: today the prices changed (src/farm/priceBook.ts: key → coins) and the week's
// events changed (src/farm/week.ts: event → what differs). The game's own numbers stay in its tables; the document holds
// only what differs from them, and the game puts it in as it starts (the farm: src/farm/state.ts; the loading screen's
// calendar: src/ui/Loading.tsx), so a section with nothing in it changes nothing.
//
// Whoever reads or writes the document goes through here: `load()`, `save(doc)`, and `forPlay()` for the start. Where
// it is kept is a `Source` (two functions); today the only one is this device (its own storage: the dashboard sets this
// device alone, to try in play). A server or a database would be another source giving the same document, and nothing
// else in the game changes — `setSource(remote)` before the farm starts. What a remote source has to do:
//   - `read()` answers at once, with no network: the last document it fetched, kept on the device (the farm starts
//     from its save in one go, offline too), or nothing. It fetches a fresh one as the page opens and keeps it for the
//     next start (or, fetched before the farm's code is in, for this one).
//   - `write(doc)` sends the document to whoever keeps it (who may write is its business: accounts, a key), and keeps
//     the copy on the device; `null` means the game's own everything.
//   - It may hand over anything: `readDoc` stands between every source and the game, so a document from another
//     version, a half-written one or a wrong one gives only sections the game knows, each number within its bounds.
// Light, with nothing of the farm's tables: the page shell reads it.

import { onHere } from '../lib/quiet'
import { isRecord } from '../lib/saved'
import { readEventChanges, type EventChanges } from '../farm/week'

/** The settings document: its version, and a section by name with what differs from the game's own. A new section is
 *  a field here, read in `readDoc` by its own bounded reader, and put in where the game starts. */
export interface SettingsDoc {
  v: 1
  /** the price book's rows changed: key ("goods:lettuce") → coins */
  prices: Record<string, number>
  /** the week's events changed: event → off, weekdays, hours, strength */
  events: EventChanges
}

/** The document that changes nothing: the game's own everything. */
export const emptyDoc = (): SettingsDoc => ({ v: 1, prices: {}, events: {} })

/** The most a price may be set to, and the most prices a document holds (the book has a few hundred). */
export const PRICE_MOST = 9_999_999
export const PRICES_MOST = 2000
/** A price's key as the book writes them: "decor:lamp", "ladders:rate:step" (src/admin/source.test.ts holds that every
 *  key of the book is one). */
const PRICE_KEY = /^[\w.:-]{1,64}$/

/** A set of prices read safely: keys shaped as the book's, whole coins from 0 to PRICE_MOST; anything else left out.
 *  (Whether a key is a price of this version is the book's to say as it puts them in: `applyPrices` passes over one it
 *  does not know, and the dashboard keeps only what the book has.) */
export function readPrices(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (!isRecord(raw)) return out
  for (const [key, v] of Object.entries(raw).slice(0, PRICES_MOST)) {
    if (!PRICE_KEY.test(key) || typeof v !== 'number' || !Number.isFinite(v)) continue
    out[key] = Math.min(PRICE_MOST, Math.max(0, Math.round(v)))
  }
  return out
}

/** A document read safely, from anywhere (this device, a paste, one day a server): only the sections this version
 *  knows, each through its own reader; anything unreadable is the empty document. */
export function readDoc(raw: unknown): SettingsDoc {
  if (!isRecord(raw)) return emptyDoc()
  return { v: 1, prices: readPrices(raw.prices), events: readEventChanges(raw.events) }
}

/** Whether a document changes nothing. */
export const isEmpty = (doc: SettingsDoc) => !Object.keys(doc.prices).length && !Object.keys(doc.events).length

/** How many things a document changes: prices and events. */
export const changesIn = (doc: SettingsDoc) => Object.keys(doc.prices).length + Object.keys(doc.events).length

/** The document as text, to copy and send. */
export const docText = (doc: SettingsDoc) => JSON.stringify(readDoc(doc), null, 2)

/** A document from text (a paste): null when it is not one at all (not JSON, or not an object). */
export function parseDoc(text: string): SettingsDoc | null {
  try {
    const raw: unknown = JSON.parse(text)
    return isRecord(raw) ? readDoc(raw) : null
  } catch {
    return null
  }
}

// ───────────────────────────── where it is kept ─────────────────────────────

/** Where the document is kept: `read` gives what is there (anything, or nothing), at once; `write` keeps a document,
 *  or with null nothing at all. */
export interface Source {
  read: () => unknown
  write: (doc: SettingsDoc | null) => void
}

/** This device's storage. (`OLD_PRICES`: where the prices page kept its prices before the document; read once more,
 *  and gone at the first save.) */
const KEY = '3d-home:admin:v1'
const OLD_PRICES = '3d-home:prices:v1'
export const deviceSource: Source = {
  read() {
    try {
      const doc = localStorage.getItem(KEY)
      if (doc !== null) return JSON.parse(doc)
      const old = localStorage.getItem(OLD_PRICES)
      return old === null ? null : { prices: JSON.parse(old) }
    } catch {
      // no storage here (a test in Node, a private page), or nothing readable in it
      return null
    }
  },
  write(doc) {
    try {
      if (doc) localStorage.setItem(KEY, JSON.stringify(doc))
      else localStorage.removeItem(KEY)
      localStorage.removeItem(OLD_PRICES)
    } catch {
      /* private mode: the changes last as long as the page */
    }
  },
}

let source: Source = deviceSource

/** Another place to keep the document (a server's, one day; a test's): before the farm starts. Null: this device. */
export function setSource(next: Source | null) {
  source = next ?? deviceSource
}

/** The settings document as it is kept, read safely. */
export const load = (): SettingsDoc => readDoc(source.read())

/** Keeps a document (made safe first; one that changes nothing: nothing is kept). */
export function save(doc: SettingsDoc) {
  const safe = readDoc(doc)
  source.write(isEmpty(safe) ? null : safe)
}

/** The document the game starts with: the one kept, in play; the empty one where the game is tested (src/lib/quiet.ts:
 *  under Vitest, and on a ?debug page unless it says `&settings=on`), so no test's prices or events depend on what a
 *  device was set to. */
export const forPlay = (): SettingsDoc => (onHere('settings') ? load() : emptyDoc())
