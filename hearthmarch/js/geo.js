// A tiny modelling kit: low-poly shapes with painted vertex colours, merged into one mesh.
// `team: 1` marks faces that take the player's colour.
import * as THREE from '../vendor/three.module.min.js';
const C = new THREE.Color(), V = new THREE.Vector3(), E = new THREE.Euler(), MX = new THREE.Matrix4(), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export class Model {
  constructor(ao = 0.7) { this.p = []; this.c = []; this.t = []; this.ao = ao; this.m = null; seed = 7; }
  at(x, y, z, ry = 0, s = 1) { this.m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s)); return this; }
  home() { this.m = null; return this; }
  tri(a, b, c, col, team = 0, jit = 0.05) {
    C.set(team ? 0xffffff : col); const k = 1 + (rnd() - 0.5) * 2 * jit;
    for (const q of [a, b, c]) { V.set(q[0], q[1], q[2]); if (this.m) V.applyMatrix4(this.m); this.p.push(V.x, V.y, V.z); const s = k * (this.ao + (1 - this.ao) * Math.min(1, Math.max(0, V.y / 0.7))); this.c.push(C.r * s, C.g * s, C.b * s); this.t.push(team); }
  }
  // four corners, counter-clockwise from outside, split into nx * ny painted cells
  quad(a, b, c, d, col, { nx = 1, ny = 1, team = 0, jit = 0.05 } = {}) {
    const P = (u, v) => [0, 1, 2].map((i) => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = P(i / nx, j / ny), q = P((i + 1) / nx, j / ny), r = P((i + 1) / nx, (j + 1) / ny), s = P(i / nx, (j + 1) / ny), k = rnd(); seed = (k * 2147483646 + 1) | 0; const e = seed; this.tri(p, q, r, col, team, jit); seed = e; this.tri(p, r, s, col, team, jit); }
  }
  box(x, y, z, w, h, d, col, o = {}) { // x,z centre; y bottom. taper narrows the top
    const { rx = 0, ry = 0, rz = 0, taper = 1, row = 0 } = o, X = w / 2, Y = h / 2, Z = d / 2, t = taper; let v = [[-X, -Y, Z], [X, -Y, Z], [X, -Y, -Z], [-X, -Y, -Z], [-X * t, Y, Z * t], [X * t, Y, Z * t], [X * t, Y, -Z * t], [-X * t, Y, -Z * t]];
    Q.setFromEuler(E.set(rx, ry, rz)); MX.compose(new THREE.Vector3(x, y + Y, z), Q, ONE); v = v.map((q) => { V.set(...q).applyMatrix4(MX); return [V.x, V.y, V.z]; });
    const s = { ...o, ny: row || 1, nx: row ? Math.max(1, Math.round(w / 0.4)) : 1 }, sz = { ...s, nx: row ? Math.max(1, Math.round(d / 0.4)) : 1 };
    this.quad(v[0], v[1], v[5], v[4], col, s); this.quad(v[1], v[2], v[6], v[5], col, sz); this.quad(v[2], v[3], v[7], v[6], col, s); this.quad(v[3], v[0], v[4], v[7], col, sz); this.quad(v[4], v[5], v[6], v[7], col, o); if (y > 0.05) this.quad(v[3], v[2], v[1], v[0], col, o); return this;
  }
  geo(g, x, y, z, col, o = {}) { const { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = o; g = g.index ? g.toNonIndexed() : g; Q.setFromEuler(E.set(rx, ry, rz)); MX.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(sx, sy, sz)); const a = g.attributes.position; for (let i = 0; i < a.count; i += 3) { const t = [0, 1, 2].map((k) => { V.fromBufferAttribute(a, i + k).applyMatrix4(MX); return [V.x, V.y, V.z]; }); this.tri(...t, col, o.team || 0, o.jit ?? 0.05); } g.dispose(); return this; }
  cyl(x, y, z, r0, r1, h, col, o = {}) { return this.geo(new THREE.CylinderGeometry(r1, r0, h, o.n || 8, o.rows || 1, !!o.open), x, y + h / 2, z, col, o); }
  cone(x, y, z, r, h, col, o = {}) { return this.cyl(x, y, z, r, 0.001, h, col, o); }
  ball(x, y, z, r, col, o = {}) { return this.geo(new THREE.IcosahedronGeometry(r, o.d ?? 1), x, y, z, col, o); }
  ring(x, y, z, r, t, col, o = {}) { return this.geo(new THREE.TorusGeometry(r, t, 5, o.n || 12, o.arc || Math.PI * 2), x, y, z, col, o); }
  // gable roof: ridge along x (or z), overhanging by e, painted in tile rows
  gable(x, y, z, w, h, d, col, o = {}) {
    const { along = 'x', wall = null, rows = 4, sag = 0 } = o, L = along === 'x' ? w / 2 : d / 2, S = along === 'x' ? d / 2 : w / 2, P = (l, s, u) => (along === 'x' ? [x + l, y + u, z + s] : [x + s, y + u, z - l]), nx = Math.max(2, Math.round(L * 3)), t = 0.07;
    const prof = [...Array(rows + 1)].map((_, i) => { const k = i / rows; return [S * (1 - k), h * (sag ? Math.pow(k, 1 + sag) : k)]; });
    for (let i = 0; i < rows; i++) { const [s0, u0] = prof[i], [s1, u1] = prof[i + 1], op = { nx, ny: 1, jit: o.jit ?? 0.09, team: o.team };
      this.quad(P(-L, s0, u0), P(L, s0, u0), P(L, s1, u1), P(-L, s1, u1), col, op); this.quad(P(L, -s0, u0), P(-L, -s0, u0), P(-L, -s1, u1), P(L, -s1, u1), col, op);
      this.quad(P(L, s0, u0 - t), P(-L, s0, u0 - t), P(-L, s1, u1 - t), P(L, s1, u1 - t), 0x3a2a20, {}); this.quad(P(-L, -s0, u0 - t), P(L, -s0, u0 - t), P(L, -s1, u1 - t), P(-L, -s1, u1 - t), 0x3a2a20, {}); 
      for (const e of [-1, 1]) { const f = o.trim ?? 0x4a3526, a = P(e * L, s0, u0 - t), b = P(e * L, s0, u0 + 0.02), c = P(e * L, s1, u1 + 0.02), g = P(e * L, s1, u1 - t), a2 = P(e * L, -s0, u0 - t), b2 = P(e * L, -s0, u0 + 0.02), c2 = P(e * L, -s1, u1 + 0.02), g2 = P(e * L, -s1, u1 - t); if (e > 0) { this.quad(a, g, c, b, f); this.quad(b2, c2, g2, a2, f); this.quad(a, b, c, g, f); this.quad(a2, g2, c2, b2, f); } else { this.quad(b, c, g, a, f); this.quad(a2, g2, c2, b2, f); this.quad(a, g, c, b, f); this.quad(b2, c2, g2, a2, f); } } }
    if (wall) { const l = L - (o.over ?? 0.2), s = S - 0.12; for (const e of [-1, 1]) { const a = P(e * l, s, 0), b = P(e * l, -s, 0), c = P(e * l, 0, h * 0.93); if (e > 0) this.tri(a, b, c, wall); else this.tri(b, a, c, wall); } }
    return this;
  }
  // hipped or pyramid roof as stacked rings. curve > 1 gives sweeping eaves, lift raises the corners
  hip(x, y, z, w, h, d, col, o = {}) {
    const { rows = 4, ridge = 0, curve = 1, lift = 0, top = 0 } = o, R = (k) => { const q = 1 - k, W = ((w / 2 - ridge) * q + ridge) * (1 - top) + (w / 2) * top, D = ((d / 2) * q) * (1 - top) + (d / 2) * top, u = y + h * Math.pow(k, curve), l = lift * q * q, m = -lift * 0.15 * q; return [[-W, u + l, D], [0, u + m, D], [W, u + l, D], [W, u + m, 0], [W, u + l, -D], [0, u + m, -D], [-W, u + l, -D], [-W, u + m, 0]].map((p) => [p[0] + x, p[1], p[2] + z]); };
    for (let i = 0; i < rows; i++) { const a = R(i / rows), b = R((i + 1) / rows); for (let j = 0; j < 8; j++) { const n = (j + 1) % 8; this.quad(a[j], a[n], b[n], b[j], col, { nx: Math.max(1, Math.round(w / 1.2)), jit: o.jit ?? 0.09, team: o.team }); } }
    const a = R(0); for (let j = 0; j < 8; j++) { const n = (j + 1) % 8; this.tri(a[n], a[j], [x, y + 0.02, z], o.under ?? 0x4a3526); } if (top) { const b = R(1); for (let j = 0; j < 8; j++) this.tri(b[j], b[(j + 1) % 8], [x, y + h, z], col); } return this;
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('team', new THREE.Float32BufferAttribute(this.t, 1)); g.computeVertexNormals(); return g; }
}
