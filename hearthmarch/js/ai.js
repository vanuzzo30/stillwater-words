// Computer opponents. They play through the same commands and costs as a person.
import { UNITS, BUILDINGS, TECHS, AGES, DOCTRINES, DIFFICULTY, MAPS, RES, RES_KIND, ABILITIES } from './data.js';

const RATIO = [null, { f: 0.62, w: 0.38, s: 0, g: 0 }, { f: 0.46, w: 0.28, s: 0.07, g: 0.19 }, { f: 0.42, w: 0.2, s: 0.12, g: 0.26 }, { f: 0.42, w: 0.18, s: 0.1, g: 0.3 }];
const MOODS = { raider: { first: 0.8, wave: 0.8, mil: 1.2 }, builder: { first: 1.2, wave: 1.2, mil: 0.85 }, steady: { first: 1, wave: 1, mil: 1 } };

export function aiThink(sim, p) {
  const S = sim.S, D = DIFFICULTY[p.diff], a = p.ai, o = p.id, t = S.t;
  if (!a.mood) { a.mood = Object.keys(MOODS)[Math.floor(sim.rand() * 3)]; a.wave = D.wave * MOODS[a.mood].wave; a.attackAt = D.first * MOODS[a.mood].first * (0.9 + sim.rand() * 0.2); a.squad = []; }
  const mood = MOODS[a.mood], my = sim.units.filter((u) => u.o === o), vill = my.filter((u) => u.t === 'villager'), army = my.filter((u) => u.t !== 'villager' && !UNITS[u.t].naval), ships = my.filter((u) => UNITS[u.t].naval), B = sim.blds.filter((b) => b.o === o);
  const of = (t2, done) => B.filter((b) => b.t === t2 && (!done || b.done)), hall = of('hall', true)[0] || B.find((b) => b.done && b.t !== 'field' && b.t !== 'dock') || B[0]; if (!hall) return;
  const can = (c, keep = {}) => RES.every((r) => p.res[r] - (keep[r] || 0) >= (c[r] || 0) || !c[r]);
  const halls = of('hall', true), pending = B.filter((b) => !b.done);

  // --- shelter and defence
  let danger = p.alert && t - p.alert.t < 8 ? p.alert : null;
  if (danger) { // a ship out on the water is a job for ships: the town works on and soldiers stay off the beach
    const by = sim.ents.get(danger.by); let ashore = 0; sim.near(danger.x, danger.y, 11, (u) => { if (sim.foe(o, u.o) && u.t !== 'villager' && !UNITS[u.t].wild && !UNITS[u.t].naval) ashore++; });
    if (by && by.k === 'u' && UNITS[by.t].naval && !ashore) { const f = ships.filter((u) => UNITS[u.t].tags.includes('mil') && !u.tgt); if (f.length) sim.cmd(o, { k: 'amove', ids: f.map((u) => u.id), x: by.x, y: by.y }); danger = null; }
  }
  let big = false;
  const soldiers = army.filter((u) => !u.in && !UNITS[u.t].heal && !(S.mode === 'leader' && UNITS[u.t].hero && !danger));
  if (danger) {
    const here = sim.compAt(...sim.freeNear(danger.x, danger.y, o)), home = soldiers.filter((u) => sim.compAt(u.x, u.y) === here && (!a.squad.includes(u.id) || Math.hypot(u.x - danger.x, u.y - danger.y) < 25));
    const free = home.filter((u) => !u.tgt); if (free.length) sim.cmd(o, { k: 'amove', ids: free.map((u) => u.id), x: danger.x, y: danger.y });
    let foes = 0; sim.near(danger.x, danger.y, 9, (u) => { if (sim.foe(o, u.o) && u.t !== 'villager' && !UNITS[u.t].wild && !UNITS[u.t].naval) foes++; });
    big = foes > 5 && foes > home.length * 0.7;
    if (p.bell && t - a.bellAt > 45) sim.cmd(o, { k: 'bell' }); // nobody can hide for ever
    else if (D.smart && !p.bell && t - (a.bellAt || -99) > 90 && foes > 3 && foes > home.length * 1.5 && halls.length) { sim.cmd(o, { k: 'bell' }); a.bellAt = t; }
    if (!D.smart && foes < 3 && !home.length) for (const v of vill.filter((v) => !v.in && Math.hypot(v.x - danger.x, v.y - danger.y) < 7).slice(0, 5)) if (v.ord.k !== 'attack') sim.cmd(o, { k: 'attack', ids: [v.id], id: danger.by });
  } else if (p.bell && t - a.bellAt > 12) sim.cmd(o, { k: 'bell' });

  // --- advancing: save up once the economy can carry it
  const need = AGES[p.age + 1], wantV = [0, 17, 27, 36][p.age] * (D.maxV < 30 ? 0.55 : D.maxV < 45 ? 0.8 : 1); let save = {};
  if (need && !sim.aging(o) && vill.length >= Math.min(wantV, D.maxV - 3)) {
    const have = need.need.filter((x) => of(x, true).length).length;
    if (have >= 2) { save = need.cost; if (halls.length && !sim.why(o, 'age')) { const L = DOCTRINES[p.age + 1], d = L[a.mood === 'builder' ? 0 : a.mood === 'raider' ? 1 : Math.floor(sim.rand() * 2)].id; if (sim.cmd(o, { k: 'age', b: halls[0].id, d })) save = {}; } }
  }
  if (a.over && p.age > 1 && sim.has(o, 'dock') && !ships.some((u) => u.t === 'ferry')) save = { ...save, w: Math.max(save.w || 0, 130) };
  if (big) save = {};

  // --- population
  const queued = B.reduce((n, b) => n + b.q.filter((q) => q.k === 'u' && q.id === 'villager').length, 0);
  if (vill.length + queued < D.maxV && !(save.f && p.res.f < save.f && vill.length > wantV + 2)) for (const h of halls) if (h.q.length < (D.smart > 1 ? 2 : 1)) sim.cmd(o, { k: 'train', b: h.id, t: 'villager' });

  // --- construction
  const builders = (n) => vill.filter((v) => !v.in && v.ord.k !== 'build').sort((m, k) => (m.ord.k === 'idle' ? -1 : 0) - (k.ord.k === 'idle' ? -1 : 0) || Math.hypot(m.x - a.bx, m.y - a.by) - Math.hypot(k.x - a.bx, k.y - a.by)).slice(0, n);
  const place = (type, cx, cy, r0, r1, n = 2, gap = 1) => {
    if (BUILDINGS[type].age > p.age || p.noBuild || !can(sim.st(o, type).cost)) return false; const s = BUILDINGS[type].s;
    for (let k = 0; k < 90; k++) {
      const an = sim.rand() * 6.28, R = r0 + (r1 - r0) * Math.min(1, (k / 60) * (0.5 + sim.rand())), x = Math.round(cx + Math.cos(an) * R - s / 2), y = Math.round(cy + Math.sin(an) * R - s / 2);
      if (!sim.canPlace(o, type, x, y)) continue; let ok = true;
      for (let j = y - gap; j < y + s + gap && ok; j++) for (let i = x - gap; i < x + s + gap; i++) { if (i < 0 || j < 0 || i >= S.N || j >= S.N) { ok = false; break; } const e = sim.occ[j * S.N + i]; if (e && (sim.ents.get(e)?.k || ['silver', 'stone', 'berry'].includes(sim.res.get(e)?.t)) && !(type === 'field' && sim.ents.get(e)?.t === 'field') && !(['storehouse', 'granary'].includes(type) && !sim.ents.get(e))) { ok = false; break; } }
      if (!ok) continue; a.bx = x; a.by = y; const ids = builders(n).map((v) => v.id); if (!ids.length) return false;
      return sim.cmd(o, { k: 'build', ids, t: type, x, y, queue: false });
    }
    return false;
  };
  for (const b of pending) if (!vill.some((v) => v.ord.k === 'build' && v.ord.id === b.id)) { a.bx = b.x; a.by = b.y; const v = builders(b.s > 3 ? 4 : 1); if (v.length) sim.cmd(o, { k: 'work', ids: v.map((x) => x.id), id: b.id }); }
  const cnt = (x) => B.filter((b) => b.t === x).length, open = (x) => pending.some((b) => b.t === x), hx = hall.x, hy = hall.y;
  const popmax = sim.eco(o).popmax, coming = pending.reduce((n, b) => n + BUILDINGS[b.t].pop, 0);
  const home = sim.compAt(...sim.freeNear(hx, hy + hall.s, o));
  // water that leads to an enemy shore, not a pond
  const leads = {}, open2 = (w) => (leads[w] ??= sim.blds.some((e) => sim.foe(o, e.o) && (e.t === 'hall' || e.t === 'stronghold' || e.t === 'barracks') && sim.shore(e.x, e.y, 48, sim.sides(e)[0], w)));
  const dock = (strict = true) => { let best = null, bd = 1e9; const s = BUILDINGS.dock.s; for (let y = -24; y <= 24; y++) for (let x = -24; x <= 24; x++) { const X = Math.floor(hx) + x, Y = Math.floor(hy) + y, d = x * x + y * y; if (d >= bd || !sim.canPlace(o, 'dock', X, Y)) continue; const w = sim.scomp[Y * S.N + X]; if (sim.scompSize[w] < 60 || (strict && !open2(w)) || !sim.shore(X + 1.5, Y + 1.5, 3, home)) continue; bd = d; best = [X, Y]; } if (!best) { a.naval = false; return false; } a.bx = best[0]; a.by = best[1]; const v = builders(3).map((u) => u.id); return v.length && sim.cmd(o, { k: 'build', ids: v, t: 'dock', x: best[0], y: best[1], queue: false }); };
  const plan = () => {
    if (!halls.length && !open('hall')) return place('hall', hx, hy, 2, 12, 6);
    if (p.cap + coming < popmax && p.cap + coming - p.pop < 4 + vill.length / 7 && pending.filter((b) => b.t === 'house').length < 2) return place('house', hx, hy, 6, 16);
    // drop-offs close to where people work
    for (const [r, type] of [['tree', 'storehouse'], ['silver', 'storehouse'], ['stone', 'storehouse'], ['berry', 'granary']]) {
      const w = vill.filter((v) => v.ord.k === 'gather' && v.ord.t === r); if (w.length < 3 || open(type)) continue; const e = sim.res.get(w[w.length >> 1].ord.id); if (!e) continue;
      let d = 99; for (const b of B) if (BUILDINGS[b.t].drop.includes(RES_KIND[r])) d = Math.min(d, sim.dist(e, b)); if (d > 5.5) return place(type, e.x, e.y, 1.5, 4.5, 1, 0);
    }
    if (a.naval == null) a.naval = !!(MAPS[S.cfg.map]?.naval || sim.blds.some((b) => sim.foe(o, b.o) && !sim.sides(b).includes(home)));
    if (a.naval && vill.length >= 12 && cnt('dock') < (p.age > 2 && p.res.w > 500 ? 2 : 1) && !open('dock') && can(sim.st(o, 'dock').cost)) { if (dock() || (cnt('dock') < 1 && dock(false))) return true; }
    const V = vill.length, fields = cnt('field'), foodW = vill.filter((v) => v.ord.k === 'gather' && v.ord.t === 'field').length;
    const berries = sim.findRes('berry', hx, hy, 17), wantF = Math.round(V * RATIO[p.age].f) - (berries ? 5 : 0);
    if (!open('field') && fields < wantF && fields - foodW < 2) { const c = of('granary', true)[0]; const h = c && fields % 9 > 5 ? c : halls[fields % Math.max(1, halls.length)] || hall; if (place('field', h.x, h.y, 3, 9, 1, 0)) return true; }
    if (V >= 11 && !cnt('barracks')) return place('barracks', hx, hy, 7, 14); if (V >= 9 && !cnt('storehouse')) return place('storehouse', hx, hy, 5, 12); if (V >= 13 && !cnt('granary')) return place('granary', hx, hy, 5, 11);
    if (save.w > 200) return; const seq = p.age === 2 ? ['range', 'smithy', 'stable', 'market'] : p.age >= 3 ? ['stronghold', 'siege', 'range', 'stable', 'smithy', 'shrine', 'market'] : [];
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
  const assign = (v, r) => { if (r === 'f') { const b = src('f', hall), n = b ? vill.filter((x) => x.ord.k === 'gather' && x.ord.t === 'berry').length : 9; if (b && n < 6) return sim.cmd(o, { k: 'gather', ids: [v.id], id: b.id }); if (p.age < 3 && vill.filter((x) => x.ord.k === 'hunt' || x.ord.t === 'meat').length < 3) { const q = sim.prey(hall, 15); if (q) return sim.cmd(o, { k: 'gather', ids: [v.id], id: q.id }); } const f = sim.freeField(v) || B.find((q) => q.t === 'field' && q.done && !(sim.ents.get(q.worker)?.ord.id === q.id)); if (f) return sim.cmd(o, { k: 'gather', ids: [v.id], id: f.id }); return false; } const e = src(r, hall); return e ? sim.cmd(o, { k: 'gather', ids: [v.id], id: e.id }) : false; };
  const on = { f: 0, w: 0, s: 0, g: 0 }; for (const v of vill) if (v.ord.k === 'gather') on[RES_KIND[v.ord.t]]++; else if (v.ord.k === 'hunt') on.f++;
  const goal = {}; let sum = 0; for (const r of RES) { goal[r] = RATIO[p.age][r] / (1 + p.res[r] / 500) * (save[r] && p.res[r] < save[r] ? 1.4 : 1); sum += goal[r]; }
  const order = () => RES.filter((r) => goal[r] > 0).sort((x, y) => (goal[y] / sum) * vill.length - on[y] - ((goal[x] / sum) * vill.length - on[x]));
  for (const v of vill) if (v.ord.k === 'idle' && !v.in) for (const r of order()) if (assign(v, r)) { on[r]++; break; }
  if (t > (a.shift || 0)) { a.shift = t + 10 + D.think * 3; for (let k = 0; k < 2; k++) { const q = order(), lo = q[0], hi = q[q.length - 1]; if ((goal[lo] / sum) * vill.length - on[lo] > 1.5 && on[hi] > 2) { const v = vill.find((x) => x.ord.k === 'gather' && RES_KIND[x.ord.t] === hi && (!x.carry || x.carry.n < 3)); if (v && assign(v, lo)) { on[hi]--; on[lo]++; } } } }

  // --- learning
  if (D.smart || sim.rand() < 0.3) for (const b of B) if (b.done && !b.q.length && b.t !== 'hall' || (b.t === 'hall' && b.done && b.q.length < 2 && p.age > 1)) {
    const L = sim.researches(o, b.t).filter((k) => TECHS[k].age <= p.age && can(TECHS[k].cost, save)); if (!L.length) continue;
    const eco = ['storehouse', 'granary', 'hall'].includes(b.t); if (eco ? vill.length > 12 : army.length > 6 && p.res.f > 200) { sim.cmd(o, { k: 'research', b: b.id, t: L[0] }); break; }
  }
  if (D.smart && sim.has(o, 'market') && sim.rand() < 0.4) { const hi = ['f', 'w', 's'].find((r) => p.res[r] > 900 + (save[r] || 0)); if (hi) for (let n = p.res[hi] > 2500 ? 4 : 1; n--;) sim.cmd(o, { k: 'trade', r: hi }); const lo = ['f', 'w'].find((r) => p.res[r] < (a.naval && r === 'w' ? 300 : 80)); if (lo && p.res.g > (a.naval ? 300 : 500)) sim.cmd(o, { k: 'trade', r: lo, buy: true }); }

  // --- soldiers: learn what the enemy fields and answer it
  const limit = Math.min(D.army, popmax - Math.min(vill.length, D.maxV)) * (p.age === 1 ? 0.12 : p.age === 2 ? 0.45 : 1) - (a.naval && p.age > 1 ? 14 : 0);
  if (army.length < limit) {
    const foe = { inf: 0, cav: 0, arch: 0, siege: 0, ele: 0 }; for (const u of sim.units) if (sim.foe(o, u.o)) for (const g of UNITS[u.t].tags) if (g in foe) foe[g]++;
    const total = 1 + foe.inf + foe.cav + foe.arch + foe.siege;
    for (const b of B) if (b.done && b.q.length < (p.res.f > 600 ? 3 : 1)) {
      const L = sim.trains(o, b.t).filter((u) => u !== 'villager' && !UNITS[u].naval && UNITS[u].age <= p.age && can(sim.st(o, u).cost, big ? {} : save)); if (!L.length) continue;
      const w = L.map((u) => { const d = UNITS[u]; let s = 1 + sim.rand(); if (d.tags.includes('uniq')) s += d.champ ? 2.5 : 1; if (u === 'scout') s *= 0.35; if (u === 'healer') s = army.filter((x) => x.t === 'healer').length < 3 ? 1 : 0; if (d.tags.includes('siege') && !d.champ) s = army.filter((x) => x.t === u).length < 3 ? 1.5 : 0;
        if (D.smart > 0) { const k = D.smart * 2.5; s += ((d.bonus.cav ? foe.cav + foe.ele * 2 : 0) + (d.bonus.arch ? foe.arch : 0) + (d.tags.includes('arch') ? foe.inf * 0.6 : 0) + (d.tags.includes('cav') ? foe.arch * 0.7 + foe.siege : 0)) / total * k; } return s; });
      const best = L[w.indexOf(Math.max(...w))]; if (Math.max(...w) > 0) sim.cmd(o, { k: 'train', b: b.id, t: best });
    }
  }
  // gather the army in front of the hall
  if (!a.gx || Math.hypot(a.gx - hx, a.gy - hy) > 16) { const c = S.N / 2, A = Math.atan2(c - hy, c - hx); [a.gx, a.gy] = sim.freeNear(hx + Math.cos(A) * 9, hy + Math.sin(A) * 9, o); }
  for (const b of B) if (!b.rally && b.t !== 'hall' && b.done) sim.cmd(o, { k: 'rally', ids: [b.id], x: a.gx, y: a.gy });

  // --- waves
  a.squad = a.squad.filter((id) => sim.ents.get(id)); const idle = soldiers.filter((u) => !a.squad.includes(u.id) && (!a.naval || sim.compAt(u.x, u.y) === home));
  const at = (c) => (c.k === 'b' ? home : sim.compAt(c.x, c.y));
  const target = (any, c = hall) => { let best = null, bd = 1e9; for (const b of sim.blds) if (sim.foe(o, b.o) && !BUILDINGS[b.t].wall && b.t !== 'field' && b.t !== 'dock' && (any || sim.sides(b).includes(at(c)))) { const d = Math.hypot(b.x - c.x, b.y - c.y) - (b.t === 'hall' ? 4 : 0); if (d < bd) { bd = d; best = b; } } return best; };
  // an ally asks for something
  if (a.ask) {
    const q = a.ask; a.ask = null; let yes = false;
    if (q.what === 'help' && (soldiers.length || army.length)) { yes = !danger; if (yes) { a.squad = a.squad.filter((id) => !soldiers.some((u) => u.id === id)); sim.cmd(o, { k: 'amove', ids: soldiers.map((u) => u.id), x: q.x, y: q.y }); } }
    if (q.what === 'attack' && idle.length > 4 && !danger && target()) { yes = true; a.attackAt = 0; a.wave = Math.min(a.wave, idle.length); }
    if (q.what === 'send') { const n = Math.floor((p.res[q.r] - 60) / 2 / 50) * 50; yes = n > 0 && t > (a.gave || 0); if (yes) { a.gave = t + 60; sim.cmd(o, { k: 'tribute', to: q.from, r: q.r, n: Math.min(300, n) }); } }
    sim.emit('reply', { id: 0, t: '', o, x: 0, y: 0 }, { to: q.from, yes, what: q.what });
  }
  // --- boats: fishing, patrols, and carrying the army to other shores
  const docks = of('dock', true), D0 = docks.find((b) => open2(sim.scomp[b.ty * S.N + b.tx])) || docks[0];
  if (D0) {
    const by = (x) => ships.filter((u) => u.t === x), fish = by('fisher'), ferries = by('ferry'), fleet = ships.filter((u) => UNITS[u.t].tags.includes('mil')), q = (x) => B.reduce((n, b) => n + b.q.filter((z) => z.id === x).length, 0), over = !target() && target(true); a.over = !!over;
    const buy = (x, n) => by(x).length + q(x) < n && D0.q.length < 2 && UNITS[x].age <= p.age && can(sim.st(o, x).cost, x === 'ferry' ? {} : save) && sim.cmd(o, { k: 'train', b: D0.id, t: x });
    const wait = a.lost && !ferries.length; if (!wait && sim.findRes('fish', D0.x, D0.y, 26)) buy('fisher', D.smart ? 5 : 3); if (over && army.length > 7) buy('ferry', Math.min(3, 1 + Math.floor(army.length / 14))); buy('galley', p.age < 2 || wait ? 0 : D.smart ? 3 + p.age : 2); if (p.age > 2) buy('ramship', 2);
    for (const f of fish) if (f.ord.k === 'idle') { const e = sim.findRes('fish', f.x, f.y, 30); if (e) sim.cmd(o, { k: 'gather', ids: [f.id], id: e.id }); }
    const V = a.sail, away = {}; for (const u of army) if (!u.in && u.ord.k === 'idle' && !u.tgt && !a.squad.includes(u.id)) { const c = sim.compAt(u.x, u.y); if (c && c !== home) (away[c] ||= []).push(u); }
    const lost = Object.values(away).sort((m, n) => n.length - m.length)[0], sea = sim.scomp[D0.ty * S.N + D0.tx], beach = () => { const x = D0.x + (sim.rand() - 0.5) * 8, y = D0.y + (sim.rand() - 0.5) * 8; return sim.shore(x, y, 10, home, sea) || sim.shore(x, y, 32, home, sea); };
    // the nearest enemy town a boat can really reach
    const invade = () => { const seen = new Set(); for (const e of sim.blds.filter((b) => sim.foe(o, b.o) && !BUILDINGS[b.t].wall && b.t !== 'field' && b.t !== 'dock').sort((m, n) => Math.hypot(m.x - D0.x, m.y - D0.y) - Math.hypot(n.x - D0.x, n.y - D0.y))) { const c = sim.sides(e)[0]; if (!c || seen.has(c) || seen.size > 5) continue; seen.add(c); const L = sim.shore(e.x, e.y, 28, c, sea) || sim.shore(e.x, e.y, 48, c, sea); if (L) return { L, e }; } return null; };
    a.lost = !!lost; if (lost) { a.over = true; buy('ferry', 1); }
    if (!V && lost && ferries.length && t > (a.fetchAt || 0)) { // bring home soldiers left behind on another shore, or take them on to the enemy
      a.fetchAt = t + 40; const s = sim.shore(lost[0].x, lost[0].y, 20, at(lost[0]), sea), go = lost.length > 7 ? invade() : null, L = go ? go.L : beach();
      if (s && L) { const f = ferries.slice(0, Math.ceil(lost.length / 12)).map((u) => u.id); a.sail = { st: 'load', t, wait: 130, men: lost.slice(0, f.length * 12).map((u) => u.id), f, s, L, e: go ? go.e.id : 0, home: !go }; sim.cmd(o, { k: 'move', ids: f, x: s.sea[0], y: s.sea[1] }); sim.cmd(o, { k: 'move', ids: a.sail.men, x: s.land[0], y: s.land[1] }); }
    } else
    if (!V && over && ferries.length && t > a.attackAt && !big && idle.length >= Math.min(a.wave, limit * 0.7, 12)) {
      const s = beach(), go = s && invade();
      if (go) { const { L, e } = go; const men = idle.filter((u) => sim.compAt(u.x, u.y) === home).slice(0, ferries.length * 12); a.sail = { st: 'load', t, men: men.map((u) => u.id), f: ferries.map((f) => f.id), s, L, e: e.id }; sim.cmd(o, { k: 'move', ids: a.sail.f, x: s.sea[0], y: s.sea[1] }); sim.cmd(o, { k: 'move', ids: a.sail.men, x: s.land[0], y: s.land[1] }); } else a.attackAt = t + 90;
    } else if (V) {
      const F = V.f.map((i) => sim.ents.get(i)).filter(Boolean), M = V.men.map((i) => sim.ents.get(i)).filter(Boolean);
      if (!F.length || !M.length) { a.sail = null; a.attackAt = t + 100; }
      else if (V.st === 'load') { const wait = M.filter((u) => !u.in); let k = 0; for (const f of F) { const room = 12 - f.cargo.length, g = wait.slice(k, k + room); k += room; const h = g.filter((u) => !(u.ord.k === 'board' && u.ord.id === f.id)); if (h.length && Math.hypot(f.x - V.s.sea[0], f.y - V.s.sea[1]) < 5) sim.cmd(o, { k: 'board', ids: h.map((u) => u.id), id: f.id }); } if (!wait.length || t - V.t > (V.wait || 60)) { V.men = M.filter((u) => u.in).map((u) => u.id); if (!V.men.length) { a.sail = null; a.attackAt = t + 60; } else { V.st = 'sail'; V.t = t; sim.cmd(o, { k: 'land', ids: V.f, x: V.L.land[0], y: V.L.land[1] }); if (fleet.length) sim.cmd(o, { k: 'amove', ids: fleet.map((u) => u.id), x: V.L.sea[0], y: V.L.sea[1] }); } } }
      else { const out = M.filter((u) => !u.in); if (out.length === M.length || t - V.t > 150) { if (!V.home) { a.squad = [...new Set([...a.squad, ...out.map((u) => u.id)])]; a.size = Math.max(a.size || 0, a.squad.length); a.abroad = true; a.attackAt = t + (D.smart > 1 ? 50 : 100); a.wave += D.grow; } a.sail = null; sim.cmd(o, { k: 'move', ids: V.f, x: V.s.sea[0], y: V.s.sea[1] }); } else for (const f of F) if (f.cargo.length && f.ord.k === 'idle') sim.cmd(o, { k: 'land', ids: [f.id], x: V.L.land[0], y: V.L.land[1] }); }
    } else if (fleet.length >= (D.smart ? 4 : 6)) { const e = sim.blds.filter((b) => b.t === 'dock' && sim.foe(o, b.o)).sort((m, n) => Math.hypot(m.x - D0.x, m.y - D0.y) - Math.hypot(n.x - D0.x, n.y - D0.y))[0], f = fleet.filter((u) => u.ord.k === 'idle' && !u.tgt); if (e && f.length > 2) sim.cmd(o, { k: 'amove', ids: f.map((u) => u.id), x: e.x, y: e.y }); }
  }
  if (!a.squad.length) a.abroad = false;
  if (!a.abroad && a.squad.length && a.squad.length < Math.max(3, a.size * 0.4) && idle.length >= Math.min(a.wave, limit * 0.7) && !danger) { a.squad = []; a.attackAt = Math.min(a.attackAt, t - 1); idle.push(...soldiers.filter((u) => !idle.includes(u) && at(u) === home)); } // stragglers of an old attack join the next one
  if (!a.squad.length && target() && t > a.attackAt && idle.length >= Math.min(a.wave, limit * 0.8) && !danger) {
    a.squad = idle.map((u) => u.id); for (const u of army) if (UNITS[u.t].heal) a.squad.push(u.id); a.size = a.squad.length; a.wave += D.grow; const e = target(); if (e) sim.cmd(o, { k: 'amove', ids: a.squad, x: e.x, y: e.y });
  } else if (a.squad.length) {
    const us = a.squad.map((i) => sim.ents.get(i)); let foes = 0, mates = 0; const c = us[us.length >> 1]; sim.near(c.x, c.y, 10, (u) => { if (u.t === 'villager' || UNITS[u.t].wild) return; if (sim.foe(o, u.o)) foes++; else mates++; });
    if (!a.abroad && us.length < a.size * 0.3 && (D.smart === 0 || foes > mates)) { sim.cmd(o, { k: 'move', ids: a.squad, x: a.gx, y: a.gy }); a.squad = []; a.attackAt = t + (D.smart === 2 ? 70 : D.smart ? 110 : 200); }
    else { const e = target(false, c), free = {}; for (const u of us) if (u.ord.k === 'idle' && !u.tgt && !u.in) (free[sim.compAt(u.x, u.y)] ||= []).push(u); for (const k in free) { const L = free[k], e = target(false, L[0]); if (e) sim.cmd(o, { k: 'amove', ids: L.map((u) => u.id), x: e.x, y: e.y }); else if (+k !== home) a.squad = a.squad.filter((id) => !L.some((u) => u.id === id)); } if (D.smart > 1 && idle.length > 7 && !danger && !a.abroad) { const n = idle.map((u) => u.id); a.squad.push(...n); if (e) sim.cmd(o, { k: 'amove', ids: n, x: e.x, y: e.y }); } }
  }
  if (a.wave > limit) a.wave = Math.max(limit, 4);
  // hold a standing-stone site when there are hands to spare
  const oath = S.mode === 'stones'; if ((D.smart || oath) && (p.age > 1 || oath) && t > (a.siteAt || 0) && idle.length > (oath ? 2 : 4) && !danger) { a.siteAt = t + (oath ? 25 : 45); const s = S.sites.filter((q) => (q.o < 0 || sim.foe(o, q.o)) && sim.compAt(q.x + 2.5, q.y) === home).sort((m, n) => Math.hypot(m.x - hx, m.y - hy) - Math.hypot(n.x - hx, n.y - hy))[0]; if (s) sim.cmd(o, { k: 'amove', ids: idle.slice(0, oath ? Math.max(5, Math.ceil(idle.length * 0.6)) : 4).map((u) => u.id), x: s.x, y: s.y }); }
}
