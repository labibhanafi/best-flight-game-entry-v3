// Procedural sound — no audio assets, everything is synthesised with
// WebAudio: a low engine hum that follows the throttle, a chime for rings,
// a camera click for survey photos and a soft thud for touchdown.
// All calls are safe before any user gesture (the context stays suspended
// until the first key or click, and failures are swallowed).
let ctx = null;
let engineOsc = null;
let engineGain = null;
let engineFilter = null;

function ensureCtx() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 62;
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function unlockSound() {
  ensureCtx();
}

export function updateEngineSound(throttle, speed) {
  if (!ctx || ctx.state !== 'running' || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(52 + throttle * 55 + speed * 0.12, t, 0.08);
  engineGain.gain.setTargetAtTime(0.018 + throttle * 0.035, t, 0.1);
  engineFilter.frequency.setTargetAtTime(260 + throttle * 500, t, 0.1);
}

function blip(freq, dur, type, vol, when = 0) {
  const c = ensureCtx();
  if (!c || c.state !== 'running') return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, c.currentTime + when);
    g.gain.linearRampToValueAtTime(vol, c.currentTime + when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + when + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(c.currentTime + when);
    o.stop(c.currentTime + when + dur + 0.05);
  } catch {
    // Sound must never break the game.
  }
}

export function playRing() {
  blip(880, 0.35, 'sine', 0.12);
  blip(1318, 0.4, 'sine', 0.08, 0.07);
}

export function playPhoto() {
  blip(1568, 0.12, 'square', 0.05);
  blip(2093, 0.18, 'square', 0.04, 0.06);
}

export function playTouchdown(soft) {
  blip(soft ? 180 : 110, 0.3, 'sine', soft ? 0.1 : 0.16);
}

export function playCrash() {
  blip(70, 0.7, 'sawtooth', 0.14);
  blip(48, 0.9, 'sine', 0.16, 0.05);
}

export function playWin() {
  blip(523, 0.25, 'sine', 0.1);
  blip(659, 0.25, 'sine', 0.1, 0.12);
  blip(784, 0.4, 'sine', 0.12, 0.24);
}
