// Instanced particle pools (1 draw call each): wood chips, dust, sparkles, leaves, flying logs.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();

export class Pool {
  constructor(scene, geo, mat, max, opts = {}) {
    this.max = max;
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = !!opts.shadow;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.p = [];
    for (let i = 0; i < max; i++) this.p.push({ alive: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0, max: 1, size: 1, grav: 0, drag: 0, floor: 0, shrink: true });
    this.cursor = 0;
    this.gravity = opts.gravity ?? -22;
  }
  spawn(pos, vel, color, size = 1, life = 1, o = {}) {
    let p = null;
    for (let k = 0; k < this.max; k++) { const i = (this.cursor + k) % this.max; if (!this.p[i].alive) { p = this.p[i]; this.cursor = i + 1; break; } }
    if (!p) { p = this.p[this.cursor % this.max]; this.cursor++; }
    p.alive = true; p.pos.copy(pos); p.vel.copy(vel); p.life = life; p.max = life; p.size = size;
    p.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    p.spin.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
    p.grav = o.grav ?? this.gravity; p.drag = o.drag ?? 0.6; p.floor = o.floor ?? 0.05; p.shrink = o.shrink ?? true;
    p.color = color;
    return p;
  }
  update(dt) {
    let n = 0;
    for (const p of this.p) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; continue; }
      p.vel.y += p.grav * dt;
      p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt));
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < p.floor && p.floor > -50) { p.pos.y = p.floor; p.vel.y *= -0.35; p.vel.x *= 0.6; p.vel.z *= 0.6; p.spin.multiplyScalar(0.5); }
      p.rot.addScaledVector(p.spin, dt);
      const k = p.shrink ? Math.min(1, p.life / (p.max * 0.35)) : 1;
      _q.setFromEuler(_e.set(p.rot.x, p.rot.y, p.rot.z));
      _s.setScalar(p.size * k);
      _m.compose(p.pos, _q, _s);
      this.mesh.setMatrixAt(n, _m);
      _c.set(p.color); this.mesh.instanceColor.setXYZ(n, _c.r, _c.g, _c.b);
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
}

// Logs that fly along a bezier arc into the crane hook, then pay out.
export class LogFlights {
  constructor(scene, max = 160) {
    const geo = new THREE.BoxGeometry(0.42, 0.42, 1.25);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.count = 0;
    scene.add(this.mesh);
    this.max = max; this.list = [];
  }
  get full() { return this.list.length >= this.max; }
  launch(from, color, payload, delay = 0) {
    if (this.full) return false;
    this.list.push({ a: from.clone(), t: -delay, dur: 1, color, payload, spin: Math.random() * 6, hop: new THREE.Vector3((Math.random() - 0.5) * 3, 3 + Math.random() * 2, (Math.random() - 0.5) * 3) });
    return true;
  }
  update(dt, target, onArrive) {
    let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const L = this.list[i];
      L.t += dt;
      let pos;
      if (L.t < 0) { pos = L.a; }
      else {
        if (L.dur === 1 && !L.set) { // compute duration once launched
          const d = L.a.distanceTo(target); L.dur = 0.75 + Math.sqrt(d) * 0.12; L.set = true;
        }
        const k = Math.min(1, L.t / L.dur);
        // phase 1: pop up (first 25%), then magnetic arc
        const e = k * k * (3 - 2 * k);
        const ctrl = _p.copy(L.a).add(L.hop); ctrl.y += Math.max(4, (target.y - L.a.y) * 0.35);
        const u = 1 - e;
        pos = new THREE.Vector3(
          u * u * L.a.x + 2 * u * e * ctrl.x + e * e * target.x,
          u * u * L.a.y + 2 * u * e * ctrl.y + e * e * target.y,
          u * u * L.a.z + 2 * u * e * ctrl.z + e * e * target.z
        );
        if (k >= 1) { onArrive(L.payload, target); this.list.splice(i, 1); continue; }
      }
      L.spin += dt * 9;
      const sc = L.t < 0 ? 1 : 1 - Math.max(0, (L.t / L.dur) - 0.85) * 4;
      _q.setFromEuler(_e.set(L.spin, L.spin * 0.7, 0));
      _s.setScalar(Math.max(0.1, sc));
      _m.compose(pos, _q, _s);
      this.mesh.setMatrixAt(n, _m);
      _c.set(L.color); this.mesh.instanceColor.setXYZ(n, _c.r, _c.g, _c.b);
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
