// Pure economy / progression rules. No DOM, no three.js — shared with tools/sim.mjs.

export const TREE_TYPES = {
  oak:     { id: 'oak',     name: 'Oak',            hp: 3,    logs: 3, value: 1,    unlock: 1,  respawn: 5,
             trunk: 0x9a6438, trunkDark: 0x7a4a26, leaf: [0x5cc53b, 0x4cb030, 0x6fd64a], height: 4, width: 1.0 },
  birch:   { id: 'birch',   name: 'Birch',          hp: 9,    logs: 3, value: 3,    unlock: 6,  respawn: 6,
             trunk: 0xf1eee4, trunkDark: 0x3b3b3b, leaf: [0xb6e04a, 0x9fd23a, 0xcbea6a], height: 5, width: 0.85 },
  cherry:  { id: 'cherry',  name: 'Cherry',         hp: 30,   logs: 4, value: 9,   unlock: 16, respawn: 7,
             trunk: 0x6b3b2a, trunkDark: 0x4e281c, leaf: [0xff9ccf, 0xff7fbf, 0xffc1e0], height: 4.5, width: 1.1 },
  crystal: { id: 'crystal', name: 'Crystal Pine',   hp: 110,  logs: 5, value: 28,   unlock: 32, respawn: 8,
             trunk: 0x6a7fb5, trunkDark: 0x4a5c8f, leaf: [0x6ff0ff, 0x8fb8ff, 0xc4a8ff], height: 6, width: 0.9, glow: true },
  golden:  { id: 'golden',  name: 'Golden Redwood', hp: 420,  logs: 6, value: 95,  unlock: 55, respawn: 10,
             trunk: 0xd38b2c, trunkDark: 0xa86312, leaf: [0xffd84a, 0xffc21f, 0xffe98a], height: 7.5, width: 1.35, glow: true }
};
export const TREE_ORDER = ['oak', 'birch', 'cherry', 'crystal', 'golden'];

export const UPGRADES = [
  { id: 'power',   name: 'Tool Power',            icon: '🪓', base: 12,    growth: 1.40, max: 70,
    desc: 'More chop damage. Axe → Chainsaw (Lv 10) → Plasma Cutter (Lv 25).' },
  { id: 'speed',   name: 'Swing Speed',           icon: '⚡', base: 20,    growth: 1.58, max: 30,
    desc: 'Swing faster. Every level +10% swings per second.' },
  { id: 'cleave',  name: 'Multi-Tree Cleave',     icon: '🌀', base: 400,   growth: 7,  max: 5,
    desc: 'Each swing also hits +1 extra nearby tree.' },
  { id: 'magnet',  name: 'Magnet Radius',         icon: '🧲', base: 45,    growth: 1.85, max: 15,
    desc: 'Bigger auto-chop reach & log pull radius.' },
  { id: 'drones',  name: 'Auto-Lumberjack Drones',icon: '🚁', base: 800,   growth: 3.4,  max: 8,
    desc: 'Robot drones chop trees for you, even when you rest.' },
  { id: 'crane',   name: 'Crane Build Speed',     icon: '🏗️', base: 70,    growth: 1.75, max: 20,
    desc: 'Faster floor construction & +4% tower income per level.' },
  { id: 'quality', name: 'Timber Quality',        icon: '🪵', base: 30,    growth: 1.45, max: 90,
    desc: 'Every log is worth +10% more wood & coins.' },
  { id: 'crystal', name: 'Rare Crystal Trees',    icon: '💎', base: 2500,  growth: 2.3,  max: 10,
    desc: 'Crystal Pines (×28 value) sprout more often.' },
  { id: 'golden',  name: 'Golden Timber Frenzy',  icon: '✨', base: 12000, growth: 2.5,  max: 10,
    desc: 'Felled trees may trigger a Golden Frenzy: 2× speed, 3× value for 12s.' }
];
export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map(u => [u.id, u]));

export function upgradeCost(id, level) {
  const u = UPGRADE_BY_ID[id];
  return Math.ceil(u.base * Math.pow(u.growth, level));
}
// Cost + count for buying `want` levels (Infinity = max affordable).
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

export function stats(s) {
  const L = s.up;
  const tier = toolTier(L.power);
  const gearMult = 1 + 0.2 * (s.gears || 0);
  return {
    tier,
    damage: (1 + L.power * 0.5) * Math.pow(1.10, L.power) * tier.mult,
    swingRate: 1.7 * (1 + 0.10 * L.speed),
    cleave: 1 + L.cleave,
    reach: 3.4 + 0.45 * L.magnet,
    drones: L.drones,
    buildTime: 2.4 / (1 + 0.3 * L.crane),
    valueMult: Math.pow(1.10, L.quality) * gearMult,
    incomeMult: (1 + 0.04 * L.crane) * gearMult,
    crystalBonus: L.crystal,
    frenzyChance: L.golden * 0.02,
    gearMult
  };
}

// Wood cost for constructing floor n (n >= 2). Floor 1 is free.
export function floorCost(n) {
  if (n === 2) return 3; // 1st tree immediately constructs Floor 2!
  const a = Math.min(n, 25) - 2, b = Math.max(0, n - 25);
  return Math.ceil(4 * Math.pow(1.29, a) * Math.pow(1.19, b) + (n - 2) * 3);
}
// Coins/sec produced by floor n.
export function floorIncome(n) {
  return 0.25 * Math.pow(1.12, n - 1);
}
export function towerIncome(floors, incomeMult) {
  // closed-form sum of floorIncome(1..floors)
  const r = 1.12;
  return 0.25 * (Math.pow(r, floors) - 1) / (r - 1) * incomeMult;
}
// Floor value multiplier applied to log value (higher towers → richer timber).
export function floorValueMult(floors) {
  return Math.pow(1.03, floors - 1);
}

export function treeWeights(floors, L) {
  const w = {};
  w.oak = floors < 22 ? 10 : floors < 45 ? 4 : 1.5;
  w.birch = floors >= TREE_TYPES.birch.unlock ? (floors < 50 ? 8 : 3) : 0;
  w.cherry = floors >= TREE_TYPES.cherry.unlock ? 7 : 0;
  w.crystal = (floors >= TREE_TYPES.crystal.unlock ? 6 : 0) + (L.crystal || 0) * 1.1;
  w.golden = (floors >= TREE_TYPES.golden.unlock ? 5 : 0) + (L.golden || 0) * 0.45;
  return w;
}
export function pickTreeType(floors, L, rnd = Math.random) {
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

export function floorStyle(n) {
  if (n <= 10) return 'wood';
  if (n <= 25) return 'stone';
  if (n <= 45) return 'steel';
  if (n <= 65) return 'glass';
  if (n <= 85) return 'crystal';
  return 'orbital';
}

const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
export function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : Math.floor(n).toString();
  let i = 0;
  while (n >= 1000 && i < SUFFIX.length - 1) { n /= 1000; i++; }
  return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.floor(n)) + SUFFIX[i];
}

export function freshState() {
  const up = {}; for (const u of UPGRADES) up[u.id] = 0;
  return {
    v: 1,
    coins: 0, wood: 0, floors: 1, maxFloorRun: 1, buildProgress: 0,
    up,
    gears: 0, rebirths: 0,
    totalLogs: 0, totalTrees: 0, totalCoins: 0, bestFloor: 1, playTime: 0,
    treesByType: { oak: 0, birch: 0, cherry: 0, crystal: 0, golden: 0 },
    frenzies: 0, chops: 0,
    achievements: {},
    daily: { last: '', streak: 0 },
    boostUntil: 0, // epoch ms (2x boost)
    onboard: 0,
    lastSave: Date.now()
  };
}
