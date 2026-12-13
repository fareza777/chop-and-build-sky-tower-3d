// Chop & Build the Sky Tower 3D v3 — main game loop & retention systems (CrazyGames optimized).
import './style.css';
import * as THREE from 'three';
import {
  TREE_TYPES, BIOMES, ISLAND_MACHINES, SKY_LANDMARKS, UPGRADES, UPGRADE_BY_ID,
  GEAR_SKILLS, GEAR_SKILL_BY_ID, gearSkillCost, SKINS, SKIN_BY_ID, TRAILS, TRAIL_BY_ID,
  upgradeCost, bulkCost, stats, floorCost, towerIncome, floorValueMult,
  pickTreeType, rebirthGears, REBIRTH_MIN_FLOOR, ascensionCores, ASCENSION_MIN_FLOOR,
  floorStyle, nextEra, nextTreeUnlock, nextMilestone, fmt, fmtTime, freshState
} from './economy.js';
import { currentQuest, ensureDailyContracts, bumpDailyContract } from './quests.js';
import { createWorld, ISLAND_R } from './world.js';
import { Tree, makeSlots } from './trees.js';
import { createTower, STYLE_NAMES, FLOOR_H, floorBaseY } from './tower.js';
import { Pool, LogFlights } from './particles.js';
import { createTool, createDrones } from './tool.js';
import { createSkyCrate, createGearOrbs } from './events.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import * as SDK from './sdk.js';
import { loadState, syncFromCloud, saveState, wipeState, loadSettings, saveSettings } from './save.js';
import { icon, hydrateIcons, toast, createFloaters, openModal, closeModal, modalOpen, ACHIEVEMENTS } from './ui.js';

const $ = id => document.getElementById(id);
hydrateIcons();

// ---------------- Settings & quality ----------------
const settings = loadSettings();
document.body.className = settings.theme === 'dark' ? 'theme-dark' : 'theme-light';
const isMobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
function qualityProfile() {
  const q = settings.quality === 'auto' ? (isMobile ? 'medium' : 'high') : settings.quality;
  if (q === 'low') return { name: 'low', pr: 1, shadows: false, shadowSize: 512 };
  if (q === 'medium') return { name: 'medium', pr: Math.min(devicePixelRatio, 1.5), shadows: true, shadowSize: 1024 };
  return { name: 'high', pr: Math.min(devicePixelRatio, 2), shadows: true, shadowSize: 2048 };
}
let Q = qualityProfile();

// ---------------- State ----------------
const loaded = loadState();
let S = loaded.state;
let returning = loaded.existed;
let ST = stats(S);
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
ensureDailyContracts(S, dayKey());

// ---------------- Renderer / scene ----------------
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Q.pr);
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = Q.shadows;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 2200);

const setLoad = (p, tip) => { $('load-fill').style.width = (p * 100) + '%'; if (tip) $('load-tip').textContent = tip; };
setLoad(0.25, 'Crafting stylized textures…');

const world = createWorld(scene, Q);
const tower = createTower(scene);
tower.setFloors(S.floors);
tower.setAscended(S.starCores > 0);
world.syncBiomes(S.floors);

const slots = makeSlots();
const trees = slots.map((s, i) => new Tree(scene, s, i));
const pickables = [];
for (const t of trees) pickables.push(...t.segs, t.leaves);
const skyCrate = createSkyCrate(scene);
const gearOrbs = createGearOrbs(scene);

const tool = createTool(scene);
tool.pos.set(1.2, 0, 16.0);
tool.setTier(ST.tier.id);
const applySkin = () => { const sk = SKIN_BY_ID[S.skin] || SKINS[0]; tool.setSkin(sk); tower.setSkin(sk); };
applySkin();

const drones = createDrones(scene);
drones.setCount(ST.drones);

const chips = new Pool(scene, new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshLambertMaterial(), isMobile ? 240 : 420);
const leafP = new Pool(scene, new THREE.BoxGeometry(0.32, 0.06, 0.32), new THREE.MeshLambertMaterial(), isMobile ? 140 : 220, { gravity: -3 });
const dust = new Pool(scene, new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false }), isMobile ? 120 : 200, { gravity: 1.2 });
const sparks = new Pool(scene, new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial(), isMobile ? 160 : 260, { gravity: -5 });
const logs = new LogFlights(scene, isMobile ? 110 : 160);
const floaters = createFloaters(camera);
const input = createInput(canvas, $('joy'), $('knob'));
input.sensitivity = settings.sens;
const audio = createAudio();
audio.sfxVol = settings.sfx; audio.ambVol = settings.amb;
setLoad(0.65, 'Oiling the clockwork…');

for (const t of trees) {
  if (t.slot.starter && S.totalTrees === 0) t.spawn('oak', 0.67, true);
  else t.spawn(pickTreeType(S.floors, S.up, t.slot.biome), 1, true);
}

// ---------------- Runtime vars ----------------
let mode = 'splash';
let adFreeze = false;
let hitStop = 0;
let building = false, buildT = 0, ratchetT = 0;
let swingCd = 0, pendingHit = null;
let frenzyT = 0;
let combo = 0, comboT = 0;
let odCharge = 0, odT = 0;
let orbCount = 0, overclockT = 0; // Sawmill Overclock (3 orbs -> 18s 2x crane & coins!)
let eventCd = 50;
let windBankT = 20, dockDropT = 25;
let rush = { state: 'idle', cd: 75, goal: 8, cur: 0, timer: 0 }; // idle | offer | active
let moveTarget = null;
let viewMode = false, viewY = 2, viewTargetFloor = 1, photoHidden = false;
let shake = 0;
let bonusFloorCd = 0;
let buyMode = 1, shopTab = 'upgrades', dailyTab = 'streak';
let hintTimer = 0;
let lastHudUpdate = 0;
let primary = null;
let titleSpin = 0;
let hiddenAt = 0;
let resetting = false;
const cam = { yaw: 0.28, pitch: 0.42, dist: 21, focus: new THREE.Vector3(0, 2.5, 9) };
const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _ndc = new THREE.Vector2();

const boostActive = () => Date.now() < S.boostUntil;
const comboMult = () => 1 + Math.min(1.5, Math.max(0, combo - 1) * 0.15);
const overclockMult = () => overclockT > 0 ? 2 : 1;
const valueNow = () => ST.valueMult * floorValueMult(S.floors) * comboMult() * (frenzyT > 0 ? 3 : 1) * (boostActive() ? 2 : 1);
const incomeNow = () => towerIncome(S.floors, ST.incomeMult) * overclockMult() * (boostActive() ? 2 : 1);
function refreshStats() { ST = stats(S); tool.setReach(ST.reach); tool.setTier(ST.tier.id); drones.setCount(ST.drones); }
refreshStats();

// ---------------- SDK ad hooks: freeze + mute ----------------
SDK.onAdState(() => { adFreeze = true; audio.setAdMute(true); input.reset(); }, () => { adFreeze = false; audio.setAdMute(false); lastFrame = performance.now(); });
SDK.onMuteSetting(m => { audio.sdkMuted = m; audio.applyVolumes(); });

// ---------------- Overdrive Spin ----------------
function triggerOverdrive() {
  if (odCharge < 100 || odT > 0 || mode !== 'play') return;
  odCharge = 0; odT = 6.0; tool.overdrive = true;
  S.overdrives = (S.overdrives || 0) + 1;
  bumpDailyContract(S, dayKey(), 'overdrive', 1);
  audio.overdrive();
  floaters.spawn('OVERDRIVE SPIN!', _v.set(tool.pos.x, 2.6, tool.pos.z), 'big', 1.2);
  if (settings.shake) shake = Math.max(shake, 0.22);
  checkAchievements();
}

// ---------------- Timber Rush Timed Contract ----------------
function offerTimberRush() {
  rush = { state: 'offer', cd: 0, goal: Math.min(16, 8 + Math.floor(S.floors / 12)), cur: 0, timer: 25 };
  audio.sparkle();
}
function acceptTimberRush() {
  if (rush.state !== 'offer') return;
  rush.state = 'active'; rush.cur = 0; rush.timer = 45;
  audio.overdrive();
  toast(`TIMBER RUSH started! Fell ${rush.goal} trees in 45s for +1 Free Floor!`, 'bolt', '#ff8a1a');
}
function completeTimberRush() {
  rush = { state: 'idle', cd: 115, goal: 10, cur: 0, timer: 0 };
  S.rushesCleared = (S.rushesCleared || 0) + 1;
  S.blueprintStars = (S.blueprintStars || 0) + 1;
  bumpDailyContract(S, dayKey(), 'rush', 1);
  completeFloor();
  audio.sparkle();
  toast('TIMBER RUSH COMPLETE! +1 Free Floor & +1 Blueprint Star!', 'star', '#3cc35a');
  saveState(S);
}

// ---------------- Mini-Events (Giant Tree, Keystone Monolith & Sky Crate) ----------------
function spawnKeystoneMonolith() {
  if (trees.some(t => t.monolith && t.alive)) return;
  const candidates = trees.filter(t => t.alive && !t.slot.starter);
  if (!candidates.length) return;
  const slotTree = candidates[Math.floor(Math.random() * candidates.length)];
  const bestType = S.floors >= 40 ? 'golden' : S.floors >= 20 ? 'crystal' : S.floors >= 12 ? 'cherry' : 'birch';
  slotTree.spawn(bestType, 1, false, false, true);
  audio.whoosh(true, 0.9); audio.sparkle();
  toast('KEYSTONE MONOLITH sprouted! Follow the purple beam for +12% build speed!', 'crystal', '#b66dff');
}

function spawnMiniEvent() {
  const anySpecial = trees.some(t => (t.giant || t.monolith) && t.alive);
  if (Math.random() < 0.55 && !anySpecial) {
    const candidates = trees.filter(t => t.alive && !t.slot.starter && t.group.position.distanceTo(tool.pos) > 7);
    if (candidates.length) {
      const slotTree = candidates[Math.floor(Math.random() * candidates.length)];
      const bestType = S.floors >= 40 ? 'golden' : S.floors >= 20 ? 'crystal' : S.floors >= 12 ? 'cherry' : S.floors >= 6 ? 'birch' : 'oak';
      slotTree.spawn(bestType, 1, false, true, false);
      audio.whoosh(true, 0.8); audio.sparkle();
      toast(`GIANT ${TREE_TYPES[bestType].name.toUpperCase()} sprouted! Follow the gold beam for 15× logs!`, 'golden', '#ffb81f');
      return;
    }
  }
  if (!skyCrate.active) {
    const a = Math.random() * Math.PI * 2, d = 14 + Math.random() * 14;
    const hp = Math.max(3, Math.ceil(ST.damage * 2.5));
    skyCrate.spawn(Math.cos(a) * d, Math.sin(a) * d, hp);
    audio.whoosh(false, 0.8);
    toast('SKY CRATE parachuting into the grove! Chop it for bonus loot!', 'gift', '#37e2ff');
  }
}

function openSkyCrate(pos) {
  S.eventsCleared = (S.eventsCleared || 0) + 1;
  bumpDailyContract(S, dayKey(), 'events', 1);
  audio.crateCrack(); audio.sparkle();
  hitStop = 0.04;
  if (settings.shake) shake = Math.max(shake, 0.22);
  for (let i = 0; i < 22; i++) sparks.spawn(_v.set(pos.x, 1, pos.z), new THREE.Vector3((Math.random() - 0.5) * 9, 4 + Math.random() * 6, (Math.random() - 0.5) * 9), i % 2 ? 0x5ff6ff : 0xffd84a, 1.1, 1.0);
  const roll = Math.random();
  if (roll < 0.36) {
    frenzyT = Math.max(frenzyT, 18); S.frenzies++; tool.frenzy = true;
    floaters.spawn('CRATE: FRENZY!', _v.set(pos.x, 2.2, pos.z), 'big', 1.4);
    toast('Sky Crate: 18s GOLDEN TIMBER FRENZY!', 'bolt', '#ffb81f');
  } else if (roll < 0.7) {
    const bonusCoins = Math.ceil(Math.max(80, incomeNow() * 45) * ST.eventLootMult);
    S.coins += bonusCoins; S.totalCoins += bonusCoins;
    floaters.spawn('+' + fmt(bonusCoins) + ' COINS!', _v.set(pos.x, 2.2, pos.z), 'gold', 1.4);
    toast(`Sky Crate opened: +${fmt(bonusCoins)} coins!`, 'coin', '#3cc35a');
  } else {
    const bonusWood = Math.ceil(floorCost(S.floors + 1) * 0.55 * ST.eventLootMult);
    for (let i = 0; i < 6; i++) logs.launch(_v.set(pos.x, 0.8, pos.z), 0xffcf3a, bonusWood / 6, i * 0.06);
    floaters.spawn('+' + fmt(bonusWood) + ' TIMBER!', _v.set(pos.x, 2.2, pos.z), 'gold', 1.4);
    toast(`Sky Crate opened: +${fmt(bonusWood)} timber!`, 'log', '#ffb81f');
  }
  checkAchievements();
}

function collectOrb(pos) {
  orbCount++;
  S.orbsCollected = (S.orbsCollected || 0) + 1;
  bumpDailyContract(S, dayKey(), 'orbs', 1);
  audio.buy(); audio.sparkle();
  for (let i = 0; i < 10; i++) sparks.spawn(_v.set(pos.x, 0.8, pos.z), new THREE.Vector3((Math.random() - 0.5) * 6, 3 + Math.random() * 4, (Math.random() - 0.5) * 6), 0xffd84a, 0.9, 0.7);
  if (orbCount >= 3) {
    orbCount = 0; overclockT = 18;
    audio.overdrive();
    floaters.spawn('SAWMILL OVERCLOCK!', _v.set(pos.x, 2.2, pos.z), 'big', 1.3);
    toast('SAWMILL OVERCLOCK (18s): 2× Crane Speed & 2× Tower Coins!', 'skygear', '#34d6ff');
  } else {
    floaters.spawn(`GEAR ORB ${orbCount}/3`, _v.set(pos.x, 1.8, pos.z), 'gold', 1.0);
  }
}

// ---------------- Chopping ----------------
function treesInReach() {
  const out = [];
  for (const t of trees) {
    if (!t.alive || (t.state === 'growing' && t.body.scale.x < 0.6)) continue;
    const d = Math.hypot(t.slot.x - tool.pos.x, t.slot.z - tool.pos.z) - t.radius;
    if (d <= ST.reach + (odT > 0 ? 1.2 : 0)) out.push({ t, d });
  }
  out.sort((a, b) => a.d - b.d);
  if (moveTarget && moveTarget.tree) {
    const i = out.findIndex(o => o.t === moveTarget.tree);
    if (i > 0) out.unshift(out.splice(i, 1)[0]);
  }
  return out.map(o => o.t);
}

function hitTree(tree, dmg, from, byPlayer) {
  if (!tree.alive) return;
  const T = tree.T;
  const fell = tree.hit(dmg, from);
  _v.set(tree.slot.x - from.x, 0, tree.slot.z - from.z).normalize();
  const n = byPlayer ? 6 : 3;
  for (let i = 0; i < n; i++) {
    _v2.set(tree.slot.x - _v.x * tree.w * 0.5, 0.5 + Math.random() * 0.7, tree.slot.z - _v.z * tree.w * 0.5);
    const vel = new THREE.Vector3(-_v.x * (2 + Math.random() * 4) + (Math.random() - 0.5) * 4, 3 + Math.random() * 5, -_v.z * (2 + Math.random() * 4) + (Math.random() - 0.5) * 4);
    chips.spawn(_v2, vel, Math.random() < 0.45 ? T.core : T.trunk, 0.65 + Math.random() * 0.75, 1.1 + Math.random() * 0.5);
  }
  if (Math.random() < 0.65) {
    _v2.set(tree.slot.x + (Math.random() - 0.5) * 2, tree.trunkH + 1 + Math.random() * 1.5, tree.slot.z + (Math.random() - 0.5) * 2);
    leafP.spawn(_v2, new THREE.Vector3((Math.random() - 0.5) * 2, 0.5, (Math.random() - 0.5) * 2), T.leaf[Math.floor(Math.random() * 3)], 1, 2.0, { drag: 1.5, floor: 0.04 });
  }
  if (byPlayer) {
    S.chops++;
    const tier = ST.tier.id;
    if (tier === 'axe') audio.chop(1, combo);
    else if (tier === 'chainsaw') { audio.chainsaw(); audio.chop(0.4, combo); tool.flashSlash(); }
    else { audio.plasma(); audio.chop(0.3, combo); tool.flashSlash(); }
    if (Math.random() < 0.45) floaters.spawn('-' + fmt(dmg), _v2.set(tree.slot.x, tree.trunkH * 0.6 + 0.5, tree.slot.z), 'dmg', 0.65);
    if (settings.shake) shake = Math.max(shake, 0.06);
  } else {
    audio.chop(0.32, 0);
  }
  if (fell) {
    audio.creak();
    if (byPlayer) hitStop = (tree.giant || tree.monolith) ? 0.045 : 0.028;
    if (tree === primary) primary = null;
  }
}

const treeCallbacks = {
  impact(tree) {
    const big = tree.top / 5;
    audio.crash(Math.min(1.25, 0.6 + big * 0.35));
    if (settings.shake) shake = Math.max(shake, 0.16 + big * 0.09 - Math.min(0.14, tool.pos.distanceTo(tree.group.position) * 0.005));
    for (let i = 0; i < ((tree.giant || tree.monolith) ? 20 : 12); i++) {
      const d = 0.5 + Math.random() * tree.top;
      _v.set(tree.slot.x + tree.fallDir.x * d + (Math.random() - 0.5), 0.3, tree.slot.z + tree.fallDir.z * d + (Math.random() - 0.5));
      dust.spawn(_v, new THREE.Vector3((Math.random() - 0.5) * 3, 1 + Math.random() * 1.5, (Math.random() - 0.5) * 3), 0xf3ead8, 0.7 + Math.random() * 0.8, 0.85, { drag: 2.5, floor: -99 });
    }
    for (let i = 0; i < 8; i++) {
      _v.set(tree.slot.x + tree.fallDir.x * tree.top * 0.7, 1.2, tree.slot.z + tree.fallDir.z * tree.top * 0.7);
      leafP.spawn(_v, new THREE.Vector3((Math.random() - 0.5) * 6, 2 + Math.random() * 3, (Math.random() - 0.5) * 6), tree.T.leaf[i % 3], 1, 1.8, { drag: 1.2, floor: 0.04 });
    }
  },
  broken(tree) {
    const T = tree.T;
    combo = comboT > 0 ? combo + 1 : 1;
    comboT = 4.6;
    if (combo > (S.maxCombo || 0)) S.maxCombo = combo;
    if (odT <= 0) odCharge = Math.min(100, odCharge + ((tree.giant || tree.monolith) ? 55 : 17));

    const specialMult = tree.monolith ? 18 * ST.eventLootMult : tree.giant ? 15 * ST.eventLootMult : 1;
    const logCount = (tree.giant || tree.monolith) ? Math.min(14, T.logs * 2) : T.logs;
    const perLog = (T.value * valueNow() * T.logs * specialMult) / logCount;
    const pts = tree.logPoints(logCount);
    pts.forEach((p, i) => { if (!logs.launch(p, T.trunk, perLog, i * 0.06)) deliverLog(perLog, null); });

    for (let i = 0; i < ((tree.giant || tree.monolith) ? 18 : 6); i++) {
      sparks.spawn(_v.set(tree.slot.x, 1, tree.slot.z), new THREE.Vector3((Math.random() - 0.5) * 7, 4 + Math.random() * 5, (Math.random() - 0.5) * 7), tree.monolith ? 0xc28cff : 0xffd84a, (tree.giant || tree.monolith) ? 1.3 : 1, 0.85);
    }
    floaters.spawn('+' + fmt(perLog * logCount), _v.set(tree.slot.x, tree.top * 0.35 + 1, tree.slot.z), 'gold', 1.15);
    if (combo >= 3) floaters.spawn(`COMBO ×${combo}!`, _v.set(tree.slot.x, tree.top * 0.35 + 2.1, tree.slot.z), 'combo', 1.0);

    // Chance to pop a Golden Gear Orb on the ground (encourages movement!)
    if (S.floors >= 2 && Math.random() < 0.18 * ST.eventRateMult) gearOrbs.spawn(tree.slot.x, tree.slot.z);

    S.totalTrees++; S.treesByType[T.id] = (S.treesByType[T.id] || 0) + 1;
    bumpDailyContract(S, dayKey(), 'trees', 1);
    if (rush.state === 'active') { rush.cur++; if (rush.cur >= rush.goal) completeTimberRush(); }
    if (tree.monolith) {
      S.keystones = (S.keystones || 0) + 1; S.eventsCleared = (S.eventsCleared || 0) + 1;
      bumpDailyContract(S, dayKey(), 'events', 1); refreshStats();
      toast(`KEYSTONE CLAIMED! Permanent +12% crane build speed this run!`, 'crystal', '#b66dff');
    } else if (tree.giant) {
      S.eventsCleared = (S.eventsCleared || 0) + 1;
      bumpDailyContract(S, dayKey(), 'events', 1);
      toast(`GIANT ${T.name} felled! Massive timber haul!`, 'golden', '#ffb81f');
    }
    if (T.id === 'crystal' || T.id === 'golden' || tree.giant || tree.monolith) audio.sparkle();
    if (frenzyT <= 0 && Math.random() < ST.frenzyChance) startFrenzy();
    if (S.onboard === 0) setOnboard(1);
    checkAchievements();
  },
  respawn(tree) {
    tree.spawn(pickTreeType(S.floors, S.up, tree.slot.biome));
    for (let i = 0; i < 4; i++) leafP.spawn(_v.set(tree.slot.x, 0.5, tree.slot.z), new THREE.Vector3((Math.random() - 0.5) * 3, 3, (Math.random() - 0.5) * 3), tree.T.leaf[i % 3], 0.8, 1.1, { drag: 1, floor: 0.04 });
  }
};

function startFrenzy() {
  frenzyT = 12; S.frenzies++; tool.frenzy = true;
  audio.whoosh(true, 0.8); audio.sparkle();
  toast('GOLDEN TIMBER FRENZY! 2× speed, 3× value', 'bolt', '#ffb81f');
}

function deliverLog(v, at) {
  S.wood += v; S.coins += v; S.totalCoins += v; S.totalLogs++;
  if (at) {
    audio.tok();
    if (Math.random() < 0.45) sparks.spawn(at, new THREE.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 2, (Math.random() - 0.5) * 3), 0xffcf3a, 0.8, 0.55, { floor: -99 });
  }
}

// ---------------- Floors ----------------
function completeFloor() {
  const prevStyle = floorStyle(S.floors);
  S.floors++;
  S.maxFloorRun = Math.max(S.maxFloorRun, S.floors);
  S.bestFloor = Math.max(S.bestFloor, S.floors);
  bumpDailyContract(S, dayKey(), 'floors', 1);
  // Speedrun records!
  if (S.floors === 25 && (!S.bestTime25 || S.runTime < S.bestTime25)) {
    S.bestTime25 = S.runTime;
    toast(`NEW SPEEDRUN RECORD to Floor 25: ${fmtTime(S.runTime)}!`, 'star', '#3cc35a');
  }
  if (S.floors === 100 && (!S.bestTime100 || S.runTime < S.bestTime100)) {
    S.bestTime100 = S.runTime;
    toast(`NEW SPEEDRUN RECORD to Floor 100: ${fmtTime(S.runTime)}!`, 'star', '#d89cff');
  }
  refreshStats();
  tower.addFloor();
  world.syncBiomes(S.floors);
  audio.snap();
  const y = tower.topY();
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2;
    dust.spawn(_v.set(Math.cos(a) * 4, y - FLOOR_H + 0.2, Math.sin(a) * 4), new THREE.Vector3(Math.cos(a) * 4, 0.5 + Math.random(), Math.sin(a) * 4), 0xffffff, 0.8 + Math.random() * 0.6, 0.8, { drag: 2.5, floor: -99 });
  }
  for (let i = 0; i < 10; i++) sparks.spawn(_v.set(0, y, 0), new THREE.Vector3((Math.random() - 0.5) * 8, 5 + Math.random() * 5, (Math.random() - 0.5) * 8), 0xffd84a, 1.2, 1.0, { floor: -99 });
  floaters.spawn(`FLOOR ${S.floors}!`, _v.set(0, y + 1.5, 0), 'big', 1.35);
  if (settings.shake) shake = Math.max(shake, 0.12);
  pulse('floor');

  const st = floorStyle(S.floors);
  if (st !== prevStyle) { toast(`New Era: ${STYLE_NAMES[st]} Tower!`, 'tower', '#6aa8ff'); audio.whoosh(true, 0.9); }
  for (const b of BIOMES) if (b.unlock === S.floors && b.unlock > 1) { toast(`${b.name} gate opened!`, 'tree', '#3cc35a'); audio.whoosh(true, 0.7); }
  for (const m of ISLAND_MACHINES) if (m.unlock === S.floors) { toast(`Machine Built: ${m.name} — ${m.desc}!`, 'gear', '#ffb81f'); audio.whoosh(true, 0.8); }
  for (const lm of SKY_LANDMARKS) if (lm.floor === S.floors) { toast(`LANDMARK REACHED: ${lm.name}! ${lm.desc}`, 'star', '#37e2ff'); SDK.happytime(); }
  for (const sk of SKINS) if (sk.id !== 'classic' && ((sk.id === 'cyber' && S.floors === 15) || (sk.id === 'royal' && S.floors === 40) || (sk.id === 'obsidian' && S.floors === 75))) {
    toast(`New Skin unlocked: ${sk.name}! Equip in Workshop.`, 'star', '#a45cff');
  }
  if (S.floors % 10 === 0) {
    SDK.happytime();
    spawnKeystoneMonolith();
  }
  if (S.floors === REBIRTH_MIN_FLOOR && S.rebirths === 0) toast('Sky Rebirth unlocked! Earn Sky Gears for permanent upgrades.', 'skygear', '#6aa8ff');
  if (S.onboard === 1) setOnboard(2);
  checkAchievements();
  saveState(S);
}

// ---------------- Achievements ----------------
function checkAchievements() {
  for (const a of ACHIEVEMENTS) {
    if (S.achievements[a.id]) continue;
    if (a.check(S)) {
      S.achievements[a.id] = Date.now();
      const reward = Math.max(50, incomeNow() * 30);
      S.coins += reward; S.totalCoins += reward;
      toast(`Achievement: ${a.name} (+${fmt(reward)} coins)`, a.ic, '#ffb81f');
      audio.buy();
    }
  }
}

// ---------------- Onboarding ----------------
const HINTS = [
  'Fly beside a tree — your floating Mech Axe chops automatically! Move with WASD / arrows, joystick, or tap the ground.',
  'Logs fly magnetically into the crane and build Floor 2 of your Sky Tower!',
  'Every floor earns passive coins/sec. Open UPGRADES to boost power, speed & drones!',
  'Collect glowing Golden Gear Orbs for Overclock, chain combos, and hit SPACE (Spin) when charged!'
];
function setOnboard(n) {
  S.onboard = n;
  const h = $('hint');
  if (!settings.hints || n >= HINTS.length || mode !== 'play') { h.classList.add('hidden'); return; }
  h.textContent = HINTS[n]; h.classList.remove('hidden');
  h.style.animation = 'none'; void h.offsetWidth; h.style.animation = '';
  if (n === 3) hintTimer = 8;
}

// ---------------- Rebirth & Orbital Ascension (Prestige Layer 2) ----------------
function resetRun(keep) {
  S = Object.assign(freshState(), keep);
  building = false; buildT = 0; frenzyT = 0; combo = 0; comboT = 0; odT = 0; overclockT = 0; orbCount = 0;
  rush = { state: 'idle', cd: 75, goal: 8, cur: 0, timer: 0 };
  tool.frenzy = false; tool.overdrive = false;
  refreshStats();
  tower.setFloors(1);
  tower.setAscended(S.starCores > 0);
  world.syncBiomes(1);
  for (const t of trees) t.spawn(pickTreeType(S.floors, S.up, t.slot.biome), 1, false);
  tool.pos.set(1.2, 0, 16.0); moveTarget = null;
  audio.rumble(); audio.whoosh(true, 1.1);
  for (let i = 0; i < 36; i++) sparks.spawn(_v.set(0, 3, 0), new THREE.Vector3((Math.random() - 0.5) * 14, 6 + Math.random() * 10, (Math.random() - 0.5) * 14), i % 2 ? 0x8fd0ff : 0xffffff, 1.4, 1.5, { floor: -99 });
  SDK.happytime();
  checkAchievements();
  saveState(S);
}

function doRebirth() {
  const g = rebirthGears(S.maxFloorRun);
  resetRun({
    gears: S.gears + g, totalGears: Math.max(S.totalGears || 0, S.gears) + g,
    rebirths: S.rebirths + 1, starCores: S.starCores, ascensions: S.ascensions,
    skills: S.skills, skin: S.skin, trail: S.trail, blueprintStars: S.blueprintStars, questIdx: S.questIdx,
    bestTime25: S.bestTime25, bestTime100: S.bestTime100,
    maxCombo: S.maxCombo, overdrives: S.overdrives, eventsCleared: S.eventsCleared, rushesCleared: S.rushesCleared, orbsCollected: S.orbsCollected,
    totalLogs: S.totalLogs, totalTrees: S.totalTrees, totalCoins: S.totalCoins,
    bestFloor: S.bestFloor, playTime: S.playTime, treesByType: S.treesByType, frenzies: S.frenzies, chops: S.chops,
    achievements: S.achievements, daily: S.daily, dailyContracts: S.dailyContracts, boostUntil: S.boostUntil, onboard: Math.max(S.onboard, 4)
  });
  toast(`Sky Rebirth! +${g} Sky Gears — spend them in the Sky Gear Shop!`, 'skygear', '#6aa8ff');
}

function doAscension() {
  const cores = ascensionCores(S.maxFloorRun);
  if (cores <= 0) return;
  resetRun({
    gears: 0, totalGears: 0, rebirths: S.rebirths,
    starCores: (S.starCores || 0) + cores, ascensions: (S.ascensions || 0) + 1,
    skills: S.skills, skin: S.skin, trail: S.trail, blueprintStars: S.blueprintStars + 2, questIdx: S.questIdx,
    bestTime25: S.bestTime25, bestTime100: S.bestTime100,
    maxCombo: S.maxCombo, overdrives: S.overdrives, eventsCleared: S.eventsCleared, rushesCleared: S.rushesCleared, orbsCollected: S.orbsCollected,
    totalLogs: S.totalLogs, totalTrees: S.totalTrees, totalCoins: S.totalCoins,
    bestFloor: S.bestFloor, playTime: S.playTime, treesByType: S.treesByType, frenzies: S.frenzies, chops: S.chops,
    achievements: S.achievements, daily: S.daily, dailyContracts: S.dailyContracts, boostUntil: S.boostUntil, onboard: Math.max(S.onboard, 4)
  });
  toast(`ORBITAL ASCENSION! +${cores} Starlight Core(s) → ×${ST.starMult.toFixed(1)} GLOBAL MULTIPLIER!`, 'star', '#d89cff');
}

// ---------------- Camera ----------------
function updateCamera(dt) {
  cam.yaw -= input.orbitDX * 0.0055; cam.pitch += input.orbitDY * 0.004;
  input.orbitDX = 0; input.orbitDY = 0;
  cam.pitch = THREE.MathUtils.clamp(cam.pitch, 0.08, 1.38);
  const maxD = viewMode ? 65 + tower.topY() * 0.55 : 42;
  cam.dist = THREE.MathUtils.clamp(cam.dist * (1 + input.zoom * 0.09), 6, maxD);
  input.zoom = 0;
  let want;
  if (mode === 'title') {
    titleSpin += dt * 0.14;
    cam.yaw = 0.28 + Math.sin(titleSpin) * 0.42;
    want = _v.set(0, Math.min(tower.topY() * 0.45, 26) + 2.2, 8.5);
  } else if (viewMode) {
    const targetY = floorBaseY(Math.min(S.floors, viewTargetFloor)) + 1.5;
    viewY += (targetY - viewY) * Math.min(1, dt * 4.5);
    want = _v.set(0, viewY, 0);
    cam.yaw += dt * 0.12;
    tower.elevator.position.y = Math.max(0.6, viewY - 1.5);
  } else {
    want = _v.set(tool.pos.x, 1.6, tool.pos.z);
    tower.elevator.position.y += (0.6 - tower.elevator.position.y) * Math.min(1, dt * 1.5);
  }
  cam.focus.lerp(want, Math.min(1, dt * (viewMode ? 4 : 7)));
  const cp = Math.cos(cam.pitch);
  camera.position.set(
    cam.focus.x + Math.sin(cam.yaw) * cp * cam.dist,
    cam.focus.y + Math.sin(cam.pitch) * cam.dist,
    cam.focus.z + Math.cos(cam.yaw) * cp * cam.dist
  );
  if (camera.position.y < 1) camera.position.y = 1;
  camera.lookAt(cam.focus);
  if (shake > 0.001) {
    camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake;
    shake *= Math.pow(0.002, dt);
  }
}

// ---------------- Player movement ----------------
function handleTaps() {
  while (input.taps.length) {
    const tp = input.taps.shift();
    if (mode !== 'play' || modalOpen()) continue;
    _ndc.set(tp.x / innerWidth * 2 - 1, -(tp.y / innerHeight) * 2 + 1);
    raycaster.setFromCamera(_ndc, camera);
    const hits = raycaster.intersectObjects(pickables, false).filter(h => h.object.userData.tree && h.object.userData.tree.alive);
    if (hits.length) { moveTarget = { tree: hits[0].object.userData.tree }; tool.marker.visible = false; if (viewMode) toggleView(false); continue; }
    const p = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(groundPlane, p) && Math.hypot(p.x, p.z) < ISLAND_R - 1.5) {
      moveTarget = { point: p }; tool.marker.position.set(p.x, 0.07, p.z); tool.marker.visible = true;
      if (viewMode) toggleView(false);
    }
  }
}
function updatePlayer(dt, canMove) {
  const mv = canMove ? input.getMove() : { x: 0, y: 0 };
  const dir = _v.set(0, 0, 0);
  if (mv.x || mv.y) {
    moveTarget = null; tool.marker.visible = false;
    const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    dir.set(rx * mv.x + fx * mv.y, 0, rz * mv.x + fz * mv.y);
    if (viewMode) toggleView(false);
  } else if (moveTarget && canMove) {
    const tx = moveTarget.tree ? moveTarget.tree.slot.x : moveTarget.point.x;
    const tz = moveTarget.tree ? moveTarget.tree.slot.z : moveTarget.point.z;
    const dx = tx - tool.pos.x, dz = tz - tool.pos.z, d = Math.hypot(dx, dz);
    const stop = moveTarget.tree ? moveTarget.tree.radius + Math.min(ST.reach * 0.7, 2.6) : 0.3;
    if (moveTarget.tree && !moveTarget.tree.alive) moveTarget = null;
    else if (d > stop) dir.set(dx / d, 0, dz / d).multiplyScalar(Math.min(1, (d - stop) * 1.5 + 0.3));
    else if (moveTarget.point) { moveTarget = null; tool.marker.visible = false; }
  }
  const speed = 10.2 * (frenzyT > 0 ? 1.15 : 1) * (odT > 0 ? 1.25 : 1);
  tool.vel.lerp(dir.multiplyScalar(speed), Math.min(1, dt * 11));
  tool.pos.addScaledVector(tool.vel, dt);
  // Trail cosmetics particles when moving!
  const tr = TRAIL_BY_ID[S.trail];
  if (tr && tr.id !== 'none' && tool.vel.lengthSq() > 4 && Math.random() < 0.45) {
    sparks.spawn(_v2.set(tool.pos.x, 0.8 + Math.random() * 0.5, tool.pos.z), new THREE.Vector3((Math.random() - 0.5) * 1.2, 1.4, (Math.random() - 0.5) * 1.2), tr.color, 0.65, 0.45, { floor: -99, grav: 0 });
  }
  for (const t of trees) {
    if (!t.alive) continue;
    const dx = tool.pos.x - t.slot.x, dz = tool.pos.z - t.slot.z, d = Math.hypot(dx, dz), m = t.radius + 0.55;
    if (d < m && d > 0.0001) { tool.pos.x = t.slot.x + dx / d * m; tool.pos.z = t.slot.z + dz / d * m; }
  }
  const dc = Math.hypot(tool.pos.x, tool.pos.z);
  if (dc < 8.9) { tool.pos.x *= 8.9 / dc; tool.pos.z *= 8.9 / dc; }
  const craneD = Math.hypot(tool.pos.x - 9.2, tool.pos.z + 9.2);
  if (craneD < 2.2) { tool.pos.x = 9.2 + (tool.pos.x - 9.2) / craneD * 2.2; tool.pos.z = -9.2 + (tool.pos.z + 9.2) / craneD * 2.2; }
  if (dc > ISLAND_R - 2.0) { tool.pos.x *= (ISLAND_R - 2.0) / dc; tool.pos.z *= (ISLAND_R - 2.0) / dc; }
}

function updateChopping(dt) {
  const inReach = treesInReach();
  primary = inReach[0] || null;
  const crateInReach = skyCrate.active && skyCrate.landed && Math.hypot(skyCrate.pos.x - tool.pos.x, skyCrate.pos.z - tool.pos.z) <= ST.reach + 1.0;
  const rate = ST.swingRate * (frenzyT > 0 ? 2 : 1) * (odT > 0 ? 2.5 : 1);
  const dmg = ST.damage * (boostActive() ? 2 : 1);
  swingCd -= dt;
  if (pendingHit) {
    pendingHit.t -= dt;
    if (pendingHit.t <= 0) {
      for (const t of pendingHit.targets) hitTree(t, dmg, tool.pos, true);
      if (pendingHit.crate && skyCrate.hit(dmg)) openSkyCrate(skyCrate.pos);
      else if (pendingHit.crate) audio.chop(1, combo);
      pendingHit = null;
    }
  }
  if ((primary || crateInReach) && swingCd <= 0 && !pendingHit) {
    const period = 1 / rate;
    swingCd = period;
    const targets = odT > 0 ? inReach : inReach.slice(0, ST.cleave);
    if (ST.tier.id === 'axe' && odT <= 0) {
      const dur = Math.min(0.55, period * 0.95);
      tool.startSwing(dur);
      pendingHit = { t: dur * 0.64, targets, crate: crateInReach };
    } else {
      for (const t of targets) hitTree(t, dmg, tool.pos, true);
      if (crateInReach) {
        if (skyCrate.hit(dmg)) openSkyCrate(skyCrate.pos);
        else audio.chop(1, combo);
      }
      tool.flashSlash();
    }
  }
  tool.cutting = !!(primary || crateInReach);
}

// ---------------- Interactive Tower View ----------------
function toggleView(on = !viewMode) {
  viewMode = on;
  $('btn-view').querySelector('span').textContent = on ? 'Exit View' : 'Tower';
  $('view-ctrl').classList.toggle('hidden', !on);
  if (on) {
    viewTargetFloor = S.floors;
    const sl = $('view-slider'); sl.max = Math.max(1, S.floors); sl.value = S.floors;
    $('view-floor-lbl').textContent = 'F' + S.floors;
    cam.dist = Math.max(cam.dist, 24); cam.pitch = 0.28;
    audio.ratchet(6);
  } else {
    setPhotoMode(false);
    cam.dist = 15; cam.pitch = 0.48;
  }
}
function setPhotoMode(hide) {
  photoHidden = hide;
  for (const id of ['res', 'topright', 'status', 'quest-pill', 'rush-pill', 'hint', 'actions', 'view-ctrl']) {
    const keepHidden = hide || (id === 'view-ctrl' && !viewMode) || (id === 'rush-pill' && rush.state === 'idle') || (id === 'hint' && (S.onboard >= HINTS.length || !settings.hints));
    $(id).classList.toggle('hidden', keepHidden);
  }
  $('btn-unhide').classList.toggle('hidden', !hide);
}

// ---------------- HUD ----------------
function pulse(which) {
  const el = which === 'floor' ? $('floor').closest('.chip') : $('coins').closest('.chip');
  el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
}
function hasClaimableDailyContract() {
  const list = ensureDailyContracts(S, dayKey());
  return list.some((c, i) => !S.dailyContracts.claimed[i] && (S.dailyContracts.prog[i] || 0) >= c.goal);
}
function updateHUD() {
  $('coins').textContent = fmt(S.coins);
  $('cps').textContent = '+' + fmt(incomeNow()) + '/s';
  const cost = floorCost(S.floors + 1);
  $('wood').textContent = building ? 'Building…' : `${fmt(S.wood)} / ${fmt(cost)}`;
  $('wood-fill').style.width = (building ? 100 : Math.min(100, S.wood / cost * 100)) + '%';
  $('floor').textContent = 'Floor ' + S.floors;
  const nm = nextMilestone(S.floors);
  $('style').textContent = nm ? `${STYLE_NAMES[floorStyle(S.floors)]} · Next: F${nm.floor} ${nm.label}` : `${STYLE_NAMES[floorStyle(S.floors)]} Era`;

  // Mini-Quest Pill
  const q = currentQuest(S);
  const qp = $('quest-pill');
  qp.classList.toggle('ready', q.done);
  const qHtml = q.done
    ? `${icon(q.ic)}<span>${q.text}</span><span class="q-rew">CLAIM +${fmt(q.reward)}!</span>`
    : `${icon(q.ic)}<span>${q.text}</span><span class="q-prog">${q.curVal}/${q.goal}</span><span class="q-rew">+${fmt(q.reward)}</span>`;
  if (qp._h !== qHtml) { qp.innerHTML = qHtml; qp._h = qHtml; }

  // Timber Rush Timed Contract Pill
  const rp = $('rush-pill');
  if (rush.state === 'idle' || photoHidden) {
    rp.classList.add('hidden');
  } else {
    rp.classList.remove('hidden');
    rp.classList.toggle('active', rush.state === 'active');
    const rHtml = rush.state === 'offer'
      ? `${icon('bolt')}<span>TIMBER RUSH: Fell ${rush.goal} trees in 45s → +1 Floor!</span>`
      : `${icon('bolt')}<span>RUSH: ${rush.cur}/${rush.goal} trees · ${Math.ceil(rush.timer)}s left</span>`;
    if (rp._h !== rHtml) { rp.innerHTML = rHtml; rp._h = rHtml; }
  }

  // Status chips
  let st = `<div class="stat-chip">${icon(ST.tier.id === 'axe' ? 'axe' : ST.tier.id === 'chainsaw' ? 'saw' : 'plasma')} ${ST.tier.name}</div>`;
  if (combo >= 2) st += `<div class="stat-chip combo">COMBO ×${combo} (${comboMult().toFixed(1)}×)</div>`;
  if (overclockT > 0) st += `<div class="stat-chip overclock">OVERCLOCK ${Math.ceil(overclockT)}s</div>`;
  if (boostActive()) { const s = Math.ceil((S.boostUntil - Date.now()) / 1000); st += `<div class="stat-chip boost">2× BOOST ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</div>`; }
  if (frenzyT > 0) st += `<div class="stat-chip frenzy">FRENZY ${Math.ceil(frenzyT)}s</div>`;
  if (S.gears > 0 || S.totalGears > 0) st += `<div class="stat-chip">${icon('skygear')} ${S.gears} (×${ST.gearMult.toFixed(1)})</div>`;
  if (S.starCores > 0) st += `<div class="stat-chip star">${icon('star')} ${S.starCores} (×${ST.starMult.toFixed(1)})</div>`;
  const status = $('status'); if (status._last !== st) { status.innerHTML = st; status._last = st; }

  // Overdrive button
  const odb = $('btn-overdrive');
  const odReady = odCharge >= 100 && odT <= 0;
  odb.disabled = !odReady;
  odb.classList.toggle('ready', odReady);
  $('od-fill').style.height = (odT > 0 ? (odT / 6) * 100 : odCharge) + '%';
  odb.querySelector('span').textContent = odT > 0 ? `Spin ${Math.ceil(odT)}s` : odReady ? 'SPIN!' : `Spin ${Math.floor(odCharge)}%`;

  // Badges & Ad buttons
  const canUp = UPGRADES.some(u => S.up[u.id] < u.max && upgradeCost(u.id, S.up[u.id]) <= S.coins) || GEAR_SKILLS.some(g => (S.skills[g.id] || 0) < g.max && gearSkillCost(g.id, S.skills[g.id] || 0) <= S.gears);
  $('up-badge').classList.toggle('hidden', !canUp);
  $('daily-badge').classList.toggle('hidden', !(dailyAvailable() || hasClaimableDailyContract()));
  const fb = $('btn-floor'); fb.disabled = bonusFloorCd > 0 || building;
  fb.querySelector('span').textContent = bonusFloorCd > 0 ? `${Math.ceil(bonusFloorCd)}s` : '+1 Floor';
  const rb = $('btn-rebirth'); const g = rebirthGears(S.maxFloorRun); const ac = ascensionCores(S.maxFloorRun);
  rb.disabled = g <= 0 && ac <= 0 && S.gears <= 0 && S.rebirths <= 0;
  rb.querySelector('span').textContent = ac > 0 ? `Ascend +${ac}` : g > 0 ? `Rebirth +${g}` : `Rebirth F${REBIRTH_MIN_FLOOR}`;
  const bb = $('btn-boost');
  bb.querySelector('span').textContent = boostActive() ? '+3m' : '2× Boost';
  bb.disabled = boostActive() && S.boostUntil - Date.now() > 9 * 60000;
  if (viewMode) { const sl = $('view-slider'); if (+sl.max < S.floors) sl.max = S.floors; }
}
function updateTreeHP() {
  const el = $('tree-hp');
  if (!primary || mode !== 'play' || !primary.alive || primary.hp >= primary.maxHp || photoHidden) { el.style.display = 'none'; return; }
  _v.set(primary.slot.x, primary.top + 0.8, primary.slot.z).project(camera);
  if (_v.z > 1) { el.style.display = 'none'; return; }
  el.style.display = 'block';
  el.style.left = ((_v.x * 0.5 + 0.5) * innerWidth) + 'px';
  el.style.top = ((-_v.y * 0.5 + 0.5) * innerHeight) + 'px';
  el.firstElementChild.style.width = Math.max(0, primary.hp / primary.maxHp * 100) + '%';
}

// ---------------- Menus & Tabbed Workshop ----------------
function menuOpened() { SDK.gameplayStop(); input.reset(); }
function menuClosed() { if (mode === 'play') SDK.gameplayStart(); }
function open(title, html, opts = {}) {
  audio.click();
  const wasOpen = modalOpen();
  const body = openModal(title, html, { ...opts, onClose: () => { if (opts.onClose) opts.onClose(); menuClosed(); } });
  if (!wasOpen) menuOpened();
  return body;
}

function upgradeEffect(id, lvl) {
  const s = stats({ ...S, up: { ...S.up, [id]: lvl } });
  switch (id) {
    case 'power': return `${fmt(s.damage)} dmg · ${s.tier.name}`;
    case 'speed': return `${s.swingRate.toFixed(2)} swings/s`;
    case 'cleave': return `${s.cleave} tree${s.cleave > 1 ? 's' : ''}/swing`;
    case 'magnet': return `${s.reach.toFixed(1)} m reach`;
    case 'drones': return `${s.drones} drone${s.drones === 1 ? '' : 's'}`;
    case 'crane': return `${s.buildTime.toFixed(2)}s · ×${s.incomeMult.toFixed(2)}`;
    case 'quality': return `×${fmt(s.valueMult / s.gearMult / s.starMult)} log value`;
    case 'crystal': return `+${(lvl * 1.1).toFixed(1)} Crystal wt`;
    case 'golden': return `${(s.frenzyChance * 100).toFixed(0)}% frenzy`;
  }
  return '';
}
const UP_ICON = { power: 'axe', speed: 'bolt', cleave: 'cleave', magnet: 'magnet', drones: 'drone', crane: 'crane', quality: 'log', crystal: 'crystal', golden: 'golden' };

function openWorkshop(tab = shopTab) {
  shopTab = tab;
  const body = open('Workshop', `
    <div class="modal-tabs">
      <div class="seg" id="shop-tabs">
        <button data-t="upgrades">Upgrades</button>
        <button data-t="gears">Sky Gears</button>
        <button data-t="skins">Skins &amp; Trails</button>
      </div>
      <div id="shop-right" style="display:flex;align-items:center;gap:10px"></div>
    </div>
    <div id="shop-content"></div>`);
  body.querySelectorAll('#shop-tabs button').forEach(b => b.onclick = () => { shopTab = b.dataset.t; audio.click(); renderShop(); });
  renderShop();
}

function renderShop() {
  const sc = $('shop-content'); if (!sc) return;
  document.querySelectorAll('#shop-tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === shopTab));
  const sr = $('shop-right');

  if (shopTab === 'upgrades') {
    sr.innerHTML = `<div class="seg" id="buy-mode"><button data-m="1">1×</button><button data-m="10">10×</button><button data-m="max">Max</button></div><span style="font-weight:900;display:flex;gap:5px;align-items:center">${icon('coin')}<span id="up-coins">${fmt(S.coins)}</span></span>`;
    sr.querySelectorAll('#buy-mode button').forEach(b => b.onclick = () => { buyMode = b.dataset.m === 'max' ? Infinity : +b.dataset.m; audio.click(); refreshUpgrades(); });
    sc.innerHTML = `<div class="up-grid" id="up-grid">${UPGRADES.map(u => `
      <div class="up-card" data-id="${u.id}">
        <div class="top"><div class="uico">${icon(UP_ICON[u.id])}</div><div><h3>${u.name}</h3><div class="lv"></div></div></div>
        <div class="desc">${u.desc}</div>
        <div class="eff"></div>
        <button class="buy" data-id="${u.id}"></button>
      </div>`).join('')}</div>`;
    sc.querySelectorAll('.buy').forEach(b => b.onclick = () => buyUpgrade(b.dataset.id));
    refreshUpgrades();
  } else if (shopTab === 'gears') {
    sr.innerHTML = `<span style="font-weight:900;display:flex;gap:5px;align-items:center">${icon('skygear')} ${S.gears} Gears · Passive ×${ST.gearMult.toFixed(1)}</span>`;
    sc.innerHTML = `<p style="font-size:13px;color:var(--muted)">Spending Sky Gears keeps your passive ×${ST.gearMult.toFixed(1)} multiplier permanently intact! Offline Vault: ${ST.vaultHours}h (${Math.round(ST.vaultYield * 100)}% yield).</p>
      <div class="up-grid">${GEAR_SKILLS.map(g => {
        const lv = S.skills[g.id] || 0, max = lv >= g.max, cost = gearSkillCost(g.id, lv), can = !max && S.gears >= cost;
        return `<div class="up-card ${can ? 'can' : ''}">
          <div class="top"><div class="uico">${icon(g.ic)}</div><div><h3>${g.name}</h3><div class="lv">Rank ${lv} / ${g.max}</div></div></div>
          <div class="desc">${g.desc}</div>
          <button class="buy gear ${max ? 'maxed' : ''}" data-gid="${g.id}" ${can ? '' : 'disabled'}>${max ? 'MAXED' : `${icon('skygear')} ${cost} Gears`}</button>
        </div>`;
      }).join('')}</div>`;
    sc.querySelectorAll('[data-gid]').forEach(b => b.onclick = () => buyGearSkill(b.dataset.gid));
  } else {
    sr.innerHTML = `<span style="font-weight:900;font-size:13px;display:flex;align-items:center;gap:4px">${icon('star')} ${S.blueprintStars || 0} Blueprint Stars</span>`;
    sc.innerHTML = `<div class="up-grid">${SKINS.map(sk => {
      const unlocked = sk.check(S), eq = S.skin === sk.id;
      const hex = '#' + sk.accent.toString(16).padStart(6, '0');
      const hex2 = '#' + sk.blade.toString(16).padStart(6, '0');
      return `<div class="up-card ${eq ? 'equipped' : unlocked ? 'can' : ''}">
        <div class="top"><div class="swatch" style="background:linear-gradient(135deg,${hex2},${hex})"></div><div><h3>${sk.name}</h3><div class="lv">${unlocked ? 'Skin Unlocked' : sk.unlockText}</div></div></div>
        <div class="desc">${sk.desc}</div>
        <button class="buy ${eq ? 'maxed' : ''}" data-sk="${sk.id}" ${unlocked && !eq ? '' : 'disabled'}>${eq ? 'EQUIPPED' : unlocked ? 'EQUIP' : 'LOCKED'}</button>
      </div>`;
    }).join('')}${TRAILS.map(tr => {
      const unlocked = (S.blueprintStars || 0) >= tr.cost, eq = (S.trail || 'none') === tr.id;
      const hex = '#' + tr.color.toString(16).padStart(6, '0');
      return `<div class="up-card ${eq ? 'equipped' : unlocked ? 'can' : ''}">
        <div class="top"><div class="swatch" style="background:radial-gradient(circle,${hex},#222)"></div><div><h3>${tr.name} Trail</h3><div class="lv">${unlocked ? 'Trail Unlocked' : `${tr.cost} Blueprint Stars`}</div></div></div>
        <div class="desc">${tr.desc}</div>
        <button class="buy ${eq ? 'maxed' : ''}" data-tr="${tr.id}" ${unlocked && !eq ? '' : 'disabled'}>${eq ? 'EQUIPPED' : unlocked ? 'EQUIP' : 'LOCKED'}</button>
      </div>`;
    }).join('')}</div>`;
    sc.querySelectorAll('[data-sk]').forEach(b => b.onclick = () => { S.skin = b.dataset.sk; applySkin(); audio.buy(); saveState(S); renderShop(); });
    sc.querySelectorAll('[data-tr]').forEach(b => b.onclick = () => { S.trail = b.dataset.tr; audio.buy(); saveState(S); renderShop(); });
  }
}

function refreshUpgrades() {
  const grid = $('up-grid'); if (!grid) return;
  const uc = $('up-coins'); if (uc) uc.textContent = fmt(S.coins);
  document.querySelectorAll('#buy-mode button').forEach(b => b.classList.toggle('on', (b.dataset.m === 'max' ? Infinity : +b.dataset.m) === buyMode));
  for (const u of UPGRADES) {
    const card = grid.querySelector(`[data-id="${u.id}"]`);
    const lvl = S.up[u.id];
    const maxed = lvl >= u.max;
    let { n, total } = bulkCost(u.id, lvl, buyMode, S.coins);
    if (buyMode === Infinity && n === 0 && !maxed) { n = 1; total = upgradeCost(u.id, lvl); }
    const can = !maxed && n > 0 && total <= S.coins;
    card.classList.toggle('can', can);
    card.querySelector('.lv').textContent = `Lv ${lvl} / ${u.max}`;
    card.querySelector('.eff').textContent = maxed ? upgradeEffect(u.id, lvl) : `${upgradeEffect(u.id, lvl)} → ${upgradeEffect(u.id, Math.min(u.max, lvl + Math.max(1, n)))}`;
    const btn = card.querySelector('.buy');
    btn.disabled = !can; btn.classList.toggle('maxed', maxed);
    const html = maxed ? 'MAXED' : `${icon('coin')} ${fmt(total)} ${n > 1 ? `<small>(+${n})</small>` : ''}`;
    if (btn._h !== html) { btn.innerHTML = html; btn._h = html; }
  }
}
function buyUpgrade(id) {
  const u = UPGRADE_BY_ID[id]; const lvl = S.up[id];
  let { n, total } = bulkCost(id, lvl, buyMode, S.coins);
  if (buyMode === Infinity && n === 0) { n = 1; total = upgradeCost(id, lvl); }
  if (n <= 0 || total > S.coins || lvl >= u.max) { audio.deny(); return; }
  const oldTier = ST.tier.id;
  S.coins -= total; S.up[id] += n;
  refreshStats();
  audio.buy();
  if (ST.tier.id !== oldTier) { toast(`${ST.tier.name} unlocked!`, ST.tier.id === 'chainsaw' ? 'saw' : 'plasma', '#ff8a1a'); audio.whoosh(true, 0.6); }
  if (S.onboard === 2) setOnboard(3);
  checkAchievements();
  refreshUpgrades();
  saveState(S);
}
function buyGearSkill(id) {
  const g = GEAR_SKILL_BY_ID[id]; const lv = S.skills[id] || 0;
  const cost = gearSkillCost(id, lv);
  if (lv >= g.max || S.gears < cost) { audio.deny(); return; }
  S.gears -= cost; S.skills[id] = lv + 1;
  refreshStats();
  audio.buy();
  toast(`${g.name} Rank ${lv + 1} unlocked!`, g.ic, '#6aa8ff');
  saveState(S);
  renderShop();
}

function openSettings() {
  const body = open('Settings', `
    <div class="row">Sound effects <input type="range" id="s-sfx" min="0" max="1" step="0.05" value="${settings.sfx}"></div>
    <div class="row">Ambience (wind) <input type="range" id="s-amb" min="0" max="1" step="0.05" value="${settings.amb}"></div>
    <div class="row">Theme <div class="seg" id="s-theme"><button data-v="light">Light</button><button data-v="dark">Dark</button></div></div>
    <div class="row">Graphics <div class="seg" id="s-q"><button data-v="auto">Auto</button><button data-v="low">Low</button><button data-v="medium">Med</button><button data-v="high">High</button></div></div>
    <div class="row">Camera sensitivity <input type="range" id="s-sens" min="0.3" max="2" step="0.1" value="${settings.sens}"></div>
    <div class="row">Screen shake <div class="seg" id="s-shake"><button data-v="1">On</button><button data-v="0">Off</button></div></div>
    <div class="row">Tutorial hints <div class="seg" id="s-hints"><button data-v="1">On</button><button data-v="0">Off</button></div></div>
    <p class="justify" style="margin-top:10px;color:var(--muted);font-size:12.5px">Save status: Auto-Save Active (${SDK.sdkEnv() === 'disabled' ? 'Local Storage' : 'CrazyGames Cloud Sync'}). Controls: WASD/Arrows, drag orbit, scroll zoom, click to move, Space = Overdrive Spin, U = Workshop, V = Tower View.</p>
    <button class="big-btn danger" id="s-reset">Reset all progress</button>`);
  const seg = (id, val, fn) => {
    const el = body.querySelector(id);
    const sync = () => el.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(val())));
    el.querySelectorAll('button').forEach(b => b.onclick = () => { fn(b.dataset.v); audio.click(); sync(); saveSettings(settings); });
    sync();
  };
  body.querySelector('#s-sfx').oninput = e => { settings.sfx = +e.target.value; audio.sfxVol = settings.sfx; audio.applyVolumes(); saveSettings(settings); };
  body.querySelector('#s-sfx').onchange = () => audio.chop(1, 0);
  body.querySelector('#s-amb').oninput = e => { settings.amb = +e.target.value; audio.ambVol = settings.amb; audio.applyVolumes(); saveSettings(settings); };
  body.querySelector('#s-sens').oninput = e => { settings.sens = +e.target.value; input.sensitivity = settings.sens; saveSettings(settings); };
  seg('#s-theme', () => settings.theme, v => { settings.theme = v; document.body.className = v === 'dark' ? 'theme-dark' : 'theme-light'; });
  seg('#s-q', () => settings.quality, v => { settings.quality = v; applyQuality(); });
  seg('#s-shake', () => settings.shake ? '1' : '0', v => { settings.shake = v === '1'; });
  seg('#s-hints', () => settings.hints ? '1' : '0', v => { settings.hints = v === '1'; setOnboard(S.onboard); });
  body.querySelector('#s-reset').onclick = () => {
    const b = open('Reset progress?', `<p class="justify">This permanently deletes your tower, upgrades, Sky Gears, Starlight Cores and achievements. This cannot be undone.</p>
      <div class="btn-row"><button class="big-btn grey" id="r-no">Cancel</button><button class="big-btn danger" id="r-yes">Delete</button></div>`, { small: true });
    b.querySelector('#r-no').onclick = () => closeModal();
    b.querySelector('#r-yes').onclick = () => { wipeState(); resetting = true; location.reload(); };
  };
}
function applyQuality() {
  Q = qualityProfile();
  renderer.setPixelRatio(Q.pr); renderer.setSize(innerWidth, innerHeight);
  if (renderer.shadowMap.enabled !== Q.shadows) {
    renderer.shadowMap.enabled = Q.shadows; world.sun.castShadow = Q.shadows;
    scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); });
  }
  if (world.sun.shadow.map && world.sun.shadow.mapSize.x !== Q.shadowSize) { world.sun.shadow.mapSize.set(Q.shadowSize, Q.shadowSize); world.sun.shadow.map.dispose(); world.sun.shadow.map = null; }
}

function openAbout() {
  const body = open('About', `
    <div class="big-num" style="font-size:21px">${icon('tower')} Chop &amp; Build the Sky Tower 3D</div>
    <p>Pilot a floating mechanical tool across a vibrant blocky island of four biomes and four buildable island machines. Carve voxel bites out of chunky trees, collect Golden Gear Orbs for Sawmill Overclock, chain combos, unleash 360° Overdrive Spins, and climb past 4 colossal Sky Landmarks up to the Orbital Space Station at Floor 100!</p>
    <p>Complete rotating Daily Contracts for Blueprint Stars, unlock tool skins and trail VFX, expand your Offline Clockwork Vault, and ascend with Sky Gears &amp; Starlight Cores. All sound effects are procedurally synthesized foley with zero music.</p>
    <p style="color:var(--muted);font-size:12.5px">Version 3.0 · Built with Three.js &amp; CrazyGames SDK v3 · Auto-Save + Cloud Sync.</p>
    <div class="btn-row"><button class="big-btn" id="a-rate">${icon('star')} Rate</button><button class="big-btn sky" id="a-share">${icon('share')} Share</button></div>`);
  body.querySelector('#a-rate').onclick = () => toast('Thank you! Rate us with the thumbs-up below the game window.', 'star');
  body.querySelector('#a-share').onclick = async () => {
    let link = SDK.inviteLink({ floor: String(S.bestFloor) });
    try { if (link && link.then) link = await link; } catch (e) { link = null; }
    if (link && navigator.clipboard) { try { await navigator.clipboard.writeText(link); toast('Invite link copied — share it with friends!', 'share'); return; } catch (e) {} }
    toast(`I built a ${S.bestFloor}-floor Sky Tower in Chop & Build 3D!`, 'share');
  };
}

function openAchievements() {
  const done = ACHIEVEMENTS.filter(a => S.achievements[a.id]).length;
  open(`Achievements ${done}/${ACHIEVEMENTS.length}`, `<div class="ach-list">${ACHIEVEMENTS.map(a => `
    <div class="ach ${S.achievements[a.id] ? 'done' : ''}">${icon(a.ic)}<div><b>${a.name}</b><small>${a.desc}</small></div></div>`).join('')}</div>`);
}

// ---------------- Daily Rewards + 3 Rotating Daily Contracts ----------------
function dailyAvailable() { return S.daily.last !== dayKey(); }
function dailyReward(day) { return Math.max(100 * day, incomeNow() * 90 * day + floorCost(S.floors + 1) * 0.5 * day); }

function openDaily(tab = hasClaimableDailyContract() && !dailyAvailable() ? 'contracts' : 'streak') {
  dailyTab = tab;
  const body = open('Daily Rewards & Contracts', `
    <div class="modal-tabs">
      <div class="seg" id="daily-tabs">
        <button data-t="streak">7-Day Streak</button>
        <button data-t="contracts">Daily Contracts</button>
      </div>
      <span style="font-weight:900;font-size:13px;display:flex;align-items:center;gap:4px">${icon('star')} ${S.blueprintStars || 0} Stars</span>
    </div>
    <div id="daily-content"></div>`);
  body.querySelectorAll('#daily-tabs button').forEach(b => b.onclick = () => { dailyTab = b.dataset.t; audio.click(); renderDaily(); });
  renderDaily();
}
function renderDaily() {
  const dc = $('daily-content'); if (!dc) return;
  document.querySelectorAll('#daily-tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === dailyTab));
  if (dailyTab === 'streak') {
    const y = new Date(); y.setDate(y.getDate() - 1);
    const avail = dailyAvailable();
    const nextStreak = avail ? (S.daily.last === dayKey(y) ? S.daily.streak + 1 : 1) : S.daily.streak;
    const dayIdx = ((nextStreak - 1) % 7) + 1;
    dc.innerHTML = `<p class="justify">Return each day to grow your streak. Day 7 also awards a free 5-minute 2× Boost! Your Offline Clockwork Vault stores up to ${ST.vaultHours}h of passive tower coins.</p>
      <div class="daily-grid">${[1, 2, 3, 4, 5, 6, 7].map(d => `<div class="day ${d < dayIdx || (!avail && d === dayIdx) ? 'got' : ''} ${avail && d === dayIdx ? 'today' : ''}">Day ${d}${icon(d === 7 ? 'gift' : 'coin')}${fmt(dailyReward(d))}</div>`).join('')}</div>
      <button class="big-btn" id="d-claim" ${avail ? '' : 'disabled'}>${avail ? `Claim Day ${dayIdx}` : 'Come back tomorrow!'}</button>`;
    dc.querySelector('#d-claim').onclick = () => {
      if (!dailyAvailable()) return;
      const r = dailyReward(dayIdx);
      S.coins += r; S.totalCoins += r; S.daily = { last: dayKey(), streak: nextStreak };
      if (dayIdx === 7) S.boostUntil = Math.max(Date.now(), S.boostUntil) + 5 * 60000;
      audio.buy(); toast(`Daily reward: +${fmt(r)} coins`, 'gift', '#3cc35a');
      checkAchievements(); saveState(S); renderDaily();
    };
  } else {
    const list = ensureDailyContracts(S, dayKey());
    const coinRew = Math.ceil(Math.max(150, incomeNow() * 95));
    dc.innerHTML = `<p class="justify">Complete today's 3 rotating contracts to earn bonus coins and <b>Blueprint Stars</b> — spend stars in Workshop → Skins &amp; Trails for permanent Trail VFX!</p>
      <div class="up-grid">${list.map((c, i) => {
        const p = S.dailyContracts.prog[i] || 0, cl = S.dailyContracts.claimed[i], done = p >= c.goal;
        return `<div class="up-card ${done && !cl ? 'can' : ''}">
          <div class="top"><div class="uico">${icon(c.ic)}</div><div><h3>${c.text}</h3><div class="lv">${p} / ${c.goal}</div></div></div>
          <div class="eff">+${fmt(coinRew)} coins · +1 Blueprint Star</div>
          <button class="buy ${cl ? 'maxed' : ''}" data-ci="${i}" ${done && !cl ? '' : 'disabled'}>${cl ? 'CLAIMED' : done ? 'CLAIM!' : `${Math.round(p / c.goal * 100)}%`}</button>
        </div>`;
      }).join('')}</div>`;
    dc.querySelectorAll('[data-ci]').forEach(b => b.onclick = () => {
      const idx = +b.dataset.ci;
      if (S.dailyContracts.claimed[idx] || (S.dailyContracts.prog[idx] || 0) < list[idx].goal) return;
      S.dailyContracts.claimed[idx] = true;
      S.coins += coinRew; S.totalCoins += coinRew;
      S.blueprintStars = (S.blueprintStars || 0) + 1;
      audio.buy(); toast(`Daily Contract claimed! +${fmt(coinRew)} coins & +1 Blueprint Star!`, 'star', '#3cc35a');
      saveState(S); renderDaily();
    });
  }
}

// ---------------- Ads, Rebirth & Orbital Ascension ----------------
async function adBoost() {
  if (!(await SDK.requestAd('rewarded'))) { toast('Ad unavailable right now — try again soon.', 'tv'); return; }
  S.boostUntil = Math.max(Date.now(), S.boostUntil) + 3 * 60000;
  audio.whoosh(true, 0.7); toast('2× Chop & Coin Boost active for 3 minutes!', 'bolt', '#a45cff'); saveState(S);
}
async function adFloor() {
  if (building || bonusFloorCd > 0) return;
  if (!(await SDK.requestAd('rewarded'))) { toast('Ad unavailable right now — try again soon.', 'tv'); return; }
  bonusFloorCd = 90; completeFloor(); toast('Bonus floor constructed!', 'tower', '#a45cff');
}
function openRebirth() {
  const g = rebirthGears(S.maxFloorRun);
  const ac = ascensionCores(S.maxFloorRun);
  if (g <= 0 && ac <= 0) {
    if (S.gears > 0 || S.rebirths > 0) { openWorkshop('gears'); return; }
    toast(`Reach Floor ${REBIRTH_MIN_FLOOR} to unlock Sky Rebirth.`, 'skygear'); return;
  }
  const nextTotal = Math.max(S.totalGears || 0, S.gears) + g;
  const ascHtml = ac > 0 ? `<button class="big-btn ad" id="rb-asc">${icon('star')} Orbital Ascension (+${ac} Starlight Core → ×${Math.pow(2.5, (S.starCores || 0) + ac).toFixed(1)}!)</button>` : '';
  const body = open('Sky Rebirth & Ascension', `
    <div class="big-num">${icon('skygear')} +${g} Sky Gears</div>
    <p class="justify">Trade your ${S.floors}-floor tower for permanent Sky Gears! Every earned gear boosts all income by +20%, and spending gears in the Sky Gear Shop never lowers that multiplier.</p>
    <p class="center" style="font-weight:900">Gear Multiplier: ×${ST.gearMult.toFixed(1)} → ×${(1 + 0.2 * nextTotal).toFixed(1)}</p>
    <p class="center" style="color:var(--muted);font-size:12.5px">Run Time: ${fmtTime(S.runTime)} · Best F25: ${fmtTime(S.bestTime25)} · Best F100: ${fmtTime(S.bestTime100)}</p>
    ${ascHtml}
    <div class="btn-row"><button class="big-btn grey" id="rb-shop">Gear Shop</button><button class="big-btn sky" id="rb-yes">${icon('cloud')} Rebirth!</button></div>`, { small: true });
  body.querySelector('#rb-shop').onclick = () => openWorkshop('gears');
  body.querySelector('#rb-yes').onclick = async () => { closeModal(); await SDK.requestAd('midgame'); doRebirth(); };
  const ab = body.querySelector('#rb-asc');
  if (ab) ab.onclick = async () => { closeModal(); await SDK.requestAd('midgame'); doAscension(); };
}

function openPause() {
  const ne = nextEra(S.floors), nt = nextTreeUnlock(S.floors);
  const eraPct = ne ? Math.min(100, Math.round((S.floors / ne.from) * 100)) : 100;
  const treePct = nt ? Math.min(100, Math.round((S.floors / nt.unlock) * 100)) : 100;
  const body = open('Tower Overview', `
    <div class="big-num" style="font-size:20px">${icon('tower')} Floor ${S.floors} · ${fmt(incomeNow())} coins/s</div>
    <p class="center" style="color:var(--muted);font-size:12.5px">Best Floor ${S.bestFloor} · Run ${fmtTime(S.runTime)} · Best F25: ${fmtTime(S.bestTime25)} · Best F100: ${fmtTime(S.bestTime100)}</p>
    <div class="mile-box">
      <div class="mile-row"><span>Next Era: ${ne ? ne.name : 'Orbital Complete!'}</span><span>${ne ? `F${S.floors}/${ne.from}` : 'MAX'}</span></div>
      <div class="mile-bar"><i style="width:${eraPct}%"></i></div>
      <div class="mile-row"><span>Next Tree: ${nt ? nt.name : 'All Trees Unlocked!'}</span><span>${nt ? `F${S.floors}/${nt.unlock}` : 'MAX'}</span></div>
      <div class="mile-bar"><i style="width:${treePct}%"></i></div>
      <div class="mile-row"><span>Offline Clockwork Vault</span><span>${ST.vaultHours}h cap (${Math.round(ST.vaultYield * 100)}% yield)</span></div>
    </div>
    <button class="big-btn" id="p-resume">${icon('play')} Resume</button>
    <div class="btn-row"><button class="big-btn grey" id="p-set">Settings</button><button class="big-btn grey" id="p-ach">Achievements</button><button class="big-btn grey" id="p-about">About</button></div>`, { small: true });
  body.querySelector('#p-resume').onclick = () => closeModal();
  body.querySelector('#p-set').onclick = () => openSettings();
  body.querySelector('#p-ach').onclick = () => openAchievements();
  body.querySelector('#p-about').onclick = () => openAbout();
}

// ---------------- Offline Clockwork Vault ----------------
let offlinePending = 0, offlineSecs = 0;
function computeOffline() {
  if (!returning) return;
  const cap = ST.vaultHours * 3600;
  const secs = Math.min(cap, Math.max(0, (Date.now() - S.lastSave) / 1000));
  if (secs > 60) offlinePending = Math.floor(towerIncome(S.floors, ST.incomeMult) * secs * ST.vaultYield);
  offlineSecs = secs;
}
computeOffline();
function showOffline(after) {
  const amt = offlinePending; offlinePending = 0;
  const h = Math.floor(offlineSecs / 3600), m = Math.floor((offlineSecs % 3600) / 60);
  const body = open('Offline Clockwork Vault', `
    <p class="justify">While you were away for ${h ? h + 'h ' : ''}${m}m (Vault cap: ${ST.vaultHours}h), your Sky Tower stored passive coins for you!</p>
    <div class="big-num">${icon('coin')} ${fmt(amt)}</div>
    <button class="big-btn ad" id="o-2x">${icon('tv')} Collect 2× (${fmt(amt * 2)})</button>
    <button class="big-btn grey" id="o-1x">Collect</button>`, { small: true, onClose: () => { if (!claimed) give(1); after && after(); } });
  let claimed = false;
  const give = (k) => { if (claimed) return; claimed = true; S.coins += amt * k; S.totalCoins += amt * k; audio.buy(); toast(`+${fmt(amt * k)} offline coins`, 'coin', '#3cc35a'); saveState(S); };
  body.querySelector('#o-1x').onclick = () => { give(1); closeModal(); };
  body.querySelector('#o-2x').onclick = async () => { const ok = await SDK.requestAd('rewarded'); give(ok ? 2 : 1); closeModal(); };
}

// ---------------- Buttons & Shortcuts ----------------
$('btn-upgrades').onclick = () => openWorkshop('upgrades');
$('btn-overdrive').onclick = () => triggerOverdrive();
$('btn-view').onclick = () => { audio.click(); toggleView(); };
$('view-slider').oninput = e => { viewTargetFloor = +e.target.value; $('view-floor-lbl').textContent = 'F' + viewTargetFloor; };
$('btn-photo').onclick = () => { audio.click(); setPhotoMode(true); };
$('btn-unhide').onclick = () => { audio.click(); setPhotoMode(false); };
$('btn-boost').onclick = () => { audio.click(); adBoost(); };
$('btn-floor').onclick = () => { audio.click(); adFloor(); };
$('btn-rebirth').onclick = openRebirth;
$('btn-settings').onclick = openSettings;
$('btn-pause').onclick = openPause;
$('btn-ach').onclick = openAchievements;
$('btn-daily').onclick = () => openDaily();
$('modal-close').onclick = () => { audio.click(); closeModal(); };
$('modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal') closeModal(); });
$('rush-pill').onclick = () => { if (rush.state === 'offer') acceptTimberRush(); };
$('quest-pill').onclick = () => {
  const q = currentQuest(S);
  if (!q.done) { audio.click(); return; }
  S.coins += q.reward; S.totalCoins += q.reward; S.questIdx = (S.questIdx || 0) + 1;
  audio.buy(); pulse('coins');
  toast(`Mission complete! +${fmt(q.reward)} coins`, q.ic, '#3cc35a');
  saveState(S);
};
document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => {
  audio.init();
  ({ settings: openSettings, about: openAbout, achievements: openAchievements })[b.dataset.open]();
});
input.onKey = (k) => {
  if (mode !== 'play') { if (mode === 'title' && (k === 'enter' || k === ' ') && !modalOpen()) startPlay(); return; }
  if (k === 'escape') { if (photoHidden) setPhotoMode(false); else modalOpen() ? closeModal() : openPause(); }
  else if (modalOpen()) return;
  else if (k === ' ') triggerOverdrive();
  else if (k === 'p') openPause();
  else if (k === 'u') openWorkshop('upgrades');
  else if (k === 'v') toggleView();
};

function startPlay() {
  if (mode === 'play') return;
  audio.init();
  audio.whoosh(true, 0.5);
  mode = 'play';
  $('title').classList.add('hidden');
  $('hud').classList.remove('hidden');
  cam.yaw = 0; cam.pitch = 0.48; cam.dist = 15;
  SDK.gameplayStart();
  canvas.focus();
  setOnboard(S.onboard);
  const afterOffline = () => { if (returning && dailyAvailable()) setTimeout(() => { if (!modalOpen()) openDaily('streak'); }, 400); };
  if (offlinePending > 0) setTimeout(() => showOffline(afterOffline), 350);
  else afterOffline();
}
$('btn-play').onclick = startPlay;

// ---------------- Ultra-Fast Boot ----------------
async function boot() {
  SDK.loadingStart();
  setLoad(0.85, 'Connecting…');
  renderer.compile(scene, camera);
  await SDK.initSDK();
  const cloud = syncFromCloud(S);
  if (cloud) {
    S = cloud; returning = true;
    refreshStats(); tower.setFloors(S.floors); tower.setAscended(S.starCores > 0); world.syncBiomes(S.floors); applySkin();
    computeOffline();
  }
  setLoad(1, 'Ready!');
  await new Promise(r => setTimeout(r, 150));
  $('splash-game').classList.add('hidden');
  $('title').classList.remove('hidden');
  $('title-stats').textContent = returning ? `Best Floor: ${S.bestFloor}${S.totalGears ? ` · Sky Gears: ${S.gears}` : ''}${S.starCores ? ` · Starlight Cores: ${S.starCores}` : ''}` : '';
  mode = 'title';
  SDK.loadingStop();
}

// ---------------- Visibility / save ----------------
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); if (!resetting) saveState(S); if (audio.ctx) audio.ctx.suspend(); }
  else {
    if (audio.ctx && !audio.adMuted) audio.ctx.resume();
    const secs = (Date.now() - hiddenAt) / 1000;
    if (hiddenAt && secs > 30 && mode === 'play') {
      const amt = towerIncome(S.floors, ST.incomeMult) * Math.min(secs, ST.vaultHours * 3600) * ST.vaultYield;
      S.coins += amt; S.totalCoins += amt; toast(`Offline Vault collected +${fmt(amt)} coins`, 'coin');
    }
    hiddenAt = 0; lastFrame = performance.now();
  }
});
window.addEventListener('pagehide', () => { if (!resetting) saveState(S); });
setInterval(() => { if (mode === 'play' && !resetting) saveState(S); }, 10000);

window.addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 68 : 55;
  camera.updateProjectionMatrix();
});
window.dispatchEvent(new Event('resize'));

// ---------------- Main loop (locked ~60 FPS) ----------------
let lastFrame = performance.now(), simTime = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (adFreeze) { lastFrame = now; return; }
  const elapsed = now - lastFrame;
  if (elapsed < 15.2) return;
  lastFrame = now;
  const rawDt = Math.min(0.05, elapsed / 1000);
  if (hitStop > 0) { hitStop -= rawDt; renderer.render(scene, camera); return; }
  const dt = rawDt;
  simTime += dt;
  const playing = mode === 'play';
  const canMove = playing && !modalOpen();

  handleTaps();
  if (playing) {
    S.playTime += dt; S.runTime = (S.runTime || 0) + dt;
    updatePlayer(dt, canMove);
    if (canMove || modalOpen()) updateChopping(dt);
    const inc = incomeNow() * dt;
    S.coins += inc; S.totalCoins += inc;

    // Active Island Machines & Landmarks periodic effects
    if (S.floors >= 10) {
      windBankT -= dt;
      if (windBankT <= 0) {
        windBankT = 20;
        const burst = Math.ceil(Math.max(30, incomeNow() * 12));
        S.coins += burst; S.totalCoins += burst;
        floaters.spawn('+' + fmt(burst), _v.set(10.6, 8.2, 6.2), 'gold', 1.2);
      }
    }
    if (S.floors >= 15) {
      dockDropT -= dt;
      if (dockDropT <= 0) {
        dockDropT = 25;
        const drop = Math.ceil(Math.max(50, incomeNow() * 16));
        S.coins += drop; S.totalCoins += drop;
        floaters.spawn('DOCK +' + fmt(drop), _v.set(11.5, 25, 0), 'gold', 1.2);
      }
    }
    if (S.floors >= 30 && odT <= 0) odCharge = Math.min(100, odCharge + dt * 3.0);

    // Construction (Overclock doubles build speed!)
    if (!building) {
      const cost = floorCost(S.floors + 1);
      if (S.wood >= cost) { S.wood -= cost; building = true; buildT = 0; ratchetT = 0; audio.ratchet(6); }
    } else {
      buildT += dt * overclockMult(); ratchetT -= dt;
      if (ratchetT <= 0) { ratchetT = 0.32; audio.ratchet(4); }
      if (buildT >= ST.buildTime) { building = false; completeFloor(); }
    }
    if (comboT > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }
    if (overclockT > 0) overclockT -= dt;
    if (odT > 0) {
      odT -= dt;
      if (Math.random() < 0.5) sparks.spawn(_v.set(tool.pos.x + (Math.random() - 0.5) * 3, 1.0, tool.pos.z + (Math.random() - 0.5) * 3), new THREE.Vector3(0, 2.5, 0), 0xffd84a, 0.8, 0.45, { floor: -99, grav: 0 });
      if (odT <= 0) tool.overdrive = false;
    }
    if (frenzyT > 0) {
      frenzyT -= dt;
      if (Math.random() < 0.4) sparks.spawn(_v.set(tool.pos.x + (Math.random() - 0.5) * 2, 1 + Math.random() * 1.5, tool.pos.z + (Math.random() - 0.5) * 2), new THREE.Vector3(0, 2, 0), 0xffd84a, 0.7, 0.6, { floor: -99, grav: 0 });
      if (frenzyT <= 0) tool.frenzy = false;
    }

    // Timber Rush scheduler
    if (rush.state === 'idle') {
      rush.cd -= dt;
      if (rush.cd <= 0 && S.floors >= 3) offerTimberRush();
    } else {
      rush.timer -= dt;
      if (rush.timer <= 0) {
        if (rush.state === 'active') toast('Timber Rush ended — try again next time!', 'bolt');
        rush = { state: 'idle', cd: 105, goal: 10, cur: 0, timer: 0 };
      }
    }

    // Mini-event scheduler & Gear Orbs
    eventCd -= dt * ST.eventRateMult;
    if (eventCd <= 0) { eventCd = 75 + Math.random() * 40; spawnMiniEvent(); }
    skyCrate.update(dt, p => { audio.crash(0.5); for (let i = 0; i < 10; i++) dust.spawn(p, new THREE.Vector3((Math.random() - 0.5) * 4, 1.5, (Math.random() - 0.5) * 4), 0xffffff, 0.7, 0.7, { drag: 2, floor: -99 }); });
    gearOrbs.update(dt, simTime, tool.pos, p => collectOrb(p));

    if (bonusFloorCd > 0) bonusFloorCd -= dt;
    if (hintTimer > 0) { hintTimer -= dt; if (hintTimer <= 0 && S.onboard === 3) setOnboard(4); }

    if (drones.list.length) {
      const ddmg = ST.damage * 0.5 * (boostActive() ? 2 : 1);
      drones.update(dt, simTime, d => {
        let best = null, bd = Infinity;
        for (const t of trees) {
          if (!t.alive || t === primary) continue;
          if (drones.list.some(o => o !== d && o.target === t)) continue;
          const dd = t.group.position.distanceToSquared(d.g.position);
          if (dd < bd) { bd = dd; best = t; }
        }
        return best;
      }, (d, t) => hitTree(t, ddmg, d.g.position, false));
    }
  } else if (drones.list.length) {
    drones.update(dt, simTime, () => null, () => {});
  }

  for (const t of trees) t.update(dt, treeCallbacks, ST.regrowthMult);
  tool.update(dt, primary && playing ? primary.group.position : null, playing && tool.cutting);
  const ghostFrac = building ? buildT / ST.buildTime : S.wood / floorCost(S.floors + 1);
  tower.update(dt, ghostFrac, building);
  logs.update(dt, tower.hookPos, (v, at) => deliverLog(v, at));
  chips.update(dt); leafP.update(dt); dust.update(dt); sparks.update(dt);
  updateCamera(dt);
  world.update(dt, camera.position.y, tool.pos);
  floaters.update(dt);
  updateTreeHP();
  if (playing && now - lastHudUpdate > 100) {
    lastHudUpdate = now; updateHUD();
    if (modalOpen() && shopTab === 'upgrades') refreshUpgrades();
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
boot();

window.__cbst = {
  get S() { return S; },
  stats: () => ST,
  triggerEvent: () => spawnMiniEvent(),
  triggerRush: () => offerTimberRush(),
  fillOD: () => { odCharge = 100; }
};
