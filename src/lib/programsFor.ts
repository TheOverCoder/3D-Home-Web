import { AgXToneMapping, WebGLRenderTarget, type Camera, type Material, type Object3D, type Scene, type WebGLRenderer } from 'three'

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

/** What a set is made with: the renderer's compile, its list of programs, and whether its context still lives. */
type Gentle = Drawing & Pick<WebGLRenderer, 'compile' | 'getContext'> & { info: { programs: unknown[] | null } }

/** What says how a thing is drawn, as far as its program goes: two things alike in all of it share a program. */
function drawnAs(o: Object3D, material: Material): string {
  const mesh = o as Object3D & { geometry?: { attributes?: Record<string, unknown>; morphAttributes?: Record<string, unknown> }; instanceColor?: unknown; skeleton?: unknown }
  const g = mesh.geometry
  return `${material.uuid}|${o.type}|${mesh.instanceColor ? 'c' : ''}${mesh.skeleton ? 's' : ''}|${g?.attributes ? Object.keys(g.attributes).join() : ''}|${g?.morphAttributes ? Object.keys(g.morphAttributes).join() : ''}`
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** A device under ten frames a second (ms a frame). */
const SLOW = 100
/** How many frames are looked at before a device is taken for a slow one. */
const LOOKS = 5

/** The time from one of the page's frames to the next (ms): a page that draws none (hidden) reads as very slow, and
 *  where there are no frames to wait for (a unit test) as a 60 Hz screen's. */
async function frameGap(): Promise<number> {
  if (typeof requestAnimationFrame !== 'function') return 16
  const next = () => Promise.race([new Promise<number>((resolve) => requestAnimationFrame(() => resolve(performance.now()))), pause(1000).then(() => Infinity)])
  const first = await next()
  return first === Infinity ? Infinity : (await next()) - first
}

/** How long a frame takes this device now (ms): the first of a few that is not slow. One frame says little: a set is
 *  asked for just as something changed (the graphics, a piece bought), and the frame of the change is itself a long
 *  one; read alone it made a strong phone pass for a slow one, which was then handed the whole set at once and stood
 *  still for a second (`?check`: ISSUES.md, W8). */
export async function frameNow(gap: () => Promise<number> = frameGap): Promise<number> {
  let best = Infinity
  for (let i = 0; i < LOOKS && best > SLOW; i++) best = Math.min(best, await gap())
  return Math.max(16, best)
}

/** The longest rest between two programs (ms). */
const REST = 400

/**
 * In play: the programs of everything in the scene, for the lights `flip` puts there for a moment (it returns what puts
 * them back), made without holding a frame: a program at a time, the next begun only when the last is made. All of a
 * set asked for at once is for behind a loading screen: in play a phone's graphics work through them before they draw
 * the next frame, and the picture stands still for seconds. `stop` says the set is no longer wanted.
 */
export async function compileGently(gl: Gentle, scene: Object3D, camera: Camera, flip: () => () => void, stop: () => boolean = () => false) {
  const seen = new Set<string>()
  const things: Object3D[] = []
  scene.traverse((o) => {
    const m = (o as { material?: Material | Material[] }).material
    if (!m || !((o as { isMesh?: boolean }).isMesh || (o as { isPoints?: boolean }).isPoints || (o as { isLine?: boolean }).isLine || (o as { isSprite?: boolean }).isSprite)) return
    const as = (Array.isArray(m) ? m : [m]).map((one) => drawnAs(o, one)).join('/')
    if (seen.has(as)) return
    seen.add(as)
    things.push(o)
  })
  const programs: unknown[] = gl.info.programs ?? []
  const inScene = (o: Object3D) => {
    let top = o
    while (top.parent) top = top.parent
    return top === scene
  }
  // how this device draws now, read once before anything is asked of it (what is made here would slow the reading):
  // a slower one is handed a little more at a time (a frame is never held for much longer than it takes anyway), and
  // one under ten frames a second all of it at once: spreading only makes the wait longer there (a test's software
  // drawing too), as it would on a page that is hidden
  const pace = await frameNow()
  const slow = pace > SLOW
  let at = 0
  while (at < things.length) {
    if (stop() || gl.getContext().isContextLost()) return
    const before = programs.length
    const most = slow ? Infinity : before + Math.max(1, Math.round(pace / 16))
    const until = slow ? Infinity : performance.now() + Math.max(3, pace * 0.25)
    const back = flip()
    try {
      // the renderer only walks what it is given: the next things, until a program is begun or the slice is spent
      // (the scene itself gives the lights; a thing taken out of it meanwhile is passed over: its material may be
      // disposed, and a program made for it would stay)
      const some = {
        traverseVisible: () => {},
        traverse: (visit: (o: Object3D) => void) => {
          while (at < things.length && programs.length < most && performance.now() < until) {
            const thing = things[at++]
            if (inScene(thing)) visit(thing)
          }
        },
      }
      forPlay(gl, () => gl.compile(some as unknown as Object3D, camera, scene as Scene))
    } catch (e) {
      console.warn('[warmup] could not precompile', e)
    } finally {
      back()
    }
    if (programs.length > before) {
      // programs were begun: the next wait until these are made, and for the frame's own drawing in between
      const made = programs.slice(before)
      do await pause(16)
      while (made.some((p) => !(p as unknown as { isReady: () => boolean }).isReady()) && !gl.getContext().isContextLost())
      // a browser that cannot say when a program is made (no KHR_parallel_shader_compile) holds the frame for it: as
      // long again is left to the game before the next, so a set is a slow frame now and then, never a row of them
      if (!slow && at < things.length) {
        const held = await frameGap()
        if (held > pace * 2) await pause(Math.min(REST, held))
      }
    } else await pause(0)
  }
}
