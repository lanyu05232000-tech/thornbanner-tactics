// Thornbanner — synthesized WebAudio: sword clashes, bowstrings, ember
// bursts, healing chimes and a quiet plucked-string battle loop. No files.

let ctx = null;
let muted = false;
let musicTimer = null;
let step = 0;

export function setMuted(m) { muted = m; if (m) stopMusic(); }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, freq = 1200, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const filter = c.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(c.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.06); },
  move() { noise(0.12, 0.04, 500); tone(220, 0.1, 'triangle', 0.03, 180); },
  sword() { noise(0.16, 0.14, 2600); tone(1180, 0.18, 'square', 0.03, 420); },
  bow() { tone(900, 0.14, 'sawtooth', 0.04, 240); noise(0.08, 0.05, 1800, 0.02); },
  magic() { tone(520, 0.3, 'sine', 0.1, 1180); noise(0.28, 0.08, 900); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.32, 'sine', 0.07, null, i * 0.09)); },
  hurt() { tone(160, 0.16, 'square', 0.07, 90); },
  miss() { noise(0.14, 0.06, 3200); },
  crit() { noise(0.25, 0.18, 2000); tone(1560, 0.3, 'square', 0.05, 520); tone(78, 0.35, 'sine', 0.16, 45); },
  death() { tone(330, 0.5, 'triangle', 0.1, 82); noise(0.4, 0.06, 400); },
  levelup() { [440, 554, 659, 880].forEach((f, i) => tone(f, 0.28, 'triangle', 0.08, null, i * 0.1)); },
  turn() { tone(392, 0.16, 'triangle', 0.07); tone(587, 0.22, 'triangle', 0.07, null, 0.12); },
  enemyTurn() { tone(233, 0.2, 'triangle', 0.08); tone(175, 0.28, 'triangle', 0.08, null, 0.14); },
  victory() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.09, null, i * 0.16)); },
  defeat() { [392, 370, 349, 262].forEach((f, i) => tone(f, 0.5, 'triangle', 0.09, null, i * 0.24)); },
  coin() { tone(1318, 0.1, 'square', 0.04); tone(1760, 0.18, 'square', 0.04, null, 0.07); },
  error() { tone(196, 0.14, 'square', 0.05); },
};

// A slow dorian pluck loop; quiet enough to think over.
const SCALE = [220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3];
const PATTERN = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 3, 2];
export function startMusic() {
  if (muted || musicTimer) return;
  const tick = () => {
    if (muted) return;
    const f = SCALE[PATTERN[step % PATTERN.length]];
    tone(f, 0.55, 'triangle', 0.028);
    if (step % 8 === 0) tone(f / 2, 1.6, 'sine', 0.035);
    step++;
  };
  tick();
  musicTimer = setInterval(tick, 460);
}
export function stopMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}
