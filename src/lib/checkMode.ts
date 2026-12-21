// `?check` in the address: the phone check (src/debug/checkRun.ts) — the game plays a fixed route by itself on a farm
// of its own and says how many frames this device draws. That farm is never a player's: before anything else of the
// page reads the device's storage, the page's `localStorage` is put aside for one that lives in memory only, so the
// check reads no farm and no setting kept on the device and writes none (a reload without `?check` is the game as it
// was left). Imported first by src/main.tsx: a module is run in the order it is imported.

/** Whether an address asks for the check. */
export const asksCheck = (search: string) => new URLSearchParams(search).has('check')

/** A storage that lives in this page only: what `localStorage` offers, kept in a map. */
export function memoryStorage(): Storage {
  const kept = new Map<string, string>()
  return {
    getItem: (key) => kept.get(String(key)) ?? null,
    setItem: (key, value) => void kept.set(String(key), String(value)),
    removeItem: (key) => void kept.delete(String(key)),
    clear: () => kept.clear(),
    key: (n) => [...kept.keys()][n] ?? null,
    get length() {
      return kept.size
    },
  }
}

/** The page's storage put aside for one in memory: whether it took (a browser that will not let go of its own leaves
 *  the check refused, never run on a player's farm). */
export function setAside(page: { localStorage: Storage }): boolean {
  const own = memoryStorage()
  try {
    Object.defineProperty(page, 'localStorage', { value: own, configurable: true })
  } catch {
    return false
  }
  return page.localStorage === own
}

/** The page asked for the check. */
export const checkAsked = typeof location !== 'undefined' && asksCheck(location.search)

/** The check may run: the page asked for it and plays on a storage of its own. */
export const checkAlone = checkAsked && setAside(window)

/** A `?debug` page, or the check, which plays as a test does: the scene's hooks on `window.__home`, and what runs by
 *  itself in play quiet (src/lib/debug.ts, src/lib/quiet.ts). */
export const asksDebug = (search: string) => {
  const q = new URLSearchParams(search)
  return q.has('debug') || q.has('check')
}
