// Pure economy, pacing, biomes, island machines, sky landmarks, skins/trails, Sky Gear tree & Orbital Ascension.

export const TREE_TYPES = {
  oak:     { id: 'oak',     name: 'Oak',            hp: 3,    logs: 3, value: 1,    unlock: 1,  respawn: 5,
             trunk: 0x9a6438, trunkDark: 0x7a4a26, core: 0xf0c98a, leaf: [0x5cc53b, 0x4cb030, 0x6fd64a], height: 4, width: 1.0 },
  birch:   { id: 'birch',   name: 'Birch',          hp: 10,   logs: 3, value: 3,    unlock: 6,  respawn: 6,
             trunk: 0xf1eee4, trunkDark: 0x3b3b3b, core: 0xf8e5ba, leaf: [0xb6e04a, 0x9fd23a, 0xcbea6a], height: 5, width: 0.85 },
  cherry:  { id: 'cherry',  name: 'Cherry',         hp: 34,   logs: 4, value: 9,    unlock: 12, respawn: 7,
             trunk: 0x6b3b2a, trunkDark: 0x4e281c, core: 0xf4c4b0, leaf: [0xff9ccf, 0xff7fbf, 0xffc1e0], height: 4.5, width: 1.1 },
  crystal: { id: 'crystal', name: 'Crystal Pine',   hp: 130,  logs: 5, value: 26,   unlock: 20, respawn: 8,
             trunk: 0x6a7fb5, trunkDark: 0x4a5c8f, core: 0xbaf6ff, leaf: [0x6ff0ff, 0x8fb8ff, 0xc4a8ff], height: 6, width: 0.9, glow: true },
  golden:  { id: 'golden',  name: 'Golden Redwood', hp: 500,  logs: 6, value: 88,   unlock: 40, respawn: 10,
             trunk: 0xd38b2c, trunkDark: 0xa86312, core: 0xfff0a0, leaf: [0xffd84a, 0xffc21f, 0xffe98a], height: 7.5, width: 1.35, glow: true }
};
export const TREE_ORDER = ['oak', 'birch', 'cherry', 'crystal', 'golden'];

export const BIOMES = [
  { id: 'oak',     name: 'Oak Grove',             unlock: 1,  color: 0x6cd04a, trees: ['oak'] },
  { id: 'meadow',  name: 'Birch & Cherry Meadow', unlock: 6,  color: 0x8fe06a, trees: ['birch', 'cherry'] },
  { id: 'crystal', name: 'Crystal Quarry',        unlock: 20, color: 0x86d6e8, trees: ['crystal'] },
  { id: 'golden',  name: 'Golden Redwood Ridge',  unlock: 40, color: 0xead17a, trees: ['golden'] }
];

// 4 Active Island Machines built around the pad at floor milestones
export const ISLAND_MACHINES = [
  { id: 'sawmill', name: 'Sawmill Turbo',     unlock: 5,  desc: '+25% log value permanently' },
  { id: 'windbank',name: 'Wind-Turbine Bank', unlock: 10, desc: 'Generates a bonus coin burst every 20s' },
  { id: 'magnet',  name: 'Magnet Spire',      unlock: 18, desc: '+1.8m global reach & faster log pull' },
  { id: 'solar',   name: 'Solar Relay',       unlock: 30, desc: 'Auto-charges Overdrive Spin +3%/sec' }
];

// 4 Physical 3D Sky Landmarks floating high above the tower
export const SKY_LANDMARKS = [
  { id: 'dock',    name: 'Cloud Dock',          floor: 15, desc: 'Clockwork airship docks & drops coins every 25s' },
  { id: 'ring',    name: 'Stratosphere Ring',   floor: 35, desc: 'Tower pierces the golden sky ring (+25% income)' },
  { id: 'gate',    name: 'Clockwork Moon Gate', floor: 60, desc: 'Upper-atmosphere gear gateway (+35% income)' },
  { id: 'station', name: 'Orbital Space Station',floor: 100,desc: 'Unlocks Orbital Ascension & Twin-Spire aura!' }
];

export const UPGRADES = [
  { id: 'power',   name: 'Tool Power',            base: 14,    growth: 1.44, max: 70,
    desc: 'More chop damage. Axe → Chainsaw (Lv 10) → Plasma Cutter (Lv 25).' },
  { id: 'speed',   name: 'Swing Speed',           base: 24,    growth: 1.62, max: 30,
    desc: 'Swing faster. Every level +10% swings per second.' },
  { id: 'cleave',  name: 'Multi-Tree Cleave',     base: 450,   growth: 7.2,  max: 5,
    desc: 'Each swing also hits +1 extra nearby tree.' },
  { id: 'magnet',  name: 'Magnet Radius',         base: 50,    growth: 1.88, max: 15,
    desc: 'Bigger auto-chop reach & log pull radius.' },
  { id: 'drones',  name: 'Auto-Lumberjack Drones',base: 900,   growth: 3.5,  max: 8,
    desc: 'Robot drones chop trees for you, even when you rest.' },
  { id: 'crane',   name: 'Crane Build Speed',     base: 80,    growth: 1.78, max: 20,
    desc: 'Faster floor construction & +4% tower income per level.' },
  { id: 'quality', name: 'Timber Quality',        base: 34,    growth: 1.48, max: 90,
    desc: 'Every log is worth +10% more wood & coins.' },
  { id: 'crystal', name: 'Rare Crystal Trees',    base: 2800,  growth: 2.35, max: 10,
    desc: 'Crystal Pines (×26 value) sprout more often.' },
  { id: 'golden',  name: 'Golden Timber Frenzy',  base: 14000, growth: 2.55, max: 10,
    desc: 'Felled trees may trigger Golden Frenzy: 2× speed, 3× value for 12s.' }
];
export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map(u => [u.id, u]));

export const GEAR_SKILLS = [
  { id: 'startDrones', name: 'Starter Drones',  ic: 'drone',  cost: 3, growth: 2.0, max: 3, desc: 'Start every run with +1 Auto-Lumberjack Drone.' },
  { id: 'keepPower',   name: 'Tool Mastery',    ic: 'axe',    cost: 2, growth: 1.8, max: 5, desc: 'Start every run with +3 free Tool Power levels.' },
  { id: 'regrowth',    name: 'Rapid Regrowth',  ic: 'tree',   cost: 2, growth: 1.7, max: 4, desc: 'Trees regrow +25% faster per rank.' },
  { id: 'turboCrane',  name: 'Turbo Clockwork', ic: 'crane',  cost: 3, growth: 1.8, max: 4, desc: '+25% faster floor construction & +10% tower income.' },
  { id: 'fortune',     name: 'Ancient Fortune', ic: 'golden', cost: 4, growth: 2.0, max: 4, desc: 'Giant Trees, Sky Crates & Orbs grant +30% loot & appear faster.' },
  { id: 'vault',       name: 'Offline Vault',   ic: 'coin',   cost: 2, growth: 1.8, max: 4, desc: 'Expands Offline Earnings storage (2h → 4h → 6h → 9h → 12h) & +15% yield.' }
];
export const GEAR_SKILL_BY_ID = Object.fromEntries(GEAR_SKILLS.map(g => [g.id, g]));
export function gearSkillCost(id, lvl) {
  const g = GEAR_SKILL_BY_ID[id];
  return Math.ceil(g.cost * Math.pow(g.growth, lvl));
}

export const SKINS = [
  { id: 'classic',  name: 'Classic Timber', desc: 'Default workshop paint', unlockText: 'Unlocked',
    check: () => true,
    handle: 0x8a5a2b, blade: 0xb8c3cc, accent: 0xffc21a, beam: 0x5ff6ff, crane: 0xffc21a },
  { id: 'cyber',    name: 'Neon Cyber',     desc: 'Unlock at Floor 15', unlockText: 'Reach Floor 15',
    check: s => s.bestFloor >= 15,
    handle: 0x2a3352, blade: 0x7df9ff, accent: 0x37e2ff, beam: 0x37e2ff, crane: 0x45d9ff },
  { id: 'royal',    name: 'Royal Gold',     desc: 'Unlock at Floor 40 or 1 Rebirth', unlockText: 'Floor 40 or 1 Rebirth',
    check: s => s.bestFloor >= 40 || s.rebirths >= 1,
    handle: 0x6b3a12, blade: 0xffdf6b, accent: 0xffb81f, beam: 0xffd84a, crane: 0xffcf3a },
  { id: 'obsidian', name: 'Obsidian Flux',  desc: 'Unlock at Floor 75 or 3 Rebirths', unlockText: 'Floor 75 or 3 Rebirths',
    check: s => s.bestFloor >= 75 || s.rebirths >= 3,
    handle: 0x1e2230, blade: 0xc28cff, accent: 0x9b5cff, beam: 0xd07bff, crane: 0x7b63ff }
];
export const SKIN_BY_ID = Object.fromEntries(SKINS.map(s => [s.id, s]));

// Blueprint Trail VFX Cosmetics (unlocked deterministically via Daily Contract Blueprint Stars — zero gacha)
export const TRAILS = [
  { id: 'none',    name: 'Standard',        cost: 0, color: 0xffffff, desc: 'Clean workshop finish' },
  { id: 'embers',  name: 'Golden Embers',   cost: 2, color: 0xffc83a, desc: 'Earn 2 Blueprint Stars from Daily Contracts' },
  { id: 'cyber',   name: 'Cyber Sparks',    cost: 4, color: 0x37e2ff, desc: 'Earn 4 Blueprint Stars from Daily Contracts' },
  { id: 'star',    name: 'Starlight Prism', cost: 7, color: 0xd08cff, desc: 'Earn 7 Blueprint Stars from Daily Contracts' }
];
export const TRAIL_BY_ID = Object.fromEntries(TRAILS.map(t => [t.id, t]));

export function upgradeCost(id, level) {
  const u = UPGRADE_BY_ID[id];
  return Math.ceil(u.base * Math.pow(u.growth, level));
}
export function bulkCost(id, level, want, coins) {
  const u = UPGRADE_BY_ID[id];
  let total = 0, n = 0;
  while (n < want && level + n < u.max) {
    const c = upgradeCost(id, level + n);
    if (want === Infinity && total + c > coins) break;
    total += c; n++;
  }
  return { n, total };
}

export function toolTier(powerLvl) {
  if (powerLvl >= 25) return { id: 'plasma', name: 'Plasma Cutter', mult: 6 };
  if (powerLvl >= 10) return { id: 'chainsaw', name: 'Chainsaw', mult: 2.2 };
  return { id: 'axe', name: 'Mech Axe', mult: 1 };
}

const VAULT_HOURS = [2, 4, 6, 9, 12];
export function stats(s) {
  const L = s.up;
  const G = s.skills || {};
  const f = s.floors || 1;
  const effPower = Math.min(UPGRADE_BY_ID.power.max, L.power + (G.keepPower || 0) * 3);
  const effDrones = Math.min(UPGRADE_BY_ID.drones.max, L.drones + (G.startDrones || 0));
  const tier = toolTier(effPower);
  const totalGears = Math.max(s.gears || 0, s.totalGears || 0);
  const gearMult = 1 + 0.20 * totalGears;
  const starMult = Math.pow(2.5, s.starCores || 0);
  const turbo = 1 + 0.25 * (G.turboCrane || 0) + 0.12 * (s.keystones || 0);
  // Active island machines & sky landmark bonuses
  const sawmillMult = f >= 5 ? 1.25 : 1;
  const magnetBonus = f >= 18 ? 1.8 : 0;
  const landmarkInc = (f >= 35 ? 1.25 : 1) * (f >= 60 ? 1.35 : 1);
  const vaultRank = Math.min(4, G.vault || 0);
  return {
    tier, effPower, effDrones,
    damage: (1 + effPower * 0.5) * Math.pow(1.10, effPower) * tier.mult,
    swingRate: 1.7 * (1 + 0.10 * L.speed),
    cleave: 1 + L.cleave,
    reach: 3.4 + 0.45 * L.magnet + magnetBonus,
    drones: effDrones,
    buildTime: 2.4 / ((1 + 0.3 * L.crane) * turbo),
    regrowthMult: 1 + 0.25 * (G.regrowth || 0),
    eventLootMult: 1 + 0.30 * (G.fortune || 0),
    eventRateMult: 1 + 0.20 * (G.fortune || 0),
    valueMult: Math.pow(1.10, L.quality) * gearMult * starMult * sawmillMult,
    incomeMult: (1 + 0.04 * L.crane) * (1 + 0.10 * (G.turboCrane || 0)) * gearMult * starMult * landmarkInc,
    crystalBonus: L.crystal,
    frenzyChance: L.golden * 0.02,
    gearMult, starMult,
    vaultHours: VAULT_HOURS[vaultRank],
    vaultYield: 0.5 + vaultRank * 0.15
  };
}

// Re-tuned pacing curve: Floor 2 in ~2s, Rebirth #1 around 7-10m, Floor 100 in ~30-40m!
export function floorCost(n) {
  if (n === 2) return 3;
  const a = Math.min(n, 25) - 2, b = Math.max(0, n - 25);
  return Math.ceil(4.5 * Math.pow(1.325, a) * Math.pow(1.205, b) + (n - 2) * 4);
}
export function floorIncome(n) {
  return 0.25 * Math.pow(1.12, n - 1);
}
export function towerIncome(floors, incomeMult) {
  const r = 1.12;
  return 0.25 * (Math.pow(r, floors) - 1) / (r - 1) * incomeMult;
}
export function floorValueMult(floors) {
  return Math.pow(1.03, floors - 1);
}

export function treeWeights(floors, L) {
  const w = {};
  w.oak = floors < 20 ? 10 : floors < 45 ? 4 : 1.5;
  w.birch = floors >= TREE_TYPES.birch.unlock ? (floors < 45 ? 8 : 3) : 0;
  w.cherry = floors >= TREE_TYPES.cherry.unlock ? 7 : 0;
  w.crystal = (floors >= TREE_TYPES.crystal.unlock ? 6 : 0) + (L.crystal || 0) * 1.1;
  w.golden = (floors >= TREE_TYPES.golden.unlock ? 5 : 0) + (L.golden || 0) * 0.45;
  return w;
}
export function pickTreeType(floors, L, biome = 'oak', rnd = Math.random) {
  if (biome === 'meadow' && floors >= 6) {
    if (floors >= TREE_TYPES.cherry.unlock && rnd() < 0.52) return 'cherry';
    return 'birch';
  }
  if (biome === 'crystal' && floors >= 20) {
    if (rnd() < 0.78) return 'crystal';
    return floors >= 12 ? 'cherry' : 'birch';
  }
  if (biome === 'golden' && floors >= 40) {
    if (rnd() < 0.75) return 'golden';
    return 'crystal';
  }
  const w = treeWeights(floors, L);
  let sum = 0; for (const k of TREE_ORDER) sum += w[k];
  let r = rnd() * sum;
  for (const k of TREE_ORDER) { r -= w[k]; if (r <= 0) return k; }
  return 'oak';
}

export const REBIRTH_MIN_FLOOR = 25;
export function rebirthGears(maxFloorThisRun) {
  if (maxFloorThisRun < REBIRTH_MIN_FLOOR) return 0;
  return Math.floor(3 * Math.pow(maxFloorThisRun / REBIRTH_MIN_FLOOR, 2.1));
}
export const ASCENSION_MIN_FLOOR = 100;
export function ascensionCores(maxFloorThisRun) {
  if (maxFloorThisRun < ASCENSION_MIN_FLOOR) return 0;
  return Math.max(1, Math.floor(Math.pow(maxFloorThisRun / ASCENSION_MIN_FLOOR, 1.5)));
}

export const ERAS = [
  { id: 'wood',    name: 'Timber',         from: 1 },
  { id: 'stone',   name: 'Stone',          from: 11 },
  { id: 'steel',   name: 'Steel',          from: 26 },
  { id: 'glass',   name: 'Glass',          from: 46 },
  { id: 'crystal', name: 'Golden Crystal', from: 66 },
  { id: 'orbital', name: 'Orbital Spire',  from: 86 }
];
export function floorStyle(n) {
  for (let i = ERAS.length - 1; i >= 0; i--) if (n >= ERAS[i].from) return ERAS[i].id;
  return 'wood';
}
export function nextEra(n) { return ERAS.find(e => e.from > n) || null; }
export function nextTreeUnlock(n) { return TREE_ORDER.map(k => TREE_TYPES[k]).find(t => t.unlock > n) || null; }

const MILESTONES = [
  { floor: 5,   label: 'Sawmill Turbo' },
  { floor: 6,   label: 'Meadow Gate' },
  { floor: 10,  label: 'Wind Bank' },
  { floor: 11,  label: 'Stone Era' },
  { floor: 15,  label: 'Cloud Dock' },
  { floor: 18,  label: 'Magnet Spire' },
  { floor: 20,  label: 'Crystal Quarry' },
  { floor: 25,  label: 'Sky Rebirth' },
  { floor: 30,  label: 'Solar Relay' },
  { floor: 35,  label: 'Sky Ring' },
  { floor: 40,  label: 'Golden Ridge' },
  { floor: 46,  label: 'Glass Era' },
  { floor: 60,  label: 'Moon Gate' },
  { floor: 66,  label: 'Crystal Era' },
  { floor: 86,  label: 'Orbital Era' },
  { floor: 100, label: 'Space Station' }
];
export function nextMilestone(n) {
  return MILESTONES.find(m => m.floor > n) || null;
}

const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
export function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : Math.floor(n).toString();
  let i = 0;
  while (n >= 1000 && i < SUFFIX.length - 1) { n /= 1000; i++; }
  return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.floor(n)) + SUFFIX[i];
}
export function fmtTime(sec) {
  if (!sec || !isFinite(sec)) return '—';
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function freshState() {
  const up = {}; for (const u of UPGRADES) up[u.id] = 0;
  const skills = {}; for (const g of GEAR_SKILLS) skills[g.id] = 0;
  return {
    v: 3,
    coins: 0, wood: 0, floors: 1, maxFloorRun: 1, buildProgress: 0,
    up, skills,
    gears: 0, totalGears: 0, rebirths: 0,
    starCores: 0, ascensions: 0,
    keystones: 0,
    skin: 'classic', trail: 'none', blueprintStars: 0,
    questIdx: 0,
    runTime: 0, bestTime25: 0, bestTime100: 0,
    maxCombo: 0, overdrives: 0, eventsCleared: 0, rushesCleared: 0, orbsCollected: 0,
    totalLogs: 0, totalTrees: 0, totalCoins: 0, bestFloor: 1, playTime: 0,
    treesByType: { oak: 0, birch: 0, cherry: 0, crystal: 0, golden: 0 },
    frenzies: 0, chops: 0,
    achievements: {},
    daily: { last: '', streak: 0 },
    dailyContracts: { day: '', prog: [0, 0, 0], claimed: [false, false, false] },
    boostUntil: 0,
    onboard: 0,
    lastSave: Date.now()
  };
}
