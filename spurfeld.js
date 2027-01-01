// Sniper Tower – Interaktionsfeld: eine Karte auf der Grafikkarte, in die alle Kriechspuren gezeichnet werden. Boden, Gras und Ghillie lesen dieselbe Karte.
// R = Nähe zur Spurmitte (1 in der Mitte, 0 am Rand, dazwischen gleichmäßig: daraus formt der Bodenshader Sohle, Wand und Wulst), G = platt gedrücktes Gras, B = Stärke (schnell gekrochen), A = Laufrichtung.
import * as THREE from './lib/three.module.js';
export const SPUR_BREIT = .62; /* halbe Breite des Felds in m */
export function baueSpurfeld(renderer, halb, groesse) {
  const rt = new THREE.WebGLRenderTarget(groesse, groesse, { depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.UnsignedByteType });
  const MAX = 1700, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const aS = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), aP = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2); aS.setUsage(THREE.DynamicDrawUsage); aP.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aS', aS); g.setAttribute('aP', aP); g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor, uniforms: { uH: { value: halb } },
    vertexShader: `attribute vec4 aS; attribute vec2 aP; uniform float uH; varying vec2 vP; varying vec4 vS; varying vec2 vA;
void main(){ vec2 a = aS.xy, b = aS.zw, d = b - a; float l = max(length(d), .001); d /= l; vec2 n = vec2(-d.y, d.x), m = (a + b) * .5; vP = m + d * position.x * (l * .5 + ${SPUR_BREIT.toFixed(2)}) + n * position.y * ${SPUR_BREIT.toFixed(2)}; vS = aS; vA = aP; gl_Position = vec4(vP / uH, 0.0, 1.0); }`,
    /* Abstand zur Strecke statt Stempel: aneinandergereihte Strecken ergeben mit „Maximum“ eine nahtlose Bahn. Ellbogen und Knie drücken seitlich versetzt ein. */
    fragmentShader: `varying vec2 vP; varying vec4 vS; varying vec2 vA;
void main(){ vec2 a = vS.xy, ab = vS.zw - a, ap = vP - a; float l2 = max(dot(ab, ab), 1e-5), t = clamp(dot(ap, ab) / l2, 0.0, 1.0), d = length(ap - ab * t), l = sqrt(l2), q = (ab.x * ap.y - ab.y * ap.x) / l, s = vA.y + dot(ap, ab) / l;
 float takt = s / .46, seite = mod(floor(takt), 2.0) * 2.0 - 1.0; vec2 e = vec2((fract(takt) - .5) * .46, q - seite * .3); float knie = 1.0 - smoothstep(.05, .17, length(e * vec2(.8, 1.0)));
 float n = clamp(1.0 - d / ${SPUR_BREIT.toFixed(2)}, 0.0, 1.0); if (n <= 0.0) discard; float tief = step(vA.x, 2.5), schnell = step(1.5, vA.x) * tief;
 float r = max(n, knie * .8 * step(.03, n)) * tief, w = atan(ab.y, ab.x) / 6.28318 + .5; gl_FragColor = vec4(r, smoothstep(.12, .5, n), schnell * step(.3, n), w); }` });
  const netz = new THREE.Mesh(g, mat); netz.frustumCulled = false; const sz = new THREE.Scene(); sz.add(netz); const kam = new THREE.Camera(), farbe = new THREE.Color(); let letzte = [], bogen = new Map();
  function zeichne(von, leeren) { const r = renderer, alt = r.getRenderTarget(), ac = r.autoClear, al = r.getClearAlpha(); r.getClearColor(farbe); r.setRenderTarget(rt); r.autoClear = false; if (leeren) { r.setClearColor(0x000000, 0); r.clear(true, false, false); } if (g.instanceCount) r.render(sz, kam); r.setRenderTarget(alt); r.setClearColor(farbe, al); r.autoClear = ac; }
  /* Liste [x, z, Stärke, Spieler]. Kommen nur Punkte dazu, wird nur das neue Stück gezeichnet; sonst die ganze Karte in einem einzigen Aufruf. */
  function setze(liste) { liste = liste.slice(-MAX); const gleich = (p, q) => p[0] === q[0] && p[1] === q[1] && p[3] === q[3], dazu = letzte.length > 0 && liste.length >= letzte.length && gleich(liste[0], letzte[0]) && gleich(liste[letzte.length - 1], letzte[letzte.length - 1]); let i0 = dazu ? letzte.length : 0; if (dazu && liste.length === letzte.length) return false; if (!dazu) bogen = new Map(); let n = 0; const A = aS.array, P = aP.array;
    for (let i = i0; i < liste.length; i++) { const e = liste[i], k = e[3] == null ? 'x' : e[3], v = bogen.get(k), l = v ? Math.hypot(e[0] - v.x, e[1] - v.z) : 0, weiter = v && l <= 3.2; if (!weiter || l > .02) { A[n * 4] = weiter ? v.x : e[0]; A[n * 4 + 1] = weiter ? v.z : e[1]; A[n * 4 + 2] = e[0]; A[n * 4 + 3] = weiter ? e[1] : e[1] + .01; P[n * 2] = e[2]; P[n * 2 + 1] = weiter ? v.s : 0; n++; } bogen.set(k, { x: e[0], z: e[1], s: (weiter ? v.s + l : 0) % 92 }); }
    letzte = liste; g.instanceCount = n; for (const a of [aS, aP]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } zeichne(i0, !dazu); return true; }
  zeichne(0, true);
  return { rt, get n() { return letzte.length; }, tex: rt.texture, setze, neu() { letzte = []; g.instanceCount = 0; zeichne(0, true); }, weg() { rt.dispose(); g.dispose(); mat.dispose(); } };
}
/* Gemeinsamer Shader-Baustein: welche Bodenart liegt hier, und wie sieht dort eine Spur aus? Braucht srN(vec2) (Rauschen), uSpur, uSpurM, uNass, uDruck. */
export const bodenArtGLSL = karte => `
/* x Erde, y Moos, z Laub, w Gras: Anteile, zusammen 1. Schlamm entsteht aus Erde und Nässe. */
vec4 bodenArt(vec2 p) { float a = srN(p * .31 + 17.0), b = srN(p * .83 + 41.0), c = srN(p * .19 + 73.0); ${karte === 'steppe' || karte === 'winter' ? 'return vec4(1.0, 0.0, 0.0, 0.0);' : `float erde = smoothstep(.5, .74, a * .65 + b * .35), moos = smoothstep(.55, .8, c * .7 + b * .3) * (1.0 - erde), laub = smoothstep(.52, .78, srN(p * .47 + 5.0) * .7 + b * .3) * (1.0 - erde) * (1.0 - moos); return vec4(erde, moos, laub, max(0.0, 1.0 - erde - moos - laub));`} }
/* Höhe der Spur: -1 ganze Tiefe, 0 unberührt, darüber der Wulst */
float spurForm(vec2 p, float s, float st, vec4 art, float nass) { if (s < .012) return 0.0; float n1 = srN(p * 5.3 + 2.0), n2 = srN(p * 17.0 + 9.0); float k = s + ((n1 - .5) * .26 + (n2 - .5) * .12) * smoothstep(.02, .2, s) * (1.0 - smoothstep(.7, 1.0, s) * .6);
 float schlamm = art.x * nass, tiefe = dot(art, vec4(${karte === 'winter' ? '1.0' : karte === 'steppe' ? '.95' : '.82'}, .8, .62, .5)) + schlamm * .35, rand = dot(art, vec4(${karte === 'winter' ? '.3' : '.42'}, .05, .34, .1)) + schlamm * .3;
 float sohle = smoothstep(.3, mix(.62, .8, art.y), k), wulst = smoothstep(.03, .2, k) * (1.0 - smoothstep(.22, .42, k)) * (.55 + .9 * n1); float korn = (n2 - .5) * .16 + (srN(p * 41.0) - .5) * .08 * (1.0 - art.y);
 return -sohle * tiefe * (.84 + .16 * st) + wulst * rand + sohle * korn * tiefe; }
float spurHoehe(vec2 p, vec4 art, float nass) { vec4 t = texture2D(uSpur, p * uSpurM.x + .5); return spurForm(p, t.r, t.b, art, nass); }
`;
