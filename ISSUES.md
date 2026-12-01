# Issues found

## בקצרה (עברית)

| # | מה | מה השחקן רואה | מצב |
|---|---|---|---|
| I1 | בבית, בגוף שלישי, הכפתור מציע דבר מעבר לקיר | "כבה את האור" של מנורה בחדר השכן | פתוח: התיקון צריך לשמור על הדלת |
| I2 | בחנות, הפס של הכלי לא תואם את המילים | "1/3 פרות" והפס ממולא רק 20% | פתוח: תיקון קטן |
| I3 | במחשב, שינוי של בדיוק חצי אחוז | כתוב "▲ 1%" והחץ אומר "ללא שינוי" | פתוח: תיקון של שורה |
| W1 | שגיאה "unhandled" אחת בבדיקות היחידה בעומס | כלום (רק בבדיקות) | לשים לב: לא חזרה |
| D1 | בדיקה ב-23 נשענת על קונים אקראיים | כלום (רק בבדיקות) | חוב בדיקות |
| D2 | כ-8 בדיקות דפדפן שבודקות רק מה חלון מציג | כלום | חוב בדיקות: אפשר להעביר לבדיקות מהירות |
| D3 | טבלת הזמנים של הבדיקות התיישנה אחרי הקיצוצים | כלום | לרענן מריצות ירוקות |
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

### I1. In the house, third person: the button offers a thing through a wall

- **What:** standing in the office at about (−6.3, −0.4), 1.3 m through the wall from the living room's floor lamp
  (its radius 1.4), third person offers *Switch the light off*. First person, looking elsewhere, offers nothing.
  The comment above `sameSpace` in `src/lib/interaction.ts` says indoors only the same room is in reach.
- **Cause:** `findActions` (`src/lib/interaction.ts`). With no view (third person), every candidate counts as looked
  at (`inCone` stays true), so `aimed` becomes the nearest thing that passes `seenFrom`. `seenFrom` lets anything
  across the house's rooms through: it exists so that a door looked at is in reach from either side.
- **Fix idea:** in third person, take `aimed` through `sameSpace` only. Give the kitchen's door (`src/scene/Door.tsx`,
  `useInteractable`, no `spaces` today) the two rooms it joins as its `spaces` (`sameSpace` accepts a room id listed
  there; the doorway's rooms are the save's shell, `src/home/shell.ts`), so it is still offered from both sides.
- **What it changes for a player:** in third person nothing behind a wall is offered; the door works from both of its
  rooms as before. First person: no change.
- **Check:** a unit test in `src/lib/interaction.test.ts` (in the office the lamp is not offered; the kitchen's door is
  offered from both its rooms; red on today's code), then `node scripts/affected-specs.mjs --files
  src/lib/interaction.ts src/scene/Door.tsx --run` (02-interactions, 25-button among them).

### I2. The shop's tool bar fills by the herd's most, its words by the herd the tool needs

- **What:** on an animal's card in the farm shop, while the tool is locked, its words say *1/3 cows* (the herd the
  tool waits for: `fullHerd`) but the bar under it fills 1 of 5 (20 %, the most cows a farm may have), and its
  screen-reader maximum is 5.
- **Where:** `src/farm/shop/ShopCard.tsx` (the `shop-bar`: `herd.n / herd.most`, `aria-valuemax={herd.most}`) against
  `src/farm/shop/view.ts` (the tool's `why`: `Math.min(n, fullHerd(kind))/fullHerd(kind)`).
- **Fix idea:** the view gives the tool the herd it needs (`need: fullHerd(kind)`); the bar fills `min(n, need) / need`
  with that as its maximum.
- **What it changes for a player:** the bar matches its words, and is full exactly when the tool can be bought.
- **Check:** `src/farm/shop/view.test.ts` (the `need`), and the spec of the shop's card that `affected-specs` names.

### I3. The computer says "▲ 1%" for a move its arrow calls flat

- **What:** a price moved by exactly ±0.5 % is written "▲ 1%" (or "▼ 1%") while the trend beside it is flat.
- **Where:** `src/farm/computer/words.ts:31` (`moveText`: *Same* only below `STILL_PCT`, `<`) against
  `src/farm/computer/marketView.ts` (`STILL`, its own 0.5: flat unless above it, `>`).
- **Fix idea:** one constant (`marketView` takes `STILL_PCT`) and the same edge: `moveText` says *Same* at
  `<= STILL_PCT`.
- **What it changes for a player:** at exactly half a percent the words say *Same*, as the arrow does. Seldom seen.
- **Check:** `src/farm/computer/words.test.ts` at exactly ±0.5.

## Open: to watch (seen once, not reproduced)

### W1. One "unhandled" error in the unit tests, under heavy load

- Seen once on 24.11, during `src/farm/state.prices.test.ts`, with the machine's load at 11. Not seen again in 7 runs,
  under load too.
- If it shows on CI: run again with the full output, read the message and its stack, and give it an I entry.

## Open: debts of the tests and CI (no player meets them)

### D1. 23-market's last test stands on random shoppers

- **What:** *closed an hour with the shelves stocked* expects every unit sold in the hour away. Shoppers choose at
  random, and the farm's dice cannot be set before the reload, because the time away runs as the page starts. It passes in
  practice (an hour brings about 24 shoppers for the units on the shelves), but it stands on random draws, which
  CLAUDE.md does not allow.
- **Fix idea:** let a test set the farm's dice before the farm starts (an init script setting a value the farm's dice
  read at start), then `setRandom(() => 0)` as 23's other shopper tests do (always yes).
- **Check:** 23-market five times in a row (`--repeat-each 5 -g "closed an hour"`).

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

### D3. The specs' time table is behind

- `tests/e2e/times.json` holds each spec's seconds on CI, read to deal the files into shards and to count a push's
  shards. On 30.11, 09, 10, 11, 22, 23, 24, 29, 31 and 34 lost tests (shorter now), and the table still has their
  old times.
- **Fix:** take the times from the job summaries of two green runs (`tests/e2e/fileTimes.ts` prints them) into
  the table. Only the shards' balance changes.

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

- `07626e0`: a bed that is not there (`sendBedHome(-1)`) threw instead of being refused; two rules of the checker were
  behind the game. Found by the random player's first night, 1500 runs deep.
- `d99b24f`: a machine with goods of two kinds done and room for some said it would collect them all (its prompt now
  says what one press takes: `machineTakes`). *Back to its first spot* never put a place exactly back, and two trees
  could not go back at all.
- `9df017f`: a graphics context lost while the scene started restarted it twice, and the old canvas's loss counted as
  a new one (the night red five nights: 11-startup). A test with a page of its own ran beside a shared page taking
  350 % of a core. A click that landed as its target went made `press` wait with no limit (45-neighbours, 4 minutes).
  11-startup looked for the old loading screen's class.
