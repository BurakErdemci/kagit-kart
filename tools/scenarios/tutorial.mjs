// Training mode scenario (844x390, touch, fresh storage).
// Drives cover -> steering choice -> all 4 steps -> Ready card -> first race, plus Skip from choice.
// Usage: node tools/scenarios/tutorial.mjs [--port 8778]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../pw.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TMP_SHOTS = path.join(ROOT, '.delegate-runs', '2026-11-26-tutorial-mode', 'tmp');
const arg = (name, fb) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fb);
const port = +arg('--port', 8778);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function portInUse(p) {
  return new Promise((resolve) => {
    const s = net.connect({ port: p, host: '127.0.0.1' });
    s.once('connect', () => { s.destroy(); resolve(true); });
    s.once('error', () => resolve(false));
  });
}

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

mkdirSync(TMP_SHOTS, { recursive: true });
const savedShots = [];
const consoleMsgs = [];
let server = null;
let browser = null;

async function openFresh(label, locale = 'tr-TR') {
  const ctx = await browser.newContext({
    locale,
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') consoleMsgs.push(`[${label}] ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => consoleMsgs.push(`[${label}] pageerror: ${e.message}`));
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForFunction(() => window.__kk && window.__kk.ready, null, { timeout: 30000 });
  await page.evaluate(() => window.__kk.setAutoPause(false));
  await sleep(600);
  return {
    ctx,
    page,
    ev: (fn, a) => page.evaluate(fn, a),
    wait: (fn, a, timeout = 20000) => page.waitForFunction(fn, a, { timeout }),
    async tap(sel, waitMs = 500) {
      const box = await page.locator(sel).first().boundingBox();
      if (!box) throw new Error(`Missing tap target: ${sel}`);
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await sleep(waitMs);
    },
    async shot(name) {
      const f = path.join(TMP_SHOTS, `${name}.png`);
      await page.screenshot({ path: f });
      savedShots.push(f);
    },
  };
}

try {
  if (!(await portInUse(port))) {
    server = spawn('python3', [path.join('tools', 'serve.py'), String(port)], { cwd: ROOT, stdio: 'ignore' });
    for (let i = 0; i < 50 && !(await portInUse(port)); i++) await sleep(100);
  }
  const l = await launch();
  browser = l.browser;
  console.log(`renderer: ${l.renderer}`);

  // ------------------------------------------------------------------ 1. Skip from choice screen
  {
    const T = await openFresh('skip', 'tr-TR');
    await T.page.touchscreen.tap(422, 300);
    await sleep(1400);
    check('skip flow: cover tap opens steering choice on fresh touch', await T.ev(() => window.__kk.game.menuScreen === 'tutorialChoice'));
    await T.tap('.kk-tut-choice-skip', 800);
    check('skip flow: skip from choice reaches mode menu', await T.ev(() => window.__kk.game.menuScreen === 'mode' && window.__kk.game.settings.seenTutorialChoice === true));
    await T.ev(() => window.__kk.game.api.setMenuScreen('title'));
    await sleep(900);
    await T.page.touchscreen.tap(422, 300);
    await sleep(1400);
    check('skip flow: second launch goes straight to mode menu', await T.ev(() => window.__kk.game.menuScreen === 'mode'));
    const errs = await T.ev(() => ({ e: window.__kk.errors.slice(), w: window.__kk.warnings.slice() }));
    check('skip flow: zero console errors', errs.e.length === 0 && errs.w.length === 0, JSON.stringify(errs));
    await T.ctx.close();
  }

  // ------------------------------------------------------------------ 2. Full 4-step training flow
  {
    const T = await openFresh('train', 'tr-TR');
    const { ev, wait, tap, shot, page } = T;

    await page.touchscreen.tap(422, 300);
    await sleep(1400);
    check('choice: cover opens steering choice', await ev(() => window.__kk.game.menuScreen === 'tutorialChoice'));
    check('choice: touch card has SAĞ: DRİFT tag', await ev(() => {
      const txt = document.querySelector('.kk-choice-card[data-choice="touch"]')?.textContent || '';
      return txt.includes('SAĞ: DRİFT') && !txt.includes('AÇIÖLÇER');
    }));
    await shot('00-steering-choice');

    // Pick Touch card (headless has no motion sensor)
    await tap('.kk-choice-card[data-choice="touch"]', 300);
    await wait(() => window.__kk.game.phase === 'race' && window.__kk.game.mode === 'training', null, 25000);
    await sleep(350);
    check('training: solo Meadow 80g started with no place/lap HUD', await ev(() => {
      const g = window.__kk.game;
      return g.mode === 'training' && g.trackDef?.id === 'meadow' && g.cls === '80' && g.karts.length === 1 &&
        document.querySelector('.kk-place')?.hidden === true && document.querySelector('.kk-panel')?.hidden === true &&
        document.querySelector('.kk-map')?.offsetParent !== null && !document.querySelector('.kk-teach-touch');
    }));

    // Step 1: Steer left + right + >= 160 m on road using track-aware target lateral
    check('step 1: starts active', await ev(() => window.__kk.game.tutorial?.step === 1));
    await ev(() => {
      const g = window.__kk.game;
      window.__tutDrive = (targetLatFn, extraFn = null) => {
        if (window.__tutTimer) clearInterval(window.__tutTimer);
        const t0 = performance.now();
        window.__tutTimer = setInterval(() => {
          const p = g.player;
          if (!p || g.mode !== 'training') return;
          const ti = p.trackInfo;
          const aim = typeof targetLatFn === 'function' ? targetLatFn((performance.now() - t0) / 1000, p) : 0;
          const tAhead = ((ti.dist + 18) / g.track.length) % 1;
          const pt = g.track.pointAt(tAhead, aim, {});
          const dx = pt.pos.x - p.pos.x, dz = pt.pos.z - p.pos.z;
          const desired = Math.atan2(dx, dz);
          let diff = desired - p.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          // In kart.js, steer = +1 decreases heading (turns right)
          const steer = Math.max(-1, Math.min(1, -diff * 2.2));
          const extra = extraFn ? extraFn((performance.now() - t0) / 1000, p) : {};
          window.__kk.setControls({ throttle: 1, steer, ...extra });
        }, 40);
      };
      window.__tutStop = () => {
        if (window.__tutTimer) { clearInterval(window.__tutTimer); window.__tutTimer = null; }
        window.__kk.setControls(null);
      };
      // S-weave smoothly within the road width (-8.5 m then +8.5 m, then center) so both left & right steer >= 0.6 s
      window.__tutDrive((sec) => (sec < 1.1 ? -8.5 : sec < 2.5 ? 8.5 : 0));
    });
    await sleep(750);
    await shot('01-step1-steer');
    await wait(() => window.__kk.game.tutorial?.completedSteps?.includes(1), null, 25000);
    check('step 1: steer & curves succeeded', true);
    await ev(() => window.__tutStop());

    // Wait for Step 2
    await wait(() => window.__kk.game.tutorial?.step === 2, null, 8000);
    await sleep(250);
    // Initiate a drift and keep it on the road surface until K2 charges
    await ev(() => {
      window.__tutDrive(
        () => 0,
        (sec, p) => {
          if (!p.drift.active) return { steer: 0.45, drift: true };
          const ti = p.trackInfo;
          const tAhead = ((ti.dist + 18) / window.__kk.game.track.length) % 1;
          const pt = window.__kk.game.track.pointAt(tAhead, 0, {});
          let diff = Math.atan2(pt.pos.x - p.pos.x, pt.pos.z - p.pos.z) - p.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          // During drift, steer=0 gives yaw=1.1 in dir; negative steer*dir slows turn to 0.35, positive speeds to 1.7
          const wantRight = -diff > 0.2;
          const steer = wantRight ? 0.5 : -0.6;
          return { steer, drift: true };
        },
      );
    });
    await wait(() => (window.__kk.game.player?.drift?.tier || 0) >= 2, null, 12000);
    await sleep(100);
    await shot('02-step2-drift');
    await ev(() => {
      window.__tutStop();
      window.__kk.setControls({ steer: 0, throttle: 1, drift: false });
    });
    await wait(() => window.__kk.game.tutorial?.completedSteps?.includes(2), null, 6000);
    check('step 2: K2 drift release succeeded', true);
    await sleep(220);
    await shot('05-success-stamp');
    await ev(() => window.__kk.setControls(null));

    // Wait for Step 3
    await wait(() => window.__kk.game.tutorial?.step === 3, null, 8000);
    await ev(() => window.__tutDrive(() => 0));
    await wait(() => window.__kk.game.player?.item === 'plane' && window.__kk.game.player?.roulette === 0, null, 15000);
    await ev(() => window.__tutStop());
    await sleep(200);
    // 3a: Tap .kk-slot to throw forward
    await page.evaluate(() => {
      const el = document.querySelector('.kk-slot');
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 31, pointerType: 'touch', bubbles: true, cancelable: true, clientX: x, clientY: y }));
      el.dispatchEvent(new PointerEvent('pointerup', { pointerId: 31, pointerType: 'touch', bubbles: true, cancelable: true, clientX: x, clientY: y }));
    });
    await wait(() => window.__kk.game.tutorial?.subStep === '3b', null, 5000);
    check('step 3a: forward throw succeeded and moved to 3b', true);

    // Wait for auto-reloaded 2nd plane
    await wait(() => window.__kk.game.player?.item === 'plane' && window.__kk.game.player?.roulette === 0, null, 5000);
    await sleep(250);
    await shot('03-step3-item');

    // 3b: Swipe down >= 28 px on .kk-slot to throw backward
    await ev(() => window.__tutDrive(() => 0));
    await page.evaluate(() => {
      const el = document.querySelector('.kk-slot');
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 32, pointerType: 'touch', bubbles: true, cancelable: true, clientX: x, clientY: y }));
      el.dispatchEvent(new PointerEvent('pointermove', { pointerId: 32, pointerType: 'touch', bubbles: true, cancelable: true, clientX: x, clientY: y + 40 }));
      el.dispatchEvent(new PointerEvent('pointerup', { pointerId: 32, pointerType: 'touch', bubbles: true, cancelable: true, clientX: x, clientY: y + 40 }));
    });
    await wait(() => window.__kk.game.tutorial?.completedSteps?.includes(3), null, 5000);
    check('step 3b: downward swipe backward throw succeeded', true);

    // Wait for Step 4 while keeping kart centered on the road
    await wait(() => window.__kk.game.tutorial?.step === 4, null, 8000);
    await sleep(250);
    await ev(() => window.__tutStop());
    check('step 4: DUR stop strip spawned in scene', await ev(() => !!window.__kk.game.scene?.getObjectByName('tutorial:stopStrip')));
    await shot('04-step4-brake');

    // Hold FREN pill until stop + reverse
    await page.evaluate(() => {
      const el = document.querySelector('.kk-tbrake');
      const r = el.getBoundingClientRect();
      el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 41, pointerType: 'touch', bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
    });
    await wait(() => window.__kk.game.tutorial?.completedSteps?.includes(4), null, 10000);
    await page.evaluate(() => {
      const el = document.querySelector('.kk-tbrake');
      const r = el.getBoundingClientRect();
      el.dispatchEvent(new PointerEvent('pointerup', { pointerId: 41, pointerType: 'touch', bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
    });
    check('step 4: brake & reverse succeeded', true);
    check('step 4: DUR stop strip removed on completion', await ev(() => !window.__kk.game.scene?.getObjectByName('tutorial:stopStrip')));

    // Wait for Ready card
    await wait(() => window.__kk.game.tutorial?.ready === true && !document.querySelector('.kk-tut-readywrap')?.hidden, null, 8000);
    await sleep(700);
    await shot('06-ready-card');
    check('ready card: shown with 4 badges and autopilot', await ev(() => {
      return document.querySelectorAll('.kk-tut-rbadge').length === 4 && window.__kk.game.player?.autopilot === true;
    }));

    // Launch first race from Ready card
    await tap('.kk-tut-rbtn.is-primary', 300);
    await wait(() => window.__kk.game.mode === 'single' && ['intro', 'countdown', 'race'].includes(window.__kk.game.phase), null, 25000);
    check('ready CTA: starts Meadow 80g Single Race with 7 rivals', await ev(() => {
      const g = window.__kk.game;
      return g.mode === 'single' && g.trackDef?.id === 'meadow' && g.cls === '80' && g.karts.length === 8 && g.settings.seenTutorial === true;
    }));
    const leaks = await ev(() => window.__kk.leaks());
    check('training teardown: zero leaked geometries/textures/objects', leaks.leaks.length === 0, JSON.stringify(leaks.leaks));
    const errs = await ev(() => ({ e: window.__kk.errors.slice(), w: window.__kk.warnings.slice() }));
    check('training flow: zero console errors', errs.e.length === 0 && errs.w.length === 0, JSON.stringify(errs));
    await T.ctx.close();
  }

  check('browser console: zero errors/warnings', consoleMsgs.length === 0, consoleMsgs.slice(0, 5).join(' | '));
} catch (e) {
  check('scenario ran to completion', false, String(e && e.stack || e).split('\n').slice(0, 4).join(' | '));
} finally {
  try { if (browser) await browser.close(); } catch { /* already closed */ }
  if (server) server.kill();
}

const failed = checks.filter((c) => !c.ok).length;
console.log('SAVED_SHOTS=' + JSON.stringify(savedShots));
console.log(JSON.stringify({ scenario: 'tutorial', passed: checks.length - failed, failed }));
process.exit(failed ? 1 : 0);
