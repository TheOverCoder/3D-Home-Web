// Dev / `?debug` only: lets tests and the console reach into the running scene via window.__home.
export function debugSet(key: string, value: unknown) {
  const hook = (window as unknown as { __home?: Record<string, unknown> }).__home
  if (hook) hook[key] = value
}

const query = typeof location === 'undefined' ? null : new URLSearchParams(location.search)

/** A test's switch in the address (`?debug&stress=10`): read only with `?debug`, so a player's address changes nothing.
 *  Null when it is not there. */
export function debugFlag(name: string): string | null {
  return query?.has('debug') ? query.get(name) : null
}

/** What a test put on `window` before the page's own scripts ran (Playwright's `page.addInitScript`), read only on a
 *  `?debug` page, so nothing a player's page holds changes anything. Undefined when it is not there. */
export function debugPreset(name: string): unknown {
  if (!query?.has('debug') || typeof window === 'undefined') return undefined
  return (window as unknown as Record<string, unknown>)[name]
}
