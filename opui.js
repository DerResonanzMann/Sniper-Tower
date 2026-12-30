// Sniper Tower – Oberfläche für den Modus „Operation": Aufgaben, Truppwahl, Tablet, Perks des Snipers
import { OP, PERKS, opQuadrant, imQuadrant } from './einsatz.js?v=0.37.0';

export function baueOpUI(c) {
  const { S, K, $, W, txt, zeig, ton, hinweis, banner, anHost, hoehe, klemme, wDiff, TOUCH, E } = c;
  const stil = document.createElement('style');
  stil.textContent = `
#opPanel{position:fixed;left:14px;top:176px;z-index:6;width:250px;pointer-events:none;font:600 12px ui-monospace,Menlo,Consolas,monospace;color:#dfe7ea;letter-spacing:.04em}
#opPanel .z{background:rgba(9,12,14,.82);border:1px solid #3a4349;border-left:3px solid #56626a;padding:6px 9px;margin-bottom:5px}
#opPanel .z.ich{border-left-color:#ffb300}
#opPanel .z.ok{border-left-color:#58d68d}
#opPanel .z b{display:block;color:#ffb300;font-size:11px;letter-spacing:.14em;margin-bottom:2px}
#opPanel .z.ok b{color:#58d68d}
#opPanel .bal{height:4px;background:#232a2e;margin-top:4px}
#opPanel .bal i{display:block;height:100%;background:#ffb300}
#opPanel .z.ok .bal i{background:#58d68d}
#opPanel .z.rot{border-left-color:#e5372b}#opPanel .z.rot b{color:#ff8d78}
#opAktion{position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:7;min-width:300px;max-width:min(560px,92vw);text-align:center;background:rgba(9,12,14,.88);border:1px solid #ffb300aa;padding:9px 16px;font:700 14px ui-monospace,Menlo,Consolas,monospace;color:#fff;letter-spacing:.05em;pointer-events:none}
#opAktion .bal{height:6px;background:#232a2e;margin-top:7px}#opAktion .bal i{display:block;height:100%;background:#ffb300}
#opAktion.rot{border-color:#e5372b;color:#ffb4ad}
#opLeiste{position:fixed;left:50%;bottom:86px;transform:translateX(-50%);z-index:8;display:flex;gap:6px;flex-wrap:wrap;justify-content:center;max-width:96vw}
#opLeiste button,#opTrupp button,#opPerks button,#opTabWerk button{font:700 12px ui-monospace,Menlo,Consolas,monospace;letter-spacing:.06em;text-transform:uppercase;background:#14181b;color:#e6eef2;border:1px solid #56626a;padding:8px 11px;cursor:pointer;clip-path:none;box-shadow:none;min-width:0;width:auto}
#opLeiste button small{display:inline-block;margin-left:7px;color:#ffb300;border:1px solid #ffb30066;padding:0 4px;font-size:10px}
#opLeiste button.an,#opTrupp button.an,#opPerks button.an,#opTabWerk button.an{border-color:#ffb300;color:#ffb300;box-shadow:inset 0 -3px 0 #ffb300}
#opLeiste button:disabled,#opPerks button:disabled{opacity:.4;cursor:default}
#opTrupp{position:fixed;left:50%;bottom:118px;transform:translateX(-50%);z-index:8;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;max-width:96vw}
#opTrupp button{padding:10px 14px;text-align:left;max-width:240px;white-space:normal;line-height:1.35}
#opTrupp button span{display:block;font-weight:500;text-transform:none;letter-spacing:0;color:#aab7bd;font-size:11px;margin-top:3px}
#opPerks{margin:10px auto 0;max-width:min(760px,94vw);display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
#opPerks button{text-align:left;white-space:normal;line-height:1.3;padding:8px 10px}
#opPerks button span{display:block;font-weight:500;text-transform:none;letter-spacing:0;color:#aab7bd;font-size:11px;margin-top:3px}
#opPerks .reihe{grid-column:1/-1;display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap;font:600 12px ui-monospace,Menlo,monospace;color:#aab7bd}
#blind.op{overflow-y:auto;justify-content:flex-start;padding-bottom:16px}#blind.op #kompass{width:min(44vh,88vw) !important;height:min(44vh,88vw) !important}
#opTablet{position:fixed;inset:0;z-index:30;background:rgba(4,6,7,.72);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px}
#opTablet .rahmen{background:#0b0e10;border:2px solid #2c343a;border-radius:14px;padding:12px 12px 10px;box-shadow:0 20px 60px #000c}
#opTablet canvas{display:block;width:min(74vh,94vw);height:min(74vh,94vw);cursor:crosshair;touch-action:none}
#opTabWerk{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:8px}
#opTabInfo{font:600 12px ui-monospace,Menlo,monospace;color:#aab7bd;text-align:center;margin-top:6px;min-height:16px}
@media (max-width:900px){#opPanel{top:auto;bottom:210px;width:200px;font-size:11px}#opPerks{grid-template-columns:1fr 1fr}#opAktion{bottom:200px}}
`;
  document.head.appendChild(stil);
  const neu = (id, eltern = document.body, tag = 'div') => { const e = document.createElement(tag); e.id = id; e.hidden = true; eltern.appendChild(e); return e; };
  const panel = neu('opPanel'), aktion = neu('opAktion'), leiste = neu('opLeiste'), trupp = neu('opTrupp'), perks = neu('opPerks', $('blind')), tablet = neu('opTablet');
  tablet.innerHTML = '<div class="rahmen"><canvas width="900" height="900"></canvas><div id="opTabWerk"></div><div id="opTabInfo"></div></div>';
  const tabCv = tablet.querySelector('canvas'), tabWerk = tablet.querySelector('#opTabWerk'), tabInfo = tablet.querySelector('#opTabInfo');
  let tabAuf = false, tabArt = 'weg', drehT = 0, sprintAn = false, letzteAktion = '';
  const html = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
  const TRUPP = () => [W('Aufklärung', 'Recon'), W('Funk', 'Signals'), W('Sturm', 'Assault')];
  const TRUPP_TEXT = () => [W('Posten besetzen, Minen aufdecken, Antennenplatz markieren', 'Man the posts, reveal mines, mark the antenna site'), W('Antenne tragen, aufbauen und ausrichten', 'Carry, build and align the antenna'), W('Minen räumen, Rauch legen, Draht schneiden, Flagge ziehen', 'Clear mines, lay smoke, cut the wire, take the flag')];
  const PERK = () => ({ sperre: [W('Sperrgebiet', 'No-go quarter'), W('Ein Viertel der Karte ist die ganze Partie tödlich', 'One quarter of the map is deadly all match')], melder: [W('Bewegungsmelder', 'Motion sensors'), W('3 Sensoren schlagen bei Bewegung an', '3 sensors ping on movement')], stachel: [W('Stacheldraht', 'Barbed wire'), W('Ein Ring bremst und macht Lärm', 'A ring that slows and makes noise')], waerme: [W('Wärmebild', 'Thermal'), W('2× für 8 s alle Gegner sehen', 'See all enemies twice for 8 s')], beob: [W('Zweiter Mann', 'Spotter'), W('Ein Beobachter ruft grobe Richtungen', 'A spotter calls rough directions')], hart: [W('Gehärtete Technik', 'Hardened gear'), W('Die Antenne der Gegner stört dich nicht', 'The enemy antenna cannot jam you')] });
  const peilung = (x, z) => String(Math.round((Math.atan2(x, -z) * 180 / Math.PI + 360) % 360) % 360).padStart(3, '0') + '° ' + String(Math.round(Math.hypot(x, z))).padStart(3, '0') + ' M';
  const richtung = w => { const g = (Math.atan2(Math.cos(w), -Math.sin(w)) * 180 / Math.PI + 360) % 360; return [W('Norden', 'north'), W('Nordosten', 'north-east'), W('Osten', 'east'), W('Südosten', 'south-east'), W('Süden', 'south'), W('Südwesten', 'south-west'), W('Westen', 'west'), W('Nordwesten', 'north-west')][Math.round(g / 45) % 8]; };
  const an = () => { const Z = c.Z(); return !!(Z && Z.mo && Z.op); };
  const angreifer = () => c.Z().sp.filter(q => !q.zu && q.id !== c.Z().sniper);
  const kann = tr => { const me = c.meinSp(); return !!me && (me.tr === tr || !angreifer().some(q => q.tr === tr && q.l)); };
  const fit = () => { const me = c.meinSp(); return !!me && me.l && !me.zu && !(me.wu > 0); };
  const dist = (x, z) => Math.hypot(S.x - x, S.z - z);

  function zeichneTablet() {
    const Z = c.Z(), op = Z.op, g = tabCv.getContext('2d'), w = tabCv.width, m = w / 2, s = (m - 8) / K.R;
    c.zeichneKarte(tabCv, true);
    const mono = px => `700 ${Math.round(px)}px ui-monospace,Menlo,Consolas,monospace`;
    const schild = (px, py, t, f) => { g.font = mono(w / 62); const tw = g.measureText(t).width + 10; g.fillStyle = 'rgba(8,10,12,.86)'; g.fillRect(px - tw / 2, py, tw, w / 44); g.fillStyle = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, px, py + w / 88 + 1); };
    // Draht am Turm
    g.setLineDash([6, 5]); g.strokeStyle = '#ff9d5c'; g.lineWidth = 2; g.beginPath(); if (op.dr[1]) g.arc(m, m, OP.RW * s, op.dr[2] + .3, op.dr[2] - .3 + 6.2832); else g.arc(m, m, OP.RW * s, 0, 7); g.stroke(); g.setLineDash([]);
    if (op.rs) { g.setLineDash([2, 4]); g.strokeStyle = '#c9a36a'; g.lineWidth = 3; g.beginPath(); g.arc(m, m, op.rs * s, 0, 7); g.stroke(); g.setLineDash([]); }
    for (const r of op.ra) { g.beginPath(); g.arc(m + r[0] * s, m + r[1] * s, OP.RAUCH_R * s, 0, 7); g.fillStyle = 'rgba(210,216,220,.35)'; g.fill(); }
    for (const q of op.me) { const px = m + q[0] * s, pz = m + q[1] * s; g.beginPath(); g.arc(px, pz, OP.MELDER_R * s, 0, 7); g.strokeStyle = '#7fd6ff99'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#7fd6ff'; g.fillRect(px - 4, pz - 4, 8, 8); }
    op.po.forEach((q, i) => { const px = m + q[0] * s, pz = m + q[1] * s; g.beginPath(); g.arc(px, pz, w / 60, 0, 7); g.fillStyle = q[3] ? '#58d68d' : '#0b0d0e'; g.fill(); g.strokeStyle = q[3] ? '#58d68d' : '#6fc3ff'; g.lineWidth = 3; g.stroke(); if (!q[3] && q[2] > 0) { g.beginPath(); g.arc(px, pz, w / 60 + 5, -Math.PI / 2, -Math.PI / 2 + q[2] * 6.2832); g.strokeStyle = '#ffb300'; g.stroke(); } schild(px, pz + w / 50, W('POSTEN ', 'POST ') + (i + 1) + (q[3] ? ' ✓' : '') + ' · ' + peilung(q[0], q[1]), q[3] ? '#58d68d' : '#6fc3ff'); });
    if (op.an) { const px = m + op.an[0] * s, pz = m + op.an[1] * s; g.strokeStyle = op.an[4] ? '#58d68d' : '#ffb300'; g.lineWidth = 3; g.beginPath(); g.moveTo(px, pz + 8); g.lineTo(px, pz - 14); g.moveTo(px - 9, pz - 14); g.lineTo(px + 9, pz - 14); g.moveTo(px - 6, pz - 8); g.lineTo(px + 6, pz - 8); g.stroke(); schild(px, pz + w / 60, W('ANTENNE ', 'ANTENNA ') + (op.an[4] ? '✓ ' : Math.round(op.an[2] * 100) + ' % ') + peilung(op.an[0], op.an[1]), op.an[4] ? '#58d68d' : '#ffb300'); }
    const ZEICHEN = { mine: ['#ffb300', '!'], blick: ['#ff5a3c', '◉'], weg: ['#7fe08a', '➤'], sammel: ['#6fc3ff', '✚'] };
    for (const k of op.mk) { const px = m + k[1] * s, pz = m + k[2] * s, f = ZEICHEN[k[0]] || ZEICHEN.weg; g.beginPath(); g.arc(px, pz, w / 70, 0, 7); g.fillStyle = 'rgba(8,10,12,.9)'; g.fill(); g.strokeStyle = f[0]; g.lineWidth = 2.5; g.stroke(); g.fillStyle = f[0]; g.font = mono(w / 56); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f[1], px, pz + 1); }
    for (const q of Z.sp) if (q.wu > 0 && q.x != null && q.l) { const px = m + q.x * s, pz = m + q.z * s, puls = (S.zeit * 1.5) % 1; g.beginPath(); g.arc(px, pz, 8 + puls * 14, 0, 7); g.strokeStyle = `rgba(255,90,60,${1 - puls})`; g.lineWidth = 3; g.stroke(); }
    g.textBaseline = 'alphabetic';
  }
  const tabOrt = e => { const r = tabCv.getBoundingClientRect(), f = K.R / (r.width / 2 * (1 - 16 / tabCv.width)); return [(e.clientX - (r.left + r.width / 2)) * f, (e.clientY - (r.top + r.height / 2)) * f]; };
  tabCv.addEventListener('pointermove', e => { const o = tabOrt(e); txt(tabInfo, Math.hypot(o[0], o[1]) <= K.R ? W('Zeiger: ', 'Pointer: ') + peilung(o[0], o[1]) : ''); });
  tabCv.addEventListener('pointerdown', e => { if (!an()) return; const o = tabOrt(e); if (Math.hypot(o[0], o[1]) > K.R) return; anHost({ t: 'marke', a: tabArt, x: +o[0].toFixed(1), z: +o[1].toFixed(1) }); ton.klick(); e.preventDefault(); });
  tabWerk.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'zu') { tabZu(); return; } tabArt = b.dataset.a; ton.klick(); });
  tablet.addEventListener('pointerdown', e => { if (e.target === tablet) tabZu(); });
  function tabZu() { tabAuf = false; zeig(tablet, false); }
  function tabUm() { if (!an() || c.istSniper() || c.Z().phase === 'lobby') return; tabAuf = !tabAuf; if (tabAuf && document.pointerLockElement) document.exitPointerLock(); ton.klick(); }

  trupp.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; anHost({ t: 'trupp', n: +b.dataset.n }); ton.klick(); });
  perks.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.k) anHost({ t: 'perk', k: b.dataset.k }); else if (b.dataset.q) anHost({ t: 'sperre', q: +b.dataset.q }); else if (b.dataset.a === 'bereit') anHost({ t: 'bereit' }); ton.klick(); });
  leiste.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; e.preventDefault(); e.stopPropagation(); tu(b.dataset.a); });
  function tu(a) {
    const Z = c.Z(); if (!an()) return;
    if (a === 'tablet') tabUm();
    else if (a === 'rauch') { const me = c.meinSp(); if (fit() && me.ra > 0) anHost({ t: 'rauch', r: S.yaw, w: klemme(11 + (S.pitch + .5) * 26, 6, 24) }); }
    else if (a === 'grad') anHost({ t: 'grad' });
    else if (a === 'dl') anHost({ t: 'dreh', d: -1 });
    else if (a === 'dr') anHost({ t: 'dreh', d: 1 });
    else if (a === 'sprint') { sprintAn = !sprintAn; ton.klick(); }
    else if (a === 'waerme') anHost({ t: 'waerme' });
    else if (a === 'le') anHost({ t: 'serie', k: 'le' });
    else if (a === 'dn') anHost({ t: 'serie', k: 'dn' });
  }
  // Ist der Spieler gerade an der fertig gebauten Antenne und darf sie drehen?
  function dreht() { if (!an()) return false; const Z = c.Z(), a = Z.op.an; return !!(a && a[2] >= 1 && !a[4] && Z.phase === 'sniper' && fit() && kann(1) && dist(a[0], a[1]) < 3.2); }

  function taste(e) {
    if (!an()) return false; const Z = c.Z(), sn = c.istSniper();
    switch (e.code) {
      case 'KeyT': case 'KeyM': if (!sn) { tabUm(); return true; } return false;
      case 'Escape': if (tabAuf) { tabZu(); return true; } return false;
      case 'KeyX': if (!sn && Z.phase === 'sniper') { tu('rauch'); return true; } return false;
      case 'KeyH': if (!sn && Z.phase === 'sniper') { tu('grad'); return true; } return false;
      case 'KeyQ': if (dreht()) { tu('dl'); drehT = .25; return true; } return false;
      case 'KeyE': if (dreht()) { tu('dr'); drehT = .25; return true; } return false;
      case 'KeyV': if (sn && Z.phase === 'sniper') { tu('waerme'); return true; } return false;
      case 'KeyB': if (sn && Z.phase === 'sniper') { tu('le'); return true; } return false;
      case 'KeyN': if (sn && Z.phase === 'sniper') { tu('dn'); return true; } return false;
      case 'Digit1': case 'Digit2': case 'Digit3': if (!sn && Z.phase === 'spawn') { anHost({ t: 'trupp', n: +e.code.slice(5) - 1 }); ton.klick(); return true; } return false;
    }
    return false;
  }

  // Vorschau auf dem Radar des Snipers: Sperrgebiet und Bewegungsmelder
  function kompass(g, m) {
    if (!an()) return; const op = c.Z().op, s = (m - 8) / K.R;
    if (op.sq >= 0 && op.pk.includes('sperre')) { const w0 = opQuadrant(op.sq); g.beginPath(); g.moveTo(m, m); g.arc(m, m, K.R * s, w0 - Math.PI / 4, w0 + Math.PI / 4); g.closePath(); g.fillStyle = 'rgba(226,69,47,.42)'; g.fill(); g.strokeStyle = '#ff6a50'; g.lineWidth = 2; g.stroke(); g.font = `700 ${Math.round(m / 22)}px ui-monospace,Menlo,monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd0c6'; g.fillText(W('SPERRGEBIET', 'NO-GO AREA'), m + Math.cos(w0) * K.R * s * .6, m + Math.sin(w0) * K.R * s * .6); }
    op.me.forEach((q, i) => { const px = m + q[0] * s, pz = m + q[1] * s; g.beginPath(); g.arc(px, pz, OP.MELDER_R * s, 0, 7); g.fillStyle = 'rgba(64,200,255,.18)'; g.fill(); g.strokeStyle = '#40c8ff'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#40c8ff'; g.fillRect(px - 4, pz - 4, 8, 8); g.font = `700 ${Math.round(m / 30)}px ui-monospace,Menlo,monospace`; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(W('MELDER ', 'SENSOR ') + (i + 1), px, pz + 8); });
    g.textBaseline = 'alphabetic';
  }
  function texte(titel, info, unten) {
    if (!an()) return [titel, info, unten];
    const Z = c.Z(), op = Z.op, sn = c.istSniper(), me = c.meinSp(), lebt = me && me.l && !me.zu;
    if (Z.phase === 'spawn' && !sn) { titel = W('OPERATION · Vorbereitung', 'OPERATION · Preparation'); info = (me && me.s ? W('Startpunkt gesetzt. ', 'Start point set. ') : W('Tippe in die äußerste Zone für deinen Startpunkt. ', 'Tap the outer zone for your start point. ')) + W('Trupp: ', 'Squad: ') + (TRUPP()[me && me.tr >= 0 ? me.tr : 2]); unten = W('Der Sniper legt gerade Minen und Sperren. Wähle unten deinen Trupp.', 'The sniper is placing mines and barriers. Pick your squad below.'); }
    if (Z.phase === 'sniper') {
      if (sn) { titel = W('OPERATION · Halte den Turm', 'OPERATION · Hold the tower'); info = W('Schuss: ', 'Rounds: ') + Z.schuesse + ' · ' + W('Treffer: ', 'Hits: ') + op.tr + ' · ' + W('Verstärkung der Gegner: ', 'Enemy reinforcements: ') + op.vo; if (!TOUCH) unten = W('Rechte Maustaste: zielen. Linksklick: schießen. V Wärmebild, B Leuchtkugel, N Drohne. Ein Schuss auf die Antenne wirft sie aus der Richtung.', 'Right mouse: aim. Left click: fire. V thermal, B flare, N drone. A shot at the antenna knocks it out of alignment.'); }
      else { titel = 'OPERATION · ' + W('Trupp ', 'Squad ') + TRUPP()[me && me.tr >= 0 ? me.tr : 2]; info = W('Sniper: ', 'Sniper: ') + Z.schuesse + W(' Schuss', ' rounds') + ' · ' + W('Verstärkung: ', 'Reinforcements: ') + op.vo + ' · ' + W('Welle in ', 'Wave in ') + op.we + ' s';
        if (lebt && S.flare > .45) info = W('Das Zielfernrohr blitzt: Er schaut in deine Richtung. Nicht bewegen!', 'The scope is glinting: he is looking your way. Do not move!');
        if (!lebt) unten = W('Du bist raus und kommst mit der nächsten Welle wieder (in ', 'You are out and return with the next wave (in ') + op.we + ' s). ' + W('T: Tablet.', 'T: tablet.');
        else if (!TOUCH) unten = W('Shift: schnell kriechen. Leertaste halten: aufstehen und rennen (laut, gut sichtbar). Q/E: wegrollen. T: Tablet. Still liegen erledigt Aufgaben.', 'Shift: fast crawl. Hold space: get up and run (loud, easy to see). Q/E: roll. T: tablet. Lying still does the tasks.'); }
    }
    return [titel, info, unten];
  }

  function tick(dt, modus) {
    const Z = c.Z(), da = an() && S.schirm === 'spiel';
    if (!da) { for (const e of [panel, aktion, leiste, trupp, perks, tablet]) zeig(e, false); tabAuf = false; return; }
    const op = Z.op, sn = c.istSniper(), me = c.meinSp(), p = Z.phase, lebt = fit();
    // Truppwahl in der Vorbereitung
    const tw = p === 'spawn' && !sn && me && !me.zu; zeig(trupp, !!tw);
    if (tw) { const nur2 = angreifer().length < 4; html(trupp, TRUPP().map((n, i) => nur2 && i === 1 ? '' : `<button data-n="${i}" class="${me.tr === i ? 'an' : ''}">${TOUCH ? '' : (i + 1) + ' · '}${n}<span>${TRUPP_TEXT()[i]} (${angreifer().filter(q => q.tr === i).length})</span></button>`).join('')); }
    // Perks des Snipers
    const pw = p === 'spawn' && sn; zeig(perks, pw); $('blind').classList.toggle('op', pw);
    if (pw) { const P = PERK(), voll = op.pk.length >= 2;
      html(perks, PERKS.map(k => `<button data-k="${k}" class="${op.pk.includes(k) ? 'an' : ''}" ${voll && !op.pk.includes(k) ? 'disabled' : ''}>${P[k][0]}<span>${P[k][1]}</span></button>`).join('') +
        `<div class="reihe">${W('Perks: ', 'Perks: ') + op.pk.length}/2${op.pk.includes('sperre') ? ' · ' + W('Sperrgebiet:', 'No-go quarter:') + ['N', W('O', 'E'), 'S', 'W'].map((n, i) => `<button data-q="${i}" class="${op.sq === i ? 'an' : ''}">${n}</button>`).join('') : ''}${op.pk.includes('melder') ? ' · ' + W('Melder gesetzt: ', 'Sensors placed: ') + op.me.length + '/3' : ''}<button data-a="bereit">${W('Bereit', 'Ready')}</button></div>`);
      txt($('blindTitel'), W('OPERATION · Vorbereitung: Minen, rote Bereiche, Perks', 'OPERATION · Preparation: mines, red areas, perks'));
      if (S.werkzeug === 'gebiet') txt($('blindText'), W('Rote Bereiche bleiben die ganze Partie: Wer dort in deinem Blick rennt oder schnell kriecht, wird dir markiert. Unten wählst du zwei Perks.', 'Red areas last all match: anyone running or fast-crawling there while you look gets marked. Pick two perks below.')); }
    // Aufgabenliste
    zeig(panel, p === 'sniper');
    if (p === 'sniper') {
      const n = op.po.filter(q => q[3]).length, pf = op.po.reduce((a, q) => a + (q[3] ? 1 : q[2]), 0) / (op.po.length || 1), a = op.an, T = TRUPP();
      const zeile = (titel, text, f, ok, ich, rot) => `<div class="z${ok ? ' ok' : ''}${ich ? ' ich' : ''}${rot ? ' rot' : ''}"><b>${titel}</b>${text}${f != null ? `<div class="bal"><i style="width:${Math.round(f * 100)}%"></i></div>` : ''}</div>`;
      if (sn) html(panel, zeile(W('MUNITION', 'AMMO'), Z.schuesse + W(' Schuss · Treffer ', ' rounds · hits ') + op.tr, null, false, true) + zeile('PERKS', (op.pk.map(k => PERK()[k][0]).join(', ') || '–') + (op.pk.includes('waerme') ? ' (' + op.wa + ')' : ''), null, false, false) + (op.st ? zeile(W('STÖRSENDER', 'JAMMER'), W('Melder, Wärmebild und Drohne fallen aus. Schieß auf die Antenne!', 'Sensors, thermal and drone are down. Shoot the antenna!'), null, false, false, true) : '') + zeile(W('GEGNER', 'ENEMY'), W('Verstärkung: ', 'Reinforcements: ') + op.vo + ' · ' + W('Welle in ', 'wave in ') + op.we + ' s', null, false, false));
      else html(panel, zeile('1 · ' + T[0].toUpperCase(), W('Posten ', 'Posts ') + n + '/' + op.po.length, pf, n === op.po.length, me && me.tr === 0) +
        zeile('2 · ' + T[1].toUpperCase(), !a ? W('Antennenplatz fehlt (Späher markiert ihn im Tablet)', 'No antenna site yet (recon marks it on the tablet)') : a[4] ? W('Antenne steht', 'Antenna is up') + (op.st ? W(': Sniper gestört', ': sniper jammed') : '') : a[2] < 1 ? W('Aufbau bei ', 'Build at ') + peilung(a[0], a[1]) : W('Ausrichten: steht auf ', 'Align: now at ') + a[3] + '°' + (op.gr >= 0 ? W(' · Soll ', ' · target ') + op.gr + '°' : ''), a ? (a[4] ? 1 : a[2]) : 0, !!(a && a[4]), me && me.tr === 1) +
        zeile('3 · ' + T[2].toUpperCase(), (op.dr[1] ? W('Draht offen', 'Wire cut') : W('Draht am Turm ', 'Wire at the tower ') + Math.round(op.dr[0] * 100) + ' %') + ' · ' + (op.of ? W('Flagge frei!', 'flag is open!') : W('Flagge gesperrt', 'flag locked')), op.dr[0], !!op.dr[1] && !!op.of, me && me.tr === 2) +
        zeile(W('VERSTÄRKUNG', 'REINFORCEMENTS'), op.vo + ' · ' + W('Welle in ', 'wave in ') + op.we + ' s', null, false, false, op.vo <= 1));
    }
    // Was passiert gerade an meinem Platz?
    let akt = '', bal = null, rot = false;
    if (p === 'sniper' && !sn && me && !me.zu) {
      if (me.l && me.wu > 0) { akt = W('VERWUNDET: Ein Kamerad muss 8 s neben dir liegen. Noch ', 'WOUNDED: a comrade must lie next to you for 8 s. ') + me.wu + ' s'; bal = me.hi || 0; rot = true; }
      else if (lebt) {
        const r = Math.hypot(S.x, S.z), wd = Z.sp.find(q => q.id !== c.ich() && q.l && q.wu > 0 && q.x != null && dist(q.x, q.z) < 2), a = op.an;
        const po = op.po.find(q => !q[3] && dist(q[0], q[1]) < 4), mine = (Z.mi || []).find(q => dist(q[0], q[1]) < 2.6);
        if (op.sq >= 0 && imQuadrant(S.x, S.z, op.sq) && r > OP.RW) { akt = W('SPERRGEBIET! Sofort raus hier!', 'NO-GO AREA! Get out now!'); rot = true; }
        else if (wd) { akt = W('Versorge ', 'Treating ') + wd.n + W(': still liegen bleiben', ': keep lying still'); bal = wd.hi || 0; }
        else if (po && kann(0)) { akt = W('Beobachtungsposten: still liegen und aufklären', 'Observation post: lie still and observe'); bal = po[2]; }
        else if (po) akt = W('Beobachtungsposten: Das ist Aufgabe der Aufklärung.', 'Observation post: that is the recon squad\'s job.');
        else if (a && !a[4] && dist(a[0], a[1]) < 3.2 && kann(1)) { if (a[2] < 1) { akt = W('Antenne aufbauen: still liegen bleiben', 'Building the antenna: keep lying still'); bal = a[2]; } else { akt = W('Antenne ausrichten mit Q und E: steht auf ', 'Align the antenna with Q and E: now at ') + a[3] + '°' + (op.gr >= 0 ? W(' · Soll ', ' · target ') + op.gr + '°' : W(' · Gradzahl beim Späher erfragen', ' · ask recon for the bearing')); bal = op.gr >= 0 ? 1 - Math.min(1, Math.abs(((a[3] - op.gr + 540) % 360) - 180) / 90) : null; } }
        else if (mine && kann(2)) akt = W('Mine räumen: knapp daneben still liegen (nicht drüberkriechen!)', 'Clearing the mine: lie still right next to it (do not crawl over it!)');
        else if (!op.dr[1] && r < OP.RW + 2.2 && kann(2)) { akt = W('Draht durchschneiden: still liegen bleiben', 'Cutting the wire: keep lying still'); bal = op.dr[0]; }
        else if (!op.dr[1] && r < OP.RW + 2.2) akt = W('Draht: Nur der Sturmtrupp kann ihn schneiden.', 'Wire: only the assault squad can cut it.');
        else if (op.rs && Math.abs(r - op.rs) < 1.8) akt = W('Stacheldraht: Du kommst nur langsam und laut hindurch.', 'Barbed wire: you get through only slowly and loudly.');
        else { // nächstes Ziel für meinen Trupp
          const offenePo = op.po.filter(q => !q[3]).sort((x, y) => dist(x[0], x[1]) - dist(y[0], y[1]))[0];
          if (kann(0) && me.tr === 0 && offenePo) akt = W('Nächster Posten: ', 'Next post: ') + peilung(offenePo[0], offenePo[1]) + ' · ' + Math.round(dist(offenePo[0], offenePo[1])) + W(' m entfernt', ' m away');
          else if (me.tr === 0 && !a && op.po.some(q => q[3])) akt = W('Markiere im Tablet (T) den Antennenplatz.', 'Mark the antenna site on the tablet (T).');
          else if (me.tr === 0 && a && op.gr >= 0 && !op.gb && !a[4]) akt = W('Gib dem Funktrupp die Gradzahl durch: ', 'Tell signals the bearing: ') + op.gr + '° (H)';
          else if (me.tr === 1 && a && !a[4]) akt = W('Antennenplatz: ', 'Antenna site: ') + peilung(a[0], a[1]) + ' · ' + Math.round(dist(a[0], a[1])) + W(' m entfernt', ' m away');
          else if (me.tr === 1 && !a) akt = W('Warte in Deckung, bis die Aufklärung den Antennenplatz markiert.', 'Wait in cover until recon marks the antenna site.');
          else if (me.tr === 2 && !op.of) akt = op.dr[1] ? W('Warte am Draht, bis Posten und Antenne stehen.', 'Wait at the wire until posts and antenna are done.') : W('Rücke bis kurz vor den Draht vor, räume Minen und schneide ihn durch.', 'Advance to the wire, clear mines and cut it.');
          else if (op.of && kann(2)) akt = W('FLAGGE FREI: durch die Lücke im Draht zum Turm!', 'FLAG IS OPEN: through the gap in the wire to the tower!');
          else if (op.of) akt = W('Der Turm ist offen: Gib dem Sturmtrupp Deckung.', 'The tower is open: cover the assault squad.');
        }
      }
    }
    zeig(aktion, !!akt && !tabAuf);
    if (akt) { html(aktion, akt + (bal != null ? `<div class="bal"><i style="width:${Math.round(bal * 100)}%"></i></div>` : '')); aktion.classList.toggle('rot', rot); if (bal != null && akt !== letzteAktion) ton.klick(); letzteAktion = bal != null ? akt : ''; }
    // Knopfleiste
    let h = '';
    const k = (a, text, tastenName, klasse = '', aus = false) => `<button data-a="${a}" class="${klasse}" ${aus ? 'disabled' : ''}>${text}${tastenName && !TOUCH ? `<small>${tastenName}</small>` : ''}</button>`;
    if (p === 'sniper' && sn) h = (op.pk.includes('waerme') ? k('waerme', W('Wärmebild', 'Thermal') + ' · ' + op.wa, 'V', op.zg > 0 ? 'an' : '', op.wa <= 0 || !!op.st) : '') + k('le', W('Leuchtkugel', 'Flare') + ' · ' + op.le, 'B', '', op.le <= 0) + k('dn', W('Drohne', 'Drone') + ' · ' + op.dn, 'N', op.zg > 0 ? 'an' : '', op.dn <= 0 || !!op.st);
    else if (!sn && (p === 'sniper' || p === 'spawn')) { h = k('tablet', 'Tablet', 'T', tabAuf ? 'an' : '');
      if (p === 'sniper' && lebt) { if (TOUCH) h += k('sprint', W('Rennen', 'Run'), '', sprintAn ? 'an' : ''); if (me.ra > 0) h += k('rauch', W('Rauch', 'Smoke') + ' · ' + me.ra, 'X'); if (dreht()) h += k('dl', '◀ ' + W('Drehen', 'Turn'), 'Q') + k('dr', W('Drehen', 'Turn') + ' ▶', 'E'); if (kann(0) && op.gr >= 0 && !op.gb && op.an && !op.an[4]) h += k('grad', W('Gradzahl durchgeben', 'Send bearing'), 'H'); } }
    html(leiste, h); zeig(leiste, !!h && !tabAuf);
    // gedrückt gehaltenes Q/E dreht weiter
    if (dreht() && (E.tasten.has('KeyQ') || E.tasten.has('KeyE'))) { drehT -= dt; if (drehT <= 0) { drehT = .09; anHost({ t: 'dreh', d: E.tasten.has('KeyE') ? 1 : -1 }); } }
    // Tablet
    if (tabAuf && sn) tabAuf = false;
    zeig(tablet, tabAuf);
    if (tabAuf) { zeichneTablet(); const arten = [['weg', W('Weg', 'Route')], ['mine', W('Mine', 'Mine')], ['blick', W('Sniper schaut hierhin', 'Sniper looks here')], ['sammel', W('Sammelpunkt', 'Rally point')]]; if (kann(0) && op.po.some(q => q[3]) && !(op.an && op.an[2] > 0)) arten.push(['ant', W('Antennenplatz', 'Antenna site')]); if (!arten.some(a => a[0] === tabArt)) tabArt = 'weg';
      html(tabWerk, arten.map(a => `<button data-a="${a[0]}" class="${tabArt === a[0] ? 'an' : ''}">${a[1]}</button>`).join('') + `<button data-a="zu">${W('Schließen', 'Close')}${TOUCH ? '' : ' (T)'}</button>`); }
  }

  function nachricht(m) {
    if (!an() && m.t !== 'opNeu') return false;
    const Z = c.Z(), sn = c.istSniper();
    switch (m.t) {
      case 'opNeu': S.x = +m.x || 0; S.z = +m.z || 0; S.rot = S.yaw = Math.atan2(-S.x, -S.z); S.pitch = -.45; S.h = 0; ton.start(); hinweis(W('Verstärkung: Du bist wieder im Einsatz.', 'Reinforcements: you are back in.'), 3); return true;
      case 'opWelle': if (sn) hinweis(W('Verstärkung der Angreifer trifft am Kartenrand ein: ', 'Enemy reinforcements arrive at the edge: ') + (m.n | 0), 3); return true;
      case 'opPosten': if (!sn) { ton.piep(1100, .08); hinweis(W('Posten aufgeklärt: Minen und Melder im Umkreis stehen jetzt im Tablet.', 'Post done: nearby mines and sensors are now on the tablet.') + (m.rest ? '' : W(' Alle Posten besetzt!', ' All posts done!')), 4); } return true;
      case 'opAntPlatz': if (!sn) { ton.piep(900, .06); const a = Z.op.an; hinweis(W('Antennenplatz markiert', 'Antenna site marked') + (a ? ': ' + peilung(a[0], a[1]) : '') + W('. Funktrupp: aufbauen!', '. Signals: build it!'), 4); } return true;
      case 'opGebaut': if (!sn) { ton.klick(); hinweis(W('Antenne aufgebaut. Jetzt auf die Gradzahl der Aufklärung ausrichten (Q/E).', 'Antenna built. Now align it to the recon bearing (Q/E).'), 4); } return true;
      case 'opGrad': if (!sn) { ton.piep(1300, .06); hinweis(c.nameVon(m.von) + W(' funkt: Antenne auf ', ' radios: align the antenna to ') + (m.g | 0) + '°', 5); } return true;
      case 'opAntenneOk': ton.gong(); if (sn) { banner(W('ANTENNE STEHT', 'ANTENNA IS UP'), m.st ? W('Deine Technik ist gestört', 'Your gear is jammed') : W('Deine gehärtete Technik hält', 'Your hardened gear holds')); } else banner(W('ANTENNE STEHT', 'ANTENNA IS UP'), W('Rauch für den Sturmtrupp freigegeben (X)', 'Smoke released for the assault squad (X)')); return true;
      case 'opAntenneAus': ton.alarm(); hinweis(sn ? W('Antenne getroffen: Deine Technik läuft wieder.', 'Antenna hit: your gear works again.') : W('Die Antenne wurde getroffen und ist verstellt. Funktrupp: neu ausrichten!', 'The antenna was hit and knocked off. Signals: realign it!'), 4); return true;
      case 'opDraht': ton.klick(); hinweis(sn ? W('WARNUNG: Der Draht am Turm ist durchtrennt!', 'WARNING: the wire at the tower has been cut!') : c.nameVon(m.von) + W(' hat den Draht durchtrennt. Der Weg führt durch die Lücke.', ' cut the wire. The way in is through the gap.'), 4); if (sn) ton.alarm(); return true;
      case 'opRauch': ton.raschel(1); if (m.id === c.ich()) hinweis(W('Rauch geworfen.', 'Smoke thrown.'), 2); return true;
      case 'opVersorgt': if (m.id === c.ich()) { ton.start(); hinweis(c.nameVon(m.von) + W(' hat dich versorgt. Weiter!', ' patched you up. Move on!'), 3); } else if (m.von === c.ich()) hinweis(c.nameVon(m.id) + W(' ist versorgt · +5 Punkte', ' is patched up · +5 points'), 3); return true;
      case 'opAus': if (m.id === c.ich()) { banner(W('AUSGEFALLEN', 'OUT'), W('Du kommst mit der nächsten Welle wieder', 'You return with the next wave')); } return true;
      case 'opMineWeg': if (!sn) { ton.klick(); hinweis(c.nameVon(m.von) + W(' hat eine Mine geräumt.', ' cleared a mine.'), 2.5); } return true;
      case 'opSperre': ton.alarm(); hinweis(W('SPERRGEBIET! In 6 Sekunden schlägt es hier ein. Raus!', 'NO-GO AREA! It hits here in 6 seconds. Get out!'), 5); return true;
      case 'opMelder': if (sn) { ton.piep(1500, .05); setTimeout(() => ton.piep(1500, .05), 140); hinweis(W('Bewegungsmelder ', 'Motion sensor ') + ((m.i | 0) + 1) + ': ' + peilung(+m.x || 0, +m.z || 0), 3); c.opG && c.opG().ping(+m.x || 0, +m.z || 0); } return true;
      case 'opBeob': if (sn) { ton.piep(800, .05); hinweis(W('Beobachter: Bewegung im ', 'Spotter: movement to the ') + richtung(+m.w || 0), 3.5); S.laerm.push({ w: +m.w || 0, s: 1, t: S.zeit, r: null }); } return true;
      case 'opWaerme': if (sn) { ton.piep(500, .2); hinweis(W('Wärmebild aktiv: 8 Sekunden', 'Thermal active: 8 seconds'), 3); } else { ton.alarm(); hinweis(W('Der Sniper nutzt sein Wärmebild: Er sieht euch 8 Sekunden lang!', 'The sniper uses thermal: he sees you for 8 seconds!'), 4); } return true;
      case 'opDrohne': if (sn) { ton.piep(600, .2); hinweis(W('Drohne in der Luft: 10 Sekunden', 'Drone up: 10 seconds'), 3); } else { ton.alarm(); hinweis(W('Drohne über euch: Der Sniper sieht alle für 10 Sekunden!', 'Drone overhead: the sniper sees everyone for 10 seconds!'), 4); } return true;
      case 'opLeucht': ton.schuss && ton.piep(300, .25); hinweis(sn ? W('Leuchtkugel: Wer dort liegt, ist markiert.', 'Flare: anyone lying there is marked.') : W('Leuchtkugel! Wer im Licht liegt, ist für den Sniper markiert.', 'Flare! Anyone in the light is marked for the sniper.'), 3.5); return true;
      case 'opGestoert': ton.piep(240, .12); hinweis(W('Gestört: Die Antenne der Angreifer blockiert das. Schieß auf die Antenne.', 'Jammed: the enemy antenna blocks this. Shoot the antenna.'), 3); return true;
      case 'opOk': ton.klick(); return true;
      case 'opNein': ton.piep(240, .1); hinweis(W('Antennenplatz geht hier nicht: erst einen Posten aufklären, nicht im Sperrgebiet.', 'No antenna site here: finish a post first, and not in the no-go area.'), 3); return true;
    }
    return false;
  }
  return { tick, texte, taste, nachricht, kompass, dreht, sprint: () => an() && (E.tasten.has('Space') || sprintAn), tabOffen: () => tabAuf, an };
}
