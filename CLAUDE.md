# Macar Dex — notes for Claude Code

Owner: Arturo (Macar). Talk to him in Spanish from Spain: short sentences, straight to the point, one recommendation when he asks for a decision, honest, no flattery. The app UI is in English with Spanish names/descriptions shown alongside.

## What this is
Study app for Pokémon Champions VGC (Reg M-D, Level 50). Plain static site, no build step, no framework. Installable PWA served by GitHub Pages from `main` / root: https://macar218.github.io/macar-dex/

## Files
| File | What | Edited by |
|---|---|---|
| `index.html` | All markup + all CSS (one `<style>` block; new CSS goes at the end, before `</style>`) | hand |
| `app.js` | Home, Dex, Moves, Speed, Types, Abilities, Natures, Quiz, Top 30 | hand |
| `calcui.js` | Damage calc UI, Items tab, Teams (import/build), weather & terrain guide | hand |
| `smogcalc.js` | `@smogon/calc` bundle (data + calc). Gen `0` = Champions. Lazy-loaded when the Calc tab opens. Since 2026-12-03 it is built from the Smogon Reg M-D pull request (smogon/damage-calc#866, not on npm yet) plus the 4 new Mega Stones, the same build as Macar Showdown `vendor/smogon-calc`; replace it with the official release when it is out | never by hand |
| `data.js` | `window.DEX`: 375 forms (stats, types, abilities). Sprites are Showdown gen5 (`play.pokemonshowdown.com/sprites/gen5/` and `gen5-shiny/`, same as Macar Showdown), built from the name in `app.js` (`sprId`); only forms Showdown lacks keep a base64 sprite in `s` (no shiny for them). When Showdown adds one, drop its `s` | rarely |
| `moves.js` | `window.MOVES` (520) + `window.LEARN` (learnsets) | rarely |
| `es.js` | Spanish names and descriptions for abilities, moves, natures | rarely |
| `items.js` | `window.ITEMS` (178 items, EN/ES desc, sprite, `u` users) + `window.CSETS` (ladder item/spread per form) | weekly (CSETS and `u` only) |
| `meta.js` | Usage: `SRC`, `USAGES` (showdown/online), `EVENTS` (official Regionals), `KEYS`, `CURREG` | weekly |
| `sets.js` | `window.SETS`: abilities / moves / teammates of every form, written by `tools/ladder_sets.js` (with `CSETS` and `u` of `items.js`). `f` marks where they come from (see the header of the script); `setsSrc` in `app.js` says it. Macar Showdown reads both files | weekly |
| `sw.js` | Service worker: network-first (fresh files when online), cache fallback (offline). No version bump needed | rarely |
| `manifest.webmanifest`, `icon-*.png` | PWA install | rarely |

Keys everywhere: lowercase name without symbols (`Charizard-Mega-Y` → `charizardmegay`).

## Rules that must not break
- Lv 50 stats: HP = base + 75 + SP; others = ⌊(base + 20 + SP) × nature⌋. 66 SP total, 32 max per stat.
- Damage calc: always the Smogon engine (gen 0). Never write our own damage formula.
- Quiz: no repeated question inside a run; mistakes are only re-asked in **Review mistakes**, and only leave that list when answered right there. Daily = 20 questions, same for everyone each day: 6 speed, 8 Pokémon + type chart, 2 abilities, 2 moves, 1 item, 1 nature, shuffled. No Mega Stone item questions.
- Home: Quiz tile is the wide one, at the bottom. Dock: Home, Dex, Speed, Calc, Quiz, More. More order: Teams, Type chart, Natures, Items, Abilities, Moves.
- Mascot (header / intro) is original (device with eyes and simple feet). Do not turn it into Rotom or any real character.
- localStorage keys (user data, keep compatible): `vgcTeams`, `vgcTeamA`, `vgcCalc`, `vgcHist`, `vgcQuiz2`, `vgcMissed` (last 300), `vgcDaily`, `vgcDesc`, `vgcShiny` (Dex Sprites filter), `vgcRuns` (long quizzes left half-way: remaining questions, score and wrong answers, saved after every answer; Daily ones expire at midnight), `vgcPool2` (quiz Pokémon pool; the old `vgcPool` is read once), `vgcTc` (type chart quiz: Attack/Defence and type).
- Quizzes are built from the live data (`DEX`, `ITEMS`, `MOVES`, `USAGES`, `EVENTS`) every time: never hard-code counts or lists, so new Pokémon, items, events and usage show up on their own.
- Quiz pool: any mix of Showdown / Official (the events ticked in the Events picker) / Online, a minimum usage, a type and Megas; or "Dex list" (Dex → *Quiz this list*: exactly the forms the Dex shows). Speed history and saved runs are kept per pool (`sp_s32|03` = Showdown 0.3%+, the old key).
- Type chart quiz: Attack or Defence × all types or one type × Endless (`tinf_atk`, `tinf_def.Fire`, random, no repeat until every pair came up) or Full (`sp_tatk`, `sp_tdef.Fire`, tracked and resumable).
- Dex cards use `content-visibility:auto` and no hover effects on touch screens, so long lists (sort by Attack, Speed…) scroll smoothly on iPhone. `normSprite` skips cross-origin sprites (Showdown sends no CORS).
- Mobile first (iPhone, installed from Safari). Check 390 px wide and desktop. Bottom bar uses safe-area insets and a visualViewport fix in `app.js`.
- Official usage: the Events picker (Dex when Source = Official, and Top 30) mixes any regulations/events from `EVENTS`. It always starts on the latest event and the choice is not saved. `EVENTS` keeps every official Champions event of every regulation (Reg M-A onwards); never drop old ones.
- What each regulation brought: `window.REGNEW` at the end of `data.js` (`p`, `a`, `m`, `i` new; `cp`, `ca`, `cm`, `ci` changed). It feeds the Regulation filter in Dex, Moves, Abilities and Items and the NEW / CHANGED tags (latest regulation only). Add an entry with every new regulation; keep the old ones. Dex card effects that stick out of the card (Mega stone, NEW ribbon) must stay outside `.face`, which has `content-visibility` and clips.
- Most-played teams: Dex → *🧩 Top teams* (next to Top 30). `window.TEAMS` from `teams.js`, loaded only when the view opens (also in `sw.js`). Online = Limitless current regulation (top 30 groups); Official = every Masters team of one event: `teams/<ID>-top.json` (top 50 groups + first 50 standings) when picked, `teams/<ID>.json` (all lists) only on Show more; grouped in the app (Most played) or by standing with player names (Standings). Same 6 Pokémon = one team; Copy for Showdown and Save to my teams (hidden in embed). Built by `tools/teams.py` (+ `tools/rk9_teams.js` in an rk9.gg tab); see `docs/weekly-update.md`.
- Navigation: every tab is a history entry and an open modal is one more, so the Back button / gesture closes the modal first, then returns to the previous tab at the scroll position it had (`navTo`, popstate and a MutationObserver on `#modal` in `app.js`). Not in embed, where the iframe shares Macar Showdown's history.
- Damage calc: a form the Champions build of the engine lacks (Porygon-Z in the Reg M-D build) gets our Dex stats and types plus gen 9 data through `overrides` (`calcOverride` in `calcui.js`) instead of breaking the calc.
- Embed version for Macar Showdown: the same files with `?embed=1` (or `embed.html`). Only Dex, Items, Abilities, Moves, Type chart, Natures; no header, quizzes, Speed, Calc or Teams links. Anything new must also look right there. The weekly data update covers both because they share the files.

## Weekly data update
A Claude Code desktop scheduled task (`macar-dex-weekly-update`, title `Macar Dex: actualizar uso (cada lunes)`) runs every Monday ~08:47–09:00 Europe/Madrid from `C:\Users\Usuario\Git\macar-dex`, only while the Claude app is open. It updates `meta.js`, and on a new Smogon month `sets.js` and `CSETS`/`u` in `items.js`, then commits `Weekly data update YYYY-MM-DD` to `main`. It never touches code files. Full procedure: `docs/weekly-update.md`.

This repository is the only source of truth. The old Claude artifact copy (slug `6fb9c22c-53aa-4189-b00c-cf726cc514ff`) is no longer updated, and the old Cowork task should be disabled so two runs do not collide.

## Testing before pushing
Data: `node tools/check_data.js` must print `OK` (cross-checks every key, move, item, ability, event and team; exit code 1 otherwise). Run it after any data change. No UI test suite: serve locally (`python3 -m http.server`) and check in a browser at 390 px and desktop: no console errors, every tab opens, a calc result shows, a quiz runs to the end, Teams import/build works, and the app still loads offline after one online visit.
