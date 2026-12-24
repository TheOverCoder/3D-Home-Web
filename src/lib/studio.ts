import { DataTexture, DataUtils, HalfFloatType, LinearFilter, MeshMatcapMaterial, RGBAFormat } from 'three'

// The light the marks that float over the world are drawn in (a bed's crop, the gear, a price's coin): a studio's, not
// the scene's. A key from the upper left, a warm floor under it, a fine highlight and a little shade round the edge, all
// by which way a face looks at the camera (a matcap): a mark reads as a solid thing, its light sliding over it as it
// turns, and it reads the same at noon, at night and in a tree's shade, where the scene's light would leave it dark. One
// material for all of them: one program, compiled as the farm opens.

const SIZE = 64

/** How bright the studio is on a face whose normal, seen from the camera, is (x, y, z): per colour. */
export function studioLight(x: number, y: number, z: number): [number, number, number] {
  const key = Math.max(0, x * -0.42 + y * 0.66 + z * 0.62)
  const half = Math.max(0, x * -0.24 + y * 0.38 + z * 0.89)
  const shine = 0.55 * Math.pow(half, 42)
  const floor = Math.max(0, -y) * 0.16
  const edge = 1 - 0.3 * Math.pow(1 - Math.max(0, z), 3)
  const lit = (0.52 + 0.95 * key) * edge
  return [lit + floor + shine, lit + floor * 0.8 + shine, lit + floor * 0.5 + shine]
}

function matcap(): DataTexture {
  const data = new Uint16Array(SIZE * SIZE * 4)
  for (let j = 0; j < SIZE; j++)
    for (let i = 0; i < SIZE; i++) {
      let x = ((i + 0.5) / SIZE) * 2 - 1
      let y = ((j + 0.5) / SIZE) * 2 - 1
      const r = Math.hypot(x, y)
      if (r > 1) {
        x /= r
        y /= r
      }
      const c = studioLight(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y)))
      const o = (j * SIZE + i) * 4
      for (let k = 0; k < 3; k++) data[o + k] = DataUtils.toHalfFloat(c[k])
      data[o + 3] = DataUtils.toHalfFloat(1)
    }
  const t = new DataTexture(data, SIZE, SIZE, RGBAFormat, HalfFloatType)
  t.minFilter = t.magFilter = LinearFilter
  t.needsUpdate = true
  return t
}

let material: MeshMatcapMaterial | undefined
/** The one material of the floating marks: its colours are the shape's own (times an instance's), its second colour where
 *  its pattern says, as the kit's materials have it (a strawberry's seeds); a shape with no pattern has only the first. */
export function studioMaterial() {
  if (material) return material
  material = new MeshMatcapMaterial({ matcap: matcap(), vertexColors: true, fog: false })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 color2;\nattribute float pattern;\nvarying vec3 vColor2;\nvarying float vPattern;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor2 = color2;\nvPattern = pattern;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vColor2;\nvarying float vPattern;')
      .replace(
        '#include <color_fragment>',
        'float studioEdge = fwidth( vPattern ) * 0.75 + 1e-4;\ndiffuseColor.rgb *= mix( vColor.rgb, vColor2, smoothstep( 0.5 - studioEdge, 0.5 + studioEdge, vPattern ) );',
      )
  }
  return material
}
