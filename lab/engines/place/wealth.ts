import type { Values } from '../base/rows'

// Who lives in a place, as it shows on what they have: poor, as most, or rich. It chooses only among settings the engines have.

export const MEANS: readonly [id: string, label: string][] = [
  ['usual', 'כמו כולם'],
  ['poor', 'צנוע'],
  ['rich', 'עשיר'],
]
/** The settings of one thing of a place (`engine`: whose, `what`: the place's own word for it) as these means have them.
 *  At `usual` they are what they were: an old number is the old place. */
export function wealthy(_engine: string, _what: string, values: Values, _means: string, _seed: number): Values {
  return values
}
