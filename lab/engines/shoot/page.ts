import * as THREE from 'three'
import { build, type Thing } from '../base/thing'
import { light, tone } from '../base/light'
import { setSculptGlow } from '../../../src/lib/sculpt'
import { read, settled, surprise, type Engine } from '../base/engine'
import { fitAll, usual, type Values } from '../base/rows'

// The page the pictures are taken on (shoot.mjs): a grid of things of one engine, each with what it was made of.

export type Shot = {
  engine: string
  W: number
  H: number
  cols: number
  /** each: a seed for the dice (with a style or not), a whole recipe as text, values over the usual ones, or `keep`: these stay, the dice choose the rest */
  things: { seed?: number; style?: string; recipe?: string; set?: Values; keep?: Values; turn?: number }[]
  /** the camera's height over the ground (0.35: a little over it) and how much of the picture a thing fills */
  up?: number
  near?: number
  /** all at one scale, so their sizes are seen */
  scale?: number
  bare?: boolean
  /** at night: what glows is lit */
  night?: boolean
}
export function sheet(engines: Record<string, Engine<Thing>>) {
  ;(window as unknown as { shoot: unknown }).shoot = (o: Shot) => {
    const e = engines[o.engine]
    if (!e) throw new Error(`no engine ${o.engine}: ${Object.keys(engines).join(' ')}`)
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    r.setSize(o.W, o.H)
    document.body.replaceChildren(r.domElement)
    r.setScissorTest(true)
    tone(r)
    const rows = Math.ceil(o.things.length / o.cols)
    const [w, h] = [o.W / o.cols, o.H / rows]
    const notes: string[] = []
    for (const [k, q] of o.things.entries()) {
      const c = q.recipe
        ? read(e, q.recipe)
        : q.set
          ? { seed: q.seed ?? 1, style: '', values: settled(e, fitAll(e.rows, { ...usual(e.rows), ...q.set })) }
          : surprise(e, q.seed ?? k + 1, { style: q.style, ...(q.keep ? { was: { ...usual(e.rows), ...q.keep }, lock: new Set(Object.keys(q.keep)) } : {}) })
      if (!c) throw new Error('not a recipe')
      const t0 = performance.now()
      const t = e.make(c.values, c.seed)
      const b = build(t)
      const ms = performance.now() - t0
      const s = new THREE.Scene()
      s.background = new THREE.Color('#b9cdc6')
      const box = new THREE.Box3().setFromObject(b.root)
      const size = box.getSize(new THREE.Vector3())
      const mid = box.getCenter(new THREE.Vector3())
      const sun = light(s, r, Math.max(size.x, size.y, size.z) * 1.5)
      sun.target.position.set(0, 0, 0)
      b.root.rotation.y = q.turn ?? 0.6
      s.add(b.root)
      const cam = new THREE.PerspectiveCamera(24, w / h, 0.05, 500)
      const big = o.scale ?? Math.max(size.y, Math.hypot(size.x, size.z) * (h / w) * 0.95) * 1.12
      const far = (big / 2 / Math.tan((24 * Math.PI) / 360) + Math.hypot(size.x, size.z) * 0.3) / (o.near ?? 1)
      const up = o.up ?? 0.35
      cam.position.set(0, mid.y + Math.sin(up) * far, Math.cos(up) * far)
      cam.lookAt(0, o.scale ? o.scale * 0.42 : mid.y, 0)
      const [x, y] = [(k % o.cols) * w, o.H - (Math.floor(k / o.cols) + 1) * h]
      r.setViewport(x, y, w, h)
      r.setScissor(x, y, w, h)
      if (o.night) {
        s.traverse((l) => {
          if (!(l instanceof THREE.Light)) return
          l.intensity *= l instanceof THREE.DirectionalLight ? 0.06 : 0.22
          l.color.set('#8fa6d8')
        })
        s.background = new THREE.Color('#1c2740')
        s.environmentIntensity = 0.15
      }
      setSculptGlow(o.night ? 1 : 0)
      r.render(s, cam)
      if (!o.bare) {
        const d = document.createElement('div')
        d.textContent = `${q.seed ?? k + 1} ${c.style ?? ''} · ${b.tris} · ${b.draws} · ${ms.toFixed(0)}ms`
        d.style.cssText = `position:absolute;left:${x + 6}px;top:${Math.floor(k / o.cols) * h + 4}px;font:12px sans-serif;color:${o.night ? '#cde' : '#234'}`
        document.body.append(d)
      }
      notes.push(`${b.tris}`)
    }
    return `triangles ${notes.join(' ')}`
  }
}
