---
paths:
  - "src/home/**/*"
  - "src/scene/{Furnishings,WallThings,Dressing,House,Walls,Door,GardenDoor,Floors,Ceilings}.tsx"
  - "src/data/{layout,home,screens}.ts"
  - "src/farm/computer/**/*"
  - "src/lib/{loader,saveKeys}.ts"
  - "src/assets/furniture/**/*"
  - "scripts/{render-furniture-art,optimize-models}.mjs"
  - "scripts/assets.manifest.json"
  - "tests/e2e/{15-decorate,31-house-edit,41-computer}.spec.ts"
---

# The house: furniture, shell, computer

## The house's furniture (src/home)

- Where each piece stands is data in the farm's save (`layout.ts`: the rules for where a piece may go, `catalogue.ts`:
  each kind's size, layer, price and weight). A new kind gets a catalogue entry, a model in `PieceModel`
  (`src/scene/Furnishings.tsx`) and its picture: `node scripts/render-furniture-art.mjs` (dev server up).
- A room holds pieces up to `ROOM_WEIGHT` (60k triangles, `layout.ts`; *This room is full*), measured so that full
  rooms keep every first-person view in the house inside `05-budget` (the views over it are its listed debts). A
  kind's `weight` is its model's triangle count and `05-budget` fails when a model draws more: keep a piece under its
  weight — slim a heavy model (`simplify` in `scripts/assets.manifest.json`, then `npm run assets:optimize`) rather
  than raise the weight; if a weight or the limit must change, measure again.
- A new farm starts on the farm and does not download the furniture's models before it plays: they come down in idle
  time a few seconds into play (`downloadLater`, `src/lib/loader.ts`; `startsOnFarm`, `src/lib/saveKeys.ts`); a farm
  that opens in the house fetches them first (`saveKeys.test.ts`; `11-startup`: a new farm's first download has none).
- Things that stand on a piece follow it: `OnPiece` for the small ones, `HOSTED` for lamps and pickups (the standing
  lamp is a piece of its own, its light `HOSTED` by it: the house keeps as many lights as it always had).
- What hangs on the walls is a piece on the `wall` layer (pictures, the mirror, the clock, the radiator, the switches,
  the sockets, the screens: its x and z the point of the wall's face, its turn the way it faces, its height the kind's
  `hang`); it slides along the walls of a room, clear of corners and openings, and a tall piece keeps from under it.
- The house's shell is the save's too (`src/home/shell.ts`, `farm.home.shell`): where each doorway, window and the
  garden door is along the walls it may be in (a window round its room's corner, a doorway only between its two rooms),
  which are closed (wall), each room's paint (its own side of each wall) and floor. Decorating slides, closes and opens
  them, paints and lays floors (free, with undo); the number of openings never changes, so `05`'s worst case holds.
  Everything built from the openings follows the save's: the walls (built and merged again by colour), their
  colliders, the doors, the light shafts, the portals and the sun's windows, the camera's limits, the route, the rules.
- Blocking the way is the player's choice: a piece that leaves a doorway, a room, a screen or a lamp out of reach fits
  with a word (`warn`, amber), never a refusal; what stands or hangs must still not go through a wall or another piece,
  nor where the kitchen's door shuts and swings. Decorating ends with `keepPlayerClear` (never inside a wall or a piece).

## The house's computer (src/home/Computer.tsx, src/farm/computer)

- A piece of furniture (`computer` in `catalogue.ts`: 500 coins, Tables; its model `ComputerDesk` in `Furnishings.tsx`,
  its screen the vegetable index, drawn as the farm changes, at most once a second, only in its room), used with the
  action button (*Use the computer*): its desktop opens (`ComputerPanel` reads the farm, `ComputerDesk` draws its
  `DeskView`), the Today widget and the apps, a row each of `APPS` (`apps.ts`: Market, Planner, Sales book; a new app
  is a row). While the house has none, the studio's desk carries its price tag: a card, then it stands at the free spot
  nearest the desk (`place.ts`). An app's window is over the sheet (`data-over-sheet`): Esc closes its page, the window,
  then the computer. It gives no XP and asks nothing: everything it shows is the game's own numbers. Today's last
  line comes only in a week the sales book holds Make room's sales (`BookView.cleared`, the `room` channel): how many
  goods it cleared, for how many coins, and that a bigger building or an earlier sale pays far more.
