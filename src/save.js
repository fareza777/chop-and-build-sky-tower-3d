// Reliable localStorage save with backup slot & schema merge.
import { freshState, UPGRADES } from './economy.js';

const KEY = 'cbst3d_save_v1', BAK = 'cbst3d_save_v1_bak', SET = 'cbst3d_settings_v1';

function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function safeSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }

function valid(o) { return o && typeof o === 'object' && typeof o.coins === 'number' && isFinite(o.coins) && typeof o.floors === 'number' && o.floors >= 1; }
function mergeState(o) {
  const s = freshState();
  for (const k of Object.keys(s)) if (o[k] !== undefined && typeof o[k] === typeof s[k]) s[k] = o[k];
  s.up = Object.assign(freshState().up, o.up || {});
  for (const u of UPGRADES) s.up[u.id] = Math.max(0, Math.min(u.max, Math.floor(s.up[u.id] || 0)));
  s.treesByType = Object.assign(freshState().treesByType, o.treesByType || {});
  s.daily = Object.assign({ last: '', streak: 0 }, o.daily || {});
  s.achievements = o.achievements || {};
  s.floors = Math.max(1, Math.floor(s.floors));
  if (!isFinite(s.wood) || s.wood < 0) s.wood = 0;
  return s;
}
export function loadState() {
  for (const k of [KEY, BAK]) {
    const raw = safeGet(k);
    if (!raw) continue;
    try { const o = JSON.parse(raw); if (valid(o)) return { state: mergeState(o), existed: true }; } catch (e) { /* try backup */ }
  }
  return { state: freshState(), existed: false };
}
let lastBak = 0;
export function saveState(s) {
  s.lastSave = Date.now();
  const raw = JSON.stringify(s);
  const ok = safeSet(KEY, raw);
  if (Date.now() - lastBak > 60000) { safeSet(BAK, raw); lastBak = Date.now(); }
  return ok;
}
export function wipeState() { try { localStorage.removeItem(KEY); localStorage.removeItem(BAK); } catch (e) {} }

export const DEFAULT_SETTINGS = { sfx: 0.8, amb: 0.5, theme: 'light', quality: 'auto', sens: 1, shake: true, hints: true };
export function loadSettings() {
  try { return Object.assign({}, DEFAULT_SETTINGS, JSON.parse(safeGet(SET) || '{}')); } catch (e) { return { ...DEFAULT_SETTINGS }; }
}
export function saveSettings(s) { safeSet(SET, JSON.stringify(s)); }
