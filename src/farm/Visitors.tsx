import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CanvasTexture, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three'
import { debugFlag } from '../lib/debug'
import { useInteractable } from '../lib/interaction'
import type { Parts } from '../lib/sculpt'
import { PersonRig, personParts } from '../models/person'
import { NEIGHBOUR_IDS, type NeighbourId } from '../data/people'
import { STROLLERS } from './strollers'
import { art, type ArtId } from '../ui/art'
import { lessMotion } from '../ui/still'
import { wordsOf } from '../talk/words'
import { balloonParts, facesFonts, FACE_OUT, INK, PAPER, roundedPath, wrapWords } from './balloon'
import { useHome } from '../store'
import { GATE_SPOT, count } from './data'
import { iconImages } from './icons'
import { farm, lineShort, sellAllPreview, waiting, type Visitor } from './state'

// People from the lane who queue at the garden gate to buy something. Built like the player's own body, in their
// own clothes, they walk up, wave when they get to their place, move up the line as it shortens, hop when you sell
// to them and, when you say no, take it kindly: a nod and a wave goodbye (never a sad face). A balloon over each head
// (./balloon.ts: a slab with a tail, its face a picture) shows what they want and offer, and what they say as they
// come to their place, thank you or take a no (src/talk/words.ts, for a few seconds); a neighbour's (src/farm/people)
// has a small heart on it. Up to fifteen can stand in line, so they are drawn together: each person is a sculpted model
// (src/models/person.ts) on a rig of joints that is posed, then copied into one instanced draw per part for the
// whole crowd; their balloons' slabs a crowd too, and a face each. A buyer in two brings a surprise: a gift on their
// balloon, given as you sell to them. The tractor's driver is drawn with the crowd too (crowdGuests): one more person
// costs no draw of its own.

/** A face's pixels a metre (the order's face, 320 wide, is 0.66 m: as the bubble always was). */
const PX_M = 320 / 0.66
/** The order's face: as wide as what it shows (room for a gift at its end when the buyer brings a surprise). */
const ORDER_H = 112
const orderWidth = (v: Visitor) => (v.gift ? 392 : 320)
/** The words' face: their size, and the most a line may be. */
const WORDS_FONT = '800 34px "Nunito Variable", Nunito, system-ui, sans-serif'
const WORDS_LINE = 40
const WORDS_MOST = 420

/** The heart a neighbour's balloon carries in its corner (the farm's friendship with them: src/farm/people). */
const heartPic = (v: Visitor) => (v.who ? artImage('red-heart') : Promise.resolve(undefined))

interface Face {
  texture: CanvasTexture
  /** its size (m) */
  w: number
  h: number
}

/** A face's canvas, `w` × `h` pixels: the paper, its corners as round as the slab's (cut where it is clear). */
function faceCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  const paper = () => {
    c.clearRect(0, 0, w, h)
    c.fillStyle = PAPER
    roundedPath(c, w, h)
    c.fill()
  }
  return { c, texture, paper }
}

/** What a buyer wants and offers: the good's picture and how many, the coin and the offer, and a gift when they bring a
 *  surprise. Drawn at once and again when the pictures and the type have loaded (on the first balloons of a visit). */
function orderFace(v: Visitor): Face {
  const W = orderWidth(v)
  const { c, texture, paper } = faceCanvas(W, ORDER_H)
  const draw = (want?: HTMLImageElement, coin?: HTMLImageElement, gift?: HTMLImageElement, heart?: HTMLImageElement) => {
    paper()
    if (want) c.drawImage(want, 16, 14, 84, 84)
    if (coin) c.drawImage(coin, 186, 30, 54, 54)
    if (gift) c.drawImage(gift, 322, 22, 62, 62)
    if (heart) c.drawImage(heart, 0, 0, 38, 38)
    c.fillStyle = INK
    c.font = '800 44px "Nunito Variable", Nunito, system-ui, sans-serif'
    c.textBaseline = 'middle'
    c.fillText(`×${v.qty}`, 102, 58)
    c.fillText(String(v.offer), 244, 58)
    texture.needsUpdate = true
  }
  draw()
  Promise.all([iconImages([v.want, 'coin']), v.gift ? giftImage() : Promise.resolve(undefined), heartPic(v), facesFonts()])
    .then(([[want, coin], gift, heart]) => draw(want, coin, gift, heart))
    .catch(() => {})
  return { texture, w: W / PX_M, h: ORDER_H / PX_M }
}

/** What a buyer says: their words, a line or two, as wide as they need (drawn again when the type has loaded). */
function wordsFace(text: string): Face {
  const measure = document.createElement('canvas').getContext('2d')!
  measure.font = WORDS_FONT
  const lines = wrapWords(measure, text, WORDS_MOST)
  const W = Math.round(Math.min(WORDS_MOST + 56, Math.max(150, ...lines.map((l) => measure.measureText(l).width + 56))))
  const H = 36 + lines.length * WORDS_LINE
  const { c, texture, paper } = faceCanvas(W, H)
  const draw = () => {
    paper()
    c.fillStyle = INK
    c.font = WORDS_FONT
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    lines.forEach((l, k) => c.fillText(l, W / 2, 18 + WORDS_LINE * (k + 0.5) + 1))
    texture.needsUpdate = true
  }
  draw()
  facesFonts()
    .then(draw)
    .catch(() => {})
  return { texture, w: W / PX_M, h: H / PX_M }
}

/** A picture of the interface's art, loaded once each. */
const arts = new Map<ArtId, Promise<HTMLImageElement>>()
function artImage(id: ArtId) {
  let p = arts.get(id)
  if (!p) {
    const img = new Image()
    img.src = art(id)
    p = img.decode().then(() => img)
    arts.set(id, p)
  }
  return p
}
/** The surprise's picture (a gift). */
const giftImage = () => artImage('wrapped-gift')

// fifteen in line, room for those walking off after "sell to everyone" (`?debug&people=N`: N buyers, to measure), and
// the guests: the tractor's driver, the market's manager, its shoppers, the contractor and the estate agent
const asked = Math.floor(Number(debugFlag('people')))
/** Places in the crowd kept for guests (crowdGuests): the tractor's driver, the contractor, the estate agent, the car
 *  dealer's seller, the shop assistant, and the
 *  market's shoppers (up to MOST_SHOPPERS in src/farm/state.ts: as many as the top of its ladders keeps about at once,
 *  so a visit never waits for room; the manager, there only before the shop is yours, walks out in one of their
 *  places), the people out walking on the street and in the brook's park (src/farm/strollers.ts), and the neighbours
 *  on a visit in the garden (src/farm/people/DayPeople.ts). */
export const GUEST_SLOTS = 19 + STROLLERS.length + NEIGHBOUR_IDS.length
const BUYERS = asked > 0 ? asked : 32
const MAX_PEOPLE = BUYERS + GUEST_SLOTS
/** Those of them with the seated legs: the tractor's driver, the estate agent, and the strollers whose look is seated
 *  (they sit on a bench on their round), and the visiting neighbours (they sit on a bench of yours). */
const SEATED_PEOPLE = 2 + STROLLERS.filter((s) => s.over.seated).length + NEIGHBOUR_IDS.length

/** Others drawn with the crowd (the tractor's driver, src/farm/OrderYard.tsx): each puts its people into the crowd's
 *  parts every frame, after the buyers. */
export const crowdGuests = new Set<(parts: Parts) => void>()
/** Buyers not drawn for now: a neighbour who is still walking out of the garden to become that buyer
 *  (src/farm/people/DayPeople.ts): one person is never seen twice. Only the drawing: they stand in the line all the same. */
export const crowdHolds = new Set<NeighbourId>()
/** Guests who may say something over their head (a visiting neighbour): where each is now, by a number of their own
 *  (under 0: no buyer's); their words are src/talk/words.ts's, as a buyer's. */
export const crowdSpeakers = new Set<() => readonly { id: number; x: number; z: number; height: number }[]>()

interface Rig {
  body: PersonRig
  /** the balloon's face, and what it shows now (the order, or the words said) */
  face: Mesh<PlaneGeometry, MeshBasicMaterial>
  showing: string
  size: { w: number; h: number }
  /** how far it has grown in, 0 to 1 (it pops in, and pops again as what it shows changes) */
  pop: number
  phase: number
  lastX: number
  lastZ: number
}

const plane = new PlaneGeometry(1, 1)

function buildRig(v: Visitor): Rig {
  const face = new Mesh(plane, new MeshBasicMaterial({ alphaTest: 0.5, fog: false, toneMapped: false }))
  face.visible = false
  face.name = `balloon-${v.id}`
  return { body: new PersonRig(v.look), face, showing: '', size: { w: 0, h: 0 }, pop: 0, phase: Math.random() * 10, lastX: v.x, lastZ: v.z }
}

/** Puts a new face on the balloon (the old one's picture let go). */
function setFace(rig: Pick<Rig, 'face' | 'showing' | 'size'>, face: Face, showing: string) {
  rig.face.material.map?.dispose()
  rig.face.material.map = face.texture
  rig.face.material.needsUpdate = true
  rig.showing = showing
  rig.size = { w: face.w, h: face.h }
}

function disposeRig(rig: Pick<Rig, 'face'>) {
  rig.face.material.map?.dispose()
  rig.face.material.dispose()
  rig.face.removeFromParent()
}

/** The way a balloon at (x, y, z) faces the camera: turned to it, and leaning back half the camera's look down. */
function facing(x: number, y: number, z: number, eye: Vector3) {
  const yaw = Math.atan2(eye.x - x, eye.z - z)
  const lean = -0.5 * Math.atan2(eye.y - y, Math.hypot(eye.x - x, eye.z - z))
  return { yaw, lean }
}

const buyers = (n: number) => `${n} ${n === 1 ? 'buyer' : 'buyers'}`

/**
 * The line at the gate: Sell, only while the basket has what at least one buyer in it asks for — the line's picture
 * and how many of it you can serve, of how many wait (4/7); it opens the line's panel. With nothing they want, no
 * button: a status shows what they ask for that the basket lacks, each with how many more it takes.
 */
function Gate() {
  const openPanel = useHome((s) => s.openPanel)
  useInteractable({
    id: 'farm-queue',
    position: [GATE_SPOT.x, 1.0, GATE_SPOT.z],
    // the line stands on the lane and is served over the gate from the garden too
    spaces: ['out', 'lane'],
    aim: [GATE_SPOT.x, 1.45, GATE_SPOT.z],
    radius: 3.2,
    enabled: () => waiting().length > 0,
    label: () => {
      const line = waiting().length
      const n = sellAllPreview().buyers
      if (n) return `Sell to ${n} of ${buyers(line)}`
      return `${buyers(line)} waiting · short of ${lineShort()
        .map((s) => count(s.item, s.count))
        .join(', ')}`
    },
    icon: () => {
      const n = sellAllPreview().buyers
      return n ? { verb: 'sell', art: 'people-queue', count: n, of: waiting().length } : { verb: 'wait', art: 'people-queue' }
    },
    // nobody can be served: what they ask for that the basket lacks (at most four, the nearest to hand first)
    needs: () => (sellAllPreview().buyers ? null : lineShort().slice(0, 4)),
    run: () => openPanel({ kind: 'queue' }),
  })
  return null
}

/** Everyone on the lane or in line at the gate. */
export function Visitors() {
  const parts = useMemo(() => personParts(MAX_PEOPLE, SEATED_PEOPLE), [])
  useEffect(() => () => parts.dispose(), [parts])
  const balloons = useMemo(() => balloonParts(BUYERS, 'farm-balloons'), [])
  useEffect(() => () => balloons.dispose(), [balloons])
  const camera = useThree((s) => s.camera)
  const faces = useRef<Group>(null)
  const rigs = useRef(new Map<number, Rig>())
  const said = useRef(new Map<number, Pick<Rig, 'face' | 'showing' | 'size' | 'pop'>>())

  useEffect(() => {
    const all = rigs.current
    const guests = said.current
    return () => {
      all.forEach(disposeRig)
      all.clear()
      guests.forEach(disposeRig)
      guests.clear()
    }
  }, [])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const t = state.clock.elapsedTime
    const live = new Set<number>()
    const still = lessMotion()
    parts.begin()
    balloons.begin()
    let people = 0
    for (const v of farm.visitors) {
      if (people >= BUYERS) break // (the rest are the guests')
      if (v.who && crowdHolds.has(v.who)) continue
      people++
      live.add(v.id)
      let rig = rigs.current.get(v.id)
      if (!rig) {
        rig = buildRig(v)
        rigs.current.set(v.id, rig)
        faces.current?.add(rig.face)
      }
      const H = v.look.height
      const body = rig.body
      body.root.position.set(v.x, 0, v.z)
      body.root.rotation.y = v.heading
      const moved = Math.hypot(v.x - rig.lastX, v.z - rig.lastZ)
      rig.lastX = v.x
      rig.lastZ = v.z
      rig.phase += moved * 5.2
      const walking = v.moving && moved > 1e-4
      const f = rig.phase
      const amp = walking ? 0.55 : 0
      const since = farm.clock - v.moodAt
      const waving = v.phase === 'queued' && v.mood === 'neutral' && since < 2.4
      const happy = v.mood === 'happy' && since < 1.8
      // turned away ('sad' is the mood a no leaves them in): they take it kindly, a nod and a wave goodbye
      const bye = v.mood === 'sad' && since < 1.8
      const damp = (o: Group, axis: 'x' | 'y' | 'z', to: number, k = 12) => {
        o.rotation[axis] = MathUtils.damp(o.rotation[axis], to, k, dt)
      }
      damp(body.thighL, 'x', -Math.sin(f) * amp)
      damp(body.thighR, 'x', Math.sin(f) * amp)
      damp(body.kneeL, 'x', Math.max(0, Math.cos(f)) * amp * 1.1 + 0.03)
      damp(body.kneeR, 'x', Math.max(0, -Math.cos(f)) * amp * 1.1 + 0.03)
      damp(body.armL, 'x', happy ? -2.6 : Math.sin(f) * amp * 0.7)
      damp(body.armL, 'z', happy ? 0.25 : 0.06)
      damp(body.elbowL, 'x', happy ? -0.3 : -0.12)
      damp(body.armR, 'x', waving || happy || bye ? -2.7 : -Math.sin(f) * amp * 0.7)
      damp(body.armR, 'z', waving || bye ? -0.35 + Math.sin(t * 9) * 0.25 : happy ? -0.25 : -0.06)
      damp(body.elbowR, 'x', waving || bye ? -0.5 : -0.15)
      const bob = walking ? Math.abs(Math.cos(f)) * 0.025 : 0
      const hop = happy ? Math.abs(Math.sin(t * 10)) * 0.07 : 0
      const breathe = walking ? 0 : Math.sin(t * 1.6 + v.id) * 0.004
      body.hips.position.y = 0.885 * H + bob + hop + breathe
      damp(body.head, 'y', 0, 18)
      damp(body.head, 'x', bye ? Math.max(0, Math.sin(t * 7)) * 0.18 : 0)
      body.write(parts)
      // the balloon: what they say for a few seconds as they come to their place, thank you or take a no; else, in line,
      // what they want and offer
      const words = wordsOf(v.id, farm.clock)
      const shown = words !== null || v.phase === 'queued'
      const face = rig.face
      if (!shown) {
        face.visible = false
        rig.pop = 0
      } else {
        const key = words !== null ? `words:${words}` : `order:${v.want}:${v.qty}:${v.offer}:${v.gift ? 1 : 0}:${v.who ?? ''}`
        if (key !== rig.showing) {
          setFace(rig, words !== null ? wordsFace(words) : orderFace(v), key)
          rig.pop = Math.min(rig.pop, 0.55)
        }
        rig.pop = still ? 1 : Math.min(1, rig.pop + dt * 3.2)
        // grows in a little past its size and settles (an ease out with a bounce)
        const p = rig.pop
        const grow = still ? 1 : 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2)
        const w = rig.size.w * grow
        const h = rig.size.h * grow
        const y = 2.06 * H + h / 2 + 0.12 + (still ? 0 : Math.sin(t * 2.2 + v.id) * 0.02)
        const { yaw, lean } = facing(v.x, y, v.z, camera.position)
        balloons.at(v.x, y, v.z, yaw)
        balloons.put('slab', 0, 0, 0, lean, 0, 0, new Vector3(w + 0.03, h + 0.03, 1))
        // the tail from the slab's bottom down at the head, leaning with it
        const down = h / 2 + 0.01
        balloons.put('tail', 0, -down * Math.cos(lean), down * Math.sin(lean), lean, 0, 0, new Vector3(0.1 * grow, 0.1 * grow, 1))
        face.visible = true
        face.scale.set(w, h, 1)
        face.position.set(v.x, y, v.z)
        face.rotation.set(lean, yaw, 0, 'YXZ')
        face.translateZ(FACE_OUT)
      }
    }
    // whoever has gone home
    for (const [id, rig] of rigs.current) {
      if (live.has(id)) continue
      disposeRig(rig)
      rigs.current.delete(id)
    }
    for (const guest of crowdGuests) guest(parts)
    // a guest's words over their head, for the few seconds they stay (as a buyer's above, with no order under them)
    for (const speakers of crowdSpeakers)
      for (const s of speakers()) {
        const words = wordsOf(s.id, farm.clock)
        let rig = said.current.get(s.id)
        if (words === null) {
          if (rig) disposeRig(rig)
          said.current.delete(s.id)
          continue
        }
        if (!rig) {
          const face = new Mesh(plane, new MeshBasicMaterial({ alphaTest: 0.5, fog: false, toneMapped: false }))
          face.name = `balloon-guest${s.id}`
          faces.current?.add(face)
          said.current.set(s.id, (rig = { face, showing: '', size: { w: 0, h: 0 }, pop: 0 }))
        }
        if (rig.showing !== words) setFace(rig, wordsFace(words), words)
        rig.pop = still ? 1 : Math.min(1, rig.pop + dt * 3.2)
        const grow = still ? 1 : 1 + 2.2 * Math.pow(rig.pop - 1, 3) + 1.2 * Math.pow(rig.pop - 1, 2)
        const [w, h] = [rig.size.w * grow, rig.size.h * grow]
        const y = 2.06 * s.height + h / 2 + 0.12
        const { yaw, lean } = facing(s.x, y, s.z, camera.position)
        balloons.at(s.x, y, s.z, yaw)
        balloons.put('slab', 0, 0, 0, lean, 0, 0, new Vector3(w + 0.03, h + 0.03, 1))
        const down = h / 2 + 0.01
        balloons.put('tail', 0, -down * Math.cos(lean), down * Math.sin(lean), lean, 0, 0, new Vector3(0.1 * grow, 0.1 * grow, 1))
        rig.face.scale.set(w, h, 1)
        rig.face.position.set(s.x, y, s.z)
        rig.face.rotation.set(lean, yaw, 0, 'YXZ')
        rig.face.translateZ(FACE_OUT)
      }
    parts.end() // drawn as a crowd, culled together when out of view (indoors, looking away)
    balloons.end()
  })

  return (
    <group name="farm-visitors">
      <Gate />
      <primitive object={parts.group} />
      <primitive object={balloons.group} />
      <group ref={faces} />
    </group>
  )
}
