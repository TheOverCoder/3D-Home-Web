---
paths:
  - "src/farm/**/*"
  - "src/content/**/*"
  - "src/admin/**/*"
  - "src/sim/**/*"
  - "vitest.sim.config.ts"
  - "src/lib/{saved,time,quiet,tier}.ts"
  - "src/audio/{sounds,farmSounds}.ts"
  - "src/models/{buildings,stations,stations.test,goods}.ts"
  - "src/ui/{LockTag,Road,HudMode}.tsx"
  - "src/data/chestSpots*.ts"
  - "src/data/stroll.ts"
  - "tests/e2e/49-chests.spec.ts"
---

# The farm's rules: rows, XP, the stores, prices, events

## Animals and machines (src/farm/data.ts)

- A new good with a recipe on a machine that is there, or a new crop, is a folder in `src/content` (a row and a model:
  its `README.md` has the steps), never a row of `data.ts`, `unlocks.ts` or the models' tables, which take it in.
- What fills up and is collected (the lemon tree, the nest, the cows, the sheep, the beehives) is a row in `PRODUCERS`, a
  machine (the mill, the loom, the oven, the dairy, the jam kettle) a row in `MACHINES`: its numbers, goods, words, sounds
  (`load`, `done`, `collect`: a row and a synth in `src/audio` each) and place (`PLACES`). `state.ts` runs every row
  the same way and keeps it in the save (`producers`, `machines`; `load()` converts older saves): no new state.
- A new animal: its row (and an `UPGRADES` row with `herd` to buy more), its model, and a thin `<Herd>` (`Herd.tsx`) with
  its wander numbers (`wander.ts`), body and pose. A herd's `full` is what its tool waits for; each animal past it opens
  with a level (`herd:cows:4` in `UNLOCKS`). A new machine: its row, its model (`src/models/buildings.ts`, cast into the
  sun's map as one mesh, `castAsOne`; what moves drawn on its own, casting nothing), and its moving parts driven by the
  work level `useMachine(id)` gives back.
- A machine's row is all of it outside its model: where it stands and which way (`x`, `z`, `place`: its ground and its
  door in its own frame, `rot`), its picture (`pic`: a good's, or an `art`), its words (`words`, `verb`) and sounds;
  `PLACES`, the panels, the shop's card and the offers read the row (`src/farm/machines.rows.test.ts` holds that no
  file names a machine to place, picture or word it). A station of the kitchen lane (the salad bar and what follows
  it) is the short way to a new machine, with no component: a row of `MACHINES` built with `station(x, z, rot)` and
  `stationWords`, and a row of `STATIONS` (`src/models/stations.ts`: a `frame` from `bench`, the `things` on it, one
  `mover` and how it moves) which `<Station>` (`src/farm/Workshop.tsx`) draws; its goods (`PRODUCE`, a model in
  `src/models/goods.ts` and its weight, a picture), its `UNLOCKS` rows and a `price`. Its weight is held in
  `src/models/stations.test.ts` (all stand in the farm's heaviest view), a name is at most 15 characters, and it is
  bought, never given: a save from before it owns it only by buying it (`ONCE_EVERY_FARMS`, `state/save.ts`). The
  simulated player plans for every station by itself (`src/sim/policy.ts`, `stationJobs`): it grows and keeps what
  the open stations' next jobs take, buys one like any machine, and takes out and queues them all in one round of
  the lane (`kitchen round`), after the other machines and before the selling, which it must not starve.
- A machine with a `price` on its row is bought once, in the shed's Shop or on the edit mode shop's Machines tab (one tile and one card, `MachineCard` and
  `BuyMachine`; the card's `from` says where Cancel goes; bought from the shed it is marked, not picked up) (`buyMachine` in
  `src/farm/state/machines.ts`; its `machine:` row in `UNLOCKS`, at its first recipe's level), the price a good share of
  what a player has as that level comes, measured with `npm run sim` (whose player buys it first thing once the coins run
  to it and it has work: the mill with wheat or cane in store; `SIM_JAM=on`, a player who plans for the jam kettle). Until then it is not on the farm (`machineOwned`, `farm.machines[id].owned`): not drawn, no body, nothing to press,
  no ground in the layout (`placesAwayFrom`, `standingPlaces`: decoration may stand there), nothing goes into it
  (`machineLock` is not null). Bought, it stands at its place as on a new farm, or the free spot nearest it
  (`freePlaceSpot`). The loom has no price: every farm's (the first steps weave at it). A farm from before owns each
  machine its level had opened, and one that holds jobs or has worked whatever its save says; where the game is tested
  (the locks off) every machine stands. A field of beds is a row of `EXPANSIONS` (its `land`: the meadow bought
  first) and its `BEDS` rows.
- A machine works a queue of jobs, one good each, of any of its recipes (`src/farm/machines.ts`; `farm.machines[id]`:
  the jobs, how many are done, the working one's progress, its places, the seconds it has worked): 3 places, bought up
  to 12 (`QUEUE_PRICES`); done jobs keep their place until collected. Its level comes from the time it has worked
  (`MACHINE_LEVELS`, `src/farm/machineView.ts`): more XP for each job collected, its goods dearer wherever they are
  sold (`priceOf` in `src/farm/prices.ts`: every sale prices a good through it), faster jobs. Its panel
  (`src/farm/machine/`) only draws `machineView(id)` and calls `machineActions(id)`.
- A waiting job was paid for with its recipe's needs and is in players' saves: taken out, it gives them back. So a
  recipe's needs never just change (`src/farm/recipes.kept.test.ts` holds them): the recipe as it was becomes a row of
  `RECIPES_BEFORE` (`data.ts`), and the save's reader names the jobs queued before the change by it (`jobThen`).

## XP, the pace, unlocks, days played, hours (src/farm/xp.ts, unlocks.ts, calendar.ts, day.ts, src/sim)

- A thing the player does gives XP: `gainXp(action, n, at)` once, in the lowest function every way to it goes through
  (`XP_FOR` in `data.ts`; a sale is worth its coins); never in `tick`, `goOn` or `cameBack`, and nothing that can be
  undone for free gives any. The crystals fly up from `at` (a panel's sale: from low in the middle).
- The pace is guarded: `src/sim` plays a new farm with no screen (a good player's list of priorities, the game's own
  functions) and `PACE` (`src/sim/targets.ts`, held by `pace.test.ts`) bounds the minutes to each level and the waits
  of the first hour; a new feature's numbers (prices, times, XP) are tuned against `npm run sim`. The farm's rules run
  with no screen: `src/sim` and `src/farm/state` import nothing of React or the scene (`.oxlintrc.json` refuses it).
- What each level opens is `UNLOCKS` (`src/farm/unlocks.ts`): a crop, an upgrade, a recipe, a kind of decoration, a
  field, building a bed — a new buyable is a row there (its test fails until it has one). Every buy, planting and job
  asks `isUnlocked` in `state.ts` (only buying is locked: what the farm has stays and works); the interface draws the
  same answer: a locked thing faded with the level it opens at on the berry ribbon where its price was (`LockTag`,
  `src/ui/LockTag.tsx`), and a level reached deals its "Unlocked!" cards (`src/farm/Unlocked.tsx`). A ?debug page has
  everything open (`&unlocks=on`, or `__home.farm.unlocks.all(false)`, locks it; `ready()` opens it again); `36-unlocks`
  tests it, and `25-button` presses a locked farm.
- An upgrade bought a step at a time is a row in `LADDERS` (one buy, `buyLadder`; one card, `LadderCard`; its level in
  `farm.ladders`), with `say(k)` for what step k gives. A row with a `level` is shut until the farm's level reaches
  it (`ladderOpen`; its row shows the level on the berry ribbon where its price would be): the shop's three late
  upgrades (`depth`: a place holds more, `placeHolds`; `fame`: `buyChance` judges a price lower; `clerk`: the shop
  assistant, `runClerk`, who fills a place that ran short and gives no XP — he is not the player), priced dear against
  what the shop earns and measured with `SIM_SHOP=on npm run sim` (a player who saves for them once the shop's first
  ladders are at their top; the default player never reaches them, so `PACE` is the same with them).
- Your shop is run where you stand (`src/farm/state/market.ts`): a place's state is one answer, `plateOf`
  (`src/farm/marketPlates.ts`: free, stocked, sold out, none left in the stores), drawn as its plate over the shelf
  (`MarketPlates.tsx`: one mesh, one canvas, drawn again only when what a plate says changes), its chip in *Your shop*
  and its card; each thing on the card is one press with nothing to confirm (`setPlaceGood` sets and stocks,
  `stockShelves` fills every place that ran short, `fillFree` sets up the free places and leaves in the stores what
  `wanted` counts for the buyers, the orders and the requests). None gives XP (stocking can be undone for free).
- Days played (`farm.played`, `src/farm/calendar.ts`): the days the farm has been opened, each counted once, the first
  frame it runs on a calendar day (`markPlayed`, asked from `tick`). They never fall, and they are the long game's clock
  (`longDay`). A claim's or a gift's prizes (`src/farm/prize.ts`: coins, goods, a piece of decoration, a garment) go in
  through one door, `give(prizes, kind, at)` (`src/farm/state/rewards.ts`), which counts the reward once (`rewarded`)
  and returns its tier; their coins are `sized` from the next level's. A road of stops (`src/farm/road.ts`: the daily week, a goal's counts) is drawn by
  `src/ui/Road.tsx`.
- What keeps hours is a row in `HOURS` (day phases, or hours from and to: the estate office's 8–16); the day's phases and their light are `DAY`. The light changes only the colour
  and strength of the lights there are. Tests stand at noon with the clock stopped (`helpers.ts`, `ready()`).

## Treasure chests (src/farm/chests.ts, state/chests.ts, Chests.tsx, src/data/chestSpots.ts)

- The farm's map holds `1 + farm.ladders.chests` chests (the *Treasure map*: a row of `LADDERS` with `at: 'estate'`,
  sold by the estate agent in his hours, its steps the unlock rows `chests:2` to `chests:4`), each at a hiding spot: a
  row of `CHEST_SPOTS` (where, which way it faces, the words the agent says of it, `lot` or `garden`). A new spot is a
  row (one across the street a row of `HIDING_SPOTS`, `src/data/stroll.ts`, which joins the table): `chestSpots.test.ts` holds it to walkable ground clear of buildings, bays, the buyers' line, the hedge and
  each other with room to stand before its lock, and `49-chests` asks the physics world the same and a way to it. A
  garden spot is used only while the player's layout leaves it free, and a standing chest keeps its ground from the
  edit mode (`groundKeptFrom`).
- `farm.chests` (`sanitizeChests`): where they stand, each emptied place's wait (`CHEST.wait`, counted in `grow`, so
  while away too), the spot last emptied (never the next one) and how many were opened. `openChest(id)` rolls one
  find on the farm's dice (`rollChest`, `CHEST_ODDS`: coins `sized` from the next level's, goods the farm has open,
  materials, a decoration piece, a house piece into the house's store, rarely a dear one) and gives it through `give`
  (kind `chest`): no XP, and no mark from afar (its interactable has no `ready`). Its numbers are tuned against
  `npm run sim` (whose player opens them): a chest is worth about a minute of a mid-game farm's income.

## The silo and the barn (src/farm/storage.ts, STORES in src/farm/data.ts)

- `farm.inv` is the one record of goods; each good is kept in the silo (what grows: every crop, the lemons) or the barn
  (what the animals and the machines give, and the building materials) by `storeOf`; a building material is a
  `PRODUCE` row with `material: true` (buyers and orders never ask for it; only the contractor buys it).
- What is collected goes in only while there is room (`store` in `state.ts`), and nothing is lost: what does not fit
  stays where it was (on the animal, in the bed, in the machine) and its offer turns into a status (`full` on the icon);
  goods coming back from an order and surprises always go in, past full. A new source of goods follows the same rule.
  A full building never stands in the way: *Make room* (`makeRoom`, `src/farm/state/stores.ts`; on the welcome back's
  full row) sells in one press the surplus no buyer or order wants, just enough for what waits, at `MAKE_ROOM.pct` (10 %)
  of its fair price, the worst price on the farm, and for no XP; every place that offers it says what it pays first.
- The stores are meant to bite (the user's decision of 2026-12-14: difficulty spread thin, a little on many things): a
  full silo or barn is the push to sell and to upgrade, never a fault to ease; nothing is lost while it is full. A
  level costs coins as well as its materials (`STORE_COINS`, a row of the price book each): a few at first, then from
  the farm's level 15 a quarter to half an hour of play. The sim's player sells well before it makes room, and
  `JOURNEY.full` is a band (`src/sim/targets.ts`).
- Time away (the page closed or hidden: `cameBack` in `state.ts`) runs the farm on in steps for up to a day (`AWAY_MOST`) and
  tells what happened (`AwayPanel.tsx`, from what was ready before and after): a new producer or machine is in it by
  being a row. A goal is a row in `GOALS` (`src/farm/goals.ts`) whose `count` says what it counts as data
  (`src/farm/measure.ts`: goods got, a stat, what a machine made…); a new good the farm makes is counted in `got` where
  it comes in, as the others are.
- Surprises (a building material) have their odds in `ITEM_ODDS` and roll on the farm's own dice (`setRandom` in
  tests); orders are rows of the board (`farm.orders`), the tractor's trip a timeline (`tractorRoute.ts`), both in the
  save like the line at the gate.

## Prices and sales (src/farm/prices.ts, priceBook.ts, mood.ts, ledger.ts)

- Every sale pays whole coins: a price may carry a share more (a machine's level, the day's factor), so each path that
  pays rounds what it pays (Make room: each good's line), and the save reads coins and stats back whole.
- Every price is one sum with named parts: `priceOf` is `priceAt` with the farm's parts (its machine's level, the
  day's factor), and the views call `priceAt` with a farm's own (`marketView`, `planView`, at `computerNow()`), so the
  computer never disagrees with a sale. `BUYER_OFFERS` (`data.ts`) is the gate's table of offers and their odds: a
  buyer's offer is drawn from it, and the Market shows it.
- Every price the game has is a row of the price book (`src/farm/priceBook.ts`, `__home.prices` on a ?debug page:
  the admin dashboard's door): a stable key, a group, a name, its start; `setPrice` changes it in its own table and in
  every table that copied it, `priceOverrides` / `applyPrices` keep and load what was changed. The prices stay in
  their tables (where the code reads them); a new table of prices is a group there (`priceBook.test.ts`, its name in
  `GROUP_NAMES`). The admin dashboard's Prices (`?admin`, `src/admin/AdminPage.tsx`; `?prices` opens it there:
  `src/farm/PricesPage.tsx`; the dev-pages chunk: no player downloads it) sets them on one device, to try in play;
  what was changed is copied as text, and becomes the game's own when it is written into the tables.
- Everything the dashboard sets is one settings document behind one door (`src/admin/source.ts`: `load`, `save`,
  `forPlay`): a section by name holding only what differs from the game's own (`prices`, `events`), read safely
  whoever hands it over (`readDoc`: a section the game does not know dropped, every number bounded) and kept by a
  `Source` — today this device; a server's would be one more, put in with `setSource`, nothing else changing. The
  farm's start and the loading screen put in `forPlay()`: the kept document in play, the empty one where the game is
  tested (under Vitest; on a ?debug page unless `&settings=on`). A new setting is a section there with its own bounded
  reader, its line where the game starts, and a tab of the dashboard (which works on the tables themselves,
  `src/admin/desk.ts`, and keeps what differs). `47-admin` opens it on a phone: 44 px targets, words of 15 px.
- A made good's price is the making formula's (`src/farm/economy.ts`), never set by hand: what goes into it at each
  thing's own price, what its time is worth (the job's law, `jobWorth`), raised by its stage's share (`STAGES`: a first
  making 0 %, a second 10, a third 20, a fourth 30). `stages(good)` counts the makings from the recipes alone: a raw
  good 0, one more than the deepest thing that goes in, and a quick turn of one good into another (`isTurn`: the mill's
  flour and sugar, the loom's cloth) none, its good priced by hand like a raw one. `economy.test.ts` holds every made
  row of `PRODUCE` to `madePrice` and prints the number a row should have. The same table says how wanted a stage is
  (`wanted`: 100, 70, 40, 25): buyers and orders draw what they ask for by it (`drawWanted`), so a deep good is a rare
  ask and what is on the way to it stays wanted; a made good's `maxAsk` is `madeAsk`'s (two, or one when dear or of many
  things). The table's numbers are the price book's `making` group: set on a device, every made good that was the
  formula's follows (`follow`: an ingredient's price too), and one set by hand stays as set.
- The day's factor is the one `priceEvents` setter, `dayFactor` (`state/day.ts`): the lucky draw's ×2 times the town's
  market mood (`mood.ts`: ±10 %, half a shared wave of 13 days and half each good's own of 7 to 11, by the date alone,
  the same on every farm, never because you sold; never a building material), judged on the events' day (a time away's
  step on its own). Quiet where the game is tested (under Vitest; on a ?debug page unless `&mood=on`; `ready()` and
  `bootApp` quiet it): a test turns it on with `setMood`, a page with `__home.mood.on(true)`. The vegetable index is
  100 × the crops' mean mood. A change to its numbers is checked against `npm run sim` with it on.
- Every sale calls `sold(channel, good, units, coins)` once, where it pays (`state/ledger.ts`: the gate, an order split
  by each line's share, the manager, your shop, the contractor, Make room's clearance: `room`); a decline writes
  nothing. `ledgerNow()` gives the book (`farm.ledger`: `LEDGER_DAYS` of the device's calendar), `bookView` draws it. A
  new place to sell is a `Channel`
  (`ledger.ts`) and a row of the views (`marketView`'s channels, `CHANNEL_WORDS`). `MarketFarm` needs `ledger` (pass
  `farm`). `41-computer` buys it both ways and opens every app and tab upright and sideways.

## The week's events and the farm news (src/farm/events.ts, src/farm/news)

- An event is a row of `EVENTS` (like `HOURS`): its weekdays and whole hours by the device's own date and clock (local
  time), what it changes (`boost`) and by how much: Monday's and Sunday's market (buyers at the gate twice as often),
  Tuesday's delivery day (a special order's tip paid twice over), Wednesday's harvest festival (crops grow twice as
  fast), Thursday's gift day (a buyer's or an order's gift comes twice), Friday evening's machine rush (every
  machine's jobs twice as fast, the kitchen's stations too), Saturday's lucky draw. The farm judges them at
  `eventTime()` (`src/farm/state.ts`) and each rule asks `eventSpeed(boost)` where it already runs: no new state but the
  record. A time away (`goOn`) judges each 5 s step at its own time: an event counts only for the part it was on.
  Times shown (a bed's, a machine's) are real seconds: divided by the speed.
- The lucky draw: once on its day (`drawLucky`, on the farm's dice), two goods a buyer could ask for; they sell for
  double that day wherever they are sold (`priceEvents` in `src/farm/prices.ts`: every sale prices through `priceOf`),
  and what already waited for them is raised at once (a buyer's offer, an order's pay by their share; kept after the
  day: a deal made is kept). Events give no XP of their own (a sale is still worth its coins).
- The save keeps `farm.events` (`sanitizeEvents`): the draw (its date and goods) and the events the news has shown (its
  badge on the corner menu: an event on and not shown, or the draw not made). A new kind is a row; its effect a
  `boost` asked where the rule runs.
- A row can be changed within bounds (the dashboard's Events; `setEvent`, `applyEvents`, `eventChanges` in
  `src/farm/week.ts`): turned off, its weekdays, its whole hours, its strength (1.5 to 5 in halves; the gifts whole).
  Every reader asks `EVENTS` — the loading calendar, the news, each rule — so all follow the same rows, and a row's
  `say` and `chip` are written from its strength: no words name a number of their own, nor a list of what it reaches.
- The news is the corner menu's "Farm news" (`src/ui/HudMode.tsx`): `NewsCard` draws `newsView` (now, coming soon, the
  draw's reels), `NewsPanel` reads the farm. Events are off under Vitest and on a `?debug` page (unless `&events=on`)
  until a test sets a clock (`setEventClock`, `__home.events.set`); `ready()` and `bootApp` in `tests/e2e/helpers.ts`
  turn them off again, so no spec's prices, gifts or speeds depend on the day it runs.
