import { esc, $, fmtTime, Live, api } from './util.js';
let board = [], skew = 0;
const paint = () => {
  const now = Date.now() + skew;
  const fin = board.filter(t => t.finished).sort((a, b) => (a.finished - a.started) - (b.finished - b.started));
  const run = board.filter(t => !t.finished).sort((a, b) => b.progress - a.progress);
  $('#rank').innerHTML = [...fin, ...run].map((t, i) => `<div class="rk ${t.finished ? 'fin' : ''}">
    <div class="pos">${t.finished ? ['🥇', '🥈', '🥉'][i] || i + 1 : '⏳'}</div>
    <div><div class="nm">${esc(t.name)}</div><div class="ph">${esc(t.phase)}</div>${t.finished ? '' : `<div class="pb"><i style="width:${t.progress}%"></i></div>`}</div>
    <div class="tm">${t.finished ? fmtTime(t.finished - t.started) : t.started ? fmtTime(now - t.started) : '—'}</div></div>`).join('')
    || '<div class="paper"><p>Nessuna squadra in gioco.</p></div>';
};
const status = s => { $('#sync').innerHTML = `<span class="dot ${s === 'on' ? 'on' : 'off'}"></span>${s === 'on' ? 'live' : 'non collegato'}`; };
(async () => {
  const h = await api('/health');
  if (!h.sync) { status('off'); $('#rank').innerHTML = '<div class="paper"><p>La classifica live ha bisogno del server di sincronizzazione, che non è attivo.</p></div>'; return; }
  new Live('/api/ws?board=1', m => { if (m.type === 'board') { board = m.board; skew = m.now - Date.now(); paint(); } }, status);
  setInterval(paint, 1000);
})();
