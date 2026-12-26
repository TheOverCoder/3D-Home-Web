import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// The light every engine is looked at in, on the page and in its pictures: the people's own (lab/people/creator).

if (!THREE.ShaderChunk.tonemapping_pars_fragment.includes('float l = dot( s'))
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    'vec3 CustomToneMapping( vec3 color ) { color = AgXToneMapping( color ); vec3 s = pow( max( color, vec3( 0.0 ) ), vec3( 1.0 / 2.2 ) ); float l = dot( s, vec3( 0.2126, 0.7152, 0.0722 ) ); s = mix( vec3( l ), s, 1.3 ); s = ( s - 0.5 ) * 1.14 + 0.5; s = clamp( s, 0.0, 1.0 ); return pow( s, vec3( 2.2 ) ); }',
  )
export function tone(r: THREE.WebGLRenderer) {
  r.toneMapping = THREE.CustomToneMapping
  r.toneMappingExposure = 1.12
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFShadowMap
}
let room: THREE.Texture | null = null
let of: THREE.WebGLRenderer | null = null
/** Lights a scene for something `wide` metres across. Returns the sun, for whoever moves it. */
export function light(s: THREE.Scene, r: THREE.WebGLRenderer, wide = 2.4): THREE.DirectionalLight {
  if (!room || of !== r) [room, of] = [new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture, r]
  s.environment = room
  s.environmentIntensity = 0.35
  s.add(new THREE.HemisphereLight(0xeaf2ff, 0xa88a66, 1.5))
  const sun = new THREE.DirectionalLight(0xfff0dc, 3.1)
  const far = Math.max(4.5, wide * 1.6)
  sun.position.set(-0.36, 0.71, 0.58).multiplyScalar(far)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  reach(sun, wide)
  sun.shadow.radius = 3
  const rim = new THREE.DirectionalLight(0xcfe4ff, 0.9)
  rim.position.set(2, 2.2, -2.5)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.24 }))
  floor.receiveShadow = true
  floor.name = 'floor'
  s.add(sun, sun.target, rim, floor)
  return sun
}
/** The sun's shadow, over this much of the ground. */
export function reach(sun: THREE.DirectionalLight, wide: number) {
  const far = Math.max(4.5, wide * 1.6)
  sun.position.set(-0.36, 0.71, 0.58).multiplyScalar(far)
  const h = wide * 0.75
  Object.assign(sun.shadow.camera, { left: -h, right: h, top: h, bottom: -h, near: 0.1, far: far * 2 + wide })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.004 * Math.max(2.4, wide)
  sun.shadow.bias = -0.0004
}
