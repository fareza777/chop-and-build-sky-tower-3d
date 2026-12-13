// Textured blocky trees: Bark & Foliage maps, Voxel Bite Marks, bright stumps, Giant Ancient & Keystone Monolith trees.
import * as THREE from 'three';
import { box, cone, merge, rng } from './geo.js';
import { getTextures } from './textures.js';
import { TREE_TYPES, TREE_ORDER } from './economy.js';
import { ISLAND_R } from './world.js';

const SEGS = 3;
const geoCache = {};
const flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const haloGeo = new THREE.RingGeometry(1.7, 2.35, 28); haloGeo.rotateX(-Math.PI / 2);
const haloGoldMat = new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.82, depthWrite: false, side: THREE.DoubleSide });
const haloKeyMat = new THREE.MeshBasicMaterial({ color: 0xb66dff, transparent: true, opacity: 0.88, depthWrite: false, side: THREE.DoubleSide });
const beaconGeo = new THREE.CylinderGeometry(0.45, 0.85, 36, 12, 1, true);
const beaconGoldMat = new THREE.MeshBasicMaterial({ color: 0xffdf6b, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
const beaconKeyMat = new THREE.MeshBasicMaterial({ color: 0xc28cff, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide });

function paint2(g, color) {
  const c = new THREE.Color(color); const n = g.attributes.position.count; const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}

function trunkGeo(type) {
  const T = TREE_TYPES[type];
  const parts = [box(1, 1, 1, T.trunk)];
  if (type === 'birch') {
    parts.push(box(1.02, 0.08, 0.4, T.trunkDark, 0, 0.2, 0.1), box(0.5, 0.06, 1.02, T.trunkDark, 0.1, -0.25, 0));
  } else {
    parts.push(box(0.15, 1, 1.02, T.trunkDark, 0.3, 0, 0), box(1.02, 1, 0.12, T.trunkDark, 0, 0, -0.25));
  }
  return merge(parts);
}
function stumpGeo(type) {
  const T = TREE_TYPES[type];
  return merge([
    box(1.05, 0.36, 1.05, T.trunk, 0, 0.18, 0),
    box(0.84, 0.04, 0.84, T.core, 0, 0.37, 0, 0, 0, 0, false),
    box(0.42, 0.05, 0.42, T.trunkDark, 0, 0.375, 0, 0, 0, 0, false)
  ]);
}
function coreGeo(type) {
  const T = TREE_TYPES[type];
  return box(0.72, 0.96, 0.72, T.core, 0, 0, 0, 0, 0, 0, false);
}
function leafGeo(type) {
  const T = TREE_TYPES[type]; const L = T.leaf; const r = rng(type.length * 977);
  const p = [];
  const pick = () => L[Math.floor(r() * L.length)];
  if (type === 'oak') {
    p.push(box(3.0, 2.4, 3.0, L[0], 0, 1.2, 0));
    p.push(box(1.8, 1.6, 1.8, pick(), 1.4, 0.9, 0.6), box(1.8, 1.6, 1.8, pick(), -1.3, 1.1, -0.7));
    p.push(box(1.6, 1.4, 1.6, pick(), 0.4, 2.6, -0.3), box(1.4, 1.2, 1.4, pick(), -0.6, 0.4, 1.3));
  } else if (type === 'birch') {
    p.push(box(2.0, 1.8, 2.0, L[0], 0, 0.9, 0), box(1.6, 1.6, 1.6, L[1], 0.2, 2.4, 0.1), box(1.1, 1.2, 1.1, L[2], -0.1, 3.6, 0));
    p.push(box(1.0, 0.9, 1.0, pick(), 1.1, 1.3, -0.4), box(0.9, 0.8, 0.9, pick(), -1.0, 1.8, 0.6));
  } else if (type === 'cherry') {
    p.push(box(3.6, 1.8, 3.4, L[0], 0, 1.0, 0), box(2.4, 1.4, 2.4, L[1], 0.3, 2.3, -0.2));
    p.push(box(1.8, 1.3, 1.8, pick(), -1.7, 0.7, 0.9), box(1.8, 1.3, 1.6, pick(), 1.8, 0.8, -0.8));
    for (let i = 0; i < 10; i++) p.push(box(0.35, 0.35, 0.35, 0xffffff, (r() - 0.5) * 3.6, 0.2 + r() * 2.8, (r() - 0.5) * 3.4, 0, r(), 0, false));
  } else if (type === 'crystal') {
    for (let i = 0; i < 4; i++) p.push(cone(2.2 - i * 0.45, 1.8, 4, L[i % 3], 0, 0.8 + i * 1.25, 0, Math.PI / 4));
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05, rr = 1.2 + r() * 0.4;
      const g = new THREE.OctahedronGeometry(0.35); g.translate(Math.cos(a) * rr, 0.6 + r() * 3, Math.sin(a) * rr);
      p.push(paint2(g, 0xe9fbff));
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const s = 3.4 - i * 0.55;
      p.push(box(s, 0.9, s, L[i % 3], 0, 0.5 + i * 1.0, 0, 0, i * 0.35, 0));
    }
    p.push(box(0.6, 0.9, 0.6, 0xfff3b0, 0, 5.4, 0));
  }
  return merge(p);
}
function geos(type) {
  if (!geoCache[type]) geoCache[type] = { trunk: trunkGeo(type), stump: stumpGeo(type), core: coreGeo(type), leaf: leafGeo(type) };
  return geoCache[type];
}

const _v = new THREE.Vector3(), _axis = new THREE.Vector3();

export class Tree {
  constructor(scene, slot, index) {
    const M = getTextures().mats;
    this.M = M;
    this.slot = slot; this.index = index;
    this.group = new THREE.Group(); this.group.position.set(slot.x, 0, slot.z);
    this.group.rotation.y = (index * 1.7) % (Math.PI * 2);
    this.pivot = new THREE.Group(); this.group.add(this.pivot);
    this.body = new THREE.Group(); this.pivot.add(this.body);
    this.segs = [];
    for (let i = 0; i < SEGS; i++) {
      const m = new THREE.Mesh(undefined, M.bark); m.castShadow = true; m.receiveShadow = true;
      m.userData.tree = this; this.body.add(m); this.segs.push(m);
    }
    this.core = new THREE.Mesh(undefined, M.planks);
    this.body.add(this.core);
    this.leaves = new THREE.Mesh(undefined, M.leaf); this.leaves.castShadow = true; this.leaves.userData.tree = this;
    this.body.add(this.leaves);
    this.stump = new THREE.Mesh(undefined, M.bark);
    this.stump.receiveShadow = true; this.stump.visible = false;
    this.group.add(this.stump);
    this.halo = new THREE.Mesh(haloGeo, haloGoldMat); this.halo.position.y = 0.08; this.halo.visible = false; this.group.add(this.halo);
    this.beacon = new THREE.Mesh(beaconGeo, beaconGoldMat); this.beacon.position.y = 18; this.beacon.visible = false; this.group.add(this.beacon);

    scene.add(this.group);
    this.state = 'gone'; this.timer = 0; this.squash = 0; this.squashV = 0; this.shake = 0; this.flash = 0;
    this.fallAngle = 0; this.fallVel = 0; this.fallDir = new THREE.Vector3(1, 0, 0); this.bounced = false;
    this.giant = false; this.monolith = false;
    this.group.visible = false;
  }
  setType(type, giant = false, monolith = false) {
    this.type = type; this.giant = giant; this.monolith = monolith;
    const T = TREE_TYPES[type]; this.T = T;
    const g = geos(type);
    const sc = monolith ? 2.0 : giant ? 1.82 : 1;
    const trunkH = T.height * 0.55 * sc, segH = trunkH / SEGS, w = 0.75 * T.width * sc;
    this.trunkH = trunkH; this.w = w; this.segH = segH;
    const trunkMat = monolith ? this.M.crystal : (T.glow || giant) ? this.M.barkGlow : this.M.bark;
    const leafMat = (T.id === 'crystal' || T.id === 'golden' || monolith) ? this.M.crystal : giant ? this.M.leafGlow : this.M.leaf;
    this.trunkMat = trunkMat;
    for (let i = 0; i < SEGS; i++) {
      const m = this.segs[i]; m.geometry = g.trunk; m.material = trunkMat;
      m.scale.set(w, segH, w); m.position.set(0, segH * (i + 0.5), 0);
    }
    this.core.geometry = g.core; this.core.scale.set(w * 0.86, segH * 0.92, w * 0.86);
    this.core.position.set(0, segH * 0.5, 0); this.core.visible = false;
    this.leaves.geometry = g.leaf; this.leaves.material = leafMat;
    this.leaves.scale.setScalar(sc);
    this.leaves.position.set(0, trunkH - 0.2 * sc, 0);
    this.stump.geometry = g.stump; this.stump.scale.set(w, sc, w);
    this.stump.visible = false;
    const special = giant || monolith;
    this.halo.material = monolith ? haloKeyMat : haloGoldMat;
    this.beacon.material = monolith ? beaconKeyMat : beaconGoldMat;
    this.halo.visible = special; this.beacon.visible = special;
    this.radius = Math.max(0.75, w * 0.9);
    this.top = T.height * sc;
  }
  spawn(type, hpMult = 1, instant = false, giant = false, monolith = false) {
    this.setType(type, giant, monolith);
    this.maxHp = this.T.hp * hpMult * (monolith ? 7 : giant ? 5 : 1); this.hp = this.maxHp;
    this.state = 'growing'; this.timer = instant ? 0.6 : 0;
    this.fallAngle = 0; this.fallVel = 0; this.bounced = false;
    this.pivot.quaternion.identity();
    this.pivot.visible = true;
    this.group.visible = true; this.body.scale.setScalar(0.01);
    this.segs[0].scale.set(this.w, this.segH, this.w);
    this.segs[0].position.set(0, this.segH * 0.5, 0);
  }
  get alive() { return this.state === 'idle' || this.state === 'growing'; }
  hit(dmg, fromPos) {
    if (!this.alive) return false;
    this.hp -= dmg;
    this.squashV -= 5.8; this.shake = 1; this.flash = 0.055;
    const k = Math.max(0, this.hp / this.maxHp);
    const bite = 1 - k;
    const bw = this.w * (0.34 + 0.66 * k);
    this.segs[0].scale.x = bw; this.segs[0].scale.z = bw;
    this.core.visible = bite > 0.08;
    this.core.scale.set(this.w * (0.32 + 0.52 * k), this.segH * 0.92, this.w * (0.32 + 0.52 * k));
    _v.set(this.slot.x - fromPos.x, 0, this.slot.z - fromPos.z);
    if (_v.lengthSq() > 0.001) {
      _v.normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, -this.group.rotation.y);
      this.segs[0].position.x = _v.x * this.w * 0.22 * bite;
      this.segs[0].position.z = _v.z * this.w * 0.22 * bite;
    }
    if (this.hp <= 0) {
      this.state = 'falling';
      _v.set(this.slot.x - fromPos.x, 0, this.slot.z - fromPos.z);
      if (_v.lengthSq() < 0.01) _v.set(1, 0, 0);
      this.fallDir.copy(_v.normalize());
      this.fallVel = 0.7; this.fallAngle = 0;
      this.body.scale.setScalar(1);
      this.stump.visible = true;
      this.halo.visible = false; this.beacon.visible = false;
      return true;
    }
    return false;
  }
  logPoints(n) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const d = 0.6 + (i / Math.max(1, n - 1)) * (this.top * 0.88);
      pts.push(new THREE.Vector3(this.slot.x + this.fallDir.x * d, 0.65, this.slot.z + this.fallDir.z * d));
    }
    return pts;
  }
  update(dt, cb, regrowthMult = 1) {
    if (this.state === 'gone') {
      this.timer -= dt * regrowthMult;
      if (this.timer < 0.6) this.stump.visible = false;
      if (this.timer <= 0) cb.respawn(this);
      return;
    }
    if ((this.giant || this.monolith) && this.alive) {
      this.halo.rotation.z += dt * 1.4;
      this.beacon.rotation.y += dt * 0.8;
    }
    if (this.state === 'growing') {
      this.timer += dt;
      const t = Math.min(1, this.timer / 0.55);
      const e = t === 1 ? 1 : 1 - Math.pow(2, -10 * t) * Math.cos(t * 10.5);
      this.body.scale.setScalar(Math.max(0.01, e));
      if (t >= 1) this.state = 'idle';
    }
    this.squashV += (-this.squash * 260 - this.squashV * 14) * dt;
    this.squash += this.squashV * dt;
    if (this.state === 'idle') {
      const s = THREE.MathUtils.clamp(this.squash * 0.04, -0.25, 0.25);
      this.body.scale.set(1 - s * 0.6, 1 + s, 1 - s * 0.6);
    }
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 3);
      this.leaves.rotation.z = Math.sin(this.shake * 40) * 0.08 * this.shake;
      this.leaves.rotation.x = Math.cos(this.shake * 33) * 0.06 * this.shake;
    }
    if (this.flash > 0) {
      this.flash -= dt;
      const mat = this.flash > 0 ? flashMat : this.trunkMat;
      for (const m of this.segs) m.material = mat;
    }
    if (this.state === 'falling') {
      this.fallVel += (2.4 + 9.5 * Math.sin(this.fallAngle)) * dt;
      this.fallAngle += this.fallVel * dt;
      const maxA = Math.PI / 2 * 0.96;
      if (this.fallAngle >= maxA) {
        this.fallAngle = maxA;
        if (!this.bounced) { this.bounced = true; this.fallVel = -this.fallVel * 0.22; cb.impact(this); }
        else { this.state = 'down'; this.timer = 0.24; }
      }
      _axis.set(this.fallDir.z, 0, -this.fallDir.x);
      _axis.applyAxisAngle(THREE.Object3D.DEFAULT_UP, -this.group.rotation.y);
      this.pivot.quaternion.setFromAxisAngle(_axis.normalize(), this.fallAngle);
    } else if (this.state === 'down') {
      this.timer -= dt;
      if (this.timer <= 0) {
        cb.broken(this);
        this.state = 'gone'; this.pivot.visible = false;
        this.timer = this.T.respawn;
      }
    }
  }
}

function biomeFor(x, z) {
  const a = Math.atan2(z, x);
  if (a > 0.45 && a < 2.2) return 'oak';
  if (a >= -0.45 && a <= 0.45) return 'meadow';
  if (a >= 2.2 || a <= -2.35) return 'crystal';
  return 'golden';
}

export function makeSlots() {
  const r = rng(4242);
  const slots = [
    { x: 2.8, z: 16.4, starter: true, biome: 'oak' },
    { x: -3.4, z: 16.8, biome: 'oak' },
    { x: -6.8, z: 12.6, biome: 'oak' }
  ];
  const avoid = [
    [-36, -18], [34, -24], [-30, 28], [38, 20],
    [-18, -38], [20, 38], [-42, 4], [-10.5, -6.8],
    [10.6, 6.2], [-10.4, 6.8], [0, -11.4],
    [14.4, 1.4], [-14.2, 2.7], [0.3, -14.5]
  ];
  let tries = 0;
  while (slots.length < 36 && tries < 5000) {
    tries++;
    const a = r() * Math.PI * 2, d = 13 + Math.sqrt(r()) * (ISLAND_R - 17.5);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.abs(d - 9.6) < 2) continue;
    if (slots.some(s => (s.x - x) ** 2 + (s.z - z) ** 2 < 4.9 ** 2)) continue;
    if (avoid.some(([ax, az]) => (ax - x) ** 2 + (az - z) ** 2 < 5.0 ** 2)) continue;
    slots.push({ x, z, biome: biomeFor(x, z) });
  }
  return slots;
}
export { TREE_ORDER };
