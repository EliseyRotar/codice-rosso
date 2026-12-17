// Codice Rosso — pagina del giocatore.
import { DATA } from './data.js';
import { apply, currentRoom, progress, ROOM_IDS, STAGES, newTeam, score, readyCount, unlocked, gated, inRoom } from './logic.js';
import { esc, $, $$, norm, normNum, H, store, tab, toast, confetti, Live, api, clientId, deviceId, connPill, timerLeft, fmtClock, fmtTime, doorFx, msgFx, pauseFx } from './util.js';
import { mountWheel } from './cesare.js';
import { sfx, muteButton } from './sound.js';

const app = $('#app');
const ROOM_NAMES = DATA.rooms.map(r => r.name);
const S = { sync: false, mode: null, team: null, badge: null, online: [], status: 'idle', live: null, sig: '', queue: [], drafts: {}, event: null, skew: 0, flushing: false, doing: '', typing: 0 };
const qKey = () => `cr.queue.${S.team.code}.${S.badge}`;
let ui = {};

// ------------------------------------------------------------------ avvio
boot();

async function boot() {
  const q = new URLSearchParams(location.search);
  // il server gratuito può dormire: dopo 1,2 s mostriamo che si sta svegliando
  const slow = setTimeout(() => {
    connPill('wait');
    app.innerHTML = `<div class="wrap"><section class="paper center" style="margin-top:12vh"><img src="/logo.svg" alt="" style="width:110px"><h2>Avvio del server…</h2><p>Il server di sincronizzazione si sta svegliando: di solito ci vuole meno di un minuto. La pagina si apre da sola.</p></section></div>`;
  }, 1200);
  const health = await api('/health');
  clearTimeout(slow);
  connPill(health.sync ? 'on' : 'local');
  S.sync = !!health.sync;
  // la sessione è della scheda: ogni scheda può essere un badge o una squadra diversa
  const sess = tab.get('cr.session');
  if (q.get('t')) {
    history.replaceState(null, '', location.pathname);
    return joinCode(q.get('t'), Number(q.get('b')) || null);
  }
  if (sess && sess.mode === 'local') return startLocal(sess);
  if (sess && sess.mode === 'online' && sess.team) {
    if (!S.sync) { landing('Il server di sincronizzazione non risponde. Riprova tra poco o usa la modalità locale.'); return; }
    const r = await api('/team?code=' + encodeURIComponent(sess.team));
    if (r.ok) return startOnline(r.team, sess.badge, r.online);
    tab.del('cr.session');
  }
  landing();
}

function setSession(s) { tab.set('cr.session', s); store.set('cr.last', s); }

// ultima partita giocata su questo PC (per riprendere dopo aver chiuso il browser)
async function resumeBox() {
  const last = store.get('cr.last');
  const box = $('#resume');
  if (!box || !last) return;
  if (last.mode === 'local') {
    box.innerHTML = `<div class="resume"><div>Su questo PC c'è una partita in <b>modalità locale</b>.</div><button class="btn sm" id="rgo">Riprendi</button></div>`;
    $('#rgo').onclick = () => { tab.set('cr.session', last); startLocal(last); };
    return;
  }
  if (!S.sync) return;
  const r = await api('/team?code=' + encodeURIComponent(last.team));
  if (!r.ok) { store.del('cr.last'); return; }
  const ro = DATA.roles[last.badge - 1], nm = r.team.names[last.badge] || {};
  box.innerHTML = `<div class="resume"><div>Riprendi come <b>${ro.emoji} ${esc(nm.n || ro.name)}</b> nella squadra <b>${esc(r.team.name)}</b> (${r.team.code})</div><button class="btn sm" id="rgo">Riprendi</button></div>`;
  $('#rgo').onclick = () => { tab.set('cr.session', last); startOnline(r.team, last.badge, r.online); };
}

// ------------------------------------------------------------------ landing
function landing(err = '') {
  document.documentElement.style.removeProperty('--acc');
  S.sig = '';
  app.innerHTML = `
  <div class="wrap">
    <section class="hero">
      <div>
        <h1 class="glitch" data-t="Codice Rosso">Codice <span class="r">Rosso</span></h1>
        <p class="sub"><mark class="cursor">Il registro è stato hackerato.</mark></p>
        <p class="lead">Suona la campanella, ma i monitor restano neri e il registro elettronico non risponde. Formate una squadra, attraversate i laboratori e rimettetelo online.</p>
        <div class="paper" style="margin-top:22px">
          ${S.sync ? `
          <h2>Entra in squadra</h2>
          <p>Scrivi il codice della tua squadra: te lo danno gli studenti-guida.</p>
          <form id="join" class="codebox" autocomplete="off">
            <div class="grow"><label class="f" for="code">Codice squadra</label>
            <input id="code" class="in mono" maxlength="12" placeholder="ABCD" required autocapitalize="characters" autocomplete="off" spellcheck="false" inputmode="text"></div>
            <button class="btn big">Entra</button>
          </form>
          <div class="msg no" id="jmsg">${esc(err)}</div>
          <div id="resume"></div>
          <details class="manual"><summary>Niente rete? Gioca in modalità locale</summary>${localForm()}</details>
          ` : `
          <h2>Modalità locale</h2>
          <p class="muted">${esc(err) || 'Il server di sincronizzazione non è attivo: ogni PC gioca per conto suo e la porta si apre scrivendo a mano i sigilli dei compagni.'}</p>
          ${localForm()}`}
        </div>
      </div>
      <div class="center">
        <img class="bigmark" src="/logo.svg" alt="Logo Codice Rosso: una campanella rossa tra parentesi graffe">
        <div class="screen" aria-hidden="true" style="margin-top:18px;text-align:left">
          &gt; registro.avvia()<br><span class="err">ERRORE 403 · accesso bloccato</span><br>&gt; chi.sei()<br>&gt; <span class="cursor">Il futuro dell'informatica lo scrive…</span>
        </div>
      </div>
    </section>
    <footer class="foot"><span>Masterclass di Informatica · escape room su Cesare, binario e blocchi</span>
      <span><a href="/classifica.html">Classifica</a> · <a href="/admin.html">Area guide</a></span></footer>
  </div>`;
  const f = $('#join');
  if (f) f.onsubmit = e => { e.preventDefault(); joinCode($('#code').value); };
  // il codice si scrive come viene: spazi, trattini e minuscole vanno bene
  const ci = $('#code');
  if (ci) ci.oninput = () => { const v = norm(ci.value).slice(0, 4); if (ci.value !== v) ci.value = v; };
  bindLocalForm();
  resumeBox();
}

function localForm() {
  return `<form id="localf" style="margin-top:12px">
    <p class="muted" style="font-size:15px">Da impostare con una guida: stesso percorso e stessa squadra su tutti i PC.</p>
    <div class="row">${['A', 'B', 'C'].map((r, i) => `<label class="choice"><input type="radio" name="route" value="${r}" ${i ? '' : 'checked'}> <b>Percorso ${r}</b></label>`).join('')}</div>
    <div class="row" style="margin-top:10px">${[4, 3].map((n, i) => `<label class="choice"><input type="radio" name="size" value="${n}" ${i ? '' : 'checked'}> <b>Squadra da ${n}</b></label>`).join('')}</div>
    <label class="f" for="lbadge">Il tuo badge</label>
    <select id="lbadge" class="in">${DATA.roles.map(r => `<option value="${r.id}">${r.emoji} ${esc(r.name)}</option>`).join('')}</select>
    <div style="margin-top:14px"><button class="btn">Inizia in locale</button></div>
  </form>`;
}

function bindLocalForm() {
  const f = $('#localf'); if (!f) return;
  f.onsubmit = e => {
    e.preventDefault();
    const route = f.route.value, size = Number(f.size.value), badge = Number($('#lbadge').value);
    if (size === 3 && badge === 4) { toast('Con una squadra da 3 il Ribelle non gioca.'); return; }
    const sess = { mode: 'local', team: 'LOCALE', badge };
    const t = newTeam({ code: 'LOCALE', name: 'Squadra locale', route, size });
    store.set('cr.local.team', t);
    setSession(sess);
    startLocal(sess);
  };
}

async function joinCode(code, badge = null) {
  code = norm(code).slice(0, 4);
  if (!S.sync) { landing('Il server di sincronizzazione non è attivo.'); return; }
  const r = await api('/team?code=' + encodeURIComponent(code));
  if (!r.ok) { landing(r.status === 404 ? `Nessuna squadra con il codice «${code}». Controlla con la guida.` : (r.error || 'Errore di rete')); return; }
  if (badge && badge <= r.team.size) return pickBadge(r.team, badge, r.online);
  badgePicker(r.team, r.online || []);
}

function badgePicker(team, online) {
  app.innerHTML = `<div class="wrap">
    ${miniTop()}
    <section class="paper">
      <h2>Chi sei nella squadra «${esc(team.name)}»?</h2>
      <p>Ogni PC prende <b>un badge</b>. Sceglilo insieme ai compagni: ognuno il suo.</p>
      <div class="badges">${DATA.roles.map(r => {
        const off = r.id > team.size && team.namesDone, extra = r.id > team.size && !team.namesDone, on = online.includes(r.id), nm = team.names[r.id];
        return `<button class="bcard ${off ? 'off' : ''}" style="--c:${r.color}" data-b="${r.id}" ${off ? 'disabled' : ''}>
          ${on ? '<span class="tag">già connesso</span>' : ''}
          <div class="h"><span class="e">${r.emoji}</span>${esc(r.name)}</div>
          ${nm && nm.n ? `<div><b>${esc(nm.n)} ${esc(nm.c)}</b></div>` : ''}
          <div class="d">${off ? 'La squadra gioca in 3.' : extra ? '<b>Siete in 3:</b> sceglilo solo se arriva il quarto compagno.' : esc(r.desc)}</div></button>`;
      }).join('')}</div>
      <button class="btn ghost sm" id="back">← Cambia codice</button>
    </section></div>`;
  $$('[data-b]').forEach(b => b.onclick = () => {
    const id = Number(b.dataset.b);
    if (online.includes(id) && !confirm('Questo badge risulta già aperto su un altro PC. Vuoi usarlo anche qui?')) return;
    pickBadge(team, id, online);
  });
  $('#back').onclick = () => landing();
}

function pickBadge(team, badge, online) {
  setSession({ mode: 'online', team: team.code, badge });
  startOnline(team, badge, online);
  // il quarto compagno arriva in una squadra da 3 non ancora partita: si gioca in 4
  if (badge > team.size && !team.namesDone) act({ a: 'size', n: 4 });
}

function miniTop() {
  return `<header class="top"><a class="mark" href="/" aria-label="Home"><img src="/logo.svg" alt=""></a>
  <div class="tt"><div class="brand glitch" data-t="Codice Rosso">Codice <span class="r">Rosso</span></div></div></header><hr class="rule">`;
}

// ------------------------------------------------------------------ sessione
function loadUi() { ui = store.get(`cr.ui.${S.team.code}.${S.badge}`, {}) || {}; ui.wheel ||= {}; ui.sw ||= {}; ui.prog ||= {}; ui.ans ||= {}; ui.lock ||= { n: 0, until: 0 }; }
function saveUi() { store.set(`cr.ui.${S.team.code}.${S.badge}`, ui); }

function startOnline(team, badge, online = []) {
  S.mode = 'online'; S.team = team; S.badge = badge; S.online = online || [];
  S.queue = store.get(qKey(), []) || [];
  S.drafts = {}; S.draftName = null; S.wasOn = false;
  loadUi();
  if (S.live) S.live.close();
  const live = S.live = new Live(`/api/ws?team=${encodeURIComponent(team.code)}&badge=${badge}&cid=${clientId()}&dev=${deviceId()}`, onMsg, st => {
    if (S.live !== live) return;
    const prev = S.status;
    S.status = st;
    if (st === 'on') { S.doing = ''; if (S.wasOn && prev !== 'on') sfx.up(); S.wasOn = true; flush(); presence(); }
    else if (prev === 'on') { sfx.down(); checkGone(); }
    else if (st === 'off') checkGone();
    paintTop();
  });
  render(true);
}

// il socket non si riapre: forse la squadra è stata eliminata mentre questo PC era offline
let goneT = 0;
async function checkGone() {
  if (goneT > Date.now()) return;
  goneT = Date.now() + 5000;
  const code = S.team && S.team.code;
  const r = await api('/team?code=' + encodeURIComponent(code));
  if (r.status === 404 && S.team && S.team.code === code && S.mode === 'online') { toast('La squadra è stata chiusa dalle guide.', 5000); leave(); }
}

function startLocal(sess) {
  S.mode = 'local'; S.badge = sess.badge; S.team = store.get('cr.local.team') || newTeam({ code: 'LOCALE', name: 'Squadra locale' });
  S.online = [sess.badge]; S.status = 'local';
  loadUi();
  render(true);
}

function onMsg(m) {
  if (m.type === 'team') {
    const before = S.team;
    S.team = m.team; S.online = m.online || [];
    // le azioni ancora in coda (inviate offline) restano applicate in locale
    for (const a of S.queue) apply(S.team, a, { now: Date.now() });
    // nomi scritti qui e non ancora confermati dal server: restano quelli locali
    const closed = S.team.namesDone && Date.now() + S.skew - (S.team.namesDoneAt || 0) > 15000;
    for (const [b, d] of Object.entries(S.drafts)) {
      const sv = S.team.names[b] || {};
      if (closed || (sv.n === d.n.trim() && sv.c === d.c.trim())) delete S.drafts[b]; else S.team.names[b] = { ...d };
    }
    if (S.draftName != null) { if (closed || S.team.name === S.draftName.trim()) S.draftName = null; else { S.team.name = S.draftName; S.team.nameSet = true; } }
    notifyChanges(before, S.team);
    render();
  } else if (m.type === 'event') {
    const was = S.event;
    S.event = m.event; S.skew = m.now - Date.now();
    if (was && !!was.paused !== !!m.event.paused) (m.event.paused ? sfx.pause : sfx.resume)();
    if (m.event.paused) document.activeElement?.blur?.();
    pauseFx(!!m.event.paused);
    S.warned = S.event.timerEnd === (was && was.timerEnd) ? S.warned : {};
    paintClock();
  } else if (m.type === 'msg') {
    sfx.msg(); msgFx(m.text, m.to ? 'Messaggio dalle guide per la tua squadra' : 'Messaggio dalle guide');
  } else if (m.type === 'dup') {
    dupWarning(m.badge);
  } else if (m.type === 'gone') {
    toast('La squadra è stata chiusa dalle guide.', 5000);
    leave();
  }
}

function notifyChanges(a, b) {
  if (!a || !b) return;
  // se si aprono più porte insieme (comando guida) si anima solo l'ultima; al finale ci pensa la schermata finale
  const opened = [0, 1, 2, 3].filter(r => !a.door[r] && b.door[r]);
  const last = opened[opened.length - 1];
  if (last === 3) sfx.fanfare();
  else if (last != null) {
    sfx.bell();
    doorFx('Porta aperta!', `${ROOM_NAMES[last]} superato · ora ${last + 1 === 3 ? 'alla' : 'al'} ${ROOM_NAMES[last + 1]}`);
    setTimeout(() => confetti(60), 900);
  }
  for (let r = 0; r < 4; r++) if (!a.gate[r] && b.gate[r] && currentRoom(b) === r && !opened.length) { sfx.ok(); toast(`🔓 ${ROOM_NAMES[r]} aperto!`); }
  if (!a.namesDone && b.namesDone) countdown();
  // un compagno ha premuto «Sono pronto»
  if (!b.namesDone && b.ready) for (let k = 1; k <= b.size; k++) if (k !== S.badge && b.ready[k] && !(a.ready && a.ready[k])) sfx.up2();
  if (!b.namesDone && a.size !== b.size) { sfx.click(); toast(`La squadra ora gioca in ${b.size}`); }
  // un compagno ha appena ottenuto il suo sigillo
  const r = currentRoom(b), id = ROOM_IDS[r];
  if (!opened.length && r < 4 && a.door[r] === b.door[r]) {
    for (let k = 1; k <= b.size; k++) {
      if (k === S.badge || a.players[k].seal[id] || !b.players[k].seal[id]) continue;
      const ro = DATA.roles[k - 1], nm = b.names[k] || {};
      const left = Array.from({ length: b.size }, (_, i) => i + 1).filter(x => !b.players[x].seal[id]).length;
      sfx.seal(); toast(`${ro.emoji} ${nm.n || ro.name} ha ${r === 3 ? 'la sua parola' : 'il sigillo'}!${left ? ` Ne mancano ${left}.` : ''}`);
    }
  }
}

// 3… 2… 1… via! uguale su tutti i PC (orario del server)
function countdown() {
  const end = S.team && S.team.startAt;
  if (!end || document.querySelector('.countfx')) return;
  const o = document.createElement('div');
  o.className = 'countfx';
  o.innerHTML = `<div><div class="k">Tutti pronti!</div><div class="n"></div><div class="s">${esc(S.team.name)}</div></div>`;
  document.body.appendChild(o);
  let last = null;
  const step = () => {
    const left = end - (Date.now() + S.skew);
    if (left <= 0) {
      o.querySelector('.n').textContent = 'Via!'; o.classList.add('go'); sfx.go();
      setTimeout(() => o.remove(), 900); return;
    }
    const n = Math.ceil(left / 1000);
    if (n !== last) { last = n; const el = o.querySelector('.n'); el.textContent = Math.min(n, 3); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; if (n <= 3) sfx.count(); }
    setTimeout(step, 100);
  };
  step();
}

function dupWarning(badge) {
  document.querySelector('.dupfx')?.remove();
  const ro = DATA.roles[badge - 1];
  const o = document.createElement('div');
  o.className = 'msgfx dupfx';
  o.innerHTML = `<div class="card" role="alertdialog"><div class="lbl">⚠️ Badge già in uso</div>
    <div class="text">${ro.emoji} ${esc(ro.name)} è già aperto su un altro PC.</div>
    <p>Ogni badge va usato su <b>un solo PC</b>. Se l'altro PC è di un compagno, scegli un altro badge.</p>
    <div class="row"><button class="btn" data-x="other">Scegli un altro badge</button><button class="btn ghost" data-x="stay">Continua qui (l'altro PC è il mio)</button></div></div>`;
  document.body.appendChild(o);
  sfx.err();
  o.querySelector('[data-x=stay]').onclick = () => o.remove();
  o.querySelector('[data-x=other]').onclick = () => { const code = S.team.code; o.remove(); leave(); joinCode(code); };
}

function leave() {
  if (S.live) S.live.close();
  S.live = null; S.team = null;
  const mine = tab.get('cr.session'), last = store.get('cr.last');
  if (mine && last && mine.team === last.team && mine.badge === last.badge) store.del('cr.last');
  tab.del('cr.session');
  landing();
}

function act(a) {
  const x = { ...a, b: S.badge };
  const before = JSON.parse(JSON.stringify(S.team));
  apply(S.team, x, { now: Date.now() });
  notifyChanges(before, S.team);
  if (S.mode === 'local') { store.set('cr.local.team', S.team); render(); return; }
  render();
  // ogni azione passa dalla coda salvata su questo PC: esce solo quando il server conferma
  S.queue.push(x); store.set(qKey(), S.queue);
  flush();
}

async function flush() {
  if (S.flushing || !S.team || S.mode !== 'online') return;
  S.flushing = true;
  try {
    while (S.queue.length) {
      const x = S.queue[0];
      let ok = false;
      if (S.live && S.live.ready) ok = !!(await S.live.send({ act: x }));
      else {
        const r = await api('/op', { method: 'POST', body: { team: S.team.code, badge: S.badge, act: x } });
        ok = r.ok || r.status === 404; // 404: squadra cancellata, inutile riprovare
      }
      if (!ok) break;
      S.queue.shift(); store.set(qKey(), S.queue);
    }
  } finally { S.flushing = false; paintTop(); }
  if (S.queue.length) setTimeout(flush, 3000);
}

// scheda chiusa con risposte non ancora confermate: partono comunque (gli errori no, per non contarli due volte)
addEventListener('pagehide', () => {
  if (S.mode !== 'online' || !S.team || !S.queue.length || !navigator.sendBeacon) return;
  for (const x of S.queue) if (x.a !== 'err') navigator.sendBeacon('/api/op', JSON.stringify({ team: S.team.code, badge: S.badge, act: x }));
});

// ---- presenza: cosa sta facendo questo badge (lo vedono le guide)
function presence() {
  if (S.mode !== 'online' || !S.live || !S.live.ready || !S.team) return;
  const t = S.team, sc = screen(), r = currentRoom(t);
  let d;
  if (locked()) d = '⏳ bloccato per troppi errori';
  else if (sc === 'names') d = (S.team.ready || {})[S.badge] ? '✔ pronto, aspetta i compagni' : 'registra i nomi';
  else if (sc === 'intro') d = 'legge la storia';
  else if (sc === 'bench') d = 'in panchina';
  else if (sc === 'final') d = '🏁 finale';
  else if (sc === 'gate') d = `al cancello: ${ROOM_NAMES[r]}`;
  else {
    const id = ROOM_IDS[r], next = STAGES[id].find(s => !done(s));
    d = next ? `${ROOM_NAMES[r]} · prova ${STAGES[id].indexOf(next) + 1}` : `${ROOM_NAMES[r]} · sigillo pronto, aspetta i compagni`;
  }
  if (S.typing > Date.now() && !d.startsWith('⏳')) d = '✏️ ' + d + ' · sta scrivendo';
  if (d === S.doing) return;
  S.doing = d;
  try { S.live.ws.send(JSON.stringify({ presence: d })); } catch {}
}
// in pausa niente tastiera né invii (lo schermo è già coperto)
for (const ev of ['keydown', 'submit']) addEventListener(ev, e => { if (document.querySelector('.pausefx')) { e.preventDefault(); e.stopPropagation(); } }, true);
addEventListener('input', () => { const was = S.typing > Date.now(); S.typing = Date.now() + 4000; if (!was) presence(); clearTimeout(S.typT); S.typT = setTimeout(presence, 4100); });

// ------------------------------------------------------------------ render
const role = () => DATA.roles[S.badge - 1];
const route = () => DATA.routes[S.team.route][S.badge - 1];
const me = () => S.team.players[S.badge];
const done = s => !!me().done[s];

function screen() {
  const t = S.team;
  if (S.badge > t.size) return 'bench';
  if (!t.namesDone) return 'names';
  const r = currentRoom(t);
  if (r >= 4) return 'final';
  // la storia resta finché non si preme «Entra a scuola», anche se un compagno ha già aperto il cancello
  if (!ui.intro && r === 0) return 'intro';
  return t.gate[r] ? 'room' : 'gate';
}

function render(force = false) {
  if (!S.team) return;
  const sc = screen();
  const r = currentRoom(S.team);
  const sig = [sc, r, S.team.route, S.team.size, S.team.gate.join(), Object.keys(me().done).sort().join(), r < 4 && gated(S.team, S.badge, r)].join('|');
  if (!force && sig === S.sig && $('#main')) { paintTop(); paintLive(sc); presence(); return; }
  S.sig = sig;
  document.documentElement.style.setProperty('--acc', role().color);
  if (!$('#main')) shell();
  paintTop();
  const main = $('#main');
  // chi sta scrivendo non deve perdere il cursore se la schermata si ridisegna (es. un compagno sceglie «3 giocatori»)
  const fe = document.activeElement, fid = fe && main.contains(fe) && fe.id && fe.tagName === 'INPUT' ? fe.id : '';
  const fsel = fid ? [fe.selectionStart, fe.selectionEnd] : null;
  if (sc === 'bench') main.innerHTML = benchHTML();
  else if (sc === 'names') main.innerHTML = namesHTML();
  else if (sc === 'intro') main.innerHTML = introHTML();
  else if (sc === 'gate') main.innerHTML = gateHTML(r);
  else if (sc === 'room') main.innerHTML = roomHTML(r);
  else main.innerHTML = finalHTML();
  bind(sc, r);
  paintLive(sc);
  const nf = fid && document.getElementById(fid);
  if (nf && !nf.disabled && !document.querySelector('.pausefx')) { nf.focus({ preventScroll: true }); try { nf.setSelectionRange(...fsel); } catch {} }
  // nuova schermata o nuova aula: si riparte dall'alto (dentro la stessa aula si resta dove si era)
  if (force || sc !== S.lastSc || S.lastRoom !== r) window.scrollTo({ top: 0 });
  S.lastRoom = r; S.lastSc = sc;
  // pagina aperta (o ricaricata) durante il conto alla rovescia
  if (S.team.startAt && S.team.startAt > Date.now() + S.skew) countdown();
  presence();
}

function shell() {
  app.innerHTML = `<div class="wrap">
    <header class="top">
      <button class="mark" id="mark" aria-label="Codice Rosso (5 clic: pannello guida)"><img src="/logo.svg" alt=""></button>
      <div class="tt"><div class="brand glitch" data-t="Codice Rosso">Codice <span class="r">Rosso</span></div>
        <div class="sub"><mark class="cursor">Il futuro dell'informatica lo scrive…</mark></div></div>
      <div class="who" id="who"></div><span id="mutebox"></span>
      <button class="mute" id="exit" title="Esci: cambia badge o squadra" aria-label="Esci: cambia badge o squadra">⏏</button>
    </header>
    <ul class="trail" id="trail" aria-label="Percorso"></ul>
    <div class="bar"><span>Ripristino del registro</span><span class="t"><i id="pbar"></i></span><span id="pct">0%</span>
      <span class="clock hide" id="clock" style="margin-left:auto"></span></div>
    <hr class="rule">
    <main id="main"></main>
  </div>`;
  $('#mutebox').replaceWith(muteButton());
  $('#exit').onclick = () => { if (confirm('Uscire da questa squadra? Potrai rientrare con il codice e scegliere un badge.')) leave(); };
  let clicks = 0, ct;
  $('#mark').onclick = () => { clicks++; clearTimeout(ct); ct = setTimeout(() => clicks = 0, 1800); if (clicks >= 5) { clicks = 0; guidePanel(); } };
}

function paintTop() {
  if (!$('#who') || !S.team) return;
  const ro = role(), nm = S.team.names[S.badge] || {};
  $('#who').style.setProperty('--c', ro.color);
  $('#who').innerHTML = `<span class="we">${ro.emoji}</span><div>${esc(nm.n ? nm.n + ' ' + nm.c : ro.name)}<small>${esc(S.team.name)}${S.mode === 'online' ? ' · ' + S.team.code : ''}</small></div>`;
  const r = currentRoom(S.team);
  $('#trail').innerHTML = ROOM_NAMES.map((n, i) => `<li class="${i < r ? 'ok' : i === r ? 'on' : ''}">${i < r ? '✔ ' : ''}${esc(n)}</li>`).join('');
  const p = progress(S.team);
  $('#pbar').style.width = p + '%'; $('#pct').textContent = p + '%';
  const st = S.mode === 'local' ? 'local' : S.status === 'on' ? 'on' : 'off';
  connPill(st, S.mode === 'online' ? S.queue.length : 0);
  paintClock();
}

function paintClock() {
  const el = $('#clock'); if (!el) return;
  const left = timerLeft(S.event, Date.now() + S.skew);
  if (left == null) { el.classList.add('hide'); return; }
  el.classList.remove('hide');
  el.classList.toggle('low', left < 5 * 60000 && !S.event.paused);
  el.classList.toggle('paused', !!S.event.paused);
  el.textContent = (S.event.paused ? '⏸ ' : '⏱ ') + (left > 0 ? fmtClock(left) : 'tempo scaduto!');
  // avvisi: 5 minuti, 1 minuto, tempo scaduto (una volta sola per timer)
  const w = S.warned ||= {};
  if (S.event.paused || screen() === 'final') return;
  if (left <= 0) { if (!w.end && left > -60000) { w.end = w.m5 = w.m1 = true; sfx.timeup(); msgFx('Il tempo è scaduto! Finite la prova che state facendo e ascoltate le guide.', '⏱ Tempo scaduto'); } }
  else if (left <= 60000) { if (!w.m1) { w.m1 = w.m5 = true; sfx.warn(); toast('⏱ Manca 1 minuto!', 4000); } }
  else if (left <= 5 * 60000) { if (!w.m5) { w.m5 = true; sfx.warn(); toast('⏱ Mancano 5 minuti!', 4000); } }
  else w.m5 = w.m1 = w.end = false;
}
setInterval(paintClock, 1000);

function paintLive(sc) {
  if (sc === 'names') {
    const tn = $('#tname');
    if (tn && document.activeElement !== tn) tn.value = S.team.nameSet ? S.team.name : '';
    for (let b = 1; b <= 4; b++) for (const k of ['n', 'c']) {
      const el = $(`#nm-${b}-${k}`);
      if (el && document.activeElement !== el) el.value = S.team.names[b][k] || '';
    }
    $$('[data-live-b]').forEach(el => { const b = Number(el.dataset.liveB); el.classList.toggle('hide', !S.online.includes(b)); });
    const R = S.team.ready || {};
    $$('[data-rdy]').forEach(el => {
      const b = Number(el.dataset.rdy), on = !!R[b], here = b === S.badge || S.online.includes(b);
      el.className = 'rdy ' + (on ? 'on' : '');
      el.textContent = on ? '✔ Pronto' : here ? '⏳ Non ancora pronto' : '💤 PC non collegato';
    });
    const me = !!R[S.badge], n = readyCount(S.team), btn = $('#ready');
    if (btn) { btn.textContent = me ? '✔ Sei pronto (tocca per annullare)' : '✋ Sono pronto'; btn.classList.toggle('green', me); }
    const rc = $('#rdycount');
    if (rc) rc.innerHTML = `Pronti: <b>${n} su ${S.team.size}</b>${n < S.team.size ? ' · si parte quando sono pronti tutti' : ''}`;
  }
  if (sc === 'gate') {
    const g = $('#gstat'), r = currentRoom(S.team);
    if (g && r < 4) { const h = gateStat(r); if (g.dataset.h !== h) { g.innerHTML = h; g.dataset.h = h; } }
  }
  if (sc === 'room') {
    const d = $('#door'), r = currentRoom(S.team);
    if (d) {
      const html = doorInner(r);
      if (d.dataset.h !== html) {
        // conserva quello che si sta scrivendo nel modulo manuale
        const typed = $$('[data-ds]', d).map(i => i.value), fe = document.activeElement;
        const fid = fe && d.contains(fe) && fe.id ? fe.id : '', fsel = fid ? [fe.selectionStart, fe.selectionEnd] : null;
        d.innerHTML = html; d.dataset.h = html;
        $$('[data-ds]', d).forEach((i, k) => { if (typed[k]) i.value = typed[k]; });
        const nf = fid && document.getElementById(fid);
        if (nf) { nf.focus({ preventScroll: true }); try { nf.setSelectionRange(...fsel); } catch {} }
        bindDoor(r);
      }
    }
  }
  if (sc === 'final') { const s = $('#signs'); if (s) s.innerHTML = signsHTML(); }
  paintLock();
}

// ------------------------------------------------------------------ schermate
function benchHTML() {
  setTimeout(() => { const b = $('[data-leave]'); if (b) b.onclick = () => { const c = S.team.code; leave(); joinCode(c); }; }, 0);
  const can = !S.team.namesDone;
  setTimeout(() => { const f = $('#be4'); if (f) f.onclick = () => act({ a: 'size', n: 4 }); }, 0);
  return `<section class="paper center"><h2>Il Ribelle resta in panchina</h2>
  <p>La squadra ha scelto di giocare <b>in 3</b>: il badge 😎 Ribelle non gioca.</p>
  <div class="row" style="justify-content:center">${can ? '<button class="btn" id="be4">Siamo in 4: gioco anch\'io</button>' : ''}<button class="btn ghost" data-leave>Cambia badge</button></div></section>`;
}

function namesHTML() {
  const t = S.team;
  return `<section class="paper">
    <h2>Registrate la squadra</h2>
    <p>Decidete insieme <b>quanti siete</b> e <b>il nome della squadra</b>, poi ognuno scrive il suo nome sul suo badge: tutto compare in tempo reale su tutti i PC. Quando avete finito, <b>ognuno preme «Sono pronto»</b> sul suo PC: quando sono pronti tutti, si parte.</p>
    ${S.mode === 'online' ? `<label class="f">Quanti siete nella squadra?</label>
    <div class="sizepick" role="group" aria-label="Quanti siete">${[3, 4].map(n => `<button type="button" class="${t.size === n ? 'on' : ''}" data-size="${n}" aria-pressed="${t.size === n}">${n} giocatori</button>`).join('')}</div>` : ''}
    <label class="f" for="tname">Nome della squadra</label>
    <input class="in" id="tname" maxlength="30" autocomplete="off" placeholder="es. I Bit Ribelli" style="max-width:460px;font-family:var(--hand);font-size:24px">
    <div class="badges">${DATA.roles.map(r => {
      const off = r.id > t.size;
      return `<div class="bcard ${off ? 'off' : ''}" style="--c:${r.color}">
        ${r.id === S.badge ? '<span class="tag">sei tu</span>' : `<span class="tag hide" data-live-b="${r.id}">connesso</span>`}
        <div class="h"><span class="e">${r.emoji}</span>${esc(r.name)}</div>
        ${off ? '<p class="muted">Siete in 3: il Ribelle non gioca.</p>' : `
        <label class="f" for="nm-${r.id}-n">Nome</label><input class="in" id="nm-${r.id}-n" data-nm="${r.id}" data-k="n" maxlength="30" autocomplete="off">
        <label class="f" for="nm-${r.id}-c">Cognome</label><input class="in" id="nm-${r.id}-c" data-nm="${r.id}" data-k="c" maxlength="30" autocomplete="off">
        ${S.mode === 'online' ? `<div class="rdy" data-rdy="${r.id}"></div>` : ''}`}
      </div>`;
    }).join('')}</div>
    ${S.mode === 'online' ? `<div class="readybar"><button class="btn big" id="ready">✋ Sono pronto</button><span id="rdycount"></span></div>`
      : '<button class="btn big" id="regnames">Registra i badge</button>'}
    <div class="msg no" id="nmsg"></div>
  </section>`;
}

function introHTML() {
  const ro = role(), nm = S.team.names[S.badge];
  return `<section class="paper">
    <h2>Lunedì, ore 7:58</h2>
    <p>Suona la campanella, ma i monitor di tutte le aule restano neri. Il registro elettronico non risponde: voti spariti, assenze azzerate, password cambiate.</p>
    <p>Sullo schermo della segreteria lampeggia un solo messaggio, incompleto:</p>
    <div class="screen" style="margin:10px 0 16px">&gt; <span class="cursor">Il futuro dell'informatica lo scrive…</span></div>
    <p>Poi il cursore si ferma. Nessuno sa chi l'abbia lasciato.</p>
    <p>Il preside consegna a ciascuno di voi un badge: l'hacker ha spezzato il sistema in più parti, e ogni badge apre una parte diversa della scuola. Dovete attraversarla aula dopo aula e rimettere in funzione il registro.</p>
    <div class="bcard" style="--c:${ro.color};max-width:460px;margin:16px 0">
      <div class="h"><span class="e">${ro.emoji}</span>${esc(nm.n)} ${esc(nm.c)}</div>
      <div><b>Il tuo badge: ${esc(ro.art)}</b></div><div class="muted">${esc(ro.desc)}</div>
    </div>
    <button class="btn big" id="enter">Entra a scuola</button>
  </section>`;
}

function gateHTML(r) {
  const room = DATA.rooms[r];
  const fin = r === 3;
  return `<section class="paper center">
    <div class="doorbig" aria-hidden="true">🔒</div>
    <h2>Aula chiusa: ${esc(room.name)}</h2>
    <p>${fin ? 'Ascoltate la storia che raccontano gli studenti-guida: alla fine vi diranno la parola d\'ordine.' : `Gli studenti-guida stanno spiegando <b>${esc(room.topic)}</b>. Quando avrete risolto insieme l'esercizio di riscaldamento, scrivete qui la sua soluzione: è la parola d'ordine.`}</p>
    <p class="muted" style="font-size:15px"><b>Ognuno la scrive sul proprio PC</b>: l'aula si apre quando l'avete scritta tutti. Il cronometro della squadra è fermo finché siete qui al cancello.</p>
    ${S.mode === 'online' && gated(S.team, S.badge, r) ? `<div class="solved" style="max-width:520px;margin:0 auto">✔ Hai scritto la parola d'ordine: aspetta i compagni.</div>`
    : `<form id="gatef" class="answer" style="max-width:520px;margin:0 auto" autocomplete="off">
      <div class="grow"><label class="f" for="gatein">Parola d'ordine</label><input id="gatein" class="in mono" required spellcheck="false"></div>
      <button class="btn" data-lockable>Apri l'aula</button>
    </form>`}
    <div class="msg" id="gmsg"></div>
    ${S.mode === 'online' ? `<div class="seals" id="gstat" style="max-width:760px;margin:14px auto 0">${gateStat(r)}</div>` : ''}
  </section>`;
}

function gateStat(r) {
  const t = S.team; let s = '';
  for (let b = 1; b <= t.size; b++) {
    const ro = DATA.roles[b - 1], nm = t.names[b] || {}, ok = gated(t, b, r);
    s += `<div class="seal ${ok ? 'ok' : ''} ${b === S.badge ? 'me' : ''}" style="--c:${ro.color}"><span class="e">${ro.emoji}</span><div><b>${esc(nm.n || ro.name)}</b><div class="st">${ok ? '✔ parola d\'ordine scritta' : '⏳ non ancora'}</div></div></div>`;
  }
  return s;
}

const ROOM_TEXT = {
  ses: {
    story: "L'hacker non ha lasciato tracce fisiche: vive dentro i computer dell'aula. Su <b>ogni schermo</b> lampeggia una parola cifrata con il cifrario di Cesare: ogni lettera è stata spostata in avanti nell'alfabeto di un certo numero di posti (con spostamento 3, la A diventa D). Per leggerla bisogna tornare indietro dello stesso numero di posti. La ruota fa il lavoro: girate l'anello interno e leggete.",
    goal: "Due prove a testa. <b>Prova 1</b>: decifrate la parola sullo schermo: è un numero scritto a parole e lo spostamento è indicato. <b>Prova 2</b>: un piccolo <b>indovinello</b> vi dà la chiave; usatela per decifrare la parola del vostro archivio: quella è il vostro sigillo per la porta.",
  },
  tps: {
    story: "Il Lab TPSIT è al buio e tutti i monitor sono spenti. Al centro del tavolo c'è un display che chiede un numero. Un hacker non ha un corpo: vive dentro i computer e parla la loro lingua, fatta solo di <b>acceso</b> e <b>spento</b>.",
    goal: "Due prove a testa. <b>Prova 1</b>: impostate i quattro interruttori per scrivere in binario il numero del display. <b>Prova 2</b>: si accendono due quadri di lampadine; leggete i due numeri e fate l'operazione che vi chiede il terminale: il risultato è il vostro sigillo.",
  },
  inf: {
    story: "Pixel, il robot della scuola, è stato riprogrammato dall'hacker: esegue solo <b>programmi a blocchi</b>, un'istruzione dopo l'altra, e raccoglie le lettere che incontra.",
    goal: "Ognuno ha la sua mappa e il suo Pixel. Programmate il robot perché raccolga le lettere nell'ordine giusto, seguendo il percorso: la parola che si forma è il vostro sigillo. Attenzione: i blocchi sono contati, e il <b>ripeti</b> vi fa risparmiare.",
  },
  fin: {
    story: "Siamo alla Presidenza. Sul terminale di ripristino del registro c'è un'ultima serratura per ogni badge: qui servono tutte le tecniche che avete imparato.",
    goal: "Tre prove a testa. <b>Prova 1</b>: leggete la chiave sul quadro di lampadine. <b>Prova 2</b>: con quella chiave decifrate il messaggio: è il vostro pezzo della frase finale. <b>Prova 3</b>: aiutate Pixel a raccogliere le lettere di quella parola, nell'ordine giusto.",
  },
};

function roomHTML(r) {
  const id = ROOM_IDS[r], room = DATA.rooms[r], d = route()[id];
  const T = ROOM_TEXT[id];
  const st = (sid, n, title, body) => {
    const idx = STAGES[id].indexOf(sid);
    const locked = idx > 0 && !done(STAGES[id][idx - 1]);
    const ok = done(sid);
    return `<section class="paper stage ${ok ? 'done' : locked ? 'dim' : ''}" id="st-${sid.replace('.', '-')}">
      <h3>Prova ${n}: ${title}</h3>
      ${locked ? '<p class="locked">🔒 Questa prova si sbloccherà dopo la precedente.</p>'
        : ok ? `<div class="solved">✔ Prova superata${ui.ans[sid] ? ` · <code>${esc(ui.ans[sid])}</code>` : ''}</div>` : body}
    </section>`;
  };
  let html = `<section class="paper"><h2>${room.icon} ${esc(room.name)}</h2>
    <div class="box"><div class="lbl">📖 La storia</div>${T.story}</div>
    <div class="box goal"><div class="lbl">🎯 Cosa devi fare</div>${T.goal}</div></section>`;
  if (id === 'ses') {
    html += st('ses.1', 1, 'La parola sullo schermo', `<p>Su ogni schermo dell'aula lampeggia la stessa parola cifrata. Con la ruota tornate indietro dello spostamento indicato e scrivete la parola in chiaro.</p>
      ${wheelHTML('ses.1', d.c1, d.shift)}${answerHTML('ses.1', 'Parola in chiaro')}`);
    html += st('ses.2', 2, "L'archivio cifrato", `<p>Nel tuo archivio c'è un'altra parola cifrata, ma la chiave non è il numero della Prova 1. <b>Indovinello</b>: raddoppia il numero che hai decifrato nella Prova 1 e togli 1. Il risultato è lo spostamento da usare.</p>
      ${wheelHTML('ses.2', d.c2, null)}${answerHTML('ses.2', 'Parola in chiaro')}`);
  } else if (id === 'tps') {
    html += st('tps.1', 1, 'Il display sul tavolo', `<p>Sul display compare un numero. Per sbloccarlo impostate i quattro interruttori in modo che lo rappresentino nella lingua dei computer, poi provate ad aprire.</p>
      <div class="display" aria-label="Numero sul display">${d.n}</div>${switchesHTML('tps.1')}
      <div class="answer"><button class="btn" id="swtry" data-lockable>🔓 Prova ad aprire</button></div><div class="msg" id="msg-tps-1"></div>`);
    html += st('tps.2', 2, 'Le lampadine sul tavolo', `<p>Il display si è sbloccato e sul tavolo si accendono due quadri di lampadine. Accesa = 1, spenta = 0. Convertite i due numeri e fate l'operazione indicata dal terminale.</p>
      <div class="bulbsets"><div><div class="cap">Quadro A</div>${bulbs(d.a)}</div><div><div class="cap">Quadro B</div>${bulbs(d.b)}</div></div>
      <div class="term">&gt; operazione richiesta: <b>${d.op.toUpperCase()}</b>${d.op === 'differenza' ? ' (il più grande meno il più piccolo)' : ''} dei due numeri<span class="cursor"></span></div>
      ${answerHTML('tps.2', 'Risultato', 'numeric')}`);
  } else if (id === 'inf') {
    html += st('inf.1', 1, 'Il pannello di Pixel', `<p>Programma Pixel perché raccolga le lettere <b>una dopo l'altra, seguendo il percorso</b>. Pixel parte dalla casella tratteggiata, rivolto a destra. Hai a disposizione <b>${d.limit}</b> blocchi.</p>${robotHTML('inf.1', d.map, d.limit)}`);
  } else {
    html += st('fin.1', 1, 'La serratura numerica', `<p>Sul terminale compare un quadro di lampadine: è la tua chiave personale. Leggila e scrivi il numero in decimale.</p>
      <div class="bulbsets"><div><div class="cap">Chiave</div>${bulbs(d.bits)}</div></div>${answerHTML('fin.1', 'Chiave letta', 'numeric')}`);
    html += st('fin.2', 2, 'Il messaggio cifrato', `<p>Marconius ha nascosto la tua parola due volte: l'ha cifrata con il cifrario di Cesare e poi l'ha scritta <b>al contrario</b>. La chiave è il numero della serratura che hai appena aperto.</p>
      ${wheelHTML('fin.2', d.c2, null)}${answerHTML('fin.2', 'Parola in chiaro')}`);
    html += st('fin.3', 3, 'Il programma di Pixel', `<p>Nel campo di Marconius le lettere della tua parola formano un <b>percorso a serpente</b>. Programma Pixel perché le raccolga <b>una dopo l'altra, nell'ordine della parola che hai decifrato</b>. Pixel parte dalla casella tratteggiata, rivolto a destra. Hai a disposizione <b>${d.limit}</b> blocchi: con «Ripeti» ne bastano molti meno.</p>${robotHTML('fin.3', d.field)}`);
  }
  html += `<section class="paper door" id="door">${doorInner(r)}</section>`;
  return html;
}

function doorInner(r) {
  const id = ROOM_IDS[r], t = S.team, fin = r === 3, online = S.mode === 'online';
  const mine = me().seal[id], what = fin ? 'parola' : 'sigillo', whats = fin ? 'parole' : 'sigilli';
  const done = online && unlocked(t, S.badge, r);
  let nUnl = 0;
  const seals = [];
  for (let b = 1; b <= t.size; b++) {
    const ro = DATA.roles[b - 1], nm = t.names[b] || {}, ok = !!t.players[b].seal[id], un = unlocked(t, b, r);
    if (un) nUnl++;
    const on = S.mode === 'local' ? b === S.badge : S.online.includes(b);
    seals.push(`<div class="seal ${ok ? 'ok' : ''} ${b === S.badge ? 'me' : ''}" style="--c:${ro.color}"><span class="e">${ro.emoji}</span>
      <div><b>${esc(nm.n || ro.name)}</b> ${online ? `<span class="dot ${on ? 'on' : ''}" title="${on ? 'connesso' : 'non connesso'}" style="display:inline-block;width:8px;height:8px"></span>` : ''}
      <div class="st">${!ok ? '⏳ al lavoro' : online && un ? `✔ ha scritto le ${whats} di tutti` : `✔ ${what} pronto`.replace('parola pronto', 'parola pronta')}</div></div></div>`);
  }
  const form = done
    ? `<div class="solved">✔ Hai scritto ${fin ? 'le parole' : 'i sigilli'} di tutti. ${nUnl < t.size ? `Aspetta i compagni: ${nUnl} su ${t.size} hanno finito.` : ''}</div>`
    : `<form id="doorf" autocomplete="off">
    ${Array.from({ length: t.size }, (_, i) => { const ro = DATA.roles[i], nm = t.names[i + 1] || {}; return `<label class="f" for="ds-${i + 1}">${ro.emoji} ${esc(nm.n || ro.name)}${i + 1 === S.badge ? ' (tu)' : ''}</label><input class="in mono" id="ds-${i + 1}" data-ds="${i + 1}" ${i + 1 === S.badge && mine ? `value="${esc(mine)}"` : ''}>`; }).join('')}
    <div class="answer"><button class="btn" data-lockable>${fin ? 'Ripristina il registro' : 'Apri la porta'}</button></div><div class="msg" id="dmsg"></div></form>`;
  const how = online
    ? `La ${fin ? 'frase' : 'porta'} si ${fin ? 'ricompone' : 'apre'} solo quando <b>ognuno di voi</b> ha scritto sul suo PC ${fin ? 'le parole' : 'i sigilli'} di <b>tutta la squadra</b>. Ditevi a voce ${fin ? 'le parole' : 'i sigilli'}: nessuno li vede sullo schermo degli altri!`
    : `Scrivete ${fin ? 'le parole' : 'i sigilli'} di tutti i badge, nell'ordine.`;
  return `<h3>${fin ? '🖥️ Il terminale di ripristino' : '🚪 La porta'}</h3>
    <p>${mine ? `Il tuo ${fin ? 'pezzo della frase' : 'sigillo'}: <b style="font-family:var(--mono)">${esc(mine)}</b>. ` : 'Completa le tue prove per ottenere il tuo. '}${how}</p>
    <div class="seals">${seals.join('')}</div>${form}`;
}

function attestatoURL() {
  const t = S.team, sc = score(t, Date.now() + S.skew, S.event);
  const d = { s: t.name, n: [], ms: sc.ms, p: sc.points, e: sc.errors, h: sc.helps, d: t.finished || Date.now() };
  for (let b = 1; b <= t.size; b++) d.n.push(`${t.names[b].n} ${t.names[b].c}`.trim() || DATA.roles[b - 1].name);
  const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(d)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${location.origin}/attestato.html#${b64}`;
}

async function paintCert() {
  const box = $('#cert'); if (!box) return;
  const url = attestatoURL();
  const { default: qrcode } = await import('./vendor/qrcode.js');
  const qr = qrcode(0, 'L'); qr.addData(url); qr.make();
  box.querySelector('.qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  box.querySelector('a').href = url;
}

function finalHTML() {
  setTimeout(() => confetti(160), 200);
  setTimeout(paintCert, 50);
  const sc = score(S.team, Date.now() + S.skew, S.event);
  return `<section class="paper final">
    <div><div class="ok opened">✔ Registro ripristinato</div></div>
    <h2 style="margin-top:18px">🔎 Chi ha spento il registro?</h2>
    <p>Nessun virus e nessun ladro: dietro al blocco c'è <b>Marconius</b>, un'intelligenza artificiale creata da un ex studente di questa scuola.</p>
    <p>Il suo creatore l'aveva addestrata a una sola missione: <b>trovare gli informatici del futuro</b>. Cercava ragazze e ragazzi così curiosi e determinati da non arrendersi davanti a un problema difficile.</p>
    <p>Il registro spento era la sua prova: chi fosse riuscito a riaccenderlo avrebbe dimostrato di avere proprio quelle doti. Voi ce l'avete fatta.</p>
    <div class="phrase">«Chi resta sempre curioso»<span class="cursor"></span></div>
    <p class="muted">Il futuro dell'informatica lo scrivono:</p>
    <div class="signs" id="signs">${signsHTML()}</div>
    <p>Grazie e complimenti, squadra <b>${esc(S.team.name)}</b>: avete rimesso online il registro e superato la prova di Marconius. <b>Benvenuti nell'indirizzo Informatica</b>: non smettete mai di fare domande!</p>
    <div class="scorebox">
      <div><span>⏱ Tempo</span><b>${fmtTime(sc.ms)}</b></div><div><span>🏃 Bonus tempo</span><b>+${sc.timeBonus}</b></div><div><span>⭐ Punti</span><b>${sc.points}</b></div>
      <div><span>❌ Errori</span><b>${sc.errors}</b></div><div><span>🆘 Aiuti</span><b>${sc.helps}</b></div></div>
  </section>
  <section class="paper cert" id="cert">
    <div><h2>📜 Il vostro attestato</h2><p>Inquadrate il QR con il telefono per aprire l'attestato della squadra: si può scaricare come immagine o stampare.</p>
      <a class="btn" target="_blank" rel="noopener">Apri l'attestato ↗</a></div>
    <div class="qr" aria-label="QR dell'attestato"></div>
  </section>`;
}
function signsHTML() {
  const t = S.team; let s = '';
  for (let b = 1; b <= t.size; b++) { const n = t.names[b]; s += `<div>${DATA.roles[b - 1].emoji} ${esc(n.n)} ${esc(n.c)}</div>`; }
  return s;
}

// ------------------------------------------------------------------ componenti
const tiles = w => `<div class="tiles" aria-label="Parola cifrata ${w}">${[...w].map(c => `<span>${c}</span>`).join('')}</div>`;
const bulbs = bits => `<div class="bulbs" role="img" aria-label="Quattro lampadine">${[...bits].map(b => `<span class="bulb ${b === '1' ? 'on' : ''}"></span>`).join('')}</div>`;

function answerHTML(sid, label, mode = 'text') {
  const k = sid.replace('.', '-');
  return `<form class="answer" data-ans="${sid}" autocomplete="off">
    <div class="grow"><label class="f" for="in-${k}">${label}</label><input id="in-${k}" class="in ${mode === 'numeric' ? 'mono' : ''}" inputmode="${mode}" spellcheck="false" required placeholder="${mode === 'numeric' ? 'scrivi il numero' : 'scrivi la parola'}"></div>
    <button class="btn" data-lockable>Verifica</button></form><div class="msg" id="msg-${k}"></div>`;
}

function wheelHTML(sid, cipher, shift) {
  const hint = shift != null ? `Spostamento da usare: <b>${shift}</b> posti` : 'Trova tu lo spostamento giusto.';
  return `<div class="cap" style="margin-top:6px">Parola cifrata</div>${tiles(cipher)}<div class="wheel-host" data-wheel="${sid}" data-cipher="${cipher}" data-hint="${esc(hint)}"></div>`;
}

function switchesHTML(sid) {
  const v = ui.sw[sid] || '0000';
  return `<div class="switches" role="group" aria-label="Interruttori">${[8, 4, 2, 1].map((w, i) => `<button type="button" class="sw" data-sw="${i}" aria-pressed="${v[i] === '1'}" aria-label="Interruttore ${i + 1}"><span class="k"></span><span class="v">${v[i]}</span></button>`).join('')}</div>
    <div class="combo" id="combo">Combinazione impostata: <b>${v}</b></div>`;
}

// ---- Pixel a blocchi
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const BLK = { fw: ['⬆', 'Avanti'], tl: ['↶', 'Gira a sinistra'], tr: ['↷', 'Gira a destra'], pk: ['✋', 'Raccogli'], rp: ['🔁', 'Ripeti'] };
const BOT_SVG = `<svg class="bot" viewBox="0 0 44 44" aria-hidden="true"><rect x="5" y="7" width="30" height="30" rx="8" fill="#37d5ff" stroke="#0b1a17" stroke-width="3"/><rect x="12" y="15" width="6" height="9" rx="2" fill="#0b1a17"/><rect x="22" y="15" width="6" height="9" rx="2" fill="#0b1a17"/><path d="M36 15l7 7-7 7z" fill="#ffe14d" stroke="#0b1a17" stroke-width="2"/></svg>`;
const progOf = sid => (ui.prog[sid] ||= { list: [], target: 'main', seq: 1 });
const countBlocks = l => l.reduce((s, b) => s + 1 + (b.t === 'rp' ? countBlocks(b.body) : 0), 0);

function robotHTML(sid, map) {
  const mid = 'msg-' + sid.replace('.', '-');
  const C = map[0].length;
  let cells = '';
  map.forEach((row, r) => [...row].forEach((ch, c) => { cells += `<div class="cell ${r === 0 && c === 0 ? 'start' : ''}" data-rc="${r}-${c}">${ch === '.' ? '' : ch}</div>`; }));
  return `<div class="pixel" id="pixel">
    <div><div class="grid" id="pgrid" style="grid-template-columns:repeat(${C},58px);position:relative">${cells}${BOT_SVG}</div>
      <div class="bag" id="bag">🎒 Zaino di Pixel: </div></div>
    <div>
      <div class="muted" style="font-weight:700">Blocchi (clicca per aggiungerli)</div>
      <div class="palette">${Object.entries(BLK).map(([k, [ic, n]]) => `<button type="button" class="blk ${k}" data-add="${k}">${ic} ${n}</button>`).join('')}</div>
      <div class="prog"><h4>Programma di Pixel</h4><div id="plist"></div>
        <div class="row" style="margin-top:6px;font-size:14px"><span class="muted" id="ptarget"></span><button type="button" class="btn ghost sm hide" id="pmain">⤴ Torna al programma principale</button></div></div>
      <div class="answer" style="align-items:center">
        <button type="button" class="btn green" id="prun">▶ Esegui</button>
        <button type="button" class="btn ghost sm" id="preset">⟲ Riporta Pixel all'inizio</button>
        <button type="button" class="btn ghost sm" id="pclear">🗑 Svuota</button>
        <span class="counter grow" id="pcount" style="text-align:right"></span></div>
      <div class="msg" id="${mid}">Costruisci il programma e premi Esegui.</div>
    </div></div>`;
}

function clickGameHTML(field) {
  let cells = '';
  field.forEach((row, r) => [...row].forEach((ch, c) => {
    cells += ch === '.' ? `<div class="cell ${r + c === 0 ? 'start' : ''}">${r + c === 0 ? BOT_SVG.replace('class="bot"', 'class="bot" style="position:static"') : ''}</div>`
      : `<button type="button" class="cell click" data-ck="${r}-${c}" aria-label="Lettera ${ch}">${ch}</button>`;
  }));
  return `<p>Pixel ha sparso sul campo le lettere della parola che hai appena decifrato. Clicca le lettere <b>una dopo l'altra, nell'ordine della parola</b>: Pixel le mette nello zaino. Una lettera sbagliata e il campo si azzera.</p>
    <div class="row" style="align-items:flex-start;gap:24px">
      <div class="grid" style="grid-template-columns:repeat(5,58px)">${cells}</div>
      <div><div class="bag" id="cbag">🎒 Zaino di Pixel: </div>
      <button type="button" class="btn ghost sm" id="creset" style="margin-top:10px">⟲ Azzera il campo</button>
      <div class="msg" id="msg-fin-3"></div>
      <div id="cword" class="hide"><label class="f" for="cwin">Scrivi la parola che hai decifrato nella Prova 2</label><input class="in mono" id="cwin"></div></div>
    </div>`;
}

// ------------------------------------------------------------------ eventi
function bind(sc, r) {
  $$('[data-leave]').forEach(b => b.onclick = leave);
  if (sc === 'names') bindNames();
  if (sc === 'intro') $('#enter').onclick = () => { ui.intro = true; saveUi(); sfx.whoosh(); render(true); };
  if (sc === 'gate') bindGate(r);
  if (sc === 'room') bindRoom(r);
}

function bindNames() {
  let t;
  $$('[data-nm]').forEach(inp => inp.oninput = () => {
    const b = inp.dataset.nm, k = inp.dataset.k;
    S.team.names[b] = { ...S.team.names[b], [k]: inp.value };
    S.drafts[b] = { ...S.team.names[b] };
    clearTimeout(t); t = setTimeout(() => act({ a: 'names', names: { ...S.drafts }, ...(S.draftName != null ? { teamName: S.draftName } : {}) }), 350);
  });
  const tn = $('#tname');
  tn.oninput = () => {
    S.team.name = tn.value; S.draftName = tn.value;
    clearTimeout(t); t = setTimeout(() => act({ a: 'names', names: { ...S.drafts }, teamName: S.draftName }), 350);
  };
  $$('[data-size]').forEach(b => b.onclick = () => {
    const n = Number(b.dataset.size);
    if (n === S.team.size) return;
    if (n === 3 && S.badge === 4) { if (!confirm('Tu hai il badge Ribelle: se la squadra gioca in 3 resti in panchina. Continuare?')) return; }
    act({ a: 'size', n });
  });
  const rb = $('#ready');
  if (rb) rb.onclick = () => {
    const on = !(S.team.ready || {})[S.badge];
    if (on) {
      const tname = (S.draftName ?? (S.team.nameSet ? S.team.name : '')).trim();
      if (tname.length < 2) { $('#nmsg').textContent = 'Prima scrivete il nome della squadra.'; tn.focus(); sfx.err(); return; }
      if (!(S.team.names[S.badge].n || '').trim()) { $('#nmsg').textContent = 'Scrivi il tuo nome sul tuo badge.'; $(`#nm-${S.badge}-n`)?.focus(); sfx.err(); return; }
    }
    $('#nmsg').textContent = '';
    // prima partono i nomi ancora in sospeso, poi il «pronto»
    clearTimeout(t);
    if (Object.keys(S.drafts).length || S.draftName != null) act({ a: 'names', names: { ...S.drafts }, ...(S.draftName != null ? { teamName: S.draftName } : {}) });
    act({ a: 'ready', on });
    if (on) sfx.ok();
  };
  // Registra: controlla lo stato condiviso (nomi dei compagni compresi) e manda solo
  // quello che è stato scritto su questo PC, così non copre chi sta ancora scrivendo
  if ($('#regnames')) $('#regnames').onclick = () => {
    const tname = (S.draftName ?? (S.team.nameSet ? S.team.name : '')).trim();
    if (tname.length < 2) { $('#nmsg').textContent = 'Scrivete il nome della squadra.'; tn.focus(); return; }
    for (let b = 1; b <= S.team.size; b++) {
      if (!(S.team.names[b].n || '').trim()) { $('#nmsg').textContent = `Manca il nome sul badge ${DATA.roles[b - 1].name}.`; $(`#nm-${b}-n`).focus(); return; }
    }
    clearTimeout(t);
    act({ a: 'names', names: { ...S.drafts }, ...(S.draftName != null ? { teamName: S.draftName } : {}), done: true });
  };
}

// ---- blocco dopo errori
function locked() { return ui.lock.until > Date.now(); }
function wrong(sid) {
  ui.lock.n = (ui.lock.n || 0) + 1;
  if (ui.lock.n >= 3) ui.lock.until = Date.now() + Math.min(40, 10 * (ui.lock.n - 2)) * 1000;
  saveUi();
  if (ui.lock.n >= 3) sfx.lock(); else sfx.err();
  if (S.mode === 'online') act({ a: 'err', s: sid });
  paintLock();
}
function right() { ui.lock.n = 0; ui.lock.until = 0; saveUi(); sfx.ok(); }
let lockTimer;
let wasLocked = false;
function paintLock() {
  const on = locked();
  if (wasLocked && !on) { sfx.unlock(); presence(); }
  wasLocked = on;
  $$('[data-lockable]').forEach(b => b.disabled = on);
  let el = $('#lockmsg');
  if (on) {
    if (!el) { el = document.createElement('div'); el.id = 'lockmsg'; el.className = 'toast lock'; document.body.appendChild(el); }
    el.textContent = `⏳ Troppi errori di fila: il sistema è bloccato per ${Math.ceil((ui.lock.until - Date.now()) / 1000)} s`;
    clearTimeout(lockTimer); lockTimer = setTimeout(paintLock, 500);
  } else if (el) el.remove();
}

function say(id, text, ok) {
  const m = $('#' + id); if (!m) return;
  m.textContent = text; m.className = 'msg ' + (ok ? 'ok' : 'no');
  if (!ok) { m.classList.remove('shake'); void m.offsetWidth; m.classList.add('shake'); }
}

function bindGate(r) {
  if (!$('#gatef')) return;
  $('#gatef').onsubmit = async e => {
    e.preventDefault();
    if (locked()) return;
    const v = normNum($('#gatein').value);
    const ok = (await H(`gate:${r}:${v}`)) === DATA.gates[r] || (await H('pin:' + v)) === DATA.pin;
    if (ok) { right(); act({ a: 'gate', r }); }
    else { say('gmsg', 'Parola d\'ordine sbagliata. Ricontrollate l\'esercizio.', false); wrong('gate.' + r); }
  };
  setTimeout(() => $('#gatein')?.focus(), 50);
}

function bindRoom(r) {
  const id = ROOM_IDS[r], d = route()[id], code = S.team.route, b = S.badge;
  const key = (sid, v) => H(`${code}:${b}:${sid}:${v}`);
  const expect = { 'ses.1': d.h1, 'ses.2': d.h2, 'tps.2': d.h2, 'fin.1': d.h1, 'fin.2': d.h2 };

  $$('[data-wheel]').forEach(host => {
    const sid = host.dataset.wheel;
    mountWheel(host, { cipher: host.dataset.cipher, k: ui.wheel[sid] || 0, preview: false, hits: false, hint: host.dataset.hint, onChange: k => { ui.wheel[sid] = k; saveUi(); sfx.tick(); } });
  });

  $$('form[data-ans]').forEach(f => f.onsubmit = async e => {
    e.preventDefault();
    if (locked()) return;
    const sid = f.dataset.ans, raw = f.querySelector('input').value;
    const v = /^(tps|fin\.1)/.test(sid) ? normNum(raw) : norm(raw);
    const mid = 'msg-' + sid.replace('.', '-');
    if ((await key(sid, v)) === expect[sid]) {
      right(); ui.ans[sid] = v;
      if (sid === 'fin.2') ui.word = v;
      saveUi();
      const sealStage = { 'ses.2': 1, 'tps.2': 1 }[sid];
      act({ a: 'solve', s: sid, ...(sealStage ? { seal: v } : {}) });
    } else {
      say(mid, sid === 'tps.2' ? 'Il terminale risponde: risultato non valido.' : 'Non è la risposta giusta: ricontrolla la ruota.', false);
      wrong(sid);
    }
  });

  // interruttori
  const sws = $$('[data-sw]');
  if (sws.length) {
    sws.forEach(s => s.onclick = () => {
      const v = [...(ui.sw['tps.1'] || '0000')]; const i = Number(s.dataset.sw);
      v[i] = v[i] === '1' ? '0' : '1'; ui.sw['tps.1'] = v.join(''); saveUi(); sfx.click();
      s.setAttribute('aria-pressed', v[i] === '1'); s.querySelector('.v').textContent = v[i];
      $('#combo').innerHTML = `Combinazione impostata: <b>${v.join('')}</b>`;
    });
    $('#swtry').onclick = () => {
      if (locked()) return;
      const v = parseInt(ui.sw['tps.1'] || '0000', 2);
      if (v === d.n) { right(); ui.ans['tps.1'] = ui.sw['tps.1']; saveUi(); act({ a: 'solve', s: 'tps.1' }); }
      else { say('msg-tps-1', 'Il display non si sblocca: questa combinazione non rappresenta il numero.', false); wrong('tps.1'); }
    };
  }

  if ($('#pixel')) id === 'fin' ? bindRobot('fin.3', { map: d.field, limit: d.limit, h: d.h3 }, key) : bindRobot('inf.1', d, key);
  bindDoor(r);
}

function bindDoor(r) {
  const f = $('#doorf'); if (!f) return;
  const id = ROOM_IDS[r], code = S.team.route;
  const sealSid = { ses: 'ses.2', tps: 'tps.2', inf: 'inf.1', fin: 'fin.2' }[id];
  f.onsubmit = async e => {
    e.preventDefault();
    if (locked()) return;
    for (let b = 1; b <= S.team.size; b++) {
      const raw = $(`#ds-${b}`).value, v = id === 'tps' ? normNum(raw) : norm(raw);
      const rd = DATA.routes[code][b - 1][id];
      const exp = id === 'inf' ? rd.h : rd.h2;
      if ((await H(`${code}:${b}:${sealSid}:${v}`)) !== exp) {
        say('dmsg', `Il sigillo di ${esc(S.team.names[b]?.n || DATA.roles[b - 1].name)} non è corretto: chiedeteglielo di nuovo.`, false); wrong('door.' + r); return;
      }
    }
    right(); act({ a: 'door', r, manual: true });
  };
}

function bindRobot(sid, d, key) {
  const mid = 'msg-' + sid.replace('.', '-');
  const P = progOf(sid);
  const map = d.map, R = map.length, C = map[0].length;
  const bot = $('#pgrid .bot');
  let st, running = false;
  const reset = () => {
    st = { r: 0, c: 0, d: 0, bag: [], got: new Set() };
    $$('#pgrid .cell').forEach(c => c.classList.remove('got', 'wall'));
    place(); paintBag();
  };
  const place = () => { bot.style.transform = `translate(${6 + st.c * 61 + 7}px,${6 + st.r * 61 + 7}px) rotate(${st.d * 90}deg)`; bot.style.left = '0'; bot.style.top = '0'; };
  const paintBag = () => { $('#bag').innerHTML = '🎒 Zaino di Pixel: ' + st.bag.map(x => `<span>${x}</span>`).join(''); };
  const find = (list, idv, parent = null) => { for (const b of list) { if (b.id === idv) return { b, list, parent }; if (b.t === 'rp') { const x = find(b.body, idv, b); if (x) return x; } } return null; };
  const targetList = () => { if (P.target === 'main') return P.list; const x = find(P.list, P.target); return x ? x.b.body : (P.target = 'main', P.list); };

  const itemHTML = b => b.t === 'rp'
    ? `<li data-id="${b.id}"><div class="rpbox"><div class="head" data-tg="${b.id}">🔁 Ripeti
        <button type="button" class="s" data-dec="${b.id}" aria-label="meno">−</button><span class="n">${b.n}</span><button type="button" class="s" data-inc="${b.id}" aria-label="più">+</button> volte
        <span class="grow"></span><button type="button" class="x" data-del="${b.id}" aria-label="Elimina">✕</button></div>
        <ul class="plist ${P.target === b.id ? 'target' : ''}">${b.body.length ? b.body.map(itemHTML).join('') : '<li class="empty">vuoto: i nuovi blocchi vanno qui dentro</li>'}</ul></div></li>`
    : `<li data-id="${b.id}"><div class="blk ${b.t}"><span>${BLK[b.t][0]} ${BLK[b.t][1]}</span><button type="button" class="x" data-del="${b.id}" aria-label="Elimina">✕</button></div></li>`;

  const paint = () => {
    $('#plist').innerHTML = `<ul class="plist ${P.target === 'main' ? 'target' : ''}" data-tg="main">${P.list.length ? P.list.map(itemHTML).join('') : '<li class="empty">Clicca i blocchi qui sopra per aggiungerli al programma</li>'}</ul>`;
    const n = countBlocks(P.list);
    const cnt = $('#pcount'); cnt.textContent = `Blocchi usati: ${n} / ${d.limit}`; cnt.classList.toggle('over', n >= d.limit);
    const inRp = P.target !== 'main';
    $('#ptarget').innerHTML = `I nuovi blocchi vanno dentro: <b>${inRp ? 'il Ripeti evidenziato' : 'il programma'}</b>`;
    $('#pmain').classList.toggle('hide', !inRp);
    saveUi();
  };

  $$('[data-add]').forEach(btn => btn.onclick = () => {
    if (running) return;
    if (countBlocks(P.list) >= d.limit) { say(mid, `Hai già usato tutti i ${d.limit} blocchi: prova con un Ripeti o togli qualcosa.`, false); return; }
    const t = btn.dataset.add, b = { id: P.seq++, t };
    if (t === 'rp') { b.n = 2; b.body = []; }
    sfx.click();
    targetList().push(b);
    if (t === 'rp') P.target = b.id;
    paint();
  });
  $('#plist').onclick = e => {
    if (running) return;
    const del = e.target.closest('[data-del]'), inc = e.target.closest('[data-inc]'), dec = e.target.closest('[data-dec]'), tg = e.target.closest('[data-tg]');
    if (del) { const x = find(P.list, Number(del.dataset.del)); if (x) { x.list.splice(x.list.indexOf(x.b), 1); if (P.target === x.b.id || (x.b.t === 'rp' && !find(P.list, P.target))) P.target = 'main'; } }
    else if (inc || dec) { const x = find(P.list, Number((inc || dec).dataset.inc || (inc || dec).dataset.dec)); if (x) x.b.n = Math.max(2, Math.min(9, x.b.n + (inc ? 1 : -1))); }
    else if (tg) P.target = tg.dataset.tg === 'main' ? 'main' : Number(tg.dataset.tg);
    else return;
    paint();
  };
  $('#pmain').onclick = () => { P.target = 'main'; paint(); };
  $('#pclear').onclick = () => { if (running) return; P.list = []; P.target = 'main'; paint(); reset(); say(mid, 'Programma svuotato.', true); };
  $('#preset').onclick = () => { if (!running) { reset(); say(mid, 'Pixel è tornato all\'inizio.', true); } };

  function* steps(list) { for (const b of list) { if (b.t === 'rp') { for (let i = 0; i < b.n; i++) yield* steps(b.body); } else yield b; } }
  $('#prun').onclick = async () => {
    if (running) return;
    if (!P.list.length) { say(mid, 'Il programma è vuoto.', false); return; }
    running = true; reset();
    $$('#pixel button').forEach(x => x.disabled = true);
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    let fail = '';
    for (const b of steps(P.list)) {
      $$('#plist li.run').forEach(x => x.classList.remove('run'));
      $(`#plist li[data-id="${b.id}"]`)?.classList.add('run');
      if (b.t === 'fw') {
        const nr = st.r + DIRS[st.d][0], nc = st.c + DIRS[st.d][1];
        if (nr < 0 || nr >= R || nc < 0 || nc >= C) { $(`[data-rc="${st.r}-${st.c}"]`)?.classList.add('wall'); fail = 'Bonk! Pixel ha sbattuto contro il muro.'; sfx.bonk(); break; }
        st.r = nr; st.c = nc; sfx.step();
      } else if (b.t === 'tl') st.d = (st.d + 3) % 4;
      else if (b.t === 'tr') st.d = (st.d + 1) % 4;
      else if (b.t === 'pk') {
        const ch = map[st.r][st.c], k = `${st.r}-${st.c}`;
        if (ch === '.' || st.got.has(k)) { fail = 'Pixel ha provato a raccogliere, ma qui non c\'è nessuna lettera.'; sfx.err(); break; }
        st.got.add(k); st.bag.push(ch); sfx.pick(); $(`[data-rc="${k}"]`).classList.add('got'); paintBag();
      }
      place();
      await sleep(380);
    }
    $$('#plist li.run').forEach(x => x.classList.remove('run'));
    running = false;
    $$('#pixel button').forEach(x => x.disabled = false);
    if (fail) { say(mid, fail + ' Riportalo all\'inizio e correggi il programma.', false); return; }
    const word = st.bag.join('');
    if (!word) { say(mid, 'Pixel non ha raccolto nessuna lettera.', false); return; }
    if ((await key(sid, word)) === d.h) {
      sfx.ok();
      say(mid, `Pixel ha raccolto «${word}»: è il tuo sigillo!`, true);
      ui.ans[sid] = word; saveUi();
      setTimeout(() => act({ a: 'solve', s: sid, seal: word }), 900);
    } else sfx.err(), say(mid, `Pixel ha raccolto «${word}»: non è la parola giusta. Segui il percorso lettera per lettera.`, false);
  };
  reset(); paint();
}

function bindClick(d) {
  let word = ui.word || ui.ans['fin.2'];
  const field = d.field;
  let k = 0;
  const bag = () => { $('#cbag').innerHTML = '🎒 Zaino di Pixel: ' + [...(word || '')].slice(0, k).map(x => `<span>${x}</span>`).join(''); };
  const resetF = () => { k = 0; $$('[data-ck]').forEach(c => { c.classList.remove('got'); c.disabled = false; }); bag(); };
  if (!word) {
    $('#cword').classList.remove('hide');
    $('#cwin').onchange = async () => {
      const v = norm($('#cwin').value);
      if ((await H(`${S.team.route}:${S.badge}:fin.2:${v}`)) === d.h2) { word = ui.word = v; saveUi(); $('#cword').classList.add('hide'); bag(); }
      else say('msg-fin-3', 'Non è la parola della Prova 2.', false);
    };
  }
  $$('[data-ck]').forEach(btn => btn.onclick = () => {
    if (!word) { say('msg-fin-3', 'Prima scrivi la parola che hai decifrato.', false); return; }
    const [r, c] = btn.dataset.ck.split('-').map(Number);
    if (field[r][c] === word[k]) {
      btn.classList.add('got'); btn.disabled = true; k++; bag(); sfx.pick();
      if (k === word.length) {
        say('msg-fin-3', `Pixel ha nello zaino «${word}»: il tuo pezzo della frase!`, true);
        ui.ans['fin.3'] = word; saveUi();
        setTimeout(() => act({ a: 'solve', s: 'fin.3', seal: word }), 900);
      } else say('msg-fin-3', '', true);
    } else { sfx.err(); say('msg-fin-3', `Ops: dopo ${k ? '«' + word.slice(0, k) + '»' : 'l\'inizio'} non viene la ${field[r][c]}. Il campo si azzera.`, false); resetF(); }
  });
  $('#creset').onclick = resetF;
  bag();
}

// ------------------------------------------------------------------ pannello guida (5 clic sul logo)
function guidePanel() {
  const ov = document.createElement('div'); ov.className = 'ov';
  ov.innerHTML = `<section class="paper" role="dialog" aria-label="Pannello guida"><h2>Area riservata alle guide</h2>
    <p>Digitate il PIN delle guide. Non leggetelo ad alta voce.</p>
    <form id="pinf" class="answer"><div class="grow"><label class="f" for="gpin">PIN guida</label><input type="password" id="gpin" class="in mono" autocomplete="off"></div><button class="btn">Entra</button></form>
    <div class="msg" id="pmsg"></div><button class="btn ghost sm" id="gclose" style="margin-top:8px">Chiudi</button></section>`;
  document.body.appendChild(ov);
  const close = () => ov.remove();
  $('#gclose', ov).onclick = close;
  ov.onclick = e => { if (e.target === ov) close(); };
  $('#gpin', ov).focus();
  $('#pinf', ov).onsubmit = async e => {
    e.preventDefault();
    const pin = norm($('#gpin', ov).value);
    if ((await H('pin:' + pin)) !== DATA.pin) { say('pmsg', 'PIN errato.', false); return; }
    sessionStorage.setItem('cr.pin', pin);
    const t = S.team, r = currentRoom(t), id = ROOM_IDS[r];
    const next = r < 4 ? STAGES[id].find(s => !me().done[s]) : null;
    const opts = [];
    for (let i = 0; i < 4; i++) opts.push([`${i}:gate`, `Cancello · ${ROOM_NAMES[i]}`], [`${i}:room`, `Aula · ${ROOM_NAMES[i]}`]);
    opts.push(['4:room', 'Finale']);
    $('section', ov).innerHTML = `<h2>Pannello guida</h2>
      <p>Squadra <b>${esc(t.name)}</b>${S.mode === 'online' ? ` · codice <b>${t.code}</b>` : ' · modalità locale'} · percorso <b>${t.route}</b> · ${t.size} giocatori<br>Badge: ${role().emoji} ${role().name} · fase: ${r >= 4 ? 'Finale' : ROOM_NAMES[r]}</p>
      <label class="f" for="gjump">Porta la squadra a</label>
      <div class="row"><select id="gjump" class="in grow">${opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select><button class="btn sm" id="gjgo">Vai</button></div>
      ${next ? `<p style="margin-top:14px"><button class="btn ghost sm" id="gunl">Segna come risolta: ${next} (solo questo badge)</button></p>` : ''}
      <div class="row" style="margin-top:14px">
        <button class="btn ghost sm" id="gleave">Cambia badge / squadra</button>
        ${S.mode === 'local' ? '<button class="btn red sm" id="gwipe">Nuova squadra (cancella tutto)</button>' : '<a class="btn ghost sm" href="/admin.html" target="_blank">Pannello admin ↗</a>'}
        <button class="btn sm" id="gclose2">Chiudi</button></div><div class="msg" id="pmsg2"></div>`;
    const adminAct = async a => {
      if (S.mode === 'local') { apply(S.team, a, { now: Date.now(), admin: true }); store.set('cr.local.team', S.team); render(true); return true; }
      const res = await api('/admin', { method: 'POST', pin, body: { op: 'act', code: t.code, act: a } });
      if (!res.ok) say('pmsg2', res.error || 'Errore', false);
      return res.ok;
    };
    $('#gjgo', ov).onclick = async () => { const [rr, step] = $('#gjump', ov).value.split(':'); if (await adminAct({ a: 'jump', r: Number(rr), step })) close(); };
    if (next) $('#gunl', ov).onclick = async () => { if (await adminAct({ a: 'unlock', b: S.badge, s: next })) close(); };
    $('#gleave', ov).onclick = () => { close(); leave(); };
    $('#gclose2', ov).onclick = close;
    const w = $('#gwipe', ov);
    if (w) w.onclick = () => { if (confirm('Cancellare tutti i progressi di questo PC?')) { store.del('cr.local.team'); store.del(`cr.ui.LOCALE.${S.badge}`); close(); leave(); } };
  };
}
