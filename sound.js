// Christmas sounds: Santa's voice (ready-made clips in voice/), sleigh bells, short carols and cartoon effects.
// The voice was made with Kokoro, an open speech model; the rest is generated in the browser. No text is sent anywhere.
// Browsers only allow sound after the visitor has clicked or typed something, so nothing plays before that.
const KEY = 'ssSound', root = document.documentElement;
let ctx = null, out = null, mouth = null, talking = null;

export const soundOn = () => root.dataset.sound !== 'off';

export function setSound(on) {
  root.dataset.sound = on ? 'on' : 'off'; // the garland's chimes read this too
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {}
  if (!on) {
    if (ctx) { ctx.close(); ctx = out = mouth = talking = null; } // also cuts off anything already playing
  } else unlock();
}
try { root.dataset.sound = localStorage.getItem(KEY) === 'off' ? 'off' : 'on'; } catch { root.dataset.sound = 'on'; }

function unlock() {
  if (!soundOn()) return;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC(); out = master(ctx);
    mouth = ctx.createAnalyser(); mouth.fftSize = 1024; mouth.connect(out); // Santa's voice runs through here, so his lips can follow it
  }
  if (ctx.state === 'suspended') ctx.resume();
}
addEventListener('pointerup', unlock);
addEventListener('keydown', unlock);

const ready = () => soundOn() && ctx && ctx.state === 'running';

export function master(c) {
  const comp = c.createDynamicsCompressor(), g = c.createGain();
  comp.threshold.value = -16; comp.ratio.value = 5; g.gain.value = 0.7;
  g.connect(comp); comp.connect(c.destination);
  return g;
}

function tone(c, o, f, t, dur, vol, type = 'sine') {
  const osc = c.createOscillator(), g = c.createGain();
  osc.type = type; osc.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(o); osc.start(t); osc.stop(t + dur + 0.02);
}
function noise(c, o, t, dur, vol, freq, q) {
  const n = Math.ceil(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(o); s.start(t);
}

// each sound takes (context, output, start time), so it can be rendered offline for checking
export const synth = {
  bells(c, o, t) {
    for (let i = 0; i < 6; i++) {
      const at = t + i * 0.15, v = i % 2 ? 0.55 : 1;
      for (const f of [4150, 5230, 6380, 7710]) tone(c, o, f * (0.985 + Math.random() * 0.03), at + Math.random() * 0.012, 0.16 + Math.random() * 0.1, 0.045 * v);
      noise(c, o, at, 0.07, 0.16 * v, 7200, 1.2);
    }
    return 1.1;
  },
  // slide whistle: up when he pops in, down when he ducks away
  slide(c, o, t, up = 1) {
    const s = c.createOscillator(), g = c.createGain(), vib = c.createOscillator(), vg = c.createGain(), [a, b] = up ? [480, 1250] : [1150, 380];
    s.type = 'sine'; s.frequency.setValueAtTime(a, t); s.frequency.exponentialRampToValueAtTime(b, t + 0.4);
    vib.frequency.value = 9; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(28, t + 0.4); vib.connect(vg); vg.connect(s.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.04); g.gain.setValueAtTime(0.13, t + 0.36); g.gain.linearRampToValueAtTime(0.0001, t + 0.5);
    s.connect(g); g.connect(o); noise(c, g, t, 0.45, 0.25, 2200, 2);
    for (const n of [s, vib]) { n.start(t); n.stop(t + 0.55); }
    return 0.5;
  },
  boing(c, o, t) { // a springy ruler
    const s = c.createOscillator(), g = c.createGain(), w = c.createOscillator(), wg = c.createGain();
    s.type = 'triangle'; s.frequency.setValueAtTime(210, t); s.frequency.exponentialRampToValueAtTime(120, t + 0.6);
    w.frequency.setValueAtTime(15, t); w.frequency.linearRampToValueAtTime(26, t + 0.6); wg.gain.setValueAtTime(75, t); wg.gain.exponentialRampToValueAtTime(3, t + 0.6);
    w.connect(wg); wg.connect(s.frequency); g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62); s.connect(g); g.connect(o);
    for (const n of [s, w]) { n.start(t); n.stop(t + 0.65); }
    return 0.6;
  },
  pop(c, o, t) {
    const s = c.createOscillator(), g = c.createGain(); s.frequency.setValueAtTime(320, t); s.frequency.exponentialRampToValueAtTime(950, t + 0.06);
    g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); s.connect(g); g.connect(o); s.start(t); s.stop(t + 0.1);
    return 0.1;
  },
  honk(c, o, t) { // clown horn: "honk-honk!"
    for (const [d, len, f0] of [[0, 0.13, 310], [0.19, 0.24, 345]]) {
      const f = c.createBiquadFilter(), g = c.createGain(), at = t + d; f.type = 'bandpass'; f.frequency.setValueAtTime(700, at); f.frequency.linearRampToValueAtTime(1250, at + 0.05); f.Q.value = 1.6;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.4, at + 0.015); g.gain.setValueAtTime(0.4, at + len - 0.04); g.gain.linearRampToValueAtTime(0.0001, at + len);
      for (const k of [1, 1.012]) { const s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f0 * k * 0.9, at); s.frequency.linearRampToValueAtTime(f0 * k, at + 0.04); s.connect(f); s.start(at); s.stop(at + len + 0.02); }
      f.connect(g); g.connect(o);
    }
    return 0.45;
  },
  // opening bars of traditional carols: [note in semitones from C5, beats]
  tune(c, o, t, which = Math.floor(Math.random() * 3)) {
    const [beat, notes] = [
      [0.25, [[4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, 0.5], [4, 3]]], // Jingle Bells
      [0.3, [[-5, 1], [0, 1], [0, 0.5], [2, 0.5], [0, 0.5], [-1, 0.5], [-3, 1], [-3, 1], [-3, 1], [2, 1], [2, 0.5], [4, 0.5], [2, 0.5], [0, 0.5], [-1, 1], [-5, 2]]], // We Wish You a Merry Christmas
      [0.3, [[7, 1.5], [5, 0.5], [4, 1], [2, 1], [0, 1], [2, 1], [4, 1], [0, 1], [2, 0.5], [4, 0.5], [5, 0.5], [2, 0.5], [4, 1.5], [2, 0.5], [0, 1], [-1, 1], [0, 2]]], // Deck the Halls
    ][which];
    let at = t;
    for (const [n, b] of notes) {
      const f = 523.25 * 2 ** (n / 12);
      tone(c, o, f, at, 1.1, 0.16); tone(c, o, f * 2, at, 0.7, 0.05); tone(c, o, f * 5.4, at, 0.16, 0.02); // music box
      at += b * beat;
    }
    return at - t + 0.8;
  },
};

// play(name of a sound above, delay in seconds) -> length in seconds, or 0 if sound is off or not allowed yet
export function play(name, delay = 0, ...opts) { return ready() ? synth[name](ctx, out, ctx.currentTime + 0.03 + delay, ...opts) : 0; }

// ---- Santa's voice ----
const clips = new Map(); // name -> decoded audio (a promise while it loads)
const clip = name => {
  if (!clips.has(name)) clips.set(name, fetch(`./voice/${name}.mp3`)
    .then(r => { if (!r.ok) throw new Error(`voice/${name}.mp3: ${r.status}`); return r.arrayBuffer(); })
    .then(b => new OfflineAudioContext(1, 1, 44100).decodeAudioData(b))
    .catch(e => { console.warn(e); clips.delete(name); return null; }));
  return clips.get(name);
};
export const prepare = (...names) => Promise.all(names.map(clip)); // load ahead of time, so he never starts late

// Says a clip. Returns its length in seconds, or 0 if he can't speak right now.
// wanted() is asked once the clip has loaded, in case he has moved on to something else by then.
export async function say(name, wanted = () => true) {
  if (!ready()) return 0;
  const b = await clip(name);
  if (!b || !ready() || !wanted()) return 0;
  hush();
  const s = talking = ctx.createBufferSource(); s.buffer = b;
  s.playbackRate.value = 0.985 + Math.random() * 0.03; // never quite the same twice
  s.onended = () => { if (talking === s) talking = null; };
  s.connect(mouth); s.start(ctx.currentTime + 0.03);
  return b.duration / s.playbackRate.value + 0.03;
}
export function hush() { const s = talking; talking = null; try { s?.stop(); } catch {} }

export const soundPlaying = () => !!talking && ready();

// how loud his voice is at this very moment, 0 to 1
const wave = new Uint8Array(1024);
export function level() {
  if (!mouth || !talking) return 0;
  mouth.getByteTimeDomainData(wave);
  let s = 0; for (const v of wave) s += (v - 128) ** 2;
  return Math.min(1, Math.sqrt(s / wave.length) / 34);
}
