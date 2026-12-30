# The checks

What the tab "בדיקות" of the engines' page runs by a press, and the terminal with
`node lab/engines/checks/run.mjs <id> [--deep] [--short] [--json] [--<setting> <value> …]` (no name: all there are).
The same settings give the same report in both. A check reads the engines and changes nothing.

## A new one

1. A folder `lab/engines/checks/<id>/` with `check.ts`, whose default export is a `Check` (`shape.ts`), and a line in `index.ts`.
   The page, the terminal, the bug list, the comparison with the run before and the link have it from there.
2. `title` and `says`: Hebrew, one line, what it looks at. No word of the code's.
3. `kinds`: each trouble it knows, with its weight (3 wrong, 2 odd, 1 good to know) and, in a line, when it is said.
4. `settings`: numbers with a usual size (about ten seconds on a phone) and a deep one, or a choice.
5. `run(settings, { cards })`: a generator. It yields often (a slice of the page is 40 ms) how far it is and what was
   found so far, and returns `{ sum, tables, finds }`. No clock, no `Math.random`: chance is from `base/dice`.
6. `now` (may be left out): what it can say at once of what is on the screen (תמיד פועל), when that little is enough to be sure.
7. `check.test.ts` beside it: silent on something whole, and red on the same thing broken on purpose, for each kind.

## Finds

- `Finds.add(kind, what, first, show, count, note, raw)`: the same trouble is one line with its count.
- By `kind` and `what` a find is known again in the next run and by "לא באג": no number that changes goes into `what`; it goes
  into `note`. `first` says where the first one was, `show` opens it, `raw` is the engine's own words, for whoever mends it.
- Only what is certain is said. Where too little was seen, say nothing (`STOOD`, `SURE`, `LEAST` in the checks there are).

## What helps

- `lived.ts`: places with days lived in them, as the living world makes them (`places`, `showAt`, `said`). The last twelve are
  kept, so a second check over the same ones does not wait. `where.ts`: a spot and an act in words.
- `places/before.txt`: 50 places before the brain that asks first; run the command in it again to compare.
