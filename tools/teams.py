"""Most-played teams for Macar Dex (writes teams.js).

  python tools/teams.py online            # Limitless: current regulation, last 30 days, 25+ players
  python tools/teams.py official FILE     # official events, from the JSON tools/rk9_teams.js leaves in the browser (see docs)
  python tools/teams.py build             # write teams.js from tools/teams-data/*.json

Teams are grouped by their 6 Pokémon (Mega form taken from the Mega Stone). Standard library only; never executes
downloaded content (JSON is parsed, nothing else). Raw and grouped data live in tools/teams-data/.
"""
import json, os, re, sys, time, urllib.request, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'tools', 'teams-data')
UA = {'User-Agent': 'MacarDex/1.0 (fan study app)'}
TOP = 30  # groups kept for online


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
    res = {'reg': CURREG, 'date': last, 'events': used, 'teams': len(raw), 'list': group(raw)}
    os.makedirs(DATA, exist_ok=True)
    json.dump(res, open(os.path.join(DATA, 'online.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f"online: {used} events, {len(raw)} teams, {len(res['list'])} groups, top n={res['list'][0]['n'] if res['list'] else 0}")


def official(path):
    """path: JSON {ID: {teams, list:[[count, best standing, "Name|Item|Ability|Nature|m1/m2/m3/m4;..."]]}}
    as left in window.RK9P.done by tools/rk9_teams.js (already grouped in the browser)."""
    src = json.load(open(path, encoding='utf-8'))
    os.makedirs(DATA, exist_ok=True)
    for eid, ev in src.items():
        out = {}
        for n, best, s in ev['list']:
            team = []
            for mon in s.split(';'):
                nm, it, ab, nat, mv = (mon.split('|') + [''] * 5)[:5]
                team.append({'k': mon_key(nm, it), 'i': it, 'a': ab, 'm': [x for x in mv.split('/') if x][:4], 'nat': nat})
            ks = [m['k'] for m in team]
            if None in ks:
                continue
            sig = tuple(sorted(ks))
            g = out.get(sig)
            if g:  # two RK9 spellings of the same team
                g['n'] += n
                if best and (not g.get('best') or best < g['best']):
                    g['best'] = best
                continue
            g = {'n': n, 's': team}
            if best:
                g['best'] = best
            out[sig] = g
        L = sorted(out.values(), key=lambda g: (-g['n'], g.get('best') or 1e9))
        res = {'teams': ev['teams'], 'list': L}
        json.dump(res, open(os.path.join(DATA, f'official-{eid}.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        print(f"official {eid}: {ev['teams']} teams, {len(L)} groups, top n={L[0]['n'] if L else 0}")


def build():
    out = {'online': None, 'events': {}}
    for f in sorted(x for x in os.listdir(DATA) if x.endswith('.json')):
        d = json.load(open(os.path.join(DATA, f), encoding='utf-8'))
        if f == 'online.json':
            out['online'] = d
        elif f.startswith('official-'):
            out['events'][f[9:-5]] = d
    s = '/* Most-played teams (tools/teams.py). Grouped by the same 6 Pokémon. */\nwindow.TEAMS=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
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
