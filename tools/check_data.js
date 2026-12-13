/* Macar Dex data check. Run before every data commit:  node tools/check_data.js
   Loads the data files (our own files, in a sandbox with a fake window) and cross-checks every reference:
   keys, moves, items, abilities, Spanish names, usage, events, sets, regulation lists and most-played teams.
   Prints the problems and exits with code 1 if there is any; "OK" and code 0 otherwise. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = path.join(__dirname, '..'), window = {}, ctx = vm.createContext({window});
for (const f of ['data.js', 'moves.js', 'es.js', 'items.js', 'meta.js', 'sets.js', 'teams.js'])
  vm.runInContext(fs.readFileSync(path.join(R, f), 'utf8'), ctx, {filename: f});
const W = window, E = [], bad = (...a) => E.push(a.join(' '));
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const DK = new Map(W.DEX.map(d => [d.k, d])), MN = new Map(W.MOVES.map(m => [m.n, m])), IN = new Map(W.ITEMS.map(i => [i.n, i]));
const TYPES = new Set(W.DEX.flatMap(d => d.t));

// Dex
const seen = new Set();
for (const d of W.DEX) {
  if (seen.has(d.k)) bad('DEX duplicate key', d.k); seen.add(d.k);
  if (norm(d.n) !== d.k) bad('DEX key does not match name', d.k, d.n);
  if (!Array.isArray(d.b) || d.b.length !== 6 || d.b.some(x => !(x >= 1 && x <= 255))) bad('DEX bad base stats', d.k);
  if (!d.t || !d.t.length || d.t.length > 2) bad('DEX bad types', d.k);
  for (const [a] of d.a || []) if (!W.ES.a[a]) bad('ability without Spanish name', d.k, a);
  if (d.m && d.i && !IN.has(d.i)) bad('Mega Stone not in ITEMS', d.k, d.i);
}
if (TYPES.size !== 18) bad('expected 18 types, got', [...TYPES].join(','));

// Moves and learnsets
for (const m of W.MOVES) { if (!TYPES.has(m.t)) bad('move with unknown type', m.n, m.t); if (!W.ES.m || !W.ES.m[m.n]) bad('move without Spanish name', m.n); }
for (const [k, L] of Object.entries(W.LEARN)) {
  if (!DK.has(k)) bad('LEARN for unknown form', k);
  for (const i of L || []) if (!(i >= 0 && i < W.MOVES.length)) bad('LEARN bad move index', k, i);
}

// Items and ladder sets
for (const i of W.ITEMS) {
  if (!i.img) bad('item without sprite', i.n); if (!i.es) bad('item without Spanish name', i.n); if (!i.d) bad('item without description', i.n);
  if (i.mega && !DK.has(norm(i.mega))) bad('Mega Stone for unknown form', i.n, i.mega);
  for (const u of i.u || []) { const k = Array.isArray(u) ? u[0] : u; if (!DK.has(k)) bad('item user not in DEX', i.n, k); }
}
for (const [k, c] of Object.entries(W.CSETS || {})) {
  if (!DK.has(k)) bad('CSETS unknown form', k);
  for (const [n] of c.i || []) if (n && !IN.has(n)) bad('CSETS unknown item', k, n);
  for (const [nat, sp] of c.s || []) {
    if (!Array.isArray(sp) || sp.length !== 6 || sp.some(x => x < 0 || x > 32) || sp.reduce((a, b) => a + b, 0) > 66) bad('CSETS bad SP spread', k, nat, JSON.stringify(sp));
  }
}

// Usage and events
for (const k of W.KEYS) if (!DK.has(k)) bad('KEYS entry not in DEX', k);
for (const [src, o] of Object.entries(W.USAGES)) for (const [k, v] of Object.entries(o)) {
  if (!DK.has(k)) bad('usage for unknown form', src, k);
  if (!(v >= 0 && v <= 100)) bad('usage out of range', src, k, v);
}
const ids = new Set();
for (const e of W.EVENTS) {
  if (!e.id || !e.name || !/^\d{4}-\d\d-\d\d$/.test(e.date || '') || !e.reg) bad('event missing id/name/date/reg', JSON.stringify(e).slice(0, 80));
  if (ids.has(e.id)) bad('duplicate event id', e.id); ids.add(e.id);
  for (const [k, v] of Object.entries(e.u || {})) { if (!DK.has(k)) bad('event usage for unknown form', e.id, k); if (!(v >= 0 && v <= 100)) bad('event usage out of range', e.id, k, v); }
}
if (!W.REGNEW || !W.REGNEW[W.CURREG]) bad('CURREG has no REGNEW entry', W.CURREG);
for (const [r, o] of Object.entries(W.REGNEW || {})) {
  for (const k of [...(o.p || []), ...(o.cp || [])]) if (!DK.has(k)) bad('REGNEW unknown form', r, k);
  for (const x of [...(o.m || []), ...(o.cm || [])]) if (!MN.has(x) && !W.MOVES.some(m => m.k === x)) bad('REGNEW unknown move', r, x);
  for (const x of [...(o.i || []), ...(o.ci || [])]) if (!IN.has(x)) bad('REGNEW unknown item', r, x);
  for (const x of [...(o.a || []), ...(o.ca || [])]) if (!W.ES.a[x]) bad('REGNEW unknown ability', r, x);
}

// Smogon sets
for (const [k, s] of Object.entries(W.SETS)) {
  if (!DK.has(k)) bad('SETS unknown form', k);
  for (const [m] of s.m || []) if (!MN.has(m)) bad('SETS unknown move', k, m);
  for (const [t] of s.t || []) if (!DK.has(t)) bad('SETS unknown teammate', k, t);
}

// Most-played teams (Struggle is what RK9 shows for an empty move slot)
const team = (where, s) => {
  if (s.length !== 6) bad('team without 6 Pokémon', where);
  for (const m of s) {
    const k = m.k || m[0], it = m.i !== undefined ? m.i : m[1], mv = m.m || m[4];
    if (!DK.has(k)) bad('team form not in DEX', where, k);
    if (it && !IN.has(it)) bad('team item not in ITEMS', where, it);
    for (const x of mv || []) if (!MN.has(x) && x !== 'Struggle') bad('team move not in MOVES', where, x);
  }
};
W.TEAMS.online.list.forEach((g, i) => team('online #' + (i + 1), g.s));
const TD = path.join(R, 'teams');
for (const f of fs.existsSync(TD) ? fs.readdirSync(TD) : []) {
  const d = JSON.parse(fs.readFileSync(path.join(TD, f), 'utf8')), id = f.replace(/(-top)?\.json$/, '');
  if (!W.EVENTS.some(e => e.id === id)) bad('teams file for unknown event', f);
  if (!W.TEAMS.events[id]) bad('teams file missing from teams.js (run teams.py build)', f);
  if (f.endsWith('-top.json')) { d.groups.forEach((g, i) => team(f + ' #' + (i + 1), g.s)); d.std.forEach(t => team(f + ' ' + t[1], t[3])); }
  else d.list.forEach(t => team(f + ' ' + t[1], t[3]));
}
for (const id of Object.keys(W.TEAMS.events)) if (!fs.existsSync(path.join(TD, id + '.json')) || !fs.existsSync(path.join(TD, id + '-top.json'))) bad('teams.js lists an event without its files', id);

if (E.length) { const c = {}; for (const e of E) { const k = e.split(/ (?=[a-z0-9])/)[0]; if ((c[k] = (c[k] || 0) + 1) <= 10) console.log('✗ ' + e); } console.log(E.length + ' problem(s)'); process.exit(1); }
console.log('OK: ' + W.DEX.length + ' forms, ' + W.MOVES.length + ' moves, ' + W.ITEMS.length + ' items, ' + W.EVENTS.length + ' events, ' + Object.keys(W.TEAMS.events).length + ' team files');
