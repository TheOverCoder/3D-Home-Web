# The behaviour engine: who somebody is decides what they do (plan, 30.12.2026)

> **בקצרה:** לוחצים "דמות אקראית" ומקבלים אדם עם נתונים: גיל, גובה, חוזקה, הרגלים, תחביבים. כל תחביב הוא תיוג עם אמוג'י ומספר התנועות שיש לו.
> לחיצה על תיוג מראה את הפעולות, לחיצה על פעולה מנגנת אותה, וחפץ שנדרש מופיע בעיגול עם "השאירו" ו"החליפו". מה שאדם אוהב הוא עושה הרבה יותר, ולכל
> מעשה יש סיבה. 28 תיוגים, 100 פעולות חדשות ב-10 חבילות, שירותים וכיור ממופים. **קודם במעבדה. למשחק רק אחרי שראית ואישרת.**

Four planners wrote the parts; the lead checked their main claims in the code, settled where they differed, and joined them here. The detail (rows, field names, tests,
limits) is in the parts, and **where a part and this file differ, this file holds**:

| Part | Holds |
|---|---|
| [A-person.md](behaviour/A-person.md) | the sheet, body to tags, goals, the chance: measured on 20,000 people and on written days |
| [B-acts.md](behaviour/B-acts.md) | 28 tags, toilets and sinks, the hundred acts, packs and checks |
| [C-objects-page.md](behaviour/C-objects-page.md) | objects, swapping, the page's screens, smoking, measuring contact |
| [D-evidence.md](behaviour/D-evidence.md) | what other games do and what went wrong for them (read from search extracts, not whole pages), what is missing |
| [E-rooms.md](behaviour/E-rooms.md) | stage 4's unknown, tried: a room is cells of the same ground, standing where its house stands; its six tasks |

## 1. What is there, and what is not

- There: 251 movements, 148 things to do, 28 meetings, 55 tools, 126 kinds of furniture (toilet, basin and television among them); needs, traits, characters, strength, a day
  written ahead with a judge. 83 movements hold a thing. **108 movements are never chosen by anybody**: tagging them is the cheapest gain.
- Not there: tags; a person's sheet; a reason that is said; anything of television, smoking, tipsy or toilets to do; swapping by family; a mouth point on a thing.
- **The two real holes.** (1) The brain lives outdoors only (`worldIn`, `lab/engines/life/of-place.ts`): television, kitchen and bathroom can be seen on the page at once, but
  nobody *lives* them until rooms are a world. (2) The bench that two carry is deleted as they let go (`lab/engines/life/bear.ts`): they carry it for nothing.

## 2. Settled by the lead

| Question | Settled |
|---|---|
| Heavy → loves food; muscular → sport and looking good | **Automatic, as the user asked**: chance 1 from the top of the ramp (A had 0.85), less on the way up. A hand can take it off and it stays off. Two likes that no body gave, always; nothing clumsy, lazy or funny ever follows from a body |
| How strong a like is | × 2.5, two together × 4 at most (A's table; D's × 3 was for one alone). A "never" is off the list, not a weight of 0 |
| What makes an act rare | its `odds` field, never the tag `wild`. The tag raises the chance of the one throw a day |
| Everyone's acts | a clock (`every`), before the needs; no seventh need |
| Where smoking's acts live | `lab/engines/packs/smoke/`: C8 and pack 1 are one job |
| 18 and over | `from: 18` on tags, rows, families; one function asks it everywhere, whatever a hand set. `who: 'grown'` only means "no child" |
| Families of motion or packs | both: the shared pieces first (`toMouth`, `atBasin`, `watching`, `unsteady`), then packs that hang together by body |
| Ten agents at once | ten packs, one wave, in three steps: 1 pilot, then 5, then 4, and a judge who made none of them. Four cores draw in software: ten at once would only wait |
| Keeping the user's choices | the engines page gets a small database as the design lab has; always also in the browser and as text to copy |
| Smoking, drink and the game | the lab's rows only, held by a test. Labels for games put tobacco and alcohol at 16 or 18: whether it ever enters the game is the user's |
| The toilet | nobody is ever shown on it: the door shuts. At the sink: 18 and over with the tag `wild` or `tipsy`, dressed, from behind, rare |

## 3. Stages

| Stage | What | Who | The user sees |
|---|---|---|---|
| 0 | The rows' shape in one change (A1 with B1), and the test that people without tags get **the same days as before**, for the game shares `src/life/write.ts` | the lead | – |
| 1 | The person (A2 to A4) · the things (C1 to C5) · tags on all that exists (B2) · the page (C9 to C11, on the shape of stage 0) | 4 agents | **a random person, their data, tags with numbers, every act that exists playing** |
| 2 | Pieces and checks (B5, B6, D7) · smoking things, ember and smoke (C6, C7) · **pack 1, the pilot** (B7) | 2 agents | **a smoker: ten acts, six kinds to swap** |
| 2, beside it | The brain, by one hand and in this order: likes and "full" (A5), clocks and the throw (A6), small acts (B3), because (A7), toilets (B4), lives for random people (A10) | 1 agent | a day of a random person, with a reason for each act |
| 3 | Packs 2, 4, 5, 6, 8; then 3, 7, 9, 10; a judge names each act from a sheet without names | 5, then 4, and 1 | 100 new acts |
| 4 | Rooms as a world (new: see below) · goals and the bench that stays (A8, A9) · the sink (B10) | 2 agents | someone watches television at home; a bench is carried **in order to** sit on it |
| 5 | Joined: the hunter, forty random people told apart by what they do, wide checks at night, the page, the report | the lead | the whole thing |

Stages 1 and 2 do not wait for the user, but the pilot is shown before the wave. **Rooms (stage 4) are a task none of the parts holds**: `worldIn` takes a made room (its pieces, the door, seats and
places to stand from `furniture/acts.ts`), one house for each home, and a person who goes in is drawn there. It starts with a look at what a day costs with rooms in it.

## 4. The request, sentence by sentence

| Asked | Where |
|---|---|
| A reason that they move things, a goal | `because` on every act (A 3.2); goals with fetch, do, put back (A 3.3); the bench stays where it was put (A 3.4) |
| A behaviour engine with chances by who somebody is | A 4; the likes test compares the same person with and without likes |
| A random person shows their data; "strength 3, very weak, 1.75 m, 65, sings, watches TV" | A 1, C 3.2. Such a person cannot come out today (65 and 1.75 m is level 4 to 6): a number for how fit they are makes it possible |
| What they like they choose more; it can be changed | × 2.5, measured: liked acts from 22% to 49% of free time with three likes; every line on the sheet is open to a hand |
| Tags with an emoji; press it and all acts with it appear; an act may have two | 28 tags (B 1); C 3.3; two tags together narrow the list |
| Heavy and TV → food; muscular → sport and looks | section 2 above; A 2 |
| What all people do now and then; where the toilets are | the tag `all` and its clock (B 2); sorts of spots, the nearest free one, a wait, a knock, washing hands after (B 3) |
| The sink, only for the wild or tipsy | B 3, `sink-odd` |
| Each tag shows its acts and how many | C 3.2, counted from the rows, never written by hand |
| A character that chooses acts, in order in the engine | characters give likes (A 2) and one order of choosing (A 4.2) |
| A hundred acts split among agents, in one wave | B 4 and 5: the hundred are listed, each with its tags, object, and when it is good |
| "Needs: a toilet", with a round picture; keep it or swap it | C 2 and 3.3, 3.4 |
| Several kinds of cigarettes, tried by eye | six kinds, ten acts (C 4, B pack 1); slow, step by step, side by side (C 5) |
| Easy tests of how it looks | the same choice on the page becomes a job for the picture tool; contact in numbers (C 5.2, 5.3) |
| Whatever else is missing | D 5: hands that are full, a child near smoke, variants, someone waiting, sound (later) |

## 5. Ready to start?

**Approved by the lead for building in the lab.** Ready: the brain in `src/life` with its judge, the hunter, the motions with their checks, tools and furniture as recipes, the one page, the picture tool. Nothing
of the plan needs a new package. Not known, and how it is found out: whether a cigarette looks right between fingers of one joint (the pilot), what rooms cost the brain (first step of stage 4),
how all of it runs on a phone (nobody measured the engines there). Numbers marked as guesses in the parts are set by reading written days.

**The user's to say:** whether smoking and drink ever enter the game (until then: the lab only).
