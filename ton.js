// Sniper Tower – Töne: echte Aufnahmen aus ./ton (Schüsse, Umgebung), der Rest wird im Browser erzeugt
let ac = null, aus = null, windG = null;
// Aufnahmen: Schüsse aus der Free Firearm Sound Library (CC0), Umgebung von OpenGameArt
const P = {}, A = {}, PROBEN = ['schuss_tikka', 'schuss_m1917', 'schuss_arisaka', 'schuss_mosin', 'schuss_savage', 'amb_wald', 'amb_wind', 'amb_sturm', 'amb_regen', 'amb_grillen'];
let probenStart = false;
function ladeProben() { if (probenStart || !ac) return; probenStart = true; for (const n of PROBEN) fetch('./ton/' + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new Promise((ok, nein) => ac.decodeAudioData(b, ok, nein))).then(b => { P[n] = b; }).catch(() => { }); }
// Welche Aufnahme zu welcher Waffe passt: [Aufnahme, Abspieltempo (tiefer = größeres Kaliber), Lautstärke, Bassschlag]
const SCHUSS = { l118a1: ['tikka', 1, 1, 0], m200: ['m1917', .86, 1.05, .25], mrad: ['arisaka', .82, 1.08, .3], truvelo: ['mosin', .58, 1.3, .9], alligator: ['m1917', .62, 1.25, .8], ax50: ['tikka', .7, 1.2, .6], kar98: ['arisaka', 1, 1, 0], mosin: ['mosin', 1, 1, 0] };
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
  /* Hubschrauber: tiefes Wummern der Rotorblätter (Rauschen, im Takt der Blätter an- und abschwellend) plus Turbinenpfeifen; v = Lautstärke 0…1 */
  heli(v) { if (!ac) return; let h = this._heli; if (!h) { if (!(v > .004)) return; const g = ac.createGain(); g.gain.value = 0; const n = ac.createBufferSource(); n.buffer = rauschPuffer(2); n.loop = true; const tp = ac.createBiquadFilter(); tp.type = 'lowpass'; tp.frequency.value = 380; const am = ac.createGain(); am.gain.value = .55;
      const lfo = ac.createOscillator(); lfo.type = 'sawtooth'; lfo.frequency.value = 11.5; const lg = ac.createGain(); lg.gain.value = .45; lfo.connect(lg); lg.connect(am.gain); n.connect(tp); tp.connect(am);
      const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = 46; const og = ac.createGain(); og.gain.value = .5; o.connect(og); og.connect(am); am.connect(g);
      const tu = ac.createOscillator(); tu.type = 'sawtooth'; tu.frequency.value = 1150; const tf = ac.createBiquadFilter(); tf.type = 'bandpass'; tf.frequency.value = 1300; tf.Q.value = 3; const tg = ac.createGain(); tg.gain.value = .035; tu.connect(tf); tf.connect(tg); tg.connect(g);
      g.connect(aus); n.start(); lfo.start(); o.start(); tu.start(); h = this._heli = g; }
    h.gain.setTargetAtTime(Math.max(0, Math.min(.6, +v || 0)), ac.currentTime, .3); },
  pause() { if (ac && ac.state === 'running') ac.suspend().catch(() => { }); }, /* Seite im Hintergrund: Ton anhalten, spart Akku */
  wach() { if (ac && ac.state !== 'running' && ac.state !== 'closed') ac.resume().catch(() => { }); },
  laut(v) { this._laut = Math.max(0, Math.min(1, +v || 0)); if (aus) aus.gain.value = this._laut; },
  an() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)(); aus = ac.createGain(); aus.gain.value = this._laut == null ? .8 : this._laut; aus.connect(ac.destination);
        const s = ac.createBufferSource(); s.buffer = rauschPuffer(4); s.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 480;
        windG = ac.createGain(); windG.gain.value = .012; const l = ac.createOscillator(); l.frequency.value = .11; const lg = ac.createGain(); lg.gain.value = .03; l.connect(lg).connect(windG.gain); l.start();
        s.connect(f).connect(windG).connect(aus); s.start();
      }
      if (ac.state !== 'running') ac.resume().catch(() => { }); /* auch „interrupted“ von Safari nach Anruf oder Sperre */ ladeProben();
    } catch (e) { ac = null; }
  },
  regen(v) { if (!ac) return; if (P.amb_regen) { if (this._rg) this._rg.gain.setTargetAtTime(0, ac.currentTime, .5); this.amb('amb_regen', Math.min(.5, v * 2.6)); return; } if (!this._rg) { const s = ac.createBufferSource(); s.buffer = rauschPuffer(3); s.loop = true; const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1500; this._rg = ac.createGain(); this._rg.gain.value = 0; s.connect(f).connect(this._rg).connect(aus); s.start(); } this._rg.gain.setTargetAtTime(v * .05, ac.currentTime, 1); },
  // Umgebungsschleife (echte Aufnahme) weich ein- und ausblenden
  amb(name, vol) { if (!ac || !P[name]) return; let e = A[name]; if (!e) { if (vol <= 0) return; const q = ac.createBufferSource(); q.buffer = P[name]; q.loop = true; const g = ac.createGain(); g.gain.value = 0; q.connect(g).connect(aus); q.start(); e = A[name] = { g, v: -1 }; } if (Math.abs(e.v - vol) < .005) return; e.v = vol; e.g.gain.setTargetAtTime(vol, ac.currentTime, 1.3); },
  hat(name) { return !!P[name]; },
  grille() { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 3; i++) sinus(t + i * .07, .05, 4300 + Math.random() * 200, 4200, .035); },
  eule() { if (!ac) return; const t = ac.currentTime; sinus(t, .35, 420, 380, .09); sinus(t + .5, .6, 400, 330, .09); },
  kraehe() { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 3; i++) { sinus(t + i * .34, .22, 560, 430, .05, 'sawtooth'); sinus(t + i * .34, .22, 1130, 860, .025, 'square'); } },
  specht() { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 12; i++) sinus(t + i * .052, .025, 900, 500, .06 * (1 - i / 16), 'triangle'); },
  donner(vol = 1) { if (!ac) return; const t = ac.currentTime + .15 + Math.random() * .8; rausch(t, 3.2, 220, .3, 1.1 * vol, 'lowpass', 45); rausch(t + .25, 2.4, 140, .4, .8 * vol, 'lowpass', 40); sinus(t, 1.4, 62, 28, .7 * vol); },
  wind(v) { if (!ac) return; const echt = !!P.amb_wind; if (windG) windG.gain.setTargetAtTime(echt ? 0 : Math.max(0, v - .05) * .6 + .012, ac.currentTime, 1.5); this.amb('amb_wind', .1 + Math.min(.5, v) * .8); this.amb('amb_sturm', Math.max(0, v - .18) * 3); },
  // Je Waffe: [Knall-Frequenz, Bass-Start, Bass-Lautstärke, Nachhall in s, Wucht]
  schuss(verz = 0, nah = 1, waffe = 'l118a1', gedaempft = false) {
    if (!ac) return; const t = ac.currentTime + verz, v = .35 + .65 * nah, W = { l118a1: [2900, 170, .8, 1.3, 1], m200: [2400, 140, 1, 1.6, 1.1], mrad: [2200, 130, 1.05, 1.7, 1.15], truvelo: [1500, 95, 1.5, 2.4, 1.45], alligator: [1300, 80, 1.7, 2.8, 1.6], ax50: [1800, 110, 1.3, 2.1, 1.3], kar98: [2800, 165, .85, 1.3, 1], mosin: [2700, 160, .9, 1.35, 1.02] }[waffe] || [2900, 170, .8, 1.3, 1];
    { const d = SCHUSS[waffe] || SCHUSS.l118a1, b = P['schuss_' + (gedaempft ? 'savage' : d[0])];
      if (b) { // echte Aufnahme: Tempo je Kaliber, in der Ferne dumpfer und leiser
        const q = ac.createBufferSource(); q.buffer = b; q.playbackRate.value = gedaempft ? Math.max(.75, d[1] + .12) : d[1]; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = (gedaempft ? 2600 : 1500 + 16000 * nah * nah); const g = ac.createGain(); g.gain.value = (gedaempft ? .42 : 1.25) * v * d[2];
        q.connect(f).connect(g).connect(aus); q.start(t); if (!gedaempft && d[3] > 0) { sinus(t, .45, 62, 24, d[3] * v); rausch(t + .2, 1.6, 240, .5, .16 * d[3] * v, 'lowpass', 70); } return; } }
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
  piep(f = 880, d = .09, v = .2) { if (!ac) return; const t = ac.currentTime; sinus(t, d, f, f, v * .8, 'square'); rausch(t + d, .05, 3200, .8, v * .22, 'highpass', 2400); }, // Funkton mit kurzem Rauschen am Ende
  gong() { if (!ac) return; const t = ac.currentTime; sinus(t, .5, 92, 48, .5); rausch(t, .16, 900, .7, .22, 'bandpass', 300); rausch(t + .2, .05, 2600, 3, .14, 'bandpass', 1800); sinus(t + .26, .08, 990, 990, .1, 'square'); }, // Phasenwechsel: dumpfer Schlag wie ein Kesselpauken-Hieb, danach Funkklick
  start() { if (!ac) return; const t = ac.currentTime; rausch(t, .12, 2800, .7, .12, 'highpass', 2000); sinus(t + .1, .09, 1040, 1040, .16, 'square'); sinus(t + .22, .09, 1040, 1040, .16, 'square'); sinus(t + .34, .22, 1390, 1390, .16, 'square'); rausch(t + .56, .1, 2800, .7, .1, 'highpass', 2000); }, // Funkspruch: Rauschen, drei Töne, Rauschen
  schritt(h, boden = 'wald') { if (!ac) return; const t = ac.currentTime, v = h === 2 ? .16 : h === 1 ? .07 : .035; // jeder Boden klingt anders
    if (boden === 'winter') { rausch(t, h === 2 ? .14 : .24, 520, 1.1, v * 1.5, 'bandpass', 300); rausch(t + .03, .1, 2600, 2.2, v * .55, 'bandpass', 1900); } // Schnee: dumpfes Knirschen mit feinem Quietschen
    else if (boden === 'steppe') { rausch(t, h === 2 ? .13 : .26, 3400, .5, v * .8, 'highpass', 2400); rausch(t, .12, 700, .7, v * .5, 'bandpass', 400); } // Sand: weiches Rieseln
    else if (boden === 'ruinen') { rausch(t, .05, 2100, 2.5, v * 1.3, 'bandpass', 1500); rausch(t + .05 + Math.random() * .04, .06, 1500, 2.5, v, 'bandpass', 1100); rausch(t, .16, 500, .8, v * .6, 'bandpass', 300); } // Schutt: Steinchen knirschen
    else { rausch(t, h === 2 ? .11 : .16, h === 2 ? 1800 : 1100, .8, v, 'bandpass', 600); rausch(t + .02, .07, 3800, 1.6, v * .4, 'bandpass', 2600); } }, // Waldboden: Laub raschelt
  sieg() { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 6; i++) rausch(t + i * .055, .04, 2400, 1.2, .16 + i * .02, 'bandpass', 1400); [392, 523, 659, 784].forEach((f, i) => { sinus(t + .36 + i * .14, i === 3 ? .5 : .13, f, f, .2, 'square'); sinus(t + .36 + i * .14, i === 3 ? .5 : .13, f * 1.5, f * 1.5, .07, 'sawtooth'); }); }, // Trommelwirbel und Signalhorn
  niederlage() { if (!ac) return; const t = ac.currentTime; [294, 247, 196].forEach((f, i) => sinus(t + i * .26, .5, f, f * .96, .2, 'square')); sinus(t + .78, .9, 82, 60, .3); rausch(t + .8, .7, 1800, .6, .08, 'highpass', 1200); }, // Zapfenstreich: drei fallende Horntöne, dann Rauschen
  knack(v = 1) { if (!ac) return; const t = ac.currentTime; rausch(t, .05, 3200, 1.5, .55 * v, 'bandpass', 900); rausch(t + .04, .09, 1500, 1, .3 * v, 'bandpass', 500); },
  flattern(verz = 0, v = 1) { if (!ac) return; const t = ac.currentTime + verz; for (let i = 0; i < 16; i++) rausch(t + i * .075 + Math.random() * .03, .05, 1700 + Math.random() * 900, 1.4, (.11 - i * .006) * v, 'bandpass', 900); for (let i = 0; i < 3; i++) sinus(t + .1 + i * .22, .09, 3300 - i * 300, 2500 - i * 300, .05 * v); }, // Flügelschlagen eines auffliegenden Schwarms, dazu zwei, drei Warnrufe
  raschel(v = 1) { if (!ac) return; rausch(ac.currentTime, .35, 2400, .6, .16 * v, 'bandpass', 1200); },
  alarm() { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < 3; i++) { sinus(t + i * .34, .26, 420, 620, .22, 'sawtooth'); sinus(t + i * .34, .26, 210, 310, .14, 'square'); } rausch(t, 1.0, 2600, .6, .04, 'highpass', 1800); }, // Sirenenstöße wie ein Stellungsalarm
  treffer() { if (!ac) return; const t = ac.currentTime; sinus(t, .09, 1500, 1100, .3, 'triangle'); sinus(t + .07, .35, 1900, 1750, .22, 'sine'); rausch(t, .18, 300, 1, .5, 'lowpass', 120); },
  klick() { if (!ac) return; const t = ac.currentTime; rausch(t, .028, 2600, 3, .22, 'bandpass', 1800); sinus(t, .045, 190, 120, .16, 'square'); }, // Schalter am Funkgerät: trockenes Klacken
};
