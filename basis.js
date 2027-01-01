// Feldflugplatz und Auftrag „Zielperson" (Koop): Modelle aus Olivers Bauapp aufstellen, Beläge malen, Soldaten und Offizier bewegen.
import * as THREE from './lib/three.module.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { clone as klone } from './lib/SkeletonUtils.js';
import { hoehe, basisOrt, basisDreh } from './logik.js?v=0.57.0';
import { FLAECHEN, ZAUN } from './basisdaten.js?v=0.57.0';
import { ktxWarten, ktxFuer, k1Ende } from './ktx.js?v=0.57.0';

const lader = new GLTFLoader(), cache = new Map();
const lade = pfad => { let p = cache.get(pfad); if (!p) { p = ktxWarten().then(() => new Promise(ok => { const u = pfad.replace('_@', k1Ende()); ktxFuer(lader).load(u, ok, undefined, e => { console.warn('Anlage nicht geladen', u, e); ok(null); }); })); cache.set(pfad, p); } return p; };

/* Beläge: Startbahn mit Mittelstrichen und Schwellen, Betonplatten mit Fugen, Fahrweg aus Schotter – als gemalte Texturen auf flachen Flächen */
function belag(art, lu, lv) {
  const px = 16, W = Math.min(2048, Math.max(64, Math.round(lu * px))), H = Math.min(1024, Math.max(64, Math.round(lv * px))), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), sx = W / lu, sy = H / lv;
  let z = 12345; const R = () => (z = (z * 16807) % 2147483647) / 2147483647;
  const grund = art === 'bahn' ? [58, 60, 62] : art === 'beton' ? [138, 136, 128] : [118, 104, 82];
  g.fillStyle = `rgb(${grund})`; g.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H / 26; i++) { const v = (R() - .5) * (art === 'weg' ? 46 : 26); g.fillStyle = `rgba(${grund[0] + v | 0},${grund[1] + v | 0},${grund[2] + v | 0},.5)`; const s = 1 + R() * (art === 'weg' ? 4 : 3); g.fillRect(R() * W, R() * H, s, s); }
  for (let i = 0; i < lu * lv / 14; i++) { g.fillStyle = `rgba(20,20,18,${.05 + R() * .1})`; g.beginPath(); g.ellipse(R() * W, R() * H, (1 + R() * 5) * sx, (.3 + R() * 1.2) * sy, 0, 0, 6.3); g.fill(); } // Flecken, Reifenspuren
  if (art === 'bahn') {
    g.fillStyle = 'rgba(232,232,224,.9)'; for (let u = 14; u < lu - 14; u += 12) g.fillRect(u * sx, H / 2 - .22 * sy, 6 * sx, .45 * sy);
    for (const u0 of [3, lu - 9]) for (let i = 0; i < 6; i++) g.fillRect(u0 * sx, (1.1 + i * (lv - 2.2 - .9) / 5) * sy, 6 * sx, .9 * sy);
    g.fillRect(0, .35 * sy, W, .18 * sy); g.fillRect(0, H - .53 * sy, W, .18 * sy);
    g.fillStyle = 'rgba(16,16,16,.32)'; for (const u0 of [12, lu - 34]) for (let i = 0; i < 14; i++) g.fillRect((u0 + R() * 20) * sx, (lv / 2 + (R() - .5) * 5) * sy, (6 + R() * 12) * sx, .3 * sy); // Gummiabrieb
  } else if (art === 'beton') { g.strokeStyle = 'rgba(60,58,52,.55)'; g.lineWidth = Math.max(1, .06 * sx); for (let u = 0; u <= lu; u += 6) { g.beginPath(); g.moveTo(u * sx, 0); g.lineTo(u * sx, H); g.stroke(); } for (let v = 0; v <= lv; v += 6) { g.beginPath(); g.moveTo(0, v * sy); g.lineTo(W, v * sy); g.stroke(); }
    g.strokeStyle = 'rgba(220,190,40,.75)'; g.lineWidth = Math.max(1, .15 * sy); g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* Feinbelag: Die gemalte Fläche hat nur 16 Bildpunkte je Meter. Eine gekachelte 2K-Aufnahme (Asphalt oder Beton, 4 m je Kachel) legt Körnung und Risse darüber. */
const feinT = new Map(); function feinBelag(m, art, lu, lv) { const n = art === 'bahn' ? ['asphalt_2k', .385] : art === 'beton' ? ['betonplatz_2k', .335] : ['boden_d', .355]; let t = feinT.get(n[0]); if (!t) { t = new THREE.TextureLoader().load('./tex/' + (typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches ? n[0].replace('_2k', '_1k') : n[0]) + '.webp'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; feinT.set(n[0], t); }
  m.onBeforeCompile = sh => { sh.uniforms.tFein = { value: t }; sh.fragmentShader = 'uniform sampler2D tFein;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n { vec2 fq = vMapUv * vec2(${(lu / 4).toFixed(2)}, ${(lv / 4).toFixed(2)}); float fa = dot(texture2D(tFein, fq).rgb, vec3(.333)), fb = dot(texture2D(tFein, fq * .37 + .31).rgb, vec3(.333)); diffuseColor.rgb *= clamp(mix(fa, fb, .35) / ${(n[1] ** 2.2).toFixed(4)}, .35, 1.9); }`); }; m.customProgramCacheKey = () => 'fein' + art + lu + 'x' + lv; return m; }
const sf = new THREE.Frustum(), sm = new THREE.Matrix4(), sk = new THREE.Sphere(), sv = new THREE.Vector3();
export function baueBasis({ G, welt, mobil }) {
  let fuer = null, grp = null, npc = [], figV = null, laedt = false, nr = 0;
  const suffix = mobil ? '_@' : ''; /* _@: Stufe steht erst fest, wenn klar ist, ob das Gerät komprimierte Texturen kann */
  const pfad = d => d === 'lkw' ? './modelle/bau/lkw' + suffix + '.glb' : './modelle/basis/' + d + suffix + '.glb';
  async function bau(g, w) {
    const meine = ++nr, gr = new THREE.Group(); gr.name = 'basis'; g.szene.add(gr); grp = gr; npc = []; figV = null;
    for (const [u, v, lu, lv, art] of FLAECHEN) { const o = basisOrt(u, v), m = new THREE.Mesh(new THREE.PlaneGeometry(lu, lv), feinBelag(new THREE.MeshStandardMaterial({ map: belag(art, lu, lv), roughness: art === 'bahn' ? .82 : .95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), art, lu, lv)); m.rotation.set(-Math.PI / 2, 0, 0); const h = new THREE.Group(); h.position.set(o[0], hoehe(o[0], o[1]) + (art === 'bahn' ? .05 : .04), o[1]); h.rotation.y = basisDreh(0); h.add(m); m.receiveShadow = true; gr.add(h); }
    const namen = [...new Set(w.anlage.map(a => a.d))], geladen = await Promise.all(namen.map(d => lade(pfad(d)))); if (meine !== nr) return;
    const vor = new Map(namen.map((d, i) => [d, geladen[i]]));
    for (const a of w.anlage) { const q = vor.get(a.d); if (!q) continue; const o = q.scene.clone(true); o.position.set(a.x, hoehe(a.x, a.z), a.z); o.rotation.y = a.ry; o.traverse(m => { if (m.isMesh) { m.castShadow = !mobil; m.receiveShadow = !mobil; m.frustumCulled = true; if (m.material && /Glow|Fenster/.test(m.name) && m.material.emissive) m.material.emissiveIntensity = 0; } }); o.updateMatrixWorld(true); o.traverse(m => { m.matrixAutoUpdate = false; }); gr.add(o); }
    { const z = await lade(pfad('zaun')); if (meine !== nr) return; if (z) { z.scene.updateMatrixWorld(true); const orte = [], n = Math.floor(2 * Math.PI * ZAUN.R / ZAUN.B), t = basisOrt(0, -ZAUN.R); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, x = Math.cos(a) * ZAUN.R, q = Math.sin(a) * ZAUN.R; if (Math.hypot(x - t[0], q - t[1]) > ZAUN.TOR) orte.push([x, q, a]); } const d = new THREE.Object3D(); z.scene.traverse(m => { if (!m.isMesh) return; const im = new THREE.InstancedMesh(m.geometry, m.material, orte.length); orte.forEach(([x, q, a], i) => { d.position.set(x, hoehe(x, q), q); d.rotation.set(0, Math.PI / 2 - a, 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix.clone().multiply(m.matrixWorld)); }); im.userData.geteilt = true; im.frustumCulled = false; im.castShadow = !mobil; gr.add(im); }); } }
    const [so, of] = await Promise.all([lade(pfad('soldat')), lade(pfad('offizier'))]); if (meine !== nr) return; figV = so && of ? [so, of] : null;
  }
  function figur(typ) {
    const q = figV[typ ? 1 : 0], o = klone(q.scene), mixer = new THREE.AnimationMixer(o), akt = {}; o.traverse(m => { if (m.isMesh) { m.frustumCulled = false; m.castShadow = !mobil; if (!m.material.userData.hell) { m.material = m.material.clone(); m.material.color.setScalar(1.75); m.material.userData.hell = 1; } } }); /* Uniformen aufhellen: Auf 400 m waren die Figuren sonst nur schwarze Striche */
    for (const n of ['Stehen', 'Gehen', 'Rennen', 'Reden', 'Umfallen']) { const c = q.animations.find(a => a.name === n); if (c) { akt[n] = mixer.clipAction(c); akt[n].play(); akt[n].setEffectiveWeight(0); } }
    if (akt.Umfallen) { akt.Umfallen.setLoop(THREE.LoopOnce, 1); akt.Umfallen.clampWhenFinished = true; }
    mixer.setTime(Math.random() * 4); grp.add(o); return { o, mixer, akt, gew: { Stehen: 1 }, st: 0, neu: true, fall: 0, rede: Math.random() < .35 };
  }
  function tick(Z, dt) {
    const g = G(), w = welt();
    if (!w || !w.anlage) { fuer = null; return; }
    if (fuer !== g || fuer.szene !== g.szene) { fuer = g; bau(g, w); }
    const zp = Z && Z.sx && Z.sx.zp && Z.phase !== 'lobby' ? Z.sx.zp : null;
    if (!figV || !grp) return;
    const n = zp ? zp.n : []; g.kamera.updateMatrixWorld(); sf.setFromProjectionMatrix(sm.multiplyMatrices(g.kamera.projectionMatrix, g.kamera.matrixWorldInverse));
    while (npc.length > n.length) { const f = npc.pop(); grp.remove(f.o); f.mixer.stopAllAction(); }
    for (let i = 0; i < n.length; i++) {
      const q = n[i]; let f = npc[i]; if (!f) f = npc[i] = figur(q[4]);
      const st = q[3], imBild = sf.intersectsSphere(sk.set(sv.set(q[0], hoehe(q[0], q[1]) + 1, q[1]), 2.2)); f.o.visible = st !== 3 && imBild;
      if (f.neu || st === 3) { f.o.position.set(q[0], hoehe(q[0], q[1]), q[1]); f.o.rotation.y = q[2]; f.neu = false; }
      else if (st !== 4) { const k = Math.min(1, dt * 6); f.o.position.x += (q[0] - f.o.position.x) * k; f.o.position.z += (q[1] - f.o.position.z) * k; let d = q[2] - f.o.rotation.y; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; f.o.rotation.y += d * Math.min(1, dt * 5); }
      const ziel = st === 4 ? 'Umfallen' : st === 2 ? 'Rennen' : st === 1 ? 'Gehen' : f.rede && f.akt.Reden ? 'Reden' : 'Stehen';
      if (st === 4 && f.st !== 4 && f.akt.Umfallen) { f.akt.Umfallen.reset(); f.akt.Umfallen.play(); }
      f.st = st; const t = Math.min(1, dt * (st === 4 ? 14 : 6));
      for (const k in f.akt) { const a = f.gew[k] || 0, b = a + ((k === ziel ? 1 : 0) - a) * t; f.gew[k] = b; f.akt[k].setEffectiveWeight(b); }
      if (st === 4 && !f.akt.Umfallen) { f.fall = Math.min(1, f.fall + dt * 2.5); f.o.rotation.x = -Math.PI / 2 * f.fall; }
      if (st !== 3 && (imBild || st === 4)) f.mixer.update(dt); /* außerhalb des Blickfelds weder zeichnen noch bewegen */
    }
  }
  return { tick };
}
