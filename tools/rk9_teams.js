/* Official team lists from RK9. Run in an rk9.gg tab (built-in browser, javascript tool):
     1. window.RK9EVENTS = [['LVG','LV002-GAcR2TUERtuPPp'], ...];   // meta.js event id + RK9 VG tournament id
     2. paste this file (it starts in the background; progress in window.RK9P: cur, n, of, err)
     3. when RK9P.cur === 'finished', RK9P.gz holds the result (JSON, gzip, base64). Read it in slices
        (RK9P.gz.slice(a, b)), join them into one file and run
        python tools/teams.py official FILE && python tools/teams.py build
   Reads every Masters team list: player, country, standing and the 6 sets. Grouping happens in the app. */
(async () => {
  const FORM = {'Female': 'F', 'Hisuian Form': 'Hisui', 'Alolan Form': 'Alola', 'Galarian Form': 'Galar', 'Eternal Flower': 'Eternal',
    'Dusk Form': 'Dusk', 'Heat Rotom': 'Heat', 'Wash Rotom': 'Wash', 'Frost Rotom': 'Frost', 'Mow Rotom': 'Mow', 'Fan Rotom': 'Fan',
    'Super Size': 'Super', 'Large Size': 'Large', 'Low Key Form': 'Low-Key', 'Stretchy Form': 'Stretchy', 'Droopy Form': 'Droopy',
    'Paldean Form - Combat Breed': 'Paldea-Combat', 'Paldean Form - Blaze Breed': 'Paldea-Blaze', 'Paldean Form - Aqua Breed': 'Paldea-Aqua'};
  const P = window.RK9P = {done: {}, cur: '', n: 0, of: 0, err: [], forms: {}, gz: ''};
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const parse = h => {
    const d = new DOMParser().parseFromString(h, 'text/html');
    return [...d.querySelectorAll('.lang-EN .pokemon')].map(el => {
      const txt = el.textContent.replace(/\s+/g, ' ').trim();
      const m = txt.match(/^(.*?)\s+EN\b/);
      let name = m ? m[1].trim() : txt.split(' ')[0];
      const fm = name.match(/^(.*?)\s*\[(.*)\]$/);
      if (fm) { name = fm[1].trim(); const f = FORM[fm[2].trim()]; if (f) name += '-' + f; else P.forms[fm[2]] = 1; }
      const g = re => (txt.match(re) || [, ''])[1].trim();
      return [name, g(/Held Item:\s*(.*?)\s+(Stat Alignment|Tera Type|$)/), g(/Ability:\s*(.*?)\s+Held Item:/), g(/Stat Alignment:\s*(\w+)/),
        [...el.querySelectorAll('.badge')].map(b => b.textContent.trim()).filter(Boolean).join('/')].join('|');
    });
  };
  for (const [id, rk] of window.RK9EVENTS) {
    P.cur = id;
    const d = new DOMParser().parseFromString(await (await fetch('/roster/' + rk)).text(), 'text/html');
    const rows = [...d.querySelectorAll('table tbody tr')].map(tr => {
      const c = [...tr.querySelectorAll('td')].map(x => x.textContent.replace(/\s+/g, ' ').trim()), a = tr.querySelector('a[href*="/teamlist/public/"]');
      return {div: c[4], name: (c[1] + ' ' + c[2]).trim(), cc: c[3] || '', p: parseInt(c[7], 10) || null, href: a && a.getAttribute('href')};
    }).filter(r => r.div === 'Masters' && r.href);
    P.n = 0; P.of = rows.length;
    const L = [];
    for (let i = 0; i < rows.length; i += 6) {
      await Promise.all(rows.slice(i, i + 6).map(async r => {
        for (let t = 0; t < 3; t++) {
          try {
            const team = parse(await (await fetch(r.href)).text());
            if (team.length === 6) L.push([r.p, r.name, r.cc, team.join(';')]);
            return;
          } catch (e) { await sleep(1500); }
        }
        P.err.push(id + ' ' + r.href);
      }));
      P.n = Math.min(rows.length, i + 6);
      await sleep(80);
    }
    L.sort((a, b) => (a[0] || 1e9) - (b[0] || 1e9));
    P.done[id] = {teams: L.length, list: L};
  }
  const gz = await new Response(new Blob([JSON.stringify(P.done)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  let s = ''; const u = new Uint8Array(gz);
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  P.gz = btoa(s);
  P.cur = 'finished';
})();
