---
paths:
  - "src/data/{buildings,lot,lotPlan,dealer,estate,market}.ts"
  - "src/data/{buildings,lot,lotPlan,estate}.test.ts"
  - "src/scene/WalkIn.tsx"
  - "src/models/{buildings,market,dealer,estate,park,slidingDoor,car}.ts"
  - "src/farm/{Market,MarketPlates,Park,Dealer,Estate}.tsx"
  - "src/farm/{park,parkFill,carPaints,market}.ts"
  - "src/data/stroll.ts"
  - "src/data/stroll.test.ts"
  - "src/data/chestSpots*.ts"
  - "src/models/stroll.ts"
  - "src/farm/Stroll.tsx"
  - "src/farm/Corner.tsx"
  - "src/{data,models}/corner.ts"
  - "src/farm/{strollers,strollPeople,strollReach}.ts"
  - "src/farm/strollers.test.ts"
  - "src/farm/life/**/*"
  - "src/life/**/*"
  - "tests/e2e/48-stroll.spec.ts"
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

## The street and the brook's park (src/data/stroll.ts, src/models/stroll.ts, src/farm/Stroll.tsx, strollers.ts)

- West of the car park the lane ends at a street (north to south: two paved sidewalks, a zebra crossing on the lane's
  axis; drawn from one eight-metre piece far past where it is walked, so the map has no end there) and across it a
  park: a gravel square, paths, a waterfall on its rock, a brook under a footbridge, a pond with a jetty, a meadow of
  flowers. Two rows of the lot (`street`, `brook`); all of it is data in `src/data/stroll.ts` (the paths `WAYS`, the
  water, the trees, benches and lamp posts, the flowers' drifts), held by its test: off the land a player can buy,
  clear of the tractor's track and turn, outside the sun's shadow box (nothing there casts: soft shadows), every path
  walkable with room either side, nothing standing in water or on a path. Something new there is a row of that file.
- It may add nothing to a view from inside the farm: each kind is a crowd (far ones lighter copies, what is out of
  view not drawn), the whole of it has a weight (held with the models' weights), and its views are poses of `05`'s walk
  and of `16-view`. What the haze hides is not put at all (`src/farm/strollReach.ts`: each kind is drawn as far as
  a share of its own colour still comes through the fog as it is, `SHOWS` — the flowers and stones to about 32 m, the
  people 40, the lamp posts 45, the trees and the rock 49; with the haze off, everything), so the farm's views pay
  only for what of it they can see; a new kind there takes its share from that table. The water is one mesh with a material of its own (what moves is painted from a clock, the pond
  frozen over in winter; the clock stands still where the game is tested); the water and the rock are walls
  (`wetBlocks`), the decks their gaps. What is underfoot is `strollFloor` (planks, paving, gravel), the waterfall is
  heard as you come near (`hearWater`, the ambience's).
- The lamp posts are the shop's lamp (`decorModel('lamp')`) and give real light through the farm's pool of lights
  (`setWorldLamps`, beside the farm's own lamps' light) only while you are out among them at night (west of the car park):
  inside the farm they are glowing glass over painted pools, and a farm with no light of its own keeps one set of
  programs there.
- The strollers (`STROLLERS`, `src/farm/strollers.ts`): life only — a body with a look on dice of their own, living
  the day of a person of the living world's brain (`src/life`; the game's rows for it, the park as its `World` and its
  clock are `src/farm/life`: who is out in which hours, what is done where, the paving as the only ground; the days
  written in a worker by the farm's hour and rain, begun anew at any jump of the hour) — posed by `poseByLife`
  (`src/farm/life/pose.ts`: what is played moves the hands, nothing is held; each moves by their character,
  `STROLL_CHARACTERS`, one a person out of `src/life/temper.ts`; they look at the player, nod, wave and step
  aside by `src/life/notice.ts`), drawn in the buyers' crowd (`crowdGuests`; `GUEST_SLOTS` counts them, and
  `SEATED_PEOPLE` those who wear the seated legs: a crowd's part draws no more than it was made for, `12-models`
  counts them), never saved, never east of the car park; their hour stands still at one moment of a morning where the
  game is tested (a ?debug page unless `&stroll=on`;
  `__home.strollers.walk`). Not `PEOPLE` rows: they have no name, voice or portrait. `HIDING_SPOTS` are the places
  a treasure chest hides there (rows of `CHEST_SPOTS` through `src/data/chestSpots.ts`: open ground, 0.6 m clear, an
  id the save keeps, its lock facing where there is room to stand, off the strollers' paving). A deck's end on land has an unseen ramp
  (`deckRamps`): a step of nine centimetres taken in one stride throws the floating body at a low frame rate.
  `48-stroll` walks it all.
- The park's old corner (`src/data/corner.ts`: where all of it stands, its five steps of three presses;
  `farm.corner`, 0 to 15, only forwards; `tendCorner`): it costs and pays nothing, no coins, no XP, and no mark leads
  to it. `cornerModel(n)` (`src/models/corner.ts`) is the whole of it after n presses, in three meshes: its age is the
  `worn` material's numbers, never another material. `CORNER_SEATS` are its seats, for use once `cornerDone()`: the
  strollers sit there from the next small hours on (nobody is out then; `src/farm/strollPeople.ts`).
  `52-corner` plays it.
