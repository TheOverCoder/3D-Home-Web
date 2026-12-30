import { COLOURS, type ColourId } from '../../../src/life/self'
import type { Dice } from '../base/dice'

// Colours that go together. Worked out in OKLCH (how light 0 to 1, how strong 0 to about 0.3, which hue in degrees), where
// an equal step looks equal to the eye. Whole sets of colours, each with its part to play; what is taken from a set is
// moved a little, so no two people wear the very same blue.

export type Lch = [l: number, c: number, h: number]
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const gam = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)
export function lch(hex: string): Lch {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [lin(((n >> 16) & 255) / 255), lin(((n >> 8) & 255) / 255), lin((n & 255) / 255)]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(x, y), ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360]
}
const rgbOf = ([L, c, h]: Lch) => {
  const [a, b] = [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)]
  const [l, m, s] = [(L + 0.3963377774 * a + 0.2158037573 * b) ** 3, (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, (L - 0.0894841775 * a - 1.291485548 * b) ** 3]
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
}
/** Back to '#rrggbb'; a colour the screen has not is made weaker, never another hue. */
export function hexOf(v: Lch): string {
  const L = Math.max(0, Math.min(1, v[0]))
  let c = Math.max(0, v[1])
  let q = rgbOf([L, c, v[2]])
  for (let k = 0; k < 24 && q.some((x) => x < -0.0005 || x > 1.0005); k++) q = rgbOf([L, (c *= 0.93), v[2]])
  const part = (x: number) =>
    Math.max(0, Math.min(255, Math.round(gam(Math.max(0, x)) * 255)))
      .toString(16)
      .padStart(2, '0')
  return `#${part(q[0])}${part(q[1])}${part(q[2])}`
}
/** How far two hues are (0 to 180). */
export const hues = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180)
/** How unlike two colours are to the eye (black to white 1; 0.02 is hardly seen). */
export function unlike(a: string, b: string): number {
  const [p, q] = [lch(a), lch(b)]
  const [x, y] = [p, q].map(([, c, h]) => [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)])
  return Math.hypot(p[0] - q[0], x[0] - y[0], x[1] - y[1])
}
export const light = (h: string) => lch(h)[0]
export const strong = (h: string) => lch(h)[1]
/** Another lightness, strength or hue of a colour. */
export const shade = (h: string, by: { l?: number; c?: number; h?: number }): string => {
  const [l, c, t] = lch(h)
  return hexOf([Math.max(0.12, Math.min(0.97, l + (by.l ?? 0))), c * (by.c ?? 1), t + (by.h ?? 0)])
}
/** The same colour as another dyer would make it. */
export const jitter = (h: string, d: Dice, much = 1): string => {
  const [l, c, t] = lch(h)
  return hexOf([Math.max(0.14, Math.min(0.97, l + d.bell() * 0.04 * much)), c * (1 + d.bell() * 0.1 * much), t + d.bell() * 8 * much])
}
/** `a` moved lighter or darker, whichever is nearer, until it stands `gap` from `b`. */
export function apart(a: string, b: string, gap: number): string {
  const [l, c, h] = lch(a)
  const m = light(b)
  if (Math.abs(l - m) >= gap) return a
  const up = m + gap + 0.005
  const down = m - gap - 0.005
  const to = l >= m ? (up <= 0.95 ? up : down) : down >= 0.2 ? down : up
  // (very light and very dark colours are weaker)
  return hexOf([to, c * (to > 0.85 ? 0.7 : to < 0.3 ? 0.75 : 1), h])
}

// ── the sets ──
export const ROLES = ['main', 'second', 'neutral', 'accent', 'leather', 'thread'] as const
export type Role = (typeof ROLES)[number]
export type Mood =
  'work' | 'market' | 'garden' | 'rain' | 'wedding' | 'harvest' | 'summer' | 'sunday' | 'city' | 'school' | 'party' | 'sport' | 'beach' | 'winter' | 'folk' | 'old' | 'fantasy' | 'sleep'
export type Palette = Record<Role, string> & { id: string; tags: readonly Mood[]; /** its number in Wada Sanzo's book of combinations */ wada?: number }

/* The sets with a number are drawn from "A Dictionary of Colour Combinations" by Wada Sanzo (1933), in the data of
   github.com/mattdesl/dictionary-of-colour-combinations, some of their colours softened for cloth.
   Copyright (c) 2020 Matt DesLauriers. The MIT License: permission is hereby granted, free of charge, to any person
   obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without
   restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or
   sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following
   conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions
   of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND. */
// id: main second neutral accent leather thread | where
const SETS = `
121 d8a37b 555832 f3e6cf 7c4226 6b3f24 e9d9b4 | work old folk
125 0093a5 40456a dfc6be e8c9a0 4a3530 f2e2d6 | city party
126 1c4286 5b6f96 ebd3a2 e2b540 6e4528 f3e4bf | school city sunday
127 648f7b 66629c f3e3c4 fdc57e 6a4a3a f6e7c8 | fantasy party folk
135 437742 7e93b0 f5ecc2 c8a24a 6e4a2c f5ecc2 | work folk school
139 97acc8 1b2748 e9e6da b06a4a 4a2e22 f1ead6 | city sunday sport
140 f3a257 34454c f1e2c8 007190 6b4128 f8dcae | work winter sport
141 f0803a 2c4a63 f0e8d2 9fc562 6e4528 f7d9a0 | sport school beach
144 b73f74 2a2328 efe0d6 f3873f 2a1c1c f7c9a0 | party city
147 82241f 5a4240 dfeadd ee7d9a 4a2a22 f4d3d0 | party sunday
149 d6b43e 24433f f2ead0 ee7a33 5b3b26 f6e3a4 | work winter old
151 064f6e 5a7486 f5ecc2 f0a03a 5e3a24 f7e3b0 | school sunday city
152 c55347 6f8a94 eee3d2 793327 5a3022 f3d9c4 | winter old work
163 e8c832 2a6f86 d9ebe2 007190 7a5236 fbf0c0 | beach sport school
166 f0886f 1f3a36 fbe9bd c9523c 6b4030 fbe6c4 | party beach fantasy
167 7fb3cb 2a5468 dccbb2 064f6e 6a4a34 eef3ee | beach sunday school
171 f0a53a 7a2f2c d3e0d6 802626 5a3020 f8e0a8 | winter folk old
177 96874d 6e2e2e d9d5ea b5b1d8 5a3524 efe8c8 | old city folk
185 b8767a 6d4b4e fdefc2 c55347 6a3c30 fdf0cc | old sunday party
187 a36aa5 2f5878 dccfd6 005b8d 4a3440 f0e0ea | fantasy party
190 d96629 3a302c ebd3a2 8a9a5a 4e2f1e f4dcae | work winter city
194 5a82b3 34507a f6dccb eb6a40 6b4630 fbe4d2 | school beach sport
200 719470 4a5a48 e4e2c4 a62c37 5e4028 f0ecd0 | folk work winter
203 555832 7a6a4a fdf0c4 eea78c 6a4630 f6e2b8 | work old
207 a36752 2e3b38 d8e4dc 5f7f76 4a2e22 f0e0d2 | winter city old
214 4f4086 6a5a78 ebd3a2 a36752 5a3c30 f3e2b8 | fantasy sunday folk
221 a62c37 2b2e34 dfe3e1 5a6a70 2c2020 f1e6e0 | city sunday sport
229 f3a257 2f4236 dfe3e0 b6bfc1 6a4228 f6e0be | sport school work
238 501345 5f5350 e6d6c4 d8a37b 3e2428 e8c6a0 | party sunday fantasy
243 6b7140 34454c ebd3a2 bb7125 5e3a20 f0dcae | work winter old
246 a84222 6a4a3a f5ecc2 f8b6ba 5e3420 fbe0c0 | folk old party
262 da525d 437742 f3e6c8 b09f36 6b4128 f6ecc8 | folk school fantasy
263 ae5224 34454c d8ebdf eeb480 5a3422 f5dcb8 | winter work city
270 c94f58 4e5a34 f5ecc2 6b7140 5e3c26 f7eccb | folk old work
275 7a4456 b9aa94 efe5d6 c55347 5a2c20 eed8c6 | sunday city winter
290 555832 6d4145 fdefc6 8fc79c 5c3a30 f3ecc4 | fantasy folk
296 71502f 34454c f5ecc2 d8a37b 4e321e f3dfb8 | work old winter
311 c7a33a 7a3a38 e8ead8 ab2439 5a3222 f6eab0 | folk party
320 819238 5a7a84 f5ecc2 f58e84 6a4a2c f8f0ce | beach school folk
325 da525d 1f403c fbe6a8 e2b540 53301f fbeab8 | party folk school
328 0a7f7c 4b3a2c f6d9c0 f08a55 5a381f f8dcc0 | beach city fantasy
339 a5c8d1 40456a efe3d4 d96629 6e452a f7efe2 | school beach sunday
345 6450a1 7a3a34 dcf0ef 62b8b4 4a2a28 e6f2ee | fantasy party
milk f3e6cc 47678c e9dcc0 b5483a 6e4528 e0a63a | work school old
hay e8c86a 5a6a4a f6efdc 7a5232 5a3c28 fbf0cc | work beach folk
barn b5402f 3f5878 f0e4cc e3a73b 4a2e1e f4dfae | work winter school
moss 6f8f4e 7a6a45 f4eeda c46a3c 5a3c28 eef0cc | work folk fantasy
lilac a78db5 6b5a80 ede3ec e2b25c 5e4038 f4ecf4 | party sleep fantasy
clay c96f4a 5f6f52 eadbc0 2f5d62 7b4b2e f4e2c4 | work city old
sea 2f7f7b d9c39a f1e7d2 e88b62 8a5a36 f3e9cc | beach city sport
rose d98c86 5b4a52 f2e4d0 7f9a66 7a4a40 f9e6de | old party sleep
harbour 3d5673 c8ccc6 f2f1ea c9402f 6a4630 ffffff | city sport beach school
wine 8c3548 38465c efd9c4 d8be95 3f2a26 efd9c4 | sunday winter city
ink 2f4a5f 5e6e74 f4f0e4 d9734e 8a5a34 f0c890 | city sunday work rain
snow dfe6ea 4d6278 f7f6f0 b23a48 5a4038 b23a48 | winter sport sleep
pine 2f5a48 6a5038 f0e8d4 c8473f 5a3820 f0d8a0 | winter folk work
plum 6a3a5c 6f7488 eee0dc d9a24a 3e2a2c f0d4a4 | sunday party city
mint 9ccab4 4f6f78 f7f3e6 e8836a 7a5a44 ffffff | beach sleep school
butter f2dc94 7a98ae fdf8e8 d9735a 8a6244 ffffff | sleep beach school
peach f3b896 6f8a78 fdf0e2 c4584a 8a5a40 fff4e4 | beach sleep party
sky a9cbe2 41618a f8f5ec e8b04a 7a5638 ffffff | school sleep beach
cocoa 7a5642 3a4650 ecdcc4 d08a4a 4a3020 e8c896 | city winter old
sand d8c4a0 7a6a50 f6f0e0 4f7f8a 8a6440 fbf4e2 | beach city work
slate 6a7884 3a424c e6e6e0 d9a24a 3a2e2a f0dcae | city sport work
coal 34363c 5a5e66 e8e4dc c8473f 2a2220 c9b48a | city sunday party
berry b23a5c 3a4458 f4e2de f0b04a 4a2a2a f8d8b8 | party sport school
jade 3f8f72 2f4a4a f0ecd6 e8b84a 5a3c28 f4e6b0 | fantasy party folk rain
gold c99a34 5a2f3a f2e6cc 3f5f5a 5a3422 fbe9b4 | sunday party fantasy
royal 2f4fa0 7a2f4a f2ead8 e0b040 3a2620 f4d484 | fantasy sunday party
elf 5f7f4a 6a4f36 e6e2c6 c8a04a 5a3e24 e8d890 | fantasy folk
dusk 8a6a9a 3f4468 f0e2dc f0a070 4a3440 f8d8c0 | fantasy party sleep
poppy d8432f 2f3f5a f6eedc 6f9a5a 3a2620 fbe8c8 | school folk sport
brick a8503a 4a4e46 ecdcc2 d8b05a 4e3020 f0d8a4 | work old city
fog c4c8c4 6a7078 f4f3ee 9a6a7a 5a4a44 ffffff | city sleep sunday
heather 9a86a0 5f6a58 efe8e2 b8504a 5e4238 f2e6f0 | winter old sunday
corn eebf4c 2f5f86 fbf3dc c8473f 7a4c2a fff2c4 | sport school beach harvest
awning 2f6f5e 4a4a44 f6efdc c9402f 6a4630 f3e6c0 | market work
melon c8473f 3f5a4a f7ecd8 8fb05a 6a4028 fbe6c4 | market summer
spice d08a2f 4a4048 f3e7cc 9a3f2a 5a3824 f4dca4 | market harvest folk
fishmonger 3f6f94 38404a f0efe6 e0a63a 5e4632 ffffff | market work
flowerstall 7a8f5a 5a4a58 f6eee0 d86a7a 6a4a34 f8e8d0 | market garden
trowel 5f7f4a 8a6a48 f5efdc e09a4a 5e4028 f2e6b8 | garden work
seedling 8fae52 4f6470 f8f3de d8705a 7a5636 fbf4cc | garden summer
bluebell 6f86b0 5f6a4a f4f0e4 e8b44a 6e4c34 f4ecd8 | garden summer market
terracotta b8643f 4f6a4c f4e8d2 e6c46a 6a4028 f6e2bc | garden harvest market
peony c9687a 5a7050 f8eee4 f0c25a 6a4838 fbe9dc | garden wedding summer
pond 3f7f72 6e5a44 eef0dc e8a04a 5c4430 f0ecc8 | garden rain market
duckling f2be2c 34506e f2f0e4 d9503a 5a4634 ffffff | rain school
postbox cf3f35 3a4656 eceae0 f0c040 4a3a32 ffffff | rain school
puddle 2f7f9a 3c4450 e8ece8 f2b84a 4a4038 ffffff | rain city
frog 5f9a4a 3f4a5a f0f0de f0b43a 4e4030 f4f4d4 | rain school garden
gale e07a2c 2f4a5f eeeade 3f8f8a 4a3a30 fff0d8 | rain sport
violet 7a5a9a 3f4656 ece8ea f0b84a 4a3a3c f4ecf4 | rain fantasy
vow f0e2d0 34405a fbf6ec c8a24a 5a4636 fff8ea | wedding sunday
blush e6b4ac 4a5670 fbf4ea b98a4a 7a5a48 fff4ec | wedding summer
sage a8bc9a 4e5a50 faf5e8 d8a070 6e5844 fdf8ea | wedding sunday garden
dovecote b4c0cc 3f4a5e f8f6f0 c9a46a 5e5044 ffffff | wedding sunday
champagne dcc49a 4a4450 fbf6e8 a8606a 6a5240 fff6dc | wedding party
mauve b79ab8 54506a f8f2f0 d6b060 5e4c4c faf0f6 | wedding party
pearl dfe0dc 5a6474 faf8f2 d49a96 6a5c50 ffffff | wedding sunday
sheaf d9a53a 6a4a2e f8efd4 a8432c 5e3c22 fbeab4 | harvest folk
pumpkin d9742c 5a5234 f6ead0 7a2f2c 5a3822 f8dca8 | harvest work
vineyard 7a2f45 6a6a3c f2e6cc d8a23a 4e3024 f0d8b0 | harvest folk
stubble b08a4a 4a5a44 f5ecd2 c8573a 5a4028 f8e8b8 | harvest market
orchardred b03a30 5f6a38 f5ead0 e2ac3c 5a3622 f8e2ac | harvest folk
lemonade f6d84a 4f8fae fdf9ea ee7f5a 8a6240 ffffff | summer beach
watermelon ee6f6a 3f8a6a fdf4ea f6cb4a 8a5a40 ffffff | summer beach
popsicle f29a78 5aa0a8 fdf5ec e85f6a 8a6248 ffffff | summer beach sport
clover 5fa870 4a6a90 f8f6e6 f6b84a 7a5a3c ffffff | summer sport
hydrangea 7f9ed8 5a5f90 f7f5f0 f09aa0 7a5c48 ffffff | summer beach
apricot f4b05a 5f8078 fdf4e2 d8574a 8a5e3c fff2d0 | summer harvest
`
export const PALETTES: Palette[] = SETS.trim()
  .split('\n')
  .map((row) => {
    const [colours, tags] = row.split(' | ')
    const [id, ...c] = colours.split(' ')
    const roles = Object.fromEntries(ROLES.map((r, k) => [r, `#${c[k]}`])) as Record<Role, string>
    return { ...roles, id: /^\d/.test(id) ? `wada${id}` : id, wada: /^\d/.test(id) ? Number(id) : undefined, tags: tags.split(' ') as Mood[] }
  })

/** A set for a mood out of the dice, its colours moved a little. */
export function palette(d: Dice, mood?: Mood, not: readonly string[] = []): Palette {
  const l = PALETTES.filter((p) => (!mood || p.tags.includes(mood)) && !not.includes(p.id))
  const p = d.of('set').pick(l.length ? l : PALETTES)
  const out = { ...p }
  for (const r of ROLES) out[r] = jitter(p[r], d.of(r))
  return out
}
/** How far a colour is from one people are fond of (how light it is counts half: dark red is red). */
const farFrom = (h: string, id: ColourId) => {
  const [a, b] = [h, COLOURS.find((c) => c.id === id)!.hex].map((q) => lch(q)).map(([l, c, t]) => [l / 2, c * Math.cos((t * Math.PI) / 180), c * Math.sin((t * Math.PI) / 180)])
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}
/** Which of the colours people are fond of this one is. */
export const calledOf = (h: string): ColourId => COLOURS.reduce((a, b) => (farFrom(h, b.id) < farFrom(h, a.id) ? b : a)).id
/** Pink that went dark is no red: its own hue, as light as pink still is. All else as it is. */
export function rosy(h: string): string {
  if (calledOf(h) !== 'red') return h
  const [l, c] = lch(h)
  return hexOf([Math.max(0.68, l), Math.min(0.14, Math.max(0.09, c)), lch(COLOURS.find((q) => q.id === 'pink')!.hex)[2]])
}
/** Not a green among the browns: of one hue, where both have any. */
const ofHue = (h: string, id: ColourId): boolean => {
  const [a, b] = [lch(h), lch(COLOURS.find((c) => c.id === id)!.hex)]
  const off = Math.abs(((a[2] - b[2] + 540) % 360) - 180)
  return a[1] < 0.02 || b[1] < 0.03 || off < 45
}
/** The sets that have each of them, in which part and how near it is: looked for once. */
const HAVE = new Map<ColourId, { p: Palette; r: 'main' | 'second' | 'accent'; near: number }[]>()
function having(id: ColourId) {
  let l = HAVE.get(id)
  if (!l) {
    l = PALETTES.flatMap((p) => (['main', 'second', 'accent'] as const).filter((r) => calledOf(p[r]) === id && ofHue(p[r], id)).map((r) => ({ p, r, near: Math.exp(-farFrom(p[r], id) * 40) })))
    HAVE.set(id, l)
  }
  return l
}
/** A set with a colour one is fond of as its main one: a set that has it, of this mood if there is one. `all`: everything is of
 *  it, lighter and darker, with the set's one neutral. Not one as this skin is, when there is another. */
export function fondOf(d: Dice, mood: Mood, id: ColourId, all: boolean, skin = '#000000'): Palette {
  const set = palette(d, mood)
  const every = [{ p: { ...set, main: COLOURS.find((c) => c.id === id)!.hex }, r: 'main' as const, near: 1 }, ...having(id)]
  const seen = every.filter((q) => unlike(q.p[q.r], skin) > 0.12)
  const from = seen.length ? seen : every
  const has = d.of('fond').pick(from, from.map(({ p, r, near }) => (p.tags.includes(mood) ? 5 : 1) * (r === 'main' ? 2 : 1) * near)) // prettier-ignore
  const p = { ...has.p, main: has.p[has.r], ...(has.r === 'main' ? {} : { [has.r]: has.p.main }) }
  const dyed = jitter(p.main, d.of('fond main'), 0.7)
  const main = calledOf(dyed) === id ? dyed : p.main
  if (!all) return { ...p, main }
  // (yellow darkened is olive, near-black made lighter is blue, cream made darker is khaki: each keeps to what it is called)
  const [l, c, h] = lch(main)
  const up = l > 0.55 ? -1 : 1
  const still = id === 'black' || id === 'white' ? 0.35 : 0.85
  const as = (by: number) => hexOf([l + by * up, c * still, id === 'yellow' && up < 0 ? h - 60 * by : h])
  return { ...p, main, second: as(0.2), accent: as(0.1), neutral: shade(p.neutral, { c: 0.45 }), leather: hexOf([Math.min(l, 0.34), c * 0.6, h]), thread: p.neutral }
}
/** The colours a print is made of, on this ground: the pattern's, the third and the fourth, each seen on it. */
export function printed(ground: string, p: Palette, d: Dice, quiet: boolean, leafy: boolean): [second: string, third: string, fourth: string] {
  const dark = light(ground) < 0.6
  const from = (l: string[]) => l.filter((c) => unlike(c, ground) > 0.16)
  const all = from(quiet ? [p.neutral, p.second, p.main, p.leather] : [p.accent, p.main, p.second, p.neutral])
  let second = all.length ? d.of('second').pick(all, all.length > 2 ? [3, 2, ...all.slice(2).map(() => 1)] : undefined) : shade(ground, { l: dark ? 0.35 : -0.35 })
  second = apart(second, ground, quiet ? 0.14 : 0.18)
  const rest = [p.accent, p.neutral, p.main, p.second, p.thread].filter((c) => unlike(c, second) > 0.14 && unlike(c, ground) > 0.1)
  const third = rest.length ? d.of('third').pick(rest) : shade(second, { l: light(second) > 0.6 ? -0.25 : 0.25 })
  if (leafy) {
    const green = hexOf([dark ? 0.7 : 0.5, 0.075 + 0.03 * d.of('leaf')(), 118 + 24 * d.of('leaf hue')()])
    return [second, third, apart(green, ground, 0.16)]
  }
  const last = [p.leather, p.main, p.second, p.thread].filter((c) => unlike(c, second) > 0.12 && unlike(c, ground) > 0.12 && unlike(c, third) > 0.08)
  return [second, third, last.length ? d.of('fourth').pick(last) : shade(second, { l: -0.2 })]
}
