// Sniper Tower – Töne, alle im Browser erzeugt
let ac = null, aus = null, windG = null;
const rauschPuffer = sek => { const b = ac.createBuffer(1, ac.sampleRate * sek, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
function rausch(t, dauer, freq, q, vol, typ = 'bandpass', ende = null) {
  const s = ac.createBufferSource(); s.buffer = rauschPuffer(dauer);
  const f = ac.createBiquadFilter(); f.type = typ; f.frequency.setValueAtTime(freq, t); if (ende) f.frequency.exponentialRampToValueAtTime(ende, t + dauer); f.Q.value = q;
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dauer);
  s.connect(f).connect(g).connect(aus); s.start(t); s.stop(t + dauer);
}
function sinus(t, dauer, f0, f1, vol, typ = 'sine') {
  const o = ac.createOscillator(); o.type = typ; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dauer);
  const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dauer);
  o.connect(g).connect(aus); o.start(t); o.stop(t + dauer + .02);
}
export const ton = {
  an() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)(); aus = ac.createGain(); aus.gain.value = .8; aus.connect(ac.destination);
        const s = ac.createBufferSource(); s.buffer = rauschPuffer(4); s.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 480;
        windG = ac.createGain(); windG.gain.value = .05; const l = ac.createOscillator(); l.frequency.value = .11; const lg = ac.createGain(); lg.gain.value = .03; l.connect(lg).connect(windG.gain); l.start();
        s.connect(f).connect(windG).connect(aus); s.start();
      }
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { ac = null; }
  },
  regen(v) { if (!ac) return; if (!this._rg) { const s = ac.createBufferSource(); s.buffer = rauschPuffer(3); s.loop = true; const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1500; this._rg = ac.createGain(); this._rg.gain.value = 0; s.connect(f).connect(this._rg).connect(aus); s.start(); } this._rg.gain.setTargetAtTime(v, ac.currentTime, 1.2); },
  grille() { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 3; i++) sinus(t + i * .07, .05, 4300 + Math.random() * 200, 4200, .035); },
  eule() { if (!ac) return; const t = ac.currentTime; sinus(t, .35, 420, 380, .09); sinus(t + .5, .6, 400, 330, .09); },
  kraehe() { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 2; i++) { sinus(t + i * .32, .2, 620, 480, .07, 'sawtooth'); rausch(t + i * .32, .2, 1100, 3, .08); } },
  donner(vol = 1) { if (!ac) return; const t = ac.currentTime + .15 + Math.random() * .8; rausch(t, 3.2, 220, .3, 1.1 * vol, 'lowpass', 45); rausch(t + .25, 2.4, 140, .4, .8 * vol, 'lowpass', 40); sinus(t, 1.4, 62, 28, .7 * vol); },
  wind(v) { if (windG) windG.gain.setTargetAtTime(v, ac.currentTime, 1.5); },
  schuss(verz = 0, nah = 1) {
    if (!ac) return; const t = ac.currentTime + verz, v = .35 + .65 * nah;
    rausch(t, .12, 2600, .7, 1.1 * v, 'bandpass', 500); sinus(t, .22, 150, 38, .9 * v); rausch(t + .03, 1.4, 900, .4, .35 * v, 'lowpass', 160);
  },
  einschlag(verz = 0) { if (!ac) return; const t = ac.currentTime + verz; rausch(t, .16, 500, 1.2, .5, 'bandpass', 180); },
  voegel() {
    if (!ac) return; const t = ac.currentTime;
    for (let i = 0; i < 7; i++) { const a = t + i * .09 + Math.random() * .05; sinus(a, .08, 2600 + Math.random() * 1500, 3400 + Math.random() * 1200, .16); rausch(a, .07, 1400, 2, .14); }
  },
  piep(f = 880, d = .09, v = .2) { if (ac) sinus(ac.currentTime, d, f, f, v, 'triangle'); },
  gong() { if (!ac) return; const t = ac.currentTime; sinus(t, 1.1, 196, 190, .35); sinus(t, .9, 392, 388, .18); sinus(t, .5, 588, 580, .08); },
  start() { if (!ac) return; const t = ac.currentTime; sinus(t, .14, 440, 440, .22, 'triangle'); sinus(t + .15, .25, 660, 660, .22, 'triangle'); },
  schritt(h) { if (!ac) return; rausch(ac.currentTime, h === 2 ? .11 : .16, h === 2 ? 1800 : 1100, .8, h === 2 ? .16 : h === 1 ? .07 : .035, 'bandpass', 600); },
  sieg() { if (!ac) return; const t = ac.currentTime;[523, 659, 784, 1047].forEach((f, i) => sinus(t + i * .13, .35, f, f, .2, 'triangle')); },
  niederlage() { if (!ac) return; const t = ac.currentTime;[392, 330, 262].forEach((f, i) => sinus(t + i * .2, .5, f, f * .97, .2, 'triangle')); },
  knack(v = 1) { if (!ac) return; const t = ac.currentTime; rausch(t, .05, 3200, 1.5, .55 * v, 'bandpass', 900); rausch(t + .04, .09, 1500, 1, .3 * v, 'bandpass', 500); },
  raschel(v = 1) { if (!ac) return; rausch(ac.currentTime, .35, 2400, .6, .16 * v, 'bandpass', 1200); },
  alarm() { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 3; i++) { sinus(t + i * .28, .13, 880, 880, .25, 'square'); sinus(t + i * .28 + .14, .13, 660, 660, .25, 'square'); } },
  treffer() { if (!ac) return; const t = ac.currentTime; sinus(t, .09, 1500, 1100, .3, 'triangle'); sinus(t + .07, .35, 1900, 1750, .22, 'sine'); rausch(t, .18, 300, 1, .5, 'lowpass', 120); },
  klick() { if (ac) sinus(ac.currentTime, .05, 700, 500, .12, 'triangle'); },
};
