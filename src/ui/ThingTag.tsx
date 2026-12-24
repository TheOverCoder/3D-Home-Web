import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { MathUtils, Vector3, type BufferGeometry, type Camera, type Object3D, type PerspectiveCamera } from 'three'
import { uiClick } from '../audio/sound'
import { farm, useFarm } from '../farm/state'
import { coarsePointer } from '../lib/device'
import { tagOf, type Tag } from '../lib/interaction'
import { Parts } from '../lib/sculpt'
import { touchLayout } from '../lib/stick'
import { studioMaterial } from '../lib/studio'
import { coinGeometry, gearGeometry } from '../models/marks'
import { busy, useHome } from '../store'
import { useCalling } from './calls'
import { XCircle } from './glyphs'
import { LockTag, useNope } from './LockTag'
import { lessMotion } from './still'
import './ThingTag.css'

// The tag on the thing you look at: a gear when something can be set about it (a bed: what it always grows), a price
// tag — a coin and the price — when it is for sale (a staked-out bed to build, a field to buy). The gear and the coin
// are solid things in the world (src/models/marks.ts), floating exactly over what they are about; the button over them
// has no picture of its own, only the price's outlined number. Both stay whole on the screen (clear of the touch
// controls) when the thing is near an edge; tap it (or press G) to open its card, which asks before anything is
// spent. Never on the action button: that only ever does what one press does. A thing not open yet at the farm's level
// (src/farm/unlocks.ts) wears the level it opens at instead of a price — the berry ribbon is the tag — and a tap shakes
// it, then opens the same card, which says so.

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)

/** Kept this far inside the screen's edges and the touch controls. */
const MARGIN = 10
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** How big the gear and the coin are (m across), and between what sizes on the screen (px of the page). */
const ACROSS = 0.32
const LEAST_PX = 42
const MOST_PX = 58
/** How near the eye one is drawn whose place may be inside its thing (a share of the way there). */
const NEARER = 0.45

const at = new Vector3()
const ahead = new Vector3()

/** Where the tag is now, worked out from the camera as it stands (each frame, by the model and by its button alike, so
 *  one never trails the other): the button's middle on the screen, and the model's place in the world and its size. It
 *  is over its thing; where that is off the screen, or under the touch controls or the prompt, it comes in as far as it
 *  takes to be whole — the button and the model together. */
function placed(tag: Tag, el: HTMLElement | null, camera: Camera, size: { width: number; height: number }, model?: Vector3) {
  camera.updateWorldMatrix(true, false)
  ahead.setFromMatrixColumn(camera.matrixWorld, 2).negate()
  at.set(tag.at.x, tag.at.y, tag.at.z)
  const depth = Math.max(0.2, at.x * ahead.x + at.y * ahead.y + at.z * ahead.z - (camera.position.x * ahead.x + camera.position.y * ahead.y + camera.position.z * ahead.z))
  at.project(camera)
  const halfW = (el?.offsetWidth || 48) / 2
  const halfH = (el?.offsetHeight || 48) / 2
  // (the model's own room in the button: over its price)
  const slot = el?.querySelector<HTMLElement>('.thing-slot')
  const up = slot ? halfH - slot.offsetTop - slot.offsetHeight / 2 : 0
  const x = clamp(((at.x + 1) * size.width) / 2, MARGIN + halfW, size.width - MARGIN - halfW)
  let below = 0
  if (coarsePointer) {
    below = touchLayout.prompt
    if (x - halfW < touchLayout.left.w) below = Math.max(below, touchLayout.left.h)
    if (x + halfW > size.width - touchLayout.right.w) below = Math.max(below, touchLayout.right.h)
  }
  const lowest = Math.max(MARGIN + halfH, size.height - below - MARGIN - halfH)
  const y = clamp(((1 - at.y) * size.height) / 2 + up, MARGIN + halfH, lowest)
  let across = 0
  if (model) {
    const near = tag.floats ? 1 : NEARER
    const perM = size.height / (2 * depth * Math.tan(((camera as PerspectiveCamera).fov ?? 50) * (Math.PI / 360)))
    across = (clamp(ACROSS * perM, LEAST_PX, MOST_PX) / perM) * near
    // back out into the world from where it is on the screen, as deep as its thing
    model.set((x / size.width) * 2 - 1, 1 - ((y - up) / size.height) * 2, at.z).unproject(camera)
    model.lerp(camera.position, 1 - near)
  }
  return { x, y, across }
}

const place = (tag: Tag, el: { current: HTMLElement | null }) => (_: Object3D, camera: Camera, size: { width: number; height: number }) => {
  const p = placed(tag, el.current, camera, size)
  return [p.x, p.y]
}

/** The gear or the coin itself: a solid thing in the studio's light (src/lib/studio.ts), over what it is about, popping
 *  in; turned a little from side to side so its thickness shows, the gear going round while it is the one that calls. */
function TagModel({ tag, id, button, calls, pressed }: { tag: Tag | null; id: string; button: { current: HTMLElement | null }; calls: boolean; pressed: { current: boolean } }) {
  const parts = useMemo(() => {
    const part = (geometry: BufferGeometry) => ({ geometry, max: 1, material: studioMaterial(), castShadow: false, receiveShadow: false })
    return new Parts({ gear: part(gearGeometry()), coin: part(coinGeometry()) }, 'thing-tag')
  }, [])
  useEffect(
    () => () => {
      parts.dispose()
      parts.meshes.gear.geometry.dispose()
      parts.meshes.coin.geometry.dispose()
    },
    [parts],
  )
  const now = useRef({ id: '', pop: 0, press: 0, round: 0, model: new Vector3() })
  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const n = now.current
    parts.begin()
    if (tag && tag.locked === undefined) {
      const still = lessMotion()
      if (n.id !== id) Object.assign(n, { id, pop: 0, press: 0, round: 0 })
      n.pop = still ? 1 : Math.min(1, n.pop + dt * 3.2)
      n.press = still ? 0 : MathUtils.damp(n.press, pressed.current ? 1 : 0, 22, dt)
      if (calls && !still) n.round += dt * 0.7
      const { across } = placed(tag, button.current, state.camera, state.size, n.model)
      const { camera } = state
      const t = state.clock.elapsedTime
      const p = n.pop - 1
      const scale = across * Math.max(0, 1 + 2.7 * p * p * p + 1.7 * p * p) * (1 - 0.14 * n.press)
      const yaw = Math.atan2(camera.position.x - n.model.x, camera.position.z - n.model.z)
      const lean = -Math.atan2(camera.position.y - n.model.y, Math.hypot(camera.position.x - n.model.x, camera.position.z - n.model.z))
      const sway = still ? 0.42 : 0.42 * Math.sin(t * 1.1)
      parts.at(n.model.x, n.model.y, n.model.z, yaw, scale)
      if (tag.kind === 'price') parts.put('coin', 0, 0, 0, lean, sway * 1.5)
      else parts.put('gear', 0, 0, 0, lean, sway, -n.round)
    } else n.id = ''
    parts.end()
  })
  return <primitive object={parts.group} />
}

export function ThingTag() {
  const tag = useHome((s) => s.tag)
  const occupied = useHome(busy)
  const playing = useHome((s) => s.phase === 'playing')
  useFarm((s) => s.rev) // a price tag shows whether the coins are there
  const button = useRef<HTMLButtonElement>(null)
  const pressed = useRef(false)
  const [lockRef, nope] = useNope<HTMLButtonElement>()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyG' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return
      const s = useHome.getState()
      if (!s.tag || busy(s)) return
      uiClick()
      tagOf(s.tag.id)?.open()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const live = tag && playing && !occupied ? tagOf(tag.id) : null
  // (its coin rocks and its gear turns only while it is the top's one call: src/ui/calls.ts)
  const tagCalls = useCalling('tag', !!live)
  const model = <TagModel tag={live} id={tag && live ? `${tag.id}|${live.kind}` : ''} button={button} calls={tagCalls} pressed={pressed} />
  if (!tag || !live) return model
  const price = live.kind === 'price'
  const short = price && farm.coins < (live.price ?? 0)
  if (live.locked !== undefined)
    return (
      <>
        {model}
        <Html key={`${tag.id}|lock`} position={[live.at.x, live.at.y, live.at.z]} center calculatePosition={place(live, lockRef)} zIndexRange={[12, 11]} wrapperClass="thing-tag-anchor">
          <button
            ref={lockRef}
            className="thing-tag thing-lock"
            onClick={() => {
              uiClick()
              nope()
              window.setTimeout(live.open, 320)
            }}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label={live.label}
            title={coarsePointer ? undefined : `${live.label} (G)`}
          >
            <LockTag level={live.locked} />
            {!coarsePointer && <kbd>G</kbd>}
          </button>
        </Html>
      </>
    )
  const letGo = () => void (pressed.current = false)
  return (
    <>
      {model}
      <Html key={`${tag.id}|${live.kind}`} position={[live.at.x, live.at.y, live.at.z]} center calculatePosition={place(live, button)} zIndexRange={[12, 11]} wrapperClass="thing-tag-anchor">
        <button
          ref={button}
          className={`thing-tag ${price ? 'thing-price' : 'thing-gear'}${short ? ' short' : ''}`}
          onClick={() => {
            uiClick()
            live.open()
          }}
          onPointerDown={(e) => {
            e.stopPropagation()
            pressed.current = true
          }}
          onPointerUp={letGo}
          onPointerLeave={letGo}
          onPointerCancel={letGo}
          aria-label={live.label}
          title={coarsePointer ? undefined : `${live.label} (G)`}
        >
          <span className="thing-slot" />
          {price && (
            <b>
              {short && <XCircle weight="fill" className="thing-short" />}
              {live.price}
            </b>
          )}
          {!coarsePointer && <kbd>G</kbd>}
        </button>
      </Html>
    </>
  )
}
