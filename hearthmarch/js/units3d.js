// People, mounts and engines. A unit is a few parts that swing: body, legs, weapon arm.
// Models face +z, one tile = 1 unit.
import { Model } from './geo.js';
const STEEL = 0xc4ccd4, IRON = 0x7b838a, GOLD = 0xe2b33c, WOOD = 0x7a5433, DARK = 0x33261d, LEATHER = 0x7d5232;

const LOOK = {
  norway: { skin: 0xecbc98, hair: 0xd9a94e, pants: 0x5a4a3a, shirt: 0x8b7a5e, beard: 1, vill: 'wool', helm: 'nasal', shield: 'round', sword: 'axe', horse: 0x9a7048, cape: 0x6b5640 },
  swiss: { skin: 0xeabb97, hair: 0x6b4427, pants: 0xb8402f, shirt: 0xe9dfca, vill: 'brim', helm: 'kettle', shield: 'heater', sword: 'long', horse: 0x5b3a26, cape: 0x8a8478, puff: 1 },
  benin: { skin: 0x6e4329, hair: 0x1c1410, pants: 0xf0e4cc, shirt: 0x6e4329, bare: 1, vill: 'coil', helm: 'coral', shield: 'tall', sword: 'ada', horse: 0x3d2a20, cape: 0xb23a2a },
  ayutthaya: { skin: 0xbd8355, hair: 0x1e1712, pants: 0x2f6d5a, shirt: 0xbd8355, bare: 1, vill: 'straw', helm: 'spire', shield: 'gold', sword: 'krabi', horse: 0x7d6a55, cape: 0xc85a24 },
  granada: { skin: 0xcf9669, hair: 0x2a1c14, pants: 0xefe6d2, shirt: 0xf3ecda, robe: 1, vill: 'turban', helm: 'wrapped', shield: 'heart', sword: 'curved', horse: 0xe6e0d6, cape: 0xf3ecda },
  mali: { skin: 0x5c3823, hair: 0x17100c, pants: 0xf3ead6, shirt: 0xe7c88c, robe: 1, vill: 'kufi', helm: 'quilted', shield: 'hide', sword: 'long', horse: 0xb8824c, cape: 0xe0a53a },
  georgia: { skin: 0xe2b18a, hair: 0x2b1b13, pants: 0x4a3830, shirt: 0x7a2f36, beard: 1, vill: 'felt', helm: 'mailhood', shield: 'buckler', sword: 'curved', horse: 0x3f2c20, cape: 0x3a2a2a },
  inca: { skin: 0xb5764a, hair: 0x14100e, pants: 0xb5764a, shirt: 0xf0e2c4, vill: 'llautu', helm: 'plume', shield: 'square', sword: 'mace', horse: 0xe9dcc2, cape: 0xc8372d },
  goryeo: { skin: 0xe9bf97, hair: 0x18120f, pants: 0xf2eee4, shirt: 0xf2eee4, vill: 'band', helm: 'tassel', shield: 'board', sword: 'hwando', horse: 0x6b4a32, cape: 0x2f4a6b },
};

function hat(m, k, y, L, rank) {
  const H = L.hair, plume = () => rank > 2 && m.ball(0, y + 0.27, -0.03, 0.055, 0, { team: 1, sy: 1.8 });
  const hair = () => m.ball(0, y + 0.03, -0.025, 0.128, H, { sy: 0.95 });
  switch (k) {
    case 'wool': m.ball(0, y + 0.06, -0.01, 0.13, 0x7a4a3a, { sy: 0.85 }); break;
    case 'brim': m.cyl(0, y + 0.05, 0, 0.23, 0.2, 0.025, 0x4a3a2c, { n: 12 }).cyl(0, y + 0.07, 0, 0.125, 0.09, 0.12, 0x4a3a2c, { n: 9 }); break;
    case 'coil': hair(); m.ring(0, y + 0.08, 0, 0.1, 0.03, 0, { team: 1, rx: 1.57, n: 10 }); break;
    case 'straw': m.cone(0, y + 0.03, 0, 0.27, 0.19, 0xd9bd74, { n: 12, rows: 2, jit: 0.1 }); break;
    case 'turban': m.ball(0, y + 0.08, -0.01, 0.145, 0xf5efe2, { sy: 0.7 }).ball(0, y + 0.13, 0, 0.07, 0, { team: 1 }); break;
    case 'band': hair(); m.cyl(0, y + 0.02, 0, 0.133, 0.133, 0.04, 0, { team: 1, n: 10 }).ball(0, y + 0.18, -0.02, 0.05, H); break;
    case 'nasal': m.ball(0, y + 0.05, 0, 0.135, STEEL, { sy: 0.9 }).cone(0, y + 0.13, 0, 0.08, 0.1, STEEL).box(0, y - 0.04, 0.125, 0.03, 0.12, 0.02, STEEL); plume(); break;
    case 'kettle': m.cyl(0, y + 0.04, 0, 0.22, 0.17, 0.035, STEEL, { n: 12 }).ball(0, y + 0.07, 0, 0.125, STEEL, { sy: 0.8 }); plume(); break;
    case 'coral': m.cyl(0, y + 0.02, 0, 0.135, 0.12, 0.13, 0xc23a2a, { n: 10, rows: 3, jit: 0.2 }).ball(0, y + 0.17, 0, 0.05, 0xd79a35); if (rank > 1) for (const e of [-1, 1]) m.box(e * 0.13, y + 0.02, 0, 0.02, 0.24, 0.05, 0xd79a35); plume(); break;
    case 'spire': m.cyl(0, y + 0.01, 0, 0.14, 0.12, 0.07, rank > 1 ? GOLD : 0xb8863a, { n: 10 }).cone(0, y + 0.07, 0, 0.115, 0.2 + rank * 0.05, rank > 1 ? GOLD : 0xb8863a, { n: 10, rows: 3 }); break;
    case 'wrapped': m.cone(0, y + 0.06, 0, 0.12, 0.22, STEEL, { n: 9 }).ring(0, y + 0.05, 0, 0.115, 0.04, 0xf5efe2, { rx: 1.57, n: 10 }); plume(); break;
    case 'tassel': m.cyl(0, y + 0.05, 0, 0.23, 0.16, 0.03, 0x2b2f36, { n: 12 }).ball(0, y + 0.08, 0, 0.12, 0x2b2f36, { sy: 0.9 }).cyl(0, y + 0.18, 0, 0.012, 0.012, 0.1, GOLD).ball(0, y + 0.26, 0, 0.045, 0xc8372d); plume(); break;
    case 'wolf': m.ball(0, y + 0.06, -0.02, 0.15, 0x6f6a63, { sy: 0.85 }).box(0, y + 0.06, 0.13, 0.1, 0.08, 0.14, 0x847e75, { rx: 0.2 }).ball(0, y + 0.08, 0.21, 0.025, 0x1a1a1a, { d: 0 }); for (const e of [-1, 1]) m.cone(e * 0.08, y + 0.15, -0.02, 0.04, 0.1, 0x6f6a63, { n: 4 }); break;
    case 'leopard': m.ball(0, y + 0.06, -0.02, 0.15, 0xe0a13a, { sy: 0.85 }); for (const e of [-1, 1]) m.ball(e * 0.1, y + 0.17, -0.02, 0.04, 0xe0a13a, { d: 0 }); for (let i = 0; i < 6; i++) m.ball(Math.cos(i) * 0.13, y + 0.1, Math.sin(i) * 0.12 - 0.02, 0.025, 0x3a2412, { d: 0 }); break;
    case 'crown': hair(); m.cyl(0, y + 0.07, 0, 0.12, 0.13, 0.05, GOLD, { n: 10 }); break;
    case 'dancer': hair(); m.ring(0, y + 0.06, 0, 0.12, 0.025, 0xc8372d, { rx: 1.4, n: 10 }).ball(0, y + 0.17, -0.05, 0.05, H).cone(0, y + 0.1, -0.16, 0.03, 0.16, 0xc8372d, { rx: 2.4 }); break;
    case 'kufi': hair(); m.cyl(0, y + 0.06, 0, 0.128, 0.115, 0.1, 0xf5efe2, { n: 10 }).cyl(0, y + 0.08, 0, 0.13, 0.126, 0.03, 0, { team: 1, n: 10 }); break;
    case 'quilted': m.ball(0, y + 0.06, 0, 0.14, 0xe7c88c, { sy: 0.9 }); for (let i = 0; i < 5; i++) m.ball(Math.cos(i * 1.257) * 0.12, y + 0.1, Math.sin(i * 1.257) * 0.12, 0.04, i % 2 ? 0xc8372d : GOLD, { d: 0 }); m.cone(0, y + 0.17, 0, 0.05, 0.12, GOLD, { n: 6 }); plume(); break;
    case 'felt': hair(); m.ball(0, y + 0.08, -0.01, 0.125, 0x8a8278, { sy: 0.7 }); break;
    case 'mailhood': m.ball(0, y + 0.02, -0.015, 0.15, IRON, { sy: 1.05 }).cone(0, y + 0.1, 0, 0.12, 0.16, STEEL, { n: 9 }).cyl(0, y - 0.16, -0.01, 0.17, 0.13, 0.1, IRON, { n: 9 }); plume(); break;
    case 'papakha': m.cyl(0, y + 0.03, 0, 0.15, 0.17, 0.19, 0x2a211d, { n: 10, rows: 2, jit: 0.2 }); break;
    case 'llautu': hair(); m.cyl(0, y + 0.03, 0, 0.133, 0.133, 0.045, 0, { team: 1, n: 10 }).box(0, y - 0.01, 0.13, 0.08, 0.05, 0.015, 0xc8372d); break;
    case 'plume': m.ball(0, y + 0.05, 0, 0.138, 0xb8763a, { sy: 0.85 }).cyl(0, y + 0.03, 0, 0.142, 0.142, 0.04, GOLD, { n: 10 }); for (let i = -2; i <= 2; i++) m.box(i * 0.05, y + 0.11, -0.03, 0.045, 0.2 + rank * 0.03 - Math.abs(i) * 0.03, 0.02, i % 2 ? 0xf5f0e4 : 0, { team: i % 2 ? 0 : 1, rz: -i * 0.22 }); break;
    case 'sun': hair(); m.cyl(0, y + 0.06, 0, 0.135, 0.13, 0.07, GOLD, { n: 12 }).cyl(0, y + 0.22 - 0.02, 0.05, 0.1, 0.1, 0.03, GOLD, { rx: 1.57, n: 14 }); for (let i = -2; i <= 2; i++) m.box(i * 0.06, y + 0.12, -0.05, 0.05, 0.3 - Math.abs(i) * 0.04, 0.02, i % 2 ? 0xc8372d : 0x2f9a6a, { rz: -i * 0.28 }); break;
    case 'braids': hair(); m.cyl(0, y + 0.05, 0, 0.133, 0.133, 0.035, GOLD, { n: 10 }); for (const e of [-1, 1]) for (let i = 0; i < 4; i++) m.ball(e * 0.12, y - 0.06 - i * 0.075, 0.02, 0.042, H, { d: 0 }); break;
    case 'mortar': hair(); m.cyl(0, y + 0.05, 0, 0.12, 0.125, 0.1, 0x2f2f3a, { n: 8 }).ball(0, y + 0.19, 0, 0.045, GOLD); break;
    case 'hood': m.ball(0, y + 0.03, -0.02, 0.15, 0xeee6d4).cone(0, y + 0.06, -0.08, 0.1, 0.18, 0xeee6d4, { rx: -0.6 }); break;
    case 'feather': m.cyl(0, y + 0.07, 0, 0.17, 0.13, 0.06, 0, { team: 1, n: 10 }).box(-0.1, y + 0.1, -0.06, 0.03, 0.28, 0.07, 0xf5f0e4, { rx: -0.6 }); break;
    default: hair();
  }
}
// weapons are modelled in the hand, pointing along +z when the arm hangs down
function weapon(m, k, rank = 1) {
  const y = -0.3, B = rank > 2 ? 0xe4eaf0 : STEEL, shaft = (L, b = 0.45) => m.cyl(0, y - L / 2, L / 2 - b, 0.017, 0.017, L, 0x94693f, { rx: 1.57, n: 5 });
  switch (k) {
    case 'spear': shaft(1.25, 0.5); m.cone(0, y - 0.09, 0.84, 0.045, 0.2, B, { rx: 1.57, n: 4 }); break;
    case 'lance': shaft(1.7, 0.5); m.cone(0, y - 0.1, 1.3, 0.05, 0.22, B, { rx: 1.57, n: 4 }).box(0, y - 0.1, 1.05, 0.02, 0.17, 0.26, 0, { team: 1 }); break;
    case 'halberd': shaft(1.5, 0.55); m.cone(0, y - 0.1, 1.07, 0.035, 0.24, B, { rx: 1.57, n: 4 }).box(0, y - 0.24, 0.84, 0.025, 0.24, 0.2, B, { taper: 0.6 }).box(0, y + 0.02, 0.84, 0.025, 0.12, 0.07, B); break;
    case 'glaive': shaft(1.3, 0.5); m.box(0, y - 0.04, 0.97, 0.025, 0.12, 0.42, B, { rx: -0.2 }).ball(0, y, 0.77, 0.04, 0xc8372d); break;
    case 'axe': m.cyl(0, y - 0.25, 0.2, 0.018, 0.018, 0.5, WOOD, { rx: 1.57, n: 5 }).box(0, y - 0.15, 0.4, 0.03, 0.2, 0.12, B, { taper: 0.7 }); break;
    case 'long': m.box(0, y - 0.03, 0.42, 0.022, 0.055, 0.68, B).box(0, y - 0.06, 0.08, 0.17, 0.035, 0.04, GOLD); break;
    case 'ada': m.box(0, y - 0.03, 0.26, 0.022, 0.06, 0.36, B).box(0, y + 0.01, 0.5, 0.022, 0.13, 0.2, B, { rx: -0.5 }).ring(0, y, 0, 0.04, 0.012, 0xd79a35); break;
    case 'krabi': m.box(0, y - 0.02, 0.34, 0.018, 0.045, 0.56, B, { rx: -0.1 }).cyl(0, y - 0.02, 0.05, 0.06, 0.06, 0.02, GOLD, { rx: 1.57 }); break;
    case 'curved': m.box(0, y - 0.02, 0.24, 0.02, 0.05, 0.34, B).box(0, y + 0.03, 0.5, 0.02, 0.055, 0.26, B, { rx: -0.45 }).box(0, y - 0.04, 0.05, 0.12, 0.03, 0.03, GOLD); break;
    case 'hwando': m.box(0, y - 0.01, 0.4, 0.018, 0.042, 0.66, B, { rx: -0.07 }).cyl(0, y - 0.01, 0.06, 0.05, 0.05, 0.02, GOLD, { rx: 1.57 }); break;
    case 'bow': case 'recurve': { const n = 8, R = k === 'bow' ? 0.36 : 0.3; for (let i = 0; i < n; i++) { const q = -1.1 + (i * 2.2) / (n - 1), w = k === 'recurve' && (i === 0 || i === n - 1) ? 0.07 : 0; m.box(0, y - Math.cos(q) * 0.24 + 0.2 - w, Math.sin(q) * R - 0.0, 0.028, 0.035, 0.13, k === 'bow' ? 0x8a5a30 : 0x5b2a1c, { rx: q * 0.8 }); } m.box(0, y + 0.095, 0, 0.006, 0.006, R * 1.78, 0xf5f0e4); break; }
    case 'crossbow': m.box(0, y - 0.03, 0.12, 0.05, 0.05, 0.55, WOOD).box(0, y, 0.34, 0.55, 0.03, 0.05, IRON).box(0, y + 0.03, 0.2, 0.015, 0.015, 0.4, 0xd9c79a); break;
    case 'javelin': m.cyl(0, y - 0.42, 0.12, 0.014, 0.014, 0.85, 0x94693f, { rx: 1.57, n: 5 }).cone(0, y - 0.07, 0.6, 0.03, 0.14, B, { rx: 1.57, n: 4 }); break;
    case 'pot': m.ball(0, y - 0.03, 0.04, 0.085, 0xb5653a).cyl(0, y + 0.03, 0.04, 0.03, 0.03, 0.05, 0x7a3a20).ball(0, y + 0.11, 0.04, 0.035, 0xffa52a, { d: 0 }); break;
    case 'mace': m.cyl(0, y - 0.28, 0.22, 0.02, 0.02, 0.56, WOOD, { rx: 1.57, n: 5 }).ball(0, y, 0.5, 0.07, rank > 2 ? GOLD : 0xb8763a, { d: 0 }); for (let i = 0; i < 6; i++) m.cone(Math.cos(i * 1.047) * 0.07, y + Math.sin(i * 1.047) * 0.07 - 0.03, 0.5, 0.028, 0.08, rank > 2 ? GOLD : 0xb8763a, { rz: i * 1.047 - 1.57, n: 4 }); break;
    case 'sling': m.cyl(0, y - 0.22, 0.02, 0.01, 0.01, 0.4, 0xd9c79a, { n: 4, rx: 0.5 }).ball(0, y - 0.24, 0.12, 0.05, 0x8d8a84, { d: 0 }); break;
    case 'staff': shaft(1.1, 0.4); m.ring(0, y, 0.76, 0.07, 0.02, GOLD, { n: 10 }); break;
    case 'tool': m.cyl(0, y - 0.24, 0.18, 0.018, 0.018, 0.48, WOOD, { rx: 1.57, n: 5 }).box(0, y - 0.13, 0.4, 0.04, 0.16, 0.08, IRON); break;
  }
}
function shield(m, k, x, y, z) {
  switch (k) {
    case 'hide': m.cyl(x, y - 0.02, z, 0.19, 0.19, 0.04, 0xb98a58, { rx: 1.57, n: 12, sz: 1.35 }).box(x, y - 0.2, z + 0.02, 0.06, 0.42, 0.02, 0, { team: 1 }); break;
    case 'buckler': m.cyl(x, y - 0.02, z, 0.14, 0.14, 0.04, 0, { team: 1, rx: 1.57, n: 12 }).cone(x, y, z + 0.04, 0.09, 0.09, STEEL, { rx: 1.57, n: 8 }); break;
    case 'square': m.box(x, y - 0.18, z, 0.27, 0.27, 0.04, 0, { team: 1 }).box(x, y - 0.12, z + 0.025, 0.13, 0.13, 0.01, GOLD); for (let i = -2; i <= 2; i++) m.box(x + i * 0.055, y - 0.32, z, 0.035, 0.14, 0.02, i % 2 ? 0xf5f0e4 : 0xc8372d); break;
    case 'round': m.cyl(x, y - 0.02, z, 0.21, 0.21, 0.04, 0, { team: 1, rx: 1.57, n: 14 }).cyl(x, y - 0.03, z + 0.01, 0.06, 0.05, 0.07, STEEL, { rx: 1.57 }); break;
    case 'heater': m.box(x, y - 0.12, z, 0.27, 0.24, 0.04, 0, { team: 1 }).box(x, y - 0.24, z, 0.2, 0.12, 0.04, 0, { team: 1, taper: 1.35 }).box(x, y - 0.13, z + 0.025, 0.05, 0.22, 0.01, 0xf3ecda).box(x, y - 0.05, z + 0.025, 0.2, 0.05, 0.01, 0xf3ecda); break;
    case 'tall': m.box(x, y - 0.3, z, 0.28, 0.52, 0.04, 0x8a5a36).box(x, y - 0.24, z + 0.025, 0.2, 0.38, 0.01, 0, { team: 1 }).ball(x, y - 0.04, z + 0.03, 0.05, 0xd79a35); break;
    case 'gold': m.cyl(x, y - 0.02, z, 0.18, 0.18, 0.04, GOLD, { rx: 1.57, n: 14 }).cyl(x, y - 0.015, z + 0.015, 0.13, 0.13, 0.04, 0, { team: 1, rx: 1.57, n: 14 }); break;
    case 'heart': for (const e of [-1, 1]) m.cyl(x + e * 0.08, y - 0.02, z, 0.14, 0.14, 0.04, 0xf3ecda, { rx: 1.57, n: 12, sz: 1.35 }); m.cyl(x, y - 0.01, z + 0.02, 0.07, 0.07, 0.03, 0, { team: 1, rx: 1.57 }); break;
    case 'board': m.box(x, y - 0.22, z, 0.27, 0.42, 0.04, 0, { team: 1 }).cyl(x, y - 0.03, z + 0.02, 0.07, 0.07, 0.03, 0xe8c04a, { rx: 1.57 }); break;
  }
}

function man(L, o) { // -> parts of a person about 1 unit tall
  const { rank = 1, helm, weap, sh, robe = L.robe, fur, off, armor = rank, quiver, mounted, chest } = o, B = new Model(0.85), A = new Model(1), G = [];
  const hip = 0.36, y = mounted ? 0.0 : hip, bare = L.bare && armor < 2 && !chest;
  B.cyl(0, y - 0.03, 0, robe ? 0.2 : 0.17, 0.13, 0.17, 0, { team: 1, n: 8 }); // skirt of the tunic
  if (robe && !mounted) B.cyl(0, 0.1, 0, 0.2, 0.17, 0.24, L.shirt, { n: 8 });
  B.cyl(0, y + 0.1, 0, 0.125, 0.165, 0.28, chest || (bare ? L.skin : armor > 2 ? STEEL : armor > 1 ? 0x8d9399 : L.shirt), { n: 8, sz: 0.75 });
  if (!chest && !bare) B.box(0, y + 0.13, 0.1, 0.18, 0.2, 0.05, 0, { team: 1 }); else if (bare) B.box(0, y + 0.1, 0.02, 0.09, 0.34, 0.24, 0, { team: 1, rz: 0.6 });
  B.cyl(0, y + 0.1, 0, 0.14, 0.14, 0.04, LEATHER, { n: 8, sz: 0.8 });
  for (const e of [-1, 1]) B.ball(e * 0.17, y + 0.34, 0, L.puff && armor < 3 ? 0.085 : 0.07, armor > 1 ? STEEL : L.puff ? 0 : bare ? L.skin : L.shirt, { team: L.puff && armor < 2 ? 1 : 0 });
  B.cyl(-0.2, y + 0.08, 0.05, 0.035, 0.045, 0.27, bare ? L.skin : L.shirt, { n: 6, rx: -0.5 }).ball(-0.2, y + 0.08, 0.12, 0.042, L.skin, { d: 0 });
  B.cyl(0, y + 0.37, 0, 0.05, 0.05, 0.06, L.skin, { n: 6 }).ball(0, y + 0.52, 0.01, 0.122, L.skin, { sy: 1.08 });
  for (const e of [-1, 1]) B.ball(e * 0.045, y + 0.53, 0.118, 0.016, 0x1d1510, { d: 0 });
  if (L.beard && !o.nobeard) B.ball(0, y + 0.44, 0.07, 0.085, L.hair, { sy: 1.2 });
  hat(B, helm, y + 0.52, L, rank);
  if (fur) { B.box(0, y - 0.02, -0.13, 0.3, 0.42, 0.05, fur, { rx: 0.15, jit: 0.15 }).ball(0, y + 0.38, -0.05, 0.17, fur, { sy: 0.5, jit: 0.15 }); if (fur === 0xe0a13a) for (let i = 0; i < 8; i++) B.ball(((i * 37) % 24) / 100 - 0.12, y + 0.04 + ((i * 53) % 32) / 100, -0.165, 0.025, 0x3a2412, { d: 0 }); }
  else if (rank > 2) B.box(0, y - 0.05, -0.13, 0.28, 0.44, 0.03, 0, { team: 1, rx: 0.15 });
  if (sh) shield(B, sh, -0.22, y + 0.24, 0.17); if (quiver) B.cyl(0.05, y + 0.12, -0.16, 0.05, 0.06, 0.3, LEATHER, { rz: 0.35, n: 6 }).ball(-0.04, y + 0.44, -0.16, 0.05, 0xf3ecda, { d: 0 });
  if (o.extra) o.extra(B, y);
  A.cyl(0, -0.28, 0, 0.035, 0.05, 0.3, bare ? L.skin : armor > 1 ? 0x8d9399 : L.shirt, { n: 6 }).ball(0, -0.3, 0, 0.042, L.skin, { d: 0 }); weapon(A, weap, rank);
  G.push({ geo: B.build(), a: 'body' }, { geo: A.build(), a: 'arm', p: [0.2, y + 0.34, 0.02] });
  if (off) { const O = new Model(1); O.cyl(0, -0.28, 0, 0.035, 0.05, 0.3, bare ? L.skin : L.shirt, { n: 6 }); weapon(O, off, rank); G.push({ geo: O.build(), a: 'off', p: [-0.2, y + 0.34, 0.04] }); }
  if (!mounted) for (const e of [-1, 1]) { const M = new Model(0.8); M.cyl(0, -0.32, 0, 0.045, 0.06, 0.32, L.pants, { n: 6 }).box(0, -0.36, 0.025, 0.085, 0.07, 0.16, DARK); G.push({ geo: M.build(), a: e < 0 ? 'legL' : 'legR', p: [e * 0.075, hip, 0] }); }
  return G;
}
function mount(L, o, rider) { // horse with diagonal leg pairs
  const B = new Model(0.85), c = L.horse, d = 0x2a1d15, bard = o.rank > 1 || o.heavy;
  B.cyl(0, 0.52 - 0.42, 0, 0.19, 0.2, 0.84, c, { rx: 1.57, n: 9 }).ball(0, 0.54, -0.38, 0.21, c).ball(0, 0.55, 0.36, 0.2, c);
  B.box(0, 0.62, 0.5, 0.15, 0.42, 0.2, c, { rx: 0.55, taper: 0.8 }).box(0, 0.92, 0.72, 0.13, 0.15, 0.32, c, { rx: 0.45, taper: 0.8 }).box(0, 0.72, 0.42, 0.05, 0.4, 0.1, d, { rx: 0.5 }).box(0, 0.3, -0.6, 0.07, 0.42, 0.08, d, { rx: 0.25 });
  for (const e of [-1, 1]) B.cone(e * 0.05, 1.08, 0.62, 0.03, 0.1, c, { n: 4 }).ball(e * 0.07, 1.01, 0.75, 0.018, 0x111111, { d: 0 });
  if (o.heavy) { for (const e of [-1, 1]) B.box(e * 0.2, 0.22, 0, 0.03, 0.42, 0.95, 0, { team: 1 }); B.box(0, 0.3, 0.56, 0.36, 0.34, 0.03, 0, { team: 1 }); if (o.rank > 1) B.box(0, 1, 0.76, 0.15, 0.1, 0.3, STEEL, { rx: 0.45 }); } else B.box(0, 0.66, 0, 0.42, 0.06, 0.4, 0, { team: 1 });
  B.box(0, 0.7, -0.02, 0.24, 0.08, 0.3, LEATHER); for (const e of [-1, 1]) B.cyl(e * 0.21, 0.36, 0.04, 0.05, 0.07, 0.36, L.pants, { n: 6 }).box(e * 0.21, 0.32, 0.08, 0.08, 0.07, 0.16, DARK);
  const G = [{ geo: B.build(), a: 'body' }], leg = (z, e, a) => { const M = new Model(0.75); M.cyl(0, -0.42, 0, 0.04, 0.065, 0.44, c, { n: 6 }).cyl(0, -0.46, 0, 0.055, 0.05, 0.07, d, { n: 6 }); G.push({ geo: M.build(), a, p: [e * 0.11, 0.46, z] }); };
  leg(0.34, -1, 'legL'); leg(0.34, 1, 'legR'); leg(-0.36, -1, 'legR'); leg(-0.36, 1, 'legL'); void bard;
  for (const r of rider) G.push({ geo: r.geo, a: r.a, p: [(r.p ? r.p[0] : 0), (r.p ? r.p[1] : 0) + 0.78, (r.p ? r.p[2] : 0) - 0.02] }); return G;
}
function elephant(L, rank) {
  const B = new Model(0.8), c = 0x8a8783, G = []; B.ball(0, 0.95, -0.1, 0.52, c, { d: 2, sz: 1.35, sy: 0.95 }).ball(0, 1.15, 0.68, 0.34, c, { d: 2 }); for (const e of [-1, 1]) B.box(e * 0.36, 0.85, 0.58, 0.05, 0.5, 0.38, 0x9a9691, { ry: e * 0.5 }).cyl(e * 0.14, 0.6, 0.95, 0.03, 0.05, 0.5, 0xf5eedc, { rx: 1.15, n: 6 }).ball(e * 0.17, 1.24, 0.96, 0.028, 0x111111, { d: 0 }).cyl(e * 0.14, 0.62, 1.1, 0.055, 0.055, 0.03, GOLD, { rx: 1.15 });
  B.box(0, 1.28, 0.86, 0.26, 0.24, 0.1, 0, { team: 1, rx: -0.5 }).ball(0, 1.42, 0.84, 0.05, GOLD); for (const e of [-1, 1]) B.box(e * 0.54, 0.6, -0.12, 0.03, 0.62, 0.85, 0, { team: 1, rz: e * -0.05 }).box(e * 0.56, 0.58, -0.12, 0.03, 0.08, 0.87, GOLD); B.box(0, 1.4, -0.15, 0.85, 0.07, 0.85, 0, { team: 1 });
  B.box(0, 1.47, -0.2, 0.68, 0.22, 0.68, 0xb03a26).box(0, 1.6, -0.2, 0.72, 0.06, 0.72, GOLD); for (const x of [-0.3, 0.3]) for (const z of [-0.5, 0.1]) B.cyl(x, 1.65, z, 0.025, 0.025, 0.55, GOLD, { n: 5 }); B.hip(0, 2.18, -0.2, 0.95, 0.42, 0.95, 0xc85a24, { curve: 1.6, lift: 0.1 }).cone(0, 2.55, -0.2, 0.04, 0.35, GOLD, { n: 5 }); G.push({ geo: B.build(), a: 'body' });
  const T = new Model(0.8); for (let i = 0; i < 5; i++) T.cyl(0, -0.2 - i * 0.16, i * 0.035, 0.09 - i * 0.012, 0.1 - i * 0.012, 0.18, i % 2 ? 0x9a9691 : c, { n: 8 }); G.push({ geo: T.build(), a: 'trunk', p: [0, 1.05, 0.98] });
  for (const [x, z, a] of [[-1, 0.4, 'legL'], [1, 0.4, 'legR'], [-1, -0.55, 'legR'], [1, -0.55, 'legL']]) { const M = new Model(0.75); M.cyl(0, -0.62, 0, 0.15, 0.16, 0.66, c, { n: 9 }).cyl(0, -0.62, 0, 0.16, 0.155, 0.08, 0xd9d2c2, { n: 9 }); G.push({ geo: M.build(), a, p: [x * 0.27, 0.62, z] }); }
  for (const r of man(L, { rank: 3, helm: 'spire', weap: 'glaive', mounted: 1, chest: 0xb03a26 })) G.push({ geo: r.geo, a: r.a, p: [(r.p ? r.p[0] : 0), (r.p ? r.p[1] : 0) + 1.6, (r.p ? r.p[2] : 0) + 0.3] }); void rank; return G;
}
const wheels = (G, X, Z, r = 0.24) => { for (const z of Z) { const M = new Model(1); for (const e of [-1, 1]) { M.ring(e * X, 0, 0, r - 0.03, 0.04, 0x5b3d26, { ry: 1.57, n: 12 }).cyl(e * X, -0.04, 0, 0.05, 0.05, 0.08, IRON, { rz: 1.57 }); for (let i = 0; i < 3; i++) M.box(e * X, -r + 0.03, 0, 0.03, r * 2 - 0.06, 0.05, 0x8a6240, { rx: i * 1.047 }); } M.cyl(0, -X, 0, 0.03, 0.03, X * 2, WOOD, { rz: 1.57, n: 5 }); G.push({ geo: M.build(), a: 'wheel', p: [0, r, z] }); } };
function ram(L, n) { const B = new Model(0.8), G = [], roofc = { norway: 0x6f8f3c, swiss: 0xa8492f, benin: 0xc7a566, ayutthaya: 0xc85a24, granada: 0xd9b98a, goryeo: 0x3f5a78, mali: 0xc98f58, georgia: 0x8f4b35, inca: 0xcaa24e }[n]; B.box(0, 0.25, 0, 0.8, 0.12, 1.5, WOOD); for (const x of [-0.36, 0.36]) for (const z of [-0.65, 0.65]) B.box(x, 0.35, z, 0.08, 0.5, 0.08, WOOD); B.gable(0, 0.8, 0, 1.05, 0.45, 1.7, roofc, { along: 'z', jit: 0.12 }).box(0.42, 0.45, 0, 0.03, 0.3, 0.9, 0, { team: 1 }).box(-0.42, 0.45, 0, 0.03, 0.3, 0.9, 0, { team: 1 }); G.push({ geo: B.build(), a: 'body' }); const R = new Model(1); R.cyl(0, -0.85, 0.1, 0.12, 0.12, 1.7, 0x8a6240, { rx: 1.57 }).cone(0, -0.1, 1.02, 0.15, 0.24, IRON, { rx: 1.57, n: 6 }); G.push({ geo: R.build(), a: 'thrust', p: [0, 0.62, 0.1] }); wheels(G, 0.46, [-0.5, 0.5]); return G; }
function catapult(L, n) { const B = new Model(0.8), G = [], c = { benin: 0x9a5a36, ayutthaya: 0xb03a26, goryeo: 0xa8322a }[n] || WOOD; for (const e of [-1, 1]) B.box(e * 0.32, 0.25, 0, 0.1, 0.14, 1.4, c).box(e * 0.32, 0.36, 0.1, 0.1, 0.75, 0.1, c, { rx: 0.12 }).box(e * 0.32, 0.4, 0.38, 0.07, 0.6, 0.07, c, { rx: -0.6 }); B.box(0, 1.05, 0.14, 0.76, 0.1, 0.12, c).box(0, 0.27, -0.6, 0.66, 0.1, 0.1, c).box(0, 0.27, 0.6, 0.66, 0.1, 0.1, c).cyl(0, 0.3 - 0.0, 0, 0.09, 0.09, 0.14, 0xd9c79a, { rz: 1.57 }).box(0, 0.75, 0.2, 0.3, 0.26, 0.03, 0, { team: 1 }); G.push({ geo: B.build(), a: 'body' }); const A = new Model(1); A.box(0, -0.04, -0.42, 0.08, 0.08, 1, 0x94693f).cyl(0, 0, -0.9, 0.09, 0.15, 0.1, WOOD).ball(0, 0.12, -0.9, 0.11, 0x8d8a84); G.push({ geo: A.build(), a: 'throw', p: [0, 0.4, 0] }); wheels(G, 0.44, [-0.48, 0.48]); return G; }
function rocketcart(L) { const B = new Model(0.8), G = []; B.box(0, 0.3, 0, 0.7, 0.1, 0.9, 0xa8322a); for (const e of [-1, 1]) B.box(e * 0.28, 0.3, -0.75, 0.05, 0.05, 0.8, WOOD, { rx: 0.15 }); B.box(0, 0.4, 0.05, 0.72, 0.5, 0.42, 0x8a2a20, { rx: -0.35 }).box(0, 0.4, 0.05, 0.76, 0.08, 0.46, 0, { team: 1, rx: -0.35 }); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) B.cone(-0.26 + i * 0.13, 0.62 + j * 0.13 - 0.06, 0.3 - j * 0.045, 0.035, 0.17, 0xe8c04a, { rx: 1.2, n: 4 }); B.cyl(0.36, 0.4, -0.25, 0.02, 0.02, 0.9, DARK, { n: 4 }).box(0.36, 1, -0.4, 0.02, 0.28, 0.3, 0, { team: 1 }); G.push({ geo: B.build(), a: 'body' }); wheels(G, 0.42, [0.05], 0.32); for (const r of man(L, { rank: 1, helm: 'band', weap: 'none' })) G.push({ geo: r.geo, a: r.a, p: [r.p ? r.p[0] : 0, r.p ? r.p[1] : 0, (r.p ? r.p[2] : 0) - 0.8] }); return G; }

// camels and llamas share a body plan with the horse but not a silhouette
function beast(L, o, rider, kind) {
  const B = new Model(0.85), c = kind === 'llama' ? 0xf0e6d2 : 0xcf9e62, G = [], y = kind === 'llama' ? 0.5 : 0.62;
  B.ball(0, y + 0.08, 0, 0.24, c, { sz: 1.75, sy: 0.95 }); if (kind === 'camel') B.ball(0, y + 0.33, -0.12, 0.17, c, { sy: 1.1 }).cyl(0, y + 0.02, 0.44, 0.1, 0.08, 0.32, c, { rx: 0.9, n: 7 }).cyl(0, y + 0.2, 0.62, 0.075, 0.07, 0.42, c, { rx: 0.1, n: 7 }).box(0, y + 0.58, 0.76, 0.13, 0.13, 0.32, c, { rx: 0.15, taper: 0.8 }); else B.cyl(0, y + 0.12, 0.36, 0.1, 0.085, 0.55, c, { rx: 0.18, n: 7 }).box(0, y + 0.62, 0.5, 0.12, 0.13, 0.25, c, { taper: 0.8 }).ball(0, y + 0.14, 0, 0.27, c, { sz: 1.4, jit: 0.12 });
  for (const e of [-1, 1]) B.cone(e * 0.05, y + (kind === 'camel' ? 0.72 : 0.74), kind === 'camel' ? 0.66 : 0.44, 0.03, 0.09, c, { n: 4 }); B.box(0, y + 0.24, 0, 0.44, 0.07, 0.46, 0, { team: 1 }); for (const e of [-1, 1]) B.box(e * 0.24, y - 0.1, 0, 0.03, 0.34, 0.4, 0, { team: 1 }).cyl(e * 0.23, y - 0.1, 0.06, 0.05, 0.07, 0.36, L.pants, { n: 6 }); G.push({ geo: B.build(), a: 'body' });
  for (const [z, e, a] of [[0.3, -1, 'legL'], [0.3, 1, 'legR'], [-0.32, -1, 'legR'], [-0.32, 1, 'legL']]) { const M = new Model(0.75); M.cyl(0, -y + 0.02, 0, 0.04, 0.06, y, c, { n: 6 }).cyl(0, -y - 0.01, 0, 0.065, 0.05, 0.06, 0x7a5a3a, { n: 6 }); G.push({ geo: M.build(), a, p: [e * 0.12, y, z] }); }
  for (const r of rider) G.push({ geo: r.geo, a: r.a, p: [(r.p ? r.p[0] : 0), (r.p ? r.p[1] : 0) + y + 0.3, (r.p ? r.p[2] : 0) - 0.02] }); void o; return G;
}
// ---- ships: hull shape and sail follow the nation
const HULL = { norway: [0x7a4f2e, 'square', 'dragon'], swiss: [0x8a5f3a, 'square', 'none'], benin: [0x5b3522, 'awning', 'none'], ayutthaya: [0xa8322a, 'batten', 'swan'], granada: [0x9a6a40, 'lateen', 'none'], goryeo: [0x6b3a28, 'batten', 'none'], mali: [0xb07a48, 'awning', 'horn'], georgia: [0x6b4a34, 'lateen', 'none'], inca: [0xd2b56a, 'square', 'reed'] };
function ship(n, k) {
  const [c, sail, bow] = HULL[n], G = [], B = new Model(0.75), L = { fisher: 0.75, ferry: 1.15, galley: 1.35, ramship: 1.3, barge: 1.2 }[k], W = { fisher: 0.28, ferry: 0.5, galley: 0.36, ramship: 0.36, barge: 0.55 }[k], N = 9;
  const at = (i) => { const q = i / N * 2 - 1; return { z: q * L, w: W * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(q), bow === 'reed' ? 2.2 : 3)), 0.7) + 0.02, y: 0.32 + Math.pow(Math.abs(q), 3) * (bow === 'dragon' || bow === 'swan' || bow === 'reed' ? 0.42 : 0.2) }; };
  for (let i = 0; i < N; i++) { const a = at(i), b = at(i + 1); for (const s of [1, -1]) { const p = [[s * a.w * 0.45, -0.16, a.z], [s * b.w * 0.45, -0.16, b.z], [s * b.w, b.y, b.z], [s * a.w, a.y, a.z]], q = p.map(([x, y, z]) => [x * 0.86, y, z]); if (s > 0) { B.quad(p[1], p[0], p[3], p[2], c, { ny: 3, jit: 0.1 }); B.quad(q[0], q[1], q[2], q[3], 0x5b4028); } else { B.quad(p[0], p[1], p[2], p[3], c, { ny: 3, jit: 0.1 }); B.quad(q[1], q[0], q[3], q[2], 0x5b4028); } for (const [u, v] of [[[1.05, -0.09], [1.05, 0.03]], [[1.05, 0.03], [0.82, 0.03]]]) { const e = [[s * a.w * u[0], a.y + u[1], a.z], [s * b.w * u[0], b.y + u[1], b.z], [s * b.w * v[0], b.y + v[1], b.z], [s * a.w * v[0], a.y + v[1], a.z]]; if (s > 0) e.reverse(); B.quad(...e, 0, { team: 1 }); } } B.quad([-a.w * 0.8, 0.14, a.z], [a.w * 0.8, 0.14, a.z], [b.w * 0.8, 0.14, b.z], [-b.w * 0.8, 0.14, b.z], 0xa8814f); B.quad([-b.w * 0.8, 0.14, b.z], [b.w * 0.8, 0.14, b.z], [a.w * 0.8, 0.14, a.z], [-a.w * 0.8, 0.14, a.z], 0xa8814f); }
  if (bow === 'dragon' || bow === 'swan') { const g = bow === 'swan' ? GOLD : c; B.cyl(0, 0.6, L - 0.02, 0.06, 0.05, 0.42, g, { rx: 0.25, n: 6 }).box(0, 0.98, L + 0.12, 0.1, 0.12, 0.24, g, { rx: 0.2, taper: 0.7 }); if (bow === 'dragon') B.cone(0, 1.05, L + 0.02, 0.04, 0.14, GOLD, { n: 4 }); }
  if (k === 'galley' || k === 'ramship') for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) B.ball(s * (W + 0.02), 0.3, i * L * 0.27, 0.1, i % 2 ? 0xf0e6d2 : 0, { team: i % 2 ? 0 : 1, sx: 0.3, d: 1 });
  if (k === 'ramship') B.cone(0, -0.12, L - 0.1, 0.13, 0.6, 0xc88a3a, { rx: 1.57, n: 6 }).cone(0, 0.04, L - 0.05, 0.08, 0.42, 0xc88a3a, { rx: 1.57, n: 6 });
  if (k === 'barge') { B.box(0, 0.16, 0.3, 0.5, 0.2, 0.7, WOOD).box(0.2, 0.3, 0.3, 0.08, 0.5, 0.08, WOOD).box(-0.2, 0.3, 0.3, 0.08, 0.5, 0.08, WOOD).ball(0.25, 0.25, -0.35, 0.12, 0x8d8a84, { d: 0 }).ball(-0.2, 0.25, -0.4, 0.12, 0x8d8a84, { d: 0 }); const A = new Model(1); A.box(0, -0.04, -0.35, 0.07, 0.07, 0.85, 0x94693f).ball(0, 0.08, -0.74, 0.1, 0x8d8a84); G.push({ geo: A.build(), a: 'throw', p: [0, 0.72, 0.3] }); }
  if (k === 'fisher') { B.ball(0, 0.22, -0.3, 0.15, 0x9ab8c4, { sy: 0.5 }).box(0.1, 0.16, 0.25, 0.2, 0.12, 0.2, 0xa87a48).cyl(0.16, 0.2, 0.1, 0.012, 0.012, 0.9, WOOD, { rx: 0.9, n: 4 }); }
  if (k === 'ferry') { for (const z of [-0.45, 0, 0.45]) B.box(0, 0.24, z, 0.75, 0.05, 0.14, 0x8a6240); }
  const mz = k === 'barge' ? -0.65 : k === 'fisher' ? 0 : -0.05, H = { fisher: 0.95, ferry: 1.5, galley: 1.65, ramship: 1.35, barge: 1.25 }[k], S = new Model(1), sw = W * (k === 'fisher' ? 2.1 : 2.3), cream = sail === 'batten' ? 0xe8c98a : 0xf5ecd8;
  if (sail === 'awning') { for (const x of [-1, 1]) for (const z of [-0.35, 0.35]) B.cyl(x * W * 0.65, 0.2, z * L, 0.025, 0.025, 0.65, WOOD, { n: 4 }); S.gable(0, 0.82, 0, W * 1.7, 0.24, L * 0.95, 0, { along: 'z', team: 1, trim: 0xe7c88c }); B.cyl(0, 0.1, mz, 0.035, 0.025, H, WOOD, { n: 5 }); S.box(0, H * 0.72, mz - 0.03, W * 1.3, H * 0.3, 0.03, cream); }
  else { B.cyl(0, 0.1, mz, 0.04, 0.03, H, WOOD, { n: 5 });
    if (sail === 'lateen') { for (const e of [0, 1]) { const a = [0.02, 0.5, mz + 0.5], b = [0.02, H + 0.15, mz - 0.15], d = [0.02, 0.55, mz - 0.75]; e ? S.tri(a, b, d, 0, 1) : S.tri(d, b, a, 0, 1); } S.cyl(0, H * 0.45, mz + 0.12, 0.02, 0.02, H * 0.9, WOOD, { rx: -0.5, n: 4 }); }
    else if (sail === 'batten') { for (let i = 0; i < 4; i++) S.box(0, 0.5 + i * H * 0.15, mz + 0.05, sw * (1 - i * 0.09), H * 0.14, 0.03, i % 2 ? cream : 0, { team: i % 2 ? 0 : 1 }).box(0, 0.5 + i * H * 0.15, mz + 0.07, sw * (1 - i * 0.09) + 0.05, 0.025, 0.03, WOOD); }
    else { for (let i = 0; i < 4; i++) S.box((i - 1.5) * sw * 0.25, 0.5, mz + 0.06 - Math.abs(i - 1.5) * 0.03, sw * 0.25, H * 0.55, 0.03, i % 2 ? cream : 0, { team: i % 2 ? 0 : 1 }); S.box(0, 0.5 + H * 0.55, mz + 0.05, sw + 0.12, 0.05, 0.05, WOOD); } }
  G.unshift({ geo: B.build(), a: 'body' }); G.push({ geo: S.build(), a: 'body' });
  if (k !== 'ferry') { const M = man(LOOK[n], { helm: LOOK[n].vill, weap: k === 'galley' ? 'recurve' : 'none', mounted: 1 }); for (const r of M) G.push({ geo: r.geo, a: r.a === 'arm' ? 'body' : r.a, p: [(r.p ? r.p[0] : 0), (r.p ? r.p[1] : 0) + 0.24, (r.p ? r.p[2] : 0) - L * 0.62] }); }
  return G;
}
function wild(t) {
  const B = new Model(0.85), G = [], D = t === 'deer', c = D ? 0xa8683a : 0x6f6a68, y = D ? 0.5 : 0.36, d = D ? 0x6b4226 : 0x4a4648;
  B.ball(0, y + 0.06, 0, D ? 0.17 : 0.15, c, { sz: 2, sy: 1 }).ball(0, y + 0.02, 0.02, 0.13, D ? 0xe8d4b4 : 0x9a9490, { sz: 1.9, sy: 0.9 });
  if (D) { B.cyl(0, y + 0.1, 0.3, 0.075, 0.055, 0.34, c, { rx: 0.45, n: 6 }).box(0, y + 0.38, 0.5, 0.1, 0.11, 0.22, c, { taper: 0.75 }).ball(0, y + 0.16, -0.36, 0.05, 0xf5ecd8, { d: 0 }); for (const e of [-1, 1]) { B.box(e * 0.09, y + 0.48, 0.42, 0.09, 0.04, 0.05, c); B.cyl(e * 0.07, y + 0.5, 0.43, 0.013, 0.01, 0.3, 0xd9c49a, { rz: -e * 0.5, n: 4 }).cyl(e * 0.15, y + 0.62, 0.46, 0.01, 0.008, 0.16, 0xd9c49a, { rx: 0.7, n: 4 }); } }
  else { B.ball(0, y + 0.12, 0.26, 0.15, c, { jit: 0.12 }).box(0, y + 0.13, 0.42, 0.14, 0.14, 0.18, c).box(0, y + 0.12, 0.56, 0.08, 0.08, 0.14, d).cyl(0, y - 0.02, -0.42, 0.06, 0.03, 0.34, c, { rx: 2.2, n: 5, jit: 0.15 }); for (const e of [-1, 1]) B.cone(e * 0.055, y + 0.26, 0.38, 0.035, 0.1, d, { n: 4 }).ball(e * 0.05, y + 0.23, 0.505, 0.017, 0xf5c84a, { d: 0 }); }
  G.push({ geo: B.build(), a: 'body' }); for (const [z, e, a] of [[0.22, -1, 'legL'], [0.22, 1, 'legR'], [-0.24, -1, 'legR'], [-0.24, 1, 'legL']]) { const M = new Model(0.8); M.cyl(0, -y + 0.01, 0, 0.025, 0.045, y, d, { n: 5 }); G.push({ geo: M.build(), a, p: [e * 0.08, y, z] }); } return G;
}
const pendant = (B, y) => B.ring(0, y + 0.36, 0, 0.115, 0.022, GOLD, { rx: 1.5, n: 10 }).ball(0, y + 0.3, 0.12, 0.035, GOLD, { d: 0 });
const big = (parts) => ({ parts, scale: 1.16 });
// style tells the animator how to swing the arm
export function unitParts(nation, type, rank) {
  const L = LOOK[nation], S = L.sword;
  if (HULL[nation] && ['fisher', 'ferry', 'galley', 'ramship', 'barge'].includes(type)) return { parts: ship(nation, type), style: type === 'barge' ? 'throw' : 'none', scale: 1 };
  switch (type) {
    case 'deer': case 'wolf': return { parts: wild(type), style: 'none' };
    case 'spearcaster': return { parts: man(L, { rank, helm: 'quilted', weap: 'javelin', sh: 'hide', quiver: 1, chest: 0xd9a24a }), style: 'toss' };
    case 'camelier': return { parts: beast(L, { rank }, man(L, { rank: Math.max(2, rank), helm: 'turban', weap: 'long', sh: 'hide', mounted: 1, chest: 0x2f4a8a }), 'camel'), style: 'chop' };
    case 'ridgerider': return { parts: mount(L, { rank }, man(L, { rank, helm: 'papakha', weap: 'curved', sh: 'buckler', mounted: 1, chest: 0x3a2a30, extra: (B, y) => { for (const e of [-1, 1]) for (let i = 0; i < 3; i++) B.box(e * (0.04 + i * 0.03), y + 0.26, 0.135, 0.02, 0.06, 0.02, STEEL); } })), style: 'chop' };
    case 'mailduelist': return { parts: man(L, { rank: Math.max(2, rank), helm: 'mailhood', weap: 'long', sh: 'buckler', chest: rank > 2 ? STEEL : IRON }), style: 'chop' };
    case 'slingrunner': return { parts: man(L, { rank, helm: 'llautu', weap: 'sling', armor: 1, extra: (B, y) => B.box(0.14, y - 0.02, 0.04, 0.1, 0.13, 0.12, 0xc8372d).box(0.14, y + 0.03, 0.04, 0.105, 0.03, 0.125, GOLD) }), style: 'toss' };
    case 'starmace': return { parts: man(L, { rank: Math.max(2, rank), helm: 'plume', weap: 'mace', sh: 'square', chest: 0xd9a24a, extra: (B, y) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) B.box(-0.09 + i * 0.06, y + 0.14 + j * 0.07, 0.13, 0.05, 0.05, 0.02, (i + j) % 2 ? 0x241a1a : 0xf0e2c4); } }), style: 'chop' };
    case 'h_norway': return { ...big(man({ ...L, beard: 0 }, { rank: 4, helm: 'braids', weap: 'axe', sh: 'round', chest: 0x3a4a5a, fur: 0xf0ece2, extra: pendant })), style: 'chop' };
    case 'h_swiss': return { ...big(man({ ...L, hair: 0x8a8278, beard: 1 }, { rank: 4, helm: 'feather', weap: 'halberd', chest: 0x2a2a30, extra: pendant })), style: 'thrust' };
    case 'h_benin': return { ...big(man(L, { rank: 4, helm: 'leopard', weap: 'ada', off: 'ada', fur: 0x2a2226, chest: 0x3a2030, extra: (B, y) => { pendant(B, y); B.ring(0, y + 0.38, 0, 0.12, 0.03, 0xc23a2a, { rx: 1.5, n: 10 }); } })), style: 'chop' };
    case 'h_ayutthaya': return { ...big(man(L, { rank: 4, helm: 'spire', weap: 'krabi', off: 'krabi', chest: 0x1f6f5c, extra: (B, y) => { pendant(B, y); for (const e of [-1, 1]) B.cone(e * 0.2, y + 0.33, 0, 0.07, 0.14, GOLD, { rz: -e * 0.9, n: 6 }); } })), style: 'chop' };
    case 'h_granada': return { ...big(mount({ ...L, horse: 0xf6f2ea }, { rank: 3, heavy: 1 }, man(L, { rank: 4, helm: 'turban', weap: 'javelin', sh: 'heart', mounted: 1, quiver: 1, chest: 0x27407a, extra: pendant }))), style: 'toss' };
    case 'h_goryeo': return { ...big(man(L, { rank: 4, helm: 'tassel', weap: 'glaive', chest: 0x7a1f28, extra: (B, y) => { pendant(B, y); for (let i = 0; i < 3; i++) B.cyl(0, y + 0.11 + i * 0.08, 0, 0.15 + i * 0.012, 0.15 + i * 0.012, 0.03, GOLD, { n: 8, sz: 0.8 }); } })), style: 'thrust' };
    case 'h_mali': return { ...big(beast(L, { rank: 3 }, man(L, { rank: 4, helm: 'turban', weap: 'long', mounted: 1, chest: 0x6a2f7a, extra: (B, y) => { pendant(B, y); B.ball(-0.2, y + 0.12, 0.16, 0.1, 0xc98f58).cyl(-0.2, y + 0.16, 0.2, 0.015, 0.015, 0.42, WOOD, { rx: 0.3, n: 4 }); } }), 'camel')), style: 'chop' };
    case 'h_georgia': return { ...big(man({ ...L, beard: 0 }, { rank: 4, helm: 'braids', weap: 'long', sh: 'buckler', chest: STEEL, fur: 0x5a1f2a, extra: pendant })), style: 'chop' };
    case 'h_inca': return { ...big(man(L, { rank: 4, helm: 'sun', weap: 'mace', sh: 'square', chest: 0xe2b33c, fur: 0xc8372d, extra: pendant })), style: 'chop' };
    case 'villager': return { parts: man(L, { helm: L.vill, weap: 'tool' }), style: 'chop' };
    case 'scout': if (nation === 'inca') return { parts: beast(L, { rank }, man(L, { rank, helm: rank > 1 ? 'plume' : 'llautu', weap: S, mounted: 1 }), 'llama'), style: 'chop' }; return { parts: mount(L, { rank }, man(L, { rank, helm: rank > 1 ? L.helm : L.vill, weap: S, mounted: 1 })), style: 'chop' };
    case 'spear': return { parts: man(L, { rank, helm: L.helm, weap: 'spear', sh: L.shield }), style: 'thrust' };
    case 'sword': return { parts: man(L, { rank, helm: L.helm, weap: S, sh: L.shield, armor: Math.max(2, rank) }), style: 'chop' };
    case 'archer': return { parts: man(L, { rank, helm: rank > 1 ? L.helm : L.vill, weap: nation === 'swiss' || nation === 'norway' ? 'bow' : 'recurve', quiver: 1, armor: rank - 1 || 1 }), style: 'bow' };
    case 'skirm': return { parts: man(L, { rank, helm: rank > 1 ? L.helm : L.vill, weap: 'javelin', sh: L.shield, armor: 1 }), style: 'toss' };
    case 'lancer': if (nation === 'inca') return { parts: man(L, { rank: Math.max(2, rank), helm: 'plume', weap: 'lance', sh: 'square', chest: 0x2f6a8a, fur: 0x1f1a1a, extra: (B, y) => { for (const e of [-1, 1]) for (let i = 0; i < 4; i++) B.box(e * (0.16 + i * 0.07), y + 0.16 + i * 0.05, -0.16, 0.06, 0.34 - i * 0.04, 0.02, i % 2 ? 0xf5f0e4 : 0x1f1a1a, { rz: e * -0.5 }); } }), style: 'thrust' }; return { parts: mount(L, { rank, heavy: 1 }, man(L, { rank: Math.max(2, rank), helm: L.helm, weap: 'lance', sh: L.shield, mounted: 1 })), style: 'thrust' };
    case 'healer': return { parts: man(L, { helm: 'hood', weap: 'staff', robe: 1, chest: 0xeee6d4 }), style: 'thrust' };
    case 'ram': return { parts: ram(L, nation), style: 'ram' };
    case 'catapult': return { parts: catapult(L, nation), style: 'throw' };
    case 'wolfcoat': return { parts: man(L, { rank, helm: 'wolf', weap: 'axe', off: 'axe', fur: 0x6f6a63, chest: rank > 2 ? 0x8d9399 : 0x5b4632 }), style: 'chop' };
    case 'skald': return { parts: man(L, { rank: 3, helm: 'crown', weap: 'long', chest: 0x2f4a6b, fur: rank > 1 ? 0xf0ece2 : 0x6b5640, extra: (B, y) => B.cone(-0.2, y + 0.02, 0.2, 0.07, 0.3, 0xf0e4c4, { rx: -1.9, n: 8 }).ring(-0.2, y + 0.1, 0.3, 0.06, 0.018, GOLD) }), style: 'chop' };
    case 'marksman': return { parts: man(L, { rank, helm: 'feather', weap: 'crossbow', quiver: 1, chest: rank > 2 ? STEEL : 0x6b3d24 }), style: 'bow' };
    case 'halberd': return { parts: man(L, { rank: Math.max(2, rank), helm: rank > 2 ? 'kettle' : 'feather', weap: 'halberd', chest: STEEL }), style: 'thrust' };
    case 'venombow': return { parts: man(L, { rank, helm: 'coil', weap: 'recurve', quiver: 1, armor: 1, extra: (B, y) => B.ring(0, y + 0.36, 0, 0.1, 0.028, 0x7ac043, { rx: 1.57, n: 10 }).cyl(0.15, y - 0.02, 0.08, 0.04, 0.05, 0.1, 0x7ac043, { n: 6 }) }), style: 'bow' };
    case 'leopard': return { parts: man(L, { rank, helm: 'leopard', weap: 'ada', fur: 0xe0a13a, armor: 1, extra: (B, y) => B.ring(0, y + 0.36, 0.01, 0.11, 0.03, 0xc23a2a, { rx: 1.5, n: 10 }) }), style: 'chop' };
    case 'bladedancer': return { parts: man(L, { rank, helm: 'dancer', weap: 'krabi', off: 'krabi', armor: rank > 1 ? 2 : 1, extra: (B, y) => { for (const e of [-1, 1]) B.ring(e * 0.19, y + 0.24, 0.02, 0.05, 0.014, GOLD, { rx: 1.57, n: 8 }); } }), style: 'chop' };
    case 'elephant': return { parts: elephant(L, rank), style: 'thrust' };
    case 'firethrower': return { parts: man(L, { rank, helm: rank > 1 ? 'wrapped' : 'turban', weap: 'pot', chest: 0x7a3a24, extra: (B, y) => { for (const e of [-1, 1]) B.ball(e * 0.14, y + 0.02, 0.1, 0.055, 0xb5653a); } }), style: 'toss' };
    case 'jinete': return { parts: mount(L, { rank }, man(L, { rank: Math.max(2, rank), helm: 'wrapped', weap: 'javelin', sh: 'heart', mounted: 1, quiver: 1 })), style: 'toss' };
    case 'oathguard': return { parts: man(L, { rank: Math.max(2, rank), helm: 'tassel', weap: 'glaive', chest: rank > 2 ? 0x2b2f36 : 0x2f4a6b, extra: (B, y) => { for (let i = 0; i < 3; i++) B.cyl(0, y + 0.13 + i * 0.075, 0, 0.145 + i * 0.012, 0.145 + i * 0.012, 0.025, GOLD, { n: 8, sz: 0.78 }); } }), style: 'thrust' };
    case 'rocketcart': return { parts: rocketcart(L), style: 'cart' };
  }
}

// ---- nature
export const TREES = {
  oak(v) { const m = new Model(0.75), c = [0x5f9a3a, 0x6da844, 0x548c38][v]; m.cyl(0, 0, 0, 0.11, 0.07, 0.6, 0x6b4a30, { n: 6 }); m.ball(0, 0.95, 0, 0.45, c, { jit: 0.1, sy: 0.9 }).ball(0.25, 0.75, 0.12, 0.3, c, { jit: 0.1 }).ball(-0.23, 0.78, -0.1, 0.32, c, { jit: 0.1 }); return m.build(); },
  maple(v) { const m = new Model(0.75), c = [0xd9772b, 0xc4502a, 0xdba33a][v]; m.cyl(0, 0, 0, 0.1, 0.06, 0.65, 0x5f4432, { n: 6 }); m.ball(0, 1, 0, 0.42, c, { jit: 0.13 }).ball(0.24, 0.78, 0.1, 0.29, c, { jit: 0.13 }).ball(-0.22, 0.82, -0.12, 0.3, c, { jit: 0.13 }); return m.build(); },
  pine(v, snow) { const m = new Model(0.7), c = [0x2f6b48, 0x387652, 0x295f41][v]; m.cyl(0, 0, 0, 0.09, 0.07, 0.4, 0x5b4030, { n: 6 }); for (let i = 0; i < 3; i++) { m.cone(0, 0.3 + i * 0.36, 0, 0.48 - i * 0.12, 0.62, c, { n: 7, jit: 0.1, ry: i }); if (snow) m.cone(0, 0.56 + i * 0.36, 0, 0.29 - i * 0.07, 0.38, 0xf2f6fa, { n: 7, ry: i }); } return m.build(); },
  palm(v) { const m = new Model(0.75); for (let i = 0; i < 5; i++) m.cyl(i * i * 0.012, i * 0.27, 0, 0.09 - i * 0.008, 0.075 - i * 0.008, 0.29, i % 2 ? 0x9a7548 : 0x8a6840, { n: 6, rz: -i * 0.04 }); for (let i = 0; i < 8; i++) { const q = i * 0.785 + v; m.box(0.2 + Math.cos(q) * 0.3, 1.36, Math.sin(q) * 0.3, 0.62, 0.03, 0.17, i % 2 ? 0x5f9a3a : 0x4d8534, { ry: -q, rz: -0.35, jit: 0.1 }); } m.ball(0.22, 1.3, 0.08, 0.07, 0x7a4a24).ball(0.14, 1.3, -0.07, 0.07, 0x7a4a24); return m.build(); },
};
export function nodeGeo(t, v) {
  const m = new Model(0.75);
  if (t === 'fish') { for (let i = 0; i < 5; i++) { const q = i * 1.26 + v, r = 0.2 + (i % 2) * 0.16, x = Math.cos(q) * r, z = Math.sin(q) * r; m.box(x, -0.02 + (i % 3) * 0.03, z, 0.09, 0.1, 0.3, i % 2 ? 0xc4d8e2 : 0x8fb4c4, { ry: q, rx: -0.5, taper: 0.6 }).box(x - Math.sin(q) * 0.17, -0.03, z - Math.cos(q) * 0.17, 0.02, 0.13, 0.1, 0x7aa0b4, { ry: q }); } m.ring(0, -0.01, 0, 0.5, 0.016, 0xe8f6fa, { rx: 1.57, n: 18 }).ring(0.1, -0.01, 0.1, 0.28, 0.014, 0xe8f6fa, { rx: 1.57, n: 14 }); }
  if (t === 'meat') m.ball(0, 0.12, 0, 0.17, 0xa8683a, { sz: 1.8, sy: 0.8 }).ball(0.02, 0.17, 0.05, 0.12, 0xc85048, { sy: 0.7 }).box(0, 0.08, 0.36, 0.09, 0.1, 0.2, 0xa8683a).cyl(0.07, 0.1, 0.36, 0.012, 0.01, 0.26, 0xd9c49a, { rz: -0.9, n: 4 });
  if (t === 'berry') { m.ball(0, 0.24, 0, 0.36, 0x3f7a36, { sy: 0.8, jit: 0.12 }).ball(0.2, 0.18, 0.15, 0.22, 0x4a8a3c, { jit: 0.12 }); for (let i = 0; i < 12; i++) { const q = i * 2.4, r = 0.12 + (i % 4) * 0.08; m.ball(Math.cos(q) * r * 1.1, 0.5 - r * 0.7, Math.sin(q) * r * 1.1, 0.055, 0xc22b56, { d: 0 }); } }
  if (t === 'stone') { m.ball(0, 0.22, 0, 0.42, 0x9d9a94, { d: 0, ry: v, sy: 0.85, jit: 0.1 }).ball(0.26, 0.12, 0.22, 0.24, 0xb0ada6, { d: 0, ry: v * 2, jit: 0.1 }).ball(-0.28, 0.1, 0.16, 0.18, 0x8c8983, { d: 0, jit: 0.1 }); }
  if (t === 'silver') { m.ball(0, 0.2, 0, 0.42, 0x5a5666, { d: 0, ry: v, sy: 0.85, jit: 0.1 }).ball(-0.25, 0.1, 0.22, 0.22, 0x4c4858, { d: 0, jit: 0.1 }); for (let i = 0; i < 7; i++) { const q = i * 0.9 + v; m.geo_(q, i); } }
  return m.build();
}
Model.prototype.geo_ = function (q, i) { return this.box(Math.cos(q) * 0.24, 0.3 + (i % 3) * 0.07, Math.sin(q) * 0.24, 0.1, 0.18 + (i % 2) * 0.08, 0.1, i % 2 ? 0xf4f8ff : 0xcfdcec, { rx: Math.sin(q) * 0.6, rz: -Math.cos(q) * 0.6, taper: 0.3 }); };
export function siteGeo() { const m = new Model(0.7); m.cyl(0, 0, 0, 1.7, 1.7, 0.06, 0x8f8a7c, { n: 18, jit: 0.08 }); for (let i = 0; i < 7; i++) { const q = i * 0.8976; m.box(Math.cos(q) * 1.4, 0, Math.sin(q) * 1.4, 0.34, 0.85 + ((i * 5) % 3) * 0.2, 0.22, 0xa7a297, { ry: -q + 1.57, taper: 0.78, row: 3, jit: 0.09 }); } m.box(0, 0, 0, 0.5, 1.7, 0.5, 0xb8b3a6, { taper: 0.6, row: 5, jit: 0.08 }).box(0, 0.7, 0, 0.42, 0.4, 0.42, 0, { team: 1 }).ball(0, 1.85, 0, 0.17, 0xe4eef8, { d: 0 }); return m.build(); }
export function projGeo(k) {
  const m = new Model(1);
  if (k === 'pebble') m.ball(0, 0, 0, 0.055, 0x8d8a84, { d: 0 }); else if (k === 'stone') m.ball(0, 0, 0, 0.15, 0x8d8a84, { d: 0 }); else if (k === 'pot') m.ball(0, 0, 0, 0.09, 0xb5653a).ball(0, 0.03, -0.1, 0.07, 0xffa52a, { d: 0 });
  else if (k === 'rocket') m.cyl(0, -0.25, 0, 0.02, 0.02, 0.5, 0x94693f, { rx: 1.57, n: 4 }).cyl(0, -0.08, 0.1, 0.045, 0.045, 0.16, 0xc8372d, { rx: 1.57, n: 6 }).ball(0, 0, -0.26, 0.07, 0xffc04a, { d: 0 });
  else { const L = k === 'javelin' ? 0.75 : k === 'bolt' ? 0.4 : 0.5; m.cyl(0, -L / 2, 0, 0.014, 0.014, L, 0xa9824f, { rx: 1.57, n: 4 }).cone(0, -0.05, L / 2 + 0.04, 0.035, 0.1, STEEL, { rx: 1.57, n: 4 }); if (k !== 'javelin') m.box(0, -0.035, -L / 2 + 0.04, 0.01, 0.07, 0.1, 0xf5f0e4).box(0, -0.005, -L / 2 + 0.04, 0.07, 0.01, 0.1, 0xf5f0e4); }
  return m.build();
}
