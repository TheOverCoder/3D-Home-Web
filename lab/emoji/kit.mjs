// The frame every sticker wears, and the light every drawing may use. A drawing (`svg/<id>.svg`, 128 by 128) holds only the
// thing itself; `sticker()` lays round it a hair-thin black line, a white die-cut edge and a soft shadow. Change a number
// here and all the stickers change together. Lengths are in the drawing's units (128 across).
export const FRAME = {
  room: 0.95, // the drawing is made this much smaller, so its white edge and shadow are never cut by the picture's side
  outline: 1.15, // the black line round the silhouette
  outlineColor: '#120c10',
  white: 4.8, // the white edge outside the line
  whiteColor: '#ffffff',
  // Two shadows: a tight one that draws the white edge on a white page, and a wide soft one that lifts the sticker.
  shadowTight: { dy: 0.7, blur: 0.9, color: '#2a1c30', opacity: 0.5 },
  shadowSoft: { dy: 2.6, blur: 2.6, color: '#2a1c30', opacity: 0.38 },
  gloss: { light: 0.55, shade: 0.62, bounce: 0.35 }, // how strong the light of the `puff` filters is
}

/** A filter's reach: the whole picture, so a blurred thin stroke is never cut or lost. */
const WHOLE = 'filterUnits="userSpaceOnUse" x="0" y="0" width="128" height="128" color-interpolation-filters="sRGB"'

const n = (x) => Number(x.toFixed(3))

/** Grows what is in `from` by `r` on every side, round at the corners: the shape laid again and again along a circle, then smoothed. */
function grow(from, r, result, steps) {
  const at = Array.from({ length: steps }, (_, i) => (i / steps) * Math.PI * 2)
  const moved = at.map((a, i) => `<feOffset in="${from}" dx="${n(Math.cos(a) * r)}" dy="${n(Math.sin(a) * r)}" result="${result}${i}"/>`)
  return `${moved.join('')}<feMerge result="${result}"><feMergeNode in="${from}"/>${at.map((_, i) => `<feMergeNode in="${result}${i}"/>`).join('')}</feMerge>
  <feGaussianBlur stdDeviation="${n(Math.min(r * 0.25, 0.9))}"/><feComponentTransfer result="${result}"><feFuncA type="linear" slope="${n(Math.min(r, 3.6))}" intercept="${n(0.5 - Math.min(r, 3.6) / 2)}"/></feComponentTransfer>`
}

/**
 * Makes a flat shape round, lit from above left: its own colour deeper along the bottom right, lighter along the top left,
 * and a thin warm bounce under it. `s` is how far the light reaches in.
 */
function puff(id, s) {
  const { light, shade, bounce } = FRAME.gloss
  return `<filter id="${id}" ${WHOLE}>
  <feGaussianBlur in="SourceAlpha" stdDeviation="${s}" result="soft"/>
  <feOffset in="soft" dx="${n(-s * 0.8)}" dy="${n(-s * 1.1)}" result="up"/>
  <feColorMatrix in="SourceGraphic" values=".42 0 0 0 0  0 .3 0 0 0  0 0 .42 0 .03  0 0 0 ${shade} 0" result="deep"/>
  <feComposite in="deep" in2="up" operator="out" result="shade"/>
  <feOffset in="soft" dx="${n(s * 0.7)}" dy="${n(s * 0.9)}" result="down"/>
  <feColorMatrix in="SourceGraphic" values=".72 0 0 0 .34  0 .72 0 0 .32  0 0 .72 0 .28  0 0 0 ${light} 0" result="pale"/>
  <feComposite in="pale" in2="down" operator="out" result="lit"/>
  <feGaussianBlur in="SourceAlpha" stdDeviation="${n(s * 0.3)}" result="near"/>
  <feOffset in="near" dx="${n(-s * 0.15)}" dy="${n(-s * 0.35)}" result="nearUp"/>
  <feColorMatrix in="SourceGraphic" values=".8 0 0 0 .3  0 .8 0 0 .16  0 0 .8 0 .1  0 0 0 ${bounce} 0" result="warm"/>
  <feComposite in="warm" in2="nearUp" operator="out" result="under"/>
  <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="shade"/><feMergeNode in="lit"/><feMergeNode in="under"/></feMerge>
</filter>`
}

/** What a drawing may point at by id: `puff-s`, `puff`, `puff-l` (roundness, small to large) and `b1` to `b6` (soft edges). */
const LIGHT = [puff('puff-s', 1.6), puff('puff', 3.4), puff('puff-l', 6), ...[0.5, 1, 2, 3, 4, 6].map((b, i) => `<filter id="b${i + 1}" ${WHOLE}><feGaussianBlur stdDeviation="${b}"/></filter>`)].join(
  '\n',
)

const drop = ({ dy, blur, color, opacity }, name) =>
  `<feGaussianBlur in="SourceAlpha" stdDeviation="${blur}"/><feOffset dy="${dy}" result="${name}a"/><feFlood flood-color="${color}" flood-opacity="${opacity}"/><feComposite in2="${name}a" operator="in" result="${name}"/>`

/**
 * The whole sticker as one SVG, from the text of a drawing. A drawing may hold `<g id="ground">…</g>`: shapes that are only
 * white paper (the inside of a necklace), so the sticker is one piece and not a ring.
 */
export function sticker(drawing) {
  let art = drawing.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
  let ground = ''
  art = art.replace(/<g id="ground">([\s\S]*?)<\/g>/, (_, shapes) => ((ground = shapes), ''))
  const fit = `transform="translate(${n(64 * (1 - FRAME.room))} ${n(62.5 - 64 * FRAME.room)}) scale(${FRAME.room})"`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="768" height="768"><defs>
${LIGHT}
<filter id="frame" ${WHOLE}>
  <feComponentTransfer in="SourceAlpha" result="shape"><feFuncA type="linear" slope="3" intercept="-1"/></feComponentTransfer>
  ${grow('shape', FRAME.outline, 'line', 16)}
  ${grow('line', FRAME.white, 'edge', 40)}
  <feFlood flood-color="${FRAME.whiteColor}"/><feComposite in2="edge" operator="in" result="white"/>
  <feFlood flood-color="${FRAME.outlineColor}"/><feComposite in2="line" operator="in" result="black"/>
  <feMerge><feMergeNode in="white"/><feMergeNode in="black"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>
<filter id="lift" ${WHOLE}>${drop(FRAME.shadowSoft, 'far')}${drop(FRAME.shadowTight, 'close')}<feMerge><feMergeNode in="far"/><feMergeNode in="close"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs><g filter="url(#lift)"><g fill="${FRAME.whiteColor}" ${fit}>${ground}</g><g filter="url(#frame)"><g ${fit}>${art}</g></g></g></svg>`
}
