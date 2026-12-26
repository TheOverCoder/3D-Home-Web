// Patterns made of stitches: a letter a stitch, as they are written for knitting and for cross-stitch. '.' the ground, 'a'
// the second colour, 'b' the third, 'c' the fourth. Each picture is 64 stitches both ways and goes on without an end.

type Rows = readonly string[]
/** An eight-petalled star of the north, 15 wide. */
const rose = (a = 'a', far = 7): string[] =>
  Array.from({ length: 15 }, (_, j) =>
    Array.from({ length: 16 }, (_v, i) => {
      const [x, y] = [Math.abs(i - 7), Math.abs(j - 7)]
      const [p, q] = [Math.max(x, y), Math.min(x, y)]
      return i < 15 && p <= far && q >= Math.max(1, p - 3) && q <= Math.min(p - 1, 4) ? a : '.'
    }).join(''),
  )
const plain = (n = 1, c = '.') => Array.from({ length: n }, () => c)
const dots = (c = 'a') => [`${c}...`]
const seeds = (c = 'a') => [`${c}.`, `.${c}`]
const zig = (c = 'a') => [`${c}...`, `.${c}.${c}`, `..${c}.`]
const wave = (a = 'a', b = 'b') => [`${a}.......`, `${a}${a}.....${a}`, `.${a}${a}...${a}${a}`, `${b}.${a}${a}.${a}${a}.`, `${b}${b}.${a}${a}${a}.${b}`, `.${b}${b}.${a}.${b}${b}`]
const gems = (c = 'a', d = 'b') => [`...${c}....`, `..${c}${c}${c}...`, `.${c}${c}${d}${c}${c}..`, `${c}${c}${d}${d}${d}${c}${c}.`, `.${c}${c}${d}${c}${c}..`, `..${c}${c}${c}...`, `...${c}....`]
const hearts = (c = 'a') => ['.X...X..', 'XXX.XXX.', 'XXXXXXX.', '.XXXXX..', '..XXX...', '...X....'].map((r) => r.replaceAll('X', c))
const crosses = (c = 'a') => ['X...X...', '.X.X....', '..X...X.', '.X.X....', 'X...X...'].map((r) => r.replaceAll('X', c))
const firs = (c = 'a', d = 'b') =>
  [
    '.......X........',
    '......XXX.......',
    '......XXX.......',
    '.....XXXXX...o..',
    '....XXXXXXX.....',
    '.....XXXXX......',
    '....XXXXXXX.....',
    '...XXXXXXXXX..o.',
    '....XXXXXXX.....',
    '..XXXXXXXXXXX...',
    '.......o........',
    '.......o........',
  ].map((r) => r.replaceAll('X', c).replaceAll('o', d))
const deer = (c = 'a', d = 'b') =>
  [
    'X.X.X.....o.....',
    'XXXXX...........',
    '..XX.........o..',
    '.XXXX...........',
    'XXXXX.....o...X.',
    '...XXXXXXXXXXXX.',
    '...XXXXXXXXXXX..',
    '...XXXXXXXXXXX..',
    '...XX.XXXXXXXX..',
    '...X..X....X.XX.',
    '...X..X....X..X.',
    '...X..X....X..X.',
    '..XX.XX...XX.XX.',
  ].map((r) => r.replaceAll('X', c).replaceAll('o', d))
const flowerPot = [
  '.......b........',
  '......bab.......',
  '..b..baaab..b...',
  '.bab..bab..bab..',
  '..b....c....b...',
  '..c.c..c..c.c...',
  '...cc..c..cc....',
  '....cc.c.cc..a..',
  '......ccc...aaa.',
  '.......c.....a..',
  '....aaaaaaa.....',
  '.....abbba......',
  '.....aaaaa......',
  '......aaa.......',
]
const tulipRow = ['.a.a.a..', '.aaaaa..', '.aabaa..', '..aba...', '...c..c.', '.c.c.c..', '..ccc...', '...c....']
const birds = ['.....b..........', '....aaa......b..', '...aabaa....bab.', '..aaaaaaa....b..', 'aa.aabbaaaa..c..', '....aaaaa...cc..', '......c.c...c...', '..ccccccccccc...']
const steps = (a = 'a', b = 'b', c = 'c'): string[] =>
  Array.from({ length: 31 }, (_, j) =>
    Array.from({ length: 32 }, (_v, i) => {
      const [x, y] = [Math.abs(i - 15.5) - 0.5, Math.abs(j - 15)]
      const d = Math.floor(x / 2) + Math.floor(y / 2)
      return d === 0 ? b : d === 1 ? '.' : d === 2 ? a : d === 3 ? a : d === 4 ? '.' : d === 5 ? c : d === 6 ? b : d === 7 ? '.' : (i + j) % 8 === 0 ? a : '.'
    }).join(''),
  )
/** Woven, two threads over and two under: what each thread's colour makes of it (`of`: is the thread of this number dark). */
const woven = (of: (k: number) => boolean): string[] => Array.from({ length: 64 }, (_, j) => Array.from({ length: 64 }, (_v, i) => (of((i + j) % 4 < 2 ? i : j) ? 'a' : '.')).join(''))
/** Rows of patterns one over the other, the top one first, filled to 64 with the ground spread between them. */
const stack = (...l: Rows[]): string[] => {
  const r = l.flat()
  const free = 64 - r.length
  if (free < 0) throw new Error(`${r.length} rows of 64`)
  const out: string[] = []
  let given = 0
  for (const [k, q] of l.entries()) {
    out.push(...q)
    const want = Math.round((free * (k + 1)) / l.length)
    for (; given < want; given++) out.push('.')
  }
  return out
}
export const CHARTS = {
  /** rows of small patterns, one over the other, as in the islands of the north */
  fairisle: stack(rose('a'), seeds('b'), zig('c'), seeds('b'), gems('a', 'c'), dots('b'), wave('b', 'a'), dots('c'), crosses('b'), zig('a'), hearts('c')),
  /** one stitch here and there, and it is all: "lice" */
  lice: stack(...Array.from({ length: 16 }, (_, k) => [k % 2 ? '....a...' : 'a.......'])),
  roses: stack(rose('a'), seeds('b'), zig('a'), rose('a'), seeds('b'), zig('a')),
  deer: stack(deer('a', 'b'), plain(), zig('b'), seeds('a'), firs('a', 'b'), plain(), zig('b'), seeds('a')),
  hearts: stack(hearts('a'), dots('b'), hearts('a'), dots('b'), hearts('a'), dots('b'), hearts('a'), dots('b')),
  folk: stack(flowerPot, seeds('a'), tulipRow, zig('a'), birds, seeds('b'), hearts('a'), zig('c')),
  hound: woven((k) => k % 8 < 4),
  /** the prince's check: hound's teeth by turns with thin lines */
  glen: woven((k) => (k % 32 < 16 ? k % 8 < 4 : k % 4 < 2)),
  kilim: stack(steps(), steps('b', 'c', 'a')),
} as const satisfies Record<string, Rows>
export type ChartName = keyof typeof CHARTS

/** A chart as the picture keeps it: how much of each of the three colours a stitch is. The lowest row first. */
export function charted(rows: Rows, out: Uint8Array, from = 0) {
  for (let j = 0; j < 64; j++) {
    const r = rows[63 - j]
    for (let i = 0; i < 64; i++) {
      const at = 'abc'.indexOf(r[i % r.length])
      if (at >= 0) out[from + (j * 64 + i) * 4 + at] = 255
    }
  }
}
