// Pagine "lezione" da proiettare prima di ogni aula: spiegazione, strumento interattivo, esercizio.
import { DATA } from './data.js';
import { esc, $, $$ } from './util.js';
import { mountWheel } from './cesare.js';

const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const id = new URLSearchParams(location.search).get('r') || 'ses';
const room = DATA.rooms.find(r => r.id === id) || DATA.rooms[0];
const W = DATA.warmups[room.id];

const head = `<header class="top"><a class="mark" href="/" aria-label="Home"><img src="/logo.svg" alt=""></a>
  <div class="tt"><div class="brand glitch" data-t="Codice Rosso">Codice <span class="r">Rosso</span></div><div class="sub"><mark>Lezione · ${esc(room.name)}</mark></div></div>
  <nav class="row">${DATA.rooms.map(r => `<a class="btn ${r.id === room.id ? '' : 'ghost'} sm" href="?r=${r.id}">${r.icon} ${esc(r.name)}</a>`).join('')}</nav></header><hr class="rule">`;

const exercise = W.show ? `<section class="paper" style="border-top-color:var(--red)"><h2>✏️ Esercizio di riscaldamento</h2>
  <p class="big">${esc(W.text)}</p>
  <div class="tiles" style="justify-content:center">${[...W.show].map(c => `<span style="width:64px;height:74px;font-size:38px">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('')}</div>
  <p class="center muted">La soluzione è la parola d'ordine che apre l'aula.</p></section>` : '';

const bodies = {
  ses: () => `<section class="paper"><h2>🔐 Il cifrario di Cesare</h2>
    <p>Giulio Cesare spostava ogni lettera di un certo numero di posti nell'alfabeto. Con <b>spostamento 3</b> la A diventa D, la B diventa E… e la Z ricomincia dall'inizio: diventa C.</p>
    <p>Per <b>leggere</b> un messaggio cifrato si torna indietro dello stesso numero di posti.</p>
    <div class="row" style="align-items:flex-start;gap:30px">
      <div style="flex:1;min-width:300px" id="wheel"></div>
      <div style="flex:1;min-width:280px">
        <label class="f" for="pt">Prova tu: scrivi una parola</label><input id="pt" class="in mono" value="CIAO" maxlength="14">
        <p class="big" style="margin-top:14px">Spostamento <b id="kk">3</b> → <b id="ct" style="font-family:var(--mono);color:var(--bad)"></b></p>
        <p class="muted">L'anello esterno è il testo cifrato; quello interno, che gira, è il testo in chiaro.</p>
      </div></div></section>`,
  tps: () => `<section class="paper"><h2>💡 Il sistema binario</h2>
    <p>Il computer conta con due sole cifre: <b>1 = acceso</b>, <b>0 = spento</b>. Con quattro posizioni in fila, da sinistra valgono <b>8, 4, 2 e 1</b>: il numero si legge sommando le posizioni accese.</p>
    <p class="muted">Cliccate gli interruttori.</p>
    <div class="row" style="gap:40px;align-items:center;justify-content:center">
      <div class="switches" id="sws">${[8, 4, 2, 1].map((w, i) => `<button type="button" class="sw" data-i="${i}" aria-pressed="false"><span class="w" style="font-size:18px">${w}</span><span class="k" style="width:60px;height:100px"></span><span class="v">0</span></button>`).join('')}</div>
      <div class="center"><div class="bulbs" id="lb">${'<span class="bulb" style="width:54px;height:54px"></span>'.repeat(4)}</div>
        <div class="display" id="dv" style="font-size:72px;margin-top:16px;min-width:200px">0</div>
        <div class="combo big" id="sum"></div></div></div>
    <p>Esempio: <code style="font-family:var(--mono)">0100</code> = 4 · <code style="font-family:var(--mono)">1011</code> = 8 + 2 + 1 = …</p></section>`,
  inf: () => `<section class="paper"><h2>🤖 La programmazione a blocchi</h2>
    <p>Il robot <b>Pixel</b> esegue i programmi un'istruzione dopo l'altra: <span class="blk fw">⬆ Avanti</span> <span class="blk tl">↶ Gira a sinistra</span> <span class="blk tr">↷ Gira a destra</span> <span class="blk pk">✋ Raccogli</span></p>
    <p>Per non ripetere tante volte la stessa cosa si usa il <b>ciclo</b>: <span class="blk rp">🔁 Ripeti N volte</span> esegue N volte i blocchi che contiene.</p>
    <div class="row" style="gap:30px;align-items:flex-start">
      <div class="prog" style="min-width:260px"><h4>Esempio</h4>
        <div class="rpbox"><div class="head">🔁 Ripeti <span class="n">3</span> volte</div>
        <ul class="plist"><li><div class="blk fw">⬆ Avanti</div></li><li><div class="blk fw">⬆ Avanti</div></li><li><div class="blk tr">↷ Gira a destra</div></li></ul></div></div>
      <div style="flex:1;min-width:260px"><p class="big">Quanti passi fa Pixel?</p>
        <p>Le rotazioni non contano come passi: conta solo quante volte va <b>avanti</b>.</p>
        <details><summary class="muted" style="cursor:pointer">Mostra la risposta</summary><p class="big">3 × 2 = <b>6 passi</b></p></details>
        <p style="margin-top:18px"><a class="btn" href="https://dogo2009yt.github.io/PixelRun/" target="_blank" rel="noopener">Prova con PixelRun ↗</a><br><span class="muted" style="font-size:16px">fatto da un ragazzo di un'altra classe</span></p></div>
    </div></section>`,
  fin: () => `<section class="paper"><h2>🏛️ Presidenza: il gran finale</h2>
    <p class="big">Il registro non l'ha spento un ladro. Il blocco l'ha messo <b>Marconius</b>, un'intelligenza artificiale creata da un ex studente di questa scuola.</p>
    <p class="big">La sua missione: trovare gli <b>informatici del futuro</b>, ragazze e ragazzi curiosi e determinati che non si arrendono davanti a un problema difficile.</p>
    <p>Qui servono tutte le tecniche: lampadine (binario) → chiave → ruota (Cesare) → Pixel (blocchi). Ognuno ricava una parola: insieme formano il messaggio di Marconius.</p>
    <p class="center muted">Le guide ora vi dicono la parola d'ordine.</p></section>`,
};

document.title = `Lezione: ${room.name} · Codice Rosso`;
$('#app').innerHTML = `<div class="wrap">${head}${bodies[room.id]()}${exercise}</div>`;

if (room.id === 'ses') {
  const enc = k => $('#ct').textContent = $('#pt').value.toUpperCase().replace(/[^A-Z ]/g, '').replace(/[A-Z]/g, c => AZ[(AZ.indexOf(c) + k) % 26]);
  const w = mountWheel($('#wheel'), { k: 3, preview: false, onChange: k => { $('#kk').textContent = k; enc(k); } });
  $('#pt').oninput = () => enc(w.get());
  enc(3);
}
if (room.id === 'tps') {
  const v = [0, 0, 0, 0];
  const upd = () => {
    $$('#sws .sw').forEach((s, i) => { s.setAttribute('aria-pressed', !!v[i]); s.querySelector('.v').textContent = v[i]; });
    $$('#lb .bulb').forEach((b, i) => b.classList.toggle('on', !!v[i]));
    const n = v.reduce((s, x, i) => s + x * [8, 4, 2, 1][i], 0);
    $('#dv').textContent = n;
    const parts = v.map((x, i) => x ? [8, 4, 2, 1][i] : 0).filter(Boolean);
    $('#sum').textContent = `${v.join('')} = ${parts.length ? parts.join(' + ') : '0'}${parts.length > 1 ? ' = ' + n : ''}`;
  };
  $$('#sws .sw').forEach(s => s.onclick = () => { const i = Number(s.dataset.i); v[i] ^= 1; upd(); });
  upd();
}
