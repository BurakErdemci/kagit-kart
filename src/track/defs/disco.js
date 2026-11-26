import { layout } from './_path.js';
import { t } from '../../i18n/i18n.js';

// Chapter 5 — a paper disco after dark. Clockwise. The grid sits on the lit dance floor under the
// cut-paper mirror ball, the glitter bend sweeps round the speaker towers, a flick leads to the DJ
// booth hairpin round a giant spinning record (its vinyl is the rocket cut), the light-rig esses climb
// onto the stage, the runway jumps off the speaker ramp, and the last spin spirals down round the big
// mirror ball back onto the floor.
const P = layout({
  start: [0, 0, 0], heading: 0, hw: 11, off: 5,
  segs: [
    ['S', 110, { y: 0, mark: 'start', marks: { row1: 58, ball: 45 } }],       // the dance floor, rails both sides
    ['R', 90, 70, { hw: 10, off: 10, y: 0, mark: 'glitter', end: 'glitterOut' }], // T3 round the speaker towers
    ['S', 60, { y: 0, marks: { pad1: 30 } }],
    ['L', 45, 75, { y: 0, mark: 'flick' }],                                    // T2
    ['S', 20, { y: 0 }],
    // DJ booth hairpin (T3). Legs 56 m apart: a rocket cuts across the record in the infield.
    ['R', 180, 28, { y: 0, mark: 'booth', end: 'boothOut' }],
    ['S', 58, { y: 0, adj: true, marks: { row2: 30 } }],
    ['L', 45, 60, { mark: 'toStage' }],                                         // T2
    ['S', 90, { y: 1, marks: { row3: 40 } }],
    ['L', 30, 50, { mark: 'lights' }],                                          // light-rig esses, up the stage steps
    ['R', 60, 58],                                                               // T2
    ['L', 30, 50, { y: 5 }],
    ['S', 40, { y: 6, end: 'lightsOut' }],
    ['R', 90, 45, { y: 6, mark: 'stageBend' }],                                 // T2 onto the stage
    ['S', 105, { y: 6, mark: 'stage', marks: { ramp: 22 }, end: 'stageOut' }], // stage runway, speaker jump
    ['R', 135, 50, { y: 1, mark: 'spin', end: 'spinOut' }],                    // T3 spiral down round the big ball
    ['L', 45, 75, { y: 0, hw: 11, off: 5, mark: 'spinOut2' }],                  // T2
    ['S', 58, { y: 0, adj: true, mark: 'floorIn', marks: { pad2: 20 } }],      // back onto the floor
  ],
});

export default {
  id: 'disco',
  chapter: 5,
  name: t('track.disco.name'),
  subtitle: t('track.disco.subtitle'),
  laps: 3,
  points: P.points,
  halfWidth: P.halfWidth,
  bank: P.bank,
  offroad: P.offroad,
  edges: [
    // The dance-floor rail: the crowd stands behind it.
    { from: P.t('floorIn', 30), to: P.t('start', 100), side: 'both', type: 'wall' },
    { from: P.t('booth', 18), to: P.t('boothOut', -18), side: 'left', type: 'wall' },
  ],
  surfaces: [],
  boostPads: [
    { t: P.t('pad1'), lateral: -3 },
    { t: P.t('pad2'), lateral: 3 },
  ],
  itemRows: [
    { t: P.t('row1'), count: 5 },
    { t: P.t('row2'), count: 5 },
    { t: P.t('row3'), count: 5 },
  ],
  ramps: [{ t: P.t('ramp'), length: 14, height: 2.6, trick: true, popup: true }],
  // The pair the layout analysis reports (its first entry across the record), which the AI drives.
  shortcut: { from: P.t('booth', -44), to: P.t('boothOut', 39), side: 'right' },
  startT: 0,
  theme: {
    paper: '#4f4078', ink: '#140d22', road: '#5d5178', roadLine: '#f7e7c6',
    roadPrint: { wash: '#544873', warm: 0.1 },
    curbA: '#ff5fa2', curbB: '#f7e7c6', offroad: '#5f4e8a', wall: '#cdbdf0', desk: '#3d2a22',
    fence: { face: '#f1e6ff', trim: '#ff5fa2', top: 'scallops' },   // a velvet-rope rail cut from card
    skyTop: '#0c0920', skyBottom: '#5a2a70',
    fog: { color: '#2d1c48', near: 160, far: 660 },
    sun: { dir: [0.35, 0.8, 0.45], color: '#e2d2ff', intensity: 1.25 },
    ambient: { color: '#a690dc', intensity: 1.25 },
    accents: ['#ffd23f', '#ff5fa2', '#4fd3ff', '#9b6bff', '#7dff9b'],
  },
  music: { tempo: 120, scale: 'dorian', mood: 'disco' },
  scenery: 'disco',
  // Scenery anchors (lap fractions), read by scenery/themes/disco.js.
  decor: {
    floor: [P.t('floorIn', 6), P.t('start', 104)],      // the lit tiles (flat, straight)
    ball: P.t('ball'),                                   // the mirror ball hangs over the floor here
    glitter: [P.t('glitter'), P.t('glitterOut')],
    booth: [P.t('booth'), P.t('boothOut')],
    stage: [P.t('stage'), P.t('stageOut')],
    speakers: P.t('ramp', 7),
    lights: [P.t('lights'), P.t('lightsOut')],
    spin: [P.t('spin'), P.t('spinOut')],
  },
};
