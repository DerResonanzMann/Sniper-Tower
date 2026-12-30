// Sniper Tower – geladene Modelle: Soldat mit Mixamo-Animationen und die Scharfschützengewehre
import * as THREE from './lib/three.module.js';
import { mergeGeometries } from './lib/BufferGeometryUtils.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { clone as klone } from './lib/SkeletonUtils.js';
import { verschmelze, M4, faserMaterial, fleckMat, ANZUG_FARBEN, WAFFEN_TARN } from './grafik.js?v=0.31.0';
import { rng } from './logik.js?v=0.31.0';

export const WAFFEN = { l118a1: { name: 'L118A1', laenge: 1.18 }, m200: { name: 'CheyTac M200', laenge: 1.35 }, mrad: { name: 'Barrett MRAD ELR', laenge: 1.42 }, truvelo: { name: 'Truvelo 20 mm', laenge: 1.8 }, alligator: { name: 'Snipex Alligator', laenge: 2.0 },
  ax50: { name: 'AX50', laenge: 1.37, datei: 'l118a1', dick: 1.16 }, kar98: { name: 'Kar98k', laenge: 1.11, eigen: true, datei: 'mosin', um: true, neig: .075, farbton: [.72, .56, .46] }, mosin: { name: 'Mosin-Nagant', laenge: 1.23, eigen: true, um: true, neig: .075 } };
const L = new GLTFLoader(), lade = u => new Promise((ok, nein) => L.load(u, ok, undefined, nein));
export const M = { bereit: false, figur: null, clips: {}, waffen: {} };

// Schnee: Textur aufhellen und entfärben (Alpha bleibt), einmal je Textur
const weissCache = new Map();
export function weissTextur(tex, staerke = .78) {
  if (!tex || !tex.image) return tex; const key = tex.uuid + staerke; if (weissCache.has(key)) return weissCache.get(key);
  const im = tex.image, w = im.width, h = im.height, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const l = (p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11) / 255, k = staerke * Math.min(1, .2 + l * 2.1), z = 255 * (.8 + .2 * Math.min(1, l * 2)); p[i] = p[i] * (1 - k) + z * .97 * k; p[i + 1] = p[i + 1] * (1 - k) + z * .985 * k; p[i + 2] = p[i + 2] * (1 - k) + z * k; } // helle Stellen werden zu Schnee, dunkle bleiben grün
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.flipY = tex.flipY; t.colorSpace = tex.colorSpace; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.repeat.copy(tex.repeat); t.offset.copy(tex.offset); t.anisotropy = tex.anisotropy; t.needsUpdate = true;
  weissCache.set(key, t); return t;
}
function ortsfest(clip) { // Vorwärtsbewegung aus der Animation nehmen, die Spielfigur wird vom Spiel bewegt
  for (const t of clip.tracks) if (/Hips\.position$/.test(t.name)) { const v = t.values; for (let i = 3; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2]; } }
  return clip;
}
export async function ladeModelle() {
  const [fig, vor, ruhe, tod, ziel, gh] = await Promise.all(['figur', 'anim_prone_forward', 'anim_prone_idle', 'anim_prone_death', 'anim_rifle_aiming_idle', 'ghillie'].map(n => lade('./modelle/' + n + '.glb')));
  M.figur = fig.scene; M.ghillie = gh.scene;
  M.ghillie.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
  M.figur.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
  M.clips = { stehen: fig.animations[0], vor: ortsfest(vor.animations[0]), ruhe: ortsfest(ruhe.animations[0]), tod: ortsfest(tod.animations[0]), ziel: ortsfest(ziel.animations[0]) };
  M.bereit = true;
  // echte Äste und Blätter für den Anzug-Schmuck (werden nachgeladen)
  const einheit = (g, nr = 0) => { const o = []; g.scene.updateMatrixWorld(true); g.scene.traverse(m => { if (m.isMesh) o.push(m); }); o.sort((a, b) => a.geometry.attributes.position.count - b.geometry.attributes.position.count); const m = o[Math.min(nr, o.length - 1)], geo = m.geometry.clone(); geo.applyMatrix4(m.matrixWorld); geo.computeBoundingBox(); const bb = geo.boundingBox, gr = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3()); geo.translate(-c.x, -c.y, -c.z); const f = 1 / Math.max(gr.x, gr.y, gr.z); geo.scale(f, f, f); const mat = m.material; mat.side = THREE.DoubleSide; mat.alphaTest = mat.map && mat.transparent ? .4 : mat.alphaTest; mat.transparent = false; mat.normalMap = null; mat.roughness = 1; mat.metalness = 0; return { geo, mat }; };
  Promise.all([lade('./modelle/n_aeste.glb'), lade('./modelle/n_busch.glb')]).then(([a, bu]) => { M.deko = { aeste: einheit(a), aesteAlle: [einheit(a, 0), einheit(a, 1), einheit(a, 2)], laub: einheit(bu) }; { const mt = M.deko.aeste.mat; mt.color.setRGB(1.25, 1.2, 1.1); new THREE.TextureLoader().load('./tex/aeste_n.webp', t => { t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; mt.normalMap = t; mt.normalScale = new THREE.Vector2(1.6, 1.6); mt.needsUpdate = true; }); } if (M.beiDeko) M.beiDeko(); }).catch(() => { });
}
// Reh aus Emberfolk: ein Netz mit Farben je Ecke, die Beine schwingen im Shader um ihre Gelenke
export async function ladeReh() { const g = await lade('./modelle/reh.glb'); let m = null; g.scene.traverse(o => { if (o.isMesh) m = o; }); m.geometry.computeVertexNormals();
  const zeit = { value: 0 }, gang = { value: 0 }, mat = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xc9a47e }); mat.onBeforeCompile = sh => { sh.uniforms.uT = zeit; sh.uniforms.uGang = gang;
    sh.vertexShader = 'attribute float _bein;\nuniform float uT;\nuniform float uGang;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n if (_bein > .5) { float vorn = step(_bein, 2.5), py = mix(.98, .94, vorn), pz = mix(-.525, .525, vorn); float w = sin(uT + _bein * 1.7 + vorn * 3.14159) * uGang * smoothstep(py, py - .5, position.y); float dy = transformed.y - py, dz = transformed.z - pz; transformed.y = py + dy * cos(w) - dz * sin(w); transformed.z = pz + dy * sin(w) + dz * cos(w); }\n transformed.y += abs(sin(uT)) * uGang * .06;'); };
  const netz = new THREE.Mesh(m.geometry, mat); netz.castShadow = true; netz.scale.setScalar(.62); const grp = new THREE.Group(); grp.add(netz); return { grp, zeit, gang }; }
const wolken = new Map();
export async function ladeWaffe(id) {
  if (!WAFFEN[id]) id = 'l118a1';
  if (!M.waffen[id]) { const g = await lade('./modelle/waffe_' + (WAFFEN[id].datei || id) + '.glb'); g.scene.updateMatrixWorld(true); const ers = [];
    g.scene.traverse(o => { if (o.isSkinnedMesh) ers.push(o); }); // Rig wird nicht gebraucht: in starre Netze umwandeln (sonst geht es beim Klonen kaputt)
    for (const o of ers) { const geo = o.geometry.clone(); geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight'); const m = new THREE.Mesh(geo, o.material); m.name = o.name; m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); o.parent.add(m); o.parent.remove(o); }
    let sz = g.scene; { const gr = new THREE.Box3().setFromObject(sz).getSize(new THREE.Vector3()); if (gr.z > gr.x || WAFFEN[id].um) { const h = new THREE.Group(); sz.rotation.y = (gr.z > gr.x ? Math.PI / 2 : 0) + (WAFFEN[id].um ? Math.PI : 0); h.add(sz); h.updateMatrixWorld(true); sz = h; } } // Längsachse immer x
    if (WAFFEN[id].eigen) { const t = await new Promise(ok => new THREE.TextureLoader().load('./tex/waffe_' + (WAFFEN[id].datei || id) + '.jpg', ok, undefined, () => ok(null))); if (t) { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; sz.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.map = t; if (WAFFEN[id].farbton) o.material.color.setRGB(...WAFFEN[id].farbton); o.material.needsUpdate = true; } }); } }
    if (WAFFEN[id].eigen) { sz.updateMatrixWorld(true); const bx = new THREE.Box3().setFromObject(sz), lang = bx.max.x - bx.min.x, v = new THREE.Vector3(); // lose Kleinteile unter der Waffe (einzelne Patronen im Modell) entfernen
      sz.traverse(o => { if (!o.isMesh) return; const geo = o.geometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), at = geo.attributes.position, n = at.count, el = new Int32Array(n), map = new Map(), find = i => { while (el[i] !== i) { el[i] = el[el[i]]; i = el[i]; } return i; };
        for (let i = 0; i < n; i++) { const k = Math.round(at.getX(i) * 2e4) + '_' + Math.round(at.getY(i) * 2e4) + '_' + Math.round(at.getZ(i) * 2e4), j = map.get(k); if (j == null) { map.set(k, i); el[i] = i; } else el[i] = j; }
        for (let i = 0; i < n; i += 3) { const a = find(i), b = find(i + 1), c = find(i + 2); el[b] = a; el[c] = a; }
        const teile = new Map(); for (let i = 0; i < n; i++) { const r = find(i); let t = teile.get(r); if (!t) teile.set(r, t = new THREE.Box3()); t.expandByPoint(v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld)); }
        const weg = new Set(); for (const [r, t] of teile) if (t.getSize(v).length() < lang * .06 && (t.min.y + t.max.y) / 2 < bx.min.y + (bx.max.y - bx.min.y) * .42 && t.max.x < bx.max.x - lang * .2 && t.min.x > bx.min.x + lang * .2) weg.add(r);
        if (weg.size) { const ix = []; for (let i = 0; i < n; i += 3) if (!weg.has(find(i))) ix.push(i, i + 1, i + 2); geo.setIndex(ix); } }); }
    if (WAFFEN[id].neig) { const h = new THREE.Group(); h.add(sz); h.rotation.z = WAFFEN[id].neig; const h2 = new THREE.Group(); h2.add(h); h2.updateMatrixWorld(true); sz = h2; } // Lauf waagerecht stellen
    M.waffen[id] = sz; }
  return id;
}

// Gewehr als Gruppe: Lauf zeigt nach -z, Ursprung am Griff, echte Länge in Metern
export function baueWaffenModell(cfg) {
  const id = cfg && M.waffen[cfg.w] ? cfg.w : null; if (!id) return null;
  const quelle = M.waffen[id].clone(true), g = new THREE.Group(), box = new THREE.Box3().setFromObject(quelle), gr = box.getSize(new THREE.Vector3()), s = WAFFEN[id].laenge / gr.x;
  if (id === 'alligator' && (!cfg.t || cfg.t === 'schwarz')) cfg = Object.assign({}, cfg, { t: 'oliv' }); // Oliv ist die Standardtarnung der Snipex Alligator
  quelle.updateMatrixWorld(true);
  const tarn = WAFFEN_TARN[cfg.t] || null, hatTarn = cfg.t && cfg.t !== 'schwarz', eigen = !!WAFFEN[id].eigen, art = cfg.t === 'wald' ? 'fleck' : cfg.t === 'sand' ? 'wueste' : cfg.t === 'oliv' ? 'oliv' : cfg.t === 'geschenk' ? 'geschenk' : TARN_DEF[cfg.t] ? cfg.t : null;
  quelle.traverse(o => { if (!o.isMesh) return; o.castShadow = false; const m = o.material = o.material.clone(); m.metalness = .2; m.roughness = .75; const hell = m.color.r * .3 + m.color.g * .6 + m.color.b * .1;
    if (art) { m.map = tarnMuster(art); m.color.setRGB(1, 1, 1); o.geometry = musterUV(o.geometry, 2.4 * WAFFEN[id].laenge / gr.x * o.getWorldScale(new THREE.Vector3()).x); } // Tarnmuster färbt die ganze Waffe
    else if (eigen && !hatTarn) { m.emissive.setRGB(0, 0, 0); return; } // eigenes Holz- und Metallbild behalten
    else if (eigen) { m.map = null; m.color.setHex(hell > .25 || cfg.t === 'geschenk' ? tarn[0] : tarn[1]); }
    else if (hell > .5) m.color.setHex(0x24282c); // helles Zielfernrohr dunkel färben
    else if (hatTarn && hell > .028) m.color.setHex(tarn[0]); else if (hatTarn && (cfg.t === 'gold' || cfg.t === 'geschenk')) m.color.setHex(cfg.t === 'geschenk' ? tarn[0] : tarn[1]);
    else m.color.multiplyScalar(2.4);
    if (!m.map && Math.max(m.color.r, m.color.g, m.color.b) < .05) m.color.setRGB(.05, .053, .058);
    m.emissive.copy(m.color).multiplyScalar(.1); if (m.map) m.emissiveMap = m.map; });
  quelle.position.set(-(box.min.x + gr.x * .36), -(box.min.y + gr.y * .42), -(box.min.z + box.max.z) / 2);
  const dreh = new THREE.Group(); dreh.add(quelle); dreh.scale.set(s, s * (WAFFEN[id].dick || 1), s * (WAFFEN[id].dick || 1)); dreh.rotation.y = Math.PI / 2; g.add(dreh);
  const vorn = gr.x * .64 * s, hintenL = gr.x * .36 * s, dunkel = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: .6 });
  // Punktwolke der Waffe im eigenen Maß: daraus Laufmündung und Querschnitte, damit Aufsätze wirklich am Modell sitzen
  g.updateMatrixWorld(true); let pts = wolken.get(id); if (!pts) { pts = []; const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), zf = rng(7); quelle.traverse(o => { if (!o.isMesh) return; const at = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : at.count;
      for (let i = 0; i + 2 < n; i += 3) { A.fromBufferAttribute(at, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld); B.fromBufferAttribute(at, ix ? ix.getX(i + 1) : i + 1).applyMatrix4(o.matrixWorld); C.fromBufferAttribute(at, ix ? ix.getX(i + 2) : i + 2).applyMatrix4(o.matrixWorld);
        const fl = B.clone().sub(A).cross(C.clone().sub(A)).length() / 2, k = Math.min(400, 1 + Math.ceil(fl / 4e-5)); for (let j = 0; j < k; j++) { let u = zf(), v = zf(); if (u + v > 1) { u = 1 - u; v = 1 - v; } pts.push(A.x + (B.x - A.x) * u + (C.x - A.x) * v, A.y + (B.y - A.y) * u + (C.y - A.y) * v, A.z + (B.z - A.z) * u + (C.z - A.z) * v); } } }); wolken.set(id, pts); }
  const schnitt = (z, d = .02) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0; for (let i = 0; i < pts.length; i += 3) if (Math.abs(pts[i + 2] - z) < d) { n++; if (pts[i] < x0) x0 = pts[i]; if (pts[i] > x1) x1 = pts[i]; if (pts[i + 1] < y0) y0 = pts[i + 1]; if (pts[i + 1] > y1) y1 = pts[i + 1]; } return n > 2 ? { x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, b: x1 - x0, h: y1 - y0 } : null; };
  let zVorn = 1e9; for (let i = 2; i < pts.length; i += 3) if (pts[i] < zVorn) zVorn = pts[i];
  const mund = schnitt(zVorn + .012, .014) || { cx: 0, cy: gr.y * .12 * s, b: .03, h: .03 }, laufY = mund.cy;
  if (cfg.m === 'daempfer') { // sitzt mittig auf der Mündung und überdeckt sie ein Stück, damit nichts übersteht
    const rad = Math.max(.02, Math.min(.034, Math.max(mund.b, mund.h) * .62)), lang = .2 + rad * 2, z = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, lang, 16), dunkel); z.rotation.x = Math.PI / 2; z.position.set(mund.cx, mund.cy, zVorn - lang / 2 + .045); g.add(z);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.06, rad * 1.06, .012, 16), new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: .5 })); ring.rotation.x = Math.PI / 2; ring.position.set(mund.cx, mund.cy, zVorn + .04); g.add(ring); }
  if (WAFFEN[id].eigen) { // Mosin-Nagant und Kar98k: Zielfernrohr mit zwei Ringmontagen auf dem Systemkasten
    const sl = schnitt(.03, .05) || { cx: 0, y1: laufY + .03 }, glas = new THREE.MeshStandardMaterial({ color: 0x18222c, roughness: .2, metalness: .3 }), yy = sl.y1 + .032, zf = new THREE.Group();
    const rohr = (r0, r1, l, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, l, 14), dunkel); m.rotation.x = Math.PI / 2; m.position.set(0, 0, z); zf.add(m); };
    rohr(.0125, .0125, .2, 0); rohr(.0125, .019, .045, -.12); rohr(.019, .019, .03, -.155); rohr(.017, .0125, .03, .112); rohr(.017, .017, .025, .138);
    for (const z of [-.171, .151]) { const l = new THREE.Mesh(new THREE.CircleGeometry(z < 0 ? .0175 : .0155, 14), glas); l.position.set(0, 0, z); if (z < 0) l.rotation.y = Math.PI; zf.add(l); }
    const turm = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .02, 10), dunkel); turm.position.set(0, .018, 0); zf.add(turm);
    for (const z of [-.06, .06]) { const fuss = new THREE.Mesh(new THREE.BoxGeometry(.014, .034, .014), dunkel); fuss.position.set(0, -.02, z); zf.add(fuss); const rg = new THREE.Mesh(new THREE.TorusGeometry(.0145, .004, 6, 14), dunkel); rg.position.set(0, 0, z); zf.add(rg); }
    zf.position.set(sl.cx, yy, .03); g.add(zf); }
  if (cfg.s === 'band') { const b = new THREE.Mesh(new THREE.PlaneGeometry(.03, .2), new THREE.MeshStandardMaterial({ color: 0xc2382a, side: THREE.DoubleSide })); b.position.set(.02, laufY - .1, -vorn * .8); b.rotation.y = .6; g.add(b); }
  else if (cfg.s === 'anhaenger') { const k = new THREE.Mesh(new THREE.IcosahedronGeometry(.018, 1), new THREE.MeshStandardMaterial({ color: 0xe0b83a, metalness: .8, roughness: .3 })); k.position.set(.03, -.08, .28); g.add(k); }
  else if (cfg.s === 'lichter') { // weihnachtliche Lichterkette um Waffe und Zielfernrohr
    const farben = [0xff3020, 0x30e040, 0xffd030, 0x3080ff], hinten = gr.x * .36 * s, kugel = new THREE.SphereGeometry(.011, 6, 5), draht = [];
    const kette = (z0, z1, rad, yy, n) => { for (let i = 0; i <= n; i++) { const t = i / n, a = t * n * .9, p = new THREE.Vector3(Math.cos(a) * rad, yy + Math.sin(a) * rad, z0 + (z1 - z0) * t); draht.push(p); const l = new THREE.Mesh(kugel, new THREE.MeshBasicMaterial({ color: farben[i % 4] })); l.position.copy(p); l.userData.licht = i; g.add(l); } };
    kette(hinten * .7, -vorn, .034, laufY, Math.round((vorn + hinten) / .05)); kette(.16, -.2, .045, laufY + .095, 9);
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(draht), new THREE.LineBasicMaterial({ color: 0x0c2a12 })));
  }
  else if (cfg.s === 'kerben') for (let i = 0; i < 5; i++) { const k = new THREE.Mesh(new THREE.BoxGeometry(.004, .04, .008), new THREE.MeshStandardMaterial({ color: 0xe8e2d0 })); k.position.set(.028, -.01, .2 + i * .025); g.add(k); }
  if (cfg.t === 'geschenk') { // Geschenkpapier: rote metallische Schnur läuft in Ringen und schräg um die Waffe, oben sitzt eine Schleife
    const schnur = new THREE.MeshStandardMaterial({ color: 0xe01822, metalness: .6, roughness: .2, emissive: 0x4a0408 });
    { const N = 72, hb = [], hh = [], mx = [], my = [], zz = []; let letzt = { cx: 0, cy: laufY, b: .03, h: .03 };
      for (let i = 0; i < N; i++) { const z = hintenL - .012 - (hintenL + vorn - .024) * i / (N - 1), sl = schnitt(z, .012) || letzt; letzt = sl; zz.push(z); hb.push(Math.min(.05, sl.b / 2)); hh.push(Math.min(.11, sl.h / 2)); mx.push(sl.cx); my.push(sl.cy); }
      const glatt = a => a.map((_, i) => { let su = 0, n = 0; for (let j = -3; j <= 3; j++) if (a[i + j] != null) { su += a[i + j]; n++; } return su / n; }), B = glatt(hb), H = glatt(hh), X = glatt(mx), Y = glatt(my), pk = [], windungen = Math.round(WAFFEN[id].laenge * 9);
      for (let i = 0; i < N * 6; i++) { const u = i / (N * 6 - 1), f = u * (N - 1), i0 = Math.min(N - 2, Math.floor(f)), t = f - i0, li = (a) => a[i0] + (a[i0 + 1] - a[i0]) * t, w = u * windungen * 6.2832; pk.push(new THREE.Vector3(li(X) + Math.cos(w) * (li(B) + .006), li(Y) + Math.sin(w) * (li(H) + .006), li(zz))); }
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pk), N * 14, .0042, 5, false), schnur)); }
    const ob = schnitt(hintenL - (hintenL + vorn) * .33, .022); if (ob) { const z = hintenL - (hintenL + vorn) * .33, sch = new THREE.Group(), auge = new THREE.TorusGeometry(.026, .0045, 6, 14);
      for (const sgn of [-1, 1]) { const o = new THREE.Mesh(auge, schnur); o.position.set(sgn * .03, .014, 0); o.rotation.set(Math.PI / 2 - .9, 0, sgn * .45); o.scale.set(1.25, .7, 1); sch.add(o); const e = new THREE.Mesh(new THREE.CylinderGeometry(.004, .003, .06, 6), schnur); e.position.set(sgn * .018, -.012, .02); e.rotation.set(.9, 0, sgn * .5); sch.add(e); }
      const kn = new THREE.Mesh(new THREE.SphereGeometry(.009, 8, 6), schnur); sch.add(kn); sch.position.set(ob.cx, ob.y1 + .012, z); g.add(sch); }
  }
  return g;
}

// Schmuck am Anzug aus denselben Fotos wie die Umgebung (Grasbüschel, Tannenzweige)
const dekoTex = {}; const dekoLader = new THREE.TextureLoader();
function dekoMat(art, schnee) { const key = art + (schnee ? 's' : ''); if (dekoTex[key]) return dekoTex[key]; const m = new THREE.MeshLambertMaterial({ alphaTest: .35, side: THREE.DoubleSide, color: art === 'farn' ? 0x9fd070 : 0xffffff });
  dekoLader.load(art === 'kiefer' ? './tex/tanne_a_s.webp' : './tex/gras.webp', t => { t.colorSpace = THREE.SRGBColorSpace; m.map = schnee ? weissTextur(t, .6) : t; m.needsUpdate = true; }); return dekoTex[key] = m; }
// Tarnmuster für Waffen: Flecktarn (Wald) und US-Wüstentarn mit sechs Farben, 1982–1995 (Sand)
const musterCache = {};
// Tarnmuster moderner Armeen: [Bauart, Farben (Grund, zwei Flächenfarben, dunkler Akzent, zwei Tupfer), Name de, Name en]
export const TARN_DEF = {
  multicam: ['multi', ['#a59c7c', '#6c7450', '#4d583a', '#8a6e4e', '#dbd2b2', '#3d3327'], 'MultiCam', 'MultiCam'],
  mtp: ['multi', ['#b3a77e', '#5e7045', '#3c4a2f', '#7a5a3d', '#dcd3ad', '#30271d'], 'MTP (Großbritannien)', 'MTP (UK)'],
  mcschwarz: ['multi', ['#2c2e30', '#1c1d1f', '#3c3e41', '#242628', '#484b4e', '#0f1011'], 'MultiCam Black', 'MultiCam Black'],
  mcalpin: ['multi', ['#e8eae9', '#ccd2d1', '#f5f6f5', '#b6bebe', '#ffffff', '#98a2a3'], 'MultiCam Alpine', 'MultiCam Alpine'],
  marpatw: ['digital', ['#5e5c3e', '#46583a', '#6d5539', '#1d1e19', '#a59c78', '#1d1e19']], marpatd: ['digital', ['#c8b591', '#a58b67', '#dbceae', '#8a7355', '#dbceae', '#8a7355']],
  cadpat: ['digital', ['#5c7a3b', '#3b5a2b', '#7a5a3a', '#1b2315', '#5c7a3b', '#1b2315']], ucp: ['digital', ['#a8ac9a', '#8b9280', '#cacdbe', '#70776a', '#cacdbe', '#70776a']],
  aor1: ['digital', ['#cab58b', '#b19b71', '#ded1af', '#9b8661', '#ded1af', '#9b8661']], aor2: ['digital', ['#6b7b4b', '#4b5f39', '#8b8559', '#394a2d', '#8b8559', '#394a2d']],
  emr: ['digitalfein', ['#5b6b3b', '#3b4b2b', '#7b6b46', '#191e15', '#5b6b3b', '#191e15']],
  m81: ['fleckgross', ['#4f5d38', '#6a5236', '#b8a67a', '#191915']], dpm: ['pinsel', ['#b39a62', '#4c6a34', '#6a4a30', '#1b1b17']], cce: ['fleckgross', ['#7d8a52', '#6a4c30', '#4f5d38', '#191915']],
  vegetato: ['fleckklein', ['#6f7a48', '#4a3a28', '#9a8a5a', '#2a3220']], dcu: ['bahnen', ['#c9b48e', '#a98a62', '#e0d2b0', '#a98a62']],
  tiger: ['streifen', ['#5a6a3a', '#191915', '#7a6a42', '#3a4a2a']], m90: ['splitter', ['#4a6a3a', '#2f4a30', '#b0a56a', '#1e2a3a']],
  kryptek: ['waben', ['#8a8262', '#5f5a44', '#3f4a34', '#2a2a24']], atacs: ['verwischt', ['#a59a7a', '#7f7a5a', '#5f6a4a', '#c0b796']] };
{ const n = { marpatw: ['MARPAT Wald', 'MARPAT Woodland'], marpatd: ['MARPAT Wüste', 'MARPAT Desert'], cadpat: ['CADPAT (Kanada)', 'CADPAT (Canada)'], ucp: ['UCP (US Army)', 'UCP (US Army)'], aor1: ['AOR1 (US Navy)', 'AOR1 (US Navy)'], aor2: ['AOR2 (US Navy)', 'AOR2 (US Navy)'], emr: ['EMR (Russland)', 'EMR (Russia)'], m81: ['M81 Woodland', 'M81 Woodland'], dpm: ['DPM (Großbritannien)', 'DPM (UK)'], cce: ['CCE (Frankreich)', 'CCE (France)'], vegetato: ['Vegetato (Italien)', 'Vegetato (Italy)'], dcu: ['DCU Wüste (3 Farben)', 'DCU desert (3 colour)'], tiger: ['Tigerstripe', 'Tigerstripe'], m90: ['M90 (Schweden)', 'M90 (Sweden)'], kryptek: ['Kryptek', 'Kryptek'], atacs: ['A-TACS', 'A-TACS'] }; for (const k in n) TARN_DEF[k].push(...n[k]);
  for (const k in TARN_DEF) WAFFEN_TARN[k] = [parseInt(TARN_DEF[k][1][0].slice(1), 16), parseInt(TARN_DEF[k][1][1].slice(1), 16)]; }
export const TARN_LISTE = Object.keys(TARN_DEF).map(k => [k, 15, TARN_DEF[k][2], TARN_DEF[k][3]]);
function gitterRauschen(R, n) { const v = new Float32Array(n * n); for (let i = 0; i < v.length; i++) v[i] = R(); return (x, y) => { x = (((x % 1) + 1) % 1) * n; y = (((y % 1) + 1) % 1) * n; const x0 = Math.floor(x) % n, y0 = Math.floor(y) % n, fx = x - Math.floor(x), fy = y - Math.floor(y), sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), x1 = (x0 + 1) % n, y1 = (y0 + 1) % n, a = v[y0 * n + x0], b = v[y0 * n + x1], c = v[y1 * n + x0], d = v[y1 * n + x1]; return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; }; }
function rauschMuster(x, G, R, typ, pal) {
  const rgb = pal.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]), d = x.createImageData(G, G), p = d.data;
  const F = { digital: [7, 9, 0, 8], digitalfein: [10, 12, 0, 5], fleckgross: [4, 6, .16, 0], fleckklein: [9, 11, .1, 0], pinsel: [5, 7, .1, 0], bahnen: [3, 3, .12, 0], multi: [4, 9, .12, 0], waben: [4, 7, .1, 0], verwischt: [6, 9, .14, 0], streifen: [3, 6, .1, 0], splitter: [1, 6, 0, 0] }[typ];
  const N1 = gitterRauschen(R, F[0]), N1b = gitterRauschen(R, F[0] * 2), N2 = gitterRauschen(R, F[1]), N3 = gitterRauschen(R, 26), Wa = gitterRauschen(R, 5), Wb = gitterRauschen(R, 5), zelle = F[3];
  const punkte = typ === 'splitter' ? Array.from({ length: 44 }, (_, i) => [R(), R(), i % 7 === 0 ? 3 : i % 3 === 0 ? 2 : i % 2]) : null;
  for (let py = 0; py < G; py++) for (let px = 0; px < G; px++) {
    let u = (zelle ? Math.floor(px / zelle) * zelle : px) / G, v = (zelle ? Math.floor(py / zelle) * zelle : py) / G, c;
    const wu = u + (Wa(u, v) - .5) * F[2], wv = v + (Wb(u, v) - .5) * F[2];
    if (typ === 'splitter') { let best = 9, bi = 0; for (const q of punkte) { let dx = Math.abs(u - q[0]), dy = Math.abs(v - q[1]); if (dx > .5) dx = 1 - dx; if (dy > .5) dy = 1 - dy; const dd = Math.abs(dx) * 1.0 + Math.abs(dy) * .8 + Math.abs(dx - dy) * .35; if (dd < best) { best = dd; bi = q[2]; } } c = rgb[bi]; }
    else if (typ === 'streifen') { const s = Math.sin((wv * 13 + (N1(wu, wv) - .5) * 3.2) * 6.2832), n2 = N2(wu * 2, wv); c = s > .3 ? rgb[1] : s < -.62 ? rgb[2] : n2 > .7 ? rgb[3] : rgb[0]; }
    else { const ax = typ === 'multi' || typ === 'bahnen' ? 1 : typ === 'pinsel' ? 1 : 2, ay = typ === 'multi' ? 3 : typ === 'bahnen' ? 4 : typ === 'pinsel' ? 3 : 2;
      const qu = typ === 'pinsel' ? wu + wv : wu, n1 = N1(qu * ax, wv * ay) * .65 + N1b(qu * ax, wv * ay) * .35 + (zelle ? (N3(u * 7, v * 7) - .5) * .16 : 0), n2 = N2(wu * (typ === 'multi' ? 1 : 2), wv * (typ === 'multi' ? 3 : 2)) + (zelle ? (N3(u * 5 + .3, v * 5) - .5) * .14 : 0), n3 = N3(wu, wv * (typ === 'multi' ? 2 : 1));
      let i = n1 < .43 ? 0 : n1 < .56 ? 1 : 2; if (typ === 'bahnen') i = n1 < .4 ? 0 : n1 < .6 ? 2 : 1; else if (n2 > (typ === 'multi' ? .66 : .68)) i = 3;
      if (typ === 'multi') { if (n3 > .78) i = 4; else if (n3 < .17) i = 5; } else if (rgb.length > 4 && zelle) { if (n3 > .8) i = 4; }
      c = rgb[Math.min(i, rgb.length - 1)];
      if (typ === 'multi' && i < 3) { const k = i === 0 ? (n1 - .36) / .07 : i === 1 ? (n1 - .5) / .06 : 1, t = Math.max(0, Math.min(1, k)), o = rgb[Math.min(i + 1, 2)]; if (i < 2) c = [c[0] + (o[0] - c[0]) * t * .55, c[1] + (o[1] - c[1]) * t * .55, c[2] + (o[2] - c[2]) * t * .55]; } }
    const j = (py * G + px) * 4; p[j] = c[0]; p[j + 1] = c[1]; p[j + 2] = c[2]; p[j + 3] = 255; }
  x.putImageData(d, 0, 0);
  if (typ === 'verwischt') { try { x.filter = 'blur(5px)'; for (const ox of [0, G, -G]) for (const oy of [0, G, -G]) x.drawImage(x.canvas, ox, oy); x.filter = 'none'; } catch (e) { } }
  if (typ === 'waben') { x.strokeStyle = 'rgba(22,22,18,.6)'; x.lineWidth = 1.6; const r = 512 / 30 / 1.5, h = r * Math.sqrt(3) / 2; for (let zy = -1; zy < G / h + 1; zy++) for (let zx = -1; zx < G / (r * 3) + 1; zx++) { const cx = zx * r * 3 + (zy & 1 ? r * 1.5 : 0), cy = zy * h; x.beginPath(); for (let k = 0; k < 7; k++) { const a = k * Math.PI / 3, qx = cx + Math.cos(a) * r, qy = cy + Math.sin(a) * r; k ? x.lineTo(qx, qy) : x.moveTo(qx, qy); } x.stroke(); } }
}
export function tarnMuster(art) {
  if (musterCache[art]) return musterCache[art]; const G = 512, c = document.createElement('canvas'); c.width = c.height = G; const x = c.getContext('2d'), R = rng(art === 'fleck' ? 41 : art === 'wueste' ? 43 : 47);
  const rund = fn => { for (const ox of [0, G, -G]) for (const oy of [0, G, -G]) fn(ox, oy); }; // kachelbar: alles auch über die Ränder zeichnen
  const klecks = (px, py, g, streck, dreh) => rund((ox, oy) => { x.beginPath(); x.ellipse(px + ox, py + oy, g, g * streck, dreh, 0, 7); x.fill(); });
  if (TARN_DEF[art]) rauschMuster(x, G, rng(50 + Object.keys(TARN_DEF).indexOf(art)), TARN_DEF[art][0], TARN_DEF[art][1]);
  else if (art === 'fleck') { // Flecktarn: fünf Farben, kleine runde Punkte, die sich zu Flecken ballen und an den Rändern ausfransen
    x.fillStyle = '#5f6b3c'; x.fillRect(0, 0, G, G);
    const haufen = (farbe, n, kern, streu, punkte) => { x.fillStyle = farbe; for (let i = 0; i < n; i++) { const cx = R() * G, cy = R() * G, dreh = R() * 3.14, lang = 1.3 + R() * 1.4; klecks(cx, cy, kern * (.6 + R() * .7), .55 + R() * .35, dreh);
      for (let j = 0; j < punkte; j++) { const a = R() * 6.283, d = Math.sqrt(R()) * streu, ux = Math.cos(a) * d * lang, uy = Math.sin(a) * d, px = cx + ux * Math.cos(dreh) - uy * Math.sin(dreh), py = cy + ux * Math.sin(dreh) + uy * Math.cos(dreh); klecks(px, py, 2.2 + R() * 4.2 * (1 - d / streu * .6), .7 + R() * .3, R() * 3); } } };
    haufen('#2f4526', 46, 15, 30, 26); haufen('#7a3d26', 30, 11, 24, 20); haufen('#8e9662', 34, 10, 26, 24); haufen('#14170f', 40, 7, 18, 16); haufen('#2f4526', 30, 5, 16, 14); haufen('#5f6b3c', 26, 4, 14, 12);
  } else if (art === 'wueste') { // US-Wüstentarn mit sechs Farben (1982–1995): breite wellige Bahnen in zwei Brauntönen und Hellsand, darüber schwarze Kiesel mit weißem Rand
    x.fillStyle = '#c4a97a'; x.fillRect(0, 0, G, G);
    const bahn = (farbe, n, dick) => { x.strokeStyle = farbe; x.lineCap = 'round'; x.lineJoin = 'round'; for (let i = 0; i < n; i++) { const y0 = R() * G, ph = R() * 6.28, am = 18 + R() * 34, la = 2 + Math.floor(R() * 2), x0 = R() * G, len = G * (.45 + R() * .5); rund((ox, oy) => { for (let k = 0; k < 2; k++) { x.lineWidth = dick * (k ? .55 : 1) * (.7 + R() * .1); x.beginPath(); for (let u = 0; u <= 1.001; u += .04) { const px = x0 + u * len + ox, py = y0 + Math.sin(u * 6.283 * la * .5 + ph) * am + (k ? dick * .5 * Math.sin(u * 9 + ph) : 0) + oy; u ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); } }); } };
    bahn('#dccba2', 7, 54); bahn('#8c6a45', 7, 46); bahn('#6b4c31', 6, 26); bahn('#dccba2', 4, 22);
    for (let i = 0; i < 34; i++) { const cx = R() * G, cy = R() * G, n = 2 + Math.floor(R() * 5); for (let j = 0; j < n; j++) { const px = cx + (R() - .5) * 46, py = cy + (R() - .5) * 46, g = 2.6 + R() * 3.4, dr = R() * 3, st = .6 + R() * .3; x.fillStyle = '#efe6cf'; klecks(px + g * .45, py + g * .4, g * 1.05, st, dr); x.fillStyle = '#18130e'; klecks(px, py, g, st, dr); } }
  } else if (art === 'geschenk') { // helles Geschenkpapier mit dunkelgrünen Streifen und feinen goldenen Linien
    x.fillStyle = '#e8e0cc'; x.fillRect(0, 0, G, G); x.save(); x.translate(G / 2, G / 2); x.rotate(Math.PI / 4); x.translate(-G, -G);
    const tt = G * Math.SQRT1_2 / 4; for (let i = 0; i < 24; i++) { const px = i * tt; x.fillStyle = '#0f4a22'; x.fillRect(px, 0, tt * .34, G * 2); x.fillStyle = '#d9b64a'; x.fillRect(px + tt * .34, 0, tt * .035, G * 2); x.fillRect(px - tt * .035, 0, tt * .035, G * 2); x.fillStyle = 'rgba(15,74,34,.5)'; x.fillRect(px + tt * .64, 0, tt * .05, G * 2); } x.restore();
  } else { // Oliv: von Hand gesprühter Anstrich mit weichen dunklen und hellen Wolken und Streifen
    x.fillStyle = '#4b5333'; x.fillRect(0, 0, G, G); try { x.filter = 'blur(9px)'; } catch (e) { }
    for (const [farbe, n] of [['rgba(38,44,26,.75)', 26], ['rgba(104,108,66,.6)', 20], ['rgba(70,58,38,.55)', 14]]) { x.fillStyle = farbe; for (let i = 0; i < n; i++) klecks(R() * G, R() * G, 16 + R() * 30, .25 + R() * .3, .5 + (R() - .5) * .7); }
    x.filter = 'none';
  }
  { const d = x.getImageData(0, 0, G, G), p = d.data; for (let i = 0; i < p.length; i += 4) { const n = (R() - .5) * 16; p[i] += n; p[i + 1] += n; p[i + 2] += n; } x.putImageData(d, 0, 0); } // feines Stoffkorn
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return musterCache[art] = t;
}
function musterUV(geo, k) { const g = geo.clone(), p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) + p.getZ(i) * .6) * k; uv[i * 2 + 1] = (p.getY(i) - p.getZ(i) * .6) * k; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }
const KNOCHEN = [ // Name, Länge in Metern, Radius, Anzahl Fasern
  ['Hips', .1, .2, 16], ['Spine', .11, .2, 18], ['Spine1', .12, .21, 22], ['Spine2', .16, .22, 26], ['Head', .2, .12, 20],
  ['LeftArm', .27, .075, 12], ['LeftForeArm', .26, .06, 10], ['RightArm', .27, .075, 12], ['RightForeArm', .26, .06, 10],
  ['LeftUpLeg', .42, .1, 18], ['LeftLeg', .42, .08, 16], ['RightUpLeg', .42, .1, 18], ['RightLeg', .42, .08, 16]];
const blatt = new THREE.PlaneGeometry(1, 1), stab = new THREE.BoxGeometry(1, 1, 1), kegel = new THREE.ConeGeometry(1, 1, 5), yAchse = new THREE.Vector3(0, 1, 0);
const rotRing = new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: .85, depthTest: false, side: THREE.DoubleSide });

export function baueSkinFigur(seed, look) {
  const R = rng(seed + 99), P = ANZUG_FARBEN[look && look.f] || ANZUG_FARBEN.wald, deko = (look && look.d) || [];
  const f = () => new THREE.Color(P[Math.floor(R() * P.length)]).multiplyScalar(.8 + R() * .35), fx = hex => new THREE.Color(hex).multiplyScalar(.8 + R() * .35);
  const grp = new THREE.Group(), fig = klone(M.ghillie), geos = [], mats = [];
  // Uniform in der Anzugfarbe einfärben
  const ton = new THREE.Color(P[0]).lerp(new THREE.Color(P[P.length - 1]), .5); const hl = Math.max(ton.r, ton.g, ton.b); ton.multiplyScalar(.95 / hl);
  ton.lerp(new THREE.Color(0xffffff), .25); // der Stoff hat ein eigenes Tarnmuster, die Farbwahl tönt es
  fig.traverse(o => { if (o.isMesh) { const m = o.material = o.material.clone(); if (m.map && look && look.f === 'schnee') { m.map = weissTextur(m.map, .9); m.color.setRGB(1.02, 1.04, 1.08); } else if (m.map) m.color.copy(ton).lerp(new THREE.Color(0xd8cfa8), .3).multiplyScalar(1.6); else m.color.copy(f()).multiplyScalar(look && look.f === 'schnee' ? 1.05 : .8); m.roughness = 1; m.metalness = 0; mats.push(m); o.frustumCulled = false; } });
  const kn = n => fig.getObjectByName('mixamorig' + n);
  for (const [name, meter, rad, anz] of KNOCHEN) {
    const b = kn(name); if (!b) continue;
    const kind = b.children.find(c => c.isBone); const dir = kind ? kind.position.clone() : new THREE.Vector3(0, meter, 0), len = dir.length() || meter, u = kind ? len / meter : 1; dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(yAchse, dir), basis = new THREE.Matrix4().makeRotationFromQuaternion(q), teile = [];
    const dazu = (g, m, c) => teile.push({ g, m: basis.clone().multiply(m), c });
    for (let i = 0; i < 0 * anz; i++) { // der Ghillie-Anzug bringt eigene Fransen mit
      const a = R() * 6.2832, t = R(), l = (.28 + R() * .3) * u, w = (.16 + R() * .12) * u, r0 = rad * u * (.9 + R() * .3);
      dazu(blatt, M4(Math.cos(a) * r0, t * len - l * .2, Math.sin(a) * r0, (R() - .5) * .7, Math.PI / 2 - a + (R() - .5) * .8, (R() - .5) * .6, w, -l, 1), f()); }
    if (/^Spine/.test(name)) { // Schmuck am Rücken (-z des Knochens)
      const n3 = k => Math.ceil(k / 3), rz = () => -(rad + .05) * u;
      const foto = (art, anz, br, la) => { const gl = []; for (let i = 0; i < anz; i++) { const l = la * (.8 + R() * .5) * u, g = blatt.clone(); g.applyMatrix4(basis.clone().multiply(M4((R() - .5) * .42 * u, R() * len, rz() - l * .45, -Math.PI / 2 + (R() - .5) * .8, (R() - .5) * .8, R() * 6, br * u, l, 1))); gl.push(g); } const mg = mergeGeometries(gl); geos.push(mg); b.add(new THREE.Mesh(mg, dekoMat(art, look && look.f === 'schnee'))); };
      if (deko.includes('gras')) foto('gras', n3(10), .42, .46);
      if (deko.includes('farn')) foto('farn', n3(7), .5, .38);
      if (deko.includes('kiefer')) foto('kiefer', n3(8), .34, .5);
      if (deko.includes('laub') && M.deko && M.deko.laub) { for (let i = 0; i < 2; i++) { const d = M.deko.laub, me = new THREE.Mesh(d.geo, d.mat); me.position.copy(new THREE.Vector3((R() - .5) * .35 * u, R() * len, rz() - .02 * u).applyMatrix4(basis)); me.rotation.set(R() * 6, R() * 6, R() * 6); me.scale.setScalar((.26 + R() * .14) * u); b.add(me); } }
      else if (deko.includes('laub')) for (let i = 0; i < n3(22); i++) dazu(blatt, M4((R() - .5) * .45 * u, R() * len, rz() - R() * .06 * u, -Math.PI / 2 + (R() - .5) * 1.4, 0, R() * 6, .13 * u, .13 * u, 1), fx(R() < .5 ? 0x8a6a34 : 0xa38a3a));
    }
    if (teile.length) { const geo = verschmelze(teile); geos.push(geo); b.add(new THREE.Mesh(geo, faserMaterial())); }
    if (/^Spine2/.test(name)) { const fest = [];
      if (false) for (let i = 0; i < 7; i++) fest.push({ g: kegel, m: basis.clone().multiply(M4((R() - .5) * .4 * u, (R() - .6) * .4 * u, -(rad + .08) * u, (R() - .5) * 1.2, R() * 6, Math.PI / 2 + (R() - .5), .07 * u, .42 * u, .07 * u)), c: fx(0x2f4a2b) });
      if (deko.includes('aeste') && M.deko && M.deko.aeste) { for (let i = 0; i < 5; i++) { const d = M.deko.aesteAlle[i % 3], me = new THREE.Mesh(d.geo, M.deko.aeste.mat); me.castShadow = true; me.position.copy(new THREE.Vector3((R() - .5) * .34 * u, (R() - .5) * .4 * u, -(rad + .05) * u).applyMatrix4(basis)); me.rotation.set((R() - .5) * .9, R() * 6.28, (R() - .5) * .9); me.scale.setScalar((.5 + R() * .3) * u); b.add(me); } }
      else if (deko.includes('aeste')) for (let i = 0; i < 6; i++) fest.push({ g: stab, m: basis.clone().multiply(M4((R() - .5) * .4 * u, (R() - .6) * .4 * u, -(rad + .08) * u, (R() - .5) * .8, R() * 6, Math.PI / 2 + (R() - .5) * .8, .03 * u, (.5 + R() * .3) * u, .03 * u)), c: fx(0x5b4a3a) });
      if (fest.length) { const gf = verschmelze(fest); geos.push(gf); b.add(new THREE.Mesh(gf, new THREE.MeshLambertMaterial({ vertexColors: true }))); } }
  }
  grp.add(fig);
  const fleck = new THREE.Mesh(new THREE.CircleGeometry(1, 16), fleckMat); fleck.rotation.x = -Math.PI / 2; fleck.position.y = .04; fleck.scale.set(.55, 1.15, 1); grp.add(fleck);
  if (look && look.f === 'schnee') fleck.visible = false; // im Schnee keine dunkle Platte unter der Figur
  const ring = new THREE.Mesh(new THREE.RingGeometry(.75, .95, 24), rotRing); ring.rotation.x = -Math.PI / 2; ring.position.y = .5; ring.renderOrder = 9; ring.visible = false; grp.add(ring);
  const mixer = new THREE.AnimationMixer(fig), akt = {};
  for (const k of ['ruhe', 'vor', 'tod', 'stehen']) { akt[k] = mixer.clipAction(M.clips[k]); akt[k].play(); akt[k].setEffectiveWeight(0); }
  akt.ruhe.timeScale = .4; // ruhiges Atmen
  akt.tod.setLoop(THREE.LoopOnce, 1); akt.tod.clampWhenFinished = true;
  mixer.setTime(R() * 3);
  const gew = { ruhe: 1, vor: 0, tod: 0, stehen: 0 }; let h0 = 0, tot = false, warTot = false, phi = 0;
  const beinL = kn('LeftUpLeg'), beinR = kn('RightUpLeg'), knieL = kn('LeftLeg'), knieR = kn('RightLeg'), armL = kn('LeftArm'), armR = kn('RightArm'), huefte = kn('Hips');
  function animiere(dt, v) {
    const geht = v > .08, ziel = tot ? 'tod' : h0 === 2 ? 'stehen' : geht ? 'vor' : 'ruhe', t = Math.min(1, dt * 7);
    if (tot && !warTot) { akt.tod.reset(); akt.tod.play(); } warTot = tot;
    for (const k in gew) { gew[k] += ((k === ziel ? 1 : 0) - gew[k]) * t; akt[k].setEffectiveWeight(gew[k]); }
    akt.vor.timeScale = geht ? Math.max(.6, v / .75) : 1;
    mixer.update(dt);
    if (h0 === 2 && !tot && geht) { // Sprint: Beine und Arme schwingen über der Standpose
      phi += v * dt * 2.1; const s = Math.sin(phi), w = gew.stehen;
      beinL.rotation.x += -s * .95 * w; beinR.rotation.x += s * .95 * w; knieL.rotation.x += Math.max(0, -s) * 1.1 * w + .15 * w; knieR.rotation.x += Math.max(0, s) * 1.1 * w + .15 * w;
      armL.rotation.x += s * .8 * w; armR.rotation.x += -s * .8 * w; huefte.rotation.x += .18 * w;
    }
    const lg = h0 === 0 || tot; fleck.scale.set(lg ? .85 : .45, lg ? 1.45 : .45, 1); ring.position.y = lg ? .5 : 1.9; ring.rotation.z += dt * 2;
  }
  animiere(0, 0);
  return { grp, knochen: kn, animiere, haltung(h) { h0 = h === 2 ? 2 : 0; }, setzeTot(v) { tot = v; }, umrandung(v) { ring.visible = v; for (const m of mats) { m.emissive.setHex(v ? 0xff2010 : 0); m.emissiveIntensity = v ? .7 : 0; } }, weg() { mixer.stopAllAction(); geos.forEach(e => e.dispose()); mats.forEach(m => m.dispose()); } };
}

// Der Schütze im Turm: Soldat in Zielhaltung mit seinem Gewehr
export function baueSchuetzenModell(waffenCfg) {
  const grp = new THREE.Group(), fig = klone(M.figur); fig.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; } }); grp.add(fig);
  const mixer = new THREE.AnimationMixer(fig); mixer.clipAction(M.clips.ziel).play();
  const w = baueWaffenModell(waffenCfg); if (w) grp.add(w);
  const hr = fig.getObjectByName('mixamorigRightHand'), hl = fig.getObjectByName('mixamorigLeftHand'), a = new THREE.Vector3(), b = new THREE.Vector3(), r = new THREE.Vector3(), mLook = new THREE.Matrix4(), oben = new THREE.Vector3(0, 1, 0);
  function halte() { // Gewehr in die Hände legen: Griff in der rechten Hand, Lauf über die linke Hand hinaus
    if (!w || !hr || !hl) return; grp.updateMatrixWorld(true);
    grp.worldToLocal(hr.getWorldPosition(a)); grp.worldToLocal(hl.getWorldPosition(b)); r.subVectors(b, a).normalize();
    w.position.copy(a).addScaledVector(r, .06); w.position.y += .055; w.quaternion.setFromRotationMatrix(mLook.lookAt(a, b.copy(a).add(r), oben));
  }
  mixer.update(0); halte();
  const mRel = new THREE.Matrix4(), mW = new THREE.Matrix4(), mI = new THREE.Matrix4(); let hand = false;
  const o = { grp, fig, waffe: w, knochen: n => fig.getObjectByName('mixamorig' + n), frei: false, nach: null,
    einhand(an) { if (an && w && hr) { grp.updateMatrixWorld(true); w.updateMatrixWorld(true); mRel.copy(hr.matrixWorld).invert().multiply(w.matrixWorld); } hand = !!an && !!w && !!hr; },
    tick(dt) { mixer.update(dt); if (o.nach) o.nach(dt); if (hand) { grp.updateMatrixWorld(true); mW.multiplyMatrices(hr.matrixWorld, mRel); mI.copy(grp.matrixWorld).invert().multiply(mW); mI.decompose(w.position, w.quaternion, w.scale); } else if (!o.frei) halte(); } };
  return o;
}
