# Macar Dex — procedimiento de actualización de uso

Copia en el repositorio del documento `claude/vgc-actualizacion-uso-procedimiento.md` del proyecto de Claude "MACAR DEX" (18 nov 2026). Si se cambia uno, cambiar el otro.

Se ejecuta todos los lunes (tarea programada `macar-dex-weekly-update` de Claude Code, hacia las 8:47–9:00, Europe/Madrid, con la app de Claude abierta). Versión 3.6: 18 nov 2026.

## Objetivo
Refrescar `meta.js`, `sets.js` y la parte de sets de `items.js` en el repositorio de GitHub `Macar218/macar-dex` (rama `main`), que sirve la app instalable en https://macar218.github.io/macar-dex/ (GitHub Pages). Las apps instaladas (iPhone, ordenador) cogen los archivos nuevos la próxima vez que se abren con conexión.

Desde el 18 nov 2026 ya no se actualiza el antiguo artefacto "Macar Dex" (slug `6fb9c22c-53aa-4189-b00c-cf726cc514ff`).

Hasta el 18 nov 2026 el artefacto era la fuente de verdad. Desde que Arturo edita en Claude Code, la fuente de verdad pasa a ser este repositorio.

## Esquema de meta.js
- `window.SRC` = `{showdown, official, online}` con `label, short, date, sample, merged, n, note`. `official` se rellena en la app a partir de EVENTS.
- `window.USAGES` = `{showdown:{clave:%}, official:{} (vacío, la app lo calcula), online:{clave:%}}`. Clave = nombre en minúsculas sin símbolos (`Charizard-Mega-Y` → `charizardmegay`, `Indeedee-F` → `indeedeef`, `Sirfetch'd` → `sirfetchd`, `Maushold-Three` se suma a `maushold`). Solo claves de `window.KEYS`.
- `window.CURREG` = regulación actual (`regmd` desde el 2026-12-03; antes `regmc`).
- `window.EVENTS` = lista de eventos oficiales: `{id, name, date, reg, type, teams, u:{clave:%}}` con TODOS los Pokémon que lista MunchStats.
- `window.KEYS`: no tocar en la tarea semanal. Debe tener todas las claves de `window.DEX` (data.js): cuando una regulación nueva añade formas al Dex, se añaden también aquí (en Reg M-D faltaron las 32 nuevas hasta el 2026-12-09).
- Ausente = sin dato.

## Uso en la app
- El Daily y los quizzes usan el uso de **showdown** para el pool: +0,3 %, +0,1 % o todos.
- El Top 30 usa los eventos oficiales de la regulación actual (EVENTS de tipo Regional, International y Worlds; no Special).
- En el Dex, ordenar por uso oculta los Pokémon por debajo de 0,1 % (salvo filtro de tier "n").
- La calculadora de daño y el constructor de equipos precargan habilidad y movimientos de `SETS`, y naturaleza, spread y objeto de `CSETS`.

## sets.js
- `window.SETS` = `{clave:{a:[[habilidad,%]…], m:[[movimiento,%]…], t:[[claveCompañero,%]…]}}`. Habilidades (todas, hasta 3), movimientos (top 8) y compañeros (top 6).
- Origen: Smogon moveset del mes, `https://www.smogon.com/stats/<AAAA-MM>/moveset/gen9championsvgc2026regmc-1760.txt` (~613k caracteres). Se leyó con WebFetch en trozos de 100.000 (offset 0, 100000 … 600000) con prompt que devuelva una línea por Pokémon `Nombre|A:…|M:…|T:…`. curl daba 403. El resumidor corta bloques en los límites: el bloque siguiente empieza como "Unknown" y es la continuación del anterior; asignarlo al último Pokémon del bloque anterior.
- Desde el 2026-12-15 lo genera `tools/ladder_sets.js` (chaos de Smogon, no el moveset): todas las formas, hasta 12 movimientos, 5 objetos y 6 repartos. `f` dice de dónde sale: sin `f` = ladder VGC 1760+; `low` = ladder VGC de todos los niveles; `on` = torneos online de la regulación actual (`n` = listas); `sg` = individuales de Champions; `form` = datos de otra forma (`of`). En `CSETS`, `fs:"sg"` = los repartos son de individuales (las listas de torneo no traen SP) y `nat` = naturalezas de las listas.

## items.js
- `window.ITEMS` = 166 objetos de Champions `{n, es, d (EN), dEs (ES), mega, cat, img, u:[[claveUsuario,%]…]}`. **No tocar** salvo el campo `u`.
- `window.CSETS` = `{clave:{i:[[objeto,%]×3], s:[[naturaleza,[hp,atk,def,spa,spd,spe],%]×2]}}`.
- Origen: el mismo archivo moveset, con el prompt: una línea por Pokémon `Name|I:item1 pct,item2 pct,item3 pct|S:spread1 pct;spread2 pct` (top 3 de "Items" sin "Other", top 2 de "Spreads" tal cual, p. ej. `Adamant:2/32/0/0/0/32 25.1`).
- Validar: clave en KEYS; objeto en ITEMS; cada SP ≤32 y suma ≤66. Descartar lo que no cumpla.
- Recalcular `u` de cada objeto: lista de `[clave,%]` de los Pokémon que lo llevan en su top 3, ordenada por % y cortada a 12.

## Fuentes
1. **showdown** — Smogon, ladder de la regulación actual (NO Bo3), 1760+, mes más reciente. Último mes cargado: oct 2026 (Reg M-C). Reg M-D desde el 2026-12-02: `gen9championsvgc2026regmd-1760` sale con las estadísticas de diciembre (principios de enero); hasta entonces se queda la de M-C. Al cambiar, poner las notas de `SRC` y de index.html (Reg M-C → Reg M-D).
2. **online** — MunchStats Limitless, últimos 30 días, `https://www.munchstats.com/limitless/M-D/25/` (M-D desde el 2026-12-09; M-C hasta el 2026-12-02). Guardar filas ≥0,1 %.
3. **official (EVENTS)** — MunchStats, necesita navegador. `https://www.munchstats.com/tournaments/`, API `fetch('/tournaments/api/<id>/all/')`. Añadir eventos nuevos de cualquier regulación de Champions (`gen9championsvgc…`; no los de Escarlata/Púrpura `gen9vgc…`), de cualquier tipo (Regional, Special, International, Worlds). Las regulaciones nuevas se añaden solas (campo `reg`, p. ej. `regmd`). En la app, el selector Events usa por defecto el último evento y deja mezclar cualquier regulación y evento, ponderando por equipos.
4. Descartado: ranked in-game y Bo3 de Showdown.

## Torneo oficial que MunchStats aún no tiene
MunchStats tarda de 1 a 8 días en publicar un torneo. Mira siempre en https://rk9.gg/events/pokemon los torneos ya jugados (Regional, Special, International, Worlds). Si uno ha terminado y no está en MunchStats, calcúlalo desde RK9 con el navegador:
1. Página del evento → enlace "Live Roster" de VG (id `XX002-…`). La tabla es DataTables: `$('table').DataTable().rows()` da todas las filas.
2. Solo la división **Masters** (es lo que cuenta MunchStats; en LAI, 652 en los dos). De cada fila, la lista `/teamlist/public/<evento>/<id>`. Bajarlas con 4 en paralelo y una pausa de 120 ms.
3. En cada lista, los 6 bloques `.pokemon` en inglés (` EN `): nombre, `[forma]` y `Held Item`. Clave: si el objeto es una megapiedra (`ITEMS[].mega` en items.js), la forma Mega (ojo: la Meowsticite sirve a los dos: `[Female]`→`meowsticfmega`, si no `meowsticmmega`); si no, el nombre + forma (`Female`→`f`, `Hisuian Form`→`hisui`, `Alolan Form`→`alola`, `Galarian Form`→`galar`, `Eternal Flower`→`eternal`, `Dusk Form`→`dusk`, `Heat Rotom`→`heat`, `Wash Rotom`→`wash`, `Super Size`→`super`, `Low Key Form`→`lowkey`, `Paldean Form - Combat/Blaze/Aqua Breed`→`paldeacombat`/`paldeablaze`/`paldeaaqua`; `Male`, `Masterpiece Form`, `Family of Four`, `Unremarkable Form`, `Amped Form`→ nada). Todas las claves tienen que estar en KEYS.
4. Uso = % de equipos con esa clave (cada clave una vez por equipo), redondeado a 0,1; guardar desde 0,1 %. `teams` = equipos Masters.
5. Comprobado el 2026-11-30 recalculando LAI desde RK9: mismo top y mismas cifras que MunchStats salvo ±0,1 por redondeo (MunchStats da 2 decimales y aquí se guardaban redondeados dos veces).
6. Añadir el evento con `src:"rk9"`. Cuando MunchStats lo publique, sustituir su `u` y `teams` por los de MunchStats (mismo `id`) y quitar `src`.

## Equipos más jugados (teams.js)
Vista "🧩 Top teams" de la Dex. `teams.js` (Online agrupado + índice de eventos) se carga solo al abrirla. Cada evento oficial tiene dos archivos: `teams/<ID>-top.json` (50 equipos más usados con sus jugadores + 50 primeros clasificados, ~10-14 KB comprimido), que se descarga al elegir el evento, y `teams/<ID>.json` (todas las listas Masters: puesto, jugador, país y los 6 sets), que solo se descarga al pulsar "Show more". La app agrupa por los mismos 6 Pokémon (la Mega sale de la megapiedra) en "Most played" o lista todos los equipos por puesto en "Standings". Lo genera `tools/teams.py`; los datos de Online están en `tools/teams-data/` (`online.json`; `cache/` no se sube).
1. **Online** (cada semana): `python -I tools/teams.py online`. Lee la API pública de Limitless (`play.limitlesstcg.com/api/tournaments?game=VGC` y `/tournaments/<id>/standings`), torneos de 25+ jugadores de los últimos 30 días y desde el inicio de la regulación actual (`CURREG`; añadir la fecha de inicio de cada regulación nueva en `reg_start` dentro de `online()`). Descarta torneos donde menos de la mitad de equipos lleva megapiedra (no son Champions) y los que nombran otra regulación. Guarda las clasificaciones en `tools/teams-data/cache/` para no repetir descargas.
2. **Official** (solo cuando hay un evento oficial nuevo): RK9 solo va desde el navegador. En una pestaña de rk9.gg, ejecutar `window.RK9EVENTS=[['ID','XX002-…']]` (id de `EVENTS` + id del torneo VG de RK9) y pegar `tools/rk9_teams.js`. Cuando `RK9P.cur==='finished'`, `RK9P.gz` tiene el resultado (JSON en gzip + base64): devolverlo en trozos (`RK9P.gz.slice(a,b)`), unirlos en un archivo del scratchpad y ejecutar `python -I tools/teams.py official ARCHIVO` (escribe `teams/<ID>.json`). No navegar esa pestaña mientras trabaja (se pierde todo). Unos 4 min por cada 1.000 equipos.
3. `python -I tools/teams.py build` regenera `teams.js` y los `teams/<ID>-top.json`. Si imprime `UNKNOWN forms`, son formas que no están en KEYS (equipos descartados): revisar si falta alguna.

## Cambio de regulación
Actualizar CURREG y cambiar la URL de Smogon al nuevo formato. **No borrar nunca eventos antiguos**: EVENTS guarda todos los oficiales de todas las regulaciones (unos 1,5 KB por evento).

Al meter los Pokémon, habilidades, movimientos y objetos de la regulación nueva, añadir su entrada en `window.REGNEW` (al final de `data.js`): `regXX:{date, p:[claves de Pokémon y Megas nuevas], a:[habilidades nuevas], m:[claves de movimientos nuevos], i:[nombres de objetos nuevos], ca:[habilidades cambiadas], cm:[movimientos cambiados], ci:[objetos cambiados], cp:[Pokémon cambiados]}`. Sale de comparar los archivos antes y después del cambio. Con eso la app añade sola "New in Reg X" y "Changed in Reg X" al filtro Regulation del Dex, Moves, Abilities e Items, y marca con NEW lo de la última regulación. No borrar las entradas antiguas.

## Pasos de cada ejecución
1. Leer showdown y online; eventos oficiales nuevos.
2. (Sets: ver 4c. Ya no se lee el moveset a mano.)
3. Mapear a claves; anotar descartes.
4. Regenerar `meta.js` conservando KEYS y EVENTS previos.
4b. Equipos: `python -I tools/teams.py online`; si hubo evento oficial nuevo, también sus equipos desde RK9 (ver "Equipos más jugados"); después `python -I tools/teams.py build`.
4c. Sets de todas las formas: **todas las semanas**, después de `teams.py online`, `node tools/ladder_sets.js`. Escribe `sets.js` y, en `items.js`, `CSETS` y `u`, con el mes más nuevo de Smogon (lo busca solo) y los torneos online. Si falla, no escribe nada. Tiene que decir 375/375 formas (o las que haya en data.js). Los usa también la calculadora de Macar Showdown.
5. Validar: `node tools/check_data.js` tiene que acabar en `OK` (comprueba que todo parsea y que cada clave, movimiento, objeto, habilidad, evento y equipo existe; si lista problemas, no hacer commit). Comprobar además que el top 5 de cada fuente es coherente con la semana anterior. Si `teams.py` avisa de `UNKNOWN forms` o `WARNING: no start date`, decirlo en el resumen.
6. (Eliminado: ya no se publica en el artefacto.)
7. Commit en `main` de este repositorio con mensaje `Weekly data update AAAA-MM-DD` y push. Si no hubo cambios, no hacer commit. Se pueden tocar los datos (`meta.js`, `sets.js`, `items.js`, `teams.js`, `teams/`, `tools/teams-data/online.json`). No tocar `index.html`, `app.js`, `calcui.js`, `smogcalc.js`, `sw.js`, `manifest.webmanifest` ni los iconos.
8. Resumir a Arturo en español.

## Notas
- La meta cambia mucho entre eventos (Salamence-Mega 37 % en Baltimore, 8 % en Nice): por eso la ventana de los últimos 3.
- Un Pokémon con 0 equipos en un evento no aparece en MunchStats: es un 0 real.
- Si Smogon no ha publicado mes nuevo, la ejecución semanal solo revisa online y eventos oficiales.
- Motor de la calculadora: `smogcalc.js` = `@smogon/calc` 0.12.0 (data + calc, gen 0 = Champions). Se actualiza a mano, no en la tarea semanal.
- `sw.js`: red primero (archivos nuevos si hay conexión), caché si no hay. No hace falta subir versión del caché para que lleguen los datos.

## Registro de ejecuciones
- 2026-11-15 (automática): sin cambios en meta.js. Showdown sigue oct 2026; online idéntico; oficial sin eventos nuevos desde Gdansk.
- 2026-11-15 (manual): añadido sets.js.
- 2026-11-17: pasa a ejecución semanal (lunes).
- 2026-11-17 (manual): añadidos items.js, calculadora de daño y pestaña Items.
- 2026-11-18 (manual): app instalable publicada en GitHub (Pages). La tarea semanal sube también los datos al repositorio.
- 2026-11-18 (manual): Top 30 (Regionals) añadido. Arturo pasa a editar en Claude Code; este repositorio es la fuente de verdad.
- 2026-11-18 (manual): la tarea semanal pasa a Claude Code y deja de actualizar el artefacto.
- 2026-11-24 (automática): online actualizado (142 eventos Limitless, 7.497 equipos, hasta 2026-11-24; 256 Pokémon). Oficial: añadido 2027 Latin America International (LAI, 2026-11-20, regmc, 652 equipos, 129 Pokémon; tipo International, no entra en el Top 30 de Regionales). Showdown sigue oct 2026 (nov aún no publicado): sets.js e items.js sin cambios. Sin descartes.
- 2026-11-30 (manual): añadido 2027 Stuttgart Regional (STU, 2026-11-28, regmc, 982 equipos Masters, 169 Pokémon), calculado desde las listas de RK9 porque MunchStats aún no lo tenía (`src:"rk9"`). Top: Rillaboom 47,5 %, Sneasler 40,1 %, Incineroar 32,7 %, Kingambit 30,8 %, Basculegion 26 %.
- 2026-11-30 (automática): online actualizado (138 eventos Limitless, 7.101 equipos, hasta 2026-11-29; 246 Pokémon; top 5 igual: Sneasler, Rillaboom, Incineroar, Kingambit, Charizard-Mega-Y). Oficial sin eventos nuevos desde LAI. Showdown sigue oct 2026 (nov aún no publicado): sets.js e items.js sin cambios. Sin descartes.
- 2026-12-09 (automática): Showdown pasa a nov 2026 (Reg M-C, 1.063.949 combates 1760+; top 5: Sneasler, Kingambit, Rillaboom, Incineroar, Basculegion): regenerados sets.js (281 formas) y CSETS/`u` de items.js, ahora leyendo los .txt de Smogon con curl y un parser propio en vez de WebFetch (reproduce octubre igual salvo Leftovers en Torterra, que antes faltaba). Las Megapiedras sin datos de ladder (Heatranite, Latiasite, Latiosite, Tatsugirinite) conservan su `u`. Oficial: añadido 2027 Las Vegas Regional (LVG, 2026-12-04, regmc, 984 equipos, 172 Pokémon) y Stuttgart pasa a datos de MunchStats (mismas cifras que RK9, sin `src`). Online sin cambios: M-D solo tiene 21 torneos y su top incluye Heatran y Regidrago, que no están en KEYS (faltan las 32 formas nuevas de M-D); se queda M-C (hasta 2026-11-29). RK9: nada jugado pendiente. Sin descartes.
- 2026-12-09 (manual): online pasa a Reg M-D (21 eventos Limitless, 2.270 equipos, hasta 2026-12-08; 237 Pokémon; top 5: Rillaboom 62 %, Sneasler 35,4 %, Heatran 31,5 %, Whimsicott 29,1 %, Regidrago 25,9 %). Añadidas antes a KEYS las 32 formas de M-D. Descarte: Girafarig (0,1 %, no está en Champions).
- 2026-12-14 (automática): online actualizado (Reg M-D, 36 eventos Limitless, 2.891 equipos, hasta 2026-12-13; 227 Pokémon; top 5: Rillaboom 61,4 %, Sneasler 39,4 %, Heatran 31,8 %, Whimsicott 24,7 %, Primarina 24,6 %; Regidrago baja al 6.º). Showdown sigue nov 2026 (dic aún no publicado): sets.js e items.js sin cambios. Oficial sin eventos nuevos desde Las Vegas (RK9: nada jugado pendiente). teams.js no se regeneró (fuera del alcance de la tarea programada). Sin descartes.
- 2026-12-15 (manual): `sets.js` y `CSETS` pasan a generarse con `tools/ladder_sets.js` y cubren las 375 formas (antes 281), con las novedades de M-D sacadas de los torneos online (70 eventos, 4.763 equipos). Lo que ya había no cambia. La ficha de la Dex enseña también objetos y repartos, y de dónde salen.
- 2026-12-17 (automática): online actualizado (Reg M-D, 41 eventos MunchStats, 5.273 equipos, ventana hasta 2026-12-17; 234 Pokémon; top 5: Rillaboom 61 %, Sneasler 40,1 %, Heatran 30,9 %, Primarina 24,7 %, Whimsicott 24,1 %; Primarina pasa a Whimsicott). Equipos online regenerados (`teams.py online` + `build`: 79 eventos Limitless, 5.291 equipos; `UNKNOWN forms`: Dracovish y Girafarig, 1 equipo cada uno, no están en Champions). `ladder_sets.js`: 375/375 formas, Smogon sigue nov 2026 (dic aún no publicado), cambian los sets de torneos online. Oficial sin eventos nuevos desde Las Vegas (RK9: siguiente, Atlanta/Sídney en enero). Sin descartes en el uso.
- 2026-12-21 (automática): online actualizado (Reg M-D, 51 eventos MunchStats, 3.932 equipos = suma de jugadores de `includedTournaments`, ventana hasta 2026-12-21; 249 Pokémon; top 5: Rillaboom 59,7 %, Sneasler 40,8 %, Heatran 30 %, Primarina 24,3 %, Whimsicott 23,6 %; Raichu-Mega-Y pasa a Regidrago en el 6.º). La cifra de equipos del 2026-12-17 (5.273) no era la suma de jugadores; ahora sí. Equipos online regenerados (`teams.py online` + `build`: 101 eventos Limitless, 6.969 equipos; `UNKNOWN forms`: Tauros-Paldea sin raza, Dracovish y Girafarig, 1 equipo cada uno). `ladder_sets.js`: 375/375 formas, Smogon sigue nov 2026 (dic aún no publicado); cambia el movimiento principal de 5 formas de torneos online. Oficial sin eventos nuevos desde Las Vegas (RK9: siguientes Atlanta y Sídney, 15-17 ene). Sin descartes en el uso.
- 2026-12-24 (automática, lanzada el jueves con retraso): online actualizado (Reg M-D, 61 eventos MunchStats, 4.726 equipos, ventana hasta 2026-12-24 con torneos hasta el 2026-12-23; 247 Pokémon; top 5 en el mismo orden: Rillaboom 57,5 %, Sneasler 41,1 %, Heatran 27,4 %, Primarina 23,6 %, Whimsicott 22,6 %; Basculegion sube al 6.º y Regidrago baja al 9.º). Equipos online regenerados (`teams.py online` + `build`: 118 eventos Limitless, 8.291 equipos; `UNKNOWN forms`: Tauros-Paldea sin raza, Dracovish y Girafarig, 1 equipo cada uno). `ladder_sets.js`: 375/375 formas, Smogon sigue nov 2026 (dic aún no publicado); solo cambian los 32 sets de torneos online (movimiento principal nuevo en Cryogonal, Grumpig y Tatsugiri-Stretchy). Oficial sin eventos nuevos desde Las Vegas (RK9: siguientes Atlanta y Sídney, 15-17 ene). Sin descartes en el uso.
- 2026-12-27 (manual, pedida por Arturo; adelanta la del lunes 28): online actualizado (Reg M-D, 72 eventos MunchStats, 5.394 equipos, torneos hasta el 2026-12-27; 253 Pokémon; top 5: Rillaboom 56,9 %, Sneasler 42,2 %, Heatran 26,1 %, Primarina 23,3 %, Basculegion 23,1 %; Basculegion pasa a Whimsicott, que queda 6.º). Ojo al leer el HTML de MunchStats: después de la lista de uso viene la de compañeros del primer Pokémon, con el mismo formato; hay que parar en el primer nombre repetido. Equipos online regenerados (`teams.py online` + `build`: 129 eventos Limitless, 8.978 equipos; `UNKNOWN forms`: Tauros-Paldea sin raza, Dracovish y Girafarig, 1 equipo cada uno). `ladder_sets.js`: 375/375 formas, Smogon sigue nov 2026 (dic aún no publicado); solo cambian los 32 sets de torneos online (movimiento principal nuevo en Tatsugiri-Stretchy y Seviper). Oficial sin eventos nuevos desde Las Vegas (RK9: siguientes Atlanta y Sídney, 15-17 ene). Sin descartes en el uso.
- 2026-12-30 (automática, la del lunes 28 lanzada el miércoles con retraso): online actualizado (Reg M-D, 78 eventos MunchStats, 5.707 equipos, torneos hasta el 2026-12-29; 260 Pokémon; top 5: Rillaboom 56,1 %, Sneasler 42,4 %, Heatran 25,3 %, Basculegion 23,4 %, Primarina 23,1 %; mismos cinco, Basculegion pasa a Primarina). Equipos online regenerados (`teams.py online` + `build`: 144 eventos Limitless, 9.821 equipos; `UNKNOWN forms`: Castform-Sunny, Tauros-Paldea sin raza, Dracovish y Girafarig, 1 equipo cada uno). `ladder_sets.js`: 375/375 formas, Smogon sigue nov 2026 (dic aún no publicado); solo cambian 30 sets de torneos online (movimiento principal nuevo en Cryogonal, Tatsugiri-Stretchy y Seviper). Oficial sin eventos nuevos desde Las Vegas (RK9: siguientes Atlanta y Sídney, 15-17 ene). Sin descartes en el uso.
- 2026-12-31 (automática): online actualizado (Reg M-D, 85 eventos MunchStats, 6.258 equipos, torneos hasta el 2026-12-30; 273 Pokémon; top 5 en el mismo orden: Rillaboom 55,3 %, Sneasler 42,8 %, Heatran 24 %, Basculegion 23,7 %, Primarina 22,9 %; Incineroar sube al 6.º y Whimsicott baja al 8.º). Equipos online regenerados (`teams.py online` + `build`: 149 eventos Limitless, 10.258 equipos; `UNKNOWN forms`: Iron Bundle, Iron Valiant, Galvantula, Castform-Sunny, Tauros-Paldea sin raza, Dracovish y Girafarig, 1 equipo cada uno). `ladder_sets.js`: 375/375 formas, Smogon sigue nov 2026 (dic aún no publicado); solo cambian 31 sets de torneos online (movimiento principal nuevo en Seviper). Oficial sin eventos nuevos desde Las Vegas (RK9: siguientes Atlanta y Sídney, 15-17 ene). Sin descartes en el uso (las formas ajenas a Champions quedan por debajo de 0,1 %).
