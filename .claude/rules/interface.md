---
paths:
  - "src/ui/**/*"
  - "src/**/*.css"
  - "src/farm/**/*.tsx"
  - "src/home/**/*.tsx"
  - "src/fx/{reward,react}*"
  - "src/talk/FarmTalk.tsx"
  - "src/{store,settings}.ts"
  - "src/farm/{balloon,bedCards,week,icons}.ts"
  - "src/models/{goods,itemArt}.ts"
  - "src/data/credits.ts"
  - "src/talk/words.ts"
  - "src/lib/{stick,gestures}.ts"
  - "src/styles*.test.ts"
  - "lab/**/*"
  - ".claude/agents/*.md"
  - "scripts/{css-tokens,px-to-rem}.mjs"
  - "scripts/lab-*.mjs"
  - "tests/e2e/{07-phone,14-hud,22-xp,39-panels,40-safety,42-busy}.spec.ts"
  - "tests/e2e/readable.ts"
---

# Interface

## Interface (src/styles.css tokens, src/ui/art.ts, src/ui/glyphs.ts)

- The corner menu reads, top to bottom: the daily gift (while it waits), the farm news, edit, the top's view,
  settings. Its button shows both on its right-hand corners in that order: the waiting gift on the top one, the news's
  sun badge on the top one alone and on the bottom one beside the gift (the left side is the dashboard's).
- A designer's round is **one proposal a board**: "today" beside one design, never A, B, C,
  with only the few states needed to judge it, moving and working under a finger on touch-screen frames (phones upright
  and sideways, with their safe areas) over a still of the game, published in the design lab (`lab/`,
  `lab/README.md`; `npm run lab:build`, then the Artifact tool with `capabilities: {db: {}}`: seconds, no CI). It
  opens on a sandbox, the game's screen where what has a design is ringed where it opens from: the user marks it ✓ or
  ✗ with a note (pinned to a point or not), kept in the lab's database (`lab/feedback`); once a round is acted on, its
  board's `done` line moves it to the sandbox's *Done*, so what waits is only what is still to do. A ✗ brings the next
  single proposal only if the user asks for it; a ✓ is built into the game in the very next round. Every board has its kind,
  its icon there: `ui`, `film`, `3d`. A proposal may add a feature the game does not have (its `adds` line, ✦ in the
  sandbox, on sample data); its logic is written only once the user chose it. A
  panel's look is a component of its own fed with data (`LevelCard` from `levelView`; `LevelPanel` reads the farm), so
  the lab shows it as it is. Motion is Motion for React through `src/ui/motion.tsx` (`m.*`, the game's springs,
  reduced motion respected), a celebration `burst` (`src/ui/burst.ts`), form controls Radix primitives.
- Less motion is one answer, `src/ui/still.ts` (the player's setting over the device's): `lessMotion()`,
  `useLessMotion()`, `onLessMotion(f)`, `nope(el)` and `did(el)` in `motion.tsx`; in CSS what stops sits under
  `:where(:root[data-motion='less'])` and what moves only when it may under `:where(:root:not([data-motion='less']))`.
  Nothing else asks the device or uses Motion's `useReducedMotion` (`still.test.ts` reads the sources).
- Use the tokens and classes, not new colours or fonts: `.paper` sheets, `.btn` (`.soft`, `.leaf`, `.berry`,
  `.small`, `.round`) or `.primary`, `.tag` chips, `.art` pictures. Fredoka for titles/buttons, Nunito for text
  and numbers. Glyphs from `glyphs.ts` (Phosphor, bold/fill), pictures from `art.ts` (Fluent 3D) — add a file
  there rather than drawing one; credit anything new in `src/data/credits.ts`. A good of the farm is pictured by
  its model (`src/models/goods.ts`, `iconUrl` in `src/farm/icons.ts`): a new good gets a model there, and after
  changing one, save the pictures again with `node scripts/render-item-art.mjs` (dev server up).
- A value the whole interface shares has one name in `src/styles.css`'s `:root` and is written by it. The screen's
  layers (`--z-*`, the table there, bottom to top): whatever lies over the game takes one, a new layer is a row between
  its neighbours; inside a thing its own parts keep numbers up to 7. A transition's time (`--t-press` … `--t-long`, eight
  steps): every transition takes one, never a time of its own, and Motion's fades take the same from `DUR`
  (`src/ui/motionTokens.ts`); what a `@keyframes` plays keeps its own time beside it. The pill's corner (`--r-pill`).
  `src/styles.tokens.test.ts` fails on a raw one by file and line; `node scripts/css-tokens.mjs` reports what is
  written raw, `--write` puts the names in, `--same` proves a round of naming changed no stylesheet. A new kind of
  shared value is a row of its `KINDS`, tried the same way, and only where a few values cover most uses (whole
  shadows and the keyframes' times do not: they stay with their component).
- Sizes are in rem, one root size for all (`html { font-size }` in `src/styles.css`: 16 px × `--ui`): a design size
  is changed where it is written, and Settings → Screen → Interface size (`src/ui/uiSize.ts`, `UI_SIZES`: Small,
  Medium as drawn, Large, Larger) scales everything at once, a phone's only as far as leaves `MIN_SIDE` px on its
  short side. Write px and run `node scripts/px-to-rem.mjs` (`styles.units.test.ts` fails on a px length in a
  stylesheet; the conditions of `@media` and `@container` keep their px). A rule for a small phone asks the thing's
  own width in rem (`container-type: inline-size` on it, `@container (max-width: …rem)`): a screen's width in px does
  not follow the interface size, and a phone at Larger is the small phone. The touch controls keep their px sizes
  (`TouchControls.tsx` places them): a thumb is a thumb.
- The loading screen (`src/ui/Loading.tsx`; the lab's `loading-calendar`): the farm's tear-off calendar. Its marker
  round the date is the loading bar bent into three strokes, at one even pace over the time this device's last loads
  took (`src/ui/loadPace.ts`, each step's time kept; `arcFrames`: the three strokes are one clock), its speed changed
  and never its run, on the compositor (so it keeps moving while the house is built); no number; each step's picture
  ticked as it ends. Today's event comes from `src/farm/week.ts` (the week's rows, light: the page shell reads them, as
  the admin dashboard changed them on this device; off where the game is tested). The tips are slips of a pad on the browser's own scroller, torn off either way by a
  scroll-driven animation (so a swipe answers while the page is held); a returning player's first slip says how long the
  farm was left (`lightSummary`'s `savedAt`).
- Build a panel on the base: motion presets in `src/ui/motion.tsx` (`PRESS`, `SINK`, `SQUISH`, `TIP`, `POP`, `DID`,
  `NOPE`, `ARRIVE`, `REVEAL`, `DEAL`, `FLIP`, `SHIMMER`, `SHEET`), surfaces and tokens in `src/styles.css` ("the base":
  `.wood`, `.velvet` and its premium tokens, `.ribbon`, `.chip`, `.count`, `.stars`, `.shine`, `.sheet-heading`), and the
  shared pieces: `PanelSheet` (the one sheet every panel is drawn on, from the edge; `size: 'card'` for a question,
  `foot` its two buttons, `back` for pages, `onLeave` as it starts out; what opens over it carries `data-over-sheet`; Tab goes round the
  sheet (`tabTo`), and a keyboard that opened it gets its place back;
  a panel's CSS is only what is on it), the foot (`src/ui/Foot.tsx`: a card's two buttons are `Shell`'s `foot`, or
  `CardFoot` on a page of a card, never a row written by hand; a price on a button is its `price`, written "Buy · "
  then the coin and the sum, `cardFoot.test.ts`), `coinSum` (`src/ui/coinSum.ts`: every sum of coins the interface
  writes, "99,112", in words `coinWords`, "1 coin"; `Coins` writes through it, `coinSum.test.ts` fails on a number formatted by hand), `GoodPic` (a good's picture that says where it is made: use it where a good's
  picture stands outside a button), `flyGoods` (`src/ui/fly.ts`), `Shell` (a card of that sheet, its own flow inside;
  `closePanel()` in `tests/e2e/helpers.ts` closes one as a player does and waits for it to go). A
  new panel's kind is one line in `PANEL_KINDS` (`src/store.ts`): `39-panels` opens it on a phone and measures what
  can be read and pressed (`tests/e2e/readable.ts`), and that it fits: no words under another thing, cut short or
  on two lines of a button, nothing past the sheet's edge, upright, sideways and on the 320 px of design a phone at
  Larger is left with (a button meant for two lines says `data-two-lines`). What may move at the top to call asks `useCalling(id)`
  (`src/ui/calls.ts`): one at a time.
- A price in a panel is a `PriceButton` (`src/ui/PriceButton.tsx`): short of coins, or refused for another reason
  (`why`), it stays pressable, says why on itself and calls nothing (specs check `aria-disabled`, and tap with `force`);
  only what is finished (*Yours*, *Max*) is `disabled`. A short price is `<Coins short>`: a cross, never colour alone.
- A panel: picture, a few-word title, chips, at most one line of text, at most two buttons (*Cancel* first — one
  word, on every card that asks —, the action last with its price). 44 px targets (48 px hit areas on touch, grown
  round them), text ≥ 15 px (never < 13); words in amber use `--amber-ink`, a thing not open yet fades only its
  picture (`.locked`, `.off`). At the top, what loops asks `useCalling` (`src/ui/calls.ts`): one moves at a time. A good's picture where goods change hands
  or go into a machine is an `ItemPic` with its count (the round badge, 1 included), never the picture repeated.
- The top of the screen has three views (`HudMode`: everything / only the compass / clear, `<html data-hud>`):
  anything new up there must hide in the views it does not belong to (see `src/ui/Compass.css`). The dashboard
  (`src/farm/TopDash.tsx`: coins, the level's road, the silo and barn tanks, the line and the goals) keeps a gap
  between its wings where the compass's slot sits; its middle is one column (`src/ui/TopStack.tsx`): the compass, a
  toast, the level-up, the first hint and a new farm's next step each in its slot (`<TopSlot name>`), one under another; something new there
  is a slot in its place in the order, never an offset from another element. The corner has one menu (`HudMode.tsx`:
  edit or decorate, the top's view, settings) in every view, and the photo button only in the clear one. `22-xp`
  checks every box up there, with a toast and the hint, upright and sideways.
- A toast (`src/ui/toasts.ts`, drawn in `Hud.tsx`) is one of two things. `toast(…)`: about what the player just did, shown
  at once over the last. `news(…)`: it came by itself (a goal, a letter, a level of a machine), waits its turn, is said
  again when a press cut it short, and a `key` keeps only the newest of its kind. Each stays as long as its words take to
  read, its time stands still under a panel, a tap sends it away, and one live region always on the page says it.
- What floats in the world to read is a balloon (`src/farm/balloon.ts`): a slab with a tail down at what it is about,
  one crowd for all of them (unlit, its sides darker so it reads as 3D in any light), its face a canvas drawn in the
  interface's fonts (the 3D text kit cannot weigh the variable fonts) and drawn again only when what it says changes.
  A bed's card (`BedCards.tsx`, `bedCards.ts`: the beds within `CARD_NEAR`, the nearest `CARD_MOST`; the crop's own
  model turning before a ring that fills, the time left, *Ready!*, *Water me*), drawn a share of the screen's short
  side tall wherever the camera is (`cardScale`) and never over another: the nearest keeps its place, one behind it is
  raised over it, and one that would be raised into the dashboard is left out meanwhile (`liftApart`); its words are
  never under 13 px on a 360 px phone (`CARD_FACE`, held by `bedCards.test.ts`: a crop with a longer name gets a short one in
  `PLANT`), in inks darker than the panels' (the picture is graded after them); a buyer's balloon (`Visitors.tsx`: their order, and for a few seconds what they say, `src/talk/words.ts`, shown
  whether or not it was said out loud). None in the edit mode or with the top cleared. `__home.bedCards.now()` and
  `__home.talk.say(id, text)` for the specs (`08-garden`).
- Touch controls (`src/ui/TouchControls.tsx`, `src/lib/stick.ts`; as written here with the stick on the left: Settings →
  *Stick side* mirrors it all, so a place is always given through `edge`/`edgeLeft` and read from `touchLayout`): the stick
  comes to the thumb in the bottom-left area, with three buttons over it (look where you walk, walk on, turn round); the action buttons and jump are
  bottom right. Anything new there is placed by `measure`/`place`/`leftSide` in both orientations, clear of the
  others, and whatever floats over the scene keeps clear of them (`touchLayout`). The controls are taught where they
  are, once a device (`learnt` in `src/settings.ts`): a ring round the stick until it has walked, then a hand until a
  drag has turned the view; the three buttons come in once the stick has walked. `ready()` marks them learnt.
