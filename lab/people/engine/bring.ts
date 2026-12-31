// A file of the page, brought over a phone's network: one that does not come is asked for again, a little later each time.

/** how long after each try that failed the next one begins (ms) */
export const WAITS = [400, 1500, 4000]
/** a try that goes on for longer than this has hung (ms) */
const LONG = 45_000

export async function bring(url: string, get: typeof fetch = fetch, wait: (ms: number) => Promise<unknown> = (ms) => new Promise((ok) => setTimeout(ok, ms))): Promise<ArrayBuffer> {
  for (let k = 0; ; k++) {
    try {
      const f = await get(url, { signal: AbortSignal.timeout(LONG) })
      // (what is not there will not be there in a second either)
      if (f.status === 404 || f.status === 403) k = WAITS.length
      if (!f.ok) throw new Error(`${url}: ${f.status}`)
      return await f.arrayBuffer()
    } catch (e) {
      if (k >= WAITS.length) throw e instanceof Error && e.message.includes(url) ? e : new Error(`${url}: ${e instanceof Error ? e.message : String(e)}`)
      await wait(WAITS[k])
    }
  }
}
