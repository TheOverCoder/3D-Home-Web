# Issues found

## בקצרה (עברית)

| # | מה | מה השחקן רואה | מצב |
|---|---|---|---|
| I7 | לשוניות מצוירות בשבע צורות, ופינות וסימני ✓ בכמה גדלים | חלונות שלא נראים מאותה משפחה | פתוח: רכיב אחד |
| I9 | מסך בבית עדיין כותב "Placeholder…" | טקסט זמני | פתוח: המילים של המשתמש |
| I18 | ההזמנה הראשונה של חווה חדשה חוזרת ללוח בכל טעינה, גם אחרי שסירבו לה, כל עוד לא נשלחה הזמנה | הזמנה שסירבו לה מופיעה שוב אחרי רענון | פתוח: החלטה (סימן בשמירה) |
| I20 | במסך הפתיחה, בטלפון קטן לרוחב, השם "3D Home" נוגע בקצה השמאלי או נחתך בו | השם חתוך מעט משמאל | פתוח: טיוטת תיקון קיימת |
| I21 | חפץ בבית שנופל שטוח על הרצפה כמעט לא משמיע מכה | ספל שנופל בשקט | פתוח: נמצא בחישוב, עוד לא נבדק באוזן בדפדפן |
| W33 | במעבדת הפיזיקה (לא במשחק): כששני קצוות ארוכים מצטלבים, המגע מורגש מאוחר והחפצים נזרקים | נדיר: 105 מתוך 16,000 התנגשויות אקראיות | פתוח: נפתר בניסוי (0 מתוך 64,000), עוד לא במנוע. הסדר ב־`lab/physics/plan.md` |
| W32 | בדף המנועים (לא במשחק): כתמים קטנים בחלוק, וקו מצח דומה בתסרוקות פזורות | דמויות נראות קצת דומות מקרוב | פתוח: קטן |
| W30 | בדף המנועים (לא במשחק): בתמונות הקטנות של השרשרת ושל הגרביונים לא רואים את הדבר עצמו | תמונה שלא מראה מה בוחרים | פתוח: קטן |
| I10 | קטנות: רשת של שלושה משאירה פס ריק מימין, ומסך הבית בטלפון לרוחב מסודר כמו במחשב | פרטים קטנים | פתוח: החלטות של סידור |
| D9 | מבט אחד מהרחוב חזרה על החווה המלאה, בטלפון לרוחב, עובר את תקציב המשולשים (כ-264 אלף מתוך 250 אלף). גם מבט החצר מעל החווה רשום מעל התקציב | כלום (חוב רשום) | פתוח: עותקים קלים יותר מרחוק |
| W20 | האנשים ברחוב ובפארק: היום שלהם נכתב ברקע, ועם פתיחת המשחק בשעה מאוחרת הם מופיעים רק אחרי כמה שניות; הזוג נחשב לאדם אחד, אז מי שעובר לידם עובר קרוב מדי | הרחוב ריק לכמה שניות אחרי טעינה; מקרוב, כתף נוגעת בכתף | לשים לב: למדוד בטלפון חלש |
| W21 | שכן שמבקר בחווה עובר דרך החיות החופשיות, הקונים שהולכים והשחקן; בחלק מהימים אחד מהחמישה לא מוצא מקום ולא בא | מקרוב רואים אדם עובר דרך חיה | לשים לב |
| W12 | מצלמת העריכה יכולה לזוז מעל הפארק, ולא נמדדה שם | כלום | לשים לב |
| W11 | מעבר לשערים: מי ששתל רחוק חייב ללכת לשם כדי לפנות מקום; חומרי בנייה שזוכים בהם במדבר לא נספרים במטרות | אולי מרגיש תקוע | לשים לב |
| W9 | בדיקת התיבות (49) עוד לא ברשימה המהירה; השחקן המדומה לא קונה את מפת האוצר ולא את שדרוגי הסופר המאוחרים | כלום (רק בבדיקות ובסימולציה) | לשים לב |
| W14 | במנוע הבניינים (בדף הניסיון, לא במשחק): צירוף אחד מ-1,500 של חנות משאיר את הגב של שני תריסים פתוח, אל הקיר | כלום: זה עוד לא במשחק | לתקן לפני שבניינים מהמנוע נכנסים למשחק |
| W16 | במנוע התנועה (בדף הניסיון, לא במשחק): בכמה פעולות מהירות או בכריעה (הרמה מהרצפה, עישוב, רשת, גרזן) הזרוע עדיין נלחצת כמה סנטימטרים אל הברך או הגוף | אפשר לראות מקרוב, בדף הניסיון | לתקן לפני שהמנוע נכנס למשחק |
| W17 | במנוע התנועה (בדף הניסיון, לא במשחק): גוף אחד ממאה (ילד בן שבע שקם ממושב גבוה) מיישר ברך בבת אחת | קפיצה קטנה, מקרוב | לתקן לפני שהמנוע נכנס למשחק |
| W18 | במנועים (בדף הניסיון, לא במשחק): לידית של כלי ולפרי של צמח אין חומר משלהם, אז הם מתיישנים כמו קש או כמו עלה | כלום | פתוח, קטן |
| W19 | במנוע המקומות (בדף הניסיון, לא במשחק): במעט טירות וכפרי אגדה אין מקום לכוורות או ללוח, והדף עובר למספר הבא | כלום | פתוח, קטן |
| W25 | במנוע החיים (בדף הניסיון, לא במשחק): שניים שנושאים ספסל החזיקו אותו, בשני עולמות מתוך 160, סנטימטר או שניים רחוק מדי | כלום: זה עוד לא במשחק | לשים לב: לא חזר ב-160 עולמות |
| W26 | במנוע החיים (בדף הניסיון, לא במשחק): מי שנכנס לתא שירותים נעלם מאחורי הדלת בלי שיד נוגעת בידית | כלום: זה עוד לא במשחק | פתוח |
| W27 | במנוע הבגדים (בדף הניסיון, לא במשחק): בכמה זוגות בגדים בודדים בד מציץ דרך בד (גרב מעל מכנס צר, שמלה מתחת לבלייזר) | כלום: זה עוד לא במשחק | פתוח: קטן |
| W28 | במנוע החיים (בדף הניסיון, לא במשחק): מי שמחכה לשירותים מוותר לפעמים אף שהם פנויים, וזוג שהולך יד ביד נעצר לפעמים רחוק מדי מהמקום | כלום: זה עוד לא במשחק | פתוח: 2 מקומות מתוך 200 |
| W29 | במנוע התנועה (בדף הניסיון, לא במשחק): על אנשים אקראיים, 251 מתוך 6,316 הדגמות (4%) עם בעיה: חפץ נכנס לראש או לפה בעקום, זרוע נלחצת אל הגוף. על ארבעת הגופים של הבדיקות אין אף אחת | רואים בסימולטור שבדף הניסיון | פתוח: לתקן לפני שהמנוע נכנס למשחק |
| W1 | שגיאה "unhandled" אחת בבדיקות היחידה בעומס | כלום (רק בבדיקות) | לשים לב: לא חזרה |
| W2 | בדיקת "דלת הזכוכית" (08) נתקעה פעם אחת במצב בלי ציור; ובדיקת הטרקטור (17) נתקעה פעמיים, במחשב הבדיקות בלבד, כשרצו לידה בדיקות אחרות | כלום (רק בבדיקות) | לשים לב: לבד עברה 6 מתוך 6, וב-GitHub ירוק |
| W3 | בדיקת "ערוגה חדשה" (08) חיכתה פעם אחת לאפקטים שלא נטענו, כששני דפדפנים רצו יחד | כלום (רק בבדיקות) | לשים לב: ירוקה פעמיים לבד |
| B1 | השחקן היומי עולה רמות לאט יותר בימים 2 עד 4 (רמה 12 ביום 4, קודם 14), כי *Make room* כבר לא נותן XP | בוקר וצהריים בלי דבר חדש לפתוח | פתוח: התחנות החדשות נפתחות מרמה 16 ולא סוגרות; נמדד שגם ברמות 11 עד 13 דלפק הסלטים לא סוגר |
| B2 | בסימולציה: לילות קצרים מדי בשני זרעים (12 ו-19 דקות, היעד 20 עד 40), והשחקן המדומה שותל יותר מדי חסה | כלום ישירות (כיוון מספרים) | לכוון עם הסימולציה אחרי המכונות |
| B4 | השחקן המדומה חוסך ומתכנן עכשיו, ומכין את השרשראות העמוקות. נשאר: עוגת הקציר וכמה עבודות של שעה כמעט לא נעשות אצלו | כלום ישירות (המספרים של הרמות הגבוהות פחות אמינים) | להוסיף לילות לטבלה של הרמות הגבוהות |
| B5 | שתי המטרות החדשות (סלטים, חמוצים) נבנו ולא נכנסו: הן הורידו את ההכנסה ברמות 28 עד 30 מתחת לגבול | אין מטרות לתחנות החדשות | אחרי B4: להחזיר מהטלאי השמור (נוסה שוב ב-15.12 עם נוסחת התמחור: שוב מתחת לגבול) |
| B6 | ללבנדר אין אף מתכון; מלון, פטל ותפוז מחכים למתכון הראשון 19 עד 22 רמות | מגדלים ואפשר רק למכור | פתוח בחלקו: חמנייה, תפוח אדמה ותירס קיבלו מתכונים (24.12); נשאר מתכון מוקדם אחד לכל אחד מהארבעה |
| D6 | מנוע הפיזיקה נעצר לתמיד אם מפה יוצאת והבאה נכנסת צעד אחריה; מוחזק בשני "עוגנים" שנשארים תמיד | כלום (הוחזק) | לנסות גרסה חדשה של המנוע ולהוציא את העוגנים |
| D7 | מפת המסלול לא נספרת בבדיקת התקציב (05) ולא בבדיקת המבטים (16), רק בבדיקת הנהיגה; והבדיקה עוד לא ברשימה המהירה | כלום | להוסיף מבט ותנוחה; שלוש ריצות ירוקות לרשימה המהירה |
| W6 | בשוק נכנס לחצי שנייה קונה שמיני, מעל המקסימום של שבעה (בשלושה זרעים בבדיקה) | כלום | לא לתקן: עצירת קונה בדלת תיראה גרוע יותר |
| W8 | נמדד טלפון חזק אחד ארבע פעמים (22 ו-23.12): 43 עד 60 פריימים בכל איכות, בלי תקיעות של שנייה. הבדיקה עצמה טעתה בשני דברים ותוקנה (גרסה 4). לא ידוע: מה עוצר אותו מ-60 קבוע, וטלפונים חלשים | לפעמים פחות מ-60 כשמביטים על כל החווה | פתוח: מדידה אחת עם `?check` בגרסה 4 (עד שלוש דקות) |
| D2 | כ-8 בדיקות דפדפן שבודקות רק מה חלון מציג | כלום | חוב בדיקות: אפשר להעביר לבדיקות מהירות |
| D4 | 82 המתנות קבועות בבדיקות הדפדפן | כלום | רק יורד: להחליף בהדרגה |

## How to use this file

- A bug or problem found and not fixed in the same change gets an entry here, under the next free number of its
  kind: **I** a bug a player can meet, **W** something seen once and not reproduced (to watch), **D** a debt of the
  tests or CI (no player meets it).
- Each entry says: what is wrong (what a player sees, or what a test does), where (files and lines), how to see it,
  the cause where known, the fix's idea and what it changes for a player, and how to check the fix.
- Fixed: delete the entry (and its row in the table above), and add one line under *Fixed recently* with the commit.
  That list keeps about the last two weeks; older lines go (git keeps them).
- A number is used once: never give a fixed entry's number to a new one.

## Open: bugs a player can meet

All are from the interface's review of 07.12 (its rows 11 to 19; rows 1 to 10, the breakages, are fixed): nothing
here is broken, each is a place where the interface is not of one piece. Its stills were taken at 360×740.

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

### I9. Words left to write

- A house screen still says "Placeholder. Introduce yourself or your studio…". The screen's text is the user's to give.

### I10. Small one-offs

- Grids of 3 leave a blank strip on the right (360 and sideways).
- A phone held sideways gets a house screen's computer layout (its phone rule asks `max-width: 760px`,
  `src/ui/screens/screenModal.css`), so a section reads through a window about 190 px tall: nothing is cut or covered,
  and changing it is a layout decision.
- In the edit mode on a phone held upright a side meadow's label is cut by the screen's edge, as the meadow is: moved in
  from both sides, the three northern ones lay over one another (tried 23.12). Panning shows it whole.
- The design lab's sample news (`lab/boards/news/data.ts`) has no delivery day row: the lab only.

### I18. A new farm's starter order comes back at every load, declined or not

- `starterOrderIn` (`src/farm/state/orders.ts`, called for every load in `src/farm/state/save.ts`) is meant to give the
  starter order *once*, to a save from before it. It asks only whether the farm is on its first steps, has sent no
  order and does not have it: so a player who declines it finds it again after each reload, in the first place, in
  place of the wait or of an order with nothing put in.
- See it: a new farm, decline the first order, reload. Found by the random player's reload
  (`FC_SEED=1 FC_RUNS=250 npx vitest run src/farm/play.property.test.ts`: `orders.0.wait 600` became the starter order);
  `changedByReload` (`src/farm/rules.check.ts`) leaves such a farm's board out since.
- **Fix:** a mark in the save that it was given (a new farm starts with it), and only a save without the mark gets it.
  A player's declined order then stays declined. Whether the first steps want it back is a choice of the game's.
- Check: take the exception out of `changedByReload`, then the line above.

### I20. The opening screen's name is cut on a small phone held sideways

- `src/ui/Intro.css`: in the sideways layout the name "3D Home" keeps its size while its column narrows beside the card. Measured: its left edge is at
  -16 px on a 640 px wide screen and at -2 px on 667.
- See it: the opening screen at 640×360.
- **Fix:** the name's size and its column follow the screen's width there (`min()` with `vw`). Nothing else on the screen moves.
- Check: a step in `11-startup` that measures the name's box at 568, 640, 667 and 844 px wide: on the screen, and clear of the card.

### I21. A thing dropped flat in the house hardly knocks

`src/scene/Pickups.tsx`, `onCollisionEnter` reads the body's `linvel()`. The event comes after the physics step, when the blow
has already stopped the body: with the installed Rapier in Node and the file's mug values, a drop of 0.4 / 1.2 / 2.4 m falls at
2.8 / 4.6 / 6.2 m/s and is read as 0.10 / 0.19 / 0.30, all under the 0.35 below which nothing is heard. Not listened to in the
browser yet. The idea: keep the speed of the step before (`useBeforePhysicsStep`, as in `src/scene/Player.tsx`). A player would
hear drops that are silent today, so their loudness is to be heard once before it goes out. To check: drop a mug from the table.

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

### W3. 08-garden's new bed, once, waiting for the effects under load

- Seen once on 08.12, on the fast page, while another browser (an agent's own specs) drew on the same four cores:
  *a staked-out bed carries a price tag* timed out at `fxReady` (60 s) with the build card open:
  `__home.fx.stats.loaded` stayed false. The test before it turns motion down and up again (`emulateMedia`), which
  takes the effects' engine down and loads it again (`src/fx/FarmFx.tsx`: an idle callback, the chunk, `createFx`).
  Green twice since on a quiet machine: the file with the five specs beside it, and after `03-settings` as in the
  run that failed.
- If it shows on CI: the engine did not come back after motion was turned up. Read whether `<html data-motion>` was
  still `less` (the device's change not heard) or `createFx` threw (its `catch` says nothing), and give it a D or I.

### W6. More shoppers inside the market than its most, for half a second

- Seen on 14.12 with seeds 5, 8 and 10 in the setting of `src/farm/state.market.test.ts`: `MOST_INSIDE = 7` is
  passed for 0.25 to 0.5 s as one shopper comes in while another is on the way out. No test fails on it.
- If it matters (an eighth shopper drawn): the door counts the one leaving until they are out; a unit test on those
  seeds.

### W8. The graphics' speed on real phones: one strong phone read, the weak ones not

- **Read on 22.12, one phone, twice** (a 2025 flagship: Adreno 830, 384×693 at 2.81, Chrome). The first (`8YFDW5`):
  the usual frame a 60 Hz screen's own on every preset, but stalls of 1.5 to 4.5 s as the light or a switch changed. The
  second (`KELJKN`), after the shaders ahead were compiled as their frames draw them: 52 to 59 frames a second
  everywhere, night falling 97 ms (1452 before), to Fast 213 ms (2049), shadows off 1099 ms (4535), on 71 ms. The
  last of them is fixed since (*Fixed recently*: the switch waits for its shaders): 773 ms in the third.
- **The third (23.12, `MCJARC`), after more came into the farm:** more room (×3 at 51 to 55 frames), but two stalls of a
  second again, 1279 ms as the farm was filled and 1028 ms to Fast (62 shaders). The gentle compile judged the device by
  one frame, the change's own long one, took the phone for a slow one and handed it the whole set at once; it now
  judges by the shortest of a few and rests between long ones (`frameNow`, `compileGently`), and the check waits until
  the shaders ahead are made before it reads (its version 3, which also says the loading's parts and each step's making).
- **The fourth (23.12, `4EHCWG`), after that:** the stalls of a second are gone (326 ms at the longest, to Best; 180 to
  Fast; the switch of the shadows 232). Steady: 60 and 47 frames on Best by day and at night, 45 and 49 on Balanced, 54
  and 43 on Fast; warmed up, 46 on Best by day (77 % of its first). Fast is no quicker than Best, so what is drawn a
  pixel is not what holds it.
- **The check read two things wrong until its version 4** (so the room and the triangles of the first four are not to be
  used, nor the "570 draws at sixty frames" once written here from them): each rung of the room left was read for one
  second, a quarter of the sweep, which looks past the farm (about 90 draws there, 280 over the farm), so the scene
  drawn twice came out *faster* than once; and the triangles were counted into a picture four pixels tall, where
  everything is drawn as if it were far off (61,000 said, about 150,000 drawn: `src/debug/countingTarget.ts`; the
  budget, `05`, counts at the real size and was right).
- **Not known: what holds that phone under sixty.** The game's own work in a frame did not grow between the second check's
  build and the fourth's (measured on one computer on the drawing-free context: about 6 ms a frame in both). Version 4
  says it: `work`, the game's own time in a frame, beside the frame's. Near the frame's time: fewer draws and less
  script; well under it: the graphics card or its clock (a phone lowers it when warm or lightly loaded). Version 5
  names who spends that time (`Heaviest`: the five heaviest of the crowds by name, the physics' step and the render).
- **Still not known:** any mid or weak phone. Auto sheds sharpness first, then a tier
  (`QualityGovernor`, `src/scene/Experience.tsx`), and a first visit starts where the WebGPU adapter says
  (`src/lib/gpuProbe.ts`).
- **To see:** on a phone, open the game with `?check` and wait up to three minutes (`src/debug/checkRun.ts`, its fifth
  version: each preset by day and at night, the stall and the shaders each change compiled, the steady frames, the
  room left (the scene drawn two to four times over a frame), the loading, the screen's rate, the device warming,
  the memory; a hidden page waits and reads again; *Copy result*, or sent by itself with `&send=`). If Balanced holds
  under 50 on a mid phone: lower `MOBILE.pixels.medium` or its `smooth` to `'fxaa'` (`src/lib/profile.ts`); the
  picture softens a little, nothing in play changes. If a strong phone has room ×3 and more on Best: its sharpness
  may go above 2 (`MOBILE.dpr.high`, `pixels.high`).

### W9. The chests and the shop's late upgrades, where the tests do not reach yet

- `49-chests` is not on the `fast` list: three of its tests read no pixel but live in one file with the phone test, which
  can take pictures (`src/ci.test.ts` keeps such a file off the list; `46-drive` the same): split the pictures out first.
- The simulated player never buys the treasure map (2,500 is never its cheapest buy) nor the shop's late upgrades,
  so `PACE` does not cover a farm with two to four chests or a shop with them. Measured once each: four chests from
  level 1 (54 chests in 655 minutes, inside the dice's noise), and `SIM_SHOP=on` (a player who saves for the shop:
  income at levels 28 to 30 from 156 to 212 coins a minute; the assistant, 8,000 at level 28, was not reached).
- The estate panel's hint of where a chest hides is a second line of text on its card (the panel rule asks one);
  `39-panels` finds nothing wrong with it. A ladder is shut until a level in two ways now: the shop's by `level` on
  its row, the treasure map's by its steps in `UNLOCKS`.

### W11. The wilds: two small things of the review of 22.12

- With twelve glades planted far off (`WILDS.spots`), the only way to free one is to walk there: a player who planted
  a kilometre out may feel stuck. If it is said in play: *Leave it* on the bag's card, a row a glade.
- Building materials won in the desert are not counted in `farm.got` (the treasure chests' are not either; the
  village's are): no goal counts them today.

### W14. The buildings engine: a rare mix that is not whole (the lab, not the game)

`lab/engines/buildings`: of some 1,500 mixes that a hand can reach, seed 30012 (a shop with plank shutters by narrow windows)
has two shutter boards whose open backs the checker does not find covered; nothing of it is seen. See it with `trial` over
that seed (`any mix`). A model checker would refuse it in the game, so mend it before a building of the engine goes in.

### W16. The motion engine: a few hard acts still press an arm into a leg (the lab, not the game)

`lab/engines/motion/apart.test.ts`: over all acts and four bodies an arm goes in no more than 3 cm (flesh gives way, a sleeve is
thick). Slowed or hurried by a strong temper (`ENDS` there) other moments of a crouch are seen: what is put down goes 3.5 to 7 cm into
a leg, planting 4.1. The idea: the act's own path goes round the knee (its key poses), not a stronger push; for the things put down,
the way from the chest to the ground and back (`put-…` in `motion/acts/carry.ts`; two tries mended one thing and spoiled another).
To check: take the act off `ENDS`. And in the recorded press-up the toes turn on the ground by up to 2.6 cm (`engine.test.ts`, every act).

### W17. The motion engine: one body in a hundred snaps a knee straight (the lab, not the game)

`WIDE=100 npx vitest run lab/engines/life/play.test.ts`: body 32 (a child of seven getting up from a seat 0.49 m high) turns its
knee 1.26 radians in a frame. It comes from the mover (`lab/engines/motion/engine.ts`, the rise from a seat higher than the shin),
not from the written day. The idea: a short body slides to the seat's edge before it rises. To check: the same command, no body.

### W18. The engines: a tool's handle and a plant's fruit have no matter of their own (the lab, not the game)

`lab/engines/tools/engine.ts` puts a tool's parts in one part with one matter, so an old broom's pole ages as straw and a net's as rope;
fruit is in the leaves' part (`lab/engines/nature/{tree,bush,vine,cactus}.ts`), so it withers as a leaf. The idea: a `handle` in `Make`
(`tools/kit.ts`) and an `extra-food` part, which cost a draw each unless parts of one material are drawn as one. To check: `wear` at 1 beside new.

### W19. The place's life step finds no room in some places (the lab, not the game)

`place.make({ …, life: true })` of a castle (48, rich) has no room for hives and a tale (48) none for a board: `worldIn` says so and the page
tries the next number. The idea: `dwell` (`lab/engines/place/engine.ts`) looks in a wider ring before it gives up. To check: 100 of each theme.

### W20. The strollers' days: written from midnight at every start, and the couple is one in the brain's eyes

The strollers live by the brain (`src/farm/life`). Two things left as they are:

- A day is always written from its own midnight (`LifeClock.begin`, `src/farm/life/clock.ts`), in a worker
  (`clockWorker.ts`), so a farm opened at eight in the evening has twenty hours to write before anybody shows: here
  1.9 s of one core on a loaded desktop (to half past ten: 0.5 s), on a weak phone several times that, the street
  empty meanwhile. The cost is the ground search's string pulling on the long straight sidewalk (`holds` in
  `src/life/ground.ts`). The fix's idea: a far end nearer than z −36, or a begin that starts everyone at the hour's
  own block; a player would see people at once. Check: `LifeClock.settle(20 * HOUR)` timed on a phone.
- The couple is one person to the brain and two bodies a third of a metre to its sides (`strollerAt`): others pass
  the pair at the brain's own distance from its middle, so a shoulder can touch a shoulder (seen only from near).
  The fix's idea: a wider body for one person in `src/life` (others' code). Check: a picture on the bridge as
  someone passes them.

### W21. A visiting neighbour is blind to what moves

A neighbour's visit (`src/farm/people/day.ts`) is life only, written on the farm as it stands still. Left as it is:

- The animals let out, the buyers as they walk and the player are not in their ground (`dayWorld.ts`): they walk
  through them (for the player they step aside, by `src/life/notice.ts`). The tractor's track and the buyers' line
  are hard ground, never crossed. The idea: the brain's own passing rule fed with where the animals are. Check: a
  picture beside a hen let out.
- Called to the line in your sight they walk out to it in the drawing (`stepOut`, `DayPeople.ts`): back along the
  way they came and straight over to the buyer, who is not drawn meanwhile (`crowdHolds`); a buyer who came in from
  the east end is met at the line, so the last metres can cross the line's own strip.
- A new farm day's visits are written at four in the morning in a new worker; with all five met and two at once,
  one of them finds no room on some days and does not come.

### W22. Weight and doors: what is left (the lab, not the game)

- A third person can walk through a bench that two carry: the writer keeps people from the two, not from what is between them
  (`haul` in `src/life/write.ts`). The idea: the pair's middle as a third body while they walk. To check: `hunt.property.test.ts` with a
  judge's rule for it.
- A pencil is held in the fist, not at the fingertips (`lab/people/engine/hold.ts`: one finger joint). The idea: a second joint for thumb and first finger.

### W31. Lifting: what lies low, and a child at a sack (the lab, not the game)

- A log, a stone and a crate lie lower than two hands come down in `lift` (`lab/engines/motion/acts/carry.ts`, `LOW`): the hands stop
  18–20 cm over them, so the simulator never gives them to lift (`lab/engines/motion/any.ts`); they only come down on people. The idea:
  a squat of its own for low things, the thighs level and the arms between the knees. To check: `judge` of ./lab/engines/sim/acts.ts with them.
- A child who pulls at a sack that is too heavy for them presses a forearm 4 cm into a leg; the simulator says so.
- Nobody falls to the ground yet: what would throw them over is not given to fall on them (`HALF` in `lab/engines/sim/acts.ts`).

### W33. Things: an edge that meets an edge is not felt (the lab, not the game)

- **What:** the law of touch is right (`d ≥ 0`), the distance `d` is not: the physics lab feels corners and rims only, and each one
  chooses its own way out. Two long edges that cross (a box over a drum's side, two rods) are felt late or not at all, and are then
  thrown apart: of 16,000 random pairs at 0.5, 1.5 and 5 m/s, 105 came out with more energy than they had (the worst 22 times), and 97
  never felt each other. In heaps of six things 5 of 200 gained energy, and things lay up to 155 mm in one another. The `lever` scene
  hides a fault of its own: its axle is on the top of a round foot, so a plank that tips is pulled 2 mm into the foot, which today's
  reckoning does not feel.
- **Where:** `meet`, `feel`, `sideOf`, `back` of `lab/physics/world.ts`; the `lever` of `lab/physics/scenes/bench.ts`.
  `lab/physics/keeps.test.ts` holds how many may (fewer than 8 of 400).
- **Fix's idea, tried beside the code on 2.1.2027:** 1. one distance for every form, `d = max over n of [n·(B − A) − hA(n) − hB(−n)]`, `h`
  being how far a form goes along a way: by Gilbert, Johnson and Keerthi when apart (each form made smaller by a skin of a tenth of its
  half side, 1 mm at most), and when deeper the least over the sides of both, the edges over edges and the way of a moment ago. 2. The
  *place* by the same sum once more with the two drawn just apart along n: the farthest place of a flat side is any of its corners, and
  taking that one was the whole cause of the last 13. 3. One way for a pair: a corner counts only if it lies that way (0.999) and is no
  deeper than the two are + 2 mm. 4. A guard after each step: over one pair a touch does no work (`W = ΣJ·(u before + u after)/2 ≤ 0`; a
  soft one may give back what its spring holds), else its push is made smaller until it does not. 5. Both arms of a push from one
  place: half of the turning that is lost in a blow (0.8% in the middle, at 1.5 m/s) is kept. 6. The lever's axle in the middle of
  the foot (`on: [0, -0.065, 0], from: [0, 0.16, 0]`). So: 0 of 64,000 pairs, 0 of 200 heaps, no deeper than 5 mm, all 185 physics
  tests. Not made fast yet: a heap takes 4 times as long. People's arms have their own reckoning (`lab/engines/motion/apart.ts`) and
  gain nothing until they are joined to it.
  Better still, and waiting for the user's word: 4 and 5 are not needed when all touches and ropes of a moment are reckoned together
  (Gauss, the least constraint): `lab/physics/offers.md`, 6.
- **Check:** the test's count comes to 0, and every scene as it is today. The order of the work: `lab/physics/plan.md`, the third wave.

### W32. People: what two reviews saw and was left (the lab, not the game)

- The robe that wraps (`wrap-robe` in `lab/people/engine/parts.ts`) shows specks of its edge's second colour on the thigh, where its
  two fronts lie over each other: person 360 of the dice, from the front. A guess, not checked: the under front comes through the upper.
- The loose hairstyles share nearly one front (`fall` in `lab/people/engine/hairs.ts`: one curve, a parting 2-3 cm off the middle in
  all), so different faces look like sisters from near. The idea: a steepness of its own for each style, and a parting in the middle
  or far to a side. It changes how kept people look. To check: sixteen heads of the dice beside each other.
- A few dark slivers in the pleats of a skirt under a long coat's hem: person 207, from the front.

### W23. Homes with rooms: what is left (the lab, not the game)

- `taste`, `fry` and `roll` still say their own heights (`lab/engines/motion/acts/work.ts`): at a stove or a table much lower or higher
  than usual the hands are off its top, and from `taste` to `stir` they jump. The idea: as `stir` and `knead`, from the edge (`atEdge`).
- Rain and snow that fall between the eye and an open room's walls are still seen before the walls (not before its floor):
  `lab/engines/place/weather.ts` hides what is in the room's box and what the eye sees before its floor.
- An open home's house costs a draw for each of its materials more, whether open or shut (town 1: 74 to 79 draws): the houses that have
  a room stand apart from the place's one mesh a material (`lab/engines/place/homes.ts`).

### W24. What is worn, at the ends of a movement (the lab, not the game)

- There are holes at the coat's cuffs (`chop-veg`, `nose-blow` on the teacher) and at its hem, and the coat tears over a raised
  thigh (`lamp-hug`, `jog-spot`, `yoga-tree`). A guess, not checked: the garments' weights (which bone moves which point; `bones` in
  `lab/people/wear.ts`, `move` in `lab/people/body.ts`), as it was with the boots' tops, which are mended. To see it: the packs' sheets,
  `node lab/engines/shoot/pack.mjs food --blind --out <png>` (and `everyday`, `funny`, `sport`). The idea: a cuff's inner edge goes with
  the wrist; the coat's skirt opens at the front over a raised thigh instead of being drawn out by it. To check: the same pictures after
  the parts are baked again (`lab/people/build.mjs`), and `lab/engines/motion/apart.test.ts`.

### W25. A carried bench a little off its ends (the lab, not the game)

- **What:** two who carry a bench had a hand 30 to 32 cm from its end where 30 is the most. The cause is not known.
- **To see:** `lab/engines/life/bear.test.ts`, "played in world": it was in worlds 137 and 162 (2 of 160, 41 to 200). On the days
  written since 3079c66 no world of those 160 is over 27 cm, so it is to watch: new rows re-roll the days.
- **Fix's idea:** the ends of the bench are 1.85 m apart for the two and each walks a way of their own; look at the gap between
  them at the moment it is most, in a bend. A player sees nothing else.
- **Check:** that test over worlds 41 to 200.

### W26. Nobody's hand is on the handle of a booth's door (the lab, not the game)

- **What:** whoever goes into a booth or a room's toilet is not seen from the door on, and no hand takes its handle. The acts are
  there (`door-in`, `door-out` in `lab/engines/packs/toilet`), and are played only at home, told and not seen.
- **To see:** the page's living world, a place with a booth: follow somebody who goes in.
- **Fix's idea:** the last second of the way in and the first of the way out are played as those acts (`lab/engines/life/play.ts`),
  with the leaf where the hand is. A player sees a door that is opened.
- **Check:** a test in `play.test.ts`: the hand is at the handle as the door goes.

### W27. Cloth through cloth, what is left after the forties (the lab, not the game)

- **What:** single pairs of garments, each on one body of the 160 looked at: a sock's edge comes out in points over a narrow
  trouser leg above clogs (4415810); a silk dress stands before a blazer's hem on one side (6323402); an end of a trouser pocket's
  thread shows under a denim jacket (7054384); a skirt's button lies on a jumper's hem (1845902); a thread or two of overalls by the
  edge of an open cardigan (1545137).
- **To see:** the engines page, `#checks/forty/1` to `/3`, the person of that seed.
- **Fix's idea:** `shaped` in `lab/people/engine/assemble.ts` presses in what is hidden or dark; it does not know which way the outer
  garment was bent. Pressing socks further brings the foot out through them (tried). Better: hold the inner corner under the outer
  garment's own surface, or, for a pair that comes again, a line in `lab/people/engine/rules.ts`.
- **Check:** the same people again, and `lab/people/engine/engine.test.ts`.

### W28. A free toilet nobody gets into, and a couple's walk that stops short (the lab, not the game)

- **What:** (a) who waits at a toilet's door gives up after 12 s while it is free, it seems because whoever came out stands at the
  sink in the way; the judge calls it `queue`, for it asks only whether the toilet is free. (b) one of a couple ends their walk
  0.74 m from the spot, more than the judge allows (`place`).
- **To see:** three days written for `townOf(2102, 'alps', 8, true)` (a: day 1 at 6.95h, day 2 at 8.51h) and
  `townOf(2199, 'today', 8, true)` (b: day 1 at 22.75h), on the rows of f8cfd79 with the `src/life/write.ts` of 59307c8. New rows
  re-roll the days.
- **Fix's idea:** (a) `queues` in `src/life/rules.ts` asks `reached`, as `leads` does; better, the wash leaves the door's way free.
  (b) not looked into. A player would see somebody walk away from an open door.
- **Check:** `faults` over places 2001 to 2200.

### W29. The motion engine: acts are whole on the tests' four bodies, and not on every random person (the lab, not the game)

Found by the page's simulator (`lab/engines/sim/acts.ts`), 31.12: people 1 to 16, each doing every act they are old enough for,
6,316 shows: 251 with a fault, though the tests' four bodies have none. What: something in the mouth aslant or far from the lips (84),
a hand or a thing in the head (73; the worst a hammer, 7 cm and more), an arm in the trunk or a leg (48), a hand not where it is
sent (36), eyes off what they watch (28), a thing off the palm (15); most on a few people (8, 7, 9, 14: 25 to 38 each), so it is
their body and their own ways together. To see: the simulator, "אנשים אקראיים", from number 8, `hammer-high`, `smoke-lean`, `tv-floor`.
The idea: find first what these people share (one of `waysIn`, or a height), for one row may mend many; then the tests' bodies get
one such person. To check: the same people again, no fault.

### W30. The engines' page: two small pictures that do not show their thing (the lab, not the game)

The pictures of `chain` and `tights` in the parts' sheet (`pictures` in `lab/people/build.mjs`): the chain lies under the shirt's
collar, the tights look like bare legs. Seen 31.12 while the emoji were drawn. The idea: a view of its own in `OWN`, with a lower
neckline for the chain and a coloured pair for the tights. To check: the sheet, made again.

### W12. The edit mode's camera over the park

- The edit mode's camera can pan over the street and the park (the ground's bounds grew); no pose of `05` measures it.

## Open: the farm's balance (the simulation)

### B1. The daily player's quiet days 2 to 4

- Since 14.12 *Make room* pays no XP (`update-v1/DECISIONS.md`, *Difficulty*), so the simulated daily player is at
  level 12 on day 4 (14 before) and its morning and noon bring nothing new: `JOURNEY.quiet` is a listed debt in
  `src/sim/journey.test.ts` (`it.fails`).
- **To see it:** `npm run sim`, the journey's table.
- **Fix's idea:** something new to buy and make at levels 11 to 14, or XP where the daily player now spends its
  time (the shelves, the manager). A player gets a new thing each visit again. Check: the debt's row leaves
  `DEBTS` and the test passes.
- **Tried on 14.12:** the salad bar and its egg salad opened at levels 11, 12 and 13 instead of 16. The debt is not
  paid (day 4 stays quiet and a second quiet pair appears), and levels 11 and 12 have no room for two more unlock
  cards. The kitchen lane's stations open from 16 on, so they do not reach these days either.

### B2. Short nights, and the simulated player's lettuce

- The night before day 7 on seed 2 is worth 12 minutes of play and before day 14 on seed 3, 19 (the band is 20 to
  40); only seed 1's days are held by a test. The simulated player also plants more lettuce than it can sell and
  fills the silo with it (`src/sim/policy.ts`), which colours every number of the full store.
- `JOURNEY.full`'s floor (5 % of the returns) stands on one roll of the dice in `src/sim/journey.test.ts`: with
  the kitchen lane seeds 2 and 3 read 0 % and 3 %, and no test holds them.
- **Fix's idea:** the policy plants for what is wanted; then the nights measured on three seeds and held.

### B4. What the simulated player still does not make

- Since 23.12 it saves for the next machine and plans each machine's queue by what the others want (`src/sim/planner.ts`,
  from level 25): it owns every station a level after it opens, and makes corn bread, club sandwiches and the rest.
- Still made at most once a run: the harvest cake (cherry jam and vinegar are bought from under it), the egg sandwich
  (an hour's bread), and the hour-long jobs that pay at night, as the late table (`SIM_LATE=on npm run sim`) plays no
  nights. The lavender's worth and the tapestry's rest on few jobs each.
- The late table on eight seeds passes the 300 s limit of `vitest.sim.config.ts` and is marked failed though whole: four
  seeds a run (`SIM_SEEDS=1,2,3,4`).
- `shopperSeq` is not set back with the farm, so a seed's numbers move a little by what ran before it in one process.
- **Fix's idea:** nights in the late table. A player notices nothing.
- In none of the 12 late farms (levels 28 to 30, seeds of the night of 24.12) are raspberry jam, marmalade, ice cream,
  the blanket or apple butter ever made.

### B5. The kitchen lane has no goals yet

- Two goals (`salads`, `pickles`: rows of `GOALS`) were built and are green in their unit tests, but they turned
  "play pays more as it goes on" red: 117.8 coins a minute over levels 28 to 30 on seed 1, under the 125.9 it needs
  (over 8 seeds: 140.2 with the goals, 155.3 without). Left out; the patch is kept outside the repository and is
  small to write again (two rows and their counts).
- Tried again on 15.12 on top of the making formula: seeds 1 to 3 give 106.5 a minute over levels 28 to 30 (146,
  154 and 55 by seed), 1.18 times levels 13 to 15 where 1.4 is needed. Left out again.
- **Fix's idea:** after B4 (the bound read over more seeds), the two rows go back in. A player gets a goal for each
  half of the lane. Check: `pace.test.ts`, `npm run sim`.

### B6. Crops with nothing to be made into

- Lavender (level 47) is in no recipe: it is only sold. Three more wait long for their first: melon (opens at 9, ice
  cream at 31), raspberry (9, fruit salad at 31) and orange (12, fruit salad at 31). The rest have one within 15 levels.
  A player who plants them early finds no machine that takes them. (Sunflowers, potatoes and corn were here too: the
  nut roaster, the baked potato and the snack maker's cornmeal took them, 24.12.)
- **Where:** `needs` in `MACHINES` (`src/farm/data.ts`) and in `src/content/*/row.ts`, the levels in `src/farm/unlocks.ts`.
  `DEAD_ENDS` (`src/farm/unlocks.test.ts`) lists the four; a new crop with no recipe fails the test there.
- **Fix's idea:** one early recipe for each, as new content (a lavender soap, a fruit ice), at levels with room for one
  more card; an existing recipe's needs never change (`recipes.kept.test.ts`). A player gets a use for what they already
  grow. Check: the row leaves `DEAD_ENDS`, `pace.test.ts`, `npm run sim`.

## Open: debts of the tests and CI (no player meets them)

### D9. The street's view back over the fullest farm is over the budget, held sideways

- "the street, back along the lane" at 1055×487 draws 261k to 263k triangles of 250,000 (one row of `DEBTS` in
  `tests/e2e/05-budget-and-fallback.spec.ts`, and `tests/README.md`), and "yard, over the farm" about 266k. The others
  were paid on 23.12: the hedge hides what is behind it and has lighter copies, the farm's boards are merged by look.
- **To see it:** `BUDGET_MEASURE=1` on 05's walk (`-g "the walk at"`).
- **Fix's idea:** from the street the farm is nearer than the haze's end (59 m), so lighter copies still. For a player:
  nothing seen changes. Check: the row falls under 237.5k and leaves the list.
- 24.12: lighter makes of the people, the crops' stalk and the grass blade: about 264k (it had risen to 285k with the new
  people). What is left there: the crops 48k, nine cars 32k (a hand-made plainer car saves little: its copies are close to
  what its look needs), the people 28k.
- What a walk measures moves by a few thousand with the buyers' looks (hats, hair) and the cars parked, both on the dice:
  a ceiling closer than 3 % to its measure fails now and then with nothing changed.

### D6. Rapier's stop at a change of map is held off, not fixed

- `@dimforge/rapier3d-compat` 0.19.2 fails inside `world.step`, and every call after it throws, when its tree of
  colliders is left with one leaf (your body), a step runs, and a collider comes in after: a map whose code is
  downloaded as it is asked for (the track), with a frame drawn meanwhile (a phone turned behind the curtain). It
  failed `07-phone` once in six runs. `WORLD_ANCHORS` (`src/data/maps.ts`, mounted in `src/scene/Maps.tsx`) keeps
  two sensors far under every map, so the tree never has one leaf.
- **To see it:** take the anchors out of the world of `src/data/maps.anchors.test.ts` (red).
- 24.12: 0.20 and 0.21 are out, but `@react-three/rapier` 2.2.0 pins 0.19.2: wait for the wrapper.
- **Fix's idea:** a later Rapier; when that test is green without the anchors, they go. A player notices nothing
  either way.

### D7. The track is counted only in its own spec

- The track's draws and triangles are held in `46-drive` (`underBudget`: the car on the grid 7 draws / 7.2k, the
  tractor with the bales 21 / 13.9k), not as a view of 05's walk nor a pose of 16; and `46-drive` (340 s) is off
  the `fast` list until it has three green runs there.
- **Fix:** a view and a pose for the track; the spec on the list after its three runs.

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

### D4. 82 fixed waits in the browser specs

- A fixed wait (`waitForTimeout`) is too short on a slow runner and too long on a fast one: the first cause of
  flaky runs. `src/ci.test.ts` holds the count, which may only fall.
- **Fix:** replace them a spec at a time with a wait on what is awaited (`waitForFunction`, `expect.poll`), first
  those that wait for frames or real time to pass, and lower the count in `src/ci.test.ts`.
- 08.12: 110 to 84. `23-market`, `22-xp`, `07-phone`, `17-stores-orders` and `37-first-steps` have none left. Their
  small waits (`frames`, `eyesAt`, `lookedRound`) are repeated in each spec: they could move to
  `tests/e2e/helpers.ts` with the next ones.

## Things to remember

- **A random player's failure is a list of moves.** The night prints the shortest moves that break a rule
  (`play.property.test.ts`, 1500 runs). Put those moves into a unit test beside the fix (as `sendBedHome(-1)` in
  `src/farm/state.decor.test.ts`), so the case stays checked on every push, not only when the dice find it again.
- **The rules checker follows the loader.** `src/farm/rules.check.ts` is what a farm must always hold. When the save
  starts keeping something new (a field, a value of a crop or a piece), its rule changes in the same commit, as the
  loader does. On 30.11, two rules were behind the game: a crop's own soak and a piece's paint.

## Fixed recently

- 02.01, the people's engine (the lab): a kerchief hid the legs (what it covers went on down past its cloth), a wide skirt came through
  a long coat and a blouse through a poncho, dungarees' straps through a coat, dark hair had white wires from far, and a shirt that is
  tucked in was drawn onto the waist. In the page: a picture of an act stayed empty while a garment was being sewn, or stood for a
  moment in the corner of the stage (`e348977`).
- 01.01, the clothes' engine (the lab): a seated skirt shivered at the seat's edge until it was put to sleep (W31). The seat is a
  solid box now, and a point in it goes out by the side it is nearest to; a test holds that none jumps (`2948af5`).
- 31.12, the tools' engine (the lab): the lifted stone and the flat stone were drawn twice their size, so the hands that lift the stone
  went inside it (`blob` adds one to its bump, and theirs began at one). Each is the size its weight says, held by a test (`700463b`).
- 31.12, the engines' page (the lab): a check that ended showed nothing where the page may keep nothing (its report was read back from the
  browser's store), and a person did not come when the tailor fell or a file was late. The report is held by the page, a silent tailor
  is replaced, and a failure says why. After a hat was ordered and left for another choice, every garment after it failed ("no part
  made-hat"): what is worn and not sewn yet is passed over. New: a simulator of acts and of days, and an "i" on every tab (65ae2a5, a6d356a).
- 30.12, of W25, the living world: after the booth something else took one before they washed their hands. Whoever lets be what must
  follow goes at that moment, not some seconds later when the way is open after all (3079c66: 0 in 63 towns, 2, 184, 231 among them).
- 30.12, W22, the living world (not seen in the game): the bench that two carry was gone as they let go of it. It is a thing of the place now
  (`World.loose`, `src/life/loose.ts`): it stands by a wall or in the shade of a tree, is sat on where it stands, and is brought home.
- 30.12, W23, the living world: after the toilet the judge asked for a wash also where nobody could come to the sink; the writer and the
  judge ask one function now (`src/life/follow.ts`, cf2ef1c).
- 30.12, of W24 (the lab): a boot's top gaped at a bent foot, for the front of its shaft went with the ankle at any height; it goes with
  the shin now (`lab/people/wear.ts`). Seen in pictures once the shoes are baked again.
- 30.12, the living world (not seen in the game): two who carry a bench took a way round that was longer than the scene may last (17 of
  1,200 towns); the judge took one who left a hug sideways for walking through the other, a centimetre too near (a red night, town 706).
- 30.12, W13: in the edit and decorate modes the notice at the top (*… it went back*) took the presses on what lay under
  it, so on a small screen a thing there could not be dragged until it was gone; a press goes through it now (`.toast.through`,
  held by `13-layout`). CI's coverage job runs the game's own tests only: with the lab's it passed its ten minutes.
- 30.12: the lab's places and people (not the game): a bench in a building and beds on a town's paving; a chair on a deck, a shutter and a
  dresser's post that hung or rose when left; a day told of what one did not do; people who worked with their backs to a tree.
- 29.12: the lab's places (not the game): in 26 of 102 of them hard things stood in each other (a cart in a bench, a well in a stall);
  what stands is now asked for before anything is put down (`place/engine.ts`).
- 27.12: the engines of the lab (not the game): cloth falls, arms go round the body and what is held, nails and sleeves; loose
  bits in the furniture, plants and buildings that random mixes found; a building's recipe that came back otherwise from its
  text; a heavy man's trousers lie on his belly (once W15, and W14's two mixes). All are held by the engines' own tests.
- 24.12: a broken save that said no chest was ever opened, and which was emptied last, loaded as it was; it says one
  now (`sanitizeChests`). Only by a save broken by hand. Found by the night's save test, seed 44044.
- 24.12: a doorway or a window moved to a place finer than a millimetre was held so and moved a hair as the save was read;
  it is held as its save holds it (`heldAlong`, `src/home/shell.ts`). No player could do it by hand. Found by the night's
  random player, seed 51051.
- 24.12: every arrival on the farm (and in a world behind the gates) left the last visit's models on the graphics card,
  about 190 shapes and 14 textures an arrival (once I19). A map going lets go of them now (`src/scene/letGo.ts`), and the
  house's garden door, wall clock and alarm clock of theirs: 772 more shapes a round of every map before, none after
  (`tests/e2e/51-soak.spec.ts`, whose two debts are paid).
- 24.12, `e550d6f`, `8bba134`, `af5b973`: the leaves of the strawberry, corn and pumpkin grew from inside their fruit, so
  most of each was under its skin (`src/models/leaves.test.ts` holds them outside now); the marks over a ripe bed were large flat cards however far
  you stood, and its gear a picture glued to the screen: both are solid things now, lit as the world is, a size that
  fits their distance, gone past 27 m; the counts at the top and in the panels stand outlined, with no dark plate.
- 24.12, `35fb844`: you from outside were a placeholder of boxes beside people of the engine; you are one of them.
- 24.12: `39-panels` was red on the counts over the goods in the line and in a store's next step (since they are
  outlined numbers with no plate, `e550d6f`): they stand 5 px out of their picture's corner by design, as the plates did,
  and the check read them as cut. It lets a count reach that far (`tests/e2e/readable.ts`).
- 24.12, `93f70d4`: each load cut the supermarket's two waits (the shop's next visit, its assistant's next round) to whole
  seconds, up to a second gone at every reload (`sanitizeMarket`, `src/farm/market.ts`; found by the random player's
  reload, `src/farm/play.property.test.ts`).
- 24.12: the night of 23.12 was red on three tests that passed on a retry, each waiting on a clock where a page drawn in
  software was slower: a drag read 150 ms after its last move (`dragShown`, 13 and 33), the tractor looked
  for in its whole model once its lighter copy draws it, or gone out of sight in one slow frame (17), and the lamps' new set of shaders not made in thirty seconds (24).
- 24.12: the first second after a change of map: what stands still is taken in as one shadow behind the curtain (D10; `settle`,
  `src/lib/sculpt/still.ts`: 163k triangles in the sun's pass → 71k from the first frame, held in `05`), and the lighter
  copies are made in a worker (`src/lib/sculpt/lodWorker.ts`): single steps of 30 to 120 ms on the page's thread for
  the three or four seconds after, gone.
- 24.12: a low step run onto threw you up half a metre, at any frame rate (W10; the float spring let go of every rise, not
  only a jump's: `src/scene/Player.tsx`, held in `48-stroll`).
- 24.12: the picture on the shop's place card says where its good is made, as every other one does (`Shell`'s `art`).
- 23.12: small things: "+1 coins" (I5; `coinWords`, `src/ui/coinSum.ts`; *Sell* and *Send* stay without the dot, which marks
  a cost); the car card's "Estate office" under *Go there* (W5); the goods' names on the order board with a capital; the
  meadows' labels under the dashboard in the edit mode (`src/ui/underTop.ts`); the plate over a shelf you stand right at
  (I14; `plateShows`); the estate agent appearing before you by the park (I15; he comes and goes by the east end then);
  the garage named on its level's card; two small-phone rules that did not follow the interface size; a damaged save's
  window over the wall screen (I11; the window goes back where it was built); a machine that works where everything is
  open is the farm's (I12).
- 23.12: from the second research (polish): *Next* named "Find 3 surprises" for hours, with no way to it, and could name the
  fruit of trees not bought (`canStart`, `src/farm/nextUp.ts`); an order given up by mistake can be taken back for ten
  seconds (I16; a buyer cannot: the next comes in eight); a thing in the edit mode moves by arrows too, not by a drag
  alone (`step`, `src/farm/edit.ts`); *Larger* is larger than *Large* on a phone (I17; `MIN_SIDE` 320); the day's gift
  waits for a pause in play; a full store no longer hides what could be started.
- 23.12: two stalls of a second on a strong phone (the check `MCJARC`, W8): one long frame no longer hands it every
  shader at once (`compileGently`, `src/lib/programsFor.ts`).
- 23.12: from the interface's research: a word that came by itself (a bean stop, a new machine level) cut off one you had
  just asked for: it waits its turn (`src/ui/toasts.ts`); "Unlocked!" was dropped once two cards had opened in a visit;
  a price you could not pay was a grey button that said nothing (`src/ui/PriceButton.tsx`).
- 23.12: in the old gates' worlds an error on every frame for a moment (the shadows of what stands still asked a crowd
  still being made for its shape): such a crowd is left alone until it has one (`src/lib/sculpt/still.ts`).
- 23.12: the oven's mouth stood pure black, by day and from afar: the solid engine was told the normals' place wrongly
  and turned the cut faces' colours below zero (`toShape`, `src/lib/sculpt/solid.ts`). The dome's clay is as it is
  painted now, too. `checks.test.ts` holds that a cut keeps the colours.
- 23.12: black patches on dark red, brown and orange goods (a pepper's foot, a jug's neck, their pictures on the shelves'
  signs): the grade took a channel below zero and the film grain takes its root (`createGradeGuard`).
- 23.12: the album said "Buy it in the edit shop" of pieces that are never sold (the season's banner, and the villagers'
  gifts); a villager's wish waiting for a good the farm cannot make yet said only "soon".
- 23.12: the farm's sun pass was half a thousand triangles under its budget (D8) and its heaviest view a thousand (D5):
  what stands still casts as one mesh (228 draws → 55, 149.5k → 64k), the hedge and the farm's boards have lighter copies.
- 23.12: the bird bath's bowl was closed over with stone, its water hidden inside (`birdbath`, `src/models/decor.ts`).
- 22.12: the wilds' rules, save and cards gone over: "full" said of a bag with room for three; a request that took an
  old one's place not told on the welcome back; the mushroom open in the computer's Market from the start; the village's
  hint with nobody asking; a glade drawn half grown on a harvest festival's day; and three smaller. `state.wilds.test.ts`.
- 22.12: buyers and shoppers appeared and vanished on the sidewalk beside whoever stood in the park or by the old gates
  (I15): they come and go by the lane's other end meanwhile, lost in the haze (`endUnseen`, `src/farm/script.ts`).
- 22.12: a map whose code does not come (no connection, or a page left open while a newer game took its files' place)
  left you behind the curtain for good. Now the code is here before anything moves (`mapCode`, `src/scene/maps.ts`), or
  you stay where you are and are told; and it is taken in at an idle moment after the start. `maps.test.ts`.
- 22.12: 300 m north of the village stood walls nobody could see: the cottages' room, there while you were not in it.
  Its walls stand only while you are in it; inside, the compass no longer points at the doors outside. `50-wilds`.
- 22.12: the drive's seams (once W7): a run no longer steps under a falling curtain, so its end can never pay another
  farm; the brake held as you leave is let go by the button itself as it goes (read in the package).
- 22.12: a crowd's model past where the haze lets anything show (less than one of the screen's 255 steps left: 59 m) is
  not drawn while the ground is behind it (`Parts.cull`, `hazeEnd`): from the park's meadow the fullest farm draws
  232k triangles upright where it drew 300k to 305k, and `27` holds that the picture is the same.
- 22.12, the night of 21.12 red: `04-physics` threw the body to x −60 as out of the farm's world, and the brook's park
  now reaches near enough for that to count as its ground, so nothing brought the body back. The test's, not the
  game's: it throws past everything there is, and the street's row of the map runs `04-physics`.
- 22.12, from the phone check's second reading: the Shadows switch showed its change before its shaders were made
  (1.1 s held on a flagship phone); now they are made first, a program at a time, and the change shows when they are
  ready (`warmAllNow`, `src/scene/Warmup.tsx`; `08f8054`). A crowd that has not moved is no longer placed again each
  frame (`CrowdGroup`).
- 22.12, from the phone check's first reading: the shaders compiled ahead (the warm-up, the night's set as lamps are
  placed, the Shadows switch, the particles, the drive's film) were compiled for the screen, and the game draws into
  its effects' buffer: another program for every material, so the real ones were made in the first frame that drew
  them (1.5 s as night fell, 4.5 s at the Shadows switch on a flagship phone). Now compiled as their frames draw
  (`src/lib/programsFor.ts`); a new farm holds 70 programs where it held 95, and `24-day` holds that nothing is
  compiled as night falls. A set made in play (a lamp placed, the preset changing the lamps' number, a crowd made)
  was also asked for all at once (2 s as that phone went to Fast): now a program at a time (`warmVariantNow`). The
  check itself counted those stalls into its rates and could not tell a hidden page: its second version reads the
  steady frames apart and reads a step again.
- 21.12, with the street and the park: seated people beyond the second were drawn without legs (the crowd's seated
  part was made for two: `personParts(max, seated)`, `SEATED_PEOPLE`); five of the park's hiding places had the chest's
  lock facing the water, a bench or the lot's edge, and two stood on a stroller's way (now held by
  `chestSpots.test.ts`).
- 21.12, with the shop's work: at a shelf island the gear and the price tag shown were the place's back to back with
  the one you faced (an interactable's `front()`, `findTag`); the README said the shop has up to ten places (sixteen);
  the single-bed `harvest` ran in no unit test once the random player's draws shifted; the saved market's property
  test bounded a place by three units whatever its shelf's depth.
- 21.12, I5's sums in words: "Buy the house · 4000 coins", "+ 1200 coins", a prize's and a goal's words and every
  aria-label wrote a sum bare; all 69 go through `coinSum` ("4,000"), and `coinSum.test.ts` reads the sources for a
  bare one before the word "coins".
- 21.12, three of I10's: an "Unlocked!" card's where-tag was one line cut at the card's edge when it was a long one
  ("Pickling bench", "Vinegar cask", "Sandwich bar"; "Neighbours" and "Fruit trees" on the level card's small ones): it
  goes on two lines now and the picture gives it the room (`36-unlocks` holds each tag whole on its card). The loading
  screen's calendar told a farm under level 8 of delivery day: it tells only of what the farm's level has opened
  (`dayNote`, `EVENT_LEVEL`). The loading screen's name at 640×360 was found whole (measured: nothing to fix).
- 21.12, the night of 20.12 (`46-drive`, the race, passed on its retry): the spec read where you are one frame
  before your place followed the car's onto the grid (13 m apart); `onGrid` waits for it now. Nothing in play.
- 16.12, with the new lights: several lights near each other bleached what glows (a flame, a bulb, a lantern's paper)
  and the stones of a fire white; a glowing part takes almost none of the light that falls on it now, and a fire's
  light stands off its stones. A lantern's light and pool are under its glass, not under its crook's foot.
- 16.12, found in the stills of every panel at phone size: the news' date was cut on the 350 px of a phone at
  Larger when it was a long one ("Wednesday 16 December": 39-panels went red on the day itself; it goes on two lines
  now), and the neighbours' "Act 1" ribbon cut its first letter with its own notch (it had no padding). Settings has
  a row at its top that jumps to a section: the graphics were four screens down.
- W4: 37-first-steps' "the bubble moved" was the measure's own: it read the bubble's box while the bubble still
  popped in on its spring (a scale), so a tick stamped early gave a box a pixel to eight off its place (one run in
  five here, twice running on CI on 15.12). It reads where the layout puts the bubble now, and a slot pushed 9 px on
  purpose turns it red. It and 38-animal-tools also fix the farm's dice (`setRandom(() => 0.5)`, put back
  afterwards): a surprise found, one in twenty, was one more thing in the barn than 38 counts.
- `aea470e`..`46b26e9`, driving was never told: the race (level 5) and special orders (level 8) opened with no
  "Unlocked!" card, no word in *what is next* and none in the welcome back. They are `drive:` rows of `UNLOCKS` now,
  with two goals and the album's page of the race. Six cards wrapped to two rows on a 640 px phone held sideways: a
  row's cards narrow to fit. A save's driving was read after its goals (it would have paid again for what was driven).
- `2d7364d`, the week's words: "Machine rush" named the mill, the loom and the oven, and speeds every machine.
- `035e6ff`: a buyer's offer over 999 coins was cut to 999 by a reload (the cap is an order's now).
- `52ebdc0`: the computer's Market did not know the `tips` boost; the prices page kept a row's typed text after
  another row moved its price; the estate panel kept its own copy of the car's id.
- `a27fd8d`, I13: a loaf queued before the kitchen lane, taken out of the oven's queue, gave back a jar of yeast for the
  pat of butter that went in. The recipe as it was is a row (`RECIPES_BEFORE`, `src/farm/data.ts`) that the save's
  reader gives to the jobs queued before the change, and `src/farm/recipes.kept.test.ts` fails when a recipe's needs
  change, or a recipe goes, with no such row.
- `3759f0e`, Make room: it sold at a tenth the goods a neighbour's pinned request still asked for (`wanted` now
  counts `farm.requests`); in a store past full one press left it as full as it was (the shortfall counts what it is
  over by); and its sales were written as the manager's (B3: the ledger's `room` channel, *Make room* in the book).
  A one-recipe station's buy card said "1 recipes".
- `eefdbf1` and `6ceb811`, the drive's seams: a card that opens by itself opened in the middle of a run and braked the vehicle
  while the clock ran (the track is never "free": `src/ui/useGameFree.ts`); leaving in first person you looked where
  the vehicle had pointed, not where the arrival says (`46-drive` asks it); ROAD after the third gate put the tractor
  into a bale (moved; `circuit.test.ts` holds every put-back clear); a time a step over a medal's read as the medal's
  own (the clock rounds up); "1 goods back in store"; a race of over an hour; a page closed on the track fetched the
  house's models first.
