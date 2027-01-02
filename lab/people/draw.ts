import { BackSide, Bone, BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, Group, Matrix4, MeshStandardMaterial, Quaternion, Skeleton, SkinnedMesh, Vector3 } from 'three'
import type { Head } from './pack'
import { EDGE_FROM, EDGES, type EdgeName } from '../engines/cloth/patterns'
import { PRINT_NAMES, PRINT_SIDE, type PrintName } from '../engines/cloth/prints'
import { CLOTH_HEAD, CLOTH_NORMAL, clothUniforms, IS_CLOTH, PRINT_VERT } from '../engines/cloth/shader'
import { ARM_OUT, BONES, PARENT, type Bone as BoneName } from './bones'
import { PRESSED } from './engine/press'
import { BITE, FACE_Z, LOW_BITE, MOUTH, TONGUE } from './engine/faceFields'

// Drawing a made person: one mesh, one material, one draw. The weave of a shirt, the stitches of a knit, the strands of
// hair and the iris of an eye are drawn by the material from where the place is on its garment: sharp from any distance,
// and not a picture to download.

const VERT_HEAD = /* glsl */ `
attribute vec4 aA; attribute vec4 aB; attribute vec3 aUv; attribute vec4 aS; attribute vec4 aT; attribute vec4 aC; attribute vec4 aE; attribute vec4 aW; attribute vec4 aG;
varying vec4 vA; varying vec4 vB; varying vec4 vUvK; varying vec4 vS; flat varying vec4 vT; flat varying vec4 vC; flat varying vec4 vE;
`
/** what a whole arm of drawings is made of (cloth/prints.ts) */
export const SLEEVE: PrintName[] = ['rose', 'butterfly', 'moon', 'star', 'anchor', 'sunflower', 'heart', 'sun']
const num = (v: number) => (Number.isInteger(v) ? `${v}.0` : `${v}`)
/** Skin by where it is: `faced` a face (vS: metres from between the eyes; what is on it: Marks in engine/recipe.ts, packed by
 *  marksOf in engine/assemble.ts), `fleshed` a body (vS: metres on the middle body), `toothed` the teeth. */
const SKIN = /* glsl */ `
const vec2 PATCH[ 8 ] = vec2[ 8 ]( vec2( 0.044, -0.03 ), vec2( -0.047, 0.012 ), vec2( 0.03, 0.045 ), vec2( -0.03, -0.075 ), vec2( 0.058, -0.06 ), vec2( -0.044, -0.034 ), vec2( 0.012, 0.055 ), vec2( 0.05, 0.02 ) );
const float SLEEVE[ ${SLEEVE.length} ] = float[ ${SLEEVE.length} ]( ${SLEEVE.map((n) => num(PRINT_NAMES.indexOf(n))).join(', ')} );
float blob( vec2 p, vec2 c, vec2 r ) { vec2 q = ( p - c ) / r; return exp( - dot( q, q ) ); }
/** Small round things strewn over a skin: how much of one is here. */
float strewn( vec2 p, float cell, vec2 off, float where, float r0, float r1, float e ) {
  vec2 q = p / cell + off; vec2 i = floor( q ); q = fract( q ) - 0.5 - ( vec2( h21( i ), h21( i + 5.7 ) ) - 0.5 ) * 0.6;
  float big = mix( r0, r1, h21( i + 2.9 ) ); e = e / cell + 0.05; return ( 1.0 - smoothstep( big - e, big + e, length( q ) ) ) * step( h21( i + 8.8 ), where ) * ( 0.55 + 0.45 * h21( i + 1.3 ) ); }
vec3 faced( vec3 col ) {
  vec2 f = vS.xy; float ax = abs( f.x ), e = fwidth( f.x ), ca = floor( vC.a * 255.0 + 0.5 ), ea = floor( vE.a * 255.0 + 0.5 ), seed = mod( ea, 16.0 ), patches = floor( ea / 16.0 ); vec2 so = vec2( seed * 3.17, seed * 7.93 );
  if ( patches > 7.5 ) { // a birthmark: its edge wanders
    vec2 c = PATCH[ int( patches ) - 8 ]; float r = length( ( f - c ) / vec2( 0.0125, 0.0155 ) ) + ( vnoise( f * 210.0 + so ) - 0.5 ) * 0.9 + ( vnoise( f * 620.0 ) - 0.5 ) * 0.25;
    col *= mix( vec3( 1.0 ), mod( seed, 2.0 ) < 0.5 ? vec3( 0.8, 0.44, 0.48 ) : vec3( 0.6, 0.45, 0.36 ), ( 1.0 - smoothstep( 0.72, 0.92, r ) ) * 0.85 );
  } else if ( patches > 0.5 ) { // skin that lost its colour: round the eyes and the mouth first, much alike on both sides
    float near = blob( vec2( ax, f.y ), vec2( 0.034, 0.002 ), vec2( 0.022, 0.017 ) ) + 0.75 * blob( f, vec2( 0.0, - 0.064 ), vec2( 0.036, 0.024 ) ) + 0.6 * blob( vec2( ax, f.y ), vec2( 0.02, 0.055 ), vec2( 0.02, 0.014 ) );
    vec2 q = vec2( ax + 0.3 * f.x, f.y + 0.12 * f.x ); float n = vnoise( q * 62.0 + so ) + 0.22 * vnoise( q * 210.0 + so ); float th = 1.5 - 0.1 * patches;
    float lips = smoothstep( 1.25, 0.8, length( ( f - vec2( 0.0, - 0.0645 ) ) / vec2( 0.029, 0.0125 ) ) ); // (they keep most of theirs)
    col = mix( col, max( col, vec3( 0.82, 0.57, 0.44 ) ), 0.84 * ( 1.0 - 0.75 * lips ) * smoothstep( th - 0.05, th + 0.05, n + 0.75 * near ) * smoothstep( - 0.112, - 0.1, f.y ) ); }
  float lid = floor( ca / 16.0 ) / 15.0 * exp( - pow( ( ax - 0.034 ) / 0.0185, 2.0 ) - pow( ( f.y - 0.0125 ) / 0.0085, 2.0 ) ); col = mix( col, vC.rgb * vC.rgb, min( 0.85, lid * 1.1 ) );
  if ( vT.x > 0.5 ) { // freckles: over the nose and the cheeks, no two alike
    float where = max( blob( vec2( ax, f.y ), vec2( 0.034, - 0.02 ), vec2( 0.021, 0.013 ) ), 0.95 * blob( f, vec2( 0.0, - 0.014 ), vec2( 0.014, 0.015 ) ) ); if ( vT.x > 170.0 ) where = max( where, ( vT.x - 170.0 ) / 85.0 * 0.26 * smoothstep( - 0.1, - 0.05, f.y ) );
    float some = max( strewn( f, 0.0062, so, where * 0.85, 0.1, 0.24, e ), strewn( f, 0.0043, so + 7.31, where * 0.85, 0.1, 0.24, e ) );
    col *= mix( vec3( 1.0 ), vec3( 0.55, 0.33, 0.24 ), some * smoothstep( 0.05, 0.5, where ) * vT.x / 255.0 ); }
  float moles = mod( ca, 16.0 ) / 15.0; if ( moles > 0.01 ) col *= mix( vec3( 1.0 ), vec3( 0.26, 0.16, 0.13 ), strewn( f, 0.019, so + 3.1, moles * 0.3, 0.035, 0.075, e * 0.6 ) );
  float sore = floor( vT.w / 16.0 ) / 15.0; if ( sore > 0.01 ) { // pimples: red, with a paler head; and the brown marks of older ones
    float where = sore * ( 0.2 + 0.8 * max( max( blob( f, vec2( 0.0, 0.05 ), vec2( 0.045, 0.015 ) ), blob( vec2( ax, f.y ), vec2( 0.042, - 0.045 ), vec2( 0.02, 0.028 ) ) ), blob( f, vec2( 0.0, - 0.09 ), vec2( 0.024, 0.013 ) ) ) );
    vec2 q = f / 0.0105 + so; vec2 i = floor( q ); q = ( fract( q ) - 0.5 - ( vec2( h21( i ), h21( i + 5.7 ) ) - 0.5 ) * 0.5 ) * 0.0105; float r = length( q ) / mix( 0.7, 1.25, h21( i + 2.9 ) ), on = step( h21( i + 8.8 ), where * 0.62 ), young = step( 0.35, h21( i + 4.4 ) );
    float red = exp( - r * r / 4.2e-6 ) * on; col *= mix( vec3( 1.0 ), mix( vec3( 0.66, 0.5, 0.46 ), vec3( 0.98, 0.42, 0.4 ), young ), red * 0.85 ); col += vec3( 0.2, 0.15, 0.09 ) * young * on * ( 1.0 - smoothstep( 0.0005, 0.0009 + e, r ) ) * h21( i + 6.1 ); }
  if ( vT.y > 0.5 ) { float d = length( f - ( vT.yz - 128.0 ) / 1270.0 ); col *= mix( vec3( 1.0 ), vec3( 0.2, 0.12, 0.1 ), 1.0 - smoothstep( 0.0014 - e, 0.0014 + e, d ) ); }
  float cutn = floor( vE.z * 255.0 + 0.5 ); if ( cutn > 0.5 ) { // a scar: paler than the skin and a little pink, thin at its ends, its edge a shade darker
    float a = floor( cutn / 8.0 ) * 0.0981748, l = mod( cutn, 8.0 ) * 0.0025; vec2 q = f - ( floor( vE.xy * 255.0 + 0.5 ) - 128.0 ) / 1270.0; q = vec2( cos( a ) * q.x + sin( a ) * q.y, cos( a ) * q.y - sin( a ) * q.x );
    float t = q.x / l; q.y += 0.0011 * ( t * t - 0.4 ) + 0.0009 * ( vnoise( vec2( q.x * 420.0, seed ) ) - 0.5 ); float w = 0.00145 * sqrt( max( 0.0, 1.0 - t * t ) ), d = abs( q.y );
    float line = abs( t ) < 1.0 ? 1.0 - smoothstep( w - e * 0.6, w + e * 0.6 + 0.0002, d ) : 0.0, rim = abs( t ) < 1.0 ? exp( - pow( ( d - w - 0.0005 ) / 0.0006, 2.0 ) ) : 0.0;
    if ( mod( seed, 3.0 ) < 0.5 && abs( t ) < 0.9 ) line = max( line, 0.7 * ( 1.0 - smoothstep( 0.0003, 0.0005 + e, abs( fract( q.x / 0.0042 ) - 0.5 ) * 0.0042 ) ) * ( 1.0 - smoothstep( 0.0022, 0.0028, d ) ) );
    col *= mix( vec3( 1.0 ), vec3( 0.7, 0.5, 0.48 ), rim * 0.8 ); col = mix( col, col * vec3( 0.98, 0.72, 0.7 ) + vec3( 0.2, 0.12, 0.11 ), line ); gGloss = mix( gGloss, 0.36, line ); }
  float ink = mod( vT.w, 16.0 ) / 15.0; if ( ink > 0.01 && ax < 0.075 && abs( f.y ) < 0.02 ) { // drawn round the eye: on the lid's edge, thicker outwards, and out of its corner to a wing
    float u = ( ax - 0.0325 ) / 0.0175, top = 0.0106 * pow( max( 0.0, 1.0 - pow( abs( u + 0.08 ), 2.3 ) ), 0.62 ) - 0.0024, low = - 0.00975 * pow( max( 0.0, 1.0 - pow( abs( u - 0.1 ), 2.4 ) ), 0.7 ) - 0.0024;
    float th = ( 0.0006 + 0.0021 * ink ) * mix( 0.45, 1.0, smoothstep( - 0.8, 0.7, u ) ), in1 = step( abs( u ), 1.0 );
    float line = in1 * smoothstep( top - 0.0014, top, f.y ) * ( 1.0 - smoothstep( top + th - e, top + th + e, f.y ) ); line = max( line, in1 * 0.6 * ink * smoothstep( low - 0.0009 - e, low - 0.0009 + e, f.y ) * ( 1.0 - smoothstep( low, low + 0.001, f.y ) ) );
    vec2 wa = vec2( 0.0485, - 0.0012 ), wd = vec2( 0.0105, 0.0062 ) * ink, q = vec2( ax, f.y ) - wa; float t = clamp( dot( q, wd ) / dot( wd, wd ), 0.0, 1.0 ), w = mix( th, 0.0002, t ); line = max( line, 1.0 - smoothstep( w - e, w + e, length( q - wd * t ) ) );
    col = mix( col, vec3( 0.012, 0.009, 0.009 ), line * 0.93 ); }
  return col;
}
/** A drawing of the prints as lines in a skin. q from -0.5 to 0.5 on it. */
float inked( vec2 q, float id, float fp ) {
  if ( max( abs( q.x ), abs( q.y ) ) > 0.5 ) return 0.0; vec4 s = textureLod( uPrint, vec3( q + 0.5, id ), log2( max( fp * ${num(PRINT_SIDE * 0.55)}, 1.0 ) ) ); vec4 d = ( s - 0.5 ) * 0.25;
  vec3 l = 1.0 - smoothstep( vec3( 0.011 ), vec3( 0.013 + fp ), abs( d.rgb ) ); float dark = clamp( d.a / max( fp, 0.004 ) + 0.5, 0.0, 1.0 ), in1 = clamp( d.g / max( fp, 0.004 ) + 0.5, 0.0, 1.0 ); return max( max( max( l.r, l.g ), l.b ), max( dark, 0.38 * in1 ) ); }
vec3 fleshed( vec3 col, inout float ao ) {
  vec3 p = vS.xyz; float ax = abs( p.x ), e = fwidth( p.y ) + fwidth( p.x ), seed = floor( vE.a * 255.0 + 0.5 ); vec2 so = vec2( seed * 3.17, seed * 7.93 );
  vec2 arm = vec2( ax - 0.15, p.y - 1.366 ); float along = arm.x * 0.6594 - arm.y * 0.7518, across = arm.x * 0.7518 + arm.y * 0.6594, on = step( 0.02, along ) * step( 0.165, ax );
  if ( vE.x > 0.004 ) { // patches without colour: the hands, the elbows and the knees first
    float near = on * ( smoothstep( 0.47, 0.54, along ) + exp( - pow( ( along - 0.27 ) / 0.035, 2.0 ) ) ) + exp( - pow( ( p.y - 0.5 ) / 0.05, 2.0 ) ); vec2 q = vec2( ax + 0.3 * p.x + p.z, p.y - 0.6 * p.z + 0.2 * p.x ); float n = vnoise( q * 38.0 + so ) + 0.4 * vnoise( q * 120.0 + so ), th = 1.6 - 0.8 * vE.x;
    col = mix( col, max( col, vec3( 0.78, 0.55, 0.45 ) ), 0.92 * smoothstep( th - 0.05, th + 0.05, n + 0.6 * near ) ); }
  if ( vE.y > 0.15 ) { float where = vE.y * 0.6 * ( 1.0 - smoothstep( 0.0025, 0.006, e ) ) * smoothstep( 1.14, 1.32, p.y ); vec2 q = vec2( p.x + p.z, p.y ); col *= mix( vec3( 1.0 ), vec3( 0.6, 0.4, 0.31 ), max( strewn( q, 0.0125, so, where, 0.08, 0.17, e * 0.5 ), strewn( q, 0.0086, so + 3.3, where, 0.08, 0.17, e * 0.5 ) ) * 0.8 ); }
  if ( vE.z > 0.002 ) { // a bare trunk: what every one has, and the shade between a trained one's muscles
    float cut = ( vE.z * 255.0 - 1.0 ) / 200.0, fr = smoothstep( 0.0, 0.05, p.z ), y = p.y;
    col *= mix( vec3( 1.0 ), vec3( 0.74, 0.5, 0.44 ), fr * ( 1.0 - smoothstep( 0.0085, 0.0115, length( vec2( ax - 0.083, ( y - 1.256 ) * 1.15 ) ) ) ) );
    ao *= 1.0 - 0.72 * fr * blob( p.xy, vec2( 0.0, 1.034 ), vec2( 0.0042, 0.0062 ) );
    float line = smoothstep( 1.205, 1.17, y ) * smoothstep( 0.955, 1.0, y ), s = line * ( exp( - pow( ax / 0.0075, 2.0 ) ) + 0.7 * exp( - pow( ( ax - 0.076 ) / 0.01, 2.0 ) ) );
    s = max( s, 0.85 * exp( - pow( ( y - 1.193 - 0.35 * max( 0.0, ax - 0.075 ) ) / 0.0085, 2.0 ) ) * smoothstep( 0.145, 0.1, ax ) ); s = max( s, 0.7 * exp( - pow( ax / 0.007, 2.0 ) ) * smoothstep( 1.2, 1.23, y ) * smoothstep( 1.37, 1.33, y ) );
    for ( int k = 0; k < 2; k ++ ) s = max( s, 0.75 * exp( - pow( ( y - 1.126 + float( k ) * 0.053 ) / 0.0065, 2.0 ) ) * smoothstep( 0.066, 0.05, ax ) );
    s = max( s, 0.85 * exp( - pow( ( ax - 0.062 - ( y - 0.955 ) * 0.75 ) / 0.0095, 2.0 ) ) * smoothstep( 1.03, 0.99, y ) ); s = max( s, 0.35 * exp( - pow( p.x / 0.008, 2.0 ) ) * smoothstep( 0.0, - 0.05, p.z ) );
    ao *= 1.0 - min( 0.62, 0.62 * cut * s * smoothstep( - 0.02, 0.02, fr - 0.1 ) ); }
  if ( vC.a > 0.01 ) { // hair on a chest, down the belly, on forearms and shins
    float where = on * smoothstep( 0.24, 0.32, along ) * smoothstep( 0.52, 0.47, along ) * 0.75 + 0.7 * smoothstep( 0.46, 0.38, p.y ) * smoothstep( 0.09, 0.14, p.y ) * smoothstep( 0.0, 0.03, p.z + 0.03 );
    if ( vE.z > 0.002 ) where = max( where, smoothstep( 0.02, 0.06, p.z ) * max( blob( vec2( ax, p.y ), vec2( 0.045, 1.28 ), vec2( 0.055, 0.045 ) ), 0.8 * exp( - pow( ax / 0.013, 2.0 ) ) * smoothstep( 0.95, 1.0, p.y ) * smoothstep( 1.27, 1.2, p.y ) ) );
    float near = 1.0 - smoothstep( 0.0006, 0.0022, e ), n = vnoise( vec2( ( p.x + p.z ) * 640.0 + p.y * 260.0, p.y * 150.0 ) ); col = mix( col, vC.rgb * vC.rgb * 0.8, vC.a * where * mix( 0.32, 0.85 * smoothstep( 0.46, 0.72, n ), near ) ); }
  float id = p.x > 0.0 ? vT.x : vT.y, ink = 0.0;
  if ( id > 199.5 && on > 0.5 && along < 0.475 && along > 0.035 ) { // a whole arm of drawings
    float s = atan( p.z + 0.012, across + 0.001 ) / 6.2831853 * 4.0, r = along / 0.0628; s += 0.5 * mod( floor( r ), 2.0 ); vec2 i = vec2( mod( floor( s ), 4.0 ), floor( r ) ), q = vec2( fract( s ) - 0.5, 0.5 - fract( r ) );
    float k = SLEEVE[ int( h21( i + so + ( p.x > 0.0 ? 0.0 : 3.0 ) ) * ${num(SLEEVE.length - 0.01)} ) ], fp = e / 0.0628; ink = inked( q * 1.04, k, fp ); float free = smoothstep( 0.36, 0.5, length( q ) ); ink = max( ink, free * 0.5 * smoothstep( 0.42, 0.6, vnoise( vec2( s, r ) * 9.0 ) ) );
    ink = max( ink, 1.0 - smoothstep( 0.0016, 0.0024 + e, abs( along - 0.466 ) ) ); ink *= smoothstep( 0.035, 0.05, along );
  } else if ( id > 0.5 && id < 199.5 && on > 0.5 && across > - 0.004 ) { bool up = mod( seed, 2.0 ) < 0.5; float size = up ? 0.082 : 0.068; ink = inked( vec2( p.z + 0.012, ( up ? 0.135 : 0.375 ) - along ) / size, id - 1.0, e / size ); }
  if ( vT.z > 0.5 && p.z > 0.03 ) ink = max( ink, inked( ( p.xy - vec2( 0.075, 1.315 ) ) / 0.078, vT.z - 1.0, e / 0.078 ) );
  return mix( col, col * vec3( 0.12, 0.17, 0.2 ) + vec3( 0.002, 0.004, 0.006 ), ink * 0.86 );
}
// (each tooth's far edge from the middle, above and below: those at the sides are seen from their ends)
const float UP[ 8 ] = float[ 8 ]( 0.0, 0.0047, 0.0085, 0.0121, 0.0153, 0.0184, 0.0216, 0.0292 );
const float LOW[ 8 ] = float[ 8 ]( 0.0, 0.0031, 0.0063, 0.0097, 0.0129, 0.0161, 0.0194, 0.0232 );
vec3 toothed( vec3 col, bool low ) {
  float x = vS.x, ax = abs( x ), e = fwidth( x ), y = vS.y - ( ${num(MOUTH.y)} ), ey = fwidth( y ), white = vT.w / 255.0, gap = low ? 0.0 : vT.x / 255.0; int n = 0;
  float a = 0.0, b = 1.0; for ( int k = 0; k < 7; k ++ ) { float p = low ? LOW[ k ] : UP[ k ], q = low ? LOW[ k + 1 ] : UP[ k + 1 ]; if ( ax >= p ) { n = k; a = p; b = q; } }
  float u = ( ax - a ) / ( b - a ) * 2.0 - 1.0, d = min( ax - a, b - ax ), up = low ? - 1.0 : 1.0;
  // the gum: an arch over each tooth, and a point of it between two
  float from = low ? ${num(-LOW_BITE.gum)} : ${num(BITE.gum)}, over = y * up - from - 0.0013 * sqrt( max( 0.0, 1.0 - u * u ) ) + 0.0006; float gum = smoothstep( - ey, ey, over );
  bool gone = ! low && vT.y > 2.5 && n == 0 && x > 0.0, gold = ! low && vT.y > 1.5 && vT.y < 2.5 && n == 2 && x > 0.0;
  col = mix( vec3( 1.0, 0.84, 0.58 ), vec3( 1.5, 1.46, 1.4 ), white ) * ( n == 2 ? vec3( 0.95, 0.92, 0.86 ) : vec3( 1.0 ) ) * ( low ? 0.9 : 1.0 ); gGloss = 0.25;
  if ( gold ) { col = vec3( 0.75, 0.48, 0.12 ); gMetal = 0.85 * ( 1.0 - gum ); gGloss = 0.22; }
  // round from side to side, a dark line between two that opens at their ends, and warmer by the gum
  col *= 1.0 - 0.2 * u * u * u * u; float end = low ? ${num(LOW_BITE.edge)} - y : y - ( ${num(BITE.edge)} );
  float open = 0.0007 * ( 1.0 - smoothstep( 0.0, 0.0016, end ) ); col *= 1.0 - 0.55 * ( 1.0 - smoothstep( open, open + 0.00035 + e, d ) ); col *= mix( vec3( 1.0 ), vec3( 0.95, 0.86, 0.72 ), 0.7 * smoothstep( - 0.0028, 0.0, over ) );
  col = mix( col, vec3( 0.03, 0.01, 0.01 ), step( 0.02, gap ) * ( 1.0 - smoothstep( gap * 0.00165 - e * 0.5, gap * 0.00165 + e * 0.5, ax ) ) ); if ( gone ) col = vec3( 0.03, 0.008, 0.008 );
  if ( vT.y > 0.5 && vT.y < 1.5 ) { // braces: a wire and a small square on each
    float c = 0.5 * ( a + b ), w = ( low ? y + 0.0082 : y - 0.0016 ); float m = max( 1.0 - smoothstep( 0.0003, 0.0004 + e, abs( w ) ), 1.0 - smoothstep( 0.0009, 0.001 + e, max( abs( ax - c ), abs( w ) ) ) ); col = mix( col, vec3( 0.55, 0.57, 0.6 ), m ); gMetal = 0.8 * m * ( 1.0 - gum ); }
  vec3 flesh = vec3( 0.56, 0.2, 0.19 ) * ( 0.88 + 0.24 * vnoise( vS.xy * 900.0 ) ) * ( 1.0 - 0.3 * smoothstep( 0.0, 0.006, over ) ); col = mix( col, flesh, gum ); gGloss = mix( gGloss, 0.34, gum );
  return col;
}
/** A tongue: small buds all over it, a line down its middle, wet. */
vec3 tongued() {
  float x = vS.x, far = smoothstep( ${num(FACE_Z + TONGUE.tip)}, ${num(FACE_Z + TONGUE.tip - TONGUE.long * 1.5)}, vS.z ); float bud = vnoise( vS.xz * 1500.0 ) * 0.6 + vnoise( vS.xz * 3100.0 + 3.0 ) * 0.4; bud = mix( bud, 0.5, smoothstep( 0.0004, 0.0012, fwidth( x ) ) );
  gGloss = 0.36; return vec3( 0.6, 0.2, 0.2 ) * ( 0.78 + 0.44 * bud ) * ( 1.0 - 0.42 * exp( - x * x / 2.2e-6 ) ) * mix( 1.0, 0.3, far );
}
`
// (aS: from two seams and along them; aT: the pattern's size, its turn, the stitch, wear; aC: the third colour, shine; aE: the thread)
const FRAG_HEAD = /* glsl */ `
varying vec4 vA; varying vec4 vB; varying vec4 vUvK; varying vec4 vS; flat varying vec4 vT; flat varying vec4 vC; flat varying vec4 vE;
${CLOTH_HEAD}
float gStrand; float gLock; vec3 gAlong;
${SKIN}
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
  // no one colour: the blood under it is uneven, and from near it has pores, which break its shine
  float near = 1.0 - smoothstep( 0.0002, 0.0007, fwidth( uv.x ) + fwidth( uv.y ) ), blood = vnoise( uv * 46.0 ) * 0.6 + vnoise( uv * 130.0 + 7.0 ) * 0.4 - 0.5, pore = vnoise( uv * 1150.0 ) * 0.6 + vnoise( uv * 2300.0 + 3.0 ) * 0.4;
  col *= ( 0.985 + 0.03 * vnoise( uv * 700.0 ) ) * ( 1.0 + blood * vec3( 0.02, -0.07, -0.055 ) ) * mix( 1.0, 0.95 + 0.1 * pore, near );
  gGloss = 0.6 + 0.16 * ( pore - 0.5 ) * near;
  if ( vS.w > 1.001 && vS.w < 1.25 ) { float hairy = min( 1.0, ( vS.w - 1.0 ) * 5.0 ); gGloss = mix( gGloss, 1.0, hairy ); ao *= mix( 1.0, 0.45, hairy ); } // (between hairs: no shine comes there)
  if ( vS.w > 1.25 ) { col = fleshed( col, ao );
  } else if ( vS.w > 0.5 && vS.z > 0.0 ) { col = faced( col ); }
  if ( vS.w > 0.35 && vS.w < 0.999 ) ao *= mix( 0.3, 1.0, smoothstep( 0.4, 1.0, vS.w ) ); // (in the mouth)
} else if ( gCloth ) { col = clothed( gKind, c1, c2, two, uv, vS, vT, vC, vE, vUvK.z - gKind > 0.12 ? 9.0 : vUvK.w );
} else if ( gKind < 6.5 ) { // hair: strands along it, each leaning its own way (HAIR_NORMAL), and a band of light across them
  float s = vnoise( vec2( uv.x * 900.0, uv.y * 9.0 ) ) * 0.55 + vnoise( vec2( uv.x * 2600.0, uv.y * 16.0 ) ) * 0.45; float k = 1.0 - smoothstep( 0.4, 1.4, fwidth( uv.x * 900.0 ) );
  col *= mix( 1.0, 0.72 + 0.56 * s, k ); gGloss = 0.5; gSheen = col * 0.25; ao = mix( ao, ao * ao, 0.6 ); gStrand = mix( 0.0, vnoise( vec2( uv.x * 620.0, uv.y * 7.0 ) ) - 0.5, k );
  if ( vT.x > 0.5 ) { float w = vT.x / 255.0; col = mix( col, vec3( 0.74, 0.72, 0.68 ), mix( w, step( 1.0 - w, h21( vec2( floor( uv.x * 1100.0 ), 1.3 ) ) ), k ) ); } // (each hair white or not)
  if ( uv.x > 4.0 ) { // big locks (hairs.ts): each round, a shade of its own, dark where two meet
    float q = ( uv.x - 6.0 ) * 50.0, id = floor( q ), c = 2.0 * ( q - id ) - 1.0; float l = 1.0 - smoothstep( 0.3, 0.9, fwidth( q ) );
    float meet = c * c; meet *= meet; meet *= meet; gLock = c * ( 0.45 + 0.75 * c * c ) * ( 1.0 - smoothstep( 0.1, 0.35, fwidth( q ) ) ); // (its roundness goes before its shade: a lock of few points is all edge, and was a white wire)
   
    col *= mix( 1.0, ( 0.84 + 0.3 * h21( vec2( id, 3.7 ) ) ) * ( 1.0 - 0.45 * meet ), l ); ao *= 1.0 - 0.5 * meet * l; }
} else if ( gKind < 7.5 ) { // leather
  col *= 0.9 + 0.2 * vnoise( uv * 220.0 ); gGloss = 0.42;
  float kSewn = mod( vT.z, 64.0 ); vec4 sewnAt = fwidth( vS ); vec2 leatherAt = fwidth( uv );
  if ( vT.z > 63.5 ) col = placed( floor( vT.z / 64.0 ) - 1.0, mod( floor( vE.a * 255.0 + 0.5 ), 128.0 ), col, vUvK.z - gKind > 0.12 ? 9.0 : vUvK.w, uv, leatherAt, 0.0, c2, vC.rgb * vC.rgb, vE.rgb * vE.rgb );
  if ( kSewn > 0.5 && kSewn < 31.5 ) col = sewn( kSewn, col, vS, sewnAt, vE.rgb * vE.rgb, c2, c2, 0.0 );
} else if ( gKind < 8.5 ) { gGloss = mix( 0.5, 0.14, vC.a ); // rubber
  if ( vT.z > 249.5 && vT.z < 251.5 ) { col = toothed( col, vT.z > 250.5 ); ao = mix( ao, 1.0, 0.55 ); } else if ( vT.z > 251.5 && vT.z < 252.5 ) { col = tongued(); ao = mix( ao, 1.0, 0.35 ); }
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

/** What hangs swings: a corner goes with the two strands beside it, by how far down them it is (engine/locks.ts: the tip's way,
 *  and how a strand bends on the way there; a trouser's end has no bend, engine/cuff.ts). */
export const SWAY = /* glsl */ `#include <skinning_vertex>
#ifdef USE_SKINNING
  vec3 swung = skinned.xyz;
  if ( aW.x + aW.y > 0.0 ) { mat4 g = ( getBoneMatrix( aW.z ) * aW.x + getBoneMatrix( aW.w ) * aW.y ) / ( aW.x + aW.y ); float d = min( 1.0, ( aW.x + aW.y ) / 255.0 );
    vec3 by = g[ 3 ].xyz * d + d * ( 1.0 - d ) * ( g[ 0 ].xyz + g[ 1 ].xyz * ( 1.0 - 2.0 * d ) ); swung += by; transformed += mat3( bindMatrixInverse ) * by; }
  ${PRESSED}
#endif`
let shared: MeshStandardMaterial | null = null
export function material(): MeshStandardMaterial {
  if (shared) return shared
  // (both sides: into a wide sleeve, under a skirt or up a coat's tail one sees its inside, dark, and never through it)
  const m = new MeshStandardMaterial({ roughness: 1, metalness: 0, side: DoubleSide, shadowSide: BackSide })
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
          if ( ! gl_FrontFacing && gKind > 0.5 ) ao *= gKind > 5.5 && gKind < 6.5 ? 0.65 : 0.3; // (a skin is shut: what shows its back is the edge of a form)
          vec3 shut = pow( vec3( ao ), gKind < 0.5 ? vec3( 0.8, 1.15, 1.3 ) : vec3( 1.0 ) );
          reflectedLight.indirectDiffuse *= shut; reflectedLight.indirectSpecular *= ao; reflectedLight.directDiffuse *= mix( vec3( 1.0 ), shut, 0.55 ); reflectedLight.directSpecular *= mix( 0.35, 1.0, ao );
          float nv = saturate( dot( normal, normalize( vViewPosition ) ) );
          if ( gKind > 5.5 && gKind < 6.5 ) { float seen = smoothstep( 0.05, 0.4, nv ); reflectedLight.directSpecular *= 0.35 * seen; reflectedLight.indirectSpecular *= 0.75 * seen; } // (hair shines in its own colour, below)
          reflectedLight.indirectDiffuse += gSheen * pow( 1.0 - nv, 3.0 ) * ao;
          #if NUM_DIR_LIGHTS > 0
          if ( gKind < 0.5 ) { // light goes a little way into skin: warm where the light ends
            float nl = dot( normal, directionalLights[ 0 ].direction );
            // (only where that light comes: in a shadow there is nothing to go in, and the room's own light makes no shine there)
            float come = mix( 1.0, clamp( reflectedLight.directDiffuse.r * PI / max( 1e-4, max( nl, 0.02 ) * diffuseColor.r * directionalLights[ 0 ].color.r * shut.r ), 0.0, 1.0 ), smoothstep( 0.0, 0.25, nl ) );
            reflectedLight.indirectSpecular *= mix( 0.22, 0.6, come * smoothstep( -0.1, 0.4, nl ) );
            reflectedLight.directDiffuse += diffuseColor.rgb * vec3( 0.5, 0.17, 0.1 ) * exp( - nl * nl * 9.0 ) * 0.17 * come * shut * directionalLights[ 0 ].color * RECIPROCAL_PI;
            reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3( 0.5, 0.2, 0.12 ) * pow( 1.0 - nv, 2.5 ) * 0.22 * ao;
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
