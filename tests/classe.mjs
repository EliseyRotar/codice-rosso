// Una classe intera nel browser: tante squadre, ogni ragazzo sul suo "PC" (contesto separato),
// tutti in contemporanea dall'interfaccia vera. Errori, blocco per troppi errori, Wi-Fi che cade,
// pagina ricaricata, scheda chiusa e «Riprendi», badge già preso, Ribelle in panchina,
// pausa, messaggi e timer delle guide. Alla fine controlla classifica, punteggi ed errori.
// Uso: BASE=http://localhost:8788 TEAMS=4 node tests/classe.mjs
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { expand } from '../src/data.mjs';

const BASE = process.env.BASE || 'http://localhost:8788';
const TEAMS = Number(process.env.TEAMS || 4);
const OUT = new URL('./out/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'FAIL') + ' ' + m); if (!c) fails++; };
const log = (...a) => process.env.V && console.log('   ·', ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const admin = body => fetch(`${BASE}/api/admin`, { method: 'POST', headers: { 'x-pin': 'OD2026', 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
const GATES = ['registro', '11', 'ciclo', 'curioso'];

const browser = await chromium.launch();
const errs = [];
const watch = (p, who) => {
  p.on('pageerror', e => errs.push(who + ': ' + e.message));
  p.on('console', m => m.type() === 'error' && !/WebSocket|ERR_INTERNET_DISCONNECTED|ERR_CONNECTION|Failed to load resource|net::/.test(m.text()) && errs.push(who + ': ' + m.text()));
  p.on('dialog', d => d.accept());
  // i messaggi delle guide coprono lo schermo: il ragazzo legge e preme «Ok, ricevuto»
  p.addLocatorHandler(p.locator('.msgfx:not(.dupfx) .btn'), async l => { await l.click(); }, { noWaitAfter: true });
};
const pc = async (who, w = 1280, h = 860) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage(); watch(p, who); return p;
};

await admin({ op: 'deleteAll' }); await admin({ op: 'timer', minutes: 0 }); await admin({ op: 'pause', on: false });

// guida: pannello admin aperto per tutta la partita
const adm = await pc('admin', 1400, 1000);
if (process.env.DEBUG) {
  adm.on('request', r => { if (r.method() === 'POST') console.log('   admin POST', r.url().slice(-30), (r.postData() || '').slice(0, 80)); });
  adm.on('websocket', ws => ws.on('framesent', f => { const t = String(f.payload); if (t !== 'ping') console.log('   admin WS>', t.slice(0, 80)); }));
}
await adm.goto(BASE + '/admin.html'); await adm.fill('#pin', 'OD2026'); await adm.click('text=Entra'); await adm.waitForSelector('#newt');
const board = await pc('classifica', 1600, 900);
await board.goto(BASE + '/classifica.html');

// squadre: percorsi diversi, l'ultima da 3 (il Ribelle resta in panchina)
const teams = [];
for (let i = 0; i < TEAMS; i++) {
  const size = i === TEAMS - 1 ? 3 : 4;
  // le guide creano tutte le squadre da 4: quanti sono lo scelgono i ragazzi
  const r = await admin({ op: 'create', route: 'ABC'[i % 3] });
  teams.push({ i, code: r.code, route: 'ABC'[i % 3], size, name: ['I Bit Ribelli', 'Gli Hacker Buoni', 'Team Pixel', 'Le Chiavi di Cesare', 'Binario Morto', 'Ctrl Alt Canc'][i % 6], wrong: 0, sol: expand('ABC'[i % 3]) });
}
ok(teams.every(t => t.code), `${TEAMS} squadre create dalle guide (senza nome, da 4)`);
await adm.waitForFunction(n => document.querySelectorAll('.tcard').length === n, TEAMS);

const NAMES = ['Giulia', 'Marco', 'Sara', 'Luca', 'Anna', 'Paolo', 'Elena', 'Davide', 'Chiara', 'Matteo', 'Sofia', 'Andrea', 'Marta', 'Ivan', 'Nora', 'Leo', 'Ada', 'Ugo', 'Eva', 'Teo', 'Lia', 'Bea'];
const kids = [];
for (const t of teams) for (let b = 1; b <= t.size; b++) kids.push({ t, b, name: NAMES[(t.i * 4 + b - 1) % NAMES.length], surname: 'Classe' + (t.i + 1) });

// ---- azioni di un ragazzo
async function wrongAnswer(k, sel, btn) {
  await k.p.fill(sel, 'boh'); await k.p.click(btn); k.t.wrong++; await sleep(350);
}
async function answer(k, sid, v) {
  const id = sid.replace('.', '-');
  await k.p.fill(`#in-${id}`, String(v)); await k.p.click(`form[data-ans="${sid}"] button`);
  // se era l'ultimo sigillo la porta si apre subito e la schermata cambia
  await k.p.waitForSelector(`#st-${id}.done, #gatein, .final, main h2:not(:has-text("${{ ses: 'SISTEMI', tps: 'TPSIT', fin: 'Presidenza' }[sid.split('.')[0]]}"))`, { timeout: 15000 });
}
async function waitUnlocked(k) { await k.p.waitForFunction(() => !document.getElementById('lockmsg'), null, { timeout: 60000 }); }
function plan(map, word) {
  const R = map.length, C = map[0].length, D = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const cells = []; map.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '.') cells.push([r, c]); }));
  const idx = (r, c) => cells.findIndex(x => x[0] === r && x[1] === c);
  const pop = m => m.toString(2).replace(/0/g, '').length;
  const seen = new Set(); let q = [[0, 0, 0, 0, []]];
  while (q.length) {
    const nq = [];
    for (const [r, c, d, m, path] of q) {
      if (pop(m) === word.length) return path;
      const key = `${r},${c},${d},${m}`; if (seen.has(key)) continue; seen.add(key);
      const [dr, dc] = D[d];
      if (r + dr >= 0 && r + dr < R && c + dc >= 0 && c + dc < C) nq.push([r + dr, c + dc, d, m, [...path, 'fw']]);
      nq.push([r, c, (d + 1) % 4, m, [...path, 'tr']], [r, c, (d + 3) % 4, m, [...path, 'tl']]);
      const i = idx(r, c); if (i >= 0 && !(m >> i & 1) && map[r][c] === word[pop(m)]) nq.push([r, c, d, m | 1 << i, [...path, 'pk']]);
    }
    q = nq;
  }
}
// la porta: ognuno, sul suo PC, scrive i sigilli di tutti (se li dicono a voce)
async function unlockDoor(k, r) {
  const id = ['ses', 'tps', 'inf', 'fin'][r];
  await k.p.waitForFunction(n => document.querySelectorAll('#door .seal.ok').length >= n || !document.querySelector('#door'), k.t.size, { timeout: 300000 });
  for (let tries = 0; tries < 6 && await k.p.$('#doorf'); tries++) {
    await k.p.waitForSelector('.pausefx', { state: 'detached', timeout: 60000 });
    for (let i = 0; i < k.t.size; i++) await k.p.fill(`#ds-${i + 1}`, String(k.t.sol[i][id].seal).toLowerCase());
    await k.p.click('#doorf button').catch(() => {});
    await k.p.waitForSelector('#door .solved, .final, #gatein', { timeout: 8000 }).catch(() => {});
    if (!(await k.p.$('#doorf'))) break;
  }
  k.unlocks = (k.unlocks || 0) + 1;
}
// aspetta che la squadra sia nell'aula r (cancello già aperto da qualcuno)
const ROOM_SEL = ['#st-ses-1', '#swtry, #st-tps-1.done', '#prun, #st-inf-1.done', '#in-fin-1, #st-fin-1.done'];
async function gateOrRoom(k, r) {
  const who = k.b === ((r + k.t.i) % k.t.size) + 1; // a turno, uno della squadra sbaglia qualche volta
  await k.p.waitForSelector(`#gatein, ${ROOM_SEL[r]}`, { timeout: 90000 });
  // ognuno scrive la parola d'ordine sul suo PC
  if (!who && await k.p.$('#gatein')) {
    for (let i = 0; i < 6 && await k.p.$('#gatein'); i++) {
      await k.p.waitForSelector('.pausefx', { state: 'detached', timeout: 60000 });
      await k.p.fill('#gatein', GATES[r]).catch(() => {}); await k.p.click('#gatef button').catch(() => {});
      await k.p.waitForSelector('#gatein', { state: 'detached', timeout: 5000 }).catch(() => {});
    }
  } else if (who && await k.p.$('#gatein')) {
    // il primo cancello: una ragazza sbaglia tre volte di fila e il sistema si blocca
    if (r === 0 && k.t.i === 0) {
      for (let n = 0; n < 3; n++) await wrongAnswer(k, '#gatein', '#gatef button');
      ok(!!(await k.p.$('#lockmsg')) && await k.p.$eval('#gatef button', b => b.disabled), 'tre errori di fila: sistema bloccato e pulsante disattivato');
      await waitUnlocked(k);
    } else if (Math.random() < 0.5) await wrongAnswer(k, '#gatein', '#gatef button');
    for (let i = 0; i < 6 && await k.p.$('#gatein'); i++) {
      await k.p.waitForSelector('.pausefx', { state: 'detached', timeout: 60000 });
      await k.p.fill('#gatein', GATES[r]).catch(() => {}); await k.p.click('#gatef button').catch(() => {});
      await k.p.waitForSelector('#gatein', { state: 'detached', timeout: 5000 }).catch(() => {});
    }
  }
  await k.p.waitForSelector(ROOM_SEL[r], { timeout: 240000 });
}

async function play(k) {
  const { t, b } = k;
  const S = t.sol[b - 1];
  k.p = await pc(`${t.code}/${b}`);
  // entra con il codice (in minuscolo, con spazi: come lo scrive un ragazzo)
  await k.p.goto(BASE + '/');
  await k.p.fill('#code', ` ${t.code.toLowerCase()} `); await k.p.click('#join button');
  await k.p.waitForSelector(`[data-b="${b}"]`);
  await sleep(rnd(0, 600));
  await k.p.click(`[data-b="${b}"]`);
  await k.p.waitForSelector('#ready, #enter, #gatein', { timeout: 30000 });

  // registrazione: ognuno scrive il SUO nome sul suo PC, nello stesso momento
  if (await k.p.$('#ready')) {
    // in questa squadra sono solo in 3: lo sceglie il primo
    if (t.size === 3 && b === 1) await k.p.click('[data-size="3"]');
    await k.p.type(`#nm-${b}-n`, k.name, { delay: rnd(20, 70) });
    await k.p.type(`#nm-${b}-c`, k.surname, { delay: rnd(20, 70) });
    if (b === 1) await k.p.type('#tname', t.name, { delay: 40 });
    // ognuno preme «Sono pronto» quando vede il nome della squadra scritto
    await k.p.waitForFunction(name => document.getElementById('tname')?.value === name, t.name, { timeout: 30000 });
    await sleep(rnd(100, 1500));
    await k.p.click('#ready');
    // conto alla rovescia (un PC molto in ritardo può arrivare quando è già finito: va dritto alla storia)
    await k.p.waitForSelector('.countfx, #enter', { timeout: 30000 });
    k.countdown = !!(await k.p.$('.countfx'));
  }
  await k.p.waitForSelector('#enter, #gatein', { timeout: 30000 });
  await k.p.waitForSelector('.countfx', { state: 'detached', timeout: 10000 });
  if (await k.p.$('#enter')) {
    const intro = await k.p.textContent('main');
    if (!intro.includes(k.name)) k.introBad = (await k.p.textContent('main .bcard').catch(() => '?')).replace(/\s+/g, ' ').slice(0, 200) + ' | storage: ' + (await k.p.evaluate(() => JSON.stringify(sessionStorage)).catch(() => '')).slice(0, 300);
    await sleep(rnd(200, 1500)); // qualcuno legge la storia con calma
    await k.p.click('#enter');
  }

  // ---- Lab SISTEMI
  await gateOrRoom(k, 0);
  if (Math.random() < 0.6) await wrongAnswer(k, '#in-ses-1', 'form[data-ans="ses.1"] button');
  // Wi-Fi che cade proprio mentre risponde (squadra 2, badge 3)
  if (t.i === 1 && b === 3) {
    // se le guide hanno appena messo in pausa, il ragazzo aspetta (offline non riceverebbe la ripresa)
    await k.p.waitForSelector('.pausefx', { state: 'detached', timeout: 30000 });
    await k.p.context().setOffline(true); k.wentOffline = k.offNow = true;
    try {
      await sleep(500);
      await k.p.fill('#in-ses-1', S.ses.a1.toLowerCase()); await k.p.click('form[data-ans="ses.1"] button');
      await k.p.waitForSelector('#st-ses-1.done');
      await k.p.fill('#in-ses-2', S.ses.seal); await k.p.click('form[data-ans="ses.2"] button');
      await sleep(1500);
      k.offPill = await k.p.$eval('#conn', e => e.textContent);
    } finally { await k.p.context().setOffline(false); k.offNow = false; }
  } else {
    await answer(k, 'ses.1', S.ses.a1.toLowerCase());
    // pagina ricaricata per sbaglio a metà aula (squadra 3, badge 1)
    if (t.i === 2 && b === 1) { await k.p.reload(); await k.p.waitForSelector('#st-ses-1.done', { timeout: 20000 }); k.reloaded = true; }
    await answer(k, 'ses.2', S.ses.seal);
  }
  await unlockDoor(k, 0);

  // ---- Lab TPSIT
  await gateOrRoom(k, 1);
  if (!(await k.p.$('#st-tps-1.done'))) {
    if (Math.random() < 0.5) { await k.p.click('#swtry'); k.t.wrong++; await sleep(300); }
    // interruttori: chi aveva sbagliato riparte da 0000
    for (let j = 0; j < 4; j++) {
      const want = S.tps.nbits[j] === '1', on = await k.p.$eval(`[data-sw="${j}"]`, e => e.getAttribute('aria-pressed') === 'true');
      if (want !== on) await k.p.click(`[data-sw="${j}"]`);
    }
    await k.p.click('#swtry'); await k.p.waitForSelector('#in-tps-2');
  }
  // scheda chiusa e riaperta: «Riprendi» (squadra 1, badge 4)
  if (t.i === 0 && b === 4) {
    const ctx = k.p.context();
    await k.p.close();
    k.p = await ctx.newPage(); watch(k.p, `${t.code}/${b}`);
    await k.p.goto(BASE + '/'); await k.p.waitForSelector('#rgo', { timeout: 15000 });
    if (process.env.V) console.log('   · dopo la chiusura:', await k.p.evaluate(() => Object.keys(localStorage).filter(x => /queue|ui/.test(x)).map(x => x + '=' + localStorage.getItem(x).slice(0, 120)).join(' ; ')));
    k.resumed = (await k.p.textContent('#resume')).includes(t.name);
    await k.p.click('#rgo'); await k.p.waitForSelector('#in-tps-2');
    await sleep(1500); k.nodup = !(await k.p.$('.dupfx'));
  }
  if (Math.random() < 0.4) await wrongAnswer(k, '#in-tps-2', 'form[data-ans="tps.2"] button');
  await answer(k, 'tps.2', S.tps.seal);
  await unlockDoor(k, 1);

  // ---- Lab INFO
  await gateOrRoom(k, 2);
  if (!(await k.p.$('#st-inf-1.done'))) {
    if (Math.random() < 0.4) { await k.p.click('[data-add="fw"]'); await k.p.click('[data-add="pk"]'); await k.p.click('#prun'); await k.p.waitForSelector('#msg-inf-1.no', { timeout: 10000 }); await k.p.click('#pclear'); }
    for (const a of plan(S.inf.map, S.inf.seal)) await k.p.click(`[data-add="${a}"]`);
    await k.p.click('#prun');
    await k.p.waitForSelector('#st-inf-1.done, #gatein', { timeout: 60000 });
  }

  await unlockDoor(k, 2);

  // ---- Presidenza
  await gateOrRoom(k, 3);
  if (Math.random() < 0.4) await wrongAnswer(k, '#in-fin-1', 'form[data-ans="fin.1"] button');
  await answer(k, 'fin.1', S.fin.key);
  await answer(k, 'fin.2', S.fin.seal.toLowerCase());
  // prova 3: Pixel raccoglie le lettere della parola, in ordine, sul campo 5×5
  await k.p.waitForSelector('#prun');
  for (const a of plan(S.fin.field, S.fin.seal)) await k.p.click(`[data-add="${a}"]`);
  await k.p.click('#prun');
  await k.p.waitForSelector('#st-fin-3.done, .final', { timeout: 60000 });
  // finale: ognuno scrive le parole di tutti nel terminale
  await unlockDoor(k, 3);
  await k.p.waitForSelector('.final', { timeout: 180000 });
  k.done = true;
}

// ---- le guide durante la partita
async function regia() {
  // le guide aspettano che tutte le squadre siano partite (in pausa la tastiera è bloccata: chi sta scrivendo il nome perde le lettere)
  for (let i = 0; i < 120; i++) {
    const l = await admin({ op: 'list' }).catch(() => null);
    if (l && teams.every(t => l.teams[t.code]?.namesDone)) break;
    await sleep(1000);
  }
  await sleep(6000);
  await admin({ op: 'timer', minutes: 60 });
  await admin({ op: 'broadcast', text: 'Ricordate: ognuno scrive solo sul suo PC!' });
  await sleep(4000);
  // pausa: tutti i PC si fermano e la tastiera non scrive
  await admin({ op: 'pause', on: true });
  await sleep(1200);
  // chi in quel momento è senza Wi-Fi non può ricevere la pausa (la riceve appena torna online)
  const live = kids.filter(k => k.p && !k.p.isClosed() && !k.offNow);
  const covered = await Promise.all(live.map(k => k.p.$('.pausefx').then(Boolean).catch(() => true)));
  ok(covered.every(Boolean), `pausa: schermo coperto su ${covered.filter(Boolean).length}/${live.length} PC`);
  const k0 = live.find(k => !k.done);
  if (k0) {
    const typed = await k0.p.evaluate(() => {
      const i = document.querySelector('main input:not([type=hidden])'); if (!i) return 'nessun campo';
      const before = i.value; i.focus();
      return before;
    });
    await k0.p.keyboard.type('zzz');
    const after = await k0.p.evaluate(() => document.querySelector('main input:not([type=hidden])')?.value ?? 'nessun campo');
    ok(typed === after, 'in pausa la tastiera non scrive nei campi');
  }
  await board.screenshot({ path: OUT + 'c-board-pause.png' });
  await sleep(2500);
  await admin({ op: 'pause', on: false });
  await sleep(1000);
  const still = await Promise.all(live.map(k => k.p.$('.pausefx').then(Boolean).catch(() => false)));
  ok(!still.some(Boolean), 'pausa tolta su tutti i PC');
  await admin({ op: 'broadcast', text: 'Squadra, siete fortissimi', code: teams[0].code });
}

const t0 = Date.now();
const runs = kids.map(k => play(k).catch(async e => {
  k.err = e.message.split('\n')[0]; console.log('ERRORE', k.t.code, k.b, k.err, '\n     ', (e.stack || '').split('\n').find(l => l.includes('classe.mjs')));
  try { await k.p.screenshot({ path: `${OUT}c-err-${k.t.code}-${k.b}.png` }); console.log('      schermo:', (await k.p.textContent('main')).replace(/\s+/g, ' ').slice(0, 160)); } catch {}
}));
// un ragazzo in più entra nella squadra da 3 e prende il Ribelle: panchina, poi cambia badge
const bench = async () => {
  const t = teams[TEAMS - 1];
  const p = await pc('panchina');
  await p.goto(`${BASE}/?t=${t.code}&b=4`);
  await p.waitForSelector('[data-b="4"]', { timeout: 30000 }).catch(() => {});
  const off = await p.$eval('[data-b="4"]', e => e.disabled).catch(() => null);
  ok(off === true, 'squadra partita in 3: il badge Ribelle non si può più scegliere');
  await p.close();
};
await regia();
await Promise.all(runs);
await bench();
ok(teams.every(t => kids.some(k => k.t === t && k.countdown)), 'ogni squadra parte solo quando sono pronti tutti, con il conto alla rovescia');
const secs = Math.round((Date.now() - t0) / 1000);
ok(kids.every(k => k.done), `tutti i ${kids.length} ragazzi al finale (${secs} s)` + kids.filter(k => !k.done).map(k => ` ${k.t.code}/${k.b}: ${k.err}`).join(''));

// ---- controlli
const L = await admin({ op: 'list' });
for (const t of teams) {
  const s = L.teams[t.code];
  let errors = 0; for (let b = 1; b <= t.size; b++) errors += s.players[b].errTot || 0;
  ok(s.finished && s.name === t.name, `${t.code} «${s.name}»: finita, nome scelto dai ragazzi`);
  ok(errors === t.wrong, `${t.code}: errori contati ${errors} = errori fatti ${t.wrong}`);
  const names = Object.values(s.names).slice(0, t.size).map(n => n.n);
  ok(names.every(Boolean) && new Set(names).size === t.size, `${t.code}: ogni badge ha il nome del suo ragazzo (${names.join(', ')})`);
}
ok(kids.every(k => !k.introBad), 'intro: ognuno vede il proprio nome sul badge' + kids.filter(k => k.introBad).map(k => ` ${k.t.code}/${k.b} ${k.name}: «${k.introBad}»`).join(''));
const off = kids.find(k => k.wentOffline);
if (off) ok(/in attesa|riconnessione/.test(off.offPill || ''), 'Wi-Fi giù: risposte in coda sul PC (' + off.offPill + ')');
ok(kids.find(k => k.t.i === 2 && k.b === 1)?.reloaded, 'pagina ricaricata: il ragazzo resta nella sua squadra e nel suo badge');
ok(kids.find(k => k.t.i === 0 && k.b === 4)?.resumed, 'scheda chiusa e riaperta: «Riprendi» con la squadra giusta');
ok(kids.find(k => k.t.i === 0 && k.b === 4)?.nodup, '«Riprendi» sullo stesso PC: niente avviso «badge già in uso»');

await board.waitForTimeout(7000 * Math.min(TEAMS, 2)); // le feste del finale
const rows = await board.$$eval('.rk', els => els.map(e => e.querySelector('.nm').textContent + '|' + e.querySelector('.pts').textContent + '|' + e.querySelector('.tm').textContent));
ok(rows.length === TEAMS && rows.every(r => r.includes('🏁')), `classifica proiettore: ${rows.length} squadre, tutte arrivate`);
console.log('   classifica:\n   ' + rows.map((r, i) => `${i + 1}. ${r.replace(/\s+/g, ' ')}`).join('\n   '));
const pts = rows.map(r => Number(r.split('|')[1].match(/^\d+/)[0]));
ok(pts.every((x, i) => i === 0 || pts[i - 1] >= x), 'classifica ordinata per punti');
await board.screenshot({ path: OUT + 'c-board.png' });
await adm.screenshot({ path: OUT + 'c-admin.png', fullPage: true });
const anyKid = kids[0].p; await anyKid.screenshot({ path: OUT + 'c-final.png', fullPage: true });
const admTxt = await adm.textContent('#teams');
ok(teams.every(t => admTxt.includes(t.name)), 'pannello guide: tutte le squadre con il loro nome');
ok(!errs.length, 'nessun errore in console' + (errs.length ? ' ' + JSON.stringify(errs.slice(0, 5)) : ''));

await browser.close();
if (process.env.KEEP !== '1') await admin({ op: 'deleteAll' });
await admin({ op: 'timer', minutes: 0 });
console.log(fails ? `\n${fails} controlli FALLITI` : '\nTutto OK');
process.exit(fails ? 1 : 0);
