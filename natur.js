// Sniper Tower – veredelt den Wald mit fotorealen Assets von Poly Haven (CC0).
// Läuft nach dem Start: Das Spiel beginnt mit den gemalten Platzhaltern und tauscht sie aus, sobald alles geladen ist.
import * as THREE from './lib/three.module.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { K, hoehe, rng } from './logik.js?v=0.57.0';
import { weissTextur } from './modelle.js?v=0.57.0';
import { aktuell } from './qualitaet.js?v=0.57.0';
import { ktxWarten, ktxDa, ktxFuer, ktxBild, ktxOder, handyEnde, k1Ende } from './ktx.js?v=0.57.0';

const TL = new THREE.TextureLoader(), GL = new GLTFLoader();
THREE.Texture.DEFAULT_ANISOTROPY = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches ? 4 : 16; /* anisotrope Filterung für alle Texturen, auch die der geladenen Modelle: schräg gesehene Flächen verschwimmen sonst */
const bild = (u, srgb = true, wdh = null) => new Promise((ok, nein) => TL.load(u, t => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wdh) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(wdh[0], wdh[1]); } ok(t); }, undefined, nein));
const glb = u => new Promise((ok, nein) => ktxFuer(GL).load(u, ok, undefined, nein));

// Alle Netze einer GLB als normierte Geometrien: Mitte bei x/z = 0, Fuß bei y = 0, größte halbe Breite = 1
async function teile(url, norm = 'radius') {
  const g = await glb(url), aus = []; g.scene.updateMatrixWorld(true);
  g.scene.traverse(o => {
    if (!o.isMesh) return;
    const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); geo.computeBoundingBox();
    const b = geo.boundingBox, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, rad = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2, h = b.max.y - b.min.y;
    geo.translate(-cx, -b.min.y, -cz);
    if (norm === 'radius') geo.scale(1 / rad, 1 / rad, 1 / rad); else if (norm === 'einheit') geo.scale(1 / rad, 1 / h, 1 / rad);
    geo.computeBoundingSphere(); aus.push({ geo, mat: o.material, name: o.name, rad, h });
  });
  return aus;
}
function pflanzenMat(m) { m.side = THREE.DoubleSide; m.transparent = false; m.alphaTest = .4; m.alphaToCoverage = true; m.roughness = 1; m.metalness = 0; return m; }

// Baumkrone aus Zweigkarten. Atlas: linke Hälfte Zweig von der Seite (Stamm unten), rechte Hälfte Astkranz von oben (Mitte dicht).
// Jede Karte hat Vorder- und Rückseite mit derselben Normalen (nach außen und oben), damit kein Baum schwarz wird.
function kroneGeo(typ, seed, sparsam = false) {
  const R = rng(seed), pos = [], uv = [], nor = [], idx = [], H = 15, KR = 3.3, v = new THREE.Vector3(), s = new THREE.Vector3();
  function ecke(x, y, z, u, w) { pos.push(x, y, z); uv.push(u, w); const l = Math.hypot(x, z) || 1; nor.push(x / l * .75, .66, z / l * .75); }
  function karte(mat, u0, u1) { // Einheitskarte: x -.5..+.5, y 0..1 (Fuß bei y = 0)
    const b = pos.length / 3;
    for (const [x, y, u, w] of [[-.5, 0, u0, 0], [.5, 0, u1, 0], [.5, 1, u1, 1], [-.5, 1, u0, 1]]) { v.set(x, y, 0).applyMatrix4(mat); ecke(v.x, v.y, v.z, u, w); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2);
  }
  function kern(yA, yB, rA, rB, seiten = 8) { // dichter Kern, damit man nicht durch die Krone sieht
    const b = pos.length / 3;
    for (let i = 0; i <= seiten; i++) { const a = i / seiten * 6.2832, c = Math.cos(a), sn = Math.sin(a), u = .64 + (i % 2) * .22; ecke(c * rA, yA, sn * rA, u, .36); ecke(c * rB, yB, sn * rB, u, .64); }
    for (let i = 0; i < seiten; i++) { const o = b + i * 2; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o, o + 2, o + 1, o + 2, o + 3, o + 1); }
  }
  const tanne = typ === 'tanne', busch = typ === 'busch', stufen = busch ? 5 : tanne ? (sparsam ? 12 : 20) : (sparsam ? 6 : 9), y0 = busch ? .1 : tanne ? .4 : .6, y1 = busch ? .9 : .95, proStufe = sparsam ? 6 : 8;
  const radius = u => busch ? KR * Math.sin(Math.PI * (.3 + u * .6)) : tanne ? KR * (1 - u * .9) : KR * 1.05 * Math.sin(Math.PI * (.25 + u * .65));
  for (let t = 0; t < stufen; t++) {
    const u = t / (stufen - 1), y = H * (y0 + u * (y1 - y0)), r = radius(u) * (.88 + R() * .24), a0 = R() * 6.28;
    const anz = sparsam ? proStufe : proStufe + 5; // dazu kurze Zweige nah am Stamm, damit die Krone ohne gestreckten Kern dicht ist
    for (let k = 0; k < anz; k++) {
      const kurz = k >= proStufe, a = a0 + k / (kurz ? 5 : proStufe) * 6.2832 + (R() - .5) * .5 + (kurz ? .6 : 0), hang = busch ? -.55 + R() * .5 : tanne ? .22 - u * .45 + (R() - .5) * .3 + (kurz ? -.25 : 0) : -.3 + R() * .45, l = r * (kurz ? .62 + R() * .2 : 1.08 + R() * .25), roll = (R() - .5) * (kurz ? 2.4 : 1.1);
      const mm = new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().makeRotationZ(-(Math.PI / 2 + hang))).multiply(new THREE.Matrix4().makeRotationY(roll));
      mm.scale(s.set(l * (kurz ? 1.05 : .82), l, 1)); mm.setPosition(Math.cos(a) * .1, y + (R() - .5) * (kurz ? .7 : .3), Math.sin(a) * .1); karte(mm, 0, .5);
    }
  }
  if (busch) { for (let k = 0; k < 6; k++) { const mm = new THREE.Matrix4().makeRotationY(k * Math.PI / 6 + .4); mm.scale(s.set(KR * 1.9, H * 1.05, 1)); karte(mm, 0, .5); } }
  else { if (sparsam) { if (tanne) kern(H * y0, H * .93, KR * .5, KR * .05); else kern(H * .62, H * .95, KR * .55, KR * .3); }
    for (let k = 0; k < 3; k++) { const mm = new THREE.Matrix4().makeRotationY(k * Math.PI / 3 + .4); mm.scale(s.set(H * .15, H * .19, 1)); mm.setPosition(0, H * .83, 0); karte(mm, 0, .5); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.normalizeNormals();
  g.scale(1 / KR, 1 / H, 1 / KR); g.computeBoundingSphere(); return g;
}

// ---- Pflanzen aus Emberfolk (Olivers Bauapp): Tannen, Kiefern, Büsche. Ein Stoff je Texturschicht, Schnee legt sich nach Lage der Flächen darauf
const EF_NAMEN = [18, 22, 23, 32, 52, 58, 61, 73, 90, 92, 94, 97, 164, 0, 35, 56, 57, 65, 71, 76, 77, 93, 111];
async function ladeEf(N, winter) {
  const [g, ...tex] = await Promise.all([new Promise((ok, nein) => GL.load('./modelle/ef_pflanzen.glb', ok, undefined, nein)), ...EF_NAMEN.map(n => new Promise((ok, nein) => TL.load('./tex/ef_' + n + '.webp', t => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; ok(t); }, undefined, nein)))]);
  const T = {}; EF_NAMEN.forEach((n, i) => T[n] = tex[i]); const stoffe = {}, schnee = { value: winter ? 1 : 0 };
  const RAUSCH = 'float efH(vec3 i){return fract(sin(dot(i,vec3(12.9,78.2,37.7)))*43758.5);}\nfloat efR(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(efH(i),efH(i+vec3(1,0,0)),f.x),mix(efH(i+vec3(0,1,0)),efH(i+vec3(1,1,0)),f.x),f.y),mix(mix(efH(i+vec3(0,0,1)),efH(i+vec3(1,0,1)),f.x),mix(efH(i+vec3(0,1,1)),efH(i+vec3(1,1,1)),f.x),f.y),f.z);}\n';
  const stoff = (name, schnitt = 0, nah = false) => { const sk = name + '|' + schnitt + (nah ? 'n' : ''); if (stoffe[sk]) return stoffe[sk]; const [, la, art] = name.split('_'), blatt = art === '1';
    const m = new THREE.MeshLambertMaterial({ map: T[la] || null, vertexColors: true, side: THREE.DoubleSide }); if (blatt) { m.alphaTest = .3; m.alphaToCoverage = true; m.emissive = new THREE.Color(.02, .03, .012); m.color.setRGB(.7, .76, .6); }
    m.customProgramCacheKey = () => 'ef' + art + (schnitt ? 's' : '') + (nah ? 'n' : ''); m.onBeforeCompile = sh => { sh.uniforms.uZeit = N.zeitU; sh.uniforms.uWind = N.windU; sh.uniforms.uSchnee = schnee; sh.uniforms.uWolke = N.wolkeU; sh.uniforms.uDruck = N.druckU;
      sh.vertexShader = 'uniform float uZeit;\nuniform float uWind;\nuniform vec3 uDruck[16];\nvarying vec3 vEfN;\nvarying vec3 vEfP;\nvarying float vEfY;\nvarying float vEfT;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (blatt ? ' { vec3 nk = normalize(vec3(position.x * .8, 1.0 + (position.y - 3.6) * .22, position.z * .8)); objectNormal = normalize(mix(objectNormal * sign(dot(objectNormal, nk) + 0.001), nk, 0.5)); }\n' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n vEfY = position.y; vEfT = ' + (blatt ? 'smoothstep(0.15, 1.9, length(position.xz))' : '1.0') + ';\n#ifdef USE_INSTANCING\n vEfY = position.y * length(instanceMatrix[1].xyz);\n { vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]); float hh = max(0.0, position.y), bw = hh * hh * 0.0015 * uWind;\n transformed.x += sin(uZeit * 1.1 + ip.x * .31 + ip.y * .17) * bw' + (blatt ? ' + sin(uZeit * 3.1 + position.x * 5.0 + position.y * 3.0 + ip.x) * 0.014 * uWind' : '') + ';\n transformed.z += cos(uZeit * .9 + ip.x * .23) * bw * .8' + (blatt ? ' + cos(uZeit * 2.7 + position.z * 5.0 + ip.y) * 0.012 * uWind' : '') + ';' + (nah ? '\n { float nahe = 0.0; vec2 wegN = vec2(0.0); for (int i = 0; i < 16; i++) { vec2 dd = ip - uDruck[i].xy; float f = uDruck[i].z * (1.0 - smoothstep(0.4, 2.0, length(dd))); nahe = max(nahe, f); wegN += f * dd / max(length(dd), .1); } float hy = max(0.0, position.y); transformed.x += (sin(uZeit * 13.0 + position.y * 11.0 + ip.x) * .09 * nahe + wegN.x * .22) * hy; transformed.z += (cos(uZeit * 11.0 + position.y * 9.0 + ip.y) * .08 * nahe + wegN.y * .22) * hy; transformed.y -= nahe * .12 * hy; }' : '') + '\n vEfN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal); vEfP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; }\n#else\n vEfN = normalize(mat3(modelMatrix) * normal); vEfP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif');
      sh.fragmentShader = 'varying float vEfT;\nuniform float uSchnee;\nuniform float uZeit;\nuniform float uWolke;\nvarying vec3 vEfN;\nvarying vec3 vEfP;\nvarying float vEfY;\n' + RAUSCH + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.62, 1.06, vEfT) * (0.8 + 0.4 * efR(vEfP * 3.1)) * (0.9 + 0.2 * efR(vEfP * 17.0));\n' + (schnitt ? ' if (vEfY < ' + schnitt.toFixed(2) + ') discard;\n' : '') + ' if (uSchnee > .02) { vec3 on_ = normalize(vEfN); float lum = dot(diffuseColor.rgb, vec3(.3, .5, .2)), r = efR(vEfP * vec3(5., 4., 5.)) * .65 + efR(vEfP * 13.) * .35;\n float sn = ' + (blatt ? '.88 * smoothstep(.5, .92, on_.y * .42 + min(lum * 3.4, .42) + (efR(vEfP * vec3(9., 7., 9.)) - .5) * .75 + (efR(vEfP * 31.) - .5) * .5 + .3)' : 'smoothstep(.35, .7, on_.y + (r - .5) * .3)') + ';\n diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.7, .77, .88), vec3(.92, .94, .98), r * .5 + .5 * on_.y), clamp(sn * uSchnee, 0., 1.)); }\n { vec2 wp = vEfP.xz * .011 + vec2(uZeit * .004, uZeit * .0025); float wk = efR(vec3(wp, 0.)) * .6 + efR(vec3(wp * 2.3 + 5.0, 0.)) * .4; diffuseColor.rgb *= 1.0 - .3 * uWolke * smoothstep(.48, .68, wk); }'); if (blatt) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
    return stoffe[sk] = m; };
  const P = {}; g.scene.traverse(o => { if (!o.isMesh) return; const n = o.parent && o.parent.isGroup && o.parent.name && o.parent !== g.scene ? o.parent.name : o.name.replace(/_\d+$/, ''); const bl = o.material.name.endsWith('_1'); (P[n] = P[n] || []).push({ geo: o.geometry, name: o.material.name, mat: stoff(o.material.name), hoch: bl && /^(fir|pine|oak|birch|maple)/.test(n) ? stoff(o.material.name, 7.5) : null, blatt: bl }); });
  P._stoff = stoff; return P;
}

// ---- Karte „Dorf": Bäume, Sträucher und Häuser unverändert aus Olivers Bauapp (gebacken, je ein Netz und ein Stoff)
const BAU_BAUM = { oak: ['eiche_1', 'eiche_2'], birch: ['birke_1', 'birke_2'], maple: ['ahorn_1', 'vogel_1'], pine: ['kiefer_1', 'kiefer_2'], fir: ['tanne_1', 'tanne_2'] };
/* Nach dem Hochladen auf die Grafikkarte wird die entpackte Kopie im Arbeitsspeicher freigegeben (eine 4K-Textur sind dort 64 MB). */
const schlank = t => { if (!t || t.userData.schlank) return t; t.userData.schlank = 1; t.onUpdate = () => { const im = t.image; if (im && im.close && im.width >= 2048) { t.userData.mb = im.width * im.height * 5.3e-6; setTimeout(() => im.close(), 0); } }; return t; };
const bauStoff = (m, mobil) => { let s = m; schlank(m.map); schlank(m.normalMap); if (mobil) { s = new THREE.MeshLambertMaterial({ map: m.map, vertexColors: m.vertexColors, side: m.side, alphaTest: m.alphaTest }); } else { s.envMapIntensity = 1; s.alphaToCoverage = s.alphaTest > 0; } s.transparent = false; s.depthWrite = true; return s; };
/* Schnee auf den Bauapp-Pflanzen: liegt auf allem, was nach oben zeigt, in unregelmäßigen Flecken. Ein gemeinsamer Schalter, weil die Stoffe über Kartenwechsel hinweg bestehen bleiben */
const schneeB = { value: 0 };
function mitSchnee(mat) { if (mat.userData.schneeB) return mat; mat.userData.schneeB = 1; const vor = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => { vor.call(mat, sh, r); sh.uniforms.uSchneeB = schneeB;
    sh.vertexShader = 'varying vec3 vSnN; varying vec3 vSnP;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
 { vec3 sn_ = normal; vec4 sp_ = vec4(position, 1.0);
#ifdef USE_INSTANCING
 sn_ = mat3(instanceMatrix) * sn_; sp_ = instanceMatrix * sp_;
#endif
 vSnN = mat3(modelMatrix) * sn_; vSnP = (modelMatrix * sp_).xyz; }`);
    sh.fragmentShader = `uniform float uSchneeB; varying vec3 vSnN; varying vec3 vSnP;
float snH(vec3 i) { return fract(sin(dot(i, vec3(12.9, 78.2, 37.7))) * 43758.5); }
float snR(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(snH(i), snH(i + vec3(1, 0, 0)), f.x), mix(snH(i + vec3(0, 1, 0)), snH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(snH(i + vec3(0, 0, 1)), snH(i + vec3(1, 0, 1)), f.x), mix(snH(i + vec3(0, 1, 1)), snH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
 { /* Rinde und Laub natürlicher: orange Kiefernrinde und grelles Grün werden gedämpft */ float gl = dot(diffuseColor.rgb, vec3(.3, .55, .15)), ora = smoothstep(1.35, 2.3, diffuseColor.r / max(diffuseColor.g, .004)); diffuseColor.rgb = mix(diffuseColor.rgb, gl * vec3(1.3, 1.0, .74) * .92, .12 + .6 * ora); float gn = smoothstep(.98, 1.12, diffuseColor.g / max(diffuseColor.r, .003)) * step(diffuseColor.b, diffuseColor.g); float lg = dot(diffuseColor.rgb, vec3(.3, .55, .15)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(lg), diffuseColor.rgb, .72) * .55, gn * smoothstep(.09, .2, lg)); gn *= 1.0 - smoothstep(.05, .12, lg); /* Blätter und Nadeln: etwas heller und wärmer, damit sie zum Gras passen statt blauschwarz zu wirken */ diffuseColor.rgb *= mix(vec3(1.0), ${HANDY ? 'vec3(1.25, 1.28, 1.08)' : 'vec3(1.62, 1.5, 1.06)'}, gn); }
 if (uSchneeB > .5) { float oben = normalize(vSnN + vec3(0., 1e-4, 0.)).y; if (!gl_FrontFacing) oben *= -.5; /* Unterseiten bleiben grün */ float n1 = snR(vSnP * 4.0), n2 = snR(vSnP * 17.0), lum = dot(diffuseColor.rgb, vec3(.3, .5, .2)); float sn = smoothstep(.34, .72, oben * .5 + .2 + (n1 - .5) * .55 + (n2 - .5) * .4 + min(lum * 1.6, .2));
  diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.82, .86, .92), mix(vec3(.66, .73, .84), vec3(.9, .93, .97), .35 + .65 * n2), sn * .93); }`); };
  mat.customProgramCacheKey = () => key.call(mat) + 'schneeB'; mat.needsUpdate = true; return mat; }
/* Feine Rinde: Stamm und Laub teilen sich eine gebackene Textur, am Stamm bleiben davon nur wenige Bildpunkte je Zentimeter. Eine gekachelte Rindenaufnahme, um den Stamm gewickelt, ergänzt im unteren Bereich die Furchen. */
let rindeT = null; function feinRinde(mat, mobil, kraft) { if (mat.userData.rinde) return; mat.userData.rinde = 1; if (!rindeT) { rindeT = TL.load(mobil ? './tex/rinde_d.webp' : './tex/rinde_d_2k.webp'); rindeT.wrapS = rindeT.wrapT = THREE.RepeatWrapping; rindeT.colorSpace = THREE.SRGBColorSpace; }
  const vorR = mat.onBeforeCompile, snR_ = mat.userData.schneeB ? 'schneeB' : ''; mat.onBeforeCompile = sh => { vorR.call(mat, sh); sh.uniforms.tRinde = { value: rindeT }; sh.vertexShader = 'varying vec3 vRi, vRn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRi = position; vRn = normal;'); sh.fragmentShader = 'varying vec3 vRi, vRn; uniform sampler2D tRinde; float rRel = 0.0;\n' + RELIEF_GLSL + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
 { /* ganzer Stamm: Furchen in echter Größe, zweite, feinere Lage und Relief; grüne Blattflächen bleiben frei */ float rr = length(vRi.xz), kd_ = length(vViewPosition), rm = smoothstep(1.1, .7, rr) * smoothstep(7.5, 5.0, vRi.y) * (1.0 - smoothstep(1.0, 1.2, diffuseColor.g / max(diffuseColor.r, .003))) * (1.0 - smoothstep(${mobil ? '22.0, 40.0' : '40.0, 80.0'}, kd_)); if (rm > .01) { vec2 bw = pow(abs(vRn.xz) + 1e-3, vec2(4.0)); bw /= bw.x + bw.y; /* von zwei Seiten aufgelegt und weich überblendet: stimmt auch bei schiefen und mehrfachen Stämmen */
   #define RI_(q) dot(texture2D(tRinde, q).rgb, vec3(.333))
   vec2 qa = vRi.zy * vec2(1.5, 1.0), qb = vRi.xy * vec2(1.5, 1.0) + .31; float r1 = (RI_(qa) * bw.x + RI_(qb) * bw.y) / 0.0942, r2 = (RI_(qa * 2.9 + .37) * bw.x + RI_(qb * 2.9 + .37) * bw.y) / 0.0942, rd = clamp(r1 * mix(1.0, r2, .45), .2, 2.1), hell = smoothstep(.22, .45, dot(diffuseColor.rgb, vec3(.333))); float k = rm * mix(1.0, .55, hell); diffuseColor.rgb *= mix(1.0, rd, k); rRel = rd * k; } }`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = relief_(normal, -vViewPosition, rRel, .009);'); }; mat.customProgramCacheKey = () => 'rinde' + kraft + snR_; mat.needsUpdate = true; }
/* Feine Oberflächen für Häuser: Die gebackene Textur teilt sich auf hunderte Flächen auf und hat nur ein bis zwei Bildpunkte je Zentimeter.
   Je nach Farbe erkennt der Shader Ziegel, Holz oder Putz/Stein/Schiefer und legt eine gekachelte Aufnahme in echter Größe samt Relief darüber. */
export const RELIEF_GLSL = `
vec3 relief_(vec3 N, vec3 P, float h, float f) { vec3 sx = dFdx(P), sy = dFdy(P), r1 = cross(sy, N), r2 = cross(N, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * f; return normalize(abs(det) * N - g); }
float fbR_(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 q = fract(sin(vec4(dot(i, vec2(12.99, 78.23)), dot(i + vec2(1, 0), vec2(12.99, 78.23)), dot(i + vec2(0, 1), vec2(12.99, 78.23)), dot(i + vec2(1, 1), vec2(12.99, 78.23)))) * 43758.5); return mix(mix(q.x, q.y, f.x), mix(q.z, q.w, f.x), f.y); }
`;
const feinT = {}; function feinTex(n, mobil) { const k = n + (mobil ? 'm' : ''); if (feinT[k]) return feinT[k]; const u = { value: null }; feinT[k] = u; const ein = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = mobil ? 2 : 8; t.needsUpdate = !t.isCompressedTexture || t.needsUpdate; u.value = t; };
  const ersatz = () => TL.loadAsync('./tex/' + n + (n === 'mauer_d' ? (mobil ? '_1k' : '_2k') : '') + '.webp'); u.value = weissT || (weissT = (() => { const t = new THREE.DataTexture(new Uint8Array([188, 188, 188, 255]), 1, 1); t.needsUpdate = true; return t; })());
  (mobil && n === 'mauer_d' ? ktxOder('./tex/mauer_d_2k.ktx2', ersatz) : ersatz()).then(ein).catch(e => console.warn('Feinstruktur fehlt', n, e)); return u; }
let weissT = null;
function feinHaus(mat, mobil) { if (mat.userData.feinH) return; mat.userData.feinH = 1; const tz = feinTex('mauer_d', mobil), th = feinTex('planken', mobil), vor = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => { vor.call(mat, sh, r); sh.uniforms.tZiegel = tz; sh.uniforms.tHolz = th;
    sh.vertexShader = 'varying vec3 vFp, vFn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFp = position; vFn = normal;');
    sh.fragmentShader = 'varying vec3 vFp, vFn; uniform sampler2D tZiegel, tHolz; float fRel = 0.0;\n' + RELIEF_GLSL + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
 { float kd_ = length(vViewPosition), nah_ = 1.0 - smoothstep(${mobil ? '24.0, 46.0' : '45.0, 90.0'}, kd_); if (nah_ > .01) { vec3 an = abs(vFn); vec2 fq = an.y > .75 ? vFp.xz : an.x > an.z ? vFp.zy : vFp.xy; vec3 c0 = diffuseColor.rgb; float mx = max(c0.r, max(c0.g, c0.b)), mn = min(c0.r, min(c0.g, c0.b)), lu = dot(c0, vec3(.3, .55, .15)), rg = c0.r / max(c0.g, .003), gr = smoothstep(1.02, 1.25, c0.g / max(c0.r, .003));
   float rot = smoothstep(1.28, 1.6, rg) * smoothstep(1.0, 1.25, c0.g / max(c0.b, .003)) * smoothstep(.015, .04, c0.r) * step(an.y, .75) * (1.0 - smoothstep(4.2, 6.0, rg)), hol = (1.0 - rot) * smoothstep(1.06, 1.25, rg) * (1.0 - smoothstep(.1, .2, lu)) * (1.0 - gr), put = (1.0 - rot) * (1.0 - hol) * (1.0 - gr) * (1.0 - smoothstep(.45, .8, (mx - mn) / max(mx, .01)));
   vec3 zi = texture2D(tZiegel, fq * .55).rgb; float ho = dot(texture2D(tHolz, fq * .8).rgb, vec3(.3333)), g1 = fbR_(fq * 9.0), g2 = fbR_(fq * 34.0), g3 = fbR_(fq * 110.0), korn = g1 * .4 + g2 * .35 + g3 * .25, riss = smoothstep(.035, .0, abs(fbR_(fq * 1.7 + 4.0) - .5)) * smoothstep(.5, .75, fbR_(fq * .6 + 9.0));
   vec3 zr = mix(zi / vec3(.2245, .0741, .0292), vec3(dot(zi, vec3(.3, .55, .15)) / .1125), .45);
   c0 = mix(c0, mix(c0, vec3(lu) * vec3(1.5, .86, .62), .25) * clamp(zr, .12, 2.6), rot * .92 * nah_); c0 *= mix(1.0, clamp(ho / .4375, .18, 1.9), hol * .55 * nah_); c0 *= mix(1.0, (.62 + .76 * korn) * (1.0 - .45 * riss), put * nah_); c0 *= mix(1.0, .75 + .5 * korn, gr * .8 * nah_);
   diffuseColor.rgb = c0; fRel = (dot(zi, vec3(.3333)) * 2.6 * rot + ho * .8 * hol + (korn * .55 - riss * .4) * put) * nah_; } }`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = relief_(normal, -vViewPosition, fRel, .016);'); };
  const k0 = mat.customProgramCacheKey; mat.customProgramCacheKey = () => k0.call(mat) + 'feinH'; mat.needsUpdate = true; }
async function bauTeil(datei, mobil, norm) { // erstes Netz der Datei, auf den Boden gestellt; norm: Zielhöhe in Metern, 'radius' oder nichts
  const g = await glb('./modelle/dorf/' + datei + '.glb'); g.scene.updateMatrixWorld(true); let netz = null; g.scene.traverse(o => { if (o.isMesh && !netz) netz = o; }); if (!netz) throw new Error('leer: ' + datei);
  const geo = netz.geometry.clone(); geo.applyMatrix4(netz.matrixWorld); geo.computeBoundingBox(); const b = geo.boundingBox, h = b.max.y - Math.max(0, b.min.y), rad = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2;
  if (typeof norm === 'number') { const f = norm / h; geo.scale(f, f, f); } else if (norm === 'radius') { geo.scale(1 / rad, 1 / rad, 1 / rad); }
  geo.computeBoundingSphere(); return { geo, mat: mitSchnee(bauStoff(netz.material, mobil)), name: datei, hoch: null, blatt: false, rad, h };
}
/* Der Turm selbst: Holz-Wachturm aus der Bauapp (gebacken, am PC 4K). Die Plattform liegt im Modell auf 6,98 m und wird auf die Spielhöhe K.TURM gebracht. */
let turmVorlage = null;
async function bauTurm(G, mobil) { const N = G._n; if (!N.turm || N.turm.userData.bau) return; N.turmSchnitt = N.turmSchnitt || { value: new THREE.Vector2(0, hoehe(0, 0)) }; if (!turmVorlage) turmVorlage = await glb('./modelle/bau/turm' + (mobil ? k1Ende() : '') + '.glb'); if (N.turm.userData.bau) return;
  const m = turmVorlage.scene.clone(true), s = K.TURM / 6.98; m.traverse(o => { if (!o.isMesh) return; if (/_Glow|_Feuer|_Lichtstrahlen/.test(o.name)) { o.visible = false; return; } o.material = bauStoff(o.material.clone(), mobil); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    /* Aus der Sicht des Schützen verschwinden die Geländerholme zwischen den Eckpfosten: sonst verdecken sie alles, was näher als rund 85 m liegt. Alle anderen sehen den ganzen Turm. */
    const mt = o.material; mt.customProgramCacheKey = () => 'turmSchnitt'; mt.onBeforeCompile = sh => { sh.uniforms.uTurmSchnitt = N.turmSchnitt; sh.vertexShader = 'varying vec3 vTurmP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vTurmP = (modelMatrix * vec4(transformed, 1.0)).xyz;'); sh.fragmentShader = 'varying vec3 vTurmP;\nuniform vec2 uTurmSchnitt;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n { float ty = vTurmP.y - uTurmSchnitt.y; if (uTurmSchnitt.x > .5 && ty > ' + (K.TURM + .2).toFixed(2) + ' && ty < ' + (K.TURM + 1.75).toFixed(2) + ') { float au = max(abs(vTurmP.x), abs(vTurmP.z)), in2 = min(abs(vTurmP.x), abs(vTurmP.z)); if (au > 1.9 && in2 < 1.94) discard; } }'); }; });
  m.scale.setScalar(s); m.position.y = -.05; N.turm.add(m); N.turm.userData.bau = m; for (const o of N.turm.userData.alt || []) o.visible = false; G.renderer.shadowMap.needsUpdate = true; }
const scharfWahl = mobil => aktuell(mobil).tex !== '0', handySf = handyEnde /* Handy: Pflanzen mit 256 (WebP), 1024 oder 2048 Bildpunkten (komprimiert), gleiche leichte Geometrie */, vierK = mobil => !mobil && aktuell(false).tex === '2'; // Schalter „Texturen“ im Menü
async function ladeBau(mobil) { const scharf = scharfWahl(mobil), vk = vierK(mobil);
  const P = {}, stoffe = {}, auf = []; let fernIx = {}; try { fernIx = await (await fetch('./modelle/dorf/fern.json')).json(); } catch (e) { }
  /* Fern-Stufe: dieselben Eckpunkte, aber nur Stamm, Äste und die größten Blattflächen (werkzeug/fernlod.py) */
  const mitFern = (t, datei) => { const ix = fernIx[datei]; if (ix && !t.geo.userData.fern) { const h = new THREE.BufferGeometry(); for (const nm in t.geo.attributes) h.setAttribute(nm, t.geo.attributes[nm]); h.setIndex(ix); h.boundingSphere = t.geo.boundingSphere; h.boundingBox = t.geo.boundingBox; t.geo.userData.fern = h; const iw = fernIx[datei + '~']; if (iw) { const w = new THREE.BufferGeometry(); for (const nm in t.geo.attributes) w.setAttribute(nm, t.geo.attributes[nm]); w.setIndex(iw); w.boundingSphere = t.geo.boundingSphere; w.boundingBox = t.geo.boundingBox; t.geo.userData.weit = w; h.userData.weit = w; } const ih = fernIx[datei + '^']; if (ih) { /* Übersicht am Handy: nur noch Stamm und eine Handvoll großer Blattflächen */ const w2 = new THREE.BufferGeometry(); for (const nm in t.geo.attributes) w2.setAttribute(nm, t.geo.attributes[nm]); w2.setIndex(ih); w2.boundingSphere = t.geo.boundingSphere; w2.boundingBox = t.geo.boundingBox; t.geo.userData.weit2 = w2; } } return t; };
  for (const [art, dateien] of Object.entries(BAU_BAUM)) for (let v = 0; v < 3; v++) { const d = 'p_' + dateien[v % dateien.length];
    auf.push((async () => { /* Handy: eine leichte Stufe mit 256-px-Textur. PC: in der Nähe das volle Modell mit 4K- oder 2K-Textur, dahinter die mittlere Stufe mit 1K. */ const fn = d + (mobil ? handySf() : '_m'), fern = mitFern(await bauTeil(fn, mobil, 6.8), fn.replace(/_k\d/, '_g1')), nah = mobil ? fern : await bauTeil(d + (vk ? '_4k' : ''), mobil, 6.8); { const kr = art === 'birch' ? .4 : .8; feinRinde(fern.mat, mobil, kr); if (nah !== fern) feinRinde(nah.mat, mobil, kr); } if (nah !== fern) fern.geo.userData.nah = { geo: nah.geo, mat: nah.mat }; /* Nah-Stufe: wird je Zelle rund um die Kamera eingewechselt */ P[art + v + '_n'] = [nah]; P[art + v + '_m'] = [fern]; P[art + v + '_g'] = [fern]; stoffe[nah.name] = nah.mat; stoffe[fern.name] = fern.mat; })()); }
  auf.push((async () => { const sf = mobil ? handySf() : '_m', sk = sf.replace(/_k\d/, '_g1'), a = mitFern(await bauTeil('p_strauch_1' + sf, mobil, 'radius'), 'p_strauch_1' + sk), b = mitFern(await bauTeil('p_strauch_2' + sf, mobil, 'radius'), 'p_strauch_2' + sk); if (!mobil) { /* PC: volle Sträucher nur rund um die Kamera */ const na = await bauTeil('p_strauch_1' + (vk ? '_4k' : ''), mobil, 'radius'), nb = await bauTeil('p_strauch_2' + (vk ? '_4k' : ''), mobil, 'radius'); a.geo.userData.nah = { geo: na.geo, mat: na.mat }; b.geo.userData.nah = { geo: nb.geo, mat: nb.mat }; stoffe[na.name] = na.mat; stoffe[nb.name] = nb.mat; } P.bush_l = [a]; P.bush_2 = [b]; stoffe[a.name] = a.mat; stoffe[b.name] = b.mat; })());
  await Promise.all(auf); P._stoff = name => stoffe[name]; P._bau = true; return P;
}
async function dorfHaeuser(N, welt, mobil, G) {
  const { DORF } = await import('./dorfdaten.js?v=0.57.0'), szene = N.szene, typen = [...new Set(welt.haeuser.map(h => h.typ))];
  await Promise.all(typen.map(async typ => { const D = DORF[typ]; let g; try { const sf = scharfWahl(mobil), endung = mobil ? k1Ende() : (sf ? '_h' : ''); g = await glb('./modelle/dorf/' + D.d + endung + '.glb').catch(() => glb('./modelle/dorf/' + D.d + '.glb')); } catch (e) { console.warn('Haus fehlt', D.d, e); return; }
    g.scene.updateMatrixWorld(true); const netze = []; g.scene.traverse(o => { if (o.isMesh) netze.push(o); });
    for (const o of netze) { const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); geo.translate(-(D.mx || 0), 0, -(D.mz || 0)); geo.computeBoundingSphere(); const mat = bauStoff(o.material, mobil); if (!/Glow|Licht|Glas/.test(o.name)) feinHaus(mat, mobil); const tf = mobil && G && o === netze.reduce((a, b) => b.geometry.attributes.position.count > a.geometry.attributes.position.count ? b : a) ? tafelTeil(G, { geo, mat }) : null;
      for (const h of welt.haeuser) { if (h.typ !== typ) continue; const m = new THREE.Mesh(geo, mat); m.position.set(h.x, hoehe(h.x, h.z) - .3, h.z); m.rotation.y = h.rot * Math.PI / 2; m.castShadow = true; m.receiveShadow = true; m.updateMatrix(); m.matrixAutoUpdate = false; szene.add(m); (szene.userData.bauten || (szene.userData.bauten = [])).push([m, h.x, h.z, geo.boundingSphere.radius, welt.haeuser.indexOf(h), (mobil ? scharfWahl(true) && ktxDa() : vierK(mobil)) && !/Glow|Licht|Glas/.test(o.name) ? D.d : null]); if (tf) (szene.userData.hausTafeln || (szene.userData.hausTafeln = [])).push({ n: 1, mat: m.matrix.toArray(), farbe: null, tf }); } } }));
  // Verfall rund ums Dorf: tote Bäume, Totholz, Stümpfe und Felsen aus der Bauapp
  const dummy = new THREE.Object3D(), R = rng(welt.seed * 13 + 5), frei = (x, z) => !welt.mauern.some(m => x > m.x0 - 1 && x < m.x1 + 1 && z > m.z0 - 1 && z < m.z1 + 1);
  const streue = async (datei, zahl, gr0, gr1, norm) => { let t; try { t = await bauTeil(datei + (mobil ? handySf() : vierK(mobil) ? '_4k' : ''), mobil, norm); } catch (e) { return; } const orte = []; let v = 0; while (orte.length < zahl && v++ < zahl * 20) { const h = welt.haeuser[Math.floor(R() * welt.haeuser.length)], a = R() * 6.2832, d = 6 + R() * 16, x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d; if (Math.hypot(x, z) > 9 && frei(x, z)) orte.push([x, z]); }
    const m = new THREE.InstancedMesh(t.geo, t.mat, orte.length); orte.forEach(([x, z], i) => { const s = gr0 + R() * (gr1 - gr0); dummy.position.set(x, hoehe(x, z) - .05, z); dummy.rotation.set(0, R() * 6.28, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; szene.add(m); };
  await Promise.all([streue('p_tot_1', mobil ? 8 : 18, .7, 1.1), streue('p_totholz_1', mobil ? 8 : 20, .5, .9), streue('p_stumpf_1', mobil ? 8 : 18, .5, .9), streue('p_felsb_1', mobil ? 6 : 14, .35, .8), streue('p_farn_1', mobil ? 60 : 260, .8, 1.4), streue('p_hoch_1', mobil ? 80 : 420, .8, 1.5), streue('p_wiese_1', mobil ? 60 : 300, .8, 1.4)]);
}
/* Sichtfeld: Große Instanz-Gruppen (Bäume, Büsche, Felsen) werden in Kreissektoren um den Turm geteilt. Jeder Sektor hat eine eigene Hüllkugel,
   sodass nur gezeichnet wird, was die Kamera gerade sieht – durchs Zielfernrohr sind das zwei oder drei von zwölf Sektoren. */
export function sektorTeilen(szene) {
  const liste = []; szene.traverse(o => { if (o.material && o.material.transparent && o.material.side === THREE.DoubleSide && o.material.isMeshBasicMaterial) o.material.forceSinglePass = true; /* flache Ringe und Flächen: ein Durchgang genügt, three.js zeichnet sie sonst doppelt */ if (o.isInstancedMesh && !o.userData.geteilt && o.count >= 8 && o.visible && o.geometry && !o.geometry.isInstancedBufferGeometry) liste.push(o); });
  const m4 = new THREE.Matrix4(), f = new THREE.Color(); let teile = 0;
  /* Zellen: Ringe um den Turm, außen mehr Sektoren als innen. Der Sniper sitzt in der Mitte – reine Tortenstücke würden alle bis zu ihm reichen und nie wegfallen. */
  const GROB = [[70, 5], [1e9, 9]], handy = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches, FEIN = handy ? [[42, 5], [90, 9], [145, 13], [1e9, 16]] : [[55, 5], [120, 9], [1e9, 12]]; /* PC: weniger, größere Zellen – dort bremsen viele Zeichenaufrufe mehr als Dreiecke */
  for (const o of liste) { const g = o.geometry, tri = (g.index ? g.index.count : g.attributes.position.count) / 3; if (tri * o.count < 2500 && !o.userData.kulisse) continue; const mats = Array.isArray(o.material) ? o.material : [o.material]; if (mats.some(m => m && m.transparent && m.depthWrite === false)) continue;
    /* Kleinkram am Boden (Farn, Äste, Brennnesseln): aus der Ferne nicht zu sehen, kostet aber viele Dreiecke */
    if (!g.boundingBox) g.computeBoundingBox(); o.getMatrixAt(0, m4); const klein = tri >= 40 && !o.userData.baum && (g.boundingBox.max.y - Math.min(0, g.boundingBox.min.y)) * Math.hypot(m4.elements[4], m4.elements[5], m4.elements[6]) < 1.3;
    const R = tri * o.count >= 24000 && o.count >= 40 ? FEIN : GROB, topf = new Map();
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); const e = m4.elements, r = Math.hypot(e[12], e[14]); let ri = 0; while (r > R[ri][0]) ri++; const ns = R[ri][1], k = ri * 100 + Math.min(ns - 1, Math.floor((Math.atan2(e[14], e[12]) + Math.PI) / (2 * Math.PI) * ns)); let l = topf.get(k); if (!l) topf.set(k, l = []); l.push(i); }
    if (topf.size < 2) { o.userData.geteilt = true; continue; }
    for (const idx of topf.values()) { const t = new THREE.InstancedMesh(g, o.material, idx.length); idx.forEach((i, n2) => { o.getMatrixAt(i, m4); t.setMatrixAt(n2, m4); if (o.instanceColor) { o.getColorAt(i, f); t.setColorAt(n2, f); } });
      t.castShadow = o.castShadow; t.receiveShadow = o.receiveShadow; t.renderOrder = o.renderOrder; t.customDepthMaterial = o.customDepthMaterial; t.customDistanceMaterial = o.customDistanceMaterial; t.userData.geteilt = true; t.userData.g0 = g; t.userData.m0 = o.material; t.userData.klein = klein; t.matrixAutoUpdate = false; t.instanceMatrix.needsUpdate = true;
      t.computeBoundingSphere(); t.boundingSphere.radius += 3; t.frustumCulled = true; o.add(t); teile++; (szene.userData.zellen || (szene.userData.zellen = [])).push([t, t.boundingSphere.center.x, t.boundingSphere.center.z, t.boundingSphere.radius, klein, !!o.userData.kulisse]); }
    o.userData.geteilt = true; o.userData.n0 = o.count; o.userData.g0 = g; o.userData.klein = klein; if (szene.userData.sekGanz) { for (const c of o.children) if (c.userData.geteilt) c.visible = false; if (szene.userData.sekOK && (klein || winzig(o))) { o.count = 0; o.layers.disableAll(); } } else { o.count = 0; o.layers.disableAll(); } /* die Hülle selbst zeichnet nichts mehr, bleibt aber Schalter für Sichtbarkeit und Material */ }
  if (teile) szene.userData.detNeu = 1;
  return teile;
}
/* Übersicht von oben: Dort ist ohnehin alles im Bild, also wieder ganze Gruppen zeichnen (wenige Aufrufe) statt hunderter Zellen */
/* Bodenbewuchs aus ganz kleinen Teilen (unter 60 Dreiecke, unter 1,6 m): aus der Übersicht nicht zu erkennen */
const winzig = o => { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); return g.boundingSphere.radius < 1.6 && (g.index ? g.index.count : g.attributes.position.count) / 3 <= 60; };
export function sektorGanz(szene, ganz, ohneKlein = false) { if (szene.userData.sekGanz === ganz && !!szene.userData.sekOK === ohneKlein) return; szene.userData.sekGanz = ganz; szene.userData.sekOK = ohneKlein; szene.traverse(o => { if (!o.isInstancedMesh || o.userData.n0 == null) return; if (ganz && !(ohneKlein && (o.userData.klein || winzig(o)))) { /* ohneKlein: Handy-Übersicht – Steinchen, Zweige und Halme sind von oben nicht zu sehen, waren aber 200.000 Dreiecke */ o.count = o.userData.n0; o.layers.set(0); } else { o.count = 0; o.layers.disableAll(); } for (const c of o.children) if (c.userData.geteilt) c.visible = !ganz; }); szene.userData.sekD = ganz ? 0 : -1; }
/* Sichtweite am Boden: Zellen, die weiter weg sind als D (oder ganz im Dunst liegen), werden gar nicht gezeichnet. D = 0 schaltet das ab. */
export function sektorWeite(szene, kx, kz, D, Dk = 0) { const Z = szene.userData.zellen; if (!Z || szene.userData.sekGanz) return; if (!D && !szene.userData.sekD) return; szene.userData.sekD = D; for (const z of Z) { const d = Math.hypot(z[1] - kx, z[2] - kz) - z[3]; z[0].visible = !D || z[5] || d < (z[4] && Dk ? Math.min(D, Dk) : D); } }
/* Halbe Krone: Laub und Nadeln bestehen aus lauter Vierecken. Für die Ferne wird jedes zweite weggelassen – gleiche Daten, halb so viele Dreiecke. */
const HANDY = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
const HALB = new WeakMap();
/* Bildtafeln für die Übersicht am Handy: Jede Baumart wird einmal von der Seite und von oben in eine kleine Textur gezeichnet. In der Übersicht steht dann je Baum ein Kreuz aus zwei Tafeln plus eine waagerechte – 6 Dreiecke statt mehrerer hundert. */
const TAFEL = new WeakMap(); const TATLAS = { rt: null, n: 0, mat: null, geo: null };
function tafelTeil(G, t) { let e = TAFEL.get(t.geo); if (e !== undefined) return e; e = null;
  try { const g = t.geo; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, H = b.max.y, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, W = Math.max(b.max.x - b.min.x, b.max.z - b.min.z), r = G.renderer;
    if (!TATLAS.rt) { TATLAS.rt = new THREE.WebGLRenderTarget(2048, 1024, { depthBuffer: true, type: THREE.HalfFloatType }); TATLAS.rt.texture.generateMipmaps = false; TATLAS.rt.texture.minFilter = THREE.LinearFilter; } const rt = TATLAS.rt, nr = TATLAS.n, tx = (nr % 8) * 256, ty = Math.floor(nr / 8) * 128; if (nr >= 64) { TAFEL.set(t.geo, null); return null; } TATLAS.n++; /* alle Tafeln liegen in einer gemeinsamen Textur, damit die ganze Übersicht mit einem Aufruf auskommt */
    const sz = new THREE.Scene(), roh = new THREE.MeshBasicMaterial({ map: t.mat.map, alphaTest: t.mat.alphaTest || .4, side: THREE.DoubleSide, vertexColors: !!t.mat.vertexColors, fog: false }); if (t.mat.userData.schneeB) mitSchnee(roh); sz.add(new THREE.Mesh(g, roh));
    const alt = r.getRenderTarget(), farbe = new THREE.Color(); r.getClearColor(farbe); const alpha = r.getClearAlpha(), ac = r.autoClear;
    rt.scissorTest = true; rt.viewport.set(tx, ty, 256, 128); rt.scissor.set(tx, ty, 256, 128); r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.autoClear = false;
    const k1 = new THREE.OrthographicCamera(-W / 2, W / 2, H, 0, .1, 200); k1.position.set(cx, 0, cz + 60); k1.lookAt(cx, 0, cz); rt.viewport.set(tx, ty, 128, 128); rt.scissor.set(tx, ty, 128, 128); r.setRenderTarget(rt); r.render(sz, k1);
    const k2 = new THREE.OrthographicCamera(-W / 2, W / 2, W / 2, -W / 2, .1, 200); k2.up.set(0, 0, -1); k2.position.set(cx, H + 40, cz); k2.lookAt(cx, 0, cz); rt.viewport.set(tx + 128, ty, 128, 128); rt.scissor.set(tx + 128, ty, 128, 128); r.setRenderTarget(rt); r.render(sz, k2);
    r.setRenderTarget(alt); r.setClearColor(farbe, alpha); r.autoClear = ac; roh.dispose();
    e = { k: [nr % 8, Math.floor(nr / 8)], m: new THREE.Matrix4().makeScale(W, H, W).setPosition(cx, 0, cz) }; } catch (err) { console.warn('Bildtafel nicht erzeugt', err); }
  TAFEL.set(t.geo, e); return e; }
/* alle Bildtafeln als EIN Instanz-Netz; wird neu gebaut, wenn Pflanzen dazukommen */
function tafelNetz(szene, was = 'tafeln') { const L = szene.userData[was], sN = was + 'N', sM = was + 'Netz'; if (!L || !L.length || szene.userData[sN] === L.length) return szene.userData[sM] || null; if (szene.userData[sM]) { szene.remove(szene.userData[sM]); szene.userData[sM].geometry.dispose(); szene.userData[sM].dispose(); } szene.userData[sN] = L.length;
  let n = 0; for (const q of L) n += q.n; const pos = [-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0, 0, 0, .5, 0, 0, -.5, 0, 1, -.5, 0, 1, .5, -.5, .58, .5, .5, .58, .5, .5, .58, -.5, -.5, .58, -.5], uv = [0, 0, .5, 0, .5, 1, 0, 1, 0, 0, .5, 0, .5, 1, 0, 1, .5, 0, 1, 0, 1, 1, .5, 1], nor = []; for (let i = 0; i < 12; i++) nor.push(0, 1, 0);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11]); const ka = new Float32Array(n * 2);
  if (!TATLAS.mat) { TATLAS.mat = new THREE.MeshLambertMaterial({ map: TATLAS.rt.texture, alphaTest: .42, side: THREE.DoubleSide }); TATLAS.mat.onBeforeCompile = sh => { sh.vertexShader = 'attribute vec2 aKachel;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = (uv * .984 + .008 + aKachel) / 8.0;'); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); /* Rückseiten wie Vorderseiten beleuchten, sonst sind halbe Bäume schwarz */ }; TATLAS.mat.customProgramCacheKey = () => 'tafelatlas'; }
  const im = new THREE.InstancedMesh(geo, TATLAS.mat, n), A = new THREE.Matrix4(), c = new THREE.Color(1, 1, 1); let i = 0; for (const q of L) for (let j = 0; j < q.n; j++, i++) { A.fromArray(q.mat, j * 16).multiply(q.tf.m); im.setMatrixAt(i, A); if (q.farbe) c.fromArray(q.farbe, j * 3); else c.setRGB(1, 1, 1); im.setColorAt(i, c); ka[i * 2] = q.tf.k[0]; ka[i * 2 + 1] = q.tf.k[1]; }
  geo.setAttribute('aKachel', new THREE.InstancedBufferAttribute(ka, 2)); im.frustumCulled = false; im.matrixAutoUpdate = false; im.userData.geteilt = true; im.visible = false; szene.add(im); szene.userData[sM] = im; return im; }
/* 4K-Häuser: nur die nächsten zwei Häuser bekommen die große Textur, im Hintergrund geladen; höchstens drei bleiben im Speicher. Zwölf auf einmal wären über ein Gigabyte. */
const hausT = new Map(); let hausL = false;
export function hausNah(szene, k, renderer) { const B = szene.userData.bauten; if (!B || !B.length || !B.some(b => b[5])) return; const jetzt = performance.now(); if (jetzt - (szene.userData.hausZ || 0) < 400) return; szene.userData.hausZ = jetzt;
  const nah = B.filter(b => b[5]).map(b => [Math.hypot(b[1] - k.position.x, b[2] - k.position.z), b]).filter(q => q[0] < (HANDY ? 48 : 40)).sort((a, b) => a[0] - b[0]).slice(0, HANDY ? 3 : 2), hoechst = HANDY ? 4 : 3; /* komprimiert sind es am Handy je Haus nur rund 3 MB */
  for (const b of B) { if (!b[5]) continue; const m = b[0].material, ist = nah.some(q => q[1][5] === b[5]), e = hausT.get(b[5]); if (!m.userData.map2k) m.userData.map2k = m.map; const ziel = ist && e && e.t ? e.t : m.userData.map2k; if (e && ist) e.z = jetzt; if (m.map !== ziel) { m.map = ziel; } }
  if (hausT.size > hoechst) for (const [n, e] of [...hausT].sort((a, b) => a[1].z - b[1].z)) { if (hausT.size <= hoechst) break; if (!e.t || nah.some(q => q[1][5] === n)) continue; e.t.dispose(); hausT.delete(n); }
  const fehlt = nah.find(q => !hausT.has(q[1][5])); if (fehlt && !hausL) { const n = fehlt[1][5], a = fehlt[1][0].material.userData.map2k; hausL = true; const e = { t: null, z: jetzt }; hausT.set(n, e); (HANDY ? ktxBild('./modelle/dorf/' + n + '_2k.ktx2').then(t => { t.wrapS = a.wrapS; t.wrapT = a.wrapT; t.channel = a.channel; renderer.initTexture(t); e.t = t; }) : fetch('./modelle/dorf/' + n + '_4k.webp').then(r => r.ok ? r.blob() : Promise.reject()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none' })).then(im => { const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = a.wrapS; t.wrapT = a.wrapT; t.channel = a.channel; t.needsUpdate = true; renderer.initTexture(t); im.close(); e.t = t; })).catch(err => console.warn('Haustextur', n, err)).finally(() => { hausL = false; }); } }
/* Häuser aus großer Entfernung (Handy-Übersicht): Bildtafeln statt zwölf Modellen mit je rund 9.000 Dreiecken */
export function hausTafeln(szene, an) { const t = tafelNetz(szene, 'hausTafeln'); if (t) t.visible = an; return !!t && an; }
function tafelDazu(G, szene, mesh, t) { const tf = tafelTeil(G, t); if (!tf) return; (szene.userData.tafeln || (szene.userData.tafeln = [])).push({ n: mesh.count, mat: mesh.instanceMatrix.array.slice(), farbe: mesh.instanceColor ? mesh.instanceColor.array.slice() : null, tf }); mesh.userData.tafel = true; szene.userData.detNeu = 1; }
function halbGeo(g) { if (g.userData && g.userData.fern) return g.userData.fern; let h = HALB.get(g); if (h !== undefined) return h; h = null; const ix = g.index, n = g.attributes.position.count;
  if (ix && ix.count >= 240 && ix.count / 3 * 2 === n && !(g.groups && g.groups.length > 1)) { const a = ix.array, neu = new a.constructor(Math.ceil(a.length / 12) * 6); let k = 0; for (let i = 0; i + 5 < a.length; i += 12) for (let j = 0; j < 6; j++) neu[k++] = a[i + j];
    h = new THREE.BufferGeometry(); for (const nm in g.attributes) h.setAttribute(nm, g.attributes[nm]); h.setIndex(new THREE.BufferAttribute(neu.subarray(0, k), 1)); h.boundingSphere = g.boundingSphere; h.boundingBox = g.boundingBox; }
  HALB.set(g, h); return h; }
/* Detail: D < 0 = alles halb und Kleinkram sowie verdeckte Stämme aus (Übersicht am Handy), D = 0 = alles voll, sonst Zellen jenseits von D halb. */
export function sektorDetail(szene, kx, kz, D, Dn = 0) { const u = szene.userData, Z = u.zellen; if (!Z) return; const fern = D < 0, neu = !!u.detNeu, stufe = fern ? 2 : u.sekGanz && D > 0 && HANDY ? 1 : 0; if (!D && !u.detD && !neu && !u.detStufe) return; u.detD = D; u.detNeu = 0;
  if (u.detStufe !== stufe || neu) { u.detStufe = stufe; u.detFern = fern; if (HANDY) { const tn = tafelNetz(szene); if (tn) tn.visible = stufe === 2; } szene.traverse(o => { if (!o.isInstancedMesh) return; const tf = HANDY && o.userData.tafel; if ((tf || (HANDY && o.userData.kleinFest)) && o.userData.n0 == null) o.visible = stufe !== 2; if (o.userData.n0 == null) return; const g0 = o.userData.g0, ziel = (stufe === 2 ? (HANDY && g0.userData.weit2) || g0.userData.weit || halbGeo(g0) : stufe === 1 ? halbGeo(g0) : null) || g0; if (o.geometry !== ziel) o.geometry = ziel; const aus = fern && (o.userData.klein || (HANDY && o.userData.kleinFest) || !!tf || (o.userData.baum === 1 && o.userData.laubDa)); if (!!o.userData.detAus !== aus) { o.userData.detAus = aus; o.visible = !aus; } }); }
  if (u.sekGanz) return; /* ganze Gruppen: die Zellen werden gerade nicht gezeichnet */
  for (const z of Z) { const t = z[0], g0 = t.userData.g0, d = Math.hypot(z[1] - kx, z[2] - kz) - z[3], halb = fern || (D > 0 && d > D), nh = !halb && Dn > 0 && g0.userData.nah && d < Dn ? g0.userData.nah : null, ziel = nh ? nh.geo : (halb ? ((fern || (HANDY && d > D * 1.7)) && (HANDY && g0.userData.weit2 || g0.userData.weit)) || halbGeo(g0) : null) || g0, mz = nh ? nh.mat : t.userData.m0; if (t.geometry !== ziel) t.geometry = ziel; if (mz && t.material !== mz) t.material = mz; } }
/* Bündeln: Die sichtbaren Zellen einer Pflanzenart werden je Detailstufe zu EINEM Zeichenaufruf zusammenkopiert (nahe zuerst). Gleiches Bild, aber statt rund 150 Aufrufen nur noch einer je Art und Stufe.
   Im Bild, in dem die Schattenkarte neu entsteht, zeichnen die Zellen selbst: Der Schatten braucht auch Bäume außerhalb des Blickfelds. */
/* Verdeckungs-Auslese: Liegt eine Kugel vom Auge aus vollständig hinter einem Gebäude (Winkel, Entfernung und Höhe), wird sie nicht gezeichnet. Dächer zählen nur bis gut zur halben Höhe, damit nie etwas Sichtbares fehlt. */
export function verdecker(szene, welt) { szene.userData.occ = (welt.mauern || []).concat(welt.kaesten || []).filter(m => m.h >= 2.2 && Math.max(m.x1 - m.x0, m.z1 - m.z0) >= 2.5 && !m.y0).map(m => { const o = m.o, e = o ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [o[0] + s * o[4] * o[2] + t * o[5] * o[3], o[1] - s * o[4] * o[3] + t * o[5] * o[2]]) : [[m.x0, m.z0], [m.x1, m.z0], [m.x1, m.z1], [m.x0, m.z1]], cx = (m.x0 + m.x1) / 2, cz = (m.z0 + m.z1) / 2; return { e, cx, cz, r: Math.hypot(m.x1 - m.x0, m.z1 - m.z0) / 2, y: hoehe(cx, cz) + m.h * (m.haus != null || o ? .55 : .8), haus: m.haus, a0: 0, a1: 0, dn: 0, df: 0, an: false }; }); szene.userData.occN = 0; }
export function verdeckerBild(szene, k) { const L = szene.userData.occ; if (!L) return; const p = k.position; szene.userData.occN = 0; for (const b of L) { const d = Math.hypot(b.cx - p.x, b.cz - p.z); b.an = d > b.r + .5 && d < 120 && b.y > p.y - 12; if (!b.an) continue; const m = Math.atan2(b.cx - p.x, b.cz - p.z); b.m = m; b.a0 = 9; b.a1 = -9; b.dn = d - b.r; b.df = 0; for (const e of b.e) { let a = Math.atan2(e[0] - p.x, e[1] - p.z) - m; if (a > Math.PI) a -= 6.2832; else if (a < -Math.PI) a += 6.2832; b.a0 = Math.min(b.a0, a); b.a1 = Math.max(b.a1, a); b.df = Math.max(b.df, Math.hypot(e[0] - p.x, e[1] - p.z)); } b.st = Math.min((b.y - p.y) / b.dn, (b.y - p.y) / b.df); } }
export function verdeckt(szene, k, x, y, z, r, selbst = -1) { const L = szene.userData.occ; if (!L) return false; const p = k.position, d = Math.hypot(x - p.x, z - p.z); if (d <= r + 1) return false; const w = Math.asin(Math.min(1, r / d)), a = Math.atan2(x - p.x, z - p.z), st = (y + r - p.y) / (y + r > p.y ? d - r : d + r); for (const b of L) { if (!b.an || b.haus === selbst && selbst >= 0 || d - r < b.df || st > b.st) continue; let q = a - b.m; if (q > Math.PI) q -= 6.2832; else if (q < -Math.PI) q += 6.2832; if (q - w > b.a0 && q + w < b.a1) { szene.userData.occN++; return true; } } return false; }
const pkM = new THREE.Matrix4(), pkF = new THREE.Frustum(), pkV = new THREE.Vector3();
export function sektorPacken(szene, kamera, renderer) { const u = szene.userData, Z = u.zellen; if (!Z) return;
  if (u.sekGanz || renderer.shadowMap.needsUpdate || u.pkAus) { if (u.pkAn) { u.pkAn = false; for (const z of Z) z[0].layers.set(0); for (const p of u.pk) { p.m.visible = false; p.sig = -1; } } return; }
  u.pkAn = true; const pk = u.pk || (u.pk = []), kx = kamera.position.x, kz = kamera.position.z; kamera.updateMatrixWorld(); pkF.setFromProjectionMatrix(pkM.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse));
  for (const p of pk) { p.l.length = 0; p.h = 7; }
  for (let i = 0; i < Z.length; i++) { const t = Z[i][0]; if (t.layers.mask) t.layers.disableAll(); const o = t.parent; if (!t.visible || !o || !o.visible || !(pkF.intersectsSphere(t.boundingSphere) || (u.pkF2 && !Z[i][4] && Math.hypot(Z[i][1] - kx, Z[i][2] - kz) - Z[i][3] < 60 && u.pkF2.intersectsSphere(t.boundingSphere)))) continue; if (u.occ && u.occ.length && verdeckt(szene, kamera, Z[i][1], t.boundingSphere.center.y, Z[i][2], t.boundingSphere.radius)) continue;
    const mp = u.pkMap || (u.pkMap = new Map()); let je = mp.get(t.geometry); if (!je) mp.set(t.geometry, je = new Map()); const kM = o.receiveShadow ? t.material : t.material.uuid; let p = je.get(kM);
    if (!p) { const m = new THREE.InstancedMesh(t.geometry, t.material, 64); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.matrixAutoUpdate = false; m.userData.geteilt = true; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(64 * 3).fill(1), 3); szene.add(m); p = { m, l: [], h: 7, sig: -1, cap: 64 }; je.set(kM, p); pk.push(p); }
    p.l.push(Z[i]); p.h = (p.h * 31 + i + 1) % 2147483647; }
  for (const p of pk) { const m = p.m; if (!p.l.length) { m.visible = false; continue; } m.visible = true; if (p.sig === p.h) continue; p.sig = p.h;
    p.l.sort((a, b) => Math.hypot(a[1] - kx, a[2] - kz) - Math.hypot(b[1] - kx, b[2] - kz)); let n = 0; for (const z of p.l) n += z[0].count;
    if (n > p.cap) { m.dispose(); p.cap = Math.ceil(n * 1.4); m.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(p.cap * 16), 16); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(p.cap * 3), 3); } n = 0; const A = m.instanceMatrix, C = m.instanceColor;
    for (const z of p.l) { const t = z[0]; A.array.set(t.instanceMatrix.array, n * 16); if (t.instanceColor) C.array.set(t.instanceColor.array, n * 3); else C.array.fill(1, n * 3, (n + t.count) * 3); n += t.count; }
    m.count = n; A.clearUpdateRanges(); A.addUpdateRange(0, n * 16); A.needsUpdate = true; if (C) { C.clearUpdateRanges(); C.addUpdateRange(0, n * 3); C.needsUpdate = true; } } }
export async function veredle(G, welt, mobil = false, karte = 'wald') {
  const winter = karte === 'winter', steppe = karte === 'steppe', ruinen = karte === 'ruinen';
  // Pflanzen bewegen sich im Wind und zittern, wenn ein Schleicher sie streift
  const lebendig = (mat, nah) => { mat.onBeforeCompile = sh => { sh.uniforms.uZeit = G._n.zeitU; sh.uniforms.uDruck = G._n.druckU; sh.uniforms.uWind = G._n.windU; sh.vertexShader = 'uniform float uZeit;\nuniform float uWind;\nuniform vec3 uDruck[16];\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]); float nahe = 0.0;\n' + (nah ? ' for (int i = 0; i < 16; i++) { nahe = max(nahe, uDruck[i].z * (1.0 - smoothstep(0.5, 2.4, distance(ip, uDruck[i].xy)))); }\n' : '') + ' float hh = position.y * position.y;\n transformed.x += (sin(uZeit * 1.3 + ip.x * .7 + position.y * 3.0) * .018 * uWind + sin(uZeit * 13.0 + position.y * 11.0) * .07 * nahe) * hh;\n transformed.z += (cos(uZeit * 1.1 + ip.y * .6) * .014 * uWind + cos(uZeit * 11.0 + position.y * 9.0) * .06 * nahe) * hh;\n#endif'); }; mat.needsUpdate = true; return mat; };
  const N = G._n; if (!N) return false; if (mobil) await ktxWarten(); TATLAS.n = 0; /* neue Karte: Kacheln der alten wiederverwenden */ verdecker(N.szene, welt);
  const dorf = karte === 'dorf' && welt.haeuser && welt.haeuser.length > 0, bau = await ladeBau(mobil).catch(e => { console.warn('Bauapp-Pflanzen nicht geladen', e); return null; }); schneeB.value = winter ? 1 : 0;
  const ef = bau || await ladeEf(N, winter).catch(e => { console.warn('Emberfolk-Pflanzen nicht geladen', e); return null; });
  const haeuserDa = dorf ? dorfHaeuser(N, welt, mobil, G).catch(e => console.warn('Dorf nicht geladen', e)) : null;
  const dummy = new THREE.Object3D(), farbe = new THREE.Color(), szene = N.szene;
  let [himmelT, bodenD, bodenN, rindeD, tanneT, kieferT, fernT, grasT, busch, fels1, fels2, farn, stumpf1, stumpf2, stamm, aeste, kraut] = await Promise.all([
    mobil ? ktxOder('./tex/himmel.ktx2', () => bild('./tex/himmel.jpg')) : bild(vierK(mobil) ? './tex/himmel_8k.jpg' : './tex/himmel.jpg'), mobil && handySf() !== '_g' ? ktxBild('./tex/boden_d_2k.ktx2', [2, 2]) : bild('./tex/boden_d' + (vierK(mobil) ? '_4k' : !mobil && scharfWahl(mobil) ? '_2k' : '') + '.webp', true, [2, 2]), mobil ? null : bild('./tex/boden_n' + (scharfWahl(mobil) ? '_2k' : '') + '.webp', false, [2, 2]), mobil ? ktxOder('./tex/rinde_d.ktx2', () => bild('./tex/rinde_d.webp', true, [2, 5]), [2, 5]) : bild('./tex/rinde_d' + (scharfWahl(mobil) ? '_2k' : '') + '.webp', true, [2, 5]),
    ...['tanne', 'kiefer'].map(n => mobil && !winter ? ktxOder('./tex/' + n + '.ktx2', () => bild('./tex/' + n + '.webp')) : bild('./tex/' + n + '.webp')), /* im Winter wird der Schnee in das Bild gemalt, dafür braucht es das Original */ bild('./tex/nadelwand.webp', true, [3, 1]), bild('./tex/gras.webp'),
    teile('./modelle/n_busch.glb', 'einheit'), teile('./modelle/n_fels1.glb'), teile('./modelle/n_fels2.glb'), teile('./modelle/n_farn.glb'),
    teile('./modelle/n_stumpf1.glb'), teile('./modelle/n_stumpf2.glb'), teile('./modelle/n_stamm.glb', 'keine'), teile('./modelle/n_aeste.glb', 'keine'), teile('./modelle/n_kraut.glb', 'keine')]);

  if (!mobil && scharfWahl(mobil)) { /* PC: liegende Stämme, Äste und Brennnesseln mit 2K statt 512 */ const neu = async (l, n) => { try { const q = l.filter(t => t.mat && t.mat.map); if (!q.length) return; const t2 = await bild('./tex/' + n + '_2k.webp'); t2.flipY = false; t2.wrapS = t2.wrapT = THREE.RepeatWrapping; t2.needsUpdate = true; for (const t of q) { t.mat.map = t2; t.mat.needsUpdate = true; } } catch (e) { } }; await Promise.all([neu(stamm, 'n_stamm'), neu(aeste, 'n_aeste'), neu(kraut, 'n_kraut')]); }

  if (bau) { /* Felsen, Farn und Stümpfe ebenfalls aus der Bauapp (gebacken) statt der bisherigen Modelle */
    try { const sfx = mobil ? handySf() : vierK(mobil) ? '_4k' : '', mitte = t => { const g = t.geo; g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); g.computeBoundingSphere(); return t; };
      const [bf, bfa, bs] = await Promise.all([bauTeil('p_felsb_1' + sfx, mobil, 'radius'), bauTeil('p_farn_1' + sfx, mobil, 'radius'), bauTeil('p_stumpf_1' + sfx, mobil, 'radius')]);
      fels1 = [mitte(bf)]; fels2 = []; farn = [mitte(bfa)]; stumpf1 = [mitte(bs)]; stumpf2 = [{ ...bs }]; } catch (e) { console.warn('Bauapp-Kleinteile nicht geladen', e); } }

  // ---- Himmel: echtes Panorama (nur die obere Hälfte ist gespeichert), Sonne passend zum Sonnenlicht gedreht
  himmelT.wrapS = THREE.RepeatWrapping; himmelT.wrapT = THREE.ClampToEdgeWrapping; himmelT.repeat.set(1, 2048 / 1100); himmelT.offset.set(0, 1 - 2048 / 1100); himmelT.anisotropy = 1;
  N.himmel.material = new THREE.MeshBasicMaterial({ map: himmelT, side: THREE.BackSide, fog: false, depthWrite: false }); N.himmel.rotation.y = -1.129;
  const dunst = new THREE.Color(winter ? 0xdfe6ec : steppe ? 0xd6cfb4 : ruinen ? 0xb4b6b2 : 0xb6c8d4); szene.fog.color.copy(dunst); if (szene.background && szene.background.isColor) szene.background.copy(dunst);

  // ---- Waldboden und Rinde
  N.boden.material = mobil ? new THREE.MeshLambertMaterial({ map: bodenD, vertexColors: true }) : new THREE.MeshStandardMaterial({ map: bodenD, normalMap: bodenN, normalScale: new THREE.Vector2(1.3, 1.3), vertexColors: true, roughness: 1, metalness: 0 });
  if (winter) { N.boden.material.map = null; N.boden.material.color.setRGB(1.12, 1.14, 1.18); N.boden.material.needsUpdate = true; } else if (steppe) N.boden.material.color.setRGB(1.95, 2.1, 2.3); else if (ruinen) N.boden.material.color.setRGB(1.9, 1.85, 1.8); else N.boden.material.color.setRGB(2.3, 2.2, 1.9);
  N.spurShader(N.boden.material); N.deckeNeu();
  N.stammMat.map = rindeD; N.stammMat.needsUpdate = true;
  // Wachturm: verwittertes Holz, Leinen für die Sandsäcke, Bretter für die Kisten
  Promise.all([bild('./tex/planken.webp', true, [1, 1]), bild('./tex/leinen.webp', true, [3, 2])]).then(([pl, le]) => { N.turmHolz[0].map = pl; N.turmHolz[0].color.setRGB(.92, .76, .58); N.turmHolz[1].map = pl; N.turmHolz[1].color.setRGB(.74, .6, .46); N.sackM.map = le; N.sackM.color.setRGB(1.25, 1.12, .82); for (const m of [...N.turmHolz, N.sackM]) m.needsUpdate = true;
    bauTurm(G, mobil).catch(e => console.warn('Wachturm nicht geladen', e));
    N.turm.traverse(o => { if (o.userData && o.userData.kiste) { o.material = new THREE.MeshLambertMaterial({ map: pl, color: new THREE.Color(.42, .5, .28) }); } }); if (winter) for (const m of N.turmHolz) m.color.multiplyScalar(1.05); }).catch(() => { });
  const istKiefer = b => b.k > .74;
  welt.baeume.forEach((b, i) => { const RB = rng(i * 11 + 5); N.staemme.setColorAt(i, farbe.setHex(istKiefer(b) ? 0xd9c4b0 : 0xb8aa9c).multiplyScalar(.78 + RB() * .3)); });
  N.staemme.instanceColor.needsUpdate = true;

  // ---- Baumkronen aus fotorealen Zweigkarten
  const kronenMat = (vorlage, map) => { vorlage.map = map; vorlage.alphaTest = .42; vorlage.side = THREE.FrontSide; vorlage.needsUpdate = true; return vorlage; };
  const mTI = kronenMat(N.nadelInnen, winter ? weissTextur(tanneT, .55) : tanneT), mKI = kronenMat(N.laubInnen, winter ? weissTextur(kieferT, .55) : kieferT), mTA = mTI.clone(), mKA = mKI.clone(); mTA.transparent = mKA.transparent = false; mTA.opacity = mKA.opacity = 1; mTA.depthWrite = mKA.depthWrite = true; for (const m of [mTI, mKI, mTA, mKA]) lebendig(m, false);
  N.nadelMat.map = winter ? weissTextur(fernT, .6) : fernT; N.nadelMat.needsUpdate = true; // ferner Wald (Kulisse)
  for (const o of [N.innen.nadel, N.innen.laub, N.aussen.nadel, N.aussen.laub]) o.visible = false;
  const weiss = new THREE.Color(1, 1, 1.03);
  const VAR = 3, geoT = [], geoK = [], geoTA = [], geoKA = []; for (let i = 0; i < VAR; i++) { geoT.push(kroneGeo('tanne', 100 + i, mobil)); geoK.push(kroneGeo('kiefer', 200 + i, mobil)); geoTA.push(kroneGeo('tanne', 100 + i, true)); geoKA.push(kroneGeo('kiefer', 200 + i, true)); }
  const gruppen = new Map();
  welt.baeume.forEach((b, i) => { const key = (i < welt.nSpiel ? 'i' : 'a') + (istKiefer(b) ? 'k' : 't') + (i % VAR); if (!gruppen.has(key)) gruppen.set(key, []); gruppen.get(key).push([b, i]); });
  if (ef) { // Bäume aus Emberfolk: innen fein, Kulisse grob; Stamm und Krone in einem Modell
    N.staemme.visible = false;
    const artVon = b => { if (b.k > .74) return 'pine'; if (winter && ef._bau) return 'fir'; /* belaubte Bäume passen nicht in den Schnee */ const q = (b.k * 7.31) % 1; return q < .13 ? 'oak' : q < .22 ? 'birch' : q < .32 ? 'maple' : 'fir'; }; // Mischwald wie in Emberfolk
    const grp = new Map(), nahR = K.GR[Math.max(0, K.GR.length - 2)]; welt.baeume.forEach((b, i) => { if (mobil && i >= welt.nSpiel && i % 2) return; /* Handy: von der reinen Kulisse außerhalb des Spielfelds nur jeder zweite Baum */ const innen = i < welt.nSpiel, lod = !innen || mobil || ef._bau ? '_g' : Math.hypot(b.x, b.z) < nahR ? '_n' : '_m', key = artVon(b) + (i % 3) + lod + '|' + (innen ? 1 : 0); /* keine Viertel mehr: das Teilen in Zellen übernimmt sektorTeilen, so bleibt die Übersicht bei wenigen Zeichenaufrufen */ if (!grp.has(key)) grp.set(key, []); grp.get(key).push([b, i]); });
    for (const [key, liste] of grp) { const [name, inn] = key.split('|'), innen = inn === '1', laub = /^(oak|birch|maple)/.test(name);
      for (const t of (ef[name] || [])) { if (winter && laub && t.blatt) continue; // Laubbäume stehen im Winter kahl
        const mesh = new THREE.InstancedMesh(t.geo, innen && t.hoch ? t.hoch : t.mat, liste.length); // im Spielfeld sind die Kronen unten ausgeastet, damit man zwischen den Stämmen hindurchsieht
        liste.forEach(([b, i], n) => { const RB = rng(i * 7 + 3), s = b.h / 6.8 * (laub ? .86 : 1), br = s * (.82 + RB() * .3); dummy.position.set(b.x, hoehe(b.x, b.z) - .05, b.z); dummy.rotation.set((RB() - .5) * .04, RB() * 6.28, (RB() - .5) * .04); dummy.scale.set(br, s, br); dummy.updateMatrix(); mesh.setMatrixAt(n, dummy.matrix);
          const hell = .6 + RB() * .22, warm = laub ? RB() : 0; farbe.setRGB(hell * (steppe ? 1.2 : 1 + warm * .18), hell, hell * (steppe ? .8 : 1 - warm * .25)); mesh.setColorAt(n, farbe); });
        mesh.userData.baum = t.blatt ? 2 : 1; mesh.userData.laubDa = !!(ef[name] || []).some(q => q.blatt && !(winter && laub)); mesh.castShadow = innen; mesh.receiveShadow = false; mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 2; mesh.matrixAutoUpdate = false; (innen && t.blatt ? N.kronen : szene).add(mesh);
        if (mobil && ef._bau) tafelDazu(G, szene, mesh, t); } }
  } else
  for (const [key, liste] of gruppen) {
    const innen = key[0] === 'i', kie = key[1] === 'k', geo = (innen ? (kie ? geoK : geoT) : (kie ? geoKA : geoTA))[+key[2]], mesh = new THREE.InstancedMesh(geo, innen ? (kie ? mKI : mTI) : (kie ? mKA : mTA), liste.length);
    liste.forEach(([b, i], n) => { const RB = rng(i * 7 + 3), y = hoehe(b.x, b.z), kr = (kie ? 3.1 : 2.9) + RB() * 1.3;
      dummy.position.set(b.x, y, b.z); dummy.rotation.set((RB() - .5) * .04, RB() * 6.28, (RB() - .5) * .04); dummy.scale.set(kr, b.h * (kie ? .98 : 1.08), kr); dummy.updateMatrix(); mesh.setMatrixAt(n, dummy.matrix);
      farbe.setRGB(.66 + RB() * .2, .84 + RB() * .2, .66 + RB() * .2).multiplyScalar((kie ? 1.02 : .92) * (.82 + RB() * .3)); if (winter) farbe.setRGB(1, 1.02, 1.05).multiplyScalar(1 + RB() * .2); else if (steppe) farbe.setRGB(farbe.r * 1.25, farbe.g * 1.05, farbe.b * .8); mesh.setColorAt(n, farbe); });
    mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false; (innen ? N.kronen : szene).add(mesh);
  }

  // ---- Büsche: echte Sträucher
  N.buesche.visible = false; N.blaetter.visible = false;
  const instanzen = (teil, liste, setze, schatten = true) => { if (!liste.length) return null; const m = new THREE.InstancedMesh(teil.geo, teil.mat, liste.length); liste.forEach((o, n) => { setze(o, n); dummy.updateMatrix(); m.setMatrixAt(n, dummy.matrix); }); m.castShadow = schatten; m.receiveShadow = true; m.frustumCulled = false; szene.add(m); return m; };
  const sektorVon = b => Math.min(5, Math.floor((Math.atan2(b.z, b.x) + Math.PI) / 6.2832 * 6));
  if (ef) { // Büsche: junge Tannen und Laubsträucher aus Emberfolk
    for (let vi = 0; vi < 3; vi++) for (let sk = 0; sk < 6; sk++) { const l = welt.buesche.filter((b, i) => i % 3 === vi && sektorVon(b) === sk), jung = vi < 2; if (!l.length) continue;
      for (const t of (ef._bau ? ef[vi === 1 ? 'bush_2' : vi === 2 ? 'bush_l' : 'fir0_g'] : ef[jung ? 'fir' + vi + '_g' : 'bush_l']) || []) { if (ef._bau && vi > 0) t._strauch = true; const m = new THREE.InstancedMesh(!t._strauch && (mobil ? t.geo.userData.weit : t.geo.userData.fern) || t.geo, ef._stoff(t.name, 0, true), l.length); // Büsche zittern und weichen aus, wenn jemand hindurchkriecht
        l.forEach((b, n) => { const RB = rng(Math.round(b.x * 31 + b.z * 17) + 1); dummy.position.set(b.x, hoehe(b.x, b.z) - .04, b.z); dummy.rotation.set(0, b.k * 40, 0); if (jung && !t._strauch) dummy.scale.setScalar(.25 + b.r * .11 + (b.h - 1) * .05); else if (t._strauch) dummy.scale.setScalar(b.r * 1.05); else dummy.scale.set(b.r * 1.15, b.h * .8, b.r * 1.15); dummy.updateMatrix(); m.setMatrixAt(n, dummy.matrix); const hell = .68 + RB() * .2; farbe.setRGB(hell, hell, hell); m.setColorAt(n, farbe); });
        m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); m.boundingSphere.radius += 1; m.matrixAutoUpdate = false; szene.add(m);
        if (mobil && ef._bau) tafelDazu(G, szene, m, { geo: m.geometry, mat: m.material }); } }
  } else
  { const mB = lebendig(mTA.clone(), true), geoB = [kroneGeo('busch', 301), kroneGeo('busch', 302), kroneGeo('busch', 303)];
    geoB.forEach((g, vi) => { const l = welt.buesche.filter((b, i) => i % 3 === vi), m = new THREE.InstancedMesh(g, mB, l.length); l.forEach((b, n) => { const RB = rng(b.i * 5 + 1); dummy.position.set(b.x, hoehe(b.x, b.z) - .05, b.z); dummy.rotation.set(0, b.k * 40, 0); dummy.scale.set(b.r * 1.12, b.h * 1.2, b.r * 1.12); dummy.updateMatrix(); m.setMatrixAt(n, dummy.matrix); farbe.setRGB(.8 + RB() * .25, .95 + RB() * .2, .75 + RB() * .2).multiplyScalar(1.1); if (winter) farbe.setRGB(1, 1.02, 1.05).multiplyScalar(1 + RB() * .15); else if (steppe) farbe.setRGB(farbe.r * 1.3, farbe.g * 1.05, farbe.b * .75); m.setColorAt(n, farbe); }); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; szene.add(m); }); }
  busch.forEach(t => pflanzenMat(t.mat));
  if (!winter && !ef) busch.forEach((t, vi) => instanzen(t, welt.buesche.filter((b, i) => i % busch.length === vi), b => { dummy.position.set(b.x, hoehe(b.x, b.z) - .06, b.z); dummy.rotation.set(0, b.k * 40, 0); dummy.scale.set(b.r * 1.3, b.h * .8, b.r * 1.3); }, false));

  // ---- Felsen mit Moos
  N.felsen.visible = false;
  const fels = [...fels1, ...fels2]; fels.forEach(t => { t.mat.roughness = 1; t.mat.metalness = 0; if (mobil) t.mat.normalMap = null; if (winter && !t.mat.userData.schneeB) { t.mat.map = weissTextur(t.mat.map, .7); t.mat.needsUpdate = true; } });
  fels.forEach((t, vi) => { const m = instanzen(t, welt.felsen.filter((f, i) => i % fels.length === vi), f => { dummy.position.set(f.x, hoehe(f.x, f.z) - f.r * .18, f.z); dummy.rotation.set(0, f.k * 30, 0); dummy.scale.setScalar(f.r * 1.2); }); if (m && mobil && ef && ef._bau) tafelDazu(G, szene, m, t); });

  // ---- Farn, Kräuter, Stümpfe, liegende Stämme, Äste (nur Kulisse, überall gleich)
  N.farn.visible = false;
  const R = rng(welt.seed * 31 + 9), frei = (x, z, ab) => { for (const b of welt.baeume) if (Math.abs(b.x - x) < ab && Math.abs(b.z - z) < ab) return false; return true; };
  const streu = (anz, rMin, rMax, ab = 0) => { const l = []; let versuche = 0; while (l.length < anz && versuche++ < anz * 6) { const rr = Math.sqrt(rMin * rMin + R() * (rMax * rMax - rMin * rMin)), a = R() * 6.2832, x = rr * Math.cos(a), z = rr * Math.sin(a); if (ab && !frei(x, z, ab)) continue; l.push({ x, z, k: R(), s: R() }); } return l; };
  farn.forEach(t => pflanzenMat(t.mat)); const farnLeicht = farn.slice().sort((a, b) => a.geo.index.count - b.geo.index.count);
  if (winter) farn.forEach(t => { if (t.mat.userData.schneeB) return; t.mat.map = weissTextur(t.mat.map, .75); t.mat.needsUpdate = true; });
  const nFarn = winter ? (mobil ? 300 : 1300) : steppe ? 300 : ruinen ? 700 : mobil ? 500 : 2400, farnOrte = streu(nFarn, 10, K.R + 30);
  farnLeicht.forEach((t, vi) => { const anteil = vi < 2 ? .38 : .12, von = Math.floor(nFarn * (vi < 2 ? vi * .38 : .76 + (vi - 2) * .12)); instanzen(t, farnOrte.slice(von, von + Math.floor(nFarn * anteil)), o => { const s = .45 + o.s * .5; dummy.position.set(o.x, hoehe(o.x, o.z) - .03, o.z); dummy.rotation.set(0, o.k * 40, 0); dummy.scale.setScalar(s); }, false); });
  kraut.forEach(t => pflanzenMat(t.mat)); const krautKlein = kraut.slice().sort((a, b) => a.geo.index.count - b.geo.index.count)[0];
  { const g = krautKlein.geo; g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); }
  instanzen(krautKlein, streu(winter ? 0 : mobil ? 200 : 900, 12, K.R + 20), o => { dummy.position.set(o.x, hoehe(o.x, o.z) - .02, o.z); dummy.rotation.set(0, o.k * 40, 0); dummy.scale.setScalar(1.6 + o.s * 1.6); }, false);
  for (const t of [...stumpf1, ...stumpf2, ...stamm, ...aeste]) { t.mat.roughness = 1; t.mat.metalness = 0; if (mobil) t.mat.normalMap = null; if (winter && !t.mat.userData.schneeB) { t.mat.map = weissTextur(t.mat.map, .6); t.mat.needsUpdate = true; } }
  const stumpfOrte = streu(mobil ? 16 : 46, 12, K.R + 25, 1.6);
  [...stumpf1, ...stumpf2].forEach((t, vi) => instanzen(t, stumpfOrte.filter((o, i) => i % 2 === vi), o => { dummy.position.set(o.x, hoehe(o.x, o.z) - .1, o.z); dummy.rotation.set(0, o.k * 40, 0); dummy.scale.setScalar(.42 + o.s * .25); }));
  { const t = stamm[0], g = t.geo; g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    instanzen(t, streu(mobil ? 8 : 26, 14, K.R + 25, 2.2), o => { dummy.position.set(o.x, hoehe(o.x, o.z) - .05, o.z); dummy.rotation.set(0, o.k * 40, 0); dummy.scale.setScalar(1.1 + o.s * .9); }); }
  { const orte = streu(mobil ? 40 : 170, 9, K.R + 25); aeste.forEach((t, vi) => { const g = t.geo; g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    instanzen(t, orte.filter((o, i) => i % aeste.length === vi), o => { dummy.position.set(o.x, hoehe(o.x, o.z) - .02, o.z); dummy.rotation.set(0, o.k * 40, 0); dummy.scale.setScalar(1.2 + o.s * 1.2); }, false); }); }
  if (ef) { // weitere Pflanzen und Steine aus Olivers Baukasten: Beerensträucher, Heide, Totholz, Pilze, Klee, Wildblumen, Findlinge, Kiesel
    const setzen = (name, liste, fn) => { for (const t of ef[name] || []) { const m = instanzen({ geo: t.geo, mat: ef._stoff(t.name, 0, false) }, liste, fn, false); if (m) { m.computeBoundingSphere(); m.frustumCulled = false; } } };
    const lage = (o, s, tief = .02) => { dummy.position.set(o.x, hoehe(o.x, o.z) - tief, o.z); dummy.rotation.set(0, o.k * 40, 0); dummy.scale.setScalar(s); };
    const innen = K.GR[K.GR.length - 1], f = mobil ? .4 : 1, fl = (K.R / 92) ** 2;
    if (!steppe) { setzen('berries', [...streu(Math.round(46 * f), 9, innen, 1), ...streu(Math.round(90 * f * fl), innen, K.R + 10, 1)], o => lage(o, .7 + o.s * .5)); // im Ring am Turm besonders dicht
      setzen('heather_l', [...streu(Math.round(110 * f), 8, innen), ...streu(Math.round(160 * f * fl), innen, K.R + 10)], o => lage(o, .7 + o.s * .6));
      setzen('totholz', streu(Math.round(34 * f * fl), 9, K.R + 20, 1.5), o => lage(o, .8 + o.s * .5, .05));
      if (!winter) { setzen('mush', streu(Math.round(120 * f * fl), 8, K.R), o => lage(o, .7 + o.s * .8)); setzen('klee', [...streu(Math.round(120 * f), 8, innen), ...streu(Math.round(220 * f * fl), innen, K.R)], o => lage(o, .8 + o.s * .7));
        setzen('wblume0', [...streu(Math.round(70 * f), 8, innen), ...streu(Math.round(110 * f * fl), innen, K.R)], o => lage(o, .8 + o.s * .5)); setzen('wblume1', streu(Math.round(120 * f * fl), 8, K.R), o => lage(o, .7 + o.s * .5)); } }
    ['rock0', 'rock1', 'rock2'].forEach((n, i) => setzen(n, streu(Math.round((steppe || ruinen ? 26 : 12) * f * fl), 9, K.R + 20, 2).filter((o, j) => j % 3 === i || true).slice(0, 40), o => lage(o, .16 + o.s * .22, .1))); // kleine Findlinge bis etwa kniehoch, ohne Kollision
    setzen('pebbles', [...streu(Math.round(40 * f), 8, innen), ...streu(Math.round(90 * f * fl), innen, K.R + 10)], o => lage(o, .6 + o.s * .7)); }
  { // Bruchholz und Steine in Gruppen: von Kieseln bis zu kniehohen Brocken, dazwischen Stöcke
    const zentren = streu(mobil ? 70 : 190, 8, K.R + 20), steine = [], stoecke = [];
    for (const c of zentren) { const n = 2 + Math.floor(c.s * 7), gross = c.k > .8; for (let i = 0; i < n; i++) { const a = R() * 6.2832, d = R() * R() * (gross ? 2.6 : 1.6), o = { x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d, k: R(), s: R() }; if (R() < (steppe || ruinen ? .8 : .5)) { o.g = i === 0 && gross ? .3 + R() * .16 : R() < .25 ? .13 + R() * .12 : .035 + R() * .07; steine.push(o); } else stoecke.push(o); } }
    fels.forEach((t, vi) => { const m = instanzen(t, steine.filter((o, i) => i % fels.length === vi), o => { dummy.position.set(o.x, hoehe(o.x, o.z) - o.g * .35, o.z); dummy.rotation.set(o.k * 3, o.s * 40, o.k * 2); dummy.scale.set(o.g * (.8 + o.s * .5), o.g * (.55 + o.k * .4), o.g); }, false); if (m) m.userData.kleinFest = true; });
    if (!steppe) aeste.forEach((t, vi) => instanzen(t, stoecke.filter((o, i) => i % aeste.length === vi), o => { dummy.position.set(o.x, hoehe(o.x, o.z) + .01, o.z); dummy.rotation.set(0, o.k * 40, 0); dummy.scale.setScalar(.35 + o.s * .8); }, false)); }

  // ---- Gras: Foto-Büschel statt gemalter Halme; die Farbflecken der Karte bleiben als leichte Tönung
  N.grasMat.map = winter ? weissTextur(grasT, .55) : grasT; N.grasMat.alphaTest = .3; N.grasMat.needsUpdate = true;
  { const c = N.grasM.instanceColor.array; for (let i = 0; i < c.length; i += 3) { const mx = Math.max(c[i], c[i + 1], c[i + 2], .001), f = .62; c[i] = (c[i] / mx * f + (1 - f)) * 1.25; c[i + 1] = (c[i + 1] / mx * f + (1 - f)) * 1.25; c[i + 2] = (c[i + 2] / mx * f + (1 - f)) * (winter ? 1.3 : 1.1); } N.grasM.instanceColor.needsUpdate = true; }

  G.renderer.belichtungBasis = winter ? 1.16 : 1.22; G.renderer.toneMappingExposure = G.renderer.belichtungBasis;
  if (winter) { N.sonne.color.setHex(0xfff0dc); G.setzeWetter.neu = true; G.setzeWetter('klar'); } // kaltes, weiches Winterlicht und Dunst von Anfang an
  if (!/[?&]ganz=1/.test(location.search)) try { G._n.sektoren = sektorTeilen(G.szene); } catch (e) { console.warn('Sektoren nicht geteilt', e); }
  G.renderer.shadowMap.needsUpdate = true;
  if (haeuserDa) await haeuserDa;
  return true;
}
