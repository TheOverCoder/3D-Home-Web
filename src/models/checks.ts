import { DoubleSide } from 'three'
import { checkPieces, checkPose, ellipsoid, lathe, piecesOf, posedPieces, random, type Issue } from '../lib/sculpt'
import { MACHINES, PRODUCERS, type CropId } from '../farm/data'
import { COATS, cowParts, putCow, type CowPose } from './cow'
import { FACES, putSheep, sheepParts, type SheepPose } from './sheep'
import { chickenParts, putChicken, type ChickenPose } from './chicken'
import { HAIR_PARTS, PersonRig, personParts, type HatKind, type PersonLook } from './person'
import { CONTRACTOR_LOOK, MANAGER_LOOK, rollLook } from './look'
import { CONTENT_CROPS } from '../content/lists'
import { cropParts } from './crops'
import { GROWERS, putEgg, putLemon } from './plants'
import { coopModel, lemonSpots, lemonTreeModel, ovenModel, structurePieces, troughModel, type Structure } from './structures'
import { MAIL_FLAG, mailboxModel, partGeometry } from './structures'
import { CHEST_HINGE, CHEST_LID, chestModel } from './chest'
import { STATION_IDS, stationWhole } from './stations'
import { Parts } from '../lib/sculpt'
import { GOODS, type GoodsId } from './goods'
import { barnModel, crateModel, dairyWithDasher, kettleWithPaddle, deskModel, farmGateModel, officeModel, palletModel, siloModel } from './buildings'
import { DRIVER, putTractor, seatDriver, tractorParts } from './tractor'
import { marketFittingsParts, putMarketFittings, walkInShellModel } from './market'
import { carParts, putCar, putRollingCar, rollingCarParts } from './car'
import { estateFittingsParts, houseModel, parkingLotModel, putEstateFittings } from './estate'
import { OPENINGS, PAINTS, defaultShell, openingRange, runById, withOpening, type HomeShell } from '../home/shell'
import { AGENT_SEAT, ESTATE_WALKIN, SEAT_Y } from '../data/estate'
import { ESTATE_LOOK } from './look'
import { sitAtDesk } from './person'
import { putSlidingDoor, slidingDoorParts } from './slidingDoor'
import { WALK_INS } from '../data/buildings'
import { DECOR_KINDS, FRUIT, FRUIT_KINDS } from '../farm/decor'
import { decorModel } from './decor'
import { parkModel } from './park'
import { cornerModel } from './corner'
import { bankRock, fallsRock, lilyPad, reedModel, streetPiece, strollGround, strollWood, wildflower } from './stroll'
import { dealerFittingsParts, putDealerFittings } from './dealer'
import { PARK_STAGES } from '../farm/park'
import { fruitParts, fruitPlantModel, fruitSpots, putFruit } from './fruit'
import { bigTreeKind, bigTreeModel, cornerTree, countryTree, gardenTree } from './trees'
import { CORNER_TREES } from '../data/garden'
import { camelParts, putCamel, type CamelPose } from './camel'
import { WILD_SETS, type WildModel, type WildSet } from './wildsList'
import { nestSpots, TOOL_LOOKS, TOOL_STYLES, toolModel } from './tools'
import { COUNTRY_TREES, GARDEN_TREE } from '../data/home'
import { treeSpots } from '../farm/landGeometry'
import { defaultLayout } from '../farm/layout'

// Every model, in every variant and in the poses it takes in the game, run through the kit's checks (see
// src/lib/sculpt/check.ts): every piece holds on to the rest, and the model stands on its ground. The gallery shows
// the findings, the e2e suite (12-models) fails on any, and new models belong here as soon as they exist.

/** Parts drawn from both sides (leaves, a shell) are open surfaces by design: their edges are not holes. */
const openParts = (parts: Parts) => Object.entries(parts.meshes).flatMap(([k, m]) => ((Array.isArray(m.material) ? m.material[0] : m.material).side === DoubleSide ? [k] : []))
const openStructure = (s: Structure) => Object.entries(s).flatMap(([k, p]) => (p.material?.doubleSided ? [k] : []))
/** A structure's pieces and its options for checkPieces. */
const structure = (s: Structure) => [structurePieces(s), { ground: 0, open: openStructure(s) }] as const

/** What is wrong with one model standing on its ground: its loose pieces, its holes, where it floats or sinks. */
export const structureIssues = (name: string, s: Structure) => checkPieces(name, ...structure(s))

export interface ModelCheck {
  id: string
  name: string
  run(): Issue[]
}

const cowPoses: [string, CowPose, boolean][] = [
  ['standing', { phase: 0, stride: 0, graze: 0, tail: 0 }, true],
  ['grazing', { phase: 0, stride: 0, graze: 1, tail: 1.2, chew: Math.PI / 2 }, true],
  ['looking round', { phase: 0, stride: 0, graze: 0, tail: -1.4, look: 0.6 }, true],
  ['mid-stride', { phase: Math.PI / 2, stride: 1, graze: 0, tail: 2 }, false],
  ['other stride', { phase: (3 * Math.PI) / 2, stride: 1, graze: 0.3, tail: 4 }, false],
]

const sheepPoses: [string, Omit<SheepPose, 'wool'>, boolean][] = [
  ['standing', { phase: 0, stride: 0, graze: 0 }, true],
  ['grazing', { phase: 0, stride: 0, graze: 1, chew: Math.PI / 2 }, true],
  ['looking round', { phase: 0, stride: 0, graze: 0.2, look: -0.5 }, true],
  ['mid-stride', { phase: Math.PI / 2, stride: 1, graze: 0 }, false],
]

const chickenPoses: [string, ChickenPose, boolean][] = [
  ['standing', { phase: 0, stride: 0, peck: 0 }, true],
  ['pecking', { phase: 0, stride: 0, peck: 1 }, true],
  ['half a peck', { phase: 0, stride: 0, peck: 0.5, look: 0.4 }, true],
  ['looking round', { phase: 0, stride: 0, peck: 0, look: -0.7 }, true],
  ['mid-stride', { phase: Math.PI / 2, stride: 1, peck: 0 }, false],
]

const LOOKS: PersonLook[] = [
  { shirt: '#3f6fb0', trousers: '#2d3340', skin: '#e0b48f', hair: '#3a2a1e', hairStyle: 0, hat: false, height: 1 },
  { shirt: '#c0504a', trousers: '#5a6b48', skin: '#8d5a3c', hair: '#1c1714', hairStyle: 1, hat: true, height: 0.95 },
  { shirt: '#e8d9a8', trousers: '#6a4a3a', skin: '#f0cfb0', hair: '#c79a58', hairStyle: 2, hat: false, height: 1.05 },
  // the people engine's builds at the ends of their ranges (src/models/look.ts): broad shoulders on narrow hips, wide
  // hips under narrow shoulders, the smallest and the biggest heads; the new hair styles, hats and the tie
  { ...MANAGER_LOOK, skin: '#c68863', hips: 0.9, shoulders: 1.1, head: 1.05, eyes: '#3f6a8f' } as PersonLook,
  { ...rollLook(random(7), { sex: 'f' }), hairStyle: 4, hat: 'beanie', hips: 1.1, shoulders: 0.9, head: 0.95, height: 0.92 },
  { ...rollLook(random(11), { sex: 'm' }), hairStyle: 3, hat: 'cap', hips: 0.9, shoulders: 1.1, head: 0.95, height: 1.08 },
  { ...rollLook(random(13), { sex: 'f' }), ...CONTRACTOR_LOOK, hairStyle: 3, hips: 1.1, shoulders: 0.9, head: 1.05 },
]

type PersonPose = (r: PersonRig) => void
const personPoses: [string, PersonPose, boolean][] = [
  ['standing', () => {}, true],
  [
    'walking',
    (r) => {
      r.thighL.rotation.x = -0.5
      r.thighR.rotation.x = 0.5
      r.kneeL.rotation.x = 0.6
      r.armL.rotation.x = 0.4
      r.armR.rotation.x = -0.4
    },
    false,
  ],
  [
    'waving',
    (r) => {
      r.armR.rotation.x = -2.7
      r.armR.rotation.z = -0.6
      r.elbowR.rotation.x = -0.5
    },
    true,
  ],
  [
    'cheering',
    (r) => {
      r.armL.rotation.x = -2.6
      r.armL.rotation.z = 0.25
      r.elbowL.rotation.x = -0.3
      r.armR.rotation.x = -2.7
      r.armR.rotation.z = -0.25
    },
    true,
  ],
  [
    'shaking the head',
    (r) => {
      r.head.rotation.y = 0.4
      r.head.rotation.x = 0.25
    },
    true,
  ],
]

const CROPS: CropId[] = ['lettuce', 'carrot', 'strawberry', 'tomato', 'corn', 'sugarcane', 'wheat', 'pumpkin', 'sunflower', 'potato', 'cotton', 'cucumber', ...CONTENT_CROPS.map((c) => c.id)]
const STAGES = [0.2, 0.45, 0.7, 0.9, 1]

/** What is wrong with some crops' plants, each at every stage of its growth. */
export function cropIssues(crops: readonly CropId[], parts = cropParts(0.1)) {
  const open = openParts(parts)
  return crops.flatMap((crop) =>
    STAGES.flatMap((g) =>
      [0.17, 0.71].flatMap((seed) => checkPose(`${crop} at ${Math.round(g * 100)}% (seed ${seed})`, parts, (pp) => GROWERS[crop](pp, 0, 0, 0, g, seed), { ground: 0, sink: 0.06, open })),
    ),
  )
}

export const MODEL_CHECKS: ModelCheck[] = [
  {
    id: 'cow',
    name: 'Cows',
    run() {
      const parts = cowParts(1)
      const open = openParts(parts)
      return COATS.flatMap((coat, k) =>
        cowPoses.flatMap(([pose, p, grounded]) => checkPose(`cow (${coat.name}), ${pose}`, parts, (pp) => putCow(pp, k, 0, 0, 0, p), { ground: grounded ? 0 : undefined, open })),
      )
    },
  },
  {
    id: 'sheep',
    name: 'Sheep',
    run() {
      const parts = sheepParts(1)
      const open = openParts(parts)
      return [0, 0.5, 1].flatMap((wool) =>
        FACES.flatMap((_, k) =>
          sheepPoses.flatMap(([pose, p, grounded]) =>
            checkPose(`sheep (face ${k + 1}, wool ${wool}), ${pose}`, parts, (pp) => putSheep(pp, k, 0, 0, 0, { ...p, wool }), { ground: grounded ? 0 : undefined, open }),
          ),
        ),
      )
    },
  },
  {
    id: 'chickens',
    name: 'Hens and the rooster',
    run() {
      const parts = chickenParts(1)
      const open = openParts(parts)
      return [false, true].flatMap((rooster) =>
        chickenPoses.flatMap(([pose, p, grounded]) =>
          checkPose(`${rooster ? 'rooster' : 'hen'}, ${pose}`, parts, (pp) => putChicken(pp, rooster, 0, 0, 0, 0, p), { ground: grounded ? 0 : undefined, open }),
        ),
      )
    },
  },
  {
    id: 'people',
    name: 'People',
    run() {
      const parts = personParts(1)
      const open = openParts(parts)
      const posed = LOOKS.flatMap((look, k) =>
        personPoses.flatMap(([pose, apply, grounded]) => {
          const rig = new PersonRig(look)
          apply(rig)
          return checkPose(`person ${k + 1}, ${pose}`, parts, (pp) => rig.write(pp), { ground: grounded ? 0 : undefined, open })
        }),
      )
      // every hair style under every hat (and none), standing
      const hats: (false | HatKind)[] = [false, 'straw', 'cap', 'beanie']
      const worn = HAIR_PARTS.flatMap((style, hairStyle) =>
        hats.flatMap((hat) => checkPose(`${style} under ${hat || 'no hat'}`, parts, (pp) => new PersonRig({ ...LOOKS[0], hairStyle, hat }).write(pp), { ground: 0, open })),
      )
      return [...posed, ...worn]
    },
  },
  {
    id: 'crops',
    name: 'Crops, lemons and eggs',
    run() {
      const parts = cropParts(0.1)
      const open = openParts(parts)
      const issues = cropIssues(CROPS, parts)
      // an egg rests on the floor of the nest
      for (let k = 0; k < 3; k++) issues.push(...checkPose(`egg ${k + 1}`, parts, (pp) => putEgg(pp, 0, 0, 0, k), { ground: 0, sink: 0.004, open }))
      return issues
    },
  },
  {
    id: 'farm',
    name: 'The farm: oven, hen house, troughs, lemon tree',
    run() {
      const lemons = cropParts(0.1)
      return [
        checkPieces('oven', ...structure(ovenModel())),
        checkPieces('hen house', ...structure(coopModel())),
        checkPieces("the pasture's trough", ...structure(troughModel(1.7, 0.55, 0.4))),
        checkPieces("the fold's trough", ...structure(troughModel(1.1, 0.45, 0.34))),
        // every lemon holds on to the tree by its stalk
        checkPieces(
          'lemon tree with its lemons',
          [
            ...structurePieces(lemonTreeModel()),
            ...posedPieces(lemons, (pp) => {
              pp.at(0, 0, 0)
              lemonSpots(PRODUCERS.tree.max).forEach(([x, y, z], k) => putLemon(pp, x, y, z, k))
            }),
          ],
          { ground: 0, open: openParts(lemons) },
        ),
      ].flat()
    },
  },
  {
    id: 'stores',
    name: 'The silo, the barn, the order office and its desk, a crate, the pallet, the farm gate',
    run() {
      return [
        checkPieces('silo', ...structure(siloModel())),
        checkPieces('barn', ...structure(barnModel())),
        checkPieces('order office', ...structure(officeModel())),
        checkPieces('desk and computer', ...structure(deskModel())),
        checkPieces('crate', ...structure(crateModel())),
        checkPieces('pallet', ...structure(palletModel())),
        checkPieces('farm gate', ...structure(farmGateModel())),
      ].flat()
    },
  },
  {
    id: 'tractor',
    name: 'The tractor, its driver and its crates',
    run() {
      const parts = tractorParts(4)
      const people = personParts(1)
      const open = [...openParts(parts), ...openParts(people)]
      return [0, 2, 4].flatMap((aboard) =>
        [0, 0.7].flatMap((roll) => {
          const driver = new PersonRig(DRIVER)
          seatDriver(driver, roll ? 0.6 : 0)
          // the tractor with its crates, and the driver on its seat, as one model
          const pieces = [
            ...posedPieces(parts, (pp) => {
              pp.begin()
              putTractor(pp, 0, 0, 0, roll, aboard)
            }),
            ...posedPieces(people, (pp) => {
              pp.begin()
              driver.write(pp)
            }),
          ]
          return checkPieces(`tractor with ${aboard} crates, wheels turned ${roll} m`, pieces, { ground: 0, open })
        }),
      )
    },
  },
  {
    id: 'car',
    name: 'The car',
    run() {
      const parts = carParts(1)
      const road = rollingCarParts()
      // on the road (the drive's film): its wheels rolled, its body squatting, dipping and bobbing on its springs
      const sways: [string, number, number, number][] = [
        ['still', 0, 0, 0],
        ['pulling away', 0.4, 0.035, 0],
        ['braking', 1.3, -0.035, -0.01],
        ['bobbing', 2.2, 0.01, 0.02],
      ]
      return [
        ...checkPose('car', parts, (pp) => putCar(pp, 0, 0, 0), { ground: 0, open: openParts(parts) }),
        ...sways.flatMap(([name, roll, pitch, lift]) => checkPose(`car on the road, ${name}`, road, (pp) => putRollingCar(pp, 0, 0, 0, roll, { pitch, lift }), { ground: 0, open: openParts(road) })),
      ]
    },
  },
  {
    id: 'estate',
    name: "The estate agent at his desk, the parking lot, and the house's model as built and changed",
    run() {
      // the agent sitting on his chair at his desk, his forearms on it, as one model with the office and its fittings:
      // he holds on to his chair
      const office = structurePieces(walkInShellModel(ESTATE_WALKIN))
      const fittings = estateFittingsParts()
      const people = personParts(1)
      const sitting = [0, 0.5, -0.6].flatMap((look) => {
        const rig = new PersonRig(rollLook(random(4271), ESTATE_LOOK))
        rig.root.position.set(AGENT_SEAT.x, 0, AGENT_SEAT.z)
        rig.root.rotation.y = AGENT_SEAT.heading
        sitAtDesk(rig, SEAT_Y, look)
        const pieces = [
          ...office,
          ...posedPieces(fittings, putEstateFittings),
          ...posedPieces(people, (pp) => {
            pp.begin()
            rig.write(pp)
          }),
        ]
        return checkPieces(`the agent at his desk, looking ${look}`, pieces, { ground: 0, open: openParts(people) })
      })
      // the house's model from the save's shell: as built, and changed the ways decorating changes it (a window moved
      // round its room's corner, another closed, a doorway closed, every room painted)
      const built = defaultShell()
      let changed: HomeShell = { ...built, paint: { living: PAINTS[0].id, office: PAINTS[1].id, kitchen: PAINTS[2].id, bedroom: PAINTS[3].id } }
      const corner = OPENINGS.find((o) => o.kind === 'window' && o.runs.length > 1)!
      const round = corner.runs.find((r) => r !== corner.run)!
      const [lo, hi] = openingRange(corner.id, runById(round)!)
      changed = withOpening(changed, corner.id, { run: round, centre: (lo + hi) / 2, closed: false })
      for (const o of [OPENINGS.find((q) => q.kind === 'window' && q !== corner)!, OPENINGS.find((q) => q.kind === 'doorway' && !q.hinged)!])
        changed = withOpening(changed, o.id, { run: o.run, centre: o.centre, closed: true })
      const models = [...checkPieces("the house's model, as built", ...structure(houseModel(built))), ...checkPieces("the house's model, changed", ...structure(houseModel(changed)))]
      return [...sitting, ...checkPieces('the parking lot', ...structure(parkingLotModel())), ...models]
    },
  },
  {
    id: 'market',
    name: "The walk-in buildings (the market and the contractor's cabin, the estate office and its parking sign, the car dealer) with their fittings",
    run() {
      const fittings = marketFittingsParts()
      const estate = estateFittingsParts()
      const dealer = dealerFittingsParts()
      return WALK_INS.flatMap((def) => {
        // the shell and what stands in it and on it, as one model: the sign, the awning and the window hold on to the
        // walls, the till to the counter, the computer to the desk; the sliding door's leaves, shut and open, to the
        // wall at either side of the doorway
        const door = def.autoDoor
        const leaves = door ? slidingDoorParts(door) : null
        return [0, 1].flatMap((open) =>
          open && !leaves
            ? []
            : checkPieces(
                `${def.id}${leaves ? `, its door ${open ? 'open' : 'shut'}` : ''}`,
                [
                  ...structurePieces(walkInShellModel(def)),
                  ...(def.id === 'market' ? posedPieces(fittings, putMarketFittings) : []),
                  ...(def.id === 'estate' ? posedPieces(estate, putEstateFittings) : []),
                  ...(def.id === 'dealer' ? posedPieces(dealer, putDealerFittings) : []),
                  ...(leaves && door ? posedPieces(leaves, (pp) => putSlidingDoor(pp, door, open)) : []),
                ],
                { ground: 0 },
              ),
        )
      })
    },
  },
  {
    id: 'decor',
    name: "The farm's decoration",
    run() {
      return DECOR_KINDS.flatMap((kind) => checkPieces(kind, ...structure(decorModel(kind))))
    },
  },
  {
    id: 'seasons',
    name: "The seasons' pieces (also among the decoration's)",
    run() {
      return (['flower-arch', 'parasol', 'hay-bales', 'snowman', 'banner'] as const).flatMap((kind) => checkPieces(kind, ...structure(decorModel(kind))))
    },
  },
  {
    id: 'park',
    name: 'The car park at its fullest stage (mission 11 c7)',
    run() {
      return checkPieces('car park', ...structure(parkModel(PARK_STAGES.length - 1)))
    },
  },
  {
    id: 'stroll',
    name: "The street and the brook's park: the street's piece, the paths, the waterfall's rock, the decks and the signpost, the banks' boulders, the flowers, the reeds and the lily pad",
    run() {
      return [
        ...checkPieces('street piece', ...structure(streetPiece())),
        ...checkPieces('paths and crossing', ...structure(strollGround())),
        ...checkPieces("waterfall's rock", ...structure(fallsRock())),
        ...checkPieces('decks and signpost', ...structure(strollWood())),
        ...([0, 1] as const).flatMap((kind) => checkPieces(`bank rock ${kind}`, ...structure(bankRock(kind)))),
        ...checkPieces('meadow flowers', ...structure(wildflower())),
        ...checkPieces('reeds', ...structure(reedModel())),
        ...[false, true].flatMap((flower) => checkPieces(`lily pad${flower ? ' in flower' : ''}`, ...structure(lilyPad(flower)))),
      ]
    },
  },
  {
    id: 'corner',
    name: "The park's old corner, as found, half way and finished",
    run() {
      // (its leaves are open by design, as the wild flowers'; as it is found, old leaves lie about loose, and the fence
      // leans with its posts pushed into the ground)
      return [0, 8, 15].flatMap((n) =>
        checkPieces(
          `corner after ${n}`,
          Object.entries(cornerModel(n)).flatMap(([k, p]) => (n === 0 && k === 'green' ? [] : piecesOf(k, p.geometry))),
          { ground: 0, sink: 0.15, open: ['green'] },
        ),
      )
    },
  },
  {
    id: 'fruit',
    name: 'The fruit trees and bushes, with their fruit',
    run() {
      // every fruit holds on to its plant, up to sixteen of them (the k-th spot is the same for any number)
      const fruit = fruitParts(16)
      return FRUIT_KINDS.flatMap((kind) =>
        checkPieces(
          `${kind} with its fruit`,
          [
            ...structurePieces(fruitPlantModel(kind)),
            ...posedPieces(fruit, (pp) => {
              pp.at(0, 0, 0)
              fruitSpots(kind, 16).forEach(([x, y, z], k) => putFruit(pp, FRUIT[kind].fruit, x, y, z, k))
            }),
          ],
          { ground: 0, open: openParts(fruit) },
        ),
      )
    },
  },
  {
    id: 'woods',
    name: "The big trees of both maps: the farm's woods as a new farm has them and its garden's three corners; the house's garden corner and its countryside",
    run() {
      const trees = [
        ...treeSpots(defaultLayout()).map((t, index) => ({ where: 'woods', t: { height: t.height, seed: t.seed, index, corner: false } })),
        ...CORNER_TREES.map(([, , height], index) => ({ where: 'corner', t: cornerTree(index, height) })),
        { where: "the house's garden", t: gardenTree(GARDEN_TREE[2]) },
        ...COUNTRY_TREES.map(([, , height], index) => ({ where: 'countryside', t: countryTree(index, height) })),
      ]
      return trees.flatMap(({ where, t }) => checkPieces(`${bigTreeKind(t)} ${where} ${t.index}`, ...structure(bigTreeModel(t))))
    },
  },
  {
    id: 'tools',
    name: "The animals' tools, each family's three (the coop with an egg in every nest, the milk bucket, the shears and wool)",
    run() {
      const eggs = cropParts(0.2)
      return TOOL_STYLES.flatMap((style) =>
        TOOL_LOOKS.flatMap((look) =>
          look === 'nests'
            ? // every egg lies on its nest's straw
              checkPieces(
                `${style} coop with its eggs`,
                [
                  ...structurePieces(toolModel(look, style)),
                  ...posedPieces(eggs, (pp) => {
                    pp.at(0, 0, 0)
                    nestSpots(style).forEach(([x, y, z], k) => putEgg(pp, x, y, z, k))
                  }),
                ],
                { ground: 0, open: openParts(eggs) },
              )
            : checkPieces(`${style} ${look}`, ...structure(toolModel(look, style))),
        ),
      )
    },
  },
  {
    id: 'machines',
    name: "Update v1's machines: the dairy and the jam kettle, and every station of the kitchen lane",
    run() {
      return [
        ...checkPieces('dairy with its dasher', ...structure(dairyWithDasher())),
        ...checkPieces('jam kettle with its paddle', ...structure(kettleWithPaddle())),
        ...STATION_IDS.flatMap((id) => checkPieces(`${MACHINES[id].name}, its moving part at rest`, ...structure(stationWhole(id)))),
      ]
    },
  },
  {
    id: 'goods',
    name: 'The goods (the item pictures)',
    run() {
      return (Object.keys(GOODS) as GoodsId[]).flatMap((id) => checkPieces(id.replace('_', ' '), ...structure(GOODS[id]())))
    },
  },
  {
    id: 'mailbox',
    name: 'The mailbox by the gate, its flag up and down (it holds on to the box by its pin either way)',
    run() {
      const model = mailboxModel()
      const parts = new Parts({ body: { geometry: partGeometry(model.body), max: 1 }, flag: { geometry: partGeometry(model.flag), max: 1 } }, 'mailbox', false)
      return [MAIL_FLAG.up, MAIL_FLAG.down].flatMap((angle) =>
        checkPose(
          `mailbox, its flag ${angle === MAIL_FLAG.up ? 'up' : 'down'}`,
          parts,
          (pp) => {
            pp.at(0, 0, 0)
            pp.put('body', 0, 0, 0)
            pp.put('flag', MAIL_FLAG.at[0], MAIL_FLAG.at[1], MAIL_FLAG.at[2], angle)
          },
          { ground: 0 },
        ),
      )
    },
  },
  {
    id: 'chest',
    name: 'The treasure chest: shut in one piece, and its box with its lid shut and thrown open (the lid holds on by its hinge either way)',
    run() {
      const model = chestModel()
      const parts = new Parts({ base: { geometry: partGeometry(model.base), max: 1 }, lid: { geometry: partGeometry(model.lid), max: 1 } }, 'chest', false)
      return [
        ...checkPieces('treasure chest, shut', ...structure({ closed: model.closed })),
        ...[CHEST_LID.shut, CHEST_LID.open].flatMap((angle) =>
          checkPose(
            `treasure chest, its lid ${angle === CHEST_LID.shut ? 'shut' : 'open'}`,
            parts,
            (pp) => {
              pp.at(0, 0, 0)
              pp.put('base', 0, 0, 0)
              pp.put('lid', CHEST_HINGE[0], CHEST_HINGE[1], CHEST_HINGE[2], angle)
            },
            { ground: 0 },
          ),
        ),
      ]
    },
  },
  {
    id: 'wilds-camel',
    name: 'The camel: standing, pacing, getting down, lying, with its load and without',
    run() {
      const parts = camelParts(1)
      const open = openParts(parts)
      const poses: [string, CamelPose, boolean][] = [
        ['standing', { gait: 0, stride: 0, head: 0.1, couched: 0, look: 0.5 }, true],
        ...[0, 0.8, 1.6, 2.4, 3.2, 4, 4.8, 5.6].map((gait): [string, CamelPose, boolean] => [`pacing ${gait}`, { gait, stride: 1, head: -0.05, couched: 0 }, true]),
        ...[0.25, 0.5, 0.75].map((couched): [string, CamelPose, boolean] => [`getting down ${couched}`, { gait: 0, stride: 0, head: 0, couched }, true]),
        ['lying', { gait: 0, stride: 0, head: 0, couched: 1, look: -0.4 }, true],
      ]
      return poses.flatMap(([pose, p, grounded]) =>
        [false, true].flatMap((loaded) =>
          checkPose(`camel, ${pose}${loaded ? ', loaded' : ''}`, parts, (pp) => putCamel(pp, 0, 0, 0, p, { coat: 0, loaded }), { ground: grounded ? 0 : undefined, open }),
        ),
      )
    },
  },
  ...(Object.keys(WILD_SETS) as WildSet[]).map((set) => ({
    id: `wilds-${set}`,
    name: `The wilds: ${set}`,
    run: () =>
      (WILD_SETS[set] as WildModel[]).flatMap((m) => {
        const [pieces, o] = structure(m.make())
        return checkPieces(m.name, pieces, { ground: m.air ? undefined : o.ground, open: [...o.open, ...(m.open ?? [])] })
      }),
  })),
]

/** The checks must catch what they are for: a ball with a smaller one a centimetre off its side, the pair two
 *  centimetres above the ground, has to come back loose and floating; a cup standing on the ball, open at the top,
 *  shows a hole. */
export function checkerSelfTest(): string[] {
  const ball = ellipsoid(0.1, 0.1, 0.1, 12, 8).place([0, 0.12, 0]).geometry()
  const loose = ellipsoid(0.03, 0.03, 0.03, 8, 4).place([0.14, 0.12, 0]).geometry()
  const cup = lathe(
    [
      [0, 0.2],
      [0.04, 0.21],
      [0.05, 0.27],
    ],
    { seg: 10, steps: 1 },
  ).geometry()
  return checkPieces('sample', [...piecesOf('ball', ball), ...piecesOf('loose', loose), ...piecesOf('cup', cup)], { ground: 0 }).map((i) => i.kind)
}
