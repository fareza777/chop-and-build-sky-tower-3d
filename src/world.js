// Textured Roblox-style island, 4 Biome Gates, 4 Active Island Machines, 4 Sky Landmarks, animated water & clouds.
import * as THREE from 'three';
import { box, cyl, cone, merge, gearGeometry, rng, VC_MAT } from './geo.js';
import { getTextures } from './textures.js';
import { BIOMES } from './economy.js';

export const ISLAND_R = 46;
const _fogDay = new THREE.Color(0xc6e6ff);
const _fogSpace = new THREE.Color(0x1c1640);

export function createWorld(scene, opts) {
  const tex = getTextures();
  const M = tex.mats;
  const world = { windmills: [], clouds: [], gears: [], saws: [], gates: {}, machines: {}, landmarks: {}, airships: [] };

  // ---------- Lights ----------
  const hemi = new THREE.HemisphereLight(0xe4f4ff, 0x7aa356, 1.42);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d8, 2.2);
  sun.position.set(28, 46, 18);
  sun.castShadow = !!opts.shadows;
  sun.shadow.mapSize.set(opts.shadowSize, opts.shadowSize);
  const sc = sun.shadow.camera; sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 1; sc.far = 145;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  scene.add(sun); scene.add(sun.target);
  world.sun = sun; world.hemi = hemi;

  // ---------- Sky dome ----------
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uAlt: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*p; gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      varying vec3 vDir; uniform float uAlt; uniform float uTime;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
      void main(){
        float y = vDir.y;
        vec3 dayTop = vec3(0.24,0.58,0.98), dayHor = vec3(0.78,0.93,1.0), dayLow = vec3(0.55,0.82,0.96);
        vec3 spTop = vec3(0.02,0.02,0.09), spHor = vec3(0.16,0.10,0.35);
        vec3 top = mix(dayTop, spTop, uAlt), hor = mix(dayHor, spHor, uAlt);
        vec3 col = y > 0.0 ? mix(hor, top, pow(clamp(y,0.0,1.0), 0.55)) : mix(hor, mix(dayLow, spTop, uAlt), clamp(-y*3.0,0.0,1.0));
        vec3 q = floor(vDir*220.0);
        float s = step(0.9975, h(q)) * uAlt * smoothstep(-0.1, 0.3, y);
        s *= 0.6 + 0.4*sin(uTime*2.0 + h(q+1.0)*30.0);
        col += vec3(s);
        vec3 sd = normalize(vec3(0.55,0.62,0.35));
        float g = pow(max(dot(vDir, sd),0.0), 64.0);
        col += vec3(1.0,0.9,0.6)*g*(1.0-uAlt)*0.85;
        gl_FragColor = vec4(col,1.0);
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 28, 14), skyMat);
  sky.frustumCulled = false; sky.renderOrder = -10;
  scene.add(sky);
  world.sky = sky; world.skyMat = skyMat;

  scene.fog = new THREE.Fog(0xc6e6ff, 75, 290);

  // ---------- Animated Stylized Water ----------
  const waterMat = new THREE.MeshLambertMaterial({ map: tex.water, transparent: true, opacity: 0.94 });
  const water = new THREE.Mesh(new THREE.CircleGeometry(700, 44), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.y = -1.4;
  scene.add(water);

  const foam = [];
  const r0 = rng(7);
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2, rr = ISLAND_R + 6.5 + r0() * 2;
    foam.push(box(1.6 + r0() * 1.6, 0.2, 1.2 + r0(), 0xeafcff, Math.cos(a) * rr, -1.25, Math.sin(a) * rr, 0, -a, 0, false));
  }
  const foamMesh = new THREE.Mesh(merge(foam), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.78 }));
  scene.add(foamMesh); world.foam = foamMesh;

  // ---------- Textured Island Base ----------
  const top = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_R, ISLAND_R, 1, 56), [
    new THREE.MeshLambertMaterial({ color: 0x8a5a33, map: tex.stone }),
    new THREE.MeshLambertMaterial({ map: tex.grass }),
    new THREE.MeshLambertMaterial({ color: 0x6b4426 })
  ]);
  top.position.y = -0.5; top.receiveShadow = true;
  scene.add(top);
  world.ground = top;

  const sand = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_R + 6, ISLAND_R + 7, 1.2, 56, 1, true), new THREE.MeshLambertMaterial({ map: tex.sand }));
  sand.position.y = -1.0; scene.add(sand);
  const sandTop = new THREE.Mesh(new THREE.RingGeometry(ISLAND_R - 0.2, ISLAND_R + 6, 56), new THREE.MeshLambertMaterial({ map: tex.sand }));
  sandTop.rotation.x = -Math.PI / 2; sandTop.position.y = -0.45; sandTop.receiveShadow = true; scene.add(sandTop);
  const cliff = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_R + 7, ISLAND_R - 6, 9, 44), new THREE.MeshLambertMaterial({ color: 0xa47448, map: tex.stone }));
  cliff.position.y = -6.1; scene.add(cliff);

  // ---------- Static Textured Decor Groups (split into stone, wood, foliage/accent for crisp textures!) ----------
  const r = rng(1337);
  const stoneParts = [], woodParts = [], foliageParts = [];

  // Biome stepping tiles
  const sectorStones = [
    { a0: -Math.PI * 0.15, a1: Math.PI * 0.35, col: 0x9de67c },
    { a0: Math.PI * 0.85,  a1: Math.PI * 1.35, col: 0x76d6f0 },
    { a0: -Math.PI * 0.85, a1: -Math.PI * 0.25, col: 0xf0c95c }
  ];
  for (const s of sectorStones) {
    for (let i = 0; i < 16; i++) {
      const a = s.a0 + r() * (s.a1 - s.a0), d = 15 + r() * 24, w = 2.2 + r() * 2.4;
      stoneParts.push(box(w, 0.09, w, s.col, Math.cos(a) * d, 0.03, Math.sin(a) * d, 0, r() * 3, 0, false));
    }
  }
  // Stone path ring around pad
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    stoneParts.push(box(1.5, 0.12, 1.0, i % 2 ? 0xded7c8 : 0xd0c7b4, Math.cos(a) * 9.6, 0.04, Math.sin(a) * 9.6, 0, -a, 0, false));
  }
  // Terraced rim hills
  const hillAngles = [-2.6, -1.9, -1.1, -0.35, 0.55, 1.95, 2.75];
  for (const ha of hillAngles) {
    const cx = Math.cos(ha) * (ISLAND_R - 2.5), cz = Math.sin(ha) * (ISLAND_R - 2.5);
    const col1 = ha < -0.5 && ha > -2.4 ? 0xd9b355 : ha > 2.2 || ha < -2.4 ? 0x6ea6c4 : 0x5cc440;
    const col2 = ha < -0.5 && ha > -2.4 ? 0xe8cb72 : ha > 2.2 || ha < -2.4 ? 0x8bcbe6 : 0x72db52;
    stoneParts.push(box(7.5, 1.6, 6.2, 0x93643c, cx, 0.8, cz, 0, -ha, 0));
    foliageParts.push(box(7.7, 0.45, 6.4, col1, cx, 1.75, cz, 0, -ha, 0));
    stoneParts.push(box(4.6, 1.5, 4.0, 0x835632, cx + Math.cos(ha) * 0.8, 2.5, cz + Math.sin(ha) * 0.8, 0, -ha + 0.2, 0));
    foliageParts.push(box(4.8, 0.4, 4.2, col2, cx + Math.cos(ha) * 0.8, 3.35, cz + Math.sin(ha) * 0.8, 0, -ha + 0.2, 0));
  }
  // Rocks near beach
  for (let i = 0; i < 24; i++) {
    const a = r() * Math.PI * 2, d = ISLAND_R - 2 + r() * 6, s = 0.6 + r() * 1.4;
    stoneParts.push(box(s * 1.4, s, s * 1.1, r() > 0.5 ? 0x9aa3ad : 0xb3bcc6, Math.cos(a) * d, s / 2 - 0.45, Math.sin(a) * d, 0, r() * 3, 0));
  }
  // Wooden Pier / Dock
  const dockA = Math.PI * 0.68, dx = Math.cos(dockA), dz = Math.sin(dockA);
  for (let i = 0; i < 9; i++) {
    const dist = ISLAND_R + 1.5 + i * 1.45;
    woodParts.push(box(1.15, 0.22, 4.2, i % 2 ? 0xb37640 : 0x9d6434, dx * dist, -0.35, dz * dist, 0, -dockA, 0));
    if (i % 3 === 0) {
      const px = -dz * 1.8, pz = dx * 1.8;
      woodParts.push(box(0.35, 2.2, 0.35, 0x6b4426, dx * dist + px, -0.9, dz * dist + pz));
      woodParts.push(box(0.35, 2.2, 0.35, 0x6b4426, dx * dist - px, -0.9, dz * dist - pz));
    }
  }
  const cd = ISLAND_R + 9.5;
  woodParts.push(box(1.1, 1.1, 1.1, 0xd09252, dx * cd + dz * 0.9, 0.3, dz * cd - dx * 0.9, 0, 0.4, 0));
  woodParts.push(box(0.85, 0.85, 0.85, 0xe0a55f, dx * (cd + 1.2) + dz * 0.6, 0.18, dz * (cd + 1.2) - dx * 0.6, 0, -0.2, 0));

  // Base Lumber Sawmill beside pad (upgrades to Sawmill Turbo at Floor 5!)
  const smx = -10.5, smz = -6.8;
  stoneParts.push(box(4.2, 0.5, 2.8, 0x868178, smx, 0.25, smz, 0, 0.5, 0));
  woodParts.push(box(3.8, 0.25, 2.4, 0xc48448, smx, 0.6, smz, 0, 0.5, 0));
  for (let i = 0; i < 3; i++) woodParts.push(box(0.45, 0.45, 2.1, 0x9a6438, smx - 2.3, 0.25 + (i === 2 ? 0.42 : 0), smz + 1.6 + (i === 2 ? 0.25 : i * 0.5), 0, 0.5, 0));
  for (const [ox, oz] of [[-1.5, -0.9], [1.5, -0.9], [-1.5, 0.9], [1.5, 0.9]]) {
    woodParts.push(box(0.24, 2.4, 0.24, 0x6b4426, smx + ox * Math.cos(0.5) - oz * Math.sin(0.5), 1.7, smz + ox * Math.sin(0.5) + oz * Math.cos(0.5)));
  }
  woodParts.push(box(4.4, 0.25, 3.0, 0xd2463a, smx, 3.0, smz, 0, 0.5, 0));

  // Flowers & grass tufts
  for (let i = 0; i < 95; i++) {
    const a = r() * Math.PI * 2, d = 10.5 + r() * (ISLAND_R - 14);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const col = [0xffffff, 0xffe24a, 0xff7fb0, 0x8fd6ff, 0xffb347][Math.floor(r() * 5)];
    foliageParts.push(box(0.08, 0.4, 0.08, 0x3f9a2f, x, 0.2, z));
    foliageParts.push(box(0.28, 0.2, 0.28, col, x, 0.46, z, 0, r() * 3, 0, false));
  }
  for (let i = 0; i < 30; i++) {
    const a = r() * Math.PI * 2, d = 9 + r() * (ISLAND_R - 10);
    foliageParts.push(box(0.5, 0.35, 0.5, 0x58b83a, Math.cos(a) * d, 0.17, Math.sin(a) * d, 0, r() * 3, 0));
  }

  // Crystal cluster accents in Crystal Quarry (faceted crystal material!)
  const crysParts = [];
  for (let i = 0; i < 8; i++) {
    const a = 2.45 + r() * 1.1, d = 34 + r() * 8, h = 1.6 + r() * 2.2;
    crysParts.push(cone(0.55 + r() * 0.3, h, 4, i % 2 ? 0x6ff0ff : 0x99b8ff, Math.cos(a) * d, h / 2, Math.sin(a) * d, r()));
  }
  const addStatic = (parts, mat) => { const m = new THREE.Mesh(merge(parts), mat); m.receiveShadow = true; scene.add(m); return m; };
  addStatic(stoneParts, M.stone);
  addStatic(woodParts, M.planks);
  addStatic(foliageParts, M.leaf);
  addStatic(crysParts, M.crystal);

  // Sawmill sawblade (base) + Turbo second golden sawblade (F5)
  const saw = new THREE.Mesh(gearGeometry(0.62, 0.08, 12, 0xd8e2ea, 0x444444), M.steel);
  saw.position.set(smx, 1.05, smz); saw.rotation.y = 0.5; scene.add(saw); world.saws.push(saw);
  const turboSaw = new THREE.Mesh(gearGeometry(0.82, 0.12, 12, 0xffd84a, 0x8a5a00), M.crystal);
  turboSaw.position.set(smx + 0.9, 1.15, smz - 0.5); turboSaw.rotation.y = 0.5; turboSaw.visible = false;
  scene.add(turboSaw); world.saws.push(turboSaw);
  world.machines.sawmill = { root: turboSaw, minFloor: 5 };

  // ---------- 3 Additional Active Island Milestone Machines around Pad ----------
  // F10: Wind-Turbine Bank (East-South of pad)
  const wbGroup = new THREE.Group(); wbGroup.position.set(10.6, 0, 6.2); wbGroup.visible = false; scene.add(wbGroup);
  wbGroup.add(new THREE.Mesh(merge([
    box(2.6, 0.6, 2.6, 0x7c828a, 0, 0.3, 0), cyl(0.45, 0.7, 6.2, 10, 0xf2f4f8, 0, 3.6, 0),
    box(1.1, 1.1, 1.5, 0xffcf3a, 0, 6.9, 0)
  ]), M.steel));
  const wbRotor = new THREE.Mesh(merge([
    cyl(0.32, 0.32, 0.3, 10, 0x444444, 0, 0, 0, Math.PI / 2),
    box(0.32, 3.6, 0.08, 0xffdf6b, 0, 1.8, 0),
    box(0.32, 3.6, 0.08, 0xffdf6b, -1.55, -0.9, 0, 0, 0, 2.094),
    box(0.32, 3.6, 0.08, 0xffdf6b, 1.55, -0.9, 0, 0, 0, -2.094)
  ]), M.steel);
  wbRotor.position.set(0, 6.9, 0.9); wbGroup.add(wbRotor);
  world.machines.windbank = { root: wbGroup, spin: wbRotor, minFloor: 10 };

  // F18: Magnet Spire (West-South of pad)
  const msGroup = new THREE.Group(); msGroup.position.set(-10.4, 0, 6.8); msGroup.visible = false; scene.add(msGroup);
  msGroup.add(new THREE.Mesh(merge([
    box(2.4, 0.6, 2.4, 0x5c6b78, 0, 0.3, 0), cyl(0.38, 0.72, 5.5, 8, 0xd8883c, 0, 3.3, 0),
    cyl(0.95, 0.95, 0.28, 16, 0x37e2ff, 0, 4.4, 0), cyl(0.75, 0.75, 0.28, 16, 0x37e2ff, 0, 5.4, 0),
    cone(0.5, 1.2, 6, 0x8ff6ff, 0, 6.6, 0)
  ]), M.crystal));
  const msRing = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.1, 8, 24), new THREE.MeshBasicMaterial({ color: 0x5ff6ff }));
  msRing.position.set(0, 5.2, 0); msRing.rotation.x = Math.PI / 2; msGroup.add(msRing);
  world.machines.magnet = { root: msGroup, ring: msRing, minFloor: 18 };

  // F30: Solar Relay (North-West of pad)
  const srGroup = new THREE.Group(); srGroup.position.set(0, 0, -11.4); srGroup.visible = false; scene.add(srGroup);
  srGroup.add(new THREE.Mesh(merge([
    box(2.8, 0.5, 2.8, 0x5c6b78, 0, 0.25, 0), cyl(0.45, 0.65, 3.8, 8, 0x9db0c2, 0, 2.3, 0)
  ]), M.steel));
  const srPanel = new THREE.Mesh(merge([
    box(4.6, 0.14, 2.2, 0x2c6bff, 0, 0, 0), box(4.8, 0.1, 0.16, 0xffd84a, 0, 0, 1.1), box(4.8, 0.1, 0.16, 0xffd84a, 0, 0, -1.1)
  ]), M.orbital);
  srPanel.position.set(0, 4.4, 0); srPanel.rotation.x = 0.4; srGroup.add(srPanel);
  world.machines.solar = { root: srGroup, spinY: srPanel, minFloor: 30 };

  // ---------- 4 Physical 3D Sky Landmarks Floating Above the Tower ----------
  // F15: Cloud Dock (y = 23.5)
  const lmDock = new THREE.Group(); lmDock.position.set(11.5, 23.5, 0); scene.add(lmDock);
  lmDock.add(new THREE.Mesh(merge([
    box(6.5, 0.6, 4.2, 0x9db0c2, 0, 0, 0), box(6.7, 0.2, 4.4, 0xffc21a, 0, 0.35, 0),
    box(0.4, 2.4, 0.4, 0x5c6b78, 2.8, 1.4, -1.7), box(0.7, 0.7, 0.7, 0x37e2ff, 2.8, 2.8, -1.7)
  ]), M.steel));
  world.landmarks.dock = { root: lmDock, floor: 15 };

  // F35: Stratosphere Ring (y = 53.5)
  const lmRing = new THREE.Group(); lmRing.position.set(0, 53.5, 0); scene.add(lmRing);
  const ringTorus = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.55, 10, 36), M.crystal);
  ringTorus.rotation.x = Math.PI / 2; lmRing.add(ringTorus);
  world.landmarks.ring = { root: lmRing, floor: 35, spinY: lmRing };

  // F60: Clockwork Moon Gate (y = 91)
  const lmGate = new THREE.Group(); lmGate.position.set(0, 91, 0); scene.add(lmGate);
  const gateGear = new THREE.Mesh(gearGeometry(10.5, 0.8, 18, 0xffdf6b, 0x6d7cff), M.crystal);
  gateGear.rotation.x = Math.PI / 2; lmGate.add(gateGear);
  world.landmarks.gate = { root: lmGate, floor: 60, spinY: lmGate };

  // F100: Orbital Space Station (y = 152)
  const lmStat = new THREE.Group(); lmStat.position.set(0, 152, 0); scene.add(lmStat);
  lmStat.add(new THREE.Mesh(new THREE.TorusGeometry(11.5, 0.85, 10, 40), M.orbital));
  lmStat.children[0].rotation.x = Math.PI / 2;
  const panels = new THREE.Mesh(merge([
    box(32, 0.25, 3.6, 0x37b8ff, 0, 0, 0), box(3.6, 0.25, 32, 0x37b8ff, 0, 0, 0)
  ]), M.glass);
  lmStat.add(panels);
  world.landmarks.station = { root: lmStat, floor: 100, spinY: lmStat };

  // ---------- Mechanical Biome Archway Gates (Textured Stone!) ----------
  const gateSpecs = [
    { id: 'meadow',  angle: 0.1,   dist: 14.5, col: 0x8fe06a },
    { id: 'crystal', angle: 2.95,  dist: 14.5, col: 0x6ff0ff },
    { id: 'golden',  angle: -1.55, dist: 14.5, col: 0xffd84a }
  ];
  const archGeo = merge([
    box(0.75, 3.6, 0.75, 0x9aa2ab, -2.0, 1.8, 0), box(0.75, 3.6, 0.75, 0x9aa2ab, 2.0, 1.8, 0),
    box(5.1, 0.7, 0.9, 0x7c848e, 0, 3.7, 0), box(0.95, 0.42, 0.95, 0x636b74, -2.0, 0.21, 0), box(0.95, 0.42, 0.95, 0x636b74, 2.0, 0.21, 0)
  ]);
  const barGeo = merge([
    box(3.4, 0.22, 0.22, 0xffc21a, 0, 1.1, 0), box(3.4, 0.22, 0.22, 0xffc21a, 0, 2.2, 0),
    box(0.18, 2.6, 0.18, 0x333333, -1.0, 1.4, 0), box(0.18, 2.6, 0.18, 0x333333, 0, 1.4, 0), box(0.18, 2.6, 0.18, 0x333333, 1.0, 1.4, 0)
  ]);
  for (const gs of gateSpecs) {
    const g = new THREE.Group();
    g.position.set(Math.cos(gs.angle) * gs.dist, 0, Math.sin(gs.angle) * gs.dist);
    g.rotation.y = -gs.angle + Math.PI / 2;
    const arch = new THREE.Mesh(archGeo, M.stone); arch.castShadow = true; g.add(arch);
    const bar = new THREE.Mesh(barGeo, M.steel); g.add(bar);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xff4a3a });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.95), lampMat);
    lamp.position.set(0, 4.2, 0); g.add(lamp);
    scene.add(g);
    world.gates[gs.id] = { bar, lampMat, col: gs.col, open: 0, targetOpen: 0 };
  }

  // ---------- Windmills ----------
  const millPos = [[-36, -18], [34, -24], [-30, 28], [38, 20]];
  const bladeGeo = merge([
    box(0.5, 0.5, 0.6, 0x444444),
    box(0.35, 4.4, 0.08, 0xfdfdfd, 0, 2.4, 0), box(0.35, 4.4, 0.08, 0xfdfdfd, 0, -2.4, 0),
    box(4.4, 0.35, 0.08, 0xfdfdfd, 2.4, 0, 0), box(4.4, 0.35, 0.08, 0xfdfdfd, -2.4, 0, 0),
    box(0.9, 3.4, 0.05, 0xff5a4a, 0.55, 2.6, 0.03), box(0.9, 3.4, 0.05, 0xff5a4a, -0.55, -2.6, 0.03),
    box(3.4, 0.9, 0.05, 0xff5a4a, 2.6, -0.55, 0.03), box(3.4, 0.9, 0.05, 0xff5a4a, -2.6, 0.55, 0.03)
  ]);
  const millBody = merge([
    cyl(1.2, 1.9, 7, 8, 0xf4efe6, 0, 3.5, 0), cone(1.7, 1.8, 8, 0xd2463a, 0, 7.9, 0),
    box(0.9, 1.5, 0.2, 0x7a4a26, 0, 0.75, 1.75), box(0.7, 0.7, 0.2, 0x8fd3ff, 0, 4.5, 1.32)
  ]);
  for (const [x, z] of millPos) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(millBody, M.stone); body.castShadow = true; g.add(body);
    const blades = new THREE.Mesh(bladeGeo, M.planks); blades.position.set(0, 6.6, 1.55); blades.castShadow = true; g.add(blades);
    g.position.set(x, 0, z); g.lookAt(0, 0, 0);
    scene.add(g); world.windmills.push(blades);
  }

  // ---------- Giant Buried Gears ----------
  const gGeo = gearGeometry(1.8, 0.5, 10, 0xd4aa4a, 0x6b5320);
  for (const [x, z, ry] of [[-18, -38, 0.4], [20, 38, -0.3], [-42, 4, 1.4]]) {
    const m = new THREE.Mesh(gGeo, M.steel); m.position.set(x, 1.0, z); m.rotation.y = ry; m.castShadow = true;
    scene.add(m); world.gears.push(m);
  }

  // ---------- Layered Clouds ----------
  const cloudGeo = merge([
    box(5, 2, 3.4, 0xffffff), box(3.4, 2.6, 3, 0xffffff, 1.6, 0.8, 0.2), box(3, 1.8, 2.6, 0xffffff, -2.2, 0.4, -0.3),
    box(2.6, 1.6, 2.2, 0xf1f6ff, 3.4, -0.2, 0.5)
  ]);
  const cloudMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.35, transparent: true, opacity: 0.94 });
  const rc = rng(99);
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(cloudGeo, cloudMat);
    const deck = i < 18 ? [38, 76, 122][i % 3] + (rc() - 0.5) * 6 : 20 + rc() * 165;
    const a = rc() * Math.PI * 2, d = (i < 18 ? 16 : 26) + rc() * 110;
    m.position.set(Math.cos(a) * d, deck, Math.sin(a) * d);
    const s = 1 + rc() * 2.2; m.scale.set(s, s * 0.78, s);
    m.rotation.y = rc() * Math.PI;
    m.userData.speed = 0.55 + rc() * 1.3;
    scene.add(m); world.clouds.push(m);
  }

  // ---------- Clockwork Airship & Orbital Satellite ----------
  const shipGeo = merge([
    box(2.6, 2.0, 6.2, 0xf7efe0, 0, 1.4, 0), box(2.8, 0.35, 6.3, 0xd2463a, 0, 1.4, 0),
    box(0.9, 0.7, 2.4, 0x8a5a2b, 0, -0.4, 0), box(0.15, 1.0, 0.15, 0x444444, 0, 0.2, 0.7), box(0.15, 1.0, 0.15, 0x444444, 0, 0.2, -0.7),
    box(2.4, 0.16, 1.2, 0xd9a93a, 0, 1.4, -2.6), box(0.16, 2.2, 1.2, 0xd9a93a, 0, 1.4, -2.6)
  ]);
  const airship = new THREE.Mesh(shipGeo, M.planks);
  airship.position.set(17, 26, 0); airship.visible = true; scene.add(airship);
  world.airships.push({ m: airship, r: 19, y: 26, sp: 0.24, minFloor: 1 });

  // ---------- Update ----------
  let t = 0;
  world.syncBiomes = (floors) => {
    for (const b of BIOMES) {
      const g = world.gates[b.id];
      if (!g) continue;
      const unlocked = floors >= b.unlock;
      g.targetOpen = unlocked ? 1 : 0;
      g.lampMat.color.setHex(unlocked ? g.col : 0xff4a3a);
    }
    for (const k in world.machines) {
      const mc = world.machines[k];
      mc.root.visible = floors >= mc.minFloor;
    }
  };
  world.update = (dt, camY, focus) => {
    t += dt;
    skyMat.uniforms.uTime.value = t;
    const alt = THREE.MathUtils.clamp((camY - 58) / 170, 0, 1);
    skyMat.uniforms.uAlt.value = alt;
    scene.fog.color.copy(_fogDay).lerp(_fogSpace, alt);
    scene.fog.near = 75 + camY * 0.6; scene.fog.far = 290 + camY * 2.2;
    hemi.intensity = 1.42 - alt * 0.3;

    // Animated scrolling water shimmer
    tex.water.offset.x = (t * 0.025) % 1;
    tex.water.offset.y = (t * 0.014) % 1;

    for (const b of world.windmills) b.rotation.z += dt * 1.4;
    for (const g of world.gears) g.rotation.z += dt * 0.25;
    for (const s of world.saws) if (s.visible) s.rotation.z += dt * 9.5;
    if (world.machines.windbank.root.visible) world.machines.windbank.spin.rotation.z -= dt * 2.8;
    if (world.machines.magnet.root.visible) {
      world.machines.magnet.ring.rotation.z += dt * 3;
      world.machines.magnet.ring.position.y = 5.2 + Math.sin(t * 3) * 0.35;
    }
    if (world.machines.solar.root.visible) world.machines.solar.spinY.rotation.y += dt * 0.7;

    for (const k in world.landmarks) {
      const lm = world.landmarks[k];
      if (lm.spinY) lm.spinY.rotation.y += dt * (k === 'station' ? 0.18 : 0.32);
    }
    for (const k in world.gates) {
      const g = world.gates[k];
      g.open += (g.targetOpen - g.open) * Math.min(1, dt * 4);
      g.bar.position.y = -g.open * 2.8;
      g.bar.visible = g.open < 0.96;
    }
    for (const a of world.airships) {
      const ang = t * a.sp;
      a.m.position.set(Math.cos(ang) * a.r, a.y + Math.sin(t * 1.2) * 0.7, Math.sin(ang) * a.r);
      a.m.rotation.y = -ang;
    }
    for (const c of world.clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 160) c.position.x = -160;
    }
    foamMesh.material.opacity = 0.62 + Math.sin(t * 1.5) * 0.15;
    water.position.y = -1.4 + Math.sin(t * 0.8) * 0.05;
    if (focus) {
      sun.position.set(focus.x + 28, focus.y + 46, focus.z + 18);
      sun.target.position.copy(focus);
    }
  };
  return world;
}
