// A formula made into a sticker, out of its text and nothing else: the `math` line of a law (`lab/physics/laws/*/law.json`) is read
// into parts, the parts are set the way physics is written, and the kit dresses them as every other sticker. One font, one design
// and one set of sizes for all of them: to change a formula is to change its text, and to change the design is to change `LOOK`.
//
// What the reader knows, and how it is set:
//   x²  x₁  xᵢ  r^2.3  r^(1/2.3)  r_cm   small figures, raised or lowered (both, where a letter has both)
//   a ÷ b                                one over the other; `/` stays a slash, as it is written
//   ½                                    a small one over two
//   √(…)                                 the sign with its roof over what it holds
//   ( ) ⌈ ⌉                              as tall as what stands between them
//   a = b ,  c = d                       two formulas: one line, or a line for each, whichever is larger
// Anything else is a letter, a number or a sign, and stands as it is.
import { litOf, paint, pictureOf, placed, boxOf, roomRound, WITHIN } from './kit.mjs'

/** The one design, in units of a sticker 128 high. `em`: how large the letters may be and how small they never are. */
export const LOOK = {
  font: "'DejaVu Sans'",
  weight: 700,
  high: 128,
  /** a sticker is as wide as it has to be, by steps, and never wider than `most` */
  step: 32,
  most: 544,
  em: { most: 43, least: 23 },
  /** between two lines, and between the picture and the formula (of a letter; units) */
  lead: 0.3,
  gap: 12,
  /** how high the law's own picture is beside its formula */
  picture: 82,
  /** the small figures: their size, how far up, how far down (of a letter) */
  small: 0.62,
  up: 0.4,
  down: 0.2,
  /** a space, and the wider one after a comma between two formulas (of a letter) */
  space: 0.24,
  apart: 0.6,
  /** what is a letter or a number, a sign between them, a bracket: each in its gloss, from above to below */
  ink: { name: ['#8fdcff', '#1f86f2', '#0d3fa6'], sign: ['#ffb27a', '#fb4b2c', '#b3122a'], mark: ['#b9a8ff', '#6a48e0', '#341c94'] },
}

// ── reading ──
const RAISED = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '−', '⁺': '+', ⁿ: 'n' }
const LOWERED = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', ᵢ: 'i', ⱼ: 'j', ₙ: 'n', ₓ: 'x' }
const CLOSE = { '(': ')', '⌈': '⌉' }
/** a division ends where one of these stands: what is over the line is the product before it, and under it the one after */
const LOOSE = new Set('=≤≥<>←:,+−∨∧')
const isName = (c) => /[\p{L}\p{M}\p{N}.′∞]/u.test(c) && !(c in RAISED) && !(c in LOWERED)

/**
 * The text read into parts: `{ is: 'text', of: 'name' | 'sign' | 'mark', s }`, `space`, `up` and `low` (small figures), `over`
 * (`top`, `under`), `root` and `group` (brackets). Each part that holds others holds them as a list; `as` keeps how it was
 * written, so the very text can be said again (`saidOf`).
 */
export function partsOf(text) {
  const all = Array.from(text.trim())
  let at = 0
  const run = (ok) => {
    let s = ''
    while (at < all.length && ok(all[at])) s += all[at++]
    return s
  }
  /** what stands between a bracket and its partner */
  const within = (open) => {
    at++
    const of = list(CLOSE[open])
    if (all[at] !== CLOSE[open]) throw new Error(`"${text}": ${open} is never closed`)
    at++
    return of
  }
  function list(until) {
    const out = []
    while (at < all.length && all[at] !== until) {
      const c = all[at]
      if (c === ' ') {
        // (two spaces and more: what stands between two formulas)
        out.push({ is: 'space', wide: run((x) => x === ' ').length > 1 })
      } else if (c in RAISED)
        out.push({
          is: 'up',
          as: '',
          of: [
            {
              is: 'text',
              of: 'name',
              s: Array.from(run((x) => x in RAISED))
                .map((x) => RAISED[x])
                .join(''),
            },
          ],
        })
      else if (c in LOWERED)
        out.push({
          is: 'low',
          as: '',
          of: [
            {
              is: 'text',
              of: 'name',
              s: Array.from(run((x) => x in LOWERED))
                .map((x) => LOWERED[x])
                .join(''),
            },
          ],
        })
      else if (c === '^' || c === '_') {
        at++
        const bracket = all[at] === '('
        const of = bracket ? within('(') : [{ is: 'text', of: 'name', s: run(isName) }]
        if (!bracket && !of[0].s) throw new Error(`"${text}": nothing after ${c}`)
        out.push({ is: c === '^' ? 'up' : 'low', as: bracket ? `${c}(` : c, of })
      } else if (c === '√') {
        at++
        const bracket = all[at] === '('
        out.push({ is: 'root', as: bracket ? '(' : '', of: bracket ? within('(') : [{ is: 'text', of: 'name', s: run(isName) }] })
      } else if (c === '½') {
        at++
        out.push({ is: 'over', as: '½', top: [{ is: 'text', of: 'name', s: '1' }], under: [{ is: 'text', of: 'name', s: '2' }] })
      } else if (c in CLOSE) out.push({ is: 'group', open: c, close: CLOSE[c], of: within(c) })
      else if (isName(c)) out.push({ is: 'text', of: 'name', s: run(isName) })
      else if (c === ')' || c === '⌉') throw new Error(`"${text}": ${c} was never opened`)
      else {
        at++
        out.push({ is: 'text', of: c === ',' || c === '|' ? 'mark' : 'sign', s: c })
      }
    }
    return divided(out)
  }
  return list()
}
const isSpace = (p) => p?.is === 'space'
const bare = (parts) => parts.slice(isSpace(parts[0]) ? 1 : 0, isSpace(parts.at(-1)) ? -1 : undefined)
/** `a ÷ b` in a line, made one over the other. Brackets round the whole of either are not needed there. */
function divided(parts) {
  const k = parts.findIndex((p) => p.is === 'text' && p.s === '÷')
  if (k < 0) return parts
  const ends = (p) => p.is === 'text' && LOOSE.has(p.s)
  let [from, to] = [k, k + 1]
  while (from > 0 && !ends(parts[from - 1])) from--
  while (to < parts.length && !ends(parts[to])) to++
  while (isSpace(parts[from])) from++
  while (isSpace(parts[to - 1])) to--
  const side = (l) => (l.length === 1 && l[0].is === 'group' && l[0].open === '(' ? { of: l[0].of, in: true } : { of: l, in: false })
  const [top, under] = [side(bare(parts.slice(from, k))), side(bare(parts.slice(k + 1, to)))]
  return [...parts.slice(0, from), { is: 'over', as: '÷', top: top.of, under: under.of, topIn: top.in, underIn: under.in }, ...divided(parts.slice(to))]
}
const marks = (of, as) =>
  Array.from(of)
    .map((c) => Object.entries(as).find(([, plain]) => plain === c)[0])
    .join('')
/** The parts said as the text they were read from (a space is one space): nothing of a formula is lost on the way. */
export const saidOf = (parts) =>
  parts
    .map((p) => {
      if (p.is === 'space') return ' '
      if (p.is === 'text') return p.s
      if (p.is === 'group') return p.open + saidOf(p.of) + p.close
      if (p.is === 'root') return `√${p.as}${saidOf(p.of)}${p.as && ')'}`
      if (p.is === 'over') {
        if (p.as === '½') return '½'
        const side = (of, inside) => (inside ? `(${saidOf(of)})` : saidOf(of))
        return `${side(p.top, p.topIn)} ÷ ${side(p.under, p.underIn)}`
      }
      if (p.as) return p.as + saidOf(p.of) + (p.as.endsWith('(') ? ')' : '')
      return marks(p.of[0].s, p.is === 'up' ? RAISED : LOWERED)
    })
    .join('')
/** Where a formula may be broken: after the comma between two of them, or else before a sign that joins two halves, the one nearest to its middle. */
export function linesOf(parts) {
  const is = (p, signs) => p.is === 'text' && signs.includes(p.s)
  const comma = parts.findIndex((p) => is(p, ','))
  if (comma > 0) return [bare(parts.slice(0, comma + 1)), bare(parts.slice(comma + 1))]
  const middle = saidOf(parts).length / 2
  const far = (k) => Math.abs(saidOf(parts.slice(0, k)).length - middle)
  const joins = parts.flatMap((p, k) => (k > 1 && is(p, '∨∧') ? [k] : [])).sort((a, b) => far(a) - far(b))
  return joins.length ? [bare(parts.slice(0, joins[0])), bare(parts.slice(joins[0]))] : [parts]
}
/** The same parts with every division back in one line, for a formula that would be too small to read otherwise. */
const flat = (parts) =>
  parts.flatMap((p) => {
    if (p.is !== 'over' || p.as === '½') return p.of && p.is !== 'text' ? [{ ...p, of: flat(p.of) }] : [p]
    const side = (of, inside) => (inside ? [{ is: 'group', open: '(', close: ')', of: flat(of) }] : flat(of))
    return [...side(p.top, p.topIn), { is: 'space' }, { is: 'text', of: 'sign', s: '÷' }, { is: 'space' }, ...side(p.under, p.underIn)]
  })

// ── setting ──
const n = (x) => Number(x.toFixed(2))
/** A box is so wide, so far above its line and below it (of a letter), and its `shapes` are told where its left end stands on the line. */
const put = (boxes) => {
  let w = 0
  const at = boxes.map((b) => ((w += b.w), w - b.w))
  return {
    w,
    last: at.at(-1) ?? 0,
    up: Math.max(...boxes.map((b) => b.up)),
    down: Math.max(...boxes.map((b) => b.down)),
    shapes: (x, y) => boxes.flatMap((b, k) => b.shapes(x + at[k], y)),
  }
}
/**
 * A line of parts as one box. Everything is counted in letters (1: as high as the font's square), `size` is how large these are
 * among them. `measure(text)`: how wide, how far up and how far down the text is in the font, at size 1.
 */
function setLine(parts, measure, size = 1) {
  const text = (s, of) => {
    const m = measure(s)
    return { w: m.w * size, up: m.up * size, down: m.down * size, shapes: (x, y) => [{ of, text: s, x, y, size }] }
  }
  const boxes = []
  parts.forEach((p, k) => {
    if (p.is === 'space') {
      const comma = (q) => q?.is === 'text' && q.s === ','
      // (a comma stands close to what it ends)
      const w = comma(parts[k + 1]) ? 0.04 : p.wide ? LOOK.apart : LOOK.space
      boxes.push({ w: w * size, up: 0, down: 0, shapes: () => [] })
    } else if (p.is === 'text') boxes.push(text(p.s, p.of))
    else if (p.is === 'up' || p.is === 'low') {
      const small = setLine(p.of, measure, size * LOOK.small)
      // (one over the other, where a letter has both)
      const low = p.is === 'up' && parts[k - 1]?.is === 'low' ? boxes.pop() : null
      // (after a tall bracket the small figure stands at its top, and not in its middle)
      const before = boxes.at(-1)?.up ?? 0
      const rise = p.is === 'low' ? LOOK.down * size : -Math.max(LOOK.up * size, before > 0.9 * size ? before - small.up * 0.55 : 0)
      boxes.push({
        w: Math.max(small.w, low?.w ?? 0) + 0.04 * size,
        up: Math.max(small.up - rise, low?.up ?? 0),
        down: Math.max(small.down + rise, low?.down ?? 0),
        shapes: (x, y) => [...(low?.shapes(x, y) ?? []), ...small.shapes(x, y + rise)],
      })
    } else if (p.is === 'over') {
      const half = p.as === '½'
      const [top, under] = [setLine(p.top, measure, size * (half ? LOOK.small : 0.86)), setLine(p.under, measure, size * (half ? LOOK.small : 0.86))]
      const [axis, bar, air, side] = [0.32 * size, (half ? 0.075 : 0.09) * size, (half ? 0.09 : 0.13) * size, 0.1 * size]
      const w = Math.max(top.w, under.w) + side * 1.4
      const [topAt, underAt] = [-(axis + bar / 2 + air + top.down), -(axis - bar / 2 - air - under.up)]
      boxes.push({
        w: w + side * 2,
        up: top.up - topAt,
        down: under.down + underAt,
        shapes: (x, y) => [
          ...top.shapes(x + side + (w - top.w) / 2, y + topAt),
          ...under.shapes(x + side + (w - under.w) / 2, y + underAt),
          { of: 'sign', bar: true, x: x + side, y: y - axis - bar / 2, w, h: bar },
        ],
      })
    } else if (p.is === 'root') {
      const held = setLine(p.of, measure, size)
      const [line, air, hook] = [0.1 * size, 0.1 * size, 0.56 * size]
      const [up, down] = [Math.max(held.up, 0.7 * size) + air + line, Math.max(held.down, 0.06 * size)]
      boxes.push({
        w: hook + held.w + 0.14 * size,
        up,
        down,
        shapes: (x, y) => {
          const [top, foot] = [y - up + line / 2, y + down - line / 2]
          const points = [[x + 0.06 * size, y - 0.3 * size], [x + 0.17 * size, y - 0.38 * size], [x + 0.3 * size, foot], [x + 0.48 * size, top], [x + hook + held.w + 0.08 * size, top]] // prettier-ignore
          return [{ of: 'sign', points, line }, ...held.shapes(x + hook, y)]
        },
      })
    } else {
      const held = setLine(p.of, measure, size)
      const [open, close] = [measure(p.open), measure(p.close)]
      // (a bracket is drawn taller than the font has it, where what it holds is)
      const tall = Math.max(1, (held.up + held.down) / size / (open.up + open.down))
      const drop = tall > 1 ? held.down - open.down * tall * size : 0
      const bracket = (s, m) => ({
        w: m.w * size,
        up: m.up * tall * size - drop,
        down: m.down * tall * size + drop,
        shapes: (x, y) => {
          if (tall === 1) return [{ of: 'mark', text: s, x, y, size }]
          // (drawn, and not the font's pulled long: its line stays as thick as that of its neighbours)
          const [top, foot] = [y + drop - m.up * tall * size, y + drop + m.down * tall * size]
          const [back, tip] = s === p.open ? [x + 0.14 * size, x + (m.w - 0.06) * size] : [x + (m.w - 0.14) * size, x + 0.06 * size]
          if (s === '(' || s === ')') return [{ of: 'mark', line: 0.13 * size, points: [[tip, top], [back, (top + foot) / 2], [tip, foot]], round: true }] // prettier-ignore
          return [{ of: 'mark', line: 0.13 * size, points: [[tip, top], [back, top], [back, foot]] }] // prettier-ignore
        },
      })
      boxes.push(put([bracket(p.open, open), held, bracket(p.close, close)]))
    }
  })
  return put(boxes)
}
/** One line under another, all from the same side, as one box that starts at 0. */
function setLines(lines, measure) {
  const boxes = lines.map((l) => setLine(l, measure))
  const w = Math.max(...boxes.map((b) => b.w))
  const h = boxes.reduce((sum, b) => sum + b.up + b.down, 0) + LOOK.lead * (boxes.length - 1)
  const shapes = []
  const papers = []
  let y = 0
  for (const b of boxes) {
    shapes.push(...b.shapes(0, y + b.up))
    // (as far as the last of them: after that there is nothing to fill)
    papers.push({ x: 0, y: y + b.up - 0.5, w: b.last, h: 0.4 })
    y += b.up + b.down + LOOK.lead
  }
  return { w, h, shapes, papers }
}
/** The room in a sticker for what is in it: inside the user's frame, whatever it is. */
function roomIn(style) {
  const { side, top, bottom } = roomRound(style)
  // (and a thin margin, the same for all)
  const more = 2 + (LOOK.high * (1 - WITHIN[style.back])) / 4
  return { side: side + more, top: top + more, h: LOOK.high - top - bottom - more * 2 }
}
/**
 * How a formula is set: in one line or in two, whichever lets its letters be larger, and how large they are (`em`, units). Throws
 * where a formula is too long to be read at all, so that nobody learns it from a picture.
 */
export function setOf(math, measure, style, pictured = true) {
  const parts = partsOf(math)
  const room = roomIn(style)
  const beside = pictured ? LOOK.picture + LOOK.gap : 0
  const wide = LOOK.most - room.side * 2 - beside
  const ways = (of) =>
    [[of], linesOf(of)].map((lines) => {
      const set = setLines(lines, measure)
      return { ...set, lines: lines.length, em: Math.min(LOOK.em.most, room.h / set.h, wide / set.w) }
    })
  const best = (of) => ways(of).reduce((a, b) => (b.em > a.em * 1.02 ? b : a))
  let set = best(parts)
  if (set.em < LOOK.em.least) set = best(flat(parts))
  if (set.em < LOOK.em.least) throw new Error(`"${math}" is too long for a sticker: its letters would be ${set.em.toFixed(1)} of 128, and ${LOOK.em.least} is the least that is read`)
  const need = room.side * 2 + beside + set.w * set.em
  return { ...set, room, beside, wide: Math.min(LOOK.most, Math.ceil(need / LOOK.step) * LOOK.step), need }
}

// ── drawing ──
const safe = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** The letters as shapes, and the white paper that fills what is left open between them. `x`, `y`: where the formula's corner is. */
function drawn(set, x, y) {
  const { em } = set
  const at = ([a, b]) => `${n(x + a * em)} ${n(y + b * em)}`
  const shapeOf = (s) => {
    if (s.bar) return `<rect x="${n(x + s.x * em)}" y="${n(y + s.y * em)}" width="${n(s.w * em)}" height="${n(s.h * em)}" rx="${n((s.h * em) / 2)}"/>`
    if (s.text) return `<text x="${n(x + s.x * em)}" y="${n(y + s.y * em)}" font-size="${n(s.size * em)}">${safe(s.text)}</text>`
    const [a, b, c] = s.points.map(at)
    return `<path d="${s.round ? `M${a}Q${b} ${c}` : `M${s.points.map(at).join('L')}`}" fill="none" stroke="url(#ink-${s.of})" stroke-width="${n(s.line * em)}" stroke-linejoin="round" stroke-linecap="round"/>`
  }
  const inks = Object.entries(LOOK.ink).map(([of, [light, middle, deep]]) => {
    // (the gloss goes down each letter by itself, so all of them are alike wherever they stand)
    const fill = `<linearGradient id="ink-${of}" x1="0" y1="0" x2="0" y2="1"><stop offset=".15" stop-color="${light}"/><stop offset=".5" stop-color="${middle}"/><stop offset=".85" stop-color="${deep}"/></linearGradient>`
    const shapes = set.shapes.filter((s) => s.of === of).map(shapeOf)
    return fill + `<g fill="url(#ink-${of})" filter="url(#puff-s)" font-family="${LOOK.font}" font-weight="${LOOK.weight}" direction="ltr">${shapes.join('')}</g>`
  })
  return {
    art: inks.join(''),
    ground: set.papers.map((b) => `<rect x="${n(x + b.x * em)}" y="${n(y + b.y * em)}" width="${n(b.w * em)}" height="${n(b.h * em)}"/>`).join(''),
  }
}
/** how wide and how high a text is in the font, at size 1; asked of a page, where the font is */
function measureIn() {
  const g = document.createElement('canvas').getContext('2d')
  g.font = `${LOOK.weight} 200px ${LOOK.font}`
  return (s) => {
    const m = g.measureText(s)
    return { w: m.width / 200, up: m.actualBoundingBoxAscent / 200, down: m.actualBoundingBoxDescent / 200 }
  }
}
/** The law's own drawing before its formula, and a neck of paper between the two, so that they are one sticker. */
async function pictured(drawing, left, middle) {
  const box = await boxOf(drawing)
  const k = Math.min(LOOK.picture / box.w, LOOK.picture / box.h)
  const { art, ground } = placed(drawing, { k, x: left + LOOK.picture / 2 - (box.x + box.w / 2) * k, y: middle - (box.y + box.h / 2) * k })
  return { art, ground: `${ground}<rect x="${n(left + LOOK.picture / 2)}" y="${n(middle - 5)}" width="${n(LOOK.picture / 2 + LOOK.gap)}" height="10"/>` }
}
/** The sticker of a formula, `size` points high, with the law's own drawing before it (null: a law that has none yet). Painted in a page. */
export async function formulaSticker(math, drawing, style, size) {
  const set = setOf(math, measureIn(), style, !!drawing)
  const { room } = set
  // (what the steps left over stands on both sides alike)
  const left = room.side + (set.wide - set.need) / 2
  const middle = room.top + room.h / 2
  const picture = drawing ? await pictured(drawing, left, middle) : { art: '', ground: '' }
  const letters = drawn(set, left + set.beside, middle - (set.h * set.em) / 2)
  const svg = litOf({ art: picture.art + letters.art, ground: picture.ground + letters.ground }, style, size, set.wide)
  const across = Math.round((size * set.wide) / LOOK.high)
  return { canvas: paint({ art: await pictureOf(svg.art), ground: await pictureOf(svg.ground) }, style, size, across), em: set.em, lines: set.lines }
}
