// Sniper Tower – Spielablauf im Browser: Netz, Steuerung, Kamera, Oberfläche
import { THREE, baueSzene, baueFigur, baueWaffe, schild, leuchtSaeule, SPIELERFARBEN, ANZUG_FARBEN } from './grafik.js?v=0.57.0';
import { K, KARTEN, setzeRinge, baueWelt, Partie, hoehe, gras as grasHoehe, deckung, zone, zonenInnen, wDiff, bewege, minRadius, imSektor, turmAuge, klemme } from './logik.js?v=0.57.0';
import { ton } from './ton.js?v=0.57.0';
import { OP, TRUPP_FARBE, opMinR, sauberOp } from './einsatz.js?v=0.57.0';
import { sauberOp2 } from './einsatz2.js?v=0.57.0';
import { sauberSx, SPOT } from './spotter.js?v=0.57.0';
import { baueOpUI } from './opui.js?v=0.57.0';
import { baueOpGrafik } from './opgrafik.js?v=0.57.0';
import { baueBasis } from './basis.js?v=0.57.0';
import { baueNachbild } from './nachbild.js?v=0.57.0';
import { bauePfuetzen } from './pfuetzen.js?v=0.57.0';
import { baueVerlauf } from './verlauf.js?v=0.57.0';
import { ktxStart } from './ktx.js?v=0.57.0';
import { mine, magazin, patrone, messer } from './requisiten.js?v=0.57.0';
import { setzeGelaende, zeitGhillie } from './ghillie.js?v=0.57.0';
import { PROFILE, aktuell, profilName, baueRegler } from './qualitaet.js?v=0.57.0';
import { veredle, sektorTeilen, sektorGanz, sektorWeite, sektorDetail, sektorPacken, verdeckerBild, verdeckt, hausTafeln, hausNah } from './natur.js?v=0.57.0';
import { M, WAFFEN, TARN_LISTE, ladeModelle, ladeWaffe, ladeReh, pendelTick, baueSkinFigur, baueWaffenModell, baueSchuetzenModell, umweltTon } from './modelle.js?v=0.57.0';

export const VERSION = '0.57.0';
const $ = id => document.getElementById(id);
const speicher = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };
const param = new URLSearchParams(location.search);
let sprache = speicher.get('st_sprache') || ((navigator.language || 'de').startsWith('de') ? 'de' : 'en');
const W = (de, en) => sprache === 'de' ? de : en;
const txt = (el, s) => { if (el._s !== s) { el._s = s; el.textContent = s; } };
const zeig = (el, an) => { if (el.hidden === an) el.hidden = !an; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Alles, was über das Netz hereinkommt, wird geprüft, bevor es benutzt wird
const hat = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const zahl = (v, a = 0, lo = -1e6, hi = 1e6) => { v = +v; return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : a; };
const sauberName = n => (String(n == null ? '' : n).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim().slice(0, 22)) || 'Spieler';
const TARN_OK = new Set(LADEN_TARN());
function LADEN_TARN() { return ['schwarz', 'oliv', 'wald', 'sand', 'gold', 'geschenk', ...TARN_LISTE.map(x => x[0])]; }
const saubereWaffe = k => k && typeof k === 'object' ? { w: hat(WAFFEN, k.w) ? k.w : 'l118a1', m: k.m === 'daempfer' ? 'daempfer' : 'std', t: TARN_OK.has(k.t) ? k.t : 'schwarz' } : null;
const TOUCH = matchMedia('(pointer:coarse)').matches;

let welt = baueWelt(7), aktKarte = 'wald', aktRinge = 3, aktSeed = 7;
let G;
try { G = baueSzene($('c'), welt); } catch (e) {
  document.body.insertAdjacentHTML('beforeend', '<div class="schicht" style="z-index:9;background:#12160d"><div class="karte"><h2>Sniper Tower</h2><p>' + W('Dieser Browser kann die 3D-Grafik nicht starten (WebGL fehlt oder ist abgeschaltet). Probier einen aktuellen Browser wie Chrome, Edge, Firefox oder Safari.', 'This browser cannot start the 3D graphics (WebGL is missing or switched off). Try a current browser such as Chrome, Edge, Firefox or Safari.') + '</p></div></div>');
  throw e;
}

// ---------------------------------------------------------------- Profil, Spind, Waffentisch
const LADEN = {
  anzug: [
    { g: 'f', titel: ['Farbe', 'Colour'], liste: [['wald', 0, 'Wald', 'Woodland'], ['trocken', 10, 'Trockenes Gras', 'Dry grass'], ['kiefer', 10, 'Kiefernwald', 'Pine forest'], ['herbst', 15, 'Herbst', 'Autumn'], ['moor', 15, 'Moor', 'Moor'], ['schnee', 10, 'Schnee', 'Snow']] },
    { g: 'd', mehr: 3, titel: ['Gräser und Äste (bis zu 3)', 'Grass and branches (up to 3)'], liste: [['gras', 8, 'Lange Gräser', 'Long grass'], ['kiefer', 8, 'Kiefernzweige', 'Pine twigs'], ['farn', 10, 'Farn', 'Fern'], ['laub', 10, 'Laub', 'Leaves'], ['aeste', 12, 'Äste', 'Sticks']] }],
  waffe: [
    { g: 'w', titel: ['Gewehr', 'Rifle'], liste: [['l118a1', 0, 'L118A1', 'L118A1'], ['m200', 15, 'CheyTac M200', 'CheyTac M200'], ['mrad', 20, 'Barrett MRAD ELR', 'Barrett MRAD ELR'], ['truvelo', 30, 'Truvelo 20 mm', 'Truvelo 20 mm'], ['alligator', 40, 'Snipex Alligator', 'Snipex Alligator'], ['ax50', 35, 'AX50', 'AX50'], ['kar98', 10, 'Kar98k', 'Kar98k'], ['mosin', 10, 'Mosin-Nagant', 'Mosin-Nagant']] },
    { g: 't', titel: ['Tarnung', 'Camo'], liste: [['schwarz', 0, 'Schwarz', 'Black'], ['oliv', 8, 'Oliv', 'Olive'], ['wald', 12, 'Wald', 'Woodland'], ['sand', 12, 'Sand', 'Sand'], ['geschenk', 20, 'Geschenkpapier', 'Gift wrap'], ['gold', 40, 'Gold', 'Gold'], ...TARN_LISTE] },
    { g: 'm', titel: ['Mündung', 'Muzzle'], liste: [['std', 0, 'Standard', 'Standard'], ['daempfer', 20, 'Schalldämpfer', 'Suppressor']] },
    { g: 'v', titel: ['Zielfernrohr', 'Scope'], liste: [['kreuz', 0, 'Fadenkreuz', 'Crosshair'], ['punkt', 10, 'Roter Punkt', 'Red dot'], ['mildot', 15, 'Mil-Dot', 'Mil-dot'], ['chevron', 15, 'Winkel', 'Chevron']] },
    { g: 's', titel: ['Schmuck', 'Charm'], liste: [['kein', 0, 'Keiner', 'None'], ['band', 10, 'Rotes Band', 'Red ribbon'], ['anhaenger', 15, 'Anhänger', 'Pendant'], ['kerben', 20, 'Kerben', 'Notches'], ['lichter', 25, 'Lichterkette', 'Fairy lights']] }],
};
const profil = { punkte: 10, frei: {}, anzug: { f: 'wald', d: [] }, waffe: { w: 'l118a1', t: 'schwarz', m: 'std', v: 'kreuz', s: 'kein' }, gut: '' };
try { const p = JSON.parse(speicher.get('st_profil') || '{}'); if (p && typeof p === 'object') { Object.assign(profil, p); profil.anzug = Object.assign({ f: 'wald', d: [] }, p.anzug); profil.waffe = Object.assign({ w: 'l118a1', t: 'schwarz', m: 'std', v: 'kreuz', s: 'kein' }, p.waffe); if (profil.waffe.m === 'bremse') profil.waffe.m = 'std'; } } catch (e) { }
const sichere = () => speicher.set('st_profil', JSON.stringify(profil));
function saubererLook(k) {
  if (!k || typeof k !== 'object') return { f: 'wald', d: [] };
  const dOk = LADEN.anzug[1].liste.map(x => x[0]);
  return { f: hat(ANZUG_FARBEN, k.f) ? k.f : 'wald', d: (Array.isArray(k.d) ? k.d : []).filter(x => dOk.includes(x)).slice(0, 3) };
}

// ---------------------------------------------------------------- Zustand
let ich = 'h', istHost = false, partie = null, Z = null, spielerName = '';
const S = { schirm: 'menue', zurueck: 'menue', laden: 'anzug', liegend: false, x: 0, z: 0, rot: 0, h: 0, schnell: false, yaw: 0, pitch: -.2, zoom: 0, uYaw: .7, uZoom: 1, ux: 0, uz: 0, kDist: 1, bf: .45, fx: 0, fy: 20, fz: 0, fInit: false, wahlW: 0, fertig: false, laerm: [], warn: false, grenze: 0, sendeT: 0, blickT: 0, schrittWeg: 0, feuerT: 0, hinweisT: 0, zeit: 0, bw: 0, flare: 0 };
const netz = { conns: new Map(), zumHost: null, code: null, peer: null, kanal: null, online: false, fehler: null };
const BC = param.has('bc');
const figuren = new Map();
const neueFigur = (seed, look) => { if (aktKarte === 'winter') look = Object.assign({}, look || { d: [] }, { f: 'schnee' }); else if (aktKarte === 'steppe' && (!look || !look.f || look.f === 'wald')) look = Object.assign({}, look || { d: [] }, { f: 'trocken' }); return M.bereit ? baueSkinFigur(seed, look) : baueFigur(seed, look); };
/* Erfahrung und Dienstgrade: Jede beendete Partie bringt XP (Grundwert plus Punkte), jede Stufe ist ein Rang */
const RAENGE = [['Schütze', 'Private'], ['Gefreiter', 'Private 1st Class'], ['Obergefreiter', 'Lance Corporal'], ['Hauptgefreiter', 'Corporal'], ['Stabsgefreiter', 'Senior Corporal'], ['Unteroffizier', 'Sergeant'], ['Stabsunteroffizier', 'Staff Sergeant'], ['Feldwebel', 'Sergeant 1st Class'], ['Oberfeldwebel', 'Master Sergeant'], ['Hauptfeldwebel', 'First Sergeant'], ['Stabsfeldwebel', 'Sergeant Major'], ['Leutnant', '2nd Lieutenant'], ['Oberleutnant', '1st Lieutenant'], ['Hauptmann', 'Captain'], ['Major', 'Major'], ['Oberstleutnant', 'Lieutenant Colonel'], ['Oberst', 'Colonel'], ['Brigadegeneral', 'Brigadier General'], ['Generalmajor', 'Major General'], ['Generalleutnant', 'Lieutenant General'], ['General', 'General']];
const xpAb = n => 60 * (n - 1) * n; // XP, ab denen Stufe n erreicht ist (Stufe 2: 120, Stufe 3: 360 …)
function rang(xp) { xp = Math.max(0, xp | 0); let n = 1; while (n < RAENGE.length && xp >= xpAb(n + 1)) n++; const max = n >= RAENGE.length, a = xpAb(n), b = max ? a : xpAb(n + 1); return { n, name: W(RAENGE[n - 1][0], RAENGE[n - 1][1]), max, da: xp - a, bis: b - a, f: max ? 1 : (xp - a) / (b - a) }; }
function rangHtml(plus) { const r = rang(profil.xp); return `<div class="rz"><b>${W('STUFE', 'LEVEL')} ${r.n}</b><span>${esc(r.name)}</span>${plus ? `<i>+${plus} XP</i>` : ''}<small>${r.max ? W('Höchster Rang', 'Top rank') : r.da + ' / ' + r.bis + ' XP'}</small></div><div class="rb"><div style="width:${Math.round(r.f * 100)}%"></div></div>`; }
/* Abseilen: oben zügig los, kurz vor dem Boden abbremsen (weich an beiden Enden) */
const seilH = l => { if (!(l > 0)) return 0; const u = klemme(1 - l / 3.45, 0, 1), e = u * u * (3 - 2 * u); return 14.5 * (1 - e); };
const istSpotter = () => !!Z && !!Z.sx && Z.sx.sp === ich && Z.phase !== 'ende' && Z.phase !== 'lobby'; // Koop „Spotter": sitzt mit im Turm, sieht durchs Fernglas, markiert statt zu schießen
const istSniper = () => !!Z && (Z.sniper === ich || istSpotter());
const meinSp = () => Z ? Z.sp.find(p => p.id === ich) : null;
const optJetzt = () => (Z && Z.opt || { ts: 20, tm: 20, tn: 45, li: 2, ge: 2, mi: 6, pl: 12, mo: 0, to: 18 }), opLauf = () => !!(Z && Z.mo && Z.op), gebieteMax = () => opLauf() ? Math.min(2, optJetzt().ge) : optJetzt().ge, gebieteJetzt = () => Z ? [Z.sek, Z.sek2, Z.sek3, Z.sek4].filter(v => v != null) : [];
const zNr = z => K.GR.length + 2 - z; // angezeigte Zonennummer: 1 = ganz außen, wo die Schleicher starten
const nameVon = id => { const p = Z && Z.sp.find(q => q.id === id); return p ? p.n : '?'; };

// ---------------------------------------------------------------- Netz
/* Lobby-Code als Koordinate im Meldegitter (MGRS): zwei Buchstaben für das 100-km-Quadrat, vier Ziffern für Rechts- und Hochwert. Angezeigt mit Zonenfeld davor: „32U NB 48 21" */
function neuerCode() { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ', z = () => Math.floor(Math.random() * 10); return a[Math.floor(Math.random() * 24)] + a[Math.floor(Math.random() * 24)] + z() + z() + z() + z(); }
const codeText = c => /^[A-Z]{2}\d{4}$/.test(c || '') ? '32U ' + c.slice(0, 2) + ' ' + c.slice(2, 4) + ' ' + c.slice(4) : (c || '');
const codeRein = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^\d{2}[C-X](?=[A-Z]{2}\d{4}$)/, '').slice(0, 8);
const sicher = (c, m) => { try { c.send(m); } catch (e) { } };
function vomHost(id, m) {
  if (id == null) { verlauf.ereignis(m); empfang(m); for (const c of netz.conns.values()) sicher(c, m); }
  else if (id === 'h') empfang(m);
  else { const c = netz.conns.get(id); if (c) sicher(c, m); }
}
function anHost(m) { if (istHost) hostEmpfang('h', m); else if (netz.zumHost) sicher(netz.zumHost, m); }
const flut = new Map(); // je Absender: höchstens 80 Nachrichten in der Sekunde, der Rest wird verworfen
function hostEmpfang(id, m) {
  if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
  if (id !== 'h') { const j = performance.now(); let f = flut.get(id); if (!f || j - f.t > 1000) flut.set(id, f = { t: j, n: 0 }); if (++f.n > 80) return; if (flut.size > 64) flut.clear(); }
  if (m.t !== 'hallo' && !partie.sp.has(id)) return; // erst anmelden
  switch (m.t) {
    case 'hallo': if (!partie.sp.has(id) && partie.sp.size >= partie.opt.pl && partie.phase === 'lobby') botMinus(); // volle Lobby: ein Bot macht Platz
      if (partie.sp.has(id) || partie.sp.size < partie.opt.pl) partie.beitritt(id, sauberName(m.n), false, saubererLook(m.k)); break;
    case 'look': { const p = partie.sp.get(id); if (p) p.look = saubererLook(m.k); break; }
    case 'waffe': { const p = partie.sp.get(id), k = saubereWaffe(m.k); if (p && k) p.wk = k; break; }
    case 'stimme': partie.stimme(id, String(m.k)); break;
    case 'wunsch': { const p = partie.sp.get(id); if (p) { if (m.zu != null) { p.wzu = !!m.zu; if (p.wzu) { p.ws = false; p.wsp = false; } } else if (m.sp != null) { p.wsp = !!m.sp; if (p.wsp) { p.ws = false; p.wzu = false; } } else { p.ws = !!m.v; if (p.ws) { p.wsp = false; p.wzu = false; } } } break; }
    case 'los': { const p = partie.sp.get(id); if (p && partie.phase === 'lobby') p.lose = Math.min(3, (p.lose || 0) + 1); break; }
    case 'sektor': partie.setzeSektor(id, +m.w); break;
    case 'wurf': partie.wurf(id, +m.r, +m.w); break;
    case 'mine': partie.mine(id, +m.x, +m.z); break;
    case 'licht': partie.licht(id, +m.x, +m.z); break;
    case 'lichtNeu': partie.lichtNeu(id, m.i | 0, +m.x, +m.z); break;
    case 'wahl': if (id === ich) partie.setzeWahl(String(m.w), String(m.z)); break; // nur der Host
    case 'opt': if (id === ich) { partie.setzeOpt(m.o); while (partie.sp.size > partie.opt.pl && [...partie.sp.values()].some(p => p.bot)) botMinus(); } break; // nur der Host; bei weniger Plätzen gehen zuerst Bots
    case 'rolle': partie.rolle(id, +m.d); break;
    case 'spawn': partie.setzeSpawn(id, +m.x, +m.z); break;
    case 'pos': partie.pos(id, +m.x, +m.z, +m.r, m.h === 2 ? 2 : m.h === 3 ? 3 : 0, !!m.s); break;
    case 'blick': partie.setzeBlick(id, +m.w, +m.f, +m.ox, +m.oz, +m.n); break;
    case 'fertig': partie.setzeFertig(id); break;
    case 'schuss': if (Array.isArray(m.d) && m.d.length === 3 && m.d.every(v => typeof v === 'number' && isFinite(v))) partie.schuss(id, m.d, Array.isArray(m.k) ? m.k : null); break;
    case 'spMarke': case 'spKlick': if (partie.spNachricht) partie.spNachricht(id, m); break;
    case 'trupp': case 'perk': case 'sperre': case 'melder': case 'bereit': case 'marke': case 'dreh': case 'grad': case 'rauch': case 'waerme': case 'serie': case 'hack': case 'moerser': case 'patrouille': case 'heli': case 'pistole': case 'messer': partie.opNachricht(id, m); break; // Modus Operation
  }
}
const BOTNAMEN = ['Fuchs', 'Dachs', 'Eule', 'Marder', 'Luchs', 'Otter', 'Wiesel', 'Iltis', 'Habicht', 'Biber', 'Uhu'];
let botNr = 0;
function botPlus() {
  if (partie.sp.size >= partie.opt.pl) return;
  const n = BOTNAMEN.find(x => ![...partie.sp.values()].some(p => p.name === x)) || 'Bot ' + botNr, fs = LADEN.anzug[0].liste.map(x => x[0]), ds = LADEN.anzug[1].liste.map(x => x[0]);
  partie.beitritt('bot' + (botNr++), n, true, { f: fs[Math.floor(Math.random() * fs.length)], d: ds.filter(() => Math.random() < .35).slice(0, 3) });
}
function botMinus() { const b = [...partie.sp.values()].reverse().find(p => p.bot); if (b) partie.austritt(b.id); }

let hostSchuld = 0, hostZeit = 0, hostPhase = '', hostZaehler = 0;
function hostTick() {
  if (!partie) return;
  const jetzt = performance.now(); hostSchuld = Math.min(2, hostSchuld + (jetzt - hostZeit) / 1000); hostZeit = jetzt; let rest = document.hidden ? hostSchuld : Math.min(hostSchuld, .25); hostSchuld -= rest; /* nach einer Pause nicht 2 s auf einmal nachrechnen, sondern in Häppchen (5× Tempo) – im Hintergrund kommt der Takt nur selten, dort alles */
  while (rest > 1e-4 && partie.phase !== 'lobby' && partie.phase !== 'ende') { const dt = Math.min(.1, rest); partie.tick(dt); verlauf.probe(partie, dt); rest -= dt; }
  if (partie.phase !== hostPhase) { hostPhase = partie.phase; hostZaehler = 1; if (hostPhase === 'ende') { const d = verlauf.daten(partie); if (d) vomHost(null, { t: 'verlauf', d }); } }
  if (hostZaehler++ % 2 === 1) {
    empfang(partie.bild('h')); for (const [id, c] of netz.conns) sicher(c, partie.bild(id));
    if ((partie.phase === 'sniper' || partie.phase === 'bewegen') && partie.spuren.length !== hostSpuren) { hostSpuren = partie.spuren.length; vomHost(null, { t: 'spuren', l: partie.spuren.map(s => [+s.x.toFixed(2), +s.z.toFixed(2), s.s, s.id]) }); }
    if (partie.phase === 'bewegen') hostSpuren = -1;
    meldeLobby(false);
  }
}
let hostSpuren = -1;
function hostStart() {
  istHost = true; ich = 'h'; netz.code = (param.get('code') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || neuerCode();
  partie = new Partie(welt, vomHost); partie.beitritt('h', spielerName, false, saubererLook(profil.anzug)); setTimeout(() => anHost({ t: 'waffe', k: profil.waffe }), 50);
  if (BC) {
    const k = netz.kanal = new BroadcastChannel('st-' + netz.code); netz.online = true;
    k.onmessage = e => { const d = e.data; if (!d || d.an !== 'host' || typeof d.von !== 'string' || !/^c[a-z0-9]{1,12}$/.test(d.von)) return; if (!netz.conns.has(d.von)) netz.conns.set(d.von, { send: m => k.postMessage({ an: d.von, m }) }); hostEmpfang(d.von, d.m); };
  } else try {
    const p = netz.peer = new Peer('snipertower-' + netz.code);
    p.on('open', () => { netz.online = true; lobbyNeu(); });
    p.on('connection', c => {
      if (typeof c.peer !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(c.peer) || c.peer === 'h' || /^(bot|x)\d/.test(c.peer) || netz.conns.size >= 28) { try { c.close(); } catch (e) { } return; } // keine Kennung, die sich als Host oder Bot ausgibt, und nicht beliebig viele Verbindungen
      c.on('open', () => netz.conns.set(c.peer, c)); c.on('data', m => { if (netz.conns.get(c.peer) === c) hostEmpfang(c.peer, m); });
      const weg = () => { netz.conns.delete(c.peer); partie.austritt(c.peer); }; c.on('close', weg); c.on('error', weg);
    });
    p.on('error', e => { if (!netz.online) { netz.fehler = e.type || 'fehler'; lobbyNeu(); } });
    p.on('disconnected', () => { try { p.reconnect(); } catch (e) { } });
  } catch (e) { netz.fehler = 'peer'; }
  hostZeit = performance.now(); clearInterval(netz.takt); netz.takt = setInterval(hostTick, 50); hostTick();
}
function clientStart(code) {
  istHost = false; netz.code = code; txt($('mStatus'), W('Verbinde …', 'Connecting …'));
  const verloren = () => { if (S.schirm === 'menue') return; schirm('menue'); Z = null; txt($('mStatus'), W('Verbindung zum Host verloren.', 'Lost connection to the host.')); $('spielen').disabled = false; };
  const hallo = () => { anHost({ t: 'hallo', n: spielerName, k: profil.anzug }); anHost({ t: 'waffe', k: profil.waffe }); };
  if (BC) {
    ich = 'c' + Math.random().toString(36).slice(2, 8); const k = netz.kanal = new BroadcastChannel('st-' + code);
    k.onmessage = e => { if (e.data && e.data.an === ich) empfang(e.data.m); };
    netz.zumHost = { send: m => k.postMessage({ von: ich, an: 'host', m }) }; hallo();
    return;
  }
  try {
    const p = netz.peer = new Peer();
    p.on('open', id => {
      ich = id; const c = p.connect('snipertower-' + code, { reliable: true });
      c.on('open', () => { netz.zumHost = c; hallo(); });
      c.on('data', empfang); c.on('close', verloren); c.on('error', verloren);
    });
    p.on('error', e => { txt($('mStatus'), e.type === 'peer-unavailable' ? W('Diese Lobby gibt es nicht mehr.', 'This lobby no longer exists.') : W('Keine Verbindung möglich.', 'Could not connect.')); $('spielen').disabled = false; });
  } catch (e) { txt($('mStatus'), W('Keine Verbindung möglich.', 'Could not connect.')); $('spielen').disabled = false; }
}

// ---------------------------------------------------------------- Server-Browser (Liste offener Lobbys in Supabase)
const SB = { url: 'https://pxnzlkidhyzblzkdudyg.supabase.co', key: 'sb_publishable_VRULPgvD8pu1psvNrG_RZg_ZtNbbCX3' };
async function rpc(fn, args, bleib) {
  const r = await fetch(SB.url + '/rest/v1/rpc/' + fn, { method: 'POST', keepalive: !!bleib, headers: { apikey: SB.key, Authorization: 'Bearer ' + SB.key, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
  if (!r.ok) throw new Error('rpc ' + r.status);
  return r.status === 204 ? null : r.json();
}
netz.geheim = Array.from({ length: 20 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
netz.oeffentlich = speicher.get('st_oeffentlich') !== '0'; netz.gemeldet = false; netz.meldeFehler = false;
let meldeStand = '';
function meldeLobby(sofort) {
  if (!istHost || BC || !netz.online || !partie) return;
  if (!netz.oeffentlich) { if (netz.gemeldet) { netz.gemeldet = false; rpc('st_lobby_weg', { p_code: netz.code, p_geheim: netz.geheim }).catch(() => { }); } return; }
  const menschen = [...partie.sp.values()].filter(p => !p.bot).length, status = partie.phase === 'lobby' ? 'lobby' : 'spiel', stand = menschen + status;
  const jetzt = performance.now(); // nicht S.zeit: die steht still, wenn der Tab im Hintergrund ist
  if (!sofort && stand === meldeStand && jetzt - (netz.meldeT || -1e9) < 14000) return;
  meldeStand = stand; netz.meldeT = jetzt;
  rpc('st_lobby_melden', { p_code: netz.code, p_geheim: netz.geheim, p_name: spielerName, p_spieler: menschen, p_status: status, p_version: VERSION, p_plaetze: partie && partie.opt ? partie.opt.pl : 8 }).then(() => { netz.gemeldet = true; netz.meldeFehler = false; }).catch(() => { netz.meldeFehler = true; });
}
addEventListener('pagehide', () => { if (netz.gemeldet) rpc('st_lobby_weg', { p_code: netz.code, p_geheim: netz.geheim }, true).catch(() => { }); });
let serverTakt = null;
async function serverNeu() {
  txt($('vTitel'), W('Server-Browser', 'Server browser')); txt($('vNeu'), W('Aktualisieren', 'Refresh')); txt($('vEigen'), W('Eigene Lobby öffnen', 'Open my own lobby'));
  try {
    const l = await rpc('st_lobbys_liste');
    txt($('vText'), l.length ? W('Offene Lobbys. Die Liste aktualisiert sich von selbst.', 'Open lobbies. The list refreshes by itself.') : W('Gerade ist keine Lobby offen. Öffne selbst eine, dann erscheint sie hier bei den anderen.', 'No lobby is open right now. Open one yourself and it shows up here for the others.'));
    const html = l.map(x => { const voll = x.spieler >= x.plaetze, alt = x.version !== VERSION; return `<li><span>${esc(x.name)}<small>${zahl(x.spieler, 0, 0, 99)}/${zahl(x.plaetze, 0, 0, 99)} ${W('Spieler', 'players')} · ${x.status === 'lobby' ? W('wartet in der Lobby', 'waiting in lobby') : W('Einsatz läuft, du schaust erst zu', 'match running, you spectate first')}${alt ? ' · ' + W('andere Version, bitte Seite neu laden', 'different version, please reload') : ''}</small></span><button data-c="${esc(x.code)}" ${voll || alt ? 'disabled' : ''}>${voll ? W('Voll', 'Full') : W('Beitreten', 'Join')}</button></li>`; }).join('');
    if ($('vListe')._h !== html) { $('vListe')._h = html; $('vListe').innerHTML = html; }
  } catch (e) { txt($('vText'), W('Die Lobby-Liste ist hier nicht erreichbar. Auf der GitHub-Seite des Spiels funktioniert sie.', 'The lobby list cannot be reached here. It works on the game\'s GitHub page.')); $('vListe').innerHTML = ''; $('vListe')._h = ''; }
}
function serverAuf() { schirm('server'); serverNeu(); clearInterval(serverTakt); serverTakt = setInterval(() => { if (S.schirm === 'server') serverNeu(); else clearInterval(serverTakt); }, 4000); }
function starte(code) {
  ton.an(); spielerName = ($('name').value.trim() || W('Spieler', 'Player')).slice(0, 22); speicher.set('st_name', spielerName); $('spielen').disabled = true;
  if (code) { schirm('menue'); clientStart(code); } else hostStart();
}

// ---------------------------------------------------------------- Empfang
function empfang(m) { netz.letzt = performance.now();
  if (!m) return;
  const sn = istSniper();
  if (typeof m.t === 'string' && m.t.startsWith('op')) { opui.nachricht(m); return; }
  switch (m.t) {
    case 'bild': neuesBild(m); break;
    case 'verlauf': S.verlauf = istHost ? m.d : verlauf.sauber(m.d); if (S.schirm === 'ende') endeNeu(); break;
    case 'spuren': G.setzeSpuren(Array.isArray(m.l) ? m.l.slice(-1500).filter(s => Array.isArray(s) && isFinite(s[0]) && isFinite(s[1])) : []); break;
    case 'mineOk': if (!opLauf()) { profil.minen = Math.max(0, (profil.minen || 0) - 1); sichere(); } ton.klick(); break;
    case 'mineNein': ton.piep(240, .12); break;
    case 'mineWeg': ton.piep(520, .05); break;
    case 'vollNein': ton.piep(240, .12); hinweis(m.k === 'gebiet' ? W('Beide Gebiete sind gesetzt. Tipp in ein Gebiet, um es aufzuheben – dann neu setzen.', 'Both areas are set. Tap inside one to remove it, then place it again.') : W('Alle Minen liegen. Tipp auf eine Mine, um sie aufzunehmen – dann neu legen.', 'All mines are placed. Tap a mine to pick it up, then place it again.'), 3.5); break;
    case 'mineBumm': { G.trefferEffekt([m.x, hoehe(m.x, m.z) + .3, m.z]); ton.einschlag(0); ton.schuss(0, .6); const f = figuren.get(m.id); if (f) f.totT = S.zeit; if (m.id === ich) { fx('tod'); banner(W('MINE', 'MINE'), W('Du bist raus', 'You are out')); } else if (sn) { fx('treffer'); banner(W('MINE', 'MINE'), nameVon(m.id) + ' · +3'); } else hinweis(nameVon(m.id) + W(' ist auf eine Mine gekrochen.', ' crawled onto a mine.'), 3.5); break; }
    case 'lichtOk': ton.klick(); hinweis(W('Scheinwerfer gesetzt.', 'Spotlight placed.'), 2); break;
    case 'gebietNein': hinweis(W('Das zweite Gebiet muss neben dem ersten liegen, nicht darauf. Tipp an eine andere Stelle.', 'The second area must not sit on top of the first. Tap somewhere else.'), 3); break;
    case 'spPing': if (opG && opG.marke) opG.marke(+m.x || 0, +m.z || 0, '#ffd45a', Z && Z.sx && Z.sx.auto ? 15 : 20, Z && Z.sx && Z.sx.auto ? 1 : 2); ton.piep(1200, .06); hinweis(Z && Z.sx && Z.sx.zp && Z.sx.auto ? W('FUNK-SPOTTER: Offizier zuletzt an der gelben Säule gesehen (Ziel ', 'RADIO SPOTTER: officer last seen at the yellow beam (target ') + (m.nr | 0) + ')' : W('ZIEL ', 'TARGET ') + (m.nr | 0) + W(' markiert', ' marked'), 4); break;
    case 'zpAlarm': ton.piep(520, .5); hinweis(W('ALARM AUF DEM PLATZ! Der Offizier rennt in Deckung – jetzt oder nie.', 'ALARM ON THE FIELD! The officer runs for cover – now or never.'), 6); break;
    case 'gesehen': ton.alarm(); fx('treffer'); hinweis(W('AUFGEDECKT! Du hast dich im Blick des Snipers bewegt. Still liegen!', 'SPOTTED! You moved while the sniper was looking your way. Hold still!'), 4); break;
    case 'knapp': hinweis(W('KNAPP DANEBEN · +5 Punkte', 'CLOSE CALL · +5 points'), 3); ton.piep(1200, .06); break;
    case 'zoneTot': { const f = figuren.get(m.id); if (f) f.totT = S.zeit; if (m.id === ich) { fx('tod'); banner(W('ZONE GESPERRT', 'ZONE LOCKED'), W('Du warst nach Ablauf der Zeit noch in der gesperrten Zone', 'You were still inside the locked zone when the timer ran out')); } break; }
    case 'stein': knopfKey = ''; ton.klick(); hinweis(W('Neue Zone erreicht: Du hast einen Stein zum Ablenken bekommen (G).', 'New zone reached: you got a stone for a distraction (G).'), 4); break;
    case 'wurf': knopfKey = ''; steinFlug(m); if (m.id === ich) hinweis(W('Stein geworfen. Der Sniper hört dort ein Knacken.', 'Stone thrown. The sniper hears a crack over there.'), 2.5); break;
    case 'rolle': { const f = figuren.get(m.id); if (f) { f.rollT = S.zeit; f.rollD = m.d; } if (m.id === ich) { S.x = m.x; S.z = m.z; ton.raschel(.9); } break; }
    case 'laerm': S.laerm.push({ w: m.w, s: m.s, t: S.zeit, r: m.r }); if (Z && Z.phase === 'sniper') schallZeigen([S.laerm[S.laerm.length - 1]]); if (m.s === 2) ton.knack(1); else ton.raschel(1); break;
    case 'knack': if (m.s === 2) { ton.knack(.7); hinweis(W('Ein Ast knackt! Der Sniper hört die Richtung.', 'A branch snaps! The sniper hears the direction.'), 2.2); } else ton.raschel(.6); break;
    case 'gebiet': if (m.weg) { if (!sn) G.setzeSektor(m.w == null ? null : zahl(m.w, 0, -7, 7), false, m.w2 == null ? null : zahl(m.w2, 0, -7, 7), m.w3 == null ? null : zahl(m.w3, 0, -7, 7), m.w4 == null ? null : zahl(m.w4, 0, -7, 7)); else ton.piep(520, .05); break; }
      if (!sn) { G.setzeSektor(m.w, false, m.w2, m.w3 == null ? null : zahl(m.w3, 0, -7, 7), m.w4 == null ? null : zahl(m.w4, 0, -7, 7)); ton.alarm(); hinweis(W('Überwachtes Gebiet! Wer am Ende noch drin ist, wird aufgeklärt.', 'Watched area! Anyone still inside at the end gets exposed.'), 4); } break;
    case 'aufgeklaert': ton.alarm(); hinweis(W('AUFGEKLÄRT! Steh auf und sprinte aus dem Gebiet!', 'EXPOSED! Get up and sprint out of the area!'), 5); break;
    case 'entkommen': S.h = 0; hinweis(W('Entkommen. Du liegst wieder still.', 'Escaped. You are lying still again.'), 2.5); break;
    case 'warnung': S.warn = true; ton.alarm(); hinweis(sn ? W('WARNUNG: Ein Schleicher ist in der letzten Zone!', 'WARNING: a sneaker is in the last zone!') : nameVon(m.id) + W(' ist in der letzten Zone. Der Sniper hat gleich nur 10 Sekunden.', ' is in the last zone. The sniper will only get 10 seconds.'), 4); break;
    case 'schuss': {
      if (G.geschoss && Array.isArray(m.p) && m.p.length === 3 && m.p.every(v => typeof v === 'number' && isFinite(v))) { const a = G.schuetzenAuge(), p = m.p.slice(); G.geschoss([a[0], a[1] - .12, a[2]], p, () => G.schussEffekt(p)); } else G.schussEffekt(m.p); G.rueckstoss(); if (sn) fx('schuss');
      { const sturm = S.wetter === 'regen' || S.wetter === 'gewitter' || S.wetter === 'schneesturm' || S.wetter === 'sturm', tiere = S.tagZeit !== 'nacht' && !sturm ? G.vogelSchreck(m.p) : 0; vogelStill = 22 + Math.random() * 8; if (tiere) ton.flattern(sn ? .1 : .5, Math.min(1, tiere / 14)); } // Vögel fliegen auf, danach ist es eine Weile still
      if (!sn && !m.treffer && Math.hypot(m.p[0] - S.x, m.p[2] - S.z) < 4.5 && meinSp() && meinSp().l) { fx('knapp'); hinweis(W('KNAPP DANEBEN! Der Sniper ahnt, wo du liegst.', 'CLOSE MISS! The sniper suspects where you are.'), 3); }
      const d = sn ? 0 : Math.hypot(S.x, S.z), nah = sn ? 1 : klemme(1 - d / 120, .35, 1);
      { const wk = (Z.sp.find(q => q.id === Z.sniper) || {}).wk || { w: 'l118a1', m: 'std' }; ton.schuss(sn ? 0 : d / 340, nah, wk.w, wk.m === 'daempfer'); }
      if (!sn && Math.hypot(m.p[0] - S.x, m.p[2] - S.z) < 12) ton.einschlag(d / 340 * .6);
      if (m.treffer) { G.trefferEffekt(m.p); ton.treffer(); const f = figuren.get(m.treffer); if (f && !m.wund) f.totT = S.zeit; if (sn) { const v = $('visier'); v.classList.remove('treffer'); void v.offsetWidth; v.classList.add('treffer'); } }
      if (m.treffer && m.zp && (sn || istSpotter())) { fx('treffer'); banner(m.zp === 2 ? W('ZIELPERSON AUSGESCHALTET', 'TARGET DOWN') : W('FALSCHES ZIEL', 'WRONG TARGET'), m.zp === 2 ? W('Auftrag erfüllt', 'Mission accomplished') : W('Das war ein Wachsoldat. Der Platz ist alarmiert!', 'That was a guard. The field is alerted!')); }
      else if (m.treffer && sn) { fx('treffer'); banner(m.kopf ? W('KOPFSCHUSS +5', 'HEADSHOT +5') : W('TREFFER', 'HIT'), nameVon(m.treffer)); }
      if (m.treffer === ich) { fx('tod'); banner(W('GETROFFEN', 'YOU ARE HIT'), m.wund ? W('Verwundet: Ein Kamerad muss dich versorgen', 'Wounded: a comrade has to patch you up') : opLauf() ? W('Du kommst mit der nächsten Welle wieder', 'You return with the next wave') : W('Du bist raus', 'You are out')); }
      if (m.treffer === ich) hinweis(W('Du wurdest getroffen!', 'You were hit!'), 4);
      else if (m.treffer) hinweis(sn ? W('TREFFER! ', 'HIT! ') + nameVon(m.treffer) + (m.wund ? W(' ist verwundet. +5 Punkte', ' is wounded. +5 points') : W(' ist raus. +5 Punkte', ' is out. +5 points')) : nameVon(m.treffer) + W(' wurde getroffen.', ' was hit.'), 3.5);
      else hinweis(sn ? W('Daneben.', 'Missed.') : W('Daneben! Noch ', 'Missed! ') + m.rest + W(' Schuss.', ' shots left.'), 2);
      break;
    }
  }
}
const PHASEN = ['lobby', 'spawn', 'bewegen', 'sniper', 'ende'], WETTER_OK = ['klar', 'nebel', 'regen', 'gewitter', 'schneefall', 'schneesturm', 'sturm'];
function pruefeBild(b) { // der Host ist ein fremder Rechner: nichts aus seinem Bild landet ungeprüft in der Seite
  if (!b || typeof b !== 'object' || !Array.isArray(b.sp) || b.sp.length > 26 || !PHASEN.includes(b.phase)) return false;
  b.sd = Math.round(zahl(b.sd, 7, 1, 99999)); b.ka = KARTEN.includes(b.ka) ? b.ka : 'wald'; b.ri = Math.round(zahl(b.ri, 3, 3, 6)); b.we = WETTER_OK.includes(b.we) ? b.we : 'klar'; b.tz = ['tag', 'daemmerung', 'nacht'].includes(b.tz) ? b.tz : 'tag';
  b.fern = Array.isArray(b.fern) && b.fern.length === 3 && b.fern.every(v => typeof v === 'number' && isFinite(v) && Math.abs(v) < 3000) ? b.fern.slice() : null; b.runde = zahl(b.runde, 0, 0, 999); b.zeit = zahl(b.zeit, 0, 0, 9999); b.schuesse = zahl(b.schuesse, 0, 0, 100); b.mo = b.mo === 2 ? 2 : b.mo ? 1 : 0; b.op = b.mo ? sauberOp(b.op, sauberOp2) : null; if (!b.op) b.mo = 0; b.sx = b.mo === 2 ? sauberSx(b.sx) : null; b.sniper = b.sniper == null ? null : String(b.sniper).slice(0, 64); b.erster = b.erster == null ? null : String(b.erster).slice(0, 64); b.nr = zahl(b.nr); b.bw = zahl(b.bw, 0, -7, 7); b.bn = zahl(b.bn, -.25, -1.4, .5); b.bf = zahl(b.bf, .45, .01, 1); b.ww = String(b.ww || 'zufall').slice(0, 14); b.wz = String(b.wz || 'zufall').slice(0, 12);
  b.ende = b.ende && typeof b.ende === 'object' ? { sieger: b.ende.sieger === 'sniper' ? 'sniper' : 'schleicher', grund: String(b.ende.grund || '').slice(0, 12) } : null;
  { const o = b.opt && typeof b.opt === 'object' ? b.opt : {}; b.opt = { ts: zahl(o.ts, 20, 10, 60), tm: zahl(o.tm, 20, 12, 60), tn: zahl(o.tn, 45, 20, 120), li: zahl(o.li, 2, 0, 5), ge: zahl(o.ge, 2, 0, 4), mi: zahl(o.mi, 6, 0, 12), pl: zahl(o.pl, 12, 2, 24), mo: o.mo ? 1 : 0, to: zahl(o.to, 15, 4, 30) }; }
  for (const k of ['sek', 'sek2', 'sek3', 'sek4']) b[k] = b[k] == null ? null : zahl(b[k], 0, -7, 7); for (const k of ['sr', 'st', 'sz', 'sn2']) b[k] = zahl(b[k], 0, 0, 999);
  b.to = Array.isArray(b.to) ? [zahl(b.to[0], 0, -1, 1), zahl(b.to[1], 0, -1, 1)] : [0, 0]; b.rh = Array.isArray(b.rh) ? [zahl(b.rh[0]), zahl(b.rh[1]), zahl(b.rh[2]), zahl(b.rh[3], 0, 0, 2)] : null;
  b.na = zahl(b.na, 0, 0, 1);
  b.li = Array.isArray(b.li) ? b.li.slice(0, 5).filter(Array.isArray).map(m => [zahl(m[0]), zahl(m[1]), m[2] ? 1 : 0]) : []; b.lf = b.lf ? 1 : 0;
  b.mi = Array.isArray(b.mi) ? b.mi.slice(0, 12).filter(Array.isArray).map(m => [zahl(m[0]), zahl(m[1])]) : [];
  for (const p of b.sp) { if (!p || typeof p !== 'object') return false; p.id = String(p.id).slice(0, 64); p.n = sauberName(p.n);
    for (const k of ['p', 'pr', 'lo', 'zs', 'st']) p[k] = Math.round(zahl(p[k], 0, 0, 99999)); p.tr = Math.round(zahl(p.tr, -1, -1, 2)); p.wu = Math.round(zahl(p.wu, 0, 0, 99)); p.ra = Math.round(zahl(p.ra, 0, 0, 9)); p.hi = zahl(p.hi, 0, 0, 1); p.pi = Math.round(zahl(p.pi, 0, 0, 99)); p.at = zahl(p.at, -1, -1, 1); for (const k of ['x', 'z', 'r']) if (p[k] != null) p[k] = zahl(p[k]); p.h = p.h === 2 ? 2 : p.h === 1 ? 1 : 0;
    p.k = p.k ? saubererLook(p.k) : null; p.wk = saubereWaffe(p.wk); p.vk = KARTEN.includes(p.vk) ? p.vk : ''; }
  return true;
}
function neuesBild(b) {
  if (!istHost && !pruefeBild(b)) return;
  if (b.opt) { K.T_SPAWN = b.opt.ts; K.T_MOVE = b.opt.tm; K.T_SNIPE = b.opt.tn; }
  if (b.ka && (b.ka !== aktKarte || (b.ri || 3) !== aktRinge || (b.sd || 7) !== aktSeed)) baueNeu(b.ka, b.ri || 3, b.sd || 7);
  { const tz = b.phase === 'lobby' ? (['tag', 'daemmerung', 'nacht'].includes(b.wz) ? b.wz : 'tag') : b.tz || 'tag'; if (tz !== S.tagZeit) { S.tagZeit = tz; G.setzeTageszeit(tz); if (tz !== 'tag') hinweis(tz === 'nacht' ? W('Nachteinsatz', 'Night mission') : W('Dämmerung', 'Dusk'), 3); } }
  { const lw = { nebel: 'nebel', niederschlag: b.ka === 'winter' ? 'schneefall' : 'regen', unwetter: b.ka === 'winter' ? 'schneesturm' : b.ka === 'steppe' ? 'sturm' : 'gewitter' }[b.ww] || 'klar', w = b.phase === 'lobby' ? lw : b.we || 'klar'; if (w !== S.wetter) { S.regenV = { regen: .1, gewitter: .16 }[w] || 0; ton.regen(S.regenV); S.wetter = w; G.setzeWetter(w, () => ton.donner(1)); S.windV = { klar: .05, nebel: .03, regen: .12, gewitter: .2, schneefall: .07, schneesturm: .26, sturm: .28 }[w] || .05; ton.wind(S.windV); if (w !== 'klar' && b.phase !== 'lobby') hinweis(W('Wetter: ', 'Weather: ') + ({ nebel: W('dichter Nebel', 'thick fog'), regen: W('Regen', 'rain'), gewitter: W('Gewitter', 'thunderstorm'), schneefall: W('Schneefall', 'snowfall'), schneesturm: W('Schneesturm', 'blizzard'), sturm: W('Sandsturm', 'dust storm') }[w] || w), 4); } }
  const alt = Z; Z = b;
  if (!alt || alt.phase !== b.phase || alt.nr !== b.nr || alt.runde !== b.runde) phaseWechsel(alt ? alt.phase : null);
  const da = new Set(), sn = b.sniper === ich;
  b.sp.forEach((p, i) => {
    if (p.id === b.sniper || p.zu) return;
    da.add(p.id);
    let f = figuren.get(p.id); const lk = JSON.stringify(p.k || null);
    if (f && f.lk !== lk) { G.szene.remove(f.fig.grp); f.fig.grp.traverse(x => { if (x.skeleton) x.skeleton.dispose(); }); f.fig.weg(); f.fig = neueFigur(i * 17 + p.n.length, p.k); f.lk = lk; G.szene.add(f.fig.grp); }
    if (!f) {
      const farbe = SPIELERFARBEN[i % SPIELERFARBEN.length]; 
      f = { fig: neueFigur(i * 17 + p.n.length, p.k), lk, tag: schild(p.n, farbe), saeule: leuchtSaeule(farbe), farbe, x: 0, z: 0, rot: 0, h: 0, neu: true };
      G.szene.add(f.fig.grp, f.tag, f.saeule); figuren.set(p.id, f);
    }
    f.da = p.x != null; f.lebt = !!p.l; f.auf = !!p.a; f.ge = !!p.ge;
    if (f.da) { f.tx = p.x; f.tz = p.z; f.trot = p.r; f.h = p.h; f.th = p.h; if (f.neu || b.phase === 'spawn') { f.x = p.x; f.z = p.z; f.rot = p.r; f.neu = false; } }
    if (!p.l && f.totT == null) f.totT = -99;
    if (p.l) { f.totT = null; if (b.mo && f.marker) f.marker = null; }
    f.fig.setzeTot(!p.l || p.wu > 0); f.luft = p.lu || 0; f.fig.umrandung((!!p.a && !!p.l && (sn || p.id === ich)) || (!p.l && S.zeit - f.totT < 2.6));
  });
  for (const [id, f] of figuren) if (!da.has(id)) { figurWeg(f); figuren.delete(id); }
  const me = meinSp();
  if (me && me.x != null && (b.phase === 'bewegen' || (b.phase === 'sniper' && (me.a || b.mo))) && Math.hypot(me.x - S.x, me.z - S.z) > 2.5) { S.x = me.x; S.z = me.z; }
  if (me && b.phase === 'sniper' && !me.a && !b.mo) S.h = 0;
  if (b.phase === 'lobby') lobbyNeu();
}
function phaseWechsel(alt) {
  const p = Z.phase, me = meinSp();
  knopfKey = '';
  if (p === 'lobby') { if (S.schirm !== 'laden') schirm('lobby'); else S.zurueck = 'lobby'; G.setzeSektor(null); G.setzeSpuren([]); return; }
  schuetzeAngleichen();
  if (p === 'ende') { const e = Z.ende || {}; if (alt && alt !== 'lobby' && (e.grund === 'erreicht' || e.grund === 'alle') && schuetzenModell) { let ok = true; try { filmStart(e.grund === 'erreicht' ? 'schleicher' : 'sniper'); } catch (err) { ok = false; console.warn('Film', err); try { filmEnde(); } catch (e2) { } film = null; } setTimeout(() => { if (Z && Z.phase === 'ende') { schirm('ende'); endeNeu(); } }, ok ? 6900 : 50); } else { schirm('ende'); endeNeu(); } return; }
  schirm('spiel');
  if (p === 'spawn') { S.verlauf = null; S.verlaufDa = null; verlauf.stopp(); if (document.pointerLockElement) document.exitPointerLock(); S.fInit = false; G.raeumeMarker(); for (const f of figuren.values()) { f.marker = null; f.totT = null; } G.setzeSektor(null); G.setzeSpuren([]); S.laerm = []; S.warn = false; S.schnell = false; ton.start(); }
  if (p === 'bewegen') {
    G.setzeSektor(null); G.setzeSpuren([]); S.fertig = false; S.laerm = []; S.h = 0; ton.start(); if (!istSniper()) fangeMaus();
    if (me && me.x != null) { S.x = me.x; S.z = me.z; S.rot = me.r; if (Z.runde === 1) { S.yaw = Math.atan2(-S.x, -S.z); S.pitch = -.22; } }
  }
  if (p === 'sniper') {
    if (istSniper()) { schallZeigen(); S.zoom = 0; S.geladen = true; S.ladeT = null; }
    fangeMaus();
    ton.gong(); S.zoom = 0; if (Z.fern) { S.yaw = Math.atan2(-Z.fern[0], -Z.fern[2]); S.pitch = -Math.atan2(Z.fern[1], Math.hypot(Z.fern[0], Z.fern[2])); hinweis(W('AUFTRAG: Auf dem Flugplatz, rund ', 'MISSION: on the airfield, about ') + Math.round(Math.hypot(Z.fern[0], Z.fern[2])) + W(' m entfernt, läuft ein Offizier mit ROTEM BARETT. Schaltet ihn aus. Nach dem ersten Schuss rennt er in Deckung – ' + (Z.schuesse || 5) + ' Schuss.', ' m away, walks an officer with a RED BERET. Take him out. After the first shot he runs for cover – ' + (Z.schuesse || 5) + ' rounds.'), 12); } if (istSniper() && Z.sek != null) G.setzeSektor(Z.sek, false, Z.sek2, Z.sek3, Z.sek4);
    if (istSniper() && Z.runde === 1 && !Z.fern) { S.yaw = 0; S.pitch = -.2; }
    if (opLauf() && !istSniper() && me && me.x != null) { S.x = me.x; S.z = me.z; S.rot = me.r; S.yaw = Math.atan2(-S.x, -S.z); S.pitch = -.22; S.h = 0; hinweis(W('EINSATZ BEGINNT: Erledigt die Aufgaben eures Trupps, dann ist der Turm offen.', 'MISSION START: do your squad\'s tasks, then the tower opens.'), 5); }
    if (opLauf() && istSniper()) hinweis(W('EINSATZ BEGINNT: Halte den Turm, bis die Zeit um ist.', 'MISSION START: hold the tower until time runs out.'), 5);
    if (Z.fin) hinweis(istSniper() ? W('FINALE: Du hast nur 10 Sekunden!', 'FINAL: you only have 10 seconds!') : W('FINALE: 10 Sekunden überleben!', 'FINAL: survive 10 seconds!'), 4);
  }
}

// ---------------------------------------------------------------- Oberfläche
function schirm(n) {
  S.schirm = n;
  for (const id of ['menue', 'lobby', 'ende', 'laden', 'server']) zeig($(id), n === id);
  zeig($('hud'), n === 'spiel'); zeig($('sprache'), false); zeig($('scharf'), false); zeig($('perfKn'), false); zeig($('neuKn'), n === 'menue'); zeig($('einstKn'), n === 'menue'); if (n !== 'menue') einstBox.hidden = true; if (n !== 'menue') zeig($('neuBox'), false); zeig($('ausr'), n === 'menue' || n === 'lobby'); zeig($('ausrMenu'), false);
  if (n !== 'spiel') { zeig($('blind'), false); G.setzeFlare(0, 1); if (document.pointerLockElement) document.exitPointerLock(); }
  if (n === 'menue') { txt($('mPunkte'), W('Deine Punkte: ', 'Your points: ') + profil.punkte); $('mRang').innerHTML = rangHtml(0); }
}
const handyHud = () => TOUCH && !document.body.classList.contains('tablet');
function hinweis(s, sek = 2.5) { S.hinweisT = sek; txt($('hinweis'), s); zeig($('hinweis'), true); }
function texte() {
  document.documentElement.lang = sprache; txt($('sprache'), sprache === 'de' ? 'EN' : 'DE'); txt($('neuKn'), W('Was ist neu', "What's new")); txt($('einstKn'), '⚙ ' + W('Einstellungen', 'Settings')); txt($('perfKn'), W('Leistung: ', 'Perf: ') + (PERF.an ? W('an', 'on') : W('aus', 'off'))); $('perfKn').classList.toggle('an', PERF.an); $('neuKn').classList.toggle('frisch', speicher.get('st_neu') !== NEUES[0][0]); { const an = scharfAn(); txt($('scharf'), W('Texturen: ', 'Textures: ') + (an ? W('scharf', 'sharp') : W('sparsam', 'light'))); $('scharf').title = W('Scharfe Texturen brauchen mehr Speicher. Gilt ab der nächsten geladenen Karte.', 'Sharp textures need more memory. Applies from the next map load.'); }
  txt($('mUnter'), W('Ein Schütze im Turm. Alle anderen kriechen im Ghillie-Suit durch den Wald. Wer gesehen wird, ist raus.', 'One shooter in the tower. Everyone else crawls through the forest in a ghillie suit. Get spotted and you are out.'));
  $('name').placeholder = W('Dein Name', 'Your name'); $('code').placeholder = W('Koordinaten der Lobby (nur zum Beitreten)', 'Lobby grid (only to join)');
  txt($('spielen'), $('code').value.trim() ? W('Beitreten', 'Join') : W('Spielen', 'Play'));
  txt($('mServer'), W('Server-Browser', 'Server browser'));
  for (const id of ['mSpind', 'lSpind']) txt($(id), W('Spind', 'Locker'));
  for (const id of ['mWaffe', 'lWaffe']) txt($(id), W('Waffentisch', 'Weapon table'));
  txt($('mPunkte'), W('Deine Punkte: ', 'Your points: ') + profil.punkte); $('mRang').innerHTML = rangHtml(0);
  $('mTasten').innerHTML = TOUCH ? W('<b>Schleicher:</b> links Daumen kriechen, rechts umsehen, zwei Finger zoomen<br><b>Sniper:</b> wischen zum Umsehen, dann ZOOM und FEUER<br><b>Minikarte:</b> antippen zum Vergrößern', '<b>Sneaker:</b> left thumb crawls, right side looks, two fingers zoom<br><b>Sniper:</b> swipe to look, then ZOOM and FIRE<br><b>Minimap:</b> tap to enlarge') : W(
    '<b>Schleicher:</b> WASD kriechen · Maus umsehen · <b>Shift</b> schneller kriechen (lauter, hinterlässt eine Spur) · <b>Enter</b> fertig<br><b>Sniper:</b> Maus zielen · Linksklick schießen · Mausrad oder <b>Q</b> zoomen<br><b>Controller:</b> Sticks, RB schneller, RT schießen, LT zoomen, Start fertig',
    '<b>Sneaker:</b> WASD crawl · mouse look · <b>Shift</b> crawl faster (louder, leaves a trail) · <b>Enter</b> ready<br><b>Sniper:</b> mouse aim · left click fire · wheel or <b>Q</b> zoom<br><b>Controller:</b> sticks, RB faster, RT fire, LT zoom, Start ready');
  txt($('lKopie'), W('⧉ Link', '⧉ Link')); txt($('ausr'), W('Ausrüstung', 'Gear')); txt($('vBeitritt'), W('Beitreten', 'Join')); $('vCode').placeholder = W('Koordinaten eingeben, z. B. 32U NB 48 21', 'Enter grid, e.g. 32U NB 48 21'); txt($('lStart'), W('Einsatz starten', 'Start mission'));
  txt($('eWeiter'), W('Nächster Einsatz', 'Next mission')); txt($('sZurueck'), W('Fertig', 'Done'));
  knopfKey = ''; if (Z && Z.phase === 'lobby') lobbyNeu(); if (Z && Z.phase === 'ende') endeNeu(); if (S.schirm === 'laden') ladenNeu();
}
const einladung = () => location.origin + location.pathname + '?r=' + netz.code + (BC ? '&bc=1' : '');
function lobbyNeu() {
  if (!Z) return;
  { if (S.dtgCode !== netz.code) { S.dtgCode = netz.code; const d = new Date(), zz = n => String(n).padStart(2, '0'); S.dtgT = [zz(d.getUTCDate()) + zz(d.getUTCHours()) + zz(d.getUTCMinutes()) + 'Z', d.getUTCMonth(), zz(d.getUTCFullYear() % 100)]; } // Datum-Zeit-Gruppe wie im Funkverkehr: Tag, Uhrzeit (Zulu), Monat, Jahr
    const mon = W('JAN FEB MRZ APR MAI JUN JUL AUG SEP OKT NOV DEZ', 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC').split(' '); txt($('lTitel'), W('Bereitstellung', 'Staging') + ' · ' + S.dtgT[0] + ' ' + mon[S.dtgT[1]] + ' ' + S.dtgT[2]); $('lTitel').title = W('Datum-Zeit-Gruppe: Tag, Uhrzeit in Weltzeit (Zulu), Monat, Jahr – der Zeitpunkt, an dem diese Lobby eröffnet wurde.', 'Date-time group: day, time in UTC (Zulu), month, year – when this lobby was opened.'); txt($('lStd'), W('↺ Standard', '↺ Defaults')); zeig($('lStd'), istHost); }
  txt($('lText'), istHost ? (netz.fehler ? W('Online-Lobby nicht erreichbar. Du kannst trotzdem gegen Bots spielen.', 'Online lobby unavailable. You can still play against bots.') : netz.online ? W('Schick Koordinaten oder Link an deine Mitspieler. Wer Sniper sein will, meldet sich rechts unter „Deine Rolle“.', 'Send the link to your friends. The sniper is drawn at random.') : W('Lobby wird geöffnet …', 'Opening lobby …')) : W('Der Host startet die Partie. Wer Sniper sein will, meldet sich rechts unter „Deine Rolle“.', 'The host starts the match. The sniper is drawn at random.'));
  txt($('lLink'), einladung()); zeig($('lLink'), istHost && netz.online); txt($('lCode'), codeText(netz.code)); txt($('lCodeText'), W('KOORDINATEN', 'GRID')); if (!$('lCodeKopie')._s || /^⧉/.test($('lCodeKopie')._s)) txt($('lCodeKopie'), W('⧉ Koord.', '⧉ Grid')); zeig($('lCodeZeile'), netz.online && !!netz.code); zeig($('lKopie'), istHost && netz.online);
  const html = Array.from({ length: optJetzt().pl }, (_, i) => { const p = Z.sp[i]; return p ? `<li class="${p.id === ich ? 'ich' : ''}${p.b ? ' bot' : ''}"><i>${String(i + 1).padStart(2, '0')}</i><span>${esc(p.n)}</span><small>${p.ws && !p.b ? `<b class="sw">◎ SNIPER</b>` : p.wp && !p.b && optJetzt().mo === 2 ? `<b class="sw sp">◎ SPOTTER</b>` : p.wz && !p.b ? `<b class="sw zu">${W('SCHAUT ZU', 'SPECTATOR')}</b>` : ''}${p.b ? 'BOT' : p.id === ich ? W('DU', 'YOU') : W('SPIELER', 'PLAYER')} · ${p.p}</small></li>` : `<li class="leer"><i>${String(i + 1).padStart(2, '0')}</i><span>${W('frei', 'open')}</span><small>—</small></li>`; }).join(''); // immer zwölf Plätze: die Karte ändert ihre Größe nicht, wenn jemand dazukommt
  if ($('lListe')._h !== html) { $('lListe')._h = html; $('lListe').innerHTML = html; }
  { const namen = KARTEN_NAMEN(), ich2 = Z.sp.find(p => p.id === ich), html2 = KARTEN.map(k => `<button data-k="${k}" class="zweit ${ich2 && ich2.vk === k ? 'an' : ''}">${namen[k]}<small>${Z.sp.filter(p => p.vk === k).length} ${W('Stimmen', 'votes')}${(Z.ka || 'wald') === k ? ' · ✓' : ''}</small></button>`).join(''); if ($('lKarten')._h !== html2) { $('lKarten')._h = html2; $('lKarten').innerHTML = html2; } txt($('lKartenText'), W('Karte: Jeder stimmt ab, bei Gleichstand entscheidet der Zufall. ✓ = aktuell vorn.', 'Map: everyone votes, a tie is decided at random. ✓ = currently leading.')); const ks = $('lKarteS'), ko = `<option value="">${W('Abstimmen …', 'Vote …')}</option>` + KARTEN.map(k => `<option value="${k}">${namen[k]} (${Z.sp.filter(p => p.vk === k).length})${(Z.ka || 'wald') === k ? ' ✓' : ''}</option>`).join(''); if (document.activeElement !== ks) { if (ks._h !== ko) { ks._h = ko; ks.innerHTML = ko; } ks.value = ich2 && ich2.vk ? ich2.vk : ''; } txt($('lKarteL'), W('Karte', 'Map')); txt($('lWetterL'), W('Wetter', 'Weather')); txt($('lZeitL'), W('Uhrzeit', 'Time')); }
  zeig($('lHost'), istHost); istHostAkt = istHost;
  { const wn = { zufall: W('Zufall', 'Random'), klar: W('Klar', 'Clear'), nebel: W('Nebel', 'Fog'), niederschlag: W('Regen / Schnee', 'Rain / snow'), unwetter: W('Unwetter', 'Storm') }, zn = { zufall: W('Zufall', 'Random'), tag: W('Tag', 'Day'), daemmerung: W('Dämmerung', 'Dusk'), nacht: W('Nacht', 'Night') };
    txt($('lWetter'), W('Wetter: ', 'Weather: ') + (wn[Z.ww] || wn.zufall)); txt($('lZeit'), W('Uhrzeit: ', 'Time: ') + (zn[Z.wz] || zn.zufall)); $('lWetter').disabled = $('lZeit').disabled = !istHost; for (const [id, namen2, wert] of [['lWetterS', wn, Z.ww || 'zufall'], ['lZeitS', zn, Z.wz || 'zufall']]) { const e = $(id), o2 = Object.keys(namen2).map(k => `<option value="${k}">${namen2[k]}</option>`).join(''); if (document.activeElement !== e) { if (e._h !== o2) { e._h = o2; e.innerHTML = o2; } e.value = wert; } e.disabled = !istHost; } }
  zeig($('lWarte'), !istHost); txt($('lWarte'), W('Warte auf den Host …', 'Waiting for the host …'));
  zeig($('lOeff'), istHost && netz.online && !BC); txt($('lOeff'), netz.oeffentlich ? W('Öffentlich: an', 'Public: on') : W('Öffentlich: aus', 'Public: off')); $('lOeff').classList.toggle('an', netz.oeffentlich);
  const me = Z.sp.find(p => p.id === ich), will = !!(me && me.ws), allein = Z.sp.filter(p => !p.b).length === 1, lose = me ? me.lo || 0 : 0;
  { const wz = !!(me && me.wz); txt($('lZuschauer'), wz ? W('Nur zuschauen: AN', 'Spectate only: ON') : W('Nur zuschauen: AUS', 'Spectate only: OFF')); $('lZuschauer').classList.toggle('an', wz); }
  { const koop = optJetzt().mo === 2, wsp = !!(me && me.wp); zeig($('lSpotter'), koop); zeig($('lMine'), !koop); txt($('lSpotter'), wsp ? W('Ich will Spotter sein: AN', 'I want to be spotter: ON') : W('Ich will Spotter sein: AUS', 'I want to be spotter: OFF')); $('lSpotter').classList.toggle('an', wsp); }
  txt($('lSniper'), will ? W('Ich will Sniper sein: AN', 'I want to be sniper: ON') : W('Ich will Sniper sein: AUS', 'I want to be sniper: OFF')); $('lSniper').classList.toggle('an', will);
  { const wl = Z.sp.filter(p => !p.b && p.ws), nam = wl.map(p => esc(p.n)).join(', '); $('lRolleText').innerHTML = allein ? (will ? W('Du bist in der nächsten Partie der Sniper.', 'You are the sniper in the next match.') : W('Der Sniper wird ausgelost (auch Bots).', 'The sniper is drawn at random (bots included).')) : wl.length ? W('Ausgelost wird unter: ', 'Drawn from: ') + '<b>' + nam + '</b>' + (wl.length > 1 ? W('. Wer zuletzt Sniper war, setzt eine Partie aus.', '. Whoever was sniper last sits one match out.') : '') : W('Niemand hat sich gemeldet: Der Sniper wird unter allen ausgelost.', 'Nobody volunteered: the sniper is drawn from everyone.'); }
  { const mx = optJetzt().mi; txt($('lMine'), (profil.minen || 0) >= mx ? W('Minen: ', 'Mines: ') + Math.min(profil.minen || 0, mx) + '/' + mx : W('Mine kaufen · 5 Punkte', 'Buy mine · 5 pts') + ' (' + (profil.minen || 0) + '/' + mx + ')'); } $('lMine').classList.toggle('an', (profil.minen || 0) > 0); $('lMine').title = W('Als Sniper legst du Minen zu Beginn auf der Karte ab. Wer darüber kriecht, ist raus.', 'As sniper you place mines on the map at the start. Whoever crawls over one is out.');
  $('lSniper').title = W('Jedes Los erhöht deine Chance, als Sniper ausgelost zu werden. Du hast ', 'Each ticket raises your chance to be drawn as sniper. You have ') + profil.punkte + W(' Punkte.', ' points.');
  { const extra = Math.max(0, Math.min(3, Z.sp.length - 4)); if (extra) txt($('lKartenText'), W('Karte wählen (Gleichstand: Zufall). ', 'Vote for a map (tie: random). ') + Z.sp.length + W(' Spieler: ', ' players: ') + (3 + extra) + W(' Ringe, die Schleicher starten weiter draußen.', ' rings, sneakers start further out.')); }
  $('lStart').disabled = Z.sp.length < 2 && optJetzt().mo !== 2; txt($('lStartInfo'), Z.sp.length < 2 && optJetzt().mo !== 2 ? W('Mindestens 2 Spieler: fülle mit Bots auf oder lade jemanden ein.', 'At least 2 players: fill up with bots or invite someone.') : Z.sp.length + ' / ' + optJetzt().pl + W(' Plätze besetzt', ' slots taken')); $('lStartInfo').classList.toggle('rot', Z.sp.length < 2);
  { const o = optJetzt(), zl0 = [['pl', W('Plätze', 'Slots'), 1, ''], ['to', W('Einsatzdauer', 'Mission time'), 1, ' min'], ['ts', W('Startwahl', 'Start pick'), 5, ' s'], ['tm', W('Kriechen', 'Crawl'), 5, ' s'], ['tn', W('Suchen', 'Search'), 5, ' s'], ['li', W('Scheinwerfer', 'Spotlights'), 1, ''], ['ge', W('Rote Zonen', 'Red zones'), 1, ''], ['mi', W('Minen', 'Mines'), 1, '']], zl = zl0.filter(x => o.mo ? !['ts', 'tm', 'tn'].includes(x[0]) : x[0] !== 'to');
    { const mk = (m, t, u) => `<button data-m="${m}" class="${(o.mo | 0) === m ? 'an' : ''}" ${istHost ? '' : 'disabled'}>${t}<span>${u}</span></button>`, hm = mk(0, W('Klassisch', 'Classic'), W('Runden: kriechen, dann sucht der Sniper', 'Rounds: crawl, then the sniper searches')) + mk(1, 'Operation', W('Echtzeit: drei Trupps mit Aufgaben', 'Real time: three squads with tasks')) + mk(2, W('Spotter (Koop)', 'Spotter (co-op)'), W('Auftrag Zielperson: Offizier auf dem Flugplatz ausschalten – einer zielt, einer sagt an', 'Mission Target: take out the officer on the airfield – one aims, one calls')); if ($('lModus')._h !== hm) { $('lModus')._h = hm; $('lModus').innerHTML = hm; } }
    for (const e of document.querySelectorAll('.lAbs')) txt(e, W(e.dataset.de, e.dataset.en)); zeig($('lBotsTitel'), istHost); zeig($('lMine'), !o.mo);
    const FUER = { pl: 'a', to: 'a', ts: 'k', tm: 'k', tn: 's', li: 's', ge: 's', mi: 's' }, FN = { a: W('ALLE', 'ALL'), s: 'SNIPER', k: o.mo ? W('ANGREIFER', 'ATTACKERS') : W('SCHLEICHER', 'SNEAKERS') }, rang = { a: 0, k: 1, s: 2 }; zl.sort((x, y) => rang[FUER[x[0]] || 'a'] - rang[FUER[y[0]] || 'a']);
    const h2 = zl.map(([k, n, st, e]) => `<div class="opt"><span><i class="${FUER[k] || 'a'}">${FN[FUER[k] || 'a']}</i>${n}</span>${istHost ? `<button data-o="${k}" data-d="${-st}">−</button>` : ''}<b>${k === 'mo' ? (o.mo ? 'Operation' : W('Klassisch', 'Classic')) : o[k] + e}</b>${istHost ? `<button data-o="${k}" data-d="${st}">+</button>` : ''}</div>`).join(''); if ($('lOpt')._h !== h2) { $('lOpt')._h = h2; $('lOpt').innerHTML = h2; } }
  txt($('lHalb'), W('Halb füllen', 'Fill half')); txt($('lVoll'), W('Voll füllen', 'Fill all')); $('lHalb').title = W('Füllt die Lobby bis zur Hälfte der Plätze mit Bots', 'Fills the lobby with bots up to half the slots'); $('lVoll').title = W('Füllt alle freien Plätze mit Bots', 'Fills every free slot with bots'); txt($('lRaus'), W('Lobby verlassen', 'Leave lobby')); zeig($('lStartReihe'), istHost);
}
function endeNeu() {
  const e = Z.ende || {}, sn = e.sieger === 'sniper', me = meinSp();
  txt($('eTitel'), ['zielperson', 'entkommen', 'munition'].includes(e.grund) || Z.mo === 2 ? (sn ? W('Auftrag erfüllt', 'Mission accomplished') : W('Auftrag gescheitert', 'Mission failed')) : sn ? W('Der Sniper gewinnt', 'The sniper wins') : W('Die Schleicher gewinnen', 'The sneakers win'));
  txt($('eText'), e.grund === 'zielperson' ? W('Der Offizier wurde ausgeschaltet.', 'The officer was taken out.') : e.grund === 'entkommen' ? W('Der Offizier ist in Deckung entkommen.', 'The officer escaped into cover.') : e.grund === 'munition' ? W('Die Munition ist verschossen, der Offizier lebt.', 'Out of ammunition, the officer lives.') : Z.mo === 2 && e.grund === 'zeit' ? W('Die Zeit ist um, der Offizier lebt.', 'Time is up, the officer lives.') : e.grund === 'erreicht' ? W('Der Turm wurde erreicht und der Schütze ausgeschaltet.', 'The tower was reached and the shooter taken out.') : e.grund === 'alle' ? W('Alle Schleicher wurden gefunden.', 'All sneakers were found.') : e.grund === 'zeit' ? W('Niemand hat den Turm rechtzeitig erreicht.', 'Nobody reached the tower in time.') : W('Der Sniper hat das Spiel verlassen.', 'The sniper left the game.'));
  const rolle = p => p.id === Z.sniper ? 'Sniper' : p.zu ? W('Zuschauer', 'Spectator') : p.id === Z.erster ? W('zuerst am Turm', 'first at the tower') : p.l ? W('überlebt', 'survived') : W('getroffen', 'hit');
  $('eTab').innerHTML = `<tr><th>${W('Name', 'Name')}</th><th>${W('Rolle', 'Role')}</th><th class="z">${W('Partie', 'Match')}</th><th class="z">${W('Gesamt', 'Total')}</th></tr>` +
    [...Z.sp].sort((a, b) => b.p - a.p).map(p => `<tr class="${p.id === ich ? 'ich' : ''}"><td>${esc(p.n)}</td><td>${rolle(p)}</td><td class="z">+${p.pr}</td><td class="z">${p.p}</td></tr>`).join('');
  zeig($('eHost'), istHost); zeig($('eWarte'), !istHost);
  { const d = S.verlauf; zeig($('eVerlauf'), !!d); if (d && S.verlaufDa !== d) { S.verlaufDa = d; txt($('eVerlaufTitel'), W('Einsatzverlauf im Zeitraffer', 'Mission replay, time lapse')); verlauf.spiele($('eVerlaufCv'), d, $('eVerlaufRegler'), $('eVerlaufKnopf')); } }
  // Punkte gutschreiben (einmal pro Partie)
  const marke = netz.code + ':' + Z.nr;
  if (me && profil.gut !== marke) { profil.gut = marke; profil.punkte += me.pr; const vor = rang(profil.xp).n, plus = 40 + 10 * Math.max(0, me.pr | 0); profil.xp = (profil.xp | 0) + plus; S.xpPlus = plus; sichere(); const r = rang(profil.xp); if (r.n > vor) { ton.sieg(); hinweis(W('BEFÖRDERT: ', 'PROMOTED: ') + r.name + W(' (Stufe ', ' (level ') + r.n + ')', 6); } }
  $('eRang').innerHTML = rangHtml(S.xpPlus | 0);
  txt($('eWarte'), W('Der Host startet die nächste Partie.', 'The host starts the next match.') + (me ? ' ' + W('Dein Guthaben: ', 'Your balance: ') + profil.punkte : ''));
  const gewonnen = istSniper() ? sn : !sn; if (gewonnen) ton.sieg(); else ton.niederlage();
}

// Spind und Waffentisch
let vorschau = null, gewehr = null;
function vorschauNeu(cfg = profil.anzug) {
  const sichtbar = vorschau ? vorschau.grp.visible : false; if (vorschau) { G.szene.remove(vorschau.grp); vorschau.weg(); }
  vorschau = neueFigur(5, cfg); vorschau.grp.position.set(0, K.TURM + .08, 0); vorschau.grp.visible = sichtbar; G.szene.add(vorschau.grp); window.__vfig = vorschau; /* für Testmessungen der Haltung */
}
let gewehrNr = 0;
function gewehrNeu(wcfg = profil.waffe) {
  const nr = ++gewehrNr, setze = g => { if (nr !== gewehrNr) return; if (gewehr) G.kamera.remove(gewehr); gewehr = g; gewehr.visible = false; G.kamera.add(gewehr); };
  $('visier').dataset.v = wcfg.v || profil.waffe.v;
  if (!gewehr) setze(baueWaffe(wcfg));
  ladeWaffe(wcfg.w).then(() => { const g = baueWaffenModell(wcfg); if (g) { g.userData.modell = true; setze(g); } }).catch(() => { });
}
function visierBild(id) { const l = '<line x1="2" y1="20" x2="38" y2="20" stroke="#000" stroke-width="1.2"/><line x1="20" y1="2" x2="20" y2="38" stroke="#000" stroke-width="1.2"/>', blass = l.replace(/#000/g, '#0004');
  const inhalt = id === 'punkt' ? blass + '<circle cx="20" cy="20" r="2.6" fill="#e0261a"/>' : id === 'mildot' ? l + [8, 12, 16, 24, 28, 32].map(v => `<circle cx="${v}" cy="20" r="1.3"/><circle cx="20" cy="${v}" r="1.3"/>`).join('') : id === 'chevron' ? blass + '<path d="M14 27 L20 20 L26 27" fill="none" stroke="#e0261a" stroke-width="2.2"/>' : l;
  return `<svg viewBox="0 0 40 40">${inhalt}</svg>`; }
function ladenAuf(typ) { S.probe = null; S.visierProbe = false; S.vP = -.1; if (typ === 'anzug') S.uYaw = 0; /* Blick zwischen zwei Eckpfosten hindurch */ S.ladenTab = 0; S.lZoom = 2.1; S.lPitch = .12; S.lPanX = 0; S.lPanY = 0; S.zurueck = S.schirm; S.laden = typ; S.liegend = false; schirm('laden'); ladenNeu(); ladenZeigen(); ton.klick(); }
const probeTeil = () => { if (!S.probe) return null; const [typ, g, id] = S.probe.split('.'), gr = LADEN[typ].find(x => x.g === g), eintrag = gr && gr.liste.find(x => x[0] === id); return eintrag ? { typ, gr, eintrag } : null; };
function probeCfg(typ) { const c = JSON.parse(JSON.stringify(profil[typ])), p = probeTeil(); if (p && p.typ === typ) { const { gr, eintrag } = p; if (gr.mehr) { if (!c[gr.g].includes(eintrag[0])) c[gr.g].push(eintrag[0]); if (c[gr.g].length > gr.mehr) c[gr.g].shift(); } else c[gr.g] = eintrag[0]; } return c; }
function ladenZeigen() { const typ = S.laden; if (typ === 'anzug') vorschauNeu(probeCfg(typ)); else { const c = probeCfg(typ); gewehrNeu(c); tischNeu(c); } }
let tischNr = 0;
function tischNeu(c) { const nr = ++tischNr; if (!M.bereit) return; ladeWaffe(c.w).then(() => { if (nr !== tischNr || S.schirm !== 'laden') return; const sm = schuetzenModell = baueSchuetzenModell(c); G.ersetzeSchuetze(sm.grp, sm.tick); smKey = 'tisch'; }).catch(() => { }); } // am Waffentisch hält der Schütze auf dem Turm die gewählte Waffe
function ladenNeu() {
  const typ = S.laden, cfg = profil[typ], gruppen = LADEN[typ]; if (S.visierProbe && typ === 'waffe') S.ladenTab = Math.max(0, gruppen.findIndex(x => x.g === 'v')); $('laden').classList.toggle('visier', !!S.visierProbe && typ === 'waffe'); S.ladenTab = Math.min(gruppen.length - 1, S.ladenTab || 0); // beim Blick durchs Visier bleibt nur die Auswahl der Fadenkreuze klein am Rand
  const gr = gruppen[S.ladenTab], p = probeTeil();
  txt($('sTitel'), typ === 'anzug' ? W('Spind', 'Locker') : W('Waffentisch', 'Weapon table'));
  txt($('sPunkte'), W('Punkte: ', 'Points: ') + profil.punkte + ' · ' + (typ === 'waffe' ? W('Ziehen: drehen · Mausrad/zwei Finger: zoomen · Rechtsklick ziehen: verschieben', 'Drag: rotate · wheel/two fingers: zoom · right-drag: move') : W('Ziehen: drehen', 'Drag: rotate')));
  zeig($('sAnsicht'), typ === 'anzug'); txt($('sAnsicht'), S.liegend ? W('Stehend ansehen', 'View standing') : W('Liegend ansehen', 'View prone'));
  zeig($('sVisier'), typ === 'waffe'); txt($('sVisier'), S.visierProbe ? W('Zurück zur Waffe', 'Back to the weapon') : W('Durchs Visier schauen', 'Look through the scope')); $('sVisier').classList.toggle('an', !!S.visierProbe);
  $('sTabs').innerHTML = gruppen.map((g, i) => `<button data-tab="${i}" class="${i === S.ladenTab ? 'an' : ''}">${W(...g.titel)}</button>`).join('');
  $('sInhalt').innerHTML = '<div class="wahl">' + gr.liste.map(([id, preis, de, en]) => {
    const key = typ + '.' + gr.g + '.' + id, an = gr.mehr ? cfg[gr.g].includes(id) : cfg[gr.g] === id, frei = preis === 0 || profil.frei[key], pr = S.probe === key;
    return `<button data-g="${gr.g}" data-id="${id}" class="${an ? 'an' : ''}${pr ? ' probe' : ''}${frei ? '' : ' zu'}">${gr.g === 'v' ? visierBild(id) : ''}<b>${W(de, en)}</b><small>${an ? W('ausgerüstet', 'equipped') : frei ? W('im Besitz', 'owned') : preis + ' ' + W('Punkte', 'pts')}</small></button>`;
  }).join('') + '</div>';
  const kauf = p && p.typ === typ && !profil.frei[S.probe]; zeig($('sKauf'), !!kauf); if (kauf) { const zuWenig = profil.punkte < p.eintrag[1]; $('sKauf').disabled = zuWenig; txt($('sKauf'), zuWenig ? W('Zu wenig Punkte (', 'Not enough points (') + p.eintrag[1] + ')' : W('Kaufen: ', 'Buy: ') + W(p.eintrag[2], p.eintrag[3]) + ' · ' + p.eintrag[1] + ' ' + W('Punkte', 'pts')); }
}
$('sTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.ladenTab = +b.dataset.tab || 0; ton.klick(); ladenNeu(); });
function ausruesten(typ, gr, id) { const cfg = profil[typ]; if (gr.mehr) { const i = cfg[gr.g].indexOf(id); if (i >= 0) cfg[gr.g].splice(i, 1); else { cfg[gr.g].push(id); if (cfg[gr.g].length > gr.mehr) cfg[gr.g].shift(); } } else cfg[gr.g] = id;
  sichere(); if (Z) anHost(typ === 'anzug' ? { t: 'look', k: profil.anzug } : { t: 'waffe', k: profil.waffe }); }
$('sInhalt').addEventListener('click', e => { // Anklicken zeigt nur an. Was man schon besitzt, wird gleich ausgerüstet; gekauft wird allein über den Kaufen-Knopf
  const b = e.target.closest('button'); if (!b) return;
  const typ = S.laden, gr = LADEN[typ].find(x => x.g === b.dataset.g), eintrag = gr && gr.liste.find(x => x[0] === b.dataset.id); if (!eintrag) return; const key = typ + '.' + gr.g + '.' + eintrag[0];
  ton.klick(); if (eintrag[1] > 0 && !profil.frei[key]) S.probe = key; else { S.probe = null; ausruesten(typ, gr, eintrag[0]); }
  ladenZeigen(); ladenNeu();
});
$('sKauf').onclick = () => { const p = probeTeil(); if (!p || profil.frei[S.probe] || profil.punkte < p.eintrag[1]) return; profil.punkte -= p.eintrag[1]; profil.frei[S.probe] = 1; S.probe = null; ton.sieg(); ausruesten(p.typ, p.gr, p.eintrag[0]); ladenZeigen(); ladenNeu(); };
$('sVisier').onclick = () => { S.visierProbe = !S.visierProbe; ton.klick(); ladenNeu(); };

let knopfKey = '';
function knoepfe() {
  const p = Z.phase, sn = istSniper(), me = meinSp(), lebt = me && me.l && !me.zu;
  const modus = kamModus(), zk = modus === 'frei' || modus === 'schleicher';
  const steine = me ? me.st || 0 : 0, key = [S.geladen, S.ladeT != null, p, sn, lebt, S.schnell, S.fertig, S.zoom, sprache, Z.schuesse, zk, steine].join('|');
  if (key === knopfKey) return; knopfKey = key;
  let h = '';
  const k = (a, text, klasse = '', taste = '') => `<button data-a="${a}" class="${klasse}">${text}${taste && !TOUCH ? `<small>${taste}</small>` : ''}</button>`;
  if (p === 'bewegen' && !sn && lebt) h = `<div class="reihe">${k('schnell', W('Schneller kriechen', 'Crawl faster'), S.schnell ? 'an' : '', 'Shift')}${steine ? k('wurf', W('Stein werfen', 'Throw stone') + ' · ' + steine, '', 'G') : ''}</div><div class="reihe">${k('fertig', S.fertig ? W('Fertig ✓', 'Ready ✓') : W('Fertig', 'Ready'), S.fertig ? 'an' : '', 'Enter')}</div>`;
  else if (p === 'sniper' && !sn && lebt) h = `<div class="reihe">${k('rl', W('◀ Rollen', '◀ Roll'), '', 'Q')}${k('rr', W('Rollen ▶', 'Roll ▶'), '', 'E')}</div>` + (steine ? `<div class="reihe">${k('wurf', W('Stein werfen', 'Throw stone') + ' · ' + steine, '', 'G')}</div>` : '');
  else if (p === 'sniper' && sn) h = `<div class="reihe">${k('zoom', 'Zoom ' + (K.FERN ? ['3×', '11×', '27×'] : ['1×', '3×', '8×'])[S.zoom], '', 'Q')}${S.geladen === false ? k('laden', S.ladeT != null ? W('Lädt …', 'Loading …') : W('Durchladen', 'Chamber'), 'haupt', 'R') : ''}${k('feuer', W('Feuer', 'Fire') + ' · ' + Z.schuesse, 'feuer')}</div>`;
  if (zk) h = `<div class="reihe">${k('raus', '−', 'klein')}${k('rein', '+', 'klein')}</div>` + h;
  $('knoepfe').innerHTML = h;
}
$('knoepfe').addEventListener('pointerdown', e => {
  const b = e.target.closest('button'); if (!b) return; e.preventDefault(); e.stopPropagation(); ton.an();
  const a = b.dataset.a;
  if (a === 'laden') durchladen(); else if (a === 'fertig') fertig(); else if (a === 'wurf') wurf(); else if (a === 'rl') rolle(-1); else if (a === 'rr') rolle(1); else if (a === 'zoom') zoomWeiter(); else if (a === 'feuer') feuer(); else if (a === 'schnell') { S.schnell = !S.schnell; ton.klick(); } else if (a === 'rein') kamZoom(.75); else if (a === 'raus') kamZoom(1.33);
});
// ---------------------------------------------------------------- Siegesfilme am Turm
let schuetzenModell = null, film = null, smKey = '', istHostAkt = false; const istHostJetzt = () => istHostAkt;
// Schleicher sehen immer, wo der Turm steht: Marke über der Turmspitze, am Bildrand als Pfeil, mit Entfernung
const turmMarke = document.createElement('div'); turmMarke.id = 'turmMarke'; turmMarke.style.cssText = 'position:fixed;z-index:6;pointer-events:none;transform:translate(-50%,-50%);font:700 ' + (TOUCH ? 12 : Math.round(17 * Math.max(1, Math.min(innerWidth / 1500, innerHeight / 820, 2.4)))) + 'px ui-monospace,Menlo,monospace;letter-spacing:.08em;line-height:1.15;color:#ffd45a;background:rgba(0,0,0,.58);border:1px solid rgba(255,212,90,.55);border-radius:3px;padding:5px 10px 3px;text-shadow:0 0 3px #000;text-align:center;white-space:nowrap;display:none'; document.body.appendChild(turmMarke);
const tmV = new THREE.Vector3(); const figM4 = new THREE.Matrix4(), figFr = new THREE.Frustum(), figKu = new THREE.Sphere(new THREE.Vector3(), 4);
function turmMarkeTick(modus) {
  const an = modus === 'schleicher' && Z && (Z.phase === 'bewegen' || Z.phase === 'sniper') && !film && S.schirm === 'spiel'; if (!an) { if (turmMarke.style.display !== 'none') turmMarke.style.display = 'none'; return; }
  const r = $('c').getBoundingClientRect(); tmV.set(0, hoehe(0, 0) + K.TURM + 4.2, 0).project(G.kamera); let x = tmV.x, y = tmV.y; const hinten = tmV.z > 1; if (hinten) { x = -x; y = -1; }
  const rand = hinten || Math.abs(x) > .9 || y > .78 || y < -.7, cx = Math.max(-.9, Math.min(.9, x)), cy = Math.max(-.7, Math.min(.78, y));
  let tmx = r.left + (cx * .5 + .5) * r.width, tmy = r.top + (-cy * .5 + .5) * r.height; /* die Turm-Marke weicht den HUD-Feldern aus */ for (const q of (window.__hudR || [])) if (tmx + 80 > q[0] && tmx - 80 < q[2] && tmy + 30 > q[1] && tmy - 30 < q[3]) tmy = q[1] < innerHeight * .5 ? q[3] + 34 : q[1] - 34;
  turmMarke.style.display = ''; turmMarke.style.left = tmx + 'px'; turmMarke.style.top = tmy + 'px';
  const pfeil = !rand ? '▼' : x > .9 ? '►' : x < -.9 ? '◄' : y > .78 ? '▲' : '▼', txt2 = W('TURM ', 'TOWER ') + Math.round(Math.hypot(S.x, S.z)) + ' m'; const h = rand && pfeil !== '▼' ? pfeil + ' ' + txt2 : txt2 + '<br>' + pfeil; if (turmMarke._h !== h) { turmMarke._h = h; turmMarke.innerHTML = h; }
}
// Der Schütze im Turm trägt die Waffe, die der Sniper am Waffentisch gewählt hat (auch im Siegesfilm)
function schuetzeAngleichen() { if (!M.bereit || !Z || film || S.schirm === 'laden') return; const wk = (Z.sp.find(q => q.id === Z.sniper) || {}).wk || { w: 'l118a1', t: 'schwarz', m: 'std' }, key = wk.w + '|' + wk.t + '|' + wk.m; if (key === smKey) return; smKey = key;
  ladeWaffe(wk.w).then(() => { if (film || smKey !== key) { if (film) smKey = ''; return; } const sm = schuetzenModell = baueSchuetzenModell(wk); G.ersetzeSchuetze(sm.grp, sm.tick); }).catch(() => { smKey = ''; }); }
const fv = new THREE.Vector3(), fv2 = new THREE.Vector3(), fv3 = new THREE.Vector3(), fv4 = new THREE.Vector3(), weich = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
function filmStart(typ) {
  filmEnde(); const N = G._n, sm = schuetzenModell, sch = N.schuetze; sch.userData.film = true; sch.rotation.set(0, 0, 0); sch.visible = true; G.turmSichtbar(true); sm.grp.visible = true;
  film = { typ, t: 0, sm, teile: [], ton: {} };
  if (typ === 'sniper') {
    film.mag = magazin(); film.pat = patrone(); film.pat.visible = false; sm.grp.add(film.mag, film.pat); film.teile.push(film.mag, film.pat);
    sm.tick(0); sm.einhand(true);
    banner(W('AUFTRAG ERFÜLLT', 'MISSION COMPLETE'), W('Alle Schleicher gefunden', 'All sneakers found'));
  } else {
    const erster = Z.sp.find(p => p.id === Z.erster) || Z.sp.find(p => p.l && p.id !== Z.sniper) || {};
    film.fig = neueFigur(77, erster.k); film.fig.haltung(2); film.fig.animiere(1, 0); film.fig.grp.position.set(.2, 0, -1.9); sm.grp.parent.add(film.fig.grp); film.teile.push(film.fig.grp);
    const hand = film.fig.knochen && film.fig.knochen('RightHand'); film.messer = messer(); film.messer.position.set(0, .13, .02); if (hand) hand.add(film.messer);
    banner(W('TURM GENOMMEN', 'TOWER TAKEN'), erster.n || '');
  }
  for (const f of figuren.values()) { if (f.tag) f.tag.visible = false; }
  document.body.classList.add('film');
}
function filmEnde() {
  if (!film) return; const N = G._n, sm = film.sm; for (const t of film.teile) if (t.parent) t.parent.remove(t); if (film.fig) film.fig.weg(); if (film.messer && film.messer.parent) film.messer.parent.remove(film.messer);
  document.body.classList.remove('film'); G.kamera.fov = 55; G.kamera.updateProjectionMatrix();
  sm.frei = false; sm.nach = null; sm.einhand(false); sm.fig.rotation.set(0, 0, 0); sm.fig.position.set(0, 0, 0); N.schuetze.userData.film = false; film = null;
}
function filmTick(dt) {
  const f = film, sm = f.sm, N = G._n, k = G.kamera; f.t += dt; const t = f.t, einmal = (n, fn) => { if (!f.ton[n]) { f.ton[n] = 1; fn(); } };
  const lokal = (x, y, z, ziel) => N.schuetze.localToWorld(ziel.set(x, y, z));
  if (f.typ === 'sniper') {
    // Magazin raus, Verschluss auf, Patrone fliegt heraus und wird gefangen
    const w = sm.waffe, armL = sm.knochen('LeftArm'), unterL = sm.knochen('LeftForeArm');
    const runter = weich((t - .4) / .9) - weich((t - 1.9) / .7), hoch = weich((t - 2.0) / .7), sieg = weich((t - 3.5) / 1.1);
    const kopfK = sm.knochen('Head'), ruecken = sm.knochen('Spine1'), huefte = sm.knochen('Spine');
    sm.nach = () => { const h2 = hoch * (1 - sieg * .55); if (armL) { armL.rotation.x += runter * .55; armL.rotation.z += h2 * -.5; } if (unterL) unterL.rotation.x += runter * .5 - h2 * .9; if (huefte) huefte.rotation.x -= sieg * .12; if (ruecken) { ruecken.rotation.x -= sieg * .22; ruecken.rotation.z += Math.sin(t * 1.3) * .015; } if (kopfK) { kopfK.rotation.x -= sieg * .12; kopfK.rotation.y += Math.sin(Math.max(0, t - 4.4) * 1.4) * .3 * weich((t - 4.4) / .8); } };
    const wPos = fv3.set(0, 1.4, .4); if (w) wPos.copy(w.position);
    if (w) { f.mag.quaternion.copy(w.quaternion); f.mag.position.copy(wPos).add(fv2.set(0, -.09, .04).applyQuaternion(w.quaternion)); } const mt = weich((t - .6) / .9); f.mag.position.x -= mt * .14; f.mag.position.y -= mt * .42; f.mag.rotateZ(mt * .6); if (t > 1.9) f.mag.visible = false;
    if (t > .6) einmal('mag', () => ton.klick()); if (t > 1.7) einmal('bolzen', () => { ton.klick(); ton.piep(900, .04); });
    const pt = (t - 1.9) / .95;
    if (pt > 0) { f.pat.visible = true; const u = Math.min(1, pt), start = fv.copy(wPos).add(fv2.set(.03, .05, .02)), hl = sm.knochen('LeftHandMiddle1') || sm.knochen('LeftHand'), ziel = fv2.copy(wPos).add(fv4.set(-.12, .08, .12)); if (hl) { sm.grp.updateMatrixWorld(true); hl.getWorldPosition(ziel); sm.grp.worldToLocal(ziel); }
      f.pat.position.lerpVectors(start, ziel, weich(u)); f.pat.position.y += Math.sin(u * Math.PI) * .34; if (u < 1) f.pat.rotation.set(u * 14, 0, u * 9); else { f.pat.rotation.set(0, 0, 1.2); einmal('fang', () => ton.piep(1500, .05)); } }
    { const u = weich((t - 2.9) / 3.4), w0 = .7 + u * 1.5, rr = 1.75 + u * 1.5; k.position.copy(lokal(Math.sin(w0) * rr * (1 - weich(t / 3) * .12), 1.5 + u * .55, Math.cos(w0) * rr, fv)); k.lookAt(lokal(0, 1.32 + u * .12, .25 - u * .2, fv2)); k.fov = 42 + u * 10; k.updateProjectionMatrix(); }
  } else {
    // Der erste Schleicher taucht hinter dem Schützen auf und schaltet ihn mit dem Messer aus
    const g = f.fig.grp, ran = weich((t - .3) / 1.5), stich = weich((t - 1.9) / .22) - weich((t - 2.25) / .5) * .7, fall = weich((t - 2.15) / .8);
    g.position.set(.2 - ran * .08, 0, -1.9 + ran * 1.38); g.rotation.y = 0; f.fig.animiere(dt, ran < 1 ? 1.6 : 0);
    const arm = f.fig.knochen && f.fig.knochen('RightArm'), unter = f.fig.knochen && f.fig.knochen('RightForeArm'); const jubel = weich((t - 3.3) / .6), heb = weich((ran - .7) / .3); if (arm) { arm.rotation.x += -1.25 * heb - stich * .5; arm.rotation.z += stich * .5; } if (unter) unter.rotation.x += -.9 * heb * (1 - jubel) + stich * 1.1; { const br = f.fig.knochen && f.fig.knochen('Spine1'); if (br) br.rotation.x -= jubel * .14 - stich * .2; }
    if (arm && jubel > 0) { // Siegerpose: Messerarm gestreckt nach oben
      arm.parent.updateWorldMatrix(true, false); const q1 = arm.parent.getWorldQuaternion(new THREE.Quaternion()).invert(), q2 = new THREE.Quaternion().setFromUnitVectors(fv.set(0, 1, 0), fv2.set(.28, 1, .12).normalize()); arm.quaternion.slerp(q1.multiply(q2), jubel); if (unter) unter.quaternion.slerp(q2.identity(), jubel * .85); }
    if (t > 2) einmal('stich', () => { ton.treffer(); fx('treffer'); });
    sm.frei = fall > 0; sm.fig.rotation.x = fall * 1.35; sm.fig.position.y = -fall * .1; sm.fig.position.z = fall * .25; if (sm.waffe && fall > 0) { sm.waffe.position.y -= dt * fall * 2.2; sm.waffe.rotation.x += dt * 2; if (sm.waffe.position.y < .1) sm.waffe.position.y = .1; }
    { const u = weich((t - 2.9) / 1.6), v = weich((t - 4.3) / 2.4); k.position.copy(lokal(1.9 - weich(t / 4) * .3 - u * .5 + v * .6, 1.75 - u * .55 + v * .2, -.9 + u * 3.3 + v * .6, fv)); k.lookAt(lokal(0, 1.15 + u * .15, -.2 - u * .2, fv2)); k.fov = 46 + v * 6; k.updateProjectionMatrix(); }
  }
  if (!f.test && (t > 7 || !Z || Z.phase !== 'ende')) filmEnde();
}
// Andere Karte: Welt und Szene neu aufbauen (Wald, Steppe, Winterwald)
/* Figur samt Namensschild, Skelett-Textur und Zusatzpunkten vollständig aus dem Grafikspeicher nehmen */
function figurWeg(f) { const L = [f.fig.grp, f.tag, f.saeule, f.glimm, f.opPunkt, f.opWund].filter(Boolean), sk = new Set(); for (const o of L) { G.szene.remove(o); o.traverse(x => { if (x.skeleton) sk.add(x.skeleton); if (x.isSprite && x.material) { if (x.material.map && !x.material.map.userData.geteilt) x.material.map.dispose(); x.material.dispose(); } }); } f.fig.weg(); for (const s of sk) s.dispose(); }
/* Sobald der Boden seine endgültige Textur hat: Geländefarbe für die Ghillies aufnehmen */
/* Solange Bäume, Häuser und Texturen laden, verdeckt ein ruhiges Ladebild die Szene: Die groben Vorstufen soll niemand sehen. Spätestens nach 25 s gibt es das Bild frei. */
function kartenSchleier(an) { const e = $('kartSchleier'); clearTimeout(kartenSchleier.t); if (an) { e.textContent = W('GELÄNDE WIRD GELADEN', 'LOADING TERRAIN'); e.classList.add('an'); kartenSchleier.t = setTimeout(() => kartenSchleier(false), 25000); } else e.classList.remove('an'); }
async function gelaendeNach(g, warten) { kartenSchleier(true); let r; try { r = await warten; } finally { if (g === G) { kartenSchleier(false); g.fertig = true; } } if (g === G) { g.gelaendeKarte(); setzeGelaende(g.gelaende); /* alle Shader vorab übersetzen, damit beim ersten Blick auf Haus, Spur oder Turm nichts stockt */ if (g.renderer.extensions.has('KHR_parallel_shader_compile')) g.renderer.compileAsync(g.szene, g.kamera).catch(e => console.warn('Shader-Vorbereitung', e)); } return r; }
function baueNeu(k, ringe = 3, seed = 7) {
  setzeGelaende(null);
  eingabenLos(); profilNeu(); for (const f of figuren.values()) figurWeg(f);
  aktKarte = k; aktRinge = ringe; aktSeed = seed; if (K.GR.length !== ringe) setzeRinge(ringe); welt = baueWelt(seed, k); const alt = G;
  G = baueSzene($('c'), welt, k, alt.renderer);
  /* Alte Karte vollständig aus dem Grafikspeicher nehmen, auch ihre Texturen: Sonst wächst der Speicher mit jeder Karte, bis das Handy die Seite beendet. Was die neue Karte wieder braucht, lädt three.js von selbst erneut hoch. */
  { const weg = new Set(), merke = t => { if (!t || !t.isTexture || t.isRenderTargetTexture) return; const im = t.image; if (im && im.close && !im.width) return; /* Bild schon freigegeben: nicht wiederherstellbar */ weg.add(t); }, pr = alt.renderer.properties;
    alt.szene.traverse(o => { if (o.skeleton) o.skeleton.dispose(); if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.isLight && o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } const m = o.material; if (m) for (const x of Array.isArray(m) ? m : [m]) { for (const n in x) { const t = x[n]; if (t && t.isTexture) merke(t); } const u = pr && pr.has(x) && pr.get(x).uniforms; if (u) for (const n in u) if (u[n] && u[n].value && u[n].value.isTexture) merke(u[n].value); x.dispose(); } });
    merke(alt.szene.background); for (const t of weg) t.dispose(); }
  figuren.clear(); vorschau = null; gewehr = null; schall.length = 0; minenNetze.length = 0; minenKey = ''; steine.length = 0; wurfHilfe = null; S.wetter = null; S.tagZeit = null;
  G.setzeRichtungen(W('N,NO,O,SO,S,SW,W,NW', 'N,NE,E,SE,S,SW,W,NW').split(',')); vorschauNeu(); gewehrNeu();
  gelaendeNach(G, veredle(G, welt, TOUCH, k)).catch(e => console.warn('Natur-Assets nicht geladen', e)); umweltTon(G.szene, k);
  if (M.bereit) { const sm = schuetzenModell = baueSchuetzenModell({ w: 'l118a1', t: 'schwarz' }); G.ersetzeSchuetze(sm.grp, sm.tick); smKey = ''; }
}
// Minen liegen als kleine, erdfarbene Scheiben im Gras: sichtbar, aber leicht zu übersehen
const minenNetze = []; let minenKey = '', minenVorlage = null;
function minenZeigen() { const l = (Z && Z.mi) || [], key = l.join(';'); if (key === minenKey) return; minenKey = key; for (const m of minenNetze) { G.szene.remove(m); } minenNetze.length = 0;
  for (const [x, z] of l) { const m = (minenVorlage || (minenVorlage = mine())).clone(); m.position.set(x, hoehe(x, z) + .01, z); m.rotation.y = x * 3; G.szene.add(m); minenNetze.push(m); } }
// Geräuschquellen der letzten Kriechphase kurz im Gelände zeigen (ungefähre Stelle)
const schall = [];
function schallZeigen(liste = S.laerm) { for (const v of liste) { if (v.r == null || v.r < K.GR[0]) continue; /* ab der zweiten Zone gibt es keine Ringe mehr, nur noch den Ton */ const x = Math.cos(v.w) * v.r, z = Math.sin(v.w) * v.r, m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40), new THREE.MeshBasicMaterial({ color: v.s === 2 ? 0xffb030 : 0xe8d890, transparent: true, opacity: .9, depthTest: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(x, hoehe(x, z) + .6, z); m.renderOrder = 8; m.userData = { t: 0, g: v.s === 2 ? 5 : 8 }; G.szene.add(m); schall.push(m); } }
function schallTick(dt) { for (let i = schall.length - 1; i >= 0; i--) { const m = schall[i]; m.userData.t += dt; const t = m.userData.t, puls = (t * .9) % 1; m.scale.setScalar(m.userData.g * (.35 + puls * .65)); m.material.opacity = Math.max(0, (1 - puls * .7) * Math.min(1, (11 - t) / 3)); if (t > 11) { G.szene.remove(m); m.geometry.dispose(); m.material.dispose(); schall.splice(i, 1); } } }
function rolle(d) { if (Z && Z.phase === 'sniper' && !istSniper() && meinSp() && meinSp().l && S.h !== 2) anHost({ t: 'rolle', d }); }
function hinweisLobby(t) { const e = $('lText'); if (e) { e.textContent = t; } }
const LADEZEIT = { l118a1: 1.0, m200: 1.15, mrad: 1.15, truvelo: 1.45, alligator: 1.7, ax50: 1.3, kar98: 1.0, mosin: 1.05 };
function durchladen() { if (!Z || !istSniper() || Z.phase !== 'sniper' || S.geladen !== false || S.ladeT != null || Z.schuesse <= 0) return; S.ladeT = S.zeit; const d = (LADEZEIT[profil.waffe.w] || 1.1) * 1000; ton.klick(); setTimeout(() => ton.piep(700, .03), d * .35); setTimeout(() => ton.klick(), d * .7); knopfKey = ''; }
const kannWerfen = () => !!(Z && (Z.phase === 'bewegen' || Z.phase === 'sniper') && !istSniper() && meinSp() && meinSp().l && meinSp().st > 0);
const wurfWeite = () => klemme(11 + (S.pitch + .5) * 26, 6, 24);
function wurf(gezielt = false) { if (kannWerfen()) anHost(gezielt ? { t: 'wurf', r: S.yaw, w: wurfWeite() } : { t: 'wurf', r: S.rot, w: 16 }); S.zielStein = false; }
// Umgebungsgeräusche passend zu Tageszeit und Wetter
let umgT = 3, vogelStill = 0;
const laserVon = new THREE.Vector3();
function umgebung(dt) {
  if (S.schirm !== 'spiel' || !Z) { ton.amb('amb_wald', 0); ton.amb('amb_grillen', 0); return; }
  const nass = S.wetter === 'regen' || S.wetter === 'gewitter' || S.wetter === 'schneesturm' || S.wetter === 'sturm', nacht = S.tagZeit === 'nacht';
  // echte Aufnahmen als Grundstimmung: tags Vögel (Wald voll, Steppe und Ruinen leiser, Winter kaum), nachts Grillen (nicht im Winter)
  vogelStill = Math.max(0, vogelStill - dt); const ruhe = vogelStill > 6 ? .04 : 1 - vogelStill / 6 * .96; // nach einem Schuss schweigen die Vögel und kommen dann langsam wieder
  ton.amb('amb_wald', nacht || nass ? 0 : ruhe * (aktKarte === 'wald' ? (S.tagZeit === 'daemmerung' ? .3 : .5) : aktKarte === 'winter' ? .06 : .2)); ton.amb('amb_grillen', nacht && !nass && aktKarte !== 'winter' ? .3 : 0);
  S.ambT = (S.ambT || 0) - dt; if (S.ambT <= 0) { S.ambT = 1; if (S.windV != null) ton.wind(S.windV); ton.regen(S.regenV || 0); } // nachziehen, falls die Aufnahmen erst später fertig geladen sind
  umgT -= dt; if (umgT > 0) return;
  if (ton.hat('amb_wald')) { umgT = 14 + Math.random() * 22; if (nass || vogelStill > 0) return; const r = Math.random(); if (nacht) { if (r < .5) ton.eule(); } else if (aktKarte === 'wald') { if (r < .4) ton.specht(); else if (r < .6) ton.kraehe(); } else if (r < .5) ton.kraehe(); return; }
  if (nacht) { if (!nass && aktKarte !== 'winter') { ton.grille(); umgT = .45 + Math.random() * .5; if (Math.random() < .03) ton.eule(); } else { umgT = 6 + Math.random() * 8; if (!nass) ton.eule(); } }
  else { umgT = 3 + Math.random() * 6; if (!nass && vogelStill <= 0) { const r = Math.random(); if (aktKarte === 'wald') { if (r < .75) ton.voegel(); else if (r < .88) ton.specht(); else ton.kraehe(); } else if (aktKarte === 'ruinen' || aktKarte === 'winter') { if (r < .45) ton.kraehe(); } else if (r < .5) ton.voegel(); } } }
// Hilfslinie beim Zielen (G halten) und der fliegende Stein
const steine = []; let wurfHilfe = null;
function bogen(x0, z0, x1, z1, u) { return [x0 + (x1 - x0) * u, hoehe(x0, z0) + .4 + (hoehe(x1, z1) - hoehe(x0, z0) - .35) * u + Math.sin(u * Math.PI) * 3.2, z0 + (z1 - z0) * u]; }
function steinFlug(m) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(.09, 0), new THREE.MeshLambertMaterial({ color: 0x8a8a84 })); s.userData = { m, t: 0 }; G.szene.add(s); steine.push(s); }
function steinTick(dt) {
  for (let i = steine.length - 1; i >= 0; i--) { const s = steine[i], m = s.userData.m; s.userData.t += dt / .95; const u = Math.min(1, s.userData.t), p = bogen(m.vx, m.vz, m.x, m.z, u); s.position.set(p[0], p[1], p[2]); s.rotation.x += dt * 9; s.rotation.z += dt * 6;
    if (u >= 1) { G.szene.remove(s); steine.splice(i, 1); G.trefferEffekt && Math.hypot(m.x - S.x, m.z - S.z) < 30 && ton.knack(.6); } }
  const zeigen = S.zielStein && kannWerfen();
  if (zeigen && (!wurfHilfe || wurfHilfe.parent !== G.szene)) { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 28 }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: 0xffe066, depthTest: false, transparent: true, opacity: .95 })), r = new THREE.Mesh(new THREE.RingGeometry(.55, .75, 28), new THREE.MeshBasicMaterial({ color: 0xffe066, depthTest: false, transparent: true, opacity: .9, side: THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; l.renderOrder = r.renderOrder = 9; l.frustumCulled = false; wurfHilfe = new THREE.Group(); wurfHilfe.add(l, r); G.szene.add(wurfHilfe); }
  if (wurfHilfe) { wurfHilfe.visible = zeigen; if (zeigen) { const w = wurfWeite(); let x1 = S.x + Math.sin(S.yaw) * w, z1 = S.z + Math.cos(S.yaw) * w; const rr = Math.hypot(x1, z1); if (rr > K.R - 1) { x1 *= (K.R - 1) / rr; z1 *= (K.R - 1) / rr; } const a = wurfHilfe.children[0].geometry.attributes.position; for (let i = 0; i < 28; i++) { const p = bogen(S.x, S.z, x1, z1, i / 27); a.setXYZ(i, p[0], p[1], p[2]); } a.needsUpdate = true; wurfHilfe.children[1].position.set(x1, hoehe(x1, z1) + .15, z1); } }
}
function fx(n) { const b = document.body; b.classList.remove('fx-' + n); void b.offsetWidth; b.classList.add('fx-' + n); setTimeout(() => b.classList.remove('fx-' + n), 900); }
function banner(a, b) { const e = $('banner'); e.innerHTML = `<b>${esc(a)}</b><span>${esc(b)}</span>`; e.hidden = false; e.classList.remove('an'); void e.offsetWidth; e.classList.add('an'); clearTimeout(banner.t); banner.t = setTimeout(() => { e.hidden = true; }, 1900); }
function fertig() { if (Z && Z.phase === 'bewegen' && !istSniper()) { S.fertig = true; anHost({ t: 'fertig' }); ton.klick(); } }
function zoomWeiter(r = 1) { if (istSniper() && Z.phase === 'sniper') { S.zoom = (S.zoom + r + 3) % 3; ton.klick(); } }
const vTmp = new THREE.Vector3();
function feuer() {
  if (!istSniper() || Z.phase !== 'sniper') return;
  if (Z.schuesse <= 0) { hinweis(W('Keine Schüsse mehr in dieser Runde.', 'No shots left this round.'), 1.5); ton.piep(240, .08); return; }
  if (S.zeit - S.feuerT < .55) return;
  if (S.geladen === false) { if (S.ladeT == null) { hinweis(TOUCH ? W('Erst durchladen!', 'Chamber a round first!') : W('Erst durchladen: R drücken', 'Chamber a round first: press R'), 1.6); ton.piep(240, .06); } return; }
  S.geladen = false; knopfKey = ''; setTimeout(durchladen, 260); // lädt von selbst nach, das Zielen bleibt dabei erhalten
  S.feuerT = S.zeit; S.kick = 1; G.kamera.getWorldDirection(vTmp); anHost(istSpotter() ? { t: 'spMarke', d: [vTmp.x, vTmp.y, vTmp.z] } : { t: 'schuss', d: [vTmp.x, vTmp.y, vTmp.z], k: [S.eh | 0, S.ew | 0] }); S.pitch += .01;
}
const darfMine = () => Z && istSniper() && (Z.phase === 'spawn' || (Z.phase === 'bewegen' && Z.runde === 1)) && (opLauf() ? Z.phase === 'spawn' && optJetzt().mi > 0 : (profil.minen || 0) > 0 && (Z.mi || []).length < optJetzt().mi);
const darfGebiet = () => Z && istSniper() && (opLauf() ? Z.phase === 'spawn' && gebieteMax() > 0 : Z.phase === 'bewegen' && Z.runde >= 2 && gebieteJetzt().length < optJetzt().ge && Z.zeit > K.T_MOVE - K.T_SEKWAHL);
const darfMelder = () => !!(opLauf() && istSniper() && Z.phase === 'spawn' && Z.op.pk.includes('melder'));
const darfLicht = () => !!(Z && istSniper() && Z.tz === 'nacht' && (Z.phase === 'spawn' || Z.phase === 'bewegen') && (opLauf() ? Z.phase === 'spawn' && optJetzt().li > 0 : Z.lf));
const werkzeuge = () => { const l = []; if (darfGebiet()) l.push('gebiet'); if (darfLicht()) l.push('licht'); if (darfMine()) l.push('mine'); if (darfMelder()) l.push('melder'); return l; };
function waehleGebiet(w) { if (darfGebiet() && performance.now() - (S.gebietT || 0) > 400) { S.gebietT = performance.now(); anHost({ t: 'sektor', w }); ton.klick(); } }
/* Lagekarte der Vorbereitung: Tippen setzt oder nimmt auf, Ziehen verschiebt den Ausschnitt, Mausrad / zwei Finger / Knöpfe zoomen */
const KZ = () => S.kz || (S.kz = { z: 1, x: 0, y: 0 });
const radarF = () => { const cv = $('kompass'), r = cv.getBoundingClientRect(); return K.R / (r.width / 2 * (1 - 16 / cv.width)); };
const radarOrt = e => { const r = $('kompass').getBoundingClientRect(), f = radarF(), k = KZ(); return [(e.clientX - (r.left + r.width / 2)) * f / k.z + k.x, (e.clientY - (r.top + r.height / 2)) * f / k.z + k.y]; };
function kzGrenze() { const k = KZ(), lim = K.R * (1 - 1 / k.z), d = Math.hypot(k.x, k.y); if (k.z <= 1.001) { k.z = 1; k.x = k.y = 0; } else if (d > lim) { k.x *= lim / d; k.y *= lim / d; } }
function kzSetze(z, cx, cy) { const k = KZ(), p = cx != null ? { clientX: cx, clientY: cy } : null, vor = p ? radarOrt(p) : null; k.z = klemme(z, 1, 4); if (p) { const nach = radarOrt(p); k.x += vor[0] - nach[0]; k.y += vor[1] - nach[1]; } kzGrenze(); }
const nachtBlind = () => !!(Z && istSniper() && Z.tz === 'nacht' && (Z.phase === 'spawn' || Z.phase === 'bewegen'));
function kompassTipp(e) { const o = radarOrt(e), wl = werkzeuge(), wz = wl.includes(S.werkzeug) ? S.werkzeug : wl[0];
  if (nachtBlind()) {
    if (S.lichtZug != null) { anHost({ t: 'lichtNeu', i: S.lichtZug, x: o[0], z: o[1] }); S.lichtZug = null; return; } // aufgenommenen Scheinwerfer absetzen
    if (wz !== 'gebiet' && wz !== 'mine' && wz !== 'melder') { const i = (Z.li || []).findIndex(l => !l[2] && Math.hypot(l[0] - o[0], l[1] - o[1]) < 19); if (i >= 0) { S.lichtZug = i; S.lichtVor = o; ton.klick(); return; } } }
  if (wz === 'mine' || wz === 'licht' || wz === 'melder') { anHost({ t: wz, x: o[0], z: o[1] }); return; }
  if (wz !== 'gebiet') return; S.wahlW = Math.atan2(o[1], o[0]); waehleGebiet(S.wahlW); }
{ const cv = $('kompass'), fing = new Map(); let tipp = null, griff = null;
  cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId); } catch (x) { } fing.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fing.size === 1) tipp = { weg: 0, x: e.clientX, y: e.clientY }; else { tipp = null; const [a, b] = [...fing.values()]; griff = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: KZ().z }; } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { S.lichtVor = radarOrt(e); if (!TOUCH && darfGebiet()) S.wahlW = Math.atan2(S.lichtVor[1], S.lichtVor[0]); const p = fing.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (fing.size === 1) { if (tipp) tipp.weg = Math.max(tipp.weg, Math.hypot(e.clientX - tipp.x, e.clientY - tipp.y)); /* größte Entfernung vom Startpunkt, nicht der zittrige Gesamtweg eines Fingers */ const k = KZ(); if (k.z > 1 && (!tipp || tipp.weg > 16)) { const f = radarF() / k.z; k.x -= dx * f; k.y -= dy * f; kzGrenze(); } }
    else if (fing.size === 2 && griff) { const [a, b] = [...fing.values()]; kzSetze(griff.z * Math.hypot(a.x - b.x, a.y - b.y) / griff.d, (a.x + b.x) / 2, (a.y + b.y) / 2); } });
  const los = e => { const da = fing.delete(e.pointerId); if (fing.size < 2) griff = null; if (da && e.type === 'pointerup' && tipp && tipp.weg <= 16 && fing.size === 0) kompassTipp(e); if (fing.size === 0) tipp = null; };
  cv.addEventListener('pointerup', los); cv.addEventListener('pointercancel', los); cv.addEventListener('pointerleave', () => { S.lichtVor = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); kzSetze(KZ().z * (e.deltaY < 0 ? 1.25 : .8), e.clientX, e.clientY); }, { passive: false });
  $('kzKn').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; kzSetze(+b.dataset.z ? KZ().z * (+b.dataset.z > 0 ? 1.5 : 1 / 1.5) : 1); ton.klick(); }); }

// ---------------------------------------------------------------- Eingabe
const E = { tasten: new Set(), joy: null, blick: null, zug: null, mx: 0, my: 0, pad: [] };
/* Koop „Spotter": Klicks für Höhe und Seite am Zielfernrohr, Anzeige für beide Rollen */
const spHudEl = document.createElement('div'); spHudEl.id = 'spHud'; spHudEl.hidden = true; document.body.appendChild(spHudEl);
function spKlick(dh, dw) { if (!Z || !Z.sx || Z.sniper !== ich) return; S.eh = klemme((S.eh | 0) + dh, -SPOT.KLICK, SPOT.KLICK); S.ew = klemme((S.ew | 0) + dw, -SPOT.KLICK, SPOT.KLICK); anHost({ t: 'spKlick', eh: S.eh, ew: S.ew, w: profil.waffe || '' }); ton.klick(); }
spHudEl.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b && handyHud() && e.target.closest('.k')) { e.preventDefault(); e.stopPropagation(); spHudEl.classList.toggle('zu'); return; } if (!b) return; e.preventDefault(); e.stopPropagation(); spKlick(+b.dataset.h || 0, +b.dataset.w || 0); });
function spHud() {
  const da = !!Z && !!Z.sx && S.schirm === 'spiel' && Z.phase === 'sniper' && (Z.sniper === ich || istSpotter()); if (spHudEl.hidden === da) spHudEl.hidden = !da; if (!da) return;
  const sx = Z.sx, sn = Z.sniper === ich, vz = v => (v > 0 ? '+' : '') + v, o = turmAuge(), peil = (x, z) => { const g = (Math.round(Math.atan2(x, -z) * 180 / Math.PI) + 360) % 360; return String(g).padStart(3, '0') + '°'; };
  let h = `<div class="k">${sn ? W('ZIELFERNROHR', 'SCOPE') : W('FERNGLAS · SPOTTER', 'BINOCULARS · SPOTTER')}</div>`;
  h += `<div class="z gross">${W('HÖHE', 'ELEV')} <b>${vz(sn ? S.eh | 0 : sx.eh)}</b> · ${W('SEITE', 'WIND')} <b>${vz(sn ? S.ew | 0 : sx.ew)}</b></div>`;
  if (sn) h += `<div class="kn"><button data-h="1">${W('Höhe', 'Elev')} +</button><button data-h="-1">${W('Höhe', 'Elev')} −</button><button data-w="-1">◄ ${W('Seite', 'Wind')}</button><button data-w="1">${W('Seite', 'Wind')} ►</button></div>`;
  if (sx.wd[1] > 0) { const rel = sx.wd[0] - Math.atan2(Math.cos(S.yaw), Math.sin(S.yaw)), quer = Math.sin(rel) * sx.wd[1]; h += `<div class="z">${W('WIND', 'WIND')} <b>${sx.wd[1].toFixed(1)} m/s</b> · ${Math.abs(quer) < .4 ? W('längs', 'along') : quer > 0 ? W('von links', 'from left') : W('von rechts', 'from right')}</div>`; }
  for (const m of sx.mk) h += `<div class="z m">${W('ZIEL', 'TGT')} ${m[0]} · ${peil(m[1], m[2])}${m[3] ? ' · <b>' + m[3] + ' m</b>' : ''}${m[5] != null ? ' → ' + W('Höhe ', 'elev ') + '<b>' + vz(m[5]) + '</b> ' + W('Seite ', 'wind ') + '<b>' + vz(m[6]) + '</b>' : ''}</div>`;
  if (sx.lz) { const dv = sx.lz[0], dh = sx.lz[1], gut = Math.abs(dv) < .2 && Math.abs(dh) < .2; h += `<div class="z ${gut ? 'ok' : 'rot'}">${W('LETZTER SCHUSS', 'LAST SHOT')}: ${gut ? W('sitzt', 'on target') : (Math.abs(dv) >= .2 ? Math.abs(dv).toFixed(1) + ' m ' + (dv < 0 ? W('tief', 'low') : W('hoch', 'high')) + ' ' : '') + (Math.abs(dh) >= .2 ? Math.abs(dh).toFixed(1) + ' m ' + (dh > 0 ? W('rechts', 'right') : W('links', 'left')) : '')}</div>`; }
  h += `<div class="h">${sn ? (sx.auto ? W('Ziel: der Offizier mit rotem Barett. Der Funk-Spotter zeigt mit EINER gelben Säule, wo er ihn zuletzt sah. Pfeiltasten: Höhe und Seite.', 'Target: the officer with the red beret. The radio spotter shows with ONE yellow beam where he last saw him. Arrow keys: elevation and windage.') : W('Dein Spotter sagt Entfernung und Klicks an. Pfeiltasten: einstellen.', 'Your spotter calls range and clicks. Arrow keys: adjust.')) : W('Such den Offizier mit rotem Barett. Klick/Feuer: markieren (höchstens 2 Säulen). Sag dem Sniper Höhe und Seite an.', 'Find the officer with the red beret. Click/fire: mark (2 beams at most). Call elevation and windage to the sniper.')}</div>`;
  if (spHudEl._h !== h) { spHudEl._h = h; spHudEl.innerHTML = h; }
}
addEventListener('keydown', e => {
  if (Z && Z.sx && Z.sniper === ich && Z.phase === 'sniper' && S.schirm === 'spiel' && /^Arrow/.test(e.code)) { spKlick(e.code === 'ArrowUp' ? 1 : e.code === 'ArrowDown' ? -1 : 0, e.code === 'ArrowRight' ? 1 : e.code === 'ArrowLeft' ? -1 : 0); e.preventDefault(); return; }
  if (e.target.tagName === 'INPUT') return; if (e.repeat) return; E.tasten.add(e.code); ton.an();
  if (S.schirm !== 'spiel' || !Z) return;
  if (opui.taste(e)) { if (e.code === 'Space') e.preventDefault(); return; }
  switch (e.code) {
    case 'Equal': case 'NumpadAdd': case 'BracketRight': kamZoom(.8); break; case 'Minus': case 'NumpadSubtract': case 'Slash': kamZoom(1.25); break;
    case 'KeyG': if (kannWerfen()) S.zielStein = true; break;
    case 'KeyR': durchladen(); break;
    case 'KeyQ': if (istSniper()) zoomWeiter(); else rolle(-1); break; case 'KeyE': rolle(1); break; case 'KeyF': feuer(); break; case 'Space': e.preventDefault(); feuer(); break; case 'Escape': break;
    case 'Enter': if (darfGebiet()) waehleGebiet(S.wahlW); else if (Z.phase === 'bewegen') fertig(); else if (Z.phase === 'spawn' && !istSniper()) { anHost({ t: 'spawn', x: (K.R - 8) * Math.cos(S.wahlW), z: (K.R - 8) * Math.sin(S.wahlW) }); ton.klick(); } break;
  }
});
addEventListener('keyup', e => { E.tasten.delete(e.code); if (e.code === 'KeyG' && S.zielStein) { S.zielStein = false; wurf(true); } });
addEventListener('blur', () => { E.tasten.clear(); E.mx = E.my = 0; if (E.joy) { E.joy = null; zeig($('joy'), false); } });
const verlauf = baueVerlauf({ K, W, TRUPP_FARBE, SPIELERFARBEN });
const opG = baueOpGrafik({ THREE, K, hoehe, G: () => G, FARBE: TRUPP_FARBE });
const basisG = baueBasis({ G: () => G, welt: () => welt, mobil: TOUCH }); /* Flugplatz und Figuren des Auftrags „Zielperson" */
const opui = baueOpUI({ S, K, $, W, txt, zeig, ton, hinweis, banner, anHost, hoehe, klemme, wDiff, TOUCH, E, Z: () => Z, ich: () => ich, istSniper, meinSp, nameVon, zeichneKarte, opG: () => opG, THREE, G: () => G, figuren, fx });
const cv = $('c');
cv.addEventListener('contextmenu', e => e.preventDefault());
// Maus einfangen: automatisch beim Phasenwechsel, sonst mit dem ersten Klick (der dann NICHT schießt)
let keinLock = false, klickVersuch = -9, zielZoom = 1;
function fangeMaus(klick = false) { if (TOUCH || keinLock || document.pointerLockElement === cv || !cv.requestPointerLock) return; if (klick) klickVersuch = performance.now(); try { const pr = cv.requestPointerLock(); if (pr && pr.catch) pr.catch(() => { if (klick) keinLock = true; }); } catch (err) { if (klick) keinLock = true; } }
document.addEventListener('pointerlockerror', () => { if (performance.now() - klickVersuch < 800) keinLock = true; });
cv.addEventListener('mousedown', e => {
  if (S.schirm !== 'spiel' || !Z) return;
  const gefangen = document.pointerLockElement === cv, zielt = istSniper() && Z.phase === 'sniper';
  if (Z.phase === 'spawn') return; // bei der Startwahl bleibt der Mauszeiger frei: so lässt sich der Platz beliebig oft neu setzen
  if (e.button === 2) { if (zielt && S.ladeT == null) S.zoom = zielZoom; if (!gefangen) fangeMaus(true); return; }
  if (e.button === 0) { if (!gefangen && !keinLock && cv.requestPointerLock) { fangeMaus(true); return; } feuer(); if (opLauf()) opui.pistole(); }
});
addEventListener('mouseup', e => { if (e.button === 2 && Z && istSniper() && Z.phase === 'sniper') S.zoom = 0; });
function blick(dx, dy, touch) { { const f = EINST.maus * (S.zoom > 0 && istSniper() ? EINST.zoomE : 1); dx *= f; dy *= f; }
  const s = kamModus() === 'frei' ? (touch ? .009 : .0045) : (touch ? .0055 : .0023) * G.kamera.fov / 55;
  S.yaw -= dx * s; S.pitch = klemme(S.pitch - dy * s, -1.45, kamModus() === 'frei' ? 1.2 : .95); S.sx = (S.sx || 0) - dx * .0035; S.sy = (S.sy || 0) - dy * .0035;
}
// Lageansicht auf dem Handy: ein Finger verschiebt, zwei Finger zoomen, drehen und verschieben gleichzeitig
E.finger = new Map();
function fingerZug(e) { const f = E.finger.get(e.pointerId), alt = [...E.finger.values()].map(p => ({ x: p.x, y: p.y })); f.x = e.clientX; f.y = e.clientY; const neu = [...E.finger.values()];
  const mitte = l => [l.reduce((a, p) => a + p.x, 0) / l.length, l.reduce((a, p) => a + p.y, 0) / l.length], [ax, ay] = mitte(alt), [nx, ny] = mitte(neu), k = 45 / innerHeight;
  freiBewege((ny - ay) * k / .63, (nx - ax) * k * FINGER_S, 0);
  if (neu.length >= 2) { const d0 = Math.hypot(alt[0].x - alt[1].x, alt[0].y - alt[1].y), d1 = Math.hypot(neu[0].x - neu[1].x, neu[0].y - neu[1].y); if (d0 > 12 && d1 > 12) S.fZoom = klemme((S.fZoom || 70) * d0 / d1, 18, 190);
    S.yaw += wDiff(Math.atan2(neu[1].y - neu[0].y, neu[1].x - neu[0].x), Math.atan2(alt[1].y - alt[0].y, alt[1].x - alt[0].x)) * FINGER_D; } }
const FINGER_S = -1, FINGER_D = 1;
addEventListener('pointermove', e => { if (E.finger.has(e.pointerId)) { if (kamModus() === 'frei') fingerZug(e); else E.finger.clear(); } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => E.finger.delete(e.pointerId));
cv.addEventListener('pointerdown', e => {
  ton.an();
  const modus = kamModus();
  if (modus === 'frei' && e.pointerType !== 'mouse') { if (E.finger.size < 2) E.finger.set(e.pointerId, { x: e.clientX, y: e.clientY }); return; }
  if (modus === 'ueber' || modus === 'laden') { if (E.zug && !E.zwei) E.zwei = { id: e.pointerId, d: 0 }; else E.zug = { id: e.pointerId, x: e.clientX, y: e.clientY, weg: 0 }; return; }
  if (modus === 'schleicher' && E.blick && e.pointerType !== 'mouse' && !E.zwei && e.clientX >= innerWidth * .42) { E.zwei = { id: e.pointerId, d: 0, blick: true }; return; }
  if (e.pointerType === 'mouse') {
    if (document.pointerLockElement !== cv) E.blick = { id: e.pointerId, x: e.clientX, y: e.clientY, maus: true, weg: 0 };
    return; // Tasten der Maus laufen über mousedown/mouseup, damit Links- und Rechtsklick gleichzeitig gehen
  }
  if (e.clientX < innerWidth * .42 && !E.joy && (modus === 'schleicher' || modus === 'frei')) { E.joy = { id: e.pointerId, x: e.clientX, y: e.clientY }; const j = $('joy'); j.style.left = e.clientX + 'px'; j.style.top = e.clientY + 'px'; zeig(j, true); }
  else if (!E.blick) E.blick = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', e => {
  if (E.zwei && E.zwei.id === e.pointerId && E.zug) { const d = Math.hypot(e.clientX - E.zug.x, e.clientY - E.zug.y); if (E.zwei.d) kamZoom(E.zwei.d / Math.max(20, d)); E.zwei.d = d; E.zug.weg = 99; return; }
  if (E.zug && E.zug.id === e.pointerId) { const dx = e.clientX - E.zug.x, dy = e.clientY - E.zug.y; E.zug.weg += Math.abs(dx) + Math.abs(dy); E.zug.x = e.clientX; E.zug.y = e.clientY; if (S.schirm === 'laden' && S.laden === 'waffe' && !S.visierProbe && (e.buttons === 2 || e.shiftKey)) { const f = (S.lZoom || 2) * .0016; S.lPanX = klemme((S.lPanX || 0) - dx * f, -.9, .9); S.lPanY = klemme((S.lPanY || 0) + dy * f, -.6, .6); return; } if (S.schirm === 'laden' && S.laden === 'waffe' && S.visierProbe) { S.uYaw += dx * .0016; S.vP = klemme((S.vP == null ? -.1 : S.vP) - dy * .0016, -.8, .5); return; } S.uYaw -= dx * .006; if (S.schirm === 'laden' && S.laden === 'waffe') S.lPitch = klemme((S.lPitch || 0) + dy * .005, -.5, 1.2);
    if (S.schirm === 'spiel' && !E.zwei && S.uZoom < .98 && Z && Z.phase !== 'spawn') { const v = dy * .22 * S.uZoom; S.ux = klemme(S.ux + Math.cos(S.uYaw) * v, -K.R, K.R); S.uz = klemme(S.uz + Math.sin(S.uYaw) * v, -K.R, K.R); } return; }
  if (E.joy && E.joy.id === e.pointerId) { const dx = e.clientX - E.joy.x, dy = e.clientY - E.joy.y, l = Math.hypot(dx, dy), m = Math.min(1, l / 48); E.mx = l ? dx / l * m : 0; E.my = l ? -dy / l * m : 0; $('joy').firstElementChild.style.transform = `translate(${E.mx * 32}px,${-E.my * 32}px)`; return; }
  if (E.zwei && E.zwei.blick && E.zwei.id === e.pointerId && E.blick) { const d = Math.hypot(e.clientX - E.blick.x, e.clientY - E.blick.y); if (E.zwei.d) kamZoom(E.zwei.d / Math.max(20, d)); E.zwei.d = d; return; }
  if (E.blick && E.blick.id === e.pointerId && document.pointerLockElement !== cv) { const dx = e.clientX - E.blick.x, dy = e.clientY - E.blick.y; E.blick.weg = (E.blick.weg || 0) + Math.abs(dx) + Math.abs(dy); blick(dx, dy, !E.blick.maus); E.blick.x = e.clientX; E.blick.y = e.clientY; }
});
document.addEventListener('mousemove', e => { if (document.pointerLockElement === cv) blick(e.movementX, e.movementY, false); else if (!E.blick && !E.zug && e.target === cv && S.schirm === 'spiel') { const m = kamModus(); if (m === 'sniper' || m === 'schleicher' || m === 'frei') blick(e.movementX || 0, e.movementY || 0, false); } });
/* Abgebrochene Berührung (Anruf, Systemgeste, Mitteilungszentrale): nur loslassen, niemals als Tipp werten */
const los = e => {
  if (E.zwei && E.zwei.id === e.pointerId) { E.zwei = null; return; }
  if (E.zug && E.zug.id === e.pointerId) { if (e.type !== 'pointercancel' && E.zug.weg < 10 && S.schirm === 'spiel') tippe(e.clientX, e.clientY); E.zug = null; E.zwei = null; }
  if (E.joy && E.joy.id === e.pointerId) { E.joy = null; E.mx = E.my = 0; zeig($('joy'), false); $('joy').firstElementChild.style.transform = ''; }
  if (E.blick && E.blick.id === e.pointerId) E.blick = null;
};
addEventListener('pointerup', los); addEventListener('pointercancel', los);
/* Alles loslassen: bei Hintergrundwechsel, Drehen des Geräts und Kartenwechsel, sonst läuft die Figur mit hängendem Joystick weiter */
function eingabenLos() { E.tasten.clear(); E.finger.clear(); E.zug = E.zwei = E.blick = null; E.joy = null; E.mx = E.my = 0; if (S.zielStein) S.zielStein = false; const j = $('joy'); if (j) { zeig(j, false); j.firstElementChild.style.transform = ''; } }
addEventListener('orientationchange', eingabenLos);
/* Hintergrund und Rückkehr (Safari sperrt, wechselt die App oder holt die Seite aus dem Speicher zurück) */
function zurueck() { letzte = performance.now(); bild.vor = letzte; regler.neu(); ton.wach(); const p = netz.peer; try { if (p && p.disconnected && !p.destroyed) p.reconnect(); } catch (e) { console.warn('Wiederverbinden', e); }
  if (!istHost && netz.zumHost && !BC) { const t = netz.letzt || 0; setTimeout(() => { if (!istHost && netz.zumHost && (netz.letzt || 0) === t && !document.hidden) hinweis(W('Keine Daten vom Host. Die Verbindung könnte abgebrochen sein.', 'No data from the host. The connection may be lost.')); }, 7000); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { eingabenLos(); ton.pause(); } else zurueck(); });
addEventListener('pageshow', e => { if (e.persisted) zurueck(); });
/* Safari nimmt einer Seite bei Speichermangel die Grafik weg. preventDefault erlaubt die Rückgabe; danach wird die aktuelle Karte neu aufgebaut. */
{ const kv = document.createElement('div'); kv.id = 'kontext'; kv.hidden = true; kv.style.cssText = 'position:fixed;inset:0;z-index:90;display:grid;place-items:center;background:#07090ae6;color:#e6eef2;font:600 15px system-ui,sans-serif;text-align:center;padding:24px'; document.body.appendChild(kv); let verloren = 0;
  const zeigeK = an => { kv.hidden = !an; kv.style.display = an ? 'grid' : 'none'; }; zeigeK(false);
  $('c').addEventListener('webglcontextlost', e => { e.preventDefault(); verloren++; S.kontextWeg = true; kv.textContent = W('Die Grafik wurde vom Gerät unterbrochen und wird neu geladen …', 'The device interrupted the graphics. Reloading …'); zeigeK(true); if (TOUCH) speicher.set('st_scharf', '0'); });
  $('c').addEventListener('webglcontextrestored', () => { S.kontextWeg = false; setTimeout(() => { try { baueNeu(aktKarte, aktRinge, aktSeed); texte(); } catch (e) { console.warn('Neuaufbau nach Kontextverlust', e); } zeigeK(false); }, 60); });
  kv.addEventListener('click', () => { if (S.kontextWeg && verloren) location.reload(); }); }
function freiBewege(vor, seit, hoch) { const fx = Math.sin(S.yaw), fz = Math.cos(S.yaw), tempo = (S.fZoom || 70) / 45; S.fx += (fx * vor - fz * seit) * tempo; S.fz += (fz * vor + fx * seit) * tempo; S.fZoom = klemme((S.fZoom || 70) - hoch * 2.2, 18, 190); const r = Math.hypot(S.fx, S.fz), mx = K.R + 45; if (r > mx) { S.fx *= mx / r; S.fz *= mx / r; } S.fy = klemme(S.fy, hoehe(S.fx, S.fz) + .8, 70); }
function kamZoom(f) { const m = kamModus(); if (m === 'laden') S.lZoom = klemme((S.lZoom || 2.1) * f, .45, 5); else if (m === 'ueber') S.uZoom = klemme(S.uZoom * f, .16, 2.2); else if (m === 'schleicher') S.kDist = klemme(S.kDist * f, .6, 3.2); else if (m === 'frei') S.fZoom = klemme((S.fZoom || 70) * f, 18, 190); }
cv.addEventListener('wheel', e => { const m = kamModus(); if (m === 'sniper') { const z = klemme(zielZoom + (e.deltaY < 0 ? 1 : -1), 1, 2); if (z !== zielZoom) { zielZoom = z; ton.klick(); } if (S.zoom > 0) S.zoom = zielZoom; } else kamZoom(e.deltaY < 0 ? .88 : 1.14); }, { passive: true });

const strahler = new THREE.Raycaster(), v2 = new THREE.Vector2();
function tippe(cx, cy) {
  const me = meinSp();
  if (!Z || Z.phase !== 'spawn' || istSniper() || !me || me.zu) return;
  v2.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); strahler.setFromCamera(v2, G.kamera);
  const o = strahler.ray.origin, d = strahler.ray.direction;
  for (let s = 0; s < 900; s += .5) {
    const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s;
    if (y < hoehe(x, z)) { if (Math.hypot(x, z) < K.R + 25) { S.wahlW = Math.atan2(z, x); anHost({ t: 'spawn', x, z }); ton.klick(); } return; }
  }
}
function gamepad(dt) {
  const gp = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find(g => g && g.connected); if (!gp) return [0, 0];
  const tot = v => Math.abs(v) < .18 ? 0 : v, b = gp.buttons.map(x => x.pressed), neu = i => b[i] && !E.pad[i];
  blick(tot(gp.axes[2] || 0) * 900 * dt, tot(gp.axes[3] || 0) * 700 * dt, false);
  if (S.schirm === 'spiel' && Z) {
    if (neu(0)) { if (darfGebiet()) waehleGebiet(S.wahlW); else if (Z.phase === 'spawn' && !istSniper()) anHost({ t: 'spawn', x: (K.R - 8) * Math.cos(S.wahlW), z: (K.R - 8) * Math.sin(S.wahlW) }); }
    if (neu(5)) { S.schnell = !S.schnell; ton.klick(); } if (neu(7)) feuer(); if (neu(6)) zoomWeiter(); if (neu(9)) fertig();
  }
  E.pad = b; return [tot(gp.axes[0] || 0), -tot(gp.axes[1] || 0)];
}

// ---------------------------------------------------------------- Kamera
function kamModus() {
  if (S.schirm === 'laden') return 'laden';
  if (!Z || S.schirm !== 'spiel') return 'ueber';
  const p = Z.phase, me = meinSp();
  if (p === 'spawn') return 'ueber';
  if (istSniper()) return p === 'sniper' ? 'sniper' : 'ueber';
  if (!me || me.zu || !me.l) return 'frei';
  return 'schleicher';
}
const FOV = [55, 20, 7.5], FOVF = [16, 5, 2]; /* Fernstellung: 3×, 11× und 27× */
// Wer durch Schlamm, Schnee oder Sand kriecht, wird davon nach und nach eingefärbt (jeder Rechner zählt das für die Figuren, die er sieht)
const SCHMUTZ = { schlamm: new THREE.Color(.3, .21, .13), winter: new THREE.Color(1.55, 1.6, 1.68), steppe: new THREE.Color(1.15, .98, .7), wald: new THREE.Color(.5, .42, .3) };
function schmutzTick(f, weg) { if (!Z || Z.phase === 'spawn' || Z.phase === 'lobby') { if (f.schmutz) { f.schmutz = 0; f.schmutzAlt = -1; } else return; }
  const nass = Z ? Z.na || 0 : 0, art = nass > .15 ? 'schlamm' : aktKarte === 'winter' ? 'winter' : aktKarte === 'steppe' ? 'steppe' : 'wald', rate = art === 'schlamm' ? .035 * (.4 + nass) : art === 'winter' ? .022 : art === 'steppe' ? .016 : .006;
  if (weg > 0 && f.lebt && f.h !== 2) { f.schmutz = Math.min(1, (f.schmutz || 0) + weg * rate); f.schmutzArt = art; }
  const st = Math.round((f.schmutz || 0) * 40) / 40; if (st === f.schmutzAlt && f.schmutzFig === f.fig) return; f.schmutzAlt = st; if (f.schmutzFig !== f.fig) { f.schmutzFig = f.fig; f.schmutzMat = []; f.fig.grp.traverse(o => { if (o.isMesh && o.material && o.material.color) f.schmutzMat.push([o.material, o.material.color.clone()]); }); }
  const ziel = SCHMUTZ[f.schmutzArt || art], k = st * (f.schmutzArt === 'schlamm' ? .72 : .5); for (const [m, c0] of f.schmutzMat) m.color.copy(c0).lerp(ziel, k); }
function visierTick(modus) {
  const visierProbe = modus === 'laden' && S.laden === 'waffe' && !!S.visierProbe; zeig($('visier'), modus === 'sniper' || visierProbe);
  { const v = $('visier'), ziel = visierProbe ? document.body : $('hud'); if (v.parentNode !== ziel) { if (visierProbe) document.body.insertBefore(v, $('laden')); else ziel.insertBefore(v, ziel.firstChild); } } // im Waffentisch liegt das Zielfernrohr über dem Bild, obwohl die Spielanzeige aus ist
  if (modus === 'sniper' || visierProbe) { const v = $('visier'), zo = visierProbe ? 1 : S.zoom; v.classList.toggle('nah', zo === 0); for (const el of v.children) if (!el.classList.contains('punkt')) el.style.visibility = zo > 0 ? '' : 'hidden'; zeig(v.querySelector('.punkt'), zo === 0); const r0 = S.zoom === 2 ? (TOUCH ? 49 : 36) : (TOUCH ? 70 : 62); S.sx = (S.sx || 0) * .9; S.sy = (S.sy || 0) * .9; const tempo = Math.min(1, Math.hypot(S.sx, S.sy)); v.style.setProperty('--r0', r0 + 'vmin'); v.style.setProperty('--r', r0 * (1 - tempo * .22) + 'vmin'); v.style.setProperty('--gx', 50 + klemme(S.sx, -1, 1) * 12 + '%'); v.style.setProperty('--gy', 50 + klemme(S.sy, -1, 1) * 12 + '%'); }
}
function kamera(dt, modus) {
  const k = G.kamera; let fov = 55;
  if (gewehr) gewehr.visible = false;
  if (vorschau) vorschau.grp.visible = false;
  if (modus === 'laden') {
    if (S.laden === 'anzug') {
      const px = 0, pz = 0, py = K.TURM + .08, hy = S.liegend ? .3 : .95, d = S.liegend ? 3.3 : 3.6;
      vorschau.grp.visible = true; if (vorschau.tarnung) vorschau.tarnung(.18); /* im Spind zählt die gewählte Farbe */ vorschau.haltung(window.__vh ?? (S.liegend ? 0 : 2)); vorschau.animiere(window.__vdt ?? dt, window.__vv ?? (S.liegend ? .9 : 0)); /* __vh/__vv/__vdt: Haltung und Tempo für Testbilder */
      vorschau.grp.rotation.y = S.liegend ? .8 : 0; k.position.set(px + Math.cos(S.uYaw) * d, py + hy + (S.liegend ? 1.7 : .5), pz + Math.sin(S.uYaw) * d); k.lookAt(px, py + hy, pz); fov = 45;
    } else {
      const sc = G._n.schuetze, sm = schuetzenModell; sc.position.x = sc.position.z = 0;
      if (S.visierProbe) { const o = turmAuge(), w = S.uYaw, pp = klemme(S.vP == null ? -.1 : S.vP, -.8, .5), cp = Math.cos(pp); k.position.set(o[0], o[1], o[2]); k.lookAt(o[0] + Math.cos(w) * cp, o[1] + Math.sin(pp), o[2] + Math.sin(w) * cp); fov = FOV[1]; sc.visible = false; }
      else { const ziel = fv.set(0, K.TURM + 1.45, 0); if (sm && sm.waffe) { sc.updateMatrixWorld(true); sm.waffe.getWorldPosition(ziel); }
        const d = S.lZoom || 2.1, pt = klemme(S.lPitch || 0, -.5, 1.2), cy = Math.cos(pt), rx = -Math.sin(S.uYaw), rz = Math.cos(S.uYaw); ziel.x += rx * (S.lPanX || 0); ziel.z += rz * (S.lPanX || 0); ziel.y += S.lPanY || 0;
        k.position.set(ziel.x + Math.cos(S.uYaw) * cy * d, ziel.y + Math.sin(pt) * d, ziel.z + Math.sin(S.uYaw) * cy * d); k.lookAt(ziel); fov = 40; }
    }
  } else if (modus === 'ueber' && opG.anflug && opG.anflug()) {
    /* Anflug zum Absprungpunkt: Blick von hinten oben auf den eigenen Hubschrauber */
    const af = opG.anflug(), rx = Math.sin(af.w), rz = Math.cos(af.w); k.position.set(af.x - rx * 17 + rz * 3, af.y + 6.5, af.z - rz * 17 - rx * 3); k.lookAt(af.x + rx * 45, af.y - 16, af.z + rz * 45); fov = 62;
    if (!S.afDa) { S.afDa = true; hinweis(W('ANFLUG: Der Hubschrauber bringt euren Trupp zum Landepunkt. Dort seilt ihr euch ab.', 'APPROACH: the helicopter takes your squad to the landing point. You fast-rope down there.'), 6); }
  } else if (modus === 'ueber') {
    S.afDa = false;
    if (S.schirm !== 'spiel' && S.schirm !== 'laden') S.uYaw += dt * .04;
    const frei = S.schirm === 'spiel', zm = frei ? S.uZoom : 1, weit = Math.max(1, 1.25 / k.aspect), r = K.R * 1.42 * weit * zm, y = K.R * 1.2 * weit * zm;
    if (!frei || zm > .98) { S.ux *= .9; S.uz *= .9; }
    const tx = frei ? S.ux : 0, tz = frei ? S.uz : 0;
    k.position.set(tx + Math.cos(S.uYaw) * r, Math.max(y, hoehe(tx, tz) + 4), tz + Math.sin(S.uYaw) * r); k.lookAt(tx, hoehe(tx, tz), tz); fov = 50;
  } else if (modus === 'frei') {
    // Zuschauer: isometrische Lageansicht. Schräg von oben mit sehr engem Blickwinkel, WASD verschiebt, Maus dreht, Mausrad zoomt
    if (!S.fInit) { S.fInit = true; const r0 = Math.hypot(S.x, S.z); if (r0 > 5) { S.fx = S.x * .8; S.fz = S.z * .8; } else { S.fx = 0; S.fz = 0; } S.fZoom = 70; S.yaw = r0 > 5 ? Math.atan2(-S.fx, -S.fz) : .7; }
    { const el = .68, fovI = 15, dist = (S.fZoom || 70) / (2 * Math.tan(fovI * Math.PI / 360)), ce = Math.cos(el), gy = hoehe(S.fx, S.fz); k.position.set(S.fx - Math.sin(S.yaw) * ce * dist, gy + Math.sin(el) * dist, S.fz - Math.cos(S.yaw) * ce * dist); k.lookAt(S.fx, gy + 1, S.fz); fov = fovI; }
  } else if (modus === 'sniper') {
    const o = turmAuge(); o[0] += S.tx || 0; o[2] += S.tz || 0; fov = (K.FERN ? FOVF : FOV)[S.zoom];
    const sw = (S.zoom === 2 ? .0022 : S.zoom === 1 ? .001 : 0) * (K.FERN ? .22 : 1), yaw = S.yaw + Math.sin(S.zeit * .9) * sw + Math.sin(S.zeit * 2.3) * sw * .4, pit = S.pitch + Math.cos(S.zeit * 1.1) * sw;
    k.position.set(o[0], o[1], o[2]); k.lookAt(o[0] + Math.sin(yaw) * Math.cos(pit), o[1] + Math.sin(pit), o[2] + Math.cos(yaw) * Math.cos(pit));
    S.kick = (S.kick || 0) * Math.exp(-dt * 9);
    if (S.zoom === 0) { gewehr.visible = true; if (gewehr.userData.modell) gewehr.position.set(.21, -.235 + S.kick * .02, -.3 + S.kick * .09); else gewehr.position.set(.17, -.19 + S.kick * .02, -.5 + S.kick * .09); gewehr.rotation.set(.02 + S.kick * .09, .06, 0); gewehr.scale.setScalar(1); }
    if (S.ladeT != null) { const lt = (S.zeit - S.ladeT) / (LADEZEIT[profil.waffe.w] || 1.1); if (lt >= 1) { S.ladeT = null; S.geladen = true; knopfKey = ''; } else { const a = Math.sin(lt * Math.PI), ruck = Math.sin(Math.min(1, lt * 2) * Math.PI); gewehr.rotation.z = -a * .55; gewehr.rotation.x += a * .16; gewehr.position.z += ruck * .07; gewehr.position.y -= a * .03; } }
  } else {
    /* Verfolgerkamera wie in einem Third-Person-Spiel: Sie schaut in Blickrichtung über die Schulter nach vorn (nicht mehr auf die Figur hinab), die Maus dreht frei nach oben und unten. Mit gezogener Pistole rückt sie nah an die Schulter. */
    const eigF = figuren.get(ich), luftY = opLauf() && eigF && eigF.luft > 0 ? seilH(eigF.luft) : 0, steht = S.h === 2, duckt = S.h === 3, zielt = opLauf() && !!(opui.zielt && opui.zielt());
    const fx = Math.sin(S.yaw), fz = Math.cos(S.yaw), sp = Math.sin(S.pitch), cp = Math.cos(S.pitch), by = hoehe(S.x, S.z) + luftY, ay = by + (steht ? 1.55 : duckt ? 1.12 : .62);
    const rueck = zielt ? (steht ? 1.9 : duckt ? 1.6 : 1.25) : (steht ? 4.4 : duckt ? 3.8 : 3.3) * S.kDist, seite = zielt ? .42 : steht || duckt ? .3 : .12, hochV = zielt ? .3 : steht || duckt ? .35 : .55;
    let px = S.x - fx * cp * rueck - fz * seite, pz = S.z - fz * cp * rueck + fx * seite, py = ay + hochV - sp * rueck; const bodenK = hoehe(px, pz); py = Math.max(py, bodenK + .3);
    k.position.set(px, py, pz); k.lookAt(px + fx * cp * 30, py + sp * 30, pz + fz * cp * 30); if (zielt) S.rot += wDiff(S.yaw, S.rot) * Math.min(1, dt * 12);
    { /* Blätter und Äste zwischen Kamera und Figur ausblenden: die vordere Schnittebene rückt bis kurz vor die Figur, aber nie so weit, dass sie den Boden am unteren Bildrand anschneidet */
      const unten = -S.pitch + k.fov * Math.PI / 360, hk = py - bodenK, bisBoden = unten > .05 ? hk / Math.sin(Math.min(1.5, unten)) : 99, nah = klemme(Math.min(rueck - (S.h === 0 ? .9 : .75), bisBoden * .8), .1, 6); if (Math.abs(k.near - nah) > .02) { k.near = nah; k.updateProjectionMatrix(); } }
  }
  if (modus !== 'schleicher' && k.near !== .1) { k.near = .1; k.updateProjectionMatrix(); }
  { /* Spind und Waffentisch: Das Motiv gehört in die freie Fläche neben oder über der Karte, nicht hinter sie */
    const lad = modus === 'laden' && !S.visierProbe; let ox = 0, oy = 0;
    if (lad) { const r = $('laden').firstElementChild.getBoundingClientRect(), W0 = innerWidth, H0 = innerHeight; if (r.width > W0 * .75) oy = Math.round((H0 - Math.max(0, r.top)) / 2 * .92); else ox = Math.round((W0 - Math.max(0, r.left)) / 2 * .92); }
    if (ox !== (S.voX | 0) || oy !== (S.voY | 0) || (lad && (S.voW !== innerWidth || S.voH !== innerHeight))) { S.voX = ox; S.voY = oy; S.voW = innerWidth; S.voH = innerHeight; if (ox || oy) k.setViewOffset(innerWidth, innerHeight, ox, oy, innerWidth, innerHeight); else k.clearViewOffset(); } }
  if (Math.abs(k.fov - fov) > .01) { k.fov += (fov - k.fov) * Math.min(1, dt * 12); k.updateProjectionMatrix(); }
}

// ---------------------------------------------------------------- Karten
$('blindWerkzeug').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { S.werkzeug = b.dataset.w; ton.klick(); } });
/* Grundriss, Raster, Ringe, Gebiete und Beschriftung ändern sich selten: einmal in eine eigene Fläche zeichnen, danach nur noch kopieren. Beim Hineinzoomen wird direkt gezeichnet, damit die Linien scharf bleiben. */
const karteFest = new Map();
function zeichneFest(g, w) { const m = w / 2, s = (m - 8) / K.R, gross = w >= 400, mono = px => `700 ${Math.round(px)}px ui-monospace,Menlo,Consolas,monospace`;
  g.clearRect(0, 0, w, w); g.setLineDash([]);
  g.beginPath(); g.arc(m, m, m - 2, 0, 7); g.fillStyle = 'rgba(9,12,14,.88)'; g.fill();
  if (gross) { g.save(); g.beginPath(); g.arc(m, m, K.R * s, 0, 7); g.clip(); g.fillStyle = '#9fb3bd22'; for (let x = (m % 16); x < w; x += 16) for (let y = (m % 16); y < w; y += 16) g.fillRect(x, y, 1.5, 1.5); g.restore(); } // Punktraster wie auf einem Lagebildschirm
  g.strokeStyle = '#9fb3bd3a'; g.lineWidth = 1; g.beginPath(); g.moveTo(m, 6); g.lineTo(m, w - 6); g.moveTo(6, m); g.lineTo(w - 6, m); g.stroke();
  for (const r of [K.R, ...K.GR]) { g.beginPath(); g.arc(m, m, r * s, 0, 7); g.strokeStyle = r === K.R ? '#e6eef2dd' : '#9fb3bd77'; g.lineWidth = r === K.R ? 2 : 1.2; g.stroke(); }
  if (gross) { g.strokeStyle = '#e6eef2aa'; g.lineWidth = 1.5; for (let d = 0; d < 360; d += 10) { const a = d * Math.PI / 180, l = d % 30 === 0 ? w / 46 : w / 90, r0 = K.R * s; g.beginPath(); g.moveTo(m + Math.sin(a) * r0, m - Math.cos(a) * r0); g.lineTo(m + Math.sin(a) * (r0 - l), m - Math.cos(a) * (r0 - l)); g.stroke(); } }
  [Z.sek, Z.sek2, Z.sek3, Z.sek4].forEach((se, nr) => { if (se == null) return; const a0 = se - K.SEK / 2, a1 = se + K.SEK / 2; g.save(); g.beginPath(); g.moveTo(m, m); g.arc(m, m, K.R * s, a0, a1); g.closePath(); const sperrF = nr >= 2 && opLauf(); g.fillStyle = sperrF ? '#e2452f66' : '#ff9d2e4d'; g.fill(); g.strokeStyle = sperrF ? '#ff6a50' : '#ffb347'; g.lineWidth = 1.5; g.stroke(); g.clip();
    { const q = gross ? w / 22 : w / 12, k = q * .22; g.lineWidth = gross ? 2 : 1.2;
      if (sperrF) { g.strokeStyle = '#ff8d78cc'; for (let x = (m % q) - q; x < w + q; x += q) for (let y = (m % q) - q; y < w + q; y += q) { g.beginPath(); g.moveTo(x - k, y - k); g.lineTo(x + k, y + k); g.moveTo(x + k, y - k); g.lineTo(x - k, y + k); g.stroke(); } } // Sperrgebiet: Kreuze
      else { g.strokeStyle = '#ffc266cc'; g.fillStyle = '#ffc266cc'; const a = k * 1.5; for (let x = (m % q) - q, i = 0; x < w + q; x += q * 1.25, i++) for (let y = (m % q) - q + (i % 2) * q * .5; y < w + q; y += q) { g.beginPath(); g.moveTo(x - a, y); g.quadraticCurveTo(x, y - a * .95, x + a, y); g.quadraticCurveTo(x, y + a * .95, x - a, y); g.stroke(); g.beginPath(); g.arc(x, y, a * .3, 0, 7); g.fill(); } } } g.restore(); // überwachter Bereich: Augen
    if (gross) { g.save(); g.translate(m + Math.cos(se) * K.R * s * .6, m + Math.sin(se) * K.R * s * .6); let wi = se; if (Math.cos(wi) < 0) wi += Math.PI; g.rotate(wi); g.font = mono(w / 58); g.textAlign = 'center'; g.textBaseline = 'middle'; const tx = Z.mo && nr >= 2 ? W('SPERRGEBIET', 'NO-GO AREA') : W('ÜBERWACHTER BEREICH ', 'WATCHED AREA ') + '0' + (nr + 1), tw = g.measureText(tx).width + 10; g.fillStyle = Z.mo && nr >= 2 ? 'rgba(40,8,6,.85)' : 'rgba(38,22,4,.85)'; g.fillRect(-tw / 2, -w / 80, tw, w / 40); g.fillStyle = Z.mo && nr >= 2 ? '#ffb3a4' : '#ffd9a0'; g.fillText(tx, 0, 1); g.restore(); } }); // Schrift liegt quer im Keil
  g.fillStyle = '#ff5a3c'; g.fillRect(m - 5, m - 5, 10, 10); g.strokeStyle = '#ff5a3c'; g.lineWidth = 1.5; g.strokeRect(m - 9, m - 9, 18, 18);
  g.fillStyle = '#fff'; g.font = `800 ${Math.round(w / (gross ? 17 : 12))}px "Saira Condensed",system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const rd = w / (gross ? 22 : 16); g.fillText('N', m, rd); g.fillText('S', m, w - rd); g.fillText(W('O', 'E'), w - rd, m); g.fillText('W', rd, m);
  if (gross) { g.font = mono(w / 40); g.fillStyle = '#b8c7cecc'; const rl = [K.R, ...K.GR, K.INNEN], n = rl.length - 1; for (let i = 0; i < n; i++) { const rm = (rl[i] + rl[i + 1]) / 2 * s; g.fillText('Z' + (i + 1), m + rm * .7071, m - rm * .7071); } g.fillStyle = '#ffd96a'; g.fillText(W('TURM', 'TOWER'), m, m + w / 26); }
}
function festeKarte(w) { const key = [w, K.R, K.GR, Z.sek, Z.sek2, Z.sek3, Z.sek4, opLauf(), Z.mo, sprache].join('|'); let e = karteFest.get(w); if (!e) { e = { c: document.createElement('canvas'), key: '' }; e.c.width = e.c.height = w; karteFest.set(w, e); if (karteFest.size > 4) { const alt = karteFest.keys().next().value; karteFest.get(alt).c.width = 1; karteFest.delete(alt); } } if (e.key !== key) { e.key = key; zeichneFest(e.c.getContext('2d'), w); } return e.c; }
function zeichneKarte(c, mitSpielern, direkt) {
  const g = c.getContext('2d'), w = c.width, m = w / 2, s = (m - 8) / K.R, gross = w >= 400, mono = px => `700 ${Math.round(px)}px ui-monospace,Menlo,Consolas,monospace`;
  const peilung = (x, z) => String(Math.round((Math.atan2(x, -z) * 180 / Math.PI + 360) % 360) % 360).padStart(3, '0') + '° ' + String(Math.round(Math.hypot(x, z))).padStart(3, '0') + 'M';
  const etikett = (x, y, text, farbe) => { g.font = mono(w / 46); const tw = g.measureText(text).width + w / 50, th = w / 32; x = Math.max(4, Math.min(w - tw - 4, x)); y = Math.max(4, Math.min(w - th - 4, y)); g.fillStyle = 'rgba(8,10,12,.86)'; g.fillRect(x, y, tw, th); g.fillStyle = farbe; g.fillRect(x, y, 3, th); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, x + w / 100 + 3, y + th / 2 + 1); g.textAlign = 'center'; };
  if (direkt) zeichneFest(g, w); else { g.clearRect(0, 0, w, w); g.drawImage(festeKarte(w), 0, 0); } g.setLineDash([]);
  (Z.li || []).forEach((l, i) => { if (gross && S.lichtZug === i) return; const px = m + l[0] * s, pz = m + l[1] * s; g.beginPath(); g.moveTo(m, m); g.lineTo(px, pz); g.strokeStyle = '#fff3a055'; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(px, pz, 19 * s, 0, 7); g.fillStyle = '#fff3a040'; g.fill(); g.strokeStyle = '#fff3a0'; g.lineWidth = 2; g.stroke(); if (gross) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = mono(w / 66); g.fillStyle = '#fffbe0'; g.fillText('SPOTLIGHT 0' + (i + 1) + (l[2] ? ' ▪' : ''), px, pz - w / 110); g.font = mono(w / 76); g.fillStyle = '#fff3a0cc'; g.fillText(peilung(l[0], l[1]), px, pz + w / 80); } }); // zwei Zeilen im Lichtkreis
  (Z.mi || []).forEach((mn, i) => { const px = m + mn[0] * s, pz = m + mn[1] * s, r = gross ? w / 90 : w / 60; g.fillStyle = '#0b0d0e'; g.strokeStyle = '#ffb300'; g.lineWidth = 2; g.beginPath(); g.moveTo(px, pz - r * 1.5); g.lineTo(px + r * 1.5, pz); g.lineTo(px, pz + r * 1.5); g.lineTo(px - r * 1.5, pz); g.closePath(); g.fill(); g.stroke(); if (gross) { g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = mono(w / 70); g.fillStyle = '#ffb300'; g.fillText('MINE ' + String(i + 1).padStart(2, '0'), px + r * 2.2, pz - w / 130); g.font = mono(w / 82); g.fillStyle = '#ffb300bb'; g.fillText(peilung(mn[0], mn[1]), px + r * 2.2, pz + w / 110); g.textAlign = 'center'; } });
  g.textBaseline = 'alphabetic';
  if (!mitSpielern) return;
  if (opLauf() && !gross && !istSniper()) opui.miniKarte(g, m, s);
  const me = meinSp();
  if (Z.phase === 'sniper' && !istSniper() && (!me || !me.l || me.zu)) { g.beginPath(); g.moveTo(m, m); g.arc(m, m, K.R * s, S.bw - S.bf, S.bw + S.bf); g.closePath(); g.fillStyle = '#ffe06655'; g.fill(); g.strokeStyle = '#ffe066'; g.lineWidth = 2; g.stroke(); }
  if (me && me.l && Z.phase === 'bewegen') { g.beginPath(); g.arc(m, m, minRadius(Z.runde, me.zs) * s, 0, 7); g.strokeStyle = '#ffd24a'; g.lineWidth = 3; g.setLineDash([8, 6]); g.stroke(); g.setLineDash([]); }
  Z.sp.forEach((p, i) => {
    if (p.id === Z.sniper || p.zu) return; const eigen = p.id === ich, lokal = eigen && p.l && (Z.phase === 'bewegen' || Z.phase === 'sniper'), x = lokal ? S.x : p.x, z = lokal ? S.z : p.z; if (x == null) return;
    const px = m + x * s, pz = m + z * s;
    if (eigen) { // eigene Position: pulsierender Ring und weißer Pfeil in Blickrichtung
      const puls = (S.zeit * 1.2) % 1, rot = lokal ? S.rot : (p.r || 0); g.beginPath(); g.arc(px, pz, w / 22 + puls * w / 14, 0, 7); g.strokeStyle = `rgba(255,255,255,${.9 - puls * .9})`; g.lineWidth = 3; g.stroke();
      g.save(); g.translate(px, pz); g.rotate(Math.atan2(Math.cos(rot), Math.sin(rot)) + Math.PI / 2); const q = w / 17; g.beginPath(); g.moveTo(0, -q * 1.35); g.lineTo(q * .85, q); g.lineTo(0, q * .5); g.lineTo(-q * .85, q); g.closePath(); g.fillStyle = p.l ? '#fff' : '#999'; g.fill(); g.lineWidth = 3; g.strokeStyle = opLauf() && p.tr >= 0 ? TRUPP_FARBE[p.tr] : '#000'; g.stroke(); g.restore();
    } else { g.beginPath(); g.arc(px, pz, Math.max(6, w / 46), 0, 7); g.fillStyle = !p.l ? '#777' : opLauf() && p.tr >= 0 ? TRUPP_FARBE[p.tr] : SPIELERFARBEN[i % 8]; g.fill(); if (opLauf()) { g.lineWidth = 1.5; g.strokeStyle = '#0b0d0e'; g.stroke(); } }
  });
}
function zeichneKompass() {
  const c = $('kompass'); { /* auf großen Bildschirmen wird die Karte groß gezeigt: dann auch schärfer zeichnen */ const soll = !TOUCH && innerWidth >= 1100 && innerHeight >= 640 ? 1400 : TOUCH ? Math.min(840, Math.max(420, Math.round((S.kompB || (S.kompB = c.clientWidth || 280)) * Math.min(3, dpr()) / 20) * 20)) : 840; if (c.width !== soll) c.width = c.height = soll; } const g = c.getContext('2d'), m = c.width / 2, kz = KZ();
  if (!Z || !(Z.phase === 'spawn' || Z.phase === 'bewegen')) { kz.z = 1; kz.x = kz.y = 0; } zeig($('kzKn'), !!Z && istSniper() && Z.phase === 'spawn' && opLauf()); if ($('kzKn')._z !== kz.z) { $('kzKn')._z = kz.z; $('kzKn').lastElementChild.textContent = kz.z > 1 ? '1:1 · ' + kz.z.toFixed(1) + '×' : '1:1'; }
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.width); g.save(); if (kz.z > 1) { const sk = (m - 8) / K.R; g.beginPath(); g.arc(m, m, m - 1, 0, 7); g.clip(); g.translate(m, m); g.scale(kz.z, kz.z); g.translate(-m - kz.x * sk, -m - kz.y * sk); }
  zeichneKarte(c, false, kz.z > 1);
  { const sk0 = (m - 8) / K.R, a = (S.zeit * 1.15) % 6.2832 - Math.PI / 2, R0 = K.R * sk0; g.save(); g.beginPath(); g.arc(m, m, R0, 0, 7); g.clip(); for (let i = 0; i < 26; i++) { const a0 = a - i * .034; g.beginPath(); g.moveTo(m, m); g.arc(m, m, R0, a0 - .036, a0); g.closePath(); g.fillStyle = `rgba(120,255,170,${(.17 * (1 - i / 26)).toFixed(3)})`; g.fill(); } g.beginPath(); g.moveTo(m, m); g.lineTo(m + Math.cos(a) * R0, m + Math.sin(a) * R0); g.strokeStyle = 'rgba(160,255,200,.85)'; g.lineWidth = 2; g.stroke(); g.restore(); } // Radarstrahl dreht im Uhrzeigersinn und zieht einen Schweif nach
  if (!nachtBlind()) S.lichtZug = null;
  if (S.lichtVor && nachtBlind() && (S.lichtZug != null || ((werkzeuge().includes(S.werkzeug) ? S.werkzeug : werkzeuge()[0]) === 'licht'))) { // der Lichtkreis folgt dem Zeiger, bis man klickt
    const sk = (m - 8) / K.R, px = m + S.lichtVor[0] * sk, pz = m + S.lichtVor[1] * sk; g.beginPath(); g.moveTo(m, m); g.lineTo(px, pz); g.strokeStyle = '#fff3a088'; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.stroke(); g.beginPath(); g.arc(px, pz, 19 * sk, 0, 7); g.fillStyle = '#fff3a030'; g.fill(); g.strokeStyle = '#fff3a0'; g.lineWidth = 2; g.stroke(); g.setLineDash([]); }
  for (const v of S.laerm) {
    const a = S.zeit - v.t; if (a > 9) continue; const b = v.s === 2 ? .16 : .34;
    g.beginPath(); g.arc(m, m, m - 16, v.w - b, v.w + b); g.strokeStyle = v.s === 2 ? `rgba(255,170,60,${1 - a / 9})` : `rgba(255,230,150,${.6 * (1 - a / 9)})`; g.lineWidth = v.s === 2 ? 16 : 9; g.stroke();
  }
  if (opLauf()) opui.kompass(g, m);
  if (darfGebiet() && !TOUCH && (!opLauf() || gebieteJetzt().length < gebieteMax()) && S.werkzeug === 'gebiet') { g.beginPath(); g.moveTo(m, m); g.arc(m, m, m - 8, S.wahlW - K.SEK / 2, S.wahlW + K.SEK / 2); g.closePath(); g.fillStyle = '#ff9d2e44'; g.fill(); g.strokeStyle = '#ffb347'; g.lineWidth = 4; g.setLineDash([10, 6]); g.stroke(); g.setLineDash([]); }
  g.restore();
}

// ---------------------------------------------------------------- Bild für Bild
function hud(modus) {
  const p = Z.phase, sn = istSniper(), me = meinSp(), lebt = me && me.l && !me.zu, zeit = Math.ceil(Z.zeit);
  let titel = '', info = '', unten = '';
  if (p === 'spawn') {
    titel = me && me.zu ? W('Du schaust zu', 'You are spectating') : W('Wähle deinen Startpunkt', 'Pick your start point');
    info = me && me.s ? W('Gesetzt. Du kannst ihn noch verschieben.', 'Set. You can still move it.') : W('Tippe in die äußerste Zone. Die Säulen zeigen dein Team.', 'Tap the outer zone. The pillars show your team.');
  } else if (p === 'bewegen') {
    titel = (Z.runde === 1 ? W('Verstecken', 'Hide') : W('Vorrücken und verstecken', 'Advance and hide')) + ' · ' + W('Runde ', 'Round ') + Z.runde;
    if (!lebt) { info = W('Du schaust zu.', 'You are spectating.'); unten = TOUCH ? W('Freie Kamera: links fliegen, rechts umsehen.', 'Free camera: fly on the left, look on the right.') : W('Lageansicht: WASD verschieben, Maus drehen, Mausrad zoomen. Gelb ist das Blickfeld des Snipers, Rot sein überwachtes Gebiet.', 'Overview: WASD to pan, mouse to rotate, wheel to zoom. Yellow is the sniper\'s field of view, red his watched area.'); }
    else if (gebieteJetzt().some(w => imSektor(S.x, S.z, w))) info = W('Du bist im überwachten Gebiet. Raus da!', 'You are in the watched area. Get out!');
    else if (Z.sr && Math.hypot(S.x, S.z) > Z.sr) { info = W('ZONE WIRD GESPERRT! Lauf nach innen, noch ', 'ZONE IS LOCKING! Run inwards, ') + Math.ceil(Z.st) + W(' s', ' s left'); if (Math.ceil(Z.st) !== S.sperrPiep) { S.sperrPiep = Math.ceil(Z.st); ton.piep(Z.st < 4 ? 1500 : 900, .08); } }
    else if (Z.sn2 && Math.hypot(S.x, S.z) > Z.sn2) info = W('Hinweis: Diese Zone wird zu Beginn der nächsten Runde gesperrt. Rücke weiter vor!', 'Heads up: this zone locks at the start of the next round. Move further in!');
    else if (S.grenze > 0) info = W('Zonengrenze. Weiter geht es nächste Runde.', 'Zone limit. You can go further next round.');
    else info = Z.runde === 1 ? W('Such dir ein Versteck in Zone 1, ganz außen.', 'Find a hiding place in zone 1, the outer ring.') : me.zs === 2 ? W('Erreiche die letzte Zone am Turm!', 'Reach the last zone at the tower!') : W('Du darfst bis Zone ', 'You may advance to zone ') + zNr(Math.max(1, me.zs - 1)) + '.';
    if (lebt) unten = (S.schnell || E.tasten.has('ShiftLeft') ? W('Schnell kriechen: laut und mit Spur', 'Fast crawl: loud and leaves a trail') : W('Langsam kriechen: leise, keine Spur. Büsche knacken trotzdem.', 'Slow crawl: quiet, no trail. Bushes still snap.')) + (TOUCH ? '' : W(' Mausrad: Kamera zoomen.', ' Wheel: zoom camera.'));
  } else if (p === 'sniper') {
    if (!sn && !lebt) unten = TOUCH ? W('Lageansicht: ein Finger verschiebt, zwei Finger zoomen und drehen. Gelb ist das Blickfeld des Snipers.', 'Overview: one finger pans, two fingers zoom and rotate. Yellow is the sniper\'s field of view.') : W('Lageansicht: WASD verschieben, Maus drehen, Mausrad zoomen. Gelb ist das Blickfeld des Snipers.', 'Overview: WASD to pan, mouse to rotate, wheel to zoom. Yellow is the sniper\'s field of view.');
    titel = (Z.fin ? W('FINALE · ', 'FINAL · ') : '') + (sn ? W('Finde die Schleicher', 'Find the sneakers') : lebt ? (me.a ? W('AUFGEKLÄRT: Sprinte raus!', 'EXPOSED: sprint out!') : (me.ge ? W('AUFGEDECKT: Still liegen!', 'SPOTTED: hold still!') : W('Kriechen erlaubt, aber nicht in seinem Blick', 'You may crawl, but not while he looks your way'))) : W('Der Sniper sucht', 'The sniper is searching'));
    info = (sn ? W('Schüsse: ', 'Shots: ') + Z.schuesse : W('Sniper hat noch ', 'Sniper has ') + Z.schuesse + W(' Schuss', ' shots left')) + ' · ' + W('Runde ', 'Round ') + Z.runde;
    if (!sn && lebt && S.flare > .45) info = W('Das Zielfernrohr blitzt: Er schaut in deine Richtung. Nicht bewegen!', 'The scope is glinting: he is looking your way. Do not move!');
    if (!sn && lebt && !me.a && !TOUCH) unten = W('Q und E: zur Seite wegrollen (alle 2,5 s, hinterlässt eine Spur). G halten: Steinwurf zielen, loslassen: werfen (ab der zweiten Zone).', 'Q and E: roll aside (every 2.5 s, leaves a trail). Hold G: aim the stone, release: throw (from the second zone on).');
    if (sn && !TOUCH) unten = W('WASD: im Turm bewegen. Rechte Maustaste: zielen. Linksklick: schießen. Mausrad: 3× oder 8×. Wer sich in deinem Blick bewegt, wird rot markiert.', 'WASD: move inside the tower. Right mouse: aim. Left click: fire. Wheel: 3× or 8×. Anyone moving in your view gets marked red.');
  }
  if (opLauf()) [titel, info, unten] = opui.texte(titel, info, unten);
  const o = $('oben').children; txt(o[0], titel); txt(o[1], opLauf() && zeit > 99 ? Math.floor(zeit / 60) + ':' + String(zeit % 60).padStart(2, '0') : String(zeit)); o[1].classList.toggle('knapp', zeit <= 5); txt(o[2], info);
  txt($('unten'), unten); zeig($('unten'), !!unten);
  const leb = Z.sp.filter(q => q.id !== Z.sniper && !q.zu), n = leb.filter(q => q.l).length;
  $('links').style.whiteSpace = 'pre-line';
  let zonenInfo = '';
  if (sn && p === 'sniper' && !(opLauf() && Z.op.st)) { const zz = new Array(K.GR.length + 2).fill(0); for (const q of Z.sp) if (q.l && !q.zu && q.id !== Z.sniper && q.x != null) zz[zone(Math.hypot(q.x, q.z))]++; zonenInfo = '\n' + W('Aufklärung:', 'Recon:') + Array.from({ length: K.GR.length + 1 }, (_, i) => K.GR.length + 1 - i).filter(i => zz[i]).map(i => '\nZone ' + zNr(i) + ': ' + zz[i]).join(''); }
  if (!sn && lebt && (p === 'bewegen' || p === 'sniper')) { if (S.zeit - (S.tarnT || 0) > .3) { S.tarnT = S.zeit; S.tarn = deckung(welt, S.x, S.z, S.h === 2 ? 2 : 0) * (S.h === 2 ? .3 : 1); } zonenInfo = '\n' + W('Tarnung: ', 'Cover: ') + Math.round(Math.min(1, S.tarn) * 100) + ' %'; $('links').dataset.tarn = S.tarn > .7 ? 'gut' : S.tarn > .4 ? 'mittel' : 'schlecht'; } else $('links').dataset.tarn = '';
  if (handyHud()) { const z = zonenInfo.trim(); txt($('links'), sn ? n + '/' + leb.length + W(' im Spiel', ' alive') + (me ? ' · ' + me.pr + ' P' : '') + (z ? '\n' + z.replace(/\n/g, '  ').replace(/Zone /g, 'Z').replace('Aufklärung: ', 'Aufkl.') : '') : n + '/' + leb.length + W(' im Spiel', ' alive') + (me ? ' · ' + me.pr + ' P' : '') + (lebt && p !== 'spawn' ? '\nZone ' + zNr(zone(Math.hypot(S.x, S.z))) + (z ? ' · ' + z : '') : '')); }
  else txt($('links'), (sn ? 'Sniper' : W('Schleicher', 'Sneaker')) + '\n' + W('Im Spiel: ', 'Alive: ') + n + '/' + leb.length + (lebt && !sn && p !== 'spawn' ? '\nZone ' + zNr(zone(Math.hypot(S.x, S.z))) : '') + (me ? '\n' + W('Punkte: ', 'Points: ') + me.pr : '') + zonenInfo);
  zeig($('karte'), !sn); if (!sn && S.zeit - (S.karteT || 0) > (TOUCH ? .12 : .045)) { S.karteT = S.zeit; zeichneKarte($('karte'), true); }
  const blind = sn && (p === 'spawn' || p === 'bewegen'); zeig($('blind'), blind);
  if (blind) {
    if (document.pointerLockElement) document.exitPointerLock(); // Mauszeiger freigeben, damit man das Gebiet anklicken kann
    const wahl = darfGebiet(), rest = opLauf() ? Math.ceil(Z.zeit) : Math.max(1, Math.ceil(Z.zeit - (K.T_MOVE - K.T_SEKWAHL)));
    $('blind').classList.toggle('wahl', wahl);
    txt($('blindTitel'), wahl ? W('Wähle dein überwachtes Gebiet', 'Pick your watched area') : p === 'spawn' ? W('Du bist blind: Die Schleicher wählen ihren Start', 'You are blind: the sneakers pick their start') : W('Du bist blind: Die Schleicher kriechen', 'You are blind: the sneakers are crawling') + ' · ' + W('Runde ', 'Round ') + Z.runde);
    txt($('blindZeit'), String(zeit));
    txt($('blindWahl'), wahl && opLauf() ? W('Alles änderbar, bis die Zeit um ist · noch ', 'Everything editable until time is up · ') + rest + W(' s', ' s left') : wahl ? W('Gebiet ', 'Area ') + (gebieteJetzt().length + 1) + W(' von ', ' of ') + gebieteMax() + ': ' + (TOUCH ? W('Tipp auf den Kompass', 'tap the compass') : W('Klick auf den Kompass', 'click the compass')) + W(' · noch ', ' · ') + rest + W(' s', ' s left') : ''); zeig($('blindWahl'), wahl);
    txt($('blindText'), wahl ? W('Du sperrst bis zu ', 'You mark up to ') + gebieteMax() + W(' Keile von 45 Grad: nacheinander wählen. Wer am Ende noch darin liegt, wird dir rot markiert.', ' wedges of 45 degrees, one after the other. Anyone still inside at the end is highlighted red for you.') : Z.sek != null ? W('Gebiet gesetzt: Rot ist dein überwachtes Gebiet. Orange zeigt, wo Äste geknackt haben.', 'Area set: red is your watched area. Orange shows where branches snapped.') : p === 'bewegen' && Z.runde >= 2 ? W('Kein Gebiet gewählt. Orange zeigt, wo Äste geknackt haben.', 'No area picked. Orange shows where branches snapped.') : W('Orange zeigt, wo Äste geknackt haben. Ab Runde 2 wählst du hier am Anfang ein überwachtes Gebiet.', 'Orange shows where branches snapped. From round 2 you pick a watched area here at the start.'));
    if (wahl && !S.wahlAn) { ton.alarm(); S.werkzeug = 'gebiet'; } S.wahlAn = wahl; // sobald das Gebiet gewählt werden darf, ist das auch das aktive Werkzeug (sonst setzt der Tipp noch einen Scheinwerfer)
    { const wl = werkzeuge(); if (!wl.includes(S.werkzeug)) S.werkzeug = wl[0] || ''; const namen = { gebiet: W('Überwachtes Gebiet', 'Watched area') + ' ' + (opLauf() ? gebieteJetzt().length : gebieteJetzt().length + 1) + '/' + gebieteMax(), licht: W('Scheinwerfer', 'Spotlight') + ' (' + (Z.li || []).length + '/' + optJetzt().li + ')', mine: W('Mine legen', 'Place mine') + ' (' + (opLauf() ? (Z.mi || []).length + '/' + optJetzt().mi : (profil.minen || 0)) + ')', melder: W('Bewegungsmelder', 'Motion sensor') + ' (' + (opLauf() ? Z.op.me.length : 0) + '/3)' };
      const html = wl.map(k => `<button data-w="${k}" class="${k === S.werkzeug ? 'an' : ''}">${namen[k]}</button>`).join(''); if ($('blindWerkzeug')._h !== html) { $('blindWerkzeug')._h = html; $('blindWerkzeug').innerHTML = html; } zeig($('blindWerkzeug'), wl.length > 0); $('kompass').style.cursor = wl.length ? 'crosshair' : '';
      if (S.werkzeug === 'melder') txt($('blindText'), W('Tipp auf die Karte: dort steht dann ein Bewegungsmelder (9 m Umkreis). Tipp auf einen Melder nimmt ihn wieder weg.', 'Tap the map to place a motion sensor (9 m radius). Tap a sensor to remove it.'));
      else if (S.werkzeug === 'mine' && opLauf()) txt($('blindText'), W('Tipp auf die Karte: Mine legen. Tipp auf eine liegende Mine: wieder aufnehmen, dann neu legen. Alles bleibt änderbar, bis die Zeit um ist. Zoomen: zwei Finger, Mausrad oder + / −.', 'Tap the map to place a mine. Tap a placed mine to pick it up, then place it again. Everything stays editable until time is up. Zoom: two fingers, wheel or + / −.'));
      else if (S.werkzeug === 'mine') txt($('blindText'), W('Tipp auf die Karte: dort liegt dann eine Mine. Vorrat: ', 'Tap the map to place a mine there. Stock: ') + profil.minen + W('. Nicht in der innersten Zone.', '. Not in the innermost zone.'));
      else if (S.lichtZug != null) txt($('blindText'), W('Scheinwerfer aufgenommen: Tipp auf die neue Stelle. Danach bleibt er fest.', 'Spotlight picked up: tap the new spot. After that it stays put.'));
      else if (!wl.length && nachtBlind() && (Z.li || []).some(l => !l[2])) txt($('blindText'), W('Tipp auf einen gesetzten Scheinwerfer, um ihn einmal zu versetzen.', 'Tap a placed spotlight to move it once.'));
      else if (S.werkzeug === 'licht' && opLauf()) txt($('blindText'), W('Tipp auf die Karte: dorthin strahlt ein Scheinwerfer (Lichtkreis etwa 19 m). Tipp auf einen Lichtkreis nimmt ihn auf, der nächste Tipp setzt ihn neu. Beliebig oft, bis die Zeit um ist.', 'Tap the map to aim a spotlight there (about 19 m circle). Tap a light to pick it up, the next tap places it again. As often as you like until time is up.'));
      else if (S.werkzeug === 'gebiet' && opLauf()) txt($('blindText'), W('Tipp auf die Karte: überwachter Bereich (orange). Tipp in einen gesetzten Bereich hebt ihn wieder auf. Wer dort in deinem Blick rennt oder schnell kriecht, wird dir markiert.', 'Tap the map for a watched area (orange). Tap inside a placed area to remove it. Anyone running or crawling fast there in your view gets marked.'));
      else if (S.werkzeug === 'licht') txt($('blindText'), W('Tipp auf die Karte: dorthin strahlt ein Scheinwerfer vom Turm (Lichtkreis mit etwa 19 m Radius). Einer je Runde, höchstens drei gleichzeitig, der älteste erlischt.', 'Tap the map: a spotlight from the tower lights that spot (a circle of about 19 m radius). One per round, three at most, the oldest goes out.')); }
    zeig($('blindWarn'), S.warn); txt($('blindWarn'), W('WARNUNG: Ein Schleicher ist in der letzten Zone! Du hast gleich nur 10 Sekunden.', 'WARNING: a sneaker is in the last zone! You will only get 10 seconds.'));
    { /* Radar: am Handy 20-, am PC 40-mal je Sekunde; beim Zoomen und Ziehen sofort */ const kz = KZ(), sig = kz.z + '|' + kz.x + '|' + kz.y + '|' + (S.lichtVor || '') + '|' + S.wahlW; if (S.zeit - (S.kompT || -9) > (TOUCH ? .05 : .025) || sig !== S.kompS || S.zeit < S.kompT) { S.kompT = S.zeit; S.kompS = sig; zeichneKompass(); } }
  }
  knoepfe();
}

let letzte = performance.now(), letzterPiep = 0;
/* Einstellungen: ein Zahnrad im Hauptmenü bündelt Sprache, Grafik, Blick-Empfindlichkeit, Lautstärke und Leistungsanzeige */
const nachAn = () => !TOUCH && Q.nach === '1'; /* Nachbearbeitung am PC */
let Q = aktuell(TOUCH); /* gültige Werte aus Profil und Einzelwahl */
const zahlAus = (k, a, lo, hi) => { const v = parseFloat(speicher.get(k)); return isFinite(v) ? klemme(v, lo, hi) : a; };
const EINST = { maus: zahlAus('st_maus', 1, .2, 3), zoomE: zahlAus('st_zoomE', 1, .2, 3), laut: zahlAus('st_laut', .8, 0, 1), aufl: ['auto', 'hoch', 'mittel', 'niedrig'].includes(speicher.get('st_aufl')) ? speicher.get('st_aufl') : 'auto', dyn: speicher.get('st_dyn') !== '0', fps: +speicher.get('st_fps') === 30 ? 30 : 60, hudD: zahlAus('st_hudD', 1, .4, 1) };
/* Auflösung: 'auto' regelt zwischen den Grenzen des Profils, alles andere ist fest. Nur hier wird sie gesetzt. */
const dpr = () => window.devicePixelRatio || 1, auflFest = () => EINST.aufl === 'hoch' ? Math.min(dpr(), TOUCH ? 1.6 : 2) : EINST.aufl === 'mittel' ? Math.min(dpr(), TOUCH ? 1.3 : 1) : EINST.aufl === 'niedrig' ? .7 : EINST.dyn ? 0 : Math.min(dpr(), TOUCH ? 1.25 : Q.px[1]);
const regler = baueRegler({ min: Math.min(Q.px[0], dpr()), max: Math.min(Q.px[1], dpr()) });
function profilNeu() { Q = aktuell(TOUCH); regler.grenzen(Math.min(Q.px[0], dpr()), Math.min(Q.px[1], dpr())); if (G && G.pixel && !PERF.lauf) G.pixel(auflFest() || regler.px); uiMass(); }
function aufloesungTick(ms) { if (PERF.lauf || S.kontextWeg) return; const f = auflFest(); if (f) { G.pixel(f); return; } if (Math.abs(G.renderer.getPixelRatio() - regler.px) > .01) G.pixel(regler.px); if (window.__keinAuto || S.schirm !== 'spiel' || !$('blind').hidden || EINST.fps === 30 || document.hidden) return; const n = regler.bild(ms); if (n != null) G.pixel(n);
  /* Automatik: reicht selbst die kleinste Auflösung nicht, gilt ab der nächsten Karte das nächstkleinere Profil */
  if (regler.am_ende >= 4 && (speicher.get('st_prof') || 'auto') === 'auto') { regler.am_ende = 0; const i = PROFILE.indexOf(profilName(TOUCH)); if (i > 1) { speicher.set('st_autoProf', PROFILE[i - 1]); const tex = Q.tex; profilNeu(); Q.tex = tex; } } }
const einstBox = document.createElement('div'); einstBox.id = 'einstBox'; einstBox.hidden = true; document.body.appendChild(einstBox);
let einstMehr = false;
const PROF_NAME = { auto: ['Automatisch', 'Automatic'], leistung: ['Leistung', 'Performance'], balance: ['Ausgewogen', 'Balanced'], qualitaet: ['Qualität', 'Quality'], ultra: ['Ultra', 'Ultra'] };
/* Ultra nur, wenn die Grafik große Texturen kann und das Gerät nicht erkennbar wenig Speicher hat */
const ultraOk = () => G.renderer.capabilities.maxTextureSize >= 8192 && !((navigator.deviceMemory || 8) < 4);
function einstZeig() { const kn = (k, v, t, an) => `<button data-k="${k}" data-v="${v}" class="${an ? 'an' : ''}">${t}</button>`, zeile = (titel, inhalt, hilfe) => `<div class="ez"><span>${titel}${hilfe ? `<small>${hilfe}</small>` : ''}</span><div>${inhalt}</div></div>`, schieb = (k, a, b, st, v, t) => `<input type="range" data-k="${k}" min="${a}" max="${b}" step="${st}" value="${v}" aria-label="${k}"><b data-w="${k}">${t}</b>`;
  const pw = speicher.get('st_prof') || 'auto', ja = W('An', 'On'), nein = W('Aus', 'Off'), alt = einstBox.querySelector('.karte'), oben = alt ? alt.scrollTop : 0, hg = hudG();
  einstBox.innerHTML = `<div class="karte"><h2>${W('EINSTELLUNGEN', 'SETTINGS')}</h2>` +
    zeile(W('Grafikprofil', 'Graphics profile'), PROFILE.filter(p => p !== 'ultra' || ultraOk()).map(p => kn('prof', p, W(...PROF_NAME[p]), pw === p)).join(''), pw === 'auto' ? W('wählt selbst, zurzeit: ', 'chooses by itself, currently: ') + W(...PROF_NAME[profilName(TOUCH)]) : W('Texturen gelten ab der nächsten Karte', 'textures apply from the next map')) +
    zeile(W('Sprache', 'Language'), kn('spr', 'de', 'Deutsch', sprache === 'de') + kn('spr', 'en', 'English', sprache === 'en')) +
    zeile(W('Blick', 'Look'), schieb('maus', .2, 3, .05, EINST.maus, EINST.maus.toFixed(2) + '×'), W('Empfindlichkeit, Maus und Finger', 'sensitivity, mouse and touch')) +
    zeile(W('Zielen', 'Aiming'), schieb('zoomE', .2, 3, .05, EINST.zoomE, EINST.zoomE.toFixed(2) + '×'), W('Empfindlichkeit im Zielfernrohr', 'sensitivity while scoped')) +
    zeile(W('Lautstärke', 'Volume'), schieb('laut', 0, 1, .05, EINST.laut, Math.round(EINST.laut * 100) + ' %')) +
    zeile(W('HUD-Größe', 'HUD size'), schieb('hudG', .75, 1.1, .05, hg, Math.round(hg * 100) + ' %'), innerWidth > innerHeight ? W('für das Querformat', 'for landscape') : W('für das Hochformat', 'for portrait')) +
    zeile(W('HUD-Deckkraft', 'HUD opacity'), schieb('hudD', .4, 1, .05, EINST.hudD, Math.round(EINST.hudD * 100) + ' %')) +
    zeile(W('HUD anordnen', 'Arrange HUD'), `<button data-k="hud" data-v="1">${W('Anpassen', 'Edit')}</button><button data-k="hud" data-v="0">${W('Zurücksetzen', 'Reset')}</button>`, W('jedes Element einzeln, während einer Partie', 'every element, during a match')) +
    `<details${einstMehr ? ' open' : ''}><summary>${W('Erweitert', 'Advanced')}</summary>` +
    zeile(W('Auflösung', 'Resolution'), kn('aufl', 'auto', W('Profil', 'Profile'), EINST.aufl === 'auto') + kn('aufl', 'hoch', W('Hoch', 'High'), EINST.aufl === 'hoch') + kn('aufl', 'mittel', W('Mittel', 'Medium'), EINST.aufl === 'mittel') + kn('aufl', 'niedrig', W('Niedrig', 'Low'), EINST.aufl === 'niedrig')) +
    zeile(W('Dynamische Auflösung', 'Dynamic resolution'), kn('dyn', '1', ja, EINST.dyn) + kn('dyn', '0', nein, !EINST.dyn), W('senkt sie nur, wenn es ruckelt; gilt bei „Profil“', 'lowers it only when it stutters; used with “Profile”')) +
    zeile(W('Bilder je Sekunde', 'Frame rate'), kn('fps', '60', '60', EINST.fps !== 30) + kn('fps', '30', W('30 (Akku sparen)', '30 (save battery)'), EINST.fps === 30)) +
    zeile(W('Texturen', 'Textures'), kn('tex', '0', W('Sparsam', 'Light'), Q.tex === '0') + kn('tex', '1', TOUCH ? '1K' : '2K', Q.tex === '1') + kn('tex', '2', TOUCH ? '2K' : '4K', Q.tex === '2'), W('ab der nächsten Karte', 'from the next map')) +
    zeile(W('Schatten', 'Shadows'), kn('sch', '1024', W('Weich', 'Soft'), Q.sch === 1024) + kn('sch', '2048', W('Mittel', 'Medium'), Q.sch === 2048) + (TOUCH ? '' : kn('sch', '4096', W('Scharf', 'Sharp'), Q.sch === 4096)), W('ab der nächsten Karte', 'from the next map')) +
    zeile(W('Detailweite', 'Detail distance'), schieb('nah', 20, TOUCH ? 60 : 120, 2, Q.nah, Q.nah + ' m'), W('bis dahin haben Bäume volle Kronen; ferne behalten ihre Silhouette', 'trees keep full crowns up to here; distant ones keep their outline')) +
    (TOUCH ? '' : zeile(W('Nachbearbeitung', 'Post-processing'), kn('nach', '1', ja, nachAn()) + kn('nach', '0', nein, !nachAn()), W('Umgebungsverdeckung, Dunst, Lichtstrahlen, Kantenglättung', 'ambient occlusion, haze, light shafts, antialiasing'))) +
    zeile(W('Leistungsanzeige', 'Performance display'), kn('perf', '1', ja, PERF.an) + kn('perf', '0', nein, !PERF.an)) +
    zeile(W('Leistungstest', 'Performance test'), `<button data-k="test" data-v="1">${W('Starten', 'Run')}</button>`, W('am besten während einer Partie', 'best during a match')) +
    zeile(W('Alles auf Empfehlung', 'Recommended settings'), `<button data-k="std" data-v="1">${W('Zurücksetzen', 'Reset')}</button>`, W('Grafik und Steuerung; HUD-Anordnung bleibt', 'graphics and controls; HUD layout stays')) +
    `</details><button id="einstZu" class="voll">${W('Fertig', 'Done')}</button></div>`; einstBox.hidden = false; einstBox.querySelector('.karte').scrollTop = oben; einstBox.querySelector('details').addEventListener('toggle', e => { einstMehr = e.target.open; }); }
const loesch = (...k) => { for (const n of k) try { localStorage.removeItem(n); } catch (e) { console.warn('Speicher', e); } };
einstBox.addEventListener('click', e => { if (e.target === einstBox || e.target.id === 'einstZu') { einstBox.hidden = true; ton.klick(); return; } const b = e.target.closest('button[data-k]'); if (!b) return; const k = b.dataset.k, v = b.dataset.v; ton.klick();
  if (k === 'spr') { sprache = v; speicher.set('st_sprache', sprache); texte(); }
  else if (k === 'prof') { speicher.set('st_prof', v); loesch('st_scharf', 'st_nach', 'st_sch', 'st_nah', 'st_aufl', 'st_autoProf'); EINST.aufl = 'auto'; profilNeu(); texte(); } /* Profil gewählt: Einzelwerte folgen ihm wieder */
  else if (k === 'aufl') { EINST.aufl = v; speicher.set('st_aufl', v); profilNeu(); } else if (k === 'dyn') { EINST.dyn = v === '1'; speicher.set('st_dyn', v); profilNeu(); } else if (k === 'fps') { EINST.fps = +v; speicher.set('st_fps', v); regler.neu(); }
  else if (k === 'tex') { speicher.set('st_scharf', v); profilNeu(); texte(); } else if (k === 'nach') { speicher.set('st_nach', v); profilNeu(); } else if (k === 'sch') { speicher.set('st_sch', v); profilNeu(); }
  else if (k === 'perf') { PERF.an = v === '1'; speicher.set('st_perf', v); texte(); } else if (k === 'test') { einstBox.hidden = true; perfStart(); return; }
  else if (k === 'std') { loesch('st_prof', 'st_autoProf', 'st_scharf', 'st_nach', 'st_sch', 'st_nah', 'st_aufl', 'st_dyn', 'st_fps', 'st_maus', 'st_zoomE', 'st_hudD', 'st_hudg_q', 'st_hudg_h'); Object.assign(EINST, { maus: 1, zoomE: 1, aufl: 'auto', dyn: true, fps: 60, hudD: 1 }); profilNeu(); texte(); }
  else if (k === 'hud') { if (v === '0') { hudDaten = {}; speicher.set(hudKey(), '{}'); loesch('st_hudg_q', 'st_hudg_h'); uiMass(); hudAnwenden(); hinweisLobby(W('HUD zurückgesetzt.', 'HUD reset.')); } else { einstBox.hidden = true; S.hudWunsch = true; if (S.schirm === 'spiel') hudStart(); else hinweisLobby(W('Starte eine Partie: Dann öffnet sich „HUD anpassen“ von selbst.', 'Start a match: “Edit HUD” then opens by itself.')); return; } } einstZeig(); });
einstBox.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.k, v = +e.target.value; if (!k || !isFinite(v)) return; const w = einstBox.querySelector(`[data-w="${k}"]`); let t = v.toFixed(2) + '×';
  if (k === 'maus' || k === 'zoomE') { EINST[k] = klemme(v, .2, 3); speicher.set('st_' + k, String(v)); } else if (k === 'laut') { EINST.laut = klemme(v, 0, 1); speicher.set('st_laut', String(v)); ton.laut(v); t = Math.round(v * 100) + ' %'; }
  else if (k === 'hudG') { speicher.set(hudGKey(), String(v)); uiMass(); t = Math.round(v * 100) + ' %'; } else if (k === 'hudD') { EINST.hudD = v; speicher.set('st_hudD', String(v)); uiMass(); t = Math.round(v * 100) + ' %'; } else if (k === 'nah') { speicher.set('st_nah', String(v)); profilNeu(); t = v + ' m'; } if (w) w.textContent = t; });
/* Leistungsmessung: Anzeige im Spiel (Bilder je Sekunde, Zeit je Bild, Rechenzeit, Auflösung, Dreiecke) und ein Messlauf über vier Auflösungen, dessen Ergebnis sich kopieren lässt */
const PERF = { an: speicher.get('st_perf') !== '0', n: 0, t: 0, cpu: 0, max: 0, lauf: null, cpuVor: 0 };
const perfEl = document.createElement('div'); perfEl.id = 'perf'; perfEl.hidden = true; document.body.appendChild(perfEl);
const perfBox = document.createElement('div'); perfBox.id = 'perfBox'; perfBox.hidden = true; document.body.appendChild(perfBox);
window.__grasTest = grasHoehe; window.__perfStart = () => perfStart(); /* für Tests */
function perfStart() { if (PERF.lauf) return; const dpr = Math.min(window.devicePixelRatio || 1, 2), jetzt = G.renderer.getPixelRatio(); PERF.lauf = { i: -1, alt: jetzt, st: [[W('Eingestellt: ', 'Set: ') + ({ auto: TOUCH ? W('Standard', 'default') : W('Automatik', 'auto'), hoch: W('Hoch', 'high'), mittel: W('Mittel', 'medium'), niedrig: W('Niedrig', 'low') }[EINST.aufl] || EINST.aufl), null, 4], ['×1.0', 1, 3], ['×0.7', .7, 3], ['×' + dpr.toFixed(1) + W(' (voll)', ' (full)'), dpr, 3], [W('×1.0 ohne Anzeigen', '×1.0 no HUD'), 1, 2.5, 'hud'], [W('×1.0 ohne Pflanzen', '×1.0 no plants'), 1, 2.5, 'inst'], [W('×1.0 ohne Figuren', '×1.0 no figures'), 1, 2.5, 'fig'], [W('×1.0 leere Szene', '×1.0 empty scene'), 1, 2.5, 'alles']], erg: [], ms: [], cpu: 0, t: 0, fest: false }; perfWeiter(); }
/* Messlauf: einzelne Teile kurz ausblenden, damit man sieht, was auf dem Gerät die Zeit kostet. Über die Ebenen (layers), weil das Spiel die Sichtbarkeit selbst laufend setzt. */
const perfAus = [];
function perfSchalter(k) { for (const f of perfAus.splice(0)) f(); if (!k) return;
  if (k === 'hud') { document.body.classList.add('pOH'); perfAus.push(() => document.body.classList.remove('pOH')); return; }
  G.szene.traverse(o => { if (k === 'inst' ? o.isInstancedMesh : k === 'fig' ? o.isSkinnedMesh : (o.isMesh || o.isPoints || o.isLine || o.isSprite)) { const m = o.layers.mask; o.layers.set(5); perfAus.push(() => { o.layers.mask = m; }); } }); }
function perfWeiter() { const L = PERF.lauf; if (L.i >= 0) { const v = L.ms.slice().sort((a, b) => a - b), n = v.length || 1, mit = v.reduce((a, b) => a + b, 0) / n, p95 = v[Math.min(n - 1, Math.floor(n * .95))] || 0, inf = G.renderer.info.render; L.erg.push({ name: L.st[L.i][0], pr: G.renderer.getPixelRatio(), fps: 1000 / (mit || 1), mit, p95, max: v[n - 1] || 0, cpu: L.cpu / n, tri: inf.triangles, calls: inf.calls }); }
  L.i++; L.ms = []; L.cpu = 0; L.t = -.8; // die ersten 0,8 s jeder Stufe zählen nicht (Einschwingen)
  perfSchalter(L.i < L.st.length ? L.st[L.i][3] : null);
  if (L.i >= L.st.length) { G.pixel(L.alt); PERF.lauf = null; perfErgebnis(L.erg); return; } const pr = L.st[L.i][1]; L.fest = pr != null; L.dauer = L.st[L.i][2]; if (pr != null) G.pixel(pr); }
function perfErgebnis(erg) { const me = Z && Z.sp ? Z.sp.find(p => p.id === ich) : null, mem = G.renderer.info.memory, c = G.renderer.domElement;
  const kopf = ['Sniper Tower ' + VERSION + ' · Leistungsmessung', 'Gerät: ' + navigator.userAgent.replace(/Mozilla\/5\.0 |AppleWebKit\/[\d.]+ |\(KHTML, like Gecko\) /g, '').slice(0, 110), 'Bildschirm: ' + innerWidth + '×' + innerHeight + ' · Pixeldichte ' + (window.devicePixelRatio || 1) + ' · Touch ' + (TOUCH ? 'ja' : 'nein') + ' · Texturen ' + (tex4k() ? (TOUCH ? '2K' : '4K') : scharfAn() ? 'scharf' : 'sparsam'),
    'Lage: ' + (Z ? 'Karte ' + (Z.karte || aktKarte || '?') + ' · ' + (Z.we || '?') + ' · ' + (Z.tz || '?') + ' · Modus ' + (Z.mo | 0) + ' · Phase ' + Z.phase + ' · ' + (Z.sniper === ich ? 'Sniper' : me && me.zu ? 'Zuschauer' : 'Angreifer') + ' · ' + Z.sp.length + ' Spieler' : 'Menü'),
    'Szene: ' + Math.round(erg[0].tri / 1000) + 'k Dreiecke · ' + erg[0].calls + ' Zeichenaufrufe · ' + mem.textures + ' Texturen · ' + mem.geometries + ' Geometrien · Bild ' + c.width + '×' + c.height];
  const zeilen = erg.map(e => e.name + ' (×' + e.pr.toFixed(2) + '): ' + e.fps.toFixed(0) + ' FPS · ' + e.mit.toFixed(1) + ' ms · langsamste 5 %: ' + e.p95.toFixed(0) + ' ms · max ' + e.max.toFixed(0) + ' ms · Rechenzeit ' + e.cpu.toFixed(1) + ' ms · ' + Math.round(e.tri / 1000) + 'k/' + e.calls);
  const text = kopf.concat(zeilen).join('\n'); PERF.text = text;
  perfBox.innerHTML = `<div class="karte"><h2>${W('LEISTUNGSMESSUNG', 'PERFORMANCE TEST')}</h2><pre></pre><p>${W('Bitte diesen Text kopieren und an Claude schicken (oder ein Bildschirmfoto davon).', 'Please copy this text and send it to Claude (or a screenshot of it).')}</p><div class="reihe"><button id="perfKop" class="zweit voll">${W('Kopieren', 'Copy')}</button><button id="perfZu" class="voll">${W('Schließen', 'Close')}</button></div></div>`; perfBox.querySelector('pre').textContent = text; perfBox.hidden = false; if (document.pointerLockElement) document.exitPointerLock(); }
perfBox.addEventListener('click', async e => { if (e.target.id === 'perfZu' || e.target === perfBox) perfBox.hidden = true; else if (e.target.id === 'perfKop') { try { await navigator.clipboard.writeText(PERF.text || ''); e.target.textContent = W('Kopiert ✓', 'Copied ✓'); } catch (x) { const r = document.createRange(); r.selectNodeContents(perfBox.querySelector('pre')); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); e.target.textContent = W('Markiert – jetzt kopieren', 'Selected – copy now'); } } });
perfEl.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (e.target.closest('button')) perfStart(); else { PERF.auf = !PERF.auf; PERF.t = 500; } }); /* Tipp auf die Anzeige klappt die Einzelheiten und den Messknopf auf */
function perfTick(pf0, msRoh) {
  const zeigen = PERF.an && (S.schirm === 'spiel' || !!PERF.lauf); if (perfEl.hidden === zeigen) perfEl.hidden = !zeigen; if (!PERF.an && !PERF.lauf) return;
  const ms = Math.min(1000, Math.max(0, msRoh)), cpu = PERF.cpuVor; PERF.cpuVor = 0; PERF.n++; PERF.t += ms; PERF.cpu += cpu; if (ms > PERF.max) PERF.max = ms;
  const L = PERF.lauf; if (L) { L.t += ms / 1000; if (L.t > 0) { L.ms.push(ms); L.cpu += cpu; } if (L.t >= L.dauer) perfWeiter(); }
  if (PERF.t >= 500) { const inf = G.renderer.info.render, L2 = PERF.lauf, fps = Math.round(PERF.n * 1000 / PERF.t), deckel = regler.deckel && !auflFest();
    const h = `<b class="${fps >= 55 ? 'gut' : fps >= 40 ? 'mit' : 'rot'}">${fps} FPS</b> ${(PERF.t / PERF.n).toFixed(1)} ms` + (PERF.auf || L2 ? `<br>max ${PERF.max.toFixed(0)} · ${W('Rechnen', 'CPU')} ${(PERF.cpu / PERF.n).toFixed(1)} ms<br>×${G.renderer.getPixelRatio().toFixed(2)} · ${Math.round(inf.triangles / 1000)}k · ${inf.calls} ${W('Aufrufe', 'calls')}` + (deckel ? `<br><i>${W('Gerät begrenzt auf 30 (Stromsparmodus?)', 'device capped at 30 (low power mode?)')}</i>` : '') + '<br>' + (L2 ? `<i>${W('Messung', 'test')} ${L2.i + 1}/${L2.st.length}: ${L2.st[Math.min(L2.i, L2.st.length - 1)][0]}</i>` : `<button>${W('Messung (13 s)', 'Test (13 s)')}</button>`) : '');
    if (perfEl._h !== h) { perfEl._h = h; perfEl.innerHTML = h; }
    { const k = $('karte'), r = k && !k.hidden && S.schirm === 'spiel' ? k.getBoundingClientRect() : null, top = r && r.width > 0 && r.right > innerWidth - 40 ? Math.round(r.bottom + 6) + 'px' : ''; if (perfEl.style.top !== top) perfEl.style.top = top; }
    PERF.n = 0; PERF.t = 0; PERF.cpu = 0; PERF.max = 0; }
}
function bild(jetzt) {
  requestAnimationFrame(bild); { /* Menüs und Lobby brauchen keine 60 Bilder: halbe Rechenlast, weniger Wärme. Spielregeln und Netz laufen im eigenen Takt weiter. */ const g = PERF.lauf || window.__keinAuto ? 60 : S.schirm === 'spiel' ? EINST.fps : S.schirm === 'laden' ? 60 : 30; if (g === 30 && jetzt - (bild.vor || 0) < 30) return; } if (S.kontextWeg) { letzte = bild.vor = jetzt; return; } const pf0 = performance.now(); if (!istHost) K.FERN = Z && Z.fern && Z.phase !== 'lobby' ? Z.fern : null;
  const dt = Math.min(.1, (jetzt - letzte) / 1000); letzte = jetzt; S.zeit += dt;
  if (G.setzeSektor) G.setzeSektor.sperr = opLauf(); spHud();
  if (S.hudWunsch && S.schirm === 'spiel' && Z && (Z.phase === 'sniper' || Z.phase === 'bewegen') && !hudEdit.an) { S.hudWunsch = false; hudStart(); } if (hudEdit.an && S.schirm !== 'spiel') hudEnde(); if (hudEdit.an && !hudEdit.zug && S.zeit - (hudEdit.t || 0) > 1.2) { hudEdit.t = S.zeit; hudZeichne(); } /* Elemente kommen und gehen: Rahmen regelmäßig neu setzen */
  aufloesungTick(jetzt - (bild.vor || jetzt)); perfTick(pf0, jetzt - (bild.vor || jetzt)); bild.vor = jetzt;
  const pad = gamepad(dt), modus = kamModus();
  if (S.hinweisT > 0) { S.hinweisT -= dt; if (S.hinweisT <= 0) zeig($('hinweis'), false); }
  let flare = 0;
  if (Z && S.schirm === 'spiel') {
    const me = meinSp(), p = Z.phase, sn = istSniper();
    const dreh = (E.tasten.has('ArrowRight') ? 1 : 0) - (E.tasten.has('ArrowLeft') ? 1 : 0) + ((p === 'spawn' || darfGebiet()) ? pad[0] : 0);
    if (dreh) S.wahlW += dreh * dt * 1.4;
    if (modus === 'frei') {
      const vx = E.mx + pad[0] + (E.tasten.has('KeyD') ? 1 : 0) - (E.tasten.has('KeyA') ? 1 : 0), vy = E.my + pad[1] + (E.tasten.has('KeyW') ? 1 : 0) - (E.tasten.has('KeyS') ? 1 : 0);
      const hoch = (E.tasten.has('Space') || E.tasten.has('KeyE') ? 1 : 0) - (E.tasten.has('KeyC') || E.tasten.has('KeyQ') || E.tasten.has('ControlLeft') ? 1 : 0);
      const v = (E.tasten.has('ShiftLeft') || E.tasten.has('ShiftRight') ? 32 : 14) * dt;
      if (vx || vy || hoch) freiBewege(vy * v, vx * v, hoch * v);
    }
    S.bf += (Z.bf - S.bf) * Math.min(1, dt * 6);
    const opE = opLauf() && p === 'sniper', opFit = opE && me && me.l && !me.zu && !(me.wu > 0), opRenn = opFit && opui.sprint() && !(me.tr === 1 && !(Z.op.an && Z.op.an[2] >= 1));
    const flucht = !opE && p === 'sniper' && me && me.a && me.l, lauer = !opE && p === 'sniper' && me && me.l && !me.a && !me.zu;
    if (S.duck && !opFit) { S.duck = false; if (S.h === 3) S.h = 0; }
    if ((p === 'bewegen' || flucht || lauer || opFit) && modus === 'schleicher' && !opui.tabOffen() && !opui.hilfeOffen()) {
      let mx = E.mx + pad[0] + (E.tasten.has('KeyD') ? 1 : 0) - (E.tasten.has('KeyA') ? 1 : 0), my = E.my + pad[1] + (E.tasten.has('KeyW') ? 1 : 0) - (E.tasten.has('KeyS') ? 1 : 0);
      const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
      S.grenze = Math.max(0, S.grenze - dt);
      const schnell = !lauer && (S.schnell || E.tasten.has('ShiftLeft') || E.tasten.has('ShiftRight'));
      const eil = p === 'bewegen' && Z.sr > 0 && Math.hypot(S.x, S.z) > Z.sr - .5;
      if (l > .05) {
        const duckt = opFit && S.duck && !opRenn; S.h = flucht || eil || opRenn ? 2 : duckt ? 3 : 0;
        const v = (flucht || eil || opRenn ? K.V_SPRINT : duckt ? 2.5 : schnell ? K.V_SCHNELL : K.V_LANGSAM) * (opE && Z.op.rs && Math.abs(Math.hypot(S.x, S.z) - Z.op.rs) < 1.6 ? .3 : 1) * dt, fx = Math.sin(S.yaw), fz = Math.cos(S.yaw), dx = (fx * my - fz * mx) * v, dz = (fz * my + fx * mx) * v, o = { x: S.x, z: S.z };
        if (bewege(welt, o, dx, dz, opE ? opMinR(Z.op.dr[1], Z.op.dr[2], S.x, S.z) : flucht ? zonenInnen(zone(Math.hypot(S.x, S.z))) : minRadius(Z.runde, me.zs)) && !flucht && !opE) S.grenze = 1.5;
        const weg = Math.hypot(o.x - S.x, o.z - S.z); S.x = o.x; S.z = o.z;
        S.rot += wDiff(Math.atan2(dx, dz), S.rot) * Math.min(1, dt * 8);
        S.schrittWeg += weg; if (S.schrittWeg > (flucht ? 1.7 : .8)) { S.schrittWeg = 0; ton.schritt(flucht || eil || opRenn ? 2 : schnell ? 1 : 0, aktKarte); }
      } else if (opFit && S.duck) S.h = 3; else if (flucht || S.h === 2 || S.h === 3) S.h = 0;
      S.sendeT -= dt; if (S.sendeT <= 0) { S.sendeT = .1; anHost({ t: 'pos', x: +S.x.toFixed(2), z: +S.z.toFixed(2), r: +S.rot.toFixed(2), h: S.h, s: schnell ? 1 : 0 }); }
    }
    if (sn && p === 'sniper') { S.blickT -= dt; if (S.blickT <= 0) { S.blickT = .2; anHost({ t: 'blick', w: Math.atan2(Math.cos(S.yaw), Math.sin(S.yaw)), f: +Math.atan(Math.tan(G.kamera.fov * Math.PI / 360) * G.kamera.aspect).toFixed(3), ox: +(S.tx || 0).toFixed(2), oz: +(S.tz || 0).toFixed(2), n: +S.pitch.toFixed(3) }); } }
    if (sn && modus === 'sniper' && (p === 'sniper' || p === 'bewegen') && !film) { // der Schütze geht auf seiner Plattform umher
      const mx = E.mx + pad[0] + (E.tasten.has('KeyD') ? 1 : 0) - (E.tasten.has('KeyA') ? 1 : 0), my = E.my + pad[1] + (E.tasten.has('KeyW') ? 1 : 0) - (E.tasten.has('KeyS') ? 1 : 0), l = Math.hypot(mx, my);
      if (l > .05 && !darfGebiet()) { const v = (S.zoom ? .7 : 1.6) * dt / Math.max(1, l), fx2 = Math.sin(S.yaw), fz2 = Math.cos(S.yaw); S.tx = Math.max(-.95, Math.min(.95, (S.tx || 0) + (fx2 * my - fz2 * mx) * v)); S.tz = Math.max(-.95, Math.min(.95, (S.tz || 0) + (fz2 * my + fx2 * mx) * v)); }
    }
    if (!sn && p === 'sniper') { S.bw += wDiff(Z.bw, S.bw) * Math.min(1, dt * 6); S.bn = (S.bn ?? -.25) + ((Z.bn ?? -.25) - (S.bn ?? -.25)) * Math.min(1, dt * 6); } else if (sn) S.bn = S.pitch;
    if (!sn && p === 'sniper' && me && me.l && !me.zu) {
      { const o = G.schuetzenAuge(), dx = S.x - o[0], dy = hoehe(S.x, S.z) + .3 - o[1], dz = S.z - o[2], l = Math.hypot(dx, dy, dz) || 1, cn = Math.cos(S.bn ?? -.25), win = Math.acos(klemme((dx * Math.cos(S.bw) * cn + dy * Math.sin(S.bn ?? -.25) + dz * Math.sin(S.bw) * cn) / l, -1, 1)); flare = klemme(1 - win / .3, 0, 1); flare *= flare; } // das Glas blitzt nur, wenn es wirklich auf einen zeigt: je genauer, desto heller
    }
    S.flare = flare;
    if (Z.zeit <= 5 && Z.zeit > 0 && Math.ceil(Z.zeit) !== letzterPiep) { letzterPiep = Math.ceil(Z.zeit); ton.piep(p === 'bewegen' ? 990 : 700, .07, .14); }
    hud(modus);
  }
  basisG.tick(S.schirm === 'spiel' || S.schirm === 'ende' ? Z : null, dt); opui.tick(dt, modus); opG.tick(S.schirm === 'spiel' || S.schirm === 'ende' ? Z : null, ich, istSniper(), dt, figuren);
  G.setzeFlare(flare, Math.hypot(S.x, S.z)); { const wf = schuetzenModell && schuetzenModell.waffe, lp = wf && wf.userData.laser; if (lp) { wf.updateWorldMatrix(true, false); wf.localToWorld(laserVon.set(lp[0], lp[1], lp[2])); } G.setzeLaser(Z && Z.phase === 'sniper' && !film && kamModus() !== 'sniper' ? S.bw : null, S.bn ?? -.25, lp ? laserVon : null); } if (schuetzenModell) schuetzenModell.neig = Z && Z.phase === 'sniper' && !film ? (S.bn ?? 0) : 0;
  const zeigeBlick = !!Z && S.schirm === 'spiel' && Z.phase === 'sniper' && (modus === 'ueber' || modus === 'frei') && !istSniper();
  G.setzeBlickfeld(zeigeBlick ? S.bw : null, S.bf); rehTick(dt); { const to = Z && Z.to && !film ? (istSniper() ? [S.tx || 0, S.tz || 0] : Z.to) : [0, 0], sc = G._n.schuetze; sc.position.x += (to[0] - sc.position.x) * Math.min(1, dt * 8); sc.position.z += (to[1] - sc.position.z) * Math.min(1, dt * 8); }
  // Figuren
  const druck = [], belegt = [];
  const anf = modus === 'ueber' && !!(opG.anflug && opG.anflug()), ueber = modus === 'ueber' && !anf, frei = modus === 'frei', darfSehen = !istSniper() || (Z && (Z.phase === 'ende' || Z.phase === 'lobby'));
  /* Figuren außerhalb des Bildes oder ganz im Dunst weder zeichnen noch animieren (je Figur rund 18 000 Dreiecke und ein Skelett) */ figM4.multiplyMatrices(G.kamera.projectionMatrix, G.kamera.matrixWorldInverse); figFr.setFromProjectionMatrix(figM4); const figWeit = (G.szene.fog && G.szene.fog.far ? G.szene.fog.far : 900) + 6, kpF = G.kamera.position;
  for (const [id, f] of figuren) {
    const eigen = id === ich && Z && f.lebt && (Z.phase === 'bewegen' || Z.phase === 'sniper');
    if (eigen) { f.x = S.x; f.z = S.z; f.rot = S.rot; f.h = S.h === 0 && f.th === 1 ? 1 : S.h; }
    else if (f.da) { const a = Math.min(1, dt * 10); f.x += (f.tx - f.x) * a; f.z += (f.tz - f.z) * a; f.rot += wDiff(f.trot, f.rot) * a; }
    const y = hoehe(f.x, f.z), sichtbar = !!f.da && modus !== 'laden', leiche = !f.lebt && S.zeit - (f.totT ?? -99) > 2.6;
    if (leiche && !f.marker && f.da) f.marker = G.setzeMarker(f.x, f.z);
    f.sicht = sichtbar && !leiche; figKu.center.set(f.x, y + 1 + seilH(f.luft), f.z); const imBild = (id === ich || (figFr.intersectsSphere(figKu) && Math.hypot(f.x - kpF.x, f.z - kpF.z) < figWeit && !verdeckt(G.szene, G.kamera, f.x, y + 1 + seilH(f.luft), f.z, 1.5))) && !(TOUCH && ueber); /* Handy-Übersicht: die Figuren (je 18 000 Dreiecke) wären dort nur Punkte – Säule und Namensschild zeigen sie */ f.fig.grp.visible = f.sicht && imBild; if (imBild && f.fig.stufe) { const ed = id === ich ? 0 : Math.hypot(f.x - kpF.x, f.y - kpF.y || 0, f.z - kpF.z) * Math.tan(G.kamera.fov * Math.PI / 360) / .577; /* Entfernung, umgerechnet auf die Vergrößerung des Zielfernrohrs */ f.fig.stufe(ed > (TOUCH ? 26 : 75) ? 2 : ed > (TOUCH ? 9 : 28) ? 1 : 0); }
    if (sichtbar && !leiche && f.h !== 2 && druck.length < 16) { const sx = Math.sin(f.rot) * .5, cz = Math.cos(f.rot) * .5; druck.push([f.x + sx, f.z + cz], [f.x - sx, f.z - cz]); } f.fig.grp.position.set(f.x, y + seilH(f.luft), f.z); if (f.luft > 0) f.luft = Math.max(0, f.luft - dt); f.fig.grp.rotation.y = f.rot; { const rt = f.rollT != null ? (S.zeit - f.rollT) / .55 : 2, wi = rt < 1 ? f.rollD * rt * Math.PI * 2 : 0; f.rollt = rt < 1; f.fig.grp.rotation.z = wi; if (rt < 1) f.fig.grp.position.y = y + .26 * (1 - Math.cos(wi)) + Math.sin(rt * Math.PI) * .05; } f.fig.haltung(f.luft > 0 ? 2 : f.h);
    { const vv = Math.hypot(f.x - (f.px ?? f.x), f.z - (f.pz ?? f.z)) / Math.max(dt, .001); f.vs = (f.vs || 0) * .8 + Math.min(vv, 8) * .2; f.px = f.x; f.pz = f.z; schmutzTick(f, Math.min(vv, 8) * dt); if (sichtbar && imBild) f.fig.animiere(dt, f.rollt ? 0 : f.vs); }
    f.saeule.visible = sichtbar && (ueber || (frei && f.lebt)) && darfSehen; f.saeule.position.set(f.x, y + 8, f.z); f.saeule.material.opacity = f.lebt ? .75 : .25;
    f.tag.visible = sichtbar && (darfSehen || leiche || (f.ge && f.lebt)) && (ueber || id !== ich) && !anf;
    if (opLauf() && !istSniper() && Z.phase !== 'ende') { const q = Z.sp.find(o => o.id === id), mt = meinSp(), fremd = !!(q && mt && mt.tr >= 0 && q.tr !== mt.tr); f.opTr = q ? q.tr : -1; f.opFremd = fremd && f.tag.visible && f.lebt; if (fremd) f.tag.visible = false; } else f.opFremd = false; // Namen nur beim eigenen Trupp, bei den anderen ein Punkt in Truppfarbe
    { const nachtSicht = !!Z && Z.tz === 'nacht' && !istSniper() && Z.phase !== 'lobby' && Z.phase !== 'ende' && f.lebt && sichtbar && !leiche; if (nachtSicht && !f.glimm) { f.glimm = G.glimm(f.farbe || '#ffffff'); G.szene.add(f.glimm); } if (f.glimm) { f.glimm.visible = nachtSicht && id !== ich; f.glimm.position.set(f.x, y + .35, f.z); } if (id === ich) G.setzeEigenlicht(nachtSicht && modus === 'schleicher' ? [f.x, y, f.z] : null, f.farbe || '#ffffff'); }
    f.tag.position.set(f.x, y + (ueber ? 19 : leiche ? 2.6 : frei ? 18.2 : f.h === 2 || f.h === 3 ? 2.15 : 1.05), f.z); const sk = ueber ? 4.5 * Math.max(.45, S.uZoom || 1) : frei ? 2.9 * (S.fZoom || 70) / 70 : klemme(Math.hypot(f.x - G.kamera.position.x, f.z - G.kamera.position.z) * .028, .16, .5); /* am Boden: Namen der Kameraden klein und mit der Entfernung wachsend, statt meterbreiter Tafeln */ f.tag.scale.set(6.4 * sk, 1.6 * sk, 1);
    if (f.tag.visible && (frei || ueber)) { // überlappen sich zwei Schilder, rückt eines nach oben
      fv.copy(f.tag.position).project(G.kamera); let sx = fv.x * innerWidth / 2, sy = fv.y * innerHeight / 2; fv2.copy(f.tag.position); fv2.y += 1.6 * sk; fv2.project(G.kamera); const hh = Math.max(6, Math.abs(fv2.y * innerHeight / 2 - sy));
      for (let n = 0; n < 5 && belegt.some(b => Math.abs(b[0] - sx) < hh * 2.5 && Math.abs(b[1] - sy) < hh * .85); n++) { f.tag.position.y += 1.6 * sk * .85; sy += hh * .85; } belegt.push([sx, sy]); }
    // Lagemeldung unter dem Namen: Peilung vom Turm, Entfernung, Zone
    if ((frei || ueber) && darfSehen && f.lebt) { if (S.zeit - (f.lageT || 0) > .5) { f.lageT = S.zeit; const r = Math.hypot(f.x, f.z), peil = (Math.round((Math.atan2(f.x, -f.z) * 180 / Math.PI + 360) % 360)) % 360; f.tag.userData.zeile(String(peil).padStart(3, '0') + '° ' + String(Math.round(r)).padStart(3, '0') + ' M Z' + zNr(zone(r))); } } else f.tag.userData.zeile('');
    f.saeule.scale.set(frei ? .4 * Math.max(.6, (S.fZoom || 70) / 70) : 1, 1, frei ? .4 * Math.max(.6, (S.fZoom || 70) / 70) : 1);
  }
  G.setzeDruck(druck); if (!film) G.setzeSchuetze(modus === 'laden' ? 2.2 : Z && Z.phase === 'sniper' ? S.bw : S.zeit * .15, modus === 'laden' ? S.laden === 'waffe' && !S.visierProbe : modus !== 'sniper'); pendelTick(gewehr, dt); if (schuetzenModell) pendelTick(schuetzenModell.waffe, dt); G.setzeNass(Z && Z.phase !== 'lobby' ? Z.na || 0 : 0); G.setzeLichter(Z && S.schirm === 'spiel' && Z.phase !== 'lobby' && Z.tz === 'nacht' && !(opLauf() && Z.op.hk[0] > 0 && (Math.sin(S.zeit * 2.1) > -.3 && Math.sin(S.zeit * 29) > -.5)) ? Z.li || [] : []);
  { const me = meinSp(); if (modus === 'schleicher' && Z && me && me.l && !opLauf() && (Z.phase === 'bewegen' || Z.phase === 'sniper')) { const r = Math.hypot(S.x, S.z); G.setzeMauer(Z.phase === 'bewegen' ? minRadius(Z.runde, me.zs) : zonenInnen(zone(r)), Z.sr > 0 ? Z.sr : Z.sn2 || 0, S.x, S.z); } else G.setzeMauer(0, 0, 0, 0); } // Zonengrenze als durchscheinende Wand, sobald man ihr nahe kommt
  G.turmSichtbar(true);
  { const zpA = !!(Z && Z.sx && Z.sx.zp); /* Auftrag Zielperson: keine Zonenringe über dem Flugplatz */ G.ueber.visible = !zpA && (ueber || modus === 'sniper' || frei); G.zonenAnsicht(!zpA && (ueber || frei), modus === 'sniper' ? 0 : frei ? .45 : .9, ueber ? .9 : frei ? .85 : 0, modus === 'sniper' && !zpA ? .55 : 0); } turmMarkeTick(modus); G.nebel(ueber || frei, ueber && S.schirm === 'spiel'); if (K.FERN && modus === 'sniper' && G.szene.fog) { G.szene.fog.near = Math.max(G.szene.fog.near, 650); G.szene.fog.far = Math.max(G.szene.fog.far, 1900); if (G._n.schuetze) G._n.schuetze.visible = false; G.ueber.visible = false; } /* auch die großen Himmelsrichtungen und Zonenringe am Boden bleiben aus der Ferne weg */
  sektorGanz(G.szene, !!(S.sekA && S.sekA.ganz), TOUCH && modus === 'ueber'); kamera(dt, modus); { /* am Boden reicht der Blick im Wald nicht weit: ferne Zellen weglassen (Handy 130 m, PC 240 m), bei Dunst noch weniger */ const boden = modus === 'schleicher' || modus === 'frei', kp = G.kamera.position, fw = G.szene.fog && G.szene.fog.far ? G.szene.fog.far : 400; sektorWeite(G.szene, kp.x, kp.z, boden ? Math.min(TOUCH ? 105 : 200, fw) : 0, TOUCH ? 40 : 75); if (G.schattenFokus) G.schattenFokus(S.x, S.z, modus === 'schleicher'); if (G._n.turmSchnitt) G._n.turmSchnitt.value.x = modus === 'sniper' ? 1 : 0; /* Ferne: halbe Kronen; Übersicht am Handy: dazu ohne Kleinkram */ /* Umkreis voller Kronen aus dem Profil */ sektorDetail(G.szene, kp.x, kp.z, modus === 'ueber' ? (opG.anflug && opG.anflug() ? (TOUCH ? 45 : 0) /* Anflug am Handy: nur nahe Pflanzen voll, sonst waren es 2,7 Mio. Dreiecke */ : TOUCH ? -1 : 0) : boden ? Q.nah : modus === 'sniper' && TOUCH && !K.FERN ? 70 : K.FERN && modus === 'sniper' ? -1 : 0, TOUCH ? 0 : 34); if (G.halmFokus) G.halmFokus(modus === 'schleicher' ? S.x : null, S.z); } { let hl = 0; if (opLauf() && opG.helis) { const kp = G.kamera.position; for (const h of opG.helis()) hl = Math.max(hl, klemme(1.15 - Math.hypot(h[0] - kp.x, h[1] - kp.y, h[2] - kp.z) / 240, 0, 1)); } if (ton.heli) ton.heli(S.schirm === 'spiel' ? hl * hl * .55 : 0); } visierTick(modus); steinTick(dt); umgebung(dt); if (film) { filmTick(film.fest ? 0 : dt); if (gewehr) gewehr.visible = false; } zeitGhillie(dt); G.tickEffekte(dt); schallTick(dt); minenZeigen();
  { const nbS = nachAn(); if (S.pfS !== G.szene || S.pfW !== welt) { if (S.pf) S.pf.weg(); S.pfS = G.szene; S.pfW = welt; S.pf = welt ? bauePfuetzen(G, welt, aktKarte, TOUCH) : null; }
    if (nbS) { G.renderer.info.autoReset = false; G.renderer.info.reset(); } else G.renderer.info.autoReset = true;
    if (S.pf) S.pf.vor(G.kamera, { nass: Z && Z.phase !== 'lobby' ? Z.na || 0 : 0, regen: Z && (Z.we === 'regen' || Z.we === 'gewitter'), spiegel: nbS && modus !== 'ueber', aus: modus === 'ueber' || S.schirm !== 'spiel' });
    verdeckerBild(G.szene, G.kamera); const bt = G.szene.userData.bauten; if (bt) { if (modus !== 'ueber') hausNah(G.szene, G.kamera, G.renderer); let hn = 1e9; if (TOUCH) for (const b of bt) hn = Math.min(hn, G.kamera.position.distanceTo(b[0].position)); const ht = TOUCH && hausTafeln(G.szene, modus === 'ueber' && hn * Math.tan(G.kamera.fov * Math.PI / 360) / .5 / (G.kamera.zoom || 1) > 420); for (const b of bt) { b[0].visible = !ht && !verdeckt(G.szene, G.kamera, b[1], b[0].position.y + 3, b[2], b[3], b[4]); } } }
  sektorPacken(G.szene, G.kamera, G.renderer); if (S.pf) S.pf.spiegel(G.renderer);
  if ($('blind').hidden) { const nbAn = nachAn(); if (nbAn && (!S.nb || S.nbG !== G.renderer)) { if (S.nb) S.nb.weg(); S.nb = baueNachbild(G); S.nbG = G.renderer; } S.nbWelt = G; if (!nbAn && S.nb) { S.nb.weg(); S.nb = null; }
    if (nbAn) S.nb.zeichne(G.szene, G.kamera, { G, boden: hoehe(G.kamera.position.x, G.kamera.position.z), dichte: ({ nebel: .035, regen: .014, gewitter: .014, sturm: .01, schneefall: .011, schneesturm: .02 }[Z && Z.we] || .0016) * (modus === 'ueber' ? .25 : modus === 'sniper' ? .5 : 1) * (Z && Z.tz === 'daemmerung' ? 1.8 : 1) }); else G.renderer.render(G.szene, G.kamera);
    /* Zellen oder ganze Gruppen? Durchs Zielfernrohr immer Zellen, in der Übersicht immer ganz; am Boden wird alle drei Sekunden für ein Bild die andere Art probiert und die billigere behalten (ein Zeichenaufruf zählt wie 2000 Dreiecke). */
    const inf = G.renderer.info.render, kosten = inf.calls * 2000 + inf.triangles, a = S.sekA || (S.sekA = { t: 0, st: 0, ganz: false, k0: 0 });
    if (modus === 'ueber' && !(opG.anflug && opG.anflug())) { a.ganz = true; a.st = 0; } else if (modus === 'sniper' && !K.FERN) { a.ganz = false; a.st = 0; }
    else if (modus === 'schleicher' || a.vor !== modus) { /* am Boden immer Zellen: nur sie kennen Sichtweite und Detailstufen – ganze Gruppen zeichneten dort die komplette Karte */ a.ganz = false; a.st = 0; a.t = S.zeit; }
    else if (a.st === 1) { a.k0 = kosten; a.ganz = !a.ganz; a.st = 2; } else if (a.st === 2) { if (kosten > a.k0) a.ganz = !a.ganz; a.st = 0; a.t = S.zeit; } else if (S.zeit - a.t > 3) a.st = 1; a.vor = modus; }
  if (G._n && G._n.sektoren && S.zeit - (S.sekT || 0) > 3 && !film && !/[?&]ganz=1/.test(location.search)) { S.sekT = S.zeit; try { sektorTeilen(G.szene); } catch (e) { } } /* später nachgeladene Pflanzen ebenfalls in Sektoren teilen */
  PERF.cpuVor = performance.now() - pf0;
}

// ---------------------------------------------------------------- Start
$('name').value = speicher.get('st_name') || ''; $('code').value = (param.get('r') || '').toUpperCase(); $('code').oninput = () => texte();
const scharfAn = () => Q.tex !== '0', tex4k = () => Q.tex === '2';
$('scharf').onclick = () => { speicher.set('st_scharf', scharfAn() ? '0' : '1'); profilNeu(); texte(); ton.klick(); hinweisLobby(W('Texturen: gilt ab der nächsten geladenen Karte.', 'Textures: applies from the next map load.')); };
/* Oberfläche an den Bildschirm anpassen, an EINER Stelle:
   --z  Menüs: wächst ab etwa Full HD mit; auf Handys richtet sie sich nach der Höhe bzw. Breite
   --h  Anzeigen im Spiel: auf Handys kleiner, mal der Größe aus den Einstellungen (je Ausrichtung gespeichert)
   --k  Kantenlänge der Minikarte
   Handy oder PC entscheidet die Bedienung (Finger), nicht die Breite: ein iPhone Pro Max ist quer über 900 Punkte breit. */
const hudGKey = () => 'st_hudg_' + (innerWidth > innerHeight ? 'q' : 'h'), hudG = () => zahlAus(hudGKey(), 1, .75, 1.1);
function uiMass() { const w = innerWidth, h = innerHeight, kurz = Math.min(w, h), lang = Math.max(w, h), tablet = TOUCH && kurz >= 600, st = document.documentElement.style; let z, hz, k;
  if (!TOUCH) { z = klemme(Math.min(w / 1500, h / 820), 1, 2.4); hz = z; k = klemme(.17 * w, 150, 236) * z; }
  else if (tablet) { z = klemme(Math.min(kurz / 700, lang / 900), 1, 1.6); hz = z; k = klemme(kurz * .165, 110, 135) * Math.min(1.25, z); }
  else { z = w > h ? klemme(h / 470, .74, .9) : klemme(w / 470, .8, .92); hz = klemme(.8 + (kurz - 375) / 65 * .08, .78, .9); k = klemme(76 + (kurz - 360) * .25, 76, 96); }
  const g = hudG(); hz *= g; k *= g; st.setProperty('--z', z.toFixed(3)); st.setProperty('--h', hz.toFixed(3)); st.setProperty('--k', Math.round(k) + 'px'); st.setProperty('--hd', String(EINST.hudD)); document.body.classList.toggle('handy', TOUCH && !tablet); document.body.classList.toggle('tablet', tablet); document.body.classList.toggle('quer', w > h); S.uiZ = hz; S.menZ = z; if (typeof hudNeu === 'function') hudNeu(); }
uiMass(); addEventListener('resize', uiMass);
/* „Was ist neu": die letzten Versionen in Kurzform; ein Punkt am Knopf, solange die neueste noch nicht gelesen wurde */
const NEUES = [
  ['0.57.0', 'Echte Kriechspuren, angepasster Ghillie, Grafikprofile', 'Real crawl trails, adaptive ghillie, graphics profiles', ['Kriechspuren sind echte Furchen: Erde, Moos, Laub, Gras und Schnee verformen sich unterschiedlich, das Gras liegt in Kriechrichtung.', 'Der Ghillie-Anzug nimmt die Farben des Bodens an, auf dem du liegst, und besteht aus nahe betrachtet echten Fasern, Streifen und Blättern. Die Tarnwerte sind unverändert.', 'Ausrüstung neu modelliert: Bolzenschneider, Minensuchgerät, Funkgerät, Antennenmast, Beobachtungsposten, Kisten, Minen, Sandsäcke, Panzersperren und Schilder.', 'Natürlichere Farben, echter Nadelwald am Horizont.', 'Grafikprofile: Automatisch, Performance, Ausgeglichen, Qualität und Ultra, dazu ein neues Einstellungsmenü. Die Automatik passt die Auflösung an; unter Erweitert lässt sie sich abschalten.', 'Handy: kompaktere Oberfläche im Hoch- und Querformat, Größe und Deckkraft einstellbar, komprimierte Texturen.', 'Behoben: Hänger nach dem Wechsel in eine andere App, versehentliche Taps, zusammengequetschter Endbildschirm am PC, Speicher nach Kartenwechseln.'], ['Crawl trails are real furrows: soil, moss, leaves, grass and snow deform differently, and grass lies in the crawl direction.', 'The ghillie suit takes on the colours of the ground you lie on and shows real fibres, strips and leaves up close. Camouflage values are unchanged.', 'Gear remodelled: bolt cutter, mine detector, radio, antenna mast, observation post, crates, mines, sandbags, tank traps and signs.', 'More natural colours, a real conifer forest on the horizon.', 'Graphics profiles: Automatic, Performance, Balanced, Quality and Ultra, plus a new settings menu. Automatic adapts the resolution; it can be switched off under Advanced.', 'Phone: more compact interface in portrait and landscape, adjustable size and opacity, compressed textures.', 'Fixed: stalls after switching apps, accidental taps, squeezed end screen on PC, memory after map changes.']],
  ['0.56.1', 'Absturz am Handy behoben', 'Phone crash fixed', ['Handy: Die schärferen Texturen brauchten zu viel Speicher und ließen die Seite abstürzen. Standard ist wieder „Sparsam“, 1K und 2K bleiben wählbar.', 'Behoben: Nach jedem Kartenwechsel blieben alte Texturen im Speicher liegen.', 'Neu: Stürzt die Seite am Handy ab, startet das Spiel beim nächsten Mal von selbst mit sparsamen Texturen und niedrigerer Auflösung.'], ['Phone: the sharper textures needed too much memory and crashed the page. The default is “Light” again, 1K and 2K can still be chosen.', 'Fixed: old textures stayed in memory after every map change.', 'New: if the page crashes on a phone, the game starts with light textures and a lower resolution next time.']],
  ['0.56.0', 'Texturen in 2K bis 4K', 'Textures in 2K to 4K', ['PC: Boden, Häuser in der Nähe, Hangar, Flugplatz, Stellungen und Panzer in 4K, Himmel in 8K, Figuren, Ghillie-Stoff, Rinde und Totholz in 2K.', 'Handy: Pflanzen mit 1K statt 256 Bildpunkten, Boden und das nächste Haus in 2K. Unter Einstellungen → Texturen gibt es jetzt 1K, 2K und Sparsam.', 'Der Boden zeigt wieder Laub und Erde: Die Grasfarbe hatte seine Struktur fast ganz überdeckt.', 'Baumstämme haben eine feine Rindenstruktur, die Startbahn Asphaltkörnung.', 'Winter: dieselben detaillierten Bäume und Büsche wie auf den anderen Karten, mit Schnee darauf.', 'Ruinen: echte Ziegelmauern in 2K mit Moos; der ferne Wald hat am Boden wieder Kronen statt kahler Stangen.', 'Behoben: Dauerte das Laden lange, konnten grobe grüne Platzhalter-Büsche im Bild stehen bleiben.', 'Schräg gesehene Flächen bleiben scharf; am PC wird das Bild leicht nachgeschärft.'], ['PC: ground, nearby houses, hangar, airfield, emplacements and scout car in 4K, sky in 8K, figures, suit fabric, bark and deadwood in 2K.', 'Phone: plants at 1K instead of 256 pixels, ground and the nearest house in 2K. Settings → Textures now offers 1K, 2K and Light.', 'The ground shows leaves and soil again: the grass colour had almost completely covered its texture.', 'Tree trunks have fine bark, the runway has asphalt grain.', 'Winter: the same detailed trees and bushes as on the other maps, with snow on them.', 'Ruins: real brick walls in 2K with moss; the distant forest has crowns again instead of bare poles.', 'Fixed: if loading took long, crude green placeholder bushes could stay in the picture.', 'Surfaces seen at an angle stay sharp; on PC the picture is slightly sharpened.']],
  ['0.55.1', 'Handy-Übersicht noch leichter', 'Even lighter phone overview', ['Übersicht am Handy: Bäume, Büsche und Felsen werden mit einem einzigen Aufruf gezeichnet, ferne Häuser ebenso, Zonenringe nur noch einmal statt doppelt.', 'Behoben: In der Übersicht waren viele Bäume auf einer Seite schwarz.', 'Flugplatz: Figuren außerhalb des Zielfernrohrs werden nicht mehr gezeichnet.'], ['Phone overview: trees, bushes and rocks are drawn in a single call, distant houses too, zone rings are drawn once instead of twice.', 'Fixed: many trees were black on one side in the overview.', 'Airfield: figures outside the scope are no longer drawn.']],
  ['0.55.0', 'Spiegelnde Pfützen, Verdeckungs-Auslese, Flugplatz fertig', 'Reflecting puddles, occlusion culling, airfield finished', ['Pfützen auf kahlen Stellen und Wegen; am PC spiegeln sich Himmel und Bäume darin, bei Regen werden es mehr und Tropfen ziehen Ringe.', 'Was vollständig hinter einem Haus liegt, wird nicht mehr gezeichnet.', 'Flugplatz: Wachen laufen um Gebäude herum, Flugzeuge und Hubschrauber halten Kugeln auf, ein Zaun umgibt den Platz, kein Gras mehr auf der Startbahn.', 'Die Turm-Anzeige lässt sich im HUD-Editor verschieben und vergrößern.', 'Handy: Die Figuren auf dem Flugplatz haben nur noch ein Drittel der Dreiecke.'], ['Puddles on bare ground and paths; on PC they reflect sky and trees, in rain there are more of them and drops make rings.', 'Anything completely hidden behind a house is no longer drawn.', 'Airfield: guards walk around buildings, aircraft stop bullets, a fence surrounds the field, no more grass on the runway.', 'The tower marker can be moved and resized in the HUD editor.', 'Phone: airfield figures use a third of the triangles.']],
  ['0.54.0', 'Große Leistungsrunde und neue Grafikstufe am PC', 'Big performance pass and new PC graphics stage', ['Am Boden deutlich weniger Arbeit je Bild: Pflanzen werden gebündelt gezeichnet, Gras nur noch im Blickfeld, Hubschrauber und Ausrüstung aus einem Stück.', 'Ferne Figuren haben leichte Fernstufen.', 'PC: Umgebungsverdeckung, Bodendunst mit Sonnenlicht, Lichtstrahlen, Glühen und Farbkorrektur. Abschaltbar unter Einstellungen → Effekte.', 'Schattenbereiche sind auf allen Geräten etwas heller.'], ['Much less work per frame on the ground: plants are drawn in batches, grass only inside the view, helicopters and gear in one piece.', 'Distant figures use lighter detail levels.', 'PC: ambient occlusion, sunlit ground haze, light shafts, glow and colour grading. Can be switched off in Settings → Effects.', 'Shadowed areas are slightly brighter on all devices.']],
  ['0.53.3', 'Handy-Übersicht: weniger Zeichenaufrufe', 'Phone overview: fewer draw calls', ['In der Übersicht am Handy entfallen Pfähle, Pflöcke, Steinchen und Zweige, die von oben ohnehin nicht zu sehen sind: rund ein Viertel weniger Zeichenaufrufe und ein Drittel weniger Dreiecke.'], ['In the phone overview, stakes, pegs, pebbles and twigs that cannot be seen from above are skipped: about a quarter fewer draw calls and a third fewer triangles.']],
  ['0.53.2', 'HUD anpassen: alles, einzeln und jederzeit', 'Edit HUD: everything, individually, any time', ['Im HUD-Editor erscheinen jetzt auch Felder, die sonst nur zeitweise zu sehen sind (Hinweis, Meldung, Aktion, Funk …) – mit Namen beschriftet.', 'Knöpfe lassen sich einzeln verschieben und vergrößern, nicht nur als Gruppe. Auch der Menü-Knopf ☰ ist verschiebbar.', 'Behoben: Felder sprangen nach dem Loslassen an eine andere Stelle.', 'Namen entfernter Kameraden überlagern sich nicht mehr.'], ['The HUD editor now also shows fields that are normally only visible at times (hint, message, action, radio …) – labelled by name.', 'Buttons can be moved and resized individually, not just as a group. The menu button ☰ is movable too.', 'Fixed: fields jumped to another spot after release.', 'Names of distant comrades no longer overlap.']],
  ['0.53.1', 'Messlauf zeigt, was die Zeit kostet', 'Performance test shows what costs time', ['Die Leistungsmessung blendet jetzt nacheinander Anzeigen, Pflanzen und Figuren kurz aus und misst jeweils neu.'], ['The performance test now briefly hides HUD, plants and figures in turn and measures each.']],
  ['0.53.0', 'Koop neu: Auftrag Zielperson auf dem Flugplatz', 'New co-op: mission Target on the airfield', ['Spotter (Koop) ist jetzt ein Auftrag: Ihr liegt rund 400 m vor einem Feldflugplatz und müsst den Offizier mit dem roten Barett ausschalten.', 'Auf dem Platz: Hangar mit Bomber, Kontrollturm, Verkehrsflugzeug, Hubschrauber, Spähpanzer, Stellungen, Flak, Wachen auf Streife – alle Modelle aus der Bauapp.', '5 Schuss. Der erste Schuss löst Alarm aus: Der Offizier rennt in Deckung. Erreicht er ein Gebäude, ist der Auftrag gescheitert.', 'Der Funk-Spotter zeigt nur noch EINE gelbe Säule (ein menschlicher Spotter höchstens zwei) – alte verschwinden sofort.', 'Der Auftrag lässt sich auch allein starten.'], ['Spotter (co-op) is now a mission: you lie about 400 m from a field airstrip and must take out the officer with the red beret.', 'On the field: hangar with bomber, control tower, airliner, helicopter, scout car, emplacements, flak, guards on patrol – all models from the asset builder.', '5 rounds. The first shot raises the alarm: the officer runs for cover. If he reaches a building, the mission has failed.', 'The radio spotter shows only ONE yellow beam (a human spotter two at most) – old ones vanish at once.', 'The mission can be started alone.']],
  ['0.52.1', 'Gras dunkler und grüner', 'Grass darker and greener', ['Das Gras passt jetzt farblich zu Büschen und Bäumen: dunkler, grüner, nicht mehr gelb-hell.'], ['Grass now matches bushes and trees: darker, greener, no longer pale yellow.']],
  ['0.52.0', 'Handy schneller, Spur überall, Lauf- und Duck-Animation neu', 'Faster on phones, trails everywhere, new run and crouch animation', ['Handy: Das Bodenmuster wird viel billiger gerechnet, die Anzeigen zeichnen ohne Weichzeichner; „Hoch" ist jetzt das 1,6-Fache.', 'Auf jeder Karte bleibt eine flache, eingedrückte Spur zurück – wie im Schnee, nur weniger tief.', 'Rennen und geduckt Schleichen: Beine, Arme und Oberkörper bewegen sich jetzt um die richtige Achse; der Kopf ist aufgerichtet.'], ['Phone: the ground pattern is computed far more cheaply, HUD panels draw without blur; "High" is now 1.6×.', 'Every map keeps a shallow pressed-in trail – like snow, only less deep.', 'Running and crouch-walking: legs, arms and torso now move around the correct axis; the head is raised.']],
  ['0.51.1', 'Hellere Spuren', 'Lighter trails', ['Spuren in Gras, Schlamm und Schnee sind deutlich heller: platt gedrücktes Gras ist gelblich statt fast schwarz, die Bahn am Boden nur leicht erdig.'], ['Trails in grass, mud and snow are much lighter: flattened grass is yellowish instead of almost black, the track on the ground only slightly earthy.']],
  ['0.51.0', 'Handy: feste Auflösung, Bildtafeln in der Übersicht', 'Phone: fixed resolution, billboards in the overview', ['Am Handy wechselt die Auflösung nicht mehr; sie steht fest.', 'In der Übersicht werden Bäume und Sträucher am Handy als Bildtafeln gezeichnet – ein Bruchteil der Dreiecke bei gleichem Aussehen.', 'Am Boden: volle Modelle bis 36 m, dahinter zwei leichtere Stufen; Kleinkram bis 40 m, Sichtweite 105 m.', 'Von der Kulisse außerhalb des Spielfelds steht am Handy nur jeder zweite Baum.'], ['On phones the resolution no longer changes; it is fixed.', 'In the overview trees and shrubs are drawn as billboards on phones – a fraction of the triangles with the same look.', 'On the ground: full models up to 36 m, two lighter levels beyond; clutter up to 40 m, view distance 105 m.', 'Of the scenery outside the play area only every second tree is shown on phones.']],
  ['0.50.2', 'Handy: Auflösung und Übersicht nachgeschärft', 'Phone: resolution and overview refined', ['Die 30-Bilder-Erkennung verlangt jetzt gleichmäßige Bilder; eine überlastete Szene regelt wieder herunter.', 'In der Handy-Übersicht zeigen ferne Bäume nur noch Stamm und wenige große Blattflächen.'], ['The 30 fps detection now requires steady frames; an overloaded scene lowers the resolution again.', 'In the phone overview distant trees show only trunk and a few large leaf cards.']],
  ['0.50.1', 'Handy: leichtere Übersicht, Auflösung regelt richtig', 'Phone: lighter overview, resolution control fixed', ['Handy: In der Übersicht werden Graskacheln und Figurenmodelle weggelassen.', 'Die Automatik hielt eine langsame Szene für eine 30-Bilder-Grenze des Geräts und stellte auf volle Auflösung – behoben.', 'Die Leistungsmessung zeigt jetzt auch „4K" an.'], ['Phone: grass tiles and character models are skipped in the overview.', 'The automatic mode mistook a slow scene for a 30 fps device cap and switched to full resolution – fixed.', 'The performance report now shows "4K" too.']],
  ['0.50.0', 'Turm, Fahrzeuge und Pflanzen aus der Bauapp', 'Tower, vehicles and plants from the build app', ['Der Turm ist jetzt der Holz-Wachturm aus der Bauapp (am PC mit 4K-Textur). Aus der Sicht des Schützen sind die Geländerholme ausgeblendet.', 'Verstärkung fährt im Lastwagen, Sanitäter im Kastenwagen – beide aus der Bauapp.', 'PC: alle Pflanzen, Felsen, Farne und Stümpfe neu mit 4K gebacken; Einstellung Texturen: 4K / Scharf / Sparsam.', 'Handy bleibt bei den leichten 256-px-Modellen.'], ['The tower is now the wooden watchtower from the build app (4K texture on PC). The railing bars are hidden in the view of the shooter.', 'Reinforcements arrive in a truck, medics in a van – both from the build app.', 'PC: all plants, rocks, ferns and stumps freshly baked at 4K; setting Textures: 4K / Sharp / Light.', 'Phones keep the light 256 px models.']],
  ['0.49.0', 'Einsatz hängt nicht mehr, Soldaten als Modell, schärfere Schatten', 'Mission no longer stalls, soldier models, sharper shadows', ['Operation: Hat ein Trupp weniger als zwei Einsatzfähige, dürfen die anderen Trupps seine Aufgabe übernehmen – Bots tun das von selbst.', 'Verstärkung und Sanitäter nutzen die Soldatenfigur des Schützen; der Geländewagen ist neu gebaut.', 'PC: Scharfe Baumschatten, die der Figur folgen; volle Baum- und Strauchmodelle nur rund um die Kamera, in der Ferne leichtere.', 'Ferne Graskacheln zeigen weniger Büschel, am Boden wird immer nur der sichtbare Umkreis gezeichnet.'], ['Operation: if a squad has fewer than two fit members, the other squads may take over its task – bots do so on their own.', 'Reinforcements and medics use the tower soldier figure; the off-road truck is rebuilt.', 'PC: sharp tree shadows that follow the character; full tree and shrub models only around the camera, lighter ones in the distance.', 'Distant grass tiles show fewer tufts; on the ground only the visible surroundings are drawn.']],
  ['0.48.0', 'Pflanzen neu aus der Bauapp, Licht wie in der Bauapp', 'Plants re-exported from the build app, lighting like the build app', ['Alle Bäume, Sträucher, Farne, Gräser, Stümpfe und Felsen sind neu aus der aktuellen Bauapp gebacken, mit 256-px-Texturen.', 'Licht nach dem Vorbild der Bauapp: warme Sonne, heller Rückschein vom Boden, weiche Schatten; am PC zusätzlich Umgebungslicht.'], ['All trees, shrubs, ferns, grasses, stumps and rocks are freshly baked from the current build app with 256 px textures.', 'Lighting modelled on the build app: warm sun, bright bounce light from the ground, soft shadows; on PC also environment light.']],
  ['0.47.2', 'Third-Person-Kamera und große Vorbereitung', 'Third-person camera and large preparation screen', ['Die Kamera schaut jetzt wie in einem Third-Person-Spiel über die Schulter nach vorn; die Maus dreht frei nach oben und unten.', 'Blätter und Äste zwischen Kamera und Figur werden ausgeblendet.', 'PC: In der Vorbereitung ist die Lagekarte groß links, Zeit, Werkzeuge, Erklärung und Perks stehen als Spalte rechts.', 'Die Turm-Marke weicht den Anzeigen aus.'], ['The camera now looks forward over the shoulder like a third-person game; the mouse turns freely up and down.', 'Leaves and branches between camera and character are hidden.', 'PC: in preparation the map is large on the left; timer, tools, help and perks form a column on the right.', 'The tower marker keeps clear of the HUD.']],
  ['0.47.1', 'Ducken, freies Zielen, ruhigere Anzeigen', 'Crouch, free aim, calmer markers', ['Operation: geduckt schleichen (Knopf „Ducken" oder V) – schneller als kriechen, aber im Blick des Schützen wird man markiert.', 'Pistole ziehen (Knopf oder F): Blick über die Schulter, frei nach oben und unten zielen; geschossen wird aufs Fadenkreuz.', 'Truppmitglieder: dünne Eckwinkel statt dicker Rahmen, kleine Namen.', 'Kreuz auch an der eigenen Figur, wenn man am Boden liegt; liegt ein ganzer Trupp, bleibt es aus der Ferne groß.', 'Der Fleck unter der Figur ist weg.', 'Das helle Tuch neben den Landepunkten ist weg: dort liegen jetzt eine Kiste und ein Seilbündel.', 'Figuren außerhalb des Bildes oder im Dunst werden weder gezeichnet noch animiert.', 'Handy: Die Grasdecke wird aus großer Höhe gleichmäßig ausgedünnt; Tropfenringe gibt es nur in Bodennähe.'], ['Operation: crouch-walk (button or V), pistol aims freely over the shoulder (button or F), thin corner marks instead of thick squad frames, smaller names, cross on your own downed character, patch under the figure removed.', 'The pale cloth next to the landing points is gone: a crate and a rope coil lie there now.', 'Figures outside the picture or in the haze are neither drawn nor animated.', 'Phone: the grass cover is thinned evenly from high above; rain rings only near the ground.']],
  ['0.47.0', 'Bauapp-Bäume, heller Waldboden, HUD ohne Überlappen', 'Build-app trees, brighter forest floor, HUD without overlap', ['Wald, Steppe und Ruinen nutzen jetzt die Bäume und Sträucher aus der Bauapp; in der Ferne mit weniger Blattflächen.', 'Der Waldboden ist deutlich heller und hat Laub-, Erd- und Moosflecken statt einer schwarzen Fläche.', 'Das Gras bleibt da, wenn man von oben auf die eigene Figur schaut.', 'Der Ghillie-Anzug nimmt die Farben der Karte an.', 'HUD: Felder ordnen sich selbst, nichts überdeckt sich mehr; Sprechblasen weichen aus.', 'Im Spiel: Menü-Knopf mit Einstellungen, HUD anpassen und Lobby verlassen.', 'Handy: Kleinkram am Boden wird nur in der Nähe gezeichnet, die Übersicht kostet deutlich weniger.'], ['Forest, steppe and ruins now use the trees and shrubs from the build app; fewer leaf cards in the distance.', 'The forest floor is much brighter with litter, soil and moss patches.', 'Grass stays when you look down at your own character.', 'The ghillie suit takes on the colours of the map.', 'HUD: panels arrange themselves, nothing overlaps; speech bubbles keep clear.', 'In game: menu button with settings, HUD editor and leave lobby.', 'Phone: ground clutter is only drawn nearby, the overview costs far less.']],
  ['0.46.1', 'Fernstellung ausgebaut', 'Long-range position built', ['Am Hang steht jetzt eine richtige Stellung: Sandsackwall, Tarnnetz, Spektiv, Munitionskiste und Liegematte.', 'Die schwebenden Himmelsrichtungs-Buchstaben und Zonenringe sind aus der Fernsicht verschwunden.'], ['The hillside now has a proper position: sandbag wall, camo net, spotting scope, ammo crate and shooting mat.', 'The floating compass letters and zone rings are gone from the long-range view.']],
  ['0.46.0', 'Koop auf große Distanz, neuer Hubschrauber', 'Long-range co-op, new helicopter', ['Spotter (Koop): Sniper und Spotter liegen jetzt auf einem Hang rund 450 m vom Turm – Ziele auf 300 bis 600 m, Steppe als Karte.', 'Echte Geschossgeschwindigkeiten und Luftwiderstand: je nach Gewehr 4 bis 8 Klicks Höhe, Flugzeit bis über eine Sekunde, Wind zählt.', 'Zielfernrohr dort mit 3×, 11× und 27×.', 'Hubschrauber: geladenes Modell („Rescue Helicopter“ von blueskinrulez, CC-BY 4.0), olivgrün lackiert, mit drehendem Rotor.'], ['Spotter (co-op): sniper and spotter now lie on a hillside about 450 m from the tower – targets at 300 to 600 m, steppe map.', 'Real muzzle velocities and drag: 4 to 8 clicks of elevation depending on the rifle, flight time over a second, wind matters.', 'Scope there with 3×, 11× and 27×.', 'Helicopter: downloaded model (“Rescue Helicopter” by blueskinrulez, CC-BY 4.0), painted olive, with spinning rotor.']],
  ['0.45.1', 'Pistole und Messer ziehen, Rauch, Regen', 'Draw pistol and knife, smoke, rain', ['Handy: Pistole oder Messer antippen nimmt sie in die Hand – mit Fadenkreuz in der Bildmitte, näherer Kamera und großem roten Auslöser. Noch einmal antippen steckt sie weg.', 'Rauch: wolkige Ballen, die sich drehen, quellen und verwehen; die bunten Punkte sollten weg sein.', 'Regen: Der nasse Boden wird nicht mehr fast schwarz.', 'Namensschilder schärfer.'], ['Phone: tapping pistol or knife draws it – crosshair in the centre, closer camera and a big red trigger. Tap again to holster.', 'Smoke: cloudy puffs that turn, swell and drift; the coloured dots should be gone.', 'Rain: wet ground no longer turns almost black.', 'Sharper name tags.']],
  ['0.45.0', 'HUD anpassen, Abseilen, Leuchtspur, Zuschauer', 'HUD editor, fast-roping, tracer, spectator', ['HUD anpassen: In den Einstellungen starten, dann im Spiel jedes Element ziehen, mit − und + in der Größe ändern; rastet an Mitte, Rändern und Nachbarn ein.', 'Handy: Am Boden werden ferne Bäume weggelassen (schneller), Aufgabenliste und Funk kleiner, Tipp auf die Minikarte öffnet das Tablet.', 'Hubschrauber neu: rundes Modell, neigt sich im Flug, fängt vor dem Schweben ab, Rotorgeräusch; Seile hängen durch und pendeln, Abseilen bremst vor dem Boden.', 'Landepunkte als große Ringe mit Truppname und Stärke; Trupps sind gleich groß, beim Wechsel tauscht ein Bot.', 'Antennenplatz mit Lichtsäule. Lobby: „Nur zuschauen“. Übersicht lässt sich weiter herauszoomen.', 'Der Schuss des Snipers fliegt jetzt sichtbar als Leuchtspur vom Turm zum Einschlag.', 'Koop: „Ich will Spotter sein“ in der Lobby, wie beim Sniper.', 'Die Anzeige sitzt klein in der Ecke oben rechts; antippen klappt Einzelheiten und den Messknopf auf. Der Test lässt sich auch in den Einstellungen starten.', 'Erkennt, wenn das Gerät nur 30 Bilder je Sekunde zulässt (iPhone im Stromsparmodus), und bleibt dann scharf statt die Auflösung ganz herunterzudrehen.', 'Übersicht von oben braucht wieder weniger Zeichenaufrufe.'], ['Edit HUD: start it in the settings, then drag every element in a match, resize with − and +; snaps to centre, edges and neighbours.', 'Phone: far trees are skipped on the ground (faster), task list and radio smaller, tapping the minimap opens the tablet.', 'New helicopter: rounded model, banks in flight, flares before hovering, rotor sound; ropes sag and swing, descent brakes before the ground.', 'Landing points as big rings with squad name and size; squads are equal, a bot swaps when you switch.', 'Antenna site with a light column. Lobby: “Spectate only”. The overview zooms out further.', 'The sniper’s shot now visibly flies as a tracer from the tower to the impact.', 'Co-op: “I want to be spotter” in the lobby, like for the sniper.', 'The display sits small in the top right corner; tap it for details and the test button. The test can also be started from the settings.', 'Detects when the device only allows 30 fps (iPhone in Low Power Mode) and then stays sharp instead of dropping the resolution all the way.', 'The overhead view needs fewer draw calls again.']],
  ['0.44.1', 'Leistungsanzeige', 'Performance display', ['Die Leistungsanzeige ist jetzt von Anfang an eingeschaltet. Ausschalten: Zahnrad im Hauptmenü.'], ['The performance display is now on by default. Turn it off via the gear icon in the main menu.']],
  ['0.44.0', 'Einstellungen und Sichtfeld-Laden', 'Settings and view culling', ['Zahnrad im Hauptmenü: Sprache, Auflösung, Texturen, Blick-Empfindlichkeit, Lautstärke, Leistungsanzeige.', 'Bäume, Büsche und Felsen sind in Kreissektoren geteilt: Gezeichnet wird nur, was gerade im Sichtfeld liegt – beim Blick durchs Zielfernrohr deutlich weniger.', 'Spind und Waffentisch: alle Gewehre, Tarnungen, Mündungen, Fadenkreuze, Anhänger und Ghillie-Farben sind wieder wählbar (seit 0.43.2).'], ['Gear icon in the main menu: language, resolution, textures, look sensitivity, volume, performance display.', 'Trees, bushes and rocks are split into sectors: only what is in view gets drawn – far less through the scope.', 'Locker and weapon table: all rifles, camos, muzzles, reticles, charms and ghillie colours are selectable again (since 0.43.2).']],
  ['0.43.3', 'Leistungsmessung', 'Performance test', ['Im Menü „Leistung: an“ schalten: Im Spiel steht dann links die Anzeige (Bilder je Sekunde, Zeit je Bild, Auflösung, Dreiecke).', '„Messung starten“ prüft 13 Sekunden lang vier Auflösungen und zeigt einen Text zum Kopieren.', 'Die automatische Auflösung zielt jetzt auf 60 Bilder je Sekunde.'], ['Switch “Perf: on” in the menu: in a match the display sits on the left (frames per second, frame time, resolution, triangles).', '“Run test” checks four resolutions for 13 seconds and shows a text to copy.', 'Automatic resolution now aims for 60 frames per second.']],
  ['0.43.2', 'Spind und Waffentisch repariert', 'Locker and weapon table fixed', ['Die Auswahl im Spind und am Waffentisch ist wieder da.', 'Figur und Waffe stehen in der freien Fläche neben oder über dem Menü, im Hoch- und Querformat.', 'Blick durchs Visier: nach oben und unten schauen geht jetzt.', 'Kleinere Kopier-Knöpfe in der Lobby.'], ['The selection in the locker and at the weapon table is back.', 'Figure and weapon sit in the free area beside or above the menu, portrait and landscape.', 'Looking through the scope: you can now look up and down.', 'Smaller copy buttons in the lobby.']],
  ['0.43.1', 'Lagekarte des Snipers', 'Sniper prep map', ['Überwachte Bereiche sind orange mit Augen-Muster, das Sperrgebiet rot mit Kreuzen und beschriftet wie die anderen.', 'Fehler behoben: Ein Tipp setzte ein Gebiet und nahm es gleich wieder weg.', 'In der Vorbereitung bleibt alles änderbar, bis die Zeit um ist: Gebiete, Minen, Melder, Scheinwerfer.', 'Lagekarte zoomen: zwei Finger, Mausrad oder + / −, mit dem Finger verschieben.'], ['Watched areas are orange with an eye pattern, the no-go area red with crosses and labelled like the others.', 'Fixed: one tap placed an area and removed it again.', 'During prep everything stays editable until time is up: areas, mines, sensors, spotlights.', 'Zoom the prep map: two fingers, wheel or + / −, drag to pan.']],
  ['0.43.0', 'Abseilen, Landepunkte, Vorbereitung änderbar', 'Fast-roping, landing points, editable prep', ['Operation: Der Sniper kann bis zum Absetzen der Trupps alles umstellen – Mine antippen = aufnehmen, in ein überwachtes Gebiet tippen = aufheben, Melder antippen = entfernen, Scheinwerfer beliebig oft versetzen.', 'Angreifer: drei feste Landepunkte, jede Partie woanders und immer aus drei Richtungen. Landepunkt antippen = Trupp wählen, änderbar bis „Bereit“ und Abflug.', 'Neuer Transporthubschrauber; die Trupps seilen sich ab statt mit dem Fallschirm zu springen.', 'Neu: Stufen und Dienstgrade. Jede beendete Partie bringt XP (40 plus 10 je Punkt), vom Schützen bis zum General. Zu sehen im Menü und am Ende der Partie.', 'Sniper-Wunsch: Jeder kann sich melden, in der Spielerliste steht „WILL SNIPER“, gelost wird unter den Gemeldeten (wer zuletzt dran war, setzt aus).', 'Eigene Anleitung für den Spotter-Modus. Lobby auf dem Handy kompakter, mehr Abstand zwischen den Abschnitten.', 'Der Lobby-Code ist jetzt eine Koordinate im Meldegitter, z. B. „32U NB 48 21“. Alte Codes funktionieren weiter.', 'Lobby: „Link kopieren“ steht neben „Code kopieren“; Hinweis „Mindestens 2 Spieler“ in Rot; Anleitung direkt unter dem Spielmodus; „↺ Standard“ setzt die Regeln zurück; der Titel zeigt statt des Codes die Datum-Zeit-Gruppe der Lobby.', 'Dieser „Was ist neu“-Knopf.'], ['Operation: until the squads are dropped the sniper can rearrange everything – tap a mine to pick it up, tap inside a watched area to remove it, tap a sensor to remove it, move spotlights as often as you like.', 'Attackers: three fixed landing points, different every match and always from three directions. Tap a landing point = choose squad, changeable until “Ready” and take-off.', 'New transport helicopter; squads fast-rope down instead of parachuting.', 'New: levels and ranks. Every finished match gives XP (40 plus 10 per point), from Private to General. Shown in the menu and at the end of a match.', 'Sniper wish: anyone can volunteer, the player list shows “WANTS SNIPER”, the draw is among volunteers (the last sniper sits out).', 'Separate guide for Spotter mode. Lobby more compact on phones, more space between sections.', 'The lobby code is now a grid coordinate, e.g. “32U NB 48 21”. Old codes still work.', 'Lobby: “Copy link” sits next to “Copy code”; the “At least 2 players” notice is red; guide right below the game mode; “↺ Defaults” resets the rules; the title shows the lobby date-time group instead of the code.', 'This “What’s new” button.']],
  ['0.42.0', 'Spotter-Koop und neue Lobby', 'Spotter co-op and new lobby', ['Neuer Modus „Spotter (Koop)": zu zweit im Turm, einer zielt, einer sagt Entfernung, Wind und Klicks an.', 'Lobby neu geordnet: Modus oben, Karte/Wetter/Uhrzeit als Auswahllisten, Regeln mit Etikett für Sniper oder Schleicher.', 'Lobby-Code groß zum Kopieren und im Server-Browser eingebbar.', 'Spind und Waffentisch hinter einer Lasche am linken Rand.', 'Die Oberfläche wächst auf großen Bildschirmen mit.'], ['New mode "Spotter (co-op)": two in the tower, one aims, one calls range, wind and clicks.', 'Lobby reordered: mode on top, map/weather/time as dropdowns, rules tagged for sniper or crawlers.', 'Lobby code large for copying, and can be entered in the server browser.', 'Locker and weapon table behind a tab on the left edge.', 'The interface scales up on large screens.']],
  ['0.41.0', 'Karte „Verlassenes Dorf"', 'Map "Abandoned village"', ['Neue Karte mit zwölf verfallenen Häusern und Pflanzen aus der Bauapp.', 'Schalter „Texturen: scharf/sparsam" im Menü.', 'Lobbys bis 24 Spieler im Server-Browser; Operation füllt die Lobby mit Bots auf.'], ['New map with twelve ruined houses and plants from the build app.', 'Menu switch "Textures: sharp/light".', 'Lobbies up to 24 players in the server browser; Operation fills the lobby with bots.']],
  ['0.40.0', 'Operation: Lagekarte und klügere Bots', 'Operation: command map and smarter bots', ['Lagekarte mit Zoom; ein Heli-Knopf, dann Ring antippen; Mörserziele einzeln setzen, 12 Schuss in Dreier-Salven.', 'Sperrgebiet violett, überwachter Bereich rot.', 'Anzeige, warum ein Trupp aufgeklärt wurde. Trupps kommen aus verschiedenen Richtungen.', 'Bots gehen von Deckung zu Deckung und erstarren bei Einschlägen.'], ['Command map with zoom; one heli button, then tap a ring; place mortar targets one by one, 12 shells in salvos of three.', 'Restricted zone violet, watched area red.', 'Shows why a squad was revealed. Squads arrive from different directions.', 'Bots move from cover to cover and freeze near impacts.']],
  ['0.39', 'Handy', 'Phone', ['Kleineres HUD, größeres Zielfernrohr, flüssiger durch angepasste Auflösung.', 'Anflug im Hubschrauber zum Startpunkt; grüne Punkte über den eigenen Soldaten des Snipers.'], ['Smaller HUD, larger scope, smoother through adaptive resolution.', 'Helicopter flight to the start point; green dots over the sniper\'s own soldiers.']],
];
function neuZeig() { const de = sprache === 'de';
  $('neuBox').innerHTML = `<div class="karte"><h2>${W('WAS IST NEU', "WHAT'S NEW")}</h2><div class="liste">${NEUES.map(n => `<section><h3><b>V${n[0]}</b> ${esc(de ? n[1] : n[2])}</h3><ul>${(de ? n[3] : n[4]).map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>`).join('')}</div><button id="neuZu" class="voll">${W('Schließen', 'Close')}</button></div>`;
  zeig($('neuBox'), true); speicher.set('st_neu', NEUES[0][0]); $('neuKn').classList.remove('frisch'); }
$('neuKn').onclick = () => { ton.klick(); neuZeig(); };
$('karte').addEventListener('pointerdown', e => { if (S.schirm !== 'spiel' || hudEdit.an) return; if (opLauf() && opui.tabUm) { e.preventDefault(); e.stopPropagation(); opui.tabUm(); } else if (handyHud()) { e.preventDefault(); e.stopPropagation(); const k = $('karte'), an = k.classList.toggle('nahKarte'); clearTimeout(k._zu); if (an) k._zu = setTimeout(() => k.classList.remove('nahKarte'), 5000); } }); /* Tipp auf die Minikarte öffnet das Tablet */
/* HUD anpassen: Jedes Element der Spielanzeige lässt sich verschieben und in der Größe ändern. Beim Ziehen rastet es an der Bildschirmmitte, an den Rändern und an den Kanten der anderen Elemente ein. Gespeichert je Gerät und Ausrichtung. */
const HUD_IDS = ['links', 'oben', 'karte', 'spMenu', 'knoepfe', 'opPanel', 'opAbz', 'opAktion', 'opLeiste', 'opFunk', 'opTrupp', 'spHud', 'perf', 'hinweis', 'banner', 'unten', 'stick', 'turmMarke'];
/* Namen für den HUD-Editor; Felder, die nur zeitweise erscheinen (Hinweis, Meldung, Aktion …), werden dort mit einem Platzhalter eingeblendet */
const HUD_NAME = { links: ['Status', 'Status'], oben: ['Phase · Zeit', 'Phase · time'], karte: ['Radar', 'Radar'], spMenu: ['Menü', 'Menu'], knoepfe: ['Knöpfe (alle)', 'Buttons (all)'], opPanel: ['Aufgaben', 'Tasks'], opAbz: ['Dein Trupp', 'Your squad'], opAktion: ['Aktion · Verwundet', 'Action · wounded'], opLeiste: ['Aktionsleiste (alle)', 'Action bar (all)'], opFunk: ['Funk', 'Radio'], opTrupp: ['Trupp', 'Squad'], spHud: ['Zielfernrohr · Spotter', 'Scope · spotter'], perf: ['Leistung', 'Performance'], hinweis: ['Hinweis', 'Hint'], banner: ['Meldung', 'Message'], unten: ['Tastenhilfe', 'Key help'], stick: ['Steuerknüppel', 'Stick'], turmMarke: ['Turm-Anzeige', 'Tower marker'] };
const HUD_GRUPPEN = ['knoepfe', 'opLeiste']; /* deren Knöpfe lassen sich zusätzlich einzeln verschieben: Schlüssel „gruppe/knopf" */
const hudEl = id => { const i = id.indexOf('/'); if (i < 0) return $(id); const g = $(id.slice(0, i)); return g ? g.querySelector('button[data-a="' + id.slice(i + 1).replace(/[^a-z0-9_-]/gi, '') + '"]') : null; };
const hudZoom = el => { let z = 1; for (let e = el; e && e !== document.documentElement; e = e.parentElement) z *= parseFloat(getComputedStyle(e).zoom) || 1; return z || 1; };
const hudAlle = () => { const l = HUD_IDS.slice(); for (const g of HUD_GRUPPEN) { const e = $(g); if (e && !e.hidden) for (const b of e.querySelectorAll('button[data-a]')) l.push(g + '/' + b.dataset.a); } for (const k in hudDaten) if (k.includes('/') && !l.includes(k)) l.push(k); return l; };
/* Nichts im HUD darf sich überdecken. Alle 0,3 s werden die Felder gemessen und in Spalten geordnet: links Status → Trupp → Aufgaben,
   rechts Radar → Leistung/Menü → Funk; unten bleibt der Hinweis über den Knöpfen. Was man im HUD-Editor selbst verschoben hat, bleibt, wo es ist. */
const ORD_U = [['opAbz', ['links', 'oben']], ['opPanel', ['links', 'oben', 'opAbz']], ['spMenu', ['karte']], ['perf', ['karte']], ['opFunk', ['karte', 'perf', 'spMenu']], ['spHud', ['links']], ['hinweis', ['oben', 'links', 'opAbz', 'opPanel']]], ORD_O = [['opAktion', ['opLeiste', 'knoepfe']]];
function hudOrdnen() {
  const im = S.schirm === 'spiel' && !film; document.body.classList.toggle('imSpiel', im); const kn = $('spMenu'); if (kn) kn.hidden = !im; if (hudEdit.an) return;
  /* 1. alles lesen (eine einzige Layoutberechnung) */
  const RC = new Map(), ZM = new Map(), YM = new Map(), lies = id => { if (RC.has(id)) return RC.get(id); const e = $(id); let r = null; if (e && !e.hidden) { const q = e.getBoundingClientRect(); if (q.width > 2 && q.height > 2) r = { left: q.left, top: q.top, right: q.right, bottom: q.bottom }; } RC.set(id, r); return r; };
  const yVon = e => { const t = (e.style.translate || '').split(' '); return parseFloat(t[1]) || 0; };
  if (im) for (const [id, refs] of [...ORD_U, ...ORD_O]) { lies(id); refs.forEach(lies); const e = $(id); if (e) { ZM.set(id, parseFloat(getComputedStyle(e).zoom) || 1); YM.set(id, yVon(e)); } } const frei = im ? ['links', 'oben', 'karte', 'opPanel', 'opAbz', 'opFunk', 'perf', 'knoepfe', 'opLeiste', 'opAktion', 'banner'] : []; frei.forEach(lies);
  /* 2. rechnen: verschobene Felder gelten für die folgenden schon an neuer Stelle. 3. schreiben */
  const neu = new Map(), rueck = (id, y) => { const r = RC.get(id), d = (y - YM.get(id)) * ZM.get(id); if (r) { r.top += d; r.bottom += d; } neu.set(id, y); };
  for (const [id, refs] of ORD_U) { const e = $(id); if (!e || hudDaten[id]) continue; if (!im) { neu.set(id, 0); continue; } const r = RC.get(id); if (!r) continue; const z = ZM.get(id), top0 = r.top - YM.get(id) * z; let grenze = -1e9;
    for (const q of refs) { const b = RC.get(q); if (b && r.left < b.right - 2 && r.right > b.left + 2) grenze = Math.max(grenze, b.bottom + 5); } rueck(id, Math.round(Math.max(0, grenze - top0) / z)); }
  for (const [id, refs] of ORD_O) { const e = $(id); if (!e || hudDaten[id]) continue; if (!im) { neu.set(id, 0); continue; } const r = RC.get(id); if (!r) continue; const z = ZM.get(id), bot0 = r.bottom - YM.get(id) * z; let grenze = 1e9;
    for (const q of refs) { const b = RC.get(q); if (b && r.left < b.right - 2 && r.right > b.left + 2 && b.top > innerHeight * .45) grenze = Math.min(grenze, b.top - 6); } rueck(id, Math.round(Math.min(0, grenze - bot0) / z)); }
  for (const [id, y] of neu) { const e = $(id), t = y ? '0px ' + y + 'px' : ''; if (Math.abs(yVon(e) - y) >= 1 || (!y && e.style.translate)) e.style.translate = t; }
  window.__hudR = frei.map(id => RC.get(id)).filter(Boolean).map(r => [r.left, r.top, r.right, r.bottom]); /* Sprechblasen der Kameraden weichen den Feldern aus: opui fragt diese Liste ab */
}
/* Neu geordnet wird nur, wenn sich wirklich etwas ändert: Größe eines Feldes, ein- oder ausgeblendet, Bildschirm gedreht. Mehrere Änderungen werden zusammengefasst. */
var hudFaellig = 0; function hudNeu() { S.hudVer = (S.hudVer || 0) + 1; S.kompB = 0; if (hudFaellig) return; hudFaellig = setTimeout(() => { hudFaellig = 0; try { hudOrdnen(); } catch (e) { console.warn('HUD ordnen', e); } }, 40); }
{ const ro = new ResizeObserver(hudNeu), mo = new MutationObserver(hudNeu); for (const id of ['hud', 'links', 'oben', 'karte', 'knoepfe', 'opPanel', 'opAbz', 'opAktion', 'opLeiste', 'opFunk', 'perf', 'hinweis', 'banner', 'spHud', 'blind']) { const e = $(id); if (!e) continue; ro.observe(e); mo.observe(e, { attributes: true, attributeFilter: ['hidden'] }); } setInterval(() => { const a = S.schirm + !!film; if (a !== S.hudA) { S.hudA = a; hudNeu(); } }, 500); }
/* Menü im Spiel: Einstellungen, HUD anpassen, Lobby verlassen */
const spMenuBox = document.createElement('div'); spMenuBox.id = 'spMenuBox'; spMenuBox.hidden = true; document.body.appendChild(spMenuBox);
{ const k = document.createElement('button'); k.id = 'spMenu'; k.hidden = true; k.textContent = '☰'; k.setAttribute('aria-label', 'Menü'); document.body.appendChild(k);
  const st = document.createElement('style'); st.textContent = `#spMenu{position:fixed;right:max(6px,env(safe-area-inset-right));top:max(8px,env(safe-area-inset-top));z-index:31;width:32px;height:28px;min-width:0;padding:0;font:700 15px/1 system-ui,sans-serif;background:rgba(9,12,14,.82);color:#e6eef2;border:1px solid #56626a;clip-path:none;box-shadow:none;pointer-events:auto}#spMenu[hidden]{display:none}
body.imSpiel #perf{right:calc(max(6px,env(safe-area-inset-right)) + 38px)}
#spMenuBox{position:fixed;inset:0;z-index:44;background:rgba(4,6,7,.8);display:flex;align-items:center;justify-content:center;padding:14px}#spMenuBox[hidden]{display:none}
#spMenuBox .karte{zoom:var(--z,1);width:min(340px,100%);display:flex;flex-direction:column;gap:9px}#spMenuBox h2{margin:0 0 4px;font-size:16px;letter-spacing:.16em}#spMenuBox button{width:100%}#spMenuBox button.rot{background:#3a1512;color:#ffb0a4;border:1px solid #e5372b}
@media (orientation:landscape) and (max-height:520px){#opFunk div:nth-last-child(n+3){display:none}}
@media (pointer:coarse) and (orientation:portrait){body.opAn #hinweis{left:max(8px,env(safe-area-inset-left));right:calc(42vw + 22px);transform:none;max-width:none;top:112px}#opAktion{left:max(8px,env(safe-area-inset-left)) !important;right:136px !important;transform:none !important;min-width:0 !important;max-width:none !important}}`; document.head.appendChild(st);
  let sicher = false; const zeichne = () => { spMenuBox.innerHTML = `<div class="karte box"><h2>${W('MENÜ', 'MENU')}</h2><button data-a="w">${W('Weiter spielen', 'Resume')}</button><button data-a="e" class="zweit">⚙ ${W('Einstellungen', 'Settings')}</button><button data-a="h" class="zweit">${W('HUD anpassen', 'Edit HUD')}</button><button data-a="x" class="rot">${sicher ? W('Wirklich verlassen? Nochmal tippen', 'Really leave? Tap again') : W('Lobby verlassen', 'Leave lobby')}</button></div>`; };
  k.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); ton.klick(); sicher = false; zeichne(); spMenuBox.hidden = false; if (document.pointerLockElement) document.exitPointerLock(); });
  spMenuBox.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) { if (e.target === spMenuBox) spMenuBox.hidden = true; return; } const a = b.dataset.a; ton.klick();
    if (a === 'w') spMenuBox.hidden = true; else if (a === 'e') { spMenuBox.hidden = true; einstZeig(); } else if (a === 'h') { spMenuBox.hidden = true; if (typeof hudStart === 'function') hudStart(); } else if (a === 'x') { if (!sicher) { sicher = true; zeichne(); } else { spMenuBox.hidden = true; lobbyVerlassen(); } } }); }
{ const h1 = document.querySelector('#menue h1') || document.querySelector('h1'); if (h1) h1.dataset.v = VERSION; }
const hudKey = () => 'st_hud_' + (innerWidth > innerHeight ? 'q' : 'h'), hudEdit = { an: false, wahl: null, zug: null };
let hudDaten = {}; const hudLaden = () => { try { hudDaten = JSON.parse(speicher.get(hudKey()) || '{}') || {}; } catch (e) { hudDaten = {}; } hudAnwenden(); };
const hudCss = document.createElement('style'); document.head.appendChild(hudCss);
function hudAnwenden() { /* Verschiebung ist in Bildschirmpunkten gespeichert; Felder mit eigener Vergrößerung (zoom) brauchen sie umgerechnet, sonst landet das Feld nach dem Loslassen woanders */
  for (const id of HUD_IDS) { const el = $(id); if (!el) continue; const d = hudDaten[id], z = d ? hudZoom(el) : 1; el.style.translate = d && (d.x || d.y) ? Math.round(d.x / z) + 'px ' + Math.round(d.y / z) + 'px' : ''; el.style.scale = d && d.s && d.s !== 1 ? String(d.s) : ''; }
  let css = ''; for (const id in hudDaten) { if (!id.includes('/')) continue; const d = hudDaten[id], [g, a] = id.split('/'), ge = $(g), z = ge ? hudZoom(ge) : 1; if (!d || !/^[a-z0-9_-]+$/i.test(a) || !HUD_GRUPPEN.includes(g)) continue; css += `#${g} button[data-a="${a}"]{translate:${Math.round(d.x / z)}px ${Math.round(d.y / z)}px;${d.s && d.s !== 1 ? 'scale:' + d.s + ';' : ''}position:relative;z-index:2}\n`; } hudCss.textContent = css; hudNeu(); }
const hudBox = document.createElement('div'); hudBox.id = 'hudBox'; hudBox.hidden = true; document.body.appendChild(hudBox);
function hudZeichne() { let h = `<div class="leiste"><b>${W('HUD ANPASSEN', 'EDIT HUD')}</b><span>${W('Element ziehen · rastet an Mitte, Rändern und Nachbarn ein', 'Drag an element · snaps to centre, edges and neighbours')}</span><button data-a="-">−</button><button data-a="+">+</button><button data-a="r">${W('Element zurück', 'Reset one')}</button><button data-a="R">${W('Alles zurück', 'Reset all')}</button><button data-a="ok" class="ok">${W('Fertig', 'Done')}</button></div>`;
  for (const id of hudAlle()) { const el = hudEl(id); if (!el) continue; const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue; const nm = HUD_NAME[id] ? W(HUD_NAME[id][0], HUD_NAME[id][1]) : ''; h += `<div class="el${hudEdit.wahl === id ? ' an' : ''}${id.includes('/') ? ' kn' : ''}" data-id="${id}" style="left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px">${nm ? `<i>${nm}</i>` : ''}</div>`; }
  h += `<div class="lin v" hidden></div><div class="lin w" hidden></div>`; hudBox.innerHTML = h; }
function hudStart() { hudEdit.an = true; hudEdit.wahl = null; hudBox.hidden = false; if (document.pointerLockElement) document.exitPointerLock(); for (const id of HUD_IDS) { const el = $(id); if (el && HUD_NAME[id]) el.dataset.hn = W(HUD_NAME[id][0], HUD_NAME[id][1]); } document.body.classList.add('hudEd'); hudZeichne(); setTimeout(() => { if (hudEdit.an && !hudEdit.zug) hudZeichne(); }, 350); }
window.__hudStart = () => hudStart(); /* für Tests */
function hudEnde() { hudEdit.an = false; hudBox.hidden = true; document.body.classList.remove('hudEd'); speicher.set(hudKey(), JSON.stringify(hudDaten)); }
hudBox.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); const b = e.target.closest('button'), el = e.target.closest('.el');
  if (b) { const a = b.dataset.a, id = hudEdit.wahl; if (a === 'ok') { hudEnde(); return; } if (a === 'R') hudDaten = {}; else if (id) { const d = hudDaten[id] || (hudDaten[id] = { x: 0, y: 0, s: 1 }); if (a === 'r') delete hudDaten[id]; else d.s = klemme(+(d.s * (a === '+' ? 1.1 : 1 / 1.1)).toFixed(3), .45, 2.2); } hudAnwenden(); hudZeichne(); ton.klick(); return; }
  if (el) { const id = el.dataset.id, d = hudDaten[id] || (hudDaten[id] = { x: 0, y: 0, s: 1 }), r = hudEl(id).getBoundingClientRect(); hudEdit.wahl = id; hudEdit.zug = { id, px: e.clientX, py: e.clientY, x0: d.x, y0: d.y, r: { l: r.left, t: r.top, w: r.width, h: r.height }, pid: e.pointerId }; try { hudBox.setPointerCapture(e.pointerId); } catch (x) { } hudZeichne(); } else { hudEdit.wahl = null; hudZeichne(); } });
hudBox.addEventListener('pointermove', e => { const z = hudEdit.zug; if (!z || z.pid !== e.pointerId) return; let dx = e.clientX - z.px, dy = e.clientY - z.py; const F = 9, W0 = innerWidth, H0 = innerHeight, l = z.r.l + dx, t = z.r.t + dy, w = z.r.w, hh = z.r.h;
  /* Einrasten: Kandidaten sind Bildschirmränder, Bildschirmmitte und die Kanten und Mitten aller anderen Elemente */
  const vx = [0, W0, W0 / 2], vy = [0, H0, H0 / 2]; for (const o of hudBox.querySelectorAll('.el')) { if (o.dataset.id === z.id) continue; const r = o.getBoundingClientRect(); vx.push(r.left, r.right, r.left + r.width / 2); vy.push(r.top, r.bottom, r.top + r.height / 2); }
  let bx = null, by = null, lx = null, ly = null; for (const k of vx) for (const p of [l, l + w, l + w / 2]) { const ab = k - p; if (Math.abs(ab) < F && (bx == null || Math.abs(ab) < Math.abs(bx))) { bx = ab; lx = k; } } for (const k of vy) for (const p of [t, t + hh, t + hh / 2]) { const ab = k - p; if (Math.abs(ab) < F && (by == null || Math.abs(ab) < Math.abs(by))) { by = ab; ly = k; } }
  if (bx != null) dx += bx; if (by != null) dy += by; const d = hudDaten[z.id]; d.x = z.x0 + dx; d.y = z.y0 + dy; hudAnwenden();
  const me = hudBox.querySelector('.el.an'); if (me) { me.style.left = (z.r.l + dx) + 'px'; me.style.top = (z.r.t + dy) + 'px'; } const lv = hudBox.querySelector('.lin.v'), lw = hudBox.querySelector('.lin.w'); lv.hidden = lx == null; if (lx != null) lv.style.left = lx + 'px'; lw.hidden = ly == null; if (ly != null) lw.style.top = ly + 'px'; });
{ const los = e => { if (hudEdit.zug && hudEdit.zug.pid === e.pointerId) { hudEdit.zug = null; speicher.set(hudKey(), JSON.stringify(hudDaten)); hudZeichne(); } }; hudBox.addEventListener('pointerup', los); hudBox.addEventListener('pointercancel', los); }
addEventListener('resize', hudLaden); addEventListener('orientationchange', () => setTimeout(hudLaden, 300)); hudLaden();
$('einstKn').onclick = () => { ton.an(); if (ton.laut) ton.laut(EINST.laut); ton.klick(); einstZeig(); };
$('perfKn').onclick = () => { PERF.an = !PERF.an; speicher.set('st_perf', PERF.an ? '1' : '0'); texte(); ton.klick(); if (PERF.an) hinweisLobby(W('Leistungsanzeige an: im Spiel oben rechts.', 'Performance display on: top right in a match.')); };
$('neuBox').addEventListener('click', e => { if (e.target === $('neuBox') || e.target.id === 'neuZu') { zeig($('neuBox'), false); ton.klick(); } });
$('sprache').onclick = () => { sprache = sprache === 'de' ? 'en' : 'de'; speicher.set('st_sprache', sprache); texte(); };
$('spielen').onclick = () => starte(codeRein($('code').value || param.get('r') || ''));
$('ausr').onclick = () => { zeig($('ausrMenu'), $('ausrMenu').hidden); ton.klick(); };
$('vBeitritt').onclick = () => { const k = codeRein($('vCode').value); if (k.length < 4) { $('vCode').focus(); return; } ton.an(); starte(k); };
$('vCode').onkeydown = e => { if (e.key === 'Enter') $('vBeitritt').onclick(); };
$('mServer').onclick = () => { ton.an(); ton.klick(); serverAuf(); };
$('vZurueck').onclick = () => { ton.klick(); schirm('menue'); };
$('vNeu').onclick = () => { ton.klick(); serverNeu(); };
$('vEigen').onclick = () => starte('');
$('vListe').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.c) starte(b.dataset.c); });
const KARTEN_NAMEN = () => ({ wald: W('Wald', 'Forest'), steppe: W('Steppe', 'Steppe'), winter: W('Winterwald', 'Winter forest'), ruinen: W('Ruinen', 'Ruins'), dorf: W('Verlassenes Dorf', 'Abandoned village') });
$('lKarten').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !Z || Z.phase !== 'lobby') return; anHost({ t: 'stimme', k: b.dataset.k }); ton.klick(); });
$('lKarteS').onchange = e => { const k = e.target.value; if (!k || !Z || Z.phase !== 'lobby') return; const me = Z.sp.find(p => p.id === ich); if (me && me.vk === k) return; anHost({ t: 'stimme', k }); ton.klick(); e.target.blur(); };
$('lWetterS').onchange = e => { if (!Z || !istHostJetzt()) return; anHost({ t: 'wahl', w: e.target.value, z: Z.wz || 'zufall' }); ton.klick(); e.target.blur(); };
$('lZeitS').onchange = e => { if (!Z || !istHostJetzt()) return; anHost({ t: 'wahl', w: Z.ww || 'zufall', z: e.target.value }); ton.klick(); e.target.blur(); };
$('lWetter').onclick = () => { if (!Z || !istHostJetzt()) return; const l = ['zufall', 'klar', 'nebel', 'niederschlag', 'unwetter']; anHost({ t: 'wahl', w: l[(l.indexOf(Z.ww || 'zufall') + 1) % l.length], z: Z.wz || 'zufall' }); ton.klick(); };
$('lZeit').onclick = () => { if (!Z || !istHostJetzt()) return; const l = ['zufall', 'tag', 'daemmerung', 'nacht']; anHost({ t: 'wahl', w: Z.ww || 'zufall', z: l[(l.indexOf(Z.wz || 'zufall') + 1) % l.length] }); ton.klick(); };
$('lMine').onclick = () => { if ((profil.minen || 0) >= optJetzt().mi) return; if (profil.punkte < 5) { hinweisLobby(W('Zu wenig Punkte für eine Mine (5).', 'Not enough points for a mine (5).')); ton.piep(300, .15); return; } profil.punkte -= 5; profil.minen = (profil.minen || 0) + 1; sichere(); ton.sieg(); lobbyNeu(); };
$('lSniper').onclick = () => { const me = Z && Z.sp.find(p => p.id === ich); if (!me) return; anHost({ t: 'wunsch', v: !me.ws }); ton.klick(); };
$('lZuschauer').onclick = () => { const me = Z && Z.sp.find(p => p.id === ich); if (!me) return; anHost({ t: 'wunsch', zu: !me.wz }); ton.klick(); };
$('lSpotter').onclick = () => { const me = Z && Z.sp.find(p => p.id === ich); if (!me) return; anHost({ t: 'wunsch', sp: !me.wp }); ton.klick(); };
$('lOeff').onclick = () => { netz.oeffentlich = !netz.oeffentlich; speicher.set('st_oeffentlich', netz.oeffentlich ? '1' : '0'); ton.klick(); meldeLobby(true); lobbyNeu(); };
for (const id of ['mSpind', 'lSpind']) $(id).onclick = () => { ton.an(); ladenAuf('anzug'); };
for (const id of ['mWaffe', 'lWaffe']) $(id).onclick = () => { ton.an(); ladenAuf('waffe'); };
$('sZurueck').onclick = () => { ton.klick(); S.visierProbe = false; smKey = ''; if (S.probe) { S.probe = null; vorschauNeu(); gewehrNeu(); } schirm(Z && Z.phase === 'lobby' ? 'lobby' : S.zurueck === 'lobby' ? 'lobby' : 'menue'); };
$('sAnsicht').onclick = () => { S.liegend = !S.liegend; ladenNeu(); ton.klick(); };
$('lBotPlus').onclick = () => { botPlus(); ton.klick(); }; $('lBotMinus').onclick = () => { botMinus(); ton.klick(); };
$('lStart').onclick = () => { ton.an(); partie.start(); };
$('lModus').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !istHost || !Z) return; const o = Object.assign({}, optJetzt()); o.mo = +b.dataset.m; if (o.mo >= 1) o.pl = Math.max(o.pl || 0, 10); anHost({ t: 'opt', o }); ton.klick(); if (o.mo >= 1) setTimeout(() => { if (istHost && partie && partie.phase === 'lobby' && partie.opt.mo >= 1) { let n = 0; while (partie.sp.size < Math.min(10, partie.opt.pl) && n++ < 12) botPlus(); } }, 80); }); // Operation: Lobby auf 10 auffüllen (ein Sniper, drei Trupps zu je drei)
$('lStd').onclick = () => { if (!istHost || !Z) return; const mo = optJetzt().mo | 0; anHost({ t: 'opt', o: { ts: 20, tm: 20, tn: 45, li: 2, ge: 2, mi: 6, pl: 12, to: 18, mo } }); ton.klick(); hinweisLobby(W('Regeln auf Standard zurückgesetzt.', 'Rules reset to defaults.')); };
$('lOpt').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !istHost || !Z) return; const o = Object.assign({}, optJetzt()); if (b.dataset.o === 'mo') o.mo = o.mo ? 0 : 1; else o[b.dataset.o] += +b.dataset.d; anHost({ t: 'opt', o }); ton.klick(); });
const botsBis = n => { if (!istHost) return; let s = 0; while (partie.sp.size < Math.min(n, partie.opt.pl) && s++ < 30) botPlus(); ton.klick(); };
$('lHalb').onclick = () => botsBis(Math.ceil(partie.opt.pl / 2)); $('lVoll').onclick = () => botsBis(partie.opt.pl);
function lobbyVerlassen() { ton.klick(); try { if (istHost && netz.gemeldet) rpc('st_lobby_weg', { p_code: netz.code, p_geheim: netz.geheim }, true).catch(() => { }); } catch (e) { }
  clearInterval(netz.takt); netz.takt = null; try { if (netz.peer) netz.peer.destroy(); } catch (e) { } try { if (netz.kanal) netz.kanal.close(); } catch (e) { } netz.peer = null; netz.kanal = null; netz.zumHost = null; netz.conns.clear(); netz.online = false; netz.gemeldet = false; netz.fehler = null;
  partie = null; istHost = false; ich = 'h'; Z = null; figuren.forEach(figurWeg); figuren.clear(); $('spielen').disabled = false; txt($('mStatus'), ''); schirm('menue'); }
$('lRaus').onclick = lobbyVerlassen;
$('lCodeKopie').onclick = async () => { try { await navigator.clipboard.writeText(codeText(netz.code)); txt($('lCodeKopie'), W('Kopiert ✓', 'Copied ✓')); } catch (e) { txt($('lCodeKopie'), W('Bitte markieren', 'Select it')); } setTimeout(() => txt($('lCodeKopie'), W('⧉ Koord.', '⧉ Grid')), 1800); };
$('lKopie').onclick = async () => { try { await navigator.clipboard.writeText(einladung()); txt($('lKopie'), W('Kopiert ✓', 'Copied ✓')); } catch (e) { txt($('lKopie'), W('Ging nicht', 'Failed')); } setTimeout(() => txt($('lKopie'), W('⧉ Link', '⧉ Link')), 1800); };
$('eWeiter').onclick = () => partie.start(); $('eLobby').onclick = () => partie.zurLobby();
G.setzeRichtungen(W('N,NO,O,SO,S,SW,W,NW', 'N,NE,E,SE,S,SW,W,NW').split(',')); vorschauNeu(); gewehrNeu(); texte(); schirm('menue'); requestAnimationFrame(bild);
ktxStart(G.renderer);
// Soldat, Animationen und Gewehre nachladen; bis dahin laufen die einfachen Figuren
gelaendeNach(G, veredle(G, welt, TOUCH, aktKarte)).catch(e => console.warn('Natur-Assets nicht geladen', e)); umweltTon(G.szene, aktKarte);
M.beiDeko = () => { for (const f of figuren.values()) f.lk = ''; if (vorschau) vorschauNeu(); };
let reh = null; ladeReh().then(r => { reh = r; }).catch(e => console.warn('Reh nicht geladen', e));
function rehTick(dt) { // Reh folgt dem Stand vom Host, weich nachgeführt
  if (!reh) return; const d = Z && Z.rh && S.schirm === 'spiel' && Z.phase !== 'lobby' && !film ? Z.rh : null; if (reh.grp.parent !== G.szene) G.szene.add(reh.grp); reh.grp.visible = !!d && !(Z.phase === 'spawn'); if (!d) return;
  if (reh.x == null || Math.hypot(d[0] - reh.x, d[1] - reh.z) > 25) { reh.x = d[0]; reh.z = d[1]; reh.r = d[2]; } const a = Math.min(1, dt * 6); reh.x += (d[0] - reh.x) * a; reh.z += (d[1] - reh.z) * a; reh.r += wDiff(d[2], reh.r) * a;
  reh.grp.position.set(reh.x, hoehe(reh.x, reh.z), reh.z); reh.grp.rotation.y = reh.r; const g = d[3] === 2 ? .75 : d[3] === 1 ? .32 : 0; reh.gang.value += (g - reh.gang.value) * Math.min(1, dt * 5); reh.zeit.value += dt * (d[3] === 2 ? 15 : 6.5);
}
ladeModelle().then(() => ladeWaffe('l118a1')).then(() => {
  for (const f of figuren.values()) f.lk = '';
  vorschauNeu(); gewehrNeu();
  const sm = schuetzenModell = baueSchuetzenModell({ w: 'l118a1', t: 'schwarz' }); G.ersetzeSchuetze(sm.grp, sm.tick);
}).catch(e => console.warn('Modelle nicht geladen', e));
window.__st = { pruefeBild, hoehe, minR: () => { const me = meinSp(); return minRadius(Z.runde, me.zs); }, get G() { return G; }, filmTest(typ, t) { filmStart(typ); film.test = true; for (let i = 0; i < t * 30; i++) filmTick(1 / 30); film.fest = true; }, S, E, profil, get Z() { return Z; }, get partie() { return partie; }, anHost, netz, kamModus, VERSION };
