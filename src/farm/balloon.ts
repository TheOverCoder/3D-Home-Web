import { BufferAttribute, Color, ExtrudeGeometry, MeshBasicMaterial, Shape, type BufferGeometry } from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Parts } from '../lib/sculpt'

// The balloons over the farm's world: a buyer's words and order over their head (./Visitors.tsx), a bed's card over
// what grows in it (./BedCards.tsx). Each is a slab with a little thickness and a tail pointing down at what it belongs
// to, drawn as a crowd (one draw for every slab and one for every tail, however many: src/lib/sculpt/parts.ts), with its
// face a picture of its own in front. Unlit: what it says reads the same at noon and at night, like the interface it
// is. Its sides and back are the paper's darker tones, so it reads as a thing with depth under any light. The colours
// are the interface's (src/styles.css).

export const INK = '#3b2a1e'
export const INK_2 = '#6e5440'
export const PAPER = '#fff7e8'
export const LEAF = '#2c8540'
export const SUN = '#ffc93c'
export const WATER = '#2f7fd0'
const PAPER_3 = '#efdcbb'
const EDGE_SOFT = '#e6d2b0'

/** How thick a balloon is (m), and how far in front of it its face is. */
export const DEPTH = 0.05
export const FACE_OUT = DEPTH / 2 + 0.002

/** A slab of 1 × 1 m (scaled to each balloon's size as it is put), its corners rounded, `DEPTH` thick round z = 0. */
function slabGeometry(): BufferGeometry {
  const r = 0.22
  const s = new Shape()
  s.moveTo(-0.5 + r, -0.5)
  s.lineTo(0.5 - r, -0.5)
  s.quadraticCurveTo(0.5, -0.5, 0.5, -0.5 + r)
  s.lineTo(0.5, 0.5 - r)
  s.quadraticCurveTo(0.5, 0.5, 0.5 - r, 0.5)
  s.lineTo(-0.5 + r, 0.5)
  s.quadraticCurveTo(-0.5, 0.5, -0.5, 0.5 - r)
  s.lineTo(-0.5, -0.5 + r)
  s.quadraticCurveTo(-0.5, -0.5, -0.5 + r, -0.5)
  return coloured(new ExtrudeGeometry(s, { depth: DEPTH, bevelEnabled: false, curveSegments: 4 }))
}

/** The tail under a balloon: a wedge 1 m wide at the top, pointing down 1 m (scaled as it is put), as thick as the slab. */
function tailGeometry(): BufferGeometry {
  const s = new Shape()
  s.moveTo(-0.5, 0)
  s.lineTo(0.5, 0)
  s.lineTo(0, -1)
  s.lineTo(-0.5, 0)
  return coloured(new ExtrudeGeometry(s, { depth: DEPTH, bevelEnabled: false }))
}

/** Centred on z, and coloured by which way each face looks: the paper in front, its darker tones round the sides and
 *  behind. Its vertices joined where they agree (the crowd's far copies want an index). */
function coloured(g: ExtrudeGeometry): BufferGeometry {
  g.translate(0, 0, -DEPTH / 2)
  g.computeVertexNormals()
  const n = g.attributes.normal
  const colors = new Float32Array(n.count * 3)
  const front = new Color(PAPER)
  const side = new Color(PAPER_3)
  const back = new Color(EDGE_SOFT)
  for (let k = 0; k < n.count; k++) {
    const z = n.getZ(k)
    const c = z > 0.5 ? front : z < -0.5 ? back : side
    colors.set([c.r, c.g, c.b], k * 3)
  }
  g.setAttribute('color', new BufferAttribute(colors, 3))
  g.deleteAttribute('uv')
  const out = mergeVertices(g)
  g.dispose()
  out.computeBoundingBox()
  out.computeBoundingSphere()
  return out
}

let shared: { slab: BufferGeometry; tail: BufferGeometry; material: MeshBasicMaterial } | null = null

/** A crowd of balloons, up to `max` at once: `slab` and `tail`. */
export function balloonParts(max: number, name: string) {
  shared ??= { slab: slabGeometry(), tail: tailGeometry(), material: new MeshBasicMaterial({ vertexColors: true, fog: false }) }
  return new Parts({ slab: { geometry: shared.slab, max, material: shared.material }, tail: { geometry: shared.tail, max, material: shared.material } }, name)
}

/** The rounded box of a face on a canvas: its corners as round as the slab's (0.22 of its shorter side). */
export function roundedPath(c: CanvasRenderingContext2D, w: number, h: number) {
  const r = 0.22 * Math.min(w, h)
  c.beginPath()
  c.moveTo(r, 0)
  c.arcTo(w, 0, w, h, r)
  c.arcTo(w, h, 0, h, r)
  c.arcTo(0, h, 0, 0, r)
  c.arcTo(0, 0, w, 0, r)
  c.closePath()
}

/** Words cut into lines of at most `width` pixels, at most `most` lines (the last cut short with an ellipsis). */
export function wrapWords(c: Pick<CanvasRenderingContext2D, 'measureText'>, text: string, width: number, most = 2): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word
    if (line && c.measureText(next).width > width) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  if (lines.length <= most) return lines
  const kept = lines.slice(0, most)
  let last = kept[most - 1]
  while (last.length > 1 && c.measureText(`${last}…`).width > width) last = last.slice(0, -1)
  kept[most - 1] = `${last.trimEnd()}…`
  return kept
}

/** The interface's fonts, loaded once for the faces' canvases (a face is drawn again when they come). */
let fonts: Promise<unknown> | null = null
export function facesFonts(): Promise<unknown> {
  fonts ??=
    typeof document === 'undefined' || !document.fonts
      ? Promise.resolve()
      : Promise.all([document.fonts.load('900 54px "Nunito Variable"'), document.fonts.load('800 40px "Nunito Variable"'), document.fonts.load('600 30px "Fredoka Variable"')]).catch(() => {})
  return fonts
}
