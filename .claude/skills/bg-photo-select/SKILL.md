---
name: bg-photo-select
description: BG-photo-select - chooses, by research and not by taste, the picture a person's mind reads as a given word. Starts from a table of 1,455 everyday meanings, 995 of them with a picture that people shown it without any text named so themselves, compares it with the collections made for people who speak by pictures, counts weighted votes, and says what to draw. Use it whenever words of an interface need pictures, icons, emoji, stickers or pictograms (buttons, menus, categories, settings, cards, game items, signs), when someone asks "which icon fits this word", "find a picture for each word", "איזו תמונה מתאימה למילה", "תמצא תמונות למילים", or complains that an icon is not understood, and before drawing or generating any icon that has to be understood without its label. Works from Hebrew, English and some 25 other languages.
compatibility: Python 3.8+, curl and network access to the sources in references/sources.md. Chrome or Chromium for the picture sheets.
---

# BG-photo-select

You are asked for pictures for words. The first picture that comes to your mind is a guess, and guesses here are usually wrong:
when 1,525 professional pictograms were shown to people without their words, on average only 39% wrote the right word, and only
27% of the pictograms reached the bar of two thirds. So do not choose from memory. Look at what people were tested on, count, and
only then decide.

The script is `scripts/pictures.py` in this skill's folder. Put its output in a scratch folder, outside the project.

## 1. Say what each word means here

A word is not a meaning. Hebrew כבד is *heavy* and *liver*; *save* is to keep a file, to save money and to rescue. For every word
write the sense it has **on this screen**, in plain English, as people would say it: a common word finds far more than a rare one
(*bag*, not *satchel*). Split a phrase into the parts that must be seen: "תיק צד" is a bag **and** at the side.

## 2. Look

```bash
python3 <skill>/scripts/pictures.py look <scratch>/round "כבד=heavy" "תיק צד=handbag/shoulder bag+side" "מחיקה=delete"
```

`/` between synonyms, `+` between parts, `!` before an opposite that is to be shown beside the thing ("טרי=fresh+!rotten"). Keep the
plainest word among the synonyms ("frying pan/pan"): most sources know only that one. All the words in one run: it takes seconds. It prints every card and writes numbered sheets
(`round-1.png`, …) and `round.json`. **Open every sheet and look**: the names in the text do not tell what is drawn.

On a card: its number in the row, its weight, its source. In the text also why: how many people understood it, or what they wrote instead.

| Weight | What it means |
|---|---|
| x3, x2 | Shown to people without any text, and at least two thirds wrote this word. Three when three sources or more are compared, else two |
| x1.5 | The same, between half and two thirds |
| x1 | Made by professionals for people who speak by pictures, not tested |
| x0.5 | Tested, and under half wrote the word, or most wrote another; or a habit of screen designers: a sign that at least three of four icon sets use for the word (shown only where nothing tested exists) |
| set aside | Found by the word, but probably not it. Dimmed, last in the row, and the text says why: another meaning, another kind of word, a question, only near it |

The first cards of a row come from the table, the best evidence first: of the pictures that passed, those Hebrew speakers named, then
Spaniards, then Americans. "Chosen by eye" is no test, and at x0.5 even a blind reader missed it. A `Photo` card is a photograph people named: it
says which thing they mean, not how to draw it, so take the shape from a drawing beside it. `… called it "…"`: people agreed on another word than yours. "Is it the
meaning here?": the table knows your Hebrew word by other English; look whether it is the same thing.

A line "the word also names" lists what a reader may wrongly see. A row with nothing, or with little: look again with a plainer
word, a synonym or the thing the word is known by.

Do not take a card that was set aside unless you see that the filter was wrong. The filter goes by names, and you see the picture:
it can also have let through a card of another meaning. Your eye decides, in both directions.

## 3. Group by idea, then vote

In each row put together the cards that show **the same idea**, however differently drawn: "a tall person beside a short one" is
one group, in colour or as a stick figure. Name the group by what is seen, plainly, in the user's language. An ingredient joins
the group whose picture has it. How wide is one idea? If one drawing could stand for all the cards of the group, it is one: a kitchen
timer with a dial and one with digits are both "a kitchen timer"; a clock on the wall is another. To `leave` go cards of another meaning and noise. Write `<scratch>/choices.json`:

```json
{
  "rows": {
    "1": { "groups": { "מאזניים שצד אחד יורד": [1, 2], "משקולת": [3] }, "part": [3], "leave": [4] }
  },
  "draw": { "כבד": "מאזניים, הצד עם הכדור הגדול למטה" }
}
```

```bash
python3 <skill>/scripts/pictures.py vote <scratch>/round.json <scratch>/choices.json <scratch>/result.png
```

It adds the weights, one vote for each collection in a group (ten drawings by one hand are one opinion), and says who won and on
what the choice stands. Every card has to be placed, so that none is passed over; only those set aside may be left out. In `part` go the tested cards that are
only an ingredient of the group's picture (they still vote). A tie stops the vote until you `take` one and say `why`: prefer what is
plainest at the size of an icon and is read as no other word of this screen.

| It says | It means |
|---|---|
| tested on people | people really read this idea as the word: the strongest there is |
| only a part was tested | a spoon was tested, not the hand that stirs with it: a good sign, no proof |
| N professional sources agree | different hands drew the same idea, and nobody was asked |
| a habit of screens | users of apps know it; no research behind it |
| weak | little stands behind it: keep the word beside the picture |

## 4. Decide

Take the winner. Three reasons only to take another group; then write `"take": "the group's name", "why": "…"` in its row and vote
again, so that the result shows what was really chosen and that it did not win:

- the winner is read as **another word of this screen**: two words may not share a picture;
- it shows another sense than the one meant here;
- it cannot show a part of the phrase, or not at the size of an icon (a stud on a whole ear is a dot).

For `draw`, write one sentence on what is **seen**, without the word itself, built from what the winners have in common. The winners
of the parts are joined into one picture; when both parts are weak, the whole is weak:

- **All the parts of the phrase are seen**, not only the main one. A bag at the side is a bag on a body.
- **The thing itself, whole, large, from the side most of the winners show it.** Nothing in the picture that is not the word or
  its explanation: people name what they see first.
- **At most one explaining element, and only one the sheet shows people use**: a part of the body with an arrow to it, a quality
  beside its opposite (thin beside thick), an act by the hand or person doing it, a measure by its ruler.
- **Qualities and acts are hard** (on average 21% and 22% understood, against 44% for things), and nobody asked Hebrew speakers about them: the numbers there are from Spain and the USA. When the vote says weak, say that
  the word itself has to stay beside the picture, rather than promise that it is clear.

## 5. Check it blind

When there is a picture (drawn, generated or taken), show it small and **without its word** to somebody who was not told: a fresh
agent, or better, people. Ask only: "what does this show, in one or two words?" If the answer is not the word, the picture is
wrong however pretty it is. Go back to the second group, or change the explaining element. An agent is not a person: call what
it passed "checked by an agent", never "tested on people".

## 6. Report

A person who would rather look a word up alone has the same table as a page: https://bengueta.github.io/Core-Pages/photo-select/

Show the user `result.png` and a line for each word: the picture chosen, the votes, on what it stands, and what is weak. Do not
hide a weak one between the good, and do not call "research" what is only agreement or habit.

The pictures of the sources are to **learn from**: which thing, from which side, with what beside it. Draw your own. Most of them
may not be copied into a product (licences in `references/sources.md`; read it when asked where a choice comes from, when a source
could not be had, or before using any picture itself).
