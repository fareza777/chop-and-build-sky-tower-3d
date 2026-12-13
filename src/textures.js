// Procedural stylized Roblox-AAA 256x256 canvas texture library (zero network fetch, crisp mipmaps).
import * as THREE from 'three';

function makeTex(size, draw, rep = 1, srgb = true) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Deterministic tiny hash for crisp noise patterns
function h2(x, y, s = 1) {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

let cache = null;
export function getTextures() {
  if (cache) return cache;

  // 1. Lush Roblox-style stud grass with soft bevels & clover flecks
  const grass = makeTex(256, (g, S) => {
    g.fillStyle = '#6ad149'; g.fillRect(0, 0, S, S);
    const cell = S / 4;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const v = (h2(x, y, 1) - 0.5) * 0.10;
      g.fillStyle = v > 0 ? `rgba(255,255,230,${v})` : `rgba(18,70,12,${-v})`;
      g.fillRect(x * cell, y * cell, cell, cell);
      // subtle beveled tile border
      g.strokeStyle = 'rgba(255,255,255,0.09)'; g.lineWidth = 2;
      g.strokeRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4);
      g.strokeStyle = 'rgba(0,45,0,0.09)'; g.lineWidth = 2;
      g.strokeRect(x * cell, y * cell, cell, cell);
      // subtle Roblox-style circular stud highlight
      const cx = x * cell + cell * 0.5, cy = y * cell + cell * 0.5;
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.beginPath(); g.arc(cx, cy - 1, cell * 0.22, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(0,55,0,0.08)'; g.lineWidth = 2;
      g.beginPath(); g.arc(cx, cy + 1, cell * 0.22, 0, Math.PI * 2); g.stroke();
    }
    // grass blade speckles
    for (let i = 0; i < 90; i++) {
      const x = h2(i, 3, 2) * S, y = h2(i, 7, 2) * S;
      g.fillStyle = i % 2 ? 'rgba(220,255,150,0.22)' : 'rgba(35,105,22,0.18)';
      g.fillRect(x, y, 3, 7);
    }
  }, 24);

  // 2. Warm coastal sand with gentle dune ripples
  const sand = makeTex(256, (g, S) => {
    g.fillStyle = '#f5da93'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 16) {
      g.fillStyle = y % 32 ? 'rgba(255,250,225,0.22)' : 'rgba(195,145,65,0.14)';
      g.fillRect(0, y, S, 7);
    }
    for (let i = 0; i < 180; i++) {
      g.fillStyle = i % 2 ? 'rgba(175,130,65,0.22)' : 'rgba(255,255,255,0.25)';
      g.fillRect(h2(i, 1, 5) * S, h2(i, 2, 5) * S, 4, 4);
    }
  }, 18);

  // 3. Stylized turquoise water caustics (scrolls in world.update!)
  const water = makeTex(256, (g, S) => {
    g.fillStyle = '#36bee8'; g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(225,252,255,0.26)'; g.lineWidth = 5;
    for (let y = 16; y < S; y += 42) {
      g.beginPath();
      for (let x = 0; x <= S; x += 16) {
        const wy = y + Math.sin((x / S) * Math.PI * 4 + y) * 7;
        if (x === 0) g.moveTo(x, wy); else g.lineTo(x, wy);
      }
      g.stroke();
    }
    for (let i = 0; i < 40; i++) {
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(h2(i, 4, 9) * S, h2(i, 8, 9) * S, 18, 4);
    }
  }, 22);

  // 4. Neutral white-base Bark texture (multiplies with vertexColors for Oak/Birch/Cherry/Crystal/Gold!)
  const bark = makeTex(128, (g, S) => {
    g.fillStyle = '#ececec'; g.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 8) {
      const shade = 212 + Math.floor(h2(x, 1, 3) * 42);
      g.fillStyle = `rgb(${shade},${shade},${shade})`;
      g.fillRect(x, 0, 8, S);
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.fillRect(x, 0, 2, S);
    }
    for (let i = 0; i < 36; i++) {
      const x = h2(i, 2, 4) * S, y = h2(i, 5, 4) * S;
      g.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.18)';
      g.fillRect(x, y, 4, 14 + h2(i, 9, 4) * 18);
    }
  }, 1);

  // 5. Stylized Chunky Foliage texture (multiplies cleanly with any leaf color!)
  const leaf = makeTex(128, (g, S) => {
    g.fillStyle = '#efefef'; g.fillRect(0, 0, S, S);
    const n = 4, cell = S / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const b = 225 + Math.floor(h2(x, y, 11) * 30);
      g.fillStyle = `rgb(${b},${b},${b})`;
      g.fillRect(x * cell, y * cell, cell, cell);
      g.fillStyle = 'rgba(255,255,255,0.20)';
      g.fillRect(x * cell + 3, y * cell + 3, cell * 0.55, cell * 0.45);
      g.fillStyle = 'rgba(0,0,0,0.13)';
      g.fillRect(x * cell, y * cell + cell - 5, cell, 5);
      g.fillRect(x * cell + cell - 4, y * cell, 4, cell);
    }
  }, 1);

  // 6. Timber Planks (multiplies with vertexColors for Timber Era, Sawmill, Pier, Logs)
  const planks = makeTex(128, (g, S) => {
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, S, S);
    const rows = 4, rh = S / rows;
    for (let r = 0; r < rows; r++) {
      const b = 225 + Math.floor(h2(r, 2, 7) * 28);
      g.fillStyle = `rgb(${b},${b},${b})`;
      g.fillRect(0, r * rh, S, rh);
      // wood grain streaks
      for (let k = 0; k < 4; k++) {
        g.fillStyle = 'rgba(0,0,0,0.07)';
        g.fillRect(0, r * rh + 4 + k * 7, S, 2);
      }
      // horizontal seam + highlight
      g.fillStyle = 'rgba(0,0,0,0.24)'; g.fillRect(0, r * rh + rh - 2, S, 2);
      g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(0, r * rh, S, 2);
      // staggered vertical joint + nails
      const vx = ((r % 2) * 0.5 + 0.25) * S;
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(vx, r * rh, 2, rh);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(vx - 7, r * rh + 6, 3, 3); g.fillRect(vx + 6, r * rh + rh - 10, 3, 3);
    }
  }, 1);

  // 7. Chiseled Stone Masonry (for Stone Era, Biome Gates, Pad Cliffs)
  const stone = makeTex(128, (g, S) => {
    g.fillStyle = '#d4d4d4'; g.fillRect(0, 0, S, S);
    const rows = 4, rh = S / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * 32;
      for (let c = -1; c < 3; c++) {
        const bx = c * 64 + off, by = r * rh;
        const v = 224 + Math.floor(h2(c + 5, r, 13) * 30);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(bx + 2, by + 2, 60, rh - 4);
        g.fillStyle = 'rgba(255,255,255,0.24)'; g.fillRect(bx + 2, by + 2, 60, 3);
        g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(bx + 2, by + rh - 5, 60, 3);
      }
    }
  }, 1);

  // 8. Riveted Brushed Steel Panels (Steel Era + Machinery)
  const steel = makeTex(128, (g, S) => {
    g.fillStyle = '#e8edf2'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 3) { g.fillStyle = y % 6 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.04)'; g.fillRect(0, y, S, 2); }
    g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 3; g.strokeRect(2, 2, S - 4, S - 4);
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.strokeRect(5, 5, S - 10, S - 10);
    // corner rivets
    g.fillStyle = 'rgba(0,0,0,0.32)';
    for (const [rx, ry] of [[12, 12], [S - 12, 12], [12, S - 12], [S - 12, S - 12], [S / 2, 12], [S / 2, S - 12]]) {
      g.beginPath(); g.arc(rx, ry, 3.5, 0, Math.PI * 2); g.fill();
    }
  }, 1);

  // 9. Sky-Reflecting Glass Curtain Wall (Glass Era)
  const glass = makeTex(128, (g, S) => {
    const gr = g.createLinearGradient(0, 0, S, S);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#dff6ff'); gr.addColorStop(1, '#c6e8ff');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    // diagonal specular gleam bands
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath(); g.moveTo(0, 30); g.lineTo(30, 0); g.lineTo(54, 0); g.lineTo(0, 54); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(0, 88); g.lineTo(88, 0); g.lineTo(100, 0); g.lineTo(0, 100); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(30,90,140,0.22)'; g.lineWidth = 4;
    g.strokeRect(2, 2, S - 4, S - 4);
    g.beginPath(); g.moveTo(S / 2, 0); g.lineTo(S / 2, S); g.moveTo(0, S / 2); g.lineTo(S, S / 2); g.stroke();
  }, 1);

  // 10. Faceted Crystal & Gold Prism (Golden Crystal Era & Crystal Pines)
  const crystal = makeTex(128, (g, S) => {
    g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, S, S);
    const tris = [
      [[0, 0], [64, 0], [32, 64], 'rgba(255,255,255,0.38)'],
      [[64, 0], [128, 0], [96, 64], 'rgba(0,0,0,0.08)'],
      [[32, 64], [96, 64], [64, 128], 'rgba(255,255,255,0.28)'],
      [[0, 128], [32, 64], [64, 128], 'rgba(0,0,0,0.12)'],
      [[96, 64], [128, 128], [64, 128], 'rgba(255,255,255,0.22)']
    ];
    for (const [a, b, c, col] of tris) {
      g.fillStyle = col; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 2; g.strokeRect(2, 2, S - 4, S - 4);
  }, 1);

  // 11. Orbital Sci-Fi Hex/Grid Hull (Orbital Spire & Space Station)
  const orbital = makeTex(128, (g, S) => {
    g.fillStyle = '#f4f7ff'; g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(60,110,200,0.25)'; g.lineWidth = 3;
    g.strokeRect(4, 4, S - 8, S - 8);
    g.strokeRect(20, 20, S - 40, S - 40);
    g.fillStyle = 'rgba(55,226,255,0.35)';
    g.fillRect(48, 8, 32, 8); g.fillRect(48, S - 16, 32, 8);
  }, 1);

  // Shared pre-built materials (minimal draw calls, crisp stylized shading!)
  const mats = {
    planks:  new THREE.MeshLambertMaterial({ vertexColors: true, map: planks }),
    bark:    new THREE.MeshLambertMaterial({ vertexColors: true, map: bark }),
    barkGlow:new THREE.MeshLambertMaterial({ vertexColors: true, map: bark, emissive: 0xffffff, emissiveIntensity: 0.22 }),
    leaf:    new THREE.MeshLambertMaterial({ vertexColors: true, map: leaf }),
    leafGlow:new THREE.MeshLambertMaterial({ vertexColors: true, map: leaf, emissive: 0xffffff, emissiveIntensity: 0.28 }),
    stone:   new THREE.MeshLambertMaterial({ vertexColors: true, map: stone }),
    steel:   new THREE.MeshStandardMaterial({ vertexColors: true, map: steel, roughness: 0.32, metalness: 0.42 }),
    glass:   new THREE.MeshStandardMaterial({ vertexColors: true, map: glass, roughness: 0.16, metalness: 0.25, emissive: 0x88d8ff, emissiveIntensity: 0.14 }),
    crystal: new THREE.MeshStandardMaterial({ vertexColors: true, map: crystal, roughness: 0.20, metalness: 0.35, emissive: 0xffffff, emissiveIntensity: 0.22 }),
    orbital: new THREE.MeshStandardMaterial({ vertexColors: true, map: orbital, roughness: 0.24, metalness: 0.38, emissive: 0x6fd8ff, emissiveIntensity: 0.16 })
  };

  cache = { grass, sand, water, bark, leaf, planks, stone, steel, glass, crystal, orbital, mats };
  return cache;
}
