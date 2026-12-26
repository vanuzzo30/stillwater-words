// The whole game world with no graphics, so it can run in the browser or in Node tests.
// Everything in `S` is plain data: a saved game is JSON of it.
import { UNITS, BUILDINGS, TECHS, NATIONS, DOCTRINES, AGES, ABILITIES, DIFFICULTY, SIZES, START, GATHER, RES_KIND, RES, POPMAX, DT, MONUMENT_HOLD } from './data.js';
import { generate, rngFrom, T } from './mapgen.js';
import { findPath, clearLine, rectDist } from './path.js';
import { aiThink } from './ai.js';
import { missionStart, missionTick } from './campaign.js';
import { MODES, STONE_GOAL, WAVES, HERO_MAX } from './data.js';

const HC = 4; // spatial hash cell

export class Sim {
  constructor(cfg, saved) {
    if (saved) { this.load(saved); return; }
    const rs = { s: cfg.seed | 0 }; const rng = rngFrom(rs);
    const map = cfg.custom ? customMap(cfg.custom, cfg.players.length) : generate(cfg.map, SIZES[cfg.size].n, cfg.players.length, rng), N = map.N; cfg = { ...cfg, custom: cfg.custom && { theme: cfg.custom.theme } }; this.fresh = true;
    this.S = { cfg, t: 0, tick: 0, next: 1, rs, N, sites: map.sites, proj: [], zones: [], over: null, players: [], human: cfg.players.findIndex((p) => p.human), starts: map.starts, mode: cfg.mode || 'conquest', points: {}, wave: { n: 0, next: 200 } };
    this.terr = map.terr; this.init();
    for (const n of map.nodes) this.addRes(n.t, n.tx, n.ty, n.amt);
    cfg.players.forEach((c, i) => {
      const d = c.human ? null : DIFFICULTY[c.diff], k = d ? d.start : 1;
      const p = { id: i, nation: c.nation, team: c.team, color: c.color, human: !!c.human, diff: c.diff, name: c.name, alive: true, age: 1, res: Object.fromEntries(RES.map((r) => [r, Math.round(START[r] * k)])),
        techs: {}, doct: [], rank: {}, price: { f: 100, w: 100, s: 130 }, gm: d ? d.gather : 1, pop: 0, cap: 0, alert: null, ai: c.human || c.raider ? null : {}, stat: { gathered: 0, trained: 0, killed: 0, lost: 0, razed: 0 }, hist: [] };
      p.heroLv = 1; p.xp = 0; for (const r in NATIONS[c.nation].bonus || {}) p.res[r] += NATIONS[c.nation].bonus[r]; if (c.raider) p.raider = true; if (c.heroName) p.heroName = c.heroName;
      this.S.players.push(p); if (c.raider) return;
      const s = map.starts[i]; this.addBuilding(i, 'hall', s.x - 2, s.y - 2, true);
      for (let v = 0; v < 5; v++) this.addUnit(i, 'villager', s.x - 2 + v, s.y + 2.6);
      this.addUnit(i, 'scout', s.x + 3, s.y + 3.4); if (this.S.mode === 'leader') this.addUnit(i, 'h_' + c.nation, s.x + 1.5, s.y + 3.4);
    });
    this.addWild(); if (cfg.wild !== false) for (const b of map.beasts || []) this.addUnit(this.wild, b.t, b.x, b.y);
    if (cfg.mission) missionStart(this);
    this.vision();
  }
  addWild() { const n = this.S.players.length; this.S.players.push({ id: n, nation: 'norway', team: 99, color: 6, wild: true, name: 'The wild', alive: true, age: 1, res: { f: 0, w: 0, s: 0, g: 0 }, techs: {}, doct: [], rank: {}, price: {}, gm: 1, pop: 0, cap: 0, stat: { gathered: 0, trained: 0, killed: 0, lost: 0, razed: 0 }, hist: [], ai: null }); this.wild = n; }
  get real() { return this.S.players.filter((p) => !p.wild && !p.raider); }
  label(pass) { const N = this.S.N, L = new Int16Array(N * N), size = [0]; let c = 0; for (let s = 0; s < N * N; s++) { if (L[s] || !pass(s)) continue; L[s] = ++c; size[c] = 0; const q = [s]; while (q.length) { const i = q.pop(), x = i % N; size[c]++; for (const j of [x ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) if (j >= 0 && j < N * N && !L[j] && pass(j)) { L[j] = c; q.push(j); } } } return [L, size]; }
  // which land can be walked between. Trees and rocks count as walls until someone clears them
  relabel() { if (this.resN === this.res.size) return; this.resN = this.res.size; [this.comp, this.compSize] = this.label((i) => this.terr[i] !== T.WATER && this.terr[i] !== T.ROCK && !(this.block[i] && this.res.get(this.occ[i]))); }
  sides(b) { const L = new Set(), N = this.S.N; for (let y = b.ty - 1; y <= b.ty + b.s; y++) for (let x = b.tx - 1; x <= b.tx + b.s; x++) if (x >= 0 && y >= 0 && x < N && y < N && (x < b.tx || y < b.ty || x === b.tx + b.s || y === b.ty + b.s)) { const c = this.comp[y * N + x]; if (c) L.add(c); } return [...L].sort((p, q) => this.compSize[q] - this.compSize[p]); }
  compAt(x, y) { return this.comp[Math.floor(y) * this.S.N + Math.floor(x)]; }
  grid(u) { return UNITS[u.t].naval ? this.sea : this.block; }
  reset(i) { this.block[i] = this.terr[i] === T.WATER || this.terr[i] === T.ROCK ? 1 : 0; this.sea[i] = this.terr[i] === T.WATER ? 0 : 1; }
  init() {
    const { N } = this.S; this.units = []; this.blds = []; this.ents = new Map(); this.res = new Map();
    this.occ = new Int32Array(N * N); this.block = new Uint8Array(N * N); this.sea = new Uint8Array(N * N); this.meat = new Set(); this.vis = new Uint8Array(N * N); this.explored = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) this.reset(i); [this.comp, this.compSize] = this.label((i) => !this.block[i]); [this.scomp, this.scompSize] = this.label((i) => !this.sea[i]);
    this.cache = {}; this.ev = []; this.resChanged = []; this.hash = new Map(); this.rand = rngFrom(this.S.rs); this.pathBudget = 0;
  }
  save() {
    const run = (a) => { const o = []; let p = a[0], c = 0; for (const v of a) { if (v === p) c++; else { o.push(p, c); p = v; c = 1; } } o.push(p, c); return o; };
    return JSON.stringify({ v: 2, S: this.S, terr: run(this.terr), explored: run(this.explored), units: this.units, blds: this.blds, res: [...this.res.values()].map((r) => [r.id, r.t, r.tx, r.ty, Math.round(r.amt), r.max]) });
  }
  load(str) {
    const d = JSON.parse(str); if (d.v !== 2) throw Error('older save'); const un = (r, n) => { const a = new Uint8Array(n); let k = 0; for (let i = 0; i < r.length; i += 2) { a.fill(r[i], k, k + r[i + 1]); k += r[i + 1]; } return a; };
    this.S = d.S; const nn = d.S.N * d.S.N; this.terr = un(d.terr, nn); this.init(); this.explored = un(d.explored, nn);
    for (const [id, t, tx, ty, amt, max] of d.res) { const r = { id, k: 'r', t, tx, ty, x: tx + 0.5, y: ty + 0.5, amt, max }; this.res.set(id, r); this.occ[ty * d.S.N + tx] = id; this.block[ty * d.S.N + tx] = 1; this.sea[ty * d.S.N + tx] = 1; if (t === 'meat') this.meat.add(r); }
    const w = this.S.players.findIndex((p) => p.wild); if (w < 0) this.addWild(); else this.wild = w; this.S.mode ||= 'conquest'; this.S.points ||= {}; for (const p of this.S.players) { p.heroLv ||= 1; p.xp ||= 0; }
    this.blds = d.blds; this.units = d.units; for (const b of this.blds) { this.ents.set(b.id, b); this.stamp(b, true); } for (const u of this.units) this.ents.set(u.id, u);
    this.vision();
  }

  // ---------- stats: base numbers with nation, doctrine and tech modifiers
  mods(p) { return [...NATIONS[p.nation].mods, ...p.doct.flatMap((d) => Object.values(DOCTRINES).flat().find((x) => x.id === d).mods), ...Object.keys(p.techs).flatMap((t) => TECHS[t].mods)]; }
  st(o, t) {
    const key = o + t; let s = this.cache[key]; if (s) return s;
    const p = this.S.players[o], d = UNITS[t] || BUILDINGS[t], isU = !!UNITS[t]; s = { ...d, bldgatk: 0, cost: { ...d.cost }, train: d.time };
    const tags = new Set(isU ? ['all', t, ...d.tags] : ['bldg', t]);
    if (isU && d.champ) tags.add('champ'); if (isU && (tags.has('inf') || tags.has('cav') || tags.has('ele'))) tags.add('melee');
    for (const [who, stat, op, v] of this.mods(p)) if (tags.has(who)) { if (stat === 'cost') for (const r in s.cost) s.cost[r] = Math.round(s.cost[r] * v); else if (stat in s) s[stat] = op === '*' ? s[stat] * v : s[stat] + v; }
    if (d.hero) { const l = p.heroLv - 1; s.hp *= 1 + 0.16 * l; s.atk += 2 * l; s.arm += l * 0.35; s.parm += l * 0.35; } if (d.hero && p.heroName) s.name = p.heroName; const nm = NATIONS[p.nation].names; if (nm && nm[t]) s.name = nm[t];
    s.hp = Math.round(s.hp); return (this.cache[key] = s);
  }
  eco(o) { const key = 'eco' + o; let e = this.cache[key]; if (e) return e; e = { f: 1, w: 1, s: 1, g: 1, field: 1, fish: 1, carry: 10, build: 1, research: 1, popmax: POPMAX }; for (const [who, stat, op, v] of this.mods(this.S.players[o])) if (who === 'eco') e[stat] = op === '*' ? e[stat] * v : e[stat] + v; return (this.cache[key] = e); }
  rankOf(o, t) { const p = this.S.players[o], d = UNITS[t]; if (!d) return 1; let r = 1; for (const tag in p.rank) if (d.tags.includes(tag) || (tag === 'champ' && d.champ)) r = Math.max(r, p.rank[tag]); return r; }
  recalc(o) { // after a tech or doctrine: refresh stats and scale current health
    const old = {}; for (const e of [...this.units, ...this.blds]) if (e.o === o) old[e.id] = this.st(o, e.t).hp;
    for (const k of Object.keys(this.cache)) if (k.startsWith(o) || k === 'eco' + o) delete this.cache[k];
    for (const e of [...this.units, ...this.blds]) if (e.o === o) e.hp *= this.st(o, e.t).hp / old[e.id];
  }

  // ---------- entities
  addRes(t, tx, ty, amt) { const id = this.S.next++, r = { id, k: 'r', t, tx, ty, x: tx + 0.5, y: ty + 0.5, amt, max: amt }; this.res.set(id, r); this.occ[ty * this.S.N + tx] = id; this.block[ty * this.S.N + tx] = 1; this.sea[ty * this.S.N + tx] = 1; if (t === 'meat') this.meat.add(r); return r; }
  takeRes(e) { this.res.delete(e.id); this.meat.delete(e); const i = e.ty * this.S.N + e.tx; this.occ[i] = 0; this.reset(i); this.resChanged.push(e); }
  addUnit(o, t, x, y) {
    [x, y] = this.freeNear(x, y, o, UNITS[t].naval);
    const u = { id: this.S.next++, k: 'u', t, o, x, y, px: x, py: y, dir: this.rand() * 6.28, hp: this.st(o, t).hp, ord: { k: 'idle' }, oq: [], path: null, tgt: 0, cd: 0, acd: 0, auto: true, hold: false, bf: [], carry: null, act: 0, in: 0, ax: x, ay: y }; if (UNITS[t].cargo) u.cargo = []; if (UNITS[t].wild) { u.hx = x; u.hy = y; }
    this.units.push(u); this.ents.set(u.id, u); return u;
  }
  addBuilding(o, t, tx, ty, done) {
    const d = BUILDINGS[t], b = { id: this.S.next++, k: 'b', t, o, tx, ty, s: d.s, x: tx + d.s / 2, y: ty + d.s / 2, hp: done ? this.st(o, t).hp : 1, done: !!done, prog: done ? 1 : 0, q: [], rally: null, cd: 0, hold: [], seen: false, worker: 0, born: this.S.t };
    this.blds.push(b); this.ents.set(b.id, b); this.stamp(b, true); if (done) this.finish(b, true);
    for (const u of this.units) if (!d.flat && !u.in && this.blocked(u.x, u.y, u.o, UNITS[u.t].naval)) { [u.x, u.y] = this.freeNear(u.x, u.y, u.o, UNITS[u.t].naval); u.path = null; }
    return b;
  }
  stamp(b, on) { // write or clear the footprint
    const d = BUILDINGS[b.t], N = this.S.N, team = this.S.players[b.o].team;
    for (let y = b.ty; y < b.ty + b.s; y++) for (let x = b.tx; x < b.tx + b.s; x++) { const i = y * N + x; this.occ[i] = on ? b.id : 0; if (on && !d.flat) { this.block[i] = d.gate ? 2 + team : 1; this.sea[i] = 1; } else this.reset(i); }
  }
  finish(b, quiet) { b.done = true; b.prog = 1; if (!quiet) { this.emit('built', b); if (b.t === 'monument') { b.hold0 = this.S.t; this.emit('monument', b); } } }
  emit(k, e, x) { if (this.ev.length < 600) this.ev.push({ k, id: e.id, t: e.t, o: e.o, x: e.x, y: e.y, ...x }); }
  blocked(x, y, o, nav) { const N = this.S.N, X = Math.floor(x), Y = Math.floor(y); if (X < 0 || Y < 0 || X >= N || Y >= N) return true; const b = (nav ? this.sea : this.block)[Y * N + X]; return b !== 0 && b !== 2 + (o >= 0 ? this.S.players[o].team : 99); }
  freeNear(x, y, o, nav) {
    if (!this.blocked(x, y, o, nav)) return [x, y]; let best = null, bd = 1e9;
    for (let r = 1; r < 14; r++) { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const X = Math.floor(x) + a + 0.5, Y = Math.floor(y) + b + 0.5, d = Math.hypot(X - x, Y - y); if (d < bd && !this.blocked(X, Y, o, nav)) { bd = d; best = [X, Y]; } } if (best) return best; }
    return [x, y];
  }
  foe(a, b) { return a !== b && this.S.players[a].team !== this.S.players[b].team; }
  rect(e) { return e.k === 'u' ? [e.x, e.y, e.x, e.y] : e.k === 'b' ? [e.tx, e.ty, e.tx + e.s, e.ty + e.s] : [e.tx, e.ty, e.tx + 1, e.ty + 1]; }
  dist(u, e) { return e.k === 'u' ? Math.hypot(u.x - e.x, u.y - e.y) - UNITS[e.t].r : rectDist(u.x, u.y, this.rect(e)); }
  get(id) { return this.ents.get(id) || this.res.get(id); }
  near(x, y, r, fn) { const a = Math.floor((x - r) / HC), b = Math.floor((x + r) / HC), c = Math.floor((y - r) / HC), d = Math.floor((y + r) / HC); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const L = this.hash.get(j * 64 + i); if (L) for (const u of L) if (u.hp > 0 && (u.x - x) ** 2 + (u.y - y) ** 2 <= r * r) fn(u); } }

  // ---------- money
  can(p, c) { return RES.every((r) => p.res[r] >= (c[r] || 0)); }
  pay(p, c, k = -1) { for (const r in c) p.res[r] += c[r] * k; }
  popOf(p) { let used = 0, cap = 0; for (const u of this.units) if (u.o === p.id) used++; for (const b of this.blds) if (b.o === p.id) { if (b.done) cap += BUILDINGS[b.t].pop; } p.pop = used; p.cap = Math.min(cap, this.eco(p.id).popmax); }
  has(o, t) { return this.blds.some((b) => b.o === o && b.t === t && b.done); }
  techCost(o, id) { return TECHS[id].cost; }
  // why something is not available ('' = available)
  why(o, kind, id) {
    const p = this.S.players[o];
    if (kind === 'age') { const a = AGES[p.age + 1]; if (!a) return 'Highest age reached'; const n = a.need.filter((t) => this.has(o, t)).length; if (n < 2) return `Needs two of: ${a.need.map((t) => BUILDINGS[t].name).join(', ')}`; return this.can(p, a.cost) ? '' : 'Not enough resources'; }
    if (kind === 'u' && UNITS[id].hero && (this.units.some((u) => u.o === o && u.t === id) || this.blds.some((b) => b.o === o && b.q.some((q) => q.id === id)))) return 'Your hero is already here';
    const d = kind === 'u' ? UNITS[id] : kind === 't' ? TECHS[id] : BUILDINGS[id];
    if (d.age > p.age) return `Needs the ${AGES[d.age].name}`;
    if (kind === 't') { if (p.techs[id]) return 'Done'; if (d.req && !p.techs[d.req]) return `Needs ${TECHS[d.req].name}`; if (this.blds.some((b) => b.o === o && b.q.some((q) => q.k === 't' && q.id === id))) return 'In progress'; return this.can(p, d.cost) ? '' : 'Not enough resources'; }
    return this.can(p, this.st(o, id).cost) ? '' : 'Not enough resources';
  }
  trains(o, t) { const n = this.S.players[o].nation; return Object.keys(UNITS).filter((u) => UNITS[u].at === t && (!UNITS[u].nation || UNITS[u].nation === n)); }
  researches(o, t) { const p = this.S.players[o]; return Object.keys(TECHS).filter((k) => { const d = TECHS[k]; return d.at === t && (!d.nation || d.nation === p.nation) && !p.techs[k] && (!d.req || p.techs[d.req]); }); }

  canPlace(o, t, tx, ty) {
    if (BUILDINGS[t].water) return this.canDock(tx, ty, BUILDINGS[t].s, this.S.players[o].human);
    const d = BUILDINGS[t], N = this.S.N, human = this.S.players[o].human;
    for (let y = ty; y < ty + d.s; y++) for (let x = tx; x < tx + d.s; x++) {
      if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return false; const i = y * N + x, tr = this.terr[i];
      if (tr !== T.GROUND && tr !== T.EARTH) return false; if (human && !this.explored[i]) return false;
      if (this.occ[i]) { const e = this.get(this.occ[i]); if (!(d.gate && e && e.o === o && (e.t === 'wall' || e.t === 'palisade'))) return false; }
      if (this.S.sites.some((s) => Math.hypot(s.x - x - 0.5, s.y - y - 0.5) < 2.2)) return false;
    }
    let bad = false; if (!d.flat) this.near(tx + d.s / 2, ty + d.s / 2, d.s, (u) => { if (this.foe(o, u.o) && !u.in && rectDist(u.x, u.y, [tx, ty, tx + d.s, ty + d.s]) < 0.2) bad = true; });
    return !bad;
  }

  canDock(tx, ty, s, human) { // open water that touches walkable shore
    const N = this.S.N; if (tx < 1 || ty < 1 || tx + s >= N - 1 || ty + s >= N - 1) return false; let shore = 0;
    for (let y = ty - 1; y <= ty + s; y++) for (let x = tx - 1; x <= tx + s; x++) { const i = y * N + x, inX = x >= tx && x < tx + s, inY = y >= ty && y < ty + s; if (inX && inY) { if (this.terr[i] !== T.WATER || this.occ[i] || (human && !this.explored[i])) return false; } else if ((inX || inY) && this.block[i] === 0) shore++; }
    return shore > 0;
  }
  // nearest pair of a free land tile and a free water tile that touch
  shore(x, y, rad, comp, sc) { const N = this.S.N; let best = null, bd = 1e9; for (let b = -rad; b <= rad; b++) for (let a = -rad; a <= rad; a++) { const X = Math.floor(x) + a, Y = Math.floor(y) + b; if (X < 2 || Y < 2 || X >= N - 2 || Y >= N - 2) continue; const i = Y * N + X, d = a * a + b * b; if (d >= bd || this.block[i] || (comp && this.comp[i] !== comp) || +!this.block[i - 1] + !this.block[i + 1] + !this.block[i - N] + !this.block[i + N] < 2) continue; for (const j of [i - 1, i + 1, i - N, i + N]) if (!this.sea[j] && (!sc || this.scomp[j] === sc)) { bd = d; best = { land: [X + 0.5, Y + 0.5], sea: [(j % N) + 0.5, Math.floor(j / N) + 0.5], sc: this.scomp[j] }; break; } } return best; }

  // ---------- commands. The player and the AI use exactly the same ones.
  cmd(o, c) {
    const p = this.S.players[o]; if (!p.alive || this.S.over) return false;
    const own = (c.ids || []).map((i) => this.ents.get(i)).filter((e) => e && e.o === o && e.hp > 0), us = own.filter((e) => e.k === 'u' && !e.in), b = this.ents.get(c.b);
    const give = (u, ord) => { if (c.queue && u.ord.k !== 'idle') u.oq.push(ord); else { u.oq = []; this.start(u, ord); } };
    switch (c.k) {
      case 'move': case 'amove': case 'patrol': {
        const spots = this.formation(us, c.x, c.y, c.form), pace = us.length > 1 && (c.form === 'line' || c.form === 'wedge') ? Math.min(...us.map((u) => this.st(o, u.t).spd)) : 0; us.forEach((u, i) => { const q = { k: c.k, x: spots[i][0], y: spots[i][1] }; if (pace) q.pace = pace; if (c.k === 'patrol') { q.x0 = u.x; q.y0 = u.y; } give(u, q); }); return us.length > 0;
      }
      case 'attack': { const e = this.ents.get(c.id); if (!e) return false; for (const u of us) if (UNITS[u.t].heal) give(u, { k: 'move', ...this.xy(u) }); else give(u, { k: 'attack', id: c.id }); return true; }
      case 'gather': { const e = this.get(c.id); if (!e) return false; us.forEach((u, i) => { if (u.t === 'fisher' ? e.t !== 'fish' : u.t !== 'villager' || e.t === 'fish') return; if (e.k === 'u') { if (UNITS[e.t].prey) give(u, { k: 'hunt', id: e.id }); } else if (e.k === 'r') { const r = i ? this.findRes(e.t, e.x, e.y, 5, u) || e : e; give(u, { k: 'gather', id: r.id, t: e.t }); } else if (e.t === 'field' && e.o === o) give(u, { k: 'gather', id: e.id, t: 'field' }); }); return true; }
      case 'work': { for (const u of us) if (u.t === 'villager') give(u, { k: 'build', id: c.id }); return true; }
      case 'drop': { for (const u of us) if (u.carry) give(u, { k: 'drop', id: c.id }); return true; }
      case 'garrison': { for (const u of us) if (!['siege', 'ele', 'ship'].some((t) => UNITS[u.t].tags.includes(t))) give(u, { k: 'garrison', id: c.id }); return true; }
      case 'board': { const f = this.ents.get(c.id); if (!f || !f.cargo || f.o !== o) return false; for (const u of us) if (!UNITS[u.t].naval) give(u, { k: 'board', id: f.id }); return true; }
      case 'land': { for (const u of us) if (u.cargo) give(u, { k: 'land', x: c.x, y: c.y }); return true; }
      case 'tribute': { const q = this.S.players[c.to]; if (!q || !q.alive || q === p || this.foe(o, c.to) || p.res[c.r] < c.n || !(c.n > 0)) return false; p.res[c.r] -= c.n; q.res[c.r] += c.n; this.emit('tribute', { id: 0, t: c.r, o, x: 0, y: 0 }, { to: c.to, n: c.n }); return true; }
      case 'ask': { const q = this.S.players[c.to]; if (!q || !q.ai || !q.alive || this.foe(o, c.to)) return false; q.ai.ask = { what: c.what, r: c.r, x: c.x, y: c.y, from: o, t: this.S.t }; return true; }
      case 'stop': for (const u of us) { u.oq = []; this.start(u, { k: 'idle' }); } return true;
      case 'stance': for (const u of us) u.hold = c.hold; return true;
      case 'auto': for (const u of us) u.auto = c.on; return true;
      case 'ability': { let n = 0; for (const u of us) if (UNITS[u.t].ability === c.ab && this.cast(u, c.x != null ? c : null)) { n++; if (c.one) break; } return n > 0; }
      case 'delete': if (this.S.mode === 'leader' && own.some((e) => UNITS[e.t]?.hero)) return false; for (const e of own) this.kill(e, null); return true;
      case 'build': {
        const tiles = c.tiles || [[c.x, c.y]], made = [], cost = this.st(o, c.t).cost;
        if (BUILDINGS[c.t].age > p.age) return false;
        for (const [x, y] of tiles) { if (!this.canPlace(o, c.t, x, y) || !this.can(p, cost)) continue; const old = this.ents.get(this.occ[y * this.S.N + x]); if (old) this.remove(old); this.pay(p, cost); made.push(this.addBuilding(o, c.t, x, y).id); }
        if (!made.length) return false;
        for (const u of us) if (u.t === 'villager') { made.forEach((id, i) => { const ord = { k: 'build', id }; if (i || (c.queue && u.ord.k !== 'idle')) u.oq.push(ord); else { u.oq = []; this.start(u, ord); } }); }
        return made[0];
      }
      case 'train': { if (!b || b.o !== o || !b.done || b.q.length >= 10 || UNITS[c.t].at !== b.t || (UNITS[c.t].nation && UNITS[c.t].nation !== p.nation) || this.why(o, 'u', c.t)) return false; const cost = { ...this.st(o, c.t).cost }; this.pay(p, cost); b.q.push({ k: 'u', id: c.t, p: 0, cost }); return true; }
      case 'research': { if (!b || b.o !== o || !b.done || b.q.length >= 10 || TECHS[c.t].at !== b.t || this.why(o, 't', c.t)) return false; this.pay(p, TECHS[c.t].cost); b.q.push({ k: 't', id: c.t, p: 0, cost: TECHS[c.t].cost }); return true; }
      case 'age': { if (!b || b.t !== 'hall' || b.o !== o || !b.done || this.why(o, 'age') || this.aging(o)) return false; const a = AGES[p.age + 1]; this.pay(p, a.cost); b.q.unshift({ k: 'age', id: c.d, p: 0, cost: a.cost }); return true; }
      case 'cancel': { if (!b || b.o !== o || !b.q[c.i]) return false; this.pay(p, b.q[c.i].cost, 1); b.q.splice(c.i, 1); return true; }
      case 'rally': for (const e of own) if (e.k === 'b') e.rally = { x: c.x, y: c.y, id: c.id || 0 }; return true;
      case 'unload': for (const e of own) if (e.k === 'b') this.unload(e); return true;
      case 'bell': { // villagers run for shelter, or go back to work
        const on = !p.bell; p.bell = on;
        if (on) { const room = this.blds.filter((h) => h.o === o && h.done && BUILDINGS[h.t].hold).map((h) => ({ h, n: BUILDINGS[h.t].hold - h.hold.length }));
          for (const u of this.units) if (u.o === o && u.t === 'villager' && !u.in) { const r = room.filter((q) => q.n > 0).sort((m, n) => this.dist(u, m.h) - this.dist(u, n.h))[0]; if (!r) break; r.n--; u.was = u.ord.k === 'idle' ? null : { ...u.ord }; u.oq = []; this.start(u, { k: 'garrison', id: r.h.id }); }
        } else { for (const h of this.blds) if (h.o === o && h.hold.length) this.unload(h, 'villager'); for (const u of this.units) if (u.o === o && u.t === 'villager') { if (u.was) this.start(u, u.was); else if (u.ord.k === 'garrison') this.start(u, { k: 'idle' }); u.was = null; } }
        return true; }
      case 'trade': { if (!this.has(o, 'market')) return false; const pr = p.price[c.r], fee = 0.25;
        if (c.buy) { const cost = Math.round(pr * (1 + fee)); if (p.res.g < cost) return false; p.res.g -= cost; p.res[c.r] += 100; p.price[c.r] = Math.min(400, pr + 4); }
        else { if (p.res[c.r] < 100) return false; p.res[c.r] -= 100; p.res.g += Math.round(pr * (1 - fee)); p.price[c.r] = Math.max(25, pr - 4); } return true; }
      case 'resign': this.defeat(p); return true;
    }
    return false;
  }
  xy(e) { return { x: e.x, y: e.y }; }
  aging(o) { return this.blds.some((b) => b.o === o && b.q.some((q) => q.k === 'age')); }
  formation(us, x, y, form = 'box') {
    if (us.length === 1) return [this.freeNear(x, y, us[0].o, UNITS[us[0].t].naval)]; if (!us.length) return [];
    let cx = 0, cy = 0; for (const u of us) { cx += u.x / us.length; cy += u.y / us.length; }
    const a = Math.atan2(y - cy, x - cx), big = us.some((u) => UNITS[u.t].naval), w = form === 'line' ? Math.max(4, Math.ceil(us.length / 2)) : Math.ceil(Math.sqrt(us.length * 1.8)), gap = (form === 'loose' ? 1.9 : 0.95) * (big ? 1.7 : 1), order = us.map((u, i) => [UNITS[u.t].rng + (UNITS[u.t].heal ? 20 : 0), i]).sort((m, n) => m[0] - n[0]), out = [];
    order.forEach(([, i], k) => { let row = Math.floor(k / w), col = (k % w) - (Math.min(w, us.length - row * w) - 1) / 2; if (form === 'wedge') { row = Math.floor(Math.sqrt(k)); col = k - row * row - row; } const bx = -row * gap, by = col * gap; out[i] = this.freeNear(x + bx * Math.cos(a) - by * Math.sin(a), y + bx * Math.sin(a) + by * Math.cos(a), us[i].o, UNITS[us[i].t].naval); });
    return out;
  }
  start(u, ord) {
    if (u.ord.k === 'gather' && u.ord.t === 'field') { const f = this.ents.get(u.ord.id); if (f && f.worker === u.id) f.worker = 0; }
    if (ord.k === 'gather' && ord.t === 'field') { // one farmer per field: if it is gone or taken, find another
      let f = this.ents.get(ord.id); const w = f && f.worker !== u.id && this.ents.get(f.worker);
      if (!f || (w && w.ord.k === 'gather' && w.ord.id === f.id)) f = this.freeField(u);
      if (f) { f.worker = u.id; ord = { ...ord, id: f.id }; } else ord = { k: 'idle' };
    }
    u.ord = ord; u.path = null; u.tgt = 0; u.act = 0; u.ret = false; u.fail = 0; u.ax = ord.x ?? u.x; u.ay = ord.y ?? u.y;
  }
  next(u) { const o = u.oq.shift() || { k: 'idle' }; this.start(u, o); }
  unload(b, only) { const keep = []; for (const id of b.hold) { const u = this.ents.get(id); if (!u) continue; if (only && u.t !== only) { keep.push(id); continue; } u.in = 0; [u.x, u.y] = this.freeNear(b.x + (this.rand() - 0.5) * (b.s + 1), b.ty + b.s + 0.5, u.o); u.px = u.x; u.py = u.y; this.start(u, { k: 'idle' }); } b.hold = keep; }
  freeField(u) { let best = null, bd = 18; for (const b of this.blds) if (b.t === 'field' && b.o === u.o && b.done) { const w = this.ents.get(b.worker); if (w && w.ord.k === 'gather' && w.ord.id === b.id && w !== u) continue; const d = Math.hypot(b.x - u.x, b.y - u.y); if (d < bd) { bd = d; best = b; } } return best; }
  findRes(t, x, y, rad, u) {
    const N = this.S.N, X = Math.floor(x), Y = Math.floor(y);
    for (let r = 0, bd = 1e9, best = null; r <= rad; r++) {
      for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) { continue; } const i = X + a, j = Y + b, G = t === 'fish' ? this.sea : this.block; if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) continue; const e = this.res.get(this.occ[j * N + i]); if (!e || e.t !== t) continue;
        const k = j * N + i; if (G[k - 1] === 1 && G[k + 1] === 1 && G[k - N] === 1 && G[k + N] === 1) continue;
        if (u && u.skip === e.id) continue; const d = Math.hypot(a, b); if (d < bd) { bd = d; best = e; } }
      if (best && r >= bd) return best; if (r === rad) return best;
    }
    return null;
  }
  dropFor(u, r) { let best = null, bd = 1e9; for (const b of this.blds) if (b.o === u.o && b.done && BUILDINGS[b.t].drop.includes(r) && (b.t === 'dock') === !!UNITS[u.t].naval) { const d = this.dist(u, b); if (d < bd) { bd = d; best = b; } } return best; }

  // ---------- the clock
  step() {
    const S = this.S; if (S.over) return; S.tick++; S.t += DT; this.pathBudget = 14; if (S.tick % 50 === 1 || this.resN === undefined) this.relabel();
    for (const u of this.units) { u.px = u.x; u.py = u.y; }
    this.hash.clear(); for (const u of this.units) if (!u.in) { const k = Math.floor(u.y / HC) * 64 + Math.floor(u.x / HC); let L = this.hash.get(k); if (!L) this.hash.set(k, (L = [])); L.push(u); }
    for (const u of this.units) if (u.hp > 0) this.unit(u);
    this.separate();
    for (const b of this.blds) if (b.hp > 0) this.building(b);
    this.projectiles(); this.zones();
    this.units = this.units.filter((u) => u.hp > 0); this.blds = this.blds.filter((b) => b.hp > 0);
    if (S.tick % 5 === 0) { this.sites(0.5); for (const p of S.players) this.popOf(p); this.modeTick(0.5); this.victory(); }
    if (S.tick % 3 === 0) this.vision();
    if (S.tick % 100 === 0) for (const p of S.players) p.hist.push(this.score(p));
    for (const p of S.players) if (p.ai && p.alive && S.tick % Math.round(DIFFICULTY[p.diff].think * 10) === p.id) aiThink(this, p);
  }
  score(p) { let a = 0; for (const u of this.units) if (u.o === p.id) { const c = UNITS[u.t].cost; for (const r in c) a += c[r]; } for (const b of this.blds) if (b.o === p.id && b.done) { const c = BUILDINGS[b.t].cost; for (const r in c) a += c[r] * 0.5; } return Math.round(a + Object.keys(p.techs).length * 60 + p.age * 200); }

  bf(u, k) { let v = 1; for (const b of u.bf) if (b[k] != null) v *= b[k]; return v; }
  add(u, k) { let v = 0; for (const b of u.bf) if (b[k] != null) v += b[k]; return v; }

  unit(u) {
    const t = this.S.t, d = this.st(u.o, u.t);
    if (u.bf.length) u.bf = u.bf.filter((b) => b.until > t);
    if (u.cd > 0) u.cd -= DT; if (u.acd > 0) u.acd -= DT; if (u.act > 0) u.act -= DT;
    if (u.dot) { u.hp -= u.dot.dps * DT; if (t > u.dot.until) u.dot = null; if (u.hp <= 0) return this.kill(u, u.dot ? u.dot.o : null); }
    if (u.in) { u.hp = Math.min(d.hp, u.hp + 1.2 * DT); return; }
    if (u.stun > t) return;
    const tr = this.add(u, 'trample'); if (tr && this.S.tick % 5 === 0) this.near(u.x, u.y, 1.5, (e) => { if (this.foe(u.o, e.o)) this.hurt(e, tr, 'm', u); });
    if (d.hero && this.S.t - (u.hit ?? -9) > 6) u.hp = Math.min(d.hp, u.hp + 2 * DT);
    if (d.wild) return this.beast(u, d);
    const o = u.ord, slot = (this.S.tick + u.id) % 5 === 0;
    switch (o.k) {
      case 'idle': case 'amove': case 'patrol': {
        if (d.heal) { if (this.heal(u, d)) return; }
        else if (d.atk && u.t !== 'villager') {
          let e = this.valid(u, u.tgt); if (e && (o.k === 'idle' || u.hold) && Math.hypot(e.x - u.ax, e.y - u.ay) > (u.hold ? d.rng + 1.2 : 11) && o.k === 'idle') e = null; if (e && e.k === 'u' && !!d.naval !== !!UNITS[e.t].naval && this.dist(u, e) > d.rng + d.r + 0.3) { e = null; u.path = null; } if (!e) u.tgt = 0; // never chase ships along the shore
          if (slot && (!e || e.k === 'b')) { const n = this.scan(u, d, o.k !== 'idle'); if (n) { e = n; if (u.tgt !== n.id) { u.tgt = n.id; u.path = null; } } }
          if (e) { u.back = true; return this.engage(u, e, d, u.hold); }
        }
        if (u.back) { u.back = false; u.path = null; }
        if (o.k === 'patrol') { if (this.walk(u, o.x, o.y, d)) { if (u.oq.length) this.next(u); else this.start(u, { k: 'patrol', x: o.x0, y: o.y0, x0: o.x, y0: o.y }); } }
        else if (o.k === 'amove') { if (this.walk(u, o.x, o.y, d)) this.next(u); }
        else if (Math.hypot(u.x - u.ax, u.y - u.ay) > 1.6 && u.t !== 'villager' && !u.hold) this.walk(u, u.ax, u.ay, d);
        else if (u.oq.length) this.next(u); return;
      }
      case 'move': if (this.walk(u, o.x, o.y, d)) this.next(u); return;
      case 'attack': { const e = this.valid(u, o.id); if (!e || !d.atk) { const h = { x: u.x, y: u.y }; this.next(u); if (u.ord.k === 'idle') { u.ax = h.x; u.ay = h.y; } return; } return this.engage(u, e, d, false); }
      case 'gather': return this.gather(u, d);
      case 'hunt': { const e = this.ents.get(o.id); if (!e || e.hp <= 0) { const m = [...this.meat].filter((r) => Math.hypot(r.x - u.x, r.y - u.y) < 9).sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0]; if (m) return this.start(u, { k: 'gather', id: m.id, t: 'meat' }); const p = this.prey(u, 14); return p ? this.start(u, { k: 'hunt', id: p.id }) : this.next(u); }
        const D = Math.hypot(e.x - u.x, e.y - u.y); if (D > 4.4) { this.goTo(u, e, { ...d, rng: 3.8 }, true); if (u.fail > 4) this.next(u); return; } u.path = null; u.moving = false; u.dir = Math.atan2(e.x - u.x, e.y - u.y); if (u.cd <= 0) { u.cd = 1.7; u.act = 0.5; u.actn = (u.actn || 0) + 1; this.S.proj.push(this.shot('javelin', u, e, 8, d)); this.emit('shoot', u, { p: 'javelin' }); } return; }
      case 'board': { const f = this.ents.get(o.id); if (!f || f.cargo.length >= UNITS[f.t].cargo) return this.next(u); if (Math.hypot(f.x - u.x, f.y - u.y) < 3.2) { u.oq = []; this.start(u, { k: 'idle' }); u.in = f.id; f.cargo.push(u.id); this.emit('board', u); return; } if ((this.S.tick + u.id) % 15 === 0 && (!o.at || Math.hypot(f.x - o.fx, f.y - o.fy) > 1.5)) { const q = this.shore(f.x, f.y, 5, this.compAt(u.x, u.y)); o.at = q ? q.land : null; o.fx = f.x; o.fy = f.y; u.path = null; }
        if (!o.at) { if (f.ord.k === 'idle' && (this.S.tick + u.id) % 15 === 0) { const q = this.shore(f.x, f.y, 14, this.compAt(u.x, u.y), this.scomp[Math.floor(f.y) * this.S.N + Math.floor(f.x)]) || this.shore(u.x, u.y, 14, this.compAt(u.x, u.y), this.scomp[Math.floor(f.y) * this.S.N + Math.floor(f.x)]); if (q) this.start(f, { k: 'move', x: q.sea[0], y: q.sea[1] }); } return; }
        this.walk(u, o.at[0], o.at[1], d); return; }
      case 'land': { if (!u.cargo) return this.next(u); if (!o.sx) [o.sx, o.sy] = this.freeNear(o.x, o.y, u.o, true); if (!this.walk(u, o.sx, o.sy, d)) return; if (Math.hypot(o.sx - u.x, o.sy - u.y) > 3) return this.next(u); const near = Math.hypot(o.x - u.x, o.y - u.y) < 7, c = near && !this.blocked(o.x, o.y, u.o) ? [o.x, o.y] : this.shore(u.x, u.y, 3)?.land; if (c) { for (const id of u.cargo) { const v = this.ents.get(id); if (!v) continue; v.in = 0; [v.x, v.y] = this.freeNear(c[0] + (this.rand() - 0.5) * 3, c[1] + (this.rand() - 0.5) * 3, u.o); if (this.compAt(v.x, v.y) !== this.compAt(c[0], c[1])) [v.x, v.y] = c; v.px = v.x; v.py = v.y; this.start(v, { k: 'idle' }); } if (u.cargo.length) this.emit('landed', u); u.cargo = []; } return this.next(u); }
      case 'drop': { const b = this.ents.get(o.id); if (!b || !u.carry) return this.next(u); if (this.goTo(u, b, d)) { this.deposit(u); this.next(u); } return; }
      case 'build': return this.construct(u, d);
      case 'garrison': { const b = this.ents.get(o.id); if (!b || !b.done || b.hold.length >= (BUILDINGS[b.t].hold || 0)) return this.next(u); if (this.goTo(u, b, d)) { if (u.carry && BUILDINGS[b.t].drop.includes(RES_KIND[u.carry.t])) this.deposit(u); u.oq = []; const w = u.was; this.start(u, { k: 'idle' }); u.was = w; u.in = b.id; u.x = b.x; u.y = b.y; b.hold.push(u.id); } return; }
    }
  }
  prey(u, r) { let b = null, bd = r; for (const e of this.units) if (UNITS[e.t].prey && e.hp > 0) { const D = Math.hypot(e.x - u.x, e.y - u.y); if (D < bd && this.compAt(e.x, e.y) === this.compAt(u.x, u.y)) { bd = D; b = e; } } return b; }
  beast(u, d) {
    const far = Math.hypot(u.x - u.hx, u.y - u.hy), roam = (x, y) => { [x, y] = this.freeNear(x, y, u.o); if (this.compAt(x, y) === this.compAt(u.x, u.y)) this.start(u, { k: 'move', x, y }); };
    if (!d.prey) { let e = this.valid(u, u.tgt); if (e && (e.k !== 'u' || far > 13 || UNITS[e.t].naval)) e = null; if (!e && (this.S.tick + u.id) % 7 === 0 && far < 9) { let bd = d.los; this.near(u.x, u.y, d.los, (v) => { if (v.o === u.o || UNITS[v.t].naval) return; const D = Math.hypot(v.x - u.x, v.y - u.y); if (D < bd) { bd = D; e = v; } }); } u.tgt = e ? e.id : 0; if (e) { if (u.ord.k !== 'idle') this.start(u, { k: 'idle' }); u.tgt = e.id; return this.engage(u, e, d, false); } }
    if (u.ord.k === 'move') { if (this.walk(u, u.ord.x, u.ord.y, { ...d, spd: this.S.t - (u.hit ?? -9) < 3 ? d.spd : d.spd * 0.4 })) this.next(u); }
    else if (this.rand() < 0.006) roam(u.hx + (this.rand() - 0.5) * 7, u.hy + (this.rand() - 0.5) * 7);
  }
  valid(u, id) { const e = id && this.ents.get(id); return e && e.hp > 0 && !e.in && this.foe(u.o, e.o) ? e : null; }
  scan(u, d, blds) {
    let best = null, bs = 1e9; const r = Math.max(u.hold ? d.rng + 0.8 : d.los, d.rng + 0.5);
    this.near(u.x, u.y, r, (e) => { if (!this.foe(u.o, e.o) || UNITS[e.t].prey) return; if (!!d.naval !== !!UNITS[e.t].naval && Math.hypot(e.x - u.x, e.y - u.y) > d.rng + d.r + UNITS[e.t].r + 0.3) return; const D = Math.hypot(e.x - u.x, e.y - u.y); if (d.minr && D < d.minr) return; let s = D; for (const t of UNITS[e.t].tags) if (d.bonus[t]) s -= 1.5; if (e.t === 'villager') s += 1.5; if (d.bonus.bldg > 30 && u.t === 'ram') return; if (s < bs) { bs = s; best = e; } });
    if (!best && (blds || BUILDINGS)) { const rr = blds ? d.los + 1 : d.rng + 1; if (blds) for (const b of this.blds) if (b.hp > 0 && this.foe(u.o, b.o)) { let D = this.dist(u, b); if (D > rr || (d.naval && D > d.rng + d.r + 1 && b.t !== 'dock')) continue; if (BUILDINGS[b.t].wall || b.t === 'field') D += 8; if (BUILDINGS[b.t].atk) D -= 1; if (D < bs) { bs = D; best = b; } } }
    return best;
  }
  engage(u, e, d, hold) {
    const D = this.dist(u, e), reach = d.rng + d.r;
    if (d.ability && u.auto && u.acd <= 0) this.autocast(u, e, d, D);
    if (D <= reach && !(d.minr && D < d.minr - 0.5)) { u.path = null; u.moving = false; u.dir = Math.atan2(e.x - u.x, e.y - u.y); if (u.cd <= 0) { u.cd = d.rof * this.bf(u, 'rof'); u.act = Math.min(0.5, d.rof * 0.6); u.actn = (u.actn || 0) + 1; this.strike(u, e, d); } return; }
    if (hold || this.bf(u, 'spd') === 0) { u.moving = false; return; }
    this.goTo(u, e, d, true);
    // walled off: chew through whatever is in the way
    if (u.fail >= 2) { u.fail = 0; let b = null, bd = 5; for (const w of this.blds) if (w.hp > 0 && w !== e && this.foe(u.o, w.o) && w.t !== 'field') { const q = this.dist(u, w); if (q < bd) { bd = q; b = w; } } if (b) { u.path = null; if (u.ord.k === 'attack') { u.oq.unshift({ ...u.ord }); this.start(u, { k: 'attack', id: b.id }); } else u.tgt = b.id; } else if (u.ord.k !== 'attack') { u.tgt = 0; } else if ((u.giveup = (u.giveup || 0) + 1) > 4) { u.giveup = 0; this.next(u); } }
  }
  strike(u, e, d) {
    const atk = d.atk * this.bf(u, 'atk');
    if (d.proj) { this.S.proj.push(this.shot(d.proj, u, e, atk, d)); this.emit('shoot', u, { p: d.proj }); }
    else { this.emit('hit', u, { x: e.x, y: e.y, b: e.k === 'b', w: d.dmg }); this.hurt(e, atk + this.bonus(d, e), d.dmg, u); if (d.splash) this.near(u.x + Math.sin(u.dir) * 1.1, u.y + Math.cos(u.dir) * 1.1, d.splash + 0.5, (v) => { if (v !== e && this.foe(u.o, v.o)) this.hurt(v, atk * 0.6, 'm', u); }); }
  }
  bonus(d, e) { let b = 0; if (e.k === 'b') return (d.bonus.bldg || 0) + (d.bldgatk || 0); for (const t of UNITS[e.t].tags) b = Math.max(b, d.bonus[t] || 0); return b; }
  shot(kind, from, e, atk, d) { const D = Math.hypot(e.x - from.x, e.y - from.y), sp = { stone: 7, pot: 7, rocket: 10 }[kind] || 13; return { kind, x0: from.x, y0: from.y, h0: from.k === 'b' ? (from.t === 'hall' ? 2 : 3) : 0.6, x1: e.x, y1: e.y, t: 0, dur: Math.max(0.15, D / sp), id: e.id, atk, o: from.o, src: from.id, type: from.t, arc: kind === 'stone' ? 0.3 : kind === 'pot' ? 0.28 : 0.1 }; }
  projectiles() {
    const S = this.S;
    for (const p of S.proj) {
      p.t += DT; if (p.t < p.dur) continue; p.end = true;
      const d = this.st(p.o, p.type), src = this.ents.get(p.src) || { o: p.o, id: 0 };
      if (d.splash || p.area) { const r = p.area || d.splash; this.emit('blast', { x: p.x1, y: p.y1, o: p.o }, { p: p.kind });
        this.near(p.x1, p.y1, r + 0.3, (e) => { if (this.foe(p.o, e.o)) this.hurt(e, p.atk + this.bonus(d, e), d.dmg, src); });
        for (const b of this.blds) if (b.hp > 0 && this.foe(p.o, b.o) && rectDist(p.x1, p.y1, this.rect(b)) < r * 0.5) this.hurt(b, p.atk + this.bonus(d, b), d.dmg, src);
      } else { const e = this.ents.get(p.id); if (e && e.hp > 0 && !e.in && (e.k === 'b' || Math.hypot(e.x - p.x1, e.y - p.y1) < 1.1)) { this.hurt(e, p.atk + this.bonus({ bonus: d.bonus || {}, bldgatk: 0 }, e), 'p', src); if (d.poison && e.k === 'u') e.dot = { dps: d.poison, until: S.t + 5, o: p.o }; this.emit('thud', e); } }
    }
    S.proj = S.proj.filter((p) => !p.end);
  }
  hurt(e, amt, type, src) {
    if (e.hp <= 0 || e.in) return; const d = this.st(e.o, e.t);
    if (e.k === 'u') {
      if (this.add(e, 'dodge') > this.rand()) return this.emit('dodge', e);
      const extra = this.add(e, 'armor'); if (type === 'm') amt -= d.arm + extra; else if (type === 'p') amt -= d.parm + extra;
      amt = Math.max(1, amt);
      const sh = e.bf.find((b) => b.shield > 0); if (sh) { const a = Math.min(sh.shield, amt); sh.shield -= a; amt -= a; }
      const rf = this.add(e, 'reflect'); if (rf && type === 'm' && src.k === 'u') src.hp -= amt * rf;
    } else { amt = type === 'p' ? Math.max(0.4, amt - d.parm) * 0.5 : Math.max(1, amt - d.arm); }
    e.hp -= amt; e.hit = this.S.t; if (e.k === 'u' && UNITS[e.t].prey && src && src.x != null) { const a = Math.atan2(e.y - src.y, e.x - src.x), [x, y] = this.freeNear(e.x + Math.cos(a) * 4, e.y + Math.sin(a) * 4, e.o); this.start(e, { k: 'move', x, y }); }
    const p = this.S.players[e.o]; if (src && src.id && this.foe(src.o, e.o)) { if (!p.alert || this.S.t - p.alert.t > 1) { if (e.k === 'b' || e.t === 'villager') p.alert = { x: e.x, y: e.y, t: this.S.t, by: src.id }; if (!p.warned || this.S.t - p.warned > 14) { p.warned = this.S.t; this.emit('attacked', e); } } }
    if (e.hp <= 0) return this.kill(e, src ? src.o : null);
    if (e.k === 'u' && src && src.id && !e.tgt && e.ord.k === 'idle' && !UNITS[e.t].prey && this.valid(e, src.id)) { if (e.t === 'villager') { if (src.k === 'u') { const a = Math.atan2(e.y - src.y, e.x - src.x); this.start(e, { k: 'move', x: e.x + Math.cos(a) * 5, y: e.y + Math.sin(a) * 5 }); } } else if (!e.hold) { e.tgt = src.id; } }
  }
  kill(e, by) {
    e.hp = 0; const p = this.S.players[e.o]; this.ents.delete(e.id); p.stat.lost++;
    if (e.t === 'deer') { const [x, y] = this.freeNear(e.x, e.y, -1); this.addRes('meat', Math.floor(x), Math.floor(y), 130); }
    if (e.cargo) for (const id of e.cargo) { const v = this.ents.get(id); if (v) { v.in = 0; v.x = e.x; v.y = e.y; this.kill(v, by); } }
    if (e.k === 'u' && by != null && by !== e.o) for (const h of this.units) if (UNITS[h.t].hero && h.hp > 0 && h.o === by && Math.hypot(h.x - e.x, h.y - e.y) < 9) this.gain(h, UNITS[e.t].hero ? 60 : 5 + Object.values(UNITS[e.t].cost).reduce((a, b) => a + b, 0) / 14);
    if (by != null && by !== e.o) { const q = this.S.players[by]; if (e.k === 'b') q.stat.razed++; else q.stat.killed++; }
    if (e.k === 'b') { this.unload(e); this.stamp(e, false); for (const q of e.q) this.pay(p, q.cost, 1); }
    else if (e.ord.k === 'gather' && e.ord.t === 'field') { const f = this.ents.get(e.ord.id); if (f && f.worker === e.id) f.worker = 0; }
    this.emit('death', e, { kind: e.k, dir: e.dir, s: e.s, done: e.done, prog: e.prog });
  }
  gain(h, xp) { const p = this.S.players[h.o]; p.xp += xp; while (p.heroLv < HERO_MAX && p.xp >= 45 * p.heroLv) { p.xp -= 45 * p.heroLv; const a = this.st(h.o, h.t).hp; p.heroLv++; delete this.cache[h.o + h.t]; h.hp += this.st(h.o, h.t).hp - a; this.emit('level', h, { lv: p.heroLv }); } }
  remove(e) { e.hp = 0; this.ents.delete(e.id); this.stamp(e, false); this.blds = this.blds.filter((b) => b !== e); }

  // ---------- movement
  // path searches are shared out: whoever just had one waits a moment, so nobody is starved
  turn(u) { if (this.S.tick < (u.pn || 0) || this.pathBudget <= 0) return false; this.pathBudget--; u.pn = this.S.tick + 5; return true; }
  walk(u, x, y, d) { // true when arrived
    const D = Math.hypot(x - u.x, y - u.y); if (D < 0.15) { u.moving = false; return true; }
    if (!u.path) { if (clearLine(this.S.N, this.grid(u), this.S.players[u.o].team, u.x, u.y, x, y)) u.path = [[x, y]]; else { if (!this.turn(u)) return false; const r = findPath(this.S.N, this.grid(u), this.S.players[u.o].team, Math.floor(u.x), Math.floor(u.y), [Math.floor(x), Math.floor(y), Math.floor(x), Math.floor(y)], 0); u.path = r.pts; if (!r.found) u.pn += 12; if (r.found) u.path[u.path.length - 1] = [x, y]; if (!u.path.length) { u.path = null; u.moving = false; return true; } } }
    this.advance(u, d); if (u.path && !u.path.length) { u.path = null; u.moving = false; return true; } return false;
  }
  goTo(u, e, d, chase) { // walk until touching e; true when close enough to work on it
    const D = this.dist(u, e); if (D <= (chase ? d.rng + d.r : 0.85)) { u.moving = false; u.path = null; return true; }
    const R = this.rect(e), team = this.S.players[u.o].team;
    if (chase && u.path && e.k === 'u' && Math.hypot(e.x - u.gx, e.y - u.gy) > Math.max(0.8, D * 0.3)) u.path = null;
    if (!u.path) {
      u.gx = e.x; u.gy = e.y;
      if (e.k === 'u' && D < 9 && clearLine(this.S.N, this.grid(u), team, u.x, u.y, e.x, e.y)) u.path = [[e.x, e.y]];
      else { if (!this.turn(u)) return false; const r = findPath(this.S.N, this.grid(u), team, Math.floor(u.x), Math.floor(u.y), e.k === 'u' ? [Math.floor(e.x), Math.floor(e.y), Math.floor(e.x), Math.floor(e.y)] : [R[0], R[1], R[2] - 1, R[3] - 1], e.k === 'u' ? 0 : 1); u.path = r.pts; if (!r.found) u.pn += 12; if (!r.found) u.fail = (u.fail || 0) + 1; else u.fail = 0; if (!u.path.length) { u.path = null; u.moving = false; if (!r.found) { u.fail++; } return D < 1.3; } }
    }
    this.advance(u, d); if (u.path && !u.path.length) { u.path = null; } return false;
  }
  advance(u, d) {
    const nav = d.naval; let sp = (u.ord.pace && !u.tgt ? Math.min(u.ord.pace, d.spd) : d.spd) * this.bf(u, 'spd') * DT; if (u.carry && u.carry.n > 5) sp *= 0.93; if (sp <= 0) { u.moving = false; return; }
    if (this.terr[Math.floor(u.y) * this.S.N + Math.floor(u.x)] === T.FORD) sp *= 0.75;
    u.moving = true;
    while (sp > 0 && u.path.length) {
      const [x, y] = u.path[0], dx = x - u.x, dy = y - u.y, D = Math.hypot(dx, dy); if (D > 0.01) u.dir = Math.atan2(dx, dy);
      const s = Math.min(D, sp), nx = D ? u.x + (dx / D) * s : x, ny = D ? u.y + (dy / D) * s : y;
      if (this.blocked(nx, ny, u.o, nav) && !this.blocked(u.x, u.y, u.o, nav)) { const cx = Math.floor(u.x) + 0.5, cy = Math.floor(u.y) + 0.5; if (!u.fix && Math.hypot(cx - u.x, cy - u.y) > 0.05) { u.fix = 1; u.path.unshift([cx, cy]); return; } // caught on a corner: back to the middle of the tile, and if that fails find a new way
        u.fix = 0; u.path = null; u.moving = false; return; }
      u.x = nx; u.y = ny; sp -= s; if (s >= D - 1e-6) u.path.shift(); else break;
    }
  }
  separate() { // soft crowding, so that units spread out but never jam
    for (const u of this.units) {
      if (u.in || u.hp <= 0 || u.t === 'villager') continue; const r = UNITS[u.t].r; let fx = 0, fy = 0;
      this.near(u.x, u.y, r + 0.75, (e) => { if (e === u || e.t === 'villager' || (u.t === 'fisher' && u.ord.k === 'gather')) return; const m = (r + UNITS[e.t].r) * 0.95, dx = u.x - e.x, dy = u.y - e.y, D = Math.hypot(dx, dy); if (D >= m) return; if (D < 0.02) { const a = (u.id * 2.4) % 6.28; fx += Math.cos(a) * 0.05; fy += Math.sin(a) * 0.05; return; } const k = ((m - D) / D) * (u.moving && !e.moving ? 0.3 : 0.22); fx += dx * k; fy += dy * k; });
      if (fx || fy) { const L = Math.hypot(fx, fy), k = Math.min(1, 0.14 / L), x = u.x + fx * k, y = u.y + fy * k; if (!this.blocked(x, y, u.o, UNITS[u.t].naval)) { u.x = x; u.y = y; } }
    }
  }

  // ---------- villager work
  deposit(u) { const p = this.S.players[u.o], r = RES_KIND[u.carry.t], n = u.carry.n; p.res[r] += n; p.stat.gathered += n; u.carry = null; }
  gather(u, d) {
    const o = u.ord, eco = this.eco(u.o), r = RES_KIND[o.t]; let e = this.get(o.id);
    if (u.carry && RES_KIND[u.carry.t] !== r) u.carry = null;
    if (u.carry && (u.carry.n >= eco.carry || u.ret)) { const b = this.dropFor(u, r); if (!b) { u.moving = false; return; } u.ret = true; if (this.goTo(u, b, d)) { this.deposit(u); u.ret = false; u.path = null; if (u.oq.length) return this.next(u); } return; }
    if (!e || (e.k === 'b' && (e.t !== 'field' || !e.done))) {
      if (o.t === 'field') { const f = this.freeField(u); if (f) return this.start(u, { k: 'gather', id: f.id, t: 'field' }); }
      else { const n = this.findRes(o.t, u.x, u.y, 13, u); if (n) { const c = u.carry; this.start(u, { k: 'gather', id: n.id, t: o.t }); u.carry = c; return; }
        if (o.t === 'meat' && !u.ret) { const q = this.prey(u, 15); if (q) { const c = u.carry; this.start(u, { k: 'hunt', id: q.id }); u.carry = c; return; } }
        if (o.t === 'berry' || o.t === 'meat') { const f = this.freeField(u); if (f) return this.start(u, { k: 'gather', id: f.id, t: 'field' }); } }
      if (u.carry && u.carry.n > 1) { u.ret = true; if (this.dropFor(u, r)) { const b = this.dropFor(u, r); return this.start(u, { k: 'drop', id: b.id }); } } return this.next(u);
    }
    if (e.t === 'field') { // farmers wander over their field
      const a = u.id * 1.7 + Math.floor(this.S.t / 6) * 2.1, x = e.x + Math.cos(a) * 0.9, y = e.y + Math.sin(a) * 0.9;
      if (Math.hypot(u.x - e.x, u.y - e.y) > 1.7) { this.walk(u, x, y, d); return; } if (Math.hypot(u.x - x, u.y - y) > 0.3) { const D = Math.hypot(x - u.x, y - u.y); u.x += ((x - u.x) / D) * 0.05; u.y += ((y - u.y) / D) * 0.05; u.dir = Math.atan2(x - u.x, y - u.y); } u.moving = false; u.path = null;
    } else {
      if (!this.goTo(u, e, d)) { if (u.fail >= 2) { u.fail = 0; u.skip = e.id; const n = this.findRes(o.t, u.x, u.y, 14, u); if (n) { const c = u.carry; this.start(u, { k: 'gather', id: n.id, t: o.t }); u.carry = c; } else this.next(u); } return; }
      u.dir = Math.atan2(e.x - u.x, e.y - u.y);
    }
    u.work = this.S.t; const rate = GATHER[o.t] * (o.t === 'field' ? eco.field : o.t === 'fish' ? eco.fish : eco[r]) * this.S.players[u.o].gm * DT;
    if (!u.carry) u.carry = { t: o.t, n: 0 }; u.carry.t = o.t; const g = e.k === 'r' ? Math.min(rate, e.amt) : rate; u.carry.n += g;
    if (e.k === 'r') { e.amt -= g; if (e.amt <= 0.01) this.takeRes(e); }
    if ((this.S.tick + u.id * 3) % 11 === 0) this.emit('work', u, { r: o.t });
  }
  construct(u, d) {
    const b = this.ents.get(u.ord.id); const max = b && this.st(b.o, b.t).hp;
    if (!b || (b.done && b.hp >= max - 0.5)) return this.afterBuild(u, b);
    if (!(b.t === 'field' ? this.walk(u, b.x, b.y, d) || Math.hypot(u.x - b.x, u.y - b.y) < 1.6 : this.goTo(u, b, d))) { if (u.fail >= 3) this.next(u); return; }
    u.moving = false; u.dir = Math.atan2(b.x - u.x, b.y - u.y) || u.dir; u.work = this.S.t; if ((this.S.tick + u.id) % 9 === 0) this.emit('work', u, { r: 'build' });
    const rate = (DT * this.eco(u.o).build) / BUILDINGS[b.t].time;
    if (!b.done) { // extra builders help, each a little less than the last
      if (b.wt !== this.S.tick) { b.wt = this.S.tick; b.wn = 0; } b.wn++; const g = rate / Math.pow(b.wn, 0.45); b.prog += g; b.hp = Math.min(max, b.hp + g * max); if (b.prog >= 1) this.finish(b);
    } else { const p = this.S.players[u.o], c = max * rate * 0.7; if (p.res.w < 0.05) return; p.res.w -= (c / max) * 40; b.hp = Math.min(max, b.hp + c); }
  }
  afterBuild(u, b) { // carry on with something sensible
    if (u.oq.length || !b) { if (!u.oq.length) { const n = this.blds.find((x) => x.o === u.o && !x.done && Math.hypot(x.x - u.x, x.y - u.y) < 10); if (n) return this.start(u, { k: 'build', id: n.id }); } return this.next(u); }
    const n = this.blds.find((x) => x.o === u.o && !x.done && Math.hypot(x.x - u.x, x.y - u.y) < 10); if (n) return this.start(u, { k: 'build', id: n.id });
    if (b.t === 'field' && !(b.worker && this.ents.get(b.worker))) return this.start(u, { k: 'gather', id: b.id, t: 'field' });
    const go = (t) => { const r = this.findRes(t, u.x, u.y, 9); if (r) { this.start(u, { k: 'gather', id: r.id, t }); return true; } };
    if (b.t === 'storehouse' && (go('silver') || go('stone') || go('tree'))) return; if (b.t === 'granary' && go('berry')) return; this.next(u);
  }
  heal(u, d) {
    let e = u.tgt && this.ents.get(u.tgt); if (e && (e.hp >= this.st(e.o, e.t).hp || e.in || Math.hypot(e.x - u.x, e.y - u.y) > 9)) e = null;
    if (!e && (this.S.tick + u.id) % 5 === 0) { let b = 0.97; this.near(u.x, u.y, 8, (v) => { if (v !== u && this.S.players[v.o].team === this.S.players[u.o].team && !UNITS[v.t].tags.includes('siege') && !UNITS[v.t].naval) { const f = v.hp / this.st(v.o, v.t).hp; if (f < b) { b = f; e = v; } } }); }
    u.tgt = e ? e.id : 0; if (!e) return false;
    if (this.goTo(u, e, d, true)) { u.dir = Math.atan2(e.x - u.x, e.y - u.y); u.act = 0.4; e.hp = Math.min(this.st(e.o, e.t).hp, e.hp + d.heal * DT); if (this.S.tick % 8 === 0) this.emit('heal', e); } return true;
  }

  // ---------- abilities
  autocast(u, e, d, D) {
    const a = ABILITIES[d.ability]; if (this.S.players[u.o].ai && DIFFICULTY[this.S.players[u.o].diff].smart < 1) return;
    if (d.ability === 'dash') { if (u.hp < d.hp * 0.6) this.cast(u, e); return; }
    if (d.ability === 'stampede') { if (D < 5 && D > 1.5) this.cast(u, e); return; }
    if (d.ability === 'whirl') { let n = 0; this.near(u.x, u.y, a.rad, (v) => { if (this.foe(u.o, v.o)) n++; }); if (n >= 2) this.cast(u, e); return; }
    if (d.ability === 'pounce') { if (e.k === 'u' && D > 1.5 && D < a.range) this.cast(u, e); return; }
    if (d.ability === 'brace') { if (D < 2 && e.k === 'u') this.cast(u, e); return; }
    if (a.hero && !a.self) { let n = 0; this.near(e.x, e.y, a.rad, (v) => { if (this.foe(u.o, v.o)) n++; }); if (n < 3 && e.k === 'u') return; if (e.k === 'b' && d.ability !== 'skyfire') return; if (D < a.range) this.cast(u, e); return; }
    if (a.self) { if (D < d.rng + 2.5) this.cast(u, e); return; }
    if (['venom', 'barrage', 'aimed', 'fanvolley', 'crackshot'].includes(d.ability) && e.k === 'b') return; if (D < a.range) this.cast(u, e);
  }
  cast(u, at) {
    const d = this.st(u.o, u.t), k = d.ability, a = ABILITIES[k], S = this.S; if (!k || u.acd > 0 || u.in) return false;
    let e = null;
    if (!a.self && k !== 'whirl') { // aim at the enemy nearest to the point, or at the ground
      if (!at) at = this.valid(u, u.tgt) || this.scan(u, d, false); if (!at) return false;
      if (at.id && at.hp) e = at; else { let bd = 2.5; this.near(at.x, at.y, 2.5, (v) => { const q = Math.hypot(v.x - at.x, v.y - at.y); if (this.foe(u.o, v.o) && q < bd) { bd = q; e = v; } }); }
      if ((['aimed', 'pounce'].includes(k) || a.one) && (!e || e.k !== 'u')) return false; const D = Math.hypot((e || at).x - u.x, (e || at).y - u.y); if (D > a.range + 1) return false;
    }
    u.acd = a.cd; u.act = 0.5; const p = e || at || u; if (p !== u) u.dir = Math.atan2(p.x - u.x, p.y - u.y);
    if (a.dmg || a.flat || a.foe || a.stun) { // shared recipe: harm or hinder everyone in an area, or one target
      const hit = (v) => { if (!this.foe(u.o, v.o) || v.in) return; if (a.foe) { v.bf = v.bf.filter((x) => x.k !== k); v.bf.push({ ...a.foe, k, until: S.t + a.dur }); } if (a.stun) v.stun = S.t + a.stun; if (a.dmg || a.flat) this.hurt(v, a.flat || d.atk * a.dmg, a.flat ? 's' : d.dmg, u); };
      if (a.one) { const s = this.shot(d.proj, u, e, d.atk * a.dmg, d); S.proj.push(s); e.stun = S.t + a.stun; } else this.near((a.self ? u : p).x, (a.self ? u : p).y, a.rad, hit);
      if (a.bldg) for (const b of this.blds) if (this.foe(u.o, b.o) && b.hp > 0 && this.dist(u, b) < a.rad) this.hurt(b, a.bldg, 's', u);
    }
    if (a.gold) S.players[u.o].res.g += a.gold;
    if (a.heal) this.near(u.x, u.y, a.rad, (v) => { if (S.players[v.o].team === S.players[u.o].team) { const m = this.st(v.o, v.t).hp; v.hp = Math.min(m, v.hp + m * a.heal); this.emit('heal', v); } });
    if (a.rain) for (let i = 0; i < a.rain[1]; i++) { const an = this.rand() * 6.28, R = Math.sqrt(this.rand()) * a.rad, s = this.shot(a.rain[0], u, { x: p.x + Math.cos(an) * R, y: p.y + Math.sin(an) * R, id: 0 }, 16, d); s.t = -i * 0.07; s.dur = 0.8; s.area = 1.1; S.proj.push(s); }
    if (a.self && a.buff) { const b = { ...a.buff, k, until: S.t + a.dur }; if (a.rad) this.near(u.x, u.y, a.rad, (v) => { if (S.players[v.o].team === S.players[u.o].team && v.t !== 'villager') { v.bf = v.bf.filter((x) => x.k !== k); v.bf.push({ ...b }); } }); else { u.bf.push(b); if (k === 'dash' && u.tgt && u.ord.k === 'idle') u.path = null; } }
    if (k === 'whirl') this.near(u.x, u.y, a.rad, (v) => { if (this.foe(u.o, v.o)) this.hurt(v, d.atk * 1.5, 'm', u); });
    if (k === 'aimed') { const s = this.shot('bolt', u, e, d.atk * 4, d); s.dur *= 0.6; S.proj.push(s); }
    if (k === 'pounce') { const D = Math.hypot(e.x - u.x, e.y - u.y) || 1, x = e.x - ((e.x - u.x) / D) * 0.6, y = e.y - ((e.y - u.y) / D) * 0.6; if (!this.blocked(x, y, u.o)) { u.x = x; u.y = y; } u.path = null; e.stun = S.t + 2; this.hurt(e, d.atk * 2, 'm', u); }
    if (k === 'venom') S.zones.push({ k, x: p.x, y: p.y, r: a.rad, o: u.o, until: S.t + 1.2 });
    if (k === 'firepot') S.zones.push({ k, x: p.x, y: p.y, r: a.rad, o: u.o, until: S.t + 6 });
    if (k === 'barrage') for (let i = 0; i < 12; i++) { const an = this.rand() * 6.28, R = Math.sqrt(this.rand()) * a.rad, s = this.shot('rocket', u, { x: p.x + Math.cos(an) * R, y: p.y + Math.sin(an) * R, id: 0 }, d.atk * 0.8, d); s.t = -i * 0.08; s.area = 0.9; S.proj.push(s); }
    this.emit('cast', u, { ab: k, tx: p.x, ty: p.y }); return true;
  }
  zones() {
    const S = this.S; if (!S.zones.length) return;
    if (S.tick % 5 === 0) for (const z of S.zones) { const src = { o: z.o, id: 0 };
      this.near(z.x, z.y, z.r, (e) => { if (!this.foe(z.o, e.o)) return; if (z.k === 'venom') e.dot = { dps: 4, until: S.t + 6, o: z.o }; else this.hurt(e, 4, 's', src); });
      if (z.k === 'firepot') for (const b of this.blds) if (this.foe(z.o, b.o) && b.hp > 0 && rectDist(z.x, z.y, this.rect(b)) < z.r) this.hurt(b, 12, 's', src); }
    S.zones = S.zones.filter((z) => z.until > S.t);
  }

  // ---------- buildings
  building(b) {
    if (!b.done) return; const S = this.S, d = this.st(b.o, b.t), p = S.players[b.o]; if (b.cd > 0) b.cd -= DT;
    if (d.atk && b.cd <= 0) {
      let best = null, bd = 1e9; this.near(b.x, b.y, d.rng + b.s / 2, (e) => { if (!this.foe(b.o, e.o) || UNITS[e.t].prey) return; const D = Math.hypot(e.x - b.x, e.y - b.y) + (e.t === 'ram' ? 6 : 0); if (D < bd) { bd = D; best = e; } });
      if (best) { b.cd = d.rof; const n = 1 + Math.min(6, Math.floor(b.hold.length / 2)) + (b.t === 'stronghold' ? 1 : 0); for (let i = 0; i < n; i++) { const s = this.shot('arrow', b, best, d.atk, d); s.t = -i * 0.12; s.x0 += (this.rand() - 0.5) * b.s * 0.5; s.y0 += (this.rand() - 0.5) * b.s * 0.5; S.proj.push(s); } this.emit('shoot', b, { p: 'arrow' }); } else b.cd = 0.4;
    }
    if (b.t === 'dock' && S.tick % 10 === 0) this.near(b.x, b.y, 5, (u) => { if (u.o === b.o && UNITS[u.t].naval) u.hp = Math.min(this.st(u.o, u.t).hp, u.hp + 3); });
    const q = b.q[0]; if (!q) return;
    if (q.k === 'u') {
      if (q.p === 0 && p.pop >= p.cap) { b.wait = true; return; } b.wait = false; q.p += DT / this.st(b.o, q.id).train;
      if (q.p >= 1) { b.q.shift(); p.pop++; const R = b.rally, a = R ? Math.atan2(R.y - b.y, R.x - b.x) : 1.2, u = this.addUnit(b.o, q.id, b.x + Math.cos(a) * (b.s / 2 + 0.7), b.y + Math.sin(a) * (b.s / 2 + 0.7)); p.stat.trained++; this.emit('trained', u);
        if (R) { const e = R.id && this.get(R.id); const nav = !!UNITS[u.t].naval, hand = u.t === 'villager' || u.t === 'fisher'; if (e && hand && (e.k === 'r' ? (e.t === 'fish') === nav : e.t === 'field' && e.o === u.o && !nav)) this.start(u, { k: 'gather', id: e.id, t: e.t }); else if (R.id && hand && !e && R.rt && (R.rt === 'fish') === nav) { const n = this.findRes(R.rt, R.x, R.y, 10); if (n) this.start(u, { k: 'gather', id: n.id, t: n.t }); } else { const [x, y] = this.freeNear(R.x + (this.rand() - 0.5) * 2, R.y + (this.rand() - 0.5) * 2, u.o, nav); this.start(u, { k: hand ? 'move' : 'amove', x, y }); } if (e && e.k === 'r') R.rt = e.t; } }
    } else {
      const time = (q.k === 'age' ? AGES[p.age + 1].time : TECHS[q.id].time) * (q.k === 't' ? this.eco(b.o).research : 1); q.p += DT / time; if (q.p < 1) return; b.q.shift();
      if (q.k === 'age') { p.age++; p.doct.push(q.id); this.recalc(b.o); this.emit('age', b, { age: p.age }); } else { p.techs[q.id] = 1; const T2 = TECHS[q.id]; if (T2.rank) p.rank[T2.rank[0]] = T2.rank[1]; this.recalc(b.o); this.emit('tech', b, { id2: q.id }); }
    }
  }
  sites(dt) {
    for (const s of this.S.sites) { const t = new Set(), c = {}; this.near(s.x, s.y, 3, (u) => { if (u.t === 'villager' || UNITS[u.t].naval || UNITS[u.t].wild) return; t.add(this.S.players[u.o].team); c[u.o] = (c[u.o] || 0) + 1; });
      if (t.size === 1) { const o = +Object.keys(c).sort((a, b) => c[b] - c[a])[0]; if (s.o < 0 || this.foe(s.o, o)) { if (s.by !== o) { s.by = o; s.prog = 0; } s.prog += dt / 8; if (s.prog >= 1) { s.o = o; s.prog = 0; this.emit('site', { x: s.x, y: s.y, o }); } } else s.prog = 0; } else s.prog = Math.max(0, s.prog - dt / 8);
      if (s.o >= 0 && this.S.players[s.o].alive) { this.S.players[s.o].res.g += 0.9 * dt; } }
  }
  modeTick(dt) {
    const S = this.S; if (S.over) return;
    if (S.mode === 'stones') { for (const s of S.sites) if (s.o >= 0 && S.players[s.o].alive) { const t = S.players[s.o].team; S.points[t] = (S.points[t] || 0) + dt; if (S.points[t] >= STONE_GOAL && !S.cfg.mission) S.over = { team: t, how: 'stones' }; } }
    if (S.mode === 'leader') for (const p of S.players) if (p.alive && !p.wild && !p.raider && !this.units.some((u) => u.o === p.id && UNITS[u.t].hero)) this.defeat(p);
    if (S.mode === 'survival') { const W = S.wave, total = S.cfg.waves || WAVES, r = S.players.find((p) => p.raider); if (r && W.n < total && S.t >= W.next) { W.n++; W.next = S.t + Math.max(70, 115 - W.n * 2); this.raid(r, W.n, W.n === total); } if (r && W.n >= total && !S.cfg.mission && !this.units.some((u) => u.o === r.id && (S.t < W.next + 120 || this.blds.some((b) => b.o !== r.id && Math.hypot(b.x - u.x, b.y - u.y) < 14)))) S.over = { team: this.real[0].team, how: 'survival' }; }
    for (const p of S.players) if (p.raider && S.tick % 20 === 0) { const idle = this.units.filter((u) => u.o === p.id && u.ord.k === 'idle' && !u.tgt); for (const u of idle) { let b = null, bd = 1e9; for (const q of this.blds) if (this.foe(p.id, q.o) && !BUILDINGS[q.t].wall && q.t !== 'field' && !BUILDINGS[q.t].water) { const D = Math.hypot(q.x - u.x, q.y - u.y); if (D < bd) { bd = D; b = q; } } if (b) this.start(u, { k: 'amove', x: b.x, y: b.y }); } }
    if (S.cfg.mission) missionTick(this);
  }
  raid(r, n, last, force) { // a band of raiders arrives from the edge of the known world
    const S = this.S, k = { settler: 0.6, captain: 0.9, warlord: 1.25, conqueror: 1.6 }[S.cfg.diff] || 0.9, homes = this.blds.filter((b) => (S.human < 0 ? !S.players[b.o].raider : S.players[b.o].human) && b.t !== 'field'), h = homes[Math.floor(this.rand() * homes.length)]; if (!h) return; const comp = this.compAt(...this.freeNear(h.x, h.y + h.s, h.o)); let at = null;
    for (let i = 0; i < 400 && !at; i++) { const x = 3 + this.rand() * (S.N - 6), y = 3 + this.rand() * (S.N - 6); if (this.compAt(x, y) === comp && !this.blocked(x, y, r.id) && !this.blds.some((b) => Math.hypot(b.x - x, b.y - y) < 22 - i / 40)) at = [x, y]; } if (!at) return;
    r.age = Math.min(4, 1 + Math.floor(n / 3)); const pool = ['spear', 'sword', ...(n > 2 ? ['archer', 'sword', 'skirm'] : []), ...(n > 5 ? ['lancer', NATIONS[r.nation].units[0]] : []), ...(n > 8 ? [NATIONS[r.nation].units[1]] : [])], list = Array.from({ length: force || Math.round((2.5 + n * 2) * k * Math.sqrt(this.real.length)) }, () => pool[Math.floor(this.rand() * pool.length)]); if (n % 4 === 0) list.push('ram'); if (last) list.push('h_' + r.nation);
    for (const t of list) { let q = at; for (let i = 0; i < 12; i++) { const x = at[0] + (this.rand() - 0.5) * 6, y = at[1] + (this.rand() - 0.5) * 6; if (x > 2 && y > 2 && x < S.N - 2 && y < S.N - 2 && this.compAt(x, y) === comp && !this.blocked(x, y, r.id)) { q = [x, y]; break; } } const u = this.addUnit(r.id, t, q[0], q[1]); this.start(u, { k: 'amove', x: h.x, y: h.y }); } this.emit('wave', { id: 0, t: '', o: r.id, x: at[0], y: at[1] }, { n });
  }
  defeat(p) { if (!p.alive) return; p.alive = false; this.emit('defeat', { x: 0, y: 0, o: p.id }); for (const e of [...this.blds, ...this.units]) if (e.o === p.id && e.hp > 0) this.kill(e, null); for (const s of this.S.sites) if (s.o === p.id) s.o = -1; }
  victory() {
    const S = this.S, core = new Set(); for (const b of this.blds) if (['hall', 'stronghold', 'barracks', 'range', 'stable', 'siege'].includes(b.t)) core.add(b.o);
    for (const p of S.players) if (p.alive && !p.wild && !p.raider && !S.free && !core.has(p.id)) this.defeat(p);
    if (S.cfg.mission) { if (S.human >= 0 && !S.players[S.human].alive) S.over ||= { team: 98, how: 'mission' }; if (S.over) this.emit('over', { x: 0, y: 0, o: -1 }); return; }
    const teams = new Set(this.real.filter((p) => p.alive).map((p) => p.team)); if (S.mode === 'survival') { if (!teams.size) S.over = { team: 98, how: 'survival' }; } else if (teams.size <= 1) S.over = { team: [...teams][0] ?? -1, how: 'conquest' };
    for (const b of this.blds) if (b.t === 'monument' && b.done && S.t - b.hold0 >= MONUMENT_HOLD) S.over = { team: S.players[b.o].team, how: 'monument' };
    if (S.over) this.emit('over', { x: 0, y: 0, o: -1 });
  }

  // ---------- fog of war for the human's team. vis: 0 hidden, 1 seen now
  vision() {
    const S = this.S, N = S.N, h = S.human; if (h < 0 || S.reveal) { this.vis.fill(1); this.explored.fill(1); for (const b of this.blds) b.seen = true; return; }
    const team = S.players[h].team; this.vis.fill(0);
    const see = (x, y, r) => { const X = Math.floor(x), Y = Math.floor(y), q = Math.ceil(r); for (let b = -q; b <= q; b++) { const j = Y + b; if (j < 0 || j >= N) continue; const w = Math.floor(Math.sqrt(Math.max(0, r * r - b * b))), a = Math.max(0, X - w), z = Math.min(N - 1, X + w); for (let i = a; i <= z; i++) { this.vis[j * N + i] = 1; this.explored[j * N + i] = 1; } } };
    for (const u of this.units) if (!u.in && S.players[u.o].team === team) see(u.x, u.y, this.st(u.o, u.t).los + 0.5); for (const b of this.blds) if (S.players[b.o].team === team) see(b.x, b.y, b.done ? this.st(b.o, b.t).los + b.s / 2 : 3); for (const s of S.sites) if (s.o >= 0 && S.players[s.o].team === team) see(s.x, s.y, 5);
    for (const b of this.blds) if (!b.seen || S.players[b.o].team === team) { if (this.vis[Math.floor(b.y) * N + Math.floor(b.x)]) b.seen = true; }
  }
  visible(e) { return this.vis[Math.floor(e.y) * this.S.N + Math.floor(e.x)] === 1; }
}

function customMap(m, count) { // a map from the editor: { theme, N, terr: [value, run, ...], nodes, starts, sites, beasts }
  const N = m.N, terr = new Uint8Array(N * N); let k = 0; for (let i = 0; i < m.terr.length; i += 2) { terr.fill(m.terr[i], k, k + m.terr[i + 1]); k += m.terr[i + 1]; }
  const starts = m.starts.slice(0, count).map((s) => ({ ...s })), clear = (n) => !starts.some((s) => n.tx >= s.x - 4 && n.tx < s.x + 4 && n.ty >= s.y - 4 && n.ty < s.y + 4); for (const s of starts) for (let y = -4; y < 4; y++) for (let x = -4; x < 4; x++) terr[(s.y + y) * N + s.x + x] = 0;
  return { N, terr, starts, nodes: m.nodes.map(([t, tx, ty, amt]) => ({ t, tx, ty, amt })).filter(clear), sites: (m.sites || []).map(([x, y]) => ({ x, y, o: -1, prog: 0 })), beasts: m.beasts || [] };
}
export { MODES };
