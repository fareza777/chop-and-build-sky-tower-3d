// Compact sequential + infinite mini-missions for strong early & mid-game direction.
import { towerIncome, stats } from './economy.js';

const STORY_QUESTS = [
  { text: 'Fell your first Oak tree',        goal: 1,  cur: s => s.totalTrees, reward: 25,   ic: 'tree' },
  { text: 'Construct Floor 2',               goal: 2,  cur: s => s.floors,     reward: 40,   ic: 'tower' },
  { text: 'Buy any Upgrade',                 goal: 1,  cur: s => sumUp(s),     reward: 60,   ic: 'up' },
  { text: 'Build up to Floor 5',             goal: 5,  cur: s => s.floors,     reward: 140,  ic: 'tower' },
  { text: 'Reach a ×3 Chop Combo',           goal: 3,  cur: s => s.maxCombo,   reward: 180,  ic: 'bolt' },
  { text: 'Unlock Birch Meadow (Floor 6)',   goal: 6,  cur: s => s.floors,     reward: 260,  ic: 'tree' },
  { text: 'Trigger Overdrive Spin (Space)',  goal: 1,  cur: s => s.overdrives, reward: 350,  ic: 'cleave' },
  { text: 'Reach Stone Era (Floor 11)',      goal: 11, cur: s => s.floors,     reward: 900,  ic: 'tower' },
  { text: 'Unlock the Chainsaw (Power Lv10)',goal: 10, cur: s => stats(s).effPower, reward: 1600, ic: 'saw' },
  { text: 'Build your first Lumber Drone',   goal: 1,  cur: s => stats(s).effDrones, reward: 2200, ic: 'drone' },
  { text: 'Unlock Crystal Quarry (Floor 20)',goal: 20, cur: s => s.floors,     reward: 6000, ic: 'crystal' },
  { text: 'Reach Floor 25 for Sky Rebirth',  goal: 25, cur: s => s.floors,     reward: 15000,ic: 'skygear' },
  { text: 'Perform your first Sky Rebirth',  goal: 1,  cur: s => s.rebirths,   reward: 800,  ic: 'cloud' },
  { text: 'Unlock Plasma Cutter (Power Lv25)',goal: 25,cur: s => stats(s).effPower, reward: 35000, ic: 'plasma' },
  { text: 'Unlock Golden Ridge (Floor 40)',  goal: 40, cur: s => s.floors,     reward: 120000, ic: 'golden' },
  { text: 'Reach Orbital Spire (Floor 86)',  goal: 86, cur: s => s.floors,     reward: 5000000, ic: 'tower' },
  { text: 'Conquer Space (Floor 100)',       goal: 100,cur: s => s.floors,     reward: 25000000, ic: 'star' }
];

function sumUp(s) { let n = 0; for (const k in s.up) n += s.up[k]; return n; }

export function currentQuest(s) {
  const i = s.questIdx || 0;
  if (i < STORY_QUESTS.length) {
    const q = STORY_QUESTS[i];
    const c = Math.min(q.goal, Math.floor(q.cur(s)));
    return { ...q, curVal: c, done: c >= q.goal };
  }
  // Infinite repeating endgame milestones
  const k = i - STORY_QUESTS.length;
  const st = stats(s);
  const inc = towerIncome(s.floors, st.incomeMult);
  if (k % 2 === 0) {
    const target = 105 + Math.floor(k / 2) * 10;
    const c = Math.min(target, s.bestFloor);
    return { text: `Reach Floor ${target}`, goal: target, curVal: c, done: c >= target, reward: Math.ceil(Math.max(5000, inc * 120)), ic: 'tower' };
  } else {
    const target = (Math.floor(k / 2) + 1) * 500;
    const c = Math.min(target, s.totalTrees);
    return { text: `Fell ${target} Total Trees`, goal: target, curVal: c, done: c >= target, reward: Math.ceil(Math.max(5000, inc * 90)), ic: 'tree' };
  }
}
