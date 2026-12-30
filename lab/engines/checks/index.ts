import places from './places/check'
import type { Check } from './shape'

// Every check, in the order they are shown. A new one is a folder beside these and a line here (README.md).

export const CHECKS: readonly Check[] = [places]
export const checkOf = (id: string) => CHECKS.find((c) => c.id === id)
