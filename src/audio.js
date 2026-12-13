// 100% procedural Web Audio foley. No music, no instruments — only tactile mechanical/nature SFX.
export function createAudio() {
  const A = { ctx: null, master: null, sfx: null, amb: null, sfxVol: 0.8, ambVol: 0.5, muted: false, adMuted: false, sdkMuted: false };
  let noiseBuf = null;
  const last = {};
  function throttle(key, ms) { const n = performance.now(); if (last[key] && n - last[key] < ms) return true; last[key] = n; return false; }

  A.init = () => {
    if (A.ctx) { if (A.ctx.state === 'suspended' && !A.adMuted) A.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = new AC(); A.ctx = ctx;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination);
    A.master = ctx.createGain(); A.master.connect(comp);
    A.sfx = ctx.createGain(); A.sfx.connect(A.master);
    A.amb = ctx.createGain(); A.amb.connect(A.master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    A.applyVolumes();
    startAmbience();
  };
  A.applyVolumes = () => {
    if (!A.ctx) return;
    const on = !(A.muted || A.adMuted || A.sdkMuted);
    A.master.gain.setTargetAtTime(on ? 1 : 0, A.ctx.currentTime, 0.03);
    A.sfx.gain.value = A.sfxVol; A.amb.gain.value = A.ambVol * 0.6;
  };
  A.setAdMute = (m) => {
    A.adMuted = m;
    if (!A.ctx) return;
    if (m) { A.master.gain.value = 0; A.ctx.suspend(); } else { A.ctx.resume(); A.applyVolumes(); }
  };

  function noise(dur, filterType, freq, q, gain, t0 = 0, dest) {
    const ctx = A.ctx, t = ctx.currentTime + t0;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest || A.sfx);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
    return f;
  }
  function thump(f0, f1, dur, gain, t0 = 0, type = 'sine') {
    const ctx = A.ctx, t = ctx.currentTime + t0;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(A.sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  const ok = () => A.ctx && A.ctx.state === 'running';

  // Axe biting wood (combo subtly tightens woody resonance — strictly non-musical foley)
  A.chop = (power = 1, combo = 0) => {
    if (!ok() || throttle('chop', 45)) return;
    const boost = 1 + Math.min(0.35, combo * 0.03);
    const p = (0.9 + Math.random() * 0.2) * boost;
    thump(170 * p, 55, 0.14, 0.7 * power);
    noise(0.07, 'bandpass', 1500 * p, 1.4, 0.55 * power);
    noise(0.16, 'lowpass', 600, 0.7, 0.25 * power, 0.01);
  };
  A.chainsaw = () => {
    if (!ok() || throttle('saw', 70)) return;
    const ctx = A.ctx, t = ctx.currentTime, dur = 0.22;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.linearRampToValueAtTime(120, t + dur);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 38; const lg = ctx.createGain(); lg.gain.value = 0.35;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1900;
    lfo.connect(lg); lg.connect(g.gain);
    o.connect(f); f.connect(g); g.connect(A.sfx);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
    noise(0.12, 'highpass', 2500, 0.7, 0.18);
  };
  A.plasma = () => {
    if (!ok() || throttle('zap', 60)) return;
    noise(0.16, 'highpass', 4000, 0.6, 0.3);
    noise(0.1, 'bandpass', 900, 3, 0.25, 0.02);
    thump(900, 260, 0.12, 0.12, 0, 'square');
  };
  A.creak = () => { if (!ok()) return; noise(0.35, 'bandpass', 380, 6, 0.25); };
  A.crash = (size = 1) => {
    if (!ok() || throttle('crash', 90)) return;
    thump(80, 32, 0.5, 0.9 * size);
    noise(0.8, 'lowpass', 700, 0.8, 0.6 * size);
    noise(0.35, 'bandpass', 2600, 1, 0.25 * size, 0.03);
    for (let i = 0; i < 4; i++) noise(0.05, 'bandpass', 1800 + Math.random() * 1500, 2, 0.15, 0.06 + i * 0.05);
  };
  A.tok = () => { if (!ok() || throttle('tok', 55)) return; noise(0.05, 'bandpass', 950 + Math.random() * 300, 4, 0.28); };
  A.ratchet = (n = 6) => {
    if (!ok() || throttle('ratchet', 300)) return;
    for (let i = 0; i < n; i++) noise(0.025, 'highpass', 3000, 1, 0.22, i * 0.035);
  };
  A.snap = () => {
    if (!ok()) return;
    noise(0.03, 'highpass', 2500, 1, 0.5);
    thump(130, 45, 0.25, 0.8, 0.015);
    noise(0.25, 'lowpass', 500, 1, 0.35, 0.02);
    for (let i = 0; i < 3; i++) noise(0.03, 'bandpass', 1300, 3, 0.25, 0.09 + i * 0.045);
  };
  A.crateCrack = () => {
    if (!ok()) return;
    thump(190, 65, 0.22, 0.75);
    for (let i = 0; i < 5; i++) noise(0.04, 'bandpass', 1400 + i * 320, 2, 0.32, i * 0.03);
  };
  A.overdrive = () => {
    if (!ok()) return;
    A.whoosh(true, 0.65);
    thump(110, 48, 0.35, 0.7);
    for (let i = 0; i < 5; i++) noise(0.05, 'highpass', 2800, 1, 0.22, i * 0.06);
  };
  A.click = () => { if (!ok() || throttle('click', 40)) return; noise(0.025, 'bandpass', 2200, 2, 0.3); };
  A.buy = () => { if (!ok()) return; noise(0.03, 'bandpass', 1800, 3, 0.4); noise(0.03, 'bandpass', 2600, 3, 0.35, 0.06); thump(220, 90, 0.1, 0.25, 0.02); };
  A.deny = () => { if (!ok()) return; thump(140, 110, 0.12, 0.25, 0, 'square'); };
  A.whoosh = (up = true, dur = 0.7) => {
    if (!ok()) return;
    const f = noise(dur, 'bandpass', up ? 300 : 2400, 1.5, 0.45);
    f.frequency.exponentialRampToValueAtTime(up ? 3200 : 300, A.ctx.currentTime + dur);
  };
  A.rumble = () => { if (!ok()) return; thump(60, 28, 1.4, 0.8); noise(1.6, 'lowpass', 220, 0.7, 0.6); };
  A.sparkle = () => { if (!ok() || throttle('spark', 120)) return; for (let i = 0; i < 4; i++) noise(0.04, 'highpass', 6000, 1, 0.12, i * 0.04); };

  function startAmbience() {
    const ctx = A.ctx;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = ctx.createGain(); g.gain.value = 0.18;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 180;
    lfo.connect(lg); lg.connect(f.frequency);
    const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.13; const lg2 = ctx.createGain(); lg2.gain.value = 0.07;
    lfo2.connect(lg2); lg2.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(A.amb);
    src.start(); lfo.start(); lfo2.start();
    const r = ctx.createBufferSource(); r.buffer = noiseBuf; r.loop = true; r.playbackRate.value = 0.7;
    const rf = ctx.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 3200; rf.Q.value = 0.8;
    const rg = ctx.createGain(); rg.gain.value = 0.025;
    const l3 = ctx.createOscillator(); l3.frequency.value = 0.21; const l3g = ctx.createGain(); l3g.gain.value = 0.02;
    l3.connect(l3g); l3g.connect(rg.gain);
    r.connect(rf); rf.connect(rg); rg.connect(A.amb); r.start(); l3.start();
  }
  return A;
}
