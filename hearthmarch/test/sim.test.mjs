// Headless checks: node test/sim.test.mjs [minutes] [match number]
import { Sim } from '../js/sim.js';
import { MAPS, NATIONS, UNITS, BUILDINGS, TECHS, ABILITIES, DIFFICULTY } from '../js/data.js';
import assert from 'node:assert/strict';
const mins = +process.argv[2] || 35, nats = Object.keys(NATIONS);
const mk = (map, ps, seed, size = 'small', mode) => new Sim({ mode, map, size, seed, players: ps.map((p, i) => ({ nation: p[0], diff: p[1], team: i, color: i, name: p[0], human: p[2] })) });
// data integrity
for (const [k, u] of Object.entries(UNITS)) { assert(u.wild || BUILDINGS[u.at], k); if (u.ability) assert(ABILITIES[u.ability], k); }
for (const [k, t] of Object.entries(TECHS)) { assert(BUILDINGS[t.at], k); if (t.req) assert(TECHS[t.req], k); }
for (const n of nats) assert.equal(Object.values(UNITS).filter((u) => u.nation === n).length, 3);
if (!+process.argv[3])
// every map: starts can reach each other, sizes and player counts work
for (const map in MAPS) for (const [n, size] of [[2, 'small'], [3, 'medium'], [4, 'large']]) for (let seed = 1; seed < 6; seed++) {
  const s = mk(map, nats.slice(0, n).map((x) => [x, 'captain']), seed * 77, size), N = s.S.N, seen = new Uint8Array(N * N), h = s.S.starts;
  const q = [(h[0].y + 3) * N + h[0].x]; seen[q[0]] = 1; while (q.length) { const i = q.pop(); for (const j of [i - 1, i + 1, i - N, i + N]) if (j >= 0 && j < N * N && !seen[j] && !s.block[j]) { seen[j] = 1; q.push(j); } }
  if (map !== 'saltmere') for (const u of s.units) if (u.o !== s.wild) assert(seen[Math.floor(u.y) * N + Math.floor(u.x)], `${map} ${n}p seed ${seed}: ${u.o} cut off`);
  if (MAPS[map].naval) for (const p of h) assert(s.shore(p.x, p.y, 26, s.compAt(p.x + 3, p.y + 3)), `${map} ${n}p seed ${seed}: no shore`);
  assert(s.S.sites.length >= 2, `${map} sites ${s.S.sites.length}`);
}
console.log('data and maps ok');
// AI matches
const list = [['larkfield', 'norway', 'swiss', 'warlord', 'warlord'], ['twinfords', 'benin', 'ayutthaya', 'warlord', 'warlord'], ['ashenpass', 'granada', 'goryeo', 'warlord', 'warlord'], ['sunscour', 'norway', 'ayutthaya', 'captain', 'captain'], ['frostmere', 'goryeo', 'benin', 'conqueror', 'captain'], ['larkfield', 'swiss', 'granada', 'warlord', 'settler'], ['saltmere', 'mali', 'inca', 'warlord', 'warlord'], ['gannetbay', 'georgia', 'mali', 'warlord', 'warlord'], ['larkfield', 'inca', 'georgia', 'warlord', 'warlord', 'stones'], ['sunscour', 'mali', 'norway', 'captain', 'warlord', 'leader'], ['saltmere', 'norway', 'georgia', 'captain', 'warlord']];
for (const [map, a, b, d1, d2, mode] of process.argv[3] ? [list[process.argv[3]]] : list) {
  let s = mk(map, [[a, d1], [b, d2]], 4242, 'small', mode); const t0 = performance.now(); let worst = 0; const ages = [{}, {}], cast = {};
  while (!s.S.over && s.S.t < mins * 60) { const q = performance.now(); s.step(); worst = Math.max(worst, performance.now() - q); for (const e of s.ev) { if (e.k === 'age') ages[e.o][e.age] = Math.round(s.S.t / 6) / 10; if (e.k === 'cast') cast[e.ab] = (cast[e.ab] || 0) + 1; if (['landed', 'level', 'reply'].includes(e.k)) cast['#' + e.k + e.o] = (cast['#' + e.k + e.o] || 0) + 1; } s.ev.length = 0; s.resChanged.length = 0;
    for (const u of s.units) assert(Number.isFinite(u.x + u.y + u.hp), 'bad number in ' + u.t);
    if (s.S.tick === 5000) { const c = new Sim(null, s.save()); assert.equal(c.units.length, s.units.length); s = c; } }
  const sum = (o) => { const p = s.S.players[o], v = s.units.filter((u) => u.o === o && u.t === 'villager').length; return `${p.nation}/${p.diff}/${p.ai.mood} ages ${JSON.stringify(ages[o])} vill ${v} army ${s.units.filter((u) => u.o === o).length - v} got ${Math.round(p.stat.gathered)} kills ${p.stat.killed} razed ${p.stat.razed} idle ${s.units.filter((u) => u.o === o && u.t === 'villager' && u.ord.k === 'idle').length} res ${Object.values(p.res).map(Math.round)}`; };
  console.log(`\n${map}: ${s.S.over ? 'winner ' + s.S.players[s.S.over.team]?.nation + ' by ' + s.S.over.how : 'no winner'} at ${(s.S.t / 60).toFixed(1)} min; avg ${((performance.now() - t0) / s.S.tick).toFixed(2)} ms/tick, worst ${worst.toFixed(0)}\n  ${sum(0)}\n  ${sum(1)}\n  casts ${JSON.stringify(cast)}`);
}
