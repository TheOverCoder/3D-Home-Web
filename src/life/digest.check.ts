import type { State } from './rows'

// A written day as one number, for the tests that hold it: who is where, when, at what and in which words. The writer's own
// notebook (`minds`) is not in it: only what is seen counts. Numbers to a thousandth, so that no machine's last digit does.

export function digestOf(...states: readonly State[]): number {
  const text = JSON.stringify(
    states.map(({ lists, notes, wish }) => [lists, notes, wish]),
    (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v),
  )
  let h = 0x811c9dc5
  for (let k = 0; k < text.length; k++) h = Math.imul(h ^ text.charCodeAt(k), 0x01000193)
  return h >>> 0
}
