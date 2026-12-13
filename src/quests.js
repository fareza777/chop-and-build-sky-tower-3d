// Sequential mini-missions + 3 rotating Daily Contracts awarding Blueprint Stars.
import { towerIncome, stats } from './economy.js';

const STORY_QUESTS = [
  { text: 'Fell your first Oak tree',        goal: 1,  cur: s => s.totalTrees, reward: 25,   ic: 'tree' },
  { text: 'Construct Floor 2',               goal: 2,  cur: s => s.floors,     reward: 40,   ic: 'tower' },
  { text: 'Buy any Upgrade',                 goal: 1,  cur: s => sumUp(s),     reward: 60,   ic: 'up' },
  { text: 'Unlock Sawmill Turbo (Floor 5)',  goal: 5,  cur: s => s.floors,     reward: 150,  ic: 'tower' },
  { text: 'Reach a ×3 Chop Combo',           goal: 3,  cur: s => s.maxCombo,   reward: 200,  ic: 'bolt' },
  { text: 'Open Meadow Gate (Floor 6)',      goal: 6,  cur: s => s.floors,     reward: 280,  ic: 'tree' },
  { text: 'Trigger Overdrive Spin (Space)',  goal: 1,  cur: s => s.overdrives, reward: 380,  ic: 'cleave' },
  { text: 'Build Wind-Turbine Bank (F10)',   goal: 10, cur: s => s.floors,     reward: 850,  ic: 'tower' },
  { text: 'Unlock the Chainsaw (Power Lv10)',goal: 10, cur: s => stats(s).effPower, reward: 1600, ic: 'saw' },
  { text: 'Reach the Cloud Dock (Floor 15)', goal: 15, cur: s => s.floors,     reward: 3500, ic: 'cloud' },
  { text: 'Open Crystal Quarry (Floor 20)',  goal: 20, cur: s => s.floors,     reward: 7500, ic: 'crystal' },
  { text: 'Reach Floor 25 for Sky Rebirth',  goal: 25, cur: s => s.floors,     reward: 18000,ic: 'skygear' },
  { text: 'Perform your first Sky Rebirth',  goal: 1,  cur: s => s.rebirths,   reward: 900,  ic: 'cloud' },
  { text: 'Unlock Plasma Cutter (Power Lv25)',goal: 25,cur: s => stats(s).effPower, reward: 40000, ic: 'plasma' },
  { text: 'Pierce Stratosphere Ring (F35)',  goal: 35, cur: s => s.floors,     reward: 95000, ic: 'golden' },
  { text: 'Open Golden Ridge (Floor 40)',    goal: 40, cur: s => s.floors,     reward: 160000, ic: 'golden' },
  { text: 'Reach Clockwork Moon Gate (F60)', goal: 60, cur: s => s.floors,     reward: 1200000, ic: 'tower' },
  { text: 'Reach Space Station (Floor 100)', goal: 100,cur: s => s.floors,     reward: 30000000, ic: 'star' }
];

function sumUp(s) { let n = 0; for (const k in s.up) n += s.up[k]; return n; }

export function currentQuest(s) {
  const i = s.questIdx || 0;
  if (i < STORY_QUESTS.length) {
    const q = STORY_QUESTS[i];
    const c = Math.min(q.goal, Math.floor(q.cur(s)));
    return { ...q, curVal: c, done: c >= q.goal };
  }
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

// 3 Rotating Daily Contracts (seeded by date key)
const DAILY_POOL = [
  { id: 'trees',     text: 'Fell 30 Trees today',          goal: 30, ic: 'tree' },
  { id: 'floors',    text: 'Construct 8 Tower Floors',     goal: 8,  ic: 'tower' },
  { id: 'overdrive', text: 'Trigger Overdrive Spin 3×',    goal: 3,  ic: 'cleave' },
  { id: 'orbs',      text: 'Collect 3 Golden Gear Orbs',   goal: 3,  ic: 'skygear' },
  { id: 'rush',      text: 'Complete 1 Timber Rush',       goal: 1,  ic: 'bolt' },
  { id: 'events',    text: 'Clear 2 Giant Trees / Crates', goal: 2,  ic: 'golden' }
];

export function ensureDailyContracts(s, dayKey) {
  if (!s.dailyContracts || s.dailyContracts.day !== dayKey) {
    s.dailyContracts = { day: dayKey, prog: [0, 0, 0], claimed: [false, false, false] };
  }
  // Pick 3 deterministic contracts for today
  let seed = 0; for (let i = 0; i < dayKey.length; i++) seed = (seed * 31 + dayKey.charCodeAt(i)) >>> 0;
  const picked = [];
  const used = new Set();
  for (let k = 0; k < 3; k++) {
    let idx = (seed + k * 7) % DAILY_POOL.length;
    while (used.has(idx)) idx = (idx + 1) % DAILY_POOL.length;
    used.add(idx);
    picked.push(DAILY_POOL[idx]);
  }
  return picked;
}

export function bumpDailyContract(s, dayKey, type, amt = 1) {
  const list = ensureDailyContracts(s, dayKey);
  for (let i = 0; i < 3; i++) {
    if (list[i].id === type && !s.dailyContracts.claimed[i]) {
      s.dailyContracts.prog[i] = Math.min(list[i].goal, (s.dailyContracts.prog[i] || 0) + amt);
    }
  }
}
