// Tiny WebAudio sounds, no files: a kick thump, the referee's whistle, and a goal cheer
// (a rising whistle plus crowd noise). Everything is synthesized at play time, so the game
// loads nothing from the network. Safe to call before any user gesture: the context is
// created lazily and stays silent until the browser allows sound.

let context = null;

function audio() {
  if (context) return context;
  try {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  } catch {
    return null;
  }
  return context;
}

export function unlockAudio() {
  const ctx = audio();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone(freq, seconds, type, gainValue, when = 0) {
  const ctx = audio();
  if (!ctx) return;
  const start = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

function noise(seconds, gainValue, when = 0, lowpass = 1200) {
  const ctx = audio();
  if (!ctx) return;
  const start = ctx.currentTime + when;
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(start);
  source.stop(start + seconds + 0.05);
}

/** A short low thump when the ball is kicked. */
export function playKick() {
  tone(140, 0.12, 'sine', 0.5);
  noise(0.06, 0.25, 0, 900);
}

/** One short whistle blast (kickoff), or a long triple blast (full time). */
export function playWhistle(long = false) {
  const blasts = long ? [0, 0.35, 0.7] : [0];
  for (const at of blasts) {
    tone(2350, 0.28, 'square', 0.12, at);
    tone(2480, 0.28, 'square', 0.08, at);
  }
}

/** Goal: rising notes over a swell of crowd noise. */
export function playGoal() {
  tone(523, 0.16, 'triangle', 0.3, 0);
  tone(659, 0.16, 'triangle', 0.3, 0.14);
  tone(784, 0.3, 'triangle', 0.35, 0.28);
  noise(1.4, 0.22, 0, 2400);
  playWhistle(false);
}
