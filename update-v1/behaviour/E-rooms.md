# E. Rooms as a world (stage 4's unknown, tried 30.12.2026)

> **בקצרה:** חדר הוא לא עולם נפרד. הוא עומד במקום שבו עומד הבית, הדלת שלו על דלת הבית, והקירות והרהיטים שלו הם קופסאות של אותה קרקע.
> כך אדם הולך הביתה, נכנס בדלת, יושב מול הטלוויזיה ויוצא, בלי לשנות שורה ב-`src/life`. ניסוי קטן הוכיח: 23 מקומות, שלושה ימים, אפס תקלות.

The trial is `lab/engines/life/zz-rooms.ts`, `zz-rooms.test.ts`, `zz-shot.ts` (not to be merged). Every number here was printed by it, on the
shared 4-core machine while other agents ran (load 5 to 10), so times are rough and their spread is given.

## 1. The way chosen

**A room is cells of the same ground, standing where its house stands.** `withRooms` (the trial) does, for each lived house:

1. makes one room (`furnish`, `furniture/room.ts`), turns it half round and moves it so that its own door mark lies on the house's door (the leaf's plane);
2. takes the house's boxes out of `World.boxes` where the room is (a box without a rectangle is at most four boxes) and puts in: the room's two whole walls
   with a gap for the door, its two cut-away walls as unseen boxes 0.25 m outside the floor's edge, and one box for each piece that stands on the floor;
3. turns the room's marks (`furniture/acts.ts`) into spots: `sit` through `sites.ts` `round` as outdoors, `lie`, and `stand` marks whose word is washing or cooking;
4. moves the home's own spot (`…:door0:home`, hidden) to the room's open edge: "the rest of the house". Whoever goes home walks through the door and the room and is gone there.

Nothing of `src/life` changed: the same `ground`, `way`, writer and judge. Why this way: every rule that exists (no body in a box, corners cut round, two keep apart,
stepping aside, scenes, the hunter) holds indoors for nothing, and the game's shared code is not touched.

| Proved by running | Result |
|---|---|
| 8 towns and one place of each of the 15 themes, three days, five people | 23 worlds, **0 faults**; 48 rooms, 141 spots inside, 259 things done inside |
| Every way from outside to a spot inside (towns 1 to 3, two days) | 34 of 34 pass within 0.3 m of the doorway's middle |
| Does the judge see a room? Days written without its boxes, judged with them | 25 to 68 faults a town (`wall`): yes |
| One toilet spot a room, hidden, `many: 1` | used 26 times, never by two at once |
| The picture | a baker in the armchair before the television, two at the bench, the door, the yard behind |

**How many.** One room for each lived house (two households that share a house share it), of one kind: `living` (sofa, television), `cabin` or `farm` (bunk, stove, table).
No room engine makes a whole flat, so the rest of the house stays what `home` is today: hidden. Sleeping at night stays there until a home has a bedroom.

## 2. The ways refused
| Way | Why not |
|---|---|
| A room as its own small ground, joined at a door | a way, a move and every rule of the judge would have to cross two grounds: `ground.ts`, `write.ts`, `read.ts`, `rules.ts`, `notice.ts`, all shared with the game |
| The room beside the place, or outside its disc | the ground is one disc and only its largest open piece counts; a jump from the door to the room is a fault |
| Several rooms a home | the room engine makes one room, one door, two walls; three rooms are 45,000 to 71,000 triangles a home. Later, if asked |
| The smallest room of its kind (so that it fits the house) | 4 of 5 living rooms were shut to the brain: see section 5 |

## 3. Numbers
| Measured | Plain | With rooms |
|---|---|---|
| Two days for five, town 1 (3 rooms, 11 spots inside), median of 7, three rounds | 213, 284, 282 ms (204 to 386) | 256, 310, 296 ms (240 to 398): **+5% to +20%** |
| Two days for five, town 3 (3 rooms, 11 spots inside) | 120, 179, 164 ms (117 to 208) | 193, 253, 249 ms (173 to 302): **+41% to +61%** |
| Making the world of a made place | 28 to 139 ms (medians) | + 10 to 81 ms for the new ground and spots |
| Making one room (`furnish` and its meshes) | – | 29 to 107 ms; a living room asked for a television by trying again: up to 12 of them (town 3: 387 to 610 ms for three rooms) |
| Boxes of a world | 54 to 78 | 94 to 125 |
| Drawn: one room | the house it stands for: 4,240 to 6,400 triangles, 4 to 6 draws | 15,109 to 23,601 triangles, 6 draws: **+9,000 to +19,000 triangles and no draw more for each open home** |
| The whole town 1 on the screen, three homes open, with shadows | – | 328,783 triangles, 109 draws (the place's things alone: 120,344) |

## 4. How somebody inside is drawn

`zz-shot.ts` draws it with what exists: the place's item list with the house's item swapped for `{ what: 'room', thing, spots: [{ at, yaw, y: -0.08 }] }`, given to `PlaceStage`.
A room is already a cut view (two walls). So: **one home open at a time** (whose person is followed or pressed), its house not drawn and its room drawn in its place;
whoever is inside a closed home is not drawn. Seen in the picture: the door wall is the one that looks at the yard, so a camera in the yard sees its back.
The page turns the camera to the cut side, or the door wall is made apart (as `doors.ts` makes a leaf apart) and left out while the camera is before it.

## 5. What breaks, and what does not
| Tried | Found |
|---|---|
| The door | 0.88 m wide; ways go through it, both ways, no fault. The leaf is not moved: `play.ts` opens a leaf only on arriving at a `:home` spot, which is now deep in the room |
| Two in a narrow room | no fault in 69 days of worlds: the writer's discs and waits work there. Not looked at by eye |
| A room smaller than the brain's body | the room keeps a way free for a body of 0.19 m on cells of 0.15 (`layout.ts` `walkable`), the ground asks 0.22 on cells of 0.25. With the cut walls on the floor's edge the first room tried was shut, at the smallest size and at half; 0.25 m outside it, 44 of 48 open at half size. Smallest size: 4 of 5 living rooms shut |
| The room and its house | at half size (5.2 by 4.3 m) 37 of 48 rooms stand more than 0.3 m out of their house's boxes, 3.96 m at most: unseen walls on the lawn, and a tree may stand in a room. The room must be made to the house's measure |
| Waiting outside a toilet | never two inside. Nobody waits: the second chooses again, as today. The wait and the knock are B's task 4, and need a `wait` spot beside it |
| A visitor in somebody's house | 159 of 259 things done inside were done in a house not theirs: nothing forbids it (`theirs`, `write.ts:310`, knows only `home` and `step`) |
| A day begun indoors | `begin` puts everyone at their home spot, hidden; the first move walks out through the room and the door. No fault |
| Rain | a spot in a room is not under a roof for the writer (`EAVES`, `write.ts:52`): scenes there are cut when it rains |
| Outdoor things done indoors | `seat` and `table` rows work on a sofa and at a kitchen table as they are (lunch, read, cat, share, old-photos were done there). Some should not (sunbathing): a row may say `out: true` |

## 6. Offers in a room (B-acts sections 2 and 3)
| Piece and mark | Sort of spot | Rows | Tags | Needs (the round picture) |
|---|---|---|---|---|
| sofa, armchair, pouf: `sit`, in a room with a television | `tv` | the ten of pack `tv`; the trial's `tv-in` | `tv`, `rest` | family `television`, `at: 'sit'` |
| stove, counter, island: `stand` with stir, fry, taste, knead | `stove` | `soup` and `knead` move here from `home`; pack `cook` | `cook`, `food` | family `stove` |
| table and chairs: `sit` | `table` (there today) | eat, lunch, tea: as they are | `food`, `drink` | – |
| bed, bunk: `lie` (never the upper bunk) | `bedin` | nap; sleep, once a home has a bedroom | `rest`, `all` | family `bed` |
| basin, kitchen sink: `stand` with `wash` | `basin` | `wash-soap` after the toilet (B 3.5) | `wash`, `all` | family `basin` |
| toilet: no mark (`PRIVATE`, kept) | `toilet`, in `INSIDE`, `many: 1`, at a shut door | B's `toilet` rows: `by: ['toilet', 'home']` | `toilet`, `all` | family `toilet`; nobody is shown |

## 7. Files and functions to change
| File | Change |
|---|---|
| `lab/engines/furniture/room.ts` `furnish` | a room to a measure in metres (`fit: [w, d]`) and not only by its two sliders; `must: 'television'` in place of trying again; the door wall apart for the stage |
| `lab/engines/furniture/layout.ts` `walkable` | the body's half as an argument: 0.3 m for a room people live in |
| `lab/engines/life/rooms.ts` (new, from `zz-rooms.ts`) | `roomFor(house, spot)`: the room, where it stands, its boxes (`minus`), its wants |
| `lab/engines/life/sites.ts` | `indoors(room): Want[]` and the table piece → sort of section 6, beside `YARD` and `THINGS` |
| `lab/engines/life/of-place.ts` `worldIn` | after `standing(p)`: the houses' boxes give way to rooms, the rooms' wants join `wants` (so `Picks` places them, not a second pass as in the trial), the home's tries are inside; `Read` gains `rooms` |
| `src/life/rows.ts` | `SORTS`: `tv`, `stove`, `basin`, `bedin`, `toilet`, `wait`; `INSIDE`: `toilet`; `Site.of?: string` (the home it is in), `Site.roof?: true` |
| `src/life/write.ts` | `theirs` (:310): a spot with `of` is for who lives there, and for who is in a scene with one of them; `roof` beside `EAVES` (:853, :877, :1229) |
| `src/life/rules.ts` | the `house` rule (:216) for `of`; the rain rule (:243) for `roof` |
| `lab/engines/place/doors.ts`, `lab/engines/life/play.ts` (:109, :252, :274) | the front leaf opens for whoever's track crosses the doorway; the inner door has no leaf |
| `lab/engines/place/stage.ts` `PlaceStage` | `open(house)`: the room in the house's stead; bodies in a closed home not drawn (`play.ts:560`) |
| `lab/engines/page/life.ts` | a press on somebody inside opens their home and turns the camera to its cut side |

People without tags in a place without rooms get the same days: `of` and `roof` are absent there, and the new sorts are in no old row.

## 8. Tasks, each with its test

1. **A room to measure, open to the brain** (`room.ts`, `layout.ts`). Test: for every lived house of 30 places, the room stands inside the house's boxes by 0.1 m, and `ground` of the room alone has a way from the door to every mark.
2. **`worldIn` with rooms** (`rooms.ts`, `sites.ts`, `of-place.ts`). Test: `of-place.test.ts` `owes` on every theme, with rooms; a place made twice is the same world; break it once: no gap in the door wall, and "no way to it" is said.
3. **The contract** (`rows.ts`, `write.ts`, `rules.ts`). Test: nobody at a spot of another's home unless in a scene with who lives there (the judge's `house`); a scene in a room goes on in rain; the unchanged-days test of stage 0 stays green.
4. **Rows** (`offers.ts`): `tv`, `stove`, `bedin`, `basin` rows with their tags and `needs`. Test: in 10 towns of two days somebody watches television and somebody cooks, seen; the rows' test holds their sorts.
5. **The door and the stage** (`doors.ts`, `play.ts`, `stage.ts`, the page). Test: the leaf is open while a body is in the doorway and shut after; a body in a closed home is not visible; a picture of an open home from the cut side.
6. **The hunter** (`people.hunt.ts` `townOf` with rooms): its own judge over two weeks, the wide run at night.

## 9. Risks

- Houses smaller than the smallest room (hall 3.0 by 2.7 m) or with a door that does not look to the front: left as they are today (hidden). The trial met no turned door among the lived houses of its 23 places.
- A phone: a made room is 15,000 to 24,000 triangles and 29 to 107 ms on this machine; nobody measured a phone. Hence one open home at a time, and rooms made when first opened if the boxes can be had without the meshes.
- A crowded room: about three spots a room stood in the trial (141 in 48), fewer than the seats it shows.
- The floor is 0.1 m high in a room: the stage sinks the room, or lifts whoever is inside.

## 10. Not settled

- Whether `furnish` can give boxes and marks without building meshes (the trial builds all): it decides whether every home or only the open one is made at the start.
- How two in a narrow room and a meeting in the doorway look: the judge is silent, no picture was taken of it.
- Shops and the café as rooms (the room engine has them), and a bedroom for the night.
- Whether whoever sits before a television looks at it: the seat's own turn was used; in the picture the armchair does.
