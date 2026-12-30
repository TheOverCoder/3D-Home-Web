# Plan: who they are, what they wear, and places with a word on them

The user's request of 2026-12-30 (two messages), after the behaviour engine (`BEHAVIOUR-PLAN.md`). All of it stays in the lab and `src/life`; the game's days do not change.

## The idea

- **Base, character, choice.** The body gives only what a body must (strength, pace, stubble, how tight one tends to dress), and the page marks it apart with its reason. All else is thrown. A choice is always a chance: one table (`CHANCES` in `src/life/self.ts`), a new habit is a row, nothing is forbidden but where a garment truly breaks or an age forbids it.
- **No third body and no list of types.** `Self` (`self.ts`) says what one was born as, who one is, and how far the body went; every word said of them (he, she) goes by `is` alone, through the one function there is (`isWoman`). Parts of the body go each its own way (`partsOf`).
- **A place says what it is for** (`src/life/areas.ts`): `#party`, `#bar`, `#bath`… on a room or an area; the same word on an act. Inside, one behaves as there.

## Numbers (the user's)

- Of grown people of the dice: 9 % man to woman, 3 % woman to man. The body is 30 to 90 % of who they are, the rest as born; something stays (an Adam's apple, hands, a jaw). One in ten of them all the way: a lot was done and it is seen (the rows of `touches.ts`, at their most).
- Tight clothes: muscular 85 %, others 35 %, heavy 15 %. A garment of the other one's: a man 3 %, a woman 25 %, whoever changed 30 %.
- One colour nearly always: 4 % of people. A closet of 6 to 8 outfits each. One in four likes one thing nobody expects of them.

## What is not built

No sex, no genitals, no undressed body, with or without an age check: nothing sexual is made here. Couples (grown only) hold hands, hug, kiss shortly, dance close and go home together, and the door shuts. Whoever changes clothes or showers is behind a door, a curtain or the closet's open leaves, and comes out dressed or in a robe.

## Parts

| | What | Where | Good when |
|---|---|---|---|
| S1 | The body: `Figure.is`, parts by `partsOf`, face, apple, stubble, strength between the two; touches of both lists; the card with base and character apart; a hand sets it; one unexpected liking in four | `lab/people/engine`, `lab/engines/life/who.ts`, `src/life/who.ts`, the page's person tab | 60 of the dice side by side: varied, warm, no caricature; the shares as said over 20000 |
| S2 | Clothes by the table: how tight a garment lies (measured once), crossed garments, colour, style, neat, the mark; a closet of 6 to 8 outfits | `lab/engines/cloth` | the shares hold over 2000 outfits; nothing cuts into a body |
| S3 | Rooms with words: every room kind has its tags; a bar, a party room, a bathroom with a shower behind a curtain; the engine's room tab picks and filters by # and shows all that is done there | `lab/engines/furniture`, `lab/engines/page` | a press on a # shows its rooms and its acts |
| S4 | The brain knows areas: who goes, when, what is done inside, when they leave; a party has hours; children in no bar | `src/life/{rows,write,rules}.ts`, `lab/engines/life` | judge and hunter: no fault in 80 places |
| S5 | Changing clothes in the day: the closet is a spot; morning, sport, going out, rain, sleep; out of sight; its cost on a phone measured first | `lab/engines/life/play.ts`, `lab/engines/place` | nobody ever seen without clothes; no long frame |
| S6 | Pack `party` (party and bar), pack `closet` (choosing, ironing, folding, robe, shower), pack `more` (nature, art, phone, washing) | `lab/engines/packs` | the packs' checks, a blind judge |
| S7 | Every tag has at least eight acts, or a check says so; none is shown empty | `lab/engines/packs/pack.test.ts` | red when a tag is thin |
| S8 | All together: 1000 of the dice counted, 40 on a page to look at, the whole check, CI, the page | the lead | |

Order: S1, S2, S3 at once; S4 with S3's areas; then S5 and S6; S7 and S8 last.
