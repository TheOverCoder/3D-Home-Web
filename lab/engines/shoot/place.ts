import * as THREE from 'three'
import { Store } from '../../people/engine/assemble'
import type { Card } from '../../people/engine/rules'
import { surprise } from '../base/engine'
import { light, reach, tone } from '../base/light'
import { loadClips } from '../motion/engine'
import place from '../place/engine'
import { PlaceStage } from '../place/stage'

// The page places' pictures are taken on (place.mjs): one place a cell, its people in the middle of what they do.

export type PlaceShot = {
  W: number
  H: number
  cols?: number
  places: { seed: number; style?: string; set?: Record<string, unknown>; side?: number; up?: number; near?: number; look?: [number, number, number] }[]
  people?: boolean
}
;(window as unknown as { shoot: unknown }).shoot = async (o: PlaceShot) => {
  const file = async (p: string) => (await fetch(`/bin/${p}`)).arrayBuffer()
  await loadClips('/bin/library.bin').catch(() => {})
  const store = new Store(JSON.parse(new TextDecoder().decode(await file('parts.json'))) as Card[], file)
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  r.setSize(o.W, o.H)
  document.body.replaceChildren(r.domElement)
  r.setScissorTest(true)
  tone(r)
  const cols = o.cols ?? o.places.length
  const [w, h] = [o.W / cols, o.H / Math.ceil(o.places.length / cols)]
  const notes: string[] = []
  for (const [k, q] of o.places.entries()) {
    const t0 = performance.now()
    const one = surprise(place, q.seed, { style: q.style })
    const plan = place.make({ ...one.values, ...q.set } as typeof one.values, one.seed)
    const t1 = performance.now()
    const s = new THREE.Scene()
    const sun = light(s, r, 30)
    s.getObjectByName('floor')?.removeFromParent()
    const c = new THREE.PerspectiveCamera(30, w / h, 0.3, 200)
    const R = plan.ground?.r ?? 4
    const [side, up] = [q.side ?? 0.15, q.up ?? 0.42]
    const far = (R * (plan.ground ? 2.35 : 2.6)) / (q.near ?? 1) / Math.min(1, w / h)
    const at = new THREE.Vector3(...(q.look ?? (plan.ground ? [0, 1.2, plan.ground.mid[1]] : [0, 0.6, 0])))
    c.position.set(Math.sin(side) * Math.cos(up) * far, Math.sin(up) * far, Math.cos(side) * Math.cos(up) * far).add(at)
    c.lookAt(at)
    reach(sun, R * 2)
    const g = new PlaceStage(plan, { scene: s, cam: c, sun, hemi: s.children.find((e) => (e as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight }, one.seed)
    s.background = new THREE.Color(g.sky()[0])
    const t2 = performance.now()
    if (o.people !== false) await g.people(store, undefined, false)
    const t3 = performance.now()
    for (let f = 0; f < 40; f++) g.step(f / 30, 1 / 30)
    const [x, y] = [(k % cols) * w, o.H - (Math.floor(k / cols) + 1) * h]
    r.setViewport(x, y, w, h)
    r.setScissor(x, y, w, h)
    r.info.reset()
    r.render(s, c)
    notes.push(
      `${plan.ground ? plan.theme.id : 'inside'} ${q.seed}: ${plan.tris}t things, ${g.tris}t all, ${r.info.render.calls} draws; plan ${(t1 - t0).toFixed(0)} mesh ${(t2 - t1).toFixed(0)} people ${plan.people.length} ${(t3 - t2).toFixed(0)}ms: ${plan.people.map((p) => p.act).join(' ')}`,
    )
    const e = document.createElement('div')
    e.textContent = `${plan.ground ? plan.theme.id : 'inside'} ${q.seed}`
    e.style.cssText = `position:absolute;left:${x + 6}px;top:${Math.floor(k / cols) * h + 4}px;font:12px sans-serif;color:#234`
    document.body.append(e)
    g.drop()
  }
  return notes.join('\n')
}
