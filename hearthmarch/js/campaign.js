// The Ashen Winter: seven story missions. State lives in sim.S.mi, so it is saved with the match.
// goals: { id, text, done(sim, mi) }; beats: { when(sim, mi), say: [who, words], do(sim, mi) } fire once each.
import { UNITS } from './data.js';

const YOU = 0, ASH = { nation: 'swiss', color: 7, name: 'The Ashen Host', heroName: 'Vargr the Ashen' };
const mine = (s, f) => s.units.filter((u) => u.o === YOU && f(u)), have = (s, t) => mine(s, (u) => u.t === t).length, built = (s, t) => s.blds.some((b) => b.o === YOU && b.t === t && b.done);
const army = (s) => mine(s, (u) => UNITS[u.t].tags.includes('mil') && !UNITS[u.t].hero).length, foes = (s, o = 1) => s.units.filter((u) => u.o === o && !u.in).length;
const hero = (s) => s.units.find((u) => u.o === YOU && UNITS[u.t].hero), raider = (s) => s.S.players.find((p) => p.raider);
const lose = (s, why) => { s.S.over = { team: 98, how: 'mission', why }; };
const you = (nation, color = 0) => ({ nation, color, team: 0, human: true, name: 'You' });
const spot = (s, x, y, o = 0) => s.freeNear(x, y, o);
const along = (s, k, side = 0) => { const [a, b] = s.S.starts, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1; return spot(s, a.x + dx * k - (dy / L) * side, a.y + dy * k + (dx / L) * side); };
const party = (s, o, list, x, y, hold) => list.map((t, i) => { const u = s.addUnit(o, t, ...spot(s, x + (i % 4) * 1.1 - 1.6, y + Math.floor(i / 4) * 1.1, o)); if (hold) u.hold = false; return u; });
const wipe = (s, o) => { for (const b of [...s.blds]) if (b.o === o) s.remove(b); for (const u of s.units) if (u.o === o) s.ents.delete(u.id); s.units = s.units.filter((u) => s.ents.get(u.id)); };

export const MISSIONS = [
  {
    id: 'shore', name: 'Cold Shore', who: 'Sigrun Stormhand', nation: 'norway', learn: 'Learn to gather, build and train.',
    brief: 'The Ashen Host burned Sigrun’s valley at first frost. Forty people followed her out on three leaking boats. They need food, roofs and spears before anyone finds them.',
    after: 'Smoke rises from new chimneys. For the first time in a month, the children sleep through the night.',
    cfg: { map: 'larkfield', size: 'small', seed: 11, players: [you('norway')] },
    goals: [
      { id: 'food', text: 'Send 3 villagers to gather food: select them, then choose berries or deer', done: (s) => mine(s, (u) => u.t === 'villager' && (u.ord.k === 'hunt' || ['berry', 'meat', 'field'].includes(u.ord.t))).length >= 3 },
      { id: 'vill', text: 'Train 3 villagers at the Great Hall', done: (s) => have(s, 'villager') >= 8 || s.S.players[YOU].stat.trained >= 3 },
      { id: 'house', text: 'Build a House', done: (s) => built(s, 'house') },
      { id: 'wood', text: 'Have 4 villagers cut timber', done: (s) => mine(s, (u) => u.ord.t === 'tree').length >= 4 },
      { id: 'bar', text: 'Build a Barracks', done: (s) => built(s, 'barracks') },
      { id: 'army', text: 'Train 4 Spearmen', done: (s) => have(s, 'spear') >= 4 },
      { id: 'pack', text: 'Drive off the wolves', done: (s, m) => m.wolves && m.wolves.every((i) => !s.ents.get(i)) },
    ],
    beats: [
      { when: (s) => s.S.t > 1, say: ['Sigrun', 'Dry land. Berries first, then wood. We argue about the rest when nobody is hungry.'] },
      { when: (s, m) => m.done.house, say: ['Old Brede', 'A roof! It leaks, mind you. But it is our leak.'] },
      { when: (s, m) => m.done.army, say: ['Sigrun', 'Howling, and close. Spears to the front. Stay near your neighbour.'], do: (s, m) => { const h = s.blds[0], p = spot(s, h.x + 13, h.y + 4); m.wolves = party(s, s.wild, ['wolf', 'wolf', 'wolf', 'wolf'], ...p).map((u) => { u.hx = h.x + 5; u.hy = h.y + 3; s.start(u, { k: 'move', x: u.hx, y: u.hy }); return u.id; }); } },
    ],
  },
  {
    id: 'night', name: 'The First Night', who: 'Sigrun Stormhand', nation: 'norway', learn: 'Hold a town against waves of raiders with a hero.',
    brief: 'Ashen outriders have found the camp. They will come after dark, and they will keep coming until the fires go out.',
    after: 'Dawn. The outriders are gone, but one dropped a map with a ring of old stones circled in red.',
    cfg: { map: 'ashenpass', size: 'small', seed: 23, mode: 'survival', waves: 6, players: [you('norway'), { ...ASH, team: 9, raider: true }] },
    setup(s) { const c = s.S.starts[0], p = s.S.players[YOU]; p.age = 2; Object.assign(p.res, { f: 500, w: 500, s: 300, g: 200 }); s.addUnit(YOU, 'h_norway', c.x + 1, c.y + 4); s.addBuilding(YOU, 'house', c.x + 4, c.y - 2, true); s.addBuilding(YOU, 'barracks', c.x - 7, c.y - 1, true); party(s, YOU, ['spear', 'spear', 'spear', 'archer', 'archer'], c.x, c.y + 5); s.S.wave.next = 150; },
    goals: [{ id: 'last', text: 'Survive six waves', done: (s) => s.S.wave.n >= 6 && !foes(s) }, { id: 'alive', text: 'Keep the Great Hall standing', keep: 1, done: (s) => s.has(YOU, 'hall') }],
    beats: [
      { when: (s) => s.S.t > 1, say: ['Sigrun', 'Walls, towers, arrows. Build whatever makes them regret the walk.'] },
      { when: (s) => s.S.wave.n === 1, say: ['Old Brede', 'Torches in the pass! I count… more than I would like.'] },
      { when: (s) => s.S.wave.n === 4, say: ['Sigrun', 'They are getting desperate. Good. So was I, once.'] },
    ],
  },
  {
    id: 'ring', name: 'The Ring of Oaths', who: 'Ketino of the Towers', nation: 'georgia', learn: 'Fight over standing stones.',
    brief: 'In the high country, Lady Ketino guards rings where nations once swore to defend each other. The Ashen Host wants them broken. If the oath wakes, the other nations will answer.',
    after: 'The stones hum. Far to the south, a caravan master hears a song she has not heard since childhood, and turns north.',
    cfg: { map: 'larkfield', size: 'small', seed: 42, mode: 'stones', players: [you('georgia', 3), { ...ASH, team: 1, diff: 'settler' }] },
    setup(s) { const c = s.S.starts[0], p = s.S.players[YOU]; p.age = 2; Object.assign(p.res, { f: 500, w: 450, s: 350, g: 250 }); s.addBuilding(YOU, 'tower', c.x + 4, c.y - 3, true); s.addBuilding(YOU, 'barracks', c.x - 7, c.y, true); s.addUnit(YOU, 'h_georgia', c.x + 1, c.y + 4); party(s, YOU, ['spear', 'sword', 'sword', 'archer'], c.x, c.y + 5); },
    goals: [{ id: 'points', text: 'Earn 400 points from standing stones before the Ashen Host does', done: (s) => (s.S.points[0] || 0) >= 400 }],
    fail: (s) => (s.S.points[1] || 0) >= 400 && 'The Ashen Host broke the oath first.',
    beats: [
      { when: (s) => s.S.t > 1, say: ['Ketino', 'Stand inside a ring until it takes our colour. Then keep them off it.'] },
      { when: (s) => s.S.sites.some((q) => q.o === YOU), say: ['Ketino', 'Feel that? The ground remembers us.'] },
      { when: (s) => (s.S.points[0] || 0) >= 250, say: ['Ashen Captain', 'Forget the town. Get them off those stones!'], do: (s) => { const q = s.S.sites.find((x) => x.o === YOU), h = s.blds.find((b) => b.o === 1); if (q && h) party(s, 1, ['sword', 'sword', 'archer', 'archer', 'spear'], h.x + 4, h.y + 4).forEach((u) => s.start(u, { k: 'amove', x: q.x, y: q.y })); } },
    ],
  },
  {
    id: 'salt', name: 'The Salt Road', who: 'Fanta of the Kora', nation: 'mali', learn: 'Lead a small band with no town behind you.',
    brief: 'Fanta carries silver enough to feed an army through winter. Between her caravan and the rendezvous lie dunes, wolves and Ashen camps. There is no town to run home to.',
    after: 'The silver arrives with most of its guards and all of its songs. Now the alliance can afford a fleet.',
    cfg: { map: 'sunscour', size: 'small', seed: 7, players: [you('mali', 2), { ...ASH, team: 9, raider: true }] },
    setup(s, m) {
      wipe(s, YOU); const p = s.S.players[YOU]; p.age = 3; p.cap = 40; for (const r in p.res) p.res[r] = 0; const a = s.S.starts[0], b = s.S.starts[1] || a; m.to = [b.x, b.y]; s.S.free = 1;
      party(s, YOU, ['h_mali', 'spearcaster', 'spearcaster', 'spearcaster', 'camelier', 'camelier', 'spear', 'spear', 'spear', 'healer'], a.x, a.y); m.van = party(s, YOU, ['villager', 'villager', 'villager', 'villager'], a.x - 2, a.y - 3).map((u) => u.id);
      [[0.3, 5, ['spear', 'spear', 'archer']], [0.45, -4, ['sword', 'sword', 'archer', 'archer']], [0.62, 4, ['lancer', 'skirm', 'skirm', 'sword']], [0.8, 0, ['sword', 'sword', 'spear', 'archer', 'archer', 'marksman']]].forEach(([k, d, L]) => { const q = along(s, k, d); party(s, 1, L, ...q).forEach((u) => { u.hold = true; u.camp = 1; }); });
    },
    goals: [{ id: 'to', text: 'Bring Fanta and at least two carriers to the far meeting place, marked on the map', done: (s, m) => { const near = (u) => u && Math.hypot(u.x - m.to[0], u.y - m.to[1]) < 6; return near(hero(s)) && m.van.filter((i) => near(s.ents.get(i))).length >= 2; } }, { id: 'live', text: 'Fanta must live', keep: 1, done: (s) => !!hero(s) }],
    fail: (s, m) => m.van.filter((i) => s.ents.get(i)).length < 2 && 'Too few carriers are left to bring the silver through.',
    beats: [
      { when: (s) => s.S.t > 1, say: ['Fanta', 'Soldiers ahead, carriers behind, and nobody touches the good drum.'] },
      { when: (s) => hero(s) && s.units.some((u) => u.o === 1 && Math.hypot(u.x - hero(s).x, u.y - hero(s).y) < 11), say: ['Fanta', 'Grey cloaks on the ridge. Let them hear us sing first.'] },
    ],
    mark: (m) => m.to,
  },
  {
    id: 'water', name: 'Black Sails', who: 'Sigrun Stormhand', nation: 'norway', learn: 'Build a dock, ships and ferries.',
    brief: 'The Host’s supply fleet winters on an island a day’s row away. Burn its stores and Vargr’s army starves by spring. You will need boats.',
    after: 'The black sails burn until morning. Among the ashes lies a letter: Vargr marches on Suriwan’s river city, and he has already set out.',
    cfg: { map: 'saltmere', size: 'small', seed: 5, players: [you('norway'), { ...ASH, team: 1, diff: 'settler' }] },
    setup(s) { const c = s.S.starts[0], p = s.S.players[YOU], q = s.S.players[1]; p.age = 3; Object.assign(p.res, { f: 700, w: 900, s: 300, g: 500 }); s.addUnit(YOU, 'h_norway', c.x + 1, c.y + 4); s.addBuilding(YOU, 'barracks', c.x - 7, c.y, true); s.addBuilding(YOU, 'house', c.x + 4, c.y - 2, true); s.addBuilding(YOU, 'house', c.x + 4, c.y + 1, true); party(s, YOU, ['sword', 'sword', 'sword', 'archer', 'archer', 'archer'], c.x, c.y + 5); q.age = 2; },
    goals: [
      { id: 'dock', text: 'Build a Dock on the shore', done: (s) => built(s, 'dock') }, { id: 'ferry', text: 'Launch a Ferry', done: (s) => have(s, 'ferry') > 0 },
      { id: 'land', text: 'Land soldiers on the Ashen island: board them, then use Land on the far shore', done: (s) => { const h = s.blds.find((b) => b.o === 1 && b.t === 'hall'); return !h || mine(s, (u) => !UNITS[u.t].naval && !u.in && Math.hypot(u.x - h.x, u.y - h.y) < 17).length > 2; } },
      { id: 'burn', text: 'Destroy the Ashen Great Hall', done: (s) => !s.blds.some((b) => b.o === 1 && b.t === 'hall') },
    ],
    beats: [
      { when: (s) => s.S.t > 1, say: ['Sigrun', 'I lost three boats getting here. Time we built better ones.'] },
      { when: (s, m) => m.done.ferry, say: ['Old Brede', 'She floats! I had silver on her sinking.'] },
      { when: (s, m) => m.done.land, say: ['Sigrun', 'Off the beach! Straight to the hall, and mind the towers.'] },
    ],
  },
  {
    id: 'river', name: 'Until the Rains', who: 'Lady Suriwan', nation: 'ayutthaya', learn: 'Protect your leader while help is on the way.',
    brief: 'Suriwan has one river, one wall and too few soldiers. If she can hold until the rains come, the roads will drown and her allies will arrive behind the Host.',
    after: 'The rain falls like a curtain. When it lifts, five banners stand on the far bank, and none of them are grey.',
    cfg: { map: 'twinfords', size: 'small', seed: 31, players: [you('ayutthaya', 5), { ...ASH, team: 9, raider: true }] },
    setup(s) { const c = s.S.starts[0], p = s.S.players[YOU]; p.age = 3; Object.assign(p.res, { f: 900, w: 800, s: 700, g: 600 }); s.addUnit(YOU, 'h_ayutthaya', c.x + 1, c.y + 4); for (const [t, x, y] of [['barracks', -7, 0], ['range', -3, -7], ['house', 4, -2], ['house', 4, 1], ['house', 3, -5]]) s.addBuilding(YOU, t, c.x + x, c.y + y, true); party(s, YOU, ['spear', 'spear', 'bladedancer', 'bladedancer', 'archer', 'archer', 'archer'], c.x, c.y + 5); },
    goals: [{ id: 'hold', text: 'Hold for 12 minutes', done: (s) => s.S.t >= 720 }, { id: 'live', text: 'Lady Suriwan must live', keep: 1, done: (s) => !!hero(s) }],
    tick(s, m) { const n = (m.n ||= 0); if (s.S.t > 120 + n * 75 && s.S.t < 690) { m.n++; s.raid(raider(s), 2 + n, false, 4 + Math.round(n * 1.7)); } },
    beats: [
      { when: (s) => s.S.t > 1, say: ['Suriwan', 'Close the fords. Feed the elephants. Tell everyone I am not afraid, and do not check.'] },
      { when: (s) => s.S.t > 400, say: ['Scout', 'Clouds over the hills, my lady. Big ones!'] },
      { when: (s) => s.S.t > 560, say: ['Suriwan', 'First drops. Hold this bank a little longer!'], do: (s) => { const c = s.S.starts[0]; party(s, YOU, ['jinete', 'jinete', 'jinete', 'oathguard', 'oathguard', 'camelier', 'camelier'], c.x - 3, c.y + 6); } },
    ],
  },
  {
    id: 'king', name: 'The Ashen King', who: 'Sigrun Stormhand', nation: 'norway', learn: 'March with an allied army and finish the war.',
    brief: 'Vargr has nowhere left to run and every reason to fight. Sigrun leads the march. Beside her rides Ketino with the armies of the oath. End the winter.',
    after: 'Vargr’s crown goes into the sea. Sigrun keeps the axe, the leaking house and the company. It is, she says, enough. The Ashen Winter is over.',
    cfg: { map: 'frostmere', size: 'medium', seed: 77, players: [you('norway'), { nation: 'georgia', color: 3, team: 0, diff: 'captain', name: 'Ketino' }, { ...ASH, team: 1, diff: 'captain' }] },
    setup(s) { const c = s.S.starts[0], p = s.S.players; p[0].age = p[1].age = p[2].age = 3; Object.assign(p[0].res, { f: 900, w: 900, s: 500, g: 600 }); s.addUnit(YOU, 'h_norway', c.x + 1, c.y + 4); s.addBuilding(YOU, 'barracks', c.x - 7, c.y, true); s.addBuilding(YOU, 'house', c.x + 4, c.y - 2, true); s.addBuilding(YOU, 'house', c.x + 4, c.y + 1, true); const e = s.S.starts[2]; p[2].heroLv = 5; const v = s.addUnit(2, 'h_swiss', e.x + 1, e.y + 4); v.hold = true; s.addBuilding(2, 'tower', e.x + 4, e.y - 3, true); s.addBuilding(2, 'tower', e.x - 6, e.y + 3, true); s.addBuilding(2, 'barracks', e.x - 7, e.y - 3, true); s.S.mi.king = v.id; },
    goals: [{ id: 'king', text: 'Defeat Vargr the Ashen', done: (s, m) => !s.ents.get(m.king) }, { id: 'hall', text: 'Destroy his Great Hall', done: (s) => !s.blds.some((b) => b.o === 2 && b.t === 'hall') }],
    beats: [
      { when: (s) => s.S.t > 1, say: ['Ketino', 'My riders are yours. Open the Allies panel when you want them to move.'] },
      { when: (s, m) => m.done.king && !m.done.hall, say: ['Sigrun', 'It is over, Vargr. Now the hall. Leave nothing for the next one.'] },
      { when: (s, m) => { const v = s.ents.get(m.king); return v && v.hp < s.st(2, v.t).hp * 0.5; }, say: ['Vargr', 'I burned your home to keep mine warm. Would you not have done it?'] },
    ],
  },
];
const get = (s) => MISSIONS.find((m) => m.id === s.S.cfg.mission);

export function missionStart(s) { const m = get(s); s.S.mi = { done: {}, fired: {} }; m.setup?.(s, s.S.mi); }
export function missionTick(s) {
  const m = get(s), mi = s.S.mi; if (!m || s.S.over) return; m.tick?.(s, mi);
  m.beats.forEach((b, i) => { if (!mi.fired[i] && b.when(s, mi)) { mi.fired[i] = 1; b.do?.(s, mi); s.emit('say', { id: 0, t: '', o: -1, x: 0, y: 0 }, { who: b.say[0], text: b.say[1] }); } });
  for (const g of m.goals) if (g.keep) { if (!g.done(s, mi)) return lose(s, g.id === 'alive' ? 'The Great Hall has fallen.' : 'Your leader has fallen.'); } else if (!mi.done[g.id] && g.done(s, mi)) { mi.done[g.id] = 1; s.emit('goal', { id: 0, t: '', o: 0, x: 0, y: 0 }, { text: g.text }); }
  const f = m.fail?.(s, mi); if (f) return lose(s, f); if (m.goals.every((g) => g.keep || mi.done[g.id])) s.S.over = { team: 0, how: 'mission' };
}
export const missionGoals = (s) => { const m = get(s); return m ? { m, list: m.goals.map((g) => ({ text: g.text, ok: !!s.S.mi.done[g.id] })), mark: m.mark?.(s.S.mi) } : null; };
export const missionCfg = (id, diff) => { const m = MISSIONS.find((q) => q.id === id); return { ...JSON.parse(JSON.stringify(m.cfg)), mission: id, diff }; };
