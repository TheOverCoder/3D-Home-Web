# Big activities for the game: what open-source work exists to build them on

> **Research of December 2026**, history: the driving it looked for is built (`src/drive`, `.claude/rules/drive.md`), with
> no new package.

Research of 2026-12-14. Read-only: nothing installed, cloned or run; no change in the repository.

## How to read this

- **Verified** means I opened the page in this task (the repository page, a raw file, or its commit feed), or read the file in this project's own `node_modules`. Anything else is marked **not verified**.
- **No live demo was run.** Every statement about how a demo runs on a phone comes from its README, or is my estimate, and says which.
- Effort is my estimate in agent-days: S = 1 to 2, M = 3 to 6, L = 7 or more. Budget numbers for new content are design targets, not measurements.
- Stars and dates are as the pages showed them on 2026-12-14.

## The three findings that shape everything

1. **The game already has a driveable-vehicle engine installed, twice, and uses neither.**
   - `ecctrl` 2.0.2 (MIT, in `package.json`, the player's own controller) ships `ecctrl/vehicle`: `EcctrlVehicle`, `ShapeCastWheel` (cars) and `ThrustPropeller` (drones). Verified in `node_modules/ecctrl/dist/vehicle.d.ts` and its README. Nothing in `src/` imports it. Its chunk is 78.5 KB, 14.3 KB gzip (measured on `dist/vehicle-Bk9uhqok.js`; the shared chunks it imports are not counted).
   - `@dimforge/rapier3d-compat` 0.19.2 (Apache-2.0, installed under `@react-three/rapier` 2.2.0) has `world.createVehicleController(chassis)` → `DynamicRayCastVehicleController` (`addWheel`, `setWheelSteering`, `setWheelEngineForce`, `setWheelBrake`, `wheelIsInContact`). Verified in its `.d.ts`. The three.js official example and Bruno Simon's 2025 folio both call the same `createVehicleController`.
   - So races, a delivery run, a tractor to drive and a drone need **no new package**: nothing for `src/deps.allowed.json`, no vetting round.
2. **For fishing and for a bicycle there is no code we may take.** The best fishing game on our exact stack is AGPL-3.0 (a no); the next has no licence file (ideas only). I found no open bicycle or motorbike game on three.js with Rapier. Both would be built on the game's own engines, from design ideas.
3. **The famous racing repositories are the wrong ones to copy.** The small, plain sources (a 90-line hook, a 550-line tuning file, a 370-line official example) are the useful ones.

## 1. Ranked table (best first by play gained × ease)

| # | Activity | Best repository | Licence | Stack and versions | Last commit / stars | What we take | Where it fits | Effort | Expected level (reference demo) | Main risk |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **Car races: a time-trial circuit with your ghost** (your own car; karts later) | Rapier's `DynamicRayCastVehicleController`, wired as in https://github.com/isaac-mason/sketches (`sketches/rapier/dynamic-raycast-vehicle-controller`), tuned from https://github.com/brunosimon/folio-2025 (`sources/Game/Physics/PhysicsVehicle.js`) | Rapier Apache-2.0; sketches MIT; folio MIT (`license.md`; its `package.json` says ISC) | Rapier 0.19.2 already installed. Sketch: R3F + `@react-three/rapier`, rapier3d-compat ^0.19.2. Folio: three ^0.187 (imports `three/webgpu`), `@dimforge/rapier3d` ^0.19.3, no React | sketches 2026-05-06 / 344; folio 2026-11-04 / 2.1k | No package. Copy and adapt the ~90-line hook (`use-vehicle-controller.ts`, MIT notice kept); take folio's tuning numbers and its flip/stuck recovery idea | A third map, "the track", reached by the car like the house | **M** (4 to 6) | An arcade car on one closed circuit, time trial against your own ghost and three medal times. Level of folio-2025's circuit area and of the sketch's race track; not a kart racer with items and rivals | The driver's seat in `Player.tsx` (1016 lines built round a walking body); the feel on a touch stick; a moving car in the sun's shadow map |
| 2 | **Parkour: an obstacle course against the clock** | https://github.com/pmndrs/ecctrl (the player's body already) | MIT | `ecctrl` 2.0.2 installed; README badges: three 0.184+, R3F 9.4+, rapier 2.2+ | 2026-09-06 / 827 | Nothing new: the body, the jump and the touch jump button exist. The course itself is ours (no open course found) | The third map's corner, or a fairground on the lot past the lane | **M** (3 to 5) | A solo course of about 20 obstacles with checkpoints, a timer and a ghost. Reference for the movement: the playground at https://ecctrl.app/ (not run) | The game holds the float spring itself (`Player.tsx`), so being carried by moving platforms must be tested; first person is hard for jumping on a phone, so it wants the third-person view |
| 3 | **Fishing** | None usable. Closest: https://github.com/dammafra/hook-a-fish (AGPL: no); https://github.com/alexbarker234/boat-and-bobber (no licence: ideas only) | — | hook-a-fish: R3F + `@react-three/rapier` (versions not shown); boat-and-bobber: three + Rapier3D + Colyseus | not read / 44; not read / 0 | Design only: cast, wait for the bite, reel. All code ours, on the action button, the goods table, the seasons and the album | A pond on the farm (a place, or a meadow for sale), fish as goods for the buyers and the orders | **M** (4 to 6) | A bite-and-reel mini-game at a pond with about a dozen fish by season, weather and hour. As good as our own design; the hook-a-fish demo (its README: "optimized for mobile") shows the level a small team reaches | Nothing to lean on, so the fun is all in tuning we do ourselves; water must stay one flat draw (no mirror pass) |
| 4 | **Drone flying** (rings over the farm, photographs) | https://github.com/pmndrs/ecctrl (`ecctrl/vehicle`: `ThrustPropeller`) | MIT | installed 2.0.2 | 2026-09-06 / 827 | The installed module, no new package | On the farm: take off from a pad | **M** (3 to 5) | A stabilised quadcopter (`POSITION` mode), a ring course and a photo album. Reference: the drone in https://ecctrl.app/ (not run) | The view from above sees the whole farm at once: the heaviest view for the budget. The module is six months old and untried here |
| 5 | **A countryside to roam** (the "open world" at a phone's size), by car, later by bicycle | No drop-in. Pieces: `HeightfieldCollider` in the installed `@react-three/rapier`; https://github.com/nwpointer/three-landscape; https://github.com/isaac-mason/navcat | MIT (three-landscape: not its example images); navcat MIT | three-landscape: R3F, versions not shown; navcat: pure JavaScript | three-landscape date not verified / 153; navcat 2026-12-02 / 313 | Ideas and maybe one terrain material. The world is built with the game's own kit, in pieces | The third map grown outward from the track | **L** (8 to 15) | A country loop of a few hundred metres with a village, a lake and viewpoints, driven round as in folio-2025's world. Not a streaming open world | The budget (250,000 triangles, 700 draws) and content: a big empty map is worse than none |
| 6 | **Bowling or skittles** | https://github.com/brunosimon/folio-2025 (`BowlingArea.js`) | MIT | three + Rapier, no React | 2026-11-04 / 2.1k | The idea and layout; ten rigid pins and a ball are a few lines of `@react-three/rapier` | A lane at a fairground on the lot, or a walk-in building | **S** (2) | A working alley with scoring | Small play for its place; pins must sleep so the shadow map can rest |
| 7 | **Drive the order yourself** (tractor delivery run) | same as 1 | — | — | — | The vehicle from 1 under the tractor's model | The farm's track and the countryside | **S** after 1 | A timed delivery that pays more than the automatic trip | Must not change the tractor's clock-driven trip in the save |
| 8 | **Bicycle** | None found (Terrain Rider is R3F + Rapier by a search snippet; no source found) | — | — | — | Nothing. A mount on the walking body (faster, leaning), or the raycast vehicle with roll locked | The countryside (5) | **S** as a mount after 5 | A pleasant ride, not a physics bike | Alone it is a toy: it needs somewhere to go |
| 9 | **Sledging in winter** | https://github.com/isaac-mason/sketches (`rapier/arcade-vehicle-controller`) | MIT | R3F + `@react-three/rapier` | 2026-05-06 / 344 | Copy and adapt ~330 lines: a ball pushed by impulses, a ground ray, drift | A hill on the third map, open in the winter season | **S** to **M** after 1 | An arcade slide with a timer | Seasonal: little play for its cost |
| 10 | **Pool table in the house** | https://github.com/eigu47/playpool | no licence seen: ideas only | R3F + Rapier, Next.js; versions not shown | not read / 0 | Ideas only | A piece of furniture you play on | **M** | 8-ball against yourself | Aiming by touch; no opponent to copy |
| 11 | **Mini-golf** | https://github.com/Kharendwe2552975/golf-world (search result only) | not verified | R3F + cannon | not verified | Ideas only | A fairground on the lot | **M** | Nine short holes | Different physics engine: nothing portable |

## 2. The top five, in this game

### 2.1 Car races: a time-trial circuit with your ghost

**What exists to stand on.**
- The controller is in the installed Rapier. `isaac-mason/sketches` shows it inside R3F: `use-vehicle-controller.ts` (about 90 lines) calls `world.createVehicleController(chassis)` and steps it in `useAfterPhysicsStep` with `world.timestep`, then sets each wheel mesh from the suspension length and steering. Stepping per physics step matters here: `Player.tsx` already had to take ecctrl's float spring into `useBeforePhysicsStep` because a per-frame force was "weak at a low frame rate".
- Tuning from a public site: folio-2025's `PhysicsVehicle.js` (about 550 lines): engine force 300, steering 0.5, top speed 5 and 40 with boost, brake 35, wheel radius 0.4, friction slip 0.9, suspension stiffness 25, compression 10, relaxation 2.7, plus upside-down detection, a "stuck for 3 s" test and a flip impulse.
- The three.js example `physics_rapier_vehicle_controller.html` (about 370 lines) is the smallest whole reference: chassis mass 10, wheels at (±1, 0, ±1.5), radius 0.3, rest length 0.8, stiffness 24, engine −30…30.

**How it hangs on our files.**
- A third map: `Place` in `src/farm/state/core.ts` is `'farm' | 'home'`; `CAR_SPOT` and `ARRIVE` in `src/data/maps.ts` are `Record<Place, Spot>`, so a new place forces its rows. Then `src/lib/world.ts` (ground, spaces, floors, shelters), `src/data/sunBox.ts` (its shadow box), `src/scene/Maps.tsx`, and `canTravel` / `travel(to)` in `src/scene/travel.ts`. The drive's film plays as it does now.
- The car is already modelled to roll: `rollingCarParts()` in `src/models/car.ts` (body, four wheels, a soft shadow: three draws) with your paint (`paintTint`). `CAR_SHAPE.wheel` gives the wheel centres and radius for `addWheel`.
- The seat: `Player.tsx` gets a driving state (the capsule parked, input sent to the vehicle, a chase camera). The action button offers *Get in* and *Get out* (`src/lib/interaction.ts`).
- Lap, checkpoints, medals: pure functions with unit tests; best times and the ghost in the save (`src/farm/state/save.ts`); coins and XP through `give()` in `src/farm/state/rewards.ts`; the new actions become moves of `play.property.test.ts`. The ghost is the body's position and heading ten times a second: about 4,000 numbers a minute, to be packed small before it goes into `localStorage`.
- Sound: the tractor's engine and the film's `driveSound.ts` are the starting points. A marshal and spectators are rows of `PEOPLE`.

**Controls on a phone.** The stick steers (x) and drives or brakes (y), as `useJoystickStore` already carries it; the round action button becomes the handbrake, the jump button *reset to the track*. Landscape is the natural hold. None of the references gives a touch scheme to copy: the two sketches and the three.js example are keyboard only; folio-2025 has a `Nipple.js` input file (so a touch stick exists there; not run).

**Budget (estimate).** Physics: one dynamic body and four ray casts a step, against a track of fixed colliders. Drawing: the car is 3 draws; the track is ours to size. Target for any view: under 150,000 triangles and 300 draws, built in pieces a few metres across as `drawing.md` asks. The car should cast through its soft shadow part, not the sun's map: a caster that moves every frame keeps the map from being held between frames. `05` gets a lap as a walk, `16` its poses.

**Runners-up.**
- `ecctrl/vehicle` (installed, MIT): torque, slip curves, gears. More of a simulation, more to tune, six months old. Worth a one-day spike beside the Rapier controller before choosing; it lost first place because the Rapier controller has more public mileage and steps with the physics.
- `isaac-mason/sketches` `arcade-vehicle-controller` (MIT, ~330 lines): a ball pushed by impulses with drift. The cheapest and most kart-like; a ball has no suspension or roll, so it reads as a toy under a real car model. The right base for karts or the sledge.
- https://github.com/mustache-dev/Mario-Kart-3.js (was Lunakepio): R3F ^9.1.2, rapier ^2.1.0, three ^0.176, React 19; last commit 2025-12-18; 4.6k stars. README badge says MIT but there is no `LICENSE` at the root (404) and no `license` in `package.json`; depends on `@three.ez/instanced-mesh` and `r3f-perf` (both rejected here) and `playroomkit`; mouse steering, "will be updated for mobile"; "around 50%" done; a Nintendo name. Read for ideas; copy nothing.
- https://github.com/pmndrs/racing-game: MIT, 2.2k stars, but `@react-three/cannon` ^6.3, R3F ^8, three ^0.139, React 18; last commit 2023-02-23.
- https://github.com/iaruso/circuit-rush: no licence shown, cannon, "Mobile devices are currently not supported". https://github.com/alexandernanberg/motorsport: MIT, 14 commits, every task unchecked.

### 2.2 Parkour: an obstacle course against the clock

**What exists.** The player is already an ecctrl capsule with a jump, a run ring on the stick and a jump button. ecctrl's README lists moving-platform following. I found no open obstacle-course game on R3F with Rapier, so the course is ours.

**How it hangs on our files.** Obstacles are kit models (`src/lib/sculpt`) drawn as one `Parts` crowd, with fixed colliders, and kinematic bodies for what moves (the tractor and the animals are kinematic already). Checkpoints are sensors; a fall returns you to the last one. The timer, medals and ghost are shared with 2.1. It can stand on the track's map or as a fairground on the lot (`src/data/lot.ts` rows).

**Controls.** The stick, the jump button, the third-person view (`V`, or forced on the course). No new control.

**Budget (estimate).** Twenty obstacles of a few hundred triangles each in a handful of instanced draws: the lightest of all the activities.

**Risks.** `Player.tsx` switches ecctrl's own float spring off and holds the float itself, so being carried by a platform has to be proven early. Jump height and air control are tuned for a house, not for gaps.

**Runners-up.** https://github.com/pmndrs/BVHEcctrl (MIT, 145 stars): no physics engine, but version 0.0.18, last commit 2025-08-14, and a second body beside the one we have. https://github.com/pmndrs/viverse (136 stars, licence type not shown): a BVH character kit made for the VIVERSE platform; its documentation site could not be reached.

### 2.3 Fishing

**What exists.** Nothing we can copy. `hook-a-fish` is exactly our stack (React, R3F, `@react-three/rapier`, zustand), touch-first and installable, and AGPL-3.0. `boat-and-bobber` (three + Rapier; cast, wait, reel) has no licence file and zero stars; its fish collection is still on its roadmap.

**How it hangs on our files.** This is the activity the farm's engines fit best.
- A pond is a place on the farm (`src/farm/Places.tsx`, `src/farm/layout.ts`) or a meadow you buy.
- Fish are goods: rows beside the crops, kept in the barn, asked for by buyers and orders (`.claude/rules/farm.md`, not read in this task).
- What bites depends on the season, the weather and the farm's hour: `seasonNow()`, `weatherNow()` and the day clock exist. The album takes a fish page.
- The loop on one button: *Cast* → the float dips (a buzz: *Vibration* exists) → hold and release the action button to keep the fish in a band until it is landed. Pure functions with a seeded roll, so unit tests and the random player cover it.

**Budget (estimate).** A flat water surface (one draw, its ripple in the shader), rod, line and float: under ten draws and a few thousand triangles. Do not use three's `Water.js` (in the installed three): its mirror draws the scene a second time.

**Level.** As good as our tuning. Play the hook-a-fish demo for pace; do not read its code.

### 2.4 Drone flying

**What exists.** `ThrustPropeller` in the installed `ecctrl/vehicle`: four propellers on an `EcctrlVehicle`, each applying thrust and reaction torque, with a `POSITION` mode that stabilises tilt, yaw and height, and `VehicleInput` with two sticks (`joystickL`, `joystickR`).

**How it hangs on our files.** A pad on the farm with *Fly* on the action button; `Player.tsx` hands the camera to the drone; a ring course is a row of sensors; a photograph is the canvas saved to the album.

**Controls.** Left stick moves, a second stick on the right (where the action buttons are) climbs and turns.

**Budget.** This is the risk. From 15 metres up the whole farm, the lot and the woods are in view together. The edit mode's top view is measured in `05`; a tilted high view is not, needs its own pose there, and may arrive as a debt.

**Runners-up.** None on this stack that I verified. `swift502/Sketchbook` has aeroplanes and helicopters but is on cannon and archived since 2024-10-10.

### 2.5 A countryside to roam

**What exists.** No library gives an open world that fits a phone's budget. What helps:
- `HeightfieldCollider` is exported by the installed `@react-three/rapier` (verified in its declarations): rolling ground without a triangle-mesh collider.
- `three-landscape` (MIT, 153 stars, date not verified): a terrain material (splat maps, triplanar) and an error-bounded terrain mesh; heightmaps must be authored elsewhere, and it says nothing about phones.
- `navcat` (MIT, 313 stars, commits on 2026-12-02): navigation meshes and crowds in pure JavaScript, if people should walk a bigger map. The game's own route finder may be enough.
- folio-2025 shows the scale I would aim for: a small world you drive round with areas to find (its phone behaviour not verified).

**How it would be built.** Grow the track's map outward: a loop road, a village of walk-in rows, a lake (fishing moves here), viewpoints, things to find. Everything in pieces a few metres across so the drawing pass can leave them out; trees as the existing crowds with far copies. The sun's shadow box stays small round the player.

**Level, honestly.** A few hundred metres across, not a streaming world. Effort is mostly content. This is the place the bicycle and the delivery run belong; without it they have nowhere to go.

## 3. Extra ideas found

| Idea | Leans on | Licence | Fit | Effort | Level | Note |
|---|---|---|---|---|---|---|
| Drone (#4) | installed `ecctrl/vehicle` | MIT | farm | M | stabilised quadcopter, ring course | the one extra idea with real installed code |
| Bowling or skittles (#6) | folio-2025 `BowlingArea.js` | MIT | fairground on the lot | S | a working alley | cheapest real mini-game |
| Drive the order yourself (#7) | the vehicle of 2.1 | — | farm + countryside | S after 1 | a timed delivery | reuses the tractor and the orders |
| Sledging in winter (#9) | isaac-mason `arcade-vehicle-controller` | MIT | third map, winter only | S–M after 1 | arcade slide | uses the seasons |
| Pool table in the house (#10) | playpool, ideas only | none seen | the house | M | 8-ball alone | gives the house a game |
| Mini-golf (#11) | golf-world, ideas only | not verified | fairground | M | nine holes | cannon: nothing portable |
| Karts with drift | isaac-mason `arcade-vehicle-controller`; Mario-Kart-3.js for feel only | MIT; unclear | the track | M after 1 | drifting karts against ghosts | rivals would need path-following AI of our own |

Horse riding, kite flying, bug catching, a metal detector, photography on foot, cooking, a rhythm game and animal races: I found no open implementation on a stack near ours for any of them, so by the brief's rule they are not proposed. I ran only one broad search covering horse, kayak, sled and snowboard, so this is "not found", not "does not exist".

## 4. Looked at and dropped

- `pmndrs/racing-game`: cannon, React 18, three 0.139, last commit 2023-02-23.
- `mustache-dev/Mario-Kart-3.js`: no licence file, half done, mouse steering, two rejected packages, a Nintendo name.
- `iaruso/circuit-rush`: no licence shown, cannon, no mobile support by its own README.
- `alexandernanberg/motorsport`: MIT but 14 commits and nothing finished.
- `dammafra/hook-a-fish`: AGPL-3.0.
- `alexbarker234/boat-and-bobber`: no licence file; Colyseus multiplayer.
- `pmndrs/BVHEcctrl`: version 0.0.18, last commit 2025-08-14; a second character body we do not need.
- `pmndrs/viverse`: tied to a platform; licence type not shown; documentation unreachable.
- `swift502/Sketchbook`: cannon; archived 2024-10-10.
- `Vyom-26/Wave-Racer` (boat racing, 190 stars): no licence file; keyboard and gamepad only.
- `silvestroz/tides-of-fortune` (sailing): PolyForm Noncommercial; desktop only.
- `eigu47/playpool`: no licence seen; ideas only.
- three's `Water.js`: a second drawing of the scene for its mirror, against the budget.
- Boats as an activity: no usable source, and real water is the dearest thing to draw.

## 5. Not verified

- **How anything runs on a phone.** No demo was run. `hook-a-fish` says "optimized for mobile"; `circuit-rush` says mobile is not supported; folio-2025 has a touch-stick input file. The rest say nothing.
- **The forum threads** (Terrain Rider, M/DRIVE, FLOAT, Pusula): `discourse.threejs.org` is outside this session's allowed network. Whether Terrain Rider's source is public is unknown; allow that host to check. `pmndrs.github.io` is blocked too.
- **folio-2025's assets licence.** `license.md` is the MIT text and speaks only of "the Software"; nothing separate for models and sounds. We would take numbers and ideas only.
- **Mario-Kart-3.js's licence**: a README badge only.
- **The versions of three and R3F in isaac-mason's sketches**: the root `package.json` shows only a Rapier resolution (^0.19.2) and no `license` field; the repository page says MIT.
- **`three-landscape`'s last commit and peer versions; `golf-world`, `R3F-Car-Racing`, `super-car-racing-three`**: seen in search results only.
- **The `car` example in `@react-three/rapier`'s demo folder**: the folder exists; its code was not opened.
- **`ecctrl/vehicle` at a low frame rate**: whether it applies forces per frame as the character's float spring did. To test in the spike.
- **Last-commit dates** for hook-a-fish, boat-and-bobber, circuit-rush, motorsport, viverse, playpool, Wave-Racer, tides-of-fortune: not read.
- **Every effort and budget number for new content**: estimates.

## 6. Sources

Read in this project: `CLAUDE.md`, `README.md`, `package.json`, `update-v1/REUSE.md`, `.claude/rules/drawing.md`, `actions.md`, `buildings.md`, `src/lib/profile.ts`, `src/lib/world.ts`, `src/lib/stick.ts`, `src/data/maps.ts`, `src/scene/travel.ts`, parts of `src/scene/Player.tsx`, `src/scene/Experience.tsx`, `src/models/car.ts`, `src/data/sunBox.ts`; `node_modules/ecctrl` (package.json, README, CHANGELOG, NOTICE, `dist/vehicle.d.ts`, `dist/vehicles/types.d.ts`), `node_modules/@dimforge/rapier3d-compat` (`.d.ts`), `node_modules/@react-three/rapier` (declarations), `node_modules/three/examples/jsm`.

Opened on the web:
- https://github.com/pmndrs/ecctrl · https://github.com/pmndrs/ecctrl/commits/main.atom
- https://github.com/pmndrs/racing-game · https://raw.githubusercontent.com/pmndrs/racing-game/main/package.json · https://github.com/pmndrs/racing-game/commits/main.atom
- https://github.com/brunosimon/folio-2025 · https://raw.githubusercontent.com/brunosimon/folio-2025/main/package.json · https://raw.githubusercontent.com/brunosimon/folio-2025/main/license.md · https://raw.githubusercontent.com/brunosimon/folio-2025/main/readme.md · https://raw.githubusercontent.com/brunosimon/folio-2025/main/sources/Game/Physics/PhysicsVehicle.js · https://github.com/brunosimon/folio-2025/tree/main/sources/Game/World/Areas · https://github.com/brunosimon/folio-2025/tree/main/sources/Game/Inputs · https://github.com/brunosimon/folio-2025/commits/main.atom
- https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/physics_rapier_vehicle_controller.html
- https://github.com/isaac-mason/sketches · https://github.com/isaac-mason/sketches/tree/main/sketches · https://github.com/isaac-mason/sketches/tree/main/sketches/rapier · https://github.com/isaac-mason/sketches/tree/main/sketches/rapier/arcade-vehicle-controller · https://github.com/isaac-mason/sketches/tree/main/sketches/rapier/arcade-vehicle-controller/src · https://raw.githubusercontent.com/isaac-mason/sketches/main/sketches/rapier/arcade-vehicle-controller/src/sketch.tsx · https://raw.githubusercontent.com/isaac-mason/sketches/main/sketches/rapier/dynamic-raycast-vehicle-controller/src/sketch.tsx · https://raw.githubusercontent.com/isaac-mason/sketches/main/sketches/rapier/dynamic-raycast-vehicle-controller/src/use-vehicle-controller.ts · https://raw.githubusercontent.com/isaac-mason/sketches/main/package.json · https://github.com/isaac-mason/sketches/commits/main.atom
- https://github.com/Lunakepio/Mario-Kart-3.js (redirects to mustache-dev) · https://raw.githubusercontent.com/mustache-dev/Mario-Kart-3.js/main/package.json · https://raw.githubusercontent.com/mustache-dev/Mario-Kart-3.js/main/README.md · https://raw.githubusercontent.com/mustache-dev/Mario-Kart-3.js/main/LICENSE (404) · https://github.com/mustache-dev/Mario-Kart-3.js/commits/main.atom · https://github.com/Lunakepio/Mario-JS (404)
- https://github.com/iaruso/circuit-rush · https://github.com/alexandernanberg/motorsport
- https://github.com/dammafra/hook-a-fish · https://github.com/alexbarker234/boat-and-bobber
- https://github.com/pmndrs/BVHEcctrl · https://github.com/pmndrs/BVHEcctrl/commits/main.atom · https://github.com/pmndrs/viverse
- https://github.com/pmndrs/react-three-rapier/tree/main/demo/src/examples
- https://github.com/swift502/Sketchbook · https://github.com/isaac-mason/navcat · https://github.com/isaac-mason/navcat/commits/main.atom · https://github.com/nwpointer/three-landscape
- https://github.com/eigu47/playpool · https://github.com/Vyom-26/Wave-Racer · https://github.com/silvestroz/tides-of-fortune
- Could not be reached: https://discourse.threejs.org/t/terrain-rider-physics-based-mountain-bike-game/92934 · https://discourse.threejs.org/t/m-drive-a-three-js-arcade-racer-with-rapier-physics-nitro-and-cinematic-stunts/96147 · https://pmndrs.github.io/viverse/tutorials/simple-game
- Fourteen web searches with generic words only (kart racing, fishing, bicycle, parkour, open-world terrain, mini-golf, bowling and marble, boats, a crossy-road clone, tutorial repositories); their result lists named the repositories above.
