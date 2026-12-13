// Mechanical Clockwork Sky Tower: floors, construction ghost, roof, crane & elevator.
import * as THREE from 'three';
import { box, cyl, cone, merge, gearGeometry, VC_MAT } from './geo.js';
import { floorStyle } from './economy.js';

export const PAD_H = 0.6;
export const FLOOR_H = 1.5;
export const floorWidth = n => Math.max(4.2, 8 - (n - 1) * 0.038);
export const floorBaseY = n => PAD_H + (n - 1) * FLOOR_H;
export const towerTopY = floors => PAD_H + floors * FLOOR_H;

const PAL = {
  wood:    { wall: 0xd09252, dark: 0x8a5a2b, trim: 0x6b4426, win: 0xffe9a8, slab: 0x7a4a26 },
  stone:   { wall: 0xc4beb2, dark: 0x8e897f, trim: 0x77726a, win: 0x9fd8ff, slab: 0x7d786f },
  steel:   { wall: 0x9db0c2, dark: 0x5c6b78, trim: 0xf0b429, win: 0xc8eeff, slab: 0x46525c },
  glass:   { wall: 0x6fd0ff, dark: 0x2f86c0, trim: 0xf4f8fb, win: 0xd8f7ff, slab: 0xe3ebf1 },
  crystal: { wall: 0xfff0c0, dark: 0xe0ae3a, trim: 0xffcf3a, win: 0xb48cff, slab: 0xc99a2e },
  orbital: { wall: 0xf3f6ff, dark: 0x6d7cff, trim: 0x37e2ff, win: 0x26305a, slab: 0x9aa6c9 }
};
export const STYLE_NAMES = { wood: 'Timber', stone: 'Stone', steel: 'Steel', glass: 'Glass', crystal: 'Golden Crystal', orbital: 'Orbital Spire' };
const glowMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.22 });

function floorGeometry(n) {
  const st = floorStyle(n), P = PAL[st];
  const w = floorWidth(n), h = FLOOR_H, half = w / 2;
  const p = [];
  const coreH = h - 0.22, cy = 0.22 + coreH / 2;
  p.push(box(w + 0.35, 0.22, w + 0.35, P.slab, 0, 0.11, 0));
  p.push(box(w - 0.4, coreH, w - 0.4, st === 'glass' ? P.win : P.wall, 0, cy, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(box(0.5, coreH, 0.5, st === 'steel' || st === 'crystal' ? P.trim : P.dark, sx * (half - 0.2), cy, sz * (half - 0.2)));
  const faceD = (w - 0.4) / 2 + 0.03;
  const nWin = w > 6 ? 3 : 2;
  for (let f = 0; f < 4; f++) {
    const ang = f * Math.PI / 2;
    const cs = Math.cos(ang), sn = Math.sin(ang);
    const place = (lx, y, d, bw, bh, bd, col) => {
      // lx = along-face offset; d = outward distance
      const x = cs * lx + sn * d, z = -sn * lx + cs * d;
      p.push(box(bw, bh, bd, col, x, y, z, 0, ang, 0));
    };
    for (let i = 0; i < nWin; i++) {
      const lx = (i - (nWin - 1) / 2) * (w - 1.4) / nWin;
      if (st === 'glass') place(lx, cy, faceD, 0.08, coreH, 0.08, P.trim);
      else place(lx, cy + 0.05, faceD, 0.72, 0.62, 0.06, P.win);
      if (st === 'wood') place(lx, cy - 0.38, faceD + 0.02, 0.86, 0.1, 0.06, P.trim);
    }
    if (st === 'wood') { place(0, 0.4, faceD, w - 0.6, 0.08, 0.04, P.dark); place(0, h - 0.1, faceD, w - 0.6, 0.08, 0.04, P.dark); }
    if (st === 'stone') { for (let i = 0; i < 3; i++) place((i - 1) * (w - 1.5) / 2.4 + 0.35, 0.36 + (i % 2) * (coreH - 0.3), faceD + 0.02, 0.7, 0.22, 0.08, P.dark); }
    if (st === 'steel') { place(0, cy - 0.45, faceD + 0.02, w - 0.5, 0.14, 0.1, P.trim); place(0, h - 0.06, faceD, w - 0.4, 0.12, 0.1, P.dark); }
    if (st === 'glass') place(0, h - 0.08, faceD, w - 0.4, 0.12, 0.08, P.trim);
    if (st === 'crystal') { place(0, cy - 0.42, faceD + 0.02, w - 0.5, 0.12, 0.08, P.trim); place(0, h - 0.06, faceD + 0.02, w - 0.5, 0.12, 0.08, P.trim); }
    if (st === 'orbital') place(0, cy - 0.4, faceD + 0.03, w - 0.4, 0.16, 0.1, P.trim);
  }
  if (st === 'crystal') {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const g = new THREE.OctahedronGeometry(0.32); g.scale(1, 1.8, 1); g.translate(sx * (half - 0.2), h + 0.1, sz * (half - 0.2));
      p.push(colorize(g, P.win));
    }
  }
  if (n % 5 === 0) { // balcony ring
    p.push(box(w + 1.1, 0.16, w + 1.1, P.dark, 0, 0.1, 0));
  }
  if (n % 10 === 0) { // beacon posts
    for (const sx of [-1, 1]) p.push(box(0.18, 0.7, 0.18, P.trim, sx * (half + 0.3), 0.5, half + 0.3), box(0.3, 0.3, 0.3, 0xff4a3a, sx * (half + 0.3), 0.95, half + 0.3));
  }
  return merge(p);
}
function colorize(g, color) {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}

function latticeTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = '#ffc21a'; g.lineWidth = 7;
  g.strokeRect(3, 0, 58, 64);
  g.lineWidth = 5; g.beginPath(); g.moveTo(4, 0); g.lineTo(60, 64); g.moveTo(60, 0); g.lineTo(4, 64); g.stroke();
  g.strokeStyle = '#e09a00'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 2); g.lineTo(64, 2); g.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createTower(scene) {
  const T = { floors: [], gears: [], anims: [], count: 0 };
  const root = new THREE.Group(); scene.add(root);

  // ---- Gear-shaped construction pad ----
  const padParts = [cyl(7.4, 7.6, PAD_H, 32, 0x9aa2ab, 0, PAD_H / 2, 0)];
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    padParts.push(box(1.4, PAD_H * 0.9, 1.2, 0x8a929b, Math.cos(a) * 7.9, PAD_H * 0.45, Math.sin(a) * 7.9, 0, -a, 0));
  }
  for (let i = 0; i < 32; i++) {
    const a = i / 32 * Math.PI * 2;
    padParts.push(box(1.3, 0.05, 0.5, i % 2 ? 0x222222 : 0xffc21a, Math.cos(a) * 6.8, PAD_H + 0.02, Math.sin(a) * 6.8, 0, -a + Math.PI / 2, 0, false));
  }
  const pad = new THREE.Mesh(merge(padParts), VC_MAT); pad.receiveShadow = true; pad.castShadow = true;
  root.add(pad);

  const gearGeo = gearGeometry(0.75, 0.22, 10, 0xd9a93a, 0x6b5320);

  function makeFloor(n) {
    const st = floorStyle(n);
    const mat = (st === 'glass' || st === 'crystal' || st === 'orbital') ? glowMat : VC_MAT;
    const m = new THREE.Mesh(floorGeometry(n), mat);
    m.castShadow = true; m.receiveShadow = true;
    m.position.y = floorBaseY(n);
    if (n > 85) m.rotation.y = (n - 85) * 0.07;
    root.add(m);
    const rec = { mesh: m, gears: [] };
    if (n === 1 || n % 3 === 0) {
      const w = floorWidth(n);
      for (const s of [1, -1]) {
        const g = new THREE.Mesh(gearGeo, VC_MAT);
        g.position.set(s * (w / 2 - 0.12), FLOOR_H * 0.55, 0); g.rotation.y = Math.PI / 2;
        g.userData.dir = s; m.add(g); rec.gears.push(g); T.gears.push(g);
      }
    }
    return rec;
  }

  // ---- Roof cap that rides on top ----
  const roof = new THREE.Group(); root.add(roof);
  const roofMeshes = {};
  const roofBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial({ color: 0xff3b2f }));
  roof.add(roofBeacon);
  function roofFor(st) {
    if (roofMeshes[st]) return roofMeshes[st];
    const P = PAL[st]; let g;
    if (st === 'orbital') g = merge([cyl(0.9, 1.6, 0.6, 8, P.slab, 0, 0.3, 0), cone(0.6, 7, 8, P.wall, 0, 4.0, 0), cyl(2.6, 2.6, 0.18, 24, P.trim, 0, 2.2, 0), cyl(1.9, 1.9, 0.2, 24, P.dark, 0, 2.2, 0)]);
    else if (st === 'crystal') g = merge([box(3.2, 0.4, 3.2, P.dark, 0, 0.2, 0), cone(2.0, 3.2, 4, P.trim, 0, 2.0, 0, Math.PI / 4), colorize(new THREE.OctahedronGeometry(0.6).translate(0, 4.0, 0), P.win)]);
    else g = merge([box(3.4, 0.35, 3.4, P.slab, 0, 0.17, 0), cone(2.6, 2.2, 4, st === 'wood' ? 0xd2463a : P.dark, 0, 1.45, 0, Math.PI / 4), box(0.25, 1.4, 0.25, 0x555555, 0, 3.0, 0)]);
    const m = new THREE.Mesh(g, glowMat); m.castShadow = true; roofMeshes[st] = m; roof.add(m); return m;
  }
  let roofY = towerTopY(1), roofTargetY = roofY;

  // ---- Construction ghost ----
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false });
  const ghostEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), ghostMat);
  const fillMat = new THREE.MeshLambertMaterial({ color: 0xffc21a, transparent: true, opacity: 0.75, emissive: 0xffa000, emissiveIntensity: 0.4 });
  const fill = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), fillMat);
  const ghostG = new THREE.Group(); ghostG.add(ghost, ghostEdges, fill); root.add(ghostG);
  // scaffold poles (4 thin corner posts positioned dynamically so thickness stays crisp)
  const poleGeo = box(0.14, 1, 0.14, 0xffc21a);
  const poles = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const p = new THREE.Mesh(poleGeo, VC_MAT);
    p.userData = { sx, sz };
    ghostG.add(p);
    return p;
  });

  // ---- Crane ----
  const crane = new THREE.Group(); crane.position.set(9.2, 0, -9.2); root.add(crane);
  const latTex = latticeTexture();
  const mastMat = new THREE.MeshLambertMaterial({ map: latTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
  const mast = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1, 1.2), mastMat); mast.castShadow = true; crane.add(mast);
  const craneBase = new THREE.Mesh(merge([box(3, 0.6, 3, 0x6b6f75, 0, 0.3, 0), box(2.2, 0.5, 2.2, 0x3a3d42, 0, 0.85, 0)]), VC_MAT); crane.add(craneBase);
  const slew = new THREE.Group(); crane.add(slew);
  const jibLen = 15;
  slew.add(new THREE.Mesh(merge([
    box(1.4, 1.2, 1.4, 0xffc21a, 0, 0.6, 0), box(1.0, 0.9, 1.1, 0x9fd8ff, 0.9, 0.7, 0),
    box(jibLen, 0.5, 0.6, 0xffc21a, jibLen / 2, 1.45, 0), box(jibLen, 0.08, 0.7, 0xe09a00, jibLen / 2, 1.18, 0),
    box(6, 0.5, 0.6, 0xffc21a, -3, 1.45, 0), box(1.6, 1.4, 1.2, 0x6b6f75, -5.4, 0.9, 0),
    box(0.4, 3.2, 0.4, 0xffc21a, 0, 3.0, 0), box(jibLen * 0.8, 0.06, 0.06, 0x333333, jibLen * 0.4, 3.0, 0, 0, 0, -0.17),
    box(6.2, 0.06, 0.06, 0x333333, -3, 3.0, 0, 0, 0, 0.42)
  ]), VC_MAT));
  slew.children[0].castShadow = true;
  const trolley = new THREE.Group(); slew.add(trolley); trolley.position.set(12, 1.15, 0);
  trolley.add(new THREE.Mesh(merge([box(0.9, 0.3, 0.9, 0x444444)]), VC_MAT));
  const cable = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1, 0.06), new THREE.MeshBasicMaterial({ color: 0x222222 }));
  trolley.add(cable);
  const hook = new THREE.Mesh(merge([box(0.8, 0.5, 0.6, 0xff5a3a, 0, 0, 0), box(0.18, 0.6, 0.18, 0x444444, 0, -0.5, 0), box(0.5, 0.15, 0.18, 0x444444, 0.16, -0.8, 0)]), VC_MAT);
  trolley.add(hook);
  let mastH = towerTopY(1) + 8;

  // ---- External glass elevator ----
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1, 0.25), new THREE.MeshLambertMaterial({ color: 0x5c6b78 }));
  rail.position.set(-0.7, 0, 4.75); root.add(rail);
  const rail2 = rail.clone(); rail2.position.x = 0.7; root.add(rail2);
  const elevator = new THREE.Mesh(merge([
    box(1.6, 0.18, 1.2, 0x5c6b78, 0, 0.09, 0), box(1.6, 0.18, 1.2, 0x5c6b78, 0, 1.6, 0),
    box(0.1, 1.5, 0.1, 0xf0b429, -0.75, 0.85, 0.55), box(0.1, 1.5, 0.1, 0xf0b429, 0.75, 0.85, 0.55),
    box(0.1, 1.5, 0.1, 0xf0b429, -0.75, 0.85, -0.55), box(0.1, 1.5, 0.1, 0xf0b429, 0.75, 0.85, -0.55),
    box(1.5, 1.4, 0.04, 0xbfeaff, 0, 0.85, 0.58)
  ]), glowMat);
  elevator.position.set(0, PAD_H, 5.1); root.add(elevator);
  T.elevator = elevator;

  T.hookPos = new THREE.Vector3();
  T.root = root;

  T.setFloors = (n) => {
    for (const f of T.floors) { root.remove(f.mesh); f.mesh.geometry.dispose(); }
    T.floors = []; T.gears.length = 0; T.anims.length = 0;
    for (let i = 1; i <= n; i++) T.floors.push(makeFloor(i));
    T.count = n; roofY = roofTargetY = towerTopY(n); mastH = roofY + 8;
    updateRoofStyle();
  };
  function updateRoofStyle() {
    const st = floorStyle(T.count);
    for (const k in roofMeshes) roofMeshes[k].visible = false;
    roofFor(st).visible = true;
    roofBeacon.position.y = st === 'orbital' ? 7.8 : st === 'crystal' ? 4.8 : 3.9;
  }
  T.addFloor = () => {
    T.count++;
    const rec = makeFloor(T.count);
    T.floors.push(rec);
    T.anims.push({ m: rec.mesh, t: 0, y: floorBaseY(T.count) });
    roofTargetY = towerTopY(T.count);
    updateRoofStyle();
    return rec;
  };
  T.topY = () => towerTopY(T.count);

  let time = 0;
  T.update = (dt, ghostFrac, building) => {
    time += dt;
    // floor drop-in anims
    for (let i = T.anims.length - 1; i >= 0; i--) {
      const a = T.anims[i]; a.t += dt;
      const k = Math.min(1, a.t / 0.45);
      const drop = (1 - k) * (1 - k) * 3.2;
      a.m.position.y = a.y + drop;
      const sq = k < 1 ? 1 + Math.sin(k * Math.PI * 2) * 0.12 * (1 - k) : 1;
      a.m.scale.set(1 + (sq - 1) * -0.5, sq, 1 + (sq - 1) * -0.5);
      if (k >= 1) { a.m.scale.set(1, 1, 1); a.m.position.y = a.y; T.anims.splice(i, 1); }
    }
    for (const g of T.gears) g.rotation.x += dt * 1.6 * g.userData.dir;
    roofY += (roofTargetY - roofY) * Math.min(1, dt * 8);
    roof.rotation.y += dt * (T.count > 85 ? 0.6 : 0);
    roofBeacon.material.color.setHex(Math.sin(time * 4) > 0 ? 0xff3b2f : 0x661510);
    // ghost of next floor
    const nn = T.count + 1, w = floorWidth(nn);
    const showGhost = building || ghostFrac > 0.01;
    ghostG.visible = showGhost;
    ghostG.position.y = roofY;
    ghost.scale.set(w, FLOOR_H, w); ghost.position.y = FLOOR_H / 2;
    ghostEdges.scale.copy(ghost.scale); ghostEdges.position.copy(ghost.position);
    const f = Math.max(0.001, Math.min(1, ghostFrac));
    fill.scale.set(w - 0.5, FLOOR_H * f, w - 0.5); fill.position.y = FLOOR_H * f / 2;
    fillMat.emissiveIntensity = building ? 0.6 + Math.sin(time * 18) * 0.3 : 0.35;
    for (const p of poles) {
      p.position.set(p.userData.sx * (w / 2 + 0.32), FLOOR_H * 0.56, p.userData.sz * (w / 2 + 0.32));
      p.scale.y = FLOOR_H * 1.12;
    }
    ghostEdges.material.opacity = 0.5 + Math.sin(time * 5) * 0.3;
    // roof sits cleanly on the completed top, rising smoothly during construction
    const lift = building ? FLOOR_H * f : (showGhost ? FLOOR_H * f * 0.25 : 0);
    roof.position.y = roofY + lift;
    // crane follows
    const targetMast = roofY + FLOOR_H + 9;
    mastH += (targetMast - mastH) * Math.min(1, dt * 3);
    mast.scale.y = mastH; mast.position.y = mastH / 2;
    latTex.repeat.set(1, mastH / 1.2);
    slew.position.y = mastH;
    const swing = building ? Math.sin(time * 3) * 0.12 : Math.sin(time * 0.5) * 0.05;
    slew.rotation.y = -Math.PI * 0.75 + swing; // jib (+x) points at tower centre
    const distToCenter = Math.hypot(9.2, 9.2);
    trolley.position.x = distToCenter + Math.sin(time * 0.9) * 0.4;
    const hookDrop = Math.max(2, 1.15 + mastH - (roofY + lift + 5.2)) + (building ? Math.sin(time * 6) * 0.35 : Math.sin(time * 1.3) * 0.15);
    cable.scale.y = hookDrop; cable.position.y = -hookDrop / 2;
    hook.position.y = -hookDrop - 0.25;
    hook.getWorldPosition(T.hookPos);
    // rails / elevator
    const top = roofY + lift;
    rail.scale.y = top; rail.position.y = top / 2; rail2.scale.y = top; rail2.position.y = top / 2;
  };
  return T;
}
