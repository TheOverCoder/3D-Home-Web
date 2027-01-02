import * as THREE from 'three'
import { setSculptSeason, setSculptWet } from '../../../src/lib/sculpt/material'
import { lookOf } from '../../../src/scene/weatherLook'
import { dice } from '../base/dice'
import type { SeasonId } from '../../../src/farm/season'
import { on } from '../../physics/switch'
import { dries } from '../../physics/water'

// The weather over a place: what falls (one mesh of streaks or flakes that goes with the camera, moved by the graphics card),
// how wet everything is, and the season on it (snow on what faces the sky, the leaves', the lawn's colour).

export const seasonOf = (month: number): SeasonId => (month < 3 || month === 12 ? 'winter' : month < 6 ? 'spring' : month < 9 ? 'summer' : 'autumn')
/** real seconds: how soon it rains in earnest, how soon all is wet and dry again, how soon clouds come */
const [SOON, WET, DRY] = [2.5, 14, 45]
/** how high it falls from (metres), and how much of it there is */
const [TALL, DROPS] = [14, 2200]

const VERTEX = `
attribute vec3 seed;
uniform float t; uniform float much; uniform float snow; uniform vec3 mid; uniform float wide; uniform vec4 dryAt; uniform vec3 dryHalf;
varying float vA; varying vec2 vQ;
void main() {
  float fall = mix( 13.0 + 3.0 * seed.y, 1.1 + 0.6 * seed.y, snow );
  vec3 p = vec3( seed.x * wide, seed.y * ${TALL}.0 - t * fall, seed.z * wide );
  p.x += snow * sin( t * 0.9 + seed.z * 40.0 ) * 0.5;
  // (it stays about whoever looks, and lies still in the world as they go)
  p = mod( p - mid + 0.5 * vec3( wide, 0.0, wide ), vec3( wide, ${TALL}.0, wide ) ) + mid - 0.5 * vec3( wide, 0.0, wide );
  // (a streak is as long as it falls while one blinks; a flake is a small square, both turned to the eye)
  vec4 v = viewMatrix * vec4( p, 1.0 );
  vec3 down = ( viewMatrix * vec4( 0.05, -1.0, 0.0, 0.0 ) ).xyz;
  // (never thinner than the eye can see from there)
  float off = max( 1.0, -v.z / 9.0 );
  vec2 size = mix( vec2( 0.0045 * off, 0.42 ), vec2( 0.016, 0.032 ) * off * ( 0.7 + 0.6 * seed.x ), snow );
  vec3 side = normalize( cross( down, normalize( v.xyz ) ) );
  v.xyz += side * position.x * size.x + mix( down, normalize( cross( side, v.xyz ) ), snow ) * position.y * size.y;
  gl_Position = projectionMatrix * v;
  vA = step( fract( seed.x * 91.7 + seed.z * 13.1 ), much ) * smoothstep( 1.0, 4.0, -v.z );
  // (none under a roof that is not drawn: in the box that is dry, nor before its floor for the eye, where it would seem to)
  vec2 d = p.xz - dryAt.xy;
  d = abs( vec2( d.x * dryAt.z - d.y * dryAt.w, d.x * dryAt.w + d.y * dryAt.z ) );
  vec2 e = cameraPosition.xz + ( p.xz - cameraPosition.xz ) * cameraPosition.y / max( 0.01, cameraPosition.y - p.y ) - dryAt.xy;
  e = abs( vec2( e.x * dryAt.z - e.y * dryAt.w, e.x * dryAt.w + e.y * dryAt.z ) );
  if ( p.y < dryHalf.z && ( ( d.x < dryHalf.x && d.y < dryHalf.y ) || ( e.x < dryHalf.x && e.y < dryHalf.y ) ) ) vA = 0.0;
  vQ = vec2( position.x, position.y * 2.0 - 1.0 );
}`
const FRAGMENT = `
uniform float snow; uniform vec3 tone;
varying float vA; varying vec2 vQ;
void main() {
  if ( vA < 0.01 ) discard;
  gl_FragColor = vec4( tone, vA * mix( 0.55 * ( 1.0 - abs( vQ.x ) * 0.5 ), smoothstep( 1.0, 0.55, length( vQ ) ), snow ) );
  #include <colorspace_fragment>
}`

export class Weather {
  /** what is asked for (0 to 1); it comes and goes softly */
  rain = 0
  season: SeasonId = 'spring'
  /** as it is now: how hard it falls, how wet all is */
  falls = 0
  wet = 0
  private lies = 0
  /** nothing is seen to fall (for whoever asked for less motion): the ground is wet or white all the same */
  calm = false
  /** a box where nothing falls (an open room, its roof not drawn): its middle, how it is turned, half its sides, its top */
  dry: { at: readonly [number, number]; yaw: number; half: readonly [number, number]; top: number } | null = null
  private shown = ''
  private readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>
  constructor(
    into: THREE.Object3D,
    /** what lies flat and has no matter of its own: the ground */
    readonly floor: THREE.MeshStandardMaterial | null,
  ) {
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    const d = dice(7).of('drops')
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: DROPS * 3 }, () => d())), 3))
    const m = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        t: { value: 0 },
        much: { value: 0 },
        snow: { value: 0 },
        mid: { value: new THREE.Vector3() },
        wide: { value: 30 },
        tone: { value: new THREE.Color('#dfe9f2') },
        dryAt: { value: new THREE.Vector4() },
        dryHalf: { value: new THREE.Vector3() },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    this.mesh = new THREE.Mesh(g, m)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    into.add(this.mesh)
  }
  /** How wet what was `wet` is `dt` later: under the sky while it rains it soaks, else it dries by the book. `at`: where (x, z); `all`: how long it takes to dry. */
  wets(wet: number, dt: number, at?: { x: number; z: number }, all = DRY) {
    const goal = this.season === 'winter' || !on('wet') ? 0 : this.rain
    const d = this.dry
    const [x, z] = d && at ? [at.x - d.at[0], at.z - d.at[1]] : [Infinity, Infinity]
    const [c, s] = [Math.cos(d?.yaw ?? 0), Math.sin(d?.yaw ?? 0)]
    const roof = !!d && Math.abs(x * c - z * s) < d.half[0] && Math.abs(x * s + z * c) < d.half[1]
    if (goal && !roof) return wet + Math.max(-dt / WET, Math.min(dt / WET, goal - wet))
    const now = dries(wet, dt, all)
    return now < 0.004 ? 0 : now
  }
  /** One frame; `dt` real seconds; `eye`: where it is seen from, and which way. `light`: how light the hour is. At once: `dt` Infinity. */
  step(dt: number, eye: THREE.Vector3, ahead: THREE.Vector3, light = 1) {
    const to = (v: number, goal: number, secs: number) => v + Math.max(-dt / secs, Math.min(dt / secs, goal - v))
    const cold = this.season === 'winter'
    this.falls = to(this.falls, this.rain, SOON)
    this.wet = this.wets(this.wet, dt)
    // (snow lies all winter, and more as it falls)
    this.lies = to(this.lies, cold && this.rain ? 1 : 0, this.rain ? WET : DRY)
    const shown = `${this.season} ${this.lies.toFixed(3)}`
    if (shown !== this.shown) {
      this.shown = shown
      const look = lookOf(this.season, { kind: 'clear', amount: 0, wind: 0, rainbow: 0 })
      setSculptSeason({ ...look, cover: Math.max(look.cover, cold ? 0.55 + 0.45 * this.lies : 0) })
    }
    setSculptWet(this.wet)
    if (this.floor) {
      this.floor.color.setScalar(1 - 0.42 * this.wet)
      this.floor.roughness = 0.95 - 0.45 * this.wet
    }
    const { mesh } = this
    // (hanging drops would be dirt before the eye: the wet ground says it)
    mesh.visible = this.falls > 0.01 && !this.calm
    if (!mesh.visible) return
    const u = mesh.material.uniforms
    u.t.value = (u.t.value + (Number.isFinite(dt) ? dt : 0)) % 1000
    u.much.value = this.falls
    u.snow.value = cold ? 1 : 0
    const dry = this.dry
    ;(u.dryAt.value as THREE.Vector4).set(dry?.at[0] ?? 0, dry?.at[1] ?? 0, Math.cos(dry?.yaw ?? 0), Math.sin(dry?.yaw ?? 0))
    ;(u.dryHalf.value as THREE.Vector3).set(dry?.half[0] ?? 0, dry?.half[1] ?? 0, dry?.top ?? 0)
    // (about what one looks at, wider from further)
    const far = Math.min(50, Math.max(7, ahead.y < -0.05 ? -eye.y / ahead.y : 20))
    u.wide.value = Math.max(20, far * 1.7)
    ;(u.mid.value as THREE.Vector3).set(eye.x + ahead.x * far * 0.8, 0, eye.z + ahead.z * far * 0.8)
    ;(u.tone.value as THREE.Color).set(cold ? '#ffffff' : '#dfe9f2').multiplyScalar(0.35 + 0.65 * light)
  }
  drop() {
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    setSculptWet(0)
    setSculptSeason({ cover: 0, foliage: { color: '#ffffff', far: '#ffffff', amount: 0 }, grass: '#ffffff' })
  }
}
