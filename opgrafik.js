// Sniper Tower – Modelle und Effekte für den Modus „Operation": Posten, Antenne, Draht, Rauch, Melder, Leuchtkugel
import { OP } from './einsatz.js?v=0.37.0';

export function baueOpGrafik(c) {
  const { THREE, K, hoehe } = c;
  let szene = null, grp = null, teile = null, key = '', zeit = 0;
  const pings = [];
  const tex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
  const mat = (farbe, o = {}) => new THREE.MeshLambertMaterial(Object.assign({ color: farbe }, o));
  const HOLZ = mat(0x6b5a3e), METALL = mat(0x3c4347), DUNKEL = mat(0x1b1e20), TUCH = mat(0x4d5a3a, { side: THREE.DoubleSide });
  const stab = (x0, y0, z0, x1, y1, z1, r, m) => { const d = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0), l = d.length(), s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 6), m); s.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return s; };
  const ring = (r, farbe, breite = .18) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - breite, r, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: farbe, transparent: true, opacity: .7, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 3; return m; };
  const kreisLinie = (r, y, von = 0, bis = 6.2832, n = 120, farbe = 0x2a2d2f) => { const p = []; for (let i = 0; i <= n; i++) { const a = von + (bis - von) * i / n, x = Math.cos(a) * r, z = Math.sin(a) * r; p.push(x, hoehe(x, z) + y, z); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return new THREE.Line(g, new THREE.LineBasicMaterial({ color: farbe })); };

  function leeren() { if (grp && szene) { szene.remove(grp); grp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } grp = null; teile = null; key = ''; }
  function baue(Z, sn) {
    const op = Z.op; grp = new THREE.Group(); szene.add(grp);
    teile = { po: [], rauch: new Map(), me: [], mk: [], mi: [] };
    // Beobachtungsposten: Dreibein mit Tarnnetz, Kreis am Boden (nur für die Angreifer sichtbar)
    op.po.forEach(q => { const g = new THREE.Group(), y = hoehe(q[0], q[1]); g.position.set(q[0], y, q[1]);
      for (let i = 0; i < 3; i++) { const a = i * 2.094; g.add(stab(Math.cos(a) * .55, 0, Math.sin(a) * .55, 0, 1.15, 0, .025, HOLZ)); }
      const netz = new THREE.Mesh(new THREE.ConeGeometry(.75, .5, 6, 1, true), TUCH); netz.position.y = 1.05; g.add(netz);
      const fern = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, .32, 8).rotateZ(Math.PI / 2), DUNKEL); fern.position.y = 1.2; g.add(fern);
      const kreis = ring(4, 0x6fc3ff), fort = ring(3.7, 0xffb300, .35); kreis.position.y = .06; fort.position.y = .08; g.add(kreis, fort);
      g.visible = !sn; grp.add(g); teile.po.push({ g, kreis, fort }); });
    // Draht um den Turm: Pfähle und zwei Drähte
    const dr = new THREE.Group();
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, x = Math.cos(a) * OP.RW, z = Math.sin(a) * OP.RW; if (op.dr[1] && Math.abs(Math.atan2(Math.sin(a - op.dr[2]), Math.cos(a - op.dr[2]))) < .3) continue; const y = hoehe(x, z); dr.add(stab(x, y, z, x, y + 1, z, .035, HOLZ)); }
    for (const h of [.35, .65, .95]) dr.add(op.dr[1] ? kreisLinie(OP.RW, h, op.dr[2] + .3, op.dr[2] - .3 + 6.2832) : kreisLinie(OP.RW, h));
    grp.add(dr);
    // Stacheldraht-Ring: Rollen aus Schlaufen
    if (op.rs > 0) { const p = [], n = 900; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, k = i * .9, rr = op.rs + Math.cos(k) * .45, x = Math.cos(a) * rr, z = Math.sin(a) * rr; p.push(x, hoehe(x, z) + .45 + Math.sin(k) * .4, z); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); grp.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x5a5f62 }))); }
    // Antenne: Mast auf Dreibein mit drehbarer Richtantenne
    const an = new THREE.Group(), mast = new THREE.Group(), kopf = new THREE.Group();
    for (let i = 0; i < 3; i++) { const a = i * 2.094; mast.add(stab(Math.cos(a) * .7, 0, Math.sin(a) * .7, 0, 1.1, 0, .03, METALL)); }
    mast.add(stab(0, 0, 0, 0, 3.2, 0, .04, METALL));
    kopf.add(stab(0, 0, -.9, 0, 0, .9, .025, METALL)); for (let i = 0; i < 5; i++) { const z = -.8 + i * .4, l = .55 - i * .07; kopf.add(stab(-l, 0, z, l, 0, z, .015, METALL)); }
    const lampe = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3020 })); lampe.position.y = .16; kopf.add(lampe);
    kopf.position.y = 3.15; mast.add(kopf);
    const platz = ring(3.2, 0xffb300), kiste = new THREE.Mesh(new THREE.BoxGeometry(.55, .3, .38), mat(0x3d4a34)); kiste.position.set(.9, .15, .2); platz.position.y = .06;
    an.add(mast, platz, kiste); an.visible = false; grp.add(an);
    teile.an = { g: an, mast, kopf, lampe, platz };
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
    if (!Z || !Z.mo || !Z.op || Z.phase === 'lobby' || Z.phase === 'ende') { if (grp) leeren(); return; }
    const op = Z.op, k = [Z.nr, sn, op.po.length, op.dr[1], op.dr[2], op.rs, K.R].join('|');
    if (k !== key || !grp) { leeren(); szene = G.szene; baue(Z, sn); key = k; }
    op.po.forEach((q, i) => { const t = teile.po[i]; if (!t) return; t.kreis.material.color.setHex(q[3] ? 0x58d68d : 0x6fc3ff); t.fort.visible = !q[3] && q[2] > 0; if (t.fort.visible) { t.fort.scale.setScalar(Math.max(.05, q[2])); t.fort.material.opacity = .5 + .3 * Math.sin(zeit * 6); } });
    // Antenne
    const a = teile.an, an = op.an; a.g.visible = !!an && (!sn || an[2] > .15);
    if (an) { a.g.position.set(an[0], hoehe(an[0], an[1]), an[1]); a.mast.visible = an[2] > .02; a.mast.scale.set(1, Math.max(.05, an[2]), 1); a.kopf.visible = an[2] >= 1; a.kopf.rotation.y = -an[3] * Math.PI / 180; a.platz.visible = !sn && !an[4]; a.lampe.material.color.setHex(an[4] ? 0x40ff70 : 0xff3020); a.lampe.visible = an[4] || Math.sin(zeit * 7) > 0; }
    // Rauch
    const da = new Set();
    for (const r of op.ra) { const id = r[0] + ';' + r[1]; da.add(id); let w = teile.rauch.get(id); if (!w) { w = rauchNeu(r); teile.rauch.set(id, w); } w.alt += dt; const ein = Math.min(1, w.alt / 2.5), aus = Math.min(1, r[2] / 6), o = .82 * ein * aus; for (const p of w.sp) { p.s.material.opacity = o; p.a += dt * p.v * .2; p.s.position.y = p.y + Math.sin(zeit * p.v + p.a) * .35; p.s.material.rotation = p.a; } w.g.scale.setScalar(.35 + .65 * ein); }
    for (const [id, w] of teile.rauch) if (!da.has(id)) { grp.remove(w.g); teile.rauch.delete(id); }
    // Melder, Markierungen, aufgedeckte Minen: neu aufbauen, wenn sich die Liste ändert
    const lk = JSON.stringify([op.me, op.mk, sn ? [] : Z.mi]);
    if (lk !== teile.lk) { teile.lk = lk; for (const m of [...teile.me, ...teile.mk, ...teile.mi]) grp.remove(m); teile.me = []; teile.mk = []; teile.mi = [];
      for (const q of op.me) { const g = new THREE.Group(), y = hoehe(q[0], q[1]); g.position.set(q[0], y, q[1]); g.add(stab(0, 0, 0, 0, .5, 0, .02, METALL)); const b = new THREE.Mesh(new THREE.BoxGeometry(.14, .1, .1), DUNKEL); b.position.y = .52; const led = new THREE.Mesh(new THREE.SphereGeometry(.03, 6, 4), new THREE.MeshBasicMaterial({ color: 0x40c8ff })); led.position.set(0, .58, 0); g.add(b, led); if (!sn) { const kr = ring(OP.MELDER_R, 0x40c8ff, .12); kr.position.y = .07; g.add(kr); } grp.add(g); teile.me.push(g); }
      if (!sn) { const FARBE = { mine: 0xffb300, blick: 0xff5a3c, weg: 0x7fe08a, sammel: 0x6fc3ff };
        for (const q of op.mk) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: FARBE[q[0]] || 0xffffff, transparent: true, opacity: .9, depthWrite: false, depthTest: false, fog: false })); s.position.set(q[1], hoehe(q[1], q[2]) + 1.6, q[2]); s.scale.setScalar(1.1); s.renderOrder = 8; grp.add(s); teile.mk.push(s); }
        for (const q of Z.mi || []) { const g = new THREE.Group(); g.position.set(q[0], hoehe(q[0], q[1]), q[1]); g.add(stab(0, 0, 0, 0, .7, 0, .012, METALL)); const f = new THREE.Mesh(new THREE.PlaneGeometry(.26, .18), new THREE.MeshBasicMaterial({ color: 0xff3a22, side: THREE.DoubleSide })); f.position.set(.13, .6, 0); const kr = ring(1.05, 0xff3a22, .1); kr.position.y = .05; g.add(f, kr); grp.add(g); teile.mi.push(g); } } }
    // Leuchtkugel sinkt langsam herab
    const lz = teile.lz; if (op.lz) { if (!lz.licht.visible) lz.y = 26; lz.y = Math.max(9, lz.y - dt * 1.6); lz.licht.visible = lz.kugel.visible = true; const y = hoehe(op.lz[0], op.lz[1]) + lz.y; lz.licht.position.set(op.lz[0], y, op.lz[1]); lz.kugel.position.copy(lz.licht.position); lz.licht.intensity = 260 * (.9 + .1 * Math.sin(zeit * 30)); } else lz.licht.visible = lz.kugel.visible = false;
    // Verwundete Kameraden: rotes Zeichen über ihnen (nur für das eigene Team)
    if (figuren) for (const q of Z.sp) { const f = figuren.get(q.id); if (!f) continue; const wund = !sn && q.wu > 0 && q.l && q.id !== ichId; if (wund && !f.opWund) { f.opWund = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xff3020, transparent: true, depthTest: false, depthWrite: false, fog: false })); f.opWund.renderOrder = 9; G.szene.add(f.opWund); } if (f.opWund) { f.opWund.visible = !!wund; if (wund) { f.opWund.position.set(f.x, hoehe(f.x, f.z) + 1.5 + Math.sin(zeit * 4) * .12, f.z); f.opWund.scale.setScalar(.9 + .2 * Math.sin(zeit * 6)); } } }
  }
  // Ausschlag eines Bewegungsmelders: wachsender Ring an der Stelle (für den Sniper)
  function ping(x, z) { if (!szene) return; const m = ring(1.2, 0x40c8ff, .25); m.position.set(x, hoehe(x, z) + .3, z); m.material.depthTest = false; m.material.fog = false; szene.add(m); pings.push({ m, t: 0 }); }
  return { tick, ping };
}
