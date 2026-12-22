import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { useProgress } from '@react-three/drei'
import type { Camera, Material, Object3D, Scene, Texture, WebGLRenderer } from 'three'
import { setLoadPhase, useLoader } from '../lib/loader'
import { compileGently, forPlay } from '../lib/programsFor'
import { useHome } from '../store'
import { debugSet } from '../lib/debug'
import { runFrames } from './frameRate'

// Gets every shader compiled and every texture onto the graphics card before you walk in, so turning round or
// entering a room never stalls — the job drei's <Preload all /> did, done gently: it compiled everything in one
// blocking call and then drew the whole house six times into a cube camera to upload textures, a long burst of
// GPU work that a phone's browser can answer by dropping the context. Here the shaders compile in parallel where
// the browser can (KHR_parallel_shader_compile, via compileAsync) and textures go up a few per frame.

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
// a pause for the page (the loading card redraws) without drawing the house: the frame loop is stopped meanwhile
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0))
const SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'lightMap', 'envMap'] as const

function texturesOf(root: Object3D): Texture[] {
  const found = new Set<Texture>()
  root.traverse((o) => {
    const m = (o as { material?: Material | Material[] }).material
    if (!m) return
    for (const mat of Array.isArray(m) ? m : [m]) {
      for (const slot of SLOTS) {
        const t = (mat as unknown as Record<string, Texture | null | undefined>)[slot]
        if (t && (t as { isTexture?: boolean }).isTexture) found.add(t)
      }
    }
  })
  return [...found]
}

/** What makes the scene's other set of lights for a moment, and gives back how to undo it (see `addWarmVariant`). */
type Flip = () => () => void
const variants = new Set<Flip>()

/**
 * A second set of lights the scene will switch to in play (the farm's lamps coming on at dusk: src/farm/decorScene.tsx).
 * A material's shader is made for the lights there are, so each set is a program of its own for everything lit: compiled
 * here beside the first, the switch in play only picks the other program; left for the moment it happens, the whole
 * farm would compile in one frame. `flip` puts the scene in its other set and returns what puts it back. Returns what
 * takes the variant off the list.
 */
export function addWarmVariant(flip: Flip): () => void {
  variants.add(flip)
  return () => {
    variants.delete(flip)
  }
}

async function compileNow(gl: WebGLRenderer, scene: Scene, camera: Camera) {
  // in parallel where the browser can; elsewhere compileAsync would only warn and do the same as compile. Compiled as
  // the game's frames draw (into the effects' buffer: src/lib/programsFor.ts), or these are programs no frame uses
  if (gl.extensions.has('KHR_parallel_shader_compile')) await forPlay(gl, () => gl.compileAsync(scene, camera))
  else forPlay(gl, () => gl.compile(scene, camera))
}

/** Compiles every material in the scene, hidden things too (garden icons, bubbles, the held item…): in parallel where
 *  the browser can, and once more for each other set of lights (`addWarmVariant`). Nothing may be drawn meanwhile (the
 *  hidden things are shown while it runs): the frame loop stopped. */
export async function compileScene(gl: WebGLRenderer, scene: Scene, camera: Camera) {
  const hidden: Object3D[] = []
  scene.traverse((o) => {
    if (!o.visible) {
      hidden.push(o)
      o.visible = true
    }
  })
  try {
    await compileNow(gl, scene, camera)
    for (const flip of variants) {
      const back = flip()
      try {
        await compileNow(gl, scene, camera)
      } finally {
        back()
      }
    }
  } catch (e) {
    console.warn('[warmup] could not precompile', e)
  } finally {
    for (const o of hidden) o.visible = false
  }
}

let warming = 0
let line: Promise<void> = Promise.resolve()

/** How many sets of programs are being made in play, or wait their turn (the tests wait for none). */
export const warmingNow = () => warming

/** In play: the programs of one other set of lights, for what is in the scene now, made without holding a frame for
 *  them: one program at a time, the next begun only when the last is made, and one set after another. (All of a set
 *  asked for at once is what the loading screen does; in play a phone's graphics work through them before they draw the
 *  next frame, and the picture stands still for seconds.) Resolves once they are made. For a set that came to be after
 *  the map was warmed up: the farm's first lamp bought by day, a fire lit in the oven, a change of the graphics.
 *  `stop` says the set is no longer wanted (its lights are gone). */
export function warmVariantNow(gl: WebGLRenderer, scene: Scene, camera: Camera, flip: Flip, stop: () => boolean = () => false): Promise<void> {
  warming++
  const mine = line
    .then(() => compileGently(gl, scene, camera, flip, stop))
    .catch((e) => console.warn('[warmup] could not precompile', e))
    .finally(() => void warming--)
  line = mine
  return mine
}

/** In play: every set of lights made for a change every lit program depends on (the sun casting or not: Settings →
 *  Graphics → Shadows), before the change is shown: `change` makes it for a moment and returns what puts it back. What
 *  is lit now comes first, then each other set (the lamps' night). Resolves once all are made. */
export function warmAllNow(gl: WebGLRenderer, scene: Scene, camera: Camera, change: Flip, stop: () => boolean = () => false): Promise<void> {
  const sets = [change, ...[...variants].map((flip) => both(change, flip))]
  return Promise.all(sets.map((set) => warmVariantNow(gl, scene, camera, set, stop))).then(() => {})
}

/** Two changes made together, put back in the other order. */
const both =
  (a: Flip, b: Flip): Flip =>
  () => {
    const backA = a()
    const backB = b()
    return () => {
      backB()
      backA()
    }
  }

/** Puts every texture in the scene onto the graphics card, in slices of about 12 ms (`progress` after each, 0 to 1). */
export async function uploadTextures(gl: WebGLRenderer, scene: Scene, progress?: (k: number) => void, cancelled = () => false) {
  const textures = texturesOf(scene)
  if (scene.environment) textures.push(scene.environment)
  let slice = performance.now()
  for (let i = 0; i < textures.length; i++) {
    if (cancelled() || gl.getContext().isContextLost()) return
    try {
      gl.initTexture(textures[i])
    } catch {
      /* a texture still decoding uploads on first use instead */
    }
    if (performance.now() - slice > 12) {
      progress?.(i / textures.length)
      await breathe()
      slice = performance.now()
    }
  }
}

export function Warmup() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const setFrameloop = useThree((s) => s.setFrameloop)
  const markReady = useHome((s) => s.markReady)

  useEffect(() => {
    let cancelled = false
    debugSet('warming', warmingNow)
    void (async () => {
      // one frame so everything is in place, then the frame loop stops until the warm-up is done: nothing is drawn
      // behind the loading card meanwhile (drawing the whole house between two steps costs far more than the
      // steps themselves — on a slow GPU, minutes)
      await frame()
      if (cancelled) return
      setFrameloop('never')
      try {
        // wait until the lighting and every model and texture the scene asked for have arrived (or 15 s)
        for (let waited = 0; waited < 15_000; waited += 50) {
          if (cancelled) return
          if (useHome.getState().ready.env && !useProgress.getState().active) break
          await new Promise((r) => setTimeout(r, 50))
        }
        if (cancelled) return
        setLoadPhase('compile')
        useLoader.setState({ compile: 0.05 })
        await compileScene(gl, scene, camera)
        if (cancelled) return
        useLoader.setState({ compile: 0.3 })
        // in slices, so the loading card keeps moving
        await uploadTextures(
          gl,
          scene,
          (k) => useLoader.setState({ compile: 0.3 + 0.7 * k }),
          () => cancelled,
        )
        if (cancelled) return
      } finally {
        if (!cancelled) runFrames(setFrameloop)
      }
      if (cancelled) return
      useLoader.setState({ compile: 1 })
      markReady('warm')
      setLoadPhase('ready')
    })()
    return () => {
      cancelled = true
    }
  }, [gl, scene, camera, setFrameloop, markReady])
  return null
}
