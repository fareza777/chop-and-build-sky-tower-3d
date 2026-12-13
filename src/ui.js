// DOM UI helpers: SVG icon set, toasts, floaters, modal, achievement definitions.
import * as THREE from 'three';

const S = (body, vb = '0 0 32 32') => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
export const ICONS = {
  coin: S('<circle cx="16" cy="16" r="13" fill="#ffcf3a" stroke="#b07a00" stroke-width="2.5"/><circle cx="16" cy="16" r="8.5" fill="none" stroke="#e0a000" stroke-width="2"/><path d="M13 11h6v10h-6z" fill="#fff3b0"/>'),
  log: S('<rect x="3" y="10" width="22" height="12" rx="2" fill="#a86a3a" stroke="#5a3418" stroke-width="2.5"/><ellipse cx="25" cy="16" rx="4.5" ry="6" fill="#f1c98a" stroke="#5a3418" stroke-width="2.5"/><circle cx="25" cy="16" r="2" fill="none" stroke="#b07a40" stroke-width="1.5"/><path d="M7 14h10M9 18h9" stroke="#7a4a26" stroke-width="2"/>'),
  tower: S('<rect x="9" y="20" width="14" height="9" fill="#d09252" stroke="#5a3418" stroke-width="2"/><rect x="10.5" y="12" width="11" height="8" fill="#c4beb2" stroke="#55524c" stroke-width="2"/><rect x="12" y="6" width="8" height="6" fill="#6fd0ff" stroke="#2f6a99" stroke-width="2"/><path d="M12 6l4-5 4 5z" fill="#ffcf3a" stroke="#a86312" stroke-width="1.6"/>'),
  gift: S('<rect x="5" y="13" width="22" height="15" rx="2" fill="#ff6a5a" stroke="#a0302a" stroke-width="2"/><rect x="3.5" y="9" width="25" height="6" rx="2" fill="#ff8a7a" stroke="#a0302a" stroke-width="2"/><rect x="14" y="9" width="4" height="19" fill="#ffd84a"/><path d="M16 9c-3-6-9-5-7-1 1 1 4 1 7 1zm0 0c3-6 9-5 7-1-1 1-4 1-7 1z" fill="#ffd84a" stroke="#b07a00" stroke-width="1.5"/>'),
  trophy: S('<path d="M9 4h14v7a7 7 0 01-14 0z" fill="#ffcf3a" stroke="#b07a00" stroke-width="2"/><path d="M9 7H4c0 5 3 7 5 7M23 7h5c0 5-3 7-5 7" fill="none" stroke="#b07a00" stroke-width="2"/><rect x="14" y="17" width="4" height="6" fill="#e0a000"/><rect x="9" y="23" width="14" height="5" rx="1.5" fill="#8a5a2b" stroke="#5a3418" stroke-width="2"/>'),
  gear: S('<path d="M16 3l2.5 3.2 4-.9.9 4 3.2 2.5-1.8 3.7 1.8 3.7-3.2 2.5-.9 4-4-.9L16 29l-2.5-3.2-4 .9-.9-4L5.4 20.2 7.2 16.5 5.4 12.8l3.2-2.5.9-4 4 .9z" fill="#9db0c2" stroke="#46525c" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="16" r="4.5" fill="#fff" stroke="#46525c" stroke-width="2"/>'),
  pause: S('<rect x="7" y="5" width="7" height="22" rx="2" fill="#5c6b78"/><rect x="18" y="5" width="7" height="22" rx="2" fill="#5c6b78"/>'),
  up: S('<path d="M16 3l11 12h-6v13H11V15H5z" fill="#fff" stroke="#7a4a00" stroke-width="2.5" stroke-linejoin="round"/>'),
  eye: S('<rect x="11" y="4" width="10" height="24" fill="#9fd8ff" stroke="#2f6a99" stroke-width="2"/><path d="M11 10h10M11 16h10M11 22h10" stroke="#2f6a99" stroke-width="1.5"/><path d="M3 12l5-4v20H3zM29 12l-5-4v20h5z" fill="#c4beb2" stroke="#55524c" stroke-width="1.5"/>'),
  tv: S('<rect x="3" y="7" width="26" height="18" rx="3" fill="#fff" stroke="#4a1f99" stroke-width="2.5"/><path d="M13 12l7 4-7 4z" fill="#9a5cff"/><path d="M11 3l5 4 5-4" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>'),
  cloud: S('<path d="M8 25a6 6 0 010-12 8 8 0 0115.5 1A5.5 5.5 0 0124 25z" fill="#fff" stroke="#2f6ad0" stroke-width="2.5" stroke-linejoin="round"/><path d="M16 22v-7m-3 3l3-3 3 3" stroke="#2f6ad0" stroke-width="2.2" fill="none" stroke-linecap="round"/>'),
  skygear: S('<path d="M16 2l3 4h5l1 5 4 3-2 4 2 4-4 3-1 5h-5l-3 4-3-4H8l-1-5-4-3 2-4-2-4 4-3 1-5h5z" fill="#8fd0ff" stroke="#2f6ad0" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="16" r="5" fill="#fff" stroke="#2f6ad0" stroke-width="2"/>'),
  axe: S('<rect x="14" y="6" width="4" height="23" rx="1" fill="#8a5a2b" stroke="#4e281c" stroke-width="1.8"/><path d="M18 5h7c2 4 2 8 0 11h-7z" fill="#cfd8df" stroke="#46525c" stroke-width="2"/>'),
  saw: S('<rect x="3" y="11" width="11" height="10" rx="2" fill="#ff7a1a" stroke="#7a3500" stroke-width="2"/><rect x="13" y="13" width="16" height="6" rx="3" fill="#cfd8df" stroke="#46525c" stroke-width="2"/><path d="M15 13l1.5-2 1.5 2 1.5-2 1.5 2 1.5-2 1.5 2 1.5-2 1.5 2" stroke="#333" stroke-width="1.4" fill="none"/>'),
  plasma: S('<rect x="3" y="11" width="11" height="10" rx="3" fill="#f3f6ff" stroke="#6d7cff" stroke-width="2"/><rect x="14" y="14.5" width="15" height="3" rx="1.5" fill="#5ff6ff"/><rect x="14" y="13" width="15" height="6" rx="3" fill="#5ff6ff" opacity=".35"/>'),
  bolt: S('<path d="M18 2L6 18h8l-2 12 12-16h-8z" fill="#ffd84a" stroke="#b07a00" stroke-width="2" stroke-linejoin="round"/>'),
  cleave: S('<path d="M5 22a11 11 0 0122 0" fill="none" stroke="#6aa8ff" stroke-width="4" stroke-linecap="round"/><path d="M24 14l4 8-8 0" fill="#6aa8ff"/><circle cx="10" cy="26" r="2.5" fill="#3cc35a"/><circle cx="16" cy="26" r="2.5" fill="#3cc35a"/><circle cx="22" cy="26" r="2.5" fill="#3cc35a"/>'),
  magnet: S('<path d="M6 4h7v12a3 3 0 006 0V4h7v12a10 10 0 01-20 0z" fill="#ff5a4a" stroke="#8a1f15" stroke-width="2" stroke-linejoin="round"/><rect x="6" y="4" width="7" height="5" fill="#dfe8ee"/><rect x="19" y="4" width="7" height="5" fill="#dfe8ee"/>'),
  drone: S('<rect x="10" y="13" width="12" height="7" rx="2" fill="#ffc21a" stroke="#7a5500" stroke-width="2"/><path d="M4 10h8M20 10h8" stroke="#333" stroke-width="2.5" stroke-linecap="round"/><path d="M8 10v4M24 10v4" stroke="#5c6b78" stroke-width="2"/><circle cx="16" cy="25" r="3.5" fill="#cfd8df" stroke="#46525c" stroke-width="1.5"/>'),
  crane: S('<rect x="7" y="6" width="4" height="23" fill="#ffc21a" stroke="#7a5500" stroke-width="1.6"/><rect x="5" y="5" width="24" height="4" fill="#ffc21a" stroke="#7a5500" stroke-width="1.6"/><path d="M24 9v9" stroke="#333" stroke-width="1.6"/><rect x="21" y="18" width="6" height="5" fill="#d09252" stroke="#5a3418" stroke-width="1.5"/>'),
  crystal: S('<path d="M16 2l9 9-9 19-9-19z" fill="#6ff0ff" stroke="#3a5cc0" stroke-width="2" stroke-linejoin="round"/><path d="M7 11h18M16 2l-3 9 3 19 3-19z" stroke="#3a5cc0" stroke-width="1.4" fill="none"/>'),
  golden: S('<path d="M16 3l3.5 8 8.5.8-6.5 5.7 2 8.5L16 21.5 8.5 26l2-8.5L4 11.8l8.5-.8z" fill="#ffd84a" stroke="#b07a00" stroke-width="2" stroke-linejoin="round"/>'),
  tree: S('<rect x="14" y="18" width="5" height="11" fill="#9a6438" stroke="#5a3418" stroke-width="1.8"/><rect x="5" y="5" width="22" height="15" rx="2" fill="#5cc53b" stroke="#2f7a1f" stroke-width="2"/>'),
  star: S('<path d="M16 3l3.5 8 8.5.8-6.5 5.7 2 8.5L16 21.5 8.5 26l2-8.5L4 11.8l8.5-.8z" fill="#ffd84a" stroke="#b07a00" stroke-width="2" stroke-linejoin="round"/>'),
  share: S('<circle cx="24" cy="7" r="4" fill="#6aa8ff"/><circle cx="8" cy="16" r="4" fill="#6aa8ff"/><circle cx="24" cy="25" r="4" fill="#6aa8ff"/><path d="M11 14l10-5M11 18l10 5" stroke="#2f6ad0" stroke-width="2.5"/>'),
  play: S('<path d="M9 5l18 11-18 11z" fill="#fff" stroke="#1d6b2c" stroke-width="2.5" stroke-linejoin="round"/>')
};
export const icon = (name) => `<i class="ic">${ICONS[name] || ''}</i>`;
export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-ic]').forEach(el => { if (!el.innerHTML) el.innerHTML = ICONS[el.dataset.ic] || ''; });
}

// ---------- Toasts ----------
const toastsEl = () => document.getElementById('toasts');
export function toast(text, ic = 'star', color) {
  const el = document.createElement('div');
  el.className = 'toast';
  if (color) el.style.borderLeftColor = color;
  el.innerHTML = `${icon(ic)}<span></span>`;
  el.querySelector('span').textContent = text;
  const box = toastsEl();
  box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 2600);
}

// ---------- World-space floaters ----------
const _v = new THREE.Vector3();
export function createFloaters(camera) {
  const root = document.getElementById('floaters');
  const pool = [];
  for (let i = 0; i < 28; i++) {
    const el = document.createElement('div'); el.className = 'floater'; el.style.display = 'none';
    root.appendChild(el); pool.push({ el, life: 0, pos: new THREE.Vector3(), max: 1, cls: '' });
  }
  let cursor = 0;
  return {
    spawn(text, pos, cls = '', life = 1.0) {
      const f = pool[cursor++ % pool.length];
      f.el.textContent = text; f.pos.copy(pos); f.life = life; f.max = life;
      if (f.cls !== cls) { f.el.className = 'floater ' + cls; f.cls = cls; }
      f.el.style.display = 'block';
      f.jx = (Math.random() - 0.5) * 30;
    },
    update(dt) {
      const w = window.innerWidth, h = window.innerHeight;
      for (const f of pool) {
        if (f.life <= 0) continue;
        f.life -= dt;
        if (f.life <= 0) { f.el.style.display = 'none'; continue; }
        f.pos.y += dt * 1.6;
        _v.copy(f.pos).project(camera);
        if (_v.z > 1) { f.el.style.opacity = 0; continue; }
        const x = (_v.x * 0.5 + 0.5) * w + f.jx, y = (-_v.y * 0.5 + 0.5) * h;
        const k = f.life / f.max;
        const sc = k > 0.85 ? 1 + (k - 0.85) * 4 : 1;
        f.el.style.opacity = Math.min(1, k * 2.5);
        f.el.style.transform = `translate(${x}px, ${y}px) translate(-50%,-50%) scale(${sc})`;
      }
    }
  };
}

// ---------- Modal ----------
let onCloseCb = null;
export function openModal(title, html, opts = {}) {
  const m = document.getElementById('modal');
  document.getElementById('modal-title').textContent = title;
  const body = document.getElementById('modal-body');
  body.innerHTML = html;
  m.querySelector('.panel').classList.toggle('small', !!opts.small);
  document.getElementById('modal-close').style.display = opts.noClose ? 'none' : '';
  m.classList.remove('hidden');
  onCloseCb = opts.onClose || null;
  return body;
}
export function closeModal() {
  const m = document.getElementById('modal');
  if (m.classList.contains('hidden')) return;
  m.classList.add('hidden');
  document.getElementById('modal-body').innerHTML = '';
  const cb = onCloseCb; onCloseCb = null;
  if (cb) cb();
}
export const modalOpen = () => !document.getElementById('modal').classList.contains('hidden');

// ---------- Achievements ----------
export const ACHIEVEMENTS = [
  { id: 'first_chop', name: 'First Swing', desc: 'Chop a tree once', ic: 'axe', check: s => s.chops >= 1 },
  { id: 'timber', name: 'Timber!', desc: 'Fell 10 trees', ic: 'tree', check: s => s.totalTrees >= 10 },
  { id: 'baron', name: 'Lumber Baron', desc: 'Fell 250 trees', ic: 'tree', check: s => s.totalTrees >= 250 },
  { id: 'forest', name: 'Grove Master', desc: 'Fell 2,000 trees', ic: 'tree', check: s => s.totalTrees >= 2000 },
  { id: 'f10', name: 'Ten Floors Up', desc: 'Reach Floor 10', ic: 'tower', check: s => s.bestFloor >= 10 },
  { id: 'f25', name: 'Stone Giant', desc: 'Reach Floor 25', ic: 'tower', check: s => s.bestFloor >= 25 },
  { id: 'f50', name: 'Glass Skyline', desc: 'Reach Floor 50', ic: 'tower', check: s => s.bestFloor >= 50 },
  { id: 'f75', name: 'Golden Heights', desc: 'Reach Floor 75', ic: 'tower', check: s => s.bestFloor >= 75 },
  { id: 'f100', name: 'Into Orbit', desc: 'Reach Floor 100', ic: 'cloud', check: s => s.bestFloor >= 100 },
  { id: 'logs1k', name: 'Log Hauler', desc: 'Deliver 1,000 logs', ic: 'log', check: s => s.totalLogs >= 1000 },
  { id: 'logs20k', name: 'Timber Titan', desc: 'Deliver 20,000 logs', ic: 'log', check: s => s.totalLogs >= 20000 },
  { id: 'chainsaw', name: 'Vroom Vroom', desc: 'Unlock the Chainsaw', ic: 'saw', check: s => s.up.power >= 10 },
  { id: 'plasma', name: 'Plasma Pioneer', desc: 'Unlock the Plasma Cutter', ic: 'plasma', check: s => s.up.power >= 25 },
  { id: 'drone1', name: 'Robot Helper', desc: 'Build your first drone', ic: 'drone', check: s => s.up.drones >= 1 },
  { id: 'drone8', name: 'Drone Fleet', desc: 'Own 8 drones', ic: 'drone', check: s => s.up.drones >= 8 },
  { id: 'crystal', name: 'Shiny Find', desc: 'Fell a Crystal Pine', ic: 'crystal', check: s => s.treesByType.crystal >= 1 },
  { id: 'golden', name: 'Golden Harvest', desc: 'Fell a Golden Redwood', ic: 'golden', check: s => s.treesByType.golden >= 1 },
  { id: 'frenzy', name: 'Frenzy!', desc: 'Trigger a Golden Frenzy', ic: 'bolt', check: s => s.frenzies >= 1 },
  { id: 'rebirth1', name: 'Sky Reborn', desc: 'Perform a Sky Rebirth', ic: 'skygear', check: s => s.rebirths >= 1 },
  { id: 'rebirth5', name: 'Cloud Architect', desc: 'Perform 5 Sky Rebirths', ic: 'skygear', check: s => s.rebirths >= 5 },
  { id: 'streak7', name: 'Loyal Builder', desc: 'Claim a 7-day streak', ic: 'gift', check: s => s.daily.streak >= 7 },
  { id: 'combo10', name: 'Unstoppable Rhythm', desc: 'Reach a ×10 Chop Combo', ic: 'bolt', check: s => (s.maxCombo || 0) >= 10 },
  { id: 'overdrive', name: 'Whirlwind Cutter', desc: 'Activate Overdrive Spin 5 times', ic: 'cleave', check: s => (s.overdrives || 0) >= 5 },
  { id: 'events', name: 'Treasure Chopper', desc: 'Clear 3 Giant Trees or Sky Crates', ic: 'golden', check: s => (s.eventsCleared || 0) >= 3 },
  { id: 'million', name: 'Tower Tycoon', desc: 'Earn 1M coins in total', ic: 'coin', check: s => s.totalCoins >= 1e6 }
];
