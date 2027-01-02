import * as THREE from 'three'
import { SWAY } from '../draw'
import type { Person } from '../engine/assemble'
import { ZONES, type Zone } from '../engine/zones'
import type { Stage } from './stage'

// A finger on what they wear: which garment and which piece of it is under it, and a mark round what is chosen: a line about
// it, its name beside it, and a flash of colour at the moment it is chosen. Drawn over the person's own mesh, from the same
// corners and bones, so it goes with them; nobody who is not being dressed pays for it.

/** the line: how wide, and the light one about it too (points) */
const LINE = [2, 3.4] as const
/** how strong the flash is, and how long it goes (seconds); and the veil of what a mouse is over */
const FLASH = [0.6, 0.9] as const
const OVER = 0.24
/** the picture's foot is its buttons' (points) */
const ROOM = 68
/** a press goes no further than this (points) and takes no longer (ms) */
const [NEAR, SHORT] = [8, 450]

/** What is chosen stands 4 mm further off than it is: where it lies right under another garment, that one hides it. */
const BACK = `#include <project_vertex>
  if ( aPick.x + aPick.y > 0.0 ) { vec4 far = projectionMatrix * ( mvPosition - vec4( 0.0, 0.0, 0.004, 0.0 ) ); gl_Position.z = far.z / far.w * gl_Position.w; }`
/** The person once more, in two flat colours: red what is chosen, green what a mouse is over. What hides a garment hides it here. */
function flat(): THREE.Material {
  const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false })
  m.onBeforeCompile = (s) => {
    s.vertexShader = `attribute vec4 aW; attribute vec4 aG; attribute vec2 aPick; varying vec2 vPick;\n${s.vertexShader.replace('#include <skinning_vertex>', SWAY).replace('#include <begin_vertex>', '#include <begin_vertex>\nvPick = aPick;').replace('#include <project_vertex>', BACK)}`
    s.fragmentShader = `varying vec2 vPick;\n${s.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4( vPick, 0.0, 1.0 );').replace('#include <colorspace_fragment>', '')}`
  }
  return m
}
/** Over the picture: a line about what is red, a light one about that, and both colours filled as far as they are asked. */
const EDGE = {
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D uMask; uniform vec2 uPoint; uniform vec3 uHot; uniform vec3 uLight; uniform float uFlash; varying vec2 vUv;
    // (a speck of it that shows through between two corners is nothing)
    float whole( float m ) { return smoothstep( 0.3, 0.8, m ); }
    float around( float r ) { float m = 0.0; for ( int k = 0; k < 12; k ++ ) { float a = float( k ) * 0.5236; m = max( m, whole( texture2D( uMask, vUv + vec2( cos( a ), sin( a ) ) * r * uPoint ).r ) ); } return m; }
    void main() {
      vec2 m = texture2D( uMask, vUv ).rg; m.r = whole( m.r ); float out1 = 1.0 - m.r, line = around( ${LINE[0].toFixed(1)} ) * out1, light = around( ${LINE[1].toFixed(1)} ) * out1;
      float fill = max( m.r * uFlash, m.g * ${OVER} );
      gl_FragColor = vec4( mix( mix( uHot, uLight, light ), uHot, max( line, step( 0.001, fill ) ) ), max( max( line, light ), fill ) );
      #include <colorspace_fragment>
    }`,
}

/** What is under a finger: a zone of `person.zones`, by its number. */
export function zoneUnder(p: Person, ray: THREE.Raycaster): number | null {
  // (a ball about all of it, or every corner of it is posed to find one)
  p.mesh.boundingSphere ??= new THREE.Sphere(new THREE.Vector3(0, 1, 0), 4)
  const [hit] = ray.intersectObject(p.mesh, false)
  return hit?.face ? p.zoneAt[hit.face.a] : null
}

export type Chosen = { slot: Zone['slot']; /** one piece of it; none: all of it */ name?: string }
export class Pick {
  /** told of a press on what they wear */
  private told: ((z: Zone) => void) | null = null
  private chosen: Chosen | null = null
  private over: Chosen | null = null
  private of: Person | null = null
  private key = ''
  private flash = 0
  private readonly twin = new THREE.Scene()
  private readonly flat = flat()
  // (with a stencil its depth is the fine one: a shirt lies a hair under its overalls)
  private readonly mask = new THREE.WebGLRenderTarget(1, 1, { samples: 4, stencilBuffer: true })
  private readonly edge = new THREE.ShaderMaterial({
    ...EDGE,
    uniforms: { uMask: { value: this.mask.texture }, uPoint: { value: new THREE.Vector2() }, uHot: { value: new THREE.Color() }, uLight: { value: new THREE.Color() }, uFlash: { value: 0 } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  })
  private readonly sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.edge)
  private readonly ray = new THREE.Raycaster()
  private from: { x: number; y: number; at: number } | null = null
  private mouse: { x: number; y: number } | null = null
  constructor(
    private readonly stage: Stage,
    /** its name, over the picture */
    private readonly tag: HTMLElement,
    /** what of a garment a press here would choose */
    private readonly would: (z: Zone) => Chosen,
  ) {
    this.sheet.frustumCulled = false
    // (the page's own colours: tokens.css)
    const css = getComputedStyle(document.documentElement)
    for (const [u, name] of [
      ['uHot', '--hot'],
      ['uLight', '--paper'],
    ])
      (this.edge.uniforms[u].value as THREE.Color).set(css.getPropertyValue(name).trim() || '#c94d27')
    const c = stage.canvas
    c.addEventListener('pointerdown', (e) => (this.from = this.from || !e.isPrimary ? null : { x: e.clientX, y: e.clientY, at: e.timeStamp }))
    c.addEventListener('pointercancel', () => (this.from = null))
    addEventListener('pointerup', (e) => {
      const f = this.from
      this.from = null
      if (!f || !this.told || e.target !== c || Math.hypot(e.clientX - f.x, e.clientY - f.y) > NEAR || e.timeStamp - f.at > SHORT) return
      const z = this.at(e.clientX, e.clientY)
      if (z) this.told(z)
    })
    c.addEventListener('pointermove', (e) => (this.mouse = e.pointerType === 'mouse' && !e.buttons ? { x: e.clientX, y: e.clientY } : null))
    c.addEventListener('pointerleave', () => (this.mouse = null))
  }
  open(told: (z: Zone) => void) {
    this.told = told
    this.stage.after = (dt) => this.draw(dt)
  }
  close() {
    this.told = null
    this.stage.after = null
    this.choose(null)
    this.over = this.of = null
    this.twin.clear()
    this.stage.canvas.style.cursor = ''
  }
  /** Marks it. `says`: its name. */
  choose(c: Chosen | null, says = '') {
    if (c && JSON.stringify(c) !== JSON.stringify(this.chosen)) this.flash = FLASH[1]
    this.chosen = c
    this.tag.hidden = !c
    this.tag.textContent = says
    this.key = ''
  }
  private at(x: number, y: number): Zone | null {
    const p = this.stage.person
    if (!p) return null
    const b = this.stage.canvas.getBoundingClientRect()
    this.ray.setFromCamera(new THREE.Vector2(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2), this.stage.cam)
    const k = zoneUnder(p, this.ray)
    const z = k === null ? null : p.zones[k]
    return z && Object.hasOwn(ZONES, z.name) ? z : null
  }
  private readonly zones = (p: Person, c: Chosen) => new Set(p.zones.flatMap((z, k) => (z.slot === c.slot && (!c.name || z.name === c.name) ? [k] : [])))
  /** Who is there now, drawn again in the mask: the same corners and bones, and on each corner whether it is chosen. */
  private again(p: Person) {
    const [a, b] = [this.chosen && this.zones(p, this.chosen), this.over && this.zones(p, this.over)]
    const on = new Uint8Array(p.zoneAt.length * 2)
    for (const [k, z] of p.zoneAt.entries()) {
      if (a?.has(z)) on[k * 2] = 255
      if (b?.has(z)) on[k * 2 + 1] = 255
    }
    const g = new THREE.BufferGeometry()
    for (const n of ['position', 'normal', 'skinIndex', 'skinWeight', 'aW', 'aG']) g.setAttribute(n, p.mesh.geometry.getAttribute(n))
    g.setAttribute('aPick', new THREE.BufferAttribute(on, 2, true))
    g.setIndex(p.mesh.geometry.index)
    const m = new THREE.SkinnedMesh(g, this.flat)
    m.frustumCulled = m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false
    m.matrixWorld = p.mesh.matrixWorld
    m.bind(p.mesh.skeleton, p.mesh.bindMatrix)
    this.twin.clear()
    this.twin.add(m)
  }
  private draw(dt: number) {
    const p = this.stage.person
    if (!p) return
    if (this.mouse) {
      const z = this.at(this.mouse.x, this.mouse.y)
      const c = z && this.would(z)
      this.mouse = null
      this.stage.canvas.style.cursor = c ? 'pointer' : ''
      if (JSON.stringify(c) !== JSON.stringify(this.over)) {
        this.over = c
        this.key = ''
      }
    }
    // (they were made again: what was marked is marked on who is there now)
    if (this.of !== p || !this.key) this.again(p)
    this.of = p
    this.key = 'on'
    if (!this.chosen && !this.over) return
    this.flash = Math.max(0, this.flash - dt)
    const { r, cam, canvas } = this.stage
    const { uPoint, uFlash } = this.edge.uniforms
    uFlash.value = FLASH[0] * (this.flash / FLASH[1]) ** 2
    uPoint.value.set(1 / canvas.clientWidth, 1 / canvas.clientHeight)
    if (this.mask.width !== canvas.width || this.mask.height !== canvas.height) this.mask.setSize(canvas.width, canvas.height)
    r.setRenderTarget(this.mask)
    r.clear()
    r.render(this.twin, cam)
    r.setRenderTarget(null)
    const clears = r.autoClear
    r.autoClear = false
    r.render(this.sheet, cam)
    r.autoClear = clears
    if (this.chosen) this.name(p)
  }
  private readonly v = new THREE.Vector3()
  /** Its name stands beside it, clear of the person, inside the picture. */
  private name(p: Person) {
    const zones = this.zones(p, this.chosen!)
    const { cam, canvas } = this.stage
    const [w, h] = [canvas.clientWidth, canvas.clientHeight]
    let [x, y, n] = [0, 0, 0]
    for (let k = 0; k < p.zoneAt.length; k += 23) {
      const on = zones.has(p.zoneAt[k])
      if (!on && k % 69) continue
      p.mesh.getVertexPosition(k, this.v).applyMatrix4(p.mesh.matrixWorld).project(cam)
      x = Math.max(x, ((this.v.x + 1) / 2) * w)
      if (!on) continue
      y += ((1 - this.v.y) / 2) * h
      n++
    }
    if (!n) return
    const [wide, high] = [this.tag.offsetWidth, this.tag.offsetHeight]
    this.tag.style.transform = `translate(${Math.round(Math.max(8, Math.min(w - wide - 8, x + 12)))}px, ${Math.round(Math.max(8, Math.min(h - high - ROOM, y / n - high / 2)))}px)`
  }
}
