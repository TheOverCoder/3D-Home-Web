// The interface's times and curves for Motion, the same ones the stylesheets use (src/styles.css's --t-* and --ease-*):
// Motion wants numbers where CSS wants a variable, so they are written here once more, and src/styles.tokens.test.ts
// holds the two equal. No React here: anything may read them.

/** How long a change of state takes, in seconds, shortest first (a fade, a part coming or going): the stylesheet's
 *  steps by the same names (--t-fast is DUR.fast). What a set of keyframes plays keeps its own time beside it. */
export const DUR = { press: 0.06, quick: 0.1, fast: 0.15, base: 0.2, release: 0.26, slow: 0.3, slower: 0.4, long: 0.6 } as const

/** The game's curves (pop and sheet are the stylesheet's --ease-pop and --ease-sheet). */
export const EASE = {
  out: [0.22, 1, 0.36, 1],
  pop: [0.34, 1.56, 0.64, 1],
  sheet: [0.05, 0.7, 0.1, 1],
} as const
