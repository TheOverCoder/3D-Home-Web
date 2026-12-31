# Where the pictures and the numbers come from

Three kinds, and they are not equal. **Research**: MultiPic, Díez et al., Paolieri and Marful, the emoji study, the photographs of Moreno-Martínez and Montoro; people were asked.
**Professional**: ARASAAC, Mulberry, Sclera, Tawasol, Jellow, PiCom; made to be understood, but nobody measured each picture.
**Habit**: the four icon sets.

| Source | What it holds | What people did | Licence | Fetched from |
|---|---|---|---|---|
| [MultiPic](https://www.bcbl.eu/databases/multipic/) (Duñabeitia et al. 2018, [2022](https://doi.org/10.6084/m9.figshare.19328939.v9)) | 750 colour drawings of things | named each drawing; 500 of them in 35 languages and varieties, Hebrew too | **none stated**, only a request to cite: look at them, never copy or host them | `www.bcbl.eu`, `ndownloader.figshare.com` |
| [ARASAAC](https://arasaac.org), the Government of Aragon, drawn by Sergio Palao | 13,900 pictograms of things, qualities and acts | made for people who speak by pictures | CC BY-NC-SA: **not in a product that is sold** | `api.arasaac.org`, `static.arasaac.org` |
| [Díez et al. 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11533329/) | 1,525 of the ARASAAC pictograms | 248 people in Spain, about 60 a picture, wrote one word for each, never told what it stands for | CC BY | in `data/table/spanish.json` |
| [Paolieri and Marful 2018](https://doi.org/10.3389/fpsyg.2018.02538) | ARASAAC pictograms too | 39 people in Spain wrote a word for each | CC BY | the same file |
| Photographs: [Moreno-Martínez and Montoro 2012](https://doi.org/10.1371/journal.pone.0037527), [Navarrete et al. 2019](https://doi.org/10.1371/journal.pone.0209524) | 360 colour photographs of things, animals and nature on white | wrote what they saw: 236 people in Spain, 255 in Italy, each a part of the photographs | CC BY | the search page keeps the 152 that are used |
| [Częstochowska et al. 2022](https://github.com/epfl-dlab/emoji-ambiguity) | 1,319 emoji | 25 to 30 people in the USA wrote a word for each | **none stated**: only the shares are kept | `raw.githubusercontent.com`, when the table is made again |
| [Twemoji](https://github.com/twitter/twemoji) | the emoji as they are shown here: another drawing than the one tested, compared by eye, and left out where it is really different | nothing | CC BY 4.0 | `raw.githubusercontent.com` |
| [Mulberry](https://mulberrysymbols.org) | 3,400 symbols, with many qualities | made for people who speak by pictures | CC BY-SA | `codeload.github.com` |
| [Sclera](https://www.sclera.be), Tawasol, [Jellow](https://jellow.org), PiCom, through [Global Symbols](https://globalsymbols.com) | four more collections, each by a hand of its own | made for people who speak by pictures | CC BY-NC, CC BY-SA, CC BY-NC-SA, CC BY-NC | `globalsymbols.com` |
| Lucide, Phosphor, Tabler, Material Design Icons | the signs of screens and the words they are filed under | nothing: a habit of designers | ISC, MIT, MIT, Apache 2.0 | `registry.npmjs.org` |

Everything is fetched once into `~/.cache/bg-photo-select` (`BG_PHOTO_CACHE` changes the place). A host the network refuses is named
at the end of the run; the rest goes on without it, with fewer voters. Ask for the hosts to be allowed rather than go on with two.

`BG_PHOTO_LANG` sets the language of the words (two letters: `fr`, `ar`, …); without it Hebrew letters mean Hebrew, anything else
English. The senses after `=` are always in English: it is the one language all the sources share.

## The table, and how far to trust each study

`data/read.json` holds 1,455 meanings: the Hebrew forms, the English, and the pictures. A picture stands under the word that people
**wrote** on seeing it, never under the name its maker gave: 122 of the pictograms Díez et al. tested passed under another name than
their own. Every winner was looked at, and one that shows another thing with the same name was taken out. 995 meanings have a picture
at least half of the people named so (814 of them two thirds), 445 only a drawing chosen by eye, 28 only a sign of screens.

- **MultiPic in Hebrew**: 500 drawings of things, 436 of them named alike by two thirds or more. The nearest to a Hebrew reader.
- **Díez et al.** against Paolieri and Marful, on the 194 pictures both tested: the same first word for 35 of 40 at 67% and over, for
  39 of 45 between 50% and 67%, but only for 52 of 109 under 50%. So nothing under half is taken.
- **The photographs** (`Photo`): the same 360 were named by people in Spain and by others in Italy, each photograph by a part of them. Of
  237 that two thirds of the Spaniards named alike, 155 passed two thirds in Italy too; only those are taken, less four left out by eye (and a
  piano whose file is named otherwise): 152. The number shown is the lower of the two. A photograph tells what the thing looks like, not how to draw it, so a
  drawing that passed goes before it; it leads only where no drawing passed. Things, animals and nature only, no acts.
- **From Spanish to Hebrew**, on MultiPic, which asked both: of the drawings two thirds of Spaniards named alike, 96% passed half in
  Hebrew and 88% passed two thirds. This is known for things only: no study asked Hebrew speakers about acts and qualities.
- **The emoji study** is the least of the three: few people a picture, in American English, and another drawing.

**The drawings chosen by eye** were shown, small and without a word, to an agent that was not told what they are. It found the word (or
one near it) for most; for 64 it did not, and other drawings of those words were shown to a second one: 28 were replaced, and 29 bear
`!` in `picks.txt` (`hard` in the table): keep the word beside them. How much such a reader is worth was measured beside it, on 54 pictures
people had been asked about: of 27 that people read it read 26, but of 27 that people did not it still "read" 13. So what it misses is
suspect, and what it reads is not thereby tested.

## Why these weights

- **Two thirds** is the bar: Díez et al. quote ISO's demand that 67% understand a symbol. A picture that passed it is worth two or
  three that nobody was asked about; between half and two thirds, one and a half.
- **One collection, one vote for an idea.** Variants by one hand are not independent. Different hands arriving at one idea are.

## What is set aside, and why

A search by name finds pictures of other things with the same name. They are not deleted, since the filter goes by names only.

- **Another meaning.** The English name fits, but the collection's own name in the asked language does not: *play* is a game and a
  theatre. Asked only where the collection has names in that language.
- **Another kind of word**, an act where a thing was meant, by what ARASAAC says of its pictograms, and Mulberry of its acts. The
  others file these too loosely to be trusted.
- **A question** ("who is it?"), and **only near it**: the word is a part of a longer name.
- **Signs of screens** are shown only when at least three of the four sets use the same idea for the word, one from each.

## What is not here, and why

- [Iconary](https://github.com/allenai/iconary), 70,000 drawing games: the share of partners who guessed belongs to a whole drawing of
  several icons. In only about 1% of the games of its strongest pairs did the icon stand alone, so it says nothing of one picture.
- In Global Symbols there is more. Left out: what a machine made (it is no evidence of what people see), OpenMoji (emoji),
  Blissymbolics (signs that are learnt), and collections built on ARASAAC's drawings (the same vote twice).
- [IPNP](https://crl-experiments.ucsd.edu/ipnp/), 275 drawings of acts: the pictures need a login.
- [Hirosh et al. 2025](https://osf.io/2nwzm/) (Hebrew), [the 800 photographs](https://osf.io/r3hbz/): their site refuses automated clients.
- [BOSS](https://manynorms.wordnorms.com/datasets/Brodeur2014), [LinguaPix](https://linguapix.uni-mannheim.de/frontend/web/index.php): their sites could not be reached, or need a registration.

## Making the table again

`data/table/` holds what the table is made of; `scripts/build_read.py` says what each file is and makes `data/read.json`. To add a word:
a line in `words.txt`, and a line in `picks.txt` when no study has it. The page keeps a copy of `read.json`.
