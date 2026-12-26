// Computer opponents. They play through the same commands and costs as a person.
import { UNITS, BUILDINGS, TECHS, AGES, DOCTRINES, DIFFICULTY, RES, RES_KIND, ABILITIES } from './data.js';

const RATIO = [null, { f: 0.62, w: 0.38, s: 0, g: 0 }, { f: 0.46, w: 0.28, s: 0.07, g: 0.19 }, { f: 0.42, w: 0.2, s: 0.12, g: 0.26 }, { f: 0.42, w: 0.18, s: 0.1, g: 0.3 }];
const MOODS = { raider: { first: 0.8, wave: 0.8, mil: 1.2 }, builder: { first: 1.2, wave: 1.2, mil: 0.85 }, steady: { first: 1, wave: 1, mil: 1 } };

export function aiThink(sim, p) {
  const S = sim.S, D = DIFFICULTY[p.diff], a = p.ai, o = p.id, t = S.t;
  if (!a.mood) { a.mood = Object.keys(MOODS)[Math.floor(sim.rand() * 3)]; a.wave = D.wave * MOODS[a.mood].wave; a.attackAt = D.first * MOODS[a.mood].first * (0.9 + sim.rand() * 0.2); a.squad = []; }
  const mood = MOODS[a.mood], my = sim.units.filter((u) => u.o === o), vill = my.filter((u) => u.t === 'villager'), army = my.filter((u) => u.t !== 'villager'), B = sim.blds.filter((b) => b.o === o);
  const of = (t2, done) => B.filter((b) => b.t === t2 && (!done || b.done)), hall = of('hall', true)[0] || B.find((b) => b.done && b.t !== 'field') || B[0]; if (!hall) return;
  const can = (c, keep = {}) => RES.every((r) => p.res[r] - (keep[r] || 0) >= (c[r] || 0) || !c[r]);
  const halls = of('hall', true), pending = B.filter((b) => !b.done);

  // --- shelter and defence
  const danger = p.alert && t - p.alert.t < 8 ? p.alert : null;
  let big = false;
  const soldiers = army.filter((u) => !u.in && !UNITS[u.t].heal);
  if (danger) {
    const home = soldiers.filter((u) => !a.squad.includes(u.id) || Math.hypot(u.x - danger.x, u.y - danger.y) < 25);
    const free = home.filter((u) => !u.tgt); if (free.length) sim.cmd(o, { k: 'amove', ids: free.map((u) => u.id), x: danger.x, y: danger.y });
    let foes = 0; sim.near(danger.x, danger.y, 9, (u) => { if (sim.foe(o, u.o) && u.t !== 'villager') foes++; });
    big = foes > 5 && foes > home.length * 0.7;
    if (D.smart && !p.bell && foes > 3 && foes > home.length * 1.5 && halls.length) { sim.cmd(o, { k: 'bell' }); a.bellAt = t; }
    if (!D.smart && foes < 3 && !home.length) for (const v of vill.filter((v) => !v.in && Math.hypot(v.x - danger.x, v.y - danger.y) < 7).slice(0, 5)) if (v.ord.k !== 'attack') sim.cmd(o, { k: 'attack', ids: [v.id], id: danger.by });
  } else if (p.bell && t - a.bellAt > 12) sim.cmd(o, { k: 'bell' });

  // --- advancing: save up once the economy can carry it
  const need = AGES[p.age + 1], wantV = [0, 17, 27, 36][p.age] * (D.maxV < 30 ? 0.55 : D.maxV < 45 ? 0.8 : 1); let save = {};
  if (need && !sim.aging(o) && vill.length >= Math.min(wantV, D.maxV - 3)) {
    const have = need.need.filter((x) => of(x, true).length).length;
    if (have >= 2) { save = need.cost; if (halls.length && !sim.why(o, 'age')) { const L = DOCTRINES[p.age + 1], d = L[a.mood === 'builder' ? 0 : a.mood === 'raider' ? 1 : Math.floor(sim.rand() * 2)].id; if (sim.cmd(o, { k: 'age', b: halls[0].id, d })) save = {}; } }
  }
  if (big) save = {};

  // --- population
  const queued = B.reduce((n, b) => n + b.q.filter((q) => q.k === 'u' && q.id === 'villager').length, 0);
  if (vill.length + queued < D.maxV && !(save.f && p.res.f < save.f && vill.length > wantV + 2)) for (const h of halls) if (h.q.length < (D.smart > 1 ? 2 : 1)) sim.cmd(o, { k: 'train', b: h.id, t: 'villager' });

  // --- construction
  const builders = (n) => vill.filter((v) => !v.in && v.ord.k !== 'build').sort((m, k) => (m.ord.k === 'idle' ? -1 : 0) - (k.ord.k === 'idle' ? -1 : 0) || Math.hypot(m.x - a.bx, m.y - a.by) - Math.hypot(k.x - a.bx, k.y - a.by)).slice(0, n);
  const place = (type, cx, cy, r0, r1, n = 2, gap = 1) => {
    if (BUILDINGS[type].age > p.age || !can(sim.st(o, type).cost)) return false; const s = BUILDINGS[type].s;
    for (let k = 0; k < 90; k++) {
      const an = sim.rand() * 6.28, R = r0 + (r1 - r0) * Math.min(1, (k / 60) * (0.5 + sim.rand())), x = Math.round(cx + Math.cos(an) * R - s / 2), y = Math.round(cy + Math.sin(an) * R - s / 2);
      if (!sim.canPlace(o, type, x, y)) continue; let ok = true;
      for (let j = y - gap; j < y + s + gap && ok; j++) for (let i = x - gap; i < x + s + gap; i++) { if (i < 0 || j < 0 || i >= S.N || j >= S.N) { ok = false; break; } const e = sim.occ[j * S.N + i]; if (e && (sim.ents.get(e) || ['silver', 'stone', 'berry'].includes(sim.res.get(e)?.t)) && !(type === 'field' && sim.ents.get(e)?.t === 'field') && !(['storehouse', 'granary'].includes(type) && !sim.ents.get(e))) { ok = false; break; } }
      if (!ok) continue; a.bx = x; a.by = y; const ids = builders(n).map((v) => v.id); if (!ids.length) return false;
      return sim.cmd(o, { k: 'build', ids, t: type, x, y, queue: false });
    }
    return false;
  };
  for (const b of pending) if (!vill.some((v) => v.ord.k === 'build' && v.ord.id === b.id)) { a.bx = b.x; a.by = b.y; const v = builders(b.s > 3 ? 4 : 1); if (v.length) sim.cmd(o, { k: 'work', ids: v.map((x) => x.id), id: b.id }); }
  const cnt = (x) => B.filter((b) => b.t === x).length, open = (x) => pending.some((b) => b.t === x), hx = hall.x, hy = hall.y;
  const popmax = sim.eco(o).popmax, coming = pending.reduce((n, b) => n + BUILDINGS[b.t].pop, 0);
  const plan = () => {
    if (!halls.length && !open('hall')) return place('hall', hx, hy, 2, 12, 6);
    if (p.cap + coming < popmax && p.cap + coming - p.pop < 4 + vill.length / 7 && pending.filter((b) => b.t === 'house').length < 2) return place('house', hx, hy, 6, 16);
    // drop-offs close to where people work
    for (const [r, type] of [['tree', 'storehouse'], ['silver', 'storehouse'], ['stone', 'storehouse'], ['berry', 'granary']]) {
      const w = vill.filter((v) => v.ord.k === 'gather' && v.ord.t === r); if (w.length < 3 || open(type)) continue; const e = sim.res.get(w[w.length >> 1].ord.id); if (!e) continue;
      let d = 99; for (const b of B) if (BUILDINGS[b.t].drop.includes(RES_KIND[r])) d = Math.min(d, sim.dist(e, b)); if (d > 5.5) return place(type, e.x, e.y, 1.5, 4.5, 1, 0);
    }
    const V = vill.length, fields = cnt('field'), foodW = vill.filter((v) => v.ord.k === 'gather' && v.ord.t === 'field').length;
    const berries = sim.findRes('berry', hx, hy, 17), wantF = Math.round(V * RATIO[p.age].f) - (berries ? 5 : 0);
    if (!open('field') && fields < wantF && fields - foodW < 2) { const c = of('granary', true)[0]; const h = c && fields % 9 > 5 ? c : halls[fields % Math.max(1, halls.length)] || hall; if (place('field', h.x, h.y, 3, 9, 1, 0)) return true; }
    if (V >= 11 && !cnt('barracks')) return place('barracks', hx, hy, 7, 14); if (V >= 9 && !cnt('storehouse')) return place('storehouse', hx, hy, 5, 12); if (V >= 13 && !cnt('granary')) return place('granary', hx, hy, 5, 11);
    if (save.w) return; const seq = p.age === 2 ? ['range', 'smithy', 'stable', 'market'] : p.age >= 3 ? ['stronghold', 'siege', 'range', 'stable', 'smithy', 'shrine', 'market'] : [];
    for (const s of seq) if (!cnt(s)) { if (s === 'stronghold' && !can(sim.st(o, s).cost)) continue; if (can(sim.st(o, s).cost, save)) return place(s, hx, hy, 7, 17, s === 'stronghold' ? 6 : 2); return; }
    if (p.age >= 2 && D.smart) { const rich = p.res.w > 350;
      if (rich && cnt('barracks') < 2 + (p.age > 2)) return place('barracks', hx, hy, 7, 18); if (rich && cnt('range') < p.age) return place('range', hx, hy, 7, 18); if (rich && p.age > 2 && cnt('stable') < 2) return place('stable', hx, hy, 7, 18);
      if (cnt('tower') < (a.mood === 'builder' ? 4 : 2) && p.res.s > 260) return place('tower', hx, hy, 8, 14, 3);
      if (p.age > 2 && cnt('stronghold') < 2 && p.res.s > 700) return place('stronghold', hx, hy, 9, 18, 6);
      if (p.age > 2 && cnt('hall') < 2 && p.res.w > 500 && p.res.s > 250) { const n = sim.findRes('silver', hx, hy, 26); if (n) return place('hall', n.x, n.y, 5, 11, 5); }
      if (p.age > 3 && a.mood === 'builder' && !cnt('monument') && t > 1500) return place('monument', hx, hy, 7, 16, 8); }
  };
  if (pending.length < (D.smart > 1 ? 4 : 2)) plan();

  // --- put villagers to work
  const src = (r, near) => { for (const k of r === 'f' ? ['berry'] : r === 'w' ? ['tree'] : r === 's' ? ['stone'] : ['silver']) { const e = sim.findRes(k, near.x, near.y, k === 'berry' ? 17 : 30); if (e) return e; } return null; };
  const assign = (v, r) => { if (r === 'f') { const b = src('f', hall), n = b ? vill.filter((x) => x.ord.k === 'gather' && x.ord.t === 'berry').length : 9; if (b && n < 6) return sim.cmd(o, { k: 'gather', ids: [v.id], id: b.id }); const f = sim.freeField(v) || B.find((q) => q.t === 'field' && q.done && !(sim.ents.get(q.worker)?.ord.id === q.id)); if (f) return sim.cmd(o, { k: 'gather', ids: [v.id], id: f.id }); return false; } const e = src(r, hall); return e ? sim.cmd(o, { k: 'gather', ids: [v.id], id: e.id }) : false; };
  const on = { f: 0, w: 0, s: 0, g: 0 }; for (const v of vill) if (v.ord.k === 'gather') on[RES_KIND[v.ord.t]]++;
  const goal = {}; let sum = 0; for (const r of RES) { goal[r] = RATIO[p.age][r] / (1 + p.res[r] / 500) * (save[r] && p.res[r] < save[r] ? 1.4 : 1); sum += goal[r]; }
  const order = () => RES.filter((r) => goal[r] > 0).sort((x, y) => (goal[y] / sum) * vill.length - on[y] - ((goal[x] / sum) * vill.length - on[x]));
  for (const v of vill) if (v.ord.k === 'idle' && !v.in) for (const r of order()) if (assign(v, r)) { on[r]++; break; }
  if (t > (a.shift || 0)) { a.shift = t + 10 + D.think * 3; for (let k = 0; k < 2; k++) { const q = order(), lo = q[0], hi = q[q.length - 1]; if ((goal[lo] / sum) * vill.length - on[lo] > 1.5 && on[hi] > 2) { const v = vill.find((x) => x.ord.k === 'gather' && RES_KIND[x.ord.t] === hi && (!x.carry || x.carry.n < 3)); if (v && assign(v, lo)) { on[hi]--; on[lo]++; } } } }

  // --- learning
  if (D.smart || sim.rand() < 0.3) for (const b of B) if (b.done && !b.q.length && b.t !== 'hall' || (b.t === 'hall' && b.done && b.q.length < 2 && p.age > 1)) {
    const L = sim.researches(o, b.t).filter((k) => TECHS[k].age <= p.age && can(TECHS[k].cost, save)); if (!L.length) continue;
    const eco = ['storehouse', 'granary', 'hall'].includes(b.t); if (eco ? vill.length > 12 : army.length > 6 && p.res.f > 200) { sim.cmd(o, { k: 'research', b: b.id, t: L[0] }); break; }
  }
  if (D.smart && sim.has(o, 'market') && sim.rand() < 0.4) { const hi = ['f', 'w', 's'].find((r) => p.res[r] > 900); if (hi) sim.cmd(o, { k: 'trade', r: hi }); const lo = ['f', 'w'].find((r) => p.res[r] < 80); if (lo && p.res.g > 500) sim.cmd(o, { k: 'trade', r: lo, buy: true }); }

  // --- soldiers: learn what the enemy fields and answer it
  const limit = Math.min(D.army, popmax - Math.min(vill.length, D.maxV)) * (p.age === 1 ? 0.12 : p.age === 2 ? 0.45 : 1);
  if (army.length < limit) {
    const foe = { inf: 0, cav: 0, arch: 0, siege: 0, ele: 0 }; for (const u of sim.units) if (sim.foe(o, u.o)) for (const g of UNITS[u.t].tags) if (g in foe) foe[g]++;
    const total = 1 + foe.inf + foe.cav + foe.arch + foe.siege;
    for (const b of B) if (b.done && b.q.length < (p.res.f > 600 ? 3 : 1)) {
      const L = sim.trains(o, b.t).filter((u) => u !== 'villager' && UNITS[u].age <= p.age && can(sim.st(o, u).cost, big ? {} : save)); if (!L.length) continue;
      const w = L.map((u) => { const d = UNITS[u]; let s = 1 + sim.rand(); if (d.tags.includes('uniq')) s += d.champ ? 2.5 : 1; if (u === 'scout') s *= 0.35; if (u === 'healer') s = army.filter((x) => x.t === 'healer').length < 3 ? 1 : 0; if (d.tags.includes('siege') && !d.champ) s = army.filter((x) => x.t === u).length < 3 ? 1.5 : 0;
        if (D.smart > 0) { const k = D.smart * 2.5; s += ((d.bonus.cav ? foe.cav + foe.ele * 2 : 0) + (d.bonus.arch ? foe.arch : 0) + (d.tags.includes('arch') ? foe.inf * 0.6 : 0) + (d.tags.includes('cav') ? foe.arch * 0.7 + foe.siege : 0)) / total * k; } return s; });
      const best = L[w.indexOf(Math.max(...w))]; if (Math.max(...w) > 0) sim.cmd(o, { k: 'train', b: b.id, t: best });
    }
  }
  // gather the army in front of the hall
  if (!a.gx || Math.hypot(a.gx - hx, a.gy - hy) > 16) { const c = S.N / 2, A = Math.atan2(c - hy, c - hx); [a.gx, a.gy] = sim.freeNear(hx + Math.cos(A) * 9, hy + Math.sin(A) * 9, o); }
  for (const b of B) if (!b.rally && b.t !== 'hall' && b.done) sim.cmd(o, { k: 'rally', ids: [b.id], x: a.gx, y: a.gy });

  // --- waves
  a.squad = a.squad.filter((id) => sim.ents.get(id)); const idle = soldiers.filter((u) => !a.squad.includes(u.id));
  const target = () => { let best = null, bd = 1e9; const c = a.squad.length ? sim.ents.get(a.squad[0]) : hall; for (const b of sim.blds) if (sim.foe(o, b.o) && !BUILDINGS[b.t].wall && b.t !== 'field') { const d = Math.hypot(b.x - c.x, b.y - c.y) - (b.t === 'hall' ? 4 : 0); if (d < bd) { bd = d; best = b; } } return best; };
  if (!a.squad.length && t > a.attackAt && idle.length >= Math.min(a.wave, limit * 0.8) && !danger) {
    a.squad = idle.map((u) => u.id); for (const u of army) if (UNITS[u.t].heal) a.squad.push(u.id); a.size = a.squad.length; a.wave += D.grow; const e = target(); if (e) sim.cmd(o, { k: 'amove', ids: a.squad, x: e.x, y: e.y });
  } else if (a.squad.length) {
    const us = a.squad.map((i) => sim.ents.get(i)); let foes = 0, mates = 0; const c = us[us.length >> 1]; sim.near(c.x, c.y, 10, (u) => { if (u.t === 'villager') return; if (sim.foe(o, u.o)) foes++; else mates++; });
    if (us.length < a.size * 0.3 && (D.smart === 0 || foes > mates)) { sim.cmd(o, { k: 'move', ids: a.squad, x: a.gx, y: a.gy }); a.squad = []; a.attackAt = t + (D.smart === 2 ? 70 : D.smart ? 110 : 200); }
    else { const e = target(); const free = us.filter((u) => u.ord.k === 'idle' && !u.tgt); if (e && free.length) sim.cmd(o, { k: 'amove', ids: free.map((u) => u.id), x: e.x, y: e.y }); if (D.smart > 1 && idle.length > 7 && !danger) { const n = idle.map((u) => u.id); a.squad.push(...n); if (e) sim.cmd(o, { k: 'amove', ids: n, x: e.x, y: e.y }); } }
  }
  // hold a standing-stone site when there are hands to spare
  if (D.smart && p.age > 1 && t > (a.siteAt || 0) && idle.length > 4 && !danger) { a.siteAt = t + 45; const s = S.sites.filter((q) => q.o < 0 || sim.foe(o, q.o)).sort((m, n) => Math.hypot(m.x - hx, m.y - hy) - Math.hypot(n.x - hx, n.y - hy))[0]; if (s) sim.cmd(o, { k: 'amove', ids: idle.slice(0, 4).map((u) => u.id), x: s.x, y: s.y }); }
}
