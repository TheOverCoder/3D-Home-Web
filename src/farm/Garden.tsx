import { BedCards } from './BedCards'
import { lazy, Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier'
import { BoxGeometry, CanvasTexture, Color, SRGBColorSpace, type BufferGeometry, type Group, type MeshStandardMaterial, type Sprite } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { farmSound, placeSound } from '../audio/sound'
import { GARDEN, GATE } from '../data/layout'
import { debugFlag, debugSet } from '../lib/debug'
import { playGesture } from '../lib/gestures'
import { farmFx } from '../fx/fx'
import { reaction } from '../fx/react'
import { useInteractable } from '../lib/interaction'
import { playerState } from '../lib/playerState'
import { boxProject } from '../lib/boxProject'
import { clock, readyAt, span } from '../lib/time'
import { material, surface } from '../lib/proceduralTextures'
import { B } from '../scene/Furnishings'
import { StaticBatch } from '../scene/House'
import { busy, useHome } from '../store'
import { BED, BEDS, BED_BOX, BED_REACH, CROPS, EXPANSIONS, PATH_X, SHED, STAND, count, cropById, type CropDef, type CropId } from './data'
import { iconUrl } from './icons'
import { Chickens } from './Chickens'
import { Plants } from './Plants'
import {
  acceptOffer,
  bedProgress,
  bedSpot,
  bedStage,
  bedsForSeeds,
  bedsNear,
  bedsToHarvest,
  eventSpeed,
  harvestFits,
  buy,
  collect,
  collectMachine,
  declineOffer,
  farm,
  harvest,
  harvestBeds,
  nextStoreLevel,
  upgradeStore,
  used,
  capacity,
  room,
  storeLevel,
  fillOrder,
  sendOrder,
  declineOrder,
  buyOffice,
  orderAt,
  setRandom,
  gateX,
  addJob,
  removeJob,
  moveJob,
  buySlot,
  machineActions,
  machineLevelOf,
  machineSecondsLeft,
  machineStage,
  machineView,
  plant,
  plantBeds,
  resetFarm,
  sellAll,
  arrivalSeconds,
  inLine,
  placesInLine,
  saveFarm,
  buyLand,
  movePlace,
  sendHome,
  spawnVisitor,
  tick,
  cameBack,
  awaySummary,
  fixBed,
  useFarm,
  waiting,
  water,
  waterBeds,
  bedYield,
  type BedStage,
  gainXp,
  xpNow,
  claimLevel,
  openGifts,
  giftsWaiting,
  readyOnFarm,
  unlockAll,
  lockOf,
  opensOn,
  stepNow,
  quietSteps,
  skipSteps,
  xpEventCount,
  wearGarment,
  sawWardrobe,
  sellToManager,
  sellAllToManager,
  buyMarket,
  ladderOpen,
  buyLadder,
  toolOwned,
  toolTake,
  toolView,
  fillPlace,
  restockPlaces,
  emptyPlace,
  setPlacePrice,
  setPlaceGood,
  stockShelves,
  stockShort,
  fillFree,
  freePlan,
  placesNow,
  holdsNow,
  takeTill,
  shoppersNow,
  managerNow,
  clerkNow,
  contractorHere,
  contractorNow,
  contractorOffers,
  sellToContractor,
  buyFromContractor,
  dayNow,
  setHour,
  freezeDay,
  marketFill,
  estateOpen,
  agentHere,
  estateAgentNow,
  buyApartment,
  driveTo,
  moveBed,
  sendBedHome,
  buyDecor,
  buyMachine,
  machineOwned,
  machineShopView,
  placeDecor,
  moveDecor,
  storeDecor,
  decorPrice,
  decorOwned,
  shopView,
  freeDecorSpot,
  plantOf,
  calendarDay,
  claimDaily,
  dailyDue,
  dailyNow,
  dailyWaiting,
  quietDaily,
  setDailyClock,
  shows,
} from './state'
import { Market } from './Market'
import { Park } from './Park'
import { Gates } from './Gates'
import { Stroll } from './Stroll'
import { Dealer } from './Dealer'
import { Estate } from './Estate'
import { Car } from './car/Car'
import { GardenGate, GateLeaf, useGateExclude } from './GardenGate'
import { Cows, herd } from './Cows'
import { Land } from './Land'
import { dragTo, drop, editCamera, turn, useEdit } from './edit'
import { PARCELS, PLACES, boundary, canPlace, canPlaceThing, footprint, turnOf, type PlaceId, type Placement, type Thing } from './layout'
import { Places, WOOD, WOOD_DARK } from './Places'
import { ToolStands } from './ToolStands'
import { Sheep, flock } from './Sheep'
import { Visitors } from './Visitors'
import { Workshop } from './Workshop'
import { OrderYard } from './OrderYard'
import { Decor, glowLevel } from './decorScene'
import { FarmTalk } from '../talk/FarmTalk'
import { coinSum } from '../ui/coinSum'

/** When a bed will be ready, in words: a countdown under an hour ("ready in 4:05"), the device's clock past it ("ready
 *  21:40", "ready tomorrow 07:10": a long crop, set for the night). */
const readyWords = (seconds: number) => (seconds >= 3600 ? `ready ${readyAt(seconds)}` : `ready in ${clock(seconds)}`)

function signTexture(lines: string[], w = 512, h = 256, bg = '#f3ead8', fg = '#3b2a1c'): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  c.fillStyle = bg
  c.fillRect(0, 0, w, h)
  c.strokeStyle = 'rgba(60,40,20,0.35)'
  c.lineWidth = 10
  c.strokeRect(8, 8, w - 16, h - 16)
  c.fillStyle = fg
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  lines.forEach((line, i) => {
    c.font = `${i === 0 ? 800 : 600} ${i === 0 ? h * 0.3 : h * 0.18}px Inter, system-ui, sans-serif`
    c.fillText(line, w / 2, h * (lines.length === 1 ? 0.52 : 0.38 + i * 0.32))
  })
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  return t
}

function iconTexture(kind: 'water' | 'ripe'): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')!
  c.fillStyle = 'rgba(255,255,255,0.92)'
  c.beginPath()
  c.arc(64, 64, 56, 0, Math.PI * 2)
  c.fill()
  if (kind === 'water') {
    c.fillStyle = '#3b8fd9'
    c.beginPath()
    c.moveTo(64, 22)
    c.bezierCurveTo(80, 48, 94, 62, 94, 78)
    c.arc(64, 78, 30, 0, Math.PI)
    c.bezierCurveTo(34, 62, 48, 48, 64, 22)
    c.fill()
    c.fillStyle = 'rgba(255,255,255,0.6)'
    c.beginPath()
    c.ellipse(52, 80, 7, 12, 0.3, 0, Math.PI * 2)
    c.fill()
  } else {
    c.fillStyle = '#e9b93c'
    c.beginPath()
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? 44 : 14
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2
      c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r)
    }
    c.closePath()
    c.fill()
  }
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  return t
}

let icons: { water: CanvasTexture; ripe: CanvasTexture } | undefined
const bedIcons = () => (icons ??= { water: iconTexture('water'), ripe: iconTexture('ripe') })

// ───────────────────────────── beds ─────────────────────────────

/** A raised bed's timber frame (four boards, four corner posts) as one mesh, UVs in wood-grain tiles. */
function bedFrameGeometry(): BufferGeometry {
  const { w, d, h } = BED
  const parts = [
    new BoxGeometry(w + 0.1, h, 0.05).translate(0, h / 2, d / 2 + 0.025),
    new BoxGeometry(w + 0.1, h, 0.05).translate(0, h / 2, -d / 2 - 0.025),
    new BoxGeometry(0.05, h, d).translate(w / 2 + 0.025, h / 2, 0),
    new BoxGeometry(0.05, h, d).translate(-w / 2 - 0.025, h / 2, 0),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => new BoxGeometry(0.075, h + 0.05, 0.075).translate(sx * (w / 2 + 0.03), (h + 0.05) / 2, sz * (d / 2 + 0.03)))),
  ]
  return boxProject(mergeGeometries(parts.map((g) => g.toNonIndexed()))!, 0.8, 0)
}

/** Stakes and string marking out a plot that has not been built yet. */
function plotGeometry(): BufferGeometry {
  const { w, d } = BED
  const parts = [
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => new BoxGeometry(0.03, 0.42, 0.03).translate((sx * w) / 2, 0.21, (sz * d) / 2))),
    ...[-1, 1].map((sz) => new BoxGeometry(w, 0.006, 0.006).translate(0, 0.34, (sz * d) / 2)),
    ...[-1, 1].map((sx) => new BoxGeometry(0.006, 0.006, d).translate((sx * w) / 2, 0.34, 0)),
  ]
  return mergeGeometries(parts.map((g) => g.toNonIndexed()))!
}

let shared: { frame: BufferGeometry; plot: BufferGeometry } | undefined
const bedGeometries = () => (shared ??= { frame: bedFrameGeometry(), plot: plotGeometry() })

/** A plot still to build or a field still to buy: nothing on the button, only its price tag. */
const forSale = (index: number) => {
  const stage = bedStage(index)
  return stage === 'unbought' || stage === 'locked'
}
/** What building this plot (or buying the field it is part of) costs, and the words for its price tag. */
const priceOf = (index: number) => {
  const def = BEDS[index]
  return def.expansion ? EXPANSIONS[def.expansion].price : def.price
}
/** What opens this plot at a level (src/farm/unlocks.ts): its field, or building a bed. */
const plotUnlock = (index: number) => {
  const e = BEDS[index].expansion
  return e ? (`upgrade:${e}` as const) : ('bed' as const)
}
/** The level this plot (or its field) opens at, while it is locked; null once open. */
const plotLock = (index: number) => lockOf(plotUnlock(index))
const priceLabel = (index: number) => {
  const def = BEDS[index]
  const lock = plotLock(index)
  const what = def.expansion ? `Expand the farm: ${EXPANSIONS[def.expansion].name}` : 'Build a bed'
  return `${what} · ${lock !== null ? `opens at level ${lock}` : `${coinSum(priceOf(index))} coins`}`
}

/** The beds near where you stand at `stage`, the one in front of you first: one press does them all (ripe ones: as many
 *  as the silo has room for). */
const bedsInReach = (index: number, stage: BedStage) =>
  stage === 'ripe' ? bedsToHarvest(index, playerState.position.x, playerState.position.z) : bedsNear(index, stage, playerState.position.x, playerState.position.z)

/** An empty bed set to always grow one crop (its gear): the action button buys those seeds and plants them, in every
 *  empty bed within reach set to the same crop, as far as the coins go. Null for a bed where you choose each time. */
/** The fewest coins any seeds open at the farm's level cost: with less, an empty bed can plant nothing. */
const cheapestSeeds = () => Math.min(...CROPS.filter((c) => lockOf(`crop:${c.id}`) === null).map((c) => c.seedCost))
/** An empty bed that can plant nothing (no coins for any seeds): a status saying what is missing, not a button that
 *  opens packets all out of reach (tests/e2e/25-button found it). */
const noSeeds = (index: number) => bedStage(index) === 'empty' && farm.coins < cheapestSeeds()

/** (a bed set to a crop not open at the farm's level — a save from before the locks — plants nothing by itself: the
 *  button opens the packets, else it would offer a press that does nothing) */
function fixedPlanting(index: number): { crop: CropDef; beds: number[] } | null {
  const id = farm.beds[index].fixed
  if (!id || lockOf(`crop:${id}`) !== null) return null
  const crop = cropById(id)
  const beds = bedsInReach(index, 'empty').filter((i) => farm.beds[i].fixed === id)
  const n = Math.min(beds.length, Math.floor(farm.coins / Math.max(1, crop.seedCost)))
  return n > 0 ? { crop, beds: beds.slice(0, n) } : null
}

// a bed set to grow one crop carries a marker with its picture (a stake by the corner the price board used)
const markers = new Map<CropId, CanvasTexture>()
function markerTexture(crop: CropId): CanvasTexture {
  let tex = markers.get(crop)
  if (tex) return tex
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#f3ead8'
  g.strokeStyle = '#3b2a1c'
  g.lineWidth = 8
  g.beginPath()
  g.roundRect(6, 6, 116, 116, 22)
  g.fill()
  g.stroke()
  tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  const img = new Image()
  img.onload = () => {
    g.drawImage(img, 18, 18, 92, 92)
    tex!.needsUpdate = true
  }
  img.src = iconUrl(crop)
  markers.set(crop, tex)
  return tex
}

/** What harvesting these beds brings in: the first bed's crop and how many of it, then any other crop among them. */
function harvestOf(beds: number[]) {
  const got = new Map<string, number>()
  for (const i of beds) {
    const crop = farm.beds[i].crop
    if (crop) got.set(crop, (got.get(crop) ?? 0) + bedYield(i))
  }
  const [first, ...rest] = [...got].map(([item, count]) => ({ item, count }))
  return { ...first, ...(rest.length ? { also: rest } : {}) }
}

const DRY = new Color('#ffffff')
const WET = new Color('#7d6e66')

function Bed({ index }: { index: number }) {
  const def = BEDS[index]
  useFarm((s) => s.rev)
  const bed = farm.beds[index]
  // where it stands (its body and its offers), and where it is drawn: where the edit mode drags it, if it is
  const spot = useFarm(() => farm.layout.beds[index])
  const dragged = useEdit((s) => (s.drag?.id === `bed-${index}` ? s.drag.at : null))
  const shown = dragged ?? spot
  const soilTex = useMemo(() => surface('soil', BED.w / 0.55, BED.d / 0.55), [])
  const soil = useRef<MeshStandardMaterial>(null)
  const icon = useRef<Sprite>(null)
  const frame = useRef<Group>(null)
  // a staked plot carries a price board; a piece of land to buy has one board, on its first plot
  const lead = def.expansion ? BEDS.find((b) => b.expansion === def.expansion)!.index === index : true
  // (not open yet at the farm's level: the level it opens at for the price)
  const lock = plotLock(index)
  const sign = useMemo(() => {
    const price = lock !== null ? `LEVEL ${lock}` : `${coinSum(priceOf(index))} coins`
    if (def.expansion) return lead ? signTexture(['EXPAND', price], 512, 256, '#2f3a2c', '#f3ead8') : null
    return def.price ? signTexture(['NEW BED', price], 512, 256) : null
  }, [def.expansion, def.price, lead, lock, index])
  const openPanel = useHome((s) => s.openPanel)
  const showToast = useHome((s) => s.showToast)
  const geo = bedGeometries()
  const wood = material('veneer')

  useFrame((state, dt) => {
    // put down (dropped, turned): it settles into the ground with a small bounce (src/fx/react.ts)
    const g = frame.current
    if (g) {
      const r = reaction('thing', `bed-${index}`)
      if (r) g.scale.set(r.xz, r.y, r.xz)
      else if (g.scale.x !== 1 || g.scale.y !== 1) g.scale.setScalar(1)
    }
    const m = soil.current
    if (m) {
      const wet = farm.sprinkler || (bed.crop !== null && bed.water > 0) ? 1 : 0
      const k = 1 - Math.exp(-dt * 2)
      m.userData.wet = (m.userData.wet ?? 0) + (wet - (m.userData.wet ?? 0)) * k
      m.color.copy(DRY).lerp(WET, m.userData.wet)
      m.roughness = 1 - m.userData.wet * 0.3
    }
    const s = icon.current
    if (s) {
      const stage = bedStage(index)
      const show = stage === 'thirsty' || stage === 'ripe'
      s.visible = show
      if (show) {
        const tex = bedIcons()[stage === 'thirsty' ? 'water' : 'ripe']
        if (s.material.map !== tex) {
          s.material.map = tex
          s.material.needsUpdate = true
        }
        s.position.y = 1.05 + Math.sin(state.clock.elapsedTime * 2.4 + index) * 0.04
      }
    }
  })

  useInteractable({
    id: `farm-bed-${index}`,
    position: [spot.x, 0.5, spot.z],
    aim: [spot.x, 0.42, spot.z],
    // reach is measured from the frame's edge: a long bed is as near from its end as from its side (turned a quarter,
    // its length runs along z)
    box: spot.rot % 2 ? { x: BED_BOX.z, z: BED_BOX.x } : BED_BOX,
    radius: BED_REACH,
    // a plot to build or a field to buy offers nothing on the button: only its price tag, on the plot you look at
    enabled: () => !forSale(index),
    hint: () => (bedStage(index) === 'empty' && !noSeeds(index) ? '1–9 seeds' : undefined),
    // with no coins for any seeds: what is missing, as pictures (the coin and how many the cheapest seeds cost)
    needs: () => (noSeeds(index) ? [{ item: 'coin', count: cheapestSeeds() }] : null),
    // watering or harvesting here does every like bed in reach: the same press from any of them (planting already
    // reads the same from each: "Plant seeds", "Plant lettuces in 2 beds")
    same: () => {
      const stage = bedStage(index)
      if (stage !== 'thirsty' && stage !== 'ripe') return undefined
      const beds = bedsInReach(index, stage).sort((a, b) => a - b)
      return `beds:${stage}:${beds.join(',')}`
    },
    // ripe, and the silo has room for it (a harvest cannot half stay in its bed: one that does not fit waits)
    ready: () => (harvestFits(index) ? { item: farm.beds[index].crop!, count: bedYield(index) } : null),
    // nothing ready anywhere: a dry bed, or an empty one there are coins to sow
    idle: () => {
      const stage = bedStage(index)
      if (stage === 'thirsty') return { kind: 'water', item: 'dry-beds', name: 'Dry beds' }
      return stage === 'empty' && !noSeeds(index) ? { kind: 'sow', item: 'empty-beds', name: 'Beds to sow' } : null
    },
    label: () => {
      const b = farm.beds[index]
      const stage = bedStage(index)
      if (forSale(index)) return priceLabel(index)
      if (stage === 'empty') {
        if (noSeeds(index)) return `Seeds from ${coinSum(cheapestSeeds())} coins`
        const r = fixedPlanting(index)
        if (!r) return 'Plant seeds'
        const cost = r.crop.seedCost * r.beds.length
        return `Plant ${r.crop.plural}${r.beds.length > 1 ? ` in ${r.beds.length} beds` : ''} · ${cost} ${cost === 1 ? 'coin' : 'coins'}`
      }
      const crop = cropById(b.crop!)
      if (stage === 'ripe' && !harvestFits(index)) return `${room('silo') ? 'No room in the silo' : 'Silo full'} · ${count(crop.id, bedYield(index))} waiting`
      if (stage === 'thirsty' || stage === 'ripe') {
        const n = bedsInReach(index, stage).length
        if (n > 1) return `${stage === 'ripe' ? 'Harvest' : 'Water'} ${n} beds`
        return stage === 'ripe' ? `Harvest ${count(crop.id, bedYield(index))}` : `Water the ${crop.plural}`
      }
      return `${crop.plural[0].toUpperCase()}${crop.plural.slice(1)} · ${readyWords((crop.growSeconds - b.growth) / eventSpeed('crops'))}`
    },
    // the prompt's pictures and numbers: what the press does to every bed in reach, or (growing) how long
    icon: () => {
      const stage = bedStage(index)
      const crop = farm.beds[index].crop
      if (stage === 'empty') {
        if (noSeeds(index)) return { verb: 'wait', art: 'seedling' }
        const r = fixedPlanting(index)
        return r ? { verb: 'plant', item: r.crop.id, count: r.beds.length, coins: r.crop.seedCost * r.beds.length } : { verb: 'plant' }
      }
      if (stage === 'thirsty') return { verb: 'water', item: crop!, count: bedsInReach(index, 'thirsty').length }
      if (stage === 'ripe') return harvestFits(index) ? { verb: 'pick', ...harvestOf(bedsInReach(index, 'ripe')) } : { verb: 'wait', item: crop!, count: bedYield(index), full: 'silo' }
      return { verb: 'wait', item: crop!, count: bedYield(index), seconds: Math.max(0, Math.ceil((cropById(crop!).growSeconds - farm.beds[index].growth) / eventSpeed('crops'))) }
    },
    run: () => {
      const stage = bedStage(index)
      const { pan, near } = placeSound(spot.x, spot.z)
      if (forSale(index)) return // (never on offer: its price tag asks)
      if (stage === 'empty') {
        // a bed set to grow one crop: its seeds, in every empty bed within reach set the same; otherwise the packets
        const r = fixedPlanting(index)
        if (!r) openPanel({ kind: 'seeds', bed: index })
        else if (plantBeds(r.beds, r.crop.id)) {
          playGesture('interact')
          farmSound('plant', pan, near, undefined, { times: r.beds.length })
        }
      } else if (stage === 'thirsty') {
        const beds = bedsInReach(index, 'thirsty')
        waterBeds(beds)
        playGesture('interact')
        farmSound('water', pan, near, undefined, { times: beds.length })
        for (const i of beds) farmFx('water', bedSpot(i).x, BED.h + 0.03, bedSpot(i).z)
      } else if (stage === 'ripe') {
        const beds = bedsInReach(index, 'ripe')
        if (!beds.length) return
        const crops = beds.map((i) => farm.beds[i].crop ?? undefined)
        harvestBeds(beds)
        playGesture('interact')
        farmSound('harvest', pan, near, undefined, { times: beds.length })
        beds.forEach((i, k) => farmFx('harvest', bedSpot(i).x, BED.h + 0.12, bedSpot(i).z, { good: crops[k] }))
      } else {
        const b = farm.beds[index]
        const crop = cropById(b.crop!)
        const left = (crop.growSeconds - b.growth) / eventSpeed('crops')
        showToast(`${Math.round(bedProgress(index) * 100)}% grown · ${left >= 3600 ? `${span(left)} to go, ${readyWords(left)}` : `${clock(left)} to go`}`)
      }
    },
    // looked at: a plot to build or a field to buy carries its price tag (it opens a card that asks, with the price
    // and a Build button), a built bed a gear for what it always grows
    tag: () => {
      const at = { x: spot.x, y: BED.h + 0.25, z: spot.z }
      const open = () => openPanel({ kind: forSale(index) ? 'build' : 'bed', bed: index })
      // (the gear waits for a new farm's first steps to end: src/farm/reveal.ts)
      if (!forSale(index)) return shows('gear') ? { kind: 'gear', label: 'What this bed grows', at, open } : null
      // not open yet at the farm's level: the level it opens at instead of its price (the card says so too)
      const lock = plotLock(index)
      return lock !== null ? { kind: 'price', label: priceLabel(index), locked: lock, at, open } : { kind: 'price', label: priceLabel(index), price: priceOf(index), at, open }
    },
  })

  const { w, d, h } = BED
  return (
    <>
      {/* its body where it stands (made again when it is moved; not while it is only dragged) */}
      {bed.built && (
        <RigidBody key={`${spot.x}|${spot.z}|${spot.rot}`} type="fixed" colliders={false} position={[spot.x, 0, spot.z]} rotation={[0, turnOf(spot), 0]}>
          <CuboidCollider args={[w / 2 + 0.06, h / 2, d / 2 + 0.06]} position={[0, h / 2, 0]} />
        </RigidBody>
      )}
      <group ref={frame} name={`bed-${index}`} position={[shown.x, 0, shown.z]} rotation-y={turnOf(shown)}>
        {bed.built ? (
          <>
            <mesh geometry={geo.frame} castShadow receiveShadow>
              <meshStandardMaterial color={WOOD} map={wood.map} normalMap={wood.normalMap} roughnessMap={wood.roughnessMap} roughness={0.85} />
            </mesh>
            <mesh position={[0, (h - 0.05) / 2, 0]} receiveShadow>
              <boxGeometry args={[w, h - 0.05, d]} />
              <meshStandardMaterial ref={soil} map={soilTex.map} normalMap={soilTex.normalMap} roughnessMap={soilTex.roughnessMap} normalScale={[1.4, 1.4]} roughness={1} />
            </mesh>
          </>
        ) : (
          <>
            {/* a plot marked out with stakes and string, waiting to be built */}
            <mesh geometry={geo.plot} castShadow>
              <meshStandardMaterial color="#c9ad86" roughness={0.9} />
            </mesh>
            {sign && (
              <>
                <B size={[0.05, 0.8, 0.05]} position={[-def.side * (w / 2 - 0.25), 0.4, -d / 2 - 0.08]} color={WOOD_DARK} radius={0.006} />
                <mesh position={[-def.side * (w / 2 - 0.25), 0.72, -d / 2 - 0.05]} rotation={[0, 0, 0]}>
                  <boxGeometry args={[0.5, 0.25, 0.02]} />
                  <meshStandardMaterial map={sign} roughness={0.85} />
                </mesh>
              </>
            )}
          </>
        )}
        <sprite ref={icon} position={[0, 1.05, 0]} scale={[0.26, 0.26, 1]} visible={false}>
          <spriteMaterial transparent depthWrite={false} />
        </sprite>
        {bed.built && bed.fixed && (
          <group position={[-def.side * (w / 2 - 0.25), 0, -d / 2 - 0.08]}>
            <B size={[0.035, 0.5, 0.035]} position={[0, 0.25, 0]} color={WOOD_DARK} radius={0.005} />
            <sprite position={[0, 0.6, 0]} scale={[0.24, 0.24, 1]}>
              <spriteMaterial map={markerTexture(bed.fixed)} transparent={false} alphaTest={0.5} />
            </sprite>
          </group>
        )}
      </group>
    </>
  )
}

// ───────────────────────────── the shop ─────────────────────────────

function ShopDoor() {
  const openPanel = useHome((s) => s.openPanel)
  useInteractable({
    id: 'farm-shop',
    position: [SHED.x + 1.15, 1.0, SHED.z],
    aim: [SHED.x + 0.92, 1.25, SHED.z],
    radius: 2.3,
    label: 'Farm shop',
    icon: { verb: 'shop' },
    run: () => openPanel({ kind: 'shop' }),
  })
  return null
}

// ───────────────────────────── the yard's furniture ─────────────────────────────

function Structures() {
  const shopSign = useMemo(() => signTexture(['FARM SHOP'], 512, 160, '#2f3a2c', '#f3ead8'), [])
  const standSign = useMemo(() => signTexture(['FRESH', 'from the garden'], 512, 256, '#2b2f2a', '#f6efe0'), [])
  const pathLen = GARDEN.maxZ - 0.1 - 7.6
  const cross = GATE.x + 0.7 - PATH_X
  const gravelMat = (rx: number, ry: number) => {
    const t = surface('gravel', rx, ry)
    return <meshStandardMaterial map={t.map} normalMap={t.normalMap} roughness={1} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
  }
  const shed = { x: SHED.x, z: SHED.z, w: 1.8, d: 1.4, h: 2.0 }
  return (
    <group name="farm-structures">
      {/* gravel: down the middle of the beds from the door, and along the fence to the gate */}
      <mesh rotation-x={-Math.PI / 2} position={[PATH_X, -0.012, 7.6 + pathLen / 2]} receiveShadow>
        <planeGeometry args={[1.25, pathLen]} />
        {gravelMat(1.25 / 1.6, pathLen / 1.6)}
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[PATH_X + 0.625 + (cross - 0.625) / 2, -0.011, 12.45]} receiveShadow>
        <planeGeometry args={[cross - 0.625, 0.85]} />
        {gravelMat((cross - 0.625) / 1.6, 0.85 / 1.6)}
      </mesh>
      {/* stepping stones across the lawn to the lemon tree and the shed */}
      {[
        [-3.95, 10.25],
        [-4.75, 10.75],
        [-5.55, 11.25],
        [-6.75, 11.35],
        [-7.55, 11.15],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, -0.004, z]} rotation={[0, i * 1.3, 0]} receiveShadow>
          <cylinderGeometry args={[0.27 + (i % 2) * 0.04, 0.29, 0.04, 7]} />
          <meshStandardMaterial color="#b5afa4" roughness={0.9} />
        </mesh>
      ))}

      {/* the shed (farm shop): plank walls, a door facing the beds, a sloping roof */}
      <group position={[shed.x, 0, shed.z]}>
        <B size={[shed.w, 0.08, shed.d]} position={[0, 0.04, 0]} color={WOOD_DARK} mat="veneer" tile={0.9} radius={0.01} />
        <B size={[shed.w, shed.h, 0.06]} position={[0, shed.h / 2, -shed.d / 2]} color="#7a5a3c" mat="veneer" tile={0.9} radius={0.01} />
        <B size={[shed.w, shed.h, 0.06]} position={[0, shed.h / 2, shed.d / 2]} color="#7a5a3c" mat="veneer" tile={0.9} radius={0.01} />
        <B size={[0.06, shed.h, shed.d]} position={[-shed.w / 2, shed.h / 2, 0]} color="#7a5a3c" mat="veneer" tile={0.9} radius={0.01} />
        <B size={[0.06, shed.h, 0.35]} position={[shed.w / 2, shed.h / 2, -shed.d / 2 + 0.175]} color="#7a5a3c" mat="veneer" tile={0.9} radius={0.01} />
        <B size={[0.06, shed.h, 0.35]} position={[shed.w / 2, shed.h / 2, shed.d / 2 - 0.175]} color="#7a5a3c" mat="veneer" tile={0.9} radius={0.01} />
        <B size={[0.06, 0.2, 0.7]} position={[shed.w / 2, shed.h - 0.1, 0]} color="#7a5a3c" mat="veneer" tile={0.9} radius={0.01} />
        {/* the door, ajar */}
        <B size={[0.04, 1.75, 0.68]} position={[shed.w / 2 + 0.2, 0.9, -0.22]} rotation={[0, 0.55, 0]} color="#4f6a4a" mat="paint" tile={0.8} radius={0.01} />
        <B size={[0.05, 0.05, 0.05]} position={[shed.w / 2 + 0.36, 0.95, -0.52]} color="#c9ccce" metalness={0.8} roughness={0.3} radius={0.01} />
        {/* inside: a shelf with seed packets and pots */}
        <B size={[0.35, 0.03, 1.2]} position={[-shed.w / 2 + 0.22, 1.1, 0]} color={WOOD} radius={0.004} />
        {[-0.4, -0.15, 0.1, 0.35].map((z, i) => (
          <B key={z} size={[0.04, 0.16, 0.11]} position={[-shed.w / 2 + 0.2, 1.2, z]} color={['#d8342a', '#e8792a', '#7cb84a', '#f0cf4a'][i]} radius={0.004} />
        ))}
        <B size={[shed.w + 0.3, 0.06, shed.d + 0.36]} position={[0, shed.h + 0.1, 0]} rotation={[0, 0, 0.16]} color="#3b3f42" roughness={0.6} radius={0.01} />
        <mesh position={[shed.w / 2 + 0.035, shed.h + 0.03, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[1.0, 0.31]} />
          <meshStandardMaterial map={shopSign} roughness={0.8} />
        </mesh>
        {/* a rain barrel and a watering can */}
        <mesh position={[0.95, 0.42, -1.05]} castShadow receiveShadow>
          <cylinderGeometry args={[0.28, 0.25, 0.84, 18]} />
          <meshStandardMaterial color="#4a6f8a" roughness={0.55} />
        </mesh>
        <mesh position={[0.95, 0.85, -1.05]}>
          <cylinderGeometry args={[0.25, 0.25, 0.02, 18]} />
          <meshStandardMaterial color="#26394a" roughness={0.2} metalness={0.2} />
        </mesh>
        <group position={[1.4, 0, -0.75]} rotation={[0, -0.6, 0]}>
          <mesh position={[0, 0.14, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.11, 0.26, 14]} />
            <meshStandardMaterial color="#3f8a5a" roughness={0.45} metalness={0.3} />
          </mesh>
          <mesh position={[0.17, 0.2, 0]} rotation={[0, 0, -0.9]}>
            <cylinderGeometry args={[0.018, 0.022, 0.32, 8]} />
            <meshStandardMaterial color="#3f8a5a" roughness={0.45} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.08, 0.012, 6, 14, Math.PI]} />
            <meshStandardMaterial color="#3f8a5a" roughness={0.45} metalness={0.3} />
          </mesh>
        </group>
      </group>

      {/* the farm stand by the gate: a table of crates under a striped awning */}
      <group position={[STAND.x, 0, STAND.z]}>
        <B size={[1.3, 0.05, 0.55]} position={[0, 0.82, 0]} color={WOOD} mat="veneer" tile={0.9} radius={0.008} />
        {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <B key={`${sx}${sz}`} size={[0.05, 0.82, 0.05]} position={[sx * 0.6, 0.41, sz * 0.23]} color={WOOD_DARK} radius={0.006} />))}
        {[-1, 1].map((sx) => (
          <B key={`post${sx}`} size={[0.05, 1.9, 0.05]} position={[sx * 0.62, 0.95, -0.3]} color={WOOD_DARK} radius={0.006} />
        ))}
        <B size={[1.45, 0.03, 0.75]} position={[0, 1.88, -0.02]} rotation={[-0.22, 0, 0]} color="#e9e2d2" mat="fabric" tile={0.5} radius={0.005} />
        {[-0.48, -0.16, 0.16, 0.48].map((x, i) => (
          <B key={`stripe${x}`} size={[0.16, 0.035, 0.76]} position={[x, 1.885, -0.02]} rotation={[-0.22, 0, 0]} color={i % 2 ? '#c94f3d' : '#e9e2d2'} radius={0.004} />
        ))}
        {[-0.36, 0.36].map((x, i) => (
          <group key={x} position={[x, 0.845, 0]}>
            <B size={[0.5, 0.16, 0.36]} position={[0, 0.08, 0]} color="#a87b4f" mat="veneer" tile={0.6} radius={0.006} />
            {Array.from({ length: 6 }, (_, k) => (
              <mesh key={k} position={[((k % 3) - 1) * 0.13, 0.19, (Math.floor(k / 3) - 0.5) * 0.13]}>
                <sphereGeometry args={[0.055, 8, 6]} />
                <meshStandardMaterial color={i ? '#d8342a' : '#f2d43a'} roughness={0.45} />
              </mesh>
            ))}
          </group>
        ))}
        <mesh position={[0, 0.5, -0.29]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.6, 0.3]} />
          <meshStandardMaterial map={standSign} roughness={0.9} />
        </mesh>
      </group>

      {/* the gate in the south fence: two posts and a slatted leaf */}
      <group position={[GATE.x, 0, GARDEN.maxZ]}>
        {[-1, 1].map((s) => (
          <B key={s} size={[0.12, 1.35, 0.12]} position={[s * (GATE.width / 2), 0.675, 0]} color={WOOD_DARK} mat="veneer" tile={0.9} radius={0.01} />
        ))}
        {/* the leaf: merged with the yard while shut, drawn on its own while it swings (GardenGate.tsx) */}
        <GateLeaf />
      </group>
    </group>
  )
}

/** The yard's furniture, merged into a few draws; the gate's leaf is taken out of the merge while it swings. */
function Yard() {
  const exclude = useGateExclude()
  const structures = useMemo(() => <Structures />, [])
  return <StaticBatch exclude={exclude}>{structures}</StaticBatch>
}

/** What is solid in the yard and never moves: the shed and the stand (the shrubs are the ground's, the boundary the
 *  land's, the runs, pastures and trees the places', see Ground.tsx, Land.tsx and Places.tsx). */
function Colliders() {
  return (
    <RigidBody type="fixed" colliders={false}>
      {/* shed and rain barrel */}
      <CuboidCollider args={[0.95, 1.05, 0.75]} position={[SHED.x, 1.05, SHED.z]} />
      <CylinderCollider args={[0.45, 0.3]} position={[SHED.x + 0.95, 0.45, SHED.z - 1.05]} />
      {/* the farm stand */}
      <CuboidCollider args={[0.68, 0.45, 0.32]} position={[STAND.x, 0.45, STAND.z]} />
    </RigidBody>
  )
}

/** Advances the farm on the wall clock (growth keeps up even if rendering paused for a while). On both maps: the farm
 *  goes on while you are in the house (src/scene/Experience.tsx mounts it beside the map). */
export function FarmClock() {
  const last = useRef(performance.now())
  useEffect(() => {
    debugSet('farm', {
      state: farm,
      useFarm,
      tick,
      cameBack,
      awaySummary,
      // a spec that held this page still while it used one of its own (tests/e2e/helpers.ts) lets it go with this: the
      // minutes it stood are not time away, so no welcome back opens over the next test
      heldTillNow: () => {
        last.current = performance.now()
      },
      reset: resetFarm,
      spawnVisitor,
      plant,
      water,
      harvest,
      bedStage,
      fixBed,
      herd,
      flock,
      buy,
      // the producers and the machines (src/farm/data.ts: PRODUCERS, MACHINES; each machine's queue: __home.machines)
      collect,
      addJob,
      collectMachine,
      machineStage,
      // the names the tests have always used, on top of them
      milkCow: (i: number) => collect('cows', i),
      shear: (i: number) => collect('sheep', i),
      millStage: () => machineStage('mill'),
      ovenStage: () => ({ idle: 'idle', working: 'baking', done: 'done' })[machineStage('oven')],
      loomStage: () => machineStage('loom'),
      waiting,
      inLine,
      acceptOffer,
      declineOffer,
      sellAll,
      placesInLine,
      arrivalSeconds,
      saveFarm,
      // the layout: moving whole places, buying land (see layout.ts and the edit mode)
      movePlace,
      sendHome,
      buyLand,
      canPlace: (id: PlaceId, p: Placement) => canPlace(farm.layout, id, p),
      canPlaceThing: (t: Thing, p: Placement) => canPlaceThing(farm.layout, t, p),
      // the beds where they stand, and the decoration and fruit plants of the edit mode's shop (src/farm/decor.ts)
      moveBed,
      sendBedHome,
      bedSpot,
      buyDecor,
      placeDecor,
      moveDecor,
      storeDecor,
      decorPrice,
      decorOwned,
      shopView,
      freeDecorSpot,
      // the machines bought in the shop's Machines tab (src/farm/state/machines.ts: MACHINES' `price`)
      buyMachine,
      machineOwned,
      machineShopView,
      plantOf,
      glowLevel,
      footprint,
      boundary: () => boundary(farm.layout),
      places: PLACES,
      parcels: PARCELS,
      edit: { useEdit, dragTo, drop, turn, camera: editCamera },
      // the silo and the barn, the order board and the tractor (src/farm/data.ts: STORES, ORDERS, TRACTOR)
      upgradeStore,
      nextStoreLevel,
      used,
      capacity,
      room,
      storeLevel,
      fillOrder,
      sendOrder,
      declineOrder,
      buyOffice,
      orderAt,
      setRandom,
      gateX,
      // levels, the supermarket, the contractor and the day (src/farm/xp.ts, market.ts, contractor.ts, day.ts)
      gainXp,
      xpNow,
      claimLevel,
      xpEventCount,
      // the level's gifts (src/farm/gifts.ts)
      openGifts,
      giftsWaiting,
      readyOnFarm,
      // what each level opens (src/farm/unlocks.ts): the tests' switch (true: everything open, as on a ?debug page;
      // false: locked by the level, as in play), a thing's lock, what a level opens
      unlocks: { all: unlockAll, lockOf, opensOn },
      // a new farm's first steps (src/farm/firstSteps.ts): the step shown now, the tests' switch (true: quiet, as on a
      // ?debug page; false: running), the skip, and the record
      steps: { now: stepNow, quiet: quietSteps, skip: skipSteps, record: () => farm.firstSteps },
      // the daily gift (src/farm/daily.ts): its card's view, the claim, whether it waits or opens by itself, the tests'
      // way to put it out of the way, and the day's clock (a moment in ms; null: the device's own)
      daily: {
        now: dailyNow,
        claim: claimDaily,
        waiting: dailyWaiting,
        due: dailyDue,
        quiet: quietDaily,
        day: calendarDay,
        clock: (ms: number | null) => setDailyClock(ms === null ? null : () => ms),
      },
      // the wardrobe (src/farm/outfit.ts)
      wearGarment,
      sawWardrobe,
      sellToManager,
      sellAllToManager,
      buyMarket,
      ladderOpen,
      buyLadder,
      // the animals' tools (plans/animal-tools.md): a tool's panel as it sees the farm, a tap of it, whose is owned
      tools: { view: toolView, take: toolTake, owned: toolOwned },
      fillPlace,
      restockPlaces,
      emptyPlace,
      setPlacePrice,
      // running the shop in few presses, and its late upgrades (a place's fill, the assistant)
      setPlaceGood,
      stockShelves,
      stockShort,
      fillFree,
      freePlan,
      placesNow,
      holdsNow,
      takeTill,
      shoppersNow,
      managerNow,
      clerkNow,
      contractorHere,
      contractorNow,
      contractorOffers,
      sellToContractor,
      buyFromContractor,
      dayNow,
      setHour,
      freezeDay,
      marketFill,
      // the estate office, the house and the car (src/farm/Estate.tsx, src/farm/car)
      estateOpen,
      agentHere,
      estateAgentNow,
      buyApartment,
      driveTo,
    })
    // the machines' queues, as their panel sees and works them (src/farm/machineView.ts), and their levels
    debugSet('machines', {
      view: machineView,
      actions: machineActions,
      level: machineLevelOf,
      stage: machineStage,
      secondsLeft: machineSecondsLeft,
      add: addJob,
      remove: removeJob,
      move: moveJob,
      collect: collectMachine,
      buySlot,
    })
  }, [])
  useFrame(() => {
    const now = performance.now()
    const dt = (now - last.current) / 1000
    last.current = now
    // a long gap between frames is time away (another app, the phone locked: no frames while the page is hidden): the
    // farm goes on for it as it does for a page closed, and the game tells what happened
    if (dt > AWAY_GAP) cameBack(dt)
    else tick(dt)
  })
  return null
}

/** Longer than this between two frames (s), the page was hidden: time away, not a slow frame. */
const AWAY_GAP = 30

/** The kitchen garden in the south yard (see src/farm/data.ts for what grows and where things stand). */
/** On a keyboard, with an empty bed in front of you: 1–9 plant that crop (the seed packets' order) in every empty
 *  bed within reach (but those set to grow something else), straight away. */
function SeedKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || !/^[1-9]$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return
      const s = useHome.getState()
      if (busy(s)) return
      const m = /^farm-bed-(\d+)$/.exec(s.nearby?.id ?? '')
      if (!m) return
      const index = Number(m[1])
      const crop = CROPS[Number(e.key) - 1]
      if (!crop || bedStage(index) !== 'empty') return
      const beds = bedsForSeeds(index, crop.id, playerState.position.x, playerState.position.z)
      if (plantBeds(beds, crop.id)) {
        const at = bedSpot(index)
        const { pan, near } = placeSound(at.x, at.z)
        playGesture('interact')
        farmSound('plant', pan, near, undefined, { times: beds.length })
      } else useHome.getState().showToast(`${crop.plural[0].toUpperCase()}${crop.plural.slice(1)} seeds cost ${coinSum(crop.seedCost)} coins — you have ${farm.coins}`)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return null
}

/** `?debug&stress=N`: N times the farm's most, drawn in place to measure with (src/debug/Stress.tsx); a chunk of its own,
 *  fetched only then. */
const stressK = Number(debugFlag('stress') ?? 0)
const Stress = stressK > 0 ? lazy(() => import('../debug/Stress')) : null

export function Garden() {
  return (
    // the outside, for the drawing pass (src/lib/visibility): seen from the house only through its windows and doors
    <group name="farm" userData={{ cell: 'outside' }}>
      {Stress && (
        <Suspense fallback={null}>
          <Stress k={stressK} />
        </Suspense>
      )}
      <SeedKeys />
      <Yard />
      <Colliders />
      <Land />
      <Places />
      <ToolStands />
      {BEDS.map((b) => (
        <Bed key={b.index} index={b.index} />
      ))}
      <ShopDoor />
      <Plants />
      {/* a card over each bed near you: the crop, its time and how far it has grown */}
      <BedCards />
      <Decor />
      <Chickens />
      <Cows />
      <Sheep />
      <Workshop />
      <Visitors />
      <OrderYard />
      <GardenGate />
      <Market />
      <Estate />
      <Park />
      <Stroll />
      <Gates />
      <Dealer />
      <Car place="farm" />
      {/* the buyers and the man on the tractor saying a word now and then (src/talk) */}
      <FarmTalk />
    </group>
  )
}
