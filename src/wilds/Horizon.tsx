import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial, type FogExp2 } from 'three'
import { RIDGES, RIDGE_LOOK, ridgeAt, WAYS } from './ridges'
import { WORLDS, type WorldId } from './worlds'

// The far country and the air over it: one mesh round the eye, wherever you walk — a veil of the haze's own colour that
// rises from the ground and thins into the sky, and three ridges of hills in it (./ridges.ts). One draw. It wears the
// haze's colour as it is this frame, so a sunset, a night and the ground's own haze all meet it without a line.

/** How far off it is drawn (m): past everything that stands, before the ground's last edge and the sky. */
const FAR = 520
/** The veil's top, as the slope up to it. */
const VEIL = 0.34

export function Horizon({ world }: { world: WorldId }) {
  const mesh = useMemo(() => {
    const p: number[] = []
    // (a vertex's share of the land's own colour, and how solid it is)
    const look: number[] = []
    const idx: number[] = []
    const ring = (r: number, slope: (a: number) => number, land: number, solid: number) => {
      const first = p.length / 3
      for (let k = 0; k <= WAYS; k++) {
        const a = (k / WAYS) * Math.PI * 2
        p.push(Math.sin(a) * r, slope(a) * r, Math.cos(a) * r)
        look.push(land, solid)
      }
      return first
    }
    const band = (low: number, high: number) => {
      for (let k = 0; k < WAYS; k++) idx.push(low + k, low + k + 1, high + k, high + k, low + k + 1, high + k + 1)
    }
    // the veil first (it is behind), then the ridges, the farthest first: drawn in this order, each over the last
    const veil = [ring(FAR, () => -0.03, 0, 1), ring(FAR, () => 0.05, 0, 0.94), ring(FAR, () => 0.14, 0, 0.5), ring(FAR, () => VEIL, 0, 0)]
    veil.slice(1).forEach((top, i) => band(veil[i], top))
    for (let r = 0; r < RIDGES; r++) {
      const at = FAR - 20 * (r + 1)
      const { through } = RIDGE_LOOK[world]
      // (its foot is lost in the haze)
      band(
        ring(at, () => -0.03, 0, 1),
        ring(at, (a) => ridgeAt(world, r, a), through[r], 1),
      )
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
    g.setAttribute('look', new BufferAttribute(new Float32Array(look), 2))
    g.setIndex(idx)
    const land = new Color(RIDGE_LOOK[world].land)
    const air = new Color(WORLDS[world].air)
    const m = new Mesh(
      g,
      new ShaderMaterial({
        fog: true,
        uniforms: {
          fogColor: { value: new Color() },
          fogDensity: { value: 0 },
          fogNear: { value: 0 },
          fogFar: { value: 0 },
          land: { value: new Color(land.r / air.r, land.g / air.g, land.b / air.b) },
        },
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        vertexShader: `attribute vec2 look;
varying vec2 vLook;
void main() {
	vLook = look;
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,
        // (the haze's colour, written as the haze itself is: ShaderChunk's fog_fragment)
        fragmentShader: `uniform vec3 fogColor;
uniform vec3 land;
varying vec2 vLook;
void main() {
	gl_FragColor = vec4( fogColor * mix( vec3( 1.0 ), land, vLook.x ), vLook.y );
}`,
      }),
    )
    m.name = 'wilds-horizon'
    m.frustumCulled = false
    // (behind whatever else is see-through)
    m.renderOrder = -5
    return m
  }, [world])
  useEffect(
    () => () => {
      mesh.geometry.dispose()
      ;(mesh.material as ShaderMaterial).dispose()
    },
    [mesh],
  )
  useFrame((state) => {
    mesh.position.set(state.camera.position.x, 0, state.camera.position.z)
    mesh.visible = !!(state.scene.fog as FogExp2 | null)
  })
  return <primitive object={mesh} />
}
