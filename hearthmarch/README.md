# Hearthmarch

An original 3D medieval real-time strategy game that runs in the browser. No build step: serve this folder and open `index.html`.

    npx serve .        # or: python3 -m http.server

- Nine nations, each with its own architecture, soldiers' dress, two national units with abilities, a hero who gains levels, and a national technology
- Four ages, with a choice of two doctrines at each advance
- Seven randomly generated maps, two of them naval, in three sizes, plus a map editor for your own
- One to three computer players, each with a nation, a difficulty and a side; allies trade, defend and attack on request
- Four goals: conquest, holding standing stones, protecting a leader, or surviving waves of raiders
- A seven-mission campaign that starts with a tutorial
- Docks, fishing, ferries and warships; deer to hunt and wolves to avoid; day, night and weather
- Spectator mode: watch computer players fight with the whole map in view, at up to eight times speed
- Formations, patrols, three save slots, achievements and a record for each nation

## Where things are

| File | What it does |
| --- | --- |
| `js/data.js` | Every number and description: units, buildings, techs, nations, difficulty. Rebalance here |
| `js/sim.js`, `path.js`, `mapgen.js` | The game rules, pathfinding and maps, with no graphics |
| `js/ai.js` | Computer players |
| `js/campaign.js` | The missions: briefs, goals and dialogue |
| `js/editor.js` | The map editor, and checking of shared maps |
| `js/feats.js` | Achievements and records |
| `js/buildings3d.js`, `units3d.js`, `geo.js` | All models, drawn in code |
| `js/render.js`, `main.js`, `audio.js` | Drawing, screens and controls, sound |

## Tests

`npm test` plays eleven computer-only matches and checks every campaign mission. `node test/scroll.cjs` checks that the start screen scrolls at several sizes. `node test/shot.cjs <outdir> <scene>` drives the real page (needs Playwright). `node test/balance.mjs 0 1 2` plays every nation against every other.

three.js r170 is included in `vendor/` under its MIT licence.
