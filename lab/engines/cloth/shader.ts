import { ClampToEdgeWrapping, DataArrayTexture, DataTexture, FloatType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three'
import { LEG_AT } from '../../people/cut'
import { SIDE } from './motifs'
import { ALL_ROUND, EDGE_FROM, EDGE_ROW, HIGH, pictures, PRINT_ROW, PRINTS_A_ROW, STEPS, WIDE } from './patterns'
import { LAYERS, PLACE_NAMES, PLACES, PRINT_NAMES, PRINT_SIDE, SIZES, want, type PrintName } from './prints'

// How cloth is drawn: from where a place is on its garment (metres, `uv`) and the cloth's own row (patterns.ts). A few
// ways only: bands, a drawing without an end, a chart of stitches, drawings in rows, patches of chance, patchwork; then
// how the cloth is made (its weave), how worn it is, and what is sewn along its edges. Everything is averaged over the
// pixel it falls on (bands by their running sums, stitches by smaller pictures, drawings by their share), so nothing
// shimmers from afar. Used by the people's material; anything else of cloth may use the same words.

/** What the shader reads: the rows, the drawings, and the prints (large, and drawn only once somebody wears one). One of
 *  each for everybody. */
type Uniforms = { uCloth: { value: DataTexture }; uMotif: { value: DataArrayTexture }; uPrint: { value: DataArrayTexture } }
const layers = (data: Uint8Array<ArrayBuffer>, side: number, n: number, wrap: typeof RepeatWrapping | typeof ClampToEdgeWrapping) => {
  const t = new DataArrayTexture(data, side, side, n)
  t.format = RGBAFormat
  t.type = UnsignedByteType
  t.wrapS = t.wrapT = wrap
  t.minFilter = LinearMipmapLinearFilter
  t.magFilter = LinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}
export function clothUniforms(): Uniforms {
  if (uniforms) return uniforms
  const q = pictures()
  const rows = new DataTexture(q.rows, WIDE, HIGH, RGBAFormat, FloatType)
  rows.minFilter = rows.magFilter = NearestFilter
  rows.needsUpdate = true
  uniforms = { uCloth: { value: rows }, uMotif: { value: layers(q.motifs, SIDE, q.layers, RepeatWrapping) }, uPrint: { value: prints ?? layers(new Uint8Array(4), 1, 1, ClampToEdgeWrapping) } }
  return uniforms
}
let uniforms: Uniforms | null = null
let prints: DataArrayTexture | null = null
const had = new Set<number>()
/** Somebody wears this print: its picture is made if it is not there yet (the first one makes room for all). */
export function wantPrint(n: PrintName) {
  prints ??= layers(new Uint8Array(PRINT_SIDE * PRINT_SIDE * 4 * LAYERS), PRINT_SIDE, LAYERS, RepeatWrapping)
  if (want(prints.image.data as Uint8Array, had, PRINT_NAMES.indexOf(n))) prints.needsUpdate = true
  if (uniforms) uniforms.uPrint.value = prints
}

/** Which place each corner's print is at, and how far sideways from its middle the corner is (metres): for the vertex
 *  shader. Sets `at` and `off`; `off` is right only where `off` tells nothing of the far side (`far` above 0 there). */
const f = (v: number) => (Number.isInteger(v) ? `${v}.0` : `${v}`)
const place = (n: keyof typeof PLACES) => f(PLACE_NAMES.indexOf(n))
export const PRINT_VERT = /* glsl */ `
float key = aUv.z < 0.0 ? aUv.z + 65536.0 : aUv.z, print = floor( key / 128.0 ), side = 0.0, far = 0.0; key -= print * 128.0;
if ( print > 0.5 ) {
  float at = mod( print - 1.0, ${f(PLACE_NAMES.length)} ), x = aUv.x * 0.00025, way = position.x < 0.0 ? -1.0 : 1.0; bool behind = position.z < 0.0;
  #ifndef USE_SKINNING
    way = 1.0; behind = at == ${place('back')};
  #endif
  if ( at == ${place('back')} ) {
    #ifdef USE_SKINNING
      side = - atan( position.x, abs( position.z ) ) * 0.17;
    #else
      side = x;
    #endif
    far = behind ? 0.0 : 0.25;
  } else if ( at == ${place('sleeve')} ) { side = x - ${f(PLACES.sleeve.x)}; far = way < 0.0 || abs( side ) > 0.1 ? 0.25 : 0.0; }
  else if ( at == ${place('elbows')} ) { side = x > 0.0 ? 0.1875 - x : - 0.1875 - x; far = abs( x ) < 0.08 ? 0.25 : 0.0; }
  else if ( at == ${place('knee')} || at == ${place('knees')} || at == ${place('shin')} ) { float leg = x < 0.0 ? - 1.0 : 1.0; side = x - leg * ${f(LEG_AT)} - ( at == ${place('shin')} ? ${f(PLACES.shin.x)} : 0.0 ); far = abs( side ) > 0.08 || ( at != ${place('knees')} && leg < 0.0 ) ? 0.25 : 0.0; }
  else { side = x - ( ${(['heart', 'neck', 'pocket', 'skirt', 'low'] as const).map((n) => `at == ${place(n)} ? ${f(PLACES[n].x)} : `).join('')}0.0 ); far = behind ? 0.25 : 0.0; }
}
`
export const CLOTH_HEAD = /* glsl */ `
uniform highp sampler2D uCloth; uniform highp sampler2DArray uMotif; uniform highp sampler2DArray uPrint;
float h21( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float vnoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( h21( i ), h21( i + vec2( 1, 0 ) ), f.x ), mix( h21( i + vec2( 0, 1 ) ), h21( i + vec2( 1, 1 ) ), f.x ), f.y ); }
// the same, coming round again after 'n' sideways: it closes behind a garment
float ring( vec2 p, float n ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); float a = mod( i.x, n ), b = mod( i.x + 1.0, n );
  return mix( mix( h21( vec2( a, i.y ) ), h21( vec2( b, i.y ) ), f.x ), mix( h21( vec2( a, i.y + 1.0 ) ), h21( vec2( b, i.y + 1.0 ) ), f.x ), f.y ); }
float ring3( vec2 p, float n ) { return ring( p, n ) * 0.55 + ring( p * 2.0 + 3.7, n * 2.0 ) * 0.29 + ring( p * 4.0 + 9.1, n * 4.0 ) * 0.16; }
// a wave of 1, gone when a pixel is as wide ('f': how much of it a pixel covers)
float wave( float x, float f ) { return sin( x * 6.2831853 ) * ( 1.0 - smoothstep( 0.2, 0.6, f ) ); }
// how much of a pixel 'f' wide is on the line of half width 'w' that is 'd' away
float cut( float d, float w, float f ) { f = max( f, 1e-6 ); return clamp( ( min( d + f * 0.5, w ) - max( d - f * 0.5, - w ) ) / f, 0.0, 1.0 ); }
// the same for the first 'p' of every whole number
float on( float x, float p, float f ) { f = max( f, 1e-3 ); float a = x - f * 0.5, b = x + f * 0.5; return ( ( floor( b ) - floor( a ) ) * p + min( fract( b ), p ) - min( fract( a ), p ) ) / f; }
vec4 word( int at, int row ) { return texelFetch( uCloth, ivec2( at, row ), 0 ); }
// bands: the running sum of each colour, so what a pixel covers is one subtraction
vec3 sumTo( float x, int row ) { float n = floor( x ), t = ( x - n ) * ${f(STEPS)}; float i = min( floor( t ), ${f(STEPS - 1)} ); int k = 4 + int( i );
  return n * word( ${STEPS + 4}, row ).rgb + mix( word( k, row ).rgb, word( k + 1, row ).rgb, t - i ); }
vec3 bands( float x, float f, int row ) { f = max( f, 0.004 ); return ( sumTo( x + 0.5 * f, row ) - sumTo( x - 0.5 * f, row ) ) / f; }
// a drawing: how much of each layer is at p (0 to 1), a pixel being 'f' of it
// ('bold': thin lines lose themselves in the smaller pictures; this much is given back)
vec4 drawing( float layer, vec2 p, float f, float bold ) { vec4 s = textureLod( uMotif, vec3( p, layer ), log2( max( f * ${f(SIDE * 0.55)}, 1.0 ) ) ); return clamp( ( s - 0.5 + bold ) * 0.25 / max( f, 0.006 ) + 0.5, 0.0, 1.0 ); }
vec4 drawing( float layer, vec2 p, float f ) { return drawing( layer, p, f, 0.0 ); }
vec3 layered( vec4 c ) { return vec3( c.r * ( 1.0 - c.g ), c.g, c.b * ( 1.0 - c.r ) * ( 1.0 - c.g ) ); }
vec2 spin( vec2 p, float a ) { float c = cos( a ), s = sin( a ); return vec2( c * p.x - s * p.y, s * p.x + c * p.y ); }
float gKind; float gBump; float gGloss; float gMetal; vec3 gSheen; vec2 gTilt; vec2 gSlope; vec2 gAt; bool gCloth;

// ── the colours: how much of the second, the third and the fourth is here, and how much a dark line covers (w) ──
vec4 pattern( int row, vec4 a, vec2 uv, vec2 fu ) {
  float every = a.y; vec4 b = word( 1, row ), mean = word( 3, row ); vec2 q = uv / every, f = fu / every; float fm = max( f.x, f.y );
  if ( a.x < 1.5 ) { // bands
    if ( b.x < 0.5 ) return vec4( bands( q.y, f.y, row ), 0.0 );
    if ( b.x < 1.5 ) return vec4( bands( q.x, f.x, row ), 0.0 );
    if ( b.x < 2.5 ) { vec3 u = bands( q.x, f.x, row ), v = bands( q.y, f.y, row ); float t = 0.5 + 0.5 * wave( ( uv.x + uv.y ) * 384.0, ( fu.x + fu.y ) * 384.0 ); return vec4( mix( u, v, 0.5 + 0.34 * ( t - 0.5 ) ), 0.0 ); }
    if ( b.x < 3.5 ) { float z = abs( fract( q.x ) - 0.5 ); return vec4( bands( q.y + z, f.x + f.y, row ), 0.0 ); }
    if ( b.x < 4.5 ) { vec2 k = uv * 32.0; float side = step( 0.5, fract( k.x ) ); float n = q.y + ( side > 0.5 ? q.x : - q.x + 0.5 ); float e = f.x + f.y; float edge = mix( 1.0 - smoothstep( 0.03, 0.06, abs( fract( k.x * 2.0 + 0.5 ) - 0.5 ) ), 0.12, smoothstep( 0.05, 0.2, fu.x * 64.0 ) ); return vec4( bands( n, e, row ), 0.34 * edge ); }
    return vec4( bands( q.x + q.y, f.x + f.y, row ), 0.0 );
  }
  float far = smoothstep( 0.3, 0.8, fm );
  if ( a.x < 2.5 ) { vec4 c = drawing( b.x, q, fm, b.y * smoothstep( 0.012, 0.055, fm ) ); return mix( vec4( layered( c ), c.a ), vec4( mean.rgb, 0.0 ), smoothstep( 0.1, 0.42, fm ) ); }
  if ( a.x < 3.5 ) { // a chart: 64 stitches each way
    vec2 t = q * 64.0, ft = max( f * 64.0, 1e-4 ); vec3 c;
    if ( b.y < 0.5 ) { // knitted: each stitch a little v
      float side = abs( fract( t.x ) - 0.5 ); vec2 cell = vec2( floor( t.x ), floor( t.y + side * 1.1 - 0.3 ) );
      float k = 1.0 - smoothstep( 0.35, 0.8, max( ft.x, ft.y ) ); c = texelFetch( uMotif, ivec3( ivec2( mod( cell, 64.0 ) ), int( b.x ) ), 0 ).rgb;
      return vec4( mix( textureLod( uMotif, vec3( q, b.x ), log2( max( max( ft.x, ft.y ), 1.0 ) ) ).rgb, c, k ), 0.0 );
    }
    vec2 s = floor( t + 0.5 ); t = s + clamp( ( t - s ) / ft, - 0.5, 0.5 );
    return vec4( textureLod( uMotif, vec3( t / 64.0, b.x ), log2( max( max( ft.x, ft.y ), 1.0 ) ) ).rgb, 0.0 );
  }
  if ( a.x < 4.5 ) { // drawings in rows
    vec4 of = word( 2, row ); float how = mod( b.z, 64.0 ), rows = floor( how / 8.0 ), turn = mod( how, 8.0 ), skip = floor( b.z / 64.0 ) * 0.01; vec4 c = vec4( 0.0 );
    vec2 qq = q; if ( rows > 0.5 && rows < 1.5 ) qq.x += 0.5 * mod( floor( qq.y ), 2.0 );
    vec2 i = floor( qq ); if ( rows > 0.5 && rows < 1.5 ) i.x = mod( i.x, 2.0 );
    float h = h21( i + 1.7 ), g = h21( i + 7.3 ), l = h21( i + 13.9 );
    vec2 p = fract( qq ) - 0.5; if ( rows > 1.5 ) p -= ( vec2( h21( i + 3.1 ), h21( i + 5.9 ) ) - 0.5 ) * ( 1.0 - b.y ) * 0.96;
    p /= b.y; if ( turn > 0.5 && turn != 2.0 && h > 0.5 ) p.x = - p.x;
    if ( turn > 1.5 ) p = spin( p, turn < 2.5 ? g * 6.283 : turn < 3.5 ? floor( g * 4.0 ) * 1.5707963 : ( g - 0.5 ) * 0.9 );
    if ( l >= skip && max( abs( p.x ), abs( p.y ) ) < 0.5 ) { int n = int( floor( fract( h * 7.0 + g ) * b.x ) ); c = drawing( n == 0 ? of.x : n == 1 ? of.y : n == 2 ? of.z : of.w, p + 0.5, fm / b.y ); }
    if ( b.w >= 0.0 ) { // a small one in the gaps
      vec2 r = qq + ( rows > 0.5 && rows < 1.5 ? vec2( 0.5, 0.0 ) : vec2( 0.5 ) ); float size = fract( b.w ); vec2 m = floor( r ); if ( rows > 0.5 && rows < 1.5 ) m.x = mod( m.x, 2.0 ); r = ( fract( r ) - 0.5 ) / size; if ( turn > 0.5 ) r = spin( r, ( h21( vec2( mod( m.x, 2.0 ), m.y ) + 2.3 ) - 0.5 ) * 1.6 );
      if ( max( abs( r.x ), abs( r.y ) ) < 0.5 ) c = max( c, drawing( floor( b.w ), r + 0.5, fm / size ) ); }
    return mix( vec4( layered( c ), c.a ), vec4( mean.rgb, 0.0 ), far );
  }
  // patches of chance (they close after half a metre)
  float n = b.y; vec2 p = q * n; float e = fm * n * 1.6;
  if ( b.x < 0.5 ) { p += 0.7 * vec2( ring( p * 2.0 + 5.0, n * 2.0 ), ring( p * 2.0 + 11.0, n * 2.0 ) ); float u = ring3( p, n ), v = ring3( p + 17.0, n ), w = ring3( p + 31.0, n ); e = max( e, 0.012 );
    float x = smoothstep( 0.5 - e, 0.5 + e, u ), y = smoothstep( 0.55 - e, 0.55 + e, v ), z = smoothstep( 0.62 - e, 0.62 + e, w ); return vec4( x * ( 1.0 - y ) * ( 1.0 - z ), y * ( 1.0 - z ), z, 0.0 ); }
  if ( b.x < 1.5 ) { p += 0.9 * vec2( ring3( p + 5.0, n ), ring3( p + 11.0, n ) ); float u = ring3( p, n ), v = ring3( p + 17.0, n ), w = ring3( p + 31.0, n );
    float x = smoothstep( 0.42, 0.6, u ), y = smoothstep( 0.5, 0.62, v ) * 0.85, z = smoothstep( 0.55, 0.66, w ) * 0.8; float rim = 0.16 * ( exp( - pow( ( u - 0.47 ) * 40.0, 2.0 ) ) + exp( - pow( ( v - 0.54 ) * 45.0, 2.0 ) ) ) * ( 1.0 - far );
    x *= 0.55 + 0.45 * smoothstep( 0.42, 0.75, u ); return vec4( x * ( 1.0 - y ) * ( 1.0 - z ), y * ( 1.0 - z ), z, rim ); }
  if ( b.x < 2.5 ) { // tied and dyed: rings round the middle of the chest, and round again beside it
    vec2 o = fract( q + vec2( 0.5, 0.0 ) ) - 0.5; float r = length( o ), t = atan( o.y, o.x ), m = ring3( p, n ); float s = r * 5.0 + ( m - 0.5 ) * 1.1 + 0.05 * cos( t * 12.0 ) * smoothstep( 0.02, 0.2, r );
    float x = smoothstep( - 0.1, 0.35, sin( s * 6.283 ) ), y = smoothstep( 0.45, 0.8, sin( s * 6.283 * 0.5 + 2.4 ) ), z = smoothstep( 0.6, 0.9, sin( s * 6.283 * 0.5 + 5.2 ) ); x *= 0.7 + 0.3 * m; return vec4( x * ( 1.0 - y ) * ( 1.0 - z ), y * ( 1.0 - z ), z, 0.0 ); }
  if ( b.x < 3.5 ) { p += 1.3 * vec2( ring3( p + 5.0, n ), ring3( p + 11.0, n ) ); float u = abs( ring3( p, n ) - 0.5 ), v = abs( ring3( p * 2.0 + 17.0, n * 2.0 ) - 0.5 ); return vec4( clamp( exp( - u * u * 900.0 ) + 0.5 * exp( - v * v * 2500.0 ), 0.0, 1.0 ) * 0.8, 0.0, 0.0, 0.0 ); }
  if ( b.x < 4.5 ) { p += 0.5 * vec2( ring( p * 2.0 + 5.0, n * 2.0 ), ring( p * 2.0 + 11.0, n * 2.0 ) ); float u = ring( p, n ) * 0.8 + ring( p * 2.0 + 3.7, n * 2.0 ) * 0.2; e = max( e, 0.012 ); return vec4( smoothstep( 0.55 - e, 0.55 + e, u ), 0.0, 0.0, 0.0 ); }
  { vec2 i = floor( q * vec2( 0.4, 0.8 ) ), o = fract( q * vec2( 0.4, 0.8 ) ) - 0.5; float h = h21( i ), g = 1.0 - smoothstep( 0.2, 0.5, length( o ) ); float m = ring( uv * 96.0, 96.0 ); return vec4( mix( vec3( 0.25 * m + step( 0.84, h ) * g * 0.45, step( h, 0.1 ) * g * 0.5, 0.0 ), mean.rgb, smoothstep( 0.2, 0.6, fm * 0.8 ) ), 0.0 ); } // flecks
}

// ── how the cloth is made: its threads, its folds, how it takes light ──
vec3 made( float s, vec3 col, vec2 uv, vec2 fu ) {
  float fm = max( fu.x, fu.y ), fs = fu.x + fu.y; gGloss = 0.86; gSheen = col * 0.2; col *= 0.97 + 0.06 * vnoise( uv * 60.0 );
  if ( s < 0.5 ) { col *= 1.0 + 0.05 * wave( uv.x * 420.0, fu.x * 420.0 ) * wave( uv.y * 420.0, fu.y * 420.0 ); return col; }
  if ( s < 1.5 ) { col *= 1.0 + 0.075 * wave( ( uv.x + uv.y ) * 336.0, fs * 336.0 ); return col; } // twill
  if ( s < 4.5 ) { // knitted: columns of little v's; ribs and plaits over them
    vec2 q = uv * vec2( s < 2.5 ? 96.0 : 128.0, s < 2.5 ? 110.0 : 140.0 ); float f = max( fu.x * 128.0, fu.y * 140.0 ), k = 1.0 - smoothstep( 0.16, 0.6, f ), lift = 0.0, body = 1.0; gGloss = 0.95; gSheen = col * 0.4;
    if ( s > 3.5 ) { // plaits: two strands go round one another, and between the plaits the back of the knit
      float n = 16.0, u = fract( uv.x * n ) - 0.5, t = uv.y * n * 0.62; float x = 0.15 * sin( t * 6.283 ), over = cos( t * 6.283 ); float a = ( u - x ) / 0.17, b = ( u + x ) / 0.17; float ha = sqrt( max( 0.0, 1.0 - a * a ) ), hb = sqrt( max( 0.0, 1.0 - b * b ) ); ha += ha > 0.0 ? 0.3 * over : 0.0; hb -= hb > 0.0 ? 0.3 * over : 0.0;
      float far = smoothstep( 0.15, 0.5, fu.x * n * 3.0 ); lift = max( max( ha, hb ), 0.0 ); body = mix( 0.6 + 0.44 * lift, 0.84, far ); gBump = 0.0026 * lift * ( 1.0 - far ); q.x = uv.x * 128.0 + ( ha > hb ? - x : x ) * 8.0; if ( lift <= 0.0 ) { float side = abs( u ) - 0.42; body *= mix( 1.0 + 0.2 * smoothstep( 0.035, 0.0, abs( side ) ), 1.0, far ); } }
    else if ( s > 2.5 ) { float r = abs( fract( uv.x * 64.0 ) - 0.5 ) * 2.0, far = smoothstep( 0.2, 0.6, fu.x * 64.0 ); lift = smoothstep( 0.25, 0.75, r ); body = mix( 0.66 + 0.4 * lift, 0.88, far ); gBump = 0.0014 * lift * ( 1.0 - far ); }
    float side = abs( fract( q.x ) - 0.5 ), v = fract( q.y + side * 1.3 ), st = smoothstep( 0.0, 0.3, v ) * smoothstep( 1.0, 0.65, v ) * smoothstep( 0.5, 0.32, abs( side - 0.25 ) * 2.0 );
    gBump += 0.0007 * st * k; return col * body * mix( 0.86, 0.62 + 0.5 * st, k );
  }
  if ( s < 5.5 ) { float w = wave( uv.x * 192.0, fu.x * 192.0 ); gBump = 0.0005 * w; gGloss = 0.92; gSheen = col * 0.45; return col * ( 0.92 + 0.16 * w ); } // corduroy
  if ( s < 6.5 ) { vec2 q = abs( fract( uv * 96.0 ) - 0.5 ) * 2.0; float far = smoothstep( 0.25, 0.8, fm * 96.0 ), h = max( q.x, q.y ); gBump = 0.0014 * h * h * ( 1.0 - far ); return col * mix( 0.72 + 0.34 * h * h, 0.9, far ); } // waffle
  if ( s < 7.5 || ( s > 17.5 && s < 18.5 ) ) { // quilted: diamonds, or bands one over the other
    vec2 q = s < 7.5 ? vec2( uv.x + uv.y, uv.x - uv.y ) * 16.0 : vec2( 0.5, uv.y * 20.0 ); vec2 z = fract( q ) - 0.5, d = abs( z ); float e = 0.5 - max( d.x, d.y ), fq = fs * ( s < 7.5 ? 16.0 : 20.0 ), far = smoothstep( 0.3, 1.0, fq ), puff;
    // (how it slopes is worked out, not read from the pixels beside it: a valley stays a clean line from near)
    if ( s < 7.5 ) { vec2 c = cos( d * 3.14159 ), n = sin( d * 3.14159 ); float k = c.x * c.y + 0.03; puff = pow( k, 0.42 ); vec2 g = - 1.32 * pow( k, - 0.58 ) * vec2( n.x * c.y, c.x * n.y ) * sign( z ) * 16.0; gSlope = vec2( g.x + g.y, g.x - g.y ) * 0.007; }
    else { puff = 1.0 - exp( - e * 9.0 ); gSlope = vec2( 0.0, - sign( z.y ) * 9.0 * exp( - e * 9.0 ) * 20.0 * 0.009 ); }
    gSlope *= ( 1.0 - far ) * smoothstep( 0.0, max( fq * 1.6, 0.03 ), e );
    float t = s < 7.5 ? ( d.x > d.y ? q.y : q.x ) * 7.0 : uv.x * 112.0; float line = cut( e, 0.018, fs * 16.0 ) * on( t, 0.66, fs * 112.0 ); gGloss = s < 7.5 ? 0.78 : 0.5; gSheen = col * 0.25;
    if ( s > 7.5 ) { float w = ring( vec2( uv.x * 64.0, floor( q.y ) * 7.0 + d.y * 2.0 ), 64.0 ); gBump += 0.002 * w * ( 1.0 - puff ) * ( 1.0 - far ); }
    return col * mix( 0.62 + 0.42 * puff, 0.95, far ) * ( 1.0 - 0.25 * line ); }
  if ( s < 8.5 ) { float n = vnoise( uv * vec2( 26.0, 9.0 ) ); gGloss = 0.8; gSheen = col * 1.7 + 0.012; return col * ( 0.62 + 0.3 * n ); } // velvet
  if ( s < 9.5 ) { gGloss = 0.46; gMetal = 0.14; gSheen = col * 0.5 + 0.01; return col * ( 1.0 + 0.03 * wave( ( uv.x + uv.y ) * 500.0, fs * 500.0 ) ); } // satin
  if ( s < 10.5 ) { float tw = wave( ( uv.x + uv.y * 0.6 ) * 480.0, fs * 480.0 ), k = 1.0 - smoothstep( 0.4, 1.4, fu.x * 400.0 ); float worn = vnoise( uv * vec2( 90.0, 14.0 ) ) * 0.6 + mix( 0.5, vnoise( uv * vec2( 400.0, 40.0 ) ), k ) * 0.4; gGloss = 0.88; gSheen = col * 0.12; return col * ( 0.86 + 0.3 * worn + 0.09 * tw ); } // denim
  if ( s < 11.5 ) { float k = 1.0 - smoothstep( 0.4, 1.4, fm * 420.0 ), n = mix( 0.5, vnoise( uv * 420.0 ), k ) * 0.6 + vnoise( uv * 130.0 ) * 0.4; gBump = 0.0012 * n; gGloss = 0.96; gSheen = col * 0.7; return col * ( 0.78 + 0.4 * n ); } // fleece
  if ( s < 12.5 ) { float k = 1.0 - smoothstep( 0.4, 1.4, fm * 500.0 ); float n = mix( 0.5, vnoise( uv * vec2( 26.0, 520.0 ) ), k ) + mix( 0.5, vnoise( uv * vec2( 520.0, 26.0 ) ), k ); gGloss = 0.92; return col * ( 0.84 + 0.17 * n ); } // linen
  if ( s < 13.5 ) { vec2 q = uv * 128.0; float b = wave( q.x * 0.5, fu.x * 64.0 ) * wave( q.y * 0.5, fu.y * 64.0 ), far = smoothstep( 0.2, 0.6, fm * 64.0 ); gBump = 0.0011 * b; gGloss = 0.95; gSheen = col * 0.4; return col * mix( 0.8 + 0.22 * b, 0.86, far ); } // moss stitch
  if ( s < 14.5 ) { // sequins: small discs one over the other, each lying a little its own way
    vec2 q = uv * vec2( 128.0, 176.0 ); float far = smoothstep( 0.35, 1.2, fm * 128.0 ); q.x += 0.5 * mod( floor( q.y ), 2.0 ); vec2 i = floor( q ), p = fract( q ) - vec2( 0.5, 0.0 ); if ( length( p * vec2( 1.0, 0.86 ) ) > 0.52 ) { i.y += 1.0; i.x = floor( q.x + ( mod( i.y, 2.0 ) > 0.5 ? 0.5 : - 0.5 ) ); p.y -= 1.0; }
    float r = length( p * vec2( 1.0, 0.86 ) ); vec2 h = vec2( h21( i ), h21( i + 4.7 ) ) - 0.5; gTilt = h * 0.6 * ( 1.0 - far ); gGloss = mix( 0.27, 0.45, far ); gMetal = 0.5; gSheen = col * 0.5; float edge = smoothstep( 0.36, 0.52, r ); return col * mix( 1.25 - 0.7 * edge + 0.5 * h.x, 0.95, far ) + 0.02; }
  if ( s < 15.5 ) { float k = 1.0 - smoothstep( 0.3, 1.0, fm * 120.0 ), w = mix( 0.5, ring( vec2( uv.x * 64.0, uv.y * 110.0 ), 64.0 ), k ), b = 0.5 + 0.5 * wave( uv.x * 64.0, fu.x * 64.0 ); gBump = 0.0026 * w * b; return col * ( 0.86 + 0.26 * w * b ); } // puckered in stripes
  if ( s < 16.5 ) { float w = wave( uv.x * 96.0 + 0.12 * sin( uv.y * 40.0 ), fu.x * 96.0 ); gBump = 0.0012 * w; gGloss = 0.6; gSheen = col * 0.4; return col * ( 0.86 + 0.2 * w ); } // fine pleats
  if ( s < 17.5 ) { vec2 q = uv * 256.0; float c = mod( floor( q.x ) + floor( q.y ), 2.0 ), far = smoothstep( 0.2, 0.7, fm * 256.0 ); vec2 p = abs( fract( q ) - 0.5 ); float h = 1.0 - 2.0 * ( c > 0.5 ? p.x : p.y ); gBump = 0.0004 * h * ( 1.0 - far ); gGloss = 0.93; return col * mix( 0.82 + 0.22 * h, 0.93, far ); } // canvas
  return col * ( 1.0 + 0.06 * wave( uv.x * 256.0, fu.x * 256.0 ) * wave( uv.y * 256.0, fu.y * 256.0 ) ); // an even ground to sew on
}

// ── what it is sewn with: s how far from the seam and how far along it (metres), f what a pixel covers of each ──
// (each thread is a line with a round back: how much of the pixel it is, and how high it stands there)
vec2 lineOf( float d, float w, float f ) { float c = cut( d, w, f ); return vec2( c, c * sqrt( max( 0.0, 1.0 - d * d / ( w * w * 1.1 ) ) ) ); }
vec3 stitchOf( float k, vec2 s, vec2 f ) { // (thread, how high, and how much of it is of the second tone)
  float d = s.x, t = s.y; if ( k < 0.5 || abs( d ) > 0.016 ) return vec3( 0.0 );
  if ( k < 1.5 ) return vec3( lineOf( d, 0.0011, f.x ) * on( t / ${f(0.0625 / 7)}, 0.68, f.y / ${f(0.0625 / 7)} ), 0.0 );
  if ( k < 2.5 || ( k > 8.5 && k < 9.5 ) ) { vec2 a = lineOf( d - 0.0035, 0.001, f.x ), b = lineOf( d + 0.0035, 0.001, f.x ); return vec3( ( a + b ) * on( t / ${f(0.0625 / 7)} + step( d, 0.0 ) * 0.5, 0.7, f.y / ${f(0.0625 / 7)} ), k > 8.0 ? step( d, 0.0 ) : 0.0 ); }
  float e = max( f.x, f.y );
  if ( k < 3.5 ) { float z = abs( fract( t / 0.0125 ) - 0.5 ) * 4.0 - 1.0; return vec3( lineOf( ( d - z * 0.0045 ) * 0.62, 0.0009, e * 0.62 ), 0.0 ); }
  if ( k < 4.5 ) { vec2 a = lineOf( d + 0.005, 0.0011, f.x ), b = lineOf( ( fract( t / 0.0125 ) - 0.5 ) * 0.0125, 0.001, f.y ) * cut( d, 0.005, f.x ); return vec3( max( a, b ), 0.0 ); }
  if ( k < 5.5 ) { float a = ( fract( t / 0.0125 ) - 0.5 ) * 0.0125; return vec3( max( lineOf( ( d - a ) * 0.71, 0.0009, e * 0.71 ), lineOf( ( d + a ) * 0.71, 0.0009, e * 0.71 ) ) * cut( d, 0.0048, f.x ), 0.0 ); }
  if ( k < 6.5 ) { float a = ( fract( t / ${f(0.0625 / 6)} ) - 0.5 ) * ${f(0.0625 / 6)}; float w = 0.0034 * ( 0.75 + 0.25 * a / 0.005 ); return vec3( lineOf( ( length( vec2( d / w, a / 0.0058 ) ) - 1.0 ) * 0.0034, 0.00095, e ), 0.0 ); } // a chain
  if ( k < 7.5 ) { float q = t / ${f(0.0625 / 4)}, a = fract( q ) - 0.5, side = a < 0.0 ? 1.0 : - 1.0; float x = d * side, u = ( fract( q * 2.0 ) ) * ${f(0.0625 / 8)}; vec2 stem = lineOf( d - 0.0014 * sin( q * 6.283 ), 0.0009, f.x ); vec2 arm = lineOf( ( x - ( ${f(0.0625 / 8)} - u ) * 0.95 ) * 0.72, 0.0009, e * 0.72 ) * step( 0.0, x ); return vec3( max( stem, arm ), 0.0 ); } // a feather
  if ( k < 8.5 ) { float u = t / 0.0125, a = abs( fract( u ) - 0.5 ) * 4.0 - 1.0, b = abs( fract( u + 0.36 ) - 0.5 ) * 4.0 - 1.0; return vec3( max( lineOf( ( d - a * 0.0052 ) * 0.52, 0.0008, e * 0.52 ), lineOf( ( d - b * 0.0052 ) * 0.52, 0.0008, e * 0.52 ) ), 0.0 ); } // fishbone
  if ( k < 10.5 ) return vec3( lineOf( d, 0.0017, f.x ) * on( t / ${f(0.0625 / 4)}, 0.74, f.y / ${f(0.0625 / 4)} ), 0.0 ); // a saddler's
  return vec3( 0.0 );
}
// all of it: the fold, the pucker, the thread, and what is sewn along an edge (a drawing after a drawing)
vec3 sewn( float k, vec3 col, vec4 s, vec4 f, vec3 thread, vec3 third, vec3 second, float worn ) {
  if ( k > ${f(EDGE_FROM + ALL_ROUND)} - 0.5 ) { k -= ${f(ALL_ROUND)}; if ( s.z < s.x ) { s = s.zwxy; f = f.zwxy; } }
  float edge = step( ${f(EDGE_FROM)} - 0.5, k );
  if ( edge > 0.5 && s.x < 0.1 ) {
    int row = ${EDGE_ROW} + int( k + 0.5 ) - ${EDGE_FROM}; vec4 a = word( 0, row ), b = word( 1, row ), r = word( 2, row ), mean = word( 3, row ); float lo = b.w, y = ( s.x - lo ) / a.y; vec2 q = vec2( s.y / a.z, y ), fq = f.xy / a.yz; float fm = max( fq.x, fq.y );
    if ( b.y > 0.5 ) col = mix( col, third * 0.92, cut( y - 0.5, 0.56, fq.x ) );
    if ( b.x > 0.5 ) { float l = cut( s.x - lo + 0.0035, 0.0012, f.x ) + ( b.x > 1.5 ? cut( s.x - lo - a.y - 0.0035, 0.0012, f.x ) : 0.0 ); col = mix( col, thread, l * mix( 1.0, on( s.y / 0.00625, 0.72, f.y / 0.00625 ), 0.75 ) ); gBump += 0.0005 * l; }
    if ( a.x >= 0.0 && y > 0.0 && y < 1.0 ) { vec3 w; float dark = 0.0;
      if ( a.w > 0.5 ) { vec2 t = vec2( q.x, r.x + y * r.y ) * 64.0, ft = max( vec2( fq.y, fq.x * r.y ) * 64.0, 1e-4 ); vec2 c = floor( t + 0.5 ); vec2 x = fract( t ) - 0.5; t = c + clamp( ( t - c ) / ft, - 0.5, 0.5 ); w = textureLod( uMotif, vec3( t / 64.0, a.x ), log2( max( max( ft.x, ft.y ), 1.0 ) ) ).rgb; float cr = 1.0 - smoothstep( 0.1, 0.34, min( abs( x.x - x.y ), abs( x.x + x.y ) ) ); gBump += 0.0005 * cr * ( w.x + w.y + w.z ) * ( 1.0 - smoothstep( 0.2, 0.7, ft.x ) ); w *= mix( 0.55 + 0.45 * cr, 0.8, smoothstep( 0.2, 0.7, ft.x ) ); }
      else { float far = smoothstep( 0.3, 0.8, fm ); vec4 c = drawing( a.x, q, fm ); w = mix( layered( c ), mean.rgb, far ); dark = c.a * ( 1.0 - far ); float all = max( max( c.r, c.g ), c.b ); gBump += b.z * all * ( 1.0 - far ); float hatch = 1.0 + 0.16 * wave( ( s.y + s.x * 0.7 ) * 640.0, ( f.x + f.y ) * 640.0 ); col *= 1.0 - 0.22 * smoothstep( 0.0, 1.0, all * ( 1.0 - all ) * 4.0 ) * ( 1.0 - far ); thread *= hatch; third *= hatch; second *= hatch; }
      col = col * ( 1.0 - min( 1.0, w.x + w.y + w.z ) ) + thread * w.x + third * w.y + second * w.z; col *= 1.0 - 0.6 * dark; }
    if ( abs( s.x ) < 0.01 ) k = 0.0;
  }
  float groove = max( cut( s.x + 0.009, 0.0011, f.x ), cut( s.z + 0.009, 0.0011, f.z ) ); col *= 1.0 - 0.5 * groove; gBump -= 0.0008 * groove;
  if ( edge > 0.5 ) return col;
  vec3 a = stitchOf( k, s.xy, f.xy ), b = stitchOf( k, s.zw, f.zw ); if ( b.x > a.x ) a = b; if ( a.x + a.y <= 0.0 && min( abs( s.x ), abs( s.z ) ) > 0.014 ) return col;
  // (the thread pulls the cloth in a little: a soft shade beside it, a small ripple along it)
  float near = 1.0 - smoothstep( 0.002, 0.006, max( f.x, f.y ) ); float d = min( abs( s.x ), abs( s.z ) ); float along = abs( s.x ) < abs( s.z ) ? s.y : s.w; float pull = exp( - d * d / 0.000036 ); col *= 1.0 - near * pull * ( 0.13 + 0.07 * wave( along / 0.0125, max( f.y, f.w ) / 0.0125 ) );
  vec3 tone = mix( thread, thread * vec3( 0.5, 0.46, 0.42 ), a.z ) * ( 0.7 + 0.42 * a.y / max( a.x, 0.05 ) ) * ( 1.0 - 0.25 * worn ); gBump += 0.0009 * a.y * near; return mix( col, tone, clamp( a.x, 0.0, 1.0 ) );
}

// ── one drawing at one place ──
// n: which print and where; how: its size, how it is made and in what colours; q: metres from the place's middle; raw: the garment's own
const vec2 AT[ ${PLACE_NAMES.length} ] = vec2[]( ${PLACE_NAMES.map((n) => `vec2( ${f(PLACES[n].y)}, ${f(PLACES[n].size)} )`).join(', ')} );
const float SIZES[ 4 ] = float[]( ${SIZES.map(f).join(', ')} );
float gPatch; // (how much of the place is a piece of its own cloth)
vec3 placed( float n, float how, vec3 col, float side, vec2 raw, vec2 fr, float knit, vec3 c2, vec3 c3, vec3 line ) {
  int what = int( n ) / ${PLACE_NAMES.length}, at = int( n ) - what * ${PLACE_NAMES.length}, row = ${PRINT_ROW} + what / ${PRINTS_A_ROW}, k = ( what - what / ${PRINTS_A_ROW} * ${PRINTS_A_ROW} ) * 4; vec4 a = word( k, row ), b = word( k + 1, row ), d = word( k + 2, row );
  float made = mod( floor( how / 4.0 ), 4.0 ), ink = floor( how / 16.0 ), size = AT[ at ].y * SIZES[ int( mod( how, 4.0 ) ) ]; bool round = a.w > 0.5 && a.w < 1.5, plain = a.w > 1.5; if ( round ) size = size > 0.22 ? 0.25 : size > 0.12 ? 0.125 : 0.0625; if ( plain ) made = 2.0; else if ( round && made > 1.5 && made < 2.5 ) made = 1.0;
  vec2 m = vec2( side, raw.y - AT[ at ].x ); if ( abs( m.y ) > size * 0.52 || ( ! round && abs( m.x ) > size * 0.52 ) ) return col;
  if ( round ) m.x = raw.x;
  if ( made > 2.5 ) { // knitted in: a whole stitch of one colour each
    vec2 grid = knit > 0.5 ? vec2( 128.0, 140.0 ) : vec2( 96.0, 110.0 ), g = m * grid; float near = 1.0 - smoothstep( 0.3, 0.8, max( fr.x, fr.y ) * 110.0 ); g.y += near * abs( fract( g.x ) - 0.5 ) * 1.3; m = mix( m, ( floor( g ) + 0.5 ) / grid, near ); }
  vec2 p = m / size; float fp = max( fr.x, fr.y ) / size, r = length( p ); vec3 ground = d.a < - 0.5 ? c2 : word( k + 3, row ).rgb;
  if ( made > 1.5 && made < 2.5 && ! plain ) p /= 0.74, fp /= 0.74;
  vec4 s = textureLod( uPrint, vec3( p + 0.5, float( what ) ), log2( max( fp * ${f(PRINT_SIDE * 0.55)}, 1.0 ) ) ); vec4 c = clamp( ( s - 0.5 ) * 0.25 / max( fp, 0.004 ) + 0.5, 0.0, 1.0 ); if ( max( abs( p.x ), abs( p.y ) ) > 0.5 && ! round ) c = vec4( 0.0 );
  vec3 one = a.rgb, two = b.rgb, three = d.rgb;
  if ( ink > 3.5 ) { one = ink < 4.5 ? vec3( 0.88, 0.8, 0.66 ) : ink < 5.5 ? vec3( 0.03, 0.035, 0.05 ) : ink < 6.5 ? c2 : c3; three = one; two = made > 1.5 ? ground : col; }
  else if ( ink > 0.5 ) { one = ink < 1.5 ? c2 : ink < 2.5 ? c3 : line; two = ink < 1.5 ? c3 : c2; three = ink < 2.5 ? line : c3; }
  vec3 w = layered( c ); float all = w.x + w.y + w.z, near = 1.0 - smoothstep( 0.0008, 0.0024, max( fr.x, fr.y ) );
  if ( made > 1.5 && made < 2.5 ) { // a piece of cloth of its own, sewn on by hand
    float deep = plain ? ( s.r - 0.5 ) * 0.25 * size : ( 0.47 - r ) * size, fd = max( fr.x, fr.y ), in1 = clamp( deep / fd + 0.5, 0.0, 1.0 ); if ( plain ) { ground = one; all = 0.0; c.a = 0.0; w = vec3( 0.0 ); }
    float n = floor( size * 2.9 / 0.0085 + 0.5 ), run = on( atan( p.y, p.x ) / 6.2831853 * n, 0.62, fd / 0.0085 ) * cut( deep - 0.0045, 0.0009, fd ); vec3 thread = dot( ground, vec3( 0.33 ) ) > 0.22 ? ground * 0.28 : ground * 0.4 + vec3( 0.5, 0.43, 0.32 ); if ( plain && ink < 0.5 ) thread = b.rgb;
    col *= 1.0 - 0.4 * exp( - pow( min( deep, 0.0 ) / 0.0025, 2.0 ) ) * near; ground *= 1.0 - 0.3 * near * cut( deep - 0.0015, 0.0008, fd ); vec3 on1 = ground * ( 1.0 - all ) + one * w.x + two * w.y + three * w.z; on1 *= 1.0 - 0.74 * c.a; on1 = mix( on1, thread, run );
    gPatch = in1; gBump += in1 * ( 0.0012 * smoothstep( 0.0, 0.0025, deep ) * ( 1.0 - 0.45 * exp( - pow( ( deep - 0.0045 ) / 0.0018, 2.0 ) ) ) + 0.0004 * run + 0.0004 * all ); return mix( col, on1, in1 );
  }
  if ( made > 0.5 && made < 1.5 ) { // sewn: threads side by side, each colour lying its own way, and a little shade round them
    float f2 = fr.x + fr.y; vec3 lie = vec3( wave( ( raw.x + raw.y * 0.5 ) * 400.0, f2 * 400.0 ), wave( ( raw.x * 0.4 - raw.y ) * 400.0, f2 * 400.0 ), wave( ( raw.y - raw.x * 0.9 ) * 320.0, f2 * 320.0 ) ); one *= 0.94 + 0.26 * lie.x; two *= 0.94 + 0.26 * lie.y; three *= 0.94 + 0.26 * lie.z; gBump += 0.0003 * dot( w, lie );
    float rim = max( max( s.r, s.g ), s.b ); col *= 1.0 - 0.35 * near * smoothstep( 0.5 - 0.012 / size, 0.5, rim ); gBump += 0.0009 * smoothstep( 0.5, 0.5 + 0.01 / size, rim ) * near; gPatch = 0.0;
  } else if ( made < 0.5 ) all *= 0.96, w *= 0.96;
  return ( col * ( 1.0 - all ) + one * w.x + two * w.y + three * w.z ) * ( 1.0 - 0.74 * c.a );
}

// ── cloth as a whole ──
// side: from the middle of where its print is; t: the pattern's size (64ths), its turn, the stitch (and 64 times its print), how worn; more: the third colour, shine; th: the thread, and whether it is meant for the pattern
vec3 clothed( float kind, vec3 c1, vec3 c2, float two, vec2 uv, vec4 seam, vec4 t, vec4 more, vec4 th, float side ) {
  gSlope = vec2( 0.0 ); gAt = uv; vec4 fs = fwidth( seam ); float turn = t.y / 255.0 * 4.0, size = t.x < 0.5 ? 1.0 : t.x / 64.0; int row = int( kind + 0.5 ); vec4 a = word( 0, row );
  // (an eighth of a turn is exactly that; on the slant, the size nearest to the one asked for that closes round a body and a leg)
  float eighth = floor( turn + 0.5 ); if ( abs( turn - eighth ) < 0.012 ) { turn = eighth; if ( mod( eighth, 2.0 ) > 0.5 ) { float m = max( 1.0, floor( ${f(0.0625 * 2 * Math.SQRT2)} / ( a.y * size ) + 0.5 ) ) * 2.0; size = ${f(0.0625 * 4 * Math.SQRT2)} / ( a.y * m ); } }
  vec2 raw = uv, fr = fwidth( uv ); uv = spin( uv, turn * 0.785398163 ) / size; vec2 fu = max( fwidth( uv ), 1e-6 );
  vec3 c3 = more.rgb * more.rgb, line = th.rgb * th.rgb; vec3 g1 = c1, g2 = c2; float gap = 0.0;
  if ( a.x > 5.5 ) { // patchwork: each patch a cloth and colours of its own
    vec2 q = uv / a.y, i = floor( q ), p = fract( q ); float h = h21( i + 2.7 ), g = h21( i + 9.2 ); vec4 of = word( h < 0.5 ? 1 : 2, row ); int n = int( fract( h * 2.0 ) * 4.0 ); row = int( ( n == 0 ? of.x : n == 1 ? of.y : n == 2 ? of.z : of.w ) + 0.5 );
    vec2 e = min( p, 1.0 - p ) * a.y; float d = min( e.x, e.y ), al = e.x < e.y ? uv.y : uv.x, fd = max( fu.x, fu.y ); gap = cut( d, 0.0008, fd ) * 0.45; float st = cut( d - 0.0045, 0.0009, fd ) * on( al / 0.0078125, 0.62, fd / 0.0078125 ); gBump = 0.002 * smoothstep( 0.0, 0.006, d ); 
    a = word( 0, row ); if ( g < 0.25 ) { g1 = c2; g2 = c1; } else if ( g < 0.5 ) { g1 = c3; g2 = c2; } else if ( g < 0.7 ) { g1 = mix( c1, c2, 0.35 ); g2 = c3; } else if ( g < 0.85 ) { g1 = line; g2 = c1; } uv += i * 0.37;
    gTilt.x = st; }
  float st = gTilt.x; gTilt = vec2( 0.0 ); vec3 col;
  if ( a.x < 0.5 ) col = mix( g1, g2, two );
  else { vec4 w = pattern( row, a, uv, fu ); w.rgb = clamp( w.rgb, 0.0, 1.0 ); vec3 c4 = th.a > 0.5 ? line : a.w > 1.5 ? g2 * 0.42 : a.w > 0.5 ? mix( vec3( 0.13, 0.2, 0.07 ), g2, 0.12 ) : line;
    float high = word( 3, row ).w; if ( high > 0.0 ) { float all = w.x + w.y + w.z; gBump += high * all; g2 *= 1.0 + 0.1 * wave( ( uv.x + uv.y * 0.6 ) * 640.0, ( fu.x + fu.y ) * 640.0 ); }
    col = g1 * max( 0.0, 1.0 - w.x - w.y - w.z ) + g2 * w.x + c3 * w.y + c4 * w.z; col *= 1.0 - 0.74 * w.w;
    if ( a.x > 2.5 && a.x < 3.5 && a.z > 18.5 ) { vec2 x = fract( uv / a.y * 64.0 ) - 0.5; float k = 1.0 - smoothstep( 0.2, 0.7, max( fu.x, fu.y ) / a.y * 64.0 ), all = clamp( w.x + w.y + w.z, 0.0, 1.0 ), cr = 1.0 - smoothstep( 0.1, 0.34, min( abs( x.x - x.y ), abs( x.x + x.y ) ) ); col *= 1.0 + all * mix( - 0.14, - 0.42 + 0.5 * cr, k ); gBump += 0.0005 * all * cr * k; }
    col = mix( col, c1, two ); }
  gPatch = 0.0; float print = floor( t.z / 64.0 ), how = a.z; t.z -= print * 64.0; bool chartKnit = a.x > 2.5 && a.x < 3.5 && a.z < 2.5 && a.z > 1.5;
  if ( print > 0.5 ) { col = placed( print - 1.0, mod( floor( th.a * 255.0 + 0.5 ), 128.0 ), col, side, raw, max( fr, 1e-6 ), step( 2.5, how ), c2, c3, line ); if ( gPatch > 0.5 ) { how = 17.0; chartKnit = false; } }
  if ( chartKnit ) { vec2 q = uv / a.y * 64.0; float k = 1.0 - smoothstep( 0.16, 0.6, max( fu.x, fu.y ) / a.y * 64.0 ), side = abs( fract( q.x ) - 0.5 ), v = fract( q.y + side * 1.1 - 0.3 ), sh = smoothstep( 0.0, 0.3, v ) * smoothstep( 1.0, 0.65, v ) * smoothstep( 0.5, 0.32, abs( side - 0.25 ) * 2.0 ); gBump += 0.0005 * sh * k; gGloss = 0.95; gSheen = col * 0.4; col *= mix( 0.86, 0.64 + 0.48 * sh, k ); }
  else col = made( how, col, raw, max( fr, 1e-6 ) );
  col = mix( col * ( 1.0 - gap ), line, st * 0.85 );
  float worn = t.w / 255.0;
  if ( worn > 0.004 ) { // washed and worn: paler in soft patches, on folds and along its edges, and greyer
    float n = ring3( raw * vec2( 24.0, 9.0 ), 24.0 ), m = vnoise( raw * vec2( 230.0, 40.0 ) ); float at = worn * ( 0.32 + 0.75 * smoothstep( 0.42, 0.7, n ) * ( 0.7 + 0.6 * m ) ); float rim = max( exp( - pow( ( seam.x + 0.006 ) / 0.005, 2.0 ) ), 0.8 * exp( - pow( ( seam.z + 0.004 ) / 0.005, 2.0 ) ) ); at = clamp( at + worn * rim * 0.9, 0.0, 1.0 );
    float l = dot( col, vec3( 0.2126, 0.7152, 0.0722 ) ); col = mix( col, mix( vec3( l ), col, 0.72 ) * 1.22 + 0.045 * ( 0.4 + col ), at * 0.9 ); gSheen *= 1.0 - 0.5 * worn; }
  float shine = more.a; gGloss = mix( gGloss, min( gGloss, 0.34 ), shine ); gMetal = max( gMetal, 0.3 * shine ); gSheen += col * 0.35 * shine;
  float sk = floor( t.z + 0.5 ); if ( sk > 0.5 ) col = sewn( sk, col, seam, fs, line, c3, c2, worn );
  return col;
}
`
/** After the normal is known: the cloth's own hills and hollows, in true metres, and how each spangle lies. */
export const CLOTH_NORMAL = /* glsl */ `
if ( gCloth ) { vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ); vec3 r1 = cross( sy, normal ), r2 = cross( normal, sx ); float det = dot( sx, r1 ); vec3 gr = sign( det ) * ( ( dFdx( gBump ) + dot( gSlope, dFdx( gAt ) ) ) * r1 + ( dFdy( gBump ) + dot( gSlope, dFdy( gAt ) ) ) * r2 ); float len = length( gr ), most = 0.7 * abs( det ); if ( len > most ) gr *= most / max( len, 1e-12 );
  normal = normalize( abs( det ) * normal - gr + abs( det ) * vec3( gTilt, 0.0 ) ); }
`
/** Is this number of KIND a cloth that a row tells of? */
export const IS_CLOTH = '( gKind > 0.5 && gKind < 5.5 ) || ( gKind > 10.5 && gKind < 13.5 ) || gKind > 15.5'
