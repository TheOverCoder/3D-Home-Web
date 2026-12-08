# Issues found

## בקצרה (עברית)

| # | מה | מה השחקן רואה | מצב |
|---|---|---|---|
| I5 | מטבעות נכתבים בשתי צורות: "99112" ו-"99,112" | מספר בלי פסיק בזרעים, רהיטים, קישוט, מנהל, סוכן רכב | פתוח: שעה |
| I6 | כפתור המחיר כתוב בשלוש צורות, וכרטיס העונה עם כפתור קטן משמאל | "Buy · 220", "Build · 30", "Buy 80" | פתוח |
| I7 | לשוניות מצוירות בשבע צורות, ופינות וסימני ✓ בכמה גדלים | חלונות שלא נראים מאותה משפחה | פתוח: רכיב אחד |
| I8 | ההגדרות ומסכי הבית עם אותיות קטנות מהכלל, ואינם נמדדים | מילים של 13 פיקסלים, מתגים נמוכים | פתוח |
| I9 | מסך בבית עדיין כותב "Placeholder…"; שמות סחורה באותיות קטנות בלוח ההזמנות | טקסט זמני | פתוח: מילים |
| I10 | קטנות: תווית נוגעת בכפתור בכרטיס הרכב, "Today" על שפת החלון לרוחב, לשונית כובעים בלי תמונה | פרטים קטנים | פתוח: דקות כל אחד |
| W1 | שגיאה "unhandled" אחת בבדיקות היחידה בעומס | כלום (רק בבדיקות) | לשים לב: לא חזרה |
| W2 | בדיקת "דלת הזכוכית" (08) נתקעה פעם אחת במצב בלי ציור | כלום (רק בבדיקות) | לשים לב: 7 הרצות ירוקות מאז |
| D2 | כ-8 בדיקות דפדפן שבודקות רק מה חלון מציג | כלום | חוב בדיקות: אפשר להעביר לבדיקות מהירות |
| D4 | 110 המתנות קבועות בבדיקות הדפדפן | כלום | רק יורד: להחליף בהדרגה |

## How to use this file

- A bug or problem found and not fixed in the same change gets an entry here, under the next free number of its
  kind: **I** a bug a player can meet, **W** something seen once and not reproduced (to watch), **D** a debt of the
  tests or CI (no player meets it).
- Each entry says: what is wrong (what a player sees, or what a test does), where (files and lines), how to see it,
  the cause where known, the fix's idea and what it changes for a player, and how to check the fix.
- Fixed: delete the entry (and its row in the table above), and add one line under *Fixed recently* with the commit.
  That list is cleared once a week of nights has stayed green after the fix.

## Open: bugs a player can meet

All six are from the interface's review of 07.12 (its rows 11 to 19; rows 1 to 10, the breakages, are fixed): nothing
here is broken, each is a place where the interface is not of one piece. Its stills were taken at 360×740.

### I5. Coins are written two ways

- "99112" in Seeds, Furniture, Decoration, the manager and the car dealer; "99,112" at the top, in the Shop and on the
  order board.
- Where: `Coins` (`src/ui/Shell.tsx`, 33 uses) writes the bare number; `toLocaleString('en-US')` is written by hand in
  8 interface files (`src/farm/shop/ShopCard.tsx`, `src/farm/orderBoard/OrdersBoard.tsx`, `src/farm/Ladder.tsx` …).
- **Fix:** format inside `Coins` and use it everywhere. A player sees every sum of coins with its comma.
- Check: a unit test that reads the sources (no `toLocaleString` in an interface file but `Shell.tsx`).

### I6. The price button is spelled three ways

- "Buy · 220", "Build · 30", "Buy 80" (no dot); the season card's one button is small and on the left, unlike every
  other card's.
- Where: `PanelSheet`'s typed `foot` is used by 2 kinds (`ComputerPanel.tsx`, `LetterCard.tsx`); `.farm-confirm` is
  written by hand 13 times, "Buy ·" 10 times in 9 files (`src/home/FurnitureShop.tsx`, `src/farm/EditPanel.tsx` …).
- **Fix:** one foot with a price (the sheet's `foot` given a price), used by every card that asks. A player sees the
  same two buttons in the same place on every card.
- Check: a unit test that reads the sources (no `farm-confirm` outside the sheet); `39-panels` for the fit.

### I7. Tabs, corners and ticks each drawn several ways

- Tabs about seven ways (order board, news, decoration shop, wardrobe, computer, saves, Settings' 38 px segments, the
  house's screens): `ob-tab`, `nw-tab`, `wardrobe-tab`, `pc-tab`, `.btn.small` pills. Boxes on paper have 7 corner
  radii and lips of 4 depths; the green "done" tick is written 6 times with other numbers (`AlbumCard.css`,
  `DailyCard.css`, `FirstSteps.css`, `LevelCard.css`, `news/NewsCard.css`, `src/ui/Film.css`). A tile's two-line
  name ("Sheaves of wheat") pushes its chips out of line with its neighbours'; the silo's names are Nunito, the seeds'
  Fredoka.
- **Fix:** a `Tabs` piece, one `.check` class, one tile (its name's two lines reserved, one font for a good's name),
  a board at a time. A player sees panels of one family; nothing works differently.
- Check: by eye at phone size (stills from `PANELS_SHOTS=1`), then `39-panels`.

### I8. Settings and the house's screens are under the reading rules, and are not measured

- Settings has 34 words at 13.5 px and switches 30 px tall; a house screen 9 words under 15 px and one at 12.5.
  They are not `PANEL_KINDS`, so `39-panels` does not open them (the edit mode and decorating are measured since
  08.12, their findings in its `DEBTS`).
- **Fix:** measure them as 39's `measureMode` does (a place each), then raise the words to 15 px and the switches to
  44. A player reads Settings as easily as any panel.
- Check: their places in `39-panels` with no debt.

### I9. Words left to write

- A house screen still says "Placeholder. Introduce yourself or your studio…"; the order board writes goods lowercase
  ("cheesecake", "lettuce"), elsewhere they are capitalised ("Lettuces").
- **Fix:** words. The screen's text is the user's to give.

### I10. Small one-offs

- The car card's "Estate office" tag touches its button; the daily gift sideways puts "Today" on the sheet's bottom
  edge; the wardrobe's *Hats* tab has no picture; grids of 3 leave a blank strip on the right (360 and sideways).
  Two rules for a small phone are still asked in px, so they do not follow Settings → Interface size
  (`src/farm/news/NewsCard.css` at 370 px, `src/ui/screens/screenModal.css` at 420 px; `39-panels` finds nothing wrong
  in the news at 350 today): as the order board's now is, ask the thing's own width in rem (`@container`).
  In the edit mode a meadow's label near the screen's edge is cut by it, and one at the top lies under the dashboard
  (`350 wide-edit-mode.png`, `844×390-edit-mode.png` of `PANELS_SHOTS=1`).
  On the smallest phones held sideways (640×360) the loading screen's name is cut to "3D H" by its column
  (`.loading-screen.wide`'s `minmax(0, 12.5rem)`, `src/ui/Loading.css`).
- **Fix:** minutes each, by eye at phone size.

## Open: to watch (seen once, not reproduced)

### W1. One "unhandled" error in the unit tests, under heavy load

- Seen once on 24.11, during `src/farm/state.prices.test.ts`, with the machine's load at 11. Not seen again in 7 runs,
  under load too.
- If it shows on CI: run again with the full output, read the message and its stack, and give it an I entry.

### W2. 08-garden's glass door, once, on the drawing-free page

- Seen once on 02.12, in one of two whole-project runs on the fast page: *the glass door opens as you come* timed out
  waiting to be outside while `W` was held. Not seen again: 4 runs of the test alone and 3 of the whole file after
  `07-phone` (its neighbour on the shared page), all green, so 08 is on the `fast` list.
- If it shows on CI (a retry marks it flaky): read the failure's error context for where the player stood (inside, at
  the door's sill, `gardenDoor.open`), and give it a D entry; if the player can stand stuck at an open door, an I.

## Open: debts of the tests and CI (no player meets them)

### D2. Browser tests that only check what a panel shows

- These open a panel in the browser to read its words and numbers; a happy-dom render of the panel's view (as
  `src/ui/PanelGuard.test.ts` does) checks the same in seconds, and the spec keeps one open-and-press:
  - 35-daily: the gift card. 174 s, on a page of its own.
  - 43-album and 44-season-road: their cards.
  - 42-busy: the busy card, with fake timers.
  - 37-first-steps: the hint's words (two tests).
  - 17-stores-orders: the seed packets.
  - 22-xp: the level card's *Next*.
- **Gain:** a few minutes off those areas' pushes and the night, and fewer places a slow page can time out.

### D4. 110 fixed waits in the browser specs

- A fixed wait (`waitForTimeout`) is too short on a slow runner and too long on a fast one: the first cause of
  flaky runs. `src/ci.test.ts` holds the count, which may only fall.
- **Fix:** replace them a spec at a time with a wait on what is awaited (`waitForFunction`, `expect.poll`), first
  those that wait for frames or real time to pass, and lower the count in `src/ci.test.ts`.

## Things to remember

- **A random player's failure is a list of moves.** The night prints the shortest moves that break a rule
  (`play.property.test.ts`, 1500 runs). Put those moves into a unit test beside the fix (as `sendBedHome(-1)` in
  `src/farm/state.decor.test.ts`), so the case stays checked on every push, not only when the dice find it again.
- **The rules checker follows the loader.** `src/farm/rules.check.ts` is what a farm must always hold. When the save
  starts keeping something new (a field, a value of a crop or a piece), its rule changes in the same commit, as the
  loader does. On 30.11, two rules were behind the game: a crop's own soak and a piece's paint.

## Fixed recently

- `4ef6c9b`, D5: 23-market's shop film read the page's `data-film` a frame of React's before it was set; it waits for
  it with the film's step. 08 and 23 passed three runs on the drawing-free page and are on the `fast` list (08's one
  time-out there is W2).
- `4ef6c9b`, the bed cards: standing at a bed its card was wider than a phone's screen, and the cards of beds in a
  row covered each other; a card is now the same height on the screen near and far (`cardScale`), and one behind
  another is raised over it, or left out where that would be in the dashboard (`liftApart`, `src/farm/bedCards.ts`).
- `b1a005c`, I4: in the house, first person, a thing behind a wall was taken as the one you look at
  (the living room's lamp from the studio); the line from the eye to it must now be clear of the house's walls
  (`clearOfWalls`, `src/lib/world.ts`): through a doorway or a window it is offered, through a wall it is not.
- `ce76237`: the bed cards' debug handle took the name `cards`, the card queue's (42-busy failed, and the specs' new
  visit silently did nothing); it is `bedCards`, and `src/lib/debug.test.ts` holds each name to one place.
- `ed8c8d4`, I1: in the house, third person offered a thing behind a wall (the living room's floor lamp from the
  studio); now third person offers, and tags, only what is in your room, and the kitchen's door lists the two rooms its
  doorway joins (`spaces`).
- `ed8c8d4`, I2: the shop's locked tool bar filled by the herd's most; now by the herd its words name (`need`).
- `ed8c8d4`, I3: a move of exactly ±0.5 % read "▲ 1%" beside a flat arrow; one constant (`STILL_PCT`), *Same* at
  the edge.
- `ed8c8d4`, D1: 23-market's *closed an hour* stood on random shoppers; a test puts the farm's dice on the page
  before it starts (`window.__homeDice`, read on a `?debug` page only).
- `ed8c8d4`, D3: `tests/e2e/times.json` was behind the trims; refreshed from push runs 46410233305 and 46418466478
  and night 46412329188.
- `07626e0`: a bed that is not there (`sendBedHome(-1)`) threw instead of being refused; two rules of the checker were
  behind the game. Found by the random player's first night, 1500 runs deep.
- `d99b24f`: a machine with goods of two kinds done and room for some said it would collect them all (its prompt now
  says what one press takes: `machineTakes`). *Back to its first spot* never put a place exactly back, and two trees
  could not go back at all.
- `9df017f`: a graphics context lost while the scene started restarted it twice, and the old canvas's loss counted as
  a new one (the night red five nights: 11-startup). A test with a page of its own ran beside a shared page taking
  350 % of a core. A click that landed as its target went made `press` wait with no limit (45-neighbours, 4 minutes).
  11-startup looked for the old loading screen's class.
