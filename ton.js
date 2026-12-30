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
        windG = ac.createGain(); windG.gain.value = .012; const l = ac.createOscillator(); l.frequency.value = .11; const lg = ac.createGain(); lg.gain.value = .03; l.connect(lg).connect(windG.gain); l.start();
        s.connect(f).connect(windG).connect(aus); s.start();
      }
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { ac = null; }
  },
  regen(v) { if (!ac) return; if (!this._rg) { const s = ac.createBufferSource(); s.buffer = rauschPuffer(3); s.loop = true; const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1500; this._rg = ac.createGain(); this._rg.gain.value = 0; s.connect(f).connect(this._rg).connect(aus); s.start(); } this._rg.gain.setTargetAtTime(v, ac.currentTime, 1.2); },
  grille() { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 3; i++) sinus(t + i * .07, .05, 4300 + Math.random() * 200, 4200, .035); },
  eule() { if (!ac) return; const t = ac.currentTime; sinus(t, .35, 420, 380, .09); sinus(t + .5, .6, 400, 330, .09); },
  kraehe() { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 3; i++) { sinus(t + i * .34, .22, 560, 430, .05, 'sawtooth'); sinus(t + i * .34, .22, 1130, 860, .025, 'square'); } },
  specht() { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 12; i++) sinus(t + i * .052, .025, 900, 500, .06 * (1 - i / 16), 'triangle'); },
  donner(vol = 1) { if (!ac) return; const t = ac.currentTime + .15 + Math.random() * .8; rausch(t, 3.2, 220, .3, 1.1 * vol, 'lowpass', 45); rausch(t + .25, 2.4, 140, .4, .8 * vol, 'lowpass', 40); sinus(t, 1.4, 62, 28, .7 * vol); },
  wind(v) { if (windG) windG.gain.setTargetAtTime(Math.max(0, v - .05) * .6 + .012, ac.currentTime, 1.5); },
  // Je Waffe: [Knall-Frequenz, Bass-Start, Bass-Lautstärke, Nachhall in s, Wucht]
  schuss(verz = 0, nah = 1, waffe = 'l118a1', gedaempft = false) {
    if (!ac) return; const t = ac.currentTime + verz, v = .35 + .65 * nah, W = { l118a1: [2900, 170, .8, 1.3, 1], m200: [2400, 140, 1, 1.6, 1.1], mrad: [2200, 130, 1.05, 1.7, 1.15], truvelo: [1500, 95, 1.5, 2.4, 1.45], alligator: [1300, 80, 1.7, 2.8, 1.6] }[waffe] || [2900, 170, .8, 1.3, 1];
    if (gedaempft) { // kein Mündungsknall: dumpfer Schlag, Zischen, Verschlussgeräusch
      rausch(t, .09, 700, .9, .55 * v, 'lowpass', 260); sinus(t, .14, W[1] * .8, 45, .45 * v * W[4]); rausch(t + .01, .35, 5200, .6, .12 * v, 'highpass'); rausch(t + .05, .5, 420, .5, .12 * v, 'lowpass', 140); sinus(t + .06, .03, 2100, 1500, .05 * v, 'square'); return; }
    rausch(t, .1 + W[4] * .03, W[0], .7, 1.1 * v * W[4], 'bandpass', 420); sinus(t, .2 + W[4] * .12, W[1], 32, W[2] * v); rausch(t + .03, W[3], 900, .4, .35 * v * W[4], 'lowpass', 130);
    if (W[4] > 1.3) { sinus(t + .01, .5, 58, 24, .9 * v); rausch(t + .25, W[3] * .8, 260, .5, .22 * v, 'lowpass', 70); }
  },
  einschlag(verz = 0) { if (!ac) return; const t = ac.currentTime + verz; rausch(t, .16, 500, 1.2, .5, 'bandpass', 180); },
  // Vogelstimmen aus reinen Tönen (ohne Rauschen): Meise, Buchfink, Amsel, Kuckuck
  voegel() {
    if (!ac) return; const t = ac.currentTime + .05, art = Math.floor(Math.random() * 4), v = .05 + Math.random() * .05;
    if (art === 0) for (let i = 0; i < 6; i++) { sinus(t + i * .16, .07, 5200, 4700, v); sinus(t + i * .16 + .08, .06, 3900, 3700, v); }
    else if (art === 1) { for (let i = 0; i < 9; i++) sinus(t + i * .085, .06, 4600 - i * 190, 4200 - i * 190, v); sinus(t + .8, .16, 2600, 3600, v); sinus(t + .98, .1, 3600, 2400, v); }
    else if (art === 2) { let a = t; for (let i = 0; i < 5; i++) { const f = 1700 + Math.random() * 1300, d = .14 + Math.random() * .16; sinus(a, d, f, f * (.8 + Math.random() * .5), v * 1.2); a += d + .04 + Math.random() * .08; } }
    else { sinus(t, .32, 690, 670, v * 1.4); sinus(t + .42, .42, 540, 525, v * 1.4); }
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
