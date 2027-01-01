import type { Style } from './kit.mjs'
/** `missing`: words with no drawing; `nameless`: drawings with no word */
export function folder(): { words: Record<string, string>; all: Record<string, string[]>; ids: string[]; missing: string[]; nameless: string[]; drawings: Record<string, string>; style: Style }
