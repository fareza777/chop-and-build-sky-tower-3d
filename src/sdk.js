// CrazyGames SDK v3 wrapper with Cloud Save (SDK.data) + safe local fallback.
const S = { sdk: null, env: 'disabled', playing: false, adActive: false, listeners: { adStarted: [], adEnded: [], mute: [] } };

function waitForScript(timeout = 1200) {
  return new Promise(res => {
    const t0 = performance.now();
    (function poll() {
      if (window.CrazyGames && window.CrazyGames.SDK) return res(true);
      if (window.__cgSdkFailed || performance.now() - t0 > timeout) return res(false);
      setTimeout(poll, 35);
    })();
  });
}

export async function initSDK() {
  try {
    const ok = await waitForScript();
    if (!ok) return S;
    const sdk = window.CrazyGames.SDK;
    await sdk.init();
    S.sdk = sdk; S.env = sdk.environment || 'local';
    try {
      const st = sdk.game.settings;
      if (st && st.muteAudio) S.listeners.mute.forEach(f => f(true));
      sdk.game.addSettingsChangeListener && sdk.game.addSettingsChangeListener(ns => S.listeners.mute.forEach(f => f(!!ns.muteAudio)));
    } catch (e) { /* optional */ }
  } catch (e) {
    S.sdk = null; S.env = 'disabled';
  }
  return S;
}
const live = () => S.sdk && S.env !== 'disabled';
export const sdkEnv = () => S.env;
export function onMuteSetting(f) { S.listeners.mute.push(f); try { if (live() && S.sdk.game.settings && S.sdk.game.settings.muteAudio) f(true); } catch (e) {} }
export function onAdState(started, ended) { S.listeners.adStarted.push(started); S.listeners.adEnded.push(ended); }

export function loadingStart() { try { live() && S.sdk.game.loadingStart(); } catch (e) {} }
export function loadingStop() { try { live() && S.sdk.game.loadingStop(); } catch (e) {} }
export function gameplayStart() {
  if (S.playing || S.adActive) return; S.playing = true;
  try { live() && S.sdk.game.gameplayStart(); } catch (e) {}
}
export function gameplayStop() {
  if (!S.playing) return; S.playing = false;
  try { live() && S.sdk.game.gameplayStop(); } catch (e) {}
}
export function happytime() { try { live() && S.sdk.game.happytime(); } catch (e) {} }
export const isPlaying = () => S.playing;

// CrazyGames Cloud Data (safe no-op locally)
export function cloudGet(key) {
  try { if (live() && S.sdk.data && S.sdk.data.getItem) return S.sdk.data.getItem(key); } catch (e) {}
  return null;
}
export function cloudSet(key, val) {
  try { if (live() && S.sdk.data && S.sdk.data.setItem) S.sdk.data.setItem(key, val); } catch (e) {}
}
export function cloudRemove(key) {
  try { if (live() && S.sdk.data && S.sdk.data.removeItem) S.sdk.data.removeItem(key); } catch (e) {}
}

export function requestAd(type) {
  return new Promise(resolve => {
    if (S.adActive) return resolve(false);
    const wasPlaying = S.playing;
    let done = false, started = false;
    const begin = () => {
      if (started) return; started = true;
      S.adActive = true;
      if (S.playing) { S.playing = false; try { live() && S.sdk.game.gameplayStop(); } catch (e) {} }
      S.listeners.adStarted.forEach(f => f(type));
    };
    const finish = (granted) => {
      if (done) return; done = true;
      S.adActive = false;
      S.listeners.adEnded.forEach(f => f(type, granted));
      if (wasPlaying) gameplayStart();
      resolve(granted);
    };
    if (live()) {
      try {
        S.sdk.ad.requestAd(type, {
          adStarted: () => begin(),
          adFinished: () => finish(true),
          adError: () => finish(type === 'midgame')
        });
      } catch (e) { finish(type === 'midgame'); }
    } else {
      begin();
      const ov = document.getElementById('fake-ad');
      if (ov) { ov.style.display = 'flex'; ov.querySelector('span').textContent = type === 'rewarded' ? 'Rewarded ad (local test)…' : 'Ad break (local test)…'; }
      setTimeout(() => { if (ov) ov.style.display = 'none'; finish(true); }, type === 'rewarded' ? 1100 : 750);
    }
  });
}

export function inviteLink(params) {
  try { if (live() && S.sdk.game.inviteLink) return S.sdk.game.inviteLink(params); } catch (e) {}
  return null;
}
