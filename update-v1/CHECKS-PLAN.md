# Checks in the engines' page, and a brain that asks first (plan, 30.12.2026)

> **בקצרה:** לשונית "בדיקות" במנוע: לוחצים, רצה בדיקה, ומקבלים דוח קצר ומדויק. כל שורה בדוח אפשר לפתוח ולראות את הרגע עצמו. מה שלא הגיוני נכנס לרשימת באגים
> שאפשר להעתיק. אותן בדיקות בדיוק רצות גם אצלנו, בלי דפדפן. אחר כך ניסוי קטן: המוח שואל את החוק לפני הבחירה, ומחליפים רק אם מדידה מראה שזה מונע תקלות.

## 1. The tab "בדיקות"

- A check is one row of one table, in a folder of its own: `lab/engines/checks/<id>/check.ts`; `lab/engines/checks/index.ts` only lists them. A check knows nothing of the
  page: `{ id, title, says, settings, run }`, where `run(settings)` is a generator that yields how far it is and ends in a report `{ sum, tables, finds }`. A new check is a
  folder and a line.
- A find is `{ kind, what, count, first, show }`: the same trouble is one line with its count, never a hundred lines; `show` is what opens it (the place's number, the person, the
  moment; the person's number; the act), so a press goes to the tab that shows it, standing at that moment.
- **The same rows run without a page**: `node lab/engines/checks/run.mjs <id> [--places 50 …]` prints the same report; tests and agents use that. A number on the page and one in the
  terminal are equal for the same settings (held by a test).
- The page never stands still: the work goes in slices (as `page/day.ts` does), with a bar, a stop button, and what was found shown as it comes. A quick size (about ten seconds on a
  phone) is what a press gives; a deep one is chosen by hand.
- Settings by hand for each: which seeds, how many places, how many days, which place word (#), which people; kept in the browser and in the link. The last reports are kept beside
  them (when, settings, the build), and a run says what is new, gone and the same against the one before.
- "תמיד פועל": small checks that may be switched on to look at whatever is shown now (this person, this room, this place): a quiet mark on the tab when something is found.
- "באגים": all open finds of the last runs in one list, by weight, with "העתקה" (a text with settings and numbers that shows each again) and "לא באג" with a reason, which keeps it out next time.

## 2. The checks to begin with

| Id | Says | From |
|---|---|---|
| `places` | what was done in each place by its word, how often, by whom (ages, alone or together), at what hours; what never happened there though it may; what is rare and odd (a thing done once out of its hours, a place nobody came to, one act over a third of the time) | new, the user's |
| `days` | the judge's faults by rule in N places and D days | `src/life/rules.ts` |
| `needs` | meals, sleep, toilet, washing a day a person; who is under | `life/tell.test.ts`, `toilet.test.ts` |
| `people` | N random people: shares (who changed, how far, ages, weight, strength, tight and wide, crossed garments, colours) against the numbers they should have; two alike | `src/life/self.ts`, `closet.ts` |
| `words` | acts of every tag and every place word; thin ones; acts nobody ever does | `packs/pack.test.ts` |
| `acts` | each act on a few bodies: hands reach the thing, nothing goes through, feet do not slide, by the numbers there are | `packs` numbers |
| `cost` | what is shown now: triangles, draws, frames a second, time to make | the page |

Only what gives a true answer goes in: every check is tried on something broken on purpose and must find it, and on something whole and must be silent.

## 3. The brain asks first (a trial, measured)

1. Before: `days` and `needs` over the same places, kept as numbers (faults by rule, time to write a day).
2. For three rules where the writer and the judge each hold their own version (choose by the faults this wave had: `leads`, whose rooms, toilets), one function that both ask; a
   thing that must be followed (knock, wait, go in, wash) is begun only when its whole row can be ended.
3. After: the same places, and new ones nobody looked at. Taken only if the faults of those rules are gone, no other rule is worse, the frozen days are the same, and writing a day
   costs at most a tenth more. Else it is left out and the numbers are written here.
4. Only then the other rules, a few at a time, each time measured the same way.

### What it gave (30.12, on 59307c8)

Faults are the judge's (`faults`), three days a place. "With" and "without" are the same rows and the same places, only the lines of the mend apart. Three
sets of 200 places: towns with a booth (`booth`, 61 to 260), places with rooms (1001 to 1200), and places with rooms nobody had looked at (2001 to 2200).

| Rule | Before | After | On the 200 fresh places | Cost to write | Taken? |
|---|---|---|---|---|---|
| What names its place is done only there (`in`; `belongs` in `src/life/areas.ts`, asked by both) | 13 acts in a wrong place (`places`, 50 places) | 0 | no `area` fault | not measured by itself | yes |
| What must follow is followed: who lets it be goes at once (`fit`) | booth 1, rooms 0 | booth 0, rooms 0 | 1, then 0 | with the next row: 277 to 252, 361 to 364, 352 to 360 ms a day of a place | yes |
| A thing is begun at bedtime only when its whole row can be ended (`relieve`), and who waits at the door goes in | `awake`: booth 0, rooms 1 | booth 0, rooms 0 | 1, then 0 | as above | yes |
| Whose rooms (`house`) | 0 in 400 places on 8a4cd75 | 0 | 0 | none | no: there was nothing to prevent |
| The queue at a toilet (`queue`) | 0 in 400 places on 8a4cd75 | 0 | 0 without the mend, 2 with it (one place) | none | no: not built; see W28 |

- **The faults it was for are gone, but they were few:** 4 in 600 places without the mend, 0 with it. That is a small number to judge by.
- **"No other rule is worse" is not clean:** on the fresh places the days with the mend have 3 faults of other rules, in 2 places of 200, and the days without it
  have none there (`queue` 2, `place` 1: W28). Their lists show moves by day that the changed lines do not touch, so they look like other days and not like the
  mend; that was read from the lists, not proved.
- **Cost:** at most 2 in a hundred more, measured while other work ran. From 8a4cd75 to f8cfd79 the whole engine went from 303 to 350 ms a day of a place (15 in
  a hundred), rows and couples and areas together; which of them costs it was not measured.
- **The frozen days** are the same (`src/farm/life/same.test.ts`, the last test of `lab/engines/life/write.test.ts`).
- **Next, if any:** the queue: the writer gives up when there is no way in, and the judge asks only whether the place is free (`reached` is what both should ask).
