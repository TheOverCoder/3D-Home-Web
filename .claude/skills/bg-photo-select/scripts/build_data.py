"""Makes data/drawn.json and data/tested.json again from the published files (only when a source comes out anew).

python3 -I build_data.py <folder>, with these files in the folder:
  train.json ind-valid.json ind-test.json ood-valid.json ood-test.json   https://ai2-prior-iconary.s3.amazonaws.com/public/public-datasets/<name>
  icon_list.json   https://github.com/allenai/iconary (iconary/data/icon_list.json)
  Table_1.XLSX     https://pmc-oa-opendata.s3.amazonaws.com/PMC11533329.1/Table_1.XLSX
  es.json          https://api.arasaac.org/v1/pictograms/all/es
"""
import collections, json, math, os, re, sys, zipfile
import xml.etree.ElementTree as ET

here, out = sys.argv[1], os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data')
load = lambda n: json.load(open(os.path.join(here, n), encoding='utf-8'))
save = lambda n, d: json.dump(d, open(os.path.join(out, n), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

# ── what people drew for a word so that another would guess it (Iconary: 70,000 games) ──
SMALL = set('a an the of in on with to from and for at by into up out off over onto his her their its it is be as down through under'.split())
games, guessed, seen, total = collections.Counter(), collections.Counter(), collections.Counter(), 0
used, helped = collections.defaultdict(collections.Counter), collections.defaultdict(collections.Counter)
phrases, within = collections.defaultdict(set), collections.defaultdict(lambda: collections.defaultdict(set))
for part in ('train', 'ind-valid', 'ind-test', 'ood-valid', 'ood-test'):
    for g in load(part + '.json')['games']:
        icons = {i['name'] for s in g['game_states'] for i in s['drawing']}
        total += 1
        seen.update(icons)
        for k, word in enumerate(g['game_phrase']):
            if word in SMALL or g['given_words'][k] != '_':
                continue
            found = any(k < len(q) and q[k] == word for s in g['game_states'] for q in s['guesses'])
            games[word] += 1
            guessed[word] += found
            phrase = ' '.join(g['game_phrase'])
            phrases[word].add(phrase)
            for i in icons:
                used[word][i] += 1
                helped[word][i] += found
                within[word][i].add(phrase)
where = {i['name']: 'https:' + i['src'] for i in load('icon_list.json')}
words, icons = {}, {}
for word, n in games.items():
    # (a word met in one or two phrases was drawn together with the rest of them: that says nothing of the word)
    if n < 15 or len(phrases[word]) < 5:
        continue
    wide = lambda i: len(within[word][i]) >= max(3, len(phrases[word]) * 0.25)
    # what is drawn for this word more than for any other, and often
    lift = lambda i: used[word][i] / n * math.log(used[word][i] / n / (seen[i] / total))
    best = [i for i in sorted(used[word], key=lift, reverse=True) if used[word][i] >= max(3, n * 0.1) and lift(i) > 0.05 and i in where and wide(i)][:6]
    if best:
        words[word] = [n, len(phrases[word]), [[i, used[word][i], helped[word][i]] for i in best]]
        icons.update({i: where[i] for i in best})
save('drawn.json', {'words': words, 'icons': icons})

# ── how many people, shown a pictogram with no word, wrote the word it stands for (Díez et al. 2024) ──
z, n = zipfile.ZipFile(os.path.join(here, 'Table_1.XLSX')), '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
text = [''.join(t.text or '' for t in s.iter(n + 't')) for s in ET.fromstring(z.read('xl/sharedStrings.xml'))]
rows = []
for r in ET.fromstring(z.read('xl/worksheets/sheet1.xml')).iter(n + 'row'):
    cells = {}
    for c in r:
        v = c.find(n + 'v')
        if v is not None:
            cells[re.match('[A-Z]+', c.get('r'))[0]] = text[int(v.text)] if c.get('t') == 's' else v.text
    rows.append(cells)
names, named = rows[0], collections.defaultdict(set)
for e in load('es.json'):
    if e['created'][:4] <= '2018':
        for q in e['keywords']:
            named[(q['keyword'] or '').lower().strip()].add(e['_id'])
one, some = {}, {}
for r in rows[1:]:
    r = {names[k]: v for k, v in r.items() if k in names}
    ids = named[r['arasaac.name'].lower()]
    row = [round(float(r['transparency.proportion']), 2), r['modal.name'], round(float(r['modal.name.proportion']), 2), round(float(r['arasaac.modal.relatedness'] or 0), 2) if 'arasaac.modal.relatedness' in r else 0]
    # the table names its pictures by word: only where one picture has that name is it sure which was shown
    if len(ids) == 1:
        one[str(next(iter(ids)))] = row
    elif ids:
        for i in ids:
            some[str(i)] = row
save('tested.json', {'one': one, 'some': some})
print(len(words), 'words drawn;', len(icons), 'icons;', len(one), 'pictures tested;', len(some), 'of a tested word')
