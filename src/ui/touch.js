// On-screen touch controls (Pointer Events + optional DeviceOrientation tilt). Writes game.input.touch;
// every finger is tracked by pointerId with pointer capture so sliding off a target still releases it.
import { h, svg } from './dom.js';
import { PAUSE_GLYPH, LOOK_EYE } from './icons.js';
import { t } from '../i18n/i18n.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const DRIFT_ART = '<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="#2d2a32" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 33q10-21 30-18"/><path d="M31 9l8 6-7 8"/></g></svg>';
const STEER_DEAD = 6;
const STEER_RANGE = 60;
const TILT_DEAD = 2;
const TILT_RANGE = 17;
const SWIPE_BACK_PX = 28;
const PROTRACTOR_MAX_ANG = (62 * Math.PI) / 180;
const PROTRACTOR_R = 62;
const SPARK_R = 38;
const SPARK_C = 2 * Math.PI * SPARK_R;

const TIER_COLORS = {
  0: { arc: '#f2c14e', star: '#faf4e4' },
  1: { arc: '#3b96f5', star: '#6cb4ff' },
  2: { arc: '#f28c28', star: '#ffb86c' },
  3: { arc: '#a24ee6', star: '#d29eff' },
};

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVGNS, tag);
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  return node;
}

export function createTouch(ctx) {
  const { game } = ctx;
  const el = h('div', { class: 'kk-touch' });
  el.hidden = true;
  const offs = [];
  const state = { steer: 0, throttle: 0, brake: 0, drift: false, item: false, lookBack: false };
  let active = false;

  const listen = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    offs.push(() => target.removeEventListener(type, fn, opts));
  };

  const isTilt = () => game.settings?.steerMode === 'tilt';

  function write() {
    const out = game.input?.touch;
    if (!out) return;
    out.steer = state.steer;
    out.throttle = state.throttle;
    out.brake = state.brake;
    out.drift = state.drift;
    out.item = state.item;
    out.lookBack = state.lookBack;
  }

  function markTouch(e) {
    if (e.pointerType === 'touch' && game.input) game.input.device = 'touch';
  }

  // ------------------------------------------------------------- left half: steer (or brake in tilt mode)
  const steerZone = h('div', { class: 'kk-tzone kk-steer' });
  const steerMark = h('div', { class: 'kk-steer-mark' }, h('span', null, '‹'), h('i'), h('span', null, '›'));

  const protSvg = svgEl('svg', { viewBox: '0 0 140 80', 'aria-hidden': 'true' });
  const protLeftX = (70 - PROTRACTOR_R * Math.sin(PROTRACTOR_MAX_ANG)).toFixed(1);
  const protRightX = (70 + PROTRACTOR_R * Math.sin(PROTRACTOR_MAX_ANG)).toFixed(1);
  const protEndY = (80 - PROTRACTOR_R * Math.cos(PROTRACTOR_MAX_ANG)).toFixed(1);
  const trackD = `M ${protLeftX} ${protEndY} A ${PROTRACTOR_R} ${PROTRACTOR_R} 0 0 1 ${protRightX} ${protEndY}`;
  const protSweep = svgEl('path', { fill: 'none', stroke: '#f2c14e', 'stroke-width': '8', 'stroke-linecap': 'round' });
  const protSweepLine = svgEl('path', { fill: 'none', stroke: '#2d2a32', 'stroke-width': '1.6', 'stroke-linecap': 'round' });
  const protPuck = svgEl('circle', { cx: '70', cy: '18', r: '11', fill: '#faf4e4', stroke: '#2d2a32', 'stroke-width': '2.2' });
  const protArrow = svgEl('path', { d: 'M70 15a3 3 0 1 0 0 6a3 3 0 1 0 0-6Z', fill: '#2d2a32' });
  protSvg.append(
    svgEl('path', { d: trackD, fill: 'none', stroke: 'rgba(250,244,228,.72)', 'stroke-width': '14', 'stroke-linecap': 'round' }),
    svgEl('path', { d: trackD, fill: 'none', stroke: '#2d2a32', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-dasharray': '4 4' }),
    protSweep,
    protSweepLine,
    svgEl('circle', { cx: '70', cy: '18', r: '4.5', fill: '#faf4e4', stroke: '#2d2a32', 'stroke-width': '2' }),
    protPuck,
    protArrow,
  );
  const protractor = h('div', { class: 'kk-protractor' }, protSvg);
  protractor.hidden = true;

  let steerId = null;
  let x0 = 0;
  let y0 = 0;
  const tiltBrakeIds = new Set();
  let tiltBrakeHeld = false;
  let pillBrakeHeld = false;

  function syncBrake() {
    state.brake = (pillBrakeHeld || tiltBrakeHeld) ? 1 : 0;
  }

  function updateProtractor(v) {
    const ang = v * PROTRACTOR_MAX_ANG;
    const px = 70 + PROTRACTOR_R * Math.sin(ang);
    const py = 80 - PROTRACTOR_R * Math.cos(ang);
    protPuck.setAttribute('cx', px.toFixed(1));
    protPuck.setAttribute('cy', py.toFixed(1));
    if (Math.abs(v) > 0.01) {
      const sweepD = `M 70 18 A ${PROTRACTOR_R} ${PROTRACTOR_R} 0 0 ${ang >= 0 ? 1 : 0} ${px.toFixed(1)} ${py.toFixed(1)}`;
      protSweep.setAttribute('d', sweepD);
      protSweepLine.setAttribute('d', sweepD);
    } else {
      protSweep.removeAttribute('d');
      protSweepLine.removeAttribute('d');
    }
    if (v > 0.08) {
      protArrow.setAttribute('d', `M${(px - 3).toFixed(1)} ${(py - 4).toFixed(1)}L${(px + 4).toFixed(1)} ${py.toFixed(1)}L${(px - 3).toFixed(1)} ${(py + 4).toFixed(1)}Z`);
    } else if (v < -0.08) {
      protArrow.setAttribute('d', `M${(px + 3).toFixed(1)} ${(py - 4).toFixed(1)}L${(px - 4).toFixed(1)} ${py.toFixed(1)}L${(px + 3).toFixed(1)} ${(py + 4).toFixed(1)}Z`);
    } else {
      protArrow.setAttribute('d', `M${px.toFixed(1)} ${(py - 3).toFixed(1)}a3 3 0 1 0 0 6a3 3 0 1 0 0-6Z`);
    }
  }

  function setSteer(v) {
    state.steer = Math.max(-1, Math.min(1, v));
    updateProtractor(state.steer);
    write();
  }

  function syncMarks() {
    steerMark.hidden = isTilt() || steerId !== null;
    driftStamp.hidden = driftIds.size > 0;
  }

  listen(steerZone, 'pointerdown', (e) => {
    e.preventDefault();
    markTouch(e);
    try { steerZone.setPointerCapture(e.pointerId); } catch { /* capture can fail for synthetic events */ }
    if (isTilt()) {
      tiltBrakeIds.add(e.pointerId);
      tiltBrakeHeld = true;
      syncBrake();
      write();
      return;
    }
    if (steerId !== null) return;
    steerId = e.pointerId;
    x0 = e.clientX;
    y0 = e.clientY;
    protractor.style.left = `${x0.toFixed(1)}px`;
    protractor.style.top = `${y0.toFixed(1)}px`;
    protractor.hidden = false;
    syncMarks();
    setSteer(0);
  });

  listen(steerZone, 'pointermove', (e) => {
    if (e.pointerId !== steerId || isTilt()) return;
    const dx = e.clientX - x0;
    const abs = Math.abs(dx);
    const v = abs <= STEER_DEAD ? 0 : Math.sign(dx) * Math.min(1, (abs - STEER_DEAD) / (STEER_RANGE - STEER_DEAD));
    setSteer(v);
  });

  const endSteer = (e) => {
    if (tiltBrakeIds.delete(e.pointerId)) {
      if (tiltBrakeIds.size === 0) { tiltBrakeHeld = false; syncBrake(); write(); }
    }
    if (e.pointerId !== steerId) return;
    steerId = null;
    protractor.hidden = true;
    syncMarks();
    setSteer(0);
  };
  listen(steerZone, 'pointerup', endSteer);
  listen(steerZone, 'pointercancel', endSteer);
  listen(steerZone, 'lostpointercapture', endSteer);

  // ------------------------------------------------------------- right half: drift zone + spark ring
  const driftZone = h('div', { class: 'kk-tzone kk-drift-zone' });
  const driftStamp = h('div', { class: 'kk-drift-stamp' }, svg(DRIFT_ART));

  const sparkSvg = svgEl('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });
  const sparkArc = svgEl('circle', { cx: '50', cy: '50', r: String(SPARK_R), fill: 'none', stroke: '#3b96f5', 'stroke-width': '6.5', 'stroke-linecap': 'round', transform: 'rotate(-90 50 50)' });
  const sparkOutline = svgEl('circle', { cx: '50', cy: '50', r: String(SPARK_R), fill: 'none', stroke: '#2d2a32', 'stroke-width': '1.6', transform: 'rotate(-90 50 50)' });
  const sparkStarPath = svgEl('path', { d: 'M0 -9 L2.6 -2.6 L9 0 L2.6 2.6 L0 9 L-2.6 2.6 L-9 0 L-2.6 -2.6 Z', fill: '#6cb4ff', stroke: '#2d2a32', 'stroke-width': '1.8', 'stroke-linejoin': 'round' });
  const sparkStar = svgEl('g', { transform: 'translate(50 12)' }, sparkStarPath);
  const innerArrow = svgEl('g', { transform: 'translate(34 34) scale(0.66)', fill: 'none', stroke: '#2d2a32', 'stroke-width': '4', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: '.8' });
  innerArrow.append(svgEl('path', { d: 'M9 33q10-21 30-18' }), svgEl('path', { d: 'M31 9l8 6-7 8' }));
  sparkSvg.append(
    svgEl('circle', { cx: '50', cy: '50', r: String(SPARK_R), fill: 'rgba(250,244,228,.34)', stroke: '#2d2a32', 'stroke-width': '2.4', 'stroke-dasharray': '6 5' }),
    sparkArc,
    sparkOutline,
    sparkStar,
    innerArrow,
  );
  const driftTag = h('div', { class: 'kk-drift-tag' });
  driftTag.hidden = true;
  const driftRing = h('div', { class: 'kk-drift-ring' }, sparkSvg, driftTag);
  driftRing.hidden = true;

  const driftIds = new Set();
  let rightMode = null; // 'throttle' | 'drift' | null

  function updateSparkRing() {
    if (driftIds.size === 0) return;
    const d = game.player?.drift;
    if (!d || typeof d.tier !== 'number') {
      sparkArc.setAttribute('stroke-dasharray', `0 ${SPARK_C.toFixed(1)}`);
      sparkOutline.setAttribute('stroke-dasharray', `0 ${SPARK_C.toFixed(1)}`);
      sparkStar.style.display = 'none';
      driftTag.hidden = true;
      return;
    }
    const tier = d.active ? Math.max(0, Math.min(3, d.tier | 0)) : 0;
    const tiers = game.config?.kart?.driftTiers || [0.8, 1.6, 2.7];
    let frac = 0;
    if (d.active) {
      if (tier === 0) frac = Math.min(1, (d.charge || 0) / Math.max(0.1, tiers[0])) * 0.45;
      else if (tier === 1) frac = 0.45 + 0.35 * Math.min(1, Math.max(0, ((d.charge || 0) - tiers[0]) / Math.max(0.1, tiers[1] - tiers[0])));
      else if (tier === 2) frac = 0.65 + 0.30 * Math.min(1, Math.max(0, ((d.charge || 0) - tiers[1]) / Math.max(0.1, tiers[2] - tiers[1])));
      else frac = 1;
    }
    const col = TIER_COLORS[tier] || TIER_COLORS[0];
    const dash = (frac * SPARK_C).toFixed(1);
    const rest = (SPARK_C + 2).toFixed(1);
    sparkArc.setAttribute('stroke', col.arc);
    sparkArc.setAttribute('stroke-dasharray', `${dash} ${rest}`);
    sparkOutline.setAttribute('stroke-dasharray', `${dash} ${rest}`);
    if (frac > 0.03) {
      const ang = -Math.PI / 2 + frac * Math.PI * 2;
      const sx = 50 + SPARK_R * Math.cos(ang);
      const sy = 50 + SPARK_R * Math.sin(ang);
      sparkStar.style.display = '';
      sparkStar.setAttribute('transform', `translate(${sx.toFixed(1)} ${sy.toFixed(1)}) rotate(-18)`);
      sparkStarPath.setAttribute('fill', col.star);
    } else {
      sparkStar.style.display = 'none';
    }
    if (tier >= 1) {
      driftTag.hidden = false;
      driftTag.textContent = t('touch.driftTier', { n: tier });
      driftTag.style.background = col.arc;
    } else {
      driftTag.hidden = true;
    }
  }

  listen(driftZone, 'pointerdown', (e) => {
    e.preventDefault();
    markTouch(e);
    try { driftZone.setPointerCapture(e.pointerId); } catch { /* see above */ }
    const was = driftIds.size > 0;
    driftIds.add(e.pointerId);
    if (!was) {
      rightMode = game.phase === 'countdown' ? 'throttle' : 'drift';
      if (rightMode === 'throttle') {
        state.throttle = 1;
        state.drift = false;
      } else {
        state.drift = true;
        state.throttle = 0;
      }
      driftRing.style.left = `${e.clientX.toFixed(1)}px`;
      driftRing.style.top = `${e.clientY.toFixed(1)}px`;
      driftRing.hidden = false;
      syncMarks();
      updateSparkRing();
      write();
    }
  });

  listen(driftZone, 'pointermove', (e) => {
    if (!driftIds.has(e.pointerId)) return;
    driftRing.style.left = `${e.clientX.toFixed(1)}px`;
    driftRing.style.top = `${e.clientY.toFixed(1)}px`;
  });

  const endDrift = (e) => {
    if (!driftIds.delete(e.pointerId)) return;
    if (driftIds.size === 0) {
      rightMode = null;
      state.drift = false;
      state.throttle = 0;
      driftRing.hidden = true;
      driftTag.hidden = true;
      syncMarks();
      write();
    }
  };
  listen(driftZone, 'pointerup', endDrift);
  listen(driftZone, 'pointercancel', endDrift);
  listen(driftZone, 'lostpointercapture', endDrift);

  // ------------------------------------------------------------- brake pill & twin top-center chips
  const brakeBtn = h('div', { class: 'kk-tbtn kk-tbrake' }, t('touch.brake'));
  const brakeIds = new Set();
  listen(brakeBtn, 'pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    markTouch(e);
    try { brakeBtn.setPointerCapture(e.pointerId); } catch { /* see above */ }
    const was = brakeIds.size > 0;
    brakeIds.add(e.pointerId);
    if (!was) { brakeBtn.classList.add('is-down'); pillBrakeHeld = true; syncBrake(); write(); }
  });
  const endBrake = (e) => {
    if (!brakeIds.delete(e.pointerId)) return;
    if (brakeIds.size === 0) { brakeBtn.classList.remove('is-down'); pillBrakeHeld = false; syncBrake(); write(); }
  };
  listen(brakeBtn, 'pointerup', endBrake);
  listen(brakeBtn, 'pointercancel', endBrake);
  listen(brakeBtn, 'lostpointercapture', endBrake);

  const pauseBtn = h('div', { class: 'kk-tchip kk-tpause' }, svg(PAUSE_GLYPH));
  listen(pauseBtn, 'pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    markTouch(e);
    ctx.click();
    ctx.api('setPaused', true);
  });

  let lookBtnHeld = false;
  let swipeLookTimer = 0;
  let slotHeld = false;
  let itemPulseTimer = 0;

  function syncLookAndItem() {
    state.lookBack = lookBtnHeld || swipeLookTimer > 0;
    state.item = slotHeld || itemPulseTimer > 0;
  }

  const eyeBtn = h('div', { class: 'kk-tchip kk-teye' }, svg(LOOK_EYE));
  const lookIds = new Set();
  listen(eyeBtn, 'pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    markTouch(e);
    try { eyeBtn.setPointerCapture(e.pointerId); } catch { /* see above */ }
    const was = lookIds.size > 0;
    lookIds.add(e.pointerId);
    if (!was) { eyeBtn.classList.add('is-down'); lookBtnHeld = true; syncLookAndItem(); write(); }
  });
  const endLook = (e) => {
    if (!lookIds.delete(e.pointerId)) return;
    if (lookIds.size === 0) { eyeBtn.classList.remove('is-down'); lookBtnHeld = false; syncLookAndItem(); write(); }
  };
  listen(eyeBtn, 'pointerup', endLook);
  listen(eyeBtn, 'pointercancel', endLook);
  listen(eyeBtn, 'lostpointercapture', endLook);

  const topUtil = h('div', { class: 'kk-top-util' }, pauseBtn, eyeBtn);

  el.append(steerZone, driftZone, steerMark, driftStamp, brakeBtn, topUtil, protractor, driftRing);

  // ------------------------------------------------------------- item seal (HUD .kk-slot on touch)
  let slotId = null;
  let slotY0 = 0;
  let slotFired = false;
  let slotHoldTimer = 0;

  function clearSlotHoldTimer() {
    if (slotHoldTimer) { clearTimeout(slotHoldTimer); slotHoldTimer = 0; }
  }

  function bindSlot(slotEl) {
    listen(slotEl, 'pointerdown', (e) => {
      if (!active) return;
      e.preventDefault();
      e.stopPropagation();
      markTouch(e);
      try { slotEl.setPointerCapture(e.pointerId); } catch { /* see above */ }
      if (slotId !== null) return;
      slotId = e.pointerId;
      slotY0 = e.clientY;
      slotFired = false;
      clearSlotHoldTimer();
      // Gum trails immediately while held; other items wait briefly so a swipe-down can throw backward.
      if (game.player?.item === 'gum') {
        slotFired = true;
        slotHeld = true;
        syncLookAndItem();
        write();
      } else {
        slotHoldTimer = setTimeout(() => {
          slotHoldTimer = 0;
          if (slotId === null || slotFired) return;
          slotFired = true;
          slotHeld = true;
          syncLookAndItem();
          write();
        }, 180);
      }
    });

    listen(slotEl, 'pointermove', (e) => {
      if (!active || e.pointerId !== slotId || slotFired) return;
      if (e.clientY - slotY0 >= SWIPE_BACK_PX) {
        clearSlotHoldTimer();
        slotFired = true;
        slotHeld = true;
        itemPulseTimer = 0.12;
        swipeLookTimer = 0.12;
        syncLookAndItem();
        write();
      }
    });

    const endSlot = (e) => {
      if (e.pointerId !== slotId) return;
      clearSlotHoldTimer();
      slotId = null;
      if (!slotFired && e.type === 'pointerup') {
        slotFired = true;
        itemPulseTimer = 0.09;
      }
      slotHeld = false;
      syncLookAndItem();
      write();
    };
    listen(slotEl, 'pointerup', endSlot);
    listen(slotEl, 'pointercancel', endSlot);
    listen(slotEl, 'lostpointercapture', endSlot);
  }

  // ------------------------------------------------------------- optional tilt steering
  let tiltListening = false;
  let calActive = false;
  let calElapsed = 0;
  let calSum = 0;
  let calCount = 0;
  let tiltZero = 0;
  let tiltSmooth = 0;
  let tiltLastT = 0;
  let sawOrientation = false;
  let noSensorTimer = 0;
  let fallbackFired = false;

  function resetTiltState() {
    calActive = true;
    calElapsed = 0;
    calSum = 0;
    calCount = 0;
    tiltZero = 0;
    tiltSmooth = 0;
    tiltLastT = 0;
    sawOrientation = false;
    noSensorTimer = 0;
    fallbackFired = false;
  }

  function onOrientation(e) {
    if (!active || !isTilt()) return;
    if (e.beta == null && e.gamma == null) return;
    // Steer from how far the screen's long axis dips, read off the gravity direction (sin(beta)
    // in device-y), not from raw beta: held near upright in landscape, iOS flips beta by 180 deg
    // across vertical, so the 0.2 s calibration averaged ~90 and every lean read as one way
    // (owner's iPhone 16e, 26 Nov 2026). Which landscape side is up comes from the screen angle,
    // or from which short edge is low when the angle is not reported.
    const raw = (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.angle === 'number')
      ? screen.orientation.angle
      : (typeof window.orientation === 'number' ? window.orientation : 0);
    const angle = ((raw % 360) + 360) % 360;
    const b = (e.beta ?? 0) * Math.PI / 180, g = (e.gamma ?? 0) * Math.PI / 180;
    const upY = Math.sin(b), upX = -Math.sin(g) * Math.cos(b);
    const side = angle === 90 ? 1 : angle === 270 ? -1 : (upX <= 0 ? 1 : -1);
    const rawDeg = side * Math.asin(Math.max(-1, Math.min(1, upY))) * 180 / Math.PI;
    if (!Number.isFinite(rawDeg)) return;
    sawOrientation = true;
    noSensorTimer = 0;
    if (calActive) {
      calSum += rawDeg;
      calCount++;
    }
    const zero = calActive && calCount > 0 ? calSum / calCount : tiltZero;
    const deg = rawDeg - zero;
    // Low-pass the angle and soften the centre (power curve): raw sensor jitter at a 13 deg range made
    // the kart wobble side to side on a straight (owner playtest, 26 Nov 2026).
    const now = performance.now();
    const dtS = tiltLastT ? Math.min(0.1, (now - tiltLastT) / 1000) : 0;
    tiltLastT = now;
    tiltSmooth = dtS ? tiltSmooth + (deg - tiltSmooth) * (1 - Math.exp(-dtS / 0.06)) : deg;
    const abs = Math.abs(tiltSmooth);
    const lin = abs <= TILT_DEAD ? 0 : Math.min(1, (abs - TILT_DEAD) / (TILT_RANGE - TILT_DEAD));
    const v = Math.sign(tiltSmooth) * Math.pow(lin, 1.3);
    // No drift damping: halving tilt while drifting (on top of this curve) left the owner unable to
    // steer out of a drift; the wild drift arc came from the jitter the low-pass now removes.
    state.steer = Math.max(-1, Math.min(1, v));
    write();
  }

  // iOS only delivers orientation events after requestPermission() inside a gesture, once per launch
  // (the Capacitor shell grants it without a prompt). Asking only when the setting was picked meant a
  // relaunch got no events and the no-sensor fallback switched the saved setting to touch (owner, 26 Nov 2026).
  let motionAsked = false;
  function askMotion() {
    if (motionAsked || !isTilt() || typeof DeviceOrientationEvent === 'undefined'
      || typeof DeviceOrientationEvent.requestPermission !== 'function') return;
    motionAsked = true;
    noSensorTimer = 0;
    try {
      const req = DeviceOrientationEvent.requestPermission();
      if (req && typeof req.catch === 'function') req.catch(() => {});
    } catch { /* fallback toast handles a missing sensor */ }
  }
  listen(document, 'pointerdown', askMotion, { capture: true, passive: true });

  function syncTiltListener() {
    const want = active && isTilt();
    if (want === tiltListening) return;
    tiltListening = want;
    if (want) window.addEventListener('deviceorientation', onOrientation);
    else window.removeEventListener('deviceorientation', onOrientation);
  }

  function releaseAll() {
    steerId = null;
    tiltBrakeIds.clear();
    tiltBrakeHeld = false;
    driftIds.clear();
    rightMode = null;
    brakeIds.clear();
    pillBrakeHeld = false;
    lookIds.clear();
    lookBtnHeld = false;
    clearSlotHoldTimer();
    slotId = null;
    slotFired = false;
    slotHeld = false;
    itemPulseTimer = 0;
    swipeLookTimer = 0;
    brakeBtn.classList.remove('is-down');
    eyeBtn.classList.remove('is-down');
    protractor.hidden = true;
    driftRing.hidden = true;
    driftTag.hidden = true;
    state.steer = 0;
    state.throttle = 0;
    state.brake = 0;
    state.drift = false;
    state.item = false;
    state.lookBack = false;
    syncMarks();
    write();
  }

  function update(dt) {
    if (!active) return;
    if (game.touch && isTilt() && !game.paused) {
      if (calActive && calCount > 0) {
        calElapsed += dt;
        if (calElapsed >= 0.2) {
          tiltZero = calSum / calCount;
          calActive = false;
        }
      }
      if (!sawOrientation && !fallbackFired && game.phase === 'race') {
        noSensorTimer += dt;
        if (noSensorTimer >= 1.5) {
          fallbackFired = true;
          ctx.api('setSetting', 'steerMode', 'touch');
          ctx.toast?.(t('tutorial.toast.sensorOff'));
        }
      }
    }
    let dirty = false;
    if (rightMode === 'throttle' && game.phase !== 'countdown' && state.throttle !== 0) {
      state.throttle = 0;
      dirty = true;
    }
    if (itemPulseTimer > 0) {
      itemPulseTimer = Math.max(0, itemPulseTimer - dt);
      if (itemPulseTimer === 0) dirty = true;
    }
    if (swipeLookTimer > 0) {
      swipeLookTimer = Math.max(0, swipeLookTimer - dt);
      if (swipeLookTimer === 0) dirty = true;
    }
    if (dirty) {
      syncLookAndItem();
      write();
    }
    if (driftIds.size > 0) updateSparkRing();
  }

  let wasTiltMode = isTilt();
  function refresh() {
    const nowTilt = isTilt();
    if (nowTilt && !wasTiltMode) resetTiltState();
    wasTiltMode = nowTilt;
    if (!nowTilt && tiltBrakeHeld) {
      tiltBrakeIds.clear();
      tiltBrakeHeld = false;
      syncBrake();
      write();
    }
    if (nowTilt && steerId !== null) {
      steerId = null;
      protractor.hidden = true;
    }
    // Tilt mode brakes on the left half, so the pill sits there too: bottom right it read as the drift button.
    el.classList.toggle('kk-touch-tilt', nowTilt);
    syncTiltListener();
    syncMarks();
  }
  refresh();

  return {
    el,
    bindSlot,
    refresh,
    update,
    onRaceSetup() { resetTiltState(); },
    tiltStatus() { return { isTilt: isTilt(), sawOrientation, fallbackFired, noSensorTimer }; },
    isProtractorVisible() { return !protractor.hidden; },
    setActive(on) {
      if (on === active) return;
      active = on;
      el.hidden = !on;
      if (!on) releaseAll();
      syncTiltListener();
      syncMarks();
    },
    dispose() {
      releaseAll();
      if (tiltListening) {
        tiltListening = false;
        window.removeEventListener('deviceorientation', onOrientation);
      }
      for (const off of offs) off();
      offs.length = 0;
    },
  };
}
