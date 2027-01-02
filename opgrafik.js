// Sniper Tower – Modelle und Effekte für den Modus „Operation": Posten, Antenne, Draht, Rauch, Melder, Leuchtkugel
import { OP } from './einsatz.js?v=0.56.1';
import { OP2 } from './einsatz2.js?v=0.56.1';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { baueSoldatModell } from './modelle.js?v=0.56.1-natur2';
import { Box3, Vector3 } from './lib/three.module.js';
const kasten = new Box3(), vGr = new Vector3();
/* Hubschrauber-Modell: „Rescue Helicopter (low poly)" von blueskinrulez (Sketchfab), über OpenGameArt, Lizenz CC-BY 4.0 – hier olivgrün eingefärbt */
/* Lastwagen der Verstärkung und Sanitätswagen: aus der Bauapp gebacken (PC 2K, Handy leichter) */
const FZ_VORLAGE = {}; { const grobL = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches; for (const n of ['lkw', 'sanka']) try { new GLTFLoader().load(new URL('./modelle/bau/' + n + (grobL ? '_g' : '') + '.glb', import.meta.url).href, g => { FZ_VORLAGE[n] = g; }, undefined, () => { }); } catch (e) { } }
const FZ_GROB = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches; let fernT = 0;
let heliVorlage = null; try { new GLTFLoader().load(new URL('./modelle/heli/heli.gltf', import.meta.url).href, g => { heliVorlage = g; }, undefined, () => { }); } catch (e) { }

export function baueOpGrafik(c) {
  const { THREE, K, hoehe } = c;
  let szene = null, grp = null, teile = null, key = '', zeit = 0;
  const pings = [];
  const weich = t => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; return t; }; /* keine Verkleinerungsstufen: Auf manchen Handys blieben sie leer und zeigten bunte Punkte */
  const tex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return weich(new THREE.CanvasTexture(cv)); })();
  /* Rauchschwade: viele weiche, unregelmäßig verteilte Ballen in einem Bild – wirkt wolkig statt wie eine glatte Kugel */
  const rauchTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); let s = 7; const zf = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const a = zf() * 6.283, d = Math.sqrt(zf()) * 30, r = 16 + zf() * 22, px = 64 + Math.cos(a) * d, py = 64 + Math.sin(a) * d, g = x.createRadialGradient(px, py, 1, px, py, r), h = 205 + Math.floor(zf() * 50); g.addColorStop(0, `rgba(${h},${h},${h},.34)`); g.addColorStop(.6, `rgba(${h},${h},${h},.14)`); g.addColorStop(1, `rgba(${h},${h},${h},0)`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } return weich(new THREE.CanvasTexture(cv)); })();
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
  // ---------------------------------------------------------------- Fahrzeuge, Soldaten, Helikopter
  const kreuzTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fillStyle = '#d02a1c'; x.fill(); x.lineWidth = 4; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = '#fff'; x.fillRect(26, 12, 12, 40); x.fillRect(12, 26, 40, 12); return new THREE.CanvasTexture(cv); })();
  /* Geländewagen der Verstärkung / Sanitätswagen: Rahmen, Kotflügel, Fahrerhaus mit Scheiben, Pritsche mit Plane über Spriegeln, Stoßstange, Reserverad, Profilreifen mit Felgen */
  function baueFahrzeug(sani) {
    { const v = FZ_VORLAGE[sani ? 'sanka' : 'lkw']; if (v) { const g = new THREE.Group(), m = v.scene.clone(true); m.traverse(o => { if (!o.isMesh) return; if (/_Glow|_Feuer|_Lichtstrahlen/.test(o.name)) { o.visible = false; return; } o.castShadow = true; o.frustumCulled = false; if (o.material && o.material.isMeshStandardMaterial) { o.material.envMapIntensity = 1; } }); m.scale.setScalar(sani ? .95 : .72); g.add(m);
        if (sani) for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.PlaneGeometry(.8, .8), new THREE.MeshBasicMaterial({ map: kreuzTex, transparent: true, side: THREE.DoubleSide })); k.position.set(s * 1.06, 1.22, -.9); k.rotation.y = s * Math.PI / 2; g.add(k); }
        return g; } }
    const g = new THREE.Group(), lack = mat(sani ? 0xdcd9cc : 0x39432c), lack2 = mat(sani ? 0xc9c5b6 : 0x2e3724), plane = mat(sani ? 0xd2cebf : 0x4a5437), dunkel = mat(0x16181a), felge = mat(0x3a3f36), glas = new THREE.MeshLambertMaterial({ color: 0x23323a, emissive: 0x0b1418 });
    const teil = (b, h, t, m, x, y, z, rx = 0, rz = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); g.add(q); return q; };
    teil(1.7, .18, 4.5, dunkel, 0, .62, 0); /* Rahmen */
    teil(1.9, .5, 1.5, lack, 0, 1.02, 1.5); teil(1.86, .12, 1.45, lack2, 0, 1.31, 1.5, -.05); /* Motorhaube */
    teil(1.7, .34, .1, dunkel, 0, 1.0, 2.27); for (let i = -3; i <= 3; i++) teil(.05, .3, .04, felge, i * .2, 1.0, 2.33); /* Kühlergrill */
    teil(2.0, .16, .16, dunkel, 0, .72, 2.38); teil(2.0, .14, .14, dunkel, 0, .72, -2.3); /* Stoßstangen */
    teil(1.9, .62, 1.3, lack, 0, 1.08, .1); teil(1.9, .08, 1.36, lack2, 0, 2.02, .08); /* Fahrerhaus unten, Dach */
    for (const x of [-.92, .92]) { teil(.08, .62, .08, lack, x, 1.7, .72); teil(.08, .62, .08, lack, x, 1.7, -.52); const sf = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .52), glas); sf.position.set(x * 1.01, 1.7, .1); sf.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2; g.add(sf); }
    { const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.72, .6), glas); ws.position.set(0, 1.7, .77); ws.rotation.x = -.16; g.add(ws); const hs = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .4), glas); hs.position.set(0, 1.72, -.56); hs.rotation.y = Math.PI; g.add(hs); }
    teil(1.9, .5, 1.75, lack, 0, 1.02, -1.42); /* Pritsche */
    { const pl = new THREE.Mesh(new THREE.CylinderGeometry(.97, .97, 1.72, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), plane); pl.scale.set(1, .78, 1); pl.position.set(0, 1.28, -1.42); g.add(pl); teil(1.88, .76, .04, plane, 0, 1.62, -.56); for (const z of [-.75, -1.42, -2.1]) { const sp = new THREE.Mesh(new THREE.TorusGeometry(.98, .025, 4, 10, Math.PI), dunkel); sp.scale.set(1, .78, 1); sp.position.set(0, 1.28, z); g.add(sp); } }
    for (const [x, z] of [[-1, 1.5], [1, 1.5], [-1, -1.45], [1, -1.45]]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .34, 14).rotateZ(Math.PI / 2), dunkel); r.position.set(x, .5, z); const f = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .36, 8).rotateZ(Math.PI / 2), felge); f.position.copy(r.position); g.add(r, f); teil(.42, .08, 1.25, lack2, x * .98, 1.06, z); }
    { const res = new THREE.Mesh(new THREE.CylinderGeometry(.46, .46, .28, 12).rotateX(Math.PI / 2), dunkel); res.position.set(0, 1.25, -2.42); g.add(res); }
    for (const x of [-.68, .68]) { const l = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff2c0 })); l.scale.z = .5; l.position.set(x, 1.05, 2.28); g.add(l); const rl = new THREE.Mesh(new THREE.BoxGeometry(.16, .1, .04), new THREE.MeshBasicMaterial({ color: 0x8a1410 })); rl.position.set(x, .95, -2.31); g.add(rl); }
    if (sani) { for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.PlaneGeometry(.8, .8), new THREE.MeshBasicMaterial({ map: kreuzTex, transparent: true, side: THREE.DoubleSide })); k.position.set(s * .975, 1.5, -1.42); k.rotation.y = s * Math.PI / 2; g.add(k); } const bl = new THREE.Mesh(new THREE.BoxGeometry(.5, .12, .16), new THREE.MeshBasicMaterial({ color: 0x2f6bff })); bl.position.set(0, 2.12, .1); g.add(bl); }
    else { teil(.5, .3, .32, lack2, -.6, 1.42, -2.0); teil(.5, .3, .32, lack2, .55, 1.42, -1.1); } /* Kisten auf der Pritsche */
    return g;
  }
  const UNIFORM = mat(0x5b5f43), HAUT = mat(0xc49a78), HELM = mat(0x2f3a28);
  function baueSoldat(sani) {
    { const m = baueSoldatModell(sani); if (m) { const koerper = m.userData.k; if (!sani) { const gewehr = stab(.1, 1.36, .12, -.02, 1.42, .98, .028, DUNKEL); const blitz = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffd070, blending: THREE.AdditiveBlending, depthWrite: false })); blitz.position.set(-.03, 1.44, 1.08); blitz.scale.setScalar(.7); blitz.visible = false; koerper.add(gewehr, blitz); m.userData.blitz = blitz; const pk = new THREE.Sprite(new THREE.SpriteMaterial({ map: punktTex, color: 0x58d68d, transparent: true, depthTest: false, depthWrite: false, fog: false })); pk.position.y = 2.25; pk.renderOrder = 8; pk.visible = false; m.add(pk); m.userData.punkt = pk; } else { const tasche = new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .14), mat(0xb8281c)); tasche.position.set(.28, 1.0, 0); koerper.add(tasche); } return m; } }
    const g = new THREE.Group(), stoff = sani ? mat(0xd8d4c6) : UNIFORM, koerper = new THREE.Group();
    const rumpf = new THREE.Mesh(new THREE.BoxGeometry(.46, .62, .26), stoff); rumpf.position.y = 1.2; const kopf = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), HAUT); kopf.position.y = 1.66; const helm = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 6, 0, 6.3, 0, 1.7), HELM); helm.position.y = 1.69;
    const beinL = new THREE.Mesh(new THREE.BoxGeometry(.18, .88, .2), stoff), beinR = beinL.clone(); beinL.geometry.translate(0, -.44, 0); beinL.position.set(-.12, .9, 0); beinR.position.set(.12, .9, 0);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(.13, .6, .15), stoff), armR = armL.clone(); armL.geometry.translate(0, -.26, 0); armL.position.set(-.3, 1.48, 0); armR.position.set(.3, 1.48, 0); armL.rotation.x = armR.rotation.x = -1.1;
    koerper.add(rumpf, kopf, helm, beinL, beinR, armL, armR);
    if (!sani) { const gewehr = stab(.12, 1.22, .05, -.05, 1.3, .95, .028, DUNKEL); const blitz = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffd070, blending: THREE.AdditiveBlending, depthWrite: false })); blitz.position.set(-.06, 1.32, 1.05); blitz.scale.setScalar(.7); blitz.visible = false; koerper.add(gewehr, blitz); g.userData.blitz = blitz; }
    else { const tasche = new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .14), mat(0xb8281c)); tasche.position.set(.28, 1.0, 0); koerper.add(tasche); }
    if (!sani) { const pk = new THREE.Sprite(new THREE.SpriteMaterial({ map: punktTex, color: 0x58d68d, transparent: true, depthTest: false, depthWrite: false, fog: false })); pk.position.y = 2.25; pk.renderOrder = 8; pk.visible = false; g.add(pk); g.userData.punkt = pk; }
    g.add(koerper); g.userData.k = koerper; g.userData.beine = [beinL, beinR]; g.userData.ph = Math.random() * 6; return g;
  }
  /* Anflug: Je Trupp bringt ein Hubschrauber die Leute von der Basis außerhalb der Karte zum Absprungpunkt. */
  const v0 = new THREE.Vector3(), v1 = new THREE.Vector3();
  const trans = [null, null, null]; let meinTr = -1, anflugAn = false;
  function anflugTick(Z, sn, dt) {
    const op = Z.op, vor = Z.phase === 'spawn'; anflugAn = false;
    for (let t = 0; t < 3; t++) { const q = op.ts && op.ts[t]; let h = trans[t]; const seil = !vor && Z.sp.some(p => p.tr === t && p.lu > 0);
      if (h && h.parent !== szene) { h = trans[t] = null; }
      if (!q || (!vor && !seil && !(h && h.userData.weg < 16))) { if (h) h.visible = false; continue; }
      if (!h) { h = trans[t] = baueHeli(); h.remove(h.userData.licht); h.scale.setScalar(1.35); h.userData.weg = 0; h.userData.x = null; szene.add(h); }
      const ud = h.userData, a = Math.atan2(q[1], q[0]), R0 = K.R + 330, rz = Math.hypot(q[0], q[1]); let zx, zz, zy = hoehe(q[0], q[1]) + 18.5;
      if (vor) { ud.weg = 0; const u = Math.max(0, Math.min(1, 1 - (Z.zeit - 1) / 44)), e = 1 - (1 - u) * (1 - u), r = R0 + (rz - R0) * e; zx = Math.cos(a) * r; zz = Math.sin(a) * r; zy += (1 - e) * 55; }
      else if (seil) { if (!h.visible) ud.x = null; ud.weg = 0; let n = 0, sx = 0, sz = 0; for (const p of Z.sp) if (p.tr === t && p.lu > 0 && p.x != null) { sx += p.x; sz += p.z; n++; } zx = n ? sx / n : q[0]; zz = n ? sz / n : q[1]; zy = hoehe(zx, zz) + 18.5; if (ud.x == null) { ud.x = zx + Math.cos(a) * 30; ud.z = zz + Math.sin(a) * 30; ud.y = zy + 22; } }
      else { ud.weg += dt; const w = ud.weg; zx = q[0] - Math.sin(a) * w * w * 1.6 - Math.cos(a) * w * 6; zz = q[1] + Math.cos(a) * w * w * 1.6 - Math.sin(a) * w * 6; zy += w * 2.5; }
      if (ud.x == null) { ud.x = zx; ud.z = zz; ud.y = zy; } const ax = ud.x, az = ud.z, f = Math.min(1, dt * 1.6); ud.x += (zx - ud.x) * f; ud.z += (zz - ud.z) * f; ud.y += (zy - ud.y) * f;
      const fx = ud.x - ax, fz = ud.z - az; if (Math.hypot(fx, fz) > .002) { const zw = Math.atan2(fx, fz); let d = zw - (ud.w ?? zw); d = Math.atan2(Math.sin(d), Math.cos(d)); ud.w = (ud.w ?? zw) + d * Math.min(1, dt * 3); } if (ud.w == null) ud.w = Math.atan2(-Math.cos(a), -Math.sin(a));
      { /* Fluglage: Nase runter im Vorwärtsflug, Nase hoch beim Abbremsen (Abfangen vor dem Schweben), Schräglage in der Kurve, im Schwebeflug leichtes Pendeln und Driften */
        const d1 = Math.max(.001, dt), v = Math.hypot(fx, fz) / d1, av = (v - (ud.v || 0)) / d1, dw = ((ud.w || 0) - (ud.wAlt ?? ud.w ?? 0)); ud.wAlt = ud.w; ud.v = v;
        const nickZ = Math.max(-.3, Math.min(.26, Math.min(v, 40) * .0062 + Math.max(-9, Math.min(9, av)) * .03)), rollZ = Math.max(-.45, Math.min(.45, -Math.atan2(Math.sin(dw), Math.cos(dw)) / d1 * .55)), k = Math.min(1, dt * 2.2);
        ud.nick = (ud.nick || 0) + (nickZ - (ud.nick || 0)) * k; ud.roll = (ud.roll || 0) + (rollZ - (ud.roll || 0)) * k; const ruhig = v < 3 ? 1 : 0;
        h.visible = true; h.position.set(ud.x + Math.sin(zeit * .43 + t * 2) * .35 * ruhig, ud.y + Math.sin(zeit * 1.1 + t) * .35 + Math.sin(zeit * 2.9 + t) * .06, ud.z + Math.cos(zeit * .37 + t) * .35 * ruhig);
        heliModell(h, dt); h.rotation.set(ud.nick + Math.sin(zeit * .9 + t) * .018, ud.w + Math.sin(zeit * .31 + t) * .03 * ruhig, ud.roll + Math.sin(zeit * .7 + t) * .03, 'YXZ'); ud.rotor.rotation.y += dt * 31; ud.hr.rotation.x += dt * 47; }
      ud.seil = seil; if (vor && !sn && t === meinTr && Z.zeit < 22) anflugAn = true; }
  }
  function anflug() { const h = anflugAn && trans[meinTr]; if (!h || !h.visible) return null; return { x: h.position.x, y: h.position.y, z: h.position.z, w: h.userData.w || 0 }; }
  /* geladenes Modell einsetzen, sobald es da ist: olivgrün, dunkle Scheiben, drehender Rotor aus der mitgelieferten Bewegung */
  let heliFarben = null;
  /* Verschmelzen: viele kleine, einfarbige Einzelteile werden zu einem Netz mit Farbe je Eckpunkt – ein Zeichenaufruf statt je Teil einer. Bewegliche Knoten (Rotoren) behalten ihr eigenes Netz. */
  function buendle(wurzel, bewegt = new Set()) { wurzel.updateMatrixWorld(true); const topf = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3(), rel = new THREE.Matrix4();
    wurzel.traverse(o => { const m = o.material; if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(m) || m.map || m.transparent || !(m.isMeshLambertMaterial || m.isMeshBasicMaterial)) return; let an = o.parent; while (an !== wurzel && !bewegt.has(an.name)) an = an.parent; const k = an.uuid + m.type + m.side; let t = topf.get(k); if (!t) topf.set(k, t = { an, m, l: [] }); t.l.push(o); });
    for (const t of topf.values()) { if (t.l.length < 2 && t.l[0].parent === t.an) continue; const pos = [], nor = [], col = [], inv = t.an.matrixWorld.clone().invert();
      for (const o of t.l) { rel.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(rel); const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, ix = g.index, n = ix ? ix.count : P.count, f = o.material.color, e = o.material.emissive, r = f.r + (e ? e.r : 0), gr = f.g + (e ? e.g : 0), b = f.b + (e ? e.b : 0);
        for (let i = 0; i < n; i++) { const j = ix ? ix.getX(i) : i; v.fromBufferAttribute(P, j).applyMatrix4(rel); pos.push(v.x, v.y, v.z); if (N) v.fromBufferAttribute(N, j).applyMatrix3(nm).normalize(); else v.set(0, 1, 0); nor.push(v.x, v.y, v.z); col.push(r, gr, b); } }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeBoundingSphere();
      const M = t.m.isMeshBasicMaterial ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial, netz = new THREE.Mesh(geo, new M({ vertexColors: true, side: t.m.side })); netz.castShadow = t.l.some(o => o.castShadow); for (const o of t.l) o.parent.remove(o); t.an.add(netz); }
    return wurzel; }
  let heliFertig = null; const teilFertig = new Map();
  function heliModell(g, dt) { const ud = g.userData; if (ud.mixer) { ud.mixer.update(dt * 1.6); return; } if (!heliVorlage || ud.modell === false) return;
    try { if (!heliFarben) heliFarben = { 'Material': mat(0x4b5839), 'Material.005': mat(0x39442d), 'Material.002': new THREE.MeshLambertMaterial({ color: 0x0f181d, emissive: 0x06090b }), 'Material.001': mat(0x1b1e1b), 'Material.004': mat(0x151716) };
      if (!heliFertig) { const q = heliVorlage.scene.clone(true); q.traverse(o => { if (o.isMesh) { o.material = heliFarben[o.material.name] || heliFarben.Material; o.castShadow = false; } }); const bew = new Set(); for (const a of heliVorlage.animations) for (const tr of a.tracks) bew.add(tr.name.slice(0, tr.name.lastIndexOf('.'))); heliFertig = buendle(q, bew); }
      const m = heliFertig.clone(true); m.rotation.y = Math.PI; m.position.set(0, -1.7, -.6); m.scale.setScalar(.92);
      for (const e of ud.eigen || []) e.visible = false; g.add(m); ud.modell = m; if (g.scale.x > 1.2) g.scale.setScalar(1.12); ud.mixer = new THREE.AnimationMixer(m); if (heliVorlage.animations[0]) ud.mixer.clipAction(heliVorlage.animations[0]).play(); } catch (e) { ud.modell = false; } }
  function baueHeli() {
    const g = new THREE.Group(), lack = mat(0x46543a);
    const dkl = mat(0x1a1f18), bauch = mat(0x343f2c), glas = new THREE.MeshLambertMaterial({ color: 0x16242c, emissive: 0x0a1418 }), teil = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    /* Transporthubschrauber nach Art einer UH-1: runde Kabine mit verglaster Nase, offene Schiebetüren, Triebwerk mit Auspuff auf dem Dach, schlanker Heckausleger mit Seitenflosse, Zweiblatt-Rotor, Kufen */
    { const k = teil(new THREE.CapsuleGeometry(1.08, 2.7, 8, 16), lack, 0, 0, -.1); k.rotation.x = Math.PI / 2; k.scale.set(1.02, 1, .96); }                       // Kabine
    { const u = teil(new THREE.CapsuleGeometry(.9, 2.5, 6, 12), bauch, 0, -.42, -.15); u.rotation.x = Math.PI / 2; u.scale.set(1.05, 1, .7); }                      // dunklerer Bauch
    { const n = teil(new THREE.SphereGeometry(1.0, 16, 12, 0, Math.PI * 2, 0, Math.PI * .56), glas, 0, .02, 1.55); n.rotation.x = Math.PI / 2 + .28; n.scale.set(.98, .9, .95); } // verglaste Nase
    for (const x of [-1, 1]) { teil(new THREE.BoxGeometry(.05, 1.02, 1.75), dkl, x * 1.075, .02, -.35); teil(new THREE.BoxGeometry(.06, .62, .7), glas, x * 1.07, .28, .98); teil(new THREE.BoxGeometry(.07, 1.1, .08), lack, x * 1.09, .02, .55); } // offene Türen, Cockpitfenster, Türholm
    { const t = teil(new THREE.CapsuleGeometry(.5, 1.7, 6, 10), lack, 0, 1.12, -.75); t.rotation.x = Math.PI / 2; t.scale.set(1.15, 1, .8); const a = teil(new THREE.CylinderGeometry(.2, .26, .7, 10), dkl, 0, 1.2, -2.25); a.rotation.x = Math.PI / 2 - .25; } // Triebwerk, Auspuff
    { const b = teil(new THREE.CylinderGeometry(.14, .52, 5.9, 10), lack, 0, .5, -4.85); b.rotation.x = -Math.PI / 2 + .05; }                                           // Heckausleger
    { const f = teil(new THREE.BoxGeometry(.1, 2.3, .95), lack, 0, 1.55, -7.75); f.rotation.x = -.5; teil(new THREE.BoxGeometry(2.5, .06, .62), lack, 0, .62, -6.3); teil(new THREE.BoxGeometry(.06, .5, .5), lack, 0, .2, -7.55).rotation.x = .5; } // Seitenflosse, Höhenleitwerk, Sporn
    const rotor = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(13.4, .05, .42), DUNKEL); rotor.add(b); const st = new THREE.Mesh(new THREE.BoxGeometry(2.4, .05, .1), DUNKEL); st.rotation.y = Math.PI / 2; st.position.y = .16; rotor.add(st); rotor.add(new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .22, 8), DUNKEL));
      const dunst = new THREE.Mesh(new THREE.CircleGeometry(6.7, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x15181a, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide })); dunst.position.y = .02; rotor.add(dunst); } // die schnell drehenden Blätter verschwimmen zur Scheibe
    rotor.position.set(0, 2.12, -.45); teil(new THREE.CylinderGeometry(.08, .12, .62, 8), DUNKEL, 0, 1.82, -.45);
    const hr = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(.04, 2.5, .2), DUNKEL); hr.add(b); const d2 = new THREE.Mesh(new THREE.CircleGeometry(1.25, 20).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x15181a, transparent: true, opacity: .15, depthWrite: false, side: THREE.DoubleSide })); hr.add(d2); } hr.position.set(.24, 2.05, -7.95);
    for (const x of [-1, 1]) g.add(stab(x * 1.2, -1.55, -1.7, x * 1.2, -1.55, 1.8, .055, DUNKEL), stab(x * 1.2, -1.55, 1.8, x * 1.2, -1.38, 2.15, .055, DUNKEL), stab(x * .75, -.95, .95, x * 1.2, -1.55, .95, .045, DUNKEL), stab(x * .75, -.95, -1.05, x * 1.2, -1.55, -1.05, .045, DUNKEL));
    g.add(rotor, hr); g.userData.rotor = rotor; g.userData.hr = hr; g.userData.eigen = [...g.children]; /* die selbst gebauten Teile: nur Ersatz, bis das geladene Modell da ist */
    const licht = new THREE.SpotLight(0xfff3cc, 0, 120, .26, .5, .6), ziel = new THREE.Object3D(); licht.position.set(0, -1.2, 1.2); g.add(licht); g.userData.licht = licht; g.userData.ziel = ziel; licht.target = ziel;
    const kegel = new THREE.Mesh(new THREE.ConeGeometry(OP2.HELI_R, 1, 20, 1, true).translate(0, -.5, 0), new THREE.MeshBasicMaterial({ color: 0xfff3cc, transparent: true, opacity: .09, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); g.userData.kegel = kegel;
    const fleck = new THREE.Mesh(new THREE.CircleGeometry(OP2.HELI_R, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff3cc, transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); fleck.renderOrder = 4; g.userData.fleck = fleck;
    return g;
  }
  const sack = (() => { const geo = new THREE.SphereGeometry(.3, 8, 6); geo.scale(1.15, .5, .7); return geo; })();
  function baueSandsaecke() { const g = new THREE.Group(), m = mat(0x9b8a63); for (let lage = 0; lage < 3; lage++) for (let i = 0; i < 7 - lage; i++) { const a = (i - (6 - lage) / 2) * .19, s = new THREE.Mesh(sack, m); s.position.set(Math.sin(a) * 3.4, .16 + lage * .28, Math.cos(a) * 3.4 - 3.4 + 2.6); s.rotation.y = a + (lage % 2) * .08; g.add(s); } return g; }
  const schirmGeo = new THREE.SphereGeometry(2.3, 14, 6, 0, 6.3, 0, 1.15);
  function baueSchirm() { const g = new THREE.Group(), k = new THREE.Mesh(schirmGeo, new THREE.MeshLambertMaterial({ color: 0x4e5a3c, side: THREE.DoubleSide })); k.position.y = 4.4; g.add(k); for (let i = 0; i < 6; i++) { const a = i * 1.047; g.add(stab(Math.cos(a) * 2.05, 5.35, Math.sin(a) * 2.05, 0, 1.7, 0, .008, DUNKEL)); } return g; }
  const liste2 = { fz: [], so: [], md: [], sa: [], kr: [], mk: [] }; let heli = null;
  function tick2(Z, sn, dt, G) {
    const op = Z.op, ein = (arr, n, bau) => { while (arr.length < n) { const o = bau(arr.length); szene.add(o); arr.push(o); } arr.forEach((o, i) => { o.visible = i < n; }); };
    // Patrouillenfahrzeuge und Sandsäcke
    const pa = op.pa || []; ein(liste2.fz, pa.length, () => baueFahrzeug(false)); ein(liste2.sa, pa.length, () => baueSandsaecke());
    pa.forEach((q, i) => { const f = liste2.fz[i]; f.position.set(q[0], hoehe(q[0], q[1]), q[1]); f.rotation.y = q[2]; if (!q[3]) f.position.y += Math.abs(Math.sin(zeit * 13 + i)) * .05; const s = liste2.sa[i]; s.visible = !!q[5]; s.position.set(q[0], hoehe(q[0], q[1]), q[1]); s.rotation.y = Math.atan2(-q[0], -q[1]); });
    // Sanitätsfahrzeuge
    const md = op.md || []; ein(liste2.md, md.length, () => { const g2 = baueFahrzeug(true), a = baueSoldat(true), b = baueSoldat(true); a.position.set(1.8, 0, .6); b.position.set(-1.8, 0, -.4); a.visible = b.visible = false; g2.add(a, b); g2.userData.sani = [a, b]; return g2; });
    md.forEach((q, i) => { const f = liste2.md[i]; f.position.set(q[0], hoehe(q[0], q[1]), q[1]); f.rotation.y = q[2]; for (const s of f.userData.sani) { s.visible = !!q[3]; s.userData.k.rotation.x = .5 + Math.sin(zeit * 5 + s.userData.ph) * .12; } });
    // Soldaten
    const so = op.so || []; ein(liste2.so, so.length, () => baueSoldat(false));
    so.forEach((q, i) => { const f = liste2.so[i], ud = f.userData; if (ud.punkt) { ud.punkt.visible = !!sn; if (sn) ud.punkt.scale.setScalar(Math.max(.34, G.kamera.position.distanceTo(f.position) * (G.kamera.fov || 50) / 50 * .016)); } const vx = q[0] - (ud.x ?? q[0]), vz = q[1] - (ud.z ?? q[1]), geht = Math.hypot(vx, vz) > .01; ud.x = (ud.x ?? q[0]) + vx * Math.min(1, dt * 8); ud.z = (ud.z ?? q[1]) + vz * Math.min(1, dt * 8); if (Math.abs(vx) + Math.abs(vz) > 20) { ud.x = q[0]; ud.z = q[1]; }
      f.position.set(ud.x, hoehe(ud.x, ud.z), ud.z); { let dw = q[2] - (ud.w ?? q[2]); dw = Math.atan2(Math.sin(dw), Math.cos(dw)); ud.w = (ud.w ?? q[2]) + dw * Math.min(1, dt * 7); f.rotation.y = ud.w; } ud.tot = (ud.tot || 0) + ((q[3] ? 0 : 1) - (ud.tot || 0)) * Math.min(1, dt * 5); ud.k.rotation.x = -ud.tot * 1.5; ud.k.position.y = ud.tot * .22; ud.k.position.z = -ud.tot * .9;
      if (q[3] && geht) ud.ph += dt * 7; const s = q[3] && geht ? Math.sin(ud.ph) * .5 : 0; ud.beine[0].rotation.x = s; ud.beine[1].rotation.x = -s; if (q[3]) { const leb = 1 - ud.tot; ud.k.position.y += (geht ? Math.abs(Math.sin(ud.ph)) * .05 : Math.sin(zeit * 1.6 + ud.ph) * .008) * leb; ud.k.rotation.z = (geht ? Math.sin(ud.ph) * .05 : 0) * leb; ud.k.rotation.y = geht ? 0 : Math.sin(zeit * .45 + ud.ph * 3) * .45 * leb; ud.k.rotation.x += (q[4] ? .1 : geht ? .06 : 0) * leb; } if (ud.blitz) ud.blitz.visible = !!q[4] && !!q[3]; if (ud.tick) { /* weit entfernte Soldaten nicht animieren */ const nah = Math.hypot(ud.x - G.kamera.position.x, ud.z - G.kamera.position.z) < 160 || sn; if (nah) ud.tick(q[3] ? dt : 0); } });
    /* Pfähle, Drahtstücke und Markierungen sind einzelne kleine Teile (je ein Zeichenaufruf): Was am Boden weiter weg ist, als man es erkennen kann, wird nicht gezeichnet. Der Schütze sieht alles. */
    if (grp && (fernT -= dt) <= 0) { fernT = .3; const kp = G.kamera.position, grob = FZ_GROB, hochK = kp.y - hoehe(kp.x, kp.z) > 25, weit = sn || hochK ? 1e9 : grob ? 65 : 170, winzig = grob && hochK && !sn /* Handy-Übersicht: Pfähle, Pflöcke und anderer Kleinkram sind von oben kleiner als ein Bildpunkt, kosten aber je Stück einen Zeichenaufruf */, klein = c => { let r = c.userData.rG; if (r == null) { kasten.setFromObject(c); r = c.userData.rG = kasten.isEmpty() ? 0 : kasten.getSize(vGr).length() / 2; } return r < 1.5; }; const pruef = c => { const zu = winzig ? klein(c) : Math.hypot(c.position.x - kp.x, c.position.z - kp.z) > weit; if (zu && c.visible) { c.visible = false; c.userData.dAus = true; } else if (!zu && c.userData.dAus) { c.visible = true; c.userData.dAus = false; } }; for (const c of grp.children) { if (!c.isGroup && !c.isMesh) continue; if (c.position.x !== 0 || c.position.z !== 0) pruef(c); else if (c.isGroup && c.children.length > 6) { /* Sammelgruppe am Ursprung (z. B. der Drahtring): ihre Teile einzeln prüfen */ for (const d of c.children) if ((d.isMesh || d.isGroup) && (d.position.x !== 0 || d.position.z !== 0)) pruef(d); } } }
    anflugTick(Z, sn, dt);
    // Helikopter mit Suchscheinwerfer
    if (op.he) { if (!heli) { heli = baueHeli(); szene.add(heli, heli.userData.ziel, heli.userData.kegel, heli.userData.fleck); }
      const lx = op.he[0], lz = op.he[1], gy = hoehe(lx, lz), ud = heli.userData, hoch = 30, ax = ud.x ?? lx, az = ud.z ?? lz; ud.x = ax + (lx - ax) * Math.min(1, dt * 3); ud.z = az + (lz - az) * Math.min(1, dt * 3);
      const an = !(op.hk[0] > 0 && Math.sin(zeit * 2.1) > -.3 && Math.sin(zeit * 31) > -.6);
      heliModell(heli, dt); heli.visible = true; heli.position.set(ud.x, gy + hoch + Math.sin(zeit * 1.3) * .6, ud.z); const fx = ud.x - ax, fz = ud.z - az; if (Math.hypot(fx, fz) > .002) { const zw = Math.atan2(fx, fz); let d = zw - (ud.w ?? zw); d = Math.atan2(Math.sin(d), Math.cos(d)); ud.w = (ud.w ?? zw) + d * Math.min(1, dt * 4); } const w = ud.w ?? -Math.atan2(ud.z, ud.x); heli.rotation.set(.12, w, -.1, 'YXZ'); ud.rotor.rotation.y += dt * 38; ud.hr.rotation.x += dt * 50;
      ud.ziel.position.set(ud.x, gy, ud.z); ud.licht.intensity = an ? 2600 : 0; ud.kegel.visible = ud.fleck.visible = an; ud.kegel.position.set(ud.x, gy + hoch - 1.2, ud.z); ud.kegel.scale.set(1, hoch - 1.2, 1); ud.fleck.position.set(ud.x, gy + .25, ud.z); }
    else if (heli) { heli.visible = heli.userData.kegel.visible = heli.userData.fleck.visible = false; heli.userData.licht.intensity = 0; heli.userData.x = null; }
    // Krater und Marken
    for (let i = liste2.kr.length - 1; i >= 0; i--) { const k = liste2.kr[i]; k.t += dt; k.rauch.forEach((r, j) => { r.position.y += dt * (.5 + j * .12); r.material.opacity = Math.max(0, .5 - k.t / 14); r.scale.setScalar(2 + k.t * .35 + j * .4); }); if (k.t > 60) { szene.remove(k.g); liste2.kr.splice(i, 1); } }
    for (let i = liste2.mk.length - 1; i >= 0; i--) { const k = liste2.mk[i]; k.t -= dt; k.g.visible = sn; k.g.children[0].material.opacity = .35 + .25 * Math.sin(zeit * 6); if (k.t <= 0) { szene.remove(k.g); liste2.mk.splice(i, 1); } }
  }
  function leeren2() { for (const k of ['fz', 'so', 'md', 'sa']) { for (const o of liste2[k]) o.parent && o.parent.remove(o); liste2[k].length = 0; } for (const k of [...liste2.kr, ...liste2.mk]) k.g.parent && k.g.parent.remove(k.g); liste2.kr.length = 0; liste2.mk.length = 0; if (heli) { for (const o of [heli, heli.userData.ziel, heli.userData.kegel, heli.userData.fleck]) o.parent && o.parent.remove(o); heli = null; } }
  // Einschlagkrater: dunkler Fleck am Boden und eine Rauchsäule, die langsam verweht
  function krater(x, z) { if (!szene) return; const g = new THREE.Group(), y = hoehe(x, z); g.position.set(x, y, z); const f = new THREE.Mesh(new THREE.CircleGeometry(2.6, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x14110d, transparent: true, opacity: .75, depthWrite: false })); f.position.y = .06; f.renderOrder = 2; g.add(f); const rauch = []; for (let i = 0; i < 5; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0x4a4640, transparent: true, opacity: .5, depthWrite: false })); s.position.set((Math.random() - .5) * 1.5, .8 + i * .7, (Math.random() - .5) * 1.5); g.add(s); rauch.push(s); } szene.add(g); liste2.kr.push({ g, rauch, t: 0 }); if (liste2.kr.length > 12) { const a = liste2.kr.shift(); szene.remove(a.g); } }
  // Marke im Gelände für den Sniper: leuchtende Säule mit Ring (Kontakt, Leichenfund)
  function marke(x, z, farbe, dauer, hoechstens) { if (!szene) return; if (hoechstens) while (liste2.mk.length >= hoechstens) { const alt = liste2.mk.shift(); szene.remove(alt.g); } /* Spotter: alte Säulen verschwinden, sobald eine neue gesetzt wird */ const g = new THREE.Group(), y = hoehe(x, z), col = new THREE.Color(farbe).getHex(); g.position.set(x, y, z); const s = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 26, 8, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide })); s.position.y = 13; const r = ring(3, col, .4); r.position.y = .3; r.material.depthTest = false; r.material.fog = false; g.add(s, r); szene.add(g); liste2.mk.push({ g, t: dauer }); }
  function leeren() { leeren2(); if (grp && szene) { szene.remove(grp); grp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } grp = null; teile = null; key = ''; }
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
    // Gelände für den Einsatz: Panzerigel vor dem Draht, Abwurfkisten mit Fallschirmtuch an den Landeplätzen, Warnschilder am Sperrgebiet
    { const rz = (n => { let a = (Z.sd || 7) * 9301 + n * 49297; return () => { a = (a * 9301 + 49297) % 233280; return a / 233280; }; })(3), rost = mat(0x4a3a2e);
      for (let i = 0; i < 14; i++) { const a = rz() * 6.2832, r = OP.RW + 2.5 + rz() * 7, x = Math.cos(a) * r, z = Math.sin(a) * r, ig = new THREE.Group(); ig.position.set(x, hoehe(x, z) + .45, z); ig.rotation.set(rz() * 3, rz() * 3, rz() * 3); for (const d of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) ig.add(stab(-d[0] * .8, -d[1] * .8, -d[2] * .8, d[0] * .8, d[1] * .8, d[2] * .8, .05, rost)); grp.add(ig); }
      (op.ts || []).forEach((q, t) => { if (!q) return; for (let i = 0; i < 2; i++) { const x = q[0] + (rz() - .5) * 9, z = q[1] + (rz() - .5) * 9, k = new THREE.Mesh(new THREE.BoxGeometry(.9, .6, .6), mat(0x3f4a30)); k.position.set(x, hoehe(x, z) + .3, z); k.rotation.y = rz() * 3; /* kein Fallschirmtuch mehr (man seilt sich ab): Kiste mit Deckelleisten und einem Seilbündel daneben */ const l1 = new THREE.Mesh(new THREE.BoxGeometry(.94, .05, .1), mat(0x2f3824)), l2 = l1.clone(); l1.position.set(0, .31, .18); l2.position.set(0, .31, -.18); k.add(l1, l2); const seilB = new THREE.Mesh(new THREE.TorusGeometry(.22, .05, 5, 10).rotateX(Math.PI / 2), mat(0x3a3326)); seilB.position.set(x + .8, hoehe(x + .8, z + .3) + .06, z + .3); grp.add(k, seilB); } });
      if (op.sq >= 0) { const c0 = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][op.sq]; for (const s of [-1, 1]) for (let r = 30; r < K.R - 4; r += 24) { const a = c0 + s * (Math.PI / 4 + .02), x = Math.cos(a) * r, z = Math.sin(a) * r, y = hoehe(x, z), sch = new THREE.Group(); sch.position.set(x, y, z); sch.rotation.y = -a; sch.add(stab(0, 0, 0, 0, 1.3, 0, .03, HOLZ)); const t = new THREE.Mesh(new THREE.PlaneGeometry(.6, .42), new THREE.MeshBasicMaterial({ color: 0xd9a21a, side: THREE.DoubleSide })); t.position.y = 1.15; const tot = new THREE.Mesh(new THREE.PlaneGeometry(.2, .2), new THREE.MeshBasicMaterial({ color: 0x14110d, side: THREE.DoubleSide })); tot.position.set(0, 1.15, .01); sch.add(t, tot); grp.add(sch); } } }
    // Leuchtkugel
    const licht = new THREE.PointLight(0xfff0c8, 0, 90, 1.2), kugel = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xfff2d0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); kugel.scale.setScalar(5); licht.visible = kugel.visible = false; grp.add(licht, kugel); teile.lz = { licht, kugel, y: 0 };
  }
  const rauchMat = () => { const h = .62 + Math.random() * .26; return new THREE.SpriteMaterial({ map: rauchTex, color: new THREE.Color(h, h * 1.01, h * 1.02), transparent: true, opacity: 0, depthWrite: false }); };
  function rauchNeu(r) { const g = new THREE.Group(), y = hoehe(r[0], r[1]); g.position.set(r[0], y, r[1]); const sp = [];
    for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(rauchMat()), a = Math.random() * 6.2832, d = Math.sqrt(Math.random()) * OP.RAUCH_R * .8, h = .8 + Math.random() * 4.2; s.position.set(Math.cos(a) * d, h, Math.sin(a) * d); const gr = 7 + Math.random() * 6; s.scale.set(gr, gr * .85, 1); s.renderOrder = 5; g.add(s); sp.push({ s, a: Math.random() * 6.2832, v: .15 + Math.random() * .25, y: h, gr, o: .55 + Math.random() * .45, dx: (Math.random() - .5) * .5, dz: (Math.random() - .5) * .5 }); }
    grp.add(g); return { g, sp, alt: 0 }; }

  function tick(Z, ichId, sn, dt, figuren) {
    const G = c.G(); zeit += dt;
    if (G.szene !== szene) { grp = null; teile = null; szene = G.szene; key = ''; liste2.fz.length = liste2.so.length = liste2.md.length = liste2.sa.length = liste2.kr.length = liste2.mk.length = 0; heli = null; trans[0] = trans[1] = trans[2] = null; }
    for (let i = pings.length - 1; i >= 0; i--) { const p = pings[i]; p.t += dt; p.m.scale.setScalar(1 + p.t * 5); p.m.material.opacity = Math.max(0, .9 - p.t / 2.2); if (p.t > 2.2) { p.m.parent && p.m.parent.remove(p.m); pings.splice(i, 1); } }
    if (!Z || !Z.mo || !Z.op || Z.phase === 'lobby' || Z.phase === 'ende') { if (grp) leeren(); if (figuren) for (const f of figuren.values()) { if (f.opSeil) f.opSeil.visible = false; if (f.opPunkt) f.opPunkt.visible = false; if (f.opWund) f.opWund.visible = false; if (f.opTeil) f.opTeil.visible = false; } return; }
    const op = Z.op, k = [Z.nr, sn, op.po.length, op.dr[1], op.dr[2], op.rs, K.R, op.sq, Z.phase === 'spawn' ? 0 : 1].join('|');
    if (k !== key || !grp) { leeren(); szene = G.szene; baue(Z, sn); key = k; }
    op.po.forEach((q, i) => { const t = teile.po[i]; if (!t) return; { const f = q[3] ? 1 : q[2]; t.beine.forEach((b, k) => { const a = Math.min(1, Math.max(0, f / .45 * 3 - k)); b.visible = a > 0; b.scale.setScalar(.2 + .8 * a); }); t.fern.visible = f > .5; t.netz.visible = f > .6; t.netz.scale.setScalar(Math.min(1, Math.max(.1, (f - .6) / .3))); t.pflock.visible = f < .15; } t.kreis.material.color.setHex(q[3] ? 0x58d68d : 0x6fc3ff); t.fort.visible = !q[3] && q[2] > 0; if (t.fort.visible) { t.fort.scale.setScalar(Math.max(.05, q[2])); t.fort.material.opacity = .5 + .3 * Math.sin(zeit * 6); } });
    // Antenne
    const a = teile.an, an = op.an; a.g.visible = !!an && (!sn || an[2] > .15);
    { /* Antennenplatz weithin sichtbar: Lichtsäule und großer, pulsierender Ring, bis die Antenne steht (nur für die Angreifer) */
      if (!a.saeule) { a.saeule = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 34, 12, 1, true).translate(0, 17, 0), new THREE.MeshBasicMaterial({ color: 0xffb300, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); a.kreis = ring(4.2, 0xffb300, .45); a.kreis.position.y = .15; a.kreis.material.depthTest = false; a.g.add(a.saeule, a.kreis); }
      const zeigen = !!an && !sn && an[2] < 1; a.saeule.visible = a.kreis.visible = zeigen; if (zeigen) { const pu = 1 + Math.sin(zeit * 3) * .12; a.kreis.scale.set(pu, 1, pu); a.saeule.material.opacity = .16 + Math.sin(zeit * 3) * .06; } }
    if (an) { a.g.position.set(an[0], hoehe(an[0], an[1]), an[1]); { const f = an[2]; a.mast.visible = f > .01; a.aBeine.forEach((b, k) => { const u = Math.min(1, Math.max(0, f / .25 * 3 - k)); b.visible = u > 0; b.scale.setScalar(.15 + .85 * u); }); const stufe = Math.min(3, Math.floor(Math.max(0, f - .25) / .18)), rest = Math.min(1, (Math.max(0, f - .25) - stufe * .18) / .18), hoch = Math.min(1, (stufe + rest * rest * (3 - 2 * rest)) / 3); a.rohr.visible = f > .25; a.rohr.scale.set(1, Math.max(.05, hoch), 1); a.kopf.visible = f > .82; a.kopf.position.y = 3.15 * Math.max(.05, hoch) + (f < 1 ? (1 - Math.min(1, (f - .82) / .16)) * .9 : 0); a.kiste.visible = !sn || f > .15; } a.kopf.rotation.y = -an[3] * Math.PI / 180; a.platz.visible = !sn && !an[4]; a.lampe.material.color.setHex(an[4] ? 0x40ff70 : 0xff3020); a.lampe.visible = an[4] || Math.sin(zeit * 7) > 0; }
    // Rauch
    const da = new Set();
    for (const r of op.ra) { const id = r[0] + ';' + r[1]; da.add(id); let w = teile.rauch.get(id); if (!w) { w = rauchNeu(r); teile.rauch.set(id, w); } w.alt += dt; const ein = Math.min(1, w.alt / 2.5), aus = Math.min(1, r[2] / 6), o = .82 * ein * aus; for (const p of w.sp) { p.s.material.opacity = o * p.o; p.a += dt * p.v * .35; p.s.position.y = p.y + Math.sin(zeit * p.v + p.a) * .45 + Math.min(1.5, w.alt * .04); p.s.position.x += p.dx * dt * .25; p.s.position.z += p.dz * dt * .25; p.s.material.rotation = p.a; const q = p.gr * (1 + Math.sin(zeit * p.v * 1.7 + p.a) * .07 + Math.min(.35, w.alt * .01)); p.s.scale.set(q, q * .85, 1); } /* Ballen drehen, quellen und treiben langsam auseinander */ w.g.scale.setScalar(.35 + .65 * ein); }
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
    { const me = Z.sp.find(p => p.id === ichId); meinTr = me && me.tr >= 0 ? me.tr : -1; }
    { /* Fernstellung auf dem Hang: Erdmulde, Sandsackwall zum Tal, Tarnnetz auf Stangen, Spektiv auf Dreibein, Munitionskiste und Liegematte */
      const f = K.FERN; if (f && teile && !teile.fern) { const g = new THREE.Group(), erde = mat(0x5a4a33), netz = [0x3f5a2a, 0x556b2f, 0x6b6a3a, 0x2f4429].map(c2 => mat(c2, { side: THREE.DoubleSide }));
        const mulde = new THREE.Mesh(new THREE.CircleGeometry(3.2, 20).rotateX(-Math.PI / 2), erde); mulde.position.y = .06; g.add(mulde);
        const wall = baueSandsaecke(); wall.scale.setScalar(.62); wall.position.set(0, 0, .35); g.add(wall);
        for (const [x, z] of [[-2.3, 1.4], [2.3, 1.4], [-2.3, -2.2], [2.3, -2.2]]) g.add(stab(x, 0, z, x * .96, z > 0 ? 1.75 : 2.3, z * .96, .035, HOLZ));
        let s = 5; const zf = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 30; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.9 + zf() * .9, .7 + zf() * .8), netz[i % 4]), x = (zf() - .5) * 4.4, z = -2.1 + zf() * 3.4; p.position.set(x, 2.28 - (z + 2.2) * .155 + (zf() - .5) * .06, z); p.rotation.set(-Math.PI / 2 + .155 + (zf() - .5) * .2, 0, zf() * 3); g.add(p); }
        const matte = new THREE.Mesh(new THREE.BoxGeometry(.75, .04, 1.9), mat(0x3d4630)); matte.position.set(-.55, .09, -.5); const kiste = new THREE.Mesh(new THREE.BoxGeometry(.6, .32, .34), mat(0x4d5a3a)); kiste.position.set(1.25, .22, -.9); kiste.rotation.y = .4; g.add(matte, kiste);
        g.add(stab(.55, 0, .25, .7, .62, .05, .014, DUNKEL), stab(.95, 0, .2, .7, .62, .05, .014, DUNKEL), stab(.7, 0, -.3, .7, .62, .05, .014, DUNKEL)); const spektiv = stab(.7, .66, -.18, .7, .72, .36, .045, mat(0x20261c)); g.add(spektiv);
        g.position.set(f[0], f[1] - 1.3, f[2]); g.rotation.y = Math.atan2(-f[0], -f[2]); grp.add(g); teile.fern = g; }
      if (teile && teile.fern) teile.fern.visible = !!f; }
    tick2(Z, sn, dt, G);
    // Fallschirm über jedem, der noch in der Luft ist
    if (figuren) { const trVon = new Map(Z.sp.map(q => [q.id, q.tr]));
      for (const [id, f] of figuren) { const h = trans[trVon.get(id)], lu = f.luft > 0 && !!h && h.visible && !!h.userData.seil; // Seil vom Hubschrauber zum Boden, solange jemand daran hängt
        if (lu && !f.opSeil) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(13 * 3), 3)); f.opSeil = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x0c0d0b })); f.opSeil.frustumCulled = false; f.opSeilPh = (f.x * 7.3 + f.z * 3.1) % 6.28; szene.add(f.opSeil); }
        if (f.opSeil) { f.opSeil.visible = lu; if (lu) { /* Seil von der Tür über den Soldaten zum Boden: oberhalb straff, darunter lose und im Rotorwind pendelnd */
            const P = f.opSeil.geometry.attributes.position, seite = ((f.x - h.position.x) * Math.cos(h.rotation.y) - (f.z - h.position.z) * Math.sin(h.rotation.y)) >= 0 ? 1 : -1, tx = h.position.x + Math.cos(h.rotation.y) * 1.5 * seite, tz = h.position.z - Math.sin(h.rotation.y) * 1.5 * seite, ty = h.position.y - .4, gy = hoehe(f.x, f.z), sy = f.fig.grp.position.y + 1.2, ph = f.opSeilPh;
            for (let i = 0; i <= 12; i++) { const u = i / 12, y = ty + (gy - ty) * u, oben = y > sy, lose = oben ? 0 : Math.min(1, (sy - y) / 4), w1 = Math.sin(zeit * 2.3 + ph + u * 3) * .5 * lose, w2 = Math.cos(zeit * 1.7 + ph * 2 + u * 2.2) * .4 * lose, e = oben ? (ty - y) / Math.max(.5, ty - sy) : 1; P.setXYZ(i, tx + (f.x - tx) * e + w1, y, tz + (f.z - tz) * e + w2); } P.needsUpdate = true; } } } }
    // Jeder trägt sichtbar ein Teil für die Aufgabe seines Trupps auf dem Rücken
    if (figuren) { const zaehler = [0, 0, 0];
      for (const q of Z.sp) { const f = figuren.get(q.id); if (!f || !(q.tr >= 0) || q.id === Z.sniper) continue; const nr = zaehler[q.tr]++, art = q.tr + ':' + (q.tr === 1 ? nr % 3 : nr % 2);
        if (f.opTeilArt !== art || (f.opTeil && f.opTeil.parent !== f.fig.grp)) { if (f.opTeil && f.opTeil.parent) f.opTeil.parent.remove(f.opTeil); if (!teilFertig.has(art)) teilFertig.set(art, buendle(baueTeil(q.tr, q.tr === 1 ? nr % 3 : nr % 2))); f.opTeil = teilFertig.get(art).clone(true); f.opTeilArt = art; f.fig.grp.add(f.opTeil); }
        const t = f.opTeil, weg = (q.tr === 1 && an && an[2] > ((nr % 3) + 1) / 3 - .02) || (q.tr === 2 && nr % 2 === 0 && op.dr[1]) || !q.l;
        t.visible = !weg; if (!weg) { const steht = f.h === 2, kniet = f.h === 1; t.position.set(kniet ? .32 : 0, steht ? 1.28 : kniet ? .5 : .43, steht ? -.2 : kniet ? -.1 : -.12); t.rotation.set(steht ? Math.PI / 2 - .25 : kniet ? .5 : 0, 0, kniet ? .3 : 0); } } }
    // Mitglieder anderer Trupps: statt des Namens ein Punkt in Truppfarbe über dem Kopf
    if (figuren) for (const f of figuren.values()) { if (f.opFremd && !f.opPunkt) { f.opPunkt = new THREE.Sprite(new THREE.SpriteMaterial({ map: punktTex, transparent: true, depthTest: false, depthWrite: false, fog: false })); f.opPunkt.renderOrder = 8; G.szene.add(f.opPunkt); } if (f.opPunkt) { f.opPunkt.visible = !!f.opFremd; if (f.opFremd) { f.opPunkt.position.copy(f.tag.position); f.opPunkt.scale.setScalar(Math.max(.28, f.tag.scale.y * .55)); f.opPunkt.material.color.set(c.FARBE[f.opTr] || '#ffffff'); } } }
    // Verwundete Kameraden: rotes Zeichen über ihnen (nur für das eigene Team)
    if (figuren) for (const q of Z.sp) { const f = figuren.get(q.id); if (!f) continue; const wund = !sn && q.wu > 0 && q.l; /* auch an der eigenen Figur; liegt der ganze Trupp am Boden, bleibt das Kreuz auch aus der Ferne groß */ const alleUnten = wund && q.tr >= 0 && !Z.sp.some(o => o.tr === q.tr && o.l && !(o.wu > 0) && o.id !== Z.sniper); if (wund && !f.opWund) { f.opWund = new THREE.Sprite(new THREE.SpriteMaterial({ map: kreuzTex, transparent: true, depthTest: false, depthWrite: false, fog: false })); f.opWund.renderOrder = 9; G.szene.add(f.opWund); } if (f.opWund) { f.opWund.visible = !!wund; if (wund) { const kd = Math.hypot(f.x - G.kamera.position.x, f.z - G.kamera.position.z), nah = kd < 14; f.opWund.position.set(f.x, hoehe(f.x, f.z) + (nah ? 1.0 : 1.5) + Math.sin(zeit * 4) * .1, f.z); f.opWund.scale.setScalar((alleUnten ? Math.max(1.1, kd * .05) : nah ? .7 : Math.min(1.6, Math.max(.9, kd * .03))) * (1 + .16 * Math.sin(zeit * 6))); f.opWund.material.opacity = alleUnten || kd < 90 ? 1 : .55; } } }
  }
  // Ausschlag eines Bewegungsmelders: wachsender Ring an der Stelle (für den Sniper)
  function ping(x, z, farbe = 0x40c8ff) { if (!szene) return; const m = ring(1.2, new THREE.Color(farbe).getHex(), .25); m.position.set(x, hoehe(x, z) + .3, z); m.material.depthTest = false; m.material.fog = false; szene.add(m); pings.push({ m, t: 0 }); }
  function helis() { const l = []; for (const h of trans) if (h && h.visible) l.push([h.position.x, h.position.y, h.position.z]); if (heli && heli.visible) l.push([heli.position.x, heli.position.y, heli.position.z]); return l; }
  return { tick, ping, krater, marke, anflug, helis };
}
