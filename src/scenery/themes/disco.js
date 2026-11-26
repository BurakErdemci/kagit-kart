// Chapter 5 — Disko Sahnesi. A disco cut from paper, after dark: the grid sits on a dance floor of
// tissue-paper tiles lit from below, a faceted card mirror ball hangs over it and throws light specks
// across the floor, a paper crowd hops behind the rails, speaker towers thump in the glitter bend, a
// giant record spins in the DJ booth hairpin, folded tracing-paper beams sweep from the light rigs and
// the stage, and the last spin spirals down round the big ball. Every light keeps time with the one
// beat clock (audio/beat.js): tiles step on beats, beams sweep on bars, the balls turn every 8 bars.
import { circlePts, roundRectPts, starPts, blobPts } from '../kit.js';
import * as beatClock from '../../audio/beat.js';
import * as lettering from '../../ui/lettering.js';
import { t, upper } from '../../i18n/i18n.js';

const EDGE = '#f6ecff';
const LIGHTS = ['#ff4f9a', '#ffd23f', '#3fd0ff', '#a070ff', '#6dff96', '#ff8a3d'];
const MIRROR = ['#f4f1ff', '#d9d3ea', '#b3abc8', '#8c84a6', '#e8e2ff', '#c7bfe0'];

export function build(ctx) {
  const { THREE, game, track, Parts, mats, popups, pageY, rng, trackPoint, decor, addStatic, onUpdate,
    standingOK, samples: s, N, L, mixHex, theme, bandGap, scatter, cluster } = ctx;
  const P = mats.paper;
  const E = (c, o) => mats.emissive(c, o);
  const t0 = (t) => ((t % 1) + 1) % 1;
  const mid = (a, b) => t0(a + t0(b - a) / 2);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < N; i++) { minX = Math.min(minX, s.px[i]); maxX = Math.max(maxX, s.px[i]); minZ = Math.min(minZ, s.pz[i]); maxZ = Math.max(maxZ, s.pz[i]); }
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  const rad = Math.max(maxX - cx, maxZ - cz);
  const statics = new Parts();          // trusses, speaker cabinets, strings: one mesh
  const prints = new Parts();           // flat prints on the page: one mesh
  const fairy = [];                     // fairy lights on the club walls: [x, y, z, colour]
  const palette = LIGHTS.map((c) => new THREE.Color(c));
  const col = new THREE.Color();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), sc3 = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
  const dir = new THREE.Vector3();
  const B = {};                          // beat clock reading, refreshed once per frame

  // Centre of a bend: from its middle sample toward the chord between its ends, at radius r.
  const bendCentre = ([a, b], r) => {
    const pm = trackPoint(mid(a, b)), pa = trackPoint(t0(a)), pb = trackPoint(t0(b));
    const mx = (pa.x + pb.x) / 2 - pm.x, mz = (pa.z + pb.z) / 2 - pm.z, l = Math.hypot(mx, mz) || 1;
    return { x: pm.x + (mx / l) * r, z: pm.z + (mz / l) * r, pm, ix: mx / l, iz: mz / l };
  };
  // A geometry seen from both sides with the cached single-sided emissive material.
  const twoSided = (geo) => {
    const a = geo.index ? geo.toNonIndexed() : geo.clone();
    const b = a.clone();
    const p = b.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      const x = p.getX(i + 1), y = p.getY(i + 1), z = p.getZ(i + 1);
      p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
      p.setXYZ(i + 2, x, y, z);
    }
    a.deleteAttribute('normal'); b.deleteAttribute('normal');
    geo.dispose();
    return new Parts().add(a, '#ffffff').add(b, '#ffffff').build();
  };
  const instanced = (geo, material, n, name, dynamic = true) => {
    const m = new THREE.InstancedMesh(geo, material, Math.max(1, n));
    m.name = `scenery:${name}`;
    m.count = n;
    if (dynamic) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; }
    // instanceColor before the first render: the program is compiled once, at setup.
    for (let i = 0; i < Math.max(1, n); i++) m.setColorAt(i, col.set('#ffffff'));
    return addStatic(m);
  };
  // Flash envelope of the current beat (1 on the beat, decaying through it).
  const flash = (k = 5) => Math.exp(-B.phase * k);

  // ---------------------------------------------------------------- the dance floor
  // Tissue-paper squares over the road on the floor straight, lit from below. Pads stay unlit so they read.
  const tiles = [];
  if (decor.floor) {
    const [a, b] = decor.floor;
    const span = t0(b - a) * L;
    const PITCH = 3.7;
    const rows = Math.floor(span / PITCH);
    const pads = track.pads || [];
    for (let r = 0; r < rows; r++) {
      const p = trackPoint(t0(a + ((r + 0.5) * PITCH) / L));
      const cols = 6, w = (2 * p.hw) / cols;
      for (let c = 0; c < cols; c++) {
        const lat = -p.hw + (c + 0.5) * w;
        let onPad = false;
        for (const pd of pads) {
          let d = p.s - (pd.d0 + pd.d1) / 2;
          d -= Math.round(d / L) * L;
          if (Math.abs(d) < (pd.d1 - pd.d0) / 2 + PITCH && Math.abs(lat - pd.lateral) < pd.halfWidth + w / 2) onPad = true;
        }
        if (!onPad) tiles.push({ x: p.x + p.hx * lat, y: p.y + 0.06, z: p.z + p.hz * lat, yaw: p.heading, r, c, w });
      }
    }
  }
  const tileRows = tiles.length ? tiles[tiles.length - 1].r + 1 : 1;
  let lastTileBeat = -1e9;

  function paintFloor(smooth) {
    if (!tiles.length) return;
    if (!smooth && B.beat === lastTileBeat) return;
    lastTileBeat = B.beat;
    const env = smooth ? flash(4) : 0.6;
    const pat = Math.floor(B.bar / 2) % 4;   // a new figure every two bars
    for (let i = 0; i < tiles.length; i++) {
      const { r, c } = tiles[i];
      let k = 0, lv = 0.2;
      if (pat === 0) {                        // checkerboard swapping on every beat
        const on = (r + c + B.beat) & 1;
        k = ((r >> 1) + (c >> 1) + B.beat) + (on ? 0 : 3);
        lv = on ? 0.55 + 0.45 * env : 0.2 + 0.15 * env;
      } else if (pat === 1) {                 // a wave running down the floor, eight rows a beat
        const d = (((r - B.beats * 8) % 24) + 24) % 24;
        k = Math.floor(r / 6) + B.bar;
        lv = d < 6 ? 1 - d / 7 : 0.15;
      } else if (pat === 2) {                 // chevrons opening from the centre line
        k = Math.abs(c * 2 - 5) + r + B.beat;
        lv = 0.35 + 0.65 * env;
      } else {                                // sparkle: a fresh third of the tiles on every beat
        const h = Math.sin((r * 12.9898 + c * 78.233 + B.beat * 37.719)) * 43758.5453;
        const f = h - Math.floor(h);
        k = Math.floor(f * 97);
        lv = f < 0.34 ? 0.45 + 0.55 * env : 0.12;
      }
      col.copy(palette[((k % palette.length) + palette.length) % palette.length]).multiplyScalar(lv);
      tileMesh.setColorAt(i, col);
    }
    tileMesh.instanceColor.needsUpdate = true;
    void tileRows;
  }

  // ---------------------------------------------------------------- mirror balls
  // A faceted card ball: every facet a different grey-violet foil, hung on a string into the dark.
  const ballGeo = (() => {
    const g = new THREE.IcosahedronGeometry(1, 2);
    const n = g.attributes.position.count;
    const c = new Float32Array(n * 3);
    for (let f = 0; f < n; f += 3) {
      col.set(MIRROR[Math.floor(rng() * MIRROR.length)]);
      for (let k = 0; k < 3; k++) { c[(f + k) * 3] = col.r; c[(f + k) * 3 + 1] = col.g; c[(f + k) * 3 + 2] = col.b; }
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.deleteAttribute('uv');
    return g;
  })();
  const balls = [];
  if (decor.ball != null) {
    const p = trackPoint(t0(decor.ball));
    balls.push({ x: p.x, y: p.y + 22, z: p.z, r: 5.5, ground: p.y, spin: 1 });
  }
  if (decor.spin) {
    const c = bendCentre(decor.spin, 50);
    balls.push({ x: c.x, y: pageY + 18, z: c.z, r: 10, ground: pageY, spin: -1 });   // low enough to sit in the chase view
  }
  for (const b of balls) {
    statics.strip([b.x, b.y + b.r * 0.9, b.z], [b.x, b.y + 90, b.z], 0.25, '#2a2238');
    statics.cyl(b.r * 0.22, b.r * 0.28, b.r * 0.3, '#8c84a6', { x: b.x, y: b.y + b.r * 0.92, z: b.z }, 8);
  }
  const ballMesh = instanced(ballGeo, P, balls.length, 'mirrorBall');
  ballMesh.castShadow = true;

  // Glints: four-point stars flashing on the balls' facets, a few on every beat.
  const GLINTS = 14;
  const glintGeo = new Parts().sheet(starPts(4, 1, 0.2), '#ffffff').build();
  const glintMesh = instanced(glintGeo, E('#ffffff'), balls.length * GLINTS, 'glints');
  const glintDir = [];
  for (let k = 0; k < balls.length * GLINTS; k++) {
    const u = rng() * 2 - 1, a = rng() * Math.PI * 2, rr = Math.sqrt(1 - u * u);
    glintDir.push([Math.cos(a) * rr, u * 0.8, Math.sin(a) * rr, rng()]);
    glintMesh.setColorAt(k, col.set(k % 3 ? '#ffffff' : LIGHTS[k % LIGHTS.length]).lerp(new THREE.Color('#ffffff'), 0.5));
  }

  // Light specks the balls throw: little paper-white ovals sweeping round each ball's axis.
  const SPECKS = 150;
  const speckGeo = new Parts().flat(circlePts(1, 8), '#ffffff').build();
  const speckMesh = instanced(speckGeo, E('#fffaf0', { transparent: true, opacity: 0.85 }), balls.length ? SPECKS : 0, 'specks');
  const specks = [];
  for (let k = 0; k < SPECKS; k++) {
    const ball = balls.length > 1 && k % 5 >= 3 ? 1 : 0;      // three fifths to the floor ball
    specks.push({ ball, r: (ball ? 14 : 6) + Math.sqrt(rng()) * (ball ? 40 : 36), a: rng() * Math.PI * 2, s: 0.8 + rng() * 0.8, tw: rng() });
    speckMesh.setColorAt(k, col.set(k % 4 ? '#fffaf0' : LIGHTS[(k >> 2) % LIGHTS.length]));
  }

  // ---------------------------------------------------------------- light rigs and beams
  // A truss tower with a spotlight can on top; the beam is a folded tracing-paper cone.
  const beams = [];   // { x, y, z, yaw (rest aim), tilt, len, w, amp, k }
  function rig(x, z, h, aimX, aimY, aimZ, opts = {}) {
    const base = opts.base ?? pageY;
    const top = base + h;
    // truss: four legs and zig-zag braces
    const w = 1.1;
    for (const [ox, oz] of [[-w, -w], [w, -w], [w, w], [-w, w]]) statics.strip([x + ox, base, z + oz], [x + ox, top, z + oz], 0.22, '#c9c3d8');
    for (let yy = base, k = 0; yy < top - 1.5; yy += 2.2, k++) {
      const s1 = k % 2 ? 1 : -1;
      statics.strip([x - w, yy, z + s1 * w], [x + w, yy + 2.2, z + s1 * w], 0.14, '#a59fb8');
      statics.strip([x + s1 * w, yy, z - w], [x + s1 * w, yy + 2.2, z + w], 0.14, '#a59fb8');
    }
    statics.box(3.4, 0.5, 3.4, '#2a2238', { x, y: top, z });
    // the can, aimed at its rest target
    const dx = aimX - x, dy = aimY - (top + 1.6), dz = aimZ - z, len = Math.hypot(dx, dy, dz);
    const yaw = Math.atan2(dx, dz), tilt = Math.acos(Math.max(-1, Math.min(1, -dy / len)));
    statics.cyl(1.0, 1.3, 2.6, '#1f1a2b', { x, y: top + 0.5, z, rx: 0, ry: 0 }, 10);
    fairy.push([x, top + 3.1, z, '#fff6d8', 0.5]);
    beams.push({ x, y: top + 1.6, z, yaw, tilt, len: len * (opts.reach ?? 1.15), w: opts.w ?? 4.5, amp: opts.amp ?? 0.45, k: beams.length, gy: aimY });
    tops.push({ x, y: top + 0.5, z, g: opts.group ?? 'free' });
  }
  const tops = [];
  // Rigs on the outside of a bend, beams thrown across the road just ahead.
  function bendRigs(range, n, group) {
    const [a, b] = range;
    const pa = trackPoint(t0(a)), pb = trackPoint(t0(b));
    for (let k = 0; k < n; k++) {
      const p = trackPoint(t0(a + (t0(b - a) * (k + 0.5)) / n));
      const ox = p.x - (pa.x + pb.x) / 2, oz = p.z - (pa.z + pb.z) / 2, ol = Math.hypot(ox, oz) || 1;
      const x = p.x + (ox / ol) * (p.band + 7), z = p.z + (oz / ol) * (p.band + 7);
      if (!standingOK(x, z, 2.5)) continue;
      const aim = trackPoint(t0(p.s / L + 18 / L), 0);
      rig(x, z, 16 + Math.max(0, p.y - pageY), aim.x, aim.y, aim.z, { group, amp: 0.5, w: 3 });   // narrow: karts drive through these
    }
  }
  const beamGeo = twoSided(new THREE.CylinderGeometry(0.06, 1, 1, 8, 1, true).translate(0, -0.5, 0));
  // Light rigs line the esses on alternate sides; their beams cross the road ahead.
  if (decor.lights) {
    const [a, b] = decor.lights;
    const n = 6;
    for (let k = 0; k < n; k++) {
      const p = trackPoint(t0(a + (t0(b - a) * (k + 0.5)) / n));
      const sg = k % 2 ? 1 : -1;
      const lat = sg * (p.band + 6);
      const x = p.x + p.hx * lat, z = p.z + p.hz * lat;
      if (!standingOK(x, z, 2.5)) continue;
      const ahead = trackPoint(t0(p.s / L + 25 / L), -sg * 3);
      rig(x, z, 15 + p.y - pageY, ahead.x, ahead.y, ahead.z, { group: 'lights' });
    }
  }
  // Stage: four rigs flank the runway, beams down onto the road.
  if (decor.stage) {
    const [a, b] = decor.stage;
    for (let k = 0; k < 4; k++) {
      const p = trackPoint(t0(a + (t0(b - a) * (k + 0.5)) / 4));
      const sg = k % 2 ? 1 : -1;
      const lat = sg * (p.band + 5);
      const x = p.x + p.hx * lat, z = p.z + p.hz * lat;
      if (!standingOK(x, z, 2.5)) continue;
      const aim = trackPoint(t0(p.s / L + 12 / L), -sg * 4);
      rig(x, z, 18 + p.y - pageY, aim.x, aim.y, aim.z, { amp: 0.6, group: 'stage' });
    }
  }
  // The floor: four rigs at the corners of the floor ball's square, beams crossing under the ball.
  if (balls.length && decor.floor) {
    const b0 = balls[0];
    const p = trackPoint(t0(decor.ball));
    for (const [al, sg] of [[-40, -1], [-40, 1], [40, -1], [40, 1]]) {
      const q2 = trackPoint(t0(p.s / L + al / L), 0);
      const lat = sg * (q2.band + 16);
      const x = q2.x + q2.hx * lat, z = q2.z + q2.hz * lat;
      if (!standingOK(x, z, 2.5)) continue;
      rig(x, z, 17, b0.x - q2.hx * sg * 4, b0.ground, b0.z - q2.hz * sg * 4, { w: 5.5, amp: 0.35 });
    }
  }
  if (decor.glitter) bendRigs(decor.glitter, 3, 'glitter');
  if (decor.booth) bendRigs(decor.booth, 2, 'booth');
  if (decor.spin) bendRigs(decor.spin, 3, 'spin');
  // Paper bunting strung between neighbouring rigs of a group, over the road.
  const flagGeo = [];
  for (let i = 0; i + 1 < tops.length; i++) {
    const A = tops[i], Bt = tops[i + 1];
    if (A.g !== Bt.g || A.g === 'free') continue;
    const span = Math.hypot(Bt.x - A.x, Bt.z - A.z);
    if (span > 70) continue;
    const n = Math.max(4, Math.floor(span / 2.6));
    const sag = Math.min(6, span * 0.12);
    let prev = [A.x, A.y, A.z];
    for (let k = 1; k <= n; k++) {
      const f = k / n;
      const pt = [A.x + (Bt.x - A.x) * f, A.y + (Bt.y - A.y) * f - sag * 4 * f * (1 - f), A.z + (Bt.z - A.z) * f];
      statics.strip(prev, pt, 0.08, '#e9dcff');
      if (k < n) flagGeo.push([pt, Math.atan2(Bt.x - A.x, Bt.z - A.z), k]);
      prev = pt;
    }
  }
  for (const [pt, yaw, k] of flagGeo) {
    statics.sheet([[-0.8, 0], [0.8, 0], [0, -1.7]], LIGHTS[k % LIGHTS.length], { x: pt[0], y: pt[1], z: pt[2], ry: yaw + Math.PI / 2 });
  }
  const beamMesh = instanced(beamGeo, E('#ffffff', { transparent: true, opacity: 0.2 }), beams.length, 'beams');

  // ---------------------------------------------------------------- the crowd
  // Cut-out dancers, a few to a card, standing behind the rails and below the stage. They hop on the beat.
  const dancer = (x0, pose, h) => {
    const head = circlePts(0.42 * h / 3.2, 7, x0, h - 0.4 * h / 3.2);
    const k = h / 3.2;
    const body = [
      [x0 - 0.5 * k, 0], [x0 - 0.15 * k, 0], [x0, 1.1 * k], [x0 + 0.15 * k, 0], [x0 + 0.5 * k, 0],
      [x0 + 0.42 * k, 1.5 * k], [x0 + 0.55 * k, 2.3 * k],
    ];
    if (pose === 0) body.push([x0 + 1.25 * k, 3.4 * k], [x0 + 0.9 * k, 3.5 * k], [x0 + 0.35 * k, 2.55 * k]);      // arm up
    else body.push([x0 + 1.0 * k, 1.6 * k], [x0 + 0.85 * k, 1.45 * k], [x0 + 0.38 * k, 2.2 * k]);                 // hand on hip
    body.push([x0 - 0.38 * k, 2.55 * k]);
    if (pose === 2) body.push([x0 - 0.9 * k, 3.5 * k], [x0 - 1.25 * k, 3.4 * k], [x0 - 0.55 * k, 2.3 * k]);       // other arm up
    else body.push([x0 - 1.1 * k, 2.0 * k], [x0 - 0.95 * k, 1.85 * k], [x0 - 0.42 * k, 1.5 * k]);
    return { body, head };
  };
  const crowdParts = new Parts();
  const tones = ['#2b2040', '#3a2a55', '#24304f', '#40243f'];
  for (let k = 0; k < 4; k++) {
    const h = 3.0 + (k % 3) * 0.35;
    const { body, head } = dancer(-3.3 + k * 2.2, k % 3, h);
    // Two cut sheets, the dark figure over a slightly larger coloured one: a lit rim without the
    // side walls of an extruded card (the crowd is the biggest instanced prop).
    const x0 = -3.3 + k * 2.2, rim = LIGHTS[(k * 2 + 1) % LIGHTS.length];
    for (const pts of [body, head]) {
      crowdParts.sheet(pts, rim, { x: -x0 * 0.07, sx: 1.07, sy: 1.04, z: -0.07 });
      crowdParts.sheet(pts, tones[k]);
    }
  }
  const crowd = [];
  const crowdAlong = (range, gap, rows, every) => {
    const [a, b] = range;
    const span = t0(b - a) * L;
    for (let d = every / 2; d < span; d += every) {
      for (const sg of [-1, 1]) {
        for (let row = 0; row < rows; row++) {
          const p = trackPoint(t0(a + (d + (row ? every / 2 : 0)) / L));
          const lat = sg * (p.band + gap + row * 4.5 + rng() * 1.2);
          const x = p.x + p.hx * lat, z = p.z + p.hz * lat;
          if (!standingOK(x, z, 3.6, 0.5)) continue;
          crowd.push({ x, z, y: pageY, yaw: Math.atan2(p.x - x, p.z - z) + (rng() - 0.5) * 0.4, ph: (crowd.length % 2) * 0.5, s: 0.9 + rng() * 0.25 });
        }
      }
    }
  };
  if (decor.floor) crowdAlong(decor.floor, 4.5, 2, 9);
  if (decor.stage) crowdAlong(decor.stage, 4.5, 1, 10);

  // ---------------------------------------------------------------- speakers
  // Cabinet stacks are card boxes; their cones are a separate mesh that thumps on every kick.
  const cones = [];
  function speakerStack(x, z, yaw, levels, base = pageY) {
    const W = 6, H = 4.6, D = 4;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (let lv = 0; lv < levels; lv++) {
      const y = base + lv * H;
      statics.box(W, H - 0.15, D, lv % 2 ? '#2a2238' : '#241d31', { x, y, z, ry: yaw });
      statics.box(W + 0.1, 0.3, D + 0.1, '#ff4f9a', { x, y: y + H - 0.45, z, ry: yaw });
      const big = lv % 2 === 0;
      const front = D / 2 + 0.05;
      if (big) cones.push({ x: x + fx * front, y: y + H / 2 - 0.1, z: z + fz * front, yaw, r: 1.8 });
      else {
        const rx = Math.cos(yaw), rz = -Math.sin(yaw);
        for (const o of [-1.4, 1.4]) cones.push({ x: x + fx * front + rx * o, y: y + H / 2 - 0.1, z: z + fz * front + rz * o, yaw, r: 1.1 });
      }
    }
  }
  if (decor.glitter) {
    const [a, b] = decor.glitter;
    for (let k = 0; k < 4; k++) {
      const p = trackPoint(t0(a + (t0(b - a) * (k + 0.5)) / 4));
      const c = bendCentre(decor.glitter, 70);
      // Outside of the bend, facing the road.
      const ox = p.x - c.x, oz = p.z - c.z, ol = Math.hypot(ox, oz) || 1;
      const x = p.x + (ox / ol) * (p.band + 6), z = p.z + (oz / ol) * (p.band + 6);
      if (!standingOK(x, z, 4)) continue;
      speakerStack(x, z, Math.atan2(p.x - x, p.z - z), 3 + (k % 2));
    }
  }
  if (decor.speakers != null) {
    const p = trackPoint(t0(decor.speakers));
    for (const sg of [-1, 1]) {
      const lat = sg * (p.band + 5);
      const x = p.x + p.hx * lat, z = p.z + p.hz * lat;
      if (!standingOK(x, z, 4)) continue;
      const back = trackPoint(t0(p.s / L - 40 / L));
      speakerStack(x, z, Math.atan2(back.x - x, back.z - z), 4);
    }
  }
  const coneGeo = new Parts()
    .flat(circlePts(1, 18), '#15111d')
    .flat(circlePts(0.72, 18), '#3a3150', { y: 0.02 })
    .flat(circlePts(0.25, 12), '#ff4f9a', { y: 0.04 })
    .build();
  coneGeo.rotateX(Math.PI / 2);   // face +Z
  const coneMesh = instanced(coneGeo, P, cones.length, 'speakerCones');

  // ---------------------------------------------------------------- the record in the DJ booth hairpin
  let record = null;
  if (decor.booth) {
    const c = bendCentre(decor.booth, 28);
    const R = 30;
    // Coplanar annular sectors only (no stacked discs, so nothing z-fights at chase distance): grooves
    // alternate two blacks, two shine wedges catch the light so the turning reads, then the label.
    const rec = new Parts();
    const SECT = 28;
    const sector = (r0, r1, a0, a1, c0) => {
      const pts = [];
      for (let k = 0; k <= 2; k++) { const a = a0 + ((a1 - a0) * k) / 2; pts.push([Math.cos(a) * r1, Math.sin(a) * r1]); }
      for (let k = 2; k >= 0; k--) { const a = a0 + ((a1 - a0) * k) / 2; pts.push([Math.cos(a) * r0, Math.sin(a) * r0]); }
      rec.flat(pts, c0);
    };
    const shine = (a) => { const u = ((a % Math.PI) + Math.PI) % Math.PI; return u > 0.35 && u < 0.85; };
    let ring = 0;
    for (let r0 = 6.5; r0 < R; r0 += 0.9, ring++) {
      for (let k = 0; k < SECT; k++) {
        const a0 = (k / SECT) * Math.PI * 2, a1 = ((k + 1) / SECT) * Math.PI * 2;
        const base = ring % 2 ? '#211a2c' : '#17121f';
        sector(r0, Math.min(R, r0 + 0.9), a0, a1, shine((a0 + a1) / 2) ? mixHex(base, '#8c84a6', 0.45) : base);
      }
    }
    for (let k = 0; k < SECT; k++) {
      const a0 = (k / SECT) * Math.PI * 2, a1 = ((k + 1) / SECT) * Math.PI * 2;
      sector(4.2, 6.5, a0, a1, k % 7 === 0 ? '#ffd23f' : '#ff4f9a');
      sector(0.8, 4.2, a0, a1, k % 7 === 3 ? '#ff4f9a' : '#ffd23f');
    }
    rec.flat(circlePts(0.8, 10), '#0c0a12');
    record = new THREE.Mesh(rec.build(), P);
    record.name = 'scenery:record';
    record.position.set(c.x, pageY + 0.02, c.z);   // under the road and offroad surfaces, over the page
    record.receiveShadow = true;
    addStatic(record);
    // The DJ booth: a desk outside the hairpin's wall with two decks and the DJ, facing the road.
    const pm = c.pm;
    const x = pm.x - c.ix * (pm.band + 9), z = pm.z - c.iz * (pm.band + 9);
    if (standingOK(x, z, 7)) {
      const yaw = Math.atan2(pm.x - x, pm.z - z);
      const desk = new Parts()
        .box(12, 3.2, 3.6, '#2a2238')
        .box(12.2, 0.3, 3.8, '#ff4f9a', { y: 3.2 })
        .cyl(1.3, 1.3, 0.25, '#17121f', { x: -3.2, y: 3.5 }, 16)
        .cyl(1.3, 1.3, 0.25, '#17121f', { x: 3.2, y: 3.5 }, 16)
        .box(2.2, 0.4, 1.6, '#4a3f5e', { y: 3.5 });
      const { body, head } = dancer(0, 2, 4.2);
      desk.card(body, 0.16, '#1f1a2b', '#3fd0ff', { z: -1.6, y: 0 })
        .card(head, 0.16, '#1f1a2b', '#3fd0ff', { z: -1.6 })
        .cyl(0.75, 0.75, 0.3, '#ffd23f', { x: 0, y: 3.85, z: -1.6, rz: Math.PI / 2 }, 10);
      const booth = popups.addType('djBooth', [{ geometry: desk.build(), material: P, cast: true }], { kind: 'volume' });
      popups.add(booth, x, pageY, z, yaw, 1, 1, 1, { s: pm.s - 30, size: 5 });
    }
  }

  // ---------------------------------------------------------------- floor light spilling along the road
  // A row of lit tissue squares along both edges of the whole lap: the beat runs round the track as a
  // chase, so every section pulses, not only the dance floor.
  const edges = [];
  if (true) {
    const STEP = 3.6;
    let k = 0;
    for (let d = 0; d < L; d += STEP, k++) {
      const p = trackPoint(d / L);
      for (const sg of [-1, 1]) {
        const lat = sg * (p.band + 1.5);
        const x = p.x + p.hx * lat, z = p.z + p.hz * lat;
        if (bandGap(x, z, 30) < 0.6) continue;
        edges.push({ x, z, yaw: p.heading, k, y: pageY + 0.04 });
      }
    }
  }
  // The floor tiles and the edge squares share one mesh: instances [0, tiles) then the edges.
  const tileMesh = instanced(new Parts().flat(roundRectPts(1, 1, 0.08, 1), '#ffffff').build(),
    E('#ffffff', { transparent: true, opacity: 0.6 }), tiles.length + edges.length, 'litTiles', false);
  tiles.forEach((tl, i) => {
    q.setFromAxisAngle(UP, tl.yaw);
    tileMesh.setMatrixAt(i, m4.compose(v3.set(tl.x, tl.y, tl.z), q, sc3.set(tl.w - 0.35, 1, 3.7 - 0.35)));
  });
  const E0 = tiles.length;
  edges.forEach((e, i) => {
    q.setFromAxisAngle(UP, e.yaw);
    tileMesh.setMatrixAt(E0 + i, m4.compose(v3.set(e.x, e.y, e.z), q, sc3.set(1.5, 1, 2.6)));
  });
  tileMesh.instanceMatrix.needsUpdate = true;
  tileMesh.computeBoundingSphere();
  let lastEdgeStep = -1;
  function paintEdges(smooth) {
    // A run of five lit squares sweeps forward along the lap, six squares a beat; the rest pulse.
    const step = Math.floor(B.beats * 6);
    if (!smooth && step === lastEdgeStep) return;
    lastEdgeStep = step;
    const env = smooth ? flash(4) : 0.6;
    for (let i = 0; i < edges.length; i++) {
      const k = edges[i].k;
      const d = (((k - B.beats * 6) % 24) + 24) % 24;
      const lv = d < 5 ? 1 - d * 0.12 : 0.22 + 0.25 * env;
      col.copy(palette[(Math.floor(k / 24) + B.bar) % palette.length]).multiplyScalar(lv);
      tileMesh.setColorAt(E0 + i, col);
    }
    tileMesh.instanceColor.needsUpdate = true;
  }

  // Coloured pools where the beams land (drawn on every level; without beams they still pulse).
  const poolMesh = instanced(new Parts().flat(circlePts(1, 20), '#ffffff').build(),
    E('#ffffff', { transparent: true, opacity: 0.32 }), beams.length, 'lightPools');

  // ---------------------------------------------------------------- pop-up set pieces round the lap
  // Giant record sleeves: a white card (tinted per copy) with the record peeking out of its top.
  const sleeveGeo = new Parts()
    .card(circlePts(5.6, 28, 0, 9.2), 0.25, '#17121f', '#3a3150', { z: -0.3 })
    .card(circlePts(1.8, 18, 0, 9.2), 0.3, '#ff4f9a', '#ffd23f', { z: -0.3 })
    .card(roundRectPts(12, 12, 0.4, 2, 0, 6), 0.3, '#ffffff', '#f6ecff')
    .card(circlePts(3.2, 20, -2.2, 4.6), 0.34, '#2a2238', '#2a2238')
    .card(starPts(5, 1.6, 0.7, 3.2, 8.6), 0.36, '#ffd23f', '#fff6d8')
    .box(0.4, 0.3, 4, '#2a2238', { z: -2.2 })
    .build();
  const sleeveType = popups.addType('discoSleeve', [{ geometry: sleeveGeo, material: P, cast: true }]);
  const sleeveTints = ['#ff9fc6', '#9fe3ff', '#ffe28a', '#c9a8ff', '#a8ffc4'];
  scatter(sleeveType, { every: 46, gap: [5, 26], r: 6, scale: [0.9, 1.25], tint: (r) => sleeveTints[Math.floor(r() * sleeveTints.length)] });
  // Balloon clusters on strings.
  const balloonGeo = (() => {
    const p = new Parts();
    const spots = [[0, 9.5, 0], [1.4, 8.4, 0.5], [-1.3, 8.6, -0.4], [0.5, 10.8, -0.9], [-0.8, 10.6, 0.9]];
    spots.forEach(([x, y, z], k) => {
      p.ball(1.15, LIGHTS[k % LIGHTS.length], { x, y, z, sy: 1.15 }, 0);
      p.cone(0.22, 0.4, LIGHTS[k % LIGHTS.length], { x, y: y - 1.55, z }, 5);
      p.strip([x, y - 1.3, z], [0, 0.2, 0], 0.05, '#e9dcff');
    });
    return p.cyl(0.5, 0.6, 0.4, '#2a2238', {}, 8).build();
  })();
  const balloonType = popups.addType('discoBalloons', [{ geometry: balloonGeo, material: P, cast: true }], { kind: 'volume' });
  scatter(balloonType, { every: 38, gap: [3, 34], r: 2.5, scale: [0.9, 1.3] });
  // Small speaker boxes dotted round the outfield.
  const boxType = popups.addType('discoSpeaker', [{ geometry: new Parts()
    .box(3.4, 4.6, 2.6, '#241d31')
    .box(3.5, 0.25, 2.7, '#ff4f9a', { y: 4.3 })
    .card(circlePts(1.25, 18, 0, 1.6), 0.1, '#15111d', '#3a3150', { z: 1.32 })
    .card(circlePts(0.6, 14, 0, 3.6), 0.1, '#15111d', '#3a3150', { z: 1.32 })
    .card(circlePts(0.35, 10, 0, 1.6), 0.12, '#ff4f9a', '#ff4f9a', { z: 1.4 })
    .build(), material: P, cast: true }], { kind: 'volume' });
  scatter(boxType, { every: 34, gap: [2, 18], r: 2.6, scale: [1, 1.6] });
  // Dance clusters on the open page: crowd cards gathered round the bends.
  for (const range of [decor.glitter, decor.booth, decor.lights, decor.spin].filter(Boolean)) {
    const [a, b] = range;
    const pa = trackPoint(t0(a)), pb = trackPoint(t0(b));
    const span = t0(b - a) * L;
    for (let d = 6; d < span; d += 10) {
      const p = trackPoint(t0(a + d / L));
      const ox = p.x - (pa.x + pb.x) / 2, oz = p.z - (pa.z + pb.z) / 2, ol = Math.hypot(ox, oz) || 1;
      for (let row = 0; row < 2; row++) {
        const off = p.band + 12 + row * 5 + rng() * 3;
        const x = p.x + (ox / ol) * off, z = p.z + (oz / ol) * off;
        if (!standingOK(x, z, 3.6, 0.5)) continue;
        crowd.push({ x, z, y: pageY, yaw: Math.atan2(p.x - x, p.z - z) + (rng() - 0.5) * 0.5, ph: (crowd.length % 2) * 0.5, s: 0.9 + rng() * 0.3 });
      }
    }
  }

  const crowdMesh = instanced(crowdParts.build(), P, crowd.length, 'crowd');
  // No shadow pass for the crowd: under club light their shadows read as noise and cost ~40k triangles.
  crowd.forEach((c, i) => crowdMesh.setColorAt(i, col.set(i % 3 ? '#ffffff' : '#e6dcff')));

  // ---------------------------------------------------------------- the stage backdrop
  // A big lit card behind the runway with the club's name in cut lettering, framed by bulbs.
  if (decor.stage && typeof document !== 'undefined') {
    const [a, b] = decor.stage;
    const pm = trackPoint(mid(a, b));
    // Away from the lap's centre: the side of the runway that faces the outfield.
    const sg = ((pm.x - cx) * pm.hx + (pm.z - cz) * pm.hz) > 0 ? 1 : -1;
    const W = 42, H = 15;
    const ex = Math.cos(pm.heading) * W * 0.5, ez = -Math.sin(pm.heading) * W * 0.5;
    let x = 0, z = 0, ok = false;
    for (const side of [sg, -sg]) {
      for (const gap of [20, 28, 38]) {
        const lat = side * (pm.band + gap);
        x = pm.x + pm.hx * lat; z = pm.z + pm.hz * lat;
        ok = standingOK(x, z, 5, 0.5) && standingOK(x + ex, z + ez, 1.5, 0.5) && standingOK(x - ex, z - ez, 1.5, 0.5);
        if (ok) break;
      }
      if (ok) break;
    }
    if (ok) {
      const yaw = Math.atan2(pm.x - x, pm.z - z);
      const base = pageY + 12;
      const cw = 1024, chh = Math.round((cw * H) / W);
      const canvas = document.createElement('canvas');
      canvas.width = cw; canvas.height = chh;
      const g2 = canvas.getContext('2d');
      g2.fillStyle = '#160f26'; g2.fillRect(0, 0, cw, chh);
      g2.strokeStyle = '#ffd23f'; g2.lineWidth = 10; g2.strokeRect(18, 18, cw - 36, chh - 36);
      const word = upper(t('scenery.disco.sign'));
      let size = 230;
      if (typeof lettering.measureLettering === 'function') {
        const m = lettering.measureLettering(word, { size });
        if (m.width > cw * 0.84) size *= (cw * 0.84) / m.width;
      }
      lettering.drawLettering(g2, word, { x: cw / 2, y: chh * 0.74, size, colors: { fill: '#ffd23f', shadow: '#ff4f9a', ink: '#140d22' }, seed: 11, align: 'center' });
      const tex = ctx.ownTexture(new THREE.CanvasTexture(canvas));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const face = new THREE.PlaneGeometry(W, H);
      face.translate(0, base + H / 2, 0.35);
      const fn = face.attributes.normal;
      for (let k = 0; k < fn.count; k++) fn.setXYZ(k, 0, 1, 0);
      const faceMesh = addStatic(new THREE.Mesh(face, mats.unique('#ffffff', { map: tex, halftone: false })));
      faceMesh.position.set(x, 0, z);
      faceMesh.rotation.y = yaw;
      faceMesh.name = 'scenery:stageSign';
      const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      statics.card(roundRectPts(W + 2, H + 2, 0.8), 0.5, '#1b1428', EDGE, { x, y: base + H / 2, z, ry: yaw });
      for (const o of [-W * 0.35, W * 0.35]) {
        statics.box(1.2, base - pageY + 1, 1.2, '#2a2238', { x: x + rx * o - fx * 0.8, y: pageY, z: z + rz * o - fz * 0.8 });
      }
      for (let k = 0; k <= 22; k++) {
        const u = -W / 2 - 0.4 + ((W + 0.8) * k) / 22;
        for (const vy of [base - 0.4, base + H + 0.4]) fairy.push([x + rx * u + fx * 0.6, vy, z + rz * u + fz * 0.6, LIGHTS[k % LIGHTS.length], 0.55]);
      }
      for (let k = 1; k < 8; k++) {
        const vy = base - 0.4 + ((H + 0.8) * k) / 8;
        for (const u of [-W / 2 - 0.4, W / 2 + 0.4]) fairy.push([x + rx * u + fx * 0.6, vy, z + rz * u + fz * 0.6, LIGHTS[k % LIGHTS.length], 0.55]);
      }
    }
  }

  // ---------------------------------------------------------------- printed page: halftone shapes
  // Big shapes printed on the open page in a dot screen, like the colour plates of a picture book:
  // spotlight rings, stars and sound-wave zigzags in lighter inks than the page.
  {
    const plate = new Parts();
    const inks = ['#8a74c4', '#b06ab0', '#5f86c0', '#c9a24f', '#7a62b0'];
    let made = 0;
    for (let tries = 0; tries < 160 && made < 34; tries++) {
      const x = minX - 70 + rng() * (maxX - minX + 140), z = minZ - 70 + rng() * (maxZ - minZ + 140);
      const kind = tries % 3;
      const R = kind === 0 ? 9 + rng() * 14 : 6 + rng() * 8;
      if (bandGap(x, z, R + 40) < R + 3) continue;
      const ink = inks[made % inks.length];
      const y = pageY + 0.012;
      if (kind === 0) {
        for (let k = 0; k < 3; k++) {
          const r0 = R * (1 - k * 0.3), r1 = r0 - R * 0.14;
          const ring = [];
          for (let a = 0; a <= 32; a++) ring.push([Math.cos((a / 32) * Math.PI * 2) * r0, Math.sin((a / 32) * Math.PI * 2) * r0]);
          for (let a = 32; a >= 0; a--) ring.push([Math.cos((a / 32) * Math.PI * 2) * r1, Math.sin((a / 32) * Math.PI * 2) * r1]);
          plate.flat(ring, ink, { x, y, z });
        }
      } else if (kind === 1) {
        plate.flat(starPts(5, R, R * 0.45), ink, { x, y, z, ry: rng() * 6.28 });
      } else {
        const a = rng() * Math.PI, ca = Math.cos(a), sa = Math.sin(a);
        for (let k = -3; k <= 3; k++) {
          const hgt = R * (0.35 + 0.65 * Math.abs(Math.cos(k * 0.9)));
          plate.flat(roundRectPts(1.6, hgt, 0.6, 2), ink, { x: x + ca * k * 2.4, y, z: z - sa * k * 2.4, ry: a });
        }
      }
      made++;
    }
    if (plate.list.length) {
      const pm2 = addStatic(new THREE.Mesh(plate.build(), game.materials.paper('#ffffff', { vertexColors: true, screen: { size: 0.9, dot: 0.34, amount: 0.45 } })));
      pm2.receiveShadow = true;
      pm2.name = 'scenery:plates';
    }
  }

  // ---------------------------------------------------------------- printed page: sheet music
  // Staves of five ink lines wander across the open page with notes on them, printed like the
  // book's text. They sit where the page is empty and keep clear of the road.
  {
    const inkLine = '#a796d6', inkNote = '#cdbdf0';
    let made = 0;
    for (let tries = 0; tries < 60 && made < 9; tries++) {
      let x = minX - 30 + rng() * (maxX - minX + 60), z = minZ - 30 + rng() * (maxZ - minZ + 60);
      if (bandGap(x, z, 60) < 16) continue;
      let a = rng() * Math.PI * 2;
      const pts = [];
      for (let j = 0; j < 14; j++) {
        const nx = x + Math.cos(a) * 6, nz = z + Math.sin(a) * 6;
        if (bandGap(nx, nz, 40) < 12) break;
        pts.push([x, z, nx, nz, a]);
        x = nx; z = nz; a += Math.sin(j * 0.9 + tries) * 0.18;
      }
      if (pts.length < 5) continue;
      made++;
      pts.forEach(([x0, z0, x1, z1, aa], j) => {
        const nx = -Math.sin(aa), nz = Math.cos(aa);
        for (let l = -2; l <= 2; l++) {
          const o = l * 1.1;
          prints.flat(roundRectPts(6.2, 0.14, 0.05, 1), inkLine, { x: (x0 + x1) / 2 + nx * o, y: pageY + 0.03, z: (z0 + z1) / 2 + nz * o, ry: -aa });
        }
        if (j % 2 === 0) {
          const o = (Math.floor(rng() * 9) - 4) * 0.55;
          const hx = (x0 + x1) / 2 + nx * o, hz = (z0 + z1) / 2 + nz * o;
          prints.flat(circlePts(0.62, 10), inkNote, { x: hx, y: pageY + 0.035, z: hz, sx: 1.35, ry: -aa + 0.4 });
          prints.flat(roundRectPts(0.16, 3.2, 0.05, 1), inkNote, { x: hx + Math.cos(aa) * 0.75 + nx * 1.6, y: pageY + 0.035, z: hz + Math.sin(aa) * 0.75 + nz * 1.6, ry: -aa });
        }
      });
    }
  }

  // ---------------------------------------------------------------- neon signs
  // Cut-out shapes on dark card backs and posts round the club. Their faces are lit and the colour
  // chases from sign to sign: each beat flares a quarter of them, each bar shifts every colour on.
  const heart = [];
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2, sn = Math.sin(a);
    heart.push([(16 * sn * sn * sn) / 5.5, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 5.5]);
  }
  const SHAPES = [
    starPts(5, 3, 1.3),
    [[-0.5, 3], [1.7, 3], [0.5, 0.7], [2.0, 0.7], [-1.3, -3], [-0.1, -0.3], [-1.6, -0.3]],   // lightning bolt
    heart,
  ];
  const signs = SHAPES.map(() => []);
  {
    let k = 0;
    for (let d = 30; d < L; d += 58, k++) {
      const p = trackPoint(d / L);
      const sg = k % 2 ? 1 : -1;
      const sz = 1.5 + rng() * 0.7;
      const lat = sg * (p.band + 7 + rng() * 14);
      const x = p.x + p.hx * lat, z = p.z + p.hz * lat;
      if (!standingOK(x, z, 3.4 * sz)) continue;
      const yaw = Math.atan2(p.x - x, p.z - z) + (rng() - 0.5) * 0.5;
      const cyy = Math.max(pageY, p.y) + 4 + 3.2 * sz;
      const shape = k % SHAPES.length;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      statics.box(0.45, cyy - pageY, 0.45, '#1b1428', { x: x - fx * 0.4, y: pageY, z: z - fz * 0.4 });
      statics.card(SHAPES[shape].map(([u, v]) => [u * 1.22, v * 1.18]), 0.35, '#1b1428', EDGE, { x, y: cyy, z, ry: yaw, sx: sz, sy: sz });
      signs[shape].push({ x: x + fx * 0.25, y: cyy, z: z + fz * 0.25, yaw, sz, i: k });
    }
  }
  const signMeshes = SHAPES.map((pts, k) => {
    const m = instanced(new Parts().sheet(pts, '#ffffff').build(), E('#ffffff'), signs[k].length, `neon${k}`, false);
    signs[k].forEach((sn, i) => {
      q.setFromAxisAngle(UP, sn.yaw);
      m.setMatrixAt(i, m4.compose(v3.set(sn.x, sn.y, sn.z), q, sc3.set(sn.sz, sn.sz, 1)));
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    return m;
  });

  // ---------------------------------------------------------------- tables, palms and gift boxes that pop up
  const tableType = popups.addType('discoTable', [{ geometry: new Parts()
    .cyl(0.25, 0.4, 2.4, '#2a2238', {}, 8)
    .cyl(1.6, 1.6, 0.18, '#ffd23f', { y: 2.4 }, 16)
    .cyl(0.22, 0.12, 0.6, '#3fd0ff', { x: 0.6, y: 2.58 }, 8)
    .cone(0.38, 0.4, '#ff4f9a', { x: -0.5, y: 2.58 }, 8)
    .build(), material: P, cast: true }], { kind: 'volume' });
  const palmType = popups.addType('discoPalm', [{ geometry: (() => {
    const p = new Parts().cyl(1.2, 0.9, 1.6, '#ff4f9a', {}, 10).cyl(0.22, 0.3, 6, '#9a6b3f', { y: 1.4 }, 6);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      p.card([[0, 0], [1.1, 0.5], [3.6, 0.2], [1.2, -0.4]], 0.08, k % 2 ? '#3fae6a' : '#2f8f57', '#bff5c8', { x: 0, y: 7.2, z: 0, ry: a, rz: -0.45 });
    }
    return p.build();
  })(), material: P, cast: true }], { kind: 'volume' });

  // ---------------------------------------------------------------- confetti on the page
  const confettiCols = ['#ff4f9a', '#ffd23f', '#3fd0ff', '#a070ff', '#6dff96', '#f6ecff'];
  for (let k = 0; k < 900; k++) {
    const x = minX - 60 + rng() * (maxX - minX + 120), z = minZ - 60 + rng() * (maxZ - minZ + 120);
    if (bandGap(x, z, 30) < 0.5) continue;
    const w = 0.6 + rng() * 0.9;
    const pts = k % 3 ? roundRectPts(w, w * 0.45, 0.05, 1) : circlePts(w * 0.35, 6);
    prints.flat(pts, confettiCols[k % confettiCols.length], { x, y: pageY + 0.03, z, ry: rng() * Math.PI });
  }
  // Long paper streamers curling across the page.
  for (let k = 0; k < 16; k++) {
    let x = minX - 40 + rng() * (maxX - minX + 80), z = minZ - 40 + rng() * (maxZ - minZ + 80);
    if (bandGap(x, z, 60) < 14) continue;
    const c0 = confettiCols[k % confettiCols.length];
    let a = rng() * Math.PI * 2;
    for (let j = 0; j < 9; j++) {
      const nx = x + Math.cos(a) * 3, nz = z + Math.sin(a) * 3;
      if (bandGap(nx, nz, 20) < 2) break;
      prints.flat(roundRectPts(3.2, 0.7, 0.2, 2), c0, { x: (x + nx) / 2, y: pageY + 0.035, z: (z + nz) / 2, ry: -a });
      x = nx; z = nz; a += Math.sin(j * 1.3 + k) * 0.7;
    }
  }

  // ---------------------------------------------------------------- the club walls (stay up)
  const back = new Parts();
  const ringR = rad + 240;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.3;
    const x = cx + Math.cos(a) * ringR, z = cz + Math.sin(a) * ringR;
    const yaw = Math.atan2(cx - x, cz - z);
    const W = 2 * ringR + 12;
    const tr = (dx, dy, dz = 0) => ({ x: x + Math.cos(yaw) * dx + Math.sin(yaw) * dz, y: pageY - 60 + dy, z: z - Math.sin(yaw) * dx + Math.cos(yaw) * dz, ry: yaw });
    back.card([[-W / 2, 0], [W / 2, 0], [W / 2, 460], [-W / 2, 460]], 3, '#21173a', EDGE, tr(0, 0));
    // velvet drapes in folds
    for (let st = -W / 2 + 18; st < W / 2; st += 36) back.card([[-9, 0], [9, 0], [7, 460], [-7, 460]], 1, k % 2 ? '#3b1f4f' : '#331a49', '#4b2a63', tr(st, 0, 1.6));
    // one big cut-out per wall
    if (k === 0) {
      back.card(circlePts(90, 40), 2, '#17121f', EDGE, tr(0, 230, 3));
      back.card(circlePts(26, 24), 2, '#ff4f9a', EDGE, tr(0, 230, 4));
    } else if (k === 1) {
      back.card(starPts(5, 95, 42), 2, '#ffd23f', EDGE, tr(-80, 240, 3));
      back.card(starPts(5, 45, 20), 2, '#3fd0ff', EDGE, tr(150, 300, 3));
    } else if (k === 2) {
      back.card([[-30, 0], [30, 0], [10, 70], [45, 70], [-25, 200], [-5, 110], [-40, 110]], 2, '#a070ff', EDGE, tr(40, 160, 3));
    } else {
      back.card(blobPts([[0, 0, 60], [55, 25, 45], [-50, 20, 40]], 32), 2, '#2f2546', EDGE, tr(-60, 240, 3));
      back.card(starPts(4, 52, 12), 2, '#3fd0ff', EDGE, tr(-60, 240, 4));
      back.card(starPts(4, 26, 6), 2, '#ffd23f', EDGE, tr(40, 300, 4));
    }
    // fairy lights strung along the top
    for (let st = -W / 2 + 10; st < W / 2; st += 22) {
      const sag = 18 * Math.sin((((st + W / 2) % 66) / 66) * Math.PI);
      const f = tr(st, 380 - sag, 5);
      fairy.push([f.x, f.y, f.z, LIGHTS[Math.abs(Math.round(st / 22)) % LIGHTS.length]]);
    }
  }
  const backGeo = back.build();
  addStatic(new THREE.Mesh(backGeo, mats.evenLight(backGeo)));

  const st = addStatic(new THREE.Mesh(statics.build(), P));
  st.castShadow = true; st.receiveShadow = true;
  addStatic(new THREE.Mesh(prints.build(), P)).receiveShadow = true;
  // Fairy lights: one emissive mesh, coloured per instance.
  const fairyMesh = instanced(new THREE.IcosahedronGeometry(2.2, 0), E('#ffffff'), fairy.length, 'fairyLights', false);
  fairy.forEach(([x, y, z, c, sz = 1], i) => {
    fairyMesh.setMatrixAt(i, m4.compose(v3.set(x, y, z), q.identity(), sc3.set(sz, sz, sz)));
    fairyMesh.setColorAt(i, col.set(c));
  });
  fairyMesh.computeBoundingSphere();

  // ---------------------------------------------------------------- per frame: the beat
  const camPos = new THREE.Vector3();
  const glintQ = new THREE.Quaternion();
  onUpdate((dt, time, camera) => {
    beatClock.read(B);
    const ql = game.quality || 'high';
    const rich = ql === 'high' || ql === 'medium';
    const still = !!game.reducedMotion;
    const env = flash(6);
    if (camera) { camPos.copy(camera.position); glintQ.copy(camera.quaternion); }

    paintFloor(rich);
    paintEdges(rich);

    // Mirror balls: one turn every 8 bars.
    const turn = still ? 0 : (B.beats / 32) * Math.PI * 2;
    balls.forEach((b, i) => {
      q.setFromAxisAngle(UP, turn * b.spin);
      ballMesh.setMatrixAt(i, m4.compose(v3.set(b.x, b.y, b.z), q, sc3.set(b.r, b.r, b.r)));
    });
    ballMesh.instanceMatrix.needsUpdate = true;

    // Glints: on high/medium, each glint fires on its own beat of a four-beat cycle.
    glintMesh.count = rich ? balls.length * GLINTS : 0;
    if (rich) {
      for (let k = 0; k < balls.length * GLINTS; k++) {
        const b = balls[Math.floor(k / GLINTS)], d = glintDir[k];
        const own = ((B.beat + Math.floor(d[3] * 4)) & 3) === 0;
        const sz = own ? b.r * 0.28 * env : 0;
        const a = turn * b.spin, ca = Math.cos(a), sa = Math.sin(a);
        const x = d[0] * ca + d[2] * sa, z = -d[0] * sa + d[2] * ca;
        glintMesh.setMatrixAt(k, m4.compose(v3.set(b.x + x * b.r * 1.05, b.y + d[1] * b.r * 1.05, b.z + z * b.r * 1.05), glintQ, sc3.set(sz, sz, sz)));
      }
      glintMesh.instanceMatrix.needsUpdate = true;
    }

    // Specks: high draws all, medium half, low none.
    const nSpeck = !balls.length ? 0 : ql === 'high' ? SPECKS : ql === 'medium' ? SPECKS >> 1 : 0;
    speckMesh.count = nSpeck;
    if (nSpeck) {
      for (let k = 0; k < nSpeck; k++) {
        const sp = specks[k];
        const b = balls[sp.ball];
        const a = sp.a + turn * b.spin;
        const tw = 0.75 + 0.25 * Math.sin((B.beats + sp.tw * 4) * Math.PI);
        const sz = sp.s * tw;
        q.setFromAxisAngle(UP, a);
        speckMesh.setMatrixAt(k, m4.compose(v3.set(b.x + Math.cos(a) * sp.r, b.ground + 0.1, b.z + Math.sin(a) * sp.r), q, sc3.set(sz * 1.6, 1, sz)));
      }
      speckMesh.instanceMatrix.needsUpdate = true;
    }

    // Beams: high/medium only. Each sweeps across and back once a bar, eased, and takes a new
    // colour every bar; a short flare on every beat.
    // Pools where they land on every level.
    beamMesh.count = rich ? beams.length : 0;
    {
      const e = B.barPhase * B.barPhase * (3 - 2 * B.barPhase);
      const sweep = still ? 0 : Math.cos(Math.PI * (B.bar + e));
      for (let k = 0; k < beams.length; k++) {
        const bm = beams[k];
        const side = k % 2 ? 1 : -1;
        const yaw = bm.yaw + side * sweep * bm.amp;
        const tilt = bm.tilt + (still ? 0 : 0.12 * Math.sin(Math.PI * (B.bar + e) + k));
        dir.set(Math.sin(tilt) * Math.sin(yaw), -Math.cos(tilt), Math.sin(tilt) * Math.cos(yaw));
        col.copy(palette[(B.bar + k) % palette.length]).multiplyScalar(0.75 + 0.35 * env);
        if (rich) {
          // Seen from inside or close by, a beam would wash the whole frame: it narrows to a thread as
          // the chase camera nears its cone (measured from the cone's own radius at that depth), so
          // from a distance it is untouched.
          let wk = 1;
          if (camera) {
            const ox = camPos.x - bm.x, oy = camPos.y - bm.y, oz = camPos.z - bm.z;
            const along = Math.max(0, Math.min(bm.len, ox * dir.x + oy * dir.y + oz * dir.z));
            const px = ox - dir.x * along, py = oy - dir.y * along, pz = oz - dir.z * along;
            const off = Math.sqrt(px * px + py * py + pz * pz) - (bm.w * along) / bm.len;
            const f = Math.min(1, Math.max(0, (off - 4) / 22));
            wk = 0.06 + 0.94 * f * f * (3 - 2 * f);
          }
          q.setFromUnitVectors(DOWN, dir);
          beamMesh.setMatrixAt(k, m4.compose(v3.set(bm.x, bm.y, bm.z), q, sc3.set(bm.w * wk, bm.len, bm.w * wk)));
          beamMesh.setColorAt(k, col);
        }
        const d = Math.min(bm.len, (bm.gy - bm.y) / Math.min(-0.05, dir.y));
        const r = Math.max(1.5, (bm.w * d) / bm.len);
        q.setFromAxisAngle(UP, yaw);
        poolMesh.setMatrixAt(k, m4.compose(v3.set(bm.x + dir.x * d, bm.gy + 0.09, bm.z + dir.z * d), q,
          sc3.set(r, 1, r / Math.max(0.35, Math.abs(dir.y)))));
        poolMesh.setColorAt(k, col);
      }
      if (rich) { beamMesh.instanceMatrix.needsUpdate = true; beamMesh.instanceColor.needsUpdate = true; }
      poolMesh.instanceMatrix.needsUpdate = true;
      poolMesh.instanceColor.needsUpdate = true;
    }

    // Crowd hops: half the cards on the beat, half on the off-beat (not on minimal or reduced motion).
    if (!still && ql !== 'minimal') {
      for (let i = 0; i < crowd.length; i++) {
        const c = crowd[i];
        const ph = (B.phase + c.ph) % 1;
        const hop = 0.55 * Math.sin(Math.PI * Math.min(1, ph * 2.2));
        q.setFromAxisAngle(UP, c.yaw);
        crowdMesh.setMatrixAt(i, m4.compose(v3.set(c.x, c.y + Math.max(0, hop), c.z), q, sc3.set(c.s, c.s, c.s)));
      }
      crowdMesh.instanceMatrix.needsUpdate = true;
      crowdMesh.userData.placed = false;
    } else if (crowdMesh.userData.placed !== true) {
      crowd.forEach((c, i) => {
        q.setFromAxisAngle(UP, c.yaw);
        crowdMesh.setMatrixAt(i, m4.compose(v3.set(c.x, c.y, c.z), q, sc3.set(c.s, c.s, c.s)));
      });
      crowdMesh.instanceMatrix.needsUpdate = true;
      crowdMesh.userData.placed = true;
    }

    // Neon signs: colour chase.
    for (let k = 0; k < signMeshes.length; k++) {
      const list = signs[k];
      for (let i = 0; i < list.length; i++) {
        const n = list[i].i;
        const on = (n & 3) === (B.beat & 3);
        col.copy(palette[(B.bar + n) % palette.length]).multiplyScalar(on ? 0.7 + 0.5 * env : 0.55);
        signMeshes[k].setColorAt(i, col);
      }
      if (list.length) signMeshes[k].instanceColor.needsUpdate = true;
    }

    // Speaker cones thump with the kick.
    const thump = 1 + (still ? 0 : 0.14 * env);
    for (let i = 0; i < cones.length; i++) {
      const c = cones[i];
      q.setFromAxisAngle(UP, c.yaw);
      coneMesh.setMatrixAt(i, m4.compose(v3.set(c.x, c.y, c.z), q, sc3.set(c.r * thump, c.r * thump, c.r)));
    }
    coneMesh.instanceMatrix.needsUpdate = true;

    // The record turns once a bar (30 rpm at 120 BPM).
    if (record && !still) record.rotation.y = -(B.beats / 4) * Math.PI * 2;
    void dt; void time;
  });
}
