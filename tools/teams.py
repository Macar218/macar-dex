"""Most-played teams for Macar Dex (writes teams.js).

  python tools/teams.py online            # Limitless: current regulation, last 30 days, 25+ players
  python tools/teams.py official FILE     # official events: every Masters team list -> teams/<ID>.json, from tools/rk9_teams.js (see docs)
  python tools/teams.py build             # write teams.js (online + event index) and teams/<ID>-top.json

Online teams are grouped by their 6 Pokémon (Mega form taken from the Mega Stone). Standard library only; never executes
downloaded content (JSON is parsed, nothing else). Raw and grouped data live in tools/teams-data/.
"""
import json, os, re, sys, time, urllib.request, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'tools', 'teams-data')
TEAMS = os.path.join(ROOT, 'teams')  # official: <ID>.json (every Masters list, by `official`) + <ID>-top.json (by `build`)
UA = {'User-Agent': 'MacarDex/1.0 (fan study app)'}
TOP = 30  # groups kept for online
TOPOFF = 50  # official: groups and standings in teams/<ID>-top.json (the rest loads on Show more)


def js_array(path, name):
    s = open(os.path.join(ROOT, path), encoding='utf-8').read()
    m = re.search(r'window\.' + name + r'\s*=\s*(\[.*?\]);', s, re.S)
    return json.loads(m.group(1))


def js_value(path, name):
    s = open(os.path.join(ROOT, path), encoding='utf-8').read()
    m = re.search(r'window\.' + name + r'\s*=\s*"([^"]*)"', s)
    return m.group(1) if m else ''


KEYS = set(js_array('meta.js', 'KEYS'))
MEGA = {i['n']: i['mega'] for i in js_array('items.js', 'ITEMS') if i.get('mega')}
CURREG = js_value('meta.js', 'CURREG')
# Mega Stones shared by several forms: the form decides the Mega
MEGA_FORM = {('tatsugiri', 'Tatsugirinite'): 'tatsugiricurlymega', ('tatsugiricurly', 'Tatsugirinite'): 'tatsugiricurlymega',
             ('tatsugiridroopy', 'Tatsugirinite'): 'tatsugiridroopymega', ('tatsugiristretchy', 'Tatsugirinite'): 'tatsugiristretchymega',
             ('meowsticf', 'Meowsticite'): 'meowsticfmega', ('meowstic', 'Meowsticite'): 'meowsticmmega', ('meowsticm', 'Meowsticite'): 'meowsticmmega'}
COSMETIC = re.compile(r'(three|four|family|blue|yellow|white|green|curly|male|m)$')
UNKNOWN = {}


def strip(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())


def form_key(name):
    k = strip(name)
    if k in KEYS:
        return k
    alias = COSMETIC.sub('', k)
    return alias if alias in KEYS else None


def mon_key(name, item):
    base = form_key(name)
    if item in MEGA and not base:
        mk = strip(MEGA[item])
        if mk in KEYS:
            return mk
    if base and item in MEGA:
        mk = MEGA_FORM.get((base, item)) or strip(MEGA[item])
        if mk in KEYS:
            return mk
    if base:
        return base
    UNKNOWN[name] = UNKNOWN.get(name, 0) + 1
    return None


def get(url):
    for t in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return json.loads(r.read().decode('utf-8'))
        except Exception:
            time.sleep(2 + 3 * t)
    raise RuntimeError('failed: ' + url)


def group(raw):
    """raw: [{p, w, l, team:[{k,n,i,a,m,nat}]}] -> top groups"""
    G = {}
    for t in raw:
        ks = [m['k'] for m in t['team']]
        if len(ks) != 6 or None in ks:
            continue
        sig = tuple(sorted(ks))
        g = G.setdefault(sig, {'n': 0, 'w': 0, 'l': 0, 'best': None, 's': None, 'sw': -1})
        g['n'] += 1
        g['w'] += t.get('w') or 0
        g['l'] += t.get('l') or 0
        p = t.get('p')
        better = (p is not None and (g['best'] is None or p < g['best'])) or (g['best'] is None and (t.get('w') or 0) > g['sw'])
        if p is not None and (g['best'] is None or p < g['best']):
            g['best'] = p
        if better or g['s'] is None:
            g['s'] = [{'k': m['k'], 'i': m.get('i') or '', 'a': m.get('a') or '', 'm': (m.get('m') or [])[:4], 'nat': m.get('nat') or ''} for m in t['team']]
            g['sw'] = t.get('w') or 0
    out = sorted(G.values(), key=lambda g: (-g['n'], g['best'] if g['best'] is not None else 1e9))[:TOP]
    for g in out:
        g.pop('sw')
        if g['best'] is None:
            g.pop('best')
    return out


def online():
    today = datetime.datetime.now(datetime.timezone.utc).date()
    start = today - datetime.timedelta(days=30)
    reg_start = {'regmd': datetime.date(2026, 12, 3)}.get(CURREG)
    if not reg_start:
        print(f'WARNING: no start date for {CURREG} in reg_start (teams.py online): teams from the previous regulation may be mixed in. Add it.')
    if reg_start and reg_start > start:
        start = reg_start
    tours, page = [], 1
    while True:
        L = get(f'https://play.limitlesstcg.com/api/tournaments?game=VGC&limit=100&page={page}')
        if not L:
            break
        for t in L:
            d = datetime.date.fromisoformat(t['date'][:10])
            if start <= d <= today and (t.get('players') or 0) >= 25:
                tours.append(t)
        if datetime.date.fromisoformat(L[-1]['date'][:10]) < start:
            break
        page += 1
        time.sleep(.5)
    raw, used, last = [], 0, ''
    other = re.compile(r'\b(reg(ulation)?\s*[- ]?(m-?[abc]|[a-z])\b|m-?[abc]\b|sv\b|scarlet|violet)', re.I)
    for t in tours:
        if other.search(t['name']) and not re.search(r'm-?d\b', t['name'], re.I):
            continue
        cache = os.path.join(DATA, 'cache', t['id'] + '.json')
        if os.path.exists(cache):
            st = json.load(open(cache, encoding='utf-8'))
        else:
            try:
                st = get(f"https://play.limitlesstcg.com/api/tournaments/{t['id']}/standings")
            except RuntimeError as e:
                print('skipped', t['name'][:40].encode('ascii', 'replace').decode(), e)
                continue
            os.makedirs(os.path.dirname(cache), exist_ok=True)
            json.dump(st, open(cache, 'w', encoding='utf-8'))
            time.sleep(1)
        lists = [s for s in st if s.get('decklist')]
        if not lists:
            continue
        # Champions only: most teams carry a Mega Stone (Scarlet/Violet has none)
        if sum(1 for s in lists if any((m.get('item') or '') in MEGA for m in s['decklist'])) < len(lists) / 2:
            continue
        used += 1
        last = max(last, t['date'][:10])
        for s in lists:
            team = [{'k': mon_key(m.get('id') or m.get('name') or '', m.get('item') or ''), 'n': m.get('name'), 'i': m.get('item'),
                     'a': m.get('ability'), 'm': m.get('attacks') or [], 'nat': m.get('nature')} for m in s['decklist']]
            rec = s.get('record') or {}
            raw.append({'p': s.get('placing'), 'w': rec.get('wins', 0), 'l': rec.get('losses', 0), 'team': team})
    # Tally per form for tools/ladder_sets.js (forms the ladder does not have yet)
    T = {}
    for t in raw:
        ks = [m['k'] for m in t['team'] if m['k']]
        for m in t['team']:
            if not m['k']:
                continue
            x = T.setdefault(m['k'], {'n': 0, 'a': {}, 'i': {}, 'nat': {}, 'm': {}, 't': {}})
            x['n'] += 1
            for f in ('a', 'i', 'nat'):
                if m[f]:
                    x[f][m[f]] = x[f].get(m[f], 0) + 1
            for v in set(m['m']):
                x['m'][v] = x['m'].get(v, 0) + 1
            for v in set(ks) - {m['k']}:
                x['t'][v] = x['t'].get(v, 0) + 1
    for x in T.values():
        for f in ('a', 'i', 'nat', 'm', 't'):
            x[f] = list(x[f].items())
    os.makedirs(os.path.join(DATA, 'cache'), exist_ok=True)
    json.dump({'reg': CURREG, 'date': last, 'teams': len(raw), 'sets': T}, open(os.path.join(DATA, 'cache', 'online-sets.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    res = {'reg': CURREG, 'date': last, 'events': used, 'teams': len(raw), 'list': group(raw)}
    os.makedirs(DATA, exist_ok=True)
    json.dump(res, open(os.path.join(DATA, 'online.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f"online: {used} events, {len(raw)} teams, {len(res['list'])} groups, top n={res['list'][0]['n'] if res['list'] else 0}")


def official(path):
    """path: JSON {ID: {teams, list:[[standing, player, country, "Name|Item|Ability|Nature|m1/m2/m3/m4;..."]]}}
    as left (gzip + base64) in window.RK9P.gz by tools/rk9_teams.js. Keeps every team list; the app groups them."""
    raw = open(path, 'rb').read().strip()
    if not raw.startswith(b'{'):
        import base64, gzip
        raw = gzip.decompress(base64.b64decode(raw))
    src = json.loads(raw.decode('utf-8'))
    for eid, ev in src.items():
        L = []
        for p, name, cc, s in ev['list']:
            team = []
            for mon in s.replace('’', "'").split(';'):  # RK9 writes King’s Shield / King’s Rock
                nm, it, ab, nat, mv = (mon.split('|') + [''] * 5)[:5]
                team.append([mon_key(nm, it), it, ab, nat, [x for x in mv.split('/') if x][:4]])
            if None in (m[0] for m in team):
                continue
            L.append([p, name, cc, team])
        L.sort(key=lambda t: t[0] or 1e9)
        res = {'teams': len(L), 'list': L}
        os.makedirs(TEAMS, exist_ok=True)
        open(os.path.join(TEAMS, eid + '.json'), 'w', encoding='utf-8', newline='\n').write(json.dumps(res, ensure_ascii=False, separators=(',', ':')))
        print(f"official {eid}: {len(ev['list'])} lists, {len(L)} kept")


def build():
    out = {'online': json.load(open(os.path.join(DATA, 'online.json'), encoding='utf-8')), 'events': {}}
    for f in sorted(x for x in os.listdir(TEAMS) if x.endswith('.json') and not x.endswith('-top.json')):
        eid, d = f[:-5], json.load(open(os.path.join(TEAMS, f), encoding='utf-8'))
        out['events'][eid] = {'teams': d['teams']}
        # light file the app loads first: top 50 groups (same grouping as app.js ttOfficial) + first 50 standings
        G = {}
        for p, name, cc, team in d['list']:  # list is sorted by standing, so the first copy is the best placed
            sig = '|'.join(sorted(m[0] for m in team))
            g = G.get(sig)
            if not g:
                g = G[sig] = {'n': 0, 'best': None, 's': team, 'pl': []}
            g['n'] += 1
            g['pl'].append([p, name, cc])
            if p and (g['best'] is None or p < g['best']):
                g['best'], g['s'] = p, team
        groups = sorted(G.values(), key=lambda g: (-g['n'], g['best'] or 1e9))
        top = {'teams': d['teams'], 'diff': len(groups), 'groups': groups[:TOPOFF], 'std': d['list'][:TOPOFF]}
        tj = json.dumps(top, ensure_ascii=False, separators=(',', ':'))
        open(os.path.join(TEAMS, eid + '-top.json'), 'w', encoding='utf-8', newline='\n').write(tj)
        print(f'teams/{eid}-top.json', len(tj.encode('utf-8')), 'bytes')
    s = '/* Most-played teams (tools/teams.py). Online grouped by the same 6 Pokémon; official events live in teams/. */\nwindow.TEAMS=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(os.path.join(ROOT, 'teams.js'), 'w', encoding='utf-8', newline='\n').write(s)
    print('teams.js', len(s.encode('utf-8')), 'bytes')


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'online':
        online()
    elif cmd == 'official':
        official(sys.argv[2])
    elif cmd == 'build':
        build()
    else:
        print(__doc__)
        sys.exit(1)
    if UNKNOWN:
        print('UNKNOWN forms (not in KEYS):', UNKNOWN)
