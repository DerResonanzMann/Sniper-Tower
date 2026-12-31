// Sniper Tower – Modelle und Effekte für den Modus „Operation": Posten, Antenne, Draht, Rauch, Melder, Leuchtkugel
import { OP } from './einsatz.js?v=0.37.2';

export function baueOpGrafik(c) {
  const { THREE, K, hoehe } = c;
  let szene = null, grp = null, teile = null, key = '', zeit = 0;
  const pings = [];
  const tex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
  const punktTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); x.beginPath(); x.arc(32, 32, 24, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 7; x.strokeStyle = '#0b0d0e'; x.stroke(); return new THREE.CanvasTexture(cv); })();
  const mat = (farbe, o = {}) => new THREE.MeshLambertMaterial(Object.assign({ color: farbe }, o));
  const HOLZ = mat(0x6b5a3e), METALL = mat(0x3c4347), DUNKEL = mat(0x1b1e20), TUCH = mat(0x4d5a3a, { side: THREE.DoubleSide });
  const stab = (x0, y0, z0, x1, y1, z1, r, m) => { const d = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0), l = d.length(), s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 6), m); s.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return s; };
  const ring = (r, farbe, breite = .18) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - breite, r, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: farbe, transparent: true, opacity: .7, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 3; return m; };
  const kreisLinie = (r, y, von = 0, bis = 6.2832, n = 120, farbe = 0x2a2d2f) => { const p = []; for (let i = 0; i <= n; i++) { const a = von + (bis - von) * i / n, x = Math.cos(a) * r, z = Math.sin(a) * r; p.push(x, hoehe(x, z) + y, z); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return new THREE.Line(g, new THREE.LineBasicMaterial({ color: farbe })); };

  // Tragbare Teile: Funk 0 Mastrohre, 1 Richtantenne, 2 Funkkasten; Aufklärung 0 Dreibein, 1 Fernrohr mit Netzrolle; Sturm 0 Bolzenschneider, 1 Minensuchstab
  function baueTeil(tr, nr) {
    const g = new THREE.Group(), OLIV = mat(0x4a5638), ROT = mat(0xb03024);
    if (tr === 1 && nr === 0) { for (const x of [-.07, 0, .07]) g.add(stab(x, 0, -.55, x, x ? 0 : .06, .55, .035, METALL)); g.add(stab(-.1, .01, -.2, .1, .01, -.2, .012, TUCH), stab(-.1, .01, .25, .1, .01, .25, .012, TUCH)); }
    else if (tr === 1 && nr === 1) { g.add(stab(0, 0, -.5, 0, 0, .5, .022, METALL)); for (let i = 0; i < 5; i++) { const z = -.42 + i * .2, l = .3 - i * .035; g.add(stab(-l, 0, z, l, 0, z, .012, METALL)); } }
    else if (tr === 1) { const k = new THREE.Mesh(new THREE.BoxGeometry(.34, .16, .3), OLIV); g.add(k, stab(.12, .08, -.1, .12, .08, .75, .008, DUNKEL)); const kn = new THREE.Mesh(new THREE.BoxGeometry(.1, .04, .06), DUNKEL); kn.position.set(-.08, .1, .05); g.add(kn); }
    else if (tr === 0 && nr === 0) { for (const x of [-.04, 0, .04]) g.add(stab(x, x ? 0 : .04, -.5, x, x ? 0 : .04, .5, .022, HOLZ)); g.add(stab(-.07, .01, 0, .07, .01, 0, .014, TUCH)); }
    else if (tr === 0) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .46, 10).rotateZ(Math.PI / 2), TUCH); r.position.z = -.12; const fr = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, .34, 8).rotateX(Math.PI / 2), DUNKEL); fr.position.set(0, .06, .22); g.add(r, fr); }
    else if (nr === 0) { g.add(stab(-.05, 0, -.45, -.01, 0, .2, .018, ROT), stab(.05, 0, -.45, .01, 0, .2, .018, ROT)); const k = new THREE.Mesh(new THREE.BoxGeometry(.09, .04, .16), METALL); k.position.z = .28; g.add(k); }
    else { g.add(stab(0, 0, -.6, 0, 0, .6, .012, METALL)); const gr = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .16), DUNKEL); gr.position.z = -.55; g.add(gr); for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(.12, .08), new THREE.MeshBasicMaterial({ color: 0xff3a22, side: THREE.DoubleSide })); f.position.set(.06, .03 + i * .01, .1 + i * .13); g.add(f); } }
    return g;
  }
  function leeren() { if (grp && szene) { szene.remove(grp); grp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } grp = null; teile = null; key = ''; }
  function baue(Z, sn) {
    const op = Z.op; grp = new THREE.Group(); szene.add(grp);
    teile = { po: [], rauch: new Map(), me: [], mk: [], mi: [] };
    // Beobachtungsposten: Dreibein mit Tarnnetz, Kreis am Boden (nur für die Angreifer sichtbar)
    op.po.forEach(q => { const g = new THREE.Group(), y = hoehe(q[0], q[1]); g.position.set(q[0], y, q[1]);
      const beine = []; for (let i = 0; i < 3; i++) { const a = i * 2.094, b = stab(Math.cos(a) * .55, 0, Math.sin(a) * .55, 0, 1.15, 0, .025, HOLZ); g.add(b); beine.push(b); }
      const netz = new THREE.Mesh(new THREE.ConeGeometry(.75, .5, 6, 1, true), TUCH); netz.position.y = 1.05; g.add(netz);
      const fern = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, .32, 8).rotateZ(Math.PI / 2), DUNKEL); fern.position.y = 1.2; g.add(fern);
      const pflock = stab(0, 0, 0, 0, .45, 0, .02, HOLZ); g.add(pflock);
      const kreis = ring(4, 0x6fc3ff), fort = ring(3.7, 0xffb300, .35); kreis.position.y = .06; fort.position.y = .08; g.add(kreis, fort);
      g.visible = !sn; grp.add(g); teile.po.push({ g, kreis, fort, beine, netz, fern, pflock }); });
    // Draht um den Turm: Pfähle und zwei Drähte
    const dr = new THREE.Group();
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, x = Math.cos(a) * OP.RW, z = Math.sin(a) * OP.RW; if (op.dr[1] && Math.abs(Math.atan2(Math.sin(a - op.dr[2]), Math.cos(a - op.dr[2]))) < .3) continue; const y = hoehe(x, z); dr.add(stab(x, y, z, x, y + 1, z, .035, HOLZ)); }
    for (const h of [.35, .65, .95]) dr.add(op.dr[1] ? kreisLinie(OP.RW, h, op.dr[2] + .3, op.dr[2] - .3 + 6.2832) : kreisLinie(OP.RW, h));
    grp.add(dr);
    // Stacheldraht-Ring: Rollen aus Schlaufen
    if (op.rs > 0) { const p = [], n = 900; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, k = i * .9, rr = op.rs + Math.cos(k) * .45, x = Math.cos(a) * rr, z = Math.sin(a) * rr; p.push(x, hoehe(x, z) + .45 + Math.sin(k) * .4, z); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); grp.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x5a5f62 }))); }
    // Antenne: Mast auf Dreibein mit drehbarer Richtantenne
    const an = new THREE.Group(), mast = new THREE.Group(), kopf = new THREE.Group();
    const aBeine = []; for (let i = 0; i < 3; i++) { const a = i * 2.094, b = stab(Math.cos(a) * .7, 0, Math.sin(a) * .7, 0, 1.1, 0, .03, METALL); mast.add(b); aBeine.push(b); }
    const rohr = new THREE.Group(); rohr.add(stab(0, 0, 0, 0, 3.2, 0, .04, METALL)); mast.add(rohr);
    kopf.add(stab(0, 0, -.9, 0, 0, .9, .025, METALL)); for (let i = 0; i < 5; i++) { const z = -.8 + i * .4, l = .55 - i * .07; kopf.add(stab(-l, 0, z, l, 0, z, .015, METALL)); }
    const lampe = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3020 })); lampe.position.y = .16; kopf.add(lampe);
    kopf.position.y = 3.15; mast.add(kopf);
    const platz = ring(3.2, 0xffb300), kiste = new THREE.Mesh(new THREE.BoxGeometry(.55, .3, .38), mat(0x3d4a34)); kiste.position.set(.9, .15, .2); platz.position.y = .06;
    an.add(mast, platz, kiste); an.visible = false; grp.add(an);
    teile.an = { g: an, mast, kopf, lampe, platz, aBeine, rohr, kiste };
    // Leuchtkugel
    const licht = new THREE.PointLight(0xfff0c8, 0, 90, 1.2), kugel = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xfff2d0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); kugel.scale.setScalar(5); licht.visible = kugel.visible = false; grp.add(licht, kugel); teile.lz = { licht, kugel, y: 0 };
  }
  const rauchMat = () => new THREE.SpriteMaterial({ map: tex, color: 0xcfd4d6, transparent: true, opacity: 0, depthWrite: false });
  function rauchNeu(r) { const g = new THREE.Group(), y = hoehe(r[0], r[1]); g.position.set(r[0], y, r[1]); const sp = [];
    for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(rauchMat()), a = Math.random() * 6.2832, d = Math.sqrt(Math.random()) * OP.RAUCH_R * .8, h = .8 + Math.random() * 4.2; s.position.set(Math.cos(a) * d, h, Math.sin(a) * d); const gr = 6 + Math.random() * 5; s.scale.set(gr, gr * .8, 1); s.renderOrder = 5; g.add(s); sp.push({ s, a: Math.random() * 6.2832, v: .15 + Math.random() * .25, y: h }); }
    grp.add(g); return { g, sp, alt: 0 }; }

  function tick(Z, ichId, sn, dt, figuren) {
    const G = c.G(); zeit += dt;
    if (G.szene !== szene) { grp = null; teile = null; szene = G.szene; key = ''; }
    for (let i = pings.length - 1; i >= 0; i--) { const p = pings[i]; p.t += dt; p.m.scale.setScalar(1 + p.t * 5); p.m.material.opacity = Math.max(0, .9 - p.t / 2.2); if (p.t > 2.2) { p.m.parent && p.m.parent.remove(p.m); pings.splice(i, 1); } }
    if (!Z || !Z.mo || !Z.op || Z.phase === 'lobby' || Z.phase === 'ende') { if (grp) leeren(); if (figuren) for (const f of figuren.values()) { if (f.opPunkt) f.opPunkt.visible = false; if (f.opWund) f.opWund.visible = false; if (f.opTeil) f.opTeil.visible = false; } return; }
    const op = Z.op, k = [Z.nr, sn, op.po.length, op.dr[1], op.dr[2], op.rs, K.R].join('|');
    if (k !== key || !grp) { leeren(); szene = G.szene; baue(Z, sn); key = k; }
    op.po.forEach((q, i) => { const t = teile.po[i]; if (!t) return; { const f = q[3] ? 1 : q[2]; t.beine.forEach((b, k) => { const a = Math.min(1, Math.max(0, f / .45 * 3 - k)); b.visible = a > 0; b.scale.setScalar(.2 + .8 * a); }); t.fern.visible = f > .5; t.netz.visible = f > .6; t.netz.scale.setScalar(Math.min(1, Math.max(.1, (f - .6) / .3))); t.pflock.visible = f < .15; } t.kreis.material.color.setHex(q[3] ? 0x58d68d : 0x6fc3ff); t.fort.visible = !q[3] && q[2] > 0; if (t.fort.visible) { t.fort.scale.setScalar(Math.max(.05, q[2])); t.fort.material.opacity = .5 + .3 * Math.sin(zeit * 6); } });
    // Antenne
    const a = teile.an, an = op.an; a.g.visible = !!an && (!sn || an[2] > .15);
    if (an) { a.g.position.set(an[0], hoehe(an[0], an[1]), an[1]); { const f = an[2]; a.mast.visible = f > .01; a.aBeine.forEach((b, k) => { const u = Math.min(1, Math.max(0, f / .25 * 3 - k)); b.visible = u > 0; b.scale.setScalar(.15 + .85 * u); }); const stufe = Math.min(3, Math.floor(Math.max(0, f - .25) / .18)), rest = Math.min(1, (Math.max(0, f - .25) - stufe * .18) / .18), hoch = Math.min(1, (stufe + rest * rest * (3 - 2 * rest)) / 3); a.rohr.visible = f > .25; a.rohr.scale.set(1, Math.max(.05, hoch), 1); a.kopf.visible = f > .82; a.kopf.position.y = 3.15 * Math.max(.05, hoch) + (f < 1 ? (1 - Math.min(1, (f - .82) / .16)) * .9 : 0); a.kiste.visible = !sn || f > .15; } a.kopf.rotation.y = -an[3] * Math.PI / 180; a.platz.visible = !sn && !an[4]; a.lampe.material.color.setHex(an[4] ? 0x40ff70 : 0xff3020); a.lampe.visible = an[4] || Math.sin(zeit * 7) > 0; }
    // Rauch
    const da = new Set();
    for (const r of op.ra) { const id = r[0] + ';' + r[1]; da.add(id); let w = teile.rauch.get(id); if (!w) { w = rauchNeu(r); teile.rauch.set(id, w); } w.alt += dt; const ein = Math.min(1, w.alt / 2.5), aus = Math.min(1, r[2] / 6), o = .82 * ein * aus; for (const p of w.sp) { p.s.material.opacity = o; p.a += dt * p.v * .2; p.s.position.y = p.y + Math.sin(zeit * p.v + p.a) * .35; p.s.material.rotation = p.a; } w.g.scale.setScalar(.35 + .65 * ein); }
    for (const [id, w] of teile.rauch) if (!da.has(id)) { grp.remove(w.g); teile.rauch.delete(id); }
    // Melder, Markierungen, aufgedeckte Minen: neu aufbauen, wenn sich die Liste ändert
    const lk = JSON.stringify([op.me, op.mk, sn ? [] : Z.mi, Z.phase === 'spawn' ? op.ts : 0]);
    if (lk !== teile.lk) { teile.lk = lk; for (const m of [...teile.me, ...teile.mk, ...teile.mi]) grp.remove(m); teile.me = []; teile.mk = []; teile.mi = [];
      for (const q of op.me) { const g = new THREE.Group(), y = hoehe(q[0], q[1]); g.position.set(q[0], y, q[1]); g.add(stab(0, 0, 0, 0, .5, 0, .02, METALL)); const b = new THREE.Mesh(new THREE.BoxGeometry(.14, .1, .1), DUNKEL); b.position.y = .52; const led = new THREE.Mesh(new THREE.SphereGeometry(.03, 6, 4), new THREE.MeshBasicMaterial({ color: 0x40c8ff })); led.position.set(0, .58, 0); g.add(b, led); if (!sn) { const kr = ring(OP.MELDER_R, 0x40c8ff, .12); kr.position.y = .07; g.add(kr); } grp.add(g); teile.me.push(g); }
      if (!sn && Z.phase === 'spawn') (op.ts || []).forEach((q, t) => { if (!q) return; const kr = ring(3.4, new THREE.Color(c.FARBE[t]).getHex(), .5); kr.position.set(q[0], hoehe(q[0], q[1]) + .12, q[1]); kr.material.depthTest = false; grp.add(kr); teile.mk.push(kr); }); // Startpunkte der Trupps in der Vorbereitung
      if (!sn) { const FARBE = { mine: 0xffb300, blick: 0xff5a3c, weg: 0x7fe08a, sammel: 0x6fc3ff };
        for (const q of op.mk) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: FARBE[q[0]] || 0xffffff, transparent: true, opacity: .9, depthWrite: false, depthTest: false, fog: false })); s.position.set(q[1], hoehe(q[1], q[2]) + 1.6, q[2]); s.scale.setScalar(1.1); s.renderOrder = 8; grp.add(s); teile.mk.push(s); }
        for (const q of Z.mi || []) { const g = new THREE.Group(); g.position.set(q[0], hoehe(q[0], q[1]), q[1]); g.add(stab(0, 0, 0, 0, .7, 0, .012, METALL)); const f = new THREE.Mesh(new THREE.PlaneGeometry(.26, .18), new THREE.MeshBasicMaterial({ color: 0xff3a22, side: THREE.DoubleSide })); f.position.set(.13, .6, 0); const kr = ring(1.05, 0xff3a22, .1); kr.position.y = .05; g.add(f, kr); grp.add(g); teile.mi.push(g); } } }
    // Leuchtkugel sinkt langsam herab
    const lz = teile.lz; if (op.lz) { if (!lz.licht.visible) lz.y = 26; lz.y = Math.max(9, lz.y - dt * 1.6); lz.licht.visible = lz.kugel.visible = true; const y = hoehe(op.lz[0], op.lz[1]) + lz.y; lz.licht.position.set(op.lz[0], y, op.lz[1]); lz.kugel.position.copy(lz.licht.position); lz.licht.intensity = 260 * (.9 + .1 * Math.sin(zeit * 30)); } else lz.licht.visible = lz.kugel.visible = false;
    // Jeder trägt sichtbar ein Teil für die Aufgabe seines Trupps auf dem Rücken
    if (figuren) { const zaehler = [0, 0, 0];
      for (const q of Z.sp) { const f = figuren.get(q.id); if (!f || !(q.tr >= 0) || q.id === Z.sniper) continue; const nr = zaehler[q.tr]++, art = q.tr + ':' + (q.tr === 1 ? nr % 3 : nr % 2);
        if (f.opTeilArt !== art || (f.opTeil && f.opTeil.parent !== f.fig.grp)) { if (f.opTeil && f.opTeil.parent) f.opTeil.parent.remove(f.opTeil); f.opTeil = baueTeil(q.tr, q.tr === 1 ? nr % 3 : nr % 2); f.opTeilArt = art; f.fig.grp.add(f.opTeil); }
        const t = f.opTeil, weg = (q.tr === 1 && an && an[2] > ((nr % 3) + 1) / 3 - .02) || (q.tr === 2 && nr % 2 === 0 && op.dr[1]) || !q.l;
        t.visible = !weg; if (!weg) { const steht = f.h === 2, kniet = f.h === 1; t.position.set(kniet ? .32 : 0, steht ? 1.28 : kniet ? .5 : .43, steht ? -.2 : kniet ? -.1 : -.12); t.rotation.set(steht ? Math.PI / 2 - .25 : kniet ? .5 : 0, 0, kniet ? .3 : 0); } } }
    // Mitglieder anderer Trupps: statt des Namens ein Punkt in Truppfarbe über dem Kopf
    if (figuren) for (const f of figuren.values()) { if (f.opFremd && !f.opPunkt) { f.opPunkt = new THREE.Sprite(new THREE.SpriteMaterial({ map: punktTex, transparent: true, depthTest: false, depthWrite: false, fog: false })); f.opPunkt.renderOrder = 8; G.szene.add(f.opPunkt); } if (f.opPunkt) { f.opPunkt.visible = !!f.opFremd; if (f.opFremd) { f.opPunkt.position.copy(f.tag.position); f.opPunkt.scale.setScalar(Math.max(.28, f.tag.scale.y * .55)); f.opPunkt.material.color.set(c.FARBE[f.opTr] || '#ffffff'); } } }
    // Verwundete Kameraden: rotes Zeichen über ihnen (nur für das eigene Team)
    if (figuren) for (const q of Z.sp) { const f = figuren.get(q.id); if (!f) continue; const wund = !sn && q.wu > 0 && q.l && q.id !== ichId; if (wund && !f.opWund) { f.opWund = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xff3020, transparent: true, depthTest: false, depthWrite: false, fog: false })); f.opWund.renderOrder = 9; G.szene.add(f.opWund); } if (f.opWund) { f.opWund.visible = !!wund; if (wund) { f.opWund.position.set(f.x, hoehe(f.x, f.z) + 1.5 + Math.sin(zeit * 4) * .12, f.z); f.opWund.scale.setScalar(.9 + .2 * Math.sin(zeit * 6)); } } }
  }
  // Ausschlag eines Bewegungsmelders: wachsender Ring an der Stelle (für den Sniper)
  function ping(x, z, farbe = 0x40c8ff) { if (!szene) return; const m = ring(1.2, new THREE.Color(farbe).getHex(), .25); m.position.set(x, hoehe(x, z) + .3, z); m.material.depthTest = false; m.material.fog = false; szene.add(m); pings.push({ m, t: 0 }); }
  return { tick, ping };
}
