// Pfützen mit ebener Spiegelung: Am PC wird die Szene aus der gespiegelten Kamera in ein kleines Bild gezeichnet, am Handy spiegeln sie nur die Himmelsfarbe.
import * as THREE from './lib/three.module.js';
import { K, hoehe, gras, rng, basisR } from './logik.js?v=0.57.0';

export function bauePfuetzen(G, welt, karte, grob) {
  if (karte === 'winter') return null;
  const szene = G.szene, RA = rng((welt.seed || 1) * 7 + 77), pos = [], uv = [], zu = [], idx = [], liste = [], N = grob ? 20 : 44, imKasten = (x, z, r) => (welt.mauern || []).concat(welt.kaesten || []).some(m => x > m.x0 - r && x < m.x1 + r && z > m.z0 - r && z < m.z1 + r);
  for (let v = 0; v < 9000 && liste.length < N; v++) { const r = .9 + RA() * RA() * 2.4, d = 9 + Math.sqrt(RA()) * (K.R - 12), a = RA() * 6.2832, x = Math.cos(a) * d, z = Math.sin(a) * d, h = hoehe(x, z); let lo = 1e9, hi = -1e9; for (let i = 0; i < 8; i++) { const q = hoehe(x + Math.cos(i * .785) * r, z + Math.sin(i * .785) * r); lo = Math.min(lo, q); hi = Math.max(hi, q); }
    if (hi - h > .22 || h - lo > .05 || gras(x, z) > (v < 6000 ? .3 : .5) /* kahle Stellen und Wege, im hohen Gras sähe man sie nicht */ || imKasten(x, z, r) || liste.some(p => Math.hypot(p.x - x, p.z - z) < p.r + r + 3)) continue;
    const y = h + (basisR() ? .075 : .17), i0 = pos.length / 3, s = RA(); for (const [u, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + u * r * 1.25, y, z + w * r * 1.25); uv.push(u * 1.25, w * 1.25); zu.push(s, liste.length / N); } idx.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2); liste.push({ x, y, z, r }); }
  if (!liste.length) return null;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('aZ', new THREE.Float32BufferAttribute(zu, 2)); geo.setIndex(idx);
  const rt = grob ? null : new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, generateMipmaps: false }), U = { tSp: { value: rt ? rt.texture : null }, uVP: { value: new THREE.Matrix4() }, uAn: { value: 0 }, uZeit: { value: 0 }, uNass: { value: 0 }, uRegen: { value: 0 }, uGrund: { value: karte === 'steppe' ? 0 : .2 }, uHimmel: { value: new THREE.Color() }, uDunst: { value: new THREE.Color() }, uWeit: { value: new THREE.Vector2(40, 200) } };
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -24, uniforms: U,
    vertexShader: 'attribute vec2 aZ; varying vec2 vU, vZ; varying vec3 vW; void main(){ vU = uv; vZ = aZ; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tSp; uniform mat4 uVP; uniform float uAn, uZeit, uNass, uRegen, uGrund; uniform vec3 uHimmel, uDunst; uniform vec2 uWeit; varying vec2 vU, vZ; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ if (vZ.y > uGrund + uNass) discard; float r = length(vU), k = r + (n(vU * 1.7 + vZ.x * 40.0) - .5) * .75 + (n(vU * 5.0 + vZ.x * 90.0) - .5) * .2, a = smoothstep(.98, .7, k); if (a < .01) discard;
        vec2 w = vec2(n(vW.xz * 2.1 + uZeit * .5), n(vW.xz * 2.1 - uZeit * .45 + 9.0)) - .5; w *= .018;
        if (uRegen > .01) for (int i = 0; i < 2; i++) { vec2 g = vW.xz * (2.2 + float(i)), c = floor(g), f = fract(g) - .5; float t = fract(uZeit * (1.1 + .5 * h(c)) + h(c + 3.0)), l = length(f - (vec2(h(c + 5.0), h(c + 8.0)) - .5) * .5), q = sin((l - t * .5) * 50.0) * smoothstep(.09, .0, abs(l - t * .5)) * (1.0 - t); w += normalize(f + .001) * q * .035 * uRegen; }
        vec3 v = normalize(cameraPosition - vW), nn = normalize(vec3(w.x, 1.0, w.y)); float fr = .06 + .94 * pow(1.0 - clamp(dot(v, nn), 0.0, 1.0), 4.0); vec3 s = uHimmel; ${rt ? 'if (uAn > .5) { vec4 p = uVP * vec4(vW, 1.0); s = texture2D(tSp, clamp(p.xy / p.w + w * 1.2, .002, .998)).rgb; }' : ''}
        vec3 c = mix(vec3(.022, .019, .013), s, clamp(fr * 1.15 + .1, 0.0, .92)); c = mix(c, uDunst, smoothstep(uWeit.x, uWeit.y, distance(cameraPosition, vW)));
        gl_FragColor = vec4(c, a * mix(.72, .97, fr));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const netz = new THREE.Mesh(geo, mat); netz.frustumCulled = false; netz.renderOrder = 1; szene.add(netz);
  const kam = new THREE.PerspectiveCamera(), fr = new THREE.Frustum(), m4 = new THREE.Matrix4(), ku = new THREE.Sphere(), v = new THREE.Vector3(), z2 = new THREE.Vector3(), gr = new THREE.Vector2(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); let soll = false, bild = 0, weg = null;
  /* vor dem Bündeln der Pflanzen: steht eine Pfütze im Blick? Dann braucht auch die Spiegelkamera ihre Bäume */
  function vor(kamera, o) { netz.visible = !o.aus; U.uNass.value = o.nass; U.uRegen.value = o.regen ? 1 : 0; U.uZeit.value = performance.now() / 1000; if (szene.fog) { U.uDunst.value.copy(szene.fog.color); U.uHimmel.value.copy(szene.fog.color).multiplyScalar(.9); U.uWeit.value.set(szene.fog.near, szene.fog.far); }
    soll = false; szene.userData.pkF2 = null; if (!rt || o.aus || !o.spiegel) { U.uAn.value = 0; return; }
    kamera.updateMatrixWorld(); fr.setFromProjectionMatrix(m4.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse)); let b = null, bd = 34; liste.forEach((p, i) => { if (i / N > U.uGrund.value + o.nass) return; const d = Math.hypot(p.x - kamera.position.x, p.z - kamera.position.z); if (d < bd && fr.intersectsSphere(ku.set(v.set(p.x, p.y, p.z), p.r * 1.3))) { bd = d; b = p; } });
    if (!b) { U.uAn.value = 0; return; } const y = b.y; kam.position.set(kamera.position.x, 2 * y - kamera.position.y, kamera.position.z); kamera.getWorldDirection(z2); kam.up.set(0, -1, 0); kam.lookAt(kam.position.x + z2.x, kam.position.y - z2.y, kam.position.z + z2.z); kam.near = kamera.near; kam.far = kamera.far; kam.projectionMatrix.copy(kamera.projectionMatrix); kam.projectionMatrixInverse.copy(kamera.projectionMatrixInverse); kam.updateMatrixWorld(); kam.matrixWorldInverse.copy(kam.matrixWorld).invert();
    szene.userData.pkF2 = fr.setFromProjectionMatrix(m4.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse)); soll = true; }
  function spiegel(R) { if (!soll || R.shadowMap.needsUpdate || (bild++ & 1 && U.uAn.value)) return; /* jedes zweite Bild genügt */
    R.getDrawingBufferSize(gr); const w = Math.max(64, Math.round(gr.x / 3)), h = Math.max(64, Math.round(gr.y / 3)); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    if (!weg) { weg = []; szene.traverse(o => { if (o.userData.halm) weg.push(o); }); } const war = weg.map(o => o.visible); for (const o of weg) o.visible = false; netz.visible = false; const alt = R.getRenderTarget();
    R.setRenderTarget(rt); R.render(szene, kam); R.setRenderTarget(alt); weg.forEach((o, i) => { o.visible = war[i]; }); netz.visible = true; U.uVP.value.copy(bias).multiply(kam.projectionMatrix).multiply(kam.matrixWorldInverse); U.uAn.value = 1; }
  return { vor, spiegel, liste, netz, szene, weg() { szene.remove(netz); geo.dispose(); mat.dispose(); if (rt) rt.dispose(); } };
}
