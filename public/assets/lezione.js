// Lezioni da proiettare, a slide.
// Proiettore: lezione.html?r=ses  ·  Presentatore: lezione.html?r=ses&p=1
// Le due finestre restano allineate con BroadcastChannel (stesso PC, anche senza rete):
// slide, ruota di Cesare e interruttori si muovono insieme.
import { DATA } from './data.js';
import { esc, $, $$, store } from './util.js';
import { mountWheel } from './cesare.js';
import { sfx } from './sound.js';
// i suoni li fa solo il proiettore (la finestra del presentatore resta muta)
const snd = k => { if (!PRESENTER) sfx[k](); };

const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const q = new URLSearchParams(location.search);
const PRESENTER = q.get('p') === '1';
const ch = 'BroadcastChannel' in window ? new BroadcastChannel('cr-lezione') : null;
const st = { r: DATA.rooms.some(x => x.id === q.get('r')) ? q.get('r') : 'ses', i: Number(q.get('i')) || 0, k: 3, sw: [0, 0, 0, 0], t0: Date.now() };

const room = () => DATA.rooms.find(x => x.id === st.r);
const big = (t, s = '') => `<div class="sl-hero"><div class="sl-ic">${room().icon}</div><h1>${t}</h1>${s ? `<p class="sl-sub">${s}</p>` : ''}</div>`;
const exercise = r => {
  const W = DATA.warmups[r];
  return { t: '✏️ Esercizio di riscaldamento', html: `<p class="sl-lead">${esc(W.text)}</p>
    <div class="tiles" style="justify-content:center;margin:26px 0">${[...W.show].map(c => `<span style="width:80px;height:92px;font-size:48px">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('')}</div>
    <p class="center sl-note">La soluzione è la <b>parola d'ordine</b> che apre l'aula: scrivetela sul vostro PC.</p>`,
    notes: 'Lasciate lavorare le squadre 2-3 minuti. Non dite la soluzione: la trovate nel pannello guide, scheda Soluzioni. Se una squadra è bloccata, rifate insieme il primo passaggio.' };
};

const SLIDES = {
  ses: [
    { t: 'Il cifrario di Cesare', html: big('Il cifrario di <span class="r">Cesare</span>', 'Come mandava i messaggi segreti Giulio Cesare, 2000 anni fa?'),
      notes: 'Aprite con una domanda: «Se doveste mandare un messaggio che solo il vostro amico può leggere, come fareste?». Raccogliete un paio di risposte.' },
    { t: 'Come funziona', html: `<p class="sl-lead">Ogni lettera si <b>sposta avanti</b> nell'alfabeto di un certo numero di posti.</p>
      <div class="sl-strip">${[...'ABCDEFGHIJ'].map((c, i) => `<div><span>${c}</span><i>↓</i><b>${AZ[(i + 3) % 26]}</b></div>`).join('')}<div class="more">…</div></div>
      <p class="sl-lead">Con <b>spostamento 3</b>: A → D, B → E… e in fondo si ricomincia: <b>Z → C</b>.</p>
      <p class="sl-lead">Per <b>leggere</b> si torna <b>indietro</b> dello stesso numero.</p>`,
      notes: 'Fate dire ai ragazzi a voce: «C con spostamento 3 diventa?» (F). Poi al contrario: «F tornando indietro di 3?» (C).' },
    { t: 'La ruota', wheel: true, html: `<div class="sl-two"><div id="wheel"></div>
      <div><label class="f" for="pt">Prova tu: scrivi una parola</label><input id="pt" class="in mono" value="CIAO" maxlength="14" style="font-size:28px">
      <p class="sl-lead" style="margin-top:16px">Spostamento <b id="kk">3</b> → <b id="ct" style="font-family:var(--mono);color:var(--bad)"></b></p>
      <p class="sl-note">Anello esterno: testo cifrato. Anello interno, che gira: testo in chiaro.</p></div></div>`,
      notes: 'È la stessa ruota che troveranno nell\'aula. Giratela trascinandola o con le frecce: anche dal presentatore la ruota si muove sul proiettore. Chiedete a un ragazzo di cifrare il suo nome.' },
    exercise('ses'),
  ],
  tps: [
    { t: 'Il sistema binario', html: big('Il sistema <span class="r">binario</span>', 'Un computer conosce solo due parole: <b>acceso</b> e <b>spento</b>.'),
      notes: '«Noi contiamo con 10 cifre, da 0 a 9. Il computer ne ha solo due: 0 e 1.» Chiedete: perché proprio due? (corrente sì / corrente no)' },
    { t: '8 · 4 · 2 · 1', html: `<p class="sl-lead"><b>1 = acceso</b>, <b>0 = spento</b>. Con quattro posizioni, da sinistra valgono:</p>
      <div class="sl-weights">${[8, 4, 2, 1].map(w => `<div>${w}</div>`).join('')}</div>
      <p class="sl-lead">Il numero si legge <b>sommando</b> le posizioni accese.</p>
      <p class="sl-lead" style="font-family:var(--mono)"><b>0100</b> = 4 &nbsp;·&nbsp; <b>0110</b> = 4 + 2 = 6 &nbsp;·&nbsp; <b>1001</b> = 8 + 1 = 9</p>`,
      notes: 'Fate notare che ogni posizione vale il doppio di quella a destra. Chiedete: «Qual è il numero più grande con 4 lampadine?» (1111 = 15).' },
    { t: 'Interruttori', sws: true, html: `<div class="sl-two" style="align-items:center">
      <div class="switches" id="sws">${[8, 4, 2, 1].map((w, i) => `<button type="button" class="sw" data-i="${i}" aria-pressed="false"><span class="w" style="font-size:22px">${w}</span><span class="k" style="width:70px;height:120px"></span><span class="v">0</span></button>`).join('')}</div>
      <div class="center"><div class="bulbs" id="lb">${'<span class="bulb" style="width:64px;height:64px"></span>'.repeat(4)}</div>
        <div class="display" id="dv" style="font-size:90px;margin-top:18px;min-width:220px">0</div><div class="combo sl-lead" id="sum"></div></div></div>`,
      notes: 'Chiedete ai ragazzi un numero da 0 a 15 e fatelo comporre a uno di loro con gli interruttori. Funziona nei due sensi: dalle luci al numero e dal numero agli interruttori.' },
    exercise('tps'),
  ],
  inf: [
    { t: 'La programmazione a blocchi', html: big('Programmare a <span class="r">blocchi</span>', 'Il robot Pixel fa <b>esattamente</b> quello che gli dite, un blocco dopo l\'altro.'),
      notes: 'Gioco veloce: un ragazzo fa il robot, gli altri gli danno istruzioni precise («avanti», «gira a destra»). Si capisce subito perché servono istruzioni esatte.' },
    { t: 'I blocchi', html: `<p class="sl-lead">Pixel conosce pochi comandi:</p>
      <div class="sl-blocks"><span class="blk fw">⬆ Avanti</span><span class="blk tl">↶ Gira a sinistra</span><span class="blk tr">↷ Gira a destra</span><span class="blk pk">✋ Raccogli</span></div>
      <p class="sl-lead">Il programma si legge <b>dall'alto in basso</b>. Se Pixel va contro il muro… <b>bonk!</b> Si torna all'inizio e si corregge.</p>`,
      notes: 'Sottolineate che girare non sposta il robot: cambia solo la direzione in cui guarda.' },
    { t: 'Ripeti', html: `<div class="sl-two"><div class="prog" style="font-size:22px"><h4>Esempio</h4>
        <div class="rpbox"><div class="head">🔁 Ripeti <span class="n">3</span> volte</div>
        <ul class="plist"><li><div class="blk fw">⬆ Avanti</div></li><li><div class="blk fw">⬆ Avanti</div></li><li><div class="blk tr">↷ Gira a destra</div></li></ul></div></div>
      <div><p class="sl-lead">Per non scrivere tante volte la stessa cosa c'è <b>🔁 Ripeti N volte</b>: esegue N volte i blocchi che contiene.</p>
        <p class="sl-lead"><b>Quanti passi fa Pixel?</b></p><p class="sl-note">Le rotazioni non contano: conta quante volte va avanti.</p>
        <details class="sl-reveal"><summary>Mostra la risposta</summary><p class="sl-lead">3 × 2 = <b>6 passi</b></p></details></div></div>`,
      notes: 'Fate rispondere prima di mostrare la risposta. Nell\'aula i blocchi sono contati: chi usa il Ripeti risparmia blocchi.' },
    { t: 'PixelRun', html: `<p class="sl-lead">Proviamo insieme con <b>PixelRun</b>, un gioco fatto da un ragazzo di un'altra classe.</p>
      <p class="center" style="margin:40px 0"><a class="btn big" href="https://dogo2009yt.github.io/PixelRun/" target="_blank" rel="noopener">Apri PixelRun ↗</a></p>`,
      notes: 'Fate un livello insieme, ragionando ad alta voce prima di premere «esegui».' },
    exercise('inf'),
  ],
  fin: [
    { t: 'Presidenza', html: big('Presidenza: il <span class="r">gran finale</span>', 'Chi ha spento davvero il registro?'),
      notes: 'Abbassate la voce, create un po\' di suspense. Questa è la stanza «boss».' },
    { t: 'Marconius', html: `<p class="sl-lead">Il registro non l'ha spento un ladro. Il blocco l'ha messo <b>Marconius</b>, un'intelligenza artificiale creata da un ex studente di questa scuola.</p>
      <p class="sl-lead">La sua missione: trovare gli <b>informatici del futuro</b>, ragazze e ragazzi curiosi e determinati che non si arrendono davanti a un problema difficile.</p>`,
      notes: 'Raccontate la storia con calma. Fate capire che il registro spento era una prova.' },
    { t: 'Tutto insieme', html: `<p class="sl-lead">Qui servono <b>tutte</b> le tecniche:</p>
      <div class="sl-chain"><div>💡<b>lampadine</b><small>binario → chiave</small></div><i>→</i><div>🔐<b>ruota</b><small>Cesare → parola</small></div><i>→</i><div>🤖<b>Pixel</b><small>blocchi → raccolta</small></div></div>
      <p class="sl-lead">Ognuno ricava una parola: insieme formano il <b>messaggio di Marconius</b>.</p>`,
      notes: 'Ripassate in 20 secondi le tre tecniche. Poi dite la parola d\'ordine della Presidenza (è nel pannello guide).' },
    { t: 'Parola d\'ordine', html: big('Pronti?', 'Le guide ora vi dicono la parola d\'ordine.'),
      notes: 'Dite la parola d\'ordine a voce: la trovate nel pannello guide, scheda Soluzioni.' },
  ],
};

const slides = () => SLIDES[st.r];

function slideHTML(s, n, tot) {
  return `<article class="sl"><div class="sl-head"><span>${room().icon} ${esc(room().name)}</span><span>${n + 1} / ${tot}</span></div>
    ${s.html.startsWith('<div class="sl-hero"') ? s.html : `<h2 class="sl-t">${esc(s.t)}</h2>${s.html}`}</article>`;
}

function nav() {
  const L = slides();
  return `<nav class="sl-nav"><button class="btn ghost sm" data-go="-1" aria-label="Slide precedente">◀</button>
    <span class="sl-dots">${L.map((_, i) => `<button class="${i === st.i ? 'on' : ''}" data-i="${i}" aria-label="Slide ${i + 1}"></button>`).join('')}</span>
    <button class="btn ghost sm" data-go="1" aria-label="Slide successiva">▶</button>
    <span class="grow"></span>
    ${DATA.rooms.map(r => `<a class="btn ${r.id === st.r ? '' : 'ghost'} sm" data-room="${r.id}" href="?r=${r.id}${PRESENTER ? '&p=1' : ''}">${r.icon}</a>`).join('')}
    ${PRESENTER ? '' : '<button class="btn ghost sm" id="pres" title="Apri la vista presentatore">🖥 Presentatore</button><button class="btn ghost sm" id="fs" title="Schermo intero (F)">⛶</button>'}</nav>`;
}

function render(send = true) {
  const L = slides();
  st.i = Math.max(0, Math.min(L.length - 1, st.i));
  const s = L[st.i];
  document.title = `${PRESENTER ? 'Presentatore · ' : ''}${room().name} · Lezione · Codice Rosso`;
  history.replaceState(null, '', `?r=${st.r}${PRESENTER ? '&p=1' : ''}${st.i ? '&i=' + st.i : ''}`);
  if (PRESENTER) {
    const nx = L[st.i + 1];
    $('#app').innerHTML = `<div class="pres">
      <div class="pres-main">${slideHTML(s, st.i, L.length)}${nav()}</div>
      <aside class="pres-side">
        <div class="pres-clock"><span id="elapsed">0:00</span><small>da quando hai aperto la lezione</small></div>
        <div class="pres-box"><div class="lbl">📝 Note per la guida</div><p>${s.notes}</p></div>
        <div class="pres-box"><div class="lbl">Prossima slide</div><p><b>${nx ? esc(nx.t) : '— fine della lezione —'}</b></p></div>
        <div class="pres-box" id="gnotes"></div>
        <p class="muted" style="font-size:14px">Frecce ← → o spazio per avanzare. Il proiettore segue questa finestra.</p>
      </aside></div>`;
    guideNotes();
  } else {
    $('#app').innerHTML = `<div class="sl-wrap">${slideHTML(s, st.i, L.length)}${nav()}</div>`;
  }
  bindNav(); widgets();
  if (send) ch?.postMessage({ type: 'go', r: st.r, i: st.i });
}

function bindNav() {
  $$('[data-go]').forEach(b => b.onclick = () => go(st.i + Number(b.dataset.go)));
  $$('[data-i]').forEach(b => b.onclick = () => go(Number(b.dataset.i)));
  $$('[data-room]').forEach(a => a.onclick = e => { e.preventDefault(); st.r = a.dataset.room; st.i = 0; render(); });
  const p = $('#pres'); if (p) p.onclick = () => window.open(`?r=${st.r}&p=1&i=${st.i}`, 'cr-presentatore', 'width=1280,height=800');
  const f = $('#fs'); if (f) f.onclick = toggleFs;
}
const go = i => { if (i !== st.i) snd('whoosh'); st.i = i; render(); };
const toggleFs = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();

let wheel = null;
function widgets() {
  wheel = null;
  if ($('#wheel')) {
    const enc = k => { $('#ct').textContent = $('#pt').value.toUpperCase().replace(/[^A-Z ]/g, '').replace(/[A-Z]/g, c => AZ[(AZ.indexOf(c) + k) % 26]); $('#kk').textContent = k; };
    wheel = mountWheel($('#wheel'), { k: st.k, preview: false, onChange: k => { st.k = k; enc(k); snd('tick'); ch?.postMessage({ type: 'w', k }); } });
    $('#pt').oninput = () => { enc(wheel.get()); ch?.postMessage({ type: 'pt', v: $('#pt').value }); };
    enc(st.k);
  }
  if ($('#sws')) {
    $$('#sws .sw').forEach(s => s.onclick = () => { st.sw[Number(s.dataset.i)] ^= 1; paintSw(); snd('click'); ch?.postMessage({ type: 'sw', v: st.sw }); });
    paintSw();
  }
}
function paintSw() {
  const v = st.sw, W = [8, 4, 2, 1];
  $$('#sws .sw').forEach((s, i) => { s.setAttribute('aria-pressed', !!v[i]); s.querySelector('.v').textContent = v[i]; });
  $$('#lb .bulb').forEach((b, i) => b.classList.toggle('on', !!v[i]));
  const n = v.reduce((s, x, i) => s + x * W[i], 0);
  if ($('#dv')) $('#dv').textContent = n;
  const parts = v.map((x, i) => x ? W[i] : 0).filter(Boolean);
  if ($('#sum')) $('#sum').textContent = `${v.join('')} = ${parts.length ? parts.join(' + ') : '0'}${parts.length > 1 ? ' = ' + n : ''}`;
}

// note complete dal pannello guide, se il PIN è già stato inserito in questa finestra
async function guideNotes() {
  const box = $('#gnotes'); if (!box) return;
  const pin = sessionStorage.getItem('cr.pin') || store.get('cr.lesson.pin');
  if (!pin) { box.innerHTML = `<div class="lbl">Cosa dire (dal copione)</div><form id="gp" class="row"><input id="gpin" type="password" class="in grow" placeholder="PIN guida"><button class="btn sm">Mostra</button></form>`;
    $('#gp').onsubmit = e => { e.preventDefault(); store.set('cr.lesson.pin', $('#gpin').value.trim().toUpperCase()); guideNotes(); }; return; }
  if (!guideNotes.cache) {
    const r = await fetch('/api/admin/guide', { headers: { 'x-pin': pin } }).then(x => x.json()).catch(() => ({}));
    if (!r.ok) { store.del('cr.lesson.pin'); box.innerHTML = '<div class="lbl">Cosa dire</div><p class="muted">PIN non valido o server non raggiungibile.</p>'; return; }
    guideNotes.cache = r.guide.lessons;
  }
  const html = guideNotes.cache[st.r];
  box.innerHTML = html ? `<div class="lbl">Cosa dire (dal copione)</div>${html}` : '';
}

ch && (ch.onmessage = e => {
  const m = e.data || {};
  if (m.type === 'go') { if (m.r !== st.r || m.i !== st.i) { snd('whoosh'); st.r = m.r; st.i = m.i; render(false); } }
  else if (m.type === 'w') { st.k = m.k; if (wheel && wheel.get() !== m.k) wheel.set(m.k); }
  else if (m.type === 'pt') { const i = $('#pt'); if (i) { i.value = m.v; i.dispatchEvent(new Event('input')); } }
  else if (m.type === 'sw') { st.sw = m.v; paintSw(); snd('click'); }
  else if (m.type === 'hello') ch.postMessage({ type: 'go', r: st.r, i: st.i });
});

addEventListener('keydown', e => {
  if (e.target.matches('input,textarea,select')) return;
  if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); go(st.i + 1); }
  else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(st.i - 1); }
  else if (e.key === 'f' || e.key === 'F') toggleFs();
});

if (PRESENTER) setInterval(() => { const el = $('#elapsed'); if (el) { const s = Math.floor((Date.now() - st.t0) / 1000); el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; } }, 1000);
document.body.classList.add(PRESENTER ? 'is-pres' : 'is-slides');
render();
