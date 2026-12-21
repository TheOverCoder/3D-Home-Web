---
paths:
  - "src/data/{buildings,lot,lotPlan,dealer,estate,market}.ts"
  - "src/data/{buildings,lot,lotPlan,estate}.test.ts"
  - "src/scene/WalkIn.tsx"
  - "src/models/{buildings,market,dealer,estate,park,slidingDoor,car}.ts"
  - "src/farm/{Market,MarketPlates,Park,Dealer,Estate}.tsx"
  - "src/farm/{park,parkFill,carPaints,market}.ts"
  - "src/farm/car/**/*"
  - "src/farm/state/car.ts"
  - "tests/e2e/{23-market,30-house-for-sale}.spec.ts"
---

# Walk-in buildings and the ground past the lane

## Buildings you walk into, the lane, the car park (src/data/buildings.ts, lot.ts, dealer.ts)

- A building you walk into is a row in `WALK_INS`: its walls, rooms, doors (an `autoDoor` slides open as anyone comes
  near) and lights. The model, the colliders, the hiding pieces, the camera's limits, the action button's spaces
  (`spaceAt`), the walk-to, the footsteps and the woods' clearing all follow from the row; every floor and every inner
  face that looks at the sun must be inside the sun's shadow box (`buildings.test.ts` fails otherwise), and `16-view`
  makes its poses from the row (05's walk too). The ground outside the garden you can walk on is the lot's rows
  (`src/data/lot.ts`: the lane, the market's forecourt, the contractor's corner): the action button's lane, the reach,
  the invisible walls round it and the woods' clearing read them; new ground there is a row. The estate office shows the
  house as a model on a table (1:25, from the save's shell) and the farm's map, each meadow for sale on it a price tag
  that opens the edit mode's card for it.
- Past the lane (`src/data/lot.ts`'s rows): the car park grows in stages with the farm's traffic (`src/farm/park.ts`,
  `PARK_STAGES`; `Park.tsx`), and the cars of people about who came by car stand in its bays (`parkCars`: one crowd,
  coming and going only while their bay is out of view; `marketFill` with shoppers parks the most). The car dealer is
  a walk-in row (`src/data/dealer.ts`, HOURS.dealer) whose seller sells your car's paints (`carPaints.ts`,
  `farm.car`; `paint:` unlocks), worn on both maps and in the drive's film (an instance colour over the car's red,
  `paintTint`; the car's material tints only its base: `tintBase`).
