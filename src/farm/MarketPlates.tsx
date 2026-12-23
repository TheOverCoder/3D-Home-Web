// The plates over the places of your shop: one small sign hanging from each open place's canopy, facing its aisle —
// its good's picture, how many of how many, a unit's price; yellow "Sold out" where one press stocks it, red "None
// left" where the stores have none of its good, a dashed "Free place" where no good was chosen yet — and one on the
// front of the counter with the coins in the till. So the shop reads from the door, without the computer in the back
// room. All of them are one mesh with one picture (a canvas of tiles, drawn again only when what a plate says
// changes): one draw, two triangles a plate. Unlit, like the balloons (./balloon.ts): they are the interface's words in
// the world, and read the same at noon and at night. Nothing until the shop is yours.

import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { BufferAttribute, BufferGeometry, CanvasTexture, MeshBasicMaterial, SRGBColorSpace } from 'three'
import { BAYS, BAY_WIDTH, COUNTERS, SHELF_TOP, TILL } from '../data/market'
import { coinSum } from '../ui/coinSum'
import { INK, INK_2, PAPER, SUN, facesFonts } from './balloon'
import type { ProduceId } from './data'
import { iconImages } from './icons'
import { unitPrice } from './market'
import { PLATE_WORDS, plateShows, shopPlates, type Plate } from './marketPlates'
import { priceOf } from './prices'
import { farm, holdsNow, placesNow, useFarm } from './state'

/** A plate's size (m) and its picture's (pixels a tile); the tiles lie in a grid on one canvas. */
const W = BAY_WIDTH - 0.04
const H = 0.17
const TILE_W = 256
const TILE_H = Math.round((TILE_W * H) / W)
const COLS = 4
const ROWS = Math.ceil((BAYS.length + 1) / COLS)
/** Hung from the canopy's front edge, just in front of it. */
const PLATE_Y = SHELF_TOP - 0.04 - H / 2
const OUT = 0.026
/** The canopy's edge it hangs from. */
const TOP_Y = PLATE_Y + H / 2
/** The till's plate, on the front of the first counter under the till. */
const TILL_PLATE = { x: TILL.x, y: 0.74, z: COUNTERS[0].z1 + 0.012, w: 0.5, h: (0.5 * H) / W }
const BERRY = '#d2452f'

/** Every plate's quad in one geometry: the places in their order, then the till's; each mapped to its tile. */
function platesGeometry(): BufferGeometry {
  const n = BAYS.length + 1
  const pos = new Float32Array(n * 12)
  const uv = new Float32Array(n * 8)
  const index: number[] = []
  const quad = (k: number, x: number, y: number, z: number, heading: number, w: number, h: number) => {
    // the plate's right as you face it (its normal is the way it looks: sin, 0, cos of its heading)
    const rx = Math.cos(heading)
    const rz = -Math.sin(heading)
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]
    corners.forEach(([sx, sy], c) => pos.set([x + (rx * sx * w) / 2, y + (sy * h) / 2, z + (rz * sx * w) / 2], k * 12 + c * 3))
    const u0 = (k % COLS) / COLS
    const v1 = 1 - Math.floor(k / COLS) / ROWS
    const u1 = u0 + 1 / COLS
    const v0 = v1 - 1 / ROWS
    uv.set([u0, v0, u1, v0, u1, v1, u0, v1], k * 8)
    index.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3)
  }
  BAYS.forEach((b, k) => quad(k, b.x + Math.sin(b.heading) * OUT, PLATE_Y, b.z + Math.cos(b.heading) * OUT, b.heading, W, H))
  quad(BAYS.length, TILL_PLATE.x, TILL_PLATE.y, TILL_PLATE.z, 0, TILL_PLATE.w, TILL_PLATE.h)
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('uv', new BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

type Pictures = Map<string, HTMLImageElement>

const pill = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
}

/** One plate drawn in its tile (the canvas moved to the tile's corner). */
function drawPlate(c: CanvasRenderingContext2D, p: Plate, pics: Pictures) {
  const w = TILE_W
  const h = TILE_H
  const pad = 4
  const text = (words: string, x: number, size: number, colour: string, align: CanvasTextAlign = 'left', font = 'Nunito Variable', weight = 900) => {
    c.font = `${weight} ${size}px "${font}", system-ui, sans-serif`
    c.textAlign = align
    c.textBaseline = 'middle'
    c.fillStyle = colour
    c.fillText(words, x, h / 2 + 2)
  }
  if (p.kind === 'free') {
    // a dashed outline: a place waiting for its good
    pill(c, pad, pad, w - pad * 2, h - pad * 2, 16)
    c.fillStyle = 'rgba(255,247,232,0.92)'
    c.fill()
    c.setLineDash([12, 8])
    c.lineWidth = 5
    c.strokeStyle = INK_2
    c.stroke()
    c.setLineDash([])
    text(`+ ${PLATE_WORDS.free}`, w / 2, 30, INK_2, 'center', 'Fredoka Variable', 600)
    return
  }
  const out = p.kind !== 'stocked'
  pill(c, pad, pad, w - pad * 2, h - pad * 2, 16)
  c.fillStyle = p.kind === 'none' ? BERRY : p.kind === 'empty' ? SUN : PAPER
  c.fill()
  c.lineWidth = 4
  c.strokeStyle = p.kind === 'none' ? '#98301f' : p.kind === 'empty' ? '#d39a1c' : '#e6d2b0'
  c.stroke()
  const pic = pics.get(p.good!)
  const s = h - 18
  if (pic) {
    c.globalAlpha = out ? 0.75 : 1
    c.drawImage(pic, 10, (h - s) / 2, s, s)
    c.globalAlpha = 1
  }
  const ink = p.kind === 'none' ? PAPER : INK
  if (out) {
    text(PLATE_WORDS[p.kind], 14 + s + (w - 24 - s) / 2, 31, ink, 'center', 'Fredoka Variable', 600)
    return
  }
  text(`${p.units}/${p.holds}`, 16 + s, 36, ink)
}

/** What every plate says now, as one string: the picture is drawn again only when it changes. */
function plateKey(plates: readonly Plate[], prices: readonly number[], till: number) {
  return `${plates.map((p, k) => `${p.kind}:${p.good}:${p.units}/${p.holds}:${prices[k]}`).join('|')}#${till}`
}

function draw(c: CanvasRenderingContext2D, plates: readonly Plate[], prices: readonly number[], till: number, pics: Pictures) {
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  const at = (k: number, f: () => void) => {
    c.save()
    c.translate((k % COLS) * TILE_W, Math.floor(k / COLS) * TILE_H)
    f()
    c.restore()
  }
  const coin = pics.get('coin')
  /** a coin and a sum, ending at x */
  const coins = (n: number, right: number, size: number, colour: string) => {
    c.font = `900 ${size}px "Nunito Variable", system-ui, sans-serif`
    c.textAlign = 'right'
    c.textBaseline = 'middle'
    c.fillStyle = colour
    const words = coinSum(n)
    c.fillText(words, right, TILE_H / 2 + 2)
    const s = size
    if (coin) c.drawImage(coin, right - c.measureText(words).width - s - 4, (TILE_H - s) / 2, s, s)
  }
  plates.forEach((p, k) =>
    at(k, () => {
      drawPlate(c, p, pics)
      if (p.kind === 'stocked') coins(prices[k], TILE_W - 16, 30, INK)
    }),
  )
  // the till's: its coins on the market's green
  at(BAYS.length, () => {
    pill(c, 4, 4, TILE_W - 8, TILE_H - 8, 16)
    c.fillStyle = '#2c5c36'
    c.fill()
    c.font = '600 30px "Fredoka Variable", system-ui, sans-serif'
    c.textAlign = 'left'
    c.textBaseline = 'middle'
    c.fillStyle = '#f3ead8'
    c.fillText('Till', 20, TILE_H / 2 + 2)
    coins(till, TILE_W - 18, 34, till > 0 ? SUN : '#f3ead8')
  })
}

export function MarketPlates() {
  const rev = useFarm((s) => s.rev)
  const rig = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = TILE_W * COLS
    canvas.height = TILE_H * ROWS
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    const geometry = platesGeometry()
    return {
      ctx: canvas.getContext('2d')!,
      texture,
      geometry,
      /** every corner where it is with its plate whole, and how much of each place's plate shows now */
      whole: Float32Array.from(geometry.attributes.position.array),
      shows: BAYS.map(() => 1),
      material: new MeshBasicMaterial({ map: texture, alphaTest: 0.5, fog: false, toneMapped: false }),
      key: '',
      pics: new Map() as Pictures,
      fonts: false,
    }
  }, [])
  useEffect(
    () => () => {
      rig.texture.dispose()
      rig.geometry.dispose()
      rig.material.dispose()
    },
    [rig],
  )
  const owned = farm.market.owned
  useEffect(() => {
    if (!farm.market.owned) return
    /** the plates as the shop is at this moment */
    const now = () => {
      const plates = shopPlates(farm.market, placesNow(), holdsNow(), farm.inv)
      return { plates, prices: plates.map((p, k) => (p.good ? unitPrice(priceOf(p.good), farm.market.shelves[k].pct) : 0)), till: farm.market.till.coins }
    }
    const paint = () => {
      const { plates, prices, till } = now()
      rig.key = plateKey(plates, prices, till)
      draw(rig.ctx, plates, prices, till, rig.pics)
      rig.texture.needsUpdate = true
    }
    const { plates, prices, till } = now()
    if (plateKey(plates, prices, till) !== rig.key) paint()
    // a good's picture, the coin's or the interface's fonts not loaded yet: drawn with what there is, and again once
    // they have come (the shop as it is then)
    const missing = [...new Set(plates.map((p) => p.good).filter((g): g is ProduceId => !!g)), 'coin' as const].filter((g) => !rig.pics.has(g))
    if (missing.length || !rig.fonts)
      void Promise.all([iconImages(missing), facesFonts()]).then(([imgs]) => {
        missing.forEach((g, k) => rig.pics.set(g, imgs[k]))
        rig.fonts = true
        paint()
      })
  }, [rev, rig])
  // the plate you stand right under draws in to its canopy (plateShows): its four corners moved, only as that changes
  useFrame(({ camera }) => {
    if (!farm.market.owned) return
    const pos = rig.geometry.attributes.position as BufferAttribute
    BAYS.forEach((b, k) => {
      const share = plateShows(Math.hypot(camera.position.x - b.x, camera.position.z - b.z))
      if (share === rig.shows[k]) return
      rig.shows[k] = share
      const x = b.x + Math.sin(b.heading) * OUT
      const z = b.z + Math.cos(b.heading) * OUT
      for (let c = k * 4; c < k * 4 + 4; c++) pos.setXYZ(c, x + (rig.whole[c * 3] - x) * share, TOP_Y + (rig.whole[c * 3 + 1] - TOP_Y) * share, z + (rig.whole[c * 3 + 2] - z) * share)
      pos.needsUpdate = true
    })
  })
  return <mesh name="market-plates" geometry={rig.geometry} material={rig.material} visible={owned} />
}
