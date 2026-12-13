// Shared low-level 3D helpers: merged vertex-coloured box builders, gears, textures.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _c = new THREE.Color();

// Build a box geometry baked with a vertex colour and transform.
export function box(w, h, d, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shade = true) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  g.translate(x, y, z);
  return paint(g, color, shade);
}
export function cyl(rt, rb, h, seg, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  g.translate(x, y, z);
  return paint(g, color, true);
}
export function cone(r, h, seg, color, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.ConeGeometry(r, h, seg);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return paint(g, color, true);
}
// Paint all vertices with a colour; optional fake ambient-occlusion: darker toward bottom faces.
export function paint(g, color, shade = true) {
  _c.set(color);
  const pos = g.attributes.position, nrm = g.attributes.normal;
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    let k = 1;
    if (shade && nrm) { const ny = nrm.getY(i); k = ny > 0.5 ? 1.06 : ny < -0.5 ? 0.72 : 0.94; }
    arr[i * 3] = Math.min(1, _c.r * k); arr[i * 3 + 1] = Math.min(1, _c.g * k); arr[i * 3 + 2] = Math.min(1, _c.b * k);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (g.index) return g.toNonIndexed();
  return g;
}
export function merge(list) {
  const clean = list.map(g => {
    const n = g.index ? g.toNonIndexed() : g;
    if (!n.attributes.uv) {
      n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2));
    }
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(k)) n.deleteAttribute(k);
    return n;
  });
  const m = mergeGeometries(clean, false);
  m.computeBoundingSphere();
  return m;
}

// Toothed gear geometry (lying in XY plane, axis Z).
export function gearGeometry(r, thick, teeth, color, hubColor) {
  const parts = [cyl(r, r, thick, Math.max(12, teeth * 2), color, 0, 0, 0, Math.PI / 2)];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    parts.push(box(r * 0.32, r * 0.3, thick, color, Math.cos(a) * (r + r * 0.1), Math.sin(a) * (r + r * 0.1), 0, 0, 0, a));
  }
  parts.push(cyl(r * 0.35, r * 0.35, thick * 1.4, 10, hubColor || 0x333333, 0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    parts.push(box(r * 0.22, r * 0.22, thick * 1.1, 0x222222, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 0));
  }
  return merge(parts);
}

// Small procedural "stud grid" texture for Roblox-like surfaces.
export function gridTexture(base = '#6fcf4f', line = 'rgba(0,0,0,0.07)', size = 64, cells = 2, noise = 0.05) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  const n = size / cells;
  for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) {
    const v = (Math.random() - 0.5) * noise;
    g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    g.fillRect(x * n, y * n, n, n);
  }
  g.strokeStyle = line; g.lineWidth = 2;
  for (let i = 0; i <= cells; i++) {
    g.beginPath(); g.moveTo(i * n, 0); g.lineTo(i * n, size); g.stroke();
    g.beginPath(); g.moveTo(0, i * n); g.lineTo(size, i * n); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Seeded RNG for deterministic layouts.
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const VC_MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
