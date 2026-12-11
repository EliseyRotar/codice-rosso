// Utility condivise dalle pagine.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];

export const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const normNum = s => { const n = norm(s); return /^\d+$/.test(n) ? String(parseInt(n, 10)) : n; };

export async function H(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cr26:' + s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
}

export const store = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

let toastT;
export function toast(msg, ms = 2600) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.remove('hide');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hide'), ms);
}

export const fmtTime = ms => {
  if (ms == null || ms < 0) return '—';
  const s = Math.floor(ms / 1000), m = Math.floor(s / 60);
  return `${m}′ ${String(s % 60).padStart(2, '0')}″`;
};

export function confetti(n = 120) {
  const box = document.createElement('div'); box.className = 'confetti';
  const cols = ['#ffe14d', '#ff3d57', '#51cf66', '#4dabf7', '#f0b429', '#ff6b6b', '#e5dbff'];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + 'vw';
    p.style.background = cols[i % cols.length];
    p.style.animationDuration = 2.5 + Math.random() * 2.5 + 's';
    p.style.animationDelay = Math.random() * 1.2 + 's';
    p.style.transform = `rotate(${Math.random() * 360}deg)`;
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 6500);
}

// Connessione WebSocket con riconnessione automatica.
export class Live {
  constructor(url, onMsg, onStatus) {
    this.url = url; this.onMsg = onMsg; this.onStatus = onStatus || (() => {});
    this.wait = 800; this.closed = false; this.rid = 0; this.pending = new Map();
    this.open();
  }
  open() {
    if (this.closed) return;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    let ws;
    try { ws = new WebSocket(proto + '//' + location.host + this.url); } catch { return this.retry(); }
    this.ws = ws;
    // un tentativo che resta appeso (proxy o rete morta) si abbandona dopo 8 s
    clearTimeout(this.ct);
    this.ct = setTimeout(() => { if (ws.readyState === 0) this.drop(ws); }, 8000);
    ws.onopen = () => {
      clearTimeout(this.ct); this.wait = 800; this.seen = Date.now(); this.onStatus('on'); clearInterval(this.ping);
      // ping ogni 20 s; se per 50 s non arriva niente la connessione è morta anche se il browser non se ne accorge
      this.ping = setInterval(() => { if (Date.now() - this.seen > 50000) return this.drop(ws); try { ws.send('ping'); } catch {} }, 20000);
    };
    ws.onmessage = e => {
      this.seen = Date.now();
      if (e.data === 'pong') return;
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.type === 'res' && this.pending.has(m.rid)) { this.pending.get(m.rid)(m); this.pending.delete(m.rid); return; }
      this.onMsg(m);
    };
    ws.onclose = () => { if (this.ws !== ws) return; clearInterval(this.ping); clearTimeout(this.ct); this.onStatus('off'); this.retry(); };
    ws.onerror = () => { try { ws.close(); } catch {} };
  }
  // chiude un socket senza aspettare il browser e riprova
  drop(ws) {
    if (this.ws !== ws) return;
    ws.onclose = ws.onerror = ws.onmessage = ws.onopen = null;
    try { ws.close(); } catch {}
    this.ws = null; clearInterval(this.ping); clearTimeout(this.ct);
    this.onStatus('off'); this.retry();
  }
  retry() { if (this.closed) return; clearTimeout(this.t); this.t = setTimeout(() => this.open(), this.wait); this.wait = Math.min(this.wait * 1.6, 6000); }
  get ready() { return this.ws && this.ws.readyState === 1; }
  send(obj) {
    if (!this.ready) return Promise.resolve(null);
    const rid = ++this.rid;
    this.ws.send(JSON.stringify({ ...obj, rid }));
    const ws = this.ws;
    // nessuna conferma in 8 s: la connessione è mezza morta (Wi-Fi che cambia antenna): la rifaccio
    return new Promise(res => { this.pending.set(rid, res); setTimeout(() => { if (this.pending.has(rid)) { this.pending.delete(rid); res(null); this.drop(ws); } }, 8000); });
  }
  close() { this.closed = true; clearInterval(this.ping); clearTimeout(this.t); clearTimeout(this.ct); try { this.ws.close(); } catch {} }
}

export async function api(path, { method = 'GET', body, pin } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (pin) headers['x-pin'] = pin;
  try {
    const r = await fetch('/api' + path, { method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    return { status: r.status, ...j };
  } catch { return { status: 0, ok: false, error: 'Rete non raggiungibile' }; }
}

// id della scheda: serve al server per capire se lo stesso badge è aperto su un altro PC
// Una per scheda: due schede dello stesso browser contano come due PC.
export function clientId() {
  let id = tab.get('cr.cid');
  if (!id) { id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); tab.set('cr.cid', id); }
  return id;
}
// id del browser (uguale in tutte le schede): una scheda chiusa e riaperta sullo stesso PC
// non deve far comparire «badge già in uso» mentre il server chiude ancora la connessione vecchia
export function deviceId() {
  let id = null;
  try { id = localStorage.getItem('cr.dev'); if (!id) { id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); localStorage.setItem('cr.dev', id); } } catch {}
  return id || '';
}

// Memoria della singola scheda (sopravvive al ricaricamento, non è condivisa con le altre schede)
export const tab = {
  get(k, d = null) { try { const v = sessionStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { sessionStorage.removeItem(k); } catch {} },
};

// Pallino di connessione fisso in alto a destra, su tutte le pagine.
// state: 'on' | 'off' | 'local' | 'wait' ; pending: azioni in attesa di invio
export function connPill(state, pending = 0) {
  let el = document.getElementById('conn');
  if (!el) { el = document.createElement('div'); el.id = 'conn'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  const L = { on: 'online', off: 'riconnessione…', local: 'modalità locale', wait: 'avvio del server…' };
  el.className = 'conn ' + state;
  el.innerHTML = `<span class="dot ${state === 'on' ? 'on' : state === 'local' ? 'local' : 'off'}"></span>${L[state] || state}${pending ? ` · ${pending} in attesa` : ''}`;
  let b = document.getElementById('connbanner');
  if (state === 'off') {
    // le brevi riconnessioni (qualche secondo) non mostrano la striscia rossa
    if (!b && !offSince) { offSince = Date.now(); clearTimeout(offT); offT = setTimeout(() => connPill(lastState, lastPending), 3200); }
    lastState = state; lastPending = pending;
    if (!b && Date.now() - offSince < 3000) return;
    if (!b) { b = document.createElement('div'); b.id = 'connbanner'; b.className = 'connbanner'; document.body.appendChild(b); }
    b.innerHTML = `⚠️ <b>Connessione persa.</b> Riconnessione in corso… ${pending ? `Le tue <b>${pending}</b> risposte sono salvate su questo PC e partono appena torna la rete.` : 'Puoi continuare a giocare: quello che fai viene salvato e inviato appena torna la rete.'}`;
  } else { offSince = 0; lastState = state; clearTimeout(offT); if (b) b.remove(); }
}
let offSince = 0, offT, lastState = 'on', lastPending = 0;

// Timer globale della regia: millisecondi rimasti (null se non c'è)
export function timerLeft(ev, serverNow) {
  if (!ev || !ev.timerEnd) return null;
  return ev.timerEnd - (ev.paused && ev.pausedAt ? ev.pausedAt : serverNow);
}
export const fmtClock = ms => {
  const neg = ms < 0, s = Math.ceil(Math.abs(ms) / 1000);
  return (neg ? '−' : '') + `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// Overlay a schermo intero: porta che si spalanca
export function doorFx(title, sub = '') {
  const o = document.createElement('div');
  o.className = 'doorfx';
  o.innerHTML = `<div class="light"></div><div class="leaf l"><i></i></div><div class="leaf r"><i></i></div>
    <div class="txt"><div class="big">🚪 ${esc(title)}</div>${sub ? `<div class="small">${esc(sub)}</div>` : ''}</div>`;
  document.body.appendChild(o);
  requestAnimationFrame(() => requestAnimationFrame(() => o.classList.add('open')));
  setTimeout(() => o.classList.add('bye'), 2600);
  setTimeout(() => o.remove(), 3300);
}

// Messaggio delle guide (resta finché non si chiude)
// Non ruba la tastiera: chi stava scrivendo continua a scrivere senza perdere lettere
// (e lo spazio non chiude il messaggio senza leggerlo). Invio o Esc lo chiudono.
export function msgFx(text, who = 'Messaggio dalle guide') {
  document.querySelector('.msgfx:not(.dupfx)')?.close?.();
  const prev = document.activeElement;
  const typing = prev && prev.matches && prev.matches('input, textarea, select');
  const o = document.createElement('div');
  o.className = 'msgfx';
  o.innerHTML = `<div class="card" role="alertdialog" aria-label="${esc(who)}"><div class="lbl">📣 ${esc(who)}</div><div class="text">${esc(text)}</div><button class="btn">Ok, ricevuto</button></div>`;
  document.body.appendChild(o);
  const keys = e => {
    if (!o.isConnected) return;
    // le altre lettere vanno dove si stava scrivendo: niente si perde
    if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); o.close(); }
  };
  o.close = () => { removeEventListener('keydown', keys, true); o.remove(); if (typing && prev.isConnected) prev.focus(); };
  addEventListener('keydown', keys, true);
  o.querySelector('button').onclick = () => o.close();
  if (!typing) setTimeout(() => o.querySelector('button')?.focus(), 50);
}

// Pausa per tutti
export function pauseFx(on, text = 'Gioco in pausa: ascoltate le guide') {
  let o = document.querySelector('.pausefx');
  if (!on) { o?.remove(); return; }
  if (o) return;
  o = document.createElement('div');
  o.className = 'pausefx';
  o.innerHTML = `<div><div class="ic">⏸</div><div class="t">${esc(text)}</div><div class="s">Il gioco riprende da solo quando le guide tolgono la pausa.</div></div>`;
  document.body.appendChild(o);
}
