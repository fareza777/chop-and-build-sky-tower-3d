// Chop & Build the Sky Tower 3D — main game loop & systems.
import './style.css';
import * as THREE from 'three';
import {
  TREE_TYPES, UPGRADES, UPGRADE_BY_ID, upgradeCost, bulkCost, stats, floorCost, towerIncome, floorValueMult,
  pickTreeType, rebirthGears, REBIRTH_MIN_FLOOR, floorStyle, fmt, freshState, toolTier
} from './economy.js';
import { createWorld, ISLAND_R } from './world.js';
import { Tree, makeSlots } from './trees.js';
import { createTower, STYLE_NAMES, FLOOR_H } from './tower.js';
import { Pool, LogFlights } from './particles.js';
import { createTool, createDrones } from './tool.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import * as SDK from './sdk.js';
import { loadState, saveState, wipeState, loadSettings, saveSettings } from './save.js';
import { ICONS, icon, hydrateIcons, toast, createFloaters, openModal, closeModal, modalOpen, ACHIEVEMENTS } from './ui.js';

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
const returning = loaded.existed;
let ST = stats(S);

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
setLoad(0.15, 'Planting the grove…');

const world = createWorld(scene, Q);
const tower = createTower(scene);
tower.setFloors(S.floors);
const slots = makeSlots();
const trees = slots.map((s, i) => new Tree(scene, s, i));
const pickables = [];
for (const t of trees) { pickables.push(...t.segs, t.leaves); }
const tool = createTool(scene);
tool.pos.set(1.2, 0, 16.0);
tool.setTier(ST.tier.id);
const drones = createDrones(scene);
drones.setCount(S.up.drones);

const chips = new Pool(scene, new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshLambertMaterial(), 420);
const leafP = new Pool(scene, new THREE.BoxGeometry(0.32, 0.06, 0.32), new THREE.MeshLambertMaterial(), 220, { gravity: -3 });
const dust = new Pool(scene, new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false }), 200, { gravity: 1.2 });
const sparks = new Pool(scene, new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial(), 260, { gravity: -5 });
const logs = new LogFlights(scene, 160);
const floaters = createFloaters(camera);
const input = createInput(canvas, $('joy'), $('knob'));
input.sensitivity = settings.sens;
const audio = createAudio();
audio.sfxVol = settings.sfx; audio.ambVol = settings.amb;
setLoad(0.55, 'Oiling the clockwork…');

// initial tree spawn
for (const t of trees) {
  if (t.slot.starter && S.totalTrees === 0) t.spawn('oak', 0.67, true);
  else t.spawn(pickTreeType(S.floors, S.up), 1, true);
}

// ---------------- Runtime vars ----------------
let mode = 'splash'; // splash | title | play
let adFreeze = false;
let building = false, buildT = 0, ratchetT = 0;
let swingCd = 0, pendingHit = null;
let frenzyT = 0;
let moveTarget = null; // {tree} or {point}
let viewMode = false, viewY = 2;
let shake = 0;
let bonusFloorCd = 0;
let buyMode = 1;
let hintTimer = 0;
let lastHudUpdate = 0;
let primary = null;
let titleSpin = 0;
let hiddenAt = 0;
const cam = { yaw: 0.28, pitch: 0.42, dist: 21, focus: new THREE.Vector3(0, 2.5, 9), shakeOff: new THREE.Vector3() };
const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();

const boostActive = () => Date.now() < S.boostUntil;
const valueNow = () => ST.valueMult * floorValueMult(S.floors) * (frenzyT > 0 ? 3 : 1) * (boostActive() ? 2 : 1);
const incomeNow = () => towerIncome(S.floors, ST.incomeMult) * (boostActive() ? 2 : 1);
function refreshStats() { ST = stats(S); tool.setReach(ST.reach); }
refreshStats();

// ---------------- SDK ad hooks: freeze + mute ----------------
SDK.onAdState(() => { adFreeze = true; audio.setAdMute(true); input.reset(); }, () => { adFreeze = false; audio.setAdMute(false); lastFrame = performance.now(); });
SDK.onMuteSetting(m => { audio.sdkMuted = m; audio.applyVolumes(); });

// ---------------- Chopping ----------------
function treesInReach() {
  const out = [];
  for (const t of trees) {
    if (!t.alive || t.state === 'growing' && t.body.scale.x < 0.6) continue;
    const d = Math.hypot(t.slot.x - tool.pos.x, t.slot.z - tool.pos.z) - t.radius;
    if (d <= ST.reach) out.push({ t, d });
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
  // chips fly away from the hitter
  _v.set(tree.slot.x - from.x, 0, tree.slot.z - from.z).normalize();
  const n = byPlayer ? 6 : 3;
  for (let i = 0; i < n; i++) {
    _v2.set(tree.slot.x - _v.x * tree.w * 0.5, 0.5 + Math.random() * 0.7, tree.slot.z - _v.z * tree.w * 0.5);
    const vel = new THREE.Vector3(-_v.x * (2 + Math.random() * 4) + (Math.random() - 0.5) * 4, 3 + Math.random() * 5, -_v.z * (2 + Math.random() * 4) + (Math.random() - 0.5) * 4);
    chips.spawn(_v2, vel, Math.random() < 0.5 ? T.trunk : (T.id === 'birch' ? 0xfff6dc : 0xf1c98a), 0.6 + Math.random() * 0.8, 1.2 + Math.random() * 0.6);
  }
  if (Math.random() < 0.6) {
    _v2.set(tree.slot.x + (Math.random() - 0.5) * 2, tree.trunkH + 1 + Math.random() * 1.5, tree.slot.z + (Math.random() - 0.5) * 2);
    leafP.spawn(_v2, new THREE.Vector3((Math.random() - 0.5) * 2, 0.5, (Math.random() - 0.5) * 2), T.leaf[Math.floor(Math.random() * 3)], 1, 2.2, { drag: 1.5, floor: 0.04 });
  }
  if (byPlayer) {
    S.chops++;
    const tier = ST.tier.id;
    if (tier === 'axe') audio.chop(1); else if (tier === 'chainsaw') { audio.chainsaw(); audio.chop(0.4); } else { audio.plasma(); audio.chop(0.3); }
    if (Math.random() < 0.5) floaters.spawn('-' + fmt(dmg), _v2.set(tree.slot.x, tree.trunkH * 0.6 + 0.5, tree.slot.z), 'dmg', 0.7);
    if (settings.shake) shake = Math.max(shake, 0.06);
  } else {
    audio.chop(0.35);
  }
  if (fell) { audio.creak(); if (tree === primary) primary = null; }
}

const treeCallbacks = {
  impact(tree) {
    const big = tree.T.height / 5;
    audio.crash(Math.min(1.2, 0.6 + big * 0.4));
    if (settings.shake) shake = Math.max(shake, 0.18 + big * 0.1 - Math.min(0.15, tool.pos.distanceTo(tree.group.position) * 0.006));
    for (let i = 0; i < 14; i++) {
      const d = 0.5 + Math.random() * tree.top;
      _v.set(tree.slot.x + tree.fallDir.x * d + (Math.random() - 0.5), 0.3, tree.slot.z + tree.fallDir.z * d + (Math.random() - 0.5));
      dust.spawn(_v, new THREE.Vector3((Math.random() - 0.5) * 3, 1 + Math.random() * 1.5, (Math.random() - 0.5) * 3), 0xf3ead8, 0.7 + Math.random() * 0.8, 0.9, { drag: 2.5, floor: -99 });
    }
    for (let i = 0; i < 8; i++) {
      _v.set(tree.slot.x + tree.fallDir.x * tree.top * 0.7, 1.2, tree.slot.z + tree.fallDir.z * tree.top * 0.7);
      leafP.spawn(_v, new THREE.Vector3((Math.random() - 0.5) * 6, 2 + Math.random() * 3, (Math.random() - 0.5) * 6), tree.T.leaf[i % 3], 1, 2, { drag: 1.2, floor: 0.04 });
    }
  },
  broken(tree) {
    const T = tree.T;
    const v = T.value * valueNow();
    const pts = tree.logPoints(T.logs);
    pts.forEach((p, i) => { if (!logs.launch(p, T.trunk, v, i * 0.07)) deliverLog(v, null); });
    for (let i = 0; i < 6; i++) sparks.spawn(_v.set(tree.slot.x, 1, tree.slot.z), new THREE.Vector3((Math.random() - 0.5) * 6, 4 + Math.random() * 4, (Math.random() - 0.5) * 6), 0xffd84a, 1, 0.8);
    floaters.spawn('+' + fmt(v * T.logs), _v.set(tree.slot.x, tree.top * 0.4 + 1, tree.slot.z), 'gold', 1.2);
    S.totalTrees++; S.treesByType[T.id] = (S.treesByType[T.id] || 0) + 1;
    if (T.id === 'crystal' || T.id === 'golden') audio.sparkle();
    if (frenzyT <= 0 && Math.random() < ST.frenzyChance) startFrenzy();
    if (S.onboard === 0) setOnboard(1);
    checkAchievements();
  },
  respawn(tree) {
    tree.spawn(pickTreeType(S.floors, S.up));
    for (let i = 0; i < 5; i++) leafP.spawn(_v.set(tree.slot.x, 0.5, tree.slot.z), new THREE.Vector3((Math.random() - 0.5) * 3, 3, (Math.random() - 0.5) * 3), tree.T.leaf[i % 3], 0.8, 1.2, { drag: 1, floor: 0.04 });
  }
};

function startFrenzy() {
  frenzyT = 12; S.frenzies++; tool.frenzy = true;
  audio.whoosh(true, 0.8); audio.sparkle();
  toast('GOLDEN TIMBER FRENZY! 2× speed, 3× value', 'bolt', '#ffb81f');
}

let tokAcc = 0, tokT = 0;
function deliverLog(v, at) {
  S.wood += v; S.coins += v; S.totalCoins += v; S.totalLogs++;
  tokAcc += v;
  if (at) {
    audio.tok();
    if (Math.random() < 0.5) sparks.spawn(at, new THREE.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 2, (Math.random() - 0.5) * 3), 0xffcf3a, 0.8, 0.6, { floor: -99 });
  }
}

// ---------------- Floors ----------------
function completeFloor(bonus = false) {
  const prevStyle = floorStyle(S.floors);
  S.floors++;
  S.maxFloorRun = Math.max(S.maxFloorRun, S.floors);
  S.bestFloor = Math.max(S.bestFloor, S.floors);
  tower.addFloor();
  audio.snap();
  const y = tower.topY();
  for (let i = 0; i < 18; i++) {
    const a = Math.random() * Math.PI * 2;
    dust.spawn(_v.set(Math.cos(a) * 4, y - FLOOR_H + 0.2, Math.sin(a) * 4), new THREE.Vector3(Math.cos(a) * 4, 0.5 + Math.random(), Math.sin(a) * 4), 0xffffff, 0.8 + Math.random() * 0.6, 0.8, { drag: 2.5, floor: -99 });
  }
  for (let i = 0; i < 10; i++) sparks.spawn(_v.set(0, y, 0), new THREE.Vector3((Math.random() - 0.5) * 8, 5 + Math.random() * 5, (Math.random() - 0.5) * 8), 0xffd84a, 1.2, 1.1, { floor: -99 });
  floaters.spawn(`FLOOR ${S.floors}!`, _v.set(0, y + 1.5, 0), 'big', 1.4);
  if (settings.shake) shake = Math.max(shake, 0.12);
  pulse('floor');
  const st = floorStyle(S.floors);
  if (st !== prevStyle) { toast(`New era: ${STYLE_NAMES[st]} Tower!`, 'tower', '#6aa8ff'); audio.whoosh(true, 0.9); }
  for (const k of ['birch', 'cherry', 'crystal', 'golden']) if (TREE_TYPES[k].unlock === S.floors) toast(`${TREE_TYPES[k].name} trees now sprout in the grove!`, 'tree', '#3cc35a');
  if (S.floors % 10 === 0) { SDK.happytime(); toast(`Milestone: Floor ${S.floors}! Tower income up!`, 'star'); }
  if (S.floors === REBIRTH_MIN_FLOOR && S.rebirths === 0) toast('Sky Rebirth unlocked! Trade your tower for Sky Gears.', 'skygear', '#6aa8ff');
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
      S.coins += reward;
      toast(`Achievement: ${a.name}  (+${fmt(reward)} coins)`, a.ic, '#ffb81f');
      audio.buy();
    }
  }
}

// ---------------- Onboarding ----------------
const HINTS = [
  'Fly next to a tree — your floating Mech Axe chops automatically! Move with WASD / arrows, the joystick, or tap the ground.',
  'Logs fly magnetically into the crane and construct the next floor of your Sky Tower!',
  'Every floor earns coins each second. Open UPGRADES to power up your tool!',
  'Build higher to unlock rarer trees and new tower eras. Reach Floor 25 to Sky Rebirth for permanent boosts!'
];
function setOnboard(n) {
  S.onboard = n;
  const h = $('hint');
  if (!settings.hints || n >= HINTS.length || mode !== 'play') { h.classList.add('hidden'); return; }
  h.textContent = HINTS[n]; h.classList.remove('hidden');
  h.style.animation = 'none'; void h.offsetWidth; h.style.animation = '';
  if (n === 3) hintTimer = 9;
}

// ---------------- Rebirth ----------------
function doRebirth() {
  const g = rebirthGears(S.maxFloorRun);
  const keep = {
    gears: S.gears + g, rebirths: S.rebirths + 1, totalLogs: S.totalLogs, totalTrees: S.totalTrees, totalCoins: S.totalCoins,
    bestFloor: S.bestFloor, playTime: S.playTime, treesByType: S.treesByType, frenzies: S.frenzies, chops: S.chops,
    achievements: S.achievements, daily: S.daily, boostUntil: S.boostUntil, onboard: Math.max(S.onboard, 4)
  };
  S = Object.assign(freshState(), keep);
  building = false; buildT = 0; frenzyT = 0; tool.frenzy = false;
  refreshStats();
  tower.setFloors(1);
  drones.setCount(0);
  tool.setTier(ST.tier.id);
  for (const t of trees) t.spawn(pickTreeType(S.floors, S.up), 1, false);
  tool.pos.set(1.2, 0, 16.0); moveTarget = null;
  audio.rumble(); audio.whoosh(true, 1.2);
  for (let i = 0; i < 40; i++) sparks.spawn(_v.set(0, 3, 0), new THREE.Vector3((Math.random() - 0.5) * 14, 6 + Math.random() * 10, (Math.random() - 0.5) * 14), i % 2 ? 0x8fd0ff : 0xffffff, 1.4, 1.6, { floor: -99 });
  SDK.happytime();
  toast(`Sky Rebirth! +${g} Sky Gears → ×${(1 + 0.2 * S.gears).toFixed(1)} wood & coins`, 'skygear', '#6aa8ff');
  checkAchievements();
  saveState(S);
}

// ---------------- Camera ----------------
function updateCamera(dt) {
  cam.yaw -= input.orbitDX * 0.0055; cam.pitch += input.orbitDY * 0.004;
  input.orbitDX = 0; input.orbitDY = 0;
  cam.pitch = THREE.MathUtils.clamp(cam.pitch, 0.1, 1.38);
  const maxD = viewMode ? 60 + tower.topY() * 0.6 : 42;
  cam.dist = THREE.MathUtils.clamp(cam.dist * (1 + input.zoom * 0.09), 6, maxD);
  input.zoom = 0;
  let want;
  if (mode === 'title') {
    titleSpin += dt * 0.14;
    cam.yaw = 0.28 + Math.sin(titleSpin) * 0.42;
    want = _v.set(0, Math.min(tower.topY() * 0.45, 26) + 2.2, 8.5);
  } else if (viewMode) {
    viewY += (tower.topY() + 2 - viewY) * Math.min(1, dt * 0.9);
    want = _v.set(0, viewY, 0);
    cam.yaw += dt * 0.12;
    tower.elevator.position.y = Math.max(0.6, viewY - 2.2);
  } else {
    want = _v.set(tool.pos.x, 1.6, tool.pos.z);
    tower.elevator.position.y += (0.6 - tower.elevator.position.y) * Math.min(1, dt * 1.5);
  }
  cam.focus.lerp(want, Math.min(1, dt * (viewMode ? 3 : 7)));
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
    const ndc = new THREE.Vector2(tp.x / innerWidth * 2 - 1, -(tp.y / innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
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
    else { if (moveTarget.point) { moveTarget = null; tool.marker.visible = false; } }
  }
  const speed = 9.5 * (frenzyT > 0 ? 1.15 : 1);
  tool.vel.lerp(dir.multiplyScalar(speed), Math.min(1, dt * 10));
  tool.pos.addScaledVector(tool.vel, dt);
  // collisions
  for (const t of trees) {
    if (!t.alive) continue;
    const dx = tool.pos.x - t.slot.x, dz = tool.pos.z - t.slot.z, d = Math.hypot(dx, dz), m = t.radius + 0.55;
    if (d < m && d > 0.0001) { tool.pos.x = t.slot.x + dx / d * m; tool.pos.z = t.slot.z + dz / d * m; }
  }
  const dc = Math.hypot(tool.pos.x, tool.pos.z);
  if (dc < 8.9) { tool.pos.x *= 8.9 / dc; tool.pos.z *= 8.9 / dc; }
  const craneD = Math.hypot(tool.pos.x - 9.2, tool.pos.z + 9.2);
  if (craneD < 2.2) { tool.pos.x = 9.2 + (tool.pos.x - 9.2) / craneD * 2.2; tool.pos.z = -9.2 + (tool.pos.z + 9.2) / craneD * 2.2; }
  if (dc > ISLAND_R - 1.2) { tool.pos.x *= (ISLAND_R - 1.2) / dc; tool.pos.z *= (ISLAND_R - 1.2) / dc; }
}

function updateChopping(dt) {
  const inReach = treesInReach();
  primary = inReach[0] || null;
  const rate = ST.swingRate * (frenzyT > 0 ? 2 : 1);
  const dmg = ST.damage * (boostActive() ? 2 : 1);
  swingCd -= dt;
  if (pendingHit) {
    pendingHit.t -= dt;
    if (pendingHit.t <= 0) {
      for (const t of pendingHit.targets) hitTree(t, dmg, tool.pos, true);
      pendingHit = null;
    }
  }
  if (primary && swingCd <= 0 && !pendingHit) {
    const period = 1 / rate;
    swingCd = period;
    const targets = inReach.slice(0, ST.cleave);
    if (ST.tier.id === 'axe') {
      const dur = Math.min(0.55, period * 0.95);
      tool.startSwing(dur);
      pendingHit = { t: dur * 0.66, targets };
    } else {
      for (const t of targets) hitTree(t, dmg, tool.pos, true);
    }
  }
  tool.cutting = !!primary;
}

function toggleView(on = !viewMode) {
  viewMode = on;
  $('btn-view').querySelector('span').textContent = on ? 'Exit View' : 'Tower View';
  if (on) { viewY = 2; cam.dist = Math.max(cam.dist, 26); cam.pitch = 0.3; audio.ratchet(8); toast(`Riding the elevator to Floor ${S.floors}…`, 'eye'); }
  else { cam.dist = 15; cam.pitch = 0.48; }
}

// ---------------- HUD ----------------
function pulse(which) {
  const el = which === 'floor' ? $('floor').closest('.chip') : $('coins').closest('.chip');
  el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
}
function updateHUD() {
  $('coins').textContent = fmt(S.coins);
  $('cps').textContent = '+' + fmt(incomeNow()) + '/s';
  const cost = floorCost(S.floors + 1);
  $('wood').textContent = building ? 'Building…' : `${fmt(S.wood)} / ${fmt(cost)}`;
  $('wood-fill').style.width = (building ? 100 : Math.min(100, S.wood / cost * 100)) + '%';
  $('floor').textContent = 'Floor ' + S.floors;
  $('style').textContent = STYLE_NAMES[floorStyle(S.floors)] + ' Era';
  // status chips
  let st = `<div class="stat-chip">${icon(ST.tier.id === 'axe' ? 'axe' : ST.tier.id === 'chainsaw' ? 'saw' : 'plasma')} ${ST.tier.name}</div>`;
  if (boostActive()) { const s = Math.ceil((S.boostUntil - Date.now()) / 1000); st += `<div class="stat-chip boost">2× BOOST ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</div>`; }
  if (frenzyT > 0) st += `<div class="stat-chip frenzy">GOLDEN FRENZY ${Math.ceil(frenzyT)}s</div>`;
  if (S.gears > 0) st += `<div class="stat-chip">${icon('skygear')} ×${(1 + 0.2 * S.gears).toFixed(1)}</div>`;
  const status = $('status'); if (status._last !== st) { status.innerHTML = st; status._last = st; }
  // upgrades badge
  const can = UPGRADES.some(u => S.up[u.id] < u.max && upgradeCost(u.id, S.up[u.id]) <= S.coins);
  $('up-badge').classList.toggle('hidden', !can);
  $('daily-badge').classList.toggle('hidden', !dailyAvailable());
  const fb = $('btn-floor'); fb.disabled = bonusFloorCd > 0 || building;
  fb.querySelector('span').textContent = bonusFloorCd > 0 ? `${Math.ceil(bonusFloorCd)}s` : '+1 Floor';
  const rb = $('btn-rebirth'); const g = rebirthGears(S.maxFloorRun);
  rb.disabled = g <= 0;
  rb.querySelector('span').textContent = g > 0 ? `Rebirth +${g}` : `Rebirth F${REBIRTH_MIN_FLOOR}`;
  const bb = $('btn-boost');
  bb.querySelector('span').textContent = boostActive() ? '+3 min' : '2× Boost';
  bb.disabled = boostActive() && S.boostUntil - Date.now() > 9 * 60000;
}
function updateTreeHP() {
  const el = $('tree-hp');
  if (!primary || mode !== 'play' || !primary.alive || primary.hp >= primary.maxHp) { el.style.display = 'none'; return; }
  _v.set(primary.slot.x, primary.top + 0.8, primary.slot.z).project(camera);
  if (_v.z > 1) { el.style.display = 'none'; return; }
  el.style.display = 'block';
  el.style.left = ((_v.x * 0.5 + 0.5) * innerWidth) + 'px';
  el.style.top = ((-_v.y * 0.5 + 0.5) * innerHeight) + 'px';
  el.firstElementChild.style.width = Math.max(0, primary.hp / primary.maxHp * 100) + '%';
}

// ---------------- Menus ----------------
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
    case 'cleave': return `${s.cleave} tree${s.cleave > 1 ? 's' : ''} per swing`;
    case 'magnet': return `${s.reach.toFixed(1)} m reach`;
    case 'drones': return `${s.drones} drone${s.drones === 1 ? '' : 's'}`;
    case 'crane': return `${s.buildTime.toFixed(2)}s build · ×${s.incomeMult.toFixed(2)} income`;
    case 'quality': return `×${fmt(s.valueMult / s.gearMult)} log value`;
    case 'crystal': return `+${(lvl * 1.1).toFixed(1)} Crystal weight`;
    case 'golden': return `${(s.frenzyChance * 100).toFixed(0)}% frenzy chance`;
  }
  return '';
}
const UP_ICON = { power: 'axe', speed: 'bolt', cleave: 'cleave', magnet: 'magnet', drones: 'drone', crane: 'crane', quality: 'log', crystal: 'crystal', golden: 'golden' };
function openUpgrades() {
  const body = open('Upgrades', `
    <div class="seg" id="buy-mode">
      <button data-m="1">1×</button><button data-m="10">10×</button><button data-m="max">Max</button>
    </div>
    <span style="float:right;font-weight:900;display:flex;gap:6px;align-items:center">${icon('coin')}<span id="up-coins"></span></span>
    <div class="up-grid" id="up-grid">${UPGRADES.map(u => `
      <div class="up-card" data-id="${u.id}">
        <div class="top"><div class="uico">${icon(UP_ICON[u.id])}</div><div><h3>${u.name}</h3><div class="lv"></div></div></div>
        <div class="desc">${u.desc}</div>
        <div class="eff"></div>
        <button class="buy" data-id="${u.id}"></button>
      </div>`).join('')}</div>`);
  body.querySelectorAll('#buy-mode button').forEach(b => b.onclick = () => { buyMode = b.dataset.m === 'max' ? Infinity : +b.dataset.m; audio.click(); refreshUpgrades(); });
  body.querySelectorAll('.buy').forEach(b => b.onclick = () => buyUpgrade(b.dataset.id));
  refreshUpgrades();
}
function refreshUpgrades() {
  const grid = $('up-grid'); if (!grid) return;
  $('up-coins').textContent = fmt(S.coins);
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
    card.querySelector('.eff').textContent = maxed ? upgradeEffect(u.id, lvl) : `${upgradeEffect(u.id, lvl)}  →  ${upgradeEffect(u.id, Math.min(u.max, lvl + Math.max(1, n)))}`;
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
  const oldTier = toolTier(lvl).id;
  S.coins -= total; S.up[id] += n;
  refreshStats();
  audio.buy();
  if (id === 'drones') { drones.setCount(S.up.drones); }
  if (id === 'power' && ST.tier.id !== oldTier) { tool.setTier(ST.tier.id); toast(`${ST.tier.name} unlocked!`, ST.tier.id === 'chainsaw' ? 'saw' : 'plasma', '#ff8a1a'); audio.whoosh(true, 0.6); }
  if (S.onboard === 2) setOnboard(3);
  checkAchievements();
  refreshUpgrades();
  saveState(S);
}

function openSettings() {
  const body = open('Settings', `
    <div class="row">Sound effects <input type="range" id="s-sfx" min="0" max="1" step="0.05" value="${settings.sfx}"></div>
    <div class="row">Ambience (wind) <input type="range" id="s-amb" min="0" max="1" step="0.05" value="${settings.amb}"></div>
    <div class="row">Theme <div class="seg" id="s-theme" style="margin:0"><button data-v="light">Light</button><button data-v="dark">Dark</button></div></div>
    <div class="row">Graphics <div class="seg" id="s-q" style="margin:0"><button data-v="auto">Auto</button><button data-v="low">Low</button><button data-v="medium">Med</button><button data-v="high">High</button></div></div>
    <div class="row">Camera sensitivity <input type="range" id="s-sens" min="0.3" max="2" step="0.1" value="${settings.sens}"></div>
    <div class="row">Screen shake <div class="seg" id="s-shake" style="margin:0"><button data-v="1">On</button><button data-v="0">Off</button></div></div>
    <div class="row">Tutorial hints <div class="seg" id="s-hints" style="margin:0"><button data-v="1">On</button><button data-v="0">Off</button></div></div>
    <p class="justify" style="margin-top:12px;color:var(--muted);font-size:13px">Controls: WASD / Arrow keys to fly, drag to orbit the camera, mouse wheel to zoom, click a tree or the ground to travel there. On touch screens use the left joystick, drag on the right side to orbit and pinch to zoom. Your tool chops automatically whenever trees are in reach. Shortcuts: U = Upgrades, V = Tower View, P / Esc = Pause.</p>
    <button class="big-btn danger" id="s-reset">Reset all progress</button>`);
  const seg = (id, val, fn) => {
    const el = body.querySelector(id);
    const sync = () => el.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(val())));
    el.querySelectorAll('button').forEach(b => b.onclick = () => { fn(b.dataset.v); audio.click(); sync(); saveSettings(settings); });
    sync();
  };
  body.querySelector('#s-sfx').oninput = e => { settings.sfx = +e.target.value; audio.sfxVol = settings.sfx; audio.applyVolumes(); saveSettings(settings); };
  body.querySelector('#s-sfx').onchange = () => audio.chop(1);
  body.querySelector('#s-amb').oninput = e => { settings.amb = +e.target.value; audio.ambVol = settings.amb; audio.applyVolumes(); saveSettings(settings); };
  body.querySelector('#s-sens').oninput = e => { settings.sens = +e.target.value; input.sensitivity = settings.sens; saveSettings(settings); };
  seg('#s-theme', () => settings.theme, v => { settings.theme = v; document.body.className = v === 'dark' ? 'theme-dark' : 'theme-light'; });
  seg('#s-q', () => settings.quality, v => { settings.quality = v; applyQuality(); });
  seg('#s-shake', () => settings.shake ? '1' : '0', v => { settings.shake = v === '1'; });
  seg('#s-hints', () => settings.hints ? '1' : '0', v => { settings.hints = v === '1'; setOnboard(S.onboard); });
  body.querySelector('#s-reset').onclick = () => {
    const b = open('Reset progress?', `<p class="justify">This permanently deletes your tower, upgrades, Sky Gears and achievements. This cannot be undone.</p>
      <div class="btn-row"><button class="big-btn grey" id="r-no">Cancel</button><button class="big-btn danger" id="r-yes">Delete</button></div>`, { small: true });
    b.querySelector('#r-no').onclick = () => closeModal();
    b.querySelector('#r-yes').onclick = () => { wipeState(); resetting = true; location.reload(); };
  };
}
let resetting = false;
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
    <div class="big-num" style="font-size:22px">${icon('tower')} Chop &amp; Build the Sky Tower 3D</div>
    <p>Pilot a floating mechanical axe across a bright blocky island grove. Every swing chips wood off chunky trees, every fallen trunk bursts into logs, and every log flies straight into the crane to raise your Mechanical Clockwork Sky Tower — from humble timber floors to stone, steel, glass, golden crystal and finally an orbital spire high above the clouds.</p>
    <p>Spend the coins your tower earns on sharper tools, faster swings, drones and rare trees. When you reach Floor 25, perform a Sky Rebirth to trade your tower for Sky Gears that permanently multiply everything you earn. Progress saves automatically, and your tower keeps earning while you are away.</p>
    <p style="color:var(--muted);font-size:13px">Version 1.0 · Made by F7 Developer · Built with Three.js · All sounds are procedurally generated foley — no music.</p>
    <div class="btn-row"><button class="big-btn" id="a-rate">${icon('star')} Rate</button><button class="big-btn sky" id="a-share">${icon('share')} Share</button></div>`);
  body.querySelector('#a-rate').onclick = () => toast('Thank you! Rate us with the thumbs-up below the game window.', 'star');
  body.querySelector('#a-share').onclick = async () => {
    let link = SDK.inviteLink({ floor: String(S.bestFloor) });
    try { if (link && link.then) link = await link; } catch (e) { link = null; }
    if (link && navigator.clipboard) { try { await navigator.clipboard.writeText(link); toast('Invite link copied — share it with friends!', 'share'); return; } catch (e) {} }
    toast(`Tell your friends: I built a ${S.bestFloor}-floor Sky Tower!`, 'share');
  };
}

function openAchievements() {
  const done = ACHIEVEMENTS.filter(a => S.achievements[a.id]).length;
  open(`Achievements ${done}/${ACHIEVEMENTS.length}`, `<div class="ach-list">${ACHIEVEMENTS.map(a => `
    <div class="ach ${S.achievements[a.id] ? 'done' : ''}">${icon(a.ic)}<div><b>${a.name}</b><small>${a.desc}</small></div></div>`).join('')}</div>`);
}

// ---------------- Daily rewards ----------------
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
function dailyAvailable() { return S.daily.last !== dayKey(); }
function dailyReward(day) { return Math.max(100 * day, incomeNow() * 90 * day + floorCost(S.floors + 1) * 0.5 * day); }
function openDaily() {
  const y = new Date(); y.setDate(y.getDate() - 1);
  const avail = dailyAvailable();
  const nextStreak = avail ? (S.daily.last === dayKey(y) ? S.daily.streak + 1 : 1) : S.daily.streak;
  const dayIdx = ((nextStreak - 1) % 7) + 1;
  const body = open('Daily Reward', `
    <p class="justify">Come back every day to grow your streak. Day 7 also grants a free 5-minute 2× Boost!</p>
    <div class="daily-grid">${[1, 2, 3, 4, 5, 6, 7].map(d => `<div class="day ${d < dayIdx || (!avail && d === dayIdx) ? 'got' : ''} ${avail && d === dayIdx ? 'today' : ''}">Day ${d}${icon(d === 7 ? 'gift' : 'coin')}${fmt(dailyReward(d))}</div>`).join('')}</div>
    <button class="big-btn" id="d-claim" ${avail ? '' : 'disabled'}>${avail ? `Claim Day ${dayIdx}` : 'Come back tomorrow!'}</button>`, { small: false });
  body.querySelector('#d-claim').onclick = () => {
    if (!dailyAvailable()) return;
    const r = dailyReward(dayIdx);
    S.coins += r; S.daily = { last: dayKey(), streak: nextStreak };
    if (dayIdx === 7) S.boostUntil = Math.max(Date.now(), S.boostUntil) + 5 * 60000;
    audio.buy(); toast(`Daily reward: +${fmt(r)} coins`, 'gift', '#3cc35a');
    checkAchievements(); saveState(S); closeModal();
  };
}

// ---------------- Rewarded / midgame ads ----------------
async function adBoost() {
  if (!(await SDK.requestAd('rewarded'))) { toast('Ad unavailable right now — try again soon.', 'tv'); return; }
  S.boostUntil = Math.max(Date.now(), S.boostUntil) + 3 * 60000;
  audio.whoosh(true, 0.7); toast('2× Chop & Coin Boost active for 3 minutes!', 'bolt', '#a45cff'); saveState(S);
}
async function adFloor() {
  if (building || bonusFloorCd > 0) return;
  if (!(await SDK.requestAd('rewarded'))) { toast('Ad unavailable right now — try again soon.', 'tv'); return; }
  bonusFloorCd = 90; completeFloor(true); toast('Bonus floor constructed!', 'tower', '#a45cff');
}
function openRebirth() {
  const g = rebirthGears(S.maxFloorRun);
  if (g <= 0) { toast(`Reach Floor ${REBIRTH_MIN_FLOOR} to unlock Sky Rebirth.`, 'skygear'); return; }
  const body = open('Sky Rebirth', `
    <div class="big-num">${icon('skygear')} +${g} Sky Gears</div>
    <p class="justify">Dismantle your ${S.floors}-floor tower and start fresh with permanent Sky Gears. Each gear adds +20% to all wood and coin income. Your achievements, daily streak and stats are kept; coins, upgrades and floors reset.</p>
    <p class="center" style="font-weight:900">Multiplier: ×${(1 + 0.2 * S.gears).toFixed(1)} → ×${(1 + 0.2 * (S.gears + g)).toFixed(1)}</p>
    <p class="center" style="color:var(--muted);font-size:13px">Tip: building higher before rebirth earns more gears.</p>
    <div class="btn-row"><button class="big-btn grey" id="rb-no">Not yet</button><button class="big-btn sky" id="rb-yes">${icon('cloud')} Rebirth!</button></div>`, { small: true });
  body.querySelector('#rb-no').onclick = () => closeModal();
  body.querySelector('#rb-yes').onclick = async () => {
    closeModal();
    await SDK.requestAd('midgame');
    doRebirth();
  };
}

function openPause() {
  const body = open('Paused', `
    <div class="big-num" style="font-size:20px">${icon('tower')} Floor ${S.floors} · ${fmt(incomeNow())} coins/s</div>
    <p class="center" style="color:var(--muted)">Best floor ${S.bestFloor} · ${fmt(S.totalTrees)} trees felled · ${fmt(S.totalLogs)} logs delivered</p>
    <button class="big-btn" id="p-resume">${icon('play')} Resume</button>
    <div class="btn-row"><button class="big-btn grey" id="p-set">Settings</button><button class="big-btn grey" id="p-ach">Achievements</button><button class="big-btn grey" id="p-about">About</button></div>`, { small: true });
  body.querySelector('#p-resume').onclick = () => closeModal();
  body.querySelector('#p-set').onclick = () => openSettings();
  body.querySelector('#p-ach').onclick = () => openAchievements();
  body.querySelector('#p-about').onclick = () => openAbout();
}

// ---------------- Offline earnings ----------------
let offlinePending = 0;
if (returning) {
  const secs = Math.min(8 * 3600, Math.max(0, (Date.now() - S.lastSave) / 1000));
  if (secs > 60) offlinePending = towerIncome(S.floors, ST.incomeMult) * secs * 0.5;
  offlinePending = Math.floor(offlinePending);
  var offlineSecs = secs;
}
function showOffline(after) {
  const amt = offlinePending; offlinePending = 0;
  const h = Math.floor(offlineSecs / 3600), m = Math.floor((offlineSecs % 3600) / 60);
  const body = open('Welcome back!', `
    <p class="justify">While you were away for ${h ? h + 'h ' : ''}${m}m, your Sky Tower kept earning coins.</p>
    <div class="big-num">${icon('coin')} ${fmt(amt)}</div>
    <button class="big-btn ad" id="o-2x">${icon('tv')} Collect 2× (${fmt(amt * 2)})</button>
    <button class="big-btn grey" id="o-1x">Collect</button>`, { small: true, onClose: () => { if (!claimed) give(1); after && after(); } });
  let claimed = false;
  const give = (k) => { if (claimed) return; claimed = true; S.coins += amt * k; S.totalCoins += amt * k; audio.buy(); toast(`+${fmt(amt * k)} offline coins`, 'coin', '#3cc35a'); saveState(S); };
  body.querySelector('#o-1x').onclick = () => { give(1); closeModal(); };
  body.querySelector('#o-2x').onclick = async () => {
    const ok = await SDK.requestAd('rewarded');
    give(ok ? 2 : 1); closeModal();
  };
}

// ---------------- Buttons ----------------
$('btn-upgrades').onclick = openUpgrades;
$('btn-view').onclick = () => { audio.click(); toggleView(); };
$('btn-boost').onclick = () => { audio.click(); adBoost(); };
$('btn-floor').onclick = () => { audio.click(); adFloor(); };
$('btn-rebirth').onclick = openRebirth;
$('btn-settings').onclick = openSettings;
$('btn-pause').onclick = openPause;
$('btn-ach').onclick = openAchievements;
$('btn-daily').onclick = openDaily;
$('modal-close').onclick = () => { audio.click(); closeModal(); };
$('modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal') closeModal(); });
document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => {
  audio.init();
  ({ settings: openSettings, about: openAbout, achievements: openAchievements })[b.dataset.open]();
});
input.onKey = (k) => {
  if (mode !== 'play') { if (mode === 'title' && (k === 'enter' || k === ' ') && !modalOpen()) startPlay(); return; }
  if (k === 'escape') { modalOpen() ? closeModal() : openPause(); }
  else if (modalOpen()) return;
  else if (k === 'p') openPause();
  else if (k === 'u') openUpgrades();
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
  const afterOffline = () => { if (returning && dailyAvailable()) setTimeout(() => { if (!modalOpen()) openDaily(); }, 400); };
  if (offlinePending > 0) setTimeout(() => showOffline(afterOffline), 350);
  else afterOffline();
}
$('btn-play').onclick = startPlay;

// ---------------- Splash flow ----------------
async function boot() {
  SDK.loadingStart();
  setLoad(0.7, 'Connecting…');
  const sdkP = SDK.initSDK();
  // warm up shaders
  renderer.compile(scene, camera);
  setLoad(0.9, 'Raising the crane…');
  await Promise.all([sdkP, new Promise(r => setTimeout(r, 900))]);
  setLoad(1, 'Ready!');
  await new Promise(r => setTimeout(r, 200));
  await playF7Splash();
  $('title').classList.remove('hidden');
  $('title-stats').textContent = returning ? `Best floor: ${S.bestFloor}${S.gears ? ` · Sky Gears: ${S.gears}` : ''}` : '';
  mode = 'title';
  SDK.loadingStop();
}
function playF7Splash() {
  return new Promise(resolve => {
    $('splash-game').classList.add('hidden');
    const el = $('splash-f7'); const v = $('f7-video');
    const portrait = innerHeight > innerWidth;
    const webm = v.canPlayType('video/webm; codecs="vp9"');
    v.src = `./assets/f7_splash_${portrait ? 'portrait' : 'landscape'}.${webm ? 'webm' : 'mp4'}`;
    el.classList.remove('hidden');
    let done = false;
    const finish = () => { if (done) return; done = true; v.pause(); el.style.transition = 'opacity .35s'; el.style.opacity = '0'; setTimeout(() => { el.classList.add('hidden'); v.removeAttribute('src'); v.load(); }, 360); resolve(); };
    v.onended = finish; v.onerror = finish;
    el.onpointerdown = finish;
    setTimeout(finish, 4600);
    const p = v.play(); if (p && p.catch) p.catch(finish);
  });
}

// ---------------- Visibility / save ----------------
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); if (!resetting) saveState(S); if (audio.ctx) audio.ctx.suspend(); }
  else {
    if (audio.ctx && !audio.adMuted) audio.ctx.resume();
    const secs = (Date.now() - hiddenAt) / 1000;
    if (hiddenAt && secs > 30 && mode === 'play') {
      const amt = towerIncome(S.floors, ST.incomeMult) * Math.min(secs, 8 * 3600) * 0.5;
      S.coins += amt; S.totalCoins += amt; toast(`Your tower earned +${fmt(amt)} while you were away`, 'coin');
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
  if (elapsed < 15.2) return; // cap high-refresh displays at 60
  lastFrame = now;
  const dt = Math.min(0.05, elapsed / 1000);
  simTime += dt;
  const playing = mode === 'play';
  const canMove = playing && !modalOpen();

  handleTaps();
  if (playing) {
    S.playTime += dt;
    updatePlayer(dt, canMove);
    if (canMove || modalOpen()) updateChopping(dt);
    // passive income
    const inc = incomeNow() * dt;
    S.coins += inc; S.totalCoins += inc;
    // construction
    if (!building) {
      const cost = floorCost(S.floors + 1);
      if (S.wood >= cost) { S.wood -= cost; building = true; buildT = 0; ratchetT = 0; audio.ratchet(6); }
    } else {
      buildT += dt; ratchetT -= dt;
      if (ratchetT <= 0) { ratchetT = 0.32; audio.ratchet(4); }
      if (buildT >= ST.buildTime) { building = false; completeFloor(); }
    }
    if (frenzyT > 0) {
      frenzyT -= dt;
      if (Math.random() < 0.4) sparks.spawn(_v.set(tool.pos.x + (Math.random() - 0.5) * 2, 1 + Math.random() * 1.5, tool.pos.z + (Math.random() - 0.5) * 2), new THREE.Vector3(0, 2, 0), 0xffd84a, 0.7, 0.6, { floor: -99, grav: 0 });
      if (frenzyT <= 0) tool.frenzy = false;
    }
    if (bonusFloorCd > 0) bonusFloorCd -= dt;
    if (hintTimer > 0) { hintTimer -= dt; if (hintTimer <= 0 && S.onboard === 3) setOnboard(4); }
    // drones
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

  for (const t of trees) t.update(dt, treeCallbacks);
  tool.update(dt, primary && playing ? primary.group.position : null, playing && !!primary);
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
    if (modalOpen()) refreshUpgrades();
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
boot();

// debug hook for QA (not exposed in UI)
window.__cbst = { get S() { return S; }, stats: () => ST };
