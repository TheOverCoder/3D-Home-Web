"""Makes data/read.json again: for every meaning, the pictures people read as that word. Run it after a change in data/table/.

python3 -I build_read.py

words.txt    the meanings, a line each: Hebrew forms | English | Spanish
spanish.json ARASAAC's pictograms by the word at least half of the people wrote on seeing them: [id, word, share, study, study that agreed].
             D is Diez et al. 2024, P is Paolieri and Marful 2018 (both CC BY). Their tables name a picture by its maker's word, so the
             picture was found by that word, and by eye where several drawings bear it; what cannot be told was left out.
picks.txt, signs.txt   chosen by hand
photos.txt   photographs people named so in Spain and in Italy. Their files are beside the search page, data/read.json names them.
MultiPic's answers in Hebrew and the emoji study are fetched, not kept here: neither states a licence.

Prints how many meanings have what, and stops when a line of the files leads nowhere.
"""
import collections, csv, gzip, io, json, os, re, subprocess, unicodedata

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.environ.get('BG_PHOTO_CACHE') or os.path.join(os.path.expanduser('~'), '.cache', 'bg-photo-select')
FROM = {'multipic.csv': 'https://ndownloader.figshare.com/files/61770304', 'emoji.csv.gz': 'https://raw.githubusercontent.com/epfl-dlab/emoji-ambiguity/main/data/emoji_annotations.csv.gz'}
LEAST, PASS = 0.5, 0.67


def got(name):
    path = os.path.join(CACHE, name)
    if not os.path.exists(path):
        os.makedirs(CACHE, exist_ok=True)
        subprocess.run(['curl', '-sfSL', '--retry', '3', '-o', path, FROM[name]], check=True)
    return path


mine = lambda n: open(os.path.join(HERE, 'data', 'table', n), encoding='utf-8')
bare = lambda s: re.sub(r'\s+', ' ', ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if not unicodedata.combining(c))).strip()
hebrew = lambda s: re.sub("['׳\"״]", '', s).translate(str.maketrans('ךםןףץ', 'כמנפצ')).strip()
several = lambda s: [x.strip() for x in s.split(',') if x.strip()]

words, act = [], False
for line in mine('words.txt'):
    if line.startswith('#'):
        act = line.strip() == '# acts' or act and not line.startswith('# things')
    elif '|' in line:
        he, en, es = (line.split('|') + ['', ''])[:3]
        words.append(dict(he=several(he), en=several(en), es=[bare(x) for x in several(es)], act=act and he.strip()[0] == 'ל', read=[]))

# ── what Spanish speakers wrote on seeing ARASAAC's pictograms ──
by = collections.defaultdict(list)
for w in words:
    for x in w['es']:
        by[x].append(w)
for i, word, share, study, again in json.load(mine('spanish.json')):
    assert by[bare(word)], 'no line for the Spanish ' + word
    for w in by[bare(word)]:
        w['read'].append(['A', str(i), share, study, again])

# ── what Hebrew speakers called MultiPic's drawings ──
said = collections.defaultdict(dict)
for r in csv.DictReader(io.StringIO(open(got('multipic.csv'), encoding='utf-8-sig').read()), delimiter=';'):
    said[r['Code']][r['Language']] = (r['Modal Response'], float((r['Modal Response Percentage'] or '0').replace(',', '.')) / 100)
for code, l in said.items():
    if 'Hebrew' in l and l['Hebrew'][1] >= LEAST:
        en = [l[k][0].lower() for k in ('American English', 'British English') if k in l]
        fit = [w for w in words if hebrew(l['Hebrew'][0]) in map(hebrew, w['he'])]
        # (of two meanings of one Hebrew word, the one its English tells)
        for w in [w for w in fit if any(e in w['en'] or e in [x.split(' ')[0] for x in w['en']] for e in en)] or fit if len(fit) > 1 else fit:
            w['read'].append(['M', code, l['Hebrew'][1], 'H', None])

# ── what Americans wrote on seeing an emoji ──
# (the drawing that can be shown, Twemoji's, is not like the one that was tested)
UNLIKE = '👁️‍🗨️ 👁️‍🗨 🔫 🧥 🦌 🦓 🦏 🦍 🦅'.split()
# (only an English word, a part of hair, a diamond that is a shape)
NOT = '🆒🆕🆓🆙🔙🔚🏧🆗🦰🦱🦲🦳🔶🔷🔸🔹♦'
# (the English word is right and the thing is another)
BAN = set(zip('📠 💭 🔕 🌊 ⌚ ▶️ 🦑 🥮 🌶️ 🌶️ 🖱️ 💾 ⤴️ 🆘 🍊 🥫 ⛽'.split(), ['טלפון', 'ענן', 'לשתוק', 'לברך לשלום', 'להסתכל', 'לשחק', 'תמנון', 'עוגה', 'פלפל', 'גמבה', 'עכבר', 'דיסק', 'למעלה', 'לעזור', 'כתום', 'פחית', 'גז']))
emoji, kind = collections.defaultdict(collections.Counter), {}
for r in csv.DictReader(io.TextIOWrapper(gzip.open(got('emoji.csv.gz')), 'utf-8')):
    emoji[r['emoji']][r['word'].strip().lower()] += 1
    kind[r['emoji']] = r['category']
wrote = lambda e, en: round(sum(emoji[e][x] for x in dict.fromkeys(en)) / sum(emoji[e].values()), 2)
for e in emoji:
    if 'flag' not in kind[e] and e[0] not in NOT and e not in UNLIKE:
        for w in words:
            if wrote(e, w['en']) >= LEAST and (e, w['he'][0]) not in BAN:
                w['read'].append(['E', e, wrote(e, w['en']), 'E', None])
for e, he, en in (('▶️', 'הפעלה', ['play']), ('🖱️', 'עכבר מחשב', ['mouse'])):
    next(w for w in words if w['he'][0] == he)['read'].append(['E', e, wrote(e, en), 'E', None])

# ── what Spaniards and Italians wrote on seeing a photograph ──
for line in mine('photos.txt'):
    if '|' in line and line[0] != '#':
        he, i, spain, italy = map(str.strip, line.split('|'))
        hit = [w for w in words if w['he'][0] == he]
        assert len(hit) == 1, 'no one line for ' + he
        # (the lower of the two is what it is worth)
        hit[0]['read'].append(['P', i, min(float(spain), float(italy)), 'I', [float(spain), float(italy)]])

# ── looked at by eye: the word fits and the thing drawn is another ──
OUT = [('נר', 'A', 0.53), ('להוסיף', 'A', 0.71), ('מלון', 'A', 0.69), ('כסף', 'A', 0.92), ('יד', 'M', '473')]
for he, src, x in OUT:
    for w in words:
        if w['he'][0] == he:
            w['read'] = [r for r in w['read'] if not (r[0] == src and (r[1] == x if src == 'M' else abs(r[2] - x) < 0.005))]

# ── the table ──
picks, sign = collections.defaultdict(list), {}
for line in mine('picks.txt'):
    if '|' in line and line[0] != '#':
        a, b = map(str.strip, line.split('|'))
        picks[a].append(b)
for line in mine('signs.txt'):
    if '|' in line and line[0] != '#':
        a, b = map(str.strip, line.split('|'))
        sign.setdefault(a, b)
NEAR = dict(H=0, D=1, P=1, E=2, I=3)  # how near the people who were asked are to a Hebrew reader; a photograph is after the drawings that pass, which show how to draw it
table = []
for w in words:
    name, o, count = w['he'][0], dict(he=w['he'], en=w['en']), collections.Counter()
    if w['act']:
        o['act'] = 1
    read = []
    for src, i, share, study, again in sorted(w['read'], key=lambda r: (r[2] < PASS, NEAR[r[3]], -r[2])):
        count[NEAR[study]] += 1
        if count[NEAR[study]] <= (3 if study == 'E' else 4):
            read.append([src, i, round(share, 2), study] + ([again] if again else []))
    if read:
        o['read'] = read
    if picks.get(name) and all(r[0] == 'P' for r in read):
        src, i, how, share, hard = re.fullmatch(r'(\S+) (.+?)(?: ([~=])(\d+))?( !)?', picks[name].pop(0)).groups()
        o['pick'] = ['E', i, wrote(i, w['en']), '='] if src == 'E' else ['U' if src == 'M' else src, i] + ([int(share) / 100, how] if share else [])
        if hard:
            o['hard'] = 1
    if name in sign:
        o['sign'] = sign.pop(name)
    assert len(o) > 2 + ('act' in o), 'nothing for ' + name
    table.append(o)
json.dump(table, open(os.path.join(HERE, 'data', 'read.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
best = [o['read'][0][2] if 'read' in o else 0 for o in table]
print(len(table), 'meanings;', sum(b > 0 for b in best), 'tested,', sum(b >= PASS for b in best), 'of them at 67% or more;', sum('pick' in o for o in table), 'by eye;', sum('sign' in o and 'read' not in o and 'pick' not in o for o in table), 'only a sign')
left = [k for k, v in picks.items() if v] + list(sign)
if left:
    print('not used:', ', '.join(left))
