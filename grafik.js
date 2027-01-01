// Sniper Tower – 3D-Szene: Wald, Hochstand, Figuren, Effekte
import * as THREE from './lib/three.module.js';
import { RoomEnvironment } from './lib/RoomEnvironment.js';
import { aktuell } from './qualitaet.js?v=0.57.0';
import { baueSpurfeld, bodenArtGLSL } from './spurfeld.js?v=0.57.0';
import { ktxWarten, ktxBild, ktxOder, handyEnde } from './ktx.js?v=0.57.0';
import { K, hoehe, gras, rng, imSektor, turmAuge, fernH, FERN_W, basisR } from './logik.js?v=0.57.0';

export { THREE };
const PAL = [0x4c6b2f, 0x5d7a35, 0x3f5a2a, 0x6e8440, 0x7b8748, 0x556b2f];
export const SPIELERFARBEN = ['#ffd24a', '#59c3ff', '#ff7ad1', '#9dff6a', '#ff9d4a', '#c79bff', '#5affd6', '#ffffff'];
const HIMMEL = 0xc6d8dc;

export function verschmelze(teile) {
  let n = 0;
  const gs = teile.map(t => { const g = t.g.index ? t.g.toNonIndexed() : t.g.clone(); if (t.m) g.applyMatrix4(t.m); n += g.attributes.position.count; return g; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
  let o = 0;
  gs.forEach((g, i) => {
    const c = g.attributes.position.count, cc = teile[i].c;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    for (let k = 0; k < c; k++) { col[(o + k) * 3] = cc ? cc.r : 1; col[(o + k) * 3 + 1] = cc ? cc.g : 1; col[(o + k) * 3 + 2] = cc ? cc.b : 1; }
    o += c; g.dispose();
  });
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); G.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return G;
}
export const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

export function grasTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), R = rng(3);
  for (let i = 0; i < 22; i++) {
    const x = 8 + R() * 112, b = 4 + R() * 5, h = 50 + R() * 78, tip = x + (R() - .5) * 46;
    const gr = g.createLinearGradient(0, 128, 0, 128 - h); gr.addColorStop(0, '#8a8a8a'); gr.addColorStop(1, '#ffffff');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - b, 128); g.quadraticCurveTo(x + (tip - x) * .3, 128 - h * .6, tip, 128 - h); g.quadraticCurveTo(x + (tip - x) * .5, 128 - h * .5, x + b, 128); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
  return t;
}
function bueschelGeo() {
  const p = new THREE.PlaneGeometry(1, 1); p.translate(0, .5, 0);
  const g = verschmelze([0, 1, 2, 3].map(i => ({ g: p, m: M4(0, 0, 0, 0, i * Math.PI / 2) })));
  const n = g.attributes.normal.array; for (let i = 0; i < n.length; i += 3) { n[i] = 0; n[i + 1] = 1; n[i + 2] = 0; }
  return g;
}

export function baueSzene(canvas, welt, karte = 'wald', rendererAlt = null) {
  const KT = karte, renderer = rendererAlt || new THREE.WebGLRenderer({ canvas, antialias: !(typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches), powerPreference: 'high-performance' });
  if (!rendererAlt) renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25)); /* danach stellt der Regler in spiel.js ein */
  renderer.toneMapping = THREE.AgXToneMapping; { /* AgX etwas kräftiger: mehr Kontrast und ein Hauch Sättigung, direkt im Baustein – ohne eigenen Durchgang, also auch am Handy kostenlos */ const C = THREE.ShaderChunk; if (!C.tonemapping_pars_fragment.includes('agxKraft')) C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('color = agxDefaultContrastApprox( color );', 'color = agxDefaultContrastApprox( color ); { float agxKraft = dot(color, vec3(.2126, .7152, .0722)); color = pow(max(color, 0.0), vec3(1.16)) * 1.04; agxKraft = dot(color, vec3(.2126, .7152, .0722)); color = mix(vec3(agxKraft), color, 1.16); }'); } /* natürlichere Farben und weichere Lichter als ACES: kein Übersättigen von Grün und Gelb */ renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  const szene = new THREE.Scene(); szene.background = new THREE.Color(HIMMEL); szene.fog = new THREE.Fog(HIMMEL, 60, 330);
  const kamera = new THREE.PerspectiveCamera(55, 1, .1, 1400); szene.add(kamera);
  /* Licht wie in der Bauapp: warme Sonne, Himmelslicht mit hellem, warmem Boden-Rückschein, weiche Schatten und (am PC) ein Umgebungslicht für alle gebackenen Stoffe */
  const hemi = new THREE.HemisphereLight(0xcddcf6, 0x8c877a, typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches ? 2.65 : 1.85); szene.add(hemi);
  const grobL = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches; if (!grobL) { try { const pm = new THREE.PMREMGenerator(renderer); szene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; szene.environmentIntensity = .3; pm.dispose(); } catch (e) { } }
  const sonne = new THREE.DirectionalLight(0xffecd0, 3.9); sonne.position.set(95, 120, 60); szene.add(sonne, sonne.target);
  const schM = aktuell(grobL).sch; sonne.castShadow = true; sonne.shadow.mapSize.set(Math.min(2048, schM), Math.min(2048, schM)); sonne.shadow.intensity = .82; sonne.shadow.bias = -.0006; sonne.shadow.normalBias = .35;
  { const c = sonne.shadow.camera, w = K.R + 12; c.left = -w; c.right = w; c.top = w; c.bottom = -w; c.near = 20; c.far = 340; c.updateProjectionMatrix(); }
  /* Schatten am Boden (PC): statt die ganze Karte in eine Schattenkarte zu quetschen, folgt ein 4096er-Ausschnitt von 110 m der Figur – scharfe Baumschatten und Lichtflecken. Neu gerechnet wird nur, wenn man sich aus dem Raster bewegt. */
  let schattenEng = null; const schattenGross = !grobL && schM >= 4096 && renderer.capabilities.maxTextureSize >= 4096;
  function schattenFokus(x, z, eng) { if (!schattenGross) return; const R = 6, key = eng ? Math.round(x / R) + ',' + Math.round(z / R) : 'ganz'; if (key === schattenEng) return; schattenEng = key; const c = sonne.shadow.camera, w = eng ? 55 : K.R + 12, mx = eng ? Math.round(x / R) * R : 0, mz = eng ? Math.round(z / R) * R : 0;
    sonne.target.position.set(mx, eng ? hoehe(mx, mz) : 0, mz); sonne.position.set(mx + 95, sonne.target.position.y + 120, mz + 60); sonne.target.updateMatrixWorld(); c.left = -w; c.right = w; c.top = w; c.bottom = -w; c.updateProjectionMatrix(); if (sonne.shadow.mapSize.x !== 4096) { sonne.shadow.mapSize.set(4096, 4096); if (sonne.shadow.map) { sonne.shadow.map.dispose(); sonne.shadow.map = null; } } sonne.shadow.normalBias = eng ? .08 : .35; sonne.shadow.bias = eng ? -.0003 : -.0006; renderer.shadowMap.needsUpdate = true; }
  let himmel;
  { // Himmel mit Verlauf
    const hg = new THREE.SphereGeometry(850, 24, 12), hp = hg.attributes.position, hc = new Float32Array(hp.count * 3), oben = new THREE.Color(0x4f8ccc), unten = new THREE.Color(HIMMEL), f2 = new THREE.Color();
    for (let i = 0; i < hp.count; i++) { const t = Math.max(0, hp.getY(i) / 850); f2.copy(unten).lerp(oben, Math.pow(t, .55)); hc[i * 3] = f2.r; hc[i * 3 + 1] = f2.g; hc[i * 3 + 2] = f2.b; }
    hg.setAttribute('color', new THREE.BufferAttribute(hc, 3));
    himmel = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); himmel.renderOrder = -10; himmel.frustumCulled = false; szene.add(himmel);
  }
  const R = rng(welt.seed * 13 + 5), dummy = new THREE.Object3D(), farbe = new THREE.Color();
  const pal = (hell = 1) => farbe.setHex(PAL[Math.floor(R() * PAL.length)]).multiplyScalar(hell * (.8 + R() * .35));

  // Große Flecken mit trockenem oder dunklem Gras, damit verschiedene Anzüge an verschiedenen Stellen passen
  const region = (x, z) => Math.sin(x * .055 + 1) * Math.cos(z * .062 - 2) + .25 * Math.sin(x * .13 + z * .11);
  // ---- Boden
  const NR = 100, NS = 300, RMAX = K.R + 76, bp = [], bi = [], buv = [];
  const NA = 14, NG = NR + NA, weitH = fernH;
  for (let i = 0; i <= NG; i++) { const r = i <= NR ? RMAX * i / NR : RMAX + (760 - RMAX) * Math.pow((i - NR) / NA, 1.5); for (let j = 0; j < NS; j++) { const a = j / NS * Math.PI * 2, x = r * Math.cos(a), z = r * Math.sin(a); bp.push(x, hoehe(x, z) + weitH(r, a), z); buv.push(x / 7, z / 7); } }
  for (let i = 0; i < NG; i++) for (let j = 0; j < NS; j++) { const a = i * NS + j, b = i * NS + (j + 1) % NS, c = a + NS, d = b + NS; bi.push(a, b, c, b, d, c); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(buv, 2)); bg.setIndex(bi); bg.computeVertexNormals();
  const bc = new Float32Array(bp.length); bg.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  const bt = document.createElement('canvas'); bt.width = bt.height = 256; { const c = bt.getContext('2d'), RT = rng(21); c.fillStyle = '#d8d8d8'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const v = 150 + Math.floor(RT() * 105), s = 1 + RT() * 5; c.fillStyle = `rgba(${v},${v},${v},${.25 + RT() * .5})`; c.beginPath(); c.ellipse(RT() * 256, RT() * 256, s, s * (.4 + RT() * .6), RT() * 3, 0, 7); c.fill(); } }
  const bodenTex = new THREE.CanvasTexture(bt); bodenTex.wrapS = bodenTex.wrapT = THREE.RepeatWrapping; bodenTex.colorSpace = THREE.SRGBColorSpace;
  const boden = new THREE.Mesh(bg, new THREE.MeshLambertMaterial({ vertexColors: true, map: bodenTex })); boden.receiveShadow = true; szene.add(boden);
  const c1 = new THREE.Color(0x566044), c2 = new THREE.Color(0x635a48), c3 = new THREE.Color(0x7a4a36), c4 = new THREE.Color(0x7d7659), c5 = new THREE.Color(0x3b4636); /* natürlicher: weniger Gelb und Grün */
  if (KT === 'ruinen') { c1.setHex(0x6a6652); c2.setHex(0x77705c); c4.setHex(0x8a8470); c5.setHex(0x55544a); }
  if (KT === 'steppe') { c1.setHex(0x827858); c2.setHex(0x918767); c4.setHex(0xa3987a); c5.setHex(0x6a664a); }
  else if (KT === 'winter') { c1.setHex(0xdfe6ee); c2.setHex(0xcfd8e2); c4.setHex(0xe9eef4); c5.setHex(0xb9c6d2); c3.setHex(0xd88a7a); }
  let decke = null, sekA = null, sekB = null, deckeNeuFaerben = false;
  const cBasis = new THREE.Color(KT === 'winter' ? 0xc9cdd0 : 0x6e6448);
  function bodenFarbe(x, z) { const n = .5 + .5 * Math.sin(x * .09 + Math.sin(z * .05) * 3) * Math.cos(z * .08), rg = region(x, z); farbe.copy(c1).lerp(c2, .1 + n * .35); if (rg > .38) farbe.lerp(c4, .55); else if (rg < -.42) farbe.lerp(c5, .6); farbe.multiplyScalar(.88 + .2 * Math.sin(x * .06 + z * .045)); { const rb = basisR(); if (rb) { const r = Math.hypot(x, z); if (r < rb + 6) farbe.lerp(cBasis, .62 * Math.min(1, (rb + 6 - r) / 8)); } } /* Flugplatz: festgefahrene, sandige Erde */ return farbe; }
  function faerbeBoden(sek, sek2 = null) {
    sekA = sek; sekB = sek2; deckeNeuFaerben = true; // die Schneedecke bleibt liegen und bekommt die Gebietsfarbe mit
    for (let i = 0; i < bp.length; i += 3) {
      const x = bp[i], z = bp[i + 2], n = .5 + .5 * Math.sin(x * .09 + Math.sin(z * .05) * 3) * Math.cos(z * .08);
      { const rg = region(x, z); farbe.copy(c1).lerp(c2, .1 + n * .35); if (rg > .38) farbe.lerp(c4, .55); else if (rg < -.42) farbe.lerp(c5, .6); const rr0 = Math.hypot(x, z); if (rr0 > RMAX) farbe.lerp(c5, Math.min(.85, (rr0 - RMAX) / 120)); } farbe.multiplyScalar(.88 + .2 * Math.sin(x * .06 + z * .045));
      if (sek != null && Math.hypot(x, z) > K.INNEN - 1 && Math.hypot(x, z) < K.R + 1 && (imSektor(x, z, sek) || (sek2 != null && imSektor(x, z, sek2)))) farbe.lerp(c3, .75);
      bc[i] = farbe.r; bc[i + 1] = farbe.g; bc[i + 2] = farbe.b;
    }
    bg.attributes.color.needsUpdate = true;
  }
  faerbeBoden(null);

  // ---- Texturen für Nadeln, Laub und Rinde (im Browser gemalt)
  const tex = (w, h, mal, wdh) => { const c = document.createElement('canvas'); c.width = w; c.height = h; mal(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; if (wdh) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(wdh[0], wdh[1]); } return t; };
  const nadelTex = tex(512, 256, x => { const RT = rng(61); x.lineCap = 'round';
    for (let b = 0; b < 46; b++) { let px = RT() * 512, py = 0; const L = 150 + RT() * 106, drift = (RT() - .5) * .5;
      for (let s = 0; s < L; s += 3) { px += drift * 3 + (RT() - .5) * 1.5; py = s; const v = 95 + Math.floor(RT() * 110 + s / L * 50), n = 7 + RT() * 7;
        x.strokeStyle = `rgb(${v * .8 | 0},${v},${v * .7 | 0})`; x.lineWidth = 1.6;
        for (const sgn of [-1, 1]) for (const ox of [0, 512, -512]) { x.beginPath(); x.moveTo(px + ox, py); x.lineTo(px + ox + sgn * n * (.6 + RT() * .5), py + n * (.5 + RT() * .6)); x.stroke(); }
        if (s % 12 === 0) { x.strokeStyle = 'rgb(70,60,45)'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + drift * 12, py + 12); x.stroke(); } } }
    for (let i = 0; i < 900; i++) { const v = 90 + Math.floor(RT() * 100); x.strokeStyle = `rgb(${v * .8 | 0},${v},${v * .7 | 0})`; x.lineWidth = 1.6; const px = RT() * 512, py = RT() * 80, n = 8 + RT() * 6; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (RT() - .5) * n * 1.6, py + n); x.stroke(); } }, [2, 1]);
  const laubTex = tex(256, 256, x => { const RT = rng(63);
    for (let i = 0; i < 1500; i++) { const v = 110 + Math.floor(RT() * 145), px = RT() * 256, py = RT() * 256, a = RT() * 3.14, l = 6 + RT() * 6;
      x.fillStyle = `rgb(${v * .78 | 0},${v},${v * .55 | 0})`; for (const ox of [0, 256, -256]) for (const oy of [0, 256, -256]) { x.beginPath(); x.ellipse(px + ox, py + oy, l, l * .42, a, 0, 7); x.fill(); } } }, [3, 2]);
  const rindeTex = tex(128, 256, x => { const RT = rng(65); x.fillStyle = '#b9b9b9'; x.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 420; i++) { const v = 70 + Math.floor(RT() * 150); x.strokeStyle = `rgba(${v},${v},${v},.75)`; x.lineWidth = 1 + RT() * 3; const px = RT() * 128, py = RT() * 256, l = 14 + RT() * 50; x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px + (RT() - .5) * 8, py + l * .3, px + (RT() - .5) * 8, py + l * .7, px + (RT() - .5) * 6, py + l); x.stroke(); } }, [2, 5]);

  // ---- Bäume: Kiefern aus Astschichten mit Nadeltextur, Laubbäume mit Blätterkronen
  const nb = welt.baeume.length, jitterGeo = (geo, seed, st) => { const p = geo.attributes.position, RJ = rng(seed), merk = new Map();
    for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3); let f = merk.get(k); if (!f) merk.set(k, f = 1 - st + RJ() * st * 2); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); }
    // glatte Normalen: vom Mittelpunkt nach außen
    const n = geo.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i), p.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return geo; };
  const stammGeo = new THREE.CylinderGeometry(.72, 1.18, 1, 9, 1); stammGeo.translate(0, .5, 0);
  const stammMat = new THREE.MeshLambertMaterial({ map: rindeTex });
  const staemme = new THREE.InstancedMesh(stammGeo, stammMat, nb); staemme.castShadow = true; staemme.receiveShadow = true;
  const stufeGeo = new THREE.ConeGeometry(1, 1, 11, 1, true); stufeGeo.translate(0, .5, 0);
  const laubGeo = jitterGeo(new THREE.IcosahedronGeometry(1, 2), 33, .12);
  const istLaub = b => b.k > .74, nadelMat = new THREE.MeshLambertMaterial({ map: nadelTex, alphaTest: .35, alphaToCoverage: true, side: THREE.DoubleSide }), laubMat = new THREE.MeshLambertMaterial({ map: laubTex, alphaTest: .4, alphaToCoverage: true, side: THREE.DoubleSide });
  const nadelInnen = nadelMat.clone(), laubInnen = laubMat.clone();
  const TP = 7, TPA = 5; // Astschichten je Kiefer: Spielfläche und Kulisse
  // Kronen der Spielfläche getrennt, damit Zuschauer von oben hineinsehen können
  const satz = (liste, tp, nl5, mn, ml) => { const nl = liste.filter(istLaub).length, o = { tp, nl5, nadel: new THREE.InstancedMesh(stufeGeo, mn, Math.max(1, (liste.length - nl) * tp)), laub: new THREE.InstancedMesh(laubGeo, ml, Math.max(1, nl * nl5)), ni: 0, li: 0 }; o.nadel.castShadow = o.laub.castShadow = true; o.nadel.receiveShadow = o.laub.receiveShadow = true; o.nadel.frustumCulled = o.laub.frustumCulled = false; return o; };
  const innen = satz(welt.baeume.slice(0, welt.nSpiel), TP, 5, nadelInnen, laubInnen), aussen = satz(welt.baeume.slice(welt.nSpiel), TPA, 3, nadelMat, laubMat), nadel = { material: nadelMat };
  welt.baeume.forEach((b, i) => {
    const y = hoehe(b.x, b.z), RB = rng(i * 7 + 3), lb = istLaub(b), S0 = i < welt.nSpiel ? innen : aussen;
    dummy.position.set(b.x, y - .3, b.z); dummy.rotation.set((RB() - .5) * .05, b.k * 6, (RB() - .5) * .05); dummy.scale.set(b.r, b.h * (lb ? .8 : 1) + .3, b.r); dummy.updateMatrix(); staemme.setMatrixAt(i, dummy.matrix);
    staemme.setColorAt(i, lb ? farbe.setHex(0xe6e2d6).multiplyScalar(.85 + RB() * .2) : farbe.setHex(0x8a6a4e).multiplyScalar(.75 + RB() * .4));
    if (lb) {
      const kr = 2.1 + RB() * 1.2; farbe.setHex(RB() < .5 ? 0x56752f : 0x637f36).multiplyScalar(.85 + RB() * .3);
      for (let t = 0; t < S0.nl5; t++) { const a = RB() * 6.28, o = t ? kr * .6 : 0; dummy.position.set(b.x + Math.cos(a) * o, y + b.h * (t ? .56 + RB() * .24 : .72), b.z + Math.sin(a) * o); dummy.rotation.set(RB() * 3, RB() * 6, 0); dummy.scale.set(kr * (t ? .68 : 1), kr * (t ? .58 : .85), kr * (t ? .68 : 1)); dummy.updateMatrix(); S0.laub.setMatrixAt(S0.li, dummy.matrix); S0.laub.setColorAt(S0.li, farbe); S0.li++; }
    } else {
      const kr = 2.5 + RB() * 1.3; farbe.setHex(RB() < .5 ? 0x4c7040 : 0x416544).multiplyScalar(.9 + RB() * .35);
      for (let t = 0; t < S0.tp; t++) { const u = t / (S0.tp - 1); dummy.position.set(b.x, y + b.h * (.42 + u * .5), b.z); dummy.rotation.set((RB() - .5) * .14, RB() * 6, (RB() - .5) * .14); const s = kr * (1 - u * .78) * (.9 + RB() * .2); dummy.scale.set(s, b.h * (.13 + u * .05) + s * .25, s); dummy.updateMatrix(); S0.nadel.setMatrixAt(S0.ni, dummy.matrix); S0.nadel.setColorAt(S0.ni, farbe); S0.ni++; }
    }
  });
  innen.nadel.count = innen.ni; innen.laub.count = innen.li; aussen.nadel.count = aussen.ni; aussen.laub.count = aussen.li;
  const schneeBild = t => { const b = t.image, cv = document.createElement('canvas'); cv.width = b.width; cv.height = b.height; const x = cv.getContext('2d'); x.drawImage(b, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(236,242,250,.52)'; x.fillRect(0, 0, cv.width, cv.height); const n = new THREE.CanvasTexture(cv); n.colorSpace = THREE.SRGBColorSpace; t.dispose(); return n; };
  { // Ferner Wald bis zu den Hügeln, nur Kulisse
    /* echte Tannenbilder auf drei gekreuzten Flächen: dichter und natürlicher als Kegel, dabei weniger Dreiecke */
    const NW = 3000, RW = rng(77), kg = new THREE.BufferGeometry(), kp = [], ku = [], kn = [], ki = []; for (let w = 0; w < 3; w++) { const a = w * Math.PI / 3, c = Math.cos(a), q = Math.sin(a), b = kp.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { kp.push((u - .5) * c, v, (u - .5) * q); ku.push(w & 1 ? 1 - u : u, v); kn.push((u - .5) * c * 1.1, .75, (u - .5) * q * 1.1); } ki.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    kg.setAttribute('position', new THREE.Float32BufferAttribute(kp, 3)); kg.setAttribute('uv', new THREE.Float32BufferAttribute(ku, 2)); kg.setAttribute('normal', new THREE.Float32BufferAttribute(kn, 3)); kg.setIndex(ki); kg.normalizeNormals();
    const fm = new THREE.MeshLambertMaterial({ map: nadelTex, alphaTest: .3, side: THREE.DoubleSide }), fk = new THREE.InstancedMesh(kg, fm, NW); fk.visible = false; fm.onBeforeCompile = sh => { /* Rückseiten nicht abdunkeln: beide Seiten zeigen zum selben Licht */ sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
    const fernBild = () => new THREE.TextureLoader().loadAsync(new URL('./tex/tanne_a_s.webp', import.meta.url).href); (grobL && KT !== 'winter' ? ktxWarten().then(() => ktxOder('./tex/tanne_a_s.ktx2', fernBild)) : fernBild()).then(t => { t.colorSpace = THREE.SRGBColorSpace; fm.map = KT === 'winter' ? schneeBild(t) : t; fm.needsUpdate = true; fk.visible = true; }).catch(e => console.warn('Ferner Wald: Textur fehlt', e)); let n = 0;
    while (n < NW) { const r = Math.sqrt((K.R + 72) ** 2 + RW() * (640 ** 2 - (K.R + 72) ** 2)), a = RW() * 6.2832, x = r * Math.cos(a), z = r * Math.sin(a), y = hoehe(x, z) + weitH(r, a), h = 13 + RW() * 8, kr = 3 + RW() * 2.2; if (KT === 'steppe' && r < K.R + 76 + 330 && Math.abs(Math.atan2(Math.sin(a - FERN_W), Math.cos(a - FERN_W))) < .42) continue; /* freier Hang vor der Fernstellung */
      dummy.position.set(x, y - .5 - h * .06, z); dummy.rotation.set(0, RW() * 6, 0); dummy.scale.set(kr * 2.5, h * 1.12, kr * 2.5); dummy.updateMatrix(); fk.setMatrixAt(n, dummy.matrix); fk.setColorAt(n, farbe.setRGB(.8, .84, .78).multiplyScalar(.8 + RW() * .45));
      n++; }
    fk.userData.kulisse = true; /* nie getrennt ausblenden: sonst bleiben kahle Stangen stehen */ fk.frustumCulled = false; szene.add(fk);
  }
  const kronen = new THREE.Group(); kronen.add(innen.nadel, innen.laub); szene.add(staemme, kronen, aussen.nadel, aussen.laub);

  // ---- Büsche: Blätterkugel und Zweigkarten außen herum
  const blattTex = tex(128, 128, x => { const RT = rng(17); for (let i = 0; i < 150; i++) { const px = 8 + RT() * 112, py = 10 + RT() * 112, d = Math.hypot(px - 64, py - 72); if (d > 60) continue; const v = 120 + Math.floor(RT() * 135); x.fillStyle = `rgb(${v * .78 | 0},${v},${v * .55 | 0})`; x.beginPath(); x.ellipse(px, py, 4 + RT() * 4, 1.8 + RT() * 2, RT() * 3.14, 0, 7); x.fill(); } });
  const buschGeo = jitterGeo(new THREE.IcosahedronGeometry(1, 2), 11, .14), kartenGeo = bueschelGeo();
  const buesche = new THREE.InstancedMesh(buschGeo, laubMat, welt.buesche.length); buesche.castShadow = true; buesche.receiveShadow = true;
  const blaetter = new THREE.InstancedMesh(kartenGeo, new THREE.MeshLambertMaterial({ map: blattTex, alphaTest: .4, alphaToCoverage: true }), welt.buesche.length * 6); blaetter.frustumCulled = false; blaetter.receiveShadow = true;
  welt.buesche.forEach((b, i) => {
    const y = hoehe(b.x, b.z), RB = rng(i * 5 + 1);
    dummy.position.set(b.x, y + b.h * .4, b.z); dummy.rotation.set(b.k, b.k * 9, 0); dummy.scale.set(b.r * .9, b.h * .56, b.r * .9); dummy.updateMatrix();
    buesche.setMatrixAt(i, dummy.matrix); buesche.setColorAt(i, pal(1.05));
    for (let k = 0; k < 6; k++) { const a = RB() * 6.28, o = k ? b.r * .55 : 0, s = b.r * (k ? 1.3 : 2); dummy.position.set(b.x + Math.cos(a) * o, y - .05, b.z + Math.sin(a) * o); dummy.rotation.set((RB() - .5) * .4, RB() * 3.14, (RB() - .5) * .4); dummy.scale.set(s, b.h * (k ? .9 : 1.25), s); dummy.updateMatrix(); blaetter.setMatrixAt(i * 6 + k, dummy.matrix); blaetter.setColorAt(i * 6 + k, pal(1.15)); }
  });
  szene.add(buesche, blaetter);

  // ---- Farn
  const farnTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), RT = rng(19); x.strokeStyle = '#fff'; x.lineCap = 'round'; for (let f = 0; f < 7; f++) { const w = -1.1 + f * .37 + (RT() - .5) * .15, L = 70 + RT() * 45; for (let s = 0; s < 1; s += .06) { const px = 64 + Math.sin(w) * L * s, py = 126 - Math.cos(w) * L * s * (1 - s * .25), br = (1 - s) * 11 + 2; x.lineWidth = 3.2; x.strokeStyle = `rgb(${190 + Math.floor(s * 60)},${190 + Math.floor(s * 60)},${190 + Math.floor(s * 60)})`; x.beginPath(); x.moveTo(px - Math.cos(w) * br, py - Math.sin(w) * br); x.lineTo(px + Math.cos(w) * br, py + Math.sin(w) * br); x.stroke(); } } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; })();
  const NF = 3800, farn = new THREE.InstancedMesh(kartenGeo, new THREE.MeshLambertMaterial({ map: farnTex, alphaTest: .4, alphaToCoverage: true }), NF); farn.frustumCulled = false; farn.receiveShadow = true;
  for (let i = 0; i < NF; i++) { const rr = Math.sqrt(100 + R() * ((K.R + 30) ** 2 - 100)), a = R() * 6.2832, x = rr * Math.cos(a), z = rr * Math.sin(a), s = .9 + R() * .9; dummy.position.set(x, hoehe(x, z) - .02, z); dummy.rotation.set(0, R() * 3.14, 0); dummy.scale.set(s, .4 + R() * .35, s); dummy.updateMatrix(); farn.setMatrixAt(i, dummy.matrix); farn.setColorAt(i, farbe.setHex(R() < .5 ? 0x4f7a2f : 0x5d8a3a).multiplyScalar(.75 + R() * .4)); }
  szene.add(farn);

  // ---- Felsen
  const felsen = new THREE.InstancedMesh(jitterGeo(new THREE.IcosahedronGeometry(1, 2), 41, .13), new THREE.MeshLambertMaterial({ map: rindeTex }), welt.felsen.length); felsen.castShadow = true; felsen.receiveShadow = true;
  welt.felsen.forEach((f, i) => {
    dummy.position.set(f.x, hoehe(f.x, f.z) + f.r * .3, f.z); dummy.rotation.set(f.k * 3, f.k * 7, f.k); dummy.scale.set(f.r, f.r * .85, f.r); dummy.updateMatrix();
    felsen.setMatrixAt(i, dummy.matrix); felsen.setColorAt(i, farbe.setHex(0xa8a69a).multiplyScalar(.8 + f.k * .35));
  });
  szene.add(felsen);

  // ---- Gras (bei allen gleich, keine Einstellung schaltet es ab)
  const sektU2 = { value: new THREE.Vector2(-99, -99) }, sektU = { value: new THREE.Vector3(-99, -99, K.SEK / 2) }, wolkeGras = { value: 1 }, halmBuschel = { value: new THREE.Vector3(0, 0, 28) }; const bGeo = bueschelGeo(), grasMat = new THREE.MeshLambertMaterial({ map: grasTextur(), alphaTest: .35, alphaToCoverage: true }), zeitU = { value: 0 }, windU = { value: 1 }, druckU = { value: Array.from({ length: 16 }, () => new THREE.Vector3(0, 0, 0)) };
  grasMat.onBeforeCompile = sh => { sh.uniforms.uZeit = zeitU; sh.uniforms.uDruck = druckU; sh.uniforms.uWind = windU; sh.vertexShader = 'uniform float uWind;\nuniform float uZeit;\nuniform vec3 uHalmB;\nuniform vec3 uDruck[16];\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec2 ipos = vec2(instanceMatrix[3][0], instanceMatrix[3][2]); float druck = 1.0; vec2 weg = vec2(0.0);\n for (int i = 0; i < 16; i++) { float dd = distance(ipos, uDruck[i].xy); druck = min(druck, mix(1.0, smoothstep(0.3, 1.3, dd), uDruck[i].z)); weg += uDruck[i].z * normalize(ipos - uDruck[i].xy + vec2(0.001)) * (1.0 - smoothstep(0.6, 2.6, dd)); }\n transformed.y *= mix(0.22, 1.0, druck);\n transformed.xz += weg * position.y * (0.55 + 0.12 * sin(uZeit * 9.0 + ipos.x * 3.0));\n transformed.x += sin(uZeit * 1.2 + instanceMatrix[3][0] * .31 + instanceMatrix[3][2] * .23) * .07 * uWind * position.y;\n transformed.z += cos(uZeit * .9 + instanceMatrix[3][0] * .19) * .04 * uWind * position.y;\n transformed *= smoothstep(uHalmB.z * .72, uHalmB.z * .98, distance(ipos, uHalmB.xy));\n vGrasXZ = ipos;\n#endif').replace('void main() {', 'varying vec2 vGrasXZ;\nvoid main() {'); sh.uniforms.uWolke = wolkeGras; sh.uniforms.uHalmB = halmBuschel; sh.fragmentShader = 'uniform float uZeit;\nuniform float uWolke;\nvarying vec2 vGrasXZ;\nfloat grH(vec2 i){return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);}\nfloat grN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(grH(i),grH(i+vec2(1,0)),f.x),mix(grH(i+vec2(0,1)),grH(i+vec2(1,1)),f.x),f.y);}\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { vec2 wp = vGrasXZ * .011 + vec2(uZeit * .004, uZeit * .0025); float wk = grN(wp) * .6 + grN(wp * 2.3 + 5.0) * .4; diffuseColor.rgb *= 1.0 - .3 * uWolke * smoothstep(.48, .68, wk); }'); };
  const N1 = Math.min(125000, Math.round(76000 * (K.R / 92) ** 2)), N2 = 16000, N3 = 11000, grasM = new THREE.InstancedMesh(bGeo, grasMat, N1 + N2 + N3);
  let gi = 0;
  const setze = (x, z) => {
    const h = gras(x, z) * (.8 + R() * .4) * (KT === 'winter' ? 1.25 : .85) * (KT === 'winter' && R() < .93 ? 0 : 1), b = .9 + R() * .8; // Gras niedriger, damit liegende Schleicher herausragen
    dummy.position.set(x, hoehe(x, z) - .03, z); dummy.rotation.set(0, R() * 3.14, 0); dummy.scale.set(b, h, b); dummy.updateMatrix();
    grasM.setMatrixAt(gi, dummy.matrix); const rg = region(x, z), P2 = KT === 'steppe' ? ANZUG_FARBEN.trocken : KT === 'winter' ? ANZUG_FARBEN.schneegras : rg > .38 ? ANZUG_FARBEN.trocken : rg < -.42 ? ANZUG_FARBEN.kiefer : PAL;
    grasM.setColorAt(gi, farbe.setHex(P2[Math.floor(R() * P2.length)]).multiplyScalar((R() < .12 ? 1.2 : 1) * (.8 + R() * .35))); gi++;
  };
  while (gi < N1) { const r = Math.sqrt(9 + R() * ((K.R + 2) ** 2 - 9)), a = R() * 6.2832; setze(r * Math.cos(a), r * Math.sin(a)); }
  while (gi < N1 + N2) { const r = Math.sqrt((K.R + 2) ** 2 + R() * ((K.R + 62) ** 2 - (K.R + 2) ** 2)), a = R() * 6.2832; setze(r * Math.cos(a), r * Math.sin(a)); }
  { const ri = K.GR[K.GR.length - 1] + 9; while (gi < N1 + N2 + N3) { const r = Math.sqrt(16 + R() * (ri * ri - 16)), a = R() * 6.2832; setze(r * Math.cos(a), r * Math.sin(a)); } } // dichteres Gras rund um die letzte Zone
  grasM.frustumCulled = false; grasM.receiveShadow = true; szene.add(grasM);

  // ---- Hochstand und Flagge
  const turm = new THREE.Group(), holz = new THREE.MeshLambertMaterial({ color: 0x7a6c56 }), holz2 = new THREE.MeshLambertMaterial({ color: 0x6a5c48 }), dunkel = new THREE.MeshLambertMaterial({ color: 0x2f3524 });
  const balken = (x1, y1, z1, x2, y2, z2, d, mat = holz) => {
    const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2), m = new THREE.Mesh(new THREE.BoxGeometry(d, a.distanceTo(b), d), mat);
    m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); m.castShadow = true; turm.add(m);
  };
  const T = K.TURM, sackStoff = new THREE.MeshLambertMaterial({ color: 0xa89a74 });
  // Wachturm aus Rundholz und Brettern: vier schräge Stützen, Riegel und Kreuzstreben auf allen Seiten, Bretterboden, Brüstung, Satteldach, Leiter mit Holmen
  const rund = (x1, y1, z1, x2, y2, z2, r, mat = holz) => { const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2), l = a.distanceTo(b), g = new THREE.CylinderGeometry(r * .94, r, l, 9, 1); { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .5, uv.getY(i) * l * .45); }
    const m = new THREE.Mesh(g, mat); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); m.castShadow = true; turm.add(m); return m; };
  const brett = (x, y, z, bx, by, bz, ry = 0, mat = holz, rx = 0) => { const g = new THREE.BoxGeometry(bx, by, bz), uv = g.attributes.uv, lang = Math.max(bx, bz) * .45; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (bx >= bz ? lang : .3), uv.getY(i) * (bx >= bz ? .3 : lang)); const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.castShadow = true; m.receiveShadow = true; turm.add(m); return m; };
  const eck = y => 1.72 - (1.72 - 1.2) * Math.max(0, Math.min(1, (y + .3) / (T + .3))); // Abstand der Stützen von der Mitte in Höhe y
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { rund(sx * 1.72, -.3, sz * 1.72, sx * 1.2, T, sz * 1.2, .12); rund(sx * 1.2, T, sz * 1.2, sx * 1.2, T + 2.35, sz * 1.2, .06); }
  for (const y of [.9, T * .5, T - .35]) { const e = eck(y); for (const [x1, z1, x2, z2] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) rund(x1 * e, y, z1 * e, x2 * e, y, z2 * e, .055); }
  for (const [y0, y1] of [[.9, T * .5], [T * .5, T - .35]]) { const e0 = eck(y0), e1 = eck(y1); for (const [x1, z1, x2, z2] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) { if (z1 === 1 && z2 === 1) { rund(x1 * e0, y0, z1 * e0, x2 * e1 * .25, y1, z2 * e1, .04); continue; } rund(x1 * e0, y0, z1 * e0, x2 * e1, y1, z2 * e1, .04); rund(x2 * e0, y0, z2 * e0, x1 * e1, y1, z1 * e1, .04); } }
  for (let i = 0; i < 4; i++) rund(-1.35, T - .1, -1.05 + i * .7, 1.35, T - .1, -1.05 + i * .7, .05); // Balkenlage unter dem Boden
  const plattform = new THREE.Group(); plattform.position.y = T; turm.add(plattform);
  for (let i = 0; i < 10; i++) { const m = brett((i - 4.5) * .275, T + .03, 0, .262, .045, 2.78 + ((i * 7) % 3) * .05); m.material = i % 3 === 1 ? holz2 : holz; }
  // Brüstung: Pfosten, Handlauf und zwei Bretter je Seite (vorn zur Leiter eine Lücke)
  for (const [x1, z1, x2, z2] of [[-1.2, 1.2, 1.2, 1.2], [1.2, 1.2, 1.2, -1.2], [1.2, -1.2, -1.2, -1.2], [-1.2, -1.2, -1.2, 1.2]]) { const quer = z1 === z2, vorn = quer && z1 > 0;
    rund(x1, T + .95, z1, x2, T + .95, z2, .035);
    for (const [h, d] of [[.22, .2], [.52, .2]]) { if (vorn) { brett(-.82, T + h, 1.2, .76, d, .03); brett(.82, T + h, 1.2, .76, d, .03); } else if (quer) brett(0, T + h, z1, 2.4, d, .03); else brett(x1, T + h, 0, .03, d, 2.4); } }
  // Satteldach aus Brettern mit Überstand, Firstbalken und Sparren
  const dach = new THREE.Group(); dach.position.y = T + 2.35; turm.add(dach);
  for (const s of [1, -1]) { for (let i = 0; i < 9; i++) { const m = brett((i - 4) * .36, T + 2.35 + .44, s * .78, .345, .03, 1.86, 0, i % 2 ? holz2 : holz, s * .52); m.position.y += 0; }
    for (const x of [-1.25, 0, 1.25]) rund(x, T + 2.35, s * 1.5, x, T + 2.35 + .86, 0, .035); }
  rund(-1.6, T + 2.35 + .88, 0, 1.6, T + 2.35 + .88, 0, .04); for (const s of [1, -1]) rund(-1.3, T + 2.35, s * 1.2, 1.3, T + 2.35, s * 1.2, .045);
  // Leiter: zwei Holme und runde Sprossen, oben am Boden angelehnt
  for (const sx of [-1, 1]) rund(sx * .27, -.1, 2.35, sx * .27, T + .9, 1.28, .035);
  for (let i = 0; i < 21; i++) { const u = (i + .6) / 22, y = -.1 + u * (T + 1), z = 2.35 - u * 1.07; if (y < T + .6) rund(-.27, y, z, .27, y, z, .02); }
  { // Militärposten: Tarnnetz, Sandsäcke, Kisten, Antenne, Scheinwerfer, Stacheldrahtzaun
    const RT = rng(55), netzM = [0x3f5a2a, 0x556b2f, 0x6b6a3a, 0x2f4429].map(c => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));
    for (let i = 0; i < 46; i++) { const a = RT() * 6.28, rr = RT() * 2.3, m = new THREE.Mesh(new THREE.PlaneGeometry(.5 + RT() * .5, .4 + RT() * .5), netzM[i % 4]); m.position.set(Math.cos(a) * rr, T + 3.4 - rr * .36 + RT() * .08, Math.sin(a) * rr); m.rotation.set(-Math.PI / 2 + (RT() - .5) * .9, 0, RT() * 3); turm.add(m); }
    turm.userData.alt = turm.children.slice(); /* Gerüst, Plattform, Dach und Netz des gebauten Turms: werden ausgeblendet, sobald der Wachturm aus der Bauapp geladen ist */
    const sack = new THREE.SphereGeometry(1, 12, 8); { const p = sack.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, Math.sign(y) * Math.pow(Math.abs(y), .6)); } sack.computeVertexNormals(); } const sackM = sackStoff;
    const saecke = new THREE.InstancedMesh(sack, sackM, 3 * 22); let si = 0;
    for (let lage = 0; lage < 3; lage++) for (let i = 0; i < 22; i++) { const a = (i + lage * .5) / 22 * 6.2832; if (Math.abs(a - 1.57) < .35 && lage < 3) { dummy.scale.set(0, 0, 0); } else dummy.scale.set(.36, .15, .22); dummy.position.set(Math.cos(a) * 2.9, .14 + lage * .27, Math.sin(a) * 2.9); dummy.rotation.set(0, -a + Math.PI / 2, 0); dummy.updateMatrix(); saecke.setMatrixAt(si, dummy.matrix); saecke.setColorAt(si, farbe.setHex(0x9a8f68).multiplyScalar(.8 + RT() * .35)); si++; }
    saecke.castShadow = true; turm.add(saecke);
    const kisteM = new THREE.MeshLambertMaterial({ color: 0x4a5330 });
    for (const [x, z, s, ry] of [[3.7, 1.2, .7, .3], [4.1, .3, .55, -.2], [3.8, 1.1, .5, .8]]) { const k = new THREE.Mesh(new THREE.BoxGeometry(s * 1.5, s, s), kisteM); k.position.set(x, s / 2 + (s === .5 ? .7 : 0), z); k.rotation.y = ry; k.castShadow = true; k.userData.kiste = s; turm.add(k); }
    balken(1.15, T + 2.5, -1.15, 1.15, T + 6.2, -1.15, .03, dunkel);
    const lampe = new THREE.Mesh(new THREE.CylinderGeometry(.2, .16, .3, 10), dunkel); lampe.position.set(-1.25, T + 1.2, 1.25); lampe.rotation.set(Math.PI / 2.4, 0, .6); turm.add(lampe);
    const glas = new THREE.Mesh(new THREE.CircleGeometry(.18, 10), new THREE.MeshBasicMaterial({ color: 0xfff6d0 })); glas.position.set(-1.33, T + 1.16, 1.4); glas.rotation.set(-.3, -.6, 0); turm.add(glas);
    // Zaun um den Turm (innere Sperrzone)
    const nP = 30, zaun = new THREE.InstancedMesh(new THREE.BoxGeometry(.07, 1.5, .07), dunkel, nP); const drahtPts = [[], [], []];
    for (let i = 0; i <= nP; i++) { const a = i / nP * 6.2832, x = Math.cos(a) * (K.INNEN - .4), z = Math.sin(a) * (K.INNEN - .4), y = hoehe(x, z); if (i < nP) { dummy.position.set(x, y + .75, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); zaun.setMatrixAt(i, dummy.matrix); } drahtPts.forEach((l, k) => l.push(new THREE.Vector3(x, y + .5 + k * .45, z))); }
    turm.add(zaun); for (const l of drahtPts) turm.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(l), new THREE.LineBasicMaterial({ color: 0x2a2a2a })));
  }
  // Der Schütze im Turm: für Schleicher und Zuschauer sichtbar, dreht sich in Blickrichtung
  const schuetze = new THREE.Group();
  { const stoff = new THREE.MeshLambertMaterial({ color: 0x3b4429 }), haut = new THREE.MeshLambertMaterial({ color: 0xb08a6a }), helmM = new THREE.MeshLambertMaterial({ color: 0x2b331d });
    const t = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; schuetze.add(m); return m; };
    t(new THREE.CylinderGeometry(.2, .17, .6, 10), stoff, 0, 1.2, 0); t(new THREE.CylinderGeometry(.1, .1, .85, 8), stoff, -.11, .45, 0); t(new THREE.CylinderGeometry(.1, .1, .85, 8), stoff, .11, .45, 0);
    t(new THREE.SphereGeometry(.13, 12, 10), haut, 0, 1.63, .02); t(new THREE.SphereGeometry(.16, 12, 8, 0, 6.3, 0, 1.7), helmM, 0, 1.67, 0);
    t(new THREE.CylinderGeometry(.06, .055, .5, 8), stoff, -.2, 1.33, .22, Math.PI / 2.3); t(new THREE.CylinderGeometry(.06, .055, .5, 8), stoff, .2, 1.33, .22, Math.PI / 2.3);
    const w = baueWaffe(null); w.rotation.y = Math.PI; w.position.set(.05, 1.44, .5); w.scale.setScalar(1.15); schuetze.add(w);
    schuetze.position.y = T + .08; turm.add(schuetze); }
  let rueck = 0;
  function setzeSchuetze(w, sichtbar = true) { schuetze.visible = sichtbar; schuetze.rotation.y = Math.atan2(Math.cos(w), Math.sin(w)); }
  function rueckstoss() { rueck = 1; }
  let schuetzeTick = null;
  function ersetzeSchuetze(modell, tick) { while (schuetze.children.length) schuetze.remove(schuetze.children[0]); schuetze.add(modell); schuetzeTick = tick; }
  szene.add(turm);

  // ---- Übersicht: Zonenringe, Sektor, Pfähle
  const ueber = new THREE.Group(), ringe = []; szene.add(ueber);
  let keilAn = true;
  const baender = [];
  function zonenAnsicht(keilZeigen, deckkraft, band = 0, boden = 0) { zoneU.value.x = boden; keilAn = keilZeigen; if (keil) keil.visible = keilAn; for (const l of ringe) l.material.opacity = deckkraft; for (const b of baender) { b.visible = band > 0; b.material.opacity = band * b.userData.k; } }
  for (const r of [...K.GR, K.R]) {
    const pts = []; for (let i = 0; i <= 256; i++) { const a = i / 256 * 6.2832, x = r * Math.cos(a), z = r * Math.sin(a); pts.push(new THREE.Vector3(x, hoehe(x, z) + .9, z)); }
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: r === K.R ? 0xf2ecc8 : 0xd9b84a, depthTest: false, transparent: true, opacity: .9 }));
    l.renderOrder = 5; ueber.add(l); ringe.push(l);
    for (const [breit, farbeB, k, ord] of [[.75, 0x14180f, .3, 4], [.34, r === K.R ? 0xd9482e : 0xd9a33a, .62, 5]]) { const v = [], ix = [], n = 256; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, c = Math.cos(a), si = Math.sin(a); for (const rr of [r - breit / 2, r + breit / 2]) v.push(rr * c, hoehe(rr * c, rr * si) + .75, rr * si); if (i) { const o = (i - 1) * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); const b = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: farbeB, transparent: true, opacity: 0, depthTest: false, side: THREE.DoubleSide, fog: true })); b.renderOrder = ord; b.userData.k = k; b.visible = false; b.frustumCulled = false; ueber.add(b); baender.push(b); }
  }
  // Himmelsrichtungen an den Zonenringen (Norden = -z, Osten = +x)
  const richtSchilder = [];
  function setzeRichtungen(namen) { // [N, NO, O, SO, S, SW, W, NW]
    for (const s of richtSchilder) { ueber.remove(s); s.material.map.dispose(); s.material.dispose(); } richtSchilder.length = 0;
    for (const r of [(K.R + K.GR[0]) / 2]) for (let i = 0; i < 8; i++) { // mitten in der äußersten Zone, in der die Schleicher starten
      const haupt = i % 2 === 0;
      const a = i * Math.PI / 4, x = Math.sin(a) * r, z = -Math.cos(a) * r;
      // eigenes, scharfes Schild: große Buchstaben in voller Auflösung, Seitenverhältnis wie die Fläche (nichts wird gestaucht)
      const c = document.createElement('canvas'); c.width = 384; c.height = 192; const gx = c.getContext('2d'); gx.textAlign = 'center'; gx.textBaseline = 'middle'; gx.font = `900 ${haupt ? 150 : 112}px system-ui,"Arial Black",sans-serif`; gx.lineJoin = 'round'; gx.lineWidth = 22; gx.strokeStyle = 'rgba(6,8,4,.85)'; gx.strokeText(namen[i], 192, 100); gx.fillStyle = haupt ? '#fff6cf' : '#e2d9a6'; gx.fillText(namen[i], 192, 100);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, opacity: .92, fog: false })); s.renderOrder = 9;
      const g = r * (haupt ? .15 : .11); s.scale.set(g, g / 2, 1); s.position.set(x, hoehe(x, z) + 2 + g / 4, z); ueber.add(s); richtSchilder.push(s);
    }
  }
  const keilMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: .42, depthTest: false, side: THREE.DoubleSide });
  let keil = null, pfaehle = null;
  function setzeSektor(sek, nurVorschau = false, sek2 = null, sek3 = null, sek4 = null) {
    if (keil) { ueber.remove(keil); keil.geometry.dispose(); keil = null; }
    if (pfaehle) { szene.remove(pfaehle); pfaehle.dispose(); pfaehle = null; }
    if (!nurVorschau) { faerbeBoden(sek, sek2); sektU.value.set(sek == null ? -99 : sek, sek2 == null ? -99 : sek2, K.SEK / 2); sektU2.value.set(sek3 == null ? -99 : sek3, sek4 == null ? -99 : sek4); }
    const alle = [sek, sek2, sek3, sek4].filter(x => x != null); if (!alle.length) return;
    const v = [], idx = [], n = 16, fb = [], sperrSet = setzeSektor.sperr ? [sek3, sek4].filter(x => x != null) : [];
    for (const se of alle) { const o = v.length / 3, f = sperrSet.includes(se) && se !== sek && se !== sek2 ? [.886, .2, .16] : [1, .58, .14]; for (let i = 0; i <= n + 1; i++) fb.push(f[0], f[1], f[2]); v.push(0, 2.5, 0); for (let i = 0; i <= n; i++) { const a = se - K.SEK / 2 + K.SEK * i / n; v.push(K.R * Math.cos(a), 2.5, K.R * Math.sin(a)); if (i) idx.push(o, o + i, o + i + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(fb, 3)); g.setIndex(idx);
    keil = new THREE.Mesh(g, keilMat); keil.renderOrder = 4; keil.visible = keilAn; ueber.add(keil);
    if (nurVorschau) return;
    const je = Math.floor((K.R - K.INNEN) / 3) + 1, anz = 2 * je * alle.length; pfaehle = new THREE.InstancedMesh(new THREE.BoxGeometry(.1, 1.5, .1), new THREE.MeshLambertMaterial({ color: 0xd8402c }), anz);
    let k = 0; for (const se of alle) for (const s of [-1, 1]) for (let i = 0; i < je; i++) { const r = K.INNEN + i * 3, a = se + s * K.SEK / 2, x = r * Math.cos(a), z = r * Math.sin(a); dummy.position.set(x, hoehe(x, z) + .75, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); pfaehle.setMatrixAt(k++, dummy.matrix); }
    szene.add(pfaehle);
  }

  // ---- Blickfeld des Snipers (für Zuschauer)
  const bfN = 14, bfPos = new Float32Array((bfN + 2) * 3), bfGeo = new THREE.BufferGeometry(); bfGeo.setAttribute('position', new THREE.BufferAttribute(bfPos, 3)); { const idx = []; for (let i = 1; i <= bfN; i++) idx.push(0, i, i + 1); bfGeo.setIndex(idx); }
  const blickfeld = new THREE.Mesh(bfGeo, new THREE.MeshBasicMaterial({ color: 0xffd21e, transparent: true, opacity: .5, depthTest: false, side: THREE.DoubleSide, fog: false })); blickfeld.renderOrder = 5; blickfeld.frustumCulled = false; blickfeld.visible = false; szene.add(blickfeld);
  const bfLinie = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffe066, depthTest: false })); bfLinie.renderOrder = 6; bfLinie.frustumCulled = false; bfLinie.visible = false; szene.add(bfLinie);
  function setzeBlickfeld(w, halb) {
    blickfeld.visible = bfLinie.visible = w != null; if (w == null) return;
    const o = turmAuge(); bfPos[0] = 0; bfPos[1] = o[1]; bfPos[2] = 0;
    for (let i = 0; i <= bfN; i++) { const a = w - halb + 2 * halb * i / bfN, x = Math.cos(a) * K.R, z = Math.sin(a) * K.R; bfPos[(i + 1) * 3] = x; bfPos[(i + 1) * 3 + 1] = hoehe(x, z) + 1.2; bfPos[(i + 1) * 3 + 2] = z; }
    bfGeo.attributes.position.needsUpdate = true;
    const lp = bfLinie.geometry.attributes.position; lp.setXYZ(0, 0, o[1], 0); lp.setXYZ(1, Math.cos(w) * K.R, 1.2, Math.sin(w) * K.R); lp.needsUpdate = true;
  }

  // ---- Spuren im Gras
  const spurMat = new THREE.MeshLambertMaterial({ map: grasMat.map, alphaTest: .4 });
  const spuren = new THREE.InstancedMesh(bGeo, spurMat, 1600); spuren.count = 0; spuren.frustumCulled = false; szene.add(spuren);
  function setzeSpuren(liste) {
    const n = Math.min(liste.length, 1600);
    spurWarte = liste.slice(0, n); spuren.count = 0; return; /* flache Auflagen braucht es nicht mehr: Spurfeld und Gitter formen die Spur */

    for (let i = 0; i < n; i++) {
      const [x, z, s0] = liste[i], s = s0 === 3 ? 0 : s0, stark = s === 2;
      dummy.position.set(x, hoehe(x, z), z); dummy.rotation.set(0, i * 1.7, 0); dummy.scale.set(stark ? 2.3 : 1.7, stark ? .42 : .3, stark ? 2.3 : 1.7); if (s === 0) dummy.scale.setScalar(0); dummy.updateMatrix();
      spuren.setMatrixAt(i, dummy.matrix); spuren.setColorAt(i, farbe.setHex(stark ? 0x636e38 : 0x737d40)); /* platt gedrücktes Gras: gelblich-hell statt fast schwarz */
    }
    spuren.count = n; spuren.instanceMatrix.needsUpdate = true; if (spuren.instanceColor) spuren.instanceColor.needsUpdate = true;
  }

  // ---- Schusseffekte
  const effekte = [];
  const puffTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.5, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const einschlagFarbe = () => KT === 'winter' ? [0xf2f6fb, 0xcfd9e6] : KT === 'steppe' ? [0xcdb07a, 0x9c8458] : KT === 'ruinen' ? [0x8d867c, 0x5e574e] : [0x5a4630, 0x3c4a22];
  function wolke(p, farben, n, kraft, rauch, dauer = 1.1) { const brocken = [], puffs = [];
    for (let i = 0; i < n; i++) { const gr = .5 + Math.random() * 1.6, m = new THREE.Mesh(teilGeo, new THREE.MeshBasicMaterial({ color: farben[i % farben.length], transparent: true })); m.scale.setScalar(gr); m.position.set(p[0], p[1] + .08, p[2]); const a = Math.random() * 6.283, v = (.6 + Math.random() * 2.4) * kraft; m.userData.v = [Math.cos(a) * v, (1.4 + Math.random() * 3.6) * kraft, Math.sin(a) * v]; szene.add(m); brocken.push(m); }
    for (let i = 0; i < rauch; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: farben[i % farben.length], transparent: true, opacity: .55, depthWrite: false })); sp.position.set(p[0] + (Math.random() - .5) * .3, p[1] + .15 + Math.random() * .2, p[2] + (Math.random() - .5) * .3); sp.userData.v = [(Math.random() - .5) * .9 + .35 * windU.value * .3, .5 + Math.random() * .9, (Math.random() - .5) * .9]; sp.userData.g = .35 + Math.random() * .35; sp.scale.setScalar(sp.userData.g); szene.add(sp); puffs.push(sp); }
    effekte.push({ brocken, puffs, t: 0, dauer }); }
  // Nachtlicht der Schleicher: ein schwaches Licht in Spielerfarbe um einen selbst, dazu ein Schimmer bei den Kameraden. Der Sniper bekommt beides nie
  let eigenLicht = null; function setzeEigenlicht(pos, farbe) { if (!pos) { if (eigenLicht) eigenLicht.intensity = 0; return; } if (!eigenLicht) { eigenLicht = new THREE.PointLight(0xffffff, 0, 11, 1.6); szene.add(eigenLicht); } eigenLicht.color.set(farbe).lerp(new THREE.Color(0xffffff), .45); eigenLicht.intensity = 9; eigenLicht.position.set(pos[0], pos[1] + 1.1, pos[2]); }
  function glimm(farbe) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: farbe, transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sp.scale.setScalar(3.2); sp.visible = false; return sp; }
  function schussEffekt(p) { wolke(p, einschlagFarbe(), grob ? 10 : 20, 1, grob ? 3 : 6, 1.4); // Einschlag: Erde, Schnee oder Sand spritzt auf
    const o = turmAuge();
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(o[0], o[1] - .15, o[2]), new THREE.Vector3(p[0], p[1], p[2])]), new THREE.LineBasicMaterial({ color: 0xfff3c0, transparent: true, opacity: .9 }));
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(.35, 1), new THREE.MeshBasicMaterial({ color: 0x8a7a5a, transparent: true, opacity: .8 })); s.position.set(p[0], p[1] + .1, p[2]);
    szene.add(l, s); effekte.push({ l, s, t: 0 });
  }
  const teilGeo = new THREE.BoxGeometry(.09, .09, .09), marker = [];
  function trefferEffekt(p) {
    wolke(p, [0x8a1a14, 0x5a120e, 0x6f7a3a, 0x4a5228], grob ? 14 : 30, 1.15, grob ? 3 : 5, 1.2); // Treffer: dunkelrote Tropfen und Fetzen der Tarnung
    const teile = [];
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(teilGeo, new THREE.MeshBasicMaterial({ color: i % 3 ? 0xd8281c : 0x8a9a4a, transparent: true })); m.position.set(p[0], p[1] + .2, p[2]); const a = i * 2.4, v = 1.5 + (i % 5) * .7; m.userData.v = [Math.cos(a) * v, 2.5 + (i % 4) * 1.2, Math.sin(a) * v]; szene.add(m); teile.push(m); }
    const ring = new THREE.Mesh(new THREE.RingGeometry(.5, .68, 28), new THREE.MeshBasicMaterial({ color: 0xff3324, transparent: true, depthTest: false, side: THREE.DoubleSide })); ring.position.set(p[0], p[1] + .3, p[2]); ring.renderOrder = 9; szene.add(ring);
    effekte.push({ teile, ring, t: 0 });
  }
  function setzeMarker(x, z) {
    const g = new THREE.Group(), y = hoehe(x, z);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1.9, 6), new THREE.MeshLambertMaterial({ color: 0xe8e4d8 })); st.position.y = .95;
    const tuch = new THREE.Mesh(new THREE.PlaneGeometry(.55, .36), new THREE.MeshBasicMaterial({ color: 0xe0261a, side: THREE.DoubleSide })); tuch.position.set(.3, 1.68, 0);
    const kreuz = new THREE.Group(); for (const w of [.785, -.785]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.9, .1, .02), new THREE.MeshBasicMaterial({ color: 0xe0261a })); b.rotation.x = -Math.PI / 2; b.rotation.z = w; kreuz.add(b); } kreuz.position.y = .12;
    g.add(st, tuch, kreuz); g.position.set(x, y, z); szene.add(g); marker.push(g); return g;
  }
  function raeumeMarker() { for (const m of marker) szene.remove(m); marker.length = 0; }
  // Vögel: beim Schuss fliegen sie aus den Baumkronen rund um Turm und Einschlag auf und ziehen davon
  const vogelGeo = new THREE.BufferGeometry(); vogelGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .16, -.34, 0, -.06, 0, 0, -.1, 0, 0, .16, 0, 0, -.1, .34, 0, -.06], 3)); vogelGeo.computeVertexNormals();
  const vogelMat = new THREE.MeshBasicMaterial({ color: 0x15171a, side: THREE.DoubleSide }), voegel = [];
  function vogelSchreck(p) { if (voegel.length > 60) return 0; const kand = [];
    for (let i = 0; i < welt.nSpiel; i++) { const b = welt.baeume[i], dt2 = Math.hypot(b.x, b.z), de = Math.hypot(b.x - p[0], b.z - p[2]); if (dt2 < 75 || de < 45) kand.push([Math.min(dt2 * .6, de) + ((i * 37) % 11), b]); }
    kand.sort((a, b) => a[0] - b[0]); const n = Math.min(grob ? 4 : 7, kand.length); let zahl = 0;
    for (let k = 0; k < n; k++) { const b = kand[Math.floor(k * kand.length / n * .45)][1], weg = Math.atan2(b.z, b.x) + (Math.random() - .5) * 1.4, by = hoehe(b.x, b.z) + b.h * (.7 + Math.random() * .2);
      for (let j = 0, m = 2 + Math.floor(Math.random() * 4); j < m; j++) { const v = new THREE.Mesh(vogelGeo, vogelMat); v.position.set(b.x + (Math.random() - .5) * 3, by + Math.random() * 2, b.z + (Math.random() - .5) * 3); v.frustumCulled = false; szene.add(v);
        const w = weg + (Math.random() - .5) * .7, sp = 7 + Math.random() * 4; voegel.push({ v, vx: Math.cos(w) * sp, vz: Math.sin(w) * sp, vy: 3 + Math.random() * 2.5, t: -Math.random() * .5 - k * .06, ph: Math.random() * 6, fl: 13 + Math.random() * 5 }); zahl++; } }
    return zahl; }
  function vogelTick(dt) { for (let i = voegel.length - 1; i >= 0; i--) { const o = voegel[i]; o.t += dt; if (o.t < 0) { o.v.visible = false; continue; } o.v.visible = true;
      const start = Math.min(1, o.t / .8); o.v.position.x += o.vx * start * dt; o.v.position.z += o.vz * start * dt; o.v.position.y += (o.t < 2.5 ? o.vy : .8) * dt + Math.sin(o.t * 3 + o.ph) * .25 * dt;
      o.v.rotation.y = Math.atan2(o.vx, o.vz); o.v.scale.set(.35 + .65 * Math.abs(Math.sin(o.t * o.fl + o.ph)), 1, 1); o.v.rotation.z = Math.sin(o.t * 2 + o.ph) * .25;
      if (o.t > 9) { szene.remove(o.v); voegel.splice(i, 1); } } }
  /* Leuchtspur: Das Geschoss fliegt sichtbar vom Turm zum Einschlag (rund 230 m/s, damit man es verfolgen kann), dahinter ein kurzer Schweif */
  const geschosse = [], gKern = new THREE.CylinderGeometry(.012, .035, 1, 6).rotateX(Math.PI / 2), gMat = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  function geschoss(a, b, dann) { const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (!(d > 3) || geschosse.length > 8) { if (dann) dann(); return 0; }
    const kern = new THREE.Mesh(gKern, gMat); kern.scale.set(1.6, 1.6, 3.2); kern.frustumCulled = false; kern.renderOrder = 6;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)); const spur = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: .55, depthWrite: false, fog: false })); spur.frustumCulled = false; spur.renderOrder = 6;
    szene.add(kern, spur); const T = d > 260 ? d / 560 : d / 230; geschosse.push({ a, b, d, t: 0, T, kern, spur, dann, aus: 0 }); return T; }
  function geschossTick(dt) { for (let i = geschosse.length - 1; i >= 0; i--) { const q = geschosse[i]; q.t += dt; const u = Math.min(1, q.t / q.T), v = Math.max(0, u - 22 / q.d), P = q.spur.geometry.attributes.position, L = (k, f) => q.a[k] + (q.b[k] - q.a[k]) * f;
      q.kern.position.set(L(0, u), L(1, u), L(2, u)); q.kern.lookAt(q.b[0], q.b[1], q.b[2]); P.setXYZ(0, L(0, v), L(1, v), L(2, v)); P.setXYZ(1, L(0, u), L(1, u), L(2, u)); P.needsUpdate = true;
      if (u >= 1) { if (q.dann) { const f = q.dann; q.dann = null; f(); } q.kern.visible = false; q.aus += dt; q.spur.material.opacity = Math.max(0, .55 * (1 - q.aus / .3)); if (q.aus > .3) { szene.remove(q.kern, q.spur); q.spur.geometry.dispose(); q.spur.material.dispose(); geschosse.splice(i, 1); } } } }
  function tickEffekte(dt) { geschossTick(dt);
    vogelTick(dt);
    zeitU.value += dt * (.6 + windU.value * .4); himmel.position.copy(kamera.position); truebung.position.copy(kamera.position); truebung.scale.setScalar(kamera.far * .97 / 820); wetterTick(dt); deckeTick(dt); halmTick(); spurMalen();
    if (schuetzeTick && schuetze.visible && turm.visible) schuetzeTick(dt);
    rueck *= Math.exp(-dt * 7); if (!schuetze.userData.film) schuetze.rotation.x = -rueck * .14; schuetze.position.y = K.TURM + .08 + Math.sin(zeitU.value * 1.3) * .008;
    for (let i = effekte.length - 1; i >= 0; i--) {
      const e = effekte[i]; e.t += dt;
      if (e.brocken) { const k = e.t / e.dauer; for (const m of e.brocken) { const v = m.userData.v; v[1] -= 9.8 * dt; m.position.x += v[0] * dt; m.position.y += v[1] * dt; m.position.z += v[2] * dt; const by = hoehe(m.position.x, m.position.z) + .03; if (m.position.y < by) { m.position.y = by; v[0] *= .4; v[2] *= .4; v[1] = Math.abs(v[1]) * .25; } m.rotation.x += dt * 11; m.rotation.z += dt * 7; m.material.opacity = Math.max(0, 1 - k * k); }
        for (const sp of e.puffs) { const v = sp.userData.v; sp.position.x += v[0] * dt; sp.position.y += v[1] * dt; sp.position.z += v[2] * dt; v[1] *= 1 - dt * 1.4; sp.scale.setScalar(sp.userData.g * (1 + k * 4.5)); sp.material.opacity = .55 * Math.max(0, 1 - k); }
        if (k >= 1) { for (const m of [...e.brocken, ...e.puffs]) { szene.remove(m); m.material.dispose(); } effekte.splice(i, 1); } continue; }
      if (e.teile) { for (const m of e.teile) { const v = m.userData.v; v[1] -= 9 * dt; m.position.x += v[0] * dt; m.position.y += v[1] * dt; m.position.z += v[2] * dt; m.rotation.x += dt * 9; m.material.opacity = Math.max(0, 1 - e.t / 1.1); } e.ring.scale.setScalar(1 + e.t * 4); e.ring.lookAt(kamera.position); e.ring.material.opacity = Math.max(0, 1 - e.t / .9); if (e.t > 1.2) { for (const m of e.teile) szene.remove(m); szene.remove(e.ring); e.ring.geometry.dispose(); effekte.splice(i, 1); } continue; }
      e.l.material.opacity = Math.max(0, .9 - e.t * 2.2); e.s.scale.setScalar(1 + e.t * 5); e.s.material.opacity = Math.max(0, .8 - e.t * .9);
      if (e.t > 1) { szene.remove(e.l, e.s); e.l.geometry.dispose(); e.s.geometry.dispose(); effekte.splice(i, 1); }
    }
  }

  // Lichtreflex auf dem Zielfernrohr: kleiner gleißender Kern, schmaler Querstreifen wie bei einer Linse, feine Beugungsstrahlen und ein blasser Farbring
  const fc = document.createElement('canvas'); fc.width = fc.height = 256; { const g = fc.getContext('2d'); g.globalCompositeOperation = 'lighter';
    let gr = g.createRadialGradient(128, 128, 0, 128, 128, 120); gr.addColorStop(0, 'rgba(255,250,235,.55)'); gr.addColorStop(.1, 'rgba(255,236,190,.2)'); gr.addColorStop(.35, 'rgba(255,214,150,.05)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    gr = g.createRadialGradient(128, 128, 0, 128, 128, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,252,240,.95)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const strahl = (w, lang, breit, a) => { g.save(); g.translate(128, 128); g.rotate(w); const s = g.createLinearGradient(-lang, 0, lang, 0); s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(.5, 'rgba(255,250,235,' + a + ')'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.beginPath(); g.moveTo(-lang, 0); g.quadraticCurveTo(0, -breit, lang, 0); g.quadraticCurveTo(0, breit, -lang, 0); g.fill(); g.restore(); };
    strahl(0, 126, 3.2, .95); strahl(Math.PI / 2, 60, 2, .55); for (const w of [.52, 1.05, 2.09, 2.62]) strahl(w, 38 + (w * 7) % 16, 1.3, .3);
    g.strokeStyle = 'rgba(120,170,255,.1)'; g.lineWidth = 5; g.beginPath(); g.arc(128, 128, 62, 0, 7); g.stroke(); g.strokeStyle = 'rgba(255,150,90,.07)'; g.lineWidth = 3; g.beginPath(); g.arc(128, 128, 70, 0, 7); g.stroke(); }
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(fc), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  flare.visible = false; flare.renderOrder = 7; szene.add(flare);
  const laserR = new THREE.Vector3(1, 0, 0), laserV = new THREE.Vector3();
  function schuetzenAuge() { const o = turmAuge(); return [o[0] + schuetze.position.x, o[1], o[2] + schuetze.position.z]; }
  function setzeFlare(staerke, dist) { flare.visible = staerke > .02; if (flare.visible) { const o = schuetzenAuge(), fl = .82 + .18 * Math.sin(zeitU.value * 23) * Math.sin(zeitU.value * 7.3), s = (.35 + staerke * 1.5) * Math.max(1, dist / 24) * fl; flare.position.set(o[0] + laserR.x * .35, o[1] + .05 + laserR.y * .35, o[2] + laserR.z * .35); flare.scale.set(s * 1.5, s * 1.5, 1); flare.material.opacity = Math.min(1, staerke * 1.4) * fl; flare.material.rotation = .12 + Math.sin(zeitU.value * .7) * .05; } }
  // Laser an der Waffe: ein feiner roter Strahl von der Mündung bis dorthin, wo der Sniper hinzielt, mit Lichtpunkt am Ende
  const laserGeo = new THREE.BufferGeometry(); laserGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 1], 3));
  const laser = new THREE.Line(laserGeo, new THREE.LineBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); laser.frustumCulled = false; laser.visible = false; laser.renderOrder = 6; szene.add(laser);
  const laserStrahl = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, 1, 5, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5), new THREE.MeshBasicMaterial({ color: 0xff3a22, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); laserStrahl.frustumCulled = false; laserStrahl.visible = false; szene.add(laserStrahl);
  const laserPunkt = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xff2412, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); laserPunkt.visible = false; laserPunkt.renderOrder = 7; szene.add(laserPunkt);
  function setzeLaser(w, n, von) { const an = w != null && schuetze.visible; laser.visible = laserStrahl.visible = laserPunkt.visible = an; if (!an) return;
    const cn = Math.cos(n); laserR.set(Math.cos(w) * cn, Math.sin(n), Math.sin(w) * cn); const o = schuetzenAuge(), x0 = von ? von.x : o[0] + laserR.x * .9, y0 = von ? von.y : o[1] - .06 + laserR.y * .9, z0 = von ? von.z : o[2] + laserR.z * .9;
    let d = 2, treffer = 320; for (; d < 320; d += d < 60 ? 1 : 2.5) { if (y0 + laserR.y * d <= hoehe(x0 + laserR.x * d, z0 + laserR.z * d) + .03) { let a = d - (d < 60 ? 1 : 2.5), b = d; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (y0 + laserR.y * m <= hoehe(x0 + laserR.x * m, z0 + laserR.z * m) + .03) b = m; else a = m; } treffer = b; break; } }
    const p = laserGeo.attributes.position; p.setXYZ(0, x0, y0, z0); p.setXYZ(1, x0 + laserR.x * treffer, y0 + laserR.y * treffer, z0 + laserR.z * treffer); p.needsUpdate = true;
    laserStrahl.position.set(x0, y0, z0); laserStrahl.lookAt(laserV.set(x0 + laserR.x, y0 + laserR.y, z0 + laserR.z)); laserStrahl.scale.set(1, 1, treffer);
    laserPunkt.visible = treffer < 320; laserPunkt.position.set(x0 + laserR.x * treffer, y0 + laserR.y * treffer + .05, z0 + laserR.z * treffer); const dk = kamera.position.distanceTo(laserPunkt.position); laserPunkt.scale.setScalar(Math.max(.22, dk * .012) * (.9 + .1 * Math.sin(zeitU.value * 31))); }
  function groesse() { const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight); { const c = renderer.domElement, p = renderer.getPixelRatio(); if (c.width !== Math.floor(w * p) || c.height !== Math.floor(h * p)) renderer.setSize(w, h, false); } /* gleiche Größe: Zeichenfläche nicht neu anlegen */ kamera.aspect = w / h; kamera.updateProjectionMatrix(); }
  if (baueSzene.gr) window.removeEventListener('resize', baueSzene.gr); baueSzene.gr = groesse; window.addEventListener('resize', groesse); groesse();
  let durchAlt = false;
  function nebel(weit, durch) { let nn = 60, nf = 330; if (wf) { nn = Math.min(nn, wf[0]); nf = Math.min(nf, wf[1]); } // Luftdunst gibt der Landschaft Tiefe; nur aus der Höhe (Startwahl, Übersicht) wird die Sicht weit
    if (weit) { const h = kamera.position.y - hoehe(kamera.position.x, kamera.position.z), D = h * 1.5; nn = Math.max(nn * 1.25, D * .95); nf = nn + (wf ? wf[1] * 1.6 : 420); } /* Lageansicht: klar bis zu dem Punkt, auf den man schaut, dahinter verliert sich das Gelände im Dunst */ szene.fog.near = nn; szene.fog.far = nf; if (durch !== durchAlt) { durchAlt = durch; for (const m of [nadelInnen, laubInnen]) { m.transparent = durch; m.opacity = durch ? .22 : 1; m.depthWrite = !durch; m.alphaToCoverage = !durch; m.needsUpdate = true; } innen.nadel.castShadow = innen.laub.castShadow = true; } }
  const mauerU = { value: new THREE.Vector4(0, 0, 0, 0) }, mauern = [0, 1].map(i => { const farbe = i ? new THREE.Color(1, .22, .14) : new THREE.Color(1, .82, .25);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 160, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uP: mauerU, uF: { value: farbe }, uZeit: zeitU },
      vertexShader: 'varying vec3 vW; varying float vH; void main(){ vH = position.y + .5; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec4 uP; uniform vec3 uF; uniform float uZeit; varying vec3 vW; varying float vH; void main(){ float d = distance(vW.xz, uP.xy); float nah = 1.0 - smoothstep(uP.z * .45, uP.z, d); float streif = .55 + .45 * step(.5, fract((vW.y * 5.0 + atan(vW.z, vW.x) * length(vW.xz) * 2.2) - uZeit * .25)); float a = nah * (.012 + .09 * pow(1.0 - vH, 3.0) + .3 * step(vH, .05) + .3 * step(.93, vH)) * streif * uP.w; if (a < .004) discard; gl_FragColor = vec4(uF, a); }' }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 6; szene.add(m); return m; });
  function setzeMauer(r, r2, px, pz, staerke = 1) { mauerU.value.set(px, pz, 9, staerke); [r, r2].forEach((rr, i) => { const m = mauern[i]; m.visible = rr > 0 && Math.abs(Math.hypot(px, pz) - rr) < 10; if (m.visible) { m.scale.set(rr, 1.0, rr); m.position.y = hoehe(px, pz) + .5; } }); }
  const lichter = []; // Scheinwerfer vom Turm: drei Spots, erst bei Bedarf angelegt (sonst müssten alle Stoffe sie ständig mitrechnen)
  function setzeLichter(liste) { if (!liste.length && !lichter.length) return;
    while (lichter.length < 3) { const l = new THREE.SpotLight(0xfff2cf, 0, 0, .1, .45, 0); l.position.set(0, hoehe(0, 0) + K.TURM + 3.2, 0); szene.add(l, l.target);
      const kegel = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2cf, transparent: true, opacity: .035, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); kegel.geometry.translate(0, -.5, 0); kegel.geometry.rotateX(-Math.PI / 2); kegel.visible = false; kegel.renderOrder = 5; szene.add(kegel); lichter.push({ l, kegel, key: '' }); }
    lichter.forEach((o, i) => { const p = liste[i], key = p ? p[0] + '|' + p[1] : ''; if (key === o.key) return; o.key = key; o.kegel.visible = !!p; o.l.intensity = p ? 22 : 0; if (o.lampe) o.lampe.visible = !!p; if (!p) return;
      // Der Scheinwerfer hängt unter der Plattform am Turm und strahlt flach hinaus: der Lichtfleck liegt lang gezogen am Boden, auf dem Weg dorthin wird alles mit angestrahlt
      const y = hoehe(p[0], p[1]), r = Math.hypot(p[0], p[1]) || 1, ty = hoehe(0, 0) + K.TURM - 1.5, tx = p[0] / r * 1.6, tz = p[1] / r * 1.6, R = 24;
      o.l.position.set(tx, ty, tz); o.l.target.position.set(p[0], y + 1, p[1]); o.l.target.updateMatrixWorld(); const d = o.l.position.distanceTo(o.l.target.position); o.l.angle = Math.min(.6, Math.atan(R / d)); o.l.penumbra = .6;
      o.kegel.position.copy(o.l.position); o.kegel.lookAt(p[0], y + 1, p[1]); o.kegel.scale.set(R * .8, R * .8, d);
      if (!o.lampe) { o.lampe = new THREE.Group(); const geh = new THREE.Mesh(new THREE.CylinderGeometry(.22, .3, .42, 12), new THREE.MeshStandardMaterial({ color: 0x1b1d1f, roughness: .6 })); geh.rotation.x = Math.PI / 2; const glas = new THREE.Mesh(new THREE.CircleGeometry(.27, 14), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false })); glas.position.z = .22; o.lampe.add(geh, glas); szene.add(o.lampe); }
      o.lampe.visible = true; o.lampe.position.copy(o.l.position); o.lampe.lookAt(p[0], y + 1, p[1]); }); }
  function pixel(f) { f = Math.min(f, 8192 / Math.max(window.innerWidth, window.innerHeight, 1)); if (Math.abs(renderer.getPixelRatio() - f) < .004) return; renderer.setPixelRatio(f); groesse(); }
  function setzeDruck(punkte) { for (let i = 0; i < 16; i++) { const p = punkte[i]; if (p) druckU.value[i].set(p[0], p[1], 1); else druckU.value[i].set(0, 0, 0); } }
  // ---- Ruinen: Mauerstücke aus Ziegel und Putz
  const mauerListe = (welt.mauern || []).filter(m => m.haus == null); // Häuser der Dorf-Karte haben eigene Modelle
  if (mauerListe.length) {
    const mt = document.createElement('canvas'); mt.width = mt.height = 256; { const x = mt.getContext('2d'), RT = rng(71); x.fillStyle = '#5e574e'; x.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 16; r++) for (let c2 = 0; c2 < 8; c2++) { const v = 105 + RT() * 60, rot = RT() < .55; x.fillStyle = rot ? `rgb(${v * .78 | 0},${v * .46 | 0},${v * .38 | 0})` : `rgb(${v * .74 | 0},${v * .7 | 0},${v * .64 | 0})`; x.fillRect(c2 * 32 + (r % 2) * 16 - 16 + 1, r * 16 + 1, 30, 14); }
      for (let i = 0; i < 50; i++) { { const gv = 118 + RT() * 40 | 0; x.fillStyle = `rgba(${gv},${gv - 4},${gv - 12},${.55 + RT() * .4})`; } x.beginPath(); x.ellipse(RT() * 256, RT() * 256, 12 + RT() * 34, 8 + RT() * 22, RT() * 3, 0, 7); x.fill(); }
      for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(20,18,15,${RT() * .35})`; x.fillRect(RT() * 256, RT() * 256, 1 + RT() * 3, 1 + RT() * 6); } }
    const mtx = new THREE.CanvasTexture(mt); mtx.colorSpace = THREE.SRGBColorSpace; mtx.wrapS = mtx.wrapT = THREE.RepeatWrapping;
    /* echte Ziegelmauer (Poly Haven, CC0) statt der gemalten; unten und in Flecken bemoost, obere Kanten verwittert */
    const mauerEcht = mat => { mat.roughness = 1; const lade = (n, farbe, fn) => new THREE.TextureLoader().load('./tex/' + n + '.webp', t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; if (farbe) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = grobL ? 4 : 16; fn(t); mat.needsUpdate = true; });
      const mauerDa = t => { mat.map = t; mat.color.setRGB(1.2, 1.3, 1.32); mat.userData.echt.value = 1; mat.needsUpdate = true; }; if (grobL) ktxWarten().then(() => handyEnde() === '_g' ? lade('mauer_d_1k', true, mauerDa) : ktxBild('./tex/mauer_d_2k.ktx2').then(mauerDa)).catch(e => console.warn('Mauer', e)); else lade('mauer_d_2k', true, mauerDa); if (!grobL) lade('mauer_n_2k', false, t => { mat.normalMap = t; mat.normalScale.set(1.2, 1.2); });
      mat.userData.echt = { value: 0 }; mat.onBeforeCompile = sh => { sh.uniforms.uEcht = mat.userData.echt; sh.vertexShader = 'varying vec3 vMw;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMw = position;');
        sh.fragmentShader = 'varying vec3 vMw; uniform float uEcht;\nfloat mwH(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }\nfloat mwN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mwH(i), mwH(i + vec2(1, 0)), f.x), mix(mwH(i + vec2(0, 1)), mwH(i + vec2(1, 1)), f.x), f.y); }\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
 if (uEcht > .5) { vec2 q = vec2(vMw.x + vMw.z, vMw.y); float n = mwN(q * .55) * .6 + mwN(q * 2.3) * .3 + mwN(q * 9.0) * .1, l = dot(diffuseColor.rgb, vec3(.4, .5, .1)); float hoch = vMapUv.y * 2.4; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l) * vec3(1.15, 1.0, .9), .35);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l) * vec3(1.5, 1.42, 1.28), smoothstep(.5, .72, n) * .75); /* ausgeblichen, Putzreste */
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .62, .22) * l * 1.1, smoothstep(.42, .7, mwN(q * 1.3 + 7.0) * .7 + mwN(q * 7.0) * .3 - hoch * .1) * .8); /* Moos */
  diffuseColor.rgb *= .78 + .44 * mwN(q * .9 + 3.0); }`); }; };
    const teile = []; for (const m of mauerListe) { const bx = m.x1 - m.x0, bz = m.z1 - m.z0, g = new THREE.BoxGeometry(bx, m.h + .6, bz), uv = g.attributes.uv, p = g.attributes.position, nn = g.attributes.normal; for (let i = 0; i < uv.count; i++) { const quer = Math.abs(nn.getX(i)) > .5 ? p.getZ(i) : p.getX(i); uv.setXY(i, (quer + (m.x0 + m.z0)) / 2.4, Math.abs(nn.getY(i)) > .5 ? p.getZ(i) / 2.4 : p.getY(i) / 2.4); } g.translate((m.x0 + m.x1) / 2, hoehe((m.x0 + m.x1) / 2, (m.z0 + m.z1) / 2) + m.h / 2 - .3, (m.z0 + m.z1) / 2); teile.push({ g, m: new THREE.Matrix4() }); }
    const mg = verschmelze(teile.map(t => ({ g: t.g, m: t.m }))); const mauer = new THREE.Mesh(mg, new THREE[grobL ? 'MeshLambertMaterial' : 'MeshStandardMaterial']({ map: mtx })); mauerEcht(mauer.material); mauer.castShadow = true; mauer.receiveShadow = true; szene.add(mauer);
  }
  // ---- Kriechspuren in Schnee und Sand: flache, dunklere Mulden
  const grob = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
  /* überall eine flache, eingedrückte Spur wie im Schnee – nur viel weniger tief */ const DH = KT === 'winter' ? .42 : KT === 'steppe' ? .13 : .09, /* Gitter fein genug für eine 50 cm breite Furche */ DN = grob ? 176 : 320, DZ = grob ? .18 : .125, DR = DN * DZ / 2, deckeU = { value: new THREE.Vector2(DH, DR) };
  const SPR = K.R + 4, SPG = grob ? 2048 : Math.min(4096, renderer.capabilities.maxTextureSize); /* Handy rund 7 cm, PC 3,7 cm je Bildpunkt */ if (baueSzene.sf) baueSzene.sf.weg(); const spurFeld = baueSzene.sf = baueSpurfeld(renderer, SPR, SPG);
  const spurU = { value: spurFeld.tex }, /* Spuren heller: Sie sollen sich als platt gedrückte, leicht erdige Bahn abzeichnen, nicht als dunkles Band */ spurM = { value: new THREE.Vector3(1 / (2 * SPR), KT === 'winter' ? .7 : .5, KT === 'winter' ? 6.5 : 3.6) }, spurF = { value: KT === 'winter' ? new THREE.Color(.86, .91, 1.0) : KT === 'steppe' ? new THREE.Color(.88, .78, .62) : new THREE.Color(.84, .76, .64) };
  const driftU = { value: new THREE.Vector4(0, 0, 0, 0) }, driftF = { value: new THREE.Color(1, 1, 1) }, drift = (() => { const N = grob ? 800 : 2200, p = new Float32Array(N * 3), a = new Float32Array(N), RD = rng(77); for (let i = 0; i < N; i++) { p[i * 3] = RD() * 60 - 30; p[i * 3 + 1] = RD(); p[i * 3 + 2] = RD() * 60 - 30; a[i] = RD(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(a, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uZeit: zeitU, uD: driftU, uF: driftF },
      vertexShader: `attribute float aS; uniform float uZeit; uniform vec4 uD; varying float vA;
float hBoden(vec2 p){float n=1.1*sin(p.x*.045+1.3)*cos(p.y*.038-.4)+.5*sin(p.x*.1+p.y*.085)+.2*sin(p.x*.21-p.y*.17+2.)+.16*sin(p.x*.52+.7)*sin(p.y*.47+2.1)+.09*sin(p.x*.31-p.y*.74+1.);return n*smoothstep(5.,26.,length(p));}
void main(){ float sp = 7.0 + aS * 9.0; vec2 q = vec2(mod(position.x + uZeit * sp * .95 + 30.0, 60.0) - 30.0, mod(position.z + uZeit * sp * .3 + sin(uZeit * .7 + aS * 20.0) * 1.5 + 30.0, 60.0) - 30.0); vec2 w = q + uD.xy;
 vec3 p = vec3(w.x, hBoden(w) + uD.w + .04 + position.y * position.y * .8 + sin(uZeit * 4.0 + aS * 40.0) * .05, w.y); vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
 vA = uD.z * (1.0 - smoothstep(22.0, 30.0, length(q))) * (.35 + .65 * aS); gl_PointSize = min(90.0, (26.0 + aS * 46.0) * projectionMatrix[1][1] * 6.0 / max(.5, -mv.z)); }`,
      fragmentShader: 'uniform vec3 uF; varying float vA; void main(){ vec2 c = gl_PointCoord - .5; float a = vA * (1.0 - smoothstep(.0, .5, length(c * vec2(.55, 2.2)))) * .5; if (a < .004) discard; gl_FragColor = vec4(uF, a); }' })); // schmale, lang gezogene Schleier
    m.frustumCulled = false; m.renderOrder = 4; m.visible = false; szene.add(m); return m; })();
  // Regentropfen schlagen auf: kurze helle Ringe am Boden rund um die Blickstelle
  const spritzU = { value: new THREE.Vector4(0, 0, 0, 0) }, spritzer = (() => { const N = grob ? 500 : 1300, p = new Float32Array(N * 3), a = new Float32Array(N), RD = rng(78); for (let i = 0; i < N; i++) a[i] = RD();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(a, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uZeit: zeitU, uD: spritzU },
      vertexShader: `attribute float aS; uniform float uZeit; uniform vec4 uD; varying float vA;
float hBoden(vec2 p){float n=1.1*sin(p.x*.045+1.3)*cos(p.y*.038-.4)+.5*sin(p.x*.1+p.y*.085)+.2*sin(p.x*.21-p.y*.17+2.)+.16*sin(p.x*.52+.7)*sin(p.y*.47+2.1)+.09*sin(p.x*.31-p.y*.74+1.);return n*smoothstep(5.,26.,length(p));}
float hz(float n){return fract(sin(n*91.345)*47453.5453);}
void main(){ float tt = uZeit * 2.6 + aS * 9.0, zy = floor(tt), lb = fract(tt); vec2 q = vec2(hz(aS * 31.0 + zy * 1.7), hz(aS * 57.0 + zy * 2.3)) * 44.0 - 22.0; vec2 w = q + uD.xy;
 vec3 p = vec3(w.x, hBoden(w) + .05 + lb * .1, w.y); vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
 vA = uD.z * (1.0 - lb) * (1.0 - smoothstep(15.0, 22.0, length(q))); gl_PointSize = min(60.0, (5.0 + lb * 26.0) * projectionMatrix[1][1] * 6.0 / max(.5, -mv.z)); }`,
      fragmentShader: 'varying float vA; void main(){ vec2 c = (gl_PointCoord - .5) * vec2(1.0, 2.4); float l = length(c), a = vA * smoothstep(.2, .36, l) * (1.0 - smoothstep(.4, .5, l)) * .75; if (a < .004) discard; gl_FragColor = vec4(.86, .9, .95, a); }' }));
    m.frustumCulled = false; m.renderOrder = 4; m.visible = false; szene.add(m); return m; })();
  const driftV = new THREE.Vector3();
  function driftTick() { { const hoch = kamera.position.y - hoehe(kamera.position.x, kamera.position.z) > 30, sr = hoch ? 0 : { regen: .8, gewitter: 1 }[wetter] || 0; /* aus großer Höhe (Übersicht) sieht man keine Tropfenringe: gar nicht erst zeichnen */ spritzer.visible = sr > 0; if (sr) { kamera.getWorldDirection(driftV); let x = kamera.position.x, z = kamera.position.z; const hk = kamera.position.y - hoehe(x, z); if (hk > 3 && driftV.y < -.04) { const t = Math.min(120, hk / -driftV.y); x += driftV.x * t; z += driftV.z * t; } else { x += driftV.x * 9; z += driftV.z * 9; } spritzU.value.set(x, z, sr * (tagZeit === 'nacht' ? .5 : 1), 0); } }
    const st = { schneesturm: 1, schneefall: .4, sturm: .9 }[wetter] || (KT === 'winter' ? .14 : 0); drift.visible = st > 0; if (!st) return; driftF.value.setHex(KT === 'steppe' ? 0xd8c08a : 0xffffff); if (tagZeit === 'nacht') driftF.value.multiplyScalar(.55);
    kamera.getWorldDirection(driftV); let x = kamera.position.x, z = kamera.position.z; const hk = kamera.position.y - hoehe(x, z); if (hk > 3 && driftV.y < -.04) { const t = Math.min(120, hk / -driftV.y); x += driftV.x * t; z += driftV.z * t; } else { x += driftV.x * 12; z += driftV.z * 12; }
    driftU.value.set(x, z, st, decke && decke.position.x < 9e4 ? DH : 0); }
  function setzeNass(n) { if (Math.abs(n - nassU.value) < .02) return; nassU.value = n; spurM.value.z = (KT === 'winter' ? 6.5 : 3.6) * (1 + n * 1.2); }
  // Bodenshader: Spurkarte dunkelt ab und kippt die Normalen. Als Decke (feines Gitter) wird der Schnee/Sand zusätzlich wirklich eingedrückt, mit Wulst am Rand und Verwehungen.
  const wolkeU = wolkeGras, erdeU = { value: KT === 'winter' ? new THREE.Color(.34, .3, .22) : KT === 'steppe' ? new THREE.Color(.5, .4, .28) : new THREE.Color(.3, .25, .18) };
  const grasTon = { value: KT === 'winter' ? new THREE.Vector4(0, 0, 0, 0) : KT === 'steppe' ? new THREE.Vector4(.415, .375, .285, .6) : KT === 'ruinen' ? new THREE.Vector4(.18, .2, .115, .5) : new THREE.Vector4(.12, .135, .066, .5) }; // der Boden nimmt die Grasfarbe an, damit die Wiese auch weit hinten grün bleibt
  const nassU = { value: 0 }, zoneU = { value: new THREE.Vector2(0, .06) }, ZONEN_GLSL = [...K.GR, K.R].map((r, i) => 'zl = max(zl, 1.0 - smoothstep(.16, .42, abs(zr - ' + r.toFixed(1) + ')));' + (i < K.GR.length ? ' zi += step(' + r.toFixed(1) + ', zr);' : '')).join(' ');
  /* Handy: Das Bodenmuster rechnet je Bildpunkt rund 25-mal ein Rauschen aus. Dort kommt es aus einer kleinen, kachelbaren Textur (ein Zugriff statt vier Sinus) – das war der größte Posten je Bildpunkt. */
  const rauschU = { value: null }; { const N = 128, d = new Uint8Array(N * N * 4), RR = rng(4711); for (let i = 0; i < N * N; i++) { const v = Math.floor(RR() * 256); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; rauschU.value = t; }
  const RAUSCH_GLSL = 'uniform sampler2D uRausch;\nfloat srH(vec2 i){return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);}\nfloat srN(vec2 p){return texture2D(uRausch, p * 0.0078125).r;}\n', ART_GLSL = bodenArtGLSL(KT);
  function spurShader(mat, alsDecke = false) { mat.customProgramCacheKey = () => alsDecke ? 'decke' : 'spur'; mat.onBeforeCompile = sh => { sh.uniforms.uSpur = spurU; sh.uniforms.uSpurM = spurM; sh.uniforms.uSpurF = spurF; sh.uniforms.uDecke = deckeU; sh.uniforms.uDruck = druckU; sh.uniforms.uZeit = zeitU; sh.uniforms.uWolke = wolkeU; sh.uniforms.uErde = erdeU; sh.uniforms.uGrasTon = grasTon; sh.uniforms.uSekt = sektU; sh.uniforms.uSekt2 = sektU2; sh.uniforms.uZone = zoneU; sh.uniforms.uNass = nassU;
    sh.vertexShader = RAUSCH_GLSL + 'varying vec2 vSpurXZ;\nvarying float vKante;\nuniform sampler2D uSpur;\nuniform vec3 uSpurM;\nuniform vec2 uDecke;\nuniform float uNass;\nuniform vec3 uDruck[16];\n' + ART_GLSL + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSpurXZ = (modelMatrix * vec4(position, 1.0)).xz; vKante = 1.0;' + (alsDecke ? `
 { /* echte Verformung: Ecken sinken in die Spur und steigen am Wulst */ vec4 art = bodenArt(vSpurXZ); float h = spurHoehe(vSpurXZ, art, uNass), dr = 0.0; for (int i = 0; i < 16; i++) dr = max(dr, uDruck[i].z * (1.0 - smoothstep(.2, .62, distance(vSpurXZ, uDruck[i].xy)))); h = min(h, -dr * .85);
 float ma = max(abs(position.x), abs(position.z)), kh = 1.0 - smoothstep(uDecke.y * 0.72, uDecke.y * 0.9, ma); vKante = 1.0 - smoothstep(uDecke.y * 0.88, uDecke.y * 0.99, ma);
 float wehe = sin(vSpurXZ.x * 0.9 + sin(vSpurXZ.y * 0.6) * 1.7) * sin(vSpurXZ.y * 1.1 + 2.0) * 0.035 + sin(vSpurXZ.x * 3.1 + vSpurXZ.y * 2.3) * 0.01; transformed.y += 0.02 + kh * uDecke.x * (1.0 + h + wehe * 3.4 * (1.0 - smoothstep(0.0, .4, -h))); }` : ''));
    sh.uniforms.uRausch = rauschU; sh.fragmentShader = RAUSCH_GLSL + 'uniform sampler2D uSpur;\nuniform vec3 uSpurM;\nuniform vec3 uSpurF;\nuniform vec3 uErde;\nuniform vec4 uGrasTon;\nuniform vec3 uSekt;\nuniform vec2 uSekt2;\nuniform vec2 uZone;\nuniform float uNass;\nfloat gKreuz = 0.0;\nfloat gLinie = 0.0;\nuniform vec2 uDecke;\nuniform float uZeit;\nuniform float uWolke;\nvarying vec2 vSpurXZ;\nvarying float vKante;\n' + ART_GLSL + sh.fragmentShader
      .replace('#include <map_fragment>', 'float gFein = 1.0;\n#ifdef USE_MAP\n { vec4 ka = texture2D(map, vMapUv); gFein = clamp(dot(ka.rgb, vec3(.333)) / 0.1109, .3, 2.1); }\n { vec4 ka = texture2D(map, vMapUv), kb = texture2D(map, vMapUv * 0.23 + vec2(.31, .67)); diffuseColor *= mix(ka, kb, smoothstep(.3, .7, srN(vSpurXZ * .06)) * .8); }\n#endif\n { float mat = uNass * (.16 + .3 * srN(vSpurXZ * .35 + 5.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.27, .21, .15), mat); }\n { float f1 = srN(vSpurXZ * .017 + 3.0), f2 = srN(vSpurXZ * .045 + 9.0), f3 = srN(vSpurXZ * .13 + 21.0); diffuseColor.rgb *= (.84 + .3 * f1) * mix(vec3(1.1, 1.0, .86), vec3(.88, .98, 1.04), f2) * (1.0 - .22 * smoothstep(.62, .85, f3)) * (1.0 + .14 * smoothstep(.6, .9, srN(vSpurXZ * .31 + 40.0))); }\n vec2 suv = vSpurXZ * uSpurM.x + .5; vec4 spT = texture2D(uSpur, suv); float sd = spT.r, gH = 0.0, gHx = 0.0, gHz = 0.0; vec4 gArt = bodenArt(vSpurXZ); if (sd > .012) { float e = ' + (2 * SPR / SPG * 1.1).toFixed(4) + '; gH = spurForm(vSpurXZ, sd, spT.b, gArt, uNass); gHx = (spurHoehe(vSpurXZ + vec2(e, 0.0), gArt, uNass) - gH) / e; gHz = (spurHoehe(vSpurXZ + vec2(0.0, e), gArt, uNass) - gH) / e; }\n { float rr = length(vSpurXZ); diffuseColor.rgb = mix(diffuseColor.rgb, uGrasTon.rgb * mix(1.0, gFein, .85) * (.75 + .5 * srN(vSpurXZ * .8)) * (.85 + .3 * srN(vSpurXZ * .07 + 3.0)), uGrasTon.a * smoothstep(3.0, 5.5, rr) * (1.0 - smoothstep(' + (K.R + 4).toFixed(1) + ', ' + (K.R + 14).toFixed(1) + ', rr)) * (1.0 - smoothstep(.3, .8, sd))); }\n { /* Waldboden: Laub, Erde und Moos als Flecken und feines Korn, dazu deutlich heller – im Schatten der Baeume war er fast schwarz */ float b1 = srN(vSpurXZ * 1.9 + 11.0), b2 = srN(vSpurXZ * 6.5 + 3.0), b3 = srN(vSpurXZ * 19.0 + 7.0), b4 = srN(vSpurXZ * 47.0); vec3 basis = diffuseColor.rgb * ' + (KT === 'winter' ? '1.0' : '2.3') + '; basis = mix(basis, uErde * mix(1.0, gFein, .7) * (.9 + .9 * b2), smoothstep(.5, .78, b1 * .6 + b2 * .4) * ' + (KT === 'winter' ? '.0' : '.55') + '); basis *= .72 + .34 * b3 + .3 * b4 * b4; basis = mix(basis, basis * vec3(.82, 1.08, .7), smoothstep(.62, .85, srN(vSpurXZ * .9 + 31.0)) * .5); { /* Bodenarten sichtbar machen: braunes Laub, sattes Moos; insgesamt weniger bunt */ vec4 ba = gArt; float l = dot(basis, vec3(.3, .55, .15)); basis = mix(vec3(l), basis, ' + (KT === 'winter' ? '1.0' : KT === 'steppe' ? '.34' : '.66') + '); basis = mix(basis, l * vec3(1.42, 1.0, .66) * (.75 + .6 * b4), ba.z * .62); basis = mix(basis, l * vec3(.82, 1.14, .5), ba.y * .6); } diffuseColor.rgb = basis; }\n ' + (KT === 'winter' ? `{ float t = clamp(-gH, 0.0, 1.0); diffuseColor.rgb *= mix(vec3(1.0), vec3(.84, .9, 1.0), t * .8); diffuseColor.rgb *= 1.0 - .2 * clamp(length(vec2(gHx, gHz)) * .12, 0.0, 1.0); diffuseColor.rgb *= 1.0 + .06 * clamp(gH * 3.0, 0.0, 1.0); }` : `{ float t = clamp(-gH * 1.35, 0.0, 1.0), w = clamp(gH * 3.2, 0.0, 1.0), n3 = srN(vSpurXZ * 23.0), frisch = smoothstep(.25, .75, t); vec3 erde = uErde * mix(1.0, gFein, .8) * (.8 + .5 * n3) * (1.0 - .35 * uNass); /* Gras: platt und heller, darunter wenig Erde. Laub: zur Seite geschoben, Erde liegt frei, am Rand gehäuft. Moos: nur dunkler gedrückt. */\n float frei = frisch * dot(gArt, vec4(.95, .16, .9, .5)) * smoothstep(.05, .42, n3 + gArt.x * .4); diffuseColor.rgb = mix(diffuseColor.rgb, erde, frei); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.22, 1.16, .92), frisch * gArt.w * .6 * (1.0 - frei)); diffuseColor.rgb *= 1.0 - .2 * frisch * gArt.y; diffuseColor.rgb = mix(diffuseColor.rgb, erde * mix(vec3(1.12), vec3(1.3, 1.05, .8), gArt.z), w * dot(gArt, vec4(.7, .05, .75, .15))); /* Kontaktschatten: Sohle und steile Wände */ diffuseColor.rgb *= (1.0 - .42 * t) * (1.0 - .34 * clamp(length(vec2(gHx, gHz)) * .09, 0.0, 1.0)); }`) + '\n { float rs = length(vSpurXZ); float wa2 = atan(vSpurXZ.y, vSpurXZ.x), d1 = abs(atan(sin(wa2 - uSekt.x), cos(wa2 - uSekt.x))), d2 = abs(atan(sin(wa2 - uSekt.y), cos(wa2 - uSekt.y))), ins = max(max(step(d1, uSekt.z) * step(-50.0, uSekt.x), step(d2, uSekt.z) * step(-50.0, uSekt.y)), max(step(abs(atan(sin(wa2 - uSekt2.x), cos(wa2 - uSekt2.x))), uSekt.z) * step(-50.0, uSekt2.x), step(abs(atan(sin(wa2 - uSekt2.y), cos(wa2 - uSekt2.y))), uSekt.z) * step(-50.0, uSekt2.y))) * step(' + (K.INNEN - 1).toFixed(1) + ', rs) * step(rs, ' + (K.R + 1).toFixed(1) + '); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.85, .2, .13) * (.7 + .5 * srN(vSpurXZ * .6)), ins * .5); { vec2 kz = floor(vSpurXZ / 6.0); float kh1 = srH(kz), kh2 = srH(kz + 7.7), kw = (kh1 - .5) * .7; vec2 kq = fract(vSpurXZ / 6.0) - .5 - (vec2(kh1, kh2) - .5) * .28; kq = vec2(kq.x * cos(kw) - kq.y * sin(kw), kq.x * sin(kw) + kq.y * cos(kw)); float fr = srN(vSpurXZ * 2.3) * .6 + srN(vSpurXZ * 7.0) * .4, kx = min(abs(kq.x - kq.y), abs(kq.x + kq.y)) + (fr - .5) * .03, kreuz = (1.0 - smoothstep(.012, .034, kx)) * (1.0 - smoothstep(.15, .21, max(abs(kq.x), abs(kq.y)) + (fr - .5) * .08)) * smoothstep(.22, .45, fr + kh2 * .3); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.7, .04, .03), ins * kreuz * .85); gKreuz = ins * kreuz; } }\n { float zr = length(vSpurXZ), zl = 0.0, zi = 0.0; ' + ZONEN_GLSL + ' float drin = step(zr, ' + (K.R).toFixed(1) + ') * step(' + (K.INNEN).toFixed(1) + ', zr); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(1.0, .3, .18), vec3(.35, .85, .45), zi / ' + K.GR.length + '.0), uZone.y * drin); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, .84, .32), zl * uZone.x); gLinie = zl * uZone.x * drin; }\n { vec2 wp = vSpurXZ * .011 + vec2(uZeit * .004, uZeit * .0025); float wk = srN(wp) * .6 + srN(wp * 2.3 + 5.0) * .4; diffuseColor.rgb *= 1.0 - .3 * uWolke * smoothstep(.48, .68, wk); }\n diffuseColor.a *= vKante;')
      .replace('#include <opaque_fragment>', 'outgoingLight += vec3(.85, .06, .04) * gKreuz * .28 + vec3(1.0, .8, .3) * gLinie * .42;\n#include <opaque_fragment>')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec2 gk = vec2(gHx, gHz) * ' + (-DH * (KT === 'winter' ? 1.1 : grob ? 2.4 : 1.25)).toFixed(3) + ';' + (alsDecke ? '\n float wa = vSpurXZ.x * 0.9 + sin(vSpurXZ.y * 0.6) * 1.7, wb = vSpurXZ.y * 1.1 + 2.0, wc = cos(vSpurXZ.x * 3.1 + vSpurXZ.y * 2.3) * 0.01; gk -= uDecke.x * 3.4 * (1.0 - smoothstep(0.0, .5, -gH)) * vec2(cos(wa) * 0.9 * sin(wb) * 0.035 + wc * 3.1, (cos(wa) * cos(vSpurXZ.y * 0.6) * 1.02 * sin(wb) + sin(wa) * cos(wb) * 1.1) * 0.035 + wc * 2.3);' : '') + '\n normal = normalize(normal + (viewMatrix * vec4(gk.x, 0.0, gk.y, 0.0)).xyz); }'); }; mat.needsUpdate = true; return mat; }
  spurShader(boden.material);
  /* Geländefarbe als Karte: der Boden einmal von oben ohne Licht gezeichnet – mit demselben Shader, also genau den Farben und Flecken, die man sieht. Daraus nimmt der Ghillie seine Tarnung. */
  const gelRT = new THREE.WebGLRenderTarget(grob ? 1024 : 2048, grob ? 1024 : 2048, { depthBuffer: false, colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); if (baueSzene.gel) baueSzene.gel.dispose(); baueSzene.gel = gelRT; const gelaende = { tex: gelRT.texture, halb: SPR, fertig: false, detail: null };
  function gelaendeKarte() { try { const m = spurShader(new THREE.MeshBasicMaterial({ vertexColors: true, map: boden.material.map, fog: false, side: THREE.DoubleSide })), sz = new THREE.Scene(), n = new THREE.Mesh(boden.geometry, m), k = new THREE.OrthographicCamera(-SPR, SPR, -SPR, SPR, 1, 400); n.frustumCulled = false; sz.add(n); k.position.set(0, 200, 0); k.up.set(0, 0, 1); k.lookAt(0, 0, 0); k.updateMatrixWorld();
    /* Bild so legen, dass u = x/2R + .5 und v = z/2R + .5 gilt */ k.projectionMatrix.identity(); k.matrixWorldInverse.identity(); k.matrixWorldAutoUpdate = false; k.matrixWorldInverse.set(1 / SPR, 0, 0, 0, 0, 0, 1 / SPR, 0, 0, .002, 0, 0, 0, 0, 0, 1); k.updateMatrixWorld = () => { }; const sA = sektU.value.x, zA = zoneU.value.x, zB = zoneU.value.y; zoneU.value.set(0, 0); const r = renderer, alt = r.getRenderTarget(); r.setRenderTarget(gelRT); r.render(sz, k); r.setRenderTarget(alt); zoneU.value.set(zA, zB); void sA; m.dispose(); gelaende.detail = boden.material.map; gelaende.fertig = true; } catch (e) { console.warn('Geländekarte', e); } }
  let spurWarte = null;
  function spurMalen() { if (!spurWarte) return; const l = spurWarte; spurWarte = null; spurFeld.setze(l); }
  const deckeV = new THREE.Vector3(); let deckeX = 1e9, deckeZ = 1e9, deckeT = 0;
  function deckeNeu() { if (!DH) return; if (!decke) { const g = new THREE.PlaneGeometry(DR * 2, DR * 2, DN, DN); g.rotateX(-Math.PI / 2); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); decke = new THREE.Mesh(g, boden.material); decke.receiveShadow = true; decke.frustumCulled = false; decke.renderOrder = -1; szene.add(decke); }
    const m = boden.material.clone(); m.transparent = true; decke.material = spurShader(m, true); deckeX = 1e9; }
  function deckeTick(dt) { if (!decke || !decke.visible) return; deckeT -= dt; kamera.getWorldDirection(deckeV); let x = kamera.position.x, z = kamera.position.z; const hk = kamera.position.y - hoehe(x, z);
    if (hk > 6) { if (decke.position.x < 9e4) { decke.position.set(1e5, 0, 1e5); decke.updateMatrixWorld(); deckeX = 1e9; halmDecke.value.z = 0; } return; } // vom Turm und aus der Übersicht keine wandernde Schneedecke: sonst hebt und senkt sich der Boden beim Umsehen
    halmDecke.value.z = DH; x += deckeV.x * DR * .3; z += deckeV.z * DR * .3;
    { const r = Math.hypot(x, z), mx = K.R + 12; if (r > mx) { x *= mx / r; z *= mx / r; } }
    const S = DZ * (grob ? 16 : 24), sx = Math.round(x / S) * S, sz = Math.round(z / S) * S; const voll = deckeNeuFaerben || deckeX > 1e8, altX = deckeX, altZ = deckeZ; if (deckeNeuFaerben) { deckeNeuFaerben = false; deckeX = 1e9; } if ((sx === deckeX && sz === deckeZ) || (deckeT > 0 && deckeX < 1e8)) return; deckeX = sx; deckeZ = sz; deckeT = .3; decke.position.set(sx, 0, sz); decke.updateMatrixWorld();
    const g = decke.geometry, p = g.attributes.position.array, c = g.attributes.color.array, u = g.attributes.uv.array, nn = g.attributes.normal.array, W = DN + 1;
    const gx = voll ? 1e6 : Math.round((sx - altX) / DZ), gz = voll ? 1e6 : Math.round((sz - altZ) / DZ), da = (v, d) => v + d >= 0 && v + d < W, neuZ = gz >= 0 ? 1 : -1, neuX = gx >= 0 ? 1 : -1;
    for (let z0 = 0; z0 < W; z0++) { const zz = neuZ > 0 ? z0 : W - 1 - z0; for (let x0 = 0; x0 < W; x0++) { const xx = neuX > 0 ? x0 : W - 1 - x0, a = zz * W + xx, i = a * 3, q = a * 2;
      if (da(xx, gx) && da(zz, gz)) { const b = (zz + gz) * W + xx + gx, k = b * 3; p[i + 1] = p[k + 1]; c[i] = c[k]; c[i + 1] = c[k + 1]; c[i + 2] = c[k + 2]; nn[i] = nn[k]; nn[i + 1] = nn[k + 1]; nn[i + 2] = nn[k + 2]; u[q] = u[b * 2]; u[q + 1] = u[b * 2 + 1]; continue; }
      const wx = p[i] + sx, wz = p[i + 2] + sz, h = hoehe(wx, wz), ax = (hoehe(wx + DZ, wz) - h) / DZ, az = (hoehe(wx, wz + DZ) - h) / DZ, l = 1 / Math.hypot(ax, 1, az); p[i + 1] = h; nn[i] = -ax * l; nn[i + 1] = l; nn[i + 2] = -az * l; u[q] = wx / 7; u[q + 1] = wz / 7; bodenFarbe(wx, wz);
      if (sekA != null || sekB != null) { const rw = Math.hypot(wx, wz); if (rw > K.INNEN - 1 && rw < K.R + 1 && ((sekA != null && imSektor(wx, wz, sekA)) || (sekB != null && imSektor(wx, wz, sekB)))) farbe.lerp(c3, .75); } c[i] = farbe.r; c[i + 1] = farbe.g; c[i + 2] = farbe.b; } }
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = g.attributes.uv.needsUpdate = g.attributes.normal.needsUpdate = true; }
  deckeNeu();

  // ---- Halmteppich: dichte einzelne Grashalme rund um den Blickpunkt. Jede Zelle hat einen festen Büschel aus sechs verschieden hohen Halmen; die Lage kommt aus der Weltzelle, darum poppt nichts beim Bewegen
  // Zwei Schichten: fein und dicht rund um den Blickpunkt, dahinter grobe breite Büschel bis weit hinaus, damit das Gras in der Ferne nicht verschwindet
  let halmFein = null; const halmSchichten = [], halmLoch = { value: new THREE.Vector3(0, 0, 0) }, halmListe = []; let halmKacheln = 0, halmAnzahl = 0;
  function halmSchicht(hn, hz, halme, breit, streu, innen, fest) { const hr = hn * hz / 2, hu = { value: new THREE.Vector3(0, 0, hr) }; halmSchichten.push({ hu, hz, hr, fest });
  { const RH = rng(909 + hn), pos = [], aT = [], aF = [], idx = []; let v0 = 0;
    for (let b = 0; b < halme; b++) { const fz = RH(); const wa = RH() * 6.283, ra = b === 0 ? 0 : (.04 + RH() * .2) * streu, bx = Math.cos(wa) * ra, bz = Math.sin(wa) * ra, hf = b < 2 ? 1.05 + RH() * .25 : .5 + RH() * .6, br = (.0065 + RH() * .006) * breit, qa = RH() * 6.283, qx = Math.cos(qa), qz = Math.sin(qa), neig = .08 + RH() * .3, nx = Math.cos(wa + 1.3) * neig, nz = Math.sin(wa + 1.3) * neig;
      for (let k = 0; k < 3; k++) { const t = k / 2, w = br * (k === 0 ? 1 : .72), cx = bx + nx * t * t * hf, cz = bz + nz * t * t * hf, y = t * hf; if (k < 2) { pos.push(cx - qx * w, y, cz - qz * w, cx + qx * w, y, cz + qz * w); aT.push(t, t); aF.push(fz, fz); } else { pos.push(cx, y, cz); aT.push(1); aF.push(fz); } }
      if (fest && grob) idx.push(v0, v0 + 1, v0 + 4); /* Handy, ferne Decke: ab 15 m ist ein Halm ein, zwei Bildpunkte breit – ein Dreieck statt drei */ else idx.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2, v0 + 2, v0 + 3, v0 + 4); v0 += 5; } // feine, dünne Halme wie in Emberfolk
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1)); g.setAttribute('aF', new THREE.Float32BufferAttribute(aF, 1)); { const n = new Float32Array(pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); } g.setIndex(idx);
    if (!fest) { const ze = new Float32Array(hn * hn * 2); for (let i = 0; i < hn * hn; i++) { ze[i * 2] = (i % hn) - hn / 2; ze[i * 2 + 1] = Math.floor(i / hn) - hn / 2; } const az = new THREE.InstancedBufferAttribute(new Float32Array(ze), 2); az.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aZelle', az); { const l = []; for (let i = 0; i < hn * hn; i++) if (Math.hypot(ze[i * 2], ze[i * 2 + 1]) * hz < hr * .98) l.push(ze[i * 2], ze[i * 2 + 1]); halmFein = { g, az, ze: new Float32Array(l), hz, key: '' }; } g.instanceCount = hn * hn; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); }
    const farben = { wald: [[.036, .043, .022], [.118, .136, .07]], steppe: [[.28, .24, .14], [.62, .55, .38]], winter: [[.6, .56, .42], [.9, .86, .72]], ruinen: [[.045, .053, .03], [.15, .165, .095]] }[KT] || [[.036, .043, .022], [.12, .138, .072]]; /* Gras dunkler und grüner: Es war gelb-hell neben den dunklen Büschen und Bäumen */
    const kf = KT === 'steppe' ? 1.35 : KT === 'winter' || KT === 'ruinen' ? .8 : 1, n3 = K.GR.length, dichte = KT === 'winter' ? .2 : KT === 'ruinen' ? .7 : 1;
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); const bR = basisR(); mat.customProgramCacheKey = () => 'halm' + hn + KT + (bR ? 'b' : '') + K.R;
    mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uZeit: zeitU, uWind: windU, uDruck: druckU, uSpur: spurU, uSpurM: spurM, uHalm: hu, uZone: zoneU, uLoch: halmLoch, uHalmD: halmDecke, uWolke: wolkeGras, uSekt: sektU, uSekt2: sektU2 });
      sh.vertexShader = `attribute vec2 aZelle; attribute float aT, aF; uniform float uZeit, uWind; uniform vec3 uDruck[16]; uniform sampler2D uSpur; uniform vec3 uSpurM, uHalm, uSekt, uLoch; uniform vec2 uZone, uSekt2; uniform vec4 uHalmD; varying vec3 vHalm; varying vec2 vHalmXZ;
float hH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float hN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hH(i),hH(i+vec2(1,0)),f.x),mix(hH(i+vec2(0,1)),hH(i+vec2(1,1)),f.x),f.y);}
float hBoden(vec2 p){float n=1.1*sin(p.x*.045+1.3)*cos(p.y*.038-.4)+.5*sin(p.x*.1+p.y*.085)+.2*sin(p.x*.21-p.y*.17+2.)+.16*sin(p.x*.52+.7)*sin(p.y*.47+2.1)+.09*sin(p.x*.31-p.y*.74+1.);return n*smoothstep(5.,26.,length(p));}
float kahlF(vec2 p){float ka=.5+.5*sin(p.x*.047+2.3+1.7*sin(p.y*.031))*cos(p.y*.053-1.1+1.3*sin(p.x*.027));ka=ka*.75+.25*(.5+.5*sin(p.x*.13+p.y*.11+.6));return smoothstep(.26,.4,ka)*mix(.6,1.,smoothstep(.4,.62,ka));}
float hGras(vec2 p){float r=length(p),n=.5+.5*sin(p.x*.23+sin(p.y*.13)*2.)*cos(p.y*.19+sin(p.x*.09)*2.);float ba=r<${K.GR[n3 - 1].toFixed(1)}?.7:r<${K.GR[n3 - 2].toFixed(1)}?.6:.52;float fl=sin(p.x*.071+1.7)*sin(p.y*.063-.9)+.5*sin(p.x*.031+p.y*.027);return ba*(.6+.7*n)*${kf.toFixed(2)}*(1.+.85*smoothstep(.55,1.,fl))*kahlF(p);}
` + sh.vertexShader.replace('#include <begin_vertex>', `vec2 zelle = aZelle + uHalm.xy; float h1 = hH(zelle), h2 = hH(zelle + 17.3), h3 = hH(zelle + 41.7); vec2 wp = (zelle + vec2(h1, h2)) * ${hz.toFixed(3)};
 float rr = length(wp), gh = hGras(wp) * 1.65 * (.5 + .95 * h3) * (.75 + .5 * hN(wp * .35)); gh *= smoothstep(3.0, 5.0, rr) * (1.0 - smoothstep(${(K.R + 4).toFixed(1)}, ${(K.R + 12).toFixed(1)}, rr)) * step(h2, ${dichte.toFixed(2)} + .5 * hN(wp * .12 + 7.0) * ${(dichte < 1 ? 1 : 0).toFixed(1)});
 ${fest ? `{ float dm = distance(wp, uLoch.xy); gh *= mix(1.0, smoothstep(${(innen * .8).toFixed(1)}, ${(innen * 1.02 + .01).toFixed(1)}, dm), uLoch.z); }` : `{ float dm = distance(zelle, uHalm.xy) * ${hz.toFixed(3)}; gh *= 1.0 - smoothstep(uHalm.z * .74, uHalm.z * .97, dm); }`}
 ${bR ? `{ /* Flugplatz: kein Gras auf Bahn, Vorfeld und Wegen, nur am Rand */ float bv = wp.x * ${Math.cos(FERN_W).toFixed(5)} + wp.y * ${Math.sin(FERN_W).toFixed(5)}, bu = -wp.x * ${Math.sin(FERN_W).toFixed(5)} + wp.y * ${Math.cos(FERN_W).toFixed(5)}; if (rr < ${bR.toFixed(1)} && !(bv > 39.0 || (bv < -49.0 && abs(bu) > 5.0) || abs(bu) > 70.0)) gh = 0.0; }` : ''}
 float kd = distance(vec3(wp.x, 0.0, wp.y), cameraPosition);
 vec4 sp4 = texture2D(uSpur, wp * uSpurM.x + .5); float sd = max(sp4.r, sp4.g), platt = smoothstep(.16, .62, sd + (h2 - .5) * .2), feld = platt; vec2 weg = vec2(0.0), lauf = vec2(cos((sp4.a - .5) * 6.2832), sin((sp4.a - .5) * 6.2832));
 if (kd < 60.0 && gh > .01) for (int i = 0; i < 16; i++) { vec2 dd = wp - uDruck[i].xy; float dl = length(dd), f = uDruck[i].z * (1.0 - smoothstep(.5, 1.7, dl)); platt = max(platt, f); weg += f * dd / max(dl, .05); }
 float wa = h1 * 6.283, co = cos(wa), si = sin(wa); vec3 q = position; q.xz = vec2(q.x * co - q.z * si, q.x * si + q.z * co) * (.7 + gh * .8)${fest ? ' * mix(.42, 1.0, smoothstep(10.0, 42.0, kd)) * mix(1.0, 1.9, smoothstep(55.0, 150.0, kd))' : ''}; float biege = 1.0 - (1.0 - platt) * (1.0 - platt), stehen = mix(1.0, mix(.1, .24, h3), biege); q.y *= gh * stehen;
 float bw = aT * aT * gh; q.x += (sin(uZeit * 1.6 + wp.x * .6 + wp.y * .4) * .11 + sin(uZeit * 4.3 + h1 * 30.) * .03) * uWind * bw + weg.x * aT * .22 + (feld * (lauf.x * .8 + (h1 - .5) * .7) + (platt - feld) * (h1 - .5) * .5) * aT * gh * sqrt(max(0.0, 1.0 - stehen * stehen)); q.z += (cos(uZeit * 1.3 + wp.y * .5 + wp.x * .2) * .08 + cos(uZeit * 3.7 + h2 * 30.) * .03) * uWind * bw + weg.y * aT * .22 + (feld * (lauf.y * .8 + (h2 - .5) * .7) + (platt - feld) * (h2 - .5) * .5) * aT * gh * sqrt(max(0.0, 1.0 - stehen * stehen));
 float gy = hBoden(wp);
 if (uHalmD.z > 0.0) { vec2 dl2 = abs(wp - uHalmD.xy); float kh = 1.0 - smoothstep(uHalmD.w * 0.72, uHalmD.w * 0.9, max(dl2.x, dl2.y)), tief = smoothstep(.34, .7, sp4.r) * .6; float wehe = sin(wp.x * 0.9 + sin(wp.y * 0.6) * 1.7) * sin(wp.y * 1.1 + 2.0) * 0.035 + sin(wp.x * 3.1 + wp.y * 2.3) * 0.01; gy += 0.02 + kh * (uHalmD.z * (1.0 - tief * 0.95) + wehe * uHalmD.z * 3.4 * (1.0 - tief)) - .04; }
 vec3 transformed = vec3(wp.x + q.x, gy + q.y - .02, wp.y + q.z);
 { float fl = hN(wp * .09 + 3.0), gelb = smoothstep(.55, .85, hN(wp * .21 + 11.0)); vec3 wu = vec3(${farben[0].join(',')}), sp = vec3(${farben[1].join(',')}); sp = mix(sp, sp * vec3(1.3, 1.05, .72), gelb * .4); sp = mix(sp, sp * vec3(.82, 1.0, .8), smoothstep(.6, .9, hN(wp * .16 + 31.0)) * .4); vHalm = mix(wu, sp, pow(aT, .8)) * (.78 + .44 * h3) * (.85 + .3 * fl) * mix(vec3(.9, 1.02, .86), vec3(1.14, 1.0, .84), aF) * (.84 + .32 * fract(aF * 7.13)); ${KT === 'winter' ? 'vHalm = mix(vHalm, vec3(1.5, 1.52, 1.58), smoothstep(.5, .95, aT + (h1 - .5) * .35) * .85);' : ''} { float wa2 = atan(wp.y, wp.x), d1 = abs(atan(sin(wa2 - uSekt.x), cos(wa2 - uSekt.x))), d2 = abs(atan(sin(wa2 - uSekt.y), cos(wa2 - uSekt.y))), ins = max(max(step(d1, uSekt.z) * step(-50.0, uSekt.x), step(d2, uSekt.z) * step(-50.0, uSekt.y)), max(step(abs(atan(sin(wa2 - uSekt2.x), cos(wa2 - uSekt2.x))), uSekt.z) * step(-50.0, uSekt2.x), step(abs(atan(sin(wa2 - uSekt2.y), cos(wa2 - uSekt2.y))), uSekt.z) * step(-50.0, uSekt2.y))) * step(${(K.INNEN - 1).toFixed(1)}, rr) * step(rr, ${(K.R + 1).toFixed(1)}); vHalm = mix(vHalm, vec3(1.25, .2, .12) * (.45 + .7 * aT), ins * .66); { vec2 kz = floor(wp / 6.0); float kh1 = hH(kz), kh2 = hH(kz + 7.7), kw = (kh1 - .5) * .7; vec2 kq = fract(wp / 6.0) - .5 - (vec2(kh1, kh2) - .5) * .28; kq = vec2(kq.x * cos(kw) - kq.y * sin(kw), kq.x * sin(kw) + kq.y * cos(kw)); float kx = min(abs(kq.x - kq.y), abs(kq.x + kq.y)), kreuz = (1.0 - smoothstep(.012, .034, kx)) * step(max(abs(kq.x), abs(kq.y)), .18) * step(.3, kh2 + h3 * .4); vHalm = mix(vHalm, vec3(.8, .04, .03), ins * kreuz * .85); } { float zr = rr, zl = 0.0, zi = 0.0; ${ZONEN_GLSL} float drin = step(zr, ${K.R.toFixed(1)}) * step(${K.INNEN.toFixed(1)}, zr); vHalm = mix(vHalm, mix(vec3(1.0, .3, .18), vec3(.35, .85, .45), zi / ${K.GR.length}.0) * .7, uZone.y * drin); vHalm = mix(vHalm, vec3(1.0, .84, .32) * .8, zl * uZone.x * .8); } } vHalm *= 1.0 - .22 * platt * (1.0 - aT); vHalmXZ = wp; }`);
      sh.fragmentShader = 'uniform float uZeit, uWolke; varying vec3 vHalm; varying vec2 vHalmXZ;\nfloat hH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat hN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hH(i),hH(i+vec2(1,0)),f.x),mix(hH(i+vec2(0,1)),hH(i+vec2(1,1)),f.x),f.y);}\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vHalm * ' + (grob && KT !== 'winter' && KT !== 'steppe' ? 'vec3(.56, .6, .44)' : '.58') + '; { vec2 wp = vHalmXZ * .011 + vec2(uZeit * .004, uZeit * .0025); float wk = hN(wp) * .6 + hN(wp * 2.3 + 5.0) * .4; diffuseColor.rgb *= 1.0 - .3 * uWolke * smoothstep(.48, .68, wk); }').replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; // Halme von beiden Seiten gleich beleuchtet
    if (!fest) { const halmNetz = new THREE.Mesh(g, mat); halmNetz.frustumCulled = false; halmNetz.receiveShadow = true; szene.add(halmNetz); halmFein.netz = halmNetz; halmNetz.userData.halm = 1; }
    else { // feste Grasdecke über die ganze Karte: in Kacheln geteilt, damit nur gezeichnet wird, was im Bild liegt. Sie hängt nicht an der Blickrichtung, das Gras sieht also überall und immer gleich aus
      const RA = K.R + 12, KA = Math.max(8, Math.round(30 / hz)), NK = Math.ceil(RA / (KA * hz));
      for (let ti = -NK; ti < NK; ti++) for (let tj = -NK; tj < NK; tj++) { const ze = [];
        for (let a = 0; a < KA; a++) for (let b = 0; b < KA; b++) { const ci = ti * KA + a, cj = tj * KA + b, r = Math.hypot((ci + .5) * hz, (cj + .5) * hz); if (r < RA && r > 2.5) ze.push(ci, cj); }
        if (!ze.length) continue; { /* Büschel mischen: dann lässt sich die Decke gleichmäßig ausdünnen, indem man nur den vorderen Teil zeichnet */ const RM = rng(ti * 131 + tj * 17 + 5); for (let q = ze.length / 2 - 1; q > 0; q--) { const w = Math.floor(RM() * (q + 1)), a0 = ze[q * 2], a1 = ze[q * 2 + 1]; ze[q * 2] = ze[w * 2]; ze[q * 2 + 1] = ze[w * 2 + 1]; ze[w * 2] = a0; ze[w * 2 + 1] = a1; } } const gk = new THREE.InstancedBufferGeometry(); for (const n of ['position', 'aT', 'aF', 'normal']) gk.setAttribute(n, g.attributes[n]); gk.setIndex(g.index); gk.setAttribute('aZelle', new THREE.InstancedBufferAttribute(new Float32Array(ze), 2)); gk.instanceCount = ze.length / 2;
        const mx = (ti + .5) * KA * hz, mz = (tj + .5) * KA * hz; gk.boundingSphere = new THREE.Sphere(new THREE.Vector3(mx, hoehe(mx, mz) + 1, mz), KA * hz * .72 + 4);
        const netz = new THREE.Mesh(gk, mat); netz.receiveShadow = true; netz.matrixAutoUpdate = false; netz.userData.halm = 1; szene.add(netz); halmListe.push([netz, mx, mz, KA * hz * .72 + 4]); halmKacheln++; halmAnzahl += ze.length / 2; } } } }
  grasM.visible = false; // die alten Kreuzbüschel sind durch die Halmschichten ersetzt
  const HR = grob ? 18 : 20, halmDecke = { value: new THREE.Vector4(0, 0, DH, DR) };
  if (grob) { halmSchicht(70, .52, 9, .92, 1.25, 0); halmSchicht(0, 1.3, 5, 3.4, 3.6, 15, true); } else { halmSchicht(124, .32, 12, 1, 1, 0); halmSchicht(0, .9, 8, 1.9, 2.7, 16.5, true); }
  const halmV = new THREE.Vector3();
  let halmFx = null, halmFz = 0; function halmFokus(x, z) { halmFx = x; halmFz = z; }
  function halmTick() { kamera.getWorldDirection(halmV); let x = kamera.position.x, z = kamera.position.z; const hk = kamera.position.y - hoehe(x, z), f = halmSchichten[0];
    // Die feinen Halme gibt es nur dicht um einen Spieler am Boden. Vom Turm und aus der Übersicht zeigt allein die feste Grasdecke das Gras, damit beim Umsehen nichts auftaucht oder verschwindet
    /* Wer seine eigene Figur von oben ansieht, behält das Gras um sie herum: Mitte ist dann die Figur, nicht die Kamera */
    if (halmFx != null && hk < 40) { x = halmFx + halmV.x * HR * .12; z = halmFz + halmV.z * HR * .12; f.hu.value.x = Math.round(x / f.hz); f.hu.value.y = Math.round(z / f.hz); f.hu.value.z = f.hr; halmLoch.value.set(f.hu.value.x * f.hz, f.hu.value.y * f.hz, 1); }
    else if (hk > 8.9) { f.hu.value.set(1e5, 1e5, 1); halmLoch.value.z = 0; }
    else { x += halmV.x * HR * .3; z += halmV.z * HR * .3; f.hu.value.x = Math.round(x / f.hz); f.hu.value.y = Math.round(z / f.hz); f.hu.value.z = f.hr; halmLoch.value.set(f.hu.value.x * f.hz, f.hu.value.y * f.hz, 1); }
    if (halmFein && f.hu.value.x < 9e4) { /* Nur die Büschel zeichnen, die im Blickfeld liegen: Der Rest (hinter und neben der Kamera) lief bisher bei jedem Bild durch den Halm-Shader */
      const H = halmFein, hl = Math.hypot(halmV.x, halmV.z), sp = Math.max(0, -halmV.y), tv = Math.tan(kamera.fov * Math.PI / 360) / (kamera.zoom || 1), fh = hl - tv * sp, alle = fh < .12 || !!window.__halmAlles, halb = alle ? 9 : Math.atan(tv * kamera.aspect / fh) + .16, wi = Math.atan2(halmV.x, halmV.z), key = f.hu.value.x + ',' + f.hu.value.y + ',' + (alle ? 'a' : Math.round(wi / .07) + ',' + Math.round(halb / .05)) + ',' + Math.round(kamera.position.x * 1.5) + ',' + Math.round(kamera.position.z * 1.5);
      if (key !== H.key) { H.key = key; const A = H.az.array, q = H.ze, ox = f.hu.value.x * H.hz - kamera.position.x, oz = f.hu.value.y * H.hz - kamera.position.z, nx = hl > .001 ? halmV.x / hl : 0, nz = hl > .001 ? halmV.z / hl : 1, ch = Math.cos(Math.min(3.1, halb)); let n = 0; for (let i = 0; i < q.length; i += 2) { const dx = ox + q[i] * H.hz, dz = oz + q[i + 1] * H.hz, d = Math.sqrt(dx * dx + dz * dz); if (alle || d < 2.5 || dx * nx + dz * nz > d * ch) { A[n++] = q[i]; A[n++] = q[i + 1]; } } H.g.instanceCount = n / 2; H.az.clearUpdateRanges(); H.az.addUpdateRange(0, n); H.az.needsUpdate = true; } }
    if (halmFein) halmFein.netz.visible = f.hu.value.x < 9e4;
    { const fw = Math.min(szene.fog.far, grob ? 110 : 420), kx = kamera.position.x, kz = kamera.position.z; const duenn = grob && hk > 30 ? 0 : 1, /* Handy, Übersicht aus großer Höhe: die Graskacheln ganz weglassen (hunderte Zeichenaufrufe); der Boden trägt die Grasfarbe */ e1 = grob ? 32 : 70, e2 = grob ? 65 : 150; /* ferne Kacheln zeigen weniger Büschel: dort sieht man die einzelnen ohnehin nicht, sie kosten aber Millionen Dreiecke */ for (const [n, tx, tz, tr] of halmListe) { const hd = Math.hypot(tx - kx, tz - kz) - tr; n.visible = hd < fw && duenn > 0; if (n.visible) { const g = n.geometry, n0 = g.userData.n0 || (g.userData.n0 = g.instanceCount), ziel = Math.max(1, Math.round(n0 * duenn * (hd < e1 ? 1 : hd < e2 ? .4 : .15))); if (grob && hd > e1 && n0 < 12) { n.visible = false; continue; } /* Handy: ferne Kacheln mit nur einer Handvoll Büscheln lohnen keinen eigenen Zeichenaufruf */ if (g.instanceCount !== ziel) g.instanceCount = ziel; } } } // Kacheln, die ganz im Dunst liegen, gar nicht erst zeichnen
    if (decke) decke.visible = hk < 30; /* die eingedrückte Spurenschicht liegt nur um den Spieler: aus der Übersicht unsichtbar */
    if (decke) { halmDecke.value.x = decke.position.x; halmDecke.value.y = decke.position.z; }
  }
  // ---- leichter Bodennebel: weiche, flache Schwaden knapp über dem Boden
  const schwadenTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const schwadenMat = new THREE.MeshBasicMaterial({ map: schwadenTex, color: 0xe8eef2, transparent: true, opacity: .11, depthWrite: false, side: THREE.DoubleSide }), NSW = 170, schwaden = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), schwadenMat, NSW), schwadenGr = new THREE.Group();
  { const RS = rng(91); for (let i = 0; i < NSW; i++) { const r = Math.sqrt(RS()) * (K.R + 30), a = RS() * 6.2832, x = r * Math.cos(a), z = r * Math.sin(a), g = 9 + RS() * 12; dummy.position.set(x, hoehe(x, z) + .45 + RS() * .5, z); dummy.rotation.set(-Math.PI / 2, 0, RS() * 6); dummy.scale.set(g, g * (.6 + RS() * .5), 1); dummy.updateMatrix(); schwaden.setMatrixAt(i, dummy.matrix); } }
  schwaden.frustumCulled = false; schwaden.renderOrder = 3; schwadenGr.add(schwaden); szene.add(schwadenGr);
  // ---- Wetter: Regen, Schnee, Nebel, Gewitter, Sturm
  const NT = 4200, BOX = 46, regenPos = new Float32Array(NT * 6), schneePos = new Float32Array(NT * 3), RW2 = rng(55);
  for (let i = 0; i < NT; i++) { const x = (RW2() - .5) * BOX, y = RW2() * 24, z = (RW2() - .5) * BOX; regenPos.set([x, y, z, x + .03, y - .6, z], i * 6); schneePos.set([x, y, z], i * 3); }
  const regenGeo = new THREE.BufferGeometry(); regenGeo.setAttribute('position', new THREE.BufferAttribute(regenPos, 3));
  const schneeGeo = new THREE.BufferGeometry(); schneeGeo.setAttribute('position', new THREE.BufferAttribute(schneePos, 3));
  const regen = new THREE.LineSegments(regenGeo, new THREE.LineBasicMaterial({ color: 0xb6c8d8, transparent: true, opacity: .38, depthWrite: false })), flockenBild = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), v = g.createRadialGradient(16, 16, 0, 16, 16, 16); v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(.45, 'rgba(255,255,255,.85)'); v.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = v; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })(), flocken = new THREE.Points(schneeGeo, new THREE.PointsMaterial({ color: 0xffffff, size: .16, map: flockenBild, transparent: true, opacity: .92, depthWrite: false })); // runde, weiche Flocken statt Vierecke
  regen.frustumCulled = flocken.frustumCulled = false; regen.visible = flocken.visible = false; regen.renderOrder = flocken.renderOrder = 6; szene.add(regen, flocken);
  let tagZeit = 'tag'; const sonneFarbe0 = sonne.color.clone(), hemiFarbe0 = hemi.color.clone();
  let wetter = 'klar', wf = null, blitzT = 5, blitz = 0, windX = 0, fall = 0, himmelF = 1, hemiZiel = hemi.intensity, donnerFn = null; const hemi0 = hemi.intensity, sonne0 = sonne.intensity, basisDunst = new THREE.Color(), wetterDunst = new THREE.Color();
  // Wolkendecke: eine zweite Himmelskugel legt sich bei schlechtem Wetter grau über das blaue Panorama
  const truebung = new THREE.Mesh(new THREE.SphereGeometry(820, 20, 10), new THREE.MeshBasicMaterial({ color: 0x8f9aa2, transparent: true, opacity: 0, side: THREE.BackSide, fog: false, depthWrite: false })); truebung.renderOrder = -9; truebung.frustumCulled = false; truebung.visible = false; szene.add(truebung);
  function setzeWetter(w, beiDonner) {
    donnerFn = beiDonner || donnerFn; if (w === wetter && !setzeWetter.neu) return; setzeWetter.neu = false; if (wetter === 'klar' && tagZeit === 'tag') basisDunst.copy(szene.fog.color); wetter = w;
    regen.visible = w === 'regen' || w === 'gewitter'; flocken.visible = w === 'schneefall' || w === 'schneesturm';
    const leicht = KT === 'winter' && !flocken.visible && !regen.visible; if (leicht) flocken.visible = true; flocken.geometry.setDrawRange(0, leicht ? Math.floor(flocken.geometry.attributes.position.count * (w === 'klar' ? .12 : .3)) : Infinity); // im Winter rieselt immer etwas Schnee
    { const decke = { nebel: 1, regen: .88, gewitter: .94, schneefall: .86, schneesturm: 1, sturm: .88 }[w] || (KT === 'winter' ? .45 : .26), nachtF = tagZeit === 'nacht' ? .16 : tagZeit === 'daemmerung' ? .6 : 1; truebung.visible = decke > 0; truebung.material.opacity = decke; truebung.material.color.setHex({ nebel: KT === 'winter' ? 0xdfe5ea : 0xb9c2c6, regen: 0x7c858c, gewitter: 0x4a5058, schneefall: 0xcdd4da, schneesturm: 0xe6ebf0, sturm: KT === 'steppe' ? 0xb89a6a : 0x8a8f90 }[w] || 0xd4dbe0).multiplyScalar(nachtF); wolkeU.value = w === 'klar' && tagZeit !== 'nacht' ? (KT === 'winter' ? .6 : 1) : 0; }
    { const g0 = K.GR[0], g2 = K.GR[K.GR.length - 2]; wf = { nebel: [2, g2 * 1.8], regen: [30, Math.max(240, g0 * 2.4)], gewitter: [24, Math.max(175, g0 * 2)], schneefall: [34, Math.max(230, g0 * 2.3)], schneesturm: [2, g2 * 1.75], sturm: [14, Math.max(140, g0 * 1.7)] }[w]; } // bei dichtem Nebel und Schneesturm sieht man die zweite Zone am Turm noch etwa halb klar, dahinter verschwindet alles; bei den anderen Wettern reicht die Sicht bis zur Startzone
    wf = wf || (KT === 'winter' ? [18, Math.max(190, K.R * 2.1)] : [16, Math.max(210, K.R * 2.3)]); // auch bei klarem Wetter liegt weicher Dunst in der Ferne // im Winter liegt immer leichter Dunst in der Luft
    const tf = tagZeit === 'nacht' ? .3 : tagZeit === 'daemmerung' ? .62 : 1, d = ({ nebel: .85, regen: .62, gewitter: .42, schneefall: .9, schneesturm: .78, sturm: .8 }[w] || 1) * tf; hemiZiel = hemi0 * (tagZeit === 'nacht' ? Math.max(d, .26) : d); if (szene.environment) szene.environmentIntensity = .3 * hemiZiel / hemi0; // nachts bleibt ein Rest Streulicht, sonst säuft alles im Schwarz ab himmelF = (w === 'klar' ? 1 : d / tf * .7) * (tagZeit === 'nacht' ? .1 : tagZeit === 'daemmerung' ? .55 : 1);
    sonne.intensity = sonne0 * (w === 'klar' ? 1 : w === 'schneefall' ? .45 : w === 'sturm' ? .5 : .15) * (tagZeit === 'nacht' ? .18 : tagZeit === 'daemmerung' ? .7 : 1);
    sonne.color.copy(tagZeit === 'nacht' ? new THREE.Color(0x9db4ff) : tagZeit === 'daemmerung' ? new THREE.Color(0xff9a55) : sonneFarbe0); hemi.color.copy(tagZeit === 'nacht' ? new THREE.Color(0x6f8cd0) : tagZeit === 'daemmerung' ? new THREE.Color(0xf0c8a8) : hemiFarbe0);
    windU.value = { nebel: .5, regen: 1.7, gewitter: 3.2, schneefall: 1.2, schneesturm: 3.6, sturm: 3.8 }[w] || 1; windX = { regen: 2, gewitter: 7, schneefall: 1.2, schneesturm: 13, sturm: 0 }[w] || 0; fall = { regen: 24, gewitter: 30, schneefall: 2, schneesturm: 5 }[w] || (KT === 'winter' ? 1.5 : 0); if (KT === 'winter' && !windX) windX = .5;
    wetterDunst.setHex({ nebel: KT === 'winter' ? 0xdfe5ea : 0xb9c2c6, regen: 0x8f9aa2, gewitter: 0x5d666e, schneefall: 0xdde4ea, schneesturm: 0xe6ebf0, sturm: 0xc9b98a }[w] || 0xbfcbd6);
    if (tagZeit === 'nacht') wetterDunst.multiplyScalar(.2).lerp(new THREE.Color(0x121c30), .5); else if (tagZeit === 'daemmerung') wetterDunst.lerp(new THREE.Color(0x8a7468), .28).multiplyScalar(.74);
    if (tagZeit !== 'tag' && w === 'klar') { wetterDunst.copy(basisDunst); if (tagZeit === 'nacht') wetterDunst.multiplyScalar(.18).lerp(new THREE.Color(0x121c30), .5); else wetterDunst.lerp(new THREE.Color(0x8a7468), .28).multiplyScalar(.74); }
    if (w !== 'klar' || tagZeit !== 'tag') { truebung.visible = true; truebung.material.color.copy(wetterDunst); truebung.material.opacity = Math.max(tagZeit === 'nacht' ? .92 : w === 'klar' ? .5 : .9, truebung.material.opacity); } // Himmel und Dunst haben dieselbe Farbe: der Horizont geht ohne hellen Saum in den Himmel über // nachts hat der Himmel die Farbe des Dunstes: ferne Hügel heben sich nicht mehr hell ab
    if (w === 'klar' && tagZeit === 'tag') szene.fog.color.copy(basisDunst); schwadenMat.opacity = w === 'nebel' ? .28 : w === 'klar' ? .1 : .14; if (KT === 'steppe' && w === 'klar') schwadenMat.opacity = .06; if (KT === 'winter') schwadenMat.opacity = Math.max(.2, schwadenMat.opacity);
  }
  function setzeTageszeit(t) { if (t === tagZeit) return; if (wetter === 'klar' && tagZeit === 'tag') basisDunst.copy(szene.fog.color); tagZeit = t; setzeWetter.neu = true; setzeWetter(wetter); schwadenMat.color.setHex(t === 'nacht' ? 0x5a6a80 : 0xe8eef2); }
  setzeWetter.neu = true; setzeWetter('klar'); // Dunst, Wolkenschleier und Winterflocken gelten auch gleich zu Beginn bei klarem Wetter
  function wetterTick(dt) {
    schwadenGr.rotation.y += dt * .0035 * windU.value; driftTick(); { const weit = szene.fog.near >= 300, nf = tagZeit === 'nacht' ? (KT === 'winter' ? .42 : .9) : 1; renderer.toneMappingExposure = (renderer.belichtungBasis || 1.08) * (weit ? Math.max(nf, tagZeit === 'nacht' ? .8 : 1) * (wetter === 'klar' ? 1 : 1.25) * (tagZeit === 'daemmerung' ? 1.3 : 1) : nf); } // in der Übersicht (Startpunktwahl, Zuschauer) wird heller belichtet, damit man die Lage erkennt // nachts wird das ganze Bild dunkler belichtet, Schnee strahlt sonst zu hell
    if (wetter !== 'klar' || tagZeit !== 'tag') { szene.fog.color.copy(wetterDunst); if (szene.background && szene.background.isColor) szene.background.copy(wetterDunst); }
    if (himmel.material.color) himmel.material.color.setScalar(himmelF + blitz * .8);
    if (wetter === 'gewitter') { blitzT -= dt; if (blitzT <= 0) { blitzT = 5 + Math.random() * 10; blitz = 1; if (donnerFn) donnerFn(); } }
    blitz *= Math.exp(-dt * 7); hemi.intensity = hemiZiel + (blitz > .02 ? blitz * (4 + Math.sin(zeitU.value * 70) * 3) : 0);
    const k = kamera.getWorldPosition(vW), akt = regen.visible ? regen : flocken.visible ? flocken : null; if (!akt) return;
    akt.position.set(Math.round(k.x), k.y - 10, Math.round(k.z)); const p = akt.geometry.attributes.position.array, schritt = akt === regen ? 6 : 3, dy = fall * dt, dx = windX * dt, halb = BOX / 2;
    for (let i = 0; i < p.length; i += schritt) { p[i + 1] -= dy; p[i] += dx + (akt === flocken ? Math.sin(zeitU.value * 2 + i) * dt * .6 : 0); if (schritt === 6) { p[i + 4] -= dy; p[i + 3] += dx; } if (p[i + 1] < 0) { p[i + 1] += 24; if (schritt === 6) p[i + 4] += 24; } if (p[i] > halb) { p[i] -= BOX; if (schritt === 6) p[i + 3] -= BOX; } }
    akt.geometry.attributes.position.needsUpdate = true;
  }
  const vW = new THREE.Vector3();
  return { spurFeld, gelaende, gelaendeKarte, schattenFokus, halmFokus, geschoss, setzeLaser, schuetzenAuge, vogelSchreck, setzeEigenlicht, glimm, setzeNass, setzeLichter, setzeMauer, setzeWetter, setzeTageszeit, _n: { spurShader, deckeNeu, deckeTick, halmTick, wolkeU, turmHolz: [holz, holz2], sackM: sackStoff, zeitU, druckU, windU, schuetze, turm, szene, boden, himmel, staemme, stammMat, nadelMat, nadelInnen, laubInnen, innen, aussen, kronen, buesche, blaetter, farn, felsen, grasMat, grasM, sonne }, setzeRichtungen, ersetzeSchuetze, renderer, szene, kamera, ueber, nebel, pixel, zonenAnsicht, setzeDruck, setzeSchuetze, rueckstoss, turmSichtbar(v) { turm.visible = v; }, setzeBlickfeld, setzeFlare, trefferEffekt, setzeMarker, raeumeMarker, setzeSektor, setzeSpuren, schussEffekt, tickEffekte, groesse };
}

// ---------------------------------------------------------------- Ghillie-Figur
export const ANZUG_FARBEN = {
  wald: [0x4c6b2f, 0x5d7a35, 0x3f5a2a, 0x6e8440, 0x7b8748, 0x556b2f],
  trocken: [0x9a9254, 0x8a8548, 0x7b7a45, 0xa39a5e, 0x6e7340],
  kiefer: [0x2f4429, 0x3a4f2e, 0x26381f, 0x445a33],
  herbst: [0x7a5a2c, 0x8a6a34, 0x5d6a30, 0x94552a, 0x6b4a26],
  moor: [0x4a4a34, 0x55523a, 0x3d4230, 0x60583c],
  schnee: [0xe6ebf0, 0xd4dbe2, 0xc2c8c8, 0xb8b49a, 0xf2f5f8],
  schneegras: [0xb8b49a, 0xa8a488, 0xc9c6b0, 0x9a9a84],
};
const figMat = new THREE.MeshLambertMaterial({ vertexColors: true });
let faserMat = null;
export function faserMaterial() {
  if (faserMat) return faserMat;
  return faserMat = new THREE.MeshLambertMaterial({ map: grasTextur(), alphaTest: .35, alphaToCoverage: true, vertexColors: true, side: THREE.DoubleSide });
}
const fleckTex = (() => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 6, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.55, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
export const fleckMat = new THREE.MeshBasicMaterial({ color: 0x141a0c, map: fleckTex, transparent: true, opacity: .6, depthWrite: false });
const figDeko = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const rotMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a, side: THREE.BackSide, transparent: true, opacity: .6, depthTest: false, depthWrite: false });
export function baueFigur(seed, look) {
  const R = rng(seed + 99), P = ANZUG_FARBEN[look && look.f] || ANZUG_FARBEN.wald, deko = (look && look.d) || [];
  const f = () => new THREE.Color(P[Math.floor(R() * P.length)]).multiplyScalar(.8 + R() * .35), fx = hex => new THREE.Color(hex).multiplyScalar(.8 + R() * .35);
  const box = new THREE.BoxGeometry(1, 1, 1), kug = new THREE.IcosahedronGeometry(1, 1), blatt = new THREE.PlaneGeometry(1, 1), kegel = new THREE.ConeGeometry(1, 1, 5);
  const zyl = new THREE.CylinderGeometry(1, 1, 1, 8), streifen = (liste, n, x0, x1, y0, y1, rad) => { for (let i = 0; i < n; i++) { const a = R() * 6.2832, y = y0 + R() * (y1 - y0), rr = rad * (.85 + R() * .4), l = .2 + R() * .3; const l2 = l * 1.5; liste.push({ g: blatt, m: M4(x0 + R() * (x1 - x0) + Math.cos(a) * rr, y - l2 * .3, Math.sin(a) * rr * .8, (R() - .5) * .6, Math.PI / 2 - a + (R() - .5), (R() - .5) * .5, .3 + R() * .2, -l2, 1), c: f() }); } };
  // Gliedmaßen als eigene Teile mit Gelenk im Ursprung, damit sie sich bewegen lassen
  const geos = [], rote = [];
  const teil = (koerper, fasern) => { const t = new THREE.Group(), gk = verschmelze(koerper), gf = verschmelze(fasern), rot = new THREE.Mesh(gk, rotMat); geos.push(gk, gf); rot.scale.setScalar(1.14); rot.renderOrder = 8; rot.visible = false; rote.push(rot); t.add(new THREE.Mesh(gk, figMat), new THREE.Mesh(gf, faserMaterial()), rot); return t; };
  const bein = () => { const k0 = [{ g: zyl, m: M4(0, -.4, 0, 0, 0, 0, .1, .8, .11), c: f() }, { g: box, m: M4(0, -.76, .06, 0, 0, 0, .13, .09, .28), c: fx(0x2c2a22) }], fa = []; streifen(fa, 30, 0, 0, -.7, .02, .13); return teil(k0, fa); };
  const arm = () => { const k0 = [{ g: zyl, m: M4(0, -.32, 0, 0, 0, 0, .075, .64, .08), c: f() }, { g: kug, m: M4(0, -.66, 0, 0, 0, 0, .07, .08, .07), c: fx(0x3a3a2a) }], fa = []; streifen(fa, 20, 0, 0, -.58, .05, .1); return teil(k0, fa); };
  const rk = [{ g: zyl, m: M4(0, .36, 0, 0, 0, 0, .25, .72, .17), c: f() }, { g: kug, m: M4(0, .9, 0, 0, 0, 0, .15, .17, .16), c: f() }, { g: kug, m: M4(0, .76, -.02, 0, 0, 0, .27, .16, .2), c: f() }], rf = [];
  streifen(rf, 84, 0, 0, .05, .85, .27); streifen(rf, 26, 0, 0, .86, 1.12, .17);
  // Schmuck aus der Karte: ragt aus dem Rücken (liegend nach oben)
  const ruecken = (n, fn) => { for (let i = 0; i < n; i++) { const t = fn((R() - .5) * .5, -.02 + R() * 1.0); (t.g === blatt ? rf : rk).push(t); } };
  if (deko.includes('gras')) ruecken(18, (x, y) => { const l = .35 + R() * .35; return { g: blatt, m: M4(x, y, -.14 - l / 2, -Math.PI / 2 + (R() - .5) * .7, 0, R() * 3, .16, l, 1), c: fx(R() < .5 ? 0x8a9a4a : 0x6e8440) }; });
  if (deko.includes('kiefer')) ruecken(9, (x, y) => ({ g: kegel, m: M4(x, y, -.2, (R() - .5) * 1.2, R() * 6, Math.PI / 2 + (R() - .5), .07, .42, .07), c: fx(0x2f4a2b) }));
  if (deko.includes('farn')) ruecken(8, (x, y) => ({ g: blatt, m: M4(x, y, -.28, -Math.PI / 2 + (R() - .5), R() - .5, R() * 6, .22, .45, 1), c: fx(0x4f7a2f) }));
  if (deko.includes('laub')) ruecken(22, (x, y) => ({ g: blatt, m: M4(x * 1.1, y, -.17 - R() * .08, -Math.PI / 2 + (R() - .5) * 1.4, 0, R() * 6, .13, .13, 1), c: fx(R() < .5 ? 0x8a6a34 : 0xa38a3a) }));
  if (deko.includes('aeste')) ruecken(7, (x, y) => ({ g: box, m: M4(x, y, -.2, (R() - .5) * .8, R() * 6, Math.PI / 2 + (R() - .5) * .8, .03, .55 + R() * .3, .03), c: fx(0x5b4a3a) }));
  const grp = new THREE.Group(), k = new THREE.Group(), rumpf = teil(rk, rf), aL = arm(), aR = arm(), bL = bein(), bR = bein();
  rumpf.position.y = .8; aL.position.set(-.32, .7, 0); aR.position.set(.32, .7, 0); rumpf.add(aL, aR); bL.position.set(-.13, .8, 0); bR.position.set(.13, .8, 0); k.add(rumpf, bL, bR); grp.add(k);
  const fleck = new THREE.Mesh(new THREE.CircleGeometry(1, 16), fleckMat); fleck.rotation.x = -Math.PI / 2; fleck.position.y = .04; fleck.scale.set(.55, 1.15, 1); grp.add(fleck); fleck.visible = false; /* der dunkle Fleck unter der Figur ist weg: am iPhone erschien er hell mit bunten Punkten */
  let h0 = 0, tot = false, phi = seed * 1.7, erst = true;
  // Zielwerte: [k.rx, k.rz, k.y, k.z, rumpf.rx, aL.rx, aL.rz, aR.rx, aR.rz, bL.rx, bL.rz, bR.rx, bR.rz]
  const ist = new Float32Array(13), soll = new Float32Array(13);
  function animiere(dt, v) {
    const geht = v > .08, s = Math.sin(phi), c = Math.cos(phi), PI = Math.PI;
    if (tot) soll.set([PI / 2, .95, .2, -.9, 0, 2.5, -.9, .7, .8, .1, -.4, -.2, .5]);
    else if (h0 === 2) { phi += v * dt * 2.1; const a = geht ? 1 : 0; soll.set([a * .24, 0, a * Math.abs(s) * .06, 0, a * .1, -s * 1.05 * a, -.12, s * 1.05 * a, .12, s * .95 * a, 0, -s * .95 * a, 0]); }
    else { phi += v * dt * 3.4; const a = geht ? 1 : 0; // Kriechen: Arm und Bein über Kreuz, Körper rollt leicht mit
      soll.set([PI / 2, a * s * .1, .2, -.9, a * c * .04, PI + .12 - a * s * .5, -.55 - a * Math.max(0, s) * .2, PI + .12 + a * s * .5, .55 + a * Math.max(0, -s) * .2, a * Math.max(0, -s) * -.12, -.14 - a * Math.max(0, -s) * .55, a * Math.max(0, s) * -.12, .14 + a * Math.max(0, s) * .55]); }
    const t = erst ? 1 : Math.min(1, dt * (tot ? 5 : 11)); erst = false;
    for (let i = 0; i < 13; i++) ist[i] += (soll[i] - ist[i]) * t;
    k.rotation.set(ist[0], 0, ist[1]); k.position.set(0, ist[2], ist[3]); rumpf.rotation.x = ist[4];
    aL.rotation.set(ist[5], 0, ist[6]); aR.rotation.set(ist[7], 0, ist[8]); bL.rotation.set(ist[9], 0, ist[10]); bR.rotation.set(ist[11], 0, ist[12]);
    const lg = h0 === 0 || tot; fleck.scale.set(lg ? .55 : .4, lg ? 1.15 : .4, 1);
  }
  animiere(0, 0);
  return { grp, animiere, haltung(h) { h0 = h === 2 ? 2 : 0; }, setzeTot(v) { tot = v; }, umrandung(v) { for (const r0 of rote) r0.visible = v; }, weg() { geos.forEach(e => e.dispose()); } };
}

// ---------------------------------------------------------------- Gewehr
export const WAFFEN_TARN = { schwarz: [0x26282a, 0x1a1b1c], oliv: [0x4a5234, 0x353b26], wald: [0x3f5a2a, 0x5b4a3a], sand: [0xb09a6a, 0x8a7750], gold: [0xc9a227, 0x8a6d14], geschenk: [0xc0201c, 0xe6c040] };
export function baueWaffe(cfg) {
  const g = new THREE.Group(), t = WAFFEN_TARN[cfg && cfg.t] || WAFFEN_TARN.schwarz;
  const m1 = new THREE.MeshLambertMaterial({ color: t[0] }), m2 = new THREE.MeshLambertMaterial({ color: t[1] }), dunkel = new THREE.MeshLambertMaterial({ color: 0x141414 });
  const teil = (geo, mat, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); g.add(m); return m; };
  teil(new THREE.BoxGeometry(.06, .09, .5), m1, 0, 0, 0);                                   // Gehäuse
  teil(new THREE.BoxGeometry(.055, .12, .34), m2, 0, -.03, .4, -.12);                        // Schaft
  teil(new THREE.BoxGeometry(.045, .13, .06), m2, 0, -.1, .14, .3);                          // Griff
  teil(new THREE.CylinderGeometry(.016, .018, .62, 8), dunkel, 0, .015, -.55, Math.PI / 2);  // Lauf
  teil(new THREE.CylinderGeometry(.032, .032, .3, 10), m2, 0, .095, -.02, Math.PI / 2);      // Zielfernrohr
  teil(new THREE.CylinderGeometry(.04, .032, .07, 10), m2, 0, .095, -.2, Math.PI / 2);
  teil(new THREE.CylinderGeometry(.036, .04, .05, 10), m2, 0, .095, .15, Math.PI / 2);
  teil(new THREE.BoxGeometry(.02, .04, .03), dunkel, 0, .055, -.1); teil(new THREE.BoxGeometry(.02, .04, .03), dunkel, 0, .055, .07);
  teil(new THREE.BoxGeometry(.04, .14, .08), dunkel, 0, -.11, -.05);                         // Magazin
  const mz = cfg && cfg.m;
  if (mz === 'bremse') { teil(new THREE.BoxGeometry(.05, .04, .09), dunkel, 0, .015, -.9); teil(new THREE.BoxGeometry(.07, .012, .02), m1, 0, .015, -.9); }
  else if (mz === 'daempfer') teil(new THREE.CylinderGeometry(.03, .03, .26, 10), m1, 0, .015, -.98, Math.PI / 2);
  const sc = cfg && cfg.s;
  if (sc === 'band') { const b = teil(new THREE.PlaneGeometry(.03, .22), new THREE.MeshLambertMaterial({ color: 0xc2382a, side: THREE.DoubleSide }), .0, -.1, -.7, 0, .2); b.rotation.y = .5; }
  else if (sc === 'anhaenger') { teil(new THREE.CylinderGeometry(.002, .002, .08, 4), dunkel, .035, -.06, .3); teil(new THREE.IcosahedronGeometry(.02, 1), new THREE.MeshLambertMaterial({ color: 0xe0b83a }), .035, -.11, .3); }
  else if (sc === 'kerben') for (let i = 0; i < 5; i++) teil(new THREE.BoxGeometry(.004, .05, .008), new THREE.MeshLambertMaterial({ color: 0xe8e2d0 }), .029, -.02, .32 + i * .03, 0, .2);
  return g;
}

export function schild(text, farbe) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; /* ohne Verkleinerungsstufen bleibt die Schrift scharf */
  const rund = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const male = z2 => { g.clearRect(0, 0, 512, 128); g.textAlign = 'center'; g.textBaseline = 'middle'; // dunkler, durchscheinender Kasten wie die Turm-Anzeige: Name fett, darunter die Lage
    g.font = '800 34px system-ui,sans-serif'; const w1 = g.measureText(text).width; g.font = '700 23px ui-monospace,Menlo,Consolas,monospace'; const w2 = z2 ? g.measureText(z2).width : 0, w = Math.min(504, Math.max(w1, w2) + 44), h = z2 ? 92 : 54, y0 = z2 ? 14 : 34;
    g.fillStyle = 'rgba(8,10,6,.74)'; rund(256 - w / 2, y0, w, h, 10); g.fill(); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 2; g.stroke(); g.fillStyle = farbe; g.fillRect(256 - w / 2, y0, 14, h); g.fillRect(256 - w / 2, y0 + h - 7, w, 7); // kräftiger Farbbalken links und unten
    g.font = '800 34px system-ui,sans-serif'; g.fillStyle = '#f4f1e2'; g.fillText(text, 259, y0 + 28, 480);
    if (z2) { g.font = '700 23px ui-monospace,Menlo,Consolas,monospace'; g.fillStyle = '#ffd96a'; g.fillText(z2, 259, y0 + 68, 480); } t.needsUpdate = true; };
  male('');
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(3.2, .8, 1); s.renderOrder = 9; s.userData.zeile = z2 => { if (s.userData.z2 !== z2) { s.userData.z2 = z2; male(z2); } };
  return s;
}
export function leuchtSaeule(farbe) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 16, 8), new THREE.MeshBasicMaterial({ color: farbe, transparent: true, opacity: .75, depthTest: false }));
  m.renderOrder = 6; return m;
}
