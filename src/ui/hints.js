// Teaching: the first-race controls card and one-time contextual hints (each shown once ever), plus the
// hardware-acceleration note on the title and menus (sysEl, above the menus) until the player closes it.
import { h, svg, lt } from './dom.js';
import { sheet } from './menus.js';
import { controlRows } from './forms.js';
import { ROTATE_PHONE } from './icons.js';
import { t } from '../i18n/i18n.js';

const G = (a) => h('span', { 'data-glyph': a });

// Each hint is one whole sentence per language; `{drift}` style tokens become glyph spans, so word order
// (and the Turkish suffix after a glyph) stays the translator's.
const sentence = (key) => t(key).split(/\{(\w+)\}/).map((part, i) => (i % 2 ? G(part) : part)).filter((part) => part !== '');
const TEXT = {
  corner: (dev) => (dev === 'touch' ? [t('hint.touch.corner')] : sentence('hint.corner')),
  tier: (dev) => (dev === 'touch' ? [t('hint.touch.tier')] : sentence('hint.tier')),
  ramp: (dev) => (dev === 'touch' ? [t('hint.touch.ramp')] : sentence('hint.ramp')),
  item: (dev) => (dev === 'touch' ? [t('hint.touch.item')] : sentence('hint.item')),
  portrait: () => [svg(ROTATE_PHONE, 'kk-rot'), t('hint.portrait')],
};

export function createHints(ctx) {
  const { game } = ctx;
  const el = h('div', { class: 'kk-layer' });
  const queue = [];
  let current = null;
  let teach = null;
  let teachTouch = false;
  let teachFading = false;
  let teachLeft = 0;
  let race = null; // { turn: Float32Array, n, length, ramps: [t] }
  let seen = ctx.store.get('uiHints', {}) || {};
  const sysEl = h('div', { class: 'kk-layer' });
  let hw = null;

  function once(key) {
    if (seen[key] || queue.includes(key) || current?.key === key) return;
    queue.push(key);
  }

  function show(key) {
    seen = { ...seen, [key]: true };
    ctx.store.set('uiHints', seen);
    const note = h('div', { class: key === 'portrait' ? 'kk-hint kk-hint-top' : 'kk-hint' }, h('div', { class: 'kk-hint-in' }, h('i', { class: 'kk-tape' }),
      sheet(TEXT[key](ctx.device()), { dk: 4 })));
    el.appendChild(note);
    ctx.glyphs(note);
    current = { key, el: note, t: key === 'portrait' ? 4.5 : 3.8 };
  }

  function closeHw(e) {
    e?.stopPropagation();
    if (!hw) return;
    hw.remove();
    hw = null;
    seen = { ...seen, hwaccel: true };
    ctx.store.set('uiHints', seen);
    ctx.click();
  }

  function updateHw(view) {
    const want = !!game.renderer?.software && !seen.hwaccel && (view === 'title' || view.startsWith('menu:'));
    if (want === !!hw) return;
    if (!want) { hw.remove(); hw = null; return; }
    hw = h('div', { class: 'kk-hw', 'data-kk-hint': 'hwaccel', role: 'note', onclick: closeHw }, h('div', { class: 'kk-hint-in' },
      sheet([
        h('span', null, t('hint.hw')),
        h('button', { class: 'kk-hw-x', 'aria-label': t('hint.close'), onclick: closeHw }, '×'),
      ], { dk: 2 })));
    sysEl.appendChild(hw);
  }

  function bind({ track, def }) {
    race = null;
    const S = track?.samples;
    const n = track?.sampleCount || S?.tx?.length || 0;
    if (!S?.tx || n < 60) return;
    const turn = new Float32Array(n);
    const hd = (i) => Math.atan2(S.tx[i % n], S.tz[i % n]);
    for (let i = 0; i < n; i++) {
      let d = hd(i + 50) - hd(i + 10);
      d = Math.atan2(Math.sin(d), Math.cos(d));
      turn[i] = Math.abs(d);
    }
    const ramps = (def?.ramps || track?.def?.ramps || []).filter((r) => r.trick !== false).map((r) => r.t);
    race = { turn, n, length: track.length || n, ramps };
  }

  function unbind() {
    race = null;
    closeTeach(false);
    if (current) { current.el.remove(); current = null; }
    queue.length = 0;
  }

  function openTeach() {
    if (teach || game.mode === 'training' || game.settings?.seenTutorial) return;
    const dev = ctx.device();
    if (dev === 'touch') {
      const tilt = game.settings?.steerMode === 'tilt';
      teachTouch = true;
      teachFading = false;
      teach = h('div', { class: 'kk-teach-touch' },
        h('div', { class: 'kk-teach-half is-left kk-pop' },
          h('i', { class: 'kk-tape' }),
          sheet([
            h('div', { class: 'kk-kicker' }, t('teach.kicker')),
            h('b', null, t(tilt ? 'teach.touch.leftTilt' : 'teach.touch.left')),
            !tilt ? h('small', null, t('teach.touch.leftSub')) : null,
          ], { dk: 3, rot: -1.4 })),
        h('div', { class: 'kk-teach-half is-right kk-pop' },
          h('i', { class: 'kk-tape' }),
          sheet([
            h('b', null, t('teach.touch.right')),
            h('small', null, t('teach.touch.rightHold')),
          ], { dk: 2, rot: 1.4 })));
      el.appendChild(teach);
      teachLeft = 0.2;
      return;
    }
    teachTouch = false;
    teachFading = false;
    teach = h('div', { class: 'kk-teach kk-pop' }, sheet([
      h('div', { class: 'kk-kicker' }, t('teach.kicker')),
      h('div', { class: 'kk-h' }, lt(t('teach.title'))),
      controlRows(dev, ['steer', 'gas', 'drift', 'item'])], { dk: 3 }));
    el.appendChild(teach);
    teachLeft = 7;
  }

  function closeTeach(markSeen = true) {
    if (!teach) return;
    teach.remove();
    teach = null;
    teachTouch = false;
    teachFading = false;
    if (markSeen) ctx.api('setSetting', 'seenTutorial', true);
  }

  return {
    el, sysEl, bind, unbind,
    onCountdown({ n }) { if (n === 3) openTeach(); },
    onDrift({ kart, state, tier }) { if (game.mode !== 'training' && kart === game.player && state === 'tier' && tier === 1) once('tier'); },
    onItemGet({ kart }) { if (game.mode !== 'training' && kart === game.player) once('item'); },

    update(dt, view) {
      updateHw(view);
      if (current && view !== 'race' && current.key !== 'portrait') { current.el.remove(); current = null; }
      if (game.touch && innerHeight > innerWidth * 1.1) once('portrait');
      if (teach) {
        if (teachTouch) {
          if (game.phase === 'race' && !teachFading) {
            teachFading = true;
            teach.classList.add('kk-folding');
            if (ctx.reduced()) teachLeft = 0;
          }
          if (teachFading) teachLeft -= dt;
          if ((teachFading && teachLeft <= 0) || view !== 'race') closeTeach(true);
        } else {
          if (game.phase === 'race') teachLeft -= dt;
          if (teachLeft <= 0 || view !== 'race') closeTeach(true);
        }
      }
      const p = game.player;
      if (view === 'race' && game.phase === 'race' && game.mode !== 'training' && p && race) {
        const ti = p.trackInfo;
        const idx = ti?.index;
        if (!seen.corner && typeof idx === 'number' && (p.speed || 0) > 8 && race.turn[idx % race.n] > 0.6) once('corner');
        if (!seen.ramp && typeof ti?.t === 'number') {
          for (const rt of race.ramps) {
            const ahead = (((rt - ti.t) % 1) + 1) % 1 * race.length;
            if (ahead > 20 && ahead < 80) { once('ramp'); break; }
          }
        }
      }
      if (current) {
        current.t -= dt;
        if (current.t <= 0) { current.el.remove(); current = null; }
      }
      const canShow = view === 'race' || (queue[0] === 'portrait' && view !== 'none');
      // a contextual hint waits for the first-race controls card to go: on a phone they would overlap
      if (!current && queue.length && canShow && !game.paused && !teach) show(queue.shift());
    },
    dispose() { unbind(); },
  };
}
