// Lasting progress in this browser: wins by nation, campaign missions, achievements.
import { NATIONS } from './data.js';
export const FEATS = {
  first: ['First Hearth', 'Win a match.'], conqueror: ['Iron Winter', 'Win against a Conqueror.'], monument: ['Built to Last', 'Win by holding a Monument.'], stones: ['Oathkeeper', 'Win a Stone Oath match.'], leader: ['No Head Taller', 'Win Protect the Leader.'], survival: ['Still Standing', 'Survive the Long Night.'],
  hero: ['Songs Are Sung', 'Raise a hero to level 10.'], hundred: ['Hundred Banners', 'Defeat 100 units in one match.'], swift: ['Before Supper', 'Win in under 12 minutes.'], land: ['Wet Boots', 'Land an army from a ferry.'], hunt: ['Venison Again', 'Hunt 8 deer in one match.'], odds: ['Three to One', 'Win alone against three allied rivals.'],
  crown: ['Heavy Crown', 'Reach the Age of Crowns.'], maker: ['Own Ground', 'Win on a map you made.'], campaign: ['Winter’s End', 'Finish the campaign.'], world: ['Nine Hearths', 'Win with every nation.'],
};
export function progress(store) {
  const read = (k, d) => { try { return JSON.parse(store.get(k)) || d; } catch { return d; } }, p = { feats: read('feats', {}), rec: read('rec', {}), won: read('won', {}) };
  const save = () => { for (const k of ['feats', 'rec', 'won']) store.set(k, JSON.stringify(p[k])); };
  p.earn = (id) => { if (p.feats[id]) return null; p.feats[id] = Date.now(); save(); return FEATS[id]; };
  p.result = (nation, win) => { const r = (p.rec[nation] ||= { w: 0, l: 0 }); r[win ? 'w' : 'l']++; save(); };
  p.mission = (id) => { p.won[id] = 1; save(); };
  p.all = () => Object.keys(NATIONS).every((n) => p.rec[n]?.w);
  return p;
}
