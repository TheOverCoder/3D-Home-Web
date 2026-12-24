import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Box3, CanvasTexture, Color, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3, type PerspectiveCamera } from 'three'
import { debugSet } from '../lib/debug'
import { playerState } from '../lib/playerState'
import { merge, Parts } from '../lib/sculpt'
import { studioMaterial } from '../lib/studio'
import { GOODS } from '../models/goods'
import { dropGeometry, RING_PIECES, ringGeometry } from '../models/marks'
import { useSettings } from '../settings'
import { useHome } from '../store'
import { lessMotion } from '../ui/still'
import { uiScaleNow } from '../ui/uiSize'
import { facesFonts } from './balloon'
import { bedMarks, ceiling, farShare, MARK, MARK_MOST_PX, MARK_NEAR, roomForWords, WORDS_MOST, wordsPx, type BedMark, type ScreenBox } from './bedMarks'
import { BEDS, type CropId } from './data'

// What floats over each bed with something in it (./bedMarks.ts says what): solid things of the world, exactly over the
// middle of their bed, as big as they are — so smaller the further off — and lit by a studio of their own
// (src/lib/studio.ts), so a ripe pumpkin is as bright at night or in a tree's shade as at noon. Ripe: the crop's own
// model, turning and hopping. Dry: a drop of water. Growing, near you: the crop inside a ring of solid pieces that light
// up as it grows. Their words are outlined letters with nothing behind them, only where they can be read and never one
// over another. They pop in and out. None in the edit mode, nor with the top cleared (the photo's view). Each crop is a
// crowd of one draw, the drop and the ring's pieces one each, however many beds.

interface Crop {
  parts: Parts<'crop'>
  /** what makes it 1 m along its largest side, and the middle of its box (it is put there) */
  scale: number
  mid: Vector3
}

/** A crop's model as a crowd of one draw: its parts joined, their own colours on them. */
function cropCrowd(id: CropId): Crop {
  const model = GOODS[id]()
  const geometry = merge(...Object.values(model).map((p) => p.shape)).geometry()
  geometry.computeBoundingBox()
  const box = new Box3().copy(geometry.boundingBox!)
  const size = box.getSize(new Vector3())
  return {
    parts: new Parts({ crop: { geometry, max: BEDS.length, material: studioMaterial(), castShadow: false, receiveShadow: false } }, `bed-mark-${id}`),
    scale: 1 / Math.max(size.x, size.y, size.z),
    mid: box.getCenter(new Vector3()),
  }
}

// ── the words ──

const NUNITO = '"Nunito Variable", Nunito, system-ui, sans-serif'
const FREDOKA = '"Fredoka Variable", Fredoka, "Nunito Variable", system-ui, sans-serif'
/** The canvas a mark's words are drawn on, and the size its lines are written at (px of it). */
const FACE = { w: 384, h: 128, words: 52, name: 44 } as const
/** The outline round the letters: dark, soft at its edge, as the page's numbers have (src/styles.css, `--outline`). */
const OUTLINE = '#2a1a0f'
const INKS: Record<BedMark['stage'], string> = { growing: '#ffffff', thirsty: '#a9dcff', ripe: '#ffe27a' }

function write(c: CanvasRenderingContext2D, text: string, font: string, ink: string, y: number) {
  c.font = font
  c.lineJoin = 'round'
  c.lineWidth = 12
  c.strokeStyle = OUTLINE
  c.strokeText(text, FACE.w / 2, y, FACE.w - 16)
  c.fillStyle = ink
  c.fillText(text, FACE.w / 2, y, FACE.w - 16)
}

/** Draws a mark's words: what it says, and under it the crop's name on the bed you are at. */
function drawWords(c: CanvasRenderingContext2D, mark: BedMark, named: boolean) {
  c.clearRect(0, 0, FACE.w, FACE.h)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  write(c, mark.words, `900 ${FACE.words}px ${NUNITO}`, INKS[mark.stage], 34)
  if (named) write(c, mark.name, `600 ${FACE.name}px ${FREDOKA}`, '#ffffff', 92)
}

/** The game's picture is graded after they are drawn (its curve takes white down a little): written brighter, but under
 *  what glows (src/scene/Effects.tsx, the bloom's threshold), or the light would spill over their dark outline. */
const BRIGHT = new Color(1.12, 1.12, 1.12)

interface Words {
  face: Mesh<PlaneGeometry, MeshBasicMaterial>
  ctx: CanvasRenderingContext2D
  key: string
}

const plane = new PlaneGeometry(1, 1)

function wordsFace(k: number): Words {
  const canvas = document.createElement('canvas')
  canvas.width = FACE.w
  canvas.height = FACE.h
  const ctx = canvas.getContext('2d')!
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  const face = new Mesh(plane, new MeshBasicMaterial({ map: texture, color: BRIGHT, transparent: true, depthWrite: false, fog: false, toneMapped: false }))
  face.name = `bed-words-${k}`
  face.visible = false
  face.renderOrder = 4
  return { face, ctx, key: '' }
}

// ── the marks ──

interface Rig {
  mark: BedMark
  /** 0 to 1: popping in while it is wanted, out once it is not */
  pop: number
  wanted: boolean
  said: boolean
}

/** Whether marks show now: not in the edit mode, nor with the top of the screen cleared. */
const showing = () => !useHome.getState().editing && useSettings.getState().hudMode !== 'clean'

/** How often the marks are asked for again (s): what they say changes at most once a second. */
const EVERY = 0.25

const GROWN = new Color('#59d06a')
const WET = new Color('#4db2ff')
const TO_GROW = new Color('#fff3da')
const seen = new Vector3()
const right = new Vector3()
const upward = new Vector3()
const ahead = new Vector3()
const bar = new Vector3()

export function BedMarks() {
  const camera = useThree((s) => s.camera)
  const solids = useMemo(
    () =>
      new Parts(
        {
          drop: { geometry: dropGeometry(), max: BEDS.length, material: studioMaterial(), castShadow: false, receiveShadow: false },
          ring: { geometry: ringGeometry(), max: BEDS.length * RING_PIECES, material: studioMaterial(), castShadow: false, receiveShadow: false },
        },
        'bed-marks',
      ),
    [],
  )
  const words = useMemo(() => Array.from({ length: WORDS_MOST }, (_, k) => wordsFace(k)), [])
  const crops = useRef(new Map<CropId, Crop>())
  const cropGroup = useRef<Group>(null)
  const rigs = useRef(new Map<number, Rig>())
  const since = useRef(EVERY)
  /** how far down the screen the top's dashboard and compass reach (pixels): no words are written in it */
  const topBand = useRef(0)

  useEffect(() => {
    const all = rigs.current
    const crowds = crops.current
    // (written again once the interface's type has come: the first may have been drawn in a stand-in)
    facesFonts()
      .then(() => {
        for (const w of words) w.key = ''
      })
      .catch(() => {})
    debugSet('bedMarks', {
      // (`said`: its words are written now; `x`, `y`, `z`: where it floats)
      now: () => [...all.values()].filter((r) => r.wanted).map(({ mark: m, said }) => ({ i: m.i, crop: m.crop, stage: m.stage, words: m.words, share: m.share, said, x: m.x, y: m.y, z: m.z })),
      band: () => topBand.current,
    })
    return () => {
      all.clear()
      for (const c of crowds.values()) {
        c.parts.dispose()
        c.parts.meshes.crop.geometry.dispose()
      }
      crowds.clear()
      for (const w of words) {
        w.face.material.map?.dispose()
        w.face.material.dispose()
      }
      solids.dispose()
      solids.meshes.drop.geometry.dispose()
      solids.meshes.ring.geometry.dispose()
    }
  }, [solids, words])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const t = state.clock.elapsedTime
    const still = lessMotion()
    since.current += dt
    if (since.current >= EVERY) {
      since.current = 0
      // (a ripe bed you stand at has none: its fruit is before you, and the action button and its line say it all)
      const { nearby, tag } = useHome.getState()
      const here = (m: BedMark) => m.stage === 'ripe' && [nearby?.id, tag?.id].includes(`farm-bed-${m.i}`)
      const now = showing() ? bedMarks(playerState.position).filter((m) => !here(m)) : []
      // (the top's band: how far down the dashboard's chips and the top's column — the compass, the day — reach now)
      let band = 0
      for (const el of document.querySelectorAll('.top-dash, .top-stack, .farm-chip-item.day')) band = Math.max(band, el.getBoundingClientRect().bottom)
      topBand.current = band + 4
      const want = new Set(now.map((m) => m.i))
      for (const r of rigs.current.values()) r.wanted = want.has(r.mark.i)
      for (const mark of now) {
        const rig = rigs.current.get(mark.i)
        if (rig) rig.mark = mark
        else rigs.current.set(mark.i, { mark, pop: 0, wanted: true, said: false })
      }
    }
    solids.begin()
    for (const c of crops.current.values()) c.parts.begin()
    // the camera's axes in the world now: to its right, up, and the way it looks
    const tan = Math.tan(((camera as PerspectiveCamera).fov ?? 50) * (Math.PI / 360))
    camera.updateWorldMatrix(true, false)
    right.setFromMatrixColumn(camera.matrixWorld, 0)
    upward.setFromMatrixColumn(camera.matrixWorld, 1)
    ahead.setFromMatrixColumn(camera.matrixWorld, 2).negate()
    const ui = uiScaleNow()
    /** the ones whose words may be written, for the room there is on the screen */
    const laid: { rig: Rig; y: number; far: number; perM: number; px: number; body: ScreenBox; words: ScreenBox | null }[] = []
    for (const [i, rig] of rigs.current) {
      rig.pop = still ? (rig.wanted ? 1 : 0) : MathUtils.clamp(rig.pop + (rig.wanted ? 3.4 : -5) * dt, 0, 1)
      if (rig.pop <= 0 && !rig.wanted) {
        rigs.current.delete(i)
        continue
      }
      const m = rig.mark
      const p = rig.pop
      const ripe = m.stage === 'ripe'
      const near = m.d <= MARK_NEAR + 1
      // it floats a hand's breadth up and down; once ripe it hops; over tall plants it comes down as you walk up to them
      const y = Math.min(m.y, ceiling(camera.position.y, m.d)) + (still ? 0 : ripe ? Math.abs(Math.sin(t * 2.6 + i)) * 0.06 : Math.sin(t * 1.7 + i) * 0.02)
      const yaw = Math.atan2(camera.position.x - m.x, camera.position.z - m.z)
      const lean = -Math.atan2(camera.position.y - y, Math.hypot(camera.position.x - m.x, camera.position.z - m.z)) * 0.7
      // where it is on the screen, from the camera's own place and axes: how deep into the view, and the screen's pixels
      // a metre there; close by it stays as big as it is a step further off
      seen.set(m.x - camera.position.x, y - camera.position.y, m.z - camera.position.z)
      const depth = seen.dot(ahead)
      const perM = state.size.height / (2 * Math.max(0.3, depth) * tan)
      const fit = Math.min(1, (MARK_MOST_PX * ui) / (MARK.ring * perM))
      const k = fit * farShare(m.d) * (still ? p : Math.max(0, 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2)))
      if (m.stage === 'thirsty') {
        solids.at(m.x, y, m.z, still ? yaw : t * 0.9 + i, k * (near ? 0.8 : 1))
        solids.put('drop', 0, 0, 0, 0, 0, 0, MARK.drop)
      } else {
        let crop = crops.current.get(m.crop)
        if (!crop) {
          crop = cropCrowd(m.crop)
          crops.current.set(m.crop, crop)
          cropGroup.current?.add(crop.parts.group)
          crop.parts.begin()
        }
        crop.parts.at(m.x, y, m.z, still ? yaw + 0.5 : t * (ripe ? 1.3 : 0.6) + i, crop.scale * k * (ripe ? MARK.ripe : MARK.growing))
        crop.parts.put('crop', -crop.mid.x, -crop.mid.y, -crop.mid.z)
      }
      if (!ripe && near) {
        // the ring: its pieces lit as far as it has grown, those still to come thinner and pale
        solids.at(m.x, y, m.z, yaw, k * MARK.ring)
        const lit = m.share * RING_PIECES
        for (let j = 0; j < RING_PIECES; j++) {
          const on = j + 0.5 <= lit
          solids.put('ring', 0, 0, 0, lean, 0, -((j + 0.5) / RING_PIECES) * Math.PI * 2, bar.set(1, 1, on ? 1.5 : 0.7), on ? (m.stage === 'thirsty' ? WET : GROWN) : TO_GROW)
        }
      }
      rig.said = false
      if (depth < 0.3 || p < 0.5) continue
      const px = wordsPx(perM, ui)
      const x = state.size.width / 2 + seen.dot(right) * perM
      const sy = state.size.height / 2 - seen.dot(upward) * perM
      const r = (ripe ? MARK.ripe : MARK.ring) * perM * fit
      laid.push({
        rig,
        y,
        far: seen.length(),
        perM,
        px,
        body: { x, y: sy, w: r, h: r },
        words: m.d <= MARK_NEAR ? { x, y: sy + r / 2 + px * 0.75, w: px * 0.56 * m.words.length + 6, h: px * 1.2 } : null,
      })
    }
    laid.sort((a, b) => a.far - b.far)
    const room = roomForWords(laid, 3, topBand.current)
    // the bed you are at says what grows in it too: the one on the action button, or else the nearest written
    const at = useHome.getState().nearby?.id
    let named = laid.findIndex((l) => at === `farm-bed-${l.rig.mark.i}`)
    if (named < 0) named = room.indexOf(true)
    let n = 0
    laid.forEach((l, k) => {
      if (!room[k] || n >= words.length) return
      const w = words[n++]
      const m = l.rig.mark
      l.rig.said = true
      const key = `${m.words}|${m.stage}|${k === named ? m.name : ''}`
      if (key !== w.key) {
        drawWords(w.ctx, m, k === named)
        w.face.material.map!.needsUpdate = true
        w.key = key
      }
      // facing the page, just under the mark, a little nearer than it (so no leaf of its own bed covers the letters)
      const s = l.px / FACE.words / l.perM
      const f = w.face
      f.visible = true
      // (the ones by you are read through the leaves of their own bed)
      f.material.depthTest = l.far > 2.6
      f.scale.set(FACE.w * s, FACE.h * s, 1)
      f.quaternion.copy(camera.quaternion)
      const down = l.body.h / 2 / l.perM + (l.px * 0.75) / l.perM + (FACE.h / 2 - 34) * s
      f.position.set(m.x, l.y, m.z).addScaledVector(upward, -down)
      const toward = 0.3 / Math.max(0.6, l.far)
      f.position.lerp(camera.position, toward)
      f.scale.multiplyScalar(1 - toward)
    })
    for (; n < words.length; n++) words[n].face.visible = false
    solids.end()
    for (const c of crops.current.values()) c.parts.end()
  })

  return (
    <group name="bed-marks">
      <primitive object={solids.group} />
      <group ref={cropGroup} />
      {words.map((w, k) => (
        <primitive key={k} object={w.face} />
      ))}
    </group>
  )
}
