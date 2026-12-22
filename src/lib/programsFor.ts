import { AgXToneMapping, WebGLRenderTarget, type WebGLRenderer } from 'three'

// A shader is compiled for where its picture goes: three.js makes one program for a material drawn straight to the
// screen (the screen's colours, the renderer's tone mapping) and another for the same material drawn into a buffer
// (linear colours, no tone mapping). The game's frames are drawn into the effects' buffer (src/scene/Effects.tsx), its
// films straight to the screen and tone-mapped as they are drawn (src/film). So whatever compiles shaders ahead of the
// frame that needs them (src/scene/Warmup.tsx, the particles, the films) does it through one of these two, with the
// renderer as that frame will have it: compiled any other way, the programs made are ones no frame uses, and the
// real ones are made in the first frame that draws them (a stall of seconds on a phone, measured: `?check`).

/** What of a renderer decides which program a material gets. */
type Drawing = Pick<WebGLRenderer, 'getRenderTarget' | 'setRenderTarget' | 'toneMapping'>

let buffer: WebGLRenderTarget | null = null

/** Runs `make` (a `compile` or `compileAsync`: what it compiles is decided before it returns) with the renderer as the
 *  game's frames have it: drawing into a buffer. */
export function forPlay<T>(gl: Drawing, make: () => T): T {
  const was = gl.getRenderTarget()
  gl.setRenderTarget((buffer ??= new WebGLRenderTarget(1, 1)))
  try {
    return make()
  } finally {
    gl.setRenderTarget(was)
  }
}

/** The same for a film's frames: straight to the screen, tone-mapped as they are drawn. */
export function forFilm<T>(gl: Drawing, make: () => T): T {
  const was = gl.getRenderTarget()
  const tone = gl.toneMapping
  gl.setRenderTarget(null)
  gl.toneMapping = AgXToneMapping
  try {
    return make()
  } finally {
    gl.toneMapping = tone
    gl.setRenderTarget(was)
  }
}
