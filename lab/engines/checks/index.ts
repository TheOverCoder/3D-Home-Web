import acts from './acts/check'
import cost from './cost/check'
import days from './days/check'
import needs from './needs/check'
import people from './people/check'
import places from './places/check'
import type { Check } from './shape'
import words from './words/check'

// Every check, in the order they are shown. A new one is a folder beside these and a line here (README.md).

export const CHECKS: readonly Check[] = [places, days, needs, people, words, acts, cost]
export const checkOf = (id: string) => CHECKS.find((c) => c.id === id)
