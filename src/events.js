// Mechanical Sky Crate parachute mini-event (100% inanimate: blocky wooden/gold supply crate).
import * as THREE from 'three';
import { box, merge, VC_MAT } from './geo.js';

export function createSkyCrate(scene) {
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const crateMesh = new THREE.Mesh(merge([
    box(1.5, 1.5, 1.5, 0xd99b44, 0, 0.75, 0),
    box(1.62, 0.22, 1.62, 0xffd84a, 0, 0.16, 0), box(1.62, 0.22, 1.62, 0xffd84a, 0, 1.34, 0),
    box(0.24, 1.56, 1.62, 0x7a4a26, 0, 0.75, 0), box(1.62, 1.56, 0.24, 0x7a4a26, 0, 0.75, 0),
    box(0.45, 0.45, 1.66, 0x37e2ff, 0, 0.75, 0, 0, 0, 0, false)
  ]), VC_MAT);
  crateMesh.castShadow = true; root.add(crateMesh);

  const chute = new THREE.Mesh(merge([
    box(3.4, 0.35, 3.4, 0xff5a4a, 0, 4.2, 0), box(2.4, 0.35, 2.4, 0xffffff, 0, 4.5, 0),
    box(0.06, 2.8, 0.06, 0xeeeeee, -1.1, 2.7, -1.1, 0, 0, -0.2),
    box(0.06, 2.8, 0.06, 0xeeeeee, 1.1, 2.7, -1.1, 0, 0, 0.2),
    box(0.06, 2.8, 0.06, 0xeeeeee, -1.1, 2.7, 1.1, 0, 0, -0.2),
    box(0.06, 2.8, 0.06, 0xeeeeee, 1.1, 2.7, 1.1, 0, 0, 0.2)
  ]), VC_MAT);
  root.add(chute);

  const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.55, 24), new THREE.MeshBasicMaterial({ color: 0x37e2ff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; root.add(ring);

  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.65, 34, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x5ff6ff, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }));
  beacon.position.y = 17; root.add(beacon);

  const C = { active: false, landed: false, pos: new THREE.Vector3(), hp: 3, maxHp: 3, ttl: 0, squash: 0, root };

  C.spawn = (x, z, hp) => {
    C.active = true; C.landed = false; C.hp = hp; C.maxHp = hp; C.ttl = 45; C.squash = 0;
    C.pos.set(x, 28, z);
    root.position.copy(C.pos);
    chute.visible = true; ring.visible = false; beacon.visible = true;
    root.visible = true;
  };
  C.hit = (dmg) => {
    if (!C.active || !C.landed) return false;
    C.hp -= dmg; C.squash = 1;
    if (C.hp <= 0) { C.active = false; root.visible = false; return true; }
    return false;
  };
  C.update = (dt, onLand) => {
    if (!C.active) return;
    if (!C.landed) {
      C.pos.y -= dt * 6.5;
      chute.rotation.z = Math.sin(C.pos.y * 0.5) * 0.14;
      if (C.pos.y <= 0) {
        C.pos.y = 0; C.landed = true;
        chute.visible = false; ring.visible = true;
        onLand && onLand(C.pos);
      }
      root.position.copy(C.pos);
    } else {
      C.ttl -= dt;
      ring.rotation.z += dt * 2.2;
      beacon.rotation.y += dt;
      if (C.squash > 0) {
        C.squash = Math.max(0, C.squash - dt * 6);
        const s = 1 + Math.sin(C.squash * Math.PI) * 0.25;
        crateMesh.scale.set(s, 1 / s, s);
      } else crateMesh.scale.set(1, 1, 1);
      if (C.ttl <= 0) { C.active = false; root.visible = false; }
    }
  };
  return C;
}
