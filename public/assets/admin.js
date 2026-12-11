// Codice Rosso — pannello delle guide.
import { DATA } from './data.js';
import { currentRoom, progress, phaseLabel, ROOM_IDS, STAGES, score, readyCount, unlocked, inRoom } from './logic.js';
import { esc, $, $$, store, toast, fmtTime, Live, api, connPill, timerLeft, fmtClock } from './util.js';
import { sfx, muteButton } from './sound.js';

const app = $('#app');
const ROOM_NAMES = DATA.rooms.map(r => r.name);
const A = { pin: sessionStorage.getItem('cr.pin') || '', sync: false, teams: {}, online: {}, skew: 0, live: null, guide: null, tab: location.hash.slice(1) || 'squadre', status: 'off', cards: {}, doing: {}, event: {} };

if (A.pin) login(A.pin, true); else loginForm();

function loginForm(err = '') {
  app.innerHTML = `<div class="wrap">${top()}
  <section class="paper" style="max-width:560px;margin:30px auto">
    <h2>Area guide</h2>
    <p>Pannello per gli studenti-guida: squadre in tempo reale, comandi a distanza, soluzioni e copione. Non mostratelo ai ragazzi.</p>
    <form id="lf" class="answer" autocomplete="off"><div class="grow"><label class="f" for="pin">PIN guida</label><input id="pin" type="password" class="in mono" required></div><button class="btn">Entra</button></form>
    <div class="msg no">${esc(err)}</div>
  </section></div>`;
  $('#pin').focus();
  $('#lf').onsubmit = e => { e.preventDefault(); login($('#pin').value.trim().toUpperCase()); };
}

function top(extra = '') {
  return `<header class="top"><a class="mark" href="/" aria-label="Home"><img src="/logo.svg" alt=""></a>
    <div class="tt"><div class="brand glitch" data-t="Codice Rosso">Codice <span class="r">Rosso</span></div><div class="sub"><mark>Pannello delle guide</mark></div></div>${extra}</header><hr class="rule">`;
}

async function login(pin, silent = false) {
  const r = await api('/admin/check', { pin });
  if (!r.ok) { sessionStorage.removeItem('cr.pin'); return loginForm(silent ? '' : (r.error || 'Errore')); }
  A.pin = pin; A.sync = !!r.sync;
  // tiene sveglio il server gratuito finché il pannello è aperto
  setInterval(() => api('/health'), 4 * 60000);
  sessionStorage.setItem('cr.pin', pin);
  const g = await api('/admin/guide', { pin });
  A.guide = g.ok ? g : null;
  shell();
  if (A.sync) {
    A.live = new Live(`/api/ws?admin=1&pin=${encodeURIComponent(pin)}`, onMsg, st => { A.status = st; paintStatus(); });
  }
  setInterval(tick, 1000);
}

// suoni per le guide: una squadra finisce, un badge si blocca per troppi errori, pausa
let seen = null;
function alerts(teams, ev) {
  const cur = {};
  for (const t of Object.values(teams)) for (let b = 1; b <= t.size; b++) cur[t.code + b] = t.players[b].err >= 3;
  if (seen) {
    for (const t of Object.values(teams)) { const o = seen.teams[t.code]; if (o && !o.finished && t.finished) { sfx.fanfare(); toast(`🏁 «${t.name}» ha finito!`, 5000); } }
    if (Object.keys(cur).some(k => cur[k] && !seen.lock[k])) sfx.lock();
    if (!!seen.paused !== !!ev.paused) (ev.paused ? sfx.pause : sfx.resume)();
  }
  seen = { teams: Object.fromEntries(Object.values(teams).map(t => [t.code, { finished: t.finished }])), lock: cur, paused: ev.paused };
}

function onMsg(m) {
  if (m.type !== 'teams') return;
  alerts(m.teams, m.event || {});
  A.teams = m.teams; A.online = m.online || {}; A.doing = m.doing || {}; A.event = m.event || {}; A.skew = m.now - Date.now();
  paintRegia();
  if (A.tab === 'squadre') paintTeams();
  if (A.tab === 'classifica') paintBoard();
}

const now = () => Date.now() + A.skew;

function shell() {
  const tabs = [['squadre', '👥 Squadre'], ['soluzioni', '🗝️ Soluzioni'], ['copione', '🎭 Copione'], ['lezioni', '📽️ Lezioni'], ['classifica', '🏆 Classifica']];
  app.innerHTML = `<div class="wrap" style="max-width:1280px">${top(`<div class="row"><span class="sync" id="sync"></span><button class="btn ghost sm" id="logout">Esci</button></div>`)}
    <nav class="trail" role="tablist">${tabs.map(([k, l]) => `<li><a href="#${k}" data-tab="${k}" style="color:inherit;text-decoration:none">${l}</a></li>`).join('')}</nav>
    <main id="main" style="margin-top:14px"></main></div>`;
  $('#logout').before(muteButton());
  $('#logout').onclick = () => { sessionStorage.removeItem('cr.pin'); location.reload(); };
  $$('[data-tab]').forEach(a => a.onclick = e => { e.preventDefault(); A.tab = a.dataset.tab; history.replaceState(null, '', '#' + A.tab); paintTab(); });
  paintStatus(); paintTab();
}

function paintStatus() {
  const s = $('#sync'); if (!s) return;
  const st = !A.sync ? 'nosync' : A.status;
  s.innerHTML = '';
  connPill(st === 'on' ? 'on' : st === 'nosync' ? 'local' : 'off');
  if (st === 'nosync') $('#conn').lastChild.textContent = 'sync non attivo';
}

function paintTab() {
  $$('[data-tab]').forEach(a => a.parentElement.classList.toggle('on', a.dataset.tab === A.tab));
  const m = $('#main');
  A.cards = {};
  if (A.tab === 'squadre') { m.innerHTML = teamsShell(); bindTeamsShell(); paintTeams(); }
  else if (A.tab === 'soluzioni') { m.innerHTML = solutionsHTML(store.get('cr.admin.route', 'A')); bindSolutions(); }
  else if (A.tab === 'copione') m.innerHTML = scriptHTML();
  else if (A.tab === 'lezioni') m.innerHTML = lessonsHTML();
  else { m.innerHTML = `<section class="paper"><h2>Classifica</h2><p><a class="btn sm" href="/classifica.html" target="_blank">Apri a schermo intero per il proiettore ↗</a></p><div id="board"></div></section>`; paintBoard(); }
}

// ------------------------------------------------------------------ comandi
async function cmd(body) {
  let r = A.live && A.live.ready ? await A.live.send(body) : null;
  if (!r) r = await api('/admin', { method: 'POST', pin: A.pin, body });
  if (!r || !r.ok) toast((r && r.error) || 'Comando non riuscito');
  return r;
}
const teamAct = (code, act) => cmd({ op: 'act', code, act });

// ------------------------------------------------------------------ squadre
function teamsShell() {
  if (!A.sync) return `<section class="paper"><h2>Sync non attivo</h2>
    <p>Il server di sincronizzazione non risponde, quindi qui non si vedono le squadre. Le schede <b>Soluzioni</b>, <b>Copione</b> e <b>Lezioni</b> funzionano lo stesso.</p>
    <p>Nel frattempo i ragazzi possono giocare in <b>modalità locale</b> dalla home: ogni PC per conto suo, con la porta che si apre scrivendo a mano i sigilli dei compagni.</p></section>`;
  return `<section class="paper regia">
    <h2>🎬 Regia</h2>
    <div class="rgrid">
      <form id="bcast" autocomplete="off"><label class="f" for="btext">Messaggio a schermo intero</label>
        <div class="row"><input id="btext" class="in grow" maxlength="300" placeholder="es. 5 minuti alla fine!">
        <select id="bto" class="in" style="width:auto"><option value="">a tutte le squadre</option></select>
        <button class="btn">📣 Invia</button></div>
        <div class="row" style="margin-top:6px">${['5 minuti alla fine!', 'Tornate tutti al vostro posto', 'Ottimo lavoro, continuate così!', 'Pausa finita: si riparte!'].map(t => `<button type="button" class="btn ghost sm" data-quick="${esc(t)}">${esc(t)}</button>`).join('')}</div></form>
      <div><label class="f">Timer globale</label>
        <div class="row"><span class="clock" id="rclock" style="font-size:22px">—</span>
        <input id="tmin" class="in" type="number" min="1" max="240" value="75" style="width:90px" aria-label="Minuti"><button class="btn sm" id="tgo">▶ Avvia</button><button class="btn ghost sm" id="tstop">■ Togli</button></div>
        <label class="f" style="margin-top:10px">Pausa per tutti</label>
        <button class="btn" id="pause">⏸ Metti in pausa</button></div>
    </div>
  </section>
  <section class="paper">
    <h2>Nuova squadra</h2>
    <form id="newt" class="row" autocomplete="off" style="align-items:flex-end">
      <div class="grow" style="min-width:200px"><label class="f" for="tn">Nome</label><input id="tn" class="in" placeholder="facoltativo: lo scelgono i ragazzi" maxlength="40"></div>
      <div><label class="f" for="tr">Percorso</label><select id="tr" class="in"><option>A</option><option>B</option><option>C</option></select></div>
      <div><label class="f" for="ts">Giocatori</label><select id="ts" class="in"><option value="4">4</option><option value="3">3</option></select></div>
      <button class="btn">Crea squadra</button>
    </form>
    <p class="muted" style="font-size:15px;margin-top:12px">Squadre nella stessa aula su percorsi diversi, così non si copiano. Ogni squadra riceve un codice di 4 caratteri da dare ai ragazzi. Il <b>nome</b> e <b>quanti sono (3 o 4)</b> li scelgono i ragazzi all'inizio; poi ognuno preme «Sono pronto» e parte il conto alla rovescia. Se scrivete il nome qui lo trovano già compilato.
      <button class="btn ghost sm" id="three">Crea 3 squadre (A, B, C)</button></p>
  </section>
  <div id="teams"></div>
  <p style="margin-top:20px"><button class="btn red sm" id="wipe">Elimina tutte le squadre</button></p>`;
}

function bindTeamsShell() {
  if (!A.sync) return;
  $('#bcast').onsubmit = async e => {
    e.preventDefault();
    const text = $('#btext').value.trim(); if (!text) return;
    const code = $('#bto').value || null;
    const r = await cmd({ op: 'broadcast', text, code });
    if (r && r.ok) { toast(`Messaggio inviato a ${r.sent} PC`); $('#btext').value = ''; }
  };
  $$('[data-quick]').forEach(b => b.onclick = () => { $('#btext').value = b.dataset.quick; $('#btext').focus(); });
  $('#tgo').onclick = () => { const m = Number($('#tmin').value); if (m > 0) cmd({ op: 'timer', minutes: m }); };
  $('#tstop').onclick = () => { if (confirm('Togliere il timer globale?')) cmd({ op: 'timer', minutes: 0 }); };
  $('#pause').onclick = () => cmd({ op: 'pause', on: !A.event.paused });
  paintRegia();
  $('#newt').onsubmit = async e => {
    e.preventDefault();
    const r = await cmd({ op: 'create', name: $('#tn').value.trim(), route: $('#tr').value, size: Number($('#ts').value) });
    if (r && r.ok) { toast(`Squadra creata: codice ${r.code}`); $('#tn').value = ''; }
  };
  // senza nome: lo scelgono i ragazzi
  $('#three').onclick = async () => { for (const r of ['A', 'B', 'C']) await cmd({ op: 'create', route: r, size: 4 }); };
  $('#wipe').onclick = () => { if (confirm('Eliminare TUTTE le squadre e i loro progressi?') && confirm('Sicuri sicuri?')) cmd({ op: 'deleteAll' }); };
}

function paintTeams() {
  const box = $('#teams'); if (!box) return;
  const list = Object.values(A.teams).sort((a, b) => a.created - b.created);
  if (!list.length) { box.innerHTML = '<section class="paper"><p class="muted">Nessuna squadra ancora: createne una qui sopra.</p></section>'; A.cards = {}; return; }
  if (box.querySelector('.muted') && !box.querySelector('.tcard')) box.innerHTML = '';
  box.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(440px,1fr));gap:18px';
  const seen = new Set();
  for (const t of list) {
    seen.add(t.code);
    const sig = t.v + '|' + (A.online[t.code] || []).join() + '|' + JSON.stringify(A.doing[t.code] || {});
    let el = $(`#tc-${t.code}`);
    if (!el) { el = document.createElement('section'); el.className = 'paper tcard'; el.id = 'tc-' + t.code; el.style.margin = '0'; el.style.padding = '20px 20px 20px 60px'; box.appendChild(el); }
    if (A.cards[t.code] === sig) continue;
    // non ridisegnare mentre la guida sta usando un menu della scheda
    if (el.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') continue;
    A.cards[t.code] = sig;
    el.innerHTML = cardHTML(t);
    bindCard(el, t);
  }
  $$('.tcard', box).forEach(el => { if (!seen.has(el.id.slice(3))) { el.remove(); delete A.cards[el.id.slice(3)]; } });
  tick();
}

function cardHTML(t) {
  const r = currentRoom(t), on = A.online[t.code] || [];
  const p = progress(t);
  const rows = [];
  for (let b = 1; b <= t.size; b++) {
    const ro = DATA.roles[b - 1], nm = t.names[b], pl = t.players[b];
    const rid = ROOM_IDS[Math.min(r, 3)];
    const dots = ROOM_IDS.map((id, i) => `<span title="${ROOM_NAMES[i]}" style="margin-right:6px;${i === r ? 'font-weight:700' : 'opacity:.75'}">${STAGES[id].map(s => pl.done[s] ? '●' : '○').join('')}${pl.seal[id] ? '✔' : ''}</span>`).join('');
    const next = r < 4 ? STAGES[rid].find(s => !pl.done[s]) : null;
    const doing = (A.doing[t.code] || {})[b];
    rows.push(`<tr>
      <td><span style="white-space:nowrap"><span class="dot ${on.includes(b) ? 'on' : ''}" style="display:inline-block;width:9px;height:9px" title="${on.includes(b) ? 'connesso' : 'non connesso'}"></span> ${ro.emoji} <b>${esc(nm.n || ro.name)}</b></span>
        <span class="doing">${on.includes(b) ? esc(doing || 'connesso') : 'non connesso'}</span></td>
      <td style="font-family:var(--mono);font-size:14px">${dots}</td>
      <td title="errori di fila / totali" style="font-family:var(--mono);font-size:13px;${pl.err >= 3 ? 'color:var(--bad);font-weight:700' : ''}">${pl.err || 0}/${pl.errTot || 0}</td>
      <td style="white-space:nowrap">${next ? `<button class="btn ghost sm" data-unl="${b}:${next}" title="Segna risolta ${next}">⏭</button>` : ''}
        <button class="btn ghost sm" data-link="${b}" title="Copia il link diretto del badge">🔗</button></td></tr>`);
  }
  const opts = [];
  for (let i = 0; i < 4; i++) opts.push([`${i}:gate`, `Cancello · ${ROOM_NAMES[i]}`], [`${i}:room`, `Aula · ${ROOM_NAMES[i]}`]);
  opts.push(['4:room', 'Finale']);
  const phase = phaseLabel(t);
  const sc = score(t, now(), A.event);
  return `<div class="row" style="align-items:flex-start">
      <div class="grow"><h3 style="margin:0">${esc(t.name)} <button class="btn ghost sm" data-ren title="Rinomina" style="padding:2px 8px">✎</button></h3>
        <div class="muted" style="font-size:14px">Percorso <b>${t.route}</b> · ${t.size} giocatori · <b>${esc(phase)}</b></div></div>
      <div style="text-align:right"><div style="font-family:var(--mono);font-size:30px;font-weight:700;letter-spacing:.12em;line-height:1">${t.code}</div>
        <div class="muted" style="font-family:var(--mono);font-size:13px" data-timer="${t.code}"></div>
        <div class="muted" style="font-family:var(--mono);font-size:13px">⭐ ${sc.points} · ❌ ${sc.errors} · 🆘 ${sc.helps}</div></div></div>
    <div class="bar" style="color:var(--ink2);margin:10px 0"><span class="t" style="border-color:var(--ink)"><i style="width:${p}%;background:repeating-linear-gradient(90deg,#51cf66 0 8px,transparent 8px 10px)"></i></span><span>${p}%</span></div>
    ${t.namesDone ? '' : `<p class="muted" style="font-size:14px">⏳ Stanno registrando la squadra · pronti <b>${readyCount(t)} su ${t.size}</b> (si parte quando sono pronti tutti).</p>`}
    ${(() => { const r = currentRoom(t); if (!t.namesDone || r > 3 || !t.gate[r]) return ''; let sg = 0, un = 0, who = []; for (let x = 1; x <= t.size; x++) { if (t.players[x].seal[ROOM_IDS[r]]) sg++; if (unlocked(t, x, r)) un++; else who.push(esc(t.names[x]?.n || 'badge ' + x)); } return sg < t.size ? '' : `<p class="muted" style="font-size:14px">🚪 Porta: hanno scritto i sigilli di tutti <b>${un} su ${t.size}</b>${who.length ? ` · mancano: ${who.join(', ')}` : ''}</p>`; })()}
    <table style="width:100%;border-collapse:collapse;font-size:15px">${rows.join('')}</table>
    <div class="row" style="margin-top:12px">
      ${r < 4 && !t.gate[r] ? `<button class="btn sm" data-gate="${r}">🔓 Apri cancello</button>` : ''}
      ${r < 4 && t.gate[r] ? `<button class="btn sm" data-door="${r}">🚪 Apri porta</button>` : ''}
      <select class="in" data-jump style="width:auto;flex:1;min-width:160px;font-size:15px">${opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
      <button class="btn ghost sm" data-jumpgo>Vai</button></div>
    <div class="row" style="margin-top:10px">
      <select class="in" data-route style="width:auto;font-size:15px" title="Percorso">${['A', 'B', 'C'].map(x => `<option ${x === t.route ? 'selected' : ''}>${x}</option>`).join('')}</select>
      <select class="in" data-size style="width:auto;font-size:15px" title="Giocatori"><option value="4" ${t.size === 4 ? 'selected' : ''}>4 giocatori</option><option value="3" ${t.size === 3 ? 'selected' : ''}>3 giocatori</option></select>
      <span class="grow"></span>
      <button class="btn ghost sm" data-reset>⟲ Azzera</button><button class="btn red sm" data-del>Elimina</button></div>
    ${t.log.length ? `<details style="margin-top:10px"><summary class="muted" style="cursor:pointer;font-size:14px">Ultimi eventi</summary><ul style="font-size:14px;margin:6px 0 0;padding-left:18px">${t.log.slice(-8).reverse().map(l => `<li><span class="muted" style="font-family:var(--mono)">${new Date(l.t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</span> ${esc(l.m)}</li>`).join('')}</ul></details>` : ''}`;
}

function bindCard(el, t) {
  const q = s => $(s, el);
  q('[data-ren]').onclick = () => { const n = prompt('Nuovo nome della squadra', t.name); if (n && n.trim()) teamAct(t.code, { a: 'edit', name: n.trim() }); };
  $$('[data-unl]', el).forEach(b => b.onclick = () => { const [bb, s] = b.dataset.unl.split(':'); if (confirm(`Segnare come risolta la prova ${s} per il badge ${DATA.roles[bb - 1].name}?`)) teamAct(t.code, { a: 'unlock', b: Number(bb), s }); });
  $$('[data-link]', el).forEach(b => b.onclick = async () => {
    const url = `${location.origin}/?t=${t.code}&b=${b.dataset.link}`;
    try { await navigator.clipboard.writeText(url); toast('Link copiato: ' + url); } catch { prompt('Copia il link', url); }
  });
  const g = q('[data-gate]'); if (g) g.onclick = () => teamAct(t.code, { a: 'jump', r: Number(g.dataset.gate), step: 'room', help: true });
  const d = q('[data-door]'); if (d) d.onclick = () => { if (confirm('Aprire la porta senza aspettare i sigilli?')) teamAct(t.code, { a: 'door', r: Number(d.dataset.door) }); };
  q('[data-jumpgo]').onclick = () => { const [r, step] = q('[data-jump]').value.split(':'); teamAct(t.code, { a: 'jump', r: Number(r), step }); };
  q('[data-route]').onchange = e => { if (confirm(`Passare la squadra al percorso ${e.target.value}? Le prove cambiano dati.`)) teamAct(t.code, { a: 'edit', route: e.target.value }); else e.target.value = t.route; };
  q('[data-size]').onchange = e => teamAct(t.code, { a: 'edit', size: Number(e.target.value) });
  q('[data-reset]').onclick = () => {
    if (!confirm(`Azzerare la squadra «${t.name}»? I progressi si perdono.`)) return;
    const keepNames = confirm('Tenere i nomi registrati sui badge?\nOK = tienili · Annulla = cancella anche i nomi (nuovo gruppo)');
    teamAct(t.code, { a: 'reset', keepNames });
  };
  q('[data-del]').onclick = () => { if (confirm(`Eliminare la squadra «${t.name}»? I PC collegati tornano alla home.`)) cmd({ op: 'delete', code: t.code }); };
}

function paintRegia() {
  const sel = $('#bto');
  if (sel) {
    const cur = sel.value;
    const opts = '<option value="">a tutte le squadre</option>' + Object.values(A.teams).sort((a, b) => a.created - b.created).map(t => `<option value="${t.code}">solo ${esc(t.name)} (${t.code})</option>`).join('');
    if (sel.dataset.h !== opts) { sel.innerHTML = opts; sel.dataset.h = opts; sel.value = cur; }
  }
  const p = $('#pause');
  if (p) { p.textContent = A.event.paused ? '▶ Togli la pausa' : '⏸ Metti in pausa'; p.classList.toggle('red', !!A.event.paused); }
  const c = $('#rclock');
  if (c) {
    const left = timerLeft(A.event, now());
    c.textContent = left == null ? 'nessun timer' : (A.event.paused ? '⏸ ' : '⏱ ') + (left > 0 ? fmtClock(left) : 'scaduto');
    c.classList.toggle('low', left != null && left < 5 * 60000 && !A.event.paused);
  }
}

function tick() {
  paintRegia();
  $$('[data-timer]').forEach(el => {
    const t = A.teams[el.dataset.timer]; if (!t) return;
    const ms = score(t, now(), A.event).ms;
    el.textContent = t.started ? (t.finished ? '🏁 ' : A.event.paused || !inRoom(t) ? '⏸ ' : '⏱ ') + fmtTime(ms) : 'non iniziata';
  });
  if (A.tab === 'classifica') paintBoard(true);
}

// ------------------------------------------------------------------ classifica
function paintBoard(onlyTimes = false) {
  const box = $('#board'); if (!box) return;
  if (!A.sync) { box.innerHTML = '<p class="muted">Serve il sync attivo.</p>'; return; }
  const list = Object.values(A.teams);
  const rows = list.map(t => ({ t, sc: score(t, now(), A.event) })).sort((a, b) => b.sc.points - a.sc.points);
  const html = `<table style="width:100%;border-collapse:collapse;font-size:18px"><tr class="muted" style="font-size:14px;text-align:left"><th></th><th>Squadra</th><th>Punti</th><th>Errori</th><th>Aiuti</th><th style="text-align:right">Tempo</th></tr>${rows.map(({ t, sc }, i) => `<tr style="border-bottom:1px solid var(--rule)">
    <td style="font-family:var(--hand);font-size:28px;width:50px">${['🥇', '🥈', '🥉'][i] || i + 1}</td>
    <td><b>${esc(t.name)}</b><div class="muted" style="font-size:14px">${esc(phaseLabel(t))}</div></td>
    <td style="font-family:var(--mono);font-weight:700">${sc.points}</td><td style="font-family:var(--mono)">${sc.errors}</td><td style="font-family:var(--mono)">${sc.helps}</td>
    <td style="font-family:var(--mono);text-align:right">${t.finished ? '🏁 ' + fmtTime(sc.ms) : t.started ? progress(t) + '% · ' + fmtTime(sc.ms) : 'non iniziata'}</td></tr>`).join('') || '<tr><td class="muted">Nessuna squadra.</td></tr>'}</table>
    <p class="muted" style="font-size:14px;margin-top:10px">Punti: 10 per ogni % di avanzamento, +500 a chi finisce, +10 per ogni minuto sotto i 75, −10 per errore, −100 per aiuto delle guide (⏭, apri cancello/porta).</p>`;
  if (!onlyTimes || box.innerHTML !== html) box.innerHTML = html;
}

// ------------------------------------------------------------------ soluzioni
function solutionsHTML(route) {
  const G = A.guide;
  if (!G) return '<section class="paper"><p>Impossibile caricare le soluzioni.</p></section>';
  const R = G.routes[route], roles = G.roles, n = i => `${roles[i].emoji} ${esc(roles[i].name)}`;
  const tbl = (head, rows) => `<div style="overflow-x:auto"><table class="soltab"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
  const grid = rows => `<pre style="font-family:var(--mono);line-height:1.15;margin:0">${rows.map(r => [...r].map(c => c === '.' ? '·' : c).join(' ')).join('\n')}</pre>`;
  const g = G.rooms.map(r => `<b>${esc(r.name)}</b>: <code style="font-size:18px">${esc(r.gate)}</code>`).join(' · ');
  return `<style>.soltab{border-collapse:collapse;width:100%;font-size:15px}.soltab th,.soltab td{border:1px solid #c9cfdc;padding:6px 8px;text-align:left;vertical-align:top;background:#fff}.soltab th{background:#f1f3f9}.soltab code,.paper code{font-family:var(--mono);background:#fff3bf;padding:1px 6px;border-radius:4px}</style>
  <section class="paper"><h2>Soluzioni</h2>
    <div class="row"><span>Percorso:</span>${['A', 'B', 'C'].map(r => `<button class="choice ${r === route ? 'sel' : ''}" data-route="${r}" style="min-width:0;padding:8px 18px"><b>${r}</b></button>`).join('')}</div>
    <div class="box goal" style="margin-top:16px"><div class="lbl">Parole d'ordine dei cancelli (uguali in tutti i percorsi)</div>${g}<br><span class="muted">Il PIN guida funziona come parola d'ordine di emergenza.</span></div>
  </section>
  <section class="paper"><h3>🔐 Lab SISTEMI · cifrario di Cesare</h3>
    <p class="muted">Riscaldamento: ${esc(G.warmups.ses.text)} <code>${G.warmups.ses.show}</code> → <code>${G.warmups.ses.answer}</code></p>
    ${tbl(['Badge', 'Prova 1 (spostamento indicato)', 'Prova 2 (chiave = n×2−1)', 'Sigillo'], R.map((x, i) => [n(i), `<code>${x.ses.c1}</code> sp. ${x.ses.shift} → <b>${x.ses.a1}</b>`, `chiave ${x.ses.key2}: <code>${x.ses.c2}</code> → <b>${x.ses.seal}</b>`, `<b>${x.ses.seal}</b>`]))}</section>
  <section class="paper"><h3>💡 Lab TPSIT · sistema binario</h3>
    <p class="muted">Riscaldamento: ${esc(G.warmups.tps.text)} <code>${G.warmups.tps.show}</code> → <code>${G.warmups.tps.answer}</code></p>
    ${tbl(['Badge', 'Prova 1 (display → interruttori)', 'Prova 2 (lampadine + operazione)', 'Sigillo'], R.map((x, i) => [n(i), `${x.tps.n} → <code>${x.tps.nbits}</code>`, `<code>${x.tps.a}</code> = ${x.tps.av}, <code>${x.tps.b}</code> = ${x.tps.bv} → ${x.tps.op}`, `<b>${x.tps.seal}</b>`]))}</section>
  <section class="paper"><h3>🤖 Lab INFO · programmazione a blocchi</h3>
    <p class="muted">Riscaldamento: ${esc(G.warmups.inf.text)} → <code>${G.warmups.inf.answer}</code>. Pixel parte in alto a sinistra rivolto a destra.</p>
    ${tbl(['Badge', 'Mappa', 'Sigillo'], R.map((x, i) => [n(i), grid(x.inf.map), `<b>${x.inf.seal}</b>`]))}</section>
  <section class="paper"><h3>🏛️ Presidenza</h3>
    <p class="muted">Parola d'ordine detta dalle guide: <code>CURIOSO</code>. Frase finale: <b>${G.phrase.join(' ')}</b></p>
    ${tbl(['Badge', 'Prova 1 (chiave)', 'Prova 2 (Cesare, scritta al contrario)', 'Prova 3 (Pixel raccoglie in ordine)', 'Parola'], R.map((x, i) => [n(i), `<code>${x.fin.bits}</code> = <b>${x.fin.key}</b>`, `<code>${x.fin.c2}</code> → <b>${x.fin.seal}</b>`, grid(x.fin.field), `<b>${x.fin.seal}</b>`]))}</section>`;
}
function bindSolutions() {
  $$('[data-route]').forEach(b => b.onclick = () => { store.set('cr.admin.route', b.dataset.route); $('#main').innerHTML = solutionsHTML(b.dataset.route); bindSolutions(); });
}

// ------------------------------------------------------------------ copione / lezioni
function scriptHTML() {
  const G = A.guide && A.guide.guide;
  if (!G) return '<section class="paper"><p>Impossibile caricare il copione.</p></section>';
  return `<section class="paper"><h2>La storia in 30 secondi</h2>${G.story}</section>
  <section class="paper"><h2>Come funziona il sito</h2>${G.setup}</section>
  <section class="paper"><h2>Il copione</h2>${G.script.map(([h, t]) => `<h3 style="margin-top:16px">${esc(h)}</h3><p>${t}</p>`).join('')}</section>
  <section class="paper"><h2>Indizi da dare a voce</h2>${G.hints.map(([h, t]) => `<h3 style="margin-top:16px">${esc(h)}</h3>${t}`).join('')}</section>
  <section class="paper"><h2>Tempi (circa 75 minuti)</h2><table class="soltab" style="width:100%;border-collapse:collapse">${G.times.map(([a, b]) => `<tr><td style="padding:6px;border-bottom:1px solid var(--rule)">${esc(a)}</td><td style="padding:6px;border-bottom:1px solid var(--rule);font-family:var(--mono);text-align:right">${b}</td></tr>`).join('')}</table></section>
  <section class="paper"><h2>Checklist prima di iniziare</h2>${G.checklist}</section>`;
}

function lessonsHTML() {
  const G = A.guide && A.guide.guide;
  return `<section class="paper"><h2>Lezioni da proiettare</h2>
    <p>Una lezione a slide per aula, da aprire sul proiettore prima del cancello: spiegazione, strumento interattivo e esercizio di riscaldamento (la soluzione non compare). Frecce ← → per avanzare, <b>F</b> per lo schermo intero.</p><p>Con <b>🖥 Presentatore</b> si apre una seconda finestra per il vostro PC: slide corrente, note, prossima slide e cronometro. Il proiettore segue il presentatore, anche la ruota e gli interruttori.</p>
    <div class="badges">${DATA.rooms.map(r => `<a class="bcard" style="--c:var(--hl);text-decoration:none;color:var(--ink)" href="/lezione.html?r=${r.id}" target="_blank"><div class="h"><span class="e">${r.icon}</span>${esc(r.name)}</div><div class="muted">${esc(r.topic)}</div></a>`).join('')}</div>
    <p>Per la programmazione a blocchi potete usare anche <a href="https://dogo2009yt.github.io/PixelRun/" target="_blank" rel="noopener" style="color:var(--ink)">PixelRun</a>, fatto da un ragazzo di un'altra classe.</p></section>
  ${G ? DATA.rooms.map(r => `<section class="paper"><h3>${r.icon} ${esc(r.name)}: cosa dire</h3>${G.lessons[r.id]}</section>`).join('') : ''}`;
}
