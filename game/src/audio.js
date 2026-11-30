// Wildwood Survival — tiny synthesized sounds (WebAudio oscillators, no
// audio files, no network). Silent until the first user gesture creates the
// audio context, so headless screenshot runs stay quiet.
let ctx = null;

function audio() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = audio();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function blip(freq, dur, type, vol, slideTo) {
  const c = audio();
  if (!c) return;
  try {
    // One short oscillator burst with a fast decay: a blip, not a drone.
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

export const sfx = {
  chop() { blip(190, 0.09, 'square', 0.08, 90); },
  pickup() { blip(660, 0.1, 'sine', 0.09, 990); },
  craft() { blip(330, 0.12, 'triangle', 0.1, 520); blip(520, 0.14, 'triangle', 0.07, 780); },
  eat() { blip(420, 0.1, 'sine', 0.09, 300); },
  hurt() { blip(140, 0.22, 'sawtooth', 0.12, 60); },
  wolfHit() { blip(240, 0.08, 'square', 0.1, 120); },
  howl() { blip(520, 0.9, 'sine', 0.05, 760); },
  day() { blip(523, 0.16, 'sine', 0.08); blip(784, 0.22, 'sine', 0.07); },
};
