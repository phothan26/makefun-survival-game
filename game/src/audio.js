// CINDERREACH audio: every sound is a tiny WebAudio synth blip written
// here — no audio files, no network. Created lazily on the first user
// gesture, so the browser's autoplay rules are respected.
export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    drone: null,
  };
  return audio;
}

function ensure(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return audio.ctx;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new AC();
  } catch {
    audio.ctx = null;
  }
  return audio.ctx;
}

// A soft ambient drone: two low detuned sines under a slow tremolo.
export function startDrone(audio) {
  const ctx = ensure(audio);
  if (!ctx || audio.drone) return;
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  const o1 = ctx.createOscillator();
  o1.type = 'sine';
  o1.frequency.value = 55;
  const o2 = ctx.createOscillator();
  o2.type = 'sine';
  o2.frequency.value = 55.7;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.015;
  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);
  o1.connect(gain);
  o2.connect(gain);
  gain.connect(ctx.destination);
  o1.start();
  o2.start();
  lfo.start();
  audio.drone = { o1, o2, lfo, gain };
}

function blip(audio, freq, dur, type, vol, slideTo) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

// Two-note chime when a pickup pops.
export function playChime(audio) {
  blip(audio, 660, 0.12, 'sine', 0.12);
  setTimeout(() => blip(audio, 990, 0.16, 'sine', 0.1), 70);
}

// Low thud when the club lands on a wraith.
export function playThud(audio) {
  blip(audio, 120, 0.14, 'square', 0.14, 55);
}

// Short munch when eating.
export function playMunch(audio) {
  blip(audio, 300, 0.07, 'triangle', 0.12, 180);
  setTimeout(() => blip(audio, 260, 0.07, 'triangle', 0.1, 160), 90);
}

// Whoosh of a club swing.
export function playSwing(audio) {
  blip(audio, 500, 0.12, 'sawtooth', 0.05, 140);
}

// Splash when the bobber dips and a fish is caught.
export function playSplash(audio) {
  blip(audio, 800, 0.18, 'sine', 0.1, 240);
}

// A low warning drone note when a wraith spawns.
export function playWraithMoan(audio) {
  blip(audio, 90, 0.9, 'sawtooth', 0.06, 70);
}
