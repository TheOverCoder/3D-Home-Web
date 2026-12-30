# 3D Home

A walkable 3D farm and house for the web. Plant, water and harvest, look after animals, make goods at machines, keep it
all in a silo and a barn you build bigger, sell to the line of buyers at the gate, send orders off on the tractor, buy
more land. The market, the neighbours, a race track and three old gates to other worlds are past the gate; the house is
bought, driven to by car and furnished as you like.
Static build, deployable on GitHub Pages.

**Stack:** Vite · React 19 · TypeScript · three.js · @react-three/fiber · drei · Rapier (physics) · ecctrl (character controller) ·
postprocessing (N8AO, depth of field, bloom, AgX) · zustand.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build → dist/
npm run preview
npm run check      # types (tsc), lint (oxlint), unit tests (Vitest) and the format check: about a minute and a quarter; CI runs it on every push
npm test           # the unit tests alone (src/**/*.test.ts, Node, no browser); npm run test:watch reruns them on save
npm run lint       # oxlint (.oxlintrc.json), with the type-aware rules
npm run format     # Prettier (.prettierrc.json) on the TypeScript and scripts; the CSS keeps its compact one-line rules
npm run test:e2e   # the whole Playwright end-to-end suite (about two hours; see tests/README.md)
node scripts/affected-specs.mjs --run              # only the specs your change reaches, as CI does on a push
npm run sim        # the simulated player: the farm's pace, prices and income in numbers (src/sim)
node scripts/content-index.mjs                     # after adding a folder to src/content (its README.md)
npm run lab        # the design lab: the interface's references on phone frames, chosen before they go in (lab/README.md)
npm run lab:build  # the lab ready to publish as a link of its own → dist-lab/
node scripts/lab-shots.mjs <board> <dir>          # every variant of a board side by side, per state and screen
node scripts/lab-film.mjs <board> <variant> <png>  # an animation frame by frame at exact times
```

Node 22.12 or newer (Vitest 5 needs it).

Add `?debug` to the URL to expose `window.__home` (store, player state, `teleport(x,y,z)`, `farm` with `tick(seconds)` to fast-forward the garden, `walk` to walk to a thing (and the way to it, found at once), the `loader`, `music` and save `slots`), `?quality=high|medium|low` to pin graphics, `?light` for light graphics, and `?nosw` to run without the service worker.

Developer tools (`src/debug/`), loaded only when asked for:

- `?check`: the phone check (`src/debug/checkRun.ts`) — open it on a phone and wait up to three minutes: the game plays by itself on a busy farm made in memory (the farm and settings kept on the device are neither read nor written, `src/lib/checkMode.ts`), turning in the yard on each preset (Best, Balanced, Fast) by day and at night with the lamps lit, and shows the frames really drawn, a verdict and *Copy result*. With `&send=eu.phc_…` (a PostHog project's public token) the result is also sent there; without it nothing leaves the page.
- `?fps`: a counter of the frames really drawn (`src/scene/frameRate.tsx`).
- `?tune`: a live tuning panel (lil-gui, `src/debug/Tune.tsx`) — the farm's timers and prices, the film look and the lights, this device's profile per tier, a line with frames per second, draw calls and triangles (counted as `05-budget` counts them), and *Copy changes*: what you changed, as JSON to write back into the code (also in the console). It works on a phone too; `?debug&tune` gives both.
- `?console`: a console, storage, network and elements view on the page itself (eruda, `src/debug/console.ts`), for a phone with no developer tools at hand.
- `?debug&stress=10&nocap&people=32`: ten times the farm's most of every animal and buyer, drawn in place with the game's own models (`src/debug/Stress.tsx`); `nocap` lifts the room limit so a room takes what fits on its floor, `people` sizes the buyers' crowd. For measuring (`05-budget` walks it); read only with `?debug`.
- `?admin`: the admin dashboard (`src/admin/AdminPage.tsx`) — every price of the game (`?prices` opens it there), the week's events (each to turn off, its weekdays, hours and strength), everything set as one settings document to copy and paste, and links to the tools' pages. It sets this device only: the document is kept on it (`src/admin/source.ts`, the one door a server could stand behind later) and put in as the farm starts; `?debug&settings=on` puts it in on a debug page too.
- Players never download these, nor the pages `?gallery`, `?furniture` and `?items`: each is a chunk of its own (`dev-*`, `Gallery-*`), left out of the loader's list and the service worker's (`vite.config.ts`).

## Controls

`WASD`/arrows walk · `Shift` run · `Space` jump · mouse to look (click the scene to capture the pointer; dragging also works) · `E` interact with what is in the view — or, looking at nothing, with the nearest thing within reach (the view turns to it) · `V` first/third person · `B` the farm's edit mode, or decorating in the house (`R` turns what is picked) · `G` the gear or price tag on what you look at · `H` what the top of the screen shows · `Esc` close a screen or the edit mode, or open the settings.
The menu in the top corner opens the daily gift, the farm news, the album, the edit mode, what the top shows, and the settings ⚙: a drawer with the shortcut list and the settings
(camera, field of view, look speed, invert Y, walking sway, sound and volume, the graphics (a quality and its switches, depth of field, atmosphere, film grain, the frame rate), interface size, cinema bars) — all remembered between visits.
A faint ring marks whatever `E` would act on, and on the farm the prompt shows what it does in pictures, not a sentence — the thing with how many beside it (the bottle of milk ×3, lettuces ×16 from every ripe bed in reach), a coin chip where coins change hands, on a computer the verb's coloured mark on its corner (a basket to take, a can to water) — with an arrow when it is beside or behind you; opening a screen eases the view onto it and hands control back when it closes.
Looking down in first person shows your own body and hands. If something looks wrong, ⚙ → *Copy diagnostics* puts a report (GPU, browser, position, recent errors) on the clipboard. On phones and tablets a stick (bottom left), a round action button under the right thumb and a jump button appear, sized to the screen and kept clear of notches; drag anywhere on the scene to look. The stick comes to wherever the thumb lands round its corner, so the first touch never pushes it by itself; a little push walks, and past the ring on its base you run (the ring lights up and the knob shows a runner). Over it, three round buttons: **look where you walk** (on, the view turns towards where you walk with the stick, faster the more it leans to a side, never when you walk backwards; remembered, and in ⚙ too), **walk on** (straight ahead by itself until you take the stick, use something, open a panel or walk into a wall; it also shows pressed while a compass mark walks you somewhere, and then stops that) and **turn round** (half a turn, eased). The action button shows what it will do (the verb, with a small picture of the crop or the thing) and works on what you look at or, if you look at nothing, on the best thing within reach — ready to pick first, then what needs water — turning you towards it as it does; up to two smaller buttons beside it offer the next things within reach. The layout follows how the phone is held: upright, the smaller buttons stack above and the action label sits over all the controls; on its side, they fan out to the left, the jump button goes above, the label sits between the stick and the buttons, and farm panels slide in as a sheet from the right so the yard stays in view. The scene takes every drag itself (no browser zoom, scroll or pull-to-refresh), and a second finger never makes the view jump.

## What is in the box

| | |
|---|---|
| **Rooms** | Studio, kitchen, living room, bedroom — floor plan, doorways, lamps, pickups and spawn live in `src/data/layout.ts`. |
| **Decorating** | Where the furniture stands is part of the farm's save (`src/home/`): indoors, `B` (or the ✥ button) flies the camera up over the room you are in — the ceiling goes, the near walls fade. Tap a piece to pick it, then drag it (with a mouse, press and drag): its outline is green where it fits and red where it does not, with why in a few words (*On the sofa*, *Through the wall*, *In the door's way*, *Covers the window*, *This room is full*) — it only goes down where it fits. Blocking the way is yours to choose: a piece (the standing lamp too) may stand in front of a doorway or right in its opening, its outline amber with a word (*Blocks the way to the studio*). **The shell:** the doorways, the windows and the garden door are on the card too — tap one (its strip across the wall shows blue) and drag it along its wall, or step it with the card's arrows (a window round the corner of its room, the garden door to the living room's west wall); *Close it* makes a doorway or a window wall, *Open it* opens it again; nothing slides through a corner, a junction or another opening, nor where something stands or hangs in its way. What hangs on the walls — pictures, the mirror, the clock, the radiator, the switches and sockets, the screens (each with its hologram's stand) — is picked and dragged along the walls the same way. The card's *Walls* paints the room in view (its own side of every wall) from thirteen colours, and *Floor* lays wood, tiles, carpet or stone, each with its own footsteps; free, and undo goes back. The walls, their colliders, the doors, the light through the windows, the drawing pass's portals and the way the walk-to finds all follow (`src/home/shell.ts`). A room holds what it can draw within the phone's budget: each kind of piece has a weight (its model's triangles, `src/home/catalogue.ts`) and a room takes up to 60k (`ROOM_WEIGHT`, `src/home/layout.ts`) — a few more of the big upholstered pieces, many more of the light ones; an older save over it keeps its newest pieces in storage. *Turn* (`R`) and *Put away* (`Delete`) the picked piece; what is in storage is a row of pictures on the card, a tap stands one in the room again. The room chips fly to another room; drag the floor to look round, pinch or scroll to come closer; undo (`Ctrl+Z`) goes back a step, a purchase included (its coins come back). The *Shop* sells sofas, chairs, tables, beds, storage, plants, rugs and pictures, a mirror and a clock for the walls, each with its picture (drawn from the piece itself) and price; a piece opens a card that asks first, and once bought it stands in the room you look at, picked, ready to drag. The lamps, the things to pick up and the small things on tables go where their piece goes; the fitted kitchen stays. |
| **Screens** | Each room has a dashboard-style wall screen that powers on as you enter, and a pedestal hologram of its own kind (orbit rings, fanned project cards, progress rings, a connection globe) revealed as you approach. `E` opens a glass two-column panel with tabs, stats, cards, timelines and a contact call to action (keyboard, swipe and mobile bottom-sheet friendly). While a panel is open the house stops rendering behind it (its last frame stays under the blur), so the panel gets the whole machine. Everything is edited in one file, `src/data/screens.ts` (guide at its top) — **current copy is placeholder**. |
| **The farm and all that is past its gate** | Its own section, below. |
| **Models** | The farm's animals, people and crops are modelled in code with a small kit of our own (`src/lib/sculpt`), not downloaded: cows in three coats (black-and-white, a Jersey, white-and-brown) with hocks, udders, horns and a tail switch; sheep whose fleece grows back after shearing over a lean, shorn body, four face colours; hens in four colours and a rooster with comb, wattles, golden hackles and a sickle tail; buyers with faces (eyes, brows, nose, mouth, ears), five hair styles, four hats and wicker baskets, the market's manager in a tie and the contractor in a hard hat; and every crop at every stage — frilly lettuces round a heart, carrot fronds over orange shoulders, strawberries with seeds under a ruff of sepals, tomatoes with their calyx, corn cobs in the husk, wheat ears, jointed cane, ribbed pumpkins, lemons and eggs; and the farm's buildings — the clay oven, a board-and-batten hen house with a shingled roof, a pop-hole and a ramp, board troughs with water in them, a silo of corrugated steel with a cone roof, a ladder and a timber door, a red barn under a gambrel roof with braced doors, a hayloft door and a cupola, the order office with its desk, computer and chair, crates and a pallet, a farm gate; a small green tractor with a sunshade, wheels that turn as it rolls, a carrier for the crates and its driver (one of the farm's people, seated); a small red hatchback; the estate office in painted weatherboards, its agent seated at his desk; the big trees round the farm, in its garden's corners, in the house's garden and in the countryside round it in four kinds (round oaks, white birches, tall poplars, tiered pines), each crown one skin over its lumps, lit as one mass; nine scarecrows for the farm's decoration in three styles of three — straw and patches (sack heads with stitched faces: a farmer in a straw hat and dungarees, a haymaker with a pitchfork, a little one holding up a sunflower), the harvest (a carved pumpkin whose face glows at night with a crow on its arm, a witch with a white pumpkin head, a carrot nose and a broom, a striped squash in a flat cap with two crows) and ribbons and shine (painted linen faces: one waving a stick of ribbons, one with a pinwheel in each hand, one in a saucepan hat with pie tins hanging from its arms); and the goods pictured, the six building materials among them (bricks, planks, nails, iron bars, a bolt and its nut, logs). One instanced draw per part for the whole herd, flock, crowd or garden. Open the site with **`?gallery`** to see every model in the game's light, moving as it does in the game, with the kit's **checks** for each: every piece must hold on to its model (a mouth on its face, a head on its neck, a tomato on its stalk) and every model must stand on its ground, in every variant and pose — anything apart or floating is listed there, warned about in the console while developing, and fails the test suite. |
| **Interactions** | Pick up / put down items (physics bodies you can also push), toggle lamps, open the hinged kitchen↔bedroom door. Add more with `useInteractable` (`src/lib/interaction.ts`). |
| **Sound** | Procedural WebAudio, no files: footsteps by floor (wood, tile, carpet), jumps and landings, lamp switch, door, pickups and knocks, screen chime, UI clicks and a quiet room tone (`src/audio/`). Starts on the first click; mute/volume in the settings. |
| **Character** | Physics capsule (ecctrl) with a frame-rate independent float and acceleration, so walking feels the same at 30 or 144 fps. From outside you are drawn by the people engine that draws the buyers and the neighbours (`src/models/person.ts`), in the clothes the wardrobe has on you; a `character.glb` with its `animations.glb` would take its place. |
| **Camera** | **First person by default**: eye height, neck pitch, walking sway, your own body, arms and hands when you look down, interaction by aim (no crosshair). `V` switches to a third-person orbit camera where walls and the roof fade out of the way. |
| **Look** | A cinematic grade rather than a bright render: low-key IBL + a warm sun, per-room moods (cooler studio, warm living room) with light that fades smoothly as you cross doorways, soft sun shafts through the south/east windows, exponential haze for depth, contact AO, a focus-following depth of field, bloom on lamps and screens, AgX tone mapping, a gentle grade, vignette and grain. |
| **Detail** | Real PBR props (velvet sofa, slipper chair, damask accent chair, silk pouf, plant, teacup, water bottle — Khronos glTF Sample Assets) and a photographed fabric weave (Poly Haven); the rest uses physically sized procedural materials (veneer, fabric, leather, brushed metal, stone, satin paint) projected in metres, and the rooms are dressed with books, laptop, clock, kitchenware, pendant lights, radiators, switches and more (`src/scene/Dressing.tsx`). Outside the windows: lawn, hedges, a timber fence, shrubs and trees. |
| **Start & loading** | The page shell (the intro) is under 160 KB compressed (156.7 KB measured) and shows at once; the 3D engine, physics, models and sky light download behind it (the sky light is a 106 KB JPEG with a gain map that gives back its full range of light, made from the 1.5 MB HDR by `scripts/hdr-to-gainmap.mjs`). Added to a phone's home screen it is an app of its own that opens full screen, with its icon (`public/manifest.webmanifest`). The loading card names each step — downloading (MB of MB, speed, time left), building the house, preparing the graphics — with the list of files on request, then how long it took and how much came from the device. The build writes the list (`assets-manifest.json`, from `vite.config.ts`) and a service worker (`sw.js`) that keeps every file on the device: content-hashed files are served from there straight away, the page itself is fetched fresh when online (so a new version shows up at once) and from the device when offline, and an update carries the unchanged files over. Shaders compile in parallel where the browser can, and textures go up to the GPU a few per frame (`src/scene/Warmup.tsx`) instead of one long burst. |
| **Phones vs computers** | One file decides what each kind of device gets (`src/lib/profile.ts`): pixel ratio, multisampling, AO, shadow-map size, bloom, lens effects, generated-surface size (512² on a computer, 256² on a phone), a cap for downloaded and model textures (scaled down on the phone before upload, `src/lib/textureBudget.ts`), the HDR sky, and the GPU power hint. Phones start on Medium (Low with ≤ 4 GB of memory); computers keep the full chain. **Light graphics** (Settings, or `?light`) is the lightest start that still looks like the house. |
| **Recovery** | A browser short of graphics memory drops the WebGL context — on a phone with many tabs it can happen before the first frame. The scene then starts again by itself on a fresh context: in light graphics if it never got going (and says so on the intro), or as it was, where you stood, mid-game. Only if that fails does the intro explain why (download, graphics, WebAssembly or other), with *Try again*, *Try light graphics* and *Copy details* (`src/lib/startup.ts`). A body thrown out of the world comes back to the start. |
| **Saves & music** | Three farms kept in the browser, no account: pick one to play, save one as a file on the device (a backup, or to move it to another device), load one from a file (checked and made safe like any save), or clear one — on the intro under *Saves*. The intro also has quick settings (graphics, light graphics, sound, music, storage: how much is kept on the device, *Keep it* to protect it from clean-ups, *Free up space*) and a music player: four tracks composed in the browser as they play (no downloads), with play/pause, previous/next and volume — also in the in-game settings. |
| **Quality** | Settings → Graphics: Auto / Fast / Balanced / Best. Auto guesses from the device (the GPU's name, its memory, and on a first visit what the browser's WebGPU adapter says of it) and moves one step at a time with the frame rate. A quality gives every switch its value for this device (`src/lib/profile.ts`, `src/lib/graphics.ts`): sharpness (a computer 1 to 1.5 buffer pixels a CSS pixel, a phone 1.25 to 2, with its edges smoothed in a pass), shadows, soft shading (AO), lamp light (how many of the farm's lights — its lamps, torches and fires, the oven's too while it bakes — give real light at night), smooth edges and glow. Each switch says what it costs in speed (Heavy, Medium, Light), and one set by hand stays over the quality until *Clear* or another quality is picked. The game draws with WebGL; WebGPU is only asked what the device is. The sun shadow map is only re-rendered when something that casts a shadow moves, and static geometry is merged into a few draws. Each frame leaves out what cannot be seen and nothing else: in first person the rooms and the farm are drawn only through the doorways and windows in view, the herds and the line of buyers model by model, and the sun's shadow map only where a window lets sunlight in; in every other view what lies wholly behind one of the house's walls is not drawn — the same picture, pixel for pixel (`src/lib/visibility`, checked by `16-view`). Every tier guards against bad pixels: materials clamp what they write and a cheap pass cleans the frame before anything blurs it, because a single NaN/overflowing pixel (some phone GPUs produce them) used to be smeared by the bloom into a large black rectangle or a black screen (`src/lib/hdrGuard.ts`). |

## The farm

Farm and house are two maps; the car drives between them, and the farm runs on while you are in the house. A new farm
starts on the farm. The rules of each area are in `.claude/rules/`; the numbers are in `src/farm/data.ts`.

### Growing, animals, machines

- **Beds.** Six raised beds along a gravel path to begin with (two of them staked out, built for 30 coins); more come with
  the plots and meadows you buy. Fifteen crops, from a 45-second lettuce to cotton of 8 hours, open level by level. Plant
  from the seed packets (you buy as you sow; `1`–`9` on a keyboard), water when a bed shows the droplet (growth stops on
  dry soil), harvest when it sparkles. The gear on a bed (`G`) sets the crop it always grows; the button then buys and
  plants it.
- **One press does what is in reach:** every ripe bed within reach is harvested together, every dry one watered. Reach is
  measured on the ground from the edge of a thing (a bed: 1.5 m from its frame).
- **The button only offers what one press does here.** What is only growing or working says how long, and is no button.
- **Animals.** Hens and a rooster in a run, cows in a pasture that give milk, sheep in a fold whose fleece shows how much
  wool they carry. More of each are bought. A herd grown to six hens, three cows or four sheep opens its tool (the coop, the
  milk bucket, the shears and wool basket): one panel at the fence that collects from all of them, with upgrades and styles of its own.
- **Trees, bushes and beehives.** A lemon tree from the start; apples, oranges, cherries, blueberries, raspberries and
  honey from plants and hives bought in the edit mode's shop.
- **Machines.** The loom is there from the start (fleeces into cloth, scarves, blankets, quilts, tapestries). The rest are bought
  once each at their level: the mill (sugar, flour), the clay oven (cakes, pies, bread), the dairy, the jam kettle, and
  the kitchen lane's stations west of the path (salad bar, juicer, yeast shelf, vinegar cask, pickling bench, sandwich
  bar, soup pot, pizza oven). Each has a panel with its recipes and a queue of jobs, three places to begin with and up to
  twelve.
- **The silo and the barn** (`src/farm/storage.ts`, `STORES`): the silo keeps what grows, the barn what animals and
  machines give and the building materials. Each holds 50 at level 1 and 50 more a level, with no end; a level takes coins
  and three materials (the barn bricks, planks and nails, the silo iron bars, bolts and logs). What is collected goes in
  only while there is room, and nothing is ever thrown away: what does not fit waits where it is. *Make room* sells for a
  tenth of the fair price, the worst price on the farm. An old save keeps everything it had, even past full.
- **Surprises.** The six building materials come as surprises, each as likely: with one buyer in two and one order in two,
  and at 5 % with each egg, milk and fleece collected, each bed harvested and each picking. They go into the barn, full or
  not.
- **Growing the farm.** Plots and meadows, animals, sprinklers and a compost bin (bigger harvests) are bought at the plot's
  price tag or in the shed's farm shop. Spending is never on the button you water with: a price tag opens a card that asks
  first.
- **Edit mode** (`B`): the camera flies up over the farm, north at the top. Drag the pens, the trees, the machines, the
  silo, the barn, the beds or a piece of decoration to a free spot: green where it fits, red where it does not, with why;
  its fences, colliders and what you do there come along. Meadows beyond the hedge are for sale: the hedge, the fence and
  the woods move out round the new land. Its shop sells decoration, fruit plants and machines. Where everything stands is
  part of the save (`src/farm/layout.ts`).

### Selling

- **Buyers** walk up the lane and queue outside the gate, each with a speech bubble (what they want, what they offer), and
  wait until you serve them. Five places and a new buyer every two minutes to begin with; upgrades bring fifteen places and
  one every thirty seconds. The panel lists the line, says whether a price is generous, fair or low, and sells to one, to
  everyone you have enough for, or sends someone away.
- **Orders and the tractor.** The order board is on the computer of the small office in the west yard. An order asks for one
  to nine kinds of goods and pays a quarter over their fair price; there is no time limit. *Put in* moves what you have
  into it, *Send* pays at once; ✕ declines it and gives back what was put in. Three orders and a ten-minute wait to begin
  with, up to nine and down to five minutes. The tractor loads the crates, drives out through a gate in the west hedge and
  comes back; its trip follows the farm's clock, so it goes on after a reload.
- **The market** across the lane. A manager in its back room buys any good at 20 % of its price (upgrades: up to 40 %).
  Then the shop is for sale (1500): you run it from its shelves, three places to begin with and up to sixteen, three of a
  good on each, priced from 90 % to 300 % — the higher the price, the less likely a shopper takes it. A plate over each
  place says how it stands, one card a place sets its good and price, *Stock all* and *Fill the free places* do the rest,
  and the till is on the compass when it has filled. Three late upgrades (`LADDERS`: `depth`, `fame`, `clerk`): *Deeper
  shelves*, *A name in town*, *A shop assistant* who fills a place that ran short, at home or away.
- **The contractor**, at his cabin's window morning, noon and evening, buys building materials at 10 coins each and sells
  three a day at 100 (his upgrades: five a day, down to 50), first what your next store level is short of.
- **The estate office** (open 8:00 – 16:00) sells you the house for 4000 coins, and the *Treasure map*. **The car dealer**
  (9:00 – 17:00) sells paints for your car. The car park grows with the farm's traffic.
- **Treasure chests.** One small iron-bound chest hides at one of some thirty places on the farm's map
  (`src/data/chestSpots.ts`); within a few metres it glints and tinks. It gives one random find (`src/farm/chests.ts`:
  coins, goods, building materials, now and then a decoration or a piece of furniture); 45 minutes later another stands
  elsewhere. The *Treasure map* (three steps, levels 14, 20 and 26) adds one chest at a time, up to four.
- **Driving** (`src/drive`). The track is a third map where you only drive: a race against the clock from level 5, and from
  level 8 special orders you deliver yourself on the tractor. The garage in the tractor's yard makes it faster and tougher.

### The days, and what a player collects

- **The compass** across the top turns as you turn and shows what is ready farther off, a mark for each kind with how many,
  and at the edge what is behind you. **Take me there:** tap a mark and you walk there by yourself, the way found round
  whatever stands between (`src/lib/route`); the stick, a key, a panel or a second tap stops it. **The top of the screen**
  has three views (`H`): everything, only the compass, or nothing.
- **Levels.** Everything you do on the farm is worth XP (`XP`, `src/farm/xp.ts`). There are 500 levels; a level's coins and
  a building material come in by themselves as it is reached, and from level 5 each level has four gift boxes to open on its
  card. What a level opens is a row of `UNLOCKS`.
- **Goals:** ladders that never end (`src/farm/goals.ts`), claimed on the goals board for coins and the building material
  your next store level is shortest of. The trophy at the top says what is next.
- **Daily gift:** a card once a day played, on a week of seven gifts, the seventh the big one. The week waits through any
  time away, a gift not claimed joins the next one, and a return after two whole days away brings a welcome-back gift.
- **The album** (deeds, a garment a page), **the season road** (ten stops a season, fed by XP) and **the wardrobe** in the
  bedroom (a garment every fifth level): `.claude/rules/progress.md`.
- **A new farm's first steps** are told by the farmer in a hint under the compass; they can be skipped.
- **The week's events** (delivery day, the lucky draw and others) are in the farm news; `?admin` edits them.
- **The neighbours** (`src/farm/people`) come to the gate, write letters to the mailbox and tell a story in chapters. The
  characters speak with the device's own voices (`src/talk`), and big moments play a short film (`src/film`).
- **The day** is 20 minutes: morning, noon, evening, night, each with its light, its clock at the top. **The year** is four
  seasons of seven days played each, with weather (`.claude/rules/seasons.md`); both only ever help.
- **Time away.** The farm keeps going while the page is closed or hidden, for up to 24 hours, and is saved in the browser.
  After two minutes or more away a card says what happened, what needs you, and what is next.
- **The drive** between the maps plays a few seconds' film in the game's own scene; a tap skips it, and with less motion it
  is one still.
- **Small effects** (three.quarks, a chunk of its own loaded once the game plays): splashes, sparkles, dust, coins that fly
  to their chip. None for a player who asks for less motion, half as many on light graphics.
- **People** are rolled from one table (build, height, skin, eyes, five hair styles, four hats, clothes): over 600 000 looks.

### The street and the brook's park

West of the car park the lane ends at a street: a roadway between two paved sidewalks with lamp posts and a bench, a zebra crossing on the lane's axis, and the street going on into the haze both ways, so the map does not end at a wall of trees. Across it is somewhere to walk to (`src/data/stroll.ts`, `src/farm/Stroll.tsx`): a gravel square with a signpost and a bench, a path to a viewpoint before a **waterfall** that comes over a ledge of broken rock into a pool, a brook running from it under a wooden footbridge to a pond with a jetty, reeds and water lilies, a round path past a meadow of wild flowers, trees, benches and lamp posts along the ways. The water moves (ripples on the pond, streaks down the brook, white water down the fall, foam where it lands) and is heard as you come near; you cannot wade in it. Planks, paving and gravel sound different underfoot. **People** are out in it, a dozen of them, and each lives a small day by the farm's hour (written ahead by the living world's brain, `src/life`, `src/farm/life`): a couple who stop on the bridge, a reader on a bench, runners on the sidewalks, one who feeds the birds, a nurse home from her shift, a night owl; each walks in a way of their own, stops to talk with who they know, goes home from the rain, looks up as you pass, nods, waves and makes way. Life only: they buy and say nothing. **By season:** the meadow blooms in spring and summer, thins in autumn, and in winter the snow lies on the grass, the rocks and the sidewalks while the paths and the roadway are swept and the pond freezes over. **At night** the lamp posts glow and light the ground round you with real light while you are out among them.

**Neighbours come by.** Once a farm day, a neighbour you have met comes up the lane and in through the garden gate, looks at your crops, reaches over a pen's fence, sits on a bench you put down, and greets you as you come near; at most two at once. They take and change nothing (`src/farm/people/day.ts`).

**The old corner.** Under the oak at the round path's south-east bend is a small place nobody has kept: two benches, one on its back, planters, a leaning fence, a dark lantern, flagstones under weeds and moss. The action button brings it back a press at a time (clear, wash, mend, paint, plant: three presses each), and every press changes something you see. It costs nothing and pays nothing; it stays as you left it, and from the next morning people of the park come and sit in it (`src/data/corner.ts`, `src/models/corner.ts`).

### The old gates and the wilds

Past the street's south end three weathered arches stand round an old plaza; from level 30 each is the way into a world of its own (`src/wilds/`), worked out from where you stand, so it goes on without an end and is the same on every visit. **The desert:** dunes, acacias, oases and hamlets; once in five hours a caravan's leader asks you to walk five strayed camels home, hands you an old map with a cross to dig at, or sends you round the trail to light the caravan's seven lamps one after another against the clock. **The wild country:** woods, meadows and ponds, no mission: glades to plant in and gather from later, mushrooms and berries to pick, all carried in a bag (20 places, bought up to 50 and, dearly, to 100); now and then a sight to walk to with something in it (a hollow oak, a fallen mill, a ring of stones, a bee tree). **The village:** six cottages round a square, each with its villager's own room, one open to you and the rest bought one by one; a "!" over a roof is a villager who asks for something from the farm for a while, given straight from the silo and the barn for coins, XP and a thing. After three favours a villager tells you a wish of their own; the fourth and last brings a piece for the farm that nobody sells.

## Assets

The scene runs entirely on placeholders and picks up real assets as they are dropped into `src/assets/`.
See [`src/assets/README.md`](src/assets/README.md) for file names, the recommended sources, and the compression pipeline
(`npm run assets:optimize`). Verified with synthetic GLBs: character fitting/grounding, clip mapping
(Idle/Walk/Jog), meshopt-compressed models, and a trimesh-collider house.

Real assets come from anything reachable from the build machine: `npm run assets:fetch` downloads the rows of `scripts/assets.manifest.json` (public GitHub repositories work everywhere; Poly Haven needs network access to polyhaven.com).

Credits: [`CREDITS.md`](CREDITS.md) — update it (and `src/data/credits.ts`) whenever an asset is added; CC-BY needs attribution.

## The look (interface)

(The rules in force: `.claude/rules/interface.md`.) A casual game's look, in plain CSS (`src/styles.css`, tokens at the top): cream paper sheets for anything you read, chunky pill buttons that sink onto their lip when pressed, one sun-yellow button for the main action of a view (green to confirm a sale, red only to destroy), dark chips over the 3D scene (coins, prompts). **Fredoka** for titles, buttons and the words on the action buttons; **Nunito** for text and every number (its digits are all one width); both self-hosted (`@fontsource-variable`, SIL OFL), Fredoka also carrying Hebrew. **Phosphor** glyphs for the interface (`src/ui/glyphs.ts`, bold or fill), **Fluent Emoji 3D** art for what is not one of the farm's goods — the coin, the start screen's buttons, the shop's animals and upgrades, panel headers, a surprise's gift, the order board's clipboard, the tractor (`src/ui/art.ts`, 128 px WebP, about 4 KB each). The farm's **goods** have pictures of their own, drawn from their models in the same soft 3D look: each good is a small model in `src/models/goods.ts` (a strawberry, a sheaf of wheat, a sack of flour, the cakes…), `src/models/itemArt.ts` lights and frames it, and `node scripts/render-item-art.mjs` (with the dev server up; `?items` shows them) saves them as 256 px WebP files in `src/assets/items` (about 7 KB each), which every panel, chip, toast, action button and speech bubble shows (`src/farm/icons.ts`). The silo and the barn are pictured the same way, from their models. Wherever goods change hands or go into a machine — a buyer's order, the silo and the barn, an order on the office's board, what the oven takes, the compass — a good's picture carries how many in a small see-through round badge (`src/ui/ItemPic.tsx`). Rules: a panel is a picture, a title of a few words, a row of chips and at most one line of text; at most two buttons, Cancel first and the action last with its price on it; buttons 44 px or more; text 15 px or more, never under 13; contrast checked against WCAG (ink on paper 12.8:1, ink on sun 8.9:1, white on green 4.6:1).

## Making models (the sculpt kit)

(What a model must keep to, and the budget: `.claude/rules/drawing.md`.) Models are built in code from a few shapes, painted per vertex and drawn instanced (`src/lib/sculpt`, examples in `src/models`):

1. **Shapes** — `loft` (elliptical rings along a spine: bodies, heads, limbs, fruit; `round` closes an end with a smooth dome, `shape` changes the cross-section, `squircle` squares it), `lathe` (round about the vertical: fruit, pots, hats, eggs), `tube` (stems, tails, horns), `blade` (leaves: outline, fold, bend, frilled or toothed edges), `blob` (lumps: wool, a lettuce heart), `ellipsoid` (eyes, beads). `place` moves, turns and scales; `merge` joins; `keep` cuts away (a hair line). **Close every end** that is not buried in another piece: a radius of 0 at a tip closes it at a point (and costs fewer triangles), `round` with a dome, `caps` with a flat face of its own (its edge stays sharp: a board's end, a log's cut face — `ends` says which vertices are the caps, to paint them apart).
   **Solids** — `subtract(wall, door)`, `union(a, b)`, `intersect(a, b)` (`solid.ts`, the manifold-3d engine, ~200 KB of WebAssembly loaded once with `loadSolids()`): real openings and clean joins on closed shapes. The cut faces take the cutter's colours (paint the cutter soot, and the opening's sides are sooty). The oven's mouth is cut through its dome this way.
2. **Colour** — `paint` sets the colour, `pattern` adds a second colour with a crisp edge (a cow's patches, a strawberry's seeds, a hem), `blend` washes a colour over both (a pink muzzle, white socks), `shade` darkens by position. The **tint mask** (0–1 per vertex) says where each instance's own colour applies: a hen's feathers take her colour, her comb stays red; a tomato ripens from green to red, its calyx stays green.
3. **Material** — `sculptMaterial` (one shader for everything): `detail` adds bumps finer than any vertex, worked out per pixel and faded with distance (wool, cloth, feathers, hair) — drawn from Medium up, skipped on Low (`setSculptDetail`); `leaf` lights both sides of a thin leaf. `surface` lays a pattern over the vertex colours — `stone` courses, `brick` in running bond, `boards`, `shingle`, `bark`, `clay` — from a small texture of its relief (`proceduralTextures.ts`), projected from the three axes and sized in metres (`size`: one tile; courses start at 0, so they meet the ground and the eaves), its joints in their own colour (`joint`: mortar), `turn` for boards on end or a log lying down. No vertices: a stone plinth is one box, a shingled roof two slabs. `shape.surface(0)` keeps parts of it plain (battens, a cut end).
4. **Drawing** — build each moving part round its joint and hand the geometries to `Parts`: one instanced draw per part, then per frame `at(x, y, z, heading)` and `put(part, joint…, rotation, scale, colour)` for every model. A whole herd costs what one animal does.
5. **Look at it** — add the model to `src/models/gallery.ts` and open `?gallery` (`&focus=cow`, `&t=1.5` freezes time, `&az=…&el=…&dist=…&x=…&y=…` sets the camera).
6. **Check it** — add it to `src/models/checks.ts`, in every variant and pose it takes in the game. The checks (`src/lib/sculpt/check.ts`) split the model into its connected pieces and find the ones that touch (a corner within 2.5 mm, an edge through a face, or one inside the other); every piece must be linked to the main body or to the ground, and the lowest point must be on the ground (a little into it is fine). Every **open end** must be buried in another piece (a leg's top in the body) or on the ground: one that shows is a hole you would see into (a horn's tip, a thumb's base, an empty basket seen through); parts drawn from both sides (leaves) are open by design. The gallery shows what they find, and the e2e suite fails on any of it. Buildings are `Structure`s (`src/models/structures.ts`): a part per material, drawn with `structureParts` and checked with `structurePieces`.

## Adding something new

What a farm has is rows of tables; the rules, the save, the action button, the compass and the sounds read the row.

- **A good with a recipe, a crop, a piece of decoration, a light:** one folder in `src/content` and one picture. The steps
  are in [`src/content/README.md`](src/content/README.md).
- **An animal, or a tree that fruits:** a row in `PRODUCERS` (`src/farm/data.ts`) and one in `UPGRADES` with `herd` to buy
  more; its model (`src/models`) and a thin `<Herd>` (`src/farm/Herd.tsx`) with how it wanders (`src/farm/wander.ts`).
  Something that stands in its place calls `useProducer`.
- **A machine:** a row in `MACHINES`. A station of the kitchen lane needs only its row there and one in `STATIONS`
  (`src/models/stations.ts`); one with moving parts of its own has a model driven by `useMachine(id)`, 0 … 1.
- The rules of each: `.claude/rules/farm.md` (animals, machines, prices, unlocks), `decor.md`, `buildings.md`, `people.md`.

## Deploy (GitHub Pages)

1. Repo → **Settings → Pages → Source: GitHub Actions**.
2. Push to the default branch. CI (`.github/workflows/ci.yml`) runs the quick checks always, and the browser specs the push
   reaches (`tests/e2e/areas.json`; the whole core, in twelve shards, when it reaches everything). Every night `full.yml`
   runs every spec. A push that changes only `.md` files runs no CI.
3. Once CI passes, `.github/workflows/deploy.yml` builds that very commit with `BASE_PATH=/<repo>/` and publishes `dist/`.
   A push whose tests fail is never published. **Actions → Deploy to GitHub Pages → Run workflow** publishes the default
   branch by hand.

## Layout

Each file says at its top what it is. The folders:

```
src/
  data/       the content you edit: the house's plan (layout.ts), its screens (screens.ts), the maps, the lane, the park,
              the buildings, the people, the credits
  content/    a folder for each newer good, crop and decoration (README.md)
  farm/       the farm: its tables (data.ts), its rules (pure files, each with its test), state/ (the store: simulation,
              actions, save), its scene parts and its panels
  home/       the house's furniture, shell and wardrobe, decorating
  drive/      the track, the vehicles, the race
  wilds/      the worlds behind the old gates
  models/     every model made in code, their checks, the gallery (?gallery) and the item pictures (?items)
  scene/      the 3D scene: the maps, the house, the player, the camera, light, effects, warm-up
  film/ talk/ fx/ audio/   short films · what characters say · small effects · sound and music made in code
  ui/         the interface's shared parts: the intro, the top of the screen, sheets, the touch controls, settings
  lib/        engines: the modelling kit (sculpt), what is drawn (visibility), walking to a mark (route), the action
              button (interaction), the per-device budget (profile), the loader, the service worker, recovery
  sim/        the simulated player (npm run sim)
  admin/ debug/ tools/     ?admin · the developer tools · one-off converters
  assets/     downloaded models, textures, sky light and the drawn pictures (README.md)
  settings.ts the player's settings      store.ts  the page's state (zustand)
tests/e2e/    the browser specs, areas.json (which specs a file reaches), times.json
scripts/      the tools named above; what each does is said at its top
lab/          the design lab
```

## Documents

| Document | What it is for |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | How to work here: what to run before a push, the two maps, which rules to read for which area |
| [`.claude/rules/`](.claude/rules) | The rules of each area of the code, in force |
| [`tests/README.md`](tests/README.md) | How the tests run, the three layers, the debts |
| [`ISSUES.md`](ISSUES.md) | What is broken or owed and not fixed yet; what was fixed in the last two weeks |
| [`update-v1/NEXT.md`](update-v1/NEXT.md) | What waits for a decision, the open ideas, what was looked at and turned down (Hebrew) |
| [`update-v1/DECISIONS.md`](update-v1/DECISIONS.md) | What was decided and why, newest at the end |
| [`update-v1/REUSE.md`](update-v1/REUSE.md) | The vetting of packages, and every one turned down |
| [`src/content/README.md`](src/content/README.md) | How to add a good, a crop or a decoration |
| [`src/assets/README.md`](src/assets/README.md), [`CREDITS.md`](CREDITS.md) | Real assets: names, sources, compression; who is owed credit |
| [`lab/README.md`](lab/README.md) | The design lab; `lab/CRAFT.md` and `lab/FILM.md`: the designers' knowledge |
| `update-v1/` (the rest), `plans/` | History: the plans, contracts, missions and research things were built from. [`PLAN.md`](update-v1/PLAN.md) lists them |
| `docs/home-design.md`, `docs/quickwork.md`, `docs/engines.html`, `docs/ideas.md` | Research and early ideas, from before most of the game was built |
| `tips/index.html` | The page of tips the design lab links to (Hebrew, 16.11.2026) |

## Known limits

- Much of the furniture is simple placeholders, and people are the game's own stylised models; textures are generated in code. Poly Haven-grade realism needs the real assets (see above).
- `scripts/fetch-polyhaven.mjs` has not been run end to end (the build sandbox blocks polyhaven.com).
- The speed on real phones is known from one strong phone only (`ISSUES.md` W8).
