// Sniper Tower – Modus „Operation", Teil 2: Unterstützung des Snipers (Mörser, Patrouillen, Helikopter), Pistole und Messer der Angreifer, Sturm auf den Turm
import { Partie, K, klemme, hoehe, wDiff, buschBei, deckung } from './logik.js?v=0.39.0';
import { OP, imQuadrant } from './einsatz.js?v=0.39.0';

export const OP2 = { MOERSER: 2, MOERSER_PAUSE: 40, STREUUNG: 13, PATROUILLEN: 2, SOLDATEN: 4, HELI_T: 90, HELI_R: 10, PISTOLE: 12, STURM_T: 10, LEICHE_R: 7 };
const ab = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const heliRinge = () => [OP.RW + 12, (OP.RW + K.R) / 2, K.R - 12];

Object.assign(Partie.prototype, {
  opStart2() {
    Object.assign(this.op, { kl: 0, klDa: false, offenDa: false, mo: OP2.MOERSER, moT: 0, gr: [], pa: [], lei: [], he: null, heN: 1, paN: OP2.PATROUILLEN, kont: [], med: [], medN: this.schleicher().length < 6 ? 1 : 2, medT: 0 });
    for (const p of this.schleicher()) { p.pist = OP2.PISTOLE; p.pistT = 0; p.messT = 0; }
  },
  // Unterstützung kann der Sniper nicht anfordern, solange der Funktrupp seinen Funk stört
  opGestoert() { return this.op.hack.funk > 0; },
  // Treffer durch Soldaten oder Granaten: wie ein Schuss des Snipers
  opTreffer(q, toedlich) {
    if (!q.lebt) return 0;
    if (toedlich || q.wund > 0) { q.lebt = false; q.wund = 0; return 2; }
    q.wund = OP.WUND_T; q.h = 0; q.hilfe = 0; this.opSag(q, 'wund', true); return 1;
  },
  opSoldatTot(s, pat, von, leise) {
    if (!s.lebt) return; s.lebt = false; this.op.lei.push({ x: s.x, z: s.z, gef: false });
    if (von) { this.punkt(von, 5); this.opSag(von, 'soldat', true); }
    this.sende(null, { t: 'opSoldatTot', x: +s.x.toFixed(1), z: +s.z.toFixed(1), von: von ? von.id : null, leise: leise ? 1 : 0 });
    // ein Schuss mit Schalldämpfer ist leise, aber nicht lautlos: Kameraden ganz in der Nähe schrecken manchmal auf
    if (!leise) for (const o of pat.so) if (o.lebt && ab(o, s) < 9 && this.Z() < .45) { pat.alarm = Math.max(pat.alarm, 30); pat.ort = { x: s.x, z: s.z }; }
  },

  // Ist ein ganzer Trupp am Boden (verwundet oder raus)?
  opTruppUnten(t) { const L = this.schleicher().filter(p => p.tr === t); return L.length > 0 && !L.some(p => p.lebt && !(p.wund > 0)); },
  opNachricht2(id, m, p) {
    const op = this.op, sn = id === this.sniper, lauf = this.phase === 'sniper';
    if (!lauf) return;
    switch (m.t) {
      case 'medic': { const t = m.tr | 0; if (sn || t < 0 || t > 2 || !p.lebt || p.wund > 0 || p.tr === t || op.medN <= 0 || !this.opTruppUnten(t) || op.med.some(q => q.tr === t)) return;
        const L = this.schleicher().filter(q => q.tr === t), mx = L.reduce((a, q) => a + q.x, 0) / L.length, mz = L.reduce((a, q) => a + q.z, 0) / L.length, r = Math.hypot(mx, mz) || 1, rr = klemme(r, OP.RW + 6, K.R - 3), tx = mx * rr / r, tz = mz * rr / r, a = Math.atan2(tz, tx);
        op.medN--; op.med.push({ tr: t, x: Math.cos(a) * (K.R + 22), z: Math.sin(a) * (K.R + 22), tx, tz, rot: 0, da: false, t: 26, n: 0 }); this.sende(null, { t: 'opMedic', tr: t, x: +tx.toFixed(1), z: +tz.toFixed(1), von: id }); break; }
      case 'moerser': { if (!sn || op.mo <= 0 || op.moT > 0) return;
        const roh = Array.isArray(m.p) ? m.p.slice(0, 4) : [[m.x, m.z]], zl = []; for (const q of roh) { const qx = +(q && q[0]), qz = +(q && q[1]); if (isFinite(qx) && isFinite(qz) && Math.hypot(qx, qz) <= K.R) zl.push([qx, qz]); } if (!zl.length) return;
        if (this.opGestoert()) { this.sende(id, { t: 'opGestoert' }); return; }
        /* 12 Granaten in vier Salven zu je drei, reihum auf die Ziele verteilt, mit unregelmäßigen Pausen */
        op.mo--; op.moT = OP2.MOERSER_PAUSE; let t = 5; for (let sa = 0; sa < 4; sa++) { const zq = zl[sa % zl.length]; let tt = t; for (let i = 0; i < 3; i++) { const a = this.Z() * 6.2832, d = Math.sqrt(this.Z()) * OP2.STREUUNG; op.gr.push({ x: zq[0] + Math.cos(a) * d, z: zq[1] + Math.sin(a) * d, t: tt, pf: false }); tt += .35 + this.Z() * .9; } t = tt + 1.8 + this.Z() * 3.6; }
        const x = zl[0][0], z = zl[0][1];
        this.sende(id, { t: 'opMoerserRuf', x, z }); break; }
      case 'patrouille': { const x = +m.x, z = +m.z, r = Math.hypot(x, z); if (!sn || !isFinite(r) || op.paN <= 0) return; if (this.opGestoert()) { this.sende(id, { t: 'opGestoert' }); return; }
        const rr = klemme(r, OP.RW + 9, K.R - 6), f = rr / (r || 1), tx = x * f, tz = z * f, a = Math.atan2(tz, tx);
        op.paN--; op.pa.push({ x: Math.cos(a) * (K.R + 22), z: Math.sin(a) * (K.R + 22), tx, tz, rot: Math.atan2(-Math.cos(a), -Math.sin(a)), da: false, t: 0, alarm: 0, ort: null, sack: false, so: [] });
        this.sende(null, { t: 'opPatrouille', x: +tx.toFixed(1), z: +tz.toFixed(1) }); break; }
      case 'heli': { const i = klemme(m.ring | 0, 0, 2), r = heliRinge()[i]; if (!sn) return;
        if (op.he) { op.he.rz = r; op.he.ring = i; return; }
        if (op.heN <= 0) return; if (this.opGestoert()) { this.sende(id, { t: 'opGestoert' }); return; }
        op.heN--; const a = this.Z() * 6.2832; op.he = { a, r: K.R + 40, rz: r, ring: i, t: OP2.HELI_T }; this.sende(null, { t: 'opHeli', ring: i }); break; }
      case 'pistole': { if (sn || !p.lebt || p.wund > 0 || !(p.pist > 0) || p.pistT > 0 || !Array.isArray(m.d) || m.d.length !== 3 || !m.d.every(v => typeof v === 'number' && isFinite(v))) return;
        const L = Math.hypot(m.d[0], m.d[1], m.d[2]); if (!(L > 0)) return; const d = [m.d[0] / L, m.d[1] / L, m.d[2] / L], o = [p.x, hoehe(p.x, p.z) + (p.h === 2 ? 1.4 : p.h === 1 ? .9 : .35), p.z];
        p.pist--; p.pistT = .45; p.still = 0;
        let best = null, bt = 45, bp = null;
        for (const pat of op.pa) for (const s of pat.so) { if (!s.lebt) continue; const vx = s.x - o[0], vy = hoehe(s.x, s.z) + .95 - o[1], vz = s.z - o[2], t = vx * d[0] + vy * d[1] + vz * d[2]; if (t < .5 || t > bt) continue; const ex = vx - d[0] * t, ey = vy - d[1] * t, ez = vz - d[2] * t; if (Math.hypot(ex, ez) < .5 && Math.abs(ey) < 1) { best = s; bt = t; bp = pat; } }
        this.sende(null, { t: 'opPistole', id, x: +p.x.toFixed(1), z: +p.z.toFixed(1), p: [+(o[0] + d[0] * bt).toFixed(1), +(o[1] + d[1] * bt).toFixed(1), +(o[2] + d[2] * bt).toFixed(1)], treffer: best ? 1 : 0 });
        if (best) this.opSoldatTot(best, bp, p, false);
        else for (const pat of op.pa) for (const s of pat.so) if (s.lebt && ab(s, p) < 14 && this.Z() < .35) { pat.alarm = Math.max(pat.alarm, 25); pat.ort = { x: p.x, z: p.z }; }
        break; }
      case 'messer': { if (sn || !p.lebt || p.wund > 0 || p.messT > 0) return; p.messT = 1;
        let best = null, bp = null; for (const pat of op.pa) for (const s of pat.so) if (s.lebt && ab(s, p) < 2 && (!best || ab(s, p) < ab(best, p))) { best = s; bp = pat; }
        if (best) { p.still = 0; this.opSoldatTot(best, bp, p, true); } else this.sende(id, { t: 'opMesserLeer' });
        break; }
    }
  },

  opTick2(dt, A) {
    const op = this.op, fit = p => p.lebt && !(p.wund > 0), sn = this.sniper;
    for (const p of A) { if (p.pistT > 0) p.pistT -= dt; if (p.messT > 0) p.messT -= dt; }
    for (let i = op.kont.length - 1; i >= 0; i--) { op.kont[i].t -= dt; if (op.kont[i].t <= 0) op.kont.splice(i, 1); }
    // Mörser: ungenau, aber wer nah am Einschlag liegt, ist verwundet oder raus
    if (op.moT > 0) op.moT -= dt;
    for (let i = op.gr.length - 1; i >= 0; i--) { const g = op.gr[i]; g.t -= dt;
      if (!g.pf && g.t < 1.6) { g.pf = true; this.sende(null, { t: 'opPfeif', x: +g.x.toFixed(1), z: +g.z.toFixed(1) }); }
      if (g.t > 0) continue; op.gr.splice(i, 1);
      const opfer = [];
      for (const p of A) { if (!p.lebt) continue; const d = ab(p, g); if (d < 5.5) { const e = this.opTreffer(p, d < 2.2); if (e) { opfer.push([p.id, e]); this.punkt(this.sp.get(sn), K.P_TREFFER); op.tr++; } } }
      for (const pat of op.pa) for (const s of pat.so) if (s.lebt && ab(s, g) < 4) this.opSoldatTot(s, pat, null, true);
      const an = op.an; if (an && an.bau >= 1 && ab(an, g) < 4.5) { const war = an.ok; an.ok = false; an.halt = 0; an.w = (an.w + 60 + Math.floor(this.Z() * 180)) % 360; op.st = false; if (war) this.sende(null, { t: 'opAntenneAus' }); }
      for (let k = this.minen.length - 1; k >= 0; k--) if (ab(this.minen[k], g) < 4) this.minen.splice(k, 1);
      this.rehSchreck(g.x, g.z); this.sende(null, { t: 'opEinschlag', x: +g.x.toFixed(1), z: +g.z.toFixed(1), opfer });
    }
    // Sanitätsfahrzeug: fährt zum ausgefallenen Trupp, zwei Sanitäter helfen einem nach dem anderen wieder auf
    for (let i = op.med.length - 1; i >= 0; i--) { const md = op.med[i];
      if (!md.da) { const dx = md.tx - md.x, dz = md.tz - md.z, d = Math.hypot(dx, dz), v = 9 * dt; if (d <= v + .5) { md.x = md.tx; md.z = md.tz; md.da = true; this.sende(null, { t: 'opMedicDa', tr: md.tr }); } else { md.x += dx / d * v; md.z += dz / d * v; md.rot = Math.atan2(dx, dz); } continue; }
      md.t -= dt; md.n -= dt;
      if (md.n <= 0) { md.n = 4; const L = A.filter(p => p.tr === md.tr), w = L.find(p => p.lebt && p.wund > 0 && ab(p, md) < 30) || (op.vo > 0 ? L.find(p => !p.lebt) : null);
        if (w) { if (!w.lebt) { op.vo--; const a = this.Z() * 6.2832; w.x = md.x + Math.cos(a) * 2.5; w.z = md.z + Math.sin(a) * 2.5; w.lebt = true; w.ob = null; this.sende(w.id, { t: 'opNeu', x: w.x, z: w.z, medic: 1 }); } w.wund = 0; w.hilfe = 0; w.h = 0; w.still = 0; this.sende(null, { t: 'opVersorgt', id: w.id, von: null }); } }
      if (md.t <= 0) { op.med.splice(i, 1); this.sende(null, { t: 'opMedicWeg' }); } }
    // Bots rufen den Sanitätstransport für einen ausgefallenen Trupp
    if (op.medN > 0) { op.medT -= dt; if (op.medT <= 0) { op.medT = 3; for (const t of [0, 1, 2]) if (this.opTruppUnten(t) && !op.med.some(q => q.tr === t)) { const rufer = A.find(p => p.bot && p.tr !== t && p.lebt && !(p.wund > 0)); if (rufer && this.Z() < .5) { this.opNachricht2(rufer.id, { t: 'medic', tr: t }, rufer); break; } } } }
    // Patrouillen
    for (const pat of op.pa) this.opPatrouilleTick(pat, dt, A);
    // Leichen: findet ein Soldat einen toten Kameraden, wird Alarm geschlagen und der Fundort dem Sniper gemeldet
    for (const l of op.lei) { if (l.gef) continue; for (const pat of op.pa) { if (!pat.da) continue; const s = pat.so.find(o => o.lebt && ab(o, l) < OP2.LEICHE_R); if (s) { l.gef = true; pat.alarm = 75; pat.ort = { x: l.x, z: l.z }; this.sende(null, { t: 'opLeiche', x: +l.x.toFixed(1), z: +l.z.toFixed(1) }); break; } } }
    // Helikopter: kreist auf dem gewählten Ring, sein Lichtkegel markiert, wer nicht unter einem Busch oder im Rauch liegt
    const he = op.he;
    if (he) { he.t -= dt; he.r += (he.rz - he.r) * Math.min(1, dt * .5); he.a += 11 / Math.max(20, he.r) * dt;
      const lx = Math.cos(he.a) * he.r, lz = Math.sin(he.a) * he.r;
      if (!(op.hack.licht > 0 && Math.sin(op.t0 * 2.1) > -.3)) for (const p of A) { if (!p.lebt || Math.hypot(p.x - lx, p.z - lz) > OP2.HELI_R) continue; if (buschBei(this.w, p.x, p.z) && p.still > 1.5) continue; if (this.opImRauch(p.x, p.z)) continue; if (!(p.gesehen > 0)) this.sende(p.id, { t: 'opLicht' }); p.gesehen = Math.max(p.gesehen || 0, 3); }
      if (he.t <= 0) { op.he = null; this.sende(null, { t: 'opHeliWeg' }); } }
    // Sturm auf den Turm: erst wenn alles steht, dann zehn Sekunden am Turmfuß (die Leiter hoch)
    if (this.opOffen()) {
      if (!op.offenDa) { op.offenDa = true; this.sende(null, { t: 'opOffen' }); }
      const kl = A.filter(p => fit(p) && this.opKann(p, 2) && Math.hypot(p.x, p.z) < K.INNEN + 1.3 && p.still > .5);
      if (kl.length) { for (const p of kl) p.arb = true; if (!op.klDa) { op.klDa = true; this.sende(null, { t: 'opSturm', von: kl[0].id }); }
        op.kl = Math.min(1, op.kl + dt * Math.min(kl.length, 2) / OP2.STURM_T);
        if (op.kl >= 1) { this.punkt(kl[0], 30); this.erster = kl[0].id; this.schluss('schleicher', 'erreicht'); return true; } }
      else { op.kl = Math.max(0, op.kl - dt * .15); if (op.kl <= 0) op.klDa = false; }
    } else op.offenDa = false;
    return false;
  },

  opPatrouilleTick(pat, dt, A) {
    const op = this.op, fit = p => p.lebt && !(p.wund > 0);
    if (!pat.da) { // Anfahrt vom Kartenrand
      const dx = pat.tx - pat.x, dz = pat.tz - pat.z, d = Math.hypot(dx, dz), v = 9 * dt;
      if (d <= v + .5) { pat.x = pat.tx; pat.z = pat.tz; pat.da = true; pat.t = 0;
        for (let i = 0; i < OP2.SOLDATEN; i++) { const a = i * 1.57 + .6; pat.so.push({ x: pat.x + Math.cos(a) * 2.4, z: pat.z + Math.sin(a) * 2.4, rot: a, lebt: true, zx: null, zz: null, w: this.Z() * 2, ziel: null, zt: 1, fe: 0, halt: i < 2 }); }
        this.sende(null, { t: 'opAbgesessen', x: +pat.x.toFixed(1), z: +pat.z.toFixed(1) }); }
      else { pat.x += dx / d * v; pat.z += dz / d * v; pat.rot = Math.atan2(dx, dz); }
      // wer vor dem Fahrzeug liegt, wird gesehen
      for (const p of A) if (fit(p) && ab(p, pat) < 7) { p.gesehen = Math.max(p.gesehen || 0, 3); }
      return;
    }
    pat.t += dt; if (pat.alarm > 0) pat.alarm -= dt;
    if (!pat.sack && pat.t > 50 && pat.so.some(s => s.lebt && s.halt)) { pat.sack = true; this.sende(null, { t: 'opStellung', x: +pat.x.toFixed(1), z: +pat.z.toFixed(1) }); }
    const alarm = pat.alarm > 0, mitte = alarm && pat.ort ? pat.ort : pat, radius = alarm ? 30 : 18, nacht = this.tag === 'nacht' ? .75 : 1;
    for (const s of pat.so) {
      if (!s.lebt) continue; if (s.fe > 0) s.fe -= dt;
      // Sehen
      let zl = s.ziel ? this.sp.get(s.ziel) : null; if (zl && (!zl.lebt || ab(zl, s) > 38)) { zl = null; s.ziel = null; }
      if (!zl) for (const p of A) { if (!p.lebt || p.luft > 0) continue; const d = ab(p, s);
        let weit = p.h === 2 ? 17 : p.h === 1 ? 11 : p.wund > 0 ? 4.5 : p.still < 1 ? 8 : 3;
        if (buschBei(this.w, p.x, p.z)) weit *= .55; if (this.opImRauch(p.x, p.z) || op.ra.some(r => ab(r, p) < OP.RAUCH_R)) weit *= .3;
        weit *= nacht * (alarm ? 1.5 : 1) * (s.halt && pat.sack ? 1.2 : 1);
        // nach hinten sehen sie schlechter: wer sich von hinten nähert, kommt näher heran
        const blick = Math.abs(wDiff(Math.atan2(p.x - s.x, p.z - s.z), s.rot)); if (blick > 1.7 && !alarm) weit *= .5;
        if (d < weit) { s.ziel = p.id; zl = p; s.zt = 1 + this.Z() * .8; pat.alarm = Math.max(pat.alarm, 40); pat.ort = { x: p.x, z: p.z }; p.gesehen = Math.max(p.gesehen || 0, 6); op.kont.push({ x: p.x, z: p.z, t: 12 }); if (op.kont.length > 6) op.kont.shift(); this.sende(null, { t: 'opKontakt', x: +p.x.toFixed(1), z: +p.z.toFixed(1), id: p.id }); break; } }
      if (zl) { // stehen bleiben, zielen, schießen
        s.rot = Math.atan2(zl.x - s.x, zl.z - s.z); zl.gesehen = Math.max(zl.gesehen || 0, 2); s.zt -= dt;
        if (s.zt <= 0) { s.zt = 1.3 + this.Z() * 1.2; s.fe = .15; const d = ab(zl, s), trifft = this.Z() < klemme(.36 - d / 80, .07, .32) * (zl.h === 0 ? .7 : 1); let e = 0; if (trifft) e = this.opTreffer(zl, false);
          this.sende(null, { t: 'opSoldatSchuss', x: +s.x.toFixed(1), z: +s.z.toFixed(1), tx: +zl.x.toFixed(1), tz: +zl.z.toFixed(1), treffer: e ? zl.id : null, wund: e === 1 ? 1 : 0 }); }
        continue; }
      // Suchen oder Stellung halten
      if (s.halt && !alarm) { const hx = pat.x + Math.cos(s.w) * 3, hz = pat.z + Math.sin(s.w) * 3, d = Math.hypot(hx - s.x, hz - s.z); if (d > .6) { const v = Math.min(1.5 * dt, d); s.x += (hx - s.x) / d * v; s.z += (hz - s.z) / d * v; s.rot = Math.atan2(hx - s.x, hz - s.z); } else { s.umT = (s.umT || 0) - dt; if (s.umT <= 0) { s.umT = 3 + this.Z() * 4; s.rot = this.Z() * 6.2832; } } continue; }
      if (s.zx == null || s.warte > 0) { if (s.warte > 0) { s.warte -= dt; if (this.Z() < dt * .6) s.rot += (this.Z() - .5) * 2; if (s.warte > 0) continue; }
        const a = this.Z() * 6.2832, d = 4 + this.Z() * radius; let x = mitte.x + Math.cos(a) * d, z = mitte.z + Math.sin(a) * d; const r = Math.hypot(x, z); if (r > K.R - 2) { x *= (K.R - 2) / r; z *= (K.R - 2) / r; } if (r < OP.RW + 4) { x *= (OP.RW + 4) / (r || 1); z *= (OP.RW + 4) / (r || 1); } s.zx = x; s.zz = z; }
      const dx = s.zx - s.x, dz = s.zz - s.z, d = Math.hypot(dx, dz), v = (alarm ? 2.7 : 1.5) * dt;
      if (d < .7) { s.zx = null; s.warte = alarm ? .6 + this.Z() : 2 + this.Z() * 3.5; } else { s.x += dx / d * Math.min(v, d); s.z += dz / d * Math.min(v, d); s.rot = Math.atan2(dx, dz); }
    }
  },

  // Bots der Angreifer gegenüber Soldaten: verstecken, von hinten mit dem Messer, entdeckt mit der Pistole
  opBotSoldat(p, b, dt) {
    const op = this.op; let s = null, sp = null; for (const pat of op.pa) for (const o of pat.so) if (o.lebt && (!s || ab(o, p) < ab(s, p))) { s = o; sp = pat; }
    if (!s) return false; const d = ab(s, p); if (d > 13) { b.solT = 0; return false; }
    if (s.ziel === p.id || (sp.alarm > 0 && d < 9)) { this.opSag(p, 'kontakt'); b.pT = (b.pT || 0) - dt; if (b.pT <= 0 && p.pist > 0) { b.pT = 1.1 + this.Z(); const dx = s.x - p.x, dz = s.z - p.z, dy = hoehe(s.x, s.z) + .95 - hoehe(p.x, p.z) - .35, st = this.Z() < .45 ? 0 : 1.2; this.opNachricht2(p.id, { t: 'pistole', d: [dx + (this.Z() - .5) * st, dy, dz + (this.Z() - .5) * st] }, p); } return true; }
    if (d < 1.9) { if (this.Z() < dt * 1.2) this.opNachricht2(p.id, { t: 'messer' }, p); return true; }
    b.solT = (b.solT || 0) + dt;
    if (b.solT > 9 && d < 9 && p.mut > .45) { const dx = s.x - p.x, dz = s.z - p.z, v = K.V_LANGSAM * dt; this.pos(p.id, p.x + dx / d * v, p.z + dz / d * v, Math.atan2(dx, dz), 0, false); return true; }
    if (d < 8) this.opSag(p, 'feind');
    return d < 8;
  },
  // Der Bot-Sniper fordert Unterstützung an
  opSniperBot2() {
    const op = this.op, id = this.sniper, A = this.schleicher(); if (this.opGestoert()) return;
    if (op.paN > 0 && op.t0 > 45 && this.Z() < .012) { let x, z; if (op.ping) { x = Math.cos(op.ping.w) * op.ping.d; z = Math.sin(op.ping.w) * op.ping.d; } else if (op.an && op.an.bau > .2) { x = op.an.x + (this.Z() - .5) * 14; z = op.an.z + (this.Z() - .5) * 14; } else { const a = this.Z() * 6.2832, r = OP.RW + 15 + this.Z() * (K.R - OP.RW - 30); x = Math.cos(a) * r; z = Math.sin(a) * r; } this.opNachricht2(id, { t: 'patrouille', x, z }); }
    if (op.mo > 0 && op.moT <= 0) { const m = A.find(p => p.lebt && p.gesehen > 1 && Math.hypot(p.x, p.z) > OP.RW + 6); if (m && this.Z() < .05) this.opNachricht2(id, { t: 'moerser', x: m.x, z: m.z }); else if (op.an && op.an.bau > .3 && !op.an.ok && this.Z() < .012) this.opNachricht2(id, { t: 'moerser', x: op.an.x, z: op.an.z }); }
    if (op.heN > 0 && op.t0 > 140 && this.Z() < .006) this.opNachricht2(id, { t: 'heli', ring: Math.floor(this.Z() * 3) });
  },

  opBild2(b, fuer) {
    const op = this.op, sn = fuer === this.sniper, r1 = v => +v.toFixed(1), o = b.op, ich = this.sp.get(fuer);
    o.kl = +op.kl.toFixed(2); o.mz = [op.mo, Math.max(0, Math.ceil(op.moT)), op.paN, op.heN];
    o.gr = sn ? op.gr.map(g => [r1(g.x), r1(g.z)]) : [];
    o.pa = op.pa.map(p => [r1(p.x), r1(p.z), +p.rot.toFixed(2), p.da ? 1 : 0, p.alarm > 0 ? 1 : 0, p.sack ? 1 : 0]);
    o.so = []; for (const p of op.pa) for (const s of p.so) o.so.push([r1(s.x), r1(s.z), +s.rot.toFixed(2), s.lebt ? 1 : 0, s.fe > 0 ? 1 : 0, s.ziel ? 1 : 0]);
    o.lei = op.lei.filter(l => l.gef).map(l => [r1(l.x), r1(l.z)]);
    o.he = op.he ? [r1(Math.cos(op.he.a) * op.he.r), r1(Math.sin(op.he.a) * op.he.r), Math.ceil(op.he.t), op.he.ring] : null;
    o.ko = sn ? op.kont.map(k => [r1(k.x), r1(k.z)]) : [];
    o.md = op.med.map(q => [r1(q.x), r1(q.z), +q.rot.toFixed(2), q.da ? 1 : 0, q.tr]); o.mn = op.medN; o.tu = [0, 1, 2].map(t => this.opTruppUnten(t) ? 1 : 0);
    for (const q of b.sp) { const p = this.sp.get(q.id); if (p && q.id !== this.sniper) q.pi = p.pist | 0; }
  },
});

export function sauberOp2(o, n) {
  const z = (v, a = 0, lo = -1e4, hi = 1e4) => { v = +v; return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : a; }, liste = (l, anz, f) => Array.isArray(l) ? l.slice(0, anz).filter(Array.isArray).map(f) : [];
  n.kl = z(o.kl, 0, 0, 1); n.mz = Array.isArray(o.mz) ? [0, 1, 2, 3].map(i => Math.round(z(o.mz[i], 0, 0, 99))) : [0, 0, 0, 0];
  n.gr = liste(o.gr, 9, q => [z(q[0]), z(q[1])]); n.pa = liste(o.pa, 2, q => [z(q[0]), z(q[1]), z(q[2], 0, -7, 7), q[3] ? 1 : 0, q[4] ? 1 : 0, q[5] ? 1 : 0]);
  n.so = liste(o.so, 8, q => [z(q[0]), z(q[1]), z(q[2], 0, -7, 7), q[3] ? 1 : 0, q[4] ? 1 : 0, q[5] ? 1 : 0]); n.lei = liste(o.lei, 8, q => [z(q[0]), z(q[1])]);
  n.he = Array.isArray(o.he) ? [z(o.he[0]), z(o.he[1]), Math.round(z(o.he[2], 0, 0, 999)), Math.round(z(o.he[3], 0, 0, 2))] : null; n.ko = liste(o.ko, 6, q => [z(q[0]), z(q[1])]);
  n.md = liste(o.md, 3, q => [z(q[0]), z(q[1]), z(q[2], 0, -7, 7), q[3] ? 1 : 0, Math.round(z(q[4], 0, 0, 2))]); n.mn = Math.round(z(o.mn, 0, 0, 9)); n.tu = Array.isArray(o.tu) ? [0, 1, 2].map(i => o.tu[i] ? 1 : 0) : [0, 0, 0];
  return n;
}
