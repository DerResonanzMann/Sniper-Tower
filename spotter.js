// Koop-Modus „Spotter": Sniper und Spotter liegen auf einem Hang und schauen auf einen Feldflugplatz. Auftrag „Zielperson": den Offizier ausschalten.
// Der Sniper muss Höhe und Seite am Zielfernrohr einstellen; der Spotter markiert Ziele und liest Entfernung, Wind und Lösung ab.
import { Partie, K, klemme, turmAuge, strahl, umweg, basisOrt, basisDreh } from './logik.js?v=0.57.0';
import { ZP } from './basisdaten.js?v=0.57.0';
import * as _e1 from './einsatz.js?v=0.57.0'; import * as _e2 from './einsatz2.js?v=0.57.0'; // erst danach die Haken setzen

export const SPOT = { V: { l118a1: 360, m200: 430, mrad: 400, truvelo: 300, alligator: 280 }, VF: { l118a1: 850, m200: 930, mrad: 900, truvelo: 720, alligator: 1000 }, VF0: 850, V0: 340, MARKEN: 5, MARKE_T: 50, KLICK: 20 };
/** Spiel-Ballistik: nötige Korrektur in Klicks (1 Klick = 1 mrad) für Entfernung D, Geschossgeschwindigkeit v und Querwind wq (m/s, + = von links nach rechts) */
export function ballistik(D, v, wq) { const t = K.FERN ? D / v * (1 + D / 1700) : D / v; /* Fernstellung: echte Geschossgeschwindigkeit, der Luftwiderstand verlängert die Flugzeit */ return { hoch: 4.905 * t * t / Math.max(1, D) * 1000, seite: wq * t * .4 / Math.max(1, D) * 1000, t }; }
export function sauberSx(o) {
  if (!o || typeof o !== 'object') return null; const z = (v, d = 0, lo = -999, hi = 999) => { v = +v; return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
  return { sp: o.sp == null ? null : String(o.sp).slice(0, 24), auto: o.auto ? 1 : 0, wd: Array.isArray(o.wd) ? [z(o.wd[0], 0, -7, 7), z(o.wd[1], 0, 0, 20)] : [0, 0], v: z(o.v, 340, 100, 900), eh: z(o.eh, 0, -SPOT.KLICK, SPOT.KLICK), ew: z(o.ew, 0, -SPOT.KLICK, SPOT.KLICK),
    mk: (Array.isArray(o.mk) ? o.mk : []).slice(0, SPOT.MARKEN).map(q => [z(q[0], 0, 0, 999), z(q[1]), z(q[2]), z(q[3], 0, 0, 999), z(q[4], 0, 0, 99), q[5] == null ? null : z(q[5], 0, -99, 99), q[6] == null ? null : z(q[6], 0, -99, 99)]),
    lz: Array.isArray(o.lz) ? [z(o.lz[0], 0, -99, 99), z(o.lz[1], 0, -99, 99), z(o.lz[2], 0, 0, 99)] : null,
    zp: o.zp && typeof o.zp === 'object' && Array.isArray(o.zp.n) ? { al: o.zp.al ? 1 : 0, n: o.zp.n.slice(0, 40).filter(Array.isArray).map(q => [z(q[0]), z(q[1]), z(q[2], 0, -9, 9), z(q[3], 0, 0, 4) | 0, q[4] ? 1 : 0]) } : null };
}
const altSchuss = Partie.prototype.schuss, altStart = Partie.prototype.opStart, altBild = Partie.prototype.opBild, altTick = Partie.prototype.opTick, altSetze = Partie.prototype.setzeOpt;
Object.assign(Partie.prototype, {
  spAn() { return !!(this.opt && this.opt.mo === 2 && this.op && this.op.sx); },
  setzeOpt(o) { altSetze.call(this, o); if (this.phase === 'lobby' && o && typeof o === 'object' && Math.round(+o.mo) === 2) this.opt.mo = 2; },
  opStart() {
    for (const p of this.sp.values()) if (p.spot) { p.spot = false; p.zuschauer = false; }
    let spotter = null;
    if (this.opt.mo === 2) { const menschen = [...this.sp.values()].filter(p => !p.bot && p.id !== this.sniper && !p.zuschauer); if (menschen.length) { spotter = menschen.find(q => q.wsp) || menschen[0]; spotter.spot = true; spotter.zuschauer = true; spotter.lebt = false; } }
    if (this.opt.mo === 2) for (const p of this.sp.values()) if (p.id !== this.sniper && !p.spot) { p.zuschauer = true; p.lebt = false; } /* Zielperson: niemand schleicht, alle anderen schauen zu */
    altStart.call(this);
    if (this.opt.mo === 2) { const op = this.op, wetter = this.wetter || 'klar', stark = /sturm|gewitter|unwetter/.test(wetter) ? 7 : /regen|schnee|nebel/.test(wetter) ? 3.5 : 2;
      op.sx = { sp: spotter ? spotter.id : null, auto: spotter ? 0 : 1, wind: { w: this.Z() * 6.2832, v: stark * (.6 + this.Z() * .6) }, v: K.FERN ? SPOT.VF0 : SPOT.V0, eh: 0, ew: 0, mk: [], nr: 0, lz: null, autoT: 4 };
      op.mo = 0; op.paN = 0; op.heN = 0; op.po = []; op.me = []; this.zpStart(); this.opEinsatz(); this.t = 480; this.schuesse = ZP.SCHUSS; } // keine Mörser, Suchtrupps und Helikopter: hier zählt nur das Zusammenspiel
  },
  spNachricht(id, m) {
    if (!this.spAn()) return; const sx = this.op.sx;
    if (m.t === 'spKlick' && id === this.sniper) { sx.eh = klemme(Math.round(+m.eh) || 0, -SPOT.KLICK, SPOT.KLICK); sx.ew = klemme(Math.round(+m.ew) || 0, -SPOT.KLICK, SPOT.KLICK); if (typeof m.w === 'string' && SPOT.V[m.w]) sx.v = K.FERN ? SPOT.VF[m.w] : SPOT.V[m.w]; }
    else if (m.t === 'spMarke' && id === sx.sp && this.phase === 'sniper' && Array.isArray(m.d) && m.d.length === 3 && m.d.every(v => typeof v === 'number' && isFinite(v))) { const L = Math.hypot(m.d[0], m.d[1], m.d[2]); if (!(L > 0)) return; const t = strahl(this.w, turmAuge(), [m.d[0] / L, m.d[1] / L, m.d[2] / L], K.FERN ? 900 : 200, this.lebende()); if (t && t.p) this.spMarke(t.p[0], t.p[2]); }
  },
  /* ---- Auftrag „Zielperson": Auf dem Flugplatz gehen Soldaten und ein Offizier ihrer Wege. Der Offizier muss fallen, bevor er nach dem ersten Schuss in Deckung ist. ---- */
  zpStart() {
    const n = [], neu = (typ, weg) => { const o = basisOrt(weg[0][0], weg[0][1]); n.push({ id: 'n' + n.length, typ, x: o[0], z: o[1], rot: this.Z() * 6.28, lebt: true, h: 2, weg, wi: 0, warte: weg.length > 1 ? 1 + this.Z() * 7 : 1e9, geh: 0, drin: false }); };
    const R = ZP.ROUTE, hin = R.map((p, i) => i), rueck = hin.slice(1, -1).reverse(); neu(1, hin.concat(rueck).map(i => R[i].concat([i]))); n[0].wi = 2 + Math.floor(this.Z() * 4) * 1; { const o = basisOrt(n[0].weg[n[0].wi][0], n[0].weg[n[0].wi][1]); n[0].x = o[0]; n[0].z = o[1]; n[0].warte = 6 + this.Z() * 6; }
    for (const w of ZP.WACHEN) neu(0, w);
    for (const q of n) if (q.weg.length === 1) q.rot = basisDreh(q.weg[0][2] || 0);
    this.op.zp = { n, al: 0, alT: 0, aus: 0, ausS: null, ausG: null, hT: 9 };
  },
  zpAlarm() {
    const zp = this.op.zp; if (zp.al) return; zp.al = 1; this.sende(null, { t: 'zpAlarm' });
    for (const q of zp.n) { if (!q.lebt) continue; if (q.typ === 1 && q.drin) { q.warte = 1e9; if (!zp.aus) { zp.aus = 2; zp.ausS = 'schleicher'; zp.ausG = 'entkommen'; } continue; } /* er war gerade im Gebäude und bleibt dort */ q.warte = q.typ === 1 ? .6 + this.Z() * .5 : .3 + this.Z() * 1.4; q.drin = false;
      if (q.typ === 1) { const bi = q.weg[q.wi][4], R = ZP.ROUTE, ziel = bi >= ZP.MITTE ? R.length - 1 : 0, weg = []; for (let i = bi; ziel ? i <= ziel : i >= 0; i += ziel ? 1 : -1) weg.push([R[i][0], R[i][1], 0, 0, i]); q.weg = weg; q.wi = 0; }
      else { let b = null, bd = 1e9; for (const d of ZP.DECKUNG) { const o = basisOrt(d[0], d[1]), dd = Math.hypot(o[0] - q.x, o[1] - q.z); if (dd < bd) { bd = dd; b = d; } } q.weg = [[b[0] + (this.Z() - .5) * 3, b[1] + (this.Z() - .5) * 3, 0, 0]]; q.wi = 0; } }
  },
  zpTick(dt) {
    const zp = this.op.zp;
    if (zp.alT > 0) { zp.alT -= dt; if (zp.alT <= 0) this.zpAlarm(); }
    for (const q of zp.n) { if (!q.lebt) continue;
      if (q.warte > 0) { q.warte -= dt; q.geh = 0; if (q.warte <= 0) q.drin = false; continue; }
      const z = q.weg[q.wi], o = basisOrt(z[0], z[1]), zk = zp.al + '/' + z[0] + '/' + z[1]; if (q.zk !== zk) { q.zk = zk; q.um = umweg(this.w.kaesten || [], q.x, q.z, o[0], o[1]); } const nx = q.um.length ? q.um[0] : o, dx = nx[0] - q.x, dz = nx[1] - q.z, L = Math.hypot(dx, dz), v = zp.al ? (q.typ === 1 ? 4.4 : 4.8) : 1.25;
      if (L > v * dt + .05) { q.x += dx / L * v * dt; q.z += dz / L * v * dt; q.rot = Math.atan2(dx, dz); q.geh = zp.al ? 2 : 1; continue; }
      if (q.um.length) { q.um.shift(); continue; } q.zk = ''; q.x = o[0]; q.z = o[1];
      if (zp.al) { if (q.wi < q.weg.length - 1) { q.wi++; continue; } q.geh = 0; q.warte = 1e9; if (q.typ === 1) { q.drin = true; if (!zp.aus) { zp.aus = 1.5; zp.ausS = 'schleicher'; zp.ausG = 'entkommen'; } } else q.rot = basisDreh(0); continue; }
      q.warte = z[2] * (.6 + this.Z() * .8); q.drin = !!z[3] && q.warte > 0; q.geh = 0; if (z[2] > 0) q.rot += (this.Z() - .5) * 2; q.wi = (q.wi + 1) % q.weg.length; }
    if (zp.aus > 0) { zp.aus -= dt; if (zp.aus <= 0) this.schluss(zp.ausS, zp.ausG); }
  },
  schuss(id, d, k) {
    const zp = this.op && this.op.zp; if (!zp || !this.spAn()) return altSchuss.call(this, id, d, k);
    if (this.phase !== 'sniper' || id !== this.sniper || this.schuesse <= 0 || zp.ausS === 'sniper') return;
    d = this.spFlug(d, k); const L = Math.hypot(d[0], d[1], d[2]); if (!(L > 0)) return;
    const t = strahl(this.w, turmAuge(), [d[0] / L, d[1] / L, d[2] / L], 900, zp.n.filter(q => q.lebt && !q.drin)); this.schuesse--; let opfer = null, off = 0;
    if (t.typ === 'spieler') { const q = zp.n.find(o => o.id === t.id); q.lebt = false; q.geh = 0; opfer = q.id; off = q.typ; if (q.typ === 1) { this.punkt(this.sp.get(this.sniper), 50 + (t.kopf ? 10 : 0)); zp.aus = 3.5; zp.ausS = 'sniper'; zp.ausG = 'zielperson'; } }
    this.sende(null, { t: 'schuss', p: t.p, treffer: opfer, kopf: opfer && t.kopf ? 1 : 0, rest: this.schuesse, zp: opfer ? (off ? 2 : 1) : 0 });
    if (!zp.al && !(zp.alT > 0)) zp.alT = opfer ? .5 : 1.3; /* der Knall braucht gut eine Sekunde bis zum Platz */
    if (this.schuesse <= 0 && zp.ausS !== 'sniper' && !zp.aus) { zp.aus = 4; zp.ausS = 'schleicher'; zp.ausG = 'munition'; }
  },
  spMarke(x, z) { const sx = this.op.sx; if (Math.hypot(x, z) > K.R + 5) return; for (let i = sx.mk.length - 1; i >= 0; i--) if (Math.hypot(sx.mk[i].x - x, sx.mk[i].z - z) < 4) sx.mk.splice(i, 1); sx.nr = sx.nr % 9 + 1; sx.mk.push({ nr: sx.nr, x, z, t: SPOT.MARKE_T }); while (sx.mk.length > (sx.auto ? 1 : 2)) sx.mk.shift(); /* nie mehr als eine (Funk-Spotter) oder zwei Markierungen: Sonst weiß der Schütze nicht, welche gemeint ist */ this.sende(null, { t: 'spPing', nr: sx.nr, x: +x.toFixed(1), z: +z.toFixed(1) }); },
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
    const zp = this.op && this.op.zp; if (zp) this.t -= dt; else altTick.call(this, dt); if (!this.spAn()) return; const sx = this.op.sx;
    sx.wind.w += (this.Z() - .5) * .05 * dt; sx.wind.v = klemme(sx.wind.v + (this.Z() - .5) * .3 * dt, .5, 9);
    for (let i = sx.mk.length - 1; i >= 0; i--) { sx.mk[i].t -= dt; if (sx.mk[i].t <= 0) sx.mk.splice(i, 1); }
    if (sx.lz) { sx.lz.t -= dt; if (sx.lz.t <= 0) sx.lz = null; }
    if (zp) { this.zpTick(dt); if (sx.auto && !zp.al) { zp.hT -= dt; const q = zp.n[0]; if (zp.hT <= 0 && q.lebt && !q.drin) { zp.hT = 16; this.spMarke(q.x + (this.Z() - .5) * 7, q.z + (this.Z() - .5) * 7); } } if (this.phase === 'sniper' && this.t <= 0) this.schluss('schleicher', 'zeit'); return; }
    if (sx.auto) { sx.autoT -= dt; if (sx.autoT <= 0) { sx.autoT = 7; const z = this.lebende().filter(p => p.gesehen > 0 || p.still < 1).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0]; if (z) this.spMarke(z.x + (this.Z() - .5) * 2, z.z + (this.Z() - .5) * 2); } } // ohne zweiten Spieler sagt ein Funk-Spotter Ziele an
  },
  opBild(b, fuer) {
    altBild.call(this, b, fuer); if (!this.spAn()) return; const sx = this.op.sx, sn = fuer === this.sniper, sp = fuer === sx.sp, o = turmAuge(); b.mo = 2;
    const voll = sp || (sn && sx.auto); // Entfernung und Lösung sieht nur der Spotter (oder der Sniper, wenn kein Mensch spottet)
    b.sx = { sp: sx.sp, auto: sx.auto, wd: voll ? [+sx.wind.w.toFixed(2), +sx.wind.v.toFixed(1)] : [0, 0], v: sx.v, eh: sx.eh, ew: sx.ew,
      mk: sx.mk.map(m => { const D = Math.hypot(m.x - o[0], o[1] - 0, m.z - o[2]), bl = ballistik(D, sx.v, this.spQuer(m.x, m.z)); return [m.nr, +m.x.toFixed(1), +m.z.toFixed(1), voll ? Math.round(D) : 0, Math.ceil(m.t), voll ? Math.round(bl.hoch) : null, voll ? -Math.round(bl.seite) : null]; }),
      lz: sx.lz && (sp || sn && sx.auto) ? [+sx.lz.dv.toFixed(2), +sx.lz.dh.toFixed(2), Math.ceil(sx.lz.t)] : null };
    { const zp = this.op.zp; if (zp) { b.sx.zp = { al: zp.al, n: zp.n.map(q => [+q.x.toFixed(1), +q.z.toFixed(1), +q.rot.toFixed(2), !q.lebt ? 4 : q.drin ? 3 : q.geh, q.typ]) }; b.op.vo = 0; b.op.po = []; b.op.an = null; b.op.mk = []; b.op.ts = []; } }
    if (sn && !sx.auto) for (const q of b.sp) { q.a = 0; } // der Sniper bekommt keine automatischen Markierungen mehr: Dafür ist der Spotter da
  },
});
