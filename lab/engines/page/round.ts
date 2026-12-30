import * as THREE from 'three'
import type { Stage } from '../../people/creator/stage'
import type { Recipe } from '../base/engine'
import { build, discard } from '../base/thing'
import { light } from '../base/light'
import { thingOf } from '../motion/needs'
import { el } from './ui'

// Round pictures of things, each drawn once by the stage's own renderer, one a frame, just before the stage draws over it.

/** points across a picture, and how many are kept */
const SIZE = 160
const KEPT = 80
export class Rounds {
  private readonly scene = new THREE.Scene()
  private readonly cam = new THREE.PerspectiveCamera(22, 1, 0.02, 60)
  /** the pictures by their recipe's text, the last used last */
  private readonly done = new Map<string, string>()
  private readonly due = new Map<string, { r: Recipe; to: HTMLImageElement[] }>()
  constructor(readonly stage: Stage) {
    light(this.scene, stage.r).castShadow = false
    this.scene.getObjectByName('floor')!.visible = false
  }
  /** A picture for the page; it comes a moment later when it has yet to be drawn. */
  of(r: Recipe): HTMLImageElement {
    const img = el('img', { alt: '', className: 'thing', draggable: false })
    const key = JSON.stringify([r.engine, r.seed, r.values])
    const was = this.done.get(key)
    if (was) {
      this.done.delete(key)
      this.done.set(key, was)
      img.src = was
    } else {
      const q = this.due.get(key) ?? { r, to: [] }
      q.to.push(img)
      this.due.set(key, q)
    }
    return img
  }
  /** Draws one that waits (one nobody shows any more is let go). */
  step() {
    for (const [key, { r, to }] of this.due) {
      this.due.delete(key)
      const shown = to.filter((i) => i.isConnected)
      if (!shown.length) continue
      const url = this.draw(r)
      this.done.set(key, url)
      if (this.done.size > KEPT) this.done.delete(this.done.keys().next().value!)
      for (const i of shown) i.src = url
      return
    }
  }
  private draw(r: Recipe): string {
    const { stage, scene, cam } = this
    const b = build(thingOf(r))
    // (a long tool lies across the round, and so is larger in it)
    const size = new THREE.Box3().setFromObject(b.root).getSize(new THREE.Vector3())
    if (size.y > 3 * Math.max(size.x, size.z)) b.root.rotation.z = -0.7
    scene.add(b.root)
    b.root.updateWorldMatrix(true, true)
    const box = new THREE.Box3().setFromObject(b.root)
    const mid = box.getCenter(new THREE.Vector3())
    const s = box.getSize(new THREE.Vector3())
    const far = (Math.max(Math.hypot(s.x, s.z) * 0.92, s.y * 1.08) / 2 / Math.tan((cam.fov * Math.PI) / 360)) * 1.12 + Math.max(s.x, s.z) / 2
    const [side, up] = [0.5, 0.35]
    cam.position.set(mid.x + Math.sin(side) * Math.cos(up) * far, mid.y + Math.sin(up) * far, mid.z + Math.cos(side) * Math.cos(up) * far)
    cam.lookAt(mid)
    const { canvas, r: gl } = stage
    const d = gl.getPixelRatio()
    const px = Math.min(SIZE, canvas.width, canvas.height)
    const shadows = gl.shadowMap.enabled
    gl.shadowMap.enabled = false
    gl.setViewport(0, 0, px / d, px / d)
    gl.setScissor(0, 0, px / d, px / d)
    gl.setScissorTest(true)
    gl.render(scene, cam)
    gl.setScissorTest(false)
    gl.setViewport(0, 0, canvas.width / d, canvas.height / d)
    gl.shadowMap.enabled = shadows
    const to = el('canvas', { width: px, height: px })
    to.getContext('2d')!.drawImage(canvas, 0, canvas.height - px, px, px, 0, 0, px, px)
    scene.remove(b.root)
    discard(b)
    return to.toDataURL()
  }
}
