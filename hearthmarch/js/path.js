// Grid A* toward a rectangle. Returns waypoints, or the way to the nearest reachable tile.
let N = 0, g, f, from, stamp, closed, gen = 0, heap, hn = 0;
function size(n) {
  if (n === N) return;
  N = n; const m = n * n; g = new Float32Array(m); f = new Float32Array(m); from = new Int32Array(m); stamp = new Uint32Array(m); closed = new Uint32Array(m); heap = new Int32Array(m * 8); gen = 0;
}
function push(i) { let k = hn++; while (k > 0) { const p = (k - 1) >> 1; if (f[heap[p]] <= f[i]) break; heap[k] = heap[p]; k = p; } heap[k] = i; }
function pop() { const r = heap[0], x = heap[--hn]; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= hn) break; if (c + 1 < hn && f[heap[c + 1]] < f[heap[c]]) c++; if (f[heap[c]] >= f[x]) break; heap[k] = heap[c]; k = c; } heap[k] = x; return r; }

export function rectDist(x, y, R) { const dx = Math.max(R[0] - x, 0, x - R[2]), dy = Math.max(R[1] - y, 0, y - R[3]); return Math.hypot(dx, dy); }

// R = [x0,y0,x1,y1] in tiles (inclusive); reach 0 = stand inside, 1 = stand next to it.
export function findPath(n, block, team, sx, sy, R, reach, maxNodes = 7000) {
  size(n); gen++; hn = 0;
  const ok = (i) => block[i] === 0 || block[i] === 2 + team;
  const h = (x, y) => { const dx = Math.max(R[0] - reach - x, 0, x - R[2] - reach), dy = Math.max(R[1] - reach - y, 0, y - R[3] - reach); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  const s = sy * n + sx; g[s] = 0; f[s] = h(sx, sy); from[s] = -1; stamp[s] = gen; push(s);
  let best = s, bh = f[s], count = 0, found = false;
  while (hn && count < maxNodes) {
    const i = pop(); if (closed[i] === gen) continue; closed[i] = gen; count++;
    const x = i % n, y = (i / n) | 0, hh = h(x, y);
    if (hh < bh) { bh = hh; best = i; }
    if (hh === 0) { best = i; found = true; break; }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
      const j = Y * n + X; if (closed[j] === gen || !ok(j)) continue;
      if (dx && dy && (!ok(y * n + X) || !ok(Y * n + x))) continue;
      const c = g[i] + (dx && dy ? 1.414 : 1);
      if (stamp[j] !== gen || c < g[j] - 1e-4) { stamp[j] = gen; g[j] = c; f[j] = c + h(X, Y) * 1.001; from[j] = i; if (hn < heap.length) push(j); }
    }
  }
  const rev = []; for (let i = best; i !== -1; i = from[i]) rev.push([(i % n) + 0.5, ((i / n) | 0) + 0.5]);
  rev.reverse();
  // string-pull: drop corners that can be walked past in a straight line
  const out = []; let a = 0;
  while (a < rev.length - 1) { let b = Math.min(rev.length - 1, a + 14); while (b > a + 1 && !clearLine(n, block, team, rev[a][0], rev[a][1], rev[b][0], rev[b][1])) b--; out.push(rev[b]); a = b; }
  return { pts: out, found };
}
export function clearLine(n, block, team, x0, y0, x1, y1, w = 0.28) {
  const L = Math.hypot(x1 - x0, y1 - y0); if (L < 0.01) return true;
  const ux = (x1 - x0) / L, uy = (y1 - y0) / L, k = Math.ceil(L / 0.3);
  for (let i = 0; i <= k; i++) { const px = x0 + ((x1 - x0) * i) / k, py = y0 + ((y1 - y0) * i) / k;
    for (const o of [-w, w]) { const X = Math.floor(px - uy * o), Y = Math.floor(py + ux * o); if (X < 0 || Y < 0 || X >= n || Y >= n) return false; const b = block[Y * n + X]; if (b !== 0 && b !== 2 + team) return false; } }
  return true;
}
