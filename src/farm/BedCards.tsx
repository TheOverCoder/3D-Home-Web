import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Box3, CanvasTexture, Euler, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3, type PerspectiveCamera } from 'three'
import { debugSet } from '../lib/debug'
import { playerState } from '../lib/playerState'
import { Parts, type PartDef } from '../lib/sculpt'
import { GOODS } from '../models/goods'
import { useSettings } from '../settings'
import { useHome } from '../store'
import { lessMotion } from '../ui/still'
import { uiScaleNow } from '../ui/uiSize'
import { balloonParts, facesFonts, FACE_OUT, LEAF, roundedPath, WATER } from './balloon'
import { bedCards, cardScale, CARD_FACE, CARD_MOST, liftApart, SCREEN_SHARE, type BedCard } from './bedCards'
import type { CropId } from './data'

// A card over each bed near you that has something in it (./bedCards.ts says which, and what each says): the crop
// itself, its own model (src/models/goods.ts, the one its picture is drawn from) turning in front of a ring that fills
// as it grows, its name and the time it still takes — *Ready!* once ripe, *Water me* while dry. A balloon of the
// world's (./balloon.ts: a slab with a tail pointing down at the bed), its face a picture drawn again only when what it
// says changes (once a second while it counts down). It pops in as you come near and out as you go; it keeps its size
// on the screen a little as the camera draws away. None in the edit mode, nor with the top cleared (the photo's view).
// The crops are a crowd each (one draw a part, however many cards), the cards' slabs one more: a handful of draws.

const { w: FACE_W, h: FACE_H, left: WORDS_X, room: WORDS_W, name: NAME_PX, words: WORDS_PX, least: LEAST_PX } = CARD_FACE
/** The face's pixels a metre of the world. */
const PX_M = 384 / 1.05
/** How high over a bed its card floats (its middle, m): over the tallest crop's leaves. */
const CARD_Y = 1.45
/** The crop's model on the card: how big (m across its largest side), and where (in front of the ring's middle). */
const CROP_FIT = 0.26
const RING_X = -FACE_W / 2 / PX_M + FACE_H / 2 / PX_M
const CROP_OUT = FACE_OUT + 0.09

interface Crop {
  parts: Parts
  keys: string[]
  scale: number
  /** the middle of its box, in its own frame (it is put there) */
  cx: number
  cy: number
  cz: number
}

/** A crop's model as a crowd: one draw per part, up to every card. */
function cropCrowd(id: CropId): Crop {
  const model = GOODS[id]()
  const keys = Object.keys(model)
  const box = new Box3()
  const defs: Record<string, PartDef> = {}
  for (const k of keys) {
    const geometry = model[k].shape.geometry()
    box.union(geometry.boundingBox!)
    defs[k] = { geometry, max: CARD_MOST, material: model[k].material }
  }
  const size = box.getSize(new Vector3())
  return {
    parts: new Parts(defs, `bed-card-${id}`),
    keys,
    scale: CROP_FIT / Math.max(size.x, size.y, size.z),
    cx: (box.min.x + box.max.x) / 2,
    cy: (box.min.y + box.max.y) / 2,
    cz: (box.min.z + box.max.z) / 2,
  }
}

/** Words as big as fit `width` pixels, from `size` down. */
function fit(c: CanvasRenderingContext2D, text: string, weight: number, family: string, size: number, width: number) {
  let px = size
  c.font = `${weight} ${px}px ${family}`
  while (px > LEAST_PX && c.measureText(text).width > width) {
    px -= 2
    c.font = `${weight} ${px}px ${family}`
  }
}

// The words' colours on the card: the interface's, darker. The game's picture is graded after the card is drawn (the
// tone curve takes the white of its paper down and lifts its darks), so what is ink on a panel is a pale brown out here.
const WORDS_INK = '#1f130b'
const LEAF_INK = '#155224'
const WATER_INK = '#124a85'

const NUNITO = '"Nunito Variable", Nunito, system-ui, sans-serif'
const FREDOKA = '"Fredoka Variable", Fredoka, "Nunito Variable", system-ui, sans-serif'

/** What a card's face shows, as one key: it is drawn again when this changes (the ring in 48 steps). */
const keyOf = (c: BedCard) => `${c.name}|${c.stage}|${c.words}|${Math.round(c.share * 48)}`

/** Draws a card's face: the ring (how far it has grown: green, or blue while it waits for water; whole and green when
 *  ripe), the crop's name and what it says. */
function drawFace(ctx: CanvasRenderingContext2D, card: BedCard) {
  const c = ctx
  c.clearRect(0, 0, FACE_W, FACE_H)
  c.fillStyle = '#fffdf7' // (the paper, lighter: as the words' colours above)
  roundedPath(c, FACE_W, FACE_H)
  c.fill()
  const cx = FACE_H / 2
  const cy = FACE_H / 2
  const r = 62
  c.lineCap = 'round'
  c.lineWidth = 12
  c.strokeStyle = '#efdcbb'
  c.beginPath()
  c.arc(cx, cy, r, 0, Math.PI * 2)
  c.stroke()
  const share = card.stage === 'ripe' ? 1 : card.share
  if (share > 0.005) {
    c.strokeStyle = card.stage === 'thirsty' ? WATER : LEAF
    c.beginPath()
    c.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share)
    c.stroke()
  }
  c.textBaseline = 'middle'
  c.textAlign = 'left'
  c.fillStyle = WORDS_INK
  fit(c, card.name, 600, FREDOKA, NAME_PX, WORDS_W)
  c.fillText(card.name, WORDS_X, 54)
  c.fillStyle = card.stage === 'ripe' ? LEAF_INK : card.stage === 'thirsty' ? WATER_INK : WORDS_INK
  fit(c, card.words, 900, NUNITO, WORDS_PX, WORDS_W)
  c.fillText(card.words, WORDS_X, 116)
}

interface CardRig {
  card: BedCard
  face: Mesh<PlaneGeometry, MeshBasicMaterial>
  ctx: CanvasRenderingContext2D
  key: string
  /** 0 to 1: popping in while it is wanted, out once it is not */
  pop: number
  wanted: boolean
  /** how far up the screen it is lifted to clear the cards in front of it (pixels, eased) */
  lift: number
  /** no room for it on the screen now (the cards in front of it fill the way up to the top's band): not shown */
  crowded: boolean
}

const plane = new PlaneGeometry(1, 1)

function buildCard(card: BedCard): CardRig {
  const canvas = document.createElement('canvas')
  canvas.width = FACE_W
  canvas.height = FACE_H
  const ctx = canvas.getContext('2d')!
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  const face = new Mesh(plane, new MeshBasicMaterial({ map: texture, alphaTest: 0.5, fog: false, toneMapped: false }))
  face.name = `bed-card-${card.i}`
  face.scale.set(FACE_W / PX_M, FACE_H / PX_M, 1)
  return { card, face, ctx, key: '', pop: 0, wanted: true, lift: 0, crowded: false }
}

function disposeCard(rig: CardRig) {
  rig.face.material.map?.dispose()
  rig.face.material.dispose()
  rig.face.removeFromParent()
}

/** Whether cards show now: not in the edit mode, nor with the top of the screen cleared. */
const showing = () => !useHome.getState().editing && useSettings.getState().hudMode !== 'clean'

/** How often the cards are asked for again (s): what they say changes at most once a second. */
const EVERY = 0.25

const turn = new Euler(0, 0, 0, 'YXZ')
const offset = new Vector3()
const seen = new Vector3()
const right = new Vector3()
const upward = new Vector3()
const ahead = new Vector3()

export function BedCards() {
  const camera = useThree((s) => s.camera)
  const slabs = useMemo(() => balloonParts(CARD_MOST, 'bed-cards'), [])
  const crops = useRef(new Map<CropId, Crop>())
  const cropGroup = useRef<Group>(null)
  const faces = useRef<Group>(null)
  const rigs = useRef(new Map<number, CardRig>())
  const since = useRef(EVERY)
  /** how far down the screen the top's dashboard and compass reach (pixels): no card is lifted into it */
  const topBand = useRef(0)

  useEffect(() => {
    const all = rigs.current
    const crowds = crops.current
    // (drawn again once the interface's type has come: the first cards may have been drawn in a stand-in)
    facesFonts()
      .then(() => {
        for (const r of all.values()) r.key = ''
      })
      .catch(() => {})
    debugSet('bedCards', {
      // (`crowded`: no room on the screen for it now; `lift`: how far up the screen it is raised over the cards in front)
      now: () =>
        [...all.values()]
          .filter((r) => r.wanted)
          .map((r) => ({ i: r.card.i, crop: r.card.crop, stage: r.card.stage, words: r.card.words, share: r.card.share, crowded: r.crowded, lift: Math.round(r.lift) })),
      band: () => topBand.current,
    })
    return () => {
      all.forEach(disposeCard)
      all.clear()
      for (const c of crowds.values()) {
        c.parts.dispose()
        for (const k of c.keys) c.parts.meshes[k].geometry.dispose()
      }
      crowds.clear()
      slabs.dispose()
    }
  }, [slabs])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const t = state.clock.elapsedTime
    const still = lessMotion()
    since.current += dt
    if (since.current >= EVERY) {
      since.current = 0
      const now = showing() ? bedCards(playerState.position) : []
      // (the top's band: how far down the dashboard's chips and the top's column — the compass, the day — reach now)
      let band = 0
      for (const el of document.querySelectorAll('.top-dash, .top-stack, .farm-chip-item.day')) band = Math.max(band, el.getBoundingClientRect().bottom)
      topBand.current = band + 8
      const want = new Set(now.map((c) => c.i))
      for (const r of rigs.current.values()) r.wanted = want.has(r.card.i)
      for (const card of now) {
        let rig = rigs.current.get(card.i)
        if (!rig) {
          rig = buildCard(card)
          rigs.current.set(card.i, rig)
          faces.current?.add(rig.face)
        }
        rig.card = card
        rig.wanted = true
      }
    }
    slabs.begin()
    for (const c of crops.current.values()) c.parts.begin()
    // each card's size and place on the screen: as tall as SCREEN_SHARE of the screen's short side wherever the camera
    // is (smaller than itself up close, where it would fill the screen; bigger far off)
    const tan = Math.tan(((camera as PerspectiveCamera).fov ?? 50) * (Math.PI / 360))
    // the camera's axes in the world now: to its right, up, and the way it looks
    camera.updateWorldMatrix(true, false)
    right.setFromMatrixColumn(camera.matrixWorld, 0)
    upward.setFromMatrixColumn(camera.matrixWorld, 1)
    ahead.setFromMatrixColumn(camera.matrixWorld, 2).negate()
    const short = Math.min(state.size.width, state.size.height)
    // (as big as the interface is: Settings → Interface size)
    const share = SCREEN_SHARE * uiScaleNow()
    const laid: { i: number; rig: CardRig; far: number; perM: number; k: number; box: { x: number; y: number; w: number; h: number } | null }[] = []
    for (const [i, rig] of rigs.current) {
      const show = rig.wanted && !rig.crowded
      rig.pop = still ? (show ? 1 : 0) : Math.min(1, Math.max(0, rig.pop + (show ? 3.4 : -5) * dt))
      if (rig.pop <= 0 && !rig.wanted) {
        disposeCard(rig)
        rigs.current.delete(i)
        continue
      }
      const card = rig.card
      const far = Math.hypot(camera.position.x - card.x, camera.position.y - CARD_Y, camera.position.z - card.z)
      // where it is on the screen, from the camera's own place and axes (its world matrix, made fresh above): how deep
      // into the view it stands, and from that the screen's pixels a metre there (off to a side of the view a thing is
      // nearer the screen than its distance says)
      seen.set(card.x - camera.position.x, CARD_Y - camera.position.y, card.z - camera.position.z)
      const depth = seen.dot(ahead)
      const behind = depth < 0.2
      const perM = state.size.height / (2 * Math.max(0.2, depth) * tan)
      const k = cardScale(FACE_H / PX_M, perM, short, share)
      // (where it is drawn: a card grown for its distance floats a little higher over its bed)
      seen.y += Math.max(0, k - 1) * 0.25
      const sx = state.size.width / 2 + seen.dot(right) * perM
      const sy = state.size.height / 2 - seen.dot(upward) * perM
      // (behind the camera or well off the screen: no card of the screen's to clear)
      const on = !behind && sx > -0.15 * state.size.width && sx < 1.15 * state.size.width && sy > -0.15 * state.size.height && sy < 1.15 * state.size.height
      const box = on ? { x: sx, y: sy, w: (FACE_W / PX_M) * k * perM, h: (FACE_H / PX_M) * k * perM } : null
      // (out of the picture, it is in no card's way: shown again the moment it comes back, unless crowded then)
      if (!box) rig.crowded = false
      laid.push({ i, rig, far, perM, k, box })
    }
    // the nearest keeps its place; a card behind it on the screen is lifted over it (./bedCards.ts liftApart)
    laid.sort((a, b) => a.far - b.far)
    const shown = laid.filter((l) => l.box)
    const lifts = liftApart(
      shown.map((l) => l.box!),
      6,
      topBand.current,
    )
    shown.forEach((l, n) => {
      const lift = lifts[n]
      l.rig.crowded = lift === null
      if (lift !== null) l.rig.lift = still || l.rig.pop <= 0 ? lift : MathUtils.damp(l.rig.lift, lift, 10, dt)
    })
    for (const { i, rig, perM, k: size } of laid) {
      const card = rig.card
      // (popped out: nothing of it is drawn)
      if (rig.pop <= 0) {
        rig.face.visible = false
        continue
      }
      const key = keyOf(card)
      if (key !== rig.key) {
        drawFace(rig.ctx, card)
        rig.face.material.map!.needsUpdate = true
        rig.key = key
      }
      const p = rig.pop
      const grow = still ? p : Math.max(0, 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2))
      const k = size * grow
      const w = (FACE_W / PX_M) * k
      const h = (FACE_H / PX_M) * k
      const y = CARD_Y + Math.max(0, size - 1) * 0.25 + rig.lift / perM + (still ? 0 : Math.sin(t * 1.8 + i) * 0.025)
      const yaw = Math.atan2(camera.position.x - card.x, camera.position.z - card.z)
      const lean = -0.5 * Math.atan2(camera.position.y - y, Math.hypot(camera.position.x - card.x, camera.position.z - card.z))
      slabs.at(card.x, y, card.z, yaw)
      slabs.put('slab', 0, 0, 0, lean, 0, 0, new Vector3(w + 0.03 * k, h + 0.03 * k, 1))
      const down = h / 2 + 0.01
      slabs.put('tail', 0, -down * Math.cos(lean), down * Math.sin(lean), lean, 0, 0, new Vector3(0.12 * k, 0.14 * k, 1))
      const face = rig.face
      face.visible = k > 0.01
      face.scale.set(w, h, 1)
      face.position.set(card.x, y, card.z)
      face.rotation.set(lean, yaw, 0, 'YXZ')
      face.translateZ(FACE_OUT)
      // the crop, in front of its ring: turning slowly as it grows, bouncing once ripe
      let crop = crops.current.get(card.crop)
      if (!crop) {
        crop = cropCrowd(card.crop)
        crops.current.set(card.crop, crop)
        cropGroup.current?.add(crop.parts.group)
        crop.parts.begin()
      }
      turn.set(lean, yaw, 0, 'YXZ')
      offset.set(RING_X * k, 0, CROP_OUT * k).applyEuler(turn)
      const ripe = card.stage === 'ripe'
      const hop = still || !ripe ? 0 : Math.abs(Math.sin(t * 3.2 + i)) * 0.03 * k
      const spin = still ? yaw + 0.6 : t * (ripe ? 1.4 : 0.7) + i
      const s = crop.scale * k
      crop.parts.at(card.x + offset.x, y + offset.y + hop, card.z + offset.z, spin, s)
      for (const part of crop.keys) crop.parts.put(part, -crop.cx, -crop.cy, -crop.cz)
    }
    slabs.end()
    for (const c of crops.current.values()) c.parts.end()
  })

  return (
    <group name="bed-cards">
      <primitive object={slabs.group} />
      <group ref={cropGroup} />
      <group ref={faces} />
    </group>
  )
}
