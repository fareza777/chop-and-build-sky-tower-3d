// Island, sky, water, clouds, windmills & decor.
import * as THREE from 'three';
import { box, cyl, cone, merge, gearGeometry, gridTexture, rng, VC_MAT } from './geo.js';

export const ISLAND_R = 46;

export function createWorld(scene, opts) {
  const world = { windmills: [], clouds: [], gears: [] };

  // ---------- Lights ----------
  const hemi = new THREE.HemisphereLight(0xdff1ff, 0x7aa356, 1.35);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d8, 2.1);
  sun.position.set(28, 46, 18);
  sun.castShadow = !!opts.shadows;
  sun.shadow.mapSize.set(opts.shadowSize, opts.shadowSize);
  const sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 140;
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
        vec3 dayTop = vec3(0.30,0.62,0.98), dayHor = vec3(0.78,0.92,1.0), dayLow = vec3(0.55,0.80,0.95);
        vec3 spTop = vec3(0.02,0.02,0.09), spHor = vec3(0.16,0.10,0.35);
        vec3 top = mix(dayTop, spTop, uAlt), hor = mix(dayHor, spHor, uAlt);
        vec3 col = y > 0.0 ? mix(hor, top, pow(clamp(y,0.0,1.0), 0.55)) : mix(hor, mix(dayLow, spTop, uAlt), clamp(-y*3.0,0.0,1.0));
        // stars appear with altitude
        vec3 q = floor(vDir*220.0);
        float s = step(0.9975, h(q)) * uAlt * smoothstep(-0.1, 0.3, y);
        s *= 0.6 + 0.4*sin(uTime*2.0 + h(q+1.0)*30.0);
        col += vec3(s);
        // soft sun glow
        vec3 sd = normalize(vec3(0.55,0.62,0.35));
        float g = pow(max(dot(vDir, sd),0.0), 64.0);
        col += vec3(1.0,0.9,0.6)*g*(1.0-uAlt)*0.8;
        gl_FragColor = vec4(col,1.0);
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat);
  sky.frustumCulled = false; sky.renderOrder = -10;
  scene.add(sky);
  world.sky = sky; world.skyMat = skyMat;

  scene.fog = new THREE.Fog(0xc6e6ff, 70, 260);

  // ---------- Water ----------
  const waterMat = new THREE.MeshLambertMaterial({ color: 0x3fc4ec, transparent: true, opacity: 0.92 });
  const water = new THREE.Mesh(new THREE.CircleGeometry(700, 48), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.y = -1.4;
  scene.add(water);
  // Blocky foam ring
  const foam = [];
  const r0 = rng(7);
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2, rr = ISLAND_R + 6.5 + r0() * 2;
    foam.push(box(1.6 + r0() * 1.6, 0.2, 1.2 + r0(), 0xeafcff, Math.cos(a) * rr, -1.25, Math.sin(a) * rr, 0, -a, 0, false));
  }
  const foamMesh = new THREE.Mesh(merge(foam), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75 }));
  scene.add(foamMesh); world.foam = foamMesh;

  // ---------- Island ----------
  const grassTex = gridTexture('#6cd04a', 'rgba(0,0,0,0.06)', 64, 2, 0.08);
  grassTex.repeat.set(26, 26);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_R, ISLAND_R, 1, 64), [
    new THREE.MeshLambertMaterial({ color: 0x8a5a33 }),
    new THREE.MeshLambertMaterial({ map: grassTex }),
    new THREE.MeshLambertMaterial({ color: 0x6b4426 })
  ]);
  top.position.y = -0.5; top.receiveShadow = true;
  scene.add(top);
  world.ground = top;
  // sand beach + cliff layers
  const sandTex = gridTexture('#f6dd9a', 'rgba(0,0,0,0.05)', 64, 2, 0.06); sandTex.repeat.set(30, 2);
  const sand = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_R + 6, ISLAND_R + 7, 1.2, 64, 1, true), new THREE.MeshLambertMaterial({ map: sandTex }));
  sand.position.y = -1.0; scene.add(sand);
  const sandTop = new THREE.Mesh(new THREE.RingGeometry(ISLAND_R - 0.2, ISLAND_R + 6, 64), new THREE.MeshLambertMaterial({ color: 0xf3d690 }));
  sandTop.rotation.x = -Math.PI / 2; sandTop.position.y = -0.45; sandTop.receiveShadow = true; scene.add(sandTop);
  const cliff = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_R + 7, ISLAND_R - 6, 9, 48), new THREE.MeshLambertMaterial({ color: 0x9a6b42 }));
  cliff.position.y = -6.1; scene.add(cliff);

  // ---------- Decor: rocks, flowers, bushes, fences, paths ----------
  const r = rng(1337);
  const decor = [];
  for (let i = 0; i < 26; i++) { // rocks near beach
    const a = r() * Math.PI * 2, d = ISLAND_R - 2 + r() * 6;
    const s = 0.6 + r() * 1.4;
    decor.push(box(s * 1.4, s, s * 1.1, r() > 0.5 ? 0x9aa3ad : 0xb3bcc6, Math.cos(a) * d, s / 2 - 0.45, Math.sin(a) * d, 0, r() * 3, 0));
  }
  for (let i = 0; i < 90; i++) { // flowers (plants only)
    const a = r() * Math.PI * 2, d = 10 + r() * (ISLAND_R - 13);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const col = [0xffffff, 0xffe24a, 0xff7fb0, 0x9fd0ff][Math.floor(r() * 4)];
    decor.push(box(0.08, 0.4, 0.08, 0x3f9a2f, x, 0.2, z));
    decor.push(box(0.26, 0.18, 0.26, col, x, 0.45, z, 0, r() * 3, 0, false));
  }
  for (let i = 0; i < 30; i++) { // grass tufts
    const a = r() * Math.PI * 2, d = 9 + r() * (ISLAND_R - 10);
    decor.push(box(0.5, 0.35, 0.5, 0x58b83a, Math.cos(a) * d, 0.17, Math.sin(a) * d, 0, r() * 3, 0));
  }
  // stone path ring around the pad + spokes
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    decor.push(box(1.5, 0.12, 1.0, i % 2 ? 0xd9d2c3 : 0xcfc6b4, Math.cos(a) * 9.6, 0.04, Math.sin(a) * 9.6, 0, -a, 0, false));
  }
  const decorMesh = new THREE.Mesh(merge(decor), VC_MAT);
  decorMesh.receiveShadow = true; decorMesh.castShadow = false;
  scene.add(decorMesh);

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

  // ---------- Clouds ----------
  const cloudGeo = merge([
    box(5, 2, 3.4, 0xffffff), box(3.4, 2.6, 3, 0xffffff, 1.6, 0.8, 0.2), box(3, 1.8, 2.6, 0xffffff, -2.2, 0.4, -0.3),
    box(2.6, 1.6, 2.2, 0xf1f6ff, 3.4, -0.2, 0.5)
  ]);
  const cloudMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.35, transparent: true, opacity: 0.95 });
  const rc = rng(99);
  for (let i = 0; i < 46; i++) {
    const m = new THREE.Mesh(cloudGeo, cloudMat);
    const y = 18 + rc() * 170;
    const a = rc() * Math.PI * 2, d = 25 + rc() * 120;
    m.position.set(Math.cos(a) * d, y, Math.sin(a) * d);
    const s = 1 + rc() * 2.2; m.scale.set(s, s * 0.8, s);
    m.rotation.y = rc() * Math.PI;
    m.userData.speed = 0.6 + rc() * 1.4;
    scene.add(m); world.clouds.push(m);
  }

  // ---------- Update ----------
  let t = 0;
  world.update = (dt, camY, focus) => {
    t += dt;
    skyMat.uniforms.uTime.value = t;
    const alt = THREE.MathUtils.clamp((camY - 60) / 180, 0, 1);
    skyMat.uniforms.uAlt.value = alt;
    const fogCol = new THREE.Color(0xc6e6ff).lerp(new THREE.Color(0x1c1640), alt);
    scene.fog.color.copy(fogCol);
    scene.fog.near = 70 + camY * 0.6; scene.fog.far = 260 + camY * 2.2;
    hemi.intensity = 1.35 - alt * 0.3;
    for (const b of world.windmills) b.rotation.z += dt * 1.4;
    for (const g of world.gears) g.rotation.z += dt * 0.25;
    for (const c of world.clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 160) c.position.x = -160;
    }
    foamMesh.material.opacity = 0.6 + Math.sin(t * 1.5) * 0.15;
    water.position.y = -1.4 + Math.sin(t * 0.8) * 0.05;
    // shadow camera follows focus point
    if (focus) {
      sun.position.set(focus.x + 28, focus.y + 46, focus.z + 18);
      sun.target.position.copy(focus);
    }
  };
  return world;
}
