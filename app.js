'use strict';
/* AI Music & 2D Dancing Avatar Studio — v1
   Pure static: HTML + CSS + vanilla JS, Tone.js from CDN. No backend, no build step. */

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

const state = { char: 'cyber', dance: 'groove', mood: 'lofi', bpm: 100, intensity: 100 };
const audio = { mode: 'synth', playing: false, player: null, offset: 0, startedAt: 0, ready: false };
let ctx, analyser, master, freq;
const inst = {};
let stepIdx = 0;

/* ---------- Mood presets (procedural music) ---------- */
const MOODS = {
  lofi: {
    label: 'Chill Lo-Fi', bpm: 82, swing: 0.3, cutoff: 1800, leadOsc: 'triangle', bassOsc: 'sine',
    kick:  [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hat:   [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,1],
    bass:  [1,0,0,0, 0,0,1,0, 0,0,0,1, 0,0,0,0],
    lead:  [0,0,1,0, 0,1,0,0, 1,0,0,0, 0,1,0,0], leadProb: 0.55, arp: false,
    prog: [[57,60,64,67],[53,57,60,64],[50,53,57,60],[52,56,59,62]],
    root: 69, scale: [0,3,5,7,10]
  },
  cyber: {
    label: 'Cyberpunk Bass', bpm: 128, swing: 0, cutoff: 4500, leadOsc: 'square', bassOsc: 'sawtooth',
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hat:   [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
    bass:  [1,0,1,1, 1,0,1,0, 1,0,1,1, 1,0,1,1],
    lead:  [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0], leadProb: 0.9, arp: true,
    prog: [[50,53,57],[46,50,53],[43,46,50],[45,49,52]],
    root: 62, scale: [0,2,3,5,7,8,10]
  },
  pop: {
    label: 'Upbeat Pop', bpm: 118, swing: 0.05, cutoff: 6000, leadOsc: 'triangle', bassOsc: 'triangle',
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,1],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hat:   [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
    bass:  [1,0,0,1, 0,0,1,0, 1,0,0,1, 0,0,1,0],
    lead:  [1,0,0,1, 0,1,0,0, 1,0,1,0, 0,1,0,0], leadProb: 0.7, arp: false,
    prog: [[48,52,55],[43,47,50],[45,48,52],[41,45,48]],
    root: 72, scale: [0,2,4,5,7,9,11]
  }
};

/* ---------- Audio graph: everything -> master -> AnalyserNode -> speakers ---------- */
async function ensureAudio() {
  if (audio.ready) return;
  if (typeof Tone === 'undefined') throw new Error('Tone.js failed to load (check your connection).');
  await Tone.start(); // unlocks AudioContext on mobile (must be inside a user gesture)
  ctx = Tone.getContext().rawContext;
  analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.55;
  freq = new Uint8Array(analyser.frequencyBinCount);
  master = new Tone.Gain(0.85);
  master.connect(analyser);
  analyser.connect(ctx.destination);
  buildInstruments();
  Tone.Transport.scheduleRepeat(step, '16n');
  Tone.Transport.bpm.value = state.bpm;
  applyMood();
  audio.ready = true;
}

function buildInstruments() {
  const lp = new Tone.Filter(2500, 'lowpass').connect(master);
  const delay = new Tone.FeedbackDelay('8n.', 0.3).connect(master);
  delay.wet.value = 0.25;
  inst.lp = lp;
  inst.kick = new Tone.MembraneSynth({ pitchDecay: 0.04, octaves: 6,
    envelope: { attack: 0.001, decay: 0.3, sustain: 0, release: 0.1 } }).connect(master);
  inst.snare = new Tone.NoiseSynth({ noise: { type: 'white' },
    envelope: { attack: 0.001, decay: 0.16, sustain: 0 } }).connect(master);
  inst.snare.volume.value = -9;
  const hatHp = new Tone.Filter(7000, 'highpass').connect(master);
  inst.hat = new Tone.NoiseSynth({ noise: { type: 'white' },
    envelope: { attack: 0.001, decay: 0.04, sustain: 0 } }).connect(hatHp);
  inst.hat.volume.value = -16;
  inst.bass = new Tone.MonoSynth({
    oscillator: { type: 'sawtooth' },
    envelope: { attack: 0.01, decay: 0.2, sustain: 0.5, release: 0.2 },
    filter: { Q: 2, type: 'lowpass', rolloff: -24 },
    filterEnvelope: { attack: 0.01, decay: 0.2, sustain: 0.3, release: 0.2, baseFrequency: 120, octaves: 3 }
  }).connect(master);
  inst.bass.volume.value = -6;
  inst.lead = new Tone.Synth({ oscillator: { type: 'triangle' },
    envelope: { attack: 0.01, decay: 0.2, sustain: 0.2, release: 0.4 } });
  inst.lead.volume.value = -12;
  inst.lead.connect(lp); inst.lead.connect(delay);
  inst.pad = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'sine' },
    envelope: { attack: 0.4, decay: 0.3, sustain: 0.6, release: 1.2 } }).connect(lp);
  inst.pad.volume.value = -20;
}

function applyMood() {
  if (!audio.ready) return;
  const m = MOODS[state.mood];
  inst.lead.oscillator.type = m.leadOsc;
  inst.bass.oscillator.type = m.bassOsc;
  inst.lp.frequency.rampTo(m.cutoff, 0.2);
  Tone.Transport.swing = m.swing;
  Tone.Transport.swingSubdivision = '16n';
}

function step(time) {
  const m = MOODS[state.mood];
  const s = stepIdx % 16, bar = Math.floor(stepIdx / 16) % 4, chord = m.prog[bar];
  const f = (n) => Tone.Frequency(n, 'midi').toFrequency();
  const fill = bar === 3 && s >= 12;
  if (m.kick[s]) inst.kick.triggerAttackRelease('C1', '8n', time);
  if (m.snare[s] || fill) inst.snare.triggerAttackRelease('16n', time, fill ? 0.5 : 0.9);
  if (m.hat[s]) inst.hat.triggerAttackRelease('32n', time, s % 4 === 2 ? 0.8 : 0.4);
  if (m.bass[s]) inst.bass.triggerAttackRelease(f(chord[0] - 12), '16n', time);
  if (s === 0) inst.pad.triggerAttackRelease(chord.map(f), '1m', time);
  if (m.lead[s] && Math.random() < m.leadProb) {
    let midi;
    if (m.arp) midi = chord[(s / 2) % chord.length | 0] + 24;
    else midi = m.root + m.scale[(Math.random() * m.scale.length) | 0] + (Math.random() < 0.25 ? 12 : 0);
    inst.lead.triggerAttackRelease(f(midi), '16n', time, 0.7);
  }
  stepIdx++;
}

/* ---------- Transport controls ---------- */
function play() {
  if (audio.mode === 'synth') {
    Tone.Transport.start();
  } else if (audio.player) {
    const dur = audio.player.buffer.duration || 1;
    audio.player.start(undefined, audio.offset % dur);
    audio.startedAt = Tone.now() - audio.offset;
  }
  audio.playing = true;
  $('playBtn').textContent = '⏸ Pause';
  setStatus(audio.mode === 'synth' ? 'Playing: ' + MOODS[state.mood].label : 'Playing your audio');
}

function pause() {
  if (audio.mode === 'synth') {
    Tone.Transport.pause();
  } else if (audio.player) {
    audio.offset = Tone.now() - audio.startedAt;
    audio.player.stop();
  }
  audio.playing = false;
  $('playBtn').textContent = '▶ Play';
  setStatus('Paused');
}

function stopAll() {
  if (audio.player && audio.player.state === 'started') audio.player.stop();
  Tone.Transport.pause();
  audio.playing = false;
}

async function loadBlobAsSource(blob, label) {
  await ensureAudio();
  stopAll();
  if (audio.player) audio.player.dispose();
  const url = URL.createObjectURL(blob);
  audio.player = new Tone.Player({ url, loop: true });
  await Tone.loaded();
  audio.player.connect(master);
  audio.mode = 'file';
  audio.offset = 0;
  play();
  setStatus('Playing: ' + label);
}

function useSynth() {
  if (!audio.ready) return;
  stopAll();
  audio.mode = 'synth';
  play();
}

function setStatus(t) { $('status').textContent = t; }

/* ---------- Real-time analysis: Bass / Mid / Treble + beat onset ---------- */
const band = { bass: 0, mid: 0, treble: 0, bassPulse: 0, treblePulse: 0, beatCount: 0, beat: false };
const bassHist = [], trebHist = [];
let lastBeat = 0, lastTreb = 0;

function bandAvg(loHz, hiHz) {
  const n = analyser.frequencyBinCount, nyq = ctx.sampleRate / 2;
  const a = clamp(Math.floor(loHz / nyq * n), 0, n - 1);
  const b = clamp(Math.ceil(hiHz / nyq * n), a, n - 1);
  let sum = 0;
  for (let i = a; i <= b; i++) sum += freq[i];
  return sum / ((b - a + 1) * 255);
}

function mean(arr) { return arr.length ? arr.reduce((x, y) => x + y, 0) / arr.length : 0; }
function smooth(cur, raw) { return raw > cur ? lerp(cur, raw, 0.65) : lerp(cur, raw, 0.14); }

function analyse(nowMs, dt) {
  band.beat = false;
  const decay = Math.pow(0.88, dt * 60);
  band.bassPulse *= decay;
  band.treblePulse *= decay;

  if (!analyser || !audio.playing) {
    // idle: let everything ease to a calm baseline
    band.bass = lerp(band.bass, 0.05, 0.08);
    band.mid = lerp(band.mid, 0.05, 0.08);
    band.treble = lerp(band.treble, 0.02, 0.08);
    return;
  }

  analyser.getByteFrequencyData(freq);
  const bRaw = bandAvg(20, 150), mRaw = bandAvg(150, 2000), tRaw = bandAvg(2000, 8000);
  band.bass = smooth(band.bass, bRaw);
  band.mid = smooth(band.mid, mRaw);
  band.treble = smooth(band.treble, tRaw);

  // beat-onset: bass energy jumps above its recent average
  const bAvg = mean(bassHist);
  if (bRaw > 0.28 && bRaw - bAvg > 0.06 && bRaw > bAvg * 1.18 && nowMs - lastBeat > 220) {
    lastBeat = nowMs;
    band.beat = true;
    band.bassPulse = 1;
    band.beatCount++;
  }
  bassHist.push(bRaw); if (bassHist.length > 43) bassHist.shift();

  // treble spike
  const tAvg = mean(trebHist);
  if (tRaw > 0.06 && tRaw - tAvg > 0.035 && nowMs - lastTreb > 110) {
    lastTreb = nowMs;
    band.treblePulse = 1;
  }
  trebHist.push(tRaw); if (trebHist.length > 43) trebHist.shift();
}

/* ---------- Dancer rig + pose logic ---------- */
const cv = $('stage'), g = cv.getContext('2d');
const W = 900, H = 560, GROUND = 500, CX = 450;
const RIG = { thigh: 90, shin: 88, torso: 110, neck: 12, headR: 32, upper: 68, fore: 62 };
const particles = [];
let beatPhase = 0, robotIdx = -1;
const robotCur = { aL: 0.4, eL: 0.4, aR: 0.4, eR: 0.4 };
const ROBOT_POSES = [
  [1.57, 1.57, 1.57, 1.57], [0.8, 0.0, 2.4, 1.2], [2.4, 1.2, 0.8, 0.0],
  [3.0, 0.0, 3.0, 0.0], [1.57, 0.0, 1.57, 0.0], [0.4, 1.57, 0.4, 1.57]
];
const snap = (v, stepRad) => Math.round(v / stepRad) * stepRad;

function computePose(dt) {
  const k = state.intensity / 100;
  beatPhase += dt * state.bpm / 60;
  const o = Math.sin(beatPhase * Math.PI * 2), o2 = Math.sin(beatPhase * Math.PI);
  const b = band.bass, m = band.mid, bp = band.bassPulse, tp = band.treblePulse;
  const idle = audio.playing ? 1 : 0.35;
  const P = { kneeL: 0, kneeR: 0, spread: 0.12, lift: 0, sx: 1, sy: 1, lean: 0, hipX: 0,
    headTilt: 0, aL: 0.4, eL: 0.4, aR: 0.4, eR: 0.4, flick: 0 };

  if (state.dance === 'groove') {
    const kn = (0.12 + b * 0.5 + bp * 0.35) * k * idle;
    P.kneeL = kn * (1 + 0.35 * o); P.kneeR = kn * (1 - 0.35 * o);
    P.lean = o2 * 0.35 * (0.2 + m) * k * Math.sign(o || 1);
    P.hipX = o * 14 * k * idle;
    const w = 0.35 + m * 1.7 * k;
    P.aL = 0.5 + w * (0.5 + 0.5 * o); P.aR = 0.5 + w * (0.5 - 0.5 * o);
    P.eL = 0.3 + m * 0.9 * (0.5 + 0.5 * Math.cos(beatPhase * 6.28));
    P.eR = 0.3 + m * 0.9 * (0.5 - 0.5 * Math.cos(beatPhase * 6.28));
    P.sy = 1 - 0.07 * bp * k; P.sx = 1 + 0.05 * bp * k;
  } else if (state.dance === 'robot') {
    if (band.beatCount !== robotIdx) robotIdx = band.beatCount;
    const idx = audio.playing ? robotIdx % ROBOT_POSES.length : Math.floor(beatPhase / 2) % ROBOT_POSES.length;
    const tg = ROBOT_POSES[idx];
    const e = Math.min(1, dt * 20);
    robotCur.aL = lerp(robotCur.aL, tg[0], e); robotCur.eL = lerp(robotCur.eL, tg[1], e);
    robotCur.aR = lerp(robotCur.aR, tg[2], e); robotCur.eR = lerp(robotCur.eR, tg[3], e);
    const q = Math.PI / 4;
    P.aL = snap(robotCur.aL, q); P.eL = snap(robotCur.eL, q);
    P.aR = snap(robotCur.aR, q); P.eR = snap(robotCur.eR, q);
    P.kneeL = P.kneeR = snap((bp * 0.5 + b * 0.2) * k, 0.2);
    P.lean = snap(m * 0.4 * Math.sign(o || 1) * k, 0.1);
    P.sy = 1 - 0.04 * bp * k;
  } else { // jump
    P.lift = 95 * k * Math.pow(bp, 1.4) * (audio.playing ? 1 : 0.2);
    const air = clamp(P.lift / 60, 0, 1);
    const kn = 0.2 * b + air * 0.9 + (1 - air) * (1 - bp) * 0.25 * b * 2;
    P.kneeL = P.kneeR = kn * k; P.spread = 0.12 + air * 0.25;
    const up = 1.3 + m * 1.7 * k;
    P.aL = P.aR = clamp(up + air * 0.4, 0, 3.1);
    P.eL = P.eR = 0.3 + 0.5 * Math.sin(beatPhase * 12) * m;
    P.sy = 1 + 0.1 * air - 0.08 * (1 - bp) * b * k; P.sx = 2 - P.sy;
    P.hipX = o * 8 * k;
  }
  P.headTilt = P.lean * 0.6 + tp * 0.32 * (o >= 0 ? 1 : -1) * k;
  P.flick = tp * 0.6 * Math.sin(performance.now() / 18);
  return P;
}

/* ---------- Particles ---------- */
function spawn(x, y, vx, vy, life, hue, size) { particles.push({ x, y, vx, vy, life, max: life, hue, size }); }
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt; if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.vy += 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  }
  if (particles.length > 400) particles.splice(0, particles.length - 400);
}
function drawParticles() {
  for (const p of particles) {
    g.globalAlpha = clamp(p.life / p.max, 0, 1);
    g.fillStyle = 'hsl(' + p.hue + ',95%,65%)';
    g.beginPath(); g.arc(p.x, p.y, p.size, 0, 6.283); g.fill();
  }
  g.globalAlpha = 1;
}
function treblePuff(hue) {
  if (band.treblePulse < 0.95) return;
  for (let i = 0; i < 10; i++) {
    spawn(40 + Math.random() * (W - 80), GROUND + 10, (Math.random() - 0.5) * 80,
      -(220 + Math.random() * 260), 0.9 + Math.random() * 0.6, hue + Math.random() * 60, 2 + Math.random() * 3);
  }
}

/* ---------- Character themes ---------- */
function rr(x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function seg(len, w, color) {
  g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, len); g.stroke();
}
const blinking = () => (performance.now() % 3200) < 130;

const THEMES = {
  cyber: {
    hue: 185, glow: true, legW: 16, armW: 13,
    limb(len, w) { seg(len, w, '#00e5ff'); },
    foot(s) { g.fillStyle = '#ff2bd6'; rr(-14 + s * 8, -2, 28, 12, 6); g.fill(); },
    hand() { g.fillStyle = '#ff2bd6'; g.beginPath(); g.arc(0, 4, 9, 0, 6.283); g.fill(); },
    torso(L) {
      g.fillStyle = '#0f2237'; g.strokeStyle = '#00e5ff'; g.lineWidth = 3;
      rr(-28, -L, 56, L, 14); g.fill(); g.stroke();
      g.fillStyle = '#ff2bd6'; g.beginPath(); g.arc(0, -L * 0.6, 8 + band.bassPulse * 7, 0, 6.283); g.fill();
    },
    head(H) {
      const cy = -H - 2;
      seg(-H + 20, 6, '#00e5ff');
      g.fillStyle = '#0d1b2a'; g.strokeStyle = '#00e5ff'; g.lineWidth = 3;
      rr(-32, cy - 26, 64, 52, 14); g.fill(); g.stroke();
      g.fillStyle = '#02060c'; rr(-26, cy - 14, 52, 24, 8); g.fill();
      g.strokeStyle = '#ff2bd6'; g.fillStyle = '#ff2bd6'; g.lineWidth = 4;
      const happy = band.treblePulse > 0.5 || band.bassPulse > 0.75;
      [-12, 12].forEach((x) => {
        if (happy) { g.beginPath(); g.arc(x, cy - 1, 6, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
        else { const h = 4 + band.bass * 10; rr(x - 6, cy - 2 - h / 2, 12, h, 3); g.fill(); }
      });
      g.strokeStyle = '#00e5ff'; g.lineWidth = 3; g.beginPath();
      const mw = 8 + band.bass * 10, my = cy + 18;
      g.moveTo(-mw, my); g.quadraticCurveTo(0, my + 2 + band.mid * 12, mw, my); g.stroke();
      g.strokeStyle = '#00e5ff'; g.beginPath(); g.moveTo(0, cy - 26); g.lineTo(0, cy - 40); g.stroke();
      g.fillStyle = '#ff2bd6'; g.beginPath(); g.arc(0, cy - 44, 4 + band.treble * 12, 0, 6.283); g.fill();
    }
  },
  boombox: {
    hue: 340, glow: false, legW: 17, armW: 12,
    limb(len, w) { seg(len, w, w > 14 ? '#3a6ea5' : '#f4c28b'); },
    foot(s) {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(s * 8, 5, 17, 9, 0, 0, 6.283); g.fill();
      g.fillStyle = '#e63946'; g.fillRect(s * 8 - 12, 4, 24, 3);
    },
    hand() { g.fillStyle = '#f4c28b'; g.beginPath(); g.arc(0, 4, 8, 0, 6.283); g.fill(); },
    torso(L) {
      g.fillStyle = '#ff4f81'; rr(-28, -L, 56, L, 12); g.fill();
      const y = -L * 0.78, sc = 1 + band.bassPulse * 0.28;
      g.fillStyle = '#222'; g.strokeStyle = '#ffd166'; g.lineWidth = 3;
      rr(-34, y, 68, 38, 6); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-18, y); g.lineTo(-18, y - 8); g.lineTo(18, y - 8); g.lineTo(18, y); g.stroke();
      [-18, 18].forEach((x) => {
        g.fillStyle = '#444'; g.beginPath(); g.arc(x, y + 19, 12 * sc, 0, 6.283); g.fill(); g.stroke();
        g.fillStyle = '#ffd166'; g.beginPath(); g.arc(x, y + 19, 4 * sc, 0, 6.283); g.fill();
      });
    },
    head(H) {
      const cy = -H - 2;
      seg(-H + 24, 9, '#f4c28b');
      g.fillStyle = '#f4c28b'; g.beginPath(); g.arc(0, cy, 32, 0, 6.283); g.fill();
      g.fillStyle = '#3b2a20'; g.beginPath(); g.arc(0, cy, 33, Math.PI, 6.283); g.fill();
      g.strokeStyle = '#ffd166'; g.lineWidth = 5; g.beginPath(); g.moveTo(-32, cy - 6); g.lineTo(32, cy - 6); g.stroke();
      g.fillStyle = '#222'; g.strokeStyle = '#222'; g.lineWidth = 3;
      [-11, 11].forEach((x) => {
        if (blinking() || band.treblePulse > 0.6) { g.beginPath(); g.moveTo(x - 5, cy + 4); g.lineTo(x + 5, cy + 4); g.stroke(); }
        else { g.beginPath(); g.arc(x, cy + 4, 3.5, 0, 6.283); g.fill(); }
      });
      g.fillStyle = '#7a1f2b'; g.beginPath(); g.ellipse(0, cy + 18, 8, 2 + band.bass * 10, 0, 0, 6.283); g.fill();
      g.fillStyle = 'rgba(255,79,129,.45)';
      [-20, 20].forEach((x) => { g.beginPath(); g.arc(x, cy + 13, 5, 0, 6.283); g.fill(); });
    }
  },
  ink: {
    hue: 210, glow: false, legW: 7, armW: 6,
    limb(len, w) { seg(len, w, '#f2f2f2'); },
    foot(s) { seg(0.1, 1, '#f2f2f2'); g.strokeStyle = '#f2f2f2'; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, 2); g.lineTo(s * 18, 2); g.stroke(); },
    hand() { g.strokeStyle = '#f2f2f2'; g.lineWidth = 3; g.beginPath(); g.arc(0, 5, 6, 0, 6.283); g.stroke(); },
    torso(L) {
      g.strokeStyle = '#f2f2f2'; g.lineWidth = 9; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(10 * Math.sin(beatPhase * 6.28), -L / 2, 0, -L); g.stroke();
    },
    head(H) {
      const cy = -H - 2;
      g.strokeStyle = '#f2f2f2'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -H + 30); g.stroke();
      g.beginPath(); g.arc(0, cy, 32, 0, 6.283); g.stroke();
      g.fillStyle = '#f2f2f2';
      [-11, 11].forEach((x) => { g.beginPath(); g.arc(x, cy - 3, band.treblePulse > 0.5 ? 5 : 3, 0, 6.283); g.fill(); });
      g.lineWidth = 3; g.beginPath(); g.arc(0, cy + 6, 8 + band.bass * 8, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    }
  }
};

/* ---------- Dancer rendering ---------- */
const hands = [null, null];

function drawDancer(P, th) {
  const R = RIG;
  const extL = R.thigh * Math.cos(P.spread + P.kneeL) + R.shin * Math.cos(P.spread - P.kneeL);
  const extR = R.thigh * Math.cos(P.spread + P.kneeR) + R.shin * Math.cos(P.spread - P.kneeR);
  const hipY = GROUND - Math.max(extL, extR) - P.lift;
  const hx = CX + P.hipX;
  g.save();
  g.translate(CX, GROUND); g.scale(P.sx, P.sy); g.translate(-CX, -GROUND); // squash & stretch
  g.lineJoin = 'round';
  if (th.glow) { g.shadowColor = '#00e5ff'; g.shadowBlur = 12 + band.bass * 18; }

  [-1, 1].forEach((s) => { // legs
    const kn = s < 0 ? P.kneeL : P.kneeR;
    g.save(); g.translate(hx + s * 16, hipY);
    g.rotate(-s * (P.spread + kn)); th.limb(R.thigh, th.legW);
    g.translate(0, R.thigh); g.rotate(s * 2 * kn); th.limb(R.shin, th.legW * 0.9);
    g.translate(0, R.shin); th.foot(s);
    g.restore();
  });

  g.save(); g.translate(hx, hipY); g.rotate(P.lean); // torso, arms, head
  th.torso(R.torso);
  [-1, 1].forEach((s) => {
    const a = s < 0 ? P.aL : P.aR, e = s < 0 ? P.eL : P.eR;
    g.save(); g.translate(s * 34, -R.torso + 16);
    g.rotate(-s * a); th.limb(R.upper, th.armW);
    g.translate(0, R.upper); g.rotate(-s * e); th.limb(R.fore, th.armW * 0.9);
    g.translate(0, R.fore); g.rotate(-s * P.flick); th.hand(s);
    const m = g.getTransform(); hands[s < 0 ? 0 : 1] = { x: m.e, y: m.f + 4 };
    g.restore();
  });
  g.translate(0, -R.torso); g.rotate(P.headTilt);
  th.head(R.neck + R.headR);
  g.restore();
  g.restore();
}

function drawSpectrum(th, t) {
  const N = 72, bw = W / N, n = analyser ? analyser.frequencyBinCount : 0;
  for (let i = 0; i < N; i++) {
    let v;
    if (analyser && audio.playing) v = freq[Math.floor(Math.pow(i / N, 2) * n * 0.55) + 1] / 255;
    else v = 0.06 + 0.04 * Math.sin(t * 2 + i * 0.4);
    const h = v * H * 0.62;
    g.fillStyle = 'hsla(' + (th.hue + i * 2.2) + ',90%,60%,0.33)';
    g.fillRect(i * bw + 1, H - h, bw - 2, h);
  }
}

function render(dt, t) {
  const th = THEMES[state.char];
  const P = computePose(dt);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b0b1a'); bg.addColorStop(1, '#17112e');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  drawSpectrum(th, t);
  if (band.bassPulse > 0.05) { g.fillStyle = 'hsla(' + th.hue + ',90%,60%,' + band.bassPulse * 0.1 + ')'; g.fillRect(0, 0, W, H); }
  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, GROUND + 4, W, 2);
  drawDancer(P, th);
  if (band.treblePulse > 0.92) { // hand flick sparks
    hands.forEach((h) => { if (h) for (let i = 0; i < 3; i++)
      spawn(h.x, h.y, (Math.random() - 0.5) * 240, -Math.random() * 200, 0.6, th.hue + Math.random() * 50, 2 + Math.random() * 2); });
  }
  treblePuff(th.hue);
  updateParticles(dt);
  drawParticles();
}

let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  analyse(now, dt);
  render(dt, now / 1000);
  $('mBass').style.width = clamp(band.bass * 100, 0, 100) + '%';
  $('mMid').style.width = clamp(band.mid * 100, 0, 100) + '%';
  $('mTreble').style.width = clamp(band.treble * 100, 0, 100) + '%';
  requestAnimationFrame(frame);
}

/* ---------- Settings, presets (localStorage), share links ---------- */
const PRESET_KEY = 'aidance.presets.v1';
const HF_KEY = 'aidance.hftoken';
const HF_URL = 'https://api-inference.huggingface.co/models/facebook/musicgen-small';
const VALID = { char: Object.keys(THEMES), dance: ['groove', 'robot', 'jump'], mood: Object.keys(MOODS) };

function syncControls() {
  $('char').value = state.char; $('dance').value = state.dance; $('mood').value = state.mood;
  $('bpm').value = state.bpm; $('bpmVal').textContent = state.bpm;
  $('intensity').value = state.intensity; $('intVal').textContent = state.intensity;
}

function applySettings(s) {
  if (VALID.char.includes(s.char)) state.char = s.char;
  if (VALID.dance.includes(s.dance)) state.dance = s.dance;
  if (VALID.mood.includes(s.mood)) state.mood = s.mood;
  if (s.bpm != null && !isNaN(+s.bpm)) state.bpm = clamp(Math.round(+s.bpm), 80, 160);
  if (s.intensity != null && !isNaN(+s.intensity)) state.intensity = clamp(Math.round(+s.intensity), 20, 200);
  syncControls();
  if (audio.ready) { Tone.Transport.bpm.value = state.bpm; applyMood(); }
}

function readUrl() {
  const p = new URLSearchParams(location.search), s = {};
  if (p.has('char')) s.char = p.get('char');
  if (p.has('dance')) s.dance = p.get('dance');
  if (p.has('mood')) s.mood = p.get('mood');
  if (p.has('bpm')) s.bpm = p.get('bpm');
  if (p.has('int')) s.intensity = p.get('int');
  applySettings(s);
}

function shareUrl() {
  const p = new URLSearchParams({ char: state.char, dance: state.dance, mood: state.mood, bpm: state.bpm, int: state.intensity });
  return location.href.split(/[?#]/)[0] + '?' + p.toString();
}

function loadPresets() { try { return JSON.parse(localStorage.getItem(PRESET_KEY)) || []; } catch (e) { return []; } }
function storePresets(list) { try { localStorage.setItem(PRESET_KEY, JSON.stringify(list)); } catch (e) { setStatus('Could not save (storage blocked)'); } }

function renderPresets() {
  const ul = $('presetList'), list = loadPresets();
  ul.innerHTML = '';
  if (!list.length) { const li = document.createElement('li'); li.textContent = 'No presets yet.'; ul.appendChild(li); return; }
  list.forEach((p, i) => {
    const li = document.createElement('li'), name = document.createElement('span');
    name.textContent = p.name;
    name.title = p.char + ' · ' + p.dance + ' · ' + p.mood + ' · ' + p.bpm + ' BPM';
    li.appendChild(name);
    [['Load', () => applySettings(p)],
     ['Rename', () => { const n = prompt('New name', p.name); if (n && n.trim()) { list[i].name = n.trim(); storePresets(list); renderPresets(); } }],
     ['✕', () => { list.splice(i, 1); storePresets(list); renderPresets(); }]
    ].forEach(([label, fn]) => { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; li.appendChild(b); });
    ul.appendChild(li);
  });
}

function savePreset() {
  const list = loadPresets();
  const name = $('presetName').value.trim() || 'Preset ' + (list.length + 1);
  list.push({ name, char: state.char, dance: state.dance, mood: state.mood, bpm: state.bpm, intensity: state.intensity });
  storePresets(list); $('presetName').value = ''; renderPresets();
}

async function copyShare() {
  const url = shareUrl();
  try { await navigator.clipboard.writeText(url); setStatus('Share link copied!'); }
  catch (e) { prompt('Copy this link:', url); }
}

/* ---------- Optional Hugging Face prompt-to-music (BYOK) ---------- */
const hfMsg = (t) => { $('hfMsg').textContent = t; };
async function generateHF() {
  const token = $('hfToken').value.trim(), prompt = $('hfPrompt').value.trim();
  if (!token || !prompt) { hfMsg('Please enter both a token and a prompt.'); return; }
  try {
    if ($('hfRemember').checked) localStorage.setItem(HF_KEY, token); else localStorage.removeItem(HF_KEY);
  } catch (e) { /* ignore */ }
  $('hfGen').disabled = true;
  hfMsg('Generating… the first call can take up to a minute while the model warms up.');
  try {
    await ensureAudio();
    const res = await fetch(HF_URL, { method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ inputs: prompt }) });
    if (!res.ok) {
      let detail = '';
      try { const j = await res.json(); detail = j.error || ''; if (j.estimated_time) detail += ' (model loading, retry in ~' + Math.ceil(j.estimated_time) + 's)'; } catch (e) { /* not JSON */ }
      throw new Error('Hugging Face ' + res.status + (detail ? ': ' + detail : ''));
    }
    await loadBlobAsSource(await res.blob(), 'AI: ' + prompt.slice(0, 40));
    hfMsg('Done — playing your generated audio.');
  } catch (e) { hfMsg('Error: ' + e.message); }
  finally { $('hfGen').disabled = false; }
}

/* ---------- Wiring ---------- */
$('playBtn').addEventListener('click', async () => {
  try { await ensureAudio(); } catch (e) { setStatus(e.message); return; }
  if (audio.playing) pause(); else play();
});
$('synthBtn').addEventListener('click', async () => {
  try { await ensureAudio(); } catch (e) { setStatus(e.message); return; }
  useSynth();
});
$('fileInput').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try { await loadBlobAsSource(f, f.name); } catch (err) { setStatus('Could not play that file: ' + err.message); }
  e.target.value = '';
});
$('mood').addEventListener('change', (e) => applySettings({ mood: e.target.value, bpm: MOODS[e.target.value].bpm }));
$('char').addEventListener('change', (e) => applySettings({ char: e.target.value }));
$('dance').addEventListener('change', (e) => applySettings({ dance: e.target.value }));
$('bpm').addEventListener('input', (e) => applySettings({ bpm: e.target.value }));
$('intensity').addEventListener('input', (e) => applySettings({ intensity: e.target.value }));
$('shareBtn').addEventListener('click', copyShare);
$('saveBtn').addEventListener('click', savePreset);
$('hfGen').addEventListener('click', generateHF);

// Mobile browsers need a user gesture to unlock audio; do it on the very first touch/click.
const unlock = () => { if (typeof Tone !== 'undefined') Tone.start().catch(() => {}); };
document.addEventListener('pointerdown', unlock, { once: true });
document.addEventListener('touchend', unlock, { once: true });

/* ---------- Boot ---------- */
(function init() {
  applySettings({ bpm: MOODS[state.mood].bpm });
  readUrl();
  renderPresets();
  try { const t = localStorage.getItem(HF_KEY); if (t) { $('hfToken').value = t; $('hfRemember').checked = true; } } catch (e) { /* ignore */ }
  if (typeof Tone === 'undefined') setStatus('Tone.js could not load — check your connection.');
  requestAnimationFrame(frame);
})();
