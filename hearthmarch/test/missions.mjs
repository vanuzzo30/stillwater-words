// Every mission starts, runs and can be saved; goals react. node test/missions.mjs
import { Sim } from '../js/sim.js';
import { MISSIONS, missionCfg, missionGoals } from '../js/campaign.js';
import assert from 'node:assert/strict';
const run = (s, sec) => { const ev = []; for (let i = 0; i < sec * 10 && !s.S.over; i++) { s.step(); ev.push(...s.ev); s.ev.length = 0; s.resChanged.length = 0; } return ev; };
for (const m of MISSIONS) {
  let s = new Sim(missionCfg(m.id, 'captain')); let ev = run(s, 20); s = new Sim(null, s.save()); ev = ev.concat(run(s, 130));
  assert(ev.some((e) => e.k === 'say'), m.id + ' opening line'); assert(!s.S.over || m.id !== 'shore', m.id + ' over early'); const g = missionGoals(s); assert(g.list.length === m.goals.length);
  console.log(m.id, 'ok', 'units', s.units.length, 'foes', s.units.filter((u) => u.o > 0 && u.o !== s.wild).length, s.S.over ? 'over: ' + JSON.stringify(s.S.over) : '', 'goals', g.list.map((x) => +x.ok).join(''));
}
// a full win and a full loss
{ const s = new Sim(missionCfg('ring', 'captain')); s.S.points = { 0: 399 }; s.S.sites.forEach((q) => (q.o = 0)); run(s, 5); assert.deepEqual([s.S.over?.team, s.S.over?.how], [0, 'mission']); }
{ const s = new Sim(missionCfg('river', 'captain')); s.kill(s.units.find((u) => u.t === 'h_ayutthaya'), 1); run(s, 2); assert.equal(s.S.over.team, 98); }
{ const s = new Sim(missionCfg('salt', 'captain')), to = s.S.mi.to; for (const u of s.units) if (u.o === 0) { [u.x, u.y] = s.freeNear(...to, 0); } run(s, 2); assert.equal(s.S.over?.team, 0); }
{ const s = new Sim(missionCfg('king', 'captain')); s.kill(s.ents.get(s.S.mi.king), 0); for (const b of [...s.blds]) if (b.o === 2 && b.t === 'hall') s.kill(b, 0); run(s, 2); assert.equal(s.S.over?.team, 0); }
{ const s = new Sim(missionCfg('water', 'captain')), sh = s.shore(s.S.starts[0].x, s.S.starts[0].y, 26, s.compAt(s.S.starts[0].x + 3, s.S.starts[0].y + 3)); // sail a ferry over by hand
  const f = s.addUnit(0, 'ferry', ...sh.sea), men = s.units.filter((u) => u.o === 0 && u.t === 'sword'); men.forEach((u) => { [u.x, u.y] = sh.land; }); s.cmd(0, { k: 'board', ids: men.map((u) => u.id), id: f.id }); run(s, 8); assert.equal(f.cargo.length, 3, 'boarded');
  const e = s.S.starts[1], L = s.shore(e.x, e.y, 26, s.compAt(e.x + 3, e.y + 3), sh.sc); s.cmd(0, { k: 'land', ids: [f.id], x: L.land[0], y: L.land[1] }); run(s, 60); assert.equal(f.cargo.length, 0, 'landed'); assert(men.every((u) => u.hp <= 0 || s.compAt(u.x, u.y) === s.compAt(...L.land)), 'on the far island'); }
console.log('missions ok');
