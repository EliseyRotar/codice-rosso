// Attestato della squadra: i dati arrivano nel frammento dell'URL (#...), niente server.
import { esc, $, fmtTime } from './util.js';

const app = $('#app');
let d = null;
try {
  const b = location.hash.slice(1).replace(/-/g, '+').replace(/_/g, '/');
  d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0))));
} catch {}

const top = `<header class="top"><a class="mark" href="/" aria-label="Home"><img src="/logo.svg" alt=""></a>
  <div class="tt"><div class="brand glitch" data-t="Codice Rosso">Codice <span class="r">Rosso</span></div><div class="sub"><mark>Attestato di squadra</mark></div></div></header><hr class="rule">`;

if (!d || !Array.isArray(d.n)) {
  app.innerHTML = `${top}<section class="paper"><h2>Attestato non trovato</h2><p>Il link non è completo. Riapritelo dal QR alla fine del gioco.</p></section>`;
} else {
  app.innerHTML = `${top}<img class="certimg" id="img" alt="Attestato della squadra ${esc(d.s)}">
    <div class="row" style="margin-top:18px;justify-content:center"><a class="btn" id="dl" download="attestato-codice-rosso.png">⬇ Scarica immagine</a><button class="btn ghost" id="pr">🖨 Stampa</button></div>
    <p class="center muted" style="margin-top:10px">Dal telefono: tieni premuto sull'immagine per salvarla.</p>`;
  $('#pr').onclick = () => print();
  draw();
}

async function draw() {
  await document.fonts.load('700 60px Kalam').catch(() => {});
  await document.fonts.load('700 30px "Atkinson Hyperlegible"').catch(() => {});
  const W = 2000, Hh = 1414, c = document.createElement('canvas');
  c.width = W; c.height = Hh;
  const x = c.getContext('2d');
  // carta a righe con margine rosso
  x.fillStyle = '#fffdf6'; x.fillRect(0, 0, W, Hh);
  x.strokeStyle = '#dbe7f3'; x.lineWidth = 2;
  for (let y = 120; y < Hh; y += 46) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
  x.strokeStyle = '#ff9aa8'; x.lineWidth = 4; x.beginPath(); x.moveTo(150, 0); x.lineTo(150, Hh); x.stroke();
  // cornice
  x.strokeStyle = '#1c2b55'; x.lineWidth = 10; x.strokeRect(40, 40, W - 80, Hh - 80);
  x.strokeStyle = '#ff3d57'; x.lineWidth = 3; x.strokeRect(62, 62, W - 124, Hh - 124);
  // logo
  const logo = new Image(); logo.src = '/logo.svg';
  await logo.decode().catch(() => {});
  try { x.drawImage(logo, W / 2 - 90, 100, 180, 180); } catch {}
  const C = W / 2;
  x.textAlign = 'center'; x.fillStyle = '#1c2b55';
  x.font = '700 54px "Atkinson Hyperlegible", sans-serif';
  x.fillText('ATTESTATO DI MERITO', C, 350);
  x.font = '700 40px "Atkinson Hyperlegible", sans-serif'; x.fillStyle = '#4a5677';
  x.fillText('Codice Rosso · escape room di informatica', C, 410);
  x.font = '400 38px "Atkinson Hyperlegible", sans-serif'; x.fillStyle = '#1c2b55';
  x.fillText('Si attesta che la squadra', C, 500);
  // nome squadra con evidenziatore
  x.font = '700 96px Kalam, cursive';
  const tw = Math.min(x.measureText(d.s).width, W - 400);
  x.fillStyle = 'rgba(255,225,77,.75)'; x.fillRect(C - tw / 2 - 30, 535, tw + 60, 92);
  x.fillStyle = '#c62957'; x.fillText(d.s, C, 612, W - 400);
  x.font = '400 38px "Atkinson Hyperlegible", sans-serif'; x.fillStyle = '#1c2b55';
  x.fillText('composta da', C, 690);
  x.font = '700 50px Kalam, cursive';
  const names = d.n.join('  ·  ');
  x.fillText(names, C, 760, W - 360);
  x.font = '400 36px "Atkinson Hyperlegible", sans-serif';
  x.fillText('ha decifrato il codice di Cesare, letto il binario e programmato il robot Pixel,', C, 850);
  x.fillText('riaccendendo il registro elettronico della scuola.', C, 900);
  // numeri
  const stats = [['TEMPO', fmtTime(d.ms)], ['PUNTI', String(d.p)], ['ERRORI', String(d.e)], ['AIUTI', String(d.h)]];
  stats.forEach(([k, v], i) => {
    const cx = C + (i - 1.5) * 330;
    x.fillStyle = '#f1f3f9'; x.strokeStyle = '#1c2b55'; x.lineWidth = 3;
    x.beginPath(); x.roundRect(cx - 140, 960, 280, 150, 16); x.fill(); x.stroke();
    x.fillStyle = '#4a5677'; x.font = '700 28px "Atkinson Hyperlegible", sans-serif'; x.fillText(k, cx, 1008);
    x.fillStyle = '#1c2b55'; x.font = '700 58px "JetBrains Mono", monospace'; x.fillText(v, cx, 1080);
  });
  x.font = 'italic 400 36px "Atkinson Hyperlegible", sans-serif'; x.fillStyle = '#4a5677';
  x.fillText('«Il futuro dell’informatica lo scrive chi resta sempre curioso»', C, 1200);
  x.font = '400 30px "Atkinson Hyperlegible", sans-serif';
  const date = new Date(d.d || Date.now()).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  x.fillText(`Masterclass di Informatica · ${date}`, C, 1290);
  const url = c.toDataURL('image/png');
  $('#img').src = url; $('#dl').href = url;
}
