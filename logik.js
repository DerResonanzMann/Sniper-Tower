// Sniper Tower – Welt, Regeln und Bots. Ohne Grafik, läuft auch in Node.
export const K = {
  R: 92, GR: [71, 50, 29], INNEN: 8, SEK: Math.PI / 4,
  T_SPAWN: 20, T_MOVE: 20, T_SNIPE: 45, T_FINAL: 15, T_SEKWAHL: 9, RUNDEN: Infinity,
  V_LANGSAM: .9, V_SCHNELL: 1.8, V_SPRINT: 5,
  TURM: 8, AUGE: 1.5, SCHUSS: 5,
  P_TREFFER: 5, P_KOPF: 5, P_KNAPP: 5, T_SPERRE: 10, P_ZONE: 2, P_ERSTER: 5,
};
export const HOEHE = [0.4, 1.1, 1.8, 1.2]; /* 3 = geduckt (nur Operation) */ // 0 liegen, 2 stehen (nur aufgeklärt)

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const klemme = (x, a, b) => Math.min(b, Math.max(a, x));

export function hoehe(x, z) {
  const r = Math.hypot(x, z);
  const n = 1.1 * Math.sin(x * .045 + 1.3) * Math.cos(z * .038 - .4) + .5 * Math.sin(x * .1 + z * .085) + .2 * Math.sin(x * .21 - z * .17 + 2) + .16 * Math.sin(x * .52 + .7) * Math.sin(z * .47 + 2.1) + .09 * Math.sin(x * .31 - z * .74 + 1); // die letzten beiden Glieder: kleine Bodenwellen von wenigen Metern
  return n * sm(5, 26, r) * (basisAn ? sm(K.R - 22, K.R - 8, r) : 1);
}
// Grashöhe in Metern
import { DORF } from './dorfdaten.js?v=0.57.0';
import { ANLAGE, BASIS_MASS } from './basisdaten.js?v=0.57.0';
export const KARTEN = ['wald', 'steppe', 'winter', 'ruinen', 'dorf'];
let karteAkt = 'wald';
/* Koop „Zielperson": In der Kartenmitte liegt ein Feldflugplatz. Der Boden ist dort eben, ohne Gras, Bäume und Büsche. Geschaltet über den Seed (ab 100000). */
let basisAn = false;
export const basisR = () => basisAn ? K.R - 14 : 0;
export const BASIS_SEED = 100000;
export function gras(x, z) {
  if (basisAn && Math.hypot(x, z) < K.R - 16) return 0;
  const r = Math.hypot(x, z), kf = karteAkt === 'steppe' ? 1.35 : karteAkt === 'winter' ? .8 : karteAkt === 'ruinen' ? .8 : 1, n3 = K.GR.length;
  const n = .5 + .5 * Math.sin(x * .23 + Math.sin(z * .13) * 2) * Math.cos(z * .19 + Math.sin(x * .09) * 2);
  const basis = r < K.GR[n3 - 1] ? .7 : r < K.GR[n3 - 2] ? .6 : .52;
  const fl = Math.sin(x * .071 + 1.7) * Math.sin(z * .063 - .9) + .5 * Math.sin(x * .031 + z * .027), hoch = sm(.55, 1.0, fl); // Inseln mit hohem, dichtem Gras
  // kahle und spärlich bewachsene Stellen (dieselbe Formel steckt als kahlF im Gras-Shader)
  let ka = .5 + .5 * Math.sin(x * .047 + 2.3 + 1.7 * Math.sin(z * .031)) * Math.cos(z * .053 - 1.1 + 1.3 * Math.sin(x * .027)); ka = ka * .75 + .25 * (.5 + .5 * Math.sin(x * .13 + z * .11 + .6));
  return basis * (.6 + .7 * n) * kf * (1 + .85 * hoch) * sm(.26, .4, ka) * (.6 + .4 * sm(.4, .62, ka));
}
// Zonen: 1 = innerste (am Turm), K.GR.length + 1 = Startzone ganz außen. Ab fünf Spielern kommt je Spieler ein Ring dazu.
export const zone = r => { let z = 1; for (const g of K.GR) if (r >= g) z++; return z; };
export const zonenInnen = z => z <= 1 ? K.INNEN : K.GR[K.GR.length + 1 - z];
export const startZone = () => K.GR.length + 1;
export function setzeRinge(n) { n = Math.max(3, Math.min(6, Math.round(n) || 3)); K.GR = Array.from({ length: n }, (_, i) => 29 + 21 * (n - 1 - i)); K.R = K.GR[0] + 21; return n; }
export function wDiff(a, b) { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
export const imSektor = (x, z, w, rand = 0) => w != null && Math.abs(wDiff(Math.atan2(z, x), w)) < K.SEK / 2 + rand;
/* Fernstellung (Koop „Spotter"): Sniper und Spotter liegen auf einem Hang weit außerhalb der Karte. K.FERN = [x, y, z] des Auges, sonst null. */
export const FERN_W = 3.905; // Richtung des höchsten Hügels im Umland
export const fernH = (r, a) => { const t = Math.min(1, Math.max(0, (r - (K.R + 76)) / 380)); return t * t * (3 - 2 * t) * (46 + 26 * Math.sin(a * 5 + 1) + 14 * Math.sin(a * 11 + 2) + 9 * Math.sin(a * 23)); };
export const fernOrt = () => { const r = K.R + 76 + 228, x = r * Math.cos(FERN_W), z = r * Math.sin(FERN_W); return [x, hoehe(x, z) + fernH(r, FERN_W) + 1.3, z]; };
/* Anlage: u läuft quer zur Blickrichtung der Fernstellung, v zeigt zu ihr hin */
export const basisOrt = (u, v) => { const c = Math.cos(FERN_W), s = Math.sin(FERN_W); return [-u * s + v * c, u * c + v * s]; };
export const basisDreh = grad => Math.atan2(Math.cos(FERN_W), Math.sin(FERN_W)) + grad * Math.PI / 180;
export const turmAuge = () => K.FERN ? [K.FERN[0], K.FERN[1], K.FERN[2]] : [0, hoehe(0, 0) + K.TURM + K.AUGE, 0];
// Innere Grenze, bis zu der ein Schleicher in dieser Runde darf
export const minRadius = (runde, zs) => runde <= 1 ? K.GR[0] : zonenInnen(zs - 1);

const G = 6, key = (cx, cz) => (cx + 512) * 1024 + (cz + 512);
export function baueWelt(seed = 7, karte = 'wald') {
  karteAkt = KARTEN.includes(karte) ? karte : 'wald'; basisAn = seed >= BASIS_SEED; if (basisAn && (karteAkt === 'dorf' || karteAkt === 'ruinen')) karteAkt = 'wald';
  const R = rng(seed), baeume = [], buesche = [], felsen = [], fb = karteAkt === 'steppe' ? 9 : karteAkt === 'winter' ? 1.15 : karteAkt === 'ruinen' ? 4.5 : 1, fu = karteAkt === 'steppe' ? .85 : karteAkt === 'winter' ? .42 : karteAkt === 'ruinen' ? 1.5 : 1, ff = karteAkt === 'steppe' ? .22 : karteAkt === 'ruinen' ? .3 : 1, mauern = [];
  const ring = (r0, r1, dichte, fn) => {
    const n = Math.round(Math.PI * (r1 * r1 - r0 * r0) / dichte);
    for (let i = 0; i < n; i++) { const r = Math.sqrt(r0 * r0 + R() * (r1 * r1 - r0 * r0)), a = R() * 6.2832; fn(r * Math.cos(a), r * Math.sin(a)); }
  };
  const baum = (x, z) => baeume.push({ x, z, r: .2 + R() * .18, h: 12 + R() * 6, k: R() });
  const NR = K.GR.length, je = (dichten, fn, f) => { for (let i = 0; i < NR; i++) ring(K.GR[i], i ? K.GR[i - 1] : K.R, dichten[i === 0 ? 0 : i === NR - 1 ? 2 : 1] * f, fn); };
  je([64, 90, 140], baum, fb); ring(20, K.GR[NR - 1], 250 * fb, baum); // erst ab 20 m: kein Baum direkt vor dem Turm
  const nSpiel = baeume.length;
  ring(K.R + 2, K.R + 70, 40 * fb, baum); // Kulisse außerhalb der Spielfläche
  const busch = (x, z) => buesche.push({ x, z, r: .8 + R() * .8, h: 1 + R() * .8, k: R() });
  je([20, 26, 36], busch, fu); ring(10, K.GR[NR - 1], 40 * fu, busch); // die letzte Zone am Turm war zu kahl
  const fels = (x, z) => felsen.push({ x, z, r: .5 + R() * .7, k: R() });
  ring(11, K.R, 330 * ff, fels);
  if (karteAkt === 'ruinen') { // zerschossene Häuser: Mauerstücke mit Lücken und unterschiedlich hohen Resten
    const haeuser = []; let versuche = 0;
    while (haeuser.length < Math.round(22 * (K.R / 92) ** 2) && versuche++ < 900) {
      const r = 15 + R() * (K.R - 24), a = R() * 6.2832, cx = r * Math.cos(a), cz = r * Math.sin(a), bw = 6 + R() * 6, bd = 5 + R() * 5; if (haeuser.some(h => Math.hypot(h[0] - cx, h[1] - cz) < 13)) continue; haeuser.push([cx, cz]);
      const H = 2.4 + R() * 2, t = .5, seite = (x0, z0, x1, z1) => { const lang = Math.max(x1 - x0, z1 - z0), n = Math.max(2, Math.round(lang / 2.1)); for (let i = 0; i < n; i++) { if (R() < .27) continue; const u0 = i / n, u1 = (i + 1) / n, h = H * (R() < .3 ? .3 + R() * .3 : .6 + R() * .4); mauern.push(x1 - x0 > z1 - z0 ? { x0: x0 + (x1 - x0) * u0, x1: x0 + (x1 - x0) * u1, z0, z1, h } : { x0, x1, z0: z0 + (z1 - z0) * u0, z1: z0 + (z1 - z0) * u1, h }); } };
      seite(cx - bw / 2, cz - bd / 2, cx + bw / 2, cz - bd / 2 + t); seite(cx - bw / 2, cz + bd / 2 - t, cx + bw / 2, cz + bd / 2); seite(cx - bw / 2, cz - bd / 2, cx - bw / 2 + t, cz + bd / 2); seite(cx + bw / 2 - t, cz - bd / 2, cx + bw / 2, cz + bd / 2);
      if (R() < .6) seite(cx - bw / 2, cz - t / 2, cx + bw / 2, cz + t / 2); // Innenwand
      for (let i = 0; i < 3; i++) fels(cx + (R() - .5) * bw * 1.3, cz + (R() - .5) * bd * 1.3);
    }
    for (let i = 0; i < 40 * (K.R / 92) ** 2; i++) { const r = 12 + R() * (K.R - 14), a = R() * 6.2832, x = r * Math.cos(a), z = r * Math.sin(a), l = 2 + R() * 3, quer = R() < .5; mauern.push(quer ? { x0: x - l / 2, x1: x + l / 2, z0: z - .3, z1: z + .3, h: .7 + R() * .8 } : { x0: x - .3, x1: x + .3, z0: z - l / 2, z1: z + l / 2, h: .7 + R() * .8 }); } // Sperren und Mauerreste
    for (let i = baeume.length - 1; i >= 0; i--) { const b = baeume[i]; if (mauern.some(m => b.x > m.x0 - 1 && b.x < m.x1 + 1 && b.z > m.z0 - 1 && b.z < m.z1 + 1)) baeume.splice(i, 1); }
  }
  const haeuser = [];
  if (karteAkt === 'dorf') { // verlassenes Dorf: Häuser aus der Bauapp, jedes als feste Wand (man kann nicht hinein, sie decken gegen den Turm)
    const n = Math.max(DORF.length, Math.min(18, Math.round(12 * K.R / 92))); let versuche = 0;
    while (haeuser.length < n && versuche++ < 3000) {
      const typ = haeuser.length % DORF.length, D = DORF[typ], rot = Math.floor(R() * 4), bx = rot % 2 ? D.bz : D.bx, bz = rot % 2 ? D.bx : D.bz, r = 26 + R() * (K.R - 40), a = R() * 6.2832, cx = r * Math.cos(a), cz = r * Math.sin(a);
      if (haeuser.some(h => Math.hypot(h.x - cx, h.z - cz) < 26)) continue;
      haeuser.push({ x: cx, z: cz, rot, typ }); mauern.push({ x0: cx - bx / 2, x1: cx + bx / 2, z0: cz - bz / 2, z1: cz + bz / 2, h: D.h, haus: haeuser.length - 1 });
      for (let i = 0; i < 4; i++) fels(cx + (R() - .5) * (bx + 5), cz + (R() - .5) * (bz + 5)); }
    const imHaus = (o, rand) => mauern.some(m => o.x > m.x0 - rand && o.x < m.x1 + rand && o.z > m.z0 - rand && o.z < m.z1 + rand);
    for (let i = baeume.length - 1; i >= 0; i--) if (imHaus(baeume[i], 3.5)) baeume.splice(i, 1);
    for (let i = buesche.length - 1; i >= 0; i--) if (imHaus(buesche[i], 1.6)) buesche.splice(i, 1);
    for (let i = felsen.length - 1; i >= 0; i--) if (imHaus(felsen[i], .4)) felsen.splice(i, 1);
  }
  let anlage = null; const kaesten = [];
  if (basisAn) { const rb = K.R - 15, frei = l => { for (let i = l.length - 1; i >= 0; i--) if (Math.hypot(l[i].x, l[i].z) < rb) l.splice(i, 1); }; frei(baeume); frei(buesche); frei(felsen); for (let i = baeume.length - 1; i >= 0; i--) if (Math.abs(wDiff(Math.atan2(baeume[i].z, baeume[i].x), FERN_W)) < .5) baeume.splice(i, 1); /* freie Sicht von der Fernstellung auf den Platz */
    anlage = ANLAGE.map(a => { const o = basisOrt(a.u, a.v), ry = basisDreh(a.r || 0); return { d: a.d, x: o[0], z: o[1], ry, s: a.s || 1 }; });
    for (const a of ANLAGE) for (const k of (a.k || (BASIS_MASS[a.d] ? [[0, 0, BASIS_MASS[a.d][0], BASIS_MASS[a.d][1], BASIS_MASS[a.d][2]]] : []))) { const ry = basisDreh(a.r || 0), c = Math.cos(ry), sn = Math.sin(ry), o = basisOrt(a.u, a.v), cx = o[0] + k[0] * c + k[1] * sn, cz = o[1] - k[0] * sn + k[1] * c, hx = k[2] / 2, hz = k[3] / 2, e = Math.abs(hx * c) + Math.abs(hz * sn), f = Math.abs(hx * sn) + Math.abs(hz * c); kaesten.push({ x0: cx - e, x1: cx + e, z0: cz - f, z1: cz + f, h: k[4], y0: k[5] || 0, o: [cx, cz, c, sn, hx, hz] }); } }
  const nSpiel2 = baeume.filter(b => Math.hypot(b.x, b.z) <= K.R + 1).length;
  const raster = new Map();
  const put = (o, typ) => { const k = key(Math.floor(o.x / G), Math.floor(o.z / G)); let c = raster.get(k); if (!c) raster.set(k, c = { b: [], u: [], f: [], m: [] }); c[typ].push(o); };
  for (const m of mauern.concat(kaesten)) for (let cx = Math.floor(m.x0 / G); cx <= Math.floor(m.x1 / G); cx++) for (let cz = Math.floor(m.z0 / G); cz <= Math.floor(m.z1 / G); cz++) { const k = key(cx, cz); let c = raster.get(k); if (!c) raster.set(k, c = { b: [], u: [], f: [], m: [] }); c.m.push(m); }
  baeume.forEach(o => put(o, 'b')); buesche.forEach((o, i) => { o.i = i; put(o, 'u'); }); felsen.forEach(o => put(o, 'f'));
  return { seed, karte: karteAkt, baeume, buesche, felsen, mauern, haeuser, raster, anlage, kaesten, nSpiel: karteAkt === 'ruinen' || karteAkt === 'dorf' ? nSpiel2 : nSpiel };
}
function nachbarn(w, x, z, fn) {
  const cx = Math.floor(x / G), cz = Math.floor(z / G);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = w.raster.get(key(cx + i, cz + j)); if (c) fn(c); }
}
// Busch, in dessen Zweigen der Punkt liegt (oder null)
export function buschBei(w, x, z) {
  let treffer = null;
  nachbarn(w, x, z, c => { for (const u of c.u) if (Math.hypot(x - u.x, z - u.z) < u.r) treffer = u; });
  return treffer;
}

export function trifftSpieler(p, x, y, z) {
  const by = hoehe(p.x, p.z);
  if (y < by - .15) return false;
  if (p.h === 0) {
    if (y > by + .7) return false;
    const fx = Math.sin(p.rot), fz = Math.cos(p.rot);
    const t = klemme((x - p.x) * fx + (z - p.z) * fz, -1, 1);
    const dx = x - (p.x + fx * t), dz = z - (p.z + fz * t);
    return dx * dx + dz * dz < .55 * .55 ? (t > .58 ? 2 : 1) : false; // 2 = Kopf (vorderes Ende des liegenden Körpers)
  }
  if (y > by + HOEHE[p.h] + .05) return false;
  const dx = x - p.x, dz = z - p.z;
  return dx * dx + dz * dz < .42 * .42 ? (y > by + HOEHE[p.h] - .3 ? 2 : 1) : false;
}

// Strahl durch die Welt. Büsche und Gras halten keine Kugel auf.
export function strahl(w, o, d, max, spieler) {
  const st = .15;
  let lcx = 1e9, lcz = 1e9, zellen = [];
  for (let s = .5; s < max; s += st) {
    const x = o[0] + d[0] * s, y = o[1] + d[1] * s, z = o[2] + d[2] * s;
    if (y < hoehe(x, z)) return { typ: 'boden', s, p: [x, y, z] };
    if (spieler && s > 3) for (const p of spieler) { const tr = p.lebt && trifftSpieler(p, x, y, z); if (tr) return { typ: 'spieler', id: p.id, s, p: [x, y, z], kopf: tr === 2 }; }
    if (y < 22) {
      const cx = Math.floor(x / G), cz = Math.floor(z / G);
      if (cx !== lcx || cz !== lcz) { lcx = cx; lcz = cz; zellen = []; nachbarn(w, x, z, c => zellen.push(c)); }
      for (const c of zellen) {
        for (const b of c.b) { const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz < b.r * b.r && y < hoehe(b.x, b.z) + b.h) return { typ: 'stamm', s, p: [x, y, z] }; }
        for (const f of c.f) { const dx = x - f.x, dz = z - f.z, dy = y - (hoehe(f.x, f.z) + f.r * .3); if (dx * dx + dz * dz + dy * dy < f.r * f.r) return { typ: 'fels', s, p: [x, y, z] }; }
        for (const m of c.m) if (x > m.x0 && x < m.x1 && z > m.z0 && z < m.z1 && y < hoehe((m.x0 + m.x1) / 2, (m.z0 + m.z1) / 2) + m.h) { if (m.o) { const dx = x - m.o[0], dz = z - m.o[1]; if (Math.abs(dx * m.o[2] - dz * m.o[3]) > m.o[4] || Math.abs(dx * m.o[3] + dz * m.o[2]) > m.o[5]) continue; if (m.y0 && y < hoehe(m.o[0], m.o[1]) + m.y0) continue; } /* gedrehte Kästen der Anlage */ return { typ: 'mauer', s, p: [x, y, z] }; }
      }
    }
  }
  return { typ: 'nichts', s: max, p: [o[0] + d[0] * max, o[1] + d[1] * max, o[2] + d[2] * max] };
}

/* Weg um die Kästen der Anlage herum: kürzeste Strecke über die Ecken. Kästen, in denen Start oder Ziel liegen, zählen nicht. */
export function umweg(kaesten, ax, az, bx, bz) {
  const lok = (m, x, z) => { const o = m.o, dx = x - o[0], dz = z - o[1]; return [dx * o[2] - dz * o[3], dx * o[3] + dz * o[2]]; }, in_ = (m, x, z, r) => { const l = lok(m, x, z); return Math.abs(l[0]) < m.o[4] + r && Math.abs(l[1]) < m.o[5] + r; };
  const K0 = kaesten.filter(m => !in_(m, ax, az, .5) && !in_(m, bx, bz, .5)), quer = (m, x0, z0, x1, z1) => { const a = lok(m, x0, z0), b = lok(m, x1, z1); let t0 = 0, t1 = 1; for (let i = 0; i < 2; i++) { const h = m.o[4 + i] + .5, d = b[i] - a[i]; if (Math.abs(d) < 1e-6) { if (Math.abs(a[i]) >= h) return false; continue; } let u = (-h - a[i]) / d, v = (h - a[i]) / d; if (u > v) { const w = u; u = v; v = w; } t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 >= t1) return false; } return true; }, frei = (p, q) => !K0.some(m => quer(m, p[0], p[1], q[0], q[1]));
  const A = [ax, az], B = [bx, bz]; if (frei(A, B)) return [];
  const P = [A, B]; for (const m of K0) for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const lx = s * (m.o[4] + .8), lz = t * (m.o[5] + .8), o = m.o, p = [o[0] + lx * o[2] + lz * o[3], o[1] - lx * o[3] + lz * o[2]]; if (!K0.some(k => in_(k, p[0], p[1], .5))) P.push(p); }
  const D = P.map(() => 1e9), V = P.map(() => -1), zu = new Set(); D[0] = 0; for (;;) { let i = -1; for (let j = 0; j < P.length; j++) if (!zu.has(j) && D[j] < 1e9 && (i < 0 || D[j] < D[i])) i = j; if (i < 0 || i === 1) break; zu.add(i); for (let j = 0; j < P.length; j++) { if (zu.has(j)) continue; const d = D[i] + Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (d < D[j] && frei(P[i], P[j])) { D[j] = d; V[j] = i; } } }
  const w = []; for (let i = V[1]; i > 0; i = V[i]) w.unshift(P[i]); return w; }

// Wie gut ist ein Spieler vom Turm aus verdeckt? 0 = offen, 1 = unsichtbar
export function deckung(w, x, z, h = 0) {
  const o = turmAuge(), zy = hoehe(x, z) + HOEHE[h] * .6;
  const d = [x - o[0], zy - o[1], z - o[2]], L = Math.hypot(d[0], d[1], d[2]);
  d[0] /= L; d[1] /= L; d[2] /= L;
  if (strahl(w, o, d, L - .6, null).typ !== 'nichts') return 1;
  let c = Math.min(.8, gras(x, z) / HOEHE[h] * (h === 0 ? .75 : .4));
  const rr = Math.hypot(x, z) || 1, ux = -x / rr, uz = -z / rr;
  for (let s = .6; s <= 2.4; s += .6) { const b = buschBei(w, x + ux * s, z + uz * s); if (b && b.h > HOEHE[h]) { c = Math.max(c, .9 - s * .1); break; } }
  if (buschBei(w, x, z)) c = Math.max(c, .78);
  return Math.min(.95, c);
}

// Bewegung mit Hindernissen und Zonengrenze. Gibt true zurück, wenn die Zonengrenze bremst.
export function bewege(w, p, dx, dz, minR) {
  let x = p.x + dx, z = p.z + dz, grenze = false;
  nachbarn(w, x, z, c => {
    for (const b of c.b) { const ex = x - b.x, ez = z - b.z, d = Math.hypot(ex, ez), m = b.r + .3; if (d < m && d > 1e-4) { x = b.x + ex / d * m; z = b.z + ez / d * m; } }
    for (const f of c.f) { const ex = x - f.x, ez = z - f.z, d = Math.hypot(ex, ez), m = f.r * .85 + .25; if (d < m && d > 1e-4) { x = f.x + ex / d * m; z = f.z + ez / d * m; } }
    for (const u of c.u) { const ex = x - u.x, ez = z - u.z, d = Math.hypot(ex, ez), m = u.r * .55; if (d < m && d > 1e-4) { x = u.x + ex / d * m; z = u.z + ez / d * m; } }
    for (const m of c.m) { const a = .32; if (x > m.x0 - a && x < m.x1 + a && z > m.z0 - a && z < m.z1 + a) { const l = x - (m.x0 - a), r2 = m.x1 + a - x, v = z - (m.z0 - a), h2 = m.z1 + a - z, k = Math.min(l, r2, v, h2); if (k === l) x = m.x0 - a; else if (k === r2) x = m.x1 + a; else if (k === v) z = m.z0 - a; else z = m.z1 + a; } }
  });
  let r = Math.hypot(x, z);
  if (r > K.R - .8) { x *= (K.R - .8) / r; z *= (K.R - .8) / r; r = K.R - .8; }
  if (r < minR) { if (r < 1e-3) { x = minR; z = 0; } else { x *= minR / r; z *= minR / r; } grenze = true; }
  p.x = x; p.z = z;
  return grenze;
}

// ---------------------------------------------------------------- Partie (läuft beim Host)
export class Partie {
  constructor(welt, sende, zufall = Math.random) {
    this.w = welt; this.sende = sende; this.Z = zufall;
    this.sp = new Map(); this.phase = 'lobby'; this.t = 0; this.runde = 0;
    this.sniper = null; this.letzterSniper = null; this.sek = null; this.sek2 = null; this.sek3 = null; this.sek4 = null; this.opt = this.optStd(); this.schuesse = 0; this.finale = false; this.erster = null;
    this.minen = []; this.minenGelegt = 0; this.spuren = []; this.laerm = []; this.ende = null; this.nr = 0; this.plan = []; this.blickW = 0; this.blickF = .45; this.blickN = -.25; this.sekBot = 0;
  }
  // Einstellungen, die der Host in der Lobby wählt
  optStd() { return { ts: 20, tm: 20, tn: 45, li: 2, ge: 2, mi: 6, pl: 12, mo: 0, to: 18 }; }
  setzeOpt(o) { if (this.phase !== 'lobby' || !o || typeof o !== 'object') return; const g = this.opt = this.opt || this.optStd(), z = (k, lo, hi) => { const v = Math.round(+o[k]); if (isFinite(v)) g[k] = klemme(v, lo, hi); };
    z('ts', 10, 60); z('tm', 12, 60); z('tn', 20, 120); z('li', 0, 5); z('ge', 0, 4); z('mi', 0, 12); z('pl', 2, 24); z('mo', 0, 1); z('to', 4, 30); K.T_SPAWN = g.ts; K.T_MOVE = g.tm; K.T_SNIPE = g.tn; }
  beitritt(id, name, bot = false, look = null) {
    if (this.sp.has(id)) { if (look) this.sp.get(id).look = look; return; }
    this.sp.set(id, { id, name, bot, look, x: 0, z: 0, rot: 0, h: 0, lebt: true, spawn: false, zs: startZone(), punkte: 0, runde: 0, fertig: false, lauf: 0, weg: 0, busch: -1, auf: false, zonen: 0, ziel: null, mut: .25 + this.Z() * .7, zuschauer: this.phase !== 'lobby' });
  }
  austritt(id) {
    if (!this.sp.has(id)) return;
    this.sp.delete(id);
    if (this.phase !== 'lobby' && this.phase !== 'ende') {
      if (id === this.sniper) this.schluss('schleicher', 'sniperWeg');
      else if (!this.lebende().length && !(this.opAn && this.opAn())) this.schluss('sniper', 'alle');
    }
  }
  schleicher() { return [...this.sp.values()].filter(p => p.id !== this.sniper && !p.zuschauer); }
  lebende() { return this.schleicher().filter(p => p.lebt); }
  punkt(p, n) { p.punkte += n; p.runde += n; }

  start() {
    let alle = [...this.sp.values()]; if (alle.length < 2 && !(alle.length === 1 && this.opt && this.opt.mo === 2)) return false; /* Zielperson geht auch allein: Dann hilft der Funk-Spotter */
    if (this.opt && this.opt.mo === 2 && (this.karte || 'wald') !== 'steppe') this.setzeKarte('steppe'); /* Fernschießen braucht freies Gelände */
    { const f = this.fuehrend(); if (f.length) { const k = f[Math.floor(this.Z() * f.length)]; if (k !== (this.karte || 'wald')) this.setzeKarte(k); } }
    { const ri = 3 + Math.max(0, Math.min(3, alle.length - 4)); if (ri !== K.GR.length || this.ringe !== ri) { this.ringe = setzeRinge(ri); this.w = baueWelt(this.w.seed, this.karte || 'wald'); } }
    alle.forEach(p => { p.zuschauer = false; });
    { const zu = alle.filter(p => !p.bot && p.wzu), rest = alle.filter(p => !zu.includes(p)); if (zu.length && rest.length >= 2) { for (const p of zu) { p.zuschauer = true; p.lebt = false; p.ws = false; } alle = rest; } } /* wer nur zuschauen will, spielt nicht mit – solange mindestens zwei andere (auch Bots) spielen */
    if (this.opt && this.opt.mo === 2 && (this.karte === 'dorf' || this.karte === 'ruinen')) this.karte = 'wald'; /* Zielperson: der Flugplatz steht nicht zwischen Häusern */
    if (this.opt && this.opt.mo) { this.w = baueWelt((this.opt.mo === 2 ? BASIS_SEED : 1) + Math.floor(this.Z() * 9000), this.karte || 'wald'); }
    else if (this.w.seed >= BASIS_SEED) this.w = baueWelt(7, this.karte || 'wald'); // Operation: jedes Mal ein anders gewachsenes Gelände
    // Allein gegen Bots darf man sich als Sniper festlegen. Mit mehreren Menschen entscheidet das Los: jedes gekaufte Sniper-Los zählt doppelt dazu.
    const menschen = alle.filter(p => !p.bot), wunsch = menschen.length === 1 && menschen[0].ws ? menschen : [];
    let kand = wunsch.length ? wunsch : alle.filter(p => p.id !== this.letzterSniper || p.lose > 0); if (!kand.length) kand = alle;
    { const wollen = menschen.filter(p => p.ws); if (menschen.length > 1 && wollen.length) { const ohne = wollen.filter(p => p.id !== this.letzterSniper); kand = ohne.length ? ohne : wollen; } } // mehrere Menschen: gelost wird unter denen, die Sniper sein wollen; wer es zuletzt war, setzt aus, solange ein anderer will
    if (this.opt && this.opt.mo === 2 && menschen.length > 1) { const ohne = kand.filter(p => !p.bot && !p.wsp); if (ohne.length) kand = ohne; } /* wer Spotter sein will, wird nicht als Sniper gelost, solange ein anderer Mensch da ist */
    if (this.opt && this.opt.mo === 2) { const m2 = kand.filter(p => !p.bot); kand = m2.length ? m2 : alle.filter(p => !p.bot).length ? alle.filter(p => !p.bot) : kand; } // Koop „Spotter": Sniper ist immer ein Mensch
    let summe = 0; for (const p of kand) summe += 1 + 2 * (p.lose || 0); let wurf = this.Z() * summe, wahl = kand[kand.length - 1];
    for (const p of kand) { wurf -= 1 + 2 * (p.lose || 0); if (wurf < 0) { wahl = p; break; } }
    this.sniper = wahl.id; this.letzterSniper = this.sniper; for (const p of alle) p.lose = 0;
    K.FERN = this.opt && this.opt.mo === 2 ? fernOrt() : null; this.fern = K.FERN;
    for (const p of alle) Object.assign(p, { steine: 0, lebt: true, spawn: false, zs: startZone(), fertig: false, lauf: 0, weg: 0, busch: -1, auf: false, zonen: 0, ziel: null, h: 0, runde: 0, x: 0, z: 0 });
    this.minen = []; this.minenGelegt = 0;
    this.sek = null; this.sek2 = null; this.sek3 = null; this.sek4 = null; this.spuren = []; this.laerm = []; this.ende = null; this.runde = 0; this.nr++; this.turmO = null; this.reh = null; this.lichter = []; this.lichtRunde = -1; this.nass = 0; this.sperrR = 0; this.sperrDa = false; this.finale = false; this.erster = null;
    { const w = { wald: ['klar', 'klar', 'nebel', 'regen', 'gewitter'], steppe: ['klar', 'klar', 'sturm', 'regen', 'gewitter'], ruinen: ['klar', 'nebel', 'nebel', 'regen', 'gewitter'], dorf: ['klar', 'klar', 'nebel', 'regen', 'gewitter'], winter: ['klar', 'schneefall', 'schneefall', 'schneesturm', 'nebel'] }[this.karte || 'wald']; this.wetter = w[Math.floor(this.Z() * w.length)]; this.tag = ['tag', 'tag', 'tag', 'daemmerung', 'nacht'][Math.floor(this.Z() * 5)];
      // der Host kann Wetter und Tageszeit festlegen
      const k = this.karte || 'wald', ww = this.wahlWetter; if (ww === 'klar' || ww === 'nebel') this.wetter = ww; else if (ww === 'niederschlag') this.wetter = k === 'winter' ? 'schneefall' : 'regen'; else if (ww === 'unwetter') this.wetter = k === 'winter' ? 'schneesturm' : k === 'steppe' ? 'sturm' : 'gewitter';
      if (['tag', 'daemmerung', 'nacht'].includes(this.wahlZeit)) this.tag = this.wahlZeit; }
    this.phase = 'spawn'; this.t = K.T_SPAWN; this.op = null;
    for (const p of this.schleicher()) if (p.bot) this.zufallsSpawn(p);
    if (this.opt && this.opt.mo && this.opStart) this.opStart();
    return true;
  }
  zufallsSpawn(p) {
    const a = this.Z() * 6.2832, r = K.GR[0] + 2 + this.Z() * (K.R - K.GR[0] - 4);
    p.x = r * Math.cos(a); p.z = r * Math.sin(a); p.rot = Math.atan2(-p.x, -p.z); p.spawn = true;
    bewege(this.w, p, 0, 0, K.GR[0]);
  }
  setzeSpawn(id, x, z) {
    const p = this.sp.get(id);
    if (this.phase !== 'spawn' || !p || id === this.sniper || p.zuschauer || !isFinite(x) || !isFinite(z)) return;
    if (this.opAn && this.opAn()) return this.opSpawn(p, x, z);
    const r = klemme(Math.hypot(x, z), K.GR[0] + 1, K.R - 1.5), a = Math.atan2(z, x);
    p.x = r * Math.cos(a); p.z = r * Math.sin(a); p.rot = Math.atan2(-p.x, -p.z); p.spawn = true;
    bewege(this.w, p, 0, 0, K.GR[0]);
  }
  // Ab Runde 3 schließt jede Runde die jeweils äußerste offene Zone (von außen gezählt: Zone 1, dann 2 …); zwei Zonen am Turm bleiben immer offen
  sperrRadius(runde) { const i = Math.min(runde - 3, K.GR.length - 2); return runde >= 3 && i >= 0 ? K.GR[i] : 0; }
  zuBewegen() {
    this.runde++; this.phase = 'bewegen'; this.t = K.T_MOVE; this.sperrR = this.sperrRadius(this.runde); this.sperrT = K.T_SPERRE; this.sperrDa = false; for (const p of this.sp.values()) p.gesehen = 0; this.spuren = this.spuren.slice(-1400); this.laerm = []; this.sek = null; this.sek2 = null; this.sek3 = null; this.sek4 = null; this.finale = false;
    this.sekBot = K.T_MOVE - 1 - this.Z() * 3;
    for (const p of this.schleicher()) {
      if (!p.spawn) this.zufallsSpawn(p);
      p.fertig = false; p.wurf = false; p.rollT = null; p.umweg = null; p.zs = this.runde === 1 ? startZone() : zone(Math.hypot(p.x, p.z)); p.ziel = null; p.lauf = 0; p.auf = false; p.h = 0;
    }
  }
  // Überwachtes Gebiet: ab Runde 2, nur in den ersten Sekunden der Blindphase
  gebiete() { return [this.sek, this.sek2, this.sek3, this.sek4].filter(v => v != null); }
  imGebiet(x, z, tol) { return this.gebiete().some(w => imSektor(x, z, w, tol)); }
  setzeSektor(id, w) { // der Sniper darf bis zu zwei Gebiete überwachen
    const opV = !!(this.opAn && this.opAn()) && this.phase === 'spawn', da = this.gebiete(), max = opV ? Math.min(2, (this.opt || this.optStd()).ge) : (this.opt || this.optStd()).ge; if ((!opV && (this.phase !== 'bewegen' || this.runde < 2)) || id !== this.sniper || !isFinite(w)) return;
    if (opV) { const n0 = Math.atan2(Math.sin(w), Math.cos(w)), i = da.findIndex(v => Math.abs(wDiff(n0, v)) < K.SEK * .6); if (i >= 0) { da.splice(i, 1); this.sek = da[0] ?? null; this.sek2 = da[1] ?? null; this.sende(null, { t: 'gebiet', w: this.sek, w2: this.sek2, w3: this.sek3, w4: this.sek4, weg: 1 }); return; } if (da.length >= max) { this.sende(id, { t: 'vollNein', k: 'gebiet' }); return; } } // Operation: bis zum Absetzen darf der Sniper ein Gebiet wieder aufheben (Tipp hinein)
    if (da.length >= max) return;
    if (!opV && this.t < K.T_MOVE - K.T_SEKWAHL - .3) return;
    const neu = Math.atan2(Math.sin(w), Math.cos(w)); if (da.some(v => Math.abs(wDiff(neu, v)) < K.SEK * .6)) { this.sende(id, { t: 'gebietNein' }); return; } this['sek' + (da.length ? da.length + 1 : '')] = neu; // kein Gebiet auf einem anderen (auch doppelte Tipper zählen so nicht)
    for (const p of this.lebende()) p.ziel = null;
    this.sende(null, { t: 'gebiet', w: this.sek, w2: this.sek2, w3: this.sek3, w4: this.sek4 });
  }
  zuSniper() {
    this.finale = this.lebende().some(p => zone(Math.hypot(p.x, p.z)) === 1);
    this.phase = 'sniper'; this.t = this.finale ? K.T_FINAL : K.T_SNIPE; this.schuesse = K.SCHUSS;
    for (const p of this.lebende()) { p.h = 0; p.auf = this.imGebiet(p.x, p.z); p.ziel = null; if (p.auf) this.sende(p.id, { t: 'aufgeklaert' }); }
    this.plan = this.sp.get(this.sniper)?.bot ? this.botSniperPlan() : [];
  }
  // Das Reh zieht zwischen der zweiten und der vorletzten Zone umher und flieht vor Lärm
  rehTick(dt) { const N = K.GR.length, r0 = K.GR[N - 1] + 3, r1 = Math.max(r0 + 6, K.GR[0] - 3); let h = this.reh; if (!h) { const a = this.Z() * 6.2832, r = (r0 + r1) / 2; h = this.reh = { x: Math.cos(a) * r, z: Math.sin(a) * r, rot: 0, tx: 0, tz: 0, warte: 0, flucht: 0, neu: true }; }
    h.flucht = Math.max(0, h.flucht - dt);
    if (h.neu || (Math.hypot(h.tx - h.x, h.tz - h.z) < 1 && (h.warte -= dt) <= 0)) { h.neu = false; const a = Math.atan2(h.z, h.x) + (this.Z() - .5) * 1.6, r = r0 + this.Z() * (r1 - r0); h.tx = Math.cos(a) * r; h.tz = Math.sin(a) * r; h.warte = 2 + this.Z() * 7; }
    const dx = h.tx - h.x, dz = h.tz - h.z, d = Math.hypot(dx, dz); h.v = 0; if (d > 1) { const v = (h.flucht > 0 ? 7.5 : 1.3) * dt, s = Math.min(v, d) / d; h.x += dx * s; h.z += dz * s; h.v = h.flucht > 0 ? 2 : 1; h.rot += wDiff(Math.atan2(dx, dz), h.rot) * Math.min(1, dt * 5); } }
  rehSchreck(x, z) { const h = this.reh; if (!h || Math.hypot(h.x - x, h.z - z) > 34) return; const N = K.GR.length, r0 = K.GR[N - 1] + 3, r1 = Math.max(r0 + 6, K.GR[0] - 3); let a = Math.atan2(h.z - z, h.x - x) + (this.Z() - .5) * .8; let tx = h.x + Math.cos(a) * 30, tz = h.z + Math.sin(a) * 30; const r = Math.hypot(tx, tz), rr = klemme(r, r0, r1); tx *= rr / (r || 1); tz *= rr / (r || 1); h.tx = tx; h.tz = tz; h.flucht = 4.5; h.warte = 3; }
  laermEreignis(p, s) { this.rehSchreck(p.x, p.z);
    const w = Math.atan2(p.z, p.x) + (this.Z() - .5) * (s === 2 ? .25 : .6), r = Math.max(K.INNEN, Math.hypot(p.x, p.z) + (this.Z() - .5) * (s === 2 ? 6 : 12));
    this.laerm.push({ w, s, t: this.t }); this.sende(this.sniper, { t: 'laerm', w, s, r }); if (p.id) this.sende(p.id, { t: 'knack', s });
  }
  // Minen: Der Sniper legt bis zu drei zu Beginn (Startphase oder erste Kriechphase), nie in der letzten Zone. Wer darüber kriecht, ist raus.
  // Scheinwerfer: nur bei Nacht, einer je Runde, höchstens drei leuchten gleichzeitig (der älteste erlischt)
  licht(id, x, z) { if (id !== this.sniper || this.tag !== 'nacht' || !(this.phase === 'spawn' || this.phase === 'bewegen') || (this.lichtRunde === this.runde && !(this.opAn && this.opAn())) || !((this.opt || this.optStd()).li > 0) || ![x, z].every(isFinite)) return;
    const r = Math.hypot(x, z) || 1, rr = klemme(r, K.GR[K.GR.length - 1] - 8, K.R - 3); this.lichter = this.lichter || []; this.lichter.push({ x: x * rr / r, z: z * rr / r }); while (this.lichter.length > (this.opt || this.optStd()).li) this.lichter.shift(); this.lichtRunde = this.runde; this.sende(id, { t: 'lichtOk' }); }
  // einen gesetzten Scheinwerfer darf man genau einmal versetzen
  lichtNeu(id, i, x, z) { const l = (this.lichter || [])[i], opV = !!(this.opAn && this.opAn()) && this.phase === 'spawn'; if (id !== this.sniper || this.tag !== 'nacht' || !(this.phase === 'spawn' || this.phase === 'bewegen') || !l || l.g || ![x, z].every(isFinite)) return;
    const r = Math.hypot(x, z) || 1, rr = klemme(r, K.GR[K.GR.length - 1] - 8, K.R - 3); l.x = x * rr / r; l.z = z * rr / r; l.g = !opV; /* in der Vorbereitung der Operation beliebig oft */ this.sende(id, { t: 'lichtOk' }); }
  mine(id, x, z) {
    if (id !== this.sniper || !(this.phase === 'spawn' || (this.phase === 'bewegen' && this.runde === 1)) || ![x, z].every(isFinite)) return;
    if (this.opAn && this.opAn() && this.phase === 'spawn') { let i = -1, d = 11; this.minen.forEach((m, j) => { const e = Math.hypot(m.x - x, m.z - z); if (e < d) { d = e; i = j; } }); // Operation: Tipp auf eine liegende Mine nimmt sie wieder auf
      if (i >= 0) { this.minen.splice(i, 1); this.minenGelegt = Math.max(0, this.minenGelegt - 1); this.sende(id, { t: 'mineWeg' }); return; } if (this.minenGelegt >= (this.opt || this.optStd()).mi) { this.sende(id, { t: 'vollNein', k: 'mine' }); return; } }
    if (this.minenGelegt >= (this.opt || this.optStd()).mi) return;
    const r = Math.hypot(x, z); if (r < K.GR[K.GR.length - 1] + 1 || r > K.R - 1) { this.sende(id, { t: 'mineNein' }); return; }
    this.minenGelegt++; this.minen.push({ x, z }); this.sende(id, { t: 'mineOk', rest: (this.opt || this.optStd()).mi - this.minenGelegt });
  }
  pruefeMinen() {
    if (!this.minen || !this.minen.length) return;
    for (const p of this.lebende()) for (let i = this.minen.length - 1; i >= 0; i--) { const m = this.minen[i];
      if (Math.hypot(p.x - m.x, p.z - m.z) < 1.05) { this.minen.splice(i, 1); p.lebt = false; p.auf = false; const s = this.sp.get(this.sniper); if (s) this.punkt(s, 3); this.sende(null, { t: 'mineBumm', x: m.x, z: m.z, id: p.id }); break; } }
  }
  // Kartenwahl per Abstimmung: Die führende Karte wird sofort gezeigt, bei Gleichstand entscheidet beim Start der Zufall
  stimme(id, k) { const p = this.sp.get(id); if (!p || this.phase !== 'lobby' || !KARTEN.includes(k)) return; p.stimme = p.stimme === k ? '' : k; const f = this.fuehrend(); if (f.length && !f.includes(this.karte || 'wald')) this.setzeKarte(f[0]); }
  fuehrend() { const z = {}; let max = 0; for (const p of this.sp.values()) if (p.stimme) { z[p.stimme] = (z[p.stimme] || 0) + 1; max = Math.max(max, z[p.stimme]); } return max ? KARTEN.filter(k => z[k] === max) : []; }
  setzeWahl(w, t) { if (this.phase !== 'lobby') return; if (['zufall', 'klar', 'nebel', 'niederschlag', 'unwetter'].includes(w)) this.wahlWetter = w; if (['zufall', 'tag', 'daemmerung', 'nacht'].includes(t)) this.wahlZeit = t; }
  setzeKarte(k) { if (this.phase !== 'lobby' || !KARTEN.includes(k)) return; this.karte = k; this.w = baueWelt(this.w.seed, k); }
  // Wegrollen in der Suchphase: 1,7 m zur Seite, mit etwas Glück geht der Schuss daneben. Hinterlässt eine Spur.
  rolle(id, d) {
    const p = this.sp.get(id); if (!p || !p.lebt || id === this.sniper || this.phase !== 'sniper' || p.h === 2) return;
    if (p.rollT != null && Math.abs(p.rollT - this.t) < 2.5) return;
    const s = d < 0 ? -1 : 1, rx = -Math.cos(p.rot) * s, rz = Math.sin(p.rot) * s;
    if (p.wund > 0) return; p.rollT = this.t; p.still = 0; bewege(this.w, p, rx * 1.7, rz * 1.7, this.opAn && this.opAn() ? Math.min(Math.hypot(p.x, p.z), 16.4) : zonenInnen(zone(Math.hypot(p.x, p.z))));
    this.spuren.push({ x: p.x, z: p.z, s: 2, id }); this.sende(null, { t: 'rolle', id, d: s, x: p.x, z: p.z });
  }
  // Stein werfen: einmal je Runde ein Geräusch an einer anderen Stelle, um den Sniper abzulenken
  wurf(id, rot, weit = 16) {
    const p = this.sp.get(id); if (!p || !p.lebt || id === this.sniper || (this.phase !== 'bewegen' && this.phase !== 'sniper') || !(p.steine > 0) || !isFinite(rot)) return;
    p.steine--; weit = klemme(isFinite(weit) ? weit : 16, 6, 24); let x = p.x + Math.sin(rot) * weit, z = p.z + Math.cos(rot) * weit; const rr = Math.hypot(x, z); if (rr > K.R - 1) { x *= (K.R - 1) / rr; z *= (K.R - 1) / rr; }
    this.laermEreignis({ x, z, id: null }, 2); this.sende(null, { t: 'wurf', x, z, id, vx: p.x, vz: p.z });
  }
  // Position eines Schleichers übernehmen (vom Client oder vom Bot)
  pos(id, x, z, rot, h, schnell) {
    const p = this.sp.get(id);
    if (!p || !p.lebt || id === this.sniper || p.zuschauer || ![x, z, rot].every(isFinite)) return;
    if (this.phase === 'sniper' && this.opAn && this.opAn()) return this.opPos(p, x, z, rot, h, schnell);
    const frei = this.phase === 'bewegen', flucht = this.phase === 'sniper' && p.auf, lauer = this.phase === 'sniper' && !p.auf;
    if (!frei && !flucht && !lauer) return;
    const eil = frei && this.sperrR && !this.sperrDa && Math.hypot(p.x, p.z) > this.sperrR - .5; // aus einer Zone, die gerade gesperrt wird, darf man aufstehen und rennen
    h = (flucht || eil) && h === 2 ? 2 : 0;
    let dx = x - p.x, dz = z - p.z; const d = Math.hypot(dx, dz), max = h === 2 ? 1.6 : lauer ? .3 : .7;
    if (d > max) { dx *= max / d; dz *= max / d; }
    const ax = p.x, az = p.z;
    bewege(this.w, p, dx, dz, frei ? minRadius(this.runde, p.zs) : zonenInnen(zone(Math.hypot(p.x, p.z))));
    p.rot = rot; p.h = h;
    const weg = Math.hypot(p.x - ax, p.z - az);
    if (lauer) { if (weg > .005 && ((karteAkt !== 'wald' && karteAkt !== 'ruinen') || this.nass > .3)) { p.weg += weg; if (p.weg > .7) { p.weg = 0; this.spuren.push({ x: p.x, z: p.z, s: 0, id }); } } // auch während der Suche bleibt in Schnee und Sand eine Furche
      if (weg > .02 && this.imBlick(p)) { if (!(p.gesehen > 0)) this.sende(id, { t: 'gesehen' }); p.gesehen = 4; } return; }
    if (flucht) {
      if (h === 2 && weg > .01) { p.weg += weg; if (p.weg > 1.5) { p.weg = 0; this.spuren.push({ x: p.x, z: p.z, s: 2, id }); } }
      if (!this.imGebiet(p.x, p.z, .02)) { p.auf = false; p.h = 0; this.sende(id, { t: 'entkommen' }); }
      return;
    }
    if (weg < .005) return;
    const b = buschBei(this.w, p.x, p.z), bi = b ? b.i : -1;
    if (bi >= 0 && bi !== p.busch) this.laermEreignis(p, 2);
    p.busch = bi;
    if (!schnell && ((karteAkt !== 'wald' && karteAkt !== 'ruinen') || this.nass > .3)) { p.weg += weg; if (p.weg > .7) { p.weg = 0; this.spuren.push({ x: p.x, z: p.z, s: 0, id }); } }
    else if (!schnell) { p.weg += weg; if (p.weg > .9) { p.weg = 0; this.spuren.push({ x: p.x, z: p.z, s: 3, id }); } } // im Gras bleibt auch beim langsamen Kriechen eine plattgedrückte Bahn // in Schnee und Sand pflügt jeder Körper eine Furche; als verräterische Spur zählt weiter nur schnelles Kriechen
    if (schnell) {
      p.weg += weg; if (p.weg > (karteAkt !== 'wald' ? .7 : 1.3)) { p.weg = 0; this.spuren.push({ x: p.x, z: p.z, s: 1, id }); }
      p.lauf += weg; if (p.lauf > 7) { p.lauf = 0; this.laermEreignis(p, 1); }
    }
    if (!this.erster && this.runde > 1 && zone(Math.hypot(p.x, p.z)) === 1) {
      this.erster = id; this.punkt(p, K.P_ERSTER); this.sende(null, { t: 'warnung', id });
    }
  }
  setzeFertig(id) { const p = this.sp.get(id); if (p && this.phase === 'bewegen') p.fertig = true; }
  setzeBlick(id, w, f, ox, oz, n) { if (id === this.sniper && isFinite(w)) { this.blickW = w; if (isFinite(n)) this.blickN = klemme(n, -1.4, .5); if (isFinite(f)) this.blickF = klemme(f, .02, .9); if (isFinite(ox) && isFinite(oz)) this.turmO = [klemme(ox, -1, 1), klemme(oz, -1, 1)]; } }
  imBlick(p) { return Math.abs(wDiff(Math.atan2(p.z, p.x), this.blickW)) < this.blickF + .04; }
  schuss(id, d, k) {
    if (this.phase !== 'sniper' || id !== this.sniper || this.schuesse <= 0) return;
    if (this.spAn && this.spAn() && !this.sp.get(id)?.bot) d = this.spFlug(d, k); // Koop „Spotter": Geschossabfall, Wind und eingestellte Klicks
    const L = Math.hypot(d[0], d[1], d[2]); if (!(L > 0)) return;
    const o = turmAuge(); if (this.turmO && !this.sp.get(id)?.bot) { o[0] += this.turmO[0]; o[2] += this.turmO[1]; } const t = strahl(this.w, o, [d[0] / L, d[1] / L, d[2] / L], K.FERN ? 900 : 160, this.lebende());
    this.feuer(t.p, t.typ === 'spieler' ? t.id : null, !!t.kopf);
  }
  feuer(p, opfer, kopf = false) {
    if (this.opAn && this.opAn()) return this.opFeuer(p, opfer, kopf);
    this.schuesse--;
    if (opfer) { const q = this.sp.get(opfer); q.lebt = false; q.auf = false; this.punkt(this.sp.get(this.sniper), K.P_TREFFER + (kopf ? K.P_KOPF : 0)); }
    this.sende(null, { t: 'schuss', p, treffer: opfer, kopf: opfer && kopf ? 1 : 0, rest: this.schuesse });
    if (!opfer && p) for (const q of this.lebende()) if (Math.hypot(q.x - p[0], q.z - p[2]) < 4.5) { this.punkt(q, K.P_KNAPP); this.sende(q.id, { t: 'knapp' }); } // knapp daneben: Punkte für den Schleicher
    if (!opfer && p) for (const q of this.lebende()) if (q.bot && Math.hypot(q.x - p[0], q.z - p[2]) < 3.5 && this.Z() < .6) this.rolle(q.id, this.Z() < .5 ? -1 : 1); // Bots weichen nach einem knappen Fehlschuss aus
    if (!this.lebende().length || this.schuesse <= 0) this.t = Math.min(this.t, 2.5);
  }
  schluss(sieger, grund) {
    if (this.phase === 'ende') return;
    this.phase = 'ende'; this.t = 0; this.ende = { sieger, grund };
  }
  zurLobby() { K.FERN = null; this.fern = null; this.phase = 'lobby'; this.ende = null; for (const p of this.sp.values()) p.zuschauer = false; }

  tick(dt) {
    if (this.phase !== 'lobby' && this.phase !== 'ende') { this.rehTick(dt); if (this.wetter === 'regen' || this.wetter === 'gewitter') this.nass = Math.min(1, (this.nass || 0) + dt / 150); } // im Regen weicht der Boden auf: nach rund zweieinhalb Minuten ist er Schlamm
    const sn = this.sp.get(this.sniper); if (this.phase === 'bewegen' || this.phase === 'sniper') this.pruefeMinen();
    switch (this.phase) {
      case 'spawn': {
        if (this.opAn && this.opAn()) { this.opVor(dt); break; }
        this.t -= dt;
        const menschen = this.schleicher().filter(p => !p.bot), snMensch = sn && !sn.bot, kurz = snMensch ? 10 : menschen.length ? 4 : 2.5; // ein menschlicher Sniper behält Zeit für Minen und Scheinwerfer
        if (this.t > kurz && menschen.every(p => p.spawn)) this.t = kurz;
        if (this.t <= 0) this.zuBewegen();
        break;
      }
      case 'bewegen': {
        this.botsBewegen(dt); this.t -= dt;
        if (this.sperrR && !this.sperrDa) { this.sperrT -= dt; if (this.sperrT <= 0) { this.sperrDa = true; for (const p of this.lebende()) if (Math.hypot(p.x, p.z) > this.sperrR) { p.lebt = false; p.auf = false; this.sende(null, { t: 'zoneTot', id: p.id }); } if (!this.lebende().length) return this.schluss('sniper', 'alle'); } }
        if (sn?.bot && this.runde >= 2 && this.sek == null && this.t < this.sekBot) {
          const l = this.laerm.length && this.Z() < .75 ? this.laerm[this.laerm.length - 1].w : this.Z() * 6.2832;
          this.setzeSektor(this.sniper, l + (this.Z() - .5) * .3);
        }
        const menschen = this.lebende().filter(p => !p.bot);
        if (menschen.length && menschen.every(p => p.fertig) && this.t > (sn && !sn.bot ? 8 : 1.5) && (!sn || sn.bot) && (this.runde < 2 || this.t < K.T_MOVE - K.T_SEKWAHL)) this.t = 1.5;
        if (this.t <= 0) this.zuSniper();
        break;
      }
      case 'sniper': {
        if (this.opAn && this.opAn()) { this.opTick(dt); break; }
        this.t -= dt; this.botsFliehen(dt); for (const p of this.sp.values()) if (p.gesehen > 0) p.gesehen -= dt;
        const dauer = this.finale ? K.T_FINAL : K.T_SNIPE;
        if (sn?.bot) { const n = this.plan[0], q = n && this.sp.get(n.id); if (q) { this.blickN += (-Math.atan2(K.TURM + 1.5 - hoehe(q.x, q.z), Math.hypot(q.x, q.z)) - this.blickN) * Math.min(1, dt * 1.5); this.blickW += wDiff(Math.atan2(q.z, q.x), this.blickW) * Math.min(1, dt * 1.5); this.blickF += (.1 - this.blickF) * Math.min(1, dt * 2); } else { // suchen wie ein Mensch: Stelle anpeilen, kurz hineinzoomen und verweilen, dann weiter
          const bb = this.botBlick || (this.botBlick = { w: this.blickW, f: .45, t: 0 }); bb.t -= dt;
          if (bb.t <= 0) { const L = this.lebende(), r = this.Z(); const zl = L.length ? L[Math.floor(this.Z() * L.length) % L.length] : null; bb.w = zl && r < .5 ? Math.atan2(zl.z, zl.x) + (this.Z() - .5) * 1.3 : this.laerm.length && r < .75 ? this.laerm[Math.floor(this.Z() * this.laerm.length)].w + (this.Z() - .5) * .5 : this.blickW + (this.Z() - .5) * 2.6; bb.f = this.Z() < .55 ? .1 + this.Z() * .08 : .4; bb.t = 1.1 + this.Z() * 2.4; bb.d = zl && r < .5 ? Math.max(8, Math.hypot(zl.x, zl.z) + (this.Z() - .5) * 20) : 14 + this.Z() * (K.R - 20); }
          this.blickN += (-Math.atan2(K.TURM + 1.5, bb.d || 60) - this.blickN) * Math.min(1, dt * 2.4); // auch die Neigung folgt der Stelle, die er absucht
          this.blickW += wDiff(bb.w, this.blickW) * Math.min(1, dt * 2.4) + Math.sin(this.t * 3.1) * dt * .04; this.blickF += (bb.f - this.blickF) * Math.min(1, dt * 2.2); } }
        while (this.plan.length && this.schuesse > 0 && dauer - this.t >= this.plan[0].nach) {
          const s = this.plan.shift(), q = this.sp.get(s.id); if (!q || !q.lebt) continue;
          if (deckung(this.w, q.x, q.z, q.h) >= .97) continue; // der Bot schießt nur bei freier Schusslinie
          const y = hoehe(q.x, q.z) + HOEHE[q.h] * .5;
          if (s.trifft) this.feuer([q.x, y, q.z], q.id, this.Z() < .2);
          else { const a = this.Z() * 6.2832, r = .9 + this.Z() * 1.6, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r; this.feuer([x, hoehe(x, z), z], null); }
        }
        if (this.t <= 0) {
          const L = this.lebende();
          if (!L.length) return this.schluss('sniper', 'alle');
          for (const p of L) { const z = zone(Math.hypot(p.x, p.z)), bit = 1 << z; if (!(p.zonen & bit)) { p.zonen |= bit; this.punkt(p, K.P_ZONE); if (z < startZone()) { p.steine = (p.steine || 0) + 1; this.sende(p.id, { t: 'stein' }); } } p.auf = false; p.h = 0; }
          if (L.some(p => zone(Math.hypot(p.x, p.z)) === 1)) return this.schluss('schleicher', 'erreicht');
          if (this.runde >= K.RUNDEN) return this.schluss('sniper', 'zeit');
          this.zuBewegen();
        }
        break;
      }
    }
  }

  // ---------------------------------------------------------------- Bots
  botZiel(p) {
    const minR = minRadius(this.runde, p.zs), r0 = Math.hypot(p.x, p.z), a0 = Math.atan2(p.z, p.x);
    const budget = Math.max(0, this.t - 1.5) * K.V_SCHNELL * .92;
    let best = null, bw = -1e9;
    for (let i = 0; i < 40; i++) {
      const tief = this.Z() < p.mut ? this.Z() * 5 : this.Z() * 14;
      const r = Math.min(minR + .6 + tief, Math.max(r0, minR + .6)), a = a0 + (this.Z() - .5) * Math.min(1.6, 22 / Math.max(r, 10));
      const x = r * Math.cos(a), z = r * Math.sin(a), d = Math.hypot(x - p.x, z - p.z);
      if (d > budget) continue;
      const c = deckung(this.w, x, z, 0), schnell = d / Math.max(1, this.t - 2) > K.V_LANGSAM;
      let wert = c * 1.4 - (r - minR) / 15 * (.3 + p.mut * .6) - (schnell ? .25 * (1 - p.mut) : 0) + this.Z() * .1;
      if (this.imGebiet(x, z, .05)) wert -= 3;
      if (wert > bw) { bw = wert; best = { x, z, d, schnell }; }
    }
    if (!best && r0 > minR + 1) { const f = Math.max(minR + .6, r0 - budget * .95) / r0; best = { x: p.x * f, z: p.z * f, d: r0 * (1 - f), schnell: true }; } // nichts in Reichweite: geradewegs weiter nach innen
    return best || { x: p.x, z: p.z, d: 0, schnell: false };
  }
  botsBewegen(dt) {
    const naechste = this.sperrR && !this.sperrDa ? this.sperrR : 0;
    for (const p of this.lebende()) {
      if (!p.bot) continue;
      if (!p.ziel) p.ziel = this.botZiel(p);
      { const r = Math.hypot(p.x, p.z); if (naechste && r > naechste - 1 && !p.ziel.raus) { const f = (naechste - 3.5) / r; p.ziel = { x: p.x * f, z: p.z * f, schnell: true, raus: true, weiter: p.ziel }; } else if (p.ziel.raus && r < naechste - 3 && p.ziel.weiter) p.ziel = p.ziel.weiter; } // Bots räumen Zonen, die gesperrt werden
      if (p.umweg) { const u = p.umweg, ux = u.x - p.x, uz = u.z - p.z, ud = Math.hypot(ux, uz); u.t -= dt; if (u.t <= 0 || ud < .4) p.umweg = null; else { const st = Math.min((p.ziel.raus ? K.V_SPRINT * .8 : K.V_SCHNELL) * dt, ud) / ud; this.pos(p.id, p.x + ux * st, p.z + uz * st, Math.atan2(ux, uz), p.ziel.raus ? 2 : 0, true); continue; } }
      const z = p.ziel, dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz);
      if (d < .25) continue;
      const hh = z.raus ? 2 : 0, v = (z.raus ? K.V_SPRINT * .8 : z.schnell ? K.V_SCHNELL : K.V_LANGSAM) * dt, s = Math.min(v, d) / d, vx = p.x, vz = p.z;
      this.pos(p.id, p.x + dx * s, p.z + dz * s, Math.atan2(dx, dz), hh, z.schnell);
      if (Math.hypot(p.x - vx, p.z - vz) < v * .3 && d > .5) { p.fest = (p.fest || 0) + dt; // hängt zwischen Hindernissen: erst seitlich vorbei, dann ein Stück zurück und außen herum
        if (p.fest > .5) { p.fest = 0; p.seite = -(p.seite || 1); p.dreh = ((p.dreh || 0) + 1) % 4; const w0 = Math.atan2(dz, dx) + p.seite * (1.3 + p.dreh * .45); p.umweg = { x: p.x + Math.cos(w0) * 3.2, z: p.z + Math.sin(w0) * 3.2, t: 1.4 }; }
        else this.pos(p.id, p.x - dz / d * v * (p.seite || 1), p.z + dx / d * v * (p.seite || 1), p.rot, hh, z.schnell); } else p.fest = Math.max(0, (p.fest || 0) - dt * .5);
    }
  }
  botsFliehen(dt) {
    if (this.sek == null) return;
    for (const p of this.lebende()) {
      if (!p.bot || !p.auf) continue;
      const a = Math.atan2(p.z, p.x), sk = this.sek2 != null && Math.abs(wDiff(a, this.sek2)) < Math.abs(wDiff(a, this.sek)) ? this.sek2 : this.sek, seite = wDiff(a, sk) >= 0 ? 1 : -1, v = K.V_SPRINT * dt;
      const tx = -Math.sin(a) * seite, tz = Math.cos(a) * seite; // quer aus dem Gebiet
      this.pos(p.id, p.x + tx * v, p.z + tz * v, Math.atan2(tx, tz), 2, false);
    }
  }
  botSniperPlan() {
    // Der Bot "entdeckt" jeden Schleicher mit einer Chance aus Deckung, Spur, Lärm und Nähe.
    const L = [];
    for (const p of this.lebende()) {
      const c = deckung(this.w, p.x, p.z, 0), dist = Math.hypot(p.x, p.z), a = Math.atan2(p.z, p.x);
      let spur = 0; for (const s of this.spuren) if (s.s > 0 && s.s !== 3 && s.id === p.id && Math.hypot(s.x - p.x, s.z - p.z) < 4) spur = .3;
      let ohr = 0; for (const l of this.laerm) if (Math.abs(wDiff(l.w, a)) < .35) ohr = Math.max(ohr, l.s === 2 ? .2 : .1);
      const sicht = p.auf ? .95 : c >= 1 ? (spur + ohr) * .25 : klemme(.06 + (1 - c) * .7 + spur + ohr + (1 - dist / K.R) * .25, 0, .93);
      if (this.Z() < sicht) L.push({ p, sicht, c });
    }
    L.sort((a, b) => b.sicht - a.sicht);
    const plan = [], dauer = this.finale ? K.T_FINAL : K.T_SNIPE; let nach = this.finale ? 1.5 + this.Z() * 2 : 4 + this.Z() * 5;
    for (const e of L.slice(0, K.SCHUSS)) {
      const n = e.p.auf ? 2 : 1; // auf rennende Ziele schießt er notfalls zweimal
      for (let i = 0; i < n && plan.length < K.SCHUSS; i++) { plan.push({ nach, id: e.p.id, trifft: this.Z() < (e.p.auf ? .5 : e.c >= 1 ? .1 : .72) }); nach += (this.finale ? 1.2 : 3) + this.Z() * (this.finale ? 1.5 : 4); }
    }
    return plan.filter(s => s.nach < dauer - .3);
  }

  // ---------------------------------------------------------------- Zustand für einen Empfänger
  bild(fuer) {
    const blind = fuer === this.sniper && (this.phase === 'spawn' || this.phase === 'bewegen');
    const b = {
      t: 'bild', nr: this.nr, fern: this.fern && this.phase !== 'lobby' ? this.fern.map(v => +v.toFixed(2)) : null, phase: this.phase, zeit: Math.max(0, this.t), runde: this.runde, sniper: this.sniper, sek: this.sek, sek2: this.sek2, sek3: this.sek3, sek4: this.sek4, opt: this.opt || this.optStd(), sr: this.phase === 'bewegen' && this.sperrR && !this.sperrDa ? this.sperrR : 0, st: Math.max(0, +(this.sperrT || 0).toFixed(1)), sz: this.sperrDa ? this.sperrR : this.sperrRadius(this.runde - 1 > 2 ? this.runde - 1 : 0), sn2: this.sperrRadius(this.runde + 1), rh: this.reh ? [+this.reh.x.toFixed(1), +this.reh.z.toFixed(1), +this.reh.rot.toFixed(2), this.reh.v || 0] : null, to: this.turmO || [0, 0], na: +(this.nass || 0).toFixed(2), li: (this.lichter || []).map(l => [+l.x.toFixed(1), +l.z.toFixed(1), l.g ? 1 : 0]), lf: this.tag === 'nacht' && (this.opAn && this.opAn() ? (this.lichter || []).length < (this.opt || this.optStd()).li : this.lichtRunde !== this.runde) && (this.opt || this.optStd()).li > 0 ? 1 : 0, schuesse: this.schuesse, ende: this.ende,
      sd: this.w.seed, ww: this.wahlWetter || 'zufall', wz: this.wahlZeit || 'zufall', ka: this.karte || 'wald', ri: this.ringe || 3, we: this.wetter || 'klar', tz: this.tag || 'tag', fin: this.finale ? 1 : 0, erster: this.erster, mi: (this.minen || []).map(m => [+m.x.toFixed(1), +m.z.toFixed(1)]), bw: +this.blickW.toFixed(2), bf: +this.blickF.toFixed(3), bn: +(this.blickN || 0).toFixed(3),
      sp: [...this.sp.values()].map(p => {
        const o = { id: p.id, n: p.name, b: p.bot ? 1 : 0, l: p.lebt ? 1 : 0, p: p.punkte, pr: p.runde, f: p.fertig ? 1 : 0, s: p.spawn ? 1 : 0, zs: p.zs, zu: p.zuschauer ? 1 : 0, a: p.auf ? 1 : 0, ge: p.gesehen > 0 ? 1 : 0, k: p.look, wk: p.wk || null, vk: p.stimme || '', ws: p.ws ? 1 : 0, wp: p.wsp ? 1 : 0, wz: p.wzu ? 1 : 0, lo: p.lose || 0, st: p.steine || 0 };
        if (p.id !== this.sniper && !blind && (this.phase !== 'spawn' || p.spawn)) { o.x = +p.x.toFixed(2); o.z = +p.z.toFixed(2); o.r = +p.rot.toFixed(2); o.h = p.h; }
        return o;
      }),
    };
    if (this.phase !== 'lobby' && this.opAn && this.opAn()) this.opBild(b, fuer);
    return b;
  }
}
