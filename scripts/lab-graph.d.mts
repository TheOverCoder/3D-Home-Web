// Types for scripts/lab-graph.mjs, so src/labGraph.test.ts can use it.
export function closure(starts: string[], stop?: (path: string) => boolean): Set<string>
export function fingerprints(script: string, root?: string): Record<string, string>
export function sandboxFingerprint(script: string, root?: string): string
export function boardsToCheck(ids: string[], kept: Record<string, string | undefined>, now: Record<string, string>, a: { all?: unknown; boards?: unknown }): string[]
