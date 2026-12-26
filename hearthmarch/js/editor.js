// Paint your own maps. A map is { name, theme, N, terr: [value, run...], nodes: [[type, x, y, amount]...], starts, sites, beasts }.
import { MAPS } from './data.js';
import { generate, rngFrom, T } from './mapgen.js';

const BRUSH = [['ground', 'Grass'], ['earth', 'Bare earth'], ['water', 'Water'], ['ford', 'Ford'], ['rock', 'Rock'], ['ice', 'Ice'], ['tree', 'Trees'], ['berry', 'Berries'], ['stone', 'Stone'], ['silver', 'Silver'], ['fish', 'Fish'], ['deer', 'Deer'], ['wolf', 'Wolves'], ['site', 'Standing stones'], ['start', 'Start point'], ['erase', 'Eraser']];
const TERR = { ground: T.GROUND, earth: T.EARTH, water: T.WATER, ford: T.FORD, rock: T.ROCK, ice: T.ICE }, AMT = { tree: 100, berry: 150, stone: 350, silver: 400, fish: 380 };
const SIZE = { 80: 'Small', 104: 'Medium', 128: 'Large' };
export const unpack = (m) => { const t = new Uint8Array(m.N * m.N); let k = 0; for (let i = 0; i < m.terr.length; i += 2) { t.fill(m.terr[i], k, k + m.terr[i + 1]); k += m.terr[i + 1]; } return t; };
const pack = (t) => { const o = []; for (let i = 0; i < t.length;) { let j = i; while (j < t.length && t[j] === t[i]) j++; o.push(t[i], j - i); i = j; } return o; };
export function checkMap(m) { // is this a map the game can run? returns a cleaned copy or null
  try {
    const N = +m.N, int = Number.isInteger, on = (x, y) => Number.isFinite(x) && Number.isFinite(y) && x >= 0 && y >= 0 && x < N && y < N; if (!int(N) || N < 40 || N > 140 || !Array.isArray(m.terr) || m.terr.length % 2) return null;
    let sum = 0; for (let i = 0; i < m.terr.length; i += 2) { if (!int(m.terr[i]) || m.terr[i] < 0 || m.terr[i] > 5 || !int(m.terr[i + 1]) || m.terr[i + 1] < 1) return null; sum += m.terr[i + 1]; } if (sum !== N * N) return null;
    const theme = Object.values(MAPS).some((q) => q.theme === m.theme) ? m.theme : 'meadow', seen = new Set();
    const nodes = m.nodes.filter(([t, x, y]) => AMT[t] && int(x) && int(y) && on(x, y) && !seen.has(y * N + x) && seen.add(y * N + x)).map(([t, x, y, a]) => [t, x, y, Math.min(9999, Math.max(1, +a || AMT[t]))]);
    const starts = m.starts.filter((s) => int(s.x) && int(s.y) && s.x >= 7 && s.y >= 7 && s.x < N - 7 && s.y < N - 7).slice(0, 4).map((s) => ({ x: s.x, y: s.y }));
    return { name: String(m.name || 'My map').replace(/[<>&"]/g, '').slice(0, 28), theme, N, terr: m.terr, nodes, starts, sites: (m.sites || []).filter(([x, y]) => on(x, y)).slice(0, 12), beasts: (m.beasts || []).filter((b) => ['deer', 'wolf'].includes(b.t) && on(b.x, b.y)).slice(0, 80).map((b) => ({ t: b.t, x: b.x, y: b.y })) };
  } catch { return null; }
}
export const mapStore = (store) => ({ list() { try { return (JSON.parse(store.get('maps')) || []).map(checkMap).filter(Boolean); } catch { return []; } }, save(L) { return store.set('maps', JSON.stringify(L)); } });

export function editor(root, { store, paintMap, play, close, say }) {
  const maps = mapStore(store); let N, terr, nodes, starts, sites, beasts, theme = 'meadow', name = 'My map', brush = 'water', size = 2, sym = 'half', undo = [], base = null, last = null, down = false;
  const blank = (n) => { N = n; terr = new Uint8Array(n * n); nodes = new Map(); starts = []; sites = []; beasts = []; undo = []; base = null; };
  const load = (m) => { N = m.N; terr = unpack(m); nodes = new Map(m.nodes.map((q) => [q[2] * N + q[1], { t: q[0], tx: q[1], ty: q[2], amt: q[3] }])); starts = m.starts.map((s) => ({ ...s })); sites = m.sites.map((s) => [...s]); beasts = m.beasts.map((b) => ({ ...b })); theme = m.theme; name = m.name; undo = []; base = null; };
  const out = () => ({ name, theme, N, terr: pack(terr), nodes: [...nodes.values()].map((q) => [q.t, q.tx, q.ty, q.amt]), starts, sites, beasts });
  const keep = () => { undo.push(JSON.stringify(out())); if (undo.length > 40) undo.shift(); };
  root.innerHTML = `<div id="ed-side"><h2>Map editor</h2><label>Name<input id="ed-name" maxlength="28"></label><div class="two"><label>Look<select id="ed-theme">${[['meadow', 'Meadow'], ['autumn', 'Autumn'], ['heath', 'Heath'], ['desert', 'Desert'], ['snow', 'Snow']].map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label><label>Mirror<select id="ed-sym"><option value="none">None</option><option value="half">Two ways</option><option value="quad">Four ways</option></select></label></div><div class="opts" id="ed-brush">${BRUSH.map(([k, v]) => `<button type="button" data-k="${k}">${v}</button>`).join('')}</div><label>Brush width <output id="ed-w"></output><input type="range" id="ed-size" min="1" max="9"></label><div class="two"><label>New from<select id="ed-from"><option value="">Empty land</option>${Object.entries(MAPS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}</select></label><label>Size<select id="ed-n">${Object.entries(SIZE).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label></div><div class="row"><button data-a="new" type="button">New map</button><button data-a="undo" type="button">Undo</button></div><p class="note" id="ed-msg" role="status"></p><div class="row"><button class="hot" data-a="play" type="button">Save and play</button><button data-a="save" type="button">Save</button><button data-a="close" type="button">Back</button></div><h3>Your maps</h3><div id="ed-list"></div><label>Share: copy this text, or paste someone else’s<textarea id="ed-code" rows="3" spellcheck="false"></textarea></label><div class="row"><button data-a="code" type="button">Show code</button><button data-a="paste" type="button">Open code</button></div></div><div id="ed-pad"><canvas id="ed-map" aria-label="Map drawing area"></canvas></div>`;
  const $ = (q) => root.querySelector(q), cv = $('#ed-map'), cx = cv.getContext('2d'), K = 8, msg = (t) => { $('#ed-msg').textContent = t; };
  const ui = () => { $('#ed-name').value = name; $('#ed-theme').value = theme; $('#ed-sym').value = sym; $('#ed-size').value = size; $('#ed-w').textContent = size; for (const b of $('#ed-brush').children) b.setAttribute('aria-pressed', b.dataset.k === brush); $('#ed-list').innerHTML = maps.list().map((m, i) => `<div class="row"><button type="button" data-l="${i}">${m.name}</button><button type="button" data-x="${i}" aria-label="Delete ${m.name}">Delete</button></div>`).join('') || '<p class="note">Nothing saved yet.</p>'; };
  let q = 0; const draw = () => { if (!q) q = requestAnimationFrame(paint); };
  function paint() {
    q = 0; if (cv.width !== N * K) cv.width = cv.height = N * K; if (!base || base.width !== N) { base = document.createElement('canvas'); base.width = base.height = N; } const b = base.getContext('2d'); b.putImageData(paintMap(b, terr, N, nodes.values(), theme), 0, 0); cx.imageSmoothingEnabled = false; cx.drawImage(base, 0, 0, N * K, N * K);
    const dot = (x, y, r, c, t) => { cx.fillStyle = c; cx.beginPath(); cx.arc(x * K, y * K, r * K, 0, 7); cx.fill(); cx.lineWidth = 2; cx.strokeStyle = '#241a2b'; cx.stroke(); if (t) { cx.fillStyle = '#241a2b'; cx.font = `800 ${K * 2.4}px sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(t, x * K, y * K + 1); } };
    for (const [x, y] of sites) dot(x, y, 1.5, '#f7eedf'); for (const c of beasts) dot(c.x, c.y, 0.7, c.t === 'deer' ? '#c98a4e' : '#8a8a94'); starts.forEach((s, i) => { cx.strokeStyle = '#ff7d5c'; cx.lineWidth = 2; cx.strokeRect((s.x - 4) * K, (s.y - 4) * K, 8 * K, 8 * K); dot(s.x, s.y, 1.7, '#ff7d5c', i + 1); });
  }
  const twins = (x, y) => { const L = [[x, y]]; if (sym !== 'none') L.push([N - 1 - x, N - 1 - y]); if (sym === 'quad') L.push([N - 1 - y, x], [y, N - 1 - x]); return L; };
  function put(x, y) {
    if (['deer', 'wolf', 'site', 'start'].includes(brush)) return; const r = (size - 1) / 2;
    for (let b = -Math.ceil(r); b <= Math.ceil(r); b++) for (let a = -Math.ceil(r); a <= Math.ceil(r); a++) { if (a * a + b * b > r * r + 0.4) continue; for (const [X, Y] of twins(x + a, y + b)) { if (X < 0 || Y < 0 || X >= N || Y >= N) continue; const i = Y * N + X;
      if (brush === 'erase') { nodes.delete(i); beasts = beasts.filter((c) => Math.hypot(c.x - X, c.y - Y) > 1.2); sites = sites.filter((c) => Math.hypot(c[0] - X, c[1] - Y) > 1.8); starts = starts.filter((c) => Math.hypot(c.x - X, c.y - Y) > 2); }
      else if (brush in TERR) { terr[i] = TERR[brush]; const n = nodes.get(i); if (n && (n.t === 'fish') !== (brush === 'water')) nodes.delete(i); if (brush === 'rock') nodes.delete(i); }
      else { const wet = terr[i] === T.WATER; if (wet !== (brush === 'fish') || terr[i] === T.ROCK || (brush === 'tree' && size > 2 && (X * 7 + Y * 13) % 5 === 0) || (brush === 'fish' && (X + Y * 2) % 5)) continue; nodes.set(i, { t: brush, tx: X, ty: Y, amt: AMT[brush] }); } } }
  }
  function stamp(x, y) { // single things: one per click
    for (const [X, Y] of twins(x, y)) { if (brush === 'start') { if (X < 7 || Y < 7 || X >= N - 7 || Y >= N - 7) { msg('Start points need room: keep them away from the edge.'); continue; } if (starts.some((s) => Math.hypot(s.x - X, s.y - Y) < 14)) { msg('Start points need 14 tiles between them.'); continue; } if (starts.length < 4) starts.push({ x: X, y: Y }); else msg('Four players at most.'); } else if (brush === 'site') { if (sites.length < 12 && !sites.some((s) => Math.hypot(s[0] - X, s[1] - Y) < 5)) sites.push([X + 0.5, Y + 0.5]); } else if (brush === 'deer' || brush === 'wolf') { if (beasts.length < 80) beasts.push({ t: brush, x: X + 0.5, y: Y + 0.5 }); } }
  }
  const at = (e) => { const r = cv.getBoundingClientRect(); return [Math.floor(((e.clientX - r.left) / r.width) * N), Math.floor(((e.clientY - r.top) / r.height) * N)]; };
  cv.onpointerdown = (e) => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic */ } keep(); msg(''); down = true; last = at(e); put(...last); stamp(...last); draw(); };
  cv.onpointermove = (e) => { if (!down) return; const p = at(e), n = Math.max(1, Math.abs(p[0] - last[0]), Math.abs(p[1] - last[1])); for (let i = 1; i <= n; i++) put(Math.round(last[0] + ((p[0] - last[0]) * i) / n), Math.round(last[1] + ((p[1] - last[1]) * i) / n)); last = p; draw(); };
  cv.onpointerup = cv.onpointercancel = () => { down = false; };
  const valid = () => { if (starts.length < 2) { msg('Place at least two start points.'); return false; } return true; };
  const save = () => { const m = checkMap(out()); if (!m) { msg('This map could not be saved.'); return null; } const L = maps.list().filter((q) => q.name !== m.name); L.unshift(m); if (!maps.save(L.slice(0, 12))) { msg('This browser did not allow saving.'); return m; } ui(); msg(`Saved “${m.name}”.`); return m; };
  root.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const { k, a, l, x } = b.dataset; if (k) { brush = k; ui(); } if (l) { load(maps.list()[+l]); ui(); draw(); } if (x) { if (b.textContent !== 'Sure?') { b.textContent = 'Sure?'; return; } const L = maps.list(); L.splice(+x, 1); maps.save(L); ui(); }
    if (a === 'new') { const f = $('#ed-from').value, n = +$('#ed-n').value; keep(); if (f) { const g = generate(f, n, sym === 'quad' ? 4 : 2, rngFrom({ s: (Math.random() * 1e9) | 0 })); load({ name, theme: MAPS[f].theme, N: g.N, terr: pack(g.terr), nodes: g.nodes.map((q) => [q.t, q.tx, q.ty, q.amt]), starts: g.starts.map((s) => ({ x: Math.round(s.x), y: Math.round(s.y) })), sites: g.sites.map((s) => [s.x, s.y]), beasts: g.beasts }); } else blank(n); ui(); draw(); }
    if (a === 'undo') { const u = undo.pop(), rest = undo; if (u) { load(JSON.parse(u)); undo = rest; ui(); draw(); } } if (a === 'save' && valid()) save(); if (a === 'play' && valid()) { const m = save(); if (m) play(m); } if (a === 'close') close();
    if (a === 'code') { $('#ed-code').value = JSON.stringify(checkMap(out())); $('#ed-code').select(); msg('Copy the text below to share this map.'); } if (a === 'paste') { let m = null; try { m = checkMap(JSON.parse($('#ed-code').value)); } catch { /* not a map */ } if (m) { keep(); const u = undo; load(m); undo = u; ui(); draw(); msg(`Opened “${m.name}”.`); } else msg('That text is not a Hearthmarch map.'); }
  };
  root.oninput = (e) => { const { id, value } = e.target; if (id === 'ed-name') name = value.trim() || 'My map'; if (id === 'ed-size') { size = +value; $('#ed-w').textContent = size; } if (id === 'ed-theme') { theme = value; draw(); } if (id === 'ed-sym') sym = value; };
  blank(80); ui(); draw(); void say;
}
