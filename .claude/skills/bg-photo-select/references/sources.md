# Where the pictures and the numbers come from

Three kinds, and they are not equal. **Research**: MultiPic, Díez et al., Iconary; people were asked. **Professional**: ARASAAC,
Mulberry, Sclera, Tawasol, Jellow, PiCom; made to be understood, but nobody measured each picture. **Habit**: the four icon sets.
The people of Díez et al. are Spanish; most of what they were shown is not bound to a language, but another culture may read some of
it differently.

| Source | What it holds | What people did | Licence | Fetched from |
|---|---|---|---|---|
| [MultiPic](https://www.bcbl.eu/databases/multipic/) (Duñabeitia et al. 2018, [2022](https://doi.org/10.6084/m9.figshare.19328939.v9)) | 750 colour drawings of things | named each drawing; 500 of them in 35 languages and varieties, Hebrew too | **none stated**, only a request to cite: look at them, never copy or host them | `www.bcbl.eu`, `ndownloader.figshare.com` |
| [ARASAAC](https://arasaac.org), the Government of Aragon, drawn by Sergio Palao | 13,900 pictograms of things, qualities and acts | made for people who speak by pictures | CC BY-NC-SA: **not in a product that is sold** | `api.arasaac.org`, `static.arasaac.org` |
| [Díez et al. 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11533329/) | 1,525 of the ARASAAC pictograms | 248 people wrote one word for each, never told what it stands for | CC BY | in `data/tested.json` |
| [Iconary](https://github.com/allenai/iconary) (Clark et al. 2021) | 70,000 games in which one drew a phrase with small icons and another guessed it | chose what to draw, and guessed | Apache 2.0 (the code and data; the icons are only shown) | counts in `data/drawn.json`; icons from `ai2-vision-pictionary.s3-us-west-2.amazonaws.com` |
| [Mulberry](https://mulberrysymbols.org) | 3,400 symbols, with many qualities | made for people who speak by pictures | CC BY-SA | `codeload.github.com` |
| [Sclera](https://www.sclera.be), Tawasol, [Jellow](https://jellow.org), PiCom, through [Global Symbols](https://globalsymbols.com) | four more collections, each by a hand of its own | made for people who speak by pictures | CC BY-NC, CC BY-SA, CC BY-NC-SA, CC BY-NC | `globalsymbols.com` |
| Lucide, Phosphor, Tabler, Material Design Icons | the signs of screens and the words they are filed under | nothing: a habit of designers | ISC, MIT, MIT, Apache 2.0 | `registry.npmjs.org` |

Everything is fetched once into `~/.cache/bg-photo-select` (`BG_PHOTO_CACHE` changes the place). A host the network refuses is named
at the end of the run; the rest goes on without it, with fewer voters. Ask for the hosts to be allowed rather than go on with two.

`BG_PHOTO_LANG` sets the language of the words (two letters: `fr`, `ar`, …); without it Hebrew letters mean Hebrew, anything else
English. The senses after `=` are always in English: it is the one language all the sources share.

## Why these weights

- **Two thirds** is the bar: Díez et al. quote ISO's demand that 67% understand a symbol. A picture that passed it is worth two or
  three that nobody was asked about. Under one third, people mostly saw something else, so it counts half.
- **One collection, one vote for an idea.** Variants by one hand are not independent. Different hands arriving at one idea are.
- **Only the picture that was really shown is marked as tested.** The table of Díez et al. names its pictures by word, so it is
  joined only where one picture has that name (775). For the others the number is told in the text, as a hint, and gives no weight.
- **The word people used has to be the asked one.** In MultiPic a drawing may be named by everybody, but by another word (a paper bag
  is שקית, not תיק): then it gives no extra weight.
- **Iconary** counts double or triple only for an icon used in at least half of 40 games or more, over ten different phrases, by
  people whose partner then found the word at least two thirds of the time. Fewer, and what is seen belongs to the phrase
  ("fast food") and not to the word.

## What is set aside, and why

A search by name finds pictures of other things with the same name. They are not deleted, since the filter goes by names only.

- **Another meaning.** The English name fits, but the collection's own name in the asked language does not: *play* is a game and a
  theatre. Asked only where the collection has names in that language.
- **Another kind of word**, an act where a thing was meant, by what ARASAAC says of its pictograms, and Mulberry of its acts. The
  others file these too loosely to be trusted.
- **A question** ("who is it?"), and **only near it**: the word is a part of a longer name.
- **Iconary** gives only what belongs to the word. An icon stays when people picked it in at least four of ten games of this word, and
  five times more often than in general, and pointers and helpers that go with everything (arrows, a stick, a finger) are dropped. When several icons
  together made the partner guess, none of them alone counts as tested.
- **Signs of screens** are shown only when at least three of the four sets use the same idea for the word, one from each.

## What is not here, and why

- In Global Symbols there is more. Left out: what a machine made (it is no evidence of what people see), OpenMoji (emoji),
  Blissymbolics (signs that are learnt), and collections built on ARASAAC's drawings (the same vote twice).
- [IPNP](https://crl-experiments.ucsd.edu/ipnp/), 275 drawings of acts: the pictures need a login.
- [Hirosh et al. 2025](https://osf.io/2nwzm/) (Hebrew), [the 800 photographs](https://osf.io/r3hbz/): their site refuses automated clients.
- [BOSS](https://manynorms.wordnorms.com/datasets/Brodeur2014), [LinguaPix](https://linguapix.uni-mannheim.de/frontend/web/index.php): their sites could not be reached, or need a registration.

## Making the tables again

`scripts/build_data.py` says which files it needs and makes both tables of `data/`.
