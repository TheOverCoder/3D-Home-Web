import { describe, expect, it } from 'vitest'
import { AgXToneMapping, NoToneMapping, WebGLRenderTarget, type ToneMapping } from 'three'
import { forFilm, forPlay } from './programsFor'

// Shaders compiled ahead are compiled with the renderer as the frame that will use them has it (./programsFor.ts):
// into a buffer for the game's frames, to the screen and tone-mapped for a film's; and the renderer is left as it was,
// whatever the compile did.

function renderer(target: WebGLRenderTarget | null = null) {
  const gl = {
    target,
    toneMapping: NoToneMapping as ToneMapping,
    getRenderTarget: () => gl.target,
    setRenderTarget: (t: unknown) => void (gl.target = t as WebGLRenderTarget | null),
  }
  return gl
}

describe('compiling shaders for the frame that will use them', () => {
  it("the game's frames: compiled as into a buffer, the renderer put back", () => {
    const gl = renderer()
    const seen = forPlay(gl, () => ({ target: gl.target, tone: gl.toneMapping }))
    expect(seen.target).toBeInstanceOf(WebGLRenderTarget)
    expect(seen.tone).toBe(NoToneMapping)
    expect(gl.target).toBeNull()
    // the same buffer every time, and a renderer that was drawing into one of its own goes back to it
    const own = new WebGLRenderTarget(2, 2)
    const busy = renderer(own)
    expect(forPlay(busy, () => busy.target)).toBe(seen.target)
    expect(busy.target).toBe(own)
  })

  it("a film's frames: compiled as to the screen and tone-mapped, the renderer put back", () => {
    const own = new WebGLRenderTarget(2, 2)
    const gl = renderer(own)
    const seen = forFilm(gl, () => ({ target: gl.target, tone: gl.toneMapping }))
    expect(seen).toEqual({ target: null, tone: AgXToneMapping })
    expect(gl.target).toBe(own)
    expect(gl.toneMapping).toBe(NoToneMapping)
  })

  it('put back even when the compile throws', () => {
    const gl = renderer()
    expect(() =>
      forPlay(gl, () => {
        throw new Error('lost')
      }),
    ).toThrow('lost')
    expect(gl.target).toBeNull()
    expect(() =>
      forFilm(gl, () => {
        throw new Error('lost')
      }),
    ).toThrow('lost')
    expect(gl.toneMapping).toBe(NoToneMapping)
  })
})
