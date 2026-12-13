// The floating mechanical cutting tool (player avatar) and Auto-Lumberjack Drones.
import * as THREE from 'three';
import { box, cyl, merge, gearGeometry, VC_MAT } from './geo.js';

const glow = new THREE.MeshBasicMaterial({ color: 0x5ff6ff });
const glowGold = new THREE.MeshBasicMaterial({ color: 0xffd84a });

function axeModel() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(merge([
    box(0.18, 1.7, 0.18, 0x8a5a2b, 0, 0.1, 0),
    box(0.26, 0.2, 0.26, 0x444444, 0, -0.55, 0), box(0.26, 0.2, 0.26, 0x444444, 0, 0.5, 0),
    box(0.95, 0.62, 0.16, 0xb8c3cc, 0.42, 0.72, 0),
    box(0.16, 0.78, 0.18, 0xeef4f8, 0.94, 0.72, 0),
    box(0.3, 0.4, 0.22, 0x5c6b78, -0.15, 0.72, 0)
  ]), VC_MAT);
  body.castShadow = true; g.add(body);
  const gear = new THREE.Mesh(gearGeometry(0.28, 0.12, 8, 0xd9a93a, 0x6b5320), VC_MAT);
  gear.position.set(0, -0.15, 0.12); g.add(gear);
  g.userData.gear = gear;
  return g;
}
function chainsawModel() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(merge([
    box(0.7, 0.55, 0.42, 0xff7a1a, 0, 0, 0), box(0.5, 0.2, 0.44, 0x333333, 0, 0.32, 0),
    box(0.15, 0.4, 0.3, 0x333333, -0.3, 0.42, 0),
    box(1.45, 0.24, 0.07, 0xc9d2da, 1.05, -0.05, 0)
  ]), VC_MAT);
  body.castShadow = true; g.add(body);
  const chain = new THREE.Mesh(merge(Array.from({ length: 12 }, (_, i) => box(0.1, 0.07, 0.1, 0x222222, 0.4 + i * 0.12, (i % 2 ? 0.16 : -0.26), 0))), VC_MAT);
  g.add(chain); g.userData.chain = chain;
  g.rotation.z = -0.15;
  return g;
}
function plasmaModel() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(merge([
    box(0.8, 0.42, 0.42, 0xf3f6ff, 0, 0, 0), box(0.82, 0.12, 0.44, 0x6d7cff, 0, 0.12, 0),
    cyl(0.16, 0.22, 0.4, 8, 0x37e2ff, 0.55, 0, 0, 0, 0, Math.PI / 2),
    box(0.3, 0.3, 0.5, 0x5c6b78, -0.42, 0, 0)
  ]), VC_MAT);
  body.castShadow = true; g.add(body);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.12), glow);
  blade.position.set(1.4, 0, 0); g.add(blade); g.userData.blade = blade;
  return g;
}

export function createTool(scene) {
  const P = {
    pos: new THREE.Vector3(0, 0, 14.5), vel: new THREE.Vector3(), facing: 0,
    swing: 0, swingT: 1, tier: null
  };
  const root = new THREE.Group(); scene.add(root);
  const hover = new THREE.Group(); root.add(hover);
  // propeller hub (mechanical hover drone)
  const hub = new THREE.Mesh(merge([cyl(0.3, 0.38, 0.3, 10, 0x5c6b78, 0, 0, 0), box(0.12, 0.5, 0.12, 0x444444, 0, -0.35, 0)]), VC_MAT);
  hub.position.y = 1.45; hover.add(hub);
  const rotor = new THREE.Mesh(merge([box(1.9, 0.05, 0.2, 0x333333), box(0.2, 0.05, 1.9, 0x333333), cyl(0.12, 0.12, 0.12, 8, 0xff5a3a)]), VC_MAT);
  rotor.position.y = 1.65; hover.add(rotor);
  // swing pivot holds the tool model
  const pivot = new THREE.Group(); pivot.position.y = 0.95; hover.add(pivot);
  const models = { axe: axeModel(), chainsaw: chainsawModel(), plasma: plasmaModel() };
  for (const k in models) { models[k].visible = false; pivot.add(models[k]); }
  // ground marker ring
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; root.add(ring);
  // reach indicator (dashed circle)
  const reach = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false }));
  reach.rotation.x = -Math.PI / 2; reach.position.y = 0.05; root.add(reach);
  // plasma beam
  const beam = new THREE.Mesh(new THREE.BoxGeometry(1, 0.08, 0.08), glow); beam.visible = false; scene.add(beam);
  // move target marker
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.6, 20), new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.9, depthWrite: false }));
  marker.rotation.x = -Math.PI / 2; marker.position.y = 0.07; marker.visible = false; scene.add(marker);

  P.root = root; P.marker = marker;
  P.setTier = (id) => {
    if (P.tier === id) return;
    P.tier = id;
    for (const k in models) models[k].visible = k === id;
    P.popT = 0.5;
  };
  P.setReach = (r) => reach.scale.setScalar(r);
  P.startSwing = (dur) => { P.swingT = 0; P.swingDur = dur; };
  P.frenzy = false;
  let time = 0;
  P.update = (dt, target, cutting) => {
    time += dt;
    root.position.copy(P.pos);
    // smooth face toward target or velocity
    let want = P.facing;
    if (target) want = Math.atan2(target.x - P.pos.x, target.z - P.pos.z) - Math.PI / 2;
    else if (P.vel.lengthSq() > 0.5) want = Math.atan2(P.vel.x, P.vel.z) - Math.PI / 2;
    let d = want - P.facing; d = Math.atan2(Math.sin(d), Math.cos(d));
    P.facing += d * Math.min(1, dt * 12);
    hover.rotation.y = P.facing;
    hover.position.y = 0.25 + Math.sin(time * 3) * 0.12;
    // tilt with velocity
    hover.rotation.z = THREE.MathUtils.clamp(-P.vel.length() * 0.02, -0.25, 0.25);
    rotor.rotation.y += dt * (cutting ? 40 : 26);
    // swing animation
    const m = models[P.tier];
    if (P.swingT < 1) P.swingT = Math.min(1, P.swingT + dt / P.swingDur);
    const s = P.swingT;
    if (P.tier === 'axe') {
      // wind-up (0..0.55) then fast strike (0.55..0.7) then recover
      let a;
      if (s < 0.55) a = -1.3 * (s / 0.55);
      else if (s < 0.7) a = -1.3 + 2.5 * ((s - 0.55) / 0.15);
      else a = 1.2 * (1 - (s - 0.7) / 0.3);
      pivot.rotation.set(0, 0, -a * 0.9);
      pivot.position.x = 0.2 + Math.max(0, a) * 0.3;
      if (m.userData.gear) m.userData.gear.rotation.z += dt * 8;
    } else if (P.tier === 'chainsaw') {
      pivot.rotation.set(0, 0, cutting ? -0.35 + Math.sin(time * 60) * 0.03 : Math.sin(time * 2) * 0.1);
      pivot.position.x = cutting ? 0.6 + Math.sin(time * 70) * 0.03 : 0.2;
      m.userData.chain.position.x = ((time * 6) % 0.24);
    } else if (P.tier === 'plasma') {
      pivot.rotation.set(0, 0, cutting ? -0.25 : Math.sin(time * 2) * 0.1);
      pivot.position.x = cutting ? 0.5 : 0.2;
      m.userData.blade.scale.set(1, 1 + Math.sin(time * 50) * 0.3, 1 + Math.sin(time * 43) * 0.3);
      m.userData.blade.material = P.frenzy ? glowGold : glow;
    }
    if (P.popT > 0) { P.popT -= dt; const k = 1 + Math.sin((0.5 - P.popT) * 12) * P.popT; pivot.scale.setScalar(k); } else pivot.scale.setScalar(1);
    // beam for plasma
    if (P.tier === 'plasma' && cutting && target) {
      beam.visible = true;
      const from = new THREE.Vector3(); m.userData.blade.getWorldPosition(from);
      const to = new THREE.Vector3(target.x, 1.0, target.z);
      const len = from.distanceTo(to);
      beam.position.copy(from).lerp(to, 0.5); beam.lookAt(to); beam.rotateY(Math.PI / 2);
      beam.scale.set(len, 1 + Math.sin(time * 60) * 0.4, 1 + Math.sin(time * 60) * 0.4);
      beam.material = P.frenzy ? glowGold : glow;
    } else beam.visible = false;
    ring.material.opacity = 0.4 + Math.sin(time * 4) * 0.15;
    if (marker.visible) { marker.rotation.z += dt * 3; marker.scale.setScalar(1 + Math.sin(time * 8) * 0.1); }
  };
  return P;
}

// ---- Drones ----
const droneGeo = () => merge([
  box(0.7, 0.25, 0.7, 0xffc21a), box(0.4, 0.2, 0.4, 0x333333, 0, -0.2, 0),
  box(1.4, 0.08, 0.12, 0x5c6b78, 0, 0.05, 0, 0, Math.PI / 4, 0), box(1.4, 0.08, 0.12, 0x5c6b78, 0, 0.05, 0, 0, -Math.PI / 4, 0),
  box(0.14, 0.14, 0.14, 0x37e2ff, 0, 0, 0.36)
]);
export function createDrones(scene) {
  const list = [];
  let geo = null;
  const rotorGeo = merge([box(0.6, 0.03, 0.08, 0x222222), box(0.08, 0.03, 0.6, 0x222222)]);
  const sawGeo = gearGeometry(0.22, 0.05, 8, 0xc9d2da, 0x555555);
  function add() {
    geo = geo || droneGeo();
    const g = new THREE.Group();
    const body = new THREE.Mesh(geo, VC_MAT); body.castShadow = true; g.add(body);
    const rotors = [];
    for (const [x, z] of [[0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]]) {
      const r = new THREE.Mesh(rotorGeo, VC_MAT); r.position.set(x, 0.14, z); g.add(r); rotors.push(r);
    }
    const saw = new THREE.Mesh(sawGeo, VC_MAT); saw.position.set(0, -0.45, 0.2); g.add(saw);
    const a = list.length / 8 * Math.PI * 2;
    g.position.set(Math.cos(a) * 9, 6, Math.sin(a) * 9);
    scene.add(g);
    list.push({ g, rotors, saw, target: null, cd: Math.random(), home: new THREE.Vector3(Math.cos(a) * 9, 6, Math.sin(a) * 9), vel: new THREE.Vector3() });
  }
  return {
    list,
    setCount(n) { while (list.length < n) add(); while (list.length > n) { const d = list.pop(); scene.remove(d.g); } },
    update(dt, time, pickTarget, onHit) {
      for (const d of list) {
        if (!d.target || !d.target.alive) d.target = pickTarget(d);
        const goal = d.target ? new THREE.Vector3(d.target.slot.x, d.target.top * 0.5 + 1.2, d.target.slot.z + 0.0) : d.home;
        const off = new THREE.Vector3(Math.cos(time + d.home.x) * 1.4, 0, Math.sin(time + d.home.z) * 1.4);
        const to = goal.clone().add(off).sub(d.g.position);
        const dist = to.length();
        d.vel.lerp(to.multiplyScalar(2.2), Math.min(1, dt * 3));
        d.g.position.addScaledVector(d.vel, dt);
        d.g.position.y += Math.sin(time * 4 + d.home.x) * 0.01;
        d.g.rotation.y = Math.atan2(d.vel.x, d.vel.z);
        d.g.rotation.x = THREE.MathUtils.clamp(d.vel.length() * 0.03, 0, 0.35);
        for (const r of d.rotors) r.rotation.y += dt * 45;
        d.saw.rotation.z += dt * (d.target && dist < 3 ? 30 : 6);
        if (d.target && dist < 3.2) {
          d.cd -= dt;
          if (d.cd <= 0) { d.cd = 1.1; onHit(d, d.target); }
        }
      }
    }
  };
}
