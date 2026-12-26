// Random maps. Terrain codes: 0 ground, 1 bare earth, 2 water, 3 ford, 4 rock, 5 ice.
export const T = { GROUND: 0, EARTH: 1, WATER: 2, FORD: 3, ROCK: 4, ICE: 5 };

export function rngFrom(state) { // small seeded generator; state = {s: number} so it can be saved
  return () => {
    let t = (state.s = (state.s + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeNoise(rng) {
  const g = new Float32Array(4096).map(() => rng());
  const at = (x, y) => g[((x * 73 + y * 151) ^ (x * y * 7)) & 4095];
  const sm = (t) => t * t * (3 - 2 * t);
  const n = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  return (x, y) => n(x + 40, y + 40) * 0.6 + n(x * 2.1 + 90, y * 2.1 + 90) * 0.28 + n(x * 4.3 + 7, y * 4.3 + 7) * 0.12;
}

export function generate(mapId, N, count, rng) {
  const terr = new Uint8Array(N * N), used = new Uint8Array(N * N), nodes = [];
  const noise = makeNoise(rng), I = (x, y) => y * N + x, inb = (x, y, m = 1) => x >= m && y >= m && x < N - m && y < N - m;
  const c = N / 2, starts = [];
  const a0 = mapId === 'twinfords' || mapId === 'saltmere' ? Math.PI * 0.25 : rng() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const a = a0 + (i / count) * Math.PI * 2, R = c - 15;
    // push toward the corners so that big maps use their space
    const k = Math.min(1.18, 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))));
    starts.push(count === 1 ? { x: c, y: c } : { x: Math.round(c + Math.cos(a) * R * k), y: Math.round(c + Math.sin(a) * R * k) });
  }
  const dStart = (x, y) => Math.min(...starts.map((s) => Math.hypot(s.x - x, s.y - y)));

  // --- terrain
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = I(x, y), n = noise(x / 11, y / 11), ds = dStart(x, y);
    if (n > 0.62) terr[i] = T.EARTH;
    if (mapId === 'twinfords') {
      const u = (x - y) / Math.SQRT2, v = (x + y - N) / Math.SQRT2; // the river runs across the diagonal
      const d = Math.abs(v - Math.sin(u / 11) * 6 - (noise(u / 14 + 30, 3) - 0.5) * 8);
      if (d < 3.4 && ds > 11) terr[i] = [-0.3, 0.02, 0.33].some((f) => Math.abs(u - f * N) < 3.2) ? T.FORD : T.WATER;
      else if (d < 4.8) terr[i] = T.EARTH;
    }
    if (mapId === 'ashenpass') {
      const m = Math.abs(noise(x / 17 + 50, y / 17 + 50) - 0.5);
      if (m < 0.032 && noise(x / 5, y / 5 + 80) > 0.36 && ds > 13) terr[i] = T.ROCK;
    }
    if (mapId === 'sunscour') {
      const m = noise(x / 9 + 20, y / 9 + 70);
      if (m > 0.74 && ds > 12) terr[i] = T.WATER; else if (m < 0.24 && ds > 13) terr[i] = T.ROCK;
    }
    if (mapId === 'frostmere') {
      const d = Math.hypot(x - c, y - c) + (noise(x / 7, y / 7) - 0.5) * 9;
      if (d < N * 0.2) terr[i] = T.ICE;
    }
    if (mapId === 'saltmere') {
      const wob = (noise(x / 8, y / 8) - 0.5) * 9, isle = Math.min(ds - N * 0.19, Math.hypot(x - c, y - c) - N * 0.115, ...[0, 1, 2, 3].map((k) => { const q = a0 + Math.PI / 4 * (count > 2 ? 1 : 2) + k * Math.PI / 2; return Math.hypot(x - c - Math.cos(q) * N * 0.36, y - c - Math.sin(q) * N * 0.36) - N * 0.07; }));
      if (isle + wob * 0.5 > 0 && ds > 12) terr[i] = T.WATER; else if (isle + wob * 0.5 > -1.6 && ds > 9) terr[i] = T.EARTH;
    }
    if (mapId === 'gannetbay') {
      const d = Math.hypot(x - c, y - c) + (noise(x / 9, y / 9) - 0.5) * 10; if (d < N * 0.27 && ds > 11) terr[i] = d < N * 0.055 ? T.GROUND : T.WATER; else if (d < N * 0.29) terr[i] = T.EARTH;
    }
    if (mapId === 'larkfield' && noise(x / 8 + 11, y / 8 + 61) > 0.79 && ds > 13) terr[i] = T.WATER;
  }

  // --- resources
  const free = (x, y) => inb(x, y) && !used[I(x, y)] && (terr[I(x, y)] === T.GROUND || terr[I(x, y)] === T.EARTH);
  const put = (t, x, y, amt) => { if (!free(x, y)) return false; used[I(x, y)] = 1; nodes.push({ t, tx: x, ty: y, amt }); return true; };
  const patch = (t, cx, cy, num, amt) => { // grow a compact blob
    const open = [[Math.round(cx), Math.round(cy)]]; let guard = 0;
    while (num > 0 && open.length && guard++ < 400) {
      const [x, y] = open.splice(Math.floor(rng() * open.length), 1)[0];
      if (put(t, x, y, amt)) { num--; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) open.push([x + a, y + b]); }
      else if (guard < 40) open.push([x + Math.floor(rng() * 3) - 1, y + Math.floor(rng() * 3) - 1]);
    }
  };
  for (const s of starts) for (let y = -4; y < 4; y++) for (let x = -4; x < 4; x++) if (inb(s.x + x, s.y + y)) { used[I(s.x + x, s.y + y)] = 1; terr[I(s.x + x, s.y + y)] = T.GROUND; }
  const spot = (s, a, d) => { // stay on the map even when the hall is near an edge
    for (let k = 0; k < 24; k++) { const x = s.x + Math.cos(a + k * 0.27) * d, y = s.y + Math.sin(a + k * 0.27) * d; if (inb(Math.round(x), Math.round(y), 4) && free(Math.round(x), Math.round(y))) return [x, y]; }
    return [s.x + Math.cos(a) * 7, s.y + Math.sin(a) * 7];
  };
  const rich = mapId === 'sunscour' ? 1.35 : 1;
  for (const s of starts) { // the same starting supplies for everyone, at the same distances
    const a = rng() * 6.28;
    patch('berry', ...spot(s, a, 7), 7, 170);
    patch('silver', ...spot(s, a + 1.6, 8.5), 5, 480 * rich);
    patch('stone', ...spot(s, a + 2.8, 9), 4, 420);
    patch('tree', ...spot(s, a + 4, 8.5), 16, 110);
    patch('tree', ...spot(s, a + 5.1, 10), 18, 110);
    patch('berry', ...spot(s, a + 0.8, 14), 6, 170);
    patch('silver', ...spot(s, a + 3.4, 17), 5, 520 * rich);
    patch('stone', ...spot(s, a + 5.6, 17), 4, 420);
    patch('tree', ...spot(s, a + 2.3, 14), 22, 110);
  }
  const far = (n, d) => { for (let k = 0; k < 60; k++) { const x = 5 + rng() * (N - 10), y = 5 + rng() * (N - 10); if (dStart(x, y) > d && free(Math.round(x), Math.round(y))) n(x, y), k = 99; } };
  const area = (N * N) / 6400;
  for (let k = 0; k < 4 * area; k++) far((x, y) => patch('silver', x, y, 5, 600 * rich), 19);
  for (let k = 0; k < (mapId === 'ashenpass' ? 5 : 2.5) * area; k++) far((x, y) => patch('stone', x, y, 4, 500), 19);
  for (let k = 0; k < 3 * area; k++) far((x, y) => patch('berry', x, y, 6, 170), 16);
  const wood = { saltmere: 0.52, gannetbay: 0.62, larkfield: 0.65, twinfords: 0.6, ashenpass: 0.62, sunscour: 0.7, frostmere: 0.52 }[mapId];
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const n = noise(x / 6.5 + 200, y / 6.5 + 120), ds = dStart(x, y); let need = wood;
    if (mapId === 'sunscour') { let wet = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (inb(x + a, y + b) && terr[I(x + a, y + b)] === T.WATER) wet = 1; if (wet) need = 0.42; }
    if (ds > 12 && ((n > need && rng() < 0.88) || rng() < 0.006)) put('tree', x, y, 110);
  }

  // --- make sure that everybody can reach everybody
  const block = (i) => terr[i] === T.WATER || terr[i] === T.ROCK;
  const nodeAt = new Map(nodes.map((n) => [I(n.tx, n.ty), n]));
  const flood = () => {
    const seen = new Uint8Array(N * N), q = [I(starts[0].x, starts[0].y)]; seen[q[0]] = 1;
    while (q.length) { const i = q.pop(), x = i % N, y = (i / N) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = I(x + a, y + b); if (inb(x + a, y + b, 0) && !seen[j] && !block(j) && !nodeAt.has(j)) { seen[j] = 1; q.push(j); } } }
    return seen;
  };
  const naval = mapId === 'saltmere';
  if (!naval) for (const s of starts.slice(1)) if (!flood()[I(s.x, s.y)]) {
    const o = starts[0], L = Math.ceil(Math.hypot(s.x - o.x, s.y - o.y) * 2);
    for (let k = 0; k <= L; k++) { const px = o.x + ((s.x - o.x) * k) / L, py = o.y + ((s.y - o.y) * k) / L;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = Math.round(px + a), y = Math.round(py + b); if (!inb(x, y)) continue; const i = I(x, y); if (terr[i] === T.WATER) terr[i] = T.FORD; if (terr[i] === T.ROCK) terr[i] = T.EARTH; nodeAt.delete(i); } }
  }

  // --- standing stones: neutral sites that pay silver to whoever holds them
  const sites = [], seen = flood(), want = count > 2 ? 4 : 3;
  for (let k = 0; k < 900 && sites.length < want; k++) {
    const x = 8 + Math.floor(rng() * (N - 16)), y = 8 + Math.floor(rng() * (N - 16)), i = I(x, y);
    const ds = starts.map((s) => Math.hypot(s.x - x, s.y - y)).sort((a, b) => a - b);
    if ((!seen[i] && !naval) || terr[i] >= 2 || ds[0] < 19 || ds.length > 1 && ds[1] - ds[0] > 12 + k / 40 || sites.some((s) => Math.hypot(s.x - x, s.y - y) < N / 5)) continue;
    if (naval && [-2, 0, 2].some((a) => [-2, 0, 2].some((b) => terr[I(x + a, y + b)] === T.WATER))) continue;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const j = I(x + a, y + b); nodeAt.delete(j); if (terr[j] !== T.ICE) terr[j] = T.EARTH; }
    sites.push({ x: x + 0.5, y: y + 0.5, o: -1, prog: 0 });
  }
  // --- fish and wildlife
  for (let k = 0, n = 0; k < 700 && n < 9 * area; k++) { const x = 3 + Math.floor(rng() * (N - 6)), y = 3 + Math.floor(rng() * (N - 6)); let ok = true; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (terr[I(x + a, y + b)] !== T.WATER || nodeAt.has(I(x + a, y + b))) ok = false; if (ok) { nodeAt.set(I(x, y), { t: 'fish', tx: x, ty: y, amt: 380 }); n++; } }
  const beasts = [], open = (x, y) => { const i = I(Math.floor(x), Math.floor(y)); return inb(Math.floor(x), Math.floor(y), 2) && terr[i] < 2 && !nodeAt.has(i); };
  const herd = (t, x, y, n) => { for (let k = 0, m = 0; k < 40 && m < n; k++) { const a = x + (rng() - 0.5) * 5, b = y + (rng() - 0.5) * 5; if (open(a, b)) { beasts.push({ t, x: a, y: b }); m++; } } };
  for (const s of starts) { const a = rng() * 6.28; for (let k = 0; k < 20; k++) { const x = s.x + Math.cos(a + k) * 11, y = s.y + Math.sin(a + k) * 11; if (open(x, y)) { herd('deer', x, y, 4); break; } } }
  for (let k = 0; k < 3 * area; k++) far((x, y) => open(x, y) && herd('deer', x, y, 4), 17);
  for (let k = 0; k < 2.4 * area; k++) far((x, y) => open(x, y) && herd('wolf', x, y, 2 + Math.floor(rng() * 2)), 22);
  return { beasts, N, terr, nodes: [...nodeAt.values()], starts, sites, theme: mapId };
}
