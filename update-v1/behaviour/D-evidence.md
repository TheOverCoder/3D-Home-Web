# D. The evidence, and what is missing

**How to read the sources.** No page could be opened from this session: all eight I tried, on seven hosts, failed to resolve (philarchive.org, kmjn.org,
qrg.northwestern.edu, gameaipro.com, gamedeveloper.com, pcgamer.com, rimworldwiki.com), and I stopped there. Every web claim below was **read as a
search extract of the linked page, not as the page**. Open the page before quoting it to anyone. "Measured" and "counted" are mine, from this
repository's code. "Guess" is marked.

## The short of it

1. The brain already has most of what the good simulations have: offers by place, needs, traits, a day's mood, freshness, scenes, wishes, going back.
2. Four things are missing for the request: **tags**, **a reason that is written down**, **"never" and "always" (hard limits)**, and **places indoors**.
3. **The brain does not run in rooms at all**: `worldIn` answers "a room, not a place outside" (`lab/engines/life/of-place.ts:194`), and
   `WORLD-PLAN.md` section 13 left rooms out on purpose. Television, sink and toilet are indoor things. This is the largest hidden cost of the request.
4. A like is weak today (x1.4). Measured below: it needs about x3 to be seen in a day.
5. The body can already do **251 acts; 108 of them no row of the brain uses**. Tagging those comes before drawing 100 new ones.
6. Smoking or drinking shown in a game means PEGI 16 or 18. In the lab it is fine; in the game it is the user's decision.

## 1. How others choose what a character does

| Finding | Source | In our writer | Verdict |
|---|---|---|---|
| Things offer acts ("advertise"), each says which needs it answers; distance weakens it | [Forbus and Wright, notes on The Sims](https://qrg.northwestern.edu/papers/Files/Programming_Objects_in_The_Sims.pdf) | Has it: `Offer.by/need/gives` (`rows.ts:67`), distance `/(1 + far/30)` (`write.ts:850`) | Keep |
| Needs weigh by a curve, not a line: small hunger is ignored, large hunger rules | [Graham, Utility theory](https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter09_An_Introduction_to_Utility_Theory.pdf) | Has it: need squared (`write.ts:844`) | Keep |
| First the most urgent group, then a weighted choice inside it | same, and [Dill, Common tricks](https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter05_Structural_Architecture_Common_Tricks_of_the_Trade.pdf) | Has it in another form: sleep, then what is owed, then a meal, then the rest (`write.ts:810-893`) | Toilet joins as one more urgent step, not as a tag weight |
| Choose at random by score, not always the best; more random when nothing is good (Sims 3, "Boltzmann") | [Evans, slides](https://media.gdcvault.com/gdc10/slides/Evans_Richard_ModelingIndividualPersonalitiesInTheSims3.pdf) | Has the effect in another way: each row gets a mood for the day, x0.31 to x2.46 (`write.ts:167`), and 3 times in 10 the second best goes first (`:878`) | Do **not** add a second random system: mood is steady all day, so it reads as a wish and not as noise |
| A trait adds a **motive of its own** (a mean one wants to tease, a couch potato to watch and nap). How they walk is the less interesting part | same slides | Half: `Trait.weigh` multiplies needs and rows (`write.ts:250`); manner is `temper.ts`. No trait brings a want of its own | Planner A: a hobby that was not done for a day grows (one number a tag), so the love shows even on a full day |
| Up to 5 traits out of about 80 | [Evans, paper](https://philarchive.org/archive/EVARPT) | 14 traits, 2 or 3 a person (`lives.ts:30-56`) | Show 3 to 5 likes on a person, not twenty |
| Doing one kind again gives less; bored of a **kind** until it rests | [RimWorld, Recreation](https://rimworldwiki.com/wiki/Recreation) | Has it by row and by act (`fresh`, `write.ts:231`), **not by kind** | Add by tag, mild: else a TV lover goes from one TV act to the next TV act all evening |
| "Dislikes" must mean never. In 2026 The Sims 4 made whole updates of it: who dislikes dancing no longer dances alone, dislikers of computers never use them, cooldowns for swings and for admiring | [EA, 17.3.2026](https://www.ea.com/games/the-sims/the-sims-4/news/update-3-17-2026), [EA, 22.9.2026](https://www.ea.com/games/the-sims/the-sims-4/news/update-9-22-2026) | **Lacks it**: a weight of 0 gives score 0, but the row stays on the list and may be taken when little else fits (`canOf`, `write.ts:755`; `keep`, `:780`) | Filter in `canOf`: weight 0 is out |
| Keep doing what one does, unless there is good reason (else they dither) | [Dill](https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter05_Structural_Architecture_Common_Tricks_of_the_Trade.pdf), [Lewis](https://www.gameaipro.com/GameAIPro3/GameAIPro3_Chapter13_Choosing_Effective_Utility-Based_Considerations.pdf) | Not needed: a move is written with its end; only the outside cuts it | Leave |
| Several things at once, by constraints on place, posture and hands | [Ingebretson, Sims 4](https://www.gdcvault.com/play/1020190/Concurrent-Interactions-in-The-Sims) | Body yes (`Act.upper`), brain no: one act a move (`rows.ts` `Move.act`) | Later. First version: "TV and snack" is **one row with two tags** |
| One chair, several manners of sitting | [Final Fantasy XV, report of the talk](https://gamegrin.com/news/gdc-2018-bringing-life-to-the-npcs-of-final-fantasy-xv-using-ai) | Has it: `ALSO`, `SUIT`, `waysFor` (`motion/ways.ts:143`) | Keep; new acts join it |
| Planning by the characters (goals, steps, search) | asked for as "goal" by the user | Chains by hand: `takes`/`leaves` (`rows.ts`), used by one row each (counted) | **Should not have** a planner. A short written chain (3 to 4 steps) that carries one goal is enough and can be judged |
| Mood as a number | [RimWorld, Mood](https://rimworldwiki.com/wiki/Mood) | A mood by row, no "happy or sad" | Leave: nothing on screen would show it, and faces follow the act |
| Rare events | usual practice | Has it: `Event.odds`, `rest` (`rows.ts:164`) and `Scene.odds` | Funny acts use the same: small odds, a rest of days |

### What goes wrong, and the cure

| Known trouble | Source | Cure here |
|---|---|---|
| It runs perfectly and the player has nothing to do | [PC Gamer on the first Sims](https://www.pcgamer.com/games/the-sims/will-wright-says-the-original-sims-ai-was-actually-too-good-almost-anything-the-player-did-was-worse-than-the-sims-running-on-autopilot) (link from WORLD-PLAN; not found again) | The hand in the engine: change a like, see the day change at once |
| The player cannot see the reason, so it is wasted | [Sylvester, The Simulation Dream](https://tynansylvester.com/2013/06/the-simulation-dream/) | `Move.why` says **what** they do, not **because of what**. Add `because` (one of: a like, a need, the hour, everyone does, by chance) and one line on the card |
| Loops: the same act over and over | [EA forum: dance spam](https://forums.ea.com/idea/the-sims-4-bug-reports-en/game-is-spamming-autonomous-dance-actions/11888101/comments/13282289) | A judge's line in `rules.ts`: no row more than N times a day, no tag over about 40% of the free time (guess, to be set by reading days) |
| Thousands of people, all oatmeal | [Compton, reported](https://gamedeveloper.com/design/practical-procedural-generation-for-everyone-), [Rabii and Cook](https://arxiv.org/abs/2305.02131?context=cs) | The test exists: "one is told from another by the acts alone" (`rows.test.ts:244`) and `measures().alike` (`rules.ts:489`). Run it over 40 random people, not only the five |
| Two weights multiply and one row eats the day | from our code: traits multiply with no ceiling (`write.ts:250-256`) | Cap the product of all tags on a row: 1/6 to 6 |
| The wrong sink, the wrong room | [EA, 22.9.2026](https://www.ea.com/games/the-sims/the-sims-4/news/update-9-22-2026) fixed people who washed at the kitchen sink | Each spot has its sort: `basin` is not `kitchen-sink`. Planner C's map must keep the two apart |

### Measured: how much a like changes a day

The lab's own rows and sample place, 12 worlds of 4 days each, the teacher with no traits. Share is of the time she is at something.

| Like | Rows | No like | Like today, x1.4 | x3 | x6 |
|---|---|---|---|---|---|
| book | 2 | 0.4 a day, 2% | 0.7, 3% | 1.8, 10% | 2.8, 16% |
| water | 6 | 1.2 a day, 3% | 2.0, 6% | 5.2, 16% | 7.9, 25% |
| flower | 2 | 0.9 a day, 4% | 1.3, 6% | 2.4, 11% | 3.3, 14% |
| broom | 3 | 0.9 a day, 2% | 1.5, 3% | 2.9, 7% | 3.9, 9% |

- **x3 for a like, x6 as the most** (several tags together), is what a viewer notices without the day becoming one thing: freshness holds it.
- The number of rows with the tag matters as much as the weight. A tag with 1 or 2 acts will look poor whatever its weight: at least 4 a tag.
- A like for something the place lacks, or that is for children only, changes nothing (ball: 0 before and after). The page must say so on the person's card
  ("loves television, none here"), or it looks like a fault.

## 2. People whose data hang together

What others do: RimWorld gives 1 to 3 traits by age, weighted, and leaves out those that clash with one already there
([Traits](https://rimworldwiki.com/wiki/Traits)). Watch Dogs Legion makes a profile first and lets the rest follow it
([Ubisoft Toronto](https://toronto.ubisoft.com/ubisoft-toronto-programmers-2021-game-developers-conference/)). For tables, two standard ways: roll in an order, each by those before it
([Bayesian network, example](https://www.r-bloggers.com/2019/10/simulating-data-with-bayesian-networks/)), or correlated normals cut by thresholds
([copula, PMC4973930](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4973930/)). **Take the first**: a person can read it, and no matrix is needed.

**Order:** age and body (exists: `figureBy`, `lab/people/engine/looks.ts:311`; do not roll bodies again), then habits, then likes, then character (`charactersAt`).
**One row a tag:** a base chance and at most three nudges, added on the log-odds scale so that nothing passes 0 or 1 and no table of pairs is needed.

| Tag | Base | Nudges (log-odds) | What comes out (computed) |
|---|---|---|---|
| loves food | 30% | heavy +2.4, loves TV +0.6, thin -0.4 | thin 22%, TV 44%, heavy 83%, heavy and TV 90% |
| loves sport, likes to look good | 25% | muscular +2.4, over 75 -1 | muscular 79%, over 75 11%, both 57% |
| loves TV | 35% | over 65 +0.8 | 55% over 65 |

These bases and nudges are guesses, chosen to give the user's rule ("heavy gets loves food") as a very high chance; the last column is arithmetic.

What is true in the world, and what is only a habit of thought:
- **Age and TV: true.** 65 to 74 watch 3.95 hours a day, 75 and over 4.58, everyone 2.60 ([BLS, 2024 results](https://www.bls.gov/news.release/archives/atus_06262025.htm)). US numbers.
- **Age and smoking: weak.** About 10% of US adults ([report of the CDC's 2024 numbers](https://www.goodmorningamerica.com/wellness/story/smoking-rate-us-adults-drops-record-low-vape-131428322)); for 65 and over two numbers on one site, 8.3% and 9.5%
  ([America's Health Rankings](https://www.americashealthrankings.org/explore/measures/Smoking/Smoking_65_C)). So an old smoker is one kind among others: a base near 12% for all adults, no age nudge.
- **Weight and sitting: disputed.** Reviews call the evidence insufficient for adults and the link in children small, with little sign of cause
  ([review of reviews](https://pmc.ncbi.nlm.nih.gov/articles/PMC5371200)). So **no nudge from body to TV**, and none to "lazy", "slow" or "sad".

**So that it does not feel mean.** The guidance for media: no humour or ridicule about weight, no body shown only eating or sitting, people with skills, work and varied interests
([Rudd Center and others](https://uconnruddcenter.media.uconn.edu/wp-content/uploads/sites/2909/2020/07/MediaGuidelines_PortrayalObese.pdf), [World Obesity](https://www.worldobesity.org/resources/image-bank/image-bank-guidelines)). As rules:
1. **Every person has at least two likes that no body gave them.** A heavy person who loves food also gardens, or sings.
2. The nudge goes one way only: a thin person may love food too. If one in five is heavy, 41% of the food lovers are (computed); most are not.
3. "Loves food" brings cooking, tasting, baking, sharing a table; not only eating. Half of its acts are making or sharing.
4. No funny act and no clumsy act is weighted by body. Funny ones hang on "playful" and "tipsy" alone.
5. The card says the like, never the cause ("because he is heavy" is not written). The hand can take any tag off and it stays off when the body changes.
6. No word for illness. The user's "crazy" is shown as a playful one ("שובב" is there already: `CHARACTERS.playful`, `temper.ts:25`).
7. Weak or strong is one number out of the body (`strongOf`, `load.ts:33`), shown as a level; never rolled a second time.

A trap in the tests: `rows.test.ts:129` demands that no two people share a trait. With random people it must be about the five neighbours only.

## 3. About 100 motions in code

**What there is (counted):** 251 acts; 118 work over sitting, standing and walking (`upper`), 50 of those with one arm; 83 hold something; 35 mark the moment
something is touched (`hits`); 34 are recorded clips. 126 are used by offers and scenes; with their variants (`ALSO`) that leaves **108 that no row reaches**.
Some of these are carries and small idles that the body uses by itself; many are ready acts: `yawn`, `stretch`, `sigh`, `kiss`, `pour`, `fry`, `chop`, `tap`, `pet`, `press`, `jacks`, `charleston`.

**What the field says, and what we have**

| Idea | Source | Here |
|---|---|---|
| Few key poses and good curves between them carry a whole character | [Rosen, GDC 2014](https://gdcvault.com/play/1020049/Animation-Bootcamp-An-Indie-Approach) | Has it: `keys` in `act.ts`, `keyed` in `pose.ts`. `drink` is 6 keys |
| One movement, many manners: four effort numbers over existing motion, cheap enough for real time | [EMOTE](https://www.cis.upenn.edu/~badler/siggraph00/emote.pdf), [PERFORM](https://www.cs.ucdavis.edu/~neff/papers/PERFORM_TOG.pdf) | Has it: `howOf` (`temper.ts:97`) |
| Bend the motion between two contacts so that the hand lands on the real thing | [forum report of the Gears of War talk](https://forums.unrealengine.com/t/does-motion-warping-works-only-on-the-parts-of-the-animation-that-contain-root-motion/554455), second hand | Half: hand places by frame (`IN`, `pose.ts:58`: chest, head, thigh, other hand, `spot`) and `Mover.reach` (`mover.ts:342`). Contact is not tied to the act's own moment |

**The way: families, not 100 drawings.** A family is one function that returns `Act` rows, in a new file `lab/engines/motion/acts/families.ts`:

| Family | Changes by | Gives (examples) |
|---|---|---|
| Hand to the face | thing, grip, how often, where the hand rests between | all smoking, drink, snack, toothbrush, phone at the ear |
| Hold and look | thing, height, one or two hands, small thumb move | phone, letter, book, remote, mirror |
| Hand to a spot | spot, press, turn, pull or wipe | tap, lamp, flush, door bell, shelf, window |
| Work on a surface | thing, stroke, beat | wash hands, dishes, chop, knead, iron |
| Seated reaction | mood, large or small, with a sound or not | TV: laugh, shout at the game, cry, doze, lean in |
| Song and beat | large or small, seat or feet | sing, hum, conduct, drum on the knee |

Six families of 8 to 12 rows is 50 to 70 rows; about 20 existing acts only need a tag; what is left (some 20, whole body: jumping, exercises, a tipsy walk) is drawn one by one. (All three are guesses.)
**The split:** the lead builds the families and one finished example each; then ten agents take **a family and its tags**, not ten random acts: whoever has one kind of motion in hand makes the next one better. Each writes only its own file; the list in `acts.ts` is joined by the lead.

**Checks: what is there and what is missing**

| A studio's question | Here |
|---|---|
| Do planted feet slide, go under the floor? | Yes, `engine.test.ts:138` (1 cm) |
| Does anything jump in a frame? Loop seam? | Yes, by the same test, but it watches 5 seconds at most: **the seam of the 49 acts longer than 5 s is never seen** (counted) |
| Knees the right way, joints in their limits | Yes |
| Arms through the body | Yes, `apart.test.ts`, four bodies |
| Glides from and to anything | Yes, `engine.test.ts:152` |
| Ten people do it ten ways | Yes for 8 acts, `use.test.ts:110`; widen to all new ones |
| **Seated and walking, too?** | **Missing**: every act is run standing; only craft acts are tried on a chair (`apart.test.ts`) |
| **Does the thing touch what it should, at the right moment?** (cigarette to the lips, hand to the tap) | **Missing**: only a hand sent to a point is tried (`engine.test.ts:209`). Add `meets: [{ at: 0.3, part: 'mouth', within: 0.03 }]` to the act and measure it |
| **Does the thing itself go through face, chest or table?** | **Missing**: arms are measured, what they hold is not |
| **Can one tell it from its neighbour at phone size?** | **Missing**: compare the hands' path with every act of the same tag; under a threshold: too alike |
| Weight, intention, life in the still moments | Only the eye: a sheet of 6 moments, two bodies, from the front and a quarter turn (`shoot/people.mjs` exists) |

The papers measure the same things: sliding of low feet, depth of penetration, jerk, share of time in contact ([HUMOTO supplement](https://openaccess.thecvf.com/content/ICCV2025/supplemental/Lu_HUMOTO_A_4D_ICCV_2025_supplemental.pdf), [example of a contact distance of 1 cm](https://arxiv.org/pdf/2606.05359)).

**One short act is done when:** it has a start, a held moment and an end; the body leads and the hand follows a little late ([overlapping action, Cooper](https://www.gamedeveloper.com/production/the-12-principles-of-animation-in-video-games)); the hand travels in arcs;
the first and last frame meet ([idle loops](https://mocaponline.com/blogs/mocap-news/idle-animation-loop)); eyes look at the thing before the hand reaches it; the idle arm does something; it reads in outline with the thing taken away; it can be cut at any moment; two bodies far apart in size do it; it has its label, tags, thing and posture. A loop gets noticed after some 90 seconds (same page, one author's rule), so anything longer needs a variant.

## 4. The person and the tags on a small screen

| What works | Source | Here |
|---|---|---|
| A count beside each filter; a filter that gives nothing is shown as unavailable | [Shopify](https://shopify.dev/docs/storefronts/themes/navigation-search/filtering/storefront-filtering/storefront-filtering-ux) | "📺 TV · 9". The user asked for this number too |
| What is chosen is seen above the results and taken off with one tap | [Baymard](https://baymard.com/blog/how-to-design-applied-filters) | One line of chosen tags over the list |
| One row that scrolls sideways hides what is past the edge; for many filters, wrap | [SAP, Android](https://www.sap.com/design-system/fiori-design-android/v26-4/components/filter-feedback-bar/usage) | The person's 3 to 6 tags wrap; the whole list of tags is a sheet, not a long row |
| At least 24 px a target, 44 the better level | [W3C](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) | The house rule is 44 (`.claude/rules/interface.md`) |

- **Emoji never alone**: emoji and a word. Emoji look different on each phone and several mean two things. (Judgement; no source found.)
- **Two tags chosen: say which.** Show "both" (TV **and** food) first, then "one of them", with a heading for each. A silent "or" will look like a fault.
- **Numbers as words with a small bar** ("very weak", 3 of 10), and the exact number when it is touched. The user's example mixes units: 1.75 is metres and is not short; write **"1.75 m"** and let "short, usual, tall" come from `heights(age, frame)` (`people.ts:63`).
- The person's card already shows life and traits as a line of text (`lab/engines/page/life.ts:578`): extend that line into chips; do not make a second card.
- Beside each act: how likely for this person ("often", "sometimes", "hardly ever", "never"), worked out by the same function the writer uses, so page and brain never disagree.

## 5. What was not asked for and will be missed

| Thing | Why | Exists? |
|---|---|---|
| Rooms for the brain | Toilet, sink and TV are indoors | **No** (`of-place.ts:194`) |
| Why, in a word | "He watches because he loves it" is the whole point of a character | No; `why` is what, not because |
| Stopping and going on | A knock, rain, the player | Yes (`cut`, `Mind.back`, `write.ts:819`). Goes back to one act, not to a chain's step |
| Two share an act | Watching together is worth more than alone | Yes: scenes, 28 of them. None for TV, smoking or singing |
| Variants | Repeats look dead | Yes: `ALSO`, 23 acts have them |
| Memory | "Again the same programme" | Two who met (`Mind.met`), one day of acts (`lately`), the last 2.5 days of lists. No favourite seat: cheap, add a small pull to the last one used |
| Full hands | Nobody washes with a cigarette in hand | Nearly none: `takes`/`leaves` one row each, and what is left in the hand just disappears. Rule: a two-hand act first puts the thing down; the end of a smoke has its own act (stub it out, in an ashtray) |
| Rain, hour, season | Smoking outside in the rain | Yes: `dry`, `roof`, `wet`, `hours`, `months` |
| Children | No smoking, no drink | `who: 'grown'` exists but is a choice of the row's writer. **Make it a law**: a row with tag smoke or drink without `who: 'grown'` fails its test; a judge's line in `rules.ts`; and a teen counts as a child here (today only `kid` is known) |
| Children near a smoker | It looks wrong at once | No. Rule: none lights up within some metres of a child |
| After the toilet, the sink | The first thing everyone will look for | No: a chain of two (door shut, then wash hands) |
| Someone is in there | Two want one toilet | Yes: `many: 1`. A knock and a wait outside is a cheap and funny scene |
| Manners at the sink | The funny act must stay funny | Rare odds, a rest of days, never with a child there, from behind; and one walks off embarrassed |
| Smoke | A cigarette without smoke is a stick | No act has it. A few soft puffs, in the lab only; a budget question for the game |
| Sound | TV, a flush, a tap, a cough | The moment is known (`mover.hit`), the lab has no sound |
| Light of the screen | At night this is the picture of someone watching TV | The set exists (`furniture/stores.ts:368`), its glass is dark: there is no "on". Lamps have a glow (`furniture/bench.ts:13`). Planner C |
| Neighbours' views | Someone hates smoke, moves away | No. Later: one weight on `notice.ts` |
| Same person again | To show the user the same one tomorrow | Yes: everything is from one number. Print the number and the tags changed by hand |
| Tags without acts, acts without tags | A chip with 0 behind it | No. One test in both directions |

## 6. What to leave out

A planner that thinks up its own steps; a mood number; needs for hygiene, comfort or bladder as **bars** (the toilet is a clock with some slack, every few hours); doing two rows at once; learning; addiction, health or illness from smoking; body tags that change a character; more than one random system; a second person's card; the game itself, until the user has seen the lab.
**In the game smoking is a decision, not a detail**: PEGI's label for drugs, alcohol or tobacco is "always PEGI 16 or PEGI 18", also for a mere reference ([PEGI](https://pegi.info/what-do-the-labels-mean)); ESRB has *Use of Tobacco* and gave it to a Teen game ([ESRB](https://www.esrb.org/ratings/35859/the-occupation/)). Whether a site needs a rating at all I did not check. Advice: smoking and drink stay in the lab.

## Order: something to look at earliest

| Step | What the user sees | Needs |
|---|---|---|
| 1 | **The smoking bench**: one person, an act, a thing; change the cigarette, change the person, "keep this one" | A hold that is swapped by hand (the picture tool does it already: `tool` in `motion/shoot.ts:62`), three smokes, one family |
| 2 | **A random person with their data**, tags as chips with counts, over the acts that exist | Tags on 251 acts and 148 offers; the roll |
| 3 | A tag is changed by hand, and "how likely" moves at once; a written day beside it, with because | `weight` over tags, `because`, cap, never |
| 4 | Toilet and sink in the place outside: a small house with a door that shuts (hidden inside as at `home`), then washing at a pump or basin | A new sort in `INSIDE`: no rooms needed |
| 5 | The wave of new acts, by families | 1 and 2 settled, checks of section 3 in place **before** the wave |
| 6 | Rooms: TV, sofa, kitchen, bathroom | The brain indoors: a piece of work of its own |

Steps 1 and 2 do not wait for one another. Step 6 is last because it is largest, and until then TV acts are seen on the bench of step 1.

## Tasks

| # | Task | Files | After | Checked by |
|---|---|---|---|---|
| D1 | `never` is never; the product of tags capped at 1/6 to 6; a like x3 | `src/life/write.ts` (`canOf`, `weight`, `liked`) | tags (B) | A person with a "never" over 14 days: 0 times. The table of section 1 again. **The game reads this file too**: `src/farm/life/days.test.ts` must hold, or likes keep x1.4 there |
| D2 | Freshness by tag, mild | `write.ts` (`fresh`, `lately`) | D1 | No tag over the ceiling in 40 random people |
| D3 | `because` on a move | `rows.ts`, `write.ts`, `page/life.ts` | D1 | Every written move has one; the line is on the card |
| D4 | The judge: a row or tag too often, smoke or drink by one under 18, no wash after the toilet | `src/life/rules.ts` | tags | Each fault made once on purpose and found |
| D5 | Forty random people told apart by their acts | `rows.test.ts` (as `:244`), loosen `:129` | A's roll | Red when all get the same tags |
| D6 | Fairness of the roll: every one has two likes no body gave; thin food lovers exist; no nudge from body to TV or funny acts | test beside A's file | A's roll | 2000 rolls counted |
| D7 | New checks of motion: whole rounds of long acts, seated and walking, `meets`, the thing through the body, too alike | `motion/act.ts`, `engine.test.ts`, `apart.test.ts` | none | Break one act for each, once |
| D8 | Tag what exists: 251 acts, 148 offers, 28 scenes; list of tags with under 4 acts | rows of B | B's tags | A test in both directions |
| D9 | The six families, one finished example each | `motion/acts/families.ts` | D7 | Checks of D7 and a sheet of pictures |
| D10 | Chains stop and go on at their step; full hands put down first | `write.ts` (`back`, `holds`) | A's chains | `play.property.test.ts` with chains in it |

## What I could not settle

- No source was read whole. Exact formulas (Sims 3's randomness, PERFORM's numbers) are not known to me.
- The x3 was measured with one person in one small place outdoors, by counting, not by asking a viewer. Read three days before fixing it.
- How much a TV, a sofa and a toilet cost the brain indoors: nobody has tried `worldIn` on a room.
- How many of the 108 unused acts are good enough to show: needs one look at a sheet.
- Shadows of Doubt and Red Dead Redemption 2 (the nearest to "a stranger with habits"): nothing useful found by search.

## Risks

- **Rooms are discovered late.** If TV is promised first, everything waits for step 6. Say it to the user now.
- **A change to `src/life` changes the game's strollers and neighbours too.** New fields must mean nothing where a row has none.
- **100 acts, all a little alike.** The check "too alike" before the wave, not after.
- **Tags multiply into a caricature.** Cap, freshness by tag, two likes from elsewhere.
- **The joke at the sink turns sour.** Rare, clothed, from behind, by a playful adult, with a reaction by others; if it is not funny in the picture, it goes.
- **Smoking slides into the game** with the shared rows. It lives in the lab's rows only, and a test in `src/farm/life` says so.
