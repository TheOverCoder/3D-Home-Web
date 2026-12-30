# Plan C: the objects an act needs, and the engine's page
Paths are from the repository's root. "Counted" = by grep today; "guess" = by eye, to be set right when built. Lab first; the game only on the user's yes.
## 0. The short of it
1. Most acts **already name their object** (80 `holds` rows in 247 acts, counted). What is missing is a word for a piece of furniture ("needs a toilet"), and points on the object: where the mouth goes and where it burns.
2. A **reference object is a recipe** the engines already make (`Recipe`, `lab/engines/base/engine.ts`). So the toilet, the cup and the cigarette are kept in one way, and every slider of the furniture and tools engines is a way to swap.
3. The page is **one new tab, "התנהגות"**, on the people's stage that is there. It adds a sheet of the person, tag chips, an act's card and a compare view. It copies no slider of the body, face or clothes tabs.
4. Smoking needs six tool rows, one table piece, about eight acts, a new grip, a "to the lips" space and a small smoke. Nothing of it exists today.
## 1. What is there already (not planned again)
| What | Where | What it gives here |
|---|---|---|
| `Act.holds`, `on`, `rest`, `seat`; `GRIPS` | `lab/engines/motion/act.ts:12`, `:66-106`; `:22` | the thing in each hand, the tool sat on, the seat's height; hand to working end |
| `Held`: `grip`, `second`, `thick`, `kg`, `both`, `hangs`… | `lab/engines/tools/kit.ts:8-34` | where a hand takes it. **No mouth or burning point** |
| 55 tools (counted), two looks each: `toolOf`, `HEFT` | `lab/engines/tools/engine.ts:126`, `heft.ts:5` | any tool from a small recipe; its kilos and millimetres at the grip |
| Fist closes on 3 to 39 mm | `lab/people/engine/hold.ts:24-34` (`CURL`, `grasp`) | any handle of that thickness is held right |
| `mover.has(held)` | `lab/engines/motion/mover.ts:311` | the hands go by the real tool's own grips, so a longer broom works |
| **A swap, by the same name only** | `lab/people/engine/hands.ts:27-34` (`InHands.ask(act, seed, own)`) | the person's own cup takes the act's cup's place |
| 126 kinds of furniture (counted), with Hebrew names | `lab/engines/furniture/engine.ts:22`; toilet and basin `wet.ts:569-570` | `toilet` 'אסלה', `basin` 'כיור' |
| Marks (`sit`, `lie`, `stand`…); which acts belong to which piece | `Mark`, `lab/engines/base/thing.ts:16`; `ON`, `STAND`, `furniture/acts.ts` | seat's height; `basin` → `wash` (`:47`) |
| **Nobody is shown at a toilet or bath** | `lab/engines/furniture/acts.ts:105-106` (`PRIVATE`) | the rule we must keep |
| Weight: slower, two hands, a lean | `src/life/load.ts`, `lab/engines/motion/load.ts` | a swap for a heavier thing shows by itself |
| "ביד" chips: any tool in the hand | `lab/people/creator/app.ts:876-879` | stays; the new card links to the same `take` |

The brief says `handles.ts`: there is no such file. It is `lab/engines/motion/open.ts` (`handleOf` `:12`, `standAt` `:74`) with `mark('handle')` in the furniture. Nothing to add there.
## 2. Objects
### 2.1 One new field, one function
Hands are said by `holds` and seats by `rest: 'chair'`. Only a piece one goes **to** has no word:
In `Act` (`lab/engines/motion/act.ts`): `needs?: { fam: string; at: 'sit' | 'stand' | 'behind' }`. A toilet is `{ fam: 'toilet', at: 'behind' }`.
`behind` = behind a shut door: the person is never drawn there.

New file `lab/engines/motion/needs.ts`, with `FAMILIES` (the table of 2.2) and:
- `needsOf(act): Need[]`, worked out from `holds`, `on`, `rest` and `needs`. `Need = { key, fam, at: 'L'|'R'|'both'|'mouth'|'sit'|'stand'|'behind', label }`. **The page, the tests and planner B ask only this function**, so no act says its object twice.
- `refOf(act, need): Recipe`: the reference. Order: this act's own, then the family's, then the first member at seed 1.
- `may(act, age)`: the one 18+ gate (4.4).

New data file `lab/engines/motion/refs.json`: `{ "fam:toilet": Recipe, "act:smoke-lean/R": Recipe }`. Written by the lead from what the user hands back (3.5). A test reads each through `read()` of its engine, so a broken one fails.
### 2.2 Families: what may take whose place
A family = same **use**, same **way to hold**, same **size class**. Not only the same grip: a hoe and a broom are held alike, but nobody sweeps with a hoe.

| `fam` | Hebrew | Members today | To add | What must agree |
|---|---|---|---|---|
| `drink` | משהו לשתות | cup (2 looks), jug for pouring only | glass, bottle, can; beer or wine is a member of its own with `from: 18` | mouth point, upright until tilted |
| `bite` | משהו לאכול | apple, bread | sandwich, ice cream, crisps | mouth point, one hand |
| `read` | משהו לקרוא | book, letter, phone | newspaper | which way it faces |
| `dig`, `sweep`, `hit` | כלי אדמה, מטאטא, פטיש | hoe, spade, rake, fork; broom; hammer | mop, mallet | length by `GRIPS.end`, 26-33 mm |
| `hang`, `front` | תלוי ביד, בשתי ידיים | bucket, basket, bag, lantern, can; crate, sack, log, stone | – | `hangs` or `both`; weight decides who can |
| `smoke` | לעישון | – | six, chapter 4 | mouth and burning points, **18+** |
| `seat`, `high-seat` | מושב, כיסא גבוה | chair, armchair, sofa, stool, bench…; barstool | – | a `sit` mark, height 0.38-0.55 m (guess); above it |
| `toilet` | אסלה | toilet (old high cistern, or modern) | – | a `sit` mark, a door before it |
| `sink` | כיור | basin (cupboard, foot, stand) | kitchen counter with a sink | rim 0.82-0.90 m |
| `tv`, `bed`, `wall` | טלוויזיה, מיטה, קיר | television; bed, daybed, couch | a plain piece of wall | a side to look at; a `lie` mark; a `lean` mark (the kind exists) |

A family member is a kind plus any values, so "a green rustic toilet" is a member with no new row. The furniture engine's `group` is for its menu and stays as it is.
### 2.3 How an act stays right after a swap
| What changes | Who sees to it | New? |
|---|---|---|
| Thickness; a pole's length; weight; where they stand | `grasp()`; `mover.has()`; `shareOf`, `loadOf`; `marksOf` (`acts.ts:115`) | no |
| Seat's height and depth | the piece's `sit` mark. Today `Stage.seatOf` (`lab/people/creator/stage.ts:97-113`) always makes chair no. 7: it must take the reference recipe | small change |
| Basin's height | the wash act's hands are at a fixed height: they must come from the piece's rim. Give the basin a `top` mark at its rim, and let the act's hands use the `spot` space (`IN.spot` exists) | small change |
| **Where the mouth is** | today every act guesses it by numbers written for one cup: `drink` puts the hand at `['head', 0.055, 0.03, 0.17]` (`acts/sit.ts:148-156`). A longer thing goes into the cheek | **yes, below** |

**The mouth.** Two optional points on `Held` (`lab/engines/tools/kit.ts`):
```ts
mouth?: { at: V3; along: V3 }   // what touches the lips, and which way it goes into them
burns?: V3                      // where it glows and smokes
```
and one hand space in `pose.ts` `IN`: `lips`. `R: ['lips', 0, 0, 0.02]` = "bring this thing's mouth point to 2 cm before the lips". The solver takes the hand's turn from the act as it does now, then moves the wrist by the vector from grip to mouth point. The lips' place is `MOUTH` (`lab/people/engine/faceFields.ts:13`), scaled with the head. Then `drink`, `tea` and `bite` can move to it one by one; an act without it stays as it is.

**Swap in the hands.** `InHands.ask` compares families and not names: one line (`h.what === own.what` → same `fam`), and it takes a `Recipe` where it takes `{ what, seed }`.
## 3. The page
### 3.1 What is reused, what is new
| Part of the screen | From |
|---|---|
| Canvas, turning, zoom, undo and redo, the dice button | the people's stage `#e-people` in `lab/engines/page/index.html`; `Stage` |
| A tab on the same person | the way `motionTab` does it (`lab/engines/page/guests.ts:52`) |
| Chips, sliders, rows, titles, keep, copy | `lab/engines/page/ui.ts` |
| Free swap with every slider | `Panel` (`panel.ts:14`) of the furniture or tools engine |
| The random person | planner A's dice for the sheet, over `anyone()` (`lab/people/engine/dress.ts:71`) for the looks |
| Signs over heads, pictures of needs | `page/signs.ts` |
| **New** | `lab/engines/page/doing.ts` (the tab), `doing.test.ts` (what it lists and says, without a page), `round.ts` (round pictures of objects) |

Not made again: body, face, hair and clothes tabs, the act list by group (תנועה), the day of a whole place (עולם חי). "Smoker", hobbies and tags live only on the new tab. The Life tab later shows a tap-through "פתחו בהתנהגות" to it.

Rules for all of it: 360 px wide, right to left, targets 44 px, rows that scroll sideways where chips do not fit (`.line`), the stage stays on top while the panel scrolls, nothing said by colour alone, less motion respected (`Stage.still`): then an act is stepped by hand.
### 3.2 Screen 1: the person
```
┌──────────────────────────────────┐
│ דמויות  בגדים  תנועה [התנהגות] ▸ │  tabs, scroll sideways
│  (the person)   ↶ ↷   קרוב/רחוק  │  the stage that is there
├──────────────────────────────────┤
│ [ 🎲 דמות אקראית ]   [ 🔒 נעילה ] │
│ 🎂 גיל 65                      ✎ │  tap a line: its control
│ 📏 גובה 1.75 מ׳                ✎ │  opens under it, one at a time
│ 💪 חוזקה 3 מתוך 10 · חלש מאוד  ✎ │
│ 🚬 מעשן: סיגריה מגולגלת        ✎ │  under 18: no such line
│ 🎭 רטנן עם לב · ⚖️ מבנה רזה    ✎ │
│ ❤️ אוהב: 🎤 לשיר 📺 טלוויזיה    ✎ │
│ כל הגוף והפנים ›                 │  goes to the tabs that exist
├──────────────────────────────────┤
│ [📺 טלוויזיה 12] [🍔 אוכל 31]    │  number = acts with the tag,
│ [🚬 עישון 8] [🚽 כל האנשים 9] ▸  │  liked ones first
│ [ ▶ תנו לדמות לבחור לבד ]        │  planner A's chooser
└──────────────────────────────────┘
```
Numbers in the sketches are examples. Every line has a lock, as `Panel` has: "דמות אקראית" then changes the rest. A line that a rule filled in (heavy → "loves food") says so in small print: "נבחר לפי המבנה · אפשר לשנות", and ✕ takes it off for good.
### 3.3 Screen 2: a tag's acts, and an act's card
```
┌──────────────────────────────────┐     ┌──────────────────────────────────┐
│ ‹ חזרה      🚽 כל האנשים (9)     │     │ ‹ עישון   נשענים ומעשנים   ▶ ⏸  │
│ + עוד תיוג:  [📺] [🍔] [🎤] ▸    │     │ [×1][×½][×¼]  [◂ תמונה ▸]  ⟳    │
│ ┌──────────────────────────────┐ │     │ תיוגים: 🚬 עישון · 😌 מנוחה     │
│ │ ▶ הולכים לשירותים   ○ אסלה   │ │     │ סיכוי לדמות הזאת: גבוה · למה? › │
│ ├──────────────────────────────┤ │     │  ╭────╮  נדרש: משהו לעישון      │
│ │ ▶ שוטפים ידיים      ○ כיור   │ │     │  │ 🚬 │  סיגריה מגולגלת         │
│ ├──────────────────────────────┤ │     │  ╰────╯  [ ✓ השאירו אותה ]      │
│ │ ▶ שיהוק שלא נגמר  🎲 נדיר    │ │     │          [ ⇄ החליפו חפץ ]       │
│ │   רק לשובבים או שתויים       │ │     │ ⚠ היד רחוקה 1.4 ס״מ מהשפתיים   │
│ └──────────────────────────────┘ │     │ [ ⊞ השוו כמה חפצים וגופים ]     │
└──────────────────────────────────┘     └──────────────────────────────────┘
```
- A second tag narrows the list (TV + food = both). An act with two tags is counted in both chips.
- An act this person cannot do is grey with its reason in plain words ("אין מספיק כוח"), from planner A. Acts of 18+ are **not listed at all** for a minor.
- An act with two objects (lighter and cigarette) has two such lines. ⚠ appears only when a number of 5.3 is over its limit.
- **Toilet**: play shows the person walk up, go in, the door shuts, a small sign, and they come out. The toilet itself is in the round picture and on the swap screen, never with a person on it. "Fit" (seat height for this person) is said in words and numbers.
### 3.4 Screen 3: swap
```
┌──────────────────────────────────┐
│ ‹ חזרה          מחליפים: אסלה    │
│  (◉)  (○)  (○)  (○)  (○) ▸       │  round pictures, 64 px: the reference first
│ [ 🎲 עוד שש ]  [ ⚙ עצבו לבד › ]  │  the engine's own Panel, kind locked
│ (•) לכל הפעולות עם אסלה          │
│ ( ) רק לפעולה הזאת               │
│ [ ✓ זה הייחוס ]                  │
└──────────────────────────────────┘
```
Tapping a picture changes it at once on the stage while the act goes on. "עצבו לבד" opens the existing `Panel` of that engine with `kind` (or `what`) locked to the family, and comes back with its recipe.

Round pictures: `round.ts` draws one object into a small target once, with the stage's own renderer, and keeps it by its recipe's text (at most 60 kept, a guess). A sprite made ahead (as `pictures.jpg` in `lab/people/build.mjs`) would not know an object the user has just made.
### 3.5 Where a choice is kept
| Where | Can today | For this page |
|---|---|---|
| This browser (`keep`/`kept`, `ui.ts:46-53`) | yes | `doing:refs`, `doing:person`, `doing:notes`. Always |
| Text to paste in the chat (`copy`, `ui.ts:61`) | yes | one button "העתיקו את הבחירות שלי": the changed references and notes, one JSON |
| A published page's own database | the **design lab** has it (`lab/play/reviews.ts`, `claude.use('db')`); the engines page does not | same way: a doc `refs/all`, a doc `notes/<act>`. The lead reads them. Falls back to the two above |
| The repository | no page can | the lead puts the JSON in `refs.json` with a small script that checks each by `read()` |

Until the lead has done so, the card says "נשמר אצלכם", and after it "זה הייחוס". The page never claims that a choice reached the project.
## 4. Smoking, from end to end
### 4.1 The things (new rows of `lab/engines/tools/home.ts`; all sizes are guesses)
| `what` | Hebrew, two looks | Model | Held | Mouth point | Burning point | Smoke |
|---|---|---|---|---|---|---|
| `cigarette` | סיגריה: רגילה / דקה | tube 84 × 8 mm, tan end | between fingers | filter's end | the tip | thin line, a puff out |
| `rolled` | מגולגלת: ישרה / קצת עקומה | cone 70 mm, 6 to 8 mm, a twist, uneven | between fingers | thin end | thick end | as above, a little more |
| `cigar` | סיגר: חום / כהה | tube 125 × 17 mm, a band | thumb and fingers | cut end | the tip | slow, thick |
| `smokepipe` | מקטרת: ישרה / כפופה | bowl 38 mm, stem to 140 mm | **bowl in the palm** | stem's end | in the bowl | from the bowl |
| `vape` | סיגריה אלקטרונית: עט / קופסה | 110 × 14 mm, or 80 × 40 | fist or fingers | its top | none, a small light | one big pale cloud, only on breathing out |
| `hosepipe` | פומית של נרגילה | handle 200 × 18 mm, a hose to the table | fist | handle's end | none in the hand | large, soft |

With them: `lighter` (מצית; matches as its second look) in the tools, `ashtray` (מאפרה) and `waterpipe` (נרגילה, about 0.7 m, on floor or table) as `Kind` rows in `lab/engines/furniture/life.ts:389`. No brand, no writing on any. Each new tool needs its `HEFT` row, for a test holds the two lists together.
### 4.2 What the engine lacks for it
| Lack | The way |
|---|---|
| A thing between two fingers. All four fingers turn on one joint (`ISSUES.md`, W22: the pencil has the same fault) | `Grip.pinch?: true`: the thing lies at the finger tips (the `tip: 2` that `mover.reach` knows, `mover.ts:342`) with the fingers half open. A look, not real fingers. If the close-up is not good enough: a second joint for thumb and first finger, a task of its own |
| A thing held by the lips, while both hands light it | `Hold.hand: 'mouth'`: `Holding` hangs it on the head at its `mouth` point |
| Lips that close on it | face moves `round` and `press` exist: a row in `FACES` (`act.ts:131`), `lips` |
| An ember by day. `glow` is 0 by day (`src/lib/sculpt/material.ts:28`) | a small part of its own in a colour over 1, as the lantern's flame is painted (`tools/home.ts`), brighter during the drag |
| Smoke in the lab: none | `lab/people/engine/smoke.ts`: a few soft discs from `burns` and from the lips, one draw for each smoker, at most 12 discs (guess); off when far, in crowds and under less motion. In the game later: the puff of `src/fx/quarks.ts`, not a second system |
### 4.3 The acts (`lab/engines/motion/acts/smoke.ts`, one new file; tags are planner B's)
| `id` | Hebrew | Works with | What is seen |
|---|---|---|---|
| `smoke-light` | מדליקים | cigarette, rolled, cigar, smokepipe | in the lips, lighter in one hand, the other round the flame |
| `smoke` | לוקחים שאיפה | all | to the lips, ember brighter, down, breath out to the side |
| `smoke-tap` | מאפרים | cigarette, rolled, cigar | a tap of a finger over an ashtray, or down beside them |
| `smoke-out` | מכבים | cigarette, rolled, cigar | pressed in the ashtray; standing: under the shoe, then picked up |
| `smoke-talk` | מדברים עם סיגריה ביד | all but the water pipe | talks with the free hand, the smoking hand low and away from the other one |
| `smoke-lean` | נשענים על הקיר | all but the water pipe | back to a wall, one foot on it. Needs a wall: `needs: { fam: 'wall', at: 'stand' }` |
| `smoke-sit` | יושבים ומעשנים | all; the water pipe only here | elbow on the knee or arm rest |
| `smoke-cough` | משתעלים | all | a cough in the elbow; more likely the older they are |

`smoke` and `smoke-talk` are `upper` acts (arms and trunk), so they go over a walk or a seat, as `drink` does. A chain is made of what exists: `next` leads light → smoke → out; the number of drags is planner A's dice. No existing act leans on a wall (`rail` leans over a fence, a recording), so that pose is new and other tags can use it.

**From end to end:** set the line "מעשן" (or 🎲 until one comes) → [🚬 עישון 8] → "לוקחים שאיפה" → under "נדרש" swap through the six; hand, lips and smoke follow → ⊞: four kinds side by side, then one kind on four bodies.
### 4.4 Adults only
One function, `may(act, age)`, over `isGrown` (18, `lab/people/engine/touches.ts:28,52`), and a family's `from: 18`. Asked at every door: the sheet's line, the tag's chip, the list, the dice, `InHands.ask`, the shoot page, and planner A's chooser. Making an adult 17 with the slider takes the thing away at once and drops the "smoker" word. `Offer.who: 'grown'` (`src/life/rows.ts:81`) only says "not a child", so it is **not** enough: an offer that smokes needs its own `from: 18`. The same function holds for drinking and being drunk. Smoking is shown plainly: not as strong or cool, and with a cough and an ashtray.
## 5. Seeing it, and measuring it
### 5.1 By eye, on the page
| Want | How | State |
|---|---|---|
| Turn round; close on hand or mouth | the stage's controls; chips `יד`, `פה`, `כל הגוף`: `Stage.look` (`stage.ts:247`) | exists; small |
| Slow: ×1, ×½, ×¼ | a clock of the stage's own: time × rate, before `mover.step` | small |
| Step by a picture (1/12 s) | pause, `dt` = 1/12. **Back** = begin the act again and run to that moment, as `begin` in `life/play.ts` does: springs cannot run backwards | small |
| Side by side | ⊞: one canvas in 2 × 2 parts on a phone (scissor, as `motion/shoot.ts` does), all on one clock. Choose what differs: objects, bodies (slim, heavy, strong, old and short; a child only where no act is 18+), or both | new |
| Say what is wrong | a note on the act with the moment, the object and the person, kept as in 3.5 | new |
### 5.2 Pictures without the page
`lab/engines/motion/shoot.ts` already draws rows of `{ who, act, tool, look2, view, zoom, from, every }` or a grid (`cells`), through `node lab/engines/shoot/people.mjs`. To add to its row: `ref?: Recipe` (a whole object, not only a name and a look) and `near?: 'hand' | 'mouth'`. `furniture/shoot.ts` has a close-up of a hand to take that from. The page's ⊞ gets "העתיקו כמשימת תמונה": the same choice as a job for this tool. One form for the user's eye and the lead's sheet.
### 5.3 Numbers (`lab/engines/motion/touch.ts`, `touch.test.ts`)
`touchOf(mover, held, act)` returns, for each moment of a round:

| Number | Limit | State |
|---|---|---|
| hand from where the act wants it (`mover.miss`, `mover.ts:281`) | 6 cm | held by `use.test.ts` |
| fingers from the thing | 3 mm | held by `hold.test.ts`; new for `pinch` |
| arm inside the body | 3 cm, a few known debts | held by `apart.test.ts` |
| **mouth point from the lips**, during the drag, sip or bite | 1 cm (guess) | new |
| **its way into the lips** against straight ahead | 35° (guess) | new |
| **burning point from the face, hair and hands** | never under 3 cm (guess) | new |
| **hips from the seat**, clothed, any member of `seat` | 2 cm (guess) | new |
| **hands from the basin's rim or bowl** | 5 cm (guess) | new |

The test runs every act that has a need, over every member of its family, on four bodies, on the bare `mannequin`, with no browser. A row of limits by act may hold a known debt, as `apart.test.ts` does. The same function writes the page's ⚠ line. Pixels are not compared: the sheets are for eyes, the numbers for the test.
## 6. Contracts
| With | What I assume |
|---|---|
| **A** (person, chances) | `Sheet = { seed, age, height, strength /*1-10*/, build, smokes?: Family member, likes: { tag: string; why: 'hand' \| 'dice' \| 'body' }[], character, off: string[] /*tags taken off by hand*/ }`; `rollSheet(seed, was, lock): Sheet`; `chanceOf(sheet, act): { share: number; why: string }`; `chooses(sheet, dice, acts): actId`. The sheet turns into a `Wish` for the looks; strength 1-10 maps to `muscle` and `strongOf` in A's part, once |
| **B** (tags, acts) | `TAGS: { id, label, emoji, from?: 18 }[]`; `Act.tags: string[]`; `actsOf(tag): Act[]`. The page counts from it and keeps no list. New acts use `needs`, `holds` with a family member, the `lips` space for whatever goes to a mouth. B owns the words of the toilet, sink and wild acts, I own their object |
| **D** (other games) | ideas only; anything it finds on how games show a needed object may change 3.3 |
| **Mine, for all** | `needsOf(act)`, `refOf(act, need)`, `may(act, age)`, `FAMILIES`, `Held.mouth`, `Held.burns`, `Grip.pinch`, `Hold.hand: 'mouth'`, `IN.lips`, `touchOf()` |

If A or B named a field differently, theirs wins; only `doing.ts` reads them.
## 7. Tasks
| # | What | Files | After | Checked by |
|---|---|---|---|---|
| C1 | `FAMILIES`, `needsOf`, `refOf`, `may`, `refs.json`, the `needs` field | `motion/needs.ts`, `act.ts`, `refs.json` | – | unit: every member exists, every `needs.fam` is a family, each reference reads, no 18+ act under 18 for ages 7 to 17 |
| C2 | Swap by family and by recipe; the reference seat | `lab/people/engine/hands.ts`, `creator/stage.ts` | C1 | unit: an apple for a bread keeps the act and the hand; seat's height is the piece's |
| C3 | `mouth`, `burns`, the `lips` space; `drink`, `tea`, `bite` moved to it | `tools/kit.ts`, `home.ts`, `motion/{pose,solve,mover}.ts`, `acts/` | – | C4's numbers; a sheet before and after |
| C4 | `touchOf` and its test | `motion/touch.ts`, `touch.test.ts` | C1, C3 | break one number once: red |
| C5 | `pinch`, a thing in the lips, the face `lips` | `lab/people/engine/hold.ts`, `motion/{hands,act}.ts` | C3 | `hold.test.ts` + close-up sheet of the hand |
| C6 | Six smoking tools, lighter, ashtray, water pipe | `tools/{home,heft}.ts`, `furniture/life.ts` | C3 | engine tests that exist (grips, triangles); a sheet |
| C7 | Ember and smoke | `lab/people/engine/smoke.ts` | C6 | unit: count of discs, off under less motion; a sheet by day and night |
| C8 | Eight smoking acts | `motion/acts/smoke.ts` | C5, C6 | C4 over six things and four bodies; a strip each |
| C9 | The tab: sheet, chips, list, card | `page/doing.ts`, `main.ts`, `index.html` | C1, A, B | `doing.test.ts`; a look at 360 px |
| C10 | Swap screen, round pictures, keeping and copying | `page/{doing,round}.ts` | C2, C9 | unit: what is copied reads back the same |
| C11 | Slow, step, close, 2 × 2 | `creator/stage.ts`, `page/doing.ts` | C9 | unit for the clock; by eye on a phone |
| C12 | `ref` and `near` in the shoot row, "copy as a picture job" | `motion/shoot.ts` | C2, C11 | one job copied from the page draws the same |
| C13 | Toilet behind its door; basin's rim mark | `furniture/{acts,wet}.ts`, stage | C1, B | unit: nobody drawn at a `behind` act; hands at the rim, three heights |
| C14 | Database for choices, and the lead's script | `page/doing.ts`, one script | C10, a yes on publishing | writes and reads one choice |

Shared files: `act.ts`, `kit.ts`, `pose.ts`, `solve.ts`, `mover.ts`. C1 and C3 first, by one hand; only then the wave of act-writers. After that C6, C7, C9 and B's acts can go side by side.
## 8. What I could not settle
1. **A database for the engines page.** Its `index.html` is written to be published as an artifact, but nothing in it uses a database. The lead must say if the next publish may have one (`db`, as the design lab). Until then the user copies text.
2. **Is the pinch good enough near?** Only a close-up picture will say. If not, a second finger joint touches every hand shape and its tests.
3. **A reference for all acts, or for one?** I chose "all with this object" as the first option.
4. A wall to lean on: the people's stage has none. I would put a plain piece of wall there; in the living world it needs a kind of place, which is A's or B's.
5. Whether four people at once are smooth on a real phone: engines were never measured on one. If not, the 2 × 2 view shows two.
6. Whether smoking ever enters the game itself. It changes who the game suits, so it is the user's to say; in the lab nothing depends on it.
## 9. Risks
| Risk | What is done |
|---|---|
| Moving `drink` and `bite` to `lips` changes acts that look good today | one by one, with a sheet before and after; an act may stay as it was |
| A minor with a cigarette through some side door | one function asked everywhere, and a test over all ages and all doors |
| The new tab grows into a second character editor | a line opens one control; everything else links to the tabs there are |
