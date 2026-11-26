// Interactive 4-step training mode + first-launch steering choice (ARCHITECTURE.md §10.4).
import * as THREE from 'three';
import { h, svg, clear, up, lt } from './dom.js';
import { sheet } from './menus.js';
import { FocusList } from './nav.js';
import { CHOICE_TILT_ART, CHOICE_TOUCH_ART } from './icons.js';
import { wrap01 } from '../core/math.js';
import { t } from '../i18n/i18n.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const CHECK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#faf4e4" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const STAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7Z" stroke="#2d2a32" stroke-width="1.8" stroke-linejoin="round"/></svg>';

const TRAINING_OPTS = { mode: 'training', track: 'meadow', cls: '80', cpuCount: 0, character: 'tilki', skipIntro: true, laps: 99 };
const FIRST_RACE_OPTS = { mode: 'single', track: 'meadow', cls: '80', cpuCount: 7, character: 'tilki' };

// Synchronously invokes DeviceOrientationEvent.requestPermission() inside the user gesture when present.
export function requestTiltPermission(ctx, onDone) {
  if (typeof DeviceOrientationEvent === 'undefined') {
    ctx.api('setSetting', 'steerMode', 'touch');
    ctx.toast?.(t('tutorial.toast.sensorOff'));
    onDone('touch');
    return;
  }
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    try {
      const req = DeviceOrientationEvent.requestPermission();
      if (req && typeof req.then === 'function') {
        req.then((res) => {
          const ok = res === 'granted';
          ctx.api('setSetting', 'steerMode', ok ? 'tilt' : 'touch');
          if (!ok) ctx.toast?.(t('tutorial.toast.sensorOff'));
          onDone(ok ? 'tilt' : 'touch');
        }).catch(() => {
          ctx.api('setSetting', 'steerMode', 'touch');
          ctx.toast?.(t('tutorial.toast.sensorOff'));
          onDone('touch');
        });
        return;
      }
      const ok = req === 'granted';
      ctx.api('setSetting', 'steerMode', ok ? 'tilt' : 'touch');
      if (!ok) ctx.toast?.(t('tutorial.toast.sensorOff'));
      onDone(ok ? 'tilt' : 'touch');
      return;
    } catch {
      ctx.api('setSetting', 'steerMode', 'touch');
      ctx.toast?.(t('tutorial.toast.sensorOff'));
      onDone('touch');
      return;
    }
  }
  ctx.api('setSetting', 'steerMode', 'tilt');
  onDone('tilt');
}

// ----------------------------------------------------------------- Step 0: Steering Choice screen
export function buildChoiceScreen(ctx) {
  const el = h('div', { class: 'kk-screen kk-choice-screen' });

  const skipAction = () => {
    ctx.api('setSetting', 'seenTutorialChoice', true);
    ctx.api('setMenuScreen', 'mode');
  };

  const launchTraining = () => {
    ctx.api('setSetting', 'seenTutorialChoice', true);
    ctx.api('startRace', TRAINING_OPTS);
  };

  el.appendChild(h('div', { class: 'kk-head kk-pop' }, sheet([
    h('div', { class: 'kk-kicker' }, up(t('tutorial.choice.kicker'))),
    h('div', { class: 'kk-h' }, lt(t('tutorial.choice.title'))),
  ], { dk: 2 })));

  const skipBtn = h('button', { class: 'kk-tut-choice-skip kk-pop', style: { '--d': '80ms' } },
    sheet(t('tutorial.choice.skip'), { dk: 4, rot: 1.4 }));
  el.appendChild(skipBtn);

  const tiltCard = h('button', { class: 'kk-choice-card is-featured kk-pop', 'data-choice': 'tilt', style: { '--d': '120ms' } },
    h('span', { class: 'kk-choice-badge' }, t('tutorial.choice.rec')),
    sheet([
      h('div', { class: 'kk-choice-art' },
        h('div', { class: 'kk-dots', style: { color: '#f2c14e' } }),
        svg(CHOICE_TILT_ART)),
      h('div', { class: 'kk-h' }, lt(t('tutorial.choice.tilt.title'), 'card', { colors: { plate: '#f2c14e' } })),
      h('p', null, t('tutorial.choice.tilt.desc')),
      h('div', { class: 'kk-choice-tags' },
        h('span', { class: 'kk-tag' }, up(t('tutorial.choice.tilt.tag1'))),
        h('span', { class: 'kk-tag' }, up(t('tutorial.choice.tilt.tag2')))),
      h('div', { class: 'kk-choice-foot' }, h('i', { class: 'kk-choice-dot' }), t('tutorial.choice.tilt.foot')),
    ], { dk: 0, rot: -1.1 }),
    h('i', { class: 'kk-ribbon' }));

  const touchCard = h('button', { class: 'kk-choice-card kk-pop', 'data-choice': 'touch', style: { '--d': '190ms' } },
    sheet([
      h('div', { class: 'kk-choice-art' },
        h('div', { class: 'kk-dots', style: { color: '#5f7fa3' } }),
        svg(CHOICE_TOUCH_ART)),
      h('div', { class: 'kk-h' }, lt(t('tutorial.choice.touch.title'), 'card', { colors: { plate: '#5f7fa3' } })),
      h('p', null, t('tutorial.choice.touch.desc')),
      h('div', { class: 'kk-choice-tags' },
        h('span', { class: 'kk-tag' }, up(t('tutorial.choice.touch.tag1'))),
        h('span', { class: 'kk-tag' }, up(t('tutorial.choice.touch.tag2')))),
      h('div', { class: 'kk-choice-foot' }, t('tutorial.choice.touch.foot')),
    ], { dk: 2, rot: 0.9 }),
    h('i', { class: 'kk-ribbon' }));

  el.appendChild(h('div', { class: 'kk-choice-row' }, tiltCard, touchCard));

  const focus = new FocusList(ctx, { onBack: skipAction });
  const items = [
    { el: tiltCard, confirm: () => requestTiltPermission(ctx, launchTraining) },
    { el: touchCard, confirm: () => { ctx.api('setSetting', 'steerMode', 'touch'); launchTraining(); } },
    { el: skipBtn, confirm: skipAction },
  ];

  return { el, focus, items, index: 0 };
}

// ----------------------------------------------------------------- Active Training Overlay (Steps 1–4 + Ready)
export function createTutorial(ctx, { touch, root }) {
  const { game } = ctx;
  const el = h('div', { class: 'kk-layer kk-tut' });
  el.hidden = true;

  const progPips = [1, 2, 3, 4].map((n) => h('span', { class: 'kk-tut-pip', 'data-step': String(n) }, String(n)));
  const progLabel = h('span', { class: 'kk-tut-plabel' });
  const progEl = h('div', { class: 'kk-tut-prog' },
    h('div', { class: 'kk-paper kk-dk1' },
      progPips[0], h('i', { class: 'kk-tut-dash' }, '–'),
      progPips[1], h('i', { class: 'kk-tut-dash' }, '–'),
      progPips[2], h('i', { class: 'kk-tut-dash' }, '–'),
      progPips[3],
      h('span', { class: 'kk-tut-sep' }),
      progLabel));

  const skipBtn = h('button', { class: 'kk-tut-skip' },
    h('div', { class: 'kk-paper kk-dk4' }, t('tutorial.skip')));
  skipBtn.addEventListener('click', (e) => {
    if (e.detail === 0) return;
    e.stopPropagation();
    ctx.click();
    quitToMode();
  });

  const slipDot = h('i', { class: 'kk-tut-dot' });
  const slipText = h('span', { class: 'kk-tut-slib' });
  const pipFwd = h('span', { class: 'kk-tut-subpip' }, t('tutorial.s3.pipFwd'));
  const pipBack = h('span', { class: 'kk-tut-subpip' }, t('tutorial.s3.pipBack'));
  const subPips = h('span', { class: 'kk-tut-subpips' }, pipFwd, pipBack);
  subPips.hidden = true;
  const slipEl = h('div', { class: 'kk-tut-slip' },
    h('i', { class: 'kk-tape' }),
    h('div', { class: 'kk-paper kk-dk3' }, slipDot, slipText, subPips));

  const deadTiltBtn = h('button', { class: 'kk-tut-switch' }, t('tutorial.switchToTouch'));
  deadTiltBtn.hidden = true;
  deadTiltBtn.addEventListener('click', (e) => {
    if (e.detail === 0) return;
    e.stopPropagation();
    ctx.click();
    ctx.api('setSetting', 'steerMode', 'touch');
    ctx.toast?.(t('tutorial.toast.sensorOff'));
  });
  const slipWrap = h('div', { class: 'kk-tut-slipwrap' }, slipEl, deadTiltBtn);

  // Per-step stamp card (non-blocking, 1.1 s)
  const stampTitle = lt(t('tutorial.stamp.nice'), 'light', { colors: { fill: '#2e4f58', shadow: 'rgba(45,42,50,.22)' } });
  const stampSub = h('div', { class: 'kk-tut-stampsub' });
  const stampEl = h('div', { class: 'kk-tut-stamp' },
    svg(STAR_SVG, 'kk-tut-star is-l'),
    svg(STAR_SVG, 'kk-tut-star is-r'),
    h('div', { class: 'kk-paper kk-dk2' },
      h('span', { class: 'kk-tut-check' }, svg(CHECK_SVG)),
      h('span', { class: 'kk-tut-stampl' }, stampTitle)),
    stampSub);
  stampEl.hidden = true;

  // Step 1 zone cues (tilt gauge / touch dashed protractor)
  const tiltBubble = document.createElementNS(SVGNS, 'circle');
  tiltBubble.setAttribute('cx', '70');
  tiltBubble.setAttribute('cy', '24');
  tiltBubble.setAttribute('r', '7');
  tiltBubble.setAttribute('fill', '#f2c14e');
  tiltBubble.setAttribute('stroke', '#2d2a32');
  tiltBubble.setAttribute('stroke-width', '2.2');
  const tiltArcSvg = document.createElementNS(SVGNS, 'svg');
  tiltArcSvg.setAttribute('viewBox', '0 0 140 86');
  tiltArcSvg.setAttribute('aria-hidden', 'true');
  tiltArcSvg.innerHTML = `<path d="M24 58 A54 54 0 0 1 116 58" fill="none" stroke="rgba(250,244,228,.82)" stroke-width="14" stroke-linecap="round"/><path d="M24 58 A54 54 0 0 1 116 58" fill="none" stroke="#2d2a32" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round"/><path d="M16 44q2-14 11-22" fill="none" stroke="#2d2a32" stroke-width="2.4" stroke-linecap="round"/><path d="M12 39l4 6 5-4" fill="none" stroke="#2d2a32" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M124 44q-2-14-11-22" fill="none" stroke="#d9483b" stroke-width="2.4" stroke-linecap="round"/><path d="M128 39l-4 6-5-4" fill="none" stroke="#d9483b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><g transform="rotate(-7 70 56)"><rect x="44" y="40" width="52" height="32" rx="5" fill="#faf4e4" stroke="#2d2a32" stroke-width="2.6"/><path d="M62 56h16M73 51l5 5-5 5" fill="none" stroke="#2d2a32" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  tiltArcSvg.appendChild(tiltBubble);
  const tiltCueLabel = h('div', { class: 'kk-tut-pill' }, t('tutorial.s1.cueTilt'));
  const s1TiltCue = h('div', { class: 'kk-tut-s1tilt' }, tiltArcSvg, tiltCueLabel);

  const s1TouchCue = h('div', { class: 'kk-tut-s1touch' },
    svg('<svg viewBox="0 0 150 86" aria-hidden="true"><path d="M20 60 A60 60 0 0 1 130 60" fill="none" stroke="rgba(250,244,228,.75)" stroke-width="14" stroke-linecap="round"/><path d="M20 60 A60 60 0 0 1 130 60" fill="none" stroke="#2d2a32" stroke-width="2.2" stroke-dasharray="5 5" stroke-linecap="round"/><circle cx="75" cy="24" r="11" fill="#faf4e4" stroke="#2d2a32" stroke-width="2.4"/><path d="M46 28l-8 4 8 4M104 28l8 4-8 4" fill="none" stroke="#2d2a32" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'),
    h('div', { class: 'kk-tut-pill' }, t('tutorial.s1.cueTouch')));

  // Step 2 zone cue (right drift bracket + 3-dot tier meter)
  const tierD1 = h('span', { class: 'kk-tut-tier is-t1' }, h('i'), t('tutorial.s2.tier1'));
  const tierD2 = h('span', { class: 'kk-tut-tier is-t2' }, h('i'), t('tutorial.s2.tier2'));
  const tierD3 = h('span', { class: 'kk-tut-tier is-t3' }, h('i'), t('tutorial.s2.tier3'));
  const s2Cue = h('div', { class: 'kk-tut-s2' },
    h('div', { class: 'kk-tut-tiers' },
      h('div', { class: 'kk-paper kk-dk4' }, tierD1, h('b', null, '›'), tierD2, h('b', null, '›'), tierD3)),
    h('div', { class: 'kk-tut-bracket' }));

  // Step 3 zone cue (slot tap ripple / downward swipe cue)
  const s3Cue = h('div', { class: 'kk-tut-s3' },
    h('div', { class: 'kk-tut-slotring' }),
    h('div', { class: 'kk-tut-swipearrow' },
      svg('<svg viewBox="0 0 28 46" aria-hidden="true"><circle cx="14" cy="7" r="4.5" fill="#f2c14e" stroke="#2d2a32" stroke-width="2"/><path d="M14 14v24" stroke="#d9483b" stroke-width="4" stroke-dasharray="6 4" stroke-linecap="round"/><path d="M6 31l8 10 8-10" fill="none" stroke="#2d2a32" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'),
      h('div', { class: 'kk-tut-pill is-left' }, t('tutorial.s3.swipeCue'))));

  // Step 4 zone cue (FREN halo + arrow + Tilt left-half card)
  const s4LeftCard = h('div', { class: 'kk-tut-s4left' },
    h('div', { class: 'kk-paper kk-dk4' },
      h('span', { class: 'kk-tut-s4ico' }, '■'),
      h('div', null, h('b', null, t('tutorial.s4.leftTitle')), h('small', null, t('tutorial.s4.leftSub')))));
  const s4BrakeCue = h('div', { class: 'kk-tut-s4brake' },
    h('div', { class: 'kk-tut-s4above' },
      h('div', { class: 'kk-tut-pill' }, t('tutorial.s4.cueHold')),
      svg('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v15M6 13l6 7 6-7" fill="none" stroke="#d9483b" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>')),
    h('div', { class: 'kk-tut-frenhalo' }));
  const s4Cue = h('div', { class: 'kk-tut-s4' }, s4LeftCard, s4BrakeCue);

  // Ready card overlay + confetti
  const readyWrap = h('div', { class: 'kk-tut-readywrap' });
  readyWrap.hidden = true;

  const zoneCues = h('div', { class: 'kk-tut-zones' }, s1TiltCue, s1TouchCue, s2Cue, s3Cue, s4Cue);
  el.append(progEl, skipBtn, slipWrap, stampEl, zoneCues, readyWrap);

  // ----------------------------------------------------------------- state
  let active = false;
  let step = 0; // 1..4, 5 = ready
  let completed = new Set();
  let stampTimer = 0;
  let readyDelay = 0;
  let nudgeText = '';
  let nudgeTimer = 0;

  // Step 1
  let s1LeftT = 0, s1RightT = 0, s1Dist = 0, s1IdleT = 0, s1OffT = 0;
  // Step 2
  let s2K1Count = 0, s2IdleT = 0, s2HopTimer = 0;
  // Step 3
  let s3FwdDone = false, s3BackDone = false, s3ReloadTimer = 0, s3NoBoxTimer = 0, s3HoldIdleT = 0, s3SpawnedExtra = false, s3LastDist = 0;
  // Step 4
  let s4Stopped = false, s4RevTime = 0, s4RevDist = 0, s4IdleT = 0;

  // 3D DUR / STOP strip
  let stopGroup = null;
  const stopDisposables = [];

  function syncExpose() {
    game.tutorial = {
      active,
      step,
      subStep: step === 3 ? (s3FwdDone ? '3b' : '3a') : null,
      completedSteps: [...completed].sort(),
      k1Count: s2K1Count,
      ready: step === 5,
    };
  }

  function isTouchMode() { return ctx.device() === 'touch'; }
  function isTilt() { return isTouchMode() && game.settings?.steerMode === 'tilt'; }

  function flashNudge(msg, dur = 2.4) {
    nudgeText = msg;
    nudgeTimer = dur;
  }

  function disposeStopStrip() {
    if (!stopGroup) return;
    game.scene?.remove(stopGroup);
    for (const d of stopDisposables) {
      try { d.dispose(); } catch { /* already disposed */ }
    }
    stopDisposables.length = 0;
    stopGroup = null;
  }

  function makeStopTexture(label) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = '#faf4e4';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#d9483b';
    for (let x = -96; x < c.width + 96; x += 48) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 24, 0);
      g.lineTo(x + 68, c.height);
      g.lineTo(x + 44, c.height);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = '#2d2a32';
    g.lineWidth = 8;
    g.strokeRect(4, 4, c.width - 8, c.height - 8);
    g.fillStyle = '#d9483b';
    g.fillRect(360, 12, 132, 72);
    g.strokeRect(360, 12, 132, 72);
    g.fillStyle = '#faf4e4';
    g.font = '900 44px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, 426, 49);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function spawnStopStrip() {
    disposeStopStrip();
    const track = game.track;
    const p = game.player;
    if (!track || !p || !game.scene || !game.materials) return;
    const tAhead = wrap01(((p.trackInfo?.dist || 0) + 40) / track.length);
    const s = track.sampleAt(tAhead, {});
    const width = (s.halfWidth || 10) * 1.92;
    const depth = 2.6;

    const tex = makeStopTexture(t('tutorial.stopSign'));
    const geo = new THREE.PlaneGeometry(width, depth);
    geo.rotateX(-Math.PI / 2);
    const mat = game.materials.paper('#ffffff', { unique: true, map: tex, side: THREE.DoubleSide });
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -2;
    mat.polygonOffsetUnits = -2;

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'tutorial:stopStrip';
    mesh.receiveShadow = true;

    const basis = new THREE.Matrix4().makeBasis(
      s.right.clone().normalize(),
      s.up.clone().normalize(),
      s.tangent.clone().normalize(),
    );
    mesh.quaternion.setFromRotationMatrix(basis);
    mesh.position.copy(s.pos).addScaledVector(s.up, 0.04);

    stopGroup = new THREE.Group();
    stopGroup.name = 'tutorial:stopGroup';
    stopGroup.add(mesh);
    game.scene.add(stopGroup);
    stopDisposables.push(tex, geo, mat);
  }

  function markCompletedSettings() {
    ctx.api('setSetting', 'seenTutorial', true);
    ctx.api('setSetting', 'seenTutorialChoice', true);
  }

  function quitToMode() {
    disposeStopStrip();
    ctx.api('quitToTitle');
    ctx.api('setMenuScreen', 'mode');
  }

  function initStep(n) {
    step = n;
    nudgeText = '';
    nudgeTimer = 0;
    s1LeftT = s1RightT = s1Dist = s1IdleT = s1OffT = 0;
    s2K1Count = s2IdleT = s2HopTimer = 0;
    s3FwdDone = s3BackDone = false;
    s3ReloadTimer = s3NoBoxTimer = s3HoldIdleT = 0;
    s3SpawnedExtra = false;
    s3LastDist = game.player?.trackInfo?.dist || 0;
    s4Stopped = false;
    s4RevTime = s4RevDist = s4IdleT = 0;

    if (n === 3 && game.player && !game.player.item && !(game.player.roulette > 0)) {
      // Nothing held yet: watch for box pickup
    }
    if (n === 4) spawnStopStrip();
    else disposeStopStrip();
    syncExpose();
  }

  function succeed(n) {
    if (stampTimer > 0 || step !== n) return;
    completed.add(n);
    if (n === 4) disposeStopStrip();
    ctx.click();
    stampSub.textContent = t(`tutorial.stamp.${n}`);
    stampEl.hidden = false;
    if (!ctx.reduced()) {
      stampEl.classList.remove('is-pop');
      void stampEl.offsetWidth;
      stampEl.classList.add('is-pop');
    }
    stampTimer = 1.1;
    if (n === 4) readyDelay = 0.5;
    syncExpose();
  }

  function openReady() {
    step = 5;
    if (game.player) game.player.autopilot = true;
    markCompletedSettings();
    renderReady();
    readyWrap.hidden = false;
    syncExpose();
  }

  function renderReady() {
    clear(readyWrap);
    const colors = ['#f2c14e', '#d9483b', '#5f7fa3', '#6f9a58', '#faf4e4'];
    const confetti = h('div', { class: 'kk-tut-confetti' });
    for (let i = 0; i < 12; i++) {
      confetti.appendChild(h('i', {
        style: {
          left: `${6 + ((i * 8.1) % 88)}%`,
          top: `${8 + ((i * 19) % 78)}%`,
          background: colors[i % colors.length],
          transform: `rotate(${(i * 37) % 180}deg)`,
          animationDelay: `${(i * 0.14).toFixed(2)}s`,
        },
      }));
    }

    const badges = ['b1', 'b2', 'b3', 'b4'].map((k) =>
      h('div', { class: 'kk-tut-rbadge' },
        h('span', { class: 'kk-tut-check' }, svg(CHECK_SVG)),
        h('b', null, t(`tutorial.ready.${k}`))));

    const modeName = t(game.settings?.steerMode === 'tilt' ? 'set.steerMode.tilt' : 'set.steerMode.touch');
    const toggleLabel = t(game.settings?.steerMode === 'tilt' ? 'tutorial.ready.toTouch' : 'tutorial.ready.toTilt');
    const switchLink = h('button', { class: 'kk-tut-rlink' }, toggleLabel);
    switchLink.addEventListener('click', (e) => {
      if (e.detail === 0) return;
      ctx.click();
      if (game.settings?.steerMode === 'tilt') {
        ctx.api('setSetting', 'steerMode', 'touch');
        renderReady();
      } else {
        requestTiltPermission(ctx, () => renderReady());
      }
    });

    const steerPill = h('div', { class: 'kk-tut-rsteer' },
      h('span', null, t('tutorial.ready.steer', { mode: modeName })),
      h('i', null, '·'),
      switchLink);

    const backBtn = h('button', { class: 'kk-tut-rbtn' },
      h('div', { class: 'kk-paper kk-dk4' }, t('tutorial.ready.back')));
    backBtn.addEventListener('click', (e) => {
      if (e.detail === 0) return;
      ctx.click();
      markCompletedSettings();
      quitToMode();
    });

    const startBtn = h('button', { class: 'kk-tut-rbtn is-primary' },
      h('div', { class: 'kk-paper kk-dk1' }, t('tutorial.ready.start')));
    startBtn.addEventListener('click', (e) => {
      if (e.detail === 0) return;
      ctx.click();
      markCompletedSettings();
      disposeStopStrip();
      ctx.api('startRace', FIRST_RACE_OPTS);
    });

    const card = h('div', { class: 'kk-tut-ready kk-pop' },
      h('i', { class: 'kk-tape' }),
      h('div', { class: 'kk-paper kk-dk0' },
        h('div', { class: 'kk-kicker' }, up(t('tutorial.ready.kicker'))),
        h('div', { class: 'kk-h' }, lt(t('tutorial.ready.title'))),
        h('p', { class: 'kk-tut-rsub' }, t('tutorial.ready.sub')),
        h('div', { class: 'kk-tut-rbadges' }, badges),
        isTouchMode() ? steerPill : null,
        h('div', { class: 'kk-tut-racts' }, backBtn, startBtn)));

    readyWrap.append(confetti, card);
  }

  function updateVisuals() {
    const touchUi = isTouchMode();
    const tilt = isTilt();
    const showHud = active && step >= 1 && step <= 4;
    progEl.hidden = !showHud;
    skipBtn.hidden = !showHud;
    slipWrap.hidden = !showHud || stampTimer > 0 || completed.has(step) || step === 5;
    zoneCues.hidden = !showHud || !touchUi || stampTimer > 0 || completed.has(step);
    root.classList.toggle('kk-tut-step1', active && step === 1);
    root.classList.toggle('kk-tut-step3b', active && step === 3 && s3FwdDone && !s3BackDone && !!game.player?.item && !(game.player?.roulette > 0));
    root.classList.toggle('kk-tut-step4', active && step === 4);

    if (!showHud) return;

    for (let i = 0; i < 4; i++) {
      const n = i + 1;
      const pip = progPips[i];
      const done = completed.has(n);
      const now = n === step && !done;
      pip.classList.toggle('is-done', done);
      pip.classList.toggle('is-now', now);
      if (done) {
        if (!pip.dataset.done) { pip.dataset.done = '1'; pip.replaceChildren(svg(CHECK_SVG)); }
      } else if (pip.dataset.done) {
        delete pip.dataset.done;
        pip.textContent = String(n);
      }
    }
    progLabel.textContent = stampTimer > 0
      ? t('tutorial.doneLabel', { n: step })
      : t(`tutorial.step.${step}`);

    const p = game.player;
    let msg = '';
    let dotColor = '#f2c14e';
    let urgent = false;
    subPips.hidden = step !== 3;
    deadTiltBtn.hidden = true;

    if (step === 1) {
      const strong = s1IdleT >= 8;
      urgent = strong;
      if (nudgeTimer > 0 && nudgeText) { msg = nudgeText; dotColor = '#e0533d'; }
      else if (touchUi && tilt) msg = t(strong ? 'tutorial.s1.tiltStrong' : 'tutorial.s1.tilt');
      else if (touchUi) msg = t(strong ? 'tutorial.s1.touchStrong' : 'tutorial.s1.touch');
      else msg = t(strong ? 'tutorial.s1.keyStrong' : 'tutorial.s1.key');
      if (touchUi && tilt) {
        const ts = touch.tiltStatus?.();
        if (ts && !ts.sawOrientation && ts.noSensorTimer >= 3) deadTiltBtn.hidden = false;
      }
      if (touchUi) {
        s1TiltCue.hidden = !tilt;
        s1TouchCue.hidden = tilt;
        s1TiltCue.classList.toggle('is-urgent', urgent);
        s1TouchCue.classList.toggle('is-urgent', urgent);
        if (tilt) {
          const v = Math.max(-1, Math.min(1, p?.steerIn || 0));
          const ang = v * 0.9;
          const bx = 70 + 54 * Math.sin(ang);
          const by = 58 - 54 * Math.cos(ang);
          tiltBubble.setAttribute('cx', bx.toFixed(1));
          tiltBubble.setAttribute('cy', by.toFixed(1));
          s1TiltCue.classList.toggle('is-faded', Math.abs(v) >= 0.25);
        } else {
          s1TouchCue.classList.toggle('is-faded', !!touch.isProtractorVisible?.());
        }
      }
    } else if (step === 2) {
      const d = p?.drift;
      const strong = s2IdleT >= 8;
      urgent = strong;
      if (d?.active && d.tier >= 2) { msg = t('tutorial.s2.k2'); dotColor = '#f28c28'; }
      else if (d?.active && d.tier === 1) { msg = t('tutorial.s2.k1'); dotColor = '#3b96f5'; }
      else if (nudgeTimer > 0 && nudgeText) { msg = nudgeText; dotColor = '#e0533d'; }
      else if (touchUi) msg = t(strong ? 'tutorial.s2.strong' : 'tutorial.s2.init');
      else msg = t(strong ? 'tutorial.s2.strongKey' : 'tutorial.s2.initKey');

      if (touchUi) {
        s2Cue.classList.toggle('is-urgent', urgent);
        const curTier = d?.active ? (d.tier | 0) : 0;
        tierD1.classList.toggle('is-active', curTier === 1);
        tierD2.classList.toggle('is-active', curTier === 2);
        tierD3.classList.toggle('is-active', curTier >= 3);
      }
    } else if (step === 3) {
      const hasItem = !!p?.item && !(p.roulette > 0);
      pipFwd.classList.toggle('is-done', s3FwdDone);
      pipFwd.classList.toggle('is-now', !s3FwdDone);
      pipBack.classList.toggle('is-done', s3BackDone);
      pipBack.classList.toggle('is-now', s3FwdDone && !s3BackDone);
      if (s3FwdDone) {
        if (!pipFwd.dataset.ok) { pipFwd.dataset.ok = '1'; pipFwd.textContent = '✓ ' + t('tutorial.s3.pipFwd'); }
      } else if (pipFwd.dataset.ok) {
        delete pipFwd.dataset.ok;
        pipFwd.textContent = t('tutorial.s3.pipFwd');
      }
      if (s3BackDone) {
        if (!pipBack.dataset.ok) { pipBack.dataset.ok = '1'; pipBack.textContent = '✓ ' + t('tutorial.s3.pipBack'); }
      } else if (pipBack.dataset.ok) {
        delete pipBack.dataset.ok;
        pipBack.textContent = t('tutorial.s3.pipBack');
      }

      if (nudgeTimer > 0 && nudgeText) {
        msg = nudgeText;
        dotColor = '#e0533d';
      } else if (!hasItem && !s3FwdDone && !s3BackDone) {
        msg = t('tutorial.s3.box');
        dotColor = '#f2c14e';
      } else if (!s3FwdDone) {
        urgent = s3HoldIdleT >= 8;
        msg = touchUi ? t(urgent ? 'tutorial.s3.fwdStrong' : 'tutorial.s3.fwd') : t('tutorial.s3.fwdKey');
        dotColor = '#f2c14e';
      } else {
        urgent = s3HoldIdleT >= 8;
        msg = touchUi ? t(urgent ? 'tutorial.s3.backStrong' : 'tutorial.s3.back') : t('tutorial.s3.backKey');
        dotColor = '#e0533d';
      }

      if (touchUi) {
        s3Cue.hidden = !hasItem;
        s3Cue.classList.toggle('is-back', s3FwdDone && !s3BackDone);
        s3Cue.classList.toggle('is-urgent', urgent);
      }
    } else if (step === 4) {
      const strong = s4IdleT >= 8;
      urgent = strong;
      if (nudgeTimer > 0 && nudgeText) { msg = nudgeText; dotColor = '#e0533d'; }
      else if (touchUi && tilt) msg = t(strong ? 'tutorial.s4.tiltStrong' : 'tutorial.s4.tilt');
      else if (touchUi) msg = t(strong ? 'tutorial.s4.touchStrong' : 'tutorial.s4.touch');
      else msg = t(strong ? 'tutorial.s4.keyStrong' : 'tutorial.s4.key');

      if (touchUi) {
        s4LeftCard.hidden = !tilt;
        s4BrakeCue.classList.toggle('is-urgent', urgent);
      }
    }

    s1TiltCue.hidden = step !== 1 || !tilt;
    s1TouchCue.hidden = step !== 1 || tilt;
    s2Cue.hidden = step !== 2;
    if (step !== 3) s3Cue.hidden = true;
    s4Cue.hidden = step !== 4;

    slipDot.style.background = dotColor;
    slipText.textContent = msg;
    slipEl.classList.toggle('is-urgent', urgent);
  }

  return {
    el,
    blockingTouch() { return active && step === 5; },
    bind() {
      disposeStopStrip();
      readyWrap.hidden = true;
      stampEl.hidden = true;
      if (game.mode !== 'training') {
        active = false;
        step = 0;
        el.hidden = true;
        root.classList.remove('kk-tut-step1', 'kk-tut-step3b', 'kk-tut-step4');
        syncExpose();
        return;
      }
      active = true;
      completed = new Set();
      stampTimer = 0;
      readyDelay = 0;
      el.hidden = false;
      initStep(1);
      updateVisuals();
    },
    unbind() {
      disposeStopStrip();
      active = false;
      step = 0;
      stampTimer = 0;
      readyDelay = 0;
      el.hidden = true;
      readyWrap.hidden = true;
      stampEl.hidden = true;
      root.classList.remove('kk-tut-step1', 'kk-tut-step3b', 'kk-tut-step4');
      syncExpose();
    },
    refresh() {
      if (active && step === 5 && !readyWrap.hidden) renderReady();
      if (active) updateVisuals();
    },
    onDrift({ kart, state, tier }) {
      if (!active || step !== 2 || stampTimer > 0 || kart !== game.player) return;
      if (state === 'release') {
        if (tier >= 2) {
          succeed(2);
        } else if (tier === 1) {
          s2K1Count++;
          syncExpose();
          if (s2K1Count >= 3) succeed(2);
          else flashNudge(t('tutorial.s2.early'), 2.6);
        }
      } else if (state === 'cancel') {
        flashNudge(t('tutorial.s2.wall'), 2.2);
      }
    },
    onHop({ kart }) {
      if (!active || step !== 2 || stampTimer > 0 || kart !== game.player) return;
      s2HopTimer = 0.35;
    },
    onItemGet({ kart }) {
      if (!active || step !== 3 || kart !== game.player) return;
      s3NoBoxTimer = 0;
    },
    onItemBox({ kart }) {
      if (!active || step !== 3 || kart !== game.player) return;
      s3NoBoxTimer = 0;
    },
    onItemUse({ kart, backward }) {
      if (!active || step !== 3 || stampTimer > 0 || kart !== game.player) return;
      s3HoldIdleT = 0;
      if (!s3FwdDone && !backward) {
        s3FwdDone = true;
        syncExpose();
        if (s3BackDone) succeed(3);
        else s3ReloadTimer = 0.7;
      } else if (!s3BackDone && backward) {
        s3BackDone = true;
        syncExpose();
        if (s3FwdDone) succeed(3);
        else s3ReloadTimer = 0.7;
      } else if (s3FwdDone && !s3BackDone && !backward) {
        s3ReloadTimer = 0.5;
        flashNudge(t(isTouchMode() ? 'tutorial.s3.noTap' : 'tutorial.s3.noTapKey'), 2.4);
      }
    },
    update(dt, view) {
      if (!active || view !== 'race' || game.mode !== 'training') return;
      if (game.paused) return;

      if (nudgeTimer > 0) nudgeTimer = Math.max(0, nudgeTimer - dt);

      if (stampTimer > 0) {
        stampTimer = Math.max(0, stampTimer - dt);
        if (stampTimer === 0) {
          stampEl.hidden = true;
          if (step < 4) initStep(step + 1);
          else if (readyDelay <= 0) openReady();
        }
        updateVisuals();
        return;
      }

      if (step === 4 && completed.has(4) && readyDelay > 0) {
        readyDelay = Math.max(0, readyDelay - dt);
        if (readyDelay === 0) openReady();
        return;
      }

      const p = game.player;
      if (!p || step < 1 || step > 4) { updateVisuals(); return; }

      if (step === 1) {
        const onRoad = p.surface === 'road' && !p.respawn.active;
        if (onRoad) {
          s1OffT = 0;
          if (p.steerIn <= -0.25) s1LeftT += dt;
          if (p.steerIn >= 0.25) s1RightT += dt;
          if (p.speed > 0) s1Dist += p.speed * dt;
        } else {
          s1OffT += dt;
          if (s1OffT > 3 || p.respawn.active) flashNudge(t('tutorial.backToRoad'), 1.5);
        }
        if (Math.abs(p.steerIn) < 0.20) s1IdleT += dt;
        else s1IdleT = 0;
        if (s1LeftT >= 0.6 && s1RightT >= 0.6 && s1Dist >= 160) succeed(1);
      } else if (step === 2) {
        if (s2HopTimer > 0) {
          s2HopTimer -= dt;
          if (s2HopTimer <= 0 && !p.drift.active) {
            flashNudge(t(isTouchMode() ? 'tutorial.s2.hop' : 'tutorial.s2.hopKey'), 2.4);
          }
        }
        if (!p.drift.active) s2IdleT += dt;
        else s2IdleT = 0;
      } else if (step === 3) {
        if (s3ReloadTimer > 0) {
          s3ReloadTimer -= dt;
          if (s3ReloadTimer <= 0) {
            p.item = 'plane';
            p.itemCount = 1;
            p.roulette = 0;
            game.events?.emit?.('itemGet', { kart: p, item: 'plane' });
          }
        }
        const hasOrSpinning = !!p.item || p.roulette > 0;
        if (!hasOrSpinning && s3ReloadTimer <= 0 && !s3FwdDone) {
          s3NoBoxTimer += dt;
          const distNow = p.trackInfo?.dist || 0;
          const L = game.track?.length || 1200;
          const rows = game.trackDef?.itemRows || [];
          let passedRow = false;
          for (const r of rows) {
            const rd = r.t * L;
            if ((s3LastDist < rd && distNow >= rd) || (s3LastDist > L * 0.8 && distNow < L * 0.2 && (rd > s3LastDist || rd < distNow))) {
              passedRow = true;
              break;
            }
          }
          s3LastDist = distNow;
          if ((passedRow || s3NoBoxTimer >= 4) && !s3SpawnedExtra) {
            s3SpawnedExtra = true;
            game.systems.items?.spawnTrainingBoxes?.(wrap01((distNow + 35) / L));
          }
          if (s3NoBoxTimer >= 8) {
            s3NoBoxTimer = 0;
            p.item = 'plane';
            p.itemCount = 1;
            p.roulette = 0;
            game.events?.emit?.('itemBox', { kart: p, pos: p.pos });
            game.events?.emit?.('itemGet', { kart: p, item: 'plane' });
          }
        } else {
          s3NoBoxTimer = 0;
          s3LastDist = p.trackInfo?.dist || 0;
        }
        if (p.item && !(p.roulette > 0)) s3HoldIdleT += dt;
        else s3HoldIdleT = 0;
      } else if (step === 4) {
        const f = p.vel.x * Math.sin(p.heading) + p.vel.z * Math.cos(p.heading);
        const braking = p.controls.brake >= 0.5;
        if (braking && f <= 0.5) s4Stopped = true;
        if (f <= -1.5) {
          s4Stopped = true;
          s4RevTime += dt;
        }
        if (f < -0.1) s4RevDist += (-f) * dt;
        if (s4Stopped && !braking && f > 1.0 && s4RevTime < 0.45 && s4RevDist < 2.5) {
          flashNudge(t('tutorial.s4.keep'), 2.4);
          s4Stopped = false;
          s4RevTime = 0;
        }
        if (!braking) s4IdleT += dt;
        else s4IdleT = 0;
        if (s4Stopped && (s4RevTime >= 0.45 || s4RevDist >= 2.5)) succeed(4);
      }

      updateVisuals();
    },
    dispose() {
      disposeStopStrip();
    },
  };
}
