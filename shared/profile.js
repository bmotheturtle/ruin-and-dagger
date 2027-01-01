/* The player's own profile: XP, levels, what each level unlocks, daily quests, pets and the camp garden.
   To add a new source of XP (a farm, say), add a line to XP and call gain(account, XP.thing). */

/* ---------- XP and levels. Everyone starts at level 0 ---------- */
export const XP = { level: 14, kill: .2, boss: 35, win: 150, char: 60, up: [15, 20, 25, 30, 40, 50, 60], ability: 40, skin: 15, water: 3,
  craft: { common: 10, uncommon: 15, rare: 25, epic: 40, mythic: 60, legendary: 90, unique: 110 } };
export const need = l => 40 + 30 * l; // from level l to the next
export const xpAt = l => 40 * l + 15 * l * (l - 1); // all the XP it takes to reach level l
export function levelOf(xp) { let l = 0; while (l < 99 && xp >= xpAt(l + 1)) l++; return l }
export const lvl = a => levelOf(a?.xp || 0);
/* returns how many levels were gained */
export function gain(a, n) { const was = lvl(a); a.xp = (a.xp || 0) + Math.round(n); return lvl(a) - was }
export const runXp = (o, cleared, win, bad) => Math.round((cleared * XP.level + (o.kills || 0) * XP.kill + Math.floor(cleared / 5) * XP.boss + (win ? XP.win : 0)) * (bad ? 1.5 : 1));

/* ---------- unlocks ---------- */
export const CRAFTLVL = { common: 5, uncommon: 5, rare: 8, epic: 12, mythic: 16, legendary: 20, unique: 25 };
/* looks: [name, the level that gives it]. The first one comes with the pet itself. The pictures are in public/petart.js, in the same order */
export const PETS = {
  cat: { n: 'Cat', d: 'Naps by the fire, scratches in the dungeon', looks: [['Shadow', 1], ['Fluffy', 2], ['Moss', 9], ['Ember', 12], ['Starry', 13], ['Frost', 19], ['Bone', 28], ['Crystal', 33]] },
  slime: { n: 'Pocket slime', d: 'Bounces after you and bumps into enemies', looks: [['Sprout', 6], ['Ember', 10], ['Frost', 11], ['Autumn', 15], ['Starry', 18], ['Knight', 21], ['Bone', 29], ['Crystal', 34]] },
  owl: { n: 'Owl', d: 'Hops along and pecks at enemies', looks: [['Midnight', 14], ['Autumn', 16], ['Moss', 17], ['Starry', 20], ['Frost', 23], ['Ember', 26], ['Bone', 31], ['Crystal', 35]] },
  drake: { n: 'Little drake', d: 'Nips at enemies and thinks it is huge', looks: [['Ember', 22], ['Moss', 24], ['Frost', 25], ['Autumn', 27], ['Midnight', 30], ['Starry', 32], ['Bone', 36], ['Crystal', 37]] }
};
for (const k in PETS) PETS[k].l = PETS[k].looks[0][1];
export const lookOf = (a, k) => PETS[k]?.looks[a?.look?.[k]] ? a.look[k] : 0;
export const CHESTLVL = 10, CHESTLVL2 = 18, QUEST3 = 3, TRADELVL = 7, GREENLVL = 4;
export const UNLOCKS = [[QUEST3, 'Third daily quest', 'One more quest every day'], [GREENLVL, 'Green thumb', 'Watering a plant also gives 2 cash'], [5, 'Workshop', 'Craft common and uncommon weapons'], [TRADELVL, 'Better traders', 'Rarer weapons for sale in camp'], [8, 'Rare crafting', 'Craft rare weapons'],
  [CHESTLVL, 'Weapon chest', 'A free basic weapon in camp before every run'], [12, 'Epic crafting', 'Craft epic weapons'], [16, 'Mythic crafting', 'Craft mythic weapons'], [CHESTLVL2, 'Better weapon chest', 'It can hold rare weapons'], [20, 'Legendary crafting', 'Craft legendary weapons'], [25, 'Unique crafting', 'Craft the bosses\' own weapons'],
  ...Object.values(PETS).flatMap(p => p.looks.map(([n, l], i) => [l, n + ' ' + p.n.split(' ').pop().toLowerCase(), i ? 'A new look for your pet' : 'A new pet that follows you into the dungeon']))].sort((a, b) => a[0] - b[0]);
export const unlockedBetween = (a, b) => UNLOCKS.filter(u => u[0] > a && u[0] <= b).map(u => u[1]);

/* ---------- daily quests: the same for everyone, new ones around midnight in Sydney ---------- */
export const today = (now = Date.now()) => Math.floor((now + 10.5 * 36e5) / 864e5);
/* k: what is counted. of: which monsters count. one: must happen within one run */
const POOL = [
  { k: 'kill', of: ['mossling', 'frog'], n: 12, s: 'Beat 12 Mosslings or Pond Frogs', xp: 40, cash: 15 }, { k: 'kill', of: ['stonecap', 'toadstool'], n: 10, s: 'Beat 10 Stonecaps or Toadstools', xp: 40, cash: 15 },
  { k: 'kill', of: ['mossboar', 'beetle'], n: 8, s: 'Beat 8 Mossback Boars or Bramble Beetles', xp: 45, cash: 15 }, { k: 'kill', of: ['gargoyle', 'sentry', 'potling', 'snapjaw'], n: 12, s: 'Beat 12 Gargoyles, Ruin Sentries, Firepots or Snapjaws', xp: 45, cash: 15 },
  { k: 'kill', of: ['mossling', 'frog', 'frostling', 'magma', 'gloom', 'gloomlet'], n: 20, s: 'Beat 20 slimes and hoppers of any kind', xp: 50, cash: 20 },
  { k: 'kill', n: 80, s: 'Beat 80 enemies', xp: 45, cash: 20 }, { k: 'elite', n: 4, s: 'Beat 4 elite enemies', xp: 50, cash: 20 }, { k: 'room', n: 10, s: 'Clear 10 rooms', xp: 40, cash: 15 },
  { k: 'level', n: 5, s: 'Finish 5 levels', xp: 50, cash: 20 }, { k: 'boss', n: 1, s: 'Beat a boss', xp: 60, cash: 25 }, { k: 'coin', n: 120, s: 'Collect 120 coins', xp: 40, cash: 20 }, { k: 'chest', n: 6, s: 'Open 6 chests', xp: 40, cash: 15 },
  { k: 'ability', n: 25, s: 'Use your ability 25 times', xp: 35, cash: 10 }, { k: 'find', n: 4, s: 'Pick up 4 new weapons', xp: 40, cash: 15 }, { k: 'water', n: 4, s: 'Water 4 plants in camp', xp: 30, cash: 10 }];
/* today's three, never two that count the same way */
export function questsFor(day) {
  let a = day * 2654435761 >>> 0; const l = [], rest = [...POOL.keys()], next = () => { a = Math.imul(a ^ a >>> 15, 2246822519) + 0x9E3779B9 >>> 0; return a / 4294967296 };
  while (l.length < 3) { const i = rest.splice(Math.floor(next() * rest.length), 1)[0]; if (!l.some(q => POOL[q].k === POOL[i].k)) l.push(i) }
  return l;
}
export const QUEST = i => POOL[i];
/* makes sure the quests are today's. Progress left over from yesterday is dropped */
export function freshQuests(a, now) { const d = today(now); if (a.quests?.day !== d) a.quests = { day: d, l: questsFor(d).map(i => ({ i, have: 0, got: false })) }; return a.quests }
export const openQuests = a => (a.quests?.l || []).slice(0, lvl(a) >= QUEST3 ? 3 : 2);
/* something countable happened. Returns the sentence of a quest that was just finished */
export function tally(a, k, n = 1, kind) {
  let done = null; for (const q of openQuests(a)) { const Q = POOL[q.i]; if (!Q || Q.k !== k || q.have >= Q.n || Q.of && !Q.of.includes(kind)) continue; q.have = Math.min(Q.n, q.have + n); if (q.have >= Q.n) done = Q.s } return done;
}
export function claimQuest(a, i) {
  const q = openQuests(a)[i], Q = q && POOL[q.i]; if (!Q) return 'That quest is gone.'; if (q.got) return 'Already collected.'; if (q.have < Q.n) return 'Not finished yet.';
  q.got = true; a.cash += Q.cash; gain(a, Q.xp); return null;
}

/* ---------- the garden: when each plant was last watered ---------- */
export const DRY = i => (2.5 + (i * 7 % 5) * .4) * 36e5; // two and a half to four hours
export const thirsty = (a, i, now = Date.now()) => now - (a?.garden?.[i] ?? (i % 2 ? now : 0)) > DRY(i);
