# The look of the emoji

**The style is approved by the user** (31.12): "האימוג׳י מעולים… הסגנון טוב". The twelve in `svg/` hold it: the light, the shine, the
folds, the colours, the size of the shapes. Every new one looks like one of their family.

## The first law: the word

**A person who sees the picture says the word, at once.** That comes before beauty. In the user's words, what went wrong in the
first set:

- "בגבות עדינות הוא צייר גם עיניים": soft brows had eyes under them. Brows are brows: nothing beside them that the eye goes to first.
- "גרביונים נראה כמו מכנס": the tights looked like trousers. What makes them not trousers has to be the loudest thing in the picture.
- "עגיל נקודה הוא השקיע יותר על האוזן מאשר על העגיל": the ear was the picture and the earring a dot. The word is the hero: the
  largest, the brightest, the most worked on. What only says where it belongs is small, plain and pale, or is not there.

So, before drawing, in one sentence each (a few seconds, no more):

1. **What word would they say?** Not the family ("clothes", "ear"), the word.
2. **What is its nearest neighbour, and what tells the two apart?** That one difference is drawn large.
3. **What can be left out?** Everything that is not the word and that the word is understood without.

What mended the second set, for the next ones like them: a thing of the face lies on a plain pale patch of skin, with nothing else of
the face; hair at the back is seen from behind; a pair is drawn as a pair, with what makes it wearable showing (the pin of a stud); a
garment whose neighbour is trousers takes the shape of the leg and foot; what is known by how it is worn (a bag across the body) lies
on a pale empty garment.

And after: look at it small, and say the first word that comes. If it is another word, the drawing is wrong, however beautiful.

## What the user sets, and nobody draws

The line round it, the white edge, the shadow, the glow, the shine, the strength of the colours: all of it is the page's settings
(the gear, *הגדרות תצוגה*), one for all the emoji, laid by `kit.mjs`. Never draw any of these, never write a number of them anywhere. The
maker only draws the thing, of any size and anywhere in its square: the kit finds where it is, and sets it in the middle of the frame, as
large as the frame leaves room for (`fitOf`).

The settings under *חוקי ציור* there are laws for the maker (the colours, and a law of the user's own words). `brief.mjs` says them as they stand; they win over anything written here.

`style.json` holds what the user changed. Whoever starts a round (not the maker) brings it from the page's store first: the
document `emoji:mine` of the user, only what is in it, as it is (`{}`: all as usual).

## Making one

- `node lab/emoji/brief.mjs <the page's folder> <out folder> [id …]`, once for the whole round: the laws, and a picture of each
  word as it looks in the game. A glance at it, no more: it says what the thing is, not how the emoji must look.
- `svg/<id>.svg` and its word in `words.json` (a list, where a few words are one picture: the first is its name). Then `node lab/emoji/make.mjs [folder]`. Nothing else has to be told of a new one:
  the page, its settings and its list read the folder.
- `clock.mjs` round each one.
- Whoever started the round then shows the pictures, numbered and without their words, to somebody who was not told them, and asks for
  the first word that comes. Only what is named is done.

## The laws of physics, and their formulas

- A law (`lab/physics/laws/<name>`) has a sticker as any word has: `svg/law-<name>.svg`, and the law's Hebrew name in `words.json`.
- Its formula is never drawn by hand. `node lab/emoji/formulas.mjs [folder]` reads the `math` of every `law.json` there is and bakes all
  of them into `formulas.webp`, each with the law's own sticker before it; `formulas.json` says where each one is. A formula is changed in its
  `law.json`, then that one command. The design and the sizes of all of them are `LOOK` in `formula.mjs`.
