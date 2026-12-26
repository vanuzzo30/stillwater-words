// Computer armies must not end up standing about by the water. Run: node test/shore.test.mjs [map seed players]
import { UNITS } from '../js/data.js'; import { Sim } from '../js/sim.js';
const [map = 'saltmere', seed = 11, n = 4] = process.argv.slice(2), A = ['norway', 'mali', 'goryeo', 'granada'], last = new Map(); let stuck = 0, nx = 600;
const s = new Sim({ map, mode: 'conquest', diff: 'warlord', size: 'medium', seed: +seed, players: A.slice(0, +n).map((k, i) => ({ nation: k, diff: 'warlord', team: i, color: i, name: k })) });
while (!s.S.over && s.S.t < 3000) {
  s.step(); s.ev.length = 0; s.resChanged.length = 0; if (s.S.t < nx) continue; nx += 30;
  for (const u of s.units) { // a soldier on foreign ground with nothing to do for three minutes
    if (!UNITS[u.t].tags.includes('mil') || UNITS[u.t].naval || UNITS[u.t].wild || u.in) continue; const q = last.get(u.id), hall = s.blds.find((b) => b.o === u.o && b.t === 'hall');
    if (!q || Math.hypot(q.x - u.x, q.y - u.y) > 3 || u.tgt) last.set(u.id, { x: u.x, y: u.y, t: s.S.t }); else if (hall && s.S.t - q.t > 180 && !s.sides(hall).includes(s.compAt(u.x, u.y))) stuck++;
  }
}
console.log(`${map} ${seed}: ${s.S.over ? 'won' : 'NEVER ENDED'} at ${(s.S.t / 60).toFixed(1)} min, stranded sightings ${stuck}`); if (!s.S.over || stuck > 30) { console.log('FAILED'); process.exit(1); }
