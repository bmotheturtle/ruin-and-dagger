/* Everything that lasts between runs: cash, characters, upgrades, skins, weapon parts and crafting. Plus the buffs picked during a run.
   Prices and rules are here once, so the menus show exactly what the server will charge. */
import { WEAPONS } from './arsenal.js';

/* ---------- turning coins into cash. cleared: how many levels were finished ---------- */
export const cashFor = (coins, cleared, win, bad = false) => (Math.round(coins * Math.min(.4, .15 + .02 * cleared)) + cleared * 4 + Math.floor(cleared / 5) * 15 + (win ? 75 : 0)) * (bad ? 2 : 1);

/* ---------- characters ---------- */
export const CHARPRICE = { rogue: 0, assassin: 150, engineer: 250, priest: 350, wizard: 450 };
export const UPS = [
  { n: '+1 health', cash: 40 }, { n: '+1 shield', cash: 80 }, { n: '+20 energy', cash: 120 }, { n: 'Faster ability', d: 'Its wait is 20% shorter', cash: 200 },
  { n: 'Better ability', cash: 320 }, { n: 'Passive', cash: 480 }, { n: 'Better starting weapon', cash: 700 }];
export const PASSIVE = { rogue: 'focus', assassin: 'reflect', engineer: 'friends', wizard: 'soul', priest: 'plate' };
export const START2 = { rogue: 'sword2', assassin: 'dagger2', engineer: 'pistol2', wizard: 'sparkwand2', priest: 'mace2' };
export const ABPRICE = 300;
export const SKINS = {
  rogue: [{ n: 'Autumn', cash: 0 }, { n: 'Frostwalker', cash: 120 }, { n: 'Ember thief', cash: 180 }, { n: 'Moss king', cash: 300 }],
  assassin: [{ n: 'Night', cash: 0 }, { n: 'Blood moon', cash: 120 }, { n: 'Snow ghost', cash: 180 }, { n: 'Golden fang', cash: 300 }],
  engineer: [{ n: 'Workshop', cash: 0 }, { n: 'Deep diver', cash: 120 }, { n: 'Lava crew', cash: 180 }, { n: 'Clockmaker', cash: 300 }],
  wizard: [{ n: 'Storm', cash: 0 }, { n: 'Forest witch', cash: 120 }, { n: 'Fire mage', cash: 180 }, { n: 'Star reader', cash: 300 }],
  priest: [{ n: 'Sunlight', cash: 0 }, { n: 'Rose', cash: 120 }, { n: 'Moonlight', cash: 180 }, { n: 'Grave keeper', cash: 300 }],
};

/* ---------- crafting: find a weapon often enough in runs, then build one for the next run ---------- */
export const PARTS = { iron: 'Iron scrap', bone: 'Old bone', gear: 'Brass gear', crystal: 'Crystal shard', core: 'Ancient core' };
export const NEED = { common: 2, uncommon: 2, rare: 3, epic: 3, mythic: 4, legendary: 4, unique: 3 };
const COST = { common: [15, 3, 0], uncommon: [30, 5, 0], rare: [55, 8, 0], epic: [90, 12, 0], mythic: [140, 16, 1], legendary: [220, 22, 2], unique: [260, 20, 3] };
const MADE = { J: 'iron', K: 'bone', L: 'gear', M: 'crystal' };
export function craftCost(id) {
  const w = WEAPONS[id], [cash, n, core] = COST[w.rar], main = MADE[w.p], parts = { [main]: n };
  const second = main === 'iron' ? 'gear' : 'iron'; parts[second] = Math.ceil(n / 3); if (core) parts.core = core;
  return { cash, parts };
}

/* ---------- accounts ---------- */
export const newAccount = () => ({ cash: 0, who: 'rogue', chars: ['rogue'], ups: {}, ab2: [], ab: {}, skins: {}, skin: {}, found: {}, parts: { iron: 0, bone: 0, gear: 0, crystal: 0, core: 0 }, carry: null, run: null });
/* saved data from any older version becomes a complete account */
export function readAccount(json, old = {}) {
  const a = newAccount(); let o = null; try { o = json ? JSON.parse(json) : null } catch { /* unreadable: start from what else is known */ }
  if (o && typeof o === 'object') { for (const k in a) if (o[k] !== undefined && o[k] !== null) a[k] = k === 'parts' ? { ...a.parts, ...o.parts } : o[k] }
  else { a.cash = old.gold || 0; if (CHARPRICE[old.who] !== undefined) { a.who = old.who; if (old.who !== 'rogue') a.chars.push(old.who) } if (WEAPONS[old.carry]) a.carry = old.carry } // before cash existed
  if (!a.chars.includes(a.who)) a.who = 'rogue'; if (!WEAPONS[a.carry]) a.carry = null;
  return a;
}
/* a run ends: coins become cash, and the parts and weapons found are added to the account */
export function cashIn(a, run, win) {
  const cleared = win ? 15 : run.n, cash = cashFor(run.gold, cleared, win, !!run.bad), learned = []; a.cash += cash; a.run = null;
  for (const p in run.haul.parts) if (PARTS[p]) a.parts[p] += run.haul.parts[p];
  for (const id in run.haul.found) if (WEAPONS[id]) { const was = a.found[id] || 0, now = a.found[id] = was + run.haul.found[id], need = NEED[WEAPONS[id].rar]; if (was < need && now >= need) learned.push(id) }
  return { cash, coins: run.gold, parts: { ...run.haul.parts }, learned };
}
/* what the player's own browser is told about their account */
export const viewAccount = a => ({ ...a, run: a.run && { n: a.run.n, who: a.run.who, party: !!a.run.party, bad: !!a.run.bad, cash: cashFor(a.run.gold, a.run.n, false, !!a.run.bad) } });
/* buying things in camp. Returns a sentence if it can't be done, otherwise changes the account */
export function buy(a, m) {
  const who = m.who, has = a.chars.includes(who), pay = n => { if (a.cash < n) return 'Not enough cash.'; a.cash -= n; return null };
  if (m.k !== 'craft' && !Object.hasOwn(CHARPRICE, String(who))) return 'That does not exist.';
  if (m.k === 'char') { if (has) return 'You already have them.'; const e = pay(CHARPRICE[who]); if (!e) { a.chars.push(who); a.who = who } return e }
  if (m.k !== 'craft' && !has) return 'Unlock this character first.';
  if (m.k === 'pick') { a.who = who; return null }
  if (m.k === 'up') { const l = a.ups[who] || 0; if (l >= UPS.length) return 'Fully upgraded.'; const e = pay(UPS[l].cash); if (!e) a.ups[who] = l + 1; return e }
  if (m.k === 'ab') { if (a.ab2.includes(who)) return 'You already have it.'; const e = pay(ABPRICE); if (!e) { a.ab2.push(who); a.ab[who] = 1 } return e }
  if (m.k === 'useab') { if (m.i !== 0 && !(m.i === 1 && a.ab2.includes(who))) return 'Unlock that ability first.'; a.ab[who] = m.i; return null }
  if (m.k === 'skin') {
    const s = SKINS[who][m.i], own = a.skins[who] || []; if (!s || !Number.isInteger(m.i)) return 'That does not exist.';
    if (m.i && !own.includes(m.i)) { const e = pay(s.cash); if (e) return e; a.skins[who] = [...own, m.i] } a.skin[who] = m.i; return null }
  if (m.k === 'craft') {
    const id = String(m.w), w = Object.hasOwn(WEAPONS, id) && WEAPONS[id]; if (!w || w.nodrop) return 'That does not exist.';
    if ((a.found[id] || 0) < NEED[w.rar]) return 'Find this weapon more often first.';
    const c = craftCost(id); for (const p in c.parts) if ((a.parts[p] || 0) < c.parts[p]) return 'Not enough parts.';
    const e = pay(c.cash); if (e) return e; for (const p in c.parts) a.parts[p] -= c.parts[p]; a.carry = id; return null }
  return 'That does not exist.';
}

/* ---------- buffs: pick one of three after some levels. They last for the run ---------- */
export const BUFFLEVELS = [0, 2, 4, 7, 9, 12]; // after 1-1, 1-3, 1-5, 2-3, 2-5 and 3-3
export const BUFFS = {
  vital: ['Big heart', '+2 health'], armor: ['Thick shield', '+1 shield'], cells: ['Deep pockets', '+60 energy'],
  plate: ['Last plate', 'A hit can never go through your shield into your health'], regen: ['Quick mend', 'Your shield comes back twice as fast'],
  haste: ['Fast hands', 'Attack 15% faster'], swift: ['Light feet', 'Walk 12% faster'], focus: ['Sharp eye', 'Shots go straighter and 15% of hits do double damage'],
  pierce: ['Needle tips', 'Shots go through one more enemy'], bounce: ['Rubber shots', 'Shots bounce off walls once'], pellets: ['Extra pellets', 'Weapons that fire 3 or more shots fire 2 more'],
  wide: ['Bigger bang', 'Beams are wider and explosions larger'], draw: ['Strong arm', 'Weapons charge 45% faster'], long: ['Long reach', 'Melee weapons reach 25% further'],
  reflect: ['Mirror edge', 'Melee swings send enemy shots back'], burnup: ['Hot coals', 'Fire and poison hurt enemies twice as much'], steady: ['Firm boots', 'Touching enemies, goo and fire on the ground can\'t hurt you'],
  nova: ['Loud armour', 'When you are hit, a blast knocks enemies away'], calm: ['Slow air', 'Enemy shots fly 20% slower'], skill: ['Clear mind', 'Your ability is ready 25% sooner'],
  friends: ['Good company', 'Turrets and helpers hit 50% harder'], soul: ['Soul sip', 'Every enemy you beat gives you energy'], leech: ['Second wind', 'Beating an enemy sometimes heals you'],
  rich: ['Coin nose', '25% more coins, and they fly to you from further away'], bargain: ['Smooth talker', 'Shops are 30% cheaper'], potion: ['Strong brew', 'Potions work twice as well and drop more often'],
};
export const BIDS = Object.keys(BUFFS);
export const has = (h, b) => !!h && !!h.bf && h.bf.includes(b);
export function giveBuff(h, b) {
  if (has(h, b) || !BUFFS[b]) return; h.bf = [...h.bf, b];
  if (b === 'vital') { h.max += 2; h.hp += 2 } if (b === 'armor') { h.maxSh++; h.sh++ } if (b === 'cells') { h.maxEn += 60; h.en += 60 }
}
