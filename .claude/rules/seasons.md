---
paths:
  - "src/farm/{season,weather}.ts"
  - "src/farm/{season,weather}*.test.ts"
  - "src/farm/state/season.ts"
  - "src/farm/state.season.test.ts"
  - "src/farm/SeasonCard.tsx"
  - "src/scene/{weatherLook.ts,weatherLook.test.ts,Lighting.tsx}"
  - "src/lib/sculpt/material.ts"
  - "src/lib/world.ts"
  - "src/fx/{quarks.ts,FarmFx.tsx}"
  - "src/audio/ambience.ts"
---

# Seasons and weather

## Seasons and weather (src/farm/season.ts, weather.ts, src/farm/state/season.ts)

- The farm's year is four seasons of `SEASON_DAYS` (7) days played each (`farm.played`: it waits through any absence),
  counted from the day played its first spring began (`farm.season`); every farm starts in spring, the farm as it
  always looked. They start once the first steps end (`SEASONS_AFTER_STEPS`): while the steps run the first spring
  waits. The season moves only on a new day played, so a time away runs in the season it was left in. The weather is
  a function of the farm's clock (`weatherAt`), never saved.
- What a season or the weather changes in play asks `seasonPlaying()` (null while quiet or while the first steps run)
  and only ever helps: rain waters the beds still growing (`wets`, in play and away; the welcome back says it rained),
  a crop sown in its season gives more (`bedYield`, its bed keeps `inSeason` when the season turns), and a season's
  piece of decoration (`season` on its `DECOR` row) is sold only in its season and stands all year (the album's
  *The year*). The sounds follow the sky (`hearSky`: rain, softer under a roof; wind; fewer birds in winter and rain),
  and a buyer's greeting is now and then about it.
- Whatever a season or the weather changes asks `seasonNow()` and `weatherNow()`: spring and clear while the steps run,
  and where the game is tested (under Vitest; on a ?debug page unless `&season=on` or a season's name, `&weather=on`
  or a weather's name). The clock itself, `seasonDay()`, is never quiet: the daily week counts on it. Specs stand in
  spring and clear (`ready()`, `bootApp`); one turns them on or sets its own with `__home.season` (`set`,
  `weather.set`, `quiet(false)`), a unit test with `setSeason`, `setWeather`, `quietSeasons`.
- What they look like is numbers (`lookOf`, `src/scene/weatherLook.ts`; spring and clear is `IDENTITY`), read each
  frame by `DayLight` (`src/scene/Lighting.tsx`: the lights' colour and strength, the sky's haze, the fog — no light
  added) and by the materials' season chunk (`setSculptSeason`, `src/lib/sculpt/material.ts`: uniforms only, no draw or
  compile; `setSculptWet` beside it wets what is made with `worn`, in the lab only for now). Snow lies on what faces the sky in a kit material with a `surface` (what is built) or `foliage` (leaves:
  `CROWN_MATERIAL`, turned tree by tree by its place; crowns made where they stand carry it in `leafAt`), and on a plain
  material given `seasonal()` (the lawns, the hedge, the bushes, the fences, the fields; its copies keep it, so a static
  batch keeps it too) — never under a roof (`shelters()` in `src/lib/world.ts`: the house, the walk-ins' rooms). What
  lives and moves and what is swept (beds' soil, paths, lanes) has none. Rain, snow and the rainbow are `weatherFx`
  (`src/fx/quarks.ts`, fed by `FarmFx.tsx` on both maps; with less motion none): the mission's fallback, since quarks'
  script cost a phone too much — fixed seeds moved by their own shader from the weather's clock (rain as streaks, snow
  as points, as many as `profile.weather` gives the tier), a frame's script a few uniforms; the outside for the drawing
  pass, ending at every roof (the materials' `shelterUniforms`). `__home.weatherFx` runs its clock on by hand (`settle`)
  and sets the drops (`most`); `__home.fx.time` stops it.
  `05` walks in winter's rain at a phone's most and times its script at a 4× CPU throttle; `16` and `26` stand in it.
