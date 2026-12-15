/* Most-used sets of every form (writes sets.js and the CSETS line and `u` of items.js).

     python -I tools/teams.py online     # first: leaves the tally of online tournaments in tools/teams-data/cache/online-sets.json
     node tools/ladder_sets.js           # then this
     node tools/check_data.js

   Macar Dex and Macar Showdown (calculator and team builder) both read these two files. Sources per form, best first:
     ''    VGC ladder of the newest regulation with stats, 1760+        (no mark)
     low   the same ladder, every rating (forms under the 1760+ cut-off)
     on    Limitless online tournaments of the current regulation: ability, item, nature and moves; team lists carry no SP,
           so spreads come from a Champions singles ladder when there is one
     sg    Champions singles ladders (National Dex, OU, BSS): only when there is nothing in VGC
     form  another form of the same Pokémon (`of` = its key)
   The mark is `f` in SETS and CSETS (spreads that are not VGC: `fs:"sg"` in CSETS). Never invents a set: no data, no entry.
   A new regulation needs nothing here: its ladder is used as soon as Smogon publishes it. Standard library only. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = path.join(__dirname, '..'), CACHE = path.join(__dirname, 'teams-data', 'cache');
const window = {}, ctx = vm.createContext({ window });
for (const f of ['data.js', 'moves.js', 'items.js', 'meta.js', 'sets.js']) vm.runInContext(fs.readFileSync(path.join(R, f), 'utf8'), ctx);
const W = window, id = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const DEX = new Map(W.DEX.map(d => [d.k, d])), ITEM = new Map(W.ITEMS.map(i => [id(i.n), i.n])), MOVE = new Map(W.MOVES.map(m => [id(m.n), m]));
const ABIL = new Map(W.DEX.flatMap(d => d.a.map(a => [id(a[0]), a[0]])));
const NAT = new Set('Adamant Bashful Bold Brave Calm Careful Docile Gentle Hardy Hasty Impish Jolly Lax Lonely Mild Modest Naive Naughty Quiet Quirky Rash Relaxed Sassy Serious Timid'.split(' '));
const BASE = 'https://www.smogon.com/stats/', MIN = 20; // MIN: fewer appearances than this say nothing
const nA = 3, nI = 5, nS = 6, nM = 12, nT = 6;
const r1 = x => Math.round(x * 10) / 10;
const baseOf = k => { const n = DEX.get(k).n.replace(/-Mega(-[A-Z])?$/, ''); return DEX.has(id(n)) ? id(n) : id(n.split('-')[0]); };
const learn = k => { const L = W.LEARN[k] || W.LEARN[baseOf(k)] || W.LEARN[id(DEX.get(k).n.split('-')[0])]; return L ? new Set(L.map(i => W.MOVES[i].n)) : null; };

async function text(url) {
  for (let t = 0; ; t++) {
    try { const r = await fetch(url, { signal: AbortSignal.timeout(120000) }); if (r.status === 404) return null; if (!r.ok) throw new Error(r.status); return await r.text(); }
    catch (e) { if (t > 2) throw new Error(url + ': ' + e.message); await new Promise(s => setTimeout(s, 3000 * (t + 1))); }
  }
}
async function chaos(month, name) {
  const file = path.join(CACHE, `${month}-${name}.json`);
  if (!fs.existsSync(file)) { const t = await text(`${BASE}${month}/chaos/${name}.json`); if (!t) return null; JSON.parse(t); fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(file, t); }
  const out = new Map();
  for (const [n, d] of Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')).data)) if (DEX.has(id(n))) out.set(id(n), d);
  return out;
}
const top = (o, tot, n, name) => Object.entries(o || {}).map(([k, v]) => [name(k), r1(v / tot * 100)]).filter(x => x[0] && x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, n);
function spreads(d, tot) {
  return Object.entries(d.Spreads || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => { const [n, s] = k.split(':'); return [n, s.split('/').map(Number), r1(v / tot * 100)]; })
    .filter(([n, s, pc]) => pc > 0 && NAT.has(n) && s.length === 6 && s.every(x => x >= 0 && x <= 32) && s.reduce((a, b) => a + b, 0) <= 66 && s.some(x => x)).slice(0, nS);
}
function read(d, k, f) {
  const tot = Object.values(d.Abilities || {}).reduce((a, b) => a + b, 0);
  if (!(tot > 0)) return null;
  const L = learn(k), mark = f ? { f } : {};
  return {
    set: { a: top(d.Abilities, tot, nA, x => ABIL.get(x)), m: top(d.Moves, tot, nM, x => { const m = MOVE.get(x); return m && (!L || L.has(m.n)) ? m.n : ''; }), t: f === 'sg' ? [] : top(d.Teammates, tot, nT, x => (DEX.has(id(x)) ? id(x) : '')), ...mark },
    cs: { i: top(d.Items, tot, nI, x => ITEM.get(x)), s: spreads(d, tot), ...mark }
  };
}

(async () => {
  const months = [...new Set([...(await text(BASE)).matchAll(/href="(\d{4}-\d{2})\/"/g)].map(m => m[1]))].sort().reverse();
  const month = months[0], list = [...new Set([...(await text(`${BASE}${month}/chaos/`)).matchAll(/href="(gen9champions[a-z0-9]+)-0\.json"/g)].map(m => m[1]))];
  const vgc = list.filter(x => /^gen9championsvgc\d{4}reg[a-z]+$/.test(x) && !x.endsWith('bo3')).sort().reverse();
  if (!vgc.length) throw new Error('no VGC ladder in ' + month);
  const cur = vgc[0];
  const main = await chaos(month, cur + '-1760'), low = await chaos(month, cur + '-0');
  const singles = [];
  for (const x of ['gen9championsnationaldex', 'gen9championsou', list.filter(x => x.startsWith('gen9championsbss') && !x.endsWith('bo3')).sort().pop()]) if (x && list.includes(x)) singles.push(await chaos(month, x + '-0'));
  // Regulation newer than the ladder: what it brought is only in its online tournaments.
  let on = {};
  try { const o = JSON.parse(fs.readFileSync(path.join(CACHE, 'online-sets.json'), 'utf8')); if (o.reg === W.CURREG) on = o.sets; } catch (e) { console.log('WARNING: no online-sets.json; run first: python -I tools/teams.py online'); }

  const SETS = {}, CSETS = {}, count = {};
  const put = (k, f, set, cs) => { SETS[k] = set; CSETS[k] = cs; count[f || 'ladder'] = (count[f || 'ladder'] || 0) + 1; };
  const single = (k, min = MIN) => singles.map(m => m && m.get(k)).filter(d => d && d['Raw count'] >= min).sort((a, b) => b['Raw count'] - a['Raw count'])[0];
  const enough = (x, k) => x.set.m.length >= Math.min(4, (learn(k) || { size: 4 }).size || 1); // Ditto only has Transform
  const left = [];
  const order = [...main.keys()].filter(k => main.get(k).usage > 0).sort((a, b) => main.get(b).usage - main.get(a).usage);
  const online = (k, o) => {
    const own = single(k) || single(baseOf(k)) || single(id(DEX.get(k).n.split('-')[0])) || single(k, 1);
    // Limitless writes some names in two ways («Flash Fire», «flashfire»): added up here.
    const L = learn(k), pc = (x, n, name) => { const sum = {}; for (const [a, v] of x) { const q = name(a); if (q) sum[q] = (sum[q] || 0) + v; } return top(sum, o.n, n, y => y); };
    // Nature from the team lists; the points, from singles: first the spreads with the natures people really bring.
    const nat = pc(o.nat, 4, x => (NAT.has(x) ? x : '')), rank = n => { const i = nat.findIndex(x => x[0] === n); return i < 0 ? 9 : i; };
    const sp = own ? spreads(own, Object.values(own.Abilities).reduce((x, y) => x + y, 0)).sort((x, y) => rank(x[0]) - rank(y[0]) || y[2] - x[2]) : [];
    put(k, 'on', { a: pc(o.a, nA, x => ABIL.get(id(x))), m: pc(o.m, nM, x => { const m = MOVE.get(id(x)); return m && (!L || L.has(m.n)) ? m.n : ''; }), t: pc(o.t, nT, x => (DEX.has(x) ? x : '')), f: 'on', n: o.n },
      { i: pc(o.i, nI, x => ITEM.get(id(x))), s: sp, nat, f: 'on', ...(sp.length ? { fs: 'sg' } : {}) });
  };
  for (const k of [...order, ...[...DEX.keys()].filter(x => !order.includes(x))]) {
    const a = main.get(k) && read(main.get(k), k, '');
    if (a && enough(a, k)) { put(k, '', a.set, a.cs); continue; }
    const b = low.get(k) && low.get(k)['Raw count'] >= MIN && read(low.get(k), k, 'low');
    if (b && enough(b, k)) { put(k, 'low', b.set, b.cs); continue; }
    const o = on[k], sd = single(k), s = sd && read(sd, k, 'sg');
    if (o && o.n >= 5) { online(k, o); continue; }
    if (s && enough(s, k)) { put(k, 'sg', s.set, s.cs); continue; }
    left.push(k);
  }
  const none = [];
  for (const k of left) {
    // Same Pokémon, another form with the same stats role: its base, the Mega of this base, or a sister form.
    // A sister with the same Mega status goes first: a Mega only tells its stone as item.
    const b = baseOf(k), root = n => DEX.get(n).n.split('-')[0], mega = n => (DEX.get(n).m ? 1 : 0);
    const sis = [...DEX.keys()].filter(x => x !== k && root(x) === root(k) && SETS[x] && !SETS[x].of).sort((x, y) => (mega(x) !== mega(k)) - (mega(y) !== mega(k)) || (x !== b) - (y !== b));
    const of = sis[0], own = new Set(DEX.get(k).a.map(a => a[0])), L = learn(k);
    if (!of || (mega(of) && !mega(k) && single(k, 5))) {
      // Last resort: the few lists there are (`n` says how many).
      const few = single(k, 1), f = few && read(few, k, 'sg');
      if (on[k]) online(k, on[k]);
      else if (f) { f.set.n = f.cs.n = few['Raw count']; put(k, 'sg', f.set, f.cs); } else none.push(DEX.get(k).n);
      continue;
    }
    const S = SETS[of], C = CSETS[of], stones = new Set(W.ITEMS.filter(i => i.mega).map(i => i.n));
    put(k, 'form', { a: own.size === 1 ? [[[...own][0], 100]] : S.a.filter(x => own.has(x[0])), m: S.m.filter(x => !L || L.has(x[0])), t: S.t, f: 'form', of }, { ...C, i: C.i.filter(x => DEX.get(k).m ? x[0] === DEX.get(k).i : !stones.has(x[0])), f: 'form', of });
  }

  // `u` of each item: who carries it in its top 3, by %, 12 at most. Mega Stones without ladder data keep theirs.
  const U = {};
  for (const [k, c] of Object.entries(CSETS)) if (c.f !== 'form' && c.f !== 'sg') for (const [n, v] of c.i.slice(0, 3)) (U[n] = U[n] || []).push([k, v]);
  for (const i of W.ITEMS) { const u = (U[i.n] || []).sort((a, b) => b[1] - a[1]).slice(0, 12); if (u.length || !i.mega) i.u = u; }

  const before = { S: W.SETS, C: W.CSETS };
  fs.writeFileSync(path.join(R, 'sets.js'), 'window.SETS=' + JSON.stringify(SETS) + ';\n');
  const src = fs.readFileSync(path.join(R, 'items.js'), 'utf8'), at = src.indexOf('window.CSETS=');
  const head = src.slice(0, at), a0 = head.indexOf('['), a1 = head.lastIndexOf(']');
  fs.writeFileSync(path.join(R, 'items.js'), head.slice(0, a0) + JSON.stringify(W.ITEMS) + head.slice(a1 + 1) + 'window.CSETS=' + JSON.stringify(CSETS) + ';\n');
  const chg = Object.keys(SETS).filter(k => before.S[k] && before.S[k].m[0] && SETS[k].m[0] && before.S[k].m[0].join() !== SETS[k].m[0].join()).length;
  console.log(`${month} ${cur}: ${Object.keys(SETS).length}/${DEX.size} forms`, JSON.stringify(count), `| top move changed in ${chg} of ${Object.keys(before.S).length}`);
  console.log('without spreads:', Object.keys(CSETS).filter(k => !CSETS[k].s.length).map(k => DEX.get(k).n).join(', ') || '-', '| without any data:', none.join(', ') || '-');
})().catch(e => { console.error('FAILED, nothing written:', e.message); process.exit(1); });
