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
  { id: 'outlineColor', to: 'look', group: 'מסגרת', label: 'צבע הקו', kind: 'colour', from: ['#000000', '#120c10', '#3a2418', '#5b2a4a', '#7a1f2b', '#1d2b4a', '#1f4a7a', '#1d4d3a', '#6b6b76', '#ffffff'], usual: '#120c10' }, // prettier-ignore
  { id: 'white', to: 'look', group: 'מסגרת', label: 'קצה המדבקה', kind: 'range', min: 0, max: 10, step: 0.1, usual: 4.8 },
  { id: 'whiteColor', to: 'look', group: 'מסגרת', label: 'צבע הקצה', kind: 'colour', from: ['#ffffff', '#fff6e4', '#ffe27a', '#ffc9a3', '#ffb3c7', '#dcc8ff', '#bfe0ff', '#bff0d0', '#d9dde3', '#1c2421'], usual: '#ffffff' }, // prettier-ignore
  { id: 'rim', to: 'look', group: 'מסגרת', label: 'קו חיצוני', kind: 'range', min: 0, max: 3, step: 0.05, usual: 0 },
  { id: 'rimColor', to: 'look', group: 'מסגרת', label: 'צבע הקו החיצוני', kind: 'colour', from: ['#000000', '#120c10', '#3a2418', '#5b2a4a', '#7a1f2b', '#1d2b4a', '#1f4a7a', '#1d4d3a', '#b9bec6', '#ffffff'], usual: '#b9bec6' }, // prettier-ignore
  { id: 'back', to: 'look', group: 'מסגרת', label: 'צורת הרקע', kind: 'choice', options: [['none', 'בלי'], ['circle', 'עיגול'], ['square', 'ריבוע מעוגל']], usual: 'none' }, // prettier-ignore
  { id: 'backColor', to: 'look', group: 'מסגרת', label: 'צבע הרקע', kind: 'colour', from: ['#ffffff', '#fff1d6', '#ffe27a', '#ffc9a3', '#ffb3c7', '#dcc8ff', '#bfe0ff', '#a9d0c4', '#d9dde3', '#28332f'], usual: '#fff1d6' }, // prettier-ignore
  { id: 'shadow', to: 'look', group: 'צל', label: 'כוח הצל', kind: 'range', min: 0, max: 1, step: 0.01, usual: 0.38, as: '%' },
  { id: 'shadowFar', to: 'look', group: 'צל', label: 'מרחק הצל', kind: 'range', min: 0, max: 8, step: 0.1, usual: 2.6 },
  { id: 'shadowBlur', to: 'look', group: 'צל', label: 'רכות הצל', kind: 'range', min: 0, max: 8, step: 0.1, usual: 2.6 },
  { id: 'shadowNear', to: 'look', group: 'צל', label: 'צל צמוד', kind: 'range', min: 0, max: 1, step: 0.01, usual: 0.5, as: '%' },
  { id: 'shadowColor', to: 'look', group: 'צל', label: 'צבע הצל', kind: 'colour', from: ['#000000', '#2a1c30', '#3a2418', '#6b2f1a', '#7a1f2b', '#5b2a7a', '#1d3557', '#1f5a8a', '#1d4d3a', '#6b6b76'], usual: '#2a1c30' }, // prettier-ignore
  { id: 'glow', to: 'look', group: 'זוהר', label: 'כוח הזוהר', kind: 'range', min: 0, max: 1, step: 0.01, usual: 0, as: '%' },
  { id: 'glowSize', to: 'look', group: 'זוהר', label: 'גודל הזוהר', kind: 'range', min: 1, max: 10, step: 0.1, usual: 4 },
  { id: 'glowColor', to: 'look', group: 'זוהר', label: 'צבע הזוהר', kind: 'colour', from: ['#ffffff', '#ffd84a', '#ffab4a', '#ff7a5c', '#ff8fc0', '#c79bff', '#7ab0ff', '#6fe3ff', '#8df0a0', '#d8f05a'], usual: '#ffd84a' }, // prettier-ignore
  { id: 'gloss', to: 'art', group: 'אור וצבע', label: 'ברק', kind: 'range', min: 0, max: 1, step: 0.01, usual: 0.55, as: '%' },
  { id: 'shade', to: 'art', group: 'אור וצבע', label: 'עומק', kind: 'range', min: 0, max: 1, step: 0.01, usual: 0.62, as: '%' },
  { id: 'bounce', to: 'art', group: 'אור וצבע', label: 'חום מלמטה', kind: 'range', min: 0, max: 1, step: 0.01, usual: 0.35, as: '%' },
  { id: 'vivid', to: 'art', group: 'אור וצבע', label: 'צבעוניות', kind: 'range', min: 0, max: 2, step: 0.01, usual: 1, as: '%' },
  { id: 'bright', to: 'art', group: 'אור וצבע', label: 'בהירות', kind: 'range', min: 0.6, max: 1.4, step: 0.01, usual: 1, as: '%' },
  { id: 'contrast', to: 'art', group: 'אור וצבע', label: 'ניגודיות', kind: 'range', min: 0.6, max: 1.6, step: 0.01, usual: 1, as: '%' },
  { id: 'show', to: 'page', group: 'בדף', label: 'אימוג׳י ליד מילים', kind: 'toggle', usual: true },
  { id: 'size', to: 'page', group: 'בדף', label: 'גודל ליד מילה', kind: 'range', min: 20, max: 44, step: 1, usual: 36 },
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

/** How far round the square of 128 a drawing may go: whatever it holds is found, and set in its frame. */
const OUT = 32
/** A filter's reach: the whole picture (`wide` units across, a formula is wider than it is high), so a blurred thin stroke is never cut or lost. */
const whole = (wide) => `filterUnits="userSpaceOnUse" x="${-OUT}" y="${-OUT}" width="${wide + OUT * 2}" height="${128 + OUT * 2}" color-interpolation-filters="sRGB"`
const n = (x) => Number(x.toFixed(3))
/**
 * Makes a flat shape round, lit from above left: its own colour deeper along the bottom right, lighter along the top left,
 * and a thin warm bounce under it. `s` is how far the light reaches in.
 */
const puff = (id, s, { gloss, shade, bounce }, wide) => `<filter id="${id}" ${whole(wide)}>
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
const light = (style, wide = 128) =>
  [puff('puff-s', 1.6, style, wide), puff('puff', 3.4, style, wide), puff('puff-l', 6, style, wide), ...[0.5, 1, 2, 3, 4, 6].map((b, i) => `<filter id="b${i + 1}" ${whole(wide)}><feGaussianBlur stdDeviation="${b}"/></filter>`)].join('') // prettier-ignore

/** The room the user's frame takes round a drawing, on each side (units): the edges, and as far as a shadow or a glow is seen. */
export function roomRound(s) {
  const edge = s.outline + s.white + s.rim
  const glow = s.glow ? s.glowSize * 1.8 : 0
  const cast = s.shadow ? s.shadowBlur * 1.7 : 0
  const side = edge + Math.max(glow, cast, s.shadowNear ? 1.5 : 0)
  return { side, top: edge + Math.max(glow, cast - s.shadowFar, 0), bottom: edge + Math.max(glow, cast + (s.shadow ? s.shadowFar : 0), s.shadowNear ? 2.2 : 0) }
}
/** how much of its backdrop a sticker takes, where there is one */
export const WITHIN = { none: 1, circle: 0.76, square: 0.86 }
/**
 * Where a drawing is put, whatever its size and place: as large as the frame leaves room for, in the middle of it. `box`: where it
 * really is (boxOf). So a drawing says nothing of its frame, and any frame fits any drawing.
 */
export function fitOf(box, style) {
  const { side, top, bottom } = roomRound(style)
  const in_ = 128 * WITHIN[style.back]
  const [w, h] = [Math.max(40, in_ - side * 2), Math.max(40, in_ - top - bottom)]
  const k = Math.min(w / box.w, h / box.h)
  // (the frame's own room is not the same above and below)
  const drop = (top - bottom) / 2
  return { k, x: 64 - (box.x + box.w / 2) * k, y: 64 + drop - (box.y + box.h / 2) * k }
}

/** What is inside a drawing's file, and the paper it lies on, where it has one: `<g id="ground">…</g>`, white shapes only (the inside of a necklace), so the sticker is one piece and not a ring. */
function partsOf(drawing) {
  let ground = ''
  const art = drawing
    .replace(/^[\s\S]*?<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    .replace(/<g id="ground">([\s\S]*?)<\/g>/, (_, shapes) => ((ground = shapes), ''))
  return { art, ground }
}
const svgOf = (inside, size, view = '0 0 128 128', across = size) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="${across}" height="${size}">${inside}</svg>`
/** Shapes already in their place, in the light and the colours of the settings: `size` points high, and as wide as `wide` units of 128. */
export function litOf({ art, ground }, style, size, wide = 128) {
  const { bright: b, contrast: c } = style
  const line = `type="linear" slope="${n(b * c)}" intercept="${n(0.5 * (1 - c))}"`
  const tone = `<filter id="tone" ${whole(wide)}><feColorMatrix type="saturate" values="${style.vivid}"/><feComponentTransfer><feFuncR ${line}/><feFuncG ${line}/><feFuncB ${line}/></feComponentTransfer></filter>`
  const plain = style.vivid === 1 && b === 1 && c === 1
  const [view, across] = [`0 0 ${wide} 128`, Math.round((size * wide) / 128)]
  return {
    art: svgOf(`<defs>${light(style, wide)}${plain ? '' : tone}</defs><g${plain ? '' : ' filter="url(#tone)"'}>${art}</g>`, size, view, across),
    ground: ground && svgOf(ground, size, view, across),
  }
}
/** A drawing, moved and sized by `fit`, as the shapes of a larger picture. */
export function placed(drawing, { k, x, y }) {
  const { art, ground } = partsOf(drawing)
  const g = (shapes) => shapes && `<g transform="translate(${n(x)} ${n(y)}) scale(${n(k)})">${shapes}</g>`
  return { art: g(art), ground: g(ground) }
}
/** A drawing as pictures to paint from: the thing in its light, and (where it has one) its paper. */
export const artOf = (drawing, style, size, box) => litOf(placed(drawing, fitOf(box, style)), style, size)

// ── painting, in a page ──
const canvas = (width, height = width) => Object.assign(document.createElement('canvas'), { width, height })
/** the text of a picture, drawn; null for none */
export async function pictureOf(svg) {
  if (!svg) return null
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await img.decode()
  return img
}
const boxes = new Map()
/** Where a drawing really is, in its own units: looked for in its picture, once. What is almost clear is not of it. */
export function boxOf(drawing) {
  if (!boxes.has(drawing)) boxes.set(drawing, look(drawing))
  return boxes.get(drawing)
}
async function look(drawing) {
  const [side, view] = [192, 128 + OUT * 2]
  const { art, ground } = partsOf(drawing)
  const c = canvas(side)
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(await pictureOf(svgOf(`<defs>${light(USUAL)}</defs>${ground}${art}`, side, `${-OUT} ${-OUT} ${view} ${view}`)), 0, 0)
  const { data } = g.getImageData(0, 0, side, side)
  let [x0, y0, x1, y1] = [side, side, -1, -1]
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) if (data[(y * side + x) * 4 + 3] > 110) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]
  if (x1 < 0) return { x: 0, y: 0, w: 128, h: 128 }
  const u = view / side
  return { x: x0 * u - OUT, y: y0 * u - OUT, w: (x1 - x0 + 1) * u, h: (y1 - y0 + 1) * u }
}
/** What is in `from`, in one colour. */
function tinted(from, colour) {
  const c = canvas(from.width, from.height)
  const g = c.getContext('2d')
  g.drawImage(from, 0, 0)
  g.globalCompositeOperation = 'source-in'
  g.fillStyle = colour
  g.fillRect(0, 0, c.width, c.height)
  return c
}
/** What is in `from`, wider by `r` on every side and round at its corners: the shape laid again and again along a circle. */
function grown(from, r) {
  const c = canvas(from.width, from.height)
  const g = c.getContext('2d')
  g.drawImage(from, 0, 0)
  if (r <= 0) return c
  const steps = Math.min(56, Math.max(12, Math.round(r * 5)))
  for (let k = 0; k < steps; k++) g.drawImage(from, Math.cos((k / steps) * Math.PI * 2) * r, Math.sin((k / steps) * Math.PI * 2) * r)
  return c
}
/** so near the side of the square (units) a shadow begins to go out */
const EDGE = 9
/** The whole sticker from its two pictures: `size` points high, and as wide (a formula: `across`). */
export function paint({ art, ground }, style, size, across = size) {
  const u = size / 128
  const shape = canvas(across, size)
  const g = shape.getContext('2d', { willReadFrequently: true })
  g.drawImage(art, 0, 0, across, size)
  // (a soft edge of the drawing is no part of its shape: the line goes round what is really there)
  const px = g.getImageData(0, 0, across, size)
  for (let k = 3; k < px.data.length; k += 4) px.data[k] = Math.max(0, Math.min(255, px.data[k] * 3 - 255))
  g.putImageData(px, 0, 0)
  const line = grown(shape, style.outline * u)
  const whole = grown(line, style.white * u)
  const paper = tinted(whole, style.whiteColor)
  if (ground) {
    const its = canvas(across, size)
    its.getContext('2d').drawImage(ground, 0, 0, across, size)
    const p = paper.getContext('2d')
    p.globalCompositeOperation = 'destination-over'
    p.drawImage(tinted(its, style.whiteColor), 0, 0)
  }
  // (a thin line round the edge too: a white edge is then seen on a white page)
  const rim = style.rim ? tinted(grown(whole, style.rim * u), style.rimColor) : null
  const out = canvas(across, size)
  const o = out.getContext('2d')
  if (style.back !== 'none') {
    o.fillStyle = style.backColor
    o.beginPath()
    // (a circle, for what is wider than it is high, is round at both its ends)
    o.roundRect(u, u, across - 2 * u, size - 2 * u, style.back === 'circle' ? size / 2 - u : size * 0.24)
    o.fill()
  }
  const under = canvas(across, size)
  const s = under.getContext('2d')
  const cast = (colour, strong, blur, down) => {
    if (!strong) return
    s.shadowColor = colour + Math.round(strong * 255).toString(16).padStart(2, '0') // prettier-ignore
    s.shadowBlur = blur * 2 * u
    s.shadowOffsetY = down * u
    s.drawImage(rim ?? paper, 0, 0)
  }
  cast(style.glowColor, Math.min(1, style.glow * 1.6), style.glowSize, 0)
  cast(style.glowColor, Math.max(0, style.glow - 0.4), style.glowSize * 0.5, 0)
  cast(style.shadowColor, style.shadow, style.shadowBlur, style.shadowFar)
  cast(style.shadowColor, style.shadowNear, 0.9, 0.7)
  // (what is left of them at the side of the square goes out softly, and is never cut)
  s.shadowColor = 'transparent'
  s.globalCompositeOperation = 'destination-in'
  for (const [x, y] of [
    [across, 0],
    [0, size],
  ]) {
    const edge = (EDGE * u) / (x + y)
    const fade = s.createLinearGradient(0, 0, x, y)
    for (const [at, a] of [
      [0, 0],
      [edge, 1],
      [1 - edge, 1],
      [1, 0],
    ])
      fade.addColorStop(at, `rgba(0,0,0,${a})`)
    s.fillStyle = fade
    s.fillRect(0, 0, across, size)
  }
  o.drawImage(under, 0, 0)
  if (rim) o.drawImage(rim, 0, 0)
  o.drawImage(paper, 0, 0)
  if (style.outline) o.drawImage(tinted(line, style.outlineColor), 0, 0)
  o.drawImage(art, 0, 0, across, size)
  return out
}
/** One sticker, whole: a drawing in the user's frame. */
export async function stickerOf(drawing, style, size) {
  const { art, ground } = artOf(drawing, style, size, await boxOf(drawing))
  return paint({ art: await pictureOf(art), ground: await pictureOf(ground) }, style, size)
}
/** Every sticker on one sheet, `cell` points each, `cols` in a line. */
export async function sheetOf(drawings, style, { cell, cols }, resting = async () => {}) {
  const c = Object.assign(document.createElement('canvas'), { width: Math.min(cols, drawings.length) * cell, height: Math.ceil(drawings.length / cols) * cell })
  const g = Object.assign(c.getContext('2d'), { imageSmoothingQuality: 'high' })
  for (const [k, d] of drawings.entries()) {
    g.drawImage(await stickerOf(d, style, cell * 2), (k % cols) * cell, Math.floor(k / cols) * cell, cell, cell)
    await resting()
  }
  return c
}
