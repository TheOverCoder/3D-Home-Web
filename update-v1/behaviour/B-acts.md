# Part B: the tags and the acts

The lab has **251 movements, 148 things to do (offers) and 28 meetings (scenes)**, and none has a tag. TV, smoking, being tipsy and toilets have nothing at all, and nobody sings; work, garden, friends and play are full.
125 movements are named by no offer or scene (108 after "another way of the same act"; a few of those the body plays by itself, as lifting), so part of the gain is rows and not new movement. The toilet, basin, bath, television and bathroom are **already drawn** as furniture: what is missing is a spot the brain can send someone to.
Below: 28 tags, the toilet rules, 100 new acts in ten packs, and how to build them. Counted by loading the rows with a script (30.12); which tag a row gets is my proposal.
## 1. The tags
`src/life/tags.ts` (pure): `TAGS: readonly Tag[]`. An offer or scene says its own tags in full, and does **not** inherit them from the movement: `groom` brushes a cow, and the same movement washes a window and a statue. Movements have tags too, so a press on an emoji shows all three lists.
*Now* = movements · offers · scenes that carry it. *Shown* = different movements seen when it is pressed (tagged, or played by its offers and scenes). *New* = rows of section 4. *Which*: offers; scenes; movements.

| Tag | Hebrew | | On people? | Means | Now | Shown | New | Which there are today |
|---|---|---|---|---|---|---|---|---|
| `tv` | טלוויזיה | 📺 | yes | watches TV, whatever is on | 0 · 0 · 0 | 0 | 10 | nothing |
| `food` | אוכל | 🍽️ | yes | eating and all round it | 4 · 8 · 4 | 12 | 9 | eat soup lunch apple taste campfire bake-out pick-bun; share supper buy queue; eat bite taste carry-plate |
| `cook` | בישול | 🍳 | yes | makes food | 7 · 7 · 0 | 7 | 2 | soup campfire bake-out oven knead rolls taste; –; stir taste fry knead roll pour carry-pan |
| `drink` | שתייה | ☕ | yes | coffee, tea, water | 5 · 2 · 1 | 7 | 5 | tea drink; supper; drink tea drink-up pour carry-cup |
| `sport` | ספורט | 🏃 | yes | moves for the joy of it | 13 · 5 · 1 | 14 | 15 | warm-up stretch jump ball hopscotch; play; swing-arms stretch stretch-side stretch-back jacks press jump jump-star hop rope balance toss throw |
| `looks` | להיראות טוב | ✨ | yes | hair, clothes, mirror | 5 · 1 · 2 | 9 | 14 | glasses; measure photo-two; hair sleeve proud curtsy bow |
| `music` | מוזיקה | 🎵 | yes | sings, plays, hums | 5 · 4 · 2 | 7 | 7 | guitar radio groove hive-song; music hora; guitar snap sway hora groove |
| `dance` | ריקוד | 💃 | yes | dances | 14 · 3 · 3 | 15 | 1 | radio groove show; music hora dance-class; sway hora twist step-touch silly snap disco bop groove pump show charleston reach dab |
| `read` | קריאה וכתיבה | 📚 | yes | books, letters, lessons | 5 · 11 · 2 | 9 | 3 | read letter notices postcard homework grade school teach rehearse spelling bedtime; story lesson; read write read-letter type explain |
| `art` | יצירה | 🎨 | yes | draws, knits, takes pictures | 2 · 10 · 3 | 12 | 2 | draw easel bread-sign photo knit knit-in wool tree-scarf post-scarf stitches; measure scarf photo-two; paint photo |
| `garden` | גינה | 🌱 | yes | grows things | 20 · 14 · 1 | 23 | 0 | water smell hoe plant leaves weeds prune branch gather bouquet sow heap blossom secret; show-flower; pick-flower hoe dig rake hay sow plant dig-low prune hose water water-high water-short pick-high pick-low pull-weed harvest seed smell carry-flowers |
| `animals` | חיות | 🐾 | yes | animals of all kinds | 12 · 14 · 1 | 22 | 1 | cat feed pet fish crumbs ants snail bees bee-water hive-song hive-paint feed-sack whys birdsong; bee-talk; feed milk groom pet pet-low cat-lap lead ride net fish cast carry-reins |
| `fix` | תיקונים | 🔧 | yes | mends and builds | 8 · 13 · 1 | 9 | 1 | paint oil paint-door shutter fix paving seat-mend saw fence-mend fence-scrape fence-paint bike-mend hive-paint; mend; hammer hammer-high hammer-tap fix saw chop paint-wall ladder |
| `clean` | סדר וניקיון | 🧹 | yes | cleans and tidies | 8 · 13 · 0 | 11 | 3 | sweep windows hose gutter skim scrub straighten seat-wipe crumbs-off statue-wash laundry wipe leaves; –; sweep sweep-wide sweep-short wipe-table wash hang dust groom |
| `friends` | חברה | 💬 | yes | talk, greetings, company | 44 · 5 · 10 | 52 | 11 | wave phone knock letter postcard; chat bench greet share supper joke whisper photo-two queue five; wag talk explain listen nod no shrug point me wave wave-big come stop call whisper present thumb phone-call wave-low wave-two wave-fingers wave-brow talk-one talk-beat talk-open talk-clasp talk-round listen-chin listen-fold no-finger shrug-one point-thumb greet refuse rail-call sit-talk shake five pat give receive clasp fold knock |
| `love` | חיבה | ❤️ | yes | hugs, a hand in a hand | 11 · 0 · 4 | 15 | 5 | –; hug hand scarf story; kiss heart hug hug-child hug-up hold-child hold-adult flower flower-bow flower-arm pat |
| `rest` | מנוחה | 🛋️ | yes | sits, lies, does nothing | 13 · 15 · 2 | 22 | 12 | sleep nap armchair sit watch legs lamp under-tree lean clouds still no-hurry warm-hands old-photos read; bench hand; sit sit-back sit-crossed sit-knees floor floor-back meditate lie sleep sleep-side hands-behind rail hug-self |
| `nature` | טבע ושמיים | 🌳 | yes | sky, water, walks | 5 · 16 · 1 | 17 | 0 | stroll look fish wish skip-stone sunset stars clouds birdsong under-tree nature hill drops photo lantern umbrella; stargaze; shade sky fish cast net |
| `phone` | מסכים וטלפון | 📱 | yes | phone, games | 4 · 2 · 1 | 6 | 3 | phone old-photos; photo-two; phone phone-call type photo |
| `play` | משחק ושטויות | 🎈 | yes | plays, at any age | 12 · 19 · 4 | 25 | 10 | tower legs splash puddles ball jump kite ants copy-statue hopscotch hide spy treasure leaf-pile show playground snail skip-stone draw; play statues five dance-class; silly toss throw kite hop jump jump-star swing-legs carry-balloon balance kick count |
| `work` | עבודה וסחיבה | 🧺 | yes | carries, sells, runs errands | 28 · 19 · 4 | 39 | 1 | away groceries flour sell knead cry-bread wipe loaves rolls tray bread-sign wool honey logs stone stall-sack feed-sack kindling marks; buy carry queue bench-move; lift lift-one put-sack put-log put-stone put-crate eased heave rest-load end-front end-back end-lift end-down carry carry-arm carry-bucket carry-crate carry-sack carry-head carry-tray shoulder barrow push carry-low pick-up pick-table drive open |
| `smoke` | עישון | 🚬 | yes | **18+**. Smokes | 0 · 0 · 0 | 0 | 11 | nothing |
| `tipsy` | שתוי | 🍺 | yes | **18+**. Likes a drink, or had one | 0 · 0 · 0 | 0 | 9 | nothing |
| `wild` | משוגע על כל הראש | 🤪 | yes | playful and odd, never an illness | 2 · 4 · 0 | 5 | 8 | statue-bow tree-scarf post-scarf copy-statue; –; silly dab |
| `all` | כל בני האדם | 🧍 | no | everyone, now and then | 15 · 5 · 0 | 18 | 27 | sleep nap eat drink stretch; –; yawn yawn-big stretch stretch-side stretch-back scratch neck sigh hair sleeve shoe brow drink wash think |
| `toilet` | שירותים | 🚽 | no | the toilet, its door, its queue | 0 · 0 · 0 | 0 | 10 | nothing |
| `wash` | רחצה | 🧼 | no | hands, face, teeth | 1 · 0 · 0 | 1 | 4 | –; –; wash |
| `feel` | רגשות | 😊 | no | answers what happened; not chosen as a hobby | 30 · 0 · 1 | 31 | 4 | –; joke; laugh laugh-big laugh-mouth laugh-slap cry cry-floor wipe sad worn think think-temple think-fold surprise surprise-one scared heart cheer cheer-fist clap clap-high clap-low proud stomp angry cold confused win win-fist sigh tap |

- The button shows emoji, word and number ("📺 טלוויזיה 12"): an emoji alone is no name. 42 of the 148 offers have two tags or more already, and 75 of the 100 new acts.
- 14 plain stances and carries stay without one (hips, hip, behind, pockets, heels, belly, kneel, squat, carry-light, carry-umbrella, carry-small, carry-two, cane, chest). A test lists them, so a forgotten tag is not taken for one of them.
- **The 14 traits stay** (`lab/engines/life/lives.ts`, `TRAITS`): a trait is a voice, a way of moving and one known act; a tag is what someone likes. Their meeting in the chances is A's. The game's own small rows (`src/farm/life/rows.ts`) are not touched.
## 2. What everybody does now and then (`all`)

| There and chosen | There as a movement, no row: at most eleven rows, no new movement, **do first** | Missing: section 4 |
|---|---|---|
| sleep, nap, eat, drink, morning stretch | yawn, yawn-big, stretch, stretch-back, sigh, neck, scratch, brow, sleeve, shoe (a stone in it), cold | toilet and all round it, soap, drying, sneeze, cough, nose, itching back, the time, keys, a shoelace, glasses, too hot, hiccup |

- Short (3 to 15 s), and they never push out a real plan: a **clock of their own** (`Offer.every`, 5 to 9 farm hours for the toilet, a guess), not a seventh need. The six needs are in every life's blocks, and a place that cannot answer one is refused (`of-place.ts`, "nowhere for").
- Most need no place: `by: 'here'`, done on the spot between two moves. Today a row must have a sort of spot, so `does` (`write.ts:476`) and `doing` (`rules.ts:197`) learn it.
## 3. Toilets and sinks

| Today | |
|---|---|
| Drawn | `lab/engines/furniture/wet.ts`: toilet (:518, `sit` mark :537), basin (:480), kitchen sink with a place to stand and `wash` (:74); the bathroom (`groups.ts:17`), one person in it at most |
| Privacy | `furniture/acts.ts:106`, `PRIVATE`: the seat mark of a toilet or bath is taken off, nobody is ever shown there. **Kept** |
| Doors, hiding, one at a time | `place/doors.ts` and `life/play.ts` open a leaf, only for spots named `:home`; `INSIDE` is `home` and `road` (`src/life/rows.ts:58`); `open()` (`write.ts:296`) holds a hidden spot to its `many` |
| Not there | A toilet outdoors (none of the yard's 40 kinds), a sort for it, a queue (two who want one spot choose again: WORLD-PLAN, decision 4). **A room is no living place** (`of-place.ts:194`): people live outdoors, and what is indoors is only told |

**How a place says it.** New sorts: `toilet` (in `INSIDE`), `wait` (two spots beside its door, out of the leaf's way), `basin`; `tv` for rooms later.

| Where | What gives it |
|---|---|
| Home | Every home has one, nothing to draw: the row says `by: ['toilet', 'home']`, and `home` is hidden already |
| Town, park, camp, sea | A new yard kind `privy` ("שירותים", drawn by C): a booth with a leaf, a sign, a basin on its side wall. Its row in `YARD` (`sites.ts`): one `toilet`, two `wait`, one `basin`. One for 8 people (a guess) |
| Café; a room | The café's door, if there is no booth. In a room the `toilet` and `basin` pieces; the bathroom's door is what shuts |

**How a person finds one, waits and knocks.** Days are written ahead, so the writer *knows* when the one inside comes out:
1. For each toilet and their own home, never another's: cost = the way + how long it is still taken when they arrive. The least wins.
2. Free: in, the leaf shuts, hidden 20 to 40 s, out.
3. Free within 25 s: first a `wait` spot (`wait-cross`, or `wait-dance` when urgent) until the other's `to`, then in. After 8 s one knock (`knock-wait`), and a line from inside: "תפוס!".
4. Both `wait` spots taken, or longer: the next one, then home.
5. After it `then: { offer: 'wash-soap' }` at a `basin` or `well` within 15 m; the tidy always, others nine in ten (A may move it). At home it is told, not shown.

**No toilet and no home there:** out by the road's end (`road`, there today) and back. Never behind a tree. So nobody is stuck, and a farm yard with one house works. New faults for the judge: `queue` (waits for a free one, or over 60 s) and `then`; two inside is `taken` already.

**The funny exception, `sink-odd`.** All of it holds in the row and in the judge, not only in the drawing:
- 18 or more **and** the tag `wild` or `tipsy`; for anyone else the chance is 0, not small. No toilet to be had within 30 s; then it is one row of A's rare throw for the day, and once in seven farm days in a place at most (a guess). Nobody under 18 within 12 m.
- Seen: dressed, from behind, facing the wall, one hand on it and one behind the head, whistling, a look over each shoulder. No hand goes to the clothes and there is no water, so there is nothing to see from any side; the page's camera opens behind (`seen: 'back'`).
- The joke is what follows: someone sees (`surprise`, `laugh-mouth`), they jump, say "חשבתי שזה השירותים!", scrub the sink (`scrub` is there) and wash their hands.
## 4. The hundred acts
Body: S standing, C chair, F floor, W over a walk, 2 two people. Who: **18** adults only (22), 13 from thirteen (8), – anyone (70). `piece:` is a shared piece of section 5. The object is C's family or a member of it; those not in C's list yet are asked for here. Left out on purpose: sitting on the toilet (the door is shut), drugs, a fight.

| Pack | Id | Hebrew | Tags | Body | Object | Builds on | Who | Good when |
|---|---|---|---|---|---|---|---|---|
| 1 | smoke | לוקחים שאיפה בנחת | smoke, rest | W | cigarette (any of the family) | piece:toMouth | **18** | slow draw, a pause, the breath goes aside; the same act with cigar, pipe, vape |
| 1 | smoke-light | מדליקים | smoke | S | cigarette, lighter | drink (left hand cups) | **18** | it stays in the lips while both hands work |
| 1 | smoke-tap | מאפרים | smoke, clean | S | cigarette, ashtray | tap | **18** | one finger taps; the ash falls in the tray, not on the shoe |
| 1 | smoke-out | מכבים | smoke, clean | S | cigarette, ashtray | pick-table | **18** | pressed and turned twice; the hand leaves empty |
| 1 | smoke-talk | מדברים עם סיגריה ביד | smoke, friends | W | cigarette | talk-beat | **18** | the free hand talks, the other stays low and away |
| 1 | smoke-lean | מעשנים שעונים על הקיר | smoke, rest | S | cigarette, wall | fold, sit-back | **18** | one sole flat on the wall, back on it, no gap |
| 1 | smoke-sit | מעשנים בישיבה | smoke, rest | C | cigarette, ashtray | sit-knees | **18** | elbow on the knee between two draws |
| 1 | smoke-nervous | סיגריה עצבנית | smoke, feel | S | cigarette | smoke, tap | **18** | three short draws to one of the calm one; the foot never rests |
| 1 | smoke-roll | מגלגלים סיגריה | smoke, art | C | papers, rolled | write | **18** | both thumbs roll, a look at the result |
| 1 | smoke-cough | שיעול של מעשנים | smoke | S | cigarette | laugh-mouth | **18** | into the elbow, the hand with the cigarette held far out |
| 2 | tv-watch | רואים טלוויזיה | tv, rest | C | remote, television | sit-back, piece:watching | – | eyes do not leave the screen; small nods at it |
| 2 | tv-zap | מזפזפים | tv | C | remote, television | tv-watch | – | arm out, thumb presses, a bored tilt of the head |
| 2 | tv-snack | נשנוש מול הטלוויזיה | tv, food | C | bowl, television | piece:toMouth, tv-watch | – | the hand finds the mouth and the bowl without a look |
| 2 | tv-lean | משחק מותח | tv, sport | C | television | sit-knees | – | on the seat's edge, hands gripped, leans with the ball |
| 2 | tv-goal | גול! | tv, sport, feel | C | television | cheer | – | up from the seat with both arms, and down again |
| 2 | tv-doze | נרדמים מול הטלוויזיה | tv, rest | C | remote, television | sit-back, sleep | – | head sinks, jerks up, pretends |
| 2 | tv-cry | סרט עצוב | tv, feel | C | tissue, television | wipe | – | tissue to the eye, eyes back to the screen |
| 2 | tv-floor | טלוויזיה על השטיח | tv, play | F | television | lie | – | on the belly, chin in both hands, feet swing |
| 2 | tv-fix | מתקנים בדפיקה | tv, fix | S | television | hammer-tap | – | two knocks on its top, a step back, a look |
| 2 | gamepad | משחקים עם שלט | phone, play | C | gamepad, television | sit-knees | – | the body steers with the hands |
| 3 | wait-cross | מתאפקים | toilet, all | S | privy | hip | – | knees together, small bobs, a brave smile |
| 3 | wait-dance | ריקוד התור | toilet, all, wild | S | privy | step-touch | – | foot to foot, eyes on the door |
| 3 | knock-wait | דופקים ומחכים | toilet, all | S | privy | knock | – | knocks, ear near the door, steps back |
| 3 | door-in | נכנסים וסוגרים | toilet, all | S | privy | open, motion/open.ts | – | hand on the handle the whole way; the leaf shuts behind |
| 3 | door-out | יוצאים בהקלה | toilet, all | S | privy | sigh | – | shuts it, one long breath, pulls the shirt straight |
| 3 | flush | מורידים את המים | toilet, all | S | toilet | pick-high | – | lid down; one hand to the button or chain, seen from behind |
| 3 | air-out | מאווררים | toilet, all, wild | S | privy | stop | – | a hand waves before the nose, an innocent look |
| 3 | paper-out | נגמר הנייר | toilet, all | S | paper-roll, privy | call | – | only an arm and an empty roll come out of the door |
| 3 | hurry | הליכה דחופה | toilet, all | W | – | step-touch | – | quick short steps; reads as hurry and not as a run |
| 3 | sink-odd | טעות בכיור | toilet, wild, tipsy | S | basin | behind, look round | **18** | from behind, one hand on the wall, one behind the head (section 3) |
| 4 | wash-soap | שוטפים ידיים בסבון | wash, all, clean | S | soap, basin | wash, piece:atBasin | – | soap, between the fingers, rinse, two shakes |
| 4 | dry-towel | מנגבים במגבת | wash, all | S | towel | dust | – | both sides, and it goes back on its bar |
| 4 | face-splash | שוטפים פנים | wash, all | S | basin | wash | – | bent over the basin, hands stop at the face |
| 4 | teeth | מצחצחים שיניים | wash, all, looks | S | toothbrush, basin | piece:toMouth | – | short strokes; the other hand on the basin |
| 4 | comb | מסתרקים | looks | S | comb, mirror | hair | – | follows the head's round, never through it |
| 4 | shave | מתגלחים | looks | S | razor, mirror | wash | **18** | chin up, slow, a turn to the other cheek |
| 4 | lipstick | שפתון | looks | S | lipstick, mirror | piece:toMouth | 13 | close to the glass, lips pressed, a smile |
| 4 | perfume | בושם | looks | S | perfume | heart | 13 | neck, neck, wrist |
| 4 | mirror-pose | פוזות מול המראה | looks, sport | S | mirror | proud | – | two poses and a wink; warm, not vain |
| 4 | outfit | בודקים איך זה יושב | looks | S | mirror | curtsy, sleeve | – | smooths the front, looks over one shoulder |
| 5 | squats | סקוואט | sport, looks | S | – | squat | – | heels stay down, back straight, arms out |
| 5 | curls | משקולות | sport, looks | S | dumbbell | lift-one | 13 | the elbow stays at the side; the last one is hard |
| 5 | jog-spot | ריצה במקום | sport | S | – | hop | – | light, even, no foot slides |
| 5 | box | אגרוף באוויר | sport | S | – | throw | – | guard up at the chin between punches |
| 5 | yoga-tree | יוגה: עץ | sport, rest | S | – | balance | – | one foot at the other knee; a small wobble is mended |
| 5 | plank | פלאנק | sport, looks | F | – | press | – | a straight line from head to heel, a shake at the end |
| 5 | sit-ups | כפיפות בטן | sport, looks | F | – | lie | – | hands by the ears, elbows not through the knees |
| 5 | skip | קופצים בחבל | sport, play | S | skipping-rope | jump | – | the rope passes under both feet, and over the head |
| 5 | keep-up | הקפצות כדור | sport, play | S | ball | kick | – | knee, foot, knee; the arms balance |
| 5 | breath | נשימה אחרי מאמץ | sport, all | S | – | sit-knees | – | hands over the knees, the back rises and falls |
| 6 | ice-cream | גלידה | food | W | ice-cream | piece:toMouth | – | tilts the head to it, catches a drip |
| 6 | sandwich | כריך בשתי ידיים | food | C | sandwich | bite | – | both elbows up, a big bite, crumbs brushed off |
| 6 | noodles | קערת אטריות | food | C | noodles | eat | – | bowl near the chin, a long slurp |
| 6 | pizza | פיצה | food, friends | S | pizza | piece:toMouth | – | the slice folded, head back for the tip |
| 6 | belly-full | שבעים | food, rest | C | – | sit-back, belly | – | leans back, two pats, a sigh of joy, whatever the body |
| 6 | fridge | מה יש במקרר | food, all | S | fridge | motion/open.ts | – | door open, looks, shuts, opens again |
| 6 | chop-veg | חותכים ירקות | cook, food | S | knife | knead | 13 | the other hand's fingers are behind the knife |
| 6 | salt | עוד קצת מלח | cook, food | S | salt, stove | taste | – | taste, thought, a pinch from high |
| 6 | first-coffee | הקפה הראשון | drink, rest | S | cup | tea | 13 | two hands round it, breath on it, eyes shut |
| 6 | bottle | לגימה מהבקבוק | drink, sport, all | W | bottle | drink-up, piece:toMouth | – | head back, wipes the mouth with the wrist |
| 7 | beer-sip | לגימת בירה | tipsy, drink | S | beer | drink, piece:toMouth | **18** | foam wiped off the lip |
| 7 | wine-swirl | יין בכוס | tipsy, drink, looks | C | wine-glass | sit-crossed, tea | **18** | turns the glass, smells, a knowing nod |
| 7 | tipsy-stand | מתנדנדים קלות | tipsy | S | – | heels, piece:unsteady | **18** | sways, catches it, proud of it; the feet do not slide |
| 7 | tipsy-walk | הליכה מתפתלת | tipsy | W | – | balance, piece:unsteady | **18** | the trunk wanders, the way itself stays on its list |
| 7 | tipsy-sing | שרים לבקבוק | tipsy, music | S | beer | sway | **18** | the bottle is a microphone, arm out at the end |
| 7 | lamp-hug | מחבקים את הפנס | tipsy, love | S | lamp | hug-up | **18** | cheek and arms on the post, not in it |
| 7 | statue-chat | ויכוח עם פסל | wild, friends | S | statue | talk-beat | – | says, waits for an answer, is offended |
| 7 | air-guitar | גיטרת אוויר | wild, music | S | – | guitar | – | clearly no guitar there; knees bend at the solo |
| 7 | chicken | הליכת תרנגולת | wild, animals, play | W | – | silly | – | elbows flap, the head goes first |
| 7 | bucket-hat | דלי על הראש | wild, play | S | bucket | carry-head, wave-brow | – | on the head and not in it; a salute |
| 8 | sneeze | אפצ'י | all | W | – | laugh-mouth | – | the breath in, then into the elbow |
| 8 | cough | משתעלים | all | W | – | laugh-mouth | – | two short ones into a fist |
| 8 | nose-blow | מקנחים את האף | all | W | tissue | wipe | – | two hands, a look aside, into the pocket |
| 8 | back-scratch | מגרדים בגב | all | S | – | stretch-back | – | cannot reach, tries the other way, bliss |
| 8 | watch-look | מה השעה | all, work | W | watch | sleeve | – | the wrist turns up, the eyes go to it |
| 8 | keys | איפה המפתחות | all | S | keys | pockets | – | front, back, again front; found |
| 8 | tie-shoe | קושרים שרוך | all | S | – | kneel, fix | – | one knee down, hands at the shoe and not through it |
| 8 | glasses | מנקים משקפיים | all, read | S | glasses | dust | – | breath, cloth, held to the light, back on |
| 8 | hot | חם לי | all | W | – | brow | – | collar pulled, a hand fans |
| 8 | hiccup | שיהוק | all | W | – | laugh-mouth | – | small jumps not in time; holds the breath; again |
| 9 | sing | שרים | music | W | – | present, talk-open | – | mouth moves, a hand on the chest, one long note |
| 9 | sing-mic | שרים למיקרופון | music, looks | S | mic | sway, piece:toMouth | – | it stays by the mouth when the head turns |
| 9 | whistle | שורקים | music, all | W | – | pockets | – | hands low, the head keeps the time |
| 9 | drum | מתופפים | music, play | C | sticks | snap | – | left and right not alike, heel keeps the beat |
| 9 | flute | מנגנים בחליל | music | S | flute | kiss, piece:toMouth | – | both hands on it, fingers move, the body sways |
| 9 | newspaper | קוראים עיתון | read, rest | C | newspaper | read | – | wide arms, shakes it straight, turns the page |
| 9 | crossword | תשבץ | read, rest | C | pencil, newspaper | write, think | – | pencil taps, stops, writes fast |
| 9 | selfie | סלפי | phone, looks | S | phone | photo, wave-two | 13 | arm high, three faces, checks the picture |
| 9 | text-fast | מתכתבים | phone, friends | W | phone | phone | 13 | two thumbs, a laugh at the screen |
| 9 | knit-real | סורגים | art, rest | C | needles | type | – | the points cross and part; today knitting is played by `type` |
| 10 | clink | לחיים | tipsy, drink, friends | 2 | wine-glass, beer | give, drink | **18** | the glasses meet at one height, eyes too |
| 10 | light-other | אש בשבילך | smoke, friends | 2 | cigarette, lighter | give, smoke-light | **18** | one cups the flame, the other bends to it |
| 10 | tv-two | רבים על השלט | tv, friends, play | 2 | remote, television | give, tv-watch | – | one remote, never in two places |
| 10 | arm-wrestle | הורדת ידיים | sport, friends | 2 | table | shake | 13 | elbows stay on the table, strength decides (`load.ts`) |
| 10 | shoulder-rest | ראש על הכתף | love, rest | 2 | bench | sit | – | the head lies on it, at any two heights |
| 10 | slow-dance | ריקוד צמוד | love, dance | 2 | – | pair `dance` | **18** | one turn, four feet, none stepped on |
| 10 | comfort | מנחמים | love, feel | 2 | – | pat, cry | – | the hand on the back, a pause, a nod |
| 10 | chess | שחמט | play, friends | 2 | chess piece, table | pick-table, think | – | one moves, the other suffers |
| 10 | secret-shake | לחיצת יד סודית | friends, play, wild | 2 | – | five, shake | – | three meetings of hands in time |
| 10 | walk-home | עוזרים לחבר הביתה | tipsy, friends, love | 2 | – | pair `walk`, piece:unsteady | **18** | an arm round the shoulder, in one step |
## 5. All of it in one wave
**First, by one agent; nobody starts before it is in:** (1) the rows' shape of section 6; (2) pieces in `lab/engines/motion/pieces.ts`, tried on four bodies: `toMouth` (22 of the 100 end at the mouth), `atBasin`, `watching`, `unsteady` (a sway that never moves a standing foot); (3) two grips that are missing, C's C3 and C5: **between the lips**, and **between two fingers** (fingers have one joint: a pencil sits in the fist today, ISSUES.md, and a cigarette would too); (4) C's objects, or two agents make two of each; (5) ten empty packs already joined; (6) the checker `node lab/engines/shoot/pack.mjs <pack>`: numbers and one sheet, with a lock so that two sheets at most are drawn at once.
```
lab/engines/packs/index.acts.ts, index.rows.ts   all ten names, written once by the lead; rows bring no three.js
lab/engines/packs/pack.test.ts                   every check below, over every pack (the lead)
lab/engines/packs/<pack>/acts.ts, rows.ts, shots.ts   movements; offers, scenes, words, tags; what to picture: its agent's, nobody else's
```
`motion/acts.ts` takes the packs' acts last (the older keep their place and their bodies in the tests), and `ALL` in `life/events.ts:94` their rows. What sits in shared tables today (`ALSO`, `SUIT`, `CARRIED`, `USED`, `GRIPS`) a pack says in its own `acts.ts` and the index joins. No pack adds itself to `MORE` or `ENDS` in `apart.test.ts` (acts let off): the act is mended. So ten agents never touch one file; what they need outside goes in the report.

**What holds each pack together:** 1 hand to mouth, thin things, both new grips, the age wall: **the pilot**. 2 a seat and eyes on one point. 3 a door and a hurry (its rows need section 3 built). 4 standing at a basin or mirror. 5 the whole body, feet off the ground. 6 bowls and big bites. 7 balance. 8 small things over any stance: the easiest. 9 two hands on one thing. 10 two bodies that touch: alone owns `motion/pair.ts`, and comes last. **An agent delivers:** ten movements; for each an offer or a role in a scene (what no row names is never played), with tags, both genders and asides; a sheet it looked at itself; the checker with no line in it; 15 lines on what is weak.

| A bad act | Caught by | |
|---|---|---|
| A foot slides or sinks, a joint jumps | `motion/engine.test.ts`: 1 cm, 6 mm | There, but **one** body an act, and 5 s of it at most (D): packs run the whole round and its seam on a child, slim, strong, heavy |
| An arm in the body; a hand not where it is sent; a bad row or ending | `apart.test.ts` 3 cm, 4 bodies; `use.test.ts` 6 cm; `life/rows.test.ts` | There |
| The object floats by the hand | its grip against the palm, every frame it is held: 2 cm | New |
| The cup stops short, or enters the face | `Act.meets`: at that moment C's `touchOf`: 1 cm from the lips (ear, neck: 2.5), never inside the head | New |
| It looks like another act | mean largest joint difference over a round, against every other act: at least 0.35 rad (0.15 for a declared way of one) | New. Tried today: median 0.78, a tenth under 0.34; `put-log` = `put-stone` (0), `nod` and `listen` 0.09. All against all: 10 s |
| It hardly moves | some joint turns 0.1 rad in a round, unless it says `still` | New. Least today 0.02 (sit-back, squat) |
| A child gets what is for adults | `smoke` or `tipsy` without `from: 18` is red; fault `age`; the page refuses it | New. **`who: 'grown'` is not enough**: it means "no child", so one of 15 passes |
| Nobody can tell what it is, or not on a phone | another agent names each from a sheet without names, one of six words, people 90 pixels high; wrong twice: back | New |

**Ten agents or fewer? Ten packs, but not ten at once: 1, then 5, then 4, and a judge who made none of them.** This computer has 4 cores and draws in software: ten would wait for each other and fall on time limits. The pilot will change the shared part, which is one mend after one pack and ten after ten. Ten acts is about one agent's fill (a judgement). Better tools do more than more agents: 22 acts share one piece, and the numbers spare rounds of looking. The Hebrew of all packs is read by one: the lead.
## 6. Contracts
```ts
type Tag = { id: string; label: string; emoji: string; means: string; on: 'who' | 'act' | 'both'; from?: number }
// Offer and Scene (B)
tags: readonly string[]; from?: number; only?: readonly string[]   // youngest age, 18 for smoke and tipsy; has one of these tags (sink-odd)
every?: readonly [number, number]; then?: { offer: string; odds: number }; by: readonly Sort[] | 'here'   // farm hours between two times of it
clearOf?: { under: number; m: number }      // nobody younger within so many metres (smoke: 18, 6; a guess)
// Act (B)
tags?: readonly string[]; from?: number; seen?: 'back'; still?: true; needs?: { fam: string; at: 'sit' | 'stand' | 'behind' }   // needs: C's
meets?: readonly { u: number; hand: 'L' | 'R'; what: 'mouth' | 'ear' | 'neck' | 'wall' | 'thing' }[]   // when; C's touchOf measures how near
// Person (A)
age?: number; tags?: Readonly<Record<string, number>>   // strength; smoke and tipsy never under 18, whoever writes it
```
- **A**: turns person's tags × row's tags into a chance, owns `every` in the chooser, and says whether `tipsy` is a taste, a passing state or both. I only ask: is it on now? One thing to settle with A: a row is rare because it has `odds`, **not** because of the tag `wild`; else four rows of today (`statue-bow`, `copy-statue`, `tree-scarf`, `post-scarf`) all but vanish, and the queue's dance with them.
- **C**: families, `needsOf`, `refOf`, `Hold.hand: 'mouth'`, `Grip.pinch`, `IN.lips`, `touchOf`, puffs, the page: C's names are used here. Two asks: the booth `privy` in `buildings/yard.ts`, and **C8 and pack 1 are one job**: C's eight smoking acts are eight of its ten, in `packs/smoke/` and not in `motion/acts/smoke.ts`. **D**: numbers on how often small acts come replace my guesses.
## Tasks

| # | What | Files | After | Checked by |
|---|---|---|---|---|
| B1 | Tags, the rows' new fields, the judge's new faults (one change with A1) | `src/life/{tags,rows,rules}.ts` | – | each fault made once on purpose |
| B2 | Tags on 148 offers, 28 scenes, 251 movements | `life/{offers,scenes}.ts`, `motion/acts/*` | B1 | every row has one; the plain list is exact |
| B3 | Rows for idle movements, `by: 'here'`, `every` | `offers.ts`, `src/life/write.ts` | B1, A's chooser | hunter; no missed meals |
| B4 | Toilets: sorts, sites, cost, wait, `then` | `src/life/{rows,write}.ts`, `life/{sites,of-place,play}.ts`, `place/{doors,themes}.ts` | B3, C's booth | one toilet, 16 people, 14 days: no fault; a place with none |
| B5 | Pieces, `meets` | `motion/{pieces,act}.ts` | C3, C5 (the grips) | four bodies, `touch.test.ts` |
| B6 | Empty packs, index, pack test, sheet tool | `packs/*`, `shoot/pack.mjs` | B1, B5 | a bad act for each check |
| B7 | Pack 1, the pilot (is C8) | `packs/smoke/` | B6, C6 | **the user looks** |
| B8 | Packs 2, 4, 5, 6, 8; then 3, 7, 9, 10 | `packs/<own>/`; 10 also `pair.ts` | B7; 3 after B4 | pack test, the judge |
| B9 | A television in a made room gives `tv-watch` on its sofa | `furniture/acts.ts` (`AT`) | pack 2 | 20 living rooms in pictures |
| B10 | `sink-odd` in the brain, who sees, what follows | `packs/toilet/rows.ts`, `write.ts` | B4, B8 | never under 18 or without the tag, once in seven days |
| B11 | All joined, the Hebrew read | – | B8 | hunter; time to write two days against today's |
## What I could not settle
- **Living inside rooms.** TV, stove and bathroom acts show on the page and in made rooms, but nobody *lives* there until `of-place.ts` takes a room: a task of its own. Without it they are told ("ראה טלוויזיה בבית"), not seen. The user should know.
- How often, how many people a toilet, the odds of the exception: guesses, tuned on written days. Whether `wild` is one tag or two (playful for all, odd for adults): I kept one, with the adult part in `from`.
- Whether a cigarette looks right between fingers of one joint. The pilot tells; if not, a second joint touches every hand.
## Risks
- **Every written day changes** when 100 offers come in (same number, another day): fine in the lab, the frozen sample stays.
- With many rows the best always won and sixty were never seen (WORLD-PLAN, wave 2). At some 260 count again: every row done at least once in 100 towns. The writer tries each offer at each spot: about 1.7 times the choosing (not measured).
- People may grow alike: the test that tells the five apart by their acts (over 0.6 right) may fall; then the `all` rows are too many. Smoke and drink are walled at 18, but whether they ever leave the lab is the user's yes.
