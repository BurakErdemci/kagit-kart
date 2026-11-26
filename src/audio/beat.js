// The disco's beat clock: the one place scenery reads beat and bar phase from (4 beats a bar).
//
// While a music theme flagged `beatClock` plays, music.js drives this clock from the audio clock, so
// the lights land on the beat you hear. Without audio (muted before unlock, headless tests, the
// countdown gap) it free-runs at BPM from the last known phase, so the lights never stop or jump back.
//
// A real song (the planned 120 BPM disco track) plugs in here: when it starts, call
// follow(audioCtx, startTime, bpm, owner) with startTime = the audio-clock time of its first downbeat
// (plus the song's own offset to that downbeat), and release(owner) when it stops.
export const BPM = 120;

const clock = {
  ctx: null, owner: null,
  anchor: 0, bpm: BPM,             // audio time of a downbeat and the tempo from there
  next: null,                      // { anchor, bpm }: a re-anchor scheduled ahead (music schedules 0.3 s early)
  freeAt: 0, freeBeats: 0, freeBpm: BPM, // free-running fallback: wall time (s) and beats at that time
};

const wall = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;

function audioNow(ctx) {
  // What is heard now, not what is being scheduled: subtract the output path's latency.
  return ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
}

function sourceBeats(t) {
  if (clock.next && t >= clock.next.anchor) {
    clock.anchor = clock.next.anchor;
    clock.bpm = clock.next.bpm;
    clock.next = null;
  }
  return ((t - clock.anchor) * clock.bpm) / 60;
}

function beatsNow() {
  if (clock.ctx && clock.ctx.state === 'running') return sourceBeats(audioNow(clock.ctx));
  return clock.freeBeats + ((wall() - clock.freeAt) * clock.freeBpm) / 60;
}

// Drive the clock from an audio source whose downbeat falls at audio time `anchor`. A source that is
// already followed re-anchors at that time (section starts, a final-lap cut).
export function follow(ctx, anchor, bpm = BPM, owner = null) {
  if (!ctx || typeof ctx.currentTime !== 'number') return;
  if (clock.ctx === ctx && clock.owner === owner && owner !== null) {
    if (anchor <= audioNow(ctx)) { clock.anchor = anchor; clock.bpm = bpm; clock.next = null; }
    else clock.next = { anchor, bpm };
    return;
  }
  clock.ctx = ctx;
  clock.owner = owner;
  clock.anchor = anchor;
  clock.bpm = bpm;
  clock.next = null;
}

// Stop following `owner` (or whatever is followed when omitted); the free-running clock carries on
// from the current phase.
export function release(owner = null) {
  if (!clock.ctx || (owner !== null && clock.owner !== owner)) return;
  const b = beatsNow();
  clock.freeAt = wall();
  clock.freeBeats = Number.isFinite(b) ? b : 0;
  clock.freeBpm = clock.bpm;
  clock.ctx = null;
  clock.owner = null;
  clock.next = null;
}

// → out { beats (continuous), beat (int), phase (0..1 in the beat), bar (int), barPhase (0..1), bpm,
//         live (true when following audio) }
export function read(out = {}) {
  const b = beatsNow();
  const beat = Math.floor(b);
  out.beats = b;
  out.beat = beat;
  out.phase = b - beat;
  out.bar = Math.floor(b / 4);
  out.barPhase = (b / 4) - out.bar;
  out.bpm = clock.ctx ? clock.bpm : clock.freeBpm;
  out.live = !!clock.ctx && clock.ctx.state === 'running';
  return out;
}
