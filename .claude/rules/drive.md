---
paths:
  - "src/drive/**/*"
  - "src/farm/drive/**/*"
  - "src/farm/{special,special.test,state.special.test}.ts"
  - "src/farm/state/special.ts"
  - "src/data/{maps,maps.anchors.test}.ts"
  - "src/lib/world.ts"
  - "src/ui/useGameFree.ts"
  - "tests/e2e/46-drive.spec.ts"
---

# Driving: the track, the seat, special orders, the garage

- The track is a third map (`'track'`, `src/data/maps.ts`), kept as `'farm'` in the save, its code downloaded the first
  time you drive there (`src/drive/Track.tsx`). You sit from the moment it comes in until you leave (`src/drive/seat.ts`:
  `sit`, `stand`): the walking body is out of the physics world, the camera rides behind, the stick is the wheel and
  the pedal, BRAKE and ROAD on touch, no action button. Every rule that differs there asks `src/lib/world.ts`. What
  comes by itself (a card, the busy card, a level's reveal) waits until you are back: the track is never "free"
  (`src/ui/useGameFree.ts`).
- A vehicle is a row (`VehicleSpec`, `src/drive/specs.ts`) on Rapier's raycast vehicle (`src/drive/vehicle.ts`: no
  React, it runs in Node), fitted to the scene's own body (`Driven.tsx`) and told what the driver asks once a physics
  step, after the step, never once a frame (`vehicle.test.ts`: a frame's rate must not change how it drives).
- The circuit is data (`circuit.ts`: the loop, `LINE`, `GRID`, `GATES`, `BALES`), drawn by `shapes.ts` (every road
  triangle faces up: `shapes.test.ts`); a run's rules are `run.ts` (the count, the gates in order, a knock is a step
  that takes more than 2 m/s, the load lost at the spec's knocks); `session.ts` joins them to the farm (`toTrack`,
  `startDrive`, `leaveTrack`).
- The scripted driver (`driver.ts`, `driver.test.ts`) is the measure: the medal times, the tip's bounds and what a
  garage step is worth are set from its laps, and a change to a spec, the circuit or the bales is checked against it.
  The specs drive with it (`__home.drive.auto(true)`).
- Special orders and the race are numbers in `src/farm/special.ts` (`SPECIAL`, `RACE`, `DRIVE_OPENS`: the one source
  of the two levels, the race's 5 and special orders' 8, the garage with them; `LockTag` shows them, and each is a
  `drive:` row of `UNLOCKS` fed from it, so its level deals its "Unlocked!" card, the level's card lists it and
  *what is next* names that level for it) and actions in `src/farm/state/special.ts`. An order is filled on the
  board (its plank, `SPECIAL_KEY`) and driven by you: three times an order's pay and a tip by the time, building
  materials by the knocks; lost, its goods go back past full and nothing is paid. The tip is one sum,
  `specialTip(seconds)`: the plank, the card, the run's chip and `deliverSpecial` all read it. Delivery day (the
  week's event, `tips`) is fixed on the order, not in the drive: `farm.special.tips` is raised while the order waits
  on such a day and never lowered (a deal made is kept), so a time away or a run across midnight pays what was
  shown. Quiet where the game is tested (`quietSpecial`, `&special=on`, `__home.special`). The simulated player does
  not drive.
- The garage is two rows of `LADDERS` (`GARAGE_LADDERS`), a press on the tractor in its yard and a panel: no model.
- What driving counts is one `Count` kind, `drove` (orders delivered, races finished, a medal won): two rows of
  `GOALS` (`special`, `races`; `from` is the level a goal opens at, before which *what is next* does not name it; a
  tap walks to the order office, to the car) and the album's page *The race* (the best time and the three medals;
  its garment the Racing cap). A save's driving is read before its goals, so a farm that drove before them is not
  paid again. The welcome back has a row for a special order waiting on the board (`awayRows`, told from the board
  as it is now).
- The physics world keeps `WORLD_ANCHORS` (`src/data/maps.ts`): without them Rapier 0.19.2 stops for good when a map
  comes in a step after the last one went (`maps.anchors.test.ts`).
- The track's drawing is counted in `46-drive` (`underBudget`), not in 05; its haze is `hazeShare()`
  (`src/lib/world.ts`). `DRIVE_STILLS=<folder>` saves the phone's pictures, upright and sideways.
