// Draws a Sim with three.js. Everything that moves is instanced, so big armies stay cheap.
import * as THREE from '../vendor/three.module.min.js';
import { BUILDINGS, UNITS, COLORS, themeOf, DT, ABILITIES } from './data.js';
import { T, makeNoise, rngFrom } from './mapgen.js';
import { buildingGeo, scaffold } from './buildings3d.js';
import { unitParts, TREES, nodeGeo, siteGeo, projGeo } from './units3d.js';
import { Model } from './geo.js';

const THEMES = {
  meadow: { g: [0x7fae4a, 0x8fbb55, 0x6f9f42], e: 0xb99a66, rock: 0x8f8a80, water: 0x2f86a8, sky: 0xdfeeff, sun: 0xfff0d2, trees: ['oak', 'oak', 'oak'], tuft: 0x5f9438, dot: 0xf6e27a },
  autumn: { g: [0xa3a34c, 0xb3a552, 0x8f9a45], e: 0xa88559, rock: 0x8f867c, water: 0x3a7d98, sky: 0xe8e6f2, sun: 0xffe6bd, trees: ['maple', 'maple', 'oak'], tuft: 0xb8963a, dot: 0xd9632a },
  heath: { g: [0x8d8f58, 0x9a8a63, 0x7a8a50], e: 0x8f7a63, rock: 0x6f6a72, water: 0x3a6f88, sky: 0xdfe4ee, sun: 0xffeed8, trees: ['pine', 'oak', 'pine'], tuft: 0x9a5f86, dot: 0xb87ab0 },
  desert: { g: [0xdcbc80, 0xe4c78e, 0xd2ad70], e: 0xc99a62, rock: 0xb07a52, water: 0x2f9aa0, sky: 0xeaf0ff, sun: 0xfff1cf, trees: ['palm', 'palm', 'palm'], tuft: 0x9a9a4a, dot: 0xc9b060 },
  snow: { g: [0xe9eff5, 0xf2f6fa, 0xdce6ee], e: 0xb3aca4, rock: 0x7f8794, water: 0x4f8fb0, sky: 0xdbe8fb, sun: 0xfff2e2, trees: ['pine', 'pine', 'pine'], tuft: 0xb8c4b0, dot: 0xffffff },
};
const WET = { meadow: 'rain', autumn: 'rain', heath: 'rain', desert: 'dust', snow: 'snow' }, SEA = -0.17;
const DAY = [[0, 0xffc890, 0xffd9c0, 0.72, 0.85], [0.08, 0xffe2b8, 0xffffff, 1, 1], [0.5, 0xffffff, 0xffffff, 1, 1], [0.62, 0xffa866, 0xffcdb0, 0.85, 0.85], [0.7, 0x7d8fd6, 0x9aa6e0, 0.52, 0.8], [0.93, 0x7d8fd6, 0x9aa6e0, 0.52, 0.8], [1, 0xffc890, 0xffd9c0, 0.72, 0.85]].map(([t, a, b, s, h]) => ({ t, a: new THREE.Color(a), b: new THREE.Color(b), s, h })); // time of day: sun and sky tint, sun and sky strength
const HIDDEN = new THREE.Color(0x241a2b);
const _m = new THREE.Matrix4(), _b = new THREE.Matrix4(), _l = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _v = new THREE.Vector3();
const teamColors = COLORS.map((c) => new THREE.Color(c.hex));

class Pool { // one InstancedMesh that is refilled every frame
  constructor(scene, geo, mat, { shadow = true, order = 0 } = {}) { this.scene = scene; this.geo = geo; this.mat = mat; this.shadow = shadow; this.order = order; this.cap = 0; this.n = 0; }
  add(m, col) {
    if (this.n >= this.cap) { const old = this.mesh; this.cap = Math.max(8, this.cap * 2); const k = new THREE.InstancedMesh(this.geo, this.mat, this.cap); k.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3).fill(1), 3); k.frustumCulled = false; k.castShadow = this.shadow; k.receiveShadow = this.shadow; k.renderOrder = this.order; if (old) { k.instanceMatrix.array.set(old.instanceMatrix.array); k.instanceColor.array.set(old.instanceColor.array); this.scene.remove(old); old.dispose(); } this.mesh = k; this.scene.add(k); }
    this.mesh.setMatrixAt(this.n, m); const a = this.mesh.instanceColor.array, i = this.n * 3; a[i] = col.r; a[i + 1] = col.g; a[i + 2] = col.b; this.n++;
  }
  flush() { if (this.mesh) { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; } this.n = 0; }
  drop() { if (this.mesh) { this.scene.remove(this.mesh); this.mesh.dispose(); } }
}

export class View {
  constructor(canvas) {
    this.canvas = canvas; this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap; this.scene = new THREE.Scene(); this.scene.background = HIDDEN.clone();
    this.cam = new THREE.PerspectiveCamera(32, 1, 1, 220); this.t = { x: 0, z: 0 }; this.dist = 24; this.yaw = Math.PI / 4; this.pitch = 0.9;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x6a5a4a, 1.5); this.sun = new THREE.DirectionalLight(0xffffff, 2.3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03; this.scene.add(this.hemi, this.sun, this.sun.target);
    this.u = { fogTex: { value: null }, mapN: { value: 1 }, fogOn: { value: 1 }, time: { value: 0 }, dark: { value: HIDDEN } };
    this.mat = this.patch(new THREE.MeshLambertMaterial({ vertexColors: true })); this.fx = new THREE.MeshBasicMaterial({}); this.ui = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthTest: false }); this.ringMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); this.ghostMat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.6 });
    this.geos = {}; this.rigs = {}; this.pools = {}; this.parts = []; this.dead = []; this.marks = []; this.bolts = []; this.flash = 0; this.mem = new Map(); this.time = 0; this.sel = new Set(); this.quality = 1; this.thumbs = {}; this.world = []; this.cycle = true; this.weatherOn = true; this.wet = 0; this.night = 0;
  }
  patch(mat, extra = '') {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float team; varying vec3 vWP;').replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n vColor.xyz = color * mix(vec3(1.0), instanceColor, team);\n#endif')
        .replace('#include <project_vertex>', '#include <project_vertex>\n vec4 wq = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n wq = instanceMatrix * wq;\n#endif\n vWP = (modelMatrix * wq).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; uniform sampler2D fogTex; uniform float mapN, fogOn, time; uniform vec3 dark;
        float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + extra)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n if (fogOn > 0.5) { float v = texture2D(fogTex, vWP.xz / mapN).r; float g = dot(gl_FragColor.rgb, vec3(0.3, 0.5, 0.2)); vec3 mem = mix(vec3(g), gl_FragColor.rgb, 0.45) * 0.5; gl_FragColor.rgb = v < 0.5 ? mix(dark, mem, smoothstep(0.05, 0.5, v)) : mix(mem, gl_FragColor.rgb, smoothstep(0.5, 0.95, v)); }`);
    };
    mat.customProgramCacheKey = () => 'hm' + extra.length; return mat;
  }
  pool(key, geo, mat = this.mat, o) { return (this.pools[key] ||= new Pool(this.scene, geo(), mat, o)); }
  geoOf(key, fn) { return (this.geos[key] ||= fn()); }

  setSim(sim) {
    this.sim = sim; for (const o of this.world) { this.scene.remove(o); o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); } this.world = []; for (const k in this.pools) this.pools[k].drop(); this.pools = {}; this.parts = []; this.dead = []; this.marks = []; this.mem.clear(); this.sel.clear();
    const S = sim.S, N = S.N, th = (this.theme = THEMES[themeOf(S.cfg)]); this.N = N;
    this.hemi.color.set(th.sky); this.sun.color.set(th.sun); this.fog = new Float32Array(N * N); this.fogPix = new Uint8Array(N * N); this.u.fogTex.value?.dispose(); const ft = new THREE.DataTexture(this.fogPix, N, N, THREE.RedFormat); ft.unpackAlignment = 1; ft.magFilter = ft.minFilter = THREE.LinearFilter; this.u.fogTex.value = ft; this.u.mapN.value = N;
    this.wetKind = WET[themeOf(S.cfg)]; this.wet = 0; this.sky0 = new THREE.Color(th.sky); this.sun0 = new THREE.Color(th.sun); this.goal = null; this.terrain(sim, th); this.nature(sim, th); this.fogStep(1);
  }
  terrain(sim, th) {
    const N = this.N, R = 2, M = N * R + 1, noise = (this.noise = makeNoise(rngFrom({ s: sim.S.cfg.seed * 31 + 5 }))), pos = new Float32Array(M * M * 3), col = new Float32Array(M * M * 3), idx = []; this.M = M; this.H = new Float32Array(M * M);
    const tr = (x, y) => sim.terr[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))], c = new THREE.Color(), d = new THREE.Color(), g = th.g.map((q) => new THREE.Color(q)), earth = new THREE.Color(th.e), rock = new THREE.Color(th.rock), ice = new THREE.Color(0xbfe0ee), bed = new THREE.Color(th.e).multiplyScalar(0.7);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const x = i / R, y = j / R, k = j * M + i, land = 0.05 + noise(x / 11, y / 11) * 0.26; let h = 0; c.setRGB(0, 0, 0); let w = 0;
      const n1 = noise(x / 5 + 9, y / 5), n2 = noise(x / 1.7, y / 1.7 + 40);
      for (const [a, b] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) { const t = tr(Math.floor(x + a), Math.floor(y + b)); w++;
        if (t === T.WATER) { h -= 0.75; d.copy(bed); } else if (t === T.FORD) { h -= 0.16; d.copy(earth).lerp(rock, 0.3); } else if (t === T.ROCK) { h += 1 + n2 * 2.3; d.copy(rock).multiplyScalar(0.75 + n2 * 0.55); } else if (t === T.ICE) { h -= 0.02; d.copy(ice).lerp(g[1], n1 * 0.35); } else { h += land; d.copy(g[0]).lerp(g[1], n1).lerp(g[2], n2 * 0.6); if (t === T.EARTH) d.lerp(earth, 0.7); }
        c.r += d.r; c.g += d.g; c.b += d.b; }
      this.H[k] = h / w; pos[k * 3] = x; pos[k * 3 + 1] = h / w; pos[k * 3 + 2] = y; col[k * 3] = c.r / w; col[k * 3 + 1] = c.g / w; col[k * 3 + 2] = c.b / w;
      if (i < M - 1 && j < M - 1) idx.push(k, k + M, k + 1, k + 1, k + M, k + M + 1);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('team', new THREE.BufferAttribute(new Float32Array(M * M), 1)); geo.setIndex(idx); geo.computeVertexNormals();
    this.groundMat ||= this.patch(new THREE.MeshLambertMaterial({ vertexColors: true }), 'diffuseColor.rgb *= 0.86 + 0.16 * ns(vWP.xz * 3.1) + 0.14 * ns(vWP.xz * 11.0);');
    const mesh = new THREE.Mesh(geo, this.groundMat); mesh.receiveShadow = true; this.scene.add(mesh); this.world.push(mesh);
    const wg = new THREE.PlaneGeometry(N, N); wg.rotateX(-Math.PI / 2); wg.translate(N / 2, -0.2, N / 2); wg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(1), 3)); wg.setAttribute('team', new THREE.BufferAttribute(new Float32Array(4), 1));
    this.waterMat ||= this.patch(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.82 }), 'float rp = ns(vWP.xz * 1.6 + time * 0.35) * 0.6 + ns(vWP.xz * 4.0 - time * 0.5) * 0.4; diffuseColor.rgb *= 0.8 + rp * 0.45; diffuseColor.rgb += smoothstep(0.72, 0.78, rp) * 0.22;'); this.waterMat.color.set(th.water);
    const wm = new THREE.Mesh(wg, this.waterMat); wm.receiveShadow = true; this.scene.add(wm); this.world.push(wm);
  }
  height(x, y) { const M = this.M, X = Math.min(M - 1.001, Math.max(0, x * 2)), Y = Math.min(M - 1.001, Math.max(0, y * 2)), i = X | 0, j = Y | 0, a = X - i, b = Y - j, H = this.H, k = j * M + i; return Math.max(-0.2, (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + M] * (1 - a) + H[k + M + 1] * a) * b); }
  // light follows the match clock (one day lasts eight minutes); weather comes and goes with the seed
  sky(dt) {
    const S = this.sim.S, k = this.cycle && !this.menu ? (S.t / 480 + 0.1) % 1 : 0.3; let i = 0; while (DAY[i + 1].t < k) i++; const a = DAY[i], b = DAY[i + 1], q = (k - a.t) / (b.t - a.t), mix = (x, y) => x + (y - x) * q, dim = 1 - this.wet * 0.28;
    this.sun.color.copy(a.a).lerp(b.a, q).multiply(this.sun0); this.hemi.color.copy(a.b).lerp(b.b, q).multiply(this.sky0); this.sun.intensity = 2.3 * mix(a.s, b.s) * dim; this.hemi.intensity = 1.5 * mix(a.h, b.h) * (1 - this.wet * 0.08); this.night = Math.max(0, Math.min(1, (0.85 - mix(a.s, b.s)) * 3.2));
    const blk = Math.floor(S.t / 75), h = Math.abs(Math.sin(blk * 12.9898 + S.cfg.seed * 0.137) * 43758.5453) % 1, want = this.weatherOn && !this.menu && blk > 0 && h > 0.68 ? 0.45 + (h - 0.68) * 1.7 : 0; this.wet += (want - this.wet) * Math.min(1, dt * 0.25); if (this.wet < 0.01 && !want) { if (this.drops) this.drops.visible = false; return; }
    const kind = this.wetKind, n = 1100; if (!this.drops || this.drops.kind !== kind) { if (this.drops) { this.scene.remove(this.drops); this.drops.geometry.dispose(); this.drops.material.dispose(); } const g = new THREE.BufferGeometry(), line = kind !== 'snow'; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * (line ? 6 : 3)), 3)); this.drops = line ? new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: kind === 'rain' ? 0xcfe2f2 : 0xe8c890, transparent: true, depthWrite: false })) : new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.13, transparent: true, depthWrite: false })); this.drops.kind = kind; this.drops.frustumCulled = false; this.drops.renderOrder = 8; this.scene.add(this.drops); this.seedD = Float32Array.from({ length: n * 3 }, () => Math.random()); }
    this.drops.visible = true; this.drops.material.opacity = Math.min(1, this.wet * 1.3) * (kind === 'rain' ? 0.5 : kind === 'dust' ? 0.42 : 0.9); const P = this.drops.geometry.attributes.position, p = P.array, R = this.dist * 0.8 + 6, T = this.time, s = this.seedD, m = Math.floor(n * Math.min(1, 0.35 + this.wet)), wrap = (v) => v - Math.floor(v);
    for (let i = 0; i < m; i++) { const a = s[i * 3], b = s[i * 3 + 1], c = s[i * 3 + 2]; let x, y, z, dx = 0, dy = 0; if (kind === 'rain') { y = 13 * (1 - wrap(c + T * (1.3 + a * 0.4))); dx = 0.05; dy = 0.55; x = a - y * 0.004; z = b; } else if (kind === 'snow') { y = 11 * (1 - wrap(c + T * (0.11 + a * 0.06))); x = a + Math.sin(T * 0.8 + i) * 0.012; z = b + Math.cos(T * 0.6 + i * 2) * 0.012; } else { y = 0.3 + c * c * 5; x = a + T * (0.22 + b * 0.12); z = b + Math.sin(T + i) * 0.004; dx = -1.1; dy = 0.02; }
      x = this.t.x + (wrap(x - this.t.x / (2 * R)) - 0.5) * 2 * R; z = this.t.z + (wrap(z - this.t.z / (2 * R)) - 0.5) * 2 * R; if (kind === 'snow') { p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; } else { const j = i * 6; p[j] = x; p[j + 1] = y; p[j + 2] = z; p[j + 3] = x + dx; p[j + 4] = y + dy; p[j + 5] = z; } }
    this.drops.geometry.setDrawRange(0, kind === 'snow' ? m : m * 2); P.needsUpdate = true;
  }
  nature(sim, th) {
    const groups = {}; this.resAt = new Map(); const add = (key, id, x, y, s, r) => (groups[key] ||= []).push({ id, x, y, s, r }); const h = (id) => ((id * 9301 + 49297) % 233280) / 233280;
    for (const r of sim.res.values()) { if (r.t === 'meat') continue; const q = h(r.id), v = Math.floor(q * 3); add(r.t === 'tree' ? 'tree' + v : r.t + (v % 2), r.id, r.x + (r.t === 'tree' ? (h(r.id + 7) - 0.5) * 0.4 : 0), r.y + (r.t === 'tree' ? (h(r.id + 3) - 0.5) * 0.4 : 0), r.t === 'tree' ? 1.05 + q * 0.5 : 1.2, q * 6.28); }
    const N = this.N; for (let i = 0; i < N * N * 0.16; i++) { const a = h(i * 13 + 1) * N, b = h(i * 29 + 5 + (i % 97)) * N, k = Math.floor(b) * N + Math.floor(a); if (sim.terr[k] === T.GROUND && !sim.occ[k] && !sim.S.starts.some((s) => Math.hypot(s.x - a, s.y - b) < 3)) add('tuft' + (i % 4 === 0 ? 1 : 0), 0, a, b, 0.6 + h(i) * 0.7, i); }
    for (const key in groups) {
      const L = groups[key], v = +key.slice(-1), kind = key.slice(0, -1); let g;
      if (kind === 'tree') g = TREES[th.trees[v]](v, th === THEMES.snow); else if (kind === 'tuft') { const m = new Model(0.8); for (let i = 0; i < 5; i++) m.cone(Math.cos(i * 1.3) * 0.08, 0, Math.sin(i * 1.3) * 0.08, 0.03, 0.2, th.tuft, { n: 3, rz: Math.cos(i * 1.3) * -0.4, rx: Math.sin(i * 1.3) * 0.4 }); if (v) for (let i = 0; i < 3; i++) m.ball(Math.cos(i * 2.1) * 0.1, 0.2, Math.sin(i * 2.1) * 0.1, 0.035, th.dot, { d: 0 }); g = m.build(); } else g = nodeGeo(kind, v + 1);
      const mesh = new THREE.InstancedMesh(g, this.mat, L.length); mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(L.length * 3).fill(1), 3); mesh.castShadow = kind !== 'tuft'; mesh.receiveShadow = true; mesh.frustumCulled = false;
      L.forEach((o, i) => { _e.set(0, o.r, 0); _m.compose(_p.set(o.x, kind === 'fish' ? SEA : this.height(o.x, o.y) - 0.03, o.y), _q.setFromEuler(_e), _s.set(o.s, o.s, o.s)); mesh.setMatrixAt(i, _m); if (o.id) this.resAt.set(o.id, [mesh, i]); }); this.scene.add(mesh); this.world.push(mesh);
    }
  }
  fogStep(dt) { const s = this.sim, k = Math.min(1, dt * 5); for (let i = 0; i < this.fog.length; i++) { const t = s.vis[i] ? 1 : s.explored[i] ? 0.5 : 0; this.fog[i] += (t - this.fog[i]) * k; this.fogPix[i] = this.fog[i] * 255; } this.u.fogTex.value.needsUpdate = true; }

  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; const pr = Math.min(devicePixelRatio || 1, this.quality ? 2 : 1.25); if (this.w !== w || this.h !== h || this.pr !== pr) { this.w = w; this.h = h; this.pr = pr; this.gl.setPixelRatio(pr); this.gl.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); } }
  setQuality(q) { this.quality = q; this.sun.castShadow = q > 0; this.mat.needsUpdate = true; if (this.groundMat) this.groundMat.needsUpdate = true; }
  camera() { const N = this.N, m = 2; this.t.x = Math.min(N - m, Math.max(m, this.t.x)); this.t.z = Math.min(N - m, Math.max(m, this.t.z)); const y = this.menu ? 0.6 : 0.2, c = Math.cos(this.pitch) * this.dist; this.cam.position.set(this.t.x + Math.sin(this.yaw) * c, y + Math.sin(this.pitch) * this.dist, this.t.z + Math.cos(this.yaw) * c); this.cam.lookAt(this.t.x, y, this.t.z); if (this.menu) { const wide = this.w > 820; this.cam.setViewOffset(this.w, this.h, wide ? -280 : 0, wide ? this.h * 0.13 : this.h * 0.08, this.w, this.h); } else if (this.cam.view?.enabled) this.cam.clearViewOffset(); this.cam.updateMatrixWorld(); const r = this.dist * 0.75 + 5, sc = this.sun.shadow.camera; if (sc.right !== r) { sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 1; sc.far = 120; sc.updateProjectionMatrix(); } this.sun.target.position.set(this.t.x, 0, this.t.z); this.sun.position.set(this.t.x - 22, 42, this.t.z + 12); }
  ray(px, py) { _v.set((px / this.w) * 2 - 1, 1 - (py / this.h) * 2, 0.5).unproject(this.cam); const o = this.cam.position, d = _v.sub(o).normalize(); return [o, d]; }
  ground(px, py) { const [o, d] = this.ray(px, py); if (d.y > -0.01) return null; let t = (o.y - 3) / -d.y; for (let i = 0; i < 90; i++) { const x = o.x + d.x * t, z = o.z + d.z * t; if (o.y + d.y * t <= this.height(x, z)) return { x, y: z }; t += 0.06 / -d.y; } t = o.y / -d.y; return { x: o.x + d.x * t, y: o.z + d.z * t }; }
  project(x, y, h = 0) { _v.set(x, this.height(x, y) + h, y).project(this.cam); return { x: ((_v.x + 1) / 2) * this.w, y: ((1 - _v.y) / 2) * this.h, z: _v.z }; }
  pick(px, py, touch) { // unit under the pointer first, then building, then resource
    const s = this.sim; let best = null, bd = touch ? 34 : 20; for (const u of s.units) { if (u.in || !s.visible(u)) continue; const q = this.project(u.x, u.y, UNITS[u.t].r > 0.5 ? 0.8 : 0.45), d = Math.hypot(q.x - px, (q.y - py) * 0.75); if (d < bd) { bd = d; best = u; } } if (best) return best;
    const [o, d] = this.ray(px, py); const N = this.N; for (let y = 3; y >= -0.1; y -= 0.12) { const t = (y - o.y) / d.y, x = o.x + d.x * t, z = o.z + d.z * t; if (x < 0 || z < 0 || x >= N || z >= N) continue; const i = Math.floor(z) * N + Math.floor(x), e = s.occ[i] && s.get(s.occ[i]); if (!e || !s.explored[i]) continue; const top = e.k === 'r' ? (e.t === 'tree' ? 1.5 : 0.7) : BUILDINGS[e.t].flat ? 0.3 : BUILDINGS[e.t].wall ? 1 : e.s * 0.75; if (y > top + this.height(x, z)) continue; if (e.k === 'b' && !e.seen) continue; return e; } return null;
  }

  // ---- short-lived effects
  puff(n, x, h, y, col, { sp = 1, up = 1.5, life = 0.6, size = 0.09, grav = 4 } = {}) { if (this.parts.length > 700) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random() * sp; this.parts.push({ x, y: h, z: y, vx: Math.cos(a) * r, vy: up * (0.4 + Math.random() * 0.8), vz: Math.sin(a) * r, t: 0, life: life * (0.6 + Math.random() * 0.7), size: size * (0.6 + Math.random() * 0.8), grav, col: Array.isArray(col) ? col[(Math.random() * col.length) | 0] : col }); } }
  mark(x, y, col, r = 0.6) { this.marks.push({ x, y, col, r, t: 0 }); }
  events(ev) {
    const s = this.sim; for (const e of ev) { if (e.k !== 'death' && (e.x <= 0 || !s.visible(e))) continue; const h = e.x > 0 ? this.height(e.x, e.y) : 0;
      if (e.k === 'hit') this.puff(e.b ? 5 : 3, e.x, h + 0.5, e.y, e.b ? [0x9a8a70, 0x6b5a45] : [0xfff2c0, 0xb83226], { sp: 1.4, life: 0.35, size: 0.06 });
      if (e.k === 'work') { const u = s.ents.get(e.id); if (u) this.puff(2, u.x + Math.sin(u.dir) * 0.45, h + 0.35, u.y + Math.cos(u.dir) * 0.45, { tree: 0xc79a5c, stone: 0xb8b4ac, silver: 0xe8f0ff, berry: 0xc22b56, field: 0xd9b23c, build: 0xc9b48a, fish: 0xdff2fa, meat: 0xc85048 }[e.r], { sp: 0.8, life: 0.4, size: 0.05 }); }
      if (e.k === 'blast') this.puff(e.p === 'stone' ? 16 : 12, e.x, h + 0.1, e.y, e.p === 'stone' ? [0x9a8a70, 0x7a6a55, 0xc4b69a] : [0xff8a2a, 0xffc04a, 0x5a4a44], { sp: 2.6, up: 2.4, life: 0.6, size: 0.13 });
      if (e.k === 'heal') this.puff(3, e.x, h + 0.4, e.y, 0xa8f0b0, { sp: 0.4, up: 1, grav: -0.5, life: 0.8, size: 0.05 });
      if (e.k === 'cast') { const c = { frenzy: 0xe04030, warsong: 0xffe08a, brace: 0xc4ccd4, aimed: 0xffffff, venom: 0x7ac043, pounce: 0xe0a13a, whirl: 0xfff2c0, stampede: 0xc9a070, firepot: 0xff8a2a, dash: 0xe8dcc0, ward: 0x8ab8ff, barrage: 0xffc04a, fanvolley: 0xe0a53a, sandveil: 0xe4c78e, downhill: 0xe8dcc0, riposte: 0xc4ccd4, crackshot: 0xffffff, slam: 0xd9a24a, thunder: 0xbfe0ff, bastion: 0xffd76a, shadowstep: 0xb08aff, monsoon: 0x7fd6e8, starfall: 0xff8a2a, skyfire: 0xffc04a, goldenword: 0xffd23f, laststand: 0xffb09a, quake: 0xb09a7a }[e.ab]; if (e.ab === 'thunder') { this.flash = 1; for (let i = 0; i < 5; i++) this.bolts.push({ x: e.tx + (Math.random() - 0.5) * 5, y: e.ty + (Math.random() - 0.5) * 5, t: -i * 0.12, s: Math.random() * 99 }); this.puff(30, e.tx, 0.4, e.ty, [0xffffff, 0xbfe0ff, 0x6a7a9a], { sp: 5, up: 4, life: 0.7 }); } if (ABILITIES[e.ab].hero) this.puff(40, e.x, h + 0.2, e.y, c, { sp: 5, up: 2.6, life: 1, grav: 2, size: 0.11 }); this.puff(12, e.x, h + 0.3, e.y, c, { sp: 2, up: 1.6, life: 0.7, grav: 1.5, size: 0.08 }); this.marks.push({ x: e.ab === 'venom' || e.ab === 'firepot' ? e.tx : e.x, y: e.ab === 'venom' || e.ab === 'firepot' ? e.ty : e.y, col: c, r: ABILITIES[e.ab].rad || 1, t: 0, grow: 1 }); }
      if (e.k === 'level') { this.puff(30, e.x, h + 0.5, e.y, [0xffd23f, 0xffffff], { sp: 1.2, up: 4, life: 1.1, grav: 3, size: 0.08 }); this.marks.push({ x: e.x, y: e.y, col: 0xffd23f, r: 2.5, t: 0, grow: 1 }); }
      if (e.k === 'built' || e.k === 'age') this.puff(26, e.x, h + 0.6, e.y, e.k === 'age' ? [0xffe08a, 0xffffff, 0xffb347] : [0xe8dcc0, 0xc9b48a], { sp: 3.5, up: 3, life: 1, grav: 3, size: 0.1 });
      if (e.k === 'death') { if (e.kind === 'b') { if (s.explored[Math.floor(e.y) * this.N + Math.floor(e.x)]) this.puff(14 + e.s * 14, e.x, h + 0.5, e.y, [0x8a7a68, 0xa89a86, 0x5a4a40, 0xc4b69a], { sp: e.s * 1.3, up: 3.4, life: 1.2, grav: 4.5, size: 0.2 }); } else if (s.visible(e)) { const m = this.mem.get(e.id); this.dead.push({ ...e, t: 0, rk: s.rankOf(e.o, e.t), tp: e.t, dir: m ? m.dir : e.dir || 0 }); this.mem.delete(e.id); } }
    }
    for (const r of s.resChanged) { const a = this.resAt.get(r.id); if (a) { _m.makeScale(0, 0, 0); a[0].setMatrixAt(a[1], _m); a[0].instanceMatrix.needsUpdate = true; if (s.visible(r)) this.puff(10, r.x, 0.5, r.y, r.t === 'tree' ? [0x6da844, 0x8a6240] : 0x9d9a94, { sp: 1.2, life: 0.7 }); } } s.resChanged.length = 0;
  }

  rig(nation, type, rank) { const k = nation + type + rank; if (this.rigs[k]) return this.rigs[k]; const r = unitParts(nation, type, rank); r.key = k; return (this.rigs[k] = r); }
  drawUnit(rig, x, h, y, dir, col, o) { // o: walk phase, act 0-1, work, tilt, scale
    const S = (o.scale || 0.92) * (rig.scale || 1); _e.set(o.tilt || 0, dir, 0, 'YXZ'); _b.compose(_p.set(x, h + (o.bob || 0), y), _q.setFromEuler(_e), _s.set(S, S, S)); _e.order = 'XYZ';
    const sw = o.walk != null ? Math.sin(o.walk) : 0, a = o.act, st = rig.style;
    rig.parts.forEach((p, i) => {
      let rx = 0, dz = 0; const swing = (r0, r1) => (a < 0.35 ? r0 * (a / 0.35) : r0 + (r1 - r0) * Math.min(1, (a - 0.35) / 0.3)) * (a > 0.8 ? (1 - a) * 5 : 1);
      switch (p.a) {
        case 'legL': rx = sw * 0.62; break; case 'legR': rx = -sw * 0.62; break; case 'wheel': rx = (o.walk || 0) * 0.5; break; case 'trunk': rx = Math.sin(this.time * 1.4) * 0.12 - (a != null ? Math.sin(a * 3.14) * 1.1 : 0); break;
        case 'arm': case 'off': { const R = st === 'thrust' ? -1.15 : st === 'bow' ? -0.65 : -0.55; rx = R + sw * (p.a === 'off' ? -0.25 : 0.12); if (a != null) { if (st === 'thrust') { rx = R + (a < 0.3 ? -0.2 * a * 3 : Math.sin(Math.min(1, (a - 0.3) / 0.7) * 3.14) * 1.05); dz = a > 0.3 ? Math.sin(((a - 0.3) / 0.7) * 3.14) * 0.2 : 0; } else if (st === 'bow') { rx = -1.5 + (a > 0.4 ? Math.sin(((a - 0.4) / 0.6) * 3.14) * 0.15 : 0); } else rx = R + (p.a === 'off' ? -0.6 * swing(-1.6, 1) : swing(-1.9, 1)); } break; }
        case 'throw': rx = a != null ? (a < 0.25 ? -1.5 * (a / 0.25) : -1.5 * (1 - (a - 0.25) / 0.75)) : 0; rx = -rx * -1; break; case 'thrust': dz = a != null ? Math.sin(a * 3.14) * 0.45 - 0.1 : 0; break;
      }
      const q = p.p || [0, 0, 0]; if (rx || dz || p.p) { _l.makeRotationX(rx); _l.setPosition(q[0], q[1], q[2] + dz); _m.multiplyMatrices(_b, _l); } else _m.copy(_b);
      const pl = (rig.pools ||= [])[i], ok = pl && pl.scene === this.scene && this.pools[rig.key + i] === pl; (ok ? pl : (rig.pools[i] = this.pool(rig.key + i, () => p.geo))).add(_m, col);
    });
  }
  wallMask(b) { const s = this.sim, N = this.N; let m = 0; [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([a, c], i) => { const e = s.ents.get(s.occ[(b.ty + c) * N + b.tx + a]); if (e && e.k === 'b' && BUILDINGS[e.t].wall) m |= 1 << i; }); return m; }
  bGeo(nation, t, age, v = 0) { const k = `b|${nation}|${t}|${age}|${v}`; return [k, () => this.geoOf(k, () => buildingGeo(nation, t, age, v))]; }

  frame(dt, alpha) {
    const s = this.sim; if (!s) return; this.time += dt; this.u.time.value = this.time; this.resize(); this.camera(); this.sky(dt); this.fogStep(dt); const S = s.S, view = this.dist * 1.25 + 10, near = (x, y) => Math.abs(x - this.t.x) + Math.abs(y - this.t.z) < view * 1.35;
    const ring = this.pool('ring', () => { const g = new THREE.RingGeometry(0.88, 1, 28); g.rotateX(-Math.PI / 2); return g; }, this.ringMat, { shadow: false, order: 1 }), quad = this.pool('quad', () => new THREE.PlaneGeometry(1, 1), this.ui, { shadow: false, order: 9 });
    const flat = (x, h, y, r, c, p = ring) => { _m.makeScale(r, 1, r); _m.setPosition(x, h, y); p.add(_m, c); };
    const bar = (x, h, y, w, f, col) => { const q = this.cam.quaternion, z = 0.0016 * this.dist * (this.w < 700 ? 0.8 : 1); _v.set(1, 0, 0).applyQuaternion(q); _m.compose(_p.set(x, h, y), q, _s.set(w + z * 1.6, z * 4.6, 1)); quad.add(_m, _c.set(0x1a1420)); _m.compose(_p.set(x - _v.x * w * (1 - f) * 0.5, h, y - _v.z * w * (1 - f) * 0.5), q, _s.set(w * f, z * 3, 1)); quad.add(_m, _c.set(col)); };
    // buildings
    for (const b of s.blds) {
      if (!b.seen || !near(b.x, b.y)) continue; const p = S.players[b.o], d = BUILDINGS[b.t], h = d.water ? SEA : this.height(b.x, b.y), v = d.wall ? (d.gate ? +!!((this.wallMask(b) & 10) && !(this.wallMask(b) & 5)) : this.wallMask(b)) : 0, [k, g] = this.bGeo(p.nation, b.t, p.age, v), tc = teamColors[p.color];
      const sy = b.done ? 1 : 0.12 + 0.88 * b.prog, seen = s.visible(b); _m.makeScale(1, sy, 1); _m.setPosition(b.x, h, b.y); this.pool(k, g).add(_m, tc);
      if (this.night > 0.15 && b.done && !d.wall && !d.flat) this.pool('lamp', () => new THREE.SphereGeometry(0.075, 6, 5), this.fx, { shadow: false }).add(_m.makeTranslation(b.x + b.s * 0.16, h + 0.62, b.y + b.s * 0.43), _c.setRGB(1.6 * this.night, 1.05 * this.night, 0.4 * this.night));
      if (!b.done && !d.wall && !d.flat) { _m.makeTranslation(b.x, h, b.y); this.pool('scaf' + b.s, () => scaffold(b.s)).add(_m, tc); }
      const max = s.st(b.o, b.t).hp, sel = this.sel.has(b.id); if (b.done && b.hp < max * 0.55 && seen && !d.wall && !d.flat && Math.random() < dt * (b.hp < max * 0.28 ? 26 : 10)) { const q = b.id * 1.3 + ((Math.random() * 3) | 0); this.puff(1, b.x + Math.cos(q) * b.s * 0.28, h + b.s * 0.35, b.y + Math.sin(q) * b.s * 0.28, [0xff7a22, 0xffb83a, 0x4a4044, 0x4a4044], { sp: 0.25, up: 1.5, grav: -0.6, life: 1.1, size: 0.2 }); }
      if (b.t === 'smithy' && b.q.length && Math.random() < dt * 6) this.puff(1, b.x, h + 2.2, b.y, 0x7a7078, { sp: 0.2, up: 1, grav: -0.3, life: 1.6, size: 0.18 });
      if (sel) flat(b.x, h + 0.08, b.y, b.s * 0.66, _c.set(0xffffff)); if (sel || !b.done || (b.hit && S.t - b.hit < 4 && seen)) bar(b.x, h + (d.wall ? 1.3 : b.s * 0.62 + 0.9), b.y, d.wall ? 0.7 : b.s * 0.5, Math.max(0.02, b.done ? b.hp / max : b.prog), b.done ? ((S.human < 0 || p.team === (S.players[S.human]?.team ?? 0)) ? 0x6fd66f : 0xe5533d) : 0xf5c84a);
      if (sel && b.rally && b.o === S.human) { const hh = this.height(b.rally.x, b.rally.y); _m.makeTranslation(b.rally.x, hh, b.rally.y); this.pool('rally', () => { const m = new Model(1); m.cyl(0, 0, 0, 0.03, 0.03, 1.1, 0x33261d, { n: 5 }).box(0.2, 0.75, 0, 0.4, 0.28, 0.03, 0, { team: 1 }); return m.build(); }).add(_m, tc); flat(b.rally.x, hh + 0.05, b.rally.y, 0.35, _c.set(0xffffff)); }
    }
    // units
    for (const u of s.units) {
      if (u.in) continue; const x = u.px + (u.x - u.px) * alpha, y = u.py + (u.y - u.py) * alpha; if (!near(x, y) || !s.visible(u)) continue; let m = this.mem.get(u.id); if (!m) this.mem.set(u.id, (m = { dir: u.dir, ph: 0, n: 0, at: -9 }));
      let dd = u.dir - m.dir; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); m.dir += dd * Math.min(1, dt * 12); const p = S.players[u.o], d = s.st(u.o, u.t), moved = Math.hypot(u.x - u.px, u.y - u.py) > 0.004; if (moved) m.ph += dt * (d.r > 0.5 ? 7 : d.r > 0.4 ? 13 : 11) * (d.spd / 1.9) * s.bf(u, 'spd');
      if (u.actn !== m.n && u.act > 0) { m.n = u.actn; m.at = this.time; } const L = u.t === 'elephant' ? 0.8 : u.t === 'ram' || u.t === 'catapult' ? 0.9 : 0.48; let act = (this.time - m.at) / L; if (act > 1) act = null;
      const work = S.t - (u.work ?? -9) < 0.25; if (work) act = (this.time * 1.5 + u.id * 0.37) % 1; if (d.heal && u.act > 0) act = (this.time * 1.2) % 1; const rk = s.rankOf(u.o, u.t), rig = this.rig(p.nation, u.t, rk), h = d.naval ? SEA + Math.sin(this.time * 1.7 + u.id) * 0.03 : this.height(x, y), tc = teamColors[p.color];
      if (d.hero) { flat(x, h + 0.07, y, 0.62, _c.set(0xffd23f)); if (Math.random() < dt * 2) this.puff(1, x, h + 0.2, y, 0xffe08a, { sp: 0.5, up: 1, grav: -0.2, life: 0.9, size: 0.04 }); } if (d.naval && moved && Math.random() < dt * 9) this.puff(1, x - Math.sin(m.dir) * d.r * 1.3, SEA + 0.06, y - Math.cos(m.dir) * d.r * 1.3, 0xe8f6fa, { sp: 0.4, up: 0.3, grav: 0.5, life: 0.8, size: 0.09 });
      const fr = u.bf.length ? u.bf[0].k : null, jump = m.lx != null && Math.hypot(x - m.lx, y - m.ly) > 1.2; if (jump) this.puff(10, x, h + 0.1, y, 0xc9b48a, { sp: 1.6 }); m.lx = x; m.ly = y;
      this.drawUnit(rig, x, h, y, m.dir + (fr === 'dash' ? 0 : 0), tc, { walk: moved ? m.ph : null, act, bob: moved ? Math.abs(Math.sin(m.ph)) * 0.035 : 0, scale: u.t === 'elephant' ? 0.95 : 0.92, tilt: d.naval ? Math.sin(this.time * 1.3 + u.id) * 0.035 : work && u.t === 'villager' ? 0.12 : 0 });
      if (u.carry && u.carry.n > 3 && u.t === 'villager') { const c = { tree: 0x9a7048, stone: 0xa8a49c, silver: 0xdfe8f4, berry: 0xc22b56, field: 0xd9b23c, meat: 0xc85048 }[u.carry.t]; _e.set(0, m.dir, 0); _m.compose(_p.set(x - Math.sin(m.dir) * 0.2, h + 0.55, y - Math.cos(m.dir) * 0.2), _q.setFromEuler(_e), _s.set(0.28, 0.2, 0.2)); this.pool('load', () => { const g = new Model(1); g.box(0, -0.5, 0, 1, 1, 1, 0, { team: 1 }); return g.build(); }).add(_m, _c.set(c)); }
      if (fr && Math.random() < dt * 9) this.puff(1, x, h + 0.2, y, { frenzy: 0xe04030, warsong: 0xffe08a, brace: 0xc4ccd4, stampede: 0xc9a070, dash: 0xe8dcc0, ward: 0x8ab8ff }[fr] || 0xffffff, { sp: 0.4, up: 1, grav: -0.4, life: 0.6, size: 0.06 }); if (u.dot && Math.random() < dt * 5) this.puff(1, x, h + 0.6, y, 0x7ac043, { sp: 0.3, up: 0.7, grav: -0.3, size: 0.06 }); if (u.stun > S.t) for (let i = 0; i < 3; i++) flat(x + Math.cos(this.time * 5 + i * 2.1) * 0.22, h + 1.05, y + Math.sin(this.time * 5 + i * 2.1) * 0.22, 0.06, _c.set(0xffe08a));
      if (fr === 'ward') flat(x, h + 0.06, y, d.r + 0.25, _c.set(0x8ab8ff)); const sel = this.sel.has(u.id); if (sel) flat(x, h + 0.05, y, d.r + 0.12, _c.set(S.human < 0 || p.id === S.human ? 0xffffff : 0xffb09a));
      if (sel || (u.hit && S.t - u.hit < 3) || this.bars) bar(x, h + (u.t === 'elephant' ? 2.9 : d.tags.includes('cav') ? 1.65 : 1.2), y, d.r > 0.5 ? 0.9 : 0.6, Math.max(0.02, u.hp / d.hp), (S.human < 0 || p.team === (S.players[S.human]?.team ?? 0)) ? (u.hp < d.hp * 0.35 ? 0xf5b13a : 0x6fd66f) : 0xe5533d);
    }
    for (const d of this.dead) { d.t += dt; const f = Math.min(1, d.t / 0.45), h = this.height(d.x, d.y); this.drawUnit(this.rig(S.players[d.o].nation, d.tp, d.rk), d.x, h - Math.max(0, d.t - 2) * 0.4 + 0.08 * f, d.y, d.dir, teamColors[S.players[d.o].color], { act: null, tilt: -f * f * 1.45 }); } this.dead = this.dead.filter((d) => d.t < 3.2);
    // projectiles
    for (const p of S.proj) { const t = Math.min(1, (p.t + alpha * DT) / p.dur); if (t < 0) continue; const D = Math.hypot(p.x1 - p.x0, p.y1 - p.y0), H = D * p.arc * 4, x = p.x0 + (p.x1 - p.x0) * t, y = p.y0 + (p.y1 - p.y0) * t; if (!near(x, y) || !s.vis[Math.floor(y) * this.N + Math.floor(x)]) continue; const h0 = p.h0 + this.height(p.x0, p.y0), h1 = 0.4 + this.height(p.x1, p.y1), h = h0 + (h1 - h0) * t + H * t * (1 - t), vy = h1 - h0 + H * (1 - 2 * t); _e.set(-Math.atan2(vy, D), Math.atan2(p.x1 - p.x0, p.y1 - p.y0), 0, 'YXZ'); _m.compose(_p.set(x, h, y), _q.setFromEuler(_e), _s.set(1.2, 1.2, 1.2)); _e.order = 'XYZ'; this.pool('p' + p.kind, () => projGeo(p.kind)).add(_m, _c.set(0xffffff)); if ((p.kind === 'rocket' || p.kind === 'pot') && Math.random() < 0.5) this.puff(1, x, h, y, [0xffa53a, 0x8a8088], { sp: 0.15, up: 0.2, grav: 0, life: 0.4, size: 0.07 }); }
    for (const z of S.zones) { const h = this.height(z.x, z.y); flat(z.x, h + 0.08, z.y, z.r, _c.set(z.k === 'venom' ? 0x7ac043 : 0xff8a2a)); for (let i = 0; i < 3; i++) if (Math.random() < dt * 24) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * z.r; this.puff(1, z.x + Math.cos(a) * r, h + 0.1, z.y + Math.sin(a) * r, z.k === 'venom' ? [0x7ac043, 0x9ad65a] : [0xff7a22, 0xffc04a, 0x5a4a44], { sp: 0.2, up: 1.5, grav: -0.3, life: 0.6, size: 0.14 }); } }
    for (const r of s.meat) if (near(r.x, r.y) && s.explored[Math.floor(r.y) * this.N + Math.floor(r.x)]) { _m.makeRotationY(r.id); _m.setPosition(r.x, this.height(r.x, r.y), r.y); this.pool('meat', () => nodeGeo('meat', 1)).add(_m, _c.set(0xffffff)); }
    if (this.goal && near(this.goal[0], this.goal[1])) { const [gx, gy] = this.goal, h = this.height(gx, gy), k = (this.time * 0.6) % 1; flat(gx, h + 0.1, gy, 6, _c.set(0xffd23f)); flat(gx, h + 0.1, gy, 6 * k, _c.set(0xffe9a0)); }
    for (const b of this.bolts) { b.t += dt; if (b.t < 0 || b.t > 0.22) continue; let x = b.x + Math.sin(b.s) * 1.2, y = 9, z = b.y; for (let i = 0; i < 7; i++) { const nx = i === 6 ? b.x : b.x + Math.sin(b.s + i * 7) * 0.7, ny = 9 - (i + 1) * 1.28, nz = i === 6 ? b.y : b.y + Math.cos(b.s + i * 5) * 0.5; _v.set(nx - x, ny - y, nz - z); const L = _v.length(); _q.setFromUnitVectors(_s.set(0, 1, 0), _v.normalize()); _m.compose(_p.set((x + nx) / 2, (y + ny) / 2, (z + nz) / 2), _q, _s.set(0.06, L, 0.06)); this.pool('part', () => new THREE.BoxGeometry(1, 1, 1), this.fx, { shadow: false }).add(_m, _c.set(0xeaf6ff)); x = nx; y = ny; z = nz; } } this.bolts = this.bolts.filter((b) => b.t < 0.22); if (this.flash > 0) { this.hemi.intensity += this.flash * 2.5; this.flash = Math.max(0, this.flash - dt * 3); }
    for (const q of S.sites) if (near(q.x, q.y)) { const h = this.height(q.x, q.y); _m.makeTranslation(q.x, h, q.y); const c = q.o >= 0 ? teamColors[S.players[q.o].color] : _c.set(0x8f8a7c); this.pool('site', siteGeo).add(_m, c); if (q.prog > 0 && q.by >= 0) flat(q.x, h + 0.12, q.y, 3 * q.prog, teamColors[S.players[q.by].color]); if (q.o >= 0 && Math.random() < dt * 3) this.puff(1, q.x, h + 1.8, q.y, 0xf0f6ff, { sp: 0.3, up: 0.8, grav: -0.2, life: 1, size: 0.06 }); }
    // sparks, markers, ghosts
    const pp = this.pool('part', () => new THREE.BoxGeometry(1, 1, 1), this.fx, { shadow: false }); for (const p of this.parts) { p.t += dt; p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; } const k = p.size * (1 - p.t / p.life); if (k <= 0) continue; _e.set(p.t * 5, p.x * 9, 0); _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e), _s.set(k, k, k)); pp.add(_m, _c.set(p.col)); } this.parts = this.parts.filter((p) => p.t < p.life);
    for (const m of this.marks) { m.t += dt; const k = m.t / 0.55; if (k < 1) flat(m.x, this.height(m.x, m.y) + 0.09, m.y, m.grow ? m.r * k : m.r * (1 - k), _c.set(m.col)); } this.marks = this.marks.filter((m) => m.t < 0.55);
    if (this.ghost) { const g = this.ghost; for (const [tx, ty, ok] of g.tiles) { const sz = BUILDINGS[g.t].s, wh = BUILDINGS[g.t].water ? () => SEA : (a, b) => this.height(a, b), [k, f] = this.bGeo(g.nation, g.t, g.age, g.t === 'wall' || g.t === 'palisade' ? 5 : 0); _m.makeTranslation(tx + sz / 2, wh(tx + sz / 2, ty + sz / 2) + 0.02, ty + sz / 2); this.pool('g' + k, f, this.ghostMat, { shadow: false }).add(_m, ok ? _c.set(0xb8ffb8) : _c.set(0xff6a5a)); flat(tx + sz / 2, wh(tx + sz / 2, ty + sz / 2) + 0.1, ty + sz / 2, sz * 0.62, ok ? _c.set(0x8aff8a) : _c.set(0xff4a3a)); } }
    if (this.aim) flat(this.aim.x, this.height(this.aim.x, this.aim.y) + 0.1, this.aim.y, this.aim.r, _c.set(this.aim.col || 0xffb09a));
    for (const k in this.pools) this.pools[k].flush(); this.gl.render(this.scene, this.cam);
  }

  // ---- small portraits for buttons, taken from the real models
  thumb(kind, id, nation, age, color, rank = 1) {
    const key = [kind, id, nation, age, color, rank].join(); if (this.thumbs[key]) return this.thumbs[key]; const Z = 112; this.tt ||= { rt: new THREE.WebGLRenderTarget(Z, Z, { samples: 4 }), sc: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40) }; const { rt, sc, cam } = this.tt; sc.clear(); const h = new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 1.7), d = new THREE.DirectionalLight(0xfff2dc, 2.6); d.position.set(2, 5, 4); sc.add(h, d);
    const list = kind === 'u' ? this.rig(nation, id, rank).parts.map((p) => ({ geo: p.geo, p: p.p, rx: p.a === 'arm' ? (this.rig(nation, id, rank).style === 'thrust' ? -1.25 : -0.9) : p.a === 'off' ? -1 : 0 })) : [{ geo: this.bGeo(nation, id, age, BUILDINGS[id].wall && !BUILDINGS[id].gate ? 5 : 0)[1]() }]; const box = new THREE.Box3(), meshes = [];
    for (const q of list) { const m = new THREE.InstancedMesh(q.geo, this.mat, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(teamColors[color].toArray()), 3); m.position.set(...(q.p || [0, 0, 0])); m.rotation.x = q.rx || 0; m.updateMatrixWorld(); m.frustumCulled = false; q.geo.computeBoundingBox(); if (kind !== 'u' || !['ram', 'x'].includes(id)) box.union(q.geo.boundingBox.clone().applyMatrix4(m.matrixWorld)); else box.union(q.geo.boundingBox.clone().applyMatrix4(m.matrixWorld)); sc.add(m); meshes.push(m); }
    const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()), man = kind === 'u' && sz.y < 1.7 && (UNITS[id].r < 0.4); let R = man ? 0.42 : Math.max(sz.y * 0.56, (sz.x + sz.z) * 0.36); if (man) c.set(0, 0.74, 0.04); if (kind === 'u' && !man && UNITS[id].tags.includes('cav')) { R = 0.78; c.set(0, 0.95, 0.1); } cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R; cam.updateProjectionMatrix(); cam.position.set(c.x + (man ? 3.4 : 6), c.y + (man ? 1.6 : 5), c.z + (man ? 8 : 7.5)); cam.lookAt(c);
    this.u.fogOn.value = 0; const bg = this.gl.getClearAlpha(); this.gl.setClearColor(0, 0); this.gl.setRenderTarget(rt); this.gl.clear(); this.gl.render(sc, cam); const px = new Uint8Array(Z * Z * 4); this.gl.readRenderTargetPixels(rt, 0, 0, Z, Z, px); this.gl.setRenderTarget(null); this.gl.setClearColor(0, bg); this.u.fogOn.value = 1; for (const m of meshes) m.dispose();
    const cv = document.createElement('canvas'); cv.width = cv.height = Z; const im = cv.getContext('2d').createImageData(Z, Z); for (let y = 0; y < Z; y++) for (let x = 0; x < Z; x++) { const a = ((Z - 1 - y) * Z + x) * 4, b = (y * Z + x) * 4, al = px[a + 3] / 255; for (let k = 0; k < 3; k++) im.data[b + k] = al ? 255 * Math.pow(px[a + k] / 255 / al, 1 / 2.2) : 0; im.data[b + 3] = px[a + 3]; } cv.getContext('2d').putImageData(im, 0, 0); return (this.thumbs[key] = cv.toDataURL());
  }
}
