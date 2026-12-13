// Rough balance simulator: node tools/sim.mjs
import { TREE_TYPES, TREE_ORDER, UPGRADES, upgradeCost, stats, floorCost, towerIncome,
  floorValueMult, treeWeights, rebirthGears, freshState, fmt } from '../src/economy.js';

const rebirthAt = (process.argv[2] || '40,70').split(',').map(Number);
let s = freshState();
let t = 0, building = 0, rebirthIdx = 0;
const marks = {}; const dt = 0.25; const log = [];
const SLOTS = 34;

while (t < 60 * 60) {
  const st = stats(s);
  const w = treeWeights(s.floors, s.up);
  let wsum = 0; for (const k of TREE_ORDER) wsum += w[k];
  // expected per-tree numbers
  let swingsPerTree = 0, valuePerTree = 0, respawn = 0;
  for (const k of TREE_ORDER) {
    const p = w[k] / wsum, T = TREE_TYPES[k];
    swingsPerTree += p * Math.ceil(T.hp / st.damage);
    valuePerTree += p * T.logs * T.value;
    respawn += p * T.respawn;
  }
  const inRange = Math.min(5, 1 + (st.reach - 3.4) * 0.45);
  const k = Math.min(st.cleave, inRange);
  const walk = inRange >= 2 ? 0.4 : 1.4;
  let treesPerSec = k / (swingsPerTree / st.swingRate + walk);
  treesPerSec += st.drones / (Math.ceil(swingsPerTree / 0.5) * 1.1 + 2.2);
  treesPerSec = Math.min(treesPerSec, SLOTS / (respawn + 1.5));
  // golden frenzy approx: chance per tree, 12s at 3x value
  const frenzyUptime = Math.min(0.6, treesPerSec * st.frenzyChance * 12);
  const valueGain = treesPerSec * valuePerTree * st.valueMult * floorValueMult(s.floors) * (1 + 2 * frenzyUptime);
  const income = towerIncome(s.floors, st.incomeMult);
  s.wood += valueGain * dt;
  s.coins += (valueGain + income) * dt;
  // build
  if (building > 0) {
    building -= dt;
    if (building <= 0) { s.floors++; s.maxFloorRun = Math.max(s.maxFloorRun, s.floors); }
  } else if (s.wood >= floorCost(s.floors + 1)) {
    s.wood -= floorCost(s.floors + 1); building = st.buildTime;
  }
  // buy cheapest affordable upgrade (greedy)
  for (let i = 0; i < 20; i++) {
    let best = null, bc = Infinity;
    for (const u of UPGRADES) {
      if (s.up[u.id] >= u.max) continue;
      const c = upgradeCost(u.id, s.up[u.id]);
      if (c < bc) { bc = c; best = u; }
    }
    if (!best || bc > s.coins) break;
    s.coins -= bc; s.up[best.id]++;
  }
  for (const m of [2, 5, 10, 25, 40, 50, 75, 100, 125]) {
    const key = `R${s.rebirths}F${m}`;
    if (s.floors >= m && !marks[key]) { marks[key] = 1; log.push(`${(t / 60).toFixed(1)}m  rebirth#${s.rebirths} floor ${m}  coins/s ${fmt(income)}  dmg ${fmt(st.damage)} gears ${s.gears}`); }
  }
  if (rebirthIdx < rebirthAt.length && s.floors >= rebirthAt[rebirthIdx]) {
    const g = rebirthGears(s.maxFloorRun);
    const keep = { gears: s.gears + g, rebirths: s.rebirths + 1 };
    s = Object.assign(freshState(), keep);
    log.push(`${(t / 60).toFixed(1)}m  >>> REBIRTH +${g} gears (total ${keep.gears})`);
    rebirthIdx++;
  }
  t += dt;
}
console.log(log.join('\n'));
console.log('final floors', s.floors, 'upgrades', JSON.stringify(s.up));
