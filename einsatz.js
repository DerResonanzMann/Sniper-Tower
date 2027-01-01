// Sniper Tower – Modus „Operation": Echtzeit-Einsatz mit drei Trupps. Läuft beim Host als Teil der Partie.
import { Partie, K, HOEHE, klemme, hoehe, wDiff, bewege, deckung, buschBei } from './logik.js?v=0.53.3';

export const OP = { T_VOR: 75, RW: 16, POST_T: 20, BAU_T: 30, DRAHT_T: 12, RAEUM_T: 5, HILFE_T: 8, WUND_T: 50, WELLE: 60, RAUCH_R: 8, RAUCH_T: 40, MELDER_R: 9, LEUCHT_R: 32 };
// Farben der Trupps: Aufklärung blau, Funk gelb, Sturm rot
export const TRUPP_FARBE = ['#6fc3ff', '#ffb300', '#ff7a5c'];
export const PERKS = ['sperre', 'melder', 'stachel', 'waerme', 'beob', 'hart'];
// Viertel der Karte: 0 Nord, 1 Ost, 2 Süd, 3 West (Norden ist -z)
export const opQuadrant = q => [-Math.PI / 2, 0, Math.PI / 2, Math.PI][q & 3];
export const imQuadrant = (x, z, q) => q != null && q >= 0 && Math.abs(wDiff(Math.atan2(z, x), opQuadrant(q))) < Math.PI / 4;
// Der Draht um den Turm hält alle draußen, bis er durchtrennt ist; dann führt nur die Lücke hinein
export function opMinR(drOk, drW, x, z) {
  const r = Math.hypot(x, z);
  if (r < OP.RW - .3) return K.INNEN;
  if (drOk && Math.abs(wDiff(Math.atan2(z, x), drW)) < .3) return K.INNEN;
  return OP.RW + .4;
}
const abstand = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Abstand eines Punkts zur Strecke Turm → Ziel (für Rauch in der Sichtlinie)
function streckeAbstand(px, pz, x, z) {
  const l2 = x * x + z * z || 1, t = klemme((px * x + pz * z) / l2, 0, 1);
  return Math.hypot(px - x * t, pz - z * t);
}

Object.assign(Partie.prototype, {
  opAn() { return !!(this.opt && this.opt.mo && this.op); },
  // Jeder Trupp hat seine Aufgaben; fällt ein Trupp ganz aus, dürfen die anderen einspringen
  /* Ein Trupp ist „stark", solange mindestens zwei seiner Leute (bei Ein-Mann-Trupps: einer) einsatzfähig sind. Ist er es nicht, dürfen die anderen Trupps seine Aufgabe übernehmen – sonst hängt der ganze Einsatz an einem Trupp, der immer wieder am Boden liegt. */
  opStark(tr) { const L = this.schleicher().filter(q => q.tr === tr); let n = 0; for (const q of L) if (q.lebt && !(q.wund > 0)) n++; return L.length > 0 && n >= Math.min(2, L.length); },
  opKann(p, tr) { return !!p && (p.tr === tr || !this.opStark(tr)); },
  opOffen() { const op = this.op; return op.po.every(q => q.ok) && !!op.an && op.an.ok; },
  opImRauch(x, z) { for (const r of this.op.ra) if (r.t < OP.RAUCH_T - 2.5 && streckeAbstand(r.x, r.z, x, z) < OP.RAUCH_R * .8) return true; return false; },

  opStart() {
    const n = this.schleicher().length;
    const op = this.op = { an: null, grad: Math.floor(this.Z() * 360), gradBekannt: false, po: [], dr: { f: 0, ok: false, w: 0 }, ra: [], me: [], pk: [], sq: null, vo: Math.max(4, 2 * n), we: OP.WELLE, tr: 0, le: 0, dn: 0, wa: 0, zg: 0, lz: null, st: false, mk: [], rs: 0, t0: 0, beobT: 20, botT: 3, ziel: null, vorDa: false, antT: 30, antSchuss: 0, fz: n <= 1 ? .5 : n < 4 ? .7 : 1 }; // kleine Teams brauchen für jede Aufgabe weniger Zeit
    const anz = n < 9 ? 2 : 3, a0 = this.Z() * 6.2832, innen = K.GR[K.GR.length - 1];
    for (let i = 0; i < anz; i++) { const a = a0 + i * (n < 4 ? .8 : 1.15) + (this.Z() - .5) * .4, r = innen + 14 + this.Z() * Math.max(6, K.R - innen - 34); op.po.push(this.opFrei({ x: r * Math.cos(a), z: r * Math.sin(a), f: 0, ok: false })); }
    for (const p of this.schleicher()) { p.tr = null; p.trFest = false; p.wund = 0; p.hilfe = 0; p.rauch = 0; p.still = 0; p.ob = null; p.sperrT = 0; }
    this.opTrupps(); op.sp = [null, null, null];
    { const b0 = this.Z() * 6.2832, dreh = this.Z() < .5 ? 1 : -1; op.sp0 = [0, 1, 2].map(t => ({ a: b0 + dreh * t * 2.0944, r: K.GR[0] + 4 + this.Z() * Math.max(1, K.R - K.GR[0] - 9) })); } // drei Landepunkte: jede Partie woanders, immer 120 Grad auseinander
    for (const p of this.schleicher()) p.bereit = false; this.opLande();
    op.ant = {}; op.hack = { licht: 0, funk: 0, ortung: 0 }; op.hackP = { licht: 0, funk: 0, ortung: 0 }; if (this.opStart2) this.opStart2();
    this.runde = 1; this.schuesse = klemme(6 * n, 20, 100); this.phase = 'spawn'; this.t = OP.T_VOR; this.plan = [];
  },
  // Trupps verteilen: Menschen behalten ihre Wahl, Bots füllen die Lücken
  opTrupps() {
    const A = this.schleicher(), n = A.length, gl = Math.floor(n / 3), rest = n - 3 * gl, soll = n < 4 ? [Math.floor(n / 2), 0, n - Math.floor(n / 2)] : [gl + (rest > 1 ? 1 : 0), gl, gl + (rest > 0 ? 1 : 0)]; /* gleich große Trupps: bei neun Angreifern drei je Trupp */
    const ist = [0, 0, 0];
    for (const p of A) if (p.trFest && p.tr != null) { if (n < 4 && p.tr === 1) p.tr = 0; ist[p.tr]++; }
    for (const p of A) if (!(p.trFest && p.tr != null)) { let best = 2, luecke = -1e9; for (const t of [2, 0, 1]) { const l = soll[t] - ist[t]; if (l > luecke) { luecke = l; best = t; } } p.tr = best; ist[best]++; }
  },
  // Jeder Trupp startet gemeinsam an einem Punkt: der letzte Tipp eines Mitglieds gilt für alle
  /* Aufklärung mit Grund: Der Betroffene erfährt, wodurch er sichtbar wurde und wie lange es anhält. */
  opSieht(p, sek, g) { const neu = !(p.gesehen > 0); p.gesehen = Math.max(p.gesehen || 0, sek); if (neu || !(p.aufS > 0) || p.aufG !== g) { p.aufS = 1; p.aufG = g; this.sende(p.id, { t: 'opAuf', g, s: +p.gesehen.toFixed(1), neu: neu ? 1 : 0 }); } },
  /* Ziele dürfen nicht in einem Haus liegen (Karte Dorf): schrittweise nach außen schieben, bis der Punkt frei ist */
  opFrei(o) { const ml = this.w.mauern; if (!ml || !ml.length) return o; const drin = () => ml.some(m => m.haus != null && o.x > m.x0 - 2 && o.x < m.x1 + 2 && o.z > m.z0 - 2 && o.z < m.z1 + 2); for (let i = 0; i < 20 && drin(); i++) { const r = Math.hypot(o.x, o.z) || 1, f = Math.min(K.R - 3, r + 2.5) / r, dreh = r + 2.5 > K.R - 3 ? .12 : 0, a = Math.atan2(o.z, o.x) + dreh, rr = r * f; o.x = rr * Math.cos(a); o.z = rr * Math.sin(a); } return o; },
  opSpawn(p, x, z) {
    const nur2 = this.schleicher().length < 4; let best = -1, d = 1e9; this.op.sp.forEach((q, t) => { if (!q || (nur2 && t === 1)) return; const e = Math.hypot(q.x - x, q.z - z); if (e < d) { d = e; best = t; } }); // Tipp auf die Karte: der nächste Landepunkt zählt, damit ist auch der Trupp gewählt
    if (best >= 0) this.opWechsel(p, best);
  },
  // Jeder Trupp kommt von einer anderen Seite: mindestens 1,5 rad (86 Grad) zwischen den Startpunkten
  opAbstand(t, r, a) {
    const op = this.op, andere = [], sperr = op.sq != null && op.pk.includes('sperre') ? opQuadrant(op.sq) : null; for (let k = 0; k < 3; k++) { const q = op.sp[k]; if (k !== t && q) andere.push(Math.atan2(q.z, q.x)); }
    for (const MIN of [1.5, 1.15, .85, .5]) { const frei = w => andere.every(o => Math.abs(wDiff(w, o)) >= MIN) && (sperr == null || Math.abs(wDiff(w, sperr)) > Math.PI / 4 + .2); let ok = frei(a);
      if (!ok) for (let d = .05; d <= Math.PI; d += .05) { if (frei(a + d)) { a += d; ok = true; break; } if (frei(a - d)) { a -= d; ok = true; break; } }
      if (ok) break; }
    return this.opFrei({ x: r * Math.cos(a), z: r * Math.sin(a) });
  },
  /* Landepunkte aus den festen Richtungen neu setzen (weicht nur dem Sperrgebiet des Snipers aus) */
  opLande() { const op = this.op; op.sp = [null, null, null]; for (const t of [0, 1, 2]) { op.sp[t] = this.opAbstand(t, op.sp0[t].r, op.sp0[t].a); this.opStellen(t); } },
  /* Trupp wechseln: nur bis der Hubschrauber abhebt (22 s vor dem Einsatz) */
  opWechsel(p, n) { if (this.t <= 22 || n < 0 || n > 2) return; const neu = this.schleicher().length < 4 && n === 1 ? 0 : n, alt = p.tr; p.trFest = true; if (alt === neu) return; const A = this.schleicher(), tausch = A.find(q => q.bot && q.tr === neu && !q.trFest); p.tr = neu; if (tausch && alt != null) tausch.tr = alt; else if (alt != null && A.length >= 9 && A.filter(q => q.tr === alt).length < 3) { p.tr = alt; this.sende(p.id, { t: 'opVoll' }); return; } /* Trupps bleiben gleich groß: Ein Bot wechselt im Gegenzug; ohne Bot zum Tauschen bleibt man, wenn der alte Trupp sonst unter drei fiele */ if (alt != null) this.opStellen(alt); this.opStellen(neu); },
  opStellen(t) {
    const pt = this.op.sp[t]; if (!pt) return; let i = 0;
    for (const p of this.schleicher()) { if (p.tr !== t) continue; const w = i * 2.4, d = i ? 1.5 + .45 * Math.floor((i - 1) / 5) + (i % 2) * .3 : 0; p.x = pt.x + Math.cos(w) * d; p.z = pt.z + Math.sin(w) * d; p.rot = Math.atan2(-p.x, -p.z); p.spawn = true; bewege(this.w, p, 0, 0, K.GR[0]); i++; }
  },
  // Startpunkt für einen Trupp ohne Menschen (oder ohne Wahl): auf der Seite der Posten
  opBotStart(t) {
    const op = this.op, q = op.po[Math.floor(this.Z() * op.po.length)], a = Math.atan2(q.z, q.x) + [0, 1.6, -1.6][t] + (this.Z() - .5) * (t === 0 ? .4 : .7), r = K.GR[0] + 3 + this.Z() * Math.max(1, K.R - K.GR[0] - 7);
    op.sp[t] = this.opAbstand(t, r, a); this.opStellen(t);
  },
  // Jedes Mitglied eines Trupps hat an jeder Aufgabe seinen eigenen Anteil. Erst wenn alle Anteile fertig sind, ist die Aufgabe erledigt.
  // Wer seinen Teil geschafft hat, kann nur für ausgefallene Kameraden einspringen (halb so schnell). Gibt den Gesamtfortschritt zurück.
  opAnteil(key, tr, da, dt, dauer) {
    const op = this.op, A = this.schleicher(), map = op.ant[key] || (op.ant[key] = {}), fit = p => p.lebt && !(p.wund > 0);
    let liste = A.filter(p => p.tr === tr); if (!liste.some(p => p.lebt)) liste = da.slice(); for (const p of da) if (!liste.includes(p)) liste.push(p);
    const n = Math.max(1, liste.length), ziel = 1 / n, zeit = dauer * (n >= 2 ? .5 : 1);
    for (const p of da) { const own = map[p.id] || 0;
      if (own < ziel) map[p.id] = Math.min(ziel, own + ziel * dt / zeit);
      else { const m = liste.find(q => !fit(q) && (map[q.id] || 0) < ziel); if (m) map[m.id] = Math.min(ziel, (map[m.id] || 0) + ziel * dt / zeit * .5); }
      p.anteil = Math.min(1, (map[p.id] || 0) / ziel); }
    let f = 0; for (const p of liste) f += Math.min(ziel, map[p.id] || 0); return Math.min(1, f + 1e-6);
  },
  opVor(dt) {
    const op = this.op, sn = this.sp.get(this.sniper), menschen = this.schleicher().filter(p => !p.bot);
    this.t -= dt;
    if (sn && sn.bot && !op.vorDa && this.t < OP.T_VOR - 2) { op.vorDa = true; this.opBotVor(); }
    if (sn && sn.bot && !menschen.length && this.t > 2.5) this.t = 2.5;
    if (menschen.length && menschen.every(p => p.bereit) && (sn && (sn.bot || op.snBereit)) && this.t > 22) this.t = 22; // alle bereit: der Hubschrauber hebt ab
    if (this.t <= 0) this.opEinsatz();
  },
  opEinsatz() {
    const op = this.op, innen = K.GR[K.GR.length - 1];
    this.opTrupps();
    if (op.sq != null && !op.pk.includes('sperre')) op.sq = null;
    if (op.sq != null) { const c = opQuadrant(op.sq); this.sek3 = c - Math.PI / 8; this.sek4 = c + Math.PI / 8; }
    const raus = o => { if (op.sq == null || !imQuadrant(o.x, o.z, op.sq)) return; const c = opQuadrant(op.sq), a = Math.atan2(o.z, o.x), r = Math.hypot(o.x, o.z), na = c + (wDiff(a, c) >= 0 ? 1 : -1) * (Math.PI / 4 + .22); o.x = r * Math.cos(na); o.z = r * Math.sin(na); };
    for (const q of op.po) raus(q);
    this.opLande(); const reihe = [0, 0, 0];
    for (const p of this.schleicher()) {
      if (!p.spawn) this.zufallsSpawn(p);
      raus(p); bewege(this.w, p, 0, 0, K.GR[0]);
      p.luft = 3.7 + (reihe[p.tr | 0]++) * 1.1; // nacheinander am Seil aus dem Hubschrauber
      Object.assign(p, { sa: Math.atan2(p.z, p.x), wund: 0, hilfe: 0, rauch: 2, still: 0, h: 0, auf: false, ob: null, sperrT: 0, gesehen: 0, lauf: 0, weg: 0, fertig: false, rot: Math.atan2(-p.x, -p.z) });
    }
    op.rs = op.pk.includes('stachel') ? (innen + (K.GR[Math.max(0, K.GR.length - 2)])) / 2 : 0;
    op.wa = op.pk.includes('waerme') ? 2 : 0;
    if (!op.pk.includes('melder')) op.me = [];
    this.phase = 'sniper'; this.t = klemme(this.opt.to || 12, 4, 30) * 60; this.finale = false; this.plan = []; this.laerm = [];
  },
  opRespawn(p) {
    const op = this.op; let a = p.sa != null ? p.sa : this.Z() * 6.2832;
    if (op.sq != null) { const c = opQuadrant(op.sq); if (Math.abs(wDiff(a, c)) < Math.PI / 4 + .15) a = c + (wDiff(a, c) >= 0 ? 1 : -1) * (Math.PI / 4 + .25); }
    const r = K.R - 4; p.x = r * Math.cos(a); p.z = r * Math.sin(a); p.rot = Math.atan2(-p.x, -p.z);
    bewege(this.w, p, 0, 0, K.GR[0]);
    Object.assign(p, { lebt: true, wund: 0, hilfe: 0, h: 0, still: 0, ob: null, sperrT: 0, gesehen: 0, luft: 3.7 });
    this.sende(p.id, { t: 'opNeu', x: p.x, z: p.z });
  },

  // ---------------------------------------------------------------- Bewegung und Schüsse
  opPos(p, x, z, rot, h, schnell) {
    const op = this.op;
    if (p.wund > 0 || p.luft > 0) return;
    const traegt = p.tr === 1 && !(op.an && op.an.bau >= 1);
    h = h === 2 && !traegt ? 2 : h === 3 ? 3 : 0; /* 3 = geduckt schleichen */
    let dx = x - p.x, dz = z - p.z; const d = Math.hypot(dx, dz), r0 = Math.hypot(p.x, p.z);
    let max = h === 2 ? 1.6 : traegt ? .55 : .7; if (h === 3) max = traegt ? .5 : .6;
    const imDraht = op.rs && Math.abs(r0 - op.rs) < 1.6;
    if (imDraht) max = .22;
    if (d > max) { dx *= max / d; dz *= max / d; }
    const ax = p.x, az = p.z;
    bewege(this.w, p, dx, dz, opMinR(op.dr.ok, op.dr.w, p.x, p.z));
    p.rot = rot; p.h = h;
    const weg = Math.hypot(p.x - ax, p.z - az);
    if (weg < .02) return;
    p.still = 0;
    if (imDraht) { p.stW = (p.stW || 0) + weg; if (p.stW > 1.2) { p.stW = 0; this.laermEreignis(p, 2); } }
    const b = buschBei(this.w, p.x, p.z), bi = b ? b.i : -1;
    if (bi >= 0 && bi !== p.busch) this.laermEreignis(p, 2);
    p.busch = bi;
    const weich = (this.karte && this.karte !== 'wald' && this.karte !== 'ruinen') || this.nass > .3;
    if (h === 2) { p.weg += weg; if (p.weg > 1.5) { p.weg = 0; this.spuren.push({ x: p.x, z: p.z, s: 2, id: p.id }); } p.lauf += weg; if (p.lauf > 5) { p.lauf = 0; this.laermEreignis(p, 1); } }
    else if (schnell || h === 3) { p.weg += weg; if (p.weg > (weich ? .7 : 1.3)) { p.weg = 0; this.spuren.push({ x: p.x, z: p.z, s: 1, id: p.id }); } p.lauf += weg; if (p.lauf > 7) { p.lauf = 0; this.laermEreignis(p, 1); } }
    else if (weich) { p.weg += weg; if (p.weg > .7) { p.weg = 0; this.spuren.push({ x: p.x, z: p.z, s: 0, id: p.id }); } }
    else { p.weg += weg; if (p.weg > .9) { p.weg = 0; this.spuren.push({ x: p.x, z: p.z, s: 3, id: p.id }); } }
    if (this.spuren.length > 1800) this.spuren.splice(0, 300);
    // Wer im Blick des Snipers rennt, schnell kriecht oder durch ein überwachtes Gebiet zieht, wird markiert
    if ((h === 2 || h === 3 || schnell || this.imGebiet(p.x, p.z)) && this.imBlick(p) && !this.opImRauch(p.x, p.z)) this.opSieht(p, 4, h === 2 ? 'steh' : schnell || h === 3 ? 'schnell' : 'gebiet');
  },
  opFeuer(pt, opfer, kopf) {
    const op = this.op; this.schuesse--;
    /* Bots in der Nähe des Einschlags gehen sofort in Deckung und bleiben ein paar Sekunden regungslos */
    { const ex = Array.isArray(pt) ? pt[0] : pt && pt.x, ez = Array.isArray(pt) ? pt[2] : pt && pt.z; if (isFinite(ex) && isFinite(ez)) for (const q of this.schleicher()) { if (!q.bot || !q.lebt || q.id === opfer || !q.ob) continue; const dd = Math.hypot(q.x - ex, q.z - ez); if (dd < 28) { q.ob.frost = Math.max(q.ob.frost || 0, 1.2 + this.Z() * 3.5 * (1 - dd / 40)); q.ob.dk = null; q.ob.h = 0; } } }
    let wund = 0;
    if (opfer) {
      const q = this.sp.get(opfer);
      if (kopf || q.wund > 0) { q.lebt = false; q.wund = 0; } else { q.wund = OP.WUND_T; q.h = 0; q.hilfe = 0; wund = 1; this.opSag(q, 'wund', true); }
      this.punkt(this.sp.get(this.sniper), K.P_TREFFER + (kopf ? K.P_KOPF : 0));
      op.tr++; if (op.tr % 5 === 0) op.dn++; else if (op.tr % 3 === 0) op.le++;
    }
    this.sende(null, { t: 'schuss', p: pt, treffer: opfer, kopf: opfer && kopf ? 1 : 0, rest: this.schuesse, wund });
    if (!opfer && pt) {
      for (const q of this.lebende()) {
        const d = Math.hypot(q.x - pt[0], q.z - pt[2]);
        if (d < 4.5 && !(q.wund > 0)) { this.punkt(q, K.P_KNAPP); this.sende(q.id, { t: 'knapp' }); }
        if (q.bot && d < 4 && q.ob) { this.opSag(q, 'beschuss'); q.ob.frost = 2.5 + this.Z() * 3; if (this.Z() < .5 && !(q.wund > 0)) this.rolle(q.id, this.Z() < .5 ? -1 : 1); }
      }
      const an = op.an;
      if (an && an.bau > 0) { const d = Math.hypot(an.x - pt[0], an.z - pt[2]);
        if (d < 6) an.pause = 4;
        if (d < 1.7 && an.bau >= 1) { const war = an.ok; an.ok = false; an.halt = 0; an.w = (an.w + 40 + Math.floor(this.Z() * 200)) % 360; an.pause = 6; op.st = false; if (war) this.sende(null, { t: 'opAntenneAus' }); } }
    }
  },

  // ---------------------------------------------------------------- Nachrichten der Spieler
  opNachricht(id, m) {
    if (!this.opAn()) return;
    const op = this.op, p = this.sp.get(id), sn = id === this.sniper, vor = this.phase === 'spawn', lauf = this.phase === 'sniper';
    if (!p || (!vor && !lauf)) return;
    const innen = K.GR[K.GR.length - 1];
    switch (m.t) {
      case 'trupp': { if (!sn && vor && !p.zuschauer) this.opWechsel(p, m.n | 0); break; }
      case 'truppAlt': { const n = m.n | 0; if (sn || !vor || n < 0 || n > 2 || p.zuschauer) return; const alt = p.tr, neu = this.schleicher().length < 4 && n === 1 ? 0 : n; if (alt === neu) { p.trFest = true; return; } const war = p.spawn ? { x: p.x, z: p.z } : null; p.tr = neu; p.trFest = true; if (!op.sp[neu]) { if (war) op.sp[neu] = this.opAbstand(neu, Math.hypot(war.x, war.z), Math.atan2(war.z, war.x)); else p.spawn = false; } if (alt != null && !this.schleicher().some(q => q.tr === alt && !q.bot) && !op.sp[alt]) this.opBotStart(alt); if (alt != null) this.opStellen(alt); this.opStellen(neu); break; }
      case 'perk': { const k = String(m.k); if (!sn || !vor || !PERKS.includes(k)) return; const i = op.pk.indexOf(k); if (i >= 0) { op.pk.splice(i, 1); if (k === 'melder') op.me = []; if (k === 'sperre') op.sq = null; } else if (op.pk.length < 2) { op.pk.push(k); if (k === 'sperre' && op.sq == null) op.sq = Math.floor(this.Z() * 4); } this.opLande(); break; }
      case 'sperre': if (sn && vor && op.pk.includes('sperre')) { op.sq = (m.q | 0) & 3; this.opLande(); } break;
      case 'melder': { const x = +m.x, z = +m.z, r = Math.hypot(x, z); if (!sn || !vor || !op.pk.includes('melder') || !isFinite(r)) return; { const i = op.me.findIndex(q => Math.hypot(q.x - x, q.z - z) < 11); if (i >= 0) { op.me.splice(i, 1); this.sende(id, { t: 'mineWeg' }); break; } } if (op.me.length >= 3) op.me.shift(); const rr = klemme(r, OP.RW + 6, K.R - 3), f = rr / (r || 1); op.me.push({ x: x * f, z: z * f, t: 0, auf: false }); this.sende(id, { t: 'opOk' }); break; }
      case 'bereit': if (!vor) break; if (sn) { op.snBereit = true; if (!this.schleicher().some(q => !q.bot) && this.t > 8) this.t = 8; } else if (!p.zuschauer) p.bereit = !p.bereit; break;
      case 'marke': {
        const a = String(m.a), x = +m.x, z = +m.z, r = Math.hypot(x, z); if (sn || p.zuschauer || !isFinite(r) || r > K.R) return;
        if (a === 'ant') {
          if (!lauf || !this.opKann(p, 0) || !op.po.some(q => q.ok) || (op.an && op.an.bau > 0) || imQuadrant(x, z, op.sq)) { this.sende(id, { t: 'opNein', g: 'ant' }); return; }
          const rr = klemme(r, OP.RW + 8, K.R - 6), f = rr / (r || 1);
          op.an = this.opFrei({ x: x * f, z: z * f, bau: 0, w: Math.floor(this.Z() * 360), ok: false, halt: 0, pause: 0 }); op.antT = 25;
          this.sende(null, { t: 'opAntPlatz', von: id });
        } else if (['mine', 'blick', 'weg', 'sammel'].includes(a)) {
          const i = op.mk.findIndex(k => Math.hypot(k.x - x, k.z - z) < 5);
          if (i >= 0) op.mk.splice(i, 1); else { op.mk.push({ a, x, z }); if (op.mk.length > 14) op.mk.shift(); this.sende(null, { t: 'opMarke', a, x: +x.toFixed(1), z: +z.toFixed(1), von: id }); }
        }
        break;
      }
      case 'dreh': { const an = op.an; if (sn || !lauf || !an || an.bau < 1 || an.ok || !p.lebt || p.wund > 0 || !this.opKann(p, 1) || abstand(p, an) > 3.2) return; an.w = ((an.w + klemme(Math.round(+m.d) || 0, -3, 3) * 2) % 360 + 360) % 360; break; }
      case 'grad': if (!sn && lauf && this.opKann(p, 0) && op.po.some(q => q.ok) && !op.gradBekannt) { op.gradBekannt = true; this.sende(null, { t: 'opGrad', g: op.grad, von: id }); } break;
      case 'rauch': { if (sn || !lauf || !p.lebt || p.wund > 0 || !(p.rauch > 0) || !isFinite(+m.r)) return; const weit = klemme(isFinite(+m.w) ? +m.w : 16, 6, 24); let x = p.x + Math.sin(+m.r) * weit, z = p.z + Math.cos(+m.r) * weit; const rr = Math.hypot(x, z); if (rr > K.R - 1) { x *= (K.R - 1) / rr; z *= (K.R - 1) / rr; } p.rauch--; op.ra.push({ x, z, t: OP.RAUCH_T }); this.sende(null, { t: 'opRauch', x, z, vx: p.x, vz: p.z, id }); break; }
      case 'waerme': if (sn && lauf && op.wa > 0) { if (op.st) { this.sende(id, { t: 'opGestoert' }); return; } op.wa--; op.zg = 8; this.sende(null, { t: 'opWaerme' }); } break;
      case 'hack': { const k = String(m.k), an = op.an; if (sn || !lauf || !(k in op.hack) || !an || !an.ok || !p.lebt || p.wund > 0 || !this.opKann(p, 1) || abstand(p, an) > 7 || op.hackP[k] > 0) { this.sende(id, { t: 'opHackNein' }); return; }
        op.hack[k] = k === 'licht' ? 40 : k === 'funk' ? 45 : 30; op.hackP[k] = 75; this.punkt(p, 5); this.sende(null, { t: 'opHack', k, von: id }); break; }
      case 'moerser': case 'patrouille': case 'heli': case 'pistole': case 'messer': case 'medic': if (this.opNachricht2) this.opNachricht2(id, m, p); break;
      case 'serie': {
        if (!sn || !lauf) return;
        if (m.k === 'le' && op.le > 0) { op.le--; const n = Math.min(-.04, this.blickN), d = klemme((K.TURM + K.AUGE) / Math.tan(-n), 6, K.R); op.lz = { x: Math.cos(this.blickW) * d, z: Math.sin(this.blickW) * d, t: 9 }; this.sende(null, { t: 'opLeucht', x: op.lz.x, z: op.lz.z }); }
        else if (m.k === 'dn' && op.dn > 0) { if (op.st) { this.sende(id, { t: 'opGestoert' }); return; } op.dn--; op.zg = 10; this.sende(null, { t: 'opDrohne' }); }
        break;
      }
    }
  },

  // ---------------------------------------------------------------- Einsatz, Schritt für Schritt
  opTick(dt) {
    const op = this.op, A = this.schleicher(), innen = K.GR[K.GR.length - 1];
    this.t -= dt; op.t0 += dt;
    for (const p of this.sp.values()) { if (p.gesehen > 0) p.gesehen -= dt; if (p.aufS > 0) p.aufS -= dt; p.still = (p.still || 0) + dt; if (p.luft > 0) { p.luft -= dt; p.still = 0; } }
    if (op.zg > 0) op.zg -= dt;
    for (let i = op.ra.length - 1; i >= 0; i--) { op.ra[i].t -= dt; if (op.ra[i].t <= 0) op.ra.splice(i, 1); }
    if (op.lz) { op.lz.t -= dt; for (const p of A) if (p.lebt && Math.hypot(p.x - op.lz.x, p.z - op.lz.z) < OP.LEUCHT_R) this.opSieht(p, .6, 'leucht'); if (op.lz.t <= 0) op.lz = null; }
    const fit = p => p.lebt && !(p.wund > 0);
    for (const p of A) { p.arb = false; p.anteil = -1; }
    for (const k in op.hack) { if (op.hack[k] > 0) op.hack[k] -= dt; if (op.hackP[k] > 0) op.hackP[k] -= dt; }
    // Verwundete: ein Kamerad daneben versorgt sie, sonst sind sie bis zur nächsten Welle raus
    for (const p of A) {
      if (!p.lebt || !(p.wund > 0)) continue;
      p.wund -= dt;
      const helfer = A.find(q => q !== p && fit(q) && abstand(p, q) < 2 && q.still > .4);
      if (helfer) { helfer.arb = true; p.hilfe = (p.hilfe || 0) + dt; if (p.hilfe >= OP.HILFE_T) { p.wund = 0; p.hilfe = 0; this.punkt(helfer, 5); this.sende(null, { t: 'opVersorgt', id: p.id, von: helfer.id }); continue; } } else p.hilfe = Math.max(0, (p.hilfe || 0) - dt * .5);
      if (p.wund <= 0) { p.wund = 0; p.lebt = false; this.sende(null, { t: 'opAus', id: p.id }); }
    }
    // Verstärkung in Wellen
    op.we -= dt;
    if (!A.some(p => p.lebt) && op.vo > 0) op.we = Math.min(op.we, 5);
    if (op.we <= 0) { op.we = OP.WELLE; let n = 0; for (const p of A) if (!p.lebt && op.vo > 0) { op.vo--; this.opRespawn(p); n++; } if (n) this.sende(null, { t: 'opWelle', n }); }
    // Beobachtungsposten
    op.po.forEach((po, i) => {
      if (po.ok) return;
      const da = A.filter(p => fit(p) && this.opKann(p, 0) && abstand(p, po) < 4 && p.still > 1), n = da.length;
      if (!n) return;
      if (po.f < .6) for (const p of da) p.arb = true; // erst das Dreibein aufstellen, dann liegend beobachten
      po.f = Math.max(po.f, this.opAnteil('po' + i, 0, da, dt, OP.POST_T * op.fz));
      if (po.f >= 1) { po.ok = true; for (const m of this.minen) if (abstand(m, po) < 55) m.auf = true; for (const m of op.me) if (abstand(m, po) < 55) m.auf = true; for (const p of A) if (fit(p) && abstand(p, po) < 4) this.punkt(p, 10); this.sende(null, { t: 'opPosten', i, rest: op.po.filter(q => !q.ok).length }); }
    });
    // Pioniere spüren Minen in der Nähe auf und räumen sie
    for (const m of this.minen) { if (!m.auf) { if (A.some(p => fit(p) && this.opKann(p, 2) && abstand(p, m) < 5)) m.auf = true; else continue; } }
    for (let i = this.minen.length - 1; i >= 0; i--) { const m = this.minen[i]; if (!m.auf) continue; const r = A.find(p => fit(p) && this.opKann(p, 2) && abstand(p, m) < 2.6 && abstand(p, m) > 1.1 && p.still > .6); if (r) { r.arb = true; m.rf = (m.rf || 0) + dt / OP.RAEUM_T; if (m.rf >= 1) { this.minen.splice(i, 1); this.punkt(r, 5); this.sende(null, { t: 'opMineWeg', x: m.x, z: m.z, von: r.id }); } } }
    // Antenne: aufbauen, dann auf die Gradzahl ausrichten
    const an = op.an;
    if (an && !an.ok) {
      if (an.pause > 0) an.pause -= dt;
      const bauer = A.filter(p => fit(p) && this.opKann(p, 1) && abstand(p, an) < 3.2 && p.still > .6);
      if (an.pause <= 0) for (const p of bauer) p.arb = true;
      if (an.pause <= 0 && bauer.length && an.bau < 1) { an.bau = Math.max(an.bau, this.opAnteil('an', 1, bauer, dt, OP.BAU_T * op.fz)); if (an.bau > .999) an.bau = 1; if (an.bau >= 1) { for (const p of bauer) this.punkt(p, 10); this.sende(null, { t: 'opGebaut' }); } }
      if (an.bau >= 1) { const ab = Math.abs(((an.w - op.grad + 540) % 360) - 180); if (ab <= 3 && bauer.length) { an.halt += dt; if (an.halt >= 2) { an.ok = true; op.st = !op.pk.includes('hart'); for (const p of bauer) this.punkt(p, 10); for (const p of A) if (this.opKann(p, 2)) p.rauch = Math.min(4, (p.rauch || 0) + 2); this.sende(null, { t: 'opAntenneOk', st: op.st ? 1 : 0 }); } } else an.halt = 0; }
    }
    // Draht am Turm
    if (!op.dr.ok) { const sl = A.filter(p => fit(p) && this.opKann(p, 2) && Math.hypot(p.x, p.z) < OP.RW + 2.2 && Math.hypot(p.x, p.z) > OP.RW - .2 && p.still > .6), s = sl[0]; if (s) { for (const p of sl) p.arb = true; op.dr.f = Math.max(op.dr.f, this.opAnteil('dr', 2, sl, dt, OP.DRAHT_T * op.fz)); if (op.dr.f > .999) op.dr.f = 1; if (op.dr.f >= 1) { op.dr.ok = true; op.dr.w = Math.atan2(s.z, s.x); this.punkt(s, 10); this.sende(null, { t: 'opDraht', von: s.id }); } } }
    // Sperrgebiet: wer hineingerät, hat sechs Sekunden
    if (op.sq != null) for (const p of A) { if (!p.lebt) continue; if (imQuadrant(p.x, p.z, op.sq) && Math.hypot(p.x, p.z) > OP.RW) { if (!(p.sperrT > 0)) this.sende(p.id, { t: 'opSperre' }); p.sperrT = (p.sperrT || 0) + dt; this.opSieht(p, 1, 'sperre'); if (p.sperrT > 6) { p.lebt = false; p.wund = 0; p.sperrT = 0; this.sende(null, { t: 'mineBumm', x: p.x, z: p.z, id: p.id }); } } else p.sperrT = 0; }
    // Bewegungsmelder und Beobachter
    if (!op.st) for (let i = 0; i < op.me.length; i++) { const m = op.me[i]; m.t -= dt; if (m.t <= 0 && A.some(p => fit(p) && p.still < .3 && abstand(p, m) < OP.MELDER_R)) { m.t = 6; this.sende(this.sniper, { t: 'opMelder', i, x: m.x, z: m.z }); op.ping = { w: Math.atan2(m.z, m.x), d: Math.hypot(m.x, m.z), t: 6 }; } }
    if (op.pk.includes('beob')) { op.beobT -= dt; if (op.beobT <= 0) { op.beobT = 16 + this.Z() * 10; let best = null; for (const p of A) if (fit(p) && p.still < 3 && !this.opImRauch(p.x, p.z) && (!best || Math.hypot(p.x, p.z) < Math.hypot(best.x, best.z))) best = p; if (best) { const w = Math.atan2(best.z, best.x) + (this.Z() - .5) * .5; this.sende(this.sniper, { t: 'opBeob', w }); op.ping = { w, d: Math.hypot(best.x, best.z), t: 5 }; } } }
    if (op.ping) { op.ping.t -= dt; if (op.ping.t <= 0) op.ping = null; }
    if (this.opTick2 && this.opTick2(dt, A)) return;
    for (const p of A) { if (p.arb && fit(p)) p.h = 1; else if (p.h === 1) p.h = 0; } // wer etwas aufbaut, schneidet oder versorgt, kniet dabei und ist besser zu sehen
    this.opBots(dt);
    const sn = this.sp.get(this.sniper); if (sn && sn.bot) this.opSniperBot(dt);
    if (!A.some(p => p.lebt) && op.vo <= 0) return this.schluss('sniper', 'alle');
    if (this.t <= 0) return this.schluss('sniper', 'zeit');
  },

  // ---------------------------------------------------------------- Bots: Angreifer
  opBots(dt) {
    const A = this.schleicher();
    for (const p of A) {
      if (!p.bot || !p.lebt || p.wund > 0 || p.luft > 0) continue;
      const b = p.ob || (p.ob = { frost: 1 + this.Z() * 5, t: 0, modus: 'still', geh: 4 + this.Z() * 8, rauchT: 0, fest: 0, um: null, markT: 2 + this.Z() * 5, gradT: 3 + this.Z() * 5, halt: null });
      if (b.frost > 0) { b.frost -= dt; continue; }
      if (b.rauchT > 0) b.rauchT -= dt;
      if (this.opBotSoldat && this.opBotSoldat(p, b, dt)) continue;
      const z = this.opBotWarten(p, this.opBotZiel(p, b, A), A);
      if (z) { if (z.sag) { const da = Math.hypot(z.x - p.x, z.z - p.z) < (z.nah || .6) + .5; this.opSag(p, z.sag + (da ? 'Da' : '')); } this.opBotGeh(p, b, z, dt); }
    }
  },
  // Bots melden per Funk, was sie tun (im eigenen Trupp erscheint das als Sprechblase)
  opSag(p, k, wichtig) {
    if (!p || !p.bot || !p.lebt) return; const t = this.op.t0; if (!wichtig && (t - (p.sagT || -99) < 14 || (p.sagK === k && t - (p.sagKT || -99) < 60) || t - (this.op.sagT || -99) < 4)) return;
    p.sagT = t; p.sagK = k; p.sagKT = t; this.op.sagT = t; this.sende(null, { t: 'opSpruch', von: p.id, k, x: +p.x.toFixed(1), z: +p.z.toFixed(1) });
  },
  // Bots bleiben bei den Menschen ihres Trupps: Sie laufen nicht voraus, sondern warten oder schließen auf
  opBotWarten(p, z, A) {
    if (z && z.flucht) return z;
    let L = null; for (const q of A) if (!q.bot && q.tr === p.tr && q.lebt && (!L || abstand(p, q) < abstand(p, L))) L = q;
    if (!L) return z;
    const d = abstand(p, L);
    if (d > 13) return { x: L.x, z: L.z, nah: 5, sag: 'folge' };
    if (!z || d <= 7) return z;
    if (!(Math.hypot(z.x - L.x, z.z - L.z) < Math.hypot(p.x - L.x, p.z - L.z) + 1 || Math.hypot(z.x - p.x, z.z - p.z) < (z.nah || .6) + 3)) this.opSag(p, 'warte');
    return Math.hypot(z.x - L.x, z.z - L.z) < Math.hypot(p.x - L.x, p.z - L.z) + 1 || Math.hypot(z.x - p.x, z.z - p.z) < (z.nah || .6) + 3 ? z : null;
  },
  // Wohin will dieser Bot gerade? Gibt ein Ziel mit Ankunftsradius zurück.
  opBotZiel(p, b, A) {
    const op = this.op, r = Math.hypot(p.x, p.z), a = Math.atan2(p.z, p.x), fit = q => q.lebt && !(q.wund > 0);
    if (imQuadrant(p.x, p.z, op.sq) && r > OP.RW) { const c = opQuadrant(op.sq), na = c + (wDiff(a, c) >= 0 ? 1 : -1) * (Math.PI / 4 + .3); return { x: r * Math.cos(na), z: r * Math.sin(na), nah: .5, flucht: true, sag: 'sperre' }; }
    // Verwundeten Kameraden helfen, wenn keiner näher dran ist
    let v = null; for (const q of A) if (q.lebt && q.wund > 3 && q !== p && abstand(p, q) < 18 && !A.some(o => o !== p && o !== q && fit(o) && abstand(o, q) < abstand(p, q) - .5)) v = q;
    if (v) { // erst Rauch zwischen Turm und Verwundeten, dann hin; nur einer wirft, wenn dort noch kein Rauch steht
      if (p.rauch > 0 && abstand(p, v) < 22 && abstand(p, v) > 3 && !op.ra.some(q => abstand(q, v) < 9)) { const rv = Math.hypot(v.x, v.z) || 1, zx = v.x - v.x / rv * 3, zz = v.z - v.z / rv * 3; this.opNachricht(p.id, { t: 'rauch', r: Math.atan2(zx - p.x, zz - p.z), w: klemme(Math.hypot(zx - p.x, zz - p.z), 6, 24) }); this.opSag(p, 'rauch', true); b.frost = 1.2; return null; }
      return { x: v.x, z: v.z, nah: 1.5, sag: 'hilfe' }; }
    const hatTr = t => this.opStark(t);
    // Aufklärung
    if (p.tr === 0 || !hatTr(0)) {
      if (op.po.some(q => q.ok)) {
        if (!op.an) { b.markT -= .1; if (b.markT <= 0) { let bx = p.x, bz = p.z, bw = -1; for (let i = 0; i < 14; i++) { const w = a + (this.Z() - .5) * .9, rr = klemme(r - 4 + (this.Z() - .5) * 26, OP.RW + 14, K.R - 10), x = rr * Math.cos(w), z = rr * Math.sin(w); if (imQuadrant(x, z, op.sq)) continue; const c = deckung(this.w, x, z, 0) + this.Z() * .1; if (c > bw) { bw = c; bx = x; bz = z; } } this.opNachricht(p.id, { t: 'marke', a: 'ant', x: bx, z: bz }); b.markT = 4; } }
        else if (!op.gradBekannt) { b.gradT -= .1; if (b.gradT <= 0) this.opNachricht(p.id, { t: 'grad' }); }
      }
      let best = null; { const G = A.filter(q => q.tr === p.tr && fit(q)), mx = G.reduce((a, q) => a + q.x, 0) / (G.length || 1), mz = G.reduce((a, q) => a + q.z, 0) / (G.length || 1); for (const po of op.po) if (!po.ok && (!best || Math.hypot(po.x - mx, po.z - mz) < Math.hypot(best.x - mx, best.z - mz) - 4 || (po.f > best.f + .05 && Math.hypot(po.x - mx, po.z - mz) < Math.hypot(best.x - mx, best.z - mz) + 12))) best = po; } // alle zum selben Posten: jeder muss dort seinen Anteil leisten
      if (best) return { x: best.x, z: best.z, nah: 2.6, sag: 'posten' };
    }
    // Funk
    if (p.tr === 1 || !hatTr(1)) {
      const an = op.an;
      if (an && !an.ok) {
        if (abstand(p, an) < 2.4 && an.bau >= 1 && p.still > .6) { op.antT -= .1; if (op.gradBekannt || op.antT <= 0) { const d = ((op.grad - an.w + 540) % 360) - 180; if (Math.abs(d) > 1) an.w = ((an.w + Math.sign(d) * Math.min(Math.abs(d), 2.5)) % 360 + 360) % 360; } }
        return { x: an.x, z: an.z, nah: 2, sag: an.bau >= 1 ? 'richte' : 'antenne' };
      }
      if (p.tr === 1) { if (an && an.ok) return { x: an.x, z: an.z, nah: 4 }; return this.opBotHalt(p, b, K.GR[0] - 6); }
    }
    // Sturm
    if (p.tr === 2 || !hatTr(2)) {
      let m = null; for (const q of this.minen) if (q.auf && abstand(p, q) < 14 && (!m || abstand(p, q) < abstand(p, m))) m = q;
      if (m) { const d = abstand(p, m) || 1; return { x: m.x + (p.x - m.x) / d * 1.9, z: m.z + (p.z - m.z) / d * 1.9, nah: .5, sag: 'mine' }; }
      const offen = this.opOffen(), spaet = this.t < 150;
      if (!offen && !(op.an && op.an.ok) && !spaet) return this.opBotHalt(p, b, OP.RW + 16 + (1 - p.mut) * 14);
      if (!op.dr.ok) {
        if (p.rauch > 0 && b.rauchT <= 0 && r < OP.RW + 20 && r > OP.RW + 5) { this.opNachricht(p.id, { t: 'rauch', r: Math.atan2(-p.x, -p.z), w: klemme(r - OP.RW - 3, 6, 14) }); this.opSag(p, 'rauch', true); b.rauchT = 25; b.frost = 2.5; return null; }
        return { x: (OP.RW + 1.1) * Math.cos(a), z: (OP.RW + 1.1) * Math.sin(a), nah: .5, sag: 'draht' };
      }
      if (!offen) return this.opBotHalt(p, b, OP.RW + 10);
      if (r > OP.RW - .4 && Math.abs(wDiff(a, op.dr.w)) > .16) return { x: (OP.RW + 2) * Math.cos(op.dr.w), z: (OP.RW + 2) * Math.sin(op.dr.w), nah: .7 };
      return { x: (K.INNEN + .4) * Math.cos(op.dr.w), z: (K.INNEN + .4) * Math.sin(op.dr.w), nah: .6, sag: 'turm' };
    }
    return this.opBotHalt(p, b, K.GR[0] - 6);
  },
  // Warteposition: ein Stück weiter innen in guter Deckung
  opBotHalt(p, b, radius) {
    if (b.halt && Math.abs(b.halt.r - radius) < 3) return b.halt;
    const a = Math.atan2(p.z, p.x); let bx = radius * Math.cos(a), bz = radius * Math.sin(a), bw = -1;
    for (let i = 0; i < 12; i++) { const w = a + (this.Z() - .5) * .7, rr = radius + (this.Z() - .5) * 8, x = rr * Math.cos(w), z = rr * Math.sin(w); if (imQuadrant(x, z, this.op.sq) || this.imGebiet(x, z, .05)) continue; const c = deckung(this.w, x, z, 0) + this.Z() * .1; if (c > bw) { bw = c; bx = x; bz = z; } }
    return b.halt = { x: bx, z: bz, nah: 1, r: radius, sag: 'halte' };
  },
  // Bewegen wie ein vorsichtiger Mensch: nur wenn der Sniper wegschaut, mit Pausen und gelegentlichen Fehlern
  opBotGeh(p, b, z, dt) {
    const op = this.op; let dx = z.x - p.x, dz = z.z - p.z; const d = Math.hypot(dx, dz);
    if (d < (z.nah || .6)) return;
    const a = Math.atan2(p.z, p.x), r = Math.hypot(p.x, p.z), ab = Math.abs(wDiff(a, this.blickW)), rauch = this.opImRauch(p.x, p.z);
    b.t -= dt;
    if (b.t <= 0) {
      b.t = .5 + this.Z() * .6;
      const gefahr = !rauch && ab < this.blickF + .2 + (1 - p.mut) * .15 && (this.blickF < .2 || r < K.R * .55); // weit draußen im breiten Suchblick fällt langsames Kriechen kaum auf
      b.geh -= b.t;
      const heL = op.he && Math.hypot(p.x - Math.cos(op.he.a) * op.he.r, p.z - Math.sin(op.he.a) * op.he.r) < 17, leucht = op.lz && Math.hypot(p.x - op.lz.x, p.z - op.lz.z) < OP.LEUCHT_R;
      if (z.flucht) b.modus = 'sprint';
      else if (leucht || (heL && buschBei(this.w, p.x, p.z))) b.modus = 'still'; // im Licht: wer Deckung hat, rührt sich nicht
      else if (heL) b.modus = 'schnell'; // sonst raus aus dem Lichtkegel
      else if (gefahr) { b.modus = this.Z() < .07 ? 'langsam' : 'still'; if (this.blickF < .2) this.opSag(p, 'blick'); }
      else if (b.geh <= 0) { b.geh = 5 + this.Z() * 10; b.frost = .8 + this.Z() * 3; b.modus = 'still'; }
      else if (rauch) b.modus = 'schnell';
      else if (ab > 1.4 && r > K.R * .5 && d > 15 && this.Z() < .45 + p.mut * .35) b.modus = 'sprint';
      else if (ab > 2.1 && r > OP.RW + 22 && d > 12 && this.Z() < .25 + p.mut * .4) b.modus = 'sprint';
      else if (r > K.R * .55 && d > 10) b.modus = 'schnell';
      else if (ab > 1.1) b.modus = this.Z() < .25 + p.mut * .6 ? 'schnell' : 'langsam';
      else b.modus = 'langsam';
    }
    if (b.modus === 'still') { b.hT = 0; b.hx = null; return; }
    const v = (b.modus === 'sprint' ? K.V_SPRINT * .8 : b.modus === 'schnell' ? K.V_SCHNELL : K.V_LANGSAM) * dt;
    // Umweg, wenn der Bot festhängt
    if (b.um) { b.um.t -= dt; const ux = b.um.x - p.x, uz = b.um.z - p.z, ud = Math.hypot(ux, uz); if (b.um.t <= 0 || ud < .4) b.um = null; else { dx = ux; dz = uz; } }
    let l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    // weit entfernte Ziele im Bogen anlaufen, nicht quer durch die Mitte am Turm vorbei
    if (!z.flucht && !b.um) { const zr = Math.hypot(z.x, z.z), da = wDiff(Math.atan2(z.z, z.x), a); if (Math.abs(da) > .45 && zr > OP.RW + 3) { const sg = da >= 0 ? 1 : -1, rad = klemme((Math.max(zr, r * .85) - r) / 10, -.5, .5); dx = -Math.sin(a) * sg + Math.cos(a) * rad; dz = Math.cos(a) * sg + Math.sin(a) * rad; l = Math.hypot(dx, dz); dx /= l; dz /= l; } }
    // um das Sperrgebiet herum statt hindurch
    if (op.sq != null && !z.flucht && !b.um) { let durch = false; for (let i = 1; i <= 4; i++) if (imQuadrant(p.x + (z.x - p.x) * i / 4, p.z + (z.z - p.z) * i / 4, op.sq) && Math.hypot(p.x + (z.x - p.x) * i / 4, p.z + (z.z - p.z) * i / 4) > OP.RW) durch = true;
      if (durch || imQuadrant(p.x + dx * 3, p.z + dz * 3, op.sq)) { const c = opQuadrant(op.sq), s = imQuadrant(z.x, z.z, op.sq) ? (wDiff(a, c) >= 0 ? 1 : -1) : (wDiff(a, c) >= 0 ? 1 : -1), zr = Math.hypot(z.x, z.z), rad = Math.sign(zr - r) * .3; dx = -Math.sin(a) * s + Math.cos(a) * rad; dz = Math.cos(a) * s + Math.sin(a) * rad; l = Math.hypot(dx, dz); dx /= l; dz /= l; } }
    // bekannten Minen ausweichen
    for (const m of this.minen) if (m.auf) { const mx = m.x - p.x, mz = m.z - p.z, md = Math.hypot(mx, mz); if (md < 3 && md > .01 && (mx * dx + mz * dz) / md > .3 && !(Math.hypot(z.x - m.x, z.z - m.z) < 2.6)) { const s = (mx * dz - mz * dx) >= 0 ? 1 : -1; const qx = -dz * s, qz = dx * s; dx = dx * .3 + qx; dz = dz * .3 + qz; l = Math.hypot(dx, dz); dx /= l; dz /= l; } }
    // von Deckung zu Deckung: Zwischenziel mit guter Deckung zum Turm, dort kurz verharren, wenn der Sniper ungefähr herschaut
    if (!z.flucht && !b.um && !rauch && d > 7 && r > OP.RW + 8) { b.dkT = (b.dkT || 0) - dt;
      if (!b.dk || b.dkT <= 0 || Math.hypot(b.dk.x - p.x, b.dk.z - p.z) < 1) { if (b.dk && b.dkT > 0 && ab < 1.2) b.frost = .6 + this.Z() * 2.2;
        let bw = -9, bx = null, bz = null; const w0 = Math.atan2(dz, dx);
        for (let i = 0; i < 7; i++) { const w = w0 + (this.Z() - .5) * 1.5, l2 = 5 + this.Z() * 7, x = p.x + Math.cos(w) * l2, zz = p.z + Math.sin(w) * l2; if (Math.hypot(x, zz) > K.R - 1 || imQuadrant(x, zz, op.sq) || this.imGebiet(x, zz, .05)) continue; const c = deckung(this.w, x, zz, 0) + Math.cos(w - w0) * .6 + this.Z() * .1; if (c > bw) { bw = c; bx = x; bz = zz; } }
        b.dk = bx == null ? null : { x: bx, z: bz }; b.dkT = 9; }
      if (b.dk) { const qx = b.dk.x - p.x, qz = b.dk.z - p.z, ql = Math.hypot(qx, qz) || 1; dx = qx / ql; dz = qz / ql; } } else b.dk = null;
    // Abstand zu den Kameraden halten: nicht im Pulk kriechen
    if (d > 3) { for (const q of this.schleicher()) if (q !== p && q.lebt && q.tr === p.tr && q.x != null) { const sx = p.x - q.x, sz = p.z - q.z, sd = Math.hypot(sx, sz); if (sd < 2.4 && sd > .01) { dx += sx / sd * .55; dz += sz / sd * .55; } } l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
    // Hängt der Bot trotz Bewegungsabsicht fest (kaum Strecke in 5 s), weicht er erst weit aus und wird notfalls ein Stück weitergesetzt
    b.hT = (b.hT || 0) + dt; if (b.hx == null) { b.hx = p.x; b.hz = p.z; }
    if (b.hT > 5) { const weg = Math.hypot(p.x - b.hx, p.z - b.hz); b.hT = 0; b.hx = p.x; b.hz = p.z;
      if (weg < 1.1 && d > 2) { b.hN = (b.hN || 0) + 1; const w0 = Math.atan2(z.z - p.z, z.x - p.x) + (this.Z() < .5 ? 1 : -1) * (1.3 + this.Z() * 1.2); b.um = { x: p.x + Math.cos(w0) * 6, z: p.z + Math.sin(w0) * 6, t: 3.2 };
        if (b.hN >= 3) { b.hN = 0; const l2 = Math.hypot(z.x - p.x, z.z - p.z) || 1; p.x += (z.x - p.x) / l2 * 1.6; p.z += (z.z - p.z) / l2 * 1.6; bewege(this.w, p, 0, 0, opMinR(op.dr.ok, op.dr.w, p.x, p.z)); b.um = null; } }
      else b.hN = 0; }
    const s = Math.min(v, d), vx = p.x, vz = p.z;
    { const kw = Math.atan2(dx, dz); if (b.kw == null) b.kw = kw; else b.kw += Math.atan2(Math.sin(kw - b.kw), Math.cos(kw - b.kw)) * Math.min(1, dt * 5); } // Körper dreht weich mit, statt zu springen
    this.pos(p.id, p.x + dx * s, p.z + dz * s, b.kw, b.modus === 'sprint' ? 2 : 0, b.modus === 'schnell');
    if (Math.hypot(p.x - vx, p.z - vz) < s * .3 && d > .6) { b.fest += dt; if (b.fest > .6) { b.fest = 0; b.seite = -(b.seite || 1); const w0 = Math.atan2(dz, dx) + b.seite * (1.2 + this.Z() * .8); b.um = { x: p.x + Math.cos(w0) * 3, z: p.z + Math.sin(w0) * 3, t: 1.6 }; } } else b.fest = Math.max(0, b.fest - dt * .5);
  },

  // ---------------------------------------------------------------- Bots: Sniper
  opBotVor() {
    const op = this.op, id = this.sniper, innen = K.GR[K.GR.length - 1];
    const wahl = PERKS.slice(); while (op.pk.length < 2 && wahl.length) { const k = wahl.splice(Math.floor(this.Z() * wahl.length), 1)[0]; this.opNachricht(id, { t: 'perk', k }); }
    if (op.pk.includes('sperre')) op.sq = Math.floor(this.Z() * 4);
    if (op.pk.includes('melder')) for (let i = 0; i < 3; i++) { const a = this.Z() * 6.2832, r = innen + 4 + this.Z() * 30; this.opNachricht(id, { t: 'melder', x: r * Math.cos(a), z: r * Math.sin(a) }); }
    const max = (this.opt || this.optStd()).mi; for (let i = 0; i < max; i++) { const a = this.Z() * 6.2832, r = innen + 3 + this.Z() * (K.R - innen - 14); this.mine(id, r * Math.cos(a), r * Math.sin(a)); }
    const ge = Math.min(2, (this.opt || this.optStd()).ge); for (let i = 0; i < ge; i++) this.setzeSektor(id, this.Z() * 6.2832);
  },
  opSniperBot(dt) {
    const op = this.op, A = this.schleicher(), oben = K.TURM + 1.5;
    const zl = op.ziel && this.sp.get(op.ziel.id);
    if (zl && zl.lebt) {
      this.blickN += (-Math.atan2(oben - hoehe(zl.x, zl.z), Math.hypot(zl.x, zl.z)) - this.blickN) * Math.min(1, dt * 2); this.blickW += wDiff(Math.atan2(zl.z, zl.x), this.blickW) * Math.min(1, dt * 2); this.blickF += (.09 - this.blickF) * Math.min(1, dt * 2);
      op.ziel.t -= dt;
      if (op.ziel.t <= 0) { const z = op.ziel; op.ziel = null;
        if (this.schuesse > 0 && !this.opImRauch(zl.x, zl.z) && deckung(this.w, zl.x, zl.z, zl.h) < .97) { const y = hoehe(zl.x, zl.z) + HOEHE[zl.h] * .5; if (z.trifft) this.feuer([zl.x, y, zl.z], zl.id, this.Z() < .15); else { const w = this.Z() * 6.2832, rr = .9 + this.Z() * 1.8, x = zl.x + Math.cos(w) * rr, zz = zl.z + Math.sin(w) * rr; this.feuer([x, hoehe(x, zz), zz], null); } } }
    } else {
      op.ziel = null;
      const bb = this.botBlick || (this.botBlick = { w: this.blickW, f: .45, t: 0, d: 50 }); bb.t -= dt;
      if (bb.t <= 0) { const r = this.Z();
        if (op.ping && r < .8) { bb.w = op.ping.w + (this.Z() - .5) * .3; bb.d = op.ping.d; bb.f = .12; }
        else if (this.laerm.length && r < .45) { const l = this.laerm[this.laerm.length - 1 - Math.floor(this.Z() * Math.min(3, this.laerm.length))]; bb.w = l.w + (this.Z() - .5) * .5; bb.d = 20 + this.Z() * (K.R - 25); bb.f = .14; }
        else if (op.an && op.an.bau > .3 && r < .6) { bb.w = Math.atan2(op.an.z, op.an.x) + (this.Z() - .5) * .4; bb.d = Math.hypot(op.an.x, op.an.z); bb.f = .12; }
        else { bb.w = this.blickW + (this.Z() - .5) * 2.8; bb.d = 14 + this.Z() * (K.R - 20); bb.f = this.Z() < .5 ? .1 + this.Z() * .08 : .4; }
        bb.t = 1.2 + this.Z() * 2.6; }
      this.blickN += (-Math.atan2(oben, bb.d || 60) - this.blickN) * Math.min(1, dt * 2.4);
      this.blickW += wDiff(bb.w, this.blickW) * Math.min(1, dt * 2.4) + Math.sin(this.t * 3.1) * dt * .04; this.blickF += (bb.f - this.blickF) * Math.min(1, dt * 2.2);
    }
    op.botT -= dt;
    if (op.botT <= 0) {
      op.botT = .9 + this.Z() * .8;
      if (!op.ziel && this.schuesse > 0) for (const p of A) {
        if (!p.lebt || this.opImRauch(p.x, p.z)) continue;
        const c = p.h === 1 ? Math.max(0, deckung(this.w, p.x, p.z, 0) - .12) : deckung(this.w, p.x, p.z, p.h); if (c >= .97) continue; // keine freie Schusslinie (Stamm, Fels, Mauer): er sieht und schießt nicht
        const a = Math.atan2(p.z, p.x), rr = Math.hypot(p.x, p.z), kegel = Math.abs(wDiff(a, this.blickW)) < this.blickF + .1, bew = p.still < 1.2, mark = p.gesehen > 0 || op.zg > 0;
        let s = .002 + (1 - c) * .014 + (bew ? (p.h === 2 ? .4 : .05) : 0) + (mark ? .45 : 0);
        if (p.wund > 0) s *= .25;
        s *= (kegel || mark ? 1 : .03) * klemme(1.3 - rr / K.R, .25, 1) * (op.t0 < 25 ? 0 : 1) * (A.length > 5 ? .7 : 1);
        if (this.Z() < s) { op.ziel = { id: p.id, t: 1.6 + this.Z() * 2.6, trifft: this.Z() < (p.h === 2 ? .7 : mark ? .6 : .48) * (c > .8 ? .6 : 1) * klemme(1.15 - rr / K.R * .5, .5, 1) }; break; }
      }
      // Serien und Perks einsetzen
      if (op.wa > 0 && !op.st && op.t0 > 60 && this.Z() < .012) this.opNachricht(this.sniper, { t: 'waerme' });
      if (op.dn > 0 && !op.st && this.Z() < .1) this.opNachricht(this.sniper, { t: 'serie', k: 'dn' });
      if (op.le > 0 && this.Z() < .08) this.opNachricht(this.sniper, { t: 'serie', k: 'le' });
      if (this.opSniperBot2) this.opSniperBot2();
      // die Antenne stört: ein Schuss wirft sie aus der Richtung
      const an = op.an; if (an && an.ok && op.st && !op.ziel && this.schuesse > 10 && (op.antSchuss || 0) < 2 && this.Z() < .012 && !this.opImRauch(an.x, an.z) && ++op.antSchuss) this.feuer([an.x + (this.Z() - .5) * 1.6, hoehe(an.x, an.z) + 1.4, an.z + (this.Z() - .5) * 1.6], null);
    }
  },

  // ---------------------------------------------------------------- Zustand für die Spieler
  opBild(b, fuer) {
    const op = this.op, sn = fuer === this.sniper, ich = this.sp.get(fuer), auf = op.po.some(q => q.ok), r1 = v => +v.toFixed(1);
    b.mo = 1;
    b.mi = (this.minen || []).filter(m => sn || m.auf).map(m => [r1(m.x), r1(m.z), m.auf ? 1 : 0]);
    b.op = {
      po: op.po.map(q => [r1(q.x), r1(q.z), +q.f.toFixed(2), q.ok ? 1 : 0]),
      an: op.an ? [r1(op.an.x), r1(op.an.z), +op.an.bau.toFixed(2), Math.round(op.an.w), op.an.ok ? 1 : 0] : null,
      gr: !sn && auf && (this.opKann(ich, 0) || op.gradBekannt) ? op.grad : -1,
      dr: [+op.dr.f.toFixed(2), op.dr.ok ? 1 : 0, +op.dr.w.toFixed(2)],
      ra: op.ra.map(r => [r1(r.x), r1(r.z), r1(r.t)]),
      me: op.me.filter(m => sn || m.auf).map(m => [r1(m.x), r1(m.z)]),
      pk: sn || auf ? op.pk.slice() : [], sq: op.sq == null || (this.phase === 'spawn' && !sn) ? -1 : op.sq,
      vo: op.vo, we: Math.max(0, Math.ceil(op.we)), tr: op.tr, le: op.le, dn: op.dn, wa: op.wa, zg: +Math.max(0, op.zg).toFixed(1), st: op.st ? 1 : 0,
      mk: sn ? [] : op.mk.map(m => [m.a, r1(m.x), r1(m.z)]), rs: sn || auf ? r1(op.rs) : 0, bi: fuer && this.sp.get(fuer) && (sn ? op.snBereit : this.sp.get(fuer).bereit) ? 1 : 0, bn: this.schleicher().filter(q => !q.bot && q.bereit).length, bm: this.schleicher().filter(q => !q.bot).length, lz: op.lz ? [r1(op.lz.x), r1(op.lz.z)] : null, of: this.opOffen() ? 1 : 0, ts: sn ? [] : (op.sp || []).map(q => q ? [r1(q.x), r1(q.z)] : null), gb: op.gradBekannt ? 1 : 0,
    };
    b.op.hk = [op.hack.licht, op.hack.funk, op.hack.ortung, op.hackP.licht, op.hackP.funk, op.hackP.ortung].map(v => Math.max(0, Math.ceil(v)));
    if (this.opBild2) this.opBild2(b, fuer);
    for (const o of b.sp) { const q = this.sp.get(o.id); if (!q) continue; o.at = q.anteil >= 0 ? +q.anteil.toFixed(2) : -1; o.lu = q.luft > 0 ? +q.luft.toFixed(1) : 0; o.tr = q.tr == null ? -1 : q.tr; o.wu = q.wund > 0 ? Math.ceil(q.wund) : 0; o.ra = q.rauch | 0; o.hi = q.hilfe > 0 ? +(q.hilfe / OP.HILFE_T).toFixed(2) : 0; if (this.phase === 'sniper') { o.a = q.lebt && (q.gesehen > 0 || op.zg > 0) ? 1 : 0; o.ge = o.a; } }
  },
});

// Bild vom Host prüfen (auf fremden Rechnern): nur Zahlen in festen Grenzen
export function sauberOp(o, mehr) {
  if (!o || typeof o !== 'object') return null;
  const z = (v, a = 0, lo = -1e4, hi = 1e4) => { v = +v; return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : a; }, liste = (l, n, f) => Array.isArray(l) ? l.slice(0, n).filter(Array.isArray).map(f) : [];
  const n = {
    po: liste(o.po, 4, q => [z(q[0]), z(q[1]), z(q[2], 0, 0, 1), q[3] ? 1 : 0]),
    an: Array.isArray(o.an) ? [z(o.an[0]), z(o.an[1]), z(o.an[2], 0, 0, 1), Math.round(z(o.an[3], 0, 0, 360)), o.an[4] ? 1 : 0] : null,
    gr: Math.round(z(o.gr, -1, -1, 360)), dr: Array.isArray(o.dr) ? [z(o.dr[0], 0, 0, 1), o.dr[1] ? 1 : 0, z(o.dr[2], 0, -7, 7)] : [0, 0, 0],
    ra: liste(o.ra, 24, q => [z(q[0]), z(q[1]), z(q[2], 0, 0, 99)]), me: liste(o.me, 3, q => [z(q[0]), z(q[1])]),
    pk: Array.isArray(o.pk) ? o.pk.filter(k => PERKS.includes(k)).slice(0, 2) : [], sq: Math.round(z(o.sq, -1, -1, 3)),
    vo: Math.round(z(o.vo, 0, 0, 99)), we: Math.round(z(o.we, 0, 0, 99)), tr: Math.round(z(o.tr, 0, 0, 999)), le: Math.round(z(o.le, 0, 0, 99)), dn: Math.round(z(o.dn, 0, 0, 99)), wa: Math.round(z(o.wa, 0, 0, 9)), zg: z(o.zg, 0, 0, 30), st: o.st ? 1 : 0,
    mk: liste(o.mk, 14, q => [['mine', 'blick', 'weg', 'sammel'].includes(q[0]) ? q[0] : 'weg', z(q[1]), z(q[2])]), rs: z(o.rs, 0, 0, 999), bi: o.bi ? 1 : 0, bn: z(o.bn, 0, 0, 24), bm: z(o.bm, 0, 0, 24), lz: Array.isArray(o.lz) ? [z(o.lz[0]), z(o.lz[1])] : null, of: o.of ? 1 : 0, ts: Array.isArray(o.ts) ? o.ts.slice(0, 3).map(q => Array.isArray(q) ? [z(q[0]), z(q[1])] : null) : [], gb: o.gb ? 1 : 0,
    hk: Array.isArray(o.hk) ? [0, 1, 2, 3, 4, 5].map(i => Math.round(z(o.hk[i], 0, 0, 999))) : [0, 0, 0, 0, 0, 0],
  };
  return mehr ? mehr(o, n) : n;
}
