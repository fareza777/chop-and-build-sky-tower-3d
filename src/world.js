// Island, terraced hills, dock, sawmill, 4 biome zones/gates, clouds, windmills & sky airships.
import * as THREE from 'three';
import { box, cyl, cone, merge, gearGeometry, gridTexture, rng, VC_MAT } from './geo.js';
import { BIOMES } from './economy.js';

export const ISLAND_R = 46;
const _fogDay = new THREE.Color(0xc6e6ff);
const _fogSpace = new THREE.Color(0x1c1640);

export function createWorld(scene, opts) {
  const world = { windmills: [], clouds: [], gears: [], saws: [], gates: {}, airships: [] };

  // ---------- Lights ----------
  const hemi = new THREE.HemisphereLight(0xdff1ff, 0x7aa356, 1.38);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d8, 2.15);
  sun.position.set(28, 46, 18);
  sun.castShadow = !!opts.shadows;
  sun.shadow.mapSize.set(opts.shadowSize, opts.shadowSize);
  const sc = sun.shadow.camera; sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 1; sc.far = 145;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  scene.add(sun); scene.add(sun.target);
  world.sun = sun; world.hemi = hemi;

  // ---------- Sky dome (altitude-aware gradient + stars) ----------
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uAlt: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*p; gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      varying vec3 vDir; uniform float uAlt; uniform float uTime;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
      void main(){
        float y = vDir.y;
        vec3 dayTop = vec3(0.26,0.60,0.98), dayHor = vec3(0.78,0.93,1.0), dayLow = vec3(0.55,0.82,0.96);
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

  scene.fog = new THREE.Fog(0xc6e6ff, 72, 270);

  // ---------- Water ----------
  const waterMat = new THREE.MeshLambertMaterial({ color: 0x3bc2ec, transparent: true, opacity: 0.92 });
  const water = new THREE.Mesh(new THREE.CircleGeometry(700, 44), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.y = -1.4;
  scene.add(water);
  const foam = [];
  const r0 = rng(7);
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2, rr = ISLAND_R + 6.5 + r0() * 2;
    foam.push(box(1.6 + r0() * 1.6, 0.2, 1.2 + r0(), 0xeafcff, Math.cos(a) * rr, -1.25, Math.sin(a) * rr, 0, -a, 0, false));
  }
  const foamMesh = new THREE.Mesh(merge(foam), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75 }));
  scene.add(foamMesh); world.foam = foamMesh;

  // ---------- Island Base ----------
  const grassTex = gridTexture('#6cd04a', 'rgba(0,0,0,0.06)', 64, 2, 0.08);
  grassTex.repeat.set(26, 26);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_R, ISLAND_R, 1, 56), [
    new THREE.MeshLambertMaterial({ color: 0x8a5a33 }),
    new THREE.MeshLambertMaterial({ map: grassTex }),
    new THREE.MeshLambertMaterial({ color: 0x6b4426 })
  ]);
  top.position.y = -0.5; top.receiveShadow = true;
  scene.add(top);
  world.ground = top;

  const sandTex = gridTexture('#f6dd9a', 'rgba(0,0,0,0.05)', 64, 2, 0.06); sandTex.repeat.set(30, 2);
  const sand = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_R + 6, ISLAND_R + 7, 1.2, 56, 1, true), new THREE.MeshLambertMaterial({ map: sandTex }));
  sand.position.y = -1.0; scene.add(sand);
  const sandTop = new THREE.Mesh(new THREE.RingGeometry(ISLAND_R - 0.2, ISLAND_R + 6, 56), new THREE.MeshLambertMaterial({ color: 0xf3d690 }));
  sandTop.rotation.x = -Math.PI / 2; sandTop.position.y = -0.45; sandTop.receiveShadow = true; scene.add(sandTop);
  const cliff = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_R + 7, ISLAND_R - 6, 9, 44), new THREE.MeshLambertMaterial({ color: 0x9a6b42 }));
  cliff.position.y = -6.1; scene.add(cliff);

  // ---------- Static Decor: Terraced Hills, Biome Ground Patches, Dock, Sawmill, Flowers, Rocks ----------
  const r = rng(1337);
  const decor = [];

  // Biome visual sector tiles (subtle colored stepping stones in each quadrant)
  const sectorStones = [
    { a0: -Math.PI * 0.15, a1: Math.PI * 0.35, col: 0x9de67c },  // Meadow (East)
    { a0: Math.PI * 0.85,  a1: Math.PI * 1.35, col: 0x76d6f0 },  // Crystal Quarry (West)
    { a0: -Math.PI * 0.85, a1: -Math.PI * 0.25, col: 0xf0c95c }  // Golden Ridge (North)
  ];
  for (const s of sectorStones) {
    for (let i = 0; i < 16; i++) {
      const a = s.a0 + r() * (s.a1 - s.a0), d = 15 + r() * 24;
      const w = 2.2 + r() * 2.4;
      decor.push(box(w, 0.08, w, s.col, Math.cos(a) * d, 0.03, Math.sin(a) * d, 0, r() * 3, 0, false));
    }
  }

  // Terraced rim hills around island edge (adds depth without blocking playable area)
  const hillAngles = [-2.6, -1.9, -1.1, -0.35, 0.55, 1.95, 2.75];
  for (const ha of hillAngles) {
    const cx = Math.cos(ha) * (ISLAND_R - 2.5), cz = Math.sin(ha) * (ISLAND_R - 2.5);
    const col1 = ha < -0.5 && ha > -2.4 ? 0xd9b355 : ha > 2.2 || ha < -2.4 ? 0x6ea6c4 : 0x5cc440;
    const col2 = ha < -0.5 && ha > -2.4 ? 0xe8cb72 : ha > 2.2 || ha < -2.4 ? 0x8bcbe6 : 0x72db52;
    decor.push(box(7.5, 1.6, 6.2, 0x8a5a33, cx, 0.8, cz, 0, -ha, 0));
    decor.push(box(7.7, 0.45, 6.4, col1, cx, 1.75, cz, 0, -ha, 0));
    decor.push(box(4.6, 1.5, 4.0, 0x7c502c, cx + Math.cos(ha) * 0.8, 2.5, cz + Math.sin(ha) * 0.8, 0, -ha + 0.2, 0));
    decor.push(box(4.8, 0.4, 4.2, col2, cx + Math.cos(ha) * 0.8, 3.35, cz + Math.sin(ha) * 0.8, 0, -ha + 0.2, 0));
  }

  // Crystal cluster accents in Crystal Quarry (West rim)
  for (let i = 0; i < 8; i++) {
    const a = 2.45 + r() * 1.1, d = 34 + r() * 8;
    const h = 1.6 + r() * 2.2;
    decor.push(cone(0.55 + r() * 0.3, h, 4, i % 2 ? 0x6ff0ff : 0x99b8ff, Math.cos(a) * d, h / 2, Math.sin(a) * d, r()));
  }

  // Wooden Pier / Dock on the South-West beach
  const dockA = Math.PI * 0.68;
  const dx = Math.cos(dockA), dz = Math.sin(dockA);
  for (let i = 0; i < 9; i++) {
    const dist = ISLAND_R + 1.5 + i * 1.45;
    decor.push(box(1.15, 0.22, 4.2, i % 2 ? 0xb37640 : 0x9d6434, dx * dist, -0.35, dz * dist, 0, -dockA, 0));
    if (i % 3 === 0) {
      const px = -dz * 1.8, pz = dx * 1.8;
      decor.push(box(0.35, 2.2, 0.35, 0x6b4426, dx * dist + px, -0.9, dz * dist + pz));
      decor.push(box(0.35, 2.2, 0.35, 0x6b4426, dx * dist - px, -0.9, dz * dist - pz));
    }
  }
  // Timber crates on the dock
  const cd = ISLAND_R + 9.5;
  decor.push(box(1.1, 1.1, 1.1, 0xd09252, dx * cd + dz * 0.9, 0.3, dz * cd - dx * 0.9, 0, 0.4, 0));
  decor.push(box(0.85, 0.85, 0.85, 0xe0a55f, dx * (cd + 1.2) + dz * 0.6, 0.18, dz * (cd + 1.2) - dx * 0.6, 0, -0.2, 0));

  // Decorative Lumber Sawmill beside the construction pad (North-West of pad)
  const smx = -10.5, smz = -6.8;
  decor.push(box(4.2, 0.5, 2.8, 0x7c776e, smx, 0.25, smz, 0, 0.5, 0));
  decor.push(box(3.8, 0.25, 2.4, 0xb87a42, smx, 0.6, smz, 0, 0.5, 0));
  // stacked logs near sawmill
  for (let i = 0; i < 3; i++) decor.push(box(0.45, 0.45, 2.1, 0x9a6438, smx - 2.3, 0.25 + (i === 2 ? 0.42 : 0), smz + 1.6 + (i === 2 ? 0.25 : i * 0.5), 0, 0.5, 0));
  // Sawmill roof canopy
  for (const [ox, oz] of [[-1.5, -0.9], [1.5, -0.9], [-1.5, 0.9], [1.5, 0.9]]) {
    decor.push(box(0.24, 2.4, 0.24, 0x6b4426, smx + ox * Math.cos(0.5) - oz * Math.sin(0.5), 1.7, smz + ox * Math.sin(0.5) + oz * Math.cos(0.5)));
  }
  decor.push(box(4.4, 0.25, 3.0, 0xd2463a, smx, 3.0, smz, 0, 0.5, 0));

  // Rocks near beach
  for (let i = 0; i < 24; i++) {
    const a = r() * Math.PI * 2, d = ISLAND_R - 2 + r() * 6;
    const s = 0.6 + r() * 1.4;
    decor.push(box(s * 1.4, s, s * 1.1, r() > 0.5 ? 0x9aa3ad : 0xb3bcc6, Math.cos(a) * d, s / 2 - 0.45, Math.sin(a) * d, 0, r() * 3, 0));
  }
  // Flowers (plants only)
  for (let i = 0; i < 95; i++) {
    const a = r() * Math.PI * 2, d = 10.5 + r() * (ISLAND_R - 14);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const col = [0xffffff, 0xffe24a, 0xff7fb0, 0x8fd6ff, 0xffb347][Math.floor(r() * 5)];
    decor.push(box(0.08, 0.4, 0.08, 0x3f9a2f, x, 0.2, z));
    decor.push(box(0.28, 0.2, 0.28, col, x, 0.46, z, 0, r() * 3, 0, false));
  }
  // Grass tufts
  for (let i = 0; i < 30; i++) {
    const a = r() * Math.PI * 2, d = 9 + r() * (ISLAND_R - 10);
    decor.push(box(0.5, 0.35, 0.5, 0x58b83a, Math.cos(a) * d, 0.17, Math.sin(a) * d, 0, r() * 3, 0));
  }
  // Stone path ring around pad
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    decor.push(box(1.5, 0.12, 1.0, i % 2 ? 0xd9d2c3 : 0xcfc6b4, Math.cos(a) * 9.6, 0.04, Math.sin(a) * 9.6, 0, -a, 0, false));
  }
  const decorMesh = new THREE.Mesh(merge(decor), VC_MAT);
  decorMesh.receiveShadow = true;
  scene.add(decorMesh);

  // Spinning sawmill circular saw
  const saw = new THREE.Mesh(gearGeometry(0.62, 0.08, 12, 0xd8e2ea, 0x444444), VC_MAT);
  saw.position.set(smx, 1.05, smz); saw.rotation.y = 0.5;
  scene.add(saw); world.saws.push(saw);

  // ---------- Mechanical Biome Archway Gates (visually slide open as floors unlock) ----------
  const gateSpecs = [
    { id: 'meadow',  angle: 0.1,   dist: 14.5, col: 0x8fe06a },
    { id: 'crystal', angle: 2.95,  dist: 14.5, col: 0x6ff0ff },
    { id: 'golden',  angle: -1.55, dist: 14.5, col: 0xffd84a }
  ];
  const archGeo = merge([
    box(0.7, 3.6, 0.7, 0x8a929b, -2.0, 1.8, 0), box(0.7, 3.6, 0.7, 0x8a929b, 2.0, 1.8, 0),
    box(5.0, 0.65, 0.85, 0x6f7780, 0, 3.7, 0), box(0.9, 0.4, 0.9, 0x5c636b, -2.0, 0.2, 0), box(0.9, 0.4, 0.9, 0x5c636b, 2.0, 0.2, 0)
  ]);
  const barGeo = merge([
    box(3.4, 0.22, 0.22, 0xffc21a, 0, 1.1, 0), box(3.4, 0.22, 0.22, 0xffc21a, 0, 2.2, 0),
    box(0.18, 2.6, 0.18, 0x333333, -1.0, 1.4, 0), box(0.18, 2.6, 0.18, 0x333333, 0, 1.4, 0), box(0.18, 2.6, 0.18, 0x333333, 1.0, 1.4, 0)
  ]);
  for (const gs of gateSpecs) {
    const g = new THREE.Group();
    g.position.set(Math.cos(gs.angle) * gs.dist, 0, Math.sin(gs.angle) * gs.dist);
    g.rotation.y = -gs.angle + Math.PI / 2;
    const arch = new THREE.Mesh(archGeo, VC_MAT); arch.castShadow = true; g.add(arch);
    const bar = new THREE.Mesh(barGeo, VC_MAT); g.add(bar);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xff4a3a });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.95), lampMat);
    lamp.position.set(0, 4.2, 0); g.add(lamp);
    scene.add(g);
    world.gates[gs.id] = { bar, lampMat, col: gs.col, open: 0, targetOpen: 0 };
  }

  // ---------- Windmills (inanimate machinery) ----------
  const millPos = [[-36, -18], [34, -24], [-30, 28], [38, 20]];
  const bladeGeo = merge([
    box(0.5, 0.5, 0.6, 0x444444),
    box(0.35, 4.4, 0.08, 0xfdfdfd, 0, 2.4, 0), box(0.35, 4.4, 0.08, 0xfdfdfd, 0, -2.4, 0),
    box(4.4, 0.35, 0.08, 0xfdfdfd, 2.4, 0, 0), box(4.4, 0.35, 0.08, 0xfdfdfd, -2.4, 0, 0),
    box(0.9, 3.4, 0.05, 0xff5a4a, 0.55, 2.6, 0.03), box(0.9, 3.4, 0.05, 0xff5a4a, -0.55, -2.6, 0.03),
    box(3.4, 0.9, 0.05, 0xff5a4a, 2.6, -0.55, 0.03), box(3.4, 0.9, 0.05, 0xff5a4a, -2.6, 0.55, 0.03)
  ]);
  const millBody = merge([
    cyl(1.2, 1.9, 7, 8, 0xf4efe6, 0, 3.5, 0),
    cone(1.7, 1.8, 8, 0xd2463a, 0, 7.9, 0),
    box(0.9, 1.5, 0.2, 0x7a4a26, 0, 0.75, 1.75),
    box(0.7, 0.7, 0.2, 0x8fd3ff, 0, 4.5, 1.32)
  ]);
  for (const [x, z] of millPos) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(millBody, VC_MAT); body.castShadow = true; g.add(body);
    const blades = new THREE.Mesh(bladeGeo, VC_MAT); blades.position.set(0, 6.6, 1.55); blades.castShadow = true; g.add(blades);
    g.position.set(x, 0, z); g.lookAt(0, 0, 0);
    scene.add(g); world.windmills.push(blades);
  }

  // ---------- Decorative giant gears half-buried ----------
  const gGeo = gearGeometry(1.8, 0.5, 10, 0xc9a24a, 0x6b5320);
  for (const [x, z, ry] of [[-18, -38, 0.4], [20, 38, -0.3], [-42, 4, 1.4]]) {
    const m = new THREE.Mesh(gGeo, VC_MAT); m.position.set(x, 1.0, z); m.rotation.y = ry; m.castShadow = true;
    scene.add(m); world.gears.push(m);
  }

  // ---------- Layered Clouds (including distinct decks at Floor 25, 50, 80) ----------
  const cloudGeo = merge([
    box(5, 2, 3.4, 0xffffff), box(3.4, 2.6, 3, 0xffffff, 1.6, 0.8, 0.2), box(3, 1.8, 2.6, 0xffffff, -2.2, 0.4, -0.3),
    box(2.6, 1.6, 2.2, 0xf1f6ff, 3.4, -0.2, 0.5)
  ]);
  const cloudMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.35, transparent: true, opacity: 0.94 });
  const rc = rng(99);
  for (let i = 0; i < 42; i++) {
    const m = new THREE.Mesh(cloudGeo, cloudMat);
    const deck = i < 18 ? [38, 76, 122][i % 3] + (rc() - 0.5) * 6 : 20 + rc() * 165;
    const a = rc() * Math.PI * 2, d = (i < 18 ? 16 : 26) + rc() * 110;
    m.position.set(Math.cos(a) * d, deck, Math.sin(a) * d);
    const s = 1 + rc() * 2.2; m.scale.set(s, s * 0.78, s);
    m.rotation.y = rc() * Math.PI;
    m.userData.speed = 0.55 + rc() * 1.3;
    scene.add(m); world.clouds.push(m);
  }

  // ---------- Mechanical Clockwork Airship & Orbital Satellite (pure machinery) ----------
  const shipGeo = merge([
    box(2.6, 2.0, 6.2, 0xf7efe0, 0, 1.4, 0), box(2.8, 0.35, 6.3, 0xd2463a, 0, 1.4, 0),
    box(0.9, 0.7, 2.4, 0x8a5a2b, 0, -0.4, 0), box(0.15, 1.0, 0.15, 0x444444, 0, 0.2, 0.7), box(0.15, 1.0, 0.15, 0x444444, 0, 0.2, -0.7),
    box(2.4, 0.16, 1.2, 0xd9a93a, 0, 1.4, -2.6), box(0.16, 2.2, 1.2, 0xd9a93a, 0, 1.4, -2.6)
  ]);
  const satGeo = merge([
    box(1.4, 1.4, 1.4, 0xf3f6ff), box(5.4, 0.12, 1.2, 0x37b8ff, 0, 0, 0),
    cyl(0.6, 0.1, 0.7, 8, 0xffd84a, 0, 1.0, 0)
  ]);
  const airship = new THREE.Mesh(shipGeo, VC_MAT);
  airship.position.set(22, 42, 0); airship.visible = false; scene.add(airship);
  const sat = new THREE.Mesh(satGeo, VC_MAT);
  sat.position.set(-20, 128, 0); sat.visible = false; scene.add(sat);
  world.airships.push({ m: airship, r: 24, y: 42, sp: 0.22, minFloor: 15 }, { m: sat, r: 20, y: 128, sp: -0.35, minFloor: 55 });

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
    for (const a of world.airships) a.m.visible = floors >= a.minFloor;
  };
  world.update = (dt, camY, focus) => {
    t += dt;
    skyMat.uniforms.uTime.value = t;
    const alt = THREE.MathUtils.clamp((camY - 58) / 170, 0, 1);
    skyMat.uniforms.uAlt.value = alt;
    scene.fog.color.copy(_fogDay).lerp(_fogSpace, alt);
    scene.fog.near = 72 + camY * 0.6; scene.fog.far = 270 + camY * 2.2;
    hemi.intensity = 1.38 - alt * 0.3;
    for (const b of world.windmills) b.rotation.z += dt * 1.4;
    for (const g of world.gears) g.rotation.z += dt * 0.25;
    for (const s of world.saws) s.rotation.z += dt * 9.5;
    for (const k in world.gates) {
      const g = world.gates[k];
      g.open += (g.targetOpen - g.open) * Math.min(1, dt * 4);
      g.bar.position.y = -g.open * 2.8;
      g.bar.visible = g.open < 0.96;
    }
    for (const a of world.airships) {
      if (!a.m.visible) continue;
      const ang = t * a.sp;
      a.m.position.set(Math.cos(ang) * a.r, a.y + Math.sin(t * 1.2) * 0.8, Math.sin(ang) * a.r);
      a.m.rotation.y = -ang;
    }
    for (const c of world.clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 160) c.position.x = -160;
    }
    foamMesh.material.opacity = 0.6 + Math.sin(t * 1.5) * 0.15;
    water.position.y = -1.4 + Math.sin(t * 0.8) * 0.05;
    if (focus) {
      sun.position.set(focus.x + 28, focus.y + 46, focus.z + 18);
      sun.target.position.copy(focus);
    }
  };
  return world;
}
