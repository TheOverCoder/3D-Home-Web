---
paths:
  - "tests/**/*"
  - "src/**/*.test.ts"
  - "src/farm/{rules.check,testSaves}.ts"
  - "playwright.config.ts"
  - "vitest.config.ts"
  - "vitest.sim.config.ts"
---

# Tests and specs

## Writing a test

- A spec that reads no pixel of the game's canvas (the farm's state, the interface's boxes and words, what is offered
  and pressed) goes on the `fast` list of `tests/e2e/areas.json`: on a push and locally it runs in Playwright's `fast`
  project, its shared page on the drawing-free context (frames cost only their script: about twice as fast), then the
  rest run on a real one; every night all of them on a real context (`E2E_DRAW=real`, full.yml; set it locally to run
  one as the night does). One that looks at what is drawn (a screenshot, 16's pixel guard, 27, a lost context, the
  boot) stays off the list (`src/ci.test.ts` holds that), as does one that passes there only now and then (three green
  runs there before it joins). On the fast page frames come at full rate, so a test that passed only because a slow
  page had not drawn its next frame fails there: it reads in the same call as it acts, and dries, grows or pays
  through a frame of the farm's own (`tick`), as the rule on real time below.
- A test's own page (a phone's) that reads no pixel of the game's calls `undrawn(context)` (`tests/e2e/helpers.ts`)
  before it opens the page: drawn in software for nothing, the panels' check took 11 minutes, and 2.5 so.
- Tests must not read a value that runs on in real time across separate `page.evaluate` calls (the farm ticks
  every frame): advance and read in the same call. Nor may one pass on a single random draw: it sets the farm's dice
  (`setRandom`), fixed seeds (the phone mix's `DRAWS`), or makes what it needs (17's second order wants two).
