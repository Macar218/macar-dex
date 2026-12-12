/* Official most-played teams from RK9. Run in an rk9.gg tab (built-in browser, javascript tool):
     1. window.RK9EVENTS = [['LVG','LV002-GAcR2TUERtuPPp'], ...];   // meta.js event id + RK9 VG tournament id
     2. paste this file (it starts in the background; progress in window.RK9P: cur, n, of, err)
     3. when RK9P.cur === 'finished', return JSON.stringify(RK9P.done), save it to a file and run
        python tools/teams.py official FILE && python tools/teams.py build
   Reads every Masters team list, groups teams by their 6 Pokémon (Mega Stone included) in the page and keeps
   only the top 15 groups per event, so little data has to leave the browser. */
(async () => {
  const FORM = {'Female': 'F', 'Hisuian Form': 'Hisui', 'Alolan Form': 'Alola', 'Galarian Form': 'Galar', 'Eternal Flower': 'Eternal',
    'Dusk Form': 'Dusk', 'Heat Rotom': 'Heat', 'Wash Rotom': 'Wash', 'Frost Rotom': 'Frost', 'Mow Rotom': 'Mow', 'Fan Rotom': 'Fan',
    'Super Size': 'Super', 'Large Size': 'Large', 'Low Key Form': 'Low-Key', 'Stretchy Form': 'Stretchy', 'Droopy Form': 'Droopy',
    'Paldean Form - Combat Breed': 'Paldea-Combat', 'Paldean Form - Blaze Breed': 'Paldea-Blaze', 'Paldean Form - Aqua Breed': 'Paldea-Aqua'};
  const P = window.RK9P = {done: {}, cur: '', n: 0, of: 0, err: [], forms: {}};
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const isMega = i => /ite( [XYZ])?$/.test(i) && i !== 'Eviolite';
  const parse = h => {
    const d = new DOMParser().parseFromString(h, 'text/html');
    return [...d.querySelectorAll('.lang-EN .pokemon')].map(el => {
      const txt = el.textContent.replace(/\s+/g, ' ').trim();
      const m = txt.match(/^(.*?)\s+EN\b/);
      let name = m ? m[1].trim() : txt.split(' ')[0];
      const fm = name.match(/^(.*?)\s*\[(.*)\]$/);
      if (fm) { name = fm[1].trim(); const f = FORM[fm[2].trim()]; if (f) name += '-' + f; else P.forms[fm[2]] = 1; }
      const g = re => (txt.match(re) || [, ''])[1].trim();
      return {n: name, a: g(/Ability:\s*(.*?)\s+Held Item:/), i: g(/Held Item:\s*(.*?)\s+(Stat Alignment|Tera Type|$)/),
        nat: g(/Stat Alignment:\s*(\w+)/), m: [...el.querySelectorAll('.badge')].map(b => b.textContent.trim()).filter(Boolean)};
    });
  };
  for (const [id, rk] of window.RK9EVENTS) {
    P.cur = id;
    const d = new DOMParser().parseFromString(await (await fetch('/roster/' + rk)).text(), 'text/html');
    const rows = [...d.querySelectorAll('table tbody tr')].map(tr => {
      const c = tr.querySelectorAll('td'), a = tr.querySelector('a[href*="/teamlist/public/"]');
      return {div: c[4] && c[4].textContent.trim(), p: parseInt(c[7] && c[7].textContent, 10) || null, href: a && a.getAttribute('href')};
    }).filter(r => r.div === 'Masters' && r.href);
    P.n = 0; P.of = rows.length;
    const G = {}; let tot = 0;
    for (let i = 0; i < rows.length; i += 6) {
      await Promise.all(rows.slice(i, i + 6).map(async r => {
        for (let t = 0; t < 3; t++) {
          try {
            const team = parse(await (await fetch(r.href)).text());
            if (team.length === 6) {
              tot++;
              const sig = team.map(x => x.n + (isMega(x.i) ? '@' + x.i : '')).sort().join('|');
              const g = G[sig] || (G[sig] = {n: 0, best: null, s: null});
              g.n++;
              if (r.p && (g.best === null || r.p < g.best)) { g.best = r.p; g.s = team; }
              if (!g.s) g.s = team;
            }
            return;
          } catch (e) { await sleep(1500); }
        }
        P.err.push(id + ' ' + r.href);
      }));
      P.n = Math.min(rows.length, i + 6);
      await sleep(80);
    }
    const L = Object.values(G).sort((a, b) => b.n - a.n || (a.best || 1e9) - (b.best || 1e9)).slice(0, 15);
    P.done[id] = {teams: tot, list: L.map(g => [g.n, g.best, g.s.map(x => [x.n, x.i, x.a, x.nat, x.m.join('/')].join('|')).join(';')])};
  }
  P.cur = 'finished';
})();
