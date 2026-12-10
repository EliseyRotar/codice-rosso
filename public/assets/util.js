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
    ws.onopen = () => { this.wait = 800; this.onStatus('on'); clearInterval(this.ping); this.ping = setInterval(() => { try { ws.send('ping'); } catch {} }, 25000); };
    ws.onmessage = e => {
      if (e.data === 'pong') return;
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.type === 'res' && this.pending.has(m.rid)) { this.pending.get(m.rid)(m); this.pending.delete(m.rid); return; }
      this.onMsg(m);
    };
    ws.onclose = () => { clearInterval(this.ping); this.onStatus('off'); this.retry(); };
    ws.onerror = () => { try { ws.close(); } catch {} };
  }
  retry() { if (this.closed) return; clearTimeout(this.t); this.t = setTimeout(() => this.open(), this.wait); this.wait = Math.min(this.wait * 1.6, 6000); }
  get ready() { return this.ws && this.ws.readyState === 1; }
  send(obj) {
    if (!this.ready) return Promise.resolve(null);
    const rid = ++this.rid;
    this.ws.send(JSON.stringify({ ...obj, rid }));
    return new Promise(res => { this.pending.set(rid, res); setTimeout(() => { if (this.pending.has(rid)) { this.pending.delete(rid); res(null); } }, 8000); });
  }
  close() { this.closed = true; clearInterval(this.ping); clearTimeout(this.t); try { this.ws.close(); } catch {} }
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
