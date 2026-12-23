// Types for scripts/content-index.mjs, so src/content/content.test.ts can use it.
export interface Folder {
  id: string
  kind: 'good' | 'crop' | 'decoration'
}
export function folders(root?: string): Folder[]
export function indexFiles(all: Folder[]): Record<'rows.ts' | 'models.ts', string>
export function needsOf(text: string): Record<string, number> | null
