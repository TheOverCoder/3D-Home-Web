import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Box3, CanvasTexture, Euler, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3, type PerspectiveCamera } from 'three'
import { debugSet } from '../lib/debug'
import { playerState } from '../lib/playerState'
import { Parts, type PartDef } from '../lib/sculpt'
import { GOODS } from '../models/goods'
import { useSettings } from '../settings'
import { useHome } from '../store'
import { lessMotion } from '../ui/still'
import { balloonParts, facesFonts, FACE_OUT, INK, INK_2, LEAF, PAPER, roundedPath, WATER } from './balloon'
import { bedCards, CARD_MOST, type BedCard } from './bedCards'
import type { CropId } from './data'

// A card over each bed near you that has something in it (./bedCards.ts says which, and what each says): the crop
// itself, its own model (src/models/goods.ts, the one its picture is drawn from) turning in front of a ring that fills
// as it grows, its name and the time it still takes — *Ready!* once ripe, *Water me* while dry. A balloon of the
// world's (./balloon.ts: a slab with a tail pointing down at the bed), its face a picture drawn again only when what it
// says changes (once a second while it counts down). It pops in as you come near and out as you go; it keeps its size
// on the screen a little as the camera draws away. None in the edit mode, nor with the top cleared (the photo's view).
// The crops are a crowd each (one draw a part, however many cards), the cards' slabs one more: a handful of draws.

/** The face's pixels, and its size in the world (m): the ring's square on the left, the words on the right. */
const FACE_W = 384
const FACE_H = 176
const PX_M = FACE_W / 1.05
/** How tall a card stands on the screen, as a share of the screen's short side (it grows as the camera draws away). */
const SCREEN_SHARE = 0.12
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
  while (px > 28 && c.measureText(text).width > width) {
    px -= 2
    c.font = `${weight} ${px}px ${family}`
  }
}

const NUNITO = '"Nunito Variable", Nunito, system-ui, sans-serif'
const FREDOKA = '"Fredoka Variable", Fredoka, "Nunito Variable", system-ui, sans-serif'

/** What a card's face shows, as one key: it is drawn again when this changes (the ring in 48 steps). */
const keyOf = (c: BedCard) => `${c.name}|${c.stage}|${c.words}|${Math.round(c.share * 48)}`

/** Draws a card's face: the ring (how far it has grown: green, or blue while it waits for water; whole and green when
 *  ripe), the crop's name and what it says. */
function drawFace(ctx: CanvasRenderingContext2D, card: BedCard) {
  const c = ctx
  c.clearRect(0, 0, FACE_W, FACE_H)
  c.fillStyle = PAPER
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
  const left = FACE_H + 4
  const room = FACE_W - left - 18
  c.textBaseline = 'middle'
  c.textAlign = 'left'
  c.fillStyle = INK_2
  fit(c, card.name, 600, FREDOKA, 40, room)
  c.fillText(card.name, left, 54)
  c.fillStyle = card.stage === 'ripe' ? LEAF : card.stage === 'thirsty' ? WATER : INK
  fit(c, card.words, 900, NUNITO, 62, room)
  c.fillText(card.words, left, 114)
}

interface CardRig {
  card: BedCard
  face: Mesh<PlaneGeometry, MeshBasicMaterial>
  ctx: CanvasRenderingContext2D
  key: string
  /** 0 to 1: popping in while it is wanted, out once it is not */
  pop: number
  wanted: boolean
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
  return { card, face, ctx, key: '', pop: 0, wanted: true }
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

export function BedCards() {
  const camera = useThree((s) => s.camera)
  const slabs = useMemo(() => balloonParts(CARD_MOST, 'bed-cards'), [])
  const crops = useRef(new Map<CropId, Crop>())
  const cropGroup = useRef<Group>(null)
  const faces = useRef<Group>(null)
  const rigs = useRef(new Map<number, CardRig>())
  const since = useRef(EVERY)

  useEffect(() => {
    const all = rigs.current
    const crowds = crops.current
    // (drawn again once the interface's type has come: the first cards may have been drawn in a stand-in)
    facesFonts()
      .then(() => {
        for (const r of all.values()) r.key = ''
      })
      .catch(() => {})
    debugSet('bedCards', { now: () => [...all.values()].filter((r) => r.wanted).map((r) => ({ i: r.card.i, crop: r.card.crop, stage: r.card.stage, words: r.card.words, share: r.card.share })) })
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
    for (const [i, rig] of rigs.current) {
      rig.pop = still ? (rig.wanted ? 1 : 0) : Math.min(1, Math.max(0, rig.pop + (rig.wanted ? 3.4 : -5) * dt))
      if (rig.pop <= 0 && !rig.wanted) {
        disposeCard(rig)
        rigs.current.delete(i)
        continue
      }
      const card = rig.card
      const key = keyOf(card)
      if (key !== rig.key) {
        drawFace(rig.ctx, card)
        rig.face.material.map!.needsUpdate = true
        rig.key = key
      }
      // as big on the screen as SCREEN_SHARE of its short side, whatever the screen and the camera's distance (never smaller
      // than it is in the world, nor more than 2.4 times it)
      const far = Math.hypot(camera.position.x - card.x, camera.position.y - CARD_Y, camera.position.z - card.z)
      const perM = state.size.height / (2 * far * Math.tan(((camera as PerspectiveCamera).fov ?? 50) * (Math.PI / 360)))
      const fits = (SCREEN_SHARE * Math.min(state.size.width, state.size.height)) / ((FACE_H / PX_M) * perM)
      const p = rig.pop
      const grow = still ? p : Math.max(0, 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2))
      const k = Math.min(2.4, Math.max(1, fits)) * grow
      const w = (FACE_W / PX_M) * k
      const h = (FACE_H / PX_M) * k
      const y = CARD_Y + (k - 1) * 0.25 + (still ? 0 : Math.sin(t * 1.8 + i) * 0.025)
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
