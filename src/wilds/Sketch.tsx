import { useEffect, useRef } from 'react'
import { farm, useFarm } from '../farm/state'
import { useHome } from '../store'
import { art } from '../ui/art'
import { Shell } from '../ui/Sheet'
import { sitesNear } from './generate'
import { wilds } from './here'
import { desertSites } from './places'
import './Sketch.css'

// The caravan's old map: the camp in its middle, north up, the places of the desert round it as an old hand would
// draw them, and a red cross. Drawn from the world itself, so what it shows is where it is; it says no distance.

const INK = '#5b3a1e'
const SIZE = 640

/** Draws the map for a run's `seed` on `g`, `size` pixels square. */
function draw(g: CanvasRenderingContext2D, seed: number, size: number) {
  const { chest } = desertSites(seed)
  // the cross and the camp both well inside the sheet
  const reach = Math.max(120, Math.hypot(chest.x, chest.z) * 1.25)
  const k = size / 2 / reach
  const at = (x: number, z: number): [number, number] => [size / 2 + x * k, size / 2 + z * k]
  g.clearRect(0, 0, size, size)
  const paper = g.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size * 0.72)
  paper.addColorStop(0, '#f6e3b8')
  paper.addColorStop(0.75, '#ebcf98')
  paper.addColorStop(1, '#d0a767')
  g.fillStyle = paper
  g.beginPath()
  // a torn edge, the same every time
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2
    const c = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))
    const r = (size / 2 - 5 - 5 * (0.5 + 0.5 * Math.sin((i % 72) * 12.9898))) / c
    g.lineTo(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r)
  }
  g.fill()
  g.strokeStyle = g.fillStyle = INK
  g.lineWidth = size / 150
  g.lineCap = g.lineJoin = 'round'
  const s = size / 26
  const stroke = (...p: [number, number][]) => {
    g.beginPath()
    p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.stroke()
  }
  // the dunes' lines, faint
  g.globalAlpha = 0.28
  for (let y = 2; y < 12; y++)
    for (let x = 1; x < 9; x++) {
      const px = (x + (y % 2) * 0.5) * (size / 9)
      const py = y * (size / 13)
      g.beginPath()
      g.arc(px, py + s, s * 1.1, Math.PI * 1.25, Math.PI * 1.75)
      g.stroke()
    }
  g.globalAlpha = 1
  // the places round about
  for (const site of sitesNear('desert', 0, 0, reach * 1.1)) {
    const [x, y] = at(site.x, site.z)
    if (Math.abs(x - size / 2) > size * 0.42 || Math.abs(y - size / 2) > size * 0.42) continue
    // (north's own corner)
    if (x > size * 0.78 && y < size * 0.3) continue
    if (site.kind === 'oasis') {
      stroke([x, y + s], [x + s * 0.2, y - s * 0.6])
      for (const [dx, dy] of [[-1, -0.3], [-0.6, -1.1], [0.9, -1.1], [1.3, -0.3]]) stroke([x + s * 0.2, y - s * 0.6], [x + s * (0.2 + dx * 0.8), y + s * (dy * 0.8 - 0.2)]) // prettier-ignore
      stroke([x - s, y + s * 1.2], [x - s * 0.3, y + s * 1.05], [x + s * 0.4, y + s * 1.2], [x + s * 1.1, y + s * 1.05])
    } else if (site.kind === 'camp') stroke([x - s, y + s * 0.8], [x, y - s * 0.8], [x + s, y + s * 0.8], [x - s, y + s * 0.8])
    else stroke([x - s, y + s * 0.8], [x - s, y - s * 0.3], [x + s, y - s * 0.3], [x + s, y + s * 0.8], [x - s, y + s * 0.8])
  }
  // the camp and the way
  const [cx, cy] = at(0, 0)
  const [tx, ty] = at(chest.x, chest.z)
  g.setLineDash([s * 0.5, s * 0.55])
  g.beginPath()
  g.moveTo(cx, cy)
  g.quadraticCurveTo((cx + tx) / 2 + (ty - cy) * 0.18, (cy + ty) / 2 - (tx - cx) * 0.18, tx, ty)
  g.stroke()
  g.setLineDash([])
  g.beginPath()
  g.arc(cx, cy, s * 0.55, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = '#c0341d'
  g.lineWidth = size / 62
  stroke([tx - s * 0.8, ty - s * 0.8], [tx + s * 0.8, ty + s * 0.8])
  stroke([tx + s * 0.8, ty - s * 0.8], [tx - s * 0.8, ty + s * 0.8])
  // north
  g.strokeStyle = g.fillStyle = INK
  g.lineWidth = size / 150
  const nx = size * 0.88
  const ny = size * 0.17
  stroke([nx, ny + s], [nx, ny - s * 0.6])
  stroke([nx - s * 0.4, ny - s * 0.1], [nx, ny - s * 0.7], [nx + s * 0.4, ny - s * 0.1])
  g.font = `600 ${s * 1.3}px Fredoka, sans-serif`
  g.textAlign = 'center'
  g.fillText('N', nx, ny - s * 0.95)
}

export function SketchCard() {
  useFarm((s) => s.rev)
  const close = useHome((s) => s.closePanel)
  const run = farm.wilds.desert.run
  const canvas = useRef<HTMLCanvasElement>(null)
  const seed = run?.kind === 'map' && wilds.world === 'desert' ? run.seed : null
  useEffect(() => {
    const c = canvas.current
    const g = c?.getContext('2d')
    if (c && g && seed !== null) draw(g, seed, c.width)
  }, [seed])
  return (
    <Shell title="The old map" art={art('open-book')} className="sketch-card" foot={{ action: { label: 'Got it', onPress: close } }} onClose={close}>
      <canvas ref={canvas} width={SIZE} height={SIZE} role="img" aria-label="An old map: the camp in the middle, a cross where something is buried" />
      <p className="farm-line">The dot is the camp. Dig at the cross.</p>
    </Shell>
  )
}
