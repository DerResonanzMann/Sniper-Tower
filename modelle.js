// Sniper Tower – geladene Modelle: Soldat mit Mixamo-Animationen und die Scharfschützengewehre
import * as THREE from './lib/three.module.js';
import { mergeGeometries } from './lib/BufferGeometryUtils.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { clone as klone } from './lib/SkeletonUtils.js';
import { verschmelze, M4, faserMaterial, fleckMat, ANZUG_FARBEN, WAFFEN_TARN } from './grafik.js';
import { rng } from './logik.js';

export const WAFFEN = { l118a1: { name: 'L118A1', laenge: 1.18 }, m200: { name: 'CheyTac M200', laenge: 1.35 }, mrad: { name: 'Barrett MRAD ELR', laenge: 1.42 }, truvelo: { name: 'Truvelo 20 mm', laenge: 1.8 }, alligator: { name: 'Snipex Alligator', laenge: 2.0 } };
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
export async function ladeWaffe(id) {
  if (!WAFFEN[id]) id = 'l118a1';
  if (!M.waffen[id]) { const g = await lade('./modelle/waffe_' + id + '.glb'); g.scene.updateMatrixWorld(true); const ers = [];
    g.scene.traverse(o => { if (o.isSkinnedMesh) ers.push(o); }); // Rig wird nicht gebraucht: in starre Netze umwandeln (sonst geht es beim Klonen kaputt)
    for (const o of ers) { const geo = o.geometry.clone(); geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight'); const m = new THREE.Mesh(geo, o.material); m.name = o.name; m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); o.parent.add(m); o.parent.remove(o); }
    M.waffen[id] = g.scene; }
  return id;
}

// Gewehr als Gruppe: Lauf zeigt nach -z, Ursprung am Griff, echte Länge in Metern
export function baueWaffenModell(cfg) {
  const id = cfg && M.waffen[cfg.w] ? cfg.w : null; if (!id) return null;
  const quelle = M.waffen[id].clone(true), g = new THREE.Group(), box = new THREE.Box3().setFromObject(quelle), gr = box.getSize(new THREE.Vector3()), s = WAFFEN[id].laenge / gr.x;
  if (id === 'alligator' && (!cfg.t || cfg.t === 'schwarz')) cfg = Object.assign({}, cfg, { t: 'oliv' }); // Oliv ist die Standardtarnung der Snipex Alligator
  const tarn = WAFFEN_TARN[cfg.t] || null, hatTarn = cfg.t && cfg.t !== 'schwarz';
  quelle.traverse(o => { if (!o.isMesh) return; o.castShadow = false; const m = o.material = o.material.clone(); m.metalness = .2; m.roughness = .75; const hell = m.color.r * .3 + m.color.g * .6 + m.color.b * .1;
    if (hell > .5) m.color.setHex(0x24282c); // helles Zielfernrohr dunkel färben
    else if (hatTarn && hell > .028 && (cfg.t === 'wald' || cfg.t === 'sand' || cfg.t === 'oliv')) { m.map = tarnMuster(cfg.t === 'wald' ? 'fleck' : cfg.t === 'sand' ? 'wueste' : 'oliv'); m.color.setRGB(1, 1, 1); o.geometry = musterUV(o.geometry, 55 / (WAFFEN[id].laenge / gr.x * 100)); }
    else if (hatTarn && hell > .028) m.color.setHex(tarn[0]); else if (hatTarn && (cfg.t === 'gold' || cfg.t === 'geschenk')) m.color.setHex(cfg.t === 'geschenk' ? tarn[0] : tarn[1]);
    else m.color.multiplyScalar(2.4);
    if (!m.map && Math.max(m.color.r, m.color.g, m.color.b) < .05) m.color.setRGB(.05, .053, .058);
    m.emissive.copy(m.color).multiplyScalar(.1); if (m.map) m.emissiveMap = m.map; });
  quelle.position.set(-(box.min.x + gr.x * .36), -(box.min.y + gr.y * .42), -(box.min.z + box.max.z) / 2);
  const dreh = new THREE.Group(); dreh.add(quelle); dreh.scale.setScalar(s); dreh.rotation.y = Math.PI / 2; g.add(dreh);
  const vorn = gr.x * .64 * s, laufY = gr.y * .12 * s, dunkel = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: .6 });
  if (cfg.m === 'daempfer') { const z = new THREE.Mesh(new THREE.CylinderGeometry(.028, .028, .24, 12), dunkel); z.rotation.x = Math.PI / 2; z.position.set(0, laufY, -vorn - .1); g.add(z); }
  else if (cfg.m === 'bremse') { const z = new THREE.Mesh(new THREE.BoxGeometry(.05, .04, .08), dunkel); z.position.set(0, laufY, -vorn - .03); g.add(z); }
  if (cfg.s === 'band') { const b = new THREE.Mesh(new THREE.PlaneGeometry(.03, .2), new THREE.MeshStandardMaterial({ color: 0xc2382a, side: THREE.DoubleSide })); b.position.set(.02, laufY - .1, -vorn * .8); b.rotation.y = .6; g.add(b); }
  else if (cfg.s === 'anhaenger') { const k = new THREE.Mesh(new THREE.IcosahedronGeometry(.018, 1), new THREE.MeshStandardMaterial({ color: 0xe0b83a, metalness: .8, roughness: .3 })); k.position.set(.03, -.08, .28); g.add(k); }
  else if (cfg.s === 'lichter') { // weihnachtliche Lichterkette um Waffe und Zielfernrohr
    const farben = [0xff3020, 0x30e040, 0xffd030, 0x3080ff], hinten = gr.x * .36 * s, kugel = new THREE.SphereGeometry(.011, 6, 5), draht = [];
    const kette = (z0, z1, rad, yy, n) => { for (let i = 0; i <= n; i++) { const t = i / n, a = t * n * .9, p = new THREE.Vector3(Math.cos(a) * rad, yy + Math.sin(a) * rad, z0 + (z1 - z0) * t); draht.push(p); const l = new THREE.Mesh(kugel, new THREE.MeshBasicMaterial({ color: farben[i % 4] })); l.position.copy(p); l.userData.licht = i; g.add(l); } };
    kette(hinten * .7, -vorn, .034, laufY, Math.round((vorn + hinten) / .05)); kette(.16, -.2, .045, laufY + .095, 9);
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(draht), new THREE.LineBasicMaterial({ color: 0x0c2a12 })));
  }
  else if (cfg.s === 'kerben') for (let i = 0; i < 5; i++) { const k = new THREE.Mesh(new THREE.BoxGeometry(.004, .04, .008), new THREE.MeshStandardMaterial({ color: 0xe8e2d0 })); k.position.set(.028, -.01, .2 + i * .025); g.add(k); }
  if (cfg.t === 'geschenk') { // Geschenkpapier: goldene Bänder und eine Schleife
    const gold = new THREE.MeshStandardMaterial({ color: 0xe6c040, metalness: .6, roughness: .35 }), hinten = gr.x * .36 * s;
    for (const t of [.1, .3, .5]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.075, .13, .016), gold); b.position.set(0, laufY - .055, hinten - (hinten + vorn) * t); g.add(b); }
    for (const t of [.7, .9]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, .014), gold); b.position.set(0, laufY, hinten - (hinten + vorn) * t); g.add(b); }
    for (const sgn of [-1, 1]) { const sch = new THREE.Mesh(new THREE.TorusGeometry(.028, .008, 6, 12), gold); sch.position.set(sgn * .028, laufY + .03, hinten - (hinten + vorn) * .3); sch.rotation.set(0, Math.PI / 2, 0); sch.rotation.z = sgn * .5; g.add(sch); }
  }
  return g;
}

// Schmuck am Anzug aus denselben Fotos wie die Umgebung (Grasbüschel, Tannenzweige)
const dekoTex = {}; const dekoLader = new THREE.TextureLoader();
function dekoMat(art, schnee) { const key = art + (schnee ? 's' : ''); if (dekoTex[key]) return dekoTex[key]; const m = new THREE.MeshLambertMaterial({ alphaTest: .35, side: THREE.DoubleSide, color: art === 'farn' ? 0x9fd070 : 0xffffff });
  dekoLader.load(art === 'kiefer' ? './tex/tanne_a_s.webp' : './tex/gras.webp', t => { t.colorSpace = THREE.SRGBColorSpace; m.map = schnee ? weissTextur(t, .6) : t; m.needsUpdate = true; }); return dekoTex[key] = m; }
// Tarnmuster für Waffen: Flecktarn (Wald) und US-Wüstentarn mit sechs Farben, 1982–1995 (Sand)
const musterCache = {};
export function tarnMuster(art) {
  if (musterCache[art]) return musterCache[art]; const G = 512, c = document.createElement('canvas'); c.width = c.height = G; const x = c.getContext('2d'), R = rng(art === 'fleck' ? 41 : art === 'wueste' ? 43 : 47);
  const rund = fn => { for (const ox of [0, G, -G]) for (const oy of [0, G, -G]) fn(ox, oy); }; // kachelbar: alles auch über die Ränder zeichnen
  const klecks = (px, py, g, streck, dreh) => rund((ox, oy) => { x.beginPath(); x.ellipse(px + ox, py + oy, g, g * streck, dreh, 0, 7); x.fill(); });
  if (art === 'fleck') { // Flecktarn: fünf Farben, kleine runde Punkte, die sich zu Flecken ballen und an den Rändern ausfransen
    x.fillStyle = '#5f6b3c'; x.fillRect(0, 0, G, G);
    const haufen = (farbe, n, kern, streu, punkte) => { x.fillStyle = farbe; for (let i = 0; i < n; i++) { const cx = R() * G, cy = R() * G, dreh = R() * 3.14, lang = 1.3 + R() * 1.4; klecks(cx, cy, kern * (.6 + R() * .7), .55 + R() * .35, dreh);
      for (let j = 0; j < punkte; j++) { const a = R() * 6.283, d = Math.sqrt(R()) * streu, ux = Math.cos(a) * d * lang, uy = Math.sin(a) * d, px = cx + ux * Math.cos(dreh) - uy * Math.sin(dreh), py = cy + ux * Math.sin(dreh) + uy * Math.cos(dreh); klecks(px, py, 2.2 + R() * 4.2 * (1 - d / streu * .6), .7 + R() * .3, R() * 3); } } };
    haufen('#2f4526', 46, 15, 30, 26); haufen('#7a3d26', 30, 11, 24, 20); haufen('#8e9662', 34, 10, 26, 24); haufen('#14170f', 40, 7, 18, 16); haufen('#2f4526', 30, 5, 16, 14); haufen('#5f6b3c', 26, 4, 14, 12);
  } else if (art === 'wueste') { // US-Wüstentarn mit sechs Farben (1982–1995): breite wellige Bahnen in zwei Brauntönen und Hellsand, darüber schwarze Kiesel mit weißem Rand
    x.fillStyle = '#c4a97a'; x.fillRect(0, 0, G, G);
    const bahn = (farbe, n, dick) => { x.strokeStyle = farbe; x.lineCap = 'round'; x.lineJoin = 'round'; for (let i = 0; i < n; i++) { const y0 = R() * G, ph = R() * 6.28, am = 18 + R() * 34, la = 2 + Math.floor(R() * 2), x0 = R() * G, len = G * (.45 + R() * .5); rund((ox, oy) => { for (let k = 0; k < 2; k++) { x.lineWidth = dick * (k ? .55 : 1) * (.7 + R() * .1); x.beginPath(); for (let u = 0; u <= 1.001; u += .04) { const px = x0 + u * len + ox, py = y0 + Math.sin(u * 6.283 * la * .5 + ph) * am + (k ? dick * .5 * Math.sin(u * 9 + ph) : 0) + oy; u ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); } }); } };
    bahn('#dccba2', 7, 54); bahn('#8c6a45', 7, 46); bahn('#6b4c31', 6, 26); bahn('#dccba2', 4, 22);
    for (let i = 0; i < 34; i++) { const cx = R() * G, cy = R() * G, n = 2 + Math.floor(R() * 5); for (let j = 0; j < n; j++) { const px = cx + (R() - .5) * 46, py = cy + (R() - .5) * 46, g = 2.6 + R() * 3.4, dr = R() * 3, st = .6 + R() * .3; x.fillStyle = '#efe6cf'; klecks(px + g * .45, py + g * .4, g * 1.05, st, dr); x.fillStyle = '#18130e'; klecks(px, py, g, st, dr); } }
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
  const o = { grp, fig, waffe: w, knochen: n => fig.getObjectByName('mixamorig' + n), frei: false, nach: null, tick(dt) { mixer.update(dt); if (o.nach) o.nach(dt); if (!o.frei) halte(); } };
  return o;
}
