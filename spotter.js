// Koop-Modus „Spotter": Sniper und Spotter halten gemeinsam den Turm gegen Bot-Trupps (Ablauf wie Operation).
// Der Sniper muss Höhe und Seite am Zielfernrohr einstellen; der Spotter markiert Ziele und liest Entfernung, Wind und Lösung ab.
import { Partie, K, klemme, turmAuge, strahl } from './logik.js?v=0.50.0';
import * as _e1 from './einsatz.js?v=0.50.0'; import * as _e2 from './einsatz2.js?v=0.50.0'; // erst danach die Haken setzen

export const SPOT = { V: { l118a1: 360, m200: 430, mrad: 400, truvelo: 300, alligator: 280 }, VF: { l118a1: 850, m200: 930, mrad: 900, truvelo: 720, alligator: 1000 }, VF0: 850, V0: 340, MARKEN: 5, MARKE_T: 50, KLICK: 20 };
/** Spiel-Ballistik: nötige Korrektur in Klicks (1 Klick = 1 mrad) für Entfernung D, Geschossgeschwindigkeit v und Querwind wq (m/s, + = von links nach rechts) */
export function ballistik(D, v, wq) { const t = K.FERN ? D / v * (1 + D / 1700) : D / v; /* Fernstellung: echte Geschossgeschwindigkeit, der Luftwiderstand verlängert die Flugzeit */ return { hoch: 4.905 * t * t / Math.max(1, D) * 1000, seite: wq * t * .4 / Math.max(1, D) * 1000, t }; }
export function sauberSx(o) {
  if (!o || typeof o !== 'object') return null; const z = (v, d = 0, lo = -999, hi = 999) => { v = +v; return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
  return { sp: o.sp == null ? null : String(o.sp).slice(0, 24), auto: o.auto ? 1 : 0, wd: Array.isArray(o.wd) ? [z(o.wd[0], 0, -7, 7), z(o.wd[1], 0, 0, 20)] : [0, 0], v: z(o.v, 340, 100, 900), eh: z(o.eh, 0, -SPOT.KLICK, SPOT.KLICK), ew: z(o.ew, 0, -SPOT.KLICK, SPOT.KLICK),
    mk: (Array.isArray(o.mk) ? o.mk : []).slice(0, SPOT.MARKEN).map(q => [z(q[0], 0, 0, 999), z(q[1]), z(q[2]), z(q[3], 0, 0, 999), z(q[4], 0, 0, 99), q[5] == null ? null : z(q[5], 0, -99, 99), q[6] == null ? null : z(q[6], 0, -99, 99)]),
    lz: Array.isArray(o.lz) ? [z(o.lz[0], 0, -99, 99), z(o.lz[1], 0, -99, 99), z(o.lz[2], 0, 0, 99)] : null };
}
const altStart = Partie.prototype.opStart, altBild = Partie.prototype.opBild, altTick = Partie.prototype.opTick, altSetze = Partie.prototype.setzeOpt;
Object.assign(Partie.prototype, {
  spAn() { return !!(this.opt && this.opt.mo === 2 && this.op && this.op.sx); },
  setzeOpt(o) { altSetze.call(this, o); if (this.phase === 'lobby' && o && typeof o === 'object' && Math.round(+o.mo) === 2) this.opt.mo = 2; },
  opStart() {
    for (const p of this.sp.values()) if (p.spot) { p.spot = false; p.zuschauer = false; }
    let spotter = null;
    if (this.opt.mo === 2) { const menschen = [...this.sp.values()].filter(p => !p.bot && p.id !== this.sniper && !p.zuschauer); if (menschen.length) { spotter = menschen.find(q => q.wsp) || menschen[0]; spotter.spot = true; spotter.zuschauer = true; spotter.lebt = false; } }
    altStart.call(this);
    if (this.opt.mo === 2) { const op = this.op, wetter = this.wetter || 'klar', stark = /sturm|gewitter|unwetter/.test(wetter) ? 7 : /regen|schnee|nebel/.test(wetter) ? 3.5 : 2;
      op.sx = { sp: spotter ? spotter.id : null, auto: spotter ? 0 : 1, wind: { w: this.Z() * 6.2832, v: stark * (.6 + this.Z() * .6) }, v: K.FERN ? SPOT.VF0 : SPOT.V0, eh: 0, ew: 0, mk: [], nr: 0, lz: null, autoT: 4 };
      op.mo = 0; op.paN = 0; op.heN = 0; } // keine Mörser, Suchtrupps und Helikopter: hier zählt nur das Zusammenspiel
  },
  spNachricht(id, m) {
    if (!this.spAn()) return; const sx = this.op.sx;
    if (m.t === 'spKlick' && id === this.sniper) { sx.eh = klemme(Math.round(+m.eh) || 0, -SPOT.KLICK, SPOT.KLICK); sx.ew = klemme(Math.round(+m.ew) || 0, -SPOT.KLICK, SPOT.KLICK); if (typeof m.w === 'string' && SPOT.V[m.w]) sx.v = K.FERN ? SPOT.VF[m.w] : SPOT.V[m.w]; }
    else if (m.t === 'spMarke' && id === sx.sp && this.phase === 'sniper' && Array.isArray(m.d) && m.d.length === 3 && m.d.every(v => typeof v === 'number' && isFinite(v))) { const L = Math.hypot(m.d[0], m.d[1], m.d[2]); if (!(L > 0)) return; const t = strahl(this.w, turmAuge(), [m.d[0] / L, m.d[1] / L, m.d[2] / L], K.FERN ? 900 : 200, this.lebende()); if (t && t.p) this.spMarke(t.p[0], t.p[2]); }
  },
  spMarke(x, z) { const sx = this.op.sx; if (Math.hypot(x, z) > K.R + 5) return; for (let i = sx.mk.length - 1; i >= 0; i--) if (Math.hypot(sx.mk[i].x - x, sx.mk[i].z - z) < 4) sx.mk.splice(i, 1); sx.nr = sx.nr % 9 + 1; sx.mk.push({ nr: sx.nr, x, z, t: SPOT.MARKE_T }); if (sx.mk.length > SPOT.MARKEN) sx.mk.shift(); this.sende(null, { t: 'spPing', nr: sx.nr, x: +x.toFixed(1), z: +z.toFixed(1) }); },
  /** Querwind für einen Schuss in Richtung (dx, dz): + = treibt das Geschoss nach rechts */
  spQuer(dx, dz) { const w = this.op.sx.wind, l = Math.hypot(dx, dz) || 1; return (Math.cos(w.w) * (-dz / l) + Math.sin(w.w) * (dx / l)) * w.v; },
  /** Flugbahn: verschiebt die Schussrichtung um den Fehler aus Geschossabfall, Wind und eingestellten Klicks */
  spFlug(d, k) {
    const sx = this.op.sx, L = Math.hypot(d[0], d[1], d[2]) || 1, r = [d[0] / L, d[1] / L, d[2] / L], o = turmAuge(), t0 = strahl(this.w, o, r, K.FERN ? 900 : 200, this.lebende());
    const eh = klemme(Math.round(+(k && k[0])) || 0, -SPOT.KLICK, SPOT.KLICK), ew = klemme(Math.round(+(k && k[1])) || 0, -SPOT.KLICK, SPOT.KLICK); sx.eh = eh; sx.ew = ew;
    const D = t0 && t0.p ? Math.hypot(t0.p[0] - o[0], t0.p[1] - o[1], t0.p[2] - o[2]) : 80, b = ballistik(D, sx.v, this.spQuer(r[0], r[2]));
    const rl = Math.hypot(r[0], r[2]) || 1, re = [-r[2] / rl, 0, r[0] / rl], ob = [re[1] * r[2] - re[2] * r[1], re[2] * r[0] - re[0] * r[2], re[0] * r[1] - re[1] * r[0]];
    const fh = (eh - b.hoch) / 1000, fs = (b.seite + ew) / 1000; sx.lz = { dv: fh * D, dh: fs * D, t: 10 };
    return [r[0] + ob[0] * fh + re[0] * fs, r[1] + ob[1] * fh + re[1] * fs, r[2] + ob[2] * fh + re[2] * fs];
  },
  opTick(dt) {
    altTick.call(this, dt); if (!this.spAn()) return; const sx = this.op.sx;
    sx.wind.w += (this.Z() - .5) * .05 * dt; sx.wind.v = klemme(sx.wind.v + (this.Z() - .5) * .3 * dt, .5, 9);
    for (let i = sx.mk.length - 1; i >= 0; i--) { sx.mk[i].t -= dt; if (sx.mk[i].t <= 0) sx.mk.splice(i, 1); }
    if (sx.lz) { sx.lz.t -= dt; if (sx.lz.t <= 0) sx.lz = null; }
    if (sx.auto) { sx.autoT -= dt; if (sx.autoT <= 0) { sx.autoT = 7; const z = this.lebende().filter(p => p.gesehen > 0 || p.still < 1).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0]; if (z) this.spMarke(z.x + (this.Z() - .5) * 2, z.z + (this.Z() - .5) * 2); } } // ohne zweiten Spieler sagt ein Funk-Spotter Ziele an
  },
  opBild(b, fuer) {
    altBild.call(this, b, fuer); if (!this.spAn()) return; const sx = this.op.sx, sn = fuer === this.sniper, sp = fuer === sx.sp, o = turmAuge(); b.mo = 2;
    const voll = sp || (sn && sx.auto); // Entfernung und Lösung sieht nur der Spotter (oder der Sniper, wenn kein Mensch spottet)
    b.sx = { sp: sx.sp, auto: sx.auto, wd: voll ? [+sx.wind.w.toFixed(2), +sx.wind.v.toFixed(1)] : [0, 0], v: sx.v, eh: sx.eh, ew: sx.ew,
      mk: sx.mk.map(m => { const D = Math.hypot(m.x - o[0], o[1] - 0, m.z - o[2]), bl = ballistik(D, sx.v, this.spQuer(m.x, m.z)); return [m.nr, +m.x.toFixed(1), +m.z.toFixed(1), voll ? Math.round(D) : 0, Math.ceil(m.t), voll ? Math.round(bl.hoch) : null, voll ? -Math.round(bl.seite) : null]; }),
      lz: sx.lz && (sp || sn && sx.auto) ? [+sx.lz.dv.toFixed(2), +sx.lz.dh.toFixed(2), Math.ceil(sx.lz.t)] : null };
    if (sn && !sx.auto) for (const q of b.sp) { q.a = 0; } // der Sniper bekommt keine automatischen Markierungen mehr: Dafür ist der Spotter da
  },
});
