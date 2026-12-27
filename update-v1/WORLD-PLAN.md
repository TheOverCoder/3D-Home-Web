# Plan: a world that runs by itself (ready to build, 27.12.2026)

> **Not built; waits for the user's yes.** It takes the place of the proposal that stood at the end of `ENGINES-PLAN.md`.
> Checked by three reviewers (our code, other games, a hard critic) and by throwaway trials on the engines as they are.
> Everything a builder would stop at is decided here. What is measured says so; what is a judgement says so.

## 1. What comes out of it

A place where people one knows live a day by our rules: they get up, work, eat, meet, go home. Nobody writes what happens.
First in the lab, whole; into the game only after the user has seen it and said yes.

**The question the first slice must answer:** after five minutes of watching, can the user name two of the people and say what
one of them wants? If not, more people and more rules will not help.

## 2. The idea that carries it: the day is written, then played

A small pure program, **the writer**, writes for every person a list of timed moves: go there by this way, do this from here
to there, because of that. Everything else only reads the list.

| What is wanted | How the list gives it |
|---|---|
| People do not go through each other | Ways are fitted together **in time** while they are written: whoever is written later waits, goes round or chooses something else |
| Any pace, a jump to any hour | Reading the list at another moment |
| Someone far away costs nothing | Their place is looked up. Near or far they are on the same list, so there is no jump between the two |
| A month tested without drawing | Lists are checked, not pictures |
| A fault seen again | The place's number, the day and the minute |
| The player stops someone | Their list is cut there and written on from that moment |

It is written a little ahead (until the end of each one's next move), always in order of who is free first. So one long call and
many short ones give the same day.

### Tried on 22 places as they are made today (27.12, this computer)

| | 4 people | 8 people | 16 people |
|---|---|---|---|
| Through one another in a day, each walking alone | 8 | 34 | 139 |
| **The same with ways fitted in time** | **0.05** | **0.4** | **0.95** |
| Writing a whole day of 24 hours | 56 ms | 196 ms | 947 ms |

- What was left was almost always one thing: setting off while standing against someone who stands (17 of 18). Rule 6 closes it.
- **In the farm's own day (20 minutes)**: 8 people take 0.1 s to write; each does 11 different things; walking is 14% of their
  waking time. So it fits the game's clock with no change to it.
- **Bodies can follow a list.** 40 random people led along lists with corners: with corners cut round and a pace that comes
  and goes, a standing foot slid 0.1 cm at worst; no foot under the ground, no jump. Without that care it slides (2 cm in one
  trial, 28 in a reviewer's, whose route also stopped dead in its middle).
- **To a seat, on it, up and away**, 40 random bodies: feet slid 0.2 cm at worst, no jump, the hips within 1.4 cm of where a
  sitter put there by hand has them. Today sitting down is a jump to the seat, so this is new, and it works with what is there.
- **A plan of the day is needed, needs alone are not enough:** asleep at three at night, 37% by needs alone; with a plan everyone
  (in one of the 11 places they were shut in where they slept; rule 8 is for that).
- **Faults it met by itself:** 33 of 377 marks outdoors could not be reached, in 17 of the 22 places (a reviewer's
  looser count, rooms too: 22 of 608). With 8 people a place runs short
  of things to do: offers must be at least three for every person.

## 3. Four things that make the result large (without them it is a fish tank)

1. **People one knows, not strangers.** The slice's people are the farm's own neighbours (baker, teacher, knitter, beekeeper,
   child): they have names, faces, hours (`HOURS`), likes, letters and hearts already. Seeing the baker walk home and sit down
   on the bench is worth more than twenty strangers.
2. **What is not shown does not exist.** The writer knows why it chose; the person shows it: a thing in the hand, a pose, a
   small picture over the head, now and then a line. A row with no `sign` fails its test. No hidden need or trait is added.
3. **They do things together.** One chooser a person cannot make two agree. A **scene** is a row with roles (two chat, one
   sells and one buys, three eat, one teaches a child): it borrows its people, then gives them back to their day. It also is
   the queue, and the two at one bench. Handshakes, hugs, giving and dancing exist (`motion/pair.ts`).
4. **Something is left for the player.** A day holds one or two open wishes that only the player can answer (a thing to bring,
   someone to call), and the day changes to be seen. A wish that is passed over never hurts the farm. And their day shows what
   the player did: who bought your bread eats it on the bench.

## 4. The rows (the contract)

Plain data, no three.js, in `lab/engines/life/` (section 6). New people, things to do, scenes and events are rows here and nothing else.

```ts
type Need = 'sleep' | 'food' | 'rest' | 'fun' | 'talk' | 'work'
/** what can be done at a thing or with a person; found by the mark's `act`, or by the kind of thing */
type Offer = {
  act: string                     // an id of motion/acts.ts
  need: Need; gives: number       // how much of the need it answers (0 to 1)
  secs: [number, number]          // real seconds, 15 to 60
  sign: Sign                      // what is seen: a thing in the hand, a picture, a line
  why: string                     // Hebrew, short: what a tap says
  who?: 'kid' | 'grown'; dry?: true; months?: number[]; roof?: true
  takes?: string; leaves?: string // what is in the hands before and after (scenery, never the farm's stock)
}
type Scene = { id: string; roles: { act: string; fits?: string }[]; at: string; need: Need; secs: [number, number]; sign: Sign; why: string; odds: number }
/** a kind of life: blocks in farm hours; `free` is where needs choose */
type Life = { id: string; blocks: { from: number; to: number; does: Need | 'free' | 'home'; at?: string }[]; loose: number }
type Trait = { id: string; label: string; weigh: Partial<Record<Need | string, number>>; act: string; line: string }
type Person = { id: string; life: string; traits: string[]; home: string; likes: string[]; friends: Record<string, number> }
type Event = { id: string; when: Cond; needs: string[]; odds: number; rest: number; changes: Change[]; asks?: { good: string; then: Change[] } }
/** what the writer writes */
type Move = { from: number; to: number; way?: [number, number][]; at: [number, number]; yaw: number; act?: string; offer?: string; with?: string[]; why: string }
/** what is kept of a day, for memory, for what is told, for faults */
type Note = { day: number; at: number; who: string; did: string; with?: string; why: string }
```

## 5. What is decided (so nobody stops)

| # | Question | Decision |
|---|---|---|
| 1 | Time | Blocks in farm hours (a day is 1200 s, `DAY.length`); acts and walking in real seconds. A quicker pace reads the list quicker; above four times, bodies are drawn in their light version |
| 2 | Who moves a body | The list, always. The body follows (`mover.ground = 'follows'`). Corners are cut round (0.9 m), speed comes and goes (1.6 m/s²), turning 7 a second |
| 3 | A block begins in the middle of an act | The round is finished, ten seconds at most, then they go |
| 4 | Two want one place | It is taken from when the way to it is written until it is left. The other chooses again. A queue only where a scene says so |
| 5 | Ways meet | Try to set off up to 12 s later, then round whoever stands there, then the next choice. In the trial with 8 people 2 to 12% of the ways needed one of these |
| 6 | Near someone who stands | No place is taken nearer than 0.6 m to a taken one, but for seats of one thing and roles of one scene |
| 7 | The ground | One grid a place, 0.25 m, from the things' `solids` and a body of 0.22 m, with `src/lib/route/path.ts` as it is. Only its largest open piece counts |
| 8 | A made place | Is taken only when every need has an offer that can be reached, and offers are three times the people. Else the mark moves, the thing moves, or the place is thrown again; each mend is counted |
| 9 | Hard in hard | One rule when a thing is put down: a trunk and a wall, or two hard things, are never in each other (6 pairs in 24 places today). Leaves in anything are nature. No table of matter until something reads it |
| 10 | Houses | Going in is reaching the door and fading. Inside, one is a line in the list ("at home"). Sleep, washing and most meals are there. Rooms one can look into come later |
| 11 | Coming and going | By a door or the far end of a path, never in sight (`endUnseen` is the pattern) |
| 12 | The player | One more round body that never gives way; people go round. No hard body, or a doorway is blocked |
| 13 | The player speaks to someone | They stop within two seconds, turn, answer, stay eight at most; the day is written on from there. A free act is dropped to make up the time |
| 14 | Rain, season | An offer says if it needs dry weather or a season. When rain begins the lists are cut and written on, under a roof or at home |
| 15 | Children | A life of their own, earlier to bed, `who: 'kid'`; ordinary children's acts only |
| 16 | Traits | One to three a person, each seen in at least one act. Few and loud: small differences between all make all alike |
| 17 | Talk between two | Hearts between them grow with scenes; what was done yesterday may be said today. No line twice in seven days |
| 18 | What was shown stays true | What a tap told is kept. Whoever is met again is in the middle of what the list says |
| 19 | Chance | Only `dice(world, day, person)`. A test refuses `Math.random`, `Date` and three.js in the rules' files |
| 20 | The save, in the game | The people's rows, hearts, a short memory and the day's number. Today is written again on loading. **Places are kept as a frozen list with the version, not as a number**: one more tree in a theme would move things in every saved place |
| 21 | Time away | Skip to today; days that were missed are not played |
| 22 | Mending by itself | Allowed for a place, a way and a choice; each is counted and has a ceiling, or mends hide faults |

## 6. The files, and what trips a builder

| File in `lab/engines/life/` | What | Leans on |
|---|---|---|
| `rows.ts`, `offers.ts`, `scenes.ts`, `lives.ts`, `events.ts` | the rows of section 4 | the acts' names |
| `ground.ts` | a grid from plain boxes, its largest open piece, a way as points | `src/lib/route/path.ts` |
| `write.ts` | the writer: who is free first, choose, fit in time, write | `base/dice.ts` |
| `read.ts` | where someone is at a moment: place, turn, act; corners and pace | nothing |
| `rules.ts` | what must hold in any list | the pattern of `src/farm/rules.check.ts` |
| `of-place.ts` | the only one that knows a made place: its marks, boxes and doors into plain rows | `place/engine.ts` |
| `play.ts` | the only one that knows bodies: `follows`, sit, stand up, hold, act | `motion/mover.ts` |

- **Why there:** `vitest.config.ts` runs only `src`, `lab/people` and `lab/engines`; a folder elsewhere is not tested. No
  browser test runs for it. With no three.js in the rules, moving them to `src` after the user's yes is a move of files.
- Every new file needs an area in `tests/e2e/areas.json`. Nothing in `src` may import from `lab`.
- `base/thing.ts`, `motion/acts.ts` and `place/engine.ts` bring three.js with them: only `of-place.ts` and `play.ts` touch them.
- Blocks come from the things' `solids`, not their `size`: by `size` a door was cut off in 12 of 45 places.
- Up before walking: a seat, or an act of the whole body, holds the speed at nothing. `sitBack()` asks for a body first (`meet`).
- A step of a body is cut at 0.1 s, so a quicker pace means several steps a picture, or the light version.
- A point is `[x, z]` in the lab and `{ x, z }` in the game; people look to +z at turn 0 in both; the player's spots are turned round.
- Placed things have no names of their own: an offer is named by its thing's row, which spot, and which mark.
- Do not lean on `buyers.ts` or `wander.ts`: they throw `Math.random`.

## 7. The steps, each with a gate in numbers

The numbers are proposals; they are set once, after the first run, and then only get stricter.

**Step 0. The phone, before anything is written.** The engines' page shows triangles, draws and pictures a second already. The user
opens a farm with 0, 4 and 7 people and sends three screenshots.
*Gate:* 4 people at 45 a second or more, 7 at 30 or more. If not, lighter bodies and places come first. One near body is 20
to 28 thousand triangles, a place up to 230, and the game's whole picture 250.

**Step 1. The writer, with nothing drawn** (the lead alone): the rows, the writer, the reader, the checks, some 40 offers, 6 scenes, 5
lives, 12 traits, and a printed day in Hebrew.
*Gate:* 100 places, 7 days each: nobody through anybody; asleep at three; three meals; 8 different acts a day or more; outside
meals and sleep never more than 60% at one act; every mark reached; under one mend a person a day. **And the user reads one day
of five people, some forty lines, and says it sounds like a day.** This is the cheapest look at the result there is.

**Step 2. The slice, drawn** (the lead alone): one yard, the five neighbours, one day, on the engines' page: a pace button, a clock,
signs over heads, a tap that tells what and why, one scene, one wish the player can answer.
*Gate:* feet slide under 1 cm; nobody ten seconds without a move that the list does not have; step 0's numbers hold; the user's
answer to the question of section 1.

**Step 3. More of it** (up to three agents, each with files of its own): *offers and scenes* (to 120 and 25), *events, wishes and what is told
of a day*, and *a hunter* who gets the rules and not the hopes.
*Gate:* 500 worlds of 14 days, every night (`FC_RUNS`), and a sheet of 12 worlds for the user's eye.

**Step 4. Into the game**, after the user's yes. **The new brain on the game's own light bodies first**; the engines' bodies are a separate step
with a budget of their own. First the seven strollers: they sell nothing, are not saved, and today each walks one round for ever
and does not know the hour (the same jogger at midnight). Then one neighbour, behind a switch, then the five. Buyers and
shoppers stay as they are: money hangs on their timing, and shoppers, clerks and strollers share `script.ts` already.
*Gate:* `src/sim`'s numbers do not move at all; no new debt in the budget (`05`).

## 8. What finds faults by itself

- **Rules after every list**, as `src/farm/rules.check.ts` does for the farm: nobody through anybody or a wall, in two places,
  or at a place another has; everyone reaches their bed; nothing in the hands that was not taken; no scene that never ends;
  no wish that cannot be answered.
- **fast-check plays the disturbances** (the player stops someone, rain, a thing is moved in the way) and shortens a fault to
  the few that make it. A number of a world does not shorten usefully; disturbances do.
- **Variety as it is seen**, not "no two days the same", which moving lunch by a minute passes: the order of acts that are seen;
  how many are out by the hour; scenes a day; the longest time near the player with nothing new; can two people be told
  apart by their acts alone.

## 9. What saves the most work, in order

1. **Writing the day ahead.** One small program instead of four: giving way, far people, quick time and replay come with it.
2. **The neighbours that exist.** Names, faces, likes, letters and hearts need no writing.
3. **Rows written in numbers by a language model while we build**, and thrown out by the rules when they break one. Never while one plays.
4. **What is there and is used as it is:** the ways (`path.ts`), the dice, the marks and acts, pairs, the watcher of feet in
   `motion/engine.test.ts`, the rules' pattern, fast-check, the engines' page.
5. **What is not built** (section 10).

## 10. Not now, on purpose

The table of matter (weight, the sound of steps); W14 and W16 of `ISSUES.md` (a building's shutters and arms on a crouching
body: neither is a matter of placing; W16's acts are left out of the offers); an engine of
animals or vehicles; rooms with people in them; replacing buyers and shoppers; long branching stories; planning by the people
themselves; a language model in play; any new package.

## 11. What can still go wrong

- **The phone.** Not one measurement yet with these bodies. Step 0 is there for it.
- **It runs well and is dull.** The user's reading in step 1 and the question in step 2 find it before the wide work.
- **Too many signs** on a small screen: only the nearest three, with a rest between lines.
- **A new kind of movement** is still made by hand. New people, things to do, scenes and events are rows.
- The trials were rough: the ground as boxes, hunger not tuned, no scenes in them yet.

## 12. Where the ideas come from

Found by search and read as extracts, not in full; look at the page before quoting.
[What the player does not see is worth nothing (RimWorld's maker)](https://gamedeveloper.com/design/the-simulation-dream) ·
[The first Sims played itself too well](https://www.pcgamer.com/games/the-sims/will-wright-says-the-original-sims-ai-was-actually-too-good-almost-anything-the-player-did-was-worse-than-the-sims-running-on-autopilot) ·
[Scenes that borrow people](https://la.disneyresearch.com/wp-content/uploads/An-Event-Centric-Approach-to-Authoring-Stories-in-Crowds-Paper.pdf) ·
[Telling what happened](https://escholarship.org/uc/item/1340j5h2) ·
[Different and yet alike](https://gamedeveloper.com/design/practical-procedural-generation-for-everyone-) ·
[Measuring variety](https://www.pcgworkshop.com/archive/smith2010analyzing.pdf) ·
[Traits that are seen (The Sims 3)](https://gdcvault.com/play/1012294/Modeling-Individual-Personalities-in-The) ·
[Making up the far ones when looked at](https://repository.upenn.edu/handle/20.500.14332/36393)
