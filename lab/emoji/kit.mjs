// What every sticker wears, and the light every drawing may use. A drawing (`svg/<id>.svg`, 128 by 128) holds only the thing
// itself; here it gets a hair-thin line, a white die-cut edge, a shadow and a glow. The page draws with this very file while a
// hand moves a setting (`lab/engines/page/emoji.ts`), and `make.mjs` when the sheet is made, so both look the same.

/**
 * Every setting there is. The page shows a control for each row, by its kind, and nothing is written there: a new row here is
 * a new control. `usual`: the look that was approved. Lengths are in the drawing's units (128 across). `to`: whom it speaks to:
 * the picture of every sticker, the page that shows them, or the maker (what it goes by when it draws a new one).
 */
export const SETTINGS = [
  { id: 'outline', to: 'look', group: 'מסגרת', label: 'עובי הקו', kind: 'range', min: 0, max: 4, step: 0.05, usual: 1.15 },
  { id: 'outlineColor', to: 'look', group: 'מסגרת', label: 'צבע הקו', kind: 'colour', from: ['#120c10', '#3a2418', '#1d2b4a', '#5b2a4a', '#ffffff'], usual: '#120c10' },
  { id: 'white', to: 'look', group: 'מסגרת', label: 'קצה המדבקה', kind: 'range', min: 0, max: 10, step: 0.1, usual: 4.8 },
  { id: 'whiteColor', to: 'look', group: 'מסגרת', label: 'צבע הקצה', kind: 'colour', from: ['#ffffff', '#fff6e4', '#ffe9f0', '#e6f4ff', '#ffe27a'], usual: '#ffffff' },
  { id: 'shadow', to: 'look', group: 'צל', label: 'כוח הצל', kind: 'range', min: 0, max: 1, step: 0.01, usual: 0.38, as: '%' },
  { id: 'shadowFar', to: 'look', group: 'צל', label: 'מרחק הצל', kind: 'range', min: 0, max: 8, step: 0.1, usual: 2.6 },
  { id: 'shadowBlur', to: 'look', group: 'צל', label: 'רכות הצל', kind: 'range', min: 0, max: 8, step: 0.1, usual: 2.6 },
  { id: 'shadowNear', to: 'look', group: 'צל', label: 'צל צמוד', kind: 'range', min: 0, max: 1, step: 0.01, usual: 0.5, as: '%' },
  { id: 'shadowColor', to: 'look', group: 'צל', label: 'צבע הצל', kind: 'colour', from: ['#2a1c30', '#000000', '#1d3557', '#6b2f1a'], usual: '#2a1c30' },
  { id: 'glow', to: 'look', group: 'זוהר', label: 'כוח הזוהר', kind: 'range', min: 0, max: 1, step: 0.01, usual: 0, as: '%' },
  { id: 'glowSize', to: 'look', group: 'זוהר', label: 'גודל הזוהר', kind: 'range', min: 1, max: 10, step: 0.1, usual: 4 },
  { id: 'glowColor', to: 'look', group: 'זוהר', label: 'צבע הזוהר', kind: 'colour', from: ['#ffd84a', '#ffffff', '#ff8fc0', '#7ad7ff', '#8df0a0'], usual: '#ffd84a' },
  { id: 'gloss', to: 'art', group: 'אור וצבע', label: 'ברק', kind: 'range', min: 0, max: 1, step: 0.01, usual: 0.55, as: '%' },
  { id: 'shade', to: 'art', group: 'אור וצבע', label: 'עומק', kind: 'range', min: 0, max: 1, step: 0.01, usual: 0.62, as: '%' },
  { id: 'bounce', to: 'art', group: 'אור וצבע', label: 'חום מלמטה', kind: 'range', min: 0, max: 1, step: 0.01, usual: 0.35, as: '%' },
  { id: 'vivid', to: 'art', group: 'אור וצבע', label: 'צבעוניות', kind: 'range', min: 0, max: 2, step: 0.01, usual: 1, as: '%' },
  { id: 'bright', to: 'art', group: 'אור וצבע', label: 'בהירות', kind: 'range', min: 0.6, max: 1.4, step: 0.01, usual: 1, as: '%' },
  { id: 'show', to: 'page', group: 'בדף', label: 'אימוג׳י ליד מילים', kind: 'toggle', usual: true },
  { id: 'size', to: 'page', group: 'בדף', label: 'גודל ליד מילה', kind: 'range', min: 20, max: 44, step: 1, usual: 36 },
  { id: 'detail', to: 'maker', group: 'חוקי ציור', label: 'כמה פרטים', kind: 'choice', options: [['few', 'מעט'], ['some', 'בינוני'], ['many', 'הרבה']], usual: 'some' }, // prettier-ignore
  { id: 'body', to: 'maker', group: 'חוקי ציור', label: 'חלקי גוף מסביב', kind: 'choice', options: [['none', 'רק הדבר עצמו'], ['hint', 'רמז קטן אם חייבים']], usual: 'hint' }, // prettier-ignore
  { id: 'sparks', to: 'maker', group: 'חוקי ציור', label: 'ניצוצות', kind: 'choice', options: [['none', 'בלי'], ['shiny', 'רק למה שנוצץ'], ['all', 'לכולם']], usual: 'shiny' }, // prettier-ignore
  { id: 'mood', to: 'maker', group: 'חוקי ציור', label: 'צבעים', kind: 'choice', options: [['happy', 'שמחים וחזקים'], ['soft', 'רכים'], ['true', 'כמו במציאות']], usual: 'happy' }, // prettier-ignore
  { id: 'law', to: 'maker', group: 'חוקי ציור', label: 'חוק משלי', kind: 'text', most: 600, usual: '' },
]
export const USUAL = Object.fromEntries(SETTINGS.map((s) => [s.id, s.usual]))

/** The settings whole, out of what was kept: what is missing or is not one is as usual. */
export function settled(kept) {
  const ok = (s, v) => {
    if (s.kind === 'range') return typeof v === 'number' && Number.isFinite(v) ? Math.min(s.max, Math.max(s.min, v)) : s.usual
    if (s.kind === 'colour') return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : s.usual
    if (s.kind === 'toggle') return typeof v === 'boolean' ? v : s.usual
    if (s.kind === 'choice') return s.options.some(([id]) => id === v) ? v : s.usual
    return typeof v === 'string' ? v.slice(0, s.most) : s.usual
  }
  return Object.fromEntries(SETTINGS.map((s) => [s.id, ok(s, kept?.[s.id])]))
}
/** Only what the pictures are made by, as one word: two of the same word look the same. `to`: 'art' alone, or all of the look. */
export const lookKey = (style, to = ['look', 'art']) =>
  SETTINGS.filter((s) => to.includes(s.to))
    .map((s) => style[s.id])
    .join()

/** A filter's reach: the whole picture, so a blurred thin stroke is never cut or lost. */
const WHOLE = 'filterUnits="userSpaceOnUse" x="0" y="0" width="128" height="128" color-interpolation-filters="sRGB"'
const n = (x) => Number(x.toFixed(3))
/**
 * Makes a flat shape round, lit from above left: its own colour deeper along the bottom right, lighter along the top left,
 * and a thin warm bounce under it. `s` is how far the light reaches in.
 */
const puff = (id, s, { gloss, shade, bounce }) => `<filter id="${id}" ${WHOLE}>
  <feGaussianBlur in="SourceAlpha" stdDeviation="${s}" result="soft"/>
  <feOffset in="soft" dx="${n(-s * 0.8)}" dy="${n(-s * 1.1)}" result="up"/>
  <feColorMatrix in="SourceGraphic" values=".42 0 0 0 0  0 .3 0 0 0  0 0 .42 0 .03  0 0 0 ${shade} 0" result="deep"/>
  <feComposite in="deep" in2="up" operator="out" result="shade"/>
  <feOffset in="soft" dx="${n(s * 0.7)}" dy="${n(s * 0.9)}" result="down"/>
  <feColorMatrix in="SourceGraphic" values=".72 0 0 0 .34  0 .72 0 0 .32  0 0 .72 0 .28  0 0 0 ${gloss} 0" result="pale"/>
  <feComposite in="pale" in2="down" operator="out" result="lit"/>
  <feGaussianBlur in="SourceAlpha" stdDeviation="${n(s * 0.3)}" result="near"/>
  <feOffset in="near" dx="${n(-s * 0.15)}" dy="${n(-s * 0.35)}" result="nearUp"/>
  <feColorMatrix in="SourceGraphic" values=".8 0 0 0 .3  0 .8 0 0 .16  0 0 .8 0 .1  0 0 0 ${bounce} 0" result="warm"/>
  <feComposite in="warm" in2="nearUp" operator="out" result="under"/>
  <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="shade"/><feMergeNode in="lit"/><feMergeNode in="under"/></feMerge>
</filter>`
/** What a drawing may point at by id: `puff-s`, `puff`, `puff-l` (roundness, small to large) and `b1` to `b6` (soft edges). */
const light = (style) =>
  [puff('puff-s', 1.6, style), puff('puff', 3.4, style), puff('puff-l', 6, style), ...[0.5, 1, 2, 3, 4, 6].map((b, i) => `<filter id="b${i + 1}" ${WHOLE}><feGaussianBlur stdDeviation="${b}"/></filter>`)].join('') // prettier-ignore

/** How much smaller than its square a drawing is made, so that nothing round it is cut: the wider the edge, the smaller. */
const reach = (s) => s.outline + s.white + Math.max(s.shadow ? s.shadowFar + s.shadowBlur * 2 : 0, s.glow ? s.glowSize * 2 : 0)
export const roomFor = (style) => Math.min(1, Math.max(0.6, 0.95 - Math.max(-2, reach(style) - reach(USUAL)) / 64))

/**
 * A drawing as pictures to paint from: the thing in its light, and (where it has one) the paper it lies on. A drawing may hold
 * `<g id="ground">…</g>`: shapes that are only white paper (the inside of a necklace), so the sticker is one piece and not a ring.
 */
export function artOf(drawing, style, size) {
  let art = drawing.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
  let ground = ''
  art = art.replace(/<g id="ground">([\s\S]*?)<\/g>/, (_, shapes) => ((ground = shapes), ''))
  const room = roomFor(style)
  const fit = `transform="translate(${n(64 * (1 - room))} ${n(62.5 - 64 * room)}) scale(${n(room)})"`
  const b = style.bright
  const tone = `<filter id="tone" ${WHOLE}><feColorMatrix type="saturate" values="${style.vivid}"/><feComponentTransfer><feFuncR type="linear" slope="${b}"/><feFuncG type="linear" slope="${b}"/><feFuncB type="linear" slope="${b}"/></feComponentTransfer></filter>`
  const plain = style.vivid === 1 && b === 1
  const svg = (inside) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="${size}" height="${size}">${inside}</svg>`
  return {
    art: svg(`<defs>${light(style)}${plain ? '' : tone}</defs><g${plain ? '' : ' filter="url(#tone)"'}><g ${fit}>${art}</g></g>`),
    ground: ground && svg(`<g ${fit}>${ground}</g>`),
  }
}

// ── painting, in a page ──
const canvas = (size) => Object.assign(document.createElement('canvas'), { width: size, height: size })
/** the text of a picture, drawn; null for none */
export async function pictureOf(svg) {
  if (!svg) return null
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await img.decode()
  return img
}
/** What is in `from`, in one colour. */
function tinted(from, colour) {
  const c = canvas(from.width)
  const g = c.getContext('2d')
  g.drawImage(from, 0, 0)
  g.globalCompositeOperation = 'source-in'
  g.fillStyle = colour
  g.fillRect(0, 0, c.width, c.height)
  return c
}
/** What is in `from`, wider by `r` on every side and round at its corners: the shape laid again and again along a circle. */
function grown(from, r) {
  const c = canvas(from.width)
  const g = c.getContext('2d')
  g.drawImage(from, 0, 0)
  if (r <= 0) return c
  const steps = Math.min(56, Math.max(12, Math.round(r * 5)))
  for (let k = 0; k < steps; k++) g.drawImage(from, Math.cos((k / steps) * Math.PI * 2) * r, Math.sin((k / steps) * Math.PI * 2) * r)
  return c
}
/** The whole sticker, `size` points a side, from its two pictures. */
export function paint({ art, ground }, style, size) {
  const u = size / 128
  const shape = canvas(size)
  const g = shape.getContext('2d', { willReadFrequently: true })
  g.drawImage(art, 0, 0, size, size)
  // (a soft edge of the drawing is no part of its shape: the line goes round what is really there)
  const px = g.getImageData(0, 0, size, size)
  for (let k = 3; k < px.data.length; k += 4) px.data[k] = Math.max(0, Math.min(255, px.data[k] * 3 - 255))
  g.putImageData(px, 0, 0)
  const line = grown(shape, style.outline * u)
  const paper = tinted(grown(line, style.white * u), style.whiteColor)
  if (ground) {
    const under = canvas(size)
    under.getContext('2d').drawImage(ground, 0, 0, size, size)
    const p = paper.getContext('2d')
    p.globalCompositeOperation = 'destination-over'
    p.drawImage(tinted(under, style.whiteColor), 0, 0)
  }
  const out = canvas(size)
  const o = out.getContext('2d')
  const cast = (colour, strong, blur, down) => {
    if (!strong) return
    o.shadowColor = colour + Math.round(strong * 255).toString(16).padStart(2, '0') // prettier-ignore
    o.shadowBlur = blur * 2 * u
    o.shadowOffsetY = down * u
    o.drawImage(paper, 0, 0)
  }
  cast(style.glowColor, Math.min(1, style.glow * 1.6), style.glowSize, 0)
  cast(style.glowColor, Math.max(0, style.glow - 0.4), style.glowSize * 0.5, 0)
  cast(style.shadowColor, style.shadow, style.shadowBlur, style.shadowFar)
  cast(style.shadowColor, style.shadowNear, 0.9, 0.7)
  o.shadowColor = 'transparent'
  o.drawImage(paper, 0, 0)
  if (style.outline) o.drawImage(tinted(line, style.outlineColor), 0, 0)
  o.drawImage(art, 0, 0, size, size)
  return out
}
/** Every sticker on one sheet, `cell` points each, `cols` in a line. */
export async function sheetOf(drawings, style, { cell, cols }, resting = async () => {}) {
  const c = Object.assign(document.createElement('canvas'), { width: Math.min(cols, drawings.length) * cell, height: Math.ceil(drawings.length / cols) * cell })
  const g = Object.assign(c.getContext('2d'), { imageSmoothingQuality: 'high' })
  for (const [k, d] of drawings.entries()) {
    const { art, ground } = artOf(d, style, cell * 2)
    const one = paint({ art: await pictureOf(art), ground: await pictureOf(ground) }, style, cell * 2)
    g.drawImage(one, (k % cols) * cell, Math.floor(k / cols) * cell, cell, cell)
    await resting()
  }
  return c
}
