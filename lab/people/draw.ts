import { Bone, BufferAttribute, BufferGeometry, Color, Euler, Group, Matrix4, MeshStandardMaterial, Quaternion, Skeleton, SkinnedMesh, Vector3 } from 'three'
import type { Head } from './pack'
import { EDGE_FROM, EDGES, type EdgeName } from '../engines/cloth/patterns'
import { CLOTH_HEAD, CLOTH_NORMAL, clothUniforms, IS_CLOTH, PRINT_VERT } from '../engines/cloth/shader'
import { ARM_OUT, BONES, PARENT, type Bone as BoneName } from './bones'

// Drawing a made person: one mesh, one material, one draw. The weave of a shirt, the stitches of a knit, the strands of
// hair and the iris of an eye are drawn by the material from where the place is on its garment: sharp from any distance,
// and not a picture to download.

const VERT_HEAD = /* glsl */ `
attribute vec4 aA; attribute vec4 aB; attribute vec3 aUv; attribute vec4 aS; attribute vec4 aT; attribute vec4 aC; attribute vec4 aE; attribute vec4 aW;
varying vec4 vA; varying vec4 vB; varying vec4 vUvK; varying vec4 vS; flat varying vec4 vT; flat varying vec4 vC; flat varying vec4 vE;
`
// (aS: from two seams and along them; aT: the pattern's size, its turn, the stitch, wear; aC: the third colour, shine; aE: the thread)
const FRAG_HEAD = /* glsl */ `
varying vec4 vA; varying vec4 vB; varying vec4 vUvK; varying vec4 vS; flat varying vec4 vT; flat varying vec4 vC; flat varying vec4 vE;
${CLOTH_HEAD}
float gStrand; float gLock; vec3 gAlong;
`
const FRAG_COLOR = /* glsl */ `
vec3 c1 = vA.rgb * vA.rgb; vec3 c2 = vB.rgb * vB.rgb;
float mE = fwidth( vB.a ) * 0.75 + ( vUvK.z < 0.5 ? 0.16 : 1e-4 ); // (lips melt a little into the skin)
float two = smoothstep( 0.5 - mE, 0.5 + mE, vB.a );
gKind = floor( vUvK.z + 0.5 ); gBump = 0.0; gGloss = 0.8; gMetal = 0.0; gSheen = vec3( 0.0 ); gTilt = vec2( 0.0 ); gStrand = 0.0; gLock = 0.0; gAlong = vec3( 0.0 );
vec2 uv = vUvK.xy;
gCloth = ${IS_CLOTH};
vec3 col = mix( c1, c2, two );
float ao = vA.a;
if ( gKind < 0.5 ) { // skin
  gGloss = 0.52; col *= 0.985 + 0.03 * vnoise( uv * 700.0 );
  if ( vS.w > 0.5 && vS.z > 0.0 ) { // a face: vS is where on it (metres from between the eyes)
    vec2 f = vS.xy; float ax = abs( f.x );
    float lid = vC.a * exp( - pow( ( ax - 0.034 ) / 0.0185, 2.0 ) - pow( ( f.y - 0.0125 ) / 0.0085, 2.0 ) ); col = mix( col, vC.rgb * vC.rgb, min( 0.85, lid * 1.1 ) );
    if ( vT.x > 0.5 ) { // freckles: over the nose and the cheeks, no two alike
      float where = max( exp( - pow( ( ax - 0.034 ) / 0.021, 2.0 ) - pow( ( f.y + 0.02 ) / 0.013, 2.0 ) ), 0.95 * exp( - pow( f.x / 0.014, 2.0 ) - pow( ( f.y + 0.014 ) / 0.015, 2.0 ) ) );
      float some = 0.0; for ( int k = 0; k < 2; k ++ ) { vec2 q = f / ( k == 0 ? 0.0062 : 0.0043 ) + float( k ) * 7.31; vec2 i = floor( q ); q = fract( q ) - 0.5 - ( vec2( h21( i ), h21( i + 5.7 ) ) - 0.5 ) * 0.6;
        float big = 0.1 + 0.14 * h21( i + 2.9 ); float e = fwidth( f.x ) / 0.0055 + 0.05; some = max( some, ( 1.0 - smoothstep( big - e, big + e, length( q ) ) ) * step( h21( i + 8.8 ), where * 0.85 ) * ( 0.55 + 0.45 * h21( i + 1.3 ) ) ); }
      col *= mix( vec3( 1.0 ), vec3( 0.55, 0.33, 0.24 ), some * smoothstep( 0.05, 0.5, where ) * vT.x / 255.0 ); }
    if ( vT.y > 0.5 ) { float d = length( f - ( vT.yz - 128.0 ) / 1270.0 ); float e = fwidth( f.x ); col *= mix( vec3( 1.0 ), vec3( 0.2, 0.12, 0.1 ), 1.0 - smoothstep( 0.0014 - e, 0.0014 + e, d ) ); }
  }
} else if ( gCloth ) { col = clothed( gKind, c1, c2, two, uv, vS, vT, vC, vE, vUvK.z - gKind > 0.12 ? 9.0 : vUvK.w );
} else if ( gKind < 6.5 ) { // hair: strands along it, each leaning its own way (HAIR_NORMAL), and a band of light across them
  float s = vnoise( vec2( uv.x * 900.0, uv.y * 9.0 ) ) * 0.55 + vnoise( vec2( uv.x * 2600.0, uv.y * 16.0 ) ) * 0.45; float k = 1.0 - smoothstep( 0.4, 1.4, fwidth( uv.x * 900.0 ) );
  col *= mix( 1.0, 0.72 + 0.56 * s, k ); gGloss = 0.5; gSheen = col * 0.25; ao = mix( ao, ao * ao, 0.6 ); gStrand = mix( 0.0, vnoise( vec2( uv.x * 620.0, uv.y * 7.0 ) ) - 0.5, k );
  if ( uv.x > 4.0 ) { // big locks (hairs.ts): each round, a shade of its own, dark where two meet
    float q = ( uv.x - 6.0 ) * 50.0, id = floor( q ), c = 2.0 * ( q - id ) - 1.0; float l = 1.0 - smoothstep( 0.3, 0.9, fwidth( q ) );
    float meet = c * c; meet *= meet; meet *= meet; gLock = c * ( 0.45 + 0.75 * c * c ) * l;
    col *= mix( 1.0, ( 0.84 + 0.3 * h21( vec2( id, 3.7 ) ) ) * ( 1.0 - 0.45 * meet ), l ); ao *= 1.0 - 0.5 * meet * l; }
} else if ( gKind < 7.5 ) { // leather
  col *= 0.9 + 0.2 * vnoise( uv * 220.0 ); gGloss = 0.42;
  float kSewn = mod( vT.z, 64.0 ); vec4 sewnAt = fwidth( vS ); vec2 leatherAt = fwidth( uv );
  if ( vT.z > 63.5 ) col = placed( floor( vT.z / 64.0 ) - 1.0, mod( floor( vE.a * 255.0 + 0.5 ), 128.0 ), col, vUvK.z - gKind > 0.12 ? 9.0 : vUvK.w, uv, leatherAt, 0.0, c2, vC.rgb * vC.rgb, vE.rgb * vE.rgb );
  if ( kSewn > 0.5 && kSewn < 31.5 ) col = sewn( kSewn, col, vS, sewnAt, vE.rgb * vE.rgb, c2, c2, 0.0 );
} else if ( gKind < 8.5 ) { gGloss = 0.5; // rubber
} else if ( gKind < 9.5 ) { gGloss = 0.28; // metal
} else if ( gKind < 10.5 ) { // an eye: uv is where it is from the pupil's middle, in balls' radii
  float r = length( uv ); float e = fwidth( r ) * 0.8 + 0.004; float a = atan( uv.y, uv.x );
  vec3 white = vec3( 0.66, 0.61, 0.57 ); white = mix( white, vec3( 0.6, 0.34, 0.29 ), smoothstep( 0.72, 1.1, r ) * 0.5 );
  float iris = 1.0 - smoothstep( 0.6 - 0.035 - e, 0.6 + 0.02 + e, r ); float fib = 0.8 + 0.4 * vnoise( vec2( a * 9.0, r * 5.0 ) );
  vec3 ic = c1 * fib * mix( 0.7, 1.55, smoothstep( 0.35, -0.45, uv.y ) ); ic = mix( ic, c1 * 0.2, smoothstep( 0.43, 0.58, r ) );
  col = mix( white, ic, iris ); col = mix( col, vec3( 0.008 ), 1.0 - smoothstep( 0.27 - e, 0.27 + e, r ) );
  // the lid's own shade over the top of the ball
  col *= mix( 1.0, 0.5, smoothstep( 0.02, 0.46, uv.y ) ); gGloss = 0.12; ao = mix( ao, 1.0, 0.55 );
} else if ( gKind < 14.5 ) { // straw
  vec2 fu = fwidth( uv ); float w = wave( uv.y * 150.0, fu.y * 150.0 ), s = wave( uv.x * 120.0 + step( 0.0, w ) * 0.5, fu.x * 120.0 ); col = mix( c1 * ( 0.88 + 0.14 * w + 0.1 * s ), c2, two ); gGloss = 0.7;
} else { col *= 0.72 + 0.56 * vnoise( uv * 420.0 ); gGloss = 0.96; gSheen = col * 0.5; } // fur
diffuseColor.rgb = col;
`
/** Hair's own normal: each strand leans a little to one side of the way it lies, which is found from where it is drawn. */
const HAIR_NORMAL = /* glsl */ `
if ( gKind > 5.5 && gKind < 6.5 ) {
  vec3 px = dFdx( - vViewPosition ), py = dFdy( - vViewPosition ); vec2 ux = dFdx( vUvK.xy ), uy = dFdy( vUvK.xy );
  float way = ux.x * uy.y - uy.x * ux.y; vec3 across = ( px * uy.y - py * ux.y ) * sign( way ), down = ( py * ux.x - px * uy.x ) * sign( way );
  if ( abs( way ) > 0.03 * length( ux ) * length( uy ) + 1e-16 ) { gAlong = normalize( down - normal * dot( down, normal ) + 1e-9 ); across -= normal * dot( across, normal ); normal = normalize( normal + normalize( across + 1e-9 ) * ( gStrand * 0.6 + gLock ) ); }
}
`
/** How cloth is sewn: the shader's own numbers. */
const EDGE_IDS = Object.fromEntries(Object.keys(EDGES).map((k, i) => [k, EDGE_FROM + i])) as Record<EdgeName, number>
export const STITCHES = { none: 0, run: 1, double: 2, zigzag: 3, blanket: 4, cross: 5, chain: 6, feather: 7, fishbone: 8, jeans: 9, saddle: 10, ...EDGE_IDS } as const
export type Stitch = keyof typeof STITCHES
export type Drawn = { root: Group; mesh: SkinnedMesh; bones: Record<BoneName, Bone>; info: Head }

/** What hangs swings: a corner goes with the two strands beside it (engine/sway.ts). */
const SWAY = /* glsl */ `#include <skinning_vertex>
#ifdef USE_SKINNING
  if ( aW.x + aW.y > 0.0 ) transformed += mat3( bindMatrixInverse ) * ( getBoneMatrix( aW.z )[ 3 ].xyz * aW.x + getBoneMatrix( aW.w )[ 3 ].xyz * aW.y ) / 255.0;
#endif`
let shared: MeshStandardMaterial | null = null
export function material(): MeshStandardMaterial {
  if (shared) return shared
  const m = new MeshStandardMaterial({ roughness: 1, metalness: 0 })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, clothUniforms())
    s.vertexShader =
      VERT_HEAD +
      s.vertexShader
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>${PRINT_VERT}vA = aA; vB = aB; vUvK = vec4( aUv.xy * 0.00025, key + far, side ); vS = aS / 16000.0; vT = vec4( aT.xy, aT.z + 64.0 * print, aT.w ); vC = aC; vE = aE;`,
        )
        .replace('#include <skinning_vertex>', SWAY)
    s.fragmentShader =
      FRAG_HEAD +
      s.fragmentShader
        .replace('#include <color_fragment>', FRAG_COLOR)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gGloss;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gKind > 8.5 && gKind < 9.5 ? 0.9 : gMetal;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${CLOTH_NORMAL}${HAIR_NORMAL}`)
        .replace(
          '#include <aomap_fragment>',
          /* glsl */ `
          vec3 shut = pow( vec3( ao ), gKind < 0.5 ? vec3( 0.8, 1.15, 1.3 ) : vec3( 1.0 ) );
          reflectedLight.indirectDiffuse *= shut; reflectedLight.indirectSpecular *= ao; reflectedLight.directDiffuse *= mix( vec3( 1.0 ), shut, 0.55 ); reflectedLight.directSpecular *= mix( 0.35, 1.0, ao );
          float nv = saturate( dot( normal, normalize( vViewPosition ) ) );
          reflectedLight.indirectDiffuse += gSheen * pow( 1.0 - nv, 3.0 ) * ao;
          #if NUM_DIR_LIGHTS > 0
          if ( gKind < 0.5 ) { // light goes a little way into skin: warm where the light ends
            float nl = dot( normal, directionalLights[ 0 ].direction );
            reflectedLight.directDiffuse += diffuseColor.rgb * vec3( 0.5, 0.17, 0.1 ) * exp( - nl * nl * 9.0 ) * 0.17 * shut * directionalLights[ 0 ].color * RECIPROCAL_PI;
            reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3( 0.5, 0.2, 0.12 ) * pow( 1.0 - nv, 2.5 ) * 0.35 * ao;
          }
          #endif
          #if NUM_DIR_LIGHTS > 0
          if ( gKind > 5.5 && gKind < 6.5 && dot( gAlong, gAlong ) > 0.5 ) { // light on hair lies across its strands
            vec3 l = directionalLights[ 0 ].direction; float th = dot( normalize( gAlong + normal * ( 0.12 + 0.35 * gStrand ) ), normalize( l + normalize( vViewPosition ) ) );
            reflectedLight.directSpecular += ( diffuseColor.rgb * 0.75 + 0.02 ) * pow( max( 0.0, 1.0 - th * th ), 20.0 ) * smoothstep( -0.05, 0.5, dot( normal, l ) ) * 0.13 * ao * directionalLights[ 0 ].color;
          }
          #endif
          if ( gKind > 9.5 && gKind < 10.5 ) { totalEmissiveRadiance += vec3( 0.9 ) * smoothstep( 0.984, 0.991, dot( normal, normalize( vec3( -0.24, 0.26, 1.0 ) ) ) ); }
          `,
        )
  }
  shared = m
  return m
}

export function open(buf: ArrayBuffer): Drawn {
  const v = new DataView(buf)
  const l = v.getUint32(0, true)
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, l))) as Head
  const n = info.count
  let o = 4 + ((l + 3) & ~3)
  const g = new BufferGeometry()
  const raw = new Uint16Array(buf, o, n * 4)
  const p = new Float32Array(n * 3)
  for (let k = 0; k < n; k++) for (let a = 0; a < 3; a++) p[k * 3 + a] = info.lo[a] + (raw[k * 4 + a] / 65535) * info.size[a]
  g.setAttribute('position', new BufferAttribute(p, 3))
  o += n * 8
  const nr = new Int8Array(buf, o, n * 4)
  const nn = new Int8Array(n * 3)
  for (let k = 0; k < n; k++) for (let a = 0; a < 3; a++) nn[k * 3 + a] = nr[k * 4 + a]
  g.setAttribute('normal', new BufferAttribute(nn, 3, true))
  o += n * 4
  g.setAttribute('aA', new BufferAttribute(new Uint8Array(buf, o, n * 4), 4, true))
  o += n * 4
  g.setAttribute('aB', new BufferAttribute(new Uint8Array(buf, o, n * 4), 4, true))
  o += n * 4
  const ur = new Int16Array(buf, o, n * 4)
  const uu = new Int16Array(n * 3)
  for (let k = 0; k < n; k++) for (let a = 0; a < 3; a++) uu[k * 3 + a] = ur[k * 4 + a]
  g.setAttribute('aUv', new BufferAttribute(uu, 3))
  o += n * 8
  g.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(buf, o, n * 4), 4))
  o += n * 4
  g.setAttribute('skinWeight', new BufferAttribute(new Uint8Array(buf, o, n * 4), 4, true))
  o += n * 4
  g.setIndex(new BufferAttribute(n > 65535 ? new Uint32Array(buf, o, info.tris * 3) : new Uint16Array(buf, o, info.tris * 3), 1))
  const bones = {} as Record<BoneName, Bone>
  for (const b of BONES) {
    const bone = new Bone()
    bone.name = b
    bones[b] = bone
    const at = new Vector3(...info.joints[b])
    const up = PARENT[b]
    if (up) {
      at.sub(new Vector3(...info.joints[up]))
      bones[up].add(bone)
    }
    bone.position.copy(at)
  }
  const mesh = new SkinnedMesh(g, material())
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = true
  mesh.add(bones.hips)
  mesh.updateMatrixWorld(true)
  mesh.bind(new Skeleton(BONES.map((b) => bones[b])), new Matrix4())
  const root = new Group()
  root.add(mesh)
  mesh.scale.setScalar(info.tall)
  return { root, mesh, bones, info }
}

// ── poses: how each joint is turned, from standing with the arms down ──
export type Pose = {
  /** an arm: forward, out to the side, turned on itself; the elbow's bend; the wrist's; the fingers' curl */
  armL?: [number, number, number?]
  armR?: [number, number, number?]
  elbowL?: number
  elbowR?: number
  wristL?: [number, number]
  wristR?: [number, number]
  fingersL?: number
  fingersR?: number
  thighL?: [number, number?]
  thighR?: [number, number?]
  kneeL?: number
  kneeR?: number
  ankleL?: number
  ankleR?: number
  hips?: [number, number, number]
  spine?: [number, number, number]
  chest?: [number, number, number]
  neck?: [number, number, number]
  head?: [number, number, number]
  /** the whole body, up or down (metres) */
  rise?: number
}
const q1 = new Quaternion()
const q2 = new Quaternion()
const e = new Euler()
const axis = new Vector3()
export function strike(d: Drawn, p: Pose) {
  const b = d.bones
  for (const s of ['L', 'R'] as const) {
    const k = s === 'L' ? 1 : -1
    const [fw, out, tw] = p[`arm${s}`] ?? [0, 0.1]
    // from how it was sculpted to straight down, then where it is wanted
    q1.setFromAxisAngle(axis.set(0, 0, 1), -ARM_OUT * k)
    b[`arm${s}`].quaternion
      .setFromEuler(e.set(-fw, 0, 0))
      .multiply(q2.setFromAxisAngle(axis.set(0, 0, 1), out * k))
      .multiply(q2.setFromAxisAngle(axis.set(0, 1, 0), (tw ?? 0) * k))
      .multiply(q1)
    // (across the arm as it was sculpted)
    axis.set(Math.cos(ARM_OUT), Math.sin(ARM_OUT) * k, 0)
    b[`elbow${s}`].quaternion.setFromAxisAngle(axis, -(p[`elbow${s}`] ?? 0.18))
    const [bendBy, sway] = p[`wrist${s}`] ?? [0, 0]
    b[`wrist${s}`].quaternion.setFromAxisAngle(axis.set(0, 0, 1), -bendBy * k).multiply(q2.setFromAxisAngle(axis.set(Math.cos(ARM_OUT), Math.sin(ARM_OUT) * k, 0), -sway))
    b[`fingers${s}`].quaternion.setFromAxisAngle(axis.set(0, 0, 1), -(p[`fingers${s}`] ?? 0.1) * k)
    const [f, o] = p[`thigh${s}`] ?? [0, 0.02]
    b[`thigh${s}`].rotation.set(-f, 0, (o ?? 0.02) * k)
    b[`knee${s}`].rotation.set(p[`knee${s}`] ?? 0.02, 0, 0)
    b[`ankle${s}`].rotation.set(p[`ankle${s}`] ?? 0, 0, 0)
  }
  for (const n of ['hips', 'spine', 'chest', 'neck', 'head'] as const) b[n].rotation.set(...(p[n] ?? [0, 0, 0]))
  b.hips.position.y = d.info.joints.hips[1] + (p.rise ?? 0)
}
export { Color }
