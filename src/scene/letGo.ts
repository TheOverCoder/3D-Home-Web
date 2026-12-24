import { CanvasTexture, type BufferGeometry, type Material, type Object3D } from 'three'

/**
 * Lets go of what a map put on the graphics card, as it goes: the shapes of everything in it (their lighter copies and
 * the sun's too) and the signs drawn for it. The farm's models are built anew at every arrival, and three.js holds a
 * shape it once drew until it is told (`dispose`), so each visit left the last one's there for as long as the page was
 * open. Nothing is broken by it: what is kept for the next visit (the people's parts, the crops') is put back when it
 * is next drawn, behind the curtain. Textures loaded or made once and kept (`userData.kept`) stay: they are the heavy ones.
 */
export function letGo(root: Object3D) {
  const shapes = new Set<BufferGeometry>()
  const signs = new Set<CanvasTexture>()
  root.traverse((o) => {
    const m = o as Object3D & { geometry?: BufferGeometry; material?: Material | Material[] }
    if (m.geometry) shapes.add(m.geometry)
    if (o.userData.sunWhole) shapes.add(o.userData.sunWhole as BufferGeometry)
    for (const mat of m.material ? [m.material].flat() : []) for (const v of Object.values(mat)) if (v instanceof CanvasTexture && !v.userData.kept) signs.add(v)
  })
  for (const g of shapes) g.dispose()
  for (const t of signs) t.dispose()
}
