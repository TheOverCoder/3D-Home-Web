import {
  Color,
  CustomBlending,
  DataTexture,
  DataUtils,
  DoubleSide,
  FloatType,
  Group,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  RGBADepthPacking,
  RGBAFormat,
  SrcAlphaFactor,
  UnsignedByteType,
  Vector2,
  Vector3,
} from 'three'
import type { Material, PerspectiveCamera } from 'three'
import type { Grown } from './grow'
import { CLOSE, PART, type Hairs } from './strands'

// Drawing hair of single hairs (strands.ts): each a thin band that always shows its broad side, along its points; where those are now
// it reads from the two guides it goes with, so a frame costs the page only the guides. Two draws: the broad dark ones that close the
// head (they cast the shadow) and the fine ones over them, fewer and broader the further off they are.
// A band is not a hair but many side by side: its dots say which of them they are, and between them one sees through. So each is as thin
// as a hair may be drawn, has its own shade, its own white and its own end, and costs no corner of its own.

const HEAD = /* glsl */ `
attribute vec4 look; attribute vec3 by;
uniform highp sampler2D uRest; uniform sampler2D uOut; uniform highp sampler2D uGo; uniform vec3 uMid; uniform float uHigh; uniform float uWide; uniform int uFrom;
varying vec4 vLook; varying vec3 vWay; varying float vAo; varying vec2 vWide;
vec4 restAt( int k ) { return texelFetch( uRest, ivec2( clamp( k, 0, LAST ), gl_InstanceID + uFrom ), 0 ); }
vec3 turned( vec4 q, vec3 v ) { return v + 2.0 * cross( q.xyz, cross( q.xyz, v ) + q.w * v ); }
`
/** where the point is, the way the hair goes there, and out of the head */
const PLACE = /* glsl */ `
int k = int( position.x + 0.01 ); float f = position.x - float( k ); float down = position.x / float( LAST );
vec4 r0 = restAt( k - 1 ); vec4 r1 = restAt( k ); vec4 r2 = restAt( k + 1 );
int ga = int( by.x + 0.5 ) * 3; int gb = int( by.y + 0.5 ) * 3;
vec4 qa = texelFetch( uGo, ivec2( k, ga ), 0 ); vec4 qb = texelFetch( uGo, ivec2( k, gb ), 0 );
vec4 da = texelFetch( uGo, ivec2( k, ga + 1 ), 0 ); vec4 db = texelFetch( uGo, ivec2( k, gb + 1 ), 0 );
vec3 rest = r1.xyz; vec3 goes = r2.xyz - r0.xyz;
// (between two points it goes on in a bow: Catmull, Rom 1974)
if ( f > 0.0 ) {
  vec3 r3 = restAt( k + 2 ).xyz; vec3 b2 = 2.0 * r0.xyz - 5.0 * r1.xyz + 4.0 * r2.xyz - r3; vec3 b3 = 3.0 * ( r1.xyz - r2.xyz ) + r3 - r0.xyz;
  rest += 0.5 * f * ( goes + f * ( b2 + f * b3 ) ); goes += f * ( 2.0 * b2 + 3.0 * f * b3 );
  vec4 q2 = texelFetch( uGo, ivec2( k + 1, ga ), 0 ); qa = normalize( mix( qa, dot( qa, q2 ) < 0.0 ? - q2 : q2, f ) ); da = mix( da, texelFetch( uGo, ivec2( k + 1, ga + 1 ), 0 ), f );
  q2 = texelFetch( uGo, ivec2( k + 1, gb ), 0 ); qb = normalize( mix( qb, dot( qb, q2 ) < 0.0 ? - q2 : q2, f ) ); db = mix( db, texelFetch( uGo, ivec2( k + 1, gb + 1 ), 0 ), f );
}
if ( dot( qa, qb ) < 0.0 ) qb = -qb;
vec3 pa = turned( qa, rest + uMid ) * da.w + da.xyz; vec3 pb = turned( qb, rest + uMid ) * db.w + db.xyz;
// (where the two part, one before the shoulder and one behind it, a hair goes with the nearer and not between them)
float share = mix( by.z, step( 0.5, by.z ), smoothstep( PART0, PART1, distance( pa, pb ) ) ); vec3 at = mix( pa, pb, share );
// (the two it goes with lie on a shoulder; straight between them is in it: it goes out to the face each of them is by)
int near = int( position.x + 0.5 ); vec4 fa = texelFetch( uGo, ivec2( near, ga + 2 ), 0 ); vec4 fb = texelFetch( uGo, ivec2( near, gb + 2 ), 0 );
at += ( fa.xyz * max( 0.0, fa.w + CLOSE - dot( fa.xyz, at ) ) * ( 1.0 - share ) + fb.xyz * max( 0.0, fb.w + CLOSE - dot( fb.xyz, at ) ) * share ) * smoothstep( 0.04, 0.15, down );
vec4 q = normalize( mix( qa, qb, share ) );
vec3 way = normalize( turned( q, goes ) + 1e-7 );
vec3 away = turned( q, mix( texelFetch( uOut, ivec2( k, gl_InstanceID + uFrom ), 0 ).xyz, texelFetch( uOut, ivec2( min( k + 1, LAST ), gl_InstanceID + uFrom ), 0 ).xyz, f ) * 2.0 - 1.0 ); away = normalize( away - way * dot( away, way ) + 1e-6 );
float narrow = look.w > 1.5 ? 1.0 : ( look.x > 0.004 ? mix( 0.12, 1.0, smoothstep( 0.0, 0.16, down ) ) * mix( 1.0, 0.5, smoothstep( 0.25, 0.6, down ) ) : mix( 0.5, 1.0, smoothstep( 0.0, 0.05, down ) ) ) * ( 1.0 - smoothstep( look.w * 0.72, look.w, down ) );
`
/** the band: across the way it goes and across the way it is looked at, never thinner than a dot of the screen */
const BAND = /* glsl */ `
vec3 tv = normalize( ( viewMatrix * vec4( way, 0.0 ) ).xyz ); vec3 sv = normalize( cross( tv, isOrthographic ? vec3( 0.0, 0.0, 1.0 ) : normalize( -mvPosition.xyz ) ) + 1e-6 );
float dotIs = isOrthographic ? 0.0 : -2.0 * mvPosition.z / ( projectionMatrix[ 1 ][ 1 ] * uHigh );
float wide = max( look.x * da.w * uWide * narrow, dotIs * min( 1.0, narrow * 2.0 ) ); mvPosition.xyz += sv * position.y * wide * 0.5; WIDE
`
/** how wide a hair is drawn (metres): three times a real one, which no screen shows but from a hand's breadth */
const THIN = 0.00026
const HASH = /* glsl */ `vec3 dice( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) ); q += dot( q, q.yxz + 33.33 ); return fract( ( q.xxy + q.yzz ) * q.zyx ); }`
/** which hair of the band a dot is of, and whether any: `mine` its dice */
const OWN = /* glsl */ `
float many = max( 1.0, floor( vWide.x / uThin + 0.5 ) ); float seed = floor( vLook.x * 4096.0 );
float lane = ( vLook.z * 0.5 + 0.5 ) * many;
// (they do not go quite side by side, but cross a little)
if ( vLook.y > -0.5 ) lane += 0.55 * sin( vLook.w * 17.0 + seed ) + 0.35 * sin( vLook.w * 41.0 + seed * 1.7 );
float dots = max( fwidth( lane ), 1e-4 ); float no = floor( lane ); vec3 mine = dice( vec2( no, seed ) );
float off = abs( fract( lane ) - 0.5 );
// (near: a hair and the way between it and the next; from where they are finer than a dot: as much of it as they cover)
float far = smoothstep( 1.0, 2.0, dots );
float half0 = mix( 0.34, 0.5, mine.z );
float cover = mix( clamp( ( half0 - off ) / dots + 0.5, 0.0, 1.0 ), 0.86, far );
// (the broad ones close the head, and there they are whole; further down, where one may hang by itself, they are hairs as the rest)
float whole = uUnder * ( 1.0 - smoothstep( 0.2, 0.42, vLook.w ) ); cover = mix( cover, 1.0, whole );
// (each ends by itself, and the outer ones are few)
float ends = vWide.y * ( 1.0 - 0.25 * mine.y * mine.y ); cover *= 1.0 - smoothstep( ends - 0.02, ends, vLook.w ); if ( vLook.w < 0.03 * mine.z * ( 1.0 - uUnder ) ) discard;
cover *= mix( step( fract( mine.y * 5.0 + mine.x ), 0.86 - 0.7 * vLook.z * vLook.z ), 1.0, max( far, whole ) );
if ( vLook.y < -0.5 ) cover = 1.0;
if ( cover < mix( 0.03, 0.5, uHard ) ) discard;
float shade = mix( mine.x, vLook.x, 0.15 + 0.6 * far );
vec3 own = mix( uRoot, uTip, smoothstep( 0.15, 1.0, vLook.w ) * 0.75 ) * ( 0.66 + 0.68 * shade );
float white = vLook.y <= 0.0 ? 0.0 : mix( step( fract( mine.x * 7.0 + mine.z ), vLook.y ), vLook.y, far );
own = vLook.y < -0.5 ? uTie : mix( own, vec3( 0.5, 0.485, 0.455 ), white ) * mix( 1.0, 0.55, uWet );
// (a hair is round: darker at its sides)
if ( vLook.y > -0.5 ) own *= mix( 1.0 - 0.9 * off * off * 2.0, 0.9, far );
// (half of it by how many of the dot's own dots it takes, half by mixing: so what it leaves seen is right over a wall and over nothing)
diffuseColor = vec4( own, uHard > 0.5 ? 1.0 : sqrt( cover ) );`
type Uniforms = Record<string, { value: unknown }>
function drawn(m: Material, u: Uniforms, last: number, depth: boolean) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    const swap = (from: string, to: string) => {
      s.vertexShader = s.vertexShader.replace(`#include <${from}>`, to)
    }
    s.vertexShader = HEAD.replaceAll('LAST', `${last}`) + s.vertexShader
    const place = PLACE.replaceAll('LAST', `${last}`).replaceAll('CLOSE', `${CLOSE}`).replaceAll('PART0', `${PART[0]}`).replaceAll('PART1', `${PART[1]}`)
    const project = `vec4 mvPosition = viewMatrix * vec4( at, 1.0 ); ${BAND.replace('WIDE', depth ? '' : 'vWide = vec2( look.x * uWide, min( 1.0, look.w ) );')}`
    if (depth) {
      swap('begin_vertex', `${place} vec3 transformed = at;`)
      swap('project_vertex', `${project} gl_Position = projectionMatrix * mvPosition;`)
      return
    }
    swap('beginnormal_vertex', `${place} vec3 objectNormal = away;`)
    swap('defaultnormal_vertex', 'vec3 transformedNormal = ( viewMatrix * vec4( objectNormal, 0.0 ) ).xyz;')
    swap('begin_vertex', 'vec3 transformed = at; vLook = vec4( look.yz, position.y, down ); vAo = r1.w;')
    // (a band is round: its normal leans to its edges)
    swap('project_vertex', `${project} vWay = tv; vNormal = normalize( vNormal + sv * position.y * 0.35 ); gl_Position = projectionMatrix * mvPosition;`)
    s.fragmentShader =
      `uniform vec3 uRoot; uniform vec3 uTip; uniform vec3 uTie; uniform float uWet; uniform float uShine; uniform float uThin; uniform float uUnder; uniform float uHard; varying vec4 vLook; varying vec3 vWay; varying float vAo; varying vec2 vWide;
${HASH}
${s.fragmentShader}`
        .replace('#include <color_fragment>', OWN)
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;')
        // (light on a hair lies across it, in two bands: one white, from its skin, and one in its own colour, from within: Marschner 2003, as Scheuermann draws it)
        .replace(
          '#include <aomap_fragment>',
          `reflectedLight.indirectDiffuse *= vAo; reflectedLight.directDiffuse *= mix( vAo, 1.0, 0.35 ); reflectedLight.directSpecular *= 0.1 * vAo * uShine; reflectedLight.indirectSpecular *= 0.3 * vAo * uShine;
        #if NUM_DIR_LIGHTS > 0
        { vec3 l = directionalLights[ 0 ].direction; vec3 h = normalize( l + normalize( vViewPosition ) ); float lit = smoothstep( -0.1, 0.5, dot( normal, l ) ) * vAo;
          float a = dot( normalize( vWay + normal * ( 0.1 + 0.3 * ( mine.x - 0.5 ) ) ), h ); float b = dot( normalize( vWay - normal * 0.18 ), h );
          reflectedLight.directSpecular += ( mix( vec3( 0.05 ), own * 0.35 + 0.03, uWet ) * pow( max( 0.0, 1.0 - a * a ), 40.0 ) + own * 0.22 * pow( max( 0.0, 1.0 - b * b ), 12.0 ) ) * lit * uShine * directionalLights[ 0 ].color; }
        #endif`,
        )
  }
  m.customProgramCacheKey = () => `hair ${last} ${depth}`
}
const SIZE = new Vector2()
/** how many of the fine hairs are drawn, from how near (metres): at twice as far half of them, twice as broad */
const ALL = 1.5
/** where a dot of the screen is so big on them (metres), the hairs in a band begin to be seen no more, and are not; and how wide the band is then, of what it is near by */
const SEEN = [0.00042, 0.0006]
const NARROW = 0.45

export class Tress extends Group {
  private readonly go: DataTexture
  private readonly uniforms: Uniforms
  private told = -1
  constructor(
    readonly hairs: Hairs,
    root: readonly number[],
    tip: readonly number[],
    tie: readonly number[],
  ) {
    super()
    const o: Grown = hairs.grown
    const { k: K, under, fine } = o
    // (half the numbers' room is enough for how far a point is from the head's middle: a tenth of a millimetre)
    const rest = new Uint16Array(o.at.length)
    for (let i = 0; i < rest.length; i++) rest[i] = DataUtils.toHalfFloat(o.at[i] - (i % 4 < 3 ? o.mid[i % 4] : 0))
    const of = (d: Uint16Array<ArrayBuffer> | Float32Array<ArrayBuffer> | Uint8Array<ArrayBuffer>, h: number) => {
      const t = new DataTexture(d, K, h, RGBAFormat, d instanceof Uint8Array ? UnsignedByteType : d instanceof Uint16Array ? HalfFloatType : FloatType)
      t.needsUpdate = true
      return t
    }
    this.go = of(hairs.go, hairs.go.length / 4 / K)
    this.uniforms = {
      uRest: { value: of(rest, under + fine) },
      uOut: { value: of(o.out, under + fine) },
      uGo: { value: this.go },
      uMid: { value: new Vector3(...o.mid) },
      uHigh: { value: 1000 },
      uRoot: { value: new Color().setRGB(root[0], root[1], root[2]) },
      uTie: { value: new Color().setRGB(tie[0], tie[1], tie[2]) },
      uTip: { value: new Color().setRGB(tip[0], tip[1], tip[2]) },
      uWet: { value: 0 },
    }
    const part = (from: number, n: number, casts: boolean) => {
      const g = new InstancedBufferGeometry()
      const [p, i]: number[][] = [[], []]
      // (a curl has twice as many places along it from near, that it has no corners; the rest only their points: the second part of the list)
      const N = (K - 1) * 2
      for (let k = 0; k <= N; k++) p.push(k / 2, -1, 0, k / 2, 1, 0)
      for (const by of [1, 2]) for (let k = 0; k < N; k += by) i.push(k * 2, k * 2 + 1, (k + by) * 2, k * 2 + 1, (k + by) * 2 + 1, (k + by) * 2)
      const fine6 = N * 6
      g.setAttribute('position', new Float32BufferAttribute(p, 3))
      g.setAttribute('normal', new Float32BufferAttribute(p.map(() => 1), 3)) // prettier-ignore
      g.setIndex(i)
      g.setAttribute('look', new InstancedBufferAttribute(o.look.slice(from * 4, (from + n) * 4), 4))
      g.setAttribute('by', new InstancedBufferAttribute(o.of.slice(from * 3, (from + n) * 3), 3))
      g.instanceCount = n
      const u = { ...this.uniforms, uFrom: { value: from }, uWide: { value: 1 }, uShine: { value: casts ? 0.2 : 1 }, uThin: { value: THIN }, uUnder: { value: casts ? 1 : 0 }, uHard: { value: 0 } }
      const m = new MeshStandardMaterial({
        roughness: 0.55,
        side: DoubleSide,
        alphaToCoverage: true,
        blending: CustomBlending,
        blendSrc: SrcAlphaFactor,
        blendDst: OneMinusSrcAlphaFactor,
        blendSrcAlpha: OneFactor,
        blendDstAlpha: OneMinusSrcAlphaFactor,
      })
      drawn(m, u, K - 1, false)
      const mesh = new Mesh(g, m)
      mesh.frustumCulled = false
      mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false
      mesh.receiveShadow = true
      mesh.castShadow = casts
      // (after all that is solid, which is seen between them)
      mesh.renderOrder = casts ? 1 : 2
      if (casts) {
        const d = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide })
        drawn(d, u, K - 1, true)
        mesh.customDepthMaterial = d
      }
      mesh.onBeforeRender = (r, _s, cam) => {
        const t = r.getRenderTarget()
        this.uniforms.uHigh.value = t ? t.height : r.getDrawingBufferSize(SIZE).y
        this.uniforms.uWet.value = hairs.wet
        u.uHard.value = (t ? t.samples : r.getContext().getContextAttributes()?.antialias) ? 0 : 1
        const e = cam.matrixWorld.elements
        const d = hairs.away(e[12], e[13], e[14])
        // (and not much finer than a dot of the screen: twice as broad, and twice again, that they do not change with every step)
        const dot = ((cam as PerspectiveCamera).isPerspectiveCamera ? d : 1) * (2 / (cam.projectionMatrix.elements[5] * (this.uniforms.uHigh.value as number)))
        u.uThin.value = THIN * 2 ** Math.max(0, Math.ceil(Math.log2((dot * 0.75) / THIN)))
        // (near, a band is broad and its hairs are seen in it; from further off they are finer than a dot, and it is as thin as one
        // itself. Curls take half the bands near by, with twice the places along them)
        const close = dot < SEEN[0]
        if (o.curl && close) g.setDrawRange(0, fine6)
        else g.setDrawRange(fine6, fine6 / 2)
        if (!casts) {
          const share = Math.min(1, Math.max(0.25, ALL / d))
          g.instanceCount = Math.ceil(n * share * (o.curl && close ? 0.5 : 1))
          u.uWide.value = (1 / share) * (o.curl ? (close ? 1 : NARROW) : 1 - (1 - NARROW) * Math.min(1, Math.max(0, (dot - SEEN[0]) / (SEEN[1] - SEEN[0]))))
        }
      }
      this.add(mesh)
    }
    part(0, under, true)
    part(under, fine, false)
  }
  /** the triangles of it from near */
  get tris() {
    const { k, under, fine, curl } = this.hairs.grown
    return (k - 1) * 2 * (curl ? under * 2 + fine : under + fine)
  }
  /** What the guides did since it was drawn last. */
  tell() {
    if (this.told === this.hairs.told) return
    this.told = this.hairs.told
    this.go.needsUpdate = true
  }
  dispose() {
    for (const t of ['uRest', 'uOut', 'uGo']) (this.uniforms[t].value as DataTexture).dispose()
    for (const m of this.children as Mesh[]) {
      m.geometry.dispose()
      ;(m.material as Material).dispose()
      m.customDepthMaterial?.dispose()
    }
  }
}
