# Plan A: the person, and why they do things
Paths are from the repository's root. **Counted** = in the code today. **Measured** = today's engines and writer run in memory, with the change patched in (no file written). **Guess** = by eye, to be set when built. Tag names are planner B's.
## 0. The short of it
1. Bodies, strength, characters, needs, hours, meals, care and hearts exist. What is missing: a **sheet** (one record that says who this is), **tags on a person**, a **clock** for what everyone does now and then, a **throw** for what is rare, and a **because** on every act.
2. The body is thrown first, as today; the sheet is read from the body with dice of its own. So no old seed changes its looks, and body and sheet cannot disagree.
3. What a hand set is kept apart (`Hand`) and laid over every new throw.
4. A liked tag multiplies an act's score by **2.5**. Measured: a person's liked acts go from 15 / 22 / 29% of their free time (2, 3, 4 likes) to **38 / 49 / 61%**; the worst day had 41% at one tag; the least varied day still had 12 different acts.
5. Going to the toilet and rare funny things must **not** go through the score: there the best score wins, so a small weight means "never", not "rarely". They get a clock and a daily throw.
6. **A real hole:** two people carry a bench "because it is too heavy for one", and when they let go it is deleted (`lab/engines/life/bear.ts:85-88`). It comes from nowhere, stays nowhere, nobody sits on it. That is the user's "צריך שיהיה סיבה שהם מזיזים דברים". Chapter 3.

## 1. The sheet
### 1.1 What is there
| On the sheet | Today | Where |
|---|---|---|
| age, height, weight, muscle, frame | thrown together, 14 builds, 8 age bands | `figureBy`, `lab/people/engine/looks.ts:312`; `BUILDS` `:293`; `AGES` `:311` |
| shortest, usual, tallest for an age | yes | `heights`, `lab/people/engine/people.ts:63` |
| kilos, and the most they lift | yes, from the figure | `kilosOf`, `strongIn`, `lab/engines/motion/load.ts:83,89`; `strongOf`, `src/life/load.ts` |
| how strength shows (slow, two hands, "cannot") | yes | `loadOf`, `paceWith`, `src/life/load.ts` |
| character: nine, by age | yes; **only how they move**, and 36% have one (measured) | `CHARACTERS`, `src/life/temper.ts`; `waysFor`, `lab/engines/motion/ways.ts:249` |
| traits: 14 rows, needs and offers by name | yes; written only for the five neighbours | `Trait` `src/life/rows.ts:133`; `lab/engines/life/lives.ts:30` |
| likes | yes, but a tool, picture or good, worth × 1.4 | `Person.likes` `rows.ts:152`; `liked`, `write.ts:260` |
| one number, one person; keep the face or the clothes | yes | `anyone(cards, seed, was, lock)`, `lab/people/engine/dress.ts:71` |
| strength in words, habits, hobbies, dislikes, tags, a person's age for the brain | **no** | |

### 1.2 The new record (`src/life/who.ts`, pure; no three.js, nothing from `lab`)
```ts
/** what the brain needs of a body; the lab fills it from a Figure (lab/engines/life/who.ts) */
export type Body = { age: number; height: number; heights: readonly [number, number, number]; kg: number; weight: number; muscle: number; she: boolean; strong: number }
/** −1 never … −0.5 dislikes … 0.6 likes … 1 loves */
export type Tags = Readonly<Record<string, number>>
export type Why = 'hand' | 'body' | 'age' | 'character' | 'dice' | { tag: string }
export type Sheet = {
  seed: number; body: Body
  strength: number                 // 1 to 10
  build: string; tall: string      // ids of rows of words
  character: Character | null
  likes: readonly { tag: string; how: number; why: Why }[]   // hobbies, habits and dislikes in one list: a tag's row says which it is
  life: string                     // the hours of their day
}
/** only what a hand set. Never written by the dice */
export type Hand = { body?: Partial<Pick<Body, 'age' | 'height' | 'weight' | 'muscle'>>; strength?: number; character?: Character | null; life?: string; tags?: Record<string, number>; off?: string[] }
export const sheetOf: (seed: number, body: Body, hand?: Hand) => Sheet
```
- **The order:** seed → `anyone()` (body, face, clothes, ways) → `Body` → `sheetOf`. Dice: `dice(seed).of('who').of('tag ' + id)`, one run for each tag. So a new tag changes nobody's other tags, and a body made heavier can only gain what heaviness gives.
- **A hand stays:** `Hand` is saved in the wish (`Wish.who = { seed, hand }`, read back in `read()`, `dress.ts:158`). A new throw is a new seed with the same `Hand`. For the body `anyone` gets `more.fixed?: Partial<Figure>`, laid over `figureBy` at `dress.ts:77` **before** hair, face and clothes are chosen, so a hand's "65" also gets hair and clothes of 65. The throws are still taken, so with nothing fixed every old seed is the same.
- "Back to the dice" on a line removes that one key from `Hand`. `off` is a tag a hand took away (so the body does not give it again).
- **Under 18:** a tag with `from: 18` is left out of the sheet, even out of a hand's. It stays in `Hand`, so an age slider moved down and up again gives it back.

### 1.3 Strength, height and build in words
Kilos → level, cut at 20, 28, 37, 44, 53, 64, 78, 96, 130. Measured over 20,000 thrown people, grown ones: level 1: 0%, 2: 5%, 3: 15%, 4: 16%, 5: 13%, 6: 18%, 7: 14%, 8: 7%, 9: 7%, 10: 4%.
| Level | 1–3 | 4 | 5–6 | 7–8 | 9–10 | under 14 |
|---|---|---|---|---|---|---|
| Word | חלש מאוד | חלש | רגיל | חזק | חזק מאוד | "כוח של ילד" and no level word |

- **Today the user's example cannot come out.** A man of 65 and 1.75 m lifts 47 kg (level 5), a thin one 42 (level 4), and no slider goes lower: muscle under 0 takes nothing off (`load.ts:89`). New: `form`, 0.6 to 1.15, thrown on its own run: how fit they are. `strong = strongIn(figure) × form`. With 0.6 he lifts 28: "חוזקה 3, חלש מאוד".
- A hand sets the level → muscle is moved as far as a body goes, then `form` makes up the rest. The body and the day both read `Person.strong` (`mightOf`, `load.ts:46`), so they agree. The five neighbours keep `form` 1 (`bear.test.ts:42` holds them).
- Height: under a third of the way from shortest to usual "נמוך", over two thirds to tallest "גבוה", else "גובה ממוצע", **for their age and frame**. (1.75 at 65: average; usual is 1.72.)
- Build, kind words only: רזה, רגיל, רחב, שרירי, גדול. `why: 'body'` is kept as data for the tests; **the card shows only the like**, and marks only what a hand set.

### 1.4 The hours of a random person
The five lives in `lives.ts` belong to trades. New rows in `lab/engines/life/lives.ts`: `worker`, `retired`, `student` (14 to 25), `pupil` (under 14), `late` (up late), chosen by age. One general life was enough in the measuring. Each must have three meals and no hole (held today, `rows.test.ts`).

## 2. What a body gives: one table of chances
`LEANS` in `src/life/who.ts`. Each row is one reason: `{ gives: tag, chance, when }`, with `when` a ramp over a number (`weight: [0.3, 0.7]`: nothing at 0.3, all of it at 0.7), a character, or a tag they already have. Reasons join as `1 − Π(1 − chance)`, so they never pass 1 and their order means nothing. A row with `less` multiplies down. Rows that ask for a tag are read once, after all others: no circles.
| When | Gives | Chance | | When | Gives | Chance |
|---|---|---|---|---|---|---|
| heavy (weight 0.3→0.7) | food | 0.85 | | fighter | sport | 0.5 |
| muscular (muscle 0.3→0.7) | sport, looks | 0.85, 0.7 | | romantic, showman | music | 0.4, 0.5 |
| old (55→70) | garden, read, rest, tv | 0.3, 0.25, 0.35, 0.3 | | dreamer | nature | 0.4 |
| old | sport, dance | 60% **less** | | shy | read | 0.4 |
| under 14 | play, animals | 0.7, 0.4 | | busy | fix | 0.35 |
| under 14 | clean, garden, fix | less | | careful, grump | clean | 0.4, 0.3 |
| likes tv | food | 0.2 | | playful | wild | 0.35 |
| likes music | dance | 0.25 | | likes sport | looks | 0.2 |
| anyone, from 18 | smoke, tipsy | 0.18, 0.12 | | anyone | wild | 0.05 |

Each other tag has its own small chance for anyone (0.12 to 0.3), also a row here. **Measured over 20,000 people** with this table over a trial list of 17 hobbies (B's list is a little different, so it is counted again when built): food is loved by **86%** of the heavy and 28% of the others; sport by 80% of the muscular and 15% of the others; looks 77% and 15%; smokers 20% of the grown, **0 under 18**; wild 7%. No row leads from a body to tv, to `wild` or to anything clumsy.

- The user said heavy people get "loves food" **automatically**. 86% keeps it nearly always, and leaves the kind rule that a body fixes nobody. To make it always, set the chance to 1: one number.
- **How many:** thrown freely there were 4.0 hobbies a person, from 0 to 8. Kept: 2 to 5, and **at least two that no body or age gave** (D's fairness rule). Over five, the least sure go; under two, the nearest misses come in. Tags from a hand are never cut.
- **How much:** 0.6 (likes) or 1 (loves), half and half. **Dislikes:** 0 to 2 at −0.5, never of what a row of the body gave. −1 ("never") comes from a hand only.
- **Characters now choose acts too**, through these rows and nothing else. How they move stays in `temper.ts`.
- **No double.** A trait and a tag that mean one thing (`green` and garden, `musical` and music, `sporty` and sport, `handy` and fix, `nibbler` and food, `tidy` and clean, `animals`) must not both count. A trait's row gets `tag?: string`. The sheet shows the tag; the score takes **the stronger of the two, never their product**. A random person gets tags and at most one trait of manner (`warm`, `quiet`, `curious`), so the 14 traits are not thrown at random. The five neighbours keep their traits and days as they are.

## 3. Goals: why someone does a thing
### 3.1 What is there
| | Gives | Lacks |
|---|---|---|
| Needs (`needsOf`, `write.ts:197`) | the true reason of most acts | never said: `why` on an offer is **what** is done ("משקה את העציצים") |
| Care (`care.ts`, 38 rows with `care`, counted) | goes to the most neglected thing | the same |
| `takes` / `leaves` | a chain through the hands | one chain in 148 rows: `flour` → `knead` (counted) |
| `haul` (`rows.ts:122`) | two carry one thing | no reason, and the thing is deleted at the end |
| Events, wishes (`owed`, `write.ts:730`) | a scene must come, for whom | only from outside |

### 3.2 First step, cheap: every act says its because
`next()` knows why it chose. It writes it on the move: `Move.because?: { by: 'tag' | 'need' | 'hours' | 'care' | 'everyone' | 'rare' | 'goal' | 'event' | 'rain'; of?: string }`. It is the first that is true: goal, event, clock or throw, rain; the liked tag if it raised the score; care over 0.4; the block of the day; else the need. This covers all 148 offers and 28 scenes at once. The words are a small table in `lab/engines/life/tell.ts`, for him and for her:
| Because | Said |
|---|---|
| tag garden | "כי {הוא אוהב\|היא אוהבת} גינה" |
| need rest | "כי {הוא עייף\|היא עייפה}" |
| care | "כי זה היה מוזנח" |
| everyone, toilet | "כי {הוא צריך\|היא צריכה} לשירותים" |

### 3.3 Second step: goals with a chain
```ts
export type Goal = {
  id: string
  because: string                                   // 'כדי לשבת יחד בצל'
  tags?: readonly string[]; need: Need; odds: number // it is chosen as an offer is
  steps: readonly { part: 'fetch' | 'do' | 'back'; does: string }[]   // offers or scenes
  within: number                                    // farm hours; after that it is let go
}
```
`Rows.goals?: readonly Goal[]`, rows in `lab/engines/life/goals.ts`. **Wanting** it is its place in the free choice. After that, `next()` plays the next step before it looks at needs, and after sleep, what is owed and the clock.
- **Nothing new is remembered:** the step is read from the person's own list (`Move.goal?: { id, step }`). So a day cut by the player or by rain mends itself, and one call or many still write the same.
- A step that cannot be done: try `back`, else let go. Hands are never left full: a goal whose `fetch` leaves something must have a step that takes it (a test on the rows).
| First goals (guess: eight are enough) | fetch → do → back | Needs |
|---|---|---|
| bake bread | flour → knead → sell | exists, now said as one |
| water the bed | fill the can → water → put the can back | two offers |
| tidy leaves | rake → carry to the heap → rake back | one offer |
| tea for two | tray from home → drink on the bench → tray home | two offers |
| read in the shade | book from home → read → book home | one offer |
| mend the fence | tool box → mend → tool box back | one offer |
| a smoke | to the step or a bench → light, smoke → put it out in the ashtray | C's things |
| **a bench in the shade** | carry it from the wall → **sit on it together** → carry it back | 3.4 |

### 3.4 The bench must be real
The last row needs a thing that stays where it was put. The smallest way:
1. The place has a **spare bench** by a wall from the start (planner C: a thing with `spare: true`), so it does not come from nowhere.
2. The second move of a `haul` says `sets: { what, at, yaw }`. `thingsAt(lists, t)` in `src/life/read.ts` answers where each moved thing stands at a moment.
3. While it stands there, `landAt` (`write.ts:142`) counts it as a box, and two seats are added at it.
4. `Hauls` (`bear.ts`) keeps drawing it where `thingsAt` says, in place of deleting it.
This is the hardest piece of my part, and comes last. Until then `bench-move` is taken off the rows for random people: better no bench than one that vanishes.

## 4. The chance
### 4.1 Today's score, as it is
For one alone (`write.ts:844`):
```ts
const k = (needs[o.need] ** 2 + 0.01) * fresh(ago, t, o.id, o.act) * (now.does === o.need ? 4 : 1) * c.weight * c.liked * mood(o.id)
```
and by place (`:850`): `× wet × eager(o, s) × (UNSEEN 0.3 indoors) / (1 + metres / 30)`. For scenes (`:871`): the same, with `odds × (0.7 + hearts)`, and **no `liked`**.
| Part | Range | Line |
|---|---|---|
| need² | 0 to 2.25 | `:197-222` |
| `fresh`: done lately, later | 0.005 to 1 | `:231` |
| the block of the day | × 4 | `:844` |
| `weight`: traits, one after another | 0.4 to 3, and × 1.6 for its own offer | `:250` |
| `liked`: a tool or picture | × 1.4 | `:260` |
| `mood`: each act, each day anew | × 0.31 to 2.46 | `:167-177` |

**Then the best wins**; three times in ten the second (`:790`, `:878`). It is no lottery: a factor moves how often something is best, and under about 0.1 it is never best.

### 4.2 What enters, and where
```ts
export const WHO = { like: 2.5, most: 1.5, full: 0.45, hours: 5, rare: { plain: 0.03, wild: 0.35, tipsy: 0.5 } }
/** how much their tags raise an act: the one rule, for the writer and for the page */
export const tasteOf = (tags: Tags, of: readonly string[]) => WHO.like ** clamp(sum(of.map((q) => tags[q] ?? 0)), -WHO.most, WHO.most)
```
1. **Taste.** In both scores, `max(taste, trait, 1.4 of a tool)` takes the place of `weight × liked` where the taste is over 1, and the least of them where it is under. Two liked tags on one act (TV and food) add up, to × 4 at most; a disliked one is × 0.6. **A tag at −1 takes the act off the list** (`canOf`, `write.ts:750`), but for meals and everyone's acts: a score of 0 would still be taken when little else fits.
2. **Full.** If one liked tag filled over 45% of the last five farm hours, its acts lose the taste and half their score for a while. The same idea as `CARE.tired` (`write.ts:834`).
3. **Mood** stays as it is: it is what keeps every row alive.
4. **Everyone's acts: a clock, before needs.** B's `Offer.every: [from, to]` in farm hours; the time to the next is thrown between the two. All offers with the same act (toilet at home, toilet of the square) share one clock. When it is due it is done next, after what is owed and never in the middle of an act. No new need: `NEEDS` is walked by the game's days too, and a new one would ask every place for a spot (`of-place.ts:233`).
5. **Habits: the same clock**, only for whoever has the tag (`Offer.only: ['smoke']`). Which way of smoking: the day's mood picks. **`tipsy` is both:** the tag is a taste for a drink; the state is read from the list (an act tagged `tipsy` and `drink` in the last 3 farm hours, a guess). The swaying acts come only in the state, so they too have a reason.
6. **Rare: one throw for a person and a day**, whatever the number of funny rows: 3% for anyone, 35% for the playful, 50% for the tipsy (guesses). If it comes: an hour between 8 and 20, one act tagged `wild`, picked by the rows' `odds`. A hundred new funny rows make it more varied, never more frequent. The **sink** has B's stricter gate on top (18, `only: ['wild', 'tipsy']`, no free toilet near, once in seven days).

**The order in `next()`:** sleep → owed (`:816`) → **clock, then throw** → **the goal that is open** → what they were at before → rain → meal → the free choice.

### 4.3 What was measured
Today's writer in made towns, five general grown people, seven days, six tags laid by hand on today's rows; no events, no kids.

*One like, by its factor (8 towns):*
| Factor | ×1 | ×1.4 (today's) | ×2 | ×3 | ×4 | ×6 |
|---|---|---|---|---|---|---|
| Share of free time at it | 8% | 14% | 21% | 29% | 34% | 40% |
| Days without it | 22% | 10% | 1% | 0 | 0 | 0 |
| Worst day | 27% | 37% | 57% | 64% | 74% | 76% |

*Two to four likes and one dislike (at −1 as a factor), with clock, throw and "full" (6 towns). D measured × 3 for one like alone; several likes together need less:*
| like | Liked share (2 / 3 / 4 likes) | Disliked | Worst day at one tag | Different acts: mean, least |
|---|---|---|---|---|
| 1 (off) | 15 / 22 / 29% | 5.9% | 36% | 17.6, 14 |
| 2 | 33 / 43 / 55% | 0.6% | 45% | 16.9, 13 |
| **2.5** | **38 / 49 / 61%** | **0.9%** | **41%** | **16.4, 12** |
| 3 | 43 / 54 / 66% | 1.1% | 47% (54% without "full") | 16.1, 11 |
| 4 | 48 / 61 / 72% | 1.1% | 47% | 15.5, 11 |

Toilet every 5 hours: 3.1 a day, least 2.7. Yawn every 8: 2.1. Smoking every 3.5: 4.0 a day; non-smokers 0. Rare rows: 0.4 a day for the wild, 0.06 for others (with a throw **for each row**; the one throw a day of 4.2 is not yet measured). `faults` found nothing in any of it.
**Not measured:** the max rule with traits, goals, children, more than six tags, and the cost against today's writer in one run.

### 4.4 The test that holds it (`lab/engines/life/who.test.ts`; wide at night in `hunt.property.test.ts`)
| What | Gate |
|---|---|
| Liked share against **the same person, town and days with no likes** | at least 1.8 times (measured 2.1 to 2.5) |
| A day at one tag | at most 55% |
| Different acts a day; one act's share | today's gates stay: under 8 in at most 2% of days, at most 60% (`hunt.property.test.ts:269-270`) |
| A disliked tag; a "never" tag | under its share without the dislike; 0 times in 14 days |
| Toilet | 2 to 5 a day, for everyone, each day |
| Rare | anyone: under 1 in 20 days; playful: 1 in 2 to 4 days; adding 50 rows does not change it |
| 18 | for ages 7 to 17, any seed and **any hand**: no smoke, no tipsy, in sheet or day |
| Body | heavier never loses `food`; nothing else changes but by a row that asks for a tag |
| Hand; fairness | whatever keys, over 200 seeds: each as set; two likes no body gave, for all |
| Every act | has a `because` with words, for him and for her |
| Nothing for those without | with no tags, `every` or goals the lists are **the same text** as before: the game's days do not move |

## Contracts
| With | What I assume |
|---|---|
| **B** | `TAGS` in `src/life/tags.ts` as B writes it, with B's ids. The base chance of a tag is a row of my `LEANS`, not of `TAGS`. A test: every tag with `on: 'who' \| 'both'` has a base row |
| **B** | On offers: B's `tags, from, only, every, then, by: 'here'`, and mine `odds?` for wild rows. An act with `every` or the tag `wild` is **never** in the free choice. My `Goal` is for chains with a purpose; B's `then` for one thing that must follow (toilet, then hands) |
| **B** | `age` is optional on `Person`: the game's people have none, and then `kid` decides, and `from: 18` refuses |
| **C** | C's `Sheet`, with `likes[].how` added; `off` is in `Hand`; `smokes` is the like `smoke`, and which cigarette is C's reference. `rollSheet` = `sheetOf`. `chanceOf(sheet, act): { share, why }` and `chooses(sheet, dice, acts)` are in `src/life/who.ts` over the same `tasteOf`, so the page and the day never say two things. `why` is a `Why` or a plain reason ("אין מספיק כוח", from `lifts`, `write.ts:259`) |
| **C** | `who: 'grown'` is **not** 18: a youth of 14 to 17 is no `kid`. `may()` (`write.ts:288`) asks `from` and `Person.age`; C's `may(act, age)` reads the same `from`. A `spare` bench in a made place |
| **D** | Taken: never means never, a cap, freshness by tag, `because`, no body as a reason on the card. Different: a like is 2.5 and not 3, for the table of 4.3 |

Mine in `src/life/rows.ts`, all optional: `Person.age, tags`; `Offer.odds`; `Trait.tag`; `Move.because, goal, sets`; `Rows.goals`. B's: the rest.

## Tasks
| # | What | Files | After | Checked by |
|---|---|---|---|---|
| A1 | The optional fields above, **in one change with B1** | `src/life/rows.ts` | – | types; the lead alone, before the split |
| A2 | `sheetOf`, `LEANS`, `Hand`, words, `tasteOf`, `chanceOf`, `chooses` | `src/life/who.ts`, `who.test.ts` | A1 | unit: chapter 4.4's Body, Hand, 18; shares of chapter 2 over 5,000 seeds |
| A3 | Figure → `Body`; `form`; a level set by hand → muscle and `form`; `Sheet` → `Person` | `lab/engines/life/who.ts` | A2 | unit: level asked = level got, 7 to 80 years; the five neighbours unchanged |
| A4 | `more.fixed` in `anyone`; `Wish.who` kept and read | `lab/people/engine/{dress,people}.ts` | A2 | unit: 500 old seeds the same text; a fixed 65 has clothes and hair of 65; junk mended |
| A5 | Taste and "full" in both scores; `from`, `only` in `may` and `canOf` | `src/life/write.ts` | A1, A2 | the "same text" test **first**, then the likes gate |
| A6 | Clock (`every`), throw, the tipsy state | `src/life/write.ts` | A5 | toilet, habit and rare gates; one call or many |
| A7 | `because`, and its words | `src/life/write.ts`, `lab/engines/life/tell.ts` | A5 | each act of 14 days has words |
| A8 | Goals from the hands' things; seven rows | `src/life/write.ts`, `lab/engines/life/goals.ts` | A6, A7, B's offers | each goal ends or is let go; no hands left full; stops and rain in the hunter |
| A9 | The bench that stays | `src/life/{read,write,rules}.ts`, `lab/engines/life/bear.ts` | A8, C's spare bench | hunter: nobody through it; it stands where it was put, and is back at the end |
| A10 | General lives; random people in a place | `lab/engines/life/{lives,of-place}.ts` | A3 | today's tests of the lives; 100 towns of random people without a fault |
| A11 | The wide gates at night | `lab/engines/life/{who.test,hunt.property.test}.ts` | A5 to A8 | each gate broken once: red |

A5 to A9 share `write.ts`, and so do B3, B4 and B10: **one agent does them all, in order** (A5, A6, B3, B4, A7, A8, B10, A9). A2, A3, A4 and A10 can go beside it. For the first page only A1 to A4 are needed: the sheet and the chances work without a written day.

## What I could not settle
- **"Automatic" for heavy people:** 86% here. The lead or the user may want 100%: one number.
- **TV and sinks indoors:** the brain lives outdoors only (`of-place.ts:194`, found by B and D). Until rooms are a world, a love of TV shows on the page and is told ("at home"), not seen in a day. The card must say so.
- **How often a smoker smokes** (4 times in a day of 20 minutes is seen a lot). 3.5 is a guess; it is one number.
- **Do the five neighbours get sheets?** I say not now: they were written by hand and the user has seen them. Their tags can be read from their traits, for the page only.
- **Life for a random child:** `of-place.ts` gives a child to the grown one it likes best. With strangers, somebody must be its parent: a throw of a family, not planned here.

## Risks
| Risk | Held by |
|---|---|
| The game's strollers and visitors change, for `write.ts` is shared | all fields optional; the "same text" test is written before the change |
| Likes make everyone the same (all with food at the table) | "full", mood, and the gate "a day taken for another's" (`hunt.property.test.ts:274`) |
| Too few acts under a tag: food rose least in the measuring, for it has few rows outside meals | acts of food that are not meals (cooking, sharing, tasting) |
| Everyone goes to one toilet at once: the clock is due after sleep | the first time is thrown for each; a taken spot is passed over and tried again |
| A tag that reads as mockery | no body as a reason on the card; words of build are kind; two likes from elsewhere |
| Goals make days stiff | chosen like any act; one open at most for a person; let go after `within` |
