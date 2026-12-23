import { describe, expect, it } from 'vitest'
import { AgXToneMapping, BoxGeometry, Mesh, MeshBasicMaterial, NoToneMapping, Object3D, PerspectiveCamera, Scene, WebGLRenderTarget, type Material, type ToneMapping } from 'three'
import { compileGently, forFilm, forPlay, frameNow } from './programsFor'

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

// A set made in play (`compileGently`): a renderer that makes a program for each material it has not met, as three's
// does, and notes what it was handed in each call and how the scene stood meanwhile.
function maker(ready = () => true) {
  const met = new Set<unknown>()
  const calls: { made: number; target: unknown; flipped: boolean; pending: number }[] = []
  const state = { flipped: false, lost: false }
  const gl = Object.assign(renderer(), {
    info: { programs: [] as { isReady: () => boolean }[] },
    getContext: () => ({ isContextLost: () => state.lost }) as unknown as WebGL2RenderingContext,
    compile: (some: Object3D) => {
      const before = gl.info.programs.length
      const pending = gl.info.programs.filter((p) => !p.isReady()).length
      some.traverse((o) => {
        const m = (o as Mesh).material
        if (met.has(m)) return
        met.add(m)
        gl.info.programs.push({ isReady: ready })
      })
      calls.push({ made: gl.info.programs.length - before, target: gl.target, flipped: state.flipped, pending })
      return new Set<Material>()
    },
  })
  const flip = () => {
    state.flipped = true
    return () => void (state.flipped = false)
  }
  return { gl: gl as unknown as Parameters<typeof compileGently>[0] & typeof gl, calls, state, flip }
}
const things = (n: number) => {
  const scene = new Scene()
  const box = new BoxGeometry()
  const meshes = Array.from({ length: n }, () => new Mesh(box, new MeshBasicMaterial()))
  scene.add(...meshes)
  return { scene, meshes, box }
}
const camera = new PerspectiveCamera()

describe('how fast this device draws', () => {
  const gaps = (...ms: number[]) => {
    let i = 0
    return { gap: async () => ms[Math.min(i++, ms.length - 1)], asked: () => i }
  }
  it('one long frame, the change\'s own, does not make a strong phone a slow one', async () => {
    expect(await frameNow(gaps(260, 17).gap)).toBe(17)
    expect(await frameNow(gaps(1200, 140, 22).gap)).toBe(22)
  })
  it('a fast frame settles it at once; a device slow in every frame is slow; a hidden page too', async () => {
    const fast = gaps(8, 500)
    expect(await frameNow(fast.gap)).toBe(16)
    expect(fast.asked()).toBe(1)
    expect(await frameNow(gaps(240, 180, 210).gap)).toBe(180)
    expect(await frameNow(gaps(Infinity).gap)).toBe(Infinity)
  })
})

describe('a set of programs made in play', () => {
  it('a program at a time, each call with the other lights there and into a buffer, the scene put back after it', async () => {
    const { scene } = things(5)
    const { gl, calls, state, flip } = maker()
    await compileGently(gl, scene, camera, flip)
    expect(gl.info.programs).toHaveLength(5)
    expect(calls.filter((c) => c.made > 0).map((c) => c.made)).toEqual([1, 1, 1, 1, 1])
    expect(calls.every((c) => c.flipped && c.target instanceof WebGLRenderTarget)).toBe(true)
    expect(state.flipped).toBe(false)
    expect(gl.target).toBeNull()
  })

  it('the next is begun only when the last is made', async () => {
    const { scene } = things(3)
    let at = 0
    const { gl, calls, flip } = maker(() => performance.now() >= at)
    // (each program takes forty milliseconds to be made, from the moment it is begun)
    const compile = gl.compile
    gl.compile = (some: Object3D) => {
      const made = compile(some)
      at = performance.now() + 40
      return made
    }
    await compileGently(gl, scene, camera, flip)
    expect(gl.info.programs).toHaveLength(3)
    expect(calls.map((c) => c.pending)).toEqual([0, 0, 0])
  })

  it('things alike are asked once; what left the scene meanwhile is passed over; a stop ends it', async () => {
    // two meshes of one material and one shape: one of them is handed over
    const shared = things(1)
    shared.scene.add(new Mesh(shared.box, shared.meshes[0].material))
    const one = maker()
    let handed = 0
    const compile = one.gl.compile
    one.gl.compile = (some: Object3D) => {
      some.traverse(() => handed++)
      return compile(some)
    }
    await compileGently(one.gl, shared.scene, camera, one.flip)
    expect(handed).toBe(1)

    // taken out after the first program: nothing is made for it
    const { scene, meshes } = things(3)
    const two = maker()
    const first = two.gl.compile
    two.gl.compile = (some: Object3D) => {
      const made = first(some)
      scene.remove(meshes[2])
      return made
    }
    await compileGently(two.gl, scene, camera, two.flip)
    expect(two.gl.info.programs).toHaveLength(2)

    // no longer wanted after the first: the rest is left
    const three = maker()
    await compileGently(three.gl, things(4).scene, camera, three.flip, () => three.gl.info.programs.length >= 1)
    expect(three.gl.info.programs).toHaveLength(1)
  })

  it('a compile that throws is not the end of the set, and the scene is still put back', async () => {
    const { scene } = things(3)
    const { gl, state, flip } = maker()
    const compile = gl.compile
    let n = 0
    gl.compile = (some: Object3D) => {
      if (n++ === 0) throw new Error('no')
      return compile(some)
    }
    const warn = console.warn
    console.warn = () => {}
    try {
      await compileGently(gl, scene, camera, flip)
    } finally {
      console.warn = warn
    }
    expect(gl.info.programs).toHaveLength(3)
    expect(state.flipped).toBe(false)
  })
})
