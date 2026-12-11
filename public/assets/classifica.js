// Classifica live per il proiettore: punti, barre animate, timer globale, festa all'arrivo.
import { esc, $, $$, fmtTime, Live, api, connPill, timerLeft, fmtClock, confetti, pauseFx } from './util.js';
import { sfx, muteButton } from './sound.js';

let board = [], skew = 0, event = {}, first = true;
const finished = new Set();
const queue = [];
$('#mutebox').replaceWith(muteButton());

const sorted = () => [...board].sort((a, b) => b.points - a.points || (a.finished && b.finished ? a.ms - b.ms : 0));

function paint() {
  const now = Date.now() + skew;
  const box = $('#rank');
  const list = sorted();
  if (!list.length) { box.innerHTML = '<div class="paper"><p>Nessuna squadra in gioco.</p></div>'; return; }
  [...box.children].forEach(el => { if (!el.classList.contains('rk')) el.remove(); });
  // FLIP: ricordo dove stavano le righe per animare i sorpassi
  const before = new Map($$('.rk', box).map(el => [el.dataset.code, el.getBoundingClientRect().top]));
  const seen = new Set();
  list.forEach((t, i) => {
    seen.add(t.code);
    let el = box.querySelector(`[data-code="${t.code}"]`);
    if (!el) {
      el = document.createElement('div'); el.className = 'rk'; el.dataset.code = t.code;
      el.innerHTML = `<div class="pos"></div><div><div class="nm"></div><div class="ph"></div><div class="pb"><i></i><b></b></div></div><div class="pts"></div><div class="tm"></div>`;
    }
    box.appendChild(el); // ordine nuovo
    el.classList.toggle('fin', !!t.finished);
    el.querySelector('.pos').textContent = ['🥇', '🥈', '🥉'][i] || i + 1;
    el.querySelector('.nm').textContent = t.name;
    el.querySelector('.ph').textContent = t.phase;
    el.querySelector('.pb i').style.width = t.progress + '%';
    el.querySelector('.pb b').textContent = t.progress + '%';
    el.querySelector('.pts').innerHTML = `${t.points}<small>punti · ❌ ${t.errors} · 🆘 ${t.helps}</small>`;
    el.querySelector('.tm').dataset.t = JSON.stringify([t.started, t.finished, t.ms, now, t.running !== false]);
  });
  $$('.rk', box).forEach(el => { if (!seen.has(el.dataset.code)) el.remove(); });
  $$('.rk', box).forEach(el => {
    const old = before.get(el.dataset.code); if (old == null) return;
    const dy = old - el.getBoundingClientRect().top;
    if (dy) { el.style.transition = 'none'; el.style.transform = `translateY(${dy}px)`; requestAnimationFrame(() => { el.style.transition = ''; el.style.transform = ''; }); }
  });
  times(now);
}

function setEvent(ev) {
  if (event && event.paused != null && !!event.paused !== !!ev.paused) (ev.paused ? sfx.pause : sfx.resume)();
  if (ev.timerEnd !== lastEnd) { warned = {}; lastEnd = ev.timerEnd; }
  event = ev;
}
function times(now = Date.now() + skew) {
  $$('.rk .tm').forEach(el => {
    const [s, f, ms, at, run] = JSON.parse(el.dataset.t || '[null,null,0,0,true]');
    // il tempo corre solo mentre la squadra è dentro un'aula (al cancello è fermo)
    el.textContent = f ? '🏁 ' + fmtTime(ms) : s ? (event.paused || !run ? '⏸ ' : '') + fmtTime(ms + (event.paused || !run ? 0 : now - at)) : '—';
  });
  const c = $('#clock'), left = timerLeft(event, now);
  c.classList.toggle('hide', left == null);
  if (left != null) {
    c.textContent = (event.paused ? '⏸ ' : '⏱ ') + (left > 0 ? fmtClock(left) : 'tempo scaduto!');
    c.classList.toggle('low', left < 5 * 60000 && !event.paused);
    if (!event.paused) {
      if (left <= 0 && left > -60000 && !warned.end) { warned.end = warned.m5 = true; sfx.timeup(); }
      else if (left > 0 && left <= 5 * 60000 && !warned.m5) { warned.m5 = true; sfx.warn(); }
    }
  }
}

// festa quando una squadra finisce (una alla volta)
function celebrate() {
  if (document.querySelector('.finfx') || !queue.length) return;
  const t = queue.shift();
  const o = document.createElement('div'); o.className = 'finfx';
  o.innerHTML = `<div class="card"><div class="k">🎉 Registro ripristinato!</div><div class="n">${esc(t.name)}</div><div class="s">⏱ ${fmtTime(t.ms)} · ⭐ ${t.points} punti</div></div>`;
  document.body.appendChild(o);
  sfx.fanfare(); confetti(180);
  document.querySelector(`[data-code="${t.code}"]`)?.classList.add('pop');
  setTimeout(() => { o.remove(); celebrate(); }, 6000);
}

const rooms = {};
let warned = {}, lastEnd = null;
function onBoard(m) {
  board = m.board; skew = m.now - Date.now();
  if (m.event) setEvent(m.event);
  // una squadra passa all'aula successiva: piccolo suono (la festa del finale è a parte)
  let moved = false;
  for (const t of board) { if (!first && rooms[t.code] != null && t.room > rooms[t.code] && t.room < 4) moved = true; rooms[t.code] = t.room; }
  if (moved) sfx.up2();
  for (const t of board) if (t.finished && !finished.has(t.code)) { finished.add(t.code); if (!first) queue.push(t); }
  first = false;
  paint(); celebrate();
  pauseFx(!!event.paused, 'Gioco in pausa');
}

(async () => {
  connPill('wait');
  const h = await api('/health');
  if (!h.sync) { connPill('local'); $('#rank').innerHTML = '<div class="paper"><p>La classifica live ha bisogno del server di sincronizzazione, che non risponde.</p></div>'; return; }
  new Live('/api/ws?board=1', m => {
    if (m.type === 'board') onBoard(m);
    else if (m.type === 'event') { setEvent(m.event); skew = m.now - Date.now(); pauseFx(!!event.paused, 'Gioco in pausa'); times(); }
    else if (m.type === 'msg') { sfx.msg(); $('#bnr').innerHTML = `<div class="bnr">📣 ${esc(m.text)}</div>`; clearTimeout(window.bnrT); window.bnrT = setTimeout(() => { $('#bnr').innerHTML = ''; }, 20000); }
  }, st => connPill(st === 'on' ? 'on' : 'off'));
  setInterval(() => times(), 1000);
  // il proiettore resta aperto: tiene sveglio il server
  setInterval(() => api('/health'), 4 * 60000);
})();
