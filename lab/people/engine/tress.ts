import {
  Color,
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
  RGBADepthPacking,
  RGBAFormat,
  UnsignedByteType,
  Vector2,
  Vector3,
} from 'three'
import type { Material } from 'three'
import type { Grown } from './grow'
import type { Hairs } from './strands'

// Drawing hair of single hairs (strands.ts): each a thin band that always shows its broad side, along its points; where those are now
// it reads from the two guides it goes with, so a frame costs the page only the guides. Two draws: the broad dark ones that close the
// head (they cast the shadow) and the fine ones over them, fewer and broader the further off they are.

const HEAD = /* glsl */ `
attribute vec4 look; attribute vec3 by;
uniform highp sampler2D uRest; uniform sampler2D uOut; uniform highp sampler2D uGo; uniform vec3 uMid; uniform float uHigh; uniform float uWide; uniform int uFrom;
varying vec4 vLook; varying vec3 vWay; varying float vAo;
vec4 restAt( int k ) { return texelFetch( uRest, ivec2( clamp( k, 0, LAST ), gl_InstanceID + uFrom ), 0 ); }
vec3 turned( vec4 q, vec3 v ) { return v + 2.0 * cross( q.xyz, cross( q.xyz, v ) + q.w * v ); }
`
/** where the point is, the way the hair goes there, and out of the head */
const PLACE = /* glsl */ `
int k = int( position.x + 0.5 ); float down = position.x / float( LAST );
vec4 r0 = restAt( k - 1 ); vec4 r1 = restAt( k ); vec4 r2 = restAt( k + 1 );
ivec2 ga = ivec2( k, int( by.x + 0.5 ) * 2 ); ivec2 gb = ivec2( k, int( by.y + 0.5 ) * 2 );
vec4 qa = texelFetch( uGo, ga, 0 ); vec4 qb = texelFetch( uGo, gb, 0 ); if ( dot( qa, qb ) < 0.0 ) qb = -qb;
vec4 da = texelFetch( uGo, ga + ivec2( 0, 1 ), 0 ); vec4 db = texelFetch( uGo, gb + ivec2( 0, 1 ), 0 );
vec3 at = mix( turned( qa, r1.xyz + uMid ) * da.w + da.xyz, turned( qb, r1.xyz + uMid ) * db.w + db.xyz, by.z );
vec4 q = normalize( mix( qa, qb, by.z ) );
vec3 way = normalize( turned( q, r2.xyz - r0.xyz ) + 1e-7 );
vec3 away = turned( q, texelFetch( uOut, ivec2( k, gl_InstanceID + uFrom ), 0 ).xyz * 2.0 - 1.0 ); away = normalize( away - way * dot( away, way ) + 1e-6 );
float narrow = look.w > 1.5 ? 1.0 : mix( look.x > 0.004 ? 0.12 : 0.5, 1.0, smoothstep( 0.0, 0.16, down ) ) * ( 1.0 - smoothstep( look.w * 0.72, look.w, down ) );
`
/** the band: across the way it goes and across the way it is looked at, never thinner than a dot of the screen */
const BAND = /* glsl */ `
vec3 tv = normalize( ( viewMatrix * vec4( way, 0.0 ) ).xyz ); vec3 sv = normalize( cross( tv, isOrthographic ? vec3( 0.0, 0.0, 1.0 ) : normalize( -mvPosition.xyz ) ) + 1e-6 );
float dotIs = isOrthographic ? 0.0 : -2.0 * mvPosition.z / ( projectionMatrix[ 1 ][ 1 ] * uHigh );
float wide = max( look.x * da.w * uWide * narrow, dotIs * min( 1.0, narrow * 2.0 ) ); mvPosition.xyz += sv * position.y * wide * 0.5;
`
type Uniforms = Record<string, { value: unknown }>
function drawn(m: Material, u: Uniforms, last: number, depth: boolean) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    const swap = (from: string, to: string) => {
      s.vertexShader = s.vertexShader.replace(`#include <${from}>`, to)
    }
    s.vertexShader = HEAD.replaceAll('LAST', `${last}`) + s.vertexShader
    const place = PLACE.replaceAll('LAST', `${last}`)
    const project = `vec4 mvPosition = viewMatrix * vec4( at, 1.0 ); ${BAND}`
    if (depth) {
      swap('begin_vertex', `${place} vec3 transformed = at;`)
      swap('project_vertex', `${project} gl_Position = projectionMatrix * mvPosition;`)
      return
    }
    swap('beginnormal_vertex', `${place} vec3 objectNormal = away;`)
    swap('defaultnormal_vertex', 'vec3 transformedNormal = ( viewMatrix * vec4( objectNormal, 0.0 ) ).xyz;')
    swap('begin_vertex', 'vec3 transformed = at; vLook = vec4( look.yz, position.y, down ); vAo = r1.w;')
    // (a band is round: its normal leans to its edges)
    swap('project_vertex', `${project} vWay = tv; vNormal = normalize( vNormal + sv * position.y * 0.55 ); gl_Position = projectionMatrix * mvPosition;`)
    s.fragmentShader =
      `uniform vec3 uRoot; uniform vec3 uTip; uniform vec3 uTie; uniform float uWet; uniform float uShine; varying vec4 vLook; varying vec3 vWay; varying float vAo;\n${s.fragmentShader}`
        .replace(
          '#include <color_fragment>',
          'vec3 own = mix( uRoot, uTip, smoothstep( 0.15, 1.0, vLook.w ) * 0.75 ) * ( 0.72 + 0.56 * vLook.x ); own = vLook.y < -0.5 ? uTie : mix( own, vec3( 0.5, 0.485, 0.455 ), vLook.y ) * mix( 1.0, 0.55, uWet ); diffuseColor.rgb = own;',
        )
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;')
        // (light on a hair lies across it, in two bands: one white, from its skin, and one in its own colour, from within: Marschner 2003, as Scheuermann draws it)
        .replace(
          '#include <aomap_fragment>',
          `reflectedLight.indirectDiffuse *= vAo; reflectedLight.directDiffuse *= mix( vAo, 1.0, 0.35 ); reflectedLight.directSpecular *= 0.1 * vAo * uShine; reflectedLight.indirectSpecular *= 0.3 * vAo * uShine;
        #if NUM_DIR_LIGHTS > 0
        { vec3 l = directionalLights[ 0 ].direction; vec3 h = normalize( l + normalize( vViewPosition ) ); float lit = smoothstep( -0.1, 0.5, dot( normal, l ) ) * vAo;
          float a = dot( normalize( vWay + normal * ( 0.1 + 0.25 * ( vLook.x - 0.5 ) ) ), h ); float b = dot( normalize( vWay - normal * 0.18 ), h );
          reflectedLight.directSpecular += ( mix( vec3( 0.05 ), own * 0.35 + 0.03, uWet ) * pow( max( 0.0, 1.0 - a * a ), 40.0 ) + own * 0.22 * pow( max( 0.0, 1.0 - b * b ), 12.0 ) ) * lit * uShine * directionalLights[ 0 ].color; }
        #endif`,
        )
  }
  m.customProgramCacheKey = () => `hair ${last} ${depth}`
}
const SIZE = new Vector2()
/** how many of the fine hairs are drawn, from how near (metres): at twice as far half of them, twice as broad */
const ALL = 1.5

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
      for (let k = 0; k < K; k++) {
        p.push(k, -1, 0, k, 1, 0)
        if (k < K - 1) i.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2)
      }
      g.setAttribute('position', new Float32BufferAttribute(p, 3))
      g.setAttribute('normal', new Float32BufferAttribute(p.map(() => 1), 3)) // prettier-ignore
      g.setIndex(i)
      g.setAttribute('look', new InstancedBufferAttribute(o.look.slice(from * 4, (from + n) * 4), 4))
      g.setAttribute('by', new InstancedBufferAttribute(o.of.slice(from * 3, (from + n) * 3), 3))
      g.instanceCount = n
      const u = { ...this.uniforms, uFrom: { value: from }, uWide: { value: 1 }, uShine: { value: casts ? 0.2 : 1 } }
      const m = new MeshStandardMaterial({ roughness: 0.55, side: DoubleSide })
      drawn(m, u, K - 1, false)
      const mesh = new Mesh(g, m)
      mesh.frustumCulled = false
      mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false
      mesh.receiveShadow = true
      mesh.castShadow = casts
      if (casts) {
        const d = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide })
        drawn(d, u, K - 1, true)
        mesh.customDepthMaterial = d
      }
      mesh.onBeforeRender = (r, _s, cam) => {
        const t = r.getRenderTarget()
        this.uniforms.uHigh.value = t ? t.height : r.getDrawingBufferSize(SIZE).y
        this.uniforms.uWet.value = hairs.wet
        if (!casts) {
          const e = cam.matrixWorld.elements
          const d = hairs.away(e[12], e[13], e[14])
          const share = Math.min(1, Math.max(0.25, ALL / d))
          g.instanceCount = Math.ceil(n * share)
          u.uWide.value = 1 / share
        }
      }
      this.add(mesh)
    }
    part(0, under, true)
    part(under, fine, false)
  }
  get tris() {
    return (this.hairs.grown.k - 1) * 2 * (this.hairs.grown.under + this.hairs.grown.fine)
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
