import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { sculptMaterial, seasonal, setSculptGlow } from '../../../src/lib/sculpt/material'
import { partGeometry } from '../../../src/models/structures'
import type { Card } from '../../people/engine/rules'
import { assemble, type Person, type Store } from '../../people/engine/assemble'
import { Alive } from '../../people/engine/alive'
import { anyone } from '../../people/engine/dress'
import { levels } from '../../people/engine/light'
import { InHands, Opening } from '../../people/engine/hands'
import { person, type Wish } from '../../people/engine/people'
import { MOODS } from '../../people/engine/recipe'
import { dice } from '../base/dice'
import { surprise } from '../base/engine'
import { build, discard, thingTris, type Built } from '../base/thing'
import { wornOf } from '../base/wear'
import { clothMesh } from '../cloth/thing'
import motion, { actOf, FACES, idles, pair, waysIn, type Mover, type Rest, type Together, type Ways, type What } from '../motion/engine'
import { toolOf } from '../tools/engine'
import { sown } from './cover'
import { Weather } from './weather'
import type { Door } from './doors'
import { edgeOf, type Ground, type Item, type Place, type Someone } from './engine'

// A place's plan (engine.ts) drawn: everything that stands becomes a few big meshes, one a material; the ground is one
// painted picture; the people are dressed, move, hold what they work with, and are lighter the further they are.

/** Everything that stands, one mesh a material, a thing at a time: so that a place that is kept otherwise may be drawn anew
 *  while it is looked at. */
export function* merged(items: readonly Item[]): Generator<void, THREE.Group> {
  const by = new Map<THREE.Material, { list: THREE.BufferGeometry[]; cast: boolean }>()
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  for (const i of items) {
    yield
    for (const [name, p] of Object.entries(i.thing.parts)) {
      const g = partGeometry(p)
      if (!g.getAttribute('position')?.count) continue
      // (how it is kept: four bytes a vertex, so that a mended board stands in an old fence and nothing more is drawn)
      g.setAttribute('worn', new THREE.BufferAttribute(wornOf(i.thing, name, g.getAttribute('position').count, p.is), 4, true))
      const mat = sculptMaterial({ ...p.material, worn: true })
      const own = by.get(mat) ?? { list: [], cast: false }
      own.cast ||= p.castShadow ?? true
      by.set(mat, own)
      for (const s of i.spots) {
        const c = g.clone()
        c.userData = {}
        const k = s.scale ?? 1
        c.applyMatrix4(m.compose(new THREE.Vector3(s.at[0], s.y ?? 0, s.at[1]), q.setFromAxisAngle(up, s.yaw), new THREE.Vector3(k, k, k)))
        own.list.push(c)
      }
      g.dispose()
    }
  }
  const root = new THREE.Group()
  for (const [mat, { list, cast }] of by) {
    yield
    // (some have a colour more than others, some have no index: only those alike go together)
    const alike = new Map<string, THREE.BufferGeometry[]>()
    for (const g of list) {
      const key = `${!!g.index}|${Object.entries(g.attributes).map(([n, a]) => `${n}${a.itemSize}${(a as THREE.BufferAttribute).array.constructor.name}${a.normalized}`).sort().join()}` // prettier-ignore
      alike.set(key, [...(alike.get(key) ?? []), g])
    }
    for (const l of alike.values()) {
      const g = l.length > 1 ? mergeGeometries(l) : l[0]
      if (l.length > 1) for (const o of l) o.dispose()
      const mesh = new THREE.Mesh(g, mat)
      mesh.castShadow = cast
      mesh.receiveShadow = true
      root.add(mesh)
    }
  }
  return root
}
const whole = <T>(g: Generator<unknown, T>): T => {
  for (;;) {
    const r = g.next()
    if (r.done) return r.value
  }
}
/** The same in one go. */
export const still = (items: readonly Item[]): THREE.Group => whole(merged(items))

const css = (c: THREE.Color, k = 1) => `rgb(${[c.r, c.g, c.b].map((v) => Math.round(Math.min(1, Math.pow(Math.max(0, v), 1 / 2.2) * k) * 255)).join()})`
/** The ground as one picture: two greens in clouds, blades, paths with worn edges, stones laid in them, dug earth. */
function painted(o: Ground, seed: number, px: number): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')!
  const d = dice(seed).of('ground')
  const k = px / (o.r * 2)
  const at = (x: number, z: number): [number, number] => [(x - o.mid[0] + o.r) * k, (z - o.mid[1] + o.r) * k]
  const [a, b, path] = [o.a, o.b, o.path].map((q) => new THREE.Color(q))
  g.fillStyle = css(a)
  g.fillRect(0, 0, px, px)
  for (let i = 0; i < 260; i++) {
    const [x, y, r] = [d() * px, d() * px, d.in(0.6, 2.8) * k]
    const s = g.createRadialGradient(x, y, 0, x, y, r)
    const q = d.yes(0.6) ? b : a.clone().multiplyScalar(0.82)
    s.addColorStop(0, css(q).replace('rgb', 'rgba').replace(')', ',0.42)'))
    s.addColorStop(1, css(q).replace('rgb', 'rgba').replace(')', ',0)'))
    g.fillStyle = s
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  g.lineWidth = Math.max(1, 0.016 * k)
  for (let i = 0; i < 15000; i++) {
    const [x, y] = [d() * px, d() * px]
    g.strokeStyle = css(d.yes() ? b : a, d.in(0.86, 1.1))
      .replace('rgb', 'rgba')
      .replace(')', ',0.55)')
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + d.in(-0.05, 0.05) * k, y - d.in(0.03, 0.12) * k)
    g.stroke()
  }
  // paths: worn at the edge, lighter in the middle
  const blot = (x: number, z: number, r: number, c2: string) => {
    const [u, v] = at(x, z)
    g.fillStyle = c2
    g.beginPath()
    g.ellipse(u, v, r * k, r * k * d.in(0.7, 1), d.in(0, 3), 0, 7)
    g.fill()
  }
  const along = (line: [number, number][], f: (x: number, z: number, nx: number, nz: number) => void, step: number) => {
    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]]
      const l = Math.hypot(q[0] - p[0], q[1] - p[1])
      for (let t = 0; t < l; t += step) f(p[0] + ((q[0] - p[0]) * t) / l, p[1] + ((q[1] - p[1]) * t) / l, -(q[1] - p[1]) / l, (q[0] - p[0]) / l)
    }
  }
  for (const [shade, grow] of [
    [0.84, 0.1],
    [1, 0],
  ])
    for (const w of o.paths) if (w.kind !== 'stones' || shade < 1) along(w.line, (x, z, nx, nz) => {
        {
          const wide = w.kind === 'stones' ? w.wide * 0.42 : w.wide
          for (const e of [-1, 0, 1]) blot(x + nx * e * wide * 0.26 + d.in(-0.05, 0.05), z + nz * e * wide * 0.26 + d.in(-0.05, 0.05), wide * 0.25 + grow + d.in(-0.05, 0.05), css(w.kind === 'stones' ? a.clone().lerp(b, 0.3) : path, shade))
        }
      }, 0.16) // prettier-ignore
  // what a path is laid with
  const slab = (x: number, z: number, r: number, turn: number, tone: number) => {
    const [u, v] = at(x, z)
    const n = 5 + Math.floor(d() * 3)
    const pts = Array.from({ length: n }, (_, i) => [turn + (i / n) * 6.283 + d.in(-0.16, 0.16), r * d.in(0.84, 1.08)])
    for (const [off, fill] of [
      [0.022, css(path, tone * 0.72)],
      [0, css(path, tone)],
    ] as const) {
      g.fillStyle = fill
      g.beginPath()
      for (const [q, s] of pts) g.lineTo(u + Math.cos(q) * s * k, v + Math.sin(q) * s * k + off * k)
      g.fill()
    }
  }
  const laid: [number, number, number][] = []
  const lay = (x: number, z: number, r: number, tone: [number, number]) => {
    if (laid.some((q) => Math.hypot(q[0] - x, q[1] - z) < (q[2] + r) * 0.93)) return
    laid.push([x, z, r])
    slab(x, z, r, d.in(0, 6), d.in(...tone))
  }
  for (const w of o.paths) {
    if (w.kind === 'paved') along(w.line, (x, z, nx, nz) => { const e = d.in(-0.5, 0.5) * w.wide * 0.86; lay(x + nx * e, z + nz * e, d.in(0.14, 0.24), [0.94, 1.1]) }, 0.035) // prettier-ignore
    if (w.kind === 'stones') along(w.line, (x, z, nx, nz) => { const e = d.in(-0.12, 0.12); lay(x + nx * e, z + nz * e, d.in(0.25, 0.32), [0.96, 1.12]) }, 0.08) // prettier-ignore
    if (w.kind === 'gravel' || w.kind === 'earth') along(w.line, (x, z, nx, nz) => { for (let i = 0; i < 5; i++) { const e = d.in(-0.5, 0.5) * w.wide; blot(x + nx * e, z + nz * e, d.in(0.012, w.kind === 'earth' ? 0.022 : 0.034), css(path, d.in(0.76, 1.2))) } }, 0.05) // prettier-ignore
    if (w.kind === 'walk')
      along(w.line, (x, z, nx, nz) => {
        const [u, v] = at(x, z)
        g.save()
        g.translate(u, v)
        g.rotate(Math.atan2(nz, nx))
        const t = d.in(0.78, 1.02)
        g.fillStyle = css(path, t * 0.6)
        g.fillRect((-w.wide / 2) * k, -0.1 * k, w.wide * k, 0.2 * k)
        g.fillStyle = css(path, t)
        g.fillRect((-w.wide / 2 + d.in(-0.03, 0.03)) * k, -0.086 * k, w.wide * k, 0.165 * k)
        g.restore()
      }, 0.19) // prettier-ignore
  }
  if (o.square) {
    for (let i = 0; i < 5; i++) blot(0, 0, o.square + 0.06 * i - 0.1, css(path, 0.8))
    for (let ring = 0; ring * 0.4 < o.square; ring++) {
      const n = Math.max(1, Math.round((ring * 0.4 * 6.283) / 0.42))
      for (let i = 0; i < n; i++) slab(Math.sin((i / n) * 6.283) * ring * 0.4, Math.cos((i / n) * 6.283) * ring * 0.4, 0.19, d.in(0, 6), d.in(0.93, 1.12))
    }
  }
  for (const q of o.beds) {
    const [u, v] = at(...q.at)
    g.save()
    g.translate(u, v)
    g.rotate(-q.yaw)
    for (const [m, col] of [
      [0.1, '#6b4a30'],
      [0, '#54381f'],
    ] as const) {
      g.fillStyle = col
      g.beginPath()
      g.roundRect((-q.half[0] - m) * k, (-q.half[1] - m) * k, (q.half[0] + m) * 2 * k, (q.half[1] + m) * 2 * k, 0.16 * k)
      g.fill()
    }
    g.strokeStyle = '#7a5637'
    g.lineWidth = 0.05 * k
    for (let z = -q.half[1] + 0.12; z < q.half[1]; z += 0.24) {
      g.beginPath()
      g.moveTo((-q.half[0] + 0.1) * k, z * k)
      g.lineTo((q.half[0] - 0.1) * k, (z + d.in(-0.03, 0.03)) * k)
      g.stroke()
    }
    g.restore()
  }
  if (o.water) {
    // a wet rim
    const [u, v] = at(...o.water.at)
    for (const [m, col] of [
      [0.42, css(path, 0.95)],
      [0.2, css(path, 0.72)],
    ] as const) {
      g.fillStyle = col
      g.beginPath()
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2
        const f = edgeOf(a, o.water.bends)
        const [x, z] = [Math.cos(a) * (o.water.r[0] * f + m), Math.sin(a) * (o.water.r[1] * f + m)]
        g.lineTo(u + (x * Math.cos(o.water.yaw) + z * Math.sin(o.water.yaw)) * k, v + (-x * Math.sin(o.water.yaw) + z * Math.cos(o.water.yaw)) * k)
      }
      g.fill()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
type Light = {
  sun: number
  much: number
  sky: number
  ground: number
  fill: number
  room: number
  at: [number, number, number]
  tint: string
  dim: number
  /** windows, lanterns and lamps */ glow: number
  /** its light is the moon's */ moon?: true
}
const HOURS = {
  day: { sun: 0xfff0dc, much: 3.1, sky: 0xeaf2ff, ground: 0xa88a66, fill: 1.5, room: 0.35, at: [-0.36, 0.71, 0.58], tint: '#ffffff', dim: 0, glow: 0 },
  morning: { sun: 0xffdfae, much: 3.2, sky: 0xe4ecff, ground: 0xb09070, fill: 1.35, room: 0.32, at: [-0.76, 0.42, 0.5], tint: '#ffe3c0', dim: 0.45, glow: 0 },
  dusk: { sun: 0xff8f52, much: 1.7, sky: 0x8f93d6, ground: 0x5d4658, fill: 0.85, room: 0.13, at: [0.8, 0.28, 0.42], tint: '#c98298', dim: 0.8, glow: 1 },
  /** outside, late: dark and blue, and who is there is still seen */
  night: { sun: 0x9db4ff, much: 1.15, sky: 0x5468b8, ground: 0x2c3358, fill: 0.95, room: 0.09, at: [0.34, 0.8, 0.5], tint: '#1b2547', dim: 0.94, glow: 1, moon: true },
  /** a room in the evening: its lamps, and the dark behind the windows */
  lamps: { sun: 0xffc98c, much: 2.1, sky: 0xffe0b8, ground: 0x8a6048, fill: 1.25, room: 0.22, at: [0.22, 0.86, 0.46], tint: '#2b3558', dim: 0.94, glow: 1 },
} satisfies Record<string, Light> as Record<string, Light>
/** a day's round: at which hour each of them is there; between two it goes softly from one to the other */
const ROUND: readonly [number, Light][] = [[0, HOURS.night], [4.9, HOURS.night], [6.8, HOURS.morning], [9.5, HOURS.day], [15.8, HOURS.day], [18.2, HOURS.dusk], [20.2, HOURS.night], [24, HOURS.night]] // prettier-ignore
export type Actor = {
  p: Person
  mover: Mover
  alive: Alive
  at: (far: number) => void
  who: Someone
  hands: InHands
  /** the one thing that this one and another do, and when it is over: what it is, and when they do it again */
  two: { what: What; other: Actor; now: Together; again: number; gift: Built | null; half: number; mid: THREE.Vector3 } | null
  /** the door they open, and what they take from behind it */
  opens?: Opening
  /** another one moves this one now */
  led: boolean
  /** from outside: `drive` moves this one */
  guest?: true
  next: number
  k: number
  values: Parameters<typeof idles>[0]
  moves?: Ways
  /** the person's own number, the same wherever they are (../life/play.ts) */
  number?: number
  swung: number
}

/** An open doorway: soft at its edges, so that it lies well in a door of any shape. */
const OPENED = new THREE.ShaderMaterial({
  uniforms: { open: { value: 0 }, lit: { value: 0 } },
  vertexShader: 'varying vec2 vP; void main() { vP = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: `
    uniform float open; uniform float lit; varying vec2 vP;
    void main() {
      // (it opens from its one side)
      float a = smoothstep( 0.0, 0.1, vP.x ) * smoothstep( open + 0.02, open - 0.1, vP.x ) * smoothstep( 1.0, 0.86, vP.y ) * smoothstep( 0.0, 0.02, vP.y );
      gl_FragColor = vec4( mix( vec3( 0.03, 0.022, 0.018 ), vec3( 1.0, 0.62, 0.26 ) * ( 0.55 + 0.45 * vP.y ), lit ), a );
      #include <colorspace_fragment>
    }`,
  transparent: true,
  depthWrite: false,
})
/** Someone from outside the plan (the world that runs by itself: ../life): who they are, and the number of their ways. */
export type Guest = { id: string; wish: Wish; seed: number }
/** The parts of a scene a place needs, whoever's it is (the page's, a picture's). */
export type Where = { scene: THREE.Scene; cam: THREE.Camera; sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight }
export class PlaceStage {
  readonly root = new THREE.Group()
  readonly actors: Actor[] = []
  private readonly own: { dispose: () => void }[] = []
  gone = false
  tris = 0
  constructor(
    public plan: Place,
    readonly w: Where,
    readonly seed: number,
    px = 2048,
  ) {
    this.stand(plan)
    if (plan.woven) {
      const m = clothMesh(plan.woven)
      this.root.add(m)
      this.own.push(plan.woven)
    }
    const g = plan.ground
    let floorMat: THREE.MeshStandardMaterial | null = null
    if (g) {
      const map = painted(g, seed, px)
      const geo = new THREE.CircleGeometry(g.r, 72).rotateX(-Math.PI / 2)
      // (the picture's own north is −z)
      const [p, uv] = [geo.getAttribute('position'), geo.getAttribute('uv')]
      for (let k = 0; k < p.count; k++) uv.setXY(k, p.getX(k) / g.r / 2 + 0.5, 0.5 - p.getZ(k) / g.r / 2)
      // (a lawn has its season's colour; sand and stone keep their own)
      const grassy = new THREE.Color(g.a)
      const mat = seasonal(new THREE.MeshStandardMaterial({ map, roughness: 0.95 }), { grass: grassy.g > grassy.r })
      floorMat = mat
      const floor = new THREE.Mesh(geo, mat)
      floor.receiveShadow = true
      // a rim of earth under it: the place is a piece of land on a table
      const rim = new THREE.CylinderGeometry(g.r, g.r * 0.985, 0.55, 72, 1, true).translate(0, -0.275, 0)
      const rimMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(g.path).multiplyScalar(0.55), roughness: 1 })
      const under = new THREE.Mesh(rim, rimMat)
      for (const m of [floor, under]) m.position.set(g.mid[0], 0, g.mid[1])
      this.root.add(floor, under)
      this.own.push(map, geo, mat, rim, rimMat)
      if (g.water) {
        const q = g.water
        const pond = new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2)
        const at = pond.getAttribute('position')
        for (let i = 1; i < at.count; i++) {
          const f = edgeOf(Math.atan2(at.getZ(i), at.getX(i)), q.bends)
          at.setXYZ(i, at.getX(i) * f, 0, at.getZ(i) * f)
        }
        const wm = new THREE.MeshStandardMaterial({ color: 0x2f8fa6, roughness: 0.12, metalness: 0.05, envMapIntensity: 2.4, transparent: true, opacity: 0.93 })
        wm.onBeforeCompile = (sh) => {
          sh.uniforms.uT = this.time
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = uv * 2.0 - 1.0;')
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec2 vP; uniform float uT;')
            .replace(
              '#include <color_fragment>',
              `#include <color_fragment>
              float rr = length( vP );
              diffuseColor.rgb = mix( diffuseColor.rgb * 0.62, vec3( 0.32, 0.62, 0.58 ), smoothstep( 0.35, 1.0, rr ) );
              diffuseColor.rgb += 0.1 * smoothstep( 0.035, 0.0, abs( rr - 0.955 - 0.012 * sin( atan( vP.y, vP.x ) * 9.0 + uT ) ) );`,
            )
            .replace(
              '#include <normal_fragment_maps>',
              `#include <normal_fragment_maps>
              vec2 wv = vP * 9.0;
              normal = normalize( normal + 0.07 * vec3( sin( wv.x * 1.7 + uT * 1.1 + sin( wv.y ) ), 0.0, cos( wv.y * 2.3 - uT * 0.9 + sin( wv.x * 1.3 ) ) ) );`,
            )
        }
        const mesh = new THREE.Mesh(pond, wm)
        mesh.scale.set(q.r[0], 1, q.r[1])
        mesh.rotation.y = q.yaw
        mesh.position.set(q.at[0], 0.012, q.at[1])
        mesh.receiveShadow = true
        this.root.add(mesh)
        this.own.push(pond, wm)
      }
    }
    this.weather = new Weather(this.root, floorMat)
    w.scene.add(this.root)
    this.light()
  }
  /** what falls, how wet it is, the season (weather.ts): set `rain` and `season`, it comes by itself */
  readonly weather: Weather
  private stands: THREE.Object3D[] = []
  /** what is not stood with the rest (a thing's name in the world: `house3.0`): whoever names it draws it (homes.ts) */
  apart: ReadonlySet<string> = new Set()
  /** what covers the ground, and for how much neglect it was sown */
  private cover: { wild: number; meshes: THREE.Mesh[] } | null = null
  /** All that stands and grows close by, as this plan has it. The same place kept otherwise (keep.ts) may come in its stead: its
   *  ground, its light and its people stay. In one go it takes a moment, so it belongs behind something (dust, a blink);
   *  `standing` does it a thing at a time, and what stood is there until the last. */
  stand(plan: Place) {
    whole(this.standing(plan))
  }
  *standing(plan: Place): Generator<void, void> {
    // (`?.`: the hunters make a stage without its fields)
    const rest = plan.items.flatMap((i, a) => {
      const spots = this.apart?.size ? i.spots.filter((_, b) => !this.apart.has(`${i.what}${a}.${b}`)) : i.spots
      return spots.length === i.spots.length ? [i] : spots.length ? [{ ...i, spots }] : []
    })
    const s = yield* merged([...rest, ...(plan.grown ?? [])])
    yield
    // (sown anew only where it is weeded or left otherwise)
    const wild = plan.ground?.wild ?? 0
    const cover = this.cover?.wild === wild ? this.cover : { wild, meshes: plan.ground ? yield* sown(plan, plan.ground, this.seed) : [] }
    if (this.gone) return [s, ...cover.meshes].forEach((o) => this.lose(o))
    this.plan = plan
    this.cover = cover
    const was = this.stands
    this.stands = [s, ...cover.meshes]
    this.root.add(...this.stands)
    for (const o of was) if (!this.stands.includes(o)) this.lose(o)
    this.tris = plan.tris + (plan.grown ?? []).reduce((n, i) => n + thingTris(i.thing) * i.spots.length, 0)
    for (const m of this.stands.slice(1) as THREE.Mesh[]) this.tris += (m.geometry.index ?? m.geometry.getAttribute('position')).count / 3
  }
  private lose(o: THREE.Object3D) {
    this.root.remove(o)
    o.traverse((m) => (m as THREE.Mesh).geometry?.dispose())
  }
  private readonly time = { value: 0 }
  private hour() {
    return HOURS[!this.plan.ground && this.plan.hour === 'dusk' ? 'lamps' : this.plan.hour] ?? HOURS.day
  }
  /** The place's own hour (again after the picture is framed anew: that puts the sun back where a shop window has it). */
  light() {
    this.shine(this.hour(), this.hour(), 0)
  }
  private readonly tint = new THREE.Color()
  private readonly ahead = new THREE.Vector3()
  private dim = 0
  private readonly mixed = [new THREE.Color(), new THREE.Color(), new THREE.Vector3()] as const
  /** The light between two of them (`k`: how far from the one to the other). Nothing is built again or made. */
  private shine(a: Light, b: Light, k: number) {
    const { scene, sun, hemi } = this.w
    const [p, q, at] = this.mixed
    const mix = (x: number, y: number) => x + (y - x) * k
    const both = (c: THREE.Color, x: THREE.ColorRepresentation, y: THREE.ColorRepresentation) => c.lerpColors(p.set(x), q.set(y), k)
    // (from the sun to the moon there is one light: it goes out in the one place and comes on in the other)
    const other = !a.moon !== !b.moon
    const far = sun.position.length()
    both(sun.color, a.sun, b.sun)
    sun.intensity = other ? (k < 0.5 ? a.much * (1 - 2 * k) : b.much * (2 * k - 1)) : mix(a.much, b.much)
    sun.position.set(...a.at)
    if (other ? k >= 0.5 : k > 0) sun.position.lerp(at.set(...b.at), other ? 1 : k)
    sun.position.setLength(far)
    both(hemi.color, a.sky, b.sky)
    both(hemi.groundColor, a.ground, b.ground)
    hemi.intensity = mix(a.fill, b.fill)
    scene.environmentIntensity = mix(a.room, b.room)
    // (windows, lanterns and lamps are lit in the evening)
    setSculptGlow(mix(a.glow, b.glow))
    both(this.tint, a.tint, b.tint)
    this.dim = mix(a.dim, b.dim)
    // (clouds: less of the sun, more of the sky, and all of it greyer)
    const grey = this.weather.falls
    if (grey > 0) {
      sun.intensity *= 1 - 0.62 * grey
      hemi.color.lerp(p.set(0xc4ccd6), 0.6 * grey)
      this.tint.lerp(p.set(0x8d98a5).multiplyScalar(1 - 0.75 * this.dim), 0.75 * grey)
      this.dim += (0.75 - this.dim) * grey * (this.dim < 0.75 ? 1 : 0)
    }
  }
  /** The light of any moment of the day (0 to 24), for a place whose day goes by. */
  hourIs(h: number) {
    let k = 1
    while (k < ROUND.length - 1 && ROUND[k][0] <= h) k++
    const [from, a] = ROUND[k - 1]
    const [to, b] = ROUND[k]
    const u = Math.min(1, Math.max(0, (h - from) / (to - from)))
    this.shine(a, b, u * u * (3 - 2 * u))
  }
  /** The sky behind it, for the page's own colours. */
  sky(): [string, string] {
    return this.plan.theme.sky.map((c) => `#${new THREE.Color(c).lerp(this.tint, this.dim).getHexString()}`) as [string, string]
  }
  /** The people, one after another (`each`: after every one, so a page can breathe). */
  async people(store: Store, each: () => Promise<void> = async () => {}, light = true) {
    const cards = new Map(store.cards.map((c) => [c.id, c])) as Map<string, Card>
    for (const [k, who] of this.plan.people.entries()) {
      if (this.gone) return
      // (someone of the age that is asked: the dice are thrown again until they are)
      let wish = anyone(cards, who.seed, undefined, {}, { style: who.dress })
      for (let n = 1; who.kid !== undefined && who.kid !== wish.figure.age < 14 && n < 30; n++) wish = anyone(cards, who.seed + n * 7919, undefined, {}, { style: who.dress })
      // (whoever works with their hands has them free)
      delete (wish as { hold?: unknown }).hold
      // (in a house a hat, a bag and gloves hang by the door; a school bag stays, and now and then a hat)
      if (!this.plan.ground) for (const s of ['hat', 'back', 'hands'] as const) if (!(s === 'back' && who.dress === 'school') && who.seed % 9) delete wish.parts[s]
      const p = await assemble(store, person(`place ${k}`, wish))
      if (this.gone) return
      const l = light ? await levels(p) : null
      const r = surprise(motion, who.seed, {
        style: wish.figure.age < 12 ? 'kid' : wish.figure.age > 66 ? dice(who.seed).pick(['granny', 'farmer']) : dice(who.seed).pick(['easy', 'easy', 'busy', 'lady', 'cowboy']),
      })
      const age = Math.min(85, wish.figure.age)
      const act = who.act && actOf(who.act, wish.moves, age, (who.rest as Rest | undefined) ?? 'stand')
      const values = { ...r.values, ...waysIn(wish.moves), age, act: 'none', rest: 'stand', speed: 0, turn: 0, limp: 'no' }
      const mover = motion.make(values, who.seed)
      const seat = who.seat ?? 0
      let [x, z] = who.at
      if (who.rest === 'chair') {
        // (their feet stand before the seat, and the hips go back to it)
        mover.rest('chair', seat)
        mover.step(p, 0, 0)
        const b = mover.sitBack()
        x += Math.sin(who.yaw) * b
        z += Math.cos(who.yaw) * b
      } else if (who.rest === 'lie') mover.rest('lie')
      mover.put(x, z, who.yaw, who.y ?? 0)
      const a: Actor = {
        p,
        mover,
        alive: new Alive(p.face),
        at: (far) => l?.at(far),
        who,
        hands: new InHands(p, mover),
        two: null,
        led: false,
        next: 2 + dice(who.seed).in(0, 5),
        k: 0,
        values,
        moves: wish.moves,
        swung: 0,
      }
      if (act) mover.do(act, { again: true })
      a.hands.ask(act, who.seed, null, { age: values.age as number, placed: true })
      if (who.opens) a.opens = new Opening(p, mover, a.hands, { ...who.opens, door: this.plan.items.find((i) => i.door)?.door }, this.root, who.seed, act)
      // (so that ten people never move as one)
      mover.step(p, 0, 0)
      for (let q = dice(who.seed).in(0, 40); q > 0; q--) this.move(a, 0, 1 / 20)
      this.actors.push(a)
      this.root.add(p.root)
      this.tris += p.tris
      await each()
    }
    for (const a of this.actors) if (a.who.pair) this.join(a, this.actors[a.who.pair.with], a.who.pair.what)
    for (const a of this.actors)
      if (a.who.with !== undefined && !a.two && !a.led) {
        const o = this.actors[a.who.with]
        if (o) a.mover.look([o.who.at[0], o.p.info.joints.head[1] * o.p.info.tall + (o.who.y ?? 0) + 0.06, o.who.at[1]])
      }
  }
  private readonly doors = new Map<string, THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>>()
  /** A door that someone goes through stands open (0 to 1): what is behind it is seen, dark by day and lit in the evening. */
  opens(id: string, { at, yaw, wide, sill, high, hangs }: Door, open: number) {
    if (hangs) this.swings(id, hangs, open)
    let m = this.doors.get(id)
    if (!m) {
      if (!open) return
      m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), OPENED.clone())
      m.scale.set(wide, high, 1)
      // (just before its leaf)
      m.position.set(at[0] + Math.sin(yaw) * 0.07, sill + high / 2, at[1] + Math.cos(yaw) * 0.07)
      m.rotation.y = yaw
      this.doors.set(id, m)
      this.root.add(m)
    }
    // (behind a leaf that swings all of it is open at once, and until that is shut: `hang`)
    if (!hangs) m.visible = open > 0
    m.material.uniforms.open.value = hangs ? 1.2 : open
    m.material.uniforms.lit.value = Math.min(1, this.dim * 1.2)
  }
  /** The leaves that hang on their hinges: made when somebody first goes through, seen only while they are not shut (then the
   *  thing's own is, and nothing more is drawn). `to`: how far open they are to be. */
  private readonly leaves = new Map<string, { pin: THREE.Group; built: Built; swing: number; k: number; to: number }>()
  private swings(id: string, q: NonNullable<Door['hangs']>, to: number) {
    let l = this.leaves.get(id)
    if (!l) {
      if (!to) return
      const built = build(q.thing)
      const [stands, pin] = [new THREE.Group(), new THREE.Group()]
      stands.position.set(...q.at)
      stands.rotation.y = q.yaw
      stands.scale.setScalar(q.scale)
      // (before the dark of the opening, and that before the leaf that is shut)
      pin.position.set(q.hinge[0], q.hinge[1], q.hinge[2] + 0.06)
      built.root.position.set(-q.hinge[0], -q.hinge[1], -q.hinge[2])
      stands.add(pin.add(built.root))
      this.root.add(stands)
      this.leaves.set(id, (l = { pin, built, swing: q.swing, k: 0, to }))
    }
    // (wide open until they are well in)
    l.to = Math.min(1, to * 1.6)
  }
  private hang(dt: number) {
    for (const [id, l] of this.leaves) {
      l.k += Math.max(-2.4 * dt, Math.min(2.4 * dt, l.to - l.k))
      l.pin.rotation.y = l.swing * l.k
      l.pin.visible = this.doors.get(id)!.visible = l.k > 0
    }
  }
  readonly guests = new Map<string, Actor>()
  /** drawn lighter than their distance asks, and their faces rest: the day goes by quicker than they can be looked at */
  quick = false
  /** moves the guests, every frame (../life/play.ts) */
  drive: ((t: number, dt: number) => void) | null = null
  /** People who come from outside: they stand where they are put, do nothing by themselves, and `drive` moves them. */
  async cast(store: Store, guests: readonly Guest[], each: () => Promise<void> = async () => {}, light = true) {
    for (const { id, wish, seed } of guests) {
      const p = await assemble(store, person(`guest ${id}`, wish))
      const l = light && !this.gone ? await levels(p) : null
      if (this.gone) return
      const age = Math.min(85, wish.figure.age)
      const values = {
        ...surprise(motion, seed, { style: age < 12 ? 'kid' : age > 66 ? 'granny' : 'easy' }).values,
        ...waysIn(wish.moves),
        age,
        act: 'none',
        rest: 'stand',
        speed: 0,
        turn: 0,
        limp: 'no',
      }
      const mover = motion.make(values, seed)
      mover.ground = 'follows'
      mover.step(p, 0, 0)
      const a: Actor = {
        p,
        mover,
        alive: new Alive(p.face),
        at: (far) => l?.at(far),
        who: { seed, at: [0, 0], yaw: 0 } as Someone,
        hands: new InHands(p, mover),
        two: null,
        led: false,
        guest: true,
        next: 0,
        k: 0,
        values,
        moves: wish.moves,
        number: wish.who?.seed ?? wish.moves?.seed ?? dice(1).of(id)() * 1e9,
        swung: 0,
      }
      this.guests.set(id, a)
      this.actors.push(a)
      this.root.add(p.root)
      this.tris += p.tris
      await each()
    }
  }
  /** A guest in other clothes, at once: the body made for it (../../people/engine/cut.ts) stands as the old one stood and goes
   *  on with what that did; the old one is let go. */
  redress(id: string, { p, at }: Pick<Actor, 'p' | 'at'>) {
    const a = this.guests.get(id)
    if (!a) return
    const { root, mesh } = a.p
    p.root.position.copy(root.position)
    p.root.quaternion.copy(root.quaternion)
    p.root.visible = root.visible
    // (what hangs has bones of its own, and those are each body's)
    for (const k of Object.keys(p.bones) as (keyof typeof p.bones)[]) {
      p.bones[k].position.copy(a.p.bones[k].position)
      p.bones[k].quaternion.copy(a.p.bones[k].quaternion)
    }
    this.root.remove(root)
    this.root.add(p.root)
    this.tris += p.tris - a.p.tris
    a.hands.wear(p)
    Object.assign(a, { p, at, alive: new Alive(p.face) })
    a.mover.meet(p)
    mesh.geometry.dispose()
    mesh.skeleton.dispose()
  }
  /** Two do one thing: hand in hand all along, or a greeting before they talk. */
  private join(a: Actor, other: Actor | undefined, what: What) {
    if (!other || this.gone) return
    let [gift, half]: [Built | null, number] = [null, 0.1]
    const mid = new THREE.Vector3()
    if (what === 'give') {
      gift = build(toolOf(dice(a.who.seed).pick(['bread', 'flowers', 'apple', 'book']), a.who.seed))
      const box = new THREE.Box3().setFromObject(gift.root)
      box.getCenter(mid)
      half = (box.max.x - box.min.x) / 2
      this.root.add(gift.root)
    }
    const [x, z] = [(a.who.at[0] + other.who.at[0]) / 2, (a.who.at[1] + other.who.at[1]) / 2]
    const yaw = Math.atan2(other.who.at[0] - a.who.at[0], other.who.at[1] - a.who.at[1])
    const one = { mover: a.mover, person: a.p }
    const two = { mover: other.mover, person: other.p }
    a.two = { what, other, now: pair(one, two, what, what === 'walk' ? null : { x, z, yaw }, half), again: 0, gift, half, mid }
    other.led = true
    a.hands.ask(null)
    other.hands.ask(null)
  }
  /** One frame of the two; true while it goes on. */
  private both(a: Actor, t: number, dt: number): boolean {
    const w = a.two!
    if (w.now.done) {
      // (it is over: they talk, and after a while it comes again)
      if (!w.again) {
        w.again = t + 16 + (a.who.seed % 12)
        if (w.gift) w.gift.root.visible = false
        const high = (o: Actor) => o.p.info.joints.head[1] * o.p.info.tall + (o.who.y ?? 0) + 0.06
        for (const [one, o] of [
          [a, w.other],
          [w.other, a],
        ] as const) {
          // prettier-ignore
          one.mover.do(one.who.act, { again: true })
          one.hands.ask(one.who.act, one.who.seed, null, { age: one.values.age as number, placed: true })
          one.mover.look([o.mover.place.x, high(o), o.mover.place.z])
        }
      } else if (t > w.again) {
        const [p, q] = [a.mover.place, w.other.mover.place]
        w.now = pair({ mover: a.mover, person: a.p }, { mover: w.other.mover, person: w.other.p }, w.what, { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, yaw: Math.atan2(q.x - p.x, q.z - p.z) }, w.half) // prettier-ignore
        w.again = 0
        a.hands.ask(null)
        w.other.hands.ask(null)
      }
      return false
    }
    w.now.step(t, dt)
    if (w.gift) {
      w.gift.root.visible = true
      w.gift.root.position.set(...w.now.meet).sub(w.mid)
    }
    return true
  }
  private move(a: Actor, t: number, dt: number) {
    const { mover, who } = a
    // (who is led is moved by the other one, as long as they are at it)
    if (a.led && this.actors.some((o) => o.two?.other === a && !o.two.now.done)) return
    if (who.way) {
      const { x, z, yaw } = mover.place
      let to = who.way[a.k % who.way.length]
      if (Math.hypot(to[0] - x, to[1] - z) < 0.45) to = who.way[++a.k % who.way.length]
      let turn = Math.atan2(to[0] - x, to[1] - z) - yaw
      turn = Math.atan2(Math.sin(turn), Math.cos(turn))
      mover.go(Math.abs(turn) > 1.2 ? 0.55 : 1.05, Math.max(-1.6, Math.min(1.6, turn * 2.2)))
    } else if (!who.act && !who.rest && t > a.next) {
      const small = idles(a.values, who.seed, a.k++)
      mover.do(small && actOf(small, a.moves, a.values.age as number))
      a.next = t + 5 + ((who.seed >> (a.k % 8)) & 7)
    }
    if (a.two && this.both(a, t, dt)) return
    a.opens?.step(dt)
    mover.step(a.p, t, dt)
  }
  /** whoever asked for less motion: the people live on, but nothing sways, flows or falls */
  calm = false
  /** One frame of everyone. */
  step(t: number, dt: number, still = false) {
    const eye = this.w.cam.position
    this.time.value = still || this.calm ? 0 : t
    this.weather.calm = still || this.calm
    if (this.plan.ground) this.weather.step(dt, eye, this.w.cam.getWorldDirection(this.ahead), 1 - 0.8 * this.dim)
    if (!still) this.drive?.(t, dt)
    this.hang(dt)
    for (const a of this.actors) {
      // (a guest who is at home is not there at all)
      if (a.guest && !a.p.root.visible) continue
      const at = a.p.root.position
      let far = Math.hypot(eye.x - at.x, eye.y - at.y - 1, eye.z - at.z)
      if (this.quick) far = Math.max(far, 11)
      a.at(far)
      if (!still && !a.guest) this.move(a, t, dt)
      a.p.root.updateWorldMatrix(true, true)
      a.hands.far = far > 14
      a.hands.step(still ? 0 : dt)
      const { hairs, cage } = a.p.sway
      // (a head of hair holds its water longer than the ground)
      if (!still && hairs && this.plan.ground) hairs.wet = this.weather.wets(hairs.wet, dt, at, 90)
      if (!still && cage && this.plan.ground) cage.wet = this.weather.wets(cage.wet, dt, at)
      if (!still) a.p.sway.step(a.p.mesh.skeleton, dt, far < 14)
      const act = a.mover.act
      const mood = MOODS[act?.mood ?? 'calm'] ?? FACES[act?.mood ?? ''] ?? MOODS.calm
      // (a face is moved only where it is seen)
      if (far < 9) {
        if (still) a.p.face.set(mood)
        else a.alive.step(t, mood, !!act?.talks, a.mover.aims ? a.mover.eyes : undefined)
      }
    }
  }
  drop() {
    this.gone = true
    setSculptGlow(0)
    this.weather.drop()
    this.w.scene.remove(this.root)
    for (const o of this.stands) this.lose(o)
    for (const m of this.doors.values()) for (const o of [m.geometry, m.material]) o.dispose()
    for (const l of this.leaves.values()) discard(l.built)
    for (const o of this.own) o.dispose()
    for (const a of this.actors) {
      a.p.mesh.geometry.dispose()
      a.p.mesh.skeleton.dispose()
      a.hands.drop()
      a.opens?.drop()
      if (a.two?.gift) discard(a.two.gift)
    }
    this.actors.length = 0
    this.guests.clear()
    this.drive = null
  }
}
