---
paths:
  - "src/data/people.ts"
  - "src/data/people.test.ts"
  - "src/models/{look,person}.ts"
  - "src/farm/people/**/*"
  - "src/farm/state/{neighbours,buyers,orders}.ts"
  - "src/farm/{script,marketPeople}.ts"
  - "src/farm/{Visitors,Mailbox,FarmerFace}.tsx"
  - "src/talk/**/*"
  - "src/film/**/*"
  - "src/ui/{Portrait,Film,FilmLayer}.tsx"
  - "src/assets/people/**/*"
  - "tests/e2e/45-neighbours.spec.ts"
---

# Characters, talk, films, the neighbours

## Characters and the neighbours (src/data/people.ts, src/talk, src/film, src/farm/people)

- A new character is a row of `PEOPLE` (`src/data/people.ts`: a name, a look — a roll of the people engine,
  `rollLook` in `src/models/look.ts`, over overrides on dice of their own —, a voice, a portrait drawn from their own
  model by `node scripts/render-item-art.mjs --people`) and a movement script (`src/farm/script.ts`); whatever draws
  or voices them reads the row. A look is saved as its traits, never as the roll. A change to the model (`src/models/person.ts`) needs their
  portraits and the garments' pictures drawn again (the same script; `--serve` starts its own server). Anyone's face in the interface is a
  `Portrait` (`src/ui/Portrait.tsx`; the farmer's are his moods' faces). Characters speak with the device's own
  voices (`src/talk`: their lines as data, each a `Line` — who, the words, the face, the hearts it opens at —,
  `rules.ts` for when — never muted, near, rare, never over a film or the drive — and never a word of guilt or hurry,
  `kind.ts`). A neighbour's friendship only grows (`src/farm/people/friends.ts`, `farm.friends`): `befriend` is one
  line in each sale and send path, and gives no XP. A big moment may open a film (`src/film/films.ts`: the shop's
  purchase plays its film once, a tap skips it to its end card; the lab's film boards play the same code).
- People who are only seen walking about (the street's and the park's strollers: `STROLLERS`) are no characters: no
  name, voice or portrait, so no `PEOPLE` row — a look on dice of their own (`steadyLook`), a small day of their own
  written by the living world's brain (`STROLL_PEOPLE`), drawn in the buyers' crowd (`crowdGuests`). Life only: they sell, buy and say nothing.
- A neighbour's visit (`src/farm/people/day.ts`, the switch `VISITS`: who, how many at once): once a farm day, inside
  their `HOURS` row, one you have met comes up the lane, in through the garden gate (it opens for them:
  `gateComers`), looks at the crops, reaches over a pen's fence, sits on a bench you put down, looks into a planter or
  the mailbox, and goes home. Life only, as the strollers: the same brain, clock, worker, crowd and poses (the farm
  as it stands is its world: `dayWorld.ts`, their offers `dayRows.ts`, drawn by `DayPeople.ts` in the buyers' crowd);
  they take, leave and change nothing, give no XP or friendship, and nothing of it is saved. The line comes first:
  while one stands in `farm.visitors` they are not in the garden (`visitShows`); called in your sight they walk out
  to it and that buyer is not drawn until they are there (`crowdHolds`): never cut, never two of them. The tractor's
  track and the buyers' line are not their ground. Near you, once a visit, they turn,
  wave and say one `-arrive` line over their head (`crowdSpeakers`). Not while the first steps run, not in the edit
  mode (their day is written anew for the farm as it is left); where nothing can be reached nobody comes. Quiet
  where the game is tested (`&visits=on`, `__home.visits.on`); `day.test.ts` holds it, `45-neighbours` sees one.
- The neighbours (`src/farm/people`, the farm's side `src/farm/state/neighbours.ts`): a chapter is a row of `CHAPTERS`
  (`chapters.ts`: its writer, level, letter, what it asks, thanks and gift), begun a frame after its level, one a visit,
  never while the first steps run (`story.ts`, `farm.story`); its letter waits in the mailbox by the gate
  (`src/farm/Mailbox.tsx`, its flag up; `mail.ts`, `farm.mail`: a letter is its id, its words the rows) and its request
  is pinned above the order board (`farm.requests`), paid as an order; sent, a thank-you letter brings its gift through
  `give`. A heart reached and a birthday (a week to come) bring a letter too. Who is met is the story's: only they come
  to the gate (`visits.ts`, in their `HOURS` row, now and then: `PEOPLE_ODDS`) and send an order. Only the very first
  letter opens by itself (the card queue's `letter`). Quiet under Vitest and on a ?debug page unless `&neighbours=on`
  (`quietNeighbours`, `__home.neighbours.quiet`); specs keep them quiet (`ready()`, `bootApp`); `45-neighbours` tests
  them.
