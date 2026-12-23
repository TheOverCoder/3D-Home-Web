---
paths:
  - "src/ui/cardQueue.ts"
  - "src/farm/{daily,useDaily,calendar,album,seasonRoad,firstSteps,reveal,nextUp,gifts,outfit,levelView,prize,road,xp,walkTargets,nextPress,followOrder}.ts"
  - "src/farm/{daily,album,seasonRoad,firstSteps,gifts,outfit,levelView,prize,road,xp,nextUp,reveal}*.test.ts"
  - "src/farm/state/{daily,album,seasonRoad,steps,levels,rewards}.ts"
  - "src/farm/{DailyCard,DailyPanel,AlbumCard,AlbumPanel,FirstSteps,FarmerFace,LevelCard,LevelPanel,XpChip,Unlocked}.tsx"
  - "src/home/{Wardrobe,WardrobePanel}.tsx"
  - "src/home/dress.ts"
  - "src/ui/{Road,GarmentPic}.tsx"
  - "src/assets/garments/**/*"
  - "tests/e2e/{22-xp,28-wardrobe,35-daily,37-first-steps,43-album,44-season-road}.spec.ts"
---

# What a player collects: the daily gift, the album, the season road, the first steps, levels and garments

## The daily gift, the album, the season road, the first steps

- The daily gift (`src/farm/daily.ts`, `farm.daily`; its card `DailyCard.tsx`, its watcher `DailyPanel.tsx`): once a
  day played, the season's week of seven gifts that grow (`dailyDay`: day N is the season's day N in days played, so it
  waits through any absence; the seventh the big one), rolled on the farm's dice as it is claimed, goods past full, no
  XP. A day played whose gift was not claimed joins the next claim (`OWED_MOST`), a return after two whole days away
  brings a fixed welcome-back gift with it (`BACK_GIFT`), its "?" shows the odds, its words never say lost or missed,
  and the clock moved back gives nothing twice. It opens by itself once a day on a farm that has begun, after whatever is over the game (the
  intro, a film, the drive, the welcome-back card, a panel), and waits in the corner menu until claimed. Specs not about
  it put it out of the way (`quietDaily`: `ready()` and `bootApp` in `helpers.ts`); `35-daily` tests it.
- The farm album (`src/farm/album.ts`, `farm.album`; `AlbumCard.tsx`, `AlbumPanel.tsx`; the corner menu's *Album*):
  pages of tiles, each earned by a deed and nothing else (`ALBUM` rows counting what `measure.ts` counts, or the seasons
  lived: never random, never by the calendar); one not earned is a silhouette that says how. A page done gives its own
  garment by itself, once, a frame later (`albumOn`, `outfit.owned`), with a toast: no badge, no claim, no coins, no
  XP. A new good, kind or animal is a row; a tile's `says` writes what was earned in its name's place (the race's
  best time); `43-album` tests it.
- The season road (`src/farm/seasonRoad.ts`, `farm.seasonRoad`; the farm news's *This season* tab): `SEASON_ROAD`'s
  ten stops a season, fed by the XP gained (`feedRoad`, one line in `gainXp`) once the farm's year has begun, each
  coming in by itself through `give` with a toast, the last the season's garment. It runs on days played and is never
  reset by the calendar: a road not finished carries on into the next season. `ROAD_XP` is held by `PACE.road` (the
  ten-minute player done by the season's day 6). Quiet where the game is tested (`&road=on`; `__home.road.quiet`,
  turned off in `ready()` and `bootApp`); `44-season-road` tests it.
- A new farm's first steps are rows of `FIRST_STEPS` (`src/farm/firstSteps.ts`: the words, the farmer's mood (his face
  and move, `FarmerFace.tsx`), the picture, when it is
  done by the farm's own numbers, where a tap walks you (a `Target`, `walkTargets.ts`), the reward, and its turns: what
  he says instead while the farm is elsewhere, so no step is a dead end on any day (`lineFor`; `steps.walk.test.ts`
  follows only the hint on every weekday's events); `state.ts` passes and pays them a frame after the
  farm does them, and the farmer's hint under the compass says them (`src/farm/FirstSteps.tsx`, its own top slot,
  `steps`). The last sows the longest crop open, so the first sitting ends with something on its way. They end after
  the last, skipped, or at level 5, and the daily gift waits for them. While they run, the top holds back what does not
  matter yet (`REVEAL`, `src/farm/reveal.ts`: the tanks till their first good, the line till the first planting, the
  rest till their end): something new up there that should wait is a row, asked through `shows(part)`. A ?debug page
  keeps them quiet (`&steps=on`, or `__home.farm.steps.quiet(false)`, runs them), and with them everything shows;
  specs not about them keep them quiet (`ready()`); `37-first-steps` tests them. What is next for a farm (the welcome
  back's *Next*) is `nextUp` (`src/farm/nextUp.ts`): a new kind of next thing is a row of `NEXT_SOURCES`,
  and a goal is named only where the farm can get on with it (`canStart`: its machine owned, a fruit tree standing).
  The trophy's bubble at the top says the same, and where either's button goes is one answer (`nextPress`,
  `src/farm/nextPress.ts`). An order followed from the board (*Show me*) is a chip in the top column with its next step
  (`src/farm/followOrder.ts`), never beside a new farm's step and never in the save.
- What a level opened (*Unlocked!*) answers what the player did: it always comes, outside the visit's budget of cards
  (`ANSWERS`, `src/ui/cardQueue.ts`), and the level's card says it again under *Opened* until seen. The day's gift and a
  letter wait for a pause in play too (`waitsForPause`: standing still, nothing pressed for three seconds).

## The wardrobe and the levels' rewards (src/farm/outfit.ts, src/home/Wardrobe.tsx, src/farm/LevelPanel.tsx)

- 500 levels (`LEVELS.max`), each taking longer than the one before. Each brings coins and a small gift (a building
  material), both coming in by themselves as it is reached (`arrive()`, paid exactly once: `xp.paid`); every fifth
  one a garment. Each level from `BOXES_FROM` (5) has four gift boxes, one at every 25% of its bar, and each before it
  one, on its full bar (`src/farm/gifts.ts`, `farm.gifts`; JOURNEY.md fix 10): opened with a tap in the level's card (the level chip opens it), rolled on the farm's dice, never
  given twice, never XP; one not opened waits (the chip glows with how many), and "Open N gifts" opens them all.
- The player's clothes are the people engine's (its shirt, trousers, straw hat, cap, beanie) in a table of garments,
  each with the level it comes with (`GARMENTS`: two of each at level 1, then one every `GARMENT_EVERY` levels); what
  is worn is `farm.outfit` in the save. Garments not of a level (`from`: an album page, a season road) are owned once
  given (`outfit.owned`, through `give`), with a toast, never the level's show. A new garment is a row there, and its picture is drawn from its model by
  `node scripts/render-item-art.mjs` (`src/assets/garments`). A level reached by play shows its garment after the
  level's show, and the wardrobe marks it new until it has been open.
- Every wardrobe in the house opens with the action button: you turn round and the camera films you from in front,
  framed in the part of the screen its sheet leaves free (`dressView`). It is a first-person view (opened from third
  person, third again as it closes), in `05`'s walk and `16`'s poses.
