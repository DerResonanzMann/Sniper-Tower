// Nachbearbeitung für den PC: Umgebungsverdeckung, Bodendunst mit Sonnenlicht, Lichtstrahlen, Glühen und Farbkorrektur.
// Die Szene wird mit 4-facher Kantenglättung samt Tiefe in ein HDR-Bild gezeichnet, daraus entstehen die Effekte in halber und viertel Auflösung.
import * as THREE from './lib/three.module.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const GEM = `varying vec2 vUv; uniform sampler2D tTiefe; uniform mat4 uPI;
vec3 ort(vec2 u){ float d = texture2D(tTiefe, u).x; vec4 p = uPI * vec4(u * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float zuf(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`;

export function baueNachbild(G, tag) {
  const R = G.renderer, sz = new THREE.Scene(), cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; sz.add(quad);
  const ziel = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }, o));
  const haupt = ziel(4, 4, { samples: 4, depthBuffer: true }); haupt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const ao = ziel(2, 2, { type: THREE.UnsignedByteType }), licht = ziel(1, 1), licht2 = ziel(1, 1);
  const P = { uPI: { value: new THREE.Matrix4() }, tTiefe: { value: haupt.depthTexture } }, stoff = (fs, u, o = {}) => new THREE.ShaderMaterial(Object.assign({ vertexShader: VS, fragmentShader: GEM + fs, uniforms: Object.assign({}, P, u), depthTest: false, depthWrite: false, toneMapped: false }, o));
  /* Umgebungsverdeckung: 12 Proben in einer Spirale; nur nahe, tatsächlich davorliegende Flächen zählen */
  const mAO = stoff(`uniform vec2 uPx; uniform float uF; void main(){ float d0 = texture2D(tTiefe, vUv).x; if (d0 >= 1.0) { gl_FragColor = vec4(1.0); return; }
    vec3 p = ort(vUv); float w = -p.z; if (w > 70.0) { gl_FragColor = vec4(1.0); return; }
    vec3 r1 = ort(vUv + vec2(uPx.x, 0.0)) - p, r2 = p - ort(vUv - vec2(uPx.x, 0.0)), o1 = ort(vUv + vec2(0.0, uPx.y)) - p, o2 = p - ort(vUv - vec2(0.0, uPx.y));
    vec3 n = normalize(cross(abs(r1.z) < abs(r2.z) ? r1 : r2, abs(o1.z) < abs(o2.z) ? o1 : o2));
    float rad = .55, rs = clamp(rad * uF / w, .004, .12), a = zuf(gl_FragCoord.xy) * 6.2832, s = 0.0;
    for (int i = 0; i < 12; i++) { float f = (float(i) + .5) / 12.0, t = a + float(i) * 2.3999; vec2 q = vUv + vec2(cos(t) * uPx.x / uPx.y, sin(t)) * rs * sqrt(f); vec3 v = ort(q) - p; float l = length(v); s += max(0.0, dot(n, v) / (l + .001) - .12) * smoothstep(rad * 1.6, rad * .3, l); }
    gl_FragColor = vec4(vec3(mix(1.0 - clamp(s / 12.0 * 2.1, 0.0, .8), 1.0, smoothstep(40.0, 70.0, w))), 1.0); }`, { uPx: { value: new THREE.Vector2() }, uF: { value: 1 } });
  /* Lichtquelle für Strahlen und Glühen: Himmel rund um die Sonne (Strahlen, Kanal a) und überhelle Stellen (Glühen, rgb) */
  const mHell = stoff(`uniform sampler2D tBild; uniform vec3 uSonne; uniform float uSeite; void main(){ vec3 c = min(texture2D(tBild, vUv).rgb, vec3(6.0)); float h = max(c.r, max(c.g, c.b)), d = texture2D(tTiefe, vUv).x; vec2 q = (vUv - uSonne.xy) * vec2(uSeite, 1.0); gl_FragColor = vec4(c * smoothstep(1.1, 2.6, h), step(1.0, d) * smoothstep(.75, .0, length(q)) * uSonne.z); }`, { tBild: { value: haupt.texture }, uSonne: { value: new THREE.Vector3() }, uSeite: { value: 1 } });
  const mStrahl = stoff(`uniform sampler2D tHell; uniform vec3 uSonne; uniform vec2 uPx; void main(){ vec3 g = vec3(0.0); for (int i = 0; i < 12; i++) { float t = float(i) * 2.3999, r = sqrt((float(i) + .5) / 12.0) * 9.0; g += texture2D(tHell, vUv + vec2(cos(t), sin(t)) * r * uPx).rgb; }
    float s = 0.0; if (uSonne.z > .01) { vec2 dv = (uSonne.xy - vUv) / 28.0 * .85; vec2 q = vUv + dv * zuf(gl_FragCoord.xy); float g2 = 1.0; for (int i = 0; i < 28; i++) { s += texture2D(tHell, q).a * g2; g2 *= .955; q += dv; } s /= 16.0; } gl_FragColor = vec4(g / 12.0, s); }`, { tHell: { value: licht.texture }, uSonne: mHell.uniforms.uSonne, uPx: { value: new THREE.Vector2() } });
  const mEnd = stoff(`uniform sampler2D tBild, tAO, tLicht; uniform vec2 uPx; uniform mat4 uWelt; uniform vec3 uKam, uDunst, uSonneR, uSonneF; uniform float uDichte, uZeit, uSeite, uBoden, uNacht;
    float aoGlatt(float w){ float s = 0.0, g = 0.0; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 q = vUv + vec2(float(x), float(y)) * uPx * 2.0; float d = -ort(q).z, k = exp(-abs(d - w) * 6.0 / max(1.0, w * .12)); s += texture2D(tAO, q).r * k; g += k; } return s / max(g, .001); }
    void main(){ vec4 b = texture2D(tBild, vUv); vec3 c = b.rgb; { /* Nachschärfen, an Kanten begrenzt (wie CAS): bringt Textureinzelheiten hervor, ohne Ränder zu überzeichnen */ vec3 n1 = texture2D(tBild, vUv + vec2(uPx.x, 0.0)).rgb, n2 = texture2D(tBild, vUv - vec2(uPx.x, 0.0)).rgb, n3 = texture2D(tBild, vUv + vec2(0.0, uPx.y)).rgb, n4 = texture2D(tBild, vUv - vec2(0.0, uPx.y)).rgb, mi = min(c, min(min(n1, n2), min(n3, n4))), ma = max(c, max(max(n1, n2), max(n3, n4))); float ko = dot(ma - mi, vec3(.333)) / (dot(ma, vec3(.333)) + .02); c = clamp(c + (c * 4.0 - n1 - n2 - n3 - n4) * mix(.32, .06, clamp(ko * 1.4, 0.0, 1.0)), mi * .9, ma * 1.1); } float d0 = texture2D(tTiefe, vUv).x; vec3 p = ort(vUv); float w = -p.z;
      if (d0 < 1.0) { float a = aoGlatt(w); c *= mix(vec3(a), vec3(1.0), .12 + .25 * clamp(dot(c, vec3(.33)), 0.0, 1.0)); }
      /* Bodendunst: Dichte nimmt mit der Höhe ab, entlang des Sehstrahls geschlossen aufsummiert; zur Sonne hin leuchtet er warm */
      vec3 wo = (uWelt * vec4(d0 < 1.0 ? p : normalize(p) * 260.0, 1.0)).xyz, v = wo - uKam; float L = min(length(v), 260.0); v = normalize(v); float k = .22, h0 = max(uKam.y - uBoden, 0.0), dy = v.y * k, e = exp(-h0 * k), q = abs(dy) < .0005 ? L : (1.0 - exp(-dy * L)) / dy, nb = 1.0 - exp(-uDichte * e * clamp(q, 0.0, 400.0));
      float ph = pow(max(dot(v, uSonneR), 0.0), 7.0); c = mix(c, uDunst * .85 + uSonneF * (.05 + .7 * ph), clamp(nb, 0.0, .72));
      vec4 l = texture2D(tLicht, vUv); c += l.rgb * .55 + uSonneF * l.a * .42;
      /* Farbkorrektur: Schatten leicht kühl, Lichter warm, etwas mehr Kontrast und Sättigung, sanfte Randabdunklung */
      float y = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(y), c, 1.07); c *= mix(vec3(.95, 1.0, 1.07), vec3(1.05, 1.0, .94), smoothstep(.02, .55, y)); c = max(c, 0.0); c = pow(c / .18, vec3(1.13)) * .18;
      vec2 r = (vUv - .5) * vec2(mix(1.0, uSeite, .5), 1.0); c *= 1.0 - .34 * smoothstep(.35, .95, length(r));
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (zuf(gl_FragCoord.xy + fract(uZeit) * 61.0) - .5) / 255.0; }`,
    { tBild: { value: haupt.texture }, tAO: { value: ao.texture }, tLicht: { value: licht2.texture }, uPx: { value: new THREE.Vector2() }, uWelt: { value: new THREE.Matrix4() }, uKam: { value: new THREE.Vector3() }, uDunst: { value: new THREE.Color() }, uSonneR: { value: new THREE.Vector3() }, uSonneF: { value: new THREE.Color() }, uDichte: { value: .01 }, uZeit: { value: 0 }, uSeite: { value: 1 }, uBoden: { value: 0 }, uNacht: { value: 0 } }, { toneMapped: true });
  const gr = new THREE.Vector2(), v = new THREE.Vector3(); let bw = 0, bh = 0;
  const lauf = (m, z) => { quad.material = m; R.setRenderTarget(z); R.render(sz, cam); };
  function zeichne(szene, kamera, o = {}) {
    R.getDrawingBufferSize(gr); if (gr.x !== bw || gr.y !== bh) { bw = gr.x; bh = gr.y; haupt.setSize(bw, bh); ao.setSize(Math.max(1, bw >> 1), Math.max(1, bh >> 1)); licht.setSize(Math.max(1, bw >> 2), Math.max(1, bh >> 2)); licht2.setSize(Math.max(1, bw >> 2), Math.max(1, bh >> 2)); mAO.uniforms.uPx.value.set(2 / bw, 2 / bh); mStrahl.uniforms.uPx.value.set(4 / bw, 4 / bh); mEnd.uniforms.uPx.value.set(1 / bw, 1 / bh); }
    const alt = R.info.autoReset, seite = bw / bh, s = (o.G || G)._n.sonne; R.info.autoReset = false;
    R.setRenderTarget(haupt); R.render(szene, kamera);
    P.uPI.value.copy(kamera.projectionMatrixInverse); mAO.uniforms.uF.value = kamera.projectionMatrix.elements[5] * .5;
    v.copy(s.position).sub(s.target.position).normalize(); const E = mEnd.uniforms; E.uSonneR.value.copy(v); const hell = Math.min(1.2, s.intensity / 3.5); E.uSonneF.value.copy(s.color).multiplyScalar(hell); E.uDunst.value.copy(szene.fog ? szene.fog.color : E.uDunst.value);
    const sb = v.multiplyScalar(500).add(kamera.position).project(kamera), vorn = sb.z < 1 && sb.z > -1; mHell.uniforms.uSonne.value.set(sb.x * .5 + .5, sb.y * .5 + .5, vorn ? hell * Math.max(0, 1 - Math.max(0, Math.max(Math.abs(sb.x), Math.abs(sb.y)) - 1) * 1.2) : 0); mHell.uniforms.uSeite.value = seite;
    E.uWelt.value.copy(kamera.matrixWorld); E.uKam.value.copy(kamera.position); E.uSeite.value = seite; E.uZeit.value = performance.now() / 1000; E.uBoden.value = o.boden || 0; E.uDichte.value = o.dichte ?? .012;
    lauf(mAO, ao); lauf(mHell, licht); lauf(mStrahl, licht2); lauf(mEnd, null); void alt; }
  return { zeichne, weg() { for (const t of [haupt, ao, licht, licht2]) t.dispose(); haupt.depthTexture.dispose(); for (const m of [mAO, mHell, mStrahl, mEnd]) m.dispose(); quad.geometry.dispose(); } };
}
