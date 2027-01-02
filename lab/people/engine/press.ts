import { Bone, type Skeleton } from 'three'
import { BONES, type Bone as BoneName } from '../bones'
import { smooth, type V3 } from '../sdf'
import { on } from '../../physics/switch'
import { PALM, ROUND, TIP } from './cage'

// Two solid things are never in one place, and of two that press each other the softer gives way. Cloth hardly stands against
// anything: under a hand that lies on a sleeve, or a forearm on a waistcoat, it goes in, as far as the room between it and the
// body under it, and no further (the body itself keeps the arm out: ../../engines/motion/apart.ts). So a hand lies on a wide
// sleeve, sunk in it, and neither goes through it nor floats over it.
//
// Each corner of cloth is on a line from the middle of its own limb outwards. Where that line meets an arm before it reaches the
// corner, the corner is brought back to there. It is worked out where the corners are drawn (`PRESSED`, in the shader): nothing
// is counted here but where the arms are.

const B = (b: BoneName) => BONES.indexOf(b)
/** what presses: each arm's forearm, palm and fingers */
const ARMS = [[B('elbowL'), B('wristL'), B('fingersL')], [B('elbowR'), B('wristR'), B('fingersR')]] as const // prettier-ignore
/** the middles of what is worn on: each arm, then the trunk */
const MIDS = [['armL', 'elbowL', 'wristL'], ['armR', 'elbowR', 'wristR'], ['hips', 'chest', 'neck']] as const // prettier-ignore
/** the bones the shader reads: six that press, then three middles */
const RODS = 6
/** from a hand to the cloth under it, how far round a hand cloth is drawn down with it, and the most it gives (metres) */
export const [THIN, DRAWN, MOST] = [0.003, 0.03, 0.12]

/** A corner's own: `aG`, how much room there is under it (of MOST), and what it is worn on (1 and 2 an arm, 3 the trunk). */
export const PRESSED = /* glsl */ `
  if ( aG.y > 0.5 ) {
    mat4 mid = getBoneMatrix( aG.z + ${RODS - 1}.0 + aG.y );
    vec3 a = mid[ 0 ].xyz, b = mid[ 1 ].xyz, c = mid[ 2 ].xyz, p = swung;
    vec3 m1 = a + ( b - a ) * clamp( dot( p - a, b - a ) / dot( b - a, b - a ), 0.0, 1.0 ), m2 = b + ( c - b ) * clamp( dot( p - b, c - b ) / dot( c - b, c - b ), 0.0, 1.0 );
    vec3 m = distance( p, m1 ) < distance( p, m2 ) ? m1 : m2, u = p - m; float r = length( u ), by = 0.0, room = aG.x * ${(MOST / 255).toFixed(8)} * mid[ 3 ].x, skin = r - room; u /= max( r, 1e-5 );
    int from = aG.y > 1.5 ? 0 : 3, to = aG.y > 1.5 && aG.y < 2.5 ? 3 : 6;
    for ( int k = from; k < to; k ++ ) {
      mat4 g = getBoneMatrix( aG.z + float( k ) ); if ( g[ 0 ].w <= 0.0 ) continue;
      // (the nearest the line out comes to the rod, which is so wide)
      vec3 d = g[ 1 ].xyz - g[ 0 ].xyz, w = m - g[ 0 ].xyz; float dd = dot( d, d ), ud = dot( u, d ), t = clamp( ( dot( w, d ) - ud * dot( u, w ) ) / max( dd - ud * ud, 1e-6 ), 0.0, 1.0 );
      vec3 q = g[ 0 ].xyz + d * t - m; float s = dot( q, u ); vec3 o = q - u * s; float x = dot( o, g[ 2 ].xyz ); o -= g[ 2 ].xyz * clamp( x, - g[ 1 ].w, g[ 1 ].w );
      float off = length( o ), R = g[ 0 ].w, meet = s - sqrt( max( 0.0, R * R - off * off ) ) - ${THIN}, go = r - meet;
      // (an arm in a sleeve: the two cloths meet half way between the two skins)
      go += g[ 2 ].w * max( 0.0, meet - skin );
      // (what went in under the skin lifts no cloth off it: there it stays hidden)
      if ( s > 0.0 && go > 0.0 ) by = max( by, go * ( 1.0 - smoothstep( R, R + ${DRAWN}, off ) ) * smoothstep( skin - R, skin, s ) );
    }
    transformed -= mat3( bindMatrixInverse ) * u * min( by, room );
  }`

/** Each corner's own numbers. `worn`: the corners of a top and of what is over it; `roomOf`: how far one is from the body under
 *  it (metres). */
export function roomsOf(worn: readonly number[], roomOf: (v: number) => number, BI: Uint8Array, BW: Uint8Array): Uint8Array<ArrayBuffer> {
  const own = new Uint8Array(BI.length)
  for (const v of worn) {
    const on = [0, 0, 0, 0]
    for (let k = 0; k < 4; k++) {
      const [, arm, leg, left] = /^(?:(arm|elbow|wrist)|(thigh|knee|ankle))?.*?(L)?$/.exec(BONES[BI[v * 4 + k]])!
      on[arm ? (left ? 0 : 1) : leg ? 3 : 2] += BW[v * 4 + k]
    }
    const what = on.indexOf(Math.max(...on))
    if (what > 2) continue
    // (where an arm and the trunk meet, cloth belongs to neither: pressed this way here and that way beside it, it would tear)
    const room = roomOf(v) * smooth(0.5, 0.95, on[what] / 255)
    if (room < 0.001) continue
    own[v * 4] = Math.min(255, Math.round((room / MOST) * 255))
    own[v * 4 + 1] = 1 + what
  }
  return own
}

export class Press {
  readonly bones: Bone[] = []
  private readonly tips: V3[]
  private readonly hand: number
  /** is each forearm in a sleeve */
  private readonly sleeved: [number, number]
  /** `own`: each corner's (`roomsOf`), which are told here which bone the first of these is. */
  constructor(
    readonly own: Uint8Array,
    joints: Record<BoneName, readonly number[]>,
    BI: Uint8Array,
    first: number,
  ) {
    const [wrist, joint] = [joints.wristL, joints.fingersL]
    this.hand = Math.hypot(joint[0] - wrist[0], joint[1] - wrist[1], joint[2] - wrist[2]) / PALM
    this.tips = [1, -1].map((k): V3 => [TIP[0] * k * this.hand, TIP[1] * this.hand, 0])
    const low = [0, 0]
    for (let v = 0; v < own.length; v += 4)
      if (own[v + 1]) {
        own[v + 2] = first
        for (const s of [0, 1]) if (BI[v] === ARMS[s][1]) low[s]++
      }
    this.sleeved = [+(low[0] > 8), +(low[1] > 8)]
    for (let k = 0; k < RODS + MIDS.length; k++) {
      const m = new Bone()
      m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false
      this.bones.push(m)
    }
  }
  /** Where the arms are now (their bones' own matrices). */
  step(s: Skeleton) {
    const acts = on('contact')
    const size = Math.hypot(...(s.bones[0].matrixWorld.elements.slice(0, 3) as V3))
    const at = (b: number) => s.bones[b].matrixWorld.elements.slice(12, 15)
    for (const [i, [elbow, wrist, fingers]] of ARMS.entries()) {
      const e = s.bones[fingers].matrixWorld.elements
      const t = this.tips[i]
      const tip = [0, 1, 2].map((k) => e[k] * t[0] + e[4 + k] * t[1] + e[8 + k] * t[2] + e[12 + k])
      const wide = [e[8] / size, e[9] / size, e[10] / size]
      const line = [at(elbow), at(wrist), at(fingers), tip]
      for (let k = 0; k < 3; k++) {
        const [r, half] = ROUND[k]
        const g = this.bones[i * 3 + k].matrixWorld.elements
        const by = size * this.hand
        for (let n = 0; n < 3; n++) [g[n], g[4 + n], g[8 + n]] = [line[k][n], line[k + 1][n], wide[n]]
        ;[g[3], g[7], g[11]] = [acts ? r * by : 0, half * by, k ? 0 : this.sleeved[i] / 2]
      }
    }
    for (const [i, names] of MIDS.entries()) {
      const g = this.bones[RODS + i].matrixWorld.elements
      for (const [k, b] of names.entries()) for (let n = 0; n < 3; n++) g[k * 4 + n] = s.bones[B(b)].matrixWorld.elements[12 + n]
      g[12] = size
    }
  }
}
