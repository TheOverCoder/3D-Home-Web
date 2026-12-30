# Plan: a world that lives and grows old (waves 1, 2 and 3 built, 30.12.2026)

## התקציר, בשביל המשתמש

**מה נקבל:** מקום שאנשים מוכרים חיים בו יום שלם לבד, וכל דבר בו יודע להזדקן, להיזנח, להתפרק ולהשתקם, בלי לעצב שום דבר מחדש.
קודם במעבדה, ולמשחק רק אחרי שראית ואישרת. **שלושת הגלים נבנו (30.12), וגל 3 כבר בתוך המשחק** (סעיף 10).

**שני הקווים:**
1. **אנשים:** מחשבים לכל אחד יום שלם מראש (לאן, מה, למה), ואז רק מציגים אותו. ככה אף אחד לא עובר דרך אף אחד.
2. **דברים:** לכל חפץ שני מספרים. **גיל** (כמה שנים עברו: דהוי, אפור) ו**טיפוח** (כמה דואגים לו: לכלוך, ירוקת, סדקים, צבע מתקלף,
   קרשים שנפלו). ישן ומטופל נראה יפה, ישן ומוזנח נראה נטוש. שיקום מעלה את הטיפוח, והגיל נשאר.

**החיבור ביניהם:** מקום שגרים בו מטופל, ומקום שעזבו מתדרדר. שכן שמטאטא, צובע או מתקן באמת משפר את המקום.

**הסדר, שלושה גלים:**

| מתי | כמה סוכנים | מה יוצא |
|---|---|---|
| הכנה | אני לבד | הבסיס המשותף, כדי שאף סוכן לא ייגע בקובץ של אחר |
| **גל 1, הכי חשוב** | **9 במקביל**: 6 לאנשים, 3 לדברים | יום כתוב של חמישה שכנים שתקרא, אותו יום מצויר, ומקום אחד חדש, ישן, נטוש ומשוקם |
| עצירה | אתה | קורא, רואה, אומר כן או מה לתקן |
| גל 2 | 7 במקביל | הרבה יותר מעשים ומפגשים, צמחייה שמשתלטת, שיקום בשלבים, עשיר ועני, חיבורים ופרזול, וסוכן שמחפש תקלות |
| גל 3, רק אחרי כן שלך | 4 במקביל | כניסה למשחק: קודם העוברים ושבים, אחר כך שכן אחד, ופינה נטושה שמשקמים |

**כמה התוכנית מדויקת:** סוכן ניסה לבנות לפיה "על יבש" ובדק 87 החלטות וטענות. 47 נכונות, 20 היו צריכות תיקון **ותוקנו כאן**, ו-20 אי אפשר לדעת
בלי לבנות או בלי טלפון. **סיבוב נוסף על הנייר לא נדרש:** מה שנשאר יתגלה רק בבנייה.

**מה גל 1 הראה:** מאה עיירות, יומיים בכל אחת, ואפס תקלות אצל הבודק: אף אחד לא עבר דרך אף אחד, ולכל אחד היה מה לעשות (סעיף 10).

**מה גל 2 הוסיף:** 143 מעשים ו-27 מפגשים; דלתות שנפתחות, גשם, שלג ועונות; צמחים שמשתלטים על מקום עזוב; עשיר, רגיל ועני; ברזלים
על שערים ותריסים; שיפוץ בשישה שלבים עם "לפני ואחרי"; ו**עיירה עזובה שהתושבים שלה מתקנים לבד**, בערך שבוע (סעיף 10).

**מה עוד לא ידוע:** איך זה רץ בטלפון (גם האנשים וגם הסדקים), האם היום מעניין, ואיך שיקום מרגיש כמשחק.

---

> **For the builder.** Waves 1 and 2 are built (what they showed: section 10); wave 3 waits for the user's yes. Checked by reviewers of the code, of other games and by a hard critic, by a
> dry run that wrote a skeleton from this text alone (28.12), and by throwaway trials. What is measured says so.
> Sections 1 to 8 are the people, 9 is the things (years and care), 10 the waves, and the rest is for both.

## 1. What comes out of it

A place where people one knows live a day by our rules: they get up, work, eat, meet, go home. Nobody writes what happens.
First in the lab, whole; into the game only after the user has seen it and said yes.

**The question the first slice must answer:** after five minutes of watching, can the user name two of the people and say what
one of them wants? If not, more people and more rules will not help.

**And of the things:** can one tell at phone size, without a word, which of four pictures of one place is new, old, neglected and abandoned?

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

- This table is of a day of 24 real hours; in the farm's own day 8 people still met 0.64 times. What was left was almost always one thing:
  waiting to set off while another comes by (17 of 18). **Checking the wait as well as the walk closes it**: the dry run had 0 in 40
  farms of 7 days each, and 592 in 24 farms of 2 days with ways not fitted.
- **In the farm's own day (20 minutes)**: 8 people take 0.1 s to write; each does 11 different things; walking is 14 to 20% of their
  waking time. So it fits the game's clock with no change to it.
- **Bodies can follow a list.** 40 random people led along lists with corners: with corners cut round and a pace that comes
  and goes, a standing foot slid 0.1 cm at worst; no foot under the ground, no jump. Without that care it slides (2 cm in one
  trial, 28 in a reviewer's, whose route also stopped dead in its middle).
- **To a seat, on it, up and away**, 40 random bodies: feet slid 0.2 cm at worst, no jump, the hips within 1.4 cm of where a
  sitter put there by hand has them. Today sitting down is a jump to the seat, so this is new, and it works with what is there.
- **A plan of the day is needed, needs alone are not enough:** asleep at three at night, 37% by needs alone; with a plan everyone
  (in one of the 11 places they were shut in where they slept; rule 8 is for that).
- **What the trials hid, found by the dry run:** most of their acts were at spots thrown at random on open ground. At real things a
  farm has 4 marks with an act (1 to 9), of 2.7 kinds: on marks and seats alone a person does 2.9 different acts a day and nobody 8. (The
  "33 marks that could not be reached" were such spots too; no real mark was among them.) So **where things to do come from is the
  first work of the plan**: `sites.ts`, section 6. And the trials let people walk through the pond.

## 3. Four things that make the result large (without them it is a fish tank)

1. **People one knows, not strangers.** The slice's people are the farm's own neighbours (baker, teacher, knitter, beekeeper,
   child): they have names, looks, likes, letters and hearts already. (`HOURS` says when they come to the gate, not their day, and their
   faces are the game's own `PersonLook`: five `Wish` rows for the lab's bodies are written by hand.) Seeing the baker walk home and sit down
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
type P = [number, number]                                   // [x, z], metres
type Need = 'sleep' | 'food' | 'rest' | 'fun' | 'talk' | 'work'
type Sign = { hand?: string; picture?: string; line?: string }   // at least one, or the row fails its test
/** something that can be done */
type Offer = {
  act: string; need: Need; gives: number                    // an id of motion/acts.ts; how much it answers (0 to 1)
  secs: [number, number]; sign: Sign; why: string           // real seconds, 15 to 60; Hebrew, short: what a tap says
  who?: 'kid' | 'grown'; dry?: true; months?: number[]; roof?: true
  takes?: string; leaves?: string                           // in the hands before and after (scenery, never the farm's stock)
  care?: number                                             // what doing it adds to the care of the thing (sweep, paint, mend, weed)
}
/** where it can be done: made by sites.ts from a place. An offer with no site does not happen */
type Site = { id: string; offer: string; thing: string; foot: P; at: P; yaw: number; many: number; seat?: number; hides?: true }
type Scene = { id: string; roles: { act: string; fits?: string }[]; at: string; need: Need; secs: [number, number]; sign: Sign; why: string; odds: number }
/** blocks in farm hours; `free` is where needs choose. `things`: what the place must hold for this life (a stall, hives) */
type Life = { id: string; blocks: { from: number; to: number; does: Need | 'free' | 'home'; at?: string }[]; loose: number; things: string[] }
type Trait = { id: string; label: string; weigh: Partial<Record<Need | string, number>>; act: string; line: string }
type Person = { id: string; life: string; traits: string[]; home: string; likes: string[]; friends: Record<string, number>; kid?: true }
/** one wish in the slice: the baker has no flour; a button on their card gives it; bread for two on the bench follows */
type Event = { id: string; when: { hour?: [number, number]; rain?: boolean; heart?: number }; needs: string[]; odds: number; rest: number; changes: { need?: Need; scene?: string; care?: number }[]; asks?: { good: string; then: string } }
/** what the writer writes. Seconds since midnight of day 0. `from`: sets off; when they arrive is read.ts's to say, for all */
type Move = { from: number; to: number; way?: P[]; walk?: number; at: P; yaw: number; act?: string; site?: string; seat?: number; scene?: string; hides?: true; rest?: true; with?: string[]; why: string }
type Note = { day: number; at: number; who: string; did: string; with?: string; why: string }
/** the call: writes on until a moment, in one call or in many, the same */
type Write = (world: World, state: State, until: number) => { lists: Record<string, Move[]>; state: State }
```

## 5. What is decided (so nobody stops)

| # | Question | Decision |
|---|---|---|
| 1 | Time | Blocks in farm hours (a day is 1200 s, `DAY.length`); acts and walking in real seconds. A quicker pace reads the list quicker; above four times, bodies are drawn in their light version |
| 2 | Who moves a body | The list, always. The body follows (`mover.ground = 'follows'`). Corners are cut round (0.9 m), speed comes and goes (1.6 m/s²), turning 7 a second |
| 3 | A block begins in the middle of an act | The round is finished, ten seconds at most, then they go |
| 4 | Two want one place | It is taken from when the way to it is written until it is left. The other chooses again. A queue only where a scene says so |
| 5 | Ways meet | Try to set off up to 12 s later, then round whoever stands there, then the next choice. Together 16% of the ways needed one of these (farm day). If nothing fits: 4 s more at what they do, then again, and it is counted |
| 6 | Through one another | Middles nearer than 0.44 m while neither is hidden. Seats of one thing and the roles of one scene are let off. The wait before setting off is checked too |
| 7 | The ground | One grid a place, 0.25 m, from the things' `solids` and a body of 0.22 m, with `src/lib/route/path.ts` as it is. Only its largest open piece counts. The pond and its rim are blocked (`Ground.water` has no `solids`). The last step on to a seat is let off the walls |
| 8 | A made place | Is taken only when every need has a site that can be reached, and sites are three times the people. Else the mark moves, the thing moves, or the place is thrown again; each mend is counted |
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
| 20 | The save, in the game | The people's rows, hearts, a short memory and the day's number. Today is written again on loading, with what was done to it since morning (whom the player stopped, rain) saved, or rule 18 breaks. **Places are kept as a frozen list with the version, not as a number**: one more tree in a theme would move things in every saved place |
| 21 | Time away | Skip to today; days that were missed are not played |
| 22 | Mending by itself | Allowed for a place, a way and a choice; each is counted on its own and has a ceiling, or mends hide faults |
| 23 | Where the slice is | The theme `town` (a square with shops, benches, a fountain), a number with five homes at least (5 of 9 tried have). A farm yard has about one home; there the others come by the far end of the path |
| 24 | How one chooses | need² × the time since this act × 4 if the block asks for it ÷ (1 + metres / 30); three in ten times the second best |
| 25 | A scene begins | When someone becomes free, with those free within 20 s. All its ways fit, or none is written; it starts when the last arrives; how far apart they stand is `Act.apart` |
| 26 | Acts left out | Those of W16: at least `pick-up`, `net`, `chop`, `pull-weed` |
| 27 | An act that belongs to a thing | Happens only there (`by` in `themes.ts`: `hoe` at a bed), never on open grass. Free spots only for acts with no `by` |

## 6. The files, and what trips a builder

| File in `lab/engines/life/` | What | Leans on |
|---|---|---|
| `rows.ts`, `offers.ts`, `scenes.ts`, `lives.ts`, `events.ts` | the rows of section 4 | the acts' names |
| `sites.ts` | **where things to do come from**: kind of thing → acts, on which side, how many at once | `place/themes.ts` (`by`) |
| `sample.ts` | one frozen place and one frozen day, and five broken days: what everyone builds against before the writer exists | nothing |
| `look.ts` | the five neighbours as `Wish` rows | `lab/people` |
| `tell.ts` | a day in words | nothing |
| `ground.ts` | a grid from plain boxes, its largest open piece, a way as points | `src/lib/route/path.ts` |
| `write.ts` | the writer: who is free first, choose, fit in time, write | `base/dice.ts` |
| `read.ts` | where someone is at a moment: place, turn, act; corners and pace | nothing |
| `rules.ts` | what must hold in any list | the pattern of `src/farm/rules.check.ts` |
| `of-place.ts` | the only one that knows a made place: its marks, boxes and doors into plain rows | `place/engine.ts` |
| `play.ts` | the only one that knows bodies: `follows`, sit, stand up, hold, act | `motion/mover.ts` |
| `../page/life.ts` | the page's tab: pace, clock, signs, a tap | `place/stage.ts`, through one hook that takes people and a mover from outside |

- **Why there:** `vitest.config.ts` runs only `src`, `lab/people` and `lab/engines`; a folder elsewhere is not tested. No
  browser test runs for it. With no three.js in the rules, moving them to `src` after the user's yes is a move of files.
- `lab/**` has its area in `tests/e2e/areas.json` already. Nothing in `src` may import from `lab`. The rules' files take hours as
  numbers: `src/farm/day.ts` brings three.js.
- `dice` takes one number: `dice(world).of(day).of(id)`. The place's light is set once (`stage.ts`), so the slice has no night until it is changed.
- `base/thing.ts`, `motion/acts.ts` and `place/engine.ts` bring three.js with them: only `of-place.ts` and `play.ts` touch them.
- Blocks come from the things' `solids`, not their `size`: by `size` a door was cut off in 12 of 45 places.
- Up before walking: a seat, or an act of the whole body, holds the speed at nothing. `sitBack()` asks for a body first (`meet`).
- A step of a body is cut at 0.1 s, so a quicker pace means several steps a picture, or the light version.
- A point is `[x, z]` in the lab and `{ x, z }` in the game; people look to +z at turn 0 in both; the player's spots are turned round.
- Placed things have no names of their own: an offer is named by its thing's row, which spot, and which mark.
- Do not lean on `buyers.ts` or `wander.ts`: they throw `Math.random`.

## 7. The people's gates

The numbers are proposals; they are set once, after the first run, and then only get stricter.

- **The phone, now, beside everything:** the engines' page shows triangles, draws and pictures a second already. The user opens a farm with 0, 4
  and 7 people and sends three screenshots. *4 people at 45 a second or more, 7 at 30 or more.* It is the only thing that could overturn
  the drawn part: one near body is 20 to 28 thousand triangles, a place up to 230, and the game's whole picture 250.
- **The writer, nothing drawn:** nobody through anybody; 8 different acts a day, **each at a thing that fits it**; outside meals and sleep
  never more than 60% at one act; every site offered can be reached; mends of ways under one a person a day, mends of places counted apart.
  (Asleep at three and three meals are written by the blocks: they are held, and prove little.) 10 places in a push, 100 at night.
- **The user reads one day of five people**, some eight lines each, small acts put together, and says it sounds like a day. This is the
  cheapest look at the result there is.
- **The slice, drawn:** feet slide under 1 cm; nobody ten seconds without a move that the list does not have; the phone's numbers hold;
  the user's answer to the question of section 1.
- **Wider:** 500 worlds of 14 days, every night, and a sheet of 12 worlds for the user's eye. `full.yml` names its property tests one by one:
  the new one is added there.

## 8. What finds faults by itself

- **Rules after every list**, as `src/farm/rules.check.ts` does for the farm: nobody through anybody or a wall, in two places,
  or at a place another has; everyone reaches their bed; nothing in the hands that was not taken; no scene that never ends;
  no wish that cannot be answered.
- **fast-check plays the disturbances** (the player stops someone, rain, a thing is moved in the way) and shortens a fault to
  the few that make it. A number of a world does not shorten usefully; disturbances do.
- **Variety as it is seen**, not "no two days the same", which moving lunch by a minute passes: the order of acts that are seen;
  how many are out by the hour; scenes a day; the longest time near the player with nothing new; can two people be told
  apart by their acts alone.

## 9. The things: years and care

**The idea.** Every made thing carries two numbers, and all that ages reads them:

- **years** (0 to 1): time. Colours fade and grey. It is not undone.
- **neglect** (0 to 1; care is what is left of 1): dirt at the foot, streaks, moss, paint coming off, rust, cracks, panes and boards that
  hang or are gone, plants that take over. It is undone by work.

One number is not enough: an old house that is looked after is grey and whole, a new one left alone is dirty and overgrown.
*New* is 0 and 0; *old* 1 and 0; *neglected* 0.2 and 0.8; *abandoned* 1 and 1; *restored* is 1 and 0 again. An abandoned place is a word on
a place, not a new place.

### Tried on made places (28.12, a copy of the shader; pictures judged, nothing kept)

- The whole of it (fading, dirt, streaks, moss, peeling, rust, cracks) is worked out in the one shared shader from where a point is and which
  way it faces. No pictures, no new models, **the same number of draws** (61 and 61). It reached houses, fences, carts, benches and stones at once.
- **Kept on each thing, even on each board**: two bytes a vertex, written when the place is merged. So one house is mended and its neighbour
  is not, and a board put in new stands out in an old fence. What has none is as today.
- Boards that lean or are gone by a fixed throw of dice a piece (gone once neglect passes its number): it only gets worse one way, and
  mending is exactly the way back. A reviewer's stricter trial: furniture 59 of 60, yard things 60 of 60 and fences 34 of 34 still pass
  their checks; **houses 7 of 12** (the backs of their pieces are left out), so houses get a list of their own.
- The first try was ugly: cracks on glass and wood, everything black. What made it right: cracks only in stone, brick and plaster; bare
  *lighter* wood under paint, not dark; streaks for wood and glass. **So the shader must know what a thing is made of.**
- Not known: the cost on a phone. Here, drawn in software, old and new took the same within what such a measure can tell.

### What each material does

| | First | Old, looked after | Left alone |
|---|---|---|---|
| Bare wood | the ends | silver grey, fine lines along it | dark at the nails, ends soft, boards gone |
| Painted wood | edges, low boards, the weather side | paler, chalky | peels in patches to grey wood |
| Iron | joints, feet | dull, dots | rust, and rust running down the wall under it |
| Stone, brick | the foot, ledges, joints | pale, lichen dots | damp line, moss, long cracks, a few faces gone |
| Plaster | the foot of the wall | hairlines, a patch | wide cracks, falls off, brick shows (`lived.ts` has it) |
| Roof | ridge, shaded side | a little moss | slipped and missing tiles, much moss |
| Glass | the low rail | clean | dim, one pane broken, a board nailed over |
| Cloth | the side to the light | faded | yellow, torn at the hem |
| Path, garden | joints, edges | worn middle | weeds in the joints, high grass, climbers, young trees |

(From conservation guides, seen as search extracts; the stages are a judgement.) Water leads it all: ends of boards, ledges, the foot of a wall, under a gutter.

### What else is worth it in the same way

In order of what it gives for its work. All use what is there.

| # | What | Why it is cheap | Wave |
|---|---|---|---|
| 1 | **Years and neglect** in the shared shader | above | 1 |
| 2 | **What it is made of**, for every part: some 16 materials, a row each (how it ages, holds water, takes moss, cracks). Today it can be told for 67% of the triangles; houses' trim is the hole | a new material becomes a row, with no new picture | 1 |
| 3 | **Coming apart**: boards, tiles, slats, panes, shutters | pieces can be found in anything made; it changes the outline, which a phone shows better than a crack | 1 |
| 4 | **Snow and rain on everything.** The season reaches only 35% of a place's triangles; trim, furniture and tools get none. After rain things darken and shine | the same chunk of the shader | 1 |
| 5 | **Plants take over**: wall feet, joints of a path, fences, gutters, then climbers, then a sapling | the plants are made already; only where they go is new. It says "abandoned" more than cracks do | 2 |
| 6 | **Mended in steps one sees**: clear, wash, roof, boards, paint, plant; and before and after side by side | each step puts back one part of care | 2 |
| 7 | **People look after things**: an offer with `care`; a place lived in stays, a place left goes down by itself | joins both halves; one field | 2 |
| 8 | **Rich or poor, and how lived in**: one word on a place that chooses among settings there already (roof, plinth, lace, pots, washing) | rows only | 2 |
| 9 | **Where parts meet**: found by itself (a house has some 136 such meetings), for straps, hinges and corner plates | no drawing by hand | 2 |

**Fixings, honestly:** the head of a nail is under one pixel past six metres, a screw is never seen in play. So straps, hinges and corner
plates are made; nails are a dot in the board's pattern with its rust below; screws only on furniture seen near in the house.

### Decided, for the builder

| Question | Decision |
|---|---|
| Where the numbers live | An attribute `worn` (years, neglect; two bytes a vertex), written in `still()` a thing at a time. Not a uniform a thing (things of one material are merged) and not zones in the world (a cap, and no single board) |
| Who has it | Only a material asked with `worn: true`, which `still()` asks. **The game's own materials and pictures do not change** until the user says so. The cache key goes up |
| Cracks | From the fourth channel of the surface picture (always 255 today, `proceduralTextures.ts`): no picture and no reading more. The trial worked them out in the shader; on phones that is dearer |
| Dirt and moss in vertex colours | No: 96% of a house's area is in triangles over half a metre |
| Holes in the shader | No: shadows and far copies would not agree |
| Coming apart | A step of its own after `make`: `worn(thing, years, neglect, seed)`; nothing may be left in the air, or what hung on it goes too. Steps of a quarter, hidden by dust, never every frame |
| Settings there already | `worn` (yard, bench, tools), `age` (lines), `dead`, `fallen` follow the two numbers. `lived` is split: damage follows neglect, cats and washing go away with it. `crook` never changes in a mending: it moves everything |
| Everyday places | Mild (neglect up to 0.15), or the abandoned does not stand out |
| Same look | One table of colours for rust, moss, dirt, bare wood, for all. No engine paints its own |
| Dark windows, no smoke, no lights | One line in the word *abandoned* |

**Gate:** the four pictures of section 1 told apart at phone size; a place at 0 and 0 is the picture of today; 200 things of each engine at four
stages pass `trial`; draws the same; triangles never up but for plants; restored equals never broken.

## 10. The waves

Few waves, many at once, no two agents in one file. Four cores: an agent runs **only its own test file**; pictures and `npm run check` go
through the lead, one at a time (the lock). Shared files belong to the lead: an agent who needs one changed asks. Every brief names the rule
files (`drawing.md`, `tests.md`, `people.md`), its files, its gate and this document.

### Before: the lead alone

`life/rows.ts` (all types), `life/read.ts` (writer, judge and body must read one track), `life/sample.ts` (frozen from the dry run's
writer: a place with its boxes, sites and pond; a day of five with a seat, a scene of two, a day cut by the player, a wish; five broken
days). In `place/stage.ts` the hook for people from outside and the writing of `worn`; in `place/engine.ts` the one call to `base/wear.ts`; the
names of the materials in `src/lib/sculpt/matter.ts`. All with stubs that change nothing. **Then the split, not before.**

### Wave 1: nine agents (first in importance)

| Agent | Owns | Must pass |
|---|---|---|
| 1 Writer | `life/write.ts`, `ground.ts` | 10 places; the same day in one call or many; cut and written on |
| 2 Sites | `life/of-place.ts`, `sites.ts`, `place/themes.ts`, `place/engine.ts` | 100 places: every need, 15 sites or more, none in water; what each life needs stands there |
| 3 Rows | `life/{offers,scenes,lives,events}.ts`, `tell.ts`: 40 offers, 6 scenes, 5 lives, 12 traits | every act exists, every row has a sign, the sample day reads in Hebrew |
| 4 Judge | `life/rules.ts` and the disturbances | each broken day is caught, the sample passes. Never the writer's agent |
| 5 Body | `life/play.ts`, `look.ts` | feet under 1 cm on the sample, to a seat and up |
| 6 Page | `page/life.ts`, `page/main.ts`, `place/stage.ts` | the sample day plays; pace, clock, signs, a tap answers |
| 7 Surface | `src/lib/sculpt/material.ts`, `matter.ts`, `src/lib/proceduralTextures.ts` | the table above by material; snow and wet on all; the game's pictures as they were |
| 8 Labels | what each part is made of in `buildings/{house,yard,line,yard-kit}.ts`, `furniture/bench.ts`, `tools/engine.ts` | 95% of triangles known; nothing changes shape |
| 9 Coming apart | `base/wear.ts`, `base/trial.ts`, `buildings/{rows,raise,roof,lived}.ts` | 200 things of each engine at four stages pass; the way back is exact |

**The lead joins:** 1, 2 and 4 → 100 places; and 3 → the printed day; 5 and 6 → the slice; 7, 8 and 9 → one place at four stages and
restored. Full checks, the test branch, the page.
**The user looks:** the day in words, the slice, the place new, old, abandoned and restored. Nothing goes on before that.

*If only one line could be built:* the people first, because there is what is not known; years and care are proven in pictures and carry little
risk. Together they cost no more waiting.

### What wave 1 showed (29.12)

**Held.** 100 made towns, two days each: the judge found nothing, and each of the five had what they need in every one. Eight to
fourteen different acts a person a day. Ten towns with 7 to 14 disturbances each (rain, boxes, stops, gifts): nothing. Feet slide 0.1 cm.
200 things of each kind at four stages: nothing loose, and the way back is exact. At 0 and 0 the game's shaders are the same text.

**Went otherwise than planned:**
- Two days of five take 0.23 s to write (0.74 at most, cold), so the page writes a quarter of an hour at a time. A disturbance is written on
  for two hours only, and the rest in idle moments.
- 26 of 102 old places had hard things standing in each other. Mended, so those numbers give a slightly different place.
- A picture's fourth channel alone gives no long cracks: walls get lines of their own in the shader.
- Rooms went mossy like yards. What stands inside says so (`INSIDE` in `matter.ts`): dust there, no rain and no moss.
- Houses fell apart in a mown yard: grass now grows high and comes through the paths (`place/cover.ts`, `wild`).
- A camera that follows someone must ask where houses stand, for the eye's own place too (`clearSide`, `page/signs.ts`).

**For wave 2, on top of its table:** the snow and the rain on the place's own ground (nobody calls `setSculptWet` yet); a bubble can lie over
another's face; `greet`, `refuse` and `confused` on a seat leave the hips 17 to 20 cm off (another act is played there instead); one
who goes into a house is gone at once; wear costs 19 to 27% more time to make a place, 44% on the fullest; a house's far copy does not
lose its shutters and gutters; a tool's handle and a plant's fruit have no matter of their own. **Not known: the phone.**

### Wave 2: seven agents

| Agent | Owns |
|---|---|
| 1 More to do | `offers.ts` to 120, `scenes.ts` to 25 |
| 2 Events, wishes, what is told; people who look after things | `events.ts`, `tell.ts`, `life/care.ts` |
| 3 Plants take over, windows boarded, shutters hanging | `place/neglect.ts`, `buildings/dress.ts` |
| 4 Mended in steps, before and after | `base/restore.ts`, `page/restore.ts` |
| 5 Rich, poor, lived in | `place/wealth.ts` (the lead lays its one call in `place/engine.ts`) |
| 6 Where parts meet: straps, hinges, plates | `base/joins.ts` |
| 7 Hunter | tests only: the rules and not the hopes; both lines, thousands of throws |

*Gate:* section 7's *wider*; section 9's gate again; the phone.

### What wave 2 showed (30.12)

**Held.** The hunter (`life/hunt.property.test.ts`, `place/hunt.property.test.ts`; every night 500 towns of 14 days in `full.yml`): nobody
through anybody, nobody hungry (1 meal missed of 1350 at most), no day like another's, no line said twice in a week by anybody. Two days
of five are written in 0.05 s (0.23 before). 54 old places and every part of their things are the same but for the irons. Things put right
by any steps in any order come back to exactly as new. A place that is left has 7 to 12% more triangles from what grew on it, and four draws more at most.

**Joined.** `World.left` says how neglected each thing is when people come; the writer sends them to the worst first; `caresOf` says how it
stands; `place/tended.ts` tells it to `keep`, and the stage draws it once an hour of theirs. A town at 0.74 is at 0.61 after a day, 0.33
after four, 0.18 after a week, and people give it a fifth of their time, then a tenth.

**Went otherwise than planned:**
- With many rows the best score always won and sixty rows were never seen: each one has a mood of the day now.
- One sweep renovated a house: what care takes off goes by how big the thing is (`CARE.size`).
- What is done to a tree was done with the back to it: a spot faces what is worked on (`trunk`, `beside`), and a test holds it.
- A day told people that they ate the soup they had not eaten: who only heard of a thing tells only that it was.
- Boards of iron look wrong on furniture and planters: only gates, doors, shutters, carts and troughs have them, and knees where a beam lies on a post.

**For wave 3, beside its own list:** `PlaceStage.standing` draws a place anew a thing at a time and its longest go measured 5 to 25 ms on a busy computer (no phone measured): in the game it still belongs
to the night or behind a puff; a day's told lines are kept by whoever wants to read old days (`tell` gives none once the day before is let go);
the doorway one goes through is a dark or warm plane, no room; far copies have no irons; no engine has chimney smoke. **Not known: the phone.**

### Wave 3: into the game, after the user's yes: four agents

1. **The new brain on the game's own light bodies**: first the seven strollers (they sell nothing, are not saved, and today each walks one round
   for ever and does not know the hour), then one neighbour behind a switch, then the five. Buyers and shoppers stay: money hangs on their
   timing. *`src/sim`'s numbers do not move at all.*
2. **An abandoned corner of the farm that the player restores.** What it costs and gives is a small design of its own, for the user's yes.
3. **The budget**: near and far, no new debt in `05`; the engines' bodies are a separate step with a budget of their own.
4. **Tests**: the save, the random player, the areas.

### What wave 3 brought (30.12)

**The engines first, in this order:** people notice the player, greet and make way (`src/life/notice.ts`); a thing's kilos against someone's
strength (`src/life/load.ts`), with a log, a stone and a bench that two carry; who they are seen in how they move (`src/life/temper.ts`: nine
characters); a stop and a look before an act; the hand closing by the thickness, and fridges, drawers and cupboards opened by their handles.

**Then the game.** The brain is `src/life`, one for the lab and the game. On the game's own light bodies (`src/farm/life`: days written in a worker,
one pose for all, each with a character of their own):
- the thirteen strollers of the street and the park live a small day by the farm's hour and rain;
- the five neighbours, once met, visit the farm once a day, at most two at once: the crops, a pen, a bench, a planter, the mailbox, a greeting. They
  change nothing: no coin, no sale, nothing saved;
- the park's old corner (`src/data/corner.ts`): fifteen presses bring it back in five steps; it costs and pays nothing, and from the next
  morning people sit in it.

**Went otherwise than planned:** the abandoned corner is in the park and not on the farm (nothing there is in the way of what a player builds), and
it is free, so it moves no balance. A reach to a low place bent the knees twice, over the act's own bend, and one of two stayed crouched
through a whole lift: found only when the two pieces of work met. Logs and stones had rows and no town had a place for them: counted, not assumed.

**Left:** `ISSUES.md` W20 to W22. **Not known: the phone.** Not in the game: weight, doors and the engines' own bodies (they need a budget of their own).

## 11. How exact this is

The dry run went through 87 statements and decisions: **47 held, 20 needed change (changed above), 20 cannot be told on paper.** Of what could be
tested, 70% held; the idea itself held in full, and the faults sat in the contract and in where things to do come from. Section 9 is new:
its idea was tried in pictures, its files were not tried by a builder.

**Another round on paper is not worth it.** What is left shows only when built or on a phone:

| Still to check | How | When |
|---|---|---|
| Bodies and the ageing shader on a phone | three screenshots; then a place at 0 and at 1 | now; end of wave 1 |
| Whether a day is interesting | the user reads one | end of wave 1 |
| Scenes fitted in time; a day cut by the player | sample and rules | wave 1 |
| Houses coming apart with no holes | own list, `trial` from all sides | wave 1 |
| Whether restoring is fun and not a chore | few, visible steps; the last bit by itself; no hunt for the last spot | wave 2 |

## 12. What saves the most work, in order

1. **Writing the day ahead.** One small program instead of four: giving way, far people, quick time and replay come with it.
2. **The neighbours that exist.** Names, faces, likes, letters and hearts need no writing.
3. **Rows written in numbers by a language model while we build**, and thrown out by the rules when they break one. Never while one plays.
4. **What is there and is used as it is:** the ways (`path.ts`), the dice, the marks and acts, pairs, the watcher of feet in
   `motion/engine.test.ts`, the rules' pattern, fast-check, the engines' page.
5. **One shader for all that is made.** What is added there is on every house, fence and chair at once.
6. **What is not built** (section 13).

## 13. Not now, on purpose

Weight and the sound of steps; water that runs down in a simulation; places put together from tiles; W14 and W16 of `ISSUES.md` (a building's shutters and arms on a crouching
body: neither is a matter of placing; W16's acts are left out of the offers); an engine of
animals or vehicles; rooms with people in them; replacing buyers and shoppers; long branching stories; planning by the people
themselves; a language model in play; any new package.

## 14. What can still go wrong

- **The phone.** Not one measurement yet with these bodies. The first gate of section 7 is there for it.
- **It runs well and is dull.** The user's reading and the question of section 1 find it before the wide work.
- **Too many signs** on a small screen: only the nearest three, with a rest between lines.
- **A new kind of movement** is still made by hand. New people, things to do, scenes and events are rows.
- **Too much wear.** Rust and moss everywhere looks false and nothing stands out: everyday places are mild.
- **Nine at once.** They meet at the lead's types and samples. A type that must change stops everyone it touches, so it is tried on the dry
  run's skeleton before the split.
- The trials were rough: hunger not tuned, no scenes in them yet, cracks worked out the dear way.

## 15. Where the ideas come from

Found by search and read as extracts, not in full; look at the page before quoting.
[What the player does not see is worth nothing (RimWorld's maker)](https://gamedeveloper.com/design/the-simulation-dream) ·
[The first Sims played itself too well](https://www.pcgamer.com/games/the-sims/will-wright-says-the-original-sims-ai-was-actually-too-good-almost-anything-the-player-did-was-worse-than-the-sims-running-on-autopilot) ·
[Scenes that borrow people](https://la.disneyresearch.com/wp-content/uploads/An-Event-Centric-Approach-to-Authoring-Stories-in-Crowds-Paper.pdf) ·
[Telling what happened](https://escholarship.org/uc/item/1340j5h2) ·
[Different and yet alike](https://gamedeveloper.com/design/practical-procedural-generation-for-everyone-) ·
[Measuring variety](https://www.pcgworkshop.com/archive/smith2010analyzing.pdf) ·
[Traits that are seen (The Sims 3)](https://gdcvault.com/play/1012294/Modeling-Individual-Personalities-in-The) ·
[Making up the far ones when looked at](https://repository.upenn.edu/handle/20.500.14332/36393) ·
[Paint and what comes off first](https://www.nps.gov/tps/how-to-preserve/briefs/10-paint-problems.htm) ·
[Rising damp](https://www.designingbuildings.co.uk/wiki/Rising_damp) ·
[Kits of parts at a large studio](http://blog.joelburgess.com/2013/04/skyrims-modular-level-design-gdc-2013.html) ·
[A game of cleaning that reached 17 million](https://www.vgchartz.com/article/464291)
