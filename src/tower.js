// Textured Mechanical Clockwork Sky Tower: per-era procedural textures, working 3D clocks, Twin-Spire Ascension aura, iconic roofs & crane.
import * as THREE from 'three';
import { box, cyl, cone, merge, gearGeometry, VC_MAT } from './geo.js';
import { getTextures } from './textures.js';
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

function colorize(g, color) {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}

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
  if (n % 5 === 0) p.push(box(w + 1.15, 0.18, w + 1.15, P.dark, 0, 0.1, 0));
  if (n % 10 === 0) {
    for (const sx of [-1, 1]) p.push(box(0.18, 0.7, 0.18, P.trim, sx * (half + 0.3), 0.5, half + 0.3), box(0.3, 0.3, 0.3, 0xff4a3a, sx * (half + 0.3), 0.95, half + 0.3));
  }
  return merge(p);
}

function latticeTexture(hex = '#ffc21a') {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = hex; g.lineWidth = 7; g.strokeRect(3, 0, 58, 64);
  g.lineWidth = 5; g.beginPath(); g.moveTo(4, 0); g.lineTo(60, 64); g.moveTo(60, 0); g.lineTo(4, 64); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 2); g.lineTo(64, 2); g.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createTower(scene) {
  const M = getTextures().mats;
  const ERA_MAT = { wood: M.planks, stone: M.stone, steel: M.steel, glass: M.glass, crystal: M.crystal, orbital: M.orbital };
  const T = { floors: [], gears: [], clocks: [], anims: [], count: 0 };
  const root = new THREE.Group(); scene.add(root);

  // ---- Textured Gear-shaped construction pad ----
  const padParts = [cyl(7.4, 7.6, PAD_H, 32, 0xa2aab4, 0, PAD_H / 2, 0)];
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    padParts.push(box(1.4, PAD_H * 0.9, 1.2, 0x8a929b, Math.cos(a) * 7.9, PAD_H * 0.45, Math.sin(a) * 7.9, 0, -a, 0));
  }
  for (let i = 0; i < 32; i++) {
    const a = i / 32 * Math.PI * 2;
    padParts.push(box(1.3, 0.05, 0.5, i % 2 ? 0x222222 : 0xffc21a, Math.cos(a) * 6.8, PAD_H + 0.02, Math.sin(a) * 6.8, 0, -a + Math.PI / 2, 0, false));
  }
  const pad = new THREE.Mesh(merge(padParts), M.stone); pad.receiveShadow = true; pad.castShadow = true;
  root.add(pad);

  const gearGeo = gearGeometry(0.75, 0.22, 10, 0xd9a93a, 0x6b5320);
  const clockDialGeo = merge([
    cyl(0.62, 0.62, 0.14, 16, 0x6b5320, 0, 0, 0, Math.PI / 2),
    cyl(0.52, 0.52, 0.16, 16, 0xfff8e6, 0, 0, 0.02, Math.PI / 2)
  ]);
  const handMinGeo = box(0.06, 0.40, 0.06, 0x222222, 0, 0.16, 0.11);
  const handHrGeo = box(0.08, 0.26, 0.06, 0xd2463a, 0, 0.10, 0.13);

  function addClock(parent, z, ry) {
    const cg = new THREE.Group();
    cg.position.set(0, FLOOR_H * 0.56, z); cg.rotation.y = ry;
    cg.add(new THREE.Mesh(clockDialGeo, VC_MAT));
    const min = new THREE.Mesh(handMinGeo, VC_MAT);
    const hr = new THREE.Mesh(handHrGeo, VC_MAT);
    cg.add(min, hr); parent.add(cg);
    T.clocks.push({ min, hr });
  }

  function makeFloor(n) {
    const st = floorStyle(n);
    const m = new THREE.Mesh(floorGeometry(n), ERA_MAT[st] || M.planks);
    m.castShadow = true; m.receiveShadow = true;
    m.position.y = floorBaseY(n);
    if (n > 85) m.rotation.y = (n - 85) * 0.07;
    root.add(m);
    const rec = { mesh: m, gears: [] };
    const w = floorWidth(n);
    if (n === 1 || n % 3 === 0) {
      for (const s of [1, -1]) {
        const g = new THREE.Mesh(gearGeo, M.steel);
        g.position.set(s * (w / 2 - 0.12), FLOOR_H * 0.55, 0); g.rotation.y = Math.PI / 2;
        g.userData.dir = s; m.add(g); rec.gears.push(g); T.gears.push(g);
      }
    }
    if (n === 1 || n % 5 === 0) {
      addClock(m, -(w / 2 - 0.15), Math.PI);
      if (n > 1) addClock(m, (w / 2 - 0.15), 0);
    }
    return rec;
  }

  // ---- Iconic Clockwork Roof cap ----
  const roof = new THREE.Group(); root.add(roof);
  const roofMeshes = {};
  const roofGear = new THREE.Mesh(gearGeometry(0.9, 0.2, 10, 0xffcf3a, 0x7a5500), M.steel);
  roofGear.position.set(0, 1.5, 1.85);
  roof.add(roofGear);
  const roofBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), new THREE.MeshBasicMaterial({ color: 0xff3b2f }));
  roof.add(roofBeacon);

  // Ascension Twin-Spire Aura (shown after Orbital Ascension!)
  const auraRing = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.16, 8, 32), new THREE.MeshBasicMaterial({ color: 0xd08cff }));
  auraRing.rotation.x = Math.PI / 2; auraRing.position.y = 2.0; auraRing.visible = false;
  roof.add(auraRing);

  function roofFor(st) {
    if (roofMeshes[st]) return roofMeshes[st];
    const P = PAL[st]; let g;
    if (st === 'wood') {
      g = merge([
        box(5.6, 0.35, 5.6, 0x6b4426, 0, 0.18, 0),
        box(4.8, 0.75, 4.8, 0xb84032, 0, 0.72, 0),
        box(3.8, 0.75, 3.8, 0xd24c3c, 0, 1.46, 0),
        box(2.5, 0.65, 2.5, 0xe0604c, 0, 2.15, 0),
        box(1.1, 0.5, 1.1, 0xffc21a, 0, 2.72, 0),
        box(0.85, 1.6, 0.85, 0x8e897f, 1.7, 1.45, -1.5),
        box(1.05, 0.25, 1.05, 0x5c5852, 1.7, 2.35, -1.5),
        box(0.2, 1.1, 0.2, 0x555555, 0, 3.3, 0)
      ]);
    } else if (st === 'stone') {
      g = merge([
        box(5.2, 0.4, 5.2, P.slab, 0, 0.2, 0), box(4.2, 1.1, 4.2, P.wall, 0, 0.95, 0),
        cone(2.7, 2.2, 4, 0x456b96, 0, 2.6, 0, Math.PI / 4),
        box(0.7, 0.7, 0.7, P.dark, -2.1, 0.75, -2.1), box(0.7, 0.7, 0.7, P.dark, 2.1, 0.75, -2.1),
        box(0.7, 0.7, 0.7, P.dark, -2.1, 0.75, 2.1), box(0.7, 0.7, 0.7, P.dark, 2.1, 0.75, 2.1),
        box(0.22, 1.2, 0.22, 0xffc21a, 0, 4.1, 0)
      ]);
    } else if (st === 'steel') {
      g = merge([
        box(4.6, 0.35, 4.6, P.slab, 0, 0.18, 0), box(3.4, 1.0, 3.4, P.wall, 0, 0.85, 0),
        cyl(1.4, 1.8, 0.7, 8, P.trim, 0, 1.7, 0), box(0.26, 2.6, 0.26, P.dark, 0, 3.1, 0), box(2.6, 0.2, 0.2, P.trim, 0, 3.5, 0)
      ]);
    } else if (st === 'glass') {
      g = merge([
        box(4.4, 0.35, 4.4, P.trim, 0, 0.18, 0), cyl(1.9, 2.3, 1.5, 8, P.wall, 0, 1.1, 0),
        cone(1.9, 2.0, 8, P.win, 0, 2.85, 0), box(0.24, 1.4, 0.24, P.trim, 0, 4.3, 0)
      ]);
    } else if (st === 'crystal') {
      g = merge([
        box(3.6, 0.4, 3.6, P.dark, 0, 0.2, 0), cone(2.2, 3.2, 4, P.trim, 0, 2.0, 0, Math.PI / 4),
        colorize(new THREE.OctahedronGeometry(0.7).translate(0, 4.1, 0), P.win)
      ]);
    } else {
      g = merge([
        cyl(0.9, 1.6, 0.6, 8, P.slab, 0, 0.3, 0), cone(0.6, 7, 8, P.wall, 0, 4.0, 0),
        cyl(2.8, 2.8, 0.18, 24, P.trim, 0, 2.2, 0), cyl(2.0, 2.0, 0.2, 24, P.dark, 0, 2.2, 0)
      ]);
    }
    const m = new THREE.Mesh(g, ERA_MAT[st] || M.planks);
    m.castShadow = true; roofMeshes[st] = m; roof.add(m); return m;
  }
  let roofY = towerTopY(1), roofTargetY = roofY;

  const flashBeamMat = new THREE.MeshBasicMaterial({ color: 0xffe46b, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const flashBeam = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 24, 16, 1, true), flashBeamMat);
  flashBeam.visible = false; root.add(flashBeam);
  let flashT = 0;

  // ---- Construction ghost ----
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false });
  const ghostEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), ghostMat);
  const fillMat = new THREE.MeshLambertMaterial({ color: 0xffc21a, transparent: true, opacity: 0.75, emissive: 0xffa000, emissiveIntensity: 0.4 });
  const fill = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), fillMat);
  const ghostG = new THREE.Group(); ghostG.add(ghost, ghostEdges, fill); root.add(ghostG);
  const poleGeo = box(0.14, 1, 0.14, 0xffc21a);
  const poles = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
    const p = new THREE.Mesh(poleGeo, M.steel); p.userData = { sx, sz }; ghostG.add(p); return p;
  });

  // ---- Crane ----
  const crane = new THREE.Group(); crane.position.set(9.2, 0, -9.2); root.add(crane);
  let latTex = latticeTexture('#ffc21a');
  const mastMat = new THREE.MeshLambertMaterial({ map: latTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
  const mast = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1, 1.2), mastMat); mast.castShadow = true; crane.add(mast);
  const craneBase = new THREE.Mesh(merge([box(3, 0.6, 3, 0x6b6f75, 0, 0.3, 0), box(2.2, 0.5, 2.2, 0x3a3d42, 0, 0.85, 0)]), M.steel); crane.add(craneBase);
  const slew = new THREE.Group(); crane.add(slew);
  const jibLen = 15;
  const slewMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: getTextures().steel, roughness: 0.35, metalness: 0.3 });
  const slewMesh = new THREE.Mesh(merge([
    box(1.4, 1.2, 1.4, 0xffc21a, 0, 0.6, 0), box(1.0, 0.9, 1.1, 0x9fd8ff, 0.9, 0.7, 0),
    box(jibLen, 0.5, 0.6, 0xffc21a, jibLen / 2, 1.45, 0), box(jibLen, 0.08, 0.7, 0xe09a00, jibLen / 2, 1.18, 0),
    box(6, 0.5, 0.6, 0xffc21a, -3, 1.45, 0), box(1.6, 1.4, 1.2, 0x6b6f75, -5.4, 0.9, 0),
    box(0.4, 3.2, 0.4, 0xffc21a, 0, 3.0, 0), box(jibLen * 0.8, 0.06, 0.06, 0x333333, jibLen * 0.4, 3.0, 0, 0, 0, -0.17),
    box(6.2, 0.06, 0.06, 0x333333, -3, 3.0, 0, 0, 0, 0.42)
  ]), slewMat);
  slewMesh.castShadow = true; slew.add(slewMesh);
  const trolley = new THREE.Group(); slew.add(trolley); trolley.position.set(12, 1.15, 0);
  trolley.add(new THREE.Mesh(merge([box(0.9, 0.3, 0.9, 0x444444)]), M.steel));
  const cable = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1, 0.06), new THREE.MeshBasicMaterial({ color: 0x222222 }));
  trolley.add(cable);
  const hook = new THREE.Mesh(merge([box(0.8, 0.5, 0.6, 0xff5a3a, 0, 0, 0), box(0.18, 0.6, 0.18, 0x444444, 0, -0.5, 0), box(0.5, 0.15, 0.18, 0x444444, 0.16, -0.8, 0)]), M.steel);
  trolley.add(hook);
  let mastH = towerTopY(1) + 9;

  // ---- External glass elevator ----
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1, 0.25), new THREE.MeshLambertMaterial({ color: 0x5c6b78 }));
  rail.position.set(-0.7, 0, 4.75); root.add(rail);
  const rail2 = rail.clone(); rail2.position.x = 0.7; root.add(rail2);
  const elevator = new THREE.Mesh(merge([
    box(1.6, 0.18, 1.2, 0x5c6b78, 0, 0.09, 0), box(1.6, 0.18, 1.2, 0x5c6b78, 0, 1.6, 0),
    box(0.1, 1.5, 0.1, 0xf0b429, -0.75, 0.85, 0.55), box(0.1, 1.5, 0.1, 0xf0b429, 0.75, 0.85, 0.55),
    box(0.1, 1.5, 0.1, 0xf0b429, -0.75, 0.85, -0.55), box(0.1, 1.5, 0.1, 0xf0b429, 0.75, 0.85, -0.55),
    box(1.5, 1.4, 0.04, 0xbfeaff, 0, 0.85, 0.58)
  ]), M.glass);
  elevator.position.set(0, PAD_H, 5.1); root.add(elevator);
  T.elevator = elevator;

  T.hookPos = new THREE.Vector3();
  T.root = root;

  T.setSkin = (skin) => {
    const hex = '#' + skin.crane.toString(16).padStart(6, '0');
    const nt = latticeTexture(hex);
    if (latTex) latTex.dispose();
    latTex = nt; mastMat.map = latTex; mastMat.needsUpdate = true;
    slewMat.color.setHex(skin.id === 'classic' ? 0xffffff : skin.crane);
  };
  T.setAscended = (on) => { auraRing.visible = !!on; };

  T.setFloors = (n) => {
    for (const f of T.floors) { root.remove(f.mesh); f.mesh.geometry.dispose(); }
    T.floors = []; T.gears.length = 0; T.clocks.length = 0; T.anims.length = 0;
    for (let i = 1; i <= n; i++) T.floors.push(makeFloor(i));
    T.count = n; roofY = roofTargetY = towerTopY(n); mastH = roofY + 9;
    updateRoofStyle();
  };
  function updateRoofStyle() {
    const st = floorStyle(T.count);
    for (const k in roofMeshes) roofMeshes[k].visible = false;
    roofFor(st).visible = true;
    roofGear.visible = st === 'wood' || st === 'stone';
    roofBeacon.position.y = st === 'orbital' ? 7.8 : st === 'crystal' ? 5.0 : st === 'glass' ? 5.1 : st === 'steel' ? 4.6 : st === 'stone' ? 4.8 : 4.0;
  }
  T.addFloor = () => {
    T.count++;
    const rec = makeFloor(T.count);
    T.floors.push(rec);
    T.anims.push({ m: rec.mesh, t: 0, y: floorBaseY(T.count) });
    roofTargetY = towerTopY(T.count);
    updateRoofStyle();
    flashT = 0.65;
    flashBeam.position.y = roofTargetY + 9;
    flashBeam.visible = true;
    return rec;
  };
  T.topY = () => towerTopY(T.count);

  let time = 0;
  T.update = (dt, ghostFrac, building) => {
    time += dt;
    for (let i = T.anims.length - 1; i >= 0; i--) {
      const a = T.anims[i]; a.t += dt;
      const k = Math.min(1, a.t / 0.42);
      const drop = (1 - k) * (1 - k) * 3.0;
      a.m.position.y = a.y + drop;
      const sq = k < 1 ? 1 + Math.sin(k * Math.PI * 2) * 0.12 * (1 - k) : 1;
      a.m.scale.set(1 + (sq - 1) * -0.5, sq, 1 + (sq - 1) * -0.5);
      if (k >= 1) { a.m.scale.set(1, 1, 1); a.m.position.y = a.y; T.anims.splice(i, 1); }
    }
    for (const g of T.gears) g.rotation.x += dt * 1.6 * g.userData.dir;
    for (const c of T.clocks) { c.min.rotation.z = -time * 1.4; c.hr.rotation.z = -time * 0.22; }
    roofGear.rotation.z += dt * 1.4;
    if (auraRing.visible) auraRing.rotation.z += dt * 1.2;
    if (flashT > 0) {
      flashT -= dt;
      const k = Math.max(0, flashT / 0.65);
      flashBeamMat.opacity = k * 0.42;
      flashBeam.scale.set(1 + (1 - k) * 0.5, 1, 1 + (1 - k) * 0.5);
      if (flashT <= 0) flashBeam.visible = false;
    }
    roofY += (roofTargetY - roofY) * Math.min(1, dt * 8);
    roof.rotation.y += dt * (T.count > 85 ? 0.6 : 0);
    roofBeacon.material.color.setHex(Math.sin(time * 4) > 0 ? 0xff3b2f : 0x661510);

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
    const lift = building ? FLOOR_H * f : (showGhost ? FLOOR_H * f * 0.25 : 0);
    roof.position.y = roofY + lift;

    const targetMast = roofY + FLOOR_H + 9;
    mastH += (targetMast - mastH) * Math.min(1, dt * 3);
    mast.scale.y = mastH; mast.position.y = mastH / 2;
    latTex.repeat.set(1, mastH / 1.2);
    slew.position.y = mastH;
    const swing = building ? Math.sin(time * 3) * 0.12 : Math.sin(time * 0.5) * 0.05;
    slew.rotation.y = -Math.PI * 0.75 + swing;
    const distToCenter = Math.hypot(9.2, 9.2);
    trolley.position.x = distToCenter + Math.sin(time * 0.9) * 0.4;
    const hookDrop = Math.max(2, 1.15 + mastH - (roofY + lift + 5.6)) + (building ? Math.sin(time * 6) * 0.35 : Math.sin(time * 1.3) * 0.15);
    cable.scale.y = hookDrop; cable.position.y = -hookDrop / 2;
    hook.position.y = -hookDrop - 0.25;
    hook.getWorldPosition(T.hookPos);
    const top = roofY + lift;
    rail.scale.y = top; rail.position.y = top / 2; rail2.scale.y = top; rail2.position.y = top / 2;
  };
  return T;
}
