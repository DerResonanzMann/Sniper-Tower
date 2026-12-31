// Sniper Tower – Einsatzverlauf: Der Host zeichnet die Partie auf, am Ende sehen alle sie im Zeitraffer von oben
export function baueVerlauf(c) {
  const { K, W, TRUPP_FARBE, SPIELERFARBEN } = c;
  let auf = null, zeig = null, lauf = null;
  // ---------------------------------------------------------------- Aufnahme (Host)
  function start(partie) {
    const A = partie.schleicher();
    auf = { nr: partie.nr, r: Math.round(K.R), gr: K.GR.map(Math.round), mo: partie.opAn && partie.opAn() ? 1 : 0, ids: A.map(p => p.id), n: A.map(p => String(p.name).slice(0, 22)), tr: A.map(p => p.tr == null ? -1 : p.tr), sn: String((partie.sp.get(partie.sniper) || {}).name || 'Sniper').slice(0, 22), f: [], ev: [], t: 0, dt: A.length > 12 ? 2 : 1, rest: 0 };
  }
  function probe(partie, dt) {
    if (partie.phase === 'lobby' || partie.phase === 'ende') return;
    if (!auf || auf.nr !== partie.nr) start(partie);
    if (partie.phase === 'spawn') return;
    if (auf.mo && auf.tr.some((t, i) => t !== (partie.sp.get(auf.ids[i]) || {}).tr)) auf.tr = auf.ids.map(id => { const p = partie.sp.get(id); return p && p.tr != null ? p.tr : -1; });
    auf.t += dt; auf.rest -= dt; if (auf.rest > 0 || auf.f.length >= 1400) return; auf.rest = auf.dt;
    const z = [partie.phase === 'sniper' ? Math.round(partie.blickW * 100) : 999];
    for (const id of auf.ids) { const p = partie.sp.get(id); if (!p || !p.spawn) z.push(0, 0, 0); else z.push(Math.round(p.x), Math.round(p.z), !p.lebt ? 0 : p.wund > 0 ? 2 : 1); }
    auf.f.push(z);
  }
  function ereignis(m) {
    if (!auf || auf.ev.length > 600) return; const i = auf.f.length, r = v => Math.round(+v || 0);
    if (m.t === 'schuss' && Array.isArray(m.p)) auf.ev.push([i, m.treffer ? 't' : 's', r(m.p[0]), r(m.p[2])]);
    else if (m.t === 'mineBumm') auf.ev.push([i, 'x', r(m.x), r(m.z)]);
    else if (m.t === 'opEinschlag') auf.ev.push([i, 'm', r(m.x), r(m.z)]);
    else if (m.t === 'opSoldatTot') auf.ev.push([i, 'k', r(m.x), r(m.z)]);
    else if (m.t === 'opPosten' || m.t === 'opAntenneOk' || m.t === 'opDraht' || m.t === 'opSturm') auf.ev.push([i, m.t === 'opPosten' ? 'p' : m.t === 'opAntenneOk' ? 'a' : m.t === 'opDraht' ? 'd' : 'u', 0, 0]);
  }
  function daten(partie) { if (!auf || auf.nr !== partie.nr || auf.f.length < 3) return null; const d = { r: auf.r, gr: auf.gr, mo: auf.mo, n: auf.n, tr: auf.tr, sn: auf.sn, f: auf.f, ev: auf.ev, dt: auf.dt }; return d; }
  // Daten vom Host prüfen: nur Zahlen und kurze Namen
  function sauber(d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.f) || !Array.isArray(d.n) || d.n.length > 24 || d.f.length > 1500) return null;
    const z = (v, lo, hi) => { v = Math.round(+v); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0; }, np = d.n.length;
    return { r: z(d.r, 40, 400), gr: (Array.isArray(d.gr) ? d.gr : []).slice(0, 6).map(v => z(v, 5, 400)), mo: d.mo ? 1 : 0, n: d.n.map(s => String(s).replace(/[<>&"']/g, '').slice(0, 22)), tr: (Array.isArray(d.tr) ? d.tr : []).slice(0, np).map(v => z(v, -1, 2)), sn: String(d.sn || 'Sniper').replace(/[<>&"']/g, '').slice(0, 22), dt: z(d.dt, 1, 5),
      f: d.f.filter(Array.isArray).map(a => { const o = [z(a[0], -999, 999)]; for (let i = 0; i < np; i++) o.push(z(a[1 + i * 3], -400, 400), z(a[2 + i * 3], -400, 400), z(a[3 + i * 3], 0, 2)); return o; }),
      ev: (Array.isArray(d.ev) ? d.ev : []).slice(0, 600).filter(Array.isArray).map(e => [z(e[0], 0, 1500), 'stxmkpadu'.includes(e[1]) ? String(e[1])[0] : 's', z(e[2], -400, 400), z(e[3], -400, 400)]) };
  }
  // ---------------------------------------------------------------- Wiedergabe
  function zeichne(cv, d, pos) {
    const g = cv.getContext('2d'), w = cv.width, m = w / 2, s = (m - 10) / d.r, n = d.n.length, i1 = Math.max(0, Math.min(d.f.length - 1, Math.floor(pos) || 0)), farbe = i => d.mo && d.tr[i] >= 0 ? TRUPP_FARBE[d.tr[i]] : SPIELERFARBEN[i % SPIELERFARBEN.length];
    g.clearRect(0, 0, w, w); g.beginPath(); g.arc(m, m, m - 2, 0, 7); g.fillStyle = '#0a0d0f'; g.fill();
    for (const r of [d.r, ...d.gr]) { g.beginPath(); g.arc(m, m, r * s, 0, 7); g.strokeStyle = r === d.r ? '#e6eef2cc' : '#9fb3bd44'; g.lineWidth = r === d.r ? 2 : 1; g.stroke(); }
    if (d.mo) { g.beginPath(); g.arc(m, m, 16 * s, 0, 7); g.setLineDash([5, 4]); g.strokeStyle = '#ff9d5c'; g.stroke(); g.setLineDash([]); }
    const bw = d.f[i1][0]; if (bw !== 999) { const a = bw / 100; g.beginPath(); g.moveTo(m, m); g.arc(m, m, d.r * s, a - .22, a + .22); g.closePath(); g.fillStyle = '#ffe06622'; g.fill(); }
    g.fillStyle = '#ff5a3c'; g.fillRect(m - 5, m - 5, 10, 10);
    // Wege
    g.lineJoin = g.lineCap = 'round';
    for (let k = 0; k < n; k++) { g.beginPath(); let an = false, px = 0, pz = 0;
      for (let i = 0; i <= i1; i++) { const f = d.f[i], x = f[1 + k * 3], z = f[2 + k * 3], st = f[3 + k * 3]; if (!st || (x === 0 && z === 0)) { an = false; continue; } const sx = m + x * s, sz = m + z * s; if (!an || Math.hypot(x - px, z - pz) > 18) g.moveTo(sx, sz); else g.lineTo(sx, sz); an = true; px = x; pz = z; }
      g.strokeStyle = farbe(k); g.globalAlpha = .75; g.lineWidth = 2.2; g.stroke(); g.globalAlpha = 1; }
    // Ereignisse
    for (const e of d.ev) { if (e[0] > i1) break; const alt = i1 - e[0], x = m + e[2] * s, z = m + e[3] * s; if ('padu'.includes(e[1])) continue;
      const f = { s: '#ffe9a0', t: '#ff3b2a', x: '#ffb300', m: '#ff7a1a', k: '#c9a36a' }[e[1]] || '#fff';
      if (alt < 6) { g.beginPath(); g.arc(x, z, 4 + alt * 3, 0, 7); g.strokeStyle = f; g.globalAlpha = 1 - alt / 6; g.lineWidth = 3; g.stroke(); g.globalAlpha = 1; }
      if (e[1] === 's') { if (alt < 6) { g.beginPath(); g.moveTo(m, m); g.lineTo(x, z); g.strokeStyle = '#ffe9a066'; g.lineWidth = 1; g.stroke(); } continue; }
      g.strokeStyle = f; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - 5, z - 5); g.lineTo(x + 5, z + 5); g.moveTo(x + 5, z - 5); g.lineTo(x - 5, z + 5); g.stroke(); }
    // Spieler jetzt
    g.font = `700 ${Math.round(w / 52)}px ui-monospace,Menlo,monospace`; g.textAlign = 'center';
    for (let k = 0; k < n; k++) { const f = d.f[i1], st = f[3 + k * 3]; if (!st) continue; const x = m + f[1 + k * 3] * s, z = m + f[2 + k * 3] * s; g.beginPath(); g.arc(x, z, w / 110, 0, 7); g.fillStyle = st === 2 ? '#ff3b2a' : farbe(k); g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#0b0d0e'; g.stroke(); g.fillStyle = '#e6eef2cc'; g.fillText(d.n[k], x, z - w / 80); }
    // Zeit und Meilensteine
    const sek = Math.round(i1 * d.dt); g.textAlign = 'left'; g.fillStyle = '#ffb300'; g.font = `700 ${Math.round(w / 30)}px ui-monospace,Menlo,monospace`; g.fillText(Math.floor(sek / 60) + ':' + String(sek % 60).padStart(2, '0'), 12, w / 26);
    const text = { p: W('Posten aufgeklärt', 'post done'), a: W('Antenne steht', 'antenna up'), d: W('Draht durchtrennt', 'wire cut'), u: W('Sturm auf den Turm', 'tower assault') }; let y = w / 26; g.font = `700 ${Math.round(w / 50)}px ui-monospace,Menlo,monospace`; g.textAlign = 'right';
    for (const e of d.ev) { if (e[0] > i1 || !text[e[1]]) continue; g.fillStyle = i1 - e[0] < 8 ? '#58d68d' : '#58d68d88'; g.fillText('✓ ' + text[e[1]], w - 12, y); y += w / 40; }
  }
  // Spielt den Verlauf in rund 30 Sekunden ab; gibt Steuerung zurück
  function spiele(cv, d, regler, knopf) {
    stopp(); zeig = d; let pos = 0, an = true, zuletzt = performance.now(); const dauer = Math.max(14, Math.min(40, d.f.length * d.dt / 22)), tempo = (d.f.length - 1) / dauer;
    regler.max = String(d.f.length - 1); regler.value = '0';
    regler.oninput = () => { pos = +regler.value; an = false; knopf.textContent = '▶'; zeichne(cv, d, pos); };
    knopf.onclick = () => { an = !an; if (an && pos >= d.f.length - 1) pos = 0; knopf.textContent = an ? '❚❚' : '▶'; zuletzt = performance.now(); };
    knopf.textContent = '❚❚';
    const schritt = jetzt => { if (zeig !== d) return; const dt = Math.max(0, Math.min(.1, (jetzt - zuletzt) / 1000)); zuletzt = jetzt; if (an && cv.offsetParent) { pos = Math.min(d.f.length - 1, pos + dt * tempo); regler.value = String(Math.floor(pos)); if (pos >= d.f.length - 1) { an = false; knopf.textContent = '▶'; } zeichne(cv, d, pos); } lauf = requestAnimationFrame(schritt); };
    zeichne(cv, d, 0); lauf = requestAnimationFrame(schritt);
  }
  function stopp() { zeig = null; if (lauf) cancelAnimationFrame(lauf); lauf = null; }
  return { probe, ereignis, daten, sauber, spiele, stopp };
}
