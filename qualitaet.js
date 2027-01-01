// Sniper Tower – Grafikprofile und Auflösungsregler. Reine Rechenlogik ohne Three.js und DOM, damit sie sich in Node prüfen lässt (test/regler.mjs).
/* Ein Profil legt nur fest, was SCHÖNER aussieht. Alles, was Deckung gibt (Zahl der Halme, Büsche, Bäume, Häuser, Rauch, Nebelweite, Tarnung), ist in jedem Profil gleich – sonst hätte ein schwaches Gerät einen Sichtvorteil. */
export const PROFILE = ['auto', 'leistung', 'balance', 'qualitaet', 'ultra'];
/* tex: 0 sparsam, 1 scharf, 2 sehr scharf · px: [kleinste, größte] Auflösung der Automatik · nah: Umkreis voller Kronen am Boden in m · sch: Kantenlänge der Schattenkarte · nach: Nachbearbeitung (nur PC) */
const HANDY = {
  leistung: { tex: '0', px: [.7, 1], nah: 24, sch: 1024, nach: '0' },
  balance: { tex: '1', px: [.8, 1.25], nah: 36, sch: 2048, nach: '0' },
  qualitaet: { tex: '1', px: [.9, 1.5], nah: 46, sch: 2048, nach: '0' },
  ultra: { tex: '2', px: [1, 2], nah: 60, sch: 2048, nach: '0' }
};
const PC = {
  leistung: { tex: '0', px: [.7, 1], nah: 50, sch: 2048, nach: '0' },
  balance: { tex: '1', px: [.8, 1.25], nah: 70, sch: 2048, nach: '1' },
  qualitaet: { tex: '1', px: [.9, 2], nah: 85, sch: 4096, nach: '1' },
  ultra: { tex: '2', px: [1, 2], nah: 110, sch: 4096, nach: '1' }
};
/* Automatik: beginnt beim Gerät passend und darf nur nach unten, wenn die Auflösung allein nicht reicht */
export function startProfil(touch, speicherGB, kerne) { if (touch) return speicherGB && speicherGB < 3 ? 'leistung' : 'balance'; return speicherGB && speicherGB < 4 || kerne && kerne < 4 ? 'balance' : speicherGB && speicherGB < 8 ? 'qualitaet' : 'ultra'; }
export function profilWerte(name, touch) { const T = touch ? HANDY : PC; return T[name] || T.balance; }

/* Regler: bekommt jede Bilddauer in ms und meldet eine neue Auflösung, sonst null.
   – misst in Fenstern von 1 s: Median und Anteil verpasster Bilder; einzelne Hänger zählen nicht
   – senkt erst nach zwei schlechten Fenstern, hebt erst nach sechs guten
   – war ein Anheben zu viel, geht es zurück und die Wartezeit verdoppelt sich: kein Hin und Her
   – bleibt das Bild trotz zweier Senkungen bei gleichmäßigen 33,3 ms, begrenzt das Gerät selbst (iPhone-Stromsparmodus): dann zurück auf scharf und 30 Bilder als Ziel */
export function baueRegler({ min, max, start }) {
  const R = { min, max, px: Math.max(min, Math.min(max, start == null ? max : start)), deckel: false, am_ende: 0 };
  let bild = [], summe = 0, schlecht = 0, gut = 0, ruhe = 0, warte = 6, senk30 = 0, vor30 = 0, seitHoch = 99;
  const setz = n => { n = Math.round(Math.max(R.min, Math.min(R.max, n)) * 20) / 20; if (Math.abs(n - R.px) < .01) return null; R.px = n; ruhe = 2; bild = []; summe = 0; return n; };
  R.neu = () => { bild = []; summe = 0; schlecht = gut = 0; ruhe = 2; };
  R.grenzen = (a, b) => { R.min = a; R.max = b; R.neu(); return setz(Math.max(a, Math.min(b, R.px))); };
  R.bild = ms => {
    if (ms > 250) { R.neu(); return null; } /* Hintergrund, Ladepause */
    bild.push(ms); summe += ms; if (summe < 1000) return null;
    const s = bild.slice().sort((a, b) => a - b), med = s[s.length >> 1], streu = s[Math.floor(s.length * .8)] - s[Math.floor(s.length * .2)]; bild = []; summe = 0; seitHoch++;
    R.med = med; if (ruhe > 0) { ruhe--; return null; } /* nach einer Änderung erst einschwingen lassen */
    const fest30 = med > 32 && med < 34.6 && streu < 3.2, ziel = R.deckel ? 33.4 : 16.7;
    if (R.deckel && med < 25) { R.deckel = false; senk30 = 0; } /* Stromsparmodus aus */
    const aus = s.filter(x => x > ziel * 1.4).length / s.length; /* Anteil verpasster Bilder: einzelne zählen nicht, ab 8 % ist es Ruckeln */
    if (med > ziel * 1.13 || aus > .08) { gut = 0; schlecht++; } else if (aus < .03) { schlecht = 0; gut++; } else { schlecht = 0; gut = Math.max(0, gut - 1); }
    if (schlecht >= 2) { schlecht = 0;
      if (seitHoch <= 6) { warte = Math.min(60, warte * 2); seitHoch = 99; return setz(R.px - .05); } /* das letzte Anheben war zu viel */
      if (fest30 && !R.deckel) { if (!senk30) vor30 = R.px; if (++senk30 > 2 || R.px <= R.min + .01) { R.deckel = true; senk30 = 0; return setz(vor30); } } else senk30 = 0;
      const n = setz(R.px - (med > ziel * 1.6 ? .2 : .1)); R.am_ende = n == null ? R.am_ende + 1 : 0; return n; }
    if (gut >= warte && R.px < R.max) { gut = 0; R.am_ende = 0; seitHoch = 0; return setz(R.px + .05); }
    return null; };
  return R;
}

/* Gespeicherte Wahl. Einzeln gesetzte Werte (Texturen, Effekte, Schatten, Detailweite) gehen vor, sonst gilt das Profil. */
const lies = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
export function profilName(touch) { const v = lies('st_prof'); if (v && v !== 'auto' && PROFILE.includes(v)) return v; const a = lies('st_autoProf'); return a && PROFILE.includes(a) && a !== 'auto' ? a : startProfil(touch, navigator.deviceMemory, navigator.hardwareConcurrency); }
export function aktuell(touch) { const w = { ...profilWerte(profilName(touch), touch) }, t = lies('st_scharf'), n = lies('st_nach'), s = lies('st_sch'), d = lies('st_nah'); if (t === '0' || t === '1' || t === '2') w.tex = t; if (!touch && (n === '0' || n === '1')) w.nach = n; if (s === '1024' || s === '2048' || s === '4096') w.sch = Math.min(+s, touch ? 2048 : 4096); if (d && +d >= 20 && +d <= 120) w.nah = +d; return w; }
