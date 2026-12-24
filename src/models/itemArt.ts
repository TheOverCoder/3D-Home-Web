import {
  Box3,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  NeutralToneMapping,
  PerspectiveCamera,
  PMREMGenerator,
  Quaternion,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Object3D,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Garment } from '../farm/outfit'
import { TOOLS, TOOL_KINDS, type ToolKind } from '../farm/data'
import { SKIN_STYLES, type SkinStyle } from '../farm/skins'
import type { PictureId } from '../farm/icons'
import { DECOR_KINDS, FRUIT, FRUIT_KINDS, type FruitKind, type ShopKind } from '../farm/decor'
import { CROP_MODELS, DECOR_MODELS, GOOD_MODELS } from '../content/models'
import type { ContentModel, PictureView } from '../content/types'
import { decorModel, fruitParts, fruitPlantModel, fruitSpots, putFruit } from '../farm/decorModels'
import { sculptMaterial, type SculptMaterialOptions } from '../lib/sculpt'
import { barnModel, siloModel } from './buildings'
import { cropParts } from './crops'
import { putEgg } from './plants'
import { nestSpots, toolModel } from './tools'
import { GOODS } from './goods'
import { CLOTH, HAT, PERSON, personGeometries } from './person'
import { structureParts, type Structure } from './structures'

// The pictures of the farm's goods, drawn from their models (src/models/goods.ts) in one still studio: soft light
// from above, a warm key from the upper left, a cool rim from behind, a room's reflections on the glossy ones, a
// view from the front left and a little above. Each is cropped to fill its square (the interface puts the same
// soft shadow under it as under every picture: .art in styles.css). `scripts/render-item-art.mjs` draws them all
// (open the site with ?items to see them) and saves them as WebP files in src/assets/items, which
// src/farm/icons.ts serves. The silo and the barn are drawn the same way (their chips at the top, their panels).

/** The content's folders' own views (src/content), those that say one. */
const viewsOf = (models: Record<string, ContentModel>) => Object.fromEntries(Object.entries(models).flatMap(([id, m]) => (m.view ? [[id, m.view]] : []))) as Record<string, PictureView>

/** How each good is seen (from the front left and a little above, unless said here). */
const VIEWS: Partial<Record<PictureId, PictureView>> = {
  lettuce: { el: 30 },
  tomato: { el: 22 },
  wheat: { el: 10 },
  sugarcane: { el: 18 },
  milk: { el: 16 },
  sugar: { el: 34 },
  flour: { el: 22 },
  cornmeal: { el: 22 },
  cloth: { el: 30 },
  lemon_cake: { el: 30 },
  strawberry_cake: { el: 30 },
  carrot_cake: { el: 30 },
  pumpkin_pie: { el: 44 },
  brick: { el: 28 },
  plank: { el: 30 },
  nail: { el: 40 },
  iron: { el: 30 },
  bolt: { el: 14 },
  log: { el: 22 },
  silo: { el: 12 },
  barn: { az: -38, el: 14 },
  ...viewsOf(GOOD_MODELS),
  ...viewsOf(CROP_MODELS),
}

/** Every picture drawn from a model: the goods (src/models/goods.ts), the silo and the barn. */
const MODELS: Record<PictureId, () => Structure> = { ...GOODS, silo: siloModel, barn: barnModel }

export const ITEM_IDS = Object.keys(MODELS) as PictureId[]

let studio: { renderer: WebGLRenderer; scene: Scene; camera: PerspectiveCamera } | null = null

function getStudio(px: number) {
  if (!studio) {
    const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.setClearColor(0x000000, 0)
    renderer.outputColorSpace = SRGBColorSpace
    // the neutral curve keeps the colours as painted (a strawberry stays strawberry red, a lemon lemon yellow)
    renderer.toneMapping = NeutralToneMapping
    renderer.toneMappingExposure = 1
    const scene = new Scene()
    scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
    scene.environmentIntensity = 0.45
    scene.add(new HemisphereLight(0xfff6e6, 0x8a6a4a, 1.0))
    const key = new DirectionalLight(0xfff1dc, 2.4)
    key.position.set(-1.2, 2.4, 1.6)
    const rim = new DirectionalLight(0xd6e6ff, 1.4)
    rim.position.set(1.5, 1.0, -1.8)
    scene.add(key, rim)
    studio = { renderer, scene, camera: new PerspectiveCamera(24, 1, 0.01, 50) }
  }
  studio.renderer.setSize(px, px, false)
  return studio
}

/** One good's picture, `size` pixels square, as a WebP data URL: drawn at three times the size, cropped to the
 *  thing itself and scaled down into the square with a little room round it. */
export function renderItemArt(id: PictureId, size = 256): string {
  const item = structureParts(MODELS[id](), `item-${id}`)
  const url = shoot(item.group, VIEWS[id] ?? {}, size)
  item.dispose()
  return url
}

/** How each kind of the farm's shop is seen (src/farm/decor.ts): from the front left, a little above; the flat ones
 *  from higher up, a fence, a hedge and the string lights more from the front. */
const SHOP_VIEWS: Partial<Record<ShopKind, PictureView>> = {
  path: { el: 55 },
  stones: { el: 55 },
  flowers: { el: 40 },
  fence: { az: -22, el: 16 },
  festoon: { az: -20, el: 12 },
  hedge: { az: -22, el: 18 },
  bench: { az: -30, el: 18 },
  ...viewsOf(DECOR_MODELS),
}

/** The kinds of the farm's shop with a picture of their own (drawn from their models). */
export const SHOP_ART_KINDS: ShopKind[] = [...DECOR_KINDS, ...FRUIT_KINDS]

/** A kind of the farm's shop as a picture (its card in the edit mode's shop), `size` pixels square: drawn from its model
 *  as the goods are. `scripts/render-item-art.mjs` saves them in src/assets/decor, which src/farm/icons.ts serves. */
export function renderShopArt(kind: ShopKind, size = 192): string {
  const plant = !(DECOR_KINDS as string[]).includes(kind)
  const model = plant ? fruitPlantModel(kind as FruitKind) : decorModel(kind as (typeof DECOR_KINDS)[number])
  const item = structureParts(model, `shop-${kind}`)
  // a fruit tree or bush hung with its fruit, as it is when ripe
  const fruit = plant ? fruitParts(16) : null
  if (fruit) {
    const f = FRUIT[kind as FruitKind].fruit
    fruit.begin()
    fruitSpots(kind as FruitKind, 8).forEach(([x, y, z], k) => {
      fruit.at(0, 0, 0)
      putFruit(fruit, f, x, y, z, k)
    })
    fruit.end()
    item.group.add(fruit.group)
  }
  const url = shoot(item.group, SHOP_VIEWS[kind] ?? {}, size)
  fruit?.dispose()
  item.dispose()
  return url
}

/** Every tool's skin with a picture of its own (src/farm/skins.ts): each tool in each style. */
export const SKIN_ART: [ToolKind, SkinStyle][] = TOOL_KINDS.flatMap((k) => SKIN_STYLES.map((s): [ToolKind, SkinStyle] => [k, s]))

/** A tool's skin as a picture (its card in the tool's skins shop, src/farm/SkinShop.tsx), `size` pixels square: drawn
 *  from its model as the goods are, from the front left and a little above, as it stands when there is something to
 *  take (the coop an egg in each nest, the pail its milk, the basket its wool). The coops are cut with the solid engine:
 *  draw them once it has loaded. `scripts/render-item-art.mjs` saves them in src/assets/skins (src/farm/icons.ts). */
export function renderSkinArt(kind: ToolKind, style: SkinStyle, size = 192): string {
  const look = TOOLS[kind].look
  const item = structureParts(toolModel(look, style), `skin-${kind}-${style}`)
  const eggs = look === 'nests' ? cropParts(0.5) : null
  if (eggs) {
    eggs.begin()
    nestSpots(style).forEach(([x, y, z], k) => {
      eggs.at(0, 0, 0)
      putEgg(eggs, x, y, z, k)
    })
    eggs.end()
    item.group.add(eggs.group)
  }
  const url = shoot(item.group, { az: -28, el: 16 }, size)
  eggs?.dispose()
  item.dispose()
  return url
}

/** One thing in the studio, from where `def` says, as a picture `size` pixels square (drawn at three times the size,
 *  cropped to the thing and scaled down into the square). */
function shoot(object: Object3D, def: PictureView, size: number): string {
  const S = size * 3
  const { renderer, scene, camera } = getStudio(S)
  scene.add(object)
  object.updateMatrixWorld(true)
  const box = new Box3().setFromObject(object)
  const centre = box.getCenter(new Vector3())
  const radius = box.getSize(new Vector3()).length() / 2
  const az = ((def.az ?? -30) * Math.PI) / 180
  const el = ((def.el ?? 24) * Math.PI) / 180
  const dir = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
  const dist = (radius / Math.sin((camera.fov * Math.PI) / 360)) * 1.05
  camera.position.copy(centre).addScaledVector(dir, dist)
  camera.near = dist / 20
  camera.far = dist * 4
  camera.updateProjectionMatrix()
  camera.lookAt(centre)
  renderer.render(scene, camera)
  scene.remove(object)
  return cropArt(renderer.domElement, S, size)
}

/** One piece of a person's clothes in its colour (the people engine's own part, on the kit's material). */
function worn(geometry: BufferGeometry, material: SculptMaterialOptions, colour: string, at: Matrix4) {
  const m = new InstancedMesh(geometry, sculptMaterial(material), 1)
  m.setMatrixAt(0, at)
  m.setColorAt(0, new Color(colour))
  m.computeBoundingBox()
  m.computeBoundingSphere()
  return m
}

const turned = (x: number, y: number, z: number, roll = 0) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), roll), new Vector3(1, 1, 1))

/** A garment's picture (the wardrobe, the level's card): the shirt with its sleeves held a little out, the trousers
 *  standing, a hat from the front left and above — the people engine's own models in the garment's colour.
 *  `scripts/render-item-art.mjs` saves them in src/assets/garments, which src/farm/icons.ts serves. */
export function renderGarmentArt(g: Garment, size = 160): string {
  const parts = personGeometries()
  const group = new Group()
  if (g.slot === 'shirt') {
    group.add(worn(parts.torso, CLOTH, g.colour, turned(0, 0, 0)))
    for (const side of [1, -1]) group.add(worn(parts.upperArm, CLOTH, g.colour, turned(side * PERSON.shoulder[0], PERSON.shoulder[1], 0, side * 0.42)))
  } else if (g.slot === 'trousers') {
    group.add(worn(parts.pelvis, CLOTH, g.colour, turned(0, 0, 0)))
    for (const side of [1, -1]) {
      group.add(worn(parts.thigh, CLOTH, g.colour, turned(side * PERSON.hipX, 0, 0)))
      group.add(worn(parts.shin, CLOTH, g.colour, turned(side * PERSON.hipX, PERSON.kneeY, 0)))
    }
  } else {
    const kind = g.hat === 'cap' || g.hat === 'beanie' ? g.hat : 'hat'
    group.add(worn(parts[kind], kind === 'beanie' ? CLOTH : HAT, g.colour, turned(0, 0, 0)))
  }
  const url = shoot(group, g.slot === 'hat' ? { az: -28, el: 26 } : { az: -14, el: 10 }, size)
  for (const m of group.children) (m as InstancedMesh).dispose()
  return url
}

/** A picture rendered `S` pixels square on a clear background, cropped to the thing itself and scaled into a square
 *  of `size` pixels with a little room round it, as a WebP data URL (the furniture's pictures are made the same way). */
export function cropArt(source: HTMLCanvasElement, S: number, size: number): string {
  // the thing's own bounds in the picture
  const full = document.createElement('canvas')
  full.width = full.height = S
  const f = full.getContext('2d', { willReadFrequently: true })!
  f.drawImage(source, 0, 0)
  const { data } = f.getImageData(0, 0, S, S)
  let x0 = S
  let y0 = S
  let x1 = -1
  let y1 = -1
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++)
      if (data[(y * S + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
  const out = document.createElement('canvas')
  out.width = out.height = size
  if (x1 < 0) return out.toDataURL('image/webp', 0.86)
  const w = x1 - x0 + 1
  const h = y1 - y0 + 1
  const ctx = out.getContext('2d')!
  const k = (size * 0.9) / Math.max(w, h)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(full, x0, y0, w, h, (size - w * k) / 2, (size - h * k) / 2, w * k, h * k)
  return out.toDataURL('image/webp', 0.86)
}
