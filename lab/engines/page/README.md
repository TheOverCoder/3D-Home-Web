# The page's controls

One language for every control of every tab, read out of the data. A tab says **what** can be told (fields); how it looks,
where it stands and whether it is seen are the rules' and the user's.

## How it goes

1. **Scan** (`../base/scan.mjs` → `scanned.ts`): every file of `lab/engines` that exports an `Engine` is found when the page is
   built, and has a tab. A new engine, row, option, style, act, tag or part of a person is on the page with nothing written here.
   `scanned.test.ts` fails when the list on disk is old (`node lab/engines/base/scan.mjs` writes it).
2. **Fields** (`field.ts`): five kinds a hand can tell (`range`, `choice`, `many`, `toggle`, `colour`), and `act`, a press. An
   engine's rows become fields by themselves (`panel.ts`); a tab of its own makes them with the same few functions.
3. **Looks** (`look.ts`, no DOM): every kind can be a list, a slider or buttons. Which one: the control's own choice, else its
   part's, else the tab's, else the whole page's, else the rule of its kind. The user's order holds; what is new comes in after
   whatever it followed.
4. **Board** (`board.ts`): draws them, all as one tile (a name, a value, a step to each side), changes a tile in place, opens
   one sheet for every list (`sheet.ts`), and in the arranging mode (✎) moves, pins, hides and turns them. Which part is open
   is always buttons, so it is pressed while the page is arranged too.
   Going between parts is one block (`tabs.ts`), never buttons: under the picture, for the parts of a part, and beside a long
   list. Each word wears its sticker by itself; a part of an engine with no sticker fails `sticker.test.ts`.
5. **Jump** (`jump.ts`): the name of where you are opens every tab, and one search over every control and option of all of them,
   read out of the boards.
6. **Kept** (`prefs.ts`, `ui.ts`, `cloud.ts`): in the browser, and in the page's own store for this user, the newest of the two;
   so it comes back where the browser keeps nothing.
7. **The gear** opens two: the emoji and the laws of physics (`laws.ts`, below). **The emoji** (`emoji.ts`): how the emoji look, for all of them. Each control is a row of `lab/emoji/kit.mjs`, each emoji a drawing of
   its folder; a new one of either needs no line here. `lab/emoji/STYLE.md` has the rest.

**The laws of physics** (`laws.ts`) is read, not set: `lab/physics/laws.json`, a row a law (what goes in, what comes out, how it stands).
Whatever a row says of the code shows its lines of it; they are looked for by the build and by `laws.test.ts`, so a law whose code
changed is told by itself. A law that was built moves from `easy` to `works`, with its lines.

**The laws tried** (`physics-tab.ts`, the tab "חוקי פיזיקה"): a scene of `lab/physics/scenes` with a switch to each law that acts in it.
Once one is off the scene is shown twice at once (`showing.ts`; `Things.halves` draws the two), with all its laws and without, and what it claims is measured in both.
Nothing is listed there: which laws act is heard while the scene goes on, where each stands comes from the build (`physics.json`),
which scenes prove it from the scenes' own claims. `#physics/<law>` opens a scene that proves it, without it. Off in all the engines
is a switch of its own, told by a strip under the head of every tab; it is never kept.

**Back to the usual** (`reset.ts`) is one thing everywhere: the round arrow in the head, and one question before anything changes. It is
for the page that is open (and the heading that is open in it); the same arrow in a control's own list is for that control alone.
A tab says `resets(what, go, off)` among its items when its usual is more than its own sliders and colours; nothing else is written,
and no tab has a button of its own for it.

A tab with a control of its own: give a `Board` its `items` (or `Panel` an `own` part) made with `field.ts`. Nothing else is
written: the look, the search, the arranging and the keeping come with it.

## The rules of the look

- One tile: `--tile` high, its name small over its value, `--tap` for whatever a finger presses. Never a line that scrolls sideways.
- By itself: a number and a yes/no are sliders, a choice and a colour are lists. Of two options a press changes to the other.
- A part with many fields under headings shows one heading at a time.
- A size, a colour, a corner or a time is a token of `tokens.css`; `tokens.test.ts` fails on a raw one in `page.css`.
