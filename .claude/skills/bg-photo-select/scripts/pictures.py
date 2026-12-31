#!/usr/bin/env python3
"""Which picture does the mind read as this word? Looks it up in picture research, then counts the votes.

  python3 pictures.py look  <out> "כבד=heavy" "תיק צד=shoulder bag/handbag+side" ...
  python3 pictures.py vote  <out.json> <choices.json> <result.png>

look: numbered sheets of pictures, a row for every word (out-1.png, out-2.png ...), the same in words (printed) and in out.json.
      "word=sense": the sense in English, the one meant on this screen. "/" between synonyms, "+" between the parts of a
      phrase (each part gets a row of its own), "!" before the opposite, to be shown beside it: "טרי=fresh+!rotten".
      Without "=" the word itself is looked up.
vote: adds up the groups the reader of the sheet made, and draws the result. See SKILL.md.

Only Python 3.8+ and curl; a Chrome or Chromium, if there is one, turns the sheet into a PNG.
"""
import base64, csv, functools, glob, html, io, json, math, os, re, shutil, subprocess, sys, tarfile, time, unicodedata, urllib.parse, zipfile

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.environ.get('BG_PHOTO_CACHE') or os.path.join(os.path.expanduser('~'), '.cache', 'bg-photo-select')
PASS = 0.67  # two thirds understanding it is ISO's bar for a sign
COLUMNS = 8
missing = []


# ── getting ──
def curl(pairs, seconds=150):
    """several files at once, each kept only when it came whole"""
    args = [x for path, url in pairs for x in ('-o', path + '.part', url)]
    if args:
        subprocess.run(['curl', '-sfSL', '--compressed', '-m', str(seconds), '--parallel', '--parallel-max', '6', '--retry', '3', *args], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for path, url in pairs:
        if os.path.exists(path + '.part') and os.path.getsize(path + '.part'):
            os.replace(path + '.part', path)
        else:
            missing.append(url)


def had(**files):
    """the sources, fetched once into the cache; those that cannot be had now are None and the rest goes on"""
    os.makedirs(CACHE, exist_ok=True)
    at = lambda n: os.path.join(CACHE, n)
    curl([(at(n), u) for n, u in files.items() if not os.path.exists(at(n))])
    return {n: at(n) if os.path.exists(at(n)) else None for n in files}


# ── words ──
END = str.maketrans('ךםןףץ', 'כמנפצ')


def plain(t):
    t = re.sub('[\u0591-\u05c7]', '', unicodedata.normalize('NFKC', t or '').lower())
    return ' '.join(re.sub(r"[^\w]+", ' ', re.sub("['׳\"״`’]", '', t)).replace('_', ' ').split())


@functools.lru_cache(None)
def key(t):
    """a name as it is compared: no "to" or "the" before it, a Hebrew one without its letters of end"""
    w = plain(t).translate(END).split()
    return ' '.join(w[1:] if len(w) > 1 and w[0] in ('to', 'a', 'an', 'the') else w)


def forms(t):
    """the same word as it may be met: break, breaks, breaking. (Never by cutting an ending off: an earring is no ear.)"""
    *before, w = key(t).split() or ['']
    l = [w]
    if re.fullmatch('[a-z]{3,}', w):
        short = w[:-1] if w.endswith('e') else w
        l += [w + 's', w + 'es', short + 'ed', short + 'ing', w + w[-1] + 'ed', w + w[-1] + 'ing']
        l += [w[:-1] + 'ies', w[:-1] + 'ied'] if w.endswith('y') else []
        l += [w[:-1]] if w.endswith('s') and not w.endswith('ss') else []
    return {' '.join([*before, x]) for x in l}


def table(raw, by):
    return list(csv.DictReader(io.StringIO(raw.lstrip('\ufeff')), delimiter=by))


number = lambda t: float((t or '0').replace(',', '.') or 0)

# ── the sources ──
LANGUAGES = dict(he='Hebrew', en='American English', es='Spanish', fr='French', de='German', it='Italian', pt='Portuguese', ru='Russian', ar='Lebanese Arabic', nl='Netherlands Dutch', pl='Polish', tr='Turkish', el='Greek', cs='Czech', hu='Hungarian', ko='Korean', zh='Mandarin Chinese', fi='Finnish', no='Norwegian', sk='Slovak', sr='Serbian', uk='Ukranian', ca='Catalan', eu='Basque', cy='Welsh', ms='Malay')
MULBERRY = 'mulberry-symbols-master/'


def gathered(lang):
    """every picture there is: src, id, en (its names, the first is its own), own (in the asked language), sure, note"""
    f = had(**{
        'multipic.csv': 'https://ndownloader.figshare.com/files/61770304',
        'multipic-750.zip': 'https://www.bcbl.eu/bcbl-corporativa/wp-content/uploads/2015/05/colored_PNG.zip',
        'multipic-en.zip': 'https://www.bcbl.eu/bcbl-corporativa/wp-content/uploads/2016/10/English_MultiPic.zip',
        'arasaac-en.json': 'https://api.arasaac.org/v1/pictograms/all/en',
        'arasaac-%s.json' % lang: 'https://api.arasaac.org/v1/pictograms/all/' + lang,
        'mulberry.zip': 'https://codeload.github.com/mulberrysymbols/mulberry-symbols/zip/refs/heads/master',
    })
    all_ = []
    if f['multipic-750.zip'] and f['multipic-en.zip']:
        z = zipfile.ZipFile(f['multipic-en.zip'])
        rows = table(z.read(next(n for n in z.namelist() if n.endswith('_CSV.csv'))).decode('latin1'), ';')
        said = {}
        if f['multipic.csv']:
            for r in table(open(f['multipic.csv'], encoding='utf-8-sig', errors='replace').read(), ';'):
                said.setdefault('PICTURE_' + r['Code'], {})[r['Language']] = (r['Modal Response'], number(r['Modal Response Percentage']) / 100)
        for r in rows:
            l = said.get(r['PICTURE'], {})
            own = l.get(LANGUAGES.get(lang))
            everywhere = [p for _, p in l.values()]
            sure = own[1] if own else number(r.get('PERCENTAGE_MODAL_NAME')) / 100
            note = 'on average %d%% in %d languages' % (100 * sum(everywhere) / len(everywhere), len(everywhere)) if everywhere else 'tested in English'
            en = [r['NAME1']] + [l[k][0] for k in ('American English', 'British English') if k in l]
            all_.append(dict(src='MultiPic', id=r['PICTURE'], en=en, own=[own[0]] if own else [], sure=sure, note=note))
    if f['arasaac-en.json']:
        read = lambda p: json.load(open(p, encoding='utf-8')) if p else []
        names = lambda e: list(dict.fromkeys(q['keyword'].strip() for q in e['keywords'] if q.get('keyword')))
        own = {e['_id']: e for e in read(f['arasaac-%s.json' % lang])}
        for e in read(f['arasaac-en.json']):
            if e['sex'] or e['violence'] or not e['keywords']:
                continue
            mine = own.get(e['_id'])
            row = dict(src='ARASAAC', id=str(e['_id']), en=names(e), own=names(mine) + [q['plural'] for q in mine['keywords'] if q.get('plural')] if mine else [], synsets=e['synsets'], tags=e['tags'], line=e['schematic'], kinds={})
            for q in e['keywords']:
                # (what kind of word each English name is: water is a drink, to water is work in the garden)
                if q.get('keyword'):
                    row['kinds'].setdefault(key(q['keyword']), {2: 'noun', 3: 'verb', 4: 'adjective'}.get(q.get('type')))
            all_.append(row)
    if f['mulberry.zip']:
        for r in table(zipfile.ZipFile(f['mulberry.zip']).read(MULBERRY + 'scripts/data/symbol-info.csv').decode('utf-8'), ','):
            name = re.sub(r'_\d+[a-z]?$', '', re.sub(r'_,_to$', '', r['symbol-en'])).replace('_', ' ').replace(' ,', '')
            all_.append(dict(src='Mulberry', id=r['symbol-en'], en=[name], own=[], kind='verb' if r['symbol-en'].endswith('_,_to') or r['grammar'].startswith('Verb') else None))  # (its nouns are also heavy and fast)
    return all_



# more collections drawn by people for people who speak by pictures, each by a hand of its own (none made by a machine, no emoji)
GLOBAL = 'https://globalsymbols.com/api/v1/labels/search?language=eng&language_iso_format=639-3&limit=100&symbolset=%s&query=%s'
SETS = dict(Sclera='sclera', Tawasol='tawasol', Jellow='jellow', PiCom='picom-symbols')


def asked_of(sets, words):
    """what each of them calls by one of the words; every answer is asked for once and kept"""
    os.makedirs(CACHE, exist_ok=True)
    at = lambda s, w: os.path.join(CACHE, 'global-%s-%s.json' % (sets[s], re.sub(r'\W+', '_', w)))
    want = [(s, w) for s in sets for w in words if re.fullmatch('[a-z -]+', w)]
    curl([(at(s, w), GLOBAL % (sets[s], urllib.parse.quote(w))) for s, w in want if not os.path.exists(at(s, w))], 60)
    out = {}
    for s, w in want:
        if os.path.exists(at(s, w)):
            for x in json.load(open(at(s, w), encoding='utf-8')):
                url = x['picto']['image_url']
                out.setdefault(url, dict(src=s, id='%d.%s' % (x['picto']['id'], url.rsplit('.', 1)[1].lower()), en=[re.sub(r'\s*\d+$', '', x['text']).strip()], own=[], url=url, kind=None if s in ('Sclera', 'Jellow') else x['picto']['part_of_speech']))
    return list(out.values())


# ── the table: what people read, by the word they wrote ──
STUDY = dict(H='Hebrew speakers', D='about 60 people in Spain', P='39 people in Spain', E='25 to 30 people in the USA', I='people in Spain and in Italy')
SOURCE = dict(A='ARASAAC', M='MultiPic', E='Emoji', U='Mulberry', P='Photo')
PHOTOS = 'https://bengueta.github.io/Core-Pages/photo-select/photos/%s.webp'


@functools.lru_cache(None)
def known():
    """data/read.json, and every picture of it with what people called it: scripts/build_read.py makes it"""
    rows = json.load(open(os.path.join(HERE, 'data', 'read.json'), encoding='utf-8'))
    called = {}
    for r in rows:
        for src, i, share, *_ in r.get('read', ()):
            if share > called.get((src, i), ('', 0))[1]:
                called[src, i] = (r, share)
    return rows, called


def code(e):
    """an emoji as its drawing's file is named"""
    return '-'.join('%x' % ord(c) for c in (e if '\u200d' in e else e.replace('\ufe0f', '')))


def read_as(label, senses):
    """the pictures the table has for a meaning: by its English, and of several such lines the one with the Hebrew word too"""
    wanted = {key(s) for s in senses}
    rows = known()[0]
    hits = [r for r in rows if wanted & {key(x) for x in r['en'][:1]}] or [r for r in rows if wanted & {key(x) for x in r['en']}]
    if not senses:
        hits = [r for r in rows if key(label) in map(key, r['he'] + r['en'])]
    if label:
        mine = [r for r in rows if key(label) in map(key, r['he'])]
        # (said in other English than the table's: taken when the Hebrew word has one meaning there, and the reader is told)
        hits = [r for r in hits if r in mine] or hits or (mine if len(mine) == 1 else [])
    out = []
    for r in hits:
        got = [(x[0], x[1], x[2], x[3], x[4] if len(x) > 4 else None) for x in r.get('read', ())]
        if 'pick' in r:
            src, i, *more = r['pick']
            got.append((src, i, None, None, more))
        for src, i, share, study, extra in got:
            c = dict(src=SOURCE[src], id='PICTURE_' + i if src == 'M' else code(i) + '.svg' if src == 'E' else i, en=r['en'][:1], own=r['he'][:1], near=False, table=True, wrote=' / '.join(r['en'][:3]))
            if not study and 'hard' in r:
                c['hard'] = True
            if src == 'E':
                c.update(url='https://raw.githubusercontent.com/twitter/twemoji/master/assets/svg/%s.svg' % code(i), note='the emoji %s; they saw another drawing of it, much like this one' % i)
            if src == 'P':
                c.update(url=PHOTOS % i, note='a photograph: what the thing looks like, not how to draw it. Spain %d%%, Italy %d%%' % tuple(round(100 * x) for x in extra))
            if study:
                c.update(sure=share, who=STUDY[study])
                if extra and src != 'P':
                    c['note'] = 'a second study found the same word'
            elif extra and extra[1] == '~':
                c['note'] = 'another drawing of this very name was read so by %d%%' % round(100 * extra[0])
            elif extra:
                c.update(sure=extra[0], who=STUDY['E' if src == 'E' else 'D'])
            if senses and not wanted & {key(x) for x in r['en']}:
                c['note'] = (c['note'] + '; ' if 'note' in c else '') + 'the table has this word as "%s": is it the meaning here?' % r['en'][0]
            out.append(c)
    # (the best evidence first, as in the table)
    return [c for n, c in enumerate(out) if c['id'] not in [x['id'] for x in out[:n]]]


# four open sets of screen signs, by different hands, and the words each files its signs under
NPM = 'https://registry.npmjs.org/'
SIGNS = dict(
    Lucide=('lucide.tgz', NPM + 'lucide-static/-/lucide-static-1.91.0.tgz', 'package/icons/%s.svg'),
    Phosphor=('phosphor.tgz', NPM + '@phosphor-icons/core/-/core-2.1.1.tgz', 'package/assets/regular/%s.svg'),
    Tabler=('tabler.tgz', NPM + '@tabler/icons/-/icons-3.59.0.tgz', 'package/icons/outline/%s.svg'),
    Material=('mdi.tgz', NPM + '@mdi/svg/-/svg-7.4.47.tgz', 'package/svg/%s.svg'),
)


LOOSE = set('circle square outline line text list file content device off on plus minus clock box rounded regular simple alt variant and the of a to in 2 3'.split())


def signs(senses):
    """what screens use for the word: a habit of designers, not a test of people. Only what at least three of the sets agree on."""
    at = os.path.join(CACHE, 'signs-2.json')
    if not os.path.exists(at):
        files = had(**{v[0]: v[1] for v in SIGNS.values()})
        if not all(files.values()):
            return []
        read = lambda s, n: tarfile.open(files[SIGNS[s][0]]).extractfile('package/' + n).read().decode('utf-8')
        sets = dict(
            Lucide=[[n, l] for n, l in json.loads(read('Lucide', 'tags.json')).items()],
            Phosphor=[[n, re.findall('"([^"]+)"', l)] for n, l in re.findall(r'name: "([^"]+)",\s+pascal_name.*?tags: \[(.*?)\]', read('Phosphor', 'dist/index.mjs'), re.S)],
            Tabler=[[n, [str(x) for x in v['tags']]] for n, v in json.loads(read('Tabler', 'icons.json')).items() if 'outline' in v['styles']],
            Material=[[v['name'], v['aliases']] for v in json.loads(read('Material', 'meta.json')) if not v['deprecated']],
        )
        with zipfile.ZipFile(os.path.join(CACHE, 'signs.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
            for s, (pack, _, name) in SIGNS.items():
                tar = tarfile.open(files[pack])
                for m in tar:
                    if m.isfile() and m.name.startswith(name.split('%s')[0]) and m.name.endswith('.svg'):
                        z.writestr(s + '/' + m.name.rsplit('/', 1)[1], tar.extractfile(m).read())
        json.dump(sets, open(at, 'w', encoding='utf-8'))
    every, wanted = [], set().union(*map(forms, senses))
    sets = json.load(open(at, encoding='utf-8'))
    roots = lambda text: [w[:6] for w in key(text).split() if w not in LOOSE and w not in wanted]  # (magnify, magnifier)
    for s, l in sets.items():
        for name, tags in l:
            if {'off', 'slash', 'cancel', 'x'} & set(name.split('-')):
                continue  # (the thing crossed out)
            other, filed = key(name.replace('-', ' ')) not in wanted, [key(x) for x in tags]
            if other and not wanted & set(filed):
                continue
            mine = roots(name.replace('-', ' '))
            every.append(dict(src=s, name=name, other=other, at=max(0, min([filed.index(w) for w in wanted if w in filed] or [0])), long=name.count('-') + 1, mine=mine, known=set(mine).union(*map(roots, filed))))
    both = lambda a, b: not a['other'] and not b['other']
    alike = lambda a, b: both(a, b) or bool(set(a['mine']) & b['known']) or bool(set(b['mine']) & a['known'])
    common = lambda a, b: both(a, b) + (sum(w in b['known'] for w in a['mine']) + sum(w in a['known'] for w in b['mine'])) / (len(a['mine']) + len(b['mine']) or 1) + len(a['known'] & b['known']) / math.sqrt(len(a['known']) * len(b['known']) or 1)
    # the one the others are most like, and in every set the nearest to it
    for c in every:
        by = {}
        for d in every:
            if d['src'] != c['src'] and alike(c, d):
                by[d['src']] = max(by.get(d['src'], 0), common(c, d))
        c['by'], c['much'] = len(by), sum(by.values())
    hub = min([c for c in every if c['by'] >= 2], key=lambda c: (c['other'], -c['by'], -c['much'], c['long']), default=None)
    if not hub:
        return []
    exact, out = hub['by'] >= 3 or any(not c['other'] for c in every), []
    for s in sets:
        l = sorted([c for c in every if c['src'] == s and (c is hub or alike(c, hub))], key=lambda c: (c is not hub, -common(c, hub) + 0.2 * c['long'], c['at']))
        out += [dict(src=s, near=not exact, aside=None if exact else 'around', sign=True, id=c['name'], en=[c['name'].replace('-', ' ')], own=[]) for c in l[:1]]
    return out if len(out) >= 3 else []


# ── finding ──
bone = lambda w: re.sub('(?<=.)[וי]', '', re.sub('^ל(?=...)', '', w)) if re.match('[א-ת]', w) else w  # a Hebrew word without what changes between its forms: לחפש and חיפוש
more = re.compile('(ה|ת|מ|ות|ימ|s|es)?').fullmatch
near2 = lambda a, b: a == b or (len(a) > 1 and b.startswith(a) and bool(more(b[len(a):]))) or (len(b) > 1 and a.startswith(b) and bool(more(a[len(b):])))


def named(own, label):
    """how well a name in the asked language is the asked word: 3 in itself or as many, 2 in another form of its root, 1 only as a part of a longer name (or, when a phrase was asked, one of its words), 0 not"""
    l, best = key(label).split(), 0
    for o in own:
        n = key(o).split()
        has = lambda f: all(any(near2(f(x), f(w)) for x in n) for w in l)
        best = max(best, (3 if len(n) == len(l) else 1) if has(lambda x: x) else (2 if len(n) == len(l) else 1) if has(bone) else 1 if len(l) > 1 and any(near2(bone(x), bone(w)) for x in n for w in l) else 0)
    return best


ASIDE = dict(other='another meaning', kind='another kind of word', question='a question', around='only near it')


def found(all_, label, senses, lang):
    """the pictures of a row, best first, and the other things the word itself is the name of"""
    by_sense = set().union(*map(forms, senses)) if senses else set()
    mine = key(label) if label else None
    hits, others = [], []
    for e in all_:
        names, own = [key(x) for x in e['en']], [key(x) for x in e['own']]
        if senses:
            fit = max([(1 if names.index(s) == 0 else 0.8) for s in by_sense if s in names] or [0])
        else:
            fit = 1 if mine in own[:1] or mine == names[0] else 0.8 if mine in own or mine in names else 0
        if fit:
            hits.append((fit, e))
        elif senses and mine and mine in own:
            others.append(e)
    # the same thing by another name (one and the same meaning in WordNet)
    meant = {s for fit, e in hits if fit == 1 for s in e.get('synsets', ())}
    have = {id(e) for _, e in hits}
    hits += [(0.7, e) for e in all_ if id(e) not in have and meant & set(e.get('synsets', ()))]
    if not senses and hits:
        # (a drawing named in English alone is found by the English of the best)
        known = {key(x) for _, e in sorted(hits, key=lambda h: -h[0])[:5] for x in e['en'][:1]}
        have = {id(e) for _, e in hits}
        hits += [(0.7, e) for e in all_ if id(e) not in have and not e['own'] and key(e['en'][0]) in known]
    if not hits:
        # nothing has that name: what has it in its name, or is filed under it. Only a lead.
        sets = [set(key(s).split()) for s in (senses or [label])]
        for e in all_:
            names = [set(key(x).split()) for x in e['en'] + (e['own'] if not senses else [])]
            tags = {key(x) for x in e.get('tags', ())}
            if any(s <= n for s in sets for n in names):
                hits.append((0.4, e))
            elif any(' '.join(sorted(s)) in tags for s in sets):
                hits.append((0.2, e))
    # Is it this meaning of the word? The names in the asked language tell, and what kind of word it is.
    ask = senses and mine
    fits = lambda e: named(e['own'], label) if ask else 0
    top = max([fits(e) for f, e in hits if f >= 0.8] or [0])
    kind_of = lambda e: e.get('kind') or next((e['kinds'][s] for s in by_sense if e.get('kinds', {}).get(s)), None) or ('noun' if e['src'] == 'MultiPic' else None)
    count = {}
    for f, e in hits:
        if f >= 0.5 and top and fits(e) >= top and kind_of(e):
            count[kind_of(e)] = count.get(kind_of(e), 0) + (3 if key(e['own'][0]) == mine else 1)
    kind = max(count, key=count.get) if count else None
    names = {bone(key(e['own'][0])) for f, e in hits if f >= 0.5 and e['own']}

    def aside(fit, e):
        if fit < 0.5:
            return 'around'
        if any(x.endswith('?') for x in e['en'][:1] + e['own'][:1]):
            return 'question'
        if not ask:
            return None
        if e['own']:
            return (None if fits(e) >= top else 'other') if top else 'other' if len(names) > 1 and ' ' not in mine else None
        if fit < 0.8 and ' ' in key(e['en'][0]):
            return 'around'
        if kind and kind_of(e) and kind_of(e) != kind or kind == 'noun' and re.search('(ing|ed)$', key(e['en'][0])) and key(e['en'][0]) not in map(key, senses):
            return 'kind'

    hits = [(fit, e, aside(fit, e)) for fit, e in hits]
    hits.sort(key=lambda h: (bool(h[2]), -h[0], not (h[1]['own'] and key(h[1]['own'][0]) == mine), -(h[1].get('sure') or 0.5), h[1].get('line', False)))
    most, taken, seen, out = dict(MultiPic=2, ARASAAC=3), {}, set(), []
    for fit, e, why in hits:
        at, same = (e['src'], bool(why)), (e['src'], re.sub('s$', '', key(e['en'][0])))
        if not e['own'] and same in seen and taken.get(at, 0) >= 2:
            continue
        seen.add(same)
        taken[at] = taken.get(at, 0) + 1
        if taken[at] <= (3 if why else most.get(e['src'], 2)):
            out.append(dict(e, near=bool(why), aside=why))
    words = senses or [x for _, e, _ in hits[:3] for x in e['en'][:1]]
    return out, others, words


def weigh(cards):
    """1 a vote; one that people read as this word counts double, or three times when many sources are compared"""
    strong = 3 if len({c['src'] for c in cards if not c['near'] and not c.get('sign')}) >= 3 else 2
    back = {v: k for k, v in SOURCE.items()}
    for c in cards:
        sure = c.get('sure') if c.get('table') else None
        c['weight'], c['why'] = 1, 'not tested'
        if sure is not None:
            c['weight'] = strong if sure >= PASS else 1.5 if sure >= 0.5 else 0.5
            c['why'] = '%d%% of %s wrote "%s"' % (round(100 * sure), c['who'], c['wrote'])
        elif c.get('table'):
            c['why'] = 'chosen by eye for this word, not tested'
            if c.get('hard'):
                c['weight'], c['why'] = 0.5, 'chosen by eye, and a reader who was not told the word did not find it'
        else:
            c.pop('sure', None)
            other, share = known()[1].get((back.get(c['src']), c['id'].replace('PICTURE_', '')), (None, 0))
            if other:
                # (people agreed, on another word than this one)
                c['weight'], c['why'] = 0.5, '%d%% called it "%s"' % (round(100 * share), other['en'][0])
        if c.get('sign'):
            c['weight'], c['why'] = 0.5, 'a habit of screens, not tested'
        if c['near']:
            c['weight'], c['why'] = 0.5, 'set aside, ' + ASIDE[c['aside']]


# ── pictures ──
def pictures(cards):
    at = lambda c: os.path.join(CACHE, '%s-%s' % (c['src'].lower(), re.sub(r'[^\w.-]', '_', c['id']) + ('.png' if c['src'] == 'ARASAAC' else '')))
    link = lambda c: c.get('url') or 'https://static.arasaac.org/pictograms/%s/%s_300.png' % (c['id'], c['id'])
    web = {at(c): link(c) for c in cards if c['src'] == 'ARASAAC' or c.get('url')}
    curl([(p, u) for p, u in web.items() if not os.path.exists(p)], 60)
    packs = {}
    for c in cards:
        try:
            if c['src'] == 'ARASAAC' or c.get('url'):
                raw = open(at(c), 'rb').read()
            elif c.get('sign'):
                packs['signs'] = packs.get('signs') or zipfile.ZipFile(os.path.join(CACHE, 'signs.zip'))
                raw = packs['signs'].read('%s/%s.svg' % (c['src'], c['id']))
            else:
                pack, name = ('multipic-750.zip', 'colored PNG/%s.png') if c['src'] == 'MultiPic' else ('mulberry.zip', MULBERRY + 'EN/%s.svg')
                packs[pack] = packs.get(pack) or zipfile.ZipFile(os.path.join(CACHE, pack))
                raw = packs[pack].read(name % c['id'])
        except (OSError, KeyError):
            continue
        kind = 'png' if raw[:4] == b'\x89PNG' else 'webp' if raw[:4] == b'RIFF' else 'jpeg' if raw[:2] == b'\xff\xd8' else 'svg+xml'
        c['img'] = 'data:image/%s;base64,%s' % (kind, base64.b64encode(raw).decode())


def browser():
    named = [os.environ.get('CHROME_PATH'), os.environ.get('PW_CHROMIUM_PATH'), *map(shutil.which, ('google-chrome', 'chromium', 'chromium-browser', 'chrome', 'msedge'))]
    home = os.path.expanduser('~')
    places = ['/opt/pw-browsers/chromium', '/opt/pw-browsers/**/chrome', home + '/.cache/ms-playwright/**/chrome', home + '/Library/Caches/ms-playwright/**/Chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files*/Google/Chrome/Application/chrome.exe']
    return next((p for p in named + [q for g in places for q in glob.glob(g, recursive=True)] if p and os.path.isfile(p)), None)


def draw(body, out, width, height, scale=1):
    """a page, and its picture when there is a browser to take it"""
    page = os.path.splitext(os.path.abspath(out))[0] + '.html'
    with open(page, 'w', encoding='utf-8') as f:
        f.write('<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#fff;color:#111;font:13px/1.25 Arial,"DejaVu Sans",sans-serif}img{object-fit:contain}</style>' + body)
    b = browser()
    if b:
        subprocess.run([b, '--headless', '--no-sandbox', '--hide-scrollbars', '--disable-background-networking', '--disable-component-update', '--force-device-scale-factor=%g' % scale, '--window-size=%d,%d' % (width, height), '--screenshot=' + os.path.abspath(out), 'file://' + page], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120)
        if os.path.exists(out):
            os.remove(page)
            return os.path.abspath(out)
    print('(no browser here to make a PNG: open the page, or read the pictures one by one from %s)' % CACHE)
    return page


safe = html.escape
COLOURS = {3: '#0a7a3d', 2: '#0a7a3d', 1.5: '#7d5a00', 1: '#555', 0.5: '#c0392b'}


# ── look ──
def look(out, asked):
    start = time.time()
    lang = os.environ.get('BG_PHOTO_LANG') or ('he' if re.search('[א-ת]', ''.join(asked)) else 'en')
    all_, rows, phrases = gathered(lang), [], []
    for phrase in asked:
        label, _, sense = phrase.partition('=')
        phrases.append((label.strip(), [[s.strip().lower() for s in p.split('/') if s.strip()] for p in sense.split('+') if p.strip()]))
    all_ += asked_of(SETS, sorted({s.lstrip('! ') for label, parts in phrases for p in parts or [[label.lower()]] for s in p}))
    for label, parts in phrases:
        for senses in parts or [[]]:
            opposite = any(s.startswith('!') for s in senses)
            senses = [s.lstrip('! ') for s in senses]
            cards, others, words = found(all_, label if len(parts) < 2 else None, senses, lang)
            first = read_as(label if len(parts) < 2 else None, senses or [])
            have = {(c['src'], c['id']) for c in first}
            cards = [c for c in cards if (c['src'], c['id']) not in have]
            if any(c.get('sure', 0) >= PASS for c in first):
                # (beside a picture people passed, one of each collection is enough: it is one vote anyway)
                cards = [c for n, c in enumerate(cards) if not c['near'] and c['src'] not in [x['src'] for x in cards[:n] if not x['near']]]
            cards = first + cards
            weigh(cards)
            if not any(c['weight'] > 1 for c in cards):
                cards += signs(words)
                weigh(cards)
            cards = [dict(c, n=n + 1) for n, c in enumerate(sorted(cards, key=lambda c: c['near']))]
            rows.append(dict(id=str(len(rows) + 1), word=label, sense=' / '.join(senses), opposite=opposite, cards=cards, others=sorted({o['en'][0] for o in others})[:5]))
    pictures([c for r in rows for c in r['cards']])
    sheets = [[[], 0]]
    for r in rows:
        print('\nrow %s  %s%s' % (r['id'], r['word'], (' = the opposite, ' if r['opposite'] else ' = ') + r['sense'] if r['sense'] else ''))
        twin = next((q['id'] for q in rows[: rows.index(r)] if q['sense'] and q['sense'] == r['sense']), None)
        if twin:
            print('   the same cards as row %s: groups may be copied as they are.' % twin)
        if r['others']:
            print('   the word also names: %s. A picture of these would mislead.' % ', '.join(r['others']))
        if not r['cards']:
            print('   nothing. Try a plainer word, or a synonym after "/".')
        cells = []
        for c in r['cards']:
            own = (c['own'] or [''])[0]
            print('   %3d  x%g  %-9s %s%s | %s%s' % (c['n'], c['weight'], c['src'], c['en'][0], ' / ' + own if own else '', c['why'], '; ' + c['note'] if c.get('note') else ''))
            img = '<img style="width:84px;height:84px" src="%s">' % c['img'] if c.get('img') else '<div style="height:84px;color:#999">not had</div>'
            cells.append(('<div style="opacity:.45;width:104px;' if c['near'] else '<div style="width:104px;') + 'height:154px;text-align:center"><div style="display:flex;justify-content:space-between;padding:0 10px"><b style="font-size:16px">%d</b><b style="color:%s">x%g</b></div>%s<div style="font-size:11px;height:28px;overflow:hidden">%s</div><i style="font-size:10px;color:#777">%s</i></div>' % (c['n'], COLOURS[c['weight']], c['weight'], img, safe(c['en'][0]), c['src']))
        tall = 168 * max(1, math.ceil(len(cells) / COLUMNS))
        # (a sheet too tall is seen too small)
        if sheets[-1][1] and sheets[-1][1] + tall > 1300:
            sheets.append([[], 0])
        sheets[-1][1] += tall
        sheets[-1][0].append('<div style="display:flex;border-top:2px solid #333;height:%dpx;padding:5px"><div style="width:140px;flex:none"><small>row %s</small><br><b style="font-size:19px" dir="auto">%s</b><br>%s</div><div style="display:flex;flex-wrap:wrap;align-content:start">%s</div></div>' % (tall, r['id'], safe(r['word']), safe(r['sense']), ''.join(cells) or 'nothing'))
    name = os.path.splitext(os.path.abspath(out))[0]
    where = '\n'.join(draw(''.join(b), '%s-%d.png' % (name, k + 1), 152 + 104 * COLUMNS, h) for k, (b, h) in enumerate(sheets))
    data = name + '.json'
    for r in rows:
        for c in r['cards']:
            for k in ('tags', 'synsets', 'line', 'own', 'url', 'kinds', 'kind', 'table', 'hard', 'wrote'):
                c.pop(k, None)
    json.dump(dict(lang=lang, rows=rows), open(data, 'w', encoding='utf-8'), ensure_ascii=False)
    print('\n%s\n%s\n(%.1f s)' % (where, data, time.time() - start))
    if missing:
        print('NOT HAD, so looked without: %s\nIf the network refuses these hosts, ask for them to be allowed: %s' % (', '.join(missing[:6]), ', '.join(sorted({u.split('/')[2] for u in missing}))))


# ── vote ──
SAYS = dict(
    he=dict(word='מילה', picture='התמונה שנבחרה', draw='מה לצייר', tested='נבדק על אנשים: %d%% הבינו', part='רק חלק מהתמונה נבדק על אנשים: %d%%', opposite='ההפך, לידו: ', agreed='%d מקורות מקצועיים מסכימים, לא נבדק על אנשים', habit='הרגל של מסכים, לא מחקר', weak='חלש: להשאיר את המילה ליד התמונה', votes='%g מתוך %g קולות', instead='לא המנצח בקולות: '),
    en=dict(word='Word', picture='The picture chosen', draw='What to draw', tested='tested on people: %d%% understood', part='only a part of the picture was tested on people: %d%%', opposite='beside it, the opposite: ', agreed='%d professional sources agree, not tested on people', habit='a habit of screens, not research', weak='weak: keep the word beside the picture', votes='%g of %g votes', instead='not the winner of the vote: '),
)
INK = dict(tested='#0a7a3d', part='#3c7d1f', agreed='#1d5fa8', habit='#8a5a00', weak='#c0392b')


def vote(data, choices, out):
    d, c = json.load(open(data, encoding='utf-8')), json.load(open(choices, encoding='utf-8'))
    say, lines, wrong = SAYS['he' if d['lang'] == 'he' else 'en'], [], []
    result = []
    for r in d['rows']:
        mine = c['rows'].get(r['id'])
        cards = {x['n']: x for x in r['cards']}
        if not mine:
            wrong.append('row %s (%s) has no groups' % (r['id'], r['word']))
            continue
        put = [n for g in mine['groups'].values() for n in g] + mine.get('leave', [])
        put += [n for n in cards if cards[n]['near'] and n not in put]  # (what was set aside is left, unless it was put in a group)
        if sorted(put) != sorted(cards):
            wrong.append('row %s (%s): put every card once, in a group or in "leave". Forgotten: %s. Twice or not of this row: %s' % (r['id'], r['word'], sorted(set(cards) - set(put)), sorted({n for n in put if put.count(n) > 1 or n not in cards})))
            continue
        tally = []
        for name, ns in mine['groups'].items():
            # one collection is one voter: ten drawings by the same hand are not ten opinions
            best = {}
            for n in ns:
                best[cards[n]['src']] = max(best.get(cards[n]['src'], 0), cards[n]['weight'])
            strong = [cards[n] for n in ns if cards[n]['weight'] > 1]
            # a spoon that was tested says nothing certain of a hand that stirs with it
            whole = [x for x in strong if x['n'] not in mine.get('part', [])]
            tally.append(dict(name=name, cards=ns, votes=sum(best.values()), sources=len(best), hands=len({cards[n]['src'] for n in ns if not cards[n].get('sign') and not cards[n]['near']}), tested=max([x['sure'] for x in strong] or [0]), named=max([x['sure'] for x in whole] or [0])))
        tally.sort(key=lambda t: (-t['votes'], -t['tested']))
        all_votes = sum(t['votes'] for t in tally)
        won, why = tally[0] if tally else None, (mine.get('why') or '').strip()
        level = [t['name'] for t in tally if t['votes'] == won['votes'] and bool(t['tested']) == bool(won['tested'])] if won else []
        if len(level) > 1 and not (mine.get('take') in level and why):
            wrong.append('row %s (%s): a tie between %s. Choose: "take": one of them, "why": the reason' % (r['id'], r['word'], ', '.join('"%s"' % x for x in level)))
            continue
        if mine.get('take') and tally and mine['take'] != won['name']:
            won = next((t for t in tally if t['name'] == mine['take']), None)
            if not won or not why:
                wrong.append('row %s (%s): "take" has to be the name of a group of the row, with a "why"' % (r['id'], r['word']))
                continue
        # what the choice stands on: people who were asked, professionals who agree, a habit, or little
        others = max([t['votes'] for t in tally if t is not won] or [0])
        ground = 'weak'
        if won and won['tested']:
            ground = 'tested' if won['named'] else 'part'
        elif won and won['votes'] > others and won['hands'] >= 2 and won['votes'] >= 0.5 * all_votes:
            ground = 'agreed'
        elif won and won['votes'] >= others and won['sources'] >= 2 and won['hands'] < 2:
            ground = 'habit'
        told = say[ground] % round(100 * (won['named'] or won['tested'])) if ground in ('tested', 'part') else say[ground] % won['hands'] if ground == 'agreed' else say[ground]
        print('\nrow %s  %s = %s: %s' % (r['id'], r['word'], r['sense'], told))
        if why:
            print('   taken: %s, %s%s' % (won['name'], say['instead'] if won is not tally[0] else '', why))
        for t in tally:
            print('   %4g votes, %d sources%s  %s' % (t['votes'], t['sources'], ', tested %d%%' % (100 * t['tested']) if t['tested'] else '', t['name']))
        result.append(dict(row=r, won=won, ground=ground, told=told, why=(say['instead'] if won and won['votes'] < tally[0]['votes'] else '') + why if why else '', all=all_votes))
    if wrong:
        sys.exit('\n'.join(wrong))
    shown = [cards for q in result for cards in [[x for x in q['row']['cards'] if q['won'] and x['n'] in q['won']['cards']]]]
    words = []
    for q, l in zip(result, shown):
        if not words or words[-1][0] != q['row']['word']:
            words.append((q['row']['word'], []))
        words[-1][1].append((q, sorted(l, key=lambda x: -x['weight'])[:4]))
    height, body = 40, ['<div dir="%s"><div style="display:flex;background:#f2f2f2;height:40px;align-items:center;font-weight:700;font-size:15px"><div style="width:150px;padding:0 10px">%s</div><div style="width:460px">%s</div><div style="width:290px">%s</div></div>' % ('rtl' if d['lang'] in ('he', 'ar') else 'ltr', say['word'], say['picture'], say['draw'])]
    for word, parts in words:
        tall = 164 * len(parts)
        height += tall
        cells = ''
        for q, l in parts:
            chips = ''.join('<div style="width:88px;text-align:center"><img style="width:80px;height:80px" src="%s"><div style="font-size:10px;color:#777">%s</div></div>' % (x.get('img', ''), x['src']) for x in l)
            won = q['won']
            told = '<b style="color:%s">%s</b> · %s' % (INK[q['ground']], q['told'], say['votes'] % (won['votes'], q['all'])) if won else ''
            if q['why']:
                told += '<br>' + safe(q['why'])
            cells += '<div style="height:164px;padding:6px 0;box-sizing:border-box"><div style="display:flex;height:98px">%s</div><div dir="auto">%s</div><div style="font-size:12px">%s</div></div>' % (chips, safe((say['opposite'] if q['row'].get('opposite') else '') + won['name']) if won else '—', told)
        body.append('<div style="display:flex;border-top:1px solid #999;height:%dpx"><div style="width:150px;padding:10px;font-weight:700;font-size:19px" dir="auto">%s</div><div style="width:460px">%s</div><div style="width:290px;padding:10px 0 0 10px;font-size:15px" dir="auto">%s</div></div>' % (tall, safe(word), cells, safe(c.get('draw', {}).get(word, ''))))
    print('\n' + draw(''.join(body) + '</div>', out, 910, height, 2))


if __name__ == '__main__':
    a = sys.argv[1:]
    if len(a) >= 3 and a[0] == 'look':
        look(a[1], a[2:])
    elif len(a) == 4 and a[0] == 'vote':
        vote(*a[1:])
    else:
        sys.exit(__doc__)
