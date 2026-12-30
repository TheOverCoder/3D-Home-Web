---
paths:
  - "src/lib/interaction.ts"
  - "src/lib/interaction.test.ts"
  - "src/lib/route/**/*"
  - "src/ui/{Hud,ThingTag,ActionGlyph,Compass}.tsx"
  - "src/farm/{Chests,Corner,Dealer,Estate,Garden,Gates,Herd,Mailbox,Market,OrderYard,Places,Visitors,decorScene}.tsx"
  - "src/farm/{useMachine,useProducer,useTool,walkTargets,offers.test}.ts"
  - "src/farm/car/Car.tsx"
  - "src/wilds/{Desert,Gate,Finds,Glades,Lamps,Village}.tsx"
  - "src/home/{Computer,Wardrobe}.tsx"
  - "src/scene/{Door,Lamps,Pickups,Screens}.tsx"
  - "tests/e2e/{02-interactions,10-smart-farm,19-walk-to,25-button}.spec.ts"
---

# The action button and what it offers

## Farm actions (src/lib/interaction.ts)

- One context button (E / the round touch button) offers only what one press does here: what only tells you how
  long, or what is missing, is a status (`verb: 'wait'`, `needs` for pictures); nothing far away (what is ready
  to take out of reach goes on the compass at the top: give its interactable a `ready()`, null until full). It
  never spends coins (building and buying are a price tag, below); at a machine it collects what is done, else opens
  the machine's panel, where jobs are queued (their ingredients go in then). One press does every like thing in reach
  (things whose press does the same share a `same()` key, and only one of them is offered).
- With nothing at all ready to take, the compass marks what could be started instead, paler and with no count: the nearest
  of each kind of `idle()` on an interactable (a dry bed, a bed to sow, a machine whose ingredients are in store, a packed
  order); its picture is a row of the icons. A store with no room (`alert`) does not hold these back. Never while a new
  farm's steps run. A status about a store with no
  room is the one status that can be pressed: it opens that store's panel.
- Reach is measured on the ground, from the edge of a thing's footprint (`box`, half its size each way) or from its
  `position`, within its `radius` (`groundDistance`): a bed is in reach 1.5 m from its frame (`BED_REACH`), and the
  "every like bed" batch uses the same measure. Offered, a thing you look at wins over one only within reach.
- A compass mark tapped walks you there (`src/lib/route`): the stick pushed along a way found on cells asked of the
  physics world (the player's capsule against fixed colliders), until the thing is within reach by that same measure.
  Something new with a fixed collider needs nothing (any change to one makes the cells again); something that blocks
  the way but moves only when you work it (a door that shuts, like the kitchen's) is put into the cells as it stands
  (`physics.ts`).
- On a touch screen a button does what the finger went down on (`holdOffer`, `keepOffer`): its offer stays under the
  finger, up to `REACH_GRACE` past its reach, and the big button's a moment (`KEPT_MS`) after you leave its reach; one
  that no longer stands runs nothing. The press is the finger lifting (`touchend`): a browser makes no click of a tap
  while the other thumb is on the stick, so a new button pressed while walking needs the same.
- The prompt over the button is pictures, not a sentence (`src/ui/Hud.tsx`): an action about a good gives its icon
  `count` (how many one press takes, makes or sells), `coins` where coins change hands, a status `seconds`; one about
  no good its `art` (the gate: the line's picture, `count` of `of` — the 4 of 7 waiting you can serve). The `label`
  stays the words: tests and screen readers read it.
- What can be set about a thing (what a bed always grows) is a gear on the thing you look at, and what it costs to
  build or buy (a staked-out bed, a field) a price tag on it — a coin and the price; both solid things floating over it (`tag()` on its interactable,
  kind `gear` or `price`; `src/ui/ThingTag.tsx`, `G`) — never the button. A price tag opens a confirmation card
  (picture, price, an armed *Build*); a thing for sale offers nothing else (`enabled` false; its tag still shows).
  A bed set to one crop is the one place the button buys without a card: its seeds, with the price on the prompt.
  Nothing plants or spends by itself. A thing with a front and a back that stands back to back with another (a place
  on the shop's shelf islands) gives `front()`: from behind, its tag is never the one shown.
- `tests/e2e/25-button` holds every interactable to this on farms of every kind (today's, plenty, nothing, at
  random): offered as an action, a press changes something, spends no coin without its price on the prompt, and what
  it opens has a button to press (a sale's panel a Sell; a panel that only shows what is inside is listed there). A
  new interactable needs nothing: it is pressed there by being registered.
