# Update v1: the decisions, taken

> **In force:** what was decided and why, newest at the end. Where two entries differ, the later one holds. A number may
> have moved since: the code has today's.

The user handed these choices to the orchestrator (2026-11-18): "choices you make for the game's goal, run to the
end". Each choice serves the goal: intuitive from the first minute, a game players want to come back to every day
for good reasons, never under pressure, on strong engines with no needless upkeep. Every choice that may change
later sits in one constant (CONTRACTS.md, "If the user decides otherwise").

## PLAN.md "Your decisions"

| # | Decision | Taken |
|---|---|---|
| 1 | Long crops in the first hour | **Yes.** JOURNEY's fix also applies: cotton opens at level 7, so the first night grows something long. |
| 2 | How long time away counts | **24 h** |
| 3 | What a morning's return is worth | **About 30 minutes** of play's income |
| 4 | New buildings | **All three:** the dairy, the beehive, the jam kettle |
| 5 | More animals and beds | **Yes,** while `05-budget` holds with no new debt |
| 6 | The busy card ("Busy till …", 01's former "All set") | **Yes,** opening by itself once, inside the card queue's cap |
| 7 | Notifications | **No** in v1 |
| 8 | The daily week | **Counts gifts claimed and waits.** A fixed welcome-back gift, and "days played" never falls. |
| 9 | Album tiles | **Earned by deeds only.** A finished page gives a garment. |
| 10 | The long road | **JOURNEY's fix:** a 10-stop season road on days played that waits, instead of a monthly road |
| 11 | Neighbours | **Five:** a baker, a teacher, a knitter, a beekeeper and a child. Names in the game's style, a warm and gently funny tone. One act, spread over levels 5–23 (JOURNEY's fix); act 2 written as rows now. |
| 12 | Mailbox, birthdays, portraits | **Yes.** Mailbox in the world; on birthdays they give; portraits from their own models. |
| 13 | Water at the festival's speed | **Yes** |
| 14 | First screen | **Hold back what does not matter yet; start facing the east beds** |
| 15 | Confetti | **Only for real rewards** |
| 16 | Settings | **"Less motion" and separate volumes; music that follows the time of day** |
| 17 | Readability | **Chips at 13–14 px, words at 15 px or more, 48 px touch targets** |
| 18 | The shell target | **160 KB** |
| 19 | Phase 0 first | **Yes** |
| 20 | Outside analytics | **No in v1.** Players' data stays on the device. The sim and `src/sim/journey.ts` measure the game instead. Adding it later needs the user's own yes and a key. |

## Missions 09–11 and the review

- **09, the house computer:**
  - It costs 500 coins and is sold in the furniture shop, with a price tag on the studio desk.
  - It has all three apps: Market, Planner and Sales book.
  - A gentle "market mood" of ±10 % a day, the same on every farm, shown a day ahead.
  - The names as proposed.
- **10, seasons and weather:**
  - A season lasts 7 days played and waits for you.
  - In-season crops give a quarter more.
  - Rain waters the beds for free; everything else is only looks.
  - Seasons start once the first steps end.
  - Rain and snow come through three.quarks and the existing fx pipeline, with the shader only as a fallback.
  - Winter trees keep their crowns, and there is no lightning.
- **11, the buildings:**
  - The farm's sun box grows at today's sharpness.
  - The supermarket and the estate office are made bigger as proposed.
  - The car park grows from upgrades already bought.
  - The car dealer is a new building that sells paints for your car, looks only.
- **JOURNEY:**
  - Every fix it ranks is taken.
  - At most two cards open by themselves on each visit.
  - The end of the first steps is spread over three visits.
  - A "Make room" press is added to 01.
  - Long crops pay in price.
  - One long clock, days played.
- **CONTRACTS:** each "[review]" choice as written.
- **Smaller choices inside a mission:** the mission's own recommendation.

## How the run goes

The orchestrator runs the plan to the end without asking:
- **Phase 0 starts now.** It needs none of the open plans.
- **Phases 1 to 3** start as `RUN.md` and `CHECKS.md` land, and each phase starts only when the gate before it is
  green.
- **A builder may fold in an improvement it finds** when it serves the goal and stays inside its files. It names
  the improvement in its report.
- **At the end:** an orderly review of the whole update, then a short report to the user.

## RUN.md's N1–N4 (taken 2026-11-18)

- **N1, the early lane: yes.** 07a, 06a and 11a start beside phase 0. 07b starts as soon as the things it waits for
  are in.
- **N2, the daily week: the season's week,** on days played. 8's welcome-back gift stays, and so does days played.
  An unclaimed day's prize joins the next claim.
- **N3, a lab board for 09: no.** It is built in the game's own look (CLAUDE.md: designers only when the user asks).
- **N4, the busy card:** as CONTRACTS has it, a top slot. It shows only when no card is up, and it never counts
  toward `VISIT_MOST`.
- **The heavy lock** (RUN.md §0) lives in the session's scratchpad:
  `/tmp/claude-0/-home-user-3D-Home-Web/c164316d-9885-5f35-97a5-084ad876b169/scratchpad/locks/heavy-<slot % 2>.lock`.

## Taken during the run

- **The shell's step 1 limit is 280 KB, not 250 KB** (`SHELL_BYTES`, `vite.config.ts`). 08b measured the shell at
  247 KB with the game's interface out of it, leaving 2.6 KB: every phase-2 merge that adds state code would fail the
  build. The farm's state leaves the shell in 08c's step 2, which brings the limit to 160 KB (decision 18).
- **32-machine-queue failed twice on one CI run and passed on the next with the same code.** It is a flake to make
  robust (07b, which moves the machine panel), not a reason to revert.
- **01a starts before phase 1's last three agents (07b, 06b, 11b) finish.** Its waits (04a's drain and
  `ORDERS.first`, 05a) are merged and CI is green; it is the root most of phase 2 waits on (its PACE, its orders, its
  crops), and it touches none of 07b's, 06b's or 11b's files.
- **11a's payer accepted:** `src/lib/batch.ts` (`sunAsOne`), its test and one line of `src/scene/House.tsx`'s
  `StaticBatch`, outside 11a's row and owned by no agent, pay for the bigger farm sun box (the phone sizes reached 250
  sun draws without them). The farm's sun map is byte for byte the same with them; 16 and 27 stay equal.
- **Phase 2 agents start as their waits merge** (RUN.md §1's rule within a phase), not all at phase 1's end: 10b and
  08c (waits 10a/11a and 08b/11a, all in) start beside phase 1's last three, with CI green on the tip.
- **01a's seven files outside its row accepted:** each was forced by a type or a test on the new crops (`Plants.tsx`'s
  layout rows, `season.ts`'s season per crop, the goods' weights, two computer view tests, the 24 h away test) or asked
  for (`setCalendarStep` in `core.ts`, 09a's request).
- **The long game runs fast after 01a:** the daily player reaches level 43–45 by day 14 (JOURNEY expected about 29).
  01b tunes the waves' numbers toward JOURNEY's day-14 level, with fruit trees in the sim's `forSale`; P3-play holds it.
- **08c's six files outside its row accepted:** `pass.ts` (2 lines: the far eye the furniture copies share with the
  crowds), `IntroPages.tsx` (the lazy tab), `GameLayer.tsx` (`SavesList` back to its panel, 08b's ask), `measure.ts`
  (11a's ask), `Loading.tsx` and `burst.ts` (what reaches 160 KB). The shell is 160 KB (decision 18), measured 156.7 KB.
- **Decision 11's fallback taken (10b, measured):** three.quarks' rain took 4.3 ms a frame at a 4× CPU throttle (bound:
  1 ms) at Medium's 2,000 drops, so rain and snow are fixed seeds moved by their own shader (`weatherFx` in
  `src/fx/quarks.ts`, about 0 ms a frame). Drops per tier: `profile.weather`.
- **11b's five files outside its row accepted:** `sunBox.ts`, `lotPlan.ts` and three tests, for the
  `FARM_SUN_BOX_PLANNED` alias 11a asked it to drop and the planned office now being the built row.
- **The run's pace changed (the user, 2026-11-19):** too many agents at once only waited for the two test slots. The
  eight running finish; the next stage runs at most four at once, in dependency order.
- **07b's two files outside its row accepted:** `PanelSheet.tsx` (`onLeave`, an optional `pic`, `.farm-backdrop` out of
  `above()`) and `ConfirmCard.tsx` (its time through `span()`, P0-split's ask). The 32 flake is fixed in `drag.ts`.
- **02b's six files outside its row accepted:** the daily and news cards' own CSS (their bodies), the garment line in
  `state/rewards.ts` (02a's ask), and three tests updated for gift garments, boxes at levels 3 and 7 and the *Album*
  line. `ONE_AT = 3` (one box a level from level 3) because PACE.income and JOURNEY.full failed below it.
- **01b's 21 files outside its row accepted:** each forced by a type or test on the new machines, herds and fields, or
  asked for (06b's collect sound, 01a's pace hooks, the hive in the album). The farm's sun pass is 223 draws (claim +3,
  measured +7: three Meadow beds' frames in the box); the sideways yard view is 249.4k of 250k.
- **The long game's pace (the user's choice: slow the levels):** the curve bends from level 9 (`KNEE`, `GROW` in
  `src/farm/xp.ts`: each level from 10 takes the plain step times 1 + 0.92 · ln(L − 8)), so the first day's levels are
  as they were (level 10 at 1,350) and the daily player, with the neighbours on in the sim, is at 8 on day 2, 20 on
  day 7, 28 on day 14 and 43 on day 30 (JOURNEY: 8, 20, 29, 44). A save carries its curve (`curve: 'bend-9'`); one made
  on a plain curve (a number) is moved onto it at the same level and the same share of its bar. `PACE.levels` 16–30
  are measured again by their own rule. The journey counts a letter, a stop of the season road and an album tile as
  something new (what JOURNEY counts), so the first week has something new every visit or two.
- **04b's one line in `src/scene/Player.tsx` accepted:** the intro hard-coded the living room's heading, so
  `FARM_START`'s heading and pitch could not reach the first frame otherwise. `PACE.first` and the journey's `pull`
  stay debts: the real-pace player's steps end at level 5, before the new last step, and a sunflower is exactly an hour.
- **01b broke five core e2e specs; CI on 692123f was red** (it was merged on a green `npm run check` and its own
  specs only). Fixed in the tests where 01b's new things changed what they stand on (the busy farm fills the dairy and
  the kettle; the shop sells 25 kinds; 13's pasture and 33's bed clear of the staked North beds and the dairy) and in
  the game where the check was right: the crock and the bubble trimmed to their families' loudness, the manager's goods
  are `GoodPic`s (39's goodpic debt for the manager paid, not raised). The dashboard's chips (`.farm-chip-item`) are
  chips to 39's words check: "Only 11 XP!" is the user-chosen top (D) and a chip's count.
- **The welcome back is told once it has been on the screen, however it goes** (`AwayWatcher`): closed by the store or
  replaced by another panel (its *Go there* to the goals), it no longer comes back for the same time away.
- **The sales book keeps only the two weeks up to the device's today** after every sale (03b found a save from long
  ago keeping a day outside them through the shop's sales while away).
- **03b merged by hand** onto 04b's ranked welcome back: the letters are a row (`letters:n`, worth an order each).

## Difficulty (the user's own, 2026-12-14)

- **The game is not meant to be the easiest.** Difficulty is spread thin over many things, a little on each: many small
  prices that rise, never one wall. The whole asks more of a player while no single thing feels hard, and there is
  always something worth saving for.
- **A full silo or barn is meant to bite** until it is made bigger. It is the reason to upgrade, and the ways out are at
  hand (the line at the gate, your shop, the orders, the contractor). It is not a fault to remove: the simulation's
  "full stores" line is to be judged as a band (full now and then), not as "as rare as can be".
- **Built (14.12, the difficulty lane):** a store's next level costs coins as well as its materials (`STORE_COINS` in
  `src/farm/data.ts`, the price book's `stores` group): 1, 2, 3, 5, 8, 12, 18, 25, 35, 50 coins for levels 1→2 to
  10→11 (a new farm's first hour runs as before: the hens' tool and the first evening's level 8 were the first things
  that moved when they cost 5–250), then 250, 600, 1,200, 2,000, 2,800, 3,500, 4,200, 5,000, 5,800, 6,600 for 11→12 to
  20→21, and 800 more each level after. The good player meets them at the farm's levels 15–29, where they are 2–40
  minutes of that stage's income (1,200 at level 19 about 12 min; 2,800 at 23 about 25; 5,000 at 29 about 34).
- **Make room is the way out, not a way to sell:** it pays `MAKE_ROOM.pct` = 10 % of the fair price (under the manager's
  20 % at his lowest, a buyer's 60 %, your shop's 90 %), rounded down by each good's line, and no XP (it gave 40 % of the
  simulated player's XP, 332 presses in 9.5 hours). Its chip, button and the welcome back's row say what it pays.
- **The simulation:** the good player sells through the line, the orders, your shop's shelves and the manager before it
  makes room, buys a bigger store whenever its coins and materials allow, and before leaving clears a store only for a
  harvest or for a tenth of the store waiting. `JOURNEY.full` is a band, 5–35 % of returns from day 2 (measured 8–21 %
  on seeds 1–3 over two weeks; it was 15–21 % before, with a ceiling of 25 %). Measured afterwards, Make room is pressed
  0–3 times in the good player's 11 hours; the levels from 26 come later and `PACE.levels` 26–30's latest moved
  (483→592, 533→641, 591→710, 641→781, 706→846); the first hour's bounds did not move. The week's `quiet` is a debt
  (level 12 on day 4, not 14) for the next wave.
- **How it sits with the lines above** (the orchestrator's reading, for the user to correct): they stand. Nothing is
  lost while a store is full, nothing punishes, no clock presses and no draw is paid for. The difficulty is coins and
  effort inside the game, with a way out always in reach.

## New expenses instead of higher prices; driving (the user's own, 2026-12-14; the numbers taken in the run)

- **Prices are not raised: the farm gets new things to pay for.** The kitchen lane (six stations bought one by one,
  400 to 3,500 coins at levels 16 to 28: 4 to 25 minutes of that level's income) and its chain (lemons into juice
  into vinegar into pickles; yeast into the oven's bread; egg salad into the sandwich). A station later than the
  first five machines is bought, never given: an old save gets none of them. A new station is a row
  (`.claude/rules/farm.md`, *Animals and machines*).
- **Vehicles are on Rapier's own raycast vehicle, stepped once a physics step** (`src/drive/vehicle.ts`), not on
  `ecctrl`'s vehicle: its impulses are given once a frame, so a slow phone drove slower (2.4 m/s after 4 s at 15
  frames a second, no movement at 5, 12.9 m/s told every step). A drone later is a model of its own for the same
  reason.
- **The track is a third map where you only drive**, opened at level 5; a save keeps it as the farm. The race is a
  time trial of two laps against three medal times set from the scripted driver (84, 72 and 65 s); a medal pays once
  (coins `sized` from the next level's, building materials, XP), and a finish after that a little, three times a day:
  a race is for the medal, never a way to farm coins.
- **The tractor is driven only for special orders** (level 8): one comes to the board every 20 minutes of the farm's
  time (one waiting and one banked, so a night away brings two), pays three times an order's pay and a tip that falls
  from the whole pay at 50 s to nothing at 90 s; three knocks lose the load (the goods go back, nothing is paid). The
  garage (a press on the tractor in its yard) sells a stronger engine and a tougher frame. The ordinary orders and
  the tractor's own trips are as they were.
- **Cut in the run:** the tyres ladder (it measured no difference), the ghost of the best lap, scenery round the
  track, the kitchen lane's nine later recipes and two goals (`ISSUES.md` B5), the drone (a plan only).


## The making formula, the admin dashboard, driving told (the user's own, 2026-12-15; the numbers taken in the run)

- **A made good's price is a formula, not a hand number:** what goes into it at each thing's own price, plus what its
  time is worth (the job's law), raised by its stage's share: a first making 0 %, a second 10 %, a third 20 %, a
  fourth 30 % (`STAGES`, `src/farm/economy.ts`; the price book's `making` group). A stage is a making counted from
  the recipes; a quick turn of one good into another (the mill's flour and sugar, the loom's cloth) is none and stays
  priced by hand, like the raw goods. Eleven prices moved (bread 235→264, egg sandwich 370→479, pickles 284→360,
  tomato pickle 297→376, vinegar 158→174, honey cake 272→299, cheesecake 367→404, pumpkin pie 50→55, three by a coin).
- **Demand follows the stage:** a second making is asked for 70 % as often as a raw good, a third 40 %, a fourth 25 %
  (buyers, orders, a neighbour's ask); a made good is asked for two at a time, one when dear (100 coins) or of three
  kinds or more.
- **Measured:** seeds 1–3 reach levels 2–25 at the same minute as before and 26–30 within their bands; 28–30 income
  156.4 a minute (156.6 before), 1.74×. No bound moved. The simulated player makes almost none of the deep goods
  (`ISSUES.md` B4), so the percentages are chosen by reasoning, not tuned.
- **The admin dashboard is one page, `?admin`** (Prices, Events, Document, Tools; `?prices` opens its Prices), in the
  dev-pages chunk: no player downloads it. It sets this device only.
- **Everything it sets is one settings document** (`{ v, prices, events }`, only what differs from the game's own)
  behind one door, `src/admin/source.ts` (`load`, `save`, `forPlay`). A server or a database later gives the same
  document through `setSource` with no change to the game's code; `readDoc` bounds whatever any source gives. It is
  not read where the game is tested: under Vitest, and on a `?debug` page unless `&settings=on`.
- **A week's event may be turned off and its weekdays, whole hours and strength changed** (1.5–5 in halves; gifts
  whole, 2–5); its words and chip are written from the strength.
- **Tuesday is delivery day:** a special order's tip is paid twice over. The strength is fixed on the order
  (`farm.special.tips`): raised while it waits on the day, never lowered — a deal made is kept. The plank and the
  drive's card say "×2 tip up to"; the news tells a farm under level 8 when special orders open.
- **The race and special orders are `drive:` rows of `UNLOCKS`** fed from `DRIVE_OPENS` (one source of the two
  levels): levels 5 and 8 deal seven cards. *What is next* names a level for a new way to play before a thing to
  buy. A goal's `from` is the level it opens at: it stands on the board from the start and is kept out of the Next
  row until then. Driving goals: special orders 1/3/6/12 at 12 coins a count, races 1/3/8/20 at 5 (a race can be run
  again at once: never a way to coins). Every album page gives a garment, so the race's page gives a Racing cap.

## Graphics: sharpness, real lamp light, the switches (the user's own, 2026-12-16; the numbers taken in the run)

- **The renderer stays WebGL.** three's WebGPU renderer takes neither `onBeforeCompile` (the kit's materials, the
  seasons' snow, the shelter of the rain: five files) nor `ShaderMaterial`, nor the effects' composer: moving is a
  rewrite of every material and effect for no gain a player sees. WebGPU is used for what it knows without drawing:
  on a first visit its adapter says what the device is, and Auto starts a tier up or down by it (`src/lib/gpuProbe.ts`).
  A ready-made table of GPUs (`detect-gpu`) was turned down: a new package and a download, and measuring the frames
  (the governor) already says more.
- **What looked pixelated was the drawing size:** a phone drew 1.25 buffer pixels a CSS pixel (487×1055 of a screen
  of about 1170×2532) with no smoothing on its lower tiers. A phone draws 1.25, 1.5 or 2 now, under a pixel count a
  tier (1.0, 1.5, 2.2 million), and smooths its edges in a pass of its own (FXAA on Fast, SMAA above; both ready-made
  in `@react-three/postprocessing`). The far copies are still chosen as at 1.25, so a sharper screen draws the same
  triangles and the budget stands as measured.
- **Lamps give real light:** point lights without shadows on the lamps nearest the eye (2 on a phone's Fast, 4 above;
  4 to 8 on a computer), hidden by day. Shadows from them were left out: a cube map a lamp, six passes each. The night
  is lifted a little (the sun's share .35→.42, the sky's .45→.6) so nothing is black where no lamp stands.
- **A quality is a set of switches, and each switch can be set by hand** (`src/lib/graphics.ts`): Auto / Fast /
  Balanced / Best give sharpness, shadows, soft shading, lamp light, smooth edges and glow their values for this
  device; one set by hand stays over the quality, the row says so, *Clear* or picking a quality lets it go. Each row
  carries what it costs (Heavy, Medium, Light), heaviest first. Interface size and cinema bars moved to *Screen*.
- **Auto sheds sharpness first, then a tier,** and never a switch the player set.
- **More that gives light (the same day, the user's own):** four more lights in the shop (string lights 260 at
  level 14, a garden torch 140 at 11, a fire pit 380 at 15, a paper lantern 160 at 13, painted: its light is its
  paint's), and three things that are no lamp: the pumpkin scarecrow's face, the oven's fire while it bakes and the
  embers under the jam kettle while it cooks. Each kind has its colour, and a flame wavers. Their levels are where a
  level still had room for a card (8 to 10 and 12 deal their most).
- **A glowing part takes almost none of the light that falls on it** (5 % at night; by day it is lit as any part):
  several lights near each other bleached the flames and the bulbs white. For the same reason a fire's light stands
  most of a metre from its stones (a metre over the fire pit, before the oven's mouth, beside the kettle's hearth), and
  the new kinds are weaker than a yard lamp (9 to 18 against its 30): a corner of ten lights stays a corner at night.
- **The fullest farm keeps a hundred pieces:** the four new kinds stand where two lamps and two lanterns stood, so the
  budget's walk measures all 33 kinds. The yard seen from over the farm, sideways on a phone, was a debt at its
  ceiling already (279.2k to 283.4k of 283.6k); with them it measures 283.2k to 286.6k, and its ceiling is 291k now,
  said in `05` and `tests/README.md`: the new models are lean, so no lighter copy of theirs is under half a pixel
  there, where a lamp is drawn from a copy of 446 triangles. Paying it (copies made by hand) costs more than the 1 %
  it is.
- **Not measured:** the speed on a real phone (`ISSUES.md` W8).

## The phone check (the user's own, 2026-12-21)

- **The phone check is a page of the game, `?check`:** a phone's frames cannot be read from a computer (emulation has
  no phone's graphics card), so the game measures itself where it is played: it plays by itself on a busy farm, looks
  about from the yard's corner on each preset by day and at night, and says the frames really drawn, the work of a
  frame, who spends most of it, and the stall of the shadows' switch (`src/debug/check.ts`, `checkRun.ts`). It took no library: the game's own
  hooks and frame counters.
- **It never touches a player's farm:** before anything reads the device's storage, the page's `localStorage` is put
  aside for one in memory (`src/lib/checkMode.ts`); a browser that refuses is told the check was not run. `18-measure`
  notes every read and write of the device's storage on that page: none.
- **A result is sent only where the address says** (`&send=eu.phc_…`, a PostHog project's public token), never to an
  address the game holds: the game's code names no account, and a link without it sends nothing (*Copy result*
  instead). Only the device and its frames are sent, as an event of no person.

## The shop run at the shelf, its late upgrades, treasure chests (the user's own, 2026-12-21; the numbers taken in the run)

- **The shop is run at the shelf:** a place's state is one answer (`plateOf`) drawn three ways: the plate over the
  place, the chip, the card. The card confirms nothing, since stocking and pricing are undone for free and give no XP:
  a tap on a good makes the place sell it and stocks it, *Stock all* fills what ran short, *Fill the free places*
  leaves in the stores what buyers, orders and requests want. The plates are unlit, as the balloons are: one mesh and
  one canvas for all of them.
- **Three late upgrades, each shut until its level and dear against what the shop earns:** deeper shelves (level 22;
  2,500 / 4,000 / 5,500: a place holds one more a step), a name in town (level 25; 3,000 to 9,000: a price ten points
  higher sells as it did), a shop assistant (level 28; 8,000 / 14,000 / 20,000: he fills one place that ran short
  every 120 / 80 / 40 s, in play and away). Each is 20 to 28 minutes of saving everything for a player who wants it;
  the default simulation's pace is unchanged. They carry their level on the `LADDERS` row (`level`, asked in
  `ladderOpen`), not rows of `UNLOCKS`: no "Unlocked!" card is dealt for them. The new rows go at the end
  (`tools.test.ts` holds the first six ids in place).
- **The assistant is not the player:** he gives no XP and never touches what buyers, orders or requests want.
- **Treasure chests:** one on the farm's map, up to four by the estate agent's *Treasure map* (2,500 / 6,500 / 10,500
  coins at levels 14 / 20 / 26). A chest waits where it is until it is opened; another appears at a different spot
  45 minutes later (running while away), so a chest is about 2 % of a farm's income and four about 9 %: a find, not a
  coin machine. One find a chest, no XP; odds: coins 40, goods 25, materials 15, a piece of the farm's decoration 10,
  a piece for the house 7, a dear special 3 (mean worth 59 coins at level 1 to 150 at level 30). Each number sits in
  one constant (`CHEST`, `CHEST_ODDS`, `LADDERS.chests`, `UNLOCKS`).
- **Sold by the estate agent**, who sells the map's land and gives the hint of where one hides; no mark from afar
  (within 7 m a glint and a tink). A house piece goes to the house's store even before the house is bought. A
  chest's reward is at least a medium one (`REWARD_KINDS.chest`).

## The street and the brook's park (the user's own, 2026-12-21; taken in the run)

- **Somewhere to walk to outside the farm:** west of the car park the lane ends at a street (two sidewalks, a
  crossing, lamp posts) that runs on into the haze both ways, and across it a park (a square, a waterfall, a brook
  under a footbridge, a pond with a jetty, a meadow of flowers). Two rows of the lot (`street`, `brook`), off every
  parcel a farm can buy; its data is `src/data/stroll.ts`.
- **The strollers are a table of their own** (`STROLLERS`), not `PEOPLE` rows: they have no name, voice or portrait
  and no rule of play; drawn in the buyers' crowd, never saved.
- **The street's lamp posts give real light only while you are out among them** (west of x −25), so farms keep their
  night programs and `24-day` its lit lamps.
- **`LANE_ENDS` and the lane east of the car park are unchanged:** the supermarket's rules and every timing stay as
  they were (buyers who appeared at the crossing were mended on 22.12).
- **What the haze hides in the street and the park is not put** (`SHOWS`, `src/farm/strollReach.ts`); with the
  player's haze off everything is drawn.
- **Two outside views of the fullest farm are accepted as budget debts** (`ISSUES.md` D9) instead of leaving those
  views unmeasured.
- **Thirteen of the chests' hiding spots are in the park and on the street** (`HIDING_SPOTS`, joined to
  `CHEST_SPOTS`): thirty spots in all, so about four chests in ten are found on a walk outside the farm. One of the
  fourteen places found was left out (on the sidewalk's middle, where the jogger and the visitor walk).


## 22.12: the three old gates and the worlds behind them

The user's words: the first gate as proposed for the desert; the second an open world that stays, no mission, where a
place to plant turns up now and then, with a bag of its own (20 to 50, then dearly to 100); the third a village whose
people ask, in their houses, for something from the farm. The plan and its numbers: `update-v1/WILDS-PLAN.md`.

- **One engine, three rows** (`src/wilds/worlds.ts`), no new package: a world is worked out from its seed and where you
  stand, so it is the same for every player and only what you did there is saved.
- **No car and no film at a gate:** a curtain, and you are through. **Saved as the farm:** a page closed out there opens
  on the farm.
- **The ground is flat and it is always a clear summer there,** at the farm's own hour: hills and seasons would each
  have doubled the work of the first version, and the sun's shadow map stays the farm's.
- **The street ends at the plaza** (it ran on into the haze to the south); north it still does.
- **Views out there are held to 250 draws and 120,000 triangles,** half of what the measured phone holds at sixty.
- **The village's six houses share one room,** furnished in the house's own colour: one more place to walk into would
  have been a walk-in building each, drawn from the square.
- **The desert's first minute of a search says nothing;** then warm, warmer, and after three minutes the compass marks
  the cross: nobody leaves without the chest because they could not find it.
- **What the gates bring** (`SIM_WILDS=on npm run sim`, six seeds, levels 30 to 34; the runs are noisy, so the numbers of
  a trip count for more than the totals): a farm sells about 170 to 180 coins a minute with the gates or without. The
  desert is worth about 1,020 coins and goods a trip, about 280 a minute, and rests five hours; a door in the village
  about 87 coins, a thing and 38 XP, about 160 a minute; two glades of sunflowers about 500 coins, an estimated 130 to
  170 a minute with the real walk between them. The prices of the bag, the houses and the patience are not tuned by
  it: the simulated player always found something cheaper to buy first.


## 23.12: the large wave: levels 31 to 50, the village's people, two stations, more behind the gates

The user's words: build it all in one run, up to twenty agents where they are really needed, take the decisions
yourself, go over all of it at the end. Reviewed at its end by two agents who built none of it (faults; the look on a
phone).

- **A new good, crop or piece is a folder** (`src/content/<id>`, its `README.md`): many can be added side by side, and
  only the two lists written by `scripts/content-index.mjs` are shared.
- **Every level from 31 to 50 opens something**; the farm's new goods are priced by the one formula, and each was played
  by the simulated player on its own and with the rest. About 390 coins a minute over levels 30 to 49 with all of it.
- **Two stations in the lane: the soup pot (36) and the pizza oven (44).** Their mushroom dishes need the wild country,
  so that its mushrooms have a use at home. The pizza takes milk, not cheese: with cheese nothing was made, the dairy
  being wanted for too much else. The pizza oven stands back to back with the salad bar (the lawn's middle stays free).
- **The harvest cake (50) stays a rare treat:** what it needs (cherry jam, vinegar) buyers want too, so it is made about
  once in a run. Made easier it was no longer the dearest good.
- **The village has six rooms, six people and their wishes:** favours build a tie, and after every three comes a wish;
  the fourth, last wish gives a piece that is never sold. The album shows those on the wilds' page.
- **The village's pay** is set so that a favour is worth the walk and no more (`WILDS.favour`).
- **The desert's third challenge is the caravan's lamps,** one after another against a clock that each lamp fills again;
  whoever walks up to half as far again as they must still lights all seven.
- **The farm's shadows are drawn as one mesh:** what stands still casts together, so there is room for all of the above
  under the same budget.
- **A test branch (`claude/wave-test`) is allowed by the user** for a large wave: CI runs whole there and publishes
  nothing.
