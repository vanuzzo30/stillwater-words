// All game rules live here: change numbers in this file to rebalance the game.
// Costs: f = food, w = timber, s = stone, g = silver.
export const RES = ['f', 'w', 's', 'g'];
export const RES_NAME = { f: 'Food', w: 'Timber', s: 'Stone', g: 'Silver' };
export const DT = 0.1; // seconds per simulation tick

export const AGES = [
  null,
  { name: 'Age of Hearths', short: 'Hearths' },
  { name: 'Age of Walls', short: 'Walls', cost: { f: 450 }, time: 40, need: ['barracks', 'granary', 'storehouse'],
    text: 'Unlocks archers, swordsmen, stables, towers and your first national unit.' },
  { name: 'Age of Banners', short: 'Banners', cost: { f: 800, g: 250 }, time: 50, need: ['range', 'stable', 'smithy', 'market'],
    text: 'Unlocks lancers, siege engines, shrines and the stronghold with your champion.' },
  { name: 'Age of Crowns', short: 'Crowns', cost: { f: 1000, g: 700 }, time: 60, need: ['siege', 'shrine', 'stronghold'],
    text: 'Unlocks elite ranks, final forging and the Monument.' },
];

// Each time you advance you swear one of two doctrines. The other is lost for this match.
// mods: [who, stat, op, value]
export const DOCTRINES = {
  2: [
    { id: 'harvest', name: 'Harvest Law', text: 'Fields yield 20% more food.', mods: [['eco', 'field', '*', 1.2]] },
    { id: 'muster', name: 'Muster Law', text: 'Infantry train 25% faster and cost 10% less.', mods: [['inf', 'train', '*', 0.75], ['inf', 'cost', '*', 0.9]] },
  ],
  3: [
    { id: 'guild', name: 'Guild Charter', text: 'Timber, stone and silver come in 15% faster.', mods: [['eco', 'w', '*', 1.15], ['eco', 's', '*', 1.15], ['eco', 'g', '*', 1.15]] },
    { id: 'council', name: 'War Council', text: 'All soldiers deal 10% more damage.', mods: [['mil', 'atk', '*', 1.1]] },
  ],
  4: [
    { id: 'masons', name: 'Master Masons', text: 'Buildings gain 30% health and strongholds cost 25% less.', mods: [['bldg', 'hp', '*', 1.3], ['stronghold', 'cost', '*', 0.75]] },
    { id: 'levy', name: 'Realm Levy', text: 'Population limit +20 and all units train 15% faster.', mods: [['eco', 'popmax', '+', 20], ['all', 'train', '*', 0.85]] },
  ],
};

// tags drive counters. bonus: extra damage against a tag.
// dmg: m melee, p pierce, s siege. rof: seconds between blows. r: body radius.
const U = (o) => ({ arm: 0, parm: 0, rng: 0.5, dmg: 'm', rof: 1.6, los: 6, r: 0.3, tier: null, bonus: {}, ...o });
export const UNITS = {
  villager: U({ name: 'Villager', at: 'hall', age: 1, cost: { f: 50 }, time: 13, hp: 32, atk: 3, spd: 1.9, tags: ['vill'], text: 'Gathers, builds and repairs.' }),
  scout: U({ name: 'Outrider', at: 'stable', age: 2, cost: { f: 75 }, time: 14, hp: 60, atk: 5, spd: 3.4, los: 10, r: 0.42, parm: 2, tags: ['mil', 'cav'], tier: 'cav', bonus: { heal: 8, siege: 6 }, text: 'Fast light rider. Scouts, raids villagers and runs down siege crews.' }),
  spear: U({ name: 'Spearman', at: 'barracks', age: 1, cost: { f: 40, w: 25 }, time: 13, hp: 52, atk: 5, spd: 1.85, tags: ['mil', 'inf', 'spear'], tier: 'inf', bonus: { cav: 14, ele: 18 }, text: 'Cheap and steady. Stops cavalry and elephants.' }),
  sword: U({ name: 'Swordsman', at: 'barracks', age: 2, cost: { f: 55, g: 25 }, time: 15, hp: 72, atk: 9, arm: 1, parm: 1, spd: 1.85, tags: ['mil', 'inf'], tier: 'inf', bonus: { spear: 4, bldg: 5 }, text: 'Solid all-round infantry. Beats spears and wrecks buildings.' }),
  archer: U({ name: 'Archer', at: 'range', age: 2, cost: { w: 30, g: 40 }, time: 16, hp: 36, atk: 6, dmg: 'p', rng: 5.5, rof: 1.9, spd: 1.85, los: 7, tags: ['mil', 'arch'], tier: 'arch', bonus: { spear: 3 }, proj: 'arrow', text: 'Strong in numbers. Beats infantry, dies to cavalry.' }),
  skirm: U({ name: 'Skirmisher', at: 'range', age: 2, cost: { f: 30, w: 35 }, time: 14, hp: 38, atk: 4, dmg: 'p', rng: 5, rof: 2.2, spd: 1.9, parm: 4, los: 7, tags: ['mil', 'arch'], tier: 'arch', bonus: { arch: 7 }, proj: 'javelin', text: 'Javelins and a shield. The answer to archers.' }),
  lancer: U({ name: 'Lancer', at: 'stable', age: 3, cost: { f: 65, g: 75 }, time: 20, hp: 120, atk: 12, arm: 2, parm: 2, rof: 1.8, spd: 2.7, r: 0.45, tags: ['mil', 'cav'], tier: 'cav', bonus: { arch: 3 }, text: 'Heavy cavalry. Crushes archers and siege, fears spears.' }),
  healer: U({ name: 'Healer', at: 'shrine', age: 3, cost: { g: 90 }, time: 20, hp: 35, atk: 0, spd: 1.7, rng: 4, los: 7, tags: ['mil', 'heal'], heal: 4, text: 'Mends wounded soldiers and villagers nearby.' }),
  ram: U({ name: 'Ram', at: 'siege', age: 3, cost: { w: 160, g: 60 }, time: 26, hp: 240, atk: 4, dmg: 's', rof: 3, parm: 60, arm: -2, spd: 1.25, r: 0.6, tags: ['mil', 'siege'], bonus: { bldg: 75 }, text: 'Shrugs off arrows and batters buildings. Protect it from swords.' }),
  catapult: U({ name: 'Catapult', at: 'siege', age: 3, cost: { w: 170, g: 130 }, time: 32, hp: 80, atk: 34, dmg: 's', rng: 8.5, minr: 2, rof: 5, parm: 5, spd: 1.2, los: 9, r: 0.6, tags: ['mil', 'siege'], bonus: { bldg: 40 }, splash: 1.3, proj: 'stone', text: 'Hurls stones that hit everything where they land.' }),

  // Norway
  wolfcoat: U({ name: 'Wolfcoat', nation: 'norway', at: 'barracks', age: 2, cost: { f: 60, g: 35 }, time: 15, hp: 78, atk: 8, rof: 1.3, spd: 2.05, tags: ['mil', 'inf', 'uniq'], tier: 'uniq', bonus: { bldg: 3 }, ability: 'frenzy', weapon: 'Twin hand axes', text: 'Wolf-hide raider with an axe in each hand.' }),
  skald: U({ name: 'Skald', nation: 'norway', at: 'stronghold', age: 3, champ: 1, cost: { f: 80, g: 70 }, time: 20, hp: 115, atk: 13, arm: 2, parm: 2, spd: 1.9, tags: ['mil', 'inf', 'uniq'], tier: 'uniq', ability: 'warsong', weapon: 'Rune sword and horn', text: 'Warrior-poet whose song drives the whole line forward.' }),
  // Swiss Cantons
  marksman: U({ name: 'Bolt Marksman', nation: 'swiss', at: 'range', age: 2, cost: { w: 45, g: 45 }, time: 19, hp: 40, atk: 12, dmg: 'p', rng: 6, rof: 3.1, parm: 1, spd: 1.75, los: 8, tags: ['mil', 'arch', 'uniq'], tier: 'uniq', bonus: { inf: 2 }, proj: 'bolt', ability: 'aimed', weapon: 'Heavy crossbow', text: 'Slow, hard-hitting crossbow.' }),
  halberd: U({ name: 'Canton Halberdier', nation: 'swiss', at: 'stronghold', age: 3, champ: 1, cost: { f: 70, g: 55 }, time: 18, hp: 105, atk: 13, arm: 2, parm: 1, rng: 1.1, rof: 1.9, spd: 1.8, tags: ['mil', 'inf', 'uniq'], tier: 'uniq', bonus: { cav: 14, ele: 18 }, ability: 'brace', weapon: 'Halberd', text: 'Reaches over the front rank and breaks charges.' }),
  // Benin
  venombow: U({ name: 'Venom Bowman', nation: 'benin', at: 'range', age: 2, cost: { f: 30, g: 38 }, time: 16, hp: 44, atk: 5, dmg: 'p', rng: 5.5, rof: 1.8, spd: 2.05, los: 7, tags: ['mil', 'arch', 'uniq'], tier: 'uniq', poison: 2, proj: 'arrow', ability: 'venom', weapon: 'Poisoned short bow', text: 'Every arrow keeps hurting after it lands.' }),
  leopard: U({ name: 'Leopard Hunter', nation: 'benin', at: 'stronghold', age: 3, champ: 1, cost: { f: 75, g: 55 }, time: 17, hp: 108, atk: 14, arm: 1, parm: 2, rof: 1.4, spd: 2.35, los: 8, tags: ['mil', 'inf', 'uniq'], tier: 'uniq', bonus: { arch: 5 }, ability: 'pounce', weapon: 'Curved ada blade', text: 'Royal hunter in leopard skins. Leaps over the front line.' }),
  // Ayutthaya
  bladedancer: U({ name: 'Blade Dancer', nation: 'ayutthaya', at: 'barracks', age: 2, cost: { f: 65, g: 30 }, time: 15, hp: 66, atk: 7, arm: 1, rof: 1.15, spd: 2, tags: ['mil', 'inf', 'uniq'], tier: 'uniq', bonus: { inf: 2 }, ability: 'whirl', weapon: 'Paired krabi swords', text: 'Two swords, no shield, never still.' }),
  elephant: U({ name: 'Royal Elephant', nation: 'ayutthaya', at: 'stronghold', age: 3, champ: 1, cost: { f: 150, g: 90 }, time: 30, hp: 330, atk: 18, arm: 2, parm: 3, rng: 0.7, rof: 2.2, spd: 1.65, r: 0.75, tags: ['mil', 'ele', 'uniq'], tier: 'uniq', bonus: { bldg: 18 }, splash: 0.9, ability: 'stampede', weapon: 'Tusks and a ngao glaive', text: 'Hits everyone in front of it. Keep it away from spears.' }),
  // Granada
  firethrower: U({ name: 'Fire Thrower', nation: 'granada', at: 'range', age: 2, cost: { w: 40, g: 40 }, time: 17, hp: 44, atk: 7, dmg: 's', rng: 4, rof: 2.4, spd: 1.9, tags: ['mil', 'arch', 'uniq'], tier: 'uniq', splash: 0.9, bonus: { bldg: 9 }, proj: 'pot', ability: 'firepot', weapon: 'Naphtha pots', text: 'Short range, but burns groups and buildings.' }),
  jinete: U({ name: 'Jinete', nation: 'granada', at: 'stronghold', age: 3, champ: 1, cost: { f: 60, g: 80 }, time: 19, hp: 85, atk: 10, dmg: 'p', rng: 4.2, rof: 1.8, arm: 1, parm: 1, spd: 2.9, los: 8, r: 0.42, tags: ['mil', 'cav', 'uniq'], tier: 'uniq', bonus: { inf: 2 }, proj: 'javelin', ability: 'dash', weapon: 'Javelins from horseback', text: 'Throws, wheels away and throws again.' }),
  // Goryeo
  oathguard: U({ name: 'Oath Guard', nation: 'goryeo', at: 'barracks', age: 2, cost: { f: 65, g: 35 }, time: 16, hp: 78, atk: 8, arm: 2, parm: 2, spd: 1.8, tags: ['mil', 'inf', 'uniq'], tier: 'uniq', bonus: { cav: 4 }, ability: 'ward', weapon: 'Woldo moon blade', text: 'Sworn guards who shield the soldiers beside them.' }),
  rocketcart: U({ name: 'Rocket Cart', nation: 'goryeo', at: 'stronghold', age: 3, champ: 1, cost: { w: 120, g: 100 }, time: 26, hp: 90, atk: 14, dmg: 'p', rng: 7.5, minr: 1.5, rof: 3.2, parm: 3, spd: 1.45, los: 9, r: 0.55, tags: ['mil', 'siege', 'uniq'], tier: 'uniq', splash: 0.8, proj: 'rocket', ability: 'barrage', weapon: 'Hwacha rocket rack', text: 'A wheeled rack of rockets. Deadly to crowds.' }),
};

export const ABILITIES = {
  frenzy: { name: 'Frenzy', cd: 25, dur: 8, text: 'Strikes twice as fast for 8 seconds, but loses 2 armour.', buff: { rof: 0.5, armor: -2 }, self: 1 },
  warsong: { name: 'War song', cd: 30, dur: 10, rad: 5, text: 'Allies within 5 tiles deal 25% more damage and move 10% faster for 10 seconds.', buff: { atk: 1.25, spd: 1.1 }, self: 1 },
  brace: { name: 'Brace', cd: 25, dur: 9, text: 'Plants the halberd for 9 seconds: cannot move, +5 armour, returns half of all melee damage.', buff: { spd: 0, armor: 5, reflect: 0.5 }, self: 1 },
  aimed: { name: 'Aimed bolt', cd: 20, range: 9, text: 'One bolt for four times the damage, at up to 9 tiles.' },
  venom: { name: 'Venom rain', cd: 22, range: 6.5, rad: 2, text: 'Poisons every enemy in a small area for 6 seconds.' },
  pounce: { name: 'Pounce', cd: 18, range: 6, text: 'Leaps onto a target for double damage and stuns it for 2 seconds.' },
  whirl: { name: 'Whirl', cd: 12, range: 1.6, rad: 1.8, text: 'Cuts every enemy in reach for 1.5 times normal damage.' },
  stampede: { name: 'Stampede', cd: 30, dur: 5, text: 'Runs 80% faster for 5 seconds and tramples enemies underfoot.', buff: { spd: 1.8, trample: 9 }, self: 1 },
  firepot: { name: 'Burning ground', cd: 20, range: 5.5, rad: 1.8, text: 'Sets an area alight for 6 seconds. Buildings burn twice as fast.' },
  dash: { name: 'Feigned flight', cd: 20, dur: 5, text: '60% faster for 5 seconds and dodges most attacks.', buff: { spd: 1.6, dodge: 0.6 }, self: 1 },
  ward: { name: 'Sworn ward', cd: 30, dur: 8, rad: 3, text: 'Nearby allies each absorb 35 damage for 8 seconds.', buff: { shield: 35 }, self: 1 },
  barrage: { name: 'Barrage', cd: 28, range: 8.5, rad: 2.2, text: 'Empties the rack: 12 rockets over a wide area.' },
};

const B = (o) => ({ arm: 0, parm: 6, los: 6, pop: 0, trains: [], drop: '', ...o });
export const BUILDINGS = {
  hall: B({ name: 'Great Hall', s: 4, age: 2, cost: { w: 300, s: 150 }, time: 90, hp: 1700, los: 10, pop: 10, drop: 'fwsg', atk: 6, rng: 7, rof: 2, hold: 15, key: 'H', text: 'Trains villagers, takes in every resource and shelters 15.' }),
  house: B({ name: 'House', s: 2, age: 1, cost: { w: 40 }, time: 16, hp: 350, pop: 8, key: 'E', text: 'Raises your population room by 8.' }),
  storehouse: B({ name: 'Storehouse', s: 2, age: 1, cost: { w: 80 }, time: 18, hp: 380, drop: 'wsg', key: 'S', text: 'Drop-off for timber, stone and silver.' }),
  granary: B({ name: 'Granary', s: 2, age: 1, cost: { w: 80 }, time: 18, hp: 380, drop: 'f', key: 'G', text: 'Drop-off for food. Improves fields.' }),
  field: B({ name: 'Field', s: 3, age: 1, cost: { w: 60 }, time: 8, hp: 100, flat: 1, key: 'F', text: 'Endless food for one farmer.' }),
  barracks: B({ name: 'Barracks', s: 3, age: 1, cost: { w: 130 }, time: 30, hp: 900, key: 'B', text: 'Trains infantry.' }),
  palisade: B({ name: 'Palisade', s: 1, age: 1, cost: { w: 3 }, time: 4, hp: 130, wall: 1, key: 'P', text: 'Cheap wooden wall. Drag to place a line.' }),
  gate: B({ name: 'Gate', s: 1, age: 1, cost: { w: 30 }, time: 10, hp: 600, wall: 1, gate: 1, key: 'T', text: 'Opens only for you and your allies. Can replace a wall piece.' }),
  range: B({ name: 'Archery Yard', s: 3, age: 2, cost: { w: 150 }, time: 30, hp: 850, key: 'R', text: 'Trains ranged soldiers.' }),
  stable: B({ name: 'Stable', s: 3, age: 2, cost: { w: 150 }, time: 30, hp: 850, key: 'A', text: 'Trains cavalry.' }),
  smithy: B({ name: 'Smithy', s: 3, age: 2, cost: { w: 130 }, time: 28, hp: 850, key: 'M', text: 'Forges better weapons and armour.' }),
  market: B({ name: 'Market', s: 3, age: 2, cost: { w: 130 }, time: 28, hp: 800, key: 'K', text: 'Trades one resource for another at shifting prices.' }),
  wall: B({ name: 'Stone Wall', s: 1, age: 2, cost: { s: 5 }, time: 7, hp: 700, arm: 4, parm: 10, wall: 1, key: 'L', text: 'Strong wall. Drag to place a line.' }),
  tower: B({ name: 'Watchtower', s: 2, age: 2, cost: { w: 50, s: 110 }, time: 40, hp: 850, los: 10, atk: 7, rng: 7.5, rof: 1.8, hold: 5, key: 'W', text: 'Shoots at enemies. Holds 5 for extra arrows.' }),
  siege: B({ name: 'Siege Works', s: 3, age: 3, cost: { w: 200 }, time: 34, hp: 900, key: 'I', text: 'Builds rams and catapults.' }),
  shrine: B({ name: 'Shrine', s: 3, age: 3, cost: { w: 140, s: 50 }, time: 34, hp: 900, key: 'N', text: 'Trains healers.' }),
  stronghold: B({ name: 'Stronghold', s: 4, age: 3, cost: { s: 480 }, time: 100, hp: 3200, arm: 3, parm: 10, los: 11, pop: 15, atk: 11, rng: 8.5, rof: 1.4, hold: 20, key: 'D', text: 'Mighty fortress. Trains your champion and holds 20.' }),
  monument: B({ name: 'Monument', s: 4, age: 4, cost: { f: 800, w: 800, s: 700, g: 800 }, time: 200, hp: 3500, los: 8, key: 'O', text: 'Hold it for 5 minutes after it is finished to win the match.' }),
};
export const MONUMENT_HOLD = 300;

const line = (id, tag, name2, name3, at) => [
  [id + '2', { name: name2, at, age: 3, cost: { f: 180, g: 110 }, time: 35, mods: [[tag, 'hp', '*', 1.2], [tag, 'atk', '+', 2]], rank: [tag, 2], text: 'Rank II: +20% health, +2 attack.' }],
  [id + '3', { name: name3, at, age: 4, req: id + '2', cost: { f: 380, g: 280 }, time: 50, mods: [[tag, 'hp', '*', 1.2], [tag, 'atk', '+', 3], [tag, 'arm', '+', 1], [tag, 'parm', '+', 1]], rank: [tag, 3], text: 'Rank III: +20% health, +3 attack, +1 armour.' }],
];
const steps = (id, at, ages, names, costs, mods, text) => names.map((name, i) => [id + (i + 1), { name, at, age: ages[i], req: i ? id + i : null, cost: costs[i], time: 24 + i * 10, mods, text }]);
export const TECHS = Object.fromEntries([
  ...steps('axes', 'storehouse', [1, 2, 3], ['Whetted Axes', 'Long Saws', 'Timber Sleds'], [{ f: 80, w: 40 }, { f: 150, w: 80 }, { f: 280, w: 160 }], [['eco', 'w', '*', 1.18]], 'Timber comes in 18% faster.'),
  ...steps('picks', 'storehouse', [2, 3], ['Iron Picks', 'Deep Shafts'], [{ f: 140, w: 80 }, { f: 260, w: 180 }], [['eco', 's', '*', 1.18], ['eco', 'g', '*', 1.18]], 'Stone and silver come in 18% faster.'),
  ...steps('plough', 'granary', [1, 2, 3], ['Ox Plough', 'Resting Fallows', 'Irrigation'], [{ f: 60, w: 60 }, { f: 130, w: 130 }, { f: 240, w: 240 }], [['eco', 'field', '*', 1.15]], 'Fields yield 15% more.'),
  ['baskets', { name: 'Woven Baskets', at: 'hall', age: 1, cost: { f: 60 }, time: 20, mods: [['vill', 'hp', '+', 12], ['eco', 'carry', '+', 3]], text: 'Villagers carry 3 more and gain 12 health.' }],
  ['carts', { name: 'Pack Frames', at: 'hall', age: 2, cost: { f: 170, w: 70 }, time: 30, mods: [['vill', 'spd', '*', 1.1], ['eco', 'carry', '+', 5]], text: 'Villagers walk 10% faster and carry 5 more.' }],
  ['cranes', { name: 'Guild Builders', at: 'hall', age: 3, cost: { w: 200, s: 100 }, time: 35, mods: [['eco', 'build', '*', 1.35], ['bldg', 'hp', '*', 1.12]], text: 'Build 35% faster, buildings gain 12% health.' }],
  ...steps('blades', 'smithy', [2, 3, 4], ['Tempered Blades', 'Folded Steel', 'Master Edges'], [{ f: 120 }, { f: 200, g: 110 }, { f: 300, g: 230 }], [['melee', 'atk', '+', 1.5]], 'Infantry and cavalry gain 1.5 attack.'),
  ...steps('fletch', 'smithy', [2, 3, 4], ['Goose Fletching', 'Barbed Heads', 'Hardened Points'], [{ f: 90, g: 50 }, { f: 180, g: 130 }, { f: 280, g: 220 }], [['arch', 'atk', '+', 1], ['arch', 'rng', '+', 0.4], ['tower', 'atk', '+', 1], ['stronghold', 'atk', '+', 1]], 'Ranged soldiers gain 1 attack and range. Towers hit harder.'),
  ...steps('mail', 'smithy', [2, 3, 4], ['Boiled Leather', 'Riveted Coats', 'Crown Harness'], [{ f: 110 }, { f: 210, g: 100 }, { f: 320, g: 210 }], [['mil', 'arm', '+', 1], ['mil', 'parm', '+', 1]], 'All soldiers gain 1 armour.'),
  ...line('inf', 'inf', 'Seasoned Infantry', 'Infantry of the Crown', 'barracks'),
  ...line('arch', 'arch', 'Seasoned Archers', 'Archers of the Crown', 'range'),
  ...line('cav', 'cav', 'Seasoned Riders', 'Riders of the Crown', 'stable'),
  ['champ', { name: 'Elite Champions', at: 'stronghold', age: 4, cost: { f: 500, g: 420 }, time: 60, mods: [['champ', 'hp', '*', 1.25], ['champ', 'atk', '+', 4], ['champ', 'arm', '+', 1]], rank: ['champ', 3], text: 'Your stronghold champion gains 25% health, 4 attack and 1 armour.' }],
  ['engine', { name: 'Counterweights', at: 'siege', age: 4, cost: { w: 300, g: 250 }, time: 45, mods: [['siege', 'atk', '*', 1.25], ['siege', 'hp', '*', 1.25]], text: 'Siege engines gain 25% damage and health.' }],
  // National techs
  ['n_norway', { name: 'Sagas of the Fjords', nation: 'norway', at: 'stronghold', age: 3, cost: { f: 300, g: 200 }, time: 40, mods: [['inf', 'spd', '*', 1.12], ['inf', 'bldgatk', '+', 5]], text: 'Infantry move 12% faster and do 5 more damage to buildings.' }],
  ['n_swiss', { name: 'Oath of the Cantons', nation: 'swiss', at: 'stronghold', age: 3, cost: { f: 300, g: 200 }, time: 40, mods: [['spear', 'hp', '*', 1.25], ['halberd', 'hp', '*', 1.15], ['arch', 'hp', '+', 10]], text: 'Spearmen gain 25% health, halberdiers 15%, ranged soldiers +10.' }],
  ['n_benin', { name: 'Brass Casters', nation: 'benin', at: 'stronghold', age: 3, cost: { f: 250, g: 250 }, time: 40, mods: [['mil', 'arm', '+', 1], ['uniq', 'rof', '*', 0.88]], text: 'Soldiers gain 1 armour. National units attack 12% faster.' }],
  ['n_ayutthaya', { name: 'Royal Kraal', nation: 'ayutthaya', at: 'stronghold', age: 3, cost: { f: 350, g: 150 }, time: 40, mods: [['ele', 'cost', '*', 0.8], ['ele', 'spd', '*', 1.12], ['cav', 'hp', '*', 1.1]], text: 'Elephants cost 20% less and walk 12% faster. Cavalry gains 10% health.' }],
  ['n_granada', { name: 'Vega Studs', nation: 'granada', at: 'stronghold', age: 3, cost: { f: 300, g: 200 }, time: 40, mods: [['cav', 'train', '*', 0.7], ['cav', 'atk', '+', 2]], text: 'Cavalry trains 30% faster and gains 2 attack.' }],
  ['n_goryeo', { name: 'Powder Bureau', nation: 'goryeo', at: 'stronghold', age: 3, cost: { w: 250, g: 250 }, time: 40, mods: [['siege', 'rng', '+', 1], ['siege', 'atk', '*', 1.15], ['tower', 'rng', '+', 1]], text: 'Siege units and towers gain 1 range. Siege deals 15% more damage.' }],
]);

export const NATIONS = {
  norway: { name: 'Norway', style: 'Turf roofs, carved gables and stave towers', blurb: 'Fast, fierce infantry that hits early and keeps coming.', perks: ['Infantry have 10% more health', 'Timber comes in 10% faster'],
    mods: [['inf', 'hp', '*', 1.1], ['eco', 'w', '*', 1.1]], units: ['wolfcoat', 'skald'], scale: [0, 2, 3, 5, 7, 9, 10] },
  swiss: { name: 'Swiss Cantons', style: 'Half-timbered chalets and red-capped towers', blurb: 'Patient defenders with reach, crossbows and solid walls.', perks: ['Spearmen cost 15% less', 'Buildings have 15% more health'],
    mods: [['spear', 'cost', '*', 0.85], ['bldg', 'hp', '*', 1.15]], units: ['marksman', 'halberd'], scale: [0, 2, 4, 5, 7, 9, 11] },
  benin: { name: 'Benin', style: 'Ribbed red-earth walls, stepped turrets and brass', blurb: 'Quick ambushers who poison, leap and vanish.', perks: ['Infantry move 8% faster and train 20% faster', 'Fields cost 40% less and yield 8% more'],
    mods: [['inf', 'spd', '*', 1.08], ['inf', 'train', '*', 0.8], ['field', 'cost', '*', 0.6], ['eco', 'field', '*', 1.08]], units: ['venombow', 'leopard'], scale: [0, 3, 5, 7, 10] },
  ayutthaya: { name: 'Ayutthaya', style: 'Stacked gables, white plinths and golden spires', blurb: 'Rich harvests that feed elephants.', perks: ['Fields yield 12% more', 'Cavalry has 10% more health'],
    mods: [['eco', 'field', '*', 1.12], ['cav', 'hp', '*', 1.1]], units: ['bladedancer', 'elephant'], scale: [0, 2, 4, 7, 9] },
  granada: { name: 'Granada', style: 'Pale battlements, tiled courts and horseshoe arches', blurb: 'Raiders on fast horses, paid for in silver.', perks: ['Cavalry moves 6% faster', 'Silver comes in 12% faster'],
    mods: [['cav', 'spd', '*', 1.06], ['eco', 'g', '*', 1.12]], units: ['firethrower', 'jinete'], scale: [0, 1, 4, 5, 7, 8, 10] },
  goryeo: { name: 'Goryeo', style: 'Sweeping blue-tiled eaves on red pillars', blurb: 'Long-ranged scholars of powder and steel.', perks: ['Archers have 0.5 more range', 'Research is 20% faster'],
    mods: [['arch', 'rng', '+', 0.5], ['eco', 'research', '*', 0.8]], units: ['oathguard', 'rocketcart'], scale: [0, 2, 5, 7, 9] },
};

export const DIFFICULTY = {
  settler: { name: 'Settler', text: 'Slow to grow, raids late and in small bands. Good for learning.', gather: 0.7, think: 3, maxV: 22, first: 780, wave: 6, grow: 3, army: 24, smart: 0, start: 1 },
  captain: { name: 'Captain', text: 'Builds a sensible economy and attacks with mixed armies.', gather: 0.95, think: 1.6, maxV: 38, first: 540, wave: 10, grow: 5, army: 50, smart: 1, start: 1 },
  warlord: { name: 'Warlord', text: 'Counters your army, uses abilities and strikes early. No resource bonus.', gather: 1, think: 0.8, maxV: 54, first: 390, wave: 12, grow: 7, army: 75, smart: 2, start: 1 },
  conqueror: { name: 'Conqueror', text: 'A Warlord that also gathers 35% faster and starts richer.', gather: 1.35, think: 0.6, maxV: 60, first: 330, wave: 13, grow: 9, army: 85, smart: 2, start: 1.6 },
};

export const MAPS = {
  larkfield: { name: 'Larkfield', text: 'Open meadow and scattered copses. Room to grow, nowhere to hide.', theme: 'meadow' },
  twinfords: { name: 'The Twin Fords', text: 'A winding river splits the land. Armies meet at the crossings.', theme: 'autumn' },
  ashenpass: { name: 'Ashen Pass', text: 'Rock ridges with narrow gaps. A few walls go a long way.', theme: 'heath' },
  sunscour: { name: 'Sunscour Basin', text: 'Dry country, rich in silver. Timber grows only by the pools.', theme: 'desert' },
  frostmere: { name: 'Frostmere', text: 'Dense pine around a frozen lake. You can march on the ice but not build there.', theme: 'snow' },
};
export const SIZES = { small: { name: 'Small', n: 80 }, medium: { name: 'Medium', n: 104 }, large: { name: 'Large', n: 128 } };
export const COLORS = [
  { name: 'Blue', hex: 0x2f6fde }, { name: 'Red', hex: 0xd8342b }, { name: 'Yellow', hex: 0xf0c419 }, { name: 'Teal', hex: 0x14a89a }, { name: 'Violet', hex: 0x8f4bd0 }, { name: 'Orange', hex: 0xf0802a },
];
export const START = { f: 250, w: 250, s: 150, g: 100 };
export const GATHER = { berry: 0.75, field: 0.6, tree: 0.62, stone: 0.55, silver: 0.6 };
export const RES_KIND = { berry: 'f', field: 'f', tree: 'w', stone: 's', silver: 'g' };
export const POPMAX = 120;
