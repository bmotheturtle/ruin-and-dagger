/* Everything that lasts between runs: cash, characters, upgrades, skins, weapon parts and crafting. Plus the buffs picked during a run.
   Prices and rules are here once, so the menus show exactly what the server will charge. */
import { WEAPONS } from './arsenal.js';
import { CRAFTLVL, PETS, XP, lookOf, claimQuest, QUEST, freshQuests, gain, levelOf, lvl, openQuests, runXp, unlockedBetween, xpAt } from './profile.js';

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
/* how often a weapon must be found before it can be crafted: the rarer, the more */
export const NEED = { common: 3, uncommon: 4, rare: 5, epic: 6, mythic: 7, legendary: 8, unique: 9 };
const NEED2 = { common: 10, uncommon: 9, rare: 7, epic: 5, mythic: 3, legendary: 2, unique: 3 }; // version 2 accounts
const NEED1 = { common: 6, uncommon: 6, rare: 6, epic: 5, mythic: 5, legendary: 5, unique: 4 }; // version 1 accounts: what was learned then is kept
const OLDNEED = { common: 2, uncommon: 2, rare: 3, epic: 3, mythic: 4, legendary: 4, unique: 3 }; // what it used to be: recipes learned back then are kept
export const knows = (a, id) => a.know.includes(id) || (a.found[id] || 0) >= NEED[WEAPONS[id].rar];
const COST = { common: [15, 3, 0], uncommon: [30, 5, 0], rare: [55, 8, 0], epic: [90, 12, 0], mythic: [140, 16, 1], legendary: [220, 22, 2], unique: [260, 20, 3] };
const MADE = { J: 'iron', K: 'bone', L: 'gear', M: 'crystal' };
export function craftCost(id) {
  const w = WEAPONS[id], [cash, n, core] = COST[w.rar], main = MADE[w.p], parts = { [main]: n };
  const second = main === 'iron' ? 'gear' : 'iron'; parts[second] = Math.ceil(n / 3); if (core) parts.core = core;
  return { cash, parts };
}

/* ---------- accounts ---------- */
export const newAccount = () => ({ cash: 0, who: 'rogue', chars: ['rogue'], ups: {}, ab2: [], ab: {}, skins: {}, skin: {}, found: {}, parts: { iron: 0, bone: 0, gear: 0, crystal: 0, core: 0 }, carry: null, run: null, know: [], xp: 0, wins: 0, pet: null, look: {}, garden: {}, pads: null, quests: null, freebie: false, v: 3 });
/* where somebody put their touch buttons: { btn: 0 to 2, wide: { fire: [x, y, size] }, tall: {} }. Anything else is thrown away */
const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
export function cleanPads(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return null; const o = { btn: [0, 1, 2].includes(p.btn) ? p.btn : 1 };
  for (const k of ['wide', 'tall']) { o[k] = {}; for (const b of ['stick', 'fire', 'skill', 'act', 'slots']) { const q = p[k]?.[b]; if (Array.isArray(q) && num(q[0], 0, 1) && num(q[1], 0, 1) && num(q[2], .6, 2)) o[k][b] = q.slice(0, 3).map(v => Math.round(v * 1e4) / 1e4) } }
  return o;
}
/* saved data from any older version becomes a complete account */
export function readAccount(json, old = {}, stats = null) {
  const a = newAccount(); let o = null; try { o = json ? JSON.parse(json) : null } catch { /* unreadable: start from what else is known */ }
  if (o && typeof o === 'object') { for (const k in a) if (o[k] !== undefined && o[k] !== null) a[k] = k === 'parts' ? { ...a.parts, ...o.parts } : o[k] }
  else { a.cash = old.gold || 0; if (CHARPRICE[old.who] !== undefined) { a.who = old.who; if (old.who !== 'rogue') a.chars.push(old.who) } if (WEAPONS[old.carry]) a.carry = old.carry } // before cash existed
  if (!a.chars.includes(a.who)) a.who = 'rogue'; if (!WEAPONS[a.carry]) a.carry = null;
  if (o && o.xp === undefined) { // from before there were levels: everything done so far counts
    a.know = Object.keys(a.found).filter(id => WEAPONS[id] && a.found[id] >= OLDNEED[WEAPONS[id].rar]); a.wins = stats?.wins || 0;
    a.xp = Math.round((stats?.kills || 0) * XP.kill + (stats?.runs || 0) * 30 + a.wins * XP.win + (a.chars.length - 1) * XP.char + a.ab2.length * XP.ability + Object.values(a.ups).reduce((s, n) => s + XP.up.slice(0, n).reduce((q, v) => q + v, 0), 0));
    if (a.know.length) a.xp = Math.max(a.xp, xpAt(5)); // nobody loses the workshop they were already using
  }
  if (o && (o.v || 1) < 3) { const q = (o.v || 1) < 2 ? NEED1 : NEED2; for (const id in a.found) if (WEAPONS[id] && a.found[id] >= q[WEAPONS[id].rar] && !a.know.includes(id)) a.know.push(id); a.v = 3 }
  a.pads = cleanPads(a.pads);
  if (a.pet && !Object.hasOwn(PETS, String(a.pet))) a.pet = null;
  const look = {}; for (const k in PETS) { const i = a.look?.[k]; if (Number.isInteger(i) && PETS[k].looks[i]?.[1] <= lvl(a)) look[k] = i } a.look = look;
  return a;
}
/* a run ends: coins become cash, and the parts and weapons found are added to the account */
export function cashIn(a, run, win) {
  const cleared = win ? 15 : run.n, cash = cashFor(run.gold, cleared, win, !!run.bad), learned = [], was = lvl(a), xp = runXp(run, cleared, win, run.bad), lv0 = was; a.cash += cash; a.run = null; a.freebie = false; if (win) a.wins++; gain(a, xp);
  for (const p in run.haul.parts) if (PARTS[p]) a.parts[p] += run.haul.parts[p];
  for (const id in run.haul.found) if (WEAPONS[id]) { const was = a.found[id] || 0, now = a.found[id] = was + run.haul.found[id], need = NEED[WEAPONS[id].rar]; if (was < need && now >= need && !a.know.includes(id)) { learned.push(id); a.know.push(id) } }
  return { cash, coins: run.gold, parts: { ...run.haul.parts }, learned, xp, level0: lv0, newLevel: lvl(a), unlocked: unlockedBetween(lv0, lvl(a)) };
}
export { freshQuests };
/* what the player's own browser is told about their account */
export const viewAccount = a => (freshQuests(a), { ...a, quests: { day: a.quests.day, l: a.quests.l.map((q, i) => ({ ...q, ready: i < openQuests(a).length && !q.got && q.have >= QUEST(q.i).n })) }, level: levelOf(a.xp), run: a.run && { n: a.run.n, who: a.run.who, party: !!a.run.party, bad: !!a.run.bad, cash: cashFor(a.run.gold, a.run.n, false, !!a.run.bad) } });
/* buying things in camp. Returns a sentence if it can't be done, otherwise changes the account */
export function buy(a, m) {
  const who = m.who, has = a.chars.includes(who), pay = n => { if (a.cash < n) return 'Not enough cash.'; a.cash -= n; return null };
  if (m.k === 'quest') return claimQuest(a, m.i);
  if (m.k === 'pet') { const p = m.p === null ? null : Object.hasOwn(PETS, String(m.p)) && PETS[m.p]; if (p === false) return 'That does not exist.'; if (p) { const i = m.l ?? lookOf(a, m.p), L = Number.isInteger(i) && p.looks[i]; if (!L) return 'That does not exist.'; if (lvl(a) < L[1]) return 'This pet unlocks at level ' + L[1] + '.'; (a.look ||= {})[m.p] = i } a.pet = m.p; return null }
  if (m.k !== 'craft' && !Object.hasOwn(CHARPRICE, String(who))) return 'That does not exist.';
  if (m.k === 'char') { if (has) return 'You already have them.'; const e = pay(CHARPRICE[who]); if (!e) { a.chars.push(who); a.who = who; gain(a, XP.char) } return e }
  if (m.k !== 'craft' && !has) return 'Unlock this character first.';
  if (m.k === 'pick') { a.who = who; return null }
  if (m.k === 'up') { const l = a.ups[who] || 0; if (l >= UPS.length) return 'Fully upgraded.'; const e = pay(UPS[l].cash); if (!e) { a.ups[who] = l + 1; gain(a, XP.up[l]) } return e }
  if (m.k === 'ab') { if (a.ab2.includes(who)) return 'You already have it.'; const e = pay(ABPRICE); if (!e) { a.ab2.push(who); a.ab[who] = 1; gain(a, XP.ability) } return e }
  if (m.k === 'useab') { if (m.i !== 0 && !(m.i === 1 && a.ab2.includes(who))) return 'Unlock that ability first.'; a.ab[who] = m.i; return null }
  if (m.k === 'skin') {
    const s = SKINS[who][m.i], own = a.skins[who] || []; if (!s || !Number.isInteger(m.i)) return 'That does not exist.';
    if (m.i && !own.includes(m.i)) { const e = pay(s.cash); if (e) return e; a.skins[who] = [...own, m.i]; gain(a, XP.skin) } a.skin[who] = m.i; return null }
  if (m.k === 'craft') {
    const id = String(m.w), w = Object.hasOwn(WEAPONS, id) && WEAPONS[id]; if (!w || w.nodrop) return 'That does not exist.';
    if (lvl(a) < CRAFTLVL[w.rar]) return 'You can craft ' + w.rar + ' weapons from level ' + CRAFTLVL[w.rar] + '.';
    if (!knows(a, id)) return 'Find this weapon more often first.';
    const c = craftCost(id); for (const p in c.parts) if ((a.parts[p] || 0) < c.parts[p]) return 'Not enough parts.';
    const e = pay(c.cash); if (e) return e; for (const p in c.parts) a.parts[p] -= c.parts[p]; a.carry = id; gain(a, XP.craft[w.rar]); return null }
  return 'That does not exist.';
}

/* ---------- buffs: pick one of three after some levels. They last for the run ---------- */
export const BUFFLEVELS = [0, 2, 3, 5, 7, 8, 10]; // seven in all, on the way to 1-2, 1-4, 1-5, 2-2, 2-4, 2-5 and 3-2
export const BUFFS = {
  vital: ['Big heart', '+2 health'], armor: ['Thick shield', '+1 shield'], cells: ['Deep pockets', '+60 energy'],
  plate: ['Last plate', 'A hit can never go through your shield into your health'], regen: ['Quick mend', 'Your shield comes back twice as fast'],
  haste: ['Fast hands', 'Attack 15% faster'], swift: ['Light feet', 'Walk 12% faster'], focus: ['Sharp eye', 'Shots go straighter and 15% more of your hits are critical'],
  pierce: ['Needle tips', 'Shots go through one more enemy'], bounce: ['Rubber shots', 'Shots bounce off walls once'], pellets: ['Extra pellets', 'Weapons that fire 3 or more shots fire 2 more'],
  wide: ['Bigger bang', 'Beams are wider and explosions larger'], draw: ['Strong arm', 'Weapons charge 45% faster'], long: ['Long reach', 'Melee weapons reach 25% further'],
  reflect: ['Mirror edge', 'Melee swings send enemy shots back'], burnup: ['Hot coals', 'Fire and poison hurt enemies twice as much'], steady: ['Firm boots', 'Touching enemies, goo and fire on the ground can\'t hurt you'],
  nova: ['Loud armour', 'When you are hit, a blast knocks enemies away'], calm: ['Slow air', 'Enemy shots fly 20% slower'], skill: ['Clear mind', 'Your ability is ready 25% sooner'],
  friends: ['Good company', 'Turrets and helpers hit 50% harder'], soul: ['Soul sip', 'Every enemy you beat gives you energy'], leech: ['Second wind', 'Beating an enemy sometimes heals you'],
  rage: ['Angry heart', 'Hit 30% harder at half health or less'], clean: ['Clean streak', 'Hit 20% harder while your shield is full'], sharp: ['Whetstone', 'Melee weapons hit 20% harder'], powder: ['Dry powder', 'Ranged weapons hit 15% harder'],
  cold: ['Cold touch', 'Every 6th hit freezes the enemy for a moment'], venom: ['Bitter blade', 'Every 4th hit poisons the enemy'], static: ['Static', 'Every 7th hit sends lightning to two more enemies'],
  finish: ['Finisher', 'Enemies below a quarter of their health take 50% more'], giant: ['Giant slayer', 'Hit bosses and elites 25% harder'], first: ['First strike', 'The first hit on an unhurt enemy does 60% more'],
  tail: ['Tailwind', 'Using your ability makes you walk and attack faster for 2 seconds'], thrift: ['Light trigger', 'Weapons use 30% less energy'], skin: ['Thick skin', 'You stay safe for longer after being hit'],
  chance: ['One more chance', 'Once per level, a hit that would knock you out leaves you with 1 health'], medic: ['Field medic', 'Heal 2 more health at the start of every level'], lucky: ['Lucky charm', 'Chests hold weapons more often, and better ones'],
  orbit: ['Guardian lights', 'Two small lights circle you and hurt enemies'], echo: ['Echo', 'Every 5th attack strikes twice'],
  rich: ['Coin nose', '25% more coins for the whole party, and they fly to you from further away'], bargain: ['Smooth talker', 'Shops are 30% cheaper'], potion: ['Strong brew', 'Potions work twice as well and drop more often'],
};
export const BIDS = Object.keys(BUFFS);
export const has = (h, b) => !!h && !!h.bf && h.bf.includes(b);
export function giveBuff(h, b) {
  if (has(h, b) || !BUFFS[b]) return; h.bf = [...h.bf, b];
  if (b === 'vital') { h.max += 2; h.hp += 2 } if (b === 'armor') { h.maxSh++; h.sh++ } if (b === 'cells') { h.maxEn += 60; h.en += 60 }
}
