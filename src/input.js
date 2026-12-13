// Keyboard, mouse orbit/zoom/click-to-move and touch joystick/orbit/pinch.
export function createInput(canvas, joyEl, knobEl) {
  const I = {
    keys: new Set(), move: { x: 0, y: 0 }, orbitDX: 0, orbitDY: 0, zoom: 0,
    taps: [], enabled: true, usingTouch: false, sensitivity: 1
  };
  const isTypingTarget = e => e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT');
  window.addEventListener('keydown', e => {
    if (isTypingTarget(e)) return;
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    I.keys.add(k);
    if (I.onKey) I.onKey(k, e);
  });
  window.addEventListener('keyup', e => I.keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => I.keys.clear());

  // ---- Mouse ----
  let mDown = false, mx = 0, my = 0, mMoved = 0, mButton = 0;
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('mousedown', e => { mDown = true; mx = e.clientX; my = e.clientY; mMoved = 0; mButton = e.button; });
  window.addEventListener('mousemove', e => {
    if (!mDown) return;
    const dx = e.clientX - mx, dy = e.clientY - my; mx = e.clientX; my = e.clientY;
    mMoved += Math.abs(dx) + Math.abs(dy);
    if (mMoved > 6) { I.orbitDX += dx * I.sensitivity; I.orbitDY += dy * I.sensitivity; }
  });
  window.addEventListener('mouseup', e => {
    if (!mDown) return; mDown = false;
    if (mMoved <= 6 && mButton === 0 && e.target === canvas) I.taps.push({ x: e.clientX, y: e.clientY });
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); I.zoom += Math.sign(e.deltaY) * Math.min(3, Math.abs(e.deltaY) / 60 + 0.6); }, { passive: false });

  // ---- Touch ----
  const touches = new Map(); // id -> {role, sx, sy, x, y}
  let joyId = null, pinchD = 0;
  const JOY_R = 56;
  function joyShow(x, y) { joyEl.style.display = 'block'; joyEl.style.left = (x - 70) + 'px'; joyEl.style.top = (y - 70) + 'px'; knobEl.style.transform = 'translate(0px,0px)'; }
  canvas.addEventListener('touchstart', e => {
    e.preventDefault(); I.usingTouch = true;
    for (const t of e.changedTouches) {
      const leftSide = t.clientX < window.innerWidth * 0.45;
      const rec = { sx: t.clientX, sy: t.clientY, x: t.clientX, y: t.clientY, moved: 0, t0: performance.now(), role: 'orbit' };
      if (leftSide && joyId === null) { rec.role = 'joy'; joyId = t.identifier; joyShow(t.clientX, t.clientY); }
      touches.set(t.identifier, rec);
    }
    const orb = [...touches.values()].filter(r => r.role === 'orbit');
    if (orb.length === 2) pinchD = Math.hypot(orb[0].x - orb[1].x, orb[0].y - orb[1].y);
  }, { passive: false });
  canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const r = touches.get(t.identifier); if (!r) continue;
      const dx = t.clientX - r.x, dy = t.clientY - r.y;
      r.x = t.clientX; r.y = t.clientY; r.moved += Math.abs(dx) + Math.abs(dy);
      if (r.role === 'joy') {
        let jx = r.x - r.sx, jy = r.y - r.sy; const len = Math.hypot(jx, jy);
        if (len > JOY_R) { jx = jx / len * JOY_R; jy = jy / len * JOY_R; }
        knobEl.style.transform = `translate(${jx}px,${jy}px)`;
        const dead = 0.12; let mxv = jx / JOY_R, myv = jy / JOY_R;
        const m = Math.hypot(mxv, myv);
        if (m < dead) { mxv = 0; myv = 0; } else { const s = (m - dead) / (1 - dead) / m; mxv *= s; myv *= s; }
        I.move.x = mxv; I.move.y = myv;
      }
    }
    const orb = [...touches.values()].filter(r => r.role === 'orbit');
    if (orb.length === 1 && orb[0].moved > 8) {
      // single-finger orbit (use last delta)
    }
    if (orb.length === 2) {
      const d = Math.hypot(orb[0].x - orb[1].x, orb[0].y - orb[1].y);
      if (pinchD) I.zoom -= (d - pinchD) * 0.06;
      pinchD = d;
    }
  }, { passive: false });
  // orbit deltas computed separately to avoid mixing with pinch
  let lastOrb = null;
  canvas.addEventListener('touchmove', e => {
    const orb = [...touches.entries()].filter(([, r]) => r.role === 'orbit');
    if (orb.length !== 1) { lastOrb = null; return; }
    const [id, r] = orb[0];
    if (lastOrb && lastOrb.id === id) { I.orbitDX += (r.x - lastOrb.x) * 1.2 * I.sensitivity; I.orbitDY += (r.y - lastOrb.y) * 1.2 * I.sensitivity; }
    lastOrb = { id, x: r.x, y: r.y };
  }, { passive: false });
  const end = e => {
    for (const t of e.changedTouches) {
      const r = touches.get(t.identifier); if (!r) continue;
      if (r.role === 'joy') { joyId = null; I.move.x = 0; I.move.y = 0; joyEl.style.display = 'none'; }
      else if (r.moved < 10 && performance.now() - r.t0 < 350) I.taps.push({ x: r.x, y: r.y });
      touches.delete(t.identifier);
    }
    lastOrb = null; pinchD = 0;
  };
  canvas.addEventListener('touchend', end); canvas.addEventListener('touchcancel', end);

  I.reset = () => { I.keys.clear(); I.move.x = I.move.y = 0; I.orbitDX = I.orbitDY = I.zoom = 0; I.taps.length = 0; touches.clear(); joyId = null; joyEl.style.display = 'none'; };
  // Combined movement vector (x: right, y: forward) in camera space
  I.getMove = () => {
    let x = I.move.x, y = -I.move.y;
    const k = I.keys;
    if (k.has('w') || k.has('arrowup')) y += 1;
    if (k.has('s') || k.has('arrowdown')) y -= 1;
    if (k.has('a') || k.has('arrowleft')) x -= 1;
    if (k.has('d') || k.has('arrowright')) x += 1;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return { x, y };
  };
  return I;
}
