# Hearthmarch

An original 3D medieval real-time strategy game that runs in the browser. No build step: serve this folder and open `index.html`.

    npx serve .        # or: python3 -m http.server

- Six nations, each with its own architecture, soldiers' dress, two national units with abilities, and a national technology
- Four ages, with a choice of two doctrines at each advance
- Five randomly generated maps, three sizes, one to three computer rivals, four difficulty levels
- Win by conquest, or by holding a Monument for five minutes

## Where things are

| File | What it does |
| --- | --- |
| `js/data.js` | Every number and description: units, buildings, techs, nations, difficulty. Rebalance here |
| `js/sim.js`, `path.js`, `mapgen.js` | The game rules, pathfinding and maps, with no graphics |
| `js/ai.js` | Computer opponents |
| `js/buildings3d.js`, `units3d.js`, `geo.js` | All models, drawn in code |
| `js/render.js`, `main.js`, `audio.js` | Drawing, screens and controls, sound |

## Tests

`npm test` plays six computer-only matches. `node test/shot.cjs <outdir> <scene>` drives the real page (needs Playwright). `node test/balance.mjs 0 1 2` plays every nation against every other.

three.js r170 is included in `vendor/` under its MIT licence.
