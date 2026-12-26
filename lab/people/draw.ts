import { Bone, BufferAttribute, BufferGeometry, Color, Euler, Group, Matrix4, MeshStandardMaterial, Quaternion, Skeleton, SkinnedMesh, Vector3 } from 'three'
import type { Head } from './pack'
import { ARM_OUT, BONES, PARENT, type Bone as BoneName } from './bones'

// Drawing a made person: one mesh, one material, one draw. The weave of a shirt, the stitches of a knit, the strands of
// hair and the iris of an eye are drawn by the material from where the place is on its garment: sharp from any distance,
// and not a picture to download.

const VERT_HEAD = /* glsl */ `
attribute vec4 aA; attribute vec4 aB; attribute vec3 aUv; attribute vec4 aS; attribute vec4 aT; attribute vec4 aC; attribute vec4 aE;
varying vec4 vA; varying vec4 vB; varying vec3 vUvK; varying vec4 vS; varying vec4 vT; varying vec4 vC; varying vec4 vE;
`
// (aS: from two seams and along them; aT: the pattern's size, its turn, the stitch, wear; aC: the third colour, shine; aE: the thread)
const FRAG_HEAD = /* glsl */ `
varying vec4 vA; varying vec4 vB; varying vec3 vUvK; varying vec4 vS; varying vec4 vT; varying vec4 vC; varying vec4 vE;
float h21( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float vnoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( h21( i ), h21( i + vec2( 1, 0 ) ), f.x ), mix( h21( i + vec2( 0, 1 ) ), h21( i + vec2( 1, 1 ) ), f.x ), f.y ); }
// a band 'w' wide (of 1) round each whole number, its edges as sharp as the screen can show and gone to grey far away
float band( float x, float w ) { float d = fwidth( x ); float f = abs( fract( x - 0.5 ) - 0.5 ); float b = 1.0 - smoothstep( w * 0.5 - d * 0.7, w * 0.5 + d * 0.7, f ); return mix( b, w, smoothstep( 0.35, 0.9, d ) ); }
float wave( float x ) { float d = fwidth( x ); return sin( x * 6.2831853 ) * ( 1.0 - smoothstep( 0.25, 0.7, d ) ); }
float ln( float d, float w ) { float e = fwidth( d ) * 0.8; return 1.0 - smoothstep( w - e, w + e, abs( d ) ); }
float dash( float t, float len, float on ) { float q = t / len; float e = fwidth( q ); return mix( smoothstep( on * 0.5 + e, on * 0.5 - e, abs( fract( q ) - 0.5 ) ), on, smoothstep( 0.4, 1.0, e ) ); }
// a seam's thread: s how far from it and how far along (metres)
float stitchOf( float kind, vec2 s ) { float d = s.x, t = s.y;
  if ( abs( d ) > 0.03 || kind < 0.5 ) return 0.0;
  if ( kind < 1.5 ) return ln( d, 0.0011 ) * dash( t, 0.009, 0.68 );
  if ( kind < 2.5 ) return ( ln( d - 0.0035, 0.0010 ) + ln( d + 0.0035, 0.0010 ) ) * dash( t, 0.009, 0.68 );
  if ( kind < 3.5 ) { float z = abs( fract( t / 0.012 ) - 0.5 ) * 4.0 - 1.0; return ln( ( d - z * 0.0045 ) * 0.62, 0.0009 ); }
  if ( kind < 4.5 ) return max( ln( d + 0.005, 0.0011 ), ln( d, 0.005 ) * dash( t, 0.012, 0.18 ) );
  float a = ( fract( t / 0.012 ) - 0.5 ) * 0.012; return ln( d, 0.0048 ) * max( ln( ( d - a ) * 0.71, 0.0009 ), ln( ( d + a ) * 0.71, 0.0009 ) ); }
float gKind; float gBump; float gGloss; vec3 gSheen;
`
const FRAG_COLOR = /* glsl */ `
vec3 c1 = vA.rgb * vA.rgb; vec3 c2 = vB.rgb * vB.rgb;
float mE = fwidth( vB.a ) * 0.75 + ( vUvK.z < 0.5 ? 0.16 : 1e-4 ); // (lips melt a little into the skin)
float two = smoothstep( 0.5 - mE, 0.5 + mE, vB.a );
gKind = floor( vUvK.z + 0.5 ); gBump = 0.0; gGloss = 0.8; gSheen = vec3( 0.0 );
vec2 uv = vUvK.xy;
bool isCloth = ( gKind > 0.5 && gKind < 5.5 ) || ( gKind > 10.5 && gKind < 13.5 ) || gKind > 15.5;
if ( isCloth ) { float ta = vT.y / 255.0 * 3.14159265; float tc = cos( ta ), ts = sin( ta ); uv = mat2( tc, -ts, ts, tc ) * uv / ( vT.x < 0.5 ? 1.0 : vT.x / 64.0 ); }
vec3 col = mix( c1, c2, two );
float ao = vA.a;
if ( gKind < 0.5 ) { // skin
  gGloss = 0.52; col *= 0.985 + 0.03 * vnoise( uv * 700.0 );
} else if ( gKind < 1.5 ) { // cloth
  float w = wave( uv.x * 420.0 ) * wave( uv.y * 420.0 ); col *= 1.0 + 0.05 * w; col *= 0.97 + 0.06 * vnoise( uv * 60.0 ); gGloss = 0.86; gSheen = col * 0.22;
} else if ( gKind < 2.5 ) { // plaid
  vec2 q = uv / 0.0625;
  float a = band( q.x, 0.42 ), b = band( q.y, 0.42 );
  vec3 p = mix( c1, c2, 0.5 * a + 0.5 * b );
  p *= 1.0 - 0.38 * a * b;
  p = mix( p, vec3( 0.92, 0.86, 0.72 ), 0.5 * max( band( q.x + 0.5, 0.05 ), band( q.y + 0.5, 0.05 ) ) );
  col = mix( p, c1, two ); col *= 1.0 + 0.05 * wave( ( uv.x + uv.y ) * 330.0 ); gGloss = 0.9; gSheen = col * 0.2;
} else if ( gKind < 3.5 ) { // stripes
  col = mix( mix( c1, c2, band( uv.y / 0.042, 0.42 ) ), c1, two ); col *= 1.0 + 0.04 * wave( uv.x * 420.0 ); gGloss = 0.86; gSheen = col * 0.18;
} else if ( gKind < 4.5 ) { // denim
  float tw = wave( ( uv.x + uv.y * 0.6 ) * 480.0 ); float worn = vnoise( uv * vec2( 90.0, 14.0 ) ) * 0.6 + vnoise( uv * vec2( 400.0, 40.0 ) ) * 0.4;
  col = c1 * ( 0.86 + 0.3 * worn + 0.09 * tw ); col = mix( col, c2, two ); gGloss = 0.88; gSheen = col * 0.12;
} else if ( gKind < 5.5 ) { // knit: columns of little v's
  vec2 q = uv * vec2( 95.0, 110.0 ); float side = abs( fract( q.x ) - 0.5 ); float d = max( fwidth( q.x ), fwidth( q.y ) ); float k = 1.0 - smoothstep( 0.14, 0.4, d );
  float v = fract( q.y + side * 1.3 ); float st = smoothstep( 0.0, 0.3, v ) * smoothstep( 1.0, 0.65, v ) * smoothstep( 0.5, 0.32, abs( side - 0.25 ) * 2.0 );
  col *= mix( 0.86, 0.62 + 0.5 * st, k ); gGloss = 0.95; gSheen = col * 0.4;
} else if ( gKind < 6.5 ) { // hair: strands along it
  float s = vnoise( vec2( uv.x * 900.0, uv.y * 9.0 ) ) * 0.55 + vnoise( vec2( uv.x * 2600.0, uv.y * 16.0 ) ) * 0.45; float k = 1.0 - smoothstep( 0.4, 1.4, fwidth( uv.x * 900.0 ) );
  col *= mix( 1.0, 0.66 + 0.68 * s, k ); gGloss = 0.46; gSheen = col * 0.25; ao = mix( ao, ao * ao, 0.6 );
} else if ( gKind < 7.5 ) { // leather
  col *= 0.9 + 0.2 * vnoise( uv * 220.0 ); gGloss = 0.42;
} else if ( gKind < 8.5 ) { gGloss = 0.5; // rubber
} else if ( gKind < 9.5 ) { gGloss = 0.28; // metal
} else if ( gKind < 10.5 ) { // an eye: uv is where it is from the pupil's middle, in balls' radii
  float r = length( uv ); float e = fwidth( r ) * 0.8 + 0.004; float a = atan( uv.y, uv.x );
  vec3 white = vec3( 0.66, 0.61, 0.57 ); white = mix( white, vec3( 0.6, 0.34, 0.29 ), smoothstep( 0.72, 1.1, r ) * 0.5 );
  float iris = 1.0 - smoothstep( 0.6 - 0.035 - e, 0.6 + 0.02 + e, r ); float fib = 0.8 + 0.4 * vnoise( vec2( a * 9.0, r * 5.0 ) );
  vec3 ic = c1 * fib * mix( 0.8, 1.9, smoothstep( 0.35, -0.45, uv.y ) ); ic = mix( ic, c1 * 0.25, smoothstep( 0.44, 0.58, r ) );
  col = mix( white, ic, iris ); col = mix( col, vec3( 0.008 ), 1.0 - smoothstep( 0.27 - e, 0.27 + e, r ) );
  // the lid's own shade over the top of the ball
  col *= mix( 1.0, 0.5, smoothstep( 0.02, 0.46, uv.y ) ); gGloss = 0.12; ao = mix( ao, 1.0, 0.55 );
} else if ( gKind < 11.5 ) { // flowers
  vec2 q = uv / 0.0625; vec2 i = floor( q ); q = fract( q ) - 0.5; vec2 o = vec2( h21( i ), h21( i + 7.3 ) ) - 0.5; q -= o * 0.42;
  float r = length( q ), a = atan( q.y, q.x ) + h21( i + 3.1 ) * 6.28; float e = ( fwidth( uv.x ) + fwidth( uv.y ) ) / 0.0625 + 0.01; float big = 0.6 + 0.4 * h21( i + 1.7 );
  float pet = ( 0.2 + 0.07 * cos( a * 5.0 ) ) * big; float f = 1.0 - smoothstep( pet - e, pet + e, r );
  col = mix( c1, c2, f * step( 0.22, h21( i + 9.9 ) ) ); col = mix( col, vec3( 0.85, 0.52, 0.06 ), ( 1.0 - smoothstep( 0.065 * big - e, 0.065 * big + e, r ) ) * step( 0.22, h21( i + 9.9 ) ) );
  col = mix( col, c1, two ); gGloss = 0.84; gSheen = col * 0.18;
} else if ( gKind < 12.5 ) { // dots
  vec2 q = uv / 0.03125; q.x += 0.5 * mod( floor( q.y ), 2.0 ); q = fract( q ) - 0.5; float r = length( q ); float e = ( fwidth( uv.x ) + fwidth( uv.y ) ) / 0.03125 + 0.01;
  col = mix( mix( c1, c2, 1.0 - smoothstep( 0.2 - e, 0.2 + e, r ) ), c1, two ); gGloss = 0.84; gSheen = col * 0.18;
} else if ( gKind < 13.5 ) { // corduroy
  float w = wave( uv.x * 190.0 ); col *= 0.92 + 0.16 * w; gGloss = 0.92; gSheen = col * 0.45;
} else if ( gKind < 14.5 ) { // straw
  float w = wave( uv.y * 150.0 ), s = wave( uv.x * 120.0 + step( 0.0, w ) * 0.5 ); col = mix( c1 * ( 0.88 + 0.14 * w + 0.1 * s ), c2, two ); gGloss = 0.7;
} else { col *= 0.72 + 0.56 * vnoise( uv * 420.0 ); gGloss = 0.96; gSheen = col * 0.5; } // fur
{ float sk = floor( vT.z + 0.5 ); if ( sk > 0.5 && gKind > 0.5 ) {
  float groove = max( ln( vS.x + 0.009, 0.0012 ), ln( vS.z + 0.009, 0.0012 ) ); float th = max( stitchOf( sk, vS.xy ), stitchOf( sk, vS.zw ) );
  col *= 1.0 - 0.5 * groove; col = mix( col, vE.rgb * vE.rgb, clamp( th, 0.0, 1.0 ) ); } }
diffuseColor.rgb = col;
`
/** How cloth is sewn: the shader's own numbers. */
export const STITCHES = { none: 0, run: 1, double: 2, zigzag: 3, blanket: 4, cross: 5 } as const
export type Stitch = keyof typeof STITCHES
export type Drawn = { root: Group; mesh: SkinnedMesh; bones: Record<BoneName, Bone>; info: Head }

let shared: MeshStandardMaterial | null = null
export function material(): MeshStandardMaterial {
  if (shared) return shared
  const m = new MeshStandardMaterial({ roughness: 1, metalness: 0 })
  m.onBeforeCompile = (s) => {
    s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = aA; vB = aB; vUvK = vec3( aUv.xy * 0.00025, aUv.z ); vS = aS / 16000.0; vT = aT; vC = aC; vE = aE;')
    s.fragmentShader =
      FRAG_HEAD +
      s.fragmentShader
        .replace('#include <color_fragment>', FRAG_COLOR)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gGloss;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gKind > 8.5 && gKind < 9.5 ? 0.9 : 0.0;')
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
